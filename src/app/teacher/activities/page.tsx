
"use client";

import { useState, useEffect } from 'react';
import { ActivitiesClientPage } from './client-page';
import { Loader2 } from 'lucide-react';
import { getActivitiesPageData } from './actions';
import type { EnrichedClass } from './actions';


export default function ActivitiesPage() {
    const [data, setData] = useState<EnrichedClass[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            setIsLoading(true);
            const result = await getActivitiesPageData();
            setData(result);
            setIsLoading(false);
        };
        fetchData();
    }, []);

    if (isLoading) {
        return (
            <div className="flex min-h-[100dvh] w-full items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]">
                <Loader2 className="h-10 w-10 animate-spin text-sky-500" />
            </div>
        );
    }
    
    return <ActivitiesClientPage data={data} />;
}
