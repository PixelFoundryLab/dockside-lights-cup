// Dockside Lights Cup — every tuning number, team and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size. Rainy night on the docks:
// floodlit green pitch, two tiers of stands, amber cranes against teal gulls.

export const VIEW = { width: 1280, height: 720 };

/** The pitch rectangle inside the stands. Goals sit on its left and right edges. */
export const PITCH = { x: 44, y: 76, width: 1192, height: 568 };

/** Goal mouths: centred on the pitch's left and right edges. */
export const GOAL = { halfWidth: 46, depth: 16, post: 5 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A match is two halves of this many real seconds; the clock shows 0-45 then 45-90. */
export const HALF_SECONDS = 90;

/** How far a kickoff puts the ball from the centre spot, and how long the whistle waits. */
export const KICKOFF = { countdown: 1.6, afterGoal: 2.6, halfTime: 3.0 };

export const BALL = {
  radius: 9,
  friction: 0.55,
  stopSpeed: 6,
  maxSpeed: 780,
  /** Gravity on the ball's height (z), in px/s^2: shots rise and fall back down. */
  gravity: 900,
  /** How many past positions the trail keeps, for the motion blur at speed. */
  trail: 14,
};

export const PLAYER = {
  radius: 13,
  walkSpeed: 165,
  sprintSpeed: 265,
  accel: 1500,
  /** How close a player must be to take control of a loose ball. */
  controlRadius: 22,
  /** How close the carrier's foot keeps the ball while dribbling. */
  dribbleGap: 20,
  /** A tackle wins the ball inside this range, then needs a breather. */
  tackleRadius: 26,
  tackleCooldown: 0.9,
};

export const PASS = {
  speed: 430,
  lead: 0.35,
  maxRange: 520,
  /** A pass is "good" when the receiver can take it without a defender closer. */
  receiveRadius: 26,
};

export const SHOT = {
  minPower: 380,
  maxPower: 760,
  /** Shots rise: this is the upward speed at the kick, before gravity pulls them down. */
  rise: 260,
  /** How far from goal a shot may still be taken, in pixels. */
  range: 340,
  /** The keeper's dive covers this many pixels a second once he commits. */
  keeperDive: 380,
};

export const STAMINA = {
  max: 100,
  sprintDrain: 26,
  walkDrain: 2,
  regen: 11,
  /** Below this the legs go: the player runs slower even without sprinting. */
  tiredBelow: 25,
  tiredFactor: 0.82,
};

export const PRESS = {
  /** A defender inside this range of the carrier is pressing him. */
  radius: 150,
  /** The presser closes at this fraction of his sprint speed. */
  closeSpeed: 0.92,
  /** The second defender holds this far off, cutting the passing lane. */
  coverGap: 90,
};

/** Crowd rows: how many fans a stand row holds, and how high they jump on a goal. */
export const CROWD = {
  rowsTop: 3,
  rowsBottom: 3,
  jump: 9,
  excitementDecay: 0.25,
};

export const TEAMS = {
  amber: {
    id: 'amber',
    name: 'AMBER CRANES',
    short: 'AMB',
    dock: 'Crane Berth 7',
    shirt: '#f5a623',
    shirtDark: '#c47f0e',
    shorts: '#2b2b33',
    socks: '#f5a623',
    skin: ['#8d5a3b', '#c68e5e', '#6b4226', '#e0ac69', '#a06a42'],
    attacksRight: true,
  },
  teal: {
    id: 'teal',
    name: 'TEAL GULLS',
    short: 'TEA',
    dock: 'Gull Pier 3',
    shirt: '#17b8a6',
    shirtDark: '#0d7d70',
    shorts: '#123a3f',
    socks: '#17b8a6',
    skin: ['#8d5a3b', '#c68e5e', '#6b4226', '#e0ac69', '#a06a42'],
    attacksRight: false,
  },
};

/** Roles in a 5-a-side side: goalkeeper, two defenders, a midfielder, a forward. */
export const ROLES = ['GK', 'DF', 'DF', 'MF', 'FW'];

/**
 * Home spots, as fractions of the pitch, for a team attacking right.
 * The mirror (1 - x) is used for the team attacking left.
 */
export const FORMATION = {
  GK: [0.05, 0.5],
  DF: [0.22, 0.28],
  DF2: [0.22, 0.72],
  MF: [0.45, 0.5],
  FW: [0.66, 0.5],
};

export const PALETTE = {
  night: '#0b1020',
  stand: '#171d33',
  standEdge: '#232c4a',
  pitchA: '#2e8b46',
  pitchB: '#2a7d3f',
  pitchLine: '#e8f2e4',
  pitchLineSoft: 'rgba(232,242,228,0.55)',
  goalNet: 'rgba(240,244,240,0.85)',
  goalFrame: '#f2f5f2',
  ball: '#f4f1e6',
  ballPatch: '#20242e',
  text: '#f2f5f2',
  muted: '#9aa7bd',
  amber: '#f5a623',
  teal: '#17b8a6',
  rain: 'rgba(190,210,235,0.35)',
  floodlight: 'rgba(255,244,200,0.10)',
  banner: '#10182e',
  bannerEdge: '#f5a623',
  whistle: '#ffd34d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
