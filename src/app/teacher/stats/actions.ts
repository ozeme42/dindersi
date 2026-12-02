
'use server';

import { getAdminDb } from "@/lib/firebase-admin";
import { requireTeacher, serializeFirestoreData } from "@/lib/server-auth";
import type { UserProfile, Course, QuestionBankStats, TestResult } from "@/lib/types";
import { unstable_noStore as noStore } from 'next/cache';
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

export async function getGeneralStats() {
    noStore();
    const caller = await requireTeacher();
    const adminDb = getAdminDb();

    let studentQuery: FirebaseFirestore.Query = adminDb.collection("users").where("role", "==", "student");
    if (caller.role !== 'superadmin' && caller.schoolName) {
        studentQuery = studentQuery.where("schoolName", "==", caller.schoolName);
    }

    const kolayQuery = adminDb.collection("questions").where("difficulty", "in", ["Kolay", "kolay"]);
    const ortaQuery = adminDb.collection("questions").where("difficulty", "in", ["Orta", "orta"]);
    const zorQuery = adminDb.collection("questions").where("difficulty", "in", ["Zor", "zor"]);

    const [studentSnap, kolaySnap, ortaSnap, zorSnap] = await Promise.all([
        studentQuery.get(),
        kolayQuery.count().get().catch(() => null),
        ortaQuery.count().get().catch(() => null),
        zorQuery.count().get().catch(() => null),
    ]);

    const allStudents = studentSnap.docs.map(doc => ({
        uid: doc.id,
        ...serializeFirestoreData(doc.data()),
    } as UserProfile));
    
    const topStudents = allStudents
        .slice()
        .sort((a, b) => (b.score || 0) - (a.score || 0))
        .slice(0, 5);

    const studentsPerClassData = allStudents.reduce((acc, student) => {
        const className = student.class?.split(' - ')[0] || "Belirtilmemiş";
        acc[className] = (acc[className] || 0) + 1;
        return acc;
    }, {} as Record<string, number>);

    const studentsPerClass = Object.entries(studentsPerClassData)
        .map(([name, students]) => ({ name, students }))
        .sort((a, b) => a.name.localeCompare(b.name));

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const signupsByDayData = allStudents
        .filter(student => {
            if (typeof student.createdAt === 'string') {
                const createdAtDate = new Date(student.createdAt);
                return !isNaN(createdAtDate.valueOf()) && createdAtDate > thirtyDaysAgo;
            }
            return false;
        })
        .reduce((acc, student) => {
          const date = typeof student.createdAt === 'string' ? student.createdAt.split('T')[0] : '';
          if (date) {
            acc[date] = (acc[date] || 0) + 1;
          }
          return acc;
        }, {} as Record<string, number>);
  
    const signupsByDay = Array.from({ length: 30 }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dateStr = d.toISOString().split('T')[0];
        return {
            date: dateStr,
            kayit: signupsByDayData[dateStr] || 0,
        };
    }).reverse();

    const questionsByDifficulty = [
        { name: "Kolay", value: kolaySnap ? (kolaySnap.data().count || 0) : 0, fill: "hsl(var(--chart-1))" },
        { name: "Orta", value: ortaSnap ? (ortaSnap.data().count || 0) : 0, fill: "hsl(var(--chart-2))" },
        { name: "Zor", value: zorSnap ? (zorSnap.data().count || 0) : 0, fill: "hsl(var(--chart-3))" }
    ];

    return { studentsPerClass, signupsByDay, questionsByDifficulty, topStudents };
}


export type StudentProgressReport = UserProfile & {
    totalTopics: number;
    completedTopics: number;
    lessonProgress: number;
    totalQuestionBankTests: number;
    passedTests: number;
    questionBankProgress: number;
    activityCount: number;
    totalCorrectAnswers: number;
    totalAnsweredQuestions: number;
    successRate: number;
};

export async function getStudentProgressReports(): Promise<{data?: StudentProgressReport[], error?: string}> {
    noStore();
    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();

        let studentQuery: FirebaseFirestore.Query = adminDb.collection('users').where("role", "==", "student");
        if (caller.role !== 'superadmin') {
            if (caller.schoolName) {
                studentQuery = studentQuery.where("schoolName", "==", caller.schoolName);
            } else {
                studentQuery = studentQuery.where("teacherId", "==", caller.uid);
            }
        }

        const [studentsSnap, coursesSnap, manifest] = await Promise.all([
            studentQuery.get(),
            adminDb.collection('courses').get(),
            getLoadedManifest()
        ]);

        const allStudents = studentsSnap.docs.map(doc => ({
            uid: doc.id,
            ...serializeFirestoreData(doc.data()),
        } as UserProfile));
        const allCourses = coursesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Course));

        const totalTopicsPerCourse: { [courseId: string]: number } = {};
        if (manifest?.classGroups) {
            for (const cg of manifest.classGroups) {
                for (const c of cg.courses || []) {
                    let topicCount = 0;
                    for (const u of c.units || []) {
                        topicCount += (u.topics || []).length;
                    }
                    totalTopicsPerCourse[c.id] = topicCount;
                }
            }
        } else {
            for (const course of allCourses) {
                const unitsSnap = await adminDb.collection(`courses/${course.id}/units`).get();
                let topicCount = 0;
                for (const unitDoc of unitsSnap.docs) {
                    const topicsSnap = await adminDb.collection(`courses/${course.id}/units/${unitDoc.id}/topics`).count().get();
                    topicCount += topicsSnap.data().count;
                }
                totalTopicsPerCourse[course.id] = topicCount;
            }
        }

        const studentReports: StudentProgressReport[] = await Promise.all(
            allStudents.map(async student => {
                let completedTopicsCount = 0;
                let totalQuestionBankTests = 0;
                let passedTests = 0;
                let totalCorrectAnswers = 0;
                let totalAnsweredQuestions = 0;

                const studentCourses = allCourses.filter(c => !c.isTeacherOnly && (!c.classId || (student.class && c.className === student.class.split(' - ')[0])));
                const totalTopicsAvailable = studentCourses.reduce((sum, course) => sum + (totalTopicsPerCourse[course.id] || 0), 0);

                const [progressSnapshot, qbSnapshot, activityCountSnap] = await Promise.all([
                    adminDb.collection(`users/${student.uid}/progress`).get(),
                    adminDb.collection(`users/${student.uid}/questionBankProgress`).get(),
                    adminDb.collection('scoreEvents').where('userId', '==', student.uid).count().get().catch(() => null),
                ]);

                progressSnapshot.forEach(doc => {
                    completedTopicsCount += (doc.data().completedTopics || []).length;
                });
                
                for (const doc of qbSnapshot.docs) {
                    const data = doc.data();
                    for (const topicId in data) {
                        const topicProgress = data[topicId];
                        const allResults = [
                            ...Object.values(topicProgress?.easy || {}),
                            ...Object.values(topicProgress?.medium || {}),
                            ...Object.values(topicProgress?.hard || {})
                        ] as TestResult[];
                        
                        totalQuestionBankTests += allResults.length;
                        passedTests += allResults.filter((r) => r.status === 'passed').length;
                        totalCorrectAnswers += allResults.reduce((sum, res) => sum + (res.correct || 0), 0);
                        totalAnsweredQuestions += allResults.reduce((sum, res) => sum + (res.total || 0), 0);
                    }
                }
                
                const activityCount = activityCountSnap ? activityCountSnap.data().count : 0;

                return {
                    ...student,
                    totalTopics: totalTopicsAvailable,
                    completedTopics: completedTopicsCount,
                    lessonProgress: totalTopicsAvailable > 0 ? Math.round((completedTopicsCount / totalTopicsAvailable) * 100) : 0,
                    totalQuestionBankTests,
                    passedTests,
                    questionBankProgress: totalQuestionBankTests > 0 ? Math.round((passedTests / totalQuestionBankTests) * 100) : 0,
                    activityCount,
                    totalCorrectAnswers,
                    totalAnsweredQuestions,
                    successRate: totalAnsweredQuestions > 0 ? Math.round((totalCorrectAnswers / totalAnsweredQuestions) * 100) : 0,
                };
            })
        );
        
        return { data: studentReports };

    } catch (e: any) {
        console.error("Error generating student progress reports:", e);
        return { error: 'Öğrenci ilerleme raporları alınırken bir hata oluştu.' };
    }
}
