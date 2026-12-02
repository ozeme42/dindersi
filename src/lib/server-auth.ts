import { cookies } from 'next/headers';
import { getAdminAuth, getAdminDb } from '@/lib/firebase-admin';
import type { Firestore, WriteBatch } from 'firebase-admin/firestore';

export const SESSION_COOKIE_NAME = 'dindersi_token';

export type VerifiedServerUser = {
    uid: string;
    role: 'student' | 'teacher' | 'superadmin' | 'guest' | 'pending';
    schoolName?: string;
    displayName?: string;
    email?: string;
};

/**
 * HTTP-only oturum çerezindeki Firebase ID token'ı doğrular ve
 * Firestore kullanıcı belgesinden yetkili rolü getirir.
 */
export async function getVerifiedServerUser(): Promise<VerifiedServerUser | null> {
    if (process.env.NEXT_PUBLIC_STATIC_BUILD === 'true') {
        return {
            uid: 'static_teacher',
            role: 'teacher',
            displayName: 'Öğretmen (Statik)',
            email: 'teacher@static.com',
        };
    }

    try {
        const cookieStore = await cookies();
        const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
        if (!token) return null;

        const adminAuth = getAdminAuth();
        const decoded = await adminAuth.verifyIdToken(token);
        const adminDb = getAdminDb();
        const userSnap = await adminDb.collection('users').doc(decoded.uid).get();

        if (!userSnap.exists) return null;
        const data = userSnap.data() || {};

        return {
            uid: decoded.uid,
            role: data.role || 'student',
            schoolName: data.schoolName || '',
            displayName: data.displayName || '',
            email: data.email || decoded.email || '',
        };
    } catch {
        return null;
    }
}

/**
 * Çağrının doğrulanmış bir öğretmen veya süper admin oturumuyla yapıldığını zorunlu kılar.
 */
export async function requireTeacher(): Promise<VerifiedServerUser> {
    const user = await getVerifiedServerUser();
    if (!user || (user.role !== 'teacher' && user.role !== 'superadmin')) {
        throw new Error('Bu işlem için yetkili öğretmen oturumu gereklidir.');
    }
    return user;
}

/**
 * Çağrının yalnızca süper admin oturumuyla yapıldığını zorunlu kılar.
 */
export async function requireSuperadmin(): Promise<VerifiedServerUser> {
    const user = await getVerifiedServerUser();
    if (!user || user.role !== 'superadmin') {
        throw new Error('Bu işlem için süper admin yetkisi gereklidir.');
    }
    return user;
}

/**
 * Dosya yolu parçalarını path-traversal saldırılarına karşı doğrular ve temizler.
 */
export function sanitizePathSegment(segment: string): string {
    const clean = (segment || '').trim();
    if (!clean || !/^[a-zA-Z0-9_-]+$/.test(clean)) {
        throw new Error('Geçersiz dosya veya kimlik parametresi.');
    }
    return clean;
}

/**
 * Firestore'un 500 işlem/batch sınırına takılmamak için toplu yazma/silme işlemlerini
 * 450'lik parçalar halinde güvenle uygular.
 */
export async function commitBatchInChunks<T>(
    adminDb: Firestore,
    items: T[],
    applyOp: (batch: WriteBatch, item: T) => void,
    chunkSize = 450
): Promise<void> {
    for (let i = 0; i < items.length; i += chunkSize) {
        const chunk = items.slice(i, i + chunkSize);
        const batch = adminDb.batch();
        for (const item of chunk) {
            applyOp(batch, item);
        }
        await batch.commit();
    }
}

/**
 * Firestore Timestamp alanlarını Next.js Server Action serileştirmesi için ISO metne çevirir.
 */
export function serializeFirestoreData<T>(data: T): T {
    if (data === null || data === undefined) return data;
    if (Array.isArray(data)) {
        return data.map(serializeFirestoreData) as unknown as T;
    }
    if (typeof (data as { toDate?: () => Date })?.toDate === 'function') {
        return (data as unknown as { toDate: () => Date }).toDate().toISOString() as unknown as T;
    }
    if (data instanceof Date) {
        return data.toISOString() as unknown as T;
    }
    if (typeof data === 'object' && Object.prototype.toString.call(data) === '[object Object]') {
        const result: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
            result[k] = serializeFirestoreData(v);
        }
        return result as T;
    }
    return data;
}
