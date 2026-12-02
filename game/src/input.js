// POLARITY DRIFT input: keyboard/mouse sampled per frame; one-shot actions
// (swap, dash, bomb, mode pick…) are edge-triggered and cleared after a read.

export function createInput(canvas, toLogical) {
  const input = {
    keys: new Set(),
    mouseX: 640,
    mouseY: 300,
    mouseDown: false,
    edges: { swap: false, dash: false, bomb: false, pause: false, restart: false, start: false, mute: false, modePrev: false, modeNext: false, modePick: -1 },
    interacted: false,
  };

  function markInteracted() {
    input.interacted = true;
  }

  window.addEventListener('keydown', (event) => {
    markInteracted();
    const code = event.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) event.preventDefault();
    if (event.repeat) return;
    input.keys.add(code);
    if (code === 'Space') input.edges.swap = true;
    if (code === 'ShiftLeft' || code === 'ShiftRight') input.edges.dash = true;
    if (code === 'KeyE' || code === 'KeyB') input.edges.bomb = true;
    if (code === 'KeyP' || code === 'Escape') input.edges.pause = true;
    if (code === 'KeyR') input.edges.restart = true;
    if (code === 'Enter') input.edges.start = true;
    if (code === 'KeyM') input.edges.mute = true;
    if (code === 'ArrowLeft' || code === 'KeyA') input.edges.modePrev = true;
    if (code === 'ArrowRight' || code === 'KeyD') input.edges.modeNext = true;
    if (code === 'Digit1') input.edges.modePick = 0;
    if (code === 'Digit2') input.edges.modePick = 1;
    if (code === 'Digit3') input.edges.modePick = 2;
  });

  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });

  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouseDown = false;
  });

  canvas.addEventListener('mousemove', (event) => {
    const point = toLogical(event.clientX, event.clientY);
    input.mouseX = point.x;
    input.mouseY = point.y;
  });

  canvas.addEventListener('mousedown', (event) => {
    markInteracted();
    const point = toLogical(event.clientX, event.clientY);
    input.mouseX = point.x;
    input.mouseY = point.y;
    if (event.button === 0) {
      input.mouseDown = true;
      input.edges.start = true;
    }
    if (event.button === 2) input.edges.swap = true;
  });

  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) input.mouseDown = false;
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return input;
}

export function readInput(input) {
  const keys = input.keys;
  let moveX = 0;
  let moveY = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) moveY -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) moveY += 1;
  const frame = {
    moveX,
    moveY,
    aimX: input.mouseX,
    aimY: input.mouseY,
    firing: input.mouseDown || keys.has('KeyJ'),
    swapPressed: input.edges.swap,
    dashPressed: input.edges.dash,
    bombPressed: input.edges.bomb,
    pausePressed: input.edges.pause,
    restartPressed: input.edges.restart,
    startPressed: input.edges.start,
    mutePressed: input.edges.mute,
    modePrevPressed: input.edges.modePrev,
    modeNextPressed: input.edges.modeNext,
    modePick: input.edges.modePick,
    interacted: input.interacted,
  };
  input.edges.swap = false;
  input.edges.dash = false;
  input.edges.bomb = false;
  input.edges.pause = false;
  input.edges.restart = false;
  input.edges.start = false;
  input.edges.mute = false;
  input.edges.modePrev = false;
  input.edges.modeNext = false;
  input.edges.modePick = -1;
  return frame;
}

export function idleInput(aimX, aimY) {
  return {
    moveX: 0,
    moveY: 0,
    aimX: aimX === undefined ? 640 : aimX,
    aimY: aimY === undefined ? 200 : aimY,
    firing: false,
    swapPressed: false,
    dashPressed: false,
    bombPressed: false,
    pausePressed: false,
    restartPressed: false,
    startPressed: false,
    mutePressed: false,
    modePrevPressed: false,
    modeNextPressed: false,
    modePick: -1,
    interacted: false,
  };
}
