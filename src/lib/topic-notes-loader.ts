'use client';

import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { getCachedData, setCachedData } from '@/lib/lesson-cache';
import { fetchCurriculumFresh } from '@/lib/curriculum-fetch';

export type TopicConceptDefinition = {
  concept: string;
  definition: string;
};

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

  try {
    const yRes = await fetchCurriculumFresh(`/curriculum/yazilacaklar/${topicId}.json`);
    if (yRes.ok) {
      const yData = await yRes.json();
      if (Array.isArray(yData.conceptDefinitions)) {
        yData.conceptDefinitions.forEach((d: any) =>
          addDef(d.concept || d.term, d.definition)
        );
      }
    }
  } catch {
    // static file may not exist
  }

  try {
    const actRes = await fetchCurriculumFresh(`/curriculum/activities/${topicId}.json`);
    if (actRes.ok) {
      const items = await actRes.json();
      (items || []).forEach((item: any) => {
        if (item.type === 'definition' || (item.content?.term && item.content?.definition)) {
          addDef(
            item.content?.term || item.concept || item.term,
            item.content?.definition || item.definition
          );
        }
      });
    }
  } catch {
    // static file may not exist
  }

  try {
    const flowRes = await fetchCurriculumFresh(`/curriculum/flows/${topicId}.json`);
    if (flowRes.ok) {
      const steps = await flowRes.json();
      for (const step of steps || []) {
        if (step.type === 'conceptExplanation' && Array.isArray(step.items)) {
          step.items.forEach((itm: any) => addDef(itm.concept || itm.term, itm.definition));
        } else if (step.type === 'notebookNote' && Array.isArray(step.conceptDefinitions)) {
          step.conceptDefinitions.forEach((itm: any) =>
            addDef(itm.concept || itm.term, itm.definition)
          );
        }
      }
    }
  } catch {
    // static file may not exist
  }

  if (defsMap.size === 0) {
    try {
      const q = query(
        collection(db, 'activityItems'),
        where('topicId', '==', topicId),
        where('type', '==', 'definition')
      );
      const querySnapshot = await getDocs(q);
      querySnapshot.docs.forEach((d) => {
        const item = d.data();
        addDef(
          item.content?.term || item.concept || item.term,
          item.content?.definition || item.definition
        );
      });
    } catch (error) {
      console.warn('Firestore activityItems okuma uyarısı:', error);
    }
  }

  const results = Array.from(defsMap.values());
  if (results.length > 0) {
    setCachedData(cacheKey, results, 30 * 1000);
  }
  return results;
}

export async function getAllNotesForTopic(
  topicId: string,
  topicData?: any
): Promise<string[]> {
  if (!topicId || topicId === 'undefined') return [];
  const notesSet = new Set<string>();

  if (topicData?.writingContent?.notes && Array.isArray(topicData.writingContent.notes)) {
    topicData.writingContent.notes.forEach((n: string) => {
      const trimmed = (n || '').trim();
      if (trimmed) notesSet.add(trimmed);
    });
  }

  if (notesSet.size === 0) {
    try {
      const yRes = await fetchCurriculumFresh(`/curriculum/yazilacaklar/${topicId}.json`);
      if (yRes.ok) {
        const yData = await yRes.json();
        if (Array.isArray(yData.notes)) {
          yData.notes.forEach((n: string) => {
            const trimmed = (n || '').trim();
            if (trimmed) notesSet.add(trimmed);
          });
        }
      }
    } catch {
      // static file may not exist
    }
  }

  if (notesSet.size === 0) {
    try {
      const flowRes = await fetchCurriculumFresh(`/curriculum/flows/${topicId}.json`);
      if (flowRes.ok) {
        const steps = await flowRes.json();
        for (const step of steps || []) {
          if (step.type === 'content' && step.content) {
            const trimmed = step.content.trim();
            if (trimmed) notesSet.add(trimmed);
          } else if (step.type === 'contentList' && Array.isArray(step.sentences)) {
            step.sentences.forEach((s: string) => {
              const trimmed = (s || '').trim();
              if (trimmed) notesSet.add(trimmed);
            });
          } else if (step.type === 'notebookNote' && Array.isArray(step.notes)) {
            step.notes.forEach((n: string) => {
              const trimmed = (n || '').trim();
              if (trimmed) notesSet.add(trimmed);
            });
          }
        }
      }
    } catch {
      // static file may not exist
    }
  }

  return Array.from(notesSet);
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
      const topicSnap = await getDoc(doc(db, 'courses', courseId, 'units', unitId, 'topics', topicId));
      if (topicSnap.exists()) {
        const topicData = topicSnap.data();
        if (conceptDefinitions.length === 0) {
          conceptDefinitions = await getAllDefinitionsForTopic(topicId, topicData);
        }
        if (notes.length === 0) {
          notes = await getAllNotesForTopic(topicId, topicData);
        }
      }
    } catch (error) {
      console.warn('Firestore topic fallback error:', error);
    }
  }

  return { conceptDefinitions, notes };
}
