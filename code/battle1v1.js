/* FED-13 1v1 Battle System - battle1v1.js
 *
 * Batch 1, code worker C3. Plain JavaScript, no frameworks.
 * Built to the FED-13 DS style guide, section 4 and 4D (Diamond and Pearl
 * 1v1 battles) and the complete story, Parts 5 and 6 (prologue is Mankind
 * only, 1v1 battles on the road to Saltquay, Trial Battle 1 against
 * Maren Saltwright in the Saltquay harbor hall).
 *
 * CANVAS VERSION (fix batch, code worker C2): the battle draws inside
 * the two engine DS canvases, topScreen and bottomScreen (256x192 each,
 * scaled 2x by CSS), instead of building its own DOM block. There is no
 * .fed13-ds block, no injected CSS, no DOM plates or tokens. All sizes
 * below are canvas pixels, which are the old 512x384 DOM sizes halved,
 * so the on-screen look at 2x display scale is unchanged.
 *
 * Layout: top screen holds the battle action, foe top right with its info
 * plate top left, player bottom left with its info plate bottom right.
 * Bottom screen holds the commands: a dark message box on the left and
 * a 2x2 command grid on the right. Move selection shows name, type and
 * PP, plus a Back option. HP bars follow the Gen IV color rules: green
 * above 52.1 percent, yellow at 52.1 percent down to above 20.8 percent,
 * red at 20.8 percent and below. HP drains slowly, with a 0.5 second
 * pause after the attack animation. Front sprite uses a 2-pose idle bob,
 * back sprite gets an entrance movement, then holds mostly still with a
 * small bob. Every effect is shake plus flash plus a projectile or
 * particle burst.
 *
 * Card battle system look: two cream stat plates, two circular sprite
 * tokens (foe green 118px top right, mine gold 104px bottom left, in old
 * DOM pixels; 59px and 52px on the 256x192 canvas), and a bottom command
 * strip with a dark message box on the left and a 2x2 command grid on
 * the right.
 *
 * Names used here: Mankind, Bondkin, Wildlife. The catch item is the
 * Snare Orb. The prompt reads "What will [Wildlife] do?"
 * The Gilded Voice sits above The Thirteen as the 14th. The king is King Malachar Duskspire. The 5 core Bondkin are Elf,
 * Puffkin, Elderkin, Harefolk and Drakescale. Elf is #001, Totem Spirit
 * Starwarden.
 *
 * All art paths are relative: assets/<filename>.
 *
 * Use: FED13.battle1v1.startBattle(config, onEnd)
 *   config.player: { name, gender: "boy" or "girl", wildlife: {...},
 *                    bondkin: [...], bag: {...} }
 *   config.player.wildlife: { species: "Whelp", level, hp, maxHp,
 *                    xp, xpNext, moves: ["Tackle", "Ember"] }
 *   config.player.leadBondkin: { name: "Aelindra", bloodline: "Elf",
 *                    level, hp, maxHp, xp, xpNext, moves, pp } when
 *                    party[0] is a Bondkin; she leads the battle as
 *                    herself instead of falling back to Whelp.
 *   config.foe: { species: "Ghoul", level, hp, maxHp, moves: [...],
 *                  isWild: true, trainerName: "Maren Saltwright",
 *                  displayName: "Maren Saltwright" }
 *   config.scriptedLoss: { turn: 3 } for an unwinnable battle that
 *                  ends in a scripted loss on that foe attack count, no XP gained
 *   config.resetSpeed: true forces 1x for this battle (Trial Battles,
 *                  Elite Four, Champion, Crown Trial); the remembered
 *                  speed returns after the battle ends
 *   config.battleKind: 'trial' | 'elite' | 'eliteFour' | 'champion' |
 *                  'crown' | 'crownTrial', same 1x force as resetSpeed
 *   config.firstBattle: true forces 1x for the first battle of the game
 *   Battle Fast Forward: a 1x / 2x / 4x button at the top right of the
 *   top canvas, cycled with one tap or FED13.press('speed'). Speed is
 *   remembered between battles in FED13.state.battleSpeed (saved with
 *   the game) and resets to 1x for the first battle, the cold open
 *   scripted loss, and any battle passed resetSpeed or battleKind
 *   above. See the Fast Forward block in the helpers section.
 *   config.environment: "grass", "mountain", "harbor" or "hall"
 *   onEnd(result): result.outcome is "win", "lose", "fled" or "caught".
 *   result also carries the updated player state, xp gained, level ups,
 *   and the caught species when one was caught.
 *
 * Input: FED13.battle1v1.handlePress(action) takes the engine press
 * actions (up, down, left, right, confirm, cancel, menu, start). The
 * engine forwards FED13.press to handlePress while a battle is active
 * (see the engine hook in engine.js), so the page on-screen buttons and
 * the keyboard work through the engine path. Tapping a command, move,
 * item or Bondkin on the bottom canvas works too. F, B and R keys are
 * still shortcuts for Fight, Bag and Run.
 *
 * If engine.js has not loaded yet, this file creates window.FED13 itself
 * so the battle still runs standalone, as long as the two engine
 * canvases (topScreen and bottomScreen) exist on the page.
 */
(function () {
  'use strict';

  var root = (typeof window !== 'undefined') ? window : this;
  root.FED13 = root.FED13 || {};
  var FED13 = root.FED13;

  /* ---------------- canvas size and layout ----------------
   * All numbers are 256x192 canvas pixels: the old 512x384 DOM sizes
   * halved, so the 2x display look is unchanged. */

  var W = 256;
  var H = 192;

  /* V77 STORAGE: one item type holds at most 1,098 (Pokemon bag 999
   * plus FFTA 99, Git-FED Dec 2 ~23:05 EST). Same design number as
   * engine.js ITEM_MAX. Battles only spend items, so the clamp here
   * guards the win and flee write-backs; loadGame clamps the rest. */
  var ITEM_MAX = 1098;
  function clampItemCount(n) {
    if (typeof n !== 'number' || isNaN(n)) { return 0; }
    return Math.max(0, Math.min(ITEM_MAX, Math.floor(n)));
  }

  /* Top screen. DS layout: sprites stand large on the field, no
   * token discs. Foe upper right, player lower left, Pokemon
   * Diamond and Pearl style. */
  var FOE_PLATE = { x: 7, y: 7, w: 108, h: 32 };
  var FOE_TOKEN = { x: 168, y: 12, d: 76 };
  var MY_TOKEN = { x: 6, y: 108, d: 76 };
  var MY_PLATE = { x: 141, y: 137, w: 108, h: 48 };
  /* V147 D2: player token matches foe size (d 76, y 108 so the
   * bottom stays at 184). At d 68 the near back sprite rendered
   * smaller than the far foe, inverted DS perspective. */

  /* Bottom screen. V23 MENU STRIP: the command menu is a horizontal
   * strip in the bottom band (y 152-190), the same treatment the
   * grid menu got in grid.js openMenu, so it covers 0% of the field
   * instead of the old 108x178 right column (39.1% of the bottom
   * screen). The message box ends at y 147 so the strip never
   * covers it, and the move/bag/Bondkin panels live in the right
   * column above the strip (PANEL_BOX, 108x140). V28: MSG_BOX.h
   * is the maximum now; drawBottom shrinks it to fit the text
   * (64 to 140 px) each frame. */
  var MSG_BOX = { x: 7, y: 7, w: 128, h: 140 };
  var GRID_BOX = { x: 7, y: 152, w: 242, h: 38 };
  var PANEL_BOX = { x: 141, y: 7, w: 108, h: 140 };

  /* ---------------- assets ---------------- */

  var ASSET = 'assets/';
  function asset(name) { return ASSET + name; }

  /* OV3 (Phase B): grass and harbor backgrounds are ov3 art.
   * Mountain and hall keep the old files, no ov3 art exists for them. */
  var BACKGROUNDS = {
    grass: 'ov3_battle_bg_grass.png',
    mountain: 'bg_mountain.png',
    harbor: 'ov3_battle_bg_harbor.png',
    hall: 'bg_hall.png'
  };
  var BACKGROUND_ALIASES = {
    forest: 'grass', field: 'grass', meadow: 'grass', route: 'grass',
    cave: 'mountain', peak: 'mountain', road: 'grass',
    town: 'harbor', port: 'harbor', saltquay: 'harbor',
    league: 'hall', guild: 'hall', palace: 'hall'
  };
  function backgroundFor(env) {
    var key = String(env || 'grass').toLowerCase();
    if (BACKGROUNDS[key]) { return asset(BACKGROUNDS[key]); }
    if (BACKGROUND_ALIASES[key]) { return asset(BACKGROUNDS[BACKGROUND_ALIASES[key]]); }
    return asset(BACKGROUNDS.grass);
  }

  /* ---------------- moves ---------------- */

  /* V13: every move carries a desc, a complete sentence for the
   * move card. text stays the short narration fragment the battle
   * message uses ("Whelp charges straight in! Tackle!"), so the
   * card reads as a full sentence while the spoken line is
   * unchanged. descs are kept under 42 chars so they wrap to two
   * lines in the 84 px card sub slot. V75C F5: the wrap was 92 px,
   * flush to the card edge; 84 px leaves right padding. */
  var MOVES = {
    'Tackle':   { name: 'Tackle',   type: 'Normal', power: 40, pp: 35, maxPp: 35, fx: 'fx_slash.png', text: 'charges straight in', desc: 'The user charges in and slams the foe.' },
    'Ember':    { name: 'Ember',    type: 'Fire',   power: 40, pp: 25, maxPp: 25, fx: 'fx_ember.png',  text: 'spits small embers', desc: 'The user spits embers that burn the foe.' },
    'Leaf Cut': { name: 'Leaf Cut', type: 'Grass',  power: 45, pp: 30, maxPp: 30, fx: 'fx_leaf.png', text: 'slashes with a sharp leaf', desc: 'The user slashes with a sharp leaf.' },
    'Gust':     { name: 'Gust',     type: 'Flying', power: 40, pp: 35, maxPp: 35, fx: 'fx_gust.png', text: 'whips up a sharp gust', desc: 'The user whips up a sharp cutting gust.' },
    /* V43 ANIM: Tidal Crush finally has its own water art,
     * fx_tide.png, generated in the DS style, so it no longer
     * borrows the blue fx_blizzard image. */
    'Tidal Crush': { name: 'Tidal Crush', type: 'Dark', power: 40, pp: 25, maxPp: 25, fx: 'fx_tide.png', text: 'calls a crushing tide', desc: 'The user calls a crushing tide.' }
  };

  /* V12 1v1 POLISH: type chip colors for the richer move cards. Dark
   * text never sits on these chips, white type text does. */
  var TYPE_COLORS = {
    Fire: '#e25822', Grass: '#3fae4a', Flying: '#5a9ecf', Normal: '#8a8a7a',
    Ghost: '#7a5aa8', Dark: '#4a3a5a', Dragon: '#5a6ad0'
  };

  /* COLD OPEN POLISH (adv-coldopen): presentation only. Maren
   * Saltwright, Pisces of the 12, Realm Map member. The turn 3 loss
   * cinematic plays from this spec: white flash, her portrait on
   * screen, her farewell lines, slow fade to black. Damage rules,
   * the no win guard, and the no catch rule belong to the cold open
   * battle worker (C1). This file only stages the loss. */
  var COLD_OPEN = {
    scriptedLossTurn: 3,
    member: 'Maren Saltwright',
    sign: 'Pisces',
    portrait: 'p_maren.png',
    battleSprite: 'b_maren_front.png',
    gridSprite: 'g_maren.png',
    banner: 'map_realm.png',
    lossLines: [
      'Maren Saltwright does not even look tired. The defense line is broken.',
      'Down. All of you, down. I did not even have to try.',
      'I had fun, little defenders. Real fun. I will return again in one year. But this time I will not give you a second chance at defeating me. Train. Pray. It will not matter.'
    ]
  };

  var TYPE_CHART = {
    Fire:   { Fire: 0.5, Grass: 2, Flying: 1, Normal: 1, Ghost: 1, Dark: 1, Dragon: 0.5 },
    Grass:  { Fire: 0.5, Grass: 0.5, Flying: 0.5, Normal: 1, Ghost: 1, Dark: 1, Dragon: 0.5 },
    Flying: { Fire: 1, Grass: 2, Flying: 1, Normal: 1, Ghost: 1, Dark: 1, Dragon: 1 },
    Normal: { Fire: 1, Grass: 1, Flying: 1, Normal: 1, Ghost: 0, Dark: 1, Dragon: 1 },
    Ghost:  { Fire: 1, Grass: 1, Flying: 1, Normal: 0, Ghost: 2, Dark: 0.5, Dragon: 1 },
    Dark:   { Fire: 1, Grass: 1, Flying: 1, Normal: 1, Ghost: 2, Dark: 0.5, Dragon: 1 }
  };
  function effectiveness(moveType, targetTypes) {
    var mult = 1;
    var row = TYPE_CHART[moveType] || {};
    for (var i = 0; i < targetTypes.length; i++) {
      var m = row[targetTypes[i]];
      if (typeof m === 'number') { mult *= m; }
    }
    return mult;
  }

  /* ---------------- Wildlife species ---------------- */

  var SPECIES = {
    Whelp:     { file: 'b_whelp_front.png',     back: 'b_whelp_back.png',     types: ['Fire'],          baseHp: 22, speed: 12, moves: ['Tackle', 'Ember'] },
    Puk:       { file: 'b_puk_front.png',       back: 'b_puk_back.png',       types: ['Flying', 'Dragon'], baseHp: 20, speed: 16, moves: ['Tackle', 'Gust'] },
    Mandragora:{ file: 'b_mandragora_front.png',back: 'b_mandragora_back.png', types: ['Grass'],         baseHp: 24, speed: 8,  moves: ['Tackle', 'Leaf Cut'] },
    Ghoul:     { file: 'b_ghoul_front.png',     back: 'b_ghoul_back.png',     types: ['Ghost', 'Dark'], baseHp: 20, speed: 10, moves: ['Tackle', 'Gust'] },
    Slime:     { file: 'b_slime_front.png',     back: 'b_slime_back.png',     types: ['Normal'],        baseHp: 26, speed: 6,  moves: ['Tackle'] },
    Goblin:    { file: 'b_goblin_front.png',    back: 'b_goblin_back.png',    types: ['Dark'],          baseHp: 22, speed: 11, moves: ['Tackle', 'Ember'] },
    /* COLD OPEN: Maren Saltwright, Pisces of the 12, Realm Map
     * member. Far stronger than any defender. Only ever fought in the
     * scripted loss cold open (and Trial Battle 1, later). File
     * b_maren_front.png exists in assets. */
    Maren:     { file: 'b_maren_front.png',     back: 'b_maren_back.png',     types: ['Dark'],          baseHp: 90, speed: 30, moves: ['Tidal Crush'] },
    /* V99 SPRITE-BACKS: Wisp had no SPECIES entry (never a battler in
     * the story: friendly, never caught, never battled), so a staged
     * Wisp fell through to the Whelp fallback. Wisp is added here
     * with its real front and back files so it can be staged as a
     * battler like every other species. Types Fire, a flame wisp.
     * Not added to WILDLIFE_LV1_BASE, so its max HP uses the
     * spec.baseHp + level * 2 fallback; the grid copy stays untouched. */
    Wisp:      { file: 'b_wisp_front.png',      back: 'b_wisp_back.png',      types: ['Fire'],          baseHp: 20, speed: 14, moves: ['Tackle', 'Ember'] },
    /* COLD OPEN: the cold open defender. Mankind, one of the
     * defense line, fought before creation, so there is no egg, no
     * starter Wildlife and no Bondkin yet. The Defender is the one
     * 1v1 battler that legitimately shows the trainer back sprite:
     * its own species file is b_trainer_boy_back.png, and the draw
     * path keeps the trainer image for it alone. Every other
     * Wildlife battler draws its own sprite. Basic strikes only.
     * Maren shrugs them off in scripted loss mode. */
    Defender:  { file: 'b_trainer_boy_back.png', types: ['Normal'],       baseHp: 24, speed: 10, moves: ['Tackle', 'Ember'] }
  };

  /* ---------------- V38 CANONICAL MAX HP (M3/L2) ----------------
   * One Whelp, one max HP, in grid, party and 1v1. The three modules
   * each derived it differently: grid used a flat 36 for Whelp,
   * the party record used 12 at Lv 1 plus 4 per level up, and 1v1
   * used baseHp + level * 2 (32 at Lv 5). The party scale is the
   * ground truth, because the hatch sets Lv 1 to 12 and the level
   * up rule below already adds 4 per level. Canonical formula for
   * every species and bloodline: maxHp = lv1Base + 4 * (level - 1).
   * Lv 1 bases: Whelp 12 (the hatch), Puk 10, Mandragora 14, Ghoul
   * 10, Slime 16, Goblin 12, Defender 14, Maren 74 (90 at Lv 5, the
   * grid Maren HP). Bondkin Lv 1 bases are their party Lv 5 HP
   * minus 16, so Elf 34, Puffkin 38, Elderkin 42, Harefolk 30 and
   * Drakescale 40 at Lv 5 are unchanged. Grid.js carries the same
   * tables and formula; the two copies must stay identical. */
  var WILDLIFE_LV1_BASE = { Whelp: 12, Puk: 10, Mandragora: 14, Ghoul: 10, Slime: 16, Goblin: 12, Defender: 14, Maren: 74 };
  var BONDKIN_LV1_BASE = { Elf: 18, Puffkin: 22, Elderkin: 26, Harefolk: 14, Drakescale: 24 };
  /* V98: resolve a table key without caring about case. A species
   * arrives in both cases: the party record carries 'Whelp' but
   * starterWildlifeName() returns the egg id 'whelp', so the old
   * case-sensitive lookup fell through to the Whelp fallback
   * (22 + level * 2 = 34 at Lv 6) and a flee write-back corrupted
   * the party max HP 32 -> 34. Same guard for bloodlines. */
  function canonKey(table, name) {
    var key = String(name || '');
    if (Object.prototype.hasOwnProperty.call(table, key)) { return key; }
    var lk = key.toLowerCase();
    var keys = Object.keys(table);
    for (var i = 0; i < keys.length; i++) {
      if (keys[i].toLowerCase() === lk) { return keys[i]; }
    }
    return null;
  }
  function canonicalWildlifeMaxHp(species, level) {
    var lv = Math.max(1, level || 1);
    var key = canonKey(WILDLIFE_LV1_BASE, species);
    if (key) { return WILDLIFE_LV1_BASE[key] + 4 * (lv - 1); }
    var spec = SPECIES[canonKey(SPECIES, species) || 'Whelp'] || SPECIES.Whelp;
    return Math.round(spec.baseHp + lv * 2);
  }
  function canonicalBondkinMaxHp(bloodline, level) {
    var lv = Math.max(1, level || 1);
    var key = canonKey(BONDKIN_LV1_BASE, bloodline);
    if (key) { return BONDKIN_LV1_BASE[key] + 4 * (lv - 1); }
    return 14 + 4 * lv;
  }

  /* ---------------- Bondkin bloodlines ---------------- */

  /* V9-SPRITES: every Bondkin bloodline has a real battle sprite now,
   * b_bondkin_<bloodline>_front.png, drawn from scratch in the DS style
   * (80x80, same framing as the Wildlife fronts). Before this, a
   * swapped-in Bondkin drew only a letter tile: makeBondkinBattler
   * set sprite null and drawToken drew a dark square with an initial.
   * Starwarden is the Elf file, Aelindra's battle sprite. */
  var BLOODLINES = {
    Elf:       { totem: 'Starwarden',          num: '001', move: 'Leaf Cut', types: ['Grass'],  file: 'b_bondkin_elf_front.png', back: 'b_bondkin_elf_back.png' },
    Puffkin:   { totem: 'Brightpom Sovereign', num: '002', move: 'Gust',     types: ['Flying'], file: 'b_bondkin_puffkin_front.png', back: 'b_bondkin_puffkin_back.png' },
    Elderkin:  { totem: 'Quiet Flame Sage',    num: '003', move: 'Ember',    types: ['Fire'],   file: 'b_bondkin_elderkin_front.png', back: 'b_bondkin_elderkin_back.png' },
    Harefolk:  { totem: 'Moonhare Matriarch',  num: '004', move: 'Gust',     types: ['Flying'], file: 'b_bondkin_harefolk_front.png', back: 'b_bondkin_harefolk_back.png' },
    Drakescale:{ totem: 'Emberwyrm King',      num: '005', move: 'Ember',    types: ['Fire'],   file: 'b_bondkin_drakescale_front.png', back: 'b_bondkin_drakescale_back.png' }
  };

  var TRAINER_BACK = {
    boy: 'b_trainer_boy_back.png',
    girl: 'b_trainer_girl_back.png'
  };

  /* ---------------- HP bar color rules (Gen IV) ----------------
   * Green above 52.1 percent, yellow at 52.1 percent down to above
   * 20.8 percent, red at 20.8 percent and below.
   */
  function hpColor(hp, maxHp) {
    if (!maxHp || maxHp <= 0) { return '#e5484d'; }
    var frac = hp / maxHp;
    if (frac > 0.521) { return '#3fae4a'; }
    if (frac > 0.208) { return '#f5c542'; }
    return '#e5484d';
  }
  function hpColorName(hp, maxHp) {
    var c = hpColor(hp, maxHp);
    if (c === '#3fae4a') { return 'green'; }
    if (c === '#f5c542') { return 'yellow'; }
    return 'red';
  }

  /* ---------------- helpers ---------------- */

  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }

  /* V43 ANIM: easing and color helpers shared by every upgraded
   * battle effect. Motion only, no stat or timing contract changes:
   * durations stay the same, only the curve inside them improves. */
  function easeOutCubic(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
  function easeInQuad(t) { t = clamp(t, 0, 1); return t * t; }
  function easeOutQuad(t) { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t); }
  function easeInOutQuad(t) {
    t = clamp(t, 0, 1);
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }
  function easeOutBack(t) {
    t = clamp(t, 0, 1);
    var c1 = 1.70158;
    var c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }
  function hexRgb(hex) {
    var h = String(hex || '#ffffff').replace('#', '');
    if (h.length === 3) { h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; }
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function rgbHex(rgb) {
    function c(v) { v = Math.round(clamp(v, 0, 255)); return (v < 16 ? '0' : '') + v.toString(16); }
    return '#' + c(rgb[0]) + c(rgb[1]) + c(rgb[2]);
  }
  function mixRgb(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }

  /* ---------------- Battle Fast Forward ----------------
   * Spec: new-game.md "Battle Fast Forward". Three speeds, 1x, 2x, 4x,
   * cycled with one press. The button sits top right of the top
   * canvas (SPEED_BUTTON) and always shows the current speed. Speed
   * scales every timed part of a battle: message waits (sayWait),
   * sleeps, later() delays, HP drains, effect, damage number, shake,
   * wobble, flash and fade visuals. Player choices are never scaled:
   * handlePress still waits for input, and the command menu never
   * auto advances. At 4x every flourish still plays, at its shortest
   * form: the floors below (sayWait 100 ms, sleep 40 ms, drain
   * 200 ms) keep each beat visible instead of skipping it.
   *
   * Memory: the chosen speed lives in rememberedSpeed and is written
   * to the save data as FED13.state.battleSpeed (engine saveGame
   * serializes the whole state, so it saves with the game), mirrored
   * to localStorage key fed13_battle_speed for standalone runs.
   *
   * Reset: startBattle forces 1x when opts.resetSpeed is true, when
   * opts.battleKind is 'trial', 'elite', 'eliteFour', 'champion' or
   * 'crown' (also 'crownTrial'), when the battle is the scripted
   * cold open loss, or when it is the first battle of the game (no
   * speed was ever remembered). Callers that run those battles pass
   * the option: engine.js startBattle1v1 should forward
   * opts.resetSpeed / opts.battleKind into the cfg it hands to
   * startBattle, and story/grid callers for Trial, Elite Four,
   * Champion and Crown Trial battles do the same. After such a
   * battle ends, currentSpeed returns to the remembered speed.
   * No caller passes the option today, so the cold open and first
   * battle defaults above are what enforce 1x for them.
   */
  var SPEEDS = [1, 2, 4];
  var SPEED_BUTTON = { x: 212, y: 6, w: 38, h: 16 };
  var RESET_BATTLE_KINDS = ['trial', 'elite', 'elitefour', 'champion', 'crown', 'crowntrial', 'crown-trial'];
  var currentSpeed = 1;
  var rememberedSpeed = 1;
  var battleCount = 0;
  function validSpeed(n) { return SPEEDS.indexOf(n) >= 0 ? n : 1; }
  function loadRememberedSpeed() {
    var found = false;
    try {
      if (FED13.state && typeof FED13.state.battleSpeed === 'number') {
        rememberedSpeed = validSpeed(FED13.state.battleSpeed);
        found = true;
      }
    } catch (e) { /* no save state yet */ }
    if (!found) {
      try {
        if (typeof localStorage !== 'undefined') {
          var raw = localStorage.getItem('fed13_battle_speed');
          if (raw !== null && !isNaN(Number(raw))) { rememberedSpeed = validSpeed(Number(raw)); found = true; }
        }
      } catch (e) { /* storage unavailable */ }
    }
    return found;
  }
  function persistSpeed() {
    try {
      if (FED13.state && typeof FED13.state === 'object') { FED13.state.battleSpeed = rememberedSpeed; }
    } catch (e) { /* no save state yet */ }
    try {
      if (typeof localStorage !== 'undefined') { localStorage.setItem('fed13_battle_speed', String(rememberedSpeed)); }
    } catch (e) { /* storage unavailable */ }
    try {
      if (typeof FED13.saveGame === 'function') { FED13.saveGame(); }
    } catch (e) { /* save is optional here */ }
  }
  function getSpeed() { return currentSpeed; }
  function getRememberedSpeed() { return rememberedSpeed; }
  function setSpeed(n) {
    var v = validSpeed(n);
    rememberedSpeed = v;
    currentSpeed = v;
    persistSpeed();
    return v;
  }
  function cycleSpeed() {
    var next = SPEEDS[(SPEEDS.indexOf(currentSpeed) + 1) % SPEEDS.length];
    return setSpeed(next);
  }
  /* Scale a millisecond delay by the current speed, never below the
   * floor, so a flourish at 4x is short, never skipped. */
  function scaleMs(ms, minMs) {
    return Math.max(typeof minMs === 'number' ? minMs : 1, Math.round(ms / currentSpeed));
  }
  function sleep(ms, minMs) { return new Promise(function (res) { setTimeout(res, scaleMs(ms, typeof minMs === 'number' ? minMs : 40)); }); }
  function sfx(name) {
    try {
      if (FED13.audio && typeof FED13.audio.play === 'function') { FED13.audio.play(name); }
    } catch (e) { /* sound is optional */ }
  }
  function upperName(name) { return String(name || '').toUpperCase(); }

  /* Image cache. Missing files are marked _missing so the draw code can
   * fall back to a letter token instead of retrying every frame. */
  var imageCache = {};
  function loadImage(path) {
    if (imageCache[path]) { return imageCache[path]; }
    var img = new Image();
    img.src = path;
    img.onerror = function () { img._missing = true; };
    imageCache[path] = img;
    return img;
  }
  function imageReady(img) {
    return !!img && !img._missing && img.complete && img.naturalWidth > 0;
  }

  /* Find the engine canvases, the same way grid.js findScreen does:
   * FED13.screens, then FED13.canvasTop / canvasBottom, then
   * FED13.getScreen, then the page ids topScreen / bottomScreen. This
   * module never creates its own canvases. */
  function findScreen(which) {
    var f = FED13;
    if (f.screens && f.screens[which]) { return f.screens[which]; }
    var cap = which.charAt(0).toUpperCase() + which.slice(1);
    if (f['canvas' + cap]) { return f['canvas' + cap]; }
    if (typeof f.getScreen === 'function') {
      try { return f.getScreen(which); } catch (e) { /* fall through */ }
    }
    if (typeof document !== 'undefined') {
      var el = document.getElementById(which === 'top' ? 'topScreen' : 'bottomScreen');
      if (el && el.getContext) { return el; }
    }
    return null;
  }

  function wrapLines(ctx, text, maxWidth) {
    var words = String(text || '').split(' ');
    var lines = [];
    var cur = '';
    for (var i = 0; i < words.length; i++) {
      var test = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxWidth && cur) {
        lines.push(cur);
        cur = words[i];
      } else { cur = test; }
    }
    if (cur) { lines.push(cur); }
    return lines;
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

  /* ---------------- battler factory ---------------- */

  function makeWildlifeBattler(data, isPlayerSide) {
    /* V98: the species arrives lowercase from the egg id
     * (starterWildlifeName returns 'whelp'), so resolve it to the
     * canonical SPECIES key first. Before, 'puk' missed the table
     * and the battler silently got Whelp's moves and base HP. */
    var species = (data && data.species) || 'Whelp';
    species = canonKey(SPECIES, species) || 'Whelp';
    var spec = SPECIES[species];
    var level = (data && data.level) || 5;
    /* V38 M3/L2: no explicit maxHp means the canonical level scale,
     * never the old baseHp + level * 2. An explicit maxHp (the live
     * party record, a staged foe) still wins, so a hurt party
     * member keeps its stored HP. */
    var maxHp = (data && data.maxHp) || canonicalWildlifeMaxHp(species, level);
    var hp = (data && typeof data.hp === 'number') ? data.hp : maxHp;
    var moves = (data && data.moves && data.moves.length) ? data.moves.slice() : spec.moves.slice();
    var pp = {};
    moves.forEach(function (m) {
      var def = MOVES[m] || MOVES.Tackle;
      pp[m] = (data && data.pp && typeof data.pp[m] === 'number') ? data.pp[m] : def.pp;
    });
    /* V99 SPRITE-BACKS: the player-side battler draws its rear view.
     * spec.back exists only for species with a back file; the foe
     * (isPlayerSide false) always keeps spec.file, the front view.
     * V100: Whelp, Puk and Mandragora backs wired (their back files
     * existed since v99 but had no SPECIES entry, so the player side
     * drew the front). The cold-open Defender has no back entry;
     * its file already IS the trainer back sprite. */
    return {
      kind: 'wildlife',
      name: species,
      species: species,
      displayName: species,
      level: level,
      hp: clamp(hp, 0, maxHp),
      maxHp: maxHp,
      xp: (data && data.xp) || 0,
      xpNext: (data && data.xpNext) || level * 20,
      types: spec.types.slice(),
      speed: spec.speed,
      moves: moves,
      pp: pp,
      sprite: (isPlayerSide && spec.back) ? spec.back : spec.file,
      isPlayerSide: !!isPlayerSide
    };
  }

  function makeBondkinBattler(data) {
    var bloodline = (data && data.bloodline) || 'Elf';
    var info = BLOODLINES[bloodline] || BLOODLINES.Elf;
    var level = (data && data.level) || 5;
    /* V38 M3/L2: no explicit maxHp means the canonical level scale
     * (Elf 34 at Lv 5, the party and grid value), never the old
     * 20 + level * 2 (30 at Lv 5). */
    var maxHp = (data && data.maxHp) || canonicalBondkinMaxHp(bloodline, level);
    var hp = (data && typeof data.hp === 'number') ? data.hp : maxHp;
    var move = info.move;
    var moves = (data && data.moves && data.moves.length) ? data.moves.slice() : ['Tackle', move];
    var pp = {};
    moves.forEach(function (m) {
      var def = MOVES[m] || MOVES.Tackle;
      pp[m] = (data && data.pp && typeof data.pp[m] === 'number') ? data.pp[m] : def.pp;
    });
    return {
      kind: 'bondkin',
      name: (data && data.name) || bloodline,
      species: bloodline,
      displayName: (data && data.name) || bloodline,
      bloodline: bloodline,
      totem: info.totem,
      level: level,
      hp: clamp(hp, 0, maxHp),
      maxHp: maxHp,
      xp: (data && data.xp) || 0,
      xpNext: (data && data.xpNext) || level * 20,
      types: info.types.slice(),
      speed: 11,
      moves: moves,
      pp: pp,
      /* V99 SPRITE-BACKS: a Bondkin battler is always player side, so
       * it draws its rear view. info.back exists for all five
       * bloodlines; info.file stays the fallback. */
      sprite: info.back || info.file || null,
      isPlayerSide: true
    };
  }

  function calcDamage(attacker, defender, move) {
    var stab = attacker.types.indexOf(move.type) >= 0 ? 1.5 : 1;
    var eff = effectiveness(move.type, defender.types);
    var rand = 0.85 + Math.random() * 0.15;
    var base = move.power * (attacker.level / 8 + 1);
    var dmg = Math.round((base * stab * eff * rand) / 6);
    /* V146 D1: immunity is immunity. Effectiveness 0 deals 0, never
     * the old Math.max(1, dmg) chip that let a Normal move grind a
     * Ghost down while the text said it had no effect. */
    return { damage: eff === 0 ? 0 : Math.max(1, dmg), eff: eff };
  }

  function pickFoeMove(foe, player) {
    var usable = foe.moves.filter(function (m) {
      return (foe.pp[m] || 0) > 0 && MOVES[m];
    });
    if (!usable.length) { return 'Tackle'; }
    var best = usable.filter(function (m) {
      return effectiveness(MOVES[m].type, player.types) > 1;
    });
    if (best.length && Math.random() < 0.6) {
      return best[Math.floor(Math.random() * best.length)];
    }
    return usable[Math.floor(Math.random() * usable.length)];
  }

  /* The active battle, if any. The engine press hook reads isActive and
   * forwards to handlePress, so FED13.press works while a battle runs. */
  var activeBattle = null;

  /* Module level live battle state for verification. startBattle fills
   * liveBattle with live references to its own state, battlers and bag,
   * so FED13.battle1v1.getState() reads the current turn count, HP and
   * outcome without starting a new battle. It is kept after endBattle
   * so the final outcome stays readable. Null when no battle ran yet. */
  var liveBattle = null;

  /* V74 ITEM 7 (bank guard): every battle gets a unique sequence
   * number, stamped on the battle object and carried in the result
   * handed to onEnd, so the catch bankers can tell one catch event
   * from another. A duplicate bank is blocked by token, not by
   * species and level, so legitimate repeat catches still bank. */
  var battleSeq = 0;

  function getState() {
    if (!liveBattle) { return null; }
    var s = liveBattle.state;
    var a = liveBattle.getActive();
    var f = liveBattle.foe;
    var rt = liveBattle.runtime;
    return {
      active: !s.over,
      isActive: !s.over,
      over: s.over,
      /* V80 E-06: expose the busy lock so live probes can sample it.
       * The per-battle getState already returns busy; this module
       * level one did not, so lock sampling could never see busy. */
      busy: s.busy,
      outcome: liveBattle.outcome || null,
      battleId: liveBattle.battleId || null,
      turns: s.turns,
      turn: s.turns,
      playerHp: a ? a.hp : null,
      playerMaxHp: a ? a.maxHp : null,
      playerSpecies: a ? a.species : null,
      playerLevel: a ? a.level : null,
      player: a ? { species: a.species, displayName: a.displayName, level: a.level, hp: a.hp, maxHp: a.maxHp } : null,
      playerBattler: a || null,
      foeHp: f ? f.hp : null,
      foeMaxHp: f ? f.maxHp : null,
      foeSpecies: f ? f.species : null,
      foeLevel: f ? f.level : null,
      foe: f ? { species: f.species, displayName: f.displayName, level: f.level, hp: f.hp, maxHp: f.maxHp } : null,
      foeBattler: f || null,
      bag: liveBattle.bag ? { snareOrb: liveBattle.bag.snareOrb, lurefruit: liveBattle.bag.lurefruit, tonic: liveBattle.bag.tonic } : null,
      panel: rt ? rt.panel : null,
      pressWait: rt ? !!rt.pressWait : false,
      /* V80 E-06: expose the queued confirm the same way, so a
       * live probe can see a busy-window tap being captured and
       * then played back instead of vanishing. */
      queuedConfirm: rt ? !!rt.queuedConfirm : false,
      /* V81 Item 9: expose the queued tap the same way. */
      queuedTap: rt ? !!rt.queuedTap : false,
      sel: rt ? rt.sel : null,
      speed: currentSpeed,
      rememberedSpeed: rememberedSpeed
    };
  }

  /* V11 FIRST BATTLE LOOP FIX (part 2): adopt banked XP at battle
   * start. The engine battle config carries level, HP and moves but
   * no XP, so a Wildlife that banked XP past a level up would restart
   * each battle at 0 XP even once its level persisted. When the config
   * omits XP and the live party holds banked XP for this same battler
   * at this same level, adopt it, so the bank survives from battle to
   * battle exactly as the level does. A config that does carry XP wins
   * and this does nothing. The cold open Defender has no party entry
   * and is untouched. */
  function adoptStoredXp(battler, cfg) {
    if (!battler) { return; }
    if (cfg && (typeof cfg.xp === 'number' || typeof cfg.xpNext === 'number')) { return; }
    var st = null;
    try { st = FED13.state; } catch (e) { st = null; }
    if (!st || !st.party) { return; }
    var isBondkin = battler.kind === 'bondkin';
    for (var i = 0; i < st.party.length; i++) {
      var p = st.party[i];
      if (!p) { continue; }
      var kind = String(p.kind || '').toLowerCase();
      var match = false;
      if (!isBondkin && kind === 'wildlife') {
        match = String(p.name || '').toLowerCase() === String(battler.species || '').toLowerCase();
      } else if (isBondkin && kind === 'bondkin') {
        match = String(p.name || '').toLowerCase() === String(battler.displayName || '').toLowerCase()
          || String(p.bloodline || '').toLowerCase() === String(battler.bloodline || '').toLowerCase();
      }
      if (match && typeof p.xp === 'number' && typeof p.xpNext === 'number' && p.level === battler.level) {
        battler.xp = Math.max(0, Math.min(p.xp, p.xpNext - 1));
        battler.xpNext = p.xpNext;
        return;
      }
    }
  }

  /* ---------------- startBattle ---------------- */

  function startBattle(config, onEnd) {
    /* V112 F-01 RE-FIX: clear the stale field-hint pill at the single
     * choke point for every 1v1 entry. Field wild battles call this
     * directly from overworld startWildBattle and never pass through
     * engine startBattle1v1, so the engine clears never ran for
     * them. The overworld render loop re-sets the pill on return
     * to the field, so clearing here is safe. */
    try { var _fh = document.getElementById('fed13-field-hint'); if (_fh) { _fh.textContent = ''; } } catch (e) {}
    config = config || {};
    var done = false;
    var timers = [];
    function later(fn, ms) {
      /* FAST FORWARD: every later() delay scales with the speed. */
      var id = setTimeout(fn, scaleMs(ms, 10));
      timers.push(id);
      return id;
    }
    function finish(result) {
      if (done) { return; }
      done = true;
      timers.forEach(function (id) { clearTimeout(id); });
      if (typeof onEnd === 'function') {
        try { onEnd(result); } catch (e) { /* callback errors stay with the caller */ }
      }
    }

    /* ----- find the engine canvases (never create our own) ----- */
    var topCanvas = findScreen('top');
    var bottomCanvas = findScreen('bottom');
    if (!topCanvas || !bottomCanvas) {
      throw new Error('FED13.battle1v1.startBattle: engine canvases topScreen and bottomScreen not found');
    }
    var topCtx = topCanvas.getContext('2d');
    var bottomCtx = bottomCanvas.getContext('2d');
    topCtx.imageSmoothingEnabled = false;
    bottomCtx.imageSmoothingEnabled = false;

    /* ----- normalize config ----- */
    var playerCfg = config.player || {};
    var foeCfg = config.foe || {};
    var environment = config.environment || foeCfg.environment || 'grass';
    var isWild = (typeof foeCfg.isWild === 'boolean') ? foeCfg.isWild
      : (typeof config.isWild === 'boolean') ? config.isWild : true;
    /* V40 L11: true wild battles only. The overworld wild path sets
     * config.isWild at the top level; the engine story path (road
     * Ghoul, trial Maren) does not, it only ever sets foe.isWild,
     * so this flag stays false for every story battle even though
     * the road Ghoul carries foe.isWild true. Grid battles never
     * enter this module at all. */
    var isTrueWild = config.isWild === true;
    var trainerName = foeCfg.trainerName || config.trainerName || null;
    var gender = (playerCfg.gender === 'girl') ? 'girl' : 'boy';
    var trainerName2 = playerCfg.name || 'Trainer';

    /* V115 F-115-02: a Bondkin lead fights as herself. The engine
     * passes her in player.leadBondkin when party[0] is a Bondkin;
     * makeBondkinBattler gives her own name, bloodline back sprite,
     * level, HP, moves and PP. Wildlife leads take the old path. */
    var active = playerCfg.leadBondkin
      ? makeBondkinBattler(playerCfg.leadBondkin)
      : makeWildlifeBattler(playerCfg.wildlife || { species: 'Whelp', level: 5 }, true);
    var foe = makeWildlifeBattler({
      species: foeCfg.species || 'Ghoul',
      level: foeCfg.level || 5,
      hp: foeCfg.hp,
      maxHp: foeCfg.maxHp,
      moves: foeCfg.moves,
      pp: foeCfg.pp
    }, false);
    /* COLD OPEN: a foe display name longer than its species key.
     * Maren fights as species Maren but is shown as Maren Saltwright
     * on the plate and in every message. */
    if (foeCfg.displayName) { foe.displayName = foeCfg.displayName; }
    /* COLD OPEN: scripted loss. config.scriptedLoss is
     * { turn: 3 } or true (turn defaults to 3, the turn in
     * story.js COLD_OPEN_SCRIPTED_LOSS_TURN). When set, the battle
     * cannot be won, the foe cannot be caught, running is refused
     * (trainer battle), and the foe ends the battle on that turn. */
    var scriptedCfg = config.scriptedLoss || foeCfg.scriptedLoss || null;
    var scriptedLossTurn = COLD_OPEN.scriptedLossTurn;
    if (scriptedCfg && typeof scriptedCfg.turn === 'number') { scriptedLossTurn = scriptedCfg.turn; }

    /* FAST FORWARD: decide the speed for this battle. */
    battleCount += 1;
    var hadRememberedSpeed = loadRememberedSpeed();
    var resetKind = config.resetSpeed ? 'resetspeed'
      : (config.battleKind ? String(config.battleKind).toLowerCase().replace(/[\s_]+/g, '') : '');
    var forcedReset = !!config.resetSpeed
      || !!config.firstBattle
      || RESET_BATTLE_KINDS.indexOf(resetKind) >= 0
      || !!scriptedCfg
      || (battleCount === 1 && !hadRememberedSpeed);
    currentSpeed = forcedReset ? 1 : rememberedSpeed;

    /* OV3 (Phase B): Saltquay battles use the harbor background. No
     * caller passes environment harbor today, and the engine fills in
     * grass as the default, so when the battle location is Saltquay
     * (or the overworld map is saltquay) a default grass battle
     * becomes a harbor battle. Scripted loss battles keep the
     * environment they were given. V116 F-...: the override keys off
     * the actual overworld map, never the FED13.state.location story
     * string. That string is set once by the story (Saltquay harbor
     * hall) and never updated on overworld map changes, so it stayed
     * Saltquay-flavoured forever after the first visit and forced
     * the harbor sunset onto road battles while the location header
     * said Pilgrim Road - Morning. The overworld map is the ground
     * truth: only mapId 'saltquay' earns the harbor. When the
     * overworld map is unavailable, the location string is the only
     * signal and is used as a fallback. Road, Gatehollow, Cragfall
     * and Dreamrest keep the morning meadow. */
    if (!scriptedCfg && environment === 'grass') {
      var battleLoc = '';
      try { battleLoc = String((FED13.state && FED13.state.location) || ''); } catch (e) { battleLoc = ''; }
      var owMapId = '';
      try { owMapId = String((FED13.overworld && FED13.overworld.state && FED13.overworld.state.mapId) || ''); } catch (e) { owMapId = ''; }
      if (owMapId && owMapId.toLowerCase() === 'saltquay') { environment = 'harbor'; }
      else if (!owMapId && (/saltquay/i.test(battleLoc) || /harbor/i.test(battleLoc))) { environment = 'harbor'; }
    }

    /* V117 BATTLE PERIOD TINT: the period at battle start is the
     * battle's time of day, frozen for the whole fight (a battle
     * never changes time mid-fight). The header pill shows this
     * same live period, so the tint is what makes the sky agree
     * with it: an Evening battle on the road used to show a bright
     * day-blue meadow under a "Pilgrim Road - Evening" header,
     * because the backdrop is a static day asset. The overworld is
     * the source: its state.period drives the device clock, and it
     * is the same value setLocationHeader prints. Unavailable (a
     * battle with no overworld behind it) stays day, the old look. */
    var battlePeriod = 'day';
    try {
      var _bp = String((FED13.overworld && FED13.overworld.state && FED13.overworld.state.period) || '');
      if (_bp) { battlePeriod = _bp; }
    } catch (e) {}

    var bench = [];
    /* V84 E-33: no phantom bench. When the caller passes no Bondkin
     * config the bench stays empty, so a fainted lead with no party
     * Bondkin routes to the standard defeat flow instead of offering
     * an unrecruited Starwarden. */
    var bondkinCfg = playerCfg.bondkin || [];
    bondkinCfg.forEach(function (b) { bench.push(makeBondkinBattler(b)); });

    /* V11 FIRST BATTLE LOOP FIX (part 2): adopt any banked XP the
     * live party holds for these battlers, so a win's leftover XP
     * survives into the next battle like the level does. */
    adoptStoredXp(active, playerCfg.leadBondkin || playerCfg.wildlife);
    bench.forEach(function (mate, mi) { adoptStoredXp(mate, (playerCfg.bondkin || [])[mi]); });

    /* V46 FIX 1: a battle must never open on a fainted lead. Wins
     * keep HP (V38 M4/L14), so a Wildlife that fainted in the last
     * battle can arrive here at 0 HP, and the intro would send it
     * out by name and then run the faint theatre. If the lead is
     * fainted and any bench member is healthy, the first healthy
     * bench member leads instead: the same swap swapToBondkin
     * performs, minus the faint theatre. The fainted lead goes to
     * the end of the bench, the intro says Go! <healthy name>!,
     * and the battle opens clean. If no bench member is healthy
     * the lead stays and finishIntro's loseCheck handles it, as
     * before. Scripted-loss battles are untouched. */
    if (!scriptedCfg && active.hp <= 0) {
      var healthyLead = null;
      for (var hLead = 0; hLead < bench.length; hLead++) {
        if (bench[hLead].hp > 0) { healthyLead = bench[hLead]; break; }
      }
      if (healthyLead) {
        bench.splice(bench.indexOf(healthyLead), 1);
        bench.push(active);
        active = healthyLead;
        active.isPlayerSide = true;
      }
    }

    var bag = {
      snareOrb: 5,
      lurefruit: 2,
      tonic: 3
    };
    /* V50 BAG PERSISTENCE: Tonics persist across battles, like
     * Snare Orbs and Lurefruit. The battle opens with the persisted
     * potion count (state.bag.potions, passed in as
     * playerCfg.bag.tonic by the engine), not a fresh 3 every time.
     * The old V23 rule reset to 3 per battle and then wrote that 3
     * back on the win, which destroyed a saved stock: 5 potions
     * became 2 after one Tonic in battle 1, then 3 again in
     * battle 2. A battle with no bag in the config still opens at
     * 3, the engine default for a fresh save. */
    if (playerCfg.bag) {
      if (typeof playerCfg.bag.snareOrb === 'number') { bag.snareOrb = playerCfg.bag.snareOrb; }
      if (typeof playerCfg.bag.lurefruit === 'number') { bag.lurefruit = playerCfg.bag.lurefruit; }
      if (typeof playerCfg.bag.tonic === 'number') { bag.tonic = playerCfg.bag.tonic; }
    }

    /* Preload the images the battle draws, so showFx can tell a missing
     * effect file from one that simply has not loaded yet. */
    /* BUBBLE-FIX: the token ring art and the plate art are no longer
     * drawn. Sprites stand straight on the field, plates and command
     * buttons are drawn procedurally below. The asset files stay on
     * disk, they are just not used. */
    var bgImg = loadImage(backgroundFor(environment));
    var dialogImg = loadImage(asset('ov3_dialog_box_dark.png'));
    var foeImg = loadImage(asset(foe.sprite));
    var myImg = loadImage(asset(TRAINER_BACK[gender]));
    /* V9-SPRITES: preload the bench Bondkin battle sprites, so a swap
     * shows the sprite on the first frame instead of the letter tile
     * while the file loads. */
    bench.forEach(function (mate) { if (mate.sprite) { loadImage(asset(mate.sprite)); } });
    loadImage(asset('fx_slash.png'));
    var marenImg = loadImage(asset(COLD_OPEN.portrait));
    loadImage(asset('fx_fire.png'));
    loadImage(asset('fx_cure.png'));
    loadImage(asset('fx_snare_burst.png'));
    /* V43 ANIM: preload the per-move effect art so each move shows
     * its own image on the first frame instead of a late pop-in. */
    loadImage(asset('fx_ember.png'));
    loadImage(asset('fx_leaf.png'));
    loadImage(asset('fx_gust.png'));
    loadImage(asset('fx_tide.png'));

    /* The overworld owns the top canvas while it runs. Stop it for the
     * battle, the same way the engine stops it for a grid battle, and
     * restart it before the end callback runs. The engine path already
     * stops it in startBattle1v1, so this only fires on the direct
     * overworld path, where the battle is started straight from
     * overworld.js. */
    var stoppedOverworld = false;
    var usedEngineHelper = false;
    try {
      if (FED13.overworld && FED13.overworld.state && FED13.overworld.state.running) {
        if (typeof FED13._stopOverworldForBattle === 'function') {
          FED13._stopOverworldForBattle();
          usedEngineHelper = true;
        } else if (typeof FED13.overworld.stop === 'function') {
          FED13.overworld.stop();
        }
        stoppedOverworld = true;
      }
    } catch (e) { stoppedOverworld = false; }

    var state = {
      busy: true,
      over: false,
      lureActive: false,
      xpGained: 0,
      levelUps: [],
      caught: null,
      turns: 0,
      scriptedLoss: !!scriptedCfg,
      scriptedLossTurn: scriptedLossTurn,
      scriptedTurns: 0,
      scriptedLossPlayed: false
    };

    /* ----- battle runtime (canvas state) ----- */
    var b = {
      topCanvas: topCanvas,
      bottomCanvas: bottomCanvas,
      topCtx: topCtx,
      bottomCtx: bottomCtx,
      msg: '',
      panel: 'commands',
      panelForced: false,
      sel: 0,
      hitRects: [],
      raf: 0,
      startedAt: Date.now(),
      introAt: Date.now(),
      /* V76 F4: queuedDir holds the latest direction pressed while
       * a round is still resolving (narration wait or busy drain),
       * played back the moment the command strip goes live again.
       * -1 is up/left, 1 is down/right, 0 is none.
       * V80 E-06: queuedConfirm holds one confirm or start press
       * that arrived while busy, played back once by the next
       * sayPress line or by showCommands. Boolean, never a count,
       * so a mash advances one line or fires one command only. */
      queuedDir: 0,
      queuedConfirm: false,
      /* V81 Item 9: queuedTap holds one canvas tap that arrived
       * while busy, the tap mirror of queuedConfirm. One hit only,
       * so a mash cannot fire twice. It carries the panel it was
       * tapped on, so a commands-panel tap is only replayed on the
       * commands strip, never as a submenu index. */
      queuedTap: null,
      /* V119 H3-01-BF: queuedCancel holds one cancel press that
       * arrived while an unskippable line waited for its first
       * paint. Same one-hit rule as queuedConfirm: a mash cannot
       * dismiss more than one line. A cancel that lands before
       * the line has painted is queued here and consumed by the
       * sayPress rAF, never resolved on the spot. */
      queuedCancel: false,
      /* V119 H3-01-BF: pressUnskippable is true while the waiting
       * line is unskippable AND its one-frame paint grace has not
       * elapsed yet. The sayPress rAF clears it; resolvePress
       * clears it too, so a stale flag can never strand a later
       * cancel. */
      pressUnskippable: false,
      foeShownHp: foe.hp,
      myShownHp: active.hp,
      /* V43 ANIM: ghost HP trails the shown HP for the white damage
       * bar (item 80); bar colors lerp instead of snapping (item 81).
       * orbFlight carries a thrown Snare Orb or Lurefruit along its
       * arc (items 82, 84); lureAt stamps the calm, healGlowAt the
       * Tonic glow (items 83, 84); shakeMag scales the canvas shake
       * (item 73); foePopAt stamps the break-free pop (item 82);
       * winConfettiAt stamps the victory confetti (item 86); selAt
       * stamps the last command selection change (item 89); msgBoxH
       * is the tweened message box height (item 90). */
      foeGhostHp: foe.hp,
      myGhostHp: active.hp,
      foeBarColor: null,
      myBarColor: null,
      orbFlight: null,
      lureAt: 0,
      healGlowAt: 0,
      shakeMag: 1,
      foePopAt: 0,
      winConfettiAt: 0,
      selAt: 0,
      msgBoxH: MSG_BOX.h,
      foeFainted: false,
      myFainted: false,
      foeFaintAt: 0,
      myFaintAt: 0,
      foeShakeAt: 0,
      myShakeAt: 0,
      foeWobbleAt: 0,
      flashAt: 0,
      marenCardAt: 0,
      fadeAt: 0,
      fxList: [],
      dmgList: [],
      /* V12 1v1 POLISH: intro prompt state. introActive is true while
       * the opening lines play, introSkip is set by a confirm press
       * or a tap so the intro ends early instead of dropping the
       * press. winBannerAt stamps the victory title in the message
       * box. V29: the banner itself is gone from the top screen.
       * V14 PRESS PROMPTS: pressWait is true while a narration or
       * victory line waits for a confirm press or tap. pressResolve
       * is the resolver for the waiting sayPress promise. */
      introActive: false,
      introSkip: false,
      pressWait: false,
      pressResolve: null,
      winBannerAt: 0
    };
    activeBattle = b;
    b._battleId = ++battleSeq;
    liveBattle = {
      state: state,
      foe: foe,
      bag: bag,
      runtime: b,
      outcome: null,
      battleId: b._battleId,
      getActive: function () { return active; }
    };

    /* ----- message and panel helpers ----- */
    function say(text) {
      b.msg = text;
    }
    function sayWait(text, ms) {
      say(text);
      /* FAST FORWARD: message advance scales, floor 100 ms so the
       * text stays readable at 4x. */
      return sleep(typeof ms === 'number' ? ms : 1100, 100);
    }
    /* V14 PRESS PROMPTS: a narration or victory line that waits for
     * the player instead of auto-advancing on a timer. The message
     * stays up with a PRESS B OR TAP TO CONTINUE prompt until a
     * B press or a tap resolves it. The intro keeps its own
     * skip handling. V107 B-ADVANCE: B advances the line now;
     * A (confirm) does nothing while the line waits, and only
     * picks battle commands once the strip goes live. */
    function resolvePress() {
      if (!b.pressWait) { return; }
      b.pressWait = false;
      /* V119 H3-01-BF: the line is done, so its paint grace and any
       * queued cancel die with it. A queued cancel must never leak
       * into the next line. */
      b.pressUnskippable = false;
      b.queuedCancel = false;
      var r = b.pressResolve;
      b.pressResolve = null;
      if (typeof r === 'function') { r(); }
    }
    function sayPress(text, unskippable) {
      say(text);
      b.pressWait = true;
      /* V119 H3-01-BF: remember whether this line is unskippable,
       * so a cancel that lands before the first paint can be
       * queued instead of resolving the line on the spot. */
      b.pressUnskippable = !!unskippable;
      var p = new Promise(function (resolve) { b.pressResolve = resolve; });
      /* V80 E-06: a confirm queued during the busy drain tail lands
       * on this line. The tap arrived before the line was up, so it
       * advances the line the way a tap on the line itself would.
       * One queued tap advances one line only.
       * V81 Item 9: a queued tap advances this line the same way.
       * V112 H3-01: an unskippable line defers the consume by one
       * requestAnimationFrame, so the draw loop paints the line at
       * least once before the queued press can resolve it. The
       * queued press is still consumed once, by this line.
       * V119 H3-01-BF: the same one-frame grace now covers a
       * queued cancel. The draw loop's rAF was registered before
       * this one, so it paints the line first, then this callback
       * clears the grace flag and consumes the queued presses. */
      if (unskippable) {
        requestAnimationFrame(function () {
          b.pressUnskippable = false;
          if (b.queuedConfirm) {
            b.queuedConfirm = false;
            resolvePress();
          }
          if (b.queuedTap) {
            b.queuedTap = null;
            resolvePress();
          }
          if (b.queuedCancel) {
            b.queuedCancel = false;
            resolvePress();
          }
        });
      } else {
        if (b.queuedConfirm) {
          b.queuedConfirm = false;
          resolvePress();
        }
        if (b.queuedTap) {
          b.queuedTap = null;
          resolvePress();
        }
      }
      return p;
    }
    function syncShown() {
      b.foeShownHp = foe.hp;
      b.myShownHp = active.hp;
      /* V43 ANIM: a sync never drags the ghost HP down (that would
       * erase the white damage trail mid drain), it only lifts it
       * up, so a heal or a swap never leaves the ghost below the
       * shown value. */
      b.foeGhostHp = Math.max(b.foeGhostHp, foe.hp);
      b.myGhostHp = Math.max(b.myGhostHp, active.hp);
    }
    function setPanel(mode, forced) {
      b.panel = mode;
      b.panelForced = !!forced;
      b.sel = 0;
      /* V76 F4: a direction queued for the command strip dies when
       * the strip is left for a sub-panel (or a forced swap), so it
       * can never leak into the wrong panel. */
      if (mode !== 'commands') { b.queuedDir = 0; }
    }
    function tokenRect(battler) {
      return battler.isPlayerSide ? MY_TOKEN : FOE_TOKEN;
    }
    function shakeToken(battler) {
      if (battler.isPlayerSide) { b.myShakeAt = Date.now(); }
      else { b.foeShakeAt = Date.now(); }
      later(function () { /* shake is time based, drawn from the timestamp */ }, 400);
    }
    function doFlash(cx, cy) {
      b.flashAt = Date.now();
      /* V43 ANIM: the flash bursts from the hit target, not from
       * nowhere. Callers pass the target token center; a bare call
       * still bursts from the middle of the field. */
      b.flashCx = (typeof cx === 'number') ? cx : W / 2;
      b.flashCy = (typeof cy === 'number') ? cy : H / 2;
    }

    /* BUILD PATCH, kept from the DOM version: procedural slash fallback.
     * fx_slash.png now exists in build/assets, so this only runs when
     * the image fails to load: draw
     * the white sword slash arc with impact sparks at the target token,
     * same look as grid.js drawFxSlash, animated over about 550 ms.
     * In the canvas version the slash is an entry in b.fxList, drawn
     * each frame by drawTop instead of a DOM canvas overlay. */
    function drawSlashFallback(token) {
      b.fxList.push({ kind: 'slash', token: token, started: Date.now(), dur: 550 });
      later(function () {
        b.fxList = b.fxList.filter(function (e) { return e.kind !== 'slash' || e.token !== token || Date.now() - e.started < 900; });
      }, 900);
    }
    /* V43 ANIM: an effect entry carries its move type tint, so the
     * glow behind the image matches the move (gold Mankind, blue
     * Bondkin, green Grass, red Fire, and so on). */
    function showFx(file, targetBattler, big, tint) {
      var token = tokenRect(targetBattler);
      var img = loadImage(asset(file));
      if (imageReady(img)) {
        b.fxList.push({ kind: 'img', img: img, token: token, big: !!big, tint: tint || null, started: Date.now(), dur: 900 });
        return;
      }
      if (img._missing) {
        if (file === 'fx_slash.png') { drawSlashFallback(token); }
        return;
      }
      /* Not loaded yet: draw it when it arrives, or fall back then. */
      img.onload = function () {
        if (!state.over) { b.fxList.push({ kind: 'img', img: img, token: token, big: !!big, tint: tint || null, started: Date.now(), dur: 900 }); }
      };
      img.onerror = function () {
        if (file === 'fx_slash.png' && !state.over) { drawSlashFallback(token); }
      };
    }
    /* V43 ANIM: a thrown object (Snare Orb, Lurefruit) flies a
     * parabola from the player token to the foe token before its
     * effect lands. kind 'orb' is the gold Snare Orb, kind 'fruit'
     * the green Lurefruit. Drawn by drawTop from b.orbFlight. */
    function throwObject(kind, fromBattler, toBattler, durMs) {
      var from = tokenRect(fromBattler);
      var to = tokenRect(toBattler);
      b.orbFlight = {
        kind: kind,
        x0: from.x + from.d / 2, y0: from.y + from.d / 2,
        x1: to.x + to.d / 2, y1: to.y + to.d / 2,
        started: Date.now(), dur: durMs || 450
      };
    }
    /* V43 ANIM: a burst of gold four-point stars, used for the
     * successful catch (item 82) and the victory confetti (item 86).
     * count stars fly out from cx, cy and fade over durMs. */
    function starBurst(cx, cy, count, durMs, color) {
      var stars = [];
      for (var i = 0; i < count; i++) {
        var ang = (i / count) * Math.PI * 2 + Math.random() * 0.5;
        stars.push({ ang: ang, dist: 14 + Math.random() * 26, size: 3 + Math.random() * 4, spin: Math.random() * Math.PI });
      }
      b.fxList.push({ kind: 'stars', cx: cx, cy: cy, stars: stars, color: color || '#ffd94d', started: Date.now(), dur: durMs || 900 });
    }
    /* V43 ANIM: Tonic heal sparkles. Green plus signs rise from the
     * player token while the HP drains back up. Drawn by drawTop. */
    function showHealFx(targetBattler) {
      var token = tokenRect(targetBattler);
      var parts = [];
      for (var i = 0; i < 9; i++) {
        parts.push({ x: (Math.random() - 0.5) * token.d * 0.7, delay: Math.random() * 0.35, size: 3 + Math.random() * 3 });
      }
      b.fxList.push({ kind: 'heal', token: token, parts: parts, started: Date.now(), dur: 1100 });
      b.healGlowAt = Date.now();
    }
    /* V43 ANIM: a faint leaves a small grey-white poof where the
     * sprite stood, so the sink and fade has a landing. Called
     * wherever a faint flag is set, never from the draw loop. */
    function playFaint(battler) {
      var token = tokenRect(battler);
      var parts = [];
      for (var i = 0; i < 7; i++) {
        var ang = (i / 7) * Math.PI * 2 + Math.random() * 0.6;
        parts.push({ ang: ang, dist: 6 + Math.random() * 12, size: 3 + Math.random() * 4 });
      }
      b.fxList.push({ kind: 'poof', cx: token.x + token.d / 2, cy: token.y + token.d - 8, parts: parts, started: Date.now(), dur: 600 });
    }
    /* V12 1v1 POLISH: big damage number, dark backing with a gold
     * edge so it reads on the pale sky, centered on the target
     * instead of parked at the canvas top edge. Visible 1200 ms.
     * V43 ANIM: the number pops in with an overshoot scale, rises
     * on an ease-out curve, and its color names the effectiveness:
     * gold for super effective, grey for not very effective, white
     * otherwise. The effectiveness value rides on the entry, the
     * damage math is untouched. */
    function showDamageNumber(targetBattler, amount, eff) {
      var token = tokenRect(targetBattler);
      b.dmgList.push({ text: '-' + amount, cx: token.x + token.d / 2, cy: token.y + token.d / 2 - 6, eff: (typeof eff === 'number') ? eff : 1, started: Date.now(), dur: 1200 });
    }

    /* Slow HP drain: 0.5s pause after the attack, then a slow drain.
     * The plates draw b.foeShownHp / b.myShownHp, so the drain animates
     * the shown value while battler.hp already holds the final value.
     * V43 ANIM: the tick eases out (fast at first, settling into the
     * final value) instead of marching linearly, and the ghost HP
     * (b.foeGhostHp / b.myGhostHp) is left behind at the old value:
     * the render loop chases it down after the shown value, drawing
     * the classic white damage bar behind the drain. */
    function drainHp(battler, fromHp, toHp) {
      return new Promise(function (resolve) {
        var total = Math.abs(fromHp - toHp);
        if (total === 0) { syncShown(); resolve(); return; }
        /* FAST FORWARD: the drain duration scales, floor 200 ms. The
         * step interval scales through later(), so the step count
         * stays the same at every speed. */
        var duration = scaleMs(clamp(600 + total * 45, 700, 2600), 200);
        var start = Date.now();
        var step = function () {
          var t = clamp((Date.now() - start) / duration, 0, 1);
          var e = easeOutQuad(t);
          var shown = Math.round(fromHp + (toHp - fromHp) * e);
          if (battler.isPlayerSide) { b.myShownHp = shown; } else { b.foeShownHp = shown; }
          if (t >= 1) {
            battler.hp = toHp;
            syncShown();
            resolve();
          } else {
            later(step, 50);
          }
        };
        later(step, 500);
      });
    }

    /* ----- canvas drawing ----- */
    function tokenAnim(battler, now) {
      /* Returns the draw offset, rotation, alpha and scale for a token.
       * Idle bob, entrance, shake, wobble and faint all come from
       * timestamps, so the render loop needs no per-frame state of its
       * own. V43 ANIM: every curve here is eased. The entrance
       * overshoots and settles (ease-out-back), the hit shake is a
       * decaying sine with a squash instead of a stepped stutter,
       * the wobble rings three times and dies away, the faint
       * accelerates down with a tilt, and the idle bob drifts on
       * two axes with a breathing scale so the two tokens never
       * move in lockstep. */
      var out = { dx: 0, dy: 0, rot: 0, alpha: 1, sx: 1, sy: 1 };
      var isMine = battler.isPlayerSide;
      /* FAST FORWARD: entrance, shake, wobble and faint all run on
       * scaled elapsed time, so they finish 2x / 4x faster. The idle
       * bob below is ambient and stays at normal speed. */
      var enterMs = (now - b.introAt) * currentSpeed;
      if (enterMs < 600) {
        var p = easeOutBack(enterMs / 600);
        if (isMine) { out.dy = (1 - p) * 30; out.alpha = clamp(p, 0, 1); }
        else { out.dx = (1 - p) * 45; out.alpha = clamp(p, 0, 1); }
        out.sx = 0.85 + 0.15 * clamp(p, 0, 1);
        out.sy = 0.85 + 0.15 * clamp(p, 0, 1);
        return out;
      }
      var shakeAt = isMine ? b.myShakeAt : b.foeShakeAt;
      var shakeMs = (now - shakeAt) * currentSpeed;
      /* V43 ANIM: hit shake is a decaying sine, four swings dying
       * to zero over 450 ms, with a squash on the first swing, so
       * the hit reads as an impact, not a stutter. */
      if (shakeMs >= 0 && shakeMs < 450) {
        var decay = 1 - shakeMs / 450;
        out.dx = Math.sin((shakeMs / 450) * Math.PI * 4) * 8 * decay;
        out.dy = Math.abs(Math.sin((shakeMs / 450) * Math.PI * 2)) * -2 * decay;
        var squash = 1 - 0.07 * Math.sin(Math.min(1, shakeMs / 150) * Math.PI);
        out.sx = 2 - squash;
        out.sy = squash;
      }
      var wobbleAt = isMine ? 0 : b.foeWobbleAt;
      var wobbleMs = (now - wobbleAt) * currentSpeed;
      /* V43 ANIM: the catch wobble rings three times and dies away
       * instead of one even sine swing. */
      if (!isMine && wobbleMs >= 0 && wobbleMs < 550) {
        var wdecay = 1 - wobbleMs / 550;
        out.rot = Math.sin((wobbleMs / 550) * Math.PI * 2 * 2.5) * 0.16 * wdecay;
        out.dy += Math.sin((wobbleMs / 550) * Math.PI * 2) * -2 * wdecay;
      }
      /* V43 ANIM: a Snare Orb breaking open pops the foe back with
       * an overshoot scale punch. */
      var popMs = isMine ? -1 : (now - b.foePopAt) * currentSpeed;
      if (!isMine && popMs >= 0 && popMs < 350) {
        var pop = easeOutBack(popMs / 350);
        out.sx = 0.7 + 0.3 * pop;
        out.sy = 0.7 + 0.3 * pop;
      }
      var faintAt = isMine ? b.myFaintAt : b.foeFaintAt;
      var fainted = isMine ? b.myFainted : b.foeFainted;
      if (fainted) {
        /* V43 ANIM: the faint accelerates down (ease-in) and tips
         * over as it sinks, instead of a straight linear drop. */
        var f = faintAt ? clamp((now - faintAt) * currentSpeed / 600, 0, 1) : 1;
        var fe = easeInQuad(f);
        out.alpha = 1 - f;
        out.dy = fe * 15;
        out.rot = fe * 0.35;
        return out;
      }
      /* V43 ANIM: Lurefruit calms the foe, it drifts a step closer
       * and holds there while the lure lasts. */
      if (!isMine && state.lureActive && b.lureAt) {
        var lureMs = (now - b.lureAt) * currentSpeed;
        out.dx -= 6 * easeOutCubic(lureMs / 500);
      }
      /* V43 ANIM: idle life on two axes with a breathing scale.
       * The foe sways wider and faster than the player, and the
       * two periods are coprime so they never sync up. */
      var period = isMine ? 1300 : 1100;
      var phase = isMine ? 0 : 1.7;
      var sway = isMine ? 1 : 1.6;
      out.dy = Math.sin((now / period) * Math.PI * 2 + phase) * -2;
      out.dx = Math.sin((now / (period * 1.7)) * Math.PI * 2 + phase) * sway;
      var breathe = 1 + Math.sin((now / (period * 2.3)) * Math.PI * 2 + phase) * 0.015;
      out.sx *= breathe;
      out.sy *= breathe;
      return out;
    }

    function drawToken(ctx, battler, now) {
      var rect = tokenRect(battler);
      var isMine = battler.isPlayerSide;
      var anim = tokenAnim(battler, now);
      var cx = rect.x + rect.d / 2 + anim.dx;
      var cy = rect.y + rect.d / 2 + anim.dy;
      var d = rect.d;
      ctx.save();
      ctx.globalAlpha = anim.alpha;
      /* V93 D3: a planted ground shadow, never a floating one. It
       * sits on the token's ground line (rect bottom), not on the
       * bobbed sprite center, so it stays put while the idle bob
       * moves the sprite. Two passes, a wide soft outer ellipse
       * and a darker inner one, so it reads as a ground shadow on
       * sky, grass or dock alike. */
      var shX = rect.x + rect.d / 2;
      var shY = rect.y + rect.d - 3;
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.beginPath();
      ctx.ellipse(shX, shY, d * 0.48, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(shX, shY, d * 0.38, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      /* V43 ANIM: a soft aura behind the token. Green while the
       * Lurefruit calm holds on the foe, green while the Tonic heal
       * glow is fresh on the player. Both breathe on a sine. */
      var glowMs = -1;
      var glowColor = null;
      if (!isMine && state.lureActive && b.lureAt) {
        glowMs = (now - b.lureAt) * currentSpeed;
        glowColor = '63,174,74';
      } else if (isMine && b.healGlowAt) {
        glowMs = (now - b.healGlowAt) * currentSpeed;
        if (glowMs < 1100) { glowColor = '63,174,74'; } else { glowMs = -1; }
      }
      if (glowMs >= 0 && glowColor) {
        var glowA = state.lureActive && !isMine
          ? 0.30 + 0.12 * Math.sin((now / 600) * Math.PI * 2)
          : 0.30 * (1 - glowMs / 1100);
        var glowR = d * 0.62;
        var grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, glowR);
        grad.addColorStop(0, 'rgba(' + glowColor + ',' + clamp(glowA, 0, 1).toFixed(2) + ')');
        grad.addColorStop(1, 'rgba(' + glowColor + ',0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.translate(cx, cy);
      if (anim.rot) { ctx.rotate(anim.rot); }
      if (anim.sx !== 1 || anim.sy !== 1) { ctx.scale(anim.sx, anim.sy); }
      ctx.translate(-cx, -cy);
      /* Sprite drawn full size, bottom anchored, never clipped. */
      var img = null;
      var letter = battler.displayName.charAt(0);
      if (isMine) {
        /* V9-SPRITES: a swapped-in Bondkin draws its bloodline battle
         * sprite. loadImage caches, so calling it per frame is safe.
         * v13: no letter-tile fallback; every battler has art. */
        if (battler.kind === 'bondkin') { img = battler.sprite ? loadImage(asset(battler.sprite)) : null; letter = battler.displayName.charAt(0); }
        /* V35-FIXA item 8: in 1v1 battles the Wildlife fights, never
         * the trainer. A Wildlife battler draws its own sprite from
         * the party record. Only the cold-open Defender keeps the
         * trainer image, because its own species file IS the trainer
         * back sprite. */
        else if (battler.kind === 'wildlife' && battler.species !== 'Defender') { img = battler.sprite ? loadImage(asset(battler.sprite)) : null; }
        else { img = myImg; }
      } else {
        img = foeImg;
      }
      if (imageReady(img)) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, cx - d / 2, cy - d / 2, d, d);
      }
      ctx.restore();
    }

    /* V43 ANIM: the plate takes the ghost HP and the already lerped
     * bar color. The ghost draws as a white segment behind the live
     * bar, the classic damage trail, and a red plate throbs gently
     * instead of sitting flat. Pass ghostHp null to skip the trail. */
    /* V149 IDENTITY INK: same code as engine dialogue tags and grid
     * labels (gold Mankind, blue Bondkin, green Wildlife, red
     * Thirteen, white angel and Hidden), read off the battler.
     * Name overrides first: Maren is Thirteen whatever her species
     * record says, the cold-open Defender is Mankind, and the five
     * Bondkin bloodlines read blue even by species name alone. */
    function identityBattlerColor(bt) {
      var nm = String((bt && (bt.displayName || bt.name)) || '').toLowerCase();
      var sp = String((bt && bt.species) || '').toLowerCase();
      if (nm.indexOf('maren') !== -1 || sp === 'maren') { return '#ff6a5a'; }
      if (nm.indexOf('angel') !== -1 || nm.indexOf('hidden') !== -1) { return '#ffffff'; }
      if (sp === 'defender') { return '#ffe98a'; }
      var blood = ['elf', 'harefolk', 'drakescale', 'puffkin', 'elderkin',
        'aelindra', 'pip', 'halden', 'marnie', 'cinder'];
      for (var bi = 0; bi < blood.length; bi++) {
        if (sp === blood[bi] || nm === blood[bi]) { return '#8ab4f8'; }
      }
      var kind = String((bt && bt.kind) || '').toLowerCase();
      if (kind === 'bondkin') { return '#8ab4f8'; }
      if (kind === 'wildlife') { return '#9ad86a'; }
      if (kind === 'thirteen') { return '#ff6a5a'; }
      if (kind === 'hidden') { return '#ffffff'; }
      return '#ffe98a';
    }
    function drawPlate(ctx, rect, name, level, hp, maxHp, showNumbers, xp, xpNext, ghostHp, barColorHex, nameInk) {
      ctx.save();
      /* V93 D3: pause-menu chrome. Navy body, gold border, gold
       * rules top and bottom, cream text, so the plates match the
       * deck instead of reading as plain white boxes. */
      ctx.fillStyle = '#d9a441';
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      ctx.fillStyle = '#20242a';
      ctx.fillRect(rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4);
      ctx.fillStyle = '#10131a';
      ctx.fillRect(rect.x + 4, rect.y + 4, rect.w - 8, rect.h - 8);
      ctx.fillStyle = '#d9a441';
      ctx.fillRect(rect.x + 4, rect.y + 4, rect.w - 8, 2);
      ctx.fillStyle = '#d9a441';
      ctx.fillRect(rect.x + 4, rect.y + rect.h - 6, rect.w - 8, 2);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 8px monospace';
      ctx.textBaseline = 'top';
      /* V4 FIX: shrink a long plate name to fit instead of truncating
       * it. "MAREN SALTWRIGHT" at 8px is wider than the name area, so
       * try 8px, then 7px, then 6px, and only truncate with an
       * ellipsis if it still does not fit at 6px. Short names stay at
       * 8px, untouched. No em dashes in any visible text. */
      var lvText = 'Lv ' + level;
      var nameText = upperName(name);
      var nameSize = 8;
      var lvWidth = 0;
      var maxNameWidth = 0;
      while (nameSize >= 6) {
        ctx.font = 'bold ' + nameSize + 'px monospace';
        lvWidth = ctx.measureText(lvText).width;
        maxNameWidth = rect.w - 6 - 4 - lvWidth - 6;
        if (ctx.measureText(nameText).width <= maxNameWidth) { break; }
        nameSize -= 1;
      }
      if (ctx.measureText(nameText).width > maxNameWidth) {
        while (nameText.length > 0 && ctx.measureText(nameText + '...').width > maxNameWidth) {
          nameText = nameText.slice(0, -1);
        }
        nameText = nameText + '...';
      }
      /* V103 FIX: the top gold rule sits at rect.y + 4, 2 px tall,
       * and the name and level used to draw at rect.y + 4 too, so
       * the rule struck through GHOUL, WHELP, Lv 5 and Lv 6. The
       * name row now starts at rect.y + 8, below the rule. The HP
       * bar at rect.y + 16 is untouched. */
      ctx.fillStyle = nameInk || '#ffe9a8';
      ctx.fillText(nameText, rect.x + 6, rect.y + 8);
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText(lvText, rect.x + rect.w - 6 - lvWidth, rect.y + 8);
      /* HP bar. */
      var barX = rect.x + 6;
      var barY = rect.y + 16;
      var barW = rect.w - 12;
      ctx.fillStyle = '#20242a';
      ctx.fillRect(barX - 1, barY - 1, barW + 2, 7);
      ctx.fillStyle = '#888888';
      ctx.fillRect(barX, barY, barW, 5);
      var hpFrac = clamp(hp / Math.max(1, maxHp), 0, 1);
      /* V43 ANIM: the white ghost segment trails behind the live bar
       * while the drain settles, then vanishes. */
      if (typeof ghostHp === 'number' && ghostHp > hp) {
        var ghostFrac = clamp(ghostHp / Math.max(1, maxHp), 0, 1);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(barX + Math.round(barW * hpFrac), barY, Math.round(barW * (ghostFrac - hpFrac)), 5);
      }
      ctx.fillStyle = barColorHex || hpColor(hp, maxHp);
      ctx.fillRect(barX, barY, Math.round(barW * hpFrac), 5);
      /* V43 ANIM: a red plate throbs, a soft white wash breathing
       * over the bar on a 700 ms sine, so low HP is felt, not just
       * read. */
      if (hpFrac <= 0.208 && hpFrac > 0) {
        var pulse = 0.12 + 0.10 * Math.sin((Date.now() / 700) * Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,' + pulse.toFixed(2) + ')';
        ctx.fillRect(barX, barY, Math.round(barW * hpFrac), 5);
      }
      if (showNumbers) {
        ctx.font = 'bold 7px monospace';
        ctx.fillStyle = '#ffe9a8';
        var num = hp + ' / ' + maxHp;
        ctx.fillText(num, rect.x + rect.w - 6 - ctx.measureText(num).width, barY + 9);
        /* XP bar. */
        var xpY = barY + 20;
        ctx.fillStyle = '#cfc4a0';
        ctx.fillRect(barX, xpY, barW, 3);
        ctx.fillStyle = '#4a90d9';
        ctx.fillRect(barX, xpY, Math.round(barW * clamp((xp || 0) / Math.max(1, xpNext || 1), 0, 1)), 3);
      }
      ctx.restore();
    }

    /* V43 ANIM: the slash fallback is a real cut now. Two arcs
     * (white outer, blue inner) sweep with motion streaks trailing
     * behind the leading edge, six star sparks fly out and fade,
     * and a white impact disc flashes at the arc center as the cut
     * lands. Same 550 ms, same trigger, far more read. */
    function drawSlash(ctx, entry, now) {
      var token = entry.token;
      var t = clamp((now - entry.started) * currentSpeed / 550, 0, 1);
      var cx = token.x + token.d / 2;
      var cy = token.y + token.d / 2;
      var size = 44;
      ctx.save();
      ctx.lineCap = 'round';
      var a0 = -0.4 + t * 1.6;
      /* Motion streaks trail the leading edge. */
      for (var s = 3; s >= 1; s--) {
        var sa = a0 - s * 0.18;
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.25 - s * 0.05).toFixed(2) + ')';
        ctx.lineWidth = Math.max(1, size * 0.06);
        ctx.beginPath(); ctx.arc(cx, cy, size * 0.45, sa - 1.1, sa + 0.5); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = Math.max(2, size * 0.10);
      ctx.beginPath(); ctx.arc(cx, cy, size * 0.45, a0 - 1.1, a0 + 0.5); ctx.stroke();
      ctx.strokeStyle = 'rgba(180,220,255,0.9)';
      ctx.lineWidth = Math.max(1, size * 0.045);
      ctx.beginPath(); ctx.arc(cx, cy, size * 0.45, a0 - 0.9, a0 + 0.3); ctx.stroke();
      /* Impact disc flashes as the cut lands, around a third in. */
      var disc = clamp(1 - Math.abs(t - 0.35) / 0.25, 0, 1);
      if (disc > 0) {
        ctx.fillStyle = 'rgba(255,255,255,' + (disc * 0.5).toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(cx, cy, size * 0.30 * (0.5 + disc * 0.5), 0, Math.PI * 2); ctx.fill();
      }
      for (var i = 0; i < 6; i++) {
        var ang = a0 + (i - 2.5) * 0.35;
        var r1 = size * (0.30 + t * 0.35);
        var r2 = r1 + size * 0.16;
        /* V43 ANIM: sparks are four-point stars that shrink as they
         * fly, not plain lines. */
        var sparkA = clamp(1 - t * 1.2, 0, 1);
        var mx = cx + Math.cos(ang) * r2;
        var my = cy + Math.sin(ang) * r2;
        var sl = 3 + 2 * (1 - t);
        ctx.strokeStyle = (i % 2 === 0) ? 'rgba(255,255,255,' + sparkA.toFixed(2) + ')' : 'rgba(255,233,138,' + sparkA.toFixed(2) + ')';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(mx - sl, my); ctx.lineTo(mx + sl, my);
        ctx.moveTo(mx, my - sl); ctx.lineTo(mx, my + sl);
        ctx.stroke();
      }
      ctx.restore();
    }

    /* V43 ANIM: a burst of gold four-point stars flying out from a
     * point, used for the catch celebration and the victory burst. */
    function drawStarBurst(ctx, entry, now) {
      var t = clamp((now - entry.started) * currentSpeed / entry.dur, 0, 1);
      var e = easeOutCubic(t);
      ctx.save();
      for (var i = 0; i < entry.stars.length; i++) {
        var st = entry.stars[i];
        var sx = entry.cx + Math.cos(st.ang) * st.dist * e;
        var sy = entry.cy + Math.sin(st.ang) * st.dist * e - e * 6;
        var sl = st.size * (1 - t * 0.5);
        var rot = st.spin + t * 1.5;
        ctx.strokeStyle = entry.color;
        ctx.globalAlpha = clamp(1 - t, 0, 1);
        ctx.lineWidth = 1.5;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.moveTo(-sl, 0); ctx.lineTo(sl, 0);
        ctx.moveTo(0, -sl); ctx.lineTo(0, sl);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
    /* V43 ANIM: green plus signs rising off the healed token. */
    function drawHealFx(ctx, entry, now) {
      var token = entry.token;
      var cx = token.x + token.d / 2;
      var cy = token.y + token.d / 2;
      ctx.save();
      for (var i = 0; i < entry.parts.length; i++) {
        var pt = entry.parts[i];
        var lt = clamp(((now - entry.started) * currentSpeed / entry.dur - pt.delay) / 0.65, 0, 1);
        if (lt <= 0 || lt >= 1) { continue; }
        var px = cx + pt.x;
        var py = cy - easeOutCubic(lt) * 34;
        var ps = pt.size;
        ctx.strokeStyle = 'rgba(120,220,140,' + (1 - lt).toFixed(2) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px - ps, py); ctx.lineTo(px + ps, py);
        ctx.moveTo(px, py - ps); ctx.lineTo(px, py + ps);
        ctx.stroke();
      }
      ctx.restore();
    }
    /* V43 ANIM: a grey-white poof where a fainted sprite stood. */
    function drawPoof(ctx, entry, now) {
      var t = clamp((now - entry.started) * currentSpeed / entry.dur, 0, 1);
      var e = easeOutCubic(t);
      ctx.save();
      for (var i = 0; i < entry.parts.length; i++) {
        var pp = entry.parts[i];
        var px = entry.cx + Math.cos(pp.ang) * pp.dist * e;
        var py = entry.cy + Math.sin(pp.ang) * pp.dist * e * 0.6 - e * 4;
        ctx.fillStyle = 'rgba(220,220,220,' + (0.7 * (1 - t)).toFixed(2) + ')';
        ctx.beginPath();
        ctx.arc(px, py, pp.size * (1 - t * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    /* V12 1v1 POLISH: whole-canvas shake while a token shake is
     * running, plus or minus 6 px, so the hit lands on the whole
     * screen and not just the sprite.
     * V43 ANIM: the shake is a decaying two-frequency wobble instead
     * of a stepped sequence, and b.shakeMag scales it, so the
     * scripted loss can hit harder than a normal strike. */
    function canvasShake(now) {
      var at = Math.max(b.myShakeAt, b.foeShakeAt);
      var ms = (now - at) * currentSpeed;
      if (ms < 0 || ms >= 450) { return { dx: 0, dy: 0 }; }
      var decay = 1 - ms / 450;
      var mag = b.shakeMag || 1;
      return {
        dx: Math.sin(ms * 0.055) * 6 * decay * mag,
        dy: Math.cos(ms * 0.043) * 4 * decay * mag
      };
    }

    /* V28: the battle-start prompt used to be a dark panel drawn
     * over the middle of the field while the intro lines played,
     * covering the trainer sprite. It moved into the message box
     * hint band (drawBottom, same two lines as the press prompt),
     * so the field stays fully visible during the intro. The old
     * drawIntroPrompt is deleted, not just uncalled. */

    /* V29: the victory banner used to be a dark panel drawn over
     * the middle of the field while the win lines played, covering
     * the fainted foe's lower half and the trainer's head. It moved
     * into the message box as a gold title line (drawBottom, while
     * winBannerAt is set), so the field stays fully visible during
     * the victory sequence. The old drawWinBanner is deleted, not
     * just uncalled. */

    /* V43 ANIM: one step of the bar color lerp toward the band
     * color for the shown HP, so the bar melts green to yellow to
     * red instead of snapping. Returns a hex string. */
    function stepBarColor(cur, hp, maxHp) {
      var target = hpColor(hp, maxHp);
      if (!cur) { return target; }
      if (cur === target) { return cur; }
      var mixed = mixRgb(hexRgb(cur), hexRgb(target), 0.18);
      var tRgb = hexRgb(target);
      if (Math.abs(mixed[0] - tRgb[0]) < 3 && Math.abs(mixed[1] - tRgb[1]) < 3 && Math.abs(mixed[2] - tRgb[2]) < 3) { return target; }
      return rgbHex(mixed);
    }

    /* V93 D3: procedural arena ground. The painted backdrop keeps
     * its sky, but the field gets a real ground: a two-tone rolling
     * hill ridge at the horizon (grass only), dirt patches and
     * grass-blade clusters scattered over the ground band, all from
     * a fixed hash so the texture never flickers between frames.
     * Harbor and hall keep their own art and get no ground pass. */
    function hash01(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
    function drawArenaGround(ctx) {
      var key = String(environment || 'grass').toLowerCase();
      if (BACKGROUNDS[key]) { /* key stays */ }
      else if (BACKGROUND_ALIASES[key]) { key = BACKGROUND_ALIASES[key]; }
      else { key = 'grass'; }
      if (key !== 'grass' && key !== 'mountain') { return; }
      var groundTop = 78;
      if (key === 'grass') {
        /* Far hill, lighter sage, then a nearer deeper hill, both
         * as wide ellipse caps straddling the ground line so the
         * horizon rolls instead of banding flat. The foe token's
         * feet sit on this ground now, not on open sky. */
        ctx.fillStyle = '#6da05c';
        ctx.beginPath();
        ctx.ellipse(66, groundTop + 12, 132, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4f8340';
        ctx.beginPath();
        ctx.ellipse(196, groundTop + 16, 146, 20, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      /* Dirt patches: soft brown ellipses, low alpha. */
      var i, px, py, pw, ph;
      for (i = 0; i < 9; i++) {
        px = 8 + hash01(i * 3 + 1) * (W - 16);
        py = groundTop + 8 + hash01(i * 3 + 2) * (H - groundTop - 16);
        pw = 8 + hash01(i * 3 + 3) * 14;
        ph = 3 + hash01(i * 5 + 1) * 3;
        ctx.fillStyle = 'rgba(138,107,63,0.28)';
        ctx.beginPath();
        ctx.ellipse(px, py, pw, ph, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      /* Grass blade clusters: short dark and light strokes. */
      for (i = 0; i < 46; i++) {
        px = 4 + hash01(i * 7 + 11) * (W - 8);
        py = groundTop + 4 + hash01(i * 7 + 12) * (H - groundTop - 8);
        ctx.strokeStyle = (i % 2 === 0) ? 'rgba(38,90,40,0.55)' : 'rgba(140,190,90,0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - 1, py - 3);
        ctx.moveTo(px + 1, py);
        ctx.lineTo(px + 2, py - 3);
        ctx.stroke();
      }
      /* Speckle: tiny dark and light dots for grain. */
      for (i = 0; i < 60; i++) {
        px = 4 + hash01(i * 11 + 21) * (W - 8);
        py = groundTop + 4 + hash01(i * 11 + 22) * (H - groundTop - 8);
        ctx.fillStyle = (i % 3 === 0) ? 'rgba(20,50,20,0.35)' : 'rgba(190,230,140,0.30)';
        ctx.fillRect(px, py, 1, 1);
      }
    }

    /* V117 BATTLE PERIOD TINT: the same tints the overworld uses
     * (overworld.js PERIODS), so a battle at dusk reads as dusk.
     * Only the day-sky outdoor backdrops get it: grass and
     * mountain. Harbor is already a sunset painting and the hall
     * is an interior, exactly the two cases the overworld leaves
     * untinted too. The tint goes over the backdrop and the
     * procedural ground but under the plates and tokens, so the
     * sky and ground go dusk while the HP plates stay crisp and
     * the sprites keep their light, the same split the overworld
     * evening pass makes (labels after the tint, sprites lit). */
    function drawPeriodTint(ctx) {
      var key = String(environment || 'grass').toLowerCase();
      if (BACKGROUNDS[key]) { /* key stays */ }
      else if (BACKGROUND_ALIASES[key]) { key = BACKGROUND_ALIASES[key]; }
      else { key = 'grass'; }
      if (key !== 'grass' && key !== 'mountain') { return; }
      var p = battlePeriod;
      if (p === 'day') { return; }
      if (p === 'morning') {
        ctx.fillStyle = 'rgba(70,90,140,0.18)';
        ctx.fillRect(0, 0, W, H);
        return;
      }
      if (p === 'afternoon') {
        ctx.fillStyle = 'rgba(255,140,40,0.16)';
        ctx.fillRect(0, 0, W, H);
        return;
      }
      if (p === 'evening') {
        /* V142: evening eased to match the overworld V132 easing
         * (overworld.js PERIOD_TINTS + dusk stops 0.38/0.26/0.14).
         * The stale battle stops (flat 0.48 + dusk top 0.62, about
         * 0.80 dark at the sky top) beat night (flat 0.52 + gradient
         * 0.22, about 0.63), so the evening sky top read DARKER
         * than night (V117-TINT-01: evening skyTopCenter 71.6 vs
         * night 96.8). The eased stops put night darkest at every
         * stop again: evening flat 0.30 + top 0.38 darkens about
         * 0.57 at the sky top, night about 0.63. */
        ctx.fillStyle = 'rgba(72,58,104,0.30)';
        ctx.fillRect(0, 0, W, H);
        var dusk = ctx.createLinearGradient(0, 0, 0, H);
        dusk.addColorStop(0, 'rgba(16,16,58,0.38)');
        dusk.addColorStop(0.55, 'rgba(40,26,74,0.26)');
        dusk.addColorStop(1, 'rgba(255,130,55,0.14)');
        ctx.fillStyle = dusk;
        ctx.fillRect(0, 0, W, H);
        return;
      }
      if (p === 'night') {
        ctx.fillStyle = 'rgba(16,18,48,0.52)';
        ctx.fillRect(0, 0, W, H);
        var nightGrad = ctx.createLinearGradient(0, 0, 0, H);
        nightGrad.addColorStop(0, 'rgba(6,8,30,0.22)');
        nightGrad.addColorStop(0.55, 'rgba(10,12,44,0.15)');
        nightGrad.addColorStop(1, 'rgba(14,16,50,0.07)');
        ctx.fillStyle = nightGrad;
        ctx.fillRect(0, 0, W, H);
        return;
      }
    }

    function drawTop(now) {
      var ctx = topCtx;
      ctx.fillStyle = '#7fae6a';
      ctx.fillRect(0, 0, W, H);
      /* V12 1v1 POLISH: the scene shakes as one canvas, plates,
       * tokens, effects and damage numbers together. */
      var sh = canvasShake(now);
      ctx.save();
      ctx.translate(sh.dx, sh.dy);
      if (imageReady(bgImg)) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(bgImg, 0, 0, W, H);
      }
      /* V93 D3: the procedural ground pass, over the backdrop and
       * under the plates and tokens, so the sprites stand on
       * textured ground. */
      drawArenaGround(ctx);
      /* V117: the period tint, over the backdrop and ground, under
       * the plates and tokens, so the sky agrees with the header. */
      drawPeriodTint(ctx);
      /* V43 ANIM: bar colors ease toward their band each frame. */
      b.foeBarColor = stepBarColor(b.foeBarColor, b.foeShownHp, foe.maxHp);
      b.myBarColor = stepBarColor(b.myBarColor, b.myShownHp, active.maxHp);
      drawPlate(ctx, FOE_PLATE, foe.displayName, foe.level, b.foeShownHp, foe.maxHp, false, 0, 0, b.foeGhostHp, b.foeBarColor, identityBattlerColor(foe));
      drawToken(ctx, foe, now);
      drawToken(ctx, active, now);
      /* V43 ANIM: the catch wobble has a visible subject. While the
       * foe is swallowed, a gold Snare Orb rests on the foe's ground
       * shadow and rocks with the same damped wobble the token
       * would have, so the three wobbles read on screen instead of
       * turning an already faded sprite. */
      var wobMs = (now - b.foeWobbleAt) * currentSpeed;
      if (b.foeFainted && wobMs >= 0 && wobMs < 550) {
        var wobRot = Math.sin((wobMs / 550) * Math.PI * 2 * 2.5) * 0.16 * (1 - wobMs / 550);
        var wobX = FOE_TOKEN.x + FOE_TOKEN.d / 2;
        var wobY = FOE_TOKEN.y + FOE_TOKEN.d - 10;
        ctx.save();
        ctx.translate(wobX, wobY);
        ctx.rotate(wobRot);
        ctx.fillStyle = '#d9a441';
        ctx.beginPath();
        ctx.ellipse(0, 0, 9, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#8a6414';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#fff3c4';
        ctx.beginPath();
        ctx.arc(-3, -3, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8a6414';
        ctx.fillRect(-1.5, -9, 3, 3);
        ctx.restore();
      }
      drawPlate(ctx, MY_PLATE, active.displayName, active.level, b.myShownHp, active.maxHp, true, active.xp, active.xpNext, b.myGhostHp, b.myBarColor, identityBattlerColor(active));
      /* Effects. FAST FORWARD: effect and damage number lifetimes run
       * on scaled elapsed time, so they clear 2x / 4x faster. */
      b.fxList = b.fxList.filter(function (e) { return (now - e.started) * currentSpeed < e.dur; });
      b.fxList.forEach(function (e) {
        if (e.kind === 'slash') { drawSlash(ctx, e, now); return; }
        if (e.kind === 'stars') { drawStarBurst(ctx, e, now); return; }
        if (e.kind === 'heal') { drawHealFx(ctx, e, now); return; }
        if (e.kind === 'poof') { drawPoof(ctx, e, now); return; }
        if (!imageReady(e.img)) { return; }
        var size = e.big ? 95 : 48;
        var cx = e.token.x + e.token.d / 2 - size / 2;
        var cy = e.token.y + e.token.d / 2 - size / 2;
        var p = clamp((now - e.started) * currentSpeed / 550, 0, 1);
        /* V43 ANIM: the image glows in the move color behind the
         * sprite, punches in past full size and settles, and turns
         * a little as it lands. */
        if (e.tint) {
          var tintRgb = hexRgb(e.tint);
          var tg = ctx.createRadialGradient(cx + size / 2, cy + size / 2, 2, cx + size / 2, cy + size / 2, size * 0.7);
          tg.addColorStop(0, 'rgba(' + tintRgb[0] + ',' + tintRgb[1] + ',' + tintRgb[2] + ',' + (0.45 * (1 - p)).toFixed(2) + ')');
          tg.addColorStop(1, 'rgba(' + tintRgb[0] + ',' + tintRgb[1] + ',' + tintRgb[2] + ',0)');
          ctx.fillStyle = tg;
          ctx.beginPath();
          ctx.arc(cx + size / 2, cy + size / 2, size * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
        var sc = 0.4 + 0.75 * easeOutBack(p);
        var s = size * sc;
        ctx.save();
        ctx.globalAlpha = clamp(1.2 - p, 0, 1);
        ctx.translate(cx + size / 2, cy + size / 2);
        ctx.rotate(-0.12 + 0.22 * p);
        ctx.drawImage(e.img, -s / 2, -s / 2, s, s);
        ctx.restore();
        /* V43 ANIM: an impact ring expands from the target as the
         * effect peaks. */
        var ringP = clamp((p - 0.25) / 0.75, 0, 1);
        if (ringP > 0 && ringP < 1) {
          ctx.strokeStyle = 'rgba(255,255,255,' + (0.6 * (1 - ringP)).toFixed(2) + ')';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx + size / 2, cy + size / 2, 8 + ringP * 30, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      });
      /* V43 ANIM: the thrown Snare Orb or Lurefruit arcs from the
       * player token to the foe token with a sparkle trail. */
      if (b.orbFlight) {
        var of = b.orbFlight;
        var ot = clamp((now - of.started) * currentSpeed / of.dur, 0, 1);
        if (ot >= 1) { b.orbFlight = null; }
        else {
          var ox = of.x0 + (of.x1 - of.x0) * ot;
          var oy = of.y0 + (of.y1 - of.y0) * ot - Math.sin(ot * Math.PI) * 34;
          for (var ti = 3; ti >= 1; ti--) {
            var tt = clamp(ot - ti * 0.08, 0, 1);
            var tx = of.x0 + (of.x1 - of.x0) * tt;
            var ty = of.y0 + (of.y1 - of.y0) * tt - Math.sin(tt * Math.PI) * 34;
            ctx.fillStyle = 'rgba(255,217,77,' + (0.5 - ti * 0.12).toFixed(2) + ')';
            ctx.beginPath(); ctx.arc(tx, ty, 2, 0, Math.PI * 2); ctx.fill();
          }
          if (of.kind === 'fruit') {
            ctx.fillStyle = '#3fae4a';
            ctx.beginPath(); ctx.arc(ox, oy, 5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#2a7a3a';
            ctx.beginPath();
            ctx.moveTo(ox, oy - 5); ctx.lineTo(ox + 4, oy - 9); ctx.lineTo(ox + 1, oy - 4);
            ctx.closePath(); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.8)';
            ctx.beginPath(); ctx.arc(ox - 2, oy - 2, 1.5, 0, Math.PI * 2); ctx.fill();
          } else {
            ctx.fillStyle = '#d9a441';
            ctx.beginPath(); ctx.arc(ox, oy, 6, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#8a6414';
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.arc(ox, oy, 6, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = '#fff3c4';
            ctx.beginPath(); ctx.arc(ox - 2, oy - 2, 2, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#8a6414';
            ctx.fillRect(ox - 1, oy - 6, 2, 2);
          }
        }
      }
      /* Damage numbers, rising and fading. V12 1v1 POLISH: bold
       * 18px on a dark backing with a gold edge, centered on the
       * target, so it reads on the pale sky.
       * V43 ANIM: the number pops in past full size, rises on an
       * ease-out curve, and its color names the effectiveness: gold
       * with a star for super effective, grey for not very effective,
       * white otherwise. */
      b.dmgList = b.dmgList.filter(function (d) { return (now - d.started) * currentSpeed < d.dur; });
      b.dmgList.forEach(function (d) {
        var p = (now - d.started) * currentSpeed / d.dur;
        var y = d.cy - easeOutCubic(p) * 14;
        var pop = p < 0.25 ? easeOutBack(p / 0.25) : 1;
        var edge = d.eff > 1 ? '#ffd94d' : (d.eff < 1 ? '#9a9a9a' : '#d9a441');
        var textColor = d.eff > 1 ? '#ffd94d' : (d.eff < 1 ? '#c8c8c8' : '#ffffff');
        ctx.save();
        ctx.globalAlpha = 1 - p * p;
        ctx.translate(d.cx, y);
        ctx.scale(pop, pop);
        ctx.font = 'bold 18px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        var tw = ctx.measureText(d.text).width;
        var bw = tw + 12;
        var bh = 24;
        var bx = -bw / 2;
        var by = -bh / 2;
        if (d.eff > 1) {
          /* Super effective star behind the plate. */
          ctx.strokeStyle = '#ffd94d';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, -bh / 2 - 8); ctx.lineTo(0, bh / 2 + 8);
          ctx.moveTo(-bw / 2 - 8, 0); ctx.lineTo(bw / 2 + 8, 0);
          ctx.stroke();
        }
        roundRect(ctx, bx, by, bw, bh, 3);
        ctx.fillStyle = 'rgba(16,20,32,0.85)';
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = edge;
        ctx.stroke();
        ctx.fillStyle = textColor;
        ctx.fillText(d.text, 0, 1);
        ctx.restore();
      });
      ctx.restore();
      /* Flash. V43 ANIM: the flash bursts outward from the hit
       * target as a radial bloom over a soft fullscreen wash,
       * instead of a flat white frame with a hard peak. */
      var flashMs = (now - b.flashAt) * currentSpeed;
      if (flashMs >= 0 && flashMs < 300) {
        var fp = flashMs / 300;
        var fpeak = fp < 0.3 ? fp / 0.3 : 1 - (fp - 0.3) / 0.7;
        var fcx = (typeof b.flashCx === 'number') ? b.flashCx : W / 2;
        var fcy = (typeof b.flashCy === 'number') ? b.flashCy : H / 2;
        var frad = 20 + easeOutCubic(fp) * 130;
        var fgrad = ctx.createRadialGradient(fcx, fcy, 2, fcx, fcy, frad);
        fgrad.addColorStop(0, 'rgba(255,255,255,' + (0.9 * fpeak).toFixed(2) + ')');
        fgrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = fgrad;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(255,255,255,' + (0.35 * fpeak).toFixed(2) + ')';
        ctx.fillRect(0, 0, W, H);
      }
      /* Scripted loss cinematic: Maren portrait card with a gold
       * border, then a slow fade to black.
       * V43 ANIM: the card punches in with an overshoot scale and
       * fade, letterbox bars slide in with it, and a dark red
       * vignette breathes behind it, so the loss feels staged
       * instead of pasted on. */
      if (b.marenCardAt) {
        var cardMs = (now - b.marenCardAt) * currentSpeed;
        var cardP = easeOutBack(cardMs / 400);
        var cardA = clamp(cardMs / 250, 0, 1);
        var lbH = 12 * easeOutCubic(cardMs / 400);
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, W, lbH);
        ctx.fillRect(0, H - lbH, W, lbH);
        var vig = 0.18 + 0.07 * Math.sin((now / 800) * Math.PI * 2);
        var vgrad = ctx.createRadialGradient(128, 64, 10, 128, 64, 120);
        vgrad.addColorStop(0, 'rgba(120,0,0,0)');
        vgrad.addColorStop(1, 'rgba(120,0,0,' + vig.toFixed(2) + ')');
        ctx.fillStyle = vgrad;
        ctx.fillRect(0, 0, W, H);
        ctx.save();
        ctx.globalAlpha = cardA;
        ctx.translate(128, 64);
        ctx.scale(cardP, cardP);
        ctx.translate(-128, -64);
        if (imageReady(marenImg)) {
          ctx.fillStyle = '#20242a';
          ctx.fillRect(84, 20, 88, 88);
          ctx.drawImage(marenImg, 88, 24, 80, 80);
          ctx.strokeStyle = '#d9a441';
          ctx.lineWidth = 4;
          ctx.strokeRect(84, 20, 88, 88);
        }
        ctx.fillStyle = '#20242a';
        ctx.fillRect(68, 112, 120, 20);
        ctx.strokeStyle = '#d9a441';
        ctx.lineWidth = 3;
        ctx.strokeRect(68, 112, 120, 20);
        ctx.fillStyle = '#ffe9a8';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('MAREN SALTWRIGHT', 128, 126);
        ctx.textAlign = 'left';
        ctx.restore();
      }
      if (b.fadeAt) {
        /* V43 ANIM: the fade to black eases in instead of marching
         * linearly, so the loss lands softly. */
        var fadeP = easeInQuad(clamp((now - b.fadeAt) * currentSpeed / 1600, 0, 1));
        ctx.fillStyle = 'rgba(0,0,0,' + fadeP.toFixed(2) + ')';
        ctx.fillRect(0, 0, W, H);
      }
      /* V43 ANIM: the victory banner is a slim gold ribbon that
       * slides down over the top of the field with an overshoot,
       * holds while gold confetti falls, then slides back up. It
       * sits above the plates, never over the sprites, and the
       * message box YOU WIN title stays alongside it. */
      if (b.winBannerAt) {
        var winMs = (now - b.winBannerAt) * currentSpeed;
        if (winMs < 2000) {
          var winIn = easeOutBack(winMs / 400);
          var winOut = winMs > 1400 ? easeInQuad((winMs - 1400) / 400) : 0;
          var ry = 22 - (1 - winIn) * 40 - winOut * 40;
          ctx.save();
          ctx.globalAlpha = clamp(1 - winOut, 0, 1);
          ctx.fillStyle = '#20242a';
          ctx.fillRect(28, ry - 2, 200, 30);
          ctx.fillStyle = '#d9a441';
          ctx.fillRect(30, ry, 196, 26);
          ctx.fillStyle = '#fffbe8';
          ctx.fillRect(32, ry + 2, 192, 22);
          ctx.fillStyle = '#20242a';
          ctx.font = 'bold 13px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('YOU WIN!', 128, ry + 13);
          ctx.restore();
          for (var ci = 0; ci < 14; ci++) {
            var cfx = (ci * 37) % 256 + Math.sin(winMs / 300 + ci) * 4;
            var cfy = ((winMs * 0.045 + ci * 31) % 110) - 8;
            var cfa = winMs > 1400 ? clamp(1 - (winMs - 1400) / 400, 0, 1) : 1;
            var cfl = 2 + (ci % 3);
            ctx.strokeStyle = (ci % 2 === 0) ? 'rgba(255,217,77,' + cfa.toFixed(2) + ')' : 'rgba(255,255,255,' + cfa.toFixed(2) + ')';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(cfx - cfl, cfy); ctx.lineTo(cfx + cfl, cfy);
            ctx.moveTo(cfx, cfy - cfl); ctx.lineTo(cfx, cfy + cfl);
            ctx.stroke();
          }
        }
      }
      /* V93 M2: no press prompt on the top canvas. The V78 strip
       * stamped the prompt over the battle scene and the player
       * plate; the prompt lives in the dialogue box alone now,
       * on one line, so the field stays fully visible. */
      /* V28: the intro prompt no longer draws here, it lives in the
       * message box hint band. V29: the win banner is gone too, it
       * lives in the message box as a title line, so the top canvas
       * stays fully visible during the victory sequence. */
      /* FAST FORWARD: the speed button, drawn last so it stays visible
       * and tappable over the tokens and the fade. */
      drawSpeedButton(ctx);
    }

    /* FAST FORWARD: the speed button, top right of the top canvas.
     * 38x16 canvas pixels, always shows the current speed. */
    function drawSpeedButton(ctx) {
      var r = SPEED_BUTTON;
      ctx.save();
      roundRect(ctx, r.x, r.y, r.w, r.h, 3);
      ctx.fillStyle = '#20242a';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#d9a441';
      ctx.stroke();
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(currentSpeed + 'x', r.x + r.w / 2, r.y + r.h / 2 + 1);
      ctx.restore();
    }

    /* OV3 (Phase B): draw a bordered panel image as a 9-slice, so the
     * corners keep their shape while the edges and center stretch to
     * the box. s is the source corner inset, c the dest corner size. */
    function drawNineSlice(ctx, img, x, y, w, h, s, c) {
      var sw = img.naturalWidth;
      var sh = img.naturalHeight;
      var mw = w - c * 2;
      var mh = h - c * 2;
      ctx.drawImage(img, 0, 0, s, s, x, y, c, c);
      ctx.drawImage(img, sw - s, 0, s, s, x + w - c, y, c, c);
      ctx.drawImage(img, 0, sh - s, s, s, x, y + h - c, c, c);
      ctx.drawImage(img, sw - s, sh - s, s, s, x + w - c, y + h - c, c, c);
      ctx.drawImage(img, s, 0, sw - s * 2, s, x + c, y, mw, c);
      ctx.drawImage(img, s, sh - s, sw - s * 2, s, x + c, y + h - c, mw, c);
      ctx.drawImage(img, 0, s, s, sh - s * 2, x, y + c, c, mh);
      ctx.drawImage(img, sw - s, s, s, sh - s * 2, x + w - c, y + c, c, mh);
      ctx.drawImage(img, s, s, sw - s * 2, sh - s * 2, x + c, y + c, mw, mh);
    }

    /* V12 1v1 POLISH: a short gold hint at the foot of the message
     * box on every input screen, telling the player what to press.
     * Only while input is live: not busy, not over, not in the
     * intro (the intro has its own prompt on the top screen). No
     * em dashes in any visible text. */
    var PANEL_HINTS = {
      commands: ['ARROWS MOVE - ENTER PICKS', 'OR TAP A BUTTON'],
      moves: ['UP/DOWN PICK - ENTER TO USE', 'B BACK - TAP A MOVE'],
      bag: ['UP/DOWN PICK - ENTER TO USE', 'B BACK - TAP AN ITEM'],
      bondkin: ['UP/DOWN PICK - ENTER SENDS', 'B BACK - TAP TO SEND OUT']
    };
    function drawPanelHint(ctx) {
      if (state.busy || state.over || b.introActive) { return; }
      var hints = PANEL_HINTS[b.panel];
      if (!hints) { return; }
      ctx.save();
      ctx.fillStyle = '#d9a441';
      ctx.fillRect(MSG_BOX.x + 12, MSG_BOX.y + MSG_BOX.h - 30, MSG_BOX.w - 24, 1); /* V186 inside frame */
      ctx.fillStyle = '#ffe9a8';
      /* V12 FIX: 6px at a +16 inset, the same inset the message
       * text uses, so the dialog art corner studs do not strike
       * through the first letter of either line. */
      ctx.font = '6px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(hints[0], MSG_BOX.x + 16, MSG_BOX.y + MSG_BOX.h - 26);
      if (hints[1]) { ctx.fillText(hints[1], MSG_BOX.x + 16, MSG_BOX.y + MSG_BOX.h - 18); }
      ctx.restore();
    }

    /* V146 D3: foe/player summary card filling the void under the
     * message box. Foe HP is a bar only, Pokemon style; the player
     * row carries numbers. Types ride the wide card only. */
    function drawBattleSummary() {
      var ctx = bottomCtx;
      var wide = (b.panel === 'commands' || b.panel === 'hidden');
      var x = MSG_BOX.x;
      var y = MSG_BOX.y + MSG_BOX.h + 5;
      var w = wide ? 242 : 128;
      var bottom = (b.panel === 'commands' && !b.pressWait && !b.introActive) ? 147 : 185;
      /* V146 D3 audit: while busy on the command screen the PLEASE
       * WAIT bar owns the band right under the message box, so the
       * summary starts below it instead of being overpainted. */
      if (wide && state.busy && !b.pressWait && !b.introActive && b.panel === 'commands') { y += 20; }
      var h = bottom - y;
      if (h < 30) { return; }
      ctx.save();
      roundRect(ctx, x, y, w, h, 2);
      ctx.fillStyle = '#20242a';
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#d9a441';
      ctx.stroke();
      var rows = [
        { tag: 'FOE', battler: foe, numbers: false },
        { tag: 'YOU', battler: active, numbers: true }
      ];
      var rowH = Math.min(30, Math.floor((h - 8) / 2));
      var rowTop = y + Math.floor((h - rowH * 2) / 2);
      rows.forEach(function (row, i) {
        var ry = rowTop + 3 + i * rowH;
        var bt = row.battler;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.font = 'bold 7px monospace'; /* V186: FOE/YOU first glyph read clipped at 6px/x+8 */
        ctx.fillStyle = '#d9a441';
        ctx.fillText(row.tag, x + 12, ry + 1);
        ctx.font = 'bold 8px monospace';
        var name = bt.displayName + '  Lv ' + bt.level;
        if (wide && bt.types && bt.types.length) {
          name += '  ' + bt.types.join('/');
        }
        var nameMax = w - 40;
        while (name.length > 1 && ctx.measureText(name).width > nameMax) {
          name = name.slice(0, -1);
        }
        /* V149 IDENTITY INK: the battler name carries its identity
         * color, the level and type suffix stays cream. */
        var namePart = name.slice(0, bt.displayName.length);
        var suffixPart = name.slice(bt.displayName.length);
        ctx.fillStyle = identityBattlerColor(bt);
        ctx.fillText(namePart, x + 32, ry);
        if (suffixPart) {
          ctx.fillStyle = '#ffe9a8';
          ctx.fillText(suffixPart, x + 32 + ctx.measureText(namePart).width, ry);
        }
        var barW = row.numbers ? w - 88 : w - 40;
        if (barW < 24) { barW = 24; }
        drawMiniBar(ctx, x + 32, ry + 12, barW, 5, bt.hp, bt.maxHp, hpColor(bt.hp, bt.maxHp));
        if (row.numbers) {
          ctx.font = '7px monospace';
          ctx.fillStyle = '#f2f2f2';
          ctx.fillText(bt.hp + ' / ' + bt.maxHp, x + 36 + barW, ry + 11);
        }
      });
      ctx.restore();
    }

    function drawBottom(now) {
      var ctx = bottomCtx;
      /* V93 M5: deck navy, not the dead grey band. The whole bottom
       * screen reads as one navy panel now. */
      ctx.fillStyle = '#10131a';
      ctx.fillRect(0, 0, W, H);
      /* Message box, dark, left side. Sharp DS corners.
       * V28: the box sizes to its text instead of always standing
       * 140 px tall: 8 top inset plus 13 per wrapped line plus the
       * 30 px hint band, 2 lines minimum and 8 lines maximum, so a
       * one-line message no longer leaves a tall empty panel. The
       * wrap runs before the box is drawn, so the height is known
       * up front and every hint and prompt anchored to MSG_BOX.h
       * follows it. */
      ctx.save();
      ctx.font = '9px monospace';
      ctx.textBaseline = 'top';
      /* V47: the message box stood 128px wide on a 256px screen,
       * so the dialogue filled only the left half while the right
       * half sat empty dark space. The right column (PANEL_BOX)
       * is only in use for the move, bag and Bondkin panels; on
       * the command strip and the hidden panel it stands empty,
       * so the box goes full width there and reads as a proper
       * dialogue box. The wrap, the 9-slice art, the hint band
       * and the continue glyph all follow MSG_BOX.w below. */
      MSG_BOX.w = (b.panel === 'commands' || b.panel === 'hidden') ? 242 : 128;
      var msgLines = wrapLines(ctx, b.msg, MSG_BOX.w - 24);
      var msgCount = Math.min(Math.max(msgLines.length, 1), 8);
      /* V29: while the win banner is up, the title line lives here
       * in the message box instead of over the field, so the top
       * canvas stays fully visible during the victory sequence.
       * The box grows by one line (13 px) and at most 7 narration
       * lines draw under the title, so nothing collides with the
       * hint band anchored at MSG_BOX.h - 32. */
      var winTitle = !!b.winBannerAt;
      var drawCount = winTitle ? Math.min(msgCount, 7) : msgCount;
      /* V146 D5: +4 top inset (12, was 8) so the first line clears
       * the dialog art top inner border instead of clipping on it. */
      var targetH = Math.min(140, Math.max(68, 12 + (drawCount + (winTitle ? 1 : 0)) * 13 + 30));
      /* V43 ANIM: the box tweens toward its target height instead
       * of snapping, so a line change glides the box open or closed
       * over a few frames. */
      if (Math.abs(targetH - b.msgBoxH) < 1) { b.msgBoxH = targetH; }
      else { b.msgBoxH += (targetH - b.msgBoxH) * 0.25; }
      MSG_BOX.h = Math.round(b.msgBoxH);
      roundRect(ctx, MSG_BOX.x, MSG_BOX.y, MSG_BOX.w, MSG_BOX.h, 2);
      if (imageReady(dialogImg)) {
        /* OV3 (Phase B): dark dialogue art as the message box. The
         * 512x128 art is 9-sliced into the 128x178 portrait box so
         * the border and corner studs keep their shape. */
        ctx.save();
        ctx.clip();
        ctx.imageSmoothingEnabled = false;
        drawNineSlice(ctx, dialogImg, MSG_BOX.x, MSG_BOX.y, MSG_BOX.w, MSG_BOX.h, 24, 12);
        ctx.restore();
      } else {
        ctx.fillStyle = '#10131a';
        ctx.fill();
      }
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#f2f2f2';
      ctx.stroke();
      ctx.fillStyle = '#f2f2f2';
      ctx.font = '9px monospace';
      ctx.textBaseline = 'top';
      /* V8 FIX: the dialog art corner diamonds straddle the 9-slice
       * seam, so they render as a vertical spike at about +12px that
       * clips the first letter of the first line. Start text at +16px
       * and narrow the wrap to match. */
      var lines = msgLines;
      var lineTop = MSG_BOX.y + 12;
      if (winTitle) {
        ctx.fillStyle = '#ffe9a8';
        ctx.font = 'bold 11px monospace';
        ctx.fillText('YOU WIN!', MSG_BOX.x + 16, MSG_BOX.y + 12);
        ctx.fillStyle = '#f2f2f2';
        ctx.font = '9px monospace';
        lineTop = MSG_BOX.y + 12 + 13;
      }
      /* V28: lines were wrapped above to size the box; at most 8
       * fit above the hint band (separator at h - 30). V29: with
       * the win title up, at most 7 narration lines fit under it. */
      for (var i = 0; i < lines.length && i < drawCount; i++) {
        ctx.fillText(lines[i], MSG_BOX.x + 16, lineTop + i * 13);
      }
      /* V28: dark footer band behind the hint band, so the dialog
       * art corner studs cannot strike through the first letter of
       * a hint or press prompt line. Only drawn when a hint or
       * prompt line is actually showing. The box borders stay
       * visible: the band stops 4 px short of every edge. */
      if ((!state.busy && !state.over && !b.introActive && PANEL_HINTS[b.panel]) || b.pressWait || b.introActive) {
        ctx.fillStyle = '#10131a';
        ctx.fillRect(MSG_BOX.x + 12, MSG_BOX.y + MSG_BOX.h - 32, MSG_BOX.w - 24, 20); /* V186: band inside 12px frame art, was overpainting it */
      }
      drawPanelHint(ctx);
      /* V14 PRESS PROMPTS: while a narration or victory line waits,
       * the message box names the key in the hint band instead of
       * leaving only the tiny v glyph. drawPanelHint already returns
       * early while busy, so this never doubles with a panel hint.
       * V28: the intro shows the same two lines here while it
       * plays, which is what replaced the old field banner. */
      if (b.pressWait || b.introActive) {
        /* V43 ANIM: the prompt fades gold to white on a sine instead
         * of blinking hard twice a second. */
        var pressS = (Math.sin((now / 450) * Math.PI) + 1) / 2;
        ctx.fillStyle = rgbHex(mixRgb(hexRgb('#ffe9a8'), hexRgb('#ffffff'), pressS));
        ctx.font = 'bold 7px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        /* V93 M2: one line, never two. The full wording fits the
         * wide box at 7px; shrink to 6px, then to the short form,
         * rather than ever wrapping or splitting across lines. */
        /* V147 D1: the intro skips on A (confirm/start) or tap,
         * never B, so its prompt names A. A pressWait line really
         * advances on B, so that prompt keeps B. */
        var promptText93 = 'PRESS B OR TAP TO CONTINUE'; /* V185: B-advance law, A does not advance text */
        ctx.font = 'bold 7px monospace';
        var promptAvail93 = MSG_BOX.x + MSG_BOX.w - 16 - (MSG_BOX.x + 16);
        if (ctx.measureText(promptText93).width > promptAvail93) {
          ctx.font = 'bold 6px monospace';
        }
        if (ctx.measureText(promptText93).width > promptAvail93) {
          promptText93 = 'PRESS B TO CONTINUE';
          ctx.font = 'bold 6px monospace';
        }
        ctx.fillText(promptText93, MSG_BOX.x + 16, MSG_BOX.y + MSG_BOX.h - 21);
      }
      /* V43 ANIM: the continue glyph fades in and out on a sine and
       * bobs a pixel, instead of blinking hard on and off. */
      var vS = (Math.sin((now / 400) * Math.PI) + 1) / 2;
      ctx.save();
      ctx.globalAlpha = 0.35 + 0.65 * vS;
      ctx.fillText('v', MSG_BOX.x + MSG_BOX.w - 20, MSG_BOX.y + MSG_BOX.h - 22 + Math.sin((now / 400) * Math.PI) * -1);
      ctx.restore();
      ctx.restore();
      b.hitRects = [];
      /* V146 D3: the void under the message box (commands, hidden,
       * and the left column beside a sub-panel) carries a foe/player
       * summary card instead of blank navy. It ends at the strip on
       * the command screen and at the screen foot when the strip is
       * hidden, so it never overlaps either. */
      drawBattleSummary();
      /* V146 D2: while a narration line waits for a press, the
       * message box prompt is the one signal. The command strip and
       * the PLEASE WAIT bar stay hidden until input is live again,
       * so three prompts never fight on one screen. Taps already
       * resolve the press before hit testing, so no hit rects are
       * needed while hidden. */
      /* V147 D1: introActive hides the strip and PLEASE WAIT the
       * same way pressWait does. The intro prompt in the message
       * box is the one signal until commands go live. */
      if (b.panel === 'commands' && !b.pressWait && !b.introActive) {
        drawCommandGrid(now);
        /* V75C F4: while the battle is busy the strip is drawn but
         * input is dead, so arrows pressed after a round look
         * ignored. Cover the strip with a busy veil until input is
         * live again, so it is never presented as ready. B still
         * advances narration: that prompt lives in the message box,
         * not the strip. */
        /* V93 M2: PLEASE WAIT gets its own slim bar above the
         * command strip, never centered over the buttons. The
         * strip stays visible but dimmed under its veil; the bar
         * sits in the empty band between the message box and the
         * strip. If the message box is tall enough to leave no
         * room there, the buttons hide for the busy moment (input
         * is dead while busy) and the bar takes the strip's place
         * instead, so it can never overlap a button label. */
        if (state.busy && !state.over) {
          var waitText93 = 'PLEASE WAIT';
          ctx.save();
          ctx.font = 'bold 8px monospace';
          var waitW93 = Math.ceil(ctx.measureText(waitText93).width) + 16;
          var waitH93 = 14;
          var waitX93 = Math.round((W - waitW93) / 2);
          var waitY93 = MSG_BOX.y + MSG_BOX.h + 6;
          if (waitY93 + waitH93 > GRID_BOX.y - 2) {
            waitY93 = GRID_BOX.y + Math.round((GRID_BOX.h - waitH93) / 2);
            ctx.fillStyle = '#10131a';
            ctx.fillRect(GRID_BOX.x, GRID_BOX.y, GRID_BOX.w, GRID_BOX.h);
          } else {
            ctx.fillStyle = 'rgba(16,19,26,0.72)';
            ctx.fillRect(GRID_BOX.x, GRID_BOX.y, GRID_BOX.w, GRID_BOX.h);
          }
          ctx.fillStyle = '#20242a';
          ctx.fillRect(waitX93, waitY93, waitW93, waitH93);
          ctx.lineWidth = 1;
          ctx.strokeStyle = '#d9a441';
          ctx.strokeRect(waitX93 + 0.5, waitY93 + 0.5, waitW93 - 1, waitH93 - 1);
          ctx.fillStyle = '#ffe9a8';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(waitText93, waitX93 + waitW93 / 2, waitY93 + waitH93 / 2 + 1);
          ctx.restore();
        }
      }
      /* V12 1v1 POLISH: the 'hidden' panel draws nothing on the
       * right side, so the command grid does not sit behind the
       * victory banner and the XP line. */
      else if (b.panel !== 'hidden' && b.panel !== 'commands') { drawPanel(now); }
    }

    function drawCommandGrid(now) {
      var ctx = bottomCtx;
      var labels = ['FIGHT', 'BAG', 'BONDKIN', 'RUN'];
      /* V23 MENU STRIP: the four commands share one row in the
       * bottom band (GRID_BOX, y 152-190), like the grid menu
       * strip, instead of a 2 by 2 block filling the right column.
       * Each button is about 57 px wide and 38 tall, so every label
       * still fits at its old size (BONDKIN at 8px, the rest at
       * 10px). Hit rects and keyboard selection are unchanged in
       * shape: left/right move one step, and up/down now do the
       * same on the single row (see handlePress). */
      var gap = 5;
      var cw = (GRID_BOX.w - gap * 3) / 4;
      var ch = GRID_BOX.h;
      for (var i = 0; i < 4; i++) {
        var x = GRID_BOX.x + i * (cw + gap);
        var y = GRID_BOX.y;
        b.hitRects.push({ x: x, y: y, w: cw, h: ch, index: i, kind: 'command' });
        ctx.save();
        /* V43 ANIM: the selected button breathes a gold glow, pops
         * a little when it is first selected, and its arrow bobs. */
        var selMs = (now - b.selAt) * currentSpeed;
        if (i === b.sel && selMs >= 0 && selMs < 200) {
          var selPop = 1 + 0.06 * Math.sin((selMs / 200) * Math.PI);
          ctx.translate(x + cw / 2, y + ch / 2);
          ctx.scale(selPop, selPop);
          ctx.translate(-(x + cw / 2), -(y + ch / 2));
        }
        if (i === b.sel) {
          var glowPulse = 0.5 + 0.5 * Math.sin((now / 500) * Math.PI * 2);
          roundRect(ctx, x - 2, y - 2, cw + 4, ch + 4, 4);
          ctx.fillStyle = 'rgba(217,164,65,' + (0.20 + 0.15 * glowPulse).toFixed(2) + ')';
          ctx.fill();
        }
        /* V93 M5: deck chrome. Navy fill, gold border, cream
         * monospace text. No white body, no colored side stripe.
         * Selected button fills gold with navy text. */
        roundRect(ctx, x, y, cw, ch, 2);
        ctx.fillStyle = (i === b.sel) ? '#d9a441' : '#20242a';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#d9a441';
        ctx.stroke();
        if (i === b.sel) {
          /* Selection arrow sits left of the label: keep it clear of
           * the first letter (FIGHT and BONDKIN are wide enough that
           * a centered label runs into the arrow at x + 9). */
          ctx.fillStyle = '#20242a';
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText('>', x + 8 + Math.sin((now / 300) * Math.PI * 2) * 1.5, y + ch / 2 + 1);
        }
        /* V93 M5: cream text on navy, navy text on the gold
         * selected button. */
        ctx.fillStyle = (i === b.sel) ? '#20242a' : '#ffe9a8';
        /* V4 FIX: BONDKIN at 10px is wider than its button, so draw
         * that label at 8px. The other three labels stay at 10px. */
        ctx.font = labels[i] === 'BONDKIN' ? 'bold 8px monospace' : 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        /* V8 FIX: shift a selected label right so the arrow clears it. */
        ctx.fillText(labels[i], x + cw / 2 + (i === b.sel ? 6 : 0), y + ch / 2 + 1);
        ctx.restore();
      }
    }

    /* Panel item lists, built live from the battle state so the draw
     * always shows current PP, counts and HP. Each entry carries its
     * hit rect and what confirming it does. */
    function panelItems() {
      if (b.panel === 'moves') {
        var moves = active.moves.map(function (moveName) {
          var move = MOVES[moveName] || MOVES.Tackle;
          /* V12 1v1 POLISH: the move card carries power and live PP
           * so the panel can draw the type chip, the PP bar and the
           * power value. */
          return { kind: 'move', label: move.name, sub: move.desc || move.text, type: move.type, move: moveName, power: move.power, pp: (active.pp[moveName] || 0), maxPp: move.maxPp, disabled: (active.pp[moveName] || 0) <= 0 };
        });
        moves.push({ kind: 'back', label: 'Back', disabled: false });
        return { title: 'Choose a move', items: moves };
      }
      if (b.panel === 'bag') {
        /* V12 1v1 POLISH: every item shows what it does, and a
         * small colored icon, so the Bag reads like the move cards. */
        var items = [
          { kind: 'item', label: 'Snare Orb x' + bag.snareOrb, sub: 'Catch wild foes', icon: '#d9a441', iconLetter: 'O', fn: 'snare', disabled: bag.snareOrb <= 0 },
          { kind: 'item', label: 'Lurefruit x' + bag.lurefruit, sub: 'Calm a wild foe', icon: '#3fae4a', iconLetter: 'L', fn: 'lure', disabled: bag.lurefruit <= 0 },
          { kind: 'item', label: 'Potion x' + bag.tonic, sub: 'Heal 20 HP', icon: '#c0392b', iconLetter: 'P', fn: 'tonic', disabled: bag.tonic <= 0 }
        ];
        items.push({ kind: 'back', label: 'Back', disabled: false });
        return { title: 'Bag', items: items };
      }
      if (b.panel === 'bondkin') {
        var mates = bench.map(function (mate) {
          /* V12 1v1 POLISH: bloodline and level in the sub line, type
           * for the chip, HP for the bar. The label is the totem
           * name alone: with the level in the sub line it cannot
           * run under the type chip.
           * V12 FIXPASS: the card also carries the battle sprite and
           * the move list with PP, so the switch panel shows the
           * Bondkin, not just its name.
           * V63 FIX 3: the word 'bloodline' is dropped from the sub.
           * At 7px monospace the card allows 92px, and 'Drakescale
           * bloodline - Lv 5' measures 113.8px, so it truncated to
           * 'Drakescale bloodl...'. The bloodline name plus level
           * reads whole without the redundant word. */
          return { kind: 'mate', label: mate.displayName, sub: mate.bloodline + ' - Lv ' + mate.level, type: mate.types[0], hp: mate.hp, maxHp: mate.maxHp, sprite: mate.sprite, moves: mate.moves, pp: mate.pp, mate: mate, disabled: mate.hp <= 0 || mate === active };
        });
        mates.push({ kind: 'back', label: 'Back', disabled: b.panelForced });
        return { title: b.panelForced ? 'Send out a Bondkin' : 'Bondkin', items: mates };
      }
      return { title: '', items: [] };
    }

    /* V12 1v1 POLISH: small bar for move PP and Bondkin HP on the
     * panel cards: navy border, grey track, colored fill. */
    function drawMiniBar(ctx, bx, by, bw, bh, val, max, color) {
      ctx.fillStyle = '#20242a';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = '#888888';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = color;
      ctx.fillRect(bx, by, Math.round(bw * clamp(val / Math.max(1, max), 0, 1)), bh);
    }

    function drawPanel(now) {
      var ctx = bottomCtx;
      var data = panelItems();
      var x = PANEL_BOX.x;
      var y = PANEL_BOX.y;
      var w = PANEL_BOX.w;
      /* V146 D3: size the panel to its cards instead of always
       * standing 140px with a white void under Back. Heights mirror
       * the per-card ih rules below; capped at the old 140. */
      var h = PANEL_BOX.h;
      (function () {
        var mates0 = 0;
        data.items.forEach(function (it) { if (it.kind === 'mate') { mates0++; } });
        var total = 20;
        ctx.font = '7px monospace';
        if (b.panel === 'bondkin' && mates0 === 0) {
          total += wrapLines(ctx, 'No Bondkin is ready to battle right now.', w - 16).length * 11 + 8;
        }
        data.items.forEach(function (it) {
          var ih0 = 22;
          if (it.kind === 'move') {
            var sl0 = it.sub ? wrapLines(ctx, it.sub, w - 20).slice(0, 3) : null;
            ih0 = (sl0 && sl0.length >= 3) ? 49 : 40;
          } else if (it.kind === 'mate') { ih0 = mates0 > 1 ? 45 : 56; }
          else if (it.kind === 'back') { ih0 = 18; }
          total += ih0 + 4;
        });
        h = Math.min(PANEL_BOX.h, total);
      })();
      ctx.save();
      /* DS panel: sharp corners, light body, navy border, gold title
       * bar. No command art. */
      roundRect(ctx, x, y, w, h, 2);
      ctx.fillStyle = '#f2f2f2';
      ctx.fill();
      ctx.fillStyle = '#20242a';
      ctx.fillRect(x + 2, y + 2, w - 4, 14);
      ctx.fillStyle = '#d9a441';
      ctx.fillRect(x + 2, y + 16, w - 4, 1);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#20242a';
      ctx.stroke();
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(data.title, x + 6, y + 6);
      /* V23: two or more bench mates compress their cards (see ih
       * below) so the whole Bondkin list stays reachable. */
      var mateCount = 0;
      data.items.forEach(function (it) { if (it.kind === 'mate') { mateCount++; } });
      var compactMate = mateCount > 1;
      var iy = y + 20;
      /* V75C F2: with no Bondkin the panel was a white void with
       * only Back. The empty state now renders inside the panel,
       * wrapped with the same padding as the cards, above Back. */
      if (b.panel === 'bondkin' && mateCount === 0) {
        ctx.save();
        ctx.font = '7px monospace';
        ctx.fillStyle = '#555555';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        var emptyLines = wrapLines(ctx, 'No Bondkin is ready to battle right now.', w - 16);
        for (var eli = 0; eli < emptyLines.length; eli++) {
          ctx.fillText(emptyLines[eli], x + 8, iy + eli * 11);
        }
        ctx.restore();
        iy += emptyLines.length * 11 + 8;
      }
      data.items.forEach(function (item, i) {
        /* V12 1v1 POLISH: move cards were 30 px tall so the PP bar,
         * power, type chip and HP bar all fit.
         * V13: move cards are 40 px tall so the two-line complete
         * sentence description fits above the PP bar.
         * V23: a move card with a three-line description grows to
         * 49 px so the PP row drops below the third line instead of
         * overprinting it. Current descs are 40 chars at most, so
         * they still take two lines and cards stay 40 px.
         * V12 FIXPASS: Bondkin cards are 56 px tall so the battle
         * sprite, the HP bar and two move lines with PP all fit
         * without overlap. With two or more mates the cards compress
         * to 45 px (smaller sprite, tighter move lines) so two mates
         * plus Back still fit: one mate plus Back is 78 px, two
         * mates plus Back is 116 px, two moves plus Back is 106 px,
         * all inside the 116 px of panel space below the title bar. */
        var subLines = null;
        if (item.kind === 'move' && item.sub) {
          /* V94 M14: descriptions draw at 7px now (was 6px grey),
           * wrapped at w - 20, and they start at iy + 15, below
           * the type chip (chip spans iy + 3 to iy + 14), so no
           * description line can run into the badge. Two-line
           * descs stay two lines at the wider wrap, so card
           * heights and the 116px panel budget are unchanged. */
          ctx.font = '7px monospace';
          subLines = wrapLines(ctx, item.sub, w - 20).slice(0, 3);
        }
        var ih = (item.kind === 'move') ? ((subLines && subLines.length >= 3) ? 49 : 40) : 22;
        if (item.kind === 'mate') { ih = compactMate ? 45 : 56; }
        if (item.kind === 'back') { ih = 18; }
        if (iy + ih > y + h - 4) { return; }
        b.hitRects.push({ x: x + 4, y: iy, w: w - 8, h: ih, index: i, kind: 'panel' });
        ctx.save();
        if (item.disabled) { ctx.globalAlpha = 0.45; }
        if (i === b.sel) {
          roundRect(ctx, x + 4, iy, w - 8, ih, 4);
          ctx.fillStyle = '#ffe9a8';
          ctx.fill();
        }
        if (item.kind === 'back') {
          roundRect(ctx, x + 4, iy, w - 8, ih, 4);
          ctx.fillStyle = (i === b.sel) ? '#3a3f4a' : '#20242a';
          ctx.fill();
          ctx.fillStyle = '#f2f2f2';
          ctx.font = 'bold 8px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(item.label, x + w / 2, iy + ih / 2 + 1);
        } else {
          roundRect(ctx, x + 4, iy, w - 8, ih, 4);
          /* V69 F-01 BLOCKER: the card body used to paint #ffffff here,
           * overpainting the #ffe9a8 selection wash above, so the
           * selected move/bag/mate card looked identical to the rest.
           * Same (sel ? wash : white) pattern the working command
           * strip already uses (drawCommandGrid). */
          ctx.fillStyle = (i === b.sel) ? '#ffe9a8' : '#ffffff';
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = '#20242a';
          ctx.stroke();
          /* V12 1v1 POLISH: bag items get a small colored icon and
           * the label shifts right to clear it. */
          var labelX = x + 8;
          if (item.icon) {
            ctx.fillStyle = item.icon;
            ctx.fillRect(x + 8, iy + 6, 10, 10);
            ctx.lineWidth = 1;
            ctx.strokeStyle = '#20242a';
            ctx.strokeRect(x + 8.5, iy + 6.5, 9, 9);
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 7px monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(item.iconLetter || '', x + 13, iy + 11);
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            labelX = x + 22;
          }
          /* V12 1v1 POLISH: the type is a colored chip with white
           * text, not small grey text. The chip is measured first
           * so a long label is cut short instead of running under
           * it (Bondkin totem names are long). */
          var chipW = 0;
          var chipX = 0;
          var chipColor = null;
          if (item.type) {
            chipColor = TYPE_COLORS[item.type] || '#555555';
            ctx.font = 'bold 7px monospace';
            chipW = ctx.measureText(item.type).width + 6;
            chipX = x + w - 8 - chipW;
          }
          ctx.fillStyle = '#20242a';
          ctx.font = 'bold 8px monospace';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          var labelText = item.label;
          if (chipColor) {
            var labelMax = chipX - 4 - labelX;
            var labelCut = false;
            while (labelText.length > 1 && ctx.measureText(labelText).width > labelMax) {
              labelText = labelText.slice(0, -1);
              labelCut = true;
            }
            /* V23: a cut label shows it was cut instead of ending
             * mid-word with no marker. */
            if (labelCut) {
              while (labelText.length > 1 && ctx.measureText(labelText + '...').width > labelMax) {
                labelText = labelText.slice(0, -1);
              }
              labelText = labelText + '...';
            }
          }
          ctx.fillText(labelText, labelX, iy + 3);
          if (chipColor) {
            roundRect(ctx, chipX, iy + 3, chipW, 11, 2);
            ctx.fillStyle = chipColor;
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(item.type, chipX + chipW / 2, iy + 9);
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
          }
          if (item.sub) {
            /* V94 M14: move descriptions are 7px (was 6px); bag
             * item subs stay 6px, Bondkin subs stay 7px. */
            var subSize = (item.kind === 'move') ? 7 : (item.kind === 'item' ? 6 : 7);
            ctx.font = subSize + 'px monospace';
            ctx.fillStyle = '#555555';
            var subMax = (item.kind === 'move') ? (x + w - 12) - labelX : (x + w - 8) - labelX;
            /* V146 D4: a mate sub line stops before the type chip
             * (and before the FAINTED pill when fainted) instead of
             * running under it; shrink to 6px before truncating so
             * the level survives. */
            if (item.kind === 'mate' && chipColor) {
              subMax = Math.min(subMax, chipX - 4 - labelX);
              if (typeof item.hp === 'number' && item.hp <= 0) {
                subMax = Math.min(subMax, (x + w - 46) - labelX);
              }
              if (ctx.measureText(item.sub).width > subMax) {
                ctx.font = '6px monospace';
              }
            }
            if (item.kind === 'move') {
              /* V13: the move description is a complete sentence,
               * wrapped so it reads whole instead of being cut off
               * mid-word. V23: up to three lines (see ih above);
               * subLines was wrapped before the card height was set,
               * so reuse it here instead of wrapping twice.
               * V94 M14: lines start at iy + 15, clear of the type
               * chip above them. */
              var moveLines = subLines || wrapLines(ctx, item.sub, subMax).slice(0, 3);
              for (var sli = 0; sli < moveLines.length; sli++) {
                /* V146 D5: 8px pitch (was 9) so the second line
                 * descenders clear the PP bar below. */
                ctx.fillText(moveLines[sli], labelX, iy + 15 + sli * 8);
              }
            } else {
              var subText = item.sub;
              var subCut = false;
              while (subText.length > 1 && ctx.measureText(subText).width > subMax) {
                subText = subText.slice(0, -1);
                subCut = true;
              }
              /* V23: a cut sub line shows it was cut instead of
               * ending mid-word with no marker. */
              if (subCut) {
                while (subText.length > 1 && ctx.measureText(subText + '...').width > subMax) {
                  subText = subText.slice(0, -1);
                }
                subText = subText + '...';
              }
              ctx.fillText(subText, labelX, iy + 13);
            }
          }
          /* V12 1v1 POLISH: PP is a visible gold bar with the count
           * beside it, and the power value sits at the right.
           * V13: the PP row sits below the two-line description.
           * V23: on a three-line card it drops below the third
           * description line. V94 M14: iy + 32 / iy + 41, 1px lower
           * than before because the 7px lines start 2px lower. */
          if (item.kind === 'move' && typeof item.pp === 'number') {
            /* V94 M14: the PP row drops 1px (was iy + 31 / iy + 40)
             * because the 7px description lines start 2px lower. */
            var ppY = (subLines && subLines.length >= 3) ? iy + 42 : iy + 33;
            drawMiniBar(ctx, labelX, ppY, 34, 5, item.pp, item.maxPp, '#d9a441');
            ctx.font = '7px monospace';
            ctx.fillStyle = '#20242a';
            ctx.fillText(item.pp + '/' + item.maxPp, labelX + 38, ppY - 1);
            /* V28: PWR was bold 7px and read as PMR at that size,
             * so it draws at bold 8px now. The PP count ends well
             * left of it, so the wider label still fits. */
            ctx.font = 'bold 8px monospace';
            var pwrText = 'PWR ' + item.power;
            ctx.fillText(pwrText, x + w - 8 - ctx.measureText(pwrText).width, ppY - 1);
          }
          /* V12 1v1 POLISH: a Bondkin card shows an HP bar with
           * numbers, like the battle plates.
           * V12 FIXPASS: the card also shows the Bondkin's battle
           * sprite and its move list with PP. Sprite on the left
           * (24x24, same art the battle field draws for this
           * bloodline, letter tile if the file is not ready), HP bar
           * and move lines to its right, so nothing overlaps. */
          if (item.kind === 'mate') {
            /* V146 D4: a fainted mate wears a FAINTED tag at full
             * strength, not just the disabled alpha wash. */
            if (typeof item.hp === 'number' && item.hp <= 0) {
              ctx.save();
              ctx.globalAlpha = 1;
              /* V152 FAINTED TAG: the pill touched the type
               * chip above and the HP numbers below (v151
               * battles eye read). It now sits 1px clear of
               * both: top iy + 15, height 7. */
              roundRect(ctx, x + w - 46, iy + 15, 38, 7, 2);
              ctx.fillStyle = '#c0392b';
              ctx.fill();
              ctx.fillStyle = '#ffffff';
              ctx.font = 'bold 6px monospace';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('FAINTED', x + w - 27, iy + 18.5);
              ctx.restore();
              ctx.textAlign = 'left';
              ctx.textBaseline = 'top';
            }
            /* V23: a compressed card (two or more mates) uses a
             * 16 px sprite and tighter rows so everything still
             * fits in 45 px: label iy + 3, sub iy + 13, sprite
             * iy + 23, HP bar iy + 24, move lines iy + 31 and
             * iy + 38. The full card keeps the old 24 px sprite
             * and 56 px layout. */
            var sprSize = compactMate ? 16 : 24;
            var sprY = compactMate ? iy + 23 : iy + 22;
            var mateBarX = compactMate ? x + 28 : x + 36;
            var mateBarY = compactMate ? iy + 24 : iy + 26;
            var mateHpX = compactMate ? x + 56 : x + 70;
            var mateHpY = compactMate ? iy + 23 : iy + 25;
            var mateMoveY = compactMate ? iy + 31 : iy + 35;
            var mateMoveStep = compactMate ? 7 : 9;
            var mateMoveSize = compactMate ? '6px monospace' : '7px monospace';
            if (item.sprite) {
              var sImg = loadImage(asset(item.sprite));
              if (imageReady(sImg)) {
                ctx.imageSmoothingEnabled = false;
                ctx.drawImage(sImg, x + 8, sprY, sprSize, sprSize);
              } else {
                ctx.fillStyle = '#20242a';
                ctx.fillRect(x + 8, sprY, sprSize, sprSize);
                ctx.strokeStyle = '#d9a441';
                ctx.lineWidth = 1;
                ctx.strokeRect(x + 8.5, sprY + 0.5, sprSize - 1, sprSize - 1);
                ctx.fillStyle = '#ffffff';
                ctx.font = compactMate ? 'bold 8px monospace' : 'bold 12px monospace';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(item.label.charAt(0), x + 8 + sprSize / 2, sprY + sprSize / 2 + 1);
                ctx.textAlign = 'left';
                ctx.textBaseline = 'top';
              }
            }
            if (typeof item.hp === 'number') {
              drawMiniBar(ctx, mateBarX, mateBarY, compactMate ? 24 : 30, 5, item.hp, item.maxHp, hpColor(item.hp, item.maxHp));
              ctx.font = '7px monospace';
              ctx.fillStyle = '#20242a';
              ctx.fillText(item.hp + ' / ' + item.maxHp, mateHpX, mateHpY);
            }
            if (item.moves) {
              ctx.font = mateMoveSize;
              ctx.fillStyle = '#20242a';
              item.moves.forEach(function (m, mi) {
                var mdef = MOVES[m] || MOVES.Tackle;
                var mpp = (item.pp && typeof item.pp[m] === 'number') ? item.pp[m] : mdef.pp;
                var mmax = mdef.maxPp || mdef.pp;
                ctx.fillText(m + ' ' + mpp + '/' + mmax, mateBarX, mateMoveY + mi * mateMoveStep);
              });
            }
          }
        }
        ctx.restore();
        iy += ih + 4;
      });
      ctx.restore();
    }

    function loop(now) {
      if (state.over && !b.raf) { return; }
      /* MERGE FIX: the rAF timestamp is ms since page load, but every
       * effect stamp (flashAt, shakeAt, wobbleAt, faintAt, introAt,
       * marenCardAt, fadeAt) is Date.now(). now - stamp was hugely
       * negative, so flash, shake, wobble, faint and the loss fade
       * never drew. Drive the frame from Date.now() instead. */
      var t = Date.now();
      /* V43 ANIM: the ghost HP chases the shown HP down a little
       * behind it, drawing the white damage trail on the plates. */
      if (b.foeGhostHp > b.foeShownHp) {
        b.foeGhostHp = Math.max(b.foeShownHp, b.foeGhostHp - Math.max(0.35, (b.foeGhostHp - b.foeShownHp) * 0.06));
      }
      if (b.myGhostHp > b.myShownHp) {
        b.myGhostHp = Math.max(b.myShownHp, b.myGhostHp - Math.max(0.35, (b.myGhostHp - b.myShownHp) * 0.06));
      }
      drawTop(t);
      drawBottom(t);
      b.raf = requestAnimationFrame(loop);
    }

    /* ----- input: bottom canvas tap and engine press ----- */
    function toGameCoords(ev) {
      var r = bottomCanvas.getBoundingClientRect();
      var px = (ev.clientX - r.left) * (W / r.width);
      var py = (ev.clientY - r.top) * (H / r.height);
      return { x: px, y: py };
    }
    function hitAt(px, py) {
      for (var i = 0; i < b.hitRects.length; i++) {
        var r = b.hitRects[i];
        if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) { return r; }
      }
      return null;
    }
    function activateHit(hit) {
      if (!hit || state.over) { return; }
      /* V81 Item 9: a tap during busy no longer vanishes. Store one
       * queued tap and replay it when busy clears (showCommands, or
       * the next sayPress line, same as queuedConfirm). Press-wait
       * taps never reach here: onCanvasTap returns for those first.
       * Intro taps queue in onCanvasTap itself, not here. */
      if (state.busy) {
        b.queuedTap = { index: hit.index, panel: b.panel };
        return;
      }
      b.sel = hit.index;
      b.selAt = Date.now();
      activateSel();
    }
    function onCanvasTap(ev) {
      if (ev && ev.preventDefault) { ev.preventDefault(); }
      /* V12 1v1 POLISH: a tap during the intro ends it early.
       * V81 E-06: a tap that lands on a command during the intro
       * also queues that command, played once by showCommands when
       * the strip goes live. A tap on dead space just skips, as
       * before. Directions can never arrive by tap. */
      if (b.introActive) {
        b.introSkip = true;
        var hp = toGameCoords(ev.touches ? ev.touches[0] : ev);
        var hh = hitAt(hp.x, hp.y);
        if (hh && hh.kind === 'command') {
          b.queuedTap = { index: hh.index, panel: b.panel };
        }
        return;
      }
      /* V14 PRESS PROMPTS: a tap while a narration or victory line
       * waits advances that line and nothing else. */
      if (b.pressWait) { resolvePress(); return; }
      var p = toGameCoords(ev.touches ? ev.touches[0] : ev);
      activateHit(hitAt(p.x, p.y));
    }
    /* FAST FORWARD: tapping the speed button on the top canvas cycles
     * the speed. Works during busy animations too, since the button
     * is checked before the busy guard. */
    function onTopCanvasTap(ev) {
      if (state.over) { return; }
      if (ev && ev.preventDefault) { ev.preventDefault(); }
      var r = topCanvas.getBoundingClientRect();
      var src = (ev.touches && ev.touches[0]) ? ev.touches[0] : ev;
      var px = (src.clientX - r.left) * (W / r.width);
      var py = (src.clientY - r.top) * (H / r.height);
      if (px >= SPEED_BUTTON.x && px <= SPEED_BUTTON.x + SPEED_BUTTON.w &&
          py >= SPEED_BUTTON.y && py <= SPEED_BUTTON.y + SPEED_BUTTON.h) {
        cycleSpeed();
        sfx('select');
        return;
      }
      /* V14 PRESS PROMPTS: a tap outside the speed button while a
       * narration or victory line waits advances that line. */
      if (b.pressWait) { resolvePress(); return; }
      /* V12 1v1 POLISH: tapping the top screen during the intro
       * ends it early, same as the prompt promises. */
      if (b.introActive) { b.introSkip = true; }
    }
    function activateSel() {
      if (state.busy || state.over) { return; }
      sfx('select');
      if (b.panel === 'commands') {
        var defs = [showMoves, showBag, showBondkin, attemptRun];
        var fn = defs[b.sel];
        if (fn) { fn(); }
        return;
      }
      var data = panelItems();
      var item = data.items[b.sel];
      if (!item || item.disabled) { return; }
      if (item.kind === 'back') { showCommands(); return; }
      if (item.kind === 'move') { usePlayerMove(item.move); return; }
      if (item.kind === 'item') {
        if (item.fn === 'snare') { useSnareOrb(); }
        else if (item.fn === 'lure') { useLurefruit(); }
        else if (item.fn === 'tonic') { useTonic(); }
        return;
      }
      if (item.kind === 'mate') { swapToBondkin(item.mate, b.panelForced); return; }
    }
    function moveSel(delta, wrap) {
      var count = b.panel === 'commands' ? 4 : panelItems().items.length;
      if (!count) { return; }
      b.sel = ((b.sel + delta) % count + count) % count;
      b.selAt = Date.now();
    }
    function handlePress(action) {
      /* FAST FORWARD: 'speed' cycles 1x to 2x to 4x to 1x even while
       * the battle is busy (mid animation, enemy turn), so the player
       * can speed up a slow animation already in progress. The engine
       * routes FED13.press('speed') here while a battle is active. */
      if (action === 'speed') {
        if (!state.over) { cycleSpeed(); sfx('select'); }
        return;
      }
      /* V12 1v1 POLISH: a confirm or start press during the intro
       * ends the intro early. Any other press during the intro is
       * still dropped, so a stray arrow cannot pick a command.
       * V81 E-06: the confirm also queues, played once by
       * showCommands when the strip goes live, so a lone opening
       * press lands instead of vanishing. One flag only, so a
       * mash cannot fire twice. */
      if (b.introActive && (action === 'confirm' || action === 'start')) {
        b.introSkip = true;
        b.queuedConfirm = true;
        return;
      }
      /* V185: prompt says PRESS B, so B skips the intro too.
       * No queued confirm: B is advance, not a command pick. */
      if (b.introActive && action === 'cancel') {
        b.introSkip = true;
        return;
      }
      /* V14 PRESS PROMPTS: a B press while a narration or victory
       * line waits advances that line and nothing else. A (confirm
       * or start) does nothing while the line waits: V107 B-ADVANCE
       * gives text advance to B only, and A only picks battle
       * commands once the strip goes live. It runs before the busy
       * guard: the wait itself is busy.
       * V76 F4: a direction pressed during the wait is not dropped
       * anymore: it is queued and played back when the command strip
       * goes live, so a mashed arrow lands instead of vanishing.
       * V119 H3-01-BF: B is queued, not resolved, while an
       * unskippable line waits for its first paint. Resolving on
       * the spot let a mashed cancel dismiss the break-free line
       * before the draw loop ever painted it (0 fillText paints).
       * The queued cancel is consumed once by the sayPress rAF,
       * after the line has painted. B on a skippable line still
       * resolves immediately, as before. */
      if (b.pressWait) {
        if (action === 'cancel') {
          if (b.pressUnskippable) { b.queuedCancel = true; }
          else { resolvePress(); }
        }
        else if (!b.introActive && (action === 'up' || action === 'left')) { b.queuedDir = -1; }
        else if (!b.introActive && (action === 'down' || action === 'right')) { b.queuedDir = 1; }
        return;
      }
      if (state.over || state.busy) {
        /* V76 F4: same queue for the busy drain tail after the last
         * narration press. Directions queue, everything else drops
         * as before. Never queue during the intro or after the end.
         * V80 E-06: a confirm or start press queues the same way.
         * A tap sampled live that arrives after a lock engages
         * (clearest case: the cold-open cinematic entry, where
         * scriptedLossEnd pins the panel to commands and sets busy)
         * used to vanish here. The queued confirm is played back
         * once, either by the next sayPress line, which it advances
         * the same as a tap on the line itself, or by showCommands
         * when the strip goes live, which activates the selected
         * command. One flag only, so a mash cannot advance more
         * than one line or fire twice. */
        if (!state.over && !b.introActive && (action === 'up' || action === 'left')) { b.queuedDir = -1; }
        else if (!state.over && !b.introActive && (action === 'down' || action === 'right')) { b.queuedDir = 1; }
        else if (!state.over && !b.introActive && (action === 'confirm' || action === 'start')) { b.queuedConfirm = true; }
        return;
      }
      if (action === 'up') {
        /* V23: the command strip is a single row, so up moves one
         * step like left; sub-panels already move one step. */
        moveSel(-1);
        sfx('move');
      } else if (action === 'down') {
        moveSel(1);
        sfx('move');
      } else if (action === 'left') {
        if (b.panel === 'commands') { moveSel(-1); sfx('move'); }
      } else if (action === 'right') {
        if (b.panel === 'commands') { moveSel(1); sfx('move'); }
      } else if (action === 'confirm' || action === 'start') {
        activateSel();
      } else if (action === 'cancel') {
        if (b.panel !== 'commands' && !b.panelForced) { sfx('cancel'); showCommands(); }
      }
    }
    b.handlePress = handlePress;

    bottomCanvas.addEventListener('click', onCanvasTap);
    var touchHandler = function (ev) { onCanvasTap(ev); };
    bottomCanvas.addEventListener('touchstart', touchHandler, { passive: false });
    topCanvas.addEventListener('click', onTopCanvasTap);
    var topTouchHandler = function (ev) { onTopCanvasTap(ev); };
    topCanvas.addEventListener('touchstart', topTouchHandler, { passive: false });
    function onKey(e) {
      if (state.over || state.busy) { return; }
      var k = (e.key || '').toLowerCase();
      if (k === 'f') { showMoves(); }
      /* B reaches the battle twice: the engine maps KeyB to
       * press('cancel'), which forwards here, and this listener also
       * fires. So B is only a Bag shortcut from the command panel,
       * where cancel is a no-op. In a submenu B is just Back. */
      else if (k === 'b' && b.panel === 'commands') { showBag(); }
      else if (k === 'r') { attemptRun(); }
    }
    document.addEventListener('keydown', onKey);

    function cleanupInput() {
      bottomCanvas.removeEventListener('click', onCanvasTap);
      bottomCanvas.removeEventListener('touchstart', touchHandler);
      topCanvas.removeEventListener('click', onTopCanvasTap);
      topCanvas.removeEventListener('touchstart', topTouchHandler);
      document.removeEventListener('keydown', onKey);
    }

    /* ----- command panels ----- */
    function showCommands() {
      if (state.over) { return; }
      state.busy = false;
      setPanel('commands', false);
      /* V76 F4: play back the latest direction pressed while the
       * round was resolving, so the strip answers the moment it is
       * drawn live. Latest wins, one step only: a mash cannot run
       * the cursor off the end of the strip. */
      if (b.queuedDir) {
        var qd = b.queuedDir;
        b.queuedDir = 0;
        moveSel(qd);
        sfx('move');
      }
      say('What will ' + active.displayName + ' do?');
      /* V80 E-06: play back one confirm queued while busy, after
       * the queued direction, so the tap lands on the selection
       * the direction just moved to. activateSel runs on the live
       * strip, busy already false above, and its own say call
       * replaces the command prompt with the submenu prompt.
       * V81 Item 9: a queued tap replays the same way, but with
       * the tapped index, not the current selection. Only a tap
       * recorded on the commands panel replays here: a submenu tap
       * cannot map onto the commands strip, so it is dropped, the
       * same as before. A replayed tap consumes the queued confirm
       * too, so one busy window cannot fire twice. */
      if (b.queuedTap) {
        var qt = b.queuedTap;
        b.queuedTap = null;
        if (qt.panel === 'commands' && qt.index >= 0 && qt.index < 4) {
          b.queuedConfirm = false;
          b.sel = qt.index;
          b.selAt = Date.now();
          activateSel();
        } else if (b.queuedConfirm) {
          b.queuedConfirm = false;
          activateSel();
        }
      } else if (b.queuedConfirm) {
        b.queuedConfirm = false;
        activateSel();
      }
    }

    /* MERGE FIX (fixbatch assembly): show commands after a foe attack
     * only when the round is truly over. A forced Bondkin swap pending
     * (panel bondkin, forced) must not be clobbered by the command panel,
     * or the player fights on with a fainted Wildlife. */
    function showCommandsAfterFoe() {
      if (state.over) { return; }
      if (b.panel === 'bondkin' && b.panelForced) { return; }
      showCommands();
    }

    function showMoves() {
      state.busy = false;
      setPanel('moves', false);
      /* V94 M14: one line in the 128px message box at 9px. The old
       * "Pick a move for Whelp." wrapped to two lines and crowded
       * the hint band; the panel title already says "Choose a
       * move", so the prompt names the battler and stops there. */
      say('Pick ' + active.displayName + "'s move.");
    }

    function showBag() {
      state.busy = false;
      setPanel('bag', false);
      say('Choose an item.');
    }

    function showBondkin(forced) {
      state.busy = false;
      setPanel('bondkin', !!forced);
      /* V146 D4: the cursor opens on the first mate that can
       * actually be sent out, never on a fainted or active mate.
       * Falls back to Back when nothing is usable and Back is live. */
      (function () {
        var items = panelItems().items;
        for (var i = 0; i < items.length; i++) {
          if (!items[i].disabled) { b.sel = i; return; }
        }
      })();
      var anyUsable = bench.some(function (m) { return m.hp > 0 && m !== active; });
      if (!anyUsable && !forced) {
        say('No Bondkin is ready to battle right now.');
      } else {
        say(forced ? 'Send out a Bondkin to keep fighting.' : 'Choose a Bondkin.');
      }
    }

    /* ----- battle flow ----- */
    function usePlayerMove(moveName) {
      if (state.busy || state.over) { return; }
      state.busy = true;
      setPanel('commands', false);
      var move = MOVES[moveName] || MOVES.Tackle;
      if ((active.pp[moveName] || 0) <= 0) {
        say('No PP left for ' + move.name + '.');
        later(function () { showCommands(); }, 900);
        return;
      }
      active.pp[moveName] -= 1;
      state.turns += 1;
      var playerFirst = active.speed >= foe.speed;
      if (playerFirst) {
        runMove(active, foe, move).then(function () {
          if (state.over) { return; }
          if (foe.hp <= 0) { return winBattle(); }
          return foeTurn(true).then(showCommandsAfterFoe);
        });
      } else {
        foeTurn(true).then(function () {
          if (state.over) { return; }
          if (active.hp <= 0) { return loseCheck(); }
          return runMove(active, foe, move);
        }).then(function () {
          if (state.over) { return; }
          if (foe.hp <= 0) { return winBattle(); }
          showCommandsAfterFoe();
        });
      }
    }

    function runMove(attacker, defender, move) {
      return sayPress(attacker.displayName + ' ' + move.text + '! ' + move.name + '!')
        .then(function () {
          var defToken = tokenRect(defender);
          showFx(move.fx, defender, false, TYPE_COLORS[move.type] || null);
          doFlash(defToken.x + defToken.d / 2, defToken.y + defToken.d / 2);
          sfx('attack');
          return sleep(350);
        })
        .then(function () {
          shakeToken(defender);
          var result = calcDamage(attacker, defender, move);
          /* COLD OPEN: scripted loss damage. Maren is far
           * stronger, so his hits land for exactly one third of the
           * defender max HP: three hits break the defense line on
           * turn 3, and no Tonic can change the count. The defender
           * scratches Maren for 1 damage a hit and can never drop
           * him below 1 HP, so the battle cannot be won early. */
          if (state.scriptedLoss) {
            if (defender === foe) {
              result.damage = 1;
              result.eff = 1;
            } else {
              result.damage = Math.max(1, Math.ceil(defender.maxHp / 3));
              result.eff = 1;
            }
          }
          /* V40 L11: wild one-shot guard. A wild foe never takes
           * more than half of a party member max HP in one hit, so
           * a full-HP member always survives the opening hit and
           * the fight stays real: two such hits still KO, and a
           * member at half HP or less can still be finished in one
           * hit. Gated on isTrueWild, so story battles (road Ghoul,
           * trial Maren) and grid battles are untouched. */
          if (isTrueWild && attacker === foe) {
            var wildCap = Math.max(1, Math.floor(defender.maxHp / 2));
            if (result.damage > wildCap) { result.damage = wildCap; }
          }
          var fromHp = defender.hp;
          var toHp = clamp(defender.hp - result.damage, 0, defender.maxHp);
          if (state.scriptedLoss && defender === foe) { toHp = Math.max(1, toHp); }
          /* V146 D1: an immune hit shows no damage number and
           * drains no HP. Only the no-effect line plays. */
          if (result.damage > 0) { showDamageNumber(defender, result.damage, result.eff); }
          var effText = '';
          if (result.eff === 0) { effText = ' It had no effect.'; }
          else if (result.eff > 1) { effText = ' It is super effective!'; }
          else if (result.eff < 1) { effText = ' It is not very effective.'; }
          if (result.damage <= 0) {
            return effText ? sayPress(effText.trim()) : Promise.resolve();
          }
          return drainHp(defender, fromHp, toHp).then(function () {
            if (effText) { return sayPress(effText.trim()); }
          });
        });
    }

    /* MERGE FIX (fixbatch assembly): foeTurn used to call showCommands()
     * after the foe attack even when called mid-round from usePlayerMove's
     * slow branch, where the player's move was still pending. That set
     * busy false and showed the command panel for ~1.75s while a move was
     * already queued, so a confirm press started a duplicate round: an
     * extra foe attack per round, and in the cold open scriptedTurns read
     * 4 instead of 3 with the loss cinematic played twice. Callers that
     * own the round end now pass skipCommands true and show commands
     * themselves; the bag/swap paths that end the round on the foe attack
     * keep the old behaviour (skipCommands falsy). */
    function foeTurn(skipCommands) {
      var moveName = pickFoeMove(foe, active);
      var move = MOVES[moveName] || MOVES.Tackle;
      if ((foe.pp[moveName] || 0) > 0) { foe.pp[moveName] -= 1; }
      return runMove(foe, active, move).then(function () {
        if (state.over) { return; }
        /* COLD OPEN: count Maren attacks, not player HP. Every
         * turn spent, Fight, Bag, Bondkin swap or Tonic, ends in a
         * Maren attack, so the count reaches the scripted turn no
         * matter what the player does. On that turn the scripted
         * loss plays instead of the normal faint or command flow.
         * One counter only: state.scriptedTurns (C1). */
        if (state.scriptedLoss) {
          state.scriptedTurns += 1;
          if (state.scriptedTurns >= state.scriptedLossTurn) { return scriptedLossEnd(); }
        }
        if (active.hp <= 0) { return loseCheck(); }
        if (!skipCommands && !state.over) { showCommands(); }
      });
    }

    function swapToBondkin(mate, forced) {
      state.busy = true;
      setPanel('commands', false);
      var old = active;
      var idx = bench.indexOf(mate);
      if (idx >= 0) { bench.splice(idx, 1); }
      if (old.kind === 'bondkin' || old.kind === 'wildlife') {
        bench.push(old);
      }
      active = mate;
      active.isPlayerSide = true;
      /* The new fighter shows again: clear the faint fade the old one
       * left on the player token. The DOM version left the fainted
       * class on the token after a swap, which hid the new fighter. */
      b.myFainted = false;
      b.myFaintAt = 0;
      syncShown();
      sayPress('Go! ' + mate.displayName + '!').then(function () {
        if (state.over) { return; }
        if (forced) {
          showCommands();
          return;
        }
        return foeTurn(true).then(showCommandsAfterFoe);
      });
    }

    function loseCheck() {
      /* COLD OPEN: a scripted loss never plays the generic
       * lose text. If the defender falls early for any reason,
       * Maren still delivers the scripted loss. */
      if (state.scriptedLoss) { return scriptedLossEnd(); }
      var usable = bench.filter(function (m) { return m.hp > 0; });
      if (usable.length) {
        return sayPress(active.displayName + ' fainted!').then(function () {
          b.myFainted = true;
          b.myFaintAt = Date.now();
          playFaint(active);
          say('Send out a Bondkin to keep fighting.');
          showBondkin(true);
        });
      }
      b.myFainted = true;
      b.myFaintAt = Date.now();
      playFaint(active);
      return sayPress(active.displayName + ' fainted!').then(function () {
        return loseBattle();
      });
    }

    function useTonic() {
      if (state.busy || state.over) { return; }
      if (bag.tonic <= 0) { return; }
      state.busy = true;
      setPanel('commands', false);
      bag.tonic -= 1;
      var healed = clamp(active.hp + 20, 0, active.maxHp) - active.hp;
      var fromHp = active.hp;
      var toHp = clamp(active.hp + 20, 0, active.maxHp);
      /* V38 L10: the healed HP lands on the battler on the same
       * beat the Tonic is used, not when the drain animation ends.
       * drainHp animates only the shown plate value; any state read
       * between the use and the end of the drain used to see the
       * stale pre-heal HP. */
      active.hp = toHp;
      /* V94 M15: the item is "Potion" in the overworld bag and now
       * here too. The internal bag key stays `tonic` (save data),
       * only the visible name changes. */
      sayPress('You used a Potion on ' + active.displayName + '.')
        .then(function () {
          var myToken = tokenRect(active);
          showFx('fx_cure.png', active, false, '#3fae4a');
          showHealFx(active);
          doFlash(myToken.x + myToken.d / 2, myToken.y + myToken.d / 2);
          sfx('heal');
          return drainHp(active, fromHp, toHp);
        })
        .then(function () {
          return sayPress(active.displayName + ' recovered ' + healed + ' HP.');
        })
        .then(function () {
          if (state.over) { return; }
          return foeTurn(true).then(showCommandsAfterFoe);
        });
    }

    function useLurefruit() {
      if (state.busy || state.over) { return; }
      if (bag.lurefruit <= 0) { return; }
      if (!isWild) {
        say('Lurefruit only works on wild creatures.');
        later(function () { showCommands(); }, 1000);
        return;
      }
      state.busy = true;
      setPanel('commands', false);
      bag.lurefruit -= 1;
      state.lureActive = true;
      b.lureAt = Date.now();
      /* V43 ANIM: the fruit arcs over to the foe before the calm
       * sets in, and the foe drifts a step closer while it lasts. */
      throwObject('fruit', active, foe, 500);
      sayPress('You offer a Lurefruit. The wild ' + foe.displayName + ' calms down and drifts closer.')
        .then(function () {
          if (state.over) { return; }
          return foeTurn(true).then(showCommandsAfterFoe);
        });
    }

    function useSnareOrb() {
      if (state.busy || state.over) { return; }
      if (bag.snareOrb <= 0) {
        say('No Snare Orbs left.');
        later(function () { showCommands(); }, 1000);
        return;
      }
      /* COLD OPEN: Maren Saltwright cannot be caught. */
      if (state.scriptedLoss) {
        say('You cannot catch Maren Saltwright.');
        later(function () { showCommands(); }, 1000);
        return;
      }
      if (!isWild) {
        say('You cannot catch a trainer Wildlife.');
        later(function () { showCommands(); }, 1000);
        return;
      }
      state.busy = true;
      setPanel('commands', false);
      bag.snareOrb -= 1;
      /* V43 ANIM: the orb arcs over to the foe before the burst
       * swallows it. */
      throwObject('orb', active, foe, 450);
      var hpFrac = foe.hp / foe.maxHp;
      var chance = 0.2 + (1 - hpFrac) * 0.55 + (state.lureActive ? 0.25 : 0);
      if (foe.level <= active.level) { chance += 0.05; }
      chance = clamp(chance, 0.05, 0.95);
      var caught = Math.random() < chance;
      sayPress('You throw a Snare Orb! The Burst swallows the light...')
        .then(function () {
          var foeToken = tokenRect(foe);
          showFx('fx_snare_burst.png', foe, true, '#d9a441');
          doFlash(foeToken.x + foeToken.d / 2, foeToken.y + foeToken.d / 2);
          b.foeFainted = true;
          b.foeFaintAt = Date.now();
          return sleep(700);
        })
        .then(function () { return wobble(1); })
        .then(function () { return wobble(2); })
        .then(function () { return wobble(3); })
        .then(function () {
          if (caught) {
            state.caught = foe.species;
            /* V43 ANIM: the catch lands with a gold starburst over
             * the swallowed foe before the Got it line. */
            var caughtToken = tokenRect(foe);
            starBurst(caughtToken.x + caughtToken.d / 2, caughtToken.y + caughtToken.d / 2, 12, 900, '#ffd94d');
            /* V41 AUDIO: the catch jingle plays on the successful
             * catch, not on the throw. */
            sfx('catch');
            return sayPress('Got it! ' + foe.displayName + ' was caught!', true)
              .then(function () { return endAsCaught(); });
          }
          b.foeFainted = false;
          b.foeFaintAt = 0;
          /* V43 ANIM: a break-free pops the foe back with an
           * overshoot scale punch.
           * V115 H3-01-BF: the break-free line is unskippable, like
           * the Got it line: a queued confirm during the wobbles
           * must not skip it before it is painted. */
          b.foePopAt = Date.now();
          return sayPress('The Snare Orb broke open. The wild ' + foe.displayName + ' broke free!', true)
            .then(function () {
              if (state.over) { return; }
              return foeTurn(true).then(showCommandsAfterFoe);
            });
        });
    }
    function wobble(n) {
      b.foeWobbleAt = Date.now();
      sfx('wobble');
      return sleep(650);
    }

    function attemptRun() {
      if (state.busy || state.over) { return; }
      if (!isWild) {
        say('You cannot run from a trainer battle.');
        later(function () { showCommands(); }, 1100);
        return;
      }
      state.busy = true;
      setPanel('commands', false);
      var chance = foe.level <= active.level ? 0.85 : 0.6;
      if (Math.random() < chance) {
        sayPress('You got away safely!').then(function () { endBattle('fled'); });
      } else {
        sayPress('You could not get away!').then(function () {
          if (state.over) { return; }
          return foeTurn(true).then(showCommandsAfterFoe);
        });
      }
    }

    function xpForWin() {
      return foe.level * 12 + (isWild ? 10 : 25);
    }

    /* COLD OPEN: the turn 3 loss cinematic. Same name as the
     * cold open battle worker (C1) uses for the plain text ending,
     * so the merged file keeps one body: this cinematic one (A6).
     * Plays once, on the scripted turn, no matter the HP left. White
     * flash, Maren speaks with her portrait card on the top screen,
     * slow fade to black. The result carries scriptedLoss true so the
     * engine knows to play the farewell scene, never the generic loss.
     * Canvas adaptation: the DOM flash, portrait card and fade are
     * drawn by drawTop from b.marenCardAt / b.fadeAt instead. */
    function scriptedLossEnd() {
      if (state.over) { return Promise.resolve(); }
      /* MERGE FIX (fixbatch assembly): the loss cinematic takes ~7.7s
       * before endBattle sets over, so a second call in that window
       * used to play it twice. Play it once per battle. */
      if (state.scriptedLossPlayed) { return Promise.resolve(); }
      state.scriptedLossPlayed = true;
      state.busy = true;
      setPanel('commands', false);
      b.myFainted = true;
      b.myFaintAt = Date.now();
      playFaint(active);
      sfx('lose');
      doFlash();
      /* V33 loss: whole-canvas shake (both tokens shake, canvasShake
       * reads the max stamp) then a 900 ms slow-motion hold before
       * the farewell lines. Timestamp-based sleep, never a block.
       * V43 ANIM: the loss shake hits half again as hard. */
      b.shakeMag = 1.5;
      b.myShakeAt = Date.now();
      b.foeShakeAt = Date.now();
      return sleep(900).then(function () {
        b.marenCardAt = Date.now();
        return sayPress(COLD_OPEN.lossLines[0]);
      })
        .then(function () { return sayPress(COLD_OPEN.lossLines[1]); })
        .then(function () { return sayPress(COLD_OPEN.lossLines[2]); })
        .then(function () {
          b.marenCardAt = 0;
          b.fadeAt = Date.now();
          return sleep(1700);
        })
        .then(function () { endBattle('lose'); });
    }

    function winBattle() {
      if (state.over) { return Promise.resolve(); }
      /* COLD OPEN: a scripted loss battle can never be won.
       * Maren HP is floored at 1, so this is a second guard only. */
      if (state.scriptedLoss) { return Promise.resolve(); }
      state.busy = true;
      /* V12 1v1 POLISH: the command grid hides for the win sequence
       * and the YOU WIN title goes up in the message box. V29: the
       * title is a gold line at the top of MSG_BOX (drawBottom),
       * not a banner over the field. */
      b.winBannerAt = Date.now();
      setPanel('hidden', true);
      b.foeFainted = true;
      b.foeFaintAt = Date.now();
      playFaint(foe);
      /* V43 ANIM: the win lands with a gold starburst over the
       * fainted foe and the ribbon confetti in drawTop. */
      var winToken = tokenRect(foe);
      starBurst(winToken.x + winToken.d / 2, winToken.y + winToken.d / 2, 10, 900, '#ffd94d');
      b.winConfettiAt = Date.now();
      var gain = xpForWin();
      state.xpGained += gain;
      var winText = isWild
        ? 'The wild ' + foe.displayName + ' fainted!'
        : 'You beat ' + (trainerName || 'the trainer') + '!';
      /* V14 PRESS PROMPTS: the win and XP lines wait for a press
       * instead of auto-advancing on timers. */
      return sayPress(winText)
        .then(function () {
          active.xp += gain;
          return sayPress(active.displayName + ' gained ' + gain + ' XP.');
        })
        .then(function () { return levelUpCheck(); })
        .then(function () { endBattle('win'); });
    }

    function levelUpCheck() {
      /* Apply every level up synchronously first, then play the
       * messages one at a time. The XP math must finish before the
       * message chain runs, or the while loop never ends. */
      var newLevels = [];
      var guard = 0;
      while (active.xp >= active.xpNext && guard < 20) {
        guard += 1;
        active.xp -= active.xpNext;
        active.level += 1;
        active.xpNext = active.level * 20;
        /* V38 M3/L2: plus 4 max HP per level is the canonical slope,
         * maxHp = lv1Base + 4 * (level - 1), so a level up here and
         * the canonical formula in the factory always agree. */
        active.maxHp += 4;
        active.hp = clamp(active.hp + 4, 0, active.maxHp);
        state.levelUps.push(active.level);
        newLevels.push(active.level);
      }
      syncShown();
      var chain = Promise.resolve();
      newLevels.forEach(function (lv) {
        chain = chain.then(function () {
          sfx('levelup');
          return sayPress(active.displayName + ' grew to Lv ' + lv + '! Max HP rose by 4.');
        });
      });
      return chain;
    }

    function loseBattle() {
      if (state.over) { return; }
      state.busy = true;
      /* V146 D2: hide the panel for the defeat line, like the win. */
      setPanel('hidden', true);
      sfx('lose');
      /* V14 PRESS PROMPTS: the defeat line waits for a press too. */
      return sayPress('You have no Wildlife left able to battle. You lost the battle.')
        .then(function () { endBattle('lose'); });
    }

    function endAsCaught() {
      /* V12 1v1 POLISH: same as the win, the grid hides while the
       * catch celebration plays. */
      setPanel('hidden', true);
      var gain = Math.round(xpForWin() / 2);
      state.xpGained += gain;
      active.xp += gain;
      return levelUpCheck().then(function () { endBattle('caught'); });
    }

    function playerStateOut() {
      var wildlifeOut = null;
      var bondkinOut = [];
      var all = bench.concat([active]);
      all.forEach(function (battler) {
        var out = {
          name: battler.displayName,
          species: battler.species,
          level: battler.level,
          hp: battler.hp,
          maxHp: battler.maxHp,
          xp: battler.xp,
          xpNext: battler.xpNext,
          moves: battler.moves.slice(),
          pp: JSON.parse(JSON.stringify(battler.pp))
        };
        if (battler.kind === 'bondkin') { out.bloodline = battler.bloodline; out.totem = battler.totem; }
        if (battler.kind === 'wildlife' && !wildlifeOut) { wildlifeOut = out; }
        if (battler.kind === 'bondkin') { bondkinOut.push(out); }
      });
      return {
        name: trainerName2,
        gender: gender,
        /* V115 F-115-02: no phantom Wildlife when the lead is a
         * Bondkin. The old fallback reported the Bondkin as a
         * Wildlife with species = bloodline ('Elf'). */
        wildlife: wildlifeOut || (active.kind === 'wildlife' ? {
          species: active.species, level: active.level, hp: active.hp,
          maxHp: active.maxHp, xp: active.xp, xpNext: active.xpNext,
          moves: active.moves.slice(), pp: JSON.parse(JSON.stringify(active.pp))
        } : null),
        bondkin: bondkinOut,
        bag: { snareOrb: bag.snareOrb, lurefruit: bag.lurefruit, tonic: bag.tonic }
      };
    }

    /* ROUND 2 BUG B/C: fleeing (or winning, or losing) a wild battle
     * returns to the overworld in place. restartOverworldIfStopped
     * runs before the end callback, and overworld.start() now resumes
     * the current map and position instead of reloading the last
     * save, and re-attaches the keyboard listeners and D-pad that
     * stop() removed. Do not load a save or reset the position here:
     * the old reload is what teleported a fleeing player back to
     * Gatehollow (10,12) and wiped the road progress. */
    function restartOverworldIfStopped() {
      if (!stoppedOverworld) { return; }
      stoppedOverworld = false;
      try {
        if (usedEngineHelper && typeof FED13.setScreen === 'function') {
          FED13.setScreen('overworld');
        } else if (FED13.overworld) {
          var c = FED13.overworld.state && FED13.overworld.state.canvas;
          if (c && typeof FED13.overworld.init === 'function') { FED13.overworld.init(c); }
          if (typeof FED13.overworld.start === 'function') { FED13.overworld.start(); }
        }
      } catch (e) { /* the end callback still runs below */ }
    }

    function endBattle(outcome) {
      if (state.over) { return; }
      state.over = true;
      state.busy = true;
      /* V41 AUDIO: win and catch play the victory fanfare, a boss
       * win adds the fanfare sting, a loss plays the defeat track,
       * a flee returns to the overworld music. The scripted cold
       * open loss leaves the music alone: the farewell scene sets
       * its own track right after. */
      try {
        var eau = (typeof FED13 !== 'undefined' && FED13.audio) || null;
        if (eau && typeof eau.playMusic === 'function') {
          if (outcome === 'win' || outcome === 'caught') {
            eau.playMusic('victory-fanfare');
            if (outcome === 'win' && RESET_BATTLE_KINDS.indexOf(resetKind) >= 0 && typeof eau.playSfx === 'function') { eau.playSfx('fanfare'); }
          } else if (outcome === 'lose' && !state.scriptedLoss) {
            eau.playMusic('defeat');
          } else if (outcome === 'fled' && typeof eau.playMusicForOverworld === 'function') {
            eau.playMusicForOverworld();
          }
        }
      } catch (e) {}
      /* FAST FORWARD: a forced 1x battle hands the remembered speed
       * back the moment it ends. */
      if (forcedReset) { currentSpeed = rememberedSpeed; }
      if (liveBattle && liveBattle.state === state) { liveBattle.outcome = outcome; }
      var result = {
        outcome: outcome,
        battleId: b._battleId,
        foeSpecies: foe.species,
        foeLevel: foe.level,
        foeHp: foe.hp,
        foeMaxHp: foe.maxHp,
        isWild: isWild,
        trainerName: trainerName,
        environment: environment,
        xpGained: state.xpGained,
        levelUps: state.levelUps.slice(),
        caught: state.caught,
        turns: state.turns,
        scriptedLoss: state.scriptedLoss,
        scriptedLossTurn: state.scriptedLossTurn,
        scriptedTurns: state.scriptedTurns,
        player: playerStateOut()
      };
      later(function () {
        if (b.raf) { cancelAnimationFrame(b.raf); b.raf = 0; }
        cleanupInput();
        if (activeBattle === b) { activeBattle = null; }
        /* Clear the canvases so no stale battle UI stays on screen.
         * The overworld loop redraws the top canvas on its next frame. */
        topCtx.fillStyle = '#000000';
        topCtx.fillRect(0, 0, W, H);
        bottomCtx.fillStyle = '#0a0a1e';
        bottomCtx.fillRect(0, 0, W, H);
        restartOverworldIfStopped();
        /* V38 M4/L14 DECIDED RULE: every battle loss heals the
         * party to full, wild and road alike, the same rule in
         * both places. A loss never writes XP or levels, and it
         * never leaves a fainted member at 0 HP in the party
         * record. The scripted cold open loss is exempt: the
         * Defender is not a party member. */
        if (outcome === 'lose' && !state.scriptedLoss) { healPartyOnLoss(); }
        /* V11 FIRST BATTLE LOOP FIX: persist the win into the live
         * party before handing the result back, so the levels gained
         * here are still there when the next battle starts. */
        persistWinToParty(outcome, result.player);
        persistFleeToParty(outcome, result.player);
        persistLossBagToParty(outcome, result.player);
        finish(result);
      }, outcome === 'lose' || outcome === 'win' || outcome === 'caught' ? 400 : 200);
    }

    /* V38 M4/L14: heal the whole live party to full after a loss,
     * and normalize every max HP to the canonical level scale, so
     * a stale scale cannot survive a loss either. Only losses heal:
     * a win keeps the battle HP, including a member fainted in the
     * battle, exactly as the party screen already renders it. */
    function healPartyOnLoss() {
      var st = null;
      try { st = FED13.state; } catch (e) { st = null; }
      if (!st || !st.party || !st.party.length) { return; }
      var changed = false;
      for (var i = 0; i < st.party.length; i++) {
        var p = st.party[i];
        if (!p || p.dead || p.permanentDeath) { continue; } /* V211 dead stays dead */
        var kind = String(p.kind || '').toLowerCase();
        var canon = null;
        if (kind === 'bondkin') { canon = canonicalBondkinMaxHp(p.bloodline, p.level || 5); }
        else if (kind === 'wildlife') { canon = canonicalWildlifeMaxHp(p.name || p.species, p.level || 1); }
        if (typeof canon !== 'number' || canon <= 0) { continue; }
        p.maxHp = canon;
        p.hp = canon;
        changed = true;
      }
      if (changed) {
        try { if (typeof FED13.saveGame === 'function') { FED13.saveGame(); } } catch (e) {}
      }
    }

    /* V11 FIRST BATTLE LOOP FIX: the win used to die with the battle.
     * endBattle returned the levelled Wildlife in result.player, but
     * no caller wrote it back to FED13.state.party, so the next
     * battle rebuilt the Wildlife from party[0] at level 1 again:
     * three road Ghoul wins, three level ups to Lv 3 inside the
     * battle, Lv 1 again every time a new monster appeared. The
     * battle module owns the result, so it persists the win itself
     * into the live party (level, banked XP, max HP, HP, moves, PP)
     * and saves. Only wins and catches persist: a loss or a flee
     * earns no XP, and the scripted cold open loss (Defender, not a
     * party member) must never touch the party. A battler with no
     * matching party entry (the default bench Bondkin Starwarden
     * before any Bondkin has joined) is skipped, never added. */
    function persistWinToParty(outcome, playerOut) {
      if (outcome !== 'win' && outcome !== 'caught') { return; }
      if (state.scriptedLoss) { return; }
      var st = null;
      try { st = FED13.state; } catch (e) { st = null; }
      if (!st || !st.party || !st.party.length) { return; }
      var out = playerOut || {};
      var changed = false;
      function sameName(a, b) {
        return String(a || '').toLowerCase() === String(b || '').toLowerCase();
      }
      function writeBack(entry, battler) {
        if (!entry || !battler) { return; }
        entry.level = battler.level;
        entry.xp = battler.xp;
        entry.xpNext = battler.xpNext;
        /* V38 M3/L2: the party max HP is always the canonical
         * value for the battler's level, never the battler's own
         * maxHp field. A wild config that fixed the battler at Lv 5
         * used to write Lv 5 and 32 max HP into a Lv 3 party
         * member; with the live party values in the config that
         * cannot happen, and this normalization stops any stale
         * scale from ever landing in the party again.
         * V38 FIX (live catch, Nov 28): the battler here is a
         * playerStateOut record, which carries NO kind field, so
         * testing battler.kind === 'bondkin' was always false and
         * every benched Bondkin fell through to the Wildlife
         * formula with species = bloodline ('Elf'), whose fallback
         * is SPECIES.Whelp baseHp 22 + level * 2 = 32 at Lv 5.
         * A live catch wrote Aelindra 34 to 32. Detect Bondkin by
         * the bloodline field instead: playerStateOut sets it only
         * on Bondkin records, and makeBondkinBattler sets it on
         * live battlers, so both shapes take the Bondkin scale. */
        var canon = (battler.bloodline)
          ? canonicalBondkinMaxHp(battler.bloodline, battler.level)
          : canonicalWildlifeMaxHp(battler.species, battler.level);
        entry.maxHp = canon;
        entry.hp = Math.max(0, Math.min(battler.hp, canon));
        if (battler.moves) { entry.moves = battler.moves.slice(); }
        if (battler.pp) { entry.pp = JSON.parse(JSON.stringify(battler.pp)); }
        changed = true;
      }
      var w = out.wildlife;
      if (w) {
        for (var i = 0; i < st.party.length; i++) {
          var p = st.party[i];
          if (p && String(p.kind || '').toLowerCase() === 'wildlife' &&
              (sameName(p.name, w.species) || sameName(p.name, w.name) || sameName(p.species, w.species))) {
            writeBack(p, w);
            break;
          }
        }
      }
      (out.bondkin || []).forEach(function (bk) {
        for (var j = 0; j < st.party.length; j++) {
          var q = st.party[j];
          if (q && String(q.kind || '').toLowerCase() === 'bondkin' &&
              (sameName(q.name, bk.name) || sameName(q.bloodline, bk.bloodline))) {
            writeBack(q, bk);
            break;
          }
        }
      });
      /* V14 BAG WRITE-BACK: a Tonic, Snare Orb or Lurefruit spent in
       * battle used to come back after the win, because only levels
       * and HP were written back. Map the battle bag (tonic, snareOrb,
       * lurefruit) onto the engine bag (potions, snareOrbs, lurefruit)
       * so spending persists, then save with the rest of the win. */
      var outBag = out.bag || null;
      if (outBag) {
        st.bag = st.bag || {};
        if (typeof outBag.snareOrb === 'number') { st.bag.snareOrbs = clampItemCount(outBag.snareOrb); }
        if (typeof outBag.tonic === 'number') { st.bag.potions = clampItemCount(outBag.tonic); }
        if (typeof outBag.lurefruit === 'number') { st.bag.lurefruit = clampItemCount(outBag.lurefruit); }
        changed = true;
      }
      if (changed) {
        try { if (typeof FED13.saveGame === 'function') { FED13.saveGame(); } } catch (e) {}
      }
    }

    /* V76 ITEM 1: a flee used to throw the whole battle away. The
     * win write-back above runs on win/caught only, so a Tonic spent
     * and the HP it healed came back after a Run: the engine state
     * reverted to the pre-battle HP and potion count. A flee writes
     * back HP and the battle bag, and nothing else: no XP, no levels,
     * no moves, no PP. A flee earns no XP, and a fainted member
     * stays fainted (HP clamps to 0, never healed; only a loss heals
     * to full, by the V38 rule above). The scripted cold open loss
     * is exempt, same as the win path.
     * V77 PP FIX: the V76 rule above kept "no PP", so PP spent before
     * a flee silently reverted: fleeing restored every move to full
     * PP, a free refill. PP is the same class of spend as HP damage
     * and bag items, both of which the V76 fix already persists, and
     * the win path already writes PP back. A flee now writes PP back
     * too (moves still do not change: no XP on a flee, so no level
     * up and no new move can appear). Only a loss heals to full and
     * only a loss refills PP, by the V38 rule. */
    function persistFleeToParty(outcome, playerOut) {
      if (outcome !== 'fled') { return; }
      if (state.scriptedLoss) { return; }
      var st = null;
      try { st = FED13.state; } catch (e) { st = null; }
      if (!st || !st.party || !st.party.length) { return; }
      var out = playerOut || {};
      var changed = false;
      function sameName(a, b) {
        return String(a || '').toLowerCase() === String(b || '').toLowerCase();
      }
      function writeBackHp(entry, battler) {
        if (!entry || !battler) { return; }
        var canon = (battler.bloodline)
          ? canonicalBondkinMaxHp(battler.bloodline, battler.level)
          : canonicalWildlifeMaxHp(battler.species, battler.level);
        entry.maxHp = canon;
        entry.hp = Math.max(0, Math.min(battler.hp, canon));
        /* V77 PP FIX: PP spent before the flee persists, same shape
         * as the win write-back above. Moves are untouched. */
        if (battler.pp) { entry.pp = JSON.parse(JSON.stringify(battler.pp)); }
        changed = true;
      }
      var w = out.wildlife;
      if (w) {
        for (var i = 0; i < st.party.length; i++) {
          var p = st.party[i];
          if (p && String(p.kind || '').toLowerCase() === 'wildlife' &&
              (sameName(p.name, w.species) || sameName(p.name, w.name) || sameName(p.species, w.species))) {
            writeBackHp(p, w);
            break;
          }
        }
      }
      (out.bondkin || []).forEach(function (bk) {
        for (var j = 0; j < st.party.length; j++) {
          var q = st.party[j];
          if (q && String(q.kind || '').toLowerCase() === 'bondkin' &&
              (sameName(q.name, bk.name) || sameName(q.bloodline, bk.bloodline))) {
            writeBackHp(q, bk);
            break;
          }
        }
      });
      var outBag = out.bag || null;
      if (outBag) {
        st.bag = st.bag || {};
        if (typeof outBag.snareOrb === 'number') { st.bag.snareOrbs = clampItemCount(outBag.snareOrb); }
        if (typeof outBag.tonic === 'number') { st.bag.potions = clampItemCount(outBag.tonic); }
        if (typeof outBag.lurefruit === 'number') { st.bag.lurefruit = clampItemCount(outBag.lurefruit); }
        changed = true;
      }
      if (changed) {
        try { if (typeof FED13.saveGame === 'function') { FED13.saveGame(); } } catch (e) {}
      }
    }

    /* V78 B11: a loss used to throw the battle bag away. The win
     * write-back above runs on win/caught only and the flee
     * write-back on fled only, while healPartyOnLoss writes HP only
     * and never writes the bag, so a Tonic, Snare Orb or Lurefruit
     * spent in a lost battle silently returned. A loss now writes
     * back the bag only, mirroring the flee shape: copy out.bag to
     * st.bag and save. No XP, no levels, no moves, no PP; HP stays
     * under the V38 loss-heal rule above. The scripted cold open
     * loss is exempt, same as the win and flee paths. */
    function persistLossBagToParty(outcome, playerOut) {
      if (outcome !== 'lose') { return; }
      if (state.scriptedLoss) { return; }
      var st = null;
      try { st = FED13.state; } catch (e) { st = null; }
      if (!st) { return; }
      var out = playerOut || {};
      var outBag = out.bag || null;
      if (!outBag) { return; }
      st.bag = st.bag || {};
      if (typeof outBag.snareOrb === 'number') { st.bag.snareOrbs = clampItemCount(outBag.snareOrb); }
      if (typeof outBag.tonic === 'number') { st.bag.potions = clampItemCount(outBag.tonic); }
      if (typeof outBag.lurefruit === 'number') { st.bag.lurefruit = clampItemCount(outBag.lurefruit); }
      try { if (typeof FED13.saveGame === 'function') { FED13.saveGame(); } } catch (e) {}
    }

    /* V12 1v1 POLISH: the intro waits are interruptible. A confirm
     * press or a tap sets b.introSkip, and waitIntro resolves early,
     * so a press during the intro ends the intro instead of being
     * silently dropped. */
    function waitIntro(ms) {
      var start = Date.now();
      var step = function () {
        if (b.introSkip || Date.now() - start >= ms) { return Promise.resolve(); }
        return sleep(60, 60).then(step);
      };
      return step();
    }
    function finishIntro() {
      if (state.over) { return; }
      b.introActive = false;
      /* V11 FIRST BATTLE LOOP FIX (part 3): a win now persists HP,
       * so a Wildlife that fainted in the last battle can start
       * the next one at 0 HP. It must never attack at 0 HP: run
       * the same faint flow as a mid-battle faint, so the player
       * sends out an able Bondkin, or loses if none is able. */
      if (!state.scriptedLoss && active.hp <= 0) { return loseCheck(); }
      showCommands();
    }

    /* ----- intro ----- */
    function intro() {
      b.introActive = true;
      b.introSkip = false;
      /* V41 AUDIO: battle music by kind, boss loop for Trial,
       * Elite, Champion and Crown battles and the scripted Maren
       * loss, wild loop for the rest. The sting plays once at
       * the intro. Both entry paths (engine and direct overworld)
       * run through here, so one hook covers every 1v1 battle. */
      try {
        var bau = (typeof FED13 !== 'undefined' && FED13.audio) || null;
        if (bau && typeof bau.playMusic === 'function') {
          var bossKind = RESET_BATTLE_KINDS.indexOf(resetKind) >= 0 || !!scriptedCfg;
          bau.playMusic(bossKind ? 'battle-boss' : 'battle-wild');
          if (typeof bau.playSfx === 'function') { bau.playSfx('battle-start'); }
        }
      } catch (e) {}
      var first = state.scriptedLoss
        ? 'Maren Saltwright stands alone against the whole defense line.'
        : isWild
        ? 'A wild ' + foe.displayName + ' appeared!'
        : (trainerName || 'Trainer') + ' sent out ' + foe.displayName + '!';
      say(first);
      waitIntro(1300)
        .then(function () {
          if (b.introSkip) { return; }
          say('Go! ' + active.displayName + '!');
          return waitIntro(1100);
        })
        .then(function () { finishIntro(); });
    }

    b.raf = requestAnimationFrame(loop);
    syncShown();
    intro();

    return {
      end: function (outcome) { endBattle(outcome || 'fled'); },
      handlePress: handlePress,
      getSpeed: getSpeed,
      setSpeed: setSpeed,
      cycleSpeed: cycleSpeed,
      getRememberedSpeed: getRememberedSpeed,
      isActive: function () { return !state.over; },
      getState: function () {
        return { active: active, foe: foe, bag: bag, over: state.over, busy: state.busy, panel: b.panel, sel: b.sel, pressWait: !!b.pressWait, turns: state.turns, turn: state.turns, playerHp: active.hp, playerMaxHp: active.maxHp, foeHp: foe.hp, foeMaxHp: foe.maxHp, foeSpecies: foe.species, foeLevel: foe.level, outcome: (liveBattle && liveBattle.state === state) ? liveBattle.outcome : null, speed: currentSpeed, rememberedSpeed: rememberedSpeed };
      }
    };
  }

  function isActive() {
    return !!activeBattle;
  }
  function handlePress(action) {
    if (activeBattle && typeof activeBattle.handlePress === 'function') {
      activeBattle.handlePress(action);
    }
  }

  FED13.battle1v1 = {
    version: '1.1.0-canvas-merged',
    coldOpen: COLD_OPEN,
    startBattle: startBattle,
    getState: getState,
    getSpeed: getSpeed,
    setSpeed: setSpeed,
    cycleSpeed: cycleSpeed,
    getRememberedSpeed: getRememberedSpeed,
    speedButton: SPEED_BUTTON,
    handlePress: handlePress,
    isActive: isActive,
    MOVES: MOVES,
    SPECIES: SPECIES,
    BLOODLINES: BLOODLINES,
    canonicalWildlifeMaxHp: canonicalWildlifeMaxHp,
    canonicalBondkinMaxHp: canonicalBondkinMaxHp,
    BACKGROUNDS: BACKGROUNDS,
    hpColor: hpColor,
    hpColorName: hpColorName,
    backgroundFor: backgroundFor,
    effectiveness: effectiveness
  };

})();
