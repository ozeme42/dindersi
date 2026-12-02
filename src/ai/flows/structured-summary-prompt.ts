import type { StructuredSummaryV2 } from '@/lib/structured-summary';

export function buildStructuredSummaryPrompt(params: {
  title: string;
  type: 'unit' | 'topic';
  sourceText?: string;
  grade?: string;
  courseTitle?: string;
  unitTitle?: string;
  topicTitles?: string[];
}): string {
  const { title, type, sourceText, grade, courseTitle, unitTitle, topicTitles } = params;
  const isUnit = type === 'unit';
  const displayGrade = grade ? `${grade}. Sınıf` : 'Ortaokul';
  const displayCourse = courseTitle || 'Din Kültürü ve Ahlak Bilgisi';
  const displayTitle = isUnit ? unitTitle || title : title;

  return `Sen uzman bir MEB Din Kültürü pedagojik içerik yazarı ve eğitim tasarımcısısın.
Görevin, aşağıdaki ders konusunu / ünitesini hem mobil/ekran okumasına hem de temiz A4 baskısına tam uyumlu, ZENGİN, KAPSAMLI ve %100 DİL BİLGİSİ BAKIMINDAN TAMAMLANMIŞ bir yapılandırılmış JSON özete dönüştürmektir.

HEDEF BAŞLIK: ${displayTitle} (${isUnit ? 'Ünite Özeti' : 'Konu Özeti'})
SINIF: ${displayGrade}
DERS: ${displayCourse}
${unitTitle && !isUnit ? `ÜNİTE: ${unitTitle}\n` : ''}${isUnit && topicTitles && topicTitles.length > 0 ? `ÜNİTEDEKİ KONULAR:\n${topicTitles.map((t, idx) => `${idx + 1}. ${t}`).join('\n')}\n` : ''}
DERS KİTABI KAYNAK METNİ:
"""
${sourceText || `${displayGrade} ${displayCourse} müfredatındaki "${displayTitle}" kazanımlarını ve kilit kavramlarını temel al.`}
"""

KRİTİK KURALLAR:
1. HİÇBİR BİLGİYİ VE ALT BAŞLIĞI ATLAMA! Kaynak metindeki bütün konu başlıklarını, ayet/hadis örneklerini, şahıs/yer adlarını ve kavramları eksiksiz ele al.
2. CÜMLELERİN TAMAMI BİTMİŞ OLMALIDIR: Asla "..." ile yarım bırakma. Her madde tam cümle olmalı ve nokta (.) ile bitmelidir.
3. KAVRAMLAR ("concepts"): Kaynak metindeki TÜM anahtar kavramları, terimleri, şahısları, mekanları ve tanımları çıkar (konunun yoğunluğuna göre 8 ila 25+ kavram). Her kavram için kısa ` + '`highlightKeyword`' + ` ver.
4. BÖLÜMLER ("sections"): Konunun her ana başlığı için ayrı section aç. Her section altında en az 4-10 madde ("items") yaz; her maddede bold başlık ("label"), detaylı açıklama ("text") ve varsa 1-3 önemli anahtar kelime ("highlightWords") yer alsın.
5. KARŞILAŞTIRMA TABLOSU ("comparisonTable"): Konuda kıyaslanacak kavramlar, kitaplar, ibadetler, dönemler veya olaylar varsa 2-4 sütunlu net bir özet tablo ekle; yoksa null bırak.
6. KRİTİK NOKTALAR ("criticalPoints"): Öğrencilerin en sık karıştırdığı 4-6 ince noktayı açıkla.
7. DEFTER NOTLARI ("notebookNotes"): Öğrencinin defterine yazabileceği ve "Notlar" sekmesinde görünecek net maddeleri mantıklı alt başlıklara ("groupTitle") göre grupla.
8. KESİNLİKLE YASAK İFADELER: Metnin hiçbir yerinde "sınav", "sınavda çıkar", "sınav tüyosu", "sınav tuzağı" gibi ifadeler KULLANMA! Bunların yerine "Önemli Bilgi", "Kritik Nokta", "Dikkat Edelim", "Temel İlke" ifadelerini kullan.

ÇIKTI FORMATI (SADECE GEÇERLİ SAF JSON DÖNDÜR, MARKDOWN BACKTİCK EKLEME):
{
  "schema": "dindersi-structured-summary-v2",
  "version": 2,
  "type": "${type}",
  "header": {
    "grade": "${displayGrade}",
    "courseTitle": "${displayCourse}",
    ${unitTitle ? `"unitTitle": ${JSON.stringify(unitTitle)},` : ''}
    "title": ${JSON.stringify(displayTitle)},
    "subtitle": "Kapsamlı Konu Özeti, Temel Kavramlar ve Defter Notları",
    "mottoOrQuote": {
      "label": "Altın Kural",
      "text": "Konunun özünü özetleyen anlamlı kısa cümle, ayet meali veya hadis.",
      "source": "İlgili kaynak (varsa)"
    }
  },
  "concepts": [
    {
      "term": "Kavram Adı",
      "definition": "Net, öğrenci dostu tam tanım cümlesi.",
      "highlightKeyword": "anahtar kelime",
      "color": "amber"
    }
  ],
  "sections": [
    {
      "title": "1. Ana Başlık",
      "subtitle": "Kısa alt açıklama",
      "themeColor": "sky",
      "items": [
        {
          "label": "Alt Madde Başlığı",
          "text": "Açıklayıcı, eksiksiz ve tam cümlelerden oluşan özet bilgi.",
          "highlightWords": ["vurgulu kelime"]
        }
      ]
    }
  ],
  "comparisonTable": {
    "title": "Karşılaştırma Tablosu (veya gerekmiyorsa null)",
    "headers": ["Sütun 1", "Sütun 2"],
    "rows": [["Değer 1", "Açıklama 1"]]
  },
  "criticalPoints": [
    {
      "title": "Karıştırılan Nokta",
      "description": "Öğrencilerin dikkat etmesi gereken net ayrım."
    }
  ],
  "notebookNotes": [
    {
      "groupTitle": "Defter Alt Başlığı",
      "points": [
        "Deftere yazılacak kısa, net ve tam cümle.",
        "İkinci özet defter maddesi."
      ]
    }
  ],
  "footerQuote": "İlim rütbesi rütbelerin en yücesidir."
}`;
}

export function buildRefineStructuredSummaryPrompt(params: {
  currentSummary: StructuredSummaryV2;
  instruction: string;
  sourceText?: string;
}): string {
  const { currentSummary, instruction, sourceText } = params;

  return `Sen uzman bir MEB Din Kültürü editörüsün.
Öğretmen, aşağıdaki StructuredSummaryV2 JSON formatındaki ders özeti üzerinde değişiklik istiyor.

ÖĞRETMENİN TALİMATI:
"""
${instruction.trim()}
"""

MEVCUT ÖZET JSON VERİSİ:
${JSON.stringify(currentSummary, null, 2)}

${sourceText ? `REFERANS KAYNAK METİN:\n"""\n${sourceText.slice(0, 7000)}\n"""\n` : ''}
KURALLAR:
1. Öğretmenin isteğini eksiksiz uygula; dokunulması istenmeyen kaliteli bölümleri ve kavramları koru.
2. Tüm cümleler gramatik olarak tam olsun ve nokta (.) ile bitsin.
3. "sınav", "sınavda çıkar" gibi ifadeler kesinlikle kullanma.
4. "schema": "dindersi-structured-summary-v2" ve "version": 2 alanlarını koruyarak SADECE geçerli saf JSON döndür (markdown backtick ekleme).`;
}
