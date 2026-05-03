import { useState, useEffect } from 'react';
import { GameCanvas } from './components/GameCanvas';
import { THEME, GameState } from './types/game';
import { Trophy, Play, RotateCcw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { audio } from './lib/audio';

export default function App() {
  const [gameState, setGameState] = useState<GameState>('MENU');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [lastScore, setLastScore] = useState(0);

  // Load high score on mount
  useEffect(() => {
    const saved = localStorage.getItem('gravityFlipHighScore');
    if (saved) {
      setHighScore(parseInt(saved, 10));
    }
    
    // Stop BGM if component unmounts
    return () => audio.stopBgm();
  }, []);

  const startGame = () => {
    // Initialize audio context on first user interaction
    audio.init();
    audio.startBgm();
    
    setScore(0);
    setGameState('PLAYING');
  };

  const handleGameOver = (finalScore: number) => {
    setLastScore(finalScore);
    setHighScore(prev => {
      const newHigh = Math.max(prev, finalScore);
      localStorage.setItem('gravityFlipHighScore', newHigh.toString());
      return newHigh;
    });
    setGameState('GAME_OVER');
  };

  return (
    <div 
      className="relative w-full h-[100dvh] overflow-hidden bg-slate-950 font-sans"
      style={{ backgroundColor: THEME.bg }}
    >
      <GameCanvas 
        isPlaying={gameState === 'PLAYING'} 
        isGameOver={gameState === 'GAME_OVER'}
        onScoreUpdate={setScore} 
        onGameOver={handleGameOver} 
      />

      {/* Game UI Layer */}
      <AnimatePresence>
        {gameState === 'PLAYING' && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute top-0 left-0 right-0 p-6 flex justify-between items-start pointer-events-none"
          >
            <div className="flex flex-col">
              <span className="text-slate-400 text-sm font-semibold tracking-widest uppercase">Score</span>
              <motion.span 
                key={score} // Forces re-animation on score jump if desired
                initial={{ scale: 1.2 }}
                animate={{ scale: 1 }}
                className="text-white text-4xl font-bold font-mono tracking-tighter"
              >
                {score}
              </motion.span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Menu Overlay */}
      <AnimatePresence>
        {(gameState === 'MENU' || gameState === 'GAME_OVER') && (
          <motion.div 
            initial={{ opacity: 0, backdropFilter: 'blur(0px)' }}
            animate={{ opacity: 1, backdropFilter: 'blur(4px)' }}
            exit={{ opacity: 0, backdropFilter: 'blur(0px)' }}
            className="absolute inset-0 z-10 flex flex-col items-center justify-center p-6 bg-slate-950/60 transition-colors"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-slate-900 border border-slate-800 p-8 rounded-3xl shadow-2xl w-full max-w-sm flex flex-col items-center text-center backdrop-blur-xl"
            >
              {gameState === 'MENU' ? (
                <>
                  <div className="w-16 h-16 bg-cyan-400 rounded-xl mb-6 shadow-[0_0_30px_rgba(34,211,238,0.5)] animate-pulse" />
                  <h1 className="text-3xl font-extrabold text-white mb-2 tracking-tight">Gravity Flip</h1>
                  <p className="text-slate-400 text-sm mb-8 leading-relaxed">
                    Tap anywhere to reverse gravity and dodge the neon walls.
                  </p>
                </>
              ) : (
                <>
                  <h2 className="text-3xl font-extrabold text-rose-500 mb-2">CRASHED!</h2>
                  
                  <div className="w-full flex justify-between px-4 py-6 bg-slate-950 rounded-2xl mb-8 mt-4">
                    <div className="flex flex-col">
                      <span className="text-slate-500 text-xs font-semibold tracking-wider uppercase mb-1">Score</span>
                      <span className="text-white text-4xl font-mono">{lastScore}</span>
                    </div>
                    <div className="w-px bg-slate-800" />
                    <div className="flex flex-col text-right">
                      <span className="text-slate-500 flex items-center justify-end gap-1 text-xs font-semibold tracking-wider uppercase mb-1">
                        <Trophy size={12} /> Best
                      </span>
                      <span className="text-cyan-400 text-4xl font-mono">{highScore}</span>
                    </div>
                  </div>
                </>
              )}

              <button
                onClick={startGame}
                className="w-full relative group"
              >
                <div className="absolute inset-0 bg-cyan-400 blur-md opacity-30 group-hover:opacity-70 transition-opacity rounded-xl" />
                <div className="relative w-full py-4 bg-cyan-400 hover:bg-cyan-300 active:scale-95 transition-all text-slate-950 font-bold rounded-xl flex items-center justify-center gap-2 text-lg">
                  {gameState === 'MENU' ? (
                    <><Play fill="currentColor" size={20} /> Play Now</>
                  ) : (
                    <><RotateCcw size={20} /> Play Again</>
                  )}
                </div>
              </button>
            </motion.div>
            
            {gameState === 'MENU' && highScore > 0 && (
              <motion.div 
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}
                className="mt-8 flex items-center gap-2 text-slate-400 font-semibold uppercase tracking-widest text-sm"
              >
                <Trophy size={16} className="text-yellow-500" /> 
                High Score: {highScore}
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
