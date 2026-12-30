/* ==========================================================================
   Procedural Web Audio Psychological Horror Engine (Zero External Dependencies)
   - Stage 0: Gentle afternoon room breeze + delicate distant birdsong
   - Stage 1: Birds die; subtle 60Hz ballast hum + irregular pipe ticks
   - Stage 2: Binaural sub-bass dread drone (41Hz/43.6Hz) + panned footsteps
   - Stage 3: Accelerating heartbeat + glass/wall scratching + formant whispers
   - Stage 4: Realistic hollow security-door knocking + silence drop + climax sting
   ========================================================================== */

class HorrorAudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.compressor = null;
    this.enabled = false;
    this.dread = 0; // 0..1
    this.epilogue = false;

    // Persistent ambient nodes
    this.breezeGain = null;
    this.humGain = null;
    this.droneGain = null;
    this.droneLeft = null;
    this.droneRight = null;
    this.noiseBuffer = null;

    // Timers
    this.loopTimer = null;
    this.heartbeatTimer = null;
    this.nextEventTime = 0;
  }

  init() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();

    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -16;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 6;
    this.compressor.attack.value = 0.005;
    this.compressor.release.value = 0.2;

    this.master = this.ctx.createGain();
    this.master.gain.value = 0.0001;
    this.master.connect(this.compressor);
    this.compressor.connect(this.ctx.destination);

    // Pre-generate 3-second pink-ish noise buffer
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 3;
    this.noiseBuffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
      b6 = white * 0.115926;
    }

    this._buildContinuousLayers();
    this._startSchedulers();
  }

  _buildContinuousLayers() {
    // 1. Warm afternoon room breeze (Stage 0 & Epilogue)
    const breezeSrc = this.ctx.createBufferSource();
    breezeSrc.buffer = this.noiseBuffer;
    breezeSrc.loop = true;

    const breezeFilter = this.ctx.createBiquadFilter();
    breezeFilter.type = 'lowpass';
    breezeFilter.frequency.value = 340;
    breezeFilter.Q.value = 0.7;

    this.breezeGain = this.ctx.createGain();
    this.breezeGain.gain.value = 0.14;
    breezeSrc.connect(breezeFilter).connect(this.breezeGain).connect(this.master);
    breezeSrc.start();

    // 2. Cold 60Hz + 120Hz fluorescent electrical ballast hum (Stage 1+)
    const hum1 = this.ctx.createOscillator();
    hum1.type = 'sine';
    hum1.frequency.value = 60;

    const hum2 = this.ctx.createOscillator();
    hum2.type = 'triangle';
    hum2.frequency.value = 120.4;

    const humFilter = this.ctx.createBiquadFilter();
    humFilter.type = 'lowpass';
    humFilter.frequency.value = 180;

    this.humGain = this.ctx.createGain();
    this.humGain.gain.value = 0.0001;

    hum1.connect(humFilter);
    hum2.connect(humFilter);
    humFilter.connect(this.humGain).connect(this.master);
    hum1.start();
    hum2.start();

    // 3. Binaural Sub-Bass Dread Drone (Stage 2+)
    // 41Hz in left ear, 43.4Hz in right ear => subtle 2.4Hz somatic unease
    this.droneLeft = this.ctx.createOscillator();
    this.droneLeft.type = 'sine';
    this.droneLeft.frequency.value = 41;

    this.droneRight = this.ctx.createOscillator();
    this.droneRight.type = 'sine';
    this.droneRight.frequency.value = 43.4;

    const panL = this.ctx.createStereoPanner();
    panL.pan.value = -0.85;
    const panR = this.ctx.createStereoPanner();
    panR.pan.value = 0.85;

    // Add an eerie dissonant minor-second dark pad overtone
    const darkOver = this.ctx.createOscillator();
    darkOver.type = 'sawtooth';
    darkOver.frequency.value = 87.3; // F2
    const darkFilter = this.ctx.createBiquadFilter();
    darkFilter.type = 'lowpass';
    darkFilter.frequency.value = 140;

    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.0001;

    this.droneLeft.connect(panL).connect(this.droneGain);
    this.droneRight.connect(panR).connect(this.droneGain);
    darkOver.connect(darkFilter).connect(this.droneGain);
    this.droneGain.connect(this.master);

    this.droneLeft.start();
    this.droneRight.start();
    darkOver.start();
  }

  async enable() {
    this.init();
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    this.enabled = true;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(0.62, now, 0.35);
    this.setDread(this.dread, this.epilogue);
  }

  disable() {
    this.enabled = false;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(0.0001, now, 0.25);
  }

  toggle() {
    if (this.enabled) {
      this.disable();
      return false;
    } else {
      this.enable();
      return true;
    }
  }

  setDread(dread, epilogue = false) {
    this.dread = Math.max(0, Math.min(1, dread));
    this.epilogue = epilogue;
    if (!this.ctx || !this.enabled) return;

    const now = this.ctx.currentTime;
    if (epilogue) {
      // Uncanny return to sunny calm (with a barely audible lingering 60Hz hum)
      this.breezeGain.gain.setTargetAtTime(0.15, now, 0.8);
      this.humGain.gain.setTargetAtTime(0.012, now, 0.8);
      this.droneGain.gain.setTargetAtTime(0.0001, now, 0.6);
      return;
    }

    // Breeze fades out as dread passes 0.25
    const breezeLvl = Math.max(0.0001, (1 - this.dread * 3.2) * 0.14);
    this.breezeGain.gain.setTargetAtTime(breezeLvl, now, 1.2);

    // Hum fades in gently from 0.18..0.8
    const humLvl = this.dread < 0.18 ? 0.0001 : Math.min(0.095, (this.dread - 0.18) * 0.13);
    this.humGain.gain.setTargetAtTime(humLvl, now, 1.2);

    // Binaural sub-bass dread swells from 0.36..1.0
    const droneLvl = this.dread < 0.36 ? 0.0001 : Math.min(0.28, (this.dread - 0.36) * 0.44);
    this.droneGain.gain.setTargetAtTime(droneLvl, now, 1.5);
  }

  _startSchedulers() {
    // Periodic atmospheric events
    const tickEvents = () => {
      if (this.enabled && this.ctx && this.ctx.state === 'running') {
        if (this.epilogue || this.dread < 0.2) {
          if (Math.random() < 0.52) this.playBirdChirp();
        } else if (this.dread < 0.42) {
          if (Math.random() < 0.45) this.playPipeTick();
        } else if (this.dread < 0.68) {
          const r = Math.random();
          if (r < 0.35) this.playFootstepSequence();
          else if (r < 0.62) this.playPipeTick();
          else this.playWhisperSweep();
        } else {
          const r = Math.random();
          if (r < 0.32) this.playWallScratch();
          else if (r < 0.6) this.playWhisperSweep();
          else if (r < 0.85) this.playFootstepSequence();
          else this.playDoorLatch();
        }
      }
      const nextMs = this.dread > 0.65 ? (3600 + Math.random() * 3400) : (4800 + Math.random() * 4200);
      this.loopTimer = setTimeout(tickEvents, nextMs);
    };
    this.loopTimer = setTimeout(tickEvents, 2600);

    // Dynamic heartbeat loop for Stage 3+
    const tickBeat = () => {
      if (this.enabled && !this.epilogue && this.dread >= 0.62 && this.ctx && this.ctx.state === 'running') {
        const intensity = Math.min(1, (this.dread - 0.58) / 0.42);
        this.playHeartbeat(intensity);
      }
      const bpm = 60 + this.dread * 46;
      const interval = Math.max(540, Math.round(60000 / bpm));
      this.heartbeatTimer = setTimeout(tickBeat, interval);
    };
    this.heartbeatTimer = setTimeout(tickBeat, 1000);
  }

  // Gentle distant sunlit birdsong (Stage 0)
  playBirdChirp() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const notes = [2850, 3420, 3100];
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = (Math.random() * 1.4) - 0.7;
    pan.connect(this.master);

    notes.forEach((freq, idx) => {
      const t = now + idx * 0.12 + Math.random() * 0.03;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.18, t + 0.05);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.92, t + 0.11);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.018, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);

      osc.connect(g).connect(pan);
      osc.start(t);
      osc.stop(t + 0.13);
    });
  }

  // Distant radiator / pipe metallic tick in the wall
  playPipeTick() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = Math.random() < 0.5 ? -0.75 : 0.75;
    pan.connect(this.master);

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920 + Math.random() * 380, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.05);
    g.gain.setValueAtTime(0.04, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    osc.connect(g).connect(pan);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  // Slow muffled footsteps panning across wooden floorboards
  playFootstepSequence() {
    if (!this.ctx || !this.enabled) return;
    const steps = 3 + Math.floor(Math.random() * 3);
    const startPan = Math.random() < 0.5 ? -0.8 : 0.8;
    const endPan = -startPan * 0.4;

    for (let i = 0; i < steps; i++) {
      const delay = i * (0.68 + Math.random() * 0.12);
      const t = this.ctx.currentTime + delay;
      const panVal = startPan + (endPan - startPan) * (i / Math.max(1, steps - 1));
      this._singleStep(t, panVal, 0.075 + i * 0.014);
    }
  }

  _singleStep(t, panVal, volume) {
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = panVal;
    pan.connect(this.master);

    // Low thud
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(96, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.14);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
    osc.connect(g).connect(pan);
    osc.start(t);
    osc.stop(t + 0.19);

    // Wood floor creak transient
    const creak = this.ctx.createBufferSource();
    creak.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 520 + Math.random() * 240;
    bp.Q.value = 5.5;
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(0.0001, t);
    cg.gain.linearRampToValueAtTime(volume * 0.45, t + 0.03);
    cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    creak.connect(bp).connect(cg).connect(pan);
    creak.start(t, Math.random() * 1.5, 0.2);
  }

  // Eerie breathy formant whisper sweep in stereo
  playWhisperSweep() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const f1 = this.ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(750, now);
    f1.frequency.exponentialRampToValueAtTime(1650, now + 0.55);
    f1.frequency.exponentialRampToValueAtTime(620, now + 1.35);
    f1.Q.value = 9;

    const pan = this.ctx.createStereoPanner();
    const side = Math.random() < 0.5 ? -0.9 : 0.9;
    pan.pan.setValueAtTime(side, now);
    pan.pan.linearRampToValueAtTime(-side * 0.3, now + 1.35);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);

    src.connect(f1).connect(g).connect(pan).connect(this.master);
    src.start(now, Math.random(), 1.5);
  }

  // Fingernails scraping lightly behind closet wall
  playWallScratch() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1900, now);
    bp.frequency.linearRampToValueAtTime(2900, now + 0.4);
    bp.Q.value = 14;

    const pan = this.ctx.createStereoPanner();
    pan.pan.value = -0.65;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.06, now + 0.08);
    g.gain.linearRampToValueAtTime(0.015, now + 0.22);
    g.gain.linearRampToValueAtTime(0.055, now + 0.34);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);

    src.connect(bp).connect(g).connect(pan).connect(this.master);
    src.start(now, Math.random(), 0.7);
  }

  // Metallic deadbolt clicking locked
  playDoorLatch() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    [0, 0.14].forEach((offset, i) => {
      const t = now + offset;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = i === 0 ? 1400 : 880;
      hp.Q.value = 4;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      src.connect(hp).connect(g).connect(this.master);
      src.start(t, 0.1, 0.1);
    });
  }

  // Subtle chat ping (turns dissonant at Stage 2+)
  playChatChime(isCorrupted = false) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = isCorrupted ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(isCorrupted ? 311 : 784, now);
    osc.frequency.exponentialRampToValueAtTime(isCorrupted ? 277 : 1046, now + 0.18);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = isCorrupted ? 720 : 3000;

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(isCorrupted ? 0.055 : 0.04, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);

    osc.connect(filter).connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.35);
  }

  // Deep somatic heartbeat
  playHeartbeat(intensity = 0.5) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const vol = 0.12 + intensity * 0.24;
    [0, 0.19].forEach((offset, i) => {
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(i === 0 ? 64 : 52, t);
      osc.frequency.exponentialRampToValueAtTime(26, t + 0.15);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(i === 0 ? vol : vol * 0.72, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      osc.connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  // Realistic 3-knock sequence on a hollow apartment security door
  playDoorKnocks(count = 3, heavy = false) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < count; i++) {
      const t = now + i * (heavy ? 0.42 : 0.52);
      // Impact thump
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(heavy ? 155 : 185, t);
      osc.frequency.exponentialRampToValueAtTime(48, t + 0.14);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(heavy ? 0.52 : 0.36, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      osc.connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.22);

      // Hollow metallic door resonance
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 390;
      bp.Q.value = 3.2;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(heavy ? 0.38 : 0.24, t);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      src.connect(bp).connect(ng).connect(this.master);
      src.start(t, 0.2, 0.2);
    }
  }

  // Dead-air mute right before climax scare (terror amplification)
  dropToDeadSilence(durationSec = 1.4) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(0.0001, now, 0.04);
    setTimeout(() => {
      if (this.enabled && this.ctx) {
        this.master.gain.setTargetAtTime(0.65, this.ctx.currentTime, 0.02);
      }
    }, durationSec * 1000);
  }

  // Visceral psychological horror climax sting (dissonant bowed metal + sub drop)
  playClimaxSting() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(0.72, now);

    // Sub-bass impact drop
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(92, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.9);
    subG.gain.setValueAtTime(0.65, now);
    subG.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
    sub.connect(subG).connect(this.master);
    sub.start(now);
    sub.stop(now + 1.15);

    // Dissonant screeching cluster (tritone + minor second)
    [622, 659, 880, 1244].forEach((freq) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.14, now + 0.85);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = freq * 1.2;
      bp.Q.value = 3;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
      osc.connect(bp).connect(g).connect(this.master);
      osc.start(now);
      osc.stop(now + 1.0);
    });

    // Harsh noise burst
    const nSrc = this.ctx.createBufferSource();
    nSrc.buffer = this.noiseBuffer;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.32, now);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);
    nSrc.connect(ng).connect(this.master);
    nSrc.start(now, 0, 0.8);
  }
}

window.horrorAudio = new HorrorAudioEngine();
