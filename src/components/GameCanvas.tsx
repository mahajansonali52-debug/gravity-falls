import React, { useEffect, useRef } from 'react';
import { GameEngine } from '../lib/GameEngine';

interface GameCanvasProps {
  onScoreUpdate: (score: number) => void;
  onGameOver: (finalScore: number) => void;
  isGameOver: boolean;
  isPlaying: boolean;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({ 
  onScoreUpdate, 
  onGameOver,
  isGameOver,
  isPlaying 
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);

  // Initialize engine once
  useEffect(() => {
    if (!canvasRef.current) return;

    engineRef.current = new GameEngine(canvasRef.current, (eventName, data) => {
      if (eventName === 'score') {
        onScoreUpdate(data);
      } else if (eventName === 'gameover') {
        onGameOver(data);
      }
    });

    return () => {
      engineRef.current?.destroy();
    };
  }, []); // Run once on mount

  // Watch for state changes and start game
  useEffect(() => {
    if (isPlaying && !isGameOver && engineRef.current) {
       engineRef.current.start();
    }
  }, [isPlaying, isGameOver]);

  const handleInteraction = (e: React.MouseEvent | React.TouchEvent) => {
    // Only capture interaction if the tap target is NOT a button
    const target = e.target as HTMLElement;
    if (target.tagName.toLowerCase() === 'button') {
      return;
    }

    e.preventDefault(); // Stop scrolling/zoom

    if (isPlaying && !isGameOver && engineRef.current) {
      engineRef.current.flipGravity();
    }
  };

  return (
    <div 
      className="absolute inset-0 w-full h-full touch-none"
      onPointerDown={handleInteraction}
      style={{ userSelect: 'none' }}
    >
      <canvas 
        ref={canvasRef} 
        className="w-full h-full block"
      />
    </div>
  );
};
