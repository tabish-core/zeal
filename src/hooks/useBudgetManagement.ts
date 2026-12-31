/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useMemo, useState } from "react";
import { Alert } from "react-native";

import type {
  BudgetManagementViewProps,
  IncomeFormState,
  SubPotFormState,
} from "@/components/budget/BudgetManagementView";
import { useDashboardBudgetQuery } from "@/hooks/useDashboardBudgetQuery";
import { DEFAULT_BUDGET_PERCENTAGES } from "@/constants/budget";
import {
  calculateSubPotSummary,
  calculateTotalIncome,
  canDeleteSubPot,
  validatePercentages,
} from "@/services/budgetService";
import {
  createIncomeEntryRemote,
  createSubPotRemote,
  deleteIncomeEntryRemote,
  deleteSubPotRemote,
  saveBudgetSplitRemote,
  updateIncomeEntryRemote,
  updateSubPotRemote,
} from "@/services/budgetApi";
import { assertFinancialSession, getAccessToken, isFinancialSessionCurrent } from "@/services/session";
import {
  getCurrentUkMonth,
  formatMonthLabel,
  shiftMonth,
} from "@/services/date";
import { resolveBudgetSplit } from "@/services/budgetSplitResolver";
import {
  exceedsMaxIncome,
  formatGbp,
  parseGbpToPence,
} from "@/services/moneyFormat";
import {
  addIncomeEntry,
  addSubPot,
  removeIncomeEntry,
  removeSubPot,
  resetBudget,
  setPercentages,
  updateIncomeEntry,
  updateSubPot,
} from "@/store/budgetSlice";
import { getPublicConfig } from "@/services/env";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { selectFinancialSession } from "@/store/authSlice";
import type {
  BudgetBucket,
  BudgetPercentages,
  IncomeEntry,
  Pence,
  SubPot,
  YearMonth,
} from "@/types";

function toInputStrings(
  percentages: BudgetPercentages,
): Record<BudgetBucket, string> {
  return {
    needs: String(percentages.needs),
    wants: String(percentages.wants),
    savings: String(percentages.savings),
    debt: String(percentages.debt),
  };
}

function penceToInput(pence: Pence): string {
  const pounds = Math.floor(pence / 100);
  const rem = pence % 100;
  return rem === 0
    ? String(pounds)
    : `${pounds}.${String(rem).padStart(2, "0")}`;
}

const emptyBudget = { incomeEntries: [], percentages: DEFAULT_BUDGET_PERCENTAGES, subPots: [] };

let nextId = 1;
const createId = (prefix: string) => `${prefix}-${Date.now()}-${nextId++}`;
const createIncomeRequestId = () =>
  "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (part) => {
    const randomNibble = Math.floor(Math.random() * 16);
    return (part === "x" ? randomNibble : (randomNibble & 0x3) | 0x8).toString(
      16,
    );
  });

export function useBudgetManagement() {
  const dispatch = useAppDispatch();
  const session = useAppSelector(selectFinancialSession);
  const localBudget = useAppSelector((state) => state.budget);
  const { hydrated, recoveryError } = localBudget;
  const { useMocks } = getPublicConfig();

  const [month, setMonth] = useState(getCurrentUkMonth);
  const budgetQuery = useDashboardBudgetQuery(month, !useMocks);
  const remoteBudget = budgetQuery.data;
  const { incomeEntries, percentages, subPots } = useMocks ? localBudget : remoteBudget ?? emptyBudget;
  const remoteLoading = !useMocks && budgetQuery.isLoading;
  const remoteError = useMocks ? null : budgetQuery.error?.message ?? null;
  const { refetch: loadRemote } = budgetQuery;
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [incomeForm, setIncomeForm] = useState<IncomeFormState | null>(null);
  const [isEditingSplit, setIsEditingSplit] = useState(false);
  const [percentageInputs, setPercentageInputs] = useState<
    Record<BudgetBucket, string>
  >(() => toInputStrings(percentages));
  const [subPotForm, setSubPotForm] = useState<SubPotFormState | null>(null);
  useEffect(() => {
    setPercentageInputs(toInputStrings(percentages));
  }, [percentages]);

  const { total: totalIncome, exceedsMax: incomeExceedsMax } = useMemo(
    () => remoteBudget
      ? { total: remoteBudget.totalIncomePence as Pence, exceedsMax: false }
      : calculateTotalIncome(incomeEntries),
    [incomeEntries, remoteBudget],
  );

  const splitResult = useMemo(
    () => {
      if (!remoteBudget) return resolveBudgetSplit(totalIncome, percentages);
      return {
        totalIncome,
        buckets: Object.fromEntries(remoteBudget.bucketSummaries.map((bucket) => [
          bucket.bucket,
          { bucket: bucket.bucket, percentage: percentages[bucket.bucket], amount: bucket.plannedPence as Pence },
        ])) as ReturnType<typeof resolveBudgetSplit>['buckets'],
      };
    },
    [totalIncome, percentages, remoteBudget],
  );

  const percentageValidation = useMemo(
    () => validatePercentages(percentageInputs),
    [percentageInputs],
  );

  const subPotsByBucket = useMemo(() => {
    const grouped: Record<BudgetBucket, SubPot[]> = {
      needs: [],
      wants: [],
      savings: [],
      debt: [],
    };
    for (const pot of subPots) {
      grouped[pot.bucket].push(pot);
    }
    return grouped;
  }, [subPots]);

  const subPotSummaries = useMemo(
    () => ({
      needs: calculateSubPotSummary(
        splitResult.buckets.needs.amount,
        subPotsByBucket.needs,
      ),
      wants: calculateSubPotSummary(
        splitResult.buckets.wants.amount,
        subPotsByBucket.wants,
      ),
      savings: calculateSubPotSummary(
        splitResult.buckets.savings.amount,
        subPotsByBucket.savings,
      ),
      debt: calculateSubPotSummary(
        splitResult.buckets.debt.amount,
        subPotsByBucket.debt,
      ),
    }),
    [splitResult, subPotsByBucket],
  );

  const isRemote = !useMocks;

  const handleUpdateIncomeForm = (patch: Partial<IncomeFormState>) => {
    setIncomeForm((prev) => {
      if (!prev) return null;
      if (
        patch.amountInput !== undefined &&
        exceedsMaxIncome(patch.amountInput)
      ) {
        return prev;
      }
      return { ...prev, ...patch };
    });
  };

  const handleSaveIncomeForm = async () => {
    if (!incomeForm || saving || !isFinancialSessionCurrent(session)) return;
    const label = incomeForm.label.trim();
    if (!label) {
      setIncomeForm({
        ...incomeForm,
        error: "Enter a label for this income entry.",
      });
      return;
    }
    const { pence, error } = parseGbpToPence(incomeForm.amountInput);
    if (error || pence === null || pence <= 0) {
      setIncomeForm({
        ...incomeForm,
        error: error ?? "Enter a monthly amount greater than £0.00.",
      });
      return;
    }

    if (useMocks) {
      const otherEntries = incomeEntries.filter((entry) => entry.id !== incomeForm.editingId);
      const { total, exceedsMax } = calculateTotalIncome(otherEntries);
      if (exceedsMax || BigInt(total) + BigInt(pence) > BigInt(Number.MAX_SAFE_INTEGER)) {
        setIncomeForm({ ...incomeForm, error: "Total income exceeds the supported amount." });
        return;
      }
    }

    setSaving(true);
    setSaveError(null);
    const requestId = incomeForm.requestId ?? createIncomeRequestId();
    if (!incomeForm.editingId && !incomeForm.requestId) {
      setIncomeForm({ ...incomeForm, requestId });
    }
    try {
      if (isRemote) {
        const token = await getAccessToken(session);
        assertFinancialSession(session);
        if (incomeForm.editingId) {
          await updateIncomeEntryRemote(
            month as YearMonth,
            incomeForm.editingId,
            {
              label,
              type: incomeForm.type,
              amountPence: pence,
            },
            token,
          );
          assertFinancialSession(session);
        } else {
          await createIncomeEntryRemote(
            month as YearMonth,
            {
              id: requestId,
              label,
              type: incomeForm.type,
              amountPence: pence,
            },
            token,
          );
          assertFinancialSession(session);
        }
        await loadRemote();
      } else {
        if (incomeForm.editingId) {
          dispatch(
            updateIncomeEntry({
              id: incomeForm.editingId,
              label,
              type: incomeForm.type,
              amount: pence,
            }),
          );
        } else {
          dispatch(
            addIncomeEntry({
              id: createId("inc"),
              label,
              type: incomeForm.type,
              amount: pence,
            }),
          );
        }
      }
      setIncomeForm(null);
    } catch (err) {
      if (!isFinancialSessionCurrent(session)) return;
      setSaveError(
        err instanceof Error ? err.message : "Could not save income.",
      );
    } finally {
      if (isFinancialSessionCurrent(session)) setSaving(false);
    }
  };

  const handleDeleteIncome = (entry: IncomeEntry) => {
    if (!isFinancialSessionCurrent(session)) return;
    // Native alerts can outlive the protected screen during an account change.
    Alert.alert(
      "Remove income",
      "Remove this income entry?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            if (!isFinancialSessionCurrent(session)) return;
            setSaving(true);
            setSaveError(null);
            try {
              if (isRemote) {
                const token = await getAccessToken(session);
                assertFinancialSession(session);
                await deleteIncomeEntryRemote(month as YearMonth, entry.id, token);
                assertFinancialSession(session);
                await loadRemote();
              } else {
                dispatch(removeIncomeEntry(entry.id));
              }
            } catch (err) {
              if (!isFinancialSessionCurrent(session)) return;
              setSaveError(
                err instanceof Error ? err.message : "Could not remove income.",
              );
            } finally {
              if (isFinancialSessionCurrent(session)) setSaving(false);
            }
          },
        },
      ],
    );
  };

  const handleSaveSplit = async () => {
    if (
      !percentageValidation.parsed ||
      percentageValidation.totalError ||
      saving ||
      !isFinancialSessionCurrent(session)
    )
      return;
    setSaving(true);
    setSaveError(null);
    try {
      if (isRemote) {
        const token = await getAccessToken(session);
        assertFinancialSession(session);
        await saveBudgetSplitRemote(
          month as YearMonth,
          percentageValidation.parsed,
          token,
        );
        assertFinancialSession(session);
        await loadRemote();
      } else {
        dispatch(setPercentages(percentageValidation.parsed));
      }
      setIsEditingSplit(false);
    } catch (err) {
      if (!isFinancialSessionCurrent(session)) return;
      setSaveError(
        err instanceof Error ? err.message : "Could not save split.",
      );
    } finally {
      if (isFinancialSessionCurrent(session)) setSaving(false);
    }
  };

  const handleUpdateSubPotForm = (patch: Partial<SubPotFormState>) => {
    setSubPotForm((prev) => {
      if (!prev) return null;
      if (
        patch.amountInput !== undefined &&
        exceedsMaxIncome(patch.amountInput)
      ) {
        return prev;
      }
      return { ...prev, ...patch };
    });
  };

  const handleSaveSubPotForm = async () => {
    if (!subPotForm || saving || !isFinancialSessionCurrent(session)) return;
    const name = subPotForm.name.trim();
    if (!name) {
      setSubPotForm({ ...subPotForm, error: "Enter a name for this sub-pot." });
      return;
    }
    const { pence, error } = parseGbpToPence(subPotForm.amountInput);
    if (error || pence === null) {
      setSubPotForm({
        ...subPotForm,
        error: error ?? "Enter a valid GBP amount.",
      });
      return;
    }

    if (useMocks) {
      const otherPots = subPotsByBucket[subPotForm.bucket].filter((pot) => pot.id !== subPotForm.editingId);
      const otherTotal = calculateSubPotSummary(0 as Pence, otherPots).allocated;
      if (BigInt(otherTotal) + BigInt(pence) > BigInt(Number.MAX_SAFE_INTEGER)) {
        setSubPotForm({ ...subPotForm, error: "Sub-pot allocations exceed the supported amount." });
        return;
      }
    }

    setSaving(true);
    setSaveError(null);
    try {
      if (isRemote) {
        const token = await getAccessToken(session);
        assertFinancialSession(session);
        if (subPotForm.editingId) {
          await updateSubPotRemote(
            month as YearMonth,
            subPotForm.editingId,
            {
              bucket: subPotForm.bucket,
              name,
              plannedAmountPence: pence,
            },
            token,
          );
          assertFinancialSession(session);
        } else {
          await createSubPotRemote(
            month as YearMonth,
            {
              bucket: subPotForm.bucket,
              name,
              plannedAmountPence: pence,
            },
            token,
          );
          assertFinancialSession(session);
        }
        await loadRemote();
      } else {
        if (subPotForm.editingId) {
          dispatch(
            updateSubPot({
              id: subPotForm.editingId,
              name,
              plannedAmount: pence,
            }),
          );
        } else {
          dispatch(
            addSubPot({
              id: createId("pot"),
              bucket: subPotForm.bucket,
              name,
              plannedAmount: pence,
              transactionCount: 0,
            }),
          );
        }
      }
      setSubPotForm(null);
    } catch (err) {
      if (!isFinancialSessionCurrent(session)) return;
      setSaveError(
        err instanceof Error ? err.message : "Could not save sub-pot.",
      );
    } finally {
      if (isFinancialSessionCurrent(session)) setSaving(false);
    }
  };

  const handleDeleteSubPot = (pot: SubPot) => {
    if (!isFinancialSessionCurrent(session)) return;
    if (!canDeleteSubPot(pot)) {
      Alert.alert(
        "Cannot delete sub-pot",
        "This sub-pot has linked transactions and cannot be deleted.",
      );
      return;
    }
    Alert.alert("Delete sub-pot", "Delete this sub-pot?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          if (!isFinancialSessionCurrent(session)) return;
          setSaving(true);
          setSaveError(null);
          try {
            if (isRemote) {
              const token = await getAccessToken(session);
              assertFinancialSession(session);
              await deleteSubPotRemote(month as YearMonth, pot.id, token);
              assertFinancialSession(session);
              await loadRemote();
            } else {
              dispatch(removeSubPot(pot.id));
            }
          } catch (err) {
            if (!isFinancialSessionCurrent(session)) return;
            setSaveError(
              err instanceof Error ? err.message : "Could not delete sub-pot.",
            );
          } finally {
            if (isFinancialSessionCurrent(session)) setSaving(false);
          }
        },
      },
    ]);
  };

  const changeMonth = (delta: number) => {
    setIncomeForm(null);
    setSubPotForm(null);
    setIsEditingSplit(false);
    setMonth((prev) => shiftMonth(prev, delta));
  };

  const viewProps: BudgetManagementViewProps = {
    monthLabel: formatMonthLabel(month),
    onPreviousMonth: () => changeMonth(-1),
    onNextMonth: () => changeMonth(1),
    totalIncome,
    incomeExceedsMax,
    incomeEntries,
    incomeForm,
    onStartAddIncome: () =>
      setIncomeForm({
        editingId: null,
        requestId: createIncomeRequestId(),
        label: "",
        type: "salary",
        amountInput: "",
        error: null,
      }),
    onStartEditIncome: (entry) =>
      setIncomeForm({
        editingId: entry.id,
        requestId: null,
        label: entry.label,
        type: entry.type,
        amountInput: penceToInput(entry.amount),
        error: null,
      }),
    onUpdateIncomeForm: handleUpdateIncomeForm,
    onSaveIncomeForm: () => void handleSaveIncomeForm(),
    onCancelIncomeForm: () => setIncomeForm(null),
    onDeleteIncome: handleDeleteIncome,
    splitResult,
    isEditingSplit,
    percentageInputs,
    percentageValidation,
    onStartEditSplit: () => {
      setPercentageInputs(toInputStrings(percentages));
      setIsEditingSplit(true);
    },
    onChangePercentage: (bucket, value) =>
      setPercentageInputs((prev) => ({ ...prev, [bucket]: value })),
    onSaveSplit: () => void handleSaveSplit(),
    onCancelSplit: () => {
      setPercentageInputs(toInputStrings(percentages));
      setIsEditingSplit(false);
    },
    onResetSplitDefaults: () =>
      setPercentageInputs(toInputStrings(DEFAULT_BUDGET_PERCENTAGES)),
    subPotsByBucket,
    subPotSummaries,
    subPotForm,
    onStartAddSubPot: (bucket) =>
      setSubPotForm({
        bucket,
        editingId: null,
        name: "",
        amountInput: "",
        error: null,
      }),
    onStartEditSubPot: (pot) =>
      setSubPotForm({
        bucket: pot.bucket,
        editingId: pot.id,
        name: pot.name,
        amountInput: penceToInput(pot.plannedAmount),
        error: null,
      }),
    onUpdateSubPotForm: handleUpdateSubPotForm,
    onSaveSubPotForm: () => void handleSaveSubPotForm(),
    onCancelSubPotForm: () => setSubPotForm(null),
    onDeleteSubPot: handleDeleteSubPot,
    formatGbp,
  };

  return {
    isLoading: useMocks ? !hydrated : remoteLoading,
    recoveryError: useMocks ? recoveryError : null,
    remoteError,
    saveError,
    recoverBudget: () => {
      if (isFinancialSessionCurrent(session)) dispatch(resetBudget());
    },
    retryBudget: () => void loadRemote(),
    viewProps,
  };
}
