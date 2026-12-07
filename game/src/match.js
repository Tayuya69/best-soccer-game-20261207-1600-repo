// Match simulation: ball physics, team AI (pressing, marking, runs, keeper dives),
// passing lanes, charged shots, tackles, restarts, clock and stats.
import {
  PITCH, GOAL, MATCH_SECONDS, TEAMS, FORMATION, SKIN_TONES, HAIR_TONES,
  DIFFICULTY, clamp, dist, homeSpot, goalMouth, attackGoal, mulberry,
} from "./config.js";

const PLAYER_R = 13;
const BALL_R = 8;

export class Match {
  constructor(audio) {
    this.audio = audio;
    this.rng = mulberry(20261207);
    this.difficulty = 1;
    this.resetMatch();
    this.mode = "title";
  }

  makePlayers() {
    const players = [];
    for (let team = 0; team < 2; team++) {
      for (let slot = 0; slot < FORMATION.length; slot++) {
        const home = homeSpot(team, slot);
        players.push({
          team, slot, role: FORMATION[slot].role, num: FORMATION[slot].num,
          pace: FORMATION[slot].pace, home,
          x: home.x, y: home.y, vx: 0, vy: 0,
          dir: team === 0 ? 0 : Math.PI, phase: this.rng() * 6.28,
          skin: SKIN_TONES[(slot + team * 3) % SKIN_TONES.length],
          hair: HAIR_TONES[(slot * 2 + team) % HAIR_TONES.length],
          stamina: 1, lunge: 0, dive: 0, celebrate: 0, stun: 0,
          tx: home.x, ty: home.y,
        });
      }
    }
    return players;
  }

  resetMatch() {
    this.players = this.makePlayers();
    this.ball = { x: 640, y: 358, vx: 0, vy: 0, z: 0, vz: 0, owner: null, receiver: null, trail: [], lastTouch: 0, shotBy: -1 };
    this.score = [0, 0];
    this.clock = 0;
    this.stats = { shots: [0, 0], onTarget: [0, 0], passes: [0, 0], tackles: [0, 0], possession: [0, 0] };
    this.banner = "";
    this.bannerSub = "";
    this.bannerT = 0;
    this.modeT = 0;
    this.charge = 0;
    this.charging = false;
    this.confetti = [];
    this.flash = 0;
    this.kickoff(0);
  }

  kickoff(teamWithBall) {
    for (const p of this.players) {
      const home = homeSpot(p.team, p.slot);
      p.x = home.x; p.y = home.y; p.vx = 0; p.vy = 0; p.celebrate = 0; p.dive = 0; p.lunge = 0;
      p.dir = p.team === 0 ? 0 : Math.PI;
    }
    const fw = this.players.find((p) => p.team === teamWithBall && p.role === "FW");
    fw.x = 640 + (teamWithBall === 0 ? -26 : 26);
    fw.y = 358;
    this.ball.x = 640; this.ball.y = 358; this.ball.vx = 0; this.ball.vy = 0;
    this.ball.z = 0; this.ball.vz = 0; this.ball.owner = fw; this.ball.receiver = null;
    this.ball.trail = []; this.ball.shotBy = -1;
    this.controlled = this.players.find((p) => p.team === 0 && p.role === "FW");
  }

  startMatch() {
    this.resetMatch();
    this.mode = "play";
    this.showBanner("KICK OFF", `${TEAMS[0].name} vs ${TEAMS[1].name} · ${DIFFICULTY[this.difficulty].name}`);
    this.audio?.ensure();
    this.audio?.whistle(1);
  }

  showBanner(text, sub = "", seconds = 1.6) {
    this.banner = text; this.bannerSub = sub; this.bannerT = seconds;
  }

  teamPlayers(team) { return this.players.filter((p) => p.team === team); }

  nearest(team, x, y, skipKeeper = false) {
    let best = null, bestD = Infinity;
    for (const p of this.players) {
      if (p.team !== team || (skipKeeper && p.role === "GK")) continue;
      const d = dist(p.x, p.y, x, y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  possessionTeam() {
    if (this.ball.owner) return this.ball.owner.team;
    return this.ball.lastTouch;
  }

  // ---- actions -----------------------------------------------------------
  pass(from, target) {
    if (!target || target === from) return;
    const lead = 0.32;
    const tx = target.x + target.vx * lead;
    const ty = target.y + target.vy * lead;
    const d = dist(from.x, from.y, tx, ty);
    const speed = clamp(300 + d * 1.15, 330, 720);
    const a = Math.atan2(ty - from.y, tx - from.x);
    this.ball.owner = null;
    this.ball.receiver = target;
    this.ball.vx = Math.cos(a) * speed;
    this.ball.vy = Math.sin(a) * speed;
    this.ball.z = 0; this.ball.vz = 0; this.ball.shotBy = -1;
    this.ball.lastTouch = from.team;
    from.dir = a;
    this.stats.passes[from.team]++;
    this.audio?.kick(0.35);
  }

  shoot(from, aimX, aimY, power) {
    const a = Math.atan2(aimY - from.y, aimX - from.x);
    const speed = 560 + power * 620;
    this.ball.owner = null;
    this.ball.receiver = null;
    this.ball.vx = Math.cos(a) * speed;
    this.ball.vy = Math.sin(a) * speed;
    this.ball.vz = 90 + power * 230;
    this.ball.shotBy = from.team;
    this.ball.lastTouch = from.team;
    from.dir = a;
    this.stats.shots[from.team]++;
    this.audio?.kick(0.55 + power * 0.45);
    this.audio?.crowdSwell(0.35 + power * 0.4);
  }

  tackle(p) {
    if (p.lunge > 0 || p.stun > 0) return;
    p.lunge = 0.32;
    const owner = this.ball.owner;
    if (!owner || owner.team === p.team) return;
    const d = dist(p.x, p.y, owner.x, owner.y);
    if (d < 46) {
      const winChance = clamp(1.15 - d / 52, 0.25, 0.92);
      if (this.rng() < winChance) {
        this.ball.owner = p;
        this.ball.lastTouch = p.team;
        owner.stun = 0.55;
        this.stats.tackles[p.team]++;
        this.audio?.tackle();
        if (p.team === 0) this.controlled = p;
      } else {
        p.stun = 0.5;
        this.audio?.tackle();
      }
    }
  }

  switchPlayer() {
    const mates = this.teamPlayers(0).filter((p) => p.role !== "GK");
    mates.sort((a, b) => dist(a.x, a.y, this.ball.x, this.ball.y) - dist(b.x, b.y, this.ball.x, this.ball.y));
    const idx = mates.indexOf(this.controlled);
    this.controlled = mates[(idx + 1) % mates.length] || mates[0];
  }

  // ---- AI targets --------------------------------------------------------
  aiTarget(p, dt) {
    const ball = this.ball;
    const diff = DIFFICULTY[this.difficulty];
    const myGoal = goalMouth(p.team);
    const theirGoal = attackGoal(p.team);
    const weHave = this.possessionTeam() === p.team;
    const shiftX = (ball.x - 640) * (weHave ? 0.20 : 0.30);
    const shiftY = (ball.y - 358) * 0.22;

    if (p.role === "GK") {
      const threat = ball.shotBy === 1 - p.team && Math.abs(ball.vx) > 240;
      const lineX = myGoal.x + (p.team === 0 ? 26 : -26);
      const trackY = clamp(358 + (ball.y - 358) * 0.62, 358 - GOAL.halfMouth - 16, 358 + GOAL.halfMouth + 16);
      if (threat) {
        // Dive toward the shot's crossing point at the goal line.
        const tCross = Math.abs((myGoal.x - ball.x) / (ball.vx || 1));
        const crossY = ball.y + ball.vy * tCross;
        p.dive = Math.sign(crossY - p.y) || 1;
        return { x: lineX + (p.team === 0 ? 10 : -10), y: clamp(crossY, 358 - 78, 358 + 78), speed: 430 };
      }
      p.dive = 0;
      return { x: lineX, y: trackY, speed: 240 };
    }

    if (ball.owner === p) {
      // AI carrier: drive at goal, veer from the nearest presser.
      const presser = this.nearest(1 - p.team, p.x, p.y, true);
      let tx = theirGoal.x, ty = 358 + Math.sin(this.clock * 0.9 + p.slot) * 70;
      if (presser && dist(presser.x, presser.y, p.x, p.y) < 120) {
        ty += (p.y < presser.y ? -1 : 1) * 130;
      }
      return { x: tx, y: clamp(ty, PITCH.y + 30, PITCH.y + PITCH.h - 30), speed: 252 };
    }

    if (ball.receiver === p) return { x: ball.x, y: ball.y, speed: 300 };

    if (!ball.owner && ball.shotBy < 0) {
      // Loose ball: closest two per side chase, the rest hold shape.
      const mates = this.teamPlayers(p.team).filter((q) => q.role !== "GK")
        .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
      if (mates.indexOf(p) < 2) return { x: ball.x, y: ball.y, speed: 305 };
    }

    if (!weHave) {
      const mates = this.teamPlayers(p.team).filter((q) => q.role !== "GK")
        .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
      const rank = mates.indexOf(p);
      const pressCount = p.team === 1 ? Math.round(2 * diff.oppPress) : 2;
      if (rank === 0) return { x: ball.x, y: ball.y, speed: 300 };       // press the carrier
      if (rank === 1 && pressCount >= 2) {                                 // contain the lane
        return { x: (ball.x + myGoal.x) / 2, y: (ball.y + 358) / 2, speed: 285 };
      }
      // Mark the nearest opponent goal-side.
      const mark = this.nearest(1 - p.team, p.home.x, p.home.y, true);
      if (mark && dist(mark.x, mark.y, p.home.x, p.home.y) < 210) {
        return { x: (mark.x + myGoal.x) / 2 + shiftX * 0.4, y: mark.y + shiftY * 0.4, speed: 262 };
      }
    } else if (p.role === "FW" || p.role === "MF") {
      // Attacking run: push beyond the ball into the channel.
      const dirSign = p.team === 0 ? 1 : -1;
      const runX = clamp(ball.x + dirSign * (150 + p.slot * 26), PITCH.x + 40, PITCH.x + PITCH.w - 40);
      const laneY = p.home.y + (p.home.y < 358 ? -46 : 46);
      return { x: runX, y: clamp(laneY, PITCH.y + 34, PITCH.y + PITCH.h - 34), speed: 272 };
    }

    return {
      x: clamp(p.home.x + shiftX, PITCH.x + 24, PITCH.x + PITCH.w - 24),
      y: clamp(p.home.y + shiftY, PITCH.y + 24, PITCH.y + PITCH.h - 24),
      speed: 248,
    };
  }

  aiDecide(p, dt) {
    // Decisions for an AI ball carrier (opponents, and our keeper's distribution).
    if (this.ball.owner !== p) return;
    p.decideT = (p.decideT || 0) - dt;
    if (p.decideT > 0) return;
    p.decideT = 0.45 + this.rng() * 0.45;
    const theirGoal = attackGoal(p.team);
    const distGoal = dist(p.x, p.y, theirGoal.x, 358);
    const presser = this.nearest(1 - p.team, p.x, p.y, true);
    const pressured = presser && dist(presser.x, presser.y, p.x, p.y) < 92;

    if (p.role === "GK") {
      const mates = this.teamPlayers(p.team).filter((q) => q.role === "MF" || q.role === "FW");
      this.pass(p, mates[Math.floor(this.rng() * mates.length)]);
      return;
    }
    if (distGoal < 295 && (distGoal < 185 || this.rng() < 0.38)) {
      const aimY = 358 + (this.rng() * 2 - 1) * (GOAL.halfMouth - 12);
      this.shoot(p, theirGoal.x, aimY, clamp(1.15 - distGoal / 420, 0.35, 0.95));
      return;
    }
    if (pressured || this.rng() < 0.30) {
      const mates = this.teamPlayers(p.team).filter((q) => q !== p && q.role !== "GK");
      mates.sort((a, b) => {
        const fwdA = (a.x - p.x) * (p.team === 0 ? 1 : -1);
        const fwdB = (b.x - p.x) * (p.team === 0 ? 1 : -1);
        return fwdB - fwdA;
      });
      const pick = mates[Math.floor(this.rng() * Math.min(3, mates.length))];
      if (pick) this.pass(p, pick);
    }
  }

  // ---- per-frame update --------------------------------------------------
  update(dt, input) {
    if (this.bannerT > 0) this.bannerT -= dt;
    if (this.flash > 0) this.flash -= dt * 2.2;
    this.updateConfetti(dt);

    if (this.mode === "goal" || this.mode === "out") {
      this.modeT -= dt;
      for (const p of this.players) this.movePlayer(p, p.x, p.y, 0, dt);
      this.updateBallVisual(dt);
      if (this.modeT <= 0) {
        if (this.mode === "goal") { this.kickoff(1 - this.lastScorer); this.mode = "play"; }
        else this.mode = "play";
      }
      return;
    }
    if (this.mode !== "play") return;

    this.clock += dt;
    this.stats.possession[this.possessionTeam()] += dt;
    if (this.clock >= MATCH_SECONDS) {
      this.mode = "end";
      this.audio?.whistle(3);
      this.audio?.crowdSwell(0.8);
      this.spawnConfetti(90);
      return;
    }

    // Keep control on our carrier, else the nearest outfield teammate.
    if (this.ball.owner && this.ball.owner.team === 0 && this.ball.owner.role !== "GK") {
      this.controlled = this.ball.owner;
    } else if (!this.ball.owner && this.ball.receiver && this.ball.receiver.team === 0) {
      this.controlled = this.ball.receiver;
    }

    for (const p of this.players) {
      p.lunge = Math.max(0, p.lunge - dt);
      p.stun = Math.max(0, p.stun - dt);
      const isControlled = p === this.controlled && !(this.ball.owner && this.ball.owner.team === 1 && false);
      if (isControlled && p.stun <= 0) {
        const sprint = input.sprint && p.stamina > 0.03;
        p.stamina = clamp(p.stamina + (sprint && (input.mx || input.my) ? -dt * 0.34 : dt * 0.16), 0, 1);
        const speed = (sprint ? 392 : 292) * p.pace;
        this.movePlayer(p, p.x + input.mx * 100, p.y + input.my * 100, (input.mx || input.my) ? speed : 0, dt);
        if (input.mx || input.my) p.dir = Math.atan2(input.my, input.mx);
      } else if (p.stun > 0) {
        this.movePlayer(p, p.x, p.y, 0, dt);
      } else {
        this.aiDecide(p, dt);
        const t = this.aiTarget(p, dt);
        let speed = t.speed * p.pace;
        if (p.team === 1) speed *= DIFFICULTY[this.difficulty].oppSpeed;
        this.movePlayer(p, t.x, t.y, speed, dt);
        // AI tackles when close to our carrier.
        if (p.team === 1 && this.ball.owner && this.ball.owner.team === 0 && p.role !== "GK") {
          if (dist(p.x, p.y, this.ball.owner.x, this.ball.owner.y) < 40 && this.rng() < dt * 1.5 * DIFFICULTY[this.difficulty].oppPress) {
            this.tackle(p);
          }
        }
      }
    }
    this.separatePlayers();
    this.updateBall(dt);
  }

  movePlayer(p, tx, ty, speed, dt) {
    const dx = tx - p.x, dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 4 && speed > 0) {
      const step = Math.min(d, speed * dt);
      p.vx = (dx / d) * speed; p.vy = (dy / d) * speed;
      p.x += (dx / d) * step; p.y += (dy / d) * step;
      if (p !== this.controlled) p.dir = Math.atan2(dy, dx);
      p.phase += dt * (6 + speed / 26);
    } else {
      p.vx *= 0.7; p.vy *= 0.7;
    }
    p.x = clamp(p.x, PITCH.x - 6, PITCH.x + PITCH.w + 6);
    p.y = clamp(p.y, PITCH.y + 8, PITCH.y + PITCH.h - 8);
  }

  separatePlayers() {
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i], b = this.players[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0 && d < PLAYER_R * 1.55) {
          const push = (PLAYER_R * 1.55 - d) / 2;
          a.x -= (dx / d) * push; a.y -= (dy / d) * push;
          b.x += (dx / d) * push; b.y += (dy / d) * push;
        }
      }
    }
  }

  updateBallVisual(dt) {
    this.ball.trail.unshift({ x: this.ball.x, y: this.ball.y, z: this.ball.z });
    if (this.ball.trail.length > 14) this.ball.trail.pop();
  }

  updateBall(dt) {
    const ball = this.ball;
    this.updateBallVisual(dt);
    if (ball.owner) {
      const o = ball.owner;
      const ahead = 19;
      ball.x = o.x + Math.cos(o.dir) * ahead;
      ball.y = o.y + Math.sin(o.dir) * ahead + 6;
      ball.vx = o.vx; ball.vy = o.vy; ball.z = 0;
      return;
    }

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.z > 0 || ball.vz > 0) {
      ball.z += ball.vz * dt;
      ball.vz -= 620 * dt;
      if (ball.z <= 0) { ball.z = 0; ball.vz = Math.abs(ball.vz) > 130 ? -ball.vz * 0.42 : 0; }
    }
    const friction = ball.z > 2 ? 0.25 : 1.15;
    const decay = Math.exp(-friction * dt);
    ball.vx *= decay; ball.vy *= decay;

    const speed = Math.hypot(ball.vx, ball.vy);
    const midY = PITCH.y + PITCH.h / 2;

    // Posts.
    for (const gx of [PITCH.x, PITCH.x + PITCH.w]) {
      for (const gy of [midY - GOAL.halfMouth, midY + GOAL.halfMouth]) {
        if (dist(ball.x, ball.y, gx, gy) < GOAL.postR + BALL_R && speed > 60) {
          ball.vx = -ball.vx * 0.62;
          ball.x += ball.vx * dt * 2;
          this.audio?.post();
          this.showBanner("OFF THE POST!", "", 1.1);
        }
      }
    }

    // Keeper save: a shot crossing the keeper's reach gets parried wide.
    if (ball.shotBy >= 0 && speed > 260) {
      const keeper = this.players.find((p) => p.team === 1 - ball.shotBy && p.role === "GK");
      const reach = keeper.team === 1 ? DIFFICULTY[this.difficulty].keeperReach : 44;
      if (dist(ball.x, ball.y, keeper.x, keeper.y) < reach && ball.z < 46) {
        keeper.dive = Math.sign(ball.y - keeper.y) || 1;
        ball.vx = -ball.vx * 0.38;
        ball.vy = (ball.y < midY ? -1 : 1) * (240 + this.rng() * 160);
        ball.vz = 150;
        ball.shotBy = -1;
        ball.lastTouch = keeper.team;
        this.stats.onTarget[1 - keeper.team]++;
        this.showBanner("SAVED!", `${TEAMS[keeper.team].name} keeper denies it`, 1.2);
        this.audio?.crowdSwell(0.55);
        return;
      }
    }

    // Goals.
    const inMouth = Math.abs(ball.y - midY) < GOAL.halfMouth - 2;
    if (inMouth && ball.x < PITCH.x - 4) return this.onGoal(1);
    if (inMouth && ball.x > PITCH.x + PITCH.w + 4) return this.onGoal(0);

    // Out of bounds: throw-in / corner / goal kick, simplified but present.
    if (ball.y < PITCH.y - 6 || ball.y > PITCH.y + PITCH.h + 6) {
      const team = 1 - ball.lastTouch;
      const y = ball.y < PITCH.y ? PITCH.y + 16 : PITCH.y + PITCH.h - 16;
      return this.restart(team, clamp(ball.x, PITCH.x + 40, PITCH.x + PITCH.w - 40), y, "THROW-IN", TEAMS[team].name);
    }
    if (ball.x < PITCH.x - 8 || ball.x > PITCH.x + PITCH.w + 8) {
      const defendingTeam = ball.x < PITCH.x ? 0 : 1;
      if (ball.lastTouch === defendingTeam) {
        const team = 1 - defendingTeam;
        const cx = defendingTeam === 0 ? PITCH.x + 26 : PITCH.x + PITCH.w - 26;
        const cy = ball.y < midY ? PITCH.y + 26 : PITCH.y + PITCH.h - 26;
        return this.restart(team, cx, cy, "CORNER", TEAMS[team].name);
      }
      const keeper = this.players.find((p) => p.team === defendingTeam && p.role === "GK");
      return this.restart(defendingTeam, keeper.x, keeper.y, "GOAL KICK", TEAMS[defendingTeam].name, keeper);
    }

    // Pickup / interception.
    if (ball.z < 26) {
      for (const p of this.players) {
        if (p.stun > 0) continue;
        const d = dist(p.x, p.y, ball.x, ball.y);
        const isReceiver = ball.receiver === p;
        if (d < (isReceiver ? 30 : 21) && (speed < 560 || isReceiver || p.role === "GK")) {
          if (ball.shotBy >= 0 && p.team !== ball.shotBy) this.stats.onTarget[ball.shotBy]++;
          ball.owner = p;
          ball.receiver = null;
          ball.shotBy = -1;
          ball.lastTouch = p.team;
          ball.vx = 0; ball.vy = 0; ball.z = 0;
          if (p.team === 0 && p.role !== "GK") this.controlled = p;
          if (p.role === "GK") p.decideT = 0.7;
          return;
        }
      }
    }
  }

  restart(team, x, y, label, sub, fixedPlayer = null) {
    const taker = fixedPlayer || this.nearest(team, x, y, true);
    taker.x = x; taker.y = y;
    taker.dir = team === 0 ? 0 : Math.PI;
    this.ball.x = x; this.ball.y = y; this.ball.vx = 0; this.ball.vy = 0;
    this.ball.z = 0; this.ball.vz = 0; this.ball.owner = taker; this.ball.receiver = null;
    this.ball.shotBy = -1; this.ball.lastTouch = team;
    if (team === 0 && taker.role !== "GK") this.controlled = taker;
    this.showBanner(label, sub, 1.15);
    this.mode = "out";
    this.modeT = 0.85;
    this.audio?.whistle(1);
  }

  onGoal(scoringTeam) {
    this.score[scoringTeam]++;
    this.stats.onTarget[scoringTeam]++;
    this.lastScorer = scoringTeam;
    this.mode = "goal";
    this.modeT = 2.6;
    this.flash = 1;
    for (const p of this.players) if (p.team === scoringTeam) p.celebrate = 1;
    this.spawnConfetti(130);
    this.showBanner("GOAL!", `${TEAMS[scoringTeam].name}  ${this.score[0]} — ${this.score[1]}  ${TEAMS[1 - scoringTeam].name}`, 2.5);
    this.audio?.goalHorn();
    this.audio?.whistle(1);
  }

  spawnConfetti(n) {
    const colors = ["#ffd23f", "#ff5a1f", "#0e7fd8", "#37e08b", "#ffffff", "#ff4d8d"];
    for (let i = 0; i < n; i++) {
      this.confetti.push({
        x: 140 + this.rng() * 1000, y: 90 + this.rng() * 180,
        vx: (this.rng() - 0.5) * 90, vy: 60 + this.rng() * 150,
        rot: this.rng() * 6.28, vr: (this.rng() - 0.5) * 9,
        w: 5 + this.rng() * 6, color: colors[i % colors.length], life: 2.6 + this.rng(),
      });
    }
  }

  updateConfetti(dt) {
    for (const c of this.confetti) {
      c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt; c.life -= dt;
      c.vy += 26 * dt;
    }
    this.confetti = this.confetti.filter((c) => c.life > 0 && c.y < 740);
  }

  possessionPct() {
    const total = this.stats.possession[0] + this.stats.possession[1];
    if (total <= 0) return 50;
    return Math.round((this.stats.possession[0] / total) * 100);
  }
}
