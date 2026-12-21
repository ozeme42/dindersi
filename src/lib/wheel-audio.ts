'use client';

/**
 * Şanslı Çark için özel Web Audio ses tasarımı.
 * - Metalik/plastik peg tık sesi (hıza göre parlaklık ve ses seviyesi değişir)
 * - Çevirme başlangıcı whoosh + mekanik tokuş
 * - Dönüş boyunca hafif motor/whoosh uğultusu
 * - Zengin yankılı zafer fanfarı + ışıltılı çan tınıları
 */

let audioCtx: AudioContext | null = null;
let cachedNoise: AudioBuffer | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (!cachedNoise || cachedNoise.sampleRate !== ctx.sampleRate) {
    const length = Math.floor(ctx.sampleRate * 0.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    cachedNoise = buffer;
  }
  return cachedNoise;
}

/** İbre her peg'e çarptığında çalan gerçekçi tık sesi. intensity: 0.2 - 1 */
export function playWheelTick(intensity = 0.8) {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const power = Math.max(0.2, Math.min(1, intensity));
    const baseFreq = (1180 + Math.random() * 280) * (0.88 + power * 0.24);

    // 1) Kısa metalik tık (bant geçiren gürültü)
    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(2200 + power * 900 + Math.random() * 250, now);
    noiseFilter.Q.setValueAtTime(2.4, now);
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.16 * power, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now, Math.random() * 0.2, 0.05);

    // 2) Tınlayan metalik çekirdek
    const ping = ctx.createOscillator();
    ping.type = 'triangle';
    ping.frequency.setValueAtTime(baseFreq, now);
    ping.frequency.exponentialRampToValueAtTime(baseFreq * 0.62, now + 0.045);
    const pingGain = ctx.createGain();
    pingGain.gain.setValueAtTime(0.11 * power, now);
    pingGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
    ping.connect(pingGain);
    pingGain.connect(ctx.destination);
    ping.start(now);
    ping.stop(now + 0.055);

    // 3) Gövde / plastik tokuş
    const body = ctx.createOscillator();
    body.type = 'sine';
    body.frequency.setValueAtTime(190 + Math.random() * 20, now);
    body.frequency.exponentialRampToValueAtTime(110, now + 0.06);
    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(0.085 * power, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    body.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    body.start(now);
    body.stop(now + 0.07);
  } catch {
    /* ses çalınamazsa sessizce geç */
  }
}

/** Çark çevrilmeye başlarken: whoosh + mekanik tokuş */
export function playWheelSpinStart() {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(1.1, now);
    filter.frequency.setValueAtTime(320, now);
    filter.frequency.exponentialRampToValueAtTime(2600, now + 0.22);
    filter.frequency.exponentialRampToValueAtTime(700, now + 0.6);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.2, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.65);

    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(150, now);
    thump.frequency.exponentialRampToValueAtTime(48, now + 0.16);
    const thumpGain = ctx.createGain();
    thumpGain.gain.setValueAtTime(0.28, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    thump.connect(thumpGain);
    thumpGain.connect(ctx.destination);
    thump.start(now);
    thump.stop(now + 0.2);

    const clack = ctx.createOscillator();
    clack.type = 'triangle';
    clack.frequency.setValueAtTime(1100, now);
    clack.frequency.exponentialRampToValueAtTime(320, now + 0.05);
    const clackGain = ctx.createGain();
    clackGain.gain.setValueAtTime(0.16, now);
    clackGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    clack.connect(clackGain);
    clackGain.connect(ctx.destination);
    clack.start(now);
    clack.stop(now + 0.065);
  } catch {
    /* sessizce geç */
  }
}

/** Çark dönerken hafif mekanik uğultu başlatır; durdurmak için fonksiyon döndürür. */
export function startWheelWhir(): () => void {
  const ctx = getAudioContext();
  if (!ctx) return () => {};
  try {
    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = getNoiseBuffer(ctx);
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now);
    filter.Q.setValueAtTime(0.8, now);

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(1.4, now);
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(160, now);
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.045, now + 0.2);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
    lfo.start(now);

    let stopped = false;
    return () => {
      if (stopped) return;
      stopped = true;
      try {
        const stopAt = ctx.currentTime;
        const param = gain.gain as AudioParam & { cancelAndHoldAtTime?: (time: number) => void };
        if (typeof param.cancelAndHoldAtTime === 'function') {
          param.cancelAndHoldAtTime(stopAt);
        } else {
          param.cancelScheduledValues(stopAt);
          param.setValueAtTime(0.045, stopAt);
        }
        param.exponentialRampToValueAtTime(0.0001, stopAt + 0.35);
        source.stop(stopAt + 0.4);
        lfo.stop(stopAt + 0.4);
      } catch {
        /* düğümler zaten durmuş olabilir */
      }
    };
  } catch {
    return () => {};
  }
}

/** Kazanan açıklandığında: yankılı, katmanlı zafer fanfarı */
export function playWheelWin() {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;

    // Zenginlik için basit geri beslemeli yankı ağı
    const delay = ctx.createDelay(1.0);
    delay.delayTime.setValueAtTime(0.16, now);
    const feedback = ctx.createGain();
    feedback.gain.setValueAtTime(0.24, now);
    const wet = ctx.createGain();
    wet.gain.setValueAtTime(0.22, now);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(wet);
    wet.connect(ctx.destination);

    const playTone = (
      freq: number,
      startAt: number,
      duration: number,
      gainValue: number,
      type: OscillatorType = 'triangle',
      pan = 0
    ) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, startAt);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(gainValue, startAt + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
      osc.connect(gain);

      let output: AudioNode = gain;
      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(pan, startAt);
        gain.connect(panner);
        output = panner;
      }
      output.connect(ctx.destination);
      output.connect(delay);
      osc.start(startAt);
      osc.stop(startAt + duration + 0.05);
    };

    // Yükselen fanfar arpeji (C5 - E5 - G5 - C6 - E6)
    const arpeggio = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    arpeggio.forEach((freq, i) => {
      const t = now + i * 0.085;
      playTone(freq, t, 0.5, 0.16, 'triangle', -0.25 + i * 0.12);
      playTone(freq * 2, t, 0.36, 0.045, 'sine', 0.25 - i * 0.1);
    });

    // Zafer akoru
    const chordAt = now + 0.46;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      playTone(freq, chordAt, 1.7, 0.1, 'triangle', (i - 1.5) * 0.22);
      playTone(freq * 1.5, chordAt, 1.2, 0.028, 'sine', (1.5 - i) * 0.18);
    });

    // Işıltılı çan tınıları
    [2093, 2637.02, 3135.96, 4186.01].forEach((freq, i) => {
      playTone(freq, chordAt + 0.12 + i * 0.07, 0.55, 0.035, 'sine', i % 2 === 0 ? 0.35 : -0.35);
    });

    // Yumuşak bas vurgusu
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(92, chordAt);
    sub.frequency.exponentialRampToValueAtTime(48, chordAt + 0.4);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.0001, chordAt);
    subGain.gain.exponentialRampToValueAtTime(0.22, chordAt + 0.02);
    subGain.gain.exponentialRampToValueAtTime(0.0001, chordAt + 0.55);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(chordAt);
    sub.stop(chordAt + 0.6);
  } catch {
    /* sessizce geç */
  }
}
