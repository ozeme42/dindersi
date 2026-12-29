"use server";

/**
 * Beceri temelli (yeni nesil / LGS formatı) deneme soruları üretme akışı.
 * Her soru bir uyarıcı (metin, senaryo, tablo/grafik açıklaması) + soru kökü +
 * seçenekler + doğru cevap + çözümden oluşur.
 */

import { resolveActiveGeminiConfig } from '@/ai/ai-config-service';
import { runGeminiWithFallback } from '@/ai/gemini-fallback-runner';

export type GenerateSkillQuestionsInput = {
    className?: string;
    courseName?: string;
    skillArea?: string;
    stimulusType?: string;
    difficulty?: 'Kolay' | 'Orta' | 'Zor';
    count?: number;
    customPrompt?: string;
};

export type GeneratedSkillQuestion = {
    text: string;
    type: 'Çoktan Seçmeli';
    difficulty: 'Kolay' | 'Orta' | 'Zor';
    options: string[];
    correctAnswer: string;
    explanation: string;
    skillArea: string;
    stimulusType: string;
    stimulusTitle: string;
    stimulusText: string;
    stimulusImageUrl: string;
    isSkillBased: true;
};

function normalizeDifficulty(value: unknown, fallback: 'Kolay' | 'Orta' | 'Zor'): 'Kolay' | 'Orta' | 'Zor' {
    return value === 'Kolay' || value === 'Orta' || value === 'Zor' ? value : fallback;
}

export async function generateSkillQuestions(input: GenerateSkillQuestionsInput): Promise<GeneratedSkillQuestion[]> {
    const { apiKey: activeKey, modelName: selectedModel } = await resolveActiveGeminiConfig();

    if (!activeKey) {
        throw new Error('Gemini API anahtarı bulunamadı. Lütfen AI ayarlarından Google AI Studio API anahtarınızı kaydedin.');
    }

    const count = Math.min(10, Math.max(1, Math.floor(Number(input.count) || 3)));
    const difficulty = normalizeDifficulty(input.difficulty, 'Orta');
    const className = (input.className || 'Ortaokul').trim();
    const courseName = (input.courseName || 'Din Kültürü ve Ahlak Bilgisi').trim();
    const skillArea = (input.skillArea || 'Okuma-Anlama').trim();
    const stimulusType = (input.stimulusType || 'Metin').trim();

    const prompt = `Sen Milli Eğitim Bakanlığı ölçme değerlendirme uzmanı ve deneyimli bir ${courseName} öğretmenisin.
${className} düzeyinde, LGS ve yeni nesil sınav anlayışına uygun BECERİ TEMELLİ (yeni nesil) çoktan seçmeli sorular üreteceksin.
Tüm içerikler %100 Türkçe olmalıdır.

Sınıf: ${className}
Ders: ${courseName}
Beceri Alanı: ${skillArea}
İstenen Uyarıcı Türü: ${stimulusType}
Zorluk: ${difficulty}
Soru Sayısı: ${count}
${input.customPrompt?.trim() ? `\nÖğretmenin özel talebi / konu odağı:\n${input.customPrompt.trim()}\n` : ''}

KRİTİK KURALLAR:
1. Her soru MUTLAKA bir uyarıcı (stimulusText) içermelidir: öğrencinin okuyup yorumlayacağı özgün bir metin, paragraf, senaryo, olay, tablo/grafik açıklaması veya metin-görsel kurgusu yaz. Uyarıcı özgün, anlaşılır ve yaş grubuna uygun olmalıdır.
2. Soru kökü (text) uyarıcıya dayalı bir çıkarım, yorumlama, muhakeme veya problem çözme becerisini ölçmelidir. "Metne göre...", "Verilen senaryoya göre..." gibi ifadeler kullanılabilir.
3. Her soru için 4 seçenek (options) olmalı ve yalnızca bir doğru cevap bulunmalıdır. correctAnswer, options dizisindeki bir değerle BİREBİR AYNI olmalıdır.
4. explanation alanında doğru cevabın neden doğru olduğunu açıklayan kısa ve öğretici bir çözüm yaz.
5. stimulusText kısa bir bilgi sorusu değil, öğrencinin yorumlayacağı gerçek bir bağlam olmalıdır.
6. SADECE geçerli bir JSON nesnesi döndür. Başka açıklama veya markdown kullanma.

Dönüş biçimi:
{
  "questions": [
    {
      "stimulusTitle": "Kısa başlık",
      "stimulusText": "Öğrencinin okuyacağı uyarıcı metin / senaryo / tablo açıklaması...",
      "text": "Uyarıcıya dayalı soru kökü?",
      "options": ["A seçeneği", "B seçeneği", "C seçeneği", "D seçeneği"],
      "correctAnswer": "A seçeneği",
      "explanation": "Çözüm açıklaması...",
      "skillArea": "${skillArea}",
      "stimulusType": "${stimulusType}",
      "difficulty": "${difficulty}"
    }
  ]
}`;

    const text = await runGeminiWithFallback({
        apiKey: activeKey,
        primaryModel: selectedModel,
        prompt,
        generationConfig: {
            responseMimeType: 'application/json',
        },
    });

    try {
        const cleaned = text.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();
        const parsed = JSON.parse(cleaned) as { questions?: any[] } | any[];
        const rawQuestions = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.questions) ? parsed.questions : [];

        const questions: GeneratedSkillQuestion[] = rawQuestions
            .map((raw: any) => {
                const options: string[] = Array.isArray(raw?.options)
                    ? raw.options.map((opt: any) => String(opt ?? '').trim()).filter(Boolean)
                    : [];
                const rawCorrectAnswer = String(raw?.correctAnswer || '').trim();
                const stimulusText = String(raw?.stimulusText ?? raw?.passage ?? raw?.stimulus ?? '').trim();
                const stem = String(raw?.text ?? raw?.question ?? '').trim();
                if (!stimulusText || !stem || options.length < 2 || !rawCorrectAnswer) return null;
                const matchedAnswer = options.find(opt => opt === rawCorrectAnswer)
                    || options.find(opt => opt.toLocaleLowerCase('tr') === rawCorrectAnswer.toLocaleLowerCase('tr'));
                if (!matchedAnswer) return null;
                return {
                    text: stem,
                    type: 'Çoktan Seçmeli' as const,
                    difficulty: normalizeDifficulty(raw?.difficulty, difficulty),
                    options,
                    correctAnswer: matchedAnswer,
                    explanation: String(raw?.explanation || '').trim(),
                    skillArea: String(raw?.skillArea || skillArea).trim() || skillArea,
                    stimulusType: String(raw?.stimulusType || stimulusType).trim() || stimulusType,
                    stimulusTitle: String(raw?.stimulusTitle || '').trim(),
                    stimulusText,
                    stimulusImageUrl: String(raw?.stimulusImageUrl || '').trim(),
                    isSkillBased: true as const,
                };
            })
            .filter((q: GeneratedSkillQuestion | null): q is GeneratedSkillQuestion => Boolean(q));

        if (questions.length === 0) {
            throw new Error('Yapay zeka geçerli bir beceri temelli soru üretemedi. Lütfen tekrar deneyin.');
        }

        return questions;
    } catch (err: any) {
        console.error('JSON parsing error in generateSkillQuestions:', text);
        throw new Error('Yapay zeka soru yanıtı JSON formatında okunamadı: ' + (err?.message || 'bilinmeyen hata'));
    }
}
