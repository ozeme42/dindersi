import type { StructuredSummaryV2 } from '@/lib/structured-summary';
import {
  formatSummaryStandardIssues,
  STRUCTURED_SUMMARY_STANDARD_VERSION,
  SUMMARY_STANDARD_PROFILES,
  type SummaryStandardIssue,
} from '@/lib/structured-summary-standard';

export function buildSummaryStandardRules(type: 'topic' | 'unit'): string {
  const profile = SUMMARY_STANDARD_PROFILES[type];
  const isUnit = type === 'unit';
  return `ÖZET STANDARDI v${STRUCTURED_SUMMARY_STANDARD_VERSION} — ZORUNLU KURALLAR:
1. KAPSAM VE SADAKAT:
   - Kaynak metindeki TÜM ana başlıkları, alt başlıkları, ayet/hadis örneklerini, tarihleri, şahıs/yer/kurum adlarını ve kavramları eksiksiz kapsa; hiçbir başlığı atlama.
   - Kaynakta olmayan bilgi, tarih, ayet/hadis numarası veya kaynak uydurma. Kaynağından emin olmadığın alıntıyı hiç kullanma; emin değilsen genel ve doğru bir ifadeyle yetin.
   - Tekrar etme: bir bilgiyi hem kavram tanımında hem bölüm maddesinde aynı cümlelerle yazma. Kavramlar terimi tanımlar; bölüm maddeleri konuyu açıklar, örnekler ve ayrıntılar verir.
   - ${isUnit ? 'Bu bir ÜNİTE ÖZETİDİR: Ünitedeki tüm konuları bütünleşik biçimde sentezle, her konuyu ayrı bir ana bölüm olarak ele al ve ortak kavramları birleştir.' : 'Bu bir KONU ÖZETİDİR: Kaynak metnin ana başlık yapısını bölümlere dönüştür ve konuyu derinlemesine, örneklerle anlat.'}
2. DİL, YAZIM VE PEDAGOJİ:
   - Ortaokul öğrencisinin rahatça anlayacağı sade, akıcı, öğretici ve resmi Türkçe kullan. Devrik veya eksik cümle yazma.
   - Tüm açıklama cümleleri tam olmalı ve nokta (.), soru işareti (?) veya ünlem (!) ile bitmelidir. "..." ile yarım bırakma, cümleyi bağlaçla (ve, veya, için, ancak) bitirme.
   - Türkçe karakterleri doğru kullan (ç, ğ, ı, İ, ö, ş, ü). Yaygın hatalardan kaçın: "İndirilüş" değil "İndiriliş", "Ayetelkkürsi" değil "Ayetelkürsi".
   - Metin içinde HTML (<mark>, <b>, <br>) veya Markdown (**kalın**, ### başlık) KULLANMA; düz metin yaz. Vurgulama yalnızca highlightKeyword / highlightWords alanlarıyla yapılır.
   - Şu ifadeler KESİNLİKLE YASAK: "sınav", "sınavda çıkar", "sınav tuzağı", "sınav tüyosu", "tüyo". Yerine "Önemli Bilgi", "Kritik Nokta", "Dikkat Edelim", "Temel İlke" kullan.
   - Dolgu ve klişe cümlelerden kaçın ("Bu konuda...", "Oldukça önemlidir", "Unutulmamalıdır ki" gibi).
   - Her alan şablondan kalan yer tutucu ifadeler (Kavram Adı, Alt Madde Başlığı, Örnek vb.) içermemeli.
3. SAYISAL VE YAPISAL STANDART:
   - concepts: ${profile.minConcepts}-${profile.maxConcepts} kavram. Her tanım 1-2 tam cümle (12-35 kelime) olmalı. highlightKeyword, tanımın içinde BİREBİR geçen 1-4 kelimelik ifade olmalı. Renkler sırayla: amber, emerald, sky, rose, violet, orange.
   - sections: ${profile.minSections}-${profile.maxSections} ana bölüm. Başlıklar "1. ...", "2. ..." şeklinde numaralı olmalı. Her bölümün kısa ve konuya özgü bir subtitle'ı olmalı. Her bölümde ${profile.minItemsPerSection}-${profile.maxItemsPerSection} madde bulunmalı; her maddede 2-6 kelimelik kısa label, 2-3 tam cümleden oluşan açıklayıcı text (25-55 kelime) ve 1-4 highlightWords (text içinde birebir geçen kelimeler) yer almalı. themeColor sırayla: sky, rose, violet, amber, emerald, indigo.
   - comparisonTable: Konuda kıyaslanacak kavram, dönem, kitap, ibadet, mekân veya olay varsa ${profile.minTableColumns}-${profile.maxTableColumns} sütunlu ve ${profile.minTableRows}-${profile.maxTableRows} satırlı bir tablo ekle. İlk sütun karşılaştırma ölçütüdür (kısa ölçüt adı olabilir); diğer sütunlar karşılaştırılan unsurlardır ve her hücreleri en az 2 kelimelik anlamlı, tam ve noktalı ifade/cümle olmalı. Uygun değilse null bırak.
   - criticalPoints: ${profile.minCriticalPoints}-${profile.maxCriticalPoints} kritik nokta. Her biri 2-5 kelimelik başlık ve 1-2 tam cümlelik açıklama olmalı; öğrencilerin en sık karıştırdığı ayrımları netleştirmeli.
   - notebookNotes: ${profile.minNotebookGroups}-${profile.maxNotebookGroups} grup, her grupta ${profile.minPointsPerGroup}-${profile.maxPointsPerGroup} madde ve toplamda en az ${profile.minNotebookPointsTotal} madde olmalı. Maddeler tek başına okunduğunda anlaşılan, tam ve noktalı cümleler olmalı; ders notu defterine yazılabilecek netlikte olmalı.
   - header.mottoOrQuote: Konunun özünü yansıtan, kaynağı belirtilmiş (sure/ayet veya hadis kaynağı) veciz bir ayet meali, hadis veya söz olmalı. Kaynağından emin değilsen uydurma; kaynağı yaz.
   - header.subtitle: Konuya özgü, kısa ve açıklayıcı bir alt başlık yaz; genel şablon cümlesi ("Kapsamlı Konu Özeti, Temel Kavramlar ve Defter Notları") kullanma.
   - footerQuote: Konunun mesajını özetleyen özgün, kısa ve öğretici bir kapanış cümlesi yaz.
   - Toplam özet en az ${profile.minWordCount} kelime olacak kadar zengin olmalı.
4. KALİTE ÖRNEĞİ:
   - İYİ kavram: { "term": "Vahiy", "definition": "Yüce Allah'ın seçtiği peygamberlere, insanların doğru yolu bulması için ilettiği ilahi mesajdır.", "highlightKeyword": "ilahi mesaj", "color": "amber" }
   - İYİ madde: { "label": "Vahyin Amacı", "text": "Vahiy, insanlara Allah'ın emir ve yasaklarını bildirir ve onları doğru yola ulaştırır. Böylece insanlar dünya ve ahiret hayatında sorumluluklarını öğrenir.", "highlightWords": ["doğru yol", "sorumluluklarını"] }
   - KÖTÜ örnek: "Vahiy: Allah'ın mesajı..." (yarım cümle), "Bu konu çok önemlidir." (dolgu), "Sınavda bu konudan soru çıkar." (yasaklı ifade), "Vahiy ..." (eksik).
`;
}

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
  const profile = SUMMARY_STANDARD_PROFILES[type];
  const displayGrade = grade ? `${grade}. Sınıf` : 'Ortaokul';
  const displayCourse = courseTitle || 'Din Kültürü ve Ahlak Bilgisi';
  const displayTitle = isUnit ? unitTitle || title : title;
  const source = (sourceText || '').trim();

  return `Sen uzman bir MEB Din Kültürü ve Ahlak Bilgisi öğretmeni, pedagog ve eğitim tasarımcısısın.
Görevin, aşağıdaki ders konusunu / ünitesini hem mobil/ekran okumasına hem de temiz A4 baskısına tam uyumlu, ZENGİN, KAPSAMLI, PEDAGOJİK ve %100 DİL BİLGİSİ BAKIMINDAN TAMAMLANMIŞ bir yapılandırılmış JSON özetine dönüştürmektir.

HEDEF BAŞLIK: ${displayTitle} (${profile.label})
SINIF: ${displayGrade}
DERS: ${displayCourse}
${unitTitle && !isUnit ? `ÜNİTE: ${unitTitle}\n` : ''}${isUnit && topicTitles && topicTitles.length > 0 ? `ÜNİTEDEKİ KONULAR:\n${topicTitles.map((t, idx) => `${idx + 1}. ${t}`).join('\n')}\n` : ''}
DERS KİTABI KAYNAK METNİ:
"""
${source || `${displayGrade} ${displayCourse} müfredatındaki "${displayTitle}" kazanımlarını ve kilit kavramlarını temel al.`}
"""

${buildSummaryStandardRules(type)}

ÇIKTI FORMATI (SADECE GEÇERLİ SAF JSON DÖNDÜR, MARKDOWN BACKTICK, AÇIKLAMA VEYA EK METİN EKLEME):
{
  "schema": "dindersi-structured-summary-v2",
  "version": 2,
  "standardVersion": "${STRUCTURED_SUMMARY_STANDARD_VERSION}",
  "type": "${type}",
  "header": {
    "grade": "${displayGrade}",
    "courseTitle": "${displayCourse}",
    ${unitTitle ? `"unitTitle": ${JSON.stringify(unitTitle)},` : ''}
    "title": ${JSON.stringify(displayTitle)},
    "subtitle": "Konuya özgü kısa açıklayıcı alt başlık.",
    "mottoOrQuote": {
      "label": "Altın Kural",
      "text": "Konunun özünü özetleyen anlamlı kısa cümle, ayet meali veya hadis.",
      "source": "İlgili kaynak (sure/ayet veya hadis kaynağı)."
    }
  },
  "concepts": [
    {
      "term": "Kavram Adı",
      "definition": "Net, öğrenci dostu, tam ve noktalı tanım cümlesi.",
      "highlightKeyword": "tanımda birebir geçen anahtar ifade",
      "color": "amber"
    }
  ],
  "sections": [
    {
      "title": "1. Ana Başlık",
      "subtitle": "Bölümü özetleyen kısa alt açıklama.",
      "themeColor": "sky",
      "items": [
        {
          "label": "Alt Madde Başlığı",
          "text": "Açıklayıcı, eksiksiz ve tam cümlelerden oluşan özet bilgi. İkinci tam cümle ayrıntıyı veya örneği verir.",
          "highlightWords": ["metinde birebir geçen", "vurgulu kelime"]
        }
      ]
    }
  ],
  "comparisonTable": {
    "title": "Karşılaştırma Tablosu (uygun değilse null)",
    "headers": ["Ölçüt", "Birinci Unsur", "İkinci Unsur"],
    "rows": [["Ölçüt adı", "Birinci unsurun anlamlı açıklaması.", "İkinci unsurun anlamlı açıklaması."]]
  },
  "criticalPoints": [
    {
      "title": "Karıştırılan Nokta",
      "description": "Öğrencilerin dikkat etmesi gereken net ayrımı açıklayan tam cümle."
    }
  ],
  "notebookNotes": [
    {
      "groupTitle": "Defter Alt Başlığı",
      "points": [
        "Deftere yazılacak, tek başına anlaşılan kısa, net ve tam cümle.",
        "İkinci özet defter maddesi."
      ]
    }
  ],
  "footerQuote": "Konunun mesajını özetleyen özgün, kısa ve öğretici kapanış cümlesi."
}

SON KONTROL (JSON'u döndürmeden önce zihninden doğrula):
- ${profile.minConcepts}-${profile.maxConcepts} kavram var mı? ${profile.minSections}-${profile.maxSections} bölüm ve her bölümde en az ${profile.minItemsPerSection} madde var mı?
- ${profile.minCriticalPoints}-${profile.maxCriticalPoints} kritik nokta, ${profile.minNotebookGroups}-${profile.maxNotebookGroups} not grubu ve toplamda en az ${profile.minNotebookPointsTotal} defter notu maddesi var mı?
- Bütün cümleler tam ve noktalı mı? Yasaklı ifade, "...", HTML/Markdown veya yer tutucu var mı?
- Tüm highlightKeyword ve highlightWords ifadeleri ilgili metinde birebir geçiyor mu?`;
}

export function buildRepairStructuredSummaryPrompt(params: {
  summary: StructuredSummaryV2;
  issues: SummaryStandardIssue[];
  type: 'topic' | 'unit';
  grade?: string;
  courseTitle?: string;
  sourceText?: string;
  instruction?: string;
}): string {
  const { summary, issues, type, grade, courseTitle, sourceText, instruction } = params;
  const profile = SUMMARY_STANDARD_PROFILES[type];
  const displayGrade = grade ? `${grade}. Sınıf` : 'Ortaokul';
  const displayCourse = courseTitle || 'Din Kültürü ve Ahlak Bilgisi';

  return `Sen uzman bir MEB Din Kültürü ve Ahlak Bilgisi editörü ve kalite denetçisisin.
Aşağıdaki StructuredSummaryV2 JSON özeti, DinDersi Atölyesi Özet Standardı v${STRUCTURED_SUMMARY_STANDARD_VERSION} denetiminden geçti ve bazı eksikler/uyarılar tespit edildi.
Görevin, mevcut kaliteli içeriği KORUYARAK ve HİÇBİR BÖLÜMÜ/KAVRAMI SİLMEDEN tespit edilen sorunları düzeltmek ve özeti standarda tam uyumlu hale getirmektir.

HEDEF: ${summary.header.title} (${profile.label}) | SINIF: ${displayGrade} | DERS: ${displayCourse}

TESPİT EDİLEN SORUNLAR:
${formatSummaryStandardIssues(issues, 45) || 'Genel standart kontrolü yap ve eksikleri gider.'}

${instruction ? `ÖĞRETMENİN ÖZEL TALİMATI (mutlaka koru ve uygula):\n"""\n${instruction.trim()}\n"""\n` : ''}
${sourceText ? `REFERANS KAYNAK METİN (bilgi doğruluğu için, en fazla 6000 karakter):\n"""\n${sourceText.slice(0, 6000)}\n"""\n` : ''}
MEVCUT ÖZET JSON VERİSİ:
${JSON.stringify(summary, null, 2)}

${buildSummaryStandardRules(type)}

ONARIM KURALLARI:
1. Sadece sorunlu alanları ve eksik yapıları düzelt; doğru olan içeriği yeniden yazma veya silme.
2. Eksik kavram/madde/kritik nokta/not grubu varsa kaynak metne ve mevcut içeriğe dayanarak ekle; asla yer tutucu veya uydurma bilgi yazma.
3. Tüm metinlerde yazım, noktalama, tam cümle ve Türkçe karakter kurallarına uy.
4. "schema": "dindersi-structured-summary-v2", "version": 2, "standardVersion": "${STRUCTURED_SUMMARY_STANDARD_VERSION}" alanlarını koru.
5. SADECE geçerli saf JSON döndür; markdown backtick, açıklama veya ek metin ekleme.`;
}

export function buildRefineStructuredSummaryPrompt(params: {
  currentSummary: StructuredSummaryV2;
  instruction: string;
  sourceText?: string;
  issues?: SummaryStandardIssue[];
}): string {
  const { currentSummary, instruction, sourceText, issues } = params;
  const type: 'topic' | 'unit' = currentSummary.type === 'unit' ? 'unit' : 'topic';
  const profile = SUMMARY_STANDARD_PROFILES[type];

  return `Sen uzman bir MEB Din Kültürü ve Ahlak Bilgisi editörüsün.
Öğretmen, aşağıdaki StructuredSummaryV2 JSON formatındaki ders özeti üzerinde değişiklik istiyor.

ÖĞRETMENİN TALİMATI:
"""
${instruction.trim()}
"""

MEVCUT ÖZET JSON VERİSİ:
${JSON.stringify(currentSummary, null, 2)}

${sourceText ? `REFERANS KAYNAK METİN:\n"""\n${sourceText.slice(0, 7000)}\n"""\n` : ''}
${issues && issues.length > 0 ? `STANDART DENETİMİNDE TESPİT EDİLEN SORUNLAR (öğretmen talimatını uygularken bunları da düzelt):\n${formatSummaryStandardIssues(issues, 30)}\n` : ''}
${buildSummaryStandardRules(type)}

REFINE KURALLARI:
1. Öğretmenin isteğini eksiksiz uygula; dokunulması istenmeyen kaliteli bölümleri, kavramları ve mevcut içerik derinliğini koru.
2. Standarttaki sayı ve yapı kurallarını sağla: ${profile.minConcepts}-${profile.maxConcepts} kavram, ${profile.minSections}-${profile.maxSections} bölüm (her bölümde en az ${profile.minItemsPerSection} madde), ${profile.minCriticalPoints}-${profile.maxCriticalPoints} kritik nokta, ${profile.minNotebookGroups}-${profile.maxNotebookGroups} not grubu (toplam en az ${profile.minNotebookPointsTotal} madde).
3. Tüm cümleler gramatik olarak tam olsun ve noktalama işaretiyle bitsin; "..." ile yarım bırakma.
4. "sınav", "sınavda çıkar", "tüyo" gibi ifadeler kesinlikle kullanma; HTML/Markdown işaretlemesi kullanma.
5. "schema": "dindersi-structured-summary-v2", "version": 2 ve "standardVersion": "${STRUCTURED_SUMMARY_STANDARD_VERSION}" alanlarını koruyarak SADECE geçerli saf JSON döndür (markdown backtick ekleme).`;
}
