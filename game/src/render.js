// Everything the player sees: the sunset stadium, the pitch, the players, the
// ball and the scoreboard. The renderer only reads the world, never changes it.
import {
  BALL, COLORS, GOAL, PITCH, PLAYER, TEAM_BLU, TEAM_RED, VIEW,
} from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_TITLE, clockText } from './world.js';

const STAND_COLORS = ['#ffd34d', '#ff8a5c', '#7fd4ff', '#ffffff', '#ff6b9d', '#9dff8a'];

export function drawWorld(ctx, canvas, world, controlledIndex, elapsed) {
  const W = canvas.width;
  const H = canvas.height;
  const scale = Math.min(W / VIEW.width, H / VIEW.height);
  const ox = (W - VIEW.width * scale) / 2;
  const oy = (H - VIEW.height * scale) / 2;
  const px = ox + PITCH.marginX * scale;
  const py = oy + PITCH.marginY * scale;
  const sx = (PITCH.width * scale) / PITCH.width; // world unit -> px
  const X = (x) => px + x * sx;
  const Y = (y) => py + y * sx;
  const R = (r) => r * sx;

  // Sunset sky.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(0.55, '#7a2d6d');
  sky.addColorStop(1, COLORS.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // Sun low over the stands.
  const sunX = W * 0.78;
  const sunY = oy + 26 * scale;
  const sun = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 90 * scale);
  sun.addColorStop(0, 'rgba(255,214,120,0.95)');
  sun.addColorStop(0.35, 'rgba(255,150,80,0.55)');
  sun.addColorStop(1, 'rgba(255,120,60,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(sunX - 100 * scale, sunY - 100 * scale, 200 * scale, 200 * scale);
  ctx.fillStyle = '#ffd678';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 20 * scale, 0, Math.PI * 2);
  ctx.fill();

  drawStands(ctx, world, X, Y, R, sx, scale, ox, oy, W, H);
  drawPitch(ctx, X, Y, R, sx, scale);
  drawConfetti(ctx, world, X, Y, sx);
  drawPlayers(ctx, world, controlledIndex, X, Y, R, sx, elapsed);
  drawBall(ctx, world, X, Y, R, sx);
  drawHud(ctx, world, scale, W, ox, controlledIndex);
  if (world.phase === PHASE_GOAL) drawGoalBanner(ctx, world, scale, W, H);
  if (world.phase === PHASE_TITLE) drawTitle(ctx, world, scale, W, H);
  if (world.phase === PHASE_FULLTIME) drawFulltime(ctx, world, scale, W, H);
}

function drawStands(ctx, world, X, Y, R, sx, scale, ox, oy, W, H) {
  // Four stands around the pitch, drawn as dark bands with coloured crowd dots.
  ctx.fillStyle = COLORS.stand;
  const top = oy + 34 * scale;
  const bottom = oy + (VIEW.height - 34) * scale;
  const left = ox + 44 * scale;
  const right = ox + (VIEW.width - 44) * scale;
  ctx.fillRect(left, top, right - left, Y(0) - top);
  ctx.fillRect(left, Y(PITCH.height), right - left, bottom - Y(PITCH.height));
  ctx.fillRect(left, Y(0), X(0) - left, Y(PITCH.height) - Y(0));
  ctx.fillRect(X(PITCH.width), Y(0), right - X(PITCH.width), Y(PITCH.height) - Y(0));
  // Roof line.
  ctx.fillStyle = COLORS.standRoof;
  ctx.fillRect(left, top, right - left, 6 * scale);
  ctx.fillRect(left, bottom - 6 * scale, right - left, 6 * scale);
  // Crowd dots: deterministic seats, some bobbing in a wave.
  for (const seat of world.crowd) {
    let cx;
    let cy;
    if (seat.side === 0) { cx = left + seat.t * (right - left); cy = top + 12 * scale + Math.sin(seat.wave) * 2 * scale; }
    else if (seat.side === 1) { cx = left + seat.t * (right - left); cy = bottom - 12 * scale + Math.sin(seat.wave) * 2 * scale; }
    else if (seat.side === 2) { cx = left + 16 * scale + Math.sin(seat.wave) * 2 * scale; cy = Y(0) + seat.t * (Y(PITCH.height) - Y(0)); }
    else { cx = right - 16 * scale + Math.sin(seat.wave) * 2 * scale; cy = Y(0) + seat.t * (Y(PITCH.height) - Y(0)); }
    ctx.fillStyle = STAND_COLORS[Math.floor(seat.hue * STAND_COLORS.length) % STAND_COLORS.length];
    ctx.fillRect(cx, cy, 3.2 * scale, 3.2 * scale);
  }
}

function drawPitch(ctx, X, Y, R, sx, scale) {
  // Mowing stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.grassA : COLORS.grassB;
    ctx.fillRect(X((PITCH.width / stripes) * i), Y(0), (PITCH.width / stripes) * sx + 1, PITCH.height * sx);
  }
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 2.5 * scale;
  // Boundary.
  ctx.strokeRect(X(0), Y(0), PITCH.width * sx, PITCH.height * sx);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(X(PITCH.width / 2), Y(0));
  ctx.lineTo(X(PITCH.width / 2), Y(PITCH.height));
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(X(PITCH.width / 2), Y(PITCH.height / 2), R(78), 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.line;
  ctx.beginPath();
  ctx.arc(X(PITCH.width / 2), Y(PITCH.height / 2), R(4), 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and arcs, both ends.
  for (const dir of [1, -1]) {
    const gx = dir === 1 ? X(0) : X(PITCH.width);
    const w = 130 * sx;
    const h = 300 * sx;
    ctx.strokeRect(dir === 1 ? gx : gx - w, Y(PITCH.height / 2) - h / 2, w, h);
    const gw = 56 * sx;
    const gh = 150 * sx;
    ctx.strokeRect(dir === 1 ? gx : gx - gw, Y(PITCH.height / 2) - gh / 2, gw, gh);
    ctx.beginPath();
    ctx.arc(dir === 1 ? X(130) : X(PITCH.width - 130), Y(PITCH.height / 2), R(62), dir === 1 ? -Math.PI / 3 : Math.PI * 2 / 3, dir === 1 ? Math.PI / 3 : Math.PI * 4 / 3);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0, a1] of [
    [X(0), Y(0), 0, Math.PI / 2], [X(PITCH.width), Y(0), Math.PI / 2, Math.PI],
    [X(PITCH.width), Y(PITCH.height), Math.PI, Math.PI * 1.5], [X(0), Y(PITCH.height), Math.PI * 1.5, Math.PI * 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, R(16), a0, a1);
    ctx.stroke();
  }
  drawGoals(ctx, X, Y, R, sx, scale);
}

function drawGoals(ctx, X, Y, R, sx, scale) {
  for (const dir of [1, -1]) {
    const gx = dir === 1 ? X(0) : X(PITCH.width);
    const top = Y(PITCH.height / 2 - GOAL.width / 2);
    const h = GOAL.width * sx;
    const d = GOAL.depth * sx * dir;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(dir === 1 ? gx + d : gx + d, top, -d, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1 * scale;
    for (let i = 1; i < 5; i += 1) {
      ctx.beginPath();
      ctx.moveTo(gx + (d * i) / 5, top);
      ctx.lineTo(gx + (d * i) / 5, top + h);
      ctx.stroke();
    }
    for (let i = 1; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(gx, top + (h * i) / 4);
      ctx.lineTo(gx + d, top + (h * i) / 4);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(gx - R(GOAL.post) / 2, top - R(GOAL.post) / 2, R(GOAL.post), R(GOAL.post));
    ctx.fillRect(gx - R(GOAL.post) / 2, top + h - R(GOAL.post) / 2, R(GOAL.post), R(GOAL.post));
    ctx.fillRect(gx - R(GOAL.post) / 2, top, R(GOAL.post), h);
  }
}

function drawConfetti(ctx, world, X, Y, sx) {
  for (const c of world.confetti) {
    ctx.fillStyle = c.color;
    ctx.fillRect(X(c.x) - 3 * sx, Y(c.y) - 3 * sx, 6 * sx, 6 * sx);
  }
}

function drawPlayers(ctx, world, controlledIndex, X, Y, R, sx, elapsed) {
  // Keepers and shadows first, then outfielders, so the controlled ring is on top.
  const ordered = [...world.players.keys()].sort((a, b) => world.players[a].y - world.players[b].y);
  for (const i of ordered) {
    const p = world.players[i];
    const team = p.team === 'red' ? TEAM_RED : TEAM_BLU;
    const px = X(p.x);
    const py = Y(p.y);
    const r = R(PLAYER.radius);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(px + 3 * sx, py + 4 * sx, r * 0.95, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled-player ring, pulsing gently.
    if (i === controlledIndex && world.phase !== PHASE_TITLE) {
      const pulse = 1 + Math.sin(elapsed * 5) * 0.08;
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 3 * sx;
      ctx.beginPath();
      ctx.arc(px, py, r * 1.45 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      // Direction arrow.
      ctx.fillStyle = COLORS.gold;
      ctx.beginPath();
      ctx.moveTo(px + p.faceX * r * 2.1, py + p.faceY * r * 2.1);
      ctx.lineTo(px + p.faceX * r * 1.5 - p.faceY * r * 0.35, py + p.faceY * r * 1.5 + p.faceX * r * 0.35);
      ctx.lineTo(px + p.faceX * r * 1.5 + p.faceY * r * 0.35, py + p.faceY * r * 1.5 - p.faceX * r * 0.35);
      ctx.closePath();
      ctx.fill();
    }
    // Body: shirt circle, shorts arc, head.
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.shorts;
    ctx.beginPath();
    ctx.arc(px, py + r * 0.45, r * 0.62, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(px + p.faceX * r * 0.28, py + p.faceY * r * 0.28 - r * 0.12, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    // Shirt number, big enough to read when the screenshot is shrunk.
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.max(11, r * 0.85)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), px, py + r * 0.08);
    // Stamina arc under a tired player.
    if (p.stamina < 40) {
      ctx.strokeStyle = p.stamina < 25 ? '#ff5a5a' : COLORS.gold;
      ctx.lineWidth = 3 * sx;
      ctx.beginPath();
      ctx.arc(px, py, r + 5 * sx, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * p.stamina) / 100);
      ctx.stroke();
    }
  }
}

function drawBall(ctx, world, X, Y, R, sx) {
  const ball = world.ball;
  // Motion trail: fading white streaks behind a fast ball.
  for (let i = 0; i < ball.trail.length; i += 1) {
    const t = ball.trail[i];
    ctx.fillStyle = `rgba(255,255,255,${0.05 + (i / ball.trail.length) * 0.22})`;
    ctx.beginPath();
    ctx.arc(X(t.x), Y(t.y), R(BALL.radius) * (0.5 + (i / ball.trail.length) * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  const px = X(ball.x);
  const py = Y(ball.y) - ball.z * sx * 0.9;
  // Shadow stays on the ground while the ball rises.
  const shrink = 1 - Math.min(0.5, ball.z / 300);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(X(ball.x), Y(ball.y) + 3 * sx, R(BALL.radius) * shrink, R(BALL.radius) * 0.5 * shrink, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px, py, R(BALL.radius), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.4 * sx;
  ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(px, py, R(BALL.radius) * 0.34, 0, Math.PI * 2);
  ctx.fill();
}

function drawHud(ctx, world, scale, W, ox, controlledIndex) {
  const cx = W / 2;
  const top = 14 * scale;
  const w = 430 * scale;
  const h = 62 * scale;
  ctx.fillStyle = COLORS.hudBg;
  roundRect(ctx, cx - w / 2, top, w, h, 10 * scale);
  ctx.fill();
  ctx.fillStyle = COLORS.hudText;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold ${26 * scale}px sans-serif`;
  const score = `${world.scoreRed}  -  ${world.scoreBlu}`;
  ctx.fillStyle = COLORS.hudText;
  ctx.fillText('MERAH', cx - w * 0.32, top + h * 0.32);
  ctx.fillText('BIRU', cx + w * 0.32, top + h * 0.32);
  ctx.fillStyle = COLORS.gold;
  ctx.fillText(score, cx, top + h * 0.32);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = `bold ${19 * scale}px sans-serif`;
  const clock = world.phase === PHASE_FULLTIME ? '90:00' : clockText(world);
  const half = world.phase === PHASE_FULLTIME ? 'FULL TIME' : 'BABAK 1  •  ' + clock;
  ctx.fillText(half, cx, top + h * 0.78);
  // Stamina of the controlled player, bottom left.
  if (controlledIndex !== null && world.phase !== PHASE_TITLE && world.phase !== PHASE_FULLTIME) {
    const p = world.players[controlledIndex];
    const bw = 210 * scale;
    const bx = ox + 24 * scale;
    const by = 800 * scale - 58 * scale;
    ctx.fillStyle = COLORS.hudBg;
    roundRect(ctx, bx - 10 * scale, by - 10 * scale, bw + 20 * scale, 44 * scale, 8 * scale);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${14 * scale}px sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText('STAMINA  #' + p.num, bx, by + 2 * scale);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(bx, by + 10 * scale, bw, 8 * scale);
    ctx.fillStyle = p.stamina < 25 ? '#ff5a5a' : p.stamina < 50 ? COLORS.gold : '#58d68d';
    ctx.fillRect(bx, by + 10 * scale, bw * (p.stamina / 100), 8 * scale);
  }
  // Controls hint, bottom right — short enough to fit the canvas.
  if (world.phase !== PHASE_TITLE) {
    ctx.fillStyle = 'rgba(10,12,24,0.72)';
    ctx.font = `${13 * scale}px sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText('WASD gerak  •  Spasi umpan  •  X tembak  •  Shift sprint', W - 18 * scale, 800 * scale - 30 * scale);
  }
}

function drawGoalBanner(ctx, world, scale, W, H) {
  const team = world.bannerTeam === 'red' ? TEAM_RED : TEAM_BLU;
  ctx.fillStyle = 'rgba(10,10,20,0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = team.shirt;
  ctx.font = `bold ${92 * scale}px sans-serif`;
  ctx.fillText('GOOOL!', W / 2, H * 0.38);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${34 * scale}px sans-serif`;
  ctx.fillText(`${team.name} ${world.scoreRed} - ${world.scoreBlu}   •   ${clockText(world)}`, W / 2, H * 0.52);
  ctx.fillStyle = COLORS.gold;
  ctx.font = `${20 * scale}px sans-serif`;
  ctx.fillText('Penonton bersorak — bola melewati garis gawang!', W / 2, H * 0.6);
}

function drawTitle(ctx, world, scale, W, H) {
  ctx.fillStyle = 'rgba(10,10,26,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.gold;
  ctx.font = `bold ${30 * scale}px sans-serif`;
  ctx.fillText('DERBY SENJA  •  5 lawan 5', W / 2, H * 0.3);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${74 * scale}px sans-serif`;
  ctx.fillText('SEPAK BOLA SENJA', W / 2, H * 0.42);
  ctx.font = `${22 * scale}px sans-serif`;
  ctx.fillText('Rebut bola, umpan ke depan, tembak ke gawang — 90 menit dalam 2 menit.', W / 2, H * 0.53);
  ctx.fillStyle = '#ffd34d';
  ctx.font = `bold ${24 * scale}px sans-serif`;
  ctx.fillText('Tekan ENTER atau klik untuk kick-off', W / 2, H * 0.63);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = `${17 * scale}px sans-serif`;
  ctx.fillText('WASD / panah gerak  •  Spasi umpan  •  X tembak  •  Shift sprint  •  Tab ganti pemain  •  Klik = umpan ke titik itu', W / 2, H * 0.71);
}

function drawFulltime(ctx, world, scale, W, H) {
  ctx.fillStyle = 'rgba(10,10,26,0.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.gold;
  ctx.font = `bold ${64 * scale}px sans-serif`;
  ctx.fillText('FULL TIME', W / 2, H * 0.34);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${54 * scale}px sans-serif`;
  ctx.fillText(`MERAH ${world.scoreRed} - ${world.scoreBlu} BIRU`, W / 2, H * 0.48);
  ctx.font = `${22 * scale}px sans-serif`;
  ctx.fillText(world.message, W / 2, H * 0.58);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = `${19 * scale}px sans-serif`;
  ctx.fillText(`Umpan ${world.stats.passes}  •  Tembakan ${world.stats.shots}  •  Tekel ${world.stats.tackles}`, W / 2, H * 0.66);
  ctx.fillStyle = '#ffd34d';
  ctx.font = `bold ${22 * scale}px sans-serif`;
  ctx.fillText('Tekan R untuk main lagi', W / 2, H * 0.75);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
