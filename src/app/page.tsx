
'use client';

import React, { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { PageContent, type PublicClass } from './page-content';
import { getCurriculumForSelection } from '@/components/actions/get-curriculum-for-selection';

export default function Home() {
  const { user, loading } = useAuth();
  const [classGroups, setClassGroups] = useState<PublicClass[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    // HIZLI AÇILIŞ İÇİN: isStatic parametresi 'true' yapıldı.
    // Bu sayede veritabanı yerine 'public/curriculum/manifest.json' dosyası kullanılır.
    if (!loading) {
      setDataLoading(true);
      getCurriculumForSelection('portal', true)
        .then(res => {
          if (!isMounted) return;
          if (res.classGroups) {
            setClassGroups(res.classGroups as any);
          }
          setDataLoading(false);
        })
        .catch(err => {
          if (!isMounted) return;
          console.error("Failed to fetch curriculum from static manifest:", err);
          setDataLoading(false);
        });
    }
    return () => {
      isMounted = false;
    };
  }, [loading]);

  if (loading || (dataLoading && !user)) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-10 w-10 animate-spin text-emerald-600" />
          <p className="text-xs font-extrabold uppercase tracking-widest text-slate-500">Yükleniyor</p>
        </div>
      </div>
    );
  }
  
  return <PageContent classGroups={classGroups} />;
}
