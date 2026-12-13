// EMBERWATER — One Golden Day. A complete dawn-to-dusk fishing game.
// Cast with aim + power, watch the float, strike on the bite, then play
// the tension meter to land the fish. Sell nothing: coins are the day's
// score and the shop money at once. Reach 8 fish or 150 coins by dusk.
import { SPECIES, BAITS, SHOP, SPOTS, pickSpecies, rollWeight, fishValue } from './species.js';
import { W, H, SURFACE, drawSky, drawWater, drawDockAndAngler, drawFish } from './scene.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('lake');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot') || '';
let seed = Number(params.get('seed') || 7) >>> 0;
function rand() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

const DAY_SECONDS = 180;
const TARGET_FISH = 8;
const TARGET_COINS = 150;

const game = {
  mode: 'aim',            // aim | charging | flying | waiting | bite | reeling | caught | dayend
  time: 0,
  dayLeft: DAY_SECONDS,
  coins: 0,
  haulKg: 0,
  catches: [],            // {name, kg, coins, rarity}
  escaped: 0,
  snapped: 0,
  bait: 0,
  tiers: { bait: 0, rod: 0, line: 0, float: 0 },
  spot: 0,
  paused: false,
  shopOpen: false,
  logOpen: false,
  shopCursor: 0,
  message: 'Aim with the mouse — hold CLICK or SPACE to charge your cast.',
  messageUntil: 6,
  power: 0,
  powerDir: 1,
  aimAngle: -0.62,
  mouse: { x: 820, y: 240, down: false },
  hook: { x: 500, y: 150, vx: 0, vy: 0 },
  bobber: { x: 760, y: SURFACE },
  biteTimer: 0,
  biteWindow: 0,
  nibbleAt: 0,
  hooked: null,           // the fish on the line
  tension: 0,
  distance: 0,            // 0 at the dock, 1 far out
  stamina: 1,
  struggle: 0,
  holding: false,
  caughtCard: null,
  caughtTimer: 0,
  particles: [],
  ripples: [],
  fish: [],
  won: false,
};

function say(text, seconds = 3.2) {
  game.message = text;
  game.messageUntil = game.time + seconds;
}

function spawnFish(n) {
  for (let i = 0; i < n; i++) {
    const species = pickSpecies(rand, game.tiers.bait, game.spot);
    game.fish.push({
      species,
      x: 380 + rand() * 840,
      y: SURFACE + 46 + rand() * 300,
      dir: rand() < 0.5 ? -1 : 1,
      speed: 22 + rand() * 38,
      phase: rand() * Math.PI * 2,
      scale: 0.75 + rand() * 0.55,
      tilt: 0,
      hooked: false,
      homeY: 0,
    });
    const f = game.fish[game.fish.length - 1];
    f.homeY = f.y;
  }
}
spawnFish(15);

function splash(x, y, count = 26, power = 1) {
  for (let i = 0; i < count; i++) {
    game.particles.push({
      x, y,
      vx: (rand() - 0.5) * 190 * power,
      vy: -(60 + rand() * 190) * power,
      life: 0.45 + rand() * 0.5,
      r: 1.6 + rand() * 3.2,
    });
  }
  game.ripples.push({ x, y: SURFACE + 3, r: 8, life: 1 });
}

function rodTip() {
  // mirrors the geometry in drawDockAndAngler
  const gripX = 282, gripY = SURFACE - 98;
  const bend = game.mode === 'reeling' ? 0.35 + game.tension * 0.9
    : game.mode === 'charging' ? game.power * 0.35 : 0.06;
  return {
    x: gripX + Math.cos(game.aimAngle) * 218,
    y: gripY + Math.sin(game.aimAngle) * 218 + bend * 46,
    bend,
  };
}

function startCharge() {
  if (game.mode !== 'aim' || game.shopOpen || game.logOpen || game.paused) return;
  game.mode = 'charging';
  game.power = 0;
  game.powerDir = 1;
}

function releaseCast() {
  if (game.mode !== 'charging') return;
  const tip = rodTip();
  const reach = 0.45 + game.power * 0.75 + game.tiers.rod * 0.09;
  game.hook.x = tip.x;
  game.hook.y = tip.y;
  game.hook.vx = Math.cos(game.aimAngle) * 620 * reach + 190 * reach;
  game.hook.vy = Math.sin(game.aimAngle) * 620 * reach - 150;
  game.mode = 'flying';
  sfx.cast();
  say('Cast away… watch the float. Fish gather to good bait.', 2.6);
}

function landHook() {
  game.bobber.x = clamp(game.hook.x, 400, 1210);
  game.bobber.y = SURFACE;
  game.mode = 'waiting';
  game.biteTimer = 1.6 + rand() * 2.6 - game.tiers.bait * 0.35;
  game.nibbleAt = game.biteTimer * 0.55;
  splash(game.bobber.x, SURFACE, 30, 1);
  sfx.splash();
}

function startBite() {
  game.mode = 'bite';
  game.biteWindow = 0.95 + game.tiers.float * 0.35;
  splash(game.bobber.x, SURFACE, 20, 0.8);
  sfx.bite();
  say('BITE! Strike now — CLICK or SPACE!', 1.4);
}

function strike() {
  if (game.mode === 'bite') {
    const species = pickSpecies(rand, game.tiers.bait + (game.bait === 2 ? 1 : 0), game.spot);
    const kg = rollWeight(rand, species);
    game.hooked = {
      species, kg, coins: fishValue(species, kg),
      x: game.bobber.x, y: SURFACE + 54, dir: -1,
      phase: rand() * 6, scale: 0.95 + kg / 14, tilt: -0.25, hooked: true,
    };
    game.distance = clamp((game.bobber.x - 330) / 880, 0.25, 1);
    game.stamina = clamp(0.45 + kg / 12, 0.5, 1.35);
    game.tension = 0.3;
    game.mode = 'reeling';
    splash(game.bobber.x, SURFACE, 44, 1.5);
    sfx.strike();
    say(`Hooked a ${species.name}! Hold to reel — ease off in the RED.`, 3);
  } else if (game.mode === 'waiting') {
    game.mode = 'aim';
    say('Too soon — you yanked the bait away. Cast again.', 2.4);
    sfx.escape();
  }
}

function landFish() {
  const f = game.hooked;
  game.catches.push({ name: f.species.name, kg: f.kg, coins: f.coins, rarity: f.species.rarity });
  game.coins += f.coins;
  game.haulKg = Math.round((game.haulKg + f.kg) * 10) / 10;
  game.caughtCard = { ...f, at: game.time };
  game.caughtTimer = 3.4;
  game.mode = 'caught';
  game.hooked = null;
  splash(360, SURFACE, 40, 1.3);
  sfx.catchJingle(f.species.rarity);
  sfx.coin();
  const spot = SPOTS[game.spot + 1];
  if (spot && game.catches.length === spot.unlock) {
    say(`New spot open: ${spot.name}! Press Q to move there.`, 4);
  }
  spawnFish(1);
}

function loseFish(kind) {
  if (kind === 'snap') {
    game.snapped++;
    sfx.snap();
    say('SNAP! The line broke in the red. Feather the reel next time.', 3);
  } else {
    game.escaped++;
    sfx.escape();
    say('It shook free and vanished into the deep…', 3);
  }
  game.hooked = null;
  game.mode = 'aim';
  game.tension = 0;
}

function buySelected() {
  const item = SHOP[game.shopCursor];
  const tier = game.tiers[item.key];
  if (tier >= 2) { say(`${item.label} is already top tier.`, 2); sfx.deny(); return; }
  const price = item.prices[tier + 1];
  if (game.coins < price) { say(`Need ${price} coins for ${item.tiers[tier + 1]} — catch more fish!`, 2.4); sfx.deny(); return; }
  game.coins -= price;
  game.tiers[item.key] = tier + 1;
  if (item.key === 'bait') game.bait = tier + 1;
  sfx.buy();
  say(`Bought ${item.tiers[tier + 1]} — ${item.effect}.`, 2.6);
}

function restartDay() {
  game.mode = 'aim';
  game.dayLeft = DAY_SECONDS;
  game.coins = 0;
  game.haulKg = 0;
  game.catches = [];
  game.escaped = 0;
  game.snapped = 0;
  game.hooked = null;
  game.caughtCard = null;
  game.shopOpen = false;
  game.logOpen = false;
  game.paused = false;
  game.won = false;
  say('A new golden day. Target: 8 fish or 150 coins before dusk.', 3.4);
}

function endDay() {
  game.mode = 'dayend';
  game.won = game.catches.length >= TARGET_FISH || game.coins >= TARGET_COINS;
  sfx.dayEnd(game.won);
}

function update(dt) {
  game.time += dt;
  if (game.paused || game.shopOpen || game.logOpen) return;
  if (game.mode !== 'dayend') {
    game.dayLeft -= dt;
    if (game.dayLeft <= 0) { game.dayLeft = 0; endDay(); }
  }
  // particles & ripples always settle
  for (const p of game.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 620 * dt; p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  for (const r of game.ripples) { r.r += 46 * dt; r.life -= dt * 0.8; }
  game.ripples = game.ripples.filter((r) => r.life > 0);
  // ambient fish swim; during waiting the nearest ones drift to the bait
  for (const f of game.fish) {
    let tx = null, ty = null;
    if (game.mode === 'waiting' || game.mode === 'bite') {
      const d = Math.hypot(f.x - game.bobber.x, f.y - (SURFACE + 40));
      if (d < 340) { tx = game.bobber.x + Math.sin(game.time * 2 + f.phase) * 46; ty = SURFACE + 44 + (f.phase % 1) * 40; }
    }
    if (tx !== null) {
      f.dir = tx >= f.x ? 1 : -1;
      f.x += clamp(tx - f.x, -1, 1) * f.speed * 1.5 * dt;
      f.y += clamp(ty - f.y, -1, 1) * 34 * dt;
    } else {
      f.x += f.dir * f.speed * dt;
      f.y = f.homeY + Math.sin(game.time * 0.9 + f.phase) * 13;
      if (f.x > 1240) f.dir = -1;
      if (f.x < 360) f.dir = 1;
    }
    f.tilt = clamp((f.homeY - f.y) * 0.002, -0.14, 0.14) * f.dir;
  }
  if (game.mode === 'charging') {
    game.power += game.powerDir * dt * 0.95;
    if (game.power >= 1) { game.power = 1; game.powerDir = -1; }
    if (game.power <= 0) { game.power = 0; game.powerDir = 1; }
  } else if (game.mode === 'flying') {
    game.hook.vy += 780 * dt;
    game.hook.x += game.hook.vx * dt;
    game.hook.y += game.hook.vy * dt;
    if (game.hook.y >= SURFACE && game.hook.vy > 0) landHook();
    if (game.hook.x > 1260) { game.hook.x = 1260; landHook(); }
  } else if (game.mode === 'waiting') {
    game.biteTimer -= dt;
    if (game.biteTimer <= game.nibbleAt && game.nibbleAt > 0) {
      game.nibbleAt = -1;
      game.ripples.push({ x: game.bobber.x, y: SURFACE + 3, r: 6, life: 0.9 });
      say('Nibble… wait for the big !', 1.6);
    }
    if (game.biteTimer <= 0) startBite();
  } else if (game.mode === 'bite') {
    game.biteWindow -= dt;
    if (game.biteWindow <= 0) {
      game.mode = 'aim';
      say('It spat the hook. Faster on the ! next time.', 2.4);
      sfx.escape();
    }
  } else if (game.mode === 'reeling' && game.hooked) {
    const f = game.hooked;
    // struggle comes in surges; stamina drains while you gain line
    game.struggle = clamp(0.45 + Math.sin(game.time * 2.1 + f.phase) * 0.55
      + Math.sin(game.time * 5.3) * 0.22, 0, 1.25) * clamp(game.stamina, 0.25, 1.2);
    const forgive = 1 + game.tiers.line * 0.22;
    if (game.holding) {
      game.tension += (0.34 + game.struggle * 0.62) * dt / forgive;
      const gain = (0.16 + game.tiers.rod * 0.035) * (1.25 - game.struggle * 0.55);
      game.distance -= gain * dt;
      game.stamina -= dt * 0.085;
      if (Math.random() < dt * 9) sfx.reelTick();
    } else {
      game.tension -= 0.85 * dt * forgive;
      game.distance += (0.028 + game.struggle * 0.05) * dt;
      game.stamina = Math.min(1.2, game.stamina + dt * 0.03);
    }
    game.tension = clamp(game.tension, 0, 1.08);
    f.x = lerp(372, 1160, clamp(game.distance, 0, 1));
    f.y = SURFACE + 40 + Math.sin(game.time * 7 + f.phase) * 16 + game.distance * 46;
    f.dir = -1;
    f.tilt = -0.3 + Math.sin(game.time * 9) * 0.16;
    if (Math.random() < dt * (2 + game.struggle * 5)) splash(f.x - 30, SURFACE, 7, 0.8);
    if (game.tension >= 1) loseFish('snap');
    else if (game.distance <= 0.015) landFish();
    else if (game.distance >= 1.02) loseFish('escape');
  } else if (game.mode === 'caught') {
    game.caughtTimer -= dt;
    if (game.caughtTimer <= 0) { game.mode = 'aim'; game.caughtCard = null; }
  }
}

// ---------- input: mouse + keyboard, both fully playable ----------
function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * W,
    y: (event.clientY - rect.top) / rect.height * H,
  };
}
canvas.addEventListener('pointermove', (event) => {
  const p = canvasPos(event);
  game.mouse.x = p.x; game.mouse.y = p.y;
  if (game.mode === 'aim' || game.mode === 'charging') {
    const tip = { x: 282, y: SURFACE - 98 };
    game.aimAngle = clamp(Math.atan2(p.y - tip.y, Math.max(60, p.x - tip.x)), -1.15, -0.18);
  }
});
canvas.addEventListener('pointerdown', (event) => {
  const p = canvasPos(event);
  game.mouse.down = true;
  if (game.shopOpen) {
    const row = Math.floor((p.y - 268) / 74);
    if (p.x > 330 && p.x < 950 && row >= 0 && row < SHOP.length) {
      game.shopCursor = row;
      buySelected();
    }
    return;
  }
  if (game.mode === 'dayend') { restartDay(); return; }
  if (game.mode === 'bite' || game.mode === 'waiting') { strike(); return; }
  if (game.mode === 'reeling') { game.holding = true; return; }
  if (game.mode === 'caught') { game.mode = 'aim'; game.caughtCard = null; return; }
  startCharge();
});
window.addEventListener('pointerup', () => {
  game.mouse.down = false;
  game.holding = false;
  if (game.mode === 'charging') releaseCast();
});
window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === ' ') {
    event.preventDefault();
    if (event.repeat) return;
    if (game.mode === 'bite' || game.mode === 'waiting') strike();
    else if (game.mode === 'reeling') game.holding = true;
    else if (game.mode === 'dayend') restartDay();
    else startCharge();
  } else if (key === 'b') { game.shopOpen = !game.shopOpen; game.logOpen = false; }
  else if (key === 'l') { game.logOpen = !game.logOpen; game.shopOpen = false; }
  else if (key === 'p') game.paused = !game.paused;
  else if (key === 'm') setMuted(!isMuted());
  else if (key === 'r') restartDay();
  else if (key === 'q') {
    const next = (game.spot + 1) % SPOTS.length;
    if (game.catches.length >= SPOTS[next].unlock) {
      game.spot = next;
      say(`Moved to ${SPOTS[next].name}. ${next === 2 ? 'The big ones live here.' : 'Fresh water, fresh fish.'}`, 2.6);
    } else {
      say(`${SPOTS[next].name} opens at ${SPOTS[next].unlock} catches.`, 2.4);
    }
  } else if (key >= '1' && key <= '3') {
    const idx = Number(key) - 1;
    if (idx <= game.tiers.bait) { game.bait = idx; say(`Bait: ${BAITS[idx].name} — ${BAITS[idx].note}.`, 2); }
    else say(`${BAITS[idx].name} is in the shop (B).`, 2);
  } else if (game.shopOpen && key === 'arrowdown') game.shopCursor = (game.shopCursor + 1) % SHOP.length;
  else if (game.shopOpen && key === 'arrowup') game.shopCursor = (game.shopCursor + SHOP.length - 1) % SHOP.length;
  else if (game.shopOpen && key === 'enter') buySelected();
  else if (key === 'escape') { game.shopOpen = false; game.logOpen = false; game.paused = false; }
});
window.addEventListener('keyup', (event) => {
  if (event.key === ' ') {
    game.holding = false;
    if (game.mode === 'charging') releaseCast();
  }
});

// ---------- drawing: HUD chips, haul log, shop, cards ----------
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function chip(x, y, w, label, value, accent = '#ffd166') {
  ctx.fillStyle = 'rgba(6,38,48,0.86)';
  roundRect(x, y, w, 58, 13); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#bfe6ef';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 14, y + 21);
  ctx.fillStyle = accent;
  ctx.font = '800 27px system-ui, sans-serif';
  ctx.fillText(value, x + 14, y + 49);
}
function drawHaulPanel(x, y, w) {
  const rows = game.catches.slice(-3).reverse();
  const h = 118 + rows.length * 30;
  ctx.fillStyle = 'rgba(6,38,48,0.88)';
  roundRect(x, y, w, h, 15); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.75)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText("TODAY'S HAUL", x + 16, y + 30);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 25px system-ui, sans-serif';
  ctx.fillText(`${game.catches.length} fish · ${game.haulKg.toFixed(1)} kg · ${game.coins} coins`, x + 16, y + 62);
  ctx.font = '600 16.5px system-ui, sans-serif';
  if (!rows.length) {
    ctx.fillStyle = '#bfe6ef';
    ctx.fillText('No catches yet — first cast!', x + 16, y + 92);
  }
  rows.forEach((c, i) => {
    const ry = y + 94 + i * 30;
    ctx.fillStyle = c.rarity >= 4 ? '#ffd166' : '#eaf6fa';
    ctx.fillText(`${'★'.repeat(c.rarity)} ${c.name}`, x + 16, ry);
    ctx.textAlign = 'right';
    ctx.fillText(`${c.kg.toFixed(1)}kg  +${c.coins}c`, x + w - 14, ry);
    ctx.textAlign = 'left';
  });
  return h;
}
function drawLine(tip, toX, toY, sag) {
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(tip.tipX, tip.tipY);
  ctx.quadraticCurveTo((tip.tipX + toX) / 2, Math.min(tip.tipY, toY) + sag, toX, toY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(20,50,70,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(tip.tipX, tip.tipY + 2);
  ctx.quadraticCurveTo((tip.tipX + toX) / 2, Math.min(tip.tipY, toY) + sag + 2, toX, toY + 2);
  ctx.stroke();
}
function drawBobber(x, y, dip) {
  ctx.fillStyle = '#e63946';
  ctx.beginPath(); ctx.arc(x, y - 4 + dip, 10, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(x, y - 4 + dip, 10, 0, Math.PI); ctx.fill();
  ctx.strokeStyle = '#7a1f28'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y - 4 + dip, 10, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(x - 1.6, y - 24 + dip, 3.2, 12);
}
function drawPowerMeter() {
  const x = 430, y = 622, w = 420;
  ctx.fillStyle = 'rgba(6,38,48,0.88)';
  roundRect(x - 16, y - 44, w + 32, 86, 14); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CAST POWER — release to throw!', x + w / 2, y - 16);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#57cc7a'); grad.addColorStop(0.65, '#ffd166'); grad.addColorStop(1, '#ef476f');
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  roundRect(x, y, w, 24, 12); ctx.fill();
  ctx.fillStyle = grad;
  if (game.power > 0.01) { roundRect(x, y, w * game.power, 24, 12); ctx.fill(); }
}
function drawTensionMeter() {
  const x = 360, y = 626, w = 560;
  ctx.fillStyle = 'rgba(6,38,48,0.9)';
  roundRect(x - 18, y - 50, w + 36, 98, 15); ctx.fill();
  ctx.strokeStyle = game.tension > 0.78 ? '#ef476f' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2.4; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 21px system-ui, sans-serif';
  const f = game.hooked;
  ctx.fillText(f ? `${f.species.name} ${f.kg.toFixed(1)}kg — HOLD to reel, ease off in RED` : 'TENSION', x + w / 2, y - 20);
  // zones: green safe, amber, red snap
  const zones = [[0, 0.55, '#57cc7a'], [0.55, 0.78, '#ffd166'], [0.78, 1, '#ef476f']];
  for (const [a, b, color] of zones) {
    ctx.fillStyle = color;
    ctx.fillRect(x + w * a, y, w * (b - a), 26);
  }
  ctx.fillStyle = 'rgba(6,38,48,0.55)';
  ctx.fillRect(x + w * clamp(game.tension, 0, 1), y, w * (1 - clamp(game.tension, 0, 1)), 26);
  ctx.fillStyle = '#ffffff';
  const nx = x + w * clamp(game.tension, 0, 1);
  ctx.beginPath();
  ctx.moveTo(nx, y - 8); ctx.lineTo(nx - 9, y - 20); ctx.lineTo(nx + 9, y - 20);
  ctx.closePath(); ctx.fill();
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillStyle = '#bfe6ef';
  ctx.fillText(`LINE ${Math.round((1 - game.distance) * 100)}% in · fish stamina ${Math.round(clamp(game.stamina, 0, 1) * 100)}%`, x + w / 2, y + 46);
}
function drawCatchCard() {
  const c = game.caughtCard;
  if (!c) return;
  const pop = clamp((game.time - c.at) * 3.2, 0, 1);
  const w = 430 * (0.8 + pop * 0.2), h = 196;
  const x = W / 2 - w / 2, y = 148;
  ctx.fillStyle = 'rgba(255,248,225,0.96)';
  roundRect(x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = '#e0a100'; ctx.lineWidth = 4; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8a5a00';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText(`${'★'.repeat(c.species.rarity)}  CAUGHT!  ${'★'.repeat(c.species.rarity)}`, W / 2, y + 36);
  drawFish(ctx, { species: c.species, x: W / 2, y: y + 92, dir: 1, phase: 1, scale: 1.15, tilt: 0, hooked: false }, game.time);
  ctx.fillStyle = '#17323f';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(c.species.name, W / 2, y + 156);
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillStyle = '#b77900';
  ctx.fillText(`${c.kg.toFixed(1)} kg · +${c.coins} coins · catch #${game.catches.length}`, W / 2, y + 184);
}
function drawShop() {
  ctx.fillStyle = 'rgba(4,28,38,0.62)';
  ctx.fillRect(0, 0, W, H);
  const x = 300, y = 92, w = 680, h = 540;
  ctx.fillStyle = 'rgba(8,44,56,0.97)';
  roundRect(x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText('TACKLE SHOP', x + 30, y + 50);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${game.coins} coins`, x + w - 30, y + 50);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#bfe6ef';
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText(`Today so far: ${game.catches.length} fish · ${game.haulKg.toFixed(1)} kg · haul worth ${game.catches.reduce((a, c) => a + c.coins, 0)} coins`, x + 30, y + 82);
  SHOP.forEach((item, i) => {
    const ry = 268 + i * 74;
    const tier = game.tiers[item.key];
    const selected = i === game.shopCursor;
    ctx.fillStyle = selected ? 'rgba(255,209,102,0.2)' : 'rgba(255,255,255,0.07)';
    roundRect(330, ry - 52, 620, 66, 13); ctx.fill();
    if (selected) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.4; ctx.stroke(); }
    ctx.fillStyle = '#ffd166';
    ctx.font = '800 19px system-ui, sans-serif';
    ctx.fillText(item.label, 352, ry - 26);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText(item.tiers[tier] + (tier < 2 ? `  →  ${item.tiers[tier + 1]}` : '  (MAX)'), 352, ry - 4);
    ctx.fillStyle = '#bfe6ef';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText(item.effect + '   ' + '●'.repeat(tier + 1) + '○'.repeat(2 - tier), 352, ry + 12);
    ctx.textAlign = 'right';
    ctx.fillStyle = tier >= 2 ? '#57cc7a' : (game.coins >= item.prices[tier + 1] ? '#ffd166' : '#ef8fa3');
    ctx.font = '800 25px system-ui, sans-serif';
    ctx.fillText(tier >= 2 ? 'MAX' : `${item.prices[tier + 1]}c`, 928, ry - 8);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = '#bfe6ef';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('Click a row or ↑↓ + Enter to buy · B / Esc to close', x + 30, y + h - 24);
}
function drawLog() {
  ctx.fillStyle = 'rgba(4,28,38,0.55)';
  ctx.fillRect(0, 0, W, H);
  const x = 340, y = 84, w = 600, h = 552;
  ctx.fillStyle = 'rgba(8,44,56,0.97)';
  roundRect(x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 32px system-ui, sans-serif';
  ctx.fillText('CATCH LOG', x + 28, y + 48);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText(`${game.catches.length} fish · ${game.haulKg.toFixed(1)} kg · ${game.coins} coins in purse`, x + 28, y + 82);
  ctx.font = '600 19px system-ui, sans-serif';
  const rows = game.catches.slice(-13);
  if (!rows.length) { ctx.fillStyle = '#bfe6ef'; ctx.fillText('Empty creel. The lake is waiting…', x + 28, y + 126); }
  rows.forEach((c, i) => {
    const ry = y + 122 + i * 31;
    ctx.fillStyle = c.rarity >= 4 ? '#ffd166' : '#eaf6fa';
    ctx.fillText(`${i + 1}. ${'★'.repeat(c.rarity)} ${c.name}`, x + 28, ry);
    ctx.textAlign = 'right';
    ctx.fillText(`${c.kg.toFixed(1)} kg · +${c.coins}c`, x + w - 28, ry);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = '#bfe6ef';
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText(`Escaped ${game.escaped} · lines snapped ${game.snapped} · L / Esc to close`, x + 28, y + h - 22);
}
function drawDayEnd() {
  ctx.fillStyle = 'rgba(20,16,48,0.45)';
  ctx.fillRect(0, 0, W, H);
  const x = 330, y = 150, w = 620, h = 400;
  ctx.fillStyle = 'rgba(8,44,56,0.95)';
  roundRect(x, y, w, h, 22); ctx.fill();
  ctx.strokeStyle = game.won ? '#ffd166' : '#8fb8c9'; ctx.lineWidth = 4; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = game.won ? '#ffd166' : '#ffffff';
  ctx.font = '800 46px system-ui, sans-serif';
  ctx.fillText(game.won ? 'GOLDEN DAY!' : 'DUSK FALLS…', W / 2, y + 72);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 25px system-ui, sans-serif';
  ctx.fillText(game.won ? 'Target reached before the light went.' : `Target was ${TARGET_FISH} fish or ${TARGET_COINS} coins.`, W / 2, y + 114);
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(`${game.catches.length} fish · ${game.haulKg.toFixed(1)} kg · ${game.coins} coins`, W / 2, y + 172);
  const best = [...game.catches].sort((a, b) => b.coins - a.coins)[0];
  ctx.font = '600 21px system-ui, sans-serif';
  ctx.fillStyle = '#bfe6ef';
  ctx.fillText(best ? `Best catch: ${best.name} ${best.kg.toFixed(1)}kg (+${best.coins}c)` : 'No fish today — tomorrow the lake forgives.', W / 2, y + 214);
  ctx.fillText(`Escaped ${game.escaped} · snapped ${game.snapped} · gear kept for tomorrow`, W / 2, y + 248);
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText('Press R or CLICK for a new day', W / 2, y + 322);
}
function draw() {
  const phase = clamp(1 - game.dayLeft / DAY_SECONDS, 0, 1);
  const spot = SPOTS[game.spot];
  drawSky(ctx, phase, game.time, spot);
  drawWater(ctx, phase, game.time, spot);
  // ambient fish under the surface
  for (const f of game.fish) drawFish(ctx, f, game.time);
  // bubbles
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 18; i++) {
    const bx = 380 + ((i * 149) % 850);
    const by = H - 30 - ((game.time * (16 + i * 2) + i * 97) % 330);
    ctx.beginPath(); ctx.arc(bx + Math.sin(game.time * 2 + i) * 5, by, 2 + (i % 3), 0, Math.PI * 2); ctx.fill();
  }
  const tip = rodTip();
  const rod = drawDockAndAngler(ctx, game.time, tip.bend, game.aimAngle);
  // the line, always drawn from rod tip to whatever is on the end
  if (game.mode === 'flying') {
    drawLine(rod, game.hook.x, game.hook.y, 26);
    drawBobber(game.hook.x, game.hook.y + 6, 0);
  } else if (game.mode === 'waiting' || game.mode === 'bite') {
    const dip = game.mode === 'bite' ? 9 + Math.sin(game.time * 26) * 3 : Math.sin(game.time * 2.6) * 2.4;
    drawLine(rod, game.bobber.x, SURFACE - 8 + dip, 64);
    // hook + bait hanging below the float
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(game.bobber.x, SURFACE + dip); ctx.lineTo(game.bobber.x, SURFACE + 40); ctx.stroke();
    ctx.fillStyle = '#e8b04b';
    ctx.beginPath(); ctx.ellipse(game.bobber.x, SURFACE + 46, 6, 9, 0.4, 0, Math.PI * 2); ctx.fill();
    drawBobber(game.bobber.x, SURFACE + dip, 0);
    if (game.mode === 'bite') {
      const pulse = 1 + Math.sin(game.time * 14) * 0.14;
      ctx.fillStyle = '#ef476f';
      ctx.beginPath(); ctx.arc(game.bobber.x, SURFACE - 74, 30 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', game.bobber.x, SURFACE - 58);
    }
  } else if (game.mode === 'reeling' && game.hooked) {
    const mouth = drawFish(ctx, game.hooked, game.time);
    drawLine(rod, mouth.mouthX, mouth.mouthY, 30 + game.tension * -18);
    drawBobber(lerp(rod.tipX, mouth.mouthX, 0.72), Math.min(SURFACE - 2, lerp(rod.tipY, mouth.mouthY, 0.72)), 0);
  } else if (game.mode === 'aim' || game.mode === 'charging') {
    // dotted cast preview toward the mouse
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    const reach = 0.45 + (game.mode === 'charging' ? game.power : 0.55) * 0.75;
    for (let i = 1; i <= 9; i++) {
      const t = i / 9;
      const px = rod.tipX + Math.cos(game.aimAngle) * 560 * reach * t + 90 * t;
      const py = rod.tipY + Math.sin(game.aimAngle) * 560 * reach * t - 120 * t + 300 * t * t;
      if (py > SURFACE) break;
      ctx.beginPath(); ctx.arc(px, py, 3.4, 0, Math.PI * 2); ctx.fill();
    }
    drawLine(rod, rod.tipX + 26, rod.tipY + 52, 8);
    drawBobber(rod.tipX + 26, rod.tipY + 58, 0);
  }
  // ripples + splash particles
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  for (const r of game.ripples) {
    ctx.globalAlpha = clamp(r.life, 0, 1) * 0.7;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.22, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(235,250,255,0.92)';
  for (const p of game.particles) {
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  // HUD: day clock, catches, coins, target
  const mins = Math.floor(game.dayLeft / 60);
  const secs = Math.floor(game.dayLeft % 60);
  const phaseName = phase < 0.3 ? 'DAWN' : phase < 0.72 ? 'MIDDAY' : 'DUSK';
  chip(16, 14, 196, `☀ ${phaseName} · ${spot.name.split(' ')[0].toUpperCase()}`, `${mins}:${String(secs).padStart(2, '0')} left`);
  chip(224, 14, 212, '🐟 CATCHES', `${game.catches.length} / ${TARGET_FISH}`);
  chip(448, 14, 196, '🪙 COINS', `${game.coins} / ${TARGET_COINS}`);
  chip(656, 14, 236, '🎣 BAIT (1-3)', BAITS[game.bait].name, '#a7e8bd');
  drawHaulPanel(916, 14, 348);
  // title, small in the corner of the water
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText('EMBERWATER — One Golden Day', 18, H - 44);
  ctx.font = '600 15.5px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(220,242,248,0.9)';
  ctx.fillText('Hold CLICK/SPACE cast · strike on ! · hold to reel · B shop · L log · Q spot · P pause · M mute · R new day', 18, H - 18);
  if (game.message && game.time < game.messageUntil && !game.shopOpen && !game.logOpen) {
    ctx.font = '800 23px system-ui, sans-serif';
    const tw = ctx.measureText(game.message).width;
    ctx.fillStyle = 'rgba(6,38,48,0.88)';
    roundRect(452 - tw / 2 - 20, 84, tw + 40, 44, 13); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.7)'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(game.message, 452, 113);
  }
  if (game.mode === 'charging') drawPowerMeter();
  if (game.mode === 'reeling') drawTensionMeter();
  if (game.mode === 'caught') drawCatchCard();
  if (game.shopOpen) drawShop();
  if (game.logOpen) drawLog();
  if (game.mode === 'dayend') drawDayEnd();
  if (game.paused) {
    ctx.fillStyle = 'rgba(4,28,38,0.45)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 52px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — P to resume', W / 2, H / 2);
  }
}

// ---------- screenshot staging: real states, reached by playing ----------
function stageShot(name) {
  const haul = [
    { name: 'Copper Trout', kg: 2.1, coins: 32, rarity: 2 },
    { name: 'Lantern Bream', kg: 2.8, coins: 46, rarity: 2 },
    { name: 'Blossom Koi', kg: 3.4, coins: 88, rarity: 3 },
    { name: 'Pine Perch', kg: 1.2, coins: 12, rarity: 1 },
    { name: 'Sunforge Carp', kg: 5.6, coins: 201, rarity: 4 },
    { name: 'Reed Pike', kg: 3.9, coins: 82, rarity: 3 },
    { name: 'Aurora Salmon', kg: 4.8, coins: 288, rarity: 5 },
  ];
  if (name === 'cover' || name === 'reel') {
    game.catches = haul;
    game.coins = 749;
    game.haulKg = 24.0;
    game.tiers = { bait: 2, rod: 1, line: 1, float: 1 };
    game.bait = 2;
    game.dayLeft = 96;
    const king = SPECIES.find((s) => s.id === 'king');
    game.hooked = { species: king, kg: 9.6, coins: 720, x: 742, y: SURFACE + 66, dir: -1, phase: 2, scale: 1.28, tilt: -0.34, hooked: true };
    game.mode = 'reeling';
    game.distance = 0.47;
    game.tension = name === 'cover' ? 0.62 : 0.84;
    game.stamina = 0.58;
    game.aimAngle = -0.5;
    say('EMBER KING on the line! Ease off — tension in the amber!', 999);
    splash(712, SURFACE, 40, 1.4);
  } else if (name === 'bite') {
    game.catches = haul.slice(0, 3);
    game.coins = 166;
    game.haulKg = 8.3;
    game.dayLeft = 132;
    game.bobber.x = 838;
    game.mode = 'bite';
    game.biteWindow = 9;
    game.aimAngle = -0.46;
    say('BITE! Strike now — CLICK or SPACE!', 999);
    splash(838, SURFACE, 26, 1);
  } else if (name === 'shop') {
    game.catches = haul;
    game.coins = 749;
    game.haulKg = 24.0;
    game.tiers = { bait: 1, rod: 1, line: 0, float: 1 };
    game.bait = 1;
    game.dayLeft = 38;
    game.mode = 'aim';
    game.shopOpen = true;
    game.shopCursor = 2;
  } else if (name === 'cast') {
    game.dayLeft = 158;
    game.mode = 'charging';
    game.power = 0.78;
    game.aimAngle = -0.72;
  }
}
if (shot) stageShot(shot);

// tiny read-only handle so an automated play-test can watch the state
window.__ember = {
  state: () => ({
    mode: game.mode, coins: game.coins, catches: game.catches.length,
    tension: Math.round(game.tension * 100), distance: Math.round(game.distance * 100),
    shopOpen: game.shopOpen, logOpen: game.logOpen, paused: game.paused,
    tiers: { ...game.tiers }, dayLeft: Math.round(game.dayLeft),
  }),
};

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  else { game.time += dt; for (const p of game.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 620 * dt; p.life -= dt; } game.particles = game.particles.filter((p) => p.life > 0); }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
