// Entry point: the loop, the state machine and the screenshot bootstrap.
// Fixed timestep (1/60 s) with an accumulator, at most 4 steps per frame, so
// the match runs at the same speed on every display and never fast-forwards
// after a tab switch.
import { PITCH, VIEW } from './config.js';
import { createAudio, sfxCheer, sfxClick, sfxKick, sfxWhistle, unlockAudio } from './audio.js';
import { attachInput, createInput, pollInput } from './input.js';
import { drawWorld } from './render.js';
import { stageShot } from './shots.js';
import {
  EVENT_FULLTIME, EVENT_GOAL, PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY,
  PHASE_TITLE, createWorld, doPass, doShoot, pickControlled, startMatch, step,
} from './world.js';

const STEP = 1 / 60;
const MAX_STEPS = 4;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 1);
const shot = params.get('shot');

const world = createWorld(seed);
const audio = createAudio();
const input = createInput();
let controlled = pickControlled(world);
let paused = false;
let lastKickAt = 0;
let elapsed = 0;
let lastTime = performance.now();
let acc = 0;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.floor(canvas.clientWidth * dpr);
  const h = Math.floor(canvas.clientHeight * dpr);
  if (w > 0 && h > 0 && (canvas.width !== w || canvas.height !== h)) {
    canvas.width = w;
    canvas.height = h;
  }
}

function toWorldCoords(cx, cy) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
  const ox = (canvas.width - VIEW.width * scale) / 2;
  const oy = (canvas.height - VIEW.height * scale) / 2;
  const px = ox + PITCH.marginX * scale;
  const py = oy + PITCH.marginY * scale;
  const sx = (PITCH.width * scale) / PITCH.width;
  return { x: (cx * (canvas.width / rect.width) - px) / sx, y: (cy * (canvas.height / rect.height) - py) / sx };
}

function onAction(action) {
  unlockAudio(audio);
  if (action === 'start') {
    if (world.phase === PHASE_TITLE) {
      startMatch(world);
      controlled = pickControlled(world);
      sfxWhistle(audio, false);
      sfxClick(audio);
    }
    return;
  }
  if (action === 'restart') {
    if (world.phase === PHASE_FULLTIME || world.phase === PHASE_PLAY || world.phase === PHASE_GOAL) {
      startMatch(world);
      controlled = pickControlled(world);
      sfxWhistle(audio, false);
    }
    return;
  }
  if (action === 'pause') {
    if (world.phase === PHASE_PLAY) paused = !paused;
    return;
  }
  if (world.phase !== PHASE_PLAY || paused) return;
  if (action === 'switch') {
    // Next red outfielder, cycling away from the ball carrier.
    let next = controlled;
    for (let i = 1; i <= 4; i += 1) {
      const cand = ((controlled - 1 + i) % 4) + 1;
      if (cand !== controlled) { next = cand; break; }
    }
    controlled = next;
    sfxClick(audio);
    return;
  }
  if (action === 'pass') {
    const p = world.players[controlled];
    if (world.ball.owner === controlled) {
      const now = performance.now();
      if (now - lastKickAt > 180) {
        if (doPass(world, p)) { sfxKick(audio); lastKickAt = now; }
      }
    }
    return;
  }
  if (action === 'shoot') {
    const p = world.players[controlled];
    if (world.ball.owner === controlled) {
      const now = performance.now();
      if (now - lastKickAt > 180) {
        if (doShoot(world, p)) { sfxKick(audio); lastKickAt = now; }
      }
    }
  }
}

function onClick(cx, cy) {
  unlockAudio(audio);
  if (world.phase === PHASE_TITLE) {
    startMatch(world);
    controlled = pickControlled(world);
    sfxWhistle(audio, false);
    return;
  }
  if (world.phase !== PHASE_PLAY || paused) return;
  // Click = pass toward that point: the nearest teammate to it receives.
  const w = toWorldCoords(cx, cy);
  const p = world.players[controlled];
  if (world.ball.owner === controlled) {
    if (doPass(world, p, w.x, w.y)) sfxKick(audio);
  }
}

attachInput(input, canvas, { onAction, onClick });
window.addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => { if (document.hidden) acc = 0; });
resize();

if (shot) {
  // Screenshot mode: stage the named scene and freeze it on one frame.
  stageShot(shot, world);
  controlled = pickControlled(world);
  resize();
  drawWorld(ctx, canvas, world, controlled, 0.6);
  document.title = 'Derby Senja — ' + shot;
} else {
  // Title screen over the teams in formation; the match starts on ENTER/click.
  requestAnimationFrame(frame);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.25, (now - lastTime) / 1000);
  lastTime = now;
  elapsed += dt;
  resize();
  if (!paused && world.phase !== PHASE_TITLE) {
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < MAX_STEPS) {
      pollInput(input);
      const human = {
        x: input.moveX, y: input.moveY, sprint: input.sprint,
        pass: false, shoot: false, passX: undefined, passY: undefined,
      };
      const events = step(world, STEP, human, controlled);
      if (events & EVENT_GOAL) sfxCheer(audio);
      if (events & EVENT_FULLTIME) sfxWhistle(audio, true);
      acc -= STEP;
      n += 1;
      // Control follows the ball only when a teammate takes it (a pass
      // received, a tackle won): the player keeps their chosen man otherwise.
      if (world.phase === PHASE_PLAY && world.ball.owner !== null) {
        const owner = world.players[world.ball.owner];
        if (owner.team === 'red' && owner.role !== 'GK') controlled = world.ball.owner;
      }
    }
    if (n === MAX_STEPS) acc = 0;
  }
  drawWorld(ctx, canvas, world, controlled, elapsed);
}
