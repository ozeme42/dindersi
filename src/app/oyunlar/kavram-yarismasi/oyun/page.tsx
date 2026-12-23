'use client';

import { useState, useEffect, useRef, useCallback, Suspense } from "react";
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/context/auth-context";
import { submitConceptQuizScoreAction, getConceptQuizAction } from '../actions';
import { recordGameMasteryAction } from '@/app/student/ustalik/actions';
import type { ConceptQuizQuestion } from '../actions';
import { Loader2, ArrowLeft, Timer, User, Users, Trophy, CheckCircle2, Lock, ArrowRight, Home, Repeat, XOctagon, Layers, LayoutDashboard, Gamepad2, LogIn } from "lucide-react";
import { useSearchParams, useRouter } from 'next/navigation';
import { cn } from "@/lib/utils";
import { playSound, stopSound } from '@/lib/audio-service';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import Confetti from 'react-dom-confetti';
import { getGameBackUrl } from '@/lib/game-navigation';
import { GameEndScreen } from '@/components/game-end-screen';
import { GameStartScreen, GameStatusScreen } from '@/components/game-start-screen';
import { isStudentGameUser } from '@/lib/game-role';

// --- SABİTLER ---
const MAX_ATTEMPTS_PER_TOPIC = 10;

function KavramYarismaGame() {
    const { user } = useAuth();
    const isStudent = isStudentGameUser(user);
    const { toast } = useToast();
    const searchParams = useSearchParams();
    const router = useRouter();
    const backUrl = getGameBackUrl({ user, searchParams, defaultBackUrl: '/' });

    // --- STATE ---
    const [gameState, setGameState] = useState<'loading' | 'error' | 'mode-select' | 'playing' | 'end'>('loading');
    const [gameMode, setGameMode] = useState<'single' | 'team' | null>(null);
    const [currentQIndex, setCurrentQIndex] = useState(0);

    const [scoreLeft, setScoreLeft] = useState(0);
    const [scoreRight, setScoreRight] = useState(0);

    const [leftLocked, setLeftLocked] = useState(false);
    const [rightLocked, setRightLocked] = useState(false);
    const [showNextButton, setShowNextButton] = useState(false);

    const [timeLeft, setTimeLeft] = useState(15);
    const [scoreDelta, setScoreDelta] = useState<string | null>(null);
    
    const [leftSelection, setLeftSelection] = useState<string | null>(null);
    const [rightSelection, setRightSelection] = useState<string | null>(null);

    const [correctCard, setCorrectCard] = useState<string | null>(null);
    const [winner, setWinner] = useState<'left' | 'right' | null>(null);

    const [isSaving, setIsSaving] = useState(false);
    const [scoreSaved, setScoreSaved] = useState(false);
    const [showConfetti, setShowConfetti] = useState(false);

    const timerRef = useRef<NodeJS.Timeout | null>(null);
    const [questions, setQuestions] = useState<ConceptQuizQuestion[]>([]);
    const questionsRef = useRef<ConceptQuizQuestion[]>([]);
    const currentQIndexRef = useRef(0);
    const baseQuestionsRef = useRef<ConceptQuizQuestion[]>([]);
    const masteryStatsRef = useRef<{
        correct: number;
        total: number;
        missed: { kavram: string; aciklama: string }[];
    }>({ correct: 0, total: 0, missed: [] });
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        questionsRef.current = questions;
    }, [questions]);

    useEffect(() => {
        currentQIndexRef.current = currentQIndex;
    }, [currentQIndex]);

    useEffect(() => {
        return () => {
            if (timerRef.current) clearInterval(timerRef.current);
            stopSound('timer');
        };
    }, []);

    const topicName = searchParams.get('topicName') || 'Genel';
    const topicId = searchParams.get('topicId');
    const gameContext = `Kavram Yarışması (${gameMode === 'team' ? 'VS' : 'Tekli'}) - ${topicName}`;

    // --- PUANLAMA MANTIĞI (GÜNCELLENDİ) ---
    // Single Mod: Kalan süre kadar puan (Max 15, Min 1)
    // Team Mod: handleAnswer içinde sabit 1 atanır.
    const currentPotentialScore = Math.max(1, timeLeft); // <-- BURASI DEĞİŞTİ: Saniye başı 1 puan

    // --- ALGORİTMA: SORU VE ŞIK DÜZENLEME ---
    const prepareQuestions = (baseQs: ConceptQuizQuestion[]): ConceptQuizQuestion[] => {
        // 1. Her soruyu 3 kez çoğalt
        const tripledQuestions = baseQs.flatMap(q => [q, q, q]);

        // 2. Rastgele Karıştır
        let shuffled = [...tripledQuestions].sort(() => Math.random() - 0.5).slice(0, 15);

        // 3. ARDIŞIK AYNI SORUYU ENGELLEME
        for (let i = 1; i < shuffled.length; i++) {
            if (shuffled[i].correctAnswer === shuffled[i-1].correctAnswer) {
                for (let j = i + 1; j < shuffled.length; j++) {
                    if (shuffled[j].correctAnswer !== shuffled[i-1].correctAnswer) {
                        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
                        break;
                    }
                }
            }
        }

        // 4. ARDIŞIK AYNI ŞIK POZİSYONUNU ENGELLEME
        let lastCorrectIndex = -1;

        const finalQuestions = shuffled.map((q) => {
            let newOptions = [...q.options];
            newOptions.sort(() => Math.random() - 0.5);

            let currentCorrectIndex = newOptions.indexOf(q.correctAnswer);

            if (currentCorrectIndex === lastCorrectIndex && newOptions.length > 1) {
                const swapTarget = (currentCorrectIndex + 1) % newOptions.length;
                [newOptions[currentCorrectIndex], newOptions[swapTarget]] = [newOptions[swapTarget], newOptions[currentCorrectIndex]];
                currentCorrectIndex = swapTarget;
            }

            lastCorrectIndex = currentCorrectIndex;

            return {
                ...q,
                options: newOptions
            };
        });

        return finalQuestions;
    };

    // --- VERİ ÇEKME ---
    const fetchGameData = useCallback(async () => {
        setGameState('loading');
        const params = {
            courseId: searchParams.get('courseId') || undefined,
            unitId: searchParams.get('unitId') || undefined,
            topicId: searchParams.get('topicId') || undefined,
        };

        if (!params.topicId) {
             setError("Geçerli bir konu ID'si gerekli.");
             setGameState('error');
             return;
        }

        const { questions: fetchedQuestions, error: fetchError } = await getConceptQuizAction(params);
        
        if (fetchError || !fetchedQuestions || fetchedQuestions.length === 0) {
            setError(fetchError || "Sorular yüklenemedi.");
            setGameState('error');
        } else {
            baseQuestionsRef.current = fetchedQuestions;
            const processedQuestions = prepareQuestions(fetchedQuestions);
            setQuestions(processedQuestions);
            setGameState('mode-select');
        }
    }, [searchParams]);

    useEffect(() => {
        fetchGameData();
    }, [fetchGameData]);

    const currentQ = questions[currentQIndex];

    const startGame = useCallback((mode: 'single' | 'team') => {
        setGameMode(mode);
        setCurrentQIndex(0);
        setScoreLeft(0);
        setScoreRight(0);
        setScoreSaved(false);
        masteryStatsRef.current = { correct: 0, total: 0, missed: [] };
        setGameState('playing');
        resetTurn();
    }, []);

    const handleTimeUp = useCallback(() => {
        if (timerRef.current) clearInterval(timerRef.current);
        stopSound('timer');
        playSound('incorrect');
        
        setLeftLocked(true);
        setRightLocked(true);
        setShowNextButton(true);
        setScoreDelta('Süre Bitti');

        const timedOutQ = questionsRef.current[currentQIndexRef.current];
        if (timedOutQ) {
            masteryStatsRef.current.total += 1;
            if (!masteryStatsRef.current.missed.some((m) => m.kavram === timedOutQ.correctAnswer)) {
                masteryStatsRef.current.missed.push({
                    kavram: timedOutQ.correctAnswer,
                    aciklama: timedOutQ.definition,
                });
            }
        }
        setCorrectCard(timedOutQ?.correctAnswer || null);
    }, []);

    const resetTurn = useCallback(() => {
        setTimeLeft(15);
        setLeftLocked(false);
        setRightLocked(false);
        setLeftSelection(null);
        setRightSelection(null);
        setCorrectCard(null);
        setWinner(null);
        setShowNextButton(false);
        setShowConfetti(false);
        setScoreDelta(null);

        if (timerRef.current) clearInterval(timerRef.current);
        timerRef.current = setInterval(() => {
            setTimeLeft((prev) => {
                if (prev <= 1) {
                    if (timerRef.current) clearInterval(timerRef.current);
                    return 0;
                }
                if (prev <= 6 && prev > 1) playSound('timer');
                return prev - 1;
            });
        }, 1000);
    }, []);

    useEffect(() => {
        if (gameState === 'playing' && timeLeft === 0 && !showNextButton) {
            handleTimeUp();
        }
    }, [gameState, timeLeft, showNextButton, handleTimeUp]);


    const handleAnswer = (side: 'left' | 'right' | 'single', answer: string) => {
        if (showNextButton || !currentQ) return;
        
        if ((side === 'left' || side === 'single') && leftLocked) return;
        if (side === 'right' && rightLocked) return;

        if (side === 'left' || side === 'single') setLeftSelection(answer);
        else setRightSelection(answer);

        if (answer === currentQ.correctAnswer) {
            // --- DOĞRU CEVAP ---
            if (side === 'single') {
                masteryStatsRef.current.correct += 1;
                masteryStatsRef.current.total += 1;
            }
            if (timerRef.current) clearInterval(timerRef.current);
            stopSound('timer');
            playSound('correct');
            
            // --- PUANLAMA ---
            // Takım Modu: Sabit 1 Puan
            // Tekli Mod: Süreye bağlı (currentPotentialScore)
            const points = gameMode === 'team' ? 1 : currentPotentialScore;
            
            if (side === 'left' || side === 'single') {
                setScoreLeft(prev => prev + points);
                setWinner('left');
                if (side === 'single') setScoreDelta(`+${points}`);
            } else {
                setScoreRight(prev => prev + points);
                setWinner('right');
            }

            setCorrectCard(answer);
            setShowNextButton(true);
            setShowConfetti(true);
            setTimeout(() => setShowConfetti(false), 2000);

        } else {
            // --- YANLIŞ CEVAP ---
            playSound('incorrect');
            const zoneId = side === 'right' ? 'p2-zone' : 'p1-zone';
            document.getElementById(zoneId)?.classList.add('shake');
            setTimeout(() => document.getElementById(zoneId)?.classList.remove('shake'), 500);
            
            if (side === 'single') {
                masteryStatsRef.current.total += 1;
                if (!masteryStatsRef.current.missed.some((m) => m.kavram === currentQ.correctAnswer)) {
                    masteryStatsRef.current.missed.push({
                        kavram: currentQ.correctAnswer,
                        aciklama: currentQ.definition,
                    });
                }
                const penalty = 5; // Yanlış cevap cezası da düşürüldü (opsiyonel)
                setScoreLeft(prev => Math.max(0, prev - penalty));
                setScoreDelta(`-${penalty}`);
                setTimeout(() => setScoreDelta(null), 1500);
                
                setLeftLocked(true);
                finalizeRoundFail();
            } else if (side === 'left') {
                setLeftLocked(true);
                if (rightLocked) finalizeRoundFail();
            } else {
                setRightLocked(true);
                if (leftLocked) finalizeRoundFail();
            }
        }
    };

    const finalizeRoundFail = () => {
        if (timerRef.current) clearInterval(timerRef.current);
        stopSound('timer');
        setCorrectCard(questions[currentQIndex]?.correctAnswer);
        setShowNextButton(true);
    };

    const nextQuestion = () => {
        if (currentQIndex + 1 < questions.length) {
            setCurrentQIndex(prev => prev + 1);
            resetTurn();
        } else {
            endGame();
        }
    };

    const endGame = () => {
        if(timerRef.current) clearInterval(timerRef.current);
        stopSound('timer');
        if (currentQIndex + 1 >= questions.length) playSound('win'); 
        setGameState('end');
    };

    const resetGame = () => {
        if (baseQuestionsRef.current.length > 0) {
            const newProcessed = prepareQuestions(baseQuestionsRef.current);
            setQuestions(newProcessed);
        }
        setGameState('mode-select');
    };

    const handleSaveAndExit = async () => {
        if(timerRef.current) clearInterval(timerRef.current);
        const totalScore = scoreLeft;
        
        if (!user || !isStudent) {
            router.push(backUrl);
            return;
        }
        if (scoreSaved || isSaving) {
            return;
        }
        if (totalScore === 0) {
             router.push(backUrl);
             return;
        }
        
        setIsSaving(true);

        try {
            // --- SINIR KONTROLÜ (MAX 10 KEZ) ---
            const q = query(
                collection(db, 'scoreEvents'),
                where('userId', '==', user.uid),
                where('gameType', 'in', ['Kavram Yarışması', 'kavram-yarismasi'])
            );
            
            const snapshot = await getDocs(q);
            // Context (oyun adı) içinde konu ismi geçiyorsa veya topicId varsa say.
            const attemptsCount = snapshot.docs.filter(doc => {
                const data = doc.data();
                return data.context === topicId || (data.context && typeof data.context === 'string' && data.context.includes(topicName));
            }).length;

            if (attemptsCount >= MAX_ATTEMPTS_PER_TOPIC) {
                toast({ 
                    title: 'Sınır Aşıldı', 
                    description: `Bu konudan en fazla ${MAX_ATTEMPTS_PER_TOPIC} kez puan alabilirsin. Puanın kaydedilmedi.`, 
                    variant: 'destructive' 
                });
                setIsSaving(false);
                return;
            }
            // -----------------------------------

            const result = await submitConceptQuizScoreAction(user.uid, totalScore, gameContext);
            if (result.success) {
                const stats = masteryStatsRef.current;
                try {
                    await recordGameMasteryAction({
                        userId: user.uid,
                        gamePath: 'kavram-yarismasi',
                        topicId: topicId || '',
                        topicTitle: topicName,
                        courseId: searchParams.get('courseId') || '',
                        courseName: searchParams.get('courseName') || '',
                        unitId: searchParams.get('unitId') || '',
                        unitName: searchParams.get('unitName') || '',
                        correctCount: stats.correct,
                        totalCount: stats.total,
                        score: totalScore,
                        missedItems: stats.missed,
                    });
                } catch (masteryError) {
                    console.warn('Ustalık kaydı uyarısı:', masteryError);
                }
                setScoreSaved(true);
                toast({ title: 'Başarılı!', description: `${totalScore} puan profiline eklendi.` });
                router.push(backUrl);
            } else {
                toast({ title: 'Hata', description: result.error, variant: 'destructive' });
            }
        } catch (error) {
            console.error("Kayıt hatası:", error);
            toast({ title: 'Hata', description: "Puan kaydedilirken bir sorun oluştu.", variant: 'destructive' });
        } finally {
            setIsSaving(false);
        }
    };

    // --- BİLEŞENLER ---

    const OptionButton = ({ player, option }: { player: 'left' | 'right' | 'single', option: string }) => {
        const isSingle = player === 'single';
        const isLeft = player === 'left';
        
        let baseClass = "";
        if (isSingle) {
             baseClass = 'bg-indigo-100 text-indigo-900 hover:bg-indigo-50 border-b-4 border-indigo-300 active:border-b-0 active:translate-y-1';
        } else if (isLeft) {
             baseClass = 'bg-blue-100 text-blue-900 hover:bg-blue-50 border-b-4 border-blue-300 active:border-b-0 active:translate-y-1';
        } else {
             baseClass = 'bg-red-100 text-red-900 hover:bg-red-50 border-b-4 border-red-300 active:border-b-0 active:translate-y-1';
        }

        const isCorrect = correctCard === option;
        let dynamicClass = baseClass;
        
        if(showNextButton && isCorrect) {
            dynamicClass = 'bg-green-500 text-white border-green-700 correct-blink';
        }

        return (
            <button 
                onClick={() => handleAnswer(player, option)} 
                className={`w-full h-full text-sm md:text-xl font-bold rounded-xl shadow-md transition-all p-2 leading-tight break-words select-none flex items-center justify-center text-center ${dynamicClass}`}
            >
                {option}
            </button>
        );
    }

    if (gameState === 'loading') {
        return <GameStatusScreen variant="loading" message="Kavram Yarışması hazırlanıyor..." backUrl={backUrl} />;
    }
    if (error) {
        return <GameStatusScreen variant="error" message={error} backUrl={backUrl} />;
    }

    if (gameState === 'mode-select') {
        return (
            <GameStartScreen
                title="Kavram Yarışması"
                subtitle={topicName}
                description="Tanımları hızlıca incele, doğru kavramı herkesten önce yakala!"
                icon={<Trophy className="w-8 h-8" />}
                accentGradient="from-pink-500 to-rose-500"
                backUrl={backUrl}
                modes={[
                    {
                        id: 'single',
                        title: 'Tek Kişilik',
                        subtitle: 'Hızlı kavram pratik modu',
                        icon: <User className="w-5 h-5" />,
                        onClick: () => startGame('single'),
                    },
                    {
                        id: 'team',
                        title: 'Düello (VS)',
                        subtitle: 'Mavi vs Kırmızı iki kişilik yarış',
                        badge: 'VS MODU',
                        icon: <Users className="w-5 h-5" />,
                        onClick: () => startGame('team'),
                    },
                ]}
            />
        );
    }

    if (gameState === 'end') {
        const isTeam = gameMode === 'team';
        if (isTeam) {
            const isTie = scoreLeft === scoreRight;
            const blueWon = scoreLeft > scoreRight;
            return (
                <GameEndScreen
                    customTitle={isTie ? 'Berabere!' : blueWon ? 'Mavi Takım Kazandı!' : 'Kırmızı Takım Kazandı!'}
                    customMessage={isTie ? 'Dostluk kazandı.' : blueWon ? 'Mavi takım yarışı önde bitirdi.' : 'Kırmızı takım yarışı önde bitirdi.'}
                    teamResults={[
                        { name: 'Mavi Takım', score: scoreLeft, isWinner: !isTie && blueWon },
                        { name: 'Kırmızı Takım', score: scoreRight, isWinner: !isTie && !blueWon },
                    ]}
                    onRestart={resetGame}
                    backUrl={backUrl}
                />
            );
        }

        return (
            <GameEndScreen
                score={scoreLeft}
                onSave={handleSaveAndExit}
                isSaving={isSaving}
                scoreSaved={scoreSaved}
                onRestart={resetGame}
                backUrl={backUrl}
            />
        );
    }

    const GlobalStyles = () => (
        <style jsx global>{`
            body { touch-action: manipulation; user-select: none; overflow-x: hidden; font-family: 'Segoe UI', sans-serif; }
            .player-zone { transition: background-color 0.3s; }
            .shake { animation: shake 0.5s; }
            @keyframes shake {
                0% { transform: translate(1px, 1px) rotate(0deg); } 10% { transform: translate(-1px, -2px) rotate(-1deg); } 20% { transform: translate(-3px, 0px) rotate(1deg); } 30% { transform: translate(3px, 2px) rotate(0deg); } 40% { transform: translate(1px, -1px) rotate(1deg); } 50% { transform: translate(-1px, 2px) rotate(-1deg); } 60% { transform: translate(-3px, 1px) rotate(0deg); } 100% { transform: translate(1px, -2px) rotate(-1deg); }
            }
            .correct-blink { animation: blinkGreen 0.5s 3; }
            @keyframes blinkGreen { 50% { background-color: #4ade80; color: white; border-color: #15803d; } }
            .animate-fade-in { animation: fadeIn 0.3s ease-in-out; }
            @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
            
            .score-pop-up { animation: popUpFade 1s forwards; }
            @keyframes popUpFade {
                0% { opacity: 0; transform: translateY(10px) scale(0.8); }
                20% { opacity: 1; transform: translateY(0) scale(1.2); }
                100% { opacity: 0; transform: translateY(-30px) scale(1); }
            }
        `}</style>
    );

    return (
        <div className="min-h-[100dvh] md:h-[100dvh] w-full bg-slate-900 text-white flex flex-col md:flex-row relative overflow-x-hidden overflow-y-auto md:overflow-hidden">
            <GlobalStyles />
            
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-[100]">
                <Confetti active={showConfetti} config={{ elementCount: 150, spread: 360 }} />
            </div>

            <button
                onClick={() => {
                    if (timerRef.current) clearInterval(timerRef.current);
                    stopSound('timer');
                    setGameState('mode-select');
                }}
                className="fixed md:absolute top-3 left-3 z-50 p-2 bg-black/40 hover:bg-black/60 rounded-full backdrop-blur-sm transition-colors border border-white/15 group"
            >
                <ArrowLeft className="w-5 h-5 text-white/80 group-hover:text-white" />
            </button>

            {/* --- TEK KİŞİLİK MOD (OPTIMIZED LAYOUT) --- */}
            {gameMode === 'single' && (
                 <div id="p1-zone" className="w-full min-h-[100dvh] md:h-full bg-slate-900 flex flex-col relative overflow-y-auto md:overflow-hidden">
                    <div className="fixed inset-0 bg-gradient-to-br from-indigo-900/30 to-purple-900/30 pointer-events-none"></div>

                    {/* Header */}
                    <div className="p-3 pl-14 md:p-6 bg-slate-800/80 backdrop-blur flex flex-wrap justify-between items-center gap-2 shadow-lg z-10 border-b border-white/10 shrink-0 sticky top-0">
                        
                        <div className="flex items-center gap-2 md:gap-3">
                            <div className="bg-indigo-500/20 p-1.5 md:p-2 rounded-lg hidden md:block"><User className="w-5 h-5 md:w-6 md:h-6 text-indigo-400" /></div>
                            <span className="text-base md:text-2xl font-bold text-indigo-100 hidden sm:inline">TEK KİŞİLİK</span>
                        </div>

                        <div className="flex items-center gap-4">
                            <div className="flex items-center gap-2 px-3 py-1 md:px-4 md:py-2 bg-slate-900/50 rounded-xl border border-indigo-500/30 min-w-[100px] md:min-w-[140px] justify-center">
                                <Timer className={cn("w-4 h-4 md:w-5 md:h-5", timeLeft <= 5 ? "text-rose-500 animate-pulse" : "text-indigo-400")} />
                                <span className={cn("font-mono text-xl md:text-2xl font-bold", timeLeft <= 5 ? "text-rose-500" : "text-white")}>
                                    {timeLeft}
                                </span>
                                {isStudent && !leftLocked && !showNextButton && (
                                    <div className="ml-1 px-1.5 py-0.5 bg-emerald-500/20 rounded text-emerald-400 text-xs md:text-sm font-bold animate-in fade-in">
                                        +{currentPotentialScore}
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="flex items-center gap-2 md:gap-4 relative">
                             {scoreDelta && (
                                <div className={cn(
                                    "absolute top-8 right-16 md:right-24 text-xl md:text-2xl font-black whitespace-nowrap score-pop-up z-50 pointer-events-none drop-shadow-md",
                                    scoreDelta.startsWith('+') ? "text-emerald-400" : "text-rose-500"
                                )}>
                                    {scoreDelta}
                                </div>
                             )}

                             {isStudent && (
                                <div className="text-right mr-1 bg-slate-900/50 px-3 py-1 rounded-lg border border-white/10 min-w-[80px] md:min-w-[100px]">
                                    <span className="block text-[8px] md:text-[10px] text-indigo-400 font-bold tracking-wider uppercase">Puan</span>
                                    <span className="text-xl md:text-2xl font-black text-white leading-none">{scoreLeft}</span>
                                </div>
                             )}
                             
                             <Button 
                                onClick={endGame} 
                                size="sm" 
                                variant="destructive"
                                className="bg-rose-900/50 hover:bg-rose-800 border border-rose-700/50 h-8 text-xs md:text-sm"
                            >
                                <XOctagon className="w-3 h-3 md:w-4 md:h-4 mr-1" /> Bitir
                            </Button>
                        </div>
                    </div>
                    
                    <div className="flex-1 flex flex-col justify-start md:justify-center p-3 md:p-12 gap-3 md:gap-6 relative z-0 max-w-5xl mx-auto w-full h-full">
                        
                        <div className="bg-white/5 p-4 md:p-10 rounded-2xl md:rounded-3xl min-h-[100px] md:min-h-[220px] flex items-center justify-center backdrop-blur-md border border-white/10 shadow-xl relative overflow-hidden group shrink-0">
                            <div className="absolute top-0 left-0 w-1.5 md:w-2 h-full bg-indigo-500"></div>
                            <p className="text-lg md:text-4xl font-semibold text-center text-indigo-50 leading-relaxed drop-shadow-md">
                                {currentQ?.definition}
                            </p>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-4 w-full pb-4 md:pb-0 md:h-80">
                            {currentQ?.options.map(opt => (
                                <div key={`single-${opt}`} className="h-14 md:h-full">
                                    <OptionButton player="single" option={opt} />
                                </div>
                            ))}
                        </div>
                    </div>
                    
                    {leftLocked && !winner && (
                        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-center z-40 animate-fade-in">
                            <Lock className="w-16 h-16 md:w-24 md:h-24 text-rose-500 mb-4 animate-pulse" />
                            <span className="text-2xl md:text-3xl font-bold text-rose-400">YANLIŞ CEVAP!</span>
                        </div>
                    )}

                    {showNextButton && winner === 'left' && (
                        <div className="fixed inset-0 bg-emerald-900/40 backdrop-blur-[2px] flex flex-col items-center justify-center z-40 animate-fade-in pointer-events-none">
                            <CheckCircle2 className="w-24 h-24 md:w-32 md:h-32 text-emerald-400 mb-4 drop-shadow-[0_0_20px_rgba(52,211,153,0.5)]" />
                            <span className="text-4xl md:text-5xl font-black text-white drop-shadow-md">DOĞRU!</span>
                        </div>
                    )}
                 </div>
            )}

            {/* --- TAKIMLI MOD (MOBİLDE ÜST/ALT, MASAÜSTÜNDE SOL/SAĞ) --- */}
            {gameMode === 'team' && (
                <>
                    {/* SOL / ÜST (MAVİ) */}
                    <div id="p1-zone" className="flex-1 min-h-0 bg-blue-950/50 border-b-2 md:border-b-0 md:border-r-2 border-white/10 flex flex-col relative overflow-hidden">
                        <div className="p-2.5 pl-14 md:p-3 bg-blue-900/80 backdrop-blur flex justify-between items-center shadow-lg z-10 border-b border-white/5 shrink-0">
                            <div className="flex items-center gap-2">
                                <User className="w-4 h-4 md:w-5 md:h-5 text-blue-300" />
                                <span className="text-xs sm:text-sm md:text-2xl font-bold text-blue-100">MAVİ</span>
                            </div>
                            <span className="text-xl sm:text-2xl md:text-5xl font-black text-white drop-shadow-lg">{scoreLeft}</span>
                        </div>
                        
                        <div className="flex-1 flex flex-col justify-center p-2.5 md:p-8 gap-2 md:gap-6 relative z-0">
                            <div className="bg-white/5 p-2.5 md:p-6 rounded-xl md:rounded-2xl min-h-[72px] md:min-h-[180px] flex items-center justify-center backdrop-blur-sm border border-white/10 shadow-xl">
                                <p className="text-sm sm:text-base md:text-3xl font-semibold text-center text-blue-50 leading-snug">{currentQ?.definition}</p>
                            </div>
                            <div className="grid grid-cols-2 gap-2 md:gap-4 min-h-[110px] md:h-64">
                                {currentQ?.options.map(opt => <OptionButton key={`left-${opt}`} player="left" option={opt} />)}
                            </div>
                        </div>
                        
                        {leftLocked && (
                            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-center z-40 animate-fade-in">
                                <Lock className="w-12 h-12 md:w-20 md:h-20 text-red-500 mb-4" />
                            </div>
                        )}
                        
                        {winner === 'left' && showNextButton && (
                            <div className="absolute inset-0 bg-blue-600/30 backdrop-blur-[2px] flex flex-col items-center justify-center z-40 animate-fade-in">
                                <CheckCircle2 className="w-16 h-16 md:w-24 md:h-24 text-blue-300 mb-2" />
                            </div>
                        )}
                    </div>

                    {/* SAĞ / ALT (KIRMIZI) */}
                    <div id="p2-zone" className="flex-1 min-h-0 bg-red-950/50 flex flex-col relative overflow-hidden">
                        <div className="p-2.5 md:p-3 bg-red-900/80 backdrop-blur flex justify-between items-center shadow-lg z-10 border-b border-white/5 shrink-0">
                            <div className="flex items-center gap-2">
                                <User className="w-4 h-4 md:w-5 md:h-5 text-red-300" />
                                <span className="text-xs sm:text-sm md:text-2xl font-bold text-red-100">KIRMIZI</span>
                            </div>
                            <span className="text-xl sm:text-2xl md:text-5xl font-black text-white drop-shadow-lg">{scoreRight}</span>
                        </div>

                        <div className="flex-1 flex flex-col justify-center p-2.5 md:p-8 gap-2 md:gap-6 relative z-0">
                            <div className="bg-white/5 p-2.5 md:p-6 rounded-xl md:rounded-2xl min-h-[72px] md:min-h-[180px] flex items-center justify-center backdrop-blur-sm border border-white/10 shadow-xl">
                                <p className="text-sm sm:text-base md:text-3xl font-semibold text-center text-red-50 leading-snug">{currentQ?.definition}</p>
                            </div>
                            <div className="grid grid-cols-2 gap-2 md:gap-4 min-h-[110px] md:h-64">
                                {currentQ?.options.map(opt => <OptionButton key={`right-${opt}`} player="right" option={opt} />)}
                            </div>
                        </div>

                        {rightLocked && (
                            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-center z-40 animate-fade-in">
                                <Lock className="w-12 h-12 md:w-20 md:h-20 text-red-500 mb-4" />
                            </div>
                        )}

                        {winner === 'right' && showNextButton && (
                            <div className="absolute inset-0 bg-red-600/30 backdrop-blur-[2px] flex flex-col items-center justify-center z-40 animate-fade-in">
                                <CheckCircle2 className="w-16 h-16 md:w-24 md:h-24 text-red-300 mb-2" />
                            </div>
                        )}
                    </div>
                </>
            )}

            {/* MERKEZİ BUTON / SAYAÇ */}
            <div className="fixed md:absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[60]">
                {showNextButton ? (
                    <Button 
                        onClick={nextQuestion} 
                        className="h-14 w-14 sm:h-16 sm:w-16 md:h-24 md:w-24 rounded-full bg-white text-slate-900 hover:bg-slate-200 border-4 border-slate-700 shadow-[0_0_30px_rgba(255,255,255,0.3)] pointer-events-auto animate-in zoom-in-50 duration-300 flex items-center justify-center"
                    >
                        <ArrowRight className="h-6 w-6 md:h-10 md:w-10" />
                    </Button>
                ) : (
                    gameMode === 'team' && (
                        <div className={cn(
                            "bg-slate-900 text-slate-100 font-black text-xl sm:text-2xl md:text-4xl w-12 h-12 sm:w-14 sm:h-14 md:w-24 md:h-24 rounded-full flex items-center justify-center border-4 border-slate-700 shadow-2xl transform transition-all",
                            timeLeft <= 5 ? 'border-red-500 text-red-500 animate-pulse bg-red-950/30' : ''
                        )}>
                            {timeLeft}
                        </div>
                    )
                )}
            </div>

        </div>
    );
}

export default function KavramDuellosuOyunPage() {
    return (
        <Suspense fallback={<GameStatusScreen variant="loading" message="Kavram Yarışması yükleniyor..." />}>
            <KavramYarismaGame />
        </Suspense>
    )
}