export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  
  private nextNoteTime = 0;
  private noteIndex = 0;
  private timerID: number | null = null;
  private baseTempo = 110; // BPM
  private currentTempo = 110;
  
  public init() {
    if (!this.ctx) {
      // Initialize AudioContext
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioCtx();
      
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.5; // Master volume
      this.masterGain.connect(this.ctx.destination);
    }
    
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public playFlip(isGravityPositive: boolean) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.connect(gain);
    gain.connect(this.masterGain);
    
    // Smooth short pitch sweep
    osc.type = 'triangle';
    const now = this.ctx.currentTime;
    const startFreq = isGravityPositive ? 600 : 300;
    const endFreq = isGravityPositive ? 300 : 600;
    
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.1);
    
    // Fast envelope
    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
    
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playScore() {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.connect(gain);
    gain.connect(this.masterGain);
    
    osc.type = 'sine';
    const now = this.ctx.currentTime;
    
    // Classic coin/ding sound (two quick high notes)
    osc.frequency.setValueAtTime(987.77, now); // B5
    osc.frequency.setValueAtTime(1318.51, now + 0.05); // E6
    
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.3, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
    
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playCrash() {
    if (!this.ctx || !this.masterGain) return;
    
    const now = this.ctx.currentTime;
    
    // Multiple oscillators for a dissonant crunch
    const freqs = [100, 150, 200];
    freqs.forEach(freq => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.connect(gain);
      gain.connect(this.masterGain!);
      
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(10, now + 0.4);
      
      gain.gain.setValueAtTime(0.4, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
      
      osc.start(now);
      osc.stop(now + 0.4);
    });
  }

  public startBgm() {
    if (!this.ctx) return;
    this.currentTempo = this.baseTempo;
    this.nextNoteTime = this.ctx.currentTime + 0.05;
    this.noteIndex = 0;
    this.scheduleBgm();
  }

  public stopBgm() {
    if (this.timerID !== null) {
      clearTimeout(this.timerID);
      this.timerID = null;
    }
  }

  public updateTempo(score: number) {
    // Increase tempo slightly for each point, max out at 180 BPM
    this.currentTempo = Math.min(this.baseTempo + score * 3, 180);
  }

  private scheduleBgm() {
    if (!this.ctx || !this.masterGain) return;
    
    const lookahead = 25.0; // ms
    const scheduleAheadTime = 0.1; // seconds

    // Schedule next notes
    while (this.nextNoteTime < this.ctx.currentTime + scheduleAheadTime) {
      this.playBgmNote(this.nextNoteTime);
      this.nextNote();
    }
    
    this.timerID = window.setTimeout(() => this.scheduleBgm(), lookahead);
  }

  private nextNote() {
    const secondsPerBeat = 60.0 / this.currentTempo;
    this.nextNoteTime += 0.25 * secondsPerBeat; // 16th notes
    this.noteIndex = (this.noteIndex + 1) % 16;
  }

  private playBgmNote(time: number) {
    if (!this.ctx || !this.masterGain) return;
    
    // Subtle cyberpunk 16-step bassline pattern
    // Frequencies: C2, Eb2, F2, F#2
    const C2 = 65.41;
    const Eb2 = 77.78;
    const F2 = 87.31;
    const Fs2 = 92.50;

    const pattern = [
      C2, 0, C2, 0,
      Eb2, 0, F2, 0,
      C2, 0, C2, 0,
      Fs2, 0, F2, 0
    ];
    
    const freq = pattern[this.noteIndex];
    if (freq === 0) return; // Rest

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    
    osc.type = 'square';
    osc.frequency.value = freq;
    
    // Filter moves with tempo to get brighter as it gets faster
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(400 + (this.currentTempo - this.baseTempo) * 5, time);
    
    // Very subtle background thumping
    gain.gain.setValueAtTime(0.06, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
    
    osc.start(time);
    osc.stop(time + 0.15);
  }
}

export const audio = new AudioEngine();
