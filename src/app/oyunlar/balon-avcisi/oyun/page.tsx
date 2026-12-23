'use client';

import React, { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { 
    Play, Zap, Loader2, Target, AlertTriangle, ArrowLeft
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { GameEndScreen } from '@/components/game-end-screen';
import { GameStartScreen, GameStatusScreen } from '@/components/game-start-screen';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/hooks/use-toast';
import { getBalloonHunterDataAction, submitBalloonHunterScoreAction, type BalloonHunterQuestion } from '../actions';
import { recordGameMasteryAction } from '@/app/student/ustalik/actions';
import { playSound } from '@/lib/audio-service';
import { cn } from '@/lib/utils';
import { getGameBackUrl } from '@/lib/game-navigation';
import { WordwallShell, useWordwall } from '@/components/wordwall/wordwall-shell';

const BALLOON_COLORS = [
    '#ef4444', // Red
    '#f97316', // Orange
    '#eab308', // Yellow
    '#22c55e', // Green
    '#3b82f6', // Blue
    '#a855f7', // Purple
    '#ec4899'  // Pink
];

function BalloonBoard({
    gameAreaRef,
    handleInput,
    balloons,
    projectiles,
    effects,
    angle,
    gameState,
    currentLevel,
    startGame,
    backUrl,
}: any) {
    const { theme } = useWordwall();

    return (
        <div 
            ref={gameAreaRef}
            className="w-full h-full relative cursor-crosshair overflow-hidden touch-none"
            onPointerMove={handleInput} 
            onPointerDown={handleInput}
        >
            <style jsx global>{`
                .balloon {
                    position: absolute;
                    width: 68px;
                    height: 82px;
                    border-radius: 50% 50% 50% 50% / 40% 40% 60% 60%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    text-align: center;
                    font-weight: 900;
                    font-size: 0.8rem;
                    line-height: 1.1;
                    box-shadow: inset -4px -4px 10px rgba(0,0,0,0.25), 0 4px 12px rgba(0,0,0,0.3);
                    transition: transform 0.1s;
                    z-index: 10;
                    color: white;
                    text-shadow: 1px 1px 3px rgba(0,0,0,0.8);
                    padding: 4px;
                    word-break: break-word;
                }
                .balloon::after {
                    content: '';
                    position: absolute;
                    bottom: -18px;
                    left: 50%;
                    transform: translateX(-50%);
                    width: 2px;
                    height: 18px;
                    background: rgba(255,255,255,0.4);
                }
                .balloon::before {
                    content: '';
                    position: absolute;
                    bottom: -4px;
                    left: 50%;
                    transform: translateX(-50%);
                    width: 6px;
                    height: 4px;
                    background: inherit;
                    border-radius: 2px;
                }
                .projectile {
                    position: absolute;
                    width: 10px;
                    height: 10px;
                    background: #f59e0b;
                    border-radius: 50%;
                    z-index: 15;
                    box-shadow: 0 0 8px #f59e0b;
                }
                .pop-effect {
                    position: absolute;
                    font-size: 1.8rem;
                    font-weight: 900;
                    animation: popAnim 0.4s ease-out forwards;
                    z-index: 30;
                    pointer-events: none;
                    text-shadow: 0 2px 8px rgba(0,0,0,0.5);
                }
                @keyframes popAnim {
                    0% { transform: scale(0.5); opacity: 1; }
                    100% { transform: scale(1.8); opacity: 0; }
                }
                .shooter-base {
                    position: absolute;
                    left: 50%;
                    transform: translateX(-50%);
                    width: 60px;
                    height: 30px;
                    border-radius: 30px 30px 0 0;
                    z-index: 19;
                    box-shadow: 0 -4px 12px rgba(0,0,0,0.3);
                }
                .shooter {
                    position: absolute;
                    left: 50%;
                    transform-origin: center bottom;
                    width: 8px;
                    height: 55px;
                    z-index: 20;
                    border-radius: 4px;
                    box-shadow: 0 0 10px rgba(0,0,0,0.4);
                }
                .question-panel {
                    position: absolute;
                    left: 12px;
                    right: 12px;
                    pointer-events: none; 
                    display: flex;
                    justify-content: center;
                    z-index: 40;
                }
            `}</style>

            {/* Balonlar */}
            {balloons.map((b: any) => (
                <div 
                    key={b.id} 
                    className="balloon" 
                    style={{ left: b.x, top: b.y, backgroundColor: b.color, transform: 'translate(-50%, -50%)' }}
                >
                    {b.text}
                </div>
            ))}

            {/* Mermiler */}
            {projectiles.map((p: any) => (
                <div 
                    key={p.id} 
                    className="projectile" 
                    style={{ left: p.x, top: p.y, transform: 'translate(-50%, -50%)' }} 
                />
            ))}

            {/* Efektler */}
            {effects.map((e: any) => (
                <div 
                    key={e.id} 
                    className="pop-effect" 
                    style={{ left: e.x, top: e.y, color: e.color, transform: 'translate(-50%, -50%)' }}
                >
                    {e.text}
                </div>
            ))}

            {/* Nişancı */}
            <div 
                className={cn("shooter-base border-t-2", theme.subPanelBg, theme.cardBorder)} 
                style={{ bottom: '10px' }} 
            />
            <div 
                className={cn("shooter border", theme.cardBorder, "bg-amber-400")} 
                style={{ transform: `translateX(-50%) rotate(${angle}deg)`, bottom: '10px' }} 
            >
                <div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 bg-amber-300 rounded-full shadow-md" />
            </div>

            {/* Hedef Soru Paneli */}
            {gameState === 'playing' && currentLevel && (
                <div className="question-panel top-2 sm:top-auto sm:bottom-[56px] pointer-events-none px-2 z-30">
                    <div className={cn(
                        "p-2.5 sm:p-4 rounded-2xl border-2 shadow-2xl backdrop-blur-xl pointer-events-none max-w-lg text-center flex flex-col items-center gap-1 animate-in zoom-in-95 duration-200",
                        theme.cardBg,
                        theme.cardBorder,
                        theme.cardShadow
                    )}>
                        <span className={cn(
                            "px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-black uppercase tracking-wider",
                            theme.badgeCounter
                        )}>
                            Hedef Tanım
                        </span>
                        <p className={cn("text-xs sm:text-base font-black leading-snug", theme.cardText)}>
                            {currentLevel.q}
                        </p>
                    </div>
                </div>
            )}

            {/* Başlangıç Modalı */}
            {gameState === 'start' && (
                <div className="absolute inset-0 bg-black/80 flex items-center justify-center z-50 backdrop-blur-sm p-4 animate-in fade-in">
                    <div className={cn(
                        "p-6 sm:p-8 rounded-3xl border-2 text-center max-w-sm w-full shadow-2xl flex flex-col items-center gap-4",
                        theme.cardBg,
                        theme.cardBorder,
                        theme.cardShadow
                    )}>
                        <div className="p-3 bg-amber-500/20 text-amber-400 rounded-2xl">
                            <Target className="h-12 w-12" />
                        </div>
                        <h1 className={cn("text-2xl sm:text-3xl font-black uppercase tracking-tight", theme.cardText)}>
                            Balon Avcısı
                        </h1>
                        <p className={cn("text-xs sm:text-sm font-bold opacity-80 leading-relaxed", theme.subText)}>
                            Yukarı doğru uçan balonlardan doğru kavramı taşıyanı nişan al ve vur!
                        </p>
                        <button 
                            type="button"
                            onClick={startGame} 
                            className={cn(
                                "w-full py-3.5 rounded-xl font-black text-lg border-2 shadow-xl transition-transform active:scale-95 cursor-pointer mt-2",
                                theme.buttonSelected
                            )}
                        >
                            Oyunu Başlat
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

function Game() {
    const router = useRouter();
    const { user } = useAuth();
    const { toast } = useToast();
    const searchParams = useSearchParams();

    const [gameState, setGameState] = useState('loading');
    const [levels, setLevels] = useState<BalloonHunterQuestion[]>([]);
    const [error, setError] = useState<string | null>(null);

    const [score, setScore] = useState(0);
    const [lives, setLives] = useState(3);
    const [levelIndex, setLevelIndex] = useState(0);
    const [balloons, setBalloons] = useState<any[]>([]); 
    const [projectiles, setProjectiles] = useState<any[]>([]);
    const [effects, setEffects] = useState<any[]>([]); 
    const [angle, setAngle] = useState(0); 

    const requestRef = useRef<number>();
    const timeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);
    const levelIndexRef = useRef(0);
    const lastSpawnTime = useRef(0);
    const balloonsRef = useRef<any[]>([]);
    const projectilesRef = useRef<any[]>([]);
    const isAdvancingLevelRef = useRef(false);
    const masteryStatsRef = useRef<{
        correct: number;
        total: number;
        missed: { kavram: string; aciklama: string }[];
    }>({ correct: 0, total: 0, missed: [] });
    const gameAreaRef = useRef<HTMLDivElement>(null);
    const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
    
    const [isSaving, setIsSaving] = useState(false);
    const [isScoreSaved, setIsScoreSaved] = useState(false);

    const unitIdParam = searchParams.get('unitId') || '';
    const unitNameParam = searchParams.get('unitName') || '';
    const topicIdParam = searchParams.get('topicId') || '';
    const topicName = searchParams.get('topicName') || 'Kavram Avı';
    const isUnitKarma = (topicIdParam === 'all' || topicName === 'Karma') && Boolean(unitNameParam || unitIdParam);
    const contextTopicLabel = isUnitKarma ? `${unitNameParam || unitIdParam} • ${topicName}` : topicName;
    const gameContext = `Balon Avcısı - ${searchParams.get('courseName') || 'Genel'} > ${contextTopicLabel}`;
    const backUrl = getGameBackUrl({ user, searchParams, defaultBackUrl: '/oyunlar/balon-avcisi' });

    const clearAllTimeouts = useCallback(() => {
        timeoutsRef.current.forEach(clearTimeout);
        timeoutsRef.current = [];
    }, []);

    useEffect(() => {
        return () => {
            if (requestRef.current) cancelAnimationFrame(requestRef.current);
            clearAllTimeouts();
        };
    }, [clearAllTimeouts]);

    useEffect(() => {
        let active = true;
        const fetchGameData = async () => {
            try {
                const params = {
                    courseId: searchParams.get('courseId') || undefined,
                    unitId: searchParams.get('unitId') || undefined,
                    topicId: searchParams.get('topicId') || undefined,
                };
                const result = await getBalloonHunterDataAction(params);
                if (!active) return;
                if (result.error || result.questions.length === 0) {
                    setError(result.error || "Bu konu için uygun veri bulunamadı.");
                    setGameState('error');
                } else {
                    setLevels(result.questions);
                    setGameState('start');
                }
            } catch {
                if (!active) return;
                setError("Oyun verileri yüklenirken hata oluştu.");
                setGameState('error');
            }
        };
        fetchGameData();
        return () => { active = false; };
    }, [searchParams]);
    
    useEffect(() => {
        if (lives <= 0) {
            setGameState('gameover');
        }
    }, [lives]);

    useEffect(() => {
        const updateDimensions = () => {
            if (gameAreaRef.current) {
                setDimensions({
                    width: gameAreaRef.current.offsetWidth,
                    height: gameAreaRef.current.offsetHeight
                });
            }
        };
        updateDimensions();
        window.addEventListener('resize', updateDimensions);
        return () => window.removeEventListener('resize', updateDimensions);
    }, [gameState]);

    const startGame = () => {
        clearAllTimeouts();
        setScore(0);
        setLives(3);
        levelIndexRef.current = 0;
        setLevelIndex(0);
        setBalloons([]);
        setProjectiles([]);
        balloonsRef.current = [];
        projectilesRef.current = [];
        isAdvancingLevelRef.current = false;
        masteryStatsRef.current = { correct: 0, total: 0, missed: [] };
        setEffects([]);
        setAngle(0);
        setGameState('playing');
        lastSpawnTime.current = 0;
        setIsSaving(false);
        setIsScoreSaved(false);
    };

    const updateGame = useCallback((time: number) => {
        if (gameState !== 'playing' || !dimensions.width || dimensions.height === 0) {
            if (requestRef.current) cancelAnimationFrame(requestRef.current);
            return;
        }

        const currentLevel = levels[levelIndex];
        if (!currentLevel) {
            setGameState('gameover');
            return;
        }

        // Spawn balloons only while active (not advancing between levels)
        if (!isAdvancingLevelRef.current && time - lastSpawnTime.current > 1500) {
            const isCorrect = Math.random() > 0.6;
            const text = isCorrect ? currentLevel.a : currentLevel.wrongs[Math.floor(Math.random() * currentLevel.wrongs.length)];
            
            const newBalloon = {
                id: Date.now() + Math.random(),
                x: Math.random() * (dimensions.width - 80) + 40,
                y: dimensions.height + 50,
                text: text,
                speed: Math.random() * 0.5 + 0.8,
                color: BALLOON_COLORS[Math.floor(Math.random() * BALLOON_COLORS.length)],
                isCorrect: text === currentLevel.a,
            };
            balloonsRef.current = [...balloonsRef.current, newBalloon];
            lastSpawnTime.current = time;
        }

        // Move balloons & projectiles synchronously on refs before committing React state
        const nextBalloons = balloonsRef.current
            .map(b => ({ ...b, y: b.y - b.speed }))
            .filter(b => b.y > -100);
        const nextProjectiles = projectilesRef.current
            .map(p => ({
                ...p,
                x: p.x + Math.sin(p.angle * Math.PI / 180) * 12,
                y: p.y - Math.cos(p.angle * Math.PI / 180) * 12,
            }))
            .filter(p => p.x > -10 && p.x < dimensions.width + 10 && p.y > -10);

        const hits: { isCorrect: boolean; x: number; y: number }[] = [];
        for (let pIdx = nextProjectiles.length - 1; pIdx >= 0; pIdx--) {
            const p = nextProjectiles[pIdx];
            for (let bIdx = nextBalloons.length - 1; bIdx >= 0; bIdx--) {
                const b = nextBalloons[bIdx];
                const dx = p.x - b.x;
                const dy = p.y - b.y;
                if (Math.sqrt(dx * dx + dy * dy) < 45) {
                    nextProjectiles.splice(pIdx, 1);
                    nextBalloons.splice(bIdx, 1);
                    hits.push({ isCorrect: b.isCorrect, x: b.x, y: b.y });
                    break;
                }
            }
        }

        balloonsRef.current = nextBalloons;
        projectilesRef.current = nextProjectiles;
        setBalloons(nextBalloons);
        setProjectiles(nextProjectiles);

        hits.forEach(hit => {
            if (hit.isCorrect) handleCorrectHit(hit.x, hit.y);
            else handleWrongHit(hit.x, hit.y);
        });

        requestRef.current = requestAnimationFrame(updateGame);
    }, [gameState, levelIndex, levels, dimensions]);

    useEffect(() => {
        if (gameState === 'playing') {
            requestRef.current = requestAnimationFrame(updateGame);
        }
        return () => { if (requestRef.current) cancelAnimationFrame(requestRef.current); };
    }, [gameState, updateGame]);
    
    const handleCorrectHit = (x: number, y: number) => {
        if (isAdvancingLevelRef.current) return;
        isAdvancingLevelRef.current = true;
        masteryStatsRef.current.correct += 1;
        masteryStatsRef.current.total += 1;
        playSound('correct');
        setScore(s => s + 10);
        addEffect(x, y, "+10", "#22c55e");
        // Clear all balloons so stale balloons from previous level cannot trigger false wrong hits
        balloonsRef.current = [];
        setBalloons([]);
        const t = setTimeout(() => {
            isAdvancingLevelRef.current = false;
            const nextIdx = levelIndexRef.current + 1;
            if (nextIdx >= levels.length) {
                setGameState('gameover');
            } else {
                levelIndexRef.current = nextIdx;
                setLevelIndex(nextIdx);
            }
        }, 300);
        timeoutsRef.current.push(t);
    };

    const handleWrongHit = (x: number, y: number) => {
        if (isAdvancingLevelRef.current) return;
        const activeLevel = levels[levelIndexRef.current];
        if (activeLevel) {
            masteryStatsRef.current.total += 1;
            if (!masteryStatsRef.current.missed.some((m) => m.kavram === activeLevel.a)) {
                masteryStatsRef.current.missed.push({
                    kavram: activeLevel.a,
                    aciklama: activeLevel.q,
                });
            }
        }
        playSound('incorrect');
        setLives(l => l - 1);
        addEffect(x, y, "-1 ❤️", "#ef4444");
    };

    const addEffect = (x: number, y: number, text: string, color: string) => {
        const id = Date.now() + Math.random();
        setEffects(prev => [...prev, { id, x, y, text, color }]);
        const t = setTimeout(() => setEffects(prev => prev.filter(e => e.id !== id)), 600);
        timeoutsRef.current.push(t);
    };

    const handleInput = (e: React.PointerEvent) => {
        if (gameState !== 'playing' || !dimensions.width) return;
        const clientX = e.clientX;
        const clientY = e.clientY;
        const rect = gameAreaRef.current?.getBoundingClientRect();
        if (!rect) return;
        const targetX = clientX - rect.left;
        const targetY = clientY - rect.top;
        const centerX = dimensions.width / 2;
        const centerY = dimensions.height - 40;
        const dx = targetX - centerX;
        const dy = targetY - centerY;
        const deg = Math.atan2(dx, -dy) * (180 / Math.PI);
        const clampedAngle = Math.max(-70, Math.min(70, deg));
        setAngle(clampedAngle);
        if (e.type === 'pointerdown') shoot(clampedAngle);
    };

    const shoot = (fireAngle: number) => {
        playSound('pop');
        const radian = fireAngle * Math.PI / 180;
        const newProjectile = {
            id: Date.now() + Math.random(),
            x: dimensions.width / 2 + Math.sin(radian) * 60,
            y: dimensions.height - 40 - Math.cos(radian) * 60,
            angle: fireAngle
        };
        projectilesRef.current = [...projectilesRef.current, newProjectile];
        setProjectiles(projectilesRef.current);
    };
    
    const handleSaveAndExit = async () => {
        if (isSaving || isScoreSaved || !user || score <= 0) { router.push(backUrl); return; }
        setIsSaving(true);
        const result = await submitBalloonHunterScoreAction(user.uid, score, gameContext);
        if (result.success) {
            const stats = masteryStatsRef.current;
            try {
                await recordGameMasteryAction({
                    userId: user.uid,
                    gamePath: 'balon-avcisi',
                    topicId: topicIdParam,
                    topicTitle: topicName,
                    courseId: searchParams.get('courseId') || '',
                    courseName: searchParams.get('courseName') || '',
                    unitId: unitIdParam,
                    unitName: unitNameParam,
                    correctCount: stats.correct,
                    totalCount: stats.total,
                    score,
                    missedItems: stats.missed,
                });
            } catch (masteryError) {
                console.warn('Ustalık kaydı uyarısı:', masteryError);
            }
            setIsScoreSaved(true);
            toast({ title: "Başarılı!", description: "Puanınız kaydedildi." });
        } else {
            toast({ title: "Hata", description: result.error, variant: "destructive" });
        }
        setIsSaving(false);
    };

    if (gameState === 'loading') {
        return <GameStatusScreen variant="loading" message="Balon Avcısı hazırlanıyor..." backUrl={backUrl} />;
    }

    if (gameState === 'error') {
        return <GameStatusScreen variant="error" message={error || undefined} backUrl={backUrl} />;
    }

    if (gameState === 'start') {
        return (
            <GameStartScreen
                title="Balon Avcısı"
                subtitle={topicName}
                description="Ekrandaki tanımı oku, gökyüzünde yükselen doğru kavram balonunu patlat!"
                icon={<Target className="w-8 h-8" />}
                accentGradient="from-sky-400 to-blue-600"
                backUrl={backUrl}
                stats={[
                    { label: 'Bölüm', value: `${levels.length} Kavram` },
                    { label: 'Can Hakkı', value: '3 Can' },
                ]}
                primaryActionLabel="Oyuna Başla"
                onStart={startGame}
                controlsHint="Kontroller: Balona veya doğrultuya dokunup ateş et"
            />
        );
    }

    if (gameState === 'gameover') {
        const dynamicThreshold = Math.min(50, Math.max(10, Math.ceil(levels.length / 2) * 10));
        const isPassed = lives > 0 && levels.length > 0 && score >= dynamicThreshold;
        return (
            <GameEndScreen
                score={score}
                isSuccess={isPassed}
                passThreshold={dynamicThreshold}
                onSave={handleSaveAndExit}
                isSaving={isSaving}
                scoreSaved={isScoreSaved}
                onRestart={startGame}
                backUrl={backUrl}
            />
        );
    }

    const currentLevel = levels[levelIndex % (levels.length || 1)];

    return (
        <WordwallShell
            title="Balon Avcısı"
            subtitle={topicName}
            currentQuestionIndex={levelIndex}
            totalQuestions={levels.length}
            score={score}
            lives={lives}
            maxLives={3}
            backUrl={backUrl}
            isFinished={false}
            fitToScreen={true}
            contentClassName="w-full min-h-0 relative select-none p-0 h-full overflow-hidden touch-none"
        >
            <BalloonBoard
                gameAreaRef={gameAreaRef}
                handleInput={handleInput}
                balloons={balloons}
                projectiles={projectiles}
                effects={effects}
                angle={angle}
                gameState={gameState}
                currentLevel={currentLevel}
                startGame={startGame}
                backUrl={backUrl}
            />
        </WordwallShell>
    );
}

export default function BalonAvcisiGamePage() {
    return (
        <Suspense fallback={<GameStatusScreen variant="loading" message="Balon Avcısı yükleniyor..." />}>
            <Game />
        </Suspense>
    );
}