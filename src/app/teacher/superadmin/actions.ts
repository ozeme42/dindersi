'use server';

import { getAdminDb, getAdminAuth } from "@/lib/firebase-admin";
import { FieldValue } from "firebase-admin/firestore"; 
import { commitBatchInChunks, requireSuperadmin, serializeFirestoreData } from "@/lib/server-auth";
import type { SchoolClass, Course, Unit, Topic, School } from "@/lib/types";

import fs from 'fs/promises';
import path from 'path';
import { clearStaticGameCache } from '@/lib/quiz-actions';
import { clearCurriculumSelectionCache } from '@/components/actions/get-curriculum-for-selection';
import { clearQuestionBankCache } from '@/app/student/soru-bankasi/actions';
import { invalidateAllCurriculumCaches } from '@/lib/cache-invalidation';

// ==========================================
// KULLANICI VE OKUL YÖNETİMİ
// ==========================================

export async function deleteUserFromFirestore(userId: string) {
    try {
        await requireSuperadmin();
        const db = getAdminDb();
        const auth = getAdminAuth();
        await db.collection('users').doc(userId).delete();
        try {
            await auth.deleteUser(userId);
        } catch (authError) {
            console.warn("User deleted from Firestore but not from Auth:", authError);
        }
        return { success: true };
    } catch (error: any) {
        return { success: false, error: error.message };
    }
}

export async function deleteBulkUsers(userIds: string[]) {
    try {
        await requireSuperadmin();
        const db = getAdminDb();
        const auth = getAdminAuth();
        await commitBatchInChunks(db, userIds, (batch, uid) => {
            batch.delete(db.collection('users').doc(uid));
        });
        for (const uid of userIds) {
            try {
                await auth.deleteUser(uid);
            } catch {}
        }
        return { success: true, deletedCount: userIds.length };
    } catch (error: any) {
        return { success: false, error: error.message };
    }
}

export async function saveSchool(school: Partial<School>) {
    try {
        await requireSuperadmin();
        const db = getAdminDb();
        if (school.id) {
            await db.collection('schools').doc(school.id).update({ name: school.name });
        } else {
            await db.collection('schools').add({ name: school.name, createdAt: FieldValue.serverTimestamp() });
        }
        return { success: true };
    } catch (error: any) {
        return { success: false, error: error.message };
    }
}

export async function deleteSchool(schoolId: string) {
    try {
        await requireSuperadmin();
        const db = getAdminDb();
        await db.collection('schools').doc(schoolId).delete();
        return { success: true };
    } catch (error: any) {
        return { success: false, error: error.message };
    }
}

export async function bulkUpdateStudentSchool(userIds: string[], schoolId: string, schoolName: string) {
    try {
        await requireSuperadmin();
        const db = getAdminDb();
        await commitBatchInChunks(db, userIds, (batch, uid) => {
            batch.update(db.collection('users').doc(uid), { schoolId, schoolName });
        });
        return { success: true, count: userIds.length };
    } catch (error: any) {
        return { success: false, error: error.message };
    }
}

// ==========================================
// VERİ DIŞA AKTARMA (JSON EXPORT)
// ==========================================

export async function exportAllData(type: string, filters: any) {
    await requireSuperadmin();
    const db = getAdminDb();
    let collectionName = '';
    switch (type) {
        case 'users': collectionName = 'users'; break;
        case 'curriculum': collectionName = 'courses'; break;
        case 'questions': collectionName = 'questions'; break;
        case 'examQuestions': collectionName = 'examQuestions'; break;
        case 'activity-items': collectionName = 'activityItems'; break;
        case 'scoreEvents': collectionName = 'scoreEvents'; break;
        default: collectionName = type;
    }

    try {
        const snap = await db.collection(collectionName).get();
        const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        return serializeFirestoreData(data);
    } catch (error) {
        console.error("Export error:", error);
        throw error;
    }
}

// ==========================================
// STATİK SİTE EXPORT FONKSİYONU
// ==========================================

export async function exportStaticAdvanced(
  filters: { classId: string, courseId: string, unitId: string, topicId: string },
  types: string[] 
) {
  try {
    await requireSuperadmin();
    const adminDb = getAdminDb();
    const publicPath = path.join(process.cwd(), 'public');
    const curriculumPath = path.join(publicPath, 'curriculum');
    const dirs = ['ozetler', 'yazilacaklar', 'flows', 'questions', 'activityItems', 'activities', 'activity-items'];
    await fs.mkdir(curriculumPath, { recursive: true });
    for (const d of dirs) {
      await fs.mkdir(path.join(curriculumPath, d), { recursive: true });
    }
    const allDocsToWrite: { path: string, content: string }[] = [];
    const [classesSnap, coursesSnap, unitsSnap, topicsSnap] = await Promise.all([
      adminDb.collection('classes').orderBy('createdAt', 'asc').get(),
      adminDb.collection('courses').get(),
      adminDb.collectionGroup('units').get(),
      adminDb.collectionGroup('topics').get()
    ]);

    const classes = classesSnap.docs.map(d => ({ id: d.id, ...d.data() } as SchoolClass));
    const courses = coursesSnap.docs.map(d => ({ id: d.id, ...d.data() } as Course));
    const units = unitsSnap.docs.map(d => ({ id: d.id, parentCourseId: d.ref.parent.parent!.id, ...d.data() } as Unit & { parentCourseId: string }));
    const topics = topicsSnap.docs.map(d => ({ id: d.id, parentUnitId: d.ref.parent.parent!.id, ...d.data() } as Topic & { parentUnitId: string }));

    const filteredCourses = courses.filter(c => 
      (filters.classId === 'all' || c.classId === filters.classId) &&
      (filters.courseId === 'all' || c.id === filters.courseId)
    );
    const filteredCourseIds = new Set(filteredCourses.map(c => c.id));

    const filteredUnits = units.filter(u => 
      filteredCourseIds.has(u.parentCourseId) &&
      (filters.unitId === 'all' || u.id === filters.unitId)
    );
    const filteredUnitIds = new Set(filteredUnits.map(u => u.id));

    const filteredTopics = topics.filter(t => 
      filteredUnitIds.has(t.parentUnitId) &&
      (filters.topicId === 'all' || t.id === filters.topicId)
    );
    
    const targetTopicIds = new Set(filteredTopics.map(t => t.id));

    const addFile = (folder: string, filename: string, content: any) => {
      const finalContent = typeof content === 'string' ? content : JSON.stringify(content, null, 2);
      const folders = folder === 'activityItems' ? ['activityItems', 'activities', 'activity-items'] : [folder];
      for (const f of folders) {
        allDocsToWrite.push({
          path: path.join(curriculumPath, f, filename),
          content: finalContent
        });
      }
    };

    if (types.includes('manifest')) {
       const manifestStructure = [
           ...classes.map(cls => {
               const clsCourses = courses.filter(c => c.classId === cls.id && (c.isPublished ?? true));
               if(clsCourses.length === 0) return null;
               const processedCourses = processCoursesForManifest(clsCourses, units, topics);
               return processedCourses.length > 0 ? { name: cls.name, courses: processedCourses } : null;
           }),
           (() => {
               const genCourses = courses.filter(c => !c.classId && (c.isPublished ?? true));
               const processed = processCoursesForManifest(genCourses, units, topics);
               return processed.length > 0 ? { name: 'Genel', courses: processed } : null;
           })()
       ].filter(Boolean);

       addFile('', 'manifest.json', { classGroups: manifestStructure });
    }

    if (types.includes('ozet')) {
      for (const unit of filteredUnits) {
        if (unit.htmlContent) addFile('ozetler', `${unit.id}.html`, unit.htmlContent);
      }
      for (const topic of filteredTopics) {
        if (topic.htmlContent) addFile('ozetler', `${topic.id}.html`, topic.htmlContent);
      }
    }

    if (types.includes('flow')) {
      for (const unit of filteredUnits) {
        const published = (unit.steps || []).filter((s:any) => s.isPublished !== false);
        if(published.length) addFile('flows', `${unit.id}.json`, published);
      }
      for (const topic of filteredTopics) {
        const published = (topic.steps || []).filter((s:any) => s.isPublished !== false);
        if(published.length) addFile('flows', `${topic.id}.json`, published);
      }
    }

    if (types.includes('notes')) {
      const topicIdsArray = Array.from(targetTopicIds);
      if (topicIdsArray.length > 0) {
        for (let i = 0; i < topicIdsArray.length; i += 30) {
           const chunk = topicIdsArray.slice(i, i + 30);
           const defsSnap = await adminDb.collection('activityItems')
             .where('topicId', 'in', chunk)
             .where('type', '==', 'definition')
             .get();
           
           const defsByTopic: Record<string, any[]> = {};
           defsSnap.docs.forEach(d => {
             const data = d.data();
             if(!defsByTopic[data.topicId]) defsByTopic[data.topicId] = [];
             defsByTopic[data.topicId].push({ concept: data.content.term, definition: data.content.definition });
           });

           for (const tId of chunk) {
             const topic = topics.find(t => t.id === tId);
             const notes = topic?.writingContent?.notes || [];
             const defs = defsByTopic[tId] || [];
             if (notes.length > 0 || defs.length > 0) {
               addFile('yazilacaklar', `${tId}.json`, { notes, conceptDefinitions: defs });
             }
           }
        }
      }
    }

    const exportCollection = async (colName: string, folder: string, typeKey: string) => {
        if (!types.includes(typeKey)) return;
        const topicIdsArray = Array.from(targetTopicIds);
        if (topicIdsArray.length === 0) return;

        for (let i = 0; i < topicIdsArray.length; i += 30) {
           const chunk = topicIdsArray.slice(i, i + 30);
           const snap = await adminDb.collection(colName).where('topicId', 'in', chunk).get();
           
           const itemsByTopic: Record<string, any[]> = {};
           snap.docs.forEach(d => {
              const data = d.data();
              if(!itemsByTopic[data.topicId]) itemsByTopic[data.topicId] = [];
              itemsByTopic[data.topicId].push(serializeFirestoreData({ id: d.id, ...data }));
           });

           for (const tId of chunk) {
             if (itemsByTopic[tId]) {
                addFile(folder, `${tId}.json`, itemsByTopic[tId]);
             }
           }
        }
    };

    await exportCollection('questions', 'questions', 'questions');
    await exportCollection('activityItems', 'activityItems', 'activities');

    const CHUNK_SIZE = 50;
    for (let i = 0; i < allDocsToWrite.length; i += CHUNK_SIZE) {
        const chunk = allDocsToWrite.slice(i, i + CHUNK_SIZE);
        await Promise.all(chunk.map(file => fs.writeFile(file.path, file.content)));
    }

    clearStaticGameCache();
    clearCurriculumSelectionCache();
    clearQuestionBankCache();
    await invalidateAllCurriculumCaches();

    return { 
      success: true, 
      message: `İşlem tamamlandı. ${allDocsToWrite.length} dosya oluşturuldu.` 
    };

  } catch (error: any) {
    console.error("Export error:", error);
    if (error.code === 'EROFS' || error.message?.includes('read-only')) {
        return { 
            success: false, 
            error: "Vercel bulut sunucusu güvenlik gereği salt-okunurdur (read-only). Canlı sitede doğrudan sunucu diskine dosya yazılamaz. Verileriniz zaten Firestore veritabanına başarıyla kaydedilmiştir ve tüm oyunlar canlıda bu verilerle anında çalışmaktadır. Dosyaları yerel diske aktarıp repoya yüklemek için kendi bilgisayarınızda 'npm run export-curriculum' komutunu çalıştırabilirsiniz." 
        };
    }
    return { success: false, error: "Dışa aktarma hatası: " + error.message };
  }
}

function processCoursesForManifest(courseList: any[], units: any[], topics: any[]) {
    return courseList.map(course => {
        const courseUnits = units.filter(u => u.parentCourseId === course.id && (u.isPublished ?? true));
        if(courseUnits.length === 0) return null;

        const processedUnits = courseUnits.map(unit => {
            const unitTopics = topics.filter(t => t.parentUnitId === unit.id && (t.isPublished ?? true));
            const hasContent = unit.htmlContent || (unit.steps?.length) || unitTopics.length > 0;
            if(!hasContent) return null;

            return {
                id: unit.id,
                title: unit.title,
                hasUnitOzet: !!unit.htmlContent,
                hasFlowContent: (unit.steps || []).some((s:any) => s.isPublished !== false),
                topics: unitTopics.map((t: any) => ({
                    id: t.id,
                    title: t.title,
                    hasOzetContent: !!t.htmlContent,
                    hasFlowContent: (t.steps || []).some((s:any) => s.isPublished !== false),
                    hasYazilacaklarContent: (t.writingContent?.notes?.length || 0) > 0 
                }))
            };
        }).filter(Boolean);

        return processedUnits.length > 0 ? { id: course.id, title: course.title, units: processedUnits } : null;
    }).filter(Boolean);
}