import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';
import { supabase } from '@/integrations/supabase/client';
import { plannerSearch } from '@/lib/event-schema';
export const Route = createFileRoute('/_authenticated')({
 ssr: false,
 beforeLoad: async ({ location }) => {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw redirect({to:'/auth',search:{...plannerSearch(location.search),next:location.pathname === '/create-event' ? 'create' : 'dashboard'}});
  return { user: data.user };
 },
 component: Outlet,
});
