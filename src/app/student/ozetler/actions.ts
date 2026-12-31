'use server';

import { getAdminDb } from "@/lib/firebase-admin";
import {
    ensureContainerCurriculumFresh,
    readCurriculumManifestCached,
    readCurriculumTextCached,
} from '@/lib/live-curriculum-sync';

async function resolveOzetMeta(
    courseId: string,
    unitId: string,
    topicId?: string
): Promise<{ title: string; courseName: string }> {
    let title = '';
    let courseName = 'Ders';
    try {
        const manifest = await readCurriculumManifestCached();
        for (const group of manifest?.classGroups || []) {
            const c = (group.courses || []).find((x: any) => x.id === courseId);
            if (!c) continue;
            courseName = c.title || courseName;
            const u = (c.units || []).find((x: any) => x.id === unitId);
            if (u) {
                if (topicId) {
                    const t = (u.topics || []).find((x: any) => x.id === topicId);
                    if (t?.title) title = t.title;
                } else {
                    title = u.title || '';
                }
            }
            break;
        }
    } catch (mErr) {
        console.warn("Manifest lookup error for ozet:", mErr);
    }
    return { title, courseName };
}

export async function getSingleOzet(
    courseId: string,
    unitId: string,
    topicId?: string
): Promise<{ data?: { title: string; htmlContent: string; courseName: string }; error?: string }> {
    await ensureContainerCurriculumFresh().catch(() => false);
    try {
        const targetId = topicId || unitId;

        // 1. STATİK HTML DOSYASI (mtime önbellekli, 0 Firestore okuması)
        let htmlContent = (await readCurriculumTextCached(`ozetler/${targetId}.html`)) || '';
        let { title, courseName } = await resolveOzetMeta(courseId, unitId, topicId);

        if (htmlContent.trim().length > 0) {
            return {
                data: {
                    title: title || 'Konu Özeti',
                    htmlContent,
                    courseName
                }
            };
        }

        // 2. FIRESTORE FALLBACK (yalnızca statik dosya yoksa, Admin SDK minimal alan)
        try {
            const adminDb = getAdminDb();
            const courseRef = adminDb.collection('courses').doc(courseId);
            const targetRef = topicId
                ? courseRef.collection('units').doc(unitId).collection('topics').doc(topicId)
                : courseRef.collection('units').doc(unitId);

            const [docSnap, courseSnap] = await Promise.all([
                targetRef.get(),
                courseRef.get()
            ]);

            if (!docSnap.exists) {
                return { error: "İçerik bulunamadı." };
            }

            const data = docSnap.data() as any;
            const courseData = courseSnap.exists ? (courseSnap.data() as any) : null;

            if (!data?.htmlContent) {
                return { error: "Bu konu için interaktif özet içeriği henüz eklenmemiş." };
            }

            return {
                data: {
                    title: data.title || title || 'Konu Özeti',
                    htmlContent: data.htmlContent,
                    courseName: courseData?.title || courseName
                }
            };
        } catch (adminErr) {
            console.warn("Admin Firestore fallback error for ozet:", adminErr);
            return { error: "Veri çekilirken bir hata oluştu." };
        }
    } catch (e: any) {
        console.error("Error fetching single ozet:", e);
        return { error: "Veri çekilirken bir hata oluştu." };
    }
}
