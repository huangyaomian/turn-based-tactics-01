(function () {
const { CLASSES, MAPS } = window.EB.data;
const { reachableTiles, attackableFrom, forecast, inRange, manhattan, chooseEnemyAction, novaTiles, key } = window.EB.rules;
const { newCampaign, startBattle, activeUnit, advanceTurn, pushLog, addFloater, burst, draftUpgrades, applyUpgrade } = window.EB.state;
const { drawBattle, drawTitle, drawUpgrade, drawEnd, pxToTile, tileCentre } = window.EB.render;
const { sfx, setMuted, isMuted } = window.EB.audio;
const { setupShot } = window.EB.shots;
// Emberfall Banner — game flow and input: title, three-battle campaign,
// player activations (move -> act -> forecast -> strike), animated enemy
// turns driven by rules.chooseEnemyAction, upgrades between battles.


const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const game = {
  screen: 'title', // title | battle | upgrade | campaignWon | campaignLost
  campaign: newCampaign(),
  campaignStats: { dealt: 0, taken: 0, kills: 0, rounds: 0 },
  battle: null, draft: [], upgradeRects: [],
  inspect: null, muted: false, aiTimer: 0, shot: null,
};

function beginBattle() {
  game.battle = startBattle(game.campaign);
  game.battle.effects = [];
  game.screen = 'battle';
  game.inspect = null;
  startActivation(true);
}

function banner(text, sub, color = '#ffd968') {
  game.battle.banner = { text, sub, color, t: 0 };
}

function startActivation(first = false) {
  const battle = game.battle;
  const active = activeUnit(battle);
  if (!active || battle.outcome) return;
  battle.reach = reachableTiles(battle.grid, battle.units, active);
  battle.targets = [];
  battle.cursor = { x: active.x, y: active.y };
  game.inspect = null;
  if (active.side === 'enemy') {
    game.aiTimer = first ? 0.7 : 0.55;
    sfx.drum();
  } else {
    sfx.turn();
  }
}

function endActivation() {
  const battle = game.battle;
  const before = battle.round;
  const outcome = advanceTurn(battle, {
    onRound: (r) => { pushLog(battle, `— Round ${r} —`); },
    onFortHeal: (u, n) => {
      const { cx, cy } = tileCentre(u.x, u.y);
      addFloater(battle, cx, cy - 34, `+${n} fort`, '#8aff9a');
      pushLog(battle, `${u.name} mends ${n} HP in the fort.`);
    },
    onStunnedSkip: (u) => {
      const { cx, cy } = tileCentre(u.x, u.y);
      addFloater(battle, cx, cy - 34, 'STUNNED', '#ffe968', true);
      pushLog(battle, `${u.name} is stunned and loses the turn.`);
      sfx.stun();
    },
  });
  if (outcome) return finishBattle(outcome);
  if (battle.round !== before) banner(`ROUND ${battle.round}`, '', '#fff3d6');
  startActivation();
}

function finishBattle(outcome) {
  const battle = game.battle;
  game.campaignStats.dealt += battle.stats.dealt;
  game.campaignStats.taken += battle.stats.taken;
  game.campaignStats.kills += battle.stats.kills;
  game.campaignStats.rounds += battle.stats.rounds;
  if (outcome === 'defeat') {
    sfx.defeat();
    banner('DEFEAT', 'The banner falls…', '#ff8a7a');
    setTimeout(() => { game.screen = 'campaignLost'; }, 1600);
    return;
  }
  game.campaign.wins++;
  sfx.victory();
  banner('VICTORY!', battle.map.name, '#ffd968');
  game.campaign.squadHp = battle.units
    .filter((u) => u.side === 'player')
    .map((u) => (u.alive ? u.hp : 1));
  setTimeout(() => {
    if (game.campaign.battleIndex >= MAPS.length - 1) {
      game.screen = 'campaignWon';
    } else {
      game.draft = draftUpgrades();
      game.screen = 'upgrade';
    }
  }, 1700);
}

// --- combat ------------------------------------------------------------

function strike(attacker, defender, opts = {}) {
  const battle = game.battle;
  const f = forecast(battle.grid, attacker, defender, opts);
  const aC = tileCentre(attacker.x, attacker.y);
  const dC = tileCentre(defender.x, defender.y);
  const ranged = manhattan(attacker, defender) > 1;
  if (ranged) {
    battle.effects.push({
      kind: attacker.cls === 'archer' ? 'arrow' : 'bolt',
      x: aC.cx, y: aC.cy - 14,
      vx: (dC.cx - aC.cx) * 3.2, vy: (dC.cy - 14 - (aC.cy - 14)) * 3.2,
      t: 0, life: 0.32,
    });
    sfx.bow();
  } else if (attacker.cls === 'mage' || attacker.cls === 'hexer') sfx.nova();
  else sfx.sword();
  const roll = Math.random() * 100;
  if (roll > f.hit) {
    addFloater(battle, dC.cx, dC.cy - 36, 'MISS', '#cfd8e6', true);
    pushLog(battle, `${attacker.name} misses ${defender.name} (${f.hit}% — ${f.dTerrName} cover).`);
    sfx.miss();
    return { hit: false, killed: false };
  }
  const crit = opts.crit || Math.random() * 100 < f.crit;
  const dmg = crit ? Math.round(f.dmg * 1.5) : f.dmg;
  defender.hp -= dmg;
  if (attacker.side === 'player') battle.stats.dealt += dmg; else battle.stats.taken += dmg;
  addFloater(battle, dC.cx, dC.cy - 36, crit ? `${dmg} CRIT!` : `${dmg}`,
    crit ? '#ffd968' : '#ff9a7a', crit);
  burst(battle, dC.cx, dC.cy - 10, crit ? '#ffd968' : '#e04a4a', crit ? 26 : 15);
  battle.shake = crit ? 7 : 4;
  if (crit) sfx.crit();
  pushLog(battle, `${attacker.name} hits ${defender.name} for ${dmg}${crit ? ' (crit!)' : ''}.`);
  if (opts.stun && defender.hp > 0) {
    defender.stunned = true;
    addFloater(battle, dC.cx, dC.cy - 62, 'STUNNED', '#ffe968');
    pushLog(battle, `${defender.name} is stunned!`);
    sfx.stun();
  }
  let killed = false;
  if (defender.hp <= 0) {
    defender.hp = 0; defender.alive = false; killed = true;
    burst(battle, dC.cx, dC.cy - 8, CLASSES[defender.cls].color, 30, 130);
    addFloater(battle, dC.cx, dC.cy - 40, 'FELLED', '#fff3d6', true);
    pushLog(battle, `${defender.name} is felled!`);
    if (attacker.side === 'player') battle.stats.kills++;
    sfx.death();
  }
  return { hit: true, killed, forecast: f };
}

function resolveAttack(attacker, defender, opts = {}) {
  const res = strike(attacker, defender, opts);
  if (res.hit && !res.killed && res.forecast.counter && !opts.noCounter) {
    setTimeout(() => {
      if (defender.alive && attacker.alive) {
        pushLog(game.battle, `${defender.name} counters!`);
        strike(defender, attacker, { noCounter: true });
      }
    }, 420);
  }
  return res;
}

function resolveNova(caster, cx, cy) {
  const battle = game.battle;
  const c = tileCentre(cx, cy);
  battle.effects.push({ kind: 'ring', x: c.cx, y: c.cy, t: 0, life: 0.55, color: '#ffb84a' });
  burst(battle, c.cx, c.cy, '#ffb84a', 34, 160);
  battle.shake = 8;
  sfx.nova();
  pushLog(battle, `${caster.name} unleashes Ember Nova!`);
  for (const t of novaTiles(cx, cy)) {
    const victim = battle.units.find((u) => u.alive && u.x === t.x && u.y === t.y &&
      u.side !== caster.side);
    if (victim) strike(caster, victim, { power: t.power, noCounter: true });
  }
}

function resolveHeal(cleric, ally) {
  const battle = game.battle;
  const amount = Math.min(14, ally.maxHp - ally.hp);
  ally.hp += amount;
  const c = tileCentre(ally.x, ally.y);
  addFloater(battle, c.cx, c.cy - 38, `+${amount}`, '#8aff9a', true);
  burst(battle, c.cx, c.cy - 12, '#8aff9a', 18, 70);
  pushLog(battle, `${cleric.name} mends ${ally.name} for ${amount} HP.`);
  sfx.heal();
}

// --- player activation -------------------------------------------------

function abilityTargets(active) {
  const battle = game.battle;
  const kind = CLASSES[active.cls].ability.kind;
  if (kind === 'heal') {
    return battle.units.filter((u) => u.alive && u.side === 'player' &&
      manhattan(active, u) <= 3 && u.hp < u.maxHp);
  }
  if (kind === 'backstab') {
    return battle.units.filter((u) => u.alive && u.side === 'enemy' &&
      manhattan(active, u) <= 4);
  }
  if (kind === 'nova') {
    return battle.units.filter((u) => u.alive && u.side === 'enemy' &&
      manhattan(active, u) <= 2);
  }
  const extra = kind === 'longshot' ? 2 : 0;
  return attackableFrom(battle.grid, battle.units, active, active, extra);
}

function refreshTargets() {
  const battle = game.battle;
  const active = activeUnit(battle);
  battle.targets = battle.abilityMode
    ? abilityTargets(active)
    : attackableFrom(battle.grid, battle.units, active, active);
}

function moveActiveTo(dest) {
  const battle = game.battle;
  const active = activeUnit(battle);
  const node = battle.reach.get(key(dest.x, dest.y));
  if (!node) return false;
  battle.pendingDest = dest;
  if (node.path.length > 1) {
    battle.phase = 'anim';
    battle.anim = {
      unitId: active.id, path: node.path, seg: 0, t: 0,
      px: tileCentre(active.x, active.y).cx, py: tileCentre(active.x, active.y).cy,
      after: () => {
        active.x = dest.x; active.y = dest.y;
        battle.phase = 'act';
        battle.abilityMode = false;
        refreshTargets();
      },
    };
    sfx.move();
  } else {
    battle.phase = 'act';
    battle.abilityMode = false;
    refreshTargets();
  }
  return true;
}

function confirmTarget(target) {
  const battle = game.battle;
  const active = activeUnit(battle);
  const kind = CLASSES[active.cls].ability.kind;
  if (battle.abilityMode && kind === 'heal') {
    resolveHeal(active, target);
    battle.phase = 'anim';
    setTimeout(endActivation, 650);
    return;
  }
  if (battle.abilityMode && kind === 'nova') {
    resolveNova(active, target.x, target.y);
    battle.phase = 'anim';
    setTimeout(endActivation, 750);
    return;
  }
  // Single-target strike: first click forecasts, second confirms.
  if (battle.phase !== 'forecast' || battle.pendingTarget !== target) {
    battle.pendingTarget = target;
    battle.phase = 'forecast';
    const opts = abilityOpts(active);
    battle.forecast = forecast(battle.grid, active, target, opts);
    sfx.select();
    return;
  }
  const opts = abilityOpts(active);
  if (battle.abilityMode && kind === 'backstab') {
    // Teleport to a free tile beside the target, then crit.
    const spots = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dy]) => ({ x: target.x + dx, y: target.y + dy }))
      .filter((p) => p.x >= 0 && p.y >= 0 && p.x < 12 && p.y < 9 &&
        battle.grid[p.y][p.x] !== 'W' &&
        !battle.units.some((u) => u.alive && u.x === p.x && u.y === p.y));
    if (spots.length) {
      const c = tileCentre(active.x, active.y);
      burst(battle, c.cx, c.cy - 10, '#5fc4c9', 20, 90);
      active.x = spots[0].x; active.y = spots[0].y;
      const c2 = tileCentre(active.x, active.y);
      burst(battle, c2.cx, c2.cy - 10, '#5fc4c9', 20, 90);
    }
  }
  resolveAttack(active, target, opts);
  battle.phase = 'anim';
  battle.targets = [];
  setTimeout(endActivation, 800);
}

function abilityOpts(active) {
  if (!game.battle.abilityMode) return {};
  const ab = CLASSES[active.cls].ability;
  if (ab.kind === 'stun') return { power: ab.power, stun: true };
  if (ab.kind === 'longshot') return { power: ab.power, noCounter: true };
  if (ab.kind === 'backstab') return { power: ab.power, crit: true, noCounter: true };
  return {};
}

// --- enemy activation --------------------------------------------------

function runEnemyTurn() {
  const battle = game.battle;
  const active = activeUnit(battle);
  const action = chooseEnemyAction(battle.grid, battle.units, active);
  if (!action) { endActivation(); return; }
  const dest = action.dest;
  const finish = () => {
    active.x = dest.x; active.y = dest.y;
    if (action.target && action.target.alive &&
        inRange(battle.grid, active, active, action.target)) {
      resolveAttack(active, action.target);
      setTimeout(endActivation, 850);
    } else {
      pushLog(battle, `${active.name} advances.`);
      setTimeout(endActivation, 380);
    }
  };
  if (dest.path.length > 1) {
    battle.phase = 'anim';
    battle.anim = {
      unitId: active.id, path: dest.path, seg: 0, t: 0,
      px: tileCentre(active.x, active.y).cx, py: tileCentre(active.x, active.y).cy,
      after: finish,
    };
    sfx.move();
  } else finish();
}

// --- input -------------------------------------------------------------

function onTileClick(tile) {
  const battle = game.battle;
  if (!battle || battle.outcome) return;
  const active = activeUnit(battle);
  if (!active || active.side !== 'player') return;
  battle.cursor = tile;
  const clicked = battle.units.find((u) => u.alive && u.x === tile.x && u.y === tile.y);
  if (battle.phase === 'move') {
    if (clicked && clicked.side === 'enemy') { game.inspect = clicked; sfx.select(); return; }
    if (battle.reach.has(key(tile.x, tile.y))) moveActiveTo(tile);
    return;
  }
  if (battle.phase === 'act' || battle.phase === 'forecast') {
    if (clicked && battle.targets.includes(clicked)) { confirmTarget(clicked); return; }
    if (battle.abilityMode && CLASSES[active.cls].ability.kind === 'nova' &&
        manhattan(active, tile) <= 2) {
      resolveNova(active, tile.x, tile.y);
      battle.phase = 'anim';
      setTimeout(endActivation, 750);
      return;
    }
    if (clicked) game.inspect = clicked;
  }
}

canvas.addEventListener('mousemove', (e) => {
  const r = canvas.getBoundingClientRect();
  const mx = (e.clientX - r.left) * (1280 / r.width);
  const my = (e.clientY - r.top) * (720 / r.height);
  if (game.battle) game.battle.hover = pxToTile(mx, my);
});

canvas.addEventListener('click', (e) => {
  const r = canvas.getBoundingClientRect();
  const mx = (e.clientX - r.left) * (1280 / r.width);
  const my = (e.clientY - r.top) * (720 / r.height);
  if (game.screen === 'title') { beginBattle(); return; }
  if (game.screen === 'campaignWon' || game.screen === 'campaignLost') {
    game.campaign = newCampaign();
    game.campaignStats = { dealt: 0, taken: 0, kills: 0, rounds: 0 };
    game.screen = 'title';
    return;
  }
  if (game.screen === 'upgrade') {
    const hit = game.upgradeRects.find((u) =>
      mx >= u.x && mx <= u.x + u.w && my >= u.y && my <= u.y + u.h);
    if (hit) pickUpgrade(hit.upgrade);
    return;
  }
  const battle = game.battle;
  if (battle && battle.ui) {
    const btn = battle.ui.buttons.find((b) =>
      mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h);
    if (btn) { pressAction(btn.id); return; }
  }
  const tile = pxToTile(mx, my);
  if (tile) onTileClick(tile);
});

function pickUpgrade(upgrade) {
  applyUpgrade(game.campaign, upgrade);
  game.campaign.battleIndex++;
  sfx.heal();
  beginBattle();
  banner(game.battle.map.name, game.battle.map.objective);
}

function pressAction(id) {
  const battle = game.battle;
  const active = activeUnit(battle);
  if (!active || active.side !== 'player') return;
  if (battle.phase === 'move' && id === 'wait') {
    moveActiveTo({ x: active.x, y: active.y });
    return;
  }
  if (battle.phase !== 'act' && battle.phase !== 'forecast') return;
  if (id === 'wait') {
    pushLog(battle, `${active.name} waits.`);
    battle.phase = 'anim';
    setTimeout(endActivation, 300);
  } else if (id === 'ability') {
    battle.abilityMode = true;
    battle.phase = 'act';
    refreshTargets();
    sfx.select();
  } else if (id === 'attack') {
    battle.abilityMode = false;
    battle.phase = 'act';
    refreshTargets();
    sfx.select();
  }
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'm') { game.muted = !isMuted(); setMuted(game.muted); return; }
  if (game.screen === 'title' && (k === 'enter' || k === ' ')) { beginBattle(); return; }
  if ((game.screen === 'campaignWon' || game.screen === 'campaignLost') && k === 'enter') {
    game.campaign = newCampaign();
    game.campaignStats = { dealt: 0, taken: 0, kills: 0, rounds: 0 };
    game.screen = 'title';
    return;
  }
  if (game.screen === 'upgrade' && ['1', '2', '3'].includes(k)) {
    pickUpgrade(game.draft[Number(k) - 1]);
    return;
  }
  const battle = game.battle;
  if (!battle || game.screen !== 'battle') return;
  const active = activeUnit(battle);
  if (k === 'tab') {
    e.preventDefault();
    const alive = battle.units.filter((u) => u.alive);
    const idx = game.inspect ? alive.indexOf(game.inspect) : -1;
    game.inspect = alive[(idx + 1) % alive.length];
    battle.cursor = { x: game.inspect.x, y: game.inspect.y };
    return;
  }
  if (!active || active.side !== 'player') return;
  const dirs = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
                 arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (dirs[k] && battle.cursor) {
    e.preventDefault();
    battle.cursor = {
      x: Math.max(0, Math.min(11, battle.cursor.x + dirs[k][0])),
      y: Math.max(0, Math.min(8, battle.cursor.y + dirs[k][1])),
    };
    battle.hover = battle.cursor;
  } else if (k === 'enter' && battle.cursor) {
    onTileClick(battle.cursor);
  } else if (k === ' ') {
    e.preventDefault();
    pressAction('wait');
  } else if (k === '1') {
    pressAction('ability');
  } else if (k === '2') {
    pressAction('attack');
  } else if (k === 'escape') {
    if (battle.phase === 'forecast') { battle.phase = 'act'; battle.pendingTarget = null; }
    else if (battle.phase === 'act') {
      // Undo the move: back to activation start is complex; instead
      // re-open movement from the current tile is not allowed, so just
      // clear ability mode.
      battle.abilityMode = false;
      refreshTargets();
    }
  }
});

// --- main loop ---------------------------------------------------------

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  const battle = game.battle;
  if (battle) {
    if (battle.banner) {
      battle.banner.t += dt;
      if (battle.banner.t > 1.7) battle.banner = null;
    }
    battle.shake = Math.max(0, battle.shake - dt * 26);
    for (const f of battle.floaters) f.t += dt;
    battle.floaters = battle.floaters.filter((f) => f.t < f.life);
    for (const p of battle.particles) {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt;
    }
    battle.particles = battle.particles.filter((p) => p.t < p.life);
    battle.effects = (battle.effects || []).filter((e) => {
      e.t += dt;
      if (e.vx) { e.x += e.vx * dt; e.y += e.vy * dt; }
      return e.t < e.life;
    });
    if (battle.anim) {
      const anim = battle.anim;
      anim.t += dt * 5.2;
      const path = anim.path;
      const seg = Math.min(path.length - 2, Math.floor(anim.t));
      const frac = Math.min(1, anim.t - seg);
      const a = tileCentre(path[seg].x, path[seg].y);
      const b = tileCentre(path[seg + 1].x, path[seg + 1].y);
      anim.px = a.cx + (b.cx - a.cx) * frac;
      anim.py = a.cy + (b.cy - a.cy) * frac - Math.sin(frac * Math.PI) * 7;
      if (anim.t >= path.length - 1) {
        const after = anim.after;
        battle.anim = null;
        after && after();
      }
    }
    if (game.screen === 'battle' && !battle.outcome && battle.phase === 'move') {
      const active = activeUnit(battle);
      if (active && active.side === 'enemy') {
        game.aiTimer -= dt;
        if (game.aiTimer <= 0) runEnemyTurn();
      }
    }
  }
  if (game.screen === 'title') drawTitle(ctx, game, time);
  else if (game.screen === 'upgrade') drawUpgrade(ctx, game, time);
  else if (game.screen === 'campaignWon' || game.screen === 'campaignLost') drawEnd(ctx, game, time);
  else drawBattle(ctx, battle, game, time);
  requestAnimationFrame(frame);
}

// Deterministic screenshot scenes (?shot=cover|forecast|nova|victory).
const params = new URLSearchParams(location.search);
if (params.get('shot')) {
  setupShot(game, params.get('shot'), { beginBattle, startActivation, banner });
  window.__shotReady = true;
}
requestAnimationFrame(frame);

})();
