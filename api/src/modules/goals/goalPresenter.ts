import { calculateGoalProgress } from './goalProgress.js';

export interface ContributionRow {
  readonly id: string;
  readonly amount_pence: number | string;
  readonly created_at: string;
}

export interface GoalRow {
  readonly id: string;
  readonly name: string;
  readonly target_amount_pence: number | string;
  readonly target_date: string;
  readonly created_at: string;
  readonly updated_at: string;
}

export function presentGoal(goal: GoalRow, contributions: readonly ContributionRow[]) {
  const targetAmountPence = Number(goal.target_amount_pence);
  const progress = calculateGoalProgress(
    targetAmountPence,
    contributions.map((contribution) => Number(contribution.amount_pence)),
  );
  return {
    id: goal.id,
    name: goal.name,
    targetAmountPence: progress.targetAmountPence,
    targetDate: goal.target_date,
    savedAmountPence: progress.savedAmountPence,
    percentageComplete: progress.percentageComplete,
    createdAt: goal.created_at,
    updatedAt: goal.updated_at,
  };
}
