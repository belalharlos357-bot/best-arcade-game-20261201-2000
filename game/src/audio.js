// POLARITY DRIFT audio: all WebAudio-synthesized, no files. Amber and cyan
// have their own pitches; a step sequencer's arp density rises with the wave.

export function createAudio() {
  const audio = {
    context: null,
    master: null,
    muted: false,
    musicTimer: 0,
    musicStep: 0,
    intensity: 0,
    started: false,
  };
  return audio;
}

export function ensureAudio(audio) {
  if (audio.context) {
    if (audio.context.state === 'suspended') audio.context.resume().catch(() => {});
    return true;
  }
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return false;
    audio.context = new Ctor();
    audio.master = audio.context.createGain();
    audio.master.gain.value = audio.muted ? 0 : 0.5;
    audio.master.connect(audio.context.destination);
    audio.started = true;
    return true;
  } catch (err) {
    return false;
  }
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
  return audio.muted;
}

function tone(audio, frequency, endFrequency, seconds, type, volume, delay) {
  if (!audio.context || audio.muted) return;
  try {
    const ctx = audio.context;
    const start = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(frequency, start);
    if (endFrequency && endFrequency !== frequency) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), start + seconds);
    }
    gain.gain.setValueAtTime(volume || 0.15, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  } catch (err) {
  }
}

function noiseBurst(audio, seconds, volume, filterFrequency) {
  if (!audio.context || audio.muted) return;
  try {
    const ctx = audio.context;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFrequency || 1200;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume || 0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    source.start();
  } catch (err) {
  }
}

export function playShoot(audio, polarity) {
  tone(audio, polarity === 0 ? 620 : 880, polarity === 0 ? 240 : 340, 0.07, 'square', 0.05);
}

export function playSwap(audio, polarity) {
  tone(audio, polarity === 0 ? 300 : 700, polarity === 0 ? 700 : 300, 0.12, 'sine', 0.16);
  tone(audio, polarity === 0 ? 450 : 1050, polarity === 0 ? 1050 : 450, 0.12, 'triangle', 0.08);
}

export function playDash(audio) {
  noiseBurst(audio, 0.14, 0.1, 2400);
}

export function playExplosion(audio, big) {
  noiseBurst(audio, big ? 0.4 : 0.2, big ? 0.32 : 0.18, big ? 700 : 1100);
  tone(audio, big ? 140 : 190, 40, big ? 0.35 : 0.18, 'triangle', 0.16);
}

export function playGraze(audio) {
  tone(audio, 1500, 1900, 0.05, 'sine', 0.06);
}

export function playPickup(audio, kind) {
  const base = kind === 'shard' ? 780 : kind === 'bomb' ? 520 : 660;
  tone(audio, base, base, 0.08, 'sine', 0.12);
  tone(audio, base * 1.5, base * 1.5, 0.1, 'sine', 0.1, 0.06);
}

export function playLifeUp(audio) {
  tone(audio, 523, 523, 0.1, 'triangle', 0.14);
  tone(audio, 659, 659, 0.1, 'triangle', 0.14, 0.09);
  tone(audio, 784, 784, 0.16, 'triangle', 0.14, 0.18);
}

export function playHurt(audio) {
  noiseBurst(audio, 0.45, 0.36, 500);
  tone(audio, 110, 34, 0.45, 'sawtooth', 0.2);
}

export function playBomb(audio) {
  noiseBurst(audio, 0.6, 0.34, 900);
  tone(audio, 90, 30, 0.55, 'triangle', 0.24);
  tone(audio, 1200, 200, 0.3, 'sine', 0.1);
}

export function playWaveClear(audio) {
  tone(audio, 440, 440, 0.09, 'triangle', 0.13);
  tone(audio, 554, 554, 0.09, 'triangle', 0.13, 0.08);
  tone(audio, 659, 659, 0.14, 'triangle', 0.13, 0.16);
}

export function playBossAlarm(audio) {
  tone(audio, 196, 196, 0.22, 'sawtooth', 0.14);
  tone(audio, 196, 196, 0.22, 'sawtooth', 0.14, 0.3);
  tone(audio, 262, 262, 0.34, 'sawtooth', 0.14, 0.6);
}

export function playShieldFlare(audio) {
  tone(audio, 320, 180, 0.08, 'square', 0.07);
}

export function playPowerup(audio) {
  tone(audio, 660, 660, 0.07, 'triangle', 0.13);
  tone(audio, 880, 880, 0.07, 'triangle', 0.13, 0.06);
  tone(audio, 1174, 1174, 0.12, 'triangle', 0.13, 0.12);
}

export function playFeat(audio) {
  tone(audio, 784, 784, 0.09, 'sine', 0.12);
  tone(audio, 988, 988, 0.09, 'sine', 0.12, 0.08);
  tone(audio, 1318, 1318, 0.16, 'sine', 0.12, 0.16);
}

export function playPerfectSwap(audio) {
  tone(audio, 1046, 1568, 0.09, 'sine', 0.11);
}

export function playChainMilestone(audio, multiplier) {
  const base = multiplier >= 9 ? 880 : 659;
  tone(audio, base, base * 1.5, 0.12, 'triangle', 0.12);
}

export function playAegisSave(audio) {
  tone(audio, 520, 1040, 0.14, 'sine', 0.16);
  noiseBurst(audio, 0.12, 0.08, 3200);
}

export function playBossShift(audio) {
  tone(audio, 240, 480, 0.16, 'sawtooth', 0.09);
}

export function playTelegraph(audio) {
  tone(audio, 980, 980, 0.05, 'square', 0.05);
}

export function playEventSound(audio, event) {
  switch (event.type) {
    case 'shoot': playShoot(audio, event.polarity); break;
    case 'swap': playSwap(audio, event.polarity); break;
    case 'dash': playDash(audio); break;
    case 'enemyDie': playExplosion(audio, event.kind === 'bulwark' || event.kind === 'crown' || event.kind === 'maw' || event.kind === 'prism' || event.kind === 'eclipse' || event.elite); break;
    case 'graze': playGraze(audio); break;
    case 'pickup': playPickup(audio, event.kind); break;
    case 'powerup': playPowerup(audio); break;
    case 'feat': playFeat(audio); break;
    case 'perfectSwap': playPerfectSwap(audio); break;
    case 'chainMilestone': playChainMilestone(audio, event.multiplier); break;
    case 'aegisSave': playAegisSave(audio); break;
    case 'bossShift': playBossShift(audio); break;
    case 'lancerTelegraph': playTelegraph(audio); break;
    case 'bossFanTelegraph': playTelegraph(audio); break;
    case 'bossEnrage': playBossAlarm(audio); break;
    case 'lifeUp': playLifeUp(audio); break;
    case 'playerHit': playHurt(audio); break;
    case 'bomb': playBomb(audio); break;
    case 'waveClear': playWaveClear(audio); break;
    case 'bossAlarm': playBossAlarm(audio); break;
    case 'shieldFlare': playShieldFlare(audio); break;
    case 'bossDie': playExplosion(audio, true); break;
    case 'sniperAim': playTelegraph(audio); break;
    case 'sniperFire': tone(audio, 1400, 300, 0.14, 'sawtooth', 0.08); break;
    case 'mirrorBlink': tone(audio, 900, 1600, 0.12, 'sine', 0.07); break;
    case 'arcZap': noiseBurst(audio, 0.08, 0.06, 5000); tone(audio, 1800, 900, 0.07, 'square', 0.04); break;
    case 'phoenixSave': playAegisSave(audio); tone(audio, 660, 990, 0.2, 'sine', 0.07, 0.05); break;
    case 'eventStart': playBossAlarm(audio); break;
    case 'stormFlip': playSwap(audio, event.polarity || 0); break;
    case 'bossWallTelegraph': playTelegraph(audio); break;
    case 'bossWall': noiseBurst(audio, 0.16, 0.08, 900); break;
    default: break;
  }
}

const BASS_LINE = [55, 0, 55, 0, 65.4, 0, 55, 0, 49, 0, 49, 0, 73.4, 0, 82.4, 0];
const ARP_NOTES = [220, 261.6, 329.6, 440, 523.3, 659.3, 880, 659.3];

export function updateMusic(audio, dt, wave, playing) {
  if (!audio.context || audio.muted) return;
  audio.intensity = playing ? Math.min(1, 0.25 + wave * 0.09) : 0.18;
  audio.musicTimer -= dt;
  const stepSeconds = 60 / 132 / 4;
  while (audio.musicTimer <= 0) {
    audio.musicTimer += stepSeconds;
    const step = audio.musicStep % 16;
    const bass = BASS_LINE[step];
    if (bass > 0) tone(audio, bass, bass, 0.11, 'triangle', 0.14);
    if (step % 2 === 0 && audio.intensity > 0.3) {
      const note = ARP_NOTES[(audio.musicStep >> 1) % ARP_NOTES.length];
      tone(audio, note, note, 0.09, 'sine', 0.045 * audio.intensity);
    }
    if (audio.intensity > 0.65 && step % 4 === 2) {
      noiseBurst(audio, 0.03, 0.02, 6000);
    }
    audio.musicStep++;
  }
}
