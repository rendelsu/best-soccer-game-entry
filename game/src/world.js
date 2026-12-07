// The match itself: players, ball, clock, goals, stamina and both teams' AI.
// Pure simulation: no drawing and no input here, so the same world can be
// played by a human, driven by an autopilot, or staged for a screenshot.
import {
  BALL, CLOCK_MINUTES, DRIBBLE, FORMATION, GOAL, GOAL_BANNER_SECONDS,
  KICKOFF_FREEZE_SECONDS, MATCH_SECONDS, PASS, PITCH, PLAYER, SHIRT_NUMBERS,
  SHOT, STAMINA, TEAM_BLU, TEAM_RED,
} from './config.js';
import { clamp, dist, fork, range } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';
export const EVENT_GOAL = 1;
export const EVENT_FULLTIME = 2;
export const EVENT_WHISTLE = 4;

function makePlayer(team, slot, homeX, homeY) {
  return {
    team: team.id, role: FORMATION[slot].role, num: SHIRT_NUMBERS[slot],
    x: homeX, y: homeY, homeX, homeY, vx: 0, vy: 0,
    faceX: team.attackDir, faceY: 0, stamina: STAMINA.max, sprinting: false,
    kickCooldown: 0, controlled: false, hasBall: false,
  };
}

function formationSpots(team) {
  return FORMATION.map((spot) => {
    const fx = team.attackDir === 1 ? spot.x : 1 - spot.x;
    return { x: fx * PITCH.width, y: spot.y * PITCH.height };
  });
}

export function createWorld(seed) {
  const rng = fork(seed, 'world');
  const world = {
    seed, rng,
    phase: PHASE_TITLE,
    time: 0, // real seconds played
    scoreRed: 0, scoreBlu: 0,
    banner: 0, bannerTeam: null, lastScorer: null,
    freeze: 0, whistle: 0,
    ball: { x: PITCH.width / 2, y: PITCH.height / 2, z: 0, vx: 0, vy: 0, vz: 0, owner: null, trail: [] },
    players: [],
    events: 0,
    stats: { passes: 0, shots: 0, tackles: 0 },
    crowd: [],
    confetti: [],
    message: '',
  };
  for (const team of [TEAM_RED, TEAM_BLU]) {
    const spots = formationSpots(team);
    for (let i = 0; i < 5; i += 1) world.players.push(makePlayer(team, i, spots[i].x, spots[i].y));
  }
  // Crowd seats: fixed dots around the pitch, a few of them waving.
  const crowdRng = fork(seed, 'crowd');
  for (let i = 0; i < 260; i += 1) {
    world.crowd.push({
      side: Math.floor(crowdRng() * 4),
      t: crowdRng(),
      hue: crowdRng(),
      wave: crowdRng() * Math.PI * 2,
    });
  }
  return world;
}

export function teamOf(world, id) {
  return id === 'red' ? TEAM_RED : TEAM_BLU;
}

export function scoreOf(world, id) {
  return id === 'red' ? world.scoreRed : world.scoreBlu;
}

export function clockText(world) {
  const total = (world.time / MATCH_SECONDS) * CLOCK_MINUTES;
  const m = Math.floor(total);
  const s = Math.floor((total - m) * 60);
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

export function ballOwner(world) {
  return world.ball.owner === null ? null : world.players[world.ball.owner];
}

function resetPositions(world, kickoffTeam) {
  for (const team of [TEAM_RED, TEAM_BLU]) {
    const spots = formationSpots(team);
    for (let i = 0; i < 5; i += 1) {
      const p = world.players[(team.id === 'red' ? 0 : 5) + i];
      p.x = spots[i].x; p.y = spots[i].y; p.vx = 0; p.vy = 0;
      p.faceX = team.attackDir; p.faceY = 0; p.stamina = STAMINA.max; p.hasBall = false;
    }
  }
  const kicker = world.players[kickoffTeam === 'red' ? 4 : 9];
  kicker.x = PITCH.width / 2 - (kickoffTeam === 'red' ? 14 : -14);
  kicker.y = PITCH.height / 2;
  world.ball.x = PITCH.width / 2; world.ball.y = PITCH.height / 2;
  world.ball.z = 0; world.ball.vx = 0; world.ball.vy = 0; world.ball.vz = 0;
  world.ball.owner = kickoffTeam === 'red' ? 4 : 9;
  world.ball.trail.length = 0;
  world.freeze = KICKOFF_FREEZE_SECONDS;
}

export function startMatch(world) {
  world.phase = PHASE_PLAY;
  world.time = 0; world.scoreRed = 0; world.scoreBlu = 0;
  world.banner = 0; world.bannerTeam = null; world.lastScorer = null;
  world.stats = { passes: 0, shots: 0, tackles: 0 };
  resetPositions(world, 'red');
  world.message = 'Kick-off! Rebut bola, umpan, lalu tembak.';
}

function concedeGoal(world, teamId) {
  if (teamId === 'red') world.scoreRed += 1; else world.scoreBlu += 1;
  world.phase = PHASE_GOAL;
  world.banner = GOAL_BANNER_SECONDS;
  world.bannerTeam = teamId;
  world.lastScorer = ballOwner(world);
  world.events |= EVENT_GOAL;
  spawnConfetti(world, teamId);
  world.message = teamOf(world, teamId).name + ' GOL!';
}

function spawnConfetti(world, teamId) {
  const rng = world.rng;
  const gx = teamId === 'red' ? PITCH.width : 0;
  for (let i = 0; i < 90; i += 1) {
    world.confetti.push({
      x: gx + range(rng, -60, 60), y: PITCH.height / 2 + range(rng, -160, 160),
      vx: range(rng, -40, 40) + (teamId === 'red' ? -60 : 60), vy: range(rng, -140, -20),
      life: range(rng, 0.8, 1.8), color: rng() < 0.5 ? '#ffd34d' : teamOf(world, teamId).shirt,
    });
  }
}

function endMatch(world) {
  world.phase = PHASE_FULLTIME;
  world.events |= EVENT_FULLTIME | EVENT_WHISTLE;
  world.message = world.scoreRed === world.scoreBlu ? 'Imbang! Pertandingan berakhir.'
    : (world.scoreRed > world.scoreBlu ? 'MERAH menang ' : 'BIRU menang ') + world.scoreRed + ' - ' + world.scoreBlu + '!';
}

// --- actions ---------------------------------------------------------------

function nearestTeammate(world, player, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const other of world.players) {
    if (other.team !== player.team || other === player) continue;
    const d = dist(player.x, player.y, other.x, other.y);
    if (d < bestD) { bestD = d; best = other; }
  }
  return best;
}

function teammateAhead(world, player) {
  // The teammate furthest upfield in the direction the team attacks.
  let best = null;
  let bestX = player.team === 'red' ? -Infinity : Infinity;
  for (const other of world.players) {
    if (other.team !== player.team || other === player || other.role === 'GK') continue;
    if (player.team === 'red' ? other.x > bestX : other.x < bestX) { bestX = other.x; best = other; }
  }
  return best;
}

export function doPass(world, player, tx, ty) {
  const ball = world.ball;
  if (ball.owner === null || world.players[ball.owner] !== player) return false;
  let target = null;
  if (tx !== undefined && ty !== undefined) {
    let bestD = Infinity;
    for (const other of world.players) {
      if (other.team !== player.team || other === player) continue;
      const d = dist(tx, ty, other.x, other.y);
      if (d < bestD) { bestD = d; target = other; }
    }
    if (bestD > 320) target = null;
  }
  if (!target) target = teammateAhead(world, player) || nearestTeammate(world, player, PASS.maxDist);
  if (!target) return false;
  const dx = target.x + target.vx * PASS.lead - player.x;
  const dy = target.y + target.vy * PASS.lead - player.y;
  const d = Math.max(1, Math.hypot(dx, dy));
  const speed = Math.min(PASS.speed, 300 + d * 0.55);
  ball.vx = (dx / d) * speed; ball.vy = (dy / d) * speed; ball.vz = 60;
  ball.owner = null;
  player.hasBall = false;
  player.kickCooldown = 0.25;
  world.stats.passes += 1;
  return true;
}

export function doShoot(world, player) {
  const ball = world.ball;
  if (ball.owner === null || world.players[ball.owner] !== player) return false;
  const goalX = player.team === 'red' ? PITCH.width : 0;
  const goalY = PITCH.height / 2 + (world.rng() < 0.5 ? -26 : 26);
  const dx = goalX - player.x;
  const dy = goalY - player.y;
  const d = Math.max(1, Math.hypot(dx, dy));
  const speed = SHOT.baseSpeed + Math.max(0, (600 - d) / 600) * SHOT.farBonus;
  ball.vx = (dx / d) * speed; ball.vy = (dy / d) * speed;
  ball.vz = SHOT.riseSpeed * (0.7 + (world.rng() * 0.5));
  ball.owner = null;
  player.hasBall = false;
  player.kickCooldown = 0.35;
  world.stats.shots += 1;
  return true;
}

// --- movement ---------------------------------------------------------------

function movePlayer(world, p, dt, mx, my, sprint) {
  const tired = p.stamina < STAMINA.tiredBelow;
  let speed = PLAYER.maxSpeed * (tired ? STAMINA.tiredSpeed : 1);
  p.sprinting = false;
  if (sprint && p.stamina > 0 && (mx !== 0 || my !== 0)) {
    speed *= PLAYER.sprintMul;
    p.sprinting = true;
    p.stamina = Math.max(0, p.stamina - STAMINA.sprintDrain * dt);
  } else {
    p.stamina = Math.min(STAMINA.max, p.stamina + STAMINA.recover * dt * (mx === 0 && my === 0 ? 1.6 : 1));
  }
  const len = Math.hypot(mx, my) || 1;
  p.vx += (mx / len) * PLAYER.accel * dt;
  p.vy += (my / len) * PLAYER.accel * dt;
  const v = Math.hypot(p.vx, p.vy);
  if (v > speed) { p.vx = (p.vx / v) * speed; p.vy = (p.vy / v) * speed; }
  p.x = clamp(p.x + p.vx * dt, PLAYER.radius, PITCH.width - PLAYER.radius);
  p.y = clamp(p.y + p.vy * dt, PLAYER.radius, PITCH.height - PLAYER.radius);
  if (mx !== 0 || my !== 0) { p.faceX = mx / len; p.faceY = my / len; }
  if (p.kickCooldown > 0) p.kickCooldown -= dt;
}

function ballFree(world, dt) {
  const ball = world.ball;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) ball.vz -= SHOT.gravity * dt;
  if (ball.z <= 0) { ball.z = 0; if (ball.vz < 0) ball.vz = 0; }
  const f = Math.pow(BALL.friction, dt * 60);
  ball.vx *= f; ball.vy *= f;
  if (Math.hypot(ball.vx, ball.vy) < 12) { ball.vx = 0; ball.vy = 0; }
  // Walls, except the goal mouths.
  const inMouth = Math.abs(ball.y - PITCH.height / 2) < GOAL.width / 2;
  if (ball.y < BALL.radius) { ball.y = BALL.radius; ball.vy = Math.abs(ball.vy); }
  if (ball.y > PITCH.height - BALL.radius) { ball.y = PITCH.height - BALL.radius; ball.vy = -Math.abs(ball.vy); }
  if (ball.x < BALL.radius && !(inMouth && ball.z < 60)) { ball.x = BALL.radius; ball.vx = Math.abs(ball.vx); }
  if (ball.x > PITCH.width - BALL.radius && !(inMouth && ball.z < 60)) { ball.x = PITCH.width - BALL.radius; ball.vx = -Math.abs(ball.vx); }
  // Goal!
  if (ball.x <= 0 && inMouth && ball.z < 60) concedeGoal(world, 'blu');
  else if (ball.x >= PITCH.width && inMouth && ball.z < 60) concedeGoal(world, 'red');
  // Record the trail for the renderer's motion streak.
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 7) ball.trail.shift();
}

function tryGainPossession(world) {
  const ball = world.ball;
  if (ball.owner !== null || ball.z > 26) return;
  let best = null;
  let bestD = PLAYER.controlRadius;
  for (let i = 0; i < world.players.length; i += 1) {
    const p = world.players[i];
    if (p.kickCooldown > 0) continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) { bestD = d; best = i; }
  }
  if (best !== null) {
    ball.owner = best;
    world.players[best].hasBall = true;
    ball.vx = 0; ball.vy = 0; ball.vz = 0;
  }
}

function tackleCheck(world, carrier) {
  // A defender close behind the carrier can win the ball; the carrier's
  // stamina decides how often the tackle sticks.
  for (const p of world.players) {
    if (p.team === carrier.team || p.role === 'GK') continue;
    if (dist(p.x, p.y, carrier.x, carrier.y) < PLAYER.tackleRadius && p.kickCooldown <= 0) {
      const chance = 0.16 + (1 - carrier.stamina / STAMINA.max) * 0.25;
      if (world.rng() < chance) {
        world.ball.owner = world.players.indexOf(p);
        carrier.hasBall = false;
        p.hasBall = true;
        p.kickCooldown = 0.2;
        world.stats.tackles += 1;
        return;
      }
      p.kickCooldown = 0.5;
    }
  }
}

// --- AI ---------------------------------------------------------------------

function aiMove(world, p, dt) {
  const ball = world.ball;
  const team = teamOf(world, p.team);
  const hasBall = ball.owner !== null && world.players[ball.owner].team === p.team;
  const carrier = ballOwner(world);
  let tx = p.homeX;
  let ty = p.homeY;
  let sprint = false;
  if (p.role === 'GK') {
    const guardX = p.team === 'red' ? 46 : PITCH.width - 46;
    tx = guardX;
    ty = PITCH.height / 2 + clamp(ball.y - PITCH.height / 2, -70, 70) * 0.55;
    if (!hasBall && ball.z < 40 && dist(ball.x, ball.y, guardX, PITCH.height / 2) < 260) {
      tx = ball.x; ty = ball.y; sprint = true;
    }
  } else if (hasBall) {
    if (carrier === p) {
      // Dribble upfield, pass when pressed, shoot when in range.
      const goalX = team.attackDir === 1 ? PITCH.width : 0;
      const goalDist = Math.abs(goalX - p.x);
      const pressed = world.players.some((o) => o.team !== p.team && dist(o.x, o.y, p.x, p.y) < 90);
      if (goalDist < 300 && p.kickCooldown <= 0) { doShoot(world, p); return; }
      if (pressed && p.kickCooldown <= 0 && world.rng() < 0.5) { doPass(world, p); return; }
      tx = goalX; ty = PITCH.height / 2 + (p.y - PITCH.height / 2) * 0.4; sprint = goalDist < 420;
    } else {
      // Support run: spread wide and push upfield of the carrier.
      const dir = team.attackDir;
      tx = clamp(carrier.x + dir * 170, 60, PITCH.width - 60);
      ty = clamp(carrier.y + (p.homeY - PITCH.height / 2) * 0.9, 60, PITCH.height - 60);
      sprint = Math.abs(carrier.x - p.x) > 260;
    }
  } else {
    // Defend: nearest outfielder presses the carrier, the rest drop goal-side.
    const presser = world.players
      .filter((o) => o.team === p.team && o.role !== 'GK')
      .reduce((a, b) => (dist(a.x, a.y, ball.x, ball.y) < dist(b.x, b.y, ball.x, ball.y) ? a : b));
    if (presser === p) { tx = ball.x; ty = ball.y; sprint = true; }
    else {
      const dir = team.attackDir;
      tx = clamp(ball.x - dir * 150, 60, PITCH.width - 60);
      ty = clamp(p.homeY + (ball.y - PITCH.height / 2) * 0.35, 60, PITCH.height - 60);
    }
  }
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d > 8) movePlayer(world, p, dt, dx / d, dy / d, sprint);
  else movePlayer(world, p, dt, 0, 0, false);
}

// --- step -------------------------------------------------------------------

/**
 * Advance the world one fixed step. `human` is {x, y, sprint, pass, shoot,
 * passX, passY} for the controlled player, or null when the autopilot drives
 * every player (screenshot scenes, attract mode). Returns the events bitmask.
 */
export function step(world, dt, human, controlledIndex) {
  world.events = 0;
  if (world.phase === PHASE_FULLTIME || world.phase === PHASE_TITLE) {
    updateCrowd(world, dt);
    updateConfetti(world, dt);
    return world.events;
  }
  if (world.phase === PHASE_GOAL) {
    world.banner -= dt;
    updateCrowd(world, dt);
    updateConfetti(world, dt);
    if (world.banner <= 0) {
      const conceder = world.bannerTeam === 'red' ? 'blu' : 'red';
      world.phase = PHASE_PLAY;
      resetPositions(world, conceder);
    }
    return world.events;
  }
  if (world.freeze > 0) {
    world.freeze -= dt;
    return world.events;
  }
  world.time += dt;
  if (world.time >= MATCH_SECONDS) {
    world.time = MATCH_SECONDS;
    endMatch(world);
    updateCrowd(world, dt);
    return world.events;
  }
  const carrier = ballOwner(world);
  for (let i = 0; i < world.players.length; i += 1) {
    const p = world.players[i];
    if (human && i === controlledIndex && p.team === 'red') {
      movePlayer(world, p, dt, human.x, human.y, human.sprint);
      if (human.pass) doPass(world, p, human.passX, human.passY);
      if (human.shoot) doShoot(world, p);
    } else {
      aiMove(world, p, dt);
    }
  }
  // The ball rides with its owner; otherwise it rolls free.
  const owner = ballOwner(world);
  if (owner) {
    const ball = world.ball;
    ball.x = owner.x + owner.faceX * DRIBBLE.ahead;
    ball.y = owner.y + owner.faceY * DRIBBLE.ahead;
    ball.z = 0;
    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > 7) ball.trail.shift();
    tackleCheck(world, owner);
  } else {
    ballFree(world, dt);
    tryGainPossession(world);
  }
  updateCrowd(world, dt);
  updateConfetti(world, dt);
  return world.events;
}

function updateCrowd(world, dt) {
  for (const seat of world.crowd) seat.wave += dt * (world.phase === PHASE_GOAL ? 9 : 2.2);
}

function updateConfetti(world, dt) {
  for (let i = world.confetti.length - 1; i >= 0; i -= 1) {
    const c = world.confetti[i];
    c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 260 * dt; c.life -= dt;
    if (c.life <= 0) world.confetti.splice(i, 1);
  }
}

// The player the human controls: the red outfielder nearest the ball.
export function pickControlled(world) {
  let best = 4;
  let bestD = Infinity;
  for (let i = 1; i < 5; i += 1) {
    const p = world.players[i];
    const d = dist(p.x, p.y, world.ball.x, world.ball.y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}
