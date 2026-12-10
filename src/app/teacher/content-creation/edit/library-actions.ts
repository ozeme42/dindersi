'use server';

import { db } from "@/lib/firebase";
import { collection, getDocs, query, where, orderBy, Query, limit, doc, getDoc } from "firebase/firestore";
import type { Question, ActivityItem, ImageAsset } from "@/lib/types";

export type LibraryFilter = {
    classId?: string | null;
    courseId?: string | null;
    unitId?: string | null;
    topicId?: string | null;
    type: 'questions' | 'activities' | 'images';
    questionTypes?: Question['type'][];
    activityTypes?: ActivityItem['type'][];
    searchTerm?: string;
};

export async function getLibraryItems(filters: LibraryFilter): Promise<{ items: (Question | ActivityItem | ImageAsset)[], error?: string }> {
    try {
        if (filters.type === 'images') {
            const imagesQuery = query(collection(db, 'imageLibrary'), orderBy('createdAt', 'desc'), limit(100));
            const snapshot = await getDocs(imagesQuery);
            const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ImageAsset));
            return { items: JSON.parse(JSON.stringify(items)) };
        }

        const isQuestions = filters.type === 'questions';
        const collectionName = isQuestions ? "questions" : "activityItems";
        
        let q: Query = collection(db, collectionName);
        
        // Tek alanlı filtreleme (Bileşik Firestore indeksi hatasını önlemek için type filtresini JS'de uygularız)
        if (filters.topicId && filters.topicId !== 'all') {
            q = query(q, where("topicId", "==", filters.topicId));
        } else if (filters.unitId && filters.unitId !== 'all') {
            q = query(q, where("unitId", "==", filters.unitId));
        } else if (filters.courseId && filters.courseId !== 'all') {
            q = query(q, where("courseId", "==", filters.courseId));
        }

        // Normalize activityTypes
        let mappedActivityTypes: string[] = [];
        if (filters.activityTypes && filters.activityTypes.length > 0) {
            for (const t of filters.activityTypes) {
                if (t === 'terms' as any || t === 'term' as any) {
                    mappedActivityTypes.push('concept', 'definition');
                } else if (t === 'sentences' as any || t === 'sentence' as any) {
                    mappedActivityTypes.push('sentence');
                } else {
                    mappedActivityTypes.push(t);
                }
            }
            mappedActivityTypes = Array.from(new Set(mappedActivityTypes));
        }

        let items: (Question | ActivityItem)[] = [];
        try {
            const snapshot = await getDocs(q);
            items = snapshot.docs.map(docSnap => ({ id: docSnap.id, ...docSnap.data() } as Question | ActivityItem));
        } catch (queryErr) {
            console.warn("Firestore query failed, will fallback to local json:", queryErr);
        }

        // Tip filtresini bellekte uygula
        if (isQuestions && filters.questionTypes && filters.questionTypes.length > 0) {
            items = items.filter((it: any) => filters.questionTypes?.includes(it.type));
        } else if (!isQuestions && mappedActivityTypes.length > 0) {
            items = items.filter((it: any) => mappedActivityTypes.includes(it.type));
        }

        // Local static JSON fallback if Firestore has 0 matching items
        if (items.length === 0 && filters.topicId && filters.topicId !== 'all') {
            try {
                const fs = await import('fs');
                const path = await import('path');
                const candidatePaths = [
                    path.join(process.cwd(), 'public', 'curriculum', 'activities', `${filters.topicId}.json`),
                    path.join(process.cwd(), 'public', 'curriculum', 'activityItems', `${filters.topicId}.json`),
                    path.join(process.cwd(), 'public', 'curriculum', 'activity-items', `${filters.topicId}.json`),
                ];
                if (isQuestions) {
                    candidatePaths.unshift(path.join(process.cwd(), 'public', 'curriculum', 'questions', `${filters.topicId}.json`));
                }

                for (const filePath of candidatePaths) {
                    if (fs.existsSync(filePath)) {
                        const fileData = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
                        if (Array.isArray(fileData) && fileData.length > 0) {
                            let localItems = fileData;
                            if (!isQuestions && mappedActivityTypes.length > 0) {
                                localItems = localItems.filter((it: any) => mappedActivityTypes.includes(it.type));
                            } else if (isQuestions && filters.questionTypes && filters.questionTypes.length > 0) {
                                localItems = localItems.filter((it: any) => filters.questionTypes?.includes(it.type));
                            }
                            if (localItems.length > 0) {
                                items = localItems;
                                break;
                            }
                        }
                    }
                }
            } catch (err) {
                console.warn("Local activity/questions fallback read error:", err);
            }
        }

        // Tanım kartı istenmişse ve hâlâ boşsa Yazılacaklar / topic writingContent kavram tanımlarını kontrol et
        const wantsDefinition = !isQuestions && mappedActivityTypes.includes('definition');
        if (wantsDefinition && items.length === 0 && filters.topicId && filters.topicId !== 'all') {
            const extraDefs: { concept: string; definition: string }[] = [];
            try {
                if (filters.courseId && filters.unitId) {
                    const topicSnap = await getDoc(doc(db, 'courses', filters.courseId, 'units', filters.unitId, 'topics', filters.topicId));
                    if (topicSnap.exists()) {
                        const wc = topicSnap.data()?.writingContent;
                        if (Array.isArray(wc?.conceptDefinitions)) {
                            wc.conceptDefinitions.forEach((cd: any) => {
                                const c = cd?.concept || cd?.term || '';
                                const d = cd?.definition || cd?.meaning || '';
                                if (c) extraDefs.push({ concept: String(c).trim(), definition: String(d).trim() });
                            });
                        }
                    }
                }
            } catch {
                // yoksay
            }
            if (extraDefs.length === 0) {
                try {
                    const fs = await import('fs');
                    const path = await import('path');
                    const yazPath = path.join(process.cwd(), 'public', 'curriculum', 'yazilacaklar', `${filters.topicId}.json`);
                    if (fs.existsSync(yazPath)) {
                        const yData = JSON.parse(fs.readFileSync(yazPath, 'utf-8'));
                        if (Array.isArray(yData?.conceptDefinitions)) {
                            yData.conceptDefinitions.forEach((cd: any) => {
                                const c = cd?.concept || cd?.term || '';
                                const d = cd?.definition || cd?.meaning || '';
                                if (c) extraDefs.push({ concept: String(c).trim(), definition: String(d).trim() });
                            });
                        }
                    }
                } catch {
                    // yoksay
                }
            }
            if (extraDefs.length > 0) {
                items = extraDefs.map((cd, idx) => ({
                    id: `yaz-def-${idx}`,
                    type: cd.definition ? 'definition' : 'concept',
                    courseId: filters.courseId || '',
                    unitId: filters.unitId || '',
                    topicId: filters.topicId || '',
                    content: cd.definition
                        ? { term: cd.concept, definition: cd.definition }
                        : { text: cd.concept },
                } as unknown as ActivityItem));
            }
        }

        // Eğer yalnızca 'definition' istenmişse tanımı boş olmayan definition öğelerini, yalnızca 'concept' istenmişse sadece concept öğelerini tut
        const onlyDefinitionRequested = filters.activityTypes?.length === 1 && filters.activityTypes.includes('definition');
        const onlyConceptRequested = filters.activityTypes?.length === 1 && filters.activityTypes.includes('concept');
        if (onlyDefinitionRequested) {
            items = items.filter((item: any) => {
                if (item.type !== 'definition') return false;
                const def = item.content?.definition || item.definition;
                return !!(def && String(def).trim().length > 0);
            });
        } else if (onlyConceptRequested) {
            items = items.filter((item: any) => item.type === 'concept');
        }

        // Eğer arama kelimesi varsa sunucu tarafında filtrele
        if (filters.searchTerm && filters.searchTerm.trim()) {
            const term = filters.searchTerm.toLowerCase().trim();
            items = items.filter((item: any) => {
                if (item.text && String(item.text).toLowerCase().includes(term)) return true;
                if (item.title && String(item.title).toLowerCase().includes(term)) return true;
                if (item.concept && String(item.concept).toLowerCase().includes(term)) return true;
                if (item.term && String(item.term).toLowerCase().includes(term)) return true;
                if (item.definition && String(item.definition).toLowerCase().includes(term)) return true;
                if (item.content) {
                    const c = item.content as any;
                    return (c.text && String(c.text).toLowerCase().includes(term)) ||
                           (c.term && String(c.term).toLowerCase().includes(term)) ||
                           (c.concept && String(c.concept).toLowerCase().includes(term)) ||
                           (c.definition && String(c.definition).toLowerCase().includes(term));
                }
                return false;
            });
        }

        return { items: JSON.parse(JSON.stringify(items)) };
    } catch (e: any) {
        console.error("Error fetching library items:", e);
        return { error: "Kütüphane verileri alınırken bir hata oluştu: " + e.message, items: [] };
    }
}
