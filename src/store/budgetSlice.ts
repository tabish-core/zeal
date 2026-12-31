import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { BUDGET_PERCENTAGE_TOTAL, DEFAULT_BUDGET_PERCENTAGES , BUCKET_ORDER } from '@/constants/budget';
import { canDeleteSubPot } from '@/utils/budget/budgetCalculations';
import { MAX_SAFE_INCOME_PENCE } from '@/utils/budget/budgetSplitResolver';
import type { BudgetPercentages, IncomeEntry, Pence, SubPot } from '@/types/budget.types';
import { beginSession, clearAuth, setConfigMissing, suspendSession } from './authSlice';

// Account-scoped client workspace snapshots. API budget responses stay in Query.
export interface BudgetDataSnapshot {
  readonly version: 1;
  readonly incomeEntries: IncomeEntry[];
  readonly percentages: BudgetPercentages;
  readonly subPots: SubPot[];
}

export interface BudgetState {
  incomeEntries: IncomeEntry[];
  percentages: BudgetPercentages;
  subPots: SubPot[];
  hydrated: boolean;
  recoveryError: string | null;
}

const initialState: BudgetState = {
  incomeEntries: [],
  percentages: DEFAULT_BUDGET_PERCENTAGES,
  subPots: [],
  hydrated: false,
  recoveryError: null,
};

function isValidPercentages(percentages: BudgetPercentages): boolean {
  let total = 0;
  for (const bucket of BUCKET_ORDER) {
    const value = percentages[bucket];
    if (!Number.isInteger(value) || value < 0 || value > BUDGET_PERCENTAGE_TOTAL) {
      return false;
    }
    total += value;
  }
  return total === BUDGET_PERCENTAGE_TOTAL;
}

function isValidAmount(amount: Pence): boolean {
  return Number.isSafeInteger(amount) && amount >= 0 && amount <= MAX_SAFE_INCOME_PENCE;
}

const budgetSlice = createSlice({
  name: 'budget',
  initialState,
  reducers: {
    addIncomeEntry(state, action: PayloadAction<IncomeEntry>) {
      if (!isValidAmount(action.payload.amount) || action.payload.amount <= 0) return;
      state.incomeEntries.push(action.payload);
    },
    updateIncomeEntry(state, action: PayloadAction<IncomeEntry>) {
      if (!isValidAmount(action.payload.amount) || action.payload.amount <= 0) return;
      const index = state.incomeEntries.findIndex((item) => item.id === action.payload.id);
      if (index !== -1) {
        state.incomeEntries[index] = action.payload;
      }
    },
    removeIncomeEntry(state, action: PayloadAction<string>) {
      state.incomeEntries = state.incomeEntries.filter((item) => item.id !== action.payload);
    },
    setPercentages(state, action: PayloadAction<BudgetPercentages>) {
      if (!isValidPercentages(action.payload)) return;
      state.percentages = action.payload;
    },
    addSubPot(state, action: PayloadAction<SubPot>) {
      if (!isValidAmount(action.payload.plannedAmount)) return;
      state.subPots.push(action.payload);
    },
    updateSubPot(
      state,
      action: PayloadAction<{ id: string; name: string; plannedAmount: Pence }>,
    ) {
      if (!isValidAmount(action.payload.plannedAmount)) return;
      const pot = state.subPots.find((item) => item.id === action.payload.id);
      if (pot) {
        pot.name = action.payload.name;
        pot.plannedAmount = action.payload.plannedAmount;
      }
    },
    removeSubPot(state, action: PayloadAction<string>) {
      const pot = state.subPots.find((item) => item.id === action.payload);
      if (!pot || !canDeleteSubPot(pot)) return;
      state.subPots = state.subPots.filter((item) => item.id !== action.payload);
    },
    hydrateBudget(state, action: PayloadAction<BudgetDataSnapshot | null>) {
      if (action.payload) {
        state.incomeEntries = action.payload.incomeEntries;
        state.percentages = action.payload.percentages;
        state.subPots = action.payload.subPots;
      }
      state.hydrated = true;
      state.recoveryError = null;
    },
    setHydrationFailed(state, action: PayloadAction<string>) {
      state.hydrated = true;
      state.recoveryError = action.payload;
    },
    resetBudget(state) {
      state.incomeEntries = [];
      state.percentages = DEFAULT_BUDGET_PERCENTAGES;
      state.subPots = [];
      state.hydrated = true;
      state.recoveryError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(beginSession, () => initialState)
      .addCase(clearAuth, () => initialState)
      .addCase(suspendSession, () => initialState)
      .addCase(setConfigMissing, () => initialState);
  },
});

export const {
  addIncomeEntry,
  updateIncomeEntry,
  removeIncomeEntry,
  setPercentages,
  addSubPot,
  updateSubPot,
  removeSubPot,
  hydrateBudget,
  setHydrationFailed,
  resetBudget,
} = budgetSlice.actions;

export const budgetReducer = budgetSlice.reducer;