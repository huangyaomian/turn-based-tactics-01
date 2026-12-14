(function () {
const { COLS, ROWS, TERRAIN, CLASSES } = window.EB.data;
// Emberfall Banner — pure tactics rules: movement flood-fill, attack
// ranges, damage forecast, initiative order and the enemy AI's choice.
// No DOM, no canvas: tools/test.mjs imports this file directly in Node.


const key = (x, y) => x + ',' + y;
const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const terrainAt = (grid, x, y) => TERRAIN[grid[y][x]];

let nextId = 1;
function makeUnit(cls, name, side, x, y, bonus = {}) {
  const c = CLASSES[cls];
  return {
    id: nextId++, cls, name, side, x, y,
    hp: c.hp + (bonus.hp || 0), maxHp: c.hp + (bonus.hp || 0),
    atk: c.atk + (bonus.atk || 0), def: c.def + (bonus.def || 0),
    move: c.move + (bonus.move || 0), speed: c.speed,
    stunned: false, alive: true,
  };
}

// Dijkstra flood-fill of every tile `unit` can reach this activation.
// Enemies block passage; allies can be passed through but not stopped on.
// Returns a Map key -> {x, y, cost, path:[{x,y}...]} including the start.
function reachableTiles(grid, units, unit) {
  const occupied = new Map();
  for (const u of units) if (u.alive && u.id !== unit.id) occupied.set(key(u.x, u.y), u);
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] };
  best.set(key(unit.x, unit.y), start);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const t = terrainAt(grid, x, y);
      if (t.move >= 99) continue;
      const occ = occupied.get(key(x, y));
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.cost + t.move;
      if (cost > unit.move) continue;
      const prev = best.get(key(x, y));
      if (prev && prev.cost <= cost) continue;
      const node = { x, y, cost, path: [...cur.path, { x, y }] };
      best.set(key(x, y), node);
      queue.push(node);
    }
  }
  // Cannot end on an ally's tile.
  for (const [k, node] of [...best]) {
    const occ = occupied.get(k);
    if (occ && occ.side === unit.side) best.delete(k);
    else if (!node) best.delete(k);
  }
  return best;
}

// Attack range band for a unit standing on a given tile (hills extend
// ranged weapons). Returns [min, max].
function rangeBand(grid, unit, x = unit.x, y = unit.y) {
  const [lo, hi] = CLASSES[unit.cls].range;
  const bonus = hi > 1 ? terrainAt(grid, x, y).rangeBonus : 0;
  return [lo, hi + bonus];
}

function inRange(grid, attacker, from, target, extraRange = 0) {
  const [lo, hi] = rangeBand(grid, attacker, from.x, from.y);
  const d = manhattan(from, target);
  return d >= lo && d <= hi + extraRange;
}

// Every enemy `unit` could attack if it stood on `from`, plus every ally
// it could heal (cleric ability) — the red/blue overlay tiles.
function attackableFrom(grid, units, unit, from, extraRange = 0) {
  return units.filter((u) => u.alive && u.side !== unit.side &&
    inRange(grid, unit, from, u, extraRange));
}

// The damage forecast the panel shows before you commit: expected damage,
// hit chance, crit chance, and whether the defender counters.
function forecast(grid, attacker, defender, opts = {}) {
  const power = opts.power ?? 1;
  const aTerr = terrainAt(grid, attacker.x, attacker.y);
  const dTerr = terrainAt(grid, defender.x, defender.y);
  let armour = defender.def + dTerr.def;
  if (attacker.cls === 'mage' || attacker.cls === 'hexer') armour = Math.floor(armour / 2);
  let dmg = Math.max(1, Math.round(attacker.atk * power) - armour);
  if (opts.crit) dmg = Math.round(dmg * 1.5);
  const hit = Math.max(35, Math.min(100,
    CLASSES[attacker.cls].hit - dTerr.avoid + (opts.hitBonus || 0)));
  const crit = opts.crit ? 100 : (attacker.cls === 'rogue' ? 25 : 10);
  const counter = !opts.noCounter && defender.alive &&
    inRange(grid, defender, defender, attacker);
  let counterDmg = 0, counterHit = 0;
  if (counter) {
    let aArmour = attacker.def + aTerr.def;
    if (defender.cls === 'mage' || defender.cls === 'hexer') aArmour = Math.floor(aArmour / 2);
    counterDmg = Math.max(1, defender.atk - aArmour);
    counterHit = Math.max(35, Math.min(100, CLASSES[defender.cls].hit - aTerr.avoid));
  }
  return { dmg, hit, crit, counter, counterDmg, counterHit,
           kills: dmg >= defender.hp, dTerrName: dTerr.name };
}

// Initiative: fastest first; ties go to the player, then by name so the
// order is stable and readable in the turn-order bar.
function initiativeOrder(units) {
  return units.filter((u) => u.alive).slice().sort((a, b) =>
    b.speed - a.speed ||
    (a.side === b.side ? a.name.localeCompare(b.name) : a.side === 'player' ? -1 : 1));
}

function battleOutcome(units) {
  const players = units.some((u) => u.alive && u.side === 'player');
  const foes = units.some((u) => u.alive && u.side === 'enemy');
  if (!foes) return 'victory';
  if (!players) return 'defeat';
  return null;
}

// Enemy AI: pick the activation (destination + optional target) with the
// best score — expected damage dealt, kills, healing value, terrain
// safety, and closing distance when nothing is in reach. Deterministic
// given the board, so tests can assert on it.
function chooseEnemyAction(grid, units, unit) {
  const reach = reachableTiles(grid, units, unit);
  const foes = units.filter((u) => u.alive && u.side !== unit.side);
  let best = null;
  for (const dest of reach.values()) {
    const terr = terrainAt(grid, dest.x, dest.y);
    const safety = terr.def * 1.2 + terr.avoid * 0.03;
    for (const foe of foes) {
      if (!inRange(grid, unit, dest, foe)) continue;
      const f = forecast(grid, { ...unit, x: dest.x, y: dest.y }, foe);
      let score = f.dmg * (f.hit / 100) * 2 + safety;
      if (f.kills) score += 30;
      if (foe.cls === 'cleric' || foe.cls === 'mage') score += 4;
      score -= f.counter ? f.counterDmg * (f.counterHit / 100) * 0.8 : 0;
      if (!best || score > best.score) best = { dest, target: foe, score, kind: 'attack' };
    }
    // No attack from here: value closing on the nearest foe.
    const nearest = Math.min(...foes.map((f) => manhattan(dest, f)));
    const score = safety - nearest * 1.5 - dest.cost * 0.05;
    if (!best || score > best.score) best = { dest, target: null, score, kind: 'move' };
  }
  return best;
}

// Tiles splashed by a nova centred on (cx, cy): centre full, ring half.
function novaTiles(cx, cy) {
  const tiles = [{ x: cx, y: cy, power: 1 }];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const x = cx + dx, y = cy + dy;
    if (inBounds(x, y)) tiles.push({ x, y, power: 0.5 });
  }
  return tiles;
}

window.EB.rules = { key, inBounds, manhattan, terrainAt, makeUnit, reachableTiles, rangeBand, inRange, attackableFrom, forecast, initiativeOrder, battleOutcome, chooseEnemyAction, novaTiles };
})();
