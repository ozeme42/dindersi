'use client';

import { useState, useEffect, Suspense, useRef, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Loader2, RefreshCw, Layers, LayoutDashboard, Trophy, Play } from "lucide-react";
import { getClimbingDuelQuestions } from '../actions';
import { useAuth } from "@/context/auth-context";
import { cn } from "@/lib/utils";
import { getGameBackUrl, getTeacherActivitiesUrl } from "@/lib/game-navigation";
import { WordwallShell, useWordwall } from "@/components/wordwall/wordwall-shell";
import { GameEndScreen } from "@/components/game-end-screen";
import { GameStartScreen, GameStatusScreen } from "@/components/game-start-screen";
import { AuthGuard } from "@/components/auth-guard";

// --- TİPLER ---
export interface Question {
    id: string;
    text?: string;
    type: 'Çoktan Seçmeli' | 'Doğru/Yanlış' | 'Boşluk Doldurma' | string;
    options?: string[];
    correctAnswer?: string;
    isTrue?: boolean;
}

// --- CSS STYLES ---
const GAME_STYLES = `
  #sp11_container {
    font-family: 'Segoe UI', 'Roboto', 'Helvetica', sans-serif;
    width: 100%;
    height: 100%;
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    user-select: none;
    -webkit-user-select: none;
    border-radius: 16px;
    box-shadow: 0 4px 20px rgba(0,0,0,0.3);
    transition: background 1.5s ease;
  }
  
  /* GÖKYÜZÜ RENKLERİ */
  .sky_morning { background: linear-gradient(to bottom, #81d4fa 0%, #e1f5fe 100%); }
  .sky_noon    { background: linear-gradient(to bottom, #29b6f6 0%, #b3e5fc 100%); }
  .sky_afternoon{ background: linear-gradient(to bottom, #ffb74d 0%, #fff9c4 100%); }
  .sky_sunset  { background: linear-gradient(to bottom, #ff7043 0%, #3e2723 100%); }

  /* GÜNEŞ YÖRÜNGESİ */
  #sun_pivot {
      position: absolute; bottom: -20%; left: 50%; width: 10px; height: 110%;
      transform-origin: bottom center; transition: transform 1s cubic-bezier(0.25, 1, 0.5, 1);
      z-index: 1; pointer-events: none;
  }
  .sp11_sun {
    position: absolute; top: 0; left: 50%; transform: translate(-50%, -50%);
    width: 80px; height: 80px;
    background: radial-gradient(circle, #fff 20%, #ffeb3b 100%);
    border-radius: 50%;
    box-shadow: 0 0 35px #ff9800, 0 0 70px #ff5722;
    transition: all 0.5s;
  }      
  .sun_hot { background: radial-gradient(circle, #fff 20%, #ffca28 100%); box-shadow: 0 0 45px #ff6f00; }
  .sun_setting { background: radial-gradient(circle, #fff 10%, #ff5722 100%); box-shadow: 0 0 30px #bf360c; transform: translate(-50%, -50%) scale(0.9); }

  /* Kuşlar & Efektler */
  .sp11_bird {
    position: absolute; width: 28px; height: 14px;
    border-top: 3px solid #333; border-right: 3px solid #333;
    border-radius: 50% 50% 0 0; transform: rotate(45deg); z-index: 2; opacity: 0.6;
  }
  .bird1 { top: 15%; left: -10%; animation: fly 25s linear infinite; }
  .bird2 { top: 25%; left: -10%; animation: fly 30s linear infinite 5s; width: 18px; height: 9px; }
  @keyframes fly {
    0% { left: -10%; transform: rotate(45deg) translateY(0); }
    50% { transform: rotate(45deg) translateY(-25px); }
    100% { left: 110%; transform: rotate(45deg) translateY(0); }
  }

  .sp11_sea {
    position: absolute; bottom: 0; width: 100%; height: 14%;
    background: rgba(0, 50, 90, 0.45); z-index: 2; overflow: hidden;
    border-top: 1px solid rgba(255,255,255,0.3);
  }
  .wave {
    position: absolute; bottom: 0; width: 200%; height: 100%;
    background: url('data:image/svg+xml;utf8,<svg viewBox="0 0 1200 120" xmlns="http://www.w3.org/2000/svg"><path d="M0,60 C300,100 600,0 1200,60 L1200,120 L0,120 Z" fill="rgba(255,255,255,0.2)"/></svg>') repeat-x;
    background-size: 50% 100%; animation: wave_move 12s linear infinite;
  }
  .wave:nth-child(2) { bottom: 8px; opacity: 0.6; animation: wave_move 8s linear infinite reverse; }
  @keyframes wave_move { 0% { transform: translateX(0); } 100% { transform: translateX(-50%); } }

  .sp11_cloud {
    position: absolute; background: rgba(255,255,255,0.6); border-radius: 50%;
    animation: sp11_float 80s linear infinite; z-index: 1; filter: blur(3px);
  }
  @keyframes sp11_float { from { transform: translateX(-200px); } to { transform: translateX(120vw); } }

  /* EKRANLAR */
  .sp11_screen {
    position: absolute; top: 0; left: 0; width: 100%; height: 100%;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    z-index: 100;
    overflow-y: auto; padding: 10px;
    animation: sp11_zoom 0.3s ease-out;
  }
  @keyframes sp11_zoom { from { transform: scale(0.98); opacity: 0; } to { transform: scale(1); opacity: 1; } }

  /* OYUN ALANI */
  #sp11_play_area { display: flex; width: 100%; height: 100%; align-items: center; z-index: 10; overflow: hidden; }
  .sp11_col { flex: 1.35; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 10px; z-index: 20; height:100%; }
  .sp11_ctrl { width: 96%; max-width: 580px; display: flex; flex-direction: column; height: 92%; justify-content: center; }
  
  .head_p1 {
    background: linear-gradient(135deg, #0284c7 0%, #0369a1 100%);
    color: white; padding: 18px; border-radius: 16px; min-height: 130px;
    display: flex; align-items: center; justify-content: center;
    box-shadow: 0 8px 20px rgba(2, 132, 199, 0.35); width: 100%;
    border: 2px solid rgba(255,255,255,0.4);
  }
  .head_p2 {
    background: linear-gradient(135deg, #dc2626 0%, #b91c1c 100%);
    color: white; padding: 18px; border-radius: 16px; min-height: 130px;
    display: flex; align-items: center; justify-content: center;
    box-shadow: 0 8px 20px rgba(220, 38, 38, 0.35); width: 100%;
    border: 2px solid rgba(255,255,255,0.4);
  }
  
  .sp11_q { font-size: 1.25rem; font-weight: 700; line-height: 1.35; text-align: center; }
  .sp11_options { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; width: 100%; margin-top: 16px; }

  /* ORTA SAHNE */
  #sp11_stage { flex: 0.65; height: 100%; display: flex; justify-content: center; align-items: flex-end; padding-top: 50px; }
  .sp11_lane { position: relative; width: 75px; height: 100%; margin: 0 4px; display: flex; justify-content: center; }
  .sp11_rope {
      width: 12px; height: 100%;
      background: repeating-linear-gradient(45deg, #8d6e63, #8d6e63 6px, #5d4037 6px, #5d4037 12px);
      z-index: 5; box-shadow: 2px 0 6px rgba(0,0,0,0.4); position: relative;
  }
  .sp11_flag { position: absolute; top: -36px; font-size: 28px; z-index: 1; filter: drop-shadow(2px 2px 4px rgba(0,0,0,0.3)); transition: opacity 0.3s; }
  
  /* Karakter */
  .sp11_char { width: 55px; height: 75px; position: absolute; transition: bottom 0.5s cubic-bezier(0.25, 1, 0.5, 1), left 0.5s ease-in-out; z-index: 20; }
  .sp11_char svg { width: 100%; height: 100%; overflow: visible; filter: drop-shadow(0 4px 6px rgba(0,0,0,0.35)); }
  .sp11_char.winner { z-index: 100; animation: char_celebrate 0.6s ease-in-out infinite alternate; }
  .sp11_char.winner::after {
      content: '🚩'; font-size: 36px; position: absolute; top: -22px; right: -18px;
      transform-origin: bottom left; animation: flag_wave 0.4s ease-in-out infinite alternate; filter: drop-shadow(0 0 10px gold);
  }
  @keyframes char_celebrate { from { transform: translateX(-50%) rotate(-5deg); } to { transform: translateX(-50%) rotate(5deg); } }
  @keyframes flag_wave { from { transform: rotate(-10deg); } to { transform: rotate(20deg); } }
  
  .confetti { position: absolute; width: 10px; height: 10px; animation: fall linear forwards; }
  @keyframes fall { to { transform: translateY(100vh) rotate(720deg); } }

  /* Responsive: Küçük ekranlar */
  @media (max-width: 900px) {
      #sp11_play_area { flex-direction: row; }
      .sp11_col { padding: 4px; flex: 1.2; }
      #sp11_stage { flex: 0.6; padding-top: 30px; }
      .sp11_q { font-size: 0.85rem; }
      .head_p1, .head_p2 { min-height: 80px; padding: 8px; }
      .sp11_options { gap: 6px; margin-top: 8px; }
      .sp11_lane { width: 40px; margin: 0; }
      .sp11_char { width: 34px; height: 48px; }
      .sp11_flag { font-size: 18px; top: -25px; }
  }
  @media (max-width: 767px) {
      #p_game { overflow-y: auto !important; display: flex !important; justify-content: flex-start !important; }
      #sp11_play_area { flex-direction: column; height: auto; min-height: 100%; align-items: stretch; gap: 8px; padding: 8px; overflow-y: auto; }
      #sp11_stage { order: -1; flex: none; width: 100%; height: 112px; padding-top: 18px; background: rgba(15,23,42,0.28); border-radius: 14px; border: 1px solid rgba(255,255,255,0.2); }
      .sp11_col { width: 100%; flex: none; height: auto; padding: 0; }
      .sp11_ctrl { width: 100%; max-width: none; height: auto; }
      .head_p1, .head_p2 { min-height: 62px; padding: 10px 12px; border-radius: 12px; }
      .sp11_q { font-size: 0.92rem; line-height: 1.3; }
      .sp11_options { grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 6px; }
      .sp11_lane { width: 64px; margin: 0 12px; }
      .sp11_char { width: 32px; height: 44px; }
      .sp11_flag { font-size: 16px; top: -20px; }
  }
`;

function ClimbingDuelBoard({
    gameState,
    setGameState,
    scores,
    p1Question,
    p2Question,
    checkAnswer,
    startGame,
    winnerText,
    containerClass,
    sunClass,
    sunRotation,
    confetti,
    backUrl,
    searchParams,
    user,
    router,
}: {
    gameState: 'loading' | 'home' | 'playing' | 'win' | 'error';
    setGameState: (s: 'loading' | 'home' | 'playing' | 'win' | 'error') => void;
    scores: { p1: number; p2: number };
    p1Question: Question | null;
    p2Question: Question | null;
    checkAnswer: (player: 1 | 2, choice: string) => void;
    startGame: () => void;
    winnerText: string;
    containerClass: string;
    sunClass: string;
    sunRotation: number;
    confetti: { id: number; left: number; bg: string; dur: number }[];
    backUrl: string;
    searchParams: any;
    user: any;
    router: any;
}) {
    const { theme } = useWordwall();

    const renderOptions = (player: 1 | 2) => {
        const question = player === 1 ? p1Question : p2Question;
        if (!question) return <div className="text-white text-center font-bold">Soru Yükleniyor...</div>;
        
        const isTF = question.type === 'Doğru/Yanlış' || question.type === 'tf';
        const options = isTF ? (question.options && question.options.length >= 2 ? question.options : ['Doğru', 'Yanlış']) : question.options;
        
        return options?.map((opt, idx) => (
            <button 
                key={`${player}-${idx}`} 
                className={cn(
                    "p-3 rounded-xl font-bold transition-all shadow-md flex items-center justify-center text-center cursor-pointer border-2 min-h-[60px] md:min-h-[75px] active:translate-y-1 hover:scale-[1.02] text-xs sm:text-sm md:text-base leading-snug",
                    theme.buttonIdle,
                    theme.cardText
                )} 
                onClick={() => checkAnswer(player, opt)}
            >
                {opt}
            </button>
        ));
    };

    return (
        <div id="sp11_container" className={containerClass}>
            <style jsx global>{GAME_STYLES}</style>

            {/* CONFETTI */}
            {confetti.map((c) => (
                <div key={c.id} className="confetti" style={{ left: `${c.left}%`, background: c.bg, animationDuration: `${c.dur}s`, top: '-10px' }} />
            ))}

            {/* GÜNEŞ SİSTEMİ */}
            <div id="sun_pivot" style={{ transform: `rotate(${sunRotation}deg)` }}>
                <div id="theSun" className={cn("sp11_sun", sunClass)}></div>
            </div>

            {/* ARKAPLAN EFEKTLERİ */}
            <div className="sp11_bird bird1"></div>
            <div className="sp11_bird bird2"></div>
            <div className="sp11_cloud" style={{ width: '80px', height: '80px', top: '10%', left: '-10%', borderRadius: '50%' }}></div>
            <div className="sp11_cloud" style={{ width: '100px', height: '60px', top: '20%', left: '-20%', animationDuration: '45s', borderRadius: '40%' }}></div>
            <div className="sp11_sea"><div className="wave"></div><div className="wave"></div></div>

            {/* EKRAN: GİRİŞ */}
            {gameState === 'home' && (
                <div className="sp11_screen">
                    <div className={cn("p-6 md:p-8 rounded-2xl border-2 shadow-2xl max-w-lg w-[95%] text-center backdrop-blur-md", theme.cardBg, theme.cardBorder, theme.cardText)}>
                        <div className="text-4xl md:text-5xl mb-3">🧗‍♂️ ⚡ 🧗‍♀️</div>
                        <h1 className="text-2xl md:text-3xl font-black mb-2">Tırmanma Yarışı</h1>
                        <p className={cn("text-sm md:text-base font-medium mb-6", theme.subText)}>
                            İki takımlı canlı sınıf düellosu! Zirveye ilk ulaşan takım kazanır.
                        </p>

                        <div className={cn("text-left p-4 rounded-xl border mb-6 text-sm md:text-base space-y-2", theme.subPanelBg, theme.cardBorder)}>
                            <p className="font-bold flex items-center gap-2">
                                <span>📋</span> <span>Yarış Kuralları:</span>
                            </p>
                            <ul className="space-y-1 text-xs md:text-sm pl-4 list-disc opacity-90">
                                <li>Mavi Takım (Sol) ve Kırmızı Takım (Sağ) aynı anda yarışır.</li>
                                <li>Her doğru cevap karakteri halatta yukarı tırmandırır.</li>
                                <li>Yanlış cevap aşağı kaydırır!</li>
                                <li>100 puana ulaşıp bayrağı kapan takım kazanır.</li>
                            </ul>
                        </div>

                        <Button 
                            className="w-full h-14 text-lg md:text-xl font-black rounded-xl shadow-lg bg-emerald-600 hover:bg-emerald-700 text-white gap-2 transition-transform active:scale-95" 
                            onClick={startGame}
                        >
                            <Play className="h-6 w-6 fill-current" /> YARIŞA BAŞLA
                        </Button>
                    </div>
                </div>
            )}

            {/* EKRAN: OYUN */}
            {gameState === 'playing' && (
                <div id="p_game" className="sp11_screen !justify-end !p-0 !overflow-hidden !block">
                    <div id="sp11_play_area">
                        
                        {/* SOL OYUNCU (MAVİ) */}
                        <div className="sp11_col">
                            <div className="sp11_ctrl">
                                <div className="head_p1">
                                    <div className="sp11_q px-2 text-white">{p1Question?.text || (p1Question as any)?.question || ''}</div>
                                </div>
                                <div className="sp11_options">{renderOptions(1)}</div>
                            </div>
                        </div>

                        {/* ORTA SAHNE */}
                        <div id="sp11_stage">
                            {/* Kulvar 1 (Mavi) */}
                            <div className="sp11_lane">
                                <div className={cn("sp11_flag", scores.p1 >= 100 ? "opacity-0" : "opacity-100")}>🚩</div>
                                <div className="sp11_rope"></div>
                                <div id="c1" className={cn("sp11_char", scores.p1 >= 100 && "winner")} 
                                     style={{ 
                                         bottom: `${Math.min(scores.p1, 95) * 0.9}%`, 
                                         left: '50%',
                                         transform: 'translateX(-50%)' 
                                     }}>
                                    <svg viewBox="0 0 100 130">
                                        <g display={scores.p1 > 0 && scores.p1 < 100 ? "block" : "none"}>
                                            <path d="M30 50 L 50 20" stroke="#ffcc80" strokeWidth="10" strokeLinecap="round" />
                                            <path d="M70 50 L 50 30" stroke="#ffcc80" strokeWidth="10" strokeLinecap="round" />
                                            <path d="M35 100 L 45 115" stroke="#333" strokeWidth="10" strokeLinecap="round" />
                                            <path d="M65 100 L 55 115" stroke="#333" strokeWidth="10" strokeLinecap="round" />
                                            <rect x="25" y="45" width="50" height="55" rx="8" fill="#0284c7" />
                                            <rect x="25" y="90" width="50" height="15" fill="#1e293b" />
                                            <circle cx="50" cy="25" r="20" fill="#ffcc80" />
                                            <circle cx="50" cy="22" r="20" fill="#3e2723" />
                                        </g>
                                        <g display={scores.p1 === 0 || scores.p1 >= 100 ? "block" : "none"}>
                                            <path d="M10 55 L 30 45" stroke="#ffcc80" strokeWidth="10" strokeLinecap="round" />
                                            <path d="M90 55 L 70 45" stroke="#ffcc80" strokeWidth="10" strokeLinecap="round" />
                                            <path d="M35 100 L 35 125" stroke="#333" strokeWidth="10" strokeLinecap="round" />
                                            <path d="M65 100 L 65 125" stroke="#333" strokeWidth="10" strokeLinecap="round" />
                                            <rect x="25" y="45" width="50" height="55" rx="8" fill="#0284c7" />
                                            <rect x="25" y="90" width="50" height="15" fill="#1e293b" />
                                            <circle cx="50" cy="25" r="20" fill="#ffcc80" />
                                            <circle cx="42" cy="25" r="2" fill="#333"/> <circle cx="58" cy="25" r="2" fill="#333"/>
                                            <path d="M45 35 Q 50 40 55 35" stroke="#333" strokeWidth="2" fill="none"/>
                                        </g>
                                    </svg>
                                </div>
                            </div>

                            {/* Kulvar 2 (Kırmızı) */}
                            <div className="sp11_lane">
                                <div className={cn("sp11_flag", scores.p2 >= 100 ? "opacity-0" : "opacity-100")}>🚩</div>
                                <div className="sp11_rope"></div>
                                <div id="c2" className={cn("sp11_char", scores.p2 >= 100 && "winner")} 
                                     style={{ 
                                         bottom: `${Math.min(scores.p2, 95) * 0.9}%`, 
                                         left: '50%',
                                         transform: 'translateX(-50%)' 
                                     }}>
                                    <svg viewBox="0 0 100 130">
                                         <g display={scores.p2 > 0 && scores.p2 < 100 ? "block" : "none"}>
                                            <path d="M30 50 L 50 20" stroke="#ffcc80" strokeWidth="10" strokeLinecap="round" />
                                            <path d="M70 50 L 50 30" stroke="#ffcc80" strokeWidth="10" strokeLinecap="round" />
                                            <path d="M35 100 L 45 115" stroke="#333" strokeWidth="10" strokeLinecap="round" />
                                            <path d="M65 100 L 55 115" stroke="#333" strokeWidth="10" strokeLinecap="round" />
                                            <rect x="25" y="45" width="50" height="55" rx="8" fill="#dc2626" />
                                            <rect x="25" y="90" width="50" height="15" fill="#1e293b" />
                                            <circle cx="50" cy="25" r="20" fill="#ffcc80" />
                                            <circle cx="50" cy="22" r="20" fill="#3e2723" />
                                        </g>
                                        <g display={scores.p2 === 0 || scores.p2 >= 100 ? "block" : "none"}>
                                            <path d="M10 55 L 30 45" stroke="#ffcc80" strokeWidth="10" strokeLinecap="round" />
                                            <path d="M90 55 L 70 45" stroke="#ffcc80" strokeWidth="10" strokeLinecap="round" />
                                            <path d="M35 100 L 35 125" stroke="#333" strokeWidth="10" strokeLinecap="round" />
                                            <path d="M65 100 L 65 125" stroke="#333" strokeWidth="10" strokeLinecap="round" />
                                            <rect x="25" y="45" width="50" height="55" rx="8" fill="#dc2626" />
                                            <rect x="25" y="90" width="50" height="15" fill="#1e293b" />
                                            <circle cx="50" cy="25" r="20" fill="#ffcc80" />
                                            <circle cx="42" cy="25" r="2" fill="#333"/> <circle cx="58" cy="25" r="2" fill="#333"/>
                                            <path d="M45 35 Q 50 40 55 35" stroke="#333" strokeWidth="2" fill="none"/>
                                        </g>
                                    </svg>
                                </div>
                            </div>
                        </div>

                        {/* SAĞ OYUNCU (KIRMIZI) */}
                        <div className="sp11_col">
                            <div className="sp11_ctrl">
                                <div className="head_p2">
                                    <div className="sp11_q px-2 text-white">{p2Question?.text || (p2Question as any)?.question || ''}</div>
                                </div>
                                <div className="sp11_options">{renderOptions(2)}</div>
                            </div>
                        </div>

                    </div>
                </div>
            )}

            {/* EKRAN: SONUÇ */}
            {gameState === 'win' && (
                <div className="sp11_screen">
                    <div className={cn("p-8 rounded-2xl border-2 shadow-2xl max-w-md w-[95%] text-center backdrop-blur-md", theme.cardBg, theme.cardBorder, theme.cardText)}>
                        <Trophy className="h-16 w-16 mx-auto text-amber-400 animate-bounce mb-3" />
                        <h2 className="text-2xl md:text-3xl font-black mb-1">YARIŞ BİTTİ!</h2>
                        <h3 className="text-xl md:text-2xl font-black text-amber-500 mb-6">{winnerText} Kazandı!</h3>
                        
                        <div className="grid grid-cols-2 gap-3 mb-6">
                            <div className={cn("p-3 rounded-xl border text-center", theme.subPanelBg, theme.cardBorder)}>
                                <span className="text-xs font-semibold block text-sky-500">Mavi Takım</span>
                                <span className="text-2xl font-black">{scores.p1}</span>
                            </div>
                            <div className={cn("p-3 rounded-xl border text-center", theme.subPanelBg, theme.cardBorder)}>
                                <span className="text-xs font-semibold block text-rose-500">Kırmızı Takım</span>
                                <span className="text-2xl font-black">{scores.p2}</span>
                            </div>
                        </div>

                        <div className="flex flex-col gap-2.5 w-full">
                            <Button 
                                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-12 rounded-xl text-base w-full shadow-md" 
                                onClick={startGame}
                            >
                                <RefreshCw className="mr-2 h-4 w-4"/> Tekrar Oyna
                            </Button>
                            <div className="grid grid-cols-2 gap-2">
                                <Button 
                                    variant="outline" 
                                    className={cn("h-10 text-xs font-semibold rounded-xl border", theme.cardBorder, theme.cardText)} 
                                    onClick={() => router.push(getGameBackUrl({ user, searchParams, defaultBackUrl: '/' }))}
                                >
                                    <Layers className="mr-1.5 h-3.5 w-3.5"/> Konu Seç
                                </Button>
                                <Button 
                                    variant="outline" 
                                    className={cn("h-10 text-xs font-semibold rounded-xl border", theme.cardBorder, theme.cardText)} 
                                    onClick={() => router.push(getGameBackUrl({ user, searchParams, defaultBackUrl: '/' }))}
                                >
                                    <LayoutDashboard className="mr-1.5 h-3.5 w-3.5"/> {user?.role === 'teacher' || user?.role === 'superadmin' ? 'Atölye' : 'Panel'}
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function ClimbingDuelGameContent() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const { user } = useAuth();
    const backUrl = getGameBackUrl({ user, searchParams, defaultBackUrl: '/' });
    const topicName = searchParams.get('topicName') || searchParams.get('title') || undefined;

    // --- STATE ---
    const [gameState, setGameState] = useState<'loading' | 'home' | 'playing' | 'win' | 'error'>('loading');
    const [questions, setQuestions] = useState<Question[]>([]);
    const [error, setError] = useState<string|null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const isRaceEndedRef = useRef(false);

    // Oyun Mantığı
    const [scores, setScores] = useState({ p1: 0, p2: 0 });
    const [p1Question, setP1Question] = useState<Question | null>(null);
    const [p2Question, setP2Question] = useState<Question | null>(null);
    const [winnerText, setWinnerText] = useState('');

    // Görseller
    const [sunRotation, setSunRotation] = useState(-90);
    const [containerClass, setContainerClass] = useState('sky_morning');
    const [sunClass, setSunClass] = useState('');
    const [confetti, setConfetti] = useState<{id: number, left: number, bg: string, dur: number}[]>([]);
    
    // Ses
    const audioCtxRef = useRef<AudioContext | null>(null);

    const initAudio = () => {
        if (!audioCtxRef.current && typeof window !== 'undefined') {
            const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
            audioCtxRef.current = new AudioCtx();
        }
        if (audioCtxRef.current?.state === 'suspended') {
            audioCtxRef.current.resume();
        }
    };

    const playTone = (freq: number, type: OscillatorType, duration: number, vol = 0.1) => {
        if (!audioCtxRef.current) return;
        try {
            const osc = audioCtxRef.current.createOscillator();
            const gain = audioCtxRef.current.createGain();
            osc.type = type;
            osc.frequency.value = freq;
            osc.connect(gain);
            gain.connect(audioCtxRef.current.destination);
            osc.start();
            gain.gain.setValueAtTime(vol, audioCtxRef.current.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, audioCtxRef.current.currentTime + duration);
            osc.stop(audioCtxRef.current.currentTime + duration);
        } catch (e) { console.error("Audio Play Error", e); }
    };

    const sfxCorrect = () => { playTone(600, 'sine', 0.6, 0.2); setTimeout(() => playTone(900, 'sine', 0.8, 0.1), 100); };
    const sfxWrong = () => { playTone(150, 'triangle', 0.3, 0.2); };
    const sfxWin = () => { 
        let notes = [523, 659, 783, 1046]; 
        notes.forEach((n, i) => setTimeout(() => playTone(n, 'sine', 0.4, 0.2), i * 150)); 
    };

    // --- DATA FETCHING ---
    const fetchGameData = useCallback(async () => {
        setIsLoading(true);
        try {
            const params = {
                courseId: searchParams.get('courseId') || undefined,
                unitId: searchParams.get('unitId') || undefined,
                topicId: searchParams.get('topicId') || undefined,
                questionCount: 50,
                questionTypes: ['Çoktan Seçmeli', 'Doğru/Yanlış']
            };
            const result = await getClimbingDuelQuestions(params);
            if (result.error) throw new Error(result.error);
            const resultQuestions = result.questions || [];

            if (resultQuestions.length < 5) {
                setError("Bu oyun için en az 5 soru gerekli.");
                setGameState('error');
            } else {
                setQuestions(resultQuestions);
                setGameState('home');
            }
        } catch (err: any) {
            setError(err.message || "Veri yüklenemedi.");
        } finally {
            setIsLoading(false);
        }
    }, [searchParams]);

    useEffect(() => {
        fetchGameData();
    }, [fetchGameData]);

    const p1LockedRef = useRef(false);
    const p2LockedRef = useRef(false);

    // --- OYUN MANTIK ---
    const askQuestion = (player: 1 | 2) => {
        if (questions.length === 0) return;
        const randomQ = questions[Math.floor(Math.random() * questions.length)];
        
        const isMCQ = randomQ.type === 'Çoktan Seçmeli' || randomQ.type === 'mcq';
        const shuffledOptions = isMCQ && randomQ.options 
            ? [...randomQ.options].sort(() => 0.5 - Math.random()) 
            : randomQ.options;

        const questionWithOptions = {
            ...randomQ,
            options: shuffledOptions
        };

        if (player === 1) {
            p1LockedRef.current = false;
            setP1Question(questionWithOptions);
        } else {
            p2LockedRef.current = false;
            setP2Question(questionWithOptions);
        }
    };

    const startGame = useCallback(() => {
        if (questions.length < 1) return;
        p1LockedRef.current = false;
        p2LockedRef.current = false;
        setScores({ p1: 0, p2: 0 });
        setConfetti([]);
        isRaceEndedRef.current = false;
        setGameState('playing');
        initAudio();
        askQuestion(1);
        askQuestion(2);
        updateSun(0);
    }, [questions]);

    const checkAnswer = (player: 1 | 2, choice: string) => {
        if (gameState !== 'playing' || isRaceEndedRef.current) return;
        const playerLockRef = player === 1 ? p1LockedRef : p2LockedRef;
        if (playerLockRef.current) return;

        const question = player === 1 ? p1Question : p2Question;
        if (!question) return;

        const isTF = question.type === 'Doğru/Yanlış' || question.type === 'tf';
        const expectedCorrect =
            typeof question.correctAnswer === 'string' && question.correctAnswer.trim().length > 0
                ? question.correctAnswer
                : (typeof (question as any).correctAnswerIndex === 'number' && question.options?.[(question as any).correctAnswerIndex]) || '';

        const normChoice = choice.trim().toLocaleLowerCase('tr-TR');
        const normExpected = expectedCorrect.trim().toLocaleLowerCase('tr-TR');

        let isCorrect = false;
        if (isTF) {
            isCorrect = (normChoice === 'doğru' && (question.isTrue === true || normExpected === 'doğru' || normExpected === 'true')) ||
                        (normChoice === 'yanlış' && (question.isTrue === false || normExpected === 'yanlış' || normExpected === 'false')) ||
                        (normExpected.length > 0 && normChoice === normExpected);
        } else {
            isCorrect = normExpected.length > 0 && normChoice === normExpected;
        }

        const key = player === 1 ? 'p1' : 'p2';

        if (isCorrect) {
            playerLockRef.current = true;
            sfxCorrect();
            setScores((prev) => {
                const updatedScore = Math.min(100, prev[key] + 10);
                const next = { ...prev, [key]: updatedScore };
                updateSun(Math.max(next.p1, next.p2));
                if (updatedScore >= 100) {
                    celebrateWin(player);
                } else {
                    setTimeout(() => askQuestion(player), 400);
                }
                return next;
            });
        } else {
            sfxWrong();
            setScores((prev) => {
                const updatedScore = Math.max(0, prev[key] - 10);
                const next = { ...prev, [key]: updatedScore };
                updateSun(Math.max(next.p1, next.p2));
                return next;
            });
        }
    };

    const updateSun = (maxScore: number) => {
        const rotation = (maxScore * 1.8) - 90;
        setSunRotation(rotation);

        if (maxScore < 30) { setContainerClass('sky_morning'); setSunClass(''); }
        else if (maxScore < 70) { setContainerClass('sky_noon'); setSunClass('sun_hot'); }
        else if (maxScore < 90) { setContainerClass('sky_afternoon'); setSunClass('sun_hot'); }
        else { setContainerClass('sky_sunset'); setSunClass('sun_setting'); }
    };

    const celebrateWin = (player: 1 | 2) => {
        if (isRaceEndedRef.current) return;
        isRaceEndedRef.current = true;
        sfxWin();
        triggerConfetti();
        setWinnerText(player === 1 ? "Mavi Takım" : "Kırmızı Takım");
        setTimeout(() => setGameState('win'), 2500);
    };

    const triggerConfetti = () => {
        const colors = ['#f44336','#2196F3','#FFEB3B','#4CAF50','#FF9800','#9C27B0'];
        const newConfetti = Array.from({ length: 80 }).map((_, i) => ({
            id: i,
            left: Math.random() * 100,
            bg: colors[Math.floor(Math.random() * colors.length)],
            dur: Math.random() * 2 + 2
        }));
        setConfetti(newConfetti);
    };

    if (isLoading) {
        return <GameStatusScreen variant="loading" message="Tırmanma Yarışı hazırlanıyor..." backUrl={backUrl} />;
    }
    if (error) {
        return <GameStatusScreen variant="error" message={error} backUrl={backUrl} onRetry={() => window.location.reload()} />;
    }

    if (gameState === 'home') {
        return (
            <GameStartScreen
                title="Tırmanma Yarışı"
                subtitle={topicName || "İki Kişilik Zirve Düellosu"}
                description="İki takımlı canlı yarışma! Zirveye ilk ulaşan takım kazanır."
                icon={<Trophy className="w-8 h-8" />}
                accentGradient="from-sky-500 to-emerald-600"
                backUrl={backUrl}
                rules={[
                    'Mavi Takım (Sol) ve Kırmızı Takım (Sağ) aynı anda yarışır.',
                    'Her doğru cevap karakteri halatta yukarı tırmandırır.',
                    'Yanlış cevap aşağı kaydırır!',
                    '100 puana ulaşıp bayrağı kapan takım kazanır.',
                ]}
                primaryActionLabel="Yarışa Başla"
                onStart={startGame}
            />
        );
    }

    if (gameState === 'win') {
        const blueWon = scores.p1 >= scores.p2;
        return (
            <GameEndScreen
                customTitle={`${winnerText} Kazandı!`}
                customMessage="Zirveye ilk ulaşan takım yarışı kazandı!"
                teamResults={[
                    { name: 'Mavi Takım', score: scores.p1, isWinner: blueWon },
                    { name: 'Kırmızı Takım', score: scores.p2, isWinner: !blueWon },
                ]}
                onRestart={startGame}
                backUrl={backUrl}
            />
        );
    }

    return (
        <WordwallShell
            title="Tırmanma Yarışı"
            subtitle={topicName || "İki Kişilik Zirve Düellosu"}
            score={Math.max(scores.p1, scores.p2)}
            isTeamScore={true}
            backUrl={backUrl}
            isFinished={false}
            fitToScreen={true}
            contentClassName="w-full h-full min-h-0 overflow-hidden relative flex flex-col p-1 sm:p-2"
        >
            <ClimbingDuelBoard
                gameState={gameState}
                setGameState={setGameState}
                scores={scores}
                p1Question={p1Question}
                p2Question={p2Question}
                checkAnswer={checkAnswer}
                startGame={startGame}
                winnerText={winnerText}
                containerClass={containerClass}
                sunClass={sunClass}
                sunRotation={sunRotation}
                confetti={confetti}
                backUrl={backUrl}
                searchParams={searchParams}
                user={user}
                router={router}
            />
        </WordwallShell>
    );
}

export default function SmartboardClimbingDuelPage() {
    return (
        <Suspense fallback={<GameStatusScreen variant="loading" message="Tırmanma Yarışı yükleniyor..." />}>
            <AuthGuard role={['teacher', 'superadmin']}>
                <ClimbingDuelGameContent />
            </AuthGuard>
        </Suspense>
    );
}