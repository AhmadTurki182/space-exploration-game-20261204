// Sound, synthesised live with WebAudio: no audio files, no network. A soft
// thrust hum while the engine burns, a tick while a scan runs, a chime when a
// site is charted, a thud on impact and a low tone when the mission ends.
// Everything is guarded: audio starts only after a user gesture, and a browser
// without WebAudio simply stays silent.

export function createAudio() {
  let context = null;
  let master = null;
  let hum = null;
  let humGain = null;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(frequency, seconds, type, volume, slideTo) {
    if (!ensure()) return;
    try {
      if (context.state === 'suspended') void context.resume();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const now = context.currentTime;
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, now);
      if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
      oscillator.connect(gain);
      gain.connect(master);
      oscillator.start(now);
      oscillator.stop(now + seconds + 0.02);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  return {
    /** Call from a user gesture so the browser lets audio start. */
    unlock() {
      ensure();
      try {
        if (context && context.state === 'suspended') void context.resume();
      } catch {
        // Silence is acceptable; the game plays on.
      }
    },
    /** The engine hum follows thrust: 0 is silent, 1 is full burn. */
    setThrust(level) {
      if (!ensure()) return;
      try {
        if (context.state === 'suspended') void context.resume();
        if (!hum) {
          hum = context.createOscillator();
          humGain = context.createGain();
          hum.type = 'sawtooth';
          hum.frequency.value = 52;
          humGain.gain.value = 0;
          const filter = context.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 320;
          hum.connect(filter);
          filter.connect(humGain);
          humGain.connect(master);
          hum.start();
        }
        humGain.gain.setTargetAtTime(level * 0.22, context.currentTime, 0.08);
        hum.frequency.setTargetAtTime(52 + level * 30, context.currentTime, 0.1);
      } catch {
        // Silence is acceptable; the game plays on.
      }
    },
    /** One soft tick of the scanner. */
    scanTick() {
      tone(1180, 0.06, 'sine', 0.25);
    },
    /** The discovery chime: three rising notes. */
    discovery() {
      tone(523, 0.16, 'sine', 0.4);
      window.setTimeout(() => tone(659, 0.16, 'sine', 0.4), 110);
      window.setTimeout(() => tone(784, 0.3, 'sine', 0.4), 220);
    },
    /** A dull thud for an asteroid impact. */
    thud() {
      tone(90, 0.22, 'triangle', 0.5, 45);
    },
    /** A small pickup blip for a fuel cache. */
    pickup() {
      tone(660, 0.09, 'sine', 0.3, 990);
    },
    /** The low closing tone of a finished mission. */
    missionEnd(win) {
      if (win) {
        tone(392, 0.25, 'sine', 0.35);
        window.setTimeout(() => tone(523, 0.25, 'sine', 0.35), 160);
        window.setTimeout(() => tone(659, 0.5, 'sine', 0.35), 320);
      } else {
        tone(220, 0.6, 'sawtooth', 0.3, 110);
      }
    },
  };
}
