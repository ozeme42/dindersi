'use client';

import React, { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { useRouter, useParams } from 'next/navigation';
import { getFirstUnitForCourseAction } from '@/app/student/ders/actions';

export default function CourseRedirectPage() {
    const router = useRouter();
    const params = useParams();
    const courseId = params['ders-adi'] as string;
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (courseId) {
            const findFirstUnitAndRedirect = async () => {
                try {
                    const { firstUnitId } = await getFirstUnitForCourseAction(courseId);
                    if (firstUnitId) {
                        router.replace(`/student/ders/${courseId}/${firstUnitId}`);
                    } else {
                        setError("Bu derste henüz ünite bulunmuyor.");
                        router.replace(`/student/soru-bankasi`);
                    }
                } catch (err) {
                    console.error("Redirect failed:", err);
                    setError("Yönlendirme sırasında bir hata oluştu.");
                    router.replace('/student/soru-bankasi');
                }
            };

            findFirstUnitAndRedirect();
        }
    }, [courseId, router]);
    
    if (error) {
        return (
             <div className="flex min-h-[100dvh] items-center justify-center bg-[#f2f7ff] text-rose-600 font-bold p-4 text-center">
                {error}
            </div>
        )
    }

    return (
        <div className="flex min-h-[100dvh] items-center justify-center bg-[#f2f7ff]">
            <Loader2 className="h-10 w-10 animate-spin text-sky-500" />
        </div>
    );
}
