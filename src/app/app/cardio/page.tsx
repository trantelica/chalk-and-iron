import { redirect } from 'next/navigation';
import { signInPath } from '@/lib/return-path';
import { serverClient } from '@/lib/supabase/server';
import { trainingDay } from '@/rules/days';
import { CardioScreen } from './cardio-screen';
import { PageReady } from '@/components/page-ready';

// The phone's Cardio entry screen (stage 5D; spec Section 5): log a cardio
// entry on its own, and see, change or delete recent ones.
export default async function CardioPage() {
  const supabase = await serverClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(signInPath('/app/cardio'));
  const { data: p } = await supabase.from('profiles').select('time_zone').maybeSingle();
  const timeZone = (p as { time_zone?: string } | null)?.time_zone ?? 'America/Denver';
  return <><CardioScreen userId={auth.user.id} today={trainingDay(new Date(), timeZone)} /><PageReady /></>;
}
