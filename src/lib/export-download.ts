'use client';
import { browserClient } from '@/lib/supabase/browser';
import { buildExportZip, exportFileName, readExport, type ReadTable } from '@/lib/export';

/** Reads each table with the person's own sign-in, a page at a time. */
const readOwn: ReadTable = async (table, orderBy) => {
  const sb = browserClient();
  const rows: Record<string, unknown>[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from(table).select('*').order(orderBy).range(from, from + 999);
    if (error) throw new Error(`Could not read ${table}: ${error.message}`);
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < 1000) return rows;
  }
};

/** Builds the export and hands it to the browser as a download. */
export async function downloadExport(): Promise<void> {
  const now = new Date();
  const zip = buildExportZip(await readExport(readOwn, now));
  const url = URL.createObjectURL(new Blob([zip as BlobPart], { type: 'application/zip' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = exportFileName(now);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
