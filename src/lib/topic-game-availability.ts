/**
 * Client-side availability check for topic games.
 *
 * Reads the same versioned static curriculum files the server actions read
 * (`questions`, `activities`, `yazilacaklar`) and evaluates whether a game has
 * enough data for the selected topic. This lets the Games tab recommend ready
 * games and warn about missing data before the student/teacher opens the game.
 */

import { fetchCurriculumFresh } from '@/lib/curriculum-fetch';
import { normalizeConcept } from '@/lib/concept-utils';
import { filterStudioWordList, prepareStudioDefinitionPairs } from '@/lib/studio-game-helpers';
import { isDefinitionValidAndClean } from '@/lib/quiz-validation';

export type GameDataKind =
    | 'mcq'
    | 'mcqTf'
    | 'tfOrDefinitions'
    | 'definitions'
    | 'definitions3'
    | 'definitionsMin1'
    | 'siber'
    | 'words'
    | 'anagram'
    | 'sentences';

export type GameDataRequirement = {
    kind: GameDataKind;
    min: number;
    unit: string;
};

export const GAME_DATA_REQUIREMENTS: Record<string, GameDataRequirement> = {
    '/oyunlar/saatli-bomba': { kind: 'definitions', min: 2, unit: 'tanım' },
    '/oyunlar/carkifelek': { kind: 'mcqTf', min: 2, unit: 'soru' },
    '/oyunlar/kavram-yarismasi': { kind: 'definitions', min: 2, unit: 'tanım' },
    '/oyunlar/kutu-ac': { kind: 'mcqTf', min: 2, unit: 'soru' },
    '/oyunlar/tornado': { kind: 'mcqTf', min: 2, unit: 'soru' },
    '/oyunlar/anagram-duvari': { kind: 'anagram', min: 1, unit: 'kavram' },
    '/oyunlar/tirmanma-yarisi': { kind: 'mcqTf', min: 2, unit: 'soru' },
    '/oyunlar/fetih-oyunu': { kind: 'mcqTf', min: 2, unit: 'soru' },

    '/oyunlar/milyoner-yarismasi': { kind: 'mcq', min: 3, unit: 'test sorusu' },
    '/oyunlar/yazi-tura': { kind: 'mcq', min: 2, unit: 'test sorusu' },
    '/oyunlar/siber-sifre-kirici': { kind: 'siber', min: 2, unit: 'soru' },
    '/oyunlar/kelime-avi': { kind: 'words', min: 3, unit: 'kavram' },
    '/oyunlar/kavram-avi': { kind: 'definitions3', min: 1, unit: 'tanım' },
    '/oyunlar/eslestirme': { kind: 'definitions', min: 2, unit: 'tanım' },
    '/oyunlar/cumle-olusturma': { kind: 'sentences', min: 1, unit: 'cümle' },
    '/oyunlar/adam-asmaca': { kind: 'definitions3', min: 2, unit: 'tanım' },
    '/oyunlar/hedefi-vur': { kind: 'definitions', min: 2, unit: 'tanım' },
    '/oyunlar/bil-bakalim': { kind: 'definitions', min: 2, unit: 'tanım' },
    '/oyunlar/dogru-yanlis-zinciri': { kind: 'tfOrDefinitions', min: 3, unit: 'soru' },
    '/oyunlar/acik-uclu-cevapla': { kind: 'definitionsMin1', min: 1, unit: 'tanım' },
    '/oyunlar/ilim-hazinesi': { kind: 'definitions3', min: 1, unit: 'tanım' },
    '/oyunlar/labirent': { kind: 'mcqTf', min: 2, unit: 'soru' },
    '/oyunlar/balon-avcisi': { kind: 'definitions', min: 2, unit: 'tanım' },
};

export type TopicGameDataCounts = {
    mcq: number;
    tf: number;
    mcqTf: number;
    definitions: number;
    definitions3: number;
    wordSearchWords: number;
    anagramWords: number;
    sentences: number;
};

export type GameAvailability = {
    level: 'ready' | 'insufficient';
    count: number;
    needed: number;
    unit: string;
    kind: GameDataKind;
};

function asString(value: unknown): string {
    return typeof value === 'string' ? value.trim() : '';
}

function getCountValue(counts: TopicGameDataCounts, kind: GameDataKind): number {
    switch (kind) {
        case 'mcq':
            return counts.mcq;
        case 'mcqTf':
            return counts.mcqTf;
        case 'tfOrDefinitions':
            return counts.tf + counts.definitions;
        case 'definitions':
            return counts.definitions;
        case 'definitions3':
            return counts.definitions3;
        case 'definitionsMin1':
            return counts.definitions;
        case 'siber':
            return counts.mcqTf >= 3
                ? counts.mcqTf
                : counts.mcqTf + (counts.definitions >= 2 ? counts.definitions : 0);
        case 'words':
            return counts.wordSearchWords;
        case 'anagram':
            return counts.anagramWords;
        case 'sentences':
            return counts.sentences;
        default:
            return 0;
    }
}

export function evaluateGameAvailability(
    href: string,
    counts: TopicGameDataCounts
): GameAvailability | undefined {
    const req = GAME_DATA_REQUIREMENTS[href];
    if (!req) return undefined;
    const count = getCountValue(counts, req.kind);
    return {
        level: count >= req.min ? 'ready' : 'insufficient',
        count,
        needed: req.min,
        unit: req.unit,
        kind: req.kind,
    };
}

type RawYazilacaklar = {
    conceptDefinitions?: unknown;
    concepts?: unknown;
    activitySentences?: unknown;
};

type RawActivityItem = {
    type?: unknown;
    content?: {
        text?: unknown;
        term?: unknown;
        concept?: unknown;
        definition?: unknown;
        meaning?: unknown;
    };
};

async function fetchJsonFile(path: string, forceCheck: boolean): Promise<{ ok: boolean; data: unknown }> {
    try {
        const res = await fetchCurriculumFresh(path, undefined, forceCheck);
        if (!res.ok) return { ok: false, data: null };
        const data = await res.json();
        return { ok: true, data };
    } catch {
        return { ok: false, data: null };
    }
}

/**
 * Fetches the static curriculum data for a topic and computes counts per game data type.
 * Returns `null` when no static file could be loaded (availability is unknown).
 */
export async function fetchTopicGameDataCounts(
    topicId: string,
    options: { forceCheck?: boolean } = {}
): Promise<TopicGameDataCounts | null> {
    if (!topicId || topicId === 'undefined' || topicId === 'all' || topicId === 'preview-topic') {
        return null;
    }
    const safeId = encodeURIComponent(topicId);
    const forceCheck = options.forceCheck === true;

    const [qFile, aFile, yFile] = await Promise.all([
        fetchJsonFile(`/curriculum/questions/${safeId}.json`, forceCheck),
        fetchJsonFile(`/curriculum/activities/${safeId}.json`, forceCheck),
        fetchJsonFile(`/curriculum/yazilacaklar/${safeId}.json`, forceCheck),
    ]);

    if (!qFile.ok && !aFile.ok && !yFile.ok) {
        return null;
    }

    // 1. Questions (types used by getQuestionsFromBank)
    let mcq = 0;
    let tf = 0;
    if (Array.isArray(qFile.data)) {
        for (const item of qFile.data) {
            const type = asString((item as { type?: unknown })?.type);
            if (type === 'Çoktan Seçmeli' || type === 'mcq') mcq += 1;
            else if (type === 'Doğru/Yanlış' || type === 'tf') tf += 1;
        }
    }

    // 2. Studio items: concepts, definitions, sentences
    const conceptMap = new Map<string, string>();
    const defMap = new Map<string, { term: string; definition: string }>();
    const sentencesSet = new Set<string>();

    const registerConcept = (rawTerm: string) => {
        const term = rawTerm.trim();
        if (!term) return;
        const key = normalizeConcept(term);
        if (!key) return;
        const existing = conceptMap.get(key);
        if (!existing || term.length > existing.length || /[îâû'’]/i.test(term)) {
            conceptMap.set(key, term);
        }
    };

    const registerDefinition = (rawTerm: string, rawDefinition: string) => {
        const term = rawTerm.trim();
        const definition = rawDefinition.trim();
        if (!term) return;
        const key = normalizeConcept(term);
        if (!key) return;
        registerConcept(term);
        if (!isDefinitionValidAndClean(term, definition)) return;
        const existing = defMap.get(key);
        if (!existing) {
            defMap.set(key, { term, definition });
        } else if (!existing.definition && definition) {
            existing.definition = definition;
        }
    };

    const registerSentence = (rawSentence: string) => {
        const sentence = rawSentence.trim();
        if (!sentence) return;
        if (sentence.split(/\s+/).length < 3 || sentence.length > 160) return;
        sentencesSet.add(sentence);
    };

    // 2a. yazilacaklar/{topicId}.json
    const yaz = yFile.ok && yFile.data && typeof yFile.data === 'object' && !Array.isArray(yFile.data)
        ? (yFile.data as RawYazilacaklar)
        : null;
    if (yaz) {
        if (Array.isArray(yaz.conceptDefinitions)) {
            for (const raw of yaz.conceptDefinitions) {
                const cd = (raw || {}) as Record<string, unknown>;
                registerDefinition(asString(cd.concept) || asString(cd.term), asString(cd.definition));
            }
        }
        if (Array.isArray(yaz.concepts)) {
            for (const raw of yaz.concepts) {
                if (typeof raw === 'string') registerConcept(raw);
                else if (raw && typeof raw === 'object') {
                    const obj = raw as Record<string, unknown>;
                    registerConcept(asString(obj.text) || asString(obj.term));
                }
            }
        }
        if (Array.isArray(yaz.activitySentences)) {
            for (const raw of yaz.activitySentences) {
                if (typeof raw === 'string') registerSentence(raw);
                else if (raw && typeof raw === 'object') {
                    registerSentence(asString((raw as Record<string, unknown>).text));
                }
            }
        }
    }

    // 2b. activities/{topicId}.json
    if (aFile.ok && Array.isArray(aFile.data)) {
        for (const raw of aFile.data) {
            const item = (raw || {}) as RawActivityItem;
            const type = asString(item.type);
            const content = item.content || {};
            if (type === 'definition') {
                registerDefinition(
                    asString(content.term) || asString(content.concept),
                    asString(content.definition) || asString(content.meaning)
                );
            } else if (type === 'concept') {
                registerConcept(asString(content.text) || asString(content.term));
            } else if (type === 'sentence') {
                registerSentence(asString(content.text));
            }
        }
    }

    const concepts = Array.from(conceptMap.values());
    const defPairs = Array.from(defMap.values());

    const pairs2 = prepareStudioDefinitionPairs(defPairs, {
        minTermLength: 2,
        maxTermLength: 38,
        cleanClue: true,
    });
    const pairs3 = prepareStudioDefinitionPairs(defPairs, {
        minTermLength: 3,
        maxTermLength: 38,
        cleanClue: true,
    });

    const wordSearchWords = filterStudioWordList(concepts, {
        removeSpaces: true,
        minLength: 3,
        maxLength: 14,
    }).length;

    const anagramWords = filterStudioWordList(concepts, {
        minLength: 3,
        maxLength: 18,
        maxWords: 2,
    }).length;

    return {
        mcq,
        tf,
        mcqTf: mcq + tf,
        definitions: pairs2.length,
        definitions3: pairs3.length,
        wordSearchWords,
        anagramWords,
        sentences: sentencesSet.size,
    };
}
