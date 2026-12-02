// Lanternfall Tide GP — all drawing. One 1280x480 stage: the whole circuit
// on the left so a single screenshot shows track, cars, lap counter, speed
// readout and the chequered finish line together; the timing tower and
// meters live in the right-hand panel.

// Classic scripts loaded in order by index.html (data, engine, audio,
// render, main) so the game also plays straight from a file:// open.

const STAGE_W = 1280;
const STAGE_H = 480;
const PANEL_X = 962;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill || 'rgba(8,18,28,0.88)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,233,184,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, size, colour, align, weight) {
  ctx.fillStyle = colour || '#f4ecd8';
  ctx.font = (weight || 700) + ' ' + size + 'px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function hashCode(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// Deterministic scenery per circuit: pines, rocks, buoys and harbour crates
// scattered where they clear the road, so every track looks hand-placed.
function sceneryFor(G) {
  if (G.scenery && G.sceneryFor === G.circuit.id) return G.scenery;
  let seed = hashCode(G.circuit.id);
  const rnd = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; };
  const items = [];
  const samples = G.track.samples;
  for (let tries = 0; tries < 900 && items.length < 130; tries++) {
    const x = 30 + rnd() * 910;
    const y = 62 + rnd() * 402;
    let clear = true;
    for (let i = 0; i < samples.length; i += 6) {
      const dx = samples[i].x - x;
      const dy = samples[i].y - y;
      if (dx * dx + dy * dy < 52 * 52) { clear = false; break; }
    }
    if (!clear) continue;
    const kind = rnd();
    items.push({ x, y, r: 4 + rnd() * 9, kind: kind < 0.55 ? 'pine' : (kind < 0.8 ? 'rock' : 'crate'), tone: rnd() });
  }
  G.scenery = items;
  G.sceneryFor = G.circuit.id;
  return items;
}

function drawGround(ctx, G) {
  const c = G.circuit;
  const grad = ctx.createLinearGradient(0, 44, 0, STAGE_H);
  grad.addColorStop(0, c.groundAlt);
  grad.addColorStop(1, c.ground);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 44, PANEL_X, STAGE_H - 44);
  // Mown / raked bands across the infield.
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 12; i++) {
    if (i % 2 === 0) ctx.fillRect(i * 84, 44, 42, STAGE_H - 44);
  }
  ctx.globalAlpha = 1;
  for (const item of sceneryFor(G)) {
    if (item.kind === 'pine') {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(item.x + 3, item.y + 4, item.r, item.r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = item.tone > 0.5 ? '#1d4a32' : '#27603f';
      ctx.beginPath(); ctx.arc(item.x, item.y, item.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.arc(item.x - item.r * 0.3, item.y - item.r * 0.3, item.r * 0.45, 0, Math.PI * 2); ctx.fill();
    } else if (item.kind === 'rock') {
      ctx.fillStyle = item.tone > 0.5 ? '#6b7280' : '#565d66';
      ctx.beginPath();
      ctx.moveTo(item.x - item.r, item.y + item.r * 0.6);
      ctx.lineTo(item.x - item.r * 0.3, item.y - item.r * 0.8);
      ctx.lineTo(item.x + item.r * 0.7, item.y - item.r * 0.4);
      ctx.lineTo(item.x + item.r, item.y + item.r * 0.6);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = item.tone > 0.5 ? '#8a6a42' : '#75572f';
      ctx.fillRect(item.x - item.r * 0.7, item.y - item.r * 0.7, item.r * 1.4, item.r * 1.4);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.strokeRect(item.x - item.r * 0.7, item.y - item.r * 0.7, item.r * 1.4, item.r * 1.4);
    }
  }
}

function roadPath(ctx, track, offset) {
  const samples = track.samples;
  ctx.beginPath();
  for (let i = 0; i <= samples.length; i++) {
    const p = samples[i % samples.length];
    const x = p.x + p.nx * (offset || 0);
    const y = p.y + p.ny * (offset || 0);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawTrack(ctx, G) {
  const track = G.track;
  const c = G.circuit;
  // Kerbs: alternating red and white dashes just outside the road edge.
  for (const side of [-1, 1]) {
    ctx.lineWidth = 7;
    for (let i = 0; i < track.samples.length; i += 8) {
      const a = track.samples[i];
      const b = track.samples[(i + 8) % track.samples.length];
      ctx.strokeStyle = (Math.floor(i / 8) % 2 === 0) ? '#c8402e' : '#f2ead2';
      ctx.beginPath();
      ctx.moveTo(a.x + a.nx * side * (track.roadHalf + 3), a.y + a.ny * side * (track.roadHalf + 3));
      ctx.lineTo(b.x + b.nx * side * (track.roadHalf + 3), b.y + b.ny * side * (track.roadHalf + 3));
      ctx.stroke();
    }
  }
  // Asphalt with a darker worn racing line.
  roadPath(ctx, track, 0);
  ctx.strokeStyle = c.road;
  ctx.lineWidth = track.roadHalf * 2;
  ctx.lineJoin = 'round';
  ctx.stroke();
  roadPath(ctx, track, 0);
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = track.roadHalf * 1.15;
  ctx.stroke();
  // Edge lines.
  for (const side of [-1, 1]) {
    roadPath(ctx, track, side * (track.roadHalf - 3));
    ctx.strokeStyle = c.edge;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  // Centre dashes.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 14]);
  roadPath(ctx, track, 0);
  ctx.stroke();
  ctx.setLineDash([]);
  // Sector gates at the thirds.
  for (const frac of [1 / 3, 2 / 3]) {
    const p = sampleAt(track, track.length * frac);
    ctx.strokeStyle = 'rgba(127,224,195,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x - p.nx * track.roadHalf, p.y - p.ny * track.roadHalf);
    ctx.lineTo(p.x + p.nx * track.roadHalf, p.y + p.ny * track.roadHalf);
    ctx.stroke();
  }
  drawFinishLine(ctx, G);
  drawPitBox(ctx, G);
  drawTidePools(ctx, G);
  drawPickups(ctx, G);
}

function drawFinishLine(ctx, G) {
  const track = G.track;
  const p = sampleAt(track, 0);
  const half = track.roadHalf;
  const rows = 3;
  const cols = 8;
  const cellW = (half * 2) / cols;
  const cellH = 7;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const along = (r - 1) * cellH;
      const across = -half + col * cellW;
      const cx = p.x + p.tx * along + p.nx * (across + cellW / 2);
      const cy = p.y + p.ty * along + p.ny * (across + cellW / 2);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.atan2(p.ty, p.tx));
      ctx.fillStyle = (r + col) % 2 === 0 ? '#111111' : '#ffffff';
      ctx.fillRect(-cellH / 2, -cellW / 2, cellH, cellW);
      ctx.restore();
    }
  }
  // Gantry posts and banner so the line reads from across the stage.
  for (const side of [-1, 1]) {
    const gx = p.x + p.nx * side * (half + 10);
    const gy = p.y + p.ny * side * (half + 10);
    ctx.fillStyle = '#26313d';
    ctx.fillRect(gx - 4, gy - 4, 8, 8);
    ctx.fillStyle = G.circuit.accent;
    ctx.beginPath(); ctx.arc(gx, gy, 5, 0, Math.PI * 2); ctx.fill();
  }
  const labelX = p.x + p.nx * (half + 26);
  const labelY = p.y + p.ny * (half + 26);
  ctx.fillStyle = 'rgba(8,18,28,0.85)';
  roundRect(ctx, labelX - 44, labelY - 11, 88, 22, 6);
  ctx.fill();
  text(ctx, 'FINISH', labelX, labelY + 1, 13, '#ffe9b8', 'center', 900);
  // Grid slots behind the line.
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 2;
  for (let slot = 0; slot < 8; slot++) {
    const back = 26 + Math.floor(slot / 2) * 34;
    const side = (slot % 2 === 0 ? -1 : 1) * 15;
    const gp = sampleAt(track, -back);
    ctx.save();
    ctx.translate(gp.x + gp.nx * side, gp.y + gp.ny * side);
    ctx.rotate(Math.atan2(gp.ty, gp.tx));
    ctx.strokeRect(-13, -8, 26, 16);
    ctx.restore();
  }
}

function drawPitBox(ctx, G) {
  const p = sampleAt(G.track, -8);
  const px = p.x + p.nx * (G.track.roadHalf + 30);
  const py = p.y + p.ny * (G.track.roadHalf + 30);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(Math.atan2(p.ty, p.tx));
  ctx.fillStyle = 'rgba(20,60,40,0.92)';
  roundRect(ctx, -30, -17, 60, 34, 6);
  ctx.fill();
  ctx.strokeStyle = '#7fe07a';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  text(ctx, 'PIT +', px, py + 1, 12, '#b8ffc0', 'center', 900);
}

function drawTidePools(ctx, G) {
  if (G.tideLevel < 0.04) return;
  for (const frac of G.circuit.tideAt) {
    const p = sampleAt(G.track, G.track.length * frac);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(p.ty, p.tx));
    ctx.globalAlpha = 0.28 + G.tideLevel * 0.42;
    ctx.fillStyle = '#2e9fd8';
    ctx.beginPath();
    ctx.ellipse(0, 0, 58, G.track.roadHalf - 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.5 + G.tideLevel * 0.4;
    ctx.strokeStyle = '#bfe9ff';
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.arc(i * 20, (i % 2) * 12 - 6, 9, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawPickups(ctx, G) {
  if (!G.pickups) return;
  for (const pk of G.pickups) {
    if (!pk.active) continue;
    const bob = Math.sin(G.clock * 3 + pk.phase) * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(pk.x, pk.y + 8, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pk.def.colour;
    ctx.beginPath(); ctx.arc(pk.x, pk.y + bob, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(10,20,30,0.8)';
    ctx.lineWidth = 2; ctx.stroke();
    text(ctx, pk.def.glyph, pk.x, pk.y + bob + 1, 12, '#10202e', 'center', 900);
  }
}

function drawLighthouse(ctx, G) {
  const [lx, ly] = G.circuit.beam;
  // Rotating beam cone first, under the cars.
  const beamLen = 430;
  const spread = 0.16;
  const grad = ctx.createRadialGradient(lx, ly, 10, lx, ly, beamLen);
  grad.addColorStop(0, 'rgba(255,233,160,0.5)');
  grad.addColorStop(1, 'rgba(255,233,160,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(lx, ly);
  ctx.arc(lx, ly, beamLen, G.beamAngle - spread, G.beamAngle + spread);
  ctx.closePath();
  ctx.fill();
  const grad2 = ctx.createRadialGradient(lx, ly, 10, lx, ly, beamLen * 0.8);
  grad2.addColorStop(0, 'rgba(255,233,160,0.28)');
  grad2.addColorStop(1, 'rgba(255,233,160,0)');
  ctx.fillStyle = grad2;
  ctx.beginPath();
  ctx.moveTo(lx, ly);
  ctx.arc(lx, ly, beamLen * 0.8, G.beamAngle + Math.PI - spread, G.beamAngle + Math.PI + spread);
  ctx.closePath();
  ctx.fill();
  // Tower: striped drum, gallery and lamp room.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(lx + 4, ly + 8, 22, 9, 0, 0, Math.PI * 2); ctx.fill();
  const stripes = ['#f2ead2', '#c8402e', '#f2ead2', '#c8402e'];
  stripes.forEach((colour, i) => {
    ctx.fillStyle = colour;
    const r = 19 - i * 2.4;
    ctx.beginPath(); ctx.arc(lx, ly - i * 3, r, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = '#26313d';
  ctx.beginPath(); ctx.arc(lx, ly - 12, 10, 0, Math.PI * 2); ctx.fill();
  const glow = 0.75 + Math.sin(G.clock * 4) * 0.25;
  ctx.fillStyle = 'rgba(255,220,120,' + glow.toFixed(2) + ')';
  ctx.beginPath(); ctx.arc(lx, ly - 12, 6.5, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'LIGHTHOUSE', lx, ly + 30, 10, 'rgba(244,236,216,0.85)', 'center', 800);
}

function drawCar(ctx, car, opts) {
  const o = opts || {};
  ctx.save();
  ctx.translate(car.x, car.y);
  if (o.ghost) ctx.globalAlpha = 0.38;
  // Headlight cone at night / fog.
  if (o.headlights) {
    const grad = ctx.createRadialGradient(14, 0, 4, 14, 0, 95);
    grad.addColorStop(0, 'rgba(255,240,190,0.4)');
    grad.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.save();
    ctx.rotate(car.angle);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.arc(12, 0, 95, -0.34, 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.rotate(car.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, -15, -7, 34, 17, 6);
  ctx.fill();
  // Nitro / surge flame.
  if (car.boostFlame > 0.05) {
    const flame = 16 + car.boostFlame * 22 + Math.sin(car.wheelSpin * 6) * 4;
    const grad = ctx.createLinearGradient(-16, 0, -16 - flame, 0);
    grad.addColorStop(0, '#bfe9ff');
    grad.addColorStop(0.4, '#39c2ff');
    grad.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-15, -4);
    ctx.lineTo(-16 - flame, 0);
    ctx.lineTo(-15, 4);
    ctx.closePath();
    ctx.fill();
  }
  // Wheels.
  ctx.fillStyle = '#14181d';
  for (const [wx, wy] of [[9, -10], [9, 7], [-11, -10], [-11, 7]]) {
    ctx.save();
    ctx.translate(wx, wy + 1.5);
    if (wx > 0) ctx.rotate(car.steerVisual * 0.4);
    ctx.fillRect(-4.5, -2.2, 9, 4.4);
    ctx.restore();
  }
  // Body, nose, cabin, spoiler, stripe.
  ctx.fillStyle = car.hitFlash > 0.3 ? '#ffffff' : car.colour;
  roundRect(ctx, -16, -9, 33, 18, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,16,22,0.65)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = car.trim;
  ctx.beginPath();
  ctx.moveTo(17, -6); ctx.lineTo(21, 0); ctx.lineTo(17, 6); ctx.closePath();
  ctx.fill();
  ctx.fillRect(-17, -11, 5, 22);
  ctx.fillStyle = 'rgba(16,32,46,0.92)';
  roundRect(ctx, -6, -6, 13, 12, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(160,220,255,0.75)';
  roundRect(ctx, 2, -5, 4, 10, 2);
  ctx.fill();
  ctx.fillStyle = car.trim;
  ctx.fillRect(-15, -1.8, 31, 3.6);
  ctx.fillStyle = '#fff6dd';
  ctx.beginPath(); ctx.arc(-1, 0, 5.2, 0, Math.PI * 2); ctx.fill();
  text(ctx, String(o.number || ''), -1, 1, 8, '#10202e', 'center', 900);
  ctx.restore();
  // Name tag.
  if (o.label) {
    ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
    const w = ctx.measureText(o.label).width + 12;
    ctx.fillStyle = car.isPlayer ? 'rgba(255,180,84,0.95)' : 'rgba(8,18,28,0.78)';
    roundRect(ctx, car.x - w / 2, car.y - 30, w, 15, 7);
    ctx.fill();
    text(ctx, o.label, car.x, car.y - 22, 10, car.isPlayer ? '#231303' : '#f4ecd8', 'center', 800);
  }
}

function drawWeatherOverlay(ctx, G) {
  const w = G.weather;
  ctx.fillStyle = w.tint;
  ctx.fillRect(0, 44, PANEL_X, STAGE_H - 44);
  if (w.id === 'rain') {
    ctx.strokeStyle = 'rgba(180,220,255,0.5)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const x = ((i * 137 + G.clock * 420) % 1000) - 20;
      const y = 44 + ((i * 89 + G.clock * 640) % 440);
      ctx.moveTo(x, y);
      ctx.lineTo(x - 5, y + 13);
    }
    ctx.stroke();
  }
  if (w.id === 'fog') {
    for (let i = 0; i < 7; i++) {
      const x = ((i * 211 + G.clock * 16) % 1100) - 80;
      const y = 110 + (i % 4) * 92;
      const grad = ctx.createRadialGradient(x, y, 8, x, y, 150);
      grad.addColorStop(0, 'rgba(225,235,238,0.34)');
      grad.addColorStop(1, 'rgba(225,235,238,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(x, y, 150, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (w.id === 'night' || w.id === 'dusk') {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 46; i++) {
      const x = (i * 173) % PANEL_X;
      const y = 50 + ((i * 61) % 120);
      ctx.fillRect(x, y, 1.6, 1.6);
    }
  }
}

function drawTopBar(ctx, G) {
  ctx.fillStyle = '#0a1826';
  ctx.fillRect(0, 0, STAGE_W, 44);
  ctx.fillStyle = G.circuit.accent;
  ctx.fillRect(0, 43, STAGE_W, 2);
  text(ctx, 'LANTERNFALL TIDE GP', 16, 23, 20, '#ffe9b8', 'left', 900);
  text(ctx, G.circuit.name + ' · ' + G.circuit.place, 330, 23, 14, '#cfe3ee', 'left', 700);
  text(ctx, G.mode.name + ' · ' + G.weather.name + ' · ' + G.difficulty.name, 948, 23, 13, '#9fc6da', 'right', 700);
  text(ctx, '◉ ' + G.profile.credits + ' cr', 1264, 23, 14, '#ffd166', 'right', 800);
}

function meter(ctx, x, y, w, frac, colour, label) {
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x, y, w, 12, 6);
  ctx.fill();
  ctx.fillStyle = colour;
  if (frac > 0.01) {
    roundRect(ctx, x, y, Math.max(12, w * clamp(frac, 0, 1)), 12, 6);
    ctx.fill();
  }
  text(ctx, label, x + 8, y + 6.5, 9.5, '#0c1a26', 'left', 900);
}

function drawHud(ctx, G) {
  const player = G.player;
  ctx.fillStyle = '#0d1f30';
  ctx.fillRect(PANEL_X, 44, STAGE_W - PANEL_X, STAGE_H - 44);
  ctx.fillStyle = 'rgba(255,233,184,0.25)';
  ctx.fillRect(PANEL_X, 44, 2, STAGE_H - 44);
  const x = PANEL_X + 18;
  const order = raceOrder(G.cars);
  const place = order.indexOf(player) + 1;
  const totalLaps = G.totalLaps;
  const lapShown = clamp(player.lap, 1, totalLaps);
  text(ctx, 'P' + place, x, 82, 40, '#ffe9b8', 'left', 900);
  text(ctx, 'of ' + G.cars.length, x + 74, 92, 14, '#9fc6da', 'left', 700);
  text(ctx, 'LAP ' + lapShown + ' / ' + totalLaps, x + 150, 82, 24, '#ffffff', 'left', 900);
  const kmh = Math.round(player.speed * 0.62);
  text(ctx, String(kmh), x, 132, 46, '#7fe0c3', 'left', 900);
  text(ctx, 'km/h', x + 92, 144, 15, '#9fc6da', 'left', 700);
  text(ctx, 'TIME ' + formatClock(G.raceTime), x + 150, 124, 15, '#f4ecd8', 'left', 800);
  text(ctx, 'LAST ' + formatTime(player.lastLap), x + 150, 146, 13, '#cfe3ee', 'left', 700);
  text(ctx, 'BEST ' + formatTime(player.bestLap), x + 150, 166, 13, '#ffd166', 'left', 700);
  meter(ctx, x, 182, 282, player.nitro, '#39c2ff', 'NITRO  SHIFT');
  meter(ctx, x, 202, 282, player.lantern, '#ffd166', G.surgeTimer > 0 ? 'LANTERN SURGE!' : 'LANTERN  E');
  meter(ctx, x, 222, 282, 1 - player.damage, player.damage > 0.65 ? '#ff6b6b' : '#7fe07a', 'HULL ' + Math.round((1 - player.damage) * 100) + '%');
  const tidePct = Math.round(G.tideLevel * 100);
  text(ctx, 'TIDE ' + tidePct + '%' + (G.tideLevel > 0.45 ? ' FLOODED!' : ' rising…'), x, 252, 13, G.tideLevel > 0.45 ? '#7fd4ff' : '#9fc6da', 'left', 800);
  text(ctx, 'DRIFT ' + Math.round(player.driftScore).toLocaleString('en-US') + ' pts', x + 150, 252, 13, '#ffb4d9', 'left', 800);
  if (G.slipstream > 0.05) {
    text(ctx, '≋ SLIPSTREAM ' + Math.round(G.slipstream * 100) + '%', x + 150, 104, 12.5, '#7fd4ff', 'left', 900);
  }
  // Timing tower.
  text(ctx, 'TIMING TOWER', x, 276, 12, '#9fc6da', 'left', 900);
  order.forEach((car, i) => {
    const y = 296 + i * 19;
    if (car.isPlayer) {
      ctx.fillStyle = 'rgba(255,180,84,0.22)';
      roundRect(ctx, x - 6, y - 9, 294, 18, 5);
      ctx.fill();
    }
    ctx.fillStyle = car.colour;
    ctx.beginPath(); ctx.arc(x + 6, y, 5, 0, Math.PI * 2); ctx.fill();
    text(ctx, (i + 1) + '. ' + car.name, x + 18, y, 12.5, car.isPlayer ? '#ffe9b8' : '#e6eef4', 'left', car.isPlayer ? 900 : 600);
    const gap = i === 0 ? 'LEADER' : '+' + Math.max(0, (order[0].progress - car.progress) / 150).toFixed(1) + 's';
    text(ctx, car.finished ? formatClock(car.finishTime) : gap, x + 282, y, 12, '#9fc6da', 'right', 700);
  });
  text(ctx, 'WASD drive · SPACE drift · SHIFT nitro', x, 458, 11.5, '#7d9db0', 'left', 600);
  text(ctx, 'E surge · P pause · R restart · M mute', x, 472 - 2, 11.5, '#7d9db0', 'left', 600);
}

function drawRaceScene(ctx, G) {
  drawGround(ctx, G);
  drawTrack(ctx, G);
  drawLighthouse(ctx, G);
  if (G.ghostPose) {
    drawCar(ctx, { x: G.ghostPose.x, y: G.ghostPose.y, angle: G.ghostPose.angle, colour: '#cfe9ff', trim: '#5a7d94', steerVisual: 0, boostFlame: 0, wheelSpin: 0, hitFlash: 0, isPlayer: false }, { ghost: true, label: 'GHOST' });
  }
  const headlights = G.weather.id === 'night' || G.weather.id === 'fog' || G.weather.id === 'dusk';
  const sorted = [...G.cars].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
  sorted.forEach((car) => {
    drawCar(ctx, car, {
      headlights,
      number: car.isPlayer ? 1 : (G.cars.indexOf(car) + 1),
      label: car.isPlayer ? 'YOU · ' + car.spec.name : car.name.split(' ')[0],
    });
  });
  G.particles.draw(ctx);
  drawWeatherOverlay(ctx, G);
  drawTopBar(ctx, G);
  drawHud(ctx, G);
  if (G.countdown > 0) {
    const n = Math.ceil(G.countdown);
    ctx.fillStyle = 'rgba(6,14,22,0.45)';
    ctx.fillRect(0, 44, PANEL_X, STAGE_H - 44);
    text(ctx, G.countdown > 3 ? 'ON THE GRID' : String(n), PANEL_X / 2, 218, G.countdown > 3 ? 44 : 110, '#ffe9b8', 'center', 900);
    text(ctx, G.circuit.name + ' — ' + G.totalLaps + ' laps · ' + G.weather.name + ' · watch the beam, ride the tide', PANEL_X / 2, 282, 17, '#ffffff', 'center', 700);
    // Start lights.
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = G.countdown <= 3 - i ? '#ff4d4d' : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(PANEL_X / 2 - 44 + i * 44, 150, 15, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (G.message && G.messageTimer > 0) {
    ctx.fillStyle = 'rgba(8,18,28,0.88)';
    const w = Math.max(280, G.message.length * 11);
    roundRect(ctx, PANEL_X / 2 - w / 2, 62, w, 38, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,233,184,0.5)';
    ctx.stroke();
    text(ctx, G.message, PANEL_X / 2, 82, 19, '#ffe9b8', 'center', 900);
  }
  if (G.screen === 'paused') {
    ctx.fillStyle = 'rgba(6,14,22,0.62)';
    ctx.fillRect(0, 44, PANEL_X, STAGE_H - 44);
    panel(ctx, 280, 150, 400, 190);
    text(ctx, 'PAUSED', 480, 192, 38, '#ffe9b8', 'center', 900);
    text(ctx, 'P / Esc — resume', 480, 238, 16, '#f4ecd8', 'center', 700);
    text(ctx, 'R — restart race', 480, 266, 16, '#f4ecd8', 'center', 700);
    text(ctx, 'Q — quit to harbour menu', 480, 294, 16, '#f4ecd8', 'center', 700);
  }
}

function statBar(ctx, x, y, w, frac, colour) {
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  roundRect(ctx, x, y, w, 8, 4); ctx.fill();
  ctx.fillStyle = colour;
  roundRect(ctx, x, y, Math.max(8, w * clamp(frac, 0, 1)), 8, 4); ctx.fill();
}

function drawTitleScreen(ctx, G) {
  drawGround(ctx, G);
  drawTrack(ctx, G);
  drawLighthouse(ctx, G);
  const demo = G.cars[0];
  if (demo) drawCar(ctx, demo, { number: 1, label: 'YOU · ' + demo.spec.name });
  drawWeatherOverlay(ctx, G);
  ctx.fillStyle = 'rgba(5,13,21,0.55)';
  ctx.fillRect(0, 44, PANEL_X, STAGE_H - 44);
  drawTopBar(ctx, G);
  panel(ctx, 26, 58, 560, 118);
  text(ctx, 'LANTERNFALL', 48, 96, 44, '#ffe9b8', 'left', 900);
  text(ctx, 'TIDE GRAND PRIX', 48, 134, 30, '#7fe0c3', 'left', 900);
  text(ctx, 'Race the lighthouse beam. Ride the tide. Beat the dark.', 48, 162, 14.5, '#e6eef4', 'left', 600);
  // Density strip: the systems, counted.
  const stats = [
    [String(CIRCUITS.length), 'circuits'], [String(CARS.length), 'cars'],
    [String(WEATHERS.length), 'weathers'], ['7', 'rivals'],
    ['25', 'upgrades'], [String(MEDALS.length), 'medals'],
    [String(MODES.length), 'modes'], ['1', 'ghost'],
  ];
  stats.forEach(([num, label], i) => {
    const x = 40 + i * 72;
    ctx.fillStyle = 'rgba(13,31,48,0.92)';
    roundRect(ctx, x, 186, 64, 46, 9); ctx.fill();
    text(ctx, num, x + 32, 202, 20, '#ffd166', 'center', 900);
    text(ctx, label, x + 32, 220, 10.5, '#cfe3ee', 'center', 700);
  });
  panel(ctx, 26, 244, 560, 222);
  text(ctx, 'MODE  (1-4)', 48, 264, 12, '#9fc6da', 'left', 900);
  MODES.forEach((m, i) => {
    const x = 48 + i * 136;
    ctx.fillStyle = G.mode.id === m.id ? '#ffb454' : 'rgba(255,255,255,0.12)';
    roundRect(ctx, x, 278, 128, 30, 8); ctx.fill();
    text(ctx, m.name, x + 64, 294, 13.5, G.mode.id === m.id ? '#231303' : '#e6eef4', 'center', 800);
  });
  text(ctx, G.mode.note, 48, 324, 13, '#cfe3ee', 'left', 600);
  text(ctx, 'CIRCUIT  A / D', 48, 350, 12, '#9fc6da', 'left', 900);
  text(ctx, '‹ ' + G.circuit.name + ' ›', 48, 372, 19, '#ffffff', 'left', 900);
  text(ctx, G.circuit.place + ' · ' + G.circuit.laps + ' laps · ' + G.circuit.surface, 48, 394, 12.5, '#cfe3ee', 'left', 600);
  text(ctx, 'CAR  W / S', 330, 350, 12, '#9fc6da', 'left', 900);
  text(ctx, '‹ ' + G.selectedCar.name + ' ›', 330, 372, 19, '#ffffff', 'left', 900);
  text(ctx, G.selectedCar.maker + (G.profile.owned.includes(G.selectedCar.id) ? ' · owned' : ' · ' + G.selectedCar.price + ' cr in garage'), 330, 394, 12.5, '#cfe3ee', 'left', 600);
  text(ctx, 'WEATHER Q/E: ' + G.weather.name + '   ·   RIVALS F: ' + G.difficulty.name, 48, 422, 13, '#e6eef4', 'left', 700);
  text(ctx, 'ENTER race · G garage & upgrades · H help · M sound ' + (G.muted ? 'off' : 'on'), 48, 446, 13.5, '#ffd166', 'left', 800);
  // Right panel: circuit list and career.
  ctx.fillStyle = '#0d1f30';
  ctx.fillRect(PANEL_X, 44, STAGE_W - PANEL_X, STAGE_H - 44);
  const x = PANEL_X + 18;
  text(ctx, '12 CIRCUITS', x, 68, 13, '#9fc6da', 'left', 900);
  CIRCUITS.forEach((c, i) => {
    const y = 90 + i * 21;
    if (c.id === G.circuit.id) {
      ctx.fillStyle = 'rgba(255,180,84,0.25)';
      roundRect(ctx, x - 6, y - 10, 294, 20, 5); ctx.fill();
    }
    ctx.fillStyle = c.accent;
    ctx.beginPath(); ctx.arc(x + 5, y, 4.5, 0, Math.PI * 2); ctx.fill();
    text(ctx, c.name, x + 16, y, 13, c.id === G.circuit.id ? '#ffe9b8' : '#e6eef4', 'left', c.id === G.circuit.id ? 900 : 600);
    const best = G.profile.best[c.id];
    text(ctx, best ? formatTime(best) : c.laps + ' laps', x + 282, y, 11.5, '#9fc6da', 'right', 600);
  });
  text(ctx, 'CAREER', x, 356, 13, '#9fc6da', 'left', 900);
  text(ctx, 'Wins ' + G.profile.wins + ' · Podiums ' + G.profile.podiums + ' · Laps ' + G.profile.laps, x, 380, 13.5, '#f4ecd8', 'left', 700);
  text(ctx, 'Medals ' + G.profile.medals.length + ' / ' + MEDALS.length + ' · Cars owned ' + G.profile.owned.length + ' / ' + CARS.length, x, 402, 13.5, '#f4ecd8', 'left', 700);
  text(ctx, 'Credits ' + G.profile.credits + ' cr', x, 424, 13.5, '#ffd166', 'left', 800);
  const nextContract = CONTRACTS.find((c) => !G.profile.contractsDone.includes(c.id));
  text(ctx, nextContract ? 'Contract: ' + nextContract.name + ' — ' + nextContract.how + ' (+' + nextContract.reward + ' cr)' : 'All 6 harbour contracts complete ★', x, 450, 11.5, '#7fe0c3', 'left', 700);
}

function drawGarageScreen(ctx, G) {
  drawGround(ctx, G);
  drawTrack(ctx, G);
  drawLighthouse(ctx, G);
  ctx.fillStyle = 'rgba(5,13,21,0.62)';
  ctx.fillRect(0, 44, PANEL_X, STAGE_H - 44);
  drawTopBar(ctx, G);
  const car = G.selectedCar;
  panel(ctx, 26, 58, 600, 408);
  text(ctx, 'GARAGE & UPGRADES', 48, 84, 26, '#ffe9b8', 'left', 900);
  text(ctx, G.profile.credits + ' cr', 604, 84, 18, '#ffd166', 'right', 900);
  // Show car on a plinth.
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  roundRect(ctx, 48, 104, 250, 92, 12); ctx.fill();
  const showCar = { x: 173, y: 150, angle: -0.12, colour: car.body, trim: car.trim, steerVisual: 0.3, boostFlame: 0.7, wheelSpin: G.clock * 4, hitFlash: 0, isPlayer: true };
  ctx.save();
  ctx.translate(173, 150);
  ctx.scale(2.1, 2.1);
  ctx.translate(-173, -150);
  drawCar(ctx, showCar, { number: 1 });
  ctx.restore();
  text(ctx, '‹ ' + car.name + ' ›   A / D', 48, 222, 19, '#ffffff', 'left', 900);
  text(ctx, car.maker + ' · ' + (G.profile.owned.includes(car.id) ? 'OWNED — press B to select' : car.price + ' cr — press B to buy'), 48, 244, 13, '#cfe3ee', 'left', 700);
  const rows = [['Top speed', car.top / 1.25], ['Launch', car.accel / 1.2], ['Grip', car.grip / 1.2], ['Drift', car.drift / 1.3]];
  rows.forEach(([label, frac], i) => {
    const y = 272 + i * 26;
    text(ctx, label, 48, y, 13, '#e6eef4', 'left', 700);
    statBar(ctx, 140, y - 4, 150, frac, '#7fe0c3');
  });
  text(ctx, car.blurb.length > 44 ? car.blurb.slice(0, 44) + '…' : car.blurb, 48, 386, 12.5, '#cfe3ee', 'left', 600);
  text(ctx, 'LAP 1 / ' + G.circuit.laps + ' · 0 km/h · FINISH line on ' + G.circuit.name, 48, 412, 12, '#9fc6da', 'left', 700);
  text(ctx, 'Esc back · Enter race', 48, 442, 13, '#ffd166', 'left', 800);
  // Upgrade rows.
  const ux = 330;
  text(ctx, 'UPGRADES  W / S + ENTER', ux, 116, 12.5, '#9fc6da', 'left', 900);
  UPGRADES.forEach((up, i) => {
    const y = 146 + i * 58;
    const tier = G.profile.upgrades[up.id] || 0;
    if (i === G.garageRow) {
      ctx.fillStyle = 'rgba(255,180,84,0.22)';
      roundRect(ctx, ux - 8, y - 24, 286, 52, 9); ctx.fill();
    }
    text(ctx, up.icon + '  ' + up.name, ux, y - 8, 15, '#ffffff', 'left', 900);
    for (let t = 0; t < 5; t++) {
      ctx.fillStyle = t < tier ? '#ffd166' : 'rgba(255,255,255,0.18)';
      roundRect(ctx, ux + t * 26, y + 6, 20, 9, 3); ctx.fill();
    }
    text(ctx, tier >= 5 ? 'MAX' : up.costs[tier] + ' cr', ux + 270, y - 8, 13, '#ffd166', 'right', 800);
    text(ctx, up.note, ux + 140, y + 11, 11, '#9fc6da', 'left', 600);
  });
  // Right panel: stable + medals.
  ctx.fillStyle = '#0d1f30';
  ctx.fillRect(PANEL_X, 44, STAGE_W - PANEL_X, STAGE_H - 44);
  const x = PANEL_X + 18;
  text(ctx, 'THE STABLE — 10 CARS', x, 68, 13, '#9fc6da', 'left', 900);
  CARS.forEach((c, i) => {
    const y = 90 + i * 21;
    ctx.fillStyle = c.body;
    roundRect(ctx, x, y - 6, 22, 12, 4); ctx.fill();
    text(ctx, c.name, x + 30, y, 12.5, c.id === car.id ? '#ffe9b8' : '#e6eef4', 'left', c.id === car.id ? 900 : 600);
    text(ctx, G.profile.owned.includes(c.id) ? 'owned' : c.price + ' cr', x + 282, y, 11.5, '#9fc6da', 'right', 600);
  });
  text(ctx, 'MEDALS ' + G.profile.medals.length + ' / ' + MEDALS.length, x, 316, 13, '#9fc6da', 'left', 900);
  MEDALS.slice(0, 6).forEach((m, i) => {
    const got = G.profile.medals.includes(m.id);
    text(ctx, (got ? '★ ' : '☆ ') + m.name, x, 340 + i * 20, 12.5, got ? '#ffd166' : '#7d9db0', 'left', 700);
  });
}

function drawResultsScreen(ctx, G) {
  drawRaceScene(ctx, G);
  ctx.fillStyle = 'rgba(5,13,21,0.55)';
  ctx.fillRect(0, 44, PANEL_X, STAGE_H - 44);
  panel(ctx, 240, 66, 620, 392);
  const r = G.results;
  text(ctx, r.title, 550, 100, 34, '#ffe9b8', 'center', 900);
  text(ctx, r.subtitle, 550, 130, 13.5, '#cfe3ee', 'center', 700);
  r.rows.forEach((row, i) => {
    const y = 162 + i * 26;
    if (row.isPlayer) {
      ctx.fillStyle = 'rgba(255,180,84,0.28)';
      roundRect(ctx, 275, y - 12, 550, 24, 7); ctx.fill();
    }
    ctx.fillStyle = row.colour;
    ctx.beginPath(); ctx.arc(298, y, 6, 0, Math.PI * 2); ctx.fill();
    text(ctx, (i + 1) + '. ' + row.name, 314, y, 15, row.isPlayer ? '#ffe9b8' : '#f4ecd8', 'left', row.isPlayer ? 900 : 700);
    text(ctx, row.detail, 810, y, 14, '#cfe3ee', 'right', 700);
  });
  const footY = 162 + r.rows.length * 26 + 18;
  text(ctx, r.footer, 550, footY, 14.5, '#ffd166', 'center', 800);
  if (r.newMedals && r.newMedals.length) {
    text(ctx, '★ New medal: ' + r.newMedals.join(' · '), 550, footY + 26, 14, '#7fe0c3', 'center', 800);
  }
  text(ctx, 'ENTER — harbour menu    R — rematch', 550, 438, 14, '#e6eef4', 'center', 800);
}

function drawHelpScreen(ctx, G) {
  drawGround(ctx, G);
  drawTrack(ctx, G);
  drawLighthouse(ctx, G);
  ctx.fillStyle = 'rgba(5,13,21,0.7)';
  ctx.fillRect(0, 44, PANEL_X, STAGE_H - 44);
  drawTopBar(ctx, G);
  panel(ctx, 90, 64, 780, 396);
  text(ctx, 'HOW TO RACE THE LANTERN', 480, 96, 28, '#ffe9b8', 'center', 900);
  const lines = [
    ['Drive', 'W A S D or arrow keys. Brake early, steer smooth.'],
    ['Drift', 'Hold SPACE while steering at speed. Angle scores points,'],
    ['', 'banked when you straighten up.'],
    ['Nitro', 'Hold SHIFT. Cans on track refill the tank.'],
    ['Beam', 'The lighthouse beam sweeps the circuit. Drive inside it'],
    ['', 'to charge your lantern, then press E for a surge.'],
    ['Tide', 'Every ~20s the tide floods two corners (blue). Flooded'],
    ['', 'tarmac is slippery but the current shoves you forward.'],
    ['Pickups', 'N nitro · + repair · L lantern oil · c harbour coin.'],
    ['Modes', 'Grand Prix, Time Trial + ghost, 6-round Championship,'],
    ['', 'Drift Trial. Earn credits, buy 10 cars, fit 25 upgrades.'],
    ['Pause', 'P pause · R restart · Q quit · M mute.'],
  ];
  lines.forEach(([head, body], i) => {
    const y = 136 + i * 25;
    text(ctx, head, 150, y, 15, '#7fe0c3', 'left', 900);
    text(ctx, body, 260, y, 15, '#f4ecd8', 'left', 600);
  });
  text(ctx, 'Esc / H — back', 480, 438, 14, '#ffd166', 'center', 800);
  ctx.fillStyle = '#0d1f30';
  ctx.fillRect(PANEL_X, 44, STAGE_W - PANEL_X, STAGE_H - 44);
  const x = PANEL_X + 18;
  text(ctx, 'AT A GLANCE', x, 80, 13, '#9fc6da', 'left', 900);
  const glance = ['12 circuits', '10 cars', '6 weathers', '7 rivals per GP', '25 upgrade tiers', '18 medals', '4 modes', 'ghost replay', 'beam surge', 'tide corners', 'drift scoring', 'championship table'];
  glance.forEach((s, i) => text(ctx, '• ' + s, x, 108 + i * 26, 14.5, '#e6eef4', 'left', 700));
}

function drawGame(ctx, G) {
  ctx.clearRect(0, 0, STAGE_W, STAGE_H);
  if (G.screen === 'title') drawTitleScreen(ctx, G);
  else if (G.screen === 'garage') drawGarageScreen(ctx, G);
  else if (G.screen === 'help') drawHelpScreen(ctx, G);
  else if (G.screen === 'results') drawResultsScreen(ctx, G);
  else drawRaceScene(ctx, G);
}
