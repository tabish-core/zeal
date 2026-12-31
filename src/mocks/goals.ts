import type { Goal, GoalContribution, GoalDetail, GoalInput } from '@/services/goals/goalsService';

const goals = new Map<string, GoalDetail>();
export function resetMockGoals() {
  goals.clear();
}
let sequence = 0;
const nextId = () => `mock-goal-${Date.now()}-${++sequence}`;

export function listMockGoals(): Goal[] {
  return [...goals.values()].map(({ contributions: _contributions, ...goal }) => goal);
}

export function getMockGoal(id: string): GoalDetail {
  const goal = goals.get(id);
  if (!goal) throw new Error('Goal not found.');
  return goal;
}

export function createMockGoal(input: GoalInput): Goal {
  const now = new Date().toISOString();
  const goal: GoalDetail = {
    id: nextId(), ...input, savedAmountPence: 0, percentageComplete: 0,
    createdAt: now, updatedAt: now, contributions: [],
  };
  goals.set(goal.id, goal);
  const { contributions: _contributions, ...summary } = goal;
  return summary;
}

export function updateMockGoal(id: string, input: Partial<GoalInput>): Goal {
  const current = getMockGoal(id);
  const targetAmountPence = input.targetAmountPence ?? current.targetAmountPence;
  const next: GoalDetail = {
    ...current, ...input, targetAmountPence,
    percentageComplete: Math.min(100, Math.floor((current.savedAmountPence * 100) / targetAmountPence)),
    updatedAt: new Date().toISOString(),
  };
  goals.set(id, next);
  const { contributions: _contributions, ...summary } = next;
  return summary;
}

export function deleteMockGoal(id: string): void {
  goals.delete(id);
}

export function addMockContribution(id: string, amountPence: number): GoalContribution {
  const current = getMockGoal(id);
  const item = { id: nextId(), amountPence, createdAt: new Date().toISOString() };
  const savedAmountPence = current.savedAmountPence + amountPence;
  goals.set(id, {
    ...current,
    savedAmountPence,
    percentageComplete: Math.min(100, Math.floor((savedAmountPence * 100) / current.targetAmountPence)),
    contributions: [item, ...current.contributions],
    updatedAt: new Date().toISOString(),
  });
  return item;
}

export function removeMockContribution(id: string, contributionId: string): void {
  const current = getMockGoal(id);
  const contributions = current.contributions.filter((item) => item.id !== contributionId);
  const savedAmountPence = contributions.reduce((total, item) => total + item.amountPence, 0);
  goals.set(id, {
    ...current,
    contributions,
    savedAmountPence,
    percentageComplete: Math.min(100, Math.floor((savedAmountPence * 100) / current.targetAmountPence)),
  });
}