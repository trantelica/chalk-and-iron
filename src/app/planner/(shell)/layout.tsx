import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { PATH_HEADER, signInPath } from '@/lib/return-path';
import { serverClient } from '@/lib/supabase/server';
import { PlannerShell } from './shell';
import { e2eFault } from '@/server/e2e-fault';

// The browser planner (spec Section 5): Active, Library, History and Input from Coach tabs,
// and a Menu for the rest (with the pounds or kilograms view switch). Signed-in people only.
export default async function PlannerLayout({ children }: { children: React.ReactNode }) {
  await e2eFault();
  const supabase = await serverClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect(signInPath((await headers()).get(PATH_HEADER) ?? '/planner'));
  const { data: prof } = await supabase.from('profiles').select('is_admin').maybeSingle();
  return <PlannerShell isAdmin={Boolean(prof?.is_admin)}>{children}</PlannerShell>;
}
