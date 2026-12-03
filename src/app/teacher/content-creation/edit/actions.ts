'use server';

import { getAdminDb } from "@/lib/firebase-admin";
import { requireTeacher, sanitizePathSegment } from "@/lib/server-auth";
import type { LessonStep } from "@/lib/types";
import fs from 'fs/promises';
import path from 'path';
import { invalidateAllCurriculumCaches } from "@/lib/cache-invalidation";
import { recordCurriculumUpdate } from "@/lib/live-curriculum-sync";

export async function updateTopicContent({ 
    courseId, 
    unitId, 
    topicId, 
    steps, 
    sourceText,
    htmlContent
}: { 
    courseId: string; 
    unitId: string; 
    topicId: string; 
    steps: Omit<LessonStep, 'id'>[], 
    sourceText?: string;
    htmlContent?: string;
}) {
    try {
        await requireTeacher();
        const safeTopicId = sanitizePathSegment(topicId);
        const plainSteps = JSON.parse(JSON.stringify(steps));
        const updatePayload: Record<string, any> = {
            steps: plainSteps,
            itemCount: plainSteps.length,
        };
        if (sourceText !== undefined) {
            updatePayload.sourceText = sourceText || '';
        }
        if (htmlContent !== undefined) {
            updatePayload.htmlContent = htmlContent || '';
        }

        const adminDb = getAdminDb();
        await adminDb
            .collection('courses')
            .doc(courseId)
            .collection('units')
            .doc(unitId)
            .collection('topics')
            .doc(safeTopicId)
            .set(updatePayload, { merge: true });

        try {
            const flowsDir = path.join(process.cwd(), 'public', 'curriculum', 'flows');
            await fs.mkdir(flowsDir, { recursive: true }).catch(() => {});
            await fs.writeFile(
                path.join(flowsDir, `${safeTopicId}.json`),
                JSON.stringify(plainSteps, null, 2),
                'utf-8'
            );
        } catch (flowFsErr) {
            console.warn("Could not sync flow to static file:", flowFsErr);
        }

        if (htmlContent) {
            try {
                const ozetlerDir = path.join(process.cwd(), 'public', 'curriculum', 'ozetler');
                await fs.mkdir(ozetlerDir, { recursive: true }).catch(() => {});
                await fs.writeFile(
                    path.join(ozetlerDir, `${safeTopicId}.html`),
                    htmlContent,
                    'utf-8'
                );
            } catch (ozetFsErr) {
                console.warn("Could not sync ozet to static file:", ozetFsErr);
            }
        }

        if (sourceText) {
            try {
                const sourceTextsPath = path.join(process.cwd(), 'public', 'curriculum', 'source-texts.json');
                let sourceData: any = { topics: {}, units: {} };
                try {
                    const raw = await fs.readFile(sourceTextsPath, 'utf-8');
                    sourceData = JSON.parse(raw);
                } catch {}
                if (!sourceData.topics) sourceData.topics = {};
                sourceData.topics[safeTopicId] = sourceText;
                await fs.writeFile(sourceTextsPath, JSON.stringify(sourceData, null, 2), 'utf-8');
            } catch (srcFsErr) {
                console.warn("Could not sync source text to static file:", srcFsErr);
            }
        }

        // Manifest dosyasını (manifest.json) anında güncelle
        // Böylece /teacher/ders-akisi sayfasında eklenen akış anında görünür
        try {
            const manifestPath = path.join(process.cwd(), 'public', 'curriculum', 'manifest.json');
            const manifestContent = await fs.readFile(manifestPath, 'utf-8');
            const manifest = JSON.parse(manifestContent);

            let modified = false;
            for (const cg of manifest.classGroups || []) {
                for (const c of cg.courses || []) {
                    if (c.id === courseId || !courseId) {
                        for (const u of c.units || []) {
                            if (u.id === unitId || !unitId) {
                                for (const t of u.topics || []) {
                                    if (t.id === topicId) {
                                        t.hasFlowContent = plainSteps.length > 0;
                                        if (sourceText) t.hasYazilacaklarContent = true;
                                        if (htmlContent) t.hasOzetContent = true;
                                        modified = true;
                                    }
                                }
                            }
                        }
                    }
                }
            }

            if (modified) {
                await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf-8');
            }
        } catch (manifestErr) {
            console.warn("Could not auto-sync manifest in updateTopicContent:", manifestErr);
        }

        // Bellek içi tüm önbellekleri sıfırla ve delta kaydını işle (Firestore yazımı sonrası hata döndürmesin)
        try {
            await recordCurriculumUpdate({
                flows: [safeTopicId],
                manifest: true,
                ...(htmlContent ? { ozetler: [safeTopicId] } : {}),
                ...(sourceText ? { sourceTexts: true } : {}),
            });
            await invalidateAllCurriculumCaches();
        } catch (syncErr) {
            console.warn("Post-save sync/cache warning in updateTopicContent:", syncErr);
        }

        return { success: true };
    } catch (error: any) {
        console.error("Error updating topic content:", error);
        return { success: false, error: "Konu içeriği güncellenirken bir hata oluştu." };
    }
}
