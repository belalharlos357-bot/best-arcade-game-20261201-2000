// POLARITY DRIFT entry point: canvas setup and letterboxing, the fixed-timestep
// game loop with hit-stop and slow-motion, event routing into audio and effects,
// best-score persistence, and the ?shot= staging hook the screenshots use.

import { ARENA_HEIGHT, ARENA_WIDTH, SIM_STEP } from './config.js';
import { createAudio, ensureAudio, playEventSound, toggleMute, updateMusic } from './audio.js';
import { applyEvent, createEffects, emitEngineTrail, updateEffects } from './effects.js';
import { createInput, readInput } from './input.js';
import { drawFrame } from './render.js';
import { stageShot } from './shots.js';
import { SCREEN_OVER, SCREEN_PLAYING, SCREEN_TITLE, createWorld, stepWorld } from './world.js';

const BEST_KEY = 'polarity-drift-best';

function readBest() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    const value = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch (err) {
    return 0;
  }
}

function writeBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(Math.floor(value)));
  } catch (err) {
    // Storage may be blocked on the hosting origin; the game plays on without it.
  }
}

function parseQuery() {
  const params = new URLSearchParams(window.location.search);
  const seedRaw = parseInt(params.get('seed') || '7', 10);
  return {
    shot: params.get('shot') || '',
    seed: Number.isFinite(seedRaw) ? seedRaw : 7,
  };
}

function fitCanvas(canvas) {
  const scale = Math.min(window.innerWidth / ARENA_WIDTH, window.innerHeight / ARENA_HEIGHT);
  canvas.style.width = Math.floor(ARENA_WIDTH * scale) + 'px';
  canvas.style.height = Math.floor(ARENA_HEIGHT * scale) + 'px';
}

function boot() {
  const canvas = document.getElementById('game');
  const status = document.getElementById('status');
  const ctx = canvas.getContext('2d');
  canvas.width = ARENA_WIDTH;
  canvas.height = ARENA_HEIGHT;
  fitCanvas(canvas);
  window.addEventListener('resize', () => fitCanvas(canvas));

  const { shot, seed } = parseQuery();
  const audio = createAudio();

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * ARENA_WIDTH,
      y: ((clientY - rect.top) / rect.height) * ARENA_HEIGHT,
    };
  }

  if (shot) {
    const staged = stageShot(shot, seed);
    if (staged) {
      drawFrame(ctx, staged.state, staged.fx, {
        aimX: staged.aimX,
        aimY: staged.aimY,
        clock: staged.clock,
        muted: false,
      });
      status.textContent = 'POLARITY DRIFT staged scene: ' + shot;
      return;
    }
  }

  const world = createWorld(seed);
  world.best = readBest();
  const fx = createEffects(seed);
  const input = createInput(canvas, toLogical);
  let clock = 0;
  let accumulator = 0;
  let lastTimestamp = performance.now();
  let announcedScreen = '';

  function announce() {
    const key = world.screen + ':' + world.wave + ':' + world.lives;
    if (key === announcedScreen) return;
    announcedScreen = key;
    if (world.screen === SCREEN_TITLE) status.textContent = 'POLARITY DRIFT title screen. Press Enter to play.';
    else if (world.screen === SCREEN_OVER) status.textContent = 'Game over. Final score ' + world.finalScore + '. Press R to retry.';
    else status.textContent = 'Wave ' + world.wave + ', score ' + world.score + ', lives ' + world.lives + '.';
  }

  function frame(timestamp) {
    const realDt = Math.min(0.1, (timestamp - lastTimestamp) / 1000);
    lastTimestamp = timestamp;
    clock += realDt;

    const frameInput = readInput(input);
    if (frameInput.interacted) ensureAudio(audio);
    if (frameInput.mutePressed) toggleMute(audio);

    // Hit-stop freezes the simulation for a few dozen milliseconds on heavy kills;
    // slow-motion stretches time after a death. Both keep rendering.
    let simDt = realDt;
    if (fx.hitStopTimer > 0) {
      fx.hitStopTimer -= realDt;
      simDt = 0;
    } else if (world.slowMotionTimer > 0) {
      simDt = realDt * 0.35;
    }
    accumulator += simDt;

    let firstStep = true;
    while (accumulator >= SIM_STEP) {
      const stepInput = firstStep ? frameInput : { ...frameInput, swapPressed: false, dashPressed: false, bombPressed: false, pausePressed: false, restartPressed: false, startPressed: false, mutePressed: false };
      firstStep = false;
      stepWorld(world, stepInput, SIM_STEP);
      for (const event of world.events) {
        applyEvent(fx, event);
        playEventSound(audio, event);
        if (event.type === 'gameOver') writeBest(world.best);
      }
      accumulator -= SIM_STEP;
    }
    emitEngineTrail(fx, world.player);
    updateEffects(fx, realDt);
    updateMusic(audio, realDt, world.wave, world.screen === SCREEN_PLAYING && !world.paused);

    drawFrame(ctx, world, fx, {
      aimX: frameInput.aimX,
      aimY: frameInput.aimY,
      clock,
      muted: audio.muted,
    });
    announce();
    window.requestAnimationFrame(frame);
  }

  window.requestAnimationFrame(frame);
}

boot();
