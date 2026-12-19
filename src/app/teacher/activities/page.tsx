'use client';

import { useState, useEffect, useCallback } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { ActivitiesClientPage } from './client-page';
import { getActivitiesPageData } from './actions';
import type { EnrichedClass } from './actions';

export default function ActivitiesPage() {
  const [data, setData] = useState<EnrichedClass[]>([]);
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading');

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      setData(await getActivitiesPageData());
      setStatus('ready');
    } catch (error) {
      console.error('Etkinlik verisi yüklenemedi:', error);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (status === 'ready') return <ActivitiesClientPage data={data} />;

  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center gap-5 overflow-hidden bg-[#F3F4FB] px-4">
      <div aria-hidden className="pointer-events-none absolute -top-24 right-[-4rem] h-[420px] w-[420px] rounded-full bg-fuchsia-300/30 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute bottom-[-8rem] left-[-6rem] h-[420px] w-[420px] rounded-full bg-indigo-300/30 blur-3xl" />
      {status === 'loading' ? (
        <>
          <div className="relative flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 shadow-xl shadow-indigo-500/30">
            <Loader2 className="h-10 w-10 animate-spin text-white" aria-label="Yükleniyor" />
          </div>
          <p className="font-headline text-xl font-bold text-slate-700">Etkinlikler hazırlanıyor</p>
        </>
      ) : (
        <div className="relative w-full max-w-xl rounded-3xl border-2 border-slate-200/80 bg-white p-8 text-center shadow-[0_24px_60px_-30px_rgba(79,70,229,0.45)]">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-fuchsia-500 text-white shadow-lg shadow-fuchsia-500/25">
            <RefreshCw className="h-7 w-7" />
          </div>
          <p className="text-lg font-semibold text-slate-700">
            Etkinlikler yüklenemedi. İnternet bağlantısını kontrol edin.
          </p>
          <button
            type="button"
            onClick={load}
            className="mt-5 inline-flex min-h-[56px] touch-manipulation items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-8 text-lg font-bold text-white shadow-lg shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 active:scale-[0.98] outline-none focus-visible:ring-4 focus-visible:ring-amber-300"
          >
            <RefreshCw className="h-5 w-5" />
            Tekrar dene
          </button>
        </div>
      )}
    </div>
  );
}
