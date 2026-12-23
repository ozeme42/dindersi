'use server';

/**
 * @fileOverview An AI flow for generating comprehensive topic summary notes and extracting key concepts.
 */
import { z } from 'zod';
import { resolveActiveGeminiConfig } from '@/ai/ai-config-service';
import { runGeminiWithFallback } from '@/ai/gemini-fallback-runner';

const SummaryInputSchema = z.object({
  sourceText: z.string().min(20, "Özet oluşturmak için en az 20 karakterlik bir metin gereklidir."),
  apiKey: z.string().optional(),
  modelName: z.string().optional(),
});

const SummarySectionSchema = z.object({
  title: z.string().describe("Metindeki her bir ana veya alt konu başlığı"),
  summaryPoints: z.array(z.string()).describe("Bu başlığın altındaki önemli olaylar, bilgiler ve pedagojik özet cümleleri"),
  keyTerms: z.array(z.string()).describe("Bu başlıkta geçen önemli kavramlar, şahıslar, mekanlar ve terimler")
});

const ConceptDefinitionSchema = z.object({
  concept: z.string().describe("Kavram, terim, tarihi kişi, yer veya kurum adı"),
  definition: z.string().describe("Ortaokul öğrencisine uygun, sade, net ve öğretici tam tanım cümlesi")
});

const SummaryOutputSchema = z.object({
  sections: z.array(SummarySectionSchema).optional().describe("Metindeki konu başlıklarının ayrı ayrı detaylı özetleri"),
  notes: z.array(z.string()).describe("Öğrencilerin defterine yazabileceği, konu başlıklarına göre gruplandırılmış zengin ve detaylı özet notları."),
  conceptDefinitions: z.array(ConceptDefinitionSchema).describe("Metinde geçen TÜM anahtar kavramlar ve açıklamaları (hiçbir kavram atlanmamalı).")
});

export type YazilacaklarOutput = z.infer<typeof SummaryOutputSchema>;

export async function generateTopicSummary(input: z.infer<typeof SummaryInputSchema>): Promise<z.infer<typeof SummaryOutputSchema>> {
  const { apiKey: activeKey, modelName: selectedModel } = await resolveActiveGeminiConfig({
    apiKey: input.apiKey,
    modelName: input.modelName,
  });

  if (!activeKey) {
    throw new Error('Gemini API anahtarı bulunamadı. Lütfen AI ayarlarından Google AI Studio API anahtarınızı kaydedin.');
  }

  const prompt = `Sen uzman bir MEB Din Kültürü ve Ahlak Bilgisi öğretmeni, pedagog ve eğitim tasarımcısısın. Görevin, verilen ders/ünite metnini DETAYLI, EKSİKSİZ, PEDAGOJİK VE STANDARDA UYGUN şekilde özetlemektir.

KAYNAK METİN:
"""
${input.sourceText}
"""

KRİTİK TALİMATLAR (ÖZET STANDARDI v2026.1):
1. KAPSAM VE SADAKAT: Metindeki TÜM ana başlıkları ve alt başlıkları tek tek tespit et; hiçbirini atlama. Kaynakta olmayan bilgi, tarih, ayet/hadis numarası veya kaynak uydurma; emin olmadığın alıntıyı hiç kullanma.
2. DİL VE YAZIM:
   - Ortaokul öğrencisinin anlayacağı sade, akıcı ve öğretici Türkçe kullan; Türkçe karakterleri doğru yaz.
   - Her cümle tam ve noktalama işaretiyle (. ! ?) bitmiş olmalı; "..." ile yarım bırakma, cümleyi bağlaçla bitirme.
   - "sınav", "sınavda çıkar", "sınav tuzağı", "tüyo" gibi ifadeler kesinlikle yasaktır; yerine "Önemli Bilgi", "Kritik Nokta", "Dikkat Edelim" kullan.
   - Düz metin yaz; HTML veya Markdown işaretlemesi kullanma. Dolgu ve klişe cümlelerden kaçın.
3. EKSİKSİZ KAVRAM LİSTESİ ("conceptDefinitions"):
   - Metinde adı geçen tüm anahtar kavramları, dini terimleri, tarihi şahsiyetleri, mekanları, olayları ve kurumları çıkar (10-25 kavram).
   - Hiçbir kavramı atlamadan tanımla. Her tanım 1-2 tam cümle olsun ve noktayla bitsin; tanımda kavram adını tekrar etme.
4. BÖLÜM BAZLI YAPI ("sections"):
   - Metindeki her ana başlığı ayrı bir nesne olarak "sections" dizisine ekle ("title", "summaryPoints", "keyTerms").
   - Her bölümde 4-8 arası, tam cümlelerden oluşan, birbirini tekrar etmeyen detaylı madde olsun. Başlıkları "1. ...", "2. ..." şeklinde numaralandır.
5. DETAYLI VE ZENGİN DEFTER NOTLARI ("notes"):
   - En az 3 farklı başlık grubu ve toplamda en az 10 madde olacak şekilde notlar üret.
   - Her maddenin başına "📌 [Konu Başlığı]: " etiketi koy; maddeler tek başına okunduğunda anlaşılan tam ve noktalı cümleler olsun.
   - Metindeki tüm tarihi olayları, kıssaları, örnekleri, isimleri ve ilkeleri kapsa; kavram tanımlarını birebir tekrar etme.

Lütfen SADECE geçerli bir JSON nesnesi döndür (başında ve sonunda markdown \`\`\`json olmasın, açıklama ekleme):
{
  "sections": [
    {
      "title": "1. Konu Başlığı",
      "summaryPoints": [
        "Bu başlığa ait tam ve açıklayıcı cümle.",
        "Bu başlığa ait ikinci tam ve açıklayıcı cümle."
      ],
      "keyTerms": ["Kavram 1", "Kavram 2"]
    }
  ],
  "notes": [
    "📌 [1. Konu Başlığı]: Tek başına anlaşılan tam özet cümlesi.",
    "📌 [1. Konu Başlığı]: İkinci tam özet cümlesi."
  ],
  "conceptDefinitions": [
    { "concept": "Kavram Adı", "definition": "Kavramın ortaokul düzeyinde net, tam ve noktalı tanım cümlesi." }
  ]
}
`;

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
    let output: any;
    try {
      output = JSON.parse(cleaned);
    } catch {
      const firstBrace = cleaned.indexOf('{');
      const lastBrace = cleaned.lastIndexOf('}');
      if (firstBrace < 0 || lastBrace <= firstBrace) {
        throw new Error('JSON nesnesi bulunamadı.');
      }
      output = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    const clean = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim();
    const sections = Array.isArray(output.sections)
      ? output.sections
          .map((s: any) => ({
            title: clean(s?.title),
            summaryPoints: Array.isArray(s?.summaryPoints) ? s.summaryPoints.map(clean).filter(Boolean) : [],
            keyTerms: Array.isArray(s?.keyTerms) ? s.keyTerms.map(clean).filter(Boolean) : [],
          }))
          .filter((s: any) => s.title && s.summaryPoints.length > 0)
      : [];
    const notes = Array.isArray(output.notes) ? output.notes.map(clean).filter(Boolean) : [];
    const conceptDefinitions = Array.isArray(output.conceptDefinitions)
      ? output.conceptDefinitions
          .map((c: any) => ({ concept: clean(c?.concept), definition: clean(c?.definition) }))
          .filter((c: any) => c.concept && c.definition)
      : [];
    return {
      sections,
      notes,
      conceptDefinitions,
    };
  } catch (err: any) {
    console.error("JSON parse error in generateTopicSummary:", text);
    throw new Error("Yapay zeka özet yanıtı JSON formatında okunamadı: " + err.message);
  }
}
