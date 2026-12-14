(function () {
const { reachableTiles, forecast, attackableFrom } = window.EB.rules;
const { addFloater, burst, draftUpgrades } = window.EB.state;
const { tileCentre } = window.EB.render;
// Emberfall Banner — deterministic ?shot= scenes for the entry
// screenshots: real game states (mid-battle move overlay, damage
// forecast, ember nova, victory upgrade draft) rendered by the game
// itself in a headless browser. Never reached in normal play.


function place(battle, name, x, y, hp) {
  const u = battle.units.find((v) => v.name === name);
  if (u) { u.x = x; u.y = y; if (hp != null) u.hp = hp; }
  return u;
}

function setActive(battle, unit) {
  battle.order = battle.units.filter((u) => u.alive)
    .sort((a, b) => (a === unit ? -1 : b === unit ? 1 : b.speed - a.speed));
  battle.turnIdx = 0;
  battle.reach = reachableTiles(battle.grid, battle.units, unit);
  battle.cursor = { x: unit.x, y: unit.y };
  battle.hover = null;
}

function setupShot(game, scene, hooks) {
  game.campaign.battleIndex = scene === 'victory' ? 0 : scene === 'nova' ? 1 : 0;
  hooks.beginBattle();
  const battle = game.battle;
  battle.banner = null;

  if (scene === 'cover') {
    // Mid-battle at the ford: knight to move, blue reach + red fringe,
    // both lines bloodied, turn order across the top of the panel.
    battle.round = 3;
    place(battle, 'Ser Brann', 5, 4, 27);
    place(battle, 'Wren', 4, 3, 22);
    place(battle, 'Odile', 4, 5, 16);
    place(battle, 'Brother Fen', 3, 6, 24);
    place(battle, 'Sable', 6, 6, 19);
    const foes = battle.units.filter((u) => u.side === 'enemy');
    foes[0].x = 8; foes[0].y = 3; foes[0].hp = 15;
    foes[1].x = 9; foes[1].y = 5; foes[1].hp = 24;
    foes[2].x = 8; foes[2].y = 4; foes[2].hp = 29;
    foes[3].x = 10; foes[3].y = 4; foes[3].hp = 20;
    foes[4].x = 9; foes[4].y = 2; foes[4].hp = 9;
    battle.log = [
      'Wren shoots Raider for 8.',
      'Brute hits Ser Brann for 7.',
      'Odile\'s Ember Nova scorches two foes!',
      'Sable crits Raider for 13!',
      '— Round 3 —',
      'Ser Brann to move: hold the bridge!',
    ];
    const knight = battle.units.find((u) => u.name === 'Ser Brann');
    setActive(battle, knight);
    battle.phase = 'move';
    battle.hover = { x: 7, y: 4 };
    game.inspect = null;
  } else if (scene === 'forecast') {
    // Archer on the hill, forecast panel open on the hexer.
    battle.round = 2;
    place(battle, 'Wren', 1, 3, 22);
    place(battle, 'Ser Brann', 5, 4, 30);
    place(battle, 'Odile', 4, 5, 20);
    place(battle, 'Brother Fen', 3, 6, 24);
    place(battle, 'Sable', 6, 5, 25);
    const foes = battle.units.filter((u) => u.side === 'enemy');
    foes[0].x = 8; foes[0].y = 3; foes[0].hp = 18;
    foes[1].x = 9; foes[1].y = 5; foes[1].hp = 24;
    foes[2].x = 8; foes[2].y = 4; foes[2].hp = 34;
    foes[3].x = 4; foes[3].y = 3; foes[3].hp = 11; // hexer in archer range
    foes[4].x = 9; foes[4].y = 2; foes[4].hp = 24;
    battle.log = [
      'Sable slips behind the Brute…',
      'Hexer blasts Odile for 9.',
      'Brother Fen mends Odile for 14 HP.',
      '— Round 2 —',
      'Wren takes the hill: +1 range!',
    ];
    const wren = battle.units.find((u) => u.name === 'Wren');
    setActive(battle, wren);
    battle.phase = 'forecast';
    battle.abilityMode = false;
    battle.targets = attackableFrom(battle.grid, battle.units, wren, wren);
    battle.pendingTarget = foes[3];
    battle.forecast = forecast(battle.grid, wren, foes[3]);
    game.inspect = foes[3];
  } else if (scene === 'nova') {
    // Battle II pinewood: mage's Ember Nova just detonated.
    battle.round = 4;
    place(battle, 'Odile', 5, 4, 14);
    place(battle, 'Ser Brann', 5, 6, 22);
    place(battle, 'Wren', 3, 5, 18);
    place(battle, 'Brother Fen', 4, 7, 24);
    place(battle, 'Sable', 7, 6, 12);
    const foes = battle.units.filter((u) => u.side === 'enemy');
    foes[0].x = 7; foes[0].y = 3; foes[0].hp = 8;
    foes[1].x = 8; foes[1].y = 5; foes[1].hp = 20;
    foes[2].x = 7; foes[2].y = 4; foes[2].hp = 19;
    foes[3].x = 9; foes[3].y = 3; foes[3].hp = 20;
    foes[4].x = 6; foes[4].y = 4; foes[4].hp = 5;
    if (foes[5]) { foes[5].x = 9; foes[5].y = 6; foes[5].hp = 42; }
    battle.log = [
      'Raider lunges at Sable for 7.',
      'Ser Brann shield-bashes the Brute: stunned!',
      '— Round 4 —',
      'Odile unleashes Ember Nova!',
    ];
    const odile = battle.units.find((u) => u.name === 'Odile');
    setActive(battle, odile);
    battle.phase = 'act';
    battle.abilityMode = true;
    battle.targets = foes.filter((f) => Math.abs(f.x - odile.x) + Math.abs(f.y - odile.y) <= 2);
    const c = tileCentre(7, 4);
    battle.effects = [{ kind: 'ring', x: c.cx, y: c.cy, t: 0.18, life: 0.9, color: '#ffb84a' }];
    burst(battle, c.cx, c.cy, '#ffb84a', 30, 150);
    for (const p of battle.particles) { p.t = 0.12; }
    addFloater(battle, tileCentre(7, 4).cx, tileCentre(7, 4).cy - 36, '12', '#ffb84a', true);
    addFloater(battle, tileCentre(6, 4).cx, tileCentre(6, 4).cy - 36, '6', '#ffb84a');
    addFloater(battle, tileCentre(7, 3).cx, tileCentre(7, 3).cy - 36, '6', '#ffb84a');
    game.inspect = odile;
  } else if (scene === 'victory') {
    // Battle I won: upgrade draft over the field.
    battle.round = 6;
    place(battle, 'Ser Brann', 8, 4, 19);
    place(battle, 'Wren', 7, 3, 22);
    place(battle, 'Odile', 7, 5, 12);
    place(battle, 'Brother Fen', 6, 6, 24);
    place(battle, 'Sable', 9, 5, 17);
    for (const f of battle.units.filter((u) => u.side === 'enemy')) {
      f.alive = false; f.hp = 0;
    }
    battle.log = ['Ash Warlord\'s raiders are broken!', 'The ford is yours.'];
    game.draft = draftUpgrades(() => 0.42);
    game.screen = 'upgrade';
  }
}

window.EB.shots = { setupShot };
})();
