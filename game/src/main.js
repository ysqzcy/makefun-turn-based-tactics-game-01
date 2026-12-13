// main.js — canvas, letterboxed 1280x720 stage, game loop, seed and
// screenshot-scene entry points. ?seed=N replays a campaign exactly.
import { newCampaign, update, heroes, foes, selected } from './world.js';
import { render, W, H } from './render.js';
import { tileFromPixel, clickTile, pressButton, pressKey } from './input.js';
import { stageShot } from './shots.js';
import { initAudio, playSfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 7;

let state = newCampaign(seed);
const shot = params.get('shot');
if (shot) stageShot(state, shot);
else {
  const first = heroes(state)[0];
  if (first) state.cursor = { x: first.x, y: first.y };
}

function restart() {
  const muted = state.muted;
  state = newCampaign(seed);
  state.muted = muted;
  state.mode = 'play';
  playSfx('turn');
}
function toggleMute() {
  state.muted = !isMuted();
  setMuted(state.muted);
}

// Letterbox transform: the stage is always 1280x720 game pixels.
let scale = 1, offX = 0, offY = 0;
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  scale = Math.min(canvas.width / W, canvas.height / H);
  offX = (canvas.width - W * scale) / 2;
  offY = (canvas.height - H * scale) / 2;
}
addEventListener('resize', resize);
resize();

function toGame(e) {
  const rect = canvas.getBoundingClientRect();
  const px = (e.clientX - rect.left) * (canvas.width / rect.width);
  const py = (e.clientY - rect.top) * (canvas.height / rect.height);
  return { x: (px - offX) / scale, y: (py - offY) / scale };
}
canvas.addEventListener('pointermove', (e) => {
  const p = toGame(e);
  state.hover = tileFromPixel(p.x, p.y);
  if (state.hover) state.cursor = { ...state.hover };
});
canvas.addEventListener('pointerdown', (e) => {
  initAudio();
  const p = toGame(e);
  const btn = (state.buttons || []).find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (btn) { pressButton(state, btn.id, restart); return; }
  const tile = tileFromPixel(p.x, p.y);
  if (tile) clickTile(state, tile.x, tile.y);
});
addEventListener('keydown', (e) => {
  initAudio();
  pressKey(state, e, restart, toggleMute);
});

let last = performance.now();
let lastStatus = '';
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.paused && !state.showHelp) update(state, dt);
  else state.time += dt;
  if (state.sfx) { playSfx(state.sfx); state.sfx = null; }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b0e16';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, offX, offY);
  render(ctx, state);
  const line = state.mode + ' turn ' + state.turn + ' ' + state.phase +
    ' heroes ' + heroes(state).length + ' raiders ' + foes(state).length;
  if (line !== lastStatus) { status.textContent = line; lastStatus = line; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Play-test / debugging handle (also handy in the console).
window.__thornbanner = {
  get state() { return state; },
  summary() {
    const sel = selected(state);
    return {
      mode: state.mode, phase: state.phase, turn: state.turn, level: state.levelIdx,
      heroes: heroes(state).length, foes: foes(state).length,
      selected: sel ? sel.name : null,
      selectedPos: sel ? [sel.x, sel.y] : null,
      reachable: state.reachable.size,
      abilityMode: state.abilityMode,
      kills: state.stats.kills,
      log: state.log[0] || '',
    };
  },
};
