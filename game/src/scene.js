// Scene painting for Emberwater: sky, mountains, dock, water and fish.
// Everything is drawn with canvas paths at 1280x720; no image assets.
export const W = 1280;
export const H = 720;
export const SURFACE = 302;

function lerp(a, b, t) { return a + (b - a) * t; }
function mix(c1, c2, t) {
  const p = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const a = p(c1), b = p(c2);
  return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',')})`;
}
// dayPhase 0 = dawn, 0.5 = noon, 1 = dusk
export function palette(phase) {
  const dawn = phase < 0.5 ? 1 - phase * 2 : 0;
  const dusk = phase > 0.5 ? (phase - 0.5) * 2 : 0;
  const warm = Math.max(dawn, dusk);
  return {
    skyTop: mix('#2e7fc2', '#3b3f7a', warm * 0.85),
    skyMid: mix('#8fd0e8', '#e8836b', warm),
    skyLow: mix('#fdf3c9', '#ffb36b', warm),
    sun: mix('#fff7ae', '#ff8c42', warm),
    far: mix('#7fa8c9', '#5d5a8a', warm * 0.8),
    near: mix('#3d6e8f', '#37355e', warm * 0.8),
    pine: mix('#1e5c46', '#17352f', warm * 0.7),
    warm,
  };
}

export function drawSky(ctx, phase, time, spot) {
  const pal = palette(Math.min(1, Math.max(0, phase + spot.skyShift)));
  const sky = ctx.createLinearGradient(0, 0, 0, SURFACE);
  sky.addColorStop(0, pal.skyTop);
  sky.addColorStop(0.55, pal.skyMid);
  sky.addColorStop(1, pal.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, SURFACE);
  // sun travels an arc across the day
  const sunX = lerp(240, 1060, phase);
  const sunY = SURFACE - 36 - Math.sin(phase * Math.PI) * 185;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
  glow.addColorStop(0, 'rgba(255,214,120,0.85)');
  glow.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
  ctx.fillStyle = pal.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
  // drifting clouds
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 317 + time * (4 + i)) % (W + 260)) - 130;
    const cy = 44 + (i % 3) * 38;
    cloud(ctx, cx, cy, 0.8 + (i % 3) * 0.25);
  }
  // birds
  ctx.strokeStyle = 'rgba(30,45,70,0.75)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 4; i++) {
    const bx = 620 + i * 92 + Math.sin(time * 0.4 + i) * 14;
    const by = 74 + (i % 2) * 26 + Math.cos(time * 0.9 + i * 2) * 4;
    const flap = Math.sin(time * 6 + i * 1.7) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 13, by + flap);
    ctx.quadraticCurveTo(bx - 4, by - 5, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 5, bx + 13, by + flap);
    ctx.stroke();
  }
  mountain(ctx, pal.far, 196, [0, 150, 300, 470, 640, 830, 1010, 1170, 1280], [96, 30, 120, 18, 108, 42, 128, 54, 110]);
  mountain(ctx, pal.near, 252, [-40, 170, 380, 590, 790, 990, 1190, 1340], [150, 74, 164, 88, 172, 96, 158, 120]);
  // pine shore line
  ctx.fillStyle = pal.pine;
  ctx.beginPath();
  ctx.moveTo(0, SURFACE);
  for (let x = 0; x <= W; x += 32) ctx.lineTo(x, SURFACE - 14 - ((x * 37) % 23));
  ctx.lineTo(W, SURFACE);
  ctx.closePath(); ctx.fill();
  for (let i = 0; i < 26; i++) {
    const x = 18 + i * 50 + ((i * 53) % 19);
    if (x < 330) continue; // keep the dock clearing open
    pine(ctx, x, SURFACE - 6, 44 + ((i * 29) % 34), pal.pine);
  }
  pine(ctx, 36, SURFACE - 4, 92, pal.pine);
  pine(ctx, 96, SURFACE - 4, 66, pal.pine);
  return pal;
}

function cloud(ctx, x, y, s) {
  ctx.beginPath();
  ctx.ellipse(x, y, 58 * s, 17 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 34 * s, y + 5 * s, 36 * s, 13 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 38 * s, y + 4 * s, 40 * s, 14 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 2 * s, y - 12 * s, 34 * s, 15 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

function mountain(ctx, color, base, xs, tops) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(xs[0], base);
  for (let i = 0; i < xs.length; i++) ctx.lineTo(xs[i], tops[i]);
  ctx.lineTo(xs[xs.length - 1], base);
  ctx.closePath(); ctx.fill();
  // snow caps on the tallest peaks
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 1; i < xs.length - 1; i++) {
    if (tops[i] > 70) continue;
    ctx.beginPath();
    ctx.moveTo(xs[i] - 26, tops[i] + 30);
    ctx.lineTo(xs[i], tops[i]);
    ctx.lineTo(xs[i] + 26, tops[i] + 30);
    ctx.lineTo(xs[i] + 9, tops[i] + 20);
    ctx.lineTo(xs[i] - 2, tops[i] + 30);
    ctx.lineTo(xs[i] - 12, tops[i] + 19);
    ctx.closePath(); ctx.fill();
  }
}

function pine(ctx, x, baseY, h, color) {
  ctx.fillStyle = '#5a3d26';
  ctx.fillRect(x - 3, baseY - h * 0.16, 6, h * 0.16);
  ctx.fillStyle = color;
  for (let i = 0; i < 3; i++) {
    const wHalf = h * (0.34 - i * 0.085);
    const yTop = baseY - h * (0.42 + i * 0.27);
    const yBot = baseY - h * (0.1 + i * 0.27);
    ctx.beginPath();
    ctx.moveTo(x - wHalf, yBot);
    ctx.lineTo(x, yTop);
    ctx.lineTo(x + wHalf, yBot);
    ctx.closePath(); ctx.fill();
  }
}

export function drawWater(ctx, phase, time, spot) {
  const pal = palette(phase);
  const grad = ctx.createLinearGradient(0, SURFACE, 0, H);
  grad.addColorStop(0, mix(spot.tint, '#e8836b', pal.warm * 0.22));
  grad.addColorStop(0.35, spot.tint);
  grad.addColorStop(1, spot.deep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, SURFACE, W, H - SURFACE);
  // sun glitter path
  const sunX = lerp(240, 1060, phase);
  ctx.fillStyle = 'rgba(255,220,140,0.20)';
  for (let i = 0; i < 26; i++) {
    const y = SURFACE + 8 + i * 15;
    const wob = Math.sin(time * 2 + i * 1.9) * (10 + i * 2.2);
    const wdt = 26 + i * 7 + Math.sin(time * 3 + i) * 12;
    ctx.beginPath();
    ctx.ellipse(sunX + wob, y, wdt / 2, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // god rays
  ctx.fillStyle = 'rgba(190,240,255,0.07)';
  for (let i = 0; i < 5; i++) {
    const x = 420 + i * 190 + Math.sin(time * 0.3 + i) * 16;
    ctx.beginPath();
    ctx.moveTo(x, SURFACE);
    ctx.lineTo(x + 54, SURFACE);
    ctx.lineTo(x + 150, H);
    ctx.lineTo(x + 30, H);
    ctx.closePath(); ctx.fill();
  }
  // lake bed: sand, rocks, weeds
  ctx.fillStyle = 'rgba(214,186,130,0.55)';
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 64) ctx.lineTo(x, H - 26 - ((x * 41) % 30));
  ctx.lineTo(W, H);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(70,90,100,0.8)';
  const rocks = [[120, 692, 62, 26], [470, 700, 84, 30], [820, 694, 70, 28], [1130, 702, 96, 32], [640, 708, 52, 20]];
  for (const [x, y, w, h] of rocks) {
    ctx.beginPath(); ctx.ellipse(x, y, w / 2, h / 2, 0, Math.PI, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(46,140,110,0.75)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 22; i++) {
    const x = 60 + i * 58 + ((i * 31) % 23);
    const sway = Math.sin(time * 1.3 + i * 1.4) * 9;
    const hgt = 46 + ((i * 47) % 58);
    ctx.beginPath();
    ctx.moveTo(x, H - 14);
    ctx.quadraticCurveTo(x + sway * 0.4, H - 14 - hgt * 0.6, x + sway, H - 14 - hgt);
    ctx.stroke();
  }
  // surface line + ripples
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 16) {
    const y = SURFACE + Math.sin(x * 0.045 + time * 2.4) * 2.2;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const x = ((i * 173 + time * 14) % (W + 80)) - 40;
    const y = SURFACE + 16 + (i % 4) * 17;
    ctx.beginPath(); ctx.ellipse(x, y, 26 + (i % 3) * 10, 3.4, 0, 0, Math.PI * 2); ctx.stroke();
  }
}

export function drawDockAndAngler(ctx, time, rodBend, aimAngle) {
  // posts into the water
  ctx.fillStyle = '#4e3421';
  for (const x of [52, 168, 284]) ctx.fillRect(x, SURFACE - 6, 17, 150);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (const x of [52, 168, 284]) ctx.fillRect(x, SURFACE + 8, 17, 136);
  // deck planks
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i % 2 ? '#8a5a33' : '#9c683c';
    ctx.fillRect(8 + i * 46, SURFACE - 20, 44, 17);
  }
  ctx.fillStyle = '#6e4525';
  ctx.fillRect(4, SURFACE - 4, 326, 7);
  // bucket + tackle box + lantern
  ctx.fillStyle = '#38618c';
  ctx.beginPath();
  ctx.moveTo(96, SURFACE - 20); ctx.lineTo(102, SURFACE - 58); ctx.lineTo(140, SURFACE - 58); ctx.lineTo(146, SURFACE - 20);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#d9e6f2'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(121, SURFACE - 58, 19, Math.PI, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#b23a2e';
  ctx.fillRect(158, SURFACE - 46, 54, 26);
  ctx.fillStyle = '#7e271e';
  ctx.fillRect(158, SURFACE - 46, 54, 8);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(178, SURFACE - 40, 14, 9);
  const flicker = 0.75 + Math.sin(time * 9) * 0.12;
  ctx.fillStyle = `rgba(255,190,80,${0.35 * flicker})`;
  ctx.beginPath(); ctx.arc(292, SURFACE - 52, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2f2f38';
  ctx.fillRect(282, SURFACE - 72, 20, 34);
  ctx.fillStyle = '#ffca6a';
  ctx.fillRect(286, SURFACE - 66, 12, 20);
  // angler: seated on a crate, side view facing right
  const ax = 238, ay = SURFACE - 20;
  ctx.fillStyle = '#7a4a26';
  ctx.fillRect(ax - 26, ay - 34, 48, 34); // crate
  ctx.strokeStyle = '#5d3819'; ctx.lineWidth = 3;
  ctx.strokeRect(ax - 26, ay - 34, 48, 34);
  // legs
  ctx.strokeStyle = '#33526e'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ax - 2, ay - 40); ctx.lineTo(ax + 30, ay - 34); ctx.lineTo(ax + 34, ay - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(ax - 8, ay - 38); ctx.lineTo(ax + 18, ay - 28); ctx.lineTo(ax + 20, ay - 2); ctx.stroke();
  ctx.fillStyle = '#22252b';
  ctx.fillRect(ax + 26, ay - 8, 20, 8);
  ctx.fillRect(ax + 12, ay - 6, 20, 8);
  // torso jacket
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.moveTo(ax - 20, ay - 38);
  ctx.quadraticCurveTo(ax - 26, ay - 92, ax - 6, ay - 104);
  ctx.quadraticCurveTo(ax + 16, ay - 108, ax + 20, ay - 88);
  ctx.quadraticCurveTo(ax + 22, ay - 58, ax + 12, ay - 38);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c7431f';
  ctx.fillRect(ax - 4, ay - 104, 7, 64);
  // head + hat
  ctx.fillStyle = '#f2c29b';
  ctx.beginPath(); ctx.arc(ax + 4, ay - 122, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#264653';
  ctx.beginPath(); ctx.ellipse(ax + 4, ay - 134, 30, 7, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(ax + 2, ay - 136, 17, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1d2733';
  ctx.beginPath(); ctx.arc(ax + 13, ay - 122, 2.6, 0, Math.PI * 2); ctx.fill();
  // arms reaching to the rod grip
  const gripX = ax + 44, gripY = ay - 78;
  ctx.strokeStyle = '#e4572e'; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(ax + 12, ay - 96); ctx.quadraticCurveTo(ax + 34, ay - 92, gripX, gripY); ctx.stroke();
  ctx.strokeStyle = '#c7431f';
  ctx.beginPath(); ctx.moveTo(ax + 8, ay - 84); ctx.quadraticCurveTo(ax + 28, ay - 76, gripX - 12, gripY + 7); ctx.stroke();
  ctx.fillStyle = '#f2c29b';
  ctx.beginPath(); ctx.arc(gripX, gripY, 6.5, 0, Math.PI * 2); ctx.fill();
  // rod: a bending quadratic from grip to tip
  const tipX = gripX + Math.cos(aimAngle) * 218;
  const tipY = gripY + Math.sin(aimAngle) * 218 + rodBend * 46;
  const midX = gripX + Math.cos(aimAngle) * 118;
  const midY = gripY + Math.sin(aimAngle) * 118 + rodBend * 20;
  ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(gripX - 16, gripY + 9); ctx.quadraticCurveTo(midX, midY, tipX, tipY); ctx.stroke();
  ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(gripX - 16, gripY + 9); ctx.quadraticCurveTo(midX, midY, tipX, tipY); ctx.stroke();
  // reel
  ctx.fillStyle = '#c0c8d0';
  ctx.beginPath(); ctx.arc(gripX - 4, gripY + 13, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5a6672';
  ctx.beginPath(); ctx.arc(gripX - 4, gripY + 13, 4, 0, Math.PI * 2); ctx.fill();
  return { gripX, gripY, tipX, tipY };
}

export function drawFish(ctx, fish, time) {
  const s = fish.species;
  const len = s.len * (fish.scale || 1);
  const hgt = len * (s.id === 'catfish' || s.id === 'sturgeon' ? 0.3 : 0.36);
  const wag = Math.sin(time * (fish.hooked ? 13 : 6) + fish.phase) * 0.16;
  ctx.save();
  ctx.translate(fish.x, fish.y);
  ctx.rotate((fish.tilt || 0) + wag * 0.35);
  ctx.scale(fish.dir, 1);
  if (s.pattern === 'glow' || s.rarity === 5) {
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, len * 0.75);
    glow.addColorStop(0, s.id === 'king' ? 'rgba(255,90,60,0.4)' : 'rgba(140,255,220,0.38)');
    glow.addColorStop(1, 'rgba(140,255,220,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.ellipse(0, 0, len * 0.75, hgt * 1.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  // tail
  ctx.fillStyle = s.fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.42, 0);
  ctx.quadraticCurveTo(-len * 0.66, -hgt * (0.85 + wag), -len * 0.7, -hgt * 0.72);
  ctx.quadraticCurveTo(-len * 0.56, 0, -len * 0.7, hgt * 0.72);
  ctx.quadraticCurveTo(-len * 0.66, hgt * (0.85 - wag), -len * 0.42, 0);
  ctx.closePath(); ctx.fill();
  // body
  const bodyGrad = ctx.createLinearGradient(0, -hgt / 2, 0, hgt / 2);
  bodyGrad.addColorStop(0, s.body);
  bodyGrad.addColorStop(0.62, s.body);
  bodyGrad.addColorStop(1, s.belly);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(len * 0.5, 0);
  ctx.quadraticCurveTo(len * 0.3, -hgt * 0.58, -len * 0.08, -hgt * 0.5);
  ctx.quadraticCurveTo(-len * 0.42, -hgt * 0.34, -len * 0.46, 0);
  ctx.quadraticCurveTo(-len * 0.42, hgt * 0.34, -len * 0.08, hgt * 0.5);
  ctx.quadraticCurveTo(len * 0.3, hgt * 0.58, len * 0.5, 0);
  ctx.closePath(); ctx.fill();
  // pattern, clipped to the body
  ctx.save();
  ctx.clip();
  if (s.pattern === 'stripe') {
    ctx.fillStyle = s.fin;
    ctx.fillRect(-len * 0.46, -hgt * 0.1, len * 0.96, hgt * 0.2);
  } else if (s.pattern === 'bars') {
    ctx.fillStyle = 'rgba(40,80,40,0.55)';
    for (let i = 0; i < 5; i++) ctx.fillRect(-len * 0.34 + i * len * 0.16, -hgt * 0.55, len * 0.07, hgt * 1.1);
  } else if (s.pattern === 'spots' || s.pattern === 'glow') {
    ctx.fillStyle = s.pattern === 'glow' ? 'rgba(255,255,255,0.85)' : 'rgba(60,40,25,0.5)';
    for (let i = 0; i < 16; i++) {
      const px = -len * 0.4 + ((i * 37 + fish.phase * 20) % (len * 0.8));
      const py = -hgt * 0.36 + ((i * 23) % Math.max(4, hgt * 0.7));
      ctx.beginPath(); ctx.arc(px, py, 2.6 + (i % 3), 0, Math.PI * 2); ctx.fill();
    }
  } else if (s.pattern === 'blotches') {
    ctx.fillStyle = '#e07a5f';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(-len * 0.3 + i * len * 0.14, (i % 2 ? -1 : 1) * hgt * 0.16, len * 0.09, hgt * 0.24, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (s.pattern === 'scales' || s.pattern === 'plates') {
    ctx.strokeStyle = s.pattern === 'plates' ? 'rgba(40,48,56,0.65)' : 'rgba(160,90,20,0.5)';
    ctx.lineWidth = 2;
    for (let r = 0; r < 3; r++) {
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        ctx.arc(-len * 0.34 + i * len * 0.12, -hgt * 0.28 + r * hgt * 0.28, len * 0.055, 0.2, Math.PI - 0.2);
        ctx.stroke();
      }
    }
  } else if (s.pattern === 'crown') {
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(-len * 0.46, -hgt * 0.07, len * 0.96, hgt * 0.14);
  }
  ctx.restore();
  // dorsal + pectoral fins
  ctx.fillStyle = s.fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.16, -hgt * 0.46);
  ctx.quadraticCurveTo(len * 0.02, -hgt * 0.92, len * 0.2, -hgt * 0.44);
  ctx.quadraticCurveTo(0, -hgt * 0.34, -len * 0.16, -hgt * 0.46);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(len * 0.16, hgt * 0.18);
  ctx.quadraticCurveTo(len * 0.02, hgt * 0.62, -len * 0.12, hgt * 0.5);
  ctx.quadraticCurveTo(len * 0.02, hgt * 0.3, len * 0.16, hgt * 0.18);
  ctx.closePath(); ctx.fill();
  if (s.pattern === 'crown') {
    ctx.fillStyle = '#ffd166';
    const cx = len * 0.3, cy = -hgt * 0.52;
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy); ctx.lineTo(cx - 16, cy - 16); ctx.lineTo(cx - 6, cy - 6);
    ctx.lineTo(cx, cy - 20); ctx.lineTo(cx + 7, cy - 6); ctx.lineTo(cx + 16, cy - 16);
    ctx.lineTo(cx + 16, cy);
    ctx.closePath(); ctx.fill();
  }
  if (s.pattern === 'whiskers') {
    ctx.strokeStyle = 'rgba(240,240,255,0.9)';
    ctx.lineWidth = 2.4;
    for (const dy of [-4, 5]) {
      ctx.beginPath();
      ctx.moveTo(len * 0.46, dy);
      ctx.quadraticCurveTo(len * 0.62, dy + 8, len * 0.7, dy + 20);
      ctx.stroke();
    }
  }
  // gill + eye + mouth
  ctx.strokeStyle = 'rgba(30,40,50,0.45)';
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(len * 0.26, 0, hgt * 0.34, -1.1, 1.1); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(len * 0.34, -hgt * 0.14, Math.max(4, len * 0.034), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#14202b';
  ctx.beginPath(); ctx.arc(len * 0.355, -hgt * 0.14, Math.max(2.4, len * 0.024), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(30,40,50,0.7)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  if (fish.hooked) ctx.arc(len * 0.47, hgt * 0.06, len * 0.045, 0, Math.PI * 2);
  else { ctx.moveTo(len * 0.5, hgt * 0.05); ctx.quadraticCurveTo(len * 0.43, hgt * 0.12, len * 0.4, hgt * 0.05); }
  ctx.stroke();
  ctx.restore();
  return { mouthX: fish.x + fish.dir * len * 0.5, mouthY: fish.y + hgt * 0.05 };
}
