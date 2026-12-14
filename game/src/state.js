(function () {
const { MAPS, SQUAD, UPGRADES } = window.EB.data;
const { makeUnit, initiativeOrder, battleOutcome } = window.EB.rules;
// Emberfall Banner — campaign and battle state: whose activation it is,
// what phase the player is in (move / act / forecast), floating combat
// text, particles, and the between-battle upgrade draft.


function newCampaign() {
  return {
    battleIndex: 0,
    bonuses: { hp: 0, atk: 0, def: 0, move: 0 },
    squadHp: null, // carried between battles; null = full
    wins: 0,
  };
}

function startBattle(campaign) {
  const map = MAPS[campaign.battleIndex];
  const units = [];
  SQUAD.forEach((s, i) => {
    const [x, y] = map.spawns[i];
    const u = makeUnit(s.cls, s.name, 'player', x, y, campaign.bonuses);
    if (campaign.squadHp && campaign.squadHp[i] != null) {
      u.hp = Math.max(1, Math.min(u.maxHp, campaign.squadHp[i] + 8)); // rest between battles
    }
    units.push(u);
  });
  for (const [cls, name, x, y, hpB, atkB] of map.foes) {
    units.push(makeUnit(cls, name, 'enemy', x, y, { hp: hpB, atk: atkB }));
  }
  return {
    map, grid: map.grid, units,
    round: 1,
    order: initiativeOrder(units),
    turnIdx: 0,
    phase: 'move', // move -> act -> forecast | ability | anim | over
    reach: null, hover: null, cursor: null,
    pendingDest: null, pendingTarget: null, abilityMode: false,
    floaters: [], particles: [], log: [`${map.name} — ${map.objective}.`],
    outcome: null, anim: null, shake: 0,
    stats: { dealt: 0, taken: 0, kills: 0, rounds: 1 },
  };
}

function activeUnit(battle) {
  return battle.order[battle.turnIdx] || null;
}

function pushLog(battle, text) {
  battle.log.push(text);
  if (battle.log.length > 40) battle.log.shift();
}

function addFloater(battle, x, y, text, color, big = false) {
  battle.floaters.push({ x, y, text, color, big, t: 0, life: big ? 1.5 : 1.1 });
}

function burst(battle, x, y, color, n = 16, speed = 90) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    battle.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      t: 0, life: 0.45 + Math.random() * 0.4, color,
      r: 2 + Math.random() * 3,
    });
  }
}

// Advance to the next living unit in initiative order; wraps into a new
// round (recomputing order, ticking fort healing and stuns) at the end.
function advanceTurn(battle, hooks) {
  const outcome = battleOutcome(battle.units);
  if (outcome) { battle.outcome = outcome; battle.phase = 'over'; return outcome; }
  for (let guard = 0; guard < 60; guard++) {
    battle.turnIdx++;
    if (battle.turnIdx >= battle.order.length) {
      battle.round++;
      battle.stats.rounds = battle.round;
      battle.order = initiativeOrder(battle.units);
      battle.turnIdx = 0;
      hooks.onRound?.(battle.round);
    }
    const u = activeUnit(battle);
    if (!u || !u.alive) continue;
    // Forts mend their garrison at the start of the holder's turn.
    const terr = battle.grid[u.y][u.x];
    if (terr === 'T' && u.hp < u.maxHp) {
      const healed = Math.min(4, u.maxHp - u.hp);
      u.hp += healed;
      hooks.onFortHeal?.(u, healed);
    }
    if (u.stunned) {
      u.stunned = false;
      hooks.onStunnedSkip?.(u);
      continue;
    }
    battle.phase = 'move';
    battle.pendingDest = null;
    battle.pendingTarget = null;
    battle.abilityMode = false;
    return null;
  }
  return null;
}

function draftUpgrades(rng = Math.random) {
  const pool = UPGRADES.slice();
  const picks = [];
  while (picks.length < 3 && pool.length) {
    picks.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  }
  return picks;
}

function applyUpgrade(campaign, upgrade) {
  if (upgrade.id === 'vigor') campaign.bonuses.hp += 6;
  if (upgrade.id === 'edge') campaign.bonuses.atk += 2;
  if (upgrade.id === 'boots') campaign.bonuses.move += 1;
  if (upgrade.id === 'aegis') campaign.bonuses.def += 1;
}

window.EB.state = { newCampaign, startBattle, activeUnit, advanceTurn, pushLog, addFloater, burst, draftUpgrades, applyUpgrade };
})();
