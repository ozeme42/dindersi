'use client';

import { getCachedData, setCachedData } from '@/lib/lesson-cache';
import { fetchCurriculumFresh } from '@/lib/curriculum-fetch';
import {
  getTopicDefinitionsFallbackAction,
  getTopicWritingContentFallbackAction,
} from '@/app/student/ders-notlari/actions';

export type TopicConceptDefinition = {
  concept: string;
  definition: string;
};

type TopicStaticBundle = {
  yazilacaklar: any | null;
  activities: any[];
  flow: any[];
};

async function fetchJsonIfOk(path: string): Promise<any | null> {
  try {
    const res = await fetchCurriculumFresh(path);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * Bir konunun statik JSON dosyalarını (yazılacaklar, etkinlikler, akış) tek
 * seferde paralel çeker ve kısa süre önbelleğe alır. Böylece aynı konu için
 * tanım ve not yükleyicileri aynı dosyaları tekrar tekrar indirmez.
 */
const inflightTopicBundles = new Map<string, Promise<TopicStaticBundle>>();

async function loadTopicStaticBundle(topicId: string): Promise<TopicStaticBundle> {
  const cacheKey = `topic_static_bundle_v1_${topicId}`;
  const cached = getCachedData<TopicStaticBundle>(cacheKey);
  if (cached) return cached;

  const inflight = inflightTopicBundles.get(topicId);
  if (inflight) return inflight;

  const promise = (async () => {
    const [yazilacaklar, activitiesRaw, flowRaw] = await Promise.all([
      fetchJsonIfOk(`/curriculum/yazilacaklar/${topicId}.json`),
      fetchJsonIfOk(`/curriculum/activities/${topicId}.json`),
      fetchJsonIfOk(`/curriculum/flows/${topicId}.json`),
    ]);

    const bundle: TopicStaticBundle = {
      yazilacaklar,
      activities: Array.isArray(activitiesRaw) ? activitiesRaw : [],
      flow: Array.isArray(flowRaw) ? flowRaw : [],
    };
    setCachedData(cacheKey, bundle, 5 * 60 * 1000);
    return bundle;
  })().finally(() => {
    inflightTopicBundles.delete(topicId);
  });

  inflightTopicBundles.set(topicId, promise);
  return promise;
}

export async function getAllDefinitionsForTopic(
  topicId: string,
  topicData?: any
): Promise<TopicConceptDefinition[]> {
  if (!topicId || topicId === 'undefined') return [];

  const cacheKey = `defs_all_v2_${topicId}`;
  const cached = getCachedData<TopicConceptDefinition[]>(cacheKey);
  if (cached && cached.length > 0) return cached;

  const defsMap = new Map<string, TopicConceptDefinition>();

  const addDef = (concept?: string, definition?: string) => {
    const cleanConcept = (concept || '').replace(/<[^>]*>/g, '').trim();
    const cleanDef = (definition || '').replace(/<[^>]*>/g, '').trim();
    if (!cleanConcept || !cleanDef) return;
    const key = cleanConcept.toLocaleLowerCase('tr');
    if (!defsMap.has(key)) {
      defsMap.set(key, { concept: cleanConcept, definition: cleanDef });
    }
  };

  if (topicData) {
    if (Array.isArray(topicData.writingContent?.conceptDefinitions)) {
      topicData.writingContent.conceptDefinitions.forEach((d: any) =>
        addDef(d.concept || d.term, d.definition)
      );
    }
    if (Array.isArray(topicData.conceptDefinitions)) {
      topicData.conceptDefinitions.forEach((d: any) =>
        addDef(d.concept || d.term, d.definition)
      );
    }
  }

  const bundle = await loadTopicStaticBundle(topicId);

  if (Array.isArray(bundle.yazilacaklar?.conceptDefinitions)) {
    bundle.yazilacaklar.conceptDefinitions.forEach((d: any) =>
      addDef(d.concept || d.term, d.definition)
    );
  }

  bundle.activities.forEach((item: any) => {
    if (item?.type === 'definition' || (item?.content?.term && item?.content?.definition)) {
      addDef(
        item.content?.term || item.concept || item.term,
        item.content?.definition || item.definition
      );
    }
  });

  for (const step of bundle.flow) {
    if (step?.type === 'conceptExplanation' && Array.isArray(step.items)) {
      step.items.forEach((itm: any) => addDef(itm.concept || itm.term, itm.definition));
    } else if (step?.type === 'notebookNote' && Array.isArray(step.conceptDefinitions)) {
      step.conceptDefinitions.forEach((itm: any) =>
        addDef(itm.concept || itm.term, itm.definition)
      );
    }
  }

  if (defsMap.size === 0) {
    try {
      const fallbackDefs = await getTopicDefinitionsFallbackAction(topicId);
      fallbackDefs.forEach((d) => addDef(d.concept, d.definition));
    } catch (error) {
      console.warn('activityItems tanım fallback uyarısı:', error);
    }
  }

  const results = Array.from(defsMap.values());
  if (results.length > 0) {
    setCachedData(cacheKey, results, 5 * 60 * 1000);
  }
  return results;
}

export async function getAllNotesForTopic(
  topicId: string,
  topicData?: any
): Promise<string[]> {
  if (!topicId || topicId === 'undefined') return [];
  const cacheKey = `notes_all_v1_${topicId}`;
  const hasTopicNotes = Boolean(topicData?.writingContent?.notes && Array.isArray(topicData.writingContent.notes));
  if (!hasTopicNotes) {
    const cached = getCachedData<string[]>(cacheKey);
    if (cached && cached.length > 0) return cached;
  }

  const notesSet = new Set<string>();

  if (topicData?.writingContent?.notes && Array.isArray(topicData.writingContent.notes)) {
    topicData.writingContent.notes.forEach((n: string) => {
      const trimmed = (n || '').trim();
      if (trimmed) notesSet.add(trimmed);
    });
  }

  if (notesSet.size === 0) {
    const bundle = await loadTopicStaticBundle(topicId);
    if (Array.isArray(bundle.yazilacaklar?.notes)) {
      bundle.yazilacaklar.notes.forEach((n: string) => {
        const trimmed = (n || '').trim();
        if (trimmed) notesSet.add(trimmed);
      });
    }

    if (notesSet.size === 0) {
      for (const step of bundle.flow) {
        if (step?.type === 'content' && step.content) {
          const trimmed = String(step.content).trim();
          if (trimmed) notesSet.add(trimmed);
        } else if (step?.type === 'contentList' && Array.isArray(step.sentences)) {
          step.sentences.forEach((s: string) => {
            const trimmed = (s || '').trim();
            if (trimmed) notesSet.add(trimmed);
          });
        } else if (step?.type === 'notebookNote' && Array.isArray(step.notes)) {
          step.notes.forEach((n: string) => {
            const trimmed = (n || '').trim();
            if (trimmed) notesSet.add(trimmed);
          });
        }
      }
    }
  }

  const results = Array.from(notesSet);
  if (results.length > 0 && !hasTopicNotes) {
    setCachedData(cacheKey, results, 5 * 60 * 1000);
  }
  return results;
}

export async function loadTopicNotesAndDefinitions({
  courseId,
  unitId,
  topicId,
}: {
  courseId?: string;
  unitId?: string;
  topicId?: string;
}): Promise<{ conceptDefinitions: TopicConceptDefinition[]; notes: string[] }> {
  if (!topicId || topicId === 'undefined') {
    return { conceptDefinitions: [], notes: [] };
  }

  let [conceptDefinitions, notes] = await Promise.all([
    getAllDefinitionsForTopic(topicId),
    getAllNotesForTopic(topicId),
  ]);

  if ((conceptDefinitions.length === 0 || notes.length === 0) && courseId && unitId) {
    try {
      const fallback = await getTopicWritingContentFallbackAction({ courseId, unitId, topicId });
      if (conceptDefinitions.length === 0 && fallback.conceptDefinitions.length > 0) {
        conceptDefinitions = fallback.conceptDefinitions;
      }
      if (notes.length === 0 && fallback.notes.length > 0) {
        notes = fallback.notes;
      }
    } catch (error) {
      console.warn('topic writingContent fallback error:', error);
    }
  }

  return { conceptDefinitions, notes };
}
