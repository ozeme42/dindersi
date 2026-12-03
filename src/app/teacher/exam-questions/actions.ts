'use server';

import type { Question } from "@/lib/types";
import type { GenerateQuestionsInput } from "@/ai/flows/generate-questions-flow";
import {
    saveQuestion as saveQuestionSynced,
    updateQuestionDifficulty as updateQuestionDifficultySynced,
    deleteBulkQuestions as deleteBulkQuestionsSynced,
    saveBulkQuestions as saveBulkQuestionsSynced,
    generateQuestionsWithAI as generateQuestionsWithAISynced,
    saveGeneratedQuestions as saveGeneratedQuestionsSynced,
} from "@/app/teacher/questions/actions";

export async function saveQuestion(questionToSave: Question) {
    return saveQuestionSynced(questionToSave);
}

export async function updateQuestionDifficulty(questionId: string, difficulty: Question['difficulty']) {
    return updateQuestionDifficultySynced(questionId, difficulty);
}

export async function deleteBulkQuestions(questionIds: string[], topicId?: string | null) {
    return deleteBulkQuestionsSynced(questionIds, topicId);
}

export async function saveBulkQuestions(
    input: unknown,
    context: { classId?: string; className?: string; courseId: string; unitId: string; topicId: string; topicName: string }
) {
    return saveBulkQuestionsSynced(input, context);
}

export async function generateQuestionsWithAI(input: GenerateQuestionsInput) {
    return generateQuestionsWithAISynced(input);
}

export async function saveGeneratedQuestions(
    input: unknown,
    context: { classId?: string; className?: string; courseId: string; unitId: string; topicId: string; topicName: string }
) {
    return saveGeneratedQuestionsSynced(input, context);
}
