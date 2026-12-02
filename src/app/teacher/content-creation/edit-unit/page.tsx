'use client';

import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';

function EditUnitRedirect() {
    const router = useRouter();
    const searchParams = useSearchParams();

    useEffect(() => {
        const unitId = searchParams.get('unitId');
        const courseId = searchParams.get('courseId');
        if (unitId && courseId) {
            router.replace(`/teacher/content-creation/edit-unit/${unitId}?courseId=${encodeURIComponent(courseId)}`);
        } else {
            router.replace('/teacher/content-creation');
        }
    }, [router, searchParams]);

    return (
        <div className="flex h-screen items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]">
            <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
        </div>
    );
}

export default function EditUnitPage() {
    return (
        <Suspense
            fallback={
                <div className="flex h-screen items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]">
                    <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
                </div>
            }
        >
            <EditUnitRedirect />
        </Suspense>
    );
}
