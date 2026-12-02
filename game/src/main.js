// Lanternfall Tide GP — game state, input, race direction and career.
// The hook: a lighthouse beam sweeps every circuit and charges your lantern
// for a surge, while the tide periodically floods two corners, turning them
// slippery and fast. Around that hook sit 12 circuits, 10 cars, 6 weathers,
// 7 rivals, 25 upgrade tiers, 18 medals, 4 modes and a ghost replay.

// Loaded last by index.html after data/engine/audio/render classic scripts.

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '7', 10) || 7;
const rng = makeRng(seed * 2654435761);
const audio = new HarbourAudio();

function defaultProfile() {
  return {
    credits: 600, owned: ['moth'], selectedCarId: 'moth',
    upgrades: { engine: 0, tires: 0, nitro: 0, lantern: 0, hull: 0 },
    medals: [], best: {}, ghost: {}, wins: 0, podiums: 0, races: 0,
    laps: 0, surges: 0, circuitsRaced: [], contractsDone: [],
  };
}

function loadProfile() {
  try {
    const raw = localStorage.getItem('lanternfall-tide-gp-v1');
    if (!raw) return defaultProfile();
    const parsed = JSON.parse(raw);
    return Object.assign(defaultProfile(), parsed);
  } catch (err) {
    return defaultProfile();
  }
}

function saveProfile() {
  try { localStorage.setItem('lanternfall-tide-gp-v1', JSON.stringify(G.profile)); } catch (err) { /* private mode */ }
}

const G = {
  screen: 'title',
  clock: 0,
  profile: loadProfile(),
  circuitIndex: 0,
  carIndex: 0,
  weatherIndex: 3,
  modeIndex: 0,
  difficultyIndex: 1,
  garageRow: 0,
  muted: false,
  track: null,
  cars: [],
  player: null,
  pickups: [],
  particles: new ParticleField(800),
  raceTime: 0,
  countdown: 0,
  totalLaps: 3,
  beamAngle: -0.6,
  tideLevel: 0,
  surgeTimer: 0,
  message: '',
  messageTimer: 0,
  results: null,
  champ: null,
  ghostPose: null,
  ghostFrames: null,
  recorder: new GhostRecorder(),
  demo: params.get('demo') === '1',
  shot: params.get('shot') || '',
  lastPlaceSeen: 8,
  wasLast: false,
  beamChargedOnce: false,
  driftBestChain: 0,
  scenery: null,
  sceneryFor: '',
  finishedHandled: false,
  slipstream: 0,
  surgesThisRace: 0,
  sectorBest: [null, null, null],
};

Object.defineProperties(G, {
  circuit: { get() { return CIRCUITS[G.circuitIndex]; } },
  selectedCar: { get() { return CARS[G.carIndex]; } },
  weather: { get() { return WEATHERS[G.weatherIndex]; } },
  mode: { get() { return MODES[G.modeIndex]; } },
  difficulty: { get() { return DIFFICULTIES[G.difficultyIndex]; } },
});

G.carIndex = Math.max(0, CARS.findIndex((c) => c.id === G.profile.selectedCarId));
if (!G.profile.owned.includes(G.selectedCar.id)) G.carIndex = 0;

function announce(msg) {
  G.message = msg;
  G.messageTimer = 3.2;
  if (statusEl) statusEl.textContent = msg;
}

function awardMedal(id, fresh) {
  if (!G.profile.medals.includes(id)) {
    G.profile.medals.push(id);
    const medal = MEDALS.find((m) => m.id === id);
    if (medal) fresh.push(medal.name);
    announce('★ Medal: ' + (medal ? medal.name : id));
  }
}

function upgradeMultipliers() {
  const u = G.profile.upgrades;
  return {
    engineMul: 1 + (u.engine || 0) * 0.035,
    tireMul: 1 + (u.tires || 0) * 0.045,
    nitroMul: 1 + (u.nitro || 0) * 0.16,
    lanternMul: 1 + (u.lantern || 0) * 0.18,
    hullMul: 1 + (u.hull || 0) * 0.3,
  };
}

function rebuildTrack() {
  G.track = buildTrack(G.circuit);
  G.scenery = null;
  G.sceneryFor = '';
}

function placePickups() {
  G.pickups = [];
  const fractions = [0.08, 0.19, 0.31, 0.43, 0.55, 0.66, 0.78, 0.9];
  fractions.forEach((frac, i) => {
    const p = sampleAt(G.track, G.track.length * frac);
    const side = (i % 2 === 0 ? -1 : 1) * 16;
    G.pickups.push({
      x: p.x + p.nx * side, y: p.y + p.ny * side,
      def: PICKUPS[i % PICKUPS.length], active: true, respawn: 0, phase: i * 1.7,
    });
  });
}

function startRace(options) {
  const opts = options || {};
  rebuildTrack();
  const mode = G.mode;
  G.totalLaps = mode.id === 'drift' ? 2 : G.circuit.laps;
  if (opts.laps) G.totalLaps = opts.laps;
  const playerSpec = G.profile.owned.includes(G.selectedCar.id) ? G.selectedCar : CARS[0];
  const player = makeCarState(playerSpec, true);
  player.name = 'You';
  G.player = player;
  G.cars = [player];
  if (mode.id === 'gp' || mode.id === 'champ') {
    const pool = [...RIVALS];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    pool.slice(0, 7).forEach((rival) => {
      const car = makeCarState(CARS[rival.car], false);
      car.name = rival.name;
      car.aiSkill = rival.skill;
      car.aiNerve = rival.nerve;
      car.aiOffset = (rng() * 2 - 1) * 17;
      car.aiPhase = rng() * Math.PI * 2;
      G.cars.push(car);
    });
  }
  // Grid order: rivals ahead, player at the back for a proper fight.
  const gridOrder = [...G.cars.slice(1), player];
  gridOrder.forEach((car, slot) => placeOnGrid(G.track, car, slot));
  if (G.cars.length === 1) placeOnGrid(G.track, player, 0);
  placePickups();
  G.particles = new ParticleField(800);
  G.raceTime = 0;
  G.countdown = opts.countdown !== undefined ? opts.countdown : 3.6;
  G.surgeTimer = 0;
  G.beamAngle = -0.6;
  G.tideLevel = 0.15;
  G.finishedHandled = false;
  G.slipstream = 0;
  G.surgesThisRace = 0;
  G.sectorBest = [null, null, null];
  G.wasLast = G.cars.length > 1;
  G.beamChargedOnce = false;
  G.driftBestChain = 0;
  G.ghostFrames = G.profile.ghost[G.circuit.id] || null;
  G.ghostPose = null;
  G.recorder = new GhostRecorder();
  G.screen = 'race';
  announce(G.circuit.name + ' — ' + G.totalLaps + ' laps');
}

function startChampionship() {
  G.champ = { round: 0, points: {} };
  G.circuitIndex = CIRCUITS.findIndex((c) => c.id === CHAMPIONSHIP_ROUNDS[0]);
  startRace();
}

const keys = new Set();
function inputState() {
  const down = (...codes) => codes.some((c) => keys.has(c));
  return {
    throttle: down('KeyW', 'ArrowUp') ? 1 : 0,
    brake: down('KeyS', 'ArrowDown') ? 1 : 0,
    steer: (down('KeyA', 'ArrowLeft') ? -1 : 0) + (down('KeyD', 'ArrowRight') ? 1 : 0),
    drift: down('Space'),
    nitro: down('ShiftLeft', 'ShiftRight', 'KeyN'),
  };
}

function trySurge() {
  if (G.screen !== 'race' || G.countdown > 0) return;
  const player = G.player;
  if (player.lantern >= 0.35 && G.surgeTimer <= 0) {
    G.surgeTimer = 0.9 + player.lantern * 1.5 * upgradeMultipliers().lanternMul;
    player.lantern = 0;
    G.profile.surges += 1;
    G.surgesThisRace += 1;
    audio.surge();
    announce('LANTERN SURGE!');
    G.particles.burst(player.x, player.y, 26, '#ffd166', 130, rng);
    const fresh = [];
    if (G.profile.surges >= 5) awardMedal('surge', fresh);
  } else if (player.lantern < 0.35) {
    announce('Lantern not charged — drive in the beam');
  }
}

function collectPickups(dt) {
  const player = G.player;
  for (const pk of G.pickups) {
    if (!pk.active) {
      pk.respawn -= dt;
      if (pk.respawn <= 0) pk.active = true;
      continue;
    }
    const d = Math.hypot(pk.x - player.x, pk.y - player.y);
    if (d < 24) {
      pk.active = false;
      pk.respawn = 14;
      if (pk.def.id === 'nitro') { player.nitro = Math.min(1, player.nitro + 0.55); announce('Nitro can +55%'); audio.pickup(); }
      if (pk.def.id === 'wrench') { player.damage = Math.max(0, player.damage - 0.4); announce('Hull repaired'); audio.pickup(); }
      if (pk.def.id === 'oil') { player.lantern = Math.min(1, player.lantern + 0.5); announce('Lantern oil +50%'); audio.pickup(); }
      if (pk.def.id === 'coin') { G.profile.credits += 25; announce('Harbour coin +25 cr'); audio.coin(); }
      G.particles.burst(pk.x, pk.y, 14, pk.def.colour, 90, rng);
    }
  }
}

function collideCars(dt) {
  for (let i = 0; i < G.cars.length; i++) {
    for (let j = i + 1; j < G.cars.length; j++) {
      const a = G.cars[i];
      const b = G.cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.01 && dist < 27) {
        const push = (27 - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const rel = Math.abs((b.vx - a.vx) * nx + (b.vy - a.vy) * ny);
        if (rel > 55) {
          const hull = upgradeMultipliers().hullMul;
          if (a.isPlayer) a.damage = Math.min(1, a.damage + rel / 4200 / hull);
          if (b.isPlayer) b.damage = Math.min(1, b.damage + rel / 4200 / hull);
          a.hitFlash = 1; b.hitFlash = 1;
          if (a.isPlayer || b.isPlayer) audio.thud();
          G.particles.burst((a.x + b.x) / 2, (a.y + b.y) / 2, 10, '#ffd9a0', 110, rng);
        }
        a.vx -= nx * rel * 0.22; a.vy -= ny * rel * 0.22;
        b.vx += nx * rel * 0.22; b.vy += ny * rel * 0.22;
      }
    }
  }
}

function finishRace() {
  if (G.finishedHandled) return;
  G.finishedHandled = true;
  const player = G.player;
  const order = raceOrder(G.cars);
  const place = order.indexOf(player) + 1;
  const fresh = [];
  G.profile.races += 1;
  G.profile.laps += G.totalLaps;
  if (!G.profile.circuitsRaced.includes(G.circuit.id)) G.profile.circuitsRaced.push(G.circuit.id);
  awardMedal('first-light', fresh);
  if (place <= 3 && G.cars.length > 1) { G.profile.podiums += 1; awardMedal('podium', fresh); }
  if (place === 1 && G.cars.length > 1) {
    G.profile.wins += 1;
    awardMedal('winner', fresh);
    if (G.wasLast) awardMedal('comeback', fresh);
    if (G.weather.id === 'night') awardMedal('night-owl', fresh);
    if (G.weather.id === 'rain') awardMedal('rain-master', fresh);
  }
  if (player.damage < 0.1) awardMedal('clean', fresh);
  if (player.driftScore >= 5000) awardMedal('smoke', fresh);
  if (G.driftBestChain >= 3) awardMedal('drifter', fresh);
  if (G.profile.circuitsRaced.length >= 6) awardMedal('tourist', fresh);
  if (G.profile.laps >= 100) awardMedal('veteran', fresh);
  let creditsEarned = 0;
  if (G.mode.id === 'drift') {
    creditsEarned = Math.round(player.driftScore / 18);
  } else if (G.cars.length > 1) {
    creditsEarned = [900, 650, 500, 380, 300, 240, 190, 150][place - 1] || 120;
  } else {
    creditsEarned = 350;
  }
  let newBestLap = false;
  if (player.bestLap) {
    const prevBest = G.profile.best[G.circuit.id];
    if (!prevBest || player.bestLap < prevBest) {
      G.profile.best[G.circuit.id] = player.bestLap;
      newBestLap = !!prevBest;
      if (prevBest) awardMedal('ghost', fresh);
    }
  }
  // Harbour contracts: one-off paid objectives, claimed automatically.
  const contractMet = {
    'night-win': place === 1 && G.weather.id === 'night',
    'drift-5k': player.driftScore >= 5000,
    'beam-3': G.surgesThisRace >= 3,
    'clean-podium': place <= 3 && player.damage < 0.1 && G.cars.length > 1,
    'tide-win': place === 1 && G.tideLevel > 0.45,
    'ghost-beat': newBestLap,
  };
  const contractsClaimed = [];
  for (const contract of CONTRACTS) {
    if (contractMet[contract.id] && !G.profile.contractsDone.includes(contract.id)) {
      G.profile.contractsDone.push(contract.id);
      creditsEarned += contract.reward;
      contractsClaimed.push(contract.name + ' +' + contract.reward + ' cr');
    }
  }
  G.profile.credits += creditsEarned;
  let champFooter = '';
  if (G.mode.id === 'champ' && G.champ) {
    order.forEach((car, i) => {
      G.champ.points[car.name] = (G.champ.points[car.name] || 0) + (POINTS_TABLE[i] || 0);
    });
    const table = Object.entries(G.champ.points).sort((a, b) => b[1] - a[1]);
    champFooter = 'Championship after round ' + (G.champ.round + 1) + '/6: ' +
      table.slice(0, 3).map(([n, p]) => n + ' ' + p).join(' · ');
    if (G.champ.round >= 5) {
      if (table[0] && table[0][0] === 'You') awardMedal('champion', fresh);
      champFooter = 'FINAL TABLE: ' + table.map(([n, p]) => n + ' ' + p).join(' · ');
    }
  }
  const rows = order.map((car) => ({
    name: car.isPlayer ? 'You · ' + car.spec.name : car.name,
    colour: car.colour,
    isPlayer: car.isPlayer,
    detail: G.mode.id === 'drift' && car.isPlayer
      ? Math.round(car.driftScore).toLocaleString('en-US') + ' drift pts'
      : (car.finished ? formatTime(car.finishTime) : 'best ' + formatTime(car.bestLap)),
  }));
  const title = G.mode.id === 'drift'
    ? 'DRIFT TRIAL — ' + Math.round(player.driftScore).toLocaleString('en-US') + ' PTS'
    : (place === 1 ? '🏆 LANTERN WINNER!' : 'FINISHED P' + place + ' OF ' + G.cars.length);
  G.results = {
    title,
    subtitle: G.circuit.name + ' · ' + G.mode.name + ' · ' + G.weather.name +
      ' · best lap ' + formatTime(player.bestLap) + ' · drift ' + Math.round(player.driftScore).toLocaleString('en-US') + ' pts',
    rows,
    footer: (champFooter ? champFooter + '   ·   ' : '') + '+' + creditsEarned + ' cr earned · balance ' + G.profile.credits + ' cr' +
      (contractsClaimed.length ? ' · Contract: ' + contractsClaimed.join(', ') : ''),
    newMedals: fresh,
  };
  G.screen = 'results';
  audio.engineOff();
  if (place === 1) audio.fanfare();
  G.particles.burst(player.x, player.y, 90, '#ffd166', 220, rng);
  G.particles.burst(player.x, player.y, 60, '#7fe0c3', 170, rng);
  saveProfile();
  announce(title);
}

function updateRace(dt) {
  const player = G.player;
  G.beamAngle += dt * 0.34;
  G.tideLevel = 0.5 + 0.5 * Math.sin(G.raceTime * (Math.PI * 2 / 40) - Math.PI / 2);
  if (G.countdown > 0) {
    const before = Math.ceil(G.countdown);
    G.countdown -= dt;
    const after = Math.ceil(G.countdown);
    if (after !== before && after >= 0 && after <= 3) audio.beep(after === 0);
    if (G.countdown <= 0) {
      G.countdown = 0;
      announce('GO! Follow the beam, ride the tide');
      G.recorder.start();
      for (const car of G.cars) car.lapStart = 0;
    }
    G.particles.step(dt);
    return;
  }
  G.raceTime += dt;
  const mul = upgradeMultipliers();
  const env = {
    grip: G.weather.grip, aiMul: G.difficulty.ai,
    tideLevel: G.tideLevel, tideZones: G.circuit.tideAt,
    surgeActive: G.surgeTimer > 0, ...mul,
  };
  G.surgeTimer = Math.max(0, G.surgeTimer - dt);
  const input = inputState();
  let events = [];
  if (G.demo) {
    // Autopilot drives the player's car with the rival brain for testing.
    player.aiSkill = 0.98;
    player.aiNerve = 0.8;
    player.aiOffset = Math.sin(G.raceTime * 0.4) * 10;
    stepRivalCar(G.track, player, env, dt, G.raceTime);
    if (player.speed > 200 && Math.sin(G.raceTime * 0.7) > 0.7) player.boostFlame = 1;
  } else {
    events = stepPlayerCar(G.track, player, input, env, dt);
  }
  for (const car of G.cars) {
    if (car.isPlayer) continue;
    // Gentle rubber-banding keeps the pack honest but beatable.
    const gap = car.progress - player.progress;
    car.rubber = clamp(1 - gap / 9000, 0.94, 1.05);
    stepRivalCar(G.track, car, env, dt, G.raceTime);
  }
  collideCars(dt);
  collectPickups(dt);
  // Slipstream: tucked behind a rival, the wake pulls you along and
  // trickle-charges nitro. Break out sideways to slingshot past.
  G.slipstream = 0;
  for (const car of G.cars) {
    if (car.isPlayer) continue;
    const dx = car.x - player.x;
    const dy = car.y - player.y;
    const dist = Math.hypot(dx, dy);
    const ahead = dx * Math.cos(player.angle) + dy * Math.sin(player.angle);
    if (dist > 26 && dist < 86 && ahead > dist * 0.82 && player.speed > 110) {
      G.slipstream = 1 - (dist - 26) / 60;
      player.vx += Math.cos(player.angle) * 95 * G.slipstream * dt;
      player.vy += Math.sin(player.angle) * 95 * G.slipstream * dt;
      player.nitro = Math.min(1, player.nitro + dt * 0.05);
      player.slipstream += dt;
    }
  }
  // Pit box beside the finish line: crawl through it to repair the hull.
  const pit = sampleAt(G.track, -8);
  const pitX = pit.x + pit.nx * (G.track.roadHalf + 30);
  const pitY = pit.y + pit.ny * (G.track.roadHalf + 30);
  if (Math.hypot(player.x - pitX, player.y - pitY) < 34 && player.speed < 150 && player.damage > 0) {
    player.damage = Math.max(0, player.damage - dt * 0.22);
    if (Math.random() < dt * 8) G.particles.spawn(player.x, player.y - 8, 0, -34, 0.5, 3, '#7fe07a', -30);
  }
  // Beam charging.
  const [lx, ly] = G.circuit.beam;
  const toPlayer = Math.atan2(player.y - ly, player.x - lx);
  const beamDiff = Math.min(
    Math.abs(angleWrap(toPlayer - G.beamAngle)),
    Math.abs(angleWrap(toPlayer - G.beamAngle - Math.PI)),
  );
  player.inBeam = beamDiff < 0.17 && Math.hypot(player.x - lx, player.y - ly) < 440;
  if (player.inBeam && player.speed > 40) {
    player.lantern = Math.min(1, player.lantern + dt * 0.3 * mul.lanternMul);
    if (player.lantern >= 1 && !G.beamChargedOnce) {
      G.beamChargedOnce = true;
      const fresh = [];
      awardMedal('beam-rider', fresh);
      announce('Lantern full — press E to surge!');
    }
  }
  if (events.includes('tide-fast')) {
    const fresh = [];
    awardMedal('tide-rider', fresh);
  }
  if (events.includes('wall')) audio.thud();
  G.driftBestChain = Math.max(G.driftBestChain, player.driftChain);
  // Particles from the player's car.
  const backX = player.x - Math.cos(player.angle) * 16;
  const backY = player.y - Math.sin(player.angle) * 16;
  if (events.includes('drift') || (G.demo && player.speed > 230)) {
    G.particles.spawn(backX, backY, -player.vx * 0.15 + (rng() - 0.5) * 30, -player.vy * 0.15 + (rng() - 0.5) * 30, 0.7, 5, 'rgba(235,235,235,0.8)', -14);
  }
  if (player.boostFlame > 0.2) {
    G.particles.spawn(backX, backY, -Math.cos(player.angle) * 90, -Math.sin(player.angle) * 90, 0.32, 4, '#39c2ff', 0);
  }
  if (player.offTrack && player.speed > 70) {
    G.particles.spawn(player.x, player.y, (rng() - 0.5) * 70, (rng() - 0.5) * 70, 0.5, 3.5, '#b09a72', 30);
  }
  if (G.surgeTimer > 0) {
    G.particles.spawn(player.x, player.y, (rng() - 0.5) * 40, (rng() - 0.5) * 40, 0.45, 4, '#ffd166', -20);
  }
  // Lap state for everyone.
  for (const car of G.cars) {
    const event = updateLapState(G.track, car, G.totalLaps, G.raceTime);
    if (car.isPlayer && event === 'sector') {
      const sectorIdx = car.checkpoint;
      const sectorTime = car.sectorTimes[car.sectorTimes.length - 1];
      const prev = G.sectorBest[sectorIdx];
      if (prev === null || sectorTime < prev) G.sectorBest[sectorIdx] = sectorTime;
      announce('Sector ' + (sectorIdx + 1) + ' — ' + formatTime(sectorTime) +
        (prev !== null ? ' (' + (sectorTime <= prev ? '▼' : '▲') + Math.abs(sectorTime - prev).toFixed(2) + ')' : ''));
    }
    if (car.isPlayer && event === 'lap') {
      announce('Lap ' + car.lap + ' / ' + G.totalLaps + ' — ' + formatTime(car.lastLap));
      audio.bell();
      const frames = G.recorder.stop();
      if (frames.length > 40 && (!G.profile.ghost[G.circuit.id] || car.lastLap <= (G.profile.best[G.circuit.id] || Infinity))) {
        G.profile.ghost[G.circuit.id] = frames;
        saveProfile();
      }
      G.recorder.start();
    }
    if (car.isPlayer && event === 'finish') finishRace();
  }
  G.recorder.sample(player, dt);
  if (G.ghostFrames && (G.mode.id === 'trial' || G.mode.id === 'gp')) {
    G.ghostPose = ghostPoseAt(G.ghostFrames, G.raceTime - player.lapStart);
  }
  const order = raceOrder(G.cars);
  const place = order.indexOf(player) + 1;
  if (place === G.cars.length && G.cars.length > 1) G.wasLast = true;
  if (place !== G.lastPlaceSeen && G.raceTime > 4 && G.screen === 'race') {
    G.lastPlaceSeen = place;
  }
  audio.engine(clamp(player.speed / 320, 0, 1), input.throttle > 0 || G.demo, events.includes('drift'), G.weather.id === 'rain');
  G.particles.step(dt);
}

function cycle(list, index, delta) {
  return ((index + delta) % list.length + list.length) % list.length;
}

function handleMenuKey(code) {
  if (G.screen === 'title') {
    if (code === 'KeyA' || code === 'ArrowLeft') { G.circuitIndex = cycle(CIRCUITS, G.circuitIndex, -1); rebuildTrack(); setupTitleCars(); }
    else if (code === 'KeyD' || code === 'ArrowRight') { G.circuitIndex = cycle(CIRCUITS, G.circuitIndex, 1); rebuildTrack(); setupTitleCars(); }
    else if (code === 'KeyW' || code === 'ArrowUp') G.carIndex = cycle(CARS, G.carIndex, -1);
    else if (code === 'KeyS' || code === 'ArrowDown') G.carIndex = cycle(CARS, G.carIndex, 1);
    else if (code === 'KeyQ') G.weatherIndex = cycle(WEATHERS, G.weatherIndex, -1);
    else if (code === 'KeyE') G.weatherIndex = cycle(WEATHERS, G.weatherIndex, 1);
    else if (code === 'KeyF') G.difficultyIndex = cycle(DIFFICULTIES, G.difficultyIndex, 1);
    else if (code >= 'Digit1' && code <= 'Digit4') G.modeIndex = Number(code.slice(-1)) - 1;
    else if (code === 'KeyG') G.screen = 'garage';
    else if (code === 'KeyH') G.screen = 'help';
    else if (code === 'Enter' || code === 'Space') {
      audio.ensure();
      if (G.mode.id === 'champ') startChampionship(); else startRace();
    }
  } else if (G.screen === 'garage') {
    if (code === 'Escape' || code === 'KeyG') G.screen = 'title';
    else if (code === 'KeyA' || code === 'ArrowLeft') G.carIndex = cycle(CARS, G.carIndex, -1);
    else if (code === 'KeyD' || code === 'ArrowRight') G.carIndex = cycle(CARS, G.carIndex, 1);
    else if (code === 'KeyW' || code === 'ArrowUp') G.garageRow = cycle(UPGRADES, G.garageRow, -1);
    else if (code === 'KeyS' || code === 'ArrowDown') G.garageRow = cycle(UPGRADES, G.garageRow, 1);
    else if (code === 'KeyB') buyOrSelectCar();
    else if (code === 'Enter') buyUpgrade();
    else if (code === 'Space') { audio.ensure(); if (G.mode.id === 'champ') startChampionship(); else startRace(); }
  } else if (G.screen === 'help') {
    if (code === 'Escape' || code === 'KeyH' || code === 'Enter') G.screen = 'title';
  } else if (G.screen === 'results') {
    if (code === 'KeyR') { startRace(); }
    else if (code === 'Enter' || code === 'Space' || code === 'Escape') {
      if (G.mode.id === 'champ' && G.champ && G.champ.round < 5) {
        G.champ.round += 1;
        G.circuitIndex = CIRCUITS.findIndex((c) => c.id === CHAMPIONSHIP_ROUNDS[G.champ.round]);
        startRace();
      } else {
        G.champ = null;
        G.screen = 'title';
        setupTitleCars();
        audio.engineOff();
      }
    }
  } else if (G.screen === 'race') {
    if (code === 'KeyP' || code === 'Escape') { G.screen = 'paused'; audio.engineOff(); }
    else if (code === 'KeyR') startRace();
    else if (code === 'KeyE') trySurge();
  } else if (G.screen === 'paused') {
    if (code === 'KeyP' || code === 'Escape') G.screen = 'race';
    else if (code === 'KeyR') startRace();
    else if (code === 'KeyQ') { G.screen = 'title'; setupTitleCars(); }
  }
}

function buyOrSelectCar() {
  const car = G.selectedCar;
  if (G.profile.owned.includes(car.id)) {
    G.profile.selectedCarId = car.id;
    announce(car.name + ' selected');
  } else if (G.profile.credits >= car.price) {
    G.profile.credits -= car.price;
    G.profile.owned.push(car.id);
    G.profile.selectedCarId = car.id;
    announce('Bought ' + car.name + '!');
    audio.fanfare();
    const fresh = [];
    if (G.profile.owned.length >= 5) awardMedal('collector', fresh);
  } else {
    announce('Need ' + car.price + ' cr — race to earn more');
  }
  saveProfile();
}

function buyUpgrade() {
  const up = UPGRADES[G.garageRow];
  const tier = G.profile.upgrades[up.id] || 0;
  if (tier >= 5) { announce(up.name + ' already maxed'); return; }
  const cost = up.costs[tier];
  if (G.profile.credits < cost) { announce('Need ' + cost + ' cr for ' + up.name); return; }
  G.profile.credits -= cost;
  G.profile.upgrades[up.id] = tier + 1;
  announce(up.name + ' tier ' + (tier + 1) + ' fitted');
  audio.pickup();
  const fresh = [];
  if (tier + 1 >= 5) awardMedal('tuned', fresh);
  saveProfile();
}

window.addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  audio.ensure();
  if (event.code === 'KeyM' && !event.repeat) {
    G.muted = !G.muted;
    audio.setMuted(G.muted);
    announce('Sound ' + (G.muted ? 'off' : 'on'));
    return;
  }
  if (!event.repeat) handleMenuKey(event.code);
  keys.add(event.code);
});
window.addEventListener('keyup', (event) => keys.delete(event.code));
canvas.addEventListener('pointerdown', () => {
  audio.ensure();
  if (G.screen === 'title') { if (G.mode.id === 'champ') startChampionship(); else startRace(); }
  else if (G.screen === 'results') handleMenuKey('Enter');
});

function setupTitleCars() {
  rebuildTrack();
  const spec = G.profile.owned.includes(G.selectedCar.id) ? G.selectedCar : CARS[0];
  const car = makeCarState(spec, true);
  car.name = 'You';
  placeOnGrid(G.track, car, 1);
  G.player = car;
  G.cars = [car];
  G.totalLaps = G.circuit.laps;
  placePickups();
  G.tideLevel = 0.72;
}

// Screenshot staging: deterministic, real rendered states of the real game.
function stageShot(name) {
  if (name === 'grid') {
    G.circuitIndex = 0; G.weatherIndex = 3; G.modeIndex = 0;
    startRace({ countdown: 2.4 });
    G.tideLevel = 0.68;
    G.beamAngle = 0.5;
    announce('Wicklight Harbour — on the grid');
  } else if (name === 'drift') {
    G.circuitIndex = 4; G.weatherIndex = 2; G.modeIndex = 0;
    startRace({ countdown: 0 });
    G.raceTime = 23.3;
    G.tideLevel = 0.85;
    G.beamAngle = 2.4;
    const p = sampleAt(G.track, G.track.length * 0.3);
    const player = G.player;
    player.x = p.x; player.y = p.y;
    player.angle = Math.atan2(p.ty, p.tx) + 0.55;
    player.vx = p.tx * 235; player.vy = p.ty * 235;
    player.speed = 235;
    player.progress = G.track.length * 1.3;
    player.lap = 2;
    player.lapStart = 9.2;
    player.lastLap = 14.104;
    player.bestLap = 13.431;
    player.nitro = 0.62;
    player.lantern = 0.84;
    player.driftScore = 3840;
    player.boostFlame = 1;
    player.steerVisual = 1;
    G.cars.slice(1).forEach((car, i) => {
      const cp = sampleAt(G.track, G.track.length * (0.3 + (i - 2) * 0.028));
      car.x = cp.x + cp.nx * ((i % 3) - 1) * 15;
      car.y = cp.y + cp.ny * ((i % 3) - 1) * 15;
      car.angle = Math.atan2(cp.ty, cp.tx);
      car.speed = 210 - i * 9;
      car.progress = G.track.length * 1.3 + (i - 2) * 62;
      car.lap = 2;
      if (i === 1) car.boostFlame = 1;
    });
    for (let i = 0; i < 70; i++) {
      G.particles.spawn(player.x - p.tx * i * 2.4 + (rng() - 0.5) * 16, player.y - p.ty * i * 2.4 + (rng() - 0.5) * 16,
        (rng() - 0.5) * 24, -18 - rng() * 20, 0.9, 5.5, 'rgba(238,238,238,0.85)', -12);
    }
    announce('Drifting the flooded Ember corner!');
  } else if (name === 'garage') {
    G.circuitIndex = 0; G.weatherIndex = 3;
    G.profile.credits = 2450;
    G.profile.owned = ['moth', 'gull', 'salt', 'ember', 'violet'];
    G.profile.upgrades = { engine: 3, tires: 4, nitro: 2, lantern: 3, hull: 2 };
    G.profile.medals = ['first-light', 'podium', 'beam-rider', 'tide-rider', 'drifter', 'night-owl'];
    G.carIndex = CARS.findIndex((c) => c.id === 'violet');
    G.garageRow = 1;
    setupTitleCars();
    G.screen = 'garage';
  } else if (name === 'finish') {
    G.circuitIndex = 11; G.weatherIndex = 3; G.modeIndex = 0;
    startRace({ countdown: 0 });
    G.raceTime = 69.82;
    G.tideLevel = 0.55;
    G.beamAngle = -0.9;
    const p = sampleAt(G.track, 14);
    const player = G.player;
    player.x = p.x; player.y = p.y;
    player.angle = Math.atan2(p.ty, p.tx);
    player.speed = 196;
    player.progress = G.track.length * 5 + 14;
    player.lap = 5;
    player.bestLap = 13.212;
    player.lastLap = 13.704;
    player.nitro = 0.4;
    player.lantern = 0.66;
    player.driftScore = 6210;
    player.finished = true;
    player.finishTime = 69.82;
    G.cars.slice(1).forEach((car, i) => {
      const cp = sampleAt(G.track, -60 - i * 95);
      car.x = cp.x + cp.nx * ((i % 2) ? 14 : -14);
      car.y = cp.y + cp.ny * ((i % 2) ? 14 : -14);
      car.angle = Math.atan2(cp.ty, cp.tx);
      car.speed = 180 - i * 8;
      car.progress = G.track.length * 5 - 60 - i * 95;
      car.lap = 5;
      car.bestLap = 30.2 + i * 0.4;
    });
    for (let i = 0; i < 130; i++) {
      const colours = ['#ffd166', '#7fe0c3', '#ff6b9d', '#39c2ff'];
      G.particles.spawn(player.x + (rng() - 0.5) * 260, player.y - rng() * 130,
        (rng() - 0.5) * 90, 30 + rng() * 70, 1.6, 3.4, colours[i % colours.length], 55);
    }
    G.results = {
      title: '🏆 LANTERN WINNER!',
      subtitle: 'Lantern Crown Final · Grand Prix · Lantern Night · best lap 0:13.212 · drift 6,210 pts',
      rows: raceOrder(G.cars).map((car, i) => ({
        name: car.isPlayer ? 'You · ' + car.spec.name : car.name,
        colour: car.colour, isPlayer: car.isPlayer,
        detail: i === 0 ? formatTime(69.82) : '+' + (1.8 + i * 2.3).toFixed(1) + 's',
      })),
      footer: '+900 cr earned · balance 3,350 cr · Championship points 25',
      newMedals: ['Lantern Winner', 'Night Owl'],
    };
    G.screen = 'results';
    G.finishedHandled = true;
  }
}

rebuildTrack();
setupTitleCars();
if (G.shot) stageShot(G.shot);
else if (G.demo) startRace({ countdown: 0 });

let lastTime = performance.now();
function frame(now) {
  const dt = clamp((now - lastTime) / 1000, 0, 0.05);
  lastTime = now;
  G.clock += dt;
  if (G.messageTimer > 0) G.messageTimer -= dt;
  if (G.shot) {
    // Screenshot staging holds the staged moment; particles still drift.
    G.particles.step(dt * 0.35);
  } else if (G.screen === 'race') {
    // Two physics substeps keep collisions and drifting stable.
    updateRace(dt / 2);
    if (G.screen === 'race') updateRace(dt / 2);
  } else if (G.screen === 'title' || G.screen === 'garage' || G.screen === 'help') {
    G.beamAngle += dt * 0.34;
    G.tideLevel = 0.55 + 0.35 * Math.sin(G.clock * 0.4);
    G.particles.step(dt);
  } else if (G.screen === 'results') {
    G.beamAngle += dt * 0.2;
    G.particles.step(dt);
  }
  drawGame(ctx, G);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hooks: real state, readable by the local verification harness.
window.__lanternfall = {
  state() {
    return {
      screen: G.screen,
      circuit: G.circuit.id,
      mode: G.mode.id,
      weather: G.weather.id,
      raceTime: G.raceTime,
      countdown: G.countdown,
      lap: G.player ? G.player.lap : null,
      totalLaps: G.totalLaps,
      speedKmh: G.player ? Math.round(G.player.speed * 0.62) : null,
      progress: G.player ? Math.round(G.player.progress) : null,
      x: G.player ? Math.round(G.player.x) : null,
      y: G.player ? Math.round(G.player.y) : null,
      angle: G.player ? Math.round(G.player.angle * 100) / 100 : null,
      offTrack: G.player ? G.player.offTrack : null,
      damage: G.player ? Math.round(G.player.damage * 100) / 100 : null,
      trackLength: G.track ? Math.round(G.track.length) : null,
      place: G.player ? raceOrder(G.cars).indexOf(G.player) + 1 : null,
      cars: G.cars.length,
      finished: G.player ? G.player.finished : null,
      bestLap: G.player ? G.player.bestLap : null,
      driftScore: G.player ? Math.round(G.player.driftScore) : null,
      lantern: G.player ? Math.round(G.player.lantern * 100) / 100 : null,
      tide: Math.round(G.tideLevel * 100) / 100,
      circuits: CIRCUITS.length, carModels: CARS.length, weathers: WEATHERS.length,
      upgrades: UPGRADES.length * 5, medals: MEDALS.length, modes: MODES.length,
    };
  },
  startRace() { startRace({ countdown: 0 }); },
  setDemo(on) { G.demo = !!on; },
};
