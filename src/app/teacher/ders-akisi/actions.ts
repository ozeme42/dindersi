'use server';

import type { Topic, Unit, Course, SchoolClass } from "@/lib/types";
import { ensureContainerCurriculumFresh, isStaticCurriculumSyncHealthy } from "@/lib/live-curriculum-sync";
import fs from 'fs/promises';
import path from 'path';

export type EnrichedTopic = Topic & { questionCount?: number, hasFlowContent?: boolean };
export type EnrichedUnit = Unit & { topics: EnrichedTopic[], questionCount?: number, htmlContent?: string, steps?: any[], hasFlowContent?: boolean };
export type EnrichedCourse = Course & { units: EnrichedUnit[], className?: string };
export type EnrichedClass = SchoolClass & { courses: EnrichedCourse[] };

function extractLeadingNumbers(title: string): number[] {
    if (!title) return [];
    const clean = title.trim();
    
    // "Ünite 1", "Ünite 2" kalıbı
    const uniteMatch = clean.match(/^Ünite\s+(\d+)/i);
    if (uniteMatch) {
        return [parseInt(uniteMatch[1], 10)];
    }

    // "1.", "1.1", "1.1.2", "1-", "5. Sınıf" vb. kalıplar
    const match = clean.match(/^(\d+(?:[\.\-]\d+)*)/);
    if (match) {
        return match[1].split(/[\.\-]/).filter(Boolean).map(n => parseInt(n, 10));
    }
    
    return [];
}

function compareTitlesByLeadingNumber(titleA: string = '', titleB: string = ''): number {
    const numsA = extractLeadingNumbers(titleA);
    const numsB = extractLeadingNumbers(titleB);

    if (numsA.length > 0 && numsB.length > 0) {
        for (let i = 0; i < Math.max(numsA.length, numsB.length); i++) {
            const a = numsA[i] ?? 0;
            const b = numsB[i] ?? 0;
            if (a !== b) return a - b;
        }
    } else if (numsA.length > 0) {
        return -1;
    } else if (numsB.length > 0) {
        return 1;
    }

    return titleA.localeCompare(titleB, 'tr', { numeric: true, sensitivity: 'base' });
}

// 30 saniyelik bellek içi önbellek
let memoryCache: { data: EnrichedClass[]; timestamp: number } | null = null;
const CACHE_TTL_MS = 30 * 1000;

export async function clearFlowDataCache() {
    memoryCache = null;
}

/**
 * Collects topic/unit IDs that have at least one published lesson step either on
 * local disk (`public/curriculum/flows/*.json`) or directly in Firestore.
 * Falls back silently so static/offline environments keep working with manifest.json.
 */
async function collectLiveFlowIds(): Promise<Set<string>> {
    const flowIds = new Set<string>();

    // 1. Local static flow files (fast disk check)
    try {
        const flowsDir = path.join(process.cwd(), 'public', 'curriculum', 'flows');
        const entries = await fs.readdir(flowsDir);
        for (const entry of entries) {
            if (entry.endsWith('.json')) {
                flowIds.add(entry.slice(0, -5));
            }
        }
    } catch {
        // Directory may not exist in all environments
    }

    // 2. Live Firestore steps check yalnızca statik senkronizasyon sağlıksızsa yapılır.
    // Yazılabilir sunucuda dosyalar + manifest zaten günceldir (tam koleksiyon taraması yapılmaz).
    if (isStaticCurriculumSyncHealthy()) {
        return flowIds;
    }
    try {
        const { getAdminDb } = await import('@/lib/firebase-admin');
        const adminDb = getAdminDb();
        const [topicsSnap, unitsSnap] = await Promise.all([
            adminDb.collectionGroup('topics').select('steps').get(),
            adminDb.collectionGroup('units').select('steps').get(),
        ]);

        const recordDocsWithSteps = (docs: FirebaseFirestore.QueryDocumentSnapshot[]) => {
            for (const docSnap of docs) {
                const steps = docSnap.get('steps');
                if (Array.isArray(steps) && steps.some((s: any) => s?.isPublished !== false)) {
                    flowIds.add(docSnap.id);
                }
            }
        };

        recordDocsWithSteps(topicsSnap.docs);
        recordDocsWithSteps(unitsSnap.docs);
    } catch (error) {
        console.warn("Live Firestore flow check skipped in getFlowData:", error);
    }

    return flowIds;
}

export async function getFlowData(): Promise<EnrichedClass[]> {
    await ensureContainerCurriculumFresh();
    const now = Date.now();
    if (memoryCache && (now - memoryCache.timestamp < CACHE_TTL_MS)) {
        return memoryCache.data;
    }

    try {
        const mPath = path.join(process.cwd(), 'public', 'curriculum', 'manifest.json');
        const [manifestContent, liveFlowIds] = await Promise.all([
            fs.readFile(mPath, 'utf-8'),
            collectLiveFlowIds(),
        ]);
        const manifest = JSON.parse(manifestContent);
        
        const cleanClassGroups: EnrichedClass[] = (manifest.classGroups || [])
            .map((cg: any) => ({
                id: cg.name || cg.id,
                name: cg.name,
                courses: (cg.courses || []).map((c: any) => ({
                    id: c.id,
                    title: c.title,
                    classId: c.classId || cg.name,
                    className: `${cg.name}. Sınıf`,
                    units: (c.units || [])
                        .map((u: any) => ({
                            id: u.id,
                            title: u.title,
                            hasFlowContent: !!(u.hasFlowContent || liveFlowIds.has(u.id)),
                            topics: (u.topics || [])
                                .map((t: any) => ({
                                    id: t.id,
                                    title: t.title,
                                    hasFlowContent: !!(t.hasFlowContent || liveFlowIds.has(t.id))
                                }))
                                .sort((tA: any, tB: any) => compareTitlesByLeadingNumber(tA.title, tB.title))
                        }))
                        .sort((uA: any, uB: any) => compareTitlesByLeadingNumber(uA.title, uB.title))
                }))
            }))
            .sort((cgA: any, cgB: any) => compareTitlesByLeadingNumber(cgA.name, cgB.name));

        memoryCache = { data: cleanClassGroups, timestamp: now };
        return cleanClassGroups;
    } catch (error) {
        console.error("Error loading flow data from manifest:", error);
        return [];
    }
}
