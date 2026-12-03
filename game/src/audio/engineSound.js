// Sound made on the spot, with no audio files: an engine note that follows the revs, tyre squeal while
// sliding, and short tones for the start lights, the launch, contact, a boost, a new lap and the flag.

export function createEngineSound() {
  let audio = null;
  let engine = null;
  let squeal = null;

  function build() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    audio = new Audio();
    const master = audio.createGain();
    master.gain.value = 0.5;
    master.connect(audio.destination);

    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700;
    const level = audio.createGain();
    level.gain.value = 0;
    const saw = audio.createOscillator();
    saw.type = 'sawtooth';
    const square = audio.createOscillator();
    square.type = 'square';
    const squareLevel = audio.createGain();
    squareLevel.gain.value = 0.35;
    saw.connect(filter);
    square.connect(squareLevel).connect(filter);
    filter.connect(level).connect(master);
    saw.start();
    square.start();
    engine = { saw, square, filter, level, master };

    // Tyre squeal: filtered noise, silent until the car slides.
    const buffer = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 12345;
    for (let i = 0; i < data.length; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      data[i] = (seed / 0x7fffffff) * 2 - 1;
    }
    const noise = audio.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const band = audio.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1500;
    band.Q.value = 5;
    const squealLevel = audio.createGain();
    squealLevel.gain.value = 0;
    noise.connect(band).connect(squealLevel).connect(master);
    noise.start();
    squeal = { level: squealLevel, band };
  }

  function tone(frequency, seconds, kind = 'square', volume = 0.2, slideTo = 0) {
    if (!audio) return;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = kind;
    osc.frequency.value = frequency;
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audio.currentTime + seconds);
    gain.gain.value = volume;
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + seconds);
    osc.connect(gain).connect(engine.master);
    osc.start();
    osc.stop(audio.currentTime + seconds);
  }

  const CUES = {
    light: () => tone(440, 0.16),
    go: () => tone(880, 0.5, 'square', 0.25),
    scrape: () => tone(140, 0.12, 'sawtooth', 0.22, 60),
    bump: () => tone(90, 0.18, 'triangle', 0.4, 45),
    boost: () => tone(520, 0.3, 'triangle', 0.22, 1040),
    pass: () => tone(660, 0.12, 'triangle', 0.18, 880),
    lap: () => tone(700, 0.22, 'triangle', 0.2, 930),
    finish: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.25), i * 130)),
  };

  return {
    /** Browsers only allow sound after a key press or click; call this from one. */
    wake() {
      if (!audio) build();
      if (audio && audio.state === 'suspended') audio.resume();
    },
    update(revs, throttle, slide, moving, offRoad = false) {
      if (!audio) return;
      const now = audio.currentTime;
      const pitch = 55 + revs * 150;
      engine.saw.frequency.setTargetAtTime(pitch, now, 0.03);
      engine.square.frequency.setTargetAtTime(pitch * 0.5, now, 0.03);
      engine.filter.frequency.setTargetAtTime(380 + revs * 1500 + throttle * 600, now, 0.05);
      engine.level.gain.setTargetAtTime(moving ? 0.1 + throttle * 0.1 : 0, now, 0.05);
      // On grass or sand the squeal drops to a low rumble instead of a screech.
      squeal.level.gain.setTargetAtTime(offRoad ? 0.12 : Math.min(0.2, slide * 0.03), now, 0.05);
      squeal.band.frequency.setTargetAtTime(offRoad ? 220 : 1200 + slide * 60, now, 0.05);
    },
    cue(name) {
      CUES[name]?.();
    },
    hush() {
      if (!audio) return;
      engine.level.gain.setTargetAtTime(0, audio.currentTime, 0.05);
      squeal.level.gain.setTargetAtTime(0, audio.currentTime, 0.05);
    },
  };
}
