'use server';

import { getAdminDb } from "@/lib/firebase-admin";
import type { Topic, SchoolClass, Course, Unit, UserProfile, ActivityItem } from "@/lib/types";
import { sortCoursesByPriority } from "@/lib/course-order";
import { unstable_noStore as noStore } from 'next/cache';
import { ensureContainerCurriculumFresh, isStaticCurriculumSyncHealthy } from '@/lib/live-curriculum-sync';
import fs from 'fs/promises';
import path from 'path';

export type EnrichedCourse = Course & {
    units: (Omit<Unit, 'topics'> & {
        topics: (Topic & { hasOzetContent?: boolean; hasYazilacaklarContent?: boolean; hasFlowContent?: boolean; })[]
    })[]
};

export type ClassGroup = { 
    name: string; 
    courses: EnrichedCourse[] 
};

// In-memory cache for manifest.json with mtime tracking (0ms latency, instant updates on file changes)
let CACHED_MANIFEST: { mtime: number; data: any } | null = null;
// Keep live content flags cached; content saves explicitly invalidate this cache
// and remote curriculum syncs force a fresh read, so we avoid scanning the
// entire topics collection group on every menu navigation.
const LIVE_FLAGS_TTL_MS = 5 * 60 * 1000;
let LIVE_FLAGS_CACHE: {
    fetchedAt: number;
    yazTopicIds: Set<string>;
    ozetTopicIds: Set<string>;
    flowTopicIds: Set<string>;
} | null = null;

export async function clearCurriculumSelectionCache() {
    CACHED_MANIFEST = null;
    LIVE_FLAGS_CACHE = null;
}

async function getLiveContentFlags(forceRefresh: boolean = false) {
    if (!forceRefresh && LIVE_FLAGS_CACHE && (Date.now() - LIVE_FLAGS_CACHE.fetchedAt) < LIVE_FLAGS_TTL_MS) {
        return LIVE_FLAGS_CACHE;
    }
    const yazTopicIds = new Set<string>();
    const ozetTopicIds = new Set<string>();
    const flowTopicIds = new Set<string>();
    // Statik-first: senkronizasyon dosyalara yazabiliyorsa manifest güncel bayrakları içerir;
    // 3 koleksiyon grubu sorgusu (collectionGroup) atılmaz (0 Firestore okuması).
    if (isStaticCurriculumSyncHealthy()) {
        LIVE_FLAGS_CACHE = { fetchedAt: Date.now(), yazTopicIds, ozetTopicIds, flowTopicIds };
        return LIVE_FLAGS_CACHE;
    }
    try {
        const adminDb = getAdminDb();
        const [yazSnap, ozetSnap, flowSnap] = await Promise.all([
            adminDb.collectionGroup('topics').where('hasYazilacaklarContent', '==', true).select().get().catch(() => null),
            adminDb.collectionGroup('topics').where('hasOzetContent', '==', true).select().get().catch(() => null),
            adminDb.collectionGroup('topics').where('hasFlowContent', '==', true).select().get().catch(() => null),
        ]);
        yazSnap?.docs.forEach(d => yazTopicIds.add(d.id));
        ozetSnap?.docs.forEach(d => ozetTopicIds.add(d.id));
        flowSnap?.docs.forEach(d => flowTopicIds.add(d.id));
    } catch {
        // Fallback silently when Firebase Admin is unavailable locally
    }
    LIVE_FLAGS_CACHE = { fetchedAt: Date.now(), yazTopicIds, ozetTopicIds, flowTopicIds };
    return LIVE_FLAGS_CACHE;
}

async function getLoadedManifest(forceRefresh: boolean = false): Promise<any | null> {
    if (forceRefresh) {
        CACHED_MANIFEST = null;
    }
    const filePath = path.join(process.cwd(), 'public', 'curriculum', 'manifest.json');
    try {
        const stats = await fs.stat(filePath);
        if (!forceRefresh && CACHED_MANIFEST && CACHED_MANIFEST.mtime === stats.mtimeMs) {
            return CACHED_MANIFEST.data;
        }
        const fileContent = await fs.readFile(filePath, 'utf-8');
        const data = JSON.parse(fileContent);
        CACHED_MANIFEST = { mtime: stats.mtimeMs, data };
        return data;
    } catch (e) {
        return null;
    }
}

/**
 * Bu fonksiyon verinin statik mi yoksa canlı mı geleceğine karar verir.
 * Statik öncelikli olarak 'public/curriculum/manifest.json' dosyasını ve RAM önbelleğini okur.
 */
export async function getCurriculumForSelection(
    dataType: 'games' | 'yazilacaklar' | 'ozetler' | 'questions' | 'portal',
    isStatic: boolean = true,
    userId?: string,
    forceRefresh: boolean = false
): Promise<{ classGroups: ClassGroup[], error?: string }> {
    noStore();
    const syncedFromRemote = await ensureContainerCurriculumFresh();
    try {
        // 1. STATİK ÖNCELİK (0 FIRESTORE READS - In-memory Cached)
        const manifest = await getLoadedManifest(forceRefresh || syncedFromRemote);
        if (manifest && manifest.classGroups && (isStatic || isStatic === undefined)) {
            let classGroups: ClassGroup[] = JSON.parse(JSON.stringify(manifest.classGroups));
            const liveFlags = await getLiveContentFlags(forceRefresh || syncedFromRemote);

            // Canlı Firestore bayraklarını manifest üzerine bindir
            if (liveFlags.yazTopicIds.size > 0 || liveFlags.ozetTopicIds.size > 0 || liveFlags.flowTopicIds.size > 0) {
                classGroups = classGroups.map(group => ({
                    ...group,
                    courses: (group.courses || []).map(course => ({
                        ...course,
                        units: (course.units || []).map(unit => ({
                            ...unit,
                            topics: (unit.topics || []).map((topic: any) => ({
                                ...topic,
                                hasYazilacaklarContent: topic.hasYazilacaklarContent || liveFlags.yazTopicIds.has(topic.id),
                                hasOzetContent: topic.hasOzetContent || liveFlags.ozetTopicIds.has(topic.id),
                                hasFlowContent: topic.hasFlowContent || liveFlags.flowTopicIds.has(topic.id),
                            }))
                        }))
                    }))
                }));
            }

            // Veri tipine göre konuları ve üniteleri filtrele
            if (dataType === 'ozetler' || dataType === 'yazilacaklar') {
                classGroups = classGroups.map(group => ({
                    ...group,
                    courses: (group.courses || []).map(course => ({
                        ...course,
                        units: (course.units || []).map(unit => {
                            const validTopics = (unit.topics || []).filter((topic: any) => {
                                if (dataType === 'ozetler') return topic.hasOzetContent;
                                if (dataType === 'yazilacaklar') return topic.hasYazilacaklarContent;
                                return true;
                            });
                            return {
                                ...unit,
                                topics: validTopics
                            };
                        }).filter(unit => {
                            if (dataType === 'ozetler') return unit.topics.length > 0 || (unit as any).hasUnitOzet;
                            if (dataType === 'yazilacaklar') return unit.topics.length > 0;
                            return true;
                        })
                    })).filter(course => course.units.length > 0)
                })).filter(group => group.courses.length > 0);
            }

            const sortedClassGroups = classGroups.map(group => ({
                ...group,
                courses: sortCoursesByPriority(group.courses || []),
            }));

            return { classGroups: sortedClassGroups };
        }

        const db = getAdminDb();
        // --- DİNAMİK VERİ TABANI MANTIĞI ---
        const [classesSnap, coursesSnap] = await Promise.all([
            db.collection("classes").get(), 
            db.collection("courses").get()
        ]);
        
        const allCourses = coursesSnap.docs.map(d => ({ id: d.id, ...d.data() } as Course));
        const allClasses = classesSnap.docs.map(d => ({ id: d.id, ...d.data() } as SchoolClass));
        allClasses.sort((a,b) => a.name.localeCompare(b.name, 'tr', { numeric: true }));

        let relevantCourses: Course[];

        if (userId) {
            const userDoc = await db.collection("users").doc(userId).get();
            if (!userDoc.exists) return { classGroups: [], error: "Öğrenci bulunamadı." };
            const student = userDoc.data() as UserProfile;
            const studentClassName = student.class?.split(' - ')[0];
            const studentClass = allClasses.find(c => c.name === studentClassName);
            relevantCourses = allCourses.filter(c => !c.isTeacherOnly && (c.classId === studentClass?.id || !c.classId));
        } else {
            relevantCourses = allCourses.filter(c => !(c.isTeacherOnly ?? false));
        }

        const enrichedCourses: EnrichedCourse[] = [];
        for (const course of relevantCourses) {
            const unitsSnapshot = await db.collection(`courses/${course.id}/units`).get();
            const unitsData = unitsSnapshot.docs.map(d => ({ id: d.id, ...d.data() } as Unit));
            unitsData.sort((a,b) => (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true }));

            const enrichedUnits: EnrichedCourse['units'] = [];

            for (const unitDoc of unitsData) {
                const topicsSnapshot = await db.collection(`courses/${course.id}/units/${unitDoc.id}/topics`).get();
                const topicsData = topicsSnapshot.docs.map(d => ({id: d.id, ...d.data()} as Topic));
                topicsData.sort((a,b) => (a.title || '').localeCompare(b.title || '', 'tr', { numeric: true }));
                
                const topicsWithFlags = await Promise.all(topicsData.map(async (topicData) => {
                    let hasYazilacaklarContent = false;
                    const definitionsSnapshot = await db.collection("activityItems")
                        .where("topicId", "==", topicData.id)
                        .where("type", "==", "definition")
                        .get();
                    hasYazilacaklarContent = !definitionsSnapshot.empty || (topicData.writingContent?.notes?.length || 0) > 0;
                    
                    return {
                        ...topicData,
                        hasOzetContent: !!topicData.htmlContent,
                        hasYazilacaklarContent,
                        hasFlowContent: Boolean(topicData.hasFlowContent || (topicData.steps?.length || 0) > 0),
                    };
                }));

                const validTopics = topicsWithFlags.filter(t => (t.isPublished ?? true));
                const unitHasOzet = !!unitDoc.htmlContent;
                const unitHasTopicsWithContent = validTopics.some(t => {
                    if (dataType === 'games' || dataType === 'questions' || dataType === 'portal') return true;
                    if (dataType === 'ozetler') return t.hasOzetContent;
                    if (dataType === 'yazilacaklar') return t.hasYazilacaklarContent;
                    return false;
                });
                
                if (unitHasTopicsWithContent || ((dataType === 'ozetler' || dataType === 'portal') && unitHasOzet)) {
                    enrichedUnits.push({
                        ...unitDoc,
                        hasUnitOzet: unitHasOzet,
                        topics: validTopics as any,
                    });
                }
            }

            if (enrichedUnits.length > 0) {
                const courseClassInfo = allClasses.find(c => c.id === course.classId);
                enrichedCourses.push({
                    ...course,
                    className: courseClassInfo?.name || 'Genel',
                    units: enrichedUnits,
                });
            }
        }
        
        enrichedCourses.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'tr'));
        const groupedByClass: {[key: string]: EnrichedCourse[]} = {};
        enrichedCourses.forEach(course => {
            const className = course.className || 'Genel';
            if (!groupedByClass[className]) groupedByClass[className] = [];
            groupedByClass[className].push(course);
        });

        const classGroups: ClassGroup[] = Object.keys(groupedByClass).map(name => ({
            name,
            courses: sortCoursesByPriority(groupedByClass[name])
        }));
        
        classGroups.sort((a,b) => {
            if (a.name === 'Genel') return -1;
            if (b.name === 'Genel') return 1;
            return a.name.localeCompare(b.name, 'tr', { numeric: true });
        });

        return { classGroups: JSON.parse(JSON.stringify(classGroups)) };
        
    } catch (e: any) {
        console.error("Error getting curriculum for selection: ", e);
        return { classGroups: [], error: "Veri alınırken bir hata oluştu." };
    }
}
