// The screenshot scenes behind ?shot=attack|duel|goal|fulltime. Each one sets
// up a real match state through the world's own rules (score, clock, kickoff
// positions), then plays it forward with the autopilot driving every player,
// so each frame is what a short real game looks like and the same seed always
// gives the same frame. No scene is drawn by hand.
import { MATCH_SECONDS, PITCH } from './config.js';
import {
  PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, createWorld, pickControlled,
  startMatch, step,
} from './world.js';

const STEP = 1 / 60;
const SCENES = {
  // Red building an attack: the midfielder carries the ball upfield with the
  // striker ahead of him, 1-0 at 34:12. The run is short so the move is still
  // unfolding when the frame is taken, not already a goal.
  attack: { scoreRed: 1, scoreBlu: 0, clock: 34.2, run: 0.7, stage: stageAttack },
  // Midfield duel: blue has just won the ball, red sprinting back, 2-1 at 58:40.
  duel: { scoreRed: 2, scoreBlu: 1, clock: 58.67, run: 1.8, stage: stageDuel },
  // A real goal: the ball is put on the line already moving in, so the world's
  // own goal detection fires on the first step, the banner rises and the crowd
  // erupts, 2-1 at 71:05.
  goal: { scoreRed: 1, scoreBlu: 1, clock: 71.08, run: 1.6, stage: stageGoal },
  // Full time: the clock is put a breath from 90:00 and the world whistles.
  fulltime: { scoreRed: 3, scoreBlu: 2, clock: 89.9, run: 1.2, stage: stageFulltime },
};

function setClock(world, minutes) {
  world.time = (minutes / 90) * MATCH_SECONDS;
}

function stageAttack(world) {
  // Red's midfielder carries the ball upfield; the striker runs ahead of him
  // and blue's defence drops back toward its box.
  const carrier = world.players[3];
  carrier.x = PITCH.width - 520; carrier.y = PITCH.height / 2 + 40;
  world.ball.owner = 3;
  world.ball.x = carrier.x; world.ball.y = carrier.y;
  world.players[4].x = PITCH.width - 330; world.players[4].y = PITCH.height / 2 - 80;
  world.players[9].x = PITCH.width - 150; world.players[9].y = PITCH.height / 2 + 60;
  world.players[6].x = PITCH.width - 260; world.players[6].y = PITCH.height / 2 - 120;
  world.players[1].x = PITCH.width - 480; world.players[1].y = PITCH.height / 2 + 140;
}

function stageDuel(world) {
  // Blue's midfielder carries the ball at halfway; red's forward presses.
  const carrier = world.players[8];
  carrier.x = PITCH.width / 2 + 60; carrier.y = PITCH.height / 2 + 10;
  world.ball.owner = 8;
  world.ball.x = carrier.x; world.ball.y = carrier.y;
  world.players[4].x = PITCH.width / 2 - 30; world.players[4].y = PITCH.height / 2 - 20;
  world.players[4].stamina = 38;
  world.players[3].x = PITCH.width / 2 + 140; world.players[3].y = PITCH.height / 2 + 120;
  world.players[3].stamina = 55;
}

function stageGoal(world) {
  // The ball is a touch from the line, already moving in fast enough to cross
  // on the first step — before any player can reach it. The keeper is at the
  // far post, beaten.
  world.ball.owner = null;
  world.ball.x = PITCH.width - 8;
  world.ball.y = PITCH.height / 2 + 30;
  world.ball.vx = 600; world.ball.vy = 10; world.ball.vz = 0;
  world.players[4].x = PITCH.width - 170; world.players[4].y = PITCH.height / 2 + 30;
  world.players[5].x = PITCH.width - 46; world.players[5].y = PITCH.height / 2 - 100;
  world.players[9].x = PITCH.width - 60; world.players[9].y = PITCH.height / 2 - 40;
}

function stageFulltime(world) {
  // The match that led here: its tally of passes, shots and tackles, matching
  // the staged score the way the staged clock matches the staged score.
  world.stats = { passes: 14, shots: 7, tackles: 6 };
  world.players[4].x = PITCH.width / 2 + 120; world.players[4].y = PITCH.height / 2 - 60;
  world.players[8].x = PITCH.width / 2 - 90; world.players[8].y = PITCH.height / 2 + 40;
}

/** Set `world` to the named scene and return the screen to draw over it. */
export function stageShot(name, world) {
  const scene = SCENES[name] || SCENES.attack;
  startMatch(world);
  world.scoreRed = scene.scoreRed;
  world.scoreBlu = scene.scoreBlu;
  setClock(world, scene.clock);
  scene.stage(world);
  world.phase = PHASE_PLAY;
  world.freeze = 0;
  for (let i = 0; i < scene.run / STEP; i += 1) {
    step(world, STEP, null, pickControlled(world));
    if (world.phase === PHASE_FULLTIME) break;
    if (world.phase === PHASE_GOAL) {
      // Let the celebration run so the banner and confetti are mid-flight.
      for (let j = 0; j < 0.9 / STEP; j += 1) step(world, STEP, null, pickControlled(world));
      break;
    }
  }
  return { screen: world.phase === PHASE_FULLTIME ? 'over' : 'play', best: world.scoreRed + world.scoreBlu };
}

export function shotNames() {
  return Object.keys(SCENES);
}
