import { THEME, Particle, Obstacle, Player } from '../types/game';
import { audio } from './audio';

type EventCallback = (eventName: 'score' | 'gameover', data?: any) => void;

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private animationId: number = 0;
  private lastTime: number = 0;
  private onEvent: EventCallback;

  // Game configuration & scaling
  private baseWidth = 400; // Expected logical width
  private scale = 1;

  // State
  private isRunning: boolean = false;
  public score: number = 0;
  private speedX: number = 0.35; // base speed
  private baseGravity: number = 0.0018; 
  private jumpBoost: number = 0.2; // Extra speed push when flipping

  private player: Player;
  private obstacles: Obstacle[] = [];
  private particles: Particle[] = [];
  
  // For trail effect
  private playerHistory: {x: number, y: number}[] = [];

  private nextObstacleDist: number = 0;
  private accumulator: number = 0;

  constructor(canvas: HTMLCanvasElement, onEvent: EventCallback) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.onEvent = onEvent;

    this.player = this.getInitialPlayer();
    this.resize();
    window.addEventListener('resize', this.resize);
  }

  public destroy() {
    this.stop();
    window.removeEventListener('resize', this.resize);
  }

  private resize = () => {
    const parent = this.canvas.parentElement;
    if (parent) {
      this.canvas.width = parent.clientWidth;
      this.canvas.height = parent.clientHeight;
      this.scale = this.canvas.width / this.baseWidth;
    }
  };

  private getInitialPlayer(): Player {
    return {
      x: 100, // Logical X
      y: 100,
      size: 24,
      vy: 0,
      gravity: this.baseGravity,
      flipCount: 0,
    };
  }

  public start() {
    this.player = this.getInitialPlayer();
    this.player.y = this.canvas.height / 2; // start in middle
    this.obstacles = [];
    this.particles = [];
    this.playerHistory = [];
    this.score = 0;
    this.speedX = 0.4; // Initial logical pixels per ms
    this.nextObstacleDist = 500; // Distance to first obstacle
    this.isRunning = true;
    this.lastTime = performance.now();
    this.onEvent('score', this.score);
    this.loop(this.lastTime);
  }

  public stop() {
    this.isRunning = false;
    if (this.animationId) cancelAnimationFrame(this.animationId);
    audio.stopBgm();
  }

  public flipGravity() {
    if (!this.isRunning) return;
    
    // Reverse gravity signature
    this.player.gravity = -this.player.gravity;
    
    // Give a slight velocity boost in the new direction
    this.player.vy = this.player.gravity > 0 ? this.jumpBoost : -this.jumpBoost;
    this.player.flipCount++;
    
    audio.playFlip(this.player.gravity > 0);
    this.addParticles(this.player.x, this.player.y, 10, THEME.player);
  }

  private addParticles(x: number, y: number, count: number, color: string) {
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 0.3;
        this.particles.push({
            x, y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 1,
            maxLife: 400 + Math.random() * 400,
            color,
            size: 2 + Math.random() * 4
        });
    }
  }

  private update(dt: number) {
    // 1. Update difficulty (speed increases slowly)
    const currentSpeed = this.speedX + (this.score * 0.005);
    const speedMult = this.scale;

    // 2. Physics Update (Player)
    this.player.vy += this.player.gravity * dt;
    // Terminal velocity
    if (this.player.vy > 0.8) this.player.vy = 0.8;
    if (this.player.vy < -0.8) this.player.vy = -0.8;
    
    this.player.y += this.player.vy * dt;

    const scaledPlayerSize = this.player.size * this.scale;
    const scaledPlayerX = this.player.x * this.scale;

    // 3. Floor/Ceiling collisions
    if (this.player.y > this.canvas.height - scaledPlayerSize) {
      if (this.player.vy > 0) this.player.vy = 0;
      this.player.y = this.canvas.height - scaledPlayerSize;
      
      // Add dust effect if hit hard
      if (this.player.gravity > 0 && Math.random() > 0.8) {
         this.addParticles(scaledPlayerX + scaledPlayerSize/2, this.canvas.height, 2, THEME.particles);
      }
    } else if (this.player.y < 0) {
      if (this.player.vy < 0) this.player.vy = 0;
      this.player.y = 0;
      
      if (this.player.gravity < 0 && Math.random() > 0.8) {
         this.addParticles(scaledPlayerX + scaledPlayerSize/2, 0, 2, THEME.particles);
      }
    }

    // Update history for trail
    this.playerHistory.push({ x: scaledPlayerX, y: this.player.y });
    if (this.playerHistory.length > 15) {
      this.playerHistory.shift();
    }

    // 4. Update Obstacles
    let distanceMoved = currentSpeed * dt * speedMult;
    
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      obs.x -= distanceMoved;

      // Check collision
      const isColliding = 
        scaledPlayerX < obs.x + obs.w && 
        scaledPlayerX + scaledPlayerSize > obs.x &&
        this.player.y < obs.y + obs.h && 
        this.player.y + scaledPlayerSize > obs.y;

      // Add a slight tolerance (hitbox smaller than visual)
      const hitBoxShrink = 4 * this.scale;
      const isTrueColliding = 
        scaledPlayerX + hitBoxShrink < obs.x + obs.w && 
        scaledPlayerX + scaledPlayerSize - hitBoxShrink > obs.x &&
        this.player.y + hitBoxShrink < obs.y + obs.h && 
        this.player.y + scaledPlayerSize - hitBoxShrink > obs.y;

      if (isTrueColliding) {
        audio.playCrash();
        this.addParticles(scaledPlayerX, this.player.y, 40, THEME.player);
        this.addParticles(obs.x, obs.y + obs.h/2, 20, obs.isTop ? THEME.obstacleTop : THEME.obstacleBottom);
        this.runGameOver();
        return;
      }

      // Check score
      if (!obs.passed && obs.x + obs.w < scaledPlayerX) {
        obs.passed = true;
        this.score++;
        audio.playScore();
        audio.updateTempo(this.score);
        this.onEvent('score', this.score);
      }

      // Remove off-screen
      if (obs.x + obs.w < 0) {
        this.obstacles.splice(i, 1);
      }
    }

    // 5. Spawn logic
    this.nextObstacleDist -= distanceMoved;
    if (this.nextObstacleDist <= 0) {
      this.spawnObstacle();
      
      // Calculate dynamic gap so obstacles aren't impossible
      // The faster the speed, the wider the gap must be to allow dropping
      const distanceNeededToCrossScreen = Math.abs((this.canvas.height / 0.5)); // rough estimate
      const minGap = 200 * this.scale;
      const maxGap = 450 * this.scale;
      this.nextObstacleDist = minGap + Math.random() * (maxGap - minGap);
    }

    // 6. Update Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  private spawnObstacle() {
    const isTop = Math.random() > 0.5;
    const width = (30 + Math.random() * 40) * this.scale;
    const minHeight = this.canvas.height * 0.2;
    const maxHeight = this.canvas.height * 0.65;
    const height = minHeight + Math.random() * (maxHeight - minHeight);

    this.obstacles.push({
      x: this.canvas.width,
      y: isTop ? 0 : this.canvas.height - height,
      w: width,
      h: height,
      isTop,
      passed: false
    });
  }

  private runGameOver() {
    this.isRunning = false;
    audio.stopBgm();
    // Draw final state once
    this.draw();
    this.onEvent('gameover', this.score);
  }

  private draw() {
    // Fill background
    this.ctx.fillStyle = THEME.bg;
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Draw background score
    this.ctx.fillStyle = THEME.textScoreBg;
    this.ctx.font = `bold ${Math.floor(this.canvas.height * 0.4)}px sans-serif`;
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText(this.score.toString(), this.canvas.width / 2, this.canvas.height / 2);

    // Draw Particles
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      this.ctx.fillStyle = p.color;
      this.ctx.globalAlpha = alpha;
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, p.size * this.scale, 0, Math.PI * 2);
      this.ctx.fill();
    }
    this.ctx.globalAlpha = 1.0;

    // Draw Player Trail
    if (this.playerHistory.length > 0) {
      this.ctx.beginPath();
      // start at oldest points
      for (let i = 0; i < this.playerHistory.length; i++) {
        const pt = this.playerHistory[i];
        const halfSize = (this.player.size * this.scale) / 2;
        if (i === 0) {
          this.ctx.moveTo(pt.x + halfSize, pt.y + halfSize);
        } else {
          this.ctx.lineTo(pt.x + halfSize, pt.y + halfSize);
        }
      }
      const ptx = (this.player.x * this.scale) + (this.player.size * this.scale) / 2;
      const pty = this.player.y + (this.player.size * this.scale) / 2;
      this.ctx.lineTo(ptx, pty);

      this.ctx.strokeStyle = THEME.trail;
      this.ctx.lineWidth = this.player.size * this.scale;
      this.ctx.lineCap = 'round';
      this.ctx.lineJoin = 'round';
      this.ctx.stroke();
    }

    // Draw Obstacles
    for (const obs of this.obstacles) {
      // Glow effect
      this.ctx.shadowColor = obs.isTop ? THEME.obstacleTop : THEME.obstacleBottom;
      this.ctx.shadowBlur = 15;
      
      this.ctx.fillStyle = obs.isTop ? THEME.obstacleTop : THEME.obstacleBottom;
      
      const rx = 8; // Border radius
      this.ctx.beginPath();
      if (obs.isTop) {
        this.ctx.roundRect(obs.x, obs.y - rx*2, obs.w, obs.h + rx*2, rx);
      } else {
        this.ctx.roundRect(obs.x, obs.y, obs.w, obs.h + rx*2, rx);
      }
      this.ctx.fill();
      
      // Reset shadow for performance
      this.ctx.shadowBlur = 0;
    }

    // Draw Player
    const playerActualSize = this.player.size * this.scale;
    const playerActualX = this.player.x * this.scale;
    
    this.ctx.shadowColor = THEME.player;
    this.ctx.shadowBlur = 20;
    this.ctx.fillStyle = THEME.player;
    this.ctx.beginPath();
    this.ctx.roundRect(playerActualX, this.player.y, playerActualSize, playerActualSize, playerActualSize * 0.2); // slight rounding
    this.ctx.fill();
    this.ctx.shadowBlur = 0;
  }

  private loop = (time: number) => {
    if (!this.isRunning) return;

    let dt = time - this.lastTime;
    this.lastTime = time;

    // Cap delta time to prevent huge logic jumps if tab goes inactive
    if (dt > 64) dt = 64; 

    this.update(dt);
    if (this.isRunning) { // Might have died in update()
        this.draw();
        this.animationId = requestAnimationFrame(this.loop);
    }
  };
}
