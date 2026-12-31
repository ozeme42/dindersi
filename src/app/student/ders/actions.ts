'use server';

import fs from 'fs/promises';
import path from 'path';
import { FieldPath, FieldValue } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebase-admin';
import {
    ensureContainerCurriculumFresh,
    readCurriculumManifestCached,
} from '@/lib/live-curriculum-sync';

const FLOWS_DIR = path.join(process.cwd(), 'public', 'curriculum', 'flows');

function sortByTitle<T extends { title?: string }>(items: T[]): T[] {
    return [...(items || [])].sort((a, b) =>
        (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true })
    );
}

async function fileExists(filePath: string): Promise<boolean> {
    try {
        await fs.access(filePath);
        return true;
    } catch {
        return false;
    }
}

async function computeUnitFlowAvailability(units: any[]): Promise<Record<string, boolean>> {
    const candidates = (units || []).filter(u => Boolean(u?.hasFlowContent));
    const entries = await Promise.all(candidates.map(async (u) => {
        const exists = await fileExists(path.join(FLOWS_DIR, `${u.id}.json`));
        return [u.id, exists] as const;
    }));
    return Object.fromEntries(entries);
}

/**
 * Ders yönlendirme sayfası için ilk ünite ID'sini döner.
 * Manifest sunucuda mtime önbelleğiyle okunur; yalnızca manifestte yoksa Firestore'a gider.
 */
export async function getFirstUnitForCourseAction(
    courseId: string
): Promise<{ firstUnitId: string | null }> {
    if (!courseId) return { firstUnitId: null };
    try {
        await ensureContainerCurriculumFresh();
        const manifest = await readCurriculumManifestCached();
        if (manifest?.classGroups) {
            for (const group of manifest.classGroups) {
                const found = (group.courses || []).find((c: any) => c.id === courseId);
                if (found) {
                    const sortedUnits = sortByTitle<any>(found.units || []);
                    return { firstUnitId: sortedUnits[0]?.id || null };
                }
            }
        }

        const adminDb = getAdminDb();
        const unitsSnap = await adminDb
            .collection(`courses/${courseId}/units`)
            .select('title')
            .get();
        const sortedUnits = sortByTitle<any>(unitsSnap.docs.map(d => ({ id: d.id, ...(d.data() as any) })));
        return { firstUnitId: sortedUnits[0]?.id || null };
    } catch (error) {
        console.error('getFirstUnitForCourseAction error:', error);
        return { firstUnitId: null };
    }
}

/**
 * Öğrenci ders/ünite haritası için ders ağacını ve ünite akışı uygunluk bilgisini
 * tek sunucu çağrısında döner. Manifest sunucuda önbellekten okunur; istemciye
 * tüm manifest indirilmez. Manifestte yoksa minimal alanlarla Admin SDK fallback.
 */
export async function getStudentLessonCourseAction(courseId: string): Promise<{
    course: any | null;
    unitFlowAvailability: Record<string, boolean>;
}> {
    if (!courseId) return { course: null, unitFlowAvailability: {} };
    try {
        await ensureContainerCurriculumFresh();
        const manifest = await readCurriculumManifestCached();
        let courseData: any = null;

        if (manifest?.classGroups) {
            for (const group of manifest.classGroups) {
                const found = (group.courses || []).find((c: any) => c.id === courseId);
                if (found) {
                    courseData = found;
                    break;
                }
            }
        }

        if (!courseData) {
            const adminDb = getAdminDb();
            const courseQuery = await adminDb
                .collection('courses')
                .select('title', 'className', 'classId', 'isTeacherOnly')
                .where(FieldPath.documentId(), '==', courseId)
                .limit(1)
                .get();
            if (!courseQuery.empty) {
                const cDoc = courseQuery.docs[0];
                const unitsSnap = await adminDb
                    .collection(`courses/${courseId}/units`)
                    .select('title', 'order', 'hasFlowContent', 'hasOzetContent', 'hasYazilacaklarContent', 'hasUnitOzet')
                    .get();
                const units = await Promise.all(unitsSnap.docs.map(async (uDoc) => {
                    const topicsSnap = await adminDb
                        .collection(`courses/${courseId}/units/${uDoc.id}/topics`)
                        .select('title', 'order', 'hasFlowContent', 'hasOzetContent', 'hasYazilacaklarContent')
                        .get();
                    return {
                        id: uDoc.id,
                        ...(uDoc.data() as any),
                        topics: sortByTitle<any>(topicsSnap.docs.map(t => ({ id: t.id, ...(t.data() as any) }))),
                    };
                }));
                courseData = {
                    id: cDoc.id,
                    ...(cDoc.data() as any),
                    units: sortByTitle<any>(units),
                };
            }
        }

        if (!courseData) {
            return { course: null, unitFlowAvailability: {} };
        }

        const sortedCourse = {
            ...courseData,
            units: sortByTitle<any>(courseData.units || []).map((unit: any) => ({
                ...unit,
                topics: sortByTitle<any>(unit.topics || []),
            })),
        };
        const unitFlowAvailability = await computeUnitFlowAvailability(sortedCourse.units || []);

        return {
            course: JSON.parse(JSON.stringify(sortedCourse)),
            unitFlowAvailability,
        };
    } catch (error) {
        console.error('getStudentLessonCourseAction error:', error);
        return { course: null, unitFlowAvailability: {} };
    }
}

/**
 * Statik akış dosyası bulunamadığında konu belgesindeki `steps` alanını
 * yalnızca gerekli alanı seçerek (select) döner.
 */
export async function getTopicStepsFallbackAction(params: {
    courseId: string;
    unitId: string;
    topicId: string;
}): Promise<{ steps: any[] }> {
    const { courseId, unitId, topicId } = params;
    if (!courseId || !unitId || !topicId) return { steps: [] };
    try {
        const adminDb = getAdminDb();
        const snap = await adminDb
            .collection(`courses/${courseId}/units/${unitId}/topics`)
            .select('steps')
            .where(FieldPath.documentId(), '==', topicId)
            .limit(1)
            .get();
        if (!snap.empty) {
            const steps = snap.docs[0].get('steps');
            if (Array.isArray(steps)) return { steps: JSON.parse(JSON.stringify(steps)) };
        }
    } catch (error) {
        console.warn('getTopicStepsFallbackAction warning:', error);
    }
    return { steps: [] };
}

/**
 * Ders/ünite akışı tamamlama kaydını Admin SDK ile güvenli biçimde yazar.
 * Puan ve tamamlama sayısı sunucuda kullanıcı belgesinden doğrulanır.
 */
export async function saveLessonTopicProgressAction(params: {
    userId: string;
    courseId: string;
    contentId: string;
    courseTitle: string;
    contentTitle: string;
    isUnitFlow: boolean;
    score: number;
}): Promise<{
    success: boolean;
    newCompletionCount?: number;
    totalScore?: number;
    earnedPoints?: boolean;
    alreadyMax?: boolean;
    error?: string;
}> {
    const { userId, courseId, contentId, courseTitle, contentTitle, isUnitFlow } = params;
    if (!userId || !courseId || !contentId) {
        return { success: false, error: 'Eksik parametre.' };
    }

    try {
        const adminDb = getAdminDb();
        const userRef = adminDb.collection('users').doc(userId);
        const progressRef = userRef.collection('progress').doc(courseId);

        const userSnap = await userRef.get();
        if (!userSnap.exists) {
            return { success: false, error: 'Kullanıcı bulunamadı.' };
        }
        const userData = userSnap.data() as any;
        const completedTopics: string[] = Array.isArray(userData?.completedTopics) ? userData.completedTopics : [];
        const counts = userData?.topicCompletionCounts || {};
        const currentCompletionCount = Number(counts?.[contentId] ?? (completedTopics.includes(contentId) ? 1 : 0)) || 0;
        const newCompletionCount = currentCompletionCount + 1;
        const earnedPoints = currentCompletionCount < 2;
        const rawScore = Math.min(Math.max(0, Math.round(Number(params.score) || 0)), 50000);
        const totalScore = earnedPoints ? rawScore : 0;

        const batch = adminDb.batch();
        batch.set(
            progressRef,
            { [contentId]: { completionCount: newCompletionCount, lastCompleted: FieldValue.serverTimestamp() } },
            { merge: true }
        );

        const userUpdates: Record<string, any> = {
            completedTopics: FieldValue.arrayUnion(contentId),
            [`topicCompletionCounts.${contentId}`]: newCompletionCount,
        };
        if (totalScore > 0) {
            userUpdates.score = FieldValue.increment(totalScore);
        }
        batch.set(userRef, userUpdates, { merge: true });

        if (totalScore > 0) {
            const eventRef = adminDb.collection('scoreEvents').doc();
            batch.set(eventRef, {
                userId,
                points: totalScore,
                timestamp: FieldValue.serverTimestamp(),
                gameType: isUnitFlow ? 'Ünite Tamamlama' : 'Ders Tamamlama',
                context: `${courseTitle} - ${contentTitle} (${newCompletionCount}. kez)`,
            });
        }

        await batch.commit();

        return {
            success: true,
            newCompletionCount,
            totalScore,
            earnedPoints,
            alreadyMax: currentCompletionCount > 0 && !earnedPoints,
        };
    } catch (error: any) {
        console.error('saveLessonTopicProgressAction error:', error);
        return { success: false, error: 'İlerleme kaydedilemedi.' };
    }
}
