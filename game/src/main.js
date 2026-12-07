// Boot, keyboard + mouse input, the frame loop, and deterministic ?shot= scenes
// (start / play / goal / end) frozen with a fixed seed for screenshots.
import { VIEW_W, VIEW_H, PITCH, GOAL, TEAMS, clamp, dist, attackGoal } from "./config.js";
import { Match } from "./match.js";
import { render } from "./render.js";
import { StadiumAudio } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const audio = new StadiumAudio();
const match = new Match(audio);

const keys = new Set();
const mouse = { x: 900, y: 358, down: false };
let chargeStartedAt = 0;

function inputVector() {
  let mx = 0, my = 0;
  if (keys.has("a") || keys.has("arrowleft")) mx -= 1;
  if (keys.has("d") || keys.has("arrowright")) mx += 1;
  if (keys.has("w") || keys.has("arrowup")) my -= 1;
  if (keys.has("s") || keys.has("arrowdown")) my += 1;
  const len = Math.hypot(mx, my) || 1;
  return { mx: mx / len, my: my / len, sprint: keys.has("shift") };
}

function bestPassTarget(from, aimX, aimY) {
  const mates = match.teamPlayers(0).filter((p) => p !== from && p.role !== "GK");
  if (aimX !== undefined) {
    mates.sort((a, b) => dist(a.x, a.y, aimX, aimY) - dist(b.x, b.y, aimX, aimY));
    return mates[0];
  }
  // Keyboard pass: favour the teammate best aligned with our facing, then forward.
  const fx = Math.cos(from.dir), fy = Math.sin(from.dir);
  mates.sort((a, b) => {
    const score = (p) => {
      const dx = p.x - from.x, dy = p.y - from.y;
      const d = Math.hypot(dx, dy) || 1;
      return (dx / d) * fx + (dy / d) * fy + (dx > 0 ? 0.35 : 0) - d / 1600;
    };
    return score(b) - score(a);
  });
  return mates[0];
}

function tryPass(aimX, aimY) {
  if (match.mode !== "play") return;
  const owner = match.ball.owner;
  if (owner && owner.team === 0) match.pass(owner, bestPassTarget(owner, aimX, aimY));
}

function beginCharge() {
  if (match.mode !== "play" || match.charging) return;
  if (match.ball.owner && match.ball.owner.team === 0) {
    match.charging = true;
    match.charge = 0;
    chargeStartedAt = performance.now();
  }
}

function releaseShot(aimX, aimY) {
  if (!match.charging) return;
  match.charging = false;
  const owner = match.ball.owner;
  if (match.mode === "play" && owner && owner.team === 0) {
    const goal = attackGoal(0);
    const tx = aimX !== undefined ? aimX : goal.x;
    const ty = aimY !== undefined ? aimY : 358 + (keys.has("w") ? -GOAL.halfMouth + 14 : keys.has("s") ? GOAL.halfMouth - 14 : 0);
    match.shoot(owner, tx, ty, Math.max(0.22, match.charge));
  }
  match.charge = 0;
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (VIEW_W / rect.width),
    y: (event.clientY - rect.top) * (VIEW_H / rect.height),
  };
}

function handleUiClick(x, y) {
  audio.ensure();
  if (match.mode === "title") {
    for (let i = 0; i < 3; i++) {
      const bx = 400 + i * 168;
      if (x >= bx && x <= bx + 152 && y >= 318 && y <= 370) {
        match.difficulty = i;
        audio.uiTick();
        return true;
      }
    }
    if (x >= 490 && x <= 790 && y >= 398 && y <= 462) { match.startMatch(); return true; }
    return true;
  }
  if (match.mode === "end" && x >= 490 && x <= 790 && y >= 548 && y <= 600) {
    match.startMatch();
    return true;
  }
  return false;
}

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
  if (event.repeat) return;
  keys.add(key === " " ? "space" : key);
  audio.ensure();

  if (key === "m") { audio.toggleMute(); return; }
  if (match.mode === "title") {
    if (key === "1" || key === "2" || key === "3") match.difficulty = Number(key) - 1;
    if (key === "enter" || key === " ") match.startMatch();
    return;
  }
  if (key === "p" || key === "escape") {
    if (match.mode === "play") match.mode = "pause";
    else if (match.mode === "pause") match.mode = "play";
    return;
  }
  if (key === "r" && (match.mode === "end" || match.mode === "pause" || match.mode === "play")) {
    match.startMatch();
    return;
  }
  if (match.mode !== "play") return;
  if (key === "j") tryPass();
  if (key === "k") beginCharge();
  if (key === " " || key === "l") {
    const owner = match.ball.owner;
    if (owner && owner.team === 1) match.tackle(match.controlled);
    else if (!owner) match.switchPlayer();
    else match.switchPlayer();
  }
});

window.addEventListener("keyup", (event) => {
  const key = event.key.toLowerCase();
  keys.delete(key === " " ? "space" : key);
  if (key === "k") releaseShot();
});

canvas.addEventListener("mousemove", (event) => {
  const p = canvasPoint(event);
  mouse.x = p.x; mouse.y = p.y;
});

canvas.addEventListener("mousedown", (event) => {
  const p = canvasPoint(event);
  mouse.x = p.x; mouse.y = p.y; mouse.down = true;
  if (handleUiClick(p.x, p.y)) return;
  if (match.mode !== "play") return;
  const owner = match.ball.owner;
  if (owner && owner.team === 0) {
    // A quick click passes; holding charges a shot toward the cursor.
    chargeStartedAt = performance.now();
    match.charging = true;
    match.charge = 0;
  } else if (owner && owner.team === 1) {
    match.tackle(match.controlled);
  }
});

canvas.addEventListener("mouseup", (event) => {
  const p = canvasPoint(event);
  mouse.down = false;
  if (match.mode !== "play" || !match.charging) { match.charging = false; match.charge = 0; return; }
  const heldMs = performance.now() - chargeStartedAt;
  match.charging = false;
  if (heldMs < 190) {
    match.charge = 0;
    tryPass(p.x, p.y);
  } else {
    const owner = match.ball.owner;
    if (owner && owner.team === 0) match.shoot(owner, p.x, p.y, Math.max(0.25, match.charge));
    match.charge = 0;
  }
});

// ---- deterministic screenshot scenes --------------------------------------
function place(team, slot, x, y, dir) {
  const p = match.players.find((q) => q.team === team && q.slot === slot);
  p.x = x; p.y = y; p.vx = 0; p.vy = 0;
  if (dir !== undefined) p.dir = dir;
  p.phase = slot * 1.7 + team;
  return p;
}

function seedStats() {
  match.stats = { shots: [7, 5], onTarget: [4, 3], passes: [38, 31], tackles: [6, 5], possession: [62, 45] };
}

function shotScene(name) {
  match.resetMatch();
  seedStats();
  if (name === "start") {
    match.mode = "title";
    match.score = [0, 0];
    match.clock = 0;
    match.stats = { shots: [0, 0], onTarget: [0, 0], passes: [0, 0], tackles: [0, 0], possession: [0, 0] };
    return;
  }
  if (name === "play") {
    match.mode = "play";
    match.score = [2, 1];
    match.clock = 107;
    // Ember break: number 10 carries through midfield, runners either side,
    // Tide press with two, keeper set. Ball trail shows the last pass.
    place(0, 0, 150, 352, 0); place(0, 1, 330, 238, 0.3); place(0, 2, 300, 392, 0.1);
    place(0, 3, 345, 492, -0.2); place(0, 4, 560, 262, 0.15);
    const carrier = place(0, 5, 688, 372, 0.05);
    place(0, 6, 872, 300, 0.1);
    place(1, 0, 1128, 344, Math.PI); place(1, 1, 958, 252, Math.PI - 0.3);
    place(1, 2, 918, 398, Math.PI + 0.15); place(1, 3, 962, 500, Math.PI + 0.3);
    place(1, 4, 782, 318, Math.PI + 0.5); place(1, 5, 760, 442, Math.PI - 0.45);
    place(1, 6, 596, 470, Math.PI - 0.2);
    carrier.vx = 180; carrier.vy = 12;
    match.ball.owner = carrier;
    match.ball.x = carrier.x + 20; match.ball.y = carrier.y + 7; match.ball.z = 0;
    match.ball.trail = Array.from({ length: 12 }, (_, i) => ({ x: carrier.x - 14 - i * 17, y: carrier.y + 10 + Math.sin(i / 2.4) * 7, z: 0 }));
    match.controlled = carrier;
    match.showBanner("", "", 0);
    return;
  }
  if (name === "goal") {
    match.mode = "goal";
    match.modeT = 99;
    match.score = [3, 1];
    match.clock = 132;
    match.lastScorer = 0;
    place(0, 0, 170, 350, 0); place(0, 1, 420, 250, 0.2); place(0, 2, 400, 430, -0.1);
    place(0, 3, 470, 520, 0); place(0, 4, 760, 268, 0.1);
    const scorer = place(0, 5, 1010, 330, 0);
    place(0, 6, 930, 440, -0.3);
    place(1, 0, 1136, 408, Math.PI); place(1, 1, 980, 240, Math.PI);
    place(1, 2, 1040, 470, Math.PI); place(1, 3, 900, 540, Math.PI);
    place(1, 4, 830, 360, Math.PI); place(1, 5, 700, 470, Math.PI);
    place(1, 6, 620, 300, Math.PI);
    for (const p of match.players) if (p.team === 0) p.celebrate = 1;
    match.players.find((p) => p.team === 1 && p.slot === 0).dive = 1;
    match.ball.owner = null;
    match.ball.x = PITCH.x + PITCH.w + 17;
    match.ball.y = 330;
    match.ball.z = 14;
    match.ball.trail = Array.from({ length: 12 }, (_, i) => ({ x: match.ball.x - 16 - i * 22, y: 330 + i * 3.4, z: 14 + i * 2 }));
    match.controlled = scorer;
    match.spawnConfetti(150);
    match.flash = 0.55;
    match.showBanner("GOAL!", `${TEAMS[0].name}  3 — 1  ${TEAMS[1].name}`, 99);
    return;
  }
  // end
  match.mode = "end";
  match.score = [3, 1];
  match.clock = 180;
  match.stats = { shots: [9, 6], onTarget: [5, 3], passes: [47, 39], tackles: [8, 7], possession: [104, 76] };
  match.spawnConfetti(110);
}

const shot = new URLSearchParams(location.search).get("shot");
if (shot && ["start", "play", "goal", "end"].includes(shot)) {
  shotScene(shot);
  render(ctx, match, 1.25);
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = clamp((now - last) / 1000, 0, 0.033);
    last = now;
    if (match.charging) {
      match.charge = clamp((now - chargeStartedAt) / 850, 0, 1);
      const owner = match.ball.owner;
      if (owner && owner.team === 0 && mouse.down) owner.dir = Math.atan2(mouse.y - owner.y, mouse.x - owner.x);
    }
    match.update(dt, inputVector());
    render(ctx, match, now / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
