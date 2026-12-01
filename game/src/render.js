// All canvas drawing: the world, the creatures, the firelight, the HUD and the
// sidebar. Nothing here changes game state; it only reads it.

import { WORLD, VIEW, SIDEBAR, LOGICAL, COLORS, PLAYER, WOLF, COST, BUILD_SITES } from './config.js';
import { darknessAt, phaseName } from './world.js';
import { clamp, lerp } from './random.js';

let lightCanvas = null;

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixHex(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  return `rgb(${Math.round(lerp(ca[0], cb[0], t))},${Math.round(lerp(ca[1], cb[1], t))},${Math.round(lerp(ca[2], cb[2], t))})`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function cameraFor(state) {
  const p = state.player;
  const x = clamp(p.x - VIEW.width / 2, 0, WORLD.width - VIEW.width);
  const y = clamp(p.y - VIEW.height / 2, 0, WORLD.height - VIEW.height);
  return { x, y };
}

export function render(state, ctx, nowMs) {
  const now = nowMs / 1000;
  const cam = cameraFor(state);
  const dark = darknessAt(state.cycleT);

  // ---- world ----
  ctx.save();
  ctx.fillStyle = mixHex(COLORS.grassDay, COLORS.grassNight, dark);
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.translate(-cam.x, -cam.y);
  drawGround(ctx, state, dark);
  drawSites(ctx, state, now);
  drawStructures(ctx, state, now);
  drawResources(ctx, state, now);
  drawMeat(ctx, state);
  drawWolves(ctx, state, now);
  drawPlayer(ctx, state, now);
  drawParticles(ctx, state);
  drawFloaters(ctx, state);
  ctx.restore();

  // ---- night lighting: darkness with holes cut around the fire and the player ----
  drawLighting(ctx, state, cam, dark);

  // ---- HUD over the world ----
  drawBars(ctx, state);
  drawDayDial(ctx, state);
  drawSunMoon(ctx, state, dark);
  drawToasts(ctx, state);

  // ---- sidebar ----
  drawSidebar(ctx, state);

  // ---- overlays ----
  if (state.mode === 'title') drawTitle(ctx, state);
  if (state.mode === 'over') drawGameOver(ctx, state);
  if (state.paused && state.mode === 'playing') drawPaused(ctx);
}

function drawGround(ctx, state, dark) {
  const clearingFill = mixHex(COLORS.clearing, COLORS.clearingNight, dark);
  ctx.fillStyle = clearingFill;
  for (const c of state.world.clearings) {
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = mixHex('#6aa84f', '#33482f', dark);
  ctx.lineWidth = 2;
  for (const t of state.world.tufts) {
    ctx.beginPath();
    ctx.moveTo(t.x, t.y);
    ctx.lineTo(t.x + t.lean, t.y - t.tall);
    ctx.moveTo(t.x + 3, t.y);
    ctx.lineTo(t.x + 3 + t.lean, t.y - t.tall * 0.8);
    ctx.stroke();
  }
  for (const f of state.world.flowers) {
    ctx.fillStyle = f.petal;
    ctx.fillRect(f.x - 2, f.y - 2, 4, 4);
  }
}

function drawSites(ctx, state, now) {
  const pulse = 0.5 + 0.2 * Math.sin(now * 3);
  ctx.save();
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 2;
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  if (!state.structures.campfire) {
    const s = BUILD_SITES.campfire;
    ctx.strokeStyle = `rgba(255, 220, 140, ${pulse})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 46, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 240, 200, 0.9)';
    ctx.fillText('campfire site — B to build', s.x, s.y - 56);
  }
  if (!state.structures.shelter) {
    const s = BUILD_SITES.shelter;
    ctx.strokeStyle = `rgba(255, 220, 140, ${pulse})`;
    ctx.beginPath();
    ctx.moveTo(s.x - 52, s.y + 34);
    ctx.lineTo(s.x, s.y - 40);
    ctx.lineTo(s.x + 52, s.y + 34);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 240, 200, 0.9)';
    ctx.fillText('shelter frame — B to build', s.x, s.y - 52);
  }
  ctx.restore();
}

function drawStructures(ctx, state, now) {
  if (state.structures.campfire) {
    const s = BUILD_SITES.campfire;
    const glow = ctx.createRadialGradient(s.x, s.y, 8, s.x, s.y, 150);
    glow.addColorStop(0, 'rgba(255, 170, 60, 0.5)');
    glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 150, 0, Math.PI * 2);
    ctx.fill();
    // Stone ring.
    ctx.fillStyle = '#8b8f96';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(s.x + Math.cos(a) * 24, s.y + Math.sin(a) * 24, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Logs.
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s.x - 12, s.y + 6);
    ctx.lineTo(s.x + 12, s.y - 4);
    ctx.moveTo(s.x + 12, s.y + 6);
    ctx.lineTo(s.x - 12, s.y - 4);
    ctx.stroke();
    // Flame, flickering.
    const f = 1 + 0.16 * Math.sin(now * 9) + 0.08 * Math.sin(now * 23);
    ctx.fillStyle = '#ff7b2f';
    ctx.beginPath();
    ctx.moveTo(s.x - 11, s.y + 4);
    ctx.quadraticCurveTo(s.x - 8, s.y - 26 * f, s.x, s.y - 30 * f);
    ctx.quadraticCurveTo(s.x + 8, s.y - 26 * f, s.x + 11, s.y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(s.x - 6, s.y + 4);
    ctx.quadraticCurveTo(s.x - 4, s.y - 14 * f, s.x, s.y - 17 * f);
    ctx.quadraticCurveTo(s.x + 4, s.y - 14 * f, s.x + 6, s.y + 4);
    ctx.closePath();
    ctx.fill();
  }
  if (state.structures.shelter) {
    const s = BUILD_SITES.shelter;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 34, 62, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath();
    ctx.moveTo(s.x - 56, s.y + 32);
    ctx.lineTo(s.x, s.y - 46);
    ctx.lineTo(s.x + 56, s.y + 32);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6b4423';
    ctx.beginPath();
    ctx.moveTo(s.x - 40, s.y + 32);
    ctx.lineTo(s.x, s.y - 46);
    ctx.lineTo(s.x + 40, s.y + 32);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1c2733';
    ctx.beginPath();
    ctx.moveTo(s.x - 20, s.y + 32);
    ctx.lineTo(s.x, s.y - 8);
    ctx.lineTo(s.x + 20, s.y + 32);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4a6fa5';
    roundRect(ctx, s.x - 26, s.y + 22, 52, 10, 5);
    ctx.fill();
  }
}

function drawResources(ctx, state, now) {
  for (const tree of state.world.trees) {
    const sway = Math.sin(now * 0.8 + tree.sway) * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.ellipse(tree.x, tree.y + 16, 22 * tree.size, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    if (tree.hits <= 0) {
      ctx.fillStyle = '#7a5230';
      ctx.fillRect(tree.x - 7, tree.y - 4, 14, 10);
      ctx.fillStyle = '#5da244';
      ctx.beginPath();
      ctx.arc(tree.x, tree.y - 6, 4, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(tree.x - 4, tree.y - 6, 8, 24);
    ctx.fillStyle = '#3f7d33';
    ctx.beginPath();
    ctx.arc(tree.x + sway, tree.y - 18, 20 * tree.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4c9a3f';
    ctx.beginPath();
    ctx.arc(tree.x - 10 + sway, tree.y - 8, 13 * tree.size, 0, Math.PI * 2);
    ctx.arc(tree.x + 11 + sway, tree.y - 10, 12 * tree.size, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const rock of state.world.rocks) {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.ellipse(rock.x, rock.y + 10, 20 * rock.size, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    if (rock.hits <= 0) {
      ctx.fillStyle = '#7d838c';
      ctx.beginPath();
      ctx.arc(rock.x, rock.y + 4, 7, 0, Math.PI * 2);
      ctx.arc(rock.x + 10, rock.y + 6, 5, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.rot);
    ctx.fillStyle = '#9aa3ad';
    ctx.beginPath();
    ctx.moveTo(-16 * rock.size, 10);
    ctx.lineTo(-8 * rock.size, -14 * rock.size);
    ctx.lineTo(10 * rock.size, -10 * rock.size);
    ctx.lineTo(17 * rock.size, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c3cad2';
    ctx.beginPath();
    ctx.moveTo(-8 * rock.size, -14 * rock.size);
    ctx.lineTo(10 * rock.size, -10 * rock.size);
    ctx.lineTo(2 * rock.size, -2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  for (const bush of state.world.bushes) {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.ellipse(bush.x, bush.y + 10, 20 * bush.size, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c5c26';
    ctx.beginPath();
    ctx.arc(bush.x, bush.y, 16 * bush.size, 0, Math.PI * 2);
    ctx.arc(bush.x - 12, bush.y + 4, 10 * bush.size, 0, Math.PI * 2);
    ctx.arc(bush.x + 12, bush.y + 4, 10 * bush.size, 0, Math.PI * 2);
    ctx.fill();
    if (bush.hits > 0) {
      ctx.fillStyle = '#e5484d';
      const spots = [[-8, -4], [6, -8], [0, 4], [11, 3], [-3, -10]];
      for (let i = 0; i < bush.hits * 2 + 1 && i < spots.length; i++) {
        ctx.beginPath();
        ctx.arc(bush.x + spots[i][0], bush.y + spots[i][1], 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawMeat(ctx, state) {
  for (const drop of state.world.meatDrops) {
    const bob = Math.sin(drop.t * 4) * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(drop.x, drop.y + 8, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c96f4a';
    ctx.beginPath();
    ctx.arc(drop.x, drop.y + bob, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2ead8';
    ctx.beginPath();
    ctx.arc(drop.x + 8, drop.y - 4 + bob, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWolves(ctx, state, now) {
  for (const wolf of state.wolves) {
    const bob = Math.sin(wolf.wobble) * 1.5;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(wolf.x, wolf.y + 12, 20, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    const dir = wolf.state === 'flee' ? 1 : -1;
    ctx.fillStyle = '#7d8894';
    ctx.beginPath();
    ctx.ellipse(wolf.x, wolf.y + bob, 22, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head, ears, snout.
    ctx.beginPath();
    ctx.arc(wolf.x + 20 * dir, wolf.y - 4 + bob, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(wolf.x + 14 * dir, wolf.y - 12 + bob);
    ctx.lineTo(wolf.x + 18 * dir, wolf.y - 20 + bob);
    ctx.lineTo(wolf.x + 22 * dir, wolf.y - 11 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5c6672';
    ctx.beginPath();
    ctx.ellipse(wolf.x + 28 * dir, wolf.y - 2 + bob, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tail.
    ctx.strokeStyle = '#7d8894';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(wolf.x - 20 * dir, wolf.y + bob);
    ctx.quadraticCurveTo(wolf.x - 30 * dir, wolf.y - 6 + bob + Math.sin(now * 5 + wolf.wobble) * 3, wolf.x - 28 * dir, wolf.y - 12 + bob);
    ctx.stroke();
    // Eye.
    ctx.fillStyle = wolf.state === 'flee' ? '#ffd23f' : '#ff5b4d';
    ctx.beginPath();
    ctx.arc(wolf.x + 22 * dir, wolf.y - 6 + bob, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, state, now) {
  const p = state.player;
  const bob = p.moving ? Math.sin(p.stepT * 10) * 2 : Math.sin(now * 2) * 1;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 14, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: green tunic.
  ctx.fillStyle = p.hurtFlash > 0 ? '#e5484d' : '#4a7c43';
  roundRect(ctx, p.x - 9, p.y - 4 + bob * 0.4, 18, 16, 6);
  ctx.fill();
  // Head and hair.
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 12 + bob * 0.4, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a3d24';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 14 + bob * 0.4, 9, Math.PI, Math.PI * 2);
  ctx.fill();
  // Facing: a little nose in the facing direction.
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(p.facing) * 8, p.y - 12 + Math.sin(p.facing) * 5 + bob * 0.4, 2.5, 0, Math.PI * 2);
  ctx.fill();
  // Swing: a wooden club sweeping in front.
  if (p.swingT > 0) {
    const prog = 1 - p.swingT / 0.3;
    const ang = p.facing - 1.1 + prog * 2.2;
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + bob * 0.4);
    ctx.lineTo(p.x + Math.cos(ang) * 30, p.y + Math.sin(ang) * 30 + bob * 0.4);
    ctx.stroke();
  }
}

function drawParticles(ctx, state) {
  for (const pt of state.particles) {
    const k = pt.t / pt.life;
    const alpha = 1 - k;
    for (let i = 0; i < pt.n; i++) {
      const a = (i / pt.n) * Math.PI * 2 + pt.t * 2;
      const r = 6 + k * 26;
      const x = pt.x + Math.cos(a) * r;
      const y = pt.y + Math.sin(a) * r - k * 14;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.kind === 'tree' ? '#7fb069' : pt.kind === 'rock' ? '#b9c0c8' : pt.kind === 'bush' ? '#e5484d' : pt.kind === 'hit' ? '#ffd23f' : '#ff9d3c';
      ctx.beginPath();
      ctx.arc(x, y, pt.kind === 'hit' ? 2.5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, state) {
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    const k = f.t / f.life;
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(f.text, f.x, f.y - k * 26);
  }
  ctx.globalAlpha = 1;
}

function drawLighting(ctx, state, cam, dark) {
  if (dark <= 0.01) return;
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = VIEW.width;
    lightCanvas.height = VIEW.height;
  }
  const lc = lightCanvas.getContext('2d');
  lc.clearRect(0, 0, VIEW.width, VIEW.height);
  lc.globalCompositeOperation = 'source-over';
  lc.fillStyle = `rgba(8,12,30,${dark})`;
  lc.fillRect(0, 0, VIEW.width, VIEW.height);
  lc.globalCompositeOperation = 'destination-out';
  const hole = (wx, wy, radius, strength) => {
    const sx = wx - cam.x;
    const sy = wy - cam.y;
    const g = lc.createRadialGradient(sx, sy, 8, sx, sy, radius);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lc.fillStyle = g;
    lc.beginPath();
    lc.arc(sx, sy, radius, 0, Math.PI * 2);
    lc.fill();
  };
  if (state.structures.campfire) hole(BUILD_SITES.campfire.x, BUILD_SITES.campfire.y, 230, 0.95);
  hole(state.player.x, state.player.y, 110, 0.55);
  ctx.drawImage(lightCanvas, 0, 0);
}

function drawBars(ctx, state) {
  const p = state.player;
  ctx.textAlign = 'left';
  ctx.font = 'bold 13px system-ui, sans-serif';
  const bar = (y, label, value, color) => {
    ctx.fillStyle = COLORS.text;
    ctx.fillText(label, 14, y + 13);
    ctx.fillStyle = COLORS.barBack;
    roundRect(ctx, 76, y, 172, 15, 4);
    ctx.fill();
    ctx.fillStyle = color;
    const w = Math.max(0, (value / 100) * 168);
    if (w > 0) {
      roundRect(ctx, 78, y + 2, w, 11, 3);
      ctx.fill();
    }
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(String(Math.round(value)), 254, y + 13);
  };
  bar(12, 'HP', p.hp, COLORS.hp);
  bar(34, 'HUNGER', p.hunger, COLORS.hunger);
}

function drawDayDial(ctx, state) {
  const cx = VIEW.width / 2;
  const cy = 30;
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`DAY ${state.day} · ${phaseName(state.cycleT)}`, cx, 16);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy + 8, 22, Math.PI, 0);
  ctx.stroke();
  const frac = ((state.cycleT % 120) + 120) % 120 / 120;
  const a = Math.PI + frac * Math.PI;
  const dx = cx + Math.cos(a) * 22;
  const dy = cy + 8 + Math.sin(a) * 22;
  const night = phaseName(state.cycleT) === 'NIGHT';
  ctx.fillStyle = night ? '#dfe6f2' : '#ffd23f';
  ctx.beginPath();
  ctx.arc(dx, dy, 6, 0, Math.PI * 2);
  ctx.fill();
}

function drawSunMoon(ctx, state, dark) {
  const x = VIEW.width - 78;
  const y = 66;
  const night = phaseName(state.cycleT) === 'NIGHT';
  ctx.save();
  if (night) {
    ctx.fillStyle = '#dfe6f2';
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b9c2d4';
    ctx.beginPath();
    ctx.arc(x - 8, y - 6, 5, 0, Math.PI * 2);
    ctx.arc(x + 7, y + 8, 4, 0, Math.PI * 2);
    ctx.arc(x + 9, y - 9, 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 30, y + Math.sin(a) * 30);
      ctx.lineTo(x + Math.cos(a) * 40, y + Math.sin(a) * 40);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawToasts(ctx, state) {
  if (state.toasts.length === 0) return;
  const toast = state.toasts[state.toasts.length - 1];
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const w = ctx.measureText(toast.text).width + 28;
  const x = VIEW.width / 2 - w / 2;
  const y = VIEW.height - 34;
  ctx.fillStyle = COLORS.toastBack;
  roundRect(ctx, x, y, w, 26, 13);
  ctx.fill();
  ctx.fillStyle = '#f5f2ea';
  ctx.fillText(toast.text, VIEW.width / 2, y + 18);
}

function drawSidebar(ctx, state) {
  const p = state.player;
  const x0 = VIEW.width;
  ctx.fillStyle = COLORS.sidebar;
  ctx.fillRect(x0, 0, SIDEBAR.width, LOGICAL.height);
  ctx.fillStyle = COLORS.sidebarLine;
  ctx.fillRect(x0, 0, 1, LOGICAL.height);
  const x = x0 + 20;
  let y = 34;
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.title;
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText('EMBERFALL', x, y);
  y += 22;
  ctx.fillStyle = COLORS.dim;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Survive the wilds', x, y);
  y += 40;
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`Score  ${state.score}`, x, y);
  y += 24;
  ctx.fillStyle = COLORS.dim;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(`Wolves down  ${p.wolvesDown}   ·   Gathered  ${p.gathered}`, x, y);
  y += 36;
  section(ctx, x, y, 'INVENTORY');
  y += 26;
  const rows = [
    ['Wood', p.inv.wood, COLORS.wood],
    ['Stone', p.inv.stone, COLORS.stone],
    ['Berries', p.inv.berries, COLORS.berries],
    ['Meat', p.inv.meat, COLORS.meat],
  ];
  for (const [name, count, color] of rows) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + 6, y - 5, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.text;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(name, x + 20, y);
    ctx.textAlign = 'right';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(String(count), x0 + SIDEBAR.width - 20, y);
    ctx.textAlign = 'left';
    y += 26;
  }
  y += 12;
  section(ctx, x, y, 'BUILD');
  y += 26;
  ctx.font = '15px system-ui, sans-serif';
  buildRow(ctx, x, y, 'Campfire', state.structures.campfire, `${COST.campfire.wood} wood, ${COST.campfire.stone} stone`);
  y += 24;
  buildRow(ctx, x, y, 'Shelter', state.structures.shelter, `${COST.shelter.wood} wood, ${COST.shelter.stone} stone`);
  y += 24;
  ctx.fillStyle = COLORS.dim;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Stand by a site, press B', x, y);
  y += 36;
  section(ctx, x, y, 'CONTROLS');
  y += 24;
  ctx.fillStyle = COLORS.dim;
  ctx.font = '13.5px system-ui, sans-serif';
  const lines = [
    'WASD / arrows — move',
    'Click — walk there',
    'Space — gather, chop, swing',
    'E — eat berries   Q — eat meat',
    'B — build   R — restart',
    'P — pause   M — sound',
    'Enter — start',
  ];
  for (const line of lines) {
    ctx.fillText(line, x, y);
    y += 20;
  }
  ctx.fillStyle = COLORS.dim;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(`Best  ${state.best}`, x, LOGICAL.height - 22);
}

function section(ctx, x, y, label) {
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(label, x, y);
}

function buildRow(ctx, x, y, name, built, costText) {
  if (built) {
    ctx.fillStyle = '#7fb069';
    ctx.fillText(`${name} — built ✓`, x, y);
  } else {
    ctx.fillStyle = COLORS.text;
    ctx.fillText(`${name} — ${costText}`, x, y);
  }
}

function overlayDim(ctx) {
  ctx.fillStyle = 'rgba(10, 12, 18, 0.62)';
  ctx.fillRect(0, 0, LOGICAL.width, LOGICAL.height);
}

function drawTitle(ctx, state) {
  overlayDim(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.title;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('EMBERFALL', LOGICAL.width / 2, 240);
  ctx.fillStyle = COLORS.text;
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Survive the wilds — gather by day, fear the night.', LOGICAL.width / 2, 282);
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('Press Enter to start', LOGICAL.width / 2, 340);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('WASD move · Space gather & fight · B build · E / Q eat · R restart', LOGICAL.width / 2, 384);
  if (state.best > 0) {
    ctx.fillText(`Best score: ${state.best}`, LOGICAL.width / 2, 414);
  }
}

function drawGameOver(ctx, state) {
  overlayDim(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8a7a';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('The wilds claim you', LOGICAL.width / 2, 280);
  ctx.fillStyle = COLORS.text;
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`You survived ${state.day} day${state.day === 1 ? '' : 's'} — Score ${state.score} · Best ${state.best}`, LOGICAL.width / 2, 326);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press R to try again', LOGICAL.width / 2, 380);
}

function drawPaused(ctx) {
  overlayDim(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 36px system-ui, sans-serif';
  ctx.fillText('Paused', LOGICAL.width / 2, 340);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('Press P to resume', LOGICAL.width / 2, 376);
}
