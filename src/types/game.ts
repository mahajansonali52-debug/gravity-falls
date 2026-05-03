export const THEME = {
  bg: '#020617', // slate-950
  player: '#22d3ee', // cyan-400
  obstacleTop: '#f43f5e', // rose-500
  obstacleBottom: '#d946ef', // fuchsia-500
  trail: 'rgba(34, 211, 238, 0.4)',
  textScoreBg: 'rgba(255, 255, 255, 0.03)',
  particles: '#e2e8f0', // slate-200
};

export type GameState = 'MENU' | 'PLAYING' | 'GAME_OVER';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface Obstacle {
  x: number;
  y: number;
  w: number;
  h: number;
  isTop: boolean;
  passed: boolean;
}

export interface Player {
  x: number;
  y: number;
  size: number;
  vy: number;
  gravity: number;
  flipCount: number;
}
