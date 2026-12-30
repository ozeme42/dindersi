'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { MiniGameStep } from '@/lib/types';
import {
  Maximize2,
  Minimize2,
  RotateCcw,
  Gamepad2,
  ChevronDown,
  ChevronUp,
  X,
  User,
  Users,
  ArrowLeft,
  BookOpen,
  ListTodo,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn, shuffleQuestionOptionsBalanced } from '@/lib/utils';
import { useAuth } from '@/context/auth-context';
import { getGameRoleMode } from '@/lib/game-role';
import { getUnitOrTopicGameQuestionsAction } from '@/lib/quiz-actions';
import { filterStudioWordList, shuffleArray } from '@/lib/studio-game-helpers';
import { KelimeAviBoard } from '@/components/games/kelime-avi-board';
import type { AtolyeCompletedPayload } from '@/lib/mission-steps';

interface MiniGamePlayerProps {
  step: MiniGameStep;
  isSmartboard?: boolean;
  isStandalone?: boolean;
  isEmbeddedSlide?: boolean;
  hideHeaderOnMobile?: boolean;
  className?: string;
  courseId?: string;
  unitId?: string;
  topicId?: string;
  presentationTheme?: string;
  backUrl?: string;
  topicTitle?: string;
  isMission?: boolean;
  missionGoalText?: string;
  onGameCompleted?: (payload: AtolyeCompletedPayload) => void;
}

const TEMPLATE_INFO: Record<string, { name: string; icon: string; desc: string; color: string; category?: 'soru' | 'kavram' }> = {
  // 🎯 Test & Soru Oyunları
  'carkifelek': {
    name: 'Çarkıfelek',
    icon: '🎡',
    desc: 'Çarkı çevir, puanı kap, soruyu yanıtla!',
    color: 'from-amber-500 to-orange-600',
    category: 'soru'
  },
  'kutuyu-ac': {
    name: 'Kutuyu Aç',
    icon: '🎁',
    desc: 'Gizemli kutulardan birini seç ve soruyu aç!',
    color: 'from-purple-500 to-indigo-600',
    category: 'soru'
  },
  'penalti': {
    name: 'Gol Kralı (Penaltı)',
    icon: '⚽',
    desc: 'Doğru şıkkı seç, köşeye 90\'a golü at!',
    color: 'from-emerald-500 to-teal-600',
    category: 'soru'
  },
  'balon': {
    name: 'Balon Patlatma',
    icon: '🎈',
    desc: 'Uçan balonlardan doğru olanı patlat!',
    color: 'from-pink-500 to-rose-600',
    category: 'soru'
  },
  'kostebek': {
    name: 'Köstebek Vurmaca',
    icon: '🦔',
    desc: 'Doğru cevabı tutan köstebeklere vur!',
    color: 'from-amber-600 to-yellow-600',
    category: 'soru'
  },
  'kule': {
    name: 'Kule Kur',
    icon: '🏗️',
    desc: 'Doğru bildikçe vinçten blokları kuleye diz!',
    color: 'from-cyan-600 to-blue-700',
    category: 'soru'
  },
  'kirmizi-isik': {
    name: 'Kırmızı Işık Yeşil Işık',
    icon: '🚦',
    desc: 'Yeşil ışıkta doğru cevabı ver, hedefe koş!',
    color: 'from-rose-500 to-emerald-600',
    category: 'soru'
  },
  'milyoner': {
    name: 'Milyoner',
    icon: '💰',
    desc: 'Para basamaklarını tırman, zirveye ulaş!',
    color: 'from-blue-600 to-indigo-800',
    category: 'soru'
  },
  'dogru-yanlis': {
    name: 'Doğru / Yanlış',
    icon: '⚡',
    desc: 'Hızlı akan ifadeleri anında değerlendir!',
    color: 'from-cyan-500 to-blue-600',
    category: 'soru'
  },
  'dogru-yanlis-zinciri': {
    name: 'Seri (Doğru / Yanlış)',
    icon: '🔥',
    desc: '20 saniyelik sürede seriyi koru, süre ve çarpan kazan!',
    color: 'from-rose-500 to-orange-600',
    category: 'soru'
  },
  'yarisma': {
    name: 'Bilgi Yarışması',
    icon: '🏆',
    desc: 'Sınıf içi takımlı veya bireysel yarışma!',
    color: 'from-violet-600 to-purple-800',
    category: 'soru'
  },
  'hedefi-vur': {
    name: 'Hedefi Vur',
    icon: '🎯',
    desc: 'Tanıma uyan doğru hedef tahtasını vur!',
    color: 'from-rose-500 to-amber-500',
    category: 'soru'
  },
  'dogru-kapi': {
    name: 'Doğru Kapı',
    icon: '🚪',
    desc: 'Doğru cevabın olduğu şeride ve kapıya yönel!',
    color: 'from-sky-500 to-blue-600',
    category: 'soru'
  },
  'fetih': {
    name: 'Fetih Oyunu',
    icon: '⚔️',
    desc: '6x5 haritada bölgeleri fethet, kaleyi ele geçir!',
    color: 'from-orange-500 to-red-600',
    category: 'soru'
  },

  // 🧠 Anahtar Kavram & Terim Oyunları
  'eslesen-ciftler': {
    name: 'Eşleşen Çiftler (Hafıza)',
    icon: '🎴',
    desc: 'Kapalı kartları aç, kavram ile tanımını eşleştir!',
    color: 'from-fuchsia-600 to-pink-600',
    category: 'kavram'
  },
  'eslestir': {
    name: 'Kavram Eşleştirme',
    icon: '🔗',
    desc: 'Sol taraftaki kavramları sağdaki tanımlarla eşleştir!',
    color: 'from-teal-500 to-emerald-600',
    category: 'kavram'
  },
  'bil-bakalim': {
    name: 'Bil Bakalım',
    icon: '🎯',
    desc: 'Tanıma uyan kavram kartını bul ve tahtayı temizle!',
    color: 'from-emerald-500 to-teal-600',
    category: 'kavram'
  },
  'adam-asmaca': {
    name: 'Adam Asmaca',
    icon: '🚀',
    desc: 'İpucuna göre kavramın harflerini tahmin et!',
    color: 'from-indigo-500 to-violet-700',
    category: 'kavram'
  },
  'anagram': {
    name: 'Karışık Harfler',
    icon: '🔤',
    desc: 'Harfleri sürükleyerek anahtar kavramı oluştur!',
    color: 'from-amber-600 to-orange-700',
    category: 'kavram'
  },
  'cumle-kurma': {
    name: 'Cümle Kurma',
    icon: '📝',
    desc: 'Karışık kelimeleri doğru sırayla dizerek cümleyi kur!',
    color: 'from-orange-500 to-amber-600',
    category: 'kavram'
  },
  'kelime-avi': {
    name: 'Kelime Avı',
    icon: '🔍',
    desc: 'Harf tablosunda gizlenmiş kavramları bul!',
    color: 'from-emerald-600 to-teal-700',
    category: 'kavram'
  },
  'bizim-kelime-avi': {
    name: 'Kelime Avı (Özel)',
    icon: '🔎',
    desc: 'Yazı/ızgara büyütmeli, dokun-seç hızlı kelime avı!',
    color: 'from-emerald-500 to-green-700',
    category: 'kavram'
  },
  'bulmaca': {
    name: 'Çapraz Bulmaca',
    icon: '🧩',
    desc: 'Konunun kavramlarıyla otomatik kare bulmaca!',
    color: 'from-blue-500 to-cyan-600',
    category: 'kavram'
  },
  'labirent': {
    name: 'Labirent Kovalamaca',
    icon: '🌀',
    desc: 'Akıllı tahtada pacman tarzı kavram labirenti!',
    color: 'from-purple-600 to-indigo-800',
    category: 'kavram'
  },
  'ilim-hazinesi': {
    name: 'İlim Hazinesi',
    icon: '💎',
    desc: 'Harf çarkını birleştir, kavram sandığını aç!',
    color: 'from-amber-500 to-orange-600',
    category: 'kavram'
  },
  'acik-uclu-cevapla': {
    name: 'Açık Uçlu',
    icon: '✏️',
    desc: 'Tanımdan yola çıkarak kavramın adını yaz!',
    color: 'from-indigo-500 to-purple-600',
    category: 'kavram'
  }
};

const KELIME_SABLONLARI = ['eslesen-ciftler', 'eslestir', 'bil-bakalim', 'acik-uclu-cevapla', 'adam-asmaca', 'anagram', 'kelime-avi', 'bizim-kelime-avi', 'bulmaca', 'ilim-hazinesi'];

export const MiniGamePlayer: React.FC<MiniGamePlayerProps> = ({ 
  step, 
  isSmartboard = false, 
  isStandalone = false,
  isEmbeddedSlide = false,
  hideHeaderOnMobile = false,
  className = '',
  courseId,
  unitId,
  topicId,
  presentationTheme,
  backUrl,
  topicTitle,
  isMission = false,
  missionGoalText,
  onGameCompleted,
}) => {
  const { user } = useAuth();
  const isStudent = user?.role === 'student' || (typeof window !== 'undefined' && window.location.pathname.startsWith('/student'));
  const isGuest = getGameRoleMode(user) === 'guest' && !isStudent;
  const isLightMode = presentationTheme === 'clean-light' || presentationTheme === 'sketchnote' || presentationTheme === 'editorial-gold';

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activeTemplate, setActiveTemplate] = useState<string>(step.gameTemplate || 'carkifelek');
  const [gameKey, setGameKey] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const onGameCompletedRef = useRef(onGameCompleted);
  onGameCompletedRef.current = onGameCompleted;

  // Soruların taslak / placeholder olup olmadığını kontrol et
  const isMockQuestions = useMemo(() => {
    const raw = step.questions || [];
    if (raw.length === 0) return true;
    return raw.some(q => 
      /bu konuyla ilgili \d/i.test(q.question || '') || 
      (q.options && q.options.some(o => /doğru seçenek/i.test(String(o))))
    );
  }, [step.questions]);

  const [autoQuestions, setAutoQuestions] = useState<any[] | null>(null);

  // Eğer sorular taslak/placeholder ise ve ünite/konu bilgisi varsa ünitenin gerçek kavram ve sorularını otomatik yükle
  useEffect(() => {
    let isCancelled = false;
    const effectiveTopicId = (topicId && topicId !== unitId && topicId !== 'preview-topic' && topicId !== 'unit-flow' && topicId !== 'all') 
      ? topicId 
      : undefined;

    if ((isMockQuestions || (activeTemplate === 'cumle-kurma' && !isStandalone)) && (unitId || effectiveTopicId || courseId)) {
      getUnitOrTopicGameQuestionsAction({ courseId, unitId, topicId: effectiveTopicId, sablon: activeTemplate })
        .then(res => {
          if (isCancelled) return;
          if (activeTemplate === 'cumle-kurma') {
            const validSentences = (res.sentences || [])
              .map(s => String(s || '').trim())
              .filter(s => s.split(/\s+/).length >= 3 && s.length <= 160);
            setAutoQuestions(validSentences.map((s, idx) => ({
              id: `evb-s-${idx + 1}`,
              question: s,
              options: [s],
              correctAnswerIndex: 0
            })));
            return;
          }
          const isKelime = KELIME_SABLONLARI.includes(activeTemplate);
          if (isKelime) {
            if (res.conceptPairs && res.conceptPairs.length > 0) {
              setAutoQuestions(res.conceptPairs.map((cp, idx) => ({
                id: `cp-${idx + 1}`,
                question: cp.definition,
                options: [cp.term],
                correctAnswerIndex: 0,
                explanation: cp.definition
              })));
            } else {
              setAutoQuestions([]);
            }
          } else if (res.questions && res.questions.length > 0) {
            setAutoQuestions(res.questions);
          } else if (res.conceptPairs && res.conceptPairs.length > 0) {
            setAutoQuestions(res.conceptPairs.map((cp, idx) => ({
              id: `cp-${idx + 1}`,
              question: cp.definition,
              options: [cp.term],
              correctAnswerIndex: 0,
              explanation: cp.definition
            })));
          } else {
            setAutoQuestions([]);
          }
        })
        .catch(err => console.warn('Otomatik ünite soru çekme uyarısı:', err));
    }
    return () => { isCancelled = true; };
  }, [isMockQuestions, isStandalone, unitId, topicId, courseId, activeTemplate]);

  // Template değiştiğinde veya adım değiştiğinde güncelle
  useEffect(() => {
    if (step.gameTemplate) {
      setActiveTemplate(step.gameTemplate);
    }
  }, [step.gameTemplate]);

  const [showAllTemplates, setShowAllTemplates] = useState(false);
  const [filterCategory, setFilterCategory] = useState<'all' | 'kavram' | 'soru'>('all');
  const [gameMode, setGameMode] = useState<'solo' | 'takim'>('solo');
  const [isHeaderHidden, setIsHeaderHidden] = useState<boolean>(isEmbeddedSlide);
  const isSoloOnlyTemplate = activeTemplate === 'kelime-avi' || activeTemplate === 'bizim-kelime-avi';
  const effectiveGameMode = isMission || isSoloOnlyTemplate ? 'solo' : gameMode;

  const handleSelectTemplate = (templateKey: string) => {
    setActiveTemplate(templateKey);
    if (templateKey === 'kelime-avi' || templateKey === 'bizim-kelime-avi') {
      setGameMode('solo');
    }
    setGameKey(k => k + 1);
    setShowAllTemplates(false);
  };

  const handleModeChange = (newMode: 'solo' | 'takim') => {
    if (isSoloOnlyTemplate && newMode === 'takim') return;
    setGameMode(newMode);
    setGameKey(k => k + 1);
    if (iframeRef.current && iframeRef.current.contentWindow) {
      iframeRef.current.contentWindow.postMessage({
        type: 'SET_MODE',
        mode: newMode
      }, '*');
    }
  };

  // Oyun Atölyesi motorunun beklediği veri formatı
  const gameData = useMemo(() => {
    const isCumle = activeTemplate === 'cumle-kurma';
    const rawQuestions = (isCumle && !isStandalone && autoQuestions !== null)
      ? autoQuestions
      : (!isMockQuestions && step.questions && step.questions.length > 0)
        ? step.questions
        : (autoQuestions || []);
    const isKelime = KELIME_SABLONLARI.includes(activeTemplate);
    const isDy = activeTemplate === 'dogru-yanlis' || activeTemplate === 'dogru-yanlis-zinciri';

    let formattedQuestions;

    if (isCumle) {
      formattedQuestions = rawQuestions
        .map((q, idx) => {
          const text = String(q.question || (q.options && q.options[0]) || '').trim();
          return {
            id: q.id || `ck-${idx + 1}`,
            cumle: text,
            aciklama: String(q.explanation || q.aciklama || '').trim(),
            sure: step.timeLimit || 45,
          };
        })
        .filter((q) => q.cumle.split(/\s+/).filter(Boolean).length >= 3);
    } else if (isKelime) {
      // 🧠 Anahtar Kavram Oyunları Formatı: { id, cevap: 'Kavram', ipucu: 'Tanım', aciklama: 'Pekiştirme' }
      formattedQuestions = rawQuestions.map((q, idx) => {
        let correctOpt = (q.options && q.options[q.correctAnswerIndex ?? 0]) || 'Kavram';
        // Başındaki harf/madde işaretlerini temizle (örn: "A) Tevhid" -> "Tevhid")
        correctOpt = String(correctOpt).replace(/^[A-Da-d][\)\.\-]\s*/, '').trim();
        const ipucu = String(q.question || '').trim();
        return {
          id: q.id || `q-${idx + 1}`,
          cevap: correctOpt,
          ipucu,
          aciklama: String(q.explanation || q.aciklama || ipucu || '').trim(),
          sure: step.timeLimit || 30
        };
      }).filter(q => {
        // Dummy/taslak seçenekleri filtrele
        const isDummy = /^(doğru seçenek|çeldirici|seçenek \d+|a seçeneği)$/i.test(q.cevap.trim());
        return !isDummy || rawQuestions.length <= 1;
      });
    } else if (isDy) {
      // ⚡ Doğru / Yanlış Formatı: { id, q: 'İfade', dy: boolean, aciklama: 'Açıklama' }
      formattedQuestions = rawQuestions.map((q, idx) => {
        const correctOpt = (q.options && q.options[q.correctAnswerIndex ?? 0]) || '';
        const isWrong = correctOpt.toLowerCase().includes('yanlış') || correctOpt.toLowerCase().includes('false');
        return {
          id: q.id || `q-${idx + 1}`,
          q: q.question || 'İfade metni',
          dy: !isWrong,
          aciklama: String(q.explanation || q.aciklama || '').trim(),
          sure: step.timeLimit || 15
        };
      });
    } else {
      // 🎯 Çoktan Seçmeli Test Formatı: { id, q, opts: [{t: '...'}], dogru: index }
      // Şıklar dengeli ve üst üste aynı harf (A/B/C/D) gelmeyecek şekilde karıştırılır
      const balancedRaw = shuffleQuestionOptionsBalanced(
        rawQuestions.map((q) => ({
          ...q,
          options: q.options && q.options.length > 0 ? q.options : ['Doğru', 'Yanlış'],
          correctAnswerIndex: typeof q.correctAnswerIndex === 'number' ? q.correctAnswerIndex : 0,
        }))
      );

      formattedQuestions = balancedRaw.map((q, idx) => {
        const opts = (q.options && q.options.length > 0)
          ? q.options.map((opt: any) => ({ t: String(opt || '') }))
          : [{ t: 'Doğru' }, { t: 'Yanlış' }];

        return {
          id: q.id || `q-${idx + 1}`,
          q: q.question || 'Soru metni',
          opts: opts,
          dogru: typeof q.correctAnswerIndex === 'number' ? q.correctAnswerIndex : 0,
          aciklama: String(q.explanation || q.aciklama || '').trim(),
          sure: step.timeLimit || 30
        };
      });
    }

    return {
      sablon: activeTemplate,
      mod: effectiveGameMode, // Varsayılan: 'solo' (istenirse 'takim' yapılabilir)
      otomatikBasla: true,
      bilgi: {
        oyunAdi: step.title || 'İnteraktif Sınıf Etkinliği',
        ders: 'Din Kültürü ve Ahlak Bilgisi',
        sinif: '',
        uniteler: [],
        kazanimlar: [],
        hazirlayan: '',
        okul: ''
      },
      ayar: {
        varsayilanSure: step.timeLimit || 30,
        soruKaristir: activeTemplate !== 'milyoner',
        sikKaristir: true,
        ileriSay: true, // Saniyeleri ileriye doğru sayar (zaman baskısı yok)
        surpriz: effectiveGameMode === 'takim' ? 'evet' : 'hayir', // Tek kişide sorusuz hediye çıkmasın, her kutu soru olsun
        ipucuGoster: 'evet', // Karışık Harfler ve Adam Asmaca'da kavramın tanımını/sorusunu üstte göster
        joker: activeTemplate === 'ilim-hazinesi' && isGuest ? 'evet' : 'hayir', // İlim Hazinesi ipucu yalnızca ziyaretçiye açık
        odulTipi: activeTemplate === 'milyoner' ? 'xp' : undefined,
        ogrenciMi: isStudent, // Öğrenci için tahtaya öğrenci kaldırma uyarısı çıkmaz
        gorevModu: Boolean(isMission),
        soruSay: isMission
          ? (activeTemplate === 'eslestir' || activeTemplate === 'eslesen-ciftler' || activeTemplate === 'hedefi-vur' || activeTemplate === 'bil-bakalim' || activeTemplate === 'milyoner' || activeTemplate === 'dogru-kapi'
              ? 10
              : activeTemplate === 'cumle-kurma'
                ? 6
                : activeTemplate === 'dogru-yanlis-zinciri'
                  ? 20
                  : 8)
          : 0,
        rol: user?.role || ''
      },
      sorular: formattedQuestions
    };
  }, [step, activeTemplate, gameMode, isMission, isStudent, isGuest, user?.role, isMockQuestions, autoQuestions, gameKey]);

  const bizimKelimeAviWords = useMemo(() => {
    if (activeTemplate !== 'bizim-kelime-avi') return [];
    const rawList = (gameData.sorular || []).map((q: any) => String(q.cevap || q.q || ''));
    const filtered = filterStudioWordList(rawList, {
      removeSpaces: true,
      minLength: 2,
      maxLength: 14,
    });
    return shuffleArray(filtered);
  }, [activeTemplate, gameData.sorular, gameKey]);

  const bizimKelimeAviDefinitions = useMemo(() => {
    if (activeTemplate !== 'bizim-kelime-avi') return undefined;
    const map: Record<string, string> = {};
    (gameData.sorular || []).forEach((q: any) => {
      const term = String(q.cevap || '').trim();
      const def = String(q.aciklama || q.ipucu || '').trim();
      if (!term || !def) return;
      map[term.toLocaleUpperCase('tr-TR')] = def;
      const compact = term.replace(/\s+/g, '').toLocaleUpperCase('tr-TR');
      if (compact) map[compact] = def;
    });
    return map;
  }, [activeTemplate, gameData.sorular]);

  // Iframe URL'si hash verisiyle
  const iframeSrc = useMemo(() => {
    try {
      const hashStr = encodeURIComponent(JSON.stringify(gameData));
      // Oyun HTML'leri uzun ömürlü önbelleklenir; içerik değişince sürümü artırın.
      const atolyeVersion = '20261222e';
      const kelimeAviVersion = '20261222d';
      // kelime-avi kendi bağımsız dosyasını kullanır
      const baseFile = activeTemplate === 'kelime-avi'
        ? `/games/kelime-avi.html?v=${kelimeAviVersion}`
        : `/games/oyun-atolyesi.html?v=${atolyeVersion}`;
      return `${baseFile}#${hashStr}`;
    } catch (e) {
      console.error('Hash serileştirme hatası:', e);
      return '/games/oyun-atolyesi.html?v=20261222e';
    }
  }, [gameData, gameKey]);

  // PostMessage ile iframe hazır olduğunda veri gönderme yedeği
  const sendDataToIframe = () => {
    if (iframeRef.current && iframeRef.current.contentWindow) {
      iframeRef.current.contentWindow.postMessage({
        type: 'START_GAME',
        payload: gameData
      }, '*');
    }
  };

  const [isFrameLoading, setIsFrameLoading] = useState(true);

  useEffect(() => {
    setIsFrameLoading(true);
  }, [iframeSrc, gameKey, activeTemplate]);

  useEffect(() => {
    const handleMessage = (e: MessageEvent) => {
      if (e.data && e.data.type === 'GAME_BRIDGE_READY') {
        // Oyun dosyaları location.hash varsa doğrudan hash'ten başlar; ikinci kez başlatma.
        if (!iframeSrc.includes('#')) {
          sendDataToIframe();
        }
      } else if (e.data && e.data.type === 'ATOLYE_GAME_COMPLETED') {
        onGameCompletedRef.current?.(e.data as AtolyeCompletedPayload);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [gameData, activeTemplate, iframeSrc]);

  // Tam ekran toggle
  const toggleFullscreen = async () => {
    try {
      if (!isFullscreen) {
        if (containerRef.current) {
          if (containerRef.current.requestFullscreen) {
            await containerRef.current.requestFullscreen();
          }
          setIsFullscreen(true);
        }
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        }
        setIsFullscreen(false);
      }
    } catch (err) {
      console.error('Tam ekran hatası:', err);
      // Fallback state
      setIsFullscreen(!isFullscreen);
    }
  };

  // Fullscreenchange event listener
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleRestart = () => {
    setGameKey(k => k + 1);
  };

  const currentInfo = TEMPLATE_INFO[activeTemplate] || {
    name: 'İnteraktif Oyun',
    icon: '🎮',
    desc: 'Soru ve etkinlik oyunu',
    color: 'from-blue-600 to-indigo-700'
  };

  const questionCount = step.questions?.length || 0;

  if (questionCount === 0) {
    return (
      <div className={cn(
        "flex flex-col items-center justify-center p-12 text-center",
        isEmbeddedSlide ? "w-full h-full rounded-none border-0" : "rounded-3xl border min-h-[400px]",
        isLightMode
          ? "bg-white border-indigo-200 text-slate-900 shadow-lg"
          : "bg-slate-900/60 border-white/10 text-white"
      )}>
        <Gamepad2 className="w-16 h-16 text-amber-500 mb-4" />
        <h3 className="text-2xl font-bold mb-2">Henüz Soru Eklenmemiş</h3>
        <p className={cn("max-w-md", isLightMode ? "text-slate-600" : "text-slate-400")}>
          Bu mini oyun adımı için henüz soru bulunmuyor. Düzenleme panelinden bu adıma soru ekleyerek akıllı tahta oyununu başlatabilirsiniz.
        </p>
      </div>
    );
  }

  return (
    <div 
      ref={containerRef}
      className={`relative flex flex-col w-full overflow-hidden transition-all duration-300 ${
        isFullscreen 
          ? cn('fixed inset-0 z-50 bg-slate-950 min-h-[100dvh]', isEmbeddedSlide ? 'p-0' : 'p-2 md:p-4')
          : isEmbeddedSlide
            ? cn('h-full min-h-0 rounded-none border-0 shadow-none bg-slate-950', className)
            : cn(
                'rounded-2xl md:rounded-3xl border shadow-2xl',
                isStandalone ? 'min-h-0' : 'min-h-[380px] sm:min-h-[580px]',
                isLightMode ? 'border-indigo-200 bg-white' : 'border-white/10 bg-slate-950/80 backdrop-blur-xl',
                className
              )
      }`}
      style={(isStandalone || isEmbeddedSlide) && !isFullscreen ? undefined : isFullscreen ? {
        height: '100dvh'
      } : {
        height: 'calc(100dvh - 220px)'
      }}
    >
      {/* Tek Satırlı Kompakt Üst Çubuk (Gizlenebilir; slayt modunda yüzen kapsülden açılır) */}
      {!isHeaderHidden ? (
        <div className={cn(
          "items-center justify-between gap-2 px-2.5 sm:px-3.5 py-1.5 bg-slate-900/95 border-b border-white/10 select-none shrink-0 z-40 min-h-[44px]",
          isEmbeddedSlide && "absolute top-0 left-0 right-0 backdrop-blur-md shadow-xl",
          hideHeaderOnMobile ? "hidden md:flex" : "flex"
        )}>
          {/* Sol: Geri + Aktif Oyun + Konu */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1">
            {backUrl && (
              <Link
                href={backUrl}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 active:scale-95 border border-white/10 text-xs font-semibold text-slate-300 hover:text-white transition-all shrink-0 h-8"
                title="Geri Dön"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Geri</span>
              </Link>
            )}

            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <span className="text-base sm:text-lg shrink-0 leading-none">{currentInfo.icon}</span>
              <span className="font-bold text-white text-xs sm:text-sm tracking-wide truncate">
                {currentInfo.name}
              </span>
              <Badge variant="outline" className="hidden sm:inline-flex text-[11px] bg-amber-500/10 text-amber-300 border-amber-500/25 font-semibold px-1.5 py-0 h-5 shrink-0">
                {questionCount} Soru
              </Badge>
              {isMission && (
                <Badge
                  variant="outline"
                  className="inline-flex items-center gap-1 bg-emerald-500/15 text-emerald-300 border-emerald-500/40 text-[11px] font-black px-2 py-0 h-5 shrink-0"
                  title={missionGoalText || 'Görev Modu'}
                >
                  <ListTodo className="w-3 h-3 text-emerald-400 shrink-0" />
                  <span>GÖREV MODU</span>
                </Badge>
              )}
              {isMission && missionGoalText && (
                <span className="hidden xl:inline text-[11px] font-bold text-emerald-200/80 truncate max-w-[220px]">
                  • {missionGoalText}
                </span>
              )}
              {topicTitle && (
                <Badge
                  variant="outline"
                  className="hidden lg:inline-flex items-center gap-1 bg-white/5 text-slate-300 border-white/10 text-[11px] font-medium px-2 py-0 h-5 max-w-[260px] xl:max-w-[360px] truncate shrink"
                  title={topicTitle}
                >
                  <BookOpen className="w-3 h-3 text-amber-400 shrink-0" />
                  <span className="truncate">{topicTitle}</span>
                </Badge>
              )}
            </div>
          </div>

          {/* Sağ: Oyun Değiştir + Mod + Yenile + Tam Ekran + Gizle */}
          <div className="flex items-center gap-1.5 shrink-0">
            {!isMission && (
              <>
                <button
                  type="button"
                  onClick={() => setShowAllTemplates(!showAllTemplates)}
                  className={cn(
                    "flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-bold transition-all border cursor-pointer",
                    showAllTemplates
                      ? "bg-indigo-600 text-white border-indigo-400 shadow-sm"
                      : "bg-amber-500/15 text-amber-300 border-amber-500/35 hover:bg-amber-500/25"
                  )}
                  title="Diğer Oyun Şablonlarına Geç"
                >
                  <Gamepad2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="hidden sm:inline">Oyun Seç ({Object.keys(TEMPLATE_INFO).length})</span>
                  <span className="sm:hidden">Oyun</span>
                  <ChevronDown className={cn("w-3 h-3 transition-transform", showAllTemplates && "rotate-180")} />
                </button>

                {!isSoloOnlyTemplate && (
                  <div className="flex items-center bg-slate-950/80 p-0.5 rounded-lg border border-white/10 text-xs h-8">
                    <button
                      type="button"
                      onClick={() => handleModeChange('solo')}
                      className={cn(
                        "flex items-center gap-1 px-2 h-full rounded-md font-bold transition-all cursor-pointer",
                        gameMode === 'solo'
                          ? "bg-amber-500 text-slate-950 shadow-xs"
                          : "text-slate-400 hover:text-white"
                      )}
                      title="Tek Kişilik Oyun Modu"
                    >
                      <User className="w-3.5 h-3.5" />
                      <span className="hidden md:inline">Tek</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleModeChange('takim')}
                      className={cn(
                        "flex items-center gap-1 px-2 h-full rounded-md font-bold transition-all cursor-pointer",
                        gameMode === 'takim'
                          ? "bg-indigo-600 text-white shadow-xs"
                          : "text-slate-400 hover:text-white"
                      )}
                      title="Takımlı Oyun Modu"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span className="hidden md:inline">Takım</span>
                    </button>
                  </div>
                )}
              </>
            )}

            <button
              type="button"
              onClick={handleRestart}
              className="flex items-center justify-center w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white transition-all cursor-pointer"
              title="Oyunu Sıfırla / Yeniden Başlat"
            >
              <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-sm transition-all cursor-pointer"
              title={isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran Yap'}
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span className="hidden md:inline">{isFullscreen ? 'Küçült' : 'Tam Ekran'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowAllTemplates(false);
                setIsHeaderHidden(true);
              }}
              className="flex items-center justify-center w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white transition-all cursor-pointer"
              title="Üst Çubuğu Gizle"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setIsHeaderHidden(false)}
          className={cn(
            "absolute top-1.5 left-1/2 -translate-x-1/2 z-40 px-3 py-0.5 rounded-full bg-slate-900/80 hover:bg-slate-800/95 border border-white/15 text-[11px] font-bold text-amber-300 shadow-lg flex items-center gap-1.5 backdrop-blur-md transition-all cursor-pointer",
            isEmbeddedSlide && "opacity-80 hover:opacity-100"
          )}
          title="Oyun Seç & Ayarlar"
        >
          <Gamepad2 className="w-3 h-3" />
          <span>{isEmbeddedSlide ? currentInfo.name : 'Oyun Menüsü'}</span>
          <ChevronDown className="w-3 h-3" />
        </button>
      )}

      {/* Oyun Gövdesi (Açılır Menü + Iframe) */}
      <div className="relative flex-1 w-full min-h-0 flex flex-col bg-slate-950 overflow-hidden">
      {/* ══ TÜM OYUNLAR AÇILIR MENÜSÜ (DRAWER / OVERLAY) ══ */}
      {showAllTemplates && (
        <div className="absolute inset-0 p-3 sm:p-4 bg-slate-900/95 border-t border-indigo-500/30 shadow-2xl backdrop-blur-md animate-in fade-in-50 duration-200 z-40 overflow-y-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-2 mb-3">
            <div className="flex items-center justify-between sm:justify-start gap-2 min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xl shrink-0">🎮</span>
                <span className="text-xs sm:text-sm font-bold text-white truncate">Etkinlik Oyun Şablonunu Seçin</span>
                <span className="text-xs text-slate-400 hidden sm:inline">— Sorularınız anında seçtiğiniz oyuna aktarılır</span>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setShowAllTemplates(false)}
                className="sm:hidden text-slate-400 hover:text-white h-8 w-8 p-0 rounded-lg shrink-0"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
            <div className="flex items-center gap-2 min-w-0">
              {/* Kategori Filtresi */}
              <div className="flex flex-wrap items-center bg-slate-950 p-1 rounded-xl border border-white/10 text-[11px] sm:text-xs gap-1 w-full sm:w-auto">
                <button
                  onClick={() => setFilterCategory('all')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all ${filterCategory === 'all' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                >
                  Tümü
                </button>
                <button
                  onClick={() => setFilterCategory('kavram')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all flex items-center gap-1 ${filterCategory === 'kavram' ? 'bg-fuchsia-600 text-white' : 'text-slate-400 hover:text-white'}`}
                >
                  <span>🧠</span>
                  <span>Kavram Oyunları</span>
                </button>
                <button
                  onClick={() => setFilterCategory('soru')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all flex items-center gap-1 ${filterCategory === 'soru' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'}`}
                >
                  <span>🎯</span>
                  <span>Test Oyunları</span>
                </button>
              </div>

              <Button
                size="sm"
                variant="ghost"
                onClick={() => setShowAllTemplates(false)}
                className="hidden sm:inline-flex text-slate-400 hover:text-white h-7 w-7 p-0 rounded-lg shrink-0"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 max-h-[300px] overflow-y-auto pr-1">
            {Object.entries(TEMPLATE_INFO)
              .filter(([_, info]) => filterCategory === 'all' || info.category === filterCategory)
              .map(([key, info]) => {
                const isSelected = activeTemplate === key;
                return (
                  <button
                    key={key}
                    onClick={() => handleSelectTemplate(key)}
                    className={`p-2.5 rounded-xl border text-left flex flex-col gap-1 transition-all ${
                      isSelected
                        ? 'bg-gradient-to-br from-indigo-600/30 to-purple-600/30 border-indigo-400 ring-2 ring-indigo-400/30 shadow-lg'
                        : 'bg-slate-950/70 border-white/10 hover:border-white/30 hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-2xl">{info.icon}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${info.category === 'kavram' ? 'bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'}`}>
                        {info.category === 'kavram' ? 'Kavram' : 'Test'}
                      </span>
                    </div>
                    <div className="font-bold text-xs text-white line-clamp-1">{info.name}</div>
                    <div className="text-[10px] text-slate-400 line-clamp-2 leading-tight">{info.desc}</div>
                  </button>
                );
              })}
          </div>
        </div>
      )}

      {/* Oyun Alanı: Bizim Kelime Avı veya Iframe */}
      <div className="relative flex-1 w-full h-full min-h-0 flex flex-col bg-slate-950 overflow-hidden">
        {activeTemplate === 'bizim-kelime-avi' ? (
          bizimKelimeAviWords.length >= 2 ? (
            <KelimeAviBoard
              key={`bizim-ka-${gameKey}`}
              words={bizimKelimeAviWords}
              wordDefinitions={bizimKelimeAviDefinitions}
              title={topicTitle || step.title || 'Kelime Avı'}
              gameMode={effectiveGameMode}
              hasBottomOverlayDock={isEmbeddedSlide}
              onRequestNewRound={() => setGameKey((k) => k + 1)}
              onComplete={(res) => {
                onGameCompletedRef.current?.({
                  sablon: 'bizim-kelime-avi',
                  isTeam: effectiveGameMode === 'takim',
                  score: res.score,
                  correctCount: res.foundCount,
                  wrongCount: Math.max(0, res.totalCount - res.foundCount),
                  playedCount: res.foundCount,
                  totalCount: res.totalCount,
                  livesRemaining: 99,
                  outOfLives: false,
                  missedItems: (res.missedWords || []).map((w) => ({
                    kavram: w,
                    aciklama: bizimKelimeAviDefinitions?.[w] || bizimKelimeAviDefinitions?.[w.replace(/\s+/g, '')] || '',
                  })),
                });
              }}
            />
          ) : (
            <div className="flex flex-col items-center justify-center flex-1 gap-3 p-6 text-center bg-[radial-gradient(ellipse_at_top,#24544a_0%,#163830_55%,#0e231e_100%)] text-white">
              <span className="text-4xl">🔎</span>
              <h3 className="text-lg font-black">Uygun Kavram Bulunamadı</h3>
              <p className="text-sm text-emerald-200/80 max-w-md">
                Kelime Avı (Özel) için en az 2 adet kısa kavram (2–14 harf) gereklidir. Diğer test oyunlarını seçebilirsiniz.
              </p>
            </div>
          )
        ) : (
          <>
            {isFrameLoading && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-slate-950 text-slate-200">
                <div className="w-11 h-11 rounded-full border-4 border-slate-700 border-t-amber-400 animate-spin" />
                <p className="text-xs sm:text-sm font-bold tracking-wide text-slate-300">
                  Oyun hazırlanıyor...
                </p>
              </div>
            )}
            <iframe
              key={`${activeTemplate}-${gameKey}`}
              ref={iframeRef}
              src={iframeSrc}
              className="w-full h-full border-0 select-none"
              allow="autoplay; fullscreen; clipboard-write; encrypted-media"
              onLoad={() => {
                setIsFrameLoading(false);
                if (!iframeSrc.includes('#')) {
                  sendDataToIframe();
                }
              }}
              title={step.title || 'Oyun Atölyesi'}
            />
          </>
        )}
      </div>
      </div>
    </div>
  );
};
