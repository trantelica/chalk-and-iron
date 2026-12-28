import type { Metadata, Viewport } from 'next';
import '@fontsource/anton/400.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/bungee/400.css';
import '@fontsource/space-grotesk/400.css';
import '@fontsource/space-grotesk/700.css';
import '@fontsource/outfit/400.css';
import '@fontsource/outfit/700.css';
import '@/styles/tokens.generated.css';
import '@/styles/globals.css';
import { RecordUse } from '@/components/record-use';
import { serverClient } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Chalk and Iron',
  description: 'Lifting tracker. Your own LLM project is your coach.',
  appleWebApp: { capable: true, title: 'Chalk and Iron', statusBarStyle: 'black-translucent' },
};

// maximumScale 1 stops the iPhone zooming in when a box is tapped, so the screen keeps its full width (Nathan, 19 Nov).
export const viewport: Viewport = { width: 'device-width', initialScale: 1, maximumScale: 1, viewportFit: 'cover' };

async function look() {
  try {
    const supabase = await serverClient();
    const { data } = await supabase.from('profiles').select('skin, accent, background').maybeSingle();
    return data ?? null;
  } catch {
    return null;
  }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const p = await look();
  return (
    <html lang="en" data-skin={p?.skin ?? 'chalk'} data-accent={p?.accent ?? undefined} data-bg={p?.background ?? 'flat'}>
      <body>{children}<RecordUse /></body>
    </html>
  );
}
