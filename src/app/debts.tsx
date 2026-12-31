import { router } from 'expo-router';
import { DebtsScreen } from '@/components/debts/DebtsScreen';
import { useDebtMutations } from '@/hooks/debts/useDebtMutations';
import { useDebtsQuery } from '@/hooks/debts/useDebtsQuery';

export default function DebtsRoute() {
  const query = useDebtsQuery();
  const mutations = useDebtMutations();
  const saveError = mutations.create.error ?? mutations.update.error;
  return (
    <DebtsScreen
      query={query}
      onOpenDebt={(debtId) => router.push({ pathname: '/debt/[debtId]', params: { debtId } })}
      onCreateDebt={(input) => mutations.create.mutateAsync(input).then(() => undefined)}
      onUpdateDebt={(debtId, input) => mutations.update.mutateAsync({ debtId, input }).then(() => undefined)}
      onDeleteDebt={(debtId) => mutations.remove.mutateAsync(debtId).then(() => undefined)}
      createPending={mutations.create.isPending}
      updatePending={mutations.update.isPending}
      deletePending={mutations.remove.isPending}
      saveError={saveError instanceof Error ? saveError.message : null}
      deleteError={mutations.remove.error ? 'Could not delete debt. Please try again.' : null}
    />
  );
}