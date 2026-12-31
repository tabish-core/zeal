/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import {
  BudgetManagementView,
  type IncomeFormState,
  type SubPotFormState,
} from "@/components/BudgetManagementView";
import { InfoCard, ScreenContainer } from "@/components/ScreenContainer";
import { DEFAULT_BUDGET_PERCENTAGES } from "@/constants/budget";
import {
  palette,
  radii,
  spacing,
  touchTarget,
  typography,
} from "@/constants/theme";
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
  fetchBudgetSnapshot,
  saveBudgetSplitRemote,
  updateIncomeEntryRemote,
  updateSubPotRemote,
} from "@/services/budgetApi";
import { getAccessToken } from "@/services/session";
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
  hydrateBudget,
  removeIncomeEntry,
  removeSubPot,
  resetBudget,
  setPercentages,
  updateIncomeEntry,
  updateSubPot,
} from "@/store/budgetSlice";
import { getPublicConfig } from "@/services/env";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import type {
  BudgetBucket,
  BudgetPercentages,
  IncomeEntry,
  Pence,
  SubPot,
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

let nextId = 1;
const createId = (prefix: string) => `${prefix}-${Date.now()}-${nextId++}`;
const createIncomeRequestId = () =>
  "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (part) => {
    const randomNibble = Math.floor(Math.random() * 16);
    return (part === "x" ? randomNibble : (randomNibble & 0x3) | 0x8).toString(
      16,
    );
  });

export default function BudgetScreen() {
  const dispatch = useAppDispatch();
  const { incomeEntries, percentages, subPots, hydrated, recoveryError } =
    useAppSelector((state) => state.budget);
  const { apiBaseUrl, useMocks } = getPublicConfig();

  const [month, setMonth] = useState(getCurrentUkMonth);
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [incomeForm, setIncomeForm] = useState<IncomeFormState | null>(null);
  const [isEditingSplit, setIsEditingSplit] = useState(false);
  const [percentageInputs, setPercentageInputs] = useState<
    Record<BudgetBucket, string>
  >(() => toInputStrings(percentages));
  const [subPotForm, setSubPotForm] = useState<SubPotFormState | null>(null);

  const loadRemote = useCallback(
    async (targetMonth: string) => {
      if (useMocks) {
        setRemoteLoading(false);
        setRemoteError(null);
        return;
      }
      if (!apiBaseUrl) {
        setRemoteLoading(false);
        setRemoteError("API base URL is not configured.");
        return;
      }
      setRemoteLoading(true);
      setRemoteError(null);
      try {
        const token = await getAccessToken();
        const snapshot = await fetchBudgetSnapshot(targetMonth as any, token);
        dispatch(
          hydrateBudget({
            version: 1,
            incomeEntries: [...snapshot.incomeEntries],
            percentages: snapshot.percentages,
            subPots: [...snapshot.subPots],
          }),
        );
      } catch (error) {
        setRemoteError(
          error instanceof Error ? error.message : "Could not load budget.",
        );
      } finally {
        setRemoteLoading(false);
      }
    },
    [apiBaseUrl, dispatch, useMocks],
  );

  useEffect(() => {
    void loadRemote(month);
  }, [loadRemote, month]);

  useEffect(() => {
    setPercentageInputs(toInputStrings(percentages));
  }, [percentages]);

  const { total: totalIncome, exceedsMax: incomeExceedsMax } = useMemo(
    () => calculateTotalIncome(incomeEntries),
    [incomeEntries],
  );

  const splitResult = useMemo(
    () => resolveBudgetSplit(totalIncome, percentages),
    [totalIncome, percentages],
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

  if (!hydrated || remoteLoading) {
    return (
      <ScreenContainer>
        <View style={styles.skeletonCard} />
        <View style={styles.skeletonCard} />
      </ScreenContainer>
    );
  }

  if (recoveryError) {
    return (
      <ScreenContainer title="Budget recovery">
        <InfoCard
          title="Could not restore saved budget"
          description={recoveryError}
        >
          <Pressable
            onPress={() => dispatch(resetBudget())}
            accessibilityRole="button"
            accessibilityLabel="Start fresh with default budget"
            style={styles.recoveryButton}
          >
            <Text style={styles.recoveryButtonText}>Start fresh</Text>
          </Pressable>
        </InfoCard>
      </ScreenContainer>
    );
  }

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
    if (!incomeForm || saving) return;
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

    setSaving(true);
    setSaveError(null);
    const requestId = incomeForm.requestId ?? createIncomeRequestId();
    if (!incomeForm.editingId && !incomeForm.requestId) {
      setIncomeForm({ ...incomeForm, requestId });
    }
    try {
      if (isRemote) {
        const token = await getAccessToken();
        if (incomeForm.editingId) {
          const updated = await updateIncomeEntryRemote(
            month as any,
            incomeForm.editingId,
            {
              label,
              type: incomeForm.type,
              amountPence: pence,
            },
            token,
          );
          dispatch(updateIncomeEntry(updated));
        } else {
          const created = await createIncomeEntryRemote(
            month as any,
            {
              id: requestId,
              label,
              type: incomeForm.type,
              amountPence: pence,
            },
            token,
          );
          dispatch(addIncomeEntry(created));
        }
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
      setSaveError(
        err instanceof Error ? err.message : "Could not save income.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteIncome = (entry: IncomeEntry) => {
    Alert.alert(
      "Remove income",
      `Remove "${entry.label}" (${formatGbp(entry.amount)})?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            setSaving(true);
            setSaveError(null);
            try {
              if (isRemote) {
                const token = await getAccessToken();
                await deleteIncomeEntryRemote(month as any, entry.id, token);
              }
              dispatch(removeIncomeEntry(entry.id));
            } catch (err) {
              setSaveError(
                err instanceof Error ? err.message : "Could not remove income.",
              );
            } finally {
              setSaving(false);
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
      saving
    )
      return;
    setSaving(true);
    setSaveError(null);
    try {
      if (isRemote) {
        const token = await getAccessToken();
        await saveBudgetSplitRemote(
          month as any,
          percentageValidation.parsed,
          token,
        );
      }
      dispatch(setPercentages(percentageValidation.parsed));
      setIsEditingSplit(false);
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Could not save split.",
      );
    } finally {
      setSaving(false);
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
    if (!subPotForm || saving) return;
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

    setSaving(true);
    setSaveError(null);
    try {
      if (isRemote) {
        const token = await getAccessToken();
        if (subPotForm.editingId) {
          const updated = await updateSubPotRemote(
            month as any,
            subPotForm.editingId,
            {
              bucket: subPotForm.bucket,
              name,
              plannedAmountPence: pence,
            },
            token,
          );
          dispatch(
            updateSubPot({
              id: updated.id,
              name: updated.name,
              plannedAmount: updated.plannedAmount,
            }),
          );
        } else {
          const created = await createSubPotRemote(
            month as any,
            {
              bucket: subPotForm.bucket,
              name,
              plannedAmountPence: pence,
            },
            token,
          );
          dispatch(addSubPot(created));
        }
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
      setSaveError(
        err instanceof Error ? err.message : "Could not save sub-pot.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSubPot = (pot: SubPot) => {
    if (!canDeleteSubPot(pot)) {
      Alert.alert(
        "Cannot delete sub-pot",
        `"${pot.name}" has linked transactions and cannot be deleted.`,
      );
      return;
    }
    Alert.alert("Delete sub-pot", `Delete "${pot.name}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          setSaving(true);
          setSaveError(null);
          try {
            if (isRemote) {
              const token = await getAccessToken();
              await deleteSubPotRemote(month as any, pot.id, token);
            }
            dispatch(removeSubPot(pot.id));
          } catch (err) {
            setSaveError(
              err instanceof Error ? err.message : "Could not delete sub-pot.",
            );
          } finally {
            setSaving(false);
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

  return (
    <ScreenContainer>
      {remoteError ? (
        <InfoCard title="Could not load budget" description={remoteError}>
          <Pressable
            onPress={() => void loadRemote(month)}
            style={styles.recoveryButton}
          >
            <Text style={styles.recoveryButtonText}>Retry</Text>
          </Pressable>
        </InfoCard>
      ) : null}
      {saveError ? (
        <InfoCard title="Could not save" description={saveError} />
      ) : null}
      <BudgetManagementView
        monthLabel={formatMonthLabel(month)}
        onPreviousMonth={() => changeMonth(-1)}
        onNextMonth={() => changeMonth(1)}
        totalIncome={totalIncome}
        incomeExceedsMax={incomeExceedsMax}
        incomeEntries={incomeEntries}
        incomeForm={incomeForm}
        onStartAddIncome={() =>
          setIncomeForm({
            editingId: null,
            requestId: createIncomeRequestId(),
            label: "",
            type: "salary",
            amountInput: "",
            error: null,
          })
        }
        onStartEditIncome={(entry) =>
          setIncomeForm({
            editingId: entry.id,
            requestId: null,
            label: entry.label,
            type: entry.type,
            amountInput: penceToInput(entry.amount),
            error: null,
          })
        }
        onUpdateIncomeForm={handleUpdateIncomeForm}
        onSaveIncomeForm={() => void handleSaveIncomeForm()}
        onCancelIncomeForm={() => setIncomeForm(null)}
        onDeleteIncome={handleDeleteIncome}
        splitResult={splitResult}
        isEditingSplit={isEditingSplit}
        percentageInputs={percentageInputs}
        percentageValidation={percentageValidation}
        onStartEditSplit={() => {
          setPercentageInputs(toInputStrings(percentages));
          setIsEditingSplit(true);
        }}
        onChangePercentage={(bucket, value) =>
          setPercentageInputs((prev) => ({ ...prev, [bucket]: value }))
        }
        onSaveSplit={() => void handleSaveSplit()}
        onCancelSplit={() => {
          setPercentageInputs(toInputStrings(percentages));
          setIsEditingSplit(false);
        }}
        onResetSplitDefaults={() =>
          setPercentageInputs(toInputStrings(DEFAULT_BUDGET_PERCENTAGES))
        }
        subPotsByBucket={subPotsByBucket}
        subPotSummaries={subPotSummaries}
        subPotForm={subPotForm}
        onStartAddSubPot={(bucket) =>
          setSubPotForm({
            bucket,
            editingId: null,
            name: "",
            amountInput: "",
            error: null,
          })
        }
        onStartEditSubPot={(pot) =>
          setSubPotForm({
            bucket: pot.bucket,
            editingId: pot.id,
            name: pot.name,
            amountInput: penceToInput(pot.plannedAmount),
            error: null,
          })
        }
        onUpdateSubPotForm={handleUpdateSubPotForm}
        onSaveSubPotForm={() => void handleSaveSubPotForm()}
        onCancelSubPotForm={() => setSubPotForm(null)}
        onDeleteSubPot={handleDeleteSubPot}
        formatGbp={formatGbp}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  skeletonCard: {
    height: 120,
    backgroundColor: palette.surfaceSubtle,
    borderRadius: radii.card,
  },
  recoveryButton: {
    backgroundColor: palette.primary,
    borderRadius: radii.button,
    minHeight: touchTarget.android,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    marginTop: spacing.xs,
  },
  recoveryButtonText: {
    ...typography.body,
    fontWeight: "600",
    color: palette.surface,
  },
});
