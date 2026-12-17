"use client";

import { useState, useEffect, useCallback } from 'react';
import { Loader2 } from 'lucide-react';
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
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-[#EEF1F6]">
      {status === 'loading' ? (
        <Loader2 className="h-12 w-12 animate-spin text-indigo-700" aria-label="Yükleniyor" />
      ) : (
        <>
          <p className="text-xl text-slate-700">Etkinlikler yüklenemedi. İnternet bağlantısını kontrol edin.</p>
          <button type="button" onClick={load} className="h-14 rounded-2xl bg-indigo-700 px-8 text-lg font-bold text-white">
            Tekrar dene
          </button>
        </>
      )}
    </div>
  );
}