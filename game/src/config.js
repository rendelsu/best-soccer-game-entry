// All tuning numbers for Derby Senja, the 5-a-side sunset soccer game.
// One place for every constant so a balance change never hides in logic.
export const VIEW = { width: 1280, height: 800 };

// Logical pitch size in world units. The pitch is drawn with a margin for the
// stands, so the field on screen is smaller than the canvas.
export const PITCH = { width: 1000, height: 620, marginX: 140, marginY: 90 };
export const GOAL = { width: 130, depth: 26, post: 5 };
export const BALL = { radius: 9, friction: 0.86, maxSpeed: 980 };
export const PLAYER = { radius: 16, accel: 1500, maxSpeed: 235, sprintMul: 1.35, controlRadius: 30, tackleRadius: 24 };

// A match lasts this long in real seconds; the scoreboard clock maps it to 90:00.
export const MATCH_SECONDS = 120;
export const CLOCK_MINUTES = 90;
export const GOAL_BANNER_SECONDS = 2.6;
export const KICKOFF_FREEZE_SECONDS = 0.9;

export const TEAM_RED = {
  id: 'red',
  name: 'MERAH',
  short: 'MER',
  shirt: '#e23b3b',
  shorts: '#ffffff',
  sock: '#e23b3b',
  attackDir: 1,
};
export const TEAM_BLU = {
  id: 'blu',
  name: 'BIRU',
  short: 'BIR',
  shirt: '#2f6fe0',
  shorts: '#101828',
  sock: '#2f6fe0',
  attackDir: -1,
};

// Formations: 1 keeper + 4 outfielders, as fractions of the pitch (x from the
// team's own goal, y from the top). Red attacks right, blue attacks left.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.26, y: 0.28 },
  { role: 'DF', x: 0.26, y: 0.72 },
  { role: 'MF', x: 0.52, y: 0.5 },
  { role: 'FW', x: 0.74, y: 0.5 },
];
export const SHIRT_NUMBERS = [1, 4, 5, 8, 9];

// Stamina: sprinting drains it, standing still refills it fastest.
export const STAMINA = { max: 100, sprintDrain: 26, recover: 11, tiredBelow: 25, tiredSpeed: 0.72 };

// Passing and shooting, tuned so a pass travels visibly and a shot rises.
export const PASS = { speed: 520, lead: 0.35, maxDist: 620 };
export const SHOT = { baseSpeed: 640, farBonus: 260, riseSpeed: 300, gravity: 900 };
export const DRIBBLE = { ahead: 20, kick: 260 };

// Crowd: one dot per seat is too many to animate; these are the animated ones.
export const CROWD = { rows: 3, seatsPerRow: 96, waveSpeed: 2.2 };

// Colours for the sunset stadium.
export const COLORS = {
  skyTop: '#2b1a4d',
  skyBottom: '#ff7a3d',
  stand: '#3a2b5c',
  standRoof: '#241a3d',
  grassA: '#3f9e4d',
  grassB: '#379245',
  line: 'rgba(255,255,255,0.92)',
  hudBg: 'rgba(10,12,24,0.82)',
  hudText: '#ffffff',
  gold: '#ffd34d',
};
