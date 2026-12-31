'use server';

import { getAdminDb } from '@/lib/firebase-admin';
import {
    ensureContainerCurriculumFresh,
    isStaticCurriculumSyncHealthy,
    readCurriculumJsonCached,
    readCurriculumManifestCached,
} from '@/lib/live-curriculum-sync';

function sortByTitle<T extends { title?: string }>(items: T[]): T[] {
    return [...(items || [])].sort((a, b) =>
        (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true })
    );
}

/**
 * Oyun/smartboard kurulum sihirbazları için sınıf ve ders ağacını tek çağrıda döner.
 * Öncelik: sunucudaki statik manifest (0 Firestore okuması, sunucu RAM/mtime önbelleği).
 * Manifest yoksa minimal alanlarla Admin SDK fallback çalışır.
 */
export async function getGameSetupInitialDataAction(): Promise<{
    classes: any[];
    courses: any[];
}> {
    try {
        await ensureContainerCurriculumFresh().catch(() => false);
        const manifest = await readCurriculumManifestCached();
        if (manifest?.classGroups?.length) {
            const classesJson = await readCurriculumJsonCached<any[]>('classes.json');
            const classes = Array.isArray(classesJson) && classesJson.length > 0
                ? classesJson
                : manifest.classGroups.map((g: any, i: number) => ({
                    id: `class-${g.name}`,
                    name: g.name,
                    grade: g.name,
                    branches: ['A', 'B', 'C', 'D'],
                    createdAt: i,
                }));
            const gradeToClassId = new Map<string, string>();
            for (const c of classes) {
                const grade = String(c.name || '').replace(/[^0-9]/g, '');
                if (grade) gradeToClassId.set(grade, c.id);
                gradeToClassId.set(String(c.name || ''), c.id);
                gradeToClassId.set(c.id, c.id);
            }
            const courses = manifest.classGroups.flatMap((g: any) => {
                const classId = gradeToClassId.get(String(g.name)) || `class-${g.name}`;
                return (g.courses || []).map((c: any) => ({
                    ...c,
                    classId,
                    className: g.name,
                    units: sortByTitle<any>(c.units || []).map((u: any) => ({
                        ...u,
                        courseId: c.id,
                        topics: sortByTitle<any>(u.topics || []).map((t: any) => ({ ...t, unitId: u.id })),
                    })),
                }));
            });
            return { classes, courses };
        }

        if (isStaticCurriculumSyncHealthy()) {
            return { classes: [], courses: [] };
        }

        // Admin SDK fallback (select ile minimal alanlar)
        const adminDb = getAdminDb();
        const [classesSnap, coursesSnap] = await Promise.all([
            adminDb.collection('classes').select('name', 'branches', 'createdAt', 'isPublished').get(),
            adminDb.collection('courses').select('title', 'classId', 'className', 'isTeacherOnly', 'isSummerSchool').get(),
        ]);
        const classes = classesSnap.docs
            .map((d) => ({ id: d.id, ...(d.data() as any) }))
            .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'tr', { numeric: true }));
        const rawCourses = coursesSnap.docs
            .map((d) => ({ id: d.id, ...(d.data() as any) }))
            .sort((a, b) => (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true }));
        const courses = await Promise.all(rawCourses.map(async (c) => {
            if (!c.classId) return c;
            try {
                const unitsSnap = await adminDb
                    .collection(`courses/${c.id}/units`)
                    .select('title', 'order', 'hasFlowContent', 'hasOzetContent', 'hasYazilacaklarContent', 'hasUnitOzet')
                    .get();
                const units = await Promise.all(sortByTitle<any>(unitsSnap.docs.map((u) => ({ id: u.id, ...(u.data() as any) }))).map(async (u) => {
                    try {
                        const topicsSnap = await adminDb
                            .collection(`courses/${c.id}/units/${u.id}/topics`)
                            .select('title', 'order', 'hasFlowContent', 'hasOzetContent', 'hasYazilacaklarContent', 'isPublished')
                            .get();
                        return { ...u, topics: sortByTitle<any>(topicsSnap.docs.map((t) => ({ id: t.id, ...(t.data() as any) }))) };
                    } catch {
                        return { ...u, topics: [] };
                    }
                }));
                return { ...c, units };
            } catch {
                return { ...c, units: [] };
            }
        }));
        return { classes, courses };
    } catch (error) {
        console.warn('getGameSetupInitialDataAction warning:', error);
        return { classes: [], courses: [] };
    }
}

/**
 * Sınıfları şubeleriyle birlikte statik `classes.json` dosyasından (0 Firestore okuması) döner.
 * Dosya yoksa manifest sınıf gruplarına, o da yoksa Admin SDK'ya düşer.
 */
export async function getGameSetupClassesAction(): Promise<any[]> {
    try {
        await ensureContainerCurriculumFresh().catch(() => false);
        const cached = await readCurriculumJsonCached<any[]>('classes.json');
        if (Array.isArray(cached) && cached.length > 0) {
            return cached;
        }
        const manifest = await readCurriculumManifestCached();
        if (manifest?.classGroups?.length) {
            return manifest.classGroups.map((cg: any, i: number) => ({
                id: `class-${cg.name}`,
                name: cg.name,
                grade: cg.name,
                branches: ['A', 'B', 'C', 'D'],
                createdAt: i,
            }));
        }
        if (isStaticCurriculumSyncHealthy()) {
            return [];
        }
        const adminDb = getAdminDb();
        const snap = await adminDb.collection('classes').select('name', 'branches', 'createdAt', 'isPublished').get();
        return snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as any) }))
            .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'tr', { numeric: true }));
    } catch (error) {
        console.warn('getGameSetupClassesAction warning:', error);
        return [];
    }
}

/**
 * Sanal (guest) öğrencileri statik dosyadan (0 Firestore okuması) döner.
 */
export async function getGameSetupGuestStudentsAction(): Promise<any[]> {
    try {
        await ensureContainerCurriculumFresh().catch(() => false);
        const cached = await readCurriculumJsonCached<any[]>('guest-students.json');
        if (Array.isArray(cached)) {
            return cached;
        }
        if (isStaticCurriculumSyncHealthy()) {
            return [];
        }
        const adminDb = getAdminDb();
        const snap = await adminDb
            .collection('users')
            .select('displayName', 'class', 'role', 'avatar', 'score', 'createdAt')
            .where('role', '==', 'guest')
            .get();
        return snap.docs.map((d) => ({ uid: d.id, ...(d.data() as any) }));
    } catch (error) {
        console.warn('getGameSetupGuestStudentsAction warning:', error);
        return [];
    }
}

/**
 * İçerik/soru stüdyosu sayfaları için sınıf-ders-ünite-konu ağacını ve
 * sayaç haritasını tek çağrıda döner. Statik manifest + JSON önceliklidir
 * (0 istemci Firestore okuması, 0 istemci manifest indirmesi).
 */
export async function getContentTreeAction(
    countsFileName: 'activity-counts.json' | 'question-counts.json'
): Promise<{
    classes: any[];
    courses: any[];
    counts: Record<string, number>;
}> {
    try {
        await ensureContainerCurriculumFresh().catch(() => false);
        const [{ classes, courses }, countsRaw] = await Promise.all([
            getGameSetupInitialDataAction(),
            readCurriculumJsonCached<Record<string, number>>(countsFileName),
        ]);

        const classesList = (classes || []).map((c: any) => ({
            ...c,
            name: String(c.name || '').includes('Sınıf') ? c.name : `${c.name}. Sınıf`,
        }));
        const classIdToName = new Map<string, string>();
        for (const c of classesList) classIdToName.set(c.id, c.name);

        const coursesList = (courses || []).map((c: any) => ({
            id: c.id,
            title: c.title,
            classId: c.classId,
            className: classIdToName.get(c.classId) || c.className || '',
            isTeacherOnly: Boolean(c.isTeacherOnly),
            units: (c.units || []).map((u: any) => ({
                id: u.id,
                title: u.title,
                courseId: c.id,
                topics: (u.topics || []).map((t: any) => ({
                    id: t.id,
                    title: t.title,
                    unitId: u.id,
                    sourceText: t.sourceText || '',
                })),
            })),
        }));

        const counts: Record<string, number> =
            countsRaw && typeof countsRaw === 'object' && !Array.isArray(countsRaw) ? countsRaw : {};
        return { classes: classesList, courses: coursesList, counts };
    } catch (error) {
        console.warn('getContentTreeAction warning:', error);
        return { classes: [], courses: [], counts: {} };
    }
}

/**
 * Oyun oynatma sayfaları için sınıf bilgisini ve sanal öğrenci havuzunu
 * statik dosyalardan (0 Firestore okuması) çözer. URL parametreleri yedeklidir.
 */
export async function getGamePlaySetupAction(params: {
    classId?: string | null;
    className?: string | null;
    summerSchoolClassName?: string;
}): Promise<{ classData: any | null; students: any[] }> {
    try {
        const classId = params.classId || '';
        const classNameParam = params.className || '';
        const summerName = params.summerSchoolClassName || 'Yaz Okulu Havuzu';
        const allGuests = await getGameSetupGuestStudentsAction();

        const resolveGuestsForClass = (targetClassName: string): any[] => {
            const normalized = (targetClassName || '').trim().toLowerCase();
            const gradeVal = normalized.match(/\d+/)?.[0] || '';
            return allGuests.filter((u: any) => {
                const sc = String(u.class || '').trim().toLowerCase();
                const sGrade = sc.match(/\d+/)?.[0] || '';
                return gradeVal ? sGrade === gradeVal : sc.includes(normalized);
            });
        };

        if (classId) {
            const classes = await getGameSetupClassesAction();
            let classData: any | null =
                classes.find((c: any) => c.id === classId) ||
                (classNameParam
                    ? classes.find((c: any) => c.name === classNameParam || `${c.name}. Sınıf` === classNameParam)
                    : null) ||
                null;

            const gradeVal = (classNameParam || classId).replace(/[^0-9]/g, '') || '5';
            if (!classData) {
                classData = {
                    id: classId,
                    name: classNameParam || `${gradeVal}. Sınıf`,
                    branches: ['A', 'B', 'C', 'D'],
                    createdAt: new Date().toISOString(),
                };
            }
            return { classData, students: resolveGuestsForClass(classData.name || classNameParam || classId) };
        }

        const filtered = allGuests.filter((u: any) => u.class === summerName);
        return { classData: null, students: filtered.length > 0 ? filtered : allGuests };
    } catch (error) {
        console.warn('getGamePlaySetupAction warning:', error);
        return { classData: null, students: [] };
    }
}

/**
 * Manifestte bulunmayan dersler için üniteleri minimal alanlarla döner.
 */
export async function getCourseUnitsForSetupAction(courseId: string): Promise<any[]> {
    if (!courseId) return [];
    try {
        const adminDb = getAdminDb();
        const snap = await adminDb
            .collection(`courses/${courseId}/units`)
            .select('title', 'order', 'hasFlowContent', 'hasOzetContent', 'hasYazilacaklarContent', 'hasUnitOzet')
            .get();
        return sortByTitle<any>(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
    } catch (error) {
        console.warn('getCourseUnitsForSetupAction warning:', error);
        return [];
    }
}

/**
 * Manifestte bulunmayan üniteler için konuları minimal alanlarla döner.
 */
export async function getUnitTopicsForSetupAction(params: {
    courseId: string;
    unitId: string;
}): Promise<any[]> {
    const { courseId, unitId } = params;
    if (!courseId || !unitId) return [];
    try {
        const adminDb = getAdminDb();
        const snap = await adminDb
            .collection(`courses/${courseId}/units/${unitId}/topics`)
            .select('title', 'order', 'hasFlowContent', 'hasOzetContent', 'hasYazilacaklarContent', 'isPublished')
            .get();
        return sortByTitle<any>(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
    } catch (error) {
        console.warn('getUnitTopicsForSetupAction warning:', error);
        return [];
    }
}
