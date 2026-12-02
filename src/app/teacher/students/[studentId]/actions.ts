

'use server';

import { getAdminDb } from "@/lib/firebase-admin";
import { requireTeacher, serializeFirestoreData } from "@/lib/server-auth";
import type { UserProfile, StudentDetails, ScoreEvent, Course, QuestionBankStats } from "@/lib/types";
import { unstable_noStore as noStore } from 'next/cache';
import { getCourseQuestionBankStats } from '@/app/student/soru-bankasi/actions';

import fs from 'fs/promises';
import path from 'path';

let CACHED_MANIFEST: { timestamp: number; data: any } | null = null;
const MANIFEST_TTL = 1000 * 60 * 30;

async function getLoadedManifest(): Promise<any | null> {
    if (CACHED_MANIFEST && (Date.now() - CACHED_MANIFEST.timestamp < MANIFEST_TTL)) {
        return CACHED_MANIFEST.data;
    }
    const filePath = path.join(process.cwd(), 'public', 'curriculum', 'manifest.json');
    try {
        const fileContent = await fs.readFile(filePath, 'utf-8');
        const data = JSON.parse(fileContent);
        CACHED_MANIFEST = { timestamp: Date.now(), data };
        return data;
    } catch (e) {
        return null;
    }
}

// This new, single function fetches all necessary data in one go.
export async function getStudentDetails(studentId: string): Promise<{ data?: StudentDetails; error?: string }> {
    noStore();
    if (!studentId) {
        return { error: 'Öğrenci ID\'si bulunamadı.' };
    }

    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();

        const studentSnap = await adminDb.collection('users').doc(studentId).get();

        if (!studentSnap.exists) {
            return { error: "Öğrenci bulunamadı." };
        }
        
        const profileData = studentSnap.data()!;
        if (caller.role !== 'superadmin') {
            const sameSchool = caller.schoolName && profileData.schoolName &&
                caller.schoolName.trim().toLocaleLowerCase('tr') === String(profileData.schoolName).trim().toLocaleLowerCase('tr');
            const sameTeacher = profileData.teacherId === caller.uid;
            if (!sameSchool && !sameTeacher) {
                return { error: 'Bu öğrencinin detaylarını görüntüleme yetkiniz yok.' };
            }
        }

        const serializableProfile = {
            ...serializeFirestoreData(profileData),
            uid: studentSnap.id,
        } as UserProfile;

        const [recentActivitySnapshot, coursesSnapshot, progressSnapshot, manifest] = await Promise.all([
            adminDb.collection('scoreEvents').where('userId', '==', studentId).get().catch((err) => {
                console.warn("Could not fetch recent activity for student:", err);
                return null;
            }),
            adminDb.collection("courses").get(),
            adminDb.collection(`users/${studentId}/progress`).get(),
            getLoadedManifest(),
        ]);
        
        const recentActivity: ScoreEvent[] = recentActivitySnapshot 
            ? recentActivitySnapshot.docs.map(doc => {
                const data = serializeFirestoreData(doc.data());
                return {
                    ...data,
                    id: doc.id,
                } as ScoreEvent;
            }).sort((a, b) => {
                const tA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
                const tB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
                return tB - tA;
            }).slice(0, 10)
            : [];
        
        const allCoursesMap = new Map(coursesSnapshot.docs.map(doc => [doc.id, { id: doc.id, ...doc.data() } as Course]));

        const manifestTopicCounts = new Map<string, number>();
        if (manifest?.classGroups) {
            for (const cg of manifest.classGroups) {
                for (const c of cg.courses || []) {
                    let count = 0;
                    for (const u of c.units || []) {
                        count += (u.topics || []).length;
                    }
                    manifestTopicCounts.set(c.id, count);
                }
            }
        }
        
        const coursesProgress = await Promise.all(progressSnapshot.docs.map(async (progressDoc) => {
            const courseId = progressDoc.id;
            const course = allCoursesMap.get(courseId);
            
            if (!course) return null;
            
            let totalTopics = 0;
            if (manifestTopicCounts.has(courseId)) {
                totalTopics = manifestTopicCounts.get(courseId) || 0;
            } else {
                const unitsSnap = await adminDb.collection('courses').doc(courseId).collection('units').get();
                for (const unitDoc of unitsSnap.docs) {
                    const countSnap = await adminDb.collection(`courses/${courseId}/units/${unitDoc.id}/topics`).count().get();
                    totalTopics += countSnap.data().count;
                }
            }

            const completedTopics = progressDoc.data().completedTopics || [];

            return {
                courseId: courseId,
                courseName: course.title,
                completedTopics: completedTopics.length,
                totalTopics: totalTopics,
                progress: totalTopics > 0 ? Math.round((completedTopics.length / totalTopics) * 100) : 0,
            };
        }));
        
        // Fetch Question Bank Stats in parallel
        const rawQBStats = await Promise.all(
            Array.from(allCoursesMap.values()).map(async (course) => {
                const stats = await getCourseQuestionBankStats(course.id, studentId);
                if (stats.totalTests > 0 || stats.passedTests > 0) {
                    return {
                        ...stats,
                        courseId: course.id,
                        courseName: course.title,
                    };
                }
                return null;
            })
        );
        const questionBankStats: QuestionBankStats[] = rawQBStats.filter((s): s is QuestionBankStats => s !== null);
        
        const finalData = {
            profile: serializableProfile,
            recentActivity: recentActivity,
            coursesProgress: coursesProgress.filter((c): c is NonNullable<typeof c> => c !== null && c.totalTopics > 0),
            questionBankStats: questionBankStats
        };
        
        return { data: JSON.parse(JSON.stringify(finalData)) };

    } catch (error: any) {
        console.error(`Error fetching student details for ${studentId}:`, error);
        if (error.code === 'failed-precondition') {
             return { error: `Veritabanı indeksi eksik veya oluşturuluyor. Lütfen birkaç dakika sonra tekrar deneyin veya aşağıdaki linki kullanın: ${error.message}` };
        }
        return { error: 'Öğrenci detayları yüklenirken bir hata oluştu.' };
    }
}
