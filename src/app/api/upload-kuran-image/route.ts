import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { getAdminAuth, getAdminDb, getAdminStorageBucket } from '@/lib/firebase-admin';
import { getVerifiedServerUser, sanitizePathSegment } from '@/lib/server-auth';

const ALLOWED_MIME_TYPES: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
};

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

async function verifyTeacherCaller(request: NextRequest) {
    const authHeader = request.headers.get('authorization');
    if (authHeader?.startsWith('Bearer ')) {
        const idToken = authHeader.slice('Bearer '.length).trim();
        if (idToken) {
            try {
                const decoded = await getAdminAuth().verifyIdToken(idToken);
                const userSnap = await getAdminDb().collection('users').doc(decoded.uid).get();
                if (userSnap.exists) {
                    const role = userSnap.data()?.role;
                    if (role === 'teacher' || role === 'superadmin') {
                        return { uid: decoded.uid, role };
                    }
                }
            } catch {
                // Fall back to cookie-based verification
            }
        }
    }

    const cookieUser = await getVerifiedServerUser();
    if (cookieUser && (cookieUser.role === 'teacher' || cookieUser.role === 'superadmin')) {
        return cookieUser;
    }

    return null;
}

/**
 * Kur'an okuma sayfası görsellerini doğrudan Firebase Storage'a yükler ve
 * kalıcı indirme URL'ini (https://firebasestorage.googleapis.com/...) döner.
 */
export async function POST(request: NextRequest) {
    try {
        const caller = await verifyTeacherCaller(request);
        if (!caller) {
            return NextResponse.json(
                { success: false, error: 'Bu işlem için yetkili öğretmen oturumu gereklidir.' },
                { status: 401 }
            );
        }

        const formData = await request.formData();
        const file = formData.get('file') as File | null;
        const rawGrade = String(formData.get('grade') || '5').trim();
        const rawPageId = String(formData.get('pageId') || '').trim();
        const rawPageNumber = String(formData.get('pageNumber') || '1').trim();

        if (!file) {
            return NextResponse.json({ success: false, error: 'Görsel dosyası seçilmedi.' }, { status: 400 });
        }

        const mimeType = (file.type || '').toLowerCase();
        const extFromMime = ALLOWED_MIME_TYPES[mimeType];
        const extFromName = file.name?.split('.').pop()?.toLowerCase();
        const allowedExts = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif']);
        const finalExt = extFromMime || (extFromName && allowedExts.has(extFromName) ? (extFromName === 'jpeg' ? 'jpg' : extFromName) : '');

        if (!finalExt) {
            return NextResponse.json(
                { success: false, error: 'Desteklenmeyen dosya türü. Lütfen JPG, PNG, WebP veya GIF yükleyin.' },
                { status: 400 }
            );
        }

        if (file.size <= 0) {
            return NextResponse.json({ success: false, error: 'Seçilen görsel dosyası boş.' }, { status: 400 });
        }

        if (file.size > MAX_FILE_SIZE_BYTES) {
            return NextResponse.json(
                { success: false, error: 'Görsel dosya boyutu en fazla 10 MB olabilir.' },
                { status: 400 }
            );
        }

        const gradeSegment = sanitizePathSegment(rawGrade.replace(/[^0-9]/g, '') || '5');
        const pageSegment = rawPageId
            ? sanitizePathSegment(rawPageId.replace(/[^a-zA-Z0-9_-]/g, '_'))
            : `sayfa${sanitizePathSegment(rawPageNumber.replace(/[^0-9]/g, '') || '1')}`;

        const objectPath = `kuran-book-pages/grade-${gradeSegment}/${pageSegment}_${Date.now()}.${finalExt}`;
        const downloadToken = randomUUID();
        const contentType = mimeType && mimeType.startsWith('image/') ? mimeType : `image/${finalExt === 'jpg' ? 'jpeg' : finalExt}`;

        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);

        const bucket = getAdminStorageBucket();
        const fileRef = bucket.file(objectPath);

        await fileRef.save(buffer, {
            resumable: false,
            metadata: {
                contentType,
                cacheControl: 'public, max-age=31536000',
                metadata: {
                    firebaseStorageDownloadTokens: downloadToken,
                    uploadedBy: caller.uid,
                    grade: gradeSegment,
                    pageId: pageSegment,
                },
            },
        });

        const url = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(objectPath)}?alt=media&token=${downloadToken}`;

        return NextResponse.json({
            success: true,
            url,
            storagePath: objectPath,
            bucket: bucket.name,
            size: file.size,
        });
    } catch (error: any) {
        console.error('upload-kuran-image error:', error);
        return NextResponse.json(
            { success: false, error: error?.message || 'Görsel Firebase Storage\'a yüklenirken hata oluştu.' },
            { status: 500 }
        );
    }
}
