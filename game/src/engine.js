// Lanternfall Tide GP — track geometry, car physics and rival drivers.
// The whole circuit fits on one screen, so the engine works in stage pixels:
// a closed Catmull-Rom centreline, arc-length progress for laps and places,
// and a simple bicycle-flavoured velocity model that can drift.

function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state ^= state << 13; state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5; state >>>= 0;
    return state / 4294967296;
  };
}

function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
function lerp(a, b, t) { return a + (b - a) * t; }
function angleWrap(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
function angleLerp(a, b, t) { return a + angleWrap(b - a) * t; }

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Build the sampled centreline for a circuit: points every few pixels with
// tangent, normal, curvature and cumulative arc length.
function buildTrack(circuit) {
  const pts = circuit.points;
  const n = pts.length;
  const samples = [];
  const perSegment = 26;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let j = 0; j < perSegment; j++) {
      const [x, y] = catmull(p0, p1, p2, p3, j / perSegment);
      samples.push({ x, y, tx: 1, ty: 0, nx: 0, ny: 1, s: 0, curve: 0 });
    }
  }
  const m = samples.length;
  let length = 0;
  for (let i = 0; i < m; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % m];
    a.s = length;
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  for (let i = 0; i < m; i++) {
    const prev = samples[(i - 3 + m) % m];
    const next = samples[(i + 3) % m];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const d = Math.hypot(dx, dy) || 1;
    samples[i].tx = dx / d;
    samples[i].ty = dy / d;
    samples[i].nx = -dy / d;
    samples[i].ny = dx / d;
    const before = Math.atan2(samples[i].ty, samples[i].tx);
    const ahead = samples[(i + 14) % m];
    const after = Math.atan2(ahead.ty, ahead.tx);
    samples[i].curve = Math.abs(angleWrap(after - before));
  }
  return { circuit, samples, length, roadHalf: 34 };
}

function sampleAt(track, s) {
  const m = track.samples.length;
  let wrapped = s % track.length;
  if (wrapped < 0) wrapped += track.length;
  // Binary search the arc-length table.
  let lo = 0;
  let hi = m - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (track.samples[mid].s <= wrapped) lo = mid; else hi = mid - 1;
  }
  const a = track.samples[lo];
  const b = track.samples[(lo + 1) % m];
  const span = ((b.s - a.s) + track.length) % track.length || 1;
  const t = clamp((wrapped - a.s) / span, 0, 1);
  return {
    x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t),
    tx: lerp(a.tx, b.tx, t), ty: lerp(a.ty, b.ty, t),
    nx: lerp(a.nx, b.nx, t), ny: lerp(a.ny, b.ny, t),
    curve: lerp(a.curve, b.curve, t), index: lo,
  };
}

// Nearest centreline sample to a point, searching a window around the last
// known index so a full lap costs almost nothing per frame.
function nearestOnTrack(track, x, y, hintIndex) {
  const m = track.samples.length;
  let best = hintIndex || 0;
  let bestDist = Infinity;
  const windowSize = 90;
  for (let k = -windowSize; k <= windowSize; k++) {
    const i = ((hintIndex + k) % m + m) % m;
    const p = track.samples[i];
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d < bestDist) { bestDist = d; best = i; }
  }
  // If the window missed (teleport, first frame), fall back to a full scan.
  if (bestDist > 220 * 220) {
    for (let i = 0; i < m; i++) {
      const p = track.samples[i];
      const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
      if (d < bestDist) { bestDist = d; best = i; }
    }
  }
  const p = track.samples[best];
  const lateral = (x - p.x) * p.nx + (y - p.y) * p.ny;
  return { index: best, s: p.s, dist: Math.sqrt(bestDist), lateral, sample: p };
}

function makeCarState(spec, isPlayer) {
  return {
    spec, isPlayer: !!isPlayer, name: spec.name || 'You',
    x: 0, y: 0, angle: 0, vx: 0, vy: 0, speed: 0,
    s: 0, sampleIndex: 0, lateral: 0, offTrack: false,
    lap: 1, progress: 0, finished: false, finishTime: 0,
    lapStart: 0, lastLap: null, bestLap: null, lapTimes: [],
    sector: 0, sectorTimes: [], checkpoint: 0,
    nitro: 0.55, lantern: 0, damage: 0, driftTime: 0, driftScore: 0,
    driftChain: 0, slipstream: 0, inBeam: false, inTide: false,
    aiOffset: 0, aiPhase: 0, aiSkill: 1, aiNerve: 0.7, rubber: 1,
    colour: spec.body || '#ffffff', trim: spec.trim || '#222222',
    wheelSpin: 0, steerVisual: 0, boostFlame: 0, hitFlash: 0,
  };
}

function placeOnGrid(track, car, slot) {
  // Two columns behind the finish line, leader closest to it.
  const back = 26 + Math.floor(slot / 2) * 34;
  const side = (slot % 2 === 0 ? -1 : 1) * 15;
  const p = sampleAt(track, -back);
  car.x = p.x + p.nx * side;
  car.y = p.y + p.ny * side;
  car.angle = Math.atan2(p.ty, p.tx);
  car.vx = 0; car.vy = 0; car.speed = 0;
  car.s = track.length - back;
  car.sampleIndex = p.index;
  car.lateral = side;
  car.progress = -back;
  car.lap = 1;
  car.checkpoint = 0;
}

// One physics step for the player's car. `input` is {throttle, brake,
// steer, drift, nitro, surge}; `env` carries weather grip, tide state and
// the upgrade multipliers. Returns events the caller turns into sound,
// particles and medal checks.
function stepPlayerCar(track, car, input, env, dt) {
  const events = [];
  const spec = car.spec;
  const gripBase = spec.grip * env.grip * env.tireMul;
  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  let fSpeed = car.vx * forwardX + car.vy * forwardY;
  let latSpeed = -car.vx * forwardY + car.vy * forwardX;

  const near = nearestOnTrack(track, car.x, car.y, car.sampleIndex);
  car.sampleIndex = near.index;
  car.lateral = near.lateral;
  car.offTrack = Math.abs(near.lateral) > track.roadHalf;
  const wasS = car.s;
  car.s = near.s;
  let ds = car.s - wasS;
  if (ds < -track.length / 2) ds += track.length;
  if (ds > track.length / 2) ds -= track.length;
  if (Math.abs(ds) < 60) car.progress += ds;

  const tideHere = env.tideLevel > 0.45 && env.tideZones.some((z) => {
    let d = Math.abs(((car.s / track.length) - z + 1.5) % 1 - 0.5);
    return d < 0.035;
  });
  car.inTide = tideHere && !car.offTrack;

  const topSpeed = 305 * spec.top * env.engineMul * (car.offTrack ? 0.52 : 1) * (car.inTide ? 1.07 : 1);
  const accel = 205 * spec.accel * env.engineMul;
  if (input.throttle > 0 && fSpeed < topSpeed) fSpeed += accel * input.throttle * dt * (1 - Math.max(0, fSpeed) / (topSpeed * 1.6));
  if (input.brake > 0) {
    if (fSpeed > 12) fSpeed -= 330 * input.brake * dt;
    else fSpeed = Math.max(fSpeed - 120 * input.brake * dt, -78);
  }
  const boosting = input.nitro && car.nitro > 0.01 && fSpeed > 30;
  if (boosting) {
    fSpeed += 260 * env.nitroMul * dt;
    car.nitro = Math.max(0, car.nitro - dt * 0.34 / env.nitroMul);
    car.boostFlame = 1;
    events.push('nitro');
  } else {
    car.nitro = Math.min(1, car.nitro + dt * 0.018 * env.nitroMul);
    car.boostFlame = Math.max(0, car.boostFlame - dt * 5);
  }
  if (env.surgeActive) {
    fSpeed += 190 * dt;
    car.boostFlame = 1;
  }
  // Drag and rolling resistance; deep off-track rumble slows the car hard.
  fSpeed -= fSpeed * (car.offTrack ? 0.85 : 0.22) * dt;
  if (!input.throttle && !input.brake) fSpeed -= fSpeed * 0.35 * dt;

  const speedFactor = clamp(Math.abs(fSpeed) / 150, 0, 1);
  const drifting = input.drift && Math.abs(fSpeed) > 85 && Math.abs(input.steer) > 0.1;
  const steerRate = (drifting ? 3.15 : 2.35) * clamp(gripBase, 0.6, 1.35) * (0.55 + 0.45 * speedFactor);
  car.angle += input.steer * steerRate * dt * (fSpeed < 0 ? -1 : 1);
  car.steerVisual = lerp(car.steerVisual, input.steer, dt * 10);

  const lateralGrip = (drifting ? 2.1 : 7.5) * gripBase * (car.inTide ? 0.55 : 1) * (car.offTrack ? 0.8 : 1);
  latSpeed -= latSpeed * Math.min(1, lateralGrip * dt);
  if (drifting) {
    car.driftTime += dt;
    car.driftChain += dt;
    const gained = Math.abs(fSpeed) * Math.abs(latSpeed) * dt * 0.16 * spec.drift;
    car.driftScore += gained;
    if (car.driftChain > 0.4) events.push('drift');
    fSpeed -= fSpeed * 0.16 * dt;
  } else {
    if (car.driftChain > 0.8) events.push('drift-bank');
    car.driftChain = 0;
    car.driftTime = 0;
  }

  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  car.vx = nfx * fSpeed - nfy * latSpeed;
  car.vy = nfy * fSpeed + nfx * latSpeed;
  if (car.inTide) {
    // The flood current shoves the car along the track direction.
    car.vx += near.sample.tx * 46 * env.tideLevel * dt * 8;
    car.vy += near.sample.ty * 46 * env.tideLevel * dt * 8;
    if (Math.abs(fSpeed) > 170) events.push('tide-fast');
  }
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);
  car.wheelSpin += fSpeed * dt * 0.09;
  car.hitFlash = Math.max(0, car.hitFlash - dt * 4);

  // Soft world bounds keep a lost car on the stage: slide along the edge,
  // take damage once per real impact, never get glued to the wall.
  const impact = (speedIntoWall) => {
    if (speedIntoWall > 70) {
      car.damage = Math.min(1, car.damage + Math.min(0.09, speedIntoWall / 3200) / env.hullMul);
      car.hitFlash = 1;
      events.push('wall');
    }
  };
  if (car.x < 26) { car.x = 26; impact(-car.vx); if (car.vx < 0) car.vx = 0; }
  if (car.x > 946) { car.x = 946; impact(car.vx); if (car.vx > 0) car.vx = 0; }
  if (car.y < 58) { car.y = 58; impact(-car.vy); if (car.vy < 0) car.vy = 0; }
  if (car.y > 466) { car.y = 466; impact(car.vy); if (car.vy > 0) car.vy = 0; }
  return events;
}

// Rival drivers follow the centreline with a personal offset, brake for
// curvature ahead, and wobble a little so no two laps look identical.
function stepRivalCar(track, car, env, dt, raceTime) {
  const spec = car.spec;
  const lookAhead = 46 + car.speed * 0.32;
  const targetS = car.progress + lookAhead;
  const wobble = Math.sin(raceTime * 0.7 + car.aiPhase) * 5 * (1.2 - car.aiNerve);
  const offset = clamp(car.aiOffset + wobble, -22, 22);
  const target = sampleAt(track, targetS);
  const tx = target.x + target.nx * offset;
  const ty = target.y + target.ny * offset;
  const desired = Math.atan2(ty - car.y, tx - car.x);
  car.angle = angleLerp(car.angle, desired, Math.min(1, dt * 5.2));

  let curveAhead = 0;
  for (const d of [30, 70, 115, 165]) {
    curveAhead = Math.max(curveAhead, sampleAt(track, car.progress + d).curve);
  }
  const cornerSpeed = clamp(335 - curveAhead * 215, 152, 335);
  let targetSpeed = Math.min(302 * spec.top, cornerSpeed) * car.aiSkill * env.aiMul * car.rubber;
  targetSpeed *= env.grip < 0.85 ? 0.93 : 1;
  const accel = car.speed < targetSpeed ? 168 * spec.accel : -300;
  car.speed = clamp(car.speed + accel * dt, 0, 340);
  car.vx = Math.cos(car.angle) * car.speed;
  car.vy = Math.sin(car.angle) * car.speed;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.wheelSpin += car.speed * dt * 0.09;
  car.steerVisual = clamp(angleWrap(desired - car.angle) * 2, -1, 1);
  car.boostFlame = Math.max(0, car.boostFlame - dt * 4);
  if (curveAhead < 0.06 && car.speed > 240 && Math.sin(raceTime * 0.5 + car.aiPhase * 3) > 0.86) {
    car.boostFlame = 1;
    car.speed += 60 * dt;
  }
  const near = nearestOnTrack(track, car.x, car.y, car.sampleIndex);
  car.sampleIndex = near.index;
  car.lateral = near.lateral;
  car.offTrack = Math.abs(near.lateral) > track.roadHalf;
  const wasS = car.s;
  car.s = near.s;
  let ds = car.s - wasS;
  if (ds < -track.length / 2) ds += track.length;
  if (ds > track.length / 2) ds -= track.length;
  if (Math.abs(ds) < 60) car.progress += ds;
  car.hitFlash = Math.max(0, car.hitFlash - dt * 4);
}

// Lap bookkeeping shared by player and rivals. Checkpoints at thirds of the
// circuit stop a driver cutting across the infield from banking a lap.
function updateLapState(track, car, totalLaps, raceTime) {
  const frac = ((car.progress % track.length) + track.length) % track.length / track.length;
  const sector = Math.floor(frac * 3);
  let event = null;
  if (car.progress > 0 && sector === (car.checkpoint + 1) % 3 && frac > 0.02) {
    car.checkpoint = sector;
    car.sectorTimes.push(raceTime - car.lapStart);
    event = 'sector';
  }
  const lapsDone = Math.floor(car.progress / track.length);
  if (car.progress > 0 && lapsDone >= car.lap && car.checkpoint === 2) {
    const lapTime = raceTime - car.lapStart;
    car.lastLap = lapTime;
    car.lapTimes.push(lapTime);
    if (car.bestLap === null || lapTime < car.bestLap) car.bestLap = lapTime;
    car.lapStart = raceTime;
    car.checkpoint = 0;
    car.sectorTimes = [];
    car.lap = lapsDone + 1;
    event = car.lap > totalLaps ? 'finish' : 'lap';
    if (event === 'finish' && !car.finished) {
      car.finished = true;
      car.finishTime = raceTime;
    }
  } else if (car.progress > 0) {
    car.lap = Math.min(totalLaps, lapsDone + 1);
  }
  return event;
}

function raceOrder(cars) {
  return [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}

// Ghost recording: positions sampled ten times a second for one lap.
class GhostRecorder {
  constructor() { this.frames = []; this.timer = 0; this.recording = false; }
  start() { this.frames = []; this.timer = 0; this.recording = true; }
  stop() { this.recording = false; return this.frames; }
  sample(car, dt) {
    if (!this.recording) return;
    this.timer += dt;
    if (this.timer >= 0.1) {
      this.timer = 0;
      this.frames.push([Math.round(car.x), Math.round(car.y), Math.round(car.angle * 100) / 100]);
    }
  }
}

function ghostPoseAt(frames, lapTime) {
  if (!frames || frames.length === 0) return null;
  const idx = clamp(Math.floor(lapTime * 10), 0, frames.length - 1);
  const f = frames[idx];
  return { x: f[0], y: f[1], angle: f[2] };
}

// Particles: drift smoke, nitro flame, sparks, rain splash, confetti.
class ParticleField {
  constructor(cap) { this.items = []; this.cap = cap || 700; }
  spawn(x, y, vx, vy, life, size, colour, gravity) {
    if (this.items.length >= this.cap) this.items.shift();
    this.items.push({ x, y, vx, vy, life, maxLife: life, size, colour, gravity: gravity || 0 });
  }
  burst(x, y, count, colour, speed, rng) {
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const v = speed * (0.3 + rng() * 0.7);
      this.spawn(x, y, Math.cos(a) * v, Math.sin(a) * v, 0.4 + rng() * 0.6, 2 + rng() * 3, colour, 60);
    }
  }
  step(dt) {
    for (const p of this.items) {
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= (1 - dt * 1.6);
      p.vy *= (1 - dt * 1.6);
    }
    this.items = this.items.filter((p) => p.life > 0);
  }
  draw(ctx) {
    for (const p of this.items) {
      const a = clamp(p.life / p.maxLife, 0, 1);
      ctx.globalAlpha = a * 0.85;
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
