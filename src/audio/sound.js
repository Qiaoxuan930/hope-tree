import { COPY } from '../data/copy.js';
import { store } from '../core/state.js';

export const Sound = {
  ac: null, master: null, wet: null,
  rainGain: null, rainHiGain: null, fireGain: null, waveGain: null, nightGain: null,
  timer: null, enabled: true, started: false,

  init() {
    if (this.ac) { this.resume(); this.applyMixer(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ac = this.ac = new AC();
    const master = this.master = ac.createGain();
    master.gain.value = this.enabled ? 0.9 : 0;
    master.connect(ac.destination);

    const delay = ac.createDelay(1.2); delay.delayTime.value = 0.36;
    const fb = ac.createGain(); fb.gain.value = 0.26;
    const wet = ac.createGain(); wet.gain.value = 0.34;
    delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(master);
    this.wet = delay;

    this.startRain();
    this.startFire();
    this.startWave();
    this.startNight();
    this.loopMusic();
    this.started = true;
    this.applyMixer();
    this.unlock();
    this.resume();
  },
  unlock() {
    // iOS Safari / WKWebView 需在用户手势中触发 1 帧静音缓冲才能可靠解锁硬件音频输出
    if (!this.ac) return;
    try {
      const b = this.ac.createBuffer(1, 1, 22050);
      const s = this.ac.createBufferSource();
      s.buffer = b;
      s.connect(this.ac.destination);
      s.start(0);
    } catch (e) {}
  },
  resume() {
    if (!this.ac) return;
    if (this.ac.state === 'suspended' || this.ac.state === 'interrupted') {
      this.ac.resume().catch(() => {});
    }
  },
  noise() {
    const ac = this.ac;
    const len = Math.floor(ac.sampleRate * 2.2);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      d[i] = last * 3.2;
    }
    return buf;
  },
  startRain() {
    const ac = this.ac;
    const src = ac.createBufferSource();
    src.buffer = this.noise(); src.loop = true;

    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1250; lp.Q.value = 0.55;
    const g = ac.createGain(); g.gain.value = 0.0;

    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3400;
    const g2 = ac.createGain(); g2.gain.value = 0.0;

    src.connect(lp); lp.connect(g); g.connect(this.master);
    src.connect(hp); hp.connect(g2); g2.connect(this.master);

    const lfo = ac.createOscillator(); lfo.frequency.value = 0.055;
    const lg = ac.createGain(); lg.gain.value = 260;
    lfo.connect(lg); lg.connect(lp.frequency);
    lfo.start();

    src.start();
    this.rainGain = g;
    this.rainHiGain = g2;
  },
  startFire() {
    const ac = this.ac;
    const len = Math.floor(ac.sampleRate * 2.5);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.03 * w) / 1.03;
      const pop = Math.random() < 0.00055 ? (Math.random() - 0.5) * 1.4 : 0;
      d[i] = last * 2.4 + pop;
    }
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 360; bp.Q.value = 0.7;
    const g = ac.createGain(); g.gain.value = 0;
    src.connect(bp); bp.connect(g); g.connect(this.master);
    src.start();
    this.fireGain = g;
  },
  startWave() {
    const ac = this.ac;
    const src = ac.createBufferSource(); src.buffer = this.noise(); src.loop = true;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
    const amp = ac.createGain(); amp.gain.value = 0.55;
    const lfo = ac.createOscillator(); lfo.frequency.value = 0.11;
    const lg = ac.createGain(); lg.gain.value = 0.42;
    lfo.connect(lg); lg.connect(amp.gain); lfo.start();
    const g = ac.createGain(); g.gain.value = 0;
    src.connect(lp); lp.connect(amp); amp.connect(g); g.connect(this.master);
    src.start();
    this.waveGain = g;
  },
  startNight() {
    // 去掉刺耳的高频正弦电子虫鸣，改成隔窗听到的极轻晚风声
    const ac = this.ac;
    const src = ac.createBufferSource(); src.buffer = this.noise(); src.loop = true;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 620; bp.Q.value = 1.4;
    const lfo = ac.createOscillator(); lfo.frequency.value = 0.08;
    const lg = ac.createGain(); lg.gain.value = 180;
    lfo.connect(lg); lg.connect(bp.frequency); lfo.start();
    const g = ac.createGain(); g.gain.value = 0;
    src.connect(bp); bp.connect(g); g.connect(this.master);
    src.start();
    this.nightGain = g;
  },
  applyMixer() {
    const S = store.S;
    if (!this.ac || !S || !S.mixer) return;
    const t = this.ac.currentTime;
    const mood = COPY.moods.find((m) => m.id === S.mood) || COPY.moods[0];
    const m = S.mixer;
    const wRainMul = S.weather === 'storm' ? 1.28
      : S.weather === 'rain' ? 1
      : S.weather === 'mist' ? 0.28
      : S.weather === 'snow' ? 0.05 : 0;
    const wNightAdd = (S.weather === 'rain' || S.weather === 'storm') ? 0
      : (S.weather === 'leaves' || S.weather === 'petal') ? 0.24 : 0.16;
    if (this.rainGain) this.rainGain.gain.setTargetAtTime(0.22 * m.rain * mood.rainMul * wRainMul, t, 0.45);
    if (this.rainHiGain) this.rainHiGain.gain.setTargetAtTime(0.025 * m.rain * mood.rainMul * wRainMul, t, 0.45);
    if (this.fireGain) this.fireGain.gain.setTargetAtTime(0.28 * m.fire, t, 0.35);
    if (this.waveGain) this.waveGain.gain.setTargetAtTime(0.24 * m.wave, t, 0.35);
    if (this.nightGain) this.nightGain.gain.setTargetAtTime(0.14 * Math.min(1, m.night + wNightAdd), t, 0.45);
  },
  note(freq, when, dur, vel, style) {
    const ac = this.ac; if (!ac) return;
    const t = when || ac.currentTime + 0.02;
    const st = style || (store.S && store.S.musicStyle) || 'piano';
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vel || 0.09, t + (st === 'radio' ? 0.14 : 0.026));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = st === 'musicbox' ? 2400 : st === 'guitar' ? 1150 : st === 'radio' ? 920 : 1450 + Math.random() * 450;
    f.Q.value = 0.45;
    g.connect(f); f.connect(this.master); f.connect(this.wet);

    const partials = st === 'musicbox'
      ? [[1, 1], [2.756, 0.22], [5.4, 0.06]]
      : st === 'guitar'
        ? [[1, 1], [2, 0.42], [3, 0.16], [4, 0.06]]
        : st === 'radio'
          ? [[1, 1], [1.003, 0.45], [2, 0.12]]
          : [[1, 1], [2, 0.24], [3, 0.08], [4.01, 0.035]];

    partials.forEach(([m, a]) => {
      const o = ac.createOscillator();
      o.type = (st === 'guitar' && m === 1) ? 'triangle' : 'sine';
      o.frequency.value = freq * m;
      const og = ac.createGain(); og.gain.value = a;
      o.connect(og); og.connect(g);
      o.start(t); o.stop(t + dur + 0.08);
    });
  },
  loopMusic() {
    const self = this;
    const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19];
    const CHORDS = [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 19]];
    const BASE = 261.63;
    let chordIdx = 0;
    function step() {
      const S = store.S;
      const pv = (S && S.mixer && S.mixer.piano != null) ? S.mixer.piano : 0.75;
      const st = (S && S.musicStyle) || 'piano';
      let delayMs = 1600 + Math.random() * 2600;
      if (self.ac && self.enabled && pv > 0.02) {
        const t = self.ac.currentTime + 0.03;
        if (st === 'musicbox') {
          const deg = SCALE[Math.floor(Math.random() * SCALE.length)];
          self.note(BASE * 2 * Math.pow(2, deg / 12), t, 1.8 + Math.random() * 0.8, 0.055 * pv, 'musicbox');
          if (Math.random() < 0.45) {
            const deg2 = SCALE[(SCALE.indexOf(deg) + 2) % SCALE.length];
            self.note(BASE * 2 * Math.pow(2, deg2 / 12), t + 0.34, 1.7, 0.042 * pv, 'musicbox');
          }
          delayMs = 1100 + Math.random() * 1400;
        } else if (st === 'guitar') {
          const ch = CHORDS[chordIdx % CHORDS.length];
          chordIdx++;
          ch.forEach((deg, idx) => {
            self.note((BASE * 0.75) * Math.pow(2, deg / 12), t + idx * 0.36, 2.2, 0.068 * pv, 'guitar');
          });
          delayMs = 2600 + Math.random() * 1200;
        } else if (st === 'radio') {
          const ch = CHORDS[chordIdx % CHORDS.length];
          chordIdx++;
          ch.slice(0, 3).forEach((deg) => {
            self.note((BASE * 0.75) * Math.pow(2, deg / 12), t, 4.2, 0.048 * pv, 'radio');
          });
          delayMs = 3600 + Math.random() * 1200;
        } else {
          if (Math.random() < 0.88) {
            const deg = SCALE[Math.floor(Math.random() * SCALE.length)];
            self.note(BASE * Math.pow(2, deg / 12), t, 2.4 + Math.random() * 1.4, (0.085 + Math.random() * 0.05) * pv, 'piano');
          }
          if (Math.random() < 0.22) {
            const low = [0, 4, 7][Math.floor(Math.random() * 3)];
            self.note((BASE / 2) * Math.pow(2, low / 12), t + 0.6, 3.4, 0.06 * pv, 'piano');
          }
        }
      }
      self.timer = setTimeout(step, delayMs);
    }
    step();
  },
  playGlowNote(comboIdx) {
    if (!this.ac || !this.enabled) return;
    const MELODY = [0, 2, 4, 7, 9, 12, 14, 16, 12, 9, 7, 4];
    const deg = MELODY[(comboIdx || 0) % MELODY.length];
    const freq = 523.25 * Math.pow(2, deg / 12);
    const t = this.ac.currentTime + 0.01;
    this.note(freq, t, 1.9, 0.085, 'musicbox');
    this.note(freq * 0.5, t + 0.04, 2.1, 0.035, 'piano');
  },
  purr() {
    // 柔雾低频噪声呼噜，彻底去掉电子锯齿感
    const ac = this.ac; if (!ac || !this.enabled) return;
    const t = ac.currentTime + 0.01;
    const src = ac.createBufferSource(); src.buffer = this.noise();
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 110;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.28, t + 0.25);
    g.gain.linearRampToValueAtTime(0.08, t + 0.65);
    g.gain.linearRampToValueAtTime(0.24, t + 0.95);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.35);
    src.connect(lp); lp.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + 1.4);
  },
  setEnabled(on) {
    this.enabled = on;
    if (this.master && this.ac) {
      const g = this.master.gain;
      g.cancelScheduledValues(this.ac.currentTime);
      g.setTargetAtTime(on ? 0.9 : 0.0, this.ac.currentTime, 0.4);
    }
  },
  chime() {
    if (!this.ac || !this.enabled) return;
    const t = this.ac.currentTime + 0.02;
    this.note(1174.66, t, 1.5, 0.045);
    this.note(1567.98, t + 0.07, 1.7, 0.032);
  },
  pour() {
    const ac = this.ac; if (!ac || !this.enabled) return;
    const t = ac.currentTime + 0.01;
    const src = ac.createBufferSource(); src.buffer = this.noise();
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 1.6;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    src.connect(bp); bp.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + 1.2);
    this.note(587.33, t + 0.12, 1.6, 0.05);
    this.note(880.0, t + 0.3, 1.8, 0.04);
  },
  thunder() {
    const ac = this.ac; if (!ac || !this.enabled) return;
    const t = ac.currentTime + 0.05;
    const src = ac.createBufferSource(); src.buffer = this.noise();
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 145; lp.Q.value = 0.8;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
    src.connect(lp); lp.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + 2.5);
  },
  meow() {
    const ac = this.ac; if (!ac || !this.enabled) return;
    const t = ac.currentTime + 0.02;
    const o = ac.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(520, t);
    o.frequency.exponentialRampToValueAtTime(760, t + 0.12);
    o.frequency.exponentialRampToValueAtTime(430, t + 0.45);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.06, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
    o.connect(g); g.connect(f); f.connect(this.master);
    o.start(t); o.stop(t + 0.55);
  }
};
