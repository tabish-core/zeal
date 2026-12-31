import { router, useLocalSearchParams } from 'expo-router';
import { DebtDetailScreen } from '@/components/debts/DebtDetailScreen';
import { useDebtMutations } from '@/hooks/debts/useDebtMutations';
import { useDebtQuery } from '@/hooks/debts/useDebtQuery';
import { useDebtRepaymentsQuery } from '@/hooks/debts/useDebtRepaymentsQuery';
import { isFinancialSessionCurrent } from '@/services/auth/sessionService';
import { selectFinancialSession } from '@/store/authSlice';
import { useAppSelector } from '@/store/hooks';

export default function DebtDetailRoute() {
  const session = useAppSelector(selectFinancialSession);
  const { debtId } = useLocalSearchParams<{ debtId: string }>();
  const query = useDebtQuery(debtId);
  const extraRepaymentsQuery = useDebtRepaymentsQuery(debtId);
  const mutations = useDebtMutations();
  const updateError = mutations.update.error;
  return <DebtDetailScreen
    debtId={debtId}
    query={query}
    extraRepaymentsQuery={extraRepaymentsQuery}
    onUpdateDebt={(input) => mutations.update.mutateAsync({ debtId, input }).then(() => undefined)}
    onAddRepayment={(input) => mutations.repay.mutateAsync({ debtId, ...input }).then(() => undefined)}
    onDeleteDebt={() => mutations.remove.mutateAsync(debtId).then(() => undefined)}
    onDeleteRepayment={(repaymentId) => mutations.removeRepayment.mutateAsync({ debtId, repaymentId }).then(() => undefined)}
    onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
    onDebtDeleted={() => {
      if (isFinancialSessionCurrent(session)) router.replace('/debts');
    }}
    updatePending={mutations.update.isPending}
    repaymentPending={mutations.repay.isPending}
    deletePending={mutations.remove.isPending || mutations.removeRepayment.isPending}
    updateError={updateError instanceof Error ? updateError.message : null}
  />;
}