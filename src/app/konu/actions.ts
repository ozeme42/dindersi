'use server';

import { FieldPath } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebase-admin';

/**
 * Statik özet HTML dosyası bulunamadığında konu belgesindeki `htmlContent`
 * alanını yalnızca gerekli alanı seçerek (select) döner.
 */
export async function getTopicHtmlFallbackAction(params: {
    courseId: string;
    unitId: string;
    topicId: string;
}): Promise<{ htmlContent: string | null }> {
    const { courseId, unitId, topicId } = params;
    if (!courseId || !unitId || !topicId) return { htmlContent: null };
    try {
        const adminDb = getAdminDb();
        const snap = await adminDb
            .collection(`courses/${courseId}/units/${unitId}/topics`)
            .select('htmlContent')
            .where(FieldPath.documentId(), '==', topicId)
            .limit(1)
            .get();
        if (!snap.empty) {
            const html = snap.docs[0].get('htmlContent');
            return { htmlContent: typeof html === 'string' ? html : null };
        }
    } catch (error) {
        console.warn('getTopicHtmlFallbackAction warning:', error);
    }
    return { htmlContent: null };
}
