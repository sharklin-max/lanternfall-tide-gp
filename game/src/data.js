// Lanternfall Tide GP — content catalogue.
// Every circuit, car, weather, upgrade, medal and rival the game ships is
// declared here as plain data so the menus, the race engine and the dossier
// outline all read the same numbers the title advertises.

const GAME_TITLE = 'LANTERNFALL TIDE GP';
const GAME_TAGLINE = 'Race the lighthouse beam. Ride the tide. Beat the dark.';

// Circuit control points live in track space: x 40..930, y 70..455 on the
// 1280x480 stage. The engine smooths them into a closed Catmull-Rom loop.
const CIRCUITS = [
  { id: 'wick', name: 'Wicklight Harbour', place: 'Saltwick Bay', laps: 3, surface: 'wet stone',
    ground: '#17384a', groundAlt: '#1d4356', road: '#2b3542', edge: '#e8e3d0', accent: '#ffb454',
    tideAt: [0.22, 0.68], beam: [480, 262],
    points: [[150,392],[120,300],[170,190],[300,128],[470,150],[610,104],[770,140],[862,226],[820,338],[660,398],[470,366],[300,410]] },
  { id: 'salt', name: 'Saltglass Flats', place: 'Mirror Pan', laps: 3, surface: 'salt crust',
    ground: '#c9b489', groundAlt: '#d8c49a', road: '#4a4238', edge: '#fff6dd', accent: '#ff7a59',
    tideAt: [0.4, 0.85], beam: [486, 268],
    points: [[140,360],[180,220],[330,150],[520,180],[690,120],[850,190],[880,320],[720,410],[520,372],[340,424],[190,424]] },
  { id: 'gull', name: 'Gullcry Cliffs', place: 'Cape Verra', laps: 4, surface: 'cliff tarmac',
    ground: '#274b3a', groundAlt: '#2f5a44', road: '#333a40', edge: '#f2ead2', accent: '#7fe0c3',
    tideAt: [0.12, 0.58], beam: [470, 270],
    points: [[180,410],[110,320],[210,240],[160,150],[330,104],[470,170],[610,110],[790,150],[870,260],[760,340],[820,420],[600,430],[420,380],[280,436]] },
  { id: 'fog', name: 'Fogbell Hollow', place: 'Lowmarsh', laps: 3, surface: 'marsh boards',
    ground: '#3a4a3f', groundAlt: '#43564a', road: '#3d3a33', edge: '#e6ddba', accent: '#ffd166',
    tideAt: [0.3, 0.74], beam: [492, 258],
    points: [[150,330],[230,180],[420,120],[600,170],[760,120],[870,220],[790,350],[600,320],[470,420],[290,400],[160,430]] },
  { id: 'ember', name: 'Ember Docks', place: 'Port Cinder', laps: 3, surface: 'dock plates',
    ground: '#3d2c2c', groundAlt: '#4a3430', road: '#2e2a33', edge: '#ffd9a0', accent: '#ff8c42',
    tideAt: [0.18, 0.62], beam: [478, 276],
    points: [[140,400],[120,250],[260,150],[450,190],[590,110],[800,140],[880,280],[740,390],[540,350],[380,430],[220,430]] },
  { id: 'pine', name: 'Pinewatch Ridge', place: 'North Fell', laps: 4, surface: 'forest road',
    ground: '#1e3d2b', groundAlt: '#26503a', road: '#38322c', edge: '#efe6c8', accent: '#a8e063',
    tideAt: [0.48, 0.9], beam: [484, 266],
    points: [[170,420],[130,300],[280,250],[240,140],[430,110],[560,190],[720,120],[860,200],[830,360],[640,410],[460,360],[300,440]] },
  { id: 'coral', name: 'Coral Shallows', place: 'Atoll Nine', laps: 3, surface: 'reef causeway',
    ground: '#14606e', groundAlt: '#1a7282', road: '#54483a', edge: '#fff3d6', accent: '#ff6b9d',
    tideAt: [0.26, 0.7], beam: [488, 264],
    points: [[150,370],[200,210],[380,140],[560,200],[720,130],[860,230],[800,380],[610,420],[430,360],[270,430],[150,430]] },
  { id: 'violet', name: 'Violet Quarry', place: 'Amethyst Cut', laps: 3, surface: 'quarry gravel',
    ground: '#3c2f52', groundAlt: '#483a63', road: '#3a3542', edge: '#eadcff', accent: '#c792ff',
    tideAt: [0.15, 0.55], beam: [476, 272],
    points: [[160,410],[110,270],[300,200],[380,110],[580,150],[700,100],[860,190],[850,350],[670,400],[500,340],[330,430]] },
  { id: 'harvest', name: 'Harvest Loops', place: 'Wheatmere', laps: 3, surface: 'farm lanes',
    ground: '#6b5a26', groundAlt: '#7d6a2e', road: '#4c4034', edge: '#fff0c2', accent: '#ffb703',
    tideAt: [0.35, 0.8], beam: [490, 260],
    points: [[140,340],[260,170],[480,120],[660,190],[830,140],[880,300],[720,410],[520,360],[340,430],[180,420]] },
  { id: 'glacier', name: 'Glacier Lanterns', place: 'Frosthaven', laps: 4, surface: 'packed ice',
    ground: '#b9d6e2', groundAlt: '#cfe6ef', road: '#5a6b78', edge: '#ffffff', accent: '#4cc9f0',
    tideAt: [0.2, 0.66], beam: [482, 268],
    points: [[170,400],[120,280],[300,220],[360,120],[570,160],[730,110],[870,230],[800,380],[600,420],[420,360],[260,440]] },
  { id: 'obsidian', name: 'Obsidian Spiral', place: 'Blackglass Isle', laps: 4, surface: 'volcanic glass',
    ground: '#1c1c26', groundAlt: '#262633', road: '#33333f', edge: '#ffb454', accent: '#ff4d6d',
    tideAt: [0.44, 0.88], beam: [486, 262],
    points: [[150,380],[230,190],[450,130],[640,210],[800,140],[880,300],[730,420],[520,370],[360,440],[190,430]] },
  { id: 'crown', name: 'Lantern Crown Final', place: 'The Great Wick', laps: 5, surface: 'championship stone',
    ground: '#12293d', groundAlt: '#18364f', road: '#2b3542', edge: '#ffe9b8', accent: '#ffd166',
    tideAt: [0.1, 0.5, 0.82], beam: [484, 266],
    points: [[160,420],[105,300],[250,230],[220,130],[420,105],[560,180],[720,105],[865,195],[845,350],[660,425],[480,365],[300,445]] },
];

// Fix one deliberately plain colour value above at load time so every
// circuit theme is a valid hex colour even if the catalogue is edited.
for (const c of CIRCUITS) {
  if (!/^#[0-9a-f]{6}$/i.test(c.ground)) c.ground = '#c9b489';
}

const CARS = [
  { id: 'moth', name: 'Mothwing S', maker: 'Wickworks', top: 0.94, accel: 0.92, grip: 1.08, drift: 0.9, body: '#ffb454', trim: '#7a3b12', price: 0, blurb: 'Feather-light harbour runabout. Forgives every corner.' },
  { id: 'gull', name: 'Gullwing GT', maker: 'Verra Motors', top: 1.0, accel: 0.98, grip: 1.0, drift: 1.0, body: '#e8eef2', trim: '#2b6cb0', price: 400, blurb: 'The balanced all-rounder the tide crews swear by.' },
  { id: 'salt', name: 'Salt Runner', maker: 'Pan & Co', top: 1.04, accel: 0.9, grip: 0.92, drift: 1.18, body: '#ff7a59', trim: '#5c2413', price: 650, blurb: 'Built to slide across the flats sideways, grinning.' },
  { id: 'ember', name: 'Emberhawk', maker: 'Cinderline', top: 1.08, accel: 1.05, grip: 0.9, drift: 1.05, body: '#d64533', trim: '#2b2b2b', price: 900, blurb: 'Dockyard muscle with a temper and a long flame.' },
  { id: 'pine', name: 'Pinefox Rally', maker: 'North Fell', top: 0.98, accel: 1.02, grip: 1.14, drift: 1.1, body: '#3f9d63', trim: '#173d27', price: 1100, blurb: 'Rally claws for wet boards, gravel and ice alike.' },
  { id: 'coral', name: 'Coral Dart', maker: 'Atoll Nine', top: 1.06, accel: 1.1, grip: 0.96, drift: 0.98, body: '#ff6b9d', trim: '#6e2140', price: 1400, blurb: 'A reef dart: violent launch, nervous at the limit.' },
  { id: 'violet', name: 'Violet Vandal', maker: 'Amethyst Cut', top: 1.1, accel: 1.0, grip: 0.94, drift: 1.22, body: '#8b5cf6', trim: '#2e1065', price: 1750, blurb: 'Quarry-bred drift vandal. Smoke is its signature.' },
  { id: 'glacier', name: 'Glacier Wraith', maker: 'Frosthaven', top: 1.12, accel: 1.04, grip: 1.02, drift: 0.94, body: '#a5e3ff', trim: '#1d4e63', price: 2200, blurb: 'Silent, pale and indecently quick on cold stone.' },
  { id: 'obsidian', name: 'Obsidian Fang', maker: 'Blackglass', top: 1.16, accel: 1.08, grip: 0.9, drift: 1.12, body: '#23232e', trim: '#ff4d6d', price: 2800, blurb: 'Volcanic glass over a furnace. Handle with respect.' },
  { id: 'crown', name: 'Lantern Crown R', maker: 'The Great Wick', top: 1.2, accel: 1.14, grip: 1.06, drift: 1.08, body: '#ffd166', trim: '#7a4a00', price: 3600, blurb: 'The championship car. The beam itself seems to follow it.' },
];

const WEATHERS = [
  { id: 'dawn', name: 'Dawn Patrol', grip: 1.0, sight: 1.0, tint: 'rgba(255,170,90,0.10)', sky: '#2a4a63', note: 'First light, dry stone, honest grip.' },
  { id: 'noon', name: 'Harbour Noon', grip: 1.04, sight: 1.0, tint: 'rgba(255,255,220,0.05)', sky: '#3d6e8f', note: 'Full sun. The fastest the surface ever gets.' },
  { id: 'dusk', name: 'Ember Dusk', grip: 0.98, sight: 0.92, tint: 'rgba(255,110,60,0.14)', sky: '#4a3350', note: 'Long shadows hide the braking boards.' },
  { id: 'night', name: 'Lantern Night', grip: 0.96, sight: 0.8, tint: 'rgba(6,10,40,0.34)', sky: '#0a1626', note: 'Only the beam and your headlamps tell the truth.' },
  { id: 'rain', name: 'Squall Rain', grip: 0.8, sight: 0.86, tint: 'rgba(40,80,120,0.22)', sky: '#22384a', note: 'Standing water. Brake early, drift gently.' },
  { id: 'fog', name: 'Fogbell Murk', grip: 0.9, sight: 0.66, tint: 'rgba(200,215,220,0.26)', sky: '#5a6b72', note: 'Follow the beam. Trust the bell. Lift off.' },
];

const MODES = [
  { id: 'gp', name: 'Grand Prix', note: 'You plus 7 rivals, full laps, podium pays credits.' },
  { id: 'trial', name: 'Time Trial', note: 'Alone against the clock and your own ghost.' },
  { id: 'champ', name: 'Championship', note: 'Six rounds, points table, one Lantern Crown.' },
  { id: 'drift', name: 'Drift Trial', note: 'Score sideways. Angle times speed times nerve.' },
];

const DIFFICULTIES = [
  { id: 'keeper', name: 'Keeper', ai: 0.82, note: 'Gentle rivals, wide margins.' },
  { id: 'crew', name: 'Tide Crew', ai: 0.92, note: 'A fair fight on every lap.' },
  { id: 'warden', name: 'Warden', ai: 1.0, note: 'Rivals at full pace, few mistakes.' },
  { id: 'storm', name: 'Storm', ai: 1.08, note: 'Championship pace. Bring upgrades.' },
];

// Five upgrade lines, five tiers each: 25 purchasable steps in the garage.
const UPGRADES = [
  { id: 'engine', name: 'Engine', icon: 'ENG', note: '+top speed and launch', costs: [150, 300, 550, 900, 1400] },
  { id: 'tires', name: 'Tires', icon: 'TIR', note: '+grip in every weather', costs: [120, 260, 480, 800, 1250] },
  { id: 'nitro', name: 'Nitro Tank', icon: 'N2O', note: '+nitro capacity and refill', costs: [130, 280, 500, 850, 1300] },
  { id: 'lantern', name: 'Lantern Coil', icon: 'LNT', note: '+beam charge, longer surge', costs: [140, 300, 540, 880, 1350] },
  { id: 'hull', name: 'Hull Plating', icon: 'HUL', note: '-damage from walls and rivals', costs: [110, 240, 450, 760, 1180] },
];

const RIVALS = [
  { name: 'Mara Voss', car: 1, skill: 0.99, nerve: 0.8 },
  { name: 'Tobin Hale', car: 3, skill: 0.97, nerve: 0.9 },
  { name: 'Ines Duarte', car: 5, skill: 0.98, nerve: 0.7 },
  { name: 'Kaito Mori', car: 7, skill: 1.0, nerve: 0.75 },
  { name: 'Petra Lind', car: 4, skill: 0.95, nerve: 0.6 },
  { name: 'Omar Haddad', car: 6, skill: 0.96, nerve: 0.95 },
  { name: 'Sable Quinn', car: 8, skill: 1.01, nerve: 0.85 },
  { name: 'Rook Ellery', car: 2, skill: 0.93, nerve: 1.0 },
  { name: 'Ana Beltran', car: 0, skill: 0.91, nerve: 0.55 },
  { name: 'Yusuf Ade', car: 9, skill: 1.02, nerve: 0.8 },
];

const MEDALS = [
  { id: 'first-light', name: 'First Light', how: 'Finish any race' },
  { id: 'podium', name: 'Podium Keeper', how: 'Finish in the top 3' },
  { id: 'winner', name: 'Lantern Winner', how: 'Win a Grand Prix' },
  { id: 'beam-rider', name: 'Beam Rider', how: 'Charge a full lantern surge in the beam' },
  { id: 'surge', name: 'Surge Captain', how: 'Use lantern surge 5 times' },
  { id: 'tide-rider', name: 'Tide Rider', how: 'Cross a flooded tide corner at speed' },
  { id: 'drifter', name: 'Salt Drifter', how: 'Hold one drift for 3 seconds' },
  { id: 'smoke', name: 'Smoke Writer', how: 'Score 5,000 drift points in a race' },
  { id: 'clean', name: 'Clean Hull', how: 'Finish with under 10% damage' },
  { id: 'comeback', name: 'Last to First', how: 'Win after running last' },
  { id: 'ghost', name: 'Ghost Chaser', how: 'Beat your own ghost lap' },
  { id: 'night-owl', name: 'Night Owl', how: 'Win a Lantern Night race' },
  { id: 'rain-master', name: 'Squall Master', how: 'Win a Squall Rain race' },
  { id: 'tourist', name: 'Twelve Harbours', how: 'Race on 6 different circuits' },
  { id: 'collector', name: 'Full Stable', how: 'Own 5 different cars' },
  { id: 'tuned', name: 'Master Tuner', how: 'Reach tier 5 on any upgrade' },
  { id: 'champion', name: 'Lantern Crown', how: 'Win the Championship' },
  { id: 'veteran', name: 'Hundred Laps', how: 'Complete 100 career laps' },
];

const PICKUPS = [
  { id: 'nitro', name: 'Nitro can', colour: '#39c2ff', glyph: 'N' },
  { id: 'wrench', name: 'Repair wrench', colour: '#7fe07a', glyph: '+' },
  { id: 'oil', name: 'Lantern oil', colour: '#ffd166', glyph: 'L' },
  { id: 'coin', name: 'Harbour coin', colour: '#ffe9a8', glyph: 'c' },
];

const CONTRACTS = [
  { id: 'night-win', name: 'Night Keeper', how: 'Win a Lantern Night race', reward: 500 },
  { id: 'drift-5k', name: 'Smoke Contract', how: 'Score 5,000 drift points in one race', reward: 400 },
  { id: 'beam-3', name: 'Beam Contract', how: 'Fire 3 lantern surges in one race', reward: 450 },
  { id: 'clean-podium', name: 'Clean Contract', how: 'Podium with under 10% damage', reward: 550 },
  { id: 'tide-win', name: 'Tide Contract', how: 'Win with the tide flooded at the finish', reward: 600 },
  { id: 'ghost-beat', name: 'Ghost Contract', how: 'Set a new best lap on any circuit', reward: 350 },
];

const CHAMPIONSHIP_ROUNDS = ['wick', 'salt', 'gull', 'ember', 'glacier', 'crown'];
const POINTS_TABLE = [25, 18, 15, 12, 10, 8, 6, 4];

function circuitById(id) {
  return CIRCUITS.find((c) => c.id === id) || CIRCUITS[0];
}

function formatTime(seconds) {
  if (!isFinite(seconds) || seconds === null || seconds === undefined) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return m + ':' + s.toFixed(3).padStart(6, '0');
}

function formatClock(seconds) {
  if (!isFinite(seconds)) return '--:--';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return m + ':' + String(s).padStart(2, '0');
}
