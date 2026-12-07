// Broadcast-style rendering: striped pitch, crowd stands, ad boards, kits with
// numbers, shadows, ball trail, score bug, clock, stats and full-time panel.
import { VIEW_W, VIEW_H, PITCH, GOAL, TEAMS, DIFFICULTY, clamp, clockText, mulberry } from "./config.js";

const FONT = "'Segoe UI', system-ui, Arial, sans-serif";
const crowdDots = (() => {
  const rng = mulberry(777);
  const dots = [];
  const palette = ["#ffd9a0", "#f2f6ff", "#ff8a5c", "#7cc4ff", "#ffe14d", "#b8e6c9", "#e8a0bf"];
  for (let i = 0; i < 2600; i++) {
    const top = rng() < 0.62;
    dots.push({
      x: rng() * VIEW_W,
      y: top ? 6 + rng() * 92 : 648 + rng() * 64,
      r: 2 + rng() * 2.6,
      c: palette[Math.floor(rng() * palette.length)],
      bob: rng() * 6.28,
    });
  }
  return dots;
})();

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function text(ctx, str, x, y, size, color, align = "left", weight = 800) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function drawStadium(ctx, match, time) {
  // Night sky / stand shell.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, "#0b1e3a");
  sky.addColorStop(0.18, "#123058");
  sky.addColorStop(0.2, "#0d3d24");
  sky.addColorStop(1, "#082b18");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Crowd.
  for (const d of crowdDots) {
    const bounce = match.mode === "goal" || match.mode === "end" ? Math.abs(Math.sin(time * 7 + d.bob)) * 4 : Math.sin(time * 1.6 + d.bob) * 0.8;
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.arc(d.x, d.y - bounce, d.r, 0, 6.29);
    ctx.fill();
  }
  // Stand fascia + banners.
  ctx.fillStyle = "#101c30";
  ctx.fillRect(0, 100, VIEW_W, 26);
  ctx.fillRect(0, 622, VIEW_W, 24);
  text(ctx, "★ EMBER CITY ★", 210, 113, 19, "#ffb37a", "center", 900);
  text(ctx, "TIDE UNITED ~ WAVE ON ~", 1065, 113, 19, "#9fdcff", "center", 900);
  text(ctx, "ARCADE CUP FINAL", 640, 113, 17, "#ffffff", "center", 900);

  // Floodlight glow.
  for (const fx of [70, 1210]) {
    const glow = ctx.createRadialGradient(fx, 26, 4, fx, 26, 190);
    glow.addColorStop(0, "rgba(255,250,210,0.85)");
    glow.addColorStop(1, "rgba(255,250,210,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(fx - 200, 0, 400, 230);
    ctx.fillStyle = "#fffbe8";
    for (let i = 0; i < 4; i++) ctx.fillRect(fx - 24 + i * 13, 12, 9, 9);
  }

  drawPitch(ctx);
  drawAdBoards(ctx);
}

function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  // Apron.
  ctx.fillStyle = "#0e5c2e";
  ctx.fillRect(x - 44, y - 8, w + 88, h + 16);
  // Mowing stripes.
  const stripes = 14;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? "#1d9e4b" : "#23b355";
    ctx.fillRect(x + (w / stripes) * i, y, w / stripes + 1, h);
  }
  // Soft vignette light pool.
  const pool = ctx.createRadialGradient(640, 358, 120, 640, 358, 760);
  pool.addColorStop(0, "rgba(255,255,220,0.10)");
  pool.addColorStop(1, "rgba(0,40,16,0.20)");
  ctx.fillStyle = pool;
  ctx.fillRect(x, y, w, h);

  ctx.strokeStyle = "rgba(255,255,255,0.95)";
  ctx.lineWidth = 3.5;
  ctx.strokeRect(x, y, w, h);
  // Halfway + centre circle.
  ctx.beginPath(); ctx.moveTo(640, y); ctx.lineTo(640, y + h); ctx.stroke();
  ctx.beginPath(); ctx.arc(640, 358, 74, 0, 6.29); ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.arc(640, 358, 5, 0, 6.29); ctx.fill();

  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.lineWidth = 3.5;
    ctx.fillStyle = "#fff";
    // Penalty box, six-yard box, spot, arc.
    ctx.strokeRect(side === 0 ? gx : gx - 150, 358 - 132, 150, 264);
    ctx.strokeRect(side === 0 ? gx : gx - 58, 358 - 66, 58, 132);
    ctx.beginPath(); ctx.arc(gx + dir * 104, 358, 4.5, 0, 6.29); ctx.fill();
    ctx.beginPath();
    ctx.arc(gx + dir * 104, 358, 62, dir > 0 ? -0.93 : Math.PI - 0.93, dir > 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
    drawGoal(ctx, gx, dir);
  }
  // Corner arcs + flags.
  for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
    ctx.beginPath(); ctx.arc(cx, cy, 13, 0, 6.29); ctx.stroke();
    ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - 20); ctx.stroke();
    ctx.fillStyle = "#ff5a1f";
    ctx.beginPath(); ctx.moveTo(cx, cy - 20); ctx.lineTo(cx + 13, cy - 15); ctx.lineTo(cx, cy - 10); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.95)"; ctx.lineWidth = 3.5;
  }
}

function drawGoal(ctx, gx, dir) {
  const top = 358 - GOAL.halfMouth;
  const depthX = gx - dir * GOAL.depth;
  // Net box with mesh.
  ctx.fillStyle = "rgba(240,248,255,0.30)";
  ctx.fillRect(Math.min(gx, depthX), top, GOAL.depth, GOAL.halfMouth * 2);
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    const nx = gx - dir * (GOAL.depth / 5) * i;
    ctx.beginPath(); ctx.moveTo(nx, top); ctx.lineTo(nx, top + GOAL.halfMouth * 2); ctx.stroke();
  }
  for (let i = 1; i < 8; i++) {
    const ny = top + (GOAL.halfMouth * 2 / 8) * i;
    ctx.beginPath(); ctx.moveTo(Math.min(gx, depthX), ny); ctx.lineTo(Math.max(gx, depthX), ny); ctx.stroke();
  }
  // Frame + posts.
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 5;
  ctx.strokeRect(Math.min(gx, depthX), top, GOAL.depth, GOAL.halfMouth * 2);
  ctx.fillStyle = "#ffffff";
  for (const py of [top, top + GOAL.halfMouth * 2]) {
    ctx.beginPath(); ctx.arc(gx, py, GOAL.postR + 1.5, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "#c33"; ctx.lineWidth = 2; ctx.stroke();
  }
}

function drawAdBoards(ctx) {
  const boards = [
    ["EMBER COLA", "#ff5a1f"], ["TIDE BANK", "#0e7fd8"], ["GOAL! SNACKS", "#ffd23f"],
    ["NOVA BOOTS", "#37e08b"], ["ARCADE CUP", "#ff4d8d"], ["PULSE FM 99", "#7c5cff"],
  ];
  const bw = VIEW_W / boards.length;
  boards.forEach(([label, color], i) => {
    ctx.fillStyle = "#0d1626";
    ctx.fillRect(i * bw + 2, 592, bw - 4, 28);
    ctx.fillStyle = color;
    ctx.fillRect(i * bw + 2, 592, bw - 4, 4);
    text(ctx, label, i * bw + bw / 2, 609, 17, "#ffffff", "center", 900);
  });
}

export function drawBall(ctx, ball) {
  // Trail reads at speed.
  ball.trail.forEach((t, i) => {
    const a = 0.30 * (1 - i / ball.trail.length);
    ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y - t.z * 0.55, 7 * (1 - i / 22), 0, 6.29);
    ctx.fill();
  });
  // Shadow stays on the grass while the ball rises.
  ctx.fillStyle = "rgba(0,30,12,0.42)";
  ctx.beginPath();
  ctx.ellipse(ball.x + 3, ball.y + 7, 10 - Math.min(4, ball.z / 22), 4, 0, 0, 6.29);
  ctx.fill();
  const r = 8.5 + Math.min(5, ball.z / 16);
  const by = ball.y - ball.z * 0.55;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(ball.x, by, r, 0, 6.29); ctx.fill();
  ctx.strokeStyle = "#18202c"; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = "#18202c";
  const spin = (ball.x + ball.y) / 26;
  for (let i = 0; i < 5; i++) {
    const a = spin + (i / 5) * 6.283;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * r * 0.58, by + Math.sin(a) * r * 0.58, r * 0.24, 0, 6.29);
    ctx.fill();
  }
  ctx.beginPath(); ctx.arc(ball.x, by, r * 0.3, 0, 6.29); ctx.fill();
}

export function drawPlayer(ctx, p, match, time) {
  const kit = TEAMS[p.team];
  const shirt = p.role === "GK" ? kit.keeper : kit.shirt;
  const shirtDark = p.role === "GK" ? "#c9a90a" : kit.shirtDark;
  const moving = Math.hypot(p.vx, p.vy) > 24;
  const bob = moving ? Math.abs(Math.sin(p.phase)) * 2.4 : Math.sin(time * 2 + p.slot) * 0.7;
  const lungeTilt = p.lunge > 0 ? 7 : 0;
  const diveShift = p.dive ? p.dive * 16 : 0;
  const cx = p.x + Math.cos(p.dir) * lungeTilt;
  const cy = p.y + diveShift - bob;
  const facing = Math.cos(p.dir) >= 0 ? 1 : -1;

  // Shadow.
  ctx.fillStyle = "rgba(0,30,12,0.40)";
  ctx.beginPath(); ctx.ellipse(p.x + 3, p.y + 17, 15, 5, 0, 0, 6.29); ctx.fill();

  // Controlled marker: pulsing ring + chevron.
  if (p === match.controlled && match.mode === "play") {
    ctx.strokeStyle = "#ffd23f";
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 16, 20 + Math.sin(time * 6) * 2, 8, 0, 0, 6.29); ctx.stroke();
    ctx.fillStyle = "#ffd23f";
    const ay = cy - 46 + Math.sin(time * 6) * 3;
    ctx.beginPath(); ctx.moveTo(cx - 8, ay); ctx.lineTo(cx + 8, ay); ctx.lineTo(cx, ay + 10); ctx.fill();
  }
  if (match.ball.owner === p) {
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 16, 17, 7, 0, 0, 6.29); ctx.stroke();
  }

  const legSwing = moving ? Math.sin(p.phase) * 9 : 3.5;
  ctx.lineCap = "round";
  // Legs + socks + boots.
  for (const s of [-1, 1]) {
    const footX = cx + s * 5 + legSwing * s * facing * 0.7;
    ctx.strokeStyle = p.skin; ctx.lineWidth = 5.5;
    ctx.beginPath(); ctx.moveTo(cx + s * 5, cy + 6); ctx.lineTo(footX, cy + 15); ctx.stroke();
    ctx.strokeStyle = kit.socks; ctx.lineWidth = 5.5;
    ctx.beginPath(); ctx.moveTo(footX, cy + 11); ctx.lineTo(footX, cy + 16); ctx.stroke();
    ctx.fillStyle = "#14181f";
    ctx.fillRect(footX - 2, cy + 15, 9 * facing > 0 ? 9 : 9, 4);
  }
  // Shorts.
  ctx.fillStyle = kit.shorts;
  rr(ctx, cx - 10, cy - 2, 20, 11, 3); ctx.fill();
  // Arms: raised when celebrating, spread for a keeper dive.
  ctx.strokeStyle = p.skin; ctx.lineWidth = 5;
  for (const s of [-1, 1]) {
    let hx, hy;
    if (p.celebrate) { hx = cx + s * 15; hy = cy - 30; }
    else if (p.dive) { hx = cx + s * 17; hy = cy - 12 + p.dive * 8; }
    else { hx = cx + s * 14; hy = cy + 2 + (moving ? Math.sin(p.phase) * 4 * s : 0); }
    ctx.beginPath(); ctx.moveTo(cx + s * 9, cy - 16); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = shirt; ctx.lineWidth = 6.5;
    ctx.beginPath(); ctx.moveTo(cx + s * 9, cy - 16); ctx.lineTo(cx + s * 12, cy - 11); ctx.stroke();
    ctx.strokeStyle = p.skin; ctx.lineWidth = 5;
  }
  // Torso with sash stripe.
  const torso = ctx.createLinearGradient(cx - 11, cy - 22, cx + 11, cy);
  torso.addColorStop(0, shirt);
  torso.addColorStop(1, shirtDark);
  ctx.fillStyle = torso;
  rr(ctx, cx - 11, cy - 23, 22, 23, 6); ctx.fill();
  ctx.save();
  rr(ctx, cx - 11, cy - 23, 22, 23, 6); ctx.clip();
  ctx.fillStyle = kit.stripe;
  ctx.beginPath();
  ctx.moveTo(cx - 11, cy - 8); ctx.lineTo(cx + 11, cy - 20); ctx.lineTo(cx + 11, cy - 13); ctx.lineTo(cx - 11, cy - 1);
  ctx.fill();
  ctx.restore();
  // Shirt number.
  text(ctx, String(p.num), cx, cy - 12, 13, "#ffffff", "center", 900);
  // Head + hair.
  ctx.fillStyle = p.skin;
  ctx.beginPath(); ctx.arc(cx, cy - 31, 8.2, 0, 6.29); ctx.fill();
  ctx.fillStyle = p.hair;
  ctx.beginPath(); ctx.arc(cx, cy - 34, 8.2, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillRect(cx - 8.2, cy - 35, 16.4, 3.4);
}

export function drawHud(ctx, match, time) {
  // Score bug.
  const bx = 26, by = 18;
  ctx.fillStyle = "rgba(8,16,30,0.92)";
  rr(ctx, bx, by, 376, 62, 12); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = TEAMS[0].shirt; rr(ctx, bx + 12, by + 13, 30, 36, 6); ctx.fill();
  ctx.fillStyle = TEAMS[1].shirt; rr(ctx, bx + 334, by + 13, 30, 36, 6); ctx.fill();
  text(ctx, TEAMS[0].short, bx + 52, by + 32, 25, "#ffffff", "left", 900);
  text(ctx, `${match.score[0]} – ${match.score[1]}`, bx + 188, by + 32, 34, "#ffd23f", "center", 900);
  text(ctx, TEAMS[1].short, bx + 324, by + 32, 25, "#ffffff", "right", 900);
  // Clock + LIVE.
  ctx.fillStyle = "rgba(8,16,30,0.92)";
  rr(ctx, bx + 386, by, 128, 62, 12); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.stroke();
  text(ctx, clockText(match.clock), bx + 450, by + 27, 30, "#ffffff", "center", 900);
  if (match.mode === "play" || match.mode === "goal") {
    ctx.fillStyle = Math.sin(time * 5) > -0.2 ? "#ff3040" : "#8c1620";
    ctx.beginPath(); ctx.arc(bx + 416, by + 50, 5, 0, 6.29); ctx.fill();
    text(ctx, "LIVE", bx + 428, by + 51, 14, "#ffb3ba", "left", 900);
  } else {
    text(ctx, match.mode === "end" ? "FULL TIME" : "ARCADE CUP", bx + 450, by + 51, 13, "#9fdcff", "center", 900);
  }

  // Mini stats top-right.
  const sx = 912, sy = 18;
  ctx.fillStyle = "rgba(8,16,30,0.88)";
  rr(ctx, sx, sy, 342, 62, 12); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.30)"; ctx.stroke();
  text(ctx, `SHOTS  ${match.stats.shots[0]} — ${match.stats.shots[1]}`, sx + 18, sy + 20, 17, "#ffffff", "left", 800);
  text(ctx, `ON TARGET  ${match.stats.onTarget[0]} — ${match.stats.onTarget[1]}`, sx + 178, sy + 20, 17, "#cfe6ff", "left", 800);
  const poss = match.possessionPct();
  text(ctx, `POSSESSION ${poss}%`, sx + 18, sy + 46, 15, "#ffd9a0", "left", 800);
  ctx.fillStyle = TEAMS[1].shirt; rr(ctx, sx + 152, sy + 39, 168, 13, 6); ctx.fill();
  ctx.fillStyle = TEAMS[0].shirt; rr(ctx, sx + 152, sy + 39, 168 * poss / 100, 13, 6); ctx.fill();

  // Bottom hint + stamina / charge.
  ctx.fillStyle = "rgba(8,16,30,0.82)";
  rr(ctx, 26, 664, 878, 42, 10); ctx.fill();
  text(ctx, "WASD move · SHIFT sprint · J/click pass · hold K/mouse shoot · SPACE tackle · P pause",
    42, 686, 17, "#eaf2ff", "left", 700);
  const p = match.controlled;
  ctx.fillStyle = "rgba(8,16,30,0.82)";
  rr(ctx, 920, 664, 334, 42, 10); ctx.fill();
  text(ctx, "STAMINA", 936, 686, 14, "#b8e6c9", "left", 900);
  ctx.fillStyle = "#23344d"; rr(ctx, 1022, 677, 118, 16, 8); ctx.fill();
  ctx.fillStyle = p && p.stamina > 0.25 ? "#37e08b" : "#ff3040";
  if (p) { rr(ctx, 1022, 677, 118 * clamp(p.stamina, 0, 1), 16, 8); ctx.fill(); }
  if (match.charging || match.charge > 0) {
    text(ctx, "POWER", 1152, 686, 14, "#ffd23f", "left", 900);
    ctx.fillStyle = "#23344d"; rr(ctx, 1206, 677, 40, 16, 8); ctx.fill();
    ctx.fillStyle = match.charge > 0.82 ? "#ff3040" : "#ffd23f";
    rr(ctx, 1206, 677, 40 * clamp(match.charge, 0, 1), 16, 8); ctx.fill();
  }
}

export function drawBanner(ctx, match) {
  if (match.bannerT <= 0 || !match.banner) return;
  const pop = clamp((1.6 - match.bannerT) * 5, 0, 1);
  const scale = 0.82 + pop * 0.18;
  ctx.save();
  ctx.translate(640, 300);
  ctx.scale(scale, scale);
  ctx.fillStyle = "rgba(6,12,24,0.78)";
  rr(ctx, -330, -64, 660, match.bannerSub ? 128 : 96, 20); ctx.fill();
  ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 3.5; ctx.stroke();
  text(ctx, match.banner, 0, match.bannerSub ? -24 : 0, 64, "#ffffff", "center", 900);
  if (match.bannerSub) text(ctx, match.bannerSub, 0, 32, 24, "#ffd23f", "center", 800);
  ctx.restore();
}

export function drawConfetti(ctx, match) {
  for (const c of match.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.w / 2, -c.w / 4, c.w, c.w / 2);
    ctx.restore();
  }
}

export function drawTitle(ctx, match) {
  ctx.fillStyle = "rgba(4,10,20,0.55)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = "rgba(8,16,30,0.94)";
  rr(ctx, 290, 128, 700, 452, 24); ctx.fill();
  ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 3.5; ctx.stroke();
  text(ctx, "EMBER CITY", 640, 182, 54, "#ff8a5c", "center", 900);
  text(ctx, "vs  TIDE UNITED", 640, 232, 40, "#7cc4ff", "center", 900);
  text(ctx, "7-a-side arcade soccer · 3-minute match · shape the move, beat the press", 640, 276, 19, "#eaf2ff", "center", 700);
  DIFFICULTY.forEach((d, i) => {
    const x = 400 + i * 168, y = 318;
    const selected = match.difficulty === i;
    ctx.fillStyle = selected ? "#ffd23f" : "#16263f";
    rr(ctx, x, y, 152, 52, 12); ctx.fill();
    ctx.strokeStyle = selected ? "#ffffff" : "rgba(255,255,255,0.4)"; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, d.label, x + 76, y + 27, 19, selected ? "#14181f" : "#ffffff", "center", 900);
  });
  ctx.fillStyle = "#ff5a1f";
  rr(ctx, 490, 398, 300, 64, 16); ctx.fill();
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, "▶  KICK OFF", 640, 431, 30, "#ffffff", "center", 900);
  text(ctx, "WASD / arrows move · SHIFT sprint · J or click pass", 640, 496, 19, "#cfe6ff", "center", 700);
  text(ctx, "Hold K/mouse charge shot · SPACE tackle · P pause · M mute", 640, 526, 19, "#cfe6ff", "center", 700);
}

export function drawEnd(ctx, match) {
  ctx.fillStyle = "rgba(4,10,20,0.58)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = "rgba(8,16,30,0.95)";
  rr(ctx, 310, 118, 660, 484, 24); ctx.fill();
  ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 3.5; ctx.stroke();
  const winner = match.score[0] === match.score[1] ? "HONOURS EVEN" :
    `${TEAMS[match.score[0] > match.score[1] ? 0 : 1].name} WIN!`;
  text(ctx, "FULL TIME", 640, 168, 52, "#ffffff", "center", 900);
  text(ctx, winner, 640, 214, 28, "#ffd23f", "center", 900);
  ctx.fillStyle = TEAMS[0].shirt; rr(ctx, 400, 242, 54, 54, 10); ctx.fill();
  ctx.fillStyle = TEAMS[1].shirt; rr(ctx, 826, 242, 54, 54, 10); ctx.fill();
  text(ctx, TEAMS[0].short, 472, 270, 30, "#ffffff", "left", 900);
  text(ctx, `${match.score[0]} — ${match.score[1]}`, 640, 270, 54, "#ffd23f", "center", 900);
  text(ctx, TEAMS[1].short, 808, 270, 30, "#ffffff", "right", 900);
  const rows = [
    ["Shots", match.stats.shots[0], match.stats.shots[1]],
    ["On target", match.stats.onTarget[0], match.stats.onTarget[1]],
    ["Passes", match.stats.passes[0], match.stats.passes[1]],
    ["Tackles won", match.stats.tackles[0], match.stats.tackles[1]],
    ["Possession", `${match.possessionPct()}%`, `${100 - match.possessionPct()}%`],
  ];
  rows.forEach(([label, a, b], i) => {
    const y = 344 + i * 40;
    if (i % 2 === 0) { ctx.fillStyle = "rgba(255,255,255,0.07)"; rr(ctx, 390, y - 18, 500, 36, 8); ctx.fill(); }
    text(ctx, String(a), 470, y, 24, "#ffb37a", "center", 900);
    text(ctx, label, 640, y, 21, "#eaf2ff", "center", 700);
    text(ctx, String(b), 810, y, 24, "#9fdcff", "center", 900);
  });
  ctx.fillStyle = "#ff5a1f";
  rr(ctx, 490, 548, 300, 52, 14); ctx.fill();
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, "↻  REMATCH  (R)", 640, 575, 25, "#ffffff", "center", 900);
}

export function drawPause(ctx) {
  ctx.fillStyle = "rgba(4,10,20,0.55)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, "PAUSED", 640, 330, 64, "#ffffff", "center", 900);
  text(ctx, "P resume · R restart · M mute", 640, 388, 24, "#ffd23f", "center", 800);
}

export function render(ctx, match, time) {
  drawStadium(ctx, match, time);
  const sorted = [...match.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, match, time);
  drawBall(ctx, match.ball);
  drawConfetti(ctx, match);
  if (match.flash > 0) {
    ctx.fillStyle = `rgba(255,255,240,${(match.flash * 0.35).toFixed(3)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  drawHud(ctx, match, time);
  if (match.mode === "title") drawTitle(ctx, match);
  else if (match.mode === "end") drawEnd(ctx, match);
  else if (match.mode === "pause") drawPause(ctx);
  else drawBanner(ctx, match);
}
