// POLARITY DRIFT input: keyboard/mouse sampled per frame; one-shot actions (swap, dash, bomb, mode pick…) are edge-triggered and cleared after a read.
const KEY_EDGES = {
  Space: 'swap', ShiftLeft: 'dash', ShiftRight: 'dash', KeyE: 'bomb', KeyB: 'bomb', KeyQ: 'ultimate', KeyF: 'ultimate',
  KeyP: 'pause', Escape: 'pause', KeyR: 'restart', Enter: 'start', KeyM: 'mute', ArrowLeft: 'modePrev', KeyA: 'modePrev',
  ArrowRight: 'modeNext', KeyD: 'modeNext', Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3,
};
function freshEdges() {
  return { swap: false, dash: false, bomb: false, ultimate: false, pause: false, restart: false, start: false, mute: false, modePrev: false, modeNext: false, modePick: -1 };
}
export function createInput(canvas, toLogical) {
  const input = { keys: new Set(), mouseX: 640, mouseY: 300, mouseDown: false, edges: freshEdges(), interacted: false };
  function markInteracted() {
    input.interacted = true;
  }
  window.addEventListener('keydown', (event) => {
    markInteracted(); const code = event.code; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) event.preventDefault(); if (event.repeat) return; input.keys.add(code); const edge = KEY_EDGES[code];
    if (typeof edge === 'number') input.edges.modePick = edge; else if (edge) input.edges[edge] = true;
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear(); input.mouseDown = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    const point = toLogical(event.clientX, event.clientY); input.mouseX = point.x; input.mouseY = point.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    markInteracted(); const point = toLogical(event.clientX, event.clientY); input.mouseX = point.x; input.mouseY = point.y;
    if (event.button === 0) { input.mouseDown = true; input.edges.start = true; }
    if (event.button === 2) input.edges.swap = true;
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  return input;
}
export function readInput(input) {
  const keys = input.keys; let moveX = 0; let moveY = 0; if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1; if (keys.has('KeyW') || keys.has('ArrowUp')) moveY -= 1; if (keys.has('KeyS') || keys.has('ArrowDown')) moveY += 1;
  const e = input.edges;
  const frame = {
    moveX, moveY, aimX: input.mouseX, aimY: input.mouseY, firing: input.mouseDown || keys.has('KeyJ'),
    swapPressed: e.swap, dashPressed: e.dash, bombPressed: e.bomb, ultimatePressed: e.ultimate, pausePressed: e.pause,
    restartPressed: e.restart, startPressed: e.start, mutePressed: e.mute, modePrevPressed: e.modePrev,
    modeNextPressed: e.modeNext, modePick: e.modePick, interacted: input.interacted,
  };
  input.edges = freshEdges();
  return frame;
}
export function idleInput(aimX, aimY) {
  return {
    moveX: 0, moveY: 0, aimX: aimX === undefined ? 640 : aimX, aimY: aimY === undefined ? 200 : aimY, firing: false,
    swapPressed: false, dashPressed: false, bombPressed: false, ultimatePressed: false, pausePressed: false,
    restartPressed: false, startPressed: false, mutePressed: false, modePrevPressed: false, modeNextPressed: false,
    modePick: -1, interacted: false,
  };
}
