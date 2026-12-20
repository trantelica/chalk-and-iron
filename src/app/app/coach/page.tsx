import { redirect } from 'next/navigation';
import { signInPath } from '@/lib/return-path';
import { serverClient } from '@/lib/supabase/server';
import { BackLink } from '@/components/back-link';
import { BackToWorkout, CoachTopLinks } from '@/components/back-to-workout';
import { ProposalCards } from '@/components/proposal-cards';
import { safeCoachLink } from '@/rules/coach-intake';
import { CoachGuide } from '@/components/coach-guide';
import { PageReady } from '@/components/page-ready';
import { e2eFault } from '@/server/e2e-fault';

// The phone's Coach screen (spec Section 5, "Phone: Input from Coach"): says where
// the coach lives, and lists Input from Coach, newest first, above everything else, with their status.
// Waiting ones carry Accept and Decline; after Accept a banner says what
// changed and what did not.
export default async function CoachScreen() {
  const supabase = await serverClient();
  // Test hook only (does nothing on the live app): lets the loading-screen browser test slow this page,
  // so its check on the Coach loading screen never depends on how fast the page happens to load.
  await e2eFault();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(signInPath('/app/coach'));
  const { data: p } = await supabase.from('profiles').select('coach_link').maybeSingle();
  const link = safeCoachLink((p as { coach_link?: string | null } | null)?.coach_link);
  return (
    <main className="page">
      <div className="row spread">
        <h1>Coach</h1>
        <CoachTopLinks userId={auth.user.id} />
      </div>
      <ProposalCards mode="all" className="cards" />
      <section className="panel" aria-label="About your coach">
        <div className="muted">
          Your coach is not inside Chalk and Iron. It lives in your own ChatGPT or Claude project, and that is where you talk to it. Chalk and Iron receives the coach&apos;s cards, below, for you to accept or decline.
        </div>
      </section>
      <CoachGuide link={link} />
      <BackLink />
      <BackToWorkout userId={auth.user.id} />
      <PageReady />
    </main>
  );
}
