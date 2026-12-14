// Emberfall Banner — logic tests for the pure rules module.
// Run: node tools/test.mjs
import { readFileSync } from 'node:fs';
globalThis.window = globalThis;
for (const f of ['data', 'rules', 'state']) {
  (0, eval)(readFileSync(new URL(`../game/src/${f}.js`, import.meta.url), 'utf8'));
}
const { MAPS, SQUAD } = window.EB.data;
const {
  makeUnit, reachableTiles, rangeBand, inRange, forecast,
  initiativeOrder, battleOutcome, chooseEnemyAction, novaTiles, key,
} = window.EB.rules;
const { newCampaign, startBattle, advanceTurn, draftUpgrades, applyUpgrade } = window.EB.state;

let pass = 0, fail = 0;
function ok(cond, name) {
  if (cond) { pass++; } else { fail++; console.log('FAIL:', name); }
}

const grid = MAPS[0].grid;
const knight = makeUnit('knight', 'K', 'player', 1, 4);
const archer = makeUnit('archer', 'A', 'player', 0, 3);
const brute = makeUnit('brute', 'B', 'enemy', 8, 4);
const hexer = makeUnit('hexer', 'H', 'enemy', 10, 4);
const units = [knight, archer, brute, hexer];

// Movement flood-fill respects terrain cost and water.
const reach = reachableTiles(grid, units, knight);
ok(reach.has(key(1, 4)), 'start tile reachable');
ok(reach.has(key(4, 4)), 'knight reaches toward bridge within MOVE 4 (forest costs 2)');
ok(!reach.has(key(7, 4)), 'river tile is not enterable');
ok(!reach.has(key(11, 4)), 'far side out of one move');
const path = reach.get(key(4, 4)).path;
ok(path[0].x === 1 && path[path.length - 1].x === 4, 'path endpoints correct');

// Enemies block, allies pass through but cannot be stopped on.
const blocker = makeUnit('raider', 'R', 'enemy', 2, 4);
const ally = makeUnit('rogue', 'S', 'player', 1, 5);
const reach2 = reachableTiles(grid, [knight, blocker, ally], knight);
ok(!reach2.has(key(2, 4)), 'enemy tile blocked');
ok(!reach2.has(key(1, 5)), 'cannot stop on ally');
ok(reach2.has(key(1, 6)), 'can pass through ally');

// Range bands and hill bonus.
ok(rangeBand(grid, archer)[1] === 3, 'archer base range 3');
ok(rangeBand(grid, archer, 1, 3)[1] === 4, 'hill extends archer range to 4');
ok(rangeBand(grid, knight, 1, 3)[1] === 1, 'melee gets no hill bonus');
ok(!inRange(grid, archer, archer, makeUnit('raider', 'x', 'enemy', 1, 3)),
  'archer cannot shoot adjacent (min range 2)');

// Forecast: terrain defence, avoid, mage armour piercing, counters.
const inForest = makeUnit('raider', 'F', 'enemy', 4, 1); // forest tile map1? (4,1)='.'
const onFort = makeUnit('brute', 'T', 'enemy', 10, 4);
const fPlain = forecast(grid, knight, brute);
const fFort = forecast(grid, knight, onFort);
ok(fFort.dmg < fPlain.dmg, 'fort reduces forecast damage');
ok(fFort.hit < fPlain.hit, 'fort avoid reduces hit chance');
const mage = makeUnit('mage', 'M', 'player', 9, 4);
const fMage = forecast(grid, mage, brute);
ok(fMage.dmg >= 13 - Math.floor((4 + 0) / 2), 'mage pierces half armour');
const fRanged = forecast(grid, archer, hexer);
ok(fRanged.counter === false, 'no counter beyond defender range');
const adjacent = makeUnit('raider', 'Adj', 'enemy', 2, 4);
const fMelee = forecast(grid, knight, adjacent);
ok(fMelee.counter === true && fMelee.counterDmg > 0, 'melee defender counters');
ok(forecast(grid, knight, adjacent, { noCounter: true }).counter === false,
  'noCounter option suppresses counter');
ok(forecast(grid, knight, { ...adjacent, hp: 1 }).kills === true, 'lethal forecast flagged');

// Initiative order: speed desc, player wins ties.
const order = initiativeOrder([
  makeUnit('brute', 'Slow', 'enemy', 0, 0),
  makeUnit('rogue', 'Fast', 'player', 1, 0),
  makeUnit('raider', 'TieE', 'enemy', 2, 0),
  makeUnit('archer', 'TieP', 'player', 3, 0), // speed 8 vs raider 9
]);
ok(order[0].name === 'Fast', 'fastest acts first');
ok(order[order.length - 1].name === 'Slow', 'slowest acts last');

// Battle outcome.
ok(battleOutcome([knight]) === 'victory', 'no foes = victory');
ok(battleOutcome([brute]) === 'defeat', 'no squad = defeat');
ok(battleOutcome([knight, brute]) === null, 'both sides alive = undecided');

// Enemy AI attacks when it can, closes distance when it cannot.
const aiBrute = makeUnit('brute', 'AI', 'enemy', 6, 4);
const aiTarget = makeUnit('cleric', 'C', 'player', 5, 4);
const act1 = chooseEnemyAction(grid, [aiBrute, aiTarget], aiBrute);
ok(act1.target === aiTarget, 'AI attacks adjacent cleric');
const farBrute = makeUnit('brute', 'Far', 'enemy', 10, 4);
const act2 = chooseEnemyAction(MAPS[1].grid, [farBrute, aiTarget], farBrute);
ok(act2.target === null && act2.dest.x < 11, 'AI closes distance when out of reach');

// Nova splash shape.
const nova = novaTiles(5, 4);
ok(nova.length === 5 && nova[0].power === 1 && nova[1].power === 0.5, 'nova centre + ring');
ok(novaTiles(0, 0).length === 3, 'nova clips at map edge');

// Campaign flow: battle starts, turns advance, upgrades apply.
const campaign = newCampaign();
const battle = startBattle(campaign);
ok(battle.units.filter((u) => u.side === 'player').length === SQUAD.length, 'squad deployed');
ok(battle.units.filter((u) => u.side === 'enemy').length === MAPS[0].foes.length, 'foes deployed');
ok(battle.order.length === battle.units.length, 'initiative covers all units');
let guard = 0;
while (battle.round < 2 && guard++ < 40) advanceTurn(battle, {});
ok(battle.round === 2, 'turns wrap into round 2');
const draft = draftUpgrades(() => 0.1);
ok(draft.length === 3 && new Set(draft.map((d) => d.id)).size === 3, 'draft offers 3 distinct upgrades');
applyUpgrade(campaign, draft[0]);
ok(Object.values(campaign.bonuses).some((v) => v > 0), 'upgrade changes squad bonuses');

// Every map is well-formed.
for (const map of MAPS) {
  ok(map.grid.length === 9 && map.grid.every((r) => r.length === 12), map.name + ' grid 12x9');
  ok(map.spawns.length === 5, map.name + ' five spawns');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
