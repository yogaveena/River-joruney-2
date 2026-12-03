/**
 * js/audio.js
 * Procedural Web Audio API sound effects & gentle water ambience for G0133: River Journey.
 */
(function (global) {
  "use strict";

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.ambientGain = null;
      this.ambientRunning = false;
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this.ambientGain && this.ctx) {
        this.ambientGain.gain.setTargetAtTime(this.muted ? 0 : 0.035, this.ctx.currentTime, 0.08);
      }
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    startAmbience() {
      this.init();
      if (!this.ctx || this.ambientRunning) return;

      try {
        // Gentle filtered noise simulating flowing river water
        const bufferSize = this.ctx.sampleRate * 2;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.03 * white) / 1.03;
          data[i] = lastOut * 2.5;
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;

        const filter = this.ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.value = 420;
        filter.Q.value = 0.7;

        const gain = this.ctx.createGain();
        gain.gain.value = this.muted ? 0 : 0.035;

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        noise.start();

        this.ambientGain = gain;
        this.ambientRunning = true;
      } catch (_err) {
        // Ignore audio errors on restricted devices
      }
    }

    playTone(freq, duration, type = "sine", volume = 0.14, slideTo = null, delay = 0) {
      if (this.muted) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
      }

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playNoiseBurst(duration = 0.18, filterFreq = 600, volume = 0.16) {
      if (this.muted) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const length = Math.floor(this.ctx.sampleRate * duration);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const src = this.ctx.createBufferSource();
      src.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(filterFreq, now);
      filter.frequency.exponentialRampToValueAtTime(120, now + duration);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
    }

    coin() {
      this.playTone(784, 0.09, "triangle", 0.13, 987, 0);
      this.playTone(1175, 0.14, "triangle", 0.13, 1318, 0.06);
    }

    treasure() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        this.playTone(n, 0.18, "triangle", 0.14, null, idx * 0.065);
      });
    }

    secret() {
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((n, idx) => {
        this.playTone(n, 0.2, "sine", 0.12, null, idx * 0.07);
      });
    }

    objective() {
      this.playTone(587.33, 0.14, "triangle", 0.14, 783.99, 0);
      this.playTone(880, 0.22, "triangle", 0.15, 1046.5, 0.11);
    }

    boost() {
      this.playNoiseBurst(0.22, 950, 0.15);
      this.playTone(220, 0.2, "sine", 0.08, 420, 0);
    }

    hit() {
      this.playNoiseBurst(0.24, 420, 0.22);
      this.playTone(160, 0.22, "sawtooth", 0.14, 58, 0);
    }

    whirlpool() {
      this.playTone(260, 0.16, "sine", 0.07, 170, 0);
    }

    click() {
      this.playTone(520, 0.06, "triangle", 0.08, 640, 0);
    }

    win() {
      const melody = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      melody.forEach((n, idx) => {
        this.playTone(n, 0.24, "triangle", 0.15, null, idx * 0.09);
      });
    }

    gameOver() {
      const notes = [392, 349.23, 311.13, 261.63];
      notes.forEach((n, idx) => {
        this.playTone(n, 0.26, "sawtooth", 0.1, null, idx * 0.13);
      });
    }
  }

  global.RiverAudio = new SoundEngine();
})(window);
