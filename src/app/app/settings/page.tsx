import { redirect } from 'next/navigation';
import { signInPath } from '@/lib/return-path';
import { BackLink } from '@/components/back-link';
import { serverClient } from '@/lib/supabase/server';
import { SettingsPanel } from '@/components/settings-panel';

// Settings on the phone (spec Section 5). The planner's Menu opens the same page.
export default async function PhoneSettings() {
  const supabase = await serverClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect(signInPath('/app/settings'));
  return (
    <main className="page">
      <div className="row spread"><h1>Settings</h1><BackLink /></div>
      <SettingsPanel />
      <BackLink />
    </main>
  );
}
