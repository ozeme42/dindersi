'use server';

import { getAdminDb } from "@/lib/firebase-admin";
import { requireTeacher, serializeFirestoreData } from "@/lib/server-auth";
import type { SchoolClass, UserProfile, ScaleEntry } from "@/lib/types";
import { unstable_noStore as noStore } from 'next/cache';
import { deduplicateStudents } from "@/lib/utils";

export type { SchoolClass };

export type StudentAnalysisData = {
    id: string;
    studentNumber: string;
    name: string;
    branch: string;
    classId: string;
    average: number;
    completedScales: number;
};

export async function getStudentAnalysis(classId: string, branch: string): Promise<{ success: boolean; data?: StudentAnalysisData[]; error?: string }> {
    noStore();
    if (!classId || !branch) {
        return { success: false, error: 'Sınıf ve şube seçimi zorunludur.' };
    }

    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();

        const classDoc = await adminDb.collection("classes").doc(classId).get();
        if (!classDoc.exists) {
            return { success: false, error: "Seçilen sınıf bulunamadı." };
        }
        const className = classDoc.data()!.name;

        let studentsQuery: FirebaseFirestore.Query;
        if (branch === 'all') {
            studentsQuery = adminDb
                .collection('users')
                .where('class', '>=', className)
                .where('class', '<', className + '\uf8ff');
        } else {
            const fullClassName = `${className} - ${branch}`;
            const poolClassName = `${fullClassName} (Havuz)`;
            studentsQuery = adminDb
                .collection('users')
                .where('class', 'in', [fullClassName, poolClassName]);
        }

        const studentsSnap = await studentsQuery.get();
        if (studentsSnap.empty) {
            return { success: true, data: [] }; 
        }

        const rawStudentsData = studentsSnap.docs
            .map(d => ({ uid: d.id, ...serializeFirestoreData(d.data()) }) as UserProfile)
            .filter(s => {
                if (s.role !== 'guest') return false;
                if (caller.role === 'superadmin') return true;
                if (caller.schoolName && s.schoolName) {
                    return s.schoolName.trim().toLocaleLowerCase('tr') === caller.schoolName.trim().toLocaleLowerCase('tr');
                }
                return s.teacherId === caller.uid;
            });

        const studentsData = deduplicateStudents(rawStudentsData);

        const studentIds = studentsData.map(s => s.uid);
        if (studentIds.length === 0) return { success: true, data: [] };

        const studentEntryMap = new Map<string, ScaleEntry[]>();

        let scalesQuery: FirebaseFirestore.Query = adminDb.collection('evaluationScales').where('type', '==', 'checklist');
        if (caller.role !== 'superadmin') {
            scalesQuery = scalesQuery.where('teacherId', '==', caller.uid);
        }
        const allScalesSnap = await scalesQuery.get();

        for (const scaleDoc of allScalesSnap.docs) {
            for (let i = 0; i < studentIds.length; i += 100) {
                const chunk = studentIds.slice(i, i + 100);
                if (chunk.length === 0) continue;
                const entrySnaps = await adminDb.getAll(...chunk.map(sid => scaleDoc.ref.collection('entries').doc(sid)));
                entrySnaps.forEach(entryDoc => {
                    if (!entryDoc.exists) return;
                    const studentId = entryDoc.id;
                    if (!studentEntryMap.has(studentId)) {
                        studentEntryMap.set(studentId, []);
                    }
                    studentEntryMap.get(studentId)!.push(entryDoc.data() as ScaleEntry);
                });
            }
        }
        
        const studentList: StudentAnalysisData[] = studentsData.map(student => {
            const studentEntries = studentEntryMap.get(student.uid) || [];

            let totalSuccess = 0;
            let totalScalesCount = 0;

            studentEntries.forEach(entry => {
                if (entry.statuses) {
                    const statuses = Object.values(entry.statuses);
                    const pluses = statuses.filter(s => s === '+').length;
                    const totalGraded = pluses + statuses.filter(s => s === '-').length;
                    if (totalGraded > 0) {
                        totalSuccess += (pluses / totalGraded) * 100;
                        totalScalesCount += 1;
                    }
                }
            });

            // entry.history yapısını da destekleyelim
            studentEntries.forEach(entry => {
                if (entry.history) {
                    Object.values(entry.history).forEach(session => {
                        if (session.statuses) {
                            const statuses = Object.values(session.statuses);
                            const pluses = statuses.filter(s => s === '+').length;
                            const totalGraded = pluses + statuses.filter(s => s === '-').length;
                            if (totalGraded > 0) {
                                totalSuccess += (pluses / totalGraded) * 100;
                                totalScalesCount += 1;
                            }
                        }
                    });
                }
            });

            const average = totalScalesCount > 0 ? Math.round(totalSuccess / totalScalesCount) : 0;

            return {
                id: student.uid,
                studentNumber: student.studentNumber || 'No Yok',
                name: student.displayName || 'İsimsiz',
                branch: student.class?.split(' - ')[1] || '?',
                classId: classId,
                average: average,
                completedScales: totalScalesCount,
            };
        });

        return { success: true, data: JSON.parse(JSON.stringify(studentList)) };

    } catch (e: any) {
        console.error("Error in getStudentAnalysis:", e);
        return { success: false, error: "Analiz verileri alınırken bir hata oluştu." };
    }
}
