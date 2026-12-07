// Ember City vs Tide United — shared pitch geometry, kits and formations.
export const VIEW_W = 1280;
export const VIEW_H = 720;

// The playing surface. Goals sit just outside the left and right lines.
export const PITCH = { x: 104, y: 132, w: 1072, h: 452 };
export const GOAL = { halfMouth: 56, depth: 30, postR: 5 };
export const MATCH_SECONDS = 180;

export const TEAMS = [
  {
    name: "EMBER CITY", short: "EMB", attacksRight: true,
    shirt: "#ff5a1f", shirtDark: "#c23a08", stripe: "#ffd23f",
    shorts: "#20142e", socks: "#ff5a1f", keeper: "#ffe14d",
  },
  {
    name: "TIDE UNITED", short: "TID", attacksRight: false,
    shirt: "#0e7fd8", shirtDark: "#075a9e", stripe: "#eaf7ff",
    shorts: "#f2f6ff", socks: "#0e7fd8", keeper: "#37e08b",
  },
];

// Seven-a-side shape, x measured from a team's own goal (0) to the far goal (1).
export const FORMATION = [
  { role: "GK", num: 1, fx: 0.035, fy: 0.50, pace: 0.82 },
  { role: "DF", num: 4, fx: 0.20, fy: 0.24, pace: 0.94 },
  { role: "DF", num: 5, fx: 0.17, fy: 0.52, pace: 0.92 },
  { role: "DF", num: 3, fx: 0.20, fy: 0.78, pace: 0.95 },
  { role: "MF", num: 8, fx: 0.40, fy: 0.34, pace: 1.00 },
  { role: "MF", num: 10, fx: 0.42, fy: 0.66, pace: 1.02 },
  { role: "FW", num: 9, fx: 0.60, fy: 0.50, pace: 1.08 },
];

export const SKIN_TONES = ["#f2c79b", "#d99e6a", "#a96b3f", "#7c4a2d", "#f7d7b0", "#8a5632", "#c98a54"];
export const HAIR_TONES = ["#17110d", "#3a2415", "#6b4423", "#0d0d12", "#8a8f98", "#241611", "#4d2f18"];

export const DIFFICULTY = [
  { name: "ROOKIE", oppSpeed: 0.86, oppPress: 0.75, keeperReach: 34, label: "1 · ROOKIE" },
  { name: "PRO", oppSpeed: 0.97, oppPress: 1.0, keeperReach: 42, label: "2 · PRO" },
  { name: "LEGEND", oppSpeed: 1.07, oppPress: 1.22, keeperReach: 50, label: "3 · LEGEND" },
];

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const lerp = (a, b, t) => a + (b - a) * t;

// Small deterministic generator so screenshot scenes and crowd layout never drift.
export function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function homeSpot(teamIndex, slot) {
  const f = FORMATION[slot];
  const fx = TEAMS[teamIndex].attacksRight ? f.fx : 1 - f.fx;
  return { x: PITCH.x + fx * PITCH.w, y: PITCH.y + f.fy * PITCH.h };
}

export function goalMouth(teamIndex) {
  // The goal a team defends: Ember on the left, Tide on the right.
  const x = TEAMS[teamIndex].attacksRight ? PITCH.x : PITCH.x + PITCH.w;
  return { x, y: PITCH.y + PITCH.h / 2 };
}

export function attackGoal(teamIndex) {
  return goalMouth(1 - teamIndex);
}

export function clockText(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
