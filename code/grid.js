/* FED-13 grid battles. FFTA2 style. Plain JavaScript, no frameworks.
 *
 * Uses window.FED13 from engine.js when it exists. If engine.js has not
 * loaded yet, this file builds the small FED13 shim it needs so the module
 * still runs standalone. Attach point: FED13.grid.startGridBattle.
 *
 * Hard rules honored here:
 * - No Drive anywhere. All art paths are relative: assets/<filename>.
 * - No ripped Nintendo sprites. Sheets are loaded from assets only.
 * - No professor anywhere. Names are Mankind, Bondkin, Wildlife.
 * - The Gilded Voice sits above The Thirteen as the 14th. King is King Malachar Duskspire. The bank is the Monster Bank.
 * - 5 core Bondkin: Elf, Puffkin, Elderkin, Harefolk, Drakescale.
 * - Elf is bloodline 001. Totem Spirit Starwarden.
 * - No em dashes in any visible text. Only plain hyphens.
 * - No GitHub push from this file.
 *
 * Style guide sections 7, 9, 10, 11, 11E:
 * - 6x6 isometric grid, fixed angled view, no camera rotation.
 * - Bottom screen holds the field. Top screen holds the Unit Turn List
 *   in speed order plus the active unit status (HP, MP, portrait).
 * - Battle log lives in its own strip at the top of the bottom screen,
 *   clear of every menu. The grid starts below it (GRID_OY 50).
 * - Green deployment tiles, blue movement tiles, red target tiles.
 * - Commands: Move, Action, Wait, Combo. Attack sits inside Action.
 * - Move then attack is allowed. Attack then move is allowed.
 * - Facing choice after each action. Side attacks add 50 percent
 *   damage. Back attacks double damage.
 * - MP starts at 0 and gains 10 per turn. Basic spells cost 8 MP.
 * - Damage numbers are bold white with a dark outline. Healing is
 *   green. KO is shown clearly.
 * - Weather rain and fog are overlays. Poison flashes green. Blind
 *   shows sunglasses. Confuse flashes purple.
 *
 * Effect images: fx_fire, fx_fira, fx_firaga, fx_blizzard, fx_thunder,
 * fx_cure, fx_holy and fx_snare_burst are loaded from assets when they
 * exist. Effects listed in PROCEDURAL_FX (fx_slash, fx_smoke, fx_sparkle
 * and fx_shield) always draw procedurally on canvas, even when a file
 * with the same name exists in build/assets, so their pulse and shimmer
 * animation is kept: slash is a white sword slash arc with impact
 * sparks, smoke is a grey and purple dispersing puff, sparkle is gold
 * star sparkles, shield is an angular blue barrier hexagon with bright
 * edge lines. A missing file never stops the module.
 *
 * V12 (grid battle only): units glide tile by tile on moves and slide
 * partway toward the target on attacks instead of teleporting; damage
 * numbers are bigger and sit on a dark plate, hit flashes are longer
 * and brighter, every KO unit fades out; grass and moss span a wider
 * green range with more dirt, stone and flower tiles, and harbor water,
 * planks and quay read further apart; the command menu is narrower,
 * shorter and translucent so more field stays visible; the unit info
 * panel shows Lv when the unit carries one; wild Ghouls fight on their
 * real ow_ghoul.png sheet, and any sheetless unit gets a name label
 * under its token. Start overlay, help strip and turn list are
 * unchanged from v11.
 *
 * V43 (grid battle animation pass, motion only): shared easings for
 * every move; lunges wind back then snap; hits shake smooth with
 * knockback, a decaying flash envelope and hitstop; KOs tip over
 * with overshoot and kick up dust and a ring; idle bobs are smooth
 * sines phased per unit; status effects move (poison bubbles,
 * confuse orbit, blind glint and blink); HP bars blend color and
 * trail a pale ghost; damage floats pop in; hit flashes spin and
 * throw sparks; combo bursts are three staggered rings; the camera
 * pan has approach, hold and return; tiles pulse as a wave and the
 * prompt flash travels from the cursor; the cursor breathes with
 * corner brackets; the active ring breathes with a floating chevron;
 * the turn list active row slides in; rain splashes, fog banks
 * drift; the start prompt fades between white and gold; the
 * victory and defeat banners punch in; entrances land with rings
 * and dust. No balance, story, map or audio change. The procedural
 * FX guard stays exactly as it was: slash, smoke, sparkle and
 * shield always draw procedurally, richer than before, never from
 * a static image.
 */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* FED13 namespace. Use engine.js when present, shim when absent.     */
  /* ------------------------------------------------------------------ */

  var root = (typeof window !== 'undefined') ? window : this;
  var FED13 = root.FED13 || (root.FED13 = {});
  FED13.grid = FED13.grid || {};

  /* ------------------------------------------------------------------ */
  /* Constants                                                           */
  /* ------------------------------------------------------------------ */

  var SCREEN_W = 256;
  var SCREEN_H = 192;
  var GRID_N = 6;
  var TILE_W = 32;   /* isometric diamond width, 2 to 1 ratio */
  var TILE_H = 16;   /* isometric diamond height */
  var GRID_OX = 128; /* screen x of tile (0, 0) center */
  var GRID_OY = 50;
  /* V182 BIGGER MAP: field drawn 1.25x, board 240x120 on 256x192. */
  var FIELD_SCALE = 1.32; /* V187 spacing: board 253 wide */
  var FIELD_CX = 128, FIELD_CY = 101, FIELD_FX = 128, FIELD_FY = 98; /* V187 */  /* screen y of tile (0, 0) top. 50, not 24: the battle
   * log strip sits at the top of the bottom screen (y 0-14), and the
   * grid must start low enough that no unit chrome reaches it. The
   * topmost tile has py 50, so its HP bar sits at y 20-23, its active
   * marker at baseline y 22, and its sprite top at y 32: all clear
   * of the strip. Field bottom is tile (5, 5) at y 130-146. */
  /* V179 ELEVATION: simple FFTA GBA diorama battle maps.
   * Heights 0-3, one feature, few props, varied palettes.
   * 36 maps: 12 realm boss, 12 mission, 12 elemental.
   * Lawless Jagd maps: no judge, no laws, no flee, and a
   * unit still KO at battle end is permanently lost. */
  var HEIGHT_STEP = 6;
  var HEIGHT_TEMPLATES = [
    ['000101','001201','001231','001221','000110','000000'],
    ['221100','211022','110011','110011','211022','220022'],
    ['001133','011223','001122','110012','100110','001100'],
    ['000110','001210','012310','001210','000110','000000'],
    ['110011','111111','100001','100001','111111','110011'],
    ['000000','011100','012210','011210','001100','000000'],
    ['333222','222111','111000','111000','222111','333222'],
    ['000112','000122','011222','011110','000000','000000'],
    ['001100','010210','120321','012210','001100','000000'],
    ['110000','221100','332211','221100','110000','000000'],
    ['000000','000110','001231','001221','000110','000000'],
    ['222222','211112','210012','210012','211112','222222'],
    /* V183: distinct raised templates for the 3 flat maps that
     * shared template 4 (max height 1). Adjacent diff at most 1,
     * deploy columns low, jump-1 reachable everywhere. */
    ['011221','011232','010121','010121','011221','001110'],
    ['000121','011221','012321','011221','001110','000000'],
    ['221122','211121','110011','110011','211121','221122']
  ];
  function battleMap(id,name,cat,theme,feature,top,cliff,accent,tpl,lawless){
    return {id:id,name:name,cat:cat,theme:theme,feature:feature,top:top,cliff:cliff,accent:accent,
      heights:HEIGHT_TEMPLATES[tpl%HEIGHT_TEMPLATES.length],blocked:[[5,0],[0,0]],lawless:!!lawless};
  }
  var BATTLE_MAPS = [
    battleMap('vexhall','Vexhall Charter Dais','realm','grass','hall','#5a6b84','#2b2a5e','#b08a3c',0),
    battleMap('whitehollow-jagd','Whitehollow Jagd Pit','realm','grass','doors','#e8e4d8','#6c4fa1','#bfe3d0',1,1),
    battleMap('cipherest','Cipherest Veilmarket Roofs','realm','grass','roofs','#a8dce8','#1e3350','#c0392b',2),
    battleMap('portalwatch','Portalwatch Four Islands','realm','harbor','portal','#7ab8d8','#3a4a7a','#e8c838',3),
    battleMap('stillmere','Stillmere Vault Pond','realm','forest','pond','#8ab8a0','#3a5a4a','#e8a8b8',12),
    battleMap('thornwick','Thornwick Cottage Roof','realm','grass','cottage','#68b868','#5a3a22','#c83a3a',5),
    battleMap('gearford','Gearford Great Gear','realm','grass','gear','#b87333','#2e7d74','#e8c838',6),
    battleMap('goldmane','Goldmane Kopje','realm','grass','kopje','#c8a050','#7a4a2a','#3a9a4a',7),
    battleMap('coralport','Coralport Trench Throne','realm','harbor','coral','#2a6a9a','#123a5a','#ff8a7a',8),
    battleMap('wavecrest','Wavecrest Starpath Isle','realm','harbor','palm','#58c8b8','#2a7a8a','#ffe98a',9),
    battleMap('pawford','Pawford Rooftops','realm','grass','roofs','#9a8a7a','#4a4a5a','#c86a4a',10),
    battleMap('gravewick','Gravewick Mansion Roof','realm','forest','mansion','#6a5a7a','#2e2438','#a8e8c8',11),
    battleMap('sunken-bell','Sunken Bell Steps','mission','harbor','bell','#7a9ab8','#2a4a6a','#e8c838',3),
    battleMap('ember-quarry','Ember Quarry','mission','grass','crystal','#8a5a4a','#4a2a22','#ff7a3a',6),
    battleMap('mushroom-hollow','Violet Mushroom Hollow','mission','forest','mushroom','#5a7a5a','#3a2a5a','#c88ae8',13),
    battleMap('frozen-bridge','Frozen Toll Bridge','mission','harbor','bridge','#c8e4f0','#5a7a9a','#ffffff',2),
    battleMap('wheat-terraces','Amber Wheat Terraces','mission','grass','wheat','#c8b060','#7a6a2a','#68b868',7),
    battleMap('coral-roofs','Coral Market Roofs','mission','harbor','roofs','#e8a88a','#7a3a3a','#2ec8b8',9),
    battleMap('obsidian-jagd','Obsidian Jagd Court','mission','grass','chess','#4a4a55','#1a1a22','#e8e8e8',11,1),
    battleMap('bamboo-falls','Jade Bamboo Falls','mission','forest','falls','#4aa87a','#1e5a44','#a8e8ff',5),
    battleMap('rose-salt','Rose Salt Flats','mission','grass','salt','#e8c8c8','#9a6a7a','#ffffff',0),
    battleMap('library-stacks','Indigo Library Stacks','mission','grass','books','#5a5a9a','#2a2a5a','#e8c838',10),
    battleMap('clockwork-garden','Mint Clockwork Garden','mission','grass','gear','#8ad8b8','#3a7a6a','#c8a04a',8),
    battleMap('crystal-mine','Prism Crystal Mine','mission','grass','crystal','#7a8ab8','#3a3a6a','#ff8ad8',1),
    battleMap('ember-caldera','Ember Caldera','elemental','grass','crystal','#7a4a3a','#331a14','#ff6a2a',6),
    battleMap('sunken-shrine','Sunken Shrine Steps','elemental','harbor','shrine','#4a8ab8','#1e3a5a','#ffe98a',3),
    battleMap('frostbite-shelf','Frostbite Shelf','elemental','grass','snowhouse','#eef6fa','#7aa8c8','#3a6fd8',2),
    battleMap('stormspire','Stormspire Ruin','elemental','grass','ruin','#6a7a9a','#2e3a55','#ffe83a',8),
    battleMap('canyon-crossroads','Canyon Crossroads','elemental','grass','canyon','#b87a52','#6a3a26','#4aa87a',7),
    battleMap('skyroot-islets','Skyroot Islets','elemental','forest','tree','#68c868','#2e6a3a','#a8e8ff',9),
    battleMap('dawn-cathedral','Dawn Cathedral Court','elemental','grass','shrine','#e8dcc0','#8a7a5a','#ffd83c',0),
    battleMap('umbral-jagd','Umbral Jagd','elemental','forest','doors','#4a3a5e','#17102a','#b88ae8',11,1),
    battleMap('mire-jagd','Mire Jagd','elemental','forest','mushroom','#4a6a3a','#22331a','#c8e83a',14,1),
    battleMap('foundry-deck','Foundry Deck','elemental','grass','gear','#8a8a92','#3a3a42','#ff8a3a',10),
    battleMap('eldergrove-rings','Eldergrove Rings','elemental','forest','tree','#3f8f37','#1e4a22','#ffd23a',5),
    battleMap('rune-observatory','Rune Observatory','elemental','grass','portal','#5a6ab8','#232a55','#8ae8ff',1)
  ];
  var TRIAL_MAP = battleMap('saltquay-trial','Saltquay Harbor Terraces','realm','harbor','bridge','#8a8a96','#3a4a5a','#e8c838',0);
  var currentHeights = null;
  function heightAt(b,x,y){
    var h = (b && b.heights) || currentHeights;
    if(!h || x<0 || y<0 || x>=GRID_N || y>=GRID_N) return 0;
    return h[y][x] || 0;
  }
  function blockedAt(b,x,y){
    if(!b || !b.battleMap || !b.battleMap.blocked) return false;
    return b.battleMap.blocked.some(function(t){return t[0]===x && t[1]===y;});
  }
  function pickBattleMap(cfg){
    if(cfg && (cfg.mapId || cfg.battleMap)){ var w0=String(cfg.mapId||cfg.battleMap).toLowerCase(); for(var i0=0;i0<BATTLE_MAPS.length;i0++){ if(BATTLE_MAPS[i0].id===w0) return BATTLE_MAPS[i0]; } }
    if(cfg && cfg.trialBattle) return TRIAL_MAP;
    if(cfg && (cfg.mapId || cfg.battleMap)){
      var want = String(cfg.mapId || cfg.battleMap).toLowerCase();
      for(var i=0;i<BATTLE_MAPS.length;i++){
        if(BATTLE_MAPS[i].id===want || BATTLE_MAPS[i].name.toLowerCase()===want) return BATTLE_MAPS[i];
      }
    }
    var cat = cfg && cfg.mapCategory;
    var pool = BATTLE_MAPS.filter(function(m){return !m.lawless && (!cat || m.cat===cat);}); /* V211 Jagd never silent random */
    if(!pool.length) pool = BATTLE_MAPS.filter(function(m){return !m.lawless && m.cat==='elemental';});
    return pool[Math.floor(Math.random()*pool.length)];
  }
  var FRAME_W = 32;  /* grid unit sheet frame width */
  var FRAME_H = 32;  /* grid unit sheet frame height */

  var MP_PER_TURN = 10;
  var MP_MAX = 20;   /* V12 FIXPASS: the old 99 was a placeholder cap.
   * 20 is two turns of MP gain, exactly enough for the top 18 MP
   * spell with 2 spare. It is the default each unit carries as its
   * own mpMax (see makeUnit); the panel reads the unit, not this. */
  var FLOAT_LIFE = 1.3; /* seconds a damage float stays readable */
  var COST_BASIC = 8;   /* Fire, Blizzard, Thunder, Cure */
  var COST_MID = 12;    /* Fira, Blizzara, Thundara */
  var COST_HIGH = 18;   /* Firaga and the next tier */
  var COMBO_PP_COST = 2;
  var COMBO_MAX_JOINERS = 5;

  var SIDE_MULT = 1.5;  /* side attack bonus */
  var BACK_MULT = 2.0;  /* back attack bonus */

  /* Sheet rows are directions, sheet columns are poses. */
  var DIR = { DOWN: 0, LEFT: 1, RIGHT: 2, UP: 3 };
  var POSE = { IDLE: 0, WALK: 1, ATTACK: 2, CAST: 3, HIT: 4, KO: 5 };

  /* ------------------------------------------------------------------ */
  /* Bloodlines and rosters                                              */
  /* ------------------------------------------------------------------ */

  var BLOODLINES = {
    elf:       { id: 'elf',       name: 'Elf',       num: '001', totem: 'Starwarden',          sheet: 'g_elf.png',       color: '#7ec850', accent: '#d8f7a0', speed: 9,  hp: 34, atk: 7, move: 4, job: 'Starwarden' },
    puffkin:   { id: 'puffkin',   name: 'Puffkin',   num: '002', totem: 'Brightpom Sovereign', sheet: 'g_puffkin.png',   color: '#f2a541', accent: '#ffe1a8', speed: 7,  hp: 38, atk: 8, move: 3, job: 'Tinker' },
    elderkin:  { id: 'elderkin',  name: 'Elderkin',  num: '003', totem: 'Quiet Flame Sage',    sheet: 'g_elderkin.png',  color: '#b08ae8', accent: '#e8d8ff', speed: 6,  hp: 42, atk: 9, move: 3, job: 'Sage' },
    harefolk:  { id: 'harefolk',  name: 'Harefolk',  num: '004', totem: 'Moonhare Matriarch',  sheet: 'g_harefolk.png',  color: '#f2e6c8', accent: '#ffffff', speed: 11, hp: 30, atk: 6, move: 5, job: 'Scout' },
    drakescale:{ id: 'drakescale',name: 'Drakescale',num: '005', totem: 'Emberwyrm King',      sheet: 'g_drakescale.png',color: '#e84a3a', accent: '#ffb0a0', speed: 8,  hp: 40, atk: 10, move: 4, job: 'Warrior' }
  };

  var BONDIN_NAMES = {
    elf: 'Aelindra', puffkin: 'Pip', elderkin: 'Halden', /* DRAFT FOR GIT-FED REVISION: Halden is the new Elderkin arc Bondkin name, replacing Bram, which collided with Guildmaster Bram Hollis. */
    harefolk: 'Marnie', drakescale: 'Cinder'
  };

  var STARTERS = {
    whelp:     { name: 'Whelp',     codex: '002', kind: 'Wildlife', color: '#e8703a', accent: '#ffd0a0', speed: 8,  hp: 36, atk: 8, move: 4, sheet: 'g_whelp.png' },
    puk:       { name: 'Puk',       codex: '104', kind: 'Wildlife', color: '#7ab8e8', accent: '#d8ecff', speed: 10, hp: 30, atk: 7, move: 5, sheet: 'g_puk.png' },
    mandragora:{ name: 'Mandragora',codex: '029', kind: 'Wildlife', color: '#68b868', accent: '#d8f7c8', speed: 6,  hp: 40, atk: 7, move: 3, sheet: 'g_mandragora.png' }
  };

  var STARTER_SHEETS = {
    Whelp: 'ow_whelp.png', Puk: 'ow_puk.png', Mandragora: 'ow_mandragora.png',
    /* V12: wild Ghouls fight on their real overworld sheet too. The
     * audit found a sheetless Ghoul rendering as a green blob; the
     * ow_ sheet is the same 128x128 4x4 32px layout as the starters. */
    Ghoul: 'ow_ghoul.png'
  };

  var ENEMIES = {
    saltwake_a: { name: 'Saltwake Cutthroat', sheet: 'g_saltwake_a.png', color: '#5a7a9a', accent: '#c8dce8', speed: 7, hp: 30, atk: 7, move: 4, job: 'Cutthroat' },
    saltwake_b: { name: 'Saltwake Lookout',   sheet: 'g_saltwake_b.png', color: '#8a6a9a', accent: '#e0c8f0', speed: 8, hp: 26, atk: 6, move: 4, job: 'Lookout' },
    maren:      { name: 'Maren Saltwright',   sheet: 'g_maren.png',      color: '#2a4a6a', accent: '#a8d8f0', speed: 10, hp: 90, atk: 12, move: 4, job: 'Pisces of The Thirteen' },
    aldous:     { name: 'Aldous Vex', color: '#3a2a1a', accent: '#d9a441', speed: 9, hp: 80, atk: 9, move: 3, job: 'Capricorn of The Thirteen' },
    bronzeguard:{ name: 'Bronzeguard', color: '#6a4a2a', accent: '#e8c838', speed: 7, hp: 20, atk: 6, move: 3, job: 'Bronzeguard' }
  };

  /* ------------------------------------------------------------------ */
  /* Small helpers                                                       */
  /* ------------------------------------------------------------------ */

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  /* V43 ANIMATION: shared easings. Every motion upgrade below runs
   * through these so the whole battle shares one timing language:
   * easeOutCubic for impacts and arrivals, easeInOutCubic for moves
   * that start and stop, easeOutBack for pops that overshoot and
   * settle, easeInQuad for lunges that accelerate into the hit. */
  function easeOutCubic(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
  function easeInOutCubic(t) {
    t = clamp(t, 0, 1);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }
  function easeOutBack(t) {
    t = clamp(t, 0, 1);
    var c1 = 1.70158;
    var c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }
  function easeInQuad(t) { t = clamp(t, 0, 1); return t * t; }
  function easeOutQuad(t) { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t); }

  /* V43: mix two hex colors. Used for smooth HP bar color blends,
   * prompt color fades and button glows. Returns a hex string. */
  function mixHex(a, b, t) {
    t = clamp(t, 0, 1);
    function ch(s, i) { return parseInt(s.substr(i, 2), 16); }
    var r = Math.round(ch(a, 1) + (ch(b, 1) - ch(a, 1)) * t);
    var g = Math.round(ch(a, 3) + (ch(b, 3) - ch(a, 3)) * t);
    var bl = Math.round(ch(a, 5) + (ch(b, 5) - ch(a, 5)) * t);
    function hx(n) { var s = n.toString(16); return s.length < 2 ? '0' + s : s; }
    return '#' + hx(r) + hx(g) + hx(bl);
  }

  /* V43: attack lunge profile with anticipation. The first quarter
   * of the pose winds back 3 px, then the lunge snaps out to 8 px
   * on an ease-out cubic. The old sine lunge had no windup, so the
   * hit read as a twitch instead of a strike. */
  function lungeProfile(ap) {
    ap = clamp(ap, 0, 1);
    if (ap < 0.25) { return -3 * (ap / 0.25); }
    return -3 + 11 * easeOutCubic((ap - 0.25) / 0.75);
  }

  /* V43: per-unit idle phase, from the unit id, so units never bob,
   * sway or pulse in lockstep. */
  function unitPhase(u) {
    var n = parseInt(String(u.id || 'u0').replace(/[^0-9]/g, ''), 10) || 0;
    return n * 1.7;
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* ------------------------------------------------------------------ */
  /* Battle Fast Forward: 1x / 2x / 4x speed control.                  */
  /* Design: new-game.md, Battle Fast Forward. One button at the top    */
  /* right of the top screen, in the gap between the icon strip and     */
  /* the turn order display, shows the current speed at all times and   */
  /* cycles 1x to 2x to 4x to 1x. It must never sit on the 0-16 icon    */
  /* strip: the strip art is a full row of icons and the old y 0-16    */
  /* box covered the last icons, and its text spilled below the box     */
  /* whenever the shared top canvas still had textBaseline 'top' left   */
  /* over from a story scene. The button now lives at y 17-28, clear    */
  /* of the strip above (ends y 16) and the first turn row highlight    */
  /* below (starts y 29), and draws its text with an explicit middle    */
  /* baseline so no ambient baseline can move it.                       */
  /* Timing scale: every battle sleep runs through sleepScaled, the     */
  /* render loop advances floats, effects, HP bar drains, weather and  */
  /* the camera pan by dt times the speed, so 2x runs twice as fast    */
  /* and 4x four times as fast. Short flourishes keep a 30 ms floor,   */
  /* so at 4x they play at their shortest form, never skipped. Player  */
  /* input is never scaled: menus, targeting, dialogue and prompts     */
  /* always wait for the player.                                        */
  /* Memory: the chosen speed is remembered in FED13.state.battleSpeed */
  /* (saved with the game by FED13.saveGame) with a localStorage       */
  /* fallback key fed13_battle_speed. It resets to 1x for the first    */
  /* grid battle, Trial Battles, Elite Four / Champion and Crown Trial */
  /* battles, and the remembered speed returns after such a battle.    */
  /* Callers force 1x where the module cannot tell by itself with      */
  /* config.resetSpeed = true, or config.battleKind = 'trial' |        */
  /* 'eliteFour' | 'champion' | 'crownTrial' (also 'first'). The       */
  /* engine wrapper in engine.js startGridBattle must forward those   */
  /* fields from its opts into the grid config gcfg; grid.js detects   */
  /* trialBattle and the first grid battle on its own.                  */
  /* ------------------------------------------------------------------ */

  var SPEED_MIN_SLEEP_MS = 30;
  var SPEED_BANNER_MIN_MS = 400;
  var SPEED_BUTTON = { x: 208, y: 17, w: 44, h: 11 };
  var SPEED_SAVE_KEY = 'fed13_battle_speed';
  var RESET_BATTLE_KINDS = { trial: true, trialbattle: true, elitefour: true, elite: true, champion: true, crowntrial: true, crown: true, first: true };
  var rememberedSpeed = 1;

  function validSpeed(n) { return (n === 1 || n === 2 || n === 4) ? n : 1; }
  function speedOf(b) { return (b && b.speed) ? b.speed : rememberedSpeed; }
  function speedLabel(b) { return String(speedOf(b)) + 'x'; }

  function readSavedSpeed() {
    try {
      var st = FED13.state;
      if (st && (st.battleSpeed === 1 || st.battleSpeed === 2 || st.battleSpeed === 4)) { return st.battleSpeed; }
    } catch (e) {}
    try {
      if (typeof localStorage !== 'undefined') {
        var n = parseInt(localStorage.getItem(SPEED_SAVE_KEY), 10);
        if (n === 1 || n === 2 || n === 4) { return n; }
      }
    } catch (e) {}
    return 1;
  }

  function persistSpeed(n) {
    rememberedSpeed = validSpeed(n);
    try { if (FED13.state) { FED13.state.battleSpeed = rememberedSpeed; } } catch (e) {}
    try { if (typeof FED13.saveGame === 'function') { FED13.saveGame(); } } catch (e) {}
    try { if (typeof localStorage !== 'undefined') { localStorage.setItem(SPEED_SAVE_KEY, String(rememberedSpeed)); } } catch (e) {}
    return rememberedSpeed;
  }

  function setSpeed(n, b) {
    n = persistSpeed(n);
    b = b || currentBattle;
    if (b && !b.ended) { b.speed = n; b.speedForced = false; b.speedTapT = b.animClock; }
    return n;
  }

  function cycleSpeed(b) {
    b = b || currentBattle;
    var cur = speedOf(b);
    var next = cur === 1 ? 2 : (cur === 2 ? 4 : 1);
    return setSpeed(next, b);
  }

  function getSpeed() {
    if (currentBattle && !currentBattle.ended) { return currentBattle.speed; }
    return rememberedSpeed;
  }

  function isResetBattle(cfg) {
    if (!cfg) { return false; }
    if (cfg.resetSpeed === true) { return true; }
    if (cfg.trialBattle === true || cfg.trialBattle === 1) { return true; }
    if (cfg.trial !== undefined && cfg.trial !== null && cfg.trial !== false) { return true; }
    if (cfg.eliteFour === true || cfg.champion === true || cfg.crownTrial === true) { return true; }
    var kind = cfg.battleKind || cfg.kind || '';
    if (typeof kind === 'string' && kind) {
      var k = kind.toLowerCase().replace(/[^a-z]/g, '');
      if (RESET_BATTLE_KINDS[k]) { return true; }
    }
    return false;
  }

  function scaledSleepMs(ms, speed) {
    var s = (speed === 1 || speed === 2 || speed === 4) ? speed : 1;
    return Math.max(SPEED_MIN_SLEEP_MS, Math.round(ms / s));
  }

  function sleepScaled(b, ms) { return sleep(scaledSleepMs(ms, speedOf(b))); }

  function speedButtonHit(px, py) {
    return px >= SPEED_BUTTON.x && px <= SPEED_BUTTON.x + SPEED_BUTTON.w &&
      py >= SPEED_BUTTON.y && py <= SPEED_BUTTON.y + SPEED_BUTTON.h;
  }

  function resetCamPan(b) {
    if (!b || !b.cam) { return; }
    b.cam.ox = 0; b.cam.oy = 0; b.cam.t = 0; b.cam.active = false;
  }

  function setCamPan(b, unit) {
    if (!b || !b.cam || !unit) { return; }
    var p = tileToScreen(unit.x, unit.y);
    b.cam.tx = clamp((128 - p.x) * 0.10, -10, 10);
    b.cam.ty = clamp((96 - p.y) * 0.10, -8, 8);
    b.cam.t = 0;
    /* V43: the pan now has three beats, approach, hold, return,
     * over 420 ms instead of a single 260 ms sine sway, so the
     * camera settles on the active unit for a readable beat
     * before gliding back to the full field view. */
    b.cam.dur = 420;
    b.cam.active = true;
  }

  function updateCamPan(b, sdt) {
    var cam = b.cam;
    if (!cam || !cam.active) { return; }
    cam.t += sdt;
    var prog = clamp(cam.t / cam.dur, 0, 1);
    var sway;
    if (prog < 0.45) { sway = easeInOutCubic(prog / 0.45); }
    else if (prog < 0.65) { sway = 1; }
    else { sway = 1 - easeInOutCubic((prog - 0.65) / 0.35); }
    cam.ox = cam.tx * sway;
    cam.oy = cam.ty * sway;
    if (prog >= 1) { cam.ox = 0; cam.oy = 0; cam.active = false; }
  }

  /* Read the saved speed once at load; startGridBattle re-reads it,
   * so a loadGame after this file loads is still picked up. */
  rememberedSpeed = readSavedSpeed();
  function rand(n) { return Math.floor(Math.random() * n); }
  function manhattan(ax, ay, bx, by) { return Math.abs(ax - bx) + Math.abs(ay - by); }
  function key(x, y) { return x + ',' + y; }
  function asset(name) { return 'assets/' + name; }

  /* Iso math. Fixed angled view, no rotation, no zoom. */
  /* V187 VIEW ANGLE: 4 isometric angles. Logic coords never
   * change; only the view transform rotates. viewCoords maps a
   * logical tile to view-grid coords, inverseViewCoords maps
   * back. currentViewAngle mirrors b.viewAngle for the many
   * tileToScreen call sites that have no battle handle; it is
   * synced in drawBottomScreen, handleTap, handleKey and
   * handlePress before any transform runs. */
  var currentViewAngle = 0;
  function viewCoords(x, y, a) {
    a = (a === undefined ? currentViewAngle : a) & 3;
    if (a === 1) { return { x: y, y: (GRID_N - 1) - x }; }
    if (a === 2) { return { x: (GRID_N - 1) - x, y: (GRID_N - 1) - y }; }
    if (a === 3) { return { x: (GRID_N - 1) - y, y: x }; }
    return { x: x, y: y };
  }
  function inverseViewCoords(vx, vy, a) {
    a = (a === undefined ? currentViewAngle : a) & 3;
    if (a === 1) { return { x: (GRID_N - 1) - vy, y: vx }; }
    if (a === 2) { return { x: (GRID_N - 1) - vx, y: (GRID_N - 1) - vy }; }
    if (a === 3) { return { x: vy, y: (GRID_N - 1) - vx }; }
    return { x: vx, y: vy };
  }
  function viewDepth(x, y) { var v = viewCoords(x, y); return v.x + v.y; }
  function rotateFacing(f, a) {
    a = (a === undefined ? currentViewAngle : a) & 3;
    var vec = { 0: [0, 1], 1: [-1, 0], 2: [1, 0], 3: [0, -1] }[f] || [0, 1];
    var vx = vec[0], vy = vec[1];
    if (a === 1) { var t1 = vx; vx = vy; vy = -t1; }
    else if (a === 2) { vx = -vx; vy = -vy; }
    else if (a === 3) { var t3 = vx; vx = -vy; vy = t3; }
    if (vx === 1) { return DIR.RIGHT; }
    if (vx === -1) { return DIR.LEFT; }
    if (vy === -1) { return DIR.UP; }
    return DIR.DOWN;
  }
  function syncViewAngle(b) {
    currentViewAngle = ((b && b.viewAngle) || 0) & 3;
    return currentViewAngle;
  }
  function rotateView(b, dir) {
    if (!b || b.ended) { return; }
    b.viewAngle = (((b.viewAngle || 0) + dir) % 4 + 4) % 4;
    syncViewAngle(b);
    b.units.forEach(function (u) {
      var pp = tileToScreen(u.x, u.y); u.px = pp.x; u.py = pp.y;
    });
    gridSfx('menu-move');
  }
  function screenDeltaToLogical(dx, dy) {
    /* V187: arrows keep their angle-0 meaning in view space,
     * then inverse-rotate to logical, so Right always moves
     * the cursor toward screen right at every angle. */
    var vx = dx, vy = dy;
    var a = currentViewAngle & 3;
    if (a === 1) { return { x: -vy, y: vx }; }
    if (a === 2) { return { x: -vx, y: -vy }; }
    if (a === 3) { return { x: vy, y: -vx }; }
    return { x: vx, y: vy };
  }
  function tileToScreen(x, y) {
    var v = viewCoords(x, y);
    return {
      x: GRID_OX + (v.x - v.y) * (TILE_W / 2),
      y: GRID_OY + (v.x + v.y) * (TILE_H / 2) - heightAt(null, x, y) * HEIGHT_STEP
    };
  }
  function flatTileToScreen(x, y) {
    var v = viewCoords(x, y);
    return { x: GRID_OX + (v.x - v.y) * (TILE_W / 2), y: GRID_OY + (v.x + v.y) * (TILE_H / 2) };
  }
  function screenToTile(px, py) {
    /* V11: taps map from the diamond CENTER, not the top vertex.
     * tileToScreen returns the top vertex, but the diamond the player
     * sees is centered 8px below it, and the old inverse (with no -1
     * on dy) rounded a center tap to a neighboring tile: tapping the
     * middle of blue tile (4,3) selected (5,4), so tap-to-move never
     * moved. With dy shifted by one half-tile, every tile center
     * round-trips to its own tile. V196: top vertices do NOT round
     * trip on raised tiles (nearest-center picking gives the point
     * to the screen-behind neighbor); confirm feeds the center. */
    /* V179: raised diamond pick, front tiles first. */
    var bestTile = null, bestDist = 1e9, bestDepth = -1;
    for (var tx = 0; tx < GRID_N; tx++) {
      for (var ty = 0; ty < GRID_N; ty++) {
        var tp = tileToScreen(tx, ty);
        if (Math.abs(px - tp.x) / (TILE_W / 2) + Math.abs(py - (tp.y + TILE_H / 2)) / (TILE_H / 2) <= 1) {
          /* V187: nearest diamond center wins, front depth
           * breaks ties. Front-most alone stole center taps
           * from low tiles behind raised front tiles at
           * rotated angles (35/36 round-trip). */
          var dist187 = Math.abs(px - tp.x) / (TILE_W / 2) + Math.abs(py - (tp.y + TILE_H / 2)) / (TILE_H / 2);
          var dep = viewDepth(tx, ty);
          if (dist187 < bestDist - 0.001 || (Math.abs(dist187 - bestDist) <= 0.001 && dep > bestDepth)) {
            bestDist = dist187; bestDepth = dep; bestTile = { x: tx, y: ty };
          }
        }
      }
    }
    if (bestTile) { return bestTile; }
    var vdx = (px - GRID_OX) / (TILE_W / 2);
    var vdy = (py - GRID_OY) / (TILE_H / 2) - 1;
    var inv = inverseViewCoords((vdx + vdy) / 2, (vdy - vdx) / 2);
    var dx = inv.x - inv.y, dy = inv.x + inv.y;
    /* V81 E-17: Math.round of a small negative yields -0, which
     * survives clamp and key() even though -0 === 0. Normalize
     * -0 to +0 here, so the cursor never carries a negative zero. */
    var x = Math.round((dx + dy) / 2) || 0;
    var y = Math.round((dy - dx) / 2) || 0;
    if (x < 0 || y < 0 || x >= GRID_N || y >= GRID_N) { return null; }
    return { x: x, y: y };
  }

  /* ------------------------------------------------------------------ */
  /* Image loading. A missing file never stops the module.               */
  /* ------------------------------------------------------------------ */

  var imageCache = {};
  var PROCEDURAL_FX = { fx_slash: true, fx_smoke: true, fx_sparkle: true, fx_shield: true };

  function loadImage(name) {
    if (imageCache[name]) { return imageCache[name]; }
    var img = new Image();
    img._fed13Missing = false;
    img.onerror = function () { img._fed13Missing = true; };
    img.src = asset(name);
    imageCache[name] = img;
    return img;
  }

  function loadSheet(name) {
    if (!name) { return null; }
    return loadImage(name);
  }

  /* ov3 art readiness: an image counts only when it loaded. */
  function imageReady(img) {
    return !!(img && !img._fed13Missing && img.complete && img.naturalWidth > 0);
  }

  /* Grid field art for a battle config. ov3 files only. A forest
   * battle is one set in a forest area: cfg.map or cfg.env equal to
   * 'forest'. Harbor and grass keep their existing selection. An
   * explicit old grid_*.png mapImage is translated to its ov3 file
   * so an older caller still lands on the new art. */
  function gridMapImage(cfg) {
    if (cfg && cfg.mapImage) {
      if (cfg.mapImage === 'grid_grass.png') { return 'ov3_grid_grass.png'; }
      if (cfg.mapImage === 'grid_harbor.png') { return 'ov3_grid_harbor.png'; }
      if (cfg.mapImage === 'grid_forest.png') { return 'ov3_grid_forest.png'; }
      return cfg.mapImage;
    }
    if (cfg && (cfg.map === 'forest' || cfg.env === 'forest')) { return 'ov3_grid_forest.png'; }
    if (cfg && (cfg.map === 'harbor' || cfg.env === 'harbor')) { return 'ov3_grid_harbor.png'; }
    return 'ov3_grid_grass.png';
  }

  /* Preload every sheet and effect the battle may use. */
  function preloadAssets(cfg) {
    var names = ['ov3_grid_grass.png', 'ov3_grid_harbor.png', 'ov3_grid_forest.png',
      'ov3_grid_menu.png', 'ov3_grid_turnbar.png', 'ov3_grid_cursor.png', 'ov3_dialog_box_dark.png'];
    var list = ['g_elf.png', 'g_puffkin.png', 'g_elderkin.png', 'g_harefolk.png',
      'g_drakescale.png', 'g_maren.png', 'g_saltwake_a.png', 'g_saltwake_b.png',
      'g_defender.png', 'g_whelp.png', 'g_puk.png', 'g_mandragora.png',
      'ow_whelp.png', 'ow_puk.png', 'ow_mandragora.png', 'ow_ghoul.png'];
    list.forEach(function (n) { names.push(n); });
    ['fx_fire.png', 'fx_fira.png', 'fx_firaga.png', 'fx_blizzard.png',
     'fx_thunder.png', 'fx_cure.png', 'fx_holy.png', 'fx_snare_burst.png',
     'fx_slash.png', 'fx_smoke.png', 'fx_sparkle.png'
    ].forEach(function (n) { names.push(n); });
    if (cfg && cfg.starterSprite) { names.push(cfg.starterSprite); }
    if (cfg && cfg.mapImage) { names.push(cfg.mapImage); }
    names.forEach(loadImage);
  }

  /* ------------------------------------------------------------------ */
  /* Procedural effect drawing. The four PROCEDURAL_FX effects always
   * draw here, and any other effect image that fails to load falls back
   * to this too. V43: this registry is the grid side of the FX library
   * (inventory item 169). The guard in drawFxImage below routes the
   * four procedural effects here and never loads their images, even
   * though fx_slash.png, fx_smoke.png and fx_sparkle.png exist in
   * build/assets. fx_shield.png does NOT exist on disk; fx_shield is
   * procedural by design, the guard runs first, do not create the PNG.
   * Image-backed effects (fire, fira, firaga, blizzard, thunder, cure,
   * holy, snare_burst) load their PNG and play the V43 punch, wobble,
   * glow and flash in drawFxImage; a missing file falls back to the
   * generic burst at the end of drawFxProcedural. */
  /* ------------------------------------------------------------------ */

  /* V43: one glow color per image effect, DS color code kept:
   * gold Mankind, blue Bondkin, green and purple Wildlife, red
   * and black Thirteen. The glow sits under the art, never over it. */
  var FX_GLOW_COLORS = {
    fx_fire: '#ff7a2a', fx_fira: '#ff5a1a', fx_firaga: '#ff3a1a',
    fx_blizzard: '#bfe8ff', fx_thunder: '#ffe94a', fx_cure: '#7ae88a',
    fx_holy: '#ffe98a', fx_snare_burst: '#e8b8ff', fx_gust: '#a8e8d8',
    fx_leaf: '#7ac74f', fx_ember: '#ff9a3a', fx_heal: '#7ae88a'
  };

  function drawFxImage(ctx, fxName, cx, cy, size, t) {
    /* t is 0 to 1 progress through the effect. */
    if (PROCEDURAL_FX[fxName]) { drawFxProcedural(ctx, fxName, cx, cy, size, t); return; }
    var img = loadImage(fxName + '.png');
    if (img && !img._fed13Missing && img.complete && img.naturalWidth > 0) {
      /* V43: the image no longer just breathes on a sine. It punches
       * in with an overshoot scale, wobbles a few degrees as it
       * settles, fades in fast and out slow, and sits on a colored
       * glow plus a white impact flash, so a spell reads as an
       * impact instead of a pasted picture. */
      var glow = FX_GLOW_COLORS[fxName] || '#c8c8ff';
      var s = size * (0.65 + 0.5 * easeOutBack(t));
      var rot = 0.10 * Math.sin(t * Math.PI * 2) * (1 - t);
      ctx.save();
      ctx.translate(cx, cy);
      var grad = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.7);
      grad.addColorStop(0, glow);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.35 * (1 - t);
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(0, 0, size * 0.7, 0, Math.PI * 2); ctx.fill();
      if (t < 0.33) {
        ctx.globalAlpha = 0.5 * (1 - t / 0.33);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(0, 0, size * 0.32 * (0.6 + t), 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = t < 0.25 ? t / 0.25 : 1 - (t - 0.25) / 0.75 * 0.4;
      ctx.rotate(rot);
      ctx.drawImage(img, -s / 2, -s / 2, s, s);
      ctx.restore();
      return;
    }
    drawFxProcedural(ctx, fxName, cx, cy, size, t);
  }

  function drawFxProcedural(ctx, fxName, cx, cy, size, t) {
    ctx.save();
    if (fxName === 'fx_slash') {
      /* V43: white sword slash arc with impact sparks, now with a
       * trailing ghost arc, an ease-out sweep, a shockwave ring at
       * the arc tip and eight sparks with trails. The sweep
       * accelerates out of the windup instead of moving at a flat
       * rate, so the cut reads as a strike. */
      var sweep = easeOutCubic(t);
      var a0 = -0.4 + sweep * 1.6;
      ctx.lineCap = 'round';
      /* Ghost arc trailing behind the main cut. */
      ctx.strokeStyle = 'rgba(180,220,255,0.35)';
      ctx.lineWidth = Math.max(1, size * 0.05);
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.45, a0 - 1.6, a0 - 0.6);
      ctx.stroke();
      /* Main white arc with a bright core. */
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = Math.max(2, size * 0.10);
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.45, a0 - 1.1, a0 + 0.5);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(180,220,255,0.9)';
      ctx.lineWidth = Math.max(1, size * 0.045);
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.45, a0 - 0.9, a0 + 0.3);
      ctx.stroke();
      /* Impact flash at the cut origin, gone by a third of the life. */
      if (t < 0.25) {
        ctx.globalAlpha = 0.6 * (1 - t / 0.25);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(cx, cy, size * 0.16 * (0.7 + t), 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
      /* Shockwave ring riding the arc tip outward. */
      var tipX = cx + Math.cos(a0 + 0.5) * size * 0.45;
      var tipY = cy + Math.sin(a0 + 0.5) * size * 0.45;
      ctx.globalAlpha = (1 - t) * 0.7;
      ctx.strokeStyle = '#c8e8ff';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(tipX, tipY, size * (0.08 + t * 0.22), 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
      for (var i = 0; i < 8; i++) {
        var ang = a0 + (i - 3.5) * 0.3;
        var r1 = size * (0.30 + sweep * 0.35);
        var r2 = r1 + size * (0.10 + 0.10 * (1 - t));
        var sx = cx + Math.cos(ang) * r1;
        var sy = cy + Math.sin(ang) * r1;
        var ex = cx + Math.cos(ang) * r2;
        var ey = cy + Math.sin(ang) * r2;
        ctx.globalAlpha = 1 - t * 0.6;
        ctx.strokeStyle = (i % 2 === 0) ? '#ffffff' : '#ffe98a';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
        if (i % 2 === 0) { drawStar(ctx, ex, ey, size * 0.05 * (1 - t * 0.5), '#ffffff', '#ffe98a'); }
      }
      ctx.globalAlpha = 1;
    } else if (fxName === 'fx_smoke') {
      /* V43: grey and purple dispersing smoke puff, now twelve
       * puffs with staggered phases, ease-out drift, per-puff
       * fade envelopes and a low ground wisp, so the cloud
       * blooms and thins instead of popping as seven flat dots. */
      ctx.globalAlpha = 0.20 * (1 - t);
      ctx.fillStyle = '#8a7ab8';
      ctx.beginPath(); ctx.ellipse(cx, cy + size * 0.22, size * 0.42, size * 0.12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      for (var j = 0; j < 12; j++) {
        var ph = (j % 4) * 0.25;
        var jt = clamp((t - ph * 0.4) / (1 - ph * 0.4), 0, 1);
        var ang2 = (j / 12) * Math.PI * 2 + t * 0.6 + ph;
        var dist = size * 0.12 * (1 + easeOutCubic(jt) * 1.5);
        var px = cx + Math.cos(ang2) * dist + Math.sin(jt * 3 + j) * size * 0.04;
        var py = cy + Math.sin(ang2) * dist * 0.7 - easeOutCubic(jt) * size * 0.22;
        var rad = size * (0.13 + easeOutCubic(jt) * 0.17) * (1 - (j % 3) * 0.04);
        var fade = jt < 0.2 ? jt / 0.2 : 1 - (jt - 0.2) / 0.8;
        ctx.globalAlpha = Math.max(0, 0.75 * fade) * (j % 2 === 0 ? 1 : 0.8);
        ctx.fillStyle = (j % 3 === 0) ? '#8a7ab8' : ((j % 3 === 1) ? '#9a9aa8' : '#7a8a9a');
        ctx.beginPath(); ctx.arc(px, py, Math.max(1, rad), 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (fxName === 'fx_sparkle') {
      /* V43: gold star sparkles, now twelve stars with staggered
       * twinkle phases, a slow outward drift, a bright center
       * star with rotating rays and tiny motes rising off the
       * burst, so the sparkle shimmers instead of blinking on a
       * single sine. */
      var cStar = size * (0.14 + 0.06 * Math.sin(t * Math.PI * 2));
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.5);
      drawStar(ctx, 0, 0, Math.max(2, cStar), '#fff7c8', '#ffd94a');
      ctx.restore();
      ctx.globalAlpha = (1 - t) * 0.5;
      ctx.strokeStyle = '#ffe98a';
      ctx.lineWidth = 1;
      for (var r0 = 0; r0 < 4; r0++) {
        var ra = t * 0.5 + r0 * Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ra) * size * 0.12, cy + Math.sin(ra) * size * 0.12);
        ctx.lineTo(cx + Math.cos(ra) * size * 0.34, cy + Math.sin(ra) * size * 0.34);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (var k = 0; k < 12; k++) {
        var kph = k * 0.7;
        var ang3 = (k / 12) * Math.PI * 2 + 0.4;
        var rr = size * (0.15 + ((k * 37) % 10) / 10 * 0.35) * (1 + t * 0.12);
        var qx = cx + Math.cos(ang3) * rr;
        var qy = cy + Math.sin(ang3) * rr - t * size * 0.05;
        var tw = 0.5 + 0.5 * Math.sin(t * Math.PI * 4 + kph);
        var s2 = size * (0.06 + 0.10 * tw) * (1 - t * 0.35);
        drawStar(ctx, qx, qy, Math.max(1, s2), '#ffd94a', '#fff7c8');
      }
      for (var m0 = 0; m0 < 6; m0++) {
        var mPh = (m0 * 0.37) % 1;
        var mT = (t * 0.8 + mPh) % 1;
        ctx.globalAlpha = (1 - mT) * 0.7;
        ctx.fillStyle = '#fff7c8';
        ctx.beginPath();
        ctx.arc(cx + Math.sin(m0 * 2.1) * size * 0.3, cy + size * 0.2 - mT * size * 0.5, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (fxName === 'fx_shield') {
      /* V43: angular DS barrier, richer and still procedural. A soft
       * radial glow sits behind the hex, an inner hex counter-pulses
       * against the outer one, the fill breathes on an envelope
       * instead of a flat sine, two sets of shimmer lines slide in
       * opposite directions, the edge is a glow stroke plus a crisp
       * inner line, every vertex carries a bright node, and a ring
       * ripples out as the shield forms. No circle, no bubble, no
       * static image: the guard above still routes here. */
      var pulse = 1 + 0.06 * Math.sin(t * Math.PI * 2);
      var rad2 = size * 0.48 * pulse;
      var pts = [];
      for (var i = 0; i < 6; i++) {
        var a = -Math.PI / 2 + i * Math.PI / 3;
        pts.push([cx + Math.cos(a) * rad2, cy + Math.sin(a) * rad2]);
      }
      function hexPath(ctx2, cx2, cy2, r2) {
        ctx2.beginPath();
        for (var hi = 0; hi < 6; hi++) {
          var ha = -Math.PI / 2 + hi * Math.PI / 3;
          var hx = cx2 + Math.cos(ha) * r2;
          var hy = cy2 + Math.sin(ha) * r2;
          if (hi === 0) { ctx2.moveTo(hx, hy); } else { ctx2.lineTo(hx, hy); }
        }
        ctx2.closePath();
      }
      /* Soft glow behind the barrier. */
      var glowGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.75);
      glowGrad.addColorStop(0, 'rgba(90,168,240,0.30)');
      glowGrad.addColorStop(1, 'rgba(90,168,240,0)');
      ctx.globalAlpha = 1 - t * 0.5;
      ctx.fillStyle = glowGrad;
      ctx.beginPath(); ctx.arc(cx, cy, size * 0.75, 0, Math.PI * 2); ctx.fill();
      /* Forming ring, gone by half life. */
      if (t < 0.5) {
        ctx.globalAlpha = (1 - t / 0.5) * 0.5;
        ctx.strokeStyle = '#c8e8ff';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cx, cy, size * (0.2 + t * 0.6), 0, Math.PI * 2); ctx.stroke();
      }
      /* Main hex fill, breathing on an envelope. */
      var fillA = 0.14 + 0.16 * Math.sin(t * Math.PI);
      ctx.globalAlpha = fillA;
      ctx.fillStyle = '#5aa8f0';
      hexPath(ctx, cx, cy, rad2);
      ctx.fill();
      /* Inner hex, counter-pulsing, fainter. */
      var innerR = rad2 * (0.72 - 0.04 * Math.sin(t * Math.PI * 2));
      ctx.globalAlpha = 0.20 + 0.10 * Math.sin(t * Math.PI);
      ctx.fillStyle = '#9ac8f8';
      hexPath(ctx, cx, cy, innerR);
      ctx.fill();
      ctx.save();
      hexPath(ctx, cx, cy, rad2);
      ctx.clip();
      /* Two shimmer sets sliding opposite ways. */
      var off = (easeOutCubic(t) * rad2 * 0.8) - rad2 * 0.4;
      ctx.globalAlpha = 0.8 * (1 - t * 0.5);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      for (var m = -1; m <= 1; m++) {
        ctx.beginPath();
        ctx.moveTo(cx - rad2 * 0.7 + off + m * rad2 * 0.35, cy + rad2 * 0.9);
        ctx.lineTo(cx + rad2 * 0.2 + off + m * rad2 * 0.35, cy - rad2 * 0.9);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.35 * (1 - t * 0.5);
      ctx.lineWidth = 1;
      var off2 = rad2 * 0.4 - easeOutCubic(t) * rad2 * 0.8;
      for (var m2 = -1; m2 <= 1; m2++) {
        ctx.beginPath();
        ctx.moveTo(cx - rad2 * 0.2 + off2 + m2 * rad2 * 0.35, cy + rad2 * 0.9);
        ctx.lineTo(cx - rad2 * 0.7 + off2 + m2 * rad2 * 0.35, cy - rad2 * 0.9);
        ctx.stroke();
      }
      ctx.restore();
      /* Top highlight arc, bright early, gone late. */
      ctx.globalAlpha = 0.6 * (1 - t);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, rad2 * 0.92, -Math.PI * 0.75, -Math.PI * 0.25);
      ctx.stroke();
      /* Edge: wide glow stroke, then a crisp inner line. */
      ctx.globalAlpha = 0.35 + 0.15 * Math.sin(t * Math.PI);
      ctx.strokeStyle = '#6ab8ff';
      ctx.lineWidth = 4;
      hexPath(ctx, cx, cy, rad2);
      ctx.stroke();
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#e8f6ff';
      ctx.lineWidth = 2;
      hexPath(ctx, cx, cy, rad2);
      ctx.stroke();
      /* Bright nodes on every vertex, pulsing. */
      ctx.globalAlpha = 0.7 + 0.3 * Math.sin(t * Math.PI * 2 + 1);
      ctx.fillStyle = '#ffffff';
      for (var n = 0; n < 6; n++) {
        ctx.beginPath(); ctx.arc(pts[n][0], pts[n][1], 1.8, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else {
      /* V43: generic burst fallback for any other missing effect
       * image. Twelve star sparks fly out on an ease-out with spin,
       * over a white impact flash and an expanding ring, in the
       * effect's own two colors, so a missing file still reads as
       * a burst instead of plain dots. */
      var colors = {
        fx_fire: ['#ff7a2a', '#ffd23a'], fx_fira: ['#ff5a1a', '#ff9a3a'],
        fx_firaga: ['#ff3a1a', '#ffcf5a'], fx_blizzard: ['#bfe8ff', '#ffffff'],
        fx_thunder: ['#ffe94a', '#ffffff'], fx_cure: ['#7ae88a', '#d8ffd8'],
        fx_holy: ['#ffe98a', '#ffffff'], fx_snare_burst: ['#e8b8ff', '#ffffff']
      };
      var pair = colors[fxName] || ['#ffffff', '#c8c8ff'];
      if (t < 0.3) {
        ctx.globalAlpha = 0.55 * (1 - t / 0.3);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(cx, cy, size * 0.18, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = (1 - t) * 0.7;
      ctx.strokeStyle = pair[1];
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, size * (0.1 + easeOutCubic(t) * 0.4), 0, Math.PI * 2); ctx.stroke();
      for (var m = 0; m < 12; m++) {
        var ang4 = (m / 12) * Math.PI * 2 + t * 0.4;
        var d4 = size * 0.35 * easeOutCubic(t);
        ctx.globalAlpha = 1 - t;
        var bx = cx + Math.cos(ang4) * d4;
        var by = cy + Math.sin(ang4) * d4;
        drawStar(ctx, bx, by, size * 0.07 * (1 - t * 0.4), (m % 2 === 0) ? pair[0] : pair[1], pair[1]);
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawStar(ctx, x, y, r, fill, stroke) {
    ctx.save();
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var i = 0; i < 8; i++) {
      var ang = (i / 8) * Math.PI * 2 - Math.PI / 2;
      var rad = (i % 2 === 0) ? r : r * 0.4;
      var px = x + Math.cos(ang) * rad;
      var py = y + Math.sin(ang) * rad;
      if (i === 0) { ctx.moveTo(px, py); } else { ctx.lineTo(px, py); }
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  /* ------------------------------------------------------------------ */
  /* Procedural unit token. Used only when a sheet file is missing, so  */
  /* the battle still runs and still reads as a DS grid unit.            */
  /* ------------------------------------------------------------------ */

  /* V218 TRIAL 2 TOKENS: Aldous and the Bronzeguards have no sprite
   * sheets, and the generic token painted all three Mankind gold, so
   * the boss read as a third guard. Silhouette first, FFTA style:
   * Aldous is a dark horned-collar triangle with a cream charter
   * scroll; a Bronzeguard is a bronze helm dome with crest, shield
   * wedge and spear line. Same footprint as the generic token
   * (X-8..X+8, Y-22..Y-1), props pinned screen-side so facing
   * changes never flicker them. */
  function tokenPoly(ctx, pts, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) { ctx.lineTo(pts[i][0], pts[i][1]); }
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  }
  function drawAldousToken(ctx, X, Y) {
    var outline = '#14100c';
    /* Tall collar horns behind the head: his silhouette. */
    tokenPoly(ctx, [[X-7,Y-9],[X-8,Y-20],[X-4,Y-16],[X-4,Y-9]], '#1d1611', outline);
    tokenPoly(ctx, [[X+7,Y-9],[X+8,Y-20],[X+4,Y-16],[X+4,Y-9]], '#1d1611', outline);
    ctx.strokeStyle = '#b3312a'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(X-7, Y-19); ctx.lineTo(X-5, Y-15); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X+7, Y-19); ctx.lineTo(X+5, Y-15); ctx.stroke();
    /* Dark steward robe with rim light off the dais stone. */
    tokenPoly(ctx, [[X-6,Y-9],[X+6,Y-9],[X+7,Y-1],[X-7,Y-1]], '#2e2119', outline);
    ctx.strokeStyle = '#6a5138';
    ctx.beginPath(); ctx.moveTo(X-6, Y-8); ctx.lineTo(X-7, Y-2); ctx.stroke();
    /* Red stole strips and gold center line. */
    ctx.fillStyle = '#b3312a';
    ctx.fillRect(X-4, Y-9, 2, 8); ctx.fillRect(X+2, Y-9, 2, 8);
    ctx.fillStyle = '#d9a441'; ctx.fillRect(X, Y-9, 1, 8);
    /* Charter scroll front-left: the focal cream block. */
    ctx.fillStyle = '#f2e2b8'; ctx.fillRect(X-7, Y-8, 6, 6);
    ctx.strokeStyle = '#8a6a2f'; ctx.lineWidth = 1; ctx.strokeRect(X-7.5, Y-8.5, 7, 7);
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(X-8, Y-9, 8, 2); ctx.fillRect(X-8, Y-3, 8, 2);
    ctx.strokeStyle = outline;
    ctx.strokeRect(X-8.5, Y-9.5, 9, 3); ctx.strokeRect(X-8.5, Y-3.5, 9, 3);
    ctx.fillStyle = '#6a543a'; ctx.fillRect(X-6, Y-7, 4, 1);
    ctx.fillStyle = '#c0392b';
    ctx.beginPath(); ctx.arc(X-4, Y-5, 1.5, 0, Math.PI * 2); ctx.fill();
    /* Right hand. */
    ctx.fillStyle = '#e8c39a';
    ctx.beginPath(); ctx.arc(X+6, Y-5, 2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = outline; ctx.stroke();
    /* Pale face, hair cap, gold circlet with Thirteen gem. */
    ctx.fillStyle = '#e8c39a';
    ctx.beginPath(); ctx.arc(X, Y-15, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = outline; ctx.stroke();
    ctx.save();
    ctx.beginPath(); ctx.arc(X, Y-15, 6, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#4a3421'; ctx.fillRect(X-6, Y-21, 12, 4);
    ctx.restore();
    ctx.fillStyle = '#d9a441'; ctx.fillRect(X-6, Y-19, 12, 2);
    ctx.fillStyle = '#ff6a5a'; ctx.fillRect(X-1, Y-19, 2, 2);
    ctx.strokeStyle = outline; ctx.strokeRect(X-1.5, Y-19.5, 3, 3);
    ctx.fillStyle = '#202020';
    ctx.fillRect(X-4, Y-15, 2, 3); ctx.fillRect(X+2, Y-15, 2, 3);
    ctx.fillStyle = '#7a4a3a'; ctx.fillRect(X-1, Y-11, 2, 1);
  }
  function drawBronzeguardToken(ctx, X, Y) {
    var outline = '#2a1a0e';
    /* Spear behind the body, right edge. */
    ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(X+6, Y-18); ctx.lineTo(X+6, Y-1); ctx.stroke();
    tokenPoly(ctx, [[X+4,Y-18],[X+8,Y-18],[X+6,Y-22]], '#cfd6dd', outline);
    ctx.fillStyle = '#e8c838'; ctx.fillRect(X+4, Y-18, 4, 1);
    /* Bronze cuirass, light from the left, belt and buckle. */
    ctx.fillStyle = '#8a5a2e'; ctx.fillRect(X-5, Y-10, 10, 9);
    ctx.fillStyle = '#c98a3f'; ctx.fillRect(X-5, Y-10, 4, 9);
    ctx.strokeStyle = outline; ctx.lineWidth = 1; ctx.strokeRect(X-5.5, Y-10.5, 11, 10);
    ctx.fillStyle = '#3a2818'; ctx.fillRect(X-5, Y-3, 10, 2);
    ctx.fillStyle = '#e8c838'; ctx.fillRect(X-1, Y-3, 2, 2);
    /* Pauldrons widen the shoulders. */
    ctx.fillStyle = '#b87333';
    ctx.beginPath(); ctx.arc(X-5, Y-9, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(X+5, Y-9, 3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = outline;
    ctx.beginPath(); ctx.arc(X-5, Y-9, 3, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(X+5, Y-9, 3, 0, Math.PI * 2); ctx.stroke();
    /* Heater shield front-left: the biggest single shape. */
    tokenPoly(ctx, [[X-8,Y-10],[X-1,Y-10],[X-1,Y-4],[X-4.5,Y-1],[X-8,Y-4]], '#a66a33', outline);
    tokenPoly(ctx, [[X-7,Y-9],[X-2,Y-9],[X-2,Y-5],[X-4.5,Y-2],[X-7,Y-5]], null, '#e8c838');
    ctx.fillStyle = '#e8c838';
    ctx.beginPath(); ctx.arc(X-4.5, Y-7, 2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = outline; ctx.stroke();
    ctx.fillStyle = '#6a4a2a';
    ctx.beginPath(); ctx.arc(X-4.5, Y-7, 0.5, 0, Math.PI * 2); ctx.fill();
    /* Face, helm dome, crest brush, brim and guards: a T-slit. */
    ctx.fillStyle = '#d9a878';
    ctx.beginPath(); ctx.arc(X, Y-15, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = outline; ctx.stroke();
    ctx.fillStyle = '#b87333';
    ctx.beginPath(); ctx.arc(X, Y-15, 7, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = outline; ctx.stroke();
    ctx.strokeStyle = '#e8c838'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(X-2, Y-16, 4, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke();
    ctx.fillStyle = '#7a2e22'; ctx.fillRect(X-5, Y-22, 10, 2);
    ctx.strokeStyle = outline; ctx.strokeRect(X-5.5, Y-22.5, 11, 3);
    ctx.fillStyle = '#6a4a2a'; ctx.fillRect(X-7, Y-16, 14, 2);
    ctx.fillStyle = '#8a5a2e';
    ctx.fillRect(X-7, Y-15, 2, 5); ctx.fillRect(X+5, Y-15, 2, 5);
    ctx.fillRect(X-1, Y-15, 2, 4);
    ctx.strokeStyle = outline; ctx.strokeRect(X-1.5, Y-15.5, 3, 5);
    ctx.fillStyle = '#202020';
    ctx.fillRect(X-4, Y-14, 2, 2); ctx.fillRect(X+2, Y-14, 2, 2);
  }

  function drawUnitToken(ctx, unit, sx, sy, bob) {
    /* V131 FIX 3: the token body carries the unit's category identity
     * color now. The old per-species color misread on the field:
     * Elf green read Wildlife, Puk blue read Bondkin, Drakescale
     * red read Thirteen. Side rings below are untouched: blue
     * player, red foe. */
    var color = identityUnitColor(unit);
    var accent = unit.accent || '#ffffff';
    var y = sy + bob;
    ctx.save();
    /* Rounded ground shadow, DS style. */
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 2, 11, 4, 0, 0, Math.PI * 2); ctx.fill();
    /* V218: Trial 2 foes get their own token art (above); every
     * other sheetless unit keeps the generic chibi token. */
    var tokenName = String(unit.name || '').toLowerCase();
    if (tokenName.indexOf('aldous') !== -1) {
      drawAldousToken(ctx, Math.round(sx), Math.round(y));
    } else if (tokenName.indexOf('bronzeguard') !== -1) {
      drawBronzeguardToken(ctx, Math.round(sx), Math.round(y));
    } else {
      /* Chibi body: big head, short body. */
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(sx, y - 15, 7, 0, Math.PI * 2); ctx.fill(); /* V187 */
      ctx.fillRect(sx - 5, y - 10, 10, 9);
      ctx.fillStyle = accent;
      ctx.fillRect(sx - 5, y - 10, 10, 3); /* V187 */
      /* Eyes. */
      ctx.fillStyle = '#202020';
      ctx.fillRect(sx - 4, y - 17, 2, 3);
      ctx.fillRect(sx + 2, y - 17, 2, 3);
    }
    /* Side marker: player units get a blue base ring, foes a red one. */
    ctx.strokeStyle = unit.side === 'player' ? '#3a7ae8' : '#e84a3a';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(sx, sy + 2, 11, 4, 0, 0, Math.PI * 2) /* V187 */; ctx.stroke();
    /* V20 U8/U11: the name label is NOT drawn here any more. It used
     * to be drawn under the token inside the sprite pass, so a
     * sprite drawn later (a foe standing in front) covered it, and
     * only token units got a label at all. Labels are now drawn in
     * one pass after every unit (drawUnitLabel, called from
     * drawBottomScreen), so every unit is labelled the same way
     * and no label can sit under another sprite. */
    ctx.restore();
  }

  /* V20 U8/U11: one name label for every unit, drawn after all
   * sprites so it always sits on top. Same spot the token label
   * used (just below the sprite, on the ground) and same style
   * (bold 7px, dark outline, identity-color fill, V131), for token, sheet and
   * starter units alike. V21: the full name reads. The old rule
   * cut every name to 12 chars, so a foe on the last column read
   * "Saltwake Cut" / "Saltwake Loo" instead of Cutthroat /
   * Lookout. The label is centered on the unit, then shifted
   * left (or right) into the field when the centered text would
   * run past an edge; it shrinks to 6px only when the full name
   * is wider than the field itself, and truncates with "..."
   * only as a last resort after that. */
  /* V184 NAMEPLATE: anchored to the unit. The plate sits
   * directly under the sprite feet (sy is tile top + 8, feet
   * at sy + 6, plate top at sy + 6), centered on the unit
   * tile x. De-collision may nudge at most 11px down or up
   * and 10px sideways, never across the board, and a leader
   * tick points back to the feet when nudged. Width is
   * clamped to 66 field px: 7px font, then 6px, then
   * truncate with dots, so a long name never spans the
   * field. Round line joins and a 2px outline kill the
   * miter drip spikes the old 3px stroke threw below text.
   * A side tick (blue party, red foe) marks ownership. */
  function drawUnitLabel(ctx, unit, sx, sy, placed) {
    ctx.save();
    var label = String(unit.name || 'Unit');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#101010';
    var maxW = 48; /* V187 compact plate, was 56 */
    /* V186: shorten the display name before shrinking type.
     * 5px field type was illegible and long names still
     * truncated. Candidates keep the distinguishing word:
     * Saltwake Cutthroat Captain Bram reads Cutthroat,
     * Maren Saltwright of the Long Shore reads M. Saltwright.
     * Full name still shows in turn list and status box. */
    ctx.font = 'bold 6px monospace';
    if (ctx.measureText(label).width > maxW) {
      var words186 = label.split(' ');
      if (words186.length > 1) {
        var cands186 = [words186[0] + ' ' + words186[1],
          words186[0].charAt(0) + '. ' + words186[1],
          words186[1], words186[0]];
        for (var ci186 = 0; ci186 < cands186.length; ci186++) {
          if (ctx.measureText(cands186[ci186]).width <= maxW) {
            label = cands186[ci186]; break;
          }
        }
      }
    }
    ctx.font = 'bold 6px monospace'; /* V187 quiet plate type */
    if (ctx.measureText(label).width > maxW) {
      while (label.length > 1 && ctx.measureText(label + '...').width > maxW) {
        label = label.slice(0, -1);
      }
      label = label + '...';
    }
    var labelW = ctx.measureText(label).width;
    var halfW = labelW / 2 + 4; /* V194 first glyph clears side tick */
    var anchorX = sx;
    var anchorY = sy + 13; /* V187 */
    var lxFinal = anchorX;
    var baseY = anchorY;
    if (placed) {
      var dys = [0, -12, 12, -24, 24, -36, 36]; /* V197: 12 = plate 11 + gutter; outer ring breaks cluster pigeonhole */
      var dxs = [0, -8, 8, -16, 16, -24, 24, -32, 32]; /* V194: wider sideways ring for dense clusters */
      var bestScore = null;
      for (var yi = 0; yi < dys.length; yi++) {
        var tryY = anchorY + dys[yi];
        if (tryY > 140 || tryY < 40) { continue; } /* V187 */
        for (var xi = 0; xi < dxs.length; xi++) {
          var tryX = anchorX + dxs[xi];
          if (tryX - halfW < 35) { tryX = 35 + halfW; } /* V191 scale-aware */
          if (tryX + halfW > 221) { tryX = 221 - halfW; } /* V191 scale-aware */
          var score = Math.abs(dys[yi]) * 2 + Math.abs(tryX - anchorX) * 1.5 +
            (dys[yi] > 0 ? 8 : 0); /* V185: prefer up onto own tile, not down into neighbor */
          for (var pi = 0; pi < placed.length; pi++) {
            var q = placed[pi];
            if (!q.soft && q.tx === unit.x && q.ty === unit.y) { continue; } /* V192: own target seed must not exile own plate; V197 soft sprite boxes still count */
            var xo = Math.min(tryX + halfW, q.x1) - Math.max(tryX - halfW, q.x0);
            var yo = (q.y0 !== undefined)
              ? Math.min(tryY + 2, q.y1) - Math.max(tryY - 9, q.y0)
              : 11 - Math.abs(tryY - q.y);
            /* V194: 2px gutter. Edge-touching seams scored clean
             * before, so plate tails joined into one bar. */
            if (q.soft) {
              /* V197: soft sprite avoidance. Covering a sprite body
               * costs by overlap area, so a deploy plate steps aside
               * when a cheap candidate exists, but never exiles
               * itself to an empty tile in a boxed-in cluster
               * (V186 hard seeding regression). Plate-vs-plate
               * below stays hard. */
              if (xo > 0 && yo > 0) { score += xo * yo * 2; }
            } else if (xo > -2 && yo > -2) { score += 10000 + (xo + 2) * (yo + 2) * 20; }
          }
          if (bestScore === null || score < bestScore) {
            bestScore = score; baseY = tryY; lxFinal = tryX;
          }
        }
      }
    }
    if (baseY > 140) { baseY = 140; } /* V187 */
    /* V186: edge clamp leaves camera-pan margin (was 28..228,
     * 3 screen px, clipped during pan). Record the painted
     * box after clamping, not before. */
    if (lxFinal - halfW < 35) { lxFinal = 35 + halfW; } /* V191: fx24 = screen -9 */
    if (lxFinal + halfW > 221) { lxFinal = 221 - halfW; } /* V191 */
    if (placed) {
      placed.push({ x0: lxFinal - halfW, x1: lxFinal + halfW, y: baseY, y0: baseY - 9, y1: baseY + 2, plate: 1 }); /* V197 real box, 11 tall; V199 plate tag for tick clip */
    }
    ctx.fillStyle = '#080a12'; /* V204: opaque plate, diamond tip can never ghost through the edge at any angle or nudge */
    ctx.fillRect(lxFinal - halfW, baseY - 9, halfW * 2, 11); /* V197: 1px top padding, glyph tops clear */
    /* V186: identity color rides the top bar, glyphs are
     * cream. Red Maren text on black was low contrast. */
    ctx.fillStyle = identityUnitColor(unit);
    ctx.fillRect(lxFinal - halfW, baseY - 9, halfW * 2, 1); /* V197 */
    ctx.fillStyle = unit.side === 'player' ? '#3a7ae8' : '#e84a3a';
    ctx.fillRect(lxFinal - halfW, baseY - 9, 3, 11); /* V197 */
    /* Leader tick back to the feet when nudged off anchor,
     * drawn after the plate so it is never covered by it.
     * V199: clip the tick against earlier plate boxes (V193
     * evenodd trick). The angle-3 stripe through S. Lookout
     * was the lower Cutthroat plate's tick, not a tree trunk:
     * props paint under plates, ticks painted over them. */
    if (Math.abs(lxFinal - anchorX) > 2 || Math.abs(baseY - anchorY) > 2) {
      ctx.save();
      if (placed) {
        ctx.beginPath();
        ctx.rect(-100, -100, 500, 400);
        for (var qi199 = 0; qi199 < placed.length - 1; qi199++) {
          var qp199 = placed[qi199];
          if (qp199.plate) {
            ctx.rect(qp199.x0 - 1, qp199.y0 - 1, (qp199.x1 - qp199.x0) + 2, (qp199.y1 - qp199.y0) + 2);
          }
        }
        ctx.clip('evenodd');
      }
      ctx.strokeStyle = 'rgba(255,233,168,0.85)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(lxFinal, baseY - 10); /* V197 */
      ctx.lineTo(sx, sy + 6);
      ctx.stroke();
      ctx.restore();
    }
    ctx.strokeText(label, lxFinal, baseY);
    ctx.fillStyle = '#fff8e8';
    ctx.fillText(label, lxFinal, baseY);
    ctx.restore();
    return { x0: lxFinal - halfW, x1: lxFinal + halfW, y0: baseY - 9, y1: baseY + 2 }; /* V197 plate box */
  }

  /* ------------------------------------------------------------------ */
  /* V9 starter Wildlife grid animation. Whelp, Puk and Mandragora     */
  /* fight on their real sprite sheets (ow_*.png) with a real          */
  /* animation set, instead of the generic token blob: enter (drops    */
  /* in from above when it steps on the field), idle bob, walk cycle,  */
  /* attack lunge toward the facing, hit reaction (shake plus white    */
  /* flash), faint (tips over and sinks). Pose timing comes from       */
  /* unit.poseT, set in the frame loop the first frame a pose is      */
  /* seen, so no call site has to change.                              */
  /* ------------------------------------------------------------------ */

  /* V43: shared hit reaction. A smooth decaying sine shake replaces
   * the old 60 ms stepped rattle, and the knockback set by
   * setKnockback pushes the unit away from the attacker and eases
   * it back over 240 ms. Both sprite draw functions use this, so
   * starters and non-starters shake the same way. */
  function hitPoseOffset(unit, now, poseAge) {
    var p = clamp(poseAge / 300, 0, 1);
    var decay = 1 - p;
    var ox = 3 * decay * Math.sin(poseAge * 0.09);
    var oy = 1.5 * decay * Math.cos(poseAge * 0.07);
    if (unit.knockT !== undefined) {
      var kAge = now - unit.knockT;
      var kp = clamp(kAge / 240, 0, 1);
      var koff = 5 * (1 - kp) * (1 - kp);
      ox += (unit.knockDX || 0) * koff;
      oy += (unit.knockDY || 0) * koff;
    }
    return { x: ox, y: oy };
  }

  /* V43: hit flash envelope. Smooth decay with a shimmer instead of
   * the old 50 ms hard blink, so the white flash fades instead of
   * strobing. */
  function hitFlashAlpha(poseAge) {
    if (poseAge >= 400) { return 0; }
    return 0.55 * (1 - poseAge / 400) * (0.75 + 0.25 * Math.sin(poseAge * 0.05));
  }

  /* V45 gate fix 1: the gate verifier measured no status ring at all
   * in v42 or v43 (the only ring under a unit was the side ring, rx
   * 13), and the v43 bubbles and orbit dots were 1.5 to 2 px, too
   * small to read at play zoom. So every status now gets a big ring
   * of its own, rx 21 to 23, with a bright arc segment that orbits
   * it once every 1.26 s, plus a bobbing badge above the head with
   * the status glyph, and the per-status motion is bigger: poison
   * bubbles are 2.5 px and rise 22 px, confuse dots are 3 px on a
   * 14 by 7 orbit with a trailing ghost, blind shades are 20 by 6
   * with a wider glint and a longer blink. Motion only, no status
   * does anything different mechanically. rx, ry is the sprite
   * rect, sx, sy the ground anchor. */
  function drawStatusFx(ctx, unit, rx, ry, sx, sy, now) {
    if (!unit.status) { return; }
    var ph = unitPhase(unit);
    var st = String(unit.status).toLowerCase();
    var col = '#ff7ae8';
    var dark = '#5a1040';
    var glyph = '!';
    var glyphCol = '#ffffff';
    if (st === 'poison') { col = '#3ae84a'; dark = '#1a7a24'; glyph = 'P'; }
    else if (st === 'confuse') { col = '#c88aff'; dark = '#4a1a7a'; glyph = '?'; }
    else if (st === 'blind') { col = '#c8c8d8'; dark = '#202020'; glyph = 'X'; }
    /* Big status ring, clearly larger than the side ring (rx 13) and
     * the active gold ring (rx 15). It breathes in radius and alpha,
     * phased per unit, so it never sits flat. Only the front half
     * is drawn: the clip hides the back half behind the unit, the
     * same way the side ring reads, so the ring never paints a
     * white bar across the sprite. */
    var ringPulse = Math.sin(now / 300 + ph);
    var ringRx = 21 + 2 * ringPulse;
    var ringRy = 8 + 1 * ringPulse;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, sy + 2, SCREEN_W, SCREEN_H);
    ctx.clip();
    ctx.globalAlpha = 0.75 + 0.25 * Math.sin(now / 350 + ph);
    ctx.strokeStyle = col;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(sx, sy + 2, ringRx, ringRy, 0, 0, Math.PI * 2); ctx.stroke();
    /* Bright arc segment riding the ring, one full orbit every
     * 1.26 s, so the ring itself visibly moves even at a glance.
     * It vanishes behind the unit at the back of the ring and
     * reappears at the front. */
    var oa = now / 200 + ph;
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(sx, sy + 2, ringRx, ringRy, 0, oa, oa + 1.1); ctx.stroke();
    ctx.restore();
    /* Status badge above the head: a bobbing, pulsing disc with the
     * status glyph, clear of the HP bar drawn later at sy - 38. */
    var badgeY = sy - 48 + Math.sin(now / 320 + ph) * 2;
    var badgeR = 6 + 0.8 * Math.sin(now / 280 + ph);
    ctx.save();
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.arc(sx, badgeY, badgeR, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(sx, badgeY, badgeR, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = glyphCol;
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(glyph, sx, badgeY + 0.5);
    ctx.restore();
    if (st === 'poison') {
      ctx.save();
      ctx.globalAlpha = 0.30 + 0.25 * Math.sin(now / 200 + ph);
      ctx.fillStyle = '#3ac84a';
      ctx.fillRect(rx, ry, FRAME_W, FRAME_H);
      ctx.restore();
      for (var i = 0; i < 5; i++) {
        var bt = ((now / 700) + i * 0.2) % 1;
        var bx = sx - 10 + i * 5 + Math.sin(now / 300 + i) * 3;
        var by = sy - 8 - bt * 22;
        ctx.save();
        ctx.globalAlpha = (1 - bt) * 0.9;
        ctx.fillStyle = '#3ae84a';
        ctx.beginPath();
        ctx.arc(bx, by, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = (1 - bt) * 0.9;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bx - 0.8, by - 0.8, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    if (st === 'confuse') {
      for (var j = 0; j < 3; j++) {
        var ca = now / 220 + j * 2.094 + ph;
        ctx.save();
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = '#c88aff';
        ctx.beginPath();
        ctx.arc(sx + Math.cos(ca - 0.6) * 14, sy - 18 + Math.sin(ca - 0.6) * 7, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.save();
        ctx.globalAlpha = 0.55 + 0.35 * Math.sin(now / 250 + j);
        ctx.fillStyle = '#c88aff';
        ctx.beginPath();
        ctx.arc(sx + Math.cos(ca) * 14, sy - 18 + Math.sin(ca) * 7, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    if (st === 'blind') {
      ctx.save();
      ctx.fillStyle = '#202020';
      ctx.fillRect(sx - 10, sy - 21, 20, 6);
      var glintX = sx - 10 + ((now / 500) % 1) * 20;
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillRect(glintX, sy - 21, 5, 6);
      /* Eye dots blink shut for a longer beat every 900 ms. */
      if ((now % 900) >= 250) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx - 8, sy - 20, 4, 3);
        ctx.fillRect(sx + 4, sy - 20, 4, 3);
      }
      ctx.restore();
    }
  }

  function drawStarterSprite(ctx, unit, sx, sy, pose, now) {
    var img = unit.sheetImg || loadImage('ow_puk.png');
    var dx = 0, dy = 0, bob = 0, rot = 0, alpha = 1, col = 0;
    var enterP = 1;
    if (unit.enterT !== undefined) {
      enterP = clamp((now - unit.enterT) / 600, 0, 1);
      if (enterP < 1) { dy = -30 * (1 - enterP) * (1 - enterP); }
    }
    /* V43: landing squash. For 180 ms after the enter drop lands,
     * the sprite squashes wide and short, then springs back. */
    var landSquash = 0;
    if (unit.enterT !== undefined) {
      var landAge = now - (unit.enterT + 600);
      if (landAge >= 0 && landAge < 180) { landSquash = Math.sin(landAge / 180 * Math.PI); }
    }
    var poseAge = now - (unit.poseT || now);
    if (pose === POSE.IDLE) {
      /* V43: smooth phased sine bob, slower and deeper than the
       * old 280 ms bob, phased per unit so the field never bobs
       * in lockstep. */
      bob = Math.sin((now + unitPhase(unit)) / 320) * 1.5;
      col = 0;
    } else if (pose === POSE.WALK) {
      col = [0, 1, 2, 1][Math.floor(now / 140) % 4];
      bob = (col === 1) ? -1 : 0;
    } else if (pose === POSE.ATTACK || pose === POSE.CAST) {
      var ap = clamp(poseAge / 220, 0, 1);
      var lunge = Math.round(lungeProfile(ap));
      if (unit.facing === DIR.RIGHT) { dx = lunge; }
      else if (unit.facing === DIR.LEFT) { dx = -lunge; }
      else if (unit.facing === DIR.DOWN) { dy += Math.round(lunge * 0.5); }
      else { dy -= Math.round(lunge * 0.5); }
      col = (pose === POSE.CAST) ? 3 : 2;
    } else if (pose === POSE.HIT) {
      var hp = clamp(poseAge / 300, 0, 1);
      if (hp < 1) {
        var ho = hitPoseOffset(unit, now, poseAge);
        dx = ho.x;
        dy += ho.y;
        col = 1;
      } else {
        /* Hit reaction over: settle back to the idle bob until this
         * unit acts again (nothing resets the pose for it). */
        bob = Math.sin((now + unitPhase(unit)) / 320) * 1.5;
        col = 0;
      }
    } else if (pose === POSE.KO) {
      var kp = clamp((now - (unit.faintT || now)) / 600, 0, 1);
      /* V43: the tip over eases out, overshoots a few degrees past
       * flat, then settles, instead of rotating at a flat rate. */
      if (kp < 0.7) { rot = -Math.PI / 2 * easeOutCubic(kp / 0.7); }
      else { rot = -Math.PI / 2 + 0.12 * Math.sin((kp - 0.7) / 0.3 * Math.PI); }
      dy += Math.round(6 * easeOutCubic(kp));
      alpha = 1 - 0.25 * kp;
      col = 0;
    }
    /* Ground shadow, grows in as the starter lands from the enter drop.
     * V43: the shadow narrows as the sprite bobs up, so the unit reads
     * as leaving the ground instead of floating on a fixed blob. */
    ctx.save();
    ctx.globalAlpha = 0.30 * enterP;
    ctx.fillStyle = '#000000';
    ctx.beginPath(); ctx.ellipse(sx, sy + 2, Math.max(6, 11 + bob * 0.8), 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    /* Side ring, same as the token: blue for the party, red for foes.
     * V43: the ring breathes gently instead of sitting flat. */
    ctx.save();
    ctx.globalAlpha = 0.75 + 0.25 * Math.sin((now + unitPhase(unit)) / 500);
    ctx.strokeStyle = unit.side === 'player' ? '#3a7ae8' : '#e84a3a';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(sx, sy + 2, 11, 4, 0, 0, Math.PI * 2) /* V187 */; ctx.stroke();
    ctx.restore();
    if (!imageReady(img)) {
      drawUnitToken(ctx, unit, sx, sy, bob);
      return;
    }
    var face187 = rotateFacing(unit.facing);
    var row = Math.min(face187, 3);
    var mirror = false;
    if (face187 === DIR.LEFT) { row = DIR.RIGHT; mirror = true; }
    var cx = sx + dx;
    var cy = sy + dy + bob;
    /* V43: lunge speed streaks. Three short lines trail behind a
     * lunging sprite, fading as the lunge peaks. */
    if ((pose === POSE.ATTACK || pose === POSE.CAST) && ap !== undefined && ap > 0.25 && ap < 1) {
      var streakA = (1 - ap) * 0.5;
      var sdx = 0, sdy = 0;
      if (unit.facing === DIR.RIGHT) { sdx = -1; }
      else if (unit.facing === DIR.LEFT) { sdx = 1; }
      else if (unit.facing === DIR.DOWN) { sdy = -1; }
      else { sdy = 1; }
      ctx.save();
      ctx.globalAlpha = streakA;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      for (var si = 0; si < 3; si++) {
        var offX = sdx * (6 + si * 4);
        var offY = sdy * (6 + si * 4) + (si - 1) * 6;
        ctx.beginPath();
        ctx.moveTo(cx + offX, cy - 10 + offY);
        ctx.lineTo(cx + offX + sdx * 5, cy - 10 + offY + sdy * 5);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy - 8); /* V187 */
    if (rot !== 0) { ctx.rotate(rot); }
    ctx.scale(mirror ? -(1 + landSquash * 0.12) : (1 + landSquash * 0.12), 1 - landSquash * 0.18);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, col * FRAME_W, row * FRAME_H, FRAME_W, FRAME_H, -12, -12, 24, 24); /* V187 */
    ctx.restore();
    /* Hit flash: white blink while the hit reaction shakes. V12: a
     * longer, brighter blink so the hit reads at a glance. V43: a
     * smooth decaying envelope replaces the 50 ms hard strobe. */
    if (pose === POSE.HIT) {
      var fa = hitFlashAlpha(poseAge);
      if (fa > 0) {
        ctx.save();
        ctx.globalAlpha = fa;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - 12, cy - 20, 24, 24); /* V187 */
        ctx.restore();
      }
    }
    drawStatusFx(ctx, unit, cx - FRAME_W / 2, cy - FRAME_H + 6, cx, cy, now);
  }

  function drawUnitSprite(ctx, unit, sx, sy, frame, now) {
    if (unit.starterSprite) { drawStarterSprite(ctx, unit, sx, sy, frame, now); return; }
    /* V43: smooth phased sine bob replaces the old 500 ms two-step
     * toggle, so non-starters breathe instead of ticking. */
    var bob = (frame === POSE.IDLE) ? Math.sin((now + unitPhase(unit)) / 300) : 0;
    var poseAge = now - (unit.poseT || now);
    var img = unit.sheetImg;
    if (!img || img._fed13Missing || !img.complete || img.naturalWidth === 0) {
      drawUnitToken(ctx, unit, sx, sy, bob);
      return;
    }
    /* V11: ground shadow and side ring on every unit, so units read
     * clearly against the richer field. Blue ring for the party,
     * red ring for foes, same as the starter sprites. V43: the
     * shadow narrows as the sprite bobs up, and the ring breathes. */
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 2, Math.max(6, 11 + bob * 0.8), 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.75 + 0.25 * Math.sin((now + unitPhase(unit)) / 500);
    ctx.strokeStyle = unit.side === 'player' ? '#3a7ae8' : '#e84a3a';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(sx, sy + 2, 11, 4, 0, 0, Math.PI * 2) /* V187 */; ctx.stroke();
    ctx.restore();
    /* Sheet layout: rows are directions, columns are poses. A sheet
     * shorter than 6 columns falls back to the idle column. */
    var cols = Math.max(1, Math.floor(img.naturalWidth / FRAME_W));
    var rows = Math.max(1, Math.floor(img.naturalHeight / FRAME_H));
    var col = Math.min(frame, cols - 1);
    var face187 = rotateFacing(unit.facing); /* V187 */
    var row = Math.min(face187, rows - 1);
    var mirror = false;
    if (face187 === DIR.LEFT && rows < 4) { row = DIR.RIGHT; mirror = true; }
    /* V11: attack lunge toward the facing, same 8px lunge the starter
     * sprites already play, so Bondkin and foes lunge too. V43: the
     * lunge winds back first, then snaps out, and a hit shakes the
     * whole sprite on a smooth decaying sine with knockback, so
     * non-starters finally move when they are hit. */
    var lungeX = 0, lungeY = 0;
    var lap = 0;
    if (frame === POSE.ATTACK || frame === POSE.CAST) {
      lap = clamp(poseAge / 220, 0, 1);
      var lunge = Math.round(lungeProfile(lap));
      if (unit.facing === DIR.RIGHT) { lungeX = lunge; }
      else if (unit.facing === DIR.LEFT) { lungeX = -lunge; }
      else if (unit.facing === DIR.DOWN) { lungeY = Math.round(lunge * 0.5); }
      else { lungeY = -Math.round(lunge * 0.5); }
    }
    var hitOff = { x: 0, y: 0 };
    if (frame === POSE.HIT && poseAge < 300) {
      hitOff = hitPoseOffset(unit, now, poseAge);
    }
    var dx = sx - 12 + lungeX + hitOff.x; /* V187 sprite 24px */
    var dy = sy - 20 + bob + lungeY + hitOff.y;
    /* V43: lunge speed streaks trailing behind the sprite. */
    if ((frame === POSE.ATTACK || frame === POSE.CAST) && lap > 0.25 && lap < 1) {
      var streakA = (1 - lap) * 0.5;
      var sdx = 0, sdy = 0;
      if (unit.facing === DIR.RIGHT) { sdx = -1; }
      else if (unit.facing === DIR.LEFT) { sdx = 1; }
      else if (unit.facing === DIR.DOWN) { sdy = -1; }
      else { sdy = 1; }
      ctx.save();
      ctx.globalAlpha = streakA;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      for (var si = 0; si < 3; si++) {
        var offX = sdx * (6 + si * 4);
        var offY = sdy * (6 + si * 4) + (si - 1) * 6;
        ctx.beginPath();
        ctx.moveTo(sx + offX, sy - 10 + offY);
        ctx.lineTo(sx + offX + sdx * 5, sy - 10 + offY + sdy * 5);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.save();
    if (mirror) {
      ctx.translate(sx * 2, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(img, col * FRAME_W, row * FRAME_H, FRAME_W, FRAME_H,
      dx, dy, 24, 24); /* V187 */
    ctx.restore();
    /* V11: hit flash on every unit, not only starters. V12: longer
     * and brighter, so the hit reads at a glance. V43: smooth
     * decaying envelope instead of the 50 ms strobe. */
    if (frame === POSE.HIT) {
      var fa = hitFlashAlpha(poseAge);
      if (fa > 0) {
        ctx.save();
        ctx.globalAlpha = fa;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(dx, dy, 24, 24); /* V187 */
        ctx.restore();
      }
    }
    /* V43: status visuals that move: poison bubbles, confuse orbit,
     * blind glint and blink. V45 gate fix 1: bigger bubbles, dots
     * and shades on a big status ring with an orbiting arc and a
     * glyph badge. See drawStatusFx. */
    drawStatusFx(ctx, unit, dx, dy, sx, sy, now);
  }

  /* ------------------------------------------------------------------ */
  /* Unit factory                                                        */
  /* ------------------------------------------------------------------ */

  var uidCounter = 0;

  function makeUnit(def) {
    var u = {
      id: 'u' + (++uidCounter),
      name: def.name || 'Unit',
      kind: def.kind || 'Bondkin',
      bloodline: def.bloodline || null,
      totem: def.totem || null,
      job: def.job || '',
      side: def.side || 'player',
      x: def.x || 0,
      y: def.y || 0,
      facing: (def.facing !== undefined) ? def.facing : DIR.DOWN,
      hp: (def.hp == null ? 30 : def.hp),
      maxHp: (def.maxHp == null ? (def.hp == null ? 30 : def.hp) : def.maxHp),
      dispHp: (def.hp == null ? 30 : def.hp),
      /* V43: the pale ghost bar trails the displayed HP and catches
       * up slower, so a big hit leaves a fading white wake on the
       * bar instead of a single snapping edge. */
      dispHpGhost: (def.hp == null ? 30 : def.hp),
      mp: 0,
      /* V12 FIXPASS: the unit carries its own MP max. The old panel
       * read a global 99 placeholder; mpMax is 20 by default (two
       * turns of gain, enough for the 18 MP top spell) and a def
       * can set its own. */
      mpMax: (def.mpMax !== undefined && def.mpMax !== null) ? def.mpMax : MP_MAX,
      level: def.level || null,
      speed: def.speed || 7,
      atk: def.atk || 7,
      def: def.def || 2,
      move: def.move || 4,
      /* V180 JUMP: base 1, nimble 2, heavy 1. Stairs (diff 1)
       * work for everyone; diff-2 cliffs need nimble Jump or
       * Jump Boots +2, diff-3 perches need the boots. */
      jump: (def.jump != null ? def.jump :
        (def.bloodline === 'harefolk' || def.name === 'Puk' || def.name === 'Marnie' || def.name === 'Maren Saltwright') ? 2 : 1) +
        (def.jumpBonus || (def.jumpBoots ? 2 : 0)),
      pathPoints: (def.pathPoints !== undefined) ? def.pathPoints : 4,
      status: def.status || null,
      alive: true,
      hasMoved: false,
      hasActed: false,
      waited: false,
      color: def.color || '#7a9a5a',
      accent: def.accent || '#ffffff',
      sheet: def.sheet || null,
      sheetImg: def.sheet ? loadSheet(def.sheet) : null,
      pose: POSE.IDLE,
      poseT: 0,        /* battle clock when the current pose started */
      enterT: undefined, /* battle clock when the unit stepped on field */
      fainting: false, /* starter Wildlife only: faint animation still playing */
      faintT: 0,
      fading: false, /* V12: every KO unit fades out over 600ms, not just starters */
      slide: null, /* V12: active glide { fx, fy, tx, ty, t, dur, finish } or null */
      px: 0, py: 0, /* animated pixel position */
      spells: def.spells || ['Fire', 'Cure']
    };
    /* V9: starter Wildlife fight on their real overworld sheets
     * (ow_whelp.png, ow_puk.png, ow_mandragora.png: 4 rows of
     * directions, 4 walk frames, same layout as the g_ sheets), so
     * every battler has a real animated sprite instead of the token
     * blob. An explicit sheet on the def still wins. */
    var starterSheet = STARTER_SHEETS[u.name];
    if (starterSheet && !u.sheet) {
      u.sheet = starterSheet;
      u.sheetImg = loadSheet(starterSheet);
      u.starterSprite = true;
    }
    /* V12: a Ghoul with no color passed in gets a pale ghost purple,
     * never the default field green, so even the token fallback
     * reads apart from the grass. */
    if (u.name === 'Ghoul' && !def.color) { u.color = '#9a8ab8'; u.accent = '#e8e0f0'; }
    var p = tileToScreen(u.x, u.y);
    u.px = p.x; u.py = p.y;
    return u;
  }

  /* V38 CANONICAL MAX HP (M3/L2): the same tables and formula as
   * battle1v1.js, kept identical there. maxHp = lv1Base + 4 *
   * (level - 1). The grid used to give Whelp a flat 36, the party
   * 20 at Lv 3 and 1v1 32 at Lv 5; the canonical Whelp is 28 at
   * Lv 5. Bondkin Lv 1 bases are their BLOODLINES hp minus 16, so
   * their Lv 5 HP here is unchanged (Elf 34, Puffkin 38, Elderkin
   * 42, Harefolk 30, Drakescale 40). Both grid rosters below are
   * story-path Lv 5 parties, so they build at level 5. */
  var GRID_WILDLIFE_LV1_BASE = { Whelp: 12, Puk: 10, Mandragora: 14, Ghoul: 10, Slime: 16, Goblin: 12, Defender: 14, Maren: 74 };
  /* V98: same case-insensitive key guard as battle1v1.js. A name
   * arriving lowercase ('whelp' from the egg id) must hit the same
   * table row as 'Whelp', or the fallback scale corrupts the HP. */
  function gridCanonKey(table, name) {
    var key = String(name || '');
    if (Object.prototype.hasOwnProperty.call(table, key)) { return key; }
    var lk = key.toLowerCase();
    var keys = Object.keys(table);
    for (var i = 0; i < keys.length; i++) {
      if (keys[i].toLowerCase() === lk) { return keys[i]; }
    }
    return null;
  }
  function canonicalWildlifeMaxHp(name, level) {
    var lv = Math.max(1, level || 1);
    var key = gridCanonKey(GRID_WILDLIFE_LV1_BASE, name);
    if (typeof key !== 'string') { return 12 + 4 * (lv - 1); }
    return GRID_WILDLIFE_LV1_BASE[key] + 4 * (lv - 1);
  }
  function canonicalBondkinMaxHp(bloodId, level) {
    var lv = Math.max(1, level || 1);
    var blood = BLOODLINES[gridCanonKey(BLOODLINES, bloodId) || 'elf'] || BLOODLINES.elf;
    return (blood.hp - 16) + 4 * (lv - 1);
  }

  /* ------------------------------------------------------------------ */
  /* V48 M1: the grid fights with the REAL party, not a fresh Lv 5     */
  /* snapshot. The roster builders used to rebuild the Wildlife and    */
  /* the arc Bondkin at canonical Lv 5 full HP, so a Lv 3 Whelp at     */
  /* 20/20 (or 0/20 after fainting on the road) entered the grid at    */
  /* 28/28, and grid damage never flowed back to the roster. The live  */
  /* party lives on FED13.state.party (the same object the engine and  */
  /* 1v1 read and write), so the grid reads it here and writes grid    */
  /* damage back in persistGridToParty at the end of the battle.        */
  /* A member with no live party entry (the arc Bondkin before she     */
  /* joins, a standalone grid with no engine state) keeps the old      */
  /* canonical Lv 5 build, so nothing changes for those paths.         */
  /* ------------------------------------------------------------------ */

  function livePartyEntry(kind, name, bloodId) {
    var st = null;
    try { st = (typeof FED13 !== 'undefined' && FED13.state) || null; } catch (e) { st = null; }
    if (!st || !st.party || !st.party.length) { return null; }
    var wantKind = String(kind || '').toLowerCase();
    var wantName = String(name || '').toLowerCase();
    var wantBlood = String(bloodId || '').toLowerCase();
    for (var i = 0; i < st.party.length; i++) {
      var p = st.party[i];
      if (!p) { continue; }
      if (String(p.kind || '').toLowerCase() !== wantKind) { continue; }
      if (wantKind === 'wildlife') {
        if (String(p.name || '').toLowerCase() === wantName) { return p; }
      } else if (wantKind === 'bondkin') {
        if (wantName && String(p.name || '').toLowerCase() === wantName) { return p; }
        if (wantBlood && String(p.bloodlineId || p.bloodline || '').toLowerCase() === wantBlood) { return p; }
      }
    }
    return null;
  }

  /* Copy a live party entry onto a fresh grid unit. Returns 'live'
   * when the entry was applied, 'revived' when the entry was fainted
   * and came back at full HP, null when there was no entry.
   * DECIDED RULE (V48 M1): a fainted member is revived to FULL HP at
   * grid entry, and the revive is written back to the roster (and
   * saved) at once, so grid and party screen agree. The alternatives
   * were healed-to-1 and benched: both leave the lengthened trial to
   * a solo Bondkin, which no winnability sim covers, while the full
   * revive keeps the trial sim (run at full HP for every story-path
   * party) exact. It also upholds V46 FIX 1, never open a grid
   * battle on a fainted lead, by construction, and mirrors the
   * decided V38 loss rule that a loss never leaves a fainted member
   * at 0 HP in the party record. Healthy members keep their real HP:
   * only the fainted are revived, nobody is healed for free. */
  function applyLiveParty(unit, entry, canonicalMaxHp) {
    if (!unit || !entry) { return null; }
    var lv = (typeof entry.level === 'number' && entry.level >= 1) ? entry.level : unit.level;
    var maxHp = (typeof entry.maxHp === 'number' && entry.maxHp > 0) ? entry.maxHp : canonicalMaxHp;
    var hp = (typeof entry.hp === 'number') ? entry.hp : maxHp;
    var revived = false;
    if (entry.dead || entry.permanentDeath) { unit.hp = 0; unit.dispHp = 0; unit.dispHpGhost = 0; unit.alive = false; unit.permanentDeath = true; return 'dead'; } /* V211 dead stays dead */
    if (hp <= 0) {
      hp = maxHp;
      revived = true;
      entry.hp = maxHp;
      entry.maxHp = maxHp;
      try { if (typeof FED13.saveGame === 'function') { FED13.saveGame(); } } catch (e) {}
    }
    unit.level = lv;
    unit.maxHp = maxHp;
    unit.hp = Math.max(0, Math.min(hp, maxHp));
    unit.dispHp = unit.hp;
    unit.dispHpGhost = unit.hp;
    if (revived) { unit._gridRevived = true; }
    return revived ? 'revived' : 'live';
  }

  function makeFirstGridRoster(cfg) {
    cfg = cfg || {};
    var blood = BLOODLINES[cfg.bloodline] || BLOODLINES.elf;
    var starter = STARTERS[cfg.starter] || STARTERS.whelp;
    var bondkinName = cfg.bondkinName || BONDIN_NAMES[blood.id];
    var playerName = cfg.playerName || 'Trainer';

    var wildlife = makeUnit({
      name: starter.name, kind: 'Wildlife', side: 'player',
      x: 0, y: 1, facing: DIR.RIGHT, /* V187 spread start */
      hp: canonicalWildlifeMaxHp(starter.name, 5), level: 5, speed: starter.speed, atk: starter.atk, move: starter.move,
      color: starter.color, accent: starter.accent,
      sheet: cfg.starterSprite || starter.sheet || null,
      spells: ['Tackle']
    });
    /* The arc Bondkin starts off the field and steps in during the
     * intro script, then fights beside the Wildlife. */
    var bondkin = makeUnit({
      name: bondkinName, kind: 'Bondkin', bloodline: blood.id,
      totem: blood.totem, job: blood.job, side: 'player',
      x: 0, y: 4, facing: DIR.RIGHT, /* V187 spread start */
      hp: canonicalBondkinMaxHp(blood.id, 5), level: 5, speed: blood.speed, atk: blood.atk, move: blood.move,
      color: blood.color, accent: blood.accent, sheet: blood.sheet,
      /* V14 LEAF CUT: the Elf Bondkin carries her signature move. */
      spells: blood.id === 'elf' ? ['Fire', 'Cure', 'Leaf Cut'] : ['Fire', 'Cure']
    });
    bondkin.offField = true;

    /* V48 M1: fight with the real party when it exists. The arc
     * Bondkin has not joined yet at the first grid, so she usually
     * has no live entry and keeps the canonical Lv 5 build. */
    var liveW = livePartyEntry('wildlife', starter.name);
    applyLiveParty(wildlife, liveW, canonicalWildlifeMaxHp(starter.name, (liveW && liveW.level) || 5));
    var liveB = livePartyEntry('bondkin', bondkinName, blood.id);
    applyLiveParty(bondkin, liveB, canonicalBondkinMaxHp(blood.id, (liveB && liveB.level) || 5));

    /* V19 CATEGORY VERBS: the Saltwake pirates are human, so their
     * kind is Mankind, not Wildlife. They keep their jobs; Wildlife
     * never has a job, per the Grimoire. */
    var foeA = makeUnit({
      name: ENEMIES.saltwake_a.name, kind: 'Mankind', side: 'enemy',
      x: 5, y: 1, facing: DIR.LEFT,
      hp: ENEMIES.saltwake_a.hp, speed: ENEMIES.saltwake_a.speed,
      atk: ENEMIES.saltwake_a.atk, move: ENEMIES.saltwake_a.move,
      color: ENEMIES.saltwake_a.color, accent: ENEMIES.saltwake_a.accent,
      sheet: ENEMIES.saltwake_a.sheet, spells: [],
      job: ENEMIES.saltwake_a.job
    });
    var foeB = makeUnit({
      name: ENEMIES.saltwake_b.name, kind: 'Mankind', side: 'enemy',
      x: 5, y: 4, facing: DIR.LEFT,
      hp: ENEMIES.saltwake_b.hp, speed: ENEMIES.saltwake_b.speed,
      atk: ENEMIES.saltwake_b.atk, move: ENEMIES.saltwake_b.move,
      color: ENEMIES.saltwake_b.color, accent: ENEMIES.saltwake_b.accent,
      sheet: ENEMIES.saltwake_b.sheet, spells: [],
      job: ENEMIES.saltwake_b.job
    });
    return { playerName: playerName, wildlife: wildlife, bondkin: bondkin, foes: [foeA, foeB] };
  }

  /* ------------------------------------------------------------------ */
  /* Cold open grid roster: three defenders against Maren alone.      */
  /* COLD OPEN POLISH (adv-coldopen): only built when config.coldOpen */
  /* is set, which nothing in the current build sets. The defenders
   * fight on the v13 grid sheet g_defender.png, Maren fights on her
   * grid sheet g_maren.png. The scripted loss itself lives in the 1v1
   * cold open battle, not here.                                       */
  /* ------------------------------------------------------------------ */

  function makeColdOpenGridRoster(cfg) {
    cfg = cfg || {};
    var defenders = [];
    var spots = [{ x: 0, y: 1 }, { x: 0, y: 3 }, { x: 1, y: 2 }];
    for (var i = 0; i < 3; i++) {
      defenders.push(makeUnit({
        name: 'Defender', kind: 'Mankind', side: 'player',
        x: spots[i].x, y: spots[i].y, facing: DIR.RIGHT,
        hp: 20, speed: 7, atk: 6, move: 4,
        color: '#2848c8', accent: '#a8c8f0',
        sheet: 'g_defender.png', spells: []
      }));
    }
    var maren = makeUnit({
      name: ENEMIES.maren.name, kind: 'Mankind', side: 'enemy',
      x: 5, y: 2, facing: DIR.LEFT,
      hp: ENEMIES.maren.hp, speed: ENEMIES.maren.speed,
      atk: ENEMIES.maren.atk, move: ENEMIES.maren.move,
      color: ENEMIES.maren.color, accent: ENEMIES.maren.accent,
      sheet: ENEMIES.maren.sheet, spells: []
    });
    maren.offField = true; /* she steps in during the staging script */
    return { playerName: cfg.playerName || 'Defender', defenders: defenders, maren: maren };
  }

  /* ------------------------------------------------------------------ */
  /* Trial Battle 1 roster: the hatched Wildlife plus the arc Bondkin  */
  /* against Maren Saltwright alone, in the Saltquay harbor hall.      */
  /* The design calls Trial Battle 1 a team battle in the FFTA style   */
  /* (new-game.md, Saltquay: Trial Battle 1) fought with the hatched   */
  /* Wildlife and the arc Bondkin beside the player (complete story,    */
  /* Part 6), so it is built here on the grid, never as a 1v1. The     */
  /* player units reuse the first grid roster stats. Maren reuses her  */
  /* grid stats (speed 10, atk 12) from ENEMIES.maren.                 */
  /* DRAFT FOR GIT-FED REVISION: the design sets no trial level or HP  */
  /* for Maren. V48 L1: the trial Maren fights at 80 HP, up from 60,  */
  /* so the trial lasts at least 3 rounds instead of 2. 60 died in 2   */
  /* rounds on every live path (about 15 damage per player turn, two   */
  /* turns a round); 80 needs about five and a half turns, which is    */
  /* three rounds, while Maren still falls before she can kill both    */
  /* party members (she lands about 14-16 a hit, once a round). Her    */
  /* grid HP 90 stays untouched for the cold open staging roster, and  */
  /* the 1v1 Maren species HP is untouched.                             */
  /* ------------------------------------------------------------------ */

  var TRIAL_BATTLE_1_MAREN_HP = 80;

  function makeTrialBattleRoster(cfg) {
    cfg = cfg || {};
    var blood = BLOODLINES[cfg.bloodline] || BLOODLINES.elf;
    var starter = STARTERS[cfg.starter] || STARTERS.whelp;
    var bondkinName = cfg.bondkinName || BONDIN_NAMES[blood.id];
    var playerName = cfg.playerName || 'Trainer';

    /* V35 FIX B3: the trial party deploys SPREAD OUT, not stacked.
     * Wildlife at (0,1) and Bondkin at (0,5) sit at opposite ends
     * of the near edge, so when Maren closes in on her first turn
     * she can only reach one of them. Before, both stood at (0,2)
     * and (0,3) with Maren landing at (1,2) between them, and all
     * three sprites and labels merged into one unreadable blob. */
    var wildlife = makeUnit({
      name: starter.name, kind: 'Wildlife', side: 'player',
      x: 0, y: 1, facing: DIR.RIGHT,
      hp: canonicalWildlifeMaxHp(starter.name, 5), level: 5, speed: starter.speed, atk: starter.atk, move: starter.move,
      color: starter.color, accent: starter.accent,
      sheet: cfg.starterSprite || starter.sheet || null,
      spells: ['Tackle']
    });
    var bondkin = null;
    /* V58 S1: the trial deploys ONLY the live party. After a
     * declined ask the party holds no Bondkin, so there is no
     * Bondkin unit: Trial Battle 1 is Whelp solo. A live Bondkin
     * entry deploys exactly as before. With no live party at all
     * (a standalone grid with no engine state) the canonical Lv 5
     * Bondkin still deploys, the old fallback, so nothing changes
     * for those paths. */
    var liveParty = null;
    try { liveParty = (typeof FED13 !== 'undefined' && FED13.state && FED13.state.party) || null; } catch (e) { liveParty = null; }
    var liveB = livePartyEntry('bondkin', bondkinName, blood.id);
    if (liveB || !liveParty || !liveParty.length) {
      bondkin = makeUnit({
        name: bondkinName, kind: 'Bondkin', bloodline: blood.id,
        totem: blood.totem, job: blood.job, side: 'player',
        x: 0, y: 5, facing: DIR.RIGHT,
        hp: canonicalBondkinMaxHp(blood.id, 5), level: 5, speed: blood.speed, atk: blood.atk, move: blood.move,
        color: blood.color, accent: blood.accent, sheet: blood.sheet,
        /* V14 LEAF CUT: the Elf Bondkin carries her signature move. */
        spells: blood.id === 'elf' ? ['Fire', 'Cure', 'Leaf Cut'] : ['Fire', 'Cure']
      });
    }
    var maren = makeUnit({
      name: ENEMIES.maren.name, kind: 'Mankind', side: 'enemy',
      x: 5, y: 2, facing: DIR.LEFT,
      hp: TRIAL_BATTLE_1_MAREN_HP, speed: ENEMIES.maren.speed,
      atk: ENEMIES.maren.atk, move: ENEMIES.maren.move,
      color: ENEMIES.maren.color, accent: ENEMIES.maren.accent,
      sheet: ENEMIES.maren.sheet
    });
    /* V48 M1: fight with the real party when it exists. By the
     * trial both the Wildlife and the arc Bondkin are party members,
     * so both come in at their real level and HP. V58 S1: after a
     * decline there is no Bondkin unit to apply, so the apply and
     * the step-in below both skip it. */
    var liveW = livePartyEntry('wildlife', starter.name);
    applyLiveParty(wildlife, liveW, canonicalWildlifeMaxHp(starter.name, (liveW && liveW.level) || 5));
    if (bondkin) {
      applyLiveParty(bondkin, liveB, canonicalBondkinMaxHp(blood.id, (liveB && liveB.level) || 5));
    }
    /* V33: all three step in during runTrialEntrance, before deployment. */
    wildlife.offField = true;
    if (bondkin) { bondkin.offField = true; }
    maren.offField = true;
    var foes=null;
    if (cfg.trialNumber===2) {
      /* V218 BALANCE: guards are melee formation troops. They used
       * to inherit makeUnit's default Fire/Cure, so Trial 2 fielded
       * three Fire casters and wiped the party by round 3. Only the
       * boss casts now, like Maren and the Saltwake rosters. */
      var aldous=makeUnit({name:ENEMIES.aldous.name,kind:'Mankind',side:'enemy',x:5,y:2,facing:DIR.LEFT,hp:ENEMIES.aldous.hp,speed:ENEMIES.aldous.speed,atk:ENEMIES.aldous.atk,move:ENEMIES.aldous.move,color:ENEMIES.aldous.color,accent:ENEMIES.aldous.accent,spells:['Fire','Cure']});
      var g1=makeUnit({name:'Bronzeguard',kind:'Mankind',side:'enemy',x:5,y:1,facing:DIR.LEFT,hp:ENEMIES.bronzeguard.hp,speed:ENEMIES.bronzeguard.speed,atk:ENEMIES.bronzeguard.atk,move:ENEMIES.bronzeguard.move,color:ENEMIES.bronzeguard.color,accent:ENEMIES.bronzeguard.accent,spells:[]});
      var g2=makeUnit({name:'Bronzeguard',kind:'Mankind',side:'enemy',x:5,y:4,facing:DIR.LEFT,hp:ENEMIES.bronzeguard.hp,speed:ENEMIES.bronzeguard.speed,atk:ENEMIES.bronzeguard.atk,move:ENEMIES.bronzeguard.move,color:ENEMIES.bronzeguard.color,accent:ENEMIES.bronzeguard.accent,spells:[]});
      aldous.offField=true; g1.offField=true; g2.offField=true; foes=[aldous,g1,g2];
      return { playerName: playerName, wildlife: wildlife, bondkin: bondkin, maren: aldous, boss: aldous, foes: foes };
    }
    return { playerName: playerName, wildlife: wildlife, bondkin: bondkin, maren: maren };
  }

  /* ------------------------------------------------------------------ */
  /* Battle state                                                        */
  /* ------------------------------------------------------------------ */

  /* V19: honor staged foes. The player side stays the first-grid
   * side (hatched Wildlife + arc Bondkin); only the foe side is
   * swapped. The first-grid script and asking scene still run,
   * and their dialogue still names the Saltwake.
   * V26: a staged starter foe fights on its grid sheet (g_whelp,
   * g_puk, g_mandragora from STARTERS), not its overworld sheet.
   * makeUnit gives an explicit sheet priority over the
   * STARTER_SHEETS ow_ fallback, so passing starter.sheet here
   * is the whole switch. A staged Ghoul has no starter entry and
   * still falls back to its ow_ghoul.png sheet, as before. */
  var STAGED_FOE_SPOTS = [{ x: 5, y: 1 }, { x: 5, y: 4 }, { x: 5, y: 2 }, { x: 4, y: 0 }, { x: 4, y: 5 }, { x: 5, y: 0 }];
  function makeStagedFoe(spec, index) {
    spec = spec || {};
    var name = spec.name || spec.species || 'Foe';
    var starter = STARTERS[String(name).toLowerCase()] || null;
    var spot = STAGED_FOE_SPOTS[index % STAGED_FOE_SPOTS.length];
    return makeUnit({
      name: name, kind: spec.kind || 'Wildlife', side: 'enemy',
      x: (spec.x !== undefined) ? spec.x : spot.x,
      y: (spec.y !== undefined) ? spec.y : spot.y,
      facing: DIR.LEFT,
      /* V38 M3/L2: a staged starter foe fights at the canonical HP
       * for its level, not the old flat starter HP. */
      hp: spec.hp || (starter ? canonicalWildlifeMaxHp(name, spec.level || 5) : 30),
      level: spec.level || 5,
      speed: spec.speed || (starter ? starter.speed : 7),
      atk: spec.atk || (starter ? starter.atk : 7),
      move: spec.move || (starter ? starter.move : 4),
      color: spec.color || (starter ? starter.color : undefined),
      accent: spec.accent || (starter ? starter.accent : undefined),
      sheet: spec.sheet || (starter ? starter.sheet : null),
      spells: spec.spells || []
    });
  }

  function newBattle(cfg, onEnd) {
    var roster = null;
    var units = [];
    if (cfg && cfg.units && cfg.units.length) {
      units = cfg.units.map(makeUnit);
    } else if (cfg && cfg.foes && cfg.foes.length) {
      /* V19: honor staged foes. The player side stays the first-grid
       * side (hatched Wildlife + arc Bondkin); only the foe side is
       * swapped. The first-grid script and asking scene still run,
       * and their dialogue still names the Saltwake. */
      roster = makeFirstGridRoster(cfg);
      roster.foes = cfg.foes.map(makeStagedFoe);
      units = [roster.wildlife, roster.bondkin].concat(roster.foes);
    } else if (cfg && cfg.trialBattle) {
      roster = makeTrialBattleRoster(cfg);
      /* V58 S1: a declined ask deploys no Bondkin, so the roster
       * carries bondkin null. Filter it out instead of deploying
       * a null unit. */
      units = roster.foes ? [roster.wildlife, roster.bondkin].concat(roster.foes).filter(function(u){return !!u;}) : [roster.wildlife, roster.bondkin, roster.maren].filter(function (u) { return !!u; });
    } else if (cfg && cfg.coldOpen) {
      roster = makeColdOpenGridRoster(cfg);
      units = roster.defenders.concat([roster.maren]);
    } else {
      roster = makeFirstGridRoster(cfg);
      units = [roster.wildlife, roster.bondkin].concat(roster.foes);
    }
    var battleMap = pickBattleMap(cfg);
    currentHeights = battleMap.heights.map(function(r){return r.split('').map(Number);});
    units.forEach(function(u){ var pp = tileToScreen(u.x, u.y); u.px = pp.x; u.py = pp.y; });
    var mapImgName = gridMapImage(cfg);
    var themeName = mapThemeOf({ mapImage: mapImgName });
    var b = {
      cfg: cfg || {},
      onEnd: (typeof onEnd === 'function') ? onEnd : null,
      roster: roster,
      units: units,
      phase: 'deploy', viewAngle: 0, /* V187 4 view angles, logic unchanged */
      endPressed: false,    /* V14: a confirm press or tap on the VICTORY / DEFEAT banner. */
      round: 1,
      order: [],
      orderIndex: 0,
      active: null,
      cursor: { x: 2, y: 2 },
      moveTiles: [],
      targetTiles: [],
      pending: null,        /* { kind: 'attack'|'spell'|'combo'|'cure', name, cost, range, fx } */
      menu: null,           /* { title, items: [{label, disabled, run}], x, y, w, h } */
      facingChoice: null,
      floats: [],           /* { x, y, text, color, t } */
      effects: [],          /* { fx, x, y, size, t, dur } */
      log: [],
      weather: (cfg && cfg.weather) || 'none',
      mapImage: mapImgName,
      mapTheme: themeName,
      terrain: buildTerrain(battleMap.theme || themeName),
      battleMap: battleMap,
      heights: currentHeights,
      lawless: !!battleMap.lawless,
      mapImg: null,
      message: '',
      notice: '',       /* V145 D1: refusal line, drawn over menu desc until next input */
      dialogue: null,       /* { lines: [{speaker, text}], i, done } */
      dialogueResolve: null,
      selectedDeploy: null,
      joined: false,        /* asking scene answer */
      ended: false,
      startedAt: Date.now(),
      speed: rememberedSpeed,
      speedForced: false,
      speedBefore: rememberedSpeed,
      animClock: 0,
      cam: { ox: 0, oy: 0, tx: 0, ty: 0, t: 0, dur: 260, active: false },
      /* V11 grid battle start: the first grid battle opens on a start
       * overlay (phase 'start') with a big PRESS ENTER OR SPACE TO
       * START prompt and tappable START / HOW TO PLAY buttons, then a
       * short 3-step first-battle guide the first time ever. The
       * overlay and guide are drawn on the bottom screen; waitStart
       * resolves when the player starts, so the intro script and
       * deployment never begin before the player knows what to do. */
      startOverlay: false,
      guideOpen: false,
      guidePage: 0,
      guideSeen: false,
      _startResolve: null,
      _deployStarted: false,
      /* V11 effects: screen shake, hit flashes, combo bursts. */
      shake: { t: 0, dur: 0, mag: 0 },
      trialCardAt: 0,     /* V33: trial title card timestamp */
      trialCardUntil: 0,
      trialCardSkip: false,
      hitFlashes: [],   /* { x, y, t, dur } */
      comboBursts: [],  /* { x, y, t, dur } */
      /* V43: ground rings and dust puffs. Rings expand and fade,
       * dust rises and fades; both are motion only, spawned on
       * landings, KOs, placements and entrances. */
      rings: [],        /* { x, y, t, dur, color, maxR } */
      dust: [],         /* { x, y, t, dur, dx, dy, r, color } */
      hitStopUntil: 0,  /* rAF timestamp: clocks freeze until then */
      promptPulse: -9999, /* animClock when a prompt pill was tapped */
      endT: 0,          /* animClock when the battle ended, for the fade */
      _startBtn: null, _howBtn: null, _guideNext: null, _guideSkip: null,
      _deployBtn: null, _promptPill: null
    };
    /* V48 M1: name the revive in the battle log, so the player sees
     * why a fainted unit is fighting again. */
    for (var _ri = 0; _ri < b.units.length; _ri++) {
      if (b.units[_ri] && b.units[_ri]._gridRevived) {
        log(b, b.units[_ri].name + ' was revived to full HP.');
      }
    }
    return b;
  }

  function aliveUnits(b, side) {
    return b.units.filter(function (u) { return u.alive && !u.offField && (!side || u.side === side); });
  }
  function unitAt(b, x, y) {
    for (var i = 0; i < b.units.length; i++) {
      var u = b.units[i];
      if (u.alive && !u.offField && u.x === x && u.y === y) { return u; }
    }
    return null;
  }
  function buildOrder(b) {
    var list = aliveUnits(b);
    sortActionOrder(list);
    b.order = list;
    b.orderIndex = 0;
  }
  /* V49: one action-order sort, shared by buildOrder and by the
   * start-overlay list below. Speed first, then the player side
   * on a tie, then unit id, so the order is stable. */
  function sortActionOrder(list) {
    list.sort(function (a, c) {
      if (c.speed !== a.speed) { return c.speed - a.speed; }
      if (a.side !== c.side) { return a.side === 'player' ? -1 : 1; }
      return a.id < c.id ? -1 : 1;
    });
    return list;
  }
  /* V49: the start-overlay turn list. During the overlay b.order is
   * still empty and the arc Bondkin is still offField (she steps in
   * during the intro script), so the overlay must list every living
   * unit in action order, staged ones included. */
  function overlayOrderUnits(b) {
    return sortActionOrder(b.units.filter(function (u) { return u.alive; }));
  }
  function log(b, text) {
    b.log.push(text);
    if (b.log.length > 6) { b.log.shift(); }
    b.message = text;
  }

  /* V145 D1: a refusal the player must actually see. log() alone was
   * invisible in menus: openActionMenu logged over it and the strip
   * drew the selected item description instead of b.message. The
   * notice is separate state, drawn ahead of the description in the
   * log strip, and cleared only by the next meaningful input (menu
   * move, confirm, cancel, cursor move, tap), never by a later log
   * line from the menu that reopens under it. */
  function refuse(b, text) {
    log(b, text);
    b.notice = text;
    gridSfx('cancel');
  }
  function clearNotice(b) { if (b) { b.notice = ''; } }

  /* Facing math. Returns 1 front, 1.5 side, 2 back. */
  function facingMult(attacker, target) {
    var dx = target.x - attacker.x;
    var dy = target.y - attacker.y;
    var attackDir;
    if (Math.abs(dx) >= Math.abs(dy)) { attackDir = dx > 0 ? DIR.RIGHT : DIR.LEFT; }
    else { attackDir = dy > 0 ? DIR.DOWN : DIR.UP; }
    var tf = target.facing;
    var opposite = { 0: 3, 3: 0, 1: 2, 2: 1 };
    /* Attack direction is the travel direction, attacker to target.
     * If the attack travels the way the target faces, the attacker
     * stands behind the target: back attack. If it travels against
     * the facing, the attacker stands in front: front attack. */
    if (attackDir === tf) { return BACK_MULT; }
    if (attackDir === opposite[tf]) { return 1; }
    return SIDE_MULT;
  }
  function facingLabel(mult) {
    if (mult >= 2) { return 'Back attack x2'; }
    if (mult > 1) { return 'Side attack +50%'; }
    return 'Front attack';
  }
  function faceToward(u, tx, ty) {
    var dx = tx - u.x;
    var dy = ty - u.y;
    if (Math.abs(dx) >= Math.abs(dy)) { u.facing = dx > 0 ? DIR.RIGHT : DIR.LEFT; }
    else { u.facing = dy > 0 ? DIR.DOWN : DIR.UP; }
  }

  function moveRange(b, unit) {
    var seen = {};
    var out = [];
    var queue = [{ x: unit.x, y: unit.y, d: 0 }];
    seen[key(unit.x, unit.y)] = true;
    while (queue.length) {
      var n = queue.shift();
      if (n.d > 0 && !unitAt(b, n.x, n.y)) { out.push({ x: n.x, y: n.y }); }
      if (n.d >= unit.move) { continue; }
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (s) {
        var nx = n.x + s[0];
        var ny = n.y + s[1];
        if (nx < 0 || ny < 0 || nx >= GRID_N || ny >= GRID_N) { return; }
        if (seen[key(nx, ny)]) { return; }
        if (blockedAt(b, nx, ny)) { return; }
        if (Math.abs(heightAt(b, nx, ny) - heightAt(b, n.x, n.y)) > (unit.jump || 2)) { return; }
        seen[key(nx, ny)] = true;
        queue.push({ x: nx, y: ny, d: n.d + 1 });
      });
    }
    return out;
  }

  function addFloat(b, unit, text, color, size, yOff, stackOff) {
    var p = tileToScreen(unit.x, unit.y);
    /* V12: yOff stacks floats downward from the anchor, so the damage
     * number, the facing label and KO never print on top of each other.
     * V12 FIXPASS: floats rise 18 px over their life and the log strip
     * (y 0-26) is drawn after them, so a float on a top-row unit rose
     * under the strip and its top half was covered. Shift the whole
     * stack down so the tallest float (16 px damage number) still
     * clears the strip at the end of its life: plate top =
     * anchor - rise - size - 2 >= 32, with rise up to 23.4 px over
     * FLOAT_LIFE, so shift = 32 + 30 + 24 + 16 + 2 - p.y = 104 - p.y.
     * V13: clear line raised from 28 to 32, so a heavy-hit screen
     * shake (up to 4 px, riding on the same translate) can never
     * push the plate back under the strip.
     * The shift depends only on the tile, so the damage, facing and
     * KO floats on one unit move together and keep their stacking. */
    var shift = Math.max(0, 104 - p.y);
    var y199 = p.y - 30 + (yOff || 0) + shift;
    var floorY199 = 0;
    if (stackOff != null) {
      /* V199: park REVIVED/heal below the prompt strip and the
       * map/lawless plates. Those bands are screen px; the old
       * field-space clear line landed inside prompt line 2 at
       * FIELD_SCALE 1.32, so the full-alpha REVIVED plate sat
       * on the prompt and the heal faded across the map plate.
       * Convert the plate-top target back to a field baseline:
       * fieldY = 98 + (screenY - 101) / FIELD_SCALE. Spawn 6
       * field px below the floor so it still rises into park. */
      var screenX199 = 128 + (p.x - 128) * FIELD_SCALE;
      var overPlate199 = screenX199 - 35 < 112;
      var topScreen199 = overPlate199 ? (b.lawless ? 59 : 45) : 32;
      floorY199 = 98 + (topScreen199 - 101) / FIELD_SCALE + (size || 10) + 2 + stackOff;
      if (y199 < floorY199 + 6) { y199 = floorY199 + 6; }
    }
    b.floats.push({ x: p.x, y: y199, text: String(text), color: color || '#ffffff', t: 0, size: size || 10, floorY: floorY199 });
  }
  function addEffect(b, fxName, unit, size) {
    var p = tileToScreen(unit.x, unit.y);
    b.effects.push({ fx: fxName, x: p.x, y: p.y - 14, size: size || 48, t: 0, dur: 700 });
  }

  /* V43: ground ring and dust spawners. A ring expands from a tile
   * and fades; dust puffs rise off the ground and fade. Both are
   * advanced in the frame loop and drawn in drawBottomScreen. */
  function addRing(b, x, y, color, maxR, dur) {
    if (!b || !b.rings) { return; }
    b.rings.push({ x: x, y: y, t: 0, dur: dur || 500, color: color || '#ffffff', maxR: maxR || 24 });
  }
  function addDust(b, x, y, n, color) {
    if (!b || !b.dust) { return; }
    for (var i = 0; i < (n || 3); i++) {
      b.dust.push({
        x: x + (Math.random() - 0.5) * 10, y: y + (Math.random() - 0.5) * 3,
        t: 0, dur: 400 + Math.random() * 250,
        dx: (Math.random() - 0.5) * 6, dy: -4 - Math.random() * 6,
        r: 1.5 + Math.random() * 1.5, color: color || '#c8b89a'
      });
    }
  }

  /* V43: knockback. The struck unit is pushed a few pixels away
   * from the attacker and eases back over 240 ms, read by
   * hitPoseOffset in both sprite draw functions. */
  function setKnockback(b, attacker, target) {
    if (!b || !attacker || !target) { return; }
    var ap = tileToScreen(attacker.x, attacker.y);
    var tp = tileToScreen(target.x, target.y);
    var dx = tp.x - ap.x;
    var dy = tp.y - ap.y;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    target.knockDX = dx / len;
    target.knockDY = dy / len;
    target.knockT = b.animClock;
  }

  /* V43: hitstop. Freezes every animated clock for a few frames on
   * a heavy hit or a KO, so the impact lands instead of sliding
   * past. The frame loop honors hitStopUntil against the rAF clock. */
  function triggerHitstop(b, ms) {
    if (!b || !ms) { return; }
    try {
      var now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : 0;
      if (now) { b.hitStopUntil = now + ms; }
    } catch (e) {}
  }

  /* V11 effects: screen shake and hit flash. Shake is a short decaying
   * offset applied in drawBottomScreen; a heavy hit, a back attack or
   * a KO shakes harder than a light hit. */
  function triggerShake(b, mag, dur) {
    if (!b || !b.shake) { return; }
    b.shake.t = 0;
    b.shake.dur = dur || 260;
    b.shake.mag = mag || 2;
  }
  function shakeOffset(b) {
    var s = b && b.shake;
    if (!s || !s.dur || s.t >= s.dur) { return { x: 0, y: 0, rot: 0 }; }
    var prog = s.t / s.dur;
    /* V43: two layered sines for an organic rattle instead of one
     * clean wave, amplitude decaying on a curve, plus a tiny
     * rotational shake around the field center. */
    var amp = s.mag * Math.pow(1 - prog, 1.5);
    return {
      x: Math.round(amp * (Math.sin(s.t * 0.11) * 0.7 + Math.sin(s.t * 0.23) * 0.3)),
      y: Math.round(amp * (Math.cos(s.t * 0.09) * 0.7 + Math.sin(s.t * 0.17) * 0.3)),
      rot: 0.012 * (1 - prog) * Math.sin(s.t * 0.13)
    };
  }
  function addHitFlash(b, unit) {
    var p = tileToScreen(unit.x, unit.y);
    b.hitFlashes.push({ x: p.x, y: p.y - 14, t: 0, dur: 450 });
  }

  /* ------------------------------------------------------------------ */
  /* Damage, healing, KO                                                 */
  /* ------------------------------------------------------------------ */

  /* V41 AUDIO: grid battle sounds through the engine audio API.
   * Never throws, never plays before a gesture. */
  function gridSfx(name) {
    try {
      var a = (typeof FED13 !== 'undefined' && FED13.audio) || null;
      if (a && typeof a.playSfx === 'function') { a.playSfx(name); }
    } catch (e) {}
  }
  function gridMusic(track) {
    try {
      var a = (typeof FED13 !== 'undefined' && FED13.audio) || null;
      if (a && typeof a.playMusic === 'function') { a.playMusic(track); }
    } catch (e) {}
  }

  /* V49 TRIAL WARD: Trial Battle 1 must last exactly 4 rounds on
   * every play, whatever the damage output. Maren opens at 80 HP
   * and the two party units land about 9-24 a hit, so a hot run
   * killed her in round 3 (v48 Polar) while a cold run could
   * stretch to round 5. The ward pins both ends. In rounds 1-3
   * she cannot be reduced below 1 HP, so a hot run parks her at
   * 1 instead of ending the trial early. When round 4 begins the
   * ward breaks and she drops to 1 HP if she is above it, so a
   * cold run also enters round 4 at 1 HP. Any hit deals at least
   * 1 damage (dealDamage and the combo both floor at 1), so the
   * first landed hit in round 4 finishes her: the trial ends in
   * round 4 on every attacking play. A play that lands no hit at
   * all in round 4 (both units Wait, or both fainted, which is a
   * loss) is the only way past round 4, and no ward can fix a
   * refusal to attack. The ward is trial-only: the cold-open
   * Maren (grid HP 90) and the 1v1 Maren species HP are untouched,
   * and Maren still lands about 14-16 a hit once a round, so she
   * cannot wipe the party before round 4. */
  function isTrialWardMaren(b, target) {
    return !!(b && b.cfg && b.cfg.trialBattle && target &&
      target.side === 'enemy' && target.name === ((b.cfg.trialNumber===2)?ENEMIES.aldous.name:ENEMIES.maren.name));
  }
  function applyTrialWard(b, target) {
    if (!isTrialWardMaren(b, target)) { return; }
    if (b.round < 4 && target.alive && target.hp < 1) {
      target.hp = 1;
      // V68 TRIAL WARD: record the hold on the battle object. The
      // holds line scrolls out of the 6-line battle log before the
      // result is delivered (v63 issue #5), so the result screen
      // reads this flag instead of the log.
      b._trialWardHeld = true;
      if (!b._trialWardShown) {
        b._trialWardShown = true;
        /* V221: name the trial boss on the ward line. Trial 2
         * logged Maren's name over Aldous (play hour Dec 17). */
        log(b, (b.cfg.trialNumber === 2)
          ? "Aldous Vex's trial ward holds him at 1 HP."
          : "Maren Saltwright's trial ward holds her at 1 HP.");
      }
    }
  }
  function breakTrialWard(b) {
    if (!b || !b.cfg || !b.cfg.trialBattle) { return; }
    for (var i = 0; i < b.units.length; i++) {
      var u = b.units[i];
      if (u && u.side === 'enemy' && u.name === ((b.cfg.trialNumber===2)?ENEMIES.aldous.name:ENEMIES.maren.name) && u.alive && u.hp > 1) {
        u.hp = 1;
        // V68 TRIAL WARD: record the break on the battle object,
        // same reason as the hold above.
        b._trialWardBroke = true;
        log(b, (b.cfg.trialNumber === 2)
          ? "Aldous Vex's trial ward breaks. He staggers, open to a finishing blow."
          : "Maren Saltwright's trial ward breaks. She staggers, open to a finishing blow.");
      }
    }
  }

  function dealDamage(b, attacker, target, base, fxName, label) {
    var mult = facingMult(attacker, target);
    /* V179 height advantage: +10% per level above, -10% below, cap 20%. */
    var hDiff = heightAt(b, attacker.x, attacker.y) - heightAt(b, target.x, target.y);
    var hMult = 1 + Math.max(-2, Math.min(2, hDiff)) * 0.10;
    mult = mult * hMult;
    var dmg = Math.max(1, Math.round((base + rand(4) - target.def) * mult));
    /* V58 S1 SOLO TRIAL: Maren pulls her blows against a lone
     * defender. Trial Battle 1 is ward-built to last exactly 4
     * rounds: Maren cannot fall before round 4, and the first hit
     * in round 4 ends it. A lone Wildlife must therefore survive
     * Maren's hits in rounds 2 and 3 and her round 4 opener before
     * it can land that finishing blow, but her uncut hits land
     * 14-17 against a Lv 3 Whelp at 20 HP, so the solo trial was
     * unwinnable as shipped (proven live: Whelp fell in round 3).
     * Trial-only and solo-only: when Maren hits the single alive
     * player unit in a trial, each hit is capped at a quarter of
     * that unit's max HP, so three hits can never kill it (3 x
     * maxHp/4 < maxHp at every level and starter: Lv 3 Whelp 20
     * takes at most 5 a hit, 15 across the trial). The two-partner
     * trial never has one alive player unit while both stand, so
     * its damage is untouched, and no other battle is a trial. */
    if (b && b.cfg && b.cfg.trialBattle && attacker && attacker.name === ENEMIES.maren.name &&
        target && target.side === 'player') {
      var soloDefenders = aliveUnits(b, 'player');
      if (soloDefenders.length === 1 && soloDefenders[0] === target) {
        var soloCap = Math.max(1, Math.floor(target.maxHp / 4));
        if (dmg > soloCap) { dmg = soloCap; }
      }
    }
    target.hp = Math.max(0, target.hp - dmg);
    applyTrialWard(b, target);
    target.pose = POSE.HIT;
    /* V43: restart the pose clock on every hit, so a target hit
     * twice in one combo shakes twice instead of once. */
    target.poseT = b.animClock;
    faceToward(attacker, target.x, target.y);
    /* V43: the struck unit is knocked back from the attacker, and
     * heavy hits and KOs freeze the clocks for a few frames. */
    setKnockback(b, attacker, target);
    if (fxName) { addEffect(b, fxName, target, 52); }
    addHitFlash(b, target);
    /* V11: heavy hits, back attacks and KOs shake the field. V12: a
     * touch harder, so the shake reads in motion, not only in code.
     * V43: the shake is joined by hitstop on the same beats. */
    if (target.hp <= 0) { triggerShake(b, 4, 320); triggerHitstop(b, 90); }
    else if (dmg >= 15 || mult >= 2) { triggerShake(b, 4, 280); triggerHitstop(b, 60); }
    else if (dmg >= 10) { triggerShake(b, 3, 220); triggerHitstop(b, 40); }
    /* V12: damage numbers are bigger and sit on a dark plate (drawn
     * in drawBottomScreen), so they read against any sky or field. */
    addFloat(b, target, '-' + dmg, '#ffffff', (dmg >= 12 || mult >= 2) ? 16 : 14);
    if (facingMult(attacker, target) > 1) { addFloat(b, target, facingLabel(facingMult(attacker, target)), '#ffe98a', 9, 13); }
    if (hDiff !== 0) { addFloat(b, target, (hDiff > 0 ? 'High +' : 'Low ') + Math.abs(Math.max(-2, Math.min(2, hDiff)) * 10) + '%', '#a8e8ff', 8, 22); }
    /* V12: the facing call stays on the field as a float, so the log
     * line stays short enough to fit its one-line slot. */
    log(b, (label || attacker.name + ' attacks') + ': ' + target.name + ' takes ' + dmg + ' damage.');
    if (target.hp <= 0) { knockOut(b, target); }
    /* V41 AUDIO: damage dealt lands the hit sound. */
    gridSfx('hit');
    return dmg;
  }

  function healUnit(b, caster, target, amount, fxName, stackOff) {
    var healed = Math.min(amount, target.maxHp - target.hp);
    target.hp += healed;
    if (fxName) { addEffect(b, fxName, target, 48); }
    addFloat(b, target, '+' + healed, '#3ae84a', 12, 0, stackOff || 0); /* V199 parked below prompt/plates */
    log(b, caster.name + ' heals ' + target.name + ' for ' + healed + ' HP.');
    /* V41 AUDIO: a real heal plays the cure sound. */
    if (healed > 0) { gridSfx('heal'); }
    return healed;
  }

  function knockOut(b, unit) {
    unit.alive = false;
    unit.pose = POSE.KO;
    /* V12: every KO unit fades out over 600ms (the frame loop clears
     * the fade, the field draw fades the sprite), not just starters. */
    unit.fading = true;
    unit.faintT = b.animClock;
    /* V9: a starter Wildlife plays a faint animation (tips over,
     * sinks) instead of vanishing at once. It keeps drawing while
     * fainting; game logic already counts it dead. */
    if (unit.starterSprite) {
      unit.fainting = true;
      unit.faintT = b.animClock;
    }
    /* V43: a KO kicks up a dust burst and an expanding ring on the
     * tile, so the fall reads as an impact, not a fade. */
    var kp = tileToScreen(unit.x, unit.y);
    addDust(b, kp.x, kp.y + 2, 6, '#c8b89a');
    addRing(b, kp.x, kp.y + 2, '#ff5a4a', 26, 500);
    addFloat(b, unit, 'KO', '#ff5a4a', 12, 26);
    log(b, unit.name + ' is knocked out.');
    if (b.lawless && unit.side === 'player') {
      unit.lawlessKO = true;
      log(b, 'LAWLESS: revive ' + unit.name + ' before battle end or lose them forever.');
    }
  }

  function checkEnd(b) {
    var players = aliveUnits(b, 'player');
    var foes = aliveUnits(b, 'enemy');
    if (foes.length === 0) { return 'won'; }
    if (players.length === 0) { return 'lost'; }
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* Screens. Bottom holds the field, top holds turn list and status.   */
  /* FED13 from engine.js may supply screens; otherwise build them.     */
  /* ------------------------------------------------------------------ */

  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.style.width = (w * 2) + 'px';
    c.style.height = (h * 2) + 'px';
    c.style.imageRendering = 'pixelated';
    c.style.display = 'block';
    return c;
  }

  function findScreen(b, which) {
    var f = FED13;
    if (f.screens && f.screens[which]) { return f.screens[which]; }
    if (f['canvas' + which.charAt(0).toUpperCase() + which.slice(1)]) {
      return f['canvas' + which.charAt(0).toUpperCase() + which.slice(1)];
    }
    if (typeof f.getScreen === 'function') { return f.getScreen(which); }
    var el = document.getElementById(which + '-screen') || document.getElementById('fed13-' + which);
    if (el && el.getContext) { return el; }
    return null;
  }

  function setupScreens(b) {
    var top = findScreen(b, 'top');
    var bottom = findScreen(b, 'bottom');
    if (!top || !bottom) {
      var host = document.getElementById('fed13-ds') || document.body;
      var wrap = document.createElement('div');
      wrap.id = 'fed13-ds';
      wrap.style.cssText = 'background:#101018;padding:8px;width:528px;margin:0 auto;font-family:monospace;';
      if (!top) { top = makeCanvas(SCREEN_W, SCREEN_H); top.id = 'top-screen'; wrap.appendChild(top); }
      if (!bottom) { bottom = makeCanvas(SCREEN_W, SCREEN_H); bottom.id = 'bottom-screen'; wrap.appendChild(bottom); }
      if (wrap.childNodes.length) { host.appendChild(wrap); }
    }
    b.topCanvas = top;
    b.bottomCanvas = bottom;
    b.topCtx = top.getContext('2d');
    b.bottomCtx = bottom.getContext('2d');
    b.topCtx.imageSmoothingEnabled = false;
    b.bottomCtx.imageSmoothingEnabled = false;
  }

  /* ------------------------------------------------------------------ */
  /* Dialogue. Static portrait plus text, DS style.                      */
  /* ------------------------------------------------------------------ */

  function showDialogue(b, lines) {
    return new Promise(function (resolve) {
      b.dialogue = { lines: lines, i: 0 };
      b.dialogueResolve = resolve;
      b.phase = 'dialogue';
    });
  }

  function advanceDialogue(b) {
    var d = b.dialogue;
    if (!d) { return; }
    d.i++;
    if (d.i >= d.lines.length) {
      var resolve = b.dialogueResolve;
      b.dialogue = null;
      b.dialogueResolve = null;
      if (resolve) { resolve(); }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Menus. Drawn on the bottom screen, clicked or keyed.               */
  /* ------------------------------------------------------------------ */

  /* V145 D3: hint is per menu. Menus B can truly leave (Command,
   * Action, Deployment) keep the B back hint and B now does leave
   * them. Facing and the asks-to-join choice cannot be backed out
   * of, so they pass a hint with no B promise. */
  function openMenu(b, title, items, hint) {
    resetCamPan(b);
    /* V15 MENU STRIP: the command menu no longer sits on the field
     * at all. It is a horizontal strip in the help-strip band at
     * the bottom of the bottom screen (y 152-190), drawn by
     * drawMenu in place of the help strip while a menu is open,
     * so it covers 0% of the grid field (field y 50-146). The
     * title and the items share one row left to right, wrapping
     * to a second row only when the labels are too long for one
     * row (the 5-item Action menu). V35 FIX B2: title bold 10px,
     * items 10px in 18px bordered button cells; the selected-item
     * description sits on the strip's last lines when the items
     * took one row, and in the log strip when they took two.
     * The old vertical panel (v11 148 wide, v12 120, v13 104,
     * anchored bottom y 150) covered about 40% of the field on
     * either side; the side anchor is no longer needed because
     * the strip never overlaps the field. The strip stays
     * translucent (0.92 alpha) like the old panel. Item cells
     * are laid out by drawMenu and stored on the menu as _cells
     * for tap hit-testing; see menuHit. */
    var sel = 0;
    for (var i = 0; i < items.length; i++) { if (!items[i].disabled) { sel = i; break; } }
    b.menu = {
      title: title,
      hint: hint || 'Left/Right pick - Enter select - B back',
      items: items,
      sel: sel,
      x: 0,
      y: 152,
      w: SCREEN_W, h: 40,
      _cells: null
    };
  }
  function closeMenu(b) { b.menu = null; }

  function menuHit(b, px, py) {
    var m = b.menu;
    if (!m) { return -1; }
    /* V15 MENU STRIP: hit-test the item cells laid out by
     * drawMenu. A tap before the first draw has no cells and
     * misses rather than hitting a stale vertical panel. */
    if (!m._cells) { return -1; }
    for (var ci = 0; ci < m._cells.length; ci++) {
      var c = m._cells[ci];
      if (px >= c.x && px <= c.x + c.w && py >= c.y && py <= c.y + c.h) { return c.idx; }
    }
    return -1;
  }

  function runMenuItem(b, idx) {
    var m = b.menu;
    if (!m || idx < 0 || idx >= m.items.length) { return; }
    var item = m.items[idx];
    if (item.disabled) {
      /* V145 D1: tapping or keying a greyed item used to do nothing
       * silently. Select it and say why it is greyed. */
      m.sel = idx;
      refuse(b, item.reason || (item.label + ' is not available now.'));
      return;
    }
    clearNotice(b);
    /* V41 AUDIO: picking a menu item confirms it. */
    gridSfx('confirm');
    closeMenu(b);
    item.run();
  }

  /* ------------------------------------------------------------------ */
  /* Turn flow                                                           */
  /* ------------------------------------------------------------------ */

  function startRound(b) {
    buildOrder(b);
    b.round++;
    /* V49 TRIAL WARD: round 4 opens with the ward broken, so Maren
     * enters the final round at 1 HP whatever the damage so far. */
    if (b.round === 4) { breakTrialWard(b); }
    nextTurn(b);
  }

  function nextTurn(b) {
    if (b.ended) { return; }
    var end = checkEnd(b);
    if (end) { return finishBattle(b, end); }
    while (b.orderIndex < b.order.length) {
      var u = b.order[b.orderIndex++];
      if (!u.alive || u.offField) { continue; }
      b.active = u;
      /* V43: the turn list animates from this clock, so the new
       * active row slides in instead of just lighting up. */
      b.activeSince = b.animClock;
      setCamPan(b, u);
      u.hasMoved = false;
      u.hasActed = false;
      u.waited = false;
      u.mp = Math.min(u.mpMax, u.mp + MP_PER_TURN);
      if (u.status === 'poison') {
        u.hp = Math.max(0, u.hp - 3);
        applyTrialWard(b, u);
        addFloat(b, u, '-3', '#3ac84a');
        log(b, u.name + ' takes 3 poison damage.');
        if (u.hp <= 0) { knockOut(b, u); var e2 = checkEnd(b); if (e2) { return finishBattle(b, e2); } continue; }
      }
      var p = tileToScreen(u.x, u.y);
      b.cursor = { x: u.x, y: u.y };
      log(b, u.name + ' takes a turn. MP is now ' + u.mp + '.');
      if (u.side === 'enemy') {
        b.phase = 'enemy';
        runEnemyTurn(b, u);
      } else {
        b.phase = 'turn';
        openCommandMenu(b, u);
      }
      return;
    }
    startRound(b);
  }

  function endActiveTurn(b, waited) {
    var u = b.active;
    if (!u) { return; }
    if (waited) {
      u.waited = true;
      log(b, u.name + ' waits. The next turn comes sooner.');
    }
    b.phase = 'anim';
    b.moveTiles = [];
    b.targetTiles = [];
    b.pending = null;
    closeMenu(b);
    b.facingChoice = null;
    chooseFacing(b, u, function () { nextTurn(b); });
  }

  function chooseFacing(b, unit, done) {
    b.phase = 'facing';
    openMenu(b, 'Face which way?', [
      { label: 'Up', run: function () { unit.facing = DIR.UP; done(); } },
      { label: 'Down', run: function () { unit.facing = DIR.DOWN; done(); } },
      { label: 'Left', run: function () { unit.facing = DIR.LEFT; done(); } },
      { label: 'Right', run: function () { unit.facing = DIR.RIGHT; done(); } }
    ], 'Left/Right pick - Enter select');
  }

  function openCommandMenu(b, unit) {
    /* V20 U7: the command menu is the clean state. Any range tiles
     * left over from a move, targeting or combo phase are cleared
     * here, so cancelling back to this menu can never leave stale
     * range tiles on the field, whatever path the cancel took. */
    b.moveTiles = [];
    b.targetTiles = [];
    b.pending = null;
    var canCombo = unit.kind === 'Bondkin' && unit.pathPoints >= COMBO_PP_COST;
    openMenu(b, unit.name + ' - Command', [
      { label: 'Move', desc: 'Move this unit.', /* V187 no blue-tile line before Move is picked */ disabled: unit.hasMoved, reason: 'Already moved this turn.', run: function () { startMove(b, unit); } },
      { label: 'Action', desc: unit.kind === 'Wildlife' ? 'Attack a foe next to you.' : 'Attack, spells, or heal.', disabled: unit.hasActed, reason: 'Already acted this turn.', run: function () { openActionMenu(b, unit); } },
      { label: 'Combo' + (canCombo ? ' (' + COMBO_PP_COST + ' PP)' : ' (Bondkin)'),
        desc: 'Bondkin team attack. Costs 2 PP.',
        disabled: unit.hasActed || !canCombo,
        reason: unit.hasActed ? 'Already acted this turn.' : (unit.kind !== 'Bondkin' ? 'Combo is Bondkin only.' : 'Combo needs ' + COMBO_PP_COST + ' PP.'),
        run: function () { startCombo(b, unit); } },
      { label: b.lawless ? 'Flee (lawless)' : 'Flee',
        desc: b.lawless ? 'Lawless Jagd: no judge, no laws, cannot flee.' : 'Leave this battle.',
        disabled: !!b.lawless || !!(b.cfg && b.cfg.trialBattle),
        reason: b.lawless ? 'Lawless Jagd: cannot flee.' : 'Cannot flee this battle.',
        run: function () { finishBattle(b, 'fled'); } },
      { label: 'Wait', desc: 'End this turn now.', run: function () { endActiveTurn(b, true); } }
    ]);
  }

  function openActionMenu(b, unit) {
    /* V14 LEAF CUT: the Elf Bondkin's signature move is a grid spell
     * now, 8 MP like Fire, range 3, power 16, on the slash effect.
     * Grid has no per-move PP; grid PP is pathPoints for Combo, so
     * Leaf Cut costs MP like the other spells, not 1v1 PP.
     * The Back row is gone: B, cancel and X already return to the
     * command menu, and the help strip says B: back. V15: the
     * menu is a horizontal strip now, so a sixth item would wrap
     * the strip to a third row and crowd the description line. */
    var items = [
      { label: 'Attack', desc: 'Hit a foe next to you.', run: function () { startTargeting(b, unit, { kind: 'attack', name: 'Attack', range: 1, fx: 'fx_slash' }); } }
    ];
    /* V19 CATEGORY VERBS: Arts are Mankind and Bondkin only. Wildlife
     * (Beasts) fight with Attack and never see Fire, Fira, or Cure.
     * Grimoire: "Beasts: No weapons, no Arts". */
    if (unit.kind !== 'Wildlife') {
      items.push(
        { label: 'Fire - 8 MP', desc: 'Fire damage, range 3.', disabled: unit.mp < COST_BASIC, reason: 'Not enough MP for Fire.', run: function () { startTargeting(b, unit, { kind: 'spell', name: 'Fire', cost: COST_BASIC, range: 3, fx: 'fx_fire', power: 14 }); } },
        { label: 'Fira - 12 MP', desc: 'Strong fire, range 3.', disabled: unit.mp < COST_MID, reason: 'Not enough MP for Fira.', run: function () { startTargeting(b, unit, { kind: 'spell', name: 'Fira', cost: COST_MID, range: 3, fx: 'fx_fira', power: 20 }); } },
        { label: 'Cure - 8 MP', desc: 'Heal an ally, range 3.', disabled: unit.mp < COST_BASIC, reason: 'Not enough MP for Cure.', run: function () { startTargeting(b, unit, { kind: 'cure', name: 'Cure', cost: COST_BASIC, range: 3, fx: 'fx_cure', power: 16 }); } }
      );
    }
    if (unit.kind === 'Bondkin' && window.FED13 && window.FED13.jobs && window.FED13.state) {
      var jm=(window.FED13.state.party||[]).filter(function(m){return String(m.kind||'').toLowerCase()==='bondkin';})[0];
      if (jm) { var jobCap216 = Math.max(0, 8 - items.length - (String(unit.bloodline || '').toLowerCase() === 'elf' ? 1 : 0));
        window.FED13.jobs.usableSkills(jm).slice(0, jobCap216).forEach(function(sk){ items.push({label:sk.name+' - '+sk.mp+' MP',desc:sk.job+' skill'+(sk.mastered?' mastered':' borrowed')+', range 3.',disabled:unit.mp<sk.mp,reason:'Not enough MP.',run:function(){startTargeting(b,unit,{kind:'spell',name:sk.name,cost:sk.mp,range:sk.range,fx:'fx_slash',power:sk.power});}}); }); }
    }
    if (unit.kind === 'Bondkin' && String(unit.bloodline || '').toLowerCase() === 'elf') {
      items.splice(3, 0, { label: 'Leaf Cut - 8 MP', desc: 'Sharp leaf slash, range 3.', disabled: unit.mp < COST_BASIC, reason: 'Not enough MP for Leaf Cut.', run: function () { startTargeting(b, unit, { kind: 'spell', name: 'Leaf Cut', cost: COST_BASIC, range: 3, fx: 'fx_slash', power: 16 }); } });
    }
    /* V16 STALE LOG LINE: the strip below the field draws b.message,
     * and this menu never logged, so the strip kept showing the
     * move-phase line while the Action menu was open. Log the
     * menu's own line here, like startMove does for its phase. */
    log(b, 'Pick an action. B cancels.');
    openMenu(b, 'Action', items);
  }

  function startMove(b, unit) {
    clearNotice(b); /* V197: no stale refusal rides into a new phase */
    b.phase = 'move';
    b.moveTiles = moveRange(b, unit);
    log(b, unit.name + ': pick a blue tile to move to. B cancels.');
  }

  function startTargeting(b, unit, pending) {
    clearNotice(b); /* V197: stale notice dies at target entry; empty-target refuse below sets a fresh one */
    b.phase = 'target';
    b.pending = pending;
    b.targetTiles = [];
    for (var x = 0; x < GRID_N; x++) {
      for (var y = 0; y < GRID_N; y++) {
        if (manhattan(unit.x, unit.y, x, y) > pending.range) { continue; }
        var t = unitAt(b, x, y);
        if (!t && pending.kind === 'cure') {
          for (var ui = 0; ui < b.units.length; ui++) {
            var uu = b.units[ui];
            if (!uu.alive && uu.side === 'player' && uu.x === x && uu.y === y) { t = uu; break; }
          }
        }
        if (pending.kind === 'cure') {
          if (t && t.side === 'player' && (t.alive || pending.kind === 'cure')) { b.targetTiles.push({ x: x, y: y }); }
        } else {
          if (t && t.side === 'enemy' && t.alive) { b.targetTiles.push({ x: x, y: y }); }
        }
      }
    }
    if (!b.targetTiles.length) {
      /* V67 FIX ITEM2: the empty-target path used to reopen the
       * Action menu with phase still 'target', so currentPrompt
       * kept showing the target line ("CLICK A RED TILE TO
       * ATTACK - B TO CANCEL") while a menu was open, and a
       * cancel back to the command menu kept it. The menu is
       * the clean state now: phase back to 'turn', pending
       * cleared, same as cancelToMenu does for a real cancel. */
      b.phase = 'turn';
      b.pending = null;
      openActionMenu(b, unit);
      refuse(b, 'No target in range for ' + pending.name + '.');
      return;
    }
    /* V197: seed the cursor on a valid target tile. It used to
     * stay on the caster, so the readout opened with the
     * refusal-sounding "Not a foe. Pick a red tile." and the
     * first Enter/A confirm was always refused. Cure prefers a
     * KO or wounded ally over a full-HP one. */
    var seedTile197 = b.targetTiles[0];
    if (pending.kind === 'cure') {
      for (var si197 = 0; si197 < b.targetTiles.length; si197++) {
        var su197 = null;
        for (var sj197 = 0; sj197 < b.units.length; sj197++) {
          if (b.units[sj197].x === b.targetTiles[si197].x && b.units[sj197].y === b.targetTiles[si197].y) { su197 = b.units[sj197]; break; }
        }
        if (su197 && (!su197.alive || su197.hp < su197.maxHp)) { seedTile197 = b.targetTiles[si197]; break; }
      }
    }
    b.cursor = { x: seedTile197.x, y: seedTile197.y };
    log(b, pending.name + (pending.kind === 'cure' ? ': pick an ally to heal or revive. B cancels.' : ': pick a red tile. B cancels.'));
  }

  function startCombo(b, unit) {
    var foes = aliveUnits(b, 'enemy').filter(function (f) {
      return manhattan(unit.x, unit.y, f.x, f.y) <= 2;
    });
    if (!foes.length) {
      openCommandMenu(b, unit);
      refuse(b, 'Combo needs a foe within 2 tiles.');
      return;
    }
    clearNotice(b); /* V197 */
    b.phase = 'target';
    b.pending = { kind: 'combo', name: 'Combo', range: 2, fx: 'fx_sparkle', cost: 0 };
    b.targetTiles = foes.map(function (f) { return { x: f.x, y: f.y }; });
    b.cursor = { x: b.targetTiles[0].x, y: b.targetTiles[0].y }; /* V197: cursor on a foe at entry, not the caster */
    log(b, 'Combo: pick a red tile. Nearby Bondkin join in.');
  }

  /* ------------------------------------------------------------------ */
  /* V12 slide. A unit glides from its current pixel spot to a target   */
  /* pixel spot instead of jumping there. The frame loop advances the   */
  /* slide by scaled time, so 2x/4x Fast Forward shortens it, and a    */
  /* wall-clock fallback snaps it home if the loop ever stalls, so an  */
  /* awaited slide can never hang the turn flow.                       */
  /* ------------------------------------------------------------------ */

  function slideUnitTo(b, unit, tx, ty, durMs, ease) {
    return new Promise(function (resolve) {
      var dur = Math.max(60, Math.round(durMs / speedOf(b)));
      /* V43: the glide easing is selectable. Moves ease in and out
       * so a unit starts and stops instead of gliding at a flat
       * rate; attack lunges accelerate in and ease back out. */
      var s = { fx: unit.px, fy: unit.py, tx: tx, ty: ty, t: 0, dur: dur, done: false, ease: ease || 'outQuad' };
      unit.slide = s;
      var finish = function () {
        if (s.done) { return; }
        s.done = true;
        unit.px = tx; unit.py = ty;
        if (unit.slide === s) { unit.slide = null; }
        resolve();
      };
      s.finish = finish;
      setTimeout(finish, dur + 400);
    });
  }

  /* V12 attack slide: the attacker glides partway toward the target
   * tile and back, so an attack reads as a step in, not a twitch in
   * place. The hit lands at the far end of the slide, before the
   * return glide. The pose lunge from v11 still plays on top. */
  async function slideAttack(b, unit, target, base, fxName, label) {
    unit.pose = POSE.ATTACK;
    faceToward(unit, target.x, target.y);
    /* V43: the camera kicks toward the target as the attacker steps
     * in, so the strike has a frame to land in. */
    setCamPan(b, target);
    var fromX = unit.px, fromY = unit.py;
    var tp = tileToScreen(target.x, target.y);
    await slideUnitTo(b, unit, fromX + (tp.x - fromX) * 0.45, fromY + (tp.y - fromY) * 0.45, 140, 'inQuad');
    dealDamage(b, unit, target, base, fxName, label);
    await slideUnitTo(b, unit, fromX, fromY, 160, 'outCubic');
    unit.pose = POSE.IDLE;
  }

  async function doMove(b, unit, tx, ty) {
    b.phase = 'anim';
    b.moveTiles = [];
    var path = findPath(b, unit, tx, ty);
    unit.pose = POSE.WALK;
    for (var i = 0; i < path.length; i++) {
      /* V12: glide tile by tile, facing each step, instead of jumping
       * straight to the next tile. */
      faceToward(unit, path[i].x, path[i].y);
      unit.x = path[i].x;
      unit.y = path[i].y;
      var p = tileToScreen(unit.x, unit.y);
      await slideUnitTo(b, unit, p.x, p.y, 170, 'inOutCubic');
    }
    unit.pose = POSE.IDLE;
    unit.hasMoved = true;
    if (checkEnd(b)) { return finishBattle(b, checkEnd(b)); }
    if (unit.hasActed) { endActiveTurn(b, false); }
    else { b.phase = 'turn'; openCommandMenu(b, unit); }
  }

  function findPath(b, unit, tx, ty) {
    /* V179 BFS path honoring Jump gate and blocked props. */
    var seen = {}, parent = {}, queue = [{x:unit.x,y:unit.y,d:0}];
    seen[key(unit.x,unit.y)] = true;
    while (queue.length) {
      var n = queue.shift();
      if (n.x === tx && n.y === ty) break;
      if (n.d >= unit.move) continue;
      var dirs = [[1,0],[-1,0],[0,1],[0,-1]];
      for (var i=0;i<dirs.length;i++) {
        var nx=n.x+dirs[i][0], ny=n.y+dirs[i][1];
        if(nx<0||ny<0||nx>=GRID_N||ny>=GRID_N||seen[key(nx,ny)]) continue;
        if(blockedAt(b,nx,ny)) continue;
        if(Math.abs(heightAt(b,nx,ny)-heightAt(b,n.x,n.y)) > (unit.jump||2)) continue;
        seen[key(nx,ny)]=true; parent[key(nx,ny)]=n;
        queue.push({x:nx,y:ny,d:n.d+1});
      }
    }
    if (!seen[key(tx,ty)]) return [];
    var path=[], cx=tx, cy=ty;
    while (!(cx===unit.x && cy===unit.y)) {
      path.unshift({x:cx,y:cy});
      var par=parent[key(cx,cy)]; if(!par) break; cx=par.x; cy=par.y;
    }
    return path;
  }

  async function doAttack(b, unit, target) {
    b.phase = 'anim';
    b.targetTiles = [];
    await slideAttack(b, unit, target, unit.atk + 4, b.pending.fx || 'fx_slash', unit.name + ' attacks');
    await sleepScaled(b, 500);
    unit.hasActed = true;
    afterAction(b, unit);
  }

  async function doSpell(b, unit, target, pending) {
    b.phase = 'anim';
    b.targetTiles = [];
    unit.mp -= pending.cost;
    unit.pose = POSE.CAST;
    await sleepScaled(b, 300);
    dealDamage(b, unit, target, pending.power, pending.fx, unit.name + ' casts ' + pending.name);
    unit.pose = POSE.IDLE;
    await sleepScaled(b, 650);
    unit.hasActed = true;
    afterAction(b, unit);
  }

  async function doCure(b, unit, target, pending) {
    b.phase = 'anim';
    b.targetTiles = [];
    unit.mp -= pending.cost;
    var wasKO = !target.alive;
    if (wasKO) {
      /* V190: revive flags only, HP stays 0. The heal below is the
       * single HP grant, so its printed amount equals the HP
       * actually restored (0 to full on a 30 HP ally prints 30,
       * not the old second-chunk 14). */
      target.alive = true; target.hp = 0;
      target.dispHp = 0; target.dispHpGhost = 0;
      target.fading = false; target.fainting = false; target.lawlessKO = false; target.pose = POSE.IDLE;
      log(b, target.name + ' is revived. Lawless death avoided.');
      addFloat(b, target, 'REVIVED', '#3ae84a', 11, -17, 0); /* V191: above +heal float; V199 parked stack top */
    }
    unit.pose = POSE.CAST;
    await sleepScaled(b, 300);
    healUnit(b, unit, target, wasKO ? pending.power * 2 : pending.power, pending.fx, wasKO ? 17 : 0); /* V199 heal parks under REVIVED */
    unit.pose = POSE.IDLE;
    await sleepScaled(b, 500);
    unit.hasActed = true;
    afterAction(b, unit);
  }

  async function doCombo(b, unit, target) {
    b.phase = 'anim';
    b.targetTiles = [];
    unit.pathPoints -= COMBO_PP_COST;
    /* V19 CATEGORY VERBS: Link Attacks are Bondkin only. Wildlife
     * never join a Combo, per the Grimoire. */
    var joiners = aliveUnits(b, 'player').filter(function (u) {
      return u !== unit && u.kind === 'Bondkin' && manhattan(unit.x, unit.y, u.x, u.y) <= 2;
    }).slice(0, COMBO_MAX_JOINERS);
    var hitters = [unit].concat(joiners);
    log(b, unit.name + ' starts a Combo. ' + hitters.length + ' unit(s) join in.');
    /* V11 Combo flourish: a big sparkle burst and a shake on the
     * target as the team piles in, then a gold ring burst at the end. */
    addEffect(b, 'fx_sparkle', target, 72);
    triggerShake(b, 2, 240);
    for (var i = 0; i < hitters.length; i++) {
      var h = hitters[i];
      h.pose = POSE.ATTACK;
      faceToward(h, target.x, target.y);
      await sleepScaled(b, 180);
      var mult = facingMult(h, target);
      var dmg = Math.max(1, Math.round((h.atk + 2) * 0.75 * mult));
      target.hp = Math.max(0, target.hp - dmg);
      applyTrialWard(b, target);
      /* V43: every combo hit knocks the target back and flashes,
       * so a multi-hit combo reads as a volley, not one number. */
      setKnockback(b, h, target);
      target.pose = POSE.HIT;
      target.poseT = b.animClock;
      addHitFlash(b, target);
      addEffect(b, 'fx_sparkle', target, 56);
      addFloat(b, target, '-' + dmg, '#ffffff', 12);
      if (target.hp <= 0) { knockOut(b, target); break; }
      h.pose = POSE.IDLE;
      await sleepScaled(b, 260);
    }
    addFloat(b, target, 'Combo!', '#ffd94a', 14, 13);
    var cp = tileToScreen(target.x, target.y);
    b.comboBursts.push({ x: cp.x, y: cp.y - 14, t: 0, dur: 500 });
    triggerShake(b, 2, 200);
    await sleepScaled(b, 500);
    unit.hasActed = true;
    afterAction(b, unit);
  }

  function afterAction(b, unit) {
    if (checkEnd(b)) { return finishBattle(b, checkEnd(b)); }
    if (unit.hasMoved) { endActiveTurn(b, false); }
    else { b.phase = 'turn'; openCommandMenu(b, unit); }
  }

  /* Enemy AI: close in on the nearest player unit, attack when adjacent,
   * cast Fire when MP allows and a target sits in range, else wait. */
  async function runEnemyTurn(b, unit) {
    await sleepScaled(b, 500);
    var players = aliveUnits(b, 'player');
    if (!players.length) { return finishBattle(b, 'lost'); }
    var nearest = players[0];
    var best = manhattan(unit.x, unit.y, nearest.x, nearest.y);
    players.forEach(function (p) {
      var d = manhattan(unit.x, unit.y, p.x, p.y);
      if (d < best) { best = d; nearest = p; }
    });
    /* V219 ALDOUS CURE: runEnemyTurn never read the Cure spell
     * Aldous carries, so it was dead code in 6 played attempts.
     * One priority Cure per battle per caster, Trial 2 only so
     * Trial 1 stays byte-for-byte the verified fight: range 3,
     * power 16 (player Cure numbers), ally at half HP or below
     * with 10+ missing, lowest HP fraction first. Ward guard is
     * load bearing: no self-heal from round 4 on, or Cure would
     * undo the scripted ward break that sets Aldous to 1 HP. */
    var cureTarget = null;
    if (b.cfg && b.cfg.trialNumber === 2 && !unit._cureCast &&
        unit.mp >= COST_BASIC && unit.spells.indexOf('Cure') >= 0) {
      aliveUnits(b, 'enemy').forEach(function (ally) {
        if (manhattan(unit.x, unit.y, ally.x, ally.y) > 3) { return; }
        if (ally.hp > ally.maxHp / 2 || ally.maxHp - ally.hp < 10) { return; }
        if (ally === unit && b.round >= 4) { return; }
        if (!cureTarget || ally.hp / ally.maxHp < cureTarget.hp / cureTarget.maxHp) { cureTarget = ally; }
      });
    }
    if (cureTarget) {
      unit._cureCast = true;
      unit.mp -= COST_BASIC;
      faceToward(unit, cureTarget.x, cureTarget.y);
      unit.pose = POSE.CAST;
      await sleepScaled(b, 300);
      log(b, unit.name + ' casts Cure.');
      healUnit(b, unit, cureTarget, 16, 'fx_cure');
      unit.pose = POSE.IDLE;
      await sleepScaled(b, 600);
    } else if (unit.mp >= COST_BASIC && best <= 3 && best > 1 && unit.spells.indexOf('Fire') >= 0) {
      unit.mp -= COST_BASIC;
      unit.pose = POSE.CAST;
      await sleepScaled(b, 300);
      dealDamage(b, unit, nearest, 12, 'fx_fire', unit.name + ' casts Fire');
      unit.pose = POSE.IDLE;
      await sleepScaled(b, 600);
    } else if (best <= 1) {
      await slideAttack(b, unit, nearest, unit.atk + 4, 'fx_slash', unit.name + ' attacks');
      await sleepScaled(b, 500);
    } else {
      var tiles = moveRange(b, unit);
      var step = null;
      var stepD = best;
      tiles.forEach(function (t) {
        var d = manhattan(t.x, t.y, nearest.x, nearest.y) - heightAt(b,t.x,t.y)*0.2;
        if (d < stepD) { stepD = d; step = t; }
      });
      if (step) {
        unit.pose = POSE.WALK;
        var epath = findPath(b, unit, step.x, step.y);
        for (var epi=0; epi<epath.length; epi++) {
          faceToward(unit, epath[epi].x, epath[epi].y);
          unit.x = epath[epi].x; unit.y = epath[epi].y;
          var p = tileToScreen(unit.x, unit.y);
          await slideUnitTo(b, unit, p.x, p.y, 170, 'inOutCubic');
        }
        unit.pose = POSE.IDLE;
        if (manhattan(unit.x, unit.y, nearest.x, nearest.y) <= 1) {
          await slideAttack(b, unit, nearest, unit.atk + 4, 'fx_slash', unit.name + ' attacks');
          await sleepScaled(b, 500);
        }
      } else {
        log(b, unit.name + ' waits.');
        await sleepScaled(b, 300);
      }
    }
    if (checkEnd(b)) { return finishBattle(b, checkEnd(b)); }
    b.phase = 'anim';
    autoFaceEnemy(b, unit);
    nextTurn(b);
  }

  /* V35 FIX B6: the enemy picks its own resting direction. The old
   * tail opened the player-picked "Face which way?" menu for the
   * enemy unit, so the game stopped after every enemy turn and
   * waited for the player to aim the foe. An enemy now faces its
   * nearest living player unit, the same faceToward the AI already
   * uses while moving and attacking, so it ends its turn looking at
   * the party and play continues with no prompt. The facing menu is
   * player-only now: endActiveTurn still opens it for the player's
   * own units, including after Wait. */
  function autoFaceEnemy(b, unit) {
    var players = aliveUnits(b, 'player');
    if (!players.length) { return; }
    var nearest = players[0];
    var best = manhattan(unit.x, unit.y, nearest.x, nearest.y);
    players.forEach(function (p) {
      var d = manhattan(unit.x, unit.y, p.x, p.y);
      if (d < best) { best = d; nearest = p; }
    });
    faceToward(unit, nearest.x, nearest.y);
    log(b, unit.name + ' faces ' + nearest.name + '.');
  }

  /* ------------------------------------------------------------------ */
  /* Rendering: top screen                                               */
  /* ------------------------------------------------------------------ */

  function drawText(ctx, text, x, y, color, bold, size) {
    ctx.save();
    ctx.font = (bold ? 'bold ' : '') + (size || 8) + 'px monospace';
    /* V12: the engine leaves textBaseline 'top' on the shared bottom
     * canvas, which pushed every menu title and item down so the gold
     * divider cut through the title. Every drawText caller passes a
     * baseline y, so the baseline is pinned here. */
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = color || '#ffffff';
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  /* V43: HP bar color now blends between the bands instead of
   * snapping: green to yellow across the top half, yellow to red
   * across the low band, red deepening toward empty. The anchors
   * are the old band colors, so a full bar and an empty bar look
   * exactly as before. */
  function hpColor(hp, max) {
    var r = clamp(hp / max, 0, 1);
    if (r > 0.5) { return mixHex('#e8c83a', '#3ac84a', (r - 0.5) / 0.5); }
    if (r > 0.2) { return mixHex('#e84a3a', '#e8c83a', (r - 0.2) / 0.3); }
    return mixHex('#a82820', '#e84a3a', r / 0.2);
  }

  /* V43: the ghost segment draws the pale trailing bar behind the
   * live bar when a ghost value is passed, so a hit leaves a
   * fading white wake that catches up to the real bar. */
  function drawHpBar(ctx, x, y, w, hp, max, ghost) {
    ctx.fillStyle = '#202028';
    ctx.fillRect(x, y, w, 5);
    if (ghost !== undefined && ghost !== null && ghost > hp) {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(x, y, Math.max(0, Math.round(w * ghost / max)), 5);
    }
    ctx.fillStyle = hpColor(hp, max);
    ctx.fillRect(x, y, Math.max(0, Math.round(w * hp / max)), 5);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w, 5);
  }

  /* Fast Forward: displayed HP drains toward real HP in the render
   * loop, at a rate scaled by the battle speed. Text still shows the
   * real HP number; only the bar drains. */
  function dispHp(u) { return (u && u.dispHp !== undefined) ? u.dispHp : (u ? u.hp : 0); }
  /* V43: the ghost bar value, trailing the displayed HP. */
  function dispHpGhost(u) { return (u && u.dispHpGhost !== undefined) ? u.dispHpGhost : dispHp(u); }

  /* Fast Forward speed button, top right of the top screen, in the
   * gap between the icon strip (y 0-16) and the turn rows (first
   * highlight starts y 29). 44x11, always shows the current speed.
   * Text is drawn with an explicit middle baseline: the top canvas
   * is shared with the engine, which leaves textBaseline 'top' set
   * after story scenes, and the old bare fillText at y+11 then drew
   * the label from y 11 down, half below the box. V43: the button
   * dips on a press and carries a pulsing dot while the speed is
   * above 1x, so it reads as a button instead of a label. */
  function drawSpeedButton(b, ctx, now) {
    var r = SPEED_BUTTON;
    var pressAge = (b && b.speedTapT !== undefined) ? (now - b.speedTapT) : 9999;
    var pressScale = 1;
    if (pressAge >= 0 && pressAge < 120) { pressScale = 1 - 0.12 * Math.sin(pressAge / 120 * Math.PI); }
    var cx = r.x + r.w / 2;
    var cy = r.y + r.h / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pressScale, pressScale);
    ctx.translate(-cx, -cy);
    ctx.fillStyle = '#101826';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = '#3a5a8a';
    ctx.fillRect(r.x, r.y, r.w, 2);
    ctx.strokeStyle = '#ffe98a';
    ctx.lineWidth = 1;
    ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    ctx.save();
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe98a';
    ctx.fillText(speedLabel(b), r.x + r.w / 2, r.y + r.h / 2 + 1);
    ctx.restore();
    ctx.restore();
    if (b && speedOf(b) !== 1) {
      ctx.save();
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(now / 240);
      ctx.fillStyle = '#ffe98a';
      ctx.beginPath(); ctx.arc(r.x + r.w - 5, r.y + r.h / 2, 2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawTopScreen(b, now) {
    var ctx = b.topCtx;
    ctx.fillStyle = '#1a2438';
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
    /* V148: the ov3 turnbar art (512x32, unrelated vehicle icons)
     * squashed to 256x16 was unreadable and carried no turn info.
     * Plain bar instead, with identity-colored turn dots drawn
     * below once the displayed order is known. */
    ctx.fillStyle = '#28344f';
    ctx.fillRect(0, 0, SCREEN_W, 16);
    ctx.fillStyle = '#e8c838';
    ctx.fillRect(0, 15, SCREEN_W, 1);
    /* Turn list header sits BELOW the 0-16 icon strip, never on it:
     * the strip art is a row of portraits that covered the text.
     * Rows start at y 38 so the header has clear space above them.
     * The speed button sits in the y 17-28 gap between the strip
     * and the first row highlight, clear of both. */
    drawText(ctx, 'UNIT TURN LIST', 6, 27, '#ffe98a', true, 10);
    /* V185 PHASE WORD: DAY/DUSK/NIGHT/DAWN painted, not just
     * tint. Same formula as overworld realmPhase, read from
     * exported state, guarded for standalone grid. */
    try {
      var rd185 = (root.FED13 && root.FED13.overworld && root.FED13.overworld.state)
        ? (root.FED13.overworld.state.realmDay || 1) : 1;
      var ph185 = ['DAY', 'DUSK', 'NIGHT', 'DAWN'][(((rd185 - 1) % 4) + 4) % 4];
      drawText(ctx, ph185, 104, 27, { DAY: '#ffe98a', DAWN: '#ffb37a', DUSK: '#ff9a5a', NIGHT: '#9ab8ff' }[ph185], true, 10); /* V186 phase color, was dim blue-grey */
    } catch (e185) {}
    drawText(ctx, 'Round ' + b.round, 150, 27, '#ffffff', false, 9);
    drawSpeedButton(b, ctx, now);

    /* V38 L9: the list reads in ACTION order, not speed order.
     * buildOrder sorts by speed, so Maren (speed 10) sat first
     * while the round actually opened with the player's unit: the
     * enemy opening turn auto-runs, and by the time a human looks
     * the active unit is the player one. The displayed list is
     * rotated to start at the active unit, so the first row is
     * always the unit acting now, the rows after it are the units
     * still to act, and the units that already acted this round
     * ride at the bottom marked 'x '. '>' acts now, 'x' acted,
     * blank still to act. Before the first turn there is no active
     * unit and the list stays in speed order. */
    /* V75C F6: deploy used aliveUnits, which drops every unit
     * still offField, so the list sat empty until the battle
     * started. During deploy the list previews the full turn
     * order, the same as the start overlay already does. */
    var rawList = b.order.length ? b.order : ((b.phase === 'start' || b.phase === 'deploy' || b.phase === 'dialogue') ? overlayOrderUnits(b) : aliveUnits(b));
    var list = rawList;
    var actedIds = {};
    if (b.active && b.order.length && b.orderIndex > 0) {
      var activeIdx = -1;
      for (var oi = 0; oi < b.order.length; oi++) {
        if (b.order[oi].id === b.active.id) { activeIdx = oi; break; }
      }
      if (activeIdx > 0) {
        for (var ai = 0; ai < activeIdx; ai++) { actedIds[b.order[ai].id] = true; }
        list = b.order.slice(activeIdx).concat(b.order.slice(0, activeIdx));
      }
    }
    /* V148: turn dots on the plain top bar, one per unit in the
     * displayed order, colored by identity. The active unit gets
     * a white ring; units that already acted sit dimmed. */
    for (var di2 = 0; di2 < list.length && di2 < 16; di2++) {
      var du = list[di2];
      var dx = 12 + di2 * 15;
      ctx.save();
      if (actedIds[du.id] || !du.alive) { ctx.globalAlpha = 0.35; }
      ctx.fillStyle = identityUnitColor(du);
      ctx.beginPath(); ctx.arc(dx, 8, 4, 0, Math.PI * 2); ctx.fill();
      if (b.active && du.id === b.active.id) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(dx, 8, 6, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
    /* V35 FIX B2: the turn list is bigger and clearer. Rows are
     * 10px at a 17px pitch, five rows shown, with a "+N more" line
     * when the order runs longer. The HP bar is 40px wide, the
     * active row is a gold-bordered blue button, and a status
     * rides right after the name instead of in a cramped column. */
    var y = 38;
    for (var i = 0; i < list.length && i < 5; i++) {
      var u = list[i];
      var isActive = b.active && u.id === b.active.id;
      var acted = !!actedIds[u.id];
      var mark = isActive ? '> ' : (acted ? 'x ' : '  ');
      /* V43: the active row slides in from the left over 200 ms
       * when the turn changes, and its highlight breathes, so the
       * turn order reads as movement, not a repaint. */
      var slideX = 0;
      if (isActive) {
        var slideP = clamp((now - (b.activeSince || now)) / 200, 0, 1);
        slideX = -5 * (1 - easeOutCubic(slideP));
      }
      if (isActive) {
        ctx.save();
        ctx.globalAlpha = 0.85 + 0.15 * Math.sin(now / 300);
        ctx.fillStyle = '#3a5a8a';
        ctx.fillRect(2 + slideX, y - 10, SCREEN_W - 4, 16);
        ctx.restore();
        ctx.strokeStyle = '#ffe98a';
        ctx.lineWidth = 1;
        ctx.strokeRect(2.5 + slideX, y - 9.5, SCREEN_W - 5, 15);
      }
      /* V186: long names shorten in the turn list too
       * (Maren Saltwright of the Long Shore truncated). */
      var turnName186 = String(u.name || '');
      ctx.font = (isActive ? 'bold ' : '') + '10px monospace';
      if (ctx.measureText(mark + turnName186).width > 126) {
        var tw186 = turnName186.split(' ');
        if (tw186.length > 1) {
          var tc186 = [tw186[0] + ' ' + tw186[1],
            tw186[0].charAt(0) + '. ' + tw186[1], tw186[1]];
          for (var ti186 = 0; ti186 < tc186.length; ti186++) {
            if (ctx.measureText(mark + tc186[ti186]).width <= 126) {
              turnName186 = tc186[ti186]; break;
            }
          }
        }
      }
      var label = mark + turnName186 + '  ' + u.kind;
      /* GRID-FIX: a long name plus kind runs into the HP label at
       * x142 ("Saltwake Cutthroat MankindHP 30/30" had a 2px gap).
       * Shorten the kind to a 4-letter abbreviation with a dot
       * ("Wild.") until the whole label measures 126px or less, so
       * at least 6px of clear space stays before the HP label. The
       * unit name itself is never cut. */
      ctx.font = (isActive ? 'bold ' : '') + '10px monospace';
      if (ctx.measureText(label).width > 126) {
        var labelKind = String(u.kind || '').slice(0, 4);
        label = mark + turnName186 + '  ' + labelKind + '.';
        while (labelKind.length > 1 && ctx.measureText(label).width > 126) {
          labelKind = labelKind.slice(0, -1);
          label = mark + turnName186 + '  ' + labelKind + '.';
        }
        if (ctx.measureText(label).width > 126) {
          /* The name alone is too long for name plus kind at 10px:
           * drop the kind. It still shows in the status box for
           * the active unit. */
          label = mark + turnName186;
        }
        if (ctx.measureText(label).width > 126) {
          /* Last resort, a very long name: trim it with "...".
           * The full name still shows in the status box. */
          var labelName = turnName186;
          while (labelName.length > 1 && ctx.measureText(mark + labelName + '...').width > 126) {
            labelName = labelName.slice(0, -1);
          }
          label = mark + labelName + '...';
        }
      }
      /* V148 F1: turn rows carry identity colors (gold Mankind,
       * blue Bondkin, green Wildlife, red Thirteen, white Hidden)
       * instead of plain white for every unit. */
      drawText(ctx, label, 6 + slideX, y, u.alive ? identityUnitColor(u) : '#888888', isActive, 10);
      if (u.status) {
        var labelW = ctx.measureText(label).width;
        if (6 + labelW + 4 + ctx.measureText(u.status.toUpperCase()).width < 140) {
          drawText(ctx, u.status.toUpperCase(), 6 + slideX + labelW + 4, y, '#e8a8ff', true, 8);
        }
      }
      /* HP label and HP bar share the row but never the same x range:
       * the label reads in full at x 142, the bar sits to its right
       * at x 200, so the bar can no longer cover the "HP" text. */
      drawText(ctx, 'HP ' + Math.max(0, u.hp) + '/' + u.maxHp, 142 + slideX, y, '#ffffff', false, 9);
      drawHpBar(ctx, 200 + slideX, y - 5, 40, Math.max(0, Math.round(dispHp(u))), u.maxHp, Math.max(0, Math.round(dispHpGhost(u))));
      y += 17;
    }
    if (list.length > 5) {
      drawText(ctx, '+' + (list.length - 5) + ' more in turn order', 6, 121, '#a8c8e8', false, 8);
    }

    /* Active unit status box with portrait. */
    var a = b.active;
    ctx.fillStyle = '#101826';
    ctx.fillRect(2, 122, SCREEN_W - 4, 68);
    ctx.strokeStyle = '#5a7ab8';
    ctx.lineWidth = 1;
    ctx.strokeRect(2.5, 122.5, SCREEN_W - 5, 68);
    if (a) {
      /* Portrait: sprite frame drawn large. v13: no blob fallback;
       * every unit has a real sheet. */
      ctx.save();
      ctx.beginPath(); ctx.rect(8, 128, 56, 56); ctx.clip();
      ctx.fillStyle = '#28344f'; ctx.fillRect(8, 128, 56, 56);
      if (a.sheetImg && !a.sheetImg._fed13Missing && a.sheetImg.complete && a.sheetImg.naturalWidth > 0) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(a.sheetImg, 0, 0, FRAME_W, FRAME_H, 8, 128, 56, 56);
      } else {
        /* V20 U6: a unit with no sheet (a staged unit, or a sheet
         * that failed to load) left this box as an empty dark
         * square. Draw its field token in the box instead, so the
         * panel always shows the unit. The box itself stays: it
         * frames the portrait either way. */
        drawUnitToken(ctx, a, 36, 156, 0);
      }
      ctx.restore();
      /* V184 detail clamp: long names shrink then truncate
       * inside the panel (x 72 to 250), never run off the
       * box or into the H tag. Full name stays in the turn
       * list clamp and the field plate clamp. */
      var detName = a.name + (a.level ? '  Lv ' + a.level : '');
      var detSize = 11;
      ctx.font = 'bold ' + detSize + 'px monospace';
      while (detSize > 8 && ctx.measureText(detName).width > 176) {
        detSize--;
        ctx.font = 'bold ' + detSize + 'px monospace';
      }
      var detCut = false;
      while (detName.length > 1 && ctx.measureText(detName + '...').width > 176) {
        detName = detName.slice(0, -1); detCut = true;
      }
      if (detCut) { detName = detName + '...'; }
      drawText(ctx, detName, 72, 140, '#ffffff', true, detSize);
      var detKind = a.kind + (a.job ? ' - ' + a.job : '');
      ctx.font = '9px monospace';
      var kindCut = false;
      while (detKind.length > 1 && ctx.measureText(detKind + '...').width > 128) {
        detKind = detKind.slice(0, -1); kindCut = true;
      }
      if (kindCut) { detKind = detKind + '...'; }
      drawText(ctx, detKind, 72, 152, '#a8c8e8', false, 9);
      drawText(ctx, 'HP ' + Math.max(0, a.hp) + '/' + a.maxHp, 72, 164, '#ffffff', false, 9);
      drawHpBar(ctx, 120, 158, 100, Math.max(0, Math.round(dispHp(a))), a.maxHp, Math.max(0, Math.round(dispHpGhost(a))));
      drawText(ctx, 'MP ' + a.mp + '/' + a.mpMax, 72, 176, '#8ac8ff', false, 9);
      drawText(ctx, 'SPD ' + a.speed + '  ATK ' + a.atk + '  PP ' + a.pathPoints, 120, 176, '#ffffff', false, 9);
      drawText(ctx, 'MOV ' + a.move + ' JMP ' + (a.jump||2) + ' WT ' + Math.max(1, 20 - a.speed) + ' JP ' + (a.pathPoints*10) + ' Exp ' + ((a.level||1)*10), 72, 186, '#ffe98a', false, 8);
      /* V183: map name already plates the field screen; here it
       * overprinted kind/job on the same baseline. Keep only the
       * tactical H + terrain, right side clear of kind/job. */
      var hTag = 'H' + heightAt(b, a.x, a.y) + ' ' + ((b.terrain[a.y] || [])[a.x] || '');
      ctx.font = 'bold 7px monospace';
      drawText(ctx, hTag, Math.max(206, 250 - ctx.measureText(hTag).width), 152, b.lawless ? '#ff6a5a' : '#a8c8e8', true, 7);
      if (a.status) { drawText(ctx, 'Status: ' + a.status, 72, 186, '#e8a8ff', true, 9); }
    } else {
      /* V11: during the start overlay the top screen echoes the big
       * prompt inside the empty status box, clear of the turn list.
       * v13: the three lines sit 8px higher than before, so the
       * last line reads whole with clear space below it inside the
       * box instead of crowding the box bottom edge. */
      if (b.phase === 'start') {
        /* V147 D4: the start instruction lives once, in the overlay
         * panel on the field screen. This box carries the matchup
         * instead of echoing the same instruction a second time. */
        var stP = 0;
        var stF = 0;
        for (var si = 0; si < b.units.length; si++) {
          if (!b.units[si].alive) { continue; }
          if (b.units[si].side === 'player') { stP++; }
          else { stF++; }
        }
        drawCentered(ctx, 'FIRST GRID BATTLE', 128, 134, '#ffe98a', true, 11);
        drawCentered(ctx, stP + ' of yours against ' + stF + (stF === 1 ? ' foe' : ' foes'), 128, 150, '#ffffff', false, 8);
        drawCentered(ctx, 'Saltquay Harbor', 128, 162, '#a8c8e8', false, 8);
      } else if (b.phase === 'deploy') {
        /* V75C F6: with no active unit yet the status box said
         * nothing useful. During deploy it carries the deploy
         * summary: how many units each side fields. */
        var depP = 0;
        var depF = 0;
        for (var di = 0; di < b.units.length; di++) {
          if (!b.units[di].alive) { continue; }
          if (b.units[di].side === 'player') { depP++; }
          else { depF++; }
        }
        drawCentered(ctx, 'DEPLOY YOUR UNITS', 128, 134, '#ffe98a', true, 11);
        drawCentered(ctx, depP + ' of yours against ' + depF + (depF === 1 ? ' foe' : ' foes'), 128, 150, '#ffffff', false, 8);
        drawCentered(ctx, 'Tap a unit, then a glowing lime tile.', 128, 162, '#ffffff', false, 8);
        drawCentered(ctx, 'Press Start when ready.', 128, 174, '#a8c8e8', false, 8);
      } else {
        drawText(ctx, 'No active unit.', 8, 140, '#a8a8c8', false, 8);
      }
    }

    /* Dialogue on the top screen, portrait plus text. */
    if (b.dialogue) { drawDialogue(b, ctx, now); }
  }

  /* V16 IDENTITY COLORS: grid dialogue speaker names carry the same
   * code as the engine tags (gold Mankind, blue Bondkin, green
   * Wildlife, red Thirteen, white angel and 7 Hidden). Only the name
   * text changes; rings stay side-coded and the data colors at
   * grid.js:110-140 are untouched. */
  var IDENTITY_GRID_BONDKIN = ['aelindra', 'pip', 'halden', 'marnie', 'cinder',
    'elf', 'harefolk', 'drakescale', 'puffkin', 'elderkin']; /* V149: the five Bondkin bloodline names read blue too, not Mankind gold. */
  var IDENTITY_GRID_WILDLIFE = ['whelp', 'puk', 'mandragora', 'ghoul', 'slime', 'goblin', 'wisp'];
  function identitySpeakerColor(name) {
    var n = String(name || '').toLowerCase();
    if (n.indexOf('maren') !== -1 || n.indexOf('aldous') !== -1) { return '#ff6a5a'; } /* V218: Aldous is Thirteen too */
    if (n.indexOf('angel') !== -1 || n.indexOf('hidden') !== -1) { return '#ffffff'; }
    for (var bi = 0; bi < IDENTITY_GRID_BONDKIN.length; bi++) {
      if (n.indexOf(IDENTITY_GRID_BONDKIN[bi]) !== -1) { return '#8ab4f8'; }
    }
    for (var wi = 0; wi < IDENTITY_GRID_WILDLIFE.length; wi++) {
      if (n.indexOf(IDENTITY_GRID_WILDLIFE[wi]) !== -1) { return '#9ad86a'; }
    }
    return '#ffe98a';
  }

  /* V131 FIX 3: category identity color for a grid unit, kind-first.
   * Same code as identitySpeakerColor above (Bondkin blue, Wildlife
   * green, Mankind gold, Thirteen red, angel/Hidden white), but read
   * off the unit's kind instead of matching its name, so a
   * caller-supplied unit with an unfamiliar name still reads right.
   * Name overrides stay: Maren reads Thirteen red whatever her kind
   * says, and angel/Hidden names read white. Used by the name labels
   * and the fallback token bodies; side rings stay side-coded. */
  function identityUnitColor(unit) {
    var name = String((unit && unit.name) || '').toLowerCase();
    if (name.indexOf('maren') !== -1 || name.indexOf('aldous') !== -1) { return '#ff6a5a'; } /* V218 */
    if (name.indexOf('bronzeguard') !== -1) { return '#d9a441'; } /* V218: bronze, not Mankind cream */
    if (name.indexOf('angel') !== -1 || name.indexOf('hidden') !== -1) { return '#ffffff'; }
    var kind = String((unit && unit.kind) || '').toLowerCase();
    if (kind === 'bondkin') { return '#8ab4f8'; }
    if (kind === 'wildlife') { return '#9ad86a'; }
    if (kind === 'thirteen') { return '#ff6a5a'; }
    if (kind === 'hidden') { return '#ffffff'; }
    return '#ffe98a';
  }

  function drawDialogue(b, ctx, now) {
    var d = b.dialogue;
    var line = d.lines[d.i];
    /* ov3 dark dialogue box art, opaque, scaled to 0,96,256,96.
     * Speaker, text and prompt are drawn on top, unchanged. */
    var dialogBox = loadImage('ov3_dialog_box_dark.png');
    if (imageReady(dialogBox)) {
      ctx.drawImage(dialogBox, 0, 96, SCREEN_W, 96);
    } else {
      ctx.fillStyle = 'rgba(8,10,18,0.92)';
      ctx.fillRect(0, 96, SCREEN_W, 96);
    }
    ctx.strokeStyle = '#ffe98a';
    ctx.lineWidth = 1;
    ctx.strokeRect(1.5, 97.5, SCREEN_W - 3, 93);
    var speaker = line.speaker || '';
    /* V94 M10: the speaker name rode the box top edge at y110, so
     * the box art's top trim sliced the glyph tops ("Maren
     * Saltwright" read cut off on Trial Battle 1). The nameplate
     * sits fully inside the box now (baseline y120, clear of the
     * trim) and the body text drops with it to y132, still clear
     * of the continue hint at the bottom. */
    drawText(ctx, speaker, 14, 120, identitySpeakerColor(speaker), true, 9); /* V188: x 8 to 14, first glyph clears dialogue box trim */
    wrapText(ctx, line.text, 14, 132, SCREEN_W - 28, 11, '#ffffff'); /* V188 same inset, wrap width follows */
    /* V94 M10: the continue hint was dim blue breathing down to
     * 35 percent alpha. It is full cream text now, steady, with
     * only the 1px bob left for life. */
    drawText(ctx, 'B: next', 204, 186 + Math.round(Math.sin(now / 400 * Math.PI)), '#ffe9a8', false, 8);
  }

  function wrapText(ctx, text, x, y, maxW, lineH, color) {
    ctx.save();
    ctx.font = '8px monospace';
    ctx.fillStyle = color;
    var words = String(text).split(' ');
    var line = '';
    var cy = y;
    words.forEach(function (w) {
      var test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, cy);
        line = w;
        cy += lineH;
      } else { line = test; }
    });
    if (line) { ctx.fillText(line, x, cy); }
    ctx.restore();
  }

  /* ------------------------------------------------------------------ */
  /* Rendering: bottom screen                                            */
  /* ------------------------------------------------------------------ */

  /* ------------------------------------------------------------------ */
  /* V9 GRID MAP REDESIGN. The old map was a translucent checkerboard */
  /* wash over the background image: flat, no terrain variety, no     */
  /* border. The field is now real per-tile terrain, drawn opaque     */
  /* over the background image (whose bushes and trees still frame    */
  /* the edges), with a shaded bevel on every tile and a bordered     */
  /* field outline. Terrain is visual only: move and attack ranges    */
  /* ignore it, so coordinates and ranges work exactly as before.     */
  /* Layout is deterministic (hash of x and y), so the same map       */
  /* always looks the same. Grass map: grass, dirt path, stones,      */
  /* flowers. Harbor map: water along the top edge, wooden planks     */
  /* where the party deploys, stone quay, cobbles. Forest map: moss,  */
  /* dirt path, mushrooms, stones.                                     */
  /* ------------------------------------------------------------------ */

  function mapThemeOf(b) {
    var img = (b && b.mapImage) || '';
    if (img.indexOf('harbor') >= 0) { return 'harbor'; }
    if (img.indexOf('forest') >= 0) { return 'forest'; }
    return 'grass';
  }

  function terrainHash(x, y) {
    return ((x * 31 + y * 17 + 11) % 100 + 100) % 100;
  }

  var TERRAIN_PATH_GRASS = { '2,0': true, '2,1': true, '2,2': true, '3,2': true, '3,3': true, '3,4': true, '4,4': true, '4,5': true };
  var TERRAIN_PATH_FOREST = { '1,0': true, '1,1': true, '2,1': true, '2,2': true, '3,3': true, '4,3': true, '4,4': true, '5,5': true };
  /* V12: a second dirt clearing so dirt is not only the one diagonal
   * path: bare earth at the top right corner and the bottom left. */
  var TERRAIN_CLEARING_GRASS = { '4,0': true, '5,0': true, '0,5': true, '1,5': true };

  function buildTerrain(theme) {
    var t = [];
    for (var y = 0; y < GRID_N; y++) {
      var row = [];
      for (var x = 0; x < GRID_N; x++) {
        var h = terrainHash(x, y);
        var kind;
        if (theme === 'harbor') {
          if (y === 0) { kind = 'water'; }
          else if (x <= 1) { kind = 'plank'; }
          else if (h % 11 === 0) { kind = 'stone'; }
          else { kind = 'quay'; }
        } else if (theme === 'forest') {
          if (TERRAIN_PATH_FOREST[key(x, y)]) { kind = 'dirt'; }
          else if (h % 13 === 0) { kind = 'mushroom'; }
          else if (h % 11 === 3) { kind = 'stone'; }
          else { kind = 'moss'; }
        } else {
          /* V12: more non-grass tiles, so the field is not a near
           * uniform green: dirt clearing plus path, stone and flower
           * both more common than in v11. */
          if (TERRAIN_PATH_GRASS[key(x, y)] || TERRAIN_CLEARING_GRASS[key(x, y)]) { kind = 'dirt'; }
          else if (h % 11 === 0) { kind = 'stone'; }
          else if (h % 13 === 0) { kind = 'flower'; }
          else { kind = 'grass'; }
        }
        row.push(kind);
      }
      t.push(row);
    }
    return t;
  }

  /* V184 MAP IDENTITY: tile tops come from the map palette in
   * BATTLE_MAPS (top/cliff/accent), not one green for every map.
   * Snow reads white and blue, umbral purple and black, canyon
   * brown and tan, lava dark red, library indigo. Green tops
   * only where the map top is green. Terrain kind still varies
   * the tile inside the palette: path, stone, water, plank. */
  function mapPalette(m) {
    m = m || {};
    var top = m.top || '#4da344';
    var cliff = m.cliff || '#3a4a3a';
    var accent = m.accent || '#e8c838';
    var idf = (m.id || '') + ' ' + (m.feature || '');
    var path = mixHex(top, cliff, 0.42);
    if (/canyon|kopje|goldmane|wheat|ember|foundry|gearford/.test(idf)) { path = mixHex(top, '#7a4a26', 0.35); }
    if (/frostbite|frozen|whitehollow|snow/.test(idf)) { path = mixHex(top, '#9fc8e8', 0.32); }
    if (/umbral|obsidian|gravewick|library|books|mushroom|doors|chess/.test(idf)) { path = mixHex(top, accent, 0.16); }
    var tr = parseInt(top.slice(1, 3), 16), tg = parseInt(top.slice(3, 5), 16), tb = parseInt(top.slice(5, 7), 16);
    return {
      top: top, cliff: cliff, accent: accent, path: path,
      stone: mixHex(top, '#8b8b99', /frostbite|frozen|whitehollow|snow/.test(idf) ? 0.3 : 0.55),
      water: mixHex(top, '#2f6fb8', 0.55),
      plank: mixHex(top, '#9c7740', 0.6),
      quay: mixHex(top, '#7c7c89', 0.45),
      green: tg > tr && tg >= tb,
      snow: /frostbite|frozen|whitehollow|snow/.test(idf),
      dark: /umbral|obsidian|gravewick|library|books|ember-caldera/.test(idf),
      lava: /ember|caldera|quarry/.test(idf),
      canyon: /canyon|kopje|goldmane/.test(idf)
    };
  }

  function terrainBase(kind, x, y, pal, hh) {
    var shade = (x + y) % 2 === 0;
    pal = pal || mapPalette(null);
    var base;
    if (kind === 'water') { base = pal.water; }
    else if (kind === 'plank') { base = pal.plank; }
    else if (kind === 'quay') { base = pal.quay; }
    else if (kind === 'stone') { base = pal.stone; }
    else if (kind === 'dirt') { base = pal.path; }
    else { base = pal.top; }
    /* Checker pair plus a height lift: higher ground reads
     * lighter, so height 0 to 3 separates even before the
     * riser faces and height digits are read. */
    var f = (pal.snow ? (shade ? 1.02 : 0.97) : (shade ? 1.05 : 0.93)) * (1 + (hh || 0) * 0.05);
    return shadeColor(base, f);
  }

  function diamondPath(ctx, x, y) {
    var p = tileToScreen(x, y);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + TILE_W / 2, p.y + TILE_H / 2);
    ctx.lineTo(p.x, p.y + TILE_H);
    ctx.lineTo(p.x - TILE_W / 2, p.y + TILE_H / 2);
    ctx.closePath();
    return p;
  }

  function drawTerrainTile(ctx, x, y, kind, now, pal, hh) {
    pal = pal || mapPalette(null);
    var p = diamondPath(ctx, x, y);
    ctx.fillStyle = terrainBase(kind, x, y, pal, hh);
    ctx.fill();
    var h = terrainHash(x, y);
    ctx.save();
    ctx.clip();
    /* V182: inset panel, soft material clusters, bevel. Clean, not grain. */
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + 2); ctx.lineTo(p.x + 11, p.y + 8); ctx.lineTo(p.x, p.y + 14); ctx.lineTo(p.x - 11, p.y + 8); ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(p.x - 11, p.y + 8); ctx.lineTo(p.x, p.y + 14); ctx.lineTo(p.x + 11, p.y + 8); ctx.lineTo(p.x + 11, p.y + 10); ctx.lineTo(p.x, p.y + 16); ctx.lineTo(p.x - 11, p.y + 10); ctx.closePath();
    ctx.fillStyle = pal.snow ? 'rgba(90,130,170,0.1)' : 'rgba(0,0,0,0.13)'; ctx.fill();
    for (var sp = 0; sp < 4; sp++) {
      var sx = p.x - 8 + ((h * (sp + 3) + sp * 7) % 17);
      var sy = p.y + 5 + ((h + sp * 5) % 7);
      ctx.fillStyle = sp % 2 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.12)';
      ctx.beginPath(); ctx.ellipse(sx, sy, 3, 1, 0, 0, Math.PI * 2); ctx.fill();
    }
    /* Per-kind detail, placed by the tile hash so it never moves. */
    if (pal.lava && h % 2 === 0) {
      ctx.strokeStyle = pal.accent; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(p.x - 7, p.y + 9); ctx.lineTo(p.x - 2, p.y + 7); ctx.lineTo(p.x + 3, p.y + 10); ctx.lineTo(p.x + 8, p.y + 8); ctx.stroke();
    } else if ((kind === 'grass' || kind === 'moss') && h % 3 === 0) {
      /* V181: one clean tuft on a third of tiles, not three strokes
       * on every tile. */
      ctx.strokeStyle = pal.green ? 'rgba(20,80,24,0.5)' : (pal.snow ? 'rgba(120,170,210,0.55)' : 'rgba(0,0,0,0.35)');
      ctx.lineWidth = 1;
      var bx = p.x - 2 + (h % 5);
      var by = p.y + 9;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - 1, by - 3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bx + 3, by); ctx.lineTo(bx + 4, by - 3); ctx.stroke();
    } else if (kind === 'dirt' && h % 2 === 0) {
      ctx.fillStyle = 'rgba(84,54,22,0.35)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 8, 5, 2, 0, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'stone') {
      ctx.strokeStyle = 'rgba(40,40,48,0.7)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p.x - 6, p.y + 6);
      ctx.lineTo(p.x - 1, p.y + 9);
      ctx.lineTo(p.x + 5, p.y + 6);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(p.x - 5, p.y + 4, 4, 2);
    } else if (kind === 'flower') {
      var petal = (h % 2 === 0) ? pal.accent : '#ffffff';
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(p.x - 2, p.y + 11); ctx.lineTo(p.x - 2, p.y + 6); ctx.stroke();
      ctx.fillStyle = petal;
      ctx.fillRect(p.x - 4, p.y + 4, 2, 2);
      ctx.fillRect(p.x - 1, p.y + 3, 2, 2);
      ctx.fillRect(p.x - 4, p.y + 7, 2, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(p.x - 3, p.y + 5, 2, 2);
    } else if (kind === 'mushroom') {
      ctx.fillStyle = '#e8e0c8';
      ctx.fillRect(p.x - 1, p.y + 7, 2, 4);
      ctx.fillStyle = pal.accent;
      ctx.beginPath(); ctx.arc(p.x, p.y + 7, 4, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(p.x - 2, p.y + 4, 1, 1);
      ctx.fillRect(p.x + 1, p.y + 5, 1, 1);
    } else if (kind === 'water') {
      /* V11 water glint: the highlight arcs drift with the battle
       * clock, so the harbor edge shimmers instead of sitting flat. */
      var glint = Math.sin(((now || 0) / 350) + x * 1.3 + y) * 2;
      ctx.strokeStyle = 'rgba(200,230,255,0.65)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(p.x + glint, p.y + 8, 4, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    } else if (kind === 'plank') {
      ctx.strokeStyle = 'rgba(74,52,24,0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(p.x - 11, p.y + 8); ctx.lineTo(p.x + 11, p.y + 8); ctx.stroke();
    } else if (kind === 'quay') {
      ctx.strokeStyle = 'rgba(52,52,62,0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(p.x - 12, p.y + 8); ctx.lineTo(p.x + 12, p.y + 8); ctx.stroke();
    }
    ctx.restore();
    /* V181: one thin dark edge line only. */
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + TILE_W / 2, p.y + TILE_H / 2);
    ctx.lineTo(p.x, p.y + TILE_H);
    ctx.lineTo(p.x - TILE_W / 2, p.y + TILE_H / 2);
    ctx.closePath();
    ctx.stroke();
  }

  /* V184: shadow pass runs before tile tops, stroke pass
   * after. The old single call drew a 30 percent black
   * shadow fill over every tile top, turning snow grey. */
  function drawFieldBorder(ctx, theme, mode) {
    var top = tileToScreen(0, 0);
    var right = tileToScreen(GRID_N - 1, 0);
    var bottom = tileToScreen(GRID_N - 1, GRID_N - 1);
    var left = tileToScreen(0, GRID_N - 1);
    var pts = [
      [top.x, top.y],
      [right.x + TILE_W / 2, right.y + TILE_H / 2],
      [bottom.x, bottom.y + TILE_H],
      [left.x - TILE_W / 2, left.y + TILE_H / 2]
    ];
    function trace() {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (var i = 1; i < pts.length; i++) { ctx.lineTo(pts[i][0], pts[i][1]); }
      ctx.closePath();
    }
    /* Drop shadow under the field, so the field sits on the map. */
    if (mode !== 'stroke') {
      ctx.save();
      ctx.translate(0, 3);
      trace();
      ctx.fillStyle = 'rgba(0,0,0,0.30)';
      ctx.fill();
      ctx.restore();
    }
    if (mode === 'shadow') { return; }
    /* Dark outer border, then a thin gold inner line. */
    var edge = theme === 'harbor' ? '#16242e' : (theme === 'forest' ? '#12240f' : '#1e3a1a');
    trace();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 3;
    ctx.stroke();
    trace();
    ctx.strokeStyle = 'rgba(255,233,138,0.85)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawTile(ctx, x, y, fill, stroke) {
    var p = tileToScreen(x, y);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + TILE_W / 2, p.y + TILE_H / 2);
    ctx.lineTo(p.x, p.y + TILE_H);
    ctx.lineTo(p.x - TILE_W / 2, p.y + TILE_H / 2);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }


  function shadeColor(hex, f) {
    var n = parseInt(String(hex || '#888888').slice(1), 16);
    var r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
    var gg = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
    var bb = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
    return 'rgb(' + r + ',' + gg + ',' + bb + ')';
  }
  /* V184 BACKDROP: one scene per map family from existing map
   * data (id, feature, theme, top, cliff, accent). Snow gets
   * white roofs and ground with pines, canyon gets mesa walls
   * and no houses, umbral and library go dark, lava glows,
   * forest is canopy, harbor is masts and water. Town maps
   * keep the house row, tinted by the map palette. A landmark
   * prop for the map feature sits in the center gap. */
  function drawBattleBackdrop(ctx, b, now) {
    var m = b.battleMap || {};
    var feat = m.feature || '';
    var idf = (m.id || '') + ' ' + feat;
    var pal = mapPalette(m);
    var top = pal.top, cliff = pal.cliff, accent = pal.accent;
    var scene = 'town';
    if (pal.snow) { scene = 'snow'; }
    else if (pal.canyon) { scene = 'canyon'; }
    else if (pal.lava) { scene = 'lava'; }
    else if (/books|library/.test(idf)) { scene = 'library'; } /* V185: stacks, not town */
    else if (pal.dark || b.lawless) { scene = 'dark'; }
    else if (m.theme === 'harbor') { scene = 'harbor'; }
    else if (/tree|mushroom|palm|falls|bamboo|forest/.test(idf) || m.theme === 'forest') { scene = 'forest'; }
    /* Sky bands. */
    var skyA, skyB, skyC;
    if (scene === 'dark' || scene === 'lava' || scene === 'library') {
      skyA = mixHex(cliff, '#07060f', 0.45); skyB = mixHex(top, cliff, 0.55); skyC = mixHex(top, '#000000', 0.25);
    } else if (scene === 'snow') {
      skyA = '#b8d8ee'; skyB = '#d8ecf8'; skyC = '#eef6fa';
    } else if (scene === 'canyon') {
      skyA = '#ecd9b8'; skyB = '#b9d2e4'; skyC = '#7fb2d9'; /* V185: blue top, warm horizon */
    } else {
      skyA = shadeColor(top, 0.55); skyB = shadeColor(top, 0.8); skyC = shadeColor(top, 1.05);
    }
    ctx.fillStyle = skyA; ctx.fillRect(0, 0, SCREEN_W, 192);
    ctx.fillStyle = skyB; ctx.fillRect(0, 0, SCREEN_W, 74);
    ctx.fillStyle = skyC; ctx.fillRect(0, 0, SCREEN_W, 42);
    /* Sun or moon. */
    if (b.lawless || scene === 'dark') {
      ctx.fillStyle = b.lawless ? '#c83a3a' : '#d8d4e8';
      ctx.beginPath(); ctx.arc(224, 30, b.lawless ? 13 : 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = skyB;
      ctx.beginPath(); ctx.arc(219, 26, 9, 0, Math.PI * 2); ctx.fill();
    } else if (scene !== 'lava') {
      ctx.fillStyle = 'rgba(255,246,200,0.92)';
      ctx.beginPath(); ctx.arc(228, 28, 9, 0, Math.PI * 2); ctx.fill();
    }
    if (scene === 'dark' || scene === 'lava') {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (var sti = 0; sti < 26; sti++) {
        ctx.fillRect((sti * 41 + 13) % 256, 6 + (sti * 17) % 44, 1, 1);
      }
    }
    /* Distant ridge. */
    ctx.fillStyle = scene === 'snow' ? '#dceef8' : shadeColor(cliff, scene === 'dark' ? 0.7 : 0.85);
    ctx.beginPath(); ctx.moveTo(0, 72); ctx.lineTo(38, 44); ctx.lineTo(76, 68); ctx.lineTo(118, 40); ctx.lineTo(164, 66); ctx.lineTo(206, 42); ctx.lineTo(256, 70); ctx.lineTo(256, 96); ctx.lineTo(0, 96); ctx.closePath(); ctx.fill();

    function house(r, i, wall, roof, win) {
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(r[0] + 3, r[1] + r[3] - 2, r[2], 5);
      ctx.fillStyle = wall; ctx.fillRect(r[0], r[1], r[2], r[3]);
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(r[0] + r[2] - 7, r[1], 7, r[3]);
      ctx.strokeStyle = 'rgba(40,30,20,0.3)'; ctx.lineWidth = 1;
      for (var yy = r[1] + 9; yy < r[1] + r[3] - 4; yy += 9) { ctx.beginPath(); ctx.moveTo(r[0], yy); ctx.lineTo(r[0] + r[2], yy); ctx.stroke(); }
      ctx.fillStyle = roof;
      ctx.beginPath(); ctx.moveTo(r[0] - 4, r[1] + 2); ctx.lineTo(r[0] + r[2] / 2, r[1] - 13); ctx.lineTo(r[0] + r[2] + 4, r[1] + 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath(); ctx.moveTo(r[0] + r[2] / 2, r[1] - 13); ctx.lineTo(r[0] + r[2] + 4, r[1] + 2); ctx.lineTo(r[0] + r[2] / 2, r[1] + 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3a2a1c'; ctx.fillRect(r[0] + r[2] / 2 - 4, r[1] + r[3] - 15, 8, 15);
      ctx.fillStyle = win;
      ctx.fillRect(r[0] + 5, r[1] + 10, 6, 7); ctx.fillRect(r[0] + r[2] - 13, r[1] + 10, 6, 7);
      if (r[3] > 46) { ctx.fillRect(r[0] + 5, r[1] + 24, 6, 7); }
      ctx.strokeStyle = 'rgba(30,22,16,0.55)';
      ctx.strokeRect(r[0] + 5.5, r[1] + 10.5, 6, 7); ctx.strokeRect(r[0] + r[2] - 12.5, r[1] + 10.5, 6, 7);
    }
    function pine(x, y, sc, body, cap) {
      ctx.fillStyle = '#4a3420'; ctx.fillRect(x - 1, y, 3, 8 * sc);
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.moveTo(x - 9 * sc, y + 2); ctx.lineTo(x, y - 16 * sc); ctx.lineTo(x + 9 * sc, y + 2); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - 7 * sc, y - 6 * sc); ctx.lineTo(x, y - 21 * sc); ctx.lineTo(x + 7 * sc, y - 6 * sc); ctx.closePath(); ctx.fill();
      if (cap) {
        ctx.fillStyle = cap;
        ctx.beginPath(); ctx.moveTo(x - 4 * sc, y - 14 * sc); ctx.lineTo(x, y - 21 * sc); ctx.lineTo(x + 4 * sc, y - 14 * sc); ctx.closePath(); ctx.fill();
      }
    }
    function canopy(x, y, r, body) {
      ctx.fillStyle = '#4a3420'; ctx.fillRect(x - 2, y, 4, 16);
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.arc(x, y - 4, r, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x - r * 0.6, y + 2, r * 0.7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + r * 0.6, y + 2, r * 0.7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.6, r * 0.38, 0, Math.PI * 2); ctx.fill();
    }

    var houses = [[-6, 34, 44, 42], [34, 24, 36, 52], [68, 36, 30, 40], [158, 32, 34, 44], [190, 22, 38, 54], [224, 36, 38, 40]];
    if (scene === 'canyon') {
      /* Mesa walls with strata, no houses. */
      var mesas = [[-8, 30, 64, 62, 0.95], [52, 44, 52, 48, 0.8], [150, 38, 58, 54, 0.88], [202, 26, 62, 66, 1.0]];
      mesas.forEach(function (r) {
        ctx.fillStyle = shadeColor(mixHex(top, cliff, 0.35), r[4]);
        ctx.beginPath();
        ctx.moveTo(r[0] + 8, r[1]); ctx.lineTo(r[0] + r[2] - 8, r[1]); ctx.lineTo(r[0] + r[2], r[1] + r[3]); ctx.lineTo(r[0], r[1] + r[3]); ctx.closePath(); ctx.fill();
        ctx.fillStyle = shadeColor(top, 1.08 * r[4]); ctx.fillRect(r[0] + 8, r[1], r[2] - 16, 4);
        ctx.strokeStyle = 'rgba(60,30,16,0.4)'; ctx.lineWidth = 1;
        for (var sy2 = r[1] + 12; sy2 < r[1] + r[3] - 4; sy2 += 10) {
          ctx.beginPath(); ctx.moveTo(r[0] + 3, sy2); ctx.lineTo(r[0] + r[2] - 3, sy2); ctx.stroke();
        }
        ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(r[0] + r[2] - 12, r[1] + 4, 9, r[3] - 4);
      });
      [[22, 88], [236, 90], [104, 78]].forEach(function (c) {
        ctx.fillStyle = '#3a6a3a';
        ctx.fillRect(c[0] - 2, c[1] - 14, 4, 14);
        ctx.fillRect(c[0] - 7, c[1] - 10, 3, 6); ctx.fillRect(c[0] + 4, c[1] - 12, 3, 7);
      });
    } else if (scene === 'lava') {
      [[-6, 36, 40, 56], [38, 26, 34, 66], [176, 30, 36, 62], [216, 40, 44, 52]].forEach(function (r, i) {
        ctx.fillStyle = shadeColor(cliff, i % 2 ? 1.25 : 1.05);
        ctx.beginPath();
        ctx.moveTo(r[0] + 6, r[1]); ctx.lineTo(r[0] + r[2] - 6, r[1]); ctx.lineTo(r[0] + r[2], r[1] + r[3]); ctx.lineTo(r[0], r[1] + r[3]); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = accent; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(r[0] + 10, r[1] + 12); ctx.lineTo(r[0] + 16, r[1] + 30); ctx.lineTo(r[0] + 12, r[1] + 46); ctx.stroke();
      });
      ctx.fillStyle = accent;
      for (var ei = 0; ei < 14; ei++) { ctx.fillRect((ei * 53 + 9) % 256, 20 + (ei * 29) % 70, 2, 2); }
    } else if (scene === 'library') {
      /* V185 LIBRARY STACKS: shelf towers with book spines and
       * hanging lamps. No roofs, doors or windows. */
      var spine185 = [accent, '#c83a3a', '#3a6fd8', '#3a9a4a', '#7a4a9a', '#d87a3a'];
      houses.forEach(function (r, ti) {
        ctx.fillStyle = '#3a2a1c'; ctx.fillRect(r[0], r[1] - 6, r[2], r[3] + 6);
        ctx.fillStyle = '#241a30'; ctx.fillRect(r[0] + 3, r[1] - 3, r[2] - 6, r[3]);
        for (var sh185 = 0; sh185 < 3; sh185++) {
          var shelfY = r[1] + 2 + sh185 * 16;
          var bx185 = r[0] + 5;
          var bi185 = 0;
          while (bx185 < r[0] + r[2] - 9) {
            var bw185 = 4 + ((ti + sh185 + bi185) % 3);
            var bh185 = 11 - ((ti + bi185) % 3);
            ctx.fillStyle = spine185[(ti + sh185 * 2 + bi185) % spine185.length];
            ctx.fillRect(bx185, shelfY + 12 - bh185, bw185, bh185);
            ctx.fillStyle = 'rgba(255,255,255,0.7)';
            ctx.fillRect(bx185 + 1, shelfY + 14 - bh185, bw185 - 2, 2);
            bx185 += bw185 + 1; bi185++;
          }
          ctx.fillStyle = '#4a3420'; ctx.fillRect(r[0] + 3, shelfY + 12, r[2] - 6, 2);
        }
      });
      [[52, 30], [204, 30]].forEach(function (lamp) {
        ctx.strokeStyle = '#14101f'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(lamp[0], 16); ctx.lineTo(lamp[0], lamp[1] - 4); ctx.stroke();
        ctx.fillStyle = accent;
        ctx.beginPath(); ctx.arc(lamp[0], lamp[1], 3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(232,200,56,0.25)';
        ctx.beginPath(); ctx.arc(lamp[0], lamp[1], 7, 0, Math.PI * 2); ctx.fill();
      });
    } else if (scene === 'dark') {
      houses.forEach(function (r, i) {
        house(r, i, mixHex(top, '#100c1c', 0.55), mixHex(cliff, '#000000', 0.2), i % 2 ? accent : '#5a4a7a');
      });
      [[14, 86], [242, 88]].forEach(function (t) {
        ctx.strokeStyle = '#0c0916'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(t[0], t[1] + 10); ctx.lineTo(t[0], t[1] - 12); ctx.stroke();
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(t[0], t[1] - 6); ctx.lineTo(t[0] - 8, t[1] - 14); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(t[0], t[1] - 9); ctx.lineTo(t[0] + 8, t[1] - 17); ctx.stroke();
      });
    } else if (scene === 'snow') {
      houses.forEach(function (r, i) {
        house(r, i, i % 2 ? '#e8e2d4' : '#dcd2bc', '#f4fafe', '#ffd98a');
      });
      pine(14, 84, 1.1, '#2a5a5e', '#ffffff'); pine(242, 86, 1.1, '#2a5a5e', '#ffffff');
      pine(104, 72, 0.8, '#35686c', '#ffffff'); pine(152, 70, 0.8, '#35686c', '#ffffff');
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (var sni = 0; sni < 30; sni++) { ctx.fillRect((sni * 37 + 5) % 256, 8 + (sni * 23) % 80, 2, 2); }
    } else if (scene === 'forest') {
      var canA = pal.green ? shadeColor(top, 0.55) : mixHex(top, '#2e6a34', 0.5); /* V185 */
      var canB = pal.green ? shadeColor(top, 0.72) : mixHex(top, '#357a3a', 0.5); /* V185 */
      [[8, 62, 20], [44, 52, 24], [82, 64, 18], [174, 58, 22], [212, 50, 25], [246, 64, 19]].forEach(function (t, i) {
        canopy(t[0], t[1], t[2], i % 2 ? canA : canB);
      });
      canopy(14, 86, 13, canB); canopy(242, 88, 13, canA);
      if (/mushroom/.test(idf)) {
        [[30, 92], [226, 94], [118, 84]].forEach(function (mm) {
          ctx.fillStyle = '#e8e0c8'; ctx.fillRect(mm[0] - 2, mm[1] - 6, 4, 7);
          ctx.fillStyle = accent;
          ctx.beginPath(); ctx.arc(mm[0], mm[1] - 6, 8, Math.PI, 0); ctx.fill();
        });
      }
    } else if (scene === 'harbor') {
      houses.forEach(function (r, i) {
        house(r, i, i % 2 ? '#ddd2ba' : '#cfc0a2', mixHex(accent, cliff, 0.35), '#ffe9a0');
      });
      [[52, 66], [204, 62]].forEach(function (ms) {
        ctx.strokeStyle = '#4a3420'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(ms[0], ms[1] + 22); ctx.lineTo(ms[0], ms[1] - 24); ctx.stroke();
        ctx.fillStyle = 'rgba(248,244,230,0.95)';
        ctx.beginPath(); ctx.moveTo(ms[0] + 2, ms[1] - 22); ctx.lineTo(ms[0] + 16, ms[1] + 8); ctx.lineTo(ms[0] + 2, ms[1] + 8); ctx.closePath(); ctx.fill();
        ctx.fillStyle = accent; ctx.fillRect(ms[0] - 8, ms[1] + 20, 20, 5);
      });
      canopy(14, 86, 12, mixHex(top, '#2e6a34', 0.55)); canopy(242, 88, 12, mixHex(top, '#2e6a34', 0.55));
    } else {
      houses.forEach(function (r, i) {
        var wall = mixHex(top, i % 2 ? '#e6d7b8' : '#d9c9a8', 0.72);
        if (/gear|foundry|chess/.test(idf)) { wall = i % 2 ? '#b8bcc8' : '#a8aebc'; }
        house(r, i, wall, accent, '#ffe9a0');
      });
      var shrub = pal.green ? '#2e6a34' : mixHex(top, '#2e6a34', 0.45);
      canopy(14, 86, 13, shrub); canopy(242, 88, 13, shrub);
      canopy(104, 70, 9, shrub); canopy(152, 68, 9, shrub);
    }
    /* Landmark for the map feature, center gap behind board. */
    (function () {
      var lx = 128, ly = 66;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(lx, ly + 4, 20, 4, 0, 0, Math.PI * 2); ctx.fill();
      if (/crystal|portal/.test(feat)) {
        ctx.fillStyle = accent;
        ctx.beginPath(); ctx.moveTo(lx, ly - 34); ctx.lineTo(lx + 9, ly + 2); ctx.lineTo(lx - 9, ly + 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath(); ctx.moveTo(lx, ly - 34); ctx.lineTo(lx + 9, ly + 2); ctx.lineTo(lx, ly + 2); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = accent; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(lx, ly - 14, 16, 20, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (/gear/.test(feat)) {
        ctx.fillStyle = mixHex(top, '#8a8a92', 0.4);
        ctx.beginPath(); ctx.arc(lx, ly - 16, 17, 0, Math.PI * 2); ctx.fill();
        for (var gi = 0; gi < 8; gi++) {
          var ga = gi * Math.PI / 4;
          ctx.fillRect(lx + Math.cos(ga) * 17 - 3, ly - 16 + Math.sin(ga) * 17 - 3, 6, 6);
        }
        ctx.fillStyle = accent;
        ctx.beginPath(); ctx.arc(lx, ly - 16, 7, 0, Math.PI * 2); ctx.fill();
      } else if (/books|library/.test(idf)) {
        var spine = [accent, '#c83a3a', '#3a6fd8', '#3a9a4a', accent];
        for (var bi = 0; bi < 5; bi++) {
          ctx.fillStyle = spine[bi];
          ctx.fillRect(lx - 18 + bi * 8, ly - 30 + (bi % 2) * 4, 7, 32 - (bi % 2) * 4);
          ctx.fillStyle = 'rgba(255,255,255,0.7)';
          ctx.fillRect(lx - 17 + bi * 8, ly - 26 + (bi % 2) * 4, 5, 2);
        }
      } else if (/doors|chess/.test(feat)) {
        /* V191: solid wood landmark door, same fix as tile prop.
         * Near-black fill left a floating accent frame center-top. */
        ctx.fillStyle = '#4a3420';
        ctx.fillRect(lx - 16, ly - 34, 32, 36);
        ctx.fillStyle = '#5c4228';
        ctx.fillRect(lx - 14, ly - 32, 13, 32); ctx.fillRect(lx + 1, ly - 32, 13, 32);
        ctx.fillStyle = '#2a1e12'; ctx.fillRect(lx - 18, ly + 1, 36, 3);
        ctx.strokeStyle = accent; ctx.lineWidth = 2;
        ctx.strokeRect(lx - 12.5, ly - 30.5, 25, 32);
        ctx.beginPath(); ctx.moveTo(lx, ly - 30); ctx.lineTo(lx, ly + 2); ctx.stroke();
        ctx.fillStyle = accent;
        ctx.beginPath(); ctx.arc(lx - 4, ly - 14, 2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(lx + 4, ly - 14, 2, 0, Math.PI * 2); ctx.fill();
      } else if (/tree|palm/.test(feat)) {
        canopy(lx, ly - 8, 17, pal.green ? shadeColor(top, 0.9) : mixHex(top, '#2e6a34', 0.5));
      } else if (/mushroom/.test(feat)) {
        ctx.fillStyle = '#e8e0c8'; ctx.fillRect(lx - 4, ly - 16, 8, 18);
        ctx.fillStyle = accent;
        ctx.beginPath(); ctx.arc(lx, ly - 16, 18, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(lx - 10, ly - 26, 4, 4); ctx.fillRect(lx + 5, ly - 30, 4, 4); ctx.fillRect(lx - 2, ly - 21, 3, 3);
      } else if (/bell|shrine|hall|cottage|mansion|snowhouse|roofs/.test(feat)) {
        house([lx - 17, ly - 26, 34, 28], 0, scene === 'snow' ? '#ece4d2' : mixHex(top, '#e6d7b8', 0.65),
          scene === 'snow' ? '#f4fafe' : accent, '#ffe9a0');
        if (/bell/.test(feat)) {
          ctx.fillStyle = accent;
          ctx.beginPath(); ctx.arc(lx, ly - 34, 6, Math.PI, 0); ctx.fill();
          ctx.fillRect(lx - 6, ly - 34, 12, 3);
        }
      } else if (/canyon|kopje/.test(feat)) {
        ctx.fillStyle = shadeColor(mixHex(top, cliff, 0.3), 0.92);
        ctx.beginPath();
        ctx.moveTo(lx - 22, ly + 2); ctx.lineTo(lx - 14, ly - 30); ctx.lineTo(lx + 14, ly - 30); ctx.lineTo(lx + 22, ly + 2);
        ctx.lineTo(lx + 8, ly + 2); ctx.lineTo(lx + 5, ly - 16); ctx.lineTo(lx - 5, ly - 16); ctx.lineTo(lx - 8, ly + 2);
        ctx.closePath(); ctx.fill();
      } else if (/wheat|salt|pond|falls|bridge|coral|ruin|observatory/.test(feat)) {
        ctx.fillStyle = accent;
        ctx.beginPath(); ctx.ellipse(lx, ly - 4, 20, 8, 0, Math.PI, 0); ctx.fill();
        ctx.fillStyle = mixHex(top, '#ffffff', 0.35);
        ctx.beginPath(); ctx.ellipse(lx, ly - 8, 13, 6, 0, Math.PI, 0); ctx.fill();
      }
      ctx.restore();
    })();
    /* Foreground ground strip. */
    var ground = shadeColor(cliff, 0.62);
    if (scene === 'snow') { ground = '#e4f0f8'; }
    if (scene === 'canyon') { ground = mixHex(top, cliff, 0.45); }
    if (scene === 'dark' || scene === 'library') { ground = mixHex(cliff, '#05040c', 0.5); }
    if (scene === 'lava') { ground = '#241210'; }
    ctx.fillStyle = ground; ctx.fillRect(0, 150, SCREEN_W, 42);
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(0, 150, SCREEN_W, 3);
    if (scene === 'lava') {
      ctx.strokeStyle = accent; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, 168); ctx.lineTo(60, 162); ctx.lineTo(120, 170); ctx.lineTo(190, 163); ctx.lineTo(256, 169); ctx.stroke();
    }
    if (m.theme === 'harbor' || scene === 'harbor') {
      ctx.strokeStyle = 'rgba(180,225,255,0.5)'; ctx.lineWidth = 1;
      for (var wi = 0; wi < 7; wi++) { ctx.beginPath(); ctx.arc(18 + wi * 36, 166 + (wi % 2) * 10, 9, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
    }
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(128, 174, 126, 17, 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawBottomScreen(b, now) {
    syncViewAngle(b); /* V187 */
    var ctx = b.bottomCtx;
    ctx.fillStyle = '#0e1a12';
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

    /* Fast Forward camera pan: a small nudge toward the active unit
     * that always eases back to zero, so the full field stays in view
     * and the camera is back to the full field view before any player
     * choice opens (openMenu resets it). The log strip, menus and
     * banners below are drawn untranslated. V11: screen shake from
     * heavy hits rides on the same translate. */
    var sh = shakeOffset(b);
    ctx.save();
    /* V43: the shake rotates a touch around the field center as
     * well as translating, so a heavy hit rocks the field instead
     * of just sliding it. The camera pan rides the same transform. */
    var camX = (b.cam ? (b.cam.ox || 0) : 0) + sh.x;
    var camY = (b.cam ? (b.cam.oy || 0) : 0) + sh.y;
    /* V182 backdrop unscaled full bleed, then field scaled. */
    drawBattleBackdrop(ctx, b, now);
    ctx.fillStyle = 'rgba(6,10,8,0.34)'; ctx.fillRect(0, 0, SCREEN_W, SCREEN_H); /* V187 quiet backdrop, board first */
    ctx.translate(FIELD_CX + camX, FIELD_CY + camY);
    if (sh.rot) { ctx.rotate(sh.rot); }
    ctx.scale(FIELD_SCALE, FIELD_SCALE);
    ctx.translate(-FIELD_FX, -FIELD_FY);

    /* V182 backdrop drawn above. */
    /* V9 terrain: opaque per-tile terrain over the background image,
     * with a bordered field outline. Deployment tiles get a green
     * tint over the terrain instead of replacing it. */
    /* V179 diorama: thick skirt, cliff faces, depth order. */
    currentHeights = b.heights;
    (function(){
      var bl = flatTileToScreen(0,5), bb = flatTileToScreen(5,5), br = flatTileToScreen(5,0);
      ctx.fillStyle = (b.battleMap && b.battleMap.cliff) || '#3a4a3a';
      ctx.beginPath();
      ctx.moveTo(bl.x-16, bl.y+8); ctx.lineTo(bb.x, bb.y+16); ctx.lineTo(bb.x, bb.y+38);
      ctx.lineTo(bl.x-16, bl.y+30); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.moveTo(bb.x, bb.y+16); ctx.lineTo(br.x+16, br.y+8); ctx.lineTo(br.x+16, br.y+30);
      ctx.lineTo(bb.x, bb.y+38); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      /* V182 strata courses on skirt. */
      ctx.strokeStyle='rgba(0,0,0,0.28)'; ctx.lineWidth=1;
      [10,17,24].forEach(function(o){ctx.beginPath();ctx.moveTo(bl.x-16,bl.y+8+o);ctx.lineTo(bb.x,bb.y+16+o);ctx.lineTo(br.x+16,br.y+8+o);ctx.stroke();});
      ctx.fillStyle='rgba(0,0,0,0.25)'; ctx.beginPath();ctx.moveTo(bl.x-16,bl.y+26);ctx.lineTo(bb.x,bb.y+34);ctx.lineTo(bb.x,bb.y+38);ctx.lineTo(bl.x-16,bl.y+30);ctx.closePath();ctx.fill();
    })();
    /* V184 three passes. Pass 1 tile tops in map palette.
     * Pass 2 inner step riser faces, drawn after every top so
     * no front tile can cover the step: left face dark cliff,
     * right face lighter cliff, one strata line per height
     * level, bright rim on the top edge. Height 0 to 3 reads
     * as stacked ground, so JUMP planning is visible. Pass 3
     * height digits and feature props. */
    drawFieldBorder(ctx, b.mapTheme || 'grass', 'shadow');
    var pal184 = mapPalette(b.battleMap);
    var tileOrder = [];
    for (var tx0 = 0; tx0 < GRID_N; tx0++) {
      for (var ty0 = 0; ty0 < GRID_N; ty0++) { tileOrder.push([tx0, ty0]); }
    }
    tileOrder.sort(function (p, q) { return viewDepth(p[0], p[1]) - viewDepth(q[0], q[1]); }); /* V187 */
    tileOrder.forEach(function (t) {
      var kind = (b.terrain && b.terrain[t[1]] && b.terrain[t[1]][t[0]]) || 'grass';
      drawTerrainTile(ctx, t[0], t[1], kind, now, pal184, heightAt(b, t[0], t[1]));
    });
    tileOrder.forEach(function (t) {
      var x = t[0], y = t[1];
      var hh = heightAt(b, x, y), tp2 = tileToScreen(x, y);
      var vc187 = viewCoords(x, y);
      var nbY187 = inverseViewCoords(vc187.x, vc187.y + 1);
      var nbX187 = inverseViewCoords(vc187.x + 1, vc187.y);
      var faces = [
        { n: (vc187.y + 1 < GRID_N ? heightAt(b, nbY187.x, nbY187.y) : -1), pts: [[tp2.x - 16, tp2.y + 8], [tp2.x, tp2.y + 16]], f: 0.5 },
        { n: (vc187.x + 1 < GRID_N ? heightAt(b, nbX187.x, nbX187.y) : -1), pts: [[tp2.x, tp2.y + 16], [tp2.x + 16, tp2.y + 8]], f: 0.78 }
      ]; /* V187 view-space risers */
      faces.forEach(function (fc) {
        var diff = (fc.n < 0) ? hh + 1 : hh - fc.n;
        if (diff <= 0) return;
        var drop = diff * HEIGHT_STEP;
        ctx.fillStyle = shadeColor(pal184.cliff, fc.f);
        ctx.beginPath();
        ctx.moveTo(fc.pts[0][0], fc.pts[0][1]); ctx.lineTo(fc.pts[1][0], fc.pts[1][1]);
        ctx.lineTo(fc.pts[1][0], fc.pts[1][1] + drop);
        ctx.lineTo(fc.pts[0][0], fc.pts[0][1] + drop);
        ctx.closePath(); ctx.fill();
        /* One strata line per height level crossed. */
        ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1;
        for (var lv = 1; lv < diff; lv++) {
          ctx.beginPath();
          ctx.moveTo(fc.pts[0][0], fc.pts[0][1] + lv * HEIGHT_STEP);
          ctx.lineTo(fc.pts[1][0], fc.pts[1][1] + lv * HEIGHT_STEP);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.moveTo(fc.pts[0][0], fc.pts[0][1] + drop);
        ctx.lineTo(fc.pts[1][0], fc.pts[1][1] + drop);
        ctx.stroke();
        /* Bright rim where top meets riser. */
        ctx.strokeStyle = mixHex(pal184.top, '#ffffff', 0.45);
        ctx.beginPath();
        ctx.moveTo(fc.pts[0][0], fc.pts[0][1]);
        ctx.lineTo(fc.pts[1][0], fc.pts[1][1]);
        ctx.stroke();
      });
      /* Corner post line at the front vertex. */
      var vcF187 = viewCoords(x, y);
      var nbFY187 = inverseViewCoords(vcF187.x, vcF187.y + 1);
      var nbFX187 = inverseViewCoords(vcF187.x + 1, vcF187.y);
      var frontDiff = Math.max(
        (vcF187.y + 1 < GRID_N ? hh - heightAt(b, nbFY187.x, nbFY187.y) : hh + 1),
        (vcF187.x + 1 < GRID_N ? hh - heightAt(b, nbFX187.x, nbFX187.y) : hh + 1)); /* V187 */
      if (frontDiff > 0) {
        ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(tp2.x, tp2.y + 16);
        ctx.lineTo(tp2.x, tp2.y + 16 + frontDiff * HEIGHT_STEP);
        ctx.stroke();
      }
    });
    tileOrder.forEach(function (t) {
      var x = t[0], y = t[1];
      var hh = heightAt(b, x, y), tp2 = tileToScreen(x, y);
      /* V184 height digit on every raised tile, small and in
       * the tile corner, so a diff 2 or 3 wall is known before
       * a move is picked. Decision tiles get the gold ring. */
      if (hh > 0) {
        var decision = (b.cursor && b.cursor.x === x && b.cursor.y === y) ||
          (b.active && b.active.x === x && b.active.y === y) ||
          b.moveTiles.some(function (mt) { return mt.x === x && mt.y === y; }) ||
          b.targetTiles.some(function (tt) { return tt.x === x && tt.y === y; });
        if (decision) { /* V187 digits only where deciding */
        ctx.font = 'bold 6px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = decision ? 'rgba(30,24,6,0.85)' : 'rgba(10,12,20,0.55)';
        ctx.beginPath(); ctx.ellipse(tp2.x + 11, tp2.y + 5, 3.6, 3.1, 0, 0, Math.PI * 2); ctx.fill();
        if (decision) { ctx.strokeStyle = '#ffe98a'; ctx.lineWidth = 1; ctx.stroke(); }
        ctx.fillStyle = decision ? '#ffe98a' : '#ffffff';
        ctx.fillText(String(hh), tp2.x + 11, tp2.y + 5);
        ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
        }
      }
      if (blockedAt(b, x, y)) {
        var feat = (b.battleMap && b.battleMap.feature) || '';
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath(); ctx.ellipse(tp2.x, tp2.y + 13, 10, 3, 0, 0, Math.PI * 2); ctx.fill();
        if (/mushroom/.test(feat)) {
          ctx.fillStyle = '#e8e0c8'; ctx.fillRect(tp2.x - 2, tp2.y - 2, 4, 12);
          ctx.fillStyle = pal184.accent;
          ctx.beginPath(); ctx.arc(tp2.x, tp2.y - 2, 9, Math.PI, 0); ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(tp2.x - 5, tp2.y - 8, 2, 2); ctx.fillRect(tp2.x + 3, tp2.y - 6, 2, 2);
        } else if (/tree|palm/.test(feat)) {
          ctx.fillStyle = '#5a3a22'; ctx.fillRect(tp2.x - 1, tp2.y - 2, 3, 12);
          var can = pal184.green ? '#2e6a34' : mixHex(pal184.top, '#2e6a34', 0.5);
          ctx.fillStyle = can;
          ctx.beginPath(); ctx.arc(tp2.x - 5, tp2.y - 3, 6, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(tp2.x + 5, tp2.y - 3, 6, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = shadeColor(can, 1.25);
          ctx.beginPath(); ctx.arc(tp2.x, tp2.y - 8, 8, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = pal184.accent;
          ctx.fillRect(tp2.x - 4, tp2.y - 9, 2, 2); ctx.fillRect(tp2.x + 3, tp2.y - 6, 2, 2);
          if (pal184.snow) {
            ctx.fillStyle = 'rgba(255,255,255,0.85)';
            ctx.beginPath(); ctx.arc(tp2.x, tp2.y - 11, 5, Math.PI, 0); ctx.fill();
          }
        } else if (/crystal|portal|gear|bell/.test(feat)) {
          ctx.fillStyle = pal184.accent;
          ctx.beginPath();
          ctx.moveTo(tp2.x, tp2.y - 14); ctx.lineTo(tp2.x + 6, tp2.y + 8);
          ctx.lineTo(tp2.x - 6, tp2.y + 8); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.5)';
          ctx.beginPath();
          ctx.moveTo(tp2.x, tp2.y - 14); ctx.lineTo(tp2.x + 6, tp2.y + 8); ctx.lineTo(tp2.x, tp2.y + 8);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(tp2.x, tp2.y - 14); ctx.lineTo(tp2.x + 6, tp2.y + 8); ctx.lineTo(tp2.x - 6, tp2.y + 8);
          ctx.closePath(); ctx.stroke();
        } else if (/canyon|kopje|ruin/.test(feat)) {
          ctx.fillStyle = shadeColor(mixHex(pal184.top, pal184.cliff, 0.35), 0.9);
          ctx.beginPath();
          ctx.moveTo(tp2.x - 10, tp2.y + 10); ctx.lineTo(tp2.x - 6, tp2.y - 10);
          ctx.lineTo(tp2.x + 6, tp2.y - 10); ctx.lineTo(tp2.x + 10, tp2.y + 10);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(60,30,16,0.45)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(tp2.x - 8, tp2.y - 2); ctx.lineTo(tp2.x + 8, tp2.y - 2); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(tp2.x - 9, tp2.y + 4); ctx.lineTo(tp2.x + 9, tp2.y + 4); ctx.stroke();
        } else if (/books/.test(feat)) {
          /* V191: library prop is a grounded book stack, not a
           * hollow door frame floating on the tile. */
          ctx.fillStyle = '#3a2a1c'; ctx.fillRect(tp2.x - 9, tp2.y - 13, 18, 23);
          var sp191 = [pal184.accent, '#c83a3a', '#3a6fd8', '#3a9a4a'];
          for (var sh191 = 0; sh191 < 2; sh191++) {
            var sy191 = tp2.y - 11 + sh191 * 11;
            for (var bk191 = 0; bk191 < 4; bk191++) {
              ctx.fillStyle = sp191[(sh191 + bk191) % sp191.length];
              ctx.fillRect(tp2.x - 7 + bk191 * 4, sy191, 3, 8);
            }
            ctx.fillStyle = '#4a3420'; ctx.fillRect(tp2.x - 8, sy191 + 8, 16, 2);
          }
          ctx.fillStyle = '#2a1e12'; ctx.fillRect(tp2.x - 10, tp2.y + 9, 20, 2);
        } else if (/doors|chess/.test(feat)) {
          /* V191: solid wood door fill + sill. The old near-black
           * fill vanished on dark maps, leaving a floating frame. */
          ctx.fillStyle = '#4a3420';
          ctx.fillRect(tp2.x - 8, tp2.y - 12, 16, 22);
          ctx.fillStyle = '#5c4228';
          ctx.fillRect(tp2.x - 7, tp2.y - 11, 6, 20); ctx.fillRect(tp2.x + 1, tp2.y - 11, 6, 20);
          ctx.strokeStyle = pal184.accent; ctx.lineWidth = 1;
          ctx.strokeRect(tp2.x - 6.5, tp2.y - 10.5, 13, 20);
          ctx.beginPath(); ctx.moveTo(tp2.x, tp2.y - 10); ctx.lineTo(tp2.x, tp2.y + 10); ctx.stroke();
          ctx.fillStyle = pal184.accent;
          ctx.fillRect(tp2.x - 3, tp2.y - 1, 2, 2); ctx.fillRect(tp2.x + 1, tp2.y - 1, 2, 2);
          ctx.fillStyle = '#2a1e12'; ctx.fillRect(tp2.x - 10, tp2.y + 9, 20, 2);
        } else {
          var wall = pal184.snow ? '#ece4d2' : mixHex(pal184.top, '#e8dcc0', 0.6);
          ctx.fillStyle = wall; ctx.fillRect(tp2.x - 9, tp2.y - 5, 18, 15);
          ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(tp2.x + 4, tp2.y - 5, 5, 15);
          ctx.fillStyle = pal184.snow ? '#f4fafe' : pal184.accent;
          ctx.beginPath(); ctx.moveTo(tp2.x - 10, tp2.y - 4); ctx.lineTo(tp2.x, tp2.y - 13);
          ctx.lineTo(tp2.x + 10, tp2.y - 4); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#3a2a1a'; ctx.fillRect(tp2.x - 2, tp2.y + 2, 5, 7);
          ctx.fillStyle = '#ffe98a'; ctx.fillRect(tp2.x - 6, tp2.y - 1, 3, 3); ctx.fillRect(tp2.x + 4, tp2.y - 1, 3, 3);
        }
      }
    });
    drawFieldBorder(ctx, b.mapTheme || 'grass', 'stroke');
    if (b.phase === 'deploy') {
      /* V145 D4: the old rgba(60,200,80,0.26-0.50) wash vanished
       * into the green grass. Deploy tiles keep the green identity
       * but go bright lime at high alpha with a thick white outline
       * and a dark inner diamond, the same outline language as the
       * blue move and red target tiles, so the zone reads at a
       * glance on grass, harbor stone, or forest floor. The V43
       * travelling wave pulse stays, with a wider swing. */
      for (var dx = 0; dx < GRID_N; dx++) {
        for (var dy = 0; dy < GRID_N; dy++) {
          if (dx <= 1) {
            /* V184: the instruction says bright green tile, so
             * the deploy zone is bright lime at high alpha with
             * a white outline, readable on snow, umbral, canyon
             * and green alike. Zone is x <= 1, same as the tap
             * and keyboard deploy rule. */
            /* V185: on green maps lime-on-green was value-only.
             * Yellow-lime near-opaque fill, dark outer diamond,
             * gold inner diamond separates by hue and value.
             * Non-green maps keep the V184 paint. */
            var green185 = pal184 && pal184.green;
            var deployPulse = 0.56 + 0.08 * Math.sin(now / 220 + dx * 0.7 + dy * 0.5);
            if (green185) {
              drawTile(ctx, dx, dy, 'rgba(215,255,120,0.82)', '#173d12');
            } else {
              drawTile(ctx, dx, dy, 'rgba(110,255,80,' + deployPulse.toFixed(2) + ')', '#eaffea');
            }
            var dp = tileToScreen(dx, dy);
            ctx.save();
            ctx.strokeStyle = green185 ? '#173d12' : '#ffffff';
            ctx.lineWidth = green185 ? 2 : 1;
            ctx.beginPath();
            ctx.moveTo(dp.x, dp.y);
            ctx.lineTo(dp.x + 16, dp.y + 8);
            ctx.lineTo(dp.x, dp.y + 16);
            ctx.lineTo(dp.x - 16, dp.y + 8);
            ctx.closePath();
            ctx.stroke();
            ctx.strokeStyle = green185 ? '#ffd23a' : 'rgba(10,70,20,0.9)';
            ctx.lineWidth = green185 ? 2 : 1;
            ctx.beginPath();
            ctx.moveTo(dp.x, dp.y + 2);
            ctx.lineTo(dp.x + 12, dp.y + 8);
            ctx.lineTo(dp.x, dp.y + 14);
            ctx.lineTo(dp.x - 12, dp.y + 8);
            ctx.closePath();
            ctx.stroke();
            ctx.restore();
          }
        }
      }
    }

    /* Blue movement tiles, red target tiles. V11: both pulse, and each
     * carries a marker so the meaning reads at a glance: a white dot
     * on every move tile, a white crosshair on every target tile.
     * Tapping the prompt pill flashes them brighter for a beat. V35
     * FIX B2: target tiles are unmistakably red now. The old fill
     * sat under the target's sprite, so all the player saw was the
     * foe's thin red side ring and the "CLICK A RED TILE" prompt
     * read as a lie. The fill is stronger, the diamond carries a
     * thick red outline, the crosshair is bigger, and a red ground
     * ring marks the tile center, so a target reads as a target
     * even where the sprite covers the diamond. */
    /* V43: the prompt-pill flash now travels as a wave from the
     * cursor, nearer tiles flashing harder, instead of a flat
     * 0.25 boost on every tile at once. */
    var promptAge = now - b.promptPulse;
    function promptWave(tx, ty) {
      if (promptAge < 0 || promptAge >= 600) { return 0; }
      var d = manhattan(tx, ty, b.cursor.x, b.cursor.y);
      return 0.25 * (1 - promptAge / 600) * Math.max(0, 1 - d / 6);
    }
    b.moveTiles.forEach(function (t) {
      /* V43: move tiles pulse as a wave phased by tile, and the
       * white dot on each tile rises and fades in a loop, so the
       * range reads as alive ground instead of a blinking wash. */
      var movePulse = 0.55 + 0.15 * Math.sin(now / 180 + t.x * 0.7 + t.y * 0.5) + promptWave(t.x, t.y);
      drawTile(ctx, t.x, t.y, 'rgba(60,120,255,' + Math.min(0.9, movePulse).toFixed(2) + ')', '#c8dcff');
      var mp = tileToScreen(t.x, t.y);
      var dotPh = ((now / 500) + t.x * 0.3 + t.y * 0.2) % 1;
      ctx.save();
      ctx.globalAlpha = 1 - dotPh;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(mp.x - 1, mp.y + 10 - dotPh * 7, 3, 3);
      ctx.restore();
    });
    b.targetTiles.forEach(function (t) {
      /* V43: target tiles pulse as a wave phased by tile, and the
       * white crosshair slowly rocks and breathes, so a target
       * reads as locked on instead of painted on.
       * V186: Cure targets paint green with a plus, not the
       * attack red X over an ally sprite. */
      var cureMark186 = b.pending && b.pending.kind === 'cure';
      var targetPulse = 0.78 + 0.12 * Math.sin(now / 150 + t.x * 0.7 + t.y * 0.5) + promptWave(t.x, t.y);
      if (cureMark186) {
        drawTile(ctx, t.x, t.y, 'rgba(60,220,120,' + Math.min(0.9, targetPulse).toFixed(2) + ')', '#2aff7a');
      } else {
        drawTile(ctx, t.x, t.y, 'rgba(255,60,50,' + Math.min(0.95, targetPulse).toFixed(2) + ')', '#ff5040');
      }
      var tp = tileToScreen(t.x, t.y);
      ctx.strokeStyle = cureMark186 ? '#2aff7a' : '#ff2a1a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tp.x, tp.y);
      ctx.lineTo(tp.x + TILE_W / 2, tp.y + TILE_H / 2);
      ctx.lineTo(tp.x, tp.y + TILE_H);
      ctx.lineTo(tp.x - TILE_W / 2, tp.y + TILE_H / 2);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(tp.x, tp.y + TILE_H / 2, 14, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
      var crossRock = Math.sin(now / 600 + t.x) * 0.15;
      var crossScale = 1 + 0.12 * Math.sin(now / 240 + t.y);
      ctx.save();
      ctx.translate(tp.x, tp.y + 8);
      ctx.rotate(crossRock);
      ctx.scale(crossScale, crossScale);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (cureMark186) {
        ctx.moveTo(0, -6); ctx.lineTo(0, 6);
        ctx.moveTo(-6, 0); ctx.lineTo(6, 0);
      } else {
        ctx.moveTo(-6, -6); ctx.lineTo(6, 6);
        ctx.moveTo(6, -6); ctx.lineTo(-6, 6);
      }
      ctx.stroke();
      ctx.restore();
    });

    /* Cursor tile. ov3 cursor art is 64x64, the iso diamond is
     * 32x16, so the art is scaled into the diamond footprint and
     * clipped to the diamond. Diamond size and position unchanged.
     * V43: the cursor finally moves. Its outline breathes, a soft
     * glow pulses under the art, and four corner brackets slide
     * in and out on a slow beat, so the cursor is findable at a
     * glance instead of a static white edge. */
    if (b.phase !== 'dialogue') {
      var c = b.cursor;
      var cursorImg = loadImage('ov3_grid_cursor.png');
      if (imageReady(cursorImg)) {
        var cp = tileToScreen(c.x, c.y);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cp.x, cp.y);
        ctx.lineTo(cp.x + TILE_W / 2, cp.y + TILE_H / 2);
        ctx.lineTo(cp.x, cp.y + TILE_H);
        ctx.lineTo(cp.x - TILE_W / 2, cp.y + TILE_H / 2);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(cursorImg, cp.x - TILE_W / 2, cp.y, TILE_W, TILE_H);
        ctx.restore();
        var cursorA = 0.6 + 0.4 * Math.sin(now / 240);
        ctx.save();
        ctx.globalAlpha = 0.10 + 0.06 * Math.sin(now / 240);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(cp.x, cp.y);
        ctx.lineTo(cp.x + TILE_W / 2, cp.y + TILE_H / 2);
        ctx.lineTo(cp.x, cp.y + TILE_H);
        ctx.lineTo(cp.x - TILE_W / 2, cp.y + TILE_H / 2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        ctx.save();
        ctx.globalAlpha = cursorA;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cp.x, cp.y);
        ctx.lineTo(cp.x + TILE_W / 2, cp.y + TILE_H / 2);
        ctx.lineTo(cp.x, cp.y + TILE_H);
        ctx.lineTo(cp.x - TILE_W / 2, cp.y + TILE_H / 2);
        ctx.closePath();
        ctx.stroke();
        /* Corner brackets that breathe outward and back. */
        var bracketOut = 1 + Math.sin(now / 300) * 1.5;
        ctx.strokeStyle = '#ffe98a';
        ctx.lineWidth = 2;
        function bracket(px, py, ox, oy, dir) {
          ctx.beginPath();
          ctx.moveTo(px + ox - 4, py + oy + 3 * dir);
          ctx.lineTo(px + ox, py + oy);
          ctx.lineTo(px + ox + 4, py + oy + 3 * dir);
          ctx.stroke();
        }
        bracket(cp.x, cp.y, 0, -bracketOut, 1);
        bracket(cp.x, cp.y + TILE_H, 0, bracketOut, -1);
        ctx.beginPath();
        ctx.moveTo(cp.x + TILE_W / 2 + bracketOut - 3, cp.y + TILE_H / 2 - 4);
        ctx.lineTo(cp.x + TILE_W / 2 + bracketOut, cp.y + TILE_H / 2);
        ctx.lineTo(cp.x + TILE_W / 2 + bracketOut - 3, cp.y + TILE_H / 2 + 4);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cp.x - TILE_W / 2 - bracketOut + 3, cp.y + TILE_H / 2 - 4);
        ctx.lineTo(cp.x - TILE_W / 2 - bracketOut, cp.y + TILE_H / 2);
        ctx.lineTo(cp.x - TILE_W / 2 - bracketOut + 3, cp.y + TILE_H / 2 + 4);
        ctx.stroke();
        ctx.restore();
      } else {
        drawTile(ctx, c.x, c.y, 'rgba(255,255,255,0.12)', '#ffffff');
      }
    }

    /* Units, sorted by tile depth so nearer units draw over farther ones.
     * A fainting starter Wildlife keeps drawing through its faint animation.
     * V12: a fading KO unit keeps drawing too, until its fade clears. */
    var drawList = b.units.filter(function (u) { return (u.alive || u.fainting || u.fading) && !u.offField; });
    drawList.sort(function (a, c) { return viewDepth(a.x, a.y) - viewDepth(c.x, c.y); }); /* V187 */
    /* V197 NAMEPLATE ORDER: sprites paint in this depth loop,
     * then target diamonds, then plates after all sprites
     * (V186/V193, so plate text is never occluded). placedLabels
     * is seeded with target-marker boxes (V155) and soft sprite
     * boxes (V197) so deploy plates step off sprite bodies. */
    var placedLabels = [];
    b.targetTiles.forEach(function (t) {
      var mp = tileToScreen(t.x, t.y);
      placedLabels.push({ x0: mp.x - 11, x1: mp.x + 11, y: mp.y + 11, tx: t.x, ty: t.y }); /* V192 own-seed identity */
    });
    /* V197: soft sprite-box seeding. Hard seeding (pre-V186)
     * shoved rear plates off their owner onto empty tiles; soft
     * area penalty in drawUnitLabel only steps a plate aside
     * when a cheap candidate exists. Deploy shows every player
     * plate at once, so adjacent deploy plates covered the
     * sprite behind them. Sprite box: px+-12, py-12..py+12. */
    drawList.forEach(function (u) {
      placedLabels.push({ x0: u.px - 12, x1: u.px + 12, y0: u.py - 12, y1: u.py + 12, soft: 1, tx: u.x, ty: u.y });
    });
    if (b.menu && b.menu.title === 'Action') {
      placedLabels.push({ x0: 156, x1: 222, y0: 51, y1: 127 }); /* V192 ABILITIES panel, field coords */
    }
    /* V198: seed the screen-space map/lawless plates (drawn after
     * the field, top-left) as a hard obstacle in field coords, so a
     * top-row plate steps down or right instead of sliding under
     * the ELDERGROVE RINGS plate at angle 2. Screen rect x4..112,
     * y28..43 (lawless y28..57) converted through FIELD_SCALE. */
    if (b.battleMap) {
      placedLabels.push({ x0: 34, x1: 116, y0: 42, y1: b.lawless ? 65 : 54 });
    }
    /* V198: seed blocked-prop trunks and fallen-unit KO markers as
     * hard obstacles, so a plate never sits with a tree trunk or
     * the red KO text crossing its first glyph (angle 3 Lookout,
     * KO Cutthroat). Trunk box only, canopy stays paint. */
    for (var px198 = 0; px198 < GRID_N; px198++) {
      for (var py198 = 0; py198 < GRID_N; py198++) {
        if (blockedAt(b, px198, py198)) {
          var pp198 = tileToScreen(px198, py198);
          placedLabels.push({ x0: pp198.x - 3, x1: pp198.x + 3, y0: pp198.y - 16, y1: pp198.y + 11 });
        }
      }
    }
    b.units.forEach(function (u) {
      if (!u.alive && !u.fainting && !u.fading && !u.offField) {
        var kp198 = tileToScreen(u.x, u.y);
        placedLabels.push({ x0: kp198.x + 5, x1: kp198.x + 17, y0: kp198.y - 14, y1: kp198.y - 3 }); /* V198 corner badge box */
      }
    });
    drawList.forEach(function (u) {
      /* V12: the KO fade wraps the whole unit, ring, sprite and HP bar. */
      var fadeA = 1;
      if (u.fading) { fadeA = 1 - clamp((now - (u.faintT || now)) / 600, 0, 1); }
      ctx.save();
      if (fadeA < 1) { ctx.globalAlpha = fadeA; }
      /* V11: a gold ring under the active unit, so it is obvious whose
       * turn it is even at a glance. V43: the ring breathes in radius
       * and alpha, and a gold chevron floats above the HP bar, so the
       * active unit is findable without reading any text. */
      if (b.active && u.id === b.active.id) {
        var ringR = 12 + 1.5 * Math.sin(now / 240); /* V187 */
        ctx.save();
        ctx.globalAlpha = 0.7 + 0.3 * Math.sin(now / 240);
        ctx.strokeStyle = '#ffe98a';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(u.px, u.py + 2, ringR + 1, 6, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        ctx.save();
        ctx.globalAlpha = 0.7 + 0.3 * Math.sin(now / 300);
        ctx.fillStyle = '#ffe98a';
        var chevY = u.py - 21 + Math.round(Math.sin(now / 300) * 2); /* V187 */
        ctx.beginPath();
        ctx.moveTo(u.px - 4, chevY);
        ctx.lineTo(u.px + 4, chevY);
        ctx.lineTo(u.px, chevY + 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      drawUnitSprite(ctx, u, u.px, u.py + 8, u.pose, now);
      /* V184 HP bar anchored to the sprite: sprite top is
       * py - 18, so the bar sits at py - 22 with a dark
       * outline, touching the head, centered on the tile x.
       * The old py - 30 bar floated ownerless over the
       * backdrop. Ghost segment still trails the live bar. */
      var hpW = 10; /* V187 quiet HP bar, was 14 */
      ctx.fillStyle = '#101018';
      ctx.fillRect(u.px - hpW / 2 - 1, u.py - 16, hpW + 2, 4); /* V187 */
      ctx.fillStyle = '#202028';
      ctx.fillRect(u.px - hpW / 2, u.py - 15, hpW, 2);
      var ghostW = Math.max(0, Math.round(hpW * dispHpGhost(u) / u.maxHp));
      var liveW = Math.max(0, Math.round(hpW * dispHp(u) / u.maxHp));
      if (ghostW > liveW) {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(u.px - hpW / 2, u.py - 15, ghostW, 2);
      }
      ctx.fillStyle = hpColor(dispHp(u), u.maxHp);
      ctx.fillRect(u.px - hpW / 2, u.py - 15, liveW, 2);
      if (b.active && u.id === b.active.id) {
        /* V13: the active marker sits right of the HP bar, not left:
         * with the menu anchored away from the active unit, the left
         * side can sit under the menu edge, the right side never does.
         * V43: the marker pulses with the ring. */
        ctx.save();
        ctx.globalAlpha = 0.6 + 0.4 * Math.sin(now / 240);
        drawText(ctx, '>', u.px + 10, u.py - 12, '#ffe98a', true, 9); /* V187 */
        ctx.restore();
      }
      ctx.restore();
    });
    /* V115 FIX B: target markers, second pass, on top of the units.
     * The first pass (above) draws the red fill, diamond outline,
     * ground ring and crosshair BEFORE the unit sprites, and the
     * 32x32 sprite frame covers the whole 32x16 diamond, so a
     * target tile read as plain ground: the fill only bled through
     * transparent sprite pixels, the ground ring hid behind the
     * foe's own side ring at the same spot, and the crosshair hid
     * behind the sprite body. The fill stays in the first pass
     * (V35 FIX B2 + V43 pulse unchanged); the outline, ring and
     * crosshair are re-drawn here, after the sprites and labels,
     * with the same V43 rock and breathe, so the target is
     * unmistakable even where the sprite covers the diamond. */
    b.targetTiles.forEach(function (t) {
      var cureMark186 = b.pending && b.pending.kind === 'cure'; /* V186 */
      var tp = tileToScreen(t.x, t.y);
      ctx.strokeStyle = cureMark186 ? '#2aff7a' : '#ff2a1a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tp.x, tp.y);
      ctx.lineTo(tp.x + TILE_W / 2, tp.y + TILE_H / 2);
      ctx.lineTo(tp.x, tp.y + TILE_H);
      ctx.lineTo(tp.x - TILE_W / 2, tp.y + TILE_H / 2);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(tp.x, tp.y + TILE_H / 2, 14, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
      var crossRock = Math.sin(now / 600 + t.x) * 0.15;
      var crossScale = 1 + 0.12 * Math.sin(now / 240 + t.y);
      ctx.save();
      ctx.translate(tp.x, tp.y + 8);
      ctx.rotate(crossRock);
      ctx.scale(crossScale, crossScale);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (cureMark186) {
        ctx.moveTo(0, -6); ctx.lineTo(0, 6);
        ctx.moveTo(-6, 0); ctx.lineTo(6, 0);
      } else {
        ctx.moveTo(-6, -6); ctx.lineTo(6, 6);
        ctx.moveTo(6, -6); ctx.lineTo(-6, 6);
      }
      ctx.stroke();
      ctx.restore();
    });

    /* V193 NAMEPLATE PASS: labels paint after all sprites AND after
     * the V115 target diamond second pass (moved above this pass),
     * so a rotated cluster diamond or crosshair can no longer
     * paint over a nameplate middle at angles 1-3. Target stays
     * readable: red fill first pass, diamond second pass, then a
     * clipped diamond/ring/cross redraw outside the plate boxes
     * below. V186: labels paint after all sprites,
     * rear to front. Depth-loop labels were occluded by the
     * front sprite in normal adjacency ("..wake Cutthroat").
     * Plates sit at feet level, so a rear plate covers only
     * front legs, never a head or HP bar. */
    var plateBoxes193 = [];
    drawList.forEach(function (u) {
      /* V187 declutter: FFTA-clean field. Always-on plates over
       * every unit read as a lobby pileup. A plate shows only
       * where identity is being decided: the active unit, the
       * unit under the cursor, target-tile units while
       * targeting, and every unit while deploying. Full names
       * stay in turn list, status box and cursor readout.
       * V218: deploy plates were player-only, so the Trial 2
       * formation showed three unnamed foes; deploy is exactly
       * when foe identity is being decided. */
      var showPlate187 = (b.active && u.id === b.active.id) ||
        (b.cursor && u.x === b.cursor.x && u.y === b.cursor.y) ||
        (b.phase === 'deploy') ||
        (b.phase === 'target' && b.targetTiles.some(function (t) { return t.x === u.x && t.y === u.y; }));
      if (!showPlate187) { return; }
      ctx.save();
      if (u.fading) { ctx.globalAlpha = 1 - clamp((now - (u.faintT || now)) / 600, 0, 1); }
      plateBoxes193.push(drawUnitLabel(ctx, u, u.px, u.py + 8, placedLabels));
      ctx.restore();
    });
    /* V191: KO target plate. drawList excludes KO units, so a Cure
     * target on the ground had no nameplate in the readout shot. */
    if (b.phase === 'target') {
      b.units.forEach(function (u) {
        if (u.alive || u.offField || u.fading || u.fainting) { return; }
        if (!b.targetTiles.some(function (t) { return t.x === u.x && t.y === u.y; })) { return; }
        var kp191 = tileToScreen(u.x, u.y);
        plateBoxes193.push(drawUnitLabel(ctx, u, kp191.x, kp191.y + 8, placedLabels));
      });
    }

    /* V193 TARGET READBACK: redraw diamond, ground ring and
     * crosshair clipped to everything except the painted plate
     * boxes, so the target outline reads around the plate while
     * no stroke crosses the plate middle or its glyphs. */
    if (plateBoxes193.length && b.targetTiles.length) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(-100, -100, 500, 400);
      plateBoxes193.forEach(function (pb193) {
        ctx.rect(pb193.x0 - 5, pb193.y0 - 5, (pb193.x1 - pb193.x0) + 10, (pb193.y1 - pb193.y0) + 10); /* V204: 5px gutter, redrawn tip stops clear of the plate */
      });
      ctx.clip('evenodd');
      b.targetTiles.forEach(function (t) {
        var cureMark193 = b.pending && b.pending.kind === 'cure';
        var tp193 = tileToScreen(t.x, t.y);
        ctx.strokeStyle = cureMark193 ? '#2aff7a' : '#ff2a1a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tp193.x, tp193.y);
        ctx.lineTo(tp193.x + TILE_W / 2, tp193.y + TILE_H / 2);
        ctx.lineTo(tp193.x, tp193.y + TILE_H);
        ctx.lineTo(tp193.x - TILE_W / 2, tp193.y + TILE_H / 2);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(tp193.x, tp193.y + TILE_H / 2, 14, 5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.save();
        ctx.translate(tp193.x, tp193.y + 8);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (cureMark193) {
          ctx.moveTo(0, -6); ctx.lineTo(0, 6);
          ctx.moveTo(-6, 0); ctx.lineTo(6, 0);
        } else {
          ctx.moveTo(-6, -6); ctx.lineTo(6, 6);
          ctx.moveTo(6, -6); ctx.lineTo(-6, 6);
        }
        ctx.stroke();
        ctx.restore();
      });
      ctx.restore();
    }

    /* V20 U8/U11: name labels for every unit, in one pass after all
     * sprites. Drawn last among the units, a label can never be
     * hidden behind a sprite standing in front of it, and sheet
     * and starter units get the same label token units had. The
     * placed list lets drawUnitLabel shift stacked labels apart. */
    /* V186: labels paint in the pass above, after sprites. */

    /* V43: ground rings and dust puffs. Rings expand on an ease-out
     * and fade; dust rises and fades. Both spawn on landings, KOs,
     * placements and entrances. */
    b.rings.forEach(function (rg) {
      var rp = clamp(rg.t / rg.dur, 0, 1);
      ctx.save();
      ctx.globalAlpha = (1 - rp) * 0.8;
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = Math.max(1, 2 * (1 - rp));
      ctx.beginPath(); ctx.ellipse(rg.x, rg.y, rg.maxR * easeOutCubic(rp), rg.maxR * 0.35 * easeOutCubic(rp), 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    });
    b.dust.forEach(function (d) {
      var dp = clamp(d.t / d.dur, 0, 1);
      ctx.save();
      ctx.globalAlpha = (1 - dp) * 0.55;
      ctx.fillStyle = d.color;
      ctx.beginPath(); ctx.arc(d.x + d.dx * dp, d.y + d.dy * dp, d.r * (1 + dp), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    /* V198: KO marker as a corner badge at the tile top-right,
     * seeded in placedLabels, so it stays visible without ever
     * crossing plate glyphs below the tile. */
    b.units.filter(function (u) { return !u.alive && !u.fainting && !u.fading && !u.offField; }).forEach(function (u) {
      var p = tileToScreen(u.x, u.y);
      drawText(ctx, 'KO', p.x + 6, p.y - 5, '#ff5a4a', true, 9);
    });

    /* Spell and attack effects. */
    b.effects.forEach(function (e) {
      var t = clamp(e.t / e.dur, 0, 1);
      drawFxImage(ctx, e.fx, e.x, e.y, e.size, t);
    });

    /* V11: hit flashes (white star burst on the struck unit) and
     * combo bursts (expanding gold ring). V12: a solid white disc
     * flash joins the star, so the hit lands visibly. V43: the star
     * rotates as it expands, eight sparks fly out with trails, and
     * a shockwave ring rides the burst outward. */
    b.hitFlashes.forEach(function (f) {
      var ft = clamp(f.t / f.dur, 0, 1);
      var fr = 8 + ft * 18;
      ctx.save();
      ctx.globalAlpha = (1 - ft) * 0.55;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(f.x, f.y, Math.max(1, 10 - ft * 6), 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = (1 - ft) * 0.8;
      ctx.strokeStyle = '#ffe98a';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(f.x, f.y, 4 + ft * 20, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1 - ft;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      var starRot = ft * 0.6;
      ctx.beginPath();
      ctx.moveTo(f.x - Math.cos(starRot) * fr, f.y - Math.sin(starRot) * fr);
      ctx.lineTo(f.x + Math.cos(starRot) * fr, f.y + Math.sin(starRot) * fr);
      ctx.moveTo(f.x + Math.sin(starRot) * fr, f.y - Math.cos(starRot) * fr);
      ctx.lineTo(f.x - Math.sin(starRot) * fr, f.y + Math.cos(starRot) * fr);
      ctx.stroke();
      for (var si = 0; si < 8; si++) {
        var sa = si * Math.PI / 4 + ft * 0.3;
        var sr1 = 6 + ft * 16;
        var sr2 = sr1 + 6 * (1 - ft);
        ctx.globalAlpha = (1 - ft) * 0.9;
        ctx.strokeStyle = (si % 2 === 0) ? '#ffffff' : '#ffe98a';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(f.x + Math.cos(sa) * sr1, f.y + Math.sin(sa) * sr1);
        ctx.lineTo(f.x + Math.cos(sa) * sr2, f.y + Math.sin(sa) * sr2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1 - ft;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(f.x, f.y, Math.max(1, 5 - ft * 4), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
    /* V43: the combo burst is three staggered rings, gold, white,
     * gold, plus a center flash and sparks at the rim, so a combo
     * finish reads as a detonation instead of one ring. */
    b.comboBursts.forEach(function (cb) {
      var ct = clamp(cb.t / cb.dur, 0, 1);
      ctx.save();
      if (ct < 0.3) {
        ctx.globalAlpha = 0.6 * (1 - ct / 0.3);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(cb.x, cb.y, 8, 0, Math.PI * 2); ctx.fill();
      }
      var ringColors = ['#ffd94a', '#ffffff', '#ffd94a'];
      for (var ri = 0; ri < 3; ri++) {
        var rp = clamp(ct * 1.6 - ri * 0.3, 0, 1);
        if (rp <= 0) { continue; }
        ctx.globalAlpha = (1 - rp) * 0.9;
        ctx.strokeStyle = ringColors[ri];
        ctx.lineWidth = ri === 1 ? 1 : 3;
        ctx.beginPath(); ctx.arc(cb.x, cb.y, 6 + rp * 30, 0, Math.PI * 2); ctx.stroke();
      }
      for (var ci = 0; ci < 6; ci++) {
        var ca = ci * Math.PI / 3 + ct * 0.5;
        var cr = 8 + ct * 28;
        ctx.globalAlpha = (1 - ct) * 0.9;
        drawStar(ctx, cb.x + Math.cos(ca) * cr, cb.y + Math.sin(ca) * cr, 3 * (1 - ct * 0.5), '#ffd94a', '#ffffff');
      }
      ctx.restore();
    });

    /* V192: floats draw after map/lawless plates below, so REVIVED is never behind the banner. */
    /* Weather overlays: rain streaks, fog drift. */
    drawWeather(ctx, b, now);
    ctx.restore();

    /* V11 defeat fade: when the battle is won or lost, a dark veil
     * settles over the field while the banner shows, so the ending
     * reads as a scene change, not a freeze. V43: the veil settles
     * on an ease-out instead of a flat ramp. */
    if (b.phase === 'won' || b.phase === 'lost') {
      var fadeA = 0.10 + 0.30 * easeOutCubic(clamp((now - b.endT) / 1200, 0, 1));
      ctx.fillStyle = 'rgba(8,10,18,' + fadeA.toFixed(2) + ')';
      ctx.fillRect(0, 26, SCREEN_W, 126);
    }

    /* V184: map name plate always shows, lawless included.
     * Lawless plate on top, map name plate under it, both
     * left aligned clear of the log strip. */
    if (b.battleMap) {
      ctx.font = 'bold 7px monospace';
      var mapLabel = String(b.battleMap.name || '').toUpperCase();
      if (ctx.measureText(mapLabel).width > 76) { ctx.font = 'bold 6px monospace'; }
      /* V186: cap 96 so the longest map name fits at 6px
       * (CORALPORT TRENCH THRONE truncated at 80). */
      if (ctx.measureText(mapLabel).width > 96) {
        while (mapLabel.length > 1 && ctx.measureText(mapLabel + '...').width > 96) {
          mapLabel = mapLabel.slice(0, -1);
        }
        mapLabel = mapLabel + '...';
      }
      var mnw = Math.ceil(ctx.measureText(mapLabel).width) + 10;
      var plateY = b.lawless ? 44 : 30;
      ctx.fillStyle = 'rgba(10,10,18,0.88)';
      ctx.fillRect(4, plateY, mnw, 11);
      ctx.strokeStyle = '#b08a3c'; ctx.lineWidth = 1;
      ctx.strokeRect(4.5, plateY + 0.5, mnw - 1, 10);
      ctx.fillStyle = '#ffe9a8'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillText(mapLabel, 9, plateY + 2);
      ctx.textAlign = 'left';
    }
    if (b.lawless) {
      /* V185: plate sized to text, cap x<=90 so it clears the
       * top-row unit HP bar and head (was 118 wide over both). */
      ctx.font = 'bold 7px monospace';
      var lw185 = Math.min(86, Math.ceil(ctx.measureText('LAWLESS: KO = DEATH').width) + 8);
      ctx.fillStyle = 'rgba(90,10,10,0.94)'; ctx.fillRect(4, 30, lw185, 12);
      ctx.strokeStyle = '#ff6a5a'; ctx.lineWidth = 1; ctx.strokeRect(4.5, 30.5, lw185 - 1, 11);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe0d8';
      ctx.textBaseline = 'top'; ctx.fillText('LAWLESS: KO = DEATH', 4 + lw185 / 2, 33);
      ctx.textAlign = 'left';
    }
    /* Battle log strip. Top of the bottom screen, in its own dedicated
     * strip. V15: the menu is a strip in the help-strip band
     * (y 152-190), so it never reaches this strip or the field.
     * V11: the current step prompt is the gold bold first line of
     * this strip, so the player always sees what to do next right on
     * the field screen; the battle message takes the lines below it,
     * wrapped to two lines at 7px when a prompt is showing, so it is
     * never truncated mid-word. With no prompt, the message wraps to
     * at most two lines as before. */
    var prompt = currentPrompt(b);
    ctx.fillStyle = 'rgba(8,10,18,0.85)';
    ctx.fillRect(0, 0, SCREEN_W, b.phase === 'target' ? 28 : 22);
    /* V20 U9: while a menu is open, the message line under the
     * prompt shows the SELECTED item's description, re-read on
     * every frame from b.menu.sel. The old line showed b.message,
     * which only changes when something logs, so it kept showing
     * a stale line from an earlier action ("Combo needs a foe
     * within 2 tiles.") while the highlight sat on Action. With
     * no menu open the line is the battle message as before.
     * This is also the V20 U7 prompt reset: after cancelling out
     * of move phase the command menu is open, so the strip shows
     * the selected command's description, never the stale
     * "pick a blue tile" line. */
    var menuSelItem = (b.menu && b.menu.items && typeof b.menu.sel === 'number') ? b.menu.items[b.menu.sel] : null;
    /* V145 D1: a live refusal notice outranks the item description
     * until the next meaningful input clears it. */
    var msgText = b.notice ? b.notice : ((menuSelItem && menuSelItem.desc) ? menuSelItem.desc : (b.message || ''));
    /* V184: deploy instructions die with deploy. The deploy log
     * line used to sit under PRESS ENTER TO OPEN COMMANDS for
     * the whole first turn. Paint-side guard only. */
    if (!b.notice && b.phase !== 'deploy' && b.phase !== 'start' &&
        /Place your units, then press START BATTLE\.|pick a glowing lime tile|placed\.|stays put\./.test(msgText)) {
      msgText = '';
    }
    var msgColor = b.notice ? '#ffb3a8' : '#ffffff';
    ctx.save();
    ctx.font = '8px monospace';
    ctx.textBaseline = 'top';
    if (prompt) {
      /* Gold bold prompt on line 1, message wrapped to two lines
       * below it. V14: no more mid-word truncation with no ellipsis. */
      ctx.save();
      ctx.font = 'bold 8px monospace';
      ctx.fillStyle = '#ffe98a';
      ctx.fillText(prompt, 4, 3);
      ctx.restore();
      if (b.phase === 'target') {
        /* V35 FIX B2: while targeting, the two message lines are the
         * cursor/target readout, not the log line: who is under the
         * cursor, their HP and MP, and what the hit would do. The
         * prompt line above already says B cancels, so nothing is
         * lost by replacing the message here. */
        var ro = targetReadout(b);
        ctx.save();
        ctx.font = 'bold 8px monospace';
        ctx.fillStyle = b.notice ? '#ffb3a8' : '#ffe98a';
        ctx.fillText(b.notice ? b.notice : ro.info, 4, 12);
        ctx.restore();
        ctx.font = '8px monospace';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(ro.pred, 4, 20);
      } else if (b.phase !== 'move' || b.notice) {
        /* V52: at move phase the gold prompt line above already
         * carries the whole instruction, so the log line below it
         * ("Aelindra: pick a blue tile to move to. B cancels.")
         * only repeated it a second time. The message lines are
         * skipped here for the move prompt only; startMove still
         * logs the line for the narration history, it is just not
         * drawn twice. Target phase is untouched: it uses the
         * cursor/target readout branch above, not this one. */
        ctx.font = b.notice ? 'bold 7px monospace' : '7px monospace';
        var msgWords = String(msgText).split(' ');
        var msgLine = '';
        var msgY = 12;
        var msgDrawn = 0;
        for (var mi = 0; mi < msgWords.length && msgDrawn < 2; mi++) {
          var msgTest = msgLine ? msgLine + ' ' + msgWords[mi] : msgWords[mi];
          if (ctx.measureText(msgTest).width > SCREEN_W - 8 && msgLine) {
            ctx.fillStyle = msgColor;
            ctx.fillText(msgLine, 4, msgY);
            msgLine = msgWords[mi];
            msgY += 8;
            msgDrawn++;
          } else { msgLine = msgTest; }
        }
        if (msgLine && msgDrawn < 2) {
          ctx.fillStyle = msgColor;
          ctx.fillText(msgLine, 4, msgY);
        }
      }
    } else if (b.phase !== 'start') {
      /* V147 D4: during the start overlay the log line only repeats
       * the panel instruction under the dim veil, so it stays blank
       * until the battle proper begins. */
      var logWords = String(msgText).split(' ');
      var logLine = '';
      var logY = 4;
      var logDrawn = 0;
      for (var wi = 0; wi < logWords.length && logDrawn < 2; wi++) {
        var logTest = logLine ? logLine + ' ' + logWords[wi] : logWords[wi];
        if (ctx.measureText(logTest).width > SCREEN_W - 8 && logLine) {
          ctx.fillStyle = msgColor;
          ctx.fillText(logLine, 4, logY);
          logLine = logWords[wi];
          logY += 11;
          logDrawn++;
        } else { logLine = logTest; }
      }
      if (logLine && logDrawn < 2) {
        ctx.fillStyle = msgColor;
        ctx.fillText(logLine, 4, logY);
      }
    }
    ctx.restore();

    /* V197: floats paint AFTER the prompt/log strip below, so a
     * REVIVED float rising into the strip band stays readable
     * instead of sliding behind it (V192 already put floats over
     * the map/lawless plates; the strip was the last cover).
     * Stacking and rise unchanged; the fading plate briefly
     * covers part of the prompt line, then clears. */
    ctx.save();
    ctx.translate(FIELD_CX + camX, FIELD_CY + camY);
    if (sh.rot) { ctx.rotate(sh.rot); }
    ctx.scale(FIELD_SCALE, FIELD_SCALE);
    ctx.translate(-FIELD_FX, -FIELD_FY);
    /* Damage numbers: bold white with a dark outline, healing green.
     * V11: heavy hits draw bigger. V12: every number sits on a dark
     * plate, so it reads against sky, field or flash alike. V43:
     * every float pops in with an overshoot scale, drifts up on an
     * ease-out instead of a flat rise, heavy hits carry a white
     * flash plate behind the number, and KO floats shudder. */
    b.floats.forEach(function (f) {
      var rise = f.t * 18;
      var fsize = f.size || 10;
      ctx.save();
      ctx.font = 'bold ' + fsize + 'px monospace';
      ctx.textAlign = 'center';
      /* V12: pin the baseline, same as drawText. The engine leaves
       * 'top' on this canvas, which put the dark plate above the
       * glyphs instead of behind them. */
      ctx.textBaseline = 'alphabetic';
      var fw = ctx.measureText(f.text).width;
      /* V197: plate top never clips the canvas top late in rise
       * (screen top >= 1: fbase >= fsize + 25 field px). */
      var fbase = Math.max(f.y - rise, f.floorY || 0, fsize + 25); /* V199 park floor */
      var popScale = 1;
      if (f.t < 0.15) { popScale = 1 + 0.35 * (1 - easeOutCubic(f.t / 0.15)); }
      var floatX = f.x;
      if (f.text === 'KO') { floatX += Math.sin(f.t * 40) * 1.5 * (1 - f.t); }
      ctx.translate(floatX, fbase);
      ctx.scale(popScale, popScale);
      if (fsize >= 16 && f.t < 0.2) {
        ctx.globalAlpha = (1 - f.t / 0.2) * 0.5;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-fw / 2 - 5, -fsize - 4, fw + 10, fsize + 9);
      }
      /* V198: REVIVED holds full alpha through its rise, fading
       * only in the last 0.3s. The shared 1-t*0.7 fade left the
       * risen frame at ~0.3 alpha over the prompt line, dimmed
       * to unreadable (v197 lane 5 frame). Other floats unchanged. */
      var fa198 = (f.text === 'REVIVED' || f.floorY) /* V199 heal holds alpha too */
        ? (f.t < 1.0 ? 1 : Math.max(0, 1 - (f.t - 1.0) / 0.3))
        : 1 - f.t * 0.7;
      ctx.globalAlpha = fa198 * 0.92;
      ctx.fillStyle = '#101018';
      ctx.fillRect(-fw / 2 - 3, -fsize - 2, fw + 6, fsize + 5);
      ctx.globalAlpha = fa198;
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#101010';
      ctx.strokeText(f.text, 0, 0);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, 0, 0);
      ctx.restore();
    });
    ctx.restore();

    /* V15 MENU STRIP: while a menu is open the menu strip takes
     * the help-strip band (y 152-190) and the help strip is not
     * drawn, so the two never stack. With no menu the help strip
     * draws as before. The menu never covers the field. */
    if (b.menu) { drawMenu(ctx, b.menu, now); }
    else { drawHelpStrip(ctx, b); }

    /* V11: the step prompt pill and the start overlay / guide sit on
     * top of everything else on the field screen. */
    drawPromptPill(ctx, b, now);
    if (b.phase === 'start') {
      if (b.guideOpen) { drawGuideOverlay(ctx, b, now); }
      else { drawStartOverlay(ctx, b, now); }
    }

    /* V33 trial title card over a dimmed field. The bounty line
     * flashes gold twice over 400 ms. V43: the card slides down
     * and fades in over its first 300 ms instead of popping on,
     * and a gold rule grows beneath the title. */
    if (b.trialCardAt && Date.now() < (b.trialCardUntil || 0)) {
      var cardAge = Date.now() - b.trialCardAt;
      var bountyA = 0.4 + 0.6 * Math.abs(Math.sin(cardAge / 200 * Math.PI));
      var cardIn = clamp(cardAge / 300, 0, 1);
      var cardDrop = -12 * (1 - easeOutCubic(cardIn));
      var cardAlpha = 0.4 + 0.6 * easeOutCubic(cardIn);
      ctx.save();
      ctx.globalAlpha = cardAlpha;
      ctx.fillStyle = 'rgba(5,5,15,0.55)';
      ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = 'bold 16px monospace';
      ctx.fillStyle = '#e8c838';
      ctx.fillText((b.cfg&&b.cfg.trialNumber===2)?'TRIAL BATTLE 2':'TRIAL BATTLE 1', SCREEN_W / 2, 80 + cardDrop);
      ctx.fillStyle = '#e8c838';
      ctx.fillRect(SCREEN_W / 2 - 50 * cardIn, 86 + cardDrop, 100 * cardIn, 2);
      ctx.font = '10px monospace';
      ctx.fillStyle = 'rgba(232,200,56,' + bountyA.toFixed(2) + ')';
      ctx.fillText((b.cfg&&b.cfg.trialNumber===2)?'Aldous Vex - Vexhall Charter Dais':'Maren Saltwright - 1,000,000 Cr', SCREEN_W / 2, 100 + cardDrop);
      ctx.textAlign = 'left';
      ctx.restore();
      ctx.restore();
    }

    /* Win and lose banners. V43: the title punches in with an
     * overshoot scale over the first 300 ms, and a gold underline
     * (red on defeat) grows beneath it, so the result lands as a
     * moment instead of a painted label. */
    /* V48 M6: the banner is taller and its rows are spaced apart.
     * The old 50 px banner (y 60-110) put the 20 px VICTORY title
     * baseline at 86, the rule at 92 and the result line at 102, so
     * the punched-in title (1.25x) and the rule crossed the top of
     * "The harbor is safe." Now the title sits at 78, the rule at
     * 86, the result line at 100 and the prompt at 112, inside a
     * 64 px banner (y 56-120), with at least 6 px between rows at
     * every banner age.
     * V47 correction: that spacing assumed an alphabetic baseline,
     * but the shared canvas still carries the engine's 'top'
     * baseline here, so the title hung DOWN from y78 and the rule
     * at 86 struck straight through the middle of VICTORY. The
     * baseline is pinned to alphabetic in the title block itself,
     * and the title moves up to y70, so its ink ends at y70 and
     * the rule at 86 clears it by 16 px at every banner age. */
    if (b.phase === 'won' || b.phase === 'lost') {
      ctx.fillStyle = 'rgba(8,10,18,0.75)';
      ctx.fillRect(0, 52, SCREEN_W, 68);
      var title = b.phase === 'won' ? 'VICTORY' : 'DEFEAT';
      var color = b.phase === 'won' ? '#ffe98a' : '#ff5a4a';
      var bannerAge = now - b.endT;
      var bannerScale = 1;
      if (bannerAge >= 0 && bannerAge < 300) { bannerScale = 1.25 - 0.25 * easeOutBack(bannerAge / 300); }
      ctx.save();
      ctx.translate(SCREEN_W / 2, 70);
      ctx.scale(bannerScale, bannerScale);
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#101010';
      ctx.strokeText(title, 0, 0);
      ctx.fillStyle = color;
      ctx.fillText(title, 0, 0);
      ctx.restore();
      var underW = Math.min(120, Math.max(0, bannerAge * 0.3));
      if (underW > 2) {
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = color;
        ctx.fillRect(SCREEN_W / 2 - underW / 2, 86, underW, 2);
        ctx.restore();
      }
      drawText(ctx, (b.permanentDeaths && b.permanentDeaths.length) ? ('Lost to the Jagd: ' + b.permanentDeaths.join(', ')) : (b.phase === 'won' ? 'The harbor is safe.' : 'The party has fallen.'), 78, 100, '#ffffff', false, 8); /* V211 death named */
      /* V14 PRESS PROMPTS: the banner names the key that dismisses it. */
      drawCentered(ctx, 'PRESS ENTER OR TAP TO CONTINUE', SCREEN_W / 2, 112, '#ffe98a', true, 8);
    }
  }

  /* V9 control help strip. Every grid control in plain words, on
   * the bottom screen below the field (y 152-190, the field ends at
   * y 146), so the player never has to guess. Drawn last in
   * drawBottomScreen so it is always visible.
   * V12 FIXPASS: the tap line matches the phase. Green tiles are
   * deployment only; moving uses blue tiles, attacking uses red,
   * so the strip no longer says "green tile" during the move phase
   * while the command menu says "Step to a blue tile." */
  function drawHelpStrip(ctx, b) {
    ctx.fillStyle = 'rgba(8,10,18,0.86)';
    ctx.fillRect(0, 164, SCREEN_W, 28);
    ctx.strokeStyle = '#ffe98a';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, 164.5); ctx.lineTo(SCREEN_W, 164.5); ctx.stroke();
    ctx.save();
    ctx.font = '8px monospace';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#ffffff';
    /* V145 D2: every line is phase-correct. The old strip said
     * "Start: end deployment" in every phase and "Tap a tile to
     * move" on the victory and defeat banners. */
    var helpPhase = b ? b.phase : '';
    var helpLine1 = 'Arrows/WASD: cursor  A/Z/Enter: select'; /* V194 tail clear of rotate buttons */
    var helpLine2 = 'X: menu  F: speed  Q/E: rotate view'; /* V187 */
    var tapLine = '';
    if (helpPhase === 'deploy') {
      helpLine1 = 'Arrows/WASD: cursor  A/Z/Enter: pick/place';
      helpLine2 = 'B: clear pick  X: menu  Start: battle'; /* V194 */
      tapLine = 'Glowing lime outlined tiles: deploy zone.';
    } else if (helpPhase === 'turn') {
      helpLine1 = 'Arrows/WASD: move cursor  Enter: commands';
      helpLine2 = 'X: menu  F: speed  Q/E: rotate'; /* V187 */
      tapLine = 'Pick Move, Action, Combo or Wait.';
    } else if (helpPhase === 'move') {
      helpLine1 = 'Arrows/WASD: move cursor  A/Z/Enter: move';
      helpLine2 = 'B: back to commands  F: speed 1x/2x/4x';
      tapLine = 'Step to a blue tile.';
    } else if (helpPhase === 'target') {
      helpLine1 = 'Arrows/WASD: cursor  A/Z/Enter: confirm'; /* V194 was 44 chars, tail under rotate button */
      helpLine2 = 'B: back  F: speed 1x/2x/4x';
      tapLine = (b.pending && b.pending.kind === 'cure') ? 'Pick an ally to heal.' : 'Pick a red tile.';
    } else if (helpPhase === 'facing') {
      helpLine1 = 'Left/Right: pick facing  Enter: confirm';
      helpLine2 = 'F: speed 1x/2x/4x';
      tapLine = 'Facing sets side and back hit risk.';
    } else if (helpPhase === 'enemy') {
      helpLine1 = 'Foe turn. Watch and wait.';
      helpLine2 = 'F: speed 1x/2x/4x';
      tapLine = 'Your next unit acts after the foe.';
    } else if (helpPhase === 'anim') {
      helpLine1 = 'Watch the action.';
      helpLine2 = 'F: speed 1x/2x/4x';
      tapLine = '';
    } else if (helpPhase === 'won' || helpPhase === 'lost') {
      helpLine1 = 'Press Enter or tap to continue.';
      helpLine2 = helpPhase === 'won' ? 'Victory. All foes are knocked out.' : 'Defeat. The party has fallen.';
      tapLine = 'Battle over in ' + (b.round || 1) + ((b.round || 1) === 1 ? ' round.' : ' rounds.');
    } else if (helpPhase === 'dialogue' || (b && b.dialogue)) {
      helpLine1 = 'B or tap: continue';
      helpLine2 = 'F: speed 1x/2x/4x';
      tapLine = '';
    } else if (helpPhase === 'start') {
      /* V147 D4: the overlay panel carries the one start
       * instruction (and the B skip line). The help strip under
       * the dim veil stays blank instead of repeating it. */
      helpLine1 = '';
      helpLine2 = '';
      tapLine = '';
    }
    ctx.fillText(helpLine1, 4, 167);
    ctx.fillText(helpLine2, 4, 177);
    /* V187 on-screen rotate controls, right end of help band. */
    if (b) {
      b._rotBtnL = { x: 214, y: 166, w: 18, h: 22 };
      b._rotBtnR = { x: 234, y: 166, w: 18, h: 22 };
      ctx.save();
      ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      [b._rotBtnL, b._rotBtnR].forEach(function (r, i) {
        ctx.fillStyle = 'rgba(30,40,60,0.95)'; ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = '#ffe98a'; ctx.lineWidth = 1; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
        ctx.fillStyle = '#ffe98a'; ctx.fillText(i === 0 ? '<' : '>', r.x + r.w / 2, r.y + r.h / 2 + 1);
      });
      ctx.restore();
    }
    ctx.fillStyle = '#a8c8e8';
    /* V20 U5: the deploy instruction lives once, in the gold header
     * prompt. The help strip used to repeat it word for word, so
     * this line names the deploy zone instead of repeating the
     * instruction. */
    /* V35 FIX B2: when the cursor sits on a live unit outside
     * targeting, this line names who is under it and their HP and
     * MP. During targeting the log strip carries the full readout.
     * V53: the tap instruction is gone from this line (see the
     * move/target branch below): the gold prompt line already
     * carries it, and this line repeating it was the last
     * duplicate rendering of the prompt. */
    var curUnit = null;
    if (b && (b.phase === 'move' || b.phase === 'deploy' || b.phase === 'turn')) {
      curUnit = unitAt(b, b.cursor.x, b.cursor.y);
    }
    if (curUnit) {
      var curName = String(curUnit.name || 'Unit');
      if (curName.length > 20) { curName = curName.slice(0, 17) + '...'; }
      tapLine = 'Cursor: ' + curName + '  HP ' + Math.max(0, curUnit.hp) + '/' + curUnit.maxHp +
        '  MP ' + curUnit.mp + '/' + curUnit.mpMax;
    } else if (b && b.phase === 'deploy') { tapLine = 'Glowing lime outlined tiles: deploy zone.'; }
    else if (b && (b.phase === 'move' || b.phase === 'target' || b.phase === 'enemy' || b.phase === 'anim' || b.phase === 'facing') && b.active) {
      /* V53: the move/target instruction renders exactly once, in
       * the gold prompt line of the log strip. The old lines here
       * ("Tap a tile to move. Step to a blue tile." at move phase,
       * "Tap a red tile to attack." at target phase) repeated that
       * same instruction in different words, and were the last
       * duplicate after the V52 narration-line and pill removals.
       * This line now shows the acting unit instead, in the same
       * HP/MP shape as the cursor readout above. */
      var actName = String(b.active.name || 'Unit');
      if (actName.length > 20) { actName = actName.slice(0, 17) + '...'; }
      tapLine = 'Active: ' + actName + '  HP ' + Math.max(0, b.active.hp) + '/' + b.active.maxHp +
        '  MP ' + b.active.mp + '/' + b.active.mpMax;
    }
    /* V182 tap line omitted, top prompt carries it. */
    ctx.restore();
  }

  /* ------------------------------------------------------------------ */
  /* V11 GRID BATTLE START. The first grid battle opens on a start     */
  /* overlay with a big PRESS ENTER OR SPACE TO START prompt and two    */
  /* tappable buttons (START and HOW TO PLAY), then a short 3-step      */
  /* guide the first time ever. Every later step also says what to do   */
  /* on the screen itself: currentPrompt is the gold bold line in the   */
  /* log strip, and the prompt pill sits in the free band above the     */
  /* field (y 28-46, between the log strip and the top tile).           */
  /* ------------------------------------------------------------------ */

  function readGuideSeen() {
    try {
      if (typeof localStorage !== 'undefined') { return localStorage.getItem('fed13_grid_guide_seen') === '1'; }
    } catch (e) {}
    return false;
  }
  function persistGuideSeen() {
    try {
      if (typeof localStorage !== 'undefined') { localStorage.setItem('fed13_grid_guide_seen', '1'); }
    } catch (e) {}
  }

  function waitStart(b) {
    return new Promise(function (resolve) {
      b._startResolve = resolve;
      b.phase = 'start';
      b.startOverlay = true;
      b.guideOpen = false;
      b.guidePage = 0;
      b.guideSeen = readGuideSeen();
      /* V147 D4: log line carries no instruction. The overlay panel
       * says how to start, and this line outlives the overlay into
       * the opening dialogue, where the old wording read stale. */
      log(b, 'First grid battle at Saltquay Harbor.');
    });
  }

  function finishStart(b) {
    if (!b._startResolve) { return; }
    var resolve = b._startResolve;
    b._startResolve = null;
    b.startOverlay = false;
    b.guideOpen = false;
    b.guideSeen = true;
    persistGuideSeen();
    resolve();
  }

  function advanceStart(b) {
    if (!b._startResolve) { return; }
    if (b.guideOpen) {
      if (b.guidePage < 2) { b.guidePage++; }
      else { finishStart(b); }
      return;
    }
    if (!b.guideSeen) { b.guideOpen = true; b.guidePage = 0; return; }
    finishStart(b);
  }

  function skipGuide(b) { finishStart(b); }

  function deployStart(b) {
    if (b._deployStarted) { return; }
    b._deployStarted = true;
    closeMenu(b);
    if (typeof b._deployResolve === 'function') {
      var r = b._deployResolve;
      b._deployResolve = null;
      r();
    }
  }

  function pointIn(r, px, py) {
    return !!r && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }

  function handleStartTap(b, px, py) {
    if (b.guideOpen) {
      if (pointIn(b._guideNext, px, py)) { advanceStart(b); return; }
      if (pointIn(b._guideSkip, px, py)) { skipGuide(b); return; }
      return;
    }
    if (pointIn(b._startBtn, px, py)) { advanceStart(b); return; }
    if (pointIn(b._howBtn, px, py)) { b.guideOpen = true; b.guidePage = 0; return; }
  }

  function currentPrompt(b) {
    if (!b || b.phase === 'start') { return null; }
    /* V48 L11: the victory and defeat banners carry their own
     * "PRESS ENTER OR TAP TO CONTINUE" (drawn with the banner), so
     * the log strip must not print it a second time. Returning null
     * here leaves exactly one copy, on the banner. The dialogue
     * case below keeps its strip copy: dialogue has no banner. */
    if (b.phase === 'won' || b.phase === 'lost') { return null; }
    if (b.dialogue) { return 'PRESS B OR TAP TO CONTINUE'; }
    switch (b.phase) {
      case 'deploy': return 'TAP A UNIT, THEN A GLOWING LIME TILE';
      case 'turn': {
        if (!b.menu) { return 'PRESS ENTER TO OPEN COMMANDS'; }
        if (b.menu.title === 'Action') {
          /* V63 FIX 2: the Action submenu names its own items. The
           * old line kept naming the command menu (MOVE, ACTION,
           * COMBO, WAIT) while the submenu was open. Labels carry
           * a ' - N MP' cost suffix; strip it, uppercase, join. */
          var names = b.menu.items.map(function (it) {
            return String(it.label || '').split(' - ')[0].toUpperCase();
          });
          var actionPrompt = 'PICK AN ACTION: ' + names.join(', ');
          /* V218: the strip fits about 51 chars at bold 8px and the
           * 8-item action list ran to 84, clipping mid-list at the
           * canvas edge. The ABILITIES panel already names every
           * item, so an overlong list falls back to the instruction. */
          return actionPrompt.length <= 51 ? actionPrompt : 'PICK AN ACTION - B TO GO BACK';
        }
        var cmdNames = b.menu.items.map(function (it) {
          return String(it.label || '').split(' (')[0].split(' - ')[0].toUpperCase();
        });
        return 'PICK A COMMAND: ' + cmdNames.join(', '); /* V192 names Flee too */
      }
      case 'move': return 'PICK A BLUE TILE TO MOVE - B TO CANCEL';
      case 'target': {
        var p = b.pending || {};
        if (p.kind === 'spell') { return 'PICK A RED TILE TO CAST ' + String(p.name || 'SPELL').toUpperCase() + ' - B TO CANCEL'; }
        if (p.kind === 'cure') { return 'PICK AN ALLY TO HEAL OR REVIVE - B TO CANCEL'; }
        if (p.kind === 'combo') { return 'PICK A RED TILE FOR THE COMBO - B TO CANCEL'; }
        return 'PICK A RED TILE TO ATTACK - B TO CANCEL';
      }
      case 'facing': return 'PICK A DIRECTION TO FACE';
      case 'enemy': return 'FOE TURN - WATCH AND WAIT';
      case 'anim': return 'WATCH THE ACTION';
      default: return null;
    }
  }

  /* V35 FIX B2: the cursor/target readout for the log strip. While
   * targeting it answers the three questions the old interface left
   * to guesswork: who is under the cursor, what shape they are in,
   * and what the hit would do. Damage is the same formula
   * dealDamage uses, (base + rand 0-3 - def) times the facing
   * multiplier, shown with "~" because the rand roll is unknown
   * until the hit lands. Spells use their power, attacks use
   * atk + 4, Cure shows the heal after the target's missing HP
   * caps it. A cursor on an empty tile says so plainly instead of
   * leaving the player to wonder why nothing is red. */
  function targetReadout(b) {
    var u = b.active;
    var p = b.pending || {};
    var t = unitAt(b, b.cursor.x, b.cursor.y);
    /* V185: unitAt is alive-only, so a KO ally under the Cure
     * cursor read as empty tile. Mirror the confirm fallback. */
    if (!t && p.kind === 'cure') {
      for (var ki185 = 0; ki185 < b.units.length; ki185++) {
        var ku185 = b.units[ki185];
        if (!ku185.alive && !ku185.offField && ku185.side === 'player' &&
            ku185.x === b.cursor.x && ku185.y === b.cursor.y) { t = ku185; break; }
      }
    }
    if (!t) {
      return { info: 'CURSOR: empty tile',
        pred: p.kind === 'cure' ? 'Move onto an ally to heal.' : 'Move onto a red tile to see the hit.' };
    }
    var info = (t.side === 'enemy' ? 'TARGET: ' : 'CURSOR: ') + t.name + ' - ' + t.kind +
      '  HP ' + Math.max(0, t.hp) + '/' + t.maxHp + '  MP ' + t.mp + '/' + t.mpMax;
    /* The strip fits 51 chars at bold 8px. A long name plus kind
     * overflows it, so drop the kind first, then the MP, rather
     * than let the HP clip off the right edge. */
    if (info.length > 51) {
      info = (t.side === 'enemy' ? 'TARGET: ' : 'CURSOR: ') + t.name +
        '  HP ' + Math.max(0, t.hp) + '/' + t.maxHp + '  MP ' + t.mp + '/' + t.mpMax;
    }
    if (info.length > 51) {
      info = (t.side === 'enemy' ? 'TARGET: ' : 'CURSOR: ') + t.name +
        '  HP ' + Math.max(0, t.hp) + '/' + t.maxHp;
    }
    var pred;
    if (p.kind === 'cure') {
      if (t.side === 'player' && !t.alive) {
        pred = 'Cure revives ' + t.name + ' for ' + Math.min(t.maxHp, p.power * 2) + ' HP.'; /* V190: matches actual restored */
      } else if (t.side === 'player' && t.hp >= t.maxHp) {
        pred = t.name + ' is already at full HP.'; /* V186, was Cure heals ~0 */
      } else if (t.side === 'player') {
        pred = 'Cure heals ' + Math.min(p.power, t.maxHp - t.hp) + ' HP.';
      } else {
        pred = 'Cure only heals allies, not foes.';
      }
    } else if (p.kind === 'combo') {
      if (t.side === 'enemy') {
        pred = 'Combo: ' + (u ? u.name : 'You') + ' strikes, nearby Bondkin join in.';
      } else {
        pred = 'Combo only hits foes.';
      }
    } else if (t.side !== 'enemy') {
      pred = 'Not a foe. Pick a red tile.';
    } else {
      var mult = facingMult(u, t);
      var base = (p.kind === 'spell') ? (p.power || 0) : ((u ? u.atk : 0) + 4);
      var dmg = Math.max(1, Math.round((base - (t.def || 0)) * mult));
      var what = (p.kind === 'spell') ? p.name : 'Attack';
      pred = what + ' hits for ~' + dmg + ' (' + facingLabel(mult) + ')';
      if (dmg >= t.hp) { pred += ' - KNOCKOUT'; }
    }
    return { info: info, pred: pred };
  }

  var GUIDE_PAGES = [
    { step: 'STEP 1 - DEPLOY', lines: ['Tap one of your units, then tap', 'a glowing lime tile to place it.', 'When both are placed, press', 'START BATTLE.'] },
    { step: 'STEP 2 - YOUR TURN', lines: ['Pick Move, Action, Combo or', 'Wait from the menu.', 'Move first, then attack. Or', 'attack first, then move.'] },
    { step: 'STEP 3 - ATTACK', lines: ['Pick Action, then Attack, then', 'tap a red tile.', 'Side hits deal +50%. Back hits', 'deal x2. F changes speed.'] }
  ];

  function drawCentered(ctx, text, cx, y, color, bold, size) {
    ctx.save();
    ctx.font = (bold ? 'bold ' : '') + (size || 8) + 'px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color || '#ffffff';
    ctx.fillText(text, cx, y);
    ctx.restore();
  }

  function drawStartOverlay(ctx, b, now) {
    ctx.save();
    ctx.fillStyle = 'rgba(8,10,18,0.88)';
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
    ctx.fillStyle = '#101826';
    ctx.fillRect(8, 18, 240, 132);
    ctx.strokeStyle = '#ffe98a';
    ctx.lineWidth = 2;
    ctx.strokeRect(8.5, 18.5, 239, 131);
    drawCentered(ctx, 'FIRST GRID BATTLE', 128, 38, '#ffe98a', true, 13);
    drawCentered(ctx, 'Saltquay Harbor - your first group fight', 128, 56, '#ffffff', false, 8);
    /* V43: the prompt fades smoothly between white and gold on a
     * sine instead of snapping color on a 450 ms toggle, and the
     * START button breathes behind its label. */
    var promptMix = 0.5 + 0.5 * Math.sin(now / 450 * Math.PI);
    var promptColor = mixHex('#ffffff', '#ffe98a', promptMix);
    drawCentered(ctx, 'PRESS ENTER OR SPACE TO START', 128, 78, promptColor, true, 10);
    /* START button, tappable. */
    var sb = { x: 58, y: 94, w: 140, h: 22 };
    b._startBtn = sb;
    ctx.save();
    ctx.globalAlpha = 0.10 + 0.08 * Math.sin(now / 400);
    ctx.fillStyle = '#ffe98a';
    ctx.fillRect(sb.x - 3, sb.y - 3, sb.w + 6, sb.h + 6);
    ctx.restore();
    ctx.fillStyle = '#ffe98a';
    ctx.fillRect(sb.x, sb.y, sb.w, sb.h);
    ctx.strokeStyle = '#101030';
    ctx.lineWidth = 1;
    ctx.strokeRect(sb.x + 0.5, sb.y + 0.5, sb.w - 1, sb.h - 1);
    drawCentered(ctx, 'TAP HERE TO START', 128, sb.y + 11, '#101030', true, 9);
    /* HOW TO PLAY button, tappable. */
    var hb = { x: 78, y: 120, w: 100, h: 16 };
    b._howBtn = hb;
    ctx.fillStyle = '#1a2438';
    ctx.fillRect(hb.x, hb.y, hb.w, hb.h);
    ctx.strokeStyle = '#ffe98a';
    ctx.strokeRect(hb.x + 0.5, hb.y + 0.5, hb.w - 1, hb.h - 1);
    drawCentered(ctx, 'HOW TO PLAY', 128, hb.y + 8, '#ffe98a', true, 8);
    /* V22 GRID OVERLAY LINE: the footnote sat at y144, and its
     * descenders dipped onto the panel gold border (bottom edge
     * y149.5, border stroke from y148.5). Buttons moved up (START
     * y96 to y94, HOW TO PLAY y124 to y120) and the footnote to
     * y141, so its descenders end clear of the border with room to
     * spare, and clear of the HOW TO PLAY button above it. */
    /* V147 D4: footnote carries only what the panel does not
     * already say. The old line repeated the start keys a third
     * time; B skipping the guide was the one unique fact, and it
     * used to sit dimmed in the help strip. */
    drawCentered(ctx, 'B skips the guide.', 128, 141, '#a8a8c8', false, 7);
    ctx.restore();
  }

  function drawGuideOverlay(ctx, b, now) {
    var page = GUIDE_PAGES[clamp(b.guidePage, 0, 2)];
    ctx.save();
    ctx.fillStyle = 'rgba(8,10,18,0.88)';
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
    ctx.fillStyle = '#101826';
    ctx.fillRect(8, 18, 240, 132);
    ctx.strokeStyle = '#ffe98a';
    ctx.lineWidth = 2;
    ctx.strokeRect(8.5, 18.5, 239, 131);
    drawCentered(ctx, 'HOW A GRID BATTLE WORKS', 128, 36, '#ffe98a', true, 10);
    drawCentered(ctx, page.step, 128, 54, '#ffffff', true, 9);
    ctx.save();
    ctx.font = '8px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#ffffff';
    for (var i = 0; i < page.lines.length; i++) {
      ctx.fillText(page.lines[i], 128, 66 + i * 11);
    }
    ctx.restore();
    drawCentered(ctx, 'Page ' + (b.guidePage + 1) + ' of 3', 128, 118, '#a8c8e8', false, 8);
    /* NEXT / GOT IT button, tappable. */
    var nb = { x: 168, y: 124, w: 72, h: 18 };
    b._guideNext = nb;
    ctx.fillStyle = '#ffe98a';
    ctx.fillRect(nb.x, nb.y, nb.w, nb.h);
    drawCentered(ctx, b.guidePage < 2 ? 'NEXT' : 'GOT IT', nb.x + nb.w / 2, nb.y + 9, '#101030', true, 9);
    /* SKIP GUIDE button, tappable. */
    var kb = { x: 16, y: 124, w: 72, h: 18 };
    b._guideSkip = kb;
    ctx.fillStyle = '#1a2438';
    ctx.fillRect(kb.x, kb.y, kb.w, kb.h);
    ctx.strokeStyle = '#ffe98a';
    ctx.lineWidth = 1;
    ctx.strokeRect(kb.x + 0.5, kb.y + 0.5, kb.w - 1, kb.h - 1);
    drawCentered(ctx, 'SKIP GUIDE', kb.x + kb.w / 2, kb.y + 9, '#ffe98a', true, 8);
    ctx.restore();
  }

  function drawPromptPill(ctx, b, now) {
    b._deployBtn = null;
    b._promptPill = null;
    if (b.phase === 'deploy') {
      /* V13: gold START BATTLE button in the free band above the
       * field (y 30-46, the field top tile starts at y 50), at the
       * right end of the band so it stays clear of the green deploy
       * zone tiles on the left. The Deployment menu no longer
       * auto-opens, so nothing covers field tiles during deploy. */
      var db = { x: 186, y: 24, w: 66, h: 13 };
      b._deployBtn = db;
      ctx.save();
      ctx.fillStyle = '#ffe98a';
      ctx.fillRect(db.x, db.y, db.w, db.h);
      ctx.strokeStyle = '#101030';
      ctx.lineWidth = 1;
      ctx.strokeRect(db.x + 0.5, db.y + 0.5, db.w - 1, db.h - 1);
      drawCentered(ctx, 'START BATTLE', db.x + db.w / 2, db.y + 7, '#101030', true, 7);
      ctx.restore();
      return;
    }
    /* V52: the prompt pill used to repeat the move/target prompt a
     * second time across the field, under the gold prompt line in
     * the log strip (which itself sat above the same instruction
     * in b.message), so the instruction showed three times at
     * move phase and twice at target phase. The V20 U10 note
     * said the log strip alone did not name the tiles, but
     * currentPrompt does name them, so the pill is now gone for
     * move and target phases and the log-strip prompt is the
     * single copy. The deploy START BATTLE button above is
     * untouched, and b._promptPill stays null, so the tap
     * handler at handleTap falls through to tile handling and
     * the V43 tile-flash wave simply never fires. The blue/red
     * tiles keep their own pulse and markers. */
    return;
  }

  function drawWeather(ctx, b, now) {
    if (b.weather === 'rain') {
      /* V43: rain now falls at varied speeds and lengths with a
       * slight wind slant, and each streak lands as a splash ring
       * on the ground line, so the rain reads as weather instead
       * of 24 identical diagonal lines. */
      ctx.save();
      ctx.strokeStyle = 'rgba(180,200,255,0.7)';
      ctx.lineWidth = 1;
      for (var i = 0; i < 32; i++) {
        var speed = 5 + (i * 3) % 4;
        var len = 6 + (i * 7) % 5;
        var slant = 3 + (i % 3);
        var rx = ((i * 37 + Math.floor(now / 30) * 3) % 270) - 8;
        var ry = (i * 53 + Math.floor(now / 18) * speed) % 150;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - slant, ry + len);
        ctx.stroke();
        /* Splash ring where the streak meets the ground line. */
        var groundY = 140 + (i * 13) % 16;
        if (ry > groundY - 14 && ry <= groundY) {
          ctx.globalAlpha = (1 - (ry - (groundY - 14)) / 14) * 0.6;
          ctx.strokeStyle = 'rgba(200,220,255,0.8)';
          ctx.beginPath();
          ctx.ellipse(rx - slant, groundY, 2 + (ry - (groundY - 14)) * 0.4, 1, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.strokeStyle = 'rgba(180,200,255,0.7)';
        }
      }
      ctx.restore();
      /* Faint mist along the ground under the rain. */
      ctx.save();
      ctx.fillStyle = 'rgba(180,200,255,0.05)';
      ctx.fillRect(0, 132, SCREEN_W, 20);
      ctx.restore();
    } else if (b.weather === 'fog') {
      /* V43: fog is five soft banks drifting at different speeds
       * and directions with breathing alpha and a slow vertical
       * bob, instead of three flat grey bars. */
      ctx.save();
      var banks = [
        { y: 30, rx: 80, ry: 12, sp: 22, a: 0.10, dir: 1 },
        { y: 60, rx: 95, ry: 14, sp: 34, a: 0.12, dir: -1 },
        { y: 90, rx: 70, ry: 10, sp: 18, a: 0.08, dir: 1 },
        { y: 115, rx: 90, ry: 13, sp: 28, a: 0.11, dir: -1 },
        { y: 140, rx: 75, ry: 11, sp: 24, a: 0.09, dir: 1 }
      ];
      banks.forEach(function (bk, bi) {
        var off = ((now / bk.sp) * bk.dir) % 320;
        var bx = off - 32;
        var bobY = Math.sin(now / 900 + bi * 1.3) * 2;
        var breathe = bk.a * (0.75 + 0.25 * Math.sin(now / 700 + bi * 2));
        ctx.fillStyle = 'rgba(200,200,210,' + breathe.toFixed(3) + ')';
        ctx.beginPath(); ctx.ellipse(bx, bk.y + bobY, bk.rx, bk.ry, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(bx + 256, bk.y + bobY, bk.rx, bk.ry, 0, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
    }
  }

  /* V15 MENU STRIP: the menu is a horizontal strip in the
   * help-strip band (y 152-190), never on the field. Layout,
   * all in 256x40: row 0 (cells y 153-171) holds the gold title
   * then the item labels left to right, each in its own button
   * cell (label width plus 6 px padding); items that do not fit
   * wrap to row 1 (cells y 171-189). V35 FIX B2: title bold
   * 10px, items 10px, cells 18px tall with a real border, so
   * every item reads as a button. The selected-item description
   * sits on the last lines in gold 8px when the items took one
   * row (baselines y 180 and y 190); with two rows of items the
   * description lives only in the log strip, which already shows
   * the selected item's description on every frame. A menu with
   * no description shows the control hint instead
   * ("Left/Right pick - Enter select - B back"); the hint also
   * shares the description line, right aligned, when the
   * description is short enough to leave room for it. The
   * selected cell is a gold-bordered blue button; disabled items
   * are grey. drawBottomScreen skips the help strip while a menu
   * is open, so the strip is the only thing in this band. Cells
   * are stored on the menu as _cells for menuHit tap testing.
   * The ov3 menu art is still not drawn under the live items:
   * it carries baked-in menu text of its own. */
  function drawMenu(ctx, m, now) {
    /* V179 FFTA GBA style abilities panel on the right with MP
     * costs, portrait/status already bottom-left on top screen. */
    if (m && m.title === 'Action') {
      /* V191: pin alphabetic baseline. The engine leaves 'top' on
       * this canvas, so the title hung 8px lower and the selected
       * highlight painted over its lower half (ARTI TTIES garble).
       * Panel widened 76 to 84 so Leaf Cut - 8 MP fits inside. */
      ctx.save();
      ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
      /* V216 ABILITIES FIT: panel height follows the row count at
       * 13px rows and every label splits into name plus MP columns,
       * so no row straddles the border and no name is truncated by
       * the panel edge. Action items are capped at 8 upstream. */
      var panelH216 = 22 + m.items.length * 13;
      ctx.fillStyle = 'rgba(24,20,38,0.94)'; ctx.fillRect(164, 34, 88, panelH216);
      ctx.strokeStyle = '#e8c838'; ctx.lineWidth = 1; ctx.strokeRect(164.5, 34.5, 87, panelH216 - 1);
      ctx.font = 'bold 8px monospace'; ctx.fillStyle = '#ffe98a';
      ctx.fillText('ABILITIES', 170, 46);
      m.items.forEach(function(it, ii){
        var yy = 60 + ii*13;
        if (ii === m.sel) { ctx.fillStyle = '#3a5a8a'; ctx.fillRect(168, yy-9, 80, 12); }
        ctx.font = '8px monospace';
        ctx.fillStyle = it.disabled ? '#666a78' : '#ffffff';
        var parts216 = String(it.label).split(' - ');
        var name216 = parts216[0];
        while (name216.length > 3 && ctx.measureText(name216).width > 56) { name216 = name216.slice(0, -1); }
        ctx.fillText(name216, 170, yy);
        if (parts216[1]) {
          ctx.fillStyle = it.disabled ? '#555a66' : '#ffe98a';
          ctx.textAlign = 'right';
          ctx.fillText(parts216[1].replace(' MP', ''), 248, yy);
          ctx.textAlign = 'left';
        }
      });
      ctx.restore();
      /* V192: panel is the only Action item surface. Panel rows
       * are the tap cells; bottom band carries hint only, no
       * duplicate item strip. */
      m._cells = m.items.map(function(it, ii) {
        return { idx: ii, x: 164, y: 51 + ii * 13, w: 88, h: 13 };
      });
      ctx.fillStyle = 'rgba(16,24,38,0.90)';
      ctx.fillRect(0, 164, SCREEN_W, 28);
      ctx.strokeStyle = '#ffe98a'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, 164.5); ctx.lineTo(SCREEN_W, 164.5); ctx.stroke();
      drawText(ctx, m.hint || 'Left/Right pick - Enter select - B back', 6, 182, '#a8c8e8', false, 8);
      return;
    }
    ctx.fillStyle = 'rgba(16,24,38,0.90)';
    ctx.fillRect(0, 164, SCREEN_W, 28);
    ctx.strokeStyle = '#ffe98a';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, 164.5); ctx.lineTo(SCREEN_W, 164.5); ctx.stroke();
    /* V35 FIX B2: the menu grew up inside its own band. The strip
     * stays y 152-190 because the field's bottom-row unit labels
     * sit at y 145-152, so a taller strip would paint over them.
     * Title bold 10px gold, trimmed with "..." past 132 px so at
     * least one item cell fits beside it on row 0. */
    var title = String(m.title || '');
    ctx.save();
    ctx.font = 'bold 10px monospace';
    if (ctx.measureText(title).width > 132) {
      while (title.length > 4 && ctx.measureText(title + '...').width > 132) { title = title.slice(0, -1); }
      title = title + '...';
    }
    var titleW = ctx.measureText(title).width;
    ctx.restore();
    drawText(ctx, title, 6, 176, '#ffe98a', true, 9);
    /* Flow the items left to right after the title, wrapping to
     * a second row when the next cell would pass the right edge.
     * Every menu in the game fits in two rows at 10px with 6 px
     * padding, so the wrap fires at most once. */
    var cells = [];
    var cx = 6 + titleW + 10;
    var cy = 165;
    var rowH = 14;
    ctx.save();
    ctx.font = '10px monospace';
    m.items.forEach(function (item, i) {
      var cw = Math.ceil(ctx.measureText(item.label).width) + 6;
      if (cx + cw > SCREEN_W - 4 && cx > 6 + titleW + 10 && cy === 165) { cx = 6; cy = 179; }
      cells.push({ idx: i, x: cx, y: cy, w: cw, h: rowH });
      cx += cw + 2;
    });
    ctx.restore();
    var twoRows = cy > 165;
    m._cells = cells;
    /* V43: the selected cell is alive now. Its gold border pulses,
     * it pops a pixel wider for 120 ms when the selection lands on
     * it, and a small gold diamond marks its top-right corner, so
     * moving the selection reads as movement instead of a repaint. */
    if (m.sel !== m._lastSel) { m._lastSel = m.sel; m._selT = now; }
    var selAge = (m._selT !== undefined && now !== undefined) ? (now - m._selT) : 9999;
    var selPop = (selAge >= 0 && selAge < 120) ? 1.5 * (1 - selAge / 120) : 0;
    cells.forEach(function (c) {
      var item = m.items[c.idx];
      if (c.idx === m.sel) {
        ctx.save();
        ctx.globalAlpha = 0.7 + 0.3 * Math.sin(now / 250);
        ctx.fillStyle = '#3a5a8a';
        ctx.fillRect(c.x - selPop, c.y - selPop, c.w + selPop * 2, c.h + selPop * 2);
        ctx.strokeStyle = '#ffe98a';
        ctx.lineWidth = 1;
        ctx.strokeRect(c.x + 0.5 - selPop, c.y + 0.5 - selPop, c.w - 1 + selPop * 2, c.h - 1 + selPop * 2);
        ctx.restore();
        ctx.save();
        ctx.globalAlpha = 0.7 + 0.3 * Math.sin(now / 250);
        ctx.fillStyle = '#ffe98a';
        ctx.beginPath();
        ctx.moveTo(c.x + c.w - 3, c.y + 1);
        ctx.lineTo(c.x + c.w - 1, c.y + 3);
        ctx.lineTo(c.x + c.w - 3, c.y + 5);
        ctx.lineTo(c.x + c.w - 5, c.y + 3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(c.x, c.y, c.w, c.h);
        ctx.strokeStyle = '#5a7ab8';
        ctx.lineWidth = 1;
        ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
      }
      drawText(ctx, item.label, c.x + 3, c.y + 11, item.disabled ? '#666a78' : '#ffffff', c.idx === m.sel, 10);
    });
    /* Description of the selected command, gold 8px, wrapped to
     * at most two lines at the strip width. One-row menus get both
     * lines here; two-row menus leave it to the log strip, which
     * already shows the selected item's description. */
    var selItem = m.items[m.sel];
    var hint = m.hint || 'Left/Right pick - Enter select - B back';
    if (selItem && selItem.desc) {
      var descLines = wrapMenuText(ctx, String(selItem.desc), SCREEN_W - 12);
      if (!twoRows) {
        drawText(ctx, descLines[0] || '', 6, 189, '#ffe98a', false, 8);
        if (descLines[1]) { drawText(ctx, descLines[1], 132, 189, '#ffe98a', false, 8); }
      }
      /* Hint shares the first description line, right aligned,
       * when the description leaves room for it. */
      ctx.save();
      ctx.font = '8px monospace';
      var descW = ctx.measureText(descLines[0] || '').width;
      var hintW = ctx.measureText(hint).width;
      ctx.restore();
      if (!twoRows && descW + 8 + hintW < SCREEN_W - 12) {
        ctx.save();
        ctx.font = '8px monospace';
        ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = '#a8c8e8';
        ctx.fillText(hint, SCREEN_W - 6 - hintW, 189);
        ctx.restore();
      }
    } else if (!twoRows) {
      drawText(ctx, hint, 6, 189, '#a8c8e8', false, 8);
    }
  }

  /* V14: word-wrap a menu description to at most two lines at 8px,
   * so a long description reads whole instead of trimming with "...".
   * V23: when words are dropped past the second line, the second
   * line ends with "..." so the cut is visible instead of silent. */
  function wrapMenuText(ctx, text, maxWidth) {
    ctx.save();
    ctx.font = '8px monospace';
    var words = String(text || '').split(' ');
    var lines = [''];
    var dropped = false;
    for (var i = 0; i < words.length; i++) {
      var test = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxWidth && lines[lines.length - 1]) {
        if (lines.length >= 2) { dropped = true; break; }
        lines.push(words[i]);
      } else { lines[lines.length - 1] = test; }
    }
    if (dropped && lines[1]) {
      var tail = lines[1];
      while (tail.length > 0 && ctx.measureText(tail + '...').width > maxWidth) { tail = tail.slice(0, -1); }
      lines[1] = tail + '...';
    }
    ctx.restore();
    return lines;
  }

  /* ------------------------------------------------------------------ */
  /* Input: touch and click on the bottom screen, plus keyboard.         */
  /* ------------------------------------------------------------------ */

  function bindInput(b) {
    var cv = b.bottomCanvas;
    function toGameCoords(ev) {
      var r = cv.getBoundingClientRect();
      var px = (ev.clientX - r.left) * (SCREEN_W / r.width);
      var py = (ev.clientY - r.top) * (SCREEN_H / r.height);
      return { x: px, y: py };
    }
    cv.addEventListener('click', function (ev) {
      var p = toGameCoords(ev);
      handleTap(b, p.x, p.y);
    });
    cv.addEventListener('touchstart', function (ev) {
      ev.preventDefault();
      var t = ev.touches[0];
      var r = cv.getBoundingClientRect();
      handleTap(b, (t.clientX - r.left) * (SCREEN_W / r.width), (t.clientY - r.top) * (SCREEN_H / r.height));
    }, { passive: false });
    /* Fast Forward button lives on the top screen, above the turn
     * order display. One tap cycles the speed. Bound once per canvas
     * element so a later battle reusing the same screen does not
     * stack a second listener and cycle twice per tap. */
    var topCv = b.topCanvas;
    if (topCv && !topCv._fed13SpeedBound) {
      topCv._fed13SpeedBound = true;
      topCv.addEventListener('click', function (ev) {
        var r = topCv.getBoundingClientRect();
        var px = (ev.clientX - r.left) * (SCREEN_W / r.width);
        var py = (ev.clientY - r.top) * (SCREEN_H / r.height);
        if (speedButtonHit(px, py)) { cycleSpeed(currentBattle); }
      });
      topCv.addEventListener('touchstart', function (ev) {
        ev.preventDefault();
        var t = ev.touches[0];
        var r = topCv.getBoundingClientRect();
        var px = (t.clientX - r.left) * (SCREEN_W / r.width);
        var py = (t.clientY - r.top) * (SCREEN_H / r.height);
        if (speedButtonHit(px, py)) { cycleSpeed(currentBattle); }
      }, { passive: false });
    }
    b._keyHandler = function (ev) {
      handleKey(b, ev);
    };
    document.addEventListener('keydown', b._keyHandler);
  }

  function unbindInput(b) {
    if (b._keyHandler) { document.removeEventListener('keydown', b._keyHandler); }
  }

  function handleTap(b, px, py) {
    syncViewAngle(b); /* V187 */
    /* V14 PRESS PROMPTS: a tap on the victory / defeat banner
     * dismisses it. This runs before the ended guard: the banner
     * wait is the only input live after the battle ends. */
    if (b.ended && (b.phase === 'won' || b.phase === 'lost')) { b.endPressed = true; return; }
    if (b.ended) { return; }
    if (b.dialogue) { advanceDialogue(b); return; }
    if (b.phase === 'won' || b.phase === 'lost') { return; }
    /* V11: the start overlay, the deploy START BATTLE button and the
     * prompt pill are tappable before any menu or tile handling. */
    if (b.phase === 'start') { handleStartTap(b, px, py); return; }
    /* V145 D1: a tap is meaningful input, it clears the old refusal.
     * A tap that is itself refused sets a fresh notice below. */
    clearNotice(b);
    if (!b.menu && pointIn(b._rotBtnL, px, py)) { rotateView(b, -1); return; } /* V187 */
    if (!b.menu && pointIn(b._rotBtnR, px, py)) { rotateView(b, 1); return; }
    if (b.phase === 'deploy' && pointIn(b._deployBtn, px, py)) { deployStart(b); return; }
    if ((b.phase === 'move' || b.phase === 'target') && pointIn(b._promptPill, px, py)) {
      b.promptPulse = b.animClock;
      return;
    }
    if (b.menu) {
      var idx = menuHit(b, px, py);
      if (idx >= 0) { runMenuItem(b, idx); return; }
    }
    var fx = FIELD_FX + (px - FIELD_CX) / FIELD_SCALE;
    var fy = FIELD_FY + (py - FIELD_CY) / FIELD_SCALE;
    var tile = screenToTile(fx, fy);
    if (!tile) {
      /* V191: sprite-body tap above every diamond still selects
       * in deploy (sprite stands above its tile). */
      if (b.phase === 'deploy' && !b.selectedDeploy) {
        var nb191 = null, nd191 = 1e9;
        b.units.forEach(function (cu) {
          if (!cu.alive || cu.offField || cu.side !== 'player') { return; }
          var cp191 = tileToScreen(cu.x, cu.y);
          var dx191 = Math.abs(fx - cp191.x), dy191 = fy - (cp191.y + 8);
          if (dx191 <= 13 && dy191 >= -30 && dy191 <= 8) {
            var d191 = dx191 + Math.abs(dy191 + 11);
            if (d191 < nd191) { nd191 = d191; nb191 = cu; }
          }
        });
        if (nb191) {
          b.cursor = { x: nb191.x, y: nb191.y };
          b.selectedDeploy = nb191;
          log(b, nb191.name + ': pick a glowing lime tile.');
        }
      }
      return;
    }
    b.cursor = tile;
    if (b.phase === 'deploy') {
      var sel = b.selectedDeploy;
      if (sel) {
        var occupant = unitAt(b, tile.x, tile.y);
        if (occupant && occupant.id === sel.id) {
          b.selectedDeploy = null;
          log(b, sel.name + ' stays put.');
        } else if (tile.x > 1) {
          refuse(b, 'Deploy on a glowing lime outlined tile.');
        } else if (occupant) {
          refuse(b, 'That deploy tile is occupied.');
        } else if (tile.x <= 1 && !occupant) {
          sel.x = tile.x; sel.y = tile.y;
          var p = tileToScreen(tile.x, tile.y);
          sel.px = p.x; sel.py = p.y;
          /* V43: placing a unit replays its enter drop on the new
           * tile, with a ring and dust when it lands, so deployment
           * feels like placing a piece instead of teleporting one. */
          sel.enterT = b.animClock;
          sel._landed = false;
          addRing(b, p.x, p.y + 2, '#3ac84a', 22, 500);
          b.selectedDeploy = null;
          log(b, sel.name + ' placed.');
        }
      } else {
        var u = unitAt(b, tile.x, tile.y);
        if (!u || u.side !== 'player') {
          /* V191: sprite-body snap. The sprite stands above its
           * tile center, so a tap on the body mapped to the tile
           * behind and refused. Nearest player sprite box wins. */
          var best191 = null, bestD191 = 1e9;
          b.units.forEach(function (cu) {
            if (!cu.alive || cu.offField || cu.side !== 'player') { return; }
            var cp191 = tileToScreen(cu.x, cu.y);
            var dx191 = Math.abs(fx - cp191.x), dy191 = fy - (cp191.y + 8);
            if (dx191 <= 13 && dy191 >= -30 && dy191 <= 8) {
              var d191 = dx191 + Math.abs(dy191 + 11);
              if (d191 < bestD191) { bestD191 = d191; best191 = cu; }
            }
          });
          if (best191) { u = best191; b.cursor = { x: u.x, y: u.y }; }
        }
        if (u && u.side === 'player') { b.selectedDeploy = u; log(b, u.name + ': pick a glowing lime tile.'); }
        else { refuse(b, 'Tap one of your units first.'); }
      }
      return;
    }
    if (b.phase === 'move') {
      var ok = b.moveTiles.some(function (t) { return t.x === tile.x && t.y === tile.y; });
      if (ok) { doMove(b, b.active, tile.x, tile.y); }
      else { refuse(b, 'Step to a blue tile.'); }
      return;
    }
    if (b.phase === 'target') {
      var hit = b.targetTiles.some(function (t) { return t.x === tile.x && t.y === tile.y; });
      if (!hit) {
        refuse(b, (b.pending && b.pending.kind === 'cure') ? 'Pick an ally to heal.' : 'Pick a red tile.');
        return;
      }
      var target = unitAt(b, tile.x, tile.y);
      if (!target && b.pending && b.pending.kind === 'cure') {
        /* V183: unitAt is alive-only, so confirming Cure on a KO
         * ally silently did nothing and lawless death applied.
         * Mirror the startTargeting KO fallback here. */
        for (var ci = 0; ci < b.units.length; ci++) {
          var cu = b.units[ci];
          if (!cu.alive && !cu.offField && cu.side === 'player' && cu.x === tile.x && cu.y === tile.y) { target = cu; break; }
        }
      }
      if (!target) { return; }
      /* V201: Cure on a living full-HP ally refuses before any
       * mutation, no MP or action loss, stay in targeting so a
       * wounded or KO ally can still be picked. KO falls through
       * to the revive branch in doCure. */
      if (b.pending && b.pending.kind === 'cure' && target.alive && target.hp >= target.maxHp) {
        refuse(b, 'Already at full HP. Pick another ally.');
        return;
      }
      var unit = b.active;
      var pending = b.pending;
      if (pending.kind === 'attack') { doAttack(b, unit, target); }
      else if (pending.kind === 'spell') { doSpell(b, unit, target, pending); }
      else if (pending.kind === 'cure') { doCure(b, unit, target, pending); }
      else if (pending.kind === 'combo') { doCombo(b, unit, target); }
      return;
    }
    if (b.phase === 'turn') {
      var tapped = unitAt(b, tile.x, tile.y);
      if (tapped && b.active && tapped.id === b.active.id) { openCommandMenu(b, b.active); }
    }
  }

  function handleKey(b, ev) {
    syncViewAngle(b); /* V187 */
    /* V14 PRESS PROMPTS: a confirm key on the victory / defeat
     * banner dismisses it. This runs before the ended guard. */
    /* V48 M9: Z is a confirm key on the grid, like Enter, Space
     * and A. The engine maps KeyZ to press('confirm'), but on a
     * delegated grid screen a real keyboard press stops in press()
     * and only reaches the grid through this listener, so every
     * confirm branch here takes 'z' and 'Z' too. */
    if (b.ended && (b.phase === 'won' || b.phase === 'lost')) {
      var k0 = ev.key;
      if (k0 === 'Enter' || k0 === ' ' || k0 === 'a' || k0 === 'A' || k0 === 'z' || k0 === 'Z') { b.endPressed = true; gridSfx('confirm'); }
      return;
    }
    if (b.ended) { return; }
    var k = ev.key;
    if (k === 'f' || k === 'F') { cycleSpeed(b); return; }
    if (k === 'q' || k === 'Q') { rotateView(b, -1); return; } /* V187 */
    if (k === 'e' || k === 'E') { rotateView(b, 1); return; }
    /* V107 B-ADVANCE: B advances grid dialogue text, one tap per
     * line. A (Enter, Space, A, Z) does nothing while the dialogue
     * is showing: it only confirms unit facing and commands, never
     * plain text. */
    if (b.dialogue) {
      if (k === 'b' || k === 'B') { gridSfx('confirm'); advanceDialogue(b); }
      return;
    }
    if (b.phase === 'won' || b.phase === 'lost') { return; }
    /* V11: on the start overlay, Enter, Space and A advance (into the
     * guide the first time, straight into battle after that) and
     * Escape / B skips the guide and starts the battle. */
    if (b.phase === 'start') {
      if (k === 'Enter' || k === ' ' || k === 'a' || k === 'A' || k === 'z' || k === 'Z') { gridSfx('confirm'); advanceStart(b); }
      else if (k === 'Escape' || k === 'b' || k === 'B') { gridSfx('cancel'); skipGuide(b); }
      return;
    }
    /* V145 D1: meaningful keys clear the refusal notice. */
    if (k === 'Escape' || k === 'b' || k === 'B' || k === 'Enter' || k === ' ' ||
        k === 'a' || k === 'A' || k === 'z' || k === 'Z' ||
        k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown' ||
        (k >= '1' && k <= '9')) { clearNotice(b); }
    if (b.menu && (k >= '1' && k <= '9')) {
      var idx = parseInt(k, 10) - 1;
      runMenuItem(b, idx);
      return;
    }
    if (k === 'Escape' || k === 'b' || k === 'B') {
      /* V145 D3: B truly goes back where it safely can, on the
       * keyboard too (it was a no-op in every menu here). Action
       * returns to Command; Command closes to the field (Enter, X
       * or tapping the unit reopens it, same as X already did);
       * Deployment closes to the deploy field. Facing and the
       * asks-to-join choice stay final, and their hints no longer
       * promise B. */
      if (b.menu) {
        if (b.menu.title === 'Action' && b.active) { gridSfx('cancel'); openCommandMenu(b, b.active); }
        else if (b.menu.title === 'Deployment') { gridSfx('cancel'); closeMenu(b); }
        else if (b.phase === 'turn' && / - Command$/.test(b.menu.title)) { gridSfx('cancel'); closeMenu(b); }
      }
      else if (b.phase === 'move' || b.phase === 'target' || b.phase === 'deploy') { gridSfx('cancel'); cancelToMenu(b); }
      return;
    }
    if (k === 'Enter' || k === ' ' || k === 'a' || k === 'A' || k === 'z' || k === 'Z') {
      /* V15 MENU STRIP: with a menu open, confirm runs the
       * selected item instead of reopening the command menu. */
      if (b.menu) { runMenuItem(b, (typeof b.menu.sel === 'number') ? b.menu.sel : 0); return; }
      gridSfx('confirm');
      if (b.phase === 'turn' && b.active) { openCommandMenu(b, b.active); }
      else if (b.phase === 'deploy') { deployStart(b); }
      else if (b.phase === 'move' || b.phase === 'target') {
        var p = tileToScreen(b.cursor.x, b.cursor.y);
        /* V183: handleTap expects screen coords and inverse-scales;
         * tileToScreen is field space, so forward-transform first
         * or confirm lands about one tile up-left of the cursor.
         * V196: tileToScreen returns the diamond TOP VERTEX; confirm
         * must feed the tile CENTER (p.y + TILE_H/2), same point a
         * touch center tap picks. The top vertex sits on its own
         * diamond boundary (distance 1.0), so on a tile raised above
         * the screen-behind neighbor, nearest-center picking stole
         * the confirm to that neighbor at every rotation angle. */
        handleTap(b, FIELD_CX + (p.x - FIELD_FX) * FIELD_SCALE,
                     FIELD_CY + (p.y + TILE_H / 2 - FIELD_FY) * FIELD_SCALE);
      }
      return;
    }
    var dx = 0, dy = 0;
    if (k === 'ArrowLeft') { dx = -1; }
    else if (k === 'ArrowRight') { dx = 1; }
    else if (k === 'ArrowUp') { dy = -1; }
    else if (k === 'ArrowDown') { dy = 1; }
    else { return; }
    /* V15 MENU STRIP: with a menu open the arrows move the menu
     * selection (left/up back, right/down forward) instead of
     * the field cursor, so the horizontal strip is keyboard
     * drivable. The on-screen D-pad does the same in
     * handlePress. */
    if (b.menu) {
      moveMenuSel(b, (dx === 1 || dy === 1) ? 1 : -1);
      ev.preventDefault();
      return;
    }
    var ld187 = screenDeltaToLogical(dx, dy); /* V187 screen-relative cursor */
    b.cursor = {
      x: clamp(b.cursor.x + ld187.x, 0, GRID_N - 1),
      y: clamp(b.cursor.y + ld187.y, 0, GRID_N - 1)
    };
    ev.preventDefault();
  }

  /* ------------------------------------------------------------------ */
  /* On-screen controls: FED13.grid.press(action).                       */
  /* The engine forwards FED13.press to the active module, and the      */
  /* on-screen D-pad and A/B/X/START buttons in index.html call         */
  /* FED13.press with logical names: up, down, left, right, confirm,    */
  /* cancel, menu, start. The grid keyboard handler above only listens */
  /* to the real keyboard, so these buttons did nothing on the grid     */
  /* screen. This entry mirrors that handler without changing it:       */
  /* D-pad moves the cursor, A/confirm selects, B/cancel goes back,     */
  /* X opens or closes a menu, START acts as confirm. When a menu is    */
  /* open the D-pad moves the menu selection instead, so the on-screen   */
  /* buttons can drive the Move/Action/Combo/Wait menus, the facing     */
  /* choice, deployment and the asking scene with no digit keys.        */
  /* ------------------------------------------------------------------ */

  var currentBattle = null;

  function normalizeAction(action) {
    if (action === ' ') { return 'confirm'; }
    if (action === null || action === undefined) { return null; }
    var a = String(action).trim().toLowerCase();
    if (a === 'arrowup') { return 'up'; }
    if (a === 'arrowdown') { return 'down'; }
    if (a === 'arrowleft') { return 'left'; }
    if (a === 'arrowright') { return 'right'; }
    if (a === 'a' || a === 'enter' || a === 'z') { return 'confirm'; }
    if (a === 'b' || a === 'escape' || a === 'esc') { return 'cancel'; }
    if (a === 'speed' || a === 'ff' || a === 'fastforward' || a === 'fast-forward') { return 'speed'; }
    if (a === 'q' || a === 'rotate-left' || a === 'rotateleft') { return 'rotate-left'; } /* V187 */
    if (a === 'e' || a === 'rotate-right' || a === 'rotateright') { return 'rotate-right'; }
    if (a === 'x') { return 'menu'; }
    if (a === 'up' || a === 'down' || a === 'left' || a === 'right' ||
        a === 'confirm' || a === 'cancel' || a === 'menu' || a === 'start' ||
        a === 'rotate-left' || a === 'rotate-right') { return a; } /* V187 */
    return null;
  }

  function moveMenuSel(b, delta) {
    var m = b.menu;
    if (!m || !m.items || !m.items.length) { return; }
    var n = m.items.length;
    var idx = (typeof m.sel === 'number') ? m.sel : 0;
    for (var step = 0; step < n; step++) {
      idx = ((idx + delta) % n + n) % n;
      if (!m.items[idx].disabled) { m.sel = idx; gridSfx('menu-move'); return; }
    }
  }

  function reopenDeployMenu(b) {
    if (typeof b._deployResolve !== 'function') { return; }
    var resolve = b._deployResolve;
    openMenu(b, 'Deployment', [
      { label: 'Start Battle', run: function () { resolve(); } }
    ]);
  }

  function cancelToMenu(b) {
    /* V20 U7: cancelling out of move or targeting clears the range
     * tiles and the pending action, then reopens the command menu.
     * The log-strip prompt is reset by the menu itself: while a
     * menu is open the strip shows the selected item's description
     * (see drawBottomScreen, V20 U9), so the stale "pick a blue
     * tile" line can never survive a cancel. */
    if (b.phase === 'move') {
      b.phase = 'turn'; b.moveTiles = []; b.pending = null;
      if (b.active) { openCommandMenu(b, b.active); }
    } else if (b.phase === 'target') {
      /* V145 D3: Combo is picked from Command, so B returns there;
       * Attack and Arts are picked from Action, so B returns there. */
      var wasCombo = !!(b.pending && b.pending.kind === 'combo');
      b.phase = 'turn'; b.targetTiles = []; b.pending = null;
      if (b.active) { if (wasCombo) { openCommandMenu(b, b.active); } else { openActionMenu(b, b.active); } }
    } else if (b.phase === 'deploy' && b.selectedDeploy) {
      b.selectedDeploy = null;
      log(b, 'Pick cleared. Tap a unit to place it.');
    }
  }

  function handlePress(b, action) {
    if (!b) { return; }
    syncViewAngle(b); /* V187 */
    action = normalizeAction(action);
    if (!action) { return; }
    /* V14 PRESS PROMPTS: a confirm or START press on the victory /
     * defeat banner dismisses it. This runs before the ended guard:
     * the banner wait is the only input live after the battle ends. */
    if (b.ended && (b.phase === 'won' || b.phase === 'lost')) {
      if (action === 'confirm' || action === 'start') { b.endPressed = true; gridSfx('confirm'); }
      return;
    }
    if (b.ended) { return; }
    if (action === 'speed') { cycleSpeed(b); return; }
    if (action === 'rotate-left') { rotateView(b, -1); return; } /* V187 */
    if (action === 'rotate-right') { rotateView(b, 1); return; }
    /* V33: a confirm press during the trial title card skips the
     * hold (the card itself still shows for the press). */
    if (b.trialCardAt && (action === 'confirm' || action === 'start')) { b.trialCardSkip = true; return; }
    /* V107 B-ADVANCE: the touch B button (cancel) advances grid
     * dialogue text, one tap per line. A (confirm / START) does
     * nothing while the dialogue is showing: it only confirms unit
     * facing and commands, never plain text. */
    if (b.dialogue) {
      if (action === 'cancel') { gridSfx('confirm'); advanceDialogue(b); }
      return;
    }
    /* V11: on the start overlay, confirm / START advances (into the
     * guide the first time, straight into battle after that) and
     * cancel skips the guide and starts the battle. */
    if (b.phase === 'start') {
      if (action === 'confirm' || action === 'start') { gridSfx('confirm'); advanceStart(b); }
      else if (action === 'cancel') { gridSfx('cancel'); skipGuide(b); }
      return;
    }
    if (b.phase === 'won' || b.phase === 'lost') { return; }
    /* V145 D1: any control press is meaningful input and clears the
     * refusal notice; a press that is itself refused sets a new one. */
    clearNotice(b);
    if (b.menu) {
      if (action === 'up') { moveMenuSel(b, -1); }
      else if (action === 'down') { moveMenuSel(b, 1); }
      /* V15 MENU STRIP: left and right move the selection too,
       * so the horizontal strip is D-pad drivable both ways. */
      else if (action === 'left') { moveMenuSel(b, -1); }
      else if (action === 'right') { moveMenuSel(b, 1); }
      else if (action === 'confirm' || action === 'start') {
        runMenuItem(b, (typeof b.menu.sel === 'number') ? b.menu.sel : 0);
      }
      else if (action === 'cancel') {
        /* V145 D3: same B-back contract as the keyboard handler. */
        if (b.menu.title === 'Action' && b.active) { gridSfx('cancel'); openCommandMenu(b, b.active); }
        else if (b.menu.title === 'Deployment') { gridSfx('cancel'); closeMenu(b); }
        else if (b.phase === 'turn' && / - Command$/.test(b.menu.title)) { gridSfx('cancel'); closeMenu(b); }
      }
      else if (action === 'menu') {
        if (b.menu.title === 'Deployment') { gridSfx('cancel'); closeMenu(b); }
        else if (b.menu.title === 'Action' && b.active) { gridSfx('cancel'); openCommandMenu(b, b.active); }
        else if (b.phase === 'turn') { gridSfx('cancel'); closeMenu(b); }
      }
      return;
    }
    if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
      var dx = 0, dy = 0;
      if (action === 'left') { dx = -1; }
      else if (action === 'right') { dx = 1; }
      else if (action === 'up') { dy = -1; }
      else if (action === 'down') { dy = 1; }
      var ldP187 = screenDeltaToLogical(dx, dy); /* V187 */
      b.cursor = {
        x: clamp(b.cursor.x + ldP187.x, 0, GRID_N - 1),
        y: clamp(b.cursor.y + ldP187.y, 0, GRID_N - 1)
      };
      return;
    }
    if (action === 'confirm' || action === 'start') {
      gridSfx('confirm');
      if (b.phase === 'turn' && b.active) { openCommandMenu(b, b.active); }
      else if (b.phase === 'deploy') { deployStart(b); }
      else if (b.phase === 'move' || b.phase === 'target') {
        var p = tileToScreen(b.cursor.x, b.cursor.y);
        /* V183: handleTap expects screen coords and inverse-scales;
         * tileToScreen is field space, so forward-transform first
         * or confirm lands about one tile up-left of the cursor.
         * V196: tileToScreen returns the diamond TOP VERTEX; confirm
         * must feed the tile CENTER (p.y + TILE_H/2), same point a
         * touch center tap picks. The top vertex sits on its own
         * diamond boundary (distance 1.0), so on a tile raised above
         * the screen-behind neighbor, nearest-center picking stole
         * the confirm to that neighbor at every rotation angle. */
        handleTap(b, FIELD_CX + (p.x - FIELD_FX) * FIELD_SCALE,
                     FIELD_CY + (p.y + TILE_H / 2 - FIELD_FY) * FIELD_SCALE);
      }
      return;
    }
    if (action === 'cancel') { gridSfx('cancel'); cancelToMenu(b); return; }
    if (action === 'menu') {
      if (b.phase === 'deploy') { reopenDeployMenu(b); }
      else if (b.phase === 'turn' && b.active) { openCommandMenu(b, b.active); }
      else if (b.phase === 'move' || b.phase === 'target') { gridSfx('cancel'); cancelToMenu(b); }
      return;
    }
  }

  function gridPress(action) {
    if (currentBattle) { handlePress(currentBattle, action); }
    else if (normalizeAction(action) === 'speed') { cycleSpeed(null); }
  }

  function gridIsActive() {
    return !!currentBattle && !currentBattle.ended;
  }

  /* ------------------------------------------------------------------ */
  /* Deployment phase                                                    */
  /* ------------------------------------------------------------------ */

  function runDeployment(b) {
    return new Promise(function (resolve) {
      b.phase = 'deploy';
      var players = aliveUnits(b, 'player');
      /* V35 FIX B3: trial deploy spots are spread to opposite ends
       * of the near edge, (0,1) and (0,5), matching the entrance
       * walk-in. Every other battle keeps the old (0,1) and (1,3)
       * pairing. Both trial spots sit inside the green deploy zone
       * (x <= 1), so the player can still move them by hand. */
      var trialSpots = (b.cfg && b.cfg.trialBattle) ? [{ x: 0, y: 1 }, { x: 0, y: 5 }] : null;
      players.forEach(function (u, i) {
        if (!u.offField) {
          if (trialSpots && trialSpots[i]) {
            u.x = trialSpots[i].x;
            u.y = trialSpots[i].y;
          } else {
            var spots187 = [{x:0,y:1},{x:0,y:5},{x:1,y:3},{x:1,y:0},{x:0,y:3},{x:1,y:5}]; /* distinct screen-x, no stack */
            var sp187 = spots187[i % spots187.length];
            u.x = sp187.x; u.y = sp187.y; /* V187 spread deploy */
          }
          var p = tileToScreen(u.x, u.y);
          u.px = p.x; u.py = p.y;
          /* V9: deployment is when the player first sees the field,
           * so the enter animation replays here. */
          u.enterT = b.animClock;
        }
      });
      /* V12: short enough to fit the one-line log slot under the gold
       * prompt, so the deploy line no longer cuts off at the edge.
       * V13: no auto-opened Deployment menu here. The menu is 104
       * wide and bottom anchored, so open it covered the
       * bottom-right field tiles, and the gold START BATTLE button
       * in the free band above the field is the deploy control.
       * X reopens the menu on demand (reopenDeployMenu).
       * V20 U5: the deploy instruction lives once, in the gold
       * header prompt ("TAP A UNIT, THEN A GREEN TILE"). This
       * log line used to repeat it word for word, and the help
       * strip did too, so the same instruction showed three
       * times. This line now says what comes next instead. */
      log(b, 'Place your units, then press START BATTLE.');
      b._deployResolve = resolve;
      b._deployStarted = false;
    });
  }

  /* ------------------------------------------------------------------ */
  /* First grid battle script, story Part 6.                             */
  /* The arc Bondkin steps in beside the hatched Wildlife, fights, then */
  /* asks to join the party. Bondkin ask to join. The trainer never      */
  /* hunts them.                                                         */
  /* ------------------------------------------------------------------ */

  async function runFirstGridScript(b) {
    var r = b.roster;
    if (!r) { return; }
    var blood = BLOODLINES[r.bondkin.bloodline] || BLOODLINES.elf;
    var w = r.wildlife;
    var k = r.bondkin;
    await showDialogue(b, [
      { speaker: 'Saltquay Harbor', text: 'Dawn at the harbor gate. Saltwake thugs block the road to the guild hall.' },
      { speaker: w.name, text: 'Your hatched Wildlife steps forward, ready for its first group battle.' },
      { speaker: k.name, text: 'Hold on. You will not face them alone.' },
      { speaker: k.name, text: 'I am ' + k.name + ', ' + blood.name + ' of Saltquay. My Totem Spirit is the ' + blood.totem + '. Let me lend a hand.' },
      { speaker: 'Saltwake Cutthroat', text: 'Two against two? That still favors us.' }
    ]);
    /* The arc Bondkin steps in beside the Wildlife. */
    k.offField = false;
    k.x = w.x;
    k.y = clamp(w.y + 1, 0, GRID_N - 1);
    if (unitAt(b, k.x, k.y) && k.y > 0) { k.y = w.y - 1; }
    var p = tileToScreen(k.x, k.y);
    k.px = p.x; k.py = p.y;
    /* V43: the step-in lands with a ring and dust as well as the
     * sparkle, so the Bondkin arrives instead of appearing. */
    addRing(b, p.x, p.y + 2, '#3a7ae8', 24, 500);
    addDust(b, p.x, p.y + 2, 4, '#c8b89a');
    addEffect(b, 'fx_sparkle', k, 56);
    log(b, k.name + ' steps in beside ' + w.name + '.');
    await sleepScaled(b, 700);
  }

  /* V14 TRIAL RUNNER: Trial Battle 1 opens with a short Maren
   * briefing before deploy, so the trial reads as a trial and not
   * a bare grid battle. Maren stays at 60 HP on the harbor map;
   * the trial itself is unchanged. The dialogue carries its own
   * PRESS ENTER OR TAP TO CONTINUE prompt. */
  async function runTrialBriefing(b) {
    await showDialogue(b, [
      (b.cfg && b.cfg.trialNumber===2) ? { speaker: 'Aldous Vex', text: 'You are not on the schedule. The Bronzeguard will correct the calendar.' } : { speaker: 'Maren Saltwright', text: 'One year ago I broke your defense line without trying. Today you come back with a Wildlife and a Bondkin at your side.' },
      { speaker: 'You', text: 'This time I am not the last one standing alone.' },
      /* V219 DRAFT hint: Trial 2 only wins by kiting in play, and
       * nothing in game said so. Shown every attempt, pre-deploy. */
      (b.cfg && b.cfg.trialNumber===2) ? { speaker: 'You', text: 'Do not trade blows in the middle. Draw one Bronzeguard out, hit its side or back, then step away before Aldous answers.' } : { speaker: 'You', text: 'Side and back hits land harder. Keep moving.' },
      (b.cfg && b.cfg.trialNumber===2) ? { speaker: 'Aldous Vex', text: 'Trial Battle 2. Break my formation, and the schedule breaks with me.' } : { speaker: 'Maren Saltwright', text: 'Then show me. Trial Battle 1. Beat me, and the harbor Hollow pen breaks with me.' }
    ]);
    log(b, (b.cfg&&b.cfg.trialNumber===2)?'Trial Battle 2. Aldous Vex and the Bronzeguard hold formation.':'Trial Battle 1. Maren Saltwright stands alone.');
  }

  /* V33 TRIAL ENTRANCE: Maren and the party walk in, reusing the
   * cold open grid pattern (sparkle burst plus 700 ms hold), then a
   * 1200 ms title card. Runs before deployment and never changes
   * deployment positions. The bounty is presentation only here: it
   * still lands only on the trial-result win dismiss in the engine. */
  async function runTrialEntrance(b) {
    var r = b.roster;
    if (!r) { await runTrialBriefing(b); return; }
    var maren = r.maren || null;
    var w = r.wildlife || null;
    var k = r.bondkin || null;
    if (!maren) {
      b.units.forEach(function (u) { if (u.name === 'Maren Saltwright') { maren = u; } });
    }
    await showDialogue(b, [
      (b.cfg && b.cfg.trialNumber===2) ? { speaker: 'Aldous Vex', text: 'You are not on the schedule. The Bronzeguard will correct the calendar.' } : { speaker: 'Maren Saltwright', text: 'One year ago I broke your defense line without trying. Today you come back with ' + (k ? 'a Wildlife and a Bondkin at your side.' : 'only your Wildlife at your side.') }
    ]);
    if (maren) {
      /* V216: Aldous has no sheet of his own and must not wear
       * Maren art. Only the Trial 1 boss gets the Maren sheet. */
      if (!maren.sheet && !(b.cfg && b.cfg.trialNumber===2)) { maren.sheet = ENEMIES.maren.sheet; maren.sheetImg = loadSheet(ENEMIES.maren.sheet); }
      maren.offField = false;
      maren.x = GRID_N - 1;
      maren.y = 2;
      maren.facing = DIR.LEFT;
      var p = tileToScreen(maren.x, maren.y);
      maren.px = p.x; maren.py = p.y;
      /* V43: Maren lands with a ring and a dust burst, so her
       * step onto the field reads as an arrival, not a spawn. */
      addRing(b, p.x, p.y + 2, '#ff6a5a', 30, 600);
      addDust(b, p.x, p.y + 2, 5, '#c8b89a');
      addEffect(b, 'fx_sparkle', maren, 56);
      log(b, (b.cfg && b.cfg.trialNumber===2) ? 'Aldous Vex steps onto the Charter Dais.' : 'Maren Saltwright steps onto the far edge of the field.');
      await sleepScaled(b, 700);
    }
    /* V216 BRONZEGUARDS: the rest of the foe roster steps in with
     * the boss. Before, only the boss cleared offField, so both
     * Bronzeguards stayed phantom: invisible, untargetable, no
     * turns, and victory fired on the boss KO alone. */
    if (r.foes) {
      var guardStepped = false;
      r.foes.forEach(function (foe) {
        if (foe === maren || !foe.offField) { return; }
        foe.offField = false;
        foe.facing = DIR.LEFT;
        var fp = tileToScreen(foe.x, foe.y);
        foe.px = fp.x; foe.py = fp.y;
        addRing(b, fp.x, fp.y + 2, '#e8c838', 24, 500);
        addDust(b, fp.x, fp.y + 2, 4, '#c8b89a');
        addEffect(b, 'fx_sparkle', foe, 56);
        guardStepped = true;
      });
      if (guardStepped) {
        log(b, 'The Bronzeguard close formation around the dais.');
        await sleepScaled(b, 700);
      }
    }
    /* Party walk-in: Wildlife and Bondkin step in beside the player
     * from the near edge, same burst at smaller size. V35 FIX B3:
     * they walk straight to their spread deploy spots (0,1) and
     * (0,5), the same tiles runDeployment places them on, so there
     * is no snap between the entrance and deployment. V43: they
     * step in one at a time, 150 ms apart, each with its own ring
     * and dust, instead of appearing together. */
    if (w) {
      w.offField = false;
      w.x = 0; w.y = 1; w.facing = DIR.RIGHT;
      var wp = tileToScreen(w.x, w.y);
      w.px = wp.x; w.py = wp.y;
      addRing(b, wp.x, wp.y + 2, '#3a7ae8', 22, 500);
      addDust(b, wp.x, wp.y + 2, 4, '#c8b89a');
      addEffect(b, 'fx_sparkle', w, 40);
      await sleepScaled(b, 150);
    }
    if (k) {
      k.offField = false;
      k.x = 0; k.y = 5; k.facing = DIR.RIGHT;
      var kp = tileToScreen(k.x, k.y);
      k.px = kp.x; k.py = kp.y;
      addRing(b, kp.x, kp.y + 2, '#3a7ae8', 22, 500);
      addDust(b, kp.x, kp.y + 2, 4, '#c8b89a');
      addEffect(b, 'fx_sparkle', k, 40);
    }
    if (w || k) {
      /* V58 S1: a solo trial steps in one Wildlife, no Bondkin. */
      log(b, k ? 'Your Wildlife and Bondkin step in beside you.' : 'Your Wildlife steps in beside you.');
      await sleepScaled(b, 700);
    }
    await showDialogue(b, [
      { speaker: 'You', text: 'This time I am not the last one standing alone.' },
      /* V219 DRAFT hint: Trial 2 only wins by kiting in play, and
       * nothing in game said so. Shown every attempt, pre-deploy. */
      (b.cfg && b.cfg.trialNumber===2) ? { speaker: 'You', text: 'Do not trade blows in the middle. Draw one Bronzeguard out, hit its side or back, then step away before Aldous answers.' } : { speaker: 'You', text: 'Side and back hits land harder. Keep moving.' },
      (b.cfg && b.cfg.trialNumber===2) ? { speaker: 'Aldous Vex', text: 'Trial Battle 2. Break my formation, and the schedule breaks with me.' } : { speaker: 'Maren Saltwright', text: 'Then show me. Trial Battle 1. Beat me, and the harbor Hollow pen breaks with me.' }
    ]);
    /* Camera punch and shake on the challenge line. */
    if (maren) {
      setCamPan(b, maren);
      triggerShake(b, 3, 260);
      addEffect(b, 'fx_sparkle', maren, 72);
    }
    log(b, (b.cfg && b.cfg.trialNumber===2) ? 'Trial Battle 2. Aldous Vex and the Bronzeguard hold formation.' : 'Trial Battle 1. Maren Saltwright stands alone.');
    /* Title card: 1200 ms over a dimmed field, A skips the hold
     * but not the card. Scaled by sleepScaled, so Fast Forward
     * speeds it like every other grid timing. */
    b.trialCardAt = Date.now();
    b.trialCardUntil = Date.now() + scaledSleepMs(1200, speedOf(b));
    b.trialCardSkip = false;
    while (Date.now() < b.trialCardUntil && !b.trialCardSkip) { await sleepScaled(b, 100); }
    b.trialCardAt = 0;
    b.trialCardSkip = false;
  }

  /* COLD OPEN POLISH: Maren entrance staging on the grid. Only runs
   * when config.coldOpen is set. Maren speaks her two entrance
   * lines, then steps onto the far edge of the field with a sparkle
   * burst, on her grid sheet g_maren.png. The scripted loss itself
   * lives in the 1v1 cold open battle, not here. */
  var COLD_OPEN_STAGING = {
    banner: 'assets/map_realm.png',
    portrait: 'assets/p_maren.png',
    battleSprite: 'assets/b_maren_front.png',
    gridSprite: 'assets/g_maren.png',
    entranceLines: [
      { speaker: 'Maren Saltwright', text: 'So this is Earth. Small skies. Loud little defenders. I had heard so much more.' },
      { speaker: 'Maren Saltwright', text: 'Oh, good. You give orders. That makes this fun. Come at me, then.' }
    ]
  };

  async function runColdOpenGridStaging(b) {
    var maren = (b.roster && b.roster.maren) || null;
    if (!maren) {
      b.units.forEach(function (u) { if (u.name === 'Maren Saltwright') { maren = u; } });
    }
    await showDialogue(b, COLD_OPEN_STAGING.entranceLines);
    if (maren) {
      /* Her grid sheet, even if the caller passed no sheet. */
      if (!maren.sheet) { maren.sheet = ENEMIES.maren.sheet; maren.sheetImg = loadSheet(ENEMIES.maren.sheet); }
      maren.offField = false;
      maren.x = GRID_N - 1;
      maren.y = 2;
      maren.facing = DIR.LEFT;
      var p = tileToScreen(maren.x, maren.y);
      maren.px = p.x; maren.py = p.y;
      /* V43: Maren lands with a ring and a dust burst, so her step
       * onto the field reads as an arrival, not a spawn. */
      addRing(b, p.x, p.y + 2, '#ff6a5a', 30, 600);
      addDust(b, p.x, p.y + 2, 5, '#c8b89a');
      addEffect(b, 'fx_sparkle', maren, 56);
      log(b, 'Maren Saltwright steps onto the far edge of the field.');
      await sleepScaled(b, 700);
    }
  }

  async function runAskingScene(b) {
    var r = b.roster;
    if (!r) { return; }
    var k = r.bondkin;
    var w = r.wildlife;
    /* FIX BATCH B5: the old branch auto set joined true when the
     * Bondkin was knocked out, without ever asking the player. Always
     * ask, even when knocked out: the KO line plays first, then the
     * same Yes / Not yet choice as the standing branch. */
    if (!k.alive) {
      await showDialogue(b, [
        { speaker: k.name, text: 'I fought beside you, and I fell. Rest, and I will stand with you again.' },
        { speaker: k.name, text: 'Bondkin choose their trainer. I choose you. Will you let me join your party?' }
      ]);
    } else {
      await showDialogue(b, [
        { speaker: k.name, text: 'That was a fine fight. You and ' + w.name + ' fight as one already.' },
        { speaker: k.name, text: 'Bondkin choose their trainer. I choose you. Will you let me join your party?' }
      ]);
    }
    var answer = await new Promise(function (resolve) {
      b.phase = 'dialogue';
      openMenu(b, k.name + ' asks to join', [
        { label: 'Yes, join us', run: function () { resolve(true); } },
        { label: 'Not yet', run: function () { resolve(false); } }
      ], 'Left/Right pick - Enter select');
    });
    closeMenu(b);
    b.joined = answer;
    if (answer) {
      await showDialogue(b, [
        { speaker: k.name, text: 'Then we travel together from here. One Wildlife, one Bondkin, one trainer.' },
        { speaker: 'Saltquay', text: k.name + ' joined the party. The guild job board waits inside.' }
      ]);
    } else {
      await showDialogue(b, [
        { speaker: k.name, text: 'I understand. I will wait at Saltquay. When you are ready, call for me.' }
      ]);
    }
  }

  /* ------------------------------------------------------------------ */
  /* End of battle                                                       */
  /* ------------------------------------------------------------------ */

  /* V50 TRIAL HEAL: a trial win fully heals the whole party.
   * V49 L2: Whelp fainted in the trial and stayed 0/20 HP after
   * the win, and Aelindra finished at 17/34 and carried that into
   * the wild battle, where a faster Lv3 Whelp one-shot her with
   * Ember. Both lows are this one missing step. A trial win now
   * revives fainted members to full HP and restores hurt members
   * to full HP, so the party enters the wild battle after the
   * trial at full HP. It is the win-side mirror of the V38 loss
   * rule that heals the whole party on every loss, and it uses
   * the same write-back as V48 M1: grid units are healed in
   * place (hp plus the display HP fields) and every roster entry
   * is set to full HP and saved at once, so the party screen and
   * the wild battle after the trial both see full HP. A unit that
   * fainted is also stood back up (alive, idle pose, no KO fade),
   * so the victory summary lists it among the survivors instead
   * of dropping it from the turn list and the record. Only a
   * trial win heals: non-trial wins still keep real end HP, and
   * the mid-battle faint flow is untouched. */
  function healPartyOnTrialWin(b) {
    if (!b) { return; }
    var i;
    for (i = 0; i < b.units.length; i++) {
      var u = b.units[i];
      if (!u || u.side !== 'player') { continue; }
      if (u.hp <= 0) {
        u.alive = true;
        u.pose = POSE.IDLE;
        u.fading = false;
        u.fainting = false;
        u.faintT = 0;
      }
      u.hp = u.maxHp;
      u.dispHp = u.maxHp;
      u.dispHpGhost = u.maxHp;
    }
    var st = null;
    try { st = (typeof FED13 !== 'undefined' && FED13.state) || null; } catch (e) { st = null; }
    if (st && st.party && st.party.length) {
      for (i = 0; i < st.party.length; i++) {
        var p = st.party[i];
        if (!p) { continue; }
        if (typeof p.maxHp === 'number' && p.maxHp > 0) { p.hp = p.maxHp; }
      }
      try { if (typeof FED13.saveGame === 'function') { FED13.saveGame(); } } catch (e) {}
    }
    log(b, 'Your party was fully healed.');
    gridSfx('heal');
  }

  /* V48 M1: grid damage carries back to the roster. The 1v1 module
   * owns the same job (battle1v1.js persistWinToParty / healPartyOnLoss)
   * and the grid mirrors its rules: a win writes each deployed
   * member's real end HP (a member fainted in the grid stays at 0,
   * exactly as the party screen already renders a 1v1 faint), and a
   * loss heals the whole live party to full, so a loss never leaves
   * a fainted member at 0 HP (V38 M4/L14). A unit with no matching
   * party entry (a staged foe, a cold open Defender, the arc Bondkin
   * before she joins) is skipped, never added. */
  function persistGridToParty(b, won) {
    var st = null;
    try { st = (typeof FED13 !== 'undefined' && FED13.state) || null; } catch (e) { st = null; }
    if (!st || !st.party || !st.party.length) { return; }
    function matchEntry(u) {
      for (var i = 0; i < st.party.length; i++) {
        var p = st.party[i];
        if (!p) { continue; }
        var kind = String(p.kind || '').toLowerCase();
        if (kind === 'wildlife' && String(p.name || '').toLowerCase() === String(u.name || '').toLowerCase()) { return p; }
        if (kind === 'bondkin') {
          if (u.bloodline && p.bloodlineId && String(p.bloodlineId).toLowerCase() === String(u.bloodline).toLowerCase()) { return p; }
          if (String(p.name || '').toLowerCase() === String(u.name || '').toLowerCase()) { return p; }
        }
      }
      return null;
    }
    var changed = false;
    var j;
    for (j = 0; j < b.units.length; j++) {
      var u = b.units[j];
      if (!u || u.side !== 'player') { continue; }
      var entry = matchEntry(u);
      if (!entry) { continue; }
      if (b.lawless && u.permanentDeath) {
        entry.hp = 0; entry.permanentDeath = true; entry.dead = true;
      } else if (won) {
        entry.level = u.level;
        entry.maxHp = u.maxHp;
        entry.hp = Math.max(0, Math.min(u.hp, u.maxHp));
      } else {
        entry.maxHp = u.maxHp;
        entry.hp = u.maxHp;
      }
      changed = true;
    }
    if (!won && !b.lawless) {
      for (j = 0; j < st.party.length; j++) {
        var q = st.party[j];
        if (!q) { continue; }
        if (typeof q.maxHp === 'number' && q.maxHp > 0) { q.hp = q.maxHp; changed = true; }
      }
    }
    if (changed) {
      try { if (typeof FED13.saveGame === 'function') { FED13.saveGame(); } } catch (e) {}
    }
  }

  /* V48 M1: the first-grid Bondkin was not a party member when the
   * grid ended, so persistGridToParty could not reach her. The engine
   * adds her fresh at full HP when the asking scene says yes, so this
   * runs after onEnd (when she is in the party) and syncs her grid
   * end HP into the new party record, so grid damage carries back
   * for her too. A no answer adds nobody, so there is nothing to
   * sync. */
  function syncJoinedBondkinHp(b, summary) {
    if (!summary || !summary.joined) { return; }
    var bondkin = null;
    for (var i = 0; i < b.units.length; i++) {
      var u = b.units[i];
      if (u && u.side === 'player' && String(u.kind || '').toLowerCase() === 'bondkin') { bondkin = u; break; }
    }
    if (!bondkin) { return; }
    var st = null;
    try { st = (typeof FED13 !== 'undefined' && FED13.state) || null; } catch (e) { st = null; }
    if (!st || !st.party) { return; }
    for (var j = 0; j < st.party.length; j++) {
      var p = st.party[j];
      if (!p || String(p.kind || '').toLowerCase() !== 'bondkin') { continue; }
      if (String(p.name || '').toLowerCase() !== String(bondkin.name || '').toLowerCase()) { continue; }
      p.hp = Math.max(0, Math.min(bondkin.hp, bondkin.maxHp));
      p.maxHp = bondkin.maxHp;
      p.level = bondkin.level;
      try { if (typeof FED13.saveGame === 'function') { FED13.saveGame(); } } catch (e) {}
      return;
    }
  }

  function finishBattle(b, result) {
    if (b.ended) { return; }
    b.ended = true;
    b.phase = result;
    b.endT = b.animClock; /* V11: defeat fade starts from this clock. */
    /* V124 FIX 2: the killing-blow floats ("-17", facing label,
     * "KO") outlive the banner and show through its dimmed band.
     * Clear them the moment the phase flips, so the VICTORY /
     * DEFEAT banner paints over a clean field. */
    b.floats = [];
    b.notice = '';
    b.moveTiles = [];
    b.targetTiles = [];
    b.pending = null;
    closeMenu(b);
    /* V41 AUDIO: win plays the victory fanfare, a Trial Battle 1
     * win adds the fanfare sting, a loss plays the defeat track.
     * The cold open leaves the music alone: the farewell scene
     * sets its own track right after. */
    if (!(b.cfg && b.cfg.coldOpen)) {
      if (result === 'won') {
        gridMusic('victory-fanfare');
        if (b.cfg && b.cfg.trialBattle) { gridSfx('fanfare'); }
      } else if (result === 'lost') {
        gridMusic('defeat');
      }
    }
    var permanentDeaths = [];
    if (b.lawless) {
      b.units.forEach(function(u){
        if (u.side === 'player' && !u.alive) {
          u.permanentDeath = true; permanentDeaths.push(u.name);
          log(b, u.name + ' is permanently lost to the Jagd.');
        }
      });
    }
    b.permanentDeaths = permanentDeaths;
    if (result === 'fled') {
      log(b, 'The party fled the battle.');
    } else if (result === 'won') {
      log(b, 'Victory. All foes are knocked out.');
    } else {
      log(b, 'Defeat. The party has fallen.');
    }
    /* V50 TRIAL HEAL: a trial win fully heals the whole party,
     * before the summary is built and before persistGridToParty
     * writes end HP back, so the summary survivors, the roster,
     * and the wild battle after the trial all see full HP.
     * finishBattle is guarded by b.ended, so this fires exactly
     * once per trial win. The Trial Ward is untouched: the trial
     * still ends in round 4.
     * V52 L2: the heal also stands a fainted unit back up, but
     * b.order is the snapshot built at the last round start, when
     * that unit was dead, so the turn list kept showing only the
     * units alive at round start. Rebuild the order after the
     * heal, so the revived unit is back in the visible turn list
     * at its speed slot, in the same order the summary lists it. */
    if (result === 'won' && b.cfg && b.cfg.trialBattle && !b.lawless) { healPartyOnTrialWin(b); buildOrder(b); }
    /* V74 TRIAL WARD LOG: the break line is logged when round 4
     * starts, but the 6-line battle log scrolls it out before the
     * result is delivered, so the grid log never shows the break
     * (v73 live chain, v74 watch: broke 3/3, no log line). Re-append
     * it here, trial-only and break-only, so it is the last line in
     * the delivered log. This writes the log array directly, not
     * through log(), so b.message is untouched and the ward itself
     * is unchanged: no behavior change, only visibility. Skipped if
     * the line is still in the log, so it never appears twice. */
    if (b.cfg && b.cfg.trialBattle && b._trialWardBroke) {
      var wSeen = false;
      for (var wi = 0; wi < b.log.length; wi++) {
        if (b.log[wi].indexOf('trial ward breaks') >= 0) { wSeen = true; break; }
      }
      if (!wSeen) {
        b.log.push((b.cfg.trialNumber === 2)
          ? "Aldous Vex's trial ward breaks. He staggers, open to a finishing blow."
          : "Maren Saltwright's trial ward breaks. She staggers, open to a finishing blow.");
        if (b.log.length > 6) { b.log.shift(); }
      }
    }
    var summary = {
      victory: result === 'won',
      result: result,
      coldOpen: !!(b.cfg && b.cfg.coldOpen),
      rounds: b.round,
      joined: b.joined,
      // V68 TRIAL WARD: the ward outcome, so the trial result
      // screen can name it. Held and broke are independent: a hot
      // run holds Maren at 1 HP in rounds 1-3 and then breaks the
      // ward at round 4.
      trialWard: { held: !!b._trialWardHeld, broke: !!b._trialWardBroke },
      lawless: !!b.lawless,
      battleMap: b.battleMap ? b.battleMap.name : null,
      permanentDeaths: permanentDeaths,
      survivors: aliveUnits(b, 'player').map(function (u) {
        return { name: u.name, kind: u.kind, hp: u.hp, maxHp: u.maxHp };
      }),
      log: b.log.slice()
    };
    /* V13: the result is exposed on the battle the moment the phase
     * flips to won/lost, not only when onEnd fires after the banner
     * wait. The probe reads window.__g.battle.result, so a won
     * battle reports its result (winner, rounds, survivors) at once;
     * onEnd still delivers the same object later, with joined filled
     * in after the first-grid asking scene. */
    b.result = summary;
    /* V48 M1: write grid damage back to the roster now, before the
     * banner wait hands the screens back, so the chain and the party
     * screen both see the real end HP. */
    persistGridToParty(b, result === 'won');
    /* V14 PRESS PROMPTS: the VICTORY / DEFEAT banner waits for a
     * confirm press or tap (b.endPressed) as well as the minimum
     * banner time, so the player reads the result before the battle
     * hands the screens back. The loop keeps painting the banner
     * until then. */
    var bannerMs = Math.max(SPEED_BANNER_MIN_MS, Math.round(1600 / speedOf(b)));
    var bannerDoneAt = Date.now() + bannerMs;
    function endWhenPressed() {
      if (!b.endPressed || Date.now() < bannerDoneAt) { setTimeout(endWhenPressed, 200); return; }
      /* The loop has painted the VICTORY / DEFEAT banner every
       * frame during this wait. Stop it here, before onEnd hands
       * the screens back: a stopped loop never repaints, so the
       * frozen frame cannot overpaint the overworld, pause menu,
       * party, or Monster Bank screens that follow. The loop is
       * NOT stopped in finishBattle itself, only here, so the
       * banner stays visible for the full wait. The first grid
       * win restarts the loop for the asking scene in run(). */
      stopGridLoop(b);
      unbindInput(b);
      /* First grid victory defers onEnd until the asking scene has
       * played, so onEnd fires exactly once. */
      if (b._deferEnd && result === 'won') {
        if (b._resolve) { b._resolve(summary); }
        return;
      }
      if (b.onEnd) { b.onEnd(summary); }
      if (b._resolve) { b._resolve(summary); }
    }
    setTimeout(endWhenPressed, bannerMs);
  }

  /* ------------------------------------------------------------------ */
  /* Main loop                                                           */
  /* ------------------------------------------------------------------ */

  /* Stop the render loop for good. Set b.stopped and the loop
   * frame exits without drawing again and without re-registering,
   * which releases both canvases: the next screen paints them
   * with no grid frame coming back over it. The canvases are not
   * cleared here on purpose: the next screen owns painting them
   * (the overworld repaints both every frame, engine screens
   * paint on entry), and clearing after onEnd could wipe a
   * screen that already painted synchronously. */
  function stopGridLoop(b) {
    if (!b) { return; }
    b.stopped = true;
  }

  function startLoop(b) {
    /* One live frame chain per battle. The first grid win stops
     * the loop and run() restarts it for the asking scene: a frame
     * queued before the stop may still be pending when the restart
     * happens, and registering a second chain would draw every
     * frame twice. If a chain is already live (or pending), the
     * restart is a no-op and the pending frame carries on. */
    if (b._loopRunning) { return; }
    b._loopRunning = true;
    var last = 0;
    function frame(now) {
      if (b.stopped) { b._loopRunning = false; return; }
      if (b.ended && b.phase !== 'won' && b.phase !== 'lost') { b._loopRunning = false; return; }
      var dt = now - last;
      last = now;
      /* Clamp a jumped frame (first frame, tab switch) so one huge dt
       * never fast forwards every clock at once, including the pan. */
      if (dt > 50) { dt = 50; }
      /* V43: hitstop. While the hitstop window is open the clocks
       * freeze and the frame still draws, so the impact holds for
       * a few frames before motion resumes. */
      var hitStopped = !!(b.hitStopUntil && now < b.hitStopUntil);
      if (dt > 0 && !hitStopped) {
        /* Fast Forward: every animated clock in the loop advances by
         * dt times the speed, so floats, effects, HP bar drains,
         * weather, idle bob and the camera pan all run faster. */
        var sdt = dt * speedOf(b);
        b.animClock += sdt;
        b.floats.forEach(function (f) { f.t += sdt / 1000; });
        b.floats = b.floats.filter(function (f) { return f.t < FLOAT_LIFE; });
        b.effects.forEach(function (e) { e.t += sdt; });
        b.effects = b.effects.filter(function (e) { return e.t < e.dur; });
        /* V11: shake, hit flash and combo burst clocks advance here.
         * V43: ground rings and dust advance here too. */
        if (b.shake && b.shake.dur) { b.shake.t += sdt; }
        b.hitFlashes.forEach(function (f) { f.t += sdt; });
        b.hitFlashes = b.hitFlashes.filter(function (f) { return f.t < f.dur; });
        b.comboBursts.forEach(function (cb) { cb.t += sdt; });
        b.comboBursts = b.comboBursts.filter(function (cb) { return cb.t < cb.dur; });
        b.rings.forEach(function (rg) { rg.t += sdt; });
        b.rings = b.rings.filter(function (rg) { return rg.t < rg.dur; });
        b.dust.forEach(function (d) { d.t += sdt; });
        b.dust = b.dust.filter(function (d) { return d.t < d.dur; });
        b.units.forEach(function (u) {
          /* V9 animation clocks: pose start, field entry, faint end. */
          if (u.enterT === undefined && u.alive && !u.offField) { u.enterT = b.animClock; }
          if (u.pose !== u._lastPose) { u._lastPose = u.pose; u.poseT = b.animClock; }
          if (u.fainting && b.animClock - u.faintT > 600) { u.fainting = false; }
          /* V12: the KO fade clears on the same clock as the faint. */
          if (u.fading && b.animClock - u.faintT > 600) { u.fading = false; }
          /* V43: landing dust. The first frame the enter drop is
           * done, the unit kicks up dust and a ring on its tile. */
          if (u.enterT !== undefined && !u._landed && b.animClock - u.enterT >= 600) {
            u._landed = true;
            addDust(b, u.px, u.py + 2, 4, '#c8b89a');
            addRing(b, u.px, u.py + 2, 'rgba(255,255,255,0.8)', 18, 400);
          }
          /* V43: footstep dust. Each walk-cycle frame change while
           * the unit walks drops one puff at its feet. */
          if (u.pose === POSE.WALK) {
            var walkFrame = Math.floor(b.animClock / 140) % 4;
            if (walkFrame !== u._lastWalkFrame) {
              u._lastWalkFrame = walkFrame;
              if (walkFrame === 1 || walkFrame === 3) { addDust(b, u.px, u.py + 2, 1, '#c8b89a'); }
            }
          }
          /* V12: advance an active slide by scaled time, easing out,
           * and finish it exactly on the target pixel. V43: the
           * easing is the one the slide was started with. */
          if (u.slide) {
            var sl = u.slide;
            sl.t += sdt;
            var sp = clamp(sl.t / sl.dur, 0, 1);
            var se = sl.ease === 'inOutCubic' ? easeInOutCubic(sp) :
              sl.ease === 'inQuad' ? easeInQuad(sp) :
              sl.ease === 'outCubic' ? easeOutCubic(sp) :
              sl.ease === 'outBack' ? easeOutBack(sp) : easeOutQuad(sp);
            u.px = sl.fx + (sl.tx - sl.fx) * se;
            u.py = sl.fy + (sl.ty - sl.fy) * se;
            if (sp >= 1 && sl.finish) { sl.finish(); }
          }
          var diff = u.hp - dispHp(u);
          if (diff !== 0) {
            var step = Math.max(1, Math.abs(diff) * sdt / 220);
            u.dispHp = dispHp(u) + (diff > 0 ? 1 : -1) * Math.min(Math.abs(diff), step);
          }
          /* V43: the ghost bar chases the displayed HP at half the
           * drain rate, so a hit leaves a fading white wake. */
          var gdiff = dispHp(u) - dispHpGhost(u);
          if (gdiff !== 0) {
            var gstep = Math.max(0.5, Math.abs(gdiff) * sdt / 440);
            u.dispHpGhost = dispHpGhost(u) + (gdiff > 0 ? 1 : -1) * Math.min(Math.abs(gdiff), gstep);
          }
        });
        updateCamPan(b, sdt);
      }
      /* V105 FIX 2: keep the probe result phase live. The start stamp
       * in startGridBattle freezes result.result at "deploy" and
       * nothing updated it, so a probe read mid-battle saw "deploy"
       * for the whole fight. Refresh it every frame from the live
       * phase while the battle runs. The victory === null guard
       * means finishBattle's final summary (victory true/false) is
       * never overwritten. */
      if (b.result && b.result.victory === null) { b.result.result = b.phase; }
      drawTopScreen(b, b.animClock);
      drawBottomScreen(b, b.animClock);
      if (!b.stopped) { requestAnimationFrame(frame); }
    }
    requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------------ */
  /* Public entry point                                                  */
  /* ------------------------------------------------------------------ */

  function startGridBattle(config, onEnd) {
    config = config || {};
    if (typeof onEnd === 'function' && config && typeof config.onEnd === 'function') {
      /* onEnd argument wins when both are given. */
    } else if (!onEnd && config && typeof config.onEnd === 'function') {
      onEnd = config.onEnd;
    }
    var b = newBattle(config, onEnd);
    currentBattle = b;
    /* V47: the shared grid-state probe reader expects
     * window.__g.battle (see the finishBattle comment: "The probe
     * reads window.__g.battle.result"), but nothing ever assigned
     * it, so the probe was dead. One assignment here restores it:
     * b is the same object finishBattle later stamps .result on,
     * so the probe sees the result the moment the phase flips.
     * V104 FIX 1: press rides along too, same shape as the module
     * load stamp below, so window.__g.press is a function before
     * and during a battle, never a crash. */
    if (typeof window !== 'undefined') { window.__g = { battle: b, press: __gPress, BATTLE_MAPS: BATTLE_MAPS, FIELD_SCALE: FIELD_SCALE, heightAt: heightAt, moveRange: moveRange, findPath: findPath, newBattle: newBattle, tileToScreen: tileToScreen, screenToTile: screenToTile, rotateView: rotateView, viewCoords: viewCoords }; /* V187 */ }
    /* V78 A3: the probe reads window.__g.battle.result, but b.result
     * was unset until finishBattle ran, so a probe read mid-battle
     * saw undefined instead of a result. Stamp a start result now,
     * so the probe never reads undefined: victory null while the
     * battle runs, result naming the live phase. finishBattle
     * overwrites it with the real summary when the phase flips. */
    b.result = { victory: null, result: b.phase };
    /* Fast Forward: re-read the saved speed, then force 1x for the
     * first grid battle and for Trial / Elite Four / Champion /
     * Crown Trial battles (see isResetBattle). The remembered speed
     * is never overwritten by the reset; it returns after the battle. */
    rememberedSpeed = readSavedSpeed();
    var isFirstBattle = !config.units && (config.firstGridBattle !== false) && !config.coldOpen;
    b.speedForced = isResetBattle(config) || isFirstBattle;
    b.speedBefore = rememberedSpeed;
    b.speed = b.speedForced ? 1 : rememberedSpeed;
    b.mapImg = loadImage(b.mapImage);
    preloadAssets(config);
    setupScreens(b);
    bindInput(b);
    startLoop(b);
    /* V41 AUDIO: boss loop for Trial, Elite, Champion, Crown and
     * cold open battles, wild loop for the rest, plus the intro
     * sting. */
    gridMusic(isResetBattle(config) || config.coldOpen ? 'battle-boss' : 'battle-wild');
    gridSfx('battle-start');

    var promise = new Promise(function (resolve) { b._resolve = resolve; });

    (async function run() {
      try {
        var isColdOpen = !!config.coldOpen;
        var isFirst = isFirstBattle;
        b._deferEnd = isFirst;
        /* V11: the first grid battle waits on the start overlay
         * (PRESS ENTER OR SPACE TO START, then the first-time guide)
         * before the intro script or deployment begins, so the player
         * never wonders what to click. */
        if (isFirst) { await waitStart(b); }
        if (isFirst) { await runFirstGridScript(b); }
        else if (isColdOpen) { await runColdOpenGridStaging(b); }
        else if (config.trialBattle) { await runTrialEntrance(b); }
        await runDeployment(b);
        closeMenu(b);
        buildOrder(b);
        b.round = 1;
        nextTurn(b);
        var summary = await promise;
        /* A forced 1x battle ends: the remembered speed returns. */
        if (b.speedForced) { b.speed = b.speedBefore; }
        /* The loop was stopped when the battle ended; keep it
         * stopped, so no frame can repaint after the result. */
        stopGridLoop(b);
        if (isFirst && summary.victory) {
          /* Asking scene plays after the win, before the result lands.
           * The loop was stopped at the win, so restart it here for
           * the scene alone, then stop it again when the scene ends.
           * onEnd fires once, here, after the scene. */
          b.ended = false;
          b.stopped = false;
          startLoop(b);
          bindInput(b);
          await runAskingScene(b);
          summary.joined = b.joined;
          b.ended = true;
          stopGridLoop(b);
          unbindInput(b);
          if (b.onEnd) { b.onEnd(summary); }
          /* V48 M1: the Bondkin joins inside onEnd, so her grid HP
           * is synced into the new party record here. */
          syncJoinedBondkinHp(b, summary);
        }
        if (currentBattle === b) { currentBattle = null; }
      } catch (err) {
        if (b.speedForced) { b.speed = b.speedBefore; }
        b.ended = true;
        stopGridLoop(b);
        unbindInput(b);
        if (currentBattle === b) { currentBattle = null; }
        /* V78 A3: the error path called onEnd without ever setting
         * b.result, so the probe kept a stale result from a prior
         * battle (or undefined on the first). Stamp the error
         * result on b first, mirroring the finishBattle summary
         * shape, then hand the same object to onEnd. */
        b.result = { victory: false, result: 'error', error: String(err) };
        if (b.onEnd) { b.onEnd(b.result); }
      }
    })();

    return {
      battle: b,
      press: function (action) { handlePress(b, action); },
      end: function () { finishBattle(b, checkEnd(b) || 'lost'); },
      state: function () {
        return {
          phase: b.phase, round: b.round,
          active: b.active ? b.active.name : null,
          units: b.units.map(function (u) {
            return { name: u.name, side: u.side, hp: u.hp, maxHp: u.maxHp, mp: u.mp, x: u.x, y: u.y, alive: u.alive };
          })
        };
      }
    };
  }

  /* ------------------------------------------------------------------ */
  /* Exports                                                             */
  /* ------------------------------------------------------------------ */

  FED13.grid.startGridBattle = startGridBattle;
  FED13.grid.press = gridPress;
  FED13.grid.getSpeed = getSpeed;
  FED13.grid.setSpeed = function (n) { return setSpeed(n, currentBattle); };
  FED13.grid.cycleSpeed = function () { return cycleSpeed(currentBattle); };
  FED13.grid.speedButtonRect = SPEED_BUTTON;
  FED13.grid.speedButtonHit = speedButtonHit;
  FED13.grid.isResetBattle = isResetBattle;
  FED13.grid.scaledSleepMs = scaledSleepMs;
  FED13.grid.readSavedSpeed = readSavedSpeed;
  FED13.grid.handlePress = gridPress;
  FED13.grid.isActive = gridIsActive;
  FED13.grid.coldOpenStaging = COLD_OPEN_STAGING;
  FED13.grid.makeColdOpenGridRoster = makeColdOpenGridRoster;
  FED13.grid.BLOODLINES = BLOODLINES;
  FED13.grid.STARTERS = STARTERS;
  FED13.grid.ENEMIES = ENEMIES;
  FED13.grid.makeFirstGridRoster = makeFirstGridRoster;
  FED13.grid.makeTrialBattleRoster = makeTrialBattleRoster;
  FED13.grid.TRIAL_BATTLE_1_MAREN_HP = TRIAL_BATTLE_1_MAREN_HP;
  FED13.grid.makeUnit = makeUnit;
  FED13.grid.facingMult = facingMult;
  FED13.grid.currentPrompt = currentPrompt;
  FED13.grid.drawFxProcedural = drawFxProcedural;
  FED13.grid.PROCEDURAL_FX = PROCEDURAL_FX;

  /* V104 FIX 1: window.__g was only assigned inside
   * startGridBattle, so a probe before the first grid battle read
   * undefined, and window.__g.press never existed at all (the v104
   * freeroam run 2 crashed on "window.__g.press is not a
   * function"). Stamp a safe default at module load: an idle result
   * a probe can read, and a press that delegates to gridPress when
   * a battle is live and does nothing before one starts. The
   * startGridBattle assignment above keeps this same shape, so the
   * probe surface never changes shape mid-session. No battle
   * behavior changes: press is a no-op until a battle exists. */
  function __gPress(action) {
    if (currentBattle) { gridPress(action); }
  }
  if (typeof window !== 'undefined' && !window.__g) {
    window.__g = { battle: { result: { victory: null, result: 'idle' } }, press: __gPress };
  }

  /* Node smoke test hook: loadable without a browser. */
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = FED13.grid;
  }
})();
