(function () {
const { COLS, ROWS, CLASSES, TERRAIN } = window.EB.data;
const { key, rangeBand } = window.EB.rules;
const { activeUnit } = window.EB.state;
// Emberfall Banner — all canvas drawing: the battlefield grid with its
// terrain, unit figures with class silhouettes, move/attack overlays,
// the initiative turn-order bar, unit card, damage forecast panel,
// battle log, and title / upgrade / victory screens.


const LAYOUT = {
  boardX: 24, boardY: 78, tile: 64,
  panelX: 812, panelW: 444,
  topH: 64,
};
const tilePx = (x, y) => ({
  px: LAYOUT.boardX + x * LAYOUT.tile,
  py: LAYOUT.boardY + y * LAYOUT.tile,
});
const tileCentre = (x, y) => {
  const { px, py } = tilePx(x, y);
  return { cx: px + LAYOUT.tile / 2, cy: py + LAYOUT.tile / 2 };
};
function pxToTile(mx, my) {
  const x = Math.floor((mx - LAYOUT.boardX) / LAYOUT.tile);
  const y = Math.floor((my - LAYOUT.boardY) / LAYOUT.tile);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
}

// Deterministic per-tile hash so grass speckles never shimmer.
const hash = (x, y, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
};

const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';
function text(ctx, str, x, y, size, color, align = 'left', weight = '600') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function panel(ctx, x, y, w, h, fill = 'rgba(32,26,20,0.92)') {
  ctx.fillStyle = fill;
  ctx.strokeStyle = 'rgba(232,182,76,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill(); ctx.stroke();
}

function drawTerrain(ctx, battle, time) {
  const { tile } = LAYOUT;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const ch = battle.grid[y][x];
    const { px, py } = tilePx(x, y);
    const even = (x + y) % 2 === 0;
    if (ch === 'W') {
      const g = ctx.createLinearGradient(px, py, px, py + tile);
      g.addColorStop(0, '#2e6b8a'); g.addColorStop(1, '#1d4a63');
      ctx.fillStyle = g; ctx.fillRect(px, py, tile, tile);
      ctx.strokeStyle = 'rgba(180,225,245,0.5)'; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const wy = py + 14 + i * 18 + Math.sin(time * 2 + x + i * 2) * 2;
        ctx.beginPath();
        ctx.moveTo(px + 6 + hash(x, y, i) * 14, wy);
        ctx.quadraticCurveTo(px + tile / 2, wy - 5, px + tile - 8, wy);
        ctx.stroke();
      }
      continue;
    }
    ctx.fillStyle = ch === 'R' ? (even ? '#9a7d55' : '#8f7350')
      : ch === 'H' ? (even ? '#7d8a4e' : '#74824a')
      : ch === 'F' ? (even ? '#4a6b3a' : '#426334')
      : ch === 'T' ? '#8a7a68'
      : ch === 'B' ? '#7d6248'
      : (even ? '#6f8a4c' : '#678144');
    ctx.fillRect(px, py, tile, tile);
    // Grass speckles / dirt flecks.
    ctx.fillStyle = 'rgba(0,0,0,0.13)';
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(px + hash(x, y, i) * (tile - 6), py + hash(y, x, i + 9) * (tile - 4), 4, 2);
    }
    if (ch === 'F') {
      for (const [ox, oy, s] of [[18, 26, 1], [42, 20, 0.8], [32, 44, 0.9]]) {
        ctx.fillStyle = '#4a3520';
        ctx.fillRect(px + ox - 2, py + oy + 8 * s, 4, 10 * s);
        ctx.fillStyle = '#2e5426';
        ctx.beginPath();
        ctx.moveTo(px + ox, py + oy - 16 * s);
        ctx.lineTo(px + ox - 13 * s, py + oy + 12 * s);
        ctx.lineTo(px + ox + 13 * s, py + oy + 12 * s);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#3a6b30';
        ctx.beginPath();
        ctx.moveTo(px + ox, py + oy - 16 * s);
        ctx.lineTo(px + ox - 8 * s, py + oy + 4 * s);
        ctx.lineTo(px + ox + 8 * s, py + oy + 4 * s);
        ctx.closePath(); ctx.fill();
      }
    } else if (ch === 'H') {
      ctx.fillStyle = '#97a55e';
      ctx.beginPath();
      ctx.moveTo(px + 8, py + tile - 10);
      ctx.quadraticCurveTo(px + tile / 2, py + 8, px + tile - 8, py + tile - 10);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.moveTo(px + tile / 2 - 7, py + 22);
      ctx.quadraticCurveTo(px + tile / 2, py + 12, px + tile / 2 + 7, py + 22);
      ctx.quadraticCurveTo(px + tile / 2, py + 27, px + tile / 2 - 7, py + 22);
      ctx.fill();
    } else if (ch === 'B') {
      ctx.fillStyle = '#2e6b8a'; ctx.fillRect(px, py, tile, tile);
      ctx.fillStyle = '#9a7448';
      for (let i = 0; i < 5; i++) ctx.fillRect(px + 3, py + 4 + i * 12, tile - 6, 9);
      ctx.fillStyle = '#6e4f2c';
      ctx.fillRect(px + 3, py + 2, 5, tile - 4);
      ctx.fillRect(px + tile - 8, py + 2, 5, tile - 4);
    } else if (ch === 'T') {
      ctx.fillStyle = '#9c8b76'; ctx.fillRect(px + 5, py + 8, tile - 10, tile - 13);
      ctx.fillStyle = '#7a6a56';
      for (let i = 0; i < 4; i++) ctx.fillRect(px + 7 + i * 14, py + 2, 9, 12);
      ctx.fillStyle = '#5d4f3d'; ctx.fillRect(px + tile / 2 - 7, py + tile - 24, 14, 19);
      ctx.fillStyle = '#c94a3a';
      ctx.beginPath();
      ctx.moveTo(px + tile / 2, py - 2);
      ctx.lineTo(px + tile / 2 + 15, py + 3);
      ctx.lineTo(px + tile / 2, py + 8);
      ctx.closePath(); ctx.fill();
    } else if (ch === 'R') {
      ctx.strokeStyle = 'rgba(70,52,32,0.45)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(px + 10, py); ctx.lineTo(px + 10, py + tile);
      ctx.moveTo(px + tile - 10, py); ctx.lineTo(px + tile - 10, py + tile); ctx.stroke();
    }
  }
  // Grid lines.
  ctx.strokeStyle = 'rgba(20,16,10,0.35)'; ctx.lineWidth = 1;
  for (let x = 0; x <= COLS; x++) {
    ctx.beginPath();
    ctx.moveTo(LAYOUT.boardX + x * tile, LAYOUT.boardY);
    ctx.lineTo(LAYOUT.boardX + x * tile, LAYOUT.boardY + ROWS * tile);
    ctx.stroke();
  }
  for (let y = 0; y <= ROWS; y++) {
    ctx.beginPath();
    ctx.moveTo(LAYOUT.boardX, LAYOUT.boardY + y * tile);
    ctx.lineTo(LAYOUT.boardX + COLS * tile, LAYOUT.boardY + y * tile);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(232,182,76,0.6)'; ctx.lineWidth = 2.5;
  ctx.strokeRect(LAYOUT.boardX, LAYOUT.boardY, COLS * tile, ROWS * tile);
}

function drawOverlays(ctx, battle, game, time) {
  const { tile } = LAYOUT;
  const active = activeUnit(battle);
  if (battle.phase === 'move' && active && active.side === 'player' && battle.reach) {
    for (const node of battle.reach.values()) {
      const { px, py } = tilePx(node.x, node.y);
      ctx.fillStyle = 'rgba(84,160,255,0.34)';
      ctx.fillRect(px + 2, py + 2, tile - 4, tile - 4);
      ctx.strokeStyle = 'rgba(160,205,255,0.75)'; ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 2, py + 2, tile - 4, tile - 4);
    }
    // Attack-range fringe: tiles the active unit could strike from its
    // reachable area, shown as a red dotted fringe so ranges read clearly.
    const [lo, hi] = rangeBand(battle.grid, active);
    const fringe = new Set();
    for (const node of battle.reach.values()) {
      for (let dy = -hi; dy <= hi; dy++) for (let dx = -hi; dx <= hi; dx++) {
        const d = Math.abs(dx) + Math.abs(dy);
        if (d < lo || d > hi) continue;
        const x = node.x + dx, y = node.y + dy;
        if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
        if (!battle.reach.has(key(x, y))) fringe.add(key(x, y));
      }
    }
    ctx.fillStyle = 'rgba(255,90,70,0.30)';
    for (const k of fringe) {
      const [x, y] = k.split(',').map(Number);
      const { px, py } = tilePx(x, y);
      ctx.fillRect(px + 5, py + 5, tile - 10, tile - 10);
    }
    // Path preview to hovered tile.
    const hov = battle.hover;
    if (hov && battle.reach.has(key(hov.x, hov.y))) {
      const path = battle.reach.get(key(hov.x, hov.y)).path;
      ctx.fillStyle = 'rgba(255,240,190,0.95)';
      for (const p of path.slice(1)) {
        const { cx, cy } = tileCentre(p.x, p.y);
        ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  if ((battle.phase === 'act' || battle.phase === 'forecast') && battle.targets) {
    const pulse = 0.55 + Math.sin(time * 6) * 0.3;
    for (const t of battle.targets) {
      const { px, py } = tilePx(t.x, t.y);
      ctx.strokeStyle = `rgba(255,70,50,${pulse})`; ctx.lineWidth = 3.5;
      ctx.strokeRect(px + 3, py + 3, tile - 6, tile - 6);
      ctx.fillStyle = 'rgba(255,70,50,0.18)';
      ctx.fillRect(px + 3, py + 3, tile - 6, tile - 6);
    }
  }
  if (battle.cursor) {
    const { px, py } = tilePx(battle.cursor.x, battle.cursor.y);
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2.5;
    const L = 14;
    for (const [cx, cy, sx, sy] of [[px, py, 1, 1], [px + tile, py, -1, 1],
                                    [px, py + tile, 1, -1], [px + tile, py + tile, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * L, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + sy * L);
      ctx.stroke();
    }
  }
}

// One unit figure: cloak body in class colour, head, weapon silhouette
// per class, side ring, HP bar and class glyph badge.
function drawUnit(ctx, unit, cx, cy, time, opts = {}) {
  const c = CLASSES[unit.cls];
  const bob = opts.active ? Math.sin(time * 5) * 2.5 : Math.sin(time * 2 + unit.id) * 1;
  const y = cy + bob;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 24, 19, 6, 0, 0, Math.PI * 2); ctx.fill();
  // Side ring.
  ctx.strokeStyle = unit.side === 'player' ? '#ffd968' : '#ff6a55';
  ctx.lineWidth = opts.active ? 3.5 : 2;
  ctx.beginPath(); ctx.ellipse(cx, cy + 23, 21, 7.5, 0, 0, Math.PI * 2); ctx.stroke();
  // Cloak / body.
  ctx.fillStyle = c.dark;
  ctx.beginPath();
  ctx.moveTo(cx - 15, y + 22);
  ctx.quadraticCurveTo(cx - 17, y - 6, cx - 8, y - 14);
  ctx.lineTo(cx + 8, y - 14);
  ctx.quadraticCurveTo(cx + 17, y - 6, cx + 15, y + 22);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = c.color;
  ctx.beginPath();
  ctx.moveTo(cx - 11, y + 21);
  ctx.quadraticCurveTo(cx - 12, y - 4, cx - 6, y - 12);
  ctx.lineTo(cx + 6, y - 12);
  ctx.quadraticCurveTo(cx + 12, y - 4, cx + 11, y + 21);
  ctx.closePath(); ctx.fill();
  // Head.
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath(); ctx.arc(cx, y - 19, 8.5, 0, Math.PI * 2); ctx.fill();
  // Class headgear / weapon silhouettes.
  ctx.strokeStyle = '#3a2c1c'; ctx.fillStyle = '#3a2c1c'; ctx.lineWidth = 3;
  if (unit.cls === 'knight' || unit.cls === 'warlord') {
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath(); ctx.arc(cx, y - 20, 9.5, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 9.5, y - 21, 19, 4);
    ctx.fillStyle = unit.cls === 'warlord' ? '#e04a4a' : '#e8b64c';
    ctx.fillRect(cx - 2, y - 34, 4, 9);
    // Shield + sword.
    ctx.fillStyle = '#8a6420'; ctx.fillRect(cx - 24, y - 8, 13, 20);
    ctx.fillStyle = '#e8b64c'; ctx.fillRect(cx - 22, y - 6, 9, 16);
    ctx.strokeStyle = '#dfe6ee'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(cx + 14, y + 8); ctx.lineTo(cx + 26, y - 14); ctx.stroke();
  } else if (unit.cls === 'archer') {
    ctx.fillStyle = '#3f6b31';
    ctx.beginPath(); ctx.arc(cx, y - 21, 9, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.strokeStyle = '#6e4f2c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx + 17, y - 2, 15, -1.2, 1.2); ctx.stroke();
    ctx.strokeStyle = 'rgba(240,240,230,0.9)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + 17 + Math.cos(-1.2) * 15, y - 2 + Math.sin(-1.2) * 15);
    ctx.lineTo(cx + 17 + Math.cos(1.2) * 15, y - 2 + Math.sin(1.2) * 15);
    ctx.stroke();
  } else if (unit.cls === 'mage' || unit.cls === 'hexer') {
    ctx.fillStyle = c.dark;
    ctx.beginPath();
    ctx.moveTo(cx, y - 40); ctx.lineTo(cx - 11, y - 20); ctx.lineTo(cx + 12, y - 20);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#6e4f2c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx + 15, y + 20); ctx.lineTo(cx + 19, y - 22); ctx.stroke();
    ctx.fillStyle = unit.cls === 'mage' ? '#ffb84a' : '#c98aff';
    ctx.beginPath(); ctx.arc(cx + 19, y - 26, 5.5 + Math.sin(time * 6 + unit.id) * 1.2, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === 'cleric') {
    ctx.fillStyle = '#fff6dd';
    ctx.beginPath(); ctx.arc(cx, y - 21, 9.5, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#c9a84c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx + 16, y + 18); ctx.lineTo(cx + 16, y - 20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 10, y - 14); ctx.lineTo(cx + 22, y - 14); ctx.stroke();
  } else if (unit.cls === 'rogue' || unit.cls === 'raider') {
    ctx.fillStyle = c.dark;
    ctx.beginPath(); ctx.arc(cx, y - 19, 9.5, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
    ctx.fillRect(cx - 9, y - 20, 18, 5);
    ctx.strokeStyle = '#dfe6ee'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx + 13, y + 6); ctx.lineTo(cx + 24, y - 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 13, y + 8); ctx.lineTo(cx - 22, y - 2); ctx.stroke();
  } else if (unit.cls === 'brute') {
    ctx.fillStyle = '#5d4a38';
    ctx.beginPath(); ctx.arc(cx, y - 20, 10.5, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#4a3520'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(cx + 15, y + 14); ctx.lineTo(cx + 27, y - 16); ctx.stroke();
    ctx.fillStyle = '#8a8f98'; ctx.fillRect(cx + 20, y - 24, 13, 11);
  }
  if (unit.stunned) text(ctx, '✦', cx + 16, y - 30, 16, '#ffe968', 'center', '700');
  // HP bar.
  const w = 40, frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(10,8,6,0.75)';
  ctx.fillRect(cx - w / 2 - 1, cy + 28, w + 2, 7);
  ctx.fillStyle = frac > 0.5 ? '#6fce62' : frac > 0.25 ? '#e8b64c' : '#e04a4a';
  ctx.fillRect(cx - w / 2, cy + 29, w * frac, 5);
  // Glyph badge.
  ctx.fillStyle = unit.side === 'player' ? '#2c4a7c' : '#7c2c22';
  ctx.beginPath(); ctx.arc(cx - 20, cy - 24, 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,200,0.8)'; ctx.lineWidth = 1.2; ctx.stroke();
  text(ctx, c.glyph, cx - 20, cy - 23.5, 11, '#fff3d6', 'center', '800');
}

function drawUnits(ctx, battle, time) {
  const active = activeUnit(battle);
  const sorted = battle.units.filter((u) => u.alive).slice().sort((a, b) => a.y - b.y);
  for (const u of sorted) {
    let { cx, cy } = tileCentre(u.x, u.y);
    if (battle.anim && battle.anim.unitId === u.id) {
      cx = battle.anim.px; cy = battle.anim.py;
    }
    if (active && u.id === active.id && battle.phase !== 'over') {
      const { px, py } = tilePx(u.x, u.y);
      ctx.strokeStyle = 'rgba(255,217,104,0.95)'; ctx.lineWidth = 3;
      ctx.strokeRect(px + 2, py + 2, LAYOUT.tile - 4, LAYOUT.tile - 4);
      text(ctx, '▼', cx, py - 8 + Math.sin(time * 5) * 2.5, 15, '#ffd968', 'center', '800');
    }
    drawUnit(ctx, u, cx, cy, time, { active: active && u.id === active.id });
  }
  // Projectiles / effects drawn by main via battle.effects.
  for (const e of battle.effects || []) {
    if (e.kind === 'arrow' || e.kind === 'bolt') {
      ctx.strokeStyle = e.kind === 'arrow' ? '#f2e6c8' : '#ffb84a';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(e.x - e.vx * 0.03, e.y - e.vy * 0.03);
      ctx.lineTo(e.x, e.y); ctx.stroke();
      ctx.fillStyle = e.kind === 'arrow' ? '#fff' : '#ffd968';
      ctx.beginPath(); ctx.arc(e.x, e.y, 3.5, 0, Math.PI * 2); ctx.fill();
    } else if (e.kind === 'ring') {
      ctx.strokeStyle = e.color; ctx.lineWidth = 3.5;
      ctx.globalAlpha = Math.max(0, 1 - e.t / e.life);
      ctx.beginPath(); ctx.arc(e.x, e.y, 12 + e.t * 90, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  for (const p of battle.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of battle.floaters) {
    const rise = f.t * 42;
    ctx.globalAlpha = Math.max(0, 1 - f.t / f.life);
    text(ctx, f.text, f.x, f.y - rise, f.big ? 30 : 21, f.color, 'center', '800');
  }
  ctx.globalAlpha = 1;
}

function drawTopBar(ctx, battle, game) {
  const g = ctx.createLinearGradient(0, 0, 0, LAYOUT.topH);
  g.addColorStop(0, '#2c2118'); g.addColorStop(1, '#1d1610');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, LAYOUT.topH);
  ctx.fillStyle = '#e8b64c'; ctx.fillRect(0, LAYOUT.topH - 2, 1280, 2);
  text(ctx, '⚑ EMBERFALL BANNER', 24, 24, 23, '#ffd968', 'left', '800');
  text(ctx, battle.map.name, 24, 48, 14.5, '#d8c8a8');
  text(ctx, `Round ${battle.round}`, 560, 24, 19, '#fff3d6', 'center', '800');
  const foes = battle.units.filter((u) => u.alive && u.side === 'enemy').length;
  const squad = battle.units.filter((u) => u.alive && u.side === 'player').length;
  text(ctx, `Squad ${squad}  ·  Enemies left ${foes}`, 560, 48, 14.5, '#d8c8a8', 'center');
  text(ctx, battle.map.objective, 1256, 24, 15, '#ffd968', 'right', '700');
  text(ctx, game.muted ? 'M: sound off' : 'M: sound on', 1256, 48, 13, '#a89878', 'right');
}

// Initiative bar: every living unit in turn order, active one enlarged.
function drawTurnOrder(ctx, battle, time) {
  const x = LAYOUT.panelX, y = LAYOUT.topH + 14;
  panel(ctx, x, y, LAYOUT.panelW, 86);
  text(ctx, 'TURN ORDER', x + 14, y + 16, 13, '#e8b64c', 'left', '800');
  text(ctx, 'fastest acts first', x + LAYOUT.panelW - 14, y + 16, 12, '#a89878', 'right');
  const order = battle.order;
  const slot = Math.min(52, (LAYOUT.panelW - 24) / Math.max(1, order.length));
  order.forEach((u, i) => {
    const cx = x + 16 + slot * i + slot / 2;
    const cy = y + 54;
    const isActive = i === battle.turnIdx && u.alive;
    const done = i < battle.turnIdx;
    ctx.globalAlpha = !u.alive ? 0.28 : done ? 0.55 : 1;
    ctx.fillStyle = u.side === 'player' ? '#2c4a7c' : '#7c2c22';
    ctx.beginPath(); ctx.arc(cx, cy, isActive ? 21 : 17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = isActive ? '#ffd968' : 'rgba(255,240,200,0.5)';
    ctx.lineWidth = isActive ? 3 : 1.5; ctx.stroke();
    text(ctx, CLASSES[u.cls].glyph, cx, cy - 4, isActive ? 17 : 14, '#fff3d6', 'center', '800');
    text(ctx, `${u.hp}`, cx, cy + 11, 10.5, '#ffe9a8', 'center', '700');
    if (isActive) text(ctx, '▼', cx, cy - 30 + Math.sin(time * 5) * 2, 13, '#ffd968', 'center', '800');
    if (!u.alive) {
      ctx.strokeStyle = '#e04a4a'; ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx - 11, cy - 11); ctx.lineTo(cx + 11, cy + 11);
      ctx.moveTo(cx + 11, cy - 11); ctx.lineTo(cx - 11, cy + 11);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });
}

function unitCardLines(ctx, unit, x, y, title) {
  const c = CLASSES[unit.cls];
  text(ctx, title, x, y, 13, '#e8b64c', 'left', '800');
  text(ctx, `${unit.name} — ${c.name}`, x, y + 24, 19, '#fff3d6', 'left', '800');
  const w = 250, frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x, y + 38, w, 13);
  ctx.fillStyle = frac > 0.5 ? '#6fce62' : frac > 0.25 ? '#e8b64c' : '#e04a4a';
  ctx.fillRect(x + 1, y + 39, (w - 2) * frac, 11);
  text(ctx, `HP ${unit.hp}/${unit.maxHp}`, x + w + 12, y + 45, 15, '#fff3d6', 'left', '700');
  const [lo, hi] = c.range;
  text(ctx,
    `ATK ${unit.atk}   DEF ${unit.def}   MOVE ${unit.move}   SPD ${unit.speed}   RANGE ${lo === hi ? lo : lo + '–' + hi}`,
    x, y + 68, 14.5, '#d8c8a8');
  text(ctx, `✦ ${c.ability.name}: ${c.ability.desc}`, x, y + 90, 13.5, '#b8e6ff');
}

function drawSidePanel(ctx, battle, game, time) {
  const x = LAYOUT.panelX;
  drawTurnOrder(ctx, battle, time);
  const active = activeUnit(battle);
  const cardY = LAYOUT.topH + 112;
  panel(ctx, x, cardY, LAYOUT.panelW, 140);
  const shown = game.inspect || active;
  if (shown) {
    unitCardLines(ctx, shown, x + 16, cardY + 18,
      shown === active ? 'NOW ACTING' : shown.side === 'player' ? 'YOUR UNIT' : 'ENEMY');
    const terr = TERRAIN[battle.grid[shown.y][shown.x]];
    text(ctx, `On ${terr.name}${terr.def ? ` (+${terr.def} def)` : ''}${terr.avoid ? `, ${terr.avoid}% avoid` : ''}`,
      x + 16, cardY + 124, 13, '#a89878');
  }
  // Forecast / prompt panel.
  const fy = cardY + 152;
  panel(ctx, x, fy, LAYOUT.panelW, 150,
    battle.phase === 'forecast' ? 'rgba(64,32,24,0.95)' : 'rgba(32,26,20,0.92)');
  battle.ui = { buttons: [] };
  if (battle.phase === 'forecast' && battle.forecast) {
    const f = battle.forecast;
    text(ctx, 'DAMAGE FORECAST', x + 16, fy + 20, 13, '#ff9a7a', 'left', '800');
    text(ctx, `${active.name} → ${battle.pendingTarget.name}`, x + 16, fy + 44, 18, '#fff3d6', 'left', '800');
    text(ctx, `${f.dmg} damage`, x + 16, fy + 74, 24, '#ffb84a', 'left', '800');
    text(ctx, `${f.hit}% hit · ${f.crit}% crit${f.kills ? ' · LETHAL' : ''}`,
      x + 190, fy + 74, 16, f.kills ? '#ff6a55' : '#d8c8a8', 'left', '700');
    text(ctx, f.counter
      ? `Counter: ${f.counterDmg} dmg at ${f.counterHit}% if they survive`
      : 'No counterattack', x + 16, fy + 100, 14.5, '#d8c8a8');
    text(ctx, 'Click target again / Enter to strike · Esc to reconsider',
      x + 16, fy + 126, 13, '#a89878');
  } else if (battle.phase === 'act' && active) {
    const ab = CLASSES[active.cls].ability;
    text(ctx, 'CHOOSE ACTION', x + 16, fy + 20, 13, '#e8b64c', 'left', '800');
    const btns = [
      { id: 'attack', label: '⚔ Attack', hint: 'red-ringed foes' },
      { id: 'ability', label: `✦ ${ab.name}`, hint: ab.desc },
      { id: 'wait', label: '⏳ Wait', hint: 'end this turn here' },
    ];
    btns.forEach((b, i) => {
      const bx = x + 16, by = fy + 36 + i * 37, bw = LAYOUT.panelW - 32, bh = 32;
      const armed = (b.id === 'ability' && battle.abilityMode) ||
                    (b.id === 'attack' && !battle.abilityMode);
      ctx.fillStyle = armed ? 'rgba(232,182,76,0.28)' : 'rgba(255,255,255,0.06)';
      ctx.strokeStyle = armed ? '#e8b64c' : 'rgba(255,240,200,0.3)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 7); ctx.fill(); ctx.stroke();
      text(ctx, b.label, bx + 12, by + bh / 2, 16, '#fff3d6', 'left', '800');
      text(ctx, b.hint, bx + bw - 12, by + bh / 2, 12, '#c8b890', 'right');
      battle.ui.buttons.push({ ...b, x: bx, y: by, w: bw, h: bh });
    });
  } else if (active && active.side === 'enemy' && battle.phase !== 'over') {
    text(ctx, 'ENEMY TURN', x + 16, fy + 24, 15, '#ff9a7a', 'left', '800');
    text(ctx, `${active.name} is moving…`, x + 16, fy + 54, 17, '#fff3d6');
    text(ctx, 'Forests and forts blunt their blows.', x + 16, fy + 84, 14, '#a89878');
  } else if (active) {
    text(ctx, 'YOUR MOVE', x + 16, fy + 24, 15, '#8ac6ff', 'left', '800');
    text(ctx, `Blue tiles: ${active.name} can reach (MOVE ${active.move})`,
      x + 16, fy + 54, 15.5, '#fff3d6');
    const [lo, hi] = rangeBand(battle.grid, active);
    text(ctx, `Red fringe: weapon range ${lo === hi ? lo : lo + '–' + hi} from there`,
      x + 16, fy + 80, 15.5, '#ffb0a0');
    text(ctx, 'Click a blue tile to move · Space to wait in place',
      x + 16, fy + 108, 13.5, '#a89878');
    text(ctx, 'Arrows/WASD + Enter also work · Tab inspects units',
      x + 16, fy + 130, 13.5, '#a89878');
  }
  // Battle log.
  const ly = fy + 162;
  panel(ctx, x, ly, LAYOUT.panelW, 720 - ly - 14);
  text(ctx, 'BATTLE LOG', x + 16, ly + 18, 13, '#e8b64c', 'left', '800');
  const lines = battle.log.slice(-6);
  lines.forEach((line, i) => {
    text(ctx, line, x + 16, ly + 42 + i * 21, 13.5,
      i === lines.length - 1 ? '#fff3d6' : '#b8a888');
  });
}

function drawHintBar(ctx, battle) {
  const y = LAYOUT.boardY + ROWS * LAYOUT.tile + 12;
  text(ctx, 'Click unit tiles to move & strike · 1 = ability · Space = wait · Esc = cancel · M = mute',
    LAYOUT.boardX, y + 12, 14, '#a89878');
}

function drawBattle(ctx, battle, game, time) {
  const bg = ctx.createLinearGradient(0, 0, 0, 720);
  bg.addColorStop(0, '#241b12'); bg.addColorStop(1, '#171208');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 1280, 720);
  ctx.save();
  if (battle.shake > 0) {
    ctx.translate((Math.random() - 0.5) * battle.shake, (Math.random() - 0.5) * battle.shake);
  }
  drawTerrain(ctx, battle, time);
  drawOverlays(ctx, battle, game, time);
  drawUnits(ctx, battle, time);
  ctx.restore();
  drawTopBar(ctx, battle, game);
  drawSidePanel(ctx, battle, game, time);
  drawHintBar(ctx, battle);
  if (battle.banner) {
    ctx.globalAlpha = Math.min(1, battle.banner.t * 3) *
      Math.max(0, 1 - Math.max(0, battle.banner.t - 1.1) * 2.5);
    ctx.fillStyle = 'rgba(16,12,8,0.72)';
    ctx.fillRect(0, 300, 1280, 104);
    text(ctx, battle.banner.text, 640, 342, 44, battle.banner.color, 'center', '800');
    if (battle.banner.sub) text(ctx, battle.banner.sub, 640, 380, 18, '#d8c8a8', 'center');
    ctx.globalAlpha = 1;
  }
}

function drawTitle(ctx, game, time) {
  const g = ctx.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, '#2c1e12'); g.addColorStop(0.6, '#1d1610'); g.addColorStop(1, '#120d08');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 720);
  // Ember motes.
  for (let i = 0; i < 70; i++) {
    const ex = hash(i, 3) * 1280;
    const ey = 720 - ((hash(i, 7) * 720 + time * (14 + hash(i, 11) * 26)) % 760);
    ctx.globalAlpha = 0.25 + hash(i, 13) * 0.6;
    ctx.fillStyle = i % 5 ? '#ffb84a' : '#ff7a4a';
    ctx.beginPath(); ctx.arc(ex + Math.sin(time + i) * 9, ey, 1.6 + hash(i, 17) * 2.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  text(ctx, '⚑', 640, 128, 54, '#e8b64c', 'center', '800');
  text(ctx, 'EMBERFALL BANNER', 640, 196, 64, '#ffd968', 'center', '800');
  text(ctx, 'A turn-based tactics campaign in three battles', 640, 242, 21, '#d8c8a8', 'center');
  text(ctx, 'Five heroes. One banner. The Ash Warlord holds the ford, the pines, and the fort.',
    640, 278, 17, '#a89878', 'center');
  // Squad preview.
  const classes = ['knight', 'archer', 'mage', 'cleric', 'rogue'];
  classes.forEach((cls, i) => {
    const cx = 640 + (i - 2) * 128;
    const fake = { cls, side: 'player', hp: CLASSES[cls].hp, maxHp: CLASSES[cls].hp, id: i + 1, stunned: false };
    drawUnit(ctx, fake, cx, 372, time, {});
    text(ctx, CLASSES[cls].name, cx, 428, 16, '#fff3d6', 'center', '800');
    text(ctx, CLASSES[cls].ability.name, cx, 450, 13, '#8ac6ff', 'center');
  });
  const pulse = 0.75 + Math.sin(time * 3.2) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, 'Click or press Enter to march', 640, 528, 26, '#ffd968', 'center', '800');
  ctx.globalAlpha = 1;
  text(ctx, 'Move on blue tiles · strike red-ringed foes · read the forecast before you commit',
    640, 574, 16, '#d8c8a8', 'center');
  text(ctx, 'Forest +2 def & 20% avoid · Hill extends ranged weapons · Fort heals its holder',
    640, 602, 16, '#a89878', 'center');
  text(ctx, 'Keyboard + mouse · M mute', 640, 652, 14, '#77694e', 'center');
}

function drawUpgrade(ctx, game, time) {
  drawBattle(ctx, game.battle, game, time);
  ctx.fillStyle = 'rgba(12,9,6,0.78)'; ctx.fillRect(0, 0, 1280, 720);
  text(ctx, '⚑ VICTORY', 640, 150, 52, '#ffd968', 'center', '800');
  text(ctx, `${game.battle.map.name} is yours. Choose a banner upgrade for the road ahead:`,
    640, 202, 19, '#fff3d6', 'center');
  game.upgradeRects = game.draft.map((u, i) => {
    const x = 190 + i * 310, y = 268, w = 280, h = 210;
    panel(ctx, x, y, w, h, 'rgba(44,34,22,0.97)');
    text(ctx, `${i + 1}`, x + w / 2, y + 36, 26, '#e8b64c', 'center', '800');
    text(ctx, u.name, x + w / 2, y + 84, 21, '#fff3d6', 'center', '800');
    const words = u.desc.split(' ');
    let line = '', ly = y + 122;
    for (const word of words) {
      if ((line + ' ' + word).length > 26) {
        text(ctx, line, x + w / 2, ly, 15.5, '#d8c8a8', 'center'); ly += 24; line = word;
      } else line = line ? line + ' ' + word : word;
    }
    if (line) text(ctx, line, x + w / 2, ly, 15.5, '#d8c8a8', 'center');
    return { x, y, w, h, upgrade: u };
  });
  text(ctx, 'Click a banner or press 1–3', 640, 548, 17, '#a89878', 'center');
}

function drawEnd(ctx, game, time) {
  drawBattle(ctx, game.battle, game, time);
  ctx.fillStyle = 'rgba(12,9,6,0.8)'; ctx.fillRect(0, 0, 1280, 720);
  const won = game.screen === 'campaignWon';
  text(ctx, won ? '⚑ THE BANNER STANDS' : '✦ THE BANNER FALLS', 640, 196, 56,
    won ? '#ffd968' : '#ff8a7a', 'center', '800');
  text(ctx, won
    ? 'The Ash Warlord is defeated and Emberfall is free. Three battles, one banner.'
    : 'Your squad has fallen. The ford, the pines and the fort remain in ash.',
    640, 256, 20, '#fff3d6', 'center');
  const s = game.campaignStats;
  panel(ctx, 440, 310, 400, 190);
  text(ctx, 'CAMPAIGN RECORD', 640, 344, 15, '#e8b64c', 'center', '800');
  text(ctx, `Battles won: ${game.campaign.wins} / 3`, 640, 382, 19, '#fff3d6', 'center');
  text(ctx, `Damage dealt: ${s.dealt}   ·   Taken: ${s.taken}`, 640, 416, 17, '#d8c8a8', 'center');
  text(ctx, `Enemies felled: ${s.kills}   ·   Rounds fought: ${s.rounds}`, 640, 448, 17, '#d8c8a8', 'center');
  const pulse = 0.75 + Math.sin(time * 3.2) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, 'Click or press Enter to play again', 640, 572, 24, '#ffd968', 'center', '800');
  ctx.globalAlpha = 1;
}

window.EB.render = { LAYOUT, tilePx, tileCentre, pxToTile, drawUnit, drawBattle, drawTitle, drawUpgrade, drawEnd };
})();
