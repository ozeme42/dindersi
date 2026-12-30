import { Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { ExamResultsDetailClientPage } from './client-page';

export default function TeacherExamResultsDetailPage() {
    return (
        <Suspense
            fallback={
                <div className="flex min-h-[100dvh] items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]">
                    <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
                </div>
            }
        >
            <ExamResultsDetailClientPage />
        </Suspense>
    );
}
