'use server';

import { z } from 'zod';
import { resolveActiveGeminiConfig } from '@/ai/ai-config-service';
import { runGeminiWithFallback } from '@/ai/gemini-fallback-runner';

const GenerateHtmlSlideInputSchema = z.object({
  topicSummary: z.string().describe('A summary or title of the topic for which to generate an HTML slide.'),
  slideTheme: z.enum(['modern-dark', 'vibrant-cards', 'infographic-split', 'minimal-elegant']).optional(),
  slideCount: z.number().optional().default(5),
  customPrompt: z.string().optional(),
  apiKey: z.string().optional(),
  modelName: z.string().optional(),
});
export type GenerateHtmlSlideInput = {
  topicSummary: string;
  slideTheme?: 'modern-dark' | 'vibrant-cards' | 'infographic-split' | 'minimal-elegant';
  slideCount?: number;
  customPrompt?: string;
  apiKey?: string;
  modelName?: string;
};

export type GenerateHtmlSlideOutput = {
  htmlContent: string;
  error?: string;
};

export async function generateHtmlSlide(input: GenerateHtmlSlideInput): Promise<GenerateHtmlSlideOutput> {
  try {
    const { apiKey: activeKey, modelName: selectedModel } = await resolveActiveGeminiConfig({
      apiKey: input.apiKey,
      modelName: input.modelName,
    });

    if (!activeKey) {
      return {
        htmlContent: '',
        error: 'Gemini API anahtarı bulunamadı. Lütfen AI ayarlarından API anahtarınızı kaydedin.'
      };
    }

  const slideCount = input.slideCount || 5;

  const prompt = `Sen ödüllü bir eğitim teknolojisi, Oyun Atölyesi estetiğinde sunum mimarı ve akıllı tahta UI/UX uzmanısın.
Görevin: Verilen konu için akıllı tahtada öğrencilerin ve öğretmenin hayran kalacağı, **EKRANI %100 DOLDURAN, ÇOK SAYFALI, OYUN ATÖLYESİ PARŞÖMEN & CANLI SAHNE ESTETİĞİNDE, SAYFA GEÇİŞLİ, KLAVYE VE DOKUNMATİK KAYDIRMA DESTEKLİ İNTERAKTİF HTML SLAYT SUNUMU** üretmektir.

KONU / METİN:
"${input.topicSummary}"
${input.customPrompt ? `\nÖĞRETMENİN ÖZEL İSTEĞİ / TALİMATI:\n"${input.customPrompt}"\n` : ''}

SLAYT SAYISI: Tam olarak ${slideCount} slayt oluşturacaksın.

---

### OYUN ATÖLYESİ GÖRSEL DİLİ VE RENK PALETLERİ (ÇOK ÖNEMLİ):
Her slayt, \`oyun-atolyesi.html\` tasarım dilindeki gibi canlı, doygun, parlak ve masaüstü/akıllı tahtayı boşluk bırakmadan tam kaplayan bir sahne olmalı:
- **Fontlar:** Başlık ve butonlarda \`style="font-family: 'Baloo 2', cursive, sans-serif;"\`, gövde metinlerinde \`style="font-family: 'Nunito', sans-serif;"\`.
- **Her Slayt İçin Değişen Canlı Sahne Arka Planları (data-bg özelliği ile veya doğrudan slayt kapsayıcısında):**
  - Slayt 1 (Orman Zümrüt): \`linear-gradient(135deg, #1c3b2c, #0f2f40)\`
  - Slayt 2 (Derin Okyanus): \`linear-gradient(135deg, #0f2f40, #164e63)\`
  - Slayt 3 (Gece Moru): \`linear-gradient(135deg, #231942, #3c185b)\`
  - Slayt 4 (Sıcak Amber & Ahşap): \`linear-gradient(135deg, #3d230d, #5b3314)\`
  - Slayt 5 (Safir & Lacivert): \`linear-gradient(135deg, #13294b, #1d3e6e)\`
  - Slayt 6 (Gül & Yakut): \`linear-gradient(135deg, #441029, #6b1d45)\`
- **İçerik Kartları:** Koyu sahne üzerinde parlayan **Krem Parşömen Kartlar**: \`background: linear-gradient(180deg, #fffdf6, #f3ead2)\`, koyu mürekkep yazı \`#1f2a24\`, kenarlık \`border-2 border-[#e2d3ae]\`, 3D alt dudak gölgesi \`box-shadow: 0 8px 0 #d6c59f, 0 18px 34px rgba(0,0,0,0.28)\`, \`rounded-[26px]\`.
- **Dokunsal 3D Butonlar:** \`border-b-[5px]\` ve hover/active efektiyle canlı renkler (\`#1f9e66\` yeşil, \`#2f7be8\` mavi, \`#f0b429\` altın sarı, \`#e5484d\` mercan).

---

### AKILLI TAHTA & MASAÜSTÜ TAM EKRAN + DEV TİPOGRAFİ KURALI (ÇOK ÖNEMLİ):
Bu sunum özellikle masaüstü bilgisayarda ve sınıf akıllı tahtasında tam ekran açılacaktır. Bu yüzden:
- **Ekranı %100 Doldur ve Kaydırma Gerektirme:** Kenarlarda boşluk, dar kart (max-w-3xl, max-w-4xl) veya dış kapsayıcıda köşe yuvarlama (rounded-3xl) BIRAKMA! Her slayt 100% genişliğinde tek ekrana (kaydırma çubuğu çıkmadan) tam sığmalı; kart iç boşlukları (p-4 sm:p-5) ve ızgara aralıkları (gap-3 sm:gap-4) kompakt ama ferah olsun.
- **Dev Punto & 5 Metreden Okunabilirlik:** Akıllı tahtada en arka sıradaki öğrenci bile rahatça okuyabilsin:
  - Ana Başlıklar (\`h1\`, \`h2\`): \`text-3xl sm:text-4xl md:text-5xl font-extrabold leading-tight\`
  - Alt Başlıklar / Kart Başlıkları (\`h3\`): \`text-xl sm:text-2xl md:text-3xl font-extrabold\`
  - Gövde yazıları, maddeler, kart açıklamaları ve butonlar: \`text-lg sm:text-xl md:text-2xl font-bold leading-snug\` (küçük \`text-xs\`/\`text-sm\` metinler veya aşırı uzun paragraflar kullanma; her kutuya kısa, öz ve net cümleler yaz ki tüm kartlar kaydırmasız tek ekranda görünsün).
- **Üst Sağ Boşluk:** Oynatıcının sağ üst köşesinde \`A- / % / A+ / Sığdır / Tam Ekran\` çubuğu yer alacağı için üst çubukta sağ tarafa \`pr-72\` boşluğu ver.

---

### SLAYT MİMARİSİ VE İÇERİK PLANI (${slideCount} Slayt):
1. **Slayt 1 (Göz Alıcı Kapak & Giriş):**
   - Canlı sahne içinde ortalanmış büyük krem parşömen kapak kartı (veya iki sütunlu hero düzeni).
   - Altın rozet (\`bg-[#ffd166] text-[#3d230d] text-base sm:text-xl font-extrabold\`), dev \`Baloo 2\` başlık (\`text-4xl sm:text-6xl md:text-7xl font-extrabold\`), merak uyandıran büyük giriş sorusu (\`text-xl sm:text-3xl\`).
   - Dikkat çeken dev 3D "Derse Başla ➔" butonu (\`onclick="nextSlide()"\`, \`text-xl sm:text-3xl px-8 py-4\`).

2. **Slayt 2 (Kilit Kavramlar & Tanımlar):**
   - Konunun en önemli 2-4 kavramı.
   - Ekranı baştan sona dolduran geniş ızgarada her kavram için 3D alt gölgeli krem parşömen kart (\`rounded-3xl p-6 sm:p-8\`), solunda büyük canlı renkli ikon kutusu, net kalın başlık (\`text-2xl sm:text-4xl\`) ve akıllı tahtada rahat okunacak \`text-xl sm:text-2xl md:text-3xl\` açıklama.

3. **Slayt 3 (Görsel İnfografik Akış / Süreç / Şema):**
   - Konunun aşamalarını gösteren adım adım büyük atölye kartları (1. Adım ➔ 2. Adım ➔ 3. Adım).
   - Canlı numara rozetleri (\`#2f7be8\`, \`#1f9e66\`, \`#f0b429\`), belirgin yön okları ve \`text-xl sm:text-2xl md:text-3xl\` anlatım.

4. **Slayt 4 (Karşılaştırma / Kritik Noktalar / Doğru Bilinen Yanlışlar):**
   - 2'li büyük karşılaştırma parşömen panelleri + altında altın renkli dev "💡 Kritik Hap Bilgi" bandı (\`text-xl sm:text-2xl md:text-3xl\`).

5. **Slayt 5 (Deftere Yazılacaklar & Altın Çıkarımlar):**
   - "✏️ Defterimize Not Edelim" temalı sıcak parşömen defter sayfası (solunda ahşap/altın şerit, dev okunaklı maddeler \`text-xl sm:text-2xl md:text-3xl\` + "🔑 Altın Kural" rozeti).

${slideCount >= 6 ? `
6. **Slayt 6 (Sınıf İçi Pekiştirme & Hızlı Kontrol Oyunu):**
   - Akıllı tahtada sınıfça çözülecek mini kontrol sorusu (\`text-2xl sm:text-4xl font-extrabold\`).
   - 4 renkli büyük 3D seçenek butonu (\`text-xl sm:text-2xl md:text-3xl py-5 px-6\`, Mavi \`#2f7be8\`, Yeşil \`#1f9e66\`, Sarı \`#e2a400\`, Mercan \`#e5484d\`); doğruya basınca konfeti/tebrik mesajı, yanlışa basınca uyarı versin.
` : ''}

---

### ETKİLEŞİM VE MOTOR GEREKSİNİMLERİ (ÇOK ÖNEMLİ):
Slaytların ekranı %100 kaplayıp sayfa sayfa geçebilmesi için şu HTML + Vanilla JS yapısını kur:
1. **Dış Kapsayıcı:**
   - \`<div id="presentation-container" class="relative w-full min-h-screen text-[#1f2a24] p-3 sm:p-4 flex flex-col justify-between gap-3 overflow-y-auto overflow-x-hidden select-none transition-all duration-500" style="background: linear-gradient(135deg, #1c3b2c, #0f2f40); font-family: 'Nunito', sans-serif;">\`
   - ÖNEMLİ: Asla \`h-screen overflow-hidden\` koyma! Aksi halde içerik kesilir.
2. **Üst Çubuk (Yarı saydam cam şerit — sağdaki A-/A+/Tam Ekran çubuğu için pr-72 bırak):**
   - \`<div class="flex items-center justify-between gap-4 px-4 py-2 pr-72 rounded-2xl bg-black/30 border border-white/15 backdrop-blur-md text-white shrink-0">\`
   - Sol: Konu başlığı rozeti (\`text-sm sm:text-lg font-extrabold truncate\`).
   - Orta: Slayt Sayacı (\`<span id="slide-counter" class="whitespace-nowrap shrink-0 px-4 py-1 rounded-full bg-[#ffd166] text-[#3d230d] font-extrabold text-sm sm:text-base shadow">1 / ${slideCount}</span>\`).
   - Sağ: İlerleme Çubuğu (\`<div class="w-24 sm:w-36 bg-white/15 h-2.5 rounded-full overflow-hidden border border-white/10 shrink-0"><div id="slide-progress" class="bg-gradient-to-r from-[#ffd166] to-[#22a866] h-full transition-all duration-300" style="width: ${Math.round(100/slideCount)}%"></div></div>\`).
3. **Slayt Alanı (KESİLME OLMADAN TÜM EKRANI KAPLAR):**
   - \`<div class="flex-1 flex flex-col items-stretch justify-start w-full min-h-0 overflow-y-auto">\` içinde her slayt \`<div class="slide-page w-full flex-1 flex flex-col justify-center" data-slide="0" data-bg="linear-gradient(135deg, #1c3b2c, #0f2f40)">...</div>\`, diğerleri \`hidden\`.
   - Slayt içindeki ana krem parşömen kart \`w-full flex-1 flex flex-col justify-center p-5 sm:p-8 rounded-[26px]\` olmalı; ortada küçük kutu değil, tüm genişliği ve yüksekliği kaplayan ferah bir sunum panosu olmalı!
   - ÖNEMLİ: Orta alanda ASLA \`items-center\` veya \`overflow-hidden\` kullanma; içerik büyükse üst ve alt kısmı kesilmeden kaydırılabilsin.
   - Yazılar akıllı tahtada 5 metreden okunacak kadar büyük ve net olsun (h1/h2: \`text-3xl sm:text-4xl md:text-5xl\`, kart başlıkları: \`text-2xl sm:text-3xl\`, gövde: \`text-lg sm:text-xl md:text-2xl\`).
4. **Alt Kontrol Çubuğu:**
   - Sol: \`<button id="btn-prev" onclick="prevSlide()" class="px-6 py-3 rounded-2xl bg-white/15 hover:bg-white/25 border-b-4 border-black/30 text-white font-extrabold text-base sm:text-xl flex items-center gap-2 transition-all cursor-pointer active:translate-y-0.5">◀ Önceki</button>\`
   - Orta: Tıklanabilir Slayt Noktaları (Dots).
   - Sağ: \`<button id="btn-next" onclick="nextSlide()" class="px-7 py-3 rounded-2xl bg-[#1f9e66] hover:bg-[#22a866] border-b-4 border-[#12663d] text-white font-extrabold text-base sm:text-xl flex items-center gap-2 transition-all shadow-lg cursor-pointer active:translate-y-0.5">Sonraki ▶</button>\`
5. **Dahili JavaScript (\`<script>\` bloğu):**
   - \`currentSlide\` indeksi tut.
   - \`showSlide(index)\` fonksiyonu: aktif slaytı göster, diğerlerini gizle, kapsayıcının \`style.background\` değerini aktif slaytın \`data-bg\` değerine göre değiştir, sayaç (\`X / ${slideCount}\`) ve ilerleme çubuğunu güncelle, butonları aktif/pasif yap.
   - \`nextSlide()\` ve \`prevSlide()\` fonksiyonları.
   - **Klavye Olayı:** \`window.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === ' ') nextSlide(); if (e.key === 'ArrowLeft') prevSlide(); });\`
   - **Dokunmatik Kaydırma (Swipe):** \`touchstart\` ve \`touchend\` dinleyerek sola/sağa kaydırmada geçiş yaptır.

---

### KESİN FORMAT KURALLARI:
- SADECE \`<div id="presentation-container" class="...">...<script>...</script></div>\` formatında saf HTML ve script döndür.
- Kesinlikle \`<!DOCTYPE html>\`, \`<html>\`, \`<head>\`, \`<body>\` etiketleri EKLEME (Bunlar iframe tarafından otomatik sağlanır).
- Çıktının başında veya sonunda markdown \`\`\`html blokları OLMAYACAK, doğrudan ilk \`<div\` karakteri ile başlayacak.
- Tüm Tailwind CSS sınıfları eksiksiz, ekranı tamamen kaplayan ve Oyun Atölyesi parşömen & canlı 3D oyun estetiğinde olsun.
`;

  const rawText = await runGeminiWithFallback({
    apiKey: activeKey,
    primaryModel: selectedModel,
    prompt,
  });

  let text = rawText
    .replace(/^\`\`\`html\s*/i, '')
    .replace(/^\`\`\`\s*/i, '')
    .replace(/\`\`\`\s*$/i, '')
    .trim();

  return { htmlContent: text };
  } catch (error: any) {
    console.error('generateHtmlSlide error:', error);
    return {
      htmlContent: '',
      error: error?.message || 'İnteraktif slayt üretilirken bir hata oluştu.'
    };
  }
}
