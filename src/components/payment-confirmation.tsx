import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { topUpStatus } from '@/lib/top-up.functions';
import { Button } from '@/components/ui/button';

export function PaymentConfirmation({ sessionId, userId }: { sessionId: string; userId: string }) {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ['top-up-status', userId, sessionId],
    queryFn: () => topUpStatus({ data: { sessionId } }),
    refetchInterval: query => query.state.data?.status === 'credited' || query.state.dataUpdateCount >= 30 ? false : 2000,
  });
  const confirmed = query.data?.status === 'credited';
  useEffect(() => {
    if (confirmed) void client.invalidateQueries({ queryKey: ['dashboard', userId] });
  }, [confirmed, client, userId]);
  return <div role="status" className="payment-status">
    {confirmed ? `Top-up successful! USD ${(Number(query.data?.amount_cents) / 100).toFixed(2)} added to your wallet.`
      : query.isError ? 'We couldn’t check your payment yet. Your wallet will update when Stripe confirms it.'
      : 'Waiting for Stripe to confirm your payment. Your wallet will update automatically.'}
    {!confirmed && <Button variant="ghost" size="sm" disabled={query.isFetching} onClick={() => void query.refetch()}>Check again</Button>}
  </div>;
}