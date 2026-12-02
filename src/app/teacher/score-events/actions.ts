'use server';

import { getAdminDb } from "@/lib/firebase-admin";
import { Timestamp as AdminTimestamp } from "firebase-admin/firestore";
import { requireTeacher, serializeFirestoreData } from "@/lib/server-auth";
import type { ScoreEvent } from "@/lib/types";
import { unstable_noStore as noStore } from 'next/cache';
import fs from 'fs';
import path from 'path';

export type EnrichedScoreEvent = ScoreEvent & {
    userName?: string;
    attemptNumber?: number;
    completed?: boolean;
    displayTitle: string;
    displaySub?: string;
    normalizedGameType: string;
};

type SerializableTimestamp = {
    _seconds: number;
    _nanoseconds: number;
} | null;

interface TopicMeta {
    topicId: string;
    topicTitle: string;
    unitTitle: string;
    courseTitle: string;
    className: string;
}

let cachedTopicMap: Map<string, TopicMeta> | null = null;
let cachedTopicTitleMap: Map<string, TopicMeta> | null = null;

function normalizeTr(s: string): string {
    return (s || '')
        .replace(/İ/g, 'i')
        .replace(/I/g, 'ı')
        .replace(/[’'´`]/g, '')
        .toLowerCase()
        .trim();
}

function getCurriculumIndexes() {
    if (cachedTopicMap && cachedTopicTitleMap) {
        return { topicMap: cachedTopicMap, topicTitleMap: cachedTopicTitleMap };
    }

    const topicMap = new Map<string, TopicMeta>();
    const topicTitleMap = new Map<string, TopicMeta>();

    try {
        const manifestPath = path.join(process.cwd(), 'public', 'curriculum', 'manifest.json');
        if (fs.existsSync(manifestPath)) {
            const raw = fs.readFileSync(manifestPath, 'utf-8');
            const manifest = JSON.parse(raw);

            for (const cg of manifest.classGroups || []) {
                for (const c of cg.courses || []) {
                    for (const u of c.units || []) {
                        for (const t of u.topics || []) {
                            const info: TopicMeta = {
                                topicId: t.id,
                                topicTitle: t.title,
                                unitTitle: u.title,
                                courseTitle: c.title,
                                className: cg.name
                            };
                            topicMap.set(t.id, info);
                            const cleanTitle = t.title.replace(/^[\d.]+\s*/, '').trim();
                            topicTitleMap.set(normalizeTr(cleanTitle), info);
                            topicTitleMap.set(normalizeTr(t.title), info);
                        }
                    }
                }
            }
        }
    } catch (err) {
        console.error('Failed to load curriculum manifest in actions.ts:', err);
    }

    cachedTopicMap = topicMap;
    cachedTopicTitleMap = topicTitleMap;
    return { topicMap, topicTitleMap };
}

const GAME_TYPE_CANONICAL: Record<string, string> = {
    'Soru Bankası': 'soru-bankasi',
    'test': 'soru-bankasi',
    'soru-bankasi': 'soru-bankasi',

    'milyoner-yarismasi': 'milyoner-yarismasi',
    'Kim 1000 Puan İster?': 'milyoner-yarismasi',

    'kelime-avi': 'kelime-avi',
    'Kelime Avı': 'kelime-avi',
    'Kelime Oyunu': 'kelime-avi',

    'ilim-hazinesi': 'ilim-hazinesi',
    'İlim Hazinesi': 'ilim-hazinesi',

    'hedefi-vur': 'hedefi-vur',
    'Hedefi Vur': 'hedefi-vur',

    'adam-asmaca': 'adam-asmaca',
    'Adam Asmaca': 'adam-asmaca',

    'kavram-avi': 'kavram-avi',
    'Kavram Avı': 'kavram-avi',

    'cumle-olusturma': 'cumle-ustasi',
    'Cümle Oluşturma': 'cumle-ustasi',
    'Cümle Ustası': 'cumle-ustasi',
    'cumle-ustasi': 'cumle-ustasi',

    'eslestirme': 'eslestirme',
    'Eşleştirme': 'eslestirme',

    'dogru-yanlis-zinciri': 'dogru-yanlis-zinciri',
    'Doğru/Yanlış Zinciri': 'dogru-yanlis-zinciri',

    'bil-bakalim': 'bil-bakalim',
    'Bil Bakalım': 'bil-bakalim',

    'game_siber_sifre_kirici': 'siber-sifre-kirici',
    'siber-sifre-kirici': 'siber-sifre-kirici',
    'Siber Şifre Kırıcı': 'siber-sifre-kirici',

    'Gol Kralı': 'gol-krali',
    'gol-krali': 'gol-krali',

    'Yazı Tura': 'yazi-tura',
    'yazi-tura': 'yazi-tura',

    'Kavram Yarışması': 'kavram-yarismasi',
    'kavram-yarismasi': 'kavram-yarismasi',

    'topic-completion-reward': 'tamamlama',
    'Ders Tamamlama': 'tamamlama',

    'Açık Uçlu Cevaplama': 'acik-uclu',
    'acik-uclu': 'acik-uclu',

    'Kutu Aç': 'kutu-ac',
    'kutu-ac': 'kutu-ac',

    'Balon Avcısı': 'balon-avcisi',
    'balon-avcisi': 'balon-avcisi',

    'Labirent': 'labirent',
    'labirent': 'labirent',

    'Özet Okuma (Tinder Modu)': 'ozet-kartlari',
    'ozet-kartlari': 'ozet-kartlari',

    'Uzay Savunması': 'uzay-savunmasi',
    'uzay-savunmasi': 'uzay-savunmasi',

    'Hafıza Kartları': 'hafiza-kartlari',
    'hafiza-kartlari': 'hafiza-kartlari',

    'Tornado': 'tornado',
    'tornado': 'tornado',

    'Doğru Yol Koşucusu': 'dogru-yol-kosucusu',
    'dogru-yol-kosucusu': 'dogru-yol-kosucusu',
    'Doğru Kapı': 'dogru-yol-kosucusu',
    'dogru-kapi': 'dogru-yol-kosucusu',

    'Çarkıfelek': 'carkifelek',
    'carkifelek': 'carkifelek',

    'manual_reward': 'manual_reward',
    'manual_penalty': 'manual_penalty',
    'daily_bonus': 'daily_bonus',
    'holiday_reward': 'holiday_reward',
};

function resolveEventDetails(
    data: any,
    topicMap: Map<string, TopicMeta>,
    topicTitleMap: Map<string, TopicMeta>
): { displayTitle: string; displaySub?: string; normalizedGameType: string } {
    let rawGameType = data.gameType || data.type || data.action || '';
    if (!rawGameType && typeof data.description === 'string' && data.description.includes('Siber Şifre Kırıcı')) {
        rawGameType = 'siber-sifre-kirici';
    }
    const normalizedGameType = GAME_TYPE_CANONICAL[rawGameType] || rawGameType || 'Etkinlik';

    const rawContext = (typeof data.context === 'string' ? data.context : '') ||
                       (typeof data.description === 'string' ? data.description : '') || '';
    const text = rawContext.trim();

    if (!text || ['all', 'genel', 'karma'].includes(normalizeTr(text))) {
        return {
            displayTitle: 'Genel Soru / Etkinlik Havuzu',
            displaySub: 'Tüm Konular (Karma)',
            normalizedGameType
        };
    }

    // 1. Topic ID match (e.g. QS6SmMl5nG9VgWL9LNEy or H3jmr9SzfiEk77swWSlj - medium - Test 2)
    const idMatch = text.match(/([a-zA-Z0-9_-]{18,24})/);
    if (idMatch && topicMap.has(idMatch[1])) {
        const topic = topicMap.get(idMatch[1])!;
        let title = topic.topicTitle;
        const sub = `${topic.className}. Sınıf ${topic.courseTitle} > ${topic.unitTitle}`;

        if (text.includes(' - ')) {
            const parts = text.split(' - ').map((s: string) => s.trim()).filter((s: string) => s !== idMatch[1]);
            if (parts.length > 0) {
                const diffMap: Record<string, string> = { easy: 'Kolay', medium: 'Orta', hard: 'Zor' };
                const translated = parts.map((p: string) => diffMap[p.toLowerCase()] || p);
                title += ` (${translated.join(' - ')})`;
            }
        }
        return { displayTitle: title, displaySub: sub, normalizedGameType };
    }

    // 2. Siber Şifre Kırıcı description pattern
    if (text.includes('Konu:')) {
        const parts = text.split('Konu:');
        const topicPart = parts[1].trim();
        const subPart = parts[0].replace(/oyunundan kazandı\.?/i, '').trim() || 'Siber Şifre Kırıcı';
        return { displayTitle: topicPart, displaySub: subPart, normalizedGameType };
    }

    // 3. Composite string with ' - '
    if (text.includes(' - ')) {
        const parts = text.split(' - ').map((s: string) => s.trim());
        const diffMap: Record<string, string> = { easy: 'Kolay', medium: 'Orta', hard: 'Zor' };
        const translated = parts.map((p: string) => diffMap[p.toLowerCase()] || p);

        // Check if parts[0] is Course (e.g. SİYER, DKAB)
        const firstNorm = normalizeTr(translated[0]);
        if (['siyer', 'dkab', 'din', 'temel dini bilgiler'].includes(firstNorm)) {
            const course = translated[0];
            const topicName = translated[1] || '';
            const extras = translated.slice(2);
            let title = topicName;
            if (extras.length > 0) {
                title += ` (${extras.join(' - ')})`;
            }
            const cleanTName = topicName.replace(/^[\d.]+\s*/, '').trim();
            const match = topicTitleMap.get(normalizeTr(cleanTName)) || topicTitleMap.get(normalizeTr(topicName));
            const sub = match ? `${match.className}. Sınıf ${match.courseTitle} > ${match.unitTitle}` : course;
            return { displayTitle: title, displaySub: sub, normalizedGameType };
        }

        // Check if parts[0] is an activity name and parts[1] is a topic or category
        if (translated.length >= 2) {
            const topicCandidate = translated[1];
            const cleanCandidate = topicCandidate.replace(/^[\d.]+\s*/, '').trim();
            const match = topicTitleMap.get(normalizeTr(cleanCandidate)) || topicTitleMap.get(normalizeTr(topicCandidate));
            if (match) {
                return {
                    displayTitle: match.topicTitle,
                    displaySub: `${match.className}. Sınıf ${match.courseTitle} > ${match.unitTitle}`,
                    normalizedGameType
                };
            }

            if (topicCandidate.includes('>')) {
                return {
                    displayTitle: topicCandidate,
                    displaySub: translated[0] || 'Genel Alıştırma',
                    normalizedGameType
                };
            }
        }

        // Otherwise: parts[0] is Topic, parts[1..] are extras
        const topicName = translated[0];
        const extras = translated.slice(1);
        let title = topicName;
        if (extras.length > 0) {
            title += ` (${extras.join(' - ')})`;
        }
        const cleanTName = topicName.replace(/^[\d.]+\s*/, '').trim();
        const tMatch = topicTitleMap.get(normalizeTr(cleanTName)) || topicTitleMap.get(normalizeTr(topicName));
        const sub = tMatch ? `${tMatch.className}. Sınıf ${tMatch.courseTitle} > ${tMatch.unitTitle}` : (data.description && data.description !== text ? data.description : undefined);
        return { displayTitle: title, displaySub: sub, normalizedGameType };
    }

    // 4. Standalone topic title match
    const clean = text.replace(/^[\d.]+\s*/, '').trim();
    const match = topicTitleMap.get(normalizeTr(clean)) || topicTitleMap.get(normalizeTr(text));
    if (match) {
        return {
            displayTitle: match.topicTitle,
            displaySub: `${match.className}. Sınıf ${match.courseTitle} > ${match.unitTitle}`,
            normalizedGameType
        };
    }

    return {
        displayTitle: text,
        displaySub: data.description && data.description !== text ? data.description : undefined,
        normalizedGameType
    };
}

export async function getScoreEvents(params: {
    cursor?: SerializableTimestamp | null,
    direction?: 'next' | 'prev',
    searchTerm?: string | null,
    showOnlyExcessiveAttempts?: boolean,
    filterGameType?: string
}): Promise<{ success: boolean; data?: EnrichedScoreEvent[]; error?: string, lastVisible?: SerializableTimestamp | null; capped?: boolean }> {
    noStore();
    const { cursor, searchTerm, showOnlyExcessiveAttempts, filterGameType } = params;
    const itemsPerPage = 20;

    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();
        const { topicMap, topicTitleMap } = getCurriculumIndexes();

        const isSuperadmin = caller.role === 'superadmin';
        const allowedUserIds = new Set<string>();
        const usersMap = new Map<string, string>();

        if (!isSuperadmin) {
            let scopedQuery: FirebaseFirestore.Query = adminDb.collection('users').select('displayName', 'schoolName', 'teacherId');
            if (caller.schoolName) {
                scopedQuery = scopedQuery.where('schoolName', '==', caller.schoolName);
            } else {
                scopedQuery = scopedQuery.where('teacherId', '==', caller.uid);
            }
            const scopedUsers = await scopedQuery.get();
            scopedUsers.docs.forEach(d => {
                allowedUserIds.add(d.id);
                usersMap.set(d.id, d.data().displayName || 'Bilinmeyen Kullanıcı');
            });
            if (allowedUserIds.size === 0) {
                return { success: true, data: [], lastVisible: null, capped: false };
            }
        }

        const hydrateUserNames = async (docs: FirebaseFirestore.QueryDocumentSnapshot[]) => {
            if (!isSuperadmin) return;
            const missingIds = Array.from(new Set(docs.map(d => d.data().userId).filter((uid): uid is string => Boolean(uid) && !usersMap.has(uid))));
            for (let i = 0; i < missingIds.length; i += 100) {
                const chunk = missingIds.slice(i, i + 100);
                const snaps = await adminDb.getAll(...chunk.map(uid => adminDb.collection('users').doc(uid)));
                snaps.forEach(s => {
                    if (s.exists) usersMap.set(s.id, s.data()?.displayName || 'Bilinmeyen Kullanıcı');
                });
            }
        };

        const collectionRef = adminDb.collection('scoreEvents');
        const hasFilters = (searchTerm && searchTerm.trim() !== '') || 
                           showOnlyExcessiveAttempts || 
                           (filterGameType && filterGameType !== 'all');

        if (hasFilters) {
            const snapshot = await collectionRef.orderBy('timestamp', 'desc').limit(500).get();
            const relevantDocs = isSuperadmin
                ? snapshot.docs
                : snapshot.docs.filter(d => allowedUserIds.has(d.data().userId));

            await hydrateUserNames(relevantDocs);

            let allData: EnrichedScoreEvent[] = relevantDocs.map(doc => {
                const data = serializeFirestoreData(doc.data());
                const isoTimestamp = typeof data.timestamp === 'string' ? data.timestamp : new Date().toISOString();
                const { displayTitle, displaySub, normalizedGameType } = resolveEventDetails(data, topicMap, topicTitleMap);

                return {
                    ...data,
                    id: doc.id,
                    timestamp: isoTimestamp,
                    userName: usersMap.get(data.userId) || 'Bilinmeyen Kullanıcı',
                    displayTitle,
                    displaySub,
                    normalizedGameType,
                } as EnrichedScoreEvent;
            });

            if (showOnlyExcessiveAttempts) {
                allData = allData.filter(event => (event.attemptNumber || 0) > 10);
            }

            if (filterGameType && filterGameType !== 'all') {
                allData = allData.filter(event => 
                    event.normalizedGameType === filterGameType || 
                    event.gameType === filterGameType
                );
            }

            if (searchTerm && searchTerm.trim() !== '') {
                const lowerTerm = normalizeTr(searchTerm);
                allData = allData.filter(event => {
                    const uName = normalizeTr(event.userName || '');
                    const dTitle = normalizeTr(event.displayTitle || '');
                    const dSub = normalizeTr(event.displaySub || '');
                    const gType = normalizeTr(event.gameType || '');
                    const nType = normalizeTr(event.normalizedGameType || '');
                    const ctx = typeof event.context === 'string' ? normalizeTr(event.context) : '';
                    const desc = typeof (event as any).description === 'string' ? normalizeTr((event as any).description) : '';

                    return uName.includes(lowerTerm) ||
                           dTitle.includes(lowerTerm) ||
                           dSub.includes(lowerTerm) ||
                           gType.includes(lowerTerm) ||
                           nType.includes(lowerTerm) ||
                           ctx.includes(lowerTerm) ||
                           desc.includes(lowerTerm);
                });
            }

            return {
                success: true,
                data: allData,
                lastVisible: null,
                capped: snapshot.size >= 500,
            };
        } else {
            let q: FirebaseFirestore.Query = collectionRef.orderBy('timestamp', 'desc');
            if (cursor && cursor._seconds) {
                const startAtTimestamp = new AdminTimestamp(cursor._seconds, cursor._nanoseconds);
                q = q.startAfter(startAtTimestamp);
            }
            const fetchLimit = isSuperadmin ? itemsPerPage : 100;
            const snapshot = await q.limit(fetchLimit).get();
            const relevantDocs = (isSuperadmin
                ? snapshot.docs
                : snapshot.docs.filter(d => allowedUserIds.has(d.data().userId))
            ).slice(0, itemsPerPage);

            await hydrateUserNames(relevantDocs);
            
            const data = relevantDocs.map(doc => {
                const d = serializeFirestoreData(doc.data());
                const isoTimestamp = typeof d.timestamp === 'string' ? d.timestamp : new Date().toISOString();
                const { displayTitle, displaySub, normalizedGameType } = resolveEventDetails(d, topicMap, topicTitleMap);

                return {
                    ...d,
                    id: doc.id,
                    timestamp: isoTimestamp,
                    userName: usersMap.get(d.userId) || 'Bilinmeyen Kullanıcı',
                    displayTitle,
                    displaySub,
                    normalizedGameType,
                } as EnrichedScoreEvent;
            });

            const lastDoc = relevantDocs[relevantDocs.length - 1] || snapshot.docs[snapshot.docs.length - 1];
            const rawLast = lastDoc ? lastDoc.data().timestamp : null;
            const lastVisible = (rawLast && typeof rawLast === 'object' && 'seconds' in rawLast) ? { _seconds: rawLast.seconds, _nanoseconds: rawLast.nanoseconds } : null;

            return {
                success: true,
                data,
                lastVisible,
                capped: false,
            };
        }

    } catch (error: any) {
        console.error("Error fetching score events:", error);
        return { success: false, error: 'Veri alınamadı: ' + error.message };
    }
}

export async function deleteScoreEvents(eventIds: string[]): Promise<{ success: boolean; error?: string }> {
    if (!eventIds || eventIds.length === 0) {
        return { success: false, error: "Silinecek olay seçilmedi." };
    }

    try {
        const caller = await requireTeacher();
        const adminDb = getAdminDb();

        await adminDb.runTransaction(async (transaction) => {
            const pointsToAdjust: Map<string, number> = new Map();
            const eventRefs = eventIds.map(id => adminDb.collection('scoreEvents').doc(id));
            const eventDocs = await transaction.getAll(...eventRefs);
            
            for (const eventDoc of eventDocs) {
                if (eventDoc.exists) {
                    const eventData = eventDoc.data() as ScoreEvent;
                    const currentAdjustment = pointsToAdjust.get(eventData.userId) || 0;
                    pointsToAdjust.set(eventData.userId, currentAdjustment + eventData.points);
                }
            }
            
            const userIds = Array.from(pointsToAdjust.keys());
            const userDocs = userIds.length > 0
                ? await transaction.getAll(...userIds.map(uid => adminDb.collection('users').doc(uid)))
                : [];
            const userDocMap = new Map(userDocs.map(d => [d.id, d]));

            if (caller.role !== 'superadmin') {
                for (const uDoc of userDocs) {
                    if (!uDoc.exists) continue;
                    const uData = uDoc.data();
                    const sameSchool = caller.schoolName && uData?.schoolName &&
                        caller.schoolName.trim().toLocaleLowerCase('tr') === String(uData.schoolName).trim().toLocaleLowerCase('tr');
                    const sameTeacher = uData?.teacherId === caller.uid;
                    if (!sameSchool && !sameTeacher) {
                        throw new Error('Başka bir okulun puan kayıtlarını silme yetkiniz yok.');
                    }
                }
            }

            for (const eventDoc of eventDocs) {
                if (eventDoc.exists) {
                    transaction.delete(eventDoc.ref);
                }
            }

            for (const [userId, points] of pointsToAdjust.entries()) {
                const userDoc = userDocMap.get(userId);
                if (userDoc && userDoc.exists) {
                    const currentScore = userDoc.data()?.score || 0;
                    transaction.update(userDoc.ref, { score: currentScore - points });
                }
            }
        });

        return { success: true };
    } catch (error: any) {
        console.error("Error deleting score events and adjusting scores:", error);
        return { success: false, error: error?.message || "Puan olayları silinirken ve kullanıcı skorları güncellenirken bir hata oluştu." };
    }
}
