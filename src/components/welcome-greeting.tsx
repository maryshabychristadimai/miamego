import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useAccount } from '@/hooks/use-account';
import { welcomeMessage } from '@/lib/welcome.functions';
import { welcomeFallback } from '@/lib/welcome';

export function WelcomeGreeting() {
  const { user } = useAccount();
  const getWelcome = useServerFn(welcomeMessage);
  const query = useQuery({
    queryKey: ['welcome', user?.id], enabled: Boolean(user), retry: false,
    queryFn: () => getWelcome({ data: { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone } }),
    refetchInterval: 15000,
  });
  if (!user) return null;
  return <p className="welcome-greeting" aria-live="polite">{query.data?.message ?? welcomeFallback}</p>;
}