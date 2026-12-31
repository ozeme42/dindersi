'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { bumpCurriculumFileVersion } from '@/lib/live-curriculum-sync';

const CORE_CURRICULUM_PATHS = [
    '/',
    '/student',
    '/student/soru-bankasi',
    '/student/ozetler',
    '/student/ders-notlari',
    '/student/yazilacaklar',
    '/curriculum',
    '/oyunlar',
    '/extra',
    '/ozetler',
    '/konu',
    '/teacher/questions',
    '/teacher/exam-questions',
    '/teacher/content-creation',
    '/teacher/ders-akisi',
    '/teacher/ozetler',
    '/teacher/smartboard/ozetler',
    '/teacher/smartboard/yazilacaklar',
    '/teacher/smartboard/yazilacaklar/oyun',
    '/teacher/activities',
    '/teacher/activity-data',
    '/teacher/source-texts',
    '/teacher/veri-editoru',
];

/**
 * Clears all server-side in-memory caches, bumps the static curriculum file version
 * so browsers only re-download when content actually changes, and triggers Next.js revalidation.
 */
export async function invalidateAllCurriculumCaches(extraPaths: string[] = []): Promise<void> {
    await bumpCurriculumFileVersion().catch(() => {});

    await Promise.allSettled([
        import('@/lib/quiz-actions').then(m => m.clearStaticGameCache()),
        import('@/components/actions/get-curriculum-for-selection').then(m => m.clearCurriculumSelectionCache()),
        import('@/app/teacher/ders-akisi/actions').then(m => m.clearFlowDataCache()),
        import('@/app/student/soru-bankasi/actions').then(m => m.clearQuestionBankCache()),
        import('@/app/teacher/activities/actions').then(m => m.clearActivitiesManifestCache()),
        import('@/app/teacher/smartboard/yazilacaklar/actions').then(m => m.clearLiveTopicYazilacaklarCache()),
    ]);

    try {
        (revalidateTag as any)('curriculum', 'max');
    } catch {}

    const allPaths = Array.from(new Set([...CORE_CURRICULUM_PATHS, ...extraPaths]));
    for (const p of allPaths) {
        try {
            revalidatePath(p);
        } catch {}
    }
}
