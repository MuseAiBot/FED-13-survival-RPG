/* FED-13 DS Overworld, Batch 1, code worker C2.
   Plain JavaScript, no frameworks. Uses window.FED13 from engine.js.
   Diamond and Pearl overworld rules from the DS style guide:
   top-down chibi, 32x32 sprite canvas, 14x19 art, 3-frame walk per
   direction, 4x4 sheet layout down/left/right/up, rounded shadow,
   top light, max 15 colors, tall grass with visible Wildlife,
   no random encounters, 5-period day/night tints, X opens menu,
   A talks and examines. All art is made from scratch for FED-13.
   No Drive. No ripped Nintendo sprites. No professor in this game.
   V11 SALTQUAY REBUILD (2026-11-25): the hometown map is rebuilt
   from its own tilesets (tile_sq_ground, tile_sq_roofs,
   tile_sq_walls, tile_sq_decor): plaza cobbles, dirt street, grass
   verges, harbor boardwalk and water edge, distinct guild hall,
   Monster Bank, market stall and harbor house with lit windows,
   chimneys, doors, signs and steps, lamps, flower beds, fences and
   crates, with evening lamp glow, long east shadows and a dusk
   gradient tint. Same 20x15 map, same exit, same arrival, same
   building blocks, same NPC roams, same wild spawns, same signs.
   The Saltquay BUILDINGS anchors now match their tile blocks, so
   the guild hall, bank and market front doors answer from the
   front; in v10 only the house door did.
   Pause menu (X): Party, Bag, Grimoire, Monster Bank, Save, Settings. Grimoire is
   the in-game wiki and contact book, with entries for the starter
   Wildlife, the arc Bondkin, the guide form picked at creation, and
   contacts. Guide form: Sword gives a fairy, Staff gives a mystical
   orb, Shield gives the Grimoire itself.
   Names: Mankind, Bondkin, Wildlife. The Gilded Voice sits above The Thirteen as the 14th. King: King Malachar Duskspire.
   Bank: Monster Bank. 5 core Bondkin: Elf, Puffkin, Elderkin,
   Harefolk, Drakescale. Elf is bloodline 001, Totem Spirit Starwarden.
   Asset paths are relative: assets/<filename>.
   ADV-ROAD (worker A8, 2026-11-24): the road down presentation.
   Gate seal cinematic, pilgrim road auto walk with the trainer
   sprite, Saltquay arrival at dawn, first guild board sighting.
   See ROAD_DOWN below. Scratch copy only, build/code untouched.
   If engine.js, battle1v1, or story are not loaded yet, this module
   still runs on its own and queues those calls until they exist.
*/
(function () {
  'use strict';

  var FED13 = window.FED13 || (window.FED13 = {});
  FED13.state = FED13.state || {};
  FED13.state.player = FED13.state.player || {};
  FED13.state.flags = FED13.state.flags || {};

  var TILE = 16;              // logical tile size in screen pixels
  var VIEW_W = 256, VIEW_H = 192; // DS top screen size
  var VIEW_TILES_X = 16, VIEW_TILES_Y = 12;
  var FRAME = 32;             // overworld sprite canvas, 32x32
  var STEP_MS = 150;          // ms per tile step, DS walk pace (V107: was 170)
  var loopFrame = 0;          // V203 rAF callback counter, tap guard below
  var stepStartFrame = -1;    // V203 frame the last field step started in
  var RUN_STEP_MS = 110;      // ms per tile step while B is held, run pace (V94 W10)
  var FADE_IN_MS = 150;       // map fade-in after a door or exit, was 400 (V94 W5)
  // V94 W10: the step duration right now. B held runs at RUN_STEP_MS,
  // everything else walks at STEP_MS. V107: STEP_MS drops 170 to 150
  // so the walk reads as a walk, not a stroll; RUN_STEP_MS stays 110.
  function stepMs() { return (state.runHeld || state.riding) ? RUN_STEP_MS : STEP_MS; }
  var WALK_FRAMES = [0, 1, 2, 1]; // idle, right step, left step, right step
  // V43 ANIM (132): the sheet holds four poses per direction, not
  // three. Frame 0 is standing, frame 1 is one foot forward, frame 2
  // is the passing pose with the feet close together, frame 3 is the
  // other foot forward. The old cycle alternated 1 and 2, so it used
  // the passing pose as a footfall and the walk limped. The real
  // cycle runs 1, 2, 3, 2 across two tiles, one footfall per tile,
  // and the parity flips on every completed tile so chained steps
  // never repeat the same foot. The body is highest on the passing
  // pose (frame 2) and lowest on a footfall, which is what the bob
  // below keys off, so the walk reads as a walk instead of a shuffle.
  var WALK_CYCLE = [1, 2, 3, 2];
  function walkCycleFrame(moveT, parity, ms) {
    var phase = Math.floor(moveT / ((ms || STEP_MS) / 2)) % 2;
    return WALK_CYCLE[((parity || 0) % 2) * 2 + phase];
  }
  function walkBobForFrame(frame) { return frame === 2 ? -2 : 0; }
  // V91 W2: steps interpolate linearly now (te = t at every step
  // site below). The old smoothstep (t*t*(3-2t)) made every step
  // mushy: tile progress at 25 percent of step time measured 0.10
  // to 0.21 instead of 0.25, and the first frame moved under 1px.
  // V107: STEP_MS is 150 now; the leg cycle and step dust are the only
  // per-step accents. stepEase is gone, not kept as dead code.
  function spawnStepDust(x, y, side) {
    if (!state.dust) { state.dust = []; }
    state.dust.push({ x: x, y: y, born: state.lastT || 0, dx: side ? -3 : 3, life: 400 });
    if (state.dust.length > 16) { state.dust.shift(); }
  }
  // V43 ANIM (145): numeric day and night tints so a period change
  // can blend instead of snapping. Evening is a gradient in render,
  // so its flat entry is the mid dusk color used while blending.
  // V76 NIGHT (F-01): night was brighter than evening on every
  // outdoor map because evening stacks its dusk gradient on top of
  // its flat tint while night had the flat tint only. Night now has
  // a stronger flat tint plus its own navy gradient pass in render,
  // so night is the darkest period, darker than evening everywhere.
  // V94 M6: night was so dark the player and NPCs melted into the
  // ground (flat tint 0.62 plus the navy gradient on top). The flat
  // tint drops a notch to 0.52 and lightens, so night stays the
  // darkest period but sprites separate from the ground. The
  // gradient stops below drop with it, and a warm light pool
  // around the player and every lamp post (drawn after the tint)
  // lifts the ground where the player actually stands.
  // V132 FIXES (item 1): evening crushed every Saltquay floor to
  // mud (water flat lavender grey, sand muddy brown, grass dark
  // olive, planks unreadable; freeroam-b f135/f128/f130/f133/f141
  // vs day f186-f189). The flat tint drops 0.45 to 0.30 and
  // lightens/desaturates (navy [40,26,74] to dusty violet
  // [72,58,104]), and the dusk gradient below eases with it, so
  // floors keep their hue under dusk. Night stays darker than
  // evening: night flat 0.52 + gradient 0.22 beats evening flat
  // 0.30 + gradient 0.38 at every stop.
  var PERIOD_TINTS = {
    morning: [70, 90, 140, 0.18], day: [255, 255, 255, 0],
    afternoon: [255, 140, 40, 0.16], evening: [72, 58, 104, 0.30],
    night: [16, 18, 48, 0.52]
  };
  function tintString(c) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + c[3].toFixed(3) + ')'; }
  function periodTintBlend(now) {
    var cur = state._tint || { from: state.period, to: state.period, start: 0 };
    var p = cur.start ? Math.min(1, Math.max(0, (Date.now() - cur.start) / 3000)) : 1;
    var pe = p * p * (3 - 2 * p);
    var a = PERIOD_TINTS[cur.from] || PERIOD_TINTS.day;
    var b = PERIOD_TINTS[cur.to] || PERIOD_TINTS.day;
    var out = [0, 1, 2, 3].map(function (i) { return Math.round((a[i] + (b[i] - a[i]) * pe) * 1000) / 1000; });
    var eveningMix = (cur.from === 'evening' ? 1 - pe : 0) + (cur.to === 'evening' ? pe : 0);
    var nightMix = (cur.from === 'night' ? 1 - pe : 0) + (cur.to === 'night' ? pe : 0);
    return { flat: tintString(out), eveningMix: eveningMix, nightMix: nightMix };
  }
  function startTintTo(period) {
    var from = state._tint ? state._tint.to : state.period;
    state._tint = { from: from, to: period, start: Date.now() };
    state.period = period;
  }

  // Sheet rows in the 4x4 layout: down, left, right, up.
  var DIR = { down: 0, left: 1, right: 2, up: 3 };
  var DIR_VEC = {
    down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0]
  };
  var DIR_NAMES = ['down', 'left', 'right', 'up'];

  // 5 day/night periods, Serebii tints from style guide section 5.
  // morning: darker than normal but visible. day: brightest.
  // afternoon: orange tint. evening: darker, building lights on.
  // night: dark, building lights off.
  var PERIODS = {
    morning:   { tint: 'rgba(70,90,140,0.18)',  label: 'Morning',   lights: false },
    day:       { tint: 'rgba(255,255,255,0)',   label: 'Day',       lights: false },
    afternoon: { tint: 'rgba(255,140,40,0.16)', label: 'Afternoon', lights: false },
    evening:   { tint: 'rgba(72,58,104,0.30)', label: 'Evening',   lights: true },
    night:     { tint: 'rgba(16,18,48,0.52)', label: 'Night',     lights: false }
  };
  var PERIOD_ORDER = ['morning', 'day', 'afternoon', 'evening', 'night'];

  function periodForHour(h) {
    if (h >= 5 && h < 8) return 'morning';
    if (h >= 8 && h < 15) return 'day';
    if (h >= 15 && h < 18) return 'afternoon';
    if (h >= 18 && h < 21) return 'evening';
    return 'night';
  }

  // Sprite sheets, 4x4 layout, 32x32 per frame, 3 walk frames used.
  // BUILD PATCH: the player and rival sheets are resolved at start from
  // the trainer (see resolvePlayerSheets). ow_player.png and
  // ow_rival.png are legacy aliases kept in assets but no longer
  // referenced. ow_bram.png, ow_voss.png, ow_mirelle.png, ow_wren.png
  // and ow_town.png are NPCs. ow_voss.png is the Broker Voss sheet
  // (byte identical art to ow_broker.png, kept as a duplicate alias),
  // ow_townsfolk_a.png (byte identical art to ow_town.png) and
  // ow_townsfolk_b.png are Saltquay townsfolk sheets.
  // ow_slime.png, ow_goblin.png, ow_ghoul.png, ow_whelp.png, ow_puk.png
  // and ow_mandragora.png are wild Wildlife. ow_wisp.png is a friendly
  // encounter, never a battle. ow_maren.png is a story figure only, never
  // a random encounter and never in WILD_DEFS or NPC_DEFS.
  var SHEETS = {
    player: 'assets/ow_player.png',
    rival: 'assets/ow_rival.png',
    bram: 'assets/ow_bram.png',
    broker: 'assets/ow_voss.png',
    voss: 'assets/ow_voss.png',
    townsfolk_a: 'assets/ow_townsfolk_a.png',
    townsfolk_b: 'assets/ow_townsfolk_b.png',
    mirelle: 'assets/ow_mirelle.png',
    wren: 'assets/ow_wren.png',
    town: 'assets/ow_town.png',
    slime: 'assets/ow_slime.png',
    goblin: 'assets/ow_goblin.png',
    whelp: 'assets/ow_whelp.png',
    ghoul: 'assets/ow_ghoul.png',
    puk: 'assets/ow_puk.png',
    mandragora: 'assets/ow_mandragora.png',
    wisp: 'assets/ow_wisp.png',
    maren: 'assets/ow_maren.png'
  };

  /* BUILD PATCH: pick the player sheet from the trainer picked at
   * creation: boy or girl, Solar or Polar. The rival is the opposite
   * side of the pair: a girl player gets the male neighbor sheet, a boy
   * player gets the rival girl sheet. Runs before the first loadImages
   * call, and reloads the two sheets if the trainer changes later. */
  function resolvePlayerSheets() {
    var st = (typeof FED13 !== 'undefined' && FED13.state) || {};
    var t = st.trainer || {};
    var p = st.player || {};
    var sex = (t.sex === 'girl' || t.sex === 'boy') ? t.sex : ((p.gender === 'girl' || p.appearance === 'girl') ? 'girl' : 'boy');
    var race = String(t.race || p.race || 'Solar').toLowerCase();
    if (race !== 'solar' && race !== 'polar') { race = 'solar'; }
    var playerFile = 'assets/ow_trainer_' + sex + '_' + race + '.png';
    var rivalFile = (sex === 'girl') ? 'assets/ow_neighbor_boy.png' : 'assets/ow_rival_girl.png';
    var changed = false;
    if (SHEETS.player !== playerFile) { SHEETS.player = playerFile; changed = true; }
    if (SHEETS.rival !== rivalFile) { SHEETS.rival = rivalFile; changed = true; }
    if (changed && imagesTried) {
      ['player', 'rival'].forEach(function (key) {
        var img = new Image();
        img.src = SHEETS[key];
        img.onload = function () { images[key] = img; };
        img.onerror = function () { images[key] = null; };
      });
    }
    return changed;
  }

  var images = {};
  var imagesTried = false;

  function loadImages() {
    if (imagesTried) return;
    imagesTried = true;
    Object.keys(SHEETS).forEach(function (key) {
      var img = new Image();
      img.src = SHEETS[key];
      img.onload = function () { images[key] = img; };
      img.onerror = function () { images[key] = null; };
    });
    preloadOv3();
  }

  function loadMapImage(name) {
    var img = new Image();
    img.src = 'assets/' + name;
    img.onload = function () { mapImages[name] = img; };
    img.onerror = function () { mapImages[name] = null; };
    return img;
  }
  var mapImages = {};

  // ov3 overworld art (Phase B wiring). One drawn map layer per
  // mapId in render(): gatehollow uses the town art, dreamrest the
  // snow art, road the road art, cragfall the cragfall art, saltquay
  // the harbor art. The grass art is the meadow tile art in
  // drawTile for gatehollow and the road, not a second map layer.
  // All ov3 files are 512x384 RGB except ov3_ow_grass (256x192 RGB),
  // the same 4:3 aspect as the 320x240 map, so the render layer
  // scales them exactly like the legacy map_<id>.png layer. The
  // frame is also RGB with no alpha, so render() draws only its
  // outer edge strips as a border, never the full image, or it
  // would cover the view. Dialog box, arrow, portrait frame and
  // D-pad are RGBA and draw directly. Missing ov3 art falls back
  // to the legacy map art, then to the procedural tiles.
  var OW_MAP_ART = {
    gatehollow: 'ov3_ow_town.png',
    dreamrest: 'ov3_ow_snow.png',
    road: 'ov3_ow_road.png',
    cragfall: 'ov3_ow_cragfall.png',
    saltquay: 'ov3_ow_harbor.png'
  };
  var OW_FILES = [
    'ov3_ow_grass.png', 'ov3_ow_town.png', 'ov3_ow_road.png',
    'ov3_ow_snow.png', 'ov3_ow_harbor.png', 'ov3_ow_cragfall.png',
    'ov3_ow_frame.png', 'ov3_cragfall_glimpse.png', 'ov3_dialog_box.png', 'ov3_dialog_arrow.png',
    'ov3_menu_panel.png',
    'tile_ground.png', 'tile_nature.png', 'tile_buildings.png',
    'tile_snow_harbor.png',
    'tile_sq_ground.png', 'tile_sq_roofs.png', 'tile_sq_walls.png',
    'tile_sq_decor.png', 'tile_interior.png'
  ];
  // OV6 tilesets: each sheet is 64x64, a 4x4 grid of 16x16 tiles.
  // Cell index is row-major: index = col + row * 4.
  // tile_ground.png: 0 grass plain, 1 grass flower, 2 grass tuft,
  // 3 grass dark, 4 path center, 5 path grass-top edge,
  // 6 path grass-bottom edge, 7 path grass-left edge,
  // 8 path grass-right edge, 9 corner grass top-left,
  // 10 corner top-right, 11 corner bottom-left, 12 corner bottom-right,
  // 13 tall grass, 14 tall grass flower, 15 water.
  // tile_nature.png: 0 water sparkle, 1 shore grass-top,
  // 2 shore grass-bottom, 3 shore grass-left, 4 shore grass-right,
  // 5 shore corner grass top-left, 6 corner top-right,
  // 7 corner bottom-left, 8 corner bottom-right, 9 tree full,
  // 10 tree trunk, 11 bush, 12 fence horizontal, 13 fence vertical,
  // 14 fence post, 15 rock.
  // tile_buildings.png: 0 roof red left, 1 roof red middle,
  // 2 roof red right, 3 roof blue left, 4 roof blue middle,
  // 5 roof blue right, 6 roof gold left, 7 roof gold middle,
  // 8 roof gold right, 9 wall plain, 10 wall window, 11 wall door,
  // 12 timber wall, 13 chimney, 14 steps, 15 signpost.
  // tile_snow_harbor.png: 0 frozen pond cracked (V21, was unused snow
  // grass), 1 snow grass tuft, 2 snow path center, 3 plain snow,
  // 4 frozen pond, 5 frozen pond sparkle, 6 snow pine,
  // 7 frozen pond deep (V21, was unused snow fence), 8 snow rock,
  // 9 snow over path blend (V20), 10 dock edge planks meeting water,
  // 11 frozen shore with ice lip (V36, was plain snow drift),
  // 12 wind ripple (V20), 13 gate arch,
  // 14 signpost on snow (V36, was a signpost on a grass tuft),
  // 15 frosted snow-bush (V36, was flower grass).
  // V47 ICE: cells 0/4/5/7 are redrawn full-bleed (ice to every
  // edge, deeper blue, bold cracks and glints), so adjacent pond
  // tiles merge into one frozen sheet instead of separate pale
  // ovals on snow. Cell 3 gains a pale-blue speckle. Cell 11
  // keeps its wavy ice lip. The drawTile overlay below adds the
  // snow edging where ice meets the snow field.
  // V11 SALTQUAY tilesets (tile_sq_*.png), drawn for the Saltquay
  // rebuild: the hometown gets its own ground, roofs, walls and
  // decor instead of the generic sheets. Same 4x4 layout.
  // tile_sq_ground.png: 0 plaza cobble A, 1 cobble B moss,
  // 2 cobble C crack, 3 dirt street, 4 dirt street pebbles,
  // 5 grass verge flowers, 6 grass tuft, 7 harbor planks,
  // 8 planks edge over water, 9 sand, 10 cobble edge top,
  // 11 cobble edge bottom, 12 cobble corner top-left,
  // 13 corner top-right, 14 corner bottom-left, 15 corner bottom-right.
  // tile_sq_roofs.png: per kind, left, middle, middle 2, right with
  // chimney or flag: 0-3 guild red tile (gold eave), 4-7 bank blue
  // slate, 8-11 market striped awning, 12-15 house brown shingle.
  // tile_sq_walls.png: per kind, plain, lit window, door, sign:
  // 0-3 guild (plaster, arched lit window, double door, sword sign),
  // 4-7 bank (stone, barred lit window, brass door, coin sign),
  // 8-11 market (stall back, counter, goods, lamp post),
  // 12-15 house (timber, lit window with flower box, door, net).
  // tile_sq_decor.png: 0 lamp post lit, 1 flower bed, 2 crate,
  // 3 barrel, 4 stone wall, 5 gate arch, 6 tree, 7 bush,
  // 8 dock edge planks over water, 9 water deep, 10 signpost,
  // 11 bollard, 12 net pile, 13 rope coil, 14 fish basket,
  // 15 barrel with rope.
  var TILE_SHEETS = {
    ground: 'tile_ground.png',
    nature: 'tile_nature.png',
    buildings: 'tile_buildings.png',
    snow: 'tile_snow_harbor.png',
    sqGround: 'tile_sq_ground.png',
    sqRoofs: 'tile_sq_roofs.png',
    sqWalls: 'tile_sq_walls.png',
    sqDecor: 'tile_sq_decor.png',
    interior: 'tile_interior.png'
  };
  var ov3Images = {};
  function ov3Image(name) {
    if (ov3Images[name]) return ov3Images[name];
    var img = new Image();
    img.src = 'assets/' + name;
    img.onload = function () { ov3Images[name] = img; };
    img.onerror = function () { ov3Images[name] = null; };
    ov3Images[name] = img;
    return img;
  }
  function ov3Ready(img) {
    return !!(img && img.complete && img.naturalWidth > 0);
  }
  function preloadOv3() {
    OW_FILES.forEach(function (name) { ov3Image(name); });
  }

  // Stale bottom canvas fix. The overworld owns only the top
  // canvas, so the bottom canvas keeps whatever the last screen
  // drew there (the VICTORY screen after a grid battle, the title
  // screen after the title). Clear it to black whenever the
  // overworld takes over, in start(). Never cleared per frame:
  // battles use the bottom canvas while they run.
  // OV4 FIX: clearing once in start() was not enough, because a
  // grid loop still running after the battle repaints its VICTORY
  // frame after start() returns. drawBottomView() below redraws
  // the overworld bottom view, and loop() calls it every frame
  // while the overworld runs, so the stale frame cannot persist
  // past one frame. The per-frame redraw is skipped while
  // state.mode is 'battle', so a live battle keeps its own bottom.
  function clearBottomCanvas() {
    try {
      var b = null;
      if (typeof FED13 !== 'undefined' && FED13.canvasBottom) b = FED13.canvasBottom;
      else if (typeof FED13 !== 'undefined' && typeof FED13.getScreen === 'function') b = FED13.getScreen('bottom');
      if (!b && typeof document !== 'undefined') b = document.getElementById('bottomScreen');
      if (!b) return false;
      var bctx = b.getContext('2d');
      if (!bctx) return false;
      var w = b.width || 256, h = b.height || 192;
      bctx.save();
      bctx.clearRect(0, 0, w, h);
      bctx.fillStyle = '#000000';
      bctx.fillRect(0, 0, w, h);
      bctx.restore();
      return true;
    } catch (e) { return false; }
  }

  // Overworld bottom view, the Poketch style panel from the engine
  // fallback overworld: trainer name, level and class, Cr wallet,
  // party count and location. drawBottomView() paints it over
  // whatever the last screen left, so a grid VICTORY frame is gone
  // the moment the overworld takes over, not just on first start.
  /* V234 BOTTOM TEXT FIT: the Main Mission band line was sized
   * by character math with about 6px margin at nominal 0.6em
   * monospace advance; on a wider substituted monospace the
   * line ran off the right edge in towns and on the Realm Map
   * (v233 play, lane4 shot 30-realm-map). Every bottom line
   * that can grow now measures itself and shrinks in 0.5px
   * steps until it fits its band, so no device font can clip
   * it. Paint only; text and geometry unchanged. */
  function fitBottomText(bctx, text, x, y, basePx, maxW) {
    var px = basePx;
    bctx.font = px + 'px monospace';
    while (px > 6.5 && bctx.measureText(text).width > maxW) {
      px -= 0.5;
      bctx.font = px + 'px monospace';
    }
    bctx.fillText(text, x, y);
    bctx.font = basePx + 'px monospace';
  }
  function drawBottomView() {
    try {
      var b = null;
      if (typeof FED13 !== 'undefined' && FED13.canvasBottom) b = FED13.canvasBottom;
      else if (typeof FED13 !== 'undefined' && typeof FED13.getScreen === 'function') b = FED13.getScreen('bottom');
      if (!b && typeof document !== 'undefined') b = document.getElementById('bottomScreen');
      if (!b) return false;
      var bctx = b.getContext('2d');
      if (!bctx) return false;
      var w = b.width || 256, h = b.height || 192;
      if (state.mode === 'realmloading') {
        bctx.save();
        bctx.clearRect(0, 0, w, h);
        drawRealmLoadingBottom(bctx, w, h);
        bctx.restore();
        return true;
      }
      var st = (typeof FED13 !== 'undefined' && FED13.state) || {};
      var t = st.trainer || {};
      var party = st.party || [];
      var cap = (st.wallet && typeof st.wallet.cap === 'number') ? st.wallet.cap : 1000000;
      bctx.save();
      bctx.clearRect(0, 0, w, h);
      bctx.fillStyle = '#0a0a1e';
      bctx.fillRect(0, 0, w, h);
      /* V94 M8: the trainer card is navy with a gold border and cream
       * text now, the same deck chrome as the pause menu and battle
       * buttons. The old pale mint slab clashed with the navy/gold
       * theme. Geometry and lines are unchanged. */
      bctx.fillStyle = '#1c2a4a';
      bctx.fillRect(6, 8, w - 12, 52);
      bctx.strokeStyle = '#d9a441';
      bctx.lineWidth = 2;
      bctx.strokeRect(7, 9, w - 14, 50);
      bctx.fillStyle = '#ffe9a8';
      bctx.font = '11px monospace';
      bctx.textBaseline = 'top';
      bctx.fillText(playerName(), 12, 14);
      // V43 FIXES: the card printed Lv 1 because nothing ever set
      // trainer.level; the story level 5 lives in flags.prologueLevel.
      // The card reads that flag when trainer.level is unset, so it
      // matches the story. Party and battle levels are untouched.
      bctx.fillText('Lv ' + (t.level || (st.flags && st.flags.prologueLevel) || 1) + '  ' + (t.klass || ''), 12, 30);
      bctx.fillText('Cr ' + formatCr(walletCr()) + ' / ' + formatCr(cap), 12, 44);
      bctx.fillStyle = '#c8c8e8';
      bctx.font = '10px monospace';
      bctx.fillText('D-pad: move  A: talk  X: menu', 10, 72);
      /* V94 M7: the count, the four slots and the Lead line all read
       * the same party array now. The old count added 1 for a
       * starter that was never in the array, so it read "Party: 1"
       * with four Empty slots and "Lead: none yet". A catch does
       * not change this line: catches go to the Monster Bank
       * roster by design (see onWildBattleEnd), the party is the
       * deployed team, so the count only moves when the party
       * itself changes. */
      fitBottomText(bctx, 'Party: ' + party.length + '  Location: ' + MAPS[state.mapId].name, 10, 88, 10, w - 20);
      bctx.fillStyle = '#8888aa';
      // V61 B-3: the bank caption belongs to Saltquay, the town
      // where the Monster Bank branch is, and to the bank menu
      // screen itself when the engine screen is not loaded. On
      // every other map it renders nothing.
      if (state.mapId === 'saltquay' || (state.submenu && state.submenu.title === 'Monster Bank')) {
        bctx.fillText('Monster Bank: your stored Wildlife.', 10, 104);
      }
      // V32 BOTTOM SCREEN: a party strip and a minimap fill the empty
      // lower half while walking.
      // V33: all four party slots always render, so the strip is
      // visible even with an empty party; empty slots are dim
      // outlines labelled Empty. A bag line, a lead line and a
      // Main Mission 1 objective band fill the rest of the half.
      // V43 A12: each party chip carries a live HP bar (current over
      // max, same green/yellow/red bands as the battle HP bar), and
      // the lead line names the lead's HP numbers. Chips grow to 26
      // tall so the bar clears the Lv line; bag and lead lines move
      // down 2px to match. No line is duplicated from elsewhere.
      for (var pi = 0; pi < 4; pi++) {
        var pbx = 10 + pi * 42, pby = 116;
        if (pi < party.length) {
          bctx.fillStyle = '#1c2a4a';
          bctx.fillRect(pbx, pby, 40, 26);
          bctx.strokeStyle = '#d9a441';
          bctx.lineWidth = 1;
          bctx.strokeRect(pbx + 0.5, pby + 0.5, 39, 25);
          bctx.fillStyle = '#ffe9a8';
          /* V38 L7: the chip name was cut to 7 chars at 8px, so
           * "Aelindra" read "Aelindr". The chip is 40 wide now and
           * the name draws at 7px, so 8 chars (33.6px) fit inside
           * the 37px text area with room to spare. */
          bctx.font = '7px monospace';
          bctx.fillText(String(party[pi].name || '?').slice(0, 8), pbx + 3, pby + 3);
          bctx.fillStyle = '#c8c8e8';
          bctx.font = '8px monospace';
          bctx.fillText('Lv ' + (party[pi].level || 1), pbx + 3, pby + 12);
          var php = (typeof party[pi].hp === 'number') ? party[pi].hp : (party[pi].maxHp || 1);
          var pmax = party[pi].maxHp || 1;
          if (!state._dispHp) { state._dispHp = []; }
          var disp = state._dispHp[pi];
          if (typeof disp !== 'number') { disp = php; }
          disp += (php - disp) * 0.2;
          if (Math.abs(php - disp) < 0.5) { disp = php; }
          state._dispHp[pi] = disp;
          var pratio = Math.max(0, Math.min(1, disp / pmax));
          bctx.fillStyle = '#101030';
          bctx.fillRect(pbx + 3, pby + 21, 34, 3);
          bctx.fillStyle = pratio > 0.521 ? '#38b838' : pratio > 0.208 ? '#e8c838' : '#e83838';
          bctx.fillRect(pbx + 3, pby + 21, Math.round(34 * pratio), 3);
        } else {
          bctx.strokeStyle = '#5a5a78';
          bctx.lineWidth = 1;
          bctx.strokeRect(pbx + 0.5, pby + 0.5, 37, 25);
          bctx.fillStyle = '#8888aa';
          bctx.font = '8px monospace';
          bctx.fillText('Empty', pbx + 3, pby + 8);
        }
      }
      // V43 MINIMAP (A29/A35/B12/B23/B34): the flat palette painted
      // houses the same pale tan as the path (#f5e6c8 vs #d5c69a), so
      // Gatehollow read as one beige blob. Houses now get distinct
      // amber/blue/terracotta fills, the path darkens to warm tan,
      // the exit goes gold, and flower beds go pink so they stop
      // reading as grass. The red marker and white outline are
      // unchanged below.
      // V43 FIXES: the street '.' was pale tan (#b89b5e), nearly the
      // same as the house amber (#c98a2e), so Gatehollow read as one
      // tan blob. The street is now dark brown (#7d5a28) and houses
      // go gold (#d9a441), so street, houses and green grass read
      // apart. The red marker is unchanged.
      // V55 MINIMAP: the 25-color palette read as colored noise at
      // play size: every 1-2 tile decor char (lamp, crate, sign,
      // fence, dock) got its own near-tan color, and the 1px white
      // NPC dots speckled the 3px blocks. The palettes below are
      // cut to the shapes that matter at 3px: ground, tall grass,
      // wall/tree, path, water, buildings, plaza, exit, plus one
      // landmark each (boardwalk, sand, flowers on flat maps).
      // Any char not listed falls back to the ground color in the
      // loop below (grass green, snow white, wood floor), so small
      // decor stops adding noise. Bigger blocks were not possible
      // without rewriting the HUD: 4px blocks need 80px and the
      // party strip ends at x176, so the minimap cannot grow
      // right without overlapping it.
      /* V94 M8: higher contrast. The flat ground fallback and the
       * grass were bright lime (#58b368/#5cb868), nearly the same
       * luminance as the gold houses, so the town plan washed out.
       * Ground and grass go darker green, houses and path stay
       * bright, so buildings and roads read apart at 3px. */
      var mmFlat = { '#': '#14532a', '~': '#1f6fb0', 'g': '#1d7a3d', ',': '#3f9a4a', '.': '#7d5a28', 'E': '#e8b820', 'H': '#d9a441', 'G': '#d4a017', 'B': '#d9a441', 'M': '#d9a441', 'P': '#d8d8d8', 'w': '#a8763e', 'a': '#e8d8a0', 'F': '#c25a8a' };
      // V37 FIX: Dreamrest is a snow town, but the flat palette
      // still painted its border walls green (#1e6b34, 594 px) and
      // its tall grass pale sage green (#b9cfc0, 108 px), so the
      // minimap read as a green-framed map. The snow palette now
      // covers every tile char: white/pale-blue snow ground,
      // ice-blue ponds, dark slate rock for the border walls and
      // dark pine for the tall-grass scrub. No grass green is left.
      // V43 MINIMAP: the snow palette also painted houses, path and
      // ground in near-identical pale blues (#c9d6e6/#d3dce8/#e9eef5).
      // Houses go blue-grey, the temple stays gold, the path darkens
      // to blue-grey, and the exit goes gold, so the town plan reads.
      // V47 FIXES FLOORS: the snow palette still read as one pale
      // wash (houses #7a9cc8 vs path #b9c8dd vs ground #f2f6fb), and
      // the tall-grass 'g' bars were dark green slabs on white snow.
      // Houses go a stronger blue, the path a darker slate, ice a
      // deeper blue, and tall grass a pale frosted green, so the town
      // plan reads and the grass stops looking like stray marks.
      // V55 MINIMAP: same cut as the flat palette: snow ground,
      // frosted tall grass, slate walls, slate path, ice water,
      // blue houses, gold temple and gold exit. Everything else
      // falls back to snow white, so no stray decor color remains.
      var mmSnow = { '#': '#3c4a5e', ',': '#f2f6fb', '.': '#5a6f92', '~': '#5f9fd0', 'g': '#a8c8b8', 'E': '#e8b820', 'H': '#2f5aa8', 'G': '#d4a017' };
      // V43 MINIMAP: interiors painted as a solid tan block because
      // the flat palette maps walls '#' to tree green and floors '.'
      // to path tan. The interior palette is a floor plan: dark
      // timber walls, warm wood floor, red rugs, teal mats, blue
      // beds, orange fireplace, gold exit.
      // V55 MINIMAP: the interior palette is unchanged: every
      // entry is a distinct room feature (wall, floor, rug, mat,
      // bed, fire, exit), so the plan already reads as rooms.
      // The loop fallback below now covers interiors with the
      // wood floor instead of grass green for any unlisted char.
      var mmInterior = { '#': '#4a2f18', '.': '#c8a86a', 'R': '#962c28', 'o': '#2a8a7a', 'W': '#ffbe5a', 'F': '#e86a2a', 'K': '#3a3a4a', 'T': '#8a6a42', 'C': '#7a5230', 'B': '#4a7ec2', 'S': '#6a4a28', 'D': '#5d3a1a', 'J': '#3a8a48', 'L': '#3a3a4a', 'E': '#e8b820', 'N': '#b89a3a', 'U': '#5a7a9a', 'V': '#9a4a6a', 'X': '#a8c8d8', 'Y': '#c85ac8' };
      var mmIsSnow = (state.mapId === 'dreamrest');
      var mmPal = INTERIOR_MAPS[state.mapId] ? mmInterior : (mmIsSnow ? mmSnow : mmFlat);
      var mmIsInterior = !!INTERIOR_MAPS[state.mapId];
      var mmX = 186, mmY = 116, mmS = 3;
      var mmMap = MAPS[state.mapId];
      bctx.fillStyle = '#101030';
      bctx.fillRect(mmX - 2, mmY - 2, 64, 49);
      for (var mmy = 0; mmy < 15; mmy++) {
        for (var mmx = 0; mmx < 20; mmx++) {
          var mmTile = tileAt(mmMap, mmx, mmy);
          // V55 MINIMAP: unlisted chars fall back to the ground
          // color (grass, snow, wood floor), never to a stray tint.
          // V70 FIX 2: the minimap rug color follows the room's
          // rug color (Harbor red, cottage teal, Home green).
          var mmCol = mmPal[mmTile];
          if (mmIsInterior && mmTile === 'R') {
            mmCol = state.mapId === 'saltquay_cottage' ? '#2f6a72' : state.mapId === 'gatehollow_home' ? '#3d6a38' : '#962c28';
          }
          bctx.fillStyle = mmCol || (mmIsInterior ? '#c8a86a' : (mmIsSnow ? '#e9eef5' : '#2e7a38'));
          if (mmTile === 'E') { bctx.save(); bctx.globalAlpha = 0.75 + 0.25 * Math.sin(Date.now() / 600); }
          bctx.fillRect(mmX + mmx * mmS, mmY + mmy * mmS, mmS, mmS);
          if (mmTile === 'E') { bctx.restore(); }
        }
      }
      bctx.strokeStyle = '#d9a441';
      bctx.lineWidth = 1;
      bctx.strokeRect(mmX - 1.5, mmY - 1.5, 63, 48);
      var ptxF = (state.player.px || 0) / TILE;
      var ptyF = (state.player.py || 0) / TILE;
      /* V42 MAPS: the old pale gold marker blended into dirt, snow
       * and tan minimap colors. A white outline ring with a bright
       * red center reads on every map, interiors included.
       * V55 MINIMAP: the 1px white NPC dots are gone: at 3px a
       * 1px speck inside a block read as dirt on the map. The
       * 2px green wild dots stay: they are gameplay info, where
       * the wilds are. */
      state.wild.forEach(function (mw) {
        bctx.fillStyle = '#7dff8a';
        bctx.fillRect(mmX + Math.round(mw.px / TILE) * mmS, mmY + Math.round(mw.py / TILE) * mmS, 2, 2);
      });
      var ptx = Math.round(ptxF * mmS), pty = Math.round(ptyF * mmS);
      /* V94 M8: the player dot was a 3px red speck inside a 5px
       * white square, easy to lose on the map. It is a clear
       * white/gold dot now: a 7px white square, a gold center,
       * and a stronger pulsing gold ring around it. */
      var ringA = 0.7 + 0.3 * Math.sin(Date.now() / 500);
      bctx.strokeStyle = 'rgba(255,210,90,' + ringA.toFixed(3) + ')';
      bctx.lineWidth = 1;
      bctx.strokeRect(mmX + ptx - 3.5, mmY + pty - 3.5, mmS + 6, mmS + 6);
      bctx.fillStyle = '#ffffff';
      bctx.fillRect(mmX + ptx - 2, mmY + pty - 2, mmS + 4, mmS + 4);
      bctx.fillStyle = '#e8b820';
      bctx.fillRect(mmX + ptx, mmY + pty, mmS, mmS);
      // V33: bag line, lead line and objective band fill the lower
      // half below the party strip. All values are live state.
      var bag = (st.bag) || {};
      bctx.fillStyle = '#c8c8e8';
      bctx.font = '8px monospace';
      fitBottomText(bctx, 'Bag: Snare Orbs ' + (bag.snareOrbs || 0) + '  Potions ' + (bag.potions || 0), 10, 146, 8, w - 20);
      // V43 A12: the lead line also carries the lead's live HP numbers.
      var leadHp = '';
      if (party.length && typeof party[0].hp === 'number' && party[0].maxHp) {
        var leadDisp = (state._dispHp && typeof state._dispHp[0] === 'number') ? Math.round(state._dispHp[0]) : party[0].hp;
        leadHp = '  HP ' + leadDisp + '/' + party[0].maxHp;
      }
      var leadLine = party.length
        ? 'Lead: ' + String(party[0].name || '?') + ' Lv ' + (party[0].level || 1) + leadHp
        : 'Lead: none yet';
      fitBottomText(bctx, leadLine, 10, 158, 8, w - 20);
      bctx.fillStyle = '#1c2a4a';
      bctx.fillRect(10, 170, w - 20, 16);
      bctx.strokeStyle = '#d9a441';
      bctx.lineWidth = 1;
      bctx.strokeRect(10.5, 170.5, w - 21, 15);
      bctx.fillStyle = '#ffe9a8';
      // V37 FIX: after the trial win the band said Main Mission 1
      // was still open, pitching it as untaken on every screen.
      // Post-trial it says DONE instead.
      var mm1Done = st.flags && st.flags.mainMission1Complete;
      fitBottomText(bctx, mm1Done ? 'Main Mission 1: DONE - Maren Saltwright beaten' : 'Main Mission 1: Maren Saltwright - 1,000,000 Cr', 14, 175, 8, w - 34);
      bctx.restore();
      return true;
    } catch (e) { return false; }
  }

  // Speaker portraits for the overworld dialogue box. Dialogue
  // lines carry the speaker as a "Name: text" prefix; the portrait
  // file is the existing p_<id>.png for that speaker. Speakers
  // with no portrait file get no portrait and no frame, and the
  // text keeps its full width. No dialogue text is changed.
  var SPEAKER_PORTRAITS = {
    'Bram Hollis': 'assets/p_guildmaster.png',
    'Warden Mirelle Voss': 'assets/p_mirelle.png',
    'Mirelle Voss': 'assets/p_mirelle.png',
    'Warden Wren Hallowlight': 'assets/p_wren.png',
    'Wren Hallowlight': 'assets/p_wren.png',
    'Broker Voss': 'assets/p_voss.png',
    'Guildmaster': 'assets/p_guildmaster.png',
    'Guild Clerk Petra': 'assets/p_guild_clerk.png',
    'Maren Saltwright': 'assets/p_maren.png',
    'Wisp': 'assets/p_wisp.png'
  };
  var portraitImages = {};
  function portraitImage(file) {
    if (portraitImages[file]) return portraitImages[file];
    var img = new Image();
    img.src = file;
    img.onload = function () { portraitImages[file] = img; };
    img.onerror = function () { portraitImages[file] = null; };
    portraitImages[file] = img;
    return img;
  }
  function speakerPortraitFile(line) {
    var m = String(line || '').match(/^([^:]{1,30}):\s/);
    if (!m) return null;
    var name = m[1];
    if (name === 'Rival' || name === 'Neighbor') {
      return playerIsGirl() ? 'assets/p_neighbor_boy.png' : 'assets/p_rival_girl.png';
    }
    if (name === 'You') {
      var race = String(((FED13.state && FED13.state.trainer) || {}).race || 'Solar').toLowerCase();
      return 'assets/p_trainer_' + (playerIsGirl() ? 'girl' : 'boy') + (race === 'polar' ? '_polar' : '') + '.png';
    }
    return SPEAKER_PORTRAITS[name] || null;
  }

  // Map legend:
  // # tree or wall (solid)  . path or grass (walkable)
  // , meadow grass (walkable)  g tall grass (walkable, Wildlife live here)
  // ~ water (solid)  H house  G guild hall  B Monster Bank  M market
  // E exit tile (walkable, triggers a map transition)
  // V19: S signpost  N standing stone  U shrine  C crate  F flower bed
  // L lamp post  V fence (nature 12/13/14 by neighbours)  J potted
  // plant (interiors). All solid decor. Q stays free.
  // All maps are 20 wide by 15 tall.
  var MAPS = {
    gatehollow: {
      name: 'Gatehollow',
      file: 'map_gatehollow.png',
      desc: 'Home town at the foot of the mountain, in the 14th world.',
      // V24 D14: the dirt street runs cols 8-11, rows 4-13, one
      // continuous street from the house row to the south exit.
      // Only '.' replaces ',' or '#' or one 'F' inside that band;
      // no door, exit, spawn or waypoint tile moves.
      // V113 F-113-03: the dirt street's west edge ran straight
      // at col 8 for nine tiles (rows 4-12). Two grass bites at
      // (8,7) and (8,10) step the edge in and break the run into
      // three short segments. Both changes are '.' to 'g' (dirt
      // to grass tuft), walkable to walkable, on the street edge:
      // the col 9 exit line, the start (10,12) and the lamps are
      // untouched, and NPC roams check walkability.
      // V127 A-03: five more grass bites on the street edges, so
      // the ribbon stops running straight: west (8,5) and (8,9),
      // east (11,6), (11,9) and (11,11), joining the V113 bites
      // at (8,7) and (8,10). All '.' to 'g', walkable to walkable;
      // the col 9 exit line, the start (10,12) and the lamps are
      // untouched, and NPC roams check walkability.
      rows: [
        '####,##########,####',
        '#,,,#,,,,,,,#,,#,,,#',
        '#.HHHH.##,.HHHH.,#,#',
        '#.HHHH.##,.HHHH.,#,#',
        '#,F...,#......F,,#,#',
        '#,,S...,g......,S#,#',
        '#,,.g..,...g.....,,#',
        '#,.g..,,g.....gg.,,#',
        '#,....,#.......,,#,#',
        '#,,..,,,g..g..,,,#,#',
        '#,,.....g....,,,,,,#',
        '#,,..,,,...g,,,,,g,#',
        '#,,,,,,L...L,,,,,#,#',
        '#,,,,,,#LEL#,,,,,,,#',
        '####################',
      ],
      exits: { south: { to: 'road', x: 9, y: 1, dir: 'down' } },
      start: { x: 10, y: 12, dir: 'up' }
    },
    dreamrest: {
      name: 'Dreamrest',
      file: 'map_dreamrest.png',
      desc: 'Snowy mountain temple town, home of the dreamsages, in the 14th world.',
      // V47 FIXES FLOORS: row 1 ice bars are gone (a 1-tile ice strip
      // between the border and the houses can never read as a pond,
      // only as blue bars). V52 FLOORS: the ponds are bigger blobs,
      // not strips. The east pond is 2-3-3-2 (rows 6-9, leaning
      // left as it descends) and the west pond is 2-4-3 (rows 8-10),
      // so each reads as a frozen pool with an ice interior, not a
      // flat blue bar against the wall. V107 F-2: the west pond was
      // 3+2 (rows 9-10) with no interior tile at all, every tile a
      // lip or rim, so it read as a flat ice slab. Rows 8-10 give
      // it a mid (5) and deep (7) interior on row 9, like the east
      // pond. Four ground-to-water tiles only, no sign, NPC roam
      // spawn, exit or start moves; roams check walkability.
      // V113 F-113-03: the three 'gg' tall-grass patches were
      // straight 2x2 squares (rows 6-7) and 2-wide strips (row
      // 11), reading as flat pale-green bands against the snow.
      // One snow bite per patch staggers them into diagonals and
      // single tufts. All six changes are 'g' to ',' (snow),
      // walkable to walkable, in open square ground: no wild
      // spawns (Dreamrest is safe ground), no NPC roam, sign,
      // exit or start tile moves.
      // V132 FIXES (item 2): the west pond was 2-4-3 (rows 8-10)
      // with a straight top edge and a straight left edge, reading
      // as an ice slab. It is now 2-3-2 like the east pond (rows
      // 6-9, 2-3-3-2), leaning right as it descends: row 9 gives
      // up (5,9), row 10 gives up (2,10). The row-9 interior tile
      // (3,9) keeps water on all four sides, so the V107 mid/deep
      // interior survives. Both tiles are water-to-snow; (5,9)
      // sits inside the townDream1 roam, which checks walkability,
      // and Dreamrest has no wild spawns on either tile.
      // V140 POCKET: row 1 tiles (9,1) and (10,1) were a sealed
      // 2-tile pocket, walled by '#' at (8,1) and (11,1), the north
      // border row 0, and the GGGG guild block at rows 2-3. Offline
      // BFS from (9,1) reached exactly those 2 tiles, so the
      // snowpath walk (9,1) to (9,12) had no path. One tile opens
      // it: (11,1) '#' to ',' joins the pocket to the east stretch
      // of row 1. NOTE: the fix brief said (10,1), but (10,1) is
      // already ',' in this file; the east wall is (11,1). Row 0
      // above it stays '#', so the map edge stays closed. Nothing
      // uses (11,1): no sign, building, NPC roam, wild spawn,
      // exit, or start. Verified by offline BFS after the edit:
      // (9,1) to (9,12) in 17 steps.
      rows: [
        '####,########,###,##',
        '#,#,,,,,#,,,,,,,,#,#',
        '#.HHHH..GGGG..HHHH.#',
        '#.HHHH..GGGG..HHHH.#',
        '#,....,S....,,....,#',
        '#,,S,,,,,..,,,,,S,,#',
        '#,,.g,.,,..,,.,g.~~#',
        '#,,.,g.,,..,,.g,~~~#',
        '#,,~~,,,L..,.,,~~~,#',
        '#,~~~,,,,..,L,,~~,,#',
        '#,,~~,,L,...,,,,,,,#',
        '#,,.g,.,,..L,.g,..,#',
        '#,,,,,,,,..,,,,,,,,#',
        '#,,,,,,#LEL#,,,,,,,#',
        '####################',
      ],
      exits: { south: { to: 'road', x: 9, y: 1, dir: 'down' } },
      start: { x: 10, y: 12, dir: 'up' }
    },
    road: {
      name: 'Pilgrim Road',
      file: 'map_road.png',
      desc: 'The pilgrim road down from the Gatehollow Gate to Cragfall.',
      // V21 ROAD WIGGLE: the path steps left and right by one tile
      // every two rows (rows 4-5 widen left, 6-7 widen right, 10-11
      // widen left, 12 widens right), so the road edge never runs
      // straight for more than two tiles. Column x9 stays dirt in
      // every row, so the gate seal walk, the road walk waypoints
      // and both exits are untouched. No NPC, wild patch, shrine,
      // signpost or stone moves. V36: the pond DOES move: rows 6 and
      // 8 give up col 18 so the pond is a rounded pool with a grass
      // shore on all four sides instead of a block against the wall.
      // V47 KIDNEY: the pond was still a 2-3-2 block with straight
      // sand bands, so it read as a rectangle. Row 8 shifts left
      // (pond 15-16, was 16-17) around the unchanged rows 6 (16-17)
      // and 7 (15-17), so the outline is a bean leaning left at
      // the bottom, not a block, with grass shore on all sides.
      // Both moved tiles are grass-to-water or water-to-grass
      // only; wild wander and NPC roams check walkability, and the
      // pilgrim roam already contains pond water, so nothing stalls.
      // V47 FIXES FLOORS: (17,6) and (16,8) go back to grass, so the
      // pond is a stepped diamond (row 6 x16, row 7 x15-17, row 8
      // x15), not a 3x3 block missing corners. The shore art loses
      // its stark white foam line in the same pass.
      // V49 FLOORS: the signpost moves one tile east, (16,5) to
      // (17,5), so the top pond tile (16,6) has grass above it and
      // the pond is grass-shored on all four sides. The SIGNS entry
      // moves with it; the tile it leaves behind is plain grass.
      // V91 D2: the lone dirt tile at (5,9) was a splat in the
      // grass, so it is tall grass now, beside the fenced flower
      // row at (6-8,9). Three tall-grass patches get a real fence
      // section each, two stacked V tiles apiece, which the V
      // branch renders as the brown fence-rail cell (nature 13):
      // (2,2) pairs with the existing post at (2,3) west of the
      // north-west patch, (12,2) and (12,3) west of the
      // north-east patch, (2,11) and (2,12) west of the
      // south-west patch. Every fence tile is outside all NPC
      // roams, clear of the road walk x9 line, clear of the sign
      // approach, and leaves every wild patch open on three
      // sides, so no wild or NPC is fenced in. V tiles are solid,
      // so the rails block movement like a fence should. The
      // shrine spur on row 4 stays: it is the shrine approach,
      // and the repaint below makes it read as a side path, not
      // a splat.
      // V95 OBS-91-03: the V47 stepped diamond (row 6 x16, row 7
      // x15-17, row 8 x15) still read as a plus/cross at play scale:
      // one-wide top and bottom arms, offset, around a three-wide
      // middle bar. (15,6) and (16,8) go back to water, so the pond
      // is a 2-3-2 bean (rows 6 x15-16, 7 x15-17, 8 x15-16) with no
      // one-wide arm left. The V47 rectangle worry no longer applies:
      // the V74 repaint keys bands on the global row, breaks the foam
      // into dashes, and cuts grass corners, so the fuller shape reads
      // as a rounded pool, not a block. Both tiles are grass-to-water
      // only; no wild spawn, NPC roam (road has no NPCs), sign,
      // shrine, exit, or road-walk tile moves, and water stays solid
      // with wander checking walkability.
      // V108 POND: the v108 freeroam close-up proves the V95 worry
      // still applies: at play scale the bean reads as a flat blue
      // rectangle, because its middle row sticks out one tile to
      // the east (17,7), toward the border, and the outline is a
      // 2-3-2 block with a hard right edge. The pond moves one
      // tile west: (17,7) goes back to grass and (14,7) goes to
      // water, so the pond is a 2-3-2 diamond (rows 6 x15-16,
      // 7 x14-16, 8 x15-16) with a straight east edge, two grass
      // tiles of buffer to the border, and grass shore on all four
      // sides. The named reed tile (14,7) is water now; the general
      // reed pass below paints reeds on the new east bank (17,7)
      // instead. No wild spawn (nearest w6 at (13,8)), no NPC roam
      // (town2 roam is y8-10, x12-16), no sign, shrine, exit or
      // road-walk move; water stays solid with wander checking
      // walkability. The big lily pad moves with the pond centre
      // to (15,7) below.
      // V110 BEAN FIX: the V108 west move (row 7 x14-16) broke the
      // chain disk spec, which wants the V95 2-3-2 east bean (row 7
      // x15-17). Row 7 moves back east: (14,7) to grass, (17,7) to
      // water. Same safety as V108: no wild spawn, NPC roam, sign,
      // shrine, exit or road-walk move; water stays solid.
      // V132 FIXES (item 2): the road pond was 2-4-2 (rows 6-8)
      // with a straight top edge and a hard east edge, reading as
      // a blue rectangle. It is now 2-3-3-2 like the Dreamrest east
      // pond, leaning right as it descends: row 7 gives up its west
      // lobe (14,7), row 8 gains (17,8), row 9 gains (15,9) and
      // (16,9). The V95/V110 east-bean worry is superseded by this
      // shape, which is the east pond's own proven outline. The
      // lily pad (15,7) stays water; no wild spawn, NPC roam (the
      // town2 roam checks walkability), sign, shrine, exit or
      // road-walk tile moves; the general reed pass below paints
      // the new banks on its own.
      rows: [
        '####################',
        '#,,,,,,,LE,LV,,,,,,#',
        '#,Vgg,,,..,,Vgg,,F,#',
        '#FVFg,,,..,,Vgg,,,,#',
        '#VU.......,SCC,,,,,#',
        '#.V##,,,...,,##,,S,#',
        '#,,##,,,,...,##~~,,#',
        '#,,gg,,,,...gg,~~~,#',
        '#,,g,g....,,,g,~~~,#',
        '#,#S,gFNF.,,,,,~~,,#',
        '#,###,,...,,,##,,,,#',
        '#,VF,,,,...,,,,,,C,#',
        '#,Vgg,,,,...,gg,,,,#',
        '#,V,,,,,,E,,,,,,,,,#',
        '####################',
      ],
      exits: {
        north: { to: 'gatehollow', x: 9, y: 12, dir: 'up', sealed: true },
        south: { to: 'cragfall', x: 9, y: 1, dir: 'down' }
      },
      start: { x: 10, y: 1, dir: 'down' }
    },
    cragfall: {
      name: 'Cragfall',
      file: 'map_cragfall.png',
      desc: 'Rocky road town on the highland road above Saltquay.',
      rows: [
        '####################',
        '#,,,,,,,,E,,,,,,,,,#',
        '#,HHHH,,,,,HHHH,,#,#',
        '#,HHHH,,,,,HHHH,,#,#',
        '#,,....,,,,....,,#,#',
        '#,....,##,,....,,#,#',
        '#,.gg.,,##,,.gg..,,#',
        '#,,.gg.,,,,,.gg..,,#',
        '#,,....,,,,....,,#,#',
        '#,,S,,,MMMM,,,,,S#,#',
        '#,,,,,,MMMM,,,,,,#,#',
        '#,,,,,,,,,,,,,,,,#,#',
        '#,,gg,,,,,,,,gg,,#,#',
        '#,,,,,,,,E,,,,,,,,,#',
        '####################',
      ],
      exits: {
        north: { to: 'road', x: 9, y: 13, dir: 'up' },
        south: { to: 'saltquay', x: 9, y: 1, dir: 'down' }
      },
      start: { x: 10, y: 1, dir: 'down' }
    },
    saltquay: {
      name: 'Saltquay',
      file: 'map_saltquay.png',
      desc: 'Harbor town on the Realm Map. The guild job board is here.',
      // V11 SALTQUAY REBUILD: same 20x15, same exit (9,1), same
      // arrival (10,1), same building blocks (guild 2-5, bank 11-14
      // on rows 2-3; house 2-5, market 11-14 on rows 6-7), same tall
      // grass patches (rows 10-11, x3-4 and x13-14), same water at
      // (9,13) and (10,13), now run the whole south edge as the
      // harbor. New chars: P plaza cobbles, w harbor boardwalk,
      // a sand, F flower bed, L lamp post, C crate or barrel,
      // D dock decor, S signpost. The center is a cobble plaza
      // around the dirt street from the gate to the harbor, with
      // grass verges, flower beds, lamps, and the boardwalk along
      // the water. NPC roam patches and wild spawns are unchanged
      // and stay walkable; the signs at (3,9) and (15,9) are now
      // visible signposts on their own tiles.
      // V11 HOUSES (2026-11-25): a second house, the Net-Mender
      // cottage, stands at 15-18 on rows 2-3, door at (16,3). It
      // replaces grass verge only. No door, exit, sign, NPC roam or
      // wild spawn moves. It renders from the house brown shingle
      // tiles, the same as the harbor house.
      // V22 HARBOR WATER: row 11 is a dirt quay now, not grass
      // verge, so the row 12 water no longer takes the dock-edge
      // plank cell (waterTile fires it only when grass is above)
      // and reads as open harbor water next to row 13: two rows
      // of water at a glance. The tall grass wild patches stay,
      // the harbor front stays walkable end to end, no NPC roam,
      // wild, exit, door or guild door moves. Row 12 keeps its
      // three piers, two docks and two lamps.
      // V62 SALTQUAY CHOKE FIX: (16,10) was F flower bed, the second
      // single-tile wall sealing the east grass pocket: the pocket then
      // connected only through (16,11), so one parked NPC sealed it.
      // Now (16,10) is meadow grass, a second entrance, so no single
      // parked NPC can seal the pocket. Nothing else moves.
      // V96 PLAZA CORNERS: the cobble plaza read as flat grey at
      // its bare corners. Five props on plaza tiles, all clear of
      // NPC roams, door stands, signs and wilds: the north-east
      // crate pair (17,5)-(18,5) extends west to (16,5); the
      // south-east corner gets a crate at (15,8) and a lamp at
      // (16,8); the south-west corner gets a lamp at (2,5) and a
      // crate at (2,8). Each new crate joins the dirtDecorGround
      // list below, so it stands on dirt with the procedural crate
      // overlay, not the grass-backed art cell. No roam, door,
      // sign, wild, exit or spawn moves; the plaza stays open
      // around every prop.
      // V102 HARBOR COVE: the harbor water was a ruler-straight
      // two-row band across the whole south edge, its top edge
      // never varying. Row 12 gives up two water tiles to a sand
      // cove (x6-7, a small beach inlet) and one to an east beach
      // (x18, beside the east pier), so the waterline steps south
      // in two places instead of running straight. 'a' sand is
      // walkable (not in SOLID), the boat at (9,12)-(10,12) and
      // all three piers are untouched, and water stays blocking
      // at row 13 under the cove, so no pier walk or boat changes.
      // The Saltquay Townsfolk roam (14-18, 10-12) already covers
      // the east pier tile; the new beach tile is open quay like it.
      // V127 NIT 8: the cove and east beach broke the waterline in
      // two spots only. Two more sand inlets join them, (12,12)
      // and (16,12), so the top edge steps south in four places.
      // 'a' sand is walkable, the boat at (9,12)-(10,12) and all
      // piers and docks are untouched, and water stays blocking
      // at row 13 under the new inlets.
      rows: [
        '####################',
        '#,,,,,,,LE,L,,,,,,,#',
        '#.GGGG.,,,.BBBBHHHH#',
        '#.GGGG.,,,.BBBBHHHH#',
        '#FPPPPPSP..PPPPPPFF#',
        '#PLPPPPPP..LPPPPCCC#', /* V211 sign pocket lamp gap */
        '#.HHHHPPP..MMMMPPP,#', /* V211 east alley to cottage */
        '#.HHHHPPP..MMMMPCP,#',
        '#,CPPPPPP..PPPPCLD,#',
        '#,FS.,.,,,.,.,,SgFg#',
        '#,,gg,,,,,,,,gg,,gg#',
        '#..gg........gg....#',
        '#~LwDDaaL~~waL~Dawa#',
        '#~~~~~~~~~~~~~~~~~~#',
        '####################',
      ],
      exits: { north: { to: 'cragfall', x: 9, y: 13, dir: 'up' } },
      start: { x: 10, y: 1, dir: 'down' }
    },
    // V94 INTERIORS FIX (2026-12-05): the three rooms are now
    // single-screen 16x12 rooms, not 20x15 maps sharing one
    // layout. The whole room is always in the 16x12 view: the
    // north wall (rows 0-1) is visible at spawn, the south wall
    // (row 11) sits behind a furnished row 10, and the camera
    // never pans, so no furniture is ever cut off at an edge.
    // Chars, interior only: # timber wall, . wood floor, R woven
    // rug (walkable), o woven floor mat (walkable, the spawn tile),
    // W window with evening light, F fireplace, K iron stove,
    // T table, C chair, B bed, S shelf with jars, L wall lantern,
    // D crate, E the door out (row 10, the exit tile). The door
    // out is an E tile with a south exit, so walking down through
    // it returns the player to the exact door tile outside,
    // facing out. Every furniture piece sits against a wall:
    // rows 2 and 10 hug the north/south walls, cols 1 and 14
    // hug the side walls, and the centre holds only the rug and
    // open floor. The fireplace and stove sit on the north wall
    // where the spawn camera sees them: Harbor F (7,2), cottage
    // K (4,2), Home F (7,2). Spawn is (8,7) on the mat in Harbor
    // House and Home, (9,7) in the cottage, three rows above the
    // E door at (8,10). The cottage (8,7) holds a chair, so its
    // mat sits one tile east of the door column. The Fisher (14,5), Net-Mender
    // (8,4) and Home letter table (14,5) keep their tiles; the
    // tiles the player faces them from stay open floor.
    harbor_house: {
      name: 'Harbor House',
      file: 'map_saltquay.png',
      desc: 'Harbor House interior, Saltquay. Nets dry by the window.',
      // V94 INTERIORS FIX: fisher's home, rebuilt as its own
      // room. North wall: bed and fireplace between the windows.
      // West wall: shelf, drying rack, net pile, supper table
      // and chair, bait table and chair mid-room. East wall: net
      // pile, crate, drying racks, the Fisher under the east
      // window, crate and shelf by the south door. Centre: one
      // wide red 7x3 rug plus a small west rug, open floor.
      // South wall: crates, shelf, plant and lantern behind
      // the door.
      // V111 F-B5/F-B6: the west supper table and chair move to
      // the south wall, the east crate moves to the south wall,
      // a fishing-gear drying rack (X) joins the north wall east
      // of the window, and a middle table with a chair plus a
      // crate fill the empty middle band east of the rug.
      // V113 F-113-02: bare floor was 66.7% (84 floor vs 42
      // furniture over 126 walkable tiles). Seventeen more pieces
      // join, all from the existing interior art (no new assets):
      // a shelf between the bed and fireplace, a plant in the
      // north-east corner, a crate on the east wall, a crate and
      // a rack east of the rug, a crate and a plant in the east
      // middle band, plants and crates filling the middle band,
      // a crate west of the spawn, and south-wall shelf, crates,
      // net pile and plant. The south-east corner pocket (14,10)
      // and the (4,10) pocket, unreachable floor since V94,
      // become furniture instead of stranded floor. Bare floor is
      // now 53.2%. Door E (8,10), spawn mat (8,9), the Fisher at
      // (14,5) and his west approach (13,5) are untouched, and
      // every floor tile stays reachable from the spawn.
      // V119 INTERIORS: the three rooms shared one template (same
      // wall ring, same wide central rug). Harbor is rebuilt as
      // its own room: beds and fireplace stay north, but the rug
      // is a 3x3 vertical runner at x5-7, the dining table sits
      // mid-room, nets and drying racks cluster on both walls,
      // and the south row is crates, shelf, plant and lantern.
      // The spawn mat moves to (8,7) with the spawn, so the
      // player no longer stands on the bottom furniture row.
      // V119 FIX: the (8,8) spawn put the player on the last
      // visible row, half-clipped by the screen bottom edge on
      // entry. The spawn and mat move one tile up to (8,7),
      // clear floor, so the full sprite shows on entry. The
      // (8,8) tile returns to open floor; the door path (8,9)
      // to E (8,10) is unchanged.
      // Bare floor 56.3%. The Fisher at (14,5), his approach
      // (13,5), the V93 fish overlay X (11,6) and net overlay N
      // (10,3) are untouched, and every floor tile stays
      // reachable from the spawn.
      // V120 INTERIORS: the three rooms still shared one
      // furniture grid (perimeter ring, tables, plants, one wide
      // central rug with a medallion). Harbor is rebuilt around
      // its fisher trade: a drying-rack corner east (racks at
      // (13,3) and the V93 fish rack X (11,6), net piles N along
      // the east wall), the supper table moves west (4,4) with
      // its chairs, a second table sits mid-east (11,8), and the
      // rug is now a 2x4 vertical runner at x5-6, y6-9,
      // off-centre, instead of the wide central block. The V93
      // net pile N (10,3) and fish rack X (11,6) stay put, so the
      // V93 props still paint. Bare floor 59.5%. Spawn, mat,
      // door, Fisher and approaches untouched.
      // V127 NIT 11: the middle-right band (x9-13, y5-7) was bare
      // planks. A table T (10,5) with chair C (10,6), a crate D
      // (12,6) and a plant J (12,7) fill it. The Fisher at (14,5),
      // his approach (13,5), the V93 fish rack X (11,6) and net
      // pile N (10,3) are untouched, and every floor tile stays
      // reachable from the spawn.
      // V128 FIX 7: the row-5 run (11-12,5) above that band was
      // still bare planks. A net pile N (11,5) and a crate D (12,5)
      // close it. (13,5) stays open as the Fisher approach.
      // V132 FIXES (item 9): the room read as furniture soup with
      // a bare plank centre (freeroam-b f191-f204), and a BFS
      // found the east strip sealed: the Fisher's approach (13,5)
      // and 11 more floor tiles were unreachable, so the Fisher
      // could not be talked to at all. The east wall opens at
      // (11,5), (12,5), (12,6) and (13,6), so the strip and the
      // Fisher are reachable. The runner widens to 3 wide (x5-7,
      // y6-9), a dining rug joins under the supper table (x3-5,
      // y5), and a second table T (9,5) with chair C (9,6)
      // extends the east work cluster. The stranded tile (11,7)
      // becomes a plant. The Fisher, the V93 fish rack X (11,6)
      // and net pile N (10,3), the door and the spawn are
      // untouched, and every floor tile is reachable from the
      // spawn (BFS-verified).
      rows: [
        '################',
        '################',
        '#W.BB..F...W.S.#',
        // V132 FIXES (item 9, resume #3): the north-east corner and
        // the south-east corner were still bare planks beside the
        // scattered racks (freeroam f120/f121 after-shots). A 3-tile
        // rug joins the north-east rack corner and a 2x2 rug zones
        // the south-east corner. Rugs are walkable; the Fisher, his
        // approaches, the X rack, the door and the spawn are untouched.
        '#S...D....NRRX.#',
        '#X..T.C....RJ..#',
        '#D.RRR...TT....#',
        '#N...RRR.CCX...#',
        '#S...RRRo.NJJJ.#',
        '#..J.RRR...TCRR#',
        '#DS..RRR..TDJRR#',
        '#DSNDDS.EDJDLNJ#',
        '################'
      ],
      exits: { south: { to: 'saltquay', x: 3, y: 8, dir: 'down' } },
      start: { x: 8, y: 7, dir: 'up' }
    },
    saltquay_cottage: {
      name: 'Net-Mender Cottage',
      file: 'map_saltquay.png',
      desc: 'Net-Mender cottage interior, Saltquay. The stove is warm.',
      // V94 INTERIORS FIX: net-mending workroom, rebuilt as its
      // own room. North wall: workbench and stove between the
      // windows, the Net-Mender at (8,4) below the bench. West
      // wall: tool shelf, net piles, workbench, mending table
      // and chair. East wall: net piles, crates, workbench, a
      // second teal rug. Centre: one wide teal 5x3 rug plus a
      // second 3x2 rug, open floor. South wall: crates, net
      // pile, shelf, potted herb behind the door.
      // V111 F-B5/F-B6: the west mending table and chair move to
      // the south wall, the east crate moves to the south wall,
      // a net loom (U) joins the north wall east of the stove,
      // and a middle table with a chair plus a plant fill the
      // empty middle band east of the Net-Mender.
      // V113 F-113-02: bare floor was 62.7% (79 floor vs 47
      // furniture over 126 walkable tiles). Fourteen more pieces
      // join, all from the existing interior art: a workbench on
      // the north wall, a workbench west of the Net-Mender (the U
      // at (7,4) lights the V93 twine-spool overlay), a chair by
      // his bench, a crate and a plant in the middle band, a table
      // and chair east of the rug, a crate west of the spawn, a
      // net pile east of it, and south-wall shelf, crate, net
      // pile and plant. The (4,5) workbench becomes a crate, which
      // lights the V93 rope-coil overlay. The south pockets (4,10)
      // and (14,10), unreachable floor since V94, become furniture.
      // Bare floor is now 51.6%. Door E (8,10), spawn mat (8,9),
      // the Net-Mender at (8,4) and his north and south approaches
      // (8,3) and (8,5) are untouched, and every floor tile stays
      // reachable from the spawn.
      // V119 INTERIORS: the cottage is rebuilt as its own room:
      // the stove sits north-west, workbenches run the north wall
      // and the west wall, the Net-Mender works mid-room at his
      // bench, and the room carries TWO small 3x2 rugs (one by
      // the benches, one by the door) instead of one wide rug.
      // The spawn mat moves to (9,7) with the spawn, so the
      // player no longer stands on the bottom furniture row.
      // V119 FIX: the (8,8) spawn put the player on the last
      // visible row, half-clipped by the screen bottom edge on
      // entry. (8,7) holds a chair, so the spawn and mat move
      // to (9,7), clear floor one tile east of the door column,
      // and the full sprite shows on entry. The (8,8) tile
      // returns to open floor; the door path (8,9) to E (8,10)
      // is unchanged.
      // Bare floor 51.6%. The Net-Mender at (8,4), his approaches
      // (8,3) and (8,5), the V93 twine-spool overlay U (7,4) and
      // rope-coil overlay D (4,5) are untouched, and every floor
      // tile stays reachable from the spawn.
      // V120 INTERIORS: the cottage is rebuilt around the mending
      // work: the stove K (4,2) keeps its hearth nook, workbenches
      // U run the north wall, the mending table moves east (11,7)
      // with its chair, net piles line the south wall, and the
      // room carries THREE small mats instead of two: a 2x2 hearth
      // mat at x5-6, y3-4, a 3x2 work mat at x2-4, y6-7, and a 2x2
      // door mat at x12-13, y8-9. The V93 twine spool U (7,4) and
      // rope coil D (4,5) stay put, so the V93 props still paint.
      // Bare floor 51.6%. Spawn, mat, door, Net-Mender and
      // approaches untouched.
      // V127 B-04: the middle band (rows 5-8) was bare cold-gray
      // planks. A mending table T (10,5) with chair C (10,6), a
      // workbench U (7,6), a rug runner R (12-13,6), a crate D
      // (6,8) and a plant J (14,8) fill it. The Net-Mender at
      // (8,4), his approaches (8,3) and (8,5), the spawn mat
      // (9,7), the door path and the V93 twine spool U (7,4) and
      // rope coil D (4,5) are untouched, and every floor tile
      // stays reachable from the spawn.
      // V132 FIXES (item 9): the middle band (rows 5-8) and the
      // south band (rows 8-9) were bare planks between the three
      // mats (freeroam-b f231-f244). The work mat widens to 5
      // wide (x2-6, y6-7), a second 2x2 mat joins the south band
      // (x9-10, y8-9), and a net pile N (11,4) with a crate D
      // (12,4) fills the bare north-east corner. The Net-Mender
      // at (8,4), his approaches (8,3) and (8,5), the spawn mat
      // (9,7), the door path (8,9) to E (8,10) and the V93 twine
      // spool U (7,4) and rope coil D (4,5) are untouched, and
      // every floor tile stays reachable from the spawn (BFS).
      rows: [
        '################',
        '################',
        '#..WK...U..SW..#',
        '#S...RR..U....N#',
        '#NUC.RRU...ND..#',
        '#D..D.N...TC.DN#',
        '#URRRRRU.SC.RR.#',
        '#.RRRRR..o.TC.N#',
        '#N.C..D..RR.RRJ#',
        '#NTSTCD..RR.RRN#',
        '#DDNDNUSEDJSNDJ#',
        '################'
      ],
      exits: { south: { to: 'saltquay', x: 16, y: 4, dir: 'down' } },
      start: { x: 9, y: 7, dir: 'up' }
    },
    gatehollow_home: {
      name: 'Home',
      file: 'map_gatehollow.png',
      desc: 'Home interior, Gatehollow. Your father left long ago.',
      // V94 INTERIORS FIX: family home, rebuilt as its own room.
      // North wall: two beds flanking the fireplace, windows at
      // both ends. West wall: bookshelves, toy chest, hearth
      // table and chairs. East wall: bookshelves, toy chest,
      // table and chairs. The letter table (14,5) sits on the
      // east wall; (13,5) and (14,6) stay open floor.
      // Centre: one wide green 9x2 rug, open floor. South wall:
      // shelf, toy chest and plant behind the door.
      // V111 F-B5/F-B6: the west table and chair move to the
      // south-east wall, the east toy chest moves to the
      // south-east wall, a hearth table (T) joins the north wall
      // east of the fireplace, and a middle table with a chair
      // plus a plant fill the empty middle band. The vacated
      // west-wall spots read as open floor behind the shelves,
      // the same as the pre-existing floor pockets behind the
      // south-wall furniture in the other two houses.
      // V113 F-113-02: bare floor was 62.7% (79 floor vs 47
      // furniture over 126 walkable tiles). Fourteen more pieces
      // join, all from the existing interior art: a bookshelf on
      // the north wall, a shelf and a plant in the middle band, a
      // table and chair east of the hearth, a table and chair
      // south of the rug, a toy chest west of the spawn, and
      // south-wall shelf, bookshelf, toy chest and plant. The
      // south-east corner pocket (14,10) and the (14,4) pocket,
      // unreachable floor since V94, become furniture, as does
      // the stranded west floor tile (2,5). Bare floor is now
      // 51.6%. Door E (8,10), spawn mat (8,9), the letter table
      // at (14,5) and its approaches (13,5) and (14,6) are
      // untouched, and every floor tile stays reachable from the
      // spawn.
      // V119 INTERIORS: Home is rebuilt as its own room: beds and
      // fireplace stay north, bookshelves run both side walls,
      // toy chests dot the floor, and the rug is one 4x3 block on
      // the west side instead of a wide centre rug. The spawn mat
      // moves to (8,7) with the spawn, so the player no longer
      // stands on the bottom furniture row. Bare floor 50.8%.
      // V119 FIX: the (8,8) spawn put the player on the last
      // visible row, half-clipped by the screen bottom edge on
      // entry. The spawn and mat move one tile up to (8,7),
      // clear floor, so the full sprite shows on entry. The
      // (8,8) tile returns to open floor; the door path (8,9)
      // to E (8,10) is unchanged.
      // The letter table at (14,5), its approaches (13,5) and
      // (14,6), the V93 pillow overlay B (2,2) and book-spines
      // overlay V (14,3) are untouched, and every floor tile
      // stays reachable from the spawn.
      // V120 INTERIORS: Home is rebuilt around the study: book
      // spines V run the north and west walls, a two-tile study
      // desk T sits north-east (12-13,3) with its chair (12,4),
      // toy chests Y dot the west side, and the rug is now a 5x2
      // horizontal runner at x9-13, y6-7, east under the desk and
      // the letter table, instead of the wide west block. The V93
      // pillow B (2,2) and book spines V (14,3) stay put, so the
      // V93 props still paint. Bare floor 50.8%. Spawn, mat, door,
      // letter table and approaches untouched.
      // V132 FIXES (item 9): the room read as furniture soup with
      // a bare plank centre (freeroam-b f191-f204), and a BFS
      // found two sealed floor pockets on the west side: (1,7),
      // (2,5), (2,6), (2,7), (3,6) and (3,8), (3,10), (4,8),
      // (4,9), (4,10). The west wall opens at (3,5) and (5,8),
      // so both pockets are reachable. A second 2x2 rug joins the
      // centre-south (x8-9, y8-9), breaking the bare middle band.
      // The letter table at (14,5), its approaches (13,5) and
      // (14,6), the V93 pillow B (2,2) and book spines V (14,3),
      // the door and the spawn are untouched, and every floor tile
      // is reachable from the spawn (BFS-verified).
      // V127 NIT 12: the centre-left patch (x4-7, y6-9) was bare
      // planks. A crate D (4,6), a toy chest Y (6,6), a table T
      // (6,8) with chair C (7,8) and a plant J (2,8) fill it. The
      // spawn mat (8,7), the door path (8,8)-(8,9), the letter
      // table (14,5) and its approaches, and the V93 pillow B
      // (2,2) and book spines V (14,3) are untouched, and every
      // floor tile stays reachable from the spawn.
      rows: [
        '################',
        '################',
        '#WBB...F.VW....#',
        '#V..V.V.....TTV#',
        '#VY....T..V.C..#',
        // V132 FIXES (item 9, resume #3): the west-center and the
        // middle band were still bare planks (freeroam f124/f125
        // after-shots). A 2x2 rug zones the west-center and three
        // tiles extend the big green rug west into the middle band.
        // Rugs are walkable; the letter table, its approaches, the
        // V93 pillow and book spines, the door and the spawn are untouched.
        '#SRRC..CRR.T..T#',
        '#YRRD.Y.RRRRRR.#',
        '#..YT...oRRRRRV#',
        '#VJ...TCRR.TC..#',
        '#JCT.TY.RR.TCJY#',
        '#JS..YS.EVSVYYJ#',
        '################'
      
      
      
      
      
      
      
      
      
      ],
      exits: { south: { to: 'gatehollow', x: 3, y: 4, dir: 'down' } },
      start: { x: 8, y: 7, dir: 'up' }
    }
  };

  // ADV-ROAD: the road down presentation. Mirrors FED13.story.roadDown.
  // Gate seal plays on map_gatehollow.png then map_road.png for a
  // Solar trainer. gateSealDef() swaps in map_dreamrest.png and the
  // Dreamrest Gate for a Polar trainer; startCinematic uses it.
  // The walk runs the trainer sprite down the road center path.
  // The arrival plays on map_saltquay.png then bg_harbor.png, at dawn.
  var ROAD_DOWN = {
    gateSeal: {
      id: 'gate_seal',
      title: 'The Gatehollow Gate Seals',
      fx: 'shield',
      beats: [
        { map: 'map_gatehollow.png', fx: ['shield'], caption: 'You step through the Gatehollow Gate, the old land gate between the 14th world and the Realm Map.' },
        { map: 'map_gatehollow.png', fx: ['shield'], caption: 'Behind you, stone grinds on stone. The light narrows to a line, then to nothing.' },
        { map: 'map_road.png', fx: ['shield'], caption: 'The gate seals. It stays sealed until after the Hall of Fame. There is no way back now, only the road down.' },
        { map: 'map_road.png', fx: ['shield'], caption: 'One bag. One permit. One small Wildlife in a sling. The pilgrim road runs south to Cragfall, then to Saltquay.' }
      ]
    },
    roadWalk: {
      id: 'road_walk',
      title: 'The Pilgrim Road Walk',
      mapId: 'road',
      pathX: 9,
      fromY: 1,
      toY: 13,
        /* V33: three idle wild Wildlife at the grass edges, scenery
           * only, never blocking and never triggering encounters. */
        wildlife: [
          { sheet: 'whelp', x: 8, y: 4 },
          { sheet: 'puk', x: 10, y: 7 },
          { sheet: 'slime', x: 8, y: 10 }
        ],
        waypoints: [
          { x: 9, y: 3, line: 'The pilgrim road runs straight and steep. You walk it on foot, step by step, south toward Cragfall.' },
          { x: 9, y: 6, line: 'Tall grass on both sides. Wild creatures walk in the open here. There are no surprise attacks.' },
          { x: 9, y: 9, line: 'Cragfall lies ahead, then Saltquay harbor. The training on this road is what prepares you for Main Mission 1.', glimpse: true },
          { x: 9, y: 12, line: 'Last slope. Salt wind on the air now. The harbor gate at dawn is close.' }
        ]
      },
      saltquayArrival: {
        id: 'saltquay_arrival',
        title: 'Saltquay Arrival',
        period: 'morning',
        beats: [
          { map: 'map_saltquay.png', caption: 'Saltquay harbor gate, at dawn. Mankind level 5.', card: { title: 'SALTQUAY', sub: 'The harbor gate at dawn', holdMs: 900 } },
        { map: 'bg_harbor.png', caption: 'Gulls, salt air, and the harbor spread out below the gate. You made it.' },
        { map: 'bg_harbor.png', caption: 'Your arc Bondkin waits in this town. First, the guild hall. The board is already posted.' }
      ]
    },
    guildBoardSighting: {
      id: 'guild_board_sighting',
      board: 'Saltquay guild job board',
      topCard: 'Main Mission 1: Takedown of Maren Saltwright. Reward: 1,000,000 Cr.',
      lines: [
        'The guild hall steps. A posted copy of the job board hangs by the door, where every trainer walking in can read it.',
        'Guild Clerk Petra: That posted copy is real, trainer. Read the top card. It sits there in gold ink.',
        'You: Main Mission 1. Takedown of Maren Saltwright. Reward: 1,000,000 Cr.',
        'Guild Clerk Petra: Same man that beat you in the cold open. The full board is inside when you are ready to take it.',
        'You: I am ready. After the Monster Bank, I am taking that card.'
      ]
    }
  };

  // V11: F flower bed, L lamp post, C crate or barrel, D dock decor
  // and S signpost are solid decor. P plaza cobbles, w harbor
  // boardwalk and a sand are walkable ground.
  // V11 HOUSES: interior furniture is solid too. T table, K stove
  // and W window are solid; R rug is walkable. None of these chars
  // appear on any outdoor map, so the outdoor maps are unchanged.
  // V19: N standing stone, U shrine, J potted plant and V fence are solid decor, like the other decor chars.
  // V64: X fish drying rack and Y toy chest are solid interior furniture. Neither char appears on any
  // outdoor map row, so the outdoor maps are unchanged.
  var SOLID = { '#': true, '~': true, 'H': true, 'G': true, 'B': true, 'M': true, 'F': true, 'L': true, 'C': true, 'D': true, 'S': true, 'T': true, 'K': true, 'W': true, 'N': true, 'U': true, 'J': true, 'V': true, 'X': true, 'Y': true };

  // V11 HOUSES: which building scenes are real enterable interiors.
  // The door tile is the wall-row second column of the drawn 4x2
  // block, found by buildingDoorTile below, never from the BUILDINGS
  // anchor: the anchors used to sit one tile right of their blocks
  // (the same anchor slip W2 fixed in Saltquay), so the anchor
  // column was not the door. V65 D1 moved the three slipped anchors
  // (Gatehollow Home, Cragfall House, Cragfall Market) onto their
  // blocks; buildingDoorTile still scans the drawn tiles, so the
  // doors are unchanged by the anchor move. V35 FIX C item 5: walking into a
  // house door tile enters the interior at once, no A press
  // (tryAutoEnterHouse in updatePlayer). Facing any other wall tile
  // of the same building keeps the existing dialogue scene. The guild
  // and the bank are NOT here: their doors still fire their story
  // scenes. spawn is just inside the interior door, facing up into
  // the room.
  var INTERIORS = {
    harborHouse: { mapId: 'harbor_house', spawn: { x: 8, y: 7, dir: 'up' }, returnName: 'Saltquay' },
    cottage: { mapId: 'saltquay_cottage', spawn: { x: 9, y: 7, dir: 'up' }, returnName: 'Saltquay' },
    home: { mapId: 'gatehollow_home', spawn: { x: 8, y: 7, dir: 'up' }, returnName: 'Gatehollow' }
  };
  var INTERIOR_MAPS = { harbor_house: true, saltquay_cottage: true, gatehollow_home: true };

  function tileAt(map, x, y) {
    if (x < 0 || y < 0 || y >= map.rows.length) return '#';
    var row = map.rows[y];
    if (x >= row.length) return '#';
    return row.charAt(x);
  }
  /* V209 FED SOLIDITY: stalls and crowd figures are solid tiles.
   * Overlay art only, map chars and ground art unchanged. Arch,
   * banners, lantern strings and center runner stay walkable.
   * Crowd figure moved (7,7) to (4,5) so no sealed west pocket. */
  var FED_SOLID = { '5,5':1,'6,5':1,'12,5':1,'13,5':1,'5,8':1,'6,8':1,'12,8':1,'13,8':1,'8,6':1,'8,7':1,'4,5':1,'8,8':1,'11,8':1 };
  function isWalkable(map, x, y) {
    if (map === MAPS.saltquay && FED_SOLID[x + ',' + y]) return false;
    return !SOLID[tileAt(map, x, y)];
  }

  // Signs. Read with A while facing them.
  var SIGNS = {
    gatehollow: [
      { x: 3, y: 5, text: ['Gatehollow. Home town at the foot of the mountain.', 'The Gatehollow Gate stands at the south road.', 'Once you leave, the gate seals behind you.'] },
      { x: 16, y: 5, text: ['Mountain school. Lessons end at dusk.', 'Graduates take the hunter exam for a permit.'] }
    ],
    road: [
      { x: 11, y: 4, text: ['Milestone. The roadside shrine stands to the west, the standing stone to the south.', 'Pilgrims leave a stone at the shrine and walk on to Cragfall.'] },
      { x: 3, y: 9, text: ['Pilgrim Road. Gatehollow Gate behind you.', 'Cragfall ahead. Saltquay lies past Cragfall.'] },
      // V49 FLOORS: signpost moved one tile east with the map row,
      // (16,5) to (17,5), so the pond has grass shore on all sides.
      { x: 17, y: 5, text: ['Tall grass ahead. Wild creatures walk in the open here.', 'Walk into one to start a 1v1 battle.'] }
    ],
    cragfall: [
      { x: 3, y: 9, text: ['Cragfall. Highland road town.', 'Dawnspire and the Sun Altar stand on the highland road above.'] },
      { x: 16, y: 9, text: ['Market ahead. Traders rest here on the way to Saltquay.'] }
    ],
    saltquay: [
      { x: 7, y: 4, text: ['FED: Federal Entertainment District.', 'Largest open market, bazaar, and festival marketplace. Center of the entire map, here in Saltquay.', 'Busy and festive on the surface. FED-XIV is slowly corrupted by the 13 underneath.'] },
      { x: 3, y: 9, text: ['Saltquay harbor. The guild hall stands to the north.', 'The job board inside holds Main Mission 1.'], textDone: ['Saltquay harbor. The guild hall stands to the north.', 'Main Mission 1 is done. Maren Saltwright is beaten, and the bounty is paid.'] },
      { x: 15, y: 9, text: ['Monster Bank. Store and raise your Wildlife here.', 'The bank is never called anything else.'] }
    ],
    dreamrest: [
      { x: 3, y: 5, text: ['Dreamrest. Snowy mountain temple town, home of the dreamsages.', 'The temple stands at the north end of the square.', 'Polar trainers start here, high above the pilgrim road.'] },
      { x: 16, y: 5, text: ['The mountain road south leads to the pilgrim road.', 'Cragfall lies past the road, then Saltquay harbor.'] },
      // V43 B18: temple signpost at (7,4), west of the temple steps.
      { x: 7, y: 4, text: ['Dreamrest Temple. The dreamsages read the mountain dreams here.', 'The steps are swept clear of snow every morning. Face the door to hear the temple.'] }
    ]
  };

  // Buildings, faced with A. Houses open as dialogue scenes.
  var BUILDINGS = {
    gatehollow: [
      // V65 D1: Home anchor was (3,2), one tile right of the drawn
      // 4x2 H block at cols 2-5 rows 2-3, so open grass at (6,2)
      // and (6,3) answered as a house while the real west wall
      // tiles (2,2) and (2,3) answered nothing. Anchor now (2,2),
      // the block's true top-left; door stays (3,3).
      { x: 2, y: 2, kind: 'house', name: 'Home', scene: 'home' },
      { x: 11, y: 2, kind: 'house', name: 'Schoolhouse', scene: 'school' }
    ],
    road: [],
    cragfall: [
      // V65 D1: same one-tile-right slip as Gatehollow Home: the
      // drawn H block is cols 2-5 rows 2-3, door (3,3). Anchor was
      // (3,2); grass (6,2) and (6,3) answered as a house, walls
      // (2,2) and (2,3) dead. Now (2,2).
      { x: 2, y: 2, kind: 'house', name: 'Cragfall House', scene: 'cragfallHouse' },
      // V43 L1: second house anchor was (14,2) while the drawn H block
      // is cols 11-14, so the visual door (12,3) answered nothing and
      // open grass at cols 15-17 answered as a house. Same slip as the
      // Gatehollow schoolhouse v42 fixed.
      { x: 11, y: 2, kind: 'house', name: 'Cragfall House', scene: 'cragfallHouse' },
      // V65 D1: Market anchor was (8,9), one tile right of the drawn
      // 4x2 M block at cols 7-10 rows 9-10, door (8,10). Grass (11,9)
      // and (11,10) answered as a market, walls (7,9) and (7,10) dead.
      // Now (7,9).
      { x: 7, y: 9, kind: 'market', name: 'Cragfall Market', scene: 'market' }
    ],
    saltquay: [
      // V11: each anchor now matches its tile block exactly (guild
      // 2-5 and bank 11-14 on rows 2-3, market 11-14 and house 2-5
      // on rows 6-7). The old anchors sat one row above the blocks
      // and one tile off, so the guild hall, bank and market front
      // doors never answered: walking up to the guild door and
      // pressing A did nothing in v10. The door tiles themselves
      // do not move; the box now covers the building that is drawn.
      { x: 2, y: 2, kind: 'guild', name: 'Guild Hall', scene: 'guild' },
      { x: 11, y: 2, kind: 'bank', name: 'Monster Bank', scene: 'bank' },
      { x: 11, y: 6, kind: 'market', name: 'Saltquay Market', scene: 'market' },
      { x: 2, y: 6, kind: 'house', name: 'Harbor House', scene: 'harborHouse' },
      // V11 HOUSES: the Net-Mender cottage, block 15-18 rows 2-3,
      // door tile (16,3). Same house kind as the harbor house.
      { x: 15, y: 2, kind: 'house', name: 'Saltquay Cottage', scene: 'cottage' }
    ],
    dreamrest: [
      { x: 2, y: 2, kind: 'house', name: 'Dreamrest House', scene: 'dreamrestHouse' },
      { x: 8, y: 2, kind: 'temple', name: 'Dreamrest Temple', scene: 'temple' },
      { x: 14, y: 2, kind: 'house', name: 'Dreamrest House', scene: 'dreamrestHouse' }
    ]
  };

  function buildingAt(mapId, x, y) {
    var list = BUILDINGS[mapId] || [];
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      // Building tiles are 4 wide, 2 tall from the anchor tile.
      if (x >= b.x && x < b.x + 4 && y >= b.y && y < b.y + 2) return b;
    }
    return null;
  }
  /* V211 FED market counter: solid stall/crowd row (11-13,8) in front
   * of Saltquay Market answers A from row 9 facing up, same shop. */
  function fedMarketCounter(mapId, fx, fy, dir) {
    if (mapId !== 'saltquay' || dir !== 'up' || !FED_SOLID[fx + ',' + fy]) return null;
    var b = buildingAt(mapId, fx, fy - 1);
    return (b && b.scene === 'market') ? b : null;
  }
  function signAt(mapId, x, y) {
    var list = SIGNS[mapId] || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].x === x && list[i].y === y) return list[i];
    }
    return null;
  }

  // NPC definitions. Dialogue lines come from the complete story.
  // NPCs wander a small patch, pause, and face the player when talked to.
  var NPC_DEFS = {
    gatehollow: [
      {
        id: 'rival', sheet: 'rival', name: 'Rival', x: 10, y: 11, dir: 'up',
        roam: { x0: 9, y0: 11, x1: 11, y1: 11 },
        lines: [
          'Rival: I waited a whole year for you to come back down that road.',
          'Rival: You left for the hunter exam and never even said goodbye.',
          'Rival: Fine. Go chase your 1,000,000 Cr quest. Just come back to Gatehollow.'
        ],
        linesMale: [
          'Rival: I waited a whole year for you to come back down that road.',
          'Rival: You left for the hunter exam and never even said goodbye.',
          'Rival: Fine. Go chase your 1,000,000 Cr quest. Just come back to Gatehollow.'
        ]
      },
      {
        id: 'bram', sheet: 'bram', name: 'Bram Hollis', x: 6, y: 9, dir: 'down',
        roam: { x0: 4, y0: 8, x1: 8, y1: 11 },
        lines: [
          'Bram Hollis: The Gatehollow Gate is the old land gate between our world and the Realm Map.',
          'Bram Hollis: It seals behind you once you leave. That is the old law, not my rule.',
          'Bram Hollis: Your father left through that gate for work long ago. He never came home.'
        ]
      },
      {
        id: 'town1', sheet: 'town', name: 'Gatehollow Townsfolk', x: 15, y: 11, dir: 'up',
        roam: { x0: 13, y0: 10, x1: 17, y1: 12 },
        lines: [
          'Townsfolk: The 14th world was a paradise once. Shiny and clean, not a flaw anywhere.',
          'Townsfolk: A kind Wisp saved a student on the mountain road. It dropped a bag of 3 eggs.',
          'Townsfolk: Whelp, Puk, and Mandragora. Pick one, and raise it well.'
        ]
      },
      // V18: two townsfolk in the center band, where the player walks.
      // Single-column roams on open meadow, clear of the south exit,
      // the spawn, both door approaches, and every path tile.
      {
        id: 'townGate2', sheet: 'townsfolk_a', name: 'Gatehollow Townsfolk', x: 12, y: 4, dir: 'down',
        roam: { x0: 11, y0: 4, x1: 13, y1: 4 },
        lines: [
          'Townsfolk: The mountain air is sweet today. The road south stays busy all season.',
          'Townsfolk: The schoolhouse bell rings at dusk. Lessons end, and the town goes quiet.'
        ]
      },
      {
        id: 'townGate3', sheet: 'townsfolk_b', name: 'Gatehollow Townsfolk', x: 2, y: 5, dir: 'down',
        // V61: home was (3,4), the stand tile in front of the Home
        // door (3,3), so the townsfolk parked on the doormat 73% of
        // the time and blocked walk-in auto-enter. Home and roam
        // moved one row down, clear of the stand; the roam patch
        // still holds walkable open tiles only (the signpost at
        // (3,5) is solid, and wanderNpc checks walkability).
        roam: { x0: 2, y0: 5, x1: 4, y1: 6 },
        lines: [
          'Townsfolk: Home has stood here longer than the gate road. Good timber, good roof.',
          'Townsfolk: Travelers pass through on their way to Saltquay. Most never come back up.'
        ]
      }
    ],
    road: [
      {
        id: 'mirelle', sheet: 'mirelle', name: 'Warden Mirelle Voss', x: 6, y: 4, dir: 'right',
        roam: { x0: 4, y0: 3, x1: 8, y1: 6 },
        lines: [
          'Warden Mirelle Voss: I am a Warden of the Lumen Wardens. We work from the shadow.',
          'Mirelle Voss: My Echo Wisp found the sealed Hollow pen under Emberdeep. The war is stoked, not natural.',
          'Mirelle Voss: Keep the Saltquay Proof safe. It will matter when you face Maren Saltwright.'
        ],
        // V68 POST-TRIAL LINES: the Proof line is stale once Maren is
        // beaten. Lines 1-2 stay true; only line 3 changes.
        linesDone: [
          'Warden Mirelle Voss: I am a Warden of the Lumen Wardens. We work from the shadow.',
          'Mirelle Voss: My Echo Wisp found the sealed Hollow pen under Emberdeep. The war is stoked, not natural.',
          'Mirelle Voss: Maren Saltwright is beaten, and the bounty is paid. The road and the harbor stand open.'
        ]
      },
      {
        id: 'town2', sheet: 'town', name: 'Pilgrim', x: 14, y: 9, dir: 'left',
        roam: { x0: 12, y0: 8, x1: 16, y1: 10 },
        lines: [
          'Pilgrim: I walk this road every season. The tall grass hides Slime, Goblin, Ghoul, Puk, and Mandragora.',
          'Pilgrim: They walk in the open now. No surprises. Walk into one if you want a battle.',
          'Pilgrim: A kind Wisp drifts on this road too. It will not battle. Let it glow and move on.',
          'Pilgrim: Your hatched Wildlife travels in its sling. Too young to fight, but it is learning.'
        ]
      },
      // V18: two more pilgrims walking the road verges, clear of the
      // center path the chain walks, both exits, and the tall grass.
      {
        id: 'pilgrim2', sheet: 'townsfolk_a', name: 'Pilgrim', x: 6, y: 11, dir: 'up',
        roam: { x0: 5, y0: 10, x1: 7, y1: 12 },
        lines: [
          'Pilgrim: The road is long, but the walking is honest. One step at a time, south to Cragfall.',
          'Pilgrim: I rest by the grass and let the wild ones pass. No hurry on a pilgrim road.'
        ]
      },
      {
        id: 'pilgrim3', sheet: 'townsfolk_b', name: 'Pilgrim', x: 11, y: 8, dir: 'down',
        roam: { x0: 10, y0: 7, x1: 11, y1: 9 },
        lines: [
          'Pilgrim: Salt wind already, this far up the road. The harbor is closer than it looks.',
          'Pilgrim: Keep to the path where you can. The tall grass is thick on both sides here.'
        ]
      }
    ],
    cragfall: [
      {
        id: 'wren', sheet: 'wren', name: 'Warden Wren Hallowlight', x: 12, y: 5, dir: 'left',
        roam: { x0: 10, y0: 4, x1: 14, y1: 7 },
        lines: [
          'Warden Wren Hallowlight: I am a Warden of the Lumen Wardens. My Echo Ghost Vigil walks with me.',
          'Wren Hallowlight: The meltwater is tainted, and the Thirteen brand hides under the soot at the burned storehouse.',
          'Wren Hallowlight: Polar and Solar fear each other, but the fear was planted. Remember that on the road.'
        ]
      },
      {
        id: 'bram2', sheet: 'bram', name: 'Bram Hollis', x: 5, y: 10, dir: 'up',
        roam: { x0: 3, y0: 9, x1: 7, y1: 11 },
        lines: [
          'Bram Hollis: Cragfall is the last dry roof before Saltquay harbor.',
          'Bram Hollis: Dawnspire stands above us. The Elf Totem Spirit Starwarden wakes there, in time.',
          'Bram Hollis: Elf is bloodline 001. Starwarden guards the Elf bloodline.'
        ]
      }
    ],
    saltquay: [
      // ADVANCE PATCH (G8): Broker Voss works the Saltquay main branch
      // himself (new-game.md: licensed buyer at the Monster Bank, pays in
      // Crests, never buys Common Wildlife or Bondkin, 3 sales a day, a
      // sold Wildlife is gone forever). He stands at the bank, so his
      // roam is a single tile: he never wanders off. He stands on (13,4)
      // in front of the bank south face, facing down toward the square,
      // and leaves the bank door tiles (15,1) and (15,2) open. His old
      // guild board lines are dropped: the guild scene, the Saltquay
      // arrival dialogue and the Grimoire already carry Main Mission 1.
      {
        id: 'broker', sheet: 'voss', name: 'Broker Voss', x: 13, y: 4, dir: 'down',
        roam: { x0: 13, y0: 4, x1: 13, y1: 4 },
        lines: [
          'Broker Voss: Welcome to the Monster Bank. This is my branch, the Saltquay main branch, and I work this desk myself.',
          'Broker Voss: Store your Wildlife here, train them here, pick your team of six here. Daycare and bank in one building.',
          'Broker Voss: I buy Wildlife too, never Common ones and never Bondkin. Three sales a day, and a sold Wildlife is gone forever.'
        ]
      },
      // ADVANCE PATCH (G8): Saltquay townsfolk on the ow_townsfolk_a and
      // ow_townsfolk_b sheets. One wanders the town square, one wanders
      // the market front. Both roam patches are walkable open tiles only.
      {
        id: 'townSquare', sheet: 'townsfolk_a', name: 'Saltquay Townsfolk', x: 10, y: 9, dir: 'down',
        roam: { x0: 9, y0: 8, x1: 11, y1: 10 },
        lines: [
          'Townsfolk: Welcome to the FED, the Federal Entertainment District. Largest open market and festival in Saltquay, center of the entire map.',
          'Townsfolk: Busy, packed, festive. Mind the stalls, banners, and lanterns.',
          'Townsfolk: Your arc Bondkin waits somewhere in this town. Bondkin ask to join, so listen well.'
        ],
        // V68 POST-TRIAL LINES: the arc Bondkin already joined, so
        // line 3 is stale after the trial. Lines 1-2 stay.
        linesDone: [
          'Townsfolk: Welcome to the FED, the Federal Entertainment District. Largest open market and festival in Saltquay, center of the entire map.',
          'Townsfolk: Busy, packed, festive. Mind the stalls, banners, and lanterns.',
          'Townsfolk: Your arc Bondkin travels with you now. Saltquay is proud of its trial winner.'
        ]
      },
      {
        id: 'townMarket', sheet: 'townsfolk_b', name: 'Saltquay Townsfolk', x: 13, y: 9, dir: 'down',
        roam: { x0: 12, y0: 8, x1: 14, y1: 9 },
        lines: [
          'Townsfolk: The Saltquay market sells food, rope, lanterns, and Snare Orbs for the road.',
          'Townsfolk: Festival bright, crowds everywhere. Still, one lantern burns violet and nobody claims the black pennant. The 13 corrupt slow.',
          'Townsfolk: Buy Orbs before you leave town. Wild creatures will not wait for you to come back.'
        ],
        // V84 E-31 PROGRESSION: after the trial win the harbor tax
        // is gone and the market prices fell. Line 2 carries it.
        // V209: corruption line kept post-Trial 1, never overwritten.
        linesDone: [
          'Townsfolk: The Saltquay market sells food, rope, lanterns, and Snare Orbs for the road.',
          'Townsfolk: Maren is beaten, and the harbor tax is gone. The market prices fell this morning.',
          'Townsfolk: Festival bright, crowds everywhere. Still, one lantern burns violet and nobody claims the black pennant. The 13 corrupt slow.',
          'Townsfolk: Buy Orbs before you leave town. Wild creatures will not wait for you to come back.'
        ]
      },
      {
        id: 'mirelle2', sheet: 'mirelle', name: 'Warden Mirelle Voss', x: 7, y: 8, dir: 'right',
        roam: { x0: 4, y0: 7, x1: 8, y1: 9 },
        lines: [
          'Warden Mirelle Voss: You made it to Saltquay at dawn, Mankind level 5. The prologue ends here.',
          'Mirelle Voss: Your arc Bondkin waits in this town. Elf, Puffkin, Elderkin, Harefolk, or Drakescale.',
          'Mirelle Voss: Bondkin ask to join. You never hunt them. When one asks, say yes.'
        ],
        // V68 POST-TRIAL LINES: the arc Bondkin already joined by the
        // time the trial is won, so line 2 is stale after it. Lines
        // 1 (history) and 3 (general rule) stay true.
        linesDone: [
          'Warden Mirelle Voss: You made it to Saltquay at dawn, Mankind level 5. The prologue ends here.',
          'Mirelle Voss: Your arc Bondkin fights beside you now. Maren is beaten, and the harbor pen is broken.',
          'Mirelle Voss: Bondkin ask to join. You never hunt them. When one asks, say yes.'
        ]
      },
      {
        id: 'town3', sheet: 'town', name: 'Saltquay Townsfolk', x: 16, y: 11, dir: 'up',
        roam: { x0: 14, y0: 10, x1: 17, y1: 12 }, /* V211 alley seal guard */
        lines: [
          'Townsfolk: The harbor hall is where Trial Battle 1 will be fought.',
          'Townsfolk: Maren Saltwright holds Pisces of the 12 zodiacs. He serves the Gilded Voice.',
          'Townsfolk: The Gilded Voice sits above The Thirteen as the 14th. He is the one the angel could not free.'
        ],
        // V68 POST-TRIAL LINES (same stale class, found on the same
        // check): Trial Battle 1 is already fought after the win, so
        // line 1 is stale. Lines 2-3 stay as they stand.
        linesDone: [
          'Townsfolk: The harbor hall is where you beat Maren Saltwright in Trial Battle 1.',
          'Townsfolk: Maren Saltwright holds Pisces of the 12 zodiacs. He serves the Gilded Voice.',
          'Townsfolk: The Gilded Voice sits above The Thirteen as the 14th. He is the one the angel could not free.'
        ]
      }
    ],
    dreamrest: [
      {
        id: 'wrenDream', sheet: 'wren', name: 'Warden Wren Hallowlight', x: 12, y: 5, dir: 'left',
        roam: { x0: 10, y0: 4, x1: 14, y1: 7 },
        lines: [
          'Warden Wren Hallowlight: I am a Warden of the Lumen Wardens. My Echo Ghost Vigil walks with me.',
          'Wren Hallowlight: Dreamrest is the Polar home town, high in the cold. The dreamsages read the mountain dreams here.',
          'Wren Hallowlight: Polar and Solar fear each other, but the fear was planted. Remember that on the road.'
        ]
      },
      {
        id: 'townDream1', sheet: 'townsfolk_a', name: 'Dreamrest Townsfolk', x: 6, y: 9, dir: 'down',
        roam: { x0: 4, y0: 8, x1: 8, y1: 10 },
        lines: [
          'Townsfolk: Welcome to Dreamrest, temple town of the cold highlands. The dreamsages keep the temple lit all winter.',
          'Townsfolk: The temple dreams tell which roads are safe. Listen before you walk south.',
          'Townsfolk: Your hatched Wildlife travels in its sling. Too young to fight, but it is learning.'
        ]
      },
      {
        id: 'townDream2', sheet: 'townsfolk_b', name: 'Dreamsage', x: 16, y: 10, dir: 'up',
        roam: { x0: 14, y0: 9, x1: 18, y1: 12 },
        lines: [
          'Dreamsage: I read dreams in the temple. Last night the mountain dreamed of a sealed gate and a long road down.',
          'Dreamsage: The pilgrim road runs south to Cragfall, then to Saltquay harbor. Walk it on foot, step by step.',
          'Dreamsage: Dreamrest is safe ground. No wilds walk here, only dreams.'
        ]
      },
      // V18: one townsfolk in the square, where the player walks.
      // Open snow, clear of the south exit, the spawn, the temple
      // door approach, and both frozen ponds.
      {
        id: 'townDream3', sheet: 'town', name: 'Dreamrest Townsfolk', x: 10, y: 9, dir: 'down',
        roam: { x0: 9, y0: 8, x1: 11, y1: 10 },
        lines: [
          'Townsfolk: The square is the warm heart of Dreamrest, even in the cold. Everyone passes through here.',
          'Townsfolk: The temple lamps burn all winter. The dreamsages keep the light, and we keep the square.'
        ]
      }
    ],
    // V11 HOUSES: one NPC inside each Saltquay house. The Fisher
    // mends nets by the harbor house window; the Net-Mender works
    // the cottage by the Saltquay north wall. Gatehollow Home has
    // no NPC: the father left for work long ago and the mother is
    // gone, so the house is empty by the story. V15: its
    // interactable is the father letter spot (INTERIOR_SPOTS)
    // on the table at (14,5) instead of an NPC.
    harbor_house: [
      {
        id: 'fisher', sheet: 'town', name: 'Fisher', x: 14, y: 5, dir: 'down',
        /* V53 FISHER: the Fisher stands still at (14,5). He used to
         * roam a 3x3 patch, so a player who walked up to talk to him
         * could find him gone and face the woven floor mat behind him
         * instead, and the mat examine line answered for the NPC.
         * Same defect class as the Net-Mender, fixed the same way in
         * V38 L8 (pinned still at (8,4)). His dialogue lines below
         * are unchanged. */
        roam: { x0: 14, y0: 5, x1: 14, y1: 5 },
        lines: [
          'Fisher: Nets dry by the window, and the salt never leaves the air.',
          'Fisher: The harbor hall is where the guild meets. Maren Saltwright will not wait forever.',
          'Fisher: Stay for supper if the road can wait. The table is set, and the fire is warm.'
        ],
        // V68 POST-TRIAL LINES: Maren no longer waits. Lines 1 and 3
        // stay; only line 2 changes.
        linesDone: [
          'Fisher: Nets dry by the window, and the salt never leaves the air.',
          'Fisher: Maren Saltwright is beaten, and the bounty is paid. The harbor hall is proud of you.',
          'Fisher: Stay for supper if the road can wait. The table is set, and the fire is warm.'
        ]
      }
    ],
    saltquay_cottage: [
      {
        id: 'netmender', sheet: 'townsfolk_a', name: 'Net-Mender', x: 8, y: 4, dir: 'down',
        /* V38 L8: the Net-Mender stands still at (8,4). He used to
         * roam a 3x3 patch, so a player who walked up to talk to him
         * could find him gone and face the stove tile behind him
         * instead, and the stove examine line answered for the NPC.
         * His dialogue lines below are unchanged: they already speak
         * in the cottage voice. */
        roam: { x0: 8, y0: 4, x1: 8, y1: 4 },
        lines: [
          'Net-Mender: I mend the nets for half the boats in Saltquay. Every knot holds, or the catch is lost.',
          'Net-Mender: Snare Orbs are woven the same way, knot over knot. Buy them at the market before you leave town.',
          'Net-Mender: My cottage is small, but the stove is warm. Rest here whenever the road brings you back.'
        ]
      }
    ],
    gatehollow_home: []
  };

  // Wild Wildlife that walk visibly in tall grass. No random encounters.
  // ADV-WILD PATCH: kind marks the encounter type. 'enemy' is a common
  // field enemy (Ghoul, Goblin, Slime), 'rare' is a rare visible
  // Wildlife (Puk, Mandragora), 'wild' is a common battlable Wildlife
  // (Whelp), 'friendly' is a friendly encounter (Wisp) that never
  // battles and can never be caught. Maren never appears here.
  // Ghoul and Goblin hold the road and the wild areas. Puk and
  // Mandragora are rare, one or two spawns each. Wisp is one rare
  // friendly spawn on the road, the same road where the kind Wisp saved
  // a student and dropped the bag of 3 eggs.
  /* V42 MAPS: Pokemon towns are safe. Gatehollow, Dreamrest and
   * Saltquay spawn no wild Wildlife, respawn none, and draw no wild
   * labels. Pilgrim Road, Cragfall and the interiors are untouched:
   * the road wilds still spawn, wander and battle. The WILD_DEFS
   * entries stay as data; the gate is at spawn and respawn time,
   * never in battle1v1.js damage, XP or level math. */
  var TOWN_SAFE = { gatehollow: true, dreamrest: true, saltquay: true };
  var WILD_DEFS = {
    gatehollow: [
      { id: 'w1', species: 'Slime', sheet: 'slime', kind: 'enemy', level: 2, x: 4, y: 6 },
      { id: 'w2', species: 'Whelp', sheet: 'whelp', kind: 'wild', level: 3, x: 14, y: 6 }
    ],
    road: [
      { id: 'w3', species: 'Slime', sheet: 'slime', kind: 'enemy', level: 3, x: 3, y: 2 },
      { id: 'w4', species: 'Goblin', sheet: 'goblin', kind: 'enemy', level: 4, x: 13, y: 3 },
      { id: 'w5', species: 'Whelp', sheet: 'whelp', kind: 'wild', level: 5, x: 2, y: 8 },
      { id: 'w6', species: 'Goblin', sheet: 'goblin', kind: 'enemy', level: 4, x: 13, y: 8 },
      { id: 'w12', species: 'Ghoul', sheet: 'ghoul', kind: 'enemy', level: 5, x: 13, y: 2 },
      /* V55 BALANCE: the road-entry Puk was Lv 6 (30 HP, speed 16):
       * two independent touch runs lost in 4 turns with the foe
       * still at 20/30. Lv 4 was tried first and ALSO lost live
       * (foe 11/22, 4 turns): the 1v1 runs one attacker at a time,
       * the foe is faster every round, and the V40 wild cap holds
       * its hits to 10 on the Whelp (20 HP) and 17 on Aelindra
       * (34 HP), so the Whelp lands exactly one Ember (6-7) and
       * Aelindra exactly one Leaf Cut (4) before each faints: 11
       * damage total, and no Tonic helps, because the foe's opening
       * hit each round kills a 17 HP Aelindra before she can act.
       * Puk HP is 10 + 4 * (level - 1), so Lv 1 (10 HP) is the
       * only level this party beats on every roll (6-7 + 4-5 >=
       * 10), and Lv 2 (14 HP) needs a lucky Tackle roll. One table
       * entry only: no global Puk stat changes, no other map or
       * spawn touched, and the road0 Ghoul chain fight is untouched. */
      { id: 'w13', species: 'Puk', sheet: 'puk', kind: 'rare', level: 1, x: 3, y: 12 },
      { id: 'w14', species: 'Mandragora', sheet: 'mandragora', kind: 'rare', level: 6, x: 3, y: 7 },
      { id: 'w15', species: 'Wisp', sheet: 'wisp', kind: 'friendly', level: 5, x: 16, y: 12 }
    ],
    cragfall: [
      { id: 'w7', species: 'Goblin', sheet: 'goblin', kind: 'enemy', level: 5, x: 4, y: 6 },
      { id: 'w8', species: 'Whelp', sheet: 'whelp', kind: 'wild', level: 6, x: 14, y: 6 },
      { id: 'w16', species: 'Ghoul', sheet: 'ghoul', kind: 'enemy', level: 6, x: 13, y: 7 },
      { id: 'w17', species: 'Mandragora', sheet: 'mandragora', kind: 'rare', level: 6, x: 3, y: 12 }
    ],
    saltquay: [
      { id: 'w9', species: 'Slime', sheet: 'slime', kind: 'enemy', level: 4, x: 3, y: 10 },
      { id: 'w10', species: 'Goblin', sheet: 'goblin', kind: 'enemy', level: 5, x: 14, y: 10 },
      { id: 'w11', species: 'Whelp', sheet: 'whelp', kind: 'wild', level: 6, x: 14, y: 11 },
      { id: 'w18', species: 'Ghoul', sheet: 'ghoul', kind: 'enemy', level: 6, x: 3, y: 11 },
      { id: 'w19', species: 'Puk', sheet: 'puk', kind: 'rare', level: 7, x: 13, y: 10 }
    ],
    dreamrest: [
      { id: 'w20', species: 'Slime', sheet: 'slime', kind: 'enemy', level: 2, x: 4, y: 6 },
      { id: 'w21', species: 'Whelp', sheet: 'whelp', kind: 'wild', level: 3, x: 14, y: 6 },
      { id: 'w22', species: 'Goblin', sheet: 'goblin', kind: 'enemy', level: 3, x: 5, y: 11 }
    ]
  };

  // Species the 1v1 battle module can fight. battle1v1.js SPECIES has
  // Whelp, Puk, Mandragora, Ghoul, Slime and Goblin, and a b_<species>
  // front sprite for each. Wisp and Maren are NOT in that list on
  // purpose: Wisp is friendly, Maren is a story boss. startWildBattle
  // refuses anything outside this list instead of letting the module
  // silently fall back to a default Ghoul battle.
  var BATTLEABLE_SPECIES = {
    Slime: true, Whelp: true, Goblin: true,
    Ghoul: true, Puk: true, Mandragora: true
  };

  // Building interior scenes. Houses open as dialogue scenes, not new maps.
  var SCENES = {
    home: [
      'Home. Your father left for work long ago, and never came home.',
      'Your mother is gone, lost to a wild creature before tame Wildlife were common.',
      'Your bag waits by the door. The road to Saltquay starts outside.'
    ],
    school: [
      'Mountain school. Your egg hatched here, at graduation.',
      'You dropped out, failed the first hunter test, then passed the hunter exam for a permit.',
      'Register with a bazaar or guild, and you are a Wildlife trainer. That is the ladder.'
    ],
    cragfallHouse: [
      'Cragfall House. A trader offers you warm tea and a dry seat by the fire.',
      'Trader: Rest while you can. Saltquay harbor is one road south.',
      'Trader: The 5 core Bondkin are Elf, Puffkin, Elderkin, Harefolk, and Drakescale.'
    ],
    harborHouse: [
      'Harbor House. Fishing nets dry by the window. Salt hangs in the air.',
      'Fisher: The harbor hall is where the guild meets. Maren Saltwright will not wait forever.',
      'Fisher: Your hatched Wildlife and your arc Bondkin fight beside you there.'
    ],
    // V68 POST-TRIAL LINES: the door dialogue is the same stale
    // Fisher line as the interior NPC, in the second slot. The
    // third line moves to past tense with the win.
    harborHouseDone: [
      'Harbor House. Fishing nets dry by the window. Salt hangs in the air.',
      'Fisher: Maren Saltwright is beaten, and the bounty is paid.',
      'Fisher: Your hatched Wildlife and your arc Bondkin fought beside you there.'
    ],
    // V11 HOUSES: the cottage dialogue, for wall tiles that are not
    // its door. The door itself loads the interior.
    cottage: [
      'Saltquay Cottage. Nets and rope hang by the door, and the stove is warm.',
      'Net-Mender: I mend the nets for half the boats in Saltquay. Every knot holds.',
      'Net-Mender: Come inside sometime. The door is never locked to a trainer.'
    ],
    market: [
      'Market. Stalls of food, rope, lanterns, and Snare Orbs.',
      'Trader: A Snare Orb catches a wild creature after you weaken it in battle.',
      'Trader: No Orb, no catch. The battle still trains your team.'
    ],
    bank: [
      'Monster Bank, Saltquay main branch. Broker Voss works the counter here.',
      'Clerk: The roster holds 500 Wildlife, and the deploy team holds 6. Same roster at every branch and post.',
      'Clerk: Broker Voss buys up to 3 Wildlife a day. A sold Wildlife is gone forever. No buyback.'
    ],
    guild: [
      'Guild Hall. The job board covers the whole north wall.',
      'Guildmaster: Main Mission 1 is posted at the top, in gold ink.',
      'Guildmaster: Take down Maren Saltwright. Reward: 1,000,000 Cr. Trial Battle 1.'
    ],
    // V33 FINISH: post-trial guild dialogue. The win is acknowledged;
    // the board no longer pitches Main Mission 1 as untaken after it is done.
    guildDone: [
      'Guild Hall. The job board covers the whole north wall.',
      'Guildmaster: Maren Saltwright is beaten, and the 1,000,000 Cr bounty is yours. The hall is proud of you.',
      'Guildmaster: Main Mission 1 is done. The next board will hold work worthy of a trial winner.'
    ],
    temple: [
      'Dreamrest Temple. The dreamsages keep the lamps lit all winter.',
      'Dreamsage: The mountain dreams tell which roads are safe. Tonight it dreams of a sealed gate and a long road down.',
      'Dreamsage: Take the pilgrim road south. Cragfall, then Saltquay harbor. Your arc Bondkin waits in Saltquay.'
    ],
    dreamrestHouse: [
      'Dreamrest House. Thick walls, a small stove, snow piled against the door.',
      'Townsfolk: Polar winters are long, but the temple lamps never go out.',
      'Townsfolk: Pack warm. The pilgrim road south is a long walk to Saltquay.'
    ]
  };

  // Guide forms and guide Grimoires (new-game.md lines 1701 and 1894).
  // Sword gives a fairy, Staff gives a mystical orb, Shield gives the
  // Grimoire itself. Four guide Grimoires: Muse, Grok, the Wisp, the
  // Chronicler. Same answers, only the voice differs. Prefer the engine
  // tables when they are loaded; these are the standalone fallback.
  var GUIDE_FORMS = (typeof FED13 !== 'undefined' && FED13.GUIDE_FORMS) || [
    { name: 'Sword', guide: 'fairy', desc: 'Attack. Your guide is a fairy.' },
    { name: 'Staff', guide: 'mystical orb', desc: 'Magic. Your guide is a mystical orb.' },
    { name: 'Shield', guide: 'Grimoire itself', desc: 'In between. Your guide is the Grimoire itself.' }
  ];
  var GUIDE_GRIMOIRES = (typeof FED13 !== 'undefined' && FED13.GUIDE_GRIMOIRES) || [
    { name: 'Muse', voice: 'Calm, plain, direct.' },
    { name: 'Grok', voice: 'Blunt, quick, dry.' },
    { name: 'Wisp', voice: 'Warm, soft, a guiding light.' },
    { name: 'Chronicler', voice: 'Formal, careful, keeper of records.' }
  ];
  var ARC_BONDKIN_NAMES = (typeof FED13 !== 'undefined' && FED13.ARC_BONDKIN_NAMES) || {
    elf: 'Aelindra', puffkin: 'Pip', elderkin: 'Halden',
    harefolk: 'Marnie', drakescale: 'Cinder'
  };
  var BLOODLINE_META = {
    elf: { num: '001', name: 'Elf', totem: 'Starwarden', trait: 'Balanced, all special jobs.', reward: 'Starwarden Oath', desc: 'Forest and starlit. Long eared. Totem Spirit Starwarden.' },
    puffkin: { num: '002', name: 'Puffkin', totem: 'Brightpom Sovereign', trait: 'Magic, fairy.', reward: 'Brightpom Gear', desc: 'Small, bright, clever. Totem Spirit Brightpom Sovereign.' },
    elderkin: { num: '003', name: 'Elderkin', totem: 'Quiet Flame Sage', trait: 'Magic, strong.', reward: 'Quiet Flame Tome', desc: 'Old, calm, deep magic. Totem Spirit Quiet Flame Sage.' },
    harefolk: { num: '004', name: 'Harefolk', totem: 'Moonhare Matriarch', trait: 'Fighting, fast.', reward: 'Moonhare Flute', desc: 'Swift, sharp, moonlit. Totem Spirit Moonhare Matriarch.' },
    drakescale: { num: '005', name: 'Drakescale', totem: 'Emberwyrm King', trait: 'Dragon, tough.', reward: 'Emberwyrm Horn', desc: 'Scaled, hardy, ember born. Totem Spirit Emberwyrm King.' }
  };
  var STARTER_DEFS = {
    whelp: { name: 'Whelp', codex: '002', type: 'Fire', note: 'A small ember cub. Quick to spark, quick to learn.' },
    puk: { name: 'Puk', codex: '104', type: 'Flying and Dragon', note: 'A bright winged whelp. Fast in the air, proud on the ground.' },
    mandragora: { name: 'Mandragora', codex: '029', type: 'Grass', note: 'A root singer. Slow to move, steady to grow.' }
  };

  // Grimoire entries: starter Wildlife, arc Bondkin, guide, contacts.
  // V81 E-14: sixth entry, Arts and Crafts. Only sourced facts:
  // the picked Craft Grimoire name and description (creation picks),
  // the Lattice/Shards rule, the AP scale, the Lost Arts note, and
  // "No Arts learned yet." No Arts or Crafts names are invented here:
  // no named Mankind Arts list or Crafts list exists in the build.
  var CRAFT_GRIMOIRES = (typeof FED13 !== 'undefined' && FED13.GRIMOIRES) || [
    { name: 'Grimoire of Dawn', desc: 'Light Crafts. Healing and guard. For trainers who stand in front.' },
    { name: 'Grimoire of Dusk', desc: 'Shadow Crafts. Dark strikes and drains. For trainers who end fights fast.' },
    { name: 'Grimoire of Stars', desc: 'Star Crafts. Balanced light and fate. Linked to the Starwarden.' },
    { name: 'Grimoire of Tides', desc: 'Water Crafts. Swift strikes and flow. For trainers who keep moving.' }
  ];
  function buildArtsAndCraftsEntry() {
    var st = (typeof FED13 !== 'undefined' && FED13.state) || {};
    var t = st.trainer || {};
    var picked = null;
    var pickName = t.grimoire || (st.player && st.player.grimoire) || '';
    CRAFT_GRIMOIRES.forEach(function (g) { if (g.name === pickName) picked = g; });
    return {
      id: 'artsCrafts',
      title: 'Arts and Crafts',
      sub: 'Craft Grimoire: ' + (picked ? picked.name : 'Not picked yet'),
      lines: [
        picked ? 'Craft Grimoire: ' + picked.name + '. ' + picked.desc : 'Craft Grimoire: not picked yet. Pick one at creation: Grimoire of Dawn, Grimoire of Dusk, Grimoire of Stars, or Grimoire of Tides.',
        'Mankind Arts come from Shards in the Lattice, NOT from jobs.',
        'Arts do not come from weapons.',
        'Arts and Crafts, Bondkin job skills, and monster moves are three separate lists.',
        'AP scale: Tier 1 100, Tier 2 200, Tier 3 300, Tier 4 450, Ultima 500.',
        'Physical and craft Arts cost 100 to 300 AP. Top chain Arts cost 300 AP. Rare support Arts cost 300 to 400 AP.',
        'Lost Arts come from Lost Gems only: Sol Eruption, Artemis\' Tears, Grail Burst, Tempestuous Roar, Lost Eden.',
        'Lost Arts are NOT on any job or item.',
        'No Arts learned yet.'
      ]
    };
  }
  /* V84 E-31: seen cutscenes for the Grimoire, from the story
   * module. Guards when the story module is not loaded yet. */
  function cutsceneEntries() {
    try {
      if (typeof FED13 !== 'undefined' && FED13.story && typeof FED13.story.seenCutscenes === 'function') {
        return FED13.story.seenCutscenes(FED13.state) || [];
      }
    } catch (e) {}
    return [];
  }

  /* V116 F-02: ONE text source for the Grimoire. The engine's
   * grimoireEntries (FED13.grimoireEntries, engine.js) is the single
   * source both paths render: the overworld mode calls it here, so
   * the two paths can never drift apart again (the v114 drift was
   * the missing carry-sling line, the split Snare Orb sentence, and
   * the Bondkin desc/reward lines). The local builder below is the
   * fallback when the engine is not loaded; in normal play it never
   * runs. V151 F02: the local fallback copy is aligned
   * line for line with the engine builder (carry-sling
   * line, Bondkin desc/trait/reward, canonical Codex,
   * cutscene replay wording), and the list footer matches
   * the engine wording, so no copy can drift silently. */
  function buildGrimoireEntries() {
    try {
      if (typeof FED13 !== 'undefined' && FED13 && typeof FED13.grimoireEntries === 'function') {
        return FED13.grimoireEntries();
      }
    } catch (e) {}
    return buildGrimoireEntriesLocal();
  }

  function buildGrimoireEntriesLocal() {
    var st = (typeof FED13 !== 'undefined' && FED13.state) || {};
    var t = st.trainer || {};
    var party = st.party || [];
    var entries = [];
    var w = null, b = null;
    party.forEach(function (p) {
      if (p && p.kind === 'Wildlife' && !w) w = p;
      if (p && p.kind === 'Bondkin' && !b) b = p;
    });
    var wdef = STARTER_DEFS[(w && String(w.name).toLowerCase()) || 'whelp'] || STARTER_DEFS.whelp;
    entries.push({
      id: 'wildlife',
      title: 'Starter Wildlife: ' + (w ? w.name : wdef.name),
      sub: 'Codex #' + wdef.codex + '  ' + wdef.type,
      lines: [
        (w ? w.name : wdef.name) + ', Codex #' + wdef.codex + ', ' + wdef.type + ' type.',
        wdef.note,
        'Level ' + ((w && w.level) || 1) + ', HP ' + ((w && w.hp) || 12) + ' / ' + ((w && w.maxHp) || 12) + '.',
        'Hatched from one of the 3 eggs the kind Wisp dropped on the mountain road.',
        'It travels in a carry sling when young, too young to fight at first.',
        'Wildlife are caught with a Snare Orb. Bondkin are never caught.'
      ]
    });
    var bloodId = String(t.bloodline || (st.player && st.player.bloodline) || 'Elf').toLowerCase();
    var blood = BLOODLINE_META[bloodId] || BLOODLINE_META.elf;
    var arcName = ARC_BONDKIN_NAMES[bloodId] || blood.totem;
    entries.push({
      id: 'bondkin',
      title: 'Arc Bondkin: ' + arcName,
      sub: 'Bloodline #' + blood.num + ' ' + blood.name + '  Totem Spirit ' + blood.totem,
      lines: [
        arcName + ', arc Bondkin of the ' + blood.name + ' bloodline, #' + blood.num + '.',
        'Totem Spirit: ' + blood.totem + '. ' + blood.desc,
        'Trait: ' + blood.trait + ' Reward: ' + blood.reward + '.',
        b ? 'Status: Joined your party. Fights beside your Wildlife.' : 'Status: Not yet joined. Meet in Saltquay.',
        'Bondkin ask to join. Trainers never hunt them.',
        'First grid battle: the arc Bondkin lends a hand beside the hatched Wildlife.'
      ]
    });
    var form = null, guide = null;
    var formName = t.guideForm || (st.player && st.player.guideForm) || '';
    var guideName = t.guideGrimoire || (st.player && st.player.guideGrimoire) || '';
    GUIDE_FORMS.forEach(function (g) { if (g.name === formName) form = g; });
    GUIDE_GRIMOIRES.forEach(function (g) { if (g.name === guideName) guide = g; });
    entries.push({
      id: 'guide',
      title: 'Guide: ' + (form ? form.name + ' ' + form.guide : 'No guide picked yet'),
      sub: 'Grimoire: ' + (guide ? guide.name : 'Not picked yet'),
      lines: [
        form ? 'Guide form: ' + form.name + '. Your guide is a ' + form.guide + '.' : 'Guide form: not picked yet. Sword gives a fairy, Staff gives a mystical orb, Shield gives the Grimoire itself.',
        guide ? 'Guide Grimoire: ' + guide.name + '. Voice: ' + guide.voice : 'Guide Grimoire: not picked yet. Muse, Grok, the Wisp, or the Chronicler.',
        'The Grimoire is the in-game wiki and contact book.',
        'It does two jobs only: the wiki and the contacts.',
        'All four Grimoires give the same answers. Only the voice differs.',
        'Switch Grimoires at any Puffkin shop for 500 Crests. Contacts and notes carry over.'
      ]
    });
    var contacts = [];
    if (st.contacts && st.contacts.length) {
      st.contacts.forEach(function (c) { contacts.push(typeof c === 'string' ? c : (c.name || String(c))); });
    }
    if (b) { contacts.push(arcName + ' (' + blood.name + ' Bondkin, joined)'); }
    /* V51 TICK: read-only world tick status in the Grimoire. */
    (function () {
      var tk = (st.tick && typeof st.tick === 'object') ? st.tick : null;
      var day = tk ? (tk.worldDay || 1) : 1;
      var when = 'Next tick at 03:00 Eastern.';
      try {
        if (typeof FED13 !== 'undefined' && FED13.tick) { when = FED13.tick.nextTickLabel() + ' (03:00 Eastern).'; }
      } catch (err) {}
      entries.push({
        id: 'worldtick',
        title: 'World Tick: Day ' + day,
        sub: when,
        lines: [
          'World day ' + day + '. One tick runs each day at 03:00 Eastern.',
          when,
          (tk && tk.lastReport && tk.lastReport.length) ? ('Last tick: ' + tk.lastReport[0]) : 'No tick report yet. Open World Tick from the menu to send an order.',
          'Orders: train a creature, set the deploy deck, or send a survival task.',
          'The tick resolves every player order together, then reports back here.'
        ]
      });
    })();
    entries.push({
      id: 'contacts',
      /* V149: same wording as the engine builder. Contacts are
       * trainer names only. */
      title: contacts.length
        ? 'Contacts: ' + contacts.length + ' trainer name' + (contacts.length === 1 ? '' : 's') + '.'
        : 'Contacts: no trainer names yet.',
      sub: 'Trainers write names in each other Grimoires for rematches',
      lines: contacts.length ? contacts.map(function (c) { return '- ' + c; }).concat([
        'Write a name in to call that trainer for a rematch.',
        'Contacts and notes carry over when you switch Grimoires.'
      ]) : [
        'No contacts yet.',
        'Trainers write each other names in each other Grimoires to call for a rematch.',
        'Meet trainers on the road, in towns, and at the guild to fill this page.'
      ]
    });
    /* V81 E-14: sixth entry, Arts and Crafts, sourced facts only. */
    entries.push(buildArtsAndCraftsEntry());
    /* V208 FED DISTRICT: Git-FED canon Dec 16, 2026. FED is the
     * Federal Entertainment District in Saltquay. FED-XIV is the
     * place on Earth slowly corrupted by the 13. No services,
     * prices, or mechanics invented. Same text as engine source. */
    entries.push({
      id: 'fedDistrict',
      title: 'FED: Federal Entertainment District',
      sub: 'Saltquay center. Largest open market and festival.',
      lines: [
        'FED stands for Federal Entertainment District.',
        'It is the largest open market, bazaar, and festival-like marketplace.',
        'It is extremely populated, busy, and festive.',
        'It sits in the center of the entire map, found in Saltquay.',
        'Stalls, banners, lanterns, and crowds fill the Saltquay center.',
        'FED-XIV is the place on Earth slowly corrupted by the 13.',
        'The festival stays bright on the surface. Under it, the corruption creeps.',
        'Look close: a violet lantern, a black pennant, dark cracks in the street.'
      ]
    });
    /* V189 SKY GALLEON TYPES: Git-FED reference canon. Blimp is
     * wholesale one armored body with NO boat part. Sail and hot
     * air are the boat hull types. Same text as engine source. */
    entries.push({
      id: 'skyGalleons',
      title: 'Sky Galleon Types',
      sub: 'Blimp, Sail, Hot Air.',
      lines: [
        'Three Sky Galleon types cross the sky lanes.',
        'BLIMP: wholesale, one armored blimp body. NO boat part.',
        'Blimp defense is high. Fleets buy them wholesale.',
        'SAIL: boat hull, mast and rigging, gears inside the hull, wings.',
        'Sail Galleons are customizable to a degree. Great speed, usually first.',
        'HOT AIR: clear at a glance. Multicolored balloon, glowing sigils.',
        'Hot Air boat hull hangs below the balloon. Wider battlefield movement, higher evasiveness.',
        'Only Sail and Hot Air have boat hulls. A Blimp never does.',
        'The first Galleon out of Saltquay flew white and gold sails.'
      ]
    });
    /* V84 E-31: Cutscenes section. One entry for the whole section;
     * the clips themselves live in a sub-list, because 18 clip rows
     * cannot fit the 192px panel. The entry carries the seen clips
     * so the sub-list never recomputes them. */
    var seenClips = cutsceneEntries();
    /* No total claimed: branch-exclusive clips make the full
     * log unattainable in one run. Same as engine. */
    entries.push({
      id: 'cutscenes',
      title: 'Cutscenes: ' + seenClips.length + ' seen',
      sub: seenClips.length ? 'Replays and summaries of the cutscenes you have seen.' : 'No cutscenes seen yet. They are recorded here when you see one.',
      lines: seenClips.length ? ['Cutscenes you have seen:'].concat(seenClips.map(function (c) { return '- ' + c.title; })).concat([
        'Open a cutscene for its summary. B on the summary replays the clip.',
        'Replays play the clip again, fullscreen, then return to the field.'
      ]) : [
        'No cutscenes seen yet.',
        'Cutscenes are recorded here when you see one: the cold open, the road down, Saltquay, and the Sky Galleon departure.',
        'Each entry offers a summary of what happened, and a replay of the clip.'
      ],
      clips: seenClips
    });
    return entries;
  }

  // X menu entries, Diamond and Pearl order.
  var MENU_ITEMS = ['Party', 'Jobs', 'Bag', 'Equipment', 'Grimoire', 'Monster Bank', 'Save', 'Settings', 'World Tick', 'Map']; /* V216: Jobs reachable from pause */

  /* V112 RIDING: the Ride entry is an eighth item, visible only
   * after Trial Battle 1 is won. The label is computed at draw
   * time: Ride on foot, Dismount while riding. Navigation and
   * selection read this list, never the base seven, so the entry
   * is reachable exactly when it is drawn. */
  function visibleMenuItems() {
    var items = MENU_ITEMS.slice();
    if (FED13.state && FED13.state.flags && FED13.state.flags.mainMission1Complete) {
      items.push(state.riding ? 'Dismount' : 'Ride');
    }
    return items;
  }

  // Story trigger helper. Safe when FED13.story is not loaded yet.
  /* FIX BATCH B3/B4: the old helper called FED13.story.trigger and
   * returned only true/false, so the returned next was never read
   * and the chain died after one scene. It now resolves the trigger
   * to its scene id without playing lines, applies the trigger data
   * (bloodline lowercased, so routeTo builds a lowercase scene id),
   * and hands the scene to the engine story screen, which is the one
   * chain runner: it plays the lines, follows next, handles choice,
   * battle, cinematic and walk, and returns to the overworld when
   * the chain ends. Returns 'engine' on handoff so callers know to
   * skip their own cinematic or dialogue for the same beat, true on
   * the legacy path, false when nothing could run. */
  function storyTrigger(name, data) {
    try {
      if (FED13.story && typeof FED13.story.triggerSceneId === 'function') {
        if (name === 'grimoireOpened') { return true; }
        var sceneId = FED13.story.triggerSceneId(name);
        if (!sceneId) { return false; }
        if (data && data.bloodline) {
          FED13.state.starterBloodline = String(data.bloodline).toLowerCase();
        }
        if (data && data.level) {
          FED13.state.flags = FED13.state.flags || {};
          FED13.state.flags.prologueLevel = data.level;
          if (FED13.state.trainer) FED13.state.trainer.level = data.level;
        }
        if (typeof FED13.setScreen === 'function') {
          FED13.setScreen('storyScene', { sceneId: sceneId });
          return 'engine';
        }
      }
      if (FED13.story && typeof FED13.story.trigger === 'function') {
        FED13.story.trigger(name, data || {});
        return true;
      }
      if (typeof FED13.storyTrigger === 'function') {
        FED13.storyTrigger(name, data || {});
        return true;
      }
    } catch (e) { /* story module not ready, keep playing */ }
    FED13.state.flags['storyQueued_' + name] = true;
    return false;
  }

  function flushQueuedStoryTriggers() {
    if (!FED13.story || typeof FED13.story.trigger !== 'function') return;
    Object.keys(FED13.state.flags).forEach(function (k) {
      if (k.indexOf('storyQueued_') === 0) {
        FED13.story.trigger(k.slice('storyQueued_'.length), {});
        delete FED13.state.flags[k];
      }
    });
  }

  // ADV-WILD PATCH: friendly and story figures never reach the battle
  // module. Wisp goes to the friendly encounter, Maren or any species
  // outside BATTLEABLE_SPECIES gets a dialogue line instead of a
  // silent default battle. The battle config itself is unchanged from
  // the build contract: module shape, onEnd as second argument, bag
  // with Snare Orb x5 for the catch flow.
  function startFriendlyEncounter(wild) {
    var met = !!FED13.state.flags.metWisp;
    FED13.state.flags.metWisp = true;
    if (met) {
      openDialogue([
        'The Wisp glows warmly and drifts on.',
        'It remembers you. It will not battle.'
      ]);
    } else {
      openDialogue([
        'A wild Wisp drifts close, warm light and no fear.',
        'The kind Wisp saved a student on the mountain road once, and dropped a bag of 3 eggs.',
        'It glows, and your team feels rested. It will not battle, and no Snare Orb can catch it.'
      ]);
    }
  }

  function startWildBattle(wild) {
    if (!wild) return false;
    clearHeld(); // V27: a held key must not survive the battle
    if (wild.kind === 'friendly' || wild.species === 'Wisp') {
      startFriendlyEncounter(wild);
      return true;
    }
    if (wild.species === 'Maren' || !BATTLEABLE_SPECIES[wild.species]) {
      openDialogue([
        'This meeting is a story moment, not a wild battle.',
        'There is nothing to catch here.'
      ]);
      return false;
    }
    var starter = starterWildlifeName();
    /* V14 BAG WRITE-BACK: wild battles launch from the live bag, so
     * Snare Orb and Lurefruit spending persists. V23: Tonics are a
     * per-battle allowance of 3, so the persisted potion count is
     * passed along but the battle resets it to 3 on start; a missing
     * count keeps the old default. */
    var liveBag = (FED13.state && FED13.state.bag) || {};
    /* V38 M3/L2: the wild battle is built from the LIVE party, never
     * a fixed Lv 5. The old config passed { species: starter,
     * level: 5 } with no HP, so the factory gave the battler Lv 5
     * and 32 max HP and the win write-back copied both into a Lv 3
     * party member that had earned neither. The battler now starts
     * at the party member's real level, HP, max HP, XP and moves,
     * and a win can only persist levels the battle itself earned. */
    var liveParty = (FED13.state && FED13.state.party) || [];
    var liveWild = null, liveBond = null;
    for (var pi = 0; pi < liveParty.length; pi++) {
      var pe = liveParty[pi];
      if (!pe) { continue; }
      var pk = String(pe.kind || '').toLowerCase();
      if (!liveWild && pk === 'wildlife' && (String(pe.name || '').toLowerCase() === String(starter).toLowerCase() || String(pe.species || '').toLowerCase() === String(starter).toLowerCase())) { liveWild = pe; }
      if (!liveBond && pk === 'bondkin') { liveBond = pe; }
    }
    var wildCfg = { species: starter, level: (liveWild && liveWild.level) || 1 };
    /* V109: no phantom Whelp. With no live Wildlife member in the
     * party there is nothing to send into a wild battle, so the
     * encounter waits instead of conjuring a Lv 1 starter the
     * player does not own. Same shape as the V84 E-33 no-phantom
     * Starwarden guard for Bondkin below. */
    if (!liveWild) {
      openDialogue([
        'You have no Wildlife at your side to battle with.',
        'Find a partner first, then come back to this wild one.'
      ]);
      return false;
    }
    if (liveWild) {
      wildCfg.hp = liveWild.hp;
      wildCfg.maxHp = liveWild.maxHp;
      wildCfg.xp = liveWild.xp;
      wildCfg.xpNext = liveWild.xpNext;
      wildCfg.moves = liveWild.moves;
      wildCfg.pp = liveWild.pp;
    }
    /* V84 E-33 (overworld entry point): no phantom Starwarden. The
     * engine fixed its two entry points the same way: no party
     * Bondkin means an empty list, so the battle module routes a
     * fainted lead to the standard defeat flow instead of offering
     * an unrecruited Lv 5 Elf. */
    var bondCfg = liveBond
      ? [{ name: liveBond.name, bloodline: liveBond.bloodline || starterBloodline(), level: liveBond.level || 5, hp: liveBond.hp, maxHp: liveBond.maxHp, xp: liveBond.xp, xpNext: liveBond.xpNext, moves: liveBond.moves, pp: liveBond.pp }]
      : [];
    /* V136 B2: a hurt wild keeps its damage across a flee. When the
     * live wild object carries stored HP, the foe rebuilds hurt. */
    var foeCfg = { species: wild.species, level: wild.level, isWild: true };
    if (typeof wild.hp === 'number') { foeCfg.hp = wild.hp; }
    if (typeof wild.maxHp === 'number') { foeCfg.maxHp = wild.maxHp; }
    var config = {
      environment: 'grass',
      isWild: true,
      player: {
        name: playerName(),
        gender: playerIsGirl() ? 'girl' : 'boy',
        wildlife: wildCfg,
        bondkin: bondCfg,
        bag: { snareOrb: (typeof liveBag.snareOrbs === 'number') ? liveBag.snareOrbs : 5, lurefruit: (typeof liveBag.lurefruit === 'number') ? liveBag.lurefruit : 2, tonic: (typeof liveBag.potions === 'number') ? liveBag.potions : 3 }
      },
      foe: foeCfg
    };
    try {
      if (FED13.battle1v1 && typeof FED13.battle1v1.startBattle === 'function') {
        /* V112 RIDING: a wild battle starts on foot. */
        dismountRide();
        /* V94 M9: a wild battle stops the overworld loop, so refresh
         * the pill here too, the same way loadMap does on teleport. */
        setLocationHeader();
        FED13.battle1v1.startBattle(config, function (result) { onWildBattleEnd(wild, result); });
        state.mode = 'battle';
        return true;
      }
    } catch (e) { /* fall through to the fallback line */ }
    openDialogue([
      'A wild ' + wild.species + ' stands ready, level ' + wild.level + '.',
      'The 1v1 battle module is not loaded yet, so this battle waits.',
      'Walk up again once the battle module is ready.'
    ]);
    return false;
  }

  function onWildBattleEnd(wild, result) {
    clearHeld(); // V27: a held key must not resume walking after the battle
    state.mode = 'field';
    var outcome = result && result.outcome;
    var caught = outcome === 'caught' || !!(result && result.caught);
    var won = caught || outcome === 'win' || !!(result && result.won);
    if (result && (caught || won)) {
      removeWild(wild.id);
      scheduleWildRespawn(wild);
      if (caught) {
        // V74 ITEM 7: one catch banks exactly once. The stamp blocks
        // a double-fired callback on the same result object, and the
        // battle token lets bankAddCaught refuse a repeat of the
        // same catch event. A different battle carries a different
        // token, so a second legitimate catch still banks.
        var banked = null;
        try {
          if (FED13.monsterBank && typeof FED13.monsterBank.addCaught === 'function') {
            if (result._bankedCatch) { banked = { ok: true, duplicate: true, rosterCount: (typeof FED13.monsterBank.roster === 'function' ? FED13.monsterBank.roster().length : 0) }; }
            else {
              result._bankedCatch = true;
              banked = FED13.monsterBank.addCaught(wild.species, wild.level, result.battleId ? 'battle:' + result.battleId : null);
            }
          }
        } catch (e) { banked = null; }
        if (banked && banked.ok) {
          openDialogue(['You caught the wild ' + wild.species + ' with a Snare Orb.', 'It goes to the Monster Bank roster. Roster: ' + banked.rosterCount + ' / 500.']);
        } else if (banked && !banked.ok) {
          openDialogue(['You caught the wild ' + wild.species + ' with a Snare Orb.', banked.message || 'The Monster Bank roster is full at 500 Wildlife.']);
        } else {
          openDialogue(['You caught the wild ' + wild.species + ' with a Snare Orb.', 'It joins your team at the Monster Bank.']);
        }
      } else {
        openDialogue(['The wild ' + wild.species + ' was beaten. Your team grows stronger.']);
      }
    }
    /* V136 B2: a flee keeps the damage. Store the foe's remaining HP
     * on the live wild object so a re-engage on the same tile meets
     * the same hurt wild, not a fresh full-HP one. Same-session and
     * same-tile only; a map reload rebuilds wilds fresh. */
    if (outcome === 'fled' && result && typeof result.foeHp === 'number' && typeof result.foeMaxHp === 'number') {
      wild.maxHp = result.foeMaxHp;
      wild.hp = Math.max(1, Math.min(result.foeHp, result.foeMaxHp));
    }
  }

  function removeWild(id) {
    state.wild = state.wild.filter(function (w) { return w.id !== id; });
  }

  function scheduleWildRespawn(wild) {
    setTimeout(function () {
      if (TOWN_SAFE[state.mapId]) return;
      if (state.mapId && WILD_DEFS[state.mapId]) {
        var def = null;
        WILD_DEFS[state.mapId].forEach(function (d) { if (d.id === wild.id) def = d; });
        if (def && !state.wild.some(function (w) { return w.id === def.id; })) {
          // Never respawn on top of the player. Wait and try again.
          if (def.x === state.player.x && def.y === state.player.y) {
            scheduleWildRespawn(wild);
            return;
          }
          // V43 FIXES: never respawn on top of another wild either.
          if (state.wild.some(function (w2) { return w2.x === def.x && w2.y === def.y; })) {
            scheduleWildRespawn(wild);
            return;
          }
          // V142 FIXES: never respawn same-row adjacent to another
          // wild either (same y, |dx| <= 1). A wild that wandered
          // beside this spawn tile while this one was gone would
          // otherwise respawn straight into the colliding-labels
          // framing the wander guard exists to prevent.
          if (state.wild.some(function (w2) { return w2.y === def.y && Math.abs(w2.x - def.x) <= 1; })) {
            scheduleWildRespawn(wild);
            return;
          }
          state.wild.push(makeWild(def));
        }
      }
    }, 60000);
  }

  function makeWild(def) {
    return {
      id: def.id, species: def.species, sheet: def.sheet, kind: def.kind || 'wild', level: def.level,
      x: def.x, y: def.y, px: def.x * TILE, py: def.y * TILE,
      dir: 'down', frame: 0, moving: false, moveT: 0, wanderT: 1200 + Math.random() * 2000,
      bob: 0, homeX: def.x, homeY: def.y, stepPhase: 0, hopAt: 0
    };
  }

  function makeNpc(def) {
    return {
      id: def.id, sheet: def.sheet, name: def.name,
      x: def.x, y: def.y, px: def.x * TILE, py: def.y * TILE,
      dir: def.dir || 'down', frame: 0, moving: false, moveT: 0,
      wanderT: 1500 + Math.random() * 2500, roam: def.roam || null, stepPhase: 0,
      swaySeed: Math.random() * 6.283,
      lines: def.lines, linesMale: def.linesMale || null, linesDone: def.linesDone || null, def: def
    };
  }

  // Runtime state.
  var state = {
    canvas: null, ctx: null, running: false, raf: 0, lastT: 0,
    mapId: 'gatehollow', mode: 'field', // field, dialogue, menu, submenu, battle
    player: {
      x: 10, y: 12, px: 160, py: 192, dir: 'down', frame: 0,
      moving: false, moveT: 0, fromX: 10, fromY: 12, toX: 10, toY: 12,
      stepPhase: 0
    },
    npcs: [], wild: [],
    dust: [], // V18: render-only step dust puffs {x, y, born}, 250ms life
    follower: null, // V107: lead-monster trail {x,y,px,py,fromX,fromY,toX,toY,moving,moveT,stepPhase,placed} or null
    riding: false, // V112 RIDING: on the lead monster, run pace, session-only, never persisted
    rideTiles: 0, // V112 RIDING: tiles ridden since the First Ride mission was accepted, session-only
    held: {}, // held direction keys
    heldWhen: {}, // V27: press order stamps for last-pressed-wins
    heldSeq: 0, // V27: press order counter
    pressDir: null, // single-step direction queued by overworld.press, one tile per press
    runHeld: false, // V94 W10: B held, run pace while walking
    saltquayArrivalPending: false, // V94 W6: arrival chain waiting on the plaza tile or guild door
    moveCooldown: 0,
    dialogue: null, // { lines, index, shown }
    menuIndex: 0, submenu: null, // { title, lines }
    grimoireIndex: 0, grimoireDetail: -1, grimoirePage: 0, // Grimoire screen cursor, -1 is the list
    grimoireCut: -1, grimoireClipDetail: -1, // V84 E-31: Cutscenes sub-list cursor (-1 is not in it) and open clip summary index
    equipCat: 0, equipIndex: 0, equipDetail: -1, // Equipment browser: category, item, -1 is the list (2026-12-07, view-only)
    menuNavLatch: false, // D-pad edge latch so held Up/Down steps once
    period: 'day', periodAuto: true,
    gateSealed: false,
    everStarted: false, // set on the first start() in this page session
    gateSealPending: false, // ROUND 2 BUG A: deferred gate seal, fired on the first loop tick, never inside start()
    trialHealCuePending: false, // V52 L3: deferred trial-win heal cue, fired on the first field-mode loop tick, never inside start()
    rosterFullCatchPending: false, // V73: deferred roster-full story catch cue, species string, fired the same way as the heal cue
    visitedSaltquay: false,
    visitedMaps: {}, // V116 REALM MAP: towns the player has visited, { mapId: true }, persisted in the save
    realmDay: 1, // V118 REALM MAP: FFTA calendar day, +1 per route section arrived, persisted in the save
    realmNode: null, // V118: node id the walker stands on, persists across Realm Map visits
    realmRoamers: [], // V118: [{ node, name }] rival clan markers, one node per player arrival
    realmAnim: null, // V118: { from, to, t0, dur, path } walker travel, null when standing
    realmPath: [], // V118: queued node ids for a tap-to-walk route
    realmEngage: null, // V118: { roamer, prevNode, sel } rival clan engagement box, null when none
    realmGrace: null, // V219: { node, untilDay } no roamer may enter node through untilDay (set on Leave)
    realmInfo: '', // V118: one-line place description at the panel foot
    realmDest: null, // V173: { target, total, left } route days preview, transient, never saved
    realmNotice: '', // V173: per-day clan event notice line, transient, never saved
    realmEntry: null, // V233: how the Realm Map was opened: 'new', 'continue', or 'menu'; session only, never saved
    realmLoading: null, // V233: XIV fake loading beat {startedAt, entry}; waits for an actual press, never a timer
    cinematic: null, // { kind, step, beats } while a seal or arrival cinematic plays
    roadWalk: null, // { waypointIndex, moveT, paused } while the pilgrim road auto walk runs
    roadWalkPending: false,
    roadWalkDone: false,
    saltquayArrived: false,
    boardSighted: false,
    dpadEl: null,
    keyHandler: null, keyUpHandler: null, blurHandler: null, // V27: blur handler
    htmlControlsWired: false, // V27: HTML bar wired once as the single controller
    realmTapWired: false // V118: Realm Map canvas tap wired once in init()
  };

  function playerName() {
    var st = (typeof FED13 !== 'undefined' && FED13.state) || {};
    return (st.player && st.player.name) || (st.trainer && st.trainer.name) || 'Trainer';
  }
  function playerIsGirl() {
    var st = (typeof FED13 !== 'undefined' && FED13.state) || {};
    var p = st.player || {};
    var t = st.trainer || {};
    return p.gender === 'girl' || p.appearance === 'girl' || t.sex === 'girl';
  }
  function starterBloodline() {
    var st = (typeof FED13 !== 'undefined' && FED13.state) || {};
    var p = st.player || {};
    var t = st.trainer || {};
    return p.starterBloodline || p.bloodline || t.bloodline || 'Elf';
  }
  function starterWildlifeName() {
    var st = (typeof FED13 !== 'undefined' && FED13.state) || {};
    var p = st.player || {};
    return p.starterWildlife || p.starter || 'Whelp';
  }
  // Home town map for a fresh entry. Polar starts in Dreamrest, Solar
  // starts in Gatehollow. Reads the same trainer race fields as
  // resolvePlayerSheets. A saved game always wins over this: start()
  // only uses homeMapId when there is no save to load.
  function homeMapId() {
    var st = (typeof FED13 !== 'undefined' && FED13.state) || {};
    var t = st.trainer || {};
    var p = st.player || {};
    var race = String(t.race || p.race || 'Solar').toLowerCase();
    return race === 'polar' ? 'dreamrest' : 'gatehollow';
  }
  function isHomeTown(mapId) {
    return mapId === 'gatehollow' || mapId === 'dreamrest';
  }

  // Race-aware gate seal. Polar trainers start in Dreamrest, Solar
  // trainers start in Gatehollow, so the sealed gate, its art, and
  // its dialogue follow the trainer race, never a hardcoded town.
  // Reads the same trainer race fields as homeMapId and
  // resolvePlayerSheets. ROAD_DOWN.gateSeal below stays the Solar
  // default data; gateSealDef is the accessor startCinematic uses.
  function playerIsPolar() {
    var st = (typeof FED13 !== 'undefined' && FED13.state) || {};
    var t = st.trainer || {};
    var p = st.player || {};
    var race = String(t.race || p.race || 'Solar').toLowerCase();
    return race === 'polar';
  }
  function gateSealInfo() {
    if (playerIsPolar()) {
      return { gateName: 'Dreamrest Gate', homeMap: 'map_dreamrest.png', title: 'The Dreamrest Gate Seals' };
    }
    return { gateName: 'Gatehollow Gate', homeMap: 'map_gatehollow.png', title: 'The Gatehollow Gate Seals' };
  }
  function gateSealDef() {
    var info = gateSealInfo();
    var base = ROAD_DOWN.gateSeal;
    return {
      id: base.id,
      title: info.title,
      fx: 'shield',
      beats: [
        { map: info.homeMap, fx: ['shield'], caption: 'You step through the ' + info.gateName + ', the old land gate between the 14th world and the Realm Map.' },
        { map: info.homeMap, fx: ['shield'], caption: 'Behind you, stone grinds on stone. The light narrows to a line, then to nothing.' },
        { map: 'map_road.png', fx: ['shield'], caption: 'The gate seals. It stays sealed until after the Hall of Fame. There is no way back now, only the road down.' },
        { map: 'map_road.png', fx: ['shield'], caption: 'One bag. One permit. One small Wildlife in a sling. The pilgrim road runs south to Cragfall, then to Saltquay.' }
      ]
    };
  }

  // Wallet Cr readout for the pause menu. Same wallet state the Bag
  // screen reads (FED13.state.wallet.cr), grouped with commas so
  // 1000000 reads as 1,000,000, the same grouping the story uses
  // for the 1,000,000 Cr bounty.
  function walletCr() {
    var wallet = (FED13.state && FED13.state.wallet) || {};
    return (typeof wallet.cr === 'number') ? wallet.cr : 0;
  }
  function formatCr(n) {
    var v = Number(n) || 0;
    try { return v.toLocaleString('en-US'); } catch (e) { return String(v); }
  }

  // Dialogue. B advances (V107); dock examine also A/tap (V201).
  function openDialogue(lines) {
    clearHeld(); // V27: leaving field for dialogue drops held directions
    state.dialogue = { lines: expandDialogueLines(lines), index: 0, shown: 0 };
    state.mode = 'dialogue';
  }
  /* TEXTBOX-FIT v10: a line that still wraps past 4 lines at 8px is
   * split into 4-line pages here, so no tail is ever silently dropped
   * by the draw cap (the old code showed the first 4 wrapped lines
   * and threw the rest away: the tail of all three Broker Voss lines,
   * "myself." / "building." / "gone forever.", never displayed).
   * The width is the narrow portrait width whenever the line has a
   * speaker portrait file, so the pages hold even once the portrait
   * loads; drawTextBox re-fits every frame, so a page never draws
   * past 4 lines whatever size it picks. */
  function expandDialogueLines(lines) {
    var out = [];
    (lines || []).forEach(function (line) {
      /* V38 L13: the wrap width matches drawTextBox exactly. The
       * no-portrait text starts at bx + 18 with 16px on the right,
       * so the width is VIEW_W - 8 - 34. */
      var textW = speakerPortraitFile(line) ? (VIEW_W - 8 - 64) : (VIEW_W - 8 - 34);
      var fit = fitTextBoxLine(line, textW);
      if (fit.lines.length <= TEXT_BOX_MAX_LINES) { out.push(line); return; }
      for (var p = 0; p < fit.lines.length; p += TEXT_BOX_MAX_LINES) {
        out.push(fit.lines.slice(p, p + TEXT_BOX_MAX_LINES).join(' '));
      }
    });
    return out;
  }
  function dialogueAAdvance() {
    return state.mode === 'dialogue' && state.dialogue && state.dialogue.aAdvance;
  }
  function advanceDialogue() {
    var d = state.dialogue;
    if (!d) { state.mode = 'field'; return; }
    var line = d.lines[d.index];
    if (!d.aAdvance && d.shown < line.length) { d.shown = line.length; return; } /* V203 dock examine: one press, one page, even mid-typewriter */
    d.index++;
    d.shown = 0;
    if (d.index >= d.lines.length) {
      var after = d.afterClose;
      state.dialogue = null;
      state.mode = 'field';
      if (typeof after === 'function') after();
    }
  }

  // ADV-ROAD cinematics. A cinematic freezes the field, shows one
  // full screen map image per beat with a text box caption, and
  // advances on A. No input moves the player during a cinematic.
  function startCinematic(kind) {
    var def = (kind === 'gateSeal') ? gateSealDef() : ROAD_DOWN[kind];
    if (!def || !def.beats) return false;
    clearHeld(); // V27: leaving field for a cinematic drops held directions
    def.beats.forEach(function (beat) { if (!mapImages[beat.map]) loadMapImage(beat.map); });
    /* V15 ARRIVAL PAN: beatT stamps when this beat started, so
     * drawCinematic can pan the Saltquay arrival image slowly
     * across the beat instead of holding a static frame. */
    state.cinematic = { kind: kind, step: 0, beats: def.beats, title: def.title, beatT: Date.now() };
    state.mode = 'cinematic';
    /* V41 AUDIO: the gate seal plays the mystery track. */
    if (kind === 'gateSeal') {
      try {
        var aum = (typeof FED13 !== 'undefined' && FED13.audio) || null;
        if (aum && typeof aum.playMusic === 'function') { aum.playMusic('mystery'); }
      } catch (e) {}
    }
    return true;
  }
  function advanceCinematic() {
    var c = state.cinematic;
    if (!c) { state.mode = 'field'; return; }
    c.step++;
    c.beatT = Date.now();
    if (c.step < c.beats.length) return;
    var kind = c.kind;
    state.cinematic = null;
    state.mode = 'field';
    if (kind === 'gateSeal') {
      // The seal is done. Step onto the pilgrim road and walk it.
      state.roadWalkPending = true;
      loadMap('road', { x: 9, y: 1, dir: 'down' });
    } else if (kind === 'saltquayArrival') {
      // Arrival played in morning light. The day and night clock resumes now.
      state.periodAuto = true;
      updatePeriod();
      state.mode = 'field';
    }
  }
  function drawCinematic(ctx) {
    var c = state.cinematic;
    if (!c) return;
    var beat = c.beats[Math.min(c.step, c.beats.length - 1)];
    ctx.save();
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    var img = mapImages[beat.map];
    if (img) {
      if (c.kind === 'saltquayArrival') {
        /* V22 ARRIVAL DRIFT AND SHIMMER: the V15 pan swept once
         * over 4.5 seconds and then sat static for the rest of
         * the beat, so a player reading the caption saw a still
         * frame. The drift now oscillates on sines and never
         * settles (x -24 to 0, y -13 to -5, slow periods), and
         * four pale shimmer streaks sweep the harbor water above
         * the caption box, phased so they never pulse in step.
         * The image still always covers the full view: 280 px
         * wide at x -24 to 0 spans 0-256, 210 px tall at y -13
         * to -5 spans 0-192. The gate seal keeps its old static
         * draw and stone bars. */
        var ct = Date.now() - (c.beatT || Date.now());
        var driftX = -12 + 12 * Math.sin(ct / 1400);
        var driftY = -9 + 4 * Math.sin(ct / 2100 + 1.2);
        /* V33 push-in on beat 2 (the harbor spread): the source
         * window grows 8 percent over 800 ms, a slow push toward
         * the water, then holds. */
        var pushRaw = (c.step === 1) ? Math.min(1, ct / 800) : 0;
        var pushP = pushRaw * pushRaw * (3 - 2 * pushRaw);
        var breathe = 1 + 0.01 * Math.sin(ct / 3000);
        var pushW = (VIEW_W + 24) * (1 + 0.08 * pushP) * breathe;
        var pushH = (VIEW_H + 18) * (1 + 0.08 * pushP) * breathe;
        ctx.drawImage(img, driftX - (pushW - (VIEW_W + 24)) / 2, driftY - (pushH - (VIEW_H + 18)) / 2, pushW, pushH);
        /* V33 dawn ramp: a warm gold wash fades from 0.25 to 0.05
         * over the first beat, so "at dawn" is visible, not asserted. */
        var dawnP = Math.max(0, 1 - ct / 8000);
        var dawnA = (c.step === 0) ? 0.05 + 0.20 * dawnP * dawnP : 0.05;
        ctx.fillStyle = 'rgba(255,190,90,' + dawnA.toFixed(3) + ')';
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        /* V33 gulls: three procedural white chevrons on sine paths
         * across the sky band. */
        for (var gi = 0; gi < 3; gi++) {
          var ggx = ((ct * 0.02 + gi * 90) % 300) - 20;
          var ggy = 26 + gi * 14 + Math.sin(ct / 900 + gi * 2.1) * 3;
          var flap = Math.sin(ct / 180 + gi * 2.1) * 3;
          ctx.strokeStyle = 'rgba(255,255,255,0.85)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(ggx, ggy); ctx.lineTo(ggx + 4, ggy - 3 - flap);
          ctx.moveTo(ggx + 4, ggy); ctx.lineTo(ggx + 8, ggy - 3 - flap);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.fillRect(ggx + 3, ggy - 1, 2, 2);
        }
        /* V33 trainer walk-in: on beat 1 the trainer (creation
         * sheet, via SHEETS.player) walks from the bottom edge to
         * the gate center over the beat, using walkCycleFrame and
         * STEP_MS; on beats 2 and 3 the trainer stands there,
         * facing the harbor. */
        if (c.step === 0) {
          var walkP = Math.min(1, ct / 4000);
          var walkY = 176 - walkP * 80;
          var cinStep = Math.floor(ct / STEP_MS);
          var cinFrame = walkCycleFrame(ct % STEP_MS, cinStep % 2);
          // V35 FIX C item 4: same 0.625 world scale as the field player.
          // V94 D10: same dark rim + strong shadow as the field player.
          drawSprite(ctx, 'player', 'up', cinFrame, 120, walkY, walkBobForFrame(cinFrame), 0.625, 0, '#1a1a2e', true);
          if (cinStep > 0) {
            var cinDustA = 0.25 * (1 - ((ct % STEP_MS) / STEP_MS));
            ctx.save();
            ctx.fillStyle = 'rgba(220,210,190,' + cinDustA.toFixed(3) + ')';
            ctx.beginPath();
            ctx.arc(128, walkY + 16, 2, 0, Math.PI * 2); ctx.fill();
            ctx.arc(132, walkY + 17, 2, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
          }
        } else {
          drawSprite(ctx, 'player', 'up', 0, 120, 96, 0, 0.625, 0, '#1a1a2e', true);
        }
        /* V33 arc Bondkin tease on beat 3: a small distant figure
         * at the harbor edge with a drift, plus a gold glint where
         * the guild hall sits. No portrait; the meeting is the reveal. */
        if (c.step === 2) {
          var bl = String(((typeof FED13 !== 'undefined' && FED13.state && FED13.state.trainer) || {}).bloodline || 'Elf').toLowerCase();
          var bondImg = ov3Image('g_' + bl + '.png');
          if (ov3Ready(bondImg)) {
            var bondBob = Math.sin(ct / 900) * 2;
            ctx.drawImage(bondImg, 0, 0, 32, 32, 180 + Math.sin(ct / 1400) * 1, 108 + bondBob, 20, 20);
          }
          var glintA = 0.25 + 0.25 * Math.sin(ct / 600);
          ctx.save();
          ctx.strokeStyle = 'rgba(232,200,56,' + glintA.toFixed(3) + ')';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(197, 112); ctx.lineTo(197, 122); ctx.moveTo(192, 117); ctx.lineTo(202, 117);
          ctx.stroke();
          ctx.fillStyle = 'rgba(232,200,56,' + (glintA * 0.5).toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(197, 117, 5 + 2 * Math.sin(ct / 600), 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        ctx.save();
        ctx.fillStyle = '#cfe6ff';
        for (var si = 0; si < 4; si++) {
          var shProg = ((ct / 16 + si * 83) % 170) / 170;
          var shx = 120 + shProg * 170;
          var shy = 28 + si * 26 + Math.sin(ct / 900 + si * 1.3) * 2;
          ctx.globalAlpha = (0.15 * Math.sin(Math.PI * shProg)).toFixed(3);
          ctx.fillRect(shx, shy, 34, 2);
        }
        ctx.restore();
      } else {
        ctx.drawImage(img, 0, 0, VIEW_W, VIEW_H);
      }
    } else {
      ctx.fillStyle = '#1e3a5f';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = '#ffffff';
      ctx.font = '11px monospace';
      ctx.fillText(c.title, 10, 20);
    }
    // Gate seal: two stone bars close over the gate as the beats pass.
    if (c.kind === 'gateSeal' && c.step >= 1) {
      var sealCt = Date.now() - (c.beatT || Date.now());
      var close = Math.min(1, (c.step + Math.min(1, sealCt / 600)) / (c.beats.length - 1));
      var barW = Math.round(28 * close);
      ctx.fillStyle = '#5d5d6e';
      ctx.fillRect(0, 0, barW, VIEW_H);
      ctx.fillRect(VIEW_W - barW, 0, barW, VIEW_H);
      ctx.fillStyle = '#3a3a4a';
      ctx.fillRect(barW - 4, 0, 4, VIEW_H);
      ctx.fillRect(VIEW_W - barW, 0, 4, VIEW_H);
    }
    /* GATE-SEAL SHIELD: the procedural hexagon shield draws on every
     * gate seal beat, over the map and the closing stone bars, under
     * the title and the caption box. It forms over the first 900 ms
     * of a beat, then loops on the same 1400 ms clock the staging
     * FX uses, through FED13.story.fx.draw, never from an image
     * file. The shield sits at the view center, clear of the bars
     * at the sides and the caption box at the bottom. */
    if (c.kind === 'gateSeal') {
      var shieldCt = Date.now() - (c.beatT || Date.now());
      var shieldT = ((shieldCt % 1400) / 1400);
      var shieldBuild = Math.min(1, shieldCt / 900);
      var shieldEase = shieldBuild * shieldBuild * (3 - 2 * shieldBuild);
      var shieldSize = 84 * (0.55 + 0.45 * shieldEase);
      var shieldApi = null;
      try { shieldApi = (typeof FED13 !== 'undefined' && FED13.story && FED13.story.fx) || null; } catch (e) { shieldApi = null; }
      if (shieldApi && typeof shieldApi.draw === 'function') {
        try { shieldApi.draw(ctx, 'shield', VIEW_W / 2, 84, shieldSize, shieldT); } catch (e) {}
      }
    }
    /* V33 title card on the arrival: 900 ms over the map, then it
     * fades and the beat captions play. A card never consumes a beat. */
    if (beat.card) {
      var cardCt = Date.now() - (c.beatT || Date.now());
      var cardHold = beat.card.holdMs || 900;
      if (cardCt < cardHold) {
        var cardA = Math.min(1, cardCt / 300) * Math.min(1, (cardHold - cardCt) / 300);
        ctx.fillStyle = 'rgba(5,5,15,' + (0.55 * cardA).toFixed(3) + ')';
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        ctx.save();
        ctx.globalAlpha = cardA;
        ctx.textAlign = 'center';
        var cardSlide = Math.round(3 * (1 - Math.min(1, cardCt / 300)));
        ctx.fillStyle = '#e8c838';
        ctx.font = 'bold 16px monospace';
        ctx.fillText(beat.card.title, VIEW_W / 2, 84 + cardSlide);
        if (beat.card.sub) {
          ctx.fillStyle = '#fff';
          ctx.font = '10px monospace';
          ctx.fillText(beat.card.sub, VIEW_W / 2, 104 + cardSlide);
        }
        ctx.textAlign = 'left';
        ctx.restore();
      }
    }
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '10px monospace';
    ctx.fillText(c.title, 6, 12);
    drawTextBox(ctx, [beat.caption], 0, beat.caption.length);
    ctx.restore();
  }

  // ADV-ROAD pilgrim road walk. The trainer sprite walks the road
  // center path south on its own, tile by tile, 3 frame walk, DS
  // style. It pauses at each waypoint for one caption line, then
  // walks on. Manual movement is locked until the walk finishes.
  function startRoadWalk() {
    dismountRide(); // V112 RIDING: the auto-walk is on foot, first line
    if (state.mapId !== 'road') return false;
    clearHeld(); // V27: leaving field for the road walk drops held directions
    state.player.x = ROAD_DOWN.roadWalk.pathX;
    state.player.y = ROAD_DOWN.roadWalk.fromY;
    state.player.px = state.player.x * TILE;
    state.player.py = state.player.y * TILE;
    state.player.fromX = state.player.x;
    state.player.fromY = state.player.y;
    state.player.toX = state.player.x;
    state.player.toY = state.player.y;
    state.player.dir = 'down';
    state.player.moving = false;
    state.roadWalk = { waypointIndex: 0, moveT: 0, paused: false };
    state.roadWalkPending = false;
    state.mode = 'roadwalk';
    return true;
  }
  function updateRoadWalk(dt) {
    var w = state.roadWalk;
    if (!w) { state.mode = 'field'; return; }
    var p = state.player;
    if (p.moving) {
      p.moveT += dt;
      var t = Math.min(1, p.moveT / STEP_MS);
      var te = t; // V91 W2: linear step, no ease
      p.px = (p.fromX + (p.toX - p.fromX) * te) * TILE;
      p.py = (p.fromY + (p.toY - p.fromY) * te) * TILE;
      // V9-WALK: the auto walk uses the same leg cycle as a manual
      // walk, so the sprite walks instead of gliding on the idle pose.
      p.frame = walkCycleFrame(p.moveT, p.stepPhase % 2);
      if (t >= 1) {
        p.moving = false;
        p.stepPhase = (p.stepPhase || 0) + 1;
        p.px = p.toX * TILE;
        p.py = p.toY * TILE;
        spawnStepDust(p.toX, p.toY, (p.stepPhase % 2) === 1);
        /* V41 AUDIO: the road walk steps too, same throttle. */
        owFootstep();
        /* V33 Cragfall glimpse: stamping when the trainer reaches
         * waypoint y 9 drives the camera pan in camera(). */
        if (p.y === 9 && !w.glimpseAt) { w.glimpseAt = Date.now(); }
        var wp = ROAD_DOWN.roadWalk.waypoints[w.waypointIndex];
        if (wp && p.y === wp.y && p.x === wp.x) {
          w.waypointIndex++;
          w.paused = true;
          p.frame = 0;
          openDialogue([wp.line]);
          state.dialogue.afterClose = function () {
            if (state.roadWalk) state.roadWalk.paused = false;
            state.mode = 'roadwalk';
          };
          return;
        }
        if (p.y >= ROAD_DOWN.roadWalk.toY) {
          p.frame = 0;
          finishRoadWalk();
          return;
        }
      }
      return;
    }
    if (w.paused) return;
    w.moveT += dt;
    if (w.moveT < STEP_MS) return;
    w.moveT = 0;
    tryStep('down');
  }
  // V9-ROADWALK: A skips the auto walk. The player is put at the
  // walk's own end tile, then finishRoadWalk runs, so a skip lands
  // in exactly the end state a full walk reaches: road (9,13),
  // field mode, roadWalkDone true, then the normal story handoff.
  // Any open waypoint dialogue is closed without its afterClose,
  // so nothing later flips the mode back to roadwalk.
  function skipRoadWalk() {
    if (!state.roadWalk) return false;
    state.dialogue = null;
    var p = state.player;
    p.x = ROAD_DOWN.roadWalk.pathX;
    p.y = ROAD_DOWN.roadWalk.toY;
    p.fromX = p.x; p.fromY = p.y; p.toX = p.x; p.toY = p.y;
    p.px = p.x * TILE; p.py = p.y * TILE;
    p.moving = false; p.moveT = 0; p.frame = 0; p.dir = 'down';
    finishRoadWalk();
    return true;
  }
  function finishRoadWalk() {
    state.roadWalk = null;
    state.roadWalkDone = true;
    FED13.state.flags.roadWalkDone = true;
    state.mode = 'field';
    var roadHandedOff = storyTrigger('roadWalk', {});
    if (roadHandedOff !== 'engine') {
      openDialogue(['Cragfall lies ahead, then Saltquay harbor. The road walk is done. The training on this road is what prepares you for Main Mission 1.']);
    }
  }

  // X menu.
  function openMenu() {
    if (state.mode !== 'field') return;
    clearHeld(); // V27: leaving field for the menu drops held directions
    state.mode = 'menu';
    state.menuIndex = 0;
    state.submenu = null;
  }
  function closeMenu() {
    /* V41 AUDIO: backing out of the menu cancels. */
    owSfx('cancel');
    state.mode = 'field';
    state.submenu = null;
  }
  // Grimoire screen: list on the left, detail on open. A opens, B goes
  // back to the list, X or B again closes to the field.
  /* V84 E-31: the Cutscenes entry opens a sub-list of seen clips,
   * not a lines page. grimoireCut is the clip cursor (-1 means the
   * sub-list is not open); grimoireClipDetail is the open clip
   * summary index (-1 means no summary open). Levels: main list
   * (detail -1), clip list (detail cutscenes, cut >= 0, clip -1),
   * clip summary (detail cutscenes, cut >= 0, clip >= 0). */
  function grimoireCutsceneEntry(entries) {
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].id === 'cutscenes') { return { index: i, entry: entries[i] }; }
    }
    return { index: -1, entry: null };
  }
  function grimoireMove(d) {
    var entries = buildGrimoireEntries();
    /* In a clip summary the cursor is locked, as in any detail. In
     * the clip list Up/Down moves the clip cursor, not the main one. */
    if (state.grimoireClipDetail >= 0) return;
    if (state.grimoireCut >= 0) {
      var cut = grimoireCutsceneEntry(entries);
      var clips = (cut.entry && cut.entry.clips) || [];
      if (!clips.length) return;
      owSfx('menu-move');
      state.grimoireCut = (state.grimoireCut + d + clips.length) % clips.length;
      return;
    }
    if (state.grimoireDetail >= 0) return;
    /* V41 AUDIO: moving the Grimoire cursor. */
    owSfx('menu-move');
    state.grimoireIndex = (state.grimoireIndex + d + entries.length) % entries.length;
  }
  function grimoireConfirm() {
    var entries = buildGrimoireEntries();
    /* Clip summary open: A turns the page; A on the last page
     * replays the clip through the engine story screen. The return
     * lands back here, in the same summary. */
    if (state.grimoireClipDetail >= 0) {
      var cut2 = grimoireCutsceneEntry(entries);
      var clips2 = (cut2.entry && cut2.entry.clips) || [];
      var clip = clips2[state.grimoireClipDetail];
      if (!clip) { state.grimoireClipDetail = -1; state.grimoirePage = 0; return; }
      var cpages = grimoireDetailPages({ lines: clip.summary }, VIEW_W - 28);
      if ((state.grimoirePage || 0) < cpages.length - 1) {
        state.grimoirePage = (state.grimoirePage || 0) + 1;
        return;
      }
      replayCutscene(clip);
      return;
    }
    /* Clip list open: A opens the selected clip summary. */
    if (state.grimoireCut >= 0) {
      state.grimoireClipDetail = state.grimoireCut;
      state.grimoirePage = 0;
      return;
    }
    // TEXTBOX-FIT v10: A on a multi-page detail turns the page; A on
    // the last page goes back to the list, as before.
    if (state.grimoireDetail >= 0) {
      var pages = grimoireDetailPages(entries[state.grimoireDetail]);
      if ((state.grimoirePage || 0) < pages.length - 1) {
        state.grimoirePage = (state.grimoirePage || 0) + 1;
        return;
      }
      state.grimoireDetail = -1;
      state.grimoirePage = 0;
      return;
    }
    /* Main list: A on the Cutscenes entry opens the clip list when
     * clips are seen, else the plain intro lines. */
    state.grimoireDetail = state.grimoireIndex;
    state.grimoirePage = 0;
    var cut3 = grimoireCutsceneEntry(entries);
    if (cut3.index === state.grimoireDetail && cut3.entry && (cut3.entry.clips || []).length) {
      state.grimoireCut = 0;
    } else {
      state.grimoireCut = -1;
    }
    state.grimoireClipDetail = -1;
  }
  /* V116 REALM MAP: back from the Realm Map returns to the pause
   * menu with the Map entry still selected, so B or X is a round
   * trip, never a drop to the field. V118: the walker day and
   * roamer spots persist, so save on the way out. */
  function realmMapBack() {
    /* V233 FFTA MAP FIRST: B depends on how the map was opened.
     * New game: stay on the chart, Gatehollow entry is the way in,
     * so B can never drop a brand-new player into Pokemon walking
     * before the Final Fantasy map. Continue: B returns to the
     * exact saved field underneath, no loadMap, no save, so the
     * saved tile, interior, road, and direction all survive.
     * Pause menu: the V116 round trip, unchanged. */
    if (state.realmEntry === 'new') {
      state.realmInfo = 'Press A to enter Gatehollow.';
      state.realmNotice = 'Gatehollow waits below. Press A to enter.';
      return;
    }
    if (state.realmEntry === 'continue') {
      state.realmEntry = null;
      state.realmAnim = null;
      state.realmPath = [];
      state.realmEngage = null;
      state.realmDest = null;
      clearHeld();
      state.mode = 'field';
      return;
    }
    saveGame();
    state.mode = 'menu';
    state.menuIndex = MENU_ITEMS.indexOf('Map');
  }
  function grimoireBack() {
    /* Clip summary goes back to the clip list; the clip list goes
     * back to the main list; a plain detail goes back to the list. */
    if (state.grimoireClipDetail >= 0) {
      state.grimoireClipDetail = -1;
      state.grimoirePage = 0;
      return;
    }
    if (state.grimoireCut >= 0) {
      state.grimoireCut = -1;
      state.grimoireDetail = -1;
      state.grimoirePage = 0;
      return;
    }
    if (state.grimoireDetail >= 0) {
      state.grimoireDetail = -1;
      state.grimoirePage = 0;
      return;
    }
    state.mode = 'field';
  }
  /* V107 B-ADVANCE: true while a Grimoire TEXT page is showing: a
   * plain entry detail, or a clip summary. The clip LIST is not
   * text, it is a list: the Cutscenes entry is open as a detail
   * while the list shows, so detail alone cannot tell them apart
   * and the cut flag decides. A does nothing on text (B turns the
   * page); A opens entries and clip summaries from the lists. */
  function grimoireTextOpen() {
    if (state.grimoireClipDetail >= 0) return true;
    if (state.grimoireDetail >= 0 && state.grimoireCut < 0) return true;
    return false;
  }

  // EQUIPMENT BROWSER (2026-12-07, view-only): the 123 hard-coded
  // equipment sprites from code/equipment.js (window.FED13EQUIPMENT).
  // No equipment system exists yet: no stats, AP, prices or equip
  // slots in canon (the equipment doc is a DRAFT, the system is
  // unbuilt), so this is a browser, not equip/unequip. Entered from
  // the pause menu; B/X at the list returns to the menu.
  function equipManifest() {
    return (typeof window !== 'undefined' && window.FED13EQUIPMENT) ? window.FED13EQUIPMENT : null;
  }
  function equipList() {
    var m = equipManifest();
    if (!m) return [];
    return m.byCategory(m.categories[state.equipCat] || m.categories[0]);
  }
  function equipPreload() {
    var m = equipManifest();
    if (!m) return;
    m.items.forEach(function (it) { ov3Image('equipment/' + it.slug + '.png'); });
  }
  function equipMove(d) {
    var list = equipList();
    if (state.equipDetail >= 0 || !list.length) return;
    owSfx('menu-move');
    state.equipIndex = (state.equipIndex + d + list.length) % list.length;
  }
  function equipCatMove(d) {
    var m = equipManifest();
    if (!m || state.equipDetail >= 0) return;
    owSfx('menu-move');
    state.equipCat = (state.equipCat + d + m.categories.length) % m.categories.length;
    state.equipIndex = 0;
  }
  function equipConfirm() {
    var list = equipList();
    if (!list.length) return;
    if (state.equipDetail >= 0) { state.equipDetail = -1; return; }
    state.equipDetail = state.equipIndex;
  }
  function equipBack() {
    if (state.equipDetail >= 0) { state.equipDetail = -1; return; }
    state.mode = 'menu';
    state.menuIndex = MENU_ITEMS.indexOf('Equipment');
  }
  /* V84 E-31: replay a seen clip. The engine story screen plays
   * the replay scene, whose only line is the caption; when it ends,
   * the runner returns to the overworld with mode still
   * 'grimoire', so the player lands back in the same summary. */
  function replayCutscene(clip) {
    if (!clip || !clip.replay) { return; }
    try {
      if (typeof FED13 !== 'undefined' && typeof FED13.setScreen === 'function') {
        FED13.setScreen('storyScene', { sceneId: clip.replay });
      }
    } catch (e) {}
  }

  function menuSelect() {
    /* V41 AUDIO: picking a menu item confirms it. */
    owSfx('confirm');
    var item = visibleMenuItems()[state.menuIndex];
    var lines = [];
    if (item === 'Equipment') {
      clearHeld(); // V27: leaving the menu for the browser drops held directions
      var eqm = equipManifest();
      if (!eqm) {
        state.submenu = { title: 'Equipment', lines: ['Equipment data is not loaded.', 'The equipment manifest (code/equipment.js) did not load.'] };
        state.mode = 'submenu';
        return;
      }
      state.mode = 'equipment';
      state.equipCat = 0;
      state.equipIndex = 0;
      state.equipDetail = -1;
      equipPreload();
      return;
    } else if (item === 'Grimoire') {
      clearHeld(); // V27: leaving field for the Grimoire drops held directions
      state.mode = 'grimoire';
      state.grimoireIndex = 0;
      state.grimoireDetail = -1;
      state.grimoirePage = 0;
      state.grimoireCut = -1; // V84 E-31: fresh entry, no sub-list open
      state.grimoireClipDetail = -1;
      storyTrigger('grimoireOpened', { map: state.mapId });
      return;
    } else if (item === 'Map') {
      /* V116 REALM MAP: the pause menu Map entry opens the Realm
       * Map screen. B or X from there returns to the pause menu
       * with the Map entry still selected. V118: realmMapOpen
       * seats the walker and the roamers before the first draw. */
      clearHeld();
      realmMapOpen();
      return;
    } else if (item === 'Jobs') {
      /* V216: Jobs opens the engine jobs screen for the party
       * Bondkin, same pattern as Party. B returns to the field. */
      clearHeld();
      if (typeof FED13.setScreen === 'function') {
        FED13.setScreen('jobs', { returnTo: 'overworld' });
        return;
      }
      lines = ['Jobs. The jobs screen is not loaded yet.'];
    } else if (item === 'Party') {
      /* LIVE PARTY fix: route to the engine party screen, the same
       * pattern the engine menu uses for its Monster Bank item.
       * Back from the party screen returns to the overworld, and the
       * engine clears the stale menu mode to field on the way back.
       * The dialogue roster below is only a fallback if the engine
       * screen is not loaded. */
      if (typeof FED13.setScreen === 'function') {
        FED13.setScreen('party', { returnTo: 'overworld' });
        return;
      }
      var party = (FED13.state && FED13.state.party) || [];
      lines = ['Party. Bondkin and Wildlife at your side.'];
      if (!party.length) { lines.push('No partners yet.'); }
      party.forEach(function (p) {
        lines.push((p.kind || 'Wildlife') + ': ' + p.name + '  Lv ' + (p.level || 1) + '  HP ' + (p.hp == null ? 1 : p.hp) + '/' + (p.maxHp || 1) + '.');
      });
      lines.push('Bondkin ask to join. You never hunt them.');
      lines.push('Hatched Wildlife: ' + starterWildlifeName() + ', your first partner.');
    } else if (item === 'World Tick') {
      /* V51 TICK: open the engine World Tick screen, same pattern as
       * Party above. Back from it returns to the overworld field. */
      if (typeof FED13.setScreen === 'function') {
        FED13.setScreen('worldTick', { returnTo: 'overworld' });
        return;
      }
      lines = ['World Tick.', 'The tick screen is not loaded yet.'];
    } else if (item === 'Bag') {
      /* V75C BAG USE: route to the engine bag screen, the same
       * pattern as Party above. The old submenu below only listed
       * counts and could never use an item. Back from the bag
       * screen returns to the overworld, and the engine clears
       * the stale menu mode to field on the way back. The submenu
       * lines below stay only as a fallback if the engine screen
       * is not loaded. */
      if (typeof FED13.setScreen === 'function') {
        FED13.setScreen('bag', { returnTo: 'overworld' });
        return;
      }
      var bag = (FED13.state && FED13.state.bag) || {};
      var wallet = (FED13.state && FED13.state.wallet) || {};
      lines = ['Bag.'];
      if (typeof bag.snareOrbs === 'number' || typeof bag.potions === 'number') {
        lines.push('Snare Orbs: ' + (bag.snareOrbs || 0) + ' / 1,098. Potions: ' + (bag.potions || 0) + ' / 1,098. Lurefruit: ' + (bag.lurefruit || 0) + ' / 1,098.');
      } else {
        var oldBag = (FED13.state.player && FED13.state.player.bag) || ['Snare Orb x3', 'Potion x2', 'Lantern'];
        oldBag.forEach(function (b) { lines.push('- ' + b); });
      }
      lines.push('Cr: ' + (wallet.cr || 0) + ' / ' + (wallet.cap || 1000000) + '.');
      lines.push('Snare Orbs catch wild creatures after battle.');
    } else if (item === 'Save') {
      saveGame();
      lines = [
        'Saving. Do not turn off the power.',
        'Saved in ' + MAPS[state.mapId].name + ' at ' + PERIODS[state.period].label + '.',
        'Your journey is safe.'
      ];
    } else if (item === 'Settings') {
      /* V11 SETTINGS (W5 hook, W7 wiring): the pause menu Settings
       * item used to show a dead-end info box telling the player to
       * change settings from a Settings screen that did not exist
       * here. Open the real engine settings screen instead, same
       * pattern as Party and Monster Bank above. B returns to the
       * overworld field. The info lines below stay only as the
       * fallback if the engine screen is not loaded. */
      if (typeof FED13.openSettings === 'function') {
        FED13.openSettings('overworld');
        return;
      }
      if (typeof FED13.setScreen === 'function') {
        FED13.setScreen('settings', { returnTo: 'overworld' });
        return;
      }
      var opts = (typeof FED13 !== 'undefined' && FED13.options) || {};
      lines = [
        'Settings.',
        'Text speed: ' + (opts.textSpeed || 'normal') + '. Sound: ' + (opts.sound === false ? 'OFF' : 'ON') + '.',
        'Day and night: ' + (state.periodAuto ? 'auto' : 'manual') + '.',
        'Change text speed and sound from the pause menu Settings screen.',
        'Press X to close. Arrow keys or WASD move. A talks. X opens this menu.'
      ];
    } else if (item === 'Monster Bank') {
      /* MENU-BANK fix: the bank screen existed but had no menu entry.
       * Same unlock rule as the engine pause menu: the
       * monsterBankUnlocked flag, set by the monster_bank_stop story
       * scene. Locked line is A9 verbatim. Unlocked opens the engine
       * bank screen through FED13.setScreen, the same screen the
       * engine menu opens, returning to the overworld. */
      var unlocked = !!(FED13.state && FED13.state.flags && FED13.state.flags.monsterBankUnlocked);
      if (!unlocked) {
        openDialogue(['The Monster Bank unlocks on the road to Saltquay. Broker Voss waits at the Saltquay branch.']);
        state.dialogue.afterClose = function () {
          state.mode = 'menu';
          state.menuIndex = MENU_ITEMS.indexOf('Monster Bank');
        };
        return;
      }
      if (typeof FED13.setScreen === 'function') {
        FED13.setScreen('monsterBank', { returnTo: 'overworld' });
        return;
      }
      /* Engine screen not loaded: show the roster through the bank
       * API, the same FED13.monsterBank path used for addCaught. */
      var bankLines = ['Monster Bank.'];
      try {
        if (FED13.monsterBank && typeof FED13.monsterBank.ensure === 'function') {
          var bank = FED13.monsterBank.ensure();
          bankLines.push('Roster ' + bank.roster.length + ' / 500. Deploy ' + bank.deployedIds.length + ' / 6.');
          bankLines.push('The bank screen is not loaded yet. Visit a branch in town to open it.');
        } else {
          bankLines.push('The bank screen is not loaded yet.');
        }
      } catch (e) {
        bankLines.push('The bank screen is not loaded yet.');
      }
      state.submenu = { title: item, lines: bankLines };
      state.mode = 'submenu';
      state.dialogue = { lines: bankLines, index: 0, shown: 0 };
      return;
    } else if (item === 'Ride' || item === 'Dismount') {
      /* V112 RIDING: X-menu mount toggle. Dismounting drops back
       * to the field on foot. Before the First Ride mission is
       * accepted the Guildmaster line answers and the menu stays
       * open, so the offer is found at the guild door, not here.
       * A refusal shows one line and the menu stays open. A
       * mount closes the menu to the field, riding. */
      if (state.riding) {
        dismountRide();
        state.mode = 'field';
        state.submenu = null;
        return;
      }
      if (!(FED13.state && FED13.state.flags && FED13.state.flags.firstRideAccepted)) {
        openDialogue(['The Guildmaster at Saltquay can teach you to ride.']);
        state.dialogue.afterClose = function () {
          state.mode = 'menu';
          state.menuIndex = visibleMenuItems().indexOf('Ride');
        };
        return;
      }
      var refusal = rideRefusal();
      if (refusal) {
        openDialogue([refusal]);
        state.dialogue.afterClose = function () {
          state.mode = 'menu';
          state.menuIndex = visibleMenuItems().indexOf('Ride');
        };
        return;
      }
      state.riding = true;
      if (state.follower) { state.follower.placed = false; }
      state.mode = 'field';
      state.submenu = null;
      return;
    }
    state.submenu = { title: item, lines: lines };
    state.mode = 'submenu';
    state.dialogue = { lines: lines, index: 0, shown: 0 };
  }

  function saveGame() {
    var data = {
      mapId: state.mapId,
      x: state.player.x, y: state.player.y, dir: state.player.dir,
      period: state.period, periodAuto: state.periodAuto, gateSealed: state.gateSealed,
      visitedSaltquay: state.visitedSaltquay,
      visitedMaps: state.visitedMaps || {},
      realmDay: state.realmDay || 1,
      realmNode: state.realmNode || null,
      realmRoamers: state.realmRoamers || [],
      realmGrace: state.realmGrace || null,
      roadWalkDone: state.roadWalkDone,
      saltquayArrived: state.saltquayArrived,
      boardSighted: state.boardSighted,
      savedAt: new Date().toISOString()
    };
    try { localStorage.setItem('FED13_OVERWORLD_SAVE', JSON.stringify(data)); } catch (e) { /* storage unavailable */ }
    try {
      if (FED13.save && typeof FED13.save.write === 'function') FED13.save.write(data);
      else if (typeof FED13.saveGame === 'function') FED13.saveGame(data);
    } catch (e) { /* engine save not ready */ }
    FED13.state.flags.overworldSaved = true;
  }

  function loadSave() {
    try {
      var raw = localStorage.getItem('FED13_OVERWORLD_SAVE');
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) { return null; }
  }

  // Map loading.
  /* V41 AUDIO: one guarded call into the engine audio API, so
   * a missing module or a blocked play() can never throw into
   * overworld code. */
  function owSfx(name) {
    try {
      var a = (typeof FED13 !== 'undefined' && FED13.audio) || null;
      if (a && typeof a.playSfx === 'function') { a.playSfx(name); }
    } catch (e) {}
  }
  function owMusic() {
    try {
      var a = (typeof FED13 !== 'undefined' && FED13.audio) || null;
      if (a && typeof a.playMusicForOverworld === 'function') { a.playMusicForOverworld(); }
    } catch (e) {}
  }
  /* V42 MAPS: the music zone is the map, the period, and, on Saltquay,
   * the quay rows (y 10 and below, where musicForOverworld picks
   * harbor-sailing) versus the town rows above them. loadMap records
   * the zone; updatePlayer re-picks only when the zone changes. */
  function musicZone() {
    var quay = (state.mapId === 'saltquay' && state.player.y >= 10) ? 'quay' : 'land';
    return state.mapId + '|' + state.period + '|' + quay;
  }
  /* V41 AUDIO: footsteps go through the throttled playFootstep,
   * so a held key never stacks steps on top of each other. */
  function owFootstep() {
    try {
      var a = (typeof FED13 !== 'undefined' && FED13.audio) || null;
      if (a && typeof a.playFootstep === 'function') { a.playFootstep(); }
    } catch (e) {}
  }

  // V94 W5: fade-in progress, 0 at the map swap, 1 when the new map
  // is fully visible. The render uses the same FADE_IN_MS, so the
  // gate and the picture can never disagree.
  function mapFadeInP() {
    if (!state._mapFadeIn) return 1;
    return Math.min(1, (Date.now() - state._mapFadeIn) / FADE_IN_MS);
  }

  // V94 W6: fire the Saltquay arrival chain. The chain content is
  // unchanged; only the trigger moved (plaza tile, guild door, or a
  // road-gauntlet resume on entry). The pending flag clears first,
  // so a chain that ends back in Saltquay cannot refire itself.
  function fireSaltquayArrival() {
    state.saltquayArrivalPending = false;
    var arrivalHandedOff = storyTrigger('saltquayArrival', { level: 5 });
    if (arrivalHandedOff !== 'engine') {
      storyTrigger('arcOpening', { bloodline: starterBloodline() });
      startCinematic('saltquayArrival');
    }
  }

  // V94 W6: the arrival trigger tile is the plaza center (10,7), on
  // the main walk south from the harbor gate. Stepping on it with
  // the arrival pending fires the chain, unchanged.
  var SALTQUAY_ARRIVAL_TILE = { x: 10, y: 7 };
  function checkSaltquayArrivalTile() {
    if (!state.saltquayArrivalPending || state.mapId !== 'saltquay') return false;
    var p = state.player;
    if (p.x === SALTQUAY_ARRIVAL_TILE.x && p.y === SALTQUAY_ARRIVAL_TILE.y) {
      fireSaltquayArrival();
      return true;
    }
    return false;
  }

  function loadMap(mapId, spawn) {
    var map = MAPS[mapId];
    if (!map) return false;
    var prevMapId = state.mapId;
    /* V112 RIDING: a teleport that lands inside dismounts. */
    if (INTERIOR_MAPS[mapId]) { dismountRide(); }
    /* V36: leaving an interior clears insideScene. enterInterior sets
     * it, but no exit path ever cleared it, so it read harborHouse /
     * cottage while the player stood outside. insideFrom is untouched:
     * the return tile comes from MAPS[interior].exits, not insideFrom. */
    if (INTERIOR_MAPS[prevMapId]) { state.insideScene = null; }
    state.mapId = mapId;
    /* V116 REALM MAP: the current map counts as visited. Interiors
     * map to their parent town (harbor house and Saltquay cottage
     * to Saltquay, Gatehollow home to Gatehollow); the road is a
     * path node, not a town, so it never earns a dot. */
    if (!state.visitedMaps) { state.visitedMaps = {}; }
    var realmParent = { harbor_house: 'saltquay', saltquay_cottage: 'saltquay', gatehollow_home: 'gatehollow' };
    var realmId = realmParent[mapId] || mapId;
    if (realmId !== 'road') { state.visitedMaps[realmId] = true; }
    /* V185 REALM SYNC: field travel moves the Realm walker when
     * it sat on a stale field town (Gatehollow node, Saltquay
     * field). A non-field Realm position (Barleyford) is kept. */
    if (REALM_NODES[realmId] &&
        (!state.realmNode || !REALM_NODES[state.realmNode] ||
         (REALM_NODES[state.realmNode].map && state.realmNode !== realmId))) {
      state.realmNode = realmId;
    }
    /* V94 M9: the banner updates the moment the map changes, not
     * only when the overworld render loop next runs. A teleport
     * that fires a story chain (Saltquay arrival) stops the loop
     * before it ever draws the new map, so without this the pill
     * kept the old town through the whole chain, the shop, the
     * battle and the trial. */
    setLocationHeader();
    /* V44 TRIAL-LOSS DURABILITY: the trial-loss return flag is no
     * longer consumed in start(), so it must be cleared here, and
     * only when the player actually leaves the home set
     * (Gatehollow, Dreamrest, Cragfall, Gatehollow Home). A reload
     * in Gatehollow keeps the carve-out; walking back to Saltquay
     * (or any other map) clears it and the ordinary V8 rule
     * resumes. */
    if (FED13.state && FED13.state.flags && FED13.state.flags.trialLossReturnedHome) {
      if (!isHomeTown(mapId) && mapId !== 'cragfall' && mapId !== 'gatehollow_home') {
        FED13.state.flags.trialLossReturnedHome = false;
      }
    }
    if (!mapImages[map.file]) loadMapImage(map.file);
    if (OW_MAP_ART[mapId]) ov3Image(OW_MAP_ART[mapId]);
    state.npcs = (NPC_DEFS[mapId] || []).map(makeNpc);
    state.wild = TOWN_SAFE[mapId] ? [] : (WILD_DEFS[mapId] || []).map(makeWild);
    var s = spawn || map.start;
    /* V94 INTERIORS FIX: a spawn outside the map (a stale
     * teleport to the old 20x15 interior spawn (10,12), now
     * past the 16x12 rooms) falls back to the map's own start
     * instead of stranding the player in a wall tile. */
    if (!s || typeof s.x !== 'number' || typeof s.y !== 'number' ||
        s.x < 0 || s.x >= map.rows[0].length ||
        s.y < 0 || s.y >= map.rows.length) { s = map.start; }
    /* V209: old save inside a FED stall/crowd tile loads on lane. */
    if (mapId === 'saltquay' && FED_SOLID[s.x + ',' + s.y]) { s = { x: 9, y: 7, dir: s.dir || 'down' }; }
    state.player.x = s.x; state.player.y = s.y;
    state.player.px = s.x * TILE; state.player.py = s.y * TILE;
    state.player.fromX = s.x; state.player.fromY = s.y;
    state.player.toX = s.x; state.player.toY = s.y;
    state.player.dir = s.dir || 'down';
    state.player.moving = false; state.player.frame = 0;
    /* V107 FOLLOWERS: a map load resets the trail origin to the
     * spawn tile. Without this the follower would chase the stale
     * fromX/fromY of the player's last step on the old map. */
    state.player.fromX = state.player.x; state.player.fromY = state.player.y;
    state.player.toX = state.player.x; state.player.toY = state.player.y;
    /* V107 FOLLOWERS: a map change parks the follower beside the
     * player on the new map (door, exit, teleport). It never walks
     * through the doorway; the trail resumes from beside the
     * player on the next step. */
    followerSnapBeside();
    clearHeld(); // V27: a map load drops held directions (pressDir too)
    state.dialogue = null;
    state.mode = 'field';
    state._camX = null; state._camY = null;
    state._leadX = 0; state._leadY = 0; state._leadT = 0; // V93 W4: no stale look-ahead across a map load
    state._mapFadeIn = Date.now();
    // V74 F-01: stamping when the map lands. onKeyDown stamps held
    // on every keydown including browser auto-repeat, so a player
    // still holding Down through a door gets the held direction
    // re-stamped after clearHeld() and steps once more. The guard in
    // onKeyDown reads this stamp.
    state._landAt = Date.now();
    updatePeriod();
    /* V41 AUDIO: entering a building plays the door sound, and
     * every map load picks the music for the new map and period.
     * This sits before the road walk and arrival returns, so
     * those paths get their music too. */
    if (INTERIOR_MAPS[mapId] || INTERIOR_MAPS[prevMapId]) { owSfx('door'); }
    owMusic();
    state._musicZone = musicZone();
    if (mapId === 'road' && state.roadWalkPending && !state.roadWalkDone) {
      startRoadWalk();
      return true;
    }
    if (mapId === 'saltquay' && !state.visitedSaltquay && !(FED13.state.flags && FED13.state.flags.saltquayArrived)) {
      state.visitedSaltquay = true;
      state.saltquayArrived = true;
      FED13.state.flags.saltquayArrived = true;
      // The prologue ends at Saltquay at dawn, so the arrival plays in morning light.
      startTintTo(ROAD_DOWN.saltquayArrival.period);
      state.periodAuto = false;
      /* V94 W6: a fresh arrival no longer hijacks the player on
       * entry. The chain waits, pending, until the player walks to
       * the plaza trigger tile or faces the guild hall door, so the
       * town is walked first. A road-gauntlet resume still fires at
       * once: the gauntlet was already started, so its chain is a
       * continuation, not a first entry. Chain content unchanged.
       * FIX BATCH B4: fire the arrival only, and let the engine chain
       * carry it onward. The arc opening is already in that chain
       * (monster bank stop leads to the arc meeting router), so a
       * second immediate trigger overwrote the arrival in the shared
       * text box. The bloodline reaches the router lowercased through
       * storyTrigger. Only the legacy path, where no engine handoff
       * happened, still fires the arc opening and cinematic here. */
      var _gf = FED13.state.flags || {};
      if (_gf.roadGauntletStarted && !_gf.roadGauntletWon) {
        fireSaltquayArrival();
      } else {
        state.saltquayArrivalPending = true;
      }
    }
    /* V81 E-07: second-loss resume. The first-entry branch above
     * fires only once, so after a second road-gauntlet loss the
     * player re-entered Saltquay and the gauntlet stranded: the
     * roadResumeSceneId check never ran again. On re-entry (a real
     * map change, not a same-map reload) with an unfinished
     * gauntlet, fire the arrival trigger again. triggerSceneId
     * returns the plain arrival id when the gauntlet was never
     * started or is already won, so this branch cannot re-fire
     * after the gauntlet is won and cannot loop: winning the
     * resumed battle leads to saltquay_arrival, whose hook sets
     * roadGauntletWon, and the next entry reads the plain arrival. */
    if (mapId === 'saltquay' && prevMapId !== 'saltquay' && state.visitedSaltquay &&
        FED13.state.flags && FED13.state.flags.saltquayArrived) {
      var resumeSceneId = null;
      try {
        if (FED13.story && typeof FED13.story.triggerSceneId === 'function') {
          resumeSceneId = FED13.story.triggerSceneId('saltquayArrival');
        }
      } catch (e) { resumeSceneId = null; }
      if (resumeSceneId && resumeSceneId !== 'saltquay_arrival') {
        // V94 W6: the resumed gauntlet chain leads to the arrival
        // itself, so a pending first arrival must not fire after it.
        state.saltquayArrivalPending = false;
        storyTrigger('saltquayArrival', { level: 5 });
      }
    }
    /* V90 F-87-T1: gauntlet signpost flag. After a road-gauntlet
     * loss the player can walk south into Saltquay and stand in
     * the field with the gauntlet unfinished and no battle
     * re-presented. Set the pending flag on Saltquay entry with
     * an unfinished gauntlet; the loop speaks it on the first
     * tick where the field is actually showing (below), so it
     * never lands under a story scene. If a resumed road scene
     * took over, the overworld never ticks here and the flag
     * stays set until the gauntlet is won, when the fire-time
     * check clears it without speaking. Dialogue only, no heal,
     * no balance change. */
    if (mapId === 'saltquay' && FED13.state.flags && FED13.state.flags.roadGauntletStarted && !FED13.state.flags.roadGauntletWon) {
      state.gauntletSignpostPending = true;
    }
    /* V18 ARRIVAL LIGHT: the engine-handoff arrival never reaches
     * the branch above. The story chain plays the road down as
     * scenes, and its markSaltquayArrival hook sets visitedSaltquay
     * and flags.saltquayArrived BEFORE calling loadMap('saltquay'),
     * so the first-entry test is already false and the period stays
     * on the device clock (Night on a late clock, not dawn). Force
     * the same morning pin here, but only on the first Saltquay
     * load of the session while the clock still drives the period:
     * periodAuto false means the morning pin already happened (on
     * foot) or the player chose a period, and the session marker
     * stops a later return from re-forcing dawn. A Continue restore
     * still wins, because start() writes save.period after loadMap.
     * No engine.js hook can do this correctly: setScreen('overworld')
     * cannot tell a fresh arrival return from a Continue restore,
     * and story.js is out of scope for this batch. */
    if (mapId === 'saltquay' && prevMapId !== 'saltquay' && state.periodAuto &&
        !state.saltquayMorningForced && FED13.state.flags && FED13.state.flags.saltquayArrived) {
      startTintTo(ROAD_DOWN.saltquayArrival.period);
      state.periodAuto = false;
      state.saltquayMorningForced = true;
    }
    return true;
  }

  function updatePeriod() {
    if (!state.periodAuto) return;
    var np = periodForHour(new Date().getHours());
    if (!state._tint) { state._tint = { from: np, to: np, start: 0 }; state.period = np; return; }
    if (np === state.period) return;
    state._tint = { from: state.period, to: np, start: Date.now() };
    state.period = np;
  }

  // V43 ANIM (172): map changes used to swap in one frame. A walk
  // through an exit or a house door now fades the old map out over
  // 250 ms, then loadMap swaps the map and fades the new one in over
  // 150 ms (V94 W5, was 400 ms; see render). Input is held until the
  // fade-in passes 50 percent (see updatePlayer), and the door, exit,
  // spawn and waypoint tiles never move.
  function beginMapTransition(to, spawn) {
    if (state.mode === 'transition') return false;
    /* V112 RIDING: an exit into an interior dismounts. */
    if (INTERIOR_MAPS[to]) { dismountRide(); }
    clearHeld();
    state._mapTrans = { start: Date.now(), to: to, spawn: spawn };
    state.mode = 'transition';
    return true;
  }
  function tryExit(dir) {
    var map = MAPS[state.mapId];
    var p = state.player;
    var exit = null;
    var side = null;
    if (p.y <= 1 && tileAt(map, p.x, p.y) === 'E') { exit = map.exits.north; side = 'north'; }
    /* V94 INTERIORS FIX: the south exit row is the map's last
     * interior row (rows.length - 2), not hardcoded 13. The
     * 15-row towns still fire at 13; the 12-row interiors fire
     * at 10, where their E door sits. */
    if (p.y >= map.rows.length - 2 && tileAt(map, p.x, p.y) === 'E') { exit = map.exits.south; side = 'south'; }
    if (!exit) return false;
    // Only a step in the exit direction tries to pass the gate. A
    // step sideways onto an exit tile, or standing on the spawn tile
    // the road loads at (9, 1), is not an attempt to pass, so it
    // must not fire the sealed-gate dialogue. The spawn tile itself
    // never calls tryExit; the blocked-attempt path in updatePlayer
    // covers pressing toward the gate while standing on it.
    var stepDir = dir || p.dir;
    if ((side === 'north' && stepDir !== 'up') || (side === 'south' && stepDir !== 'down')) return false;
    if (exit.sealed && state.gateSealed) {
      var seal = gateSealInfo();
      openDialogue([
        'The ' + seal.gateName + ' is sealed.',
        'It sealed behind you once you left. The 14th world stays locked until after the Hall of Fame.'
      ]);
      // Step the player back off the gate tile.
      p.y = side === 'north' ? p.y + 1 : p.y - 1;
      p.py = p.y * TILE; p.toY = p.y; p.fromY = p.y;
      return true;
    }
    if (isHomeTown(state.mapId) && side === 'south') {
      /* ROUND 2 BUG A, exactly once: the seal chain already ran if
       * the gate is sealed (engine flag set by the story hook, or the
       * local flag set here on the first passage). Walking south again
       * must not replay the chain, it just walks through to the road.
       * The pending deferred seal is cleared too, so it cannot fire
       * a second time after this exit. */
      if (state.gateSealed || (FED13.state.flags && FED13.state.flags.gateSealed)) {
        state.gateSealPending = false;
        beginMapTransition(exit.to, exit);
        return true;
      }
      /* V91 W1: the first south exit is a plain map transition onto
       * the road. The gate still seals the moment the player steps
       * out (flags set here, story content unchanged), but the seal
       * chain is NOT fired from the home town any more: gateSealPending
       * stays set and the loop tick fires it once the player is
       * standing on the road, after the fade-in. The overworld is
       * the road by then, so a lost gauntlet battle ends the chain
       * on the road instead of dumping the player back on the exit
       * tile with the walk marked done. */
      state.gateSealed = true;
      FED13.state.flags.gateSealed = true;
      FED13.state.flags.gateSealSeen = true;
      state.gateSealPending = true;
      beginMapTransition(exit.to, exit);
      return true;
    }
    beginMapTransition(exit.to, exit);
    return true;
  }

  // V11 HOUSES: examining furniture inside a house. One line per
  // tile kind, read with A while facing it. No em dashes.
  // V19: road landmarks, read with A while facing them. The signpost
  // at (11,4) is covered by SIGNS above; the shrine and the standing
  // stone answer here.
  var LANDMARK_EXAMINE = {
    'U': ['A roadside shrine, roofed in red tile, its doorway dark and cool.', 'Pilgrims leave a smooth stone here for a safe road south.'],
    'N': ['A standing stone, older than the road, its face worn smooth by hands.', 'Travelers touch it for luck before the long walk to Cragfall.']
  };

  /* V42 MAPS: per-house examine lines. The shared INTERIOR_EXAMINE
   * table below gave Harbor House and the Net-Mender Cottage identical
   * shelf and window lines. The cottage shelf is net-mending tools,
   * not jars of salt and fishing line. The window line is built by
   * windowExamineLine below, from the live period and the room. */
  var INTERIOR_EXAMINE_MAP = {
    saltquay_cottage: {
      'S': 'A shelf of net needles, twine, and mending hooks, each tool worn smooth by years of use.',
      'T': 'A low mending table, scarred with nettle cuts and ringed with twine.',
      // V70 FIX 2: the cottage rug is teal, not red.
      'R': 'A woven rug, teal and gold, soft underfoot.'
    },
    gatehollow_home: {
      // V70 FIX 2: the Home rug is forest green, not red.
      'R': 'A woven rug, green and gold, soft underfoot.',
      // V99 LOW-1: inland mountain town, no salt wind here.
      '#': 'Timber walls, warm from the fire. This house has stood against the mountain wind for years.'
    }
  };
  function windowExamineLine() {
    var phrase = { morning: 'Morning light', day: 'Daylight', afternoon: 'Afternoon light', evening: 'Evening light', night: 'Moonlight' }[state.period] || 'Morning light';
    var view = (state.mapId === 'gatehollow_home')
      ? 'The mountain road lies beyond the glass.'
      : (state.mapId === 'saltquay_cottage')
        ? 'Nets hang drying beyond the glass, and gulls cry over the harbor.'
        : 'The harbor glints beyond the glass.';
    return phrase + ' comes through the window. ' + view;
  }

  var INTERIOR_EXAMINE = {
    '#': 'Timber walls, warm from the fire. This house has stood against the salt wind for years.',
    'W': 'Evening light comes through the window. The harbor glints beyond the glass.',
    'F': 'The fireplace crackles. A kettle hangs over the coals, and the room smells of woodsmoke.',
    'K': 'The iron stove is warm to the touch. A kettle steams on top.',
    'T': 'A wooden table, scrubbed clean. A plate and a mug wait for supper.',
    'C': 'A plain wooden chair, worn smooth where hands rest.',
    'B': 'A bed with a blue blanket, made tight the sailor way.',
    'S': 'A shelf of jars: salt, dried herbs, and fishing line.',
    'R': 'A woven rug, red and gold, soft underfoot.',
    'o': 'A woven floor mat, braided rings of teal and rust. Someone made it by hand.',
    'L': 'A wall lantern burns low and steady.',
    'D': 'A crate of rope and spare net, lashed shut.',
    'J': 'A potted plant, green even in the cold season.',
    // V64 INTERIORS: new furniture. N/U/V already meant other
    // things outdoors, but this table is only read on interior maps.
    'N': 'A heap of netting, patched and repatched, with cork floats tucked in the folds.',
    'U': 'A workbench scarred by net needles and twine. A half-mended net drapes over the edge.',
    'V': 'A bookshelf packed tight with books, their spines worn from many readings.',
    'X': 'A drying rack hung with fish, salted and stiff, waiting for the smokehouse.',
    'Y': 'A toy chest, lid shut. A red ball and a wooden duck sit on top.'
  };

  /* V15 INTERIOR SPOTS: one tile with its own lines, checked
   * before the per-tile examine above. Gatehollow Home has no
   * NPC by the story (the father left for work long ago and the
   * mother is gone), so its interactable is the letter he left
   * on the table at (14,5): face the table from (13,5) or
   * (14,6) and press A. The harbor house and the cottage
   * already have their NPCs, so they need no spot.
   * V94 INTERIORS FIX: the table moved from mid-room (12,5)
   * to the east wall (14,5), so no furniture floats mid-floor;
   * the spot key moved with it. */
  var INTERIOR_SPOTS = {
    // V99 LOW-1: the v97 signature features are paint on the north
    // wall row 1, so they get their own lines here, checked before
    // the generic wall line. Harbor anchor (13,1), cottage herb
    // bundle (11,1), Home crest banner (13,1).
    harbor_house: {
      '13,1': [
        'An iron anchor hangs on the wall, the fisher\'s mark, its flukes worn bright from years of hauling nets.'
      ]
    },
    saltquay_cottage: {
      '11,1': [
        'Bundles of herbs hang from a twine line to dry, sage and nettle tied tight above the mending bench.'
      ]
    },
    gatehollow_home: {
      '13,1': [
        'A family crest banner hangs on the wall, a gold diamond stitched on deep red cloth.'
      ],
      '14,5': [
        'A letter, folded twice, left on the table. It is in your father\'s handwriting.',
        'Father: The road south is long, but the harbor is worth it. Take the permit. Take the egg. Come home a hunter.'
      ]
    }
  };

  // V11 HOUSES: the door tile of a building block, found from the
  // drawn tiles, not the BUILDINGS anchor. Scan left and up from
  // the faced tile while the same char continues; the door is the
  // wall-row second column of that block. (V65 D1: the anchors now
  // sit on their blocks, so the anchor column and the door agree;
  // the scan still decides the door, so the fix cannot move one.)
  function buildingDoorTile(mapId, fx, fy) {
    var map = MAPS[mapId];
    var ch = tileAt(map, fx, fy);
    var lx = fx;
    while (lx > 0 && tileAt(map, lx - 1, fy) === ch) lx--;
    var ty = fy;
    while (ty > 0 && tileAt(map, fx, ty - 1) === ch) ty--;
    return { x: lx + 1, y: ty + 1 };
  }

  // V11 HOUSES: the building faced right now, but only when the
  // faced tile is its door tile (wall row, second column). Any other
  // wall tile is not a door, so it keeps the old dialogue scene.
  function facingEnterableDoor() {
    if (state.mode !== 'field') return null;
    var p = state.player;
    var v = DIR_VEC[p.dir];
    var fx = p.x + v[0], fy = p.y + v[1];
    var b = buildingAt(state.mapId, fx, fy) || fedMarketCounter(state.mapId, fx, fy, p.dir); /* V211 counter */
    if (!b || !INTERIORS[b.scene]) return null;
    var door = buildingDoorTile(state.mapId, fx, fy);
    if (fx !== door.x || fy !== door.y) return null;
    return b;
  }

  // V11 HOUSES: step inside. The interior map loads with the player
  // just inside its door, facing up into the room. The way back out
  // is the interior south exit, which lands on the exact door tile
  // outside. The guild and bank never reach this function.
  function enterInterior(sceneKey) {
    dismountRide(); // V112 RIDING: no riding indoors, first line before the transition
    var def = INTERIORS[sceneKey];
    if (!def) return false;
    state.insideScene = sceneKey;
    state.insideFrom = { mapId: state.mapId, x: state.player.x, y: state.player.y, dir: state.player.dir };
    beginMapTransition(def.mapId, def.spawn);
    return true;
  }

  // V35 FIX C item 5: auto-enter houses. Walking into a house door
  // enters the interior with no A press. facingEnterableDoor already
  // encodes the house-only rule: guild and bank scenes are not in
  // INTERIORS, so it returns null for them and their story-door
  // guards in interact() are untouched. Only runs in field mode.
  function tryAutoEnterHouse() {
    if (state.mode !== 'field') return false;
    var b = facingEnterableDoor();
    if (!b) return false;
    return enterInterior(b.scene);
  }

  // Interaction: A talks, examines, enters buildings, starts wild battles.
  function interact() {
    if (state.mode !== 'field') return;
    // V94 W5: no interaction while the map is still fading in past
    // black, same hold as movement. The menu (X) is unaffected.
    if (mapFadeInP() < 0.5) return;
    /* V41 AUDIO: A confirms the interaction. */
    owSfx('confirm');
    var p = state.player;
    var v = DIR_VEC[p.dir];
    var fx = p.x + v[0], fy = p.y + v[1];
    var map = MAPS[state.mapId];

    // V111 WREN TOLERANCE: talk logic shared by the faced-tile
    // check and the adjacent-tile fallback below, so both paths
    // pick lines the same way (rival linesMale, linesDone).
    function talkNpc(n) {
      facePlayer(n);
      var lines = (n.id === 'rival' && !playerIsGirl() && n.linesMale) ? n.linesMale : n.lines;
      if (n.id === 'rival' && playerIsGirl() && n.linesMale) lines = n.linesMale;
      // V68 POST-TRIAL LINES: an NPC with linesDone speaks those
      // after Trial Battle 1 is won, mirroring the sign textDone
      // pattern. Pre-trial lines are untouched.
      if (n.linesDone && FED13.state.flags && FED13.state.flags.mainMission1Complete) { lines = n.linesDone; }
      openDialogue(lines);
    }

    // NPC in front.
    for (var i = 0; i < state.npcs.length; i++) {
      var n = state.npcs[i];
      /* V97 FIX3 (b): a roamer changes its logical tile at step
       * start while the sprite still animates off the old tile
       * for one step, so A at a visibly adjacent NPC that just
       * stepped away found nothing. A moving NPC also answers
       * from the tile it is stepping off, the tile its sprite
       * still stands on. A step already finished is genuinely
       * gone; only the mid-step origin counts. */
      if ((n.x === fx && n.y === fy) || (n.moving && n.fromX === fx && n.fromY === fy)) {
        talkNpc(n);
        return;
      }
    }
    // V111 WREN TOLERANCE (widened): a roaming NPC steps every 2 to
    // 5.5s, so a player who walks up, reads the hint, then taps A a
    // second later often found the NPC had stepped off the faced tile
    // and the tap silently did nothing. One step off the faced tile
    // ALWAYS lands at Manhattan distance 2 from the player (sideways
    // is a diagonal, away is 2 straight, toward-player is blocked),
    // so the distance-1 fallback missed every such step. After the
    // faced check finds no NPC, any NPC at Manhattan distance 1 (or
    // mid-step off a distance-1 tile) answers, and a ROAMING NPC
    // (n.roam present) also answers at distance 2. A stationary NPC
    // two tiles away must not answer: it never stepped off the faced
    // tile, so distance 2 for it is just far away. Roam behavior is
    // untouched; the NPC keeps wandering.
    // V112 F-111-01 (widened to distance 1): the first fix yielded
    // only the distance-2 roaming branch, but the re-probe caught
    // townMarket parked at (13,8), distance 1 from the player at the
    // Saltquay market door stand (12,8), stealing 3 of 8 presses.
    // When the faced tile holds a building or a sign, the WHOLE
    // fallback loop yields, distance 1 and mid-step distance 1
    // included, so the tap reaches the building or sign. The faced
    // tile NPC check above is untouched and still runs first, so
    // Wren talk is unaffected: Wren is only ever answered from the
    // faced tile or by this fallback on open ground, never from a
    // building or sign tile. The mid-step distance-2 term
    // (dm === 2) stays dropped (see above): one step changes
    // Manhattan distance by exactly 1, so dm === 2 only fires for a
    // roamer mid-step away to distance 3, a step that never entered
    // the faced tile (V111-TOUCH-03).
    /* V199: the Saltquay dock joins the yield. town3 roams the
     * east pier stands, so the fallback ate the dock examine
     * and the sky-galleon departure trigger aimed at (15,12). */
    var facedBuildingOrSign = buildingAt(state.mapId, fx, fy) || fedMarketCounter(state.mapId, fx, fy, p.dir) || signAt(state.mapId, fx, fy) ||
      (state.mapId === 'saltquay' && tileAt(map, fx, fy) === 'D' && fy === 12);
    for (var ai = 0; ai < state.npcs.length; ai++) {
      var an = state.npcs[ai];
      var d = Math.abs(an.x - p.x) + Math.abs(an.y - p.y);
      var dm = an.moving ? (Math.abs(an.fromX - p.x) + Math.abs(an.fromY - p.y)) : -1;
      var adj = !facedBuildingOrSign && ((d === 1) || (dm === 1) || (an.roam && (d === 2)));
      if (adj) { talkNpc(an); return; }
    }
    // Wild Wildlife in front or on the same tile. A friendly Wisp
    // never battles, it opens the friendly encounter instead.
    for (var j = 0; j < state.wild.length; j++) {
      var w = state.wild[j];
      if ((w.x === fx && w.y === fy) || (w.x === p.x && w.y === p.y)) {
        if (w.kind === 'friendly' || w.species === 'Wisp') {
          startFriendlyEncounter(w);
          return;
        }
        openDialogue(['A wild ' + w.species + ', level ' + w.level + ', watches you.', 'Press B to start a 1v1 battle.']);
        state.dialogue.afterClose = (function (wild) {
          return function () { startWildBattle(wild); };
        })(w);
        return;
      }
    }
    // Sign in front.
    var sign = signAt(state.mapId, fx, fy);
    if (sign) {
      // V33 FINISH: after the trial win, the harbor sign says the
      // mission is done instead of pitching it as untaken.
      if (sign.textDone && FED13.state.flags && FED13.state.flags.mainMission1Complete) { openDialogue(sign.textDone); return; }
      // V42 MAPS: the road sign names the gate the trainer actually
      // left through, the same gate name gateSealInfo gives the
      // sealed-gate dialogue. Polar reads Dreamrest Gate, Solar
      // reads Gatehollow Gate. No other sign is rewritten.
      var signLines = sign.text;
      if (state.mapId === 'road' && sign.x === 3 && sign.y === 9) {
        var gateName = gateSealInfo().gateName;
        signLines = sign.text.map(function (ln) { return ln.split('Gatehollow Gate').join(gateName); });
      }
      openDialogue(signLines); return;
    }
    // V19: road landmark in front (shrine, standing stone). Outdoor only.
    if (!INTERIOR_MAPS[state.mapId]) {
      var lm = LANDMARK_EXAMINE[tileAt(map, fx, fy)];
      if (lm) { openDialogue(lm.slice()); return; }
    }
    // V83 SKY GALLEON: the sky dock on the Saltquay harbor front
    // (row 12 D tiles, the docks on the water edge). Before the
    // Trial Battle 1 win it is an examine line; after the win, the
    // first facing plays the first-departure scene once; after that
    // it answers with the done line. The row 12 gate keeps the
    // market crate at (17,8) a plain crate: it never reaches this
    // branch, and no other outdoor map has D tiles on a harbor row.
    if (state.mapId === 'saltquay' && tileAt(map, fx, fy) === 'D' && fy === 12) {
      if (FED13.state.flags && FED13.state.flags.mainMission1Complete && !FED13.state.flags.skyGalleonDeparted) {
        storyTrigger('skyGalleonDeparture', {});
        return;
      }
      if (FED13.state.flags && FED13.state.flags.skyGalleonDeparted && !FED13.state.flags.trial2Complete) {
        storyTrigger('vexhallTrial2', {}); return;
      }
      if (FED13.state.flags && FED13.state.flags.trial2Complete) {
        openDialogue(['The sky dock. The next sky lane is open. Selene Whitehollow waits in the dark corridors of Wyrmwing.','Dock chart: Blimp has NO boat part. Sail and Hot Air have boat hulls.']);
        state.dialogue.aAdvance = true; return;
      }
      if (FED13.state.flags && FED13.state.flags.skyGalleonDeparted) {
        openDialogue(['The sky dock stands empty at dawn. The Galleon is gone, and the sky feels bigger for it.', 'Dock chart: Blimp has NO boat part. Sail and Hot Air have boat hulls.']);
        state.dialogue.aAdvance = true; /* V201 dock A/tap */
        return;
      }
      openDialogue(['The sky dock. Pulley rigs, lanterns, and crates of rope wait for a Galleon that has not come yet.', 'Dock chart: Blimp has NO boat part. Sail and Hot Air have boat hulls.']);
      state.dialogue.aAdvance = true; /* V201 dock A/tap */
      return;
    }
    // V11 HOUSES: inside a house, A examines the furniture in front
    // instead of looking for a building. The door tile says where it
    // leads; the floor itself has nothing to say.
    if (INTERIOR_MAPS[state.mapId]) {
      var inch = tileAt(map, fx, fy);
      if (inch === 'E') {
        var backTo = (INTERIORS[state.insideScene] || {}).returnName || 'town';
        openDialogue(['The door out to ' + backTo + '. Step through to leave.']);
        return;
      }
      /* V15 INTERIOR SPOTS: a tile with its own lines wins over
       * the generic per-tile examine (the father letter on the
       * Gatehollow Home table). */
      var spot = (INTERIOR_SPOTS[state.mapId] || {})[fx + ',' + fy];
      if (spot) { openDialogue(spot.slice()); return; }
      if (inch === 'W') { openDialogue([windowExamineLine()]); return; }
      var exam = (INTERIOR_EXAMINE_MAP[state.mapId] && INTERIOR_EXAMINE_MAP[state.mapId][inch]) || INTERIOR_EXAMINE[inch];
      if (exam) { openDialogue([exam]); return; }
      return;
    }
    // Building in front.
    var b = buildingAt(state.mapId, fx, fy) || fedMarketCounter(state.mapId, fx, fy, p.dir); /* V211 counter */
    if (b) {
      // V94 W6: facing the guild hall with the arrival still pending
      // fires the arrival chain first. The board sighting and Main
      // Mission 1 are scenes inside that chain, so they still play,
      // in order, after the arrival.
      if (b.scene === 'guild' && state.mapId === 'saltquay' && state.saltquayArrivalPending) {
        fireSaltquayArrival();
        return;
      }
      // V11 HOUSES: a house door tile loads the interior map. The
      // guild and bank doors are not in INTERIORS, so they still fire
      // their story scenes below, exactly as before.
      if (INTERIORS[b.scene]) {
        var doorTile = buildingDoorTile(state.mapId, fx, fy);
        if (fx === doorTile.x && fy === doorTile.y) {
          enterInterior(b.scene);
          return;
        }
      }
      // ADV-ROAD: first time facing the Saltquay guild hall, the player
      // sees the posted board copy first, then the full hall scene.
      // V21 FIX: the story runner already marks the board seen
      // (flags.guildBoardSeen) on the first Saltquay visit, so skip the
      // sighting here when that flag is set, and sync the local flag.
      if (FED13.state.flags && FED13.state.flags.guildBoardSeen && !state.boardSighted) {
        state.boardSighted = true;
      }
      // V37 FIX: the board sighting ran before the guildDone guard
      // below, so a post-trial player who had never faced the guild
      // hall got the sighting scene pitching Main Mission 1 as
      // untaken ("The full board is inside when you are ready to
      // take it"). After the win the sighting never fires; the
      // guildDone guard below answers instead.
      if (b.scene === 'guild' && state.mapId === 'saltquay' && !state.boardSighted && !(FED13.state.flags && FED13.state.flags.guildBoardSeen) && !(FED13.state.flags && FED13.state.flags.mainMission1Complete)) {
        state.boardSighted = true;
        FED13.state.flags.guildBoardSeen = true;
        var boardHandedOff = storyTrigger('guildBoardSighting', {});
        if (boardHandedOff !== 'engine') {
          openDialogue(ROAD_DOWN.guildBoardSighting.lines.slice());
        }
        return;
      }
      var scene = SCENES[b.scene] || ['This building is closed for now.'];
      var buildingHandedOff = false;
      // V32 PLAYTEST FIX (CORRECTED): story-door buildings must not
      // re-trigger their scenes after the arc. Guild: a player who
      // already WON Trial Battle 1 gets the normal guild dialogue; a
      // decliner (Accepted false) can still re-trigger and accept,
      // and an accepted-but-not-yet-won player (accepted, lost the
      // trial) re-triggers too, so the retry reaches mm1_accept.
      // The guard is on mainMission1Complete, not Accepted: Accepted
      // is set at acceptance, before the trial is fought, so keying
      // on it blocked the retry after a loss (v32 re-chain FAIL).
      if (b.scene === 'guild' && FED13.state.flags && FED13.state.flags.mainMission1Complete) {
        // V84 E-31 PROGRESSION: the morning-after scene plays once,
        // the first time the player faces the guild hall after the
        // trial win. If the handoff fails, fall through to the
        // guildDone dialogue so the door never goes dead, and the
        // scene is retried on the next facing. After it plays, the
        // guildDone dialogue answers.
        if (!FED13.state.flags.taxLiftSeen && storyTrigger('guildTaxLift', {}) === 'engine') {
          return;
        }
        /* V112 RIDING: First Ride. After the tax-lift scene has
         * played, facing the guild hall offers the riding lesson
         * until it is accepted. A failed handoff falls through to
         * the guildDone dialogue, so the door never goes dead and
         * the offer repeats on the next facing. */
        if (!FED13.state.flags.firstRideAccepted && storyTrigger('firstRide', {}) === 'engine') {
          return;
        }
        // V33 FINISH: the win is acknowledged; the board no longer
        // pitches Main Mission 1 as untaken after it is done.
        openDialogue(SCENES.guildDone);
        return;
      }
      // V68 POST-TRIAL LINES: the harbor house door dialogue carries
      // the same stale Fisher line as the interior NPC. After the
      // win it answers with the done scene instead.
      if (b.scene === 'harborHouse' && FED13.state.flags && FED13.state.flags.mainMission1Complete) {
        openDialogue(SCENES.harborHouseDone);
        return;
      }
      // Bank: first facing plays the scene and sets the visited
      // flag, mirroring the guildBoardSeen pattern above; later
      // facings show the normal bank dialogue, no scene replay.
      // V56 I1 FIX: the chapter 7 story flow sets monsterBankUnlocked
      // when it plays monster_bank_stop, so treat unlocked as visited
      // too. The story hook now also sets monsterBankVisited, but the
      // unlock flag is the backstop: once the bank is unlocked the door
      // can never replay the story. The visit scene still fires when
      // both flags are false (story unplayed), preserving first-time.
      if (b.scene === 'bank' && FED13.state.flags && (FED13.state.flags.monsterBankVisited || FED13.state.flags.monsterBankUnlocked)) {
        openDialogue(scene);
        return;
      }
      if (b.scene === 'guild') { buildingHandedOff = storyTrigger('mainMission1', { reward: 1000000 }) === 'engine'; }
      if (b.scene === 'bank') {
        buildingHandedOff = storyTrigger('monsterBankVisit', {}) === 'engine';
        if (buildingHandedOff && FED13.state.flags) { FED13.state.flags.monsterBankVisited = true; }
      }
      // V83 SHOP-FIX: the market is a shop, not a dialogue. A opens
      // the market screen at both Saltquay and Cragfall; the flavour
      // dialogue below stays only as the fallback if the engine
      // screen is not loaded. No trial gate: the shop works before
      // and after Trial Battle 1.
      if (b.scene === 'market') {
        if (typeof FED13.setScreen === 'function') {
          FED13.setScreen('shop', { returnTo: 'overworld', market: b.name || 'Market' });
          return;
        }
      }
      if (!buildingHandedOff) { openDialogue(scene); }
      return;
    }
    // Tall grass in front: rustle, no random encounter.
    if (tileAt(map, fx, fy) === 'g') {
      openDialogue(['Tall grass rustles. Wild creatures walk in the open here.', 'Walk into one to battle. There are no surprise attacks.']);
      return;
    }
    // Water, trees, walls: nothing to examine.
    if (tileAt(map, fx, fy) === '~') {
      // V83 SKY GALLEON: after the departure the old line is stale,
      // so the water answers with the crossing instead.
      if (FED13.state.flags && FED13.state.flags.skyGalleonDeparted) {
        openDialogue(['Harbor water laps the stone. The Sky Galleon crossed it at dawn, and is gone.']);
        return;
      }
      openDialogue(['Harbor water laps the stone. A Sky Galleon will cross it one day.']);
      return;
    }
  }

  // V82 E-30: proximity interaction prompts. Mirrors interact() in
  // order (NPC, wild, sign, landmark, interior, building) and returns
  // the Press A hint for whatever is in front, or '' when A answers
  // nothing there. Auto-enter house doors never reach this function:
  // the caller shows the Walk in wording for them. A friendly Wisp
  // never battles, so it greets instead of fighting.
  function facingInteractHint() {
    var p = state.player;
    var v = DIR_VEC[p.dir];
    var fx = p.x + v[0], fy = p.y + v[1];
    var map = MAPS[state.mapId];
    var i, n, w;
    // NPC in front. V107 HINT-01: mirrors the v97 FIX3 (b) talk
    // path below, so a roamer also answers from the tile it is
    // stepping off, the tile its sprite still stands on, and the
    // Press A hint stays visible through a full roamer step.
    for (i = 0; i < state.npcs.length; i++) {
      n = state.npcs[i];
      if ((n.x === fx && n.y === fy) || (n.moving && n.fromX === fx && n.fromY === fy)) return 'Press A to talk';
    }
    // V111 WREN TOLERANCE (widened): mirrors the widened fallback in
    // interact(), so the pill never promises a talk the tap cannot
    // deliver, and never hides a talk the tap would open. Distance 2
    // is roamers only, same as the tap path.
    // V112 F-111-01 (widened to distance 1) / V111-TOUCH-03: mirrors
    // the talk path exactly, including the widened faced
    // building/sign yield, so hint and talk agree in both
    // directions. When the faced tile is a building or sign, the
    // whole fallback yields and the pill falls through to
    // 'Press A to enter' / 'Press A to read' instead of promising a
    // talk the tap will not deliver.
    var hintFacedBuildingOrSign = buildingAt(state.mapId, fx, fy) || fedMarketCounter(state.mapId, fx, fy, p.dir) || signAt(state.mapId, fx, fy) ||
      (state.mapId === 'saltquay' && tileAt(map, fx, fy) === 'D' && fy === 12); /* V199 dock yield mirror */
    for (i = 0; i < state.npcs.length; i++) {
      n = state.npcs[i];
      var hd = Math.abs(n.x - p.x) + Math.abs(n.y - p.y);
      var hdm = n.moving ? (Math.abs(n.fromX - p.x) + Math.abs(n.fromY - p.y)) : -1;
      if (!hintFacedBuildingOrSign && ((hd === 1) || (hdm === 1) || (n.roam && (hd === 2)))) return 'Press A to talk';
    }
    // Wild Wildlife in front or on the same tile.
    for (i = 0; i < state.wild.length; i++) {
      w = state.wild[i];
      if ((w.x === fx && w.y === fy) || (w.x === p.x && w.y === p.y)) {
        if (w.kind === 'friendly' || w.species === 'Wisp') return 'Press A to greet';
        return 'Press A to battle';
      }
    }
    // Sign in front.
    if (signAt(state.mapId, fx, fy)) return 'Press A to read';
    // Road landmark in front (shrine, standing stone). Outdoor only.
    if (!INTERIOR_MAPS[state.mapId]) {
      if (LANDMARK_EXAMINE[tileAt(map, fx, fy)]) return 'Press A to examine';
    }
    // V83: the Saltquay sky dock answers A on the harbor front row.
    if (state.mapId === 'saltquay' && tileAt(map, fx, fy) === 'D' && fy === 12) return 'Press A to examine';
    // Inside a house: door out, spot, window, or furniture.
    if (INTERIOR_MAPS[state.mapId]) {
      var inch = tileAt(map, fx, fy);
      if (inch === 'E') return 'Press A to examine';
      if ((INTERIOR_SPOTS[state.mapId] || {})[fx + ',' + fy]) return 'Press A to examine';
      if (inch === 'W') return 'Press A to examine';
      if ((INTERIOR_EXAMINE_MAP[state.mapId] && INTERIOR_EXAMINE_MAP[state.mapId][inch]) || INTERIOR_EXAMINE[inch]) return 'Press A to examine';
      return '';
    }
    // Building in front. A house wall is not its door tile, so A
    // only opens the house dialogue there, not an entry; the door
    // tile itself is the auto-enter case the caller already shows.
    // Story doors (guild, bank, market, school) need A to enter.
    var b = buildingAt(state.mapId, fx, fy) || fedMarketCounter(state.mapId, fx, fy, p.dir); /* V211 counter */
    if (b) {
      if (INTERIORS[b.scene]) return '';
      return 'Press A to enter';
    }
    return '';
  }

  function facePlayer(npc) {
    var p = state.player;
    if (npc.x < p.x) npc.dir = 'right';
    else if (npc.x > p.x) npc.dir = 'left';
    else if (npc.y < p.y) npc.dir = 'down';
    else npc.dir = 'up';
    npc.frame = 0;
  }

  // V27 WALK FIX, PART 1: stuck held directions. clearHeld drops every
  // held direction, any queued single step, and the press order stamps,
  // so no input from before a blur, a battle, a menu, or a map load can
  // keep walking the player after the mode changes. It runs on window
  // blur, on every mode exit from field, on loadMap, and on destroyDpad.
  function clearHeld() {
    state.held.up = false; state.held.down = false;
    state.held.left = false; state.held.right = false;
    state.pressDir = null;
    keyHold = null; // V202: a dropped hold never queues a tap step later
    state.runHeld = false; // V94 W10: B never stays held across a mode exit
    state.heldWhen = {}; state.heldSeq = 0;
    state.heldSince = {}; state.heldStepped = {}; /* V203 tap repeat delay */
    state.heldFade = {}; state.heldRepeat = {}; /* V205 fade-press repeat */
    state.menuNavLatch = false;
    // V58: the held visuals clear with the held state, so a blur or
    // mode exit never leaves a direction looking held. Visual only.
    for (var d in htmlDirBtns) { if (htmlDirBtns[d]) htmlDirBtns[d].classList.remove('is-held'); }
  }
  // V27: stamp one held direction with its press order, so the most
  // recently pressed held direction wins over an older stuck one.
  function stampHeld(dir) {
    if (!state.held[dir]) {
      /* V203: fresh press clock for the tap repeat delay. Auto-
       * repeat keydowns re-stamp order but never reset the clock. */
      if (!state.heldSince) state.heldSince = {};
      if (!state.heldStepped) state.heldStepped = {};
      if (!state.heldFade) state.heldFade = {};
      if (!state.heldRepeat) state.heldRepeat = {};
      state.heldSince[dir] = Date.now();
      state.heldStepped[dir] = false;
      /* V205: capture fade-press at stamp time, render clears
       * _mapFadeIn when the fade completes. A press begun blind
       * during fade-in gets a 360ms repeat delay at the anchor,
       * so a 260ms fade-hold is exactly one tile with margin
       * instead of the 75+180=255 vs 260 coin flip (play hour
       * Dec 16 05:45, 7/18 one tile). Settled presses keep 180. */
      state.heldFade[dir] = !!((state._mapFadeIn && Date.now() - state._mapFadeIn < FADE_IN_MS) || (state._landAt && Date.now() - state._landAt < 450)); /* V208 dispatch-delay window */
      delete state.heldRepeat[dir];
    }
    state.held[dir] = true;
    state.heldWhen[dir] = ++state.heldSeq;
  }
  // V27: release one held direction and drop its press order stamp.
  function clearHeldDir(dir) {
    state.held[dir] = false;
    if (state.heldWhen) delete state.heldWhen[dir];
    if (state.heldSince) delete state.heldSince[dir];
    if (state.heldStepped) delete state.heldStepped[dir];
    if (state.heldFade) delete state.heldFade[dir];
    if (state.heldRepeat) delete state.heldRepeat[dir];
    // V58: release the held visual with the held direction. Visual only.
    if (htmlDirBtns[dir]) htmlDirBtns[dir].classList.remove('is-held');
  }
  // V27: window blur means no keyup will ever arrive for a held key.
  function onWindowBlur() { clearHeld(); }

  // Input: arrow keys and WASD move, A/Enter confirms, Space is Start
  // (opens the menu in the field), X menu, B advances text (tap) and
  // runs (hold). V107 B-ADVANCE: A acts only on real choices; plain
  // text advances on B, never on A.
  var KEY_DIRS = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right'
  };

  function onKeyDown(e) {
    var code = e.code || e.key;
    /* V233 XIV LOADING: waits for an actual press. Confirm,
     * start, cancel, or menu dismisses exactly once; direction
     * keys and held repeats never advance it or the map under it. */
    if (state.mode === 'realmloading') {
      if (!e.repeat && (code === 'Enter' || code === 'NumpadEnter' || code === 'Space' ||
          code === 'KeyZ' || code === 'KeyB' || code === 'KeyX' || code === 'Escape')) {
        realmLoadingDismiss();
      }
      e.preventDefault();
      return;
    }
    // ADV-ROAD: A advances a cinematic. No movement during a cinematic
    // or during the pilgrim road auto walk. V107 B-ADVANCE: B also
    // advances a cinematic beat, one tap per beat, while A keeps its
    // advance (the cutscene skip stays a decision on A, not a B
    // advance). B never arms run here: there is no walking to run.
    if (state.mode === 'cinematic') {
      if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space' || code === 'KeyZ') {
        advanceCinematic();
        e.preventDefault();
      } else if (code === 'KeyB' && !e.repeat) {
        advanceCinematic();
        e.preventDefault();
      }
      return;
    }
    if (state.mode === 'roadwalk') {
      if (KEY_DIRS[code]) { e.preventDefault(); }
      // V9-ROADWALK: A skips the auto walk. Directions stay locked
      // while the walk runs, but the player is never stuck in it.
      else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space' || code === 'KeyZ') {
        skipRoadWalk();
        e.preventDefault();
      }
      return;
    }
    // FIX: arrows and W/S in the menu used to fall into the held-dir
    // branch below and return, so the menu cursor never moved. Handle
    // menu and Grimoire navigation first.
    if (state.mode === 'menu' || state.mode === 'grimoire' || state.mode === 'equipment') {
      if (code === 'ArrowUp' || code === 'KeyW') {
        if (state.mode === 'menu') { state.menuIndex = (state.menuIndex + visibleMenuItems().length - 1) % visibleMenuItems().length; owSfx('menu-move'); }
        else if (state.mode === 'equipment') equipMove(-1);
        else grimoireMove(-1);
        e.preventDefault();
        return;
      }
      if (code === 'ArrowDown' || code === 'KeyS') {
        if (state.mode === 'menu') { state.menuIndex = (state.menuIndex + 1) % visibleMenuItems().length; owSfx('menu-move'); }
        else if (state.mode === 'equipment') equipMove(1);
        else grimoireMove(1);
        e.preventDefault();
        return;
      }
      if ((code === 'ArrowLeft' || code === 'KeyA') && state.mode === 'equipment') { equipCatMove(-1); e.preventDefault(); return; }
      if ((code === 'ArrowRight' || code === 'KeyD') && state.mode === 'equipment') { equipCatMove(1); e.preventDefault(); return; }
    }
    /* V118 REALM MAP: a keyboard D-pad press steps the walker once,
     * right here, never through the held latch: a quick tap shorter
     * than one frame would otherwise be swallowed on keyup before
     * the latch ever saw it. Repeats are swallowed, so holding a
     * key never walks the map on its own; the HTML bar hold still
     * steps once through the update latch. The engagement box takes
     * Up/Down as its cursor instead. */
    if (state.mode === 'realmmap') {
      var rdir = KEY_DIRS[code];
      if (rdir) {
        if (!e.repeat) {
          if (state.realmEngage) {
            if (rdir === 'up' || rdir === 'down') {
              state.realmEngage.sel = (state.realmEngage.sel + 1) % 2;
              owSfx('menu-move');
            }
          } else {
            realmStep(rdir);
          }
        }
        e.preventDefault();
        return;
      }
    }
    var dir = KEY_DIRS[code];
    if (dir) {
      // V74 F-01: a held key auto-repeats, and a repeat landing within
      // 500ms of a map load is the old hold, not a new press, so it
      // must not re-stamp the direction clearHeld() just dropped.
      // Fresh presses (e.repeat false) always stamp, so deliberate
      // input right after a load is never blocked.
      if (!(e.repeat && state._landAt && Date.now() - state._landAt < 500)) {
        stampHeld(dir); // V27: press order stamp, last pressed wins
      }
      /* V202 KEYBOARD TAP: snapshot a fresh field press like the
       * touch bar does (htmlDirDown). Field keyboard was purely
       * level-sampled, so a tap released before the next idle
       * frame, or during a step, was silently lost (0 tiles).
       * onKeyUp queues exactly one pressDir step when the press
       * started no step. Repeats never re-snapshot. */
      if (!e.repeat && state.mode === 'field') {
        keyHold = { dir: dir, x: state.player.x, y: state.player.y,
          moving: state.player.moving, toX: state.player.toX, toY: state.player.toY };
      }
      if (state.mode === 'field') e.preventDefault();
      return;
    }
    if (code === 'KeyX' || code === 'Escape') {
      if (state.mode === 'menu') closeMenu();
      else if (state.mode === 'equipment') equipBack();
      else if (state.mode === 'grimoire') grimoireBack();
      else if (state.mode === 'realmmap') realmMapBack();
      else if (state.mode === 'submenu' || state.mode === 'dialogue') { /* X does not skip dialogue */ }
      else if (state.mode === 'field') openMenu();
      e.preventDefault();
      return;
    }
    if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space' || code === 'KeyZ') {
      /* V54-LOWS (c): Space is Start, and START in the field opens
       * the pause menu. Enter and Z still talk in the field. */
      if (code === 'Space' && state.mode === 'field') { openMenu(); e.preventDefault(); return; }
      /* V107 B-ADVANCE: A does nothing while plain text is showing.
       * Dialogue, submenu text and road-walk waypoint captions
       * advance on B now; A only starts talks (interact, field)
       * and acts on real choices (menu selections, Grimoire list
       * picks). A Grimoire TEXT page is plain text, so A does
       * nothing there too; B turns the page. */
      if (state.mode === 'dialogue' || state.mode === 'submenu') { if (dialogueAAdvance() && !e.repeat) advanceDialogue(); e.preventDefault(); return; } /* V201 dock exception */
      else if (state.mode === 'menu') menuSelect();
      else if (state.mode === 'equipment') equipConfirm();
      else if (state.mode === 'grimoire') { if (!grimoireTextOpen()) { grimoireConfirm(); } }
      else if (state.mode === 'realmmap') realmMapConfirm();
      else if (state.mode === 'field') interact();
      e.preventDefault();
      return;
    }
    /* V118 REALM MAP: R shows the place line for the node the
     * walker stands on, the FFTA R-button area info rule. */
    if (code === 'KeyR') {
      if (state.mode === 'realmmap') { realmShowInfo(state.realmNode); e.preventDefault(); return; }
    }
    if (code === 'KeyB') {
      /* V107 B-ADVANCE: tap B advances, hold B runs. A B press
       * arms the run ONLY when it starts in the field (V94 W10);
       * a B press that starts on text or a UI is an advance or a
       * back-out, never a run armer, so a B tap that closes a
       * dialogue cannot also fire a run step when the field
       * returns. The repeat guard stops a held B fast-forwarding
       * through every line: one tap, one advance. Menu B still
       * closes the menu; it just no longer leaves run armed. */
      if (state.mode === 'field') {
        // V94 W10: holding B runs. Set on every keydown, repeats
        // included, so a B held through a mode exit resumes running
        // when the next repeat lands. clearHeld drops it on mode exit.
        state.runHeld = true;
        return;
      }
      if (state.mode === 'menu') { closeMenu(); return; }
      if (state.mode === 'equipment') { equipBack(); return; }
      /* V118 REALM MAP: keyboard B matches the touch B rule in
       * handlePress: engagement box steps back (Leave), a running
       * tap-to-walk route cancels at the next node, standing still
       * goes back to the pause menu. */
      if (state.mode === 'realmmap') {
        if (state.realmEngage) { realmEngageLeave(); return; }
        if ((state.realmPath && state.realmPath.length) || state.realmAnim) { realmCancelRoute(); return; }
        realmMapBack();
        return;
      }
      if (state.mode === 'grimoire') {
        if (grimoireTextOpen()) { grimoireConfirm(); } else { grimoireBack(); }
        return;
      }
      if ((state.mode === 'dialogue' || state.mode === 'submenu') && !e.repeat) { advanceDialogue(); return; }
      return;
    }
    if (code === 'ArrowUp' || code === 'ArrowDown') {
      if (state.mode === 'menu') {
        state.menuIndex = (state.menuIndex + (code === 'ArrowUp' ? visibleMenuItems().length - 1 : 1)) % visibleMenuItems().length;
        e.preventDefault();
      }
    }
  }
  function onKeyUp(e) {
    var dir = KEY_DIRS[e.code || e.key];
    if (dir) {
      clearHeldDir(dir); // V27: drop the press order stamp too
      /* V202 KEYBOARD TAP: mirror htmlDirUp. If this press started
       * no step (sub-frame tap, or tap during a step already
       * running at press time), queue exactly one step. A press
       * that started a step queues nothing, holds still chain. */
      if (keyHold && keyHold.dir === dir) {
        var kh = keyHold; keyHold = null;
        var stepStillSame = state.player.moving && kh.moving &&
          state.player.toX === kh.toX && state.player.toY === kh.toY;
        var moved = (state.player.x !== kh.x || state.player.y !== kh.y ||
          (state.player.moving && !stepStillSame));
        if (!moved && state.mode === 'field') handlePress(dir);
      }
    }
    if ((e.code || e.key) === 'KeyB') state.runHeld = false; // V94 W10: B released, walk pace
  }

  // On-screen input entry: FED13.overworld.press(action). The engine
  // FED13.press routes here while the overworld is the delegated
  // screen, the same way it forwards to battle1v1.handlePress while
  // a battle is active. V27: the index.html bar is the single
  // controller. Its A/B/X/START buttons call FED13.press with
  // confirm, cancel, menu and start on pointerdown, one press each.
  // Its direction buttons hold state.held instead (see htmlDirDown):
  // a hold walks, and a tap queues exactly one step through the
  // release check in htmlDirUp. A direct FED13.press direction call
  // is still one tap, mirroring onKeyDown above: a direction steps
  // exactly one tile in the field (queued as pressDir and consumed
  // by updatePlayer, never held, so a tap can never walk the player
  // across the map), moves the cursor once in the menu, Grimoire or
  // Equipment browser, and does nothing during a cinematic or the
  // road walk. Confirm is
  // A, cancel is B, menu is X, start opens the menu in the field
  // and acts as confirm everywhere else. Space on the keyboard
  // matches START: menu in the field, confirm everywhere else.
  // V107 B-ADVANCE: confirm (A) does nothing while plain text is
  // showing; cancel (B) advances dialogue, submenu text, cinematic
  // beats and Grimoire pages, one tap each. B held in the field
  // still runs; a B tap that closes text never arms run.
  function handlePress(action) {
    if (!state.running || state.mode === 'battle') return false;
    var a = String(action || '').toLowerCase();
    if (a === 'a') a = 'confirm';
    else if (a === 'b') a = 'cancel';
    else if (a === 'x') a = 'menu';
    /* V54-LOWS (c): START in the field opens the pause menu, the
     * same menu X opens. Everywhere else START still acts as
     * confirm (title, intro, dialogue, menus, battles), as before. */
    if (a === 'start' && state.mode === 'field') a = 'menu';
    else if (a === 'start') a = 'confirm';
    if (state.mode === 'realmloading') {
      if (a === 'confirm' || a === 'cancel' || a === 'menu') realmLoadingDismiss();
      return true;
    }
    if (state.mode === 'cinematic') {
      if (a === 'confirm') { advanceCinematic(); return true; }
      /* V107 B-ADVANCE: the touch B button advances a cinematic
       * beat too, one tap per beat. A keeps its advance (the
       * cutscene skip stays a decision on A). */
      if (a === 'cancel') { advanceCinematic(); return true; }
      return false;
    }
    // V9-ROADWALK: A (on-screen button or key) skips the auto walk.
    // Directions stay locked while the walk runs.
    if (state.mode === 'roadwalk') {
      if (a === 'confirm') { skipRoadWalk(); return true; }
      return false;
    }
    if (a === 'up' || a === 'down' || a === 'left' || a === 'right') {
      if (state.mode === 'menu') {
        if (a === 'up') state.menuIndex = (state.menuIndex + visibleMenuItems().length - 1) % visibleMenuItems().length;
        else if (a === 'down') state.menuIndex = (state.menuIndex + 1) % visibleMenuItems().length;
        else return false;
        /* V41 AUDIO: moving the menu cursor. */
        owSfx('menu-move');
        return true;
      }
      if (state.mode === 'grimoire') {
        if (a === 'up') grimoireMove(-1);
        else if (a === 'down') grimoireMove(1);
        else return false;
        return true;
      }
      if (state.mode === 'equipment') {
        if (a === 'up') equipMove(-1);
        else if (a === 'down') equipMove(1);
        else if (a === 'left') equipCatMove(-1);
        else if (a === 'right') equipCatMove(1);
        else return false;
        return true;
      }
      /* V118 REALM MAP: D-pad moves the walker one section along a
       * road, or moves the engagement cursor while the box is open.
       * One press, one section; the update latch covers held keys
       * and the bar hold, this covers taps. */
      if (state.mode === 'realmmap') {
        if (state.realmEngage) {
          if (a === 'up' || a === 'down') {
            state.realmEngage.sel = (state.realmEngage.sel + 1) % 2;
            owSfx('menu-move');
          }
          return true;
        }
        if (a === 'up' || a === 'down' || a === 'left' || a === 'right') { realmStep(a); return true; }
        return false;
      }
      if (state.mode === 'field') {
        state.pressDir = a;
        return true;
      }
      return false;
    }
    if (a === 'menu') {
      if (state.mode === 'menu') { closeMenu(); return true; }
      if (state.mode === 'equipment') { equipBack(); return true; }
      if (state.mode === 'realmmap') { realmMapBack(); return true; }
      if (state.mode === 'grimoire') { grimoireBack(); return true; }
      if (state.mode === 'dialogue' || state.mode === 'submenu') return false;
      if (state.mode === 'field') { openMenu(); return true; }
      return false;
    }
    if (a === 'confirm') {
      /* V107 B-ADVANCE: the touch A button does nothing while plain
       * text is showing. Dialogue, submenu text and road-walk
       * waypoint captions advance on the B button now; A only
       * starts talks and acts on real choices. A Grimoire TEXT
       * page is plain text, so A does nothing there too. */
      if (state.mode === 'dialogue' || state.mode === 'submenu') { if (dialogueAAdvance()) advanceDialogue(); return true; } /* V201 dock exception */
      if (state.mode === 'menu') { menuSelect(); return true; }
      if (state.mode === 'equipment') { equipConfirm(); return true; }
      if (state.mode === 'grimoire') { if (!grimoireTextOpen()) { grimoireConfirm(); } return true; }
      if (state.mode === 'realmmap') { realmMapConfirm(); return true; }
      if (state.mode === 'field') { interact(); return true; }
      return false;
    }
    if (a === 'cancel') {
      if (state.mode === 'menu') { closeMenu(); return true; }
      if (state.mode === 'equipment') { equipBack(); return true; }
      /* V118 REALM MAP: B in the engagement box steps back to the
       * previous node (Leave, no day cost); B while a tap-to-walk
       * route is running cancels the route at the next node; B
       * standing still goes back to the pause menu. */
      if (state.mode === 'realmmap') {
        if (state.realmEngage) { realmEngageLeave(); return true; }
        if ((state.realmPath && state.realmPath.length) || state.realmAnim) {
          realmCancelRoute();
          return true;
        }
        realmMapBack();
        return true;
      }
      if (state.mode === 'grimoire') {
        if (grimoireTextOpen()) { grimoireConfirm(); } else { grimoireBack(); }
        return true;
      }
      /* V107 B-ADVANCE: the touch B button advances dialogue and
       * submenu text the same as keyboard B, one tap per line.
       * A B tap that closes a dialogue never arms run: the hold
       * flag is set only by a field-mode B press, in the deck
       * wiring below, so no run step follows the close. */
      if (state.mode === 'dialogue' || state.mode === 'submenu') { advanceDialogue(); return true; }
      return false;
    }
    return false;
  }

  // V27: last-pressed-wins. The most recently pressed held direction
  // wins, so pressing a new direction immediately overrides a stuck
  // old one. The fixed order below is only the tiebreak when two held
  // directions carry no usable stamp (for example restored state).
  function heldDirection() {
    var order = ['up', 'down', 'left', 'right'];
    var best = null, bestStamp = -1;
    for (var i = 0; i < order.length; i++) {
      if (!state.held[order[i]]) continue;
      var stamp = (state.heldWhen && state.heldWhen[order[i]]) || 0;
      if (stamp > bestStamp) { best = order[i]; bestStamp = stamp; }
    }
    return best;
  }

  // V43 ANIM (132): walkCycleFrame lives near STEP_MS now, with the
  // four pose cycle, the passing pose bob and the step parity. It
  // takes the step parity as a second argument so chained steps
  // alternate feet instead of repeating one footfall.

  // Movement: tile by tile, smooth pixel interpolation, 3-frame walk.
  function tryStep(dir) {
    var p = state.player;
    var map = MAPS[state.mapId];
    p.dir = dir;
    var v = DIR_VEC[dir];
    var nx = p.x + v[0], ny = p.y + v[1];
    if (!isWalkable(map, nx, ny)) { p.frame = 0; return false; }
    // Blocked by an NPC. Wild Wildlife do NOT block movement: walking
    // into one triggers the encounter on arrival (checkWildTouch in
    // updatePlayer). No random encounters, enemies visible only.
    for (var i = 0; i < state.npcs.length; i++) {
      if (state.npcs[i].x === nx && state.npcs[i].y === ny) { p.frame = 0; return false; }
    }
    p.fromX = p.x; p.fromY = p.y; p.toX = nx; p.toY = ny;
    p.x = nx; p.y = ny;
    p.moving = true;
    // V94 W7: pre-roll the step so the first rendered frame already
    // shows movement: start at 8 percent of the step instead of 0.
    // V94 W8: keep leftover time from a step completed in the same
    // long frame, so a long frame chains into the next step instead
    // of dropping the remainder. Either way the step never starts
    // below the pre-roll, and the ease curve itself is untouched.
    var startT = Math.max(p.stepCarry || 0, stepMs() * 0.08);
    p.stepCarry = 0;
    p.moveT = startT;
    var te0 = Math.min(1, startT / stepMs());
    p.px = (p.fromX + (p.toX - p.fromX) * te0) * TILE;
    p.py = (p.fromY + (p.toY - p.fromY) * te0) * TILE;
    // V9-WALK: the first step pose at once, so no idle frame ever
    // shows while a step is in progress. updatePlayer and
    // updateRoadWalk keep cycling frames 1 and 2 from here.
    p.frame = walkCycleFrame(p.moveT, p.stepPhase % 2, stepMs());
    return true;
  }

  /* V107 FOLLOWERS: the lead monster follows the player on foot.
   * Back art is the battle back sprite, the same file the SPECIES
   * and BOND tables in battle1v1.js reference (b_<species>_back.png
   * for Wildlife, b_bondkin_<bloodline>_back.png for Bondkin). A
   * Wildlife party member carries its species as its name; a
   * Bondkin carries its bloodline id. No monster in the party
   * means no follower, nothing drawn. */
  var FOLLOWER_BACK_BY_SPECIES = {
    whelp: 'b_whelp_back.png', puk: 'b_puk_back.png',
    mandragora: 'b_mandragora_back.png', ghoul: 'b_ghoul_back.png',
    slime: 'b_slime_back.png', goblin: 'b_goblin_back.png',
    wisp: 'b_wisp_back.png', maren: 'b_maren_back.png'
  };
  var FOLLOWER_BACK_BY_BLOODLINE = {
    elf: 'b_bondkin_elf_back.png', puffkin: 'b_bondkin_puffkin_back.png',
    elderkin: 'b_bondkin_elderkin_back.png', harefolk: 'b_bondkin_harefolk_back.png',
    drakescale: 'b_bondkin_drakescale_back.png'
  };
  function leadFollowerMonster() {
    var party = [];
    try { party = (typeof FED13 !== 'undefined' && FED13.state && FED13.state.party) || []; } catch (e) { party = []; }
    for (var i = 0; i < party.length; i++) {
      var m = party[i];
      if (!m) continue;
      var kind = String(m.kind || '').toLowerCase();
      if (kind === 'wildlife') {
        var sp = String(m.species || m.name || '').toLowerCase();
        var file = FOLLOWER_BACK_BY_SPECIES[sp];
        if (file) return { file: file, key: sp };
      } else if (kind === 'bondkin') {
        var bl = String(m.bloodlineId || m.bloodline || '').toLowerCase();
        var bfile = FOLLOWER_BACK_BY_BLOODLINE[bl];
        if (bfile) return { file: bfile, key: bl };
      }
    }
    return null;
  }
  /* V107 FOLLOWERS: park the follower beside the player after a
   * map change (teleport or door). It never walks through a door:
   * it pauses during the transition and reappears beside the
   * player on the new map. Behind the player first, then the two
   * sides, then the front; the first walkable tile with no NPC on
   * it wins, and the behind tile wins anyway when none qualifies,
   * so it always lands somewhere. */
  /* V111 F-B9: the "behind tile wins anyway" fallback parked the
   * follower on a solid tile whenever all four neighbours failed
   * the first pass: a signpost at the west dock, water at a pier.
   * The fallback now prefers any walkable neighbour even when an
   * NPC stands on it (the follower is paint-only and never blocks,
   * so stacking on an NPC for one step beats standing on water),
   * and only if no neighbour at all is walkable does it search the
   * 8-neighbourhood for a walkable tile. The behind tile is taken
   * only when the player is fully walled in, which no live map
   * allows. */
  /* V113 F-113-01: a follower tile must be a valid follower tile,
   * not just walkable. The follower sprite is drawn 6px above its
   * tile, so on the north border strip (y 0-1) its head enters the
   * border row and it reads as standing on the roof or border
   * below it: Dreamrest (10,1) above the temple roof, Saltquay
   * (17,1) above the cottage roof. Row 1 is walkable snow and
   * grass the player can walk, so isWalkable alone cannot keep
   * the follower off it. isFollowerTile adds the strip rule, and
   * the snap searches outward by Manhattan distance for the
   * nearest valid tile instead of ever taking an invalid one.
   * When no valid tile exists nearby the follower hides
   * (placed false) rather than parking on a roof or border; the
   * trail re-snaps it the moment the player moves somewhere with
   * a valid neighbour. No live map walls the player in, so the
   * hide is a safety net, not a routine path. */
  function isFollowerTile(map, x, y) {
    if (y <= 1) return false;
    return isWalkable(map, x, y);
  }
  function followerSnapBeside() {
    var p = state.player;
    var v = DIR_VEC[p.dir] || [0, 1];
    var map = MAPS[state.mapId];
    var cands = [
      [p.x - v[0], p.y - v[1]],
      [p.x + v[1], p.y - v[0]],
      [p.x - v[1], p.y + v[0]],
      [p.x + v[0], p.y + v[1]]
    ];
    function npcOn(cx, cy) {
      for (var j = 0; j < state.npcs.length; j++) {
        if (state.npcs[j].x === cx && state.npcs[j].y === cy) return true;
      }
      return false;
    }
    var pick = null;
    var i, cx, cy;
    for (i = 0; i < cands.length; i++) {
      cx = cands[i][0]; cy = cands[i][1];
      if (!isFollowerTile(map, cx, cy)) continue;
      if (!npcOn(cx, cy)) { pick = cands[i]; break; }
    }
    if (!pick) {
      for (i = 0; i < cands.length; i++) {
        cx = cands[i][0]; cy = cands[i][1];
        if (isFollowerTile(map, cx, cy)) { pick = cands[i]; break; }
      }
    }
    if (!pick) {
      var ring = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
      for (i = 0; i < ring.length; i++) {
        cx = p.x + ring[i][0]; cy = p.y + ring[i][1];
        if (isFollowerTile(map, cx, cy)) { pick = [cx, cy]; break; }
      }
    }
    /* V113 F-113-01: widen the search by Manhattan distance until
     * a valid follower tile turns up, no-NPC tiles first, then any
     * valid tile. A teleport onto a roof tile (Dreamrest (10,2),
     * Saltquay (17,2)) leaves every neighbour invalid or solid,
     * so the old search stopped at the 8-ring and the V111
     * fallback parked the follower on the strip anyway. The
     * nearest valid tile is two tiles south, in front of the
     * building, and this search finds it. Each ring scans south
     * first, so the follower parks on the open ground in front
     * of the building, where the player walks, not tucked beside
     * it at the map edge. */
    if (!pick) {
      var d, dy, dx;
      for (d = 2; d <= 12 && !pick; d++) {
        for (dy = d; dy >= -d && !pick; dy--) {
          var adx = d - Math.abs(dy);
          var dxs = adx === 0 ? [0] : [-adx, adx];
          for (var di = 0; di < dxs.length && !pick; di++) {
            cx = p.x + dxs[di]; cy = p.y + dy;
            if (isFollowerTile(map, cx, cy) && !npcOn(cx, cy)) { pick = [cx, cy]; }
          }
        }
      }
      for (d = 2; d <= 12 && !pick; d++) {
        for (dy = d; dy >= -d && !pick; dy--) {
          var adx2 = d - Math.abs(dy);
          var dxs2 = adx2 === 0 ? [0] : [-adx2, adx2];
          for (var di2 = 0; di2 < dxs2.length && !pick; di2++) {
            cx = p.x + dxs2[di2]; cy = p.y + dy;
            if (isFollowerTile(map, cx, cy)) { pick = [cx, cy]; }
          }
        }
      }
    }
    /* V113 F-113-01: no valid tile anywhere nearby. Hide the
     * follower instead of parking it on a roof, border or solid
     * tile. updateFollower re-snaps it beside the player the
     * moment the player moves somewhere with a valid neighbour. */
    if (!pick) {
      if (state.follower) { state.follower.placed = false; }
      return;
    }
    var f = state.follower;
    if (!f) {
      f = { x: pick[0], y: pick[1], px: pick[0] * TILE, py: pick[1] * TILE, fromX: pick[0], fromY: pick[1], toX: pick[0], toY: pick[1], moving: false, moveT: 0, stepPhase: 0, placed: true };
      state.follower = f;
      return;
    }
    f.x = pick[0]; f.y = pick[1];
    f.px = pick[0] * TILE; f.py = pick[1] * TILE;
    f.fromX = pick[0]; f.fromY = pick[1]; f.toX = pick[0]; f.toY = pick[1];
    f.moving = false; f.moveT = 0; f.placed = true;
  }
  /* V112 RIDING: drop off the mount and park the follower beside
   * the player at once, so the lead monster is visible again the
   * moment the ride ends. A no-op when not riding, so a battle
   * entry on foot never yanks the follower off its trail. */
  function dismountRide() {
    if (!state.riding) { return; }
    state.riding = false;
    followerSnapBeside();
  }
  /* V112 RIDING: the mount is the same lead monster as the
   * follower, with its party member attached so mounting can
   * check it is alive. */
  function leadMountMonster() {
    var party = [];
    try { party = (typeof FED13 !== 'undefined' && FED13.state && FED13.state.party) || []; } catch (e) { party = []; }
    for (var i = 0; i < party.length; i++) {
      var m = party[i];
      if (!m) { continue; }
      var kind = String(m.kind || '').toLowerCase();
      if (kind === 'wildlife') {
        var sp = String(m.species || m.name || '').toLowerCase();
        if (FOLLOWER_BACK_BY_SPECIES[sp]) { return { member: m, file: FOLLOWER_BACK_BY_SPECIES[sp], key: sp }; }
      } else if (kind === 'bondkin') {
        var bl = String(m.bloodlineId || m.bloodline || '').toLowerCase();
        if (FOLLOWER_BACK_BY_BLOODLINE[bl]) { return { member: m, file: FOLLOWER_BACK_BY_BLOODLINE[bl], key: bl }; }
      }
    }
    return null;
  }
  /* V112 RIDING: one-line reason a mount is refused, or null when
   * the mount may go ahead. The menu is the only caller. */
  function rideRefusal() {
    if (state.mode !== 'field' && state.mode !== 'menu') { return 'You cannot mount here.'; }
    if (INTERIOR_MAPS[state.mapId]) { return 'There is no room to ride indoors.'; }
    if (state.roadWalk) { return 'The road walk leads on foot.'; }
    var lead = leadMountMonster();
    if (!lead || !lead.member || !(lead.member.hp > 0)) { return 'Your lead monster cannot carry you right now.'; }
    return null;
  }
  /* V112 RIDING: the First Ride completion count. One ridden tile
   * is one completed step while riding outdoors. The count is
   * cumulative across mounts in the session, so a forced dismount
   * at a door does not wipe progress. On the 10th tile the
   * mission completes and the Guildmaster says so. */
  function countRideTile() {
    if (!state.riding) { return; }
    var flags = (FED13.state && FED13.state.flags) || {};
    if (flags.firstRideDone) { return; }
    state.rideTiles = (state.rideTiles || 0) + 1;
    if (flags.firstRideAccepted && state.rideTiles >= 10) {
      flags.firstRideDone = true;
      flags.rideUnlocked = true;
      openDialogue([
        'Guildmaster: First Ride complete. You and your partner move as one now.',
        'Guildmaster: Ride whenever the road is open. The guild will remember this first ride.'
      ]);
    }
  }
  /* V107 FOLLOWERS: trail the player's previous tile, one step
   * behind, at the player's step pace. The target is the tile the
   * player just stepped off (player fromX/fromY), so a turn in
   * place never moves the follower and a chained walk keeps it
   * exactly one step back. A gap wider than one tile (a teleport,
   * a road walk end, a fresh party monster) snaps it beside the
   * player instead of walking across the map. Paint and position
   * only: no collision, no encounters, no talk target. */
  function updateFollower(dt) {
    /* V112 RIDING: while riding the lead monster is the mount, not
     * a trailer, so it does not trail under the player. The
     * follower is hidden and re-snaps beside the player on
     * dismount. */
    if (state.riding) { if (state.follower) { state.follower.placed = false; } return; }
    var lead = leadFollowerMonster();
    if (!lead) { if (state.follower) state.follower.placed = false; return; }
    var f = state.follower;
    if (!f || !f.placed) { followerSnapBeside(); return; }
    var p = state.player;
    var tx = p.fromX, ty = p.fromY;
    var gap = Math.abs(f.x - tx) + Math.abs(f.y - ty);
    if (gap > 1) { followerSnapBeside(); return; }
    if (f.moving) {
      f.moveT += dt;
      var stepDur = stepMs();
      var t = Math.min(1, f.moveT / stepDur);
      f.px = (f.fromX + (f.toX - f.fromX) * t) * TILE;
      f.py = (f.fromY + (f.toY - f.fromY) * t) * TILE;
      if (t >= 1) {
        f.moving = false;
        f.moveT = 0;
        f.stepPhase = (f.stepPhase || 0) + 1;
        f.px = f.toX * TILE; f.py = f.toY * TILE;
      }
      return;
    }
    /* V107 FOLLOWERS: the follower only starts a step while the
     * player is mid-step. Without this gate it chases the target
     * tile even while the player stands still, which after a map
     * load walks it onto the player's own tile (the trail origin
     * is the spawn tile there). It never moves on a turn in place. */
    /* V113 F-113-01: the trail target is the tile the player just
     * stepped off, and the player can walk the north border strip
     * (Dreamrest row 1 above the house roofs, Saltquay row 1
     * above the guild roof), so the target is sometimes a strip
     * tile. The follower holds its last valid tile instead of
     * stepping onto the strip; the gap check above re-snaps it
     * beside the player as soon as the player moves far enough
     * away, so the hold lasts at most one step. */
    if (p.moving && (f.x !== tx || f.y !== ty) && isFollowerTile(MAPS[state.mapId], tx, ty)) {
      f.fromX = f.x; f.fromY = f.y; f.toX = tx; f.toY = ty;
      f.x = tx; f.y = ty;
      f.moving = true;
      f.moveT = Math.max(0, stepMs() * 0.08);
      var te0 = Math.min(1, f.moveT / stepMs());
      f.px = (f.fromX + (f.toX - f.fromX) * te0) * TILE;
      f.py = (f.fromY + (f.toY - f.fromY) * te0) * TILE;
    }
  }

  function updatePlayer(dt) {
    var p = state.player;
    if (p.moving) {
      p.moveT += dt;
      // V94 W10: the step runs at the run duration while B is held,
      // the walk duration otherwise. V94 W8: the step advances by
      // real elapsed time; a long frame no longer stretches it.
      var stepDur = stepMs();
      var t = Math.min(1, p.moveT / stepDur);
      // V91 W2: linear step. The old gentle ease in and out made
      // every tile mushy (see the stepEase note by STEP_MS).
      var te = t;
      p.px = (p.fromX + (p.toX - p.fromX) * te) * TILE;
      p.py = (p.fromY + (p.toY - p.fromY) * te) * TILE;
      // V9-WALK: legs animate for the whole step, not one frozen pose.
      p.frame = walkCycleFrame(p.moveT, p.stepPhase % 2, stepDur);
      if (t >= 1) {
        p.moving = false;
        // V94 W8: carry leftover time into the next step instead of
        // dropping it, so a long frame chains tightly. tryStep
        // consumes the carry on the next step it starts.
        p.stepCarry = Math.max(0, p.moveT - stepDur);
        p.moveT = 0;
        p.stepPhase = (p.stepPhase || 0) + 1;
        p.px = p.toX * TILE; p.py = p.toY * TILE;
        // V9-WALK: only settle to the idle frame when no movement
        // input is left. A held key chains into the next step, and
        // the legs must not snap to standing between tiles.
        if (!state.pressDir && !heldDirection()) p.frame = 0;
        var exited = tryExit();
        /* V112 RIDING: a completed step while riding counts toward
         * the First Ride 10 tiles. Counted before the wild touch,
         * so riding into a wild still banks the tile before the
         * battle dismounts. A completion dialogue sets mode to
         * dialogue, which the touch and house checks below skip. */
        if (!exited) { countRideTile(); }
        // V18: step dust, render-only. One puff at the arrival tile,
        // born on the rAF clock, 250ms life, drawn in the tile pass.
        // Never on an exit step: the puff belongs to the old map.
        if (!exited) { spawnStepDust(p.toX, p.toY, (p.stepPhase % 2) === 1); }
        /* V41 AUDIO: a footstep on every tile step, throttled and
         * quiet by the audio module. Never on an exit step. */
        if (!exited) { owFootstep(); }
        /* V42 MAPS: a step can cross into the harbor quay, so re-pick
         * the track when the music zone changed. Same track, no-op. */
        if (!exited && state.mode === 'field') {
          var mz = musicZone();
          if (mz !== state._musicZone) { state._musicZone = mz; owMusic(); }
        }
        // Touch trigger: only when the step ends on this map in field
        // mode. A map transition or a gate dialogue skips it.
        if (!exited && state.mode === 'field') checkWildTouch();
        // V35 FIX C item 5: walking onto a stand tile facing a house
        // door enters the house at once, no A press. Skipped on an
        // exit step: the player just left a map, and the exit lands
        // facing away from the door in any case.
        if (!exited && state.mode === 'field') tryAutoEnterHouse();
        // V94 W6: stepping on the Saltquay plaza trigger tile fires
        // the pending arrival chain. Skipped on an exit step, like
        // the house entry above.
        if (!exited && state.mode === 'field') checkSaltquayArrivalTile();
      }
      return;
    }
    // A queued on-screen press steps exactly once, then clears, so a
    // tap never holds a direction. Keyboard held keys still step
    // through heldDirection when no press is queued.
    // V9-WALK: standing still always shows the idle frame. A step
    // that ends while a key is held keeps its step pose, and if the
    // key is lifted in the gap before the next step starts, nothing
    // would otherwise reset the pose, so the sprite would stand
    // frozen mid-stride. This line closes that gap.
    if (!state.pressDir && !heldDirection()) p.frame = 0;
    var dir = null;
    var fromPress = false;
    if (state.pressDir) { dir = state.pressDir; state.pressDir = null; fromPress = true; }
    else dir = heldDirection();
    /* V203 TAP GUARD: at most one new field step starts per rAF
     * callback. A long frame burns up to 250ms in substeps with no
     * input event able to interleave, so a 70ms tap whose release
     * queued behind rendering used to chain a second tile before
     * pointerup/keyup dispatched (play hour Dec 16: touch tap 2
     * tiles 3/4 dirs). The chain now waits one callback, the
     * release lands first, and a tap is exactly one tile. A real
     * hold chains next callback, about 16ms later. */
    if (dir && stepStartFrame === loopFrame) {
      /* V205: a queued tap requeued by the fade gate was consumed
       * again in the same frame's second substep and nulled here
       * with pressDir already clear, losing the tap (play hour
       * Dec 16 05:45, 1/14). Requeue it; pressDir is one step. */
      if (fromPress) state.pressDir = dir;
      dir = null;
    }
    else if (dir) { stepStartFrame = loopFrame; }
    /* V203 TAP REPEAT DELAY: a held direction that already started
     * a step this press cannot chain until the press is 180ms old,
     * Pokemon tap-versus-hold. A 70ms tap then has a 110ms margin
     * for its release to dispatch before any chain can start, on
     * top of the one-step-per-callback guard above. First step of
     * every press stays instant; a hold chains at 180ms, then at
     * normal step pace. */
    if (dir && !fromPress) {
      /* V204: heldStepped is marked when a step actually starts
       * (tryStep success below) and heldSince restamps then, so the
       * 180ms window anchors to first step start. Anchored to
       * keydown, any fade-in or load delay over 30ms erased the
       * post-step margin and a tap chained a second tile before its
       * release dispatched (play hour Dec 16 03:45, first tap after
       * interior teleport). Marking here also consumed the flag on
       * presses the fade gate then dropped. */
      var pressAge = (state.heldSince && state.heldSince[dir]) ? Date.now() - state.heldSince[dir] : 9999;
      var repeatMs = (state.heldRepeat && state.heldRepeat[dir]) || 180; /* V205 */
      if (state.heldStepped && state.heldStepped[dir] && pressAge < repeatMs) dir = null;
    }
    // V94 W8: a stale step carry dies with the idle moment. Only a
    // step chained in the same frame may spend it.
    if (!dir) { p.stepCarry = 0; }
    if (dir) {
      // V94 W5: hold input until the map fade-in passes 50 percent.
      // A step pressed while the screen is still mostly black is
      // dropped, never queued, so the player never walks blind.
      if (mapFadeInP() < 0.5) { p.stepCarry = 0; if (fromPress) state.pressDir = dir; return; } /* V203 queued tap survives fade-in */
      // Standing on an exit tile and pressing toward the exit is a
      // real attempt to pass the gate, even though the wall beyond
      // blocks a step: the north exit tile (9, 1) on the road has a
      // wall at (9, 0), so without this the sealed gate could never
      // be tried from the spawn tile itself. tryExit still applies
      // its direction and sealed checks, so sideways presses do not
      // fire it.
      // V129 FIX: the south row was hardcoded 13, the 15-row town
      // exit row. The 12-row interiors put their door E at row 10,
      // so standing on it and pressing down never reached tryExit
      // (tryExit itself uses rows.length - 2 since V94). A player
      // who stepped onto the door sideways could not leave by
      // pressing down. Use the same rows.length - 2 rule here.
      if (tileAt(MAPS[state.mapId], state.player.x, state.player.y) === 'E' &&
          ((state.player.y <= 1 && dir === 'up') || (state.player.y >= MAPS[state.mapId].rows.length - 2 && dir === 'down'))) {
        state.player.dir = dir;
        if (tryExit(dir)) return;
      }
      // V35 FIX C item 5: bumping a house door (a blocked step toward
      // it) enters too, so standing at the door and pressing toward
      // it works as well as walking up to it. Guild and bank doors
      // are not enterable, so a bump there still does nothing.
      if (!tryStep(dir)) {
        /* V93 W3: a blocked step starts a fresh bump pulse only when
         * the previous pulse has expired (>120ms). The old code
         * restamped bumpAt every frame while the key was held, so
         * the 1px lean never had time to play and the bump was
         * invisible. The soft thud is the existing 'hit' sfx (the
         * closest impact in the music inventory, sfx-hit.mp3),
         * fired once per pulse, never per frame. STEP_MS and the
         * linear step are untouched. */
        var bNow = state.lastT || 0;
        if (!p.bumpAt || bNow - p.bumpAt > 120) { p.bumpAt = bNow; p.bumpDir = dir; owSfx('hit'); }
        // V94 W9: a wandering NPC steps aside when pushed.
        tryNpcStepAside(dir);
        tryAutoEnterHouse();
        // V94 W11: a shut door answers a bump with one line.
        tryDoorBumpResponse(dir);
      } else {
        // A step got through, so no push is building against anyone.
        state._pushNpc = null; state._pushSince = 0;
        /* V204 TAP ANCHOR: first started step of a held press stamps
         * the repeat-delay clock. Bumps never reach here, so
         * tap-into-door behavior is unchanged. */
        if (state.held && state.held[dir] && state.heldStepped && !state.heldStepped[dir]) {
          state.heldStepped[dir] = true;
          if (state.heldSince) state.heldSince[dir] = Date.now();
          if (!state.heldRepeat) state.heldRepeat = {};
          state.heldRepeat[dir] = (state.heldFade && state.heldFade[dir]) ? 360 : 180; /* V206 fade margin */
        }
      }
    }
  }

  // V94 W9: a wandering NPC steps aside when the player pushes into
  // it. The push must last about 300ms against the same NPC and
  // direction; a tap just bumps. The NPC steps to the first free
  // adjacent tile, preferring the two sides of the push, then behind
  // itself, then forward, inside its roam patch when one fits and
  // one tile out of it when none does, never onto the player,
  // another NPC, a wild, or a road sign approach tile. It walks
  // aside on the same step fields as a roam step, so it slides
  // instead of teleporting, and its next wander brings it back
  // toward its patch. Fixed NPCs (no roam patch) never step aside.
  function tryNpcStepAside(dir) {
    var p = state.player;
    var v = DIR_VEC[dir];
    var nx = p.x + v[0], ny = p.y + v[1];
    var npc = null;
    for (var i = 0; i < state.npcs.length; i++) {
      if (state.npcs[i].x === nx && state.npcs[i].y === ny) { npc = state.npcs[i]; break; }
    }
    if (!npc || npc.moving || !npc.roam) { state._pushNpc = null; state._pushSince = 0; return false; }
    var now = state.lastT || 0;
    if (state._pushNpc !== npc || state._pushDir !== dir) {
      state._pushNpc = npc; state._pushDir = dir; state._pushSince = now;
      return false;
    }
    if (now - state._pushSince < 300) return false;
    state._pushNpc = null; state._pushSince = 0;
    var map = MAPS[state.mapId];
    var perp = (dir === 'up' || dir === 'down') ? ['left', 'right'] : ['up', 'down'];
    var opposite = { up: 'down', down: 'up', left: 'right', right: 'left' }[dir];
    var order = [perp[0], perp[1], opposite, dir];
    for (var pass = 0; pass < 2; pass++) {
      for (var oi = 0; oi < order.length; oi++) {
        var dv = DIR_VEC[order[oi]];
        var sx = npc.x + dv[0], sy = npc.y + dv[1];
        var inRoam = (sx >= npc.roam.x0 && sx <= npc.roam.x1 && sy >= npc.roam.y0 && sy <= npc.roam.y1);
        if (pass === 0 && !inRoam) continue;
        if (!isWalkable(map, sx, sy)) continue;
        if (wildBlockedTile(state.mapId, sx, sy)) continue;
        if (sx === p.x && sy === p.y) continue;
        var free = true;
        for (var j = 0; j < state.npcs.length; j++) {
          if (state.npcs[j] !== npc && state.npcs[j].x === sx && state.npcs[j].y === sy) free = false;
        }
        for (var wi = 0; wi < state.wild.length; wi++) {
          if (state.wild[wi].x === sx && state.wild[wi].y === sy) free = false;
        }
        if (!free) continue;
        npc.dir = order[oi]; npc.fromX = npc.x; npc.fromY = npc.y;
        npc.toX = sx; npc.toY = sy; npc.x = sx; npc.y = sy;
        npc.moving = true; npc.moveT = 0; npc.frame = 1;
        npc.wanderT = 2000 + Math.random() * 3500;
        return true;
      }
    }
    return false;
  }

  // V94 W11: a shut door answers a bump with one line instead of
  // silence. Temple doors are shut; other non-enterable house doors
  // are locked. Story doors (guild, bank, market, school) keep their
  // A-to-enter flow and stay silent on a bump. One line per door per
  // 1.5s, so holding the key does not spam the dialogue.
  var DOOR_BUMP_LINES = {
    temple: 'The temple doors are shut.',
    house: 'Locked.'
  };
  function tryDoorBumpResponse(dir) {
    if (state.mode !== 'field') return false;
    var p = state.player;
    var v = DIR_VEC[dir];
    var fx = p.x + v[0], fy = p.y + v[1];
    var b = buildingAt(state.mapId, fx, fy) || fedMarketCounter(state.mapId, fx, fy, p.dir); /* V211 counter */
    if (!b || INTERIORS[b.scene]) return false;
    if (b.kind !== 'temple' && b.kind !== 'house') return false;
    var door = buildingDoorTile(state.mapId, fx, fy);
    if (fx !== door.x || fy !== door.y) return false;
    var line = DOOR_BUMP_LINES[b.kind];
    if (!line) return false;
    var now = Date.now();
    if (state._doorLineAt && now - state._doorLineAt < 1500) return false;
    state._doorLineAt = now;
    openDialogue([line]);
    return true;
  }

  // ADV-WILD PATCH: touch encounter. Runs once, on arrival on a wild
  // tile. A battlable Wildlife starts the 1v1 card battle at once.
  // A friendly Wisp opens the friendly encounter instead. Standing
  // still on a wild tile never retriggers it.
  function checkWildTouch() {
    if (state.mode !== 'field') return false;
    var p = state.player;
    for (var i = 0; i < state.wild.length; i++) {
      var w = state.wild[i];
      if (w.x === p.x && w.y === p.y) {
        if (w.kind === 'friendly' || w.species === 'Wisp') {
          startFriendlyEncounter(w);
        } else {
          startWildBattle(w);
        }
        return true;
      }
    }
    return false;
  }

  // V68 SIGN APPROACH: the Pilgrim Road sign at (3,9) is read from
  // the stands (4,9) facing left and (3,8) facing down. Road wilds
  // wandered onto both stands, so interact() met the wild prompt
  // instead of the sign (v63 issue #17: three live attempts, all
  // eaten by the Whelp). No wild steps onto the sign tile or either
  // stand, in the wander step or the un-stack step-aside. The
  // (2,9) probe stand is a wall tile no wild can reach, but it is
  // listed too so the set is the whole approach, not a guess. Spawn
  // w5 moves off the (3,8) stand to (2,8) in the same west grass
  // patch, so no road wild starts on a stand either.
  var ROAD_SIGN_APPROACH = { 'road:2,9': true, 'road:3,8': true, 'road:3,9': true, 'road:4,9': true };
  function wildBlockedTile(mapId, x, y) {
    return !!ROAD_SIGN_APPROACH[mapId + ':' + x + ',' + y];
  }

  function wanderNpc(n, dt) {
    if (n.moving) {
      n.moveT += dt;
      var t = Math.min(1, n.moveT / STEP_MS);
      var te = t; // V91 W2: linear step, no ease
      n.px = (n.fromX + (n.toX - n.fromX) * te) * TILE;
      n.py = (n.fromY + (n.toY - n.fromY) * te) * TILE;
      n.frame = walkCycleFrame(n.moveT, (n.stepPhase || 0) % 2);
      if (t >= 1) { n.moving = false; n.px = n.toX * TILE; n.py = n.toY * TILE; n.frame = 0; n.stepPhase = (n.stepPhase || 0) + 1; }
      return;
    }
    n.wanderT -= dt;
    if (n.wanderT > 0) return;
    n.wanderT = 2000 + Math.random() * 3500;
    var dir = DIR_NAMES[Math.floor(Math.random() * 4)];
    var v = DIR_VEC[dir];
    var nx = n.x + v[0], ny = n.y + v[1];
    var map = MAPS[state.mapId];
    if (n.roam && (nx < n.roam.x0 || nx > n.roam.x1 || ny < n.roam.y0 || ny > n.roam.y1)) return;
    if (!isWalkable(map, nx, ny)) return;
    if (nx === state.player.x && ny === state.player.y) return;
    for (var i = 0; i < state.npcs.length; i++) {
      if (state.npcs[i] !== n && state.npcs[i].x === nx && state.npcs[i].y === ny) return;
    }
    // V65 D3: never step onto a tile a wild Wildlife occupies either.
    // The wild-side guard alone still left stacked sprites: the road
    // Pilgrim town2 walked onto the Goblin w6's tile and parked there
    // (v65 follow-up: 12 overlaps in 80 road snapshots, all NPC-driven,
    // 0 wild-driven). Both directions must refuse the shared tile, or
    // the overlap just changes direction. Same skip-step pattern as
    // the NPC and player checks above, so a blocked roam step never
    // stalls the NPC.
    for (var wi = 0; wi < state.wild.length; wi++) {
      if (state.wild[wi].x === nx && state.wild[wi].y === ny) return;
    }
    n.dir = dir; n.fromX = n.x; n.fromY = n.y; n.toX = nx; n.toY = ny;
    n.x = nx; n.y = ny; n.moving = true; n.moveT = 0;
    n.frame = 1;
  }

  function wanderWild(w, dt) {
    // Wild Wildlife drift inside tall grass, slow bob, always visible.
    w.bob += dt;
    if (w.moving) {
      w.moveT += dt;
      var t = Math.min(1, w.moveT / (STEP_MS * 1.6));
      var te = t; // V91 W2: linear step, no ease
      w.px = (w.fromX + (w.toX - w.fromX) * te) * TILE;
      w.py = (w.fromY + (w.toY - w.fromY) * te) * TILE;
      w.frame = walkCycleFrame(w.moveT, (w.stepPhase || 0) % 2);
      if (t >= 1) { w.moving = false; w.px = w.toX * TILE; w.py = w.toY * TILE; w.frame = 0; w.stepPhase = (w.stepPhase || 0) + 1; }
      return;
    }
    // V43 FIXES: a wild that starts a tick already stacked on
    // another wild steps aside to the first free adjacent walkable
    // tile (within 2 of home, never onto the player), instead of
    // wandering on top of it and hiding one sprite.
    if (!w.moving) {
      for (var si = 0; si < state.wild.length; si++) {
        if (state.wild[si] !== w && state.wild[si].x === w.x && state.wild[si].y === w.y) {
          var sMap = MAPS[state.mapId];
          for (var di = 0; di < 4; di++) {
            var dv = DIR_VEC[DIR_NAMES[di]];
            var sx2 = w.x + dv[0], sy2 = w.y + dv[1];
            if (!isWalkable(sMap, sx2, sy2)) continue;
            // V68 SIGN APPROACH: never step aside onto the road sign
            // approach tiles either.
            if (wildBlockedTile(state.mapId, sx2, sy2)) continue;
            if (sx2 === state.player.x && sy2 === state.player.y) continue;
            if (Math.abs(sx2 - w.homeX) + Math.abs(sy2 - w.homeY) > 2 && tileAt(sMap, sx2, sy2) !== 'g') continue;
            var free = true;
            for (var sj = 0; sj < state.wild.length; sj++) {
              if (state.wild[sj] !== w && state.wild[sj].x === sx2 && state.wild[sj].y === sy2) free = false;
            }
            // V142 FIXES: the step-aside tile must not leave this
            // wild same-row adjacent to another wild either. Two
            // wilds one tile apart on the same row put their
            // ~2-tile-wide nameplates on the same line, and the
            // V78 B8 hide rule then drops one label entirely
            // (v142 chain: Whelp Lv6 (14,7) beside Ghoul Lv6
            // (13,7) in Cragfall hid the Whelp pill). Same-row
            // means same y and |dx| <= 1, checked against every
            // other wild including the one this wild is stacked on.
            for (var sa = 0; sa < state.wild.length; sa++) {
              if (state.wild[sa] !== w && state.wild[sa].y === sy2 && Math.abs(state.wild[sa].x - sx2) <= 1) free = false;
            }
            // V65 D3: never step aside onto an NPC's tile either.
            for (var sn = 0; sn < state.npcs.length; sn++) {
              if (state.npcs[sn].x === sx2 && state.npcs[sn].y === sy2) free = false;
            }
            if (!free) continue;
            w.dir = DIR_NAMES[di]; w.fromX = w.x; w.fromY = w.y; w.toX = sx2; w.toY = sy2;
            w.x = sx2; w.y = sy2; w.moving = true; w.moveT = 0; w.frame = 1; w.hopAt = state.lastT || 0;
            return;
          }
          break;
        }
      }
    }
    w.wanderT -= dt;
    if (w.wanderT > 0) return;
    w.wanderT = 2500 + Math.random() * 3000;
    var dir = DIR_NAMES[Math.floor(Math.random() * 4)];
    var v = DIR_VEC[dir];
    var nx = w.x + v[0], ny = w.y + v[1];
    var map = MAPS[state.mapId];
    // Wild Wildlife stay near tall grass, within 2 tiles of home.
    if (tileAt(map, nx, ny) !== 'g' && Math.abs(nx - w.homeX) + Math.abs(ny - w.homeY) > 2) return;
    if (!isWalkable(map, nx, ny)) return;
    // V68 SIGN APPROACH: never wander onto the road sign approach
    // tiles (the sign tile and its stands).
    if (wildBlockedTile(state.mapId, nx, ny)) return;
    if (nx === state.player.x && ny === state.player.y) return;
    // V43 FIXES: never step onto a tile another wild occupies.
    for (var wi = 0; wi < state.wild.length; wi++) {
      if (state.wild[wi] !== w && state.wild[wi].x === nx && state.wild[wi].y === ny) return;
    }
    // V142 FIXES: never step into same-row adjacency with another
    // wild either (same y, |dx| <= 1). The V43 tile check above
    // only refused the occupied tile, so a wild could wander to
    // the tile beside its neighbour and the two nameplates
    // collided on one line (v142 chain: Whelp Lv6 stepped from
    // (13,6) to (14,7) beside Ghoul Lv6 (13,7); the V78 B8 hide
    // rule then dropped the Whelp pill). Every other guard above
    // is unchanged: walkability, wildBlockedTile, player tile,
    // NPC tile and the home-range rule all still apply first.
    for (var wi2 = 0; wi2 < state.wild.length; wi2++) {
      if (state.wild[wi2] !== w && state.wild[wi2].y === ny && Math.abs(state.wild[wi2].x - nx) <= 1) return;
    }
    // V65 D3: never step onto a tile an NPC currently occupies
    // (current position covers fixed stands, which is where the
    // NPC sprite is). A wild Whelp once wandered onto Warden
    // Wren Hallowlight's tile in Cragfall and stacked sprites.
    for (var ni = 0; ni < state.npcs.length; ni++) {
      if (state.npcs[ni].x === nx && state.npcs[ni].y === ny) return;
    }
    w.dir = dir; w.fromX = w.x; w.fromY = w.y; w.toX = nx; w.toY = ny;
    w.x = nx; w.y = ny; w.moving = true; w.moveT = 0;
    w.frame = 1;
  }

  function update(dt) {
    if (state.mode === 'transition') {
      var tr = state._mapTrans;
      if (tr && Date.now() - tr.start >= 250) {
        var tTo = tr.to, tSp = tr.spawn;
        state._mapTrans = null;
        loadMap(tTo, tSp);
      }
      return;
    }
    if (state.mode === 'cinematic') return;
    if (state.mode === 'roadwalk') { updateRoadWalk(dt); return; }
    if (state.mode === 'menu' || state.mode === 'grimoire' || state.mode === 'equipment' || state.mode === 'realmmap') {
      // D-pad buttons only set held dirs, so step the cursor here once
      // per press, the same fix as the keyboard branch above.
      // V27: use heldDirection so last-pressed-wins applies here too.
      var navDir = heldDirection();
      if (navDir === 'up' || navDir === 'down') {
        if (!state.menuNavLatch) {
          state.menuNavLatch = true;
          if (state.mode === 'menu') state.menuIndex = (state.menuIndex + (navDir === 'up' ? visibleMenuItems().length - 1 : 1)) % visibleMenuItems().length;
          else if (state.mode === 'equipment') equipMove(navDir === 'up' ? -1 : 1);
          /* V118 REALM MAP: held Up/Down steps the walker one
           * section, or the engagement cursor while the box is
           * open. The latch makes a hold step once, like the menu. */
          else if (state.mode === 'realmmap') {
            if (state.realmEngage) { state.realmEngage.sel = (state.realmEngage.sel + 1) % 2; }
            else realmStep(navDir);
          }
          else grimoireMove(navDir === 'up' ? -1 : 1);
        }
      } else if ((navDir === 'left' || navDir === 'right') && state.mode === 'equipment') {
        if (!state.menuNavLatch) {
          state.menuNavLatch = true;
          equipCatMove(navDir === 'left' ? -1 : 1);
        }
      } else if ((navDir === 'left' || navDir === 'right') && state.mode === 'realmmap') {
        if (!state.menuNavLatch) {
          state.menuNavLatch = true;
          if (!state.realmEngage) realmStep(navDir);
        }
      } else { state.menuNavLatch = false; }
    }
    if (state.mode === 'field') updatePlayer(dt);
    for (var i = 0; i < state.npcs.length; i++) wanderNpc(state.npcs[i], dt);
    for (var j = 0; j < state.wild.length; j++) wanderWild(state.wild[j], dt);
    /* V107 FOLLOWERS: trail after the player moves. Skipped by the
     * early returns above during cinematics, road walks and map
     * transitions, so the follower pauses there and reappears
     * beside the player on the next map load. */
    updateFollower(dt);
  }

  // Rendering.
  function camera() {
    var p = state.player;
    var maxX = MAPS[state.mapId].rows[0].length * TILE - VIEW_W;
    var maxY = MAPS[state.mapId].rows.length * TILE - VIEW_H;
    /* V93 W4: the 6px look-ahead is a persistent value, not a snap.
     * While walking it chases its target at 0.45/frame, so it tracks
     * a turn at once; once the player stops it eases out over
     * ~150ms (half-life 50ms, time-based so the rate holds at any
     * frame rate) instead of snapping off and letting the camera
     * slide after the feet stop. */
    var leadTX = 0, leadTY = 0;
    if (p.moving) {
      var lv = DIR_VEC[p.dir] || [0, 0];
      leadTX = lv[0] * 6; leadTY = lv[1] * 6;
    }
    var leadNow = state.lastT || 0;
    var leadPrevT = state._leadT || leadNow;
    var leadDt = Math.max(0, Math.min(100, leadNow - leadPrevT));
    state._leadT = leadNow;
    var leadX = state._leadX || 0, leadY = state._leadY || 0;
    if (p.moving) {
      leadX += (leadTX - leadX) * 0.45; leadY += (leadTY - leadY) * 0.45;
    } else {
      var leadDecay = Math.pow(0.5, leadDt / 50);
      leadX *= leadDecay; leadY *= leadDecay;
      if (Math.abs(leadX) < 0.25) leadX = 0;
      if (Math.abs(leadY) < 0.25) leadY = 0;
    }
    state._leadX = leadX; state._leadY = leadY;
    var cx = Math.max(0, Math.min(maxX, Math.round(p.px + TILE / 2 - VIEW_W / 2 + leadX)));
    /* V119 BORDER TREES: the ov3 frame overlay covers the top 8px
     * of the viewport, exactly the top half of the border-tree
     * row, so the row's distinguishing silhouettes never showed
     * and only the similar canopy bases did. The camera may now
     * rest at -8 at the north edge, so the full border row sits
     * below the frame strip. The row above (y -1) draws as border
     * trees per V24 D6 and stays under the frame; interiors are
     * unaffected (maxY 0 clamps cy to 0). */
    var cy = Math.max(-8, Math.min(maxY, Math.round(p.py + TILE / 2 - VIEW_H / 2 + leadY)));
    /* V43 ANIM (139): the camera used to snap to the player pixel
     * every frame, so each tile step jerked the whole view. The
     * target is now smoothed toward the player at 0.45 per frame
     * (V93 W4, was 0.25: the view lagged up to a full tile behind
     * and slid for 7 frames after stopping), with a 6 px look
     * ahead in the walking direction, so the view glides instead
     * of stepping. The 24 px road walk south lead stays, and the
     * Cragfall glimpse pan now eases in and out on a sine over
     * 1200 ms instead of jumping 40 px for 800 ms and snapping
     * back. The camera snaps once per map load. */
    if (state.mode === 'roadwalk') {
      cy = Math.max(0, Math.min(maxY, cy + 24));
      var w = state.roadWalk;
      if (w && w.glimpseAt) {
        var gElapsed = Date.now() - w.glimpseAt;
        if (gElapsed < 1200) {
          cy = Math.max(0, Math.min(maxY, cy + Math.round(40 * Math.sin(Math.PI * gElapsed / 1200))));
        }
      }
    }
    if (state._camX == null || state._camY == null) { state._camX = cx; state._camY = cy; }
    else { state._camX += (cx - state._camX) * 0.45; state._camY += (cy - state._camY) * 0.45; }
    /* V111 F-B3: the smoothed camera lags a step behind a fast walk
     * to a map edge, so the player sprite slides half off the
     * viewport before the camera catches up. Clamp the smoothed
     * position into the band that keeps the whole 20px sprite, rim
     * included, on screen: left edge px-camX-3, right edge
     * px-camX+19, top py-camY-7, bottom py-camY+15. A settled
     * camera already sits inside the band, so this is a no-op
     * except during the lag; it never fights the smoothing, it only
     * stops the sprite from being cut at an edge. */
    state._camX = Math.max(0, Math.min(maxX, Math.max(state._camX, p.px - 237), Math.min(state._camX, p.px - 3)));
    // V119 BORDER TREES: the smoothed Y clamp follows the -8 north
    // rest above, so the camera can settle at -8 instead of being
    // snapped back to 0 at the map's top edge.
    state._camY = Math.max(-8, Math.min(maxY, Math.max(state._camY, p.py - 177), Math.min(state._camY, p.py - 7)));
    return { x: Math.round(state._camX), y: Math.round(state._camY) };
  }

  // V94 D10/D11 OUTLINE: a 1px contrasting rim around field actors so
  // the pale player reads on snow and dark wilds read on grass. The
  // rim is a tinted copy of the sprite frame (source-in fill), drawn
  // 1px out on all four sides under the real frame. Cached per
  // sheet/dir/frame/color; built lazily, so a missing sheet costs
  // nothing and a sheet that never loads draws no rim.
  var outlineCache = {};
  function spriteOutline(sheet, dir, frame, color) {
    if (typeof document === 'undefined') return null;
    var key = sheet + '|' + dir + '|' + frame + '|' + color;
    if (outlineCache[key]) return outlineCache[key];
    var img = images[sheet];
    if (!img || !img.complete || !img.naturalWidth) return null;
    var col = frame % 4, row = DIR[dir] || 0;
    var c = document.createElement('canvas');
    c.width = FRAME; c.height = FRAME;
    var g = c.getContext('2d');
    g.drawImage(img, col * FRAME, row * FRAME, FRAME, FRAME, 0, 0, FRAME, FRAME);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, FRAME, FRAME);
    outlineCache[key] = c;
    return c;
  }
  // V94 D11: one rim colour per wild species, picked to separate it
  // from the ground it walks on: dark rims on bright creatures,
  // cream rims on dark ones.
  var WILD_OUTLINE = {
    slime: '#14532a', goblin: '#14532a', whelp: '#5c2a10',
    mandragora: '#3a2a4a', ghoul: '#f5f0dc', puk: '#f5f0dc', wisp: '#f5f0dc'
  };
  // V94 D10: one strong colour accent per NPC, so each reads as a
  // distinct person at 16px. Named NPCs get a fixed accent; generic
  // townsfolk cycle scarf/hat/apron in six bright colours by id hash,
  // so two townsfolk standing together never share an accent.
  var NPC_ACCENT_COLORS = ['#d83838', '#2fae8f', '#e8862a', '#7a4fd0', '#2f6fd0', '#e8c838'];
  function npcAccentFor(n) {
    if (n.id === 'rival') return { kind: 'scarf', color: '#d83838' };
    if (n.id === 'bram' || n.id === 'bram2') return { kind: 'scarf', color: '#c22a2a' };
    if (n.id === 'mirelle' || n.id === 'mirelle2') return { kind: 'hat', color: '#e8c838' };
    if (n.id === 'wren' || n.id === 'wrenDream') return { kind: 'scarf', color: '#2fae8f' };
    if (n.id === 'broker') return { kind: 'apron', color: '#7a4fd0' };
    if (n.id === 'netmender') return { kind: 'apron', color: '#e8862a' };
    if (n.id === 'fisher') return { kind: 'scarf', color: '#2f6fd0' };
    if (n.id === 'townDream2') return { kind: 'hat', color: '#7a4fd0' };
    var h = 0;
    var s = String(n.id || n.sheet || '');
    for (var i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) % 997; }
    var kinds = ['scarf', 'hat', 'apron'];
    return { kind: kinds[h % 3], color: NPC_ACCENT_COLORS[h % NPC_ACCENT_COLORS.length] };
  }
  function drawSprite(ctx, sheet, dir, frame, sx, sy, bob, scale, lean, outline, strongShadow) {
    var img = images[sheet];
    // V35 FIX C item 4: every field actor draws at 0.625 (20px) so
    // the player, NPCs and wild Wildlife share one world scale.
    // The old V32 note claimed wild shared the player scale; the
    // player and NPCs were still 32px then. Feet stay on the same
    // baseline, centered on the tile.
    var sc = (typeof scale === 'number') ? scale : 1;
    var size = Math.round(FRAME * sc);
    var dx = sx + TILE / 2 - size / 2 + (lean || 0);
    var dy = sy + TILE - 2 - size + (bob || 0);
    drawShadow(ctx, sx + TILE / 2, sy + TILE + 2, (bob || 0) < 0 ? 0.8 : 1);
    // V94 D10/D11: a wider, stronger ground shadow under the player
    // and wilds, so they sit on the ground instead of floating on
    // pale snow or flat grass. NPCs keep the single shadow; their
    // fix is the accent below.
    if (strongShadow) {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.ellipse(sx + TILE / 2, sy + TILE + 2, 10, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (img) {
      var col = frame % 4;
      var row = DIR[dir] || 0;
      // V94 D10/D11: the rim goes under the real frame, 1px out on
      // all four sides, so the sprite keeps its own art and gains
      // a readable edge on any ground.
      if (outline) {
        var oc = spriteOutline(sheet, dir, frame, outline);
        if (oc) {
          ctx.drawImage(oc, dx - 1, dy, size, size);
          ctx.drawImage(oc, dx + 1, dy, size, size);
          ctx.drawImage(oc, dx, dy - 1, size, size);
          ctx.drawImage(oc, dx, dy + 1, size, size);
        }
      }
      ctx.drawImage(img, col * FRAME, row * FRAME, FRAME, FRAME, dx, dy, size, size);
      return;
    }
    /* v13: no fallback chibi. Every ow_ sheet exists; a missing sheet
     * draws nothing but its shadow. */
  }

  function drawShadow(ctx, cx, cy, scale) {
    var s = (typeof scale === 'number') ? scale : 1;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 7 * s, 3 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // OV6 tileset ground rendering. Every map cell resolves to one
  // 16x16 tile sliced from a tileset sheet, never to a flat scene
  // picture and never to a random crop of scene art. Neighbor
  // auto-tiling: path and water cells pick edge and corner tiles by
  // which orthogonal neighbors are grass, with diagonal grass as a
  // fallback for corners. Grass varies deterministically by position
  // so the meadow is not one flat tile.
  function tileHash(x, y) {
    var h = (x * 7 + y * 13 + x * y * 3) % 10;
    return h < 0 ? h + 10 : h;
  }
  function isGrassChar(ch) { return ch === ',' || ch === 'g'; }
  // drawTileBase is now the tileset slicer: one 16x16 cell from a
  // sheet, drawn at TILE size. Returns false when the sheet has not
  // loaded yet, so the caller can fall back to a flat fill.
  function drawTileBase(ctx, sheet, index, sx, sy) {
    var img = ov3Image(sheet);
    if (!ov3Ready(img)) return false;
    var col = index % 4, row = Math.floor(index / 4);
    ctx.drawImage(img, col * 16, row * 16, 16, 16, sx, sy, TILE, TILE);
    return true;
  }
  // V57 BORDER TREES: the V52 1-2px accents were invisible at play
  // scale, so border rows still read as cloned round blobs. This
  // painter repaints the whole border-tree tile: flat ground first
  // (grass #56a850, the nature sheet background, or snow #eaf3fc),
  // then one of four distinct silhouettes, so neighbouring border
  // trees never share an outline. Variant 0 tall pine (apex at the
  // tile top), 1 wide oak on grass / wide pine on snow, 2 lean
  // (canopy drifts right, trunk slants), 3 sapling (short, small
  // canopy). jx is the per-tile horizontal jitter, -2 to +2, so the
  // trunks do not line up in a row. Border tiles only: the caller
  // guards on true border coordinates, so interior wall tiles keep
  // their base art.
  function paintBorderTree(ctx, sx, sy, variant, jx, snow) {
    var bg = snow ? '#eaf3fc' : '#56a850';
    var dark = '#266e2c', mid = '#348c38', lite = '#5cb85c', deep = '#1f5c26';
    var trunk = '#603e1e';
    // V74 BORDER TREES: the V60 value families still left the four
    // silhouettes reading as the same green triangle at play scale,
    // because the frame covers the top half of the border row and
    // only the bottom half shows: every variant ended in the same
    // wide canopy base and centered trunk. The families are pushed
    // further apart, and the BOTTOM half now differs per variant:
    // tall pine narrows to a point, oak ends round with a thick
    // trunk, lean slants to one side, sapling is small and bright,
    // and a fifth form, the trunkless shrub, is a low wide mound.
    // Neighbouring border tiles always take different variants (the
    // caller keys off an explicit table now, not a period-4 hash),
    // so the treeline varies in shape and value too.
    if (variant === 0) { dark = '#17451c'; mid = '#256b2e'; lite = '#4c9a5f'; deep = '#0e2c12'; }
    else if (variant === 1) { dark = '#2e7d32'; mid = '#43a047'; lite = '#81c784'; deep = '#1b5e20'; }
    else if (variant === 2) { dark = '#17452a'; mid = '#256b3a'; lite = '#4c9a5f'; deep = '#0e2c1a'; }
    else if (variant === 3) { dark = '#43a047'; mid = '#66bb6a'; lite = '#a5d6a7'; deep = '#2e7d32'; }
    else if (variant === 4) { dark = '#2a6b32'; mid = '#3d8b40'; lite = '#7cbf7c'; deep = '#1e4d24'; }
    else if (variant === 5) { dark = '#5a7d2e'; mid = '#7ba23e'; lite = '#b5cf7a'; deep = '#3d5c1e'; }
    else if (variant === 7) { dark = '#5f97cc'; mid = '#7fb0dd'; lite = '#cfe0f2'; deep = '#3f6ea8'; }
    else { dark = '#b85a72'; mid = '#d97b92'; lite = '#f2b8c6'; deep = '#8a3a52'; }
    // V150 DREAMREST PINES: snow border trees kept the grass-green
    // variant palettes, so Dreamrest read as green pines on snow
    // with only the frost variant pale. Every snow variant now
    // takes a frost-blue family (shade still varies by variant, so
    // silhouettes and values stay distinct), like a Pokemon snow
    // route treeline. Blossom pink never reaches snow (Dreamrest
    // converts it to frost), so variant 6 is left alone.
    if (snow && variant !== 6) {
      /* V167 PINES (audit part03 #5): frost-blue families made
       * the treeline pale triangles on white. Snow pines are now
       * dark teal-green cores with snow-white lite tops, the
       * dark value that makes a snow town read. Shade still
       * varies by variant. */
      if (variant === 0) { dark = '#1f4a3a'; mid = '#2a5c46'; lite = '#eaf3fc'; deep = '#143528'; }
      else if (variant === 1) { dark = '#24543e'; mid = '#31684c'; lite = '#f2f8fe'; deep = '#183c2c'; }
      else if (variant === 2) { dark = '#1c4636'; mid = '#285a44'; lite = '#e2eef8'; deep = '#122e22'; }
      else if (variant === 3) { dark = '#2a5c46'; mid = '#3a7054'; lite = '#ffffff'; deep = '#1c4030'; }
      else if (variant === 4) { dark = '#22503c'; mid = '#2e6248'; lite = '#eaf3fc'; deep = '#16382a'; }
      else if (variant === 5) { dark = '#2e6248'; mid = '#40765a'; lite = '#f2f8fe'; deep = '#1f4632'; }
      else if (variant === 7) { dark = '#1f4a3a'; mid = '#2a5c46'; lite = '#eaf3fc'; deep = '#143528'; }
    }
    ctx.fillStyle = bg;
    ctx.fillRect(sx, sy, TILE, TILE);
    var cx = 8 + jx;
    function row(y, x0, x1, color) {
      ctx.fillStyle = color;
      ctx.fillRect(sx + x0, sy + y, x1 - x0 + 1, 1);
    }
    if (variant === 0) {
      // Tall pine: stepped tiers, apex at the tile top, base narrows
      // to a point so the bottom half reads pointed, not flat.
      var tiers0 = [[0, 7, 8], [1, 6, 9], [2, 6, 9], [3, 5, 10], [4, 5, 10], [5, 4, 11], [6, 4, 11], [7, 3, 12], [8, 3, 12], [9, 3, 12], [10, 4, 11], [11, 5, 10]];
      for (var ti0 = 0; ti0 < tiers0.length; ti0++) {
        var tr0 = tiers0[ti0];
        row(tr0[0], cx - 8 + tr0[1], cx - 8 + tr0[2], tr0[0] <= 2 ? lite : dark);
        row(tr0[0], cx, cx - 8 + tr0[2], tr0[0] <= 2 ? lite : mid);
      }
      ctx.fillStyle = trunk;
      ctx.fillRect(sx + cx - 1, sy + 12, 2, 4);
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.fillRect(sx + cx - 1, sy, 2, 1);
      ctx.fillRect(sx + cx - 2, sy + 2, 1, 1);
      ctx.fillRect(sx + cx + 1, sy + 2, 1, 1);
    } else if (variant === 1) {
      if (snow) {
        // Wide pine: broad tiers, canopy widest at mid height, base
        // narrows to a point like the tall pine.
        var tiers1 = [[2, 6, 9], [3, 5, 10], [4, 4, 11], [5, 4, 11], [6, 3, 12], [7, 3, 12], [8, 3, 12], [9, 3, 12], [10, 4, 11], [11, 5, 10]];
        for (var ti1 = 0; ti1 < tiers1.length; ti1++) {
          var tr1 = tiers1[ti1];
          row(tr1[0], cx - 8 + tr1[1], cx - 8 + tr1[2], tr1[0] <= 3 ? lite : dark);
          row(tr1[0], cx, cx - 8 + tr1[2], tr1[0] <= 3 ? lite : mid);
        }
        ctx.fillStyle = trunk;
        ctx.fillRect(sx + cx - 1, sy + 12, 2, 4);
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.fillRect(sx + cx - 2, sy + 2, 4, 1);
        ctx.fillRect(sx + cx - 3, sy + 4, 1, 1);
        ctx.fillRect(sx + cx + 2, sy + 4, 1, 1);
      } else {
        // Wide oak: round canopy, light top-left, dark bottom, thick
        // trunk. The canopy ends round at row 10, the trunk is 3
        // wide, so the bottom half reads round and heavy, not pointed.
        // V102 SHADE: half the oaks (jx < 0) take a gold-green leaf
        // family instead of the base green, so two neighbouring oaks
        // never share one shade even when the shape repeats.
        var oak = [[2, 5, 10], [3, 3, 12], [4, 2, 13], [5, 2, 13], [6, 1, 14], [7, 1, 14], [8, 2, 13], [9, 3, 12], [10, 4, 11]];
        var oakGold = jx < 0;
        for (var oi = 0; oi < oak.length; oi++) {
          var orow = oak[oi];
          var ocol = orow[0] <= 4 ? (oakGold ? '#c2d67a' : lite) : (orow[0] >= 9 ? (oakGold ? '#4a5c16' : deep) : (oakGold ? '#8aa832' : mid));
          row(orow[0], cx - 8 + orow[1], cx - 8 + orow[2], ocol);
        }
        ctx.fillStyle = '#2a6b32';
        ctx.fillRect(sx + cx - 7, sy + 6, 2, 2);
        ctx.fillStyle = '#7cbf7c';
        ctx.fillRect(sx + cx - 4, sy + 3, 2, 1);
        ctx.fillRect(sx + cx + 1, sy + 4, 2, 1);
        ctx.fillStyle = trunk;
        ctx.fillRect(sx + cx - 1, sy + 11, 3, 5);
      }
    } else if (variant === 2) {
      // Lean: canopy drifts right, trunk slants right, base slants
      // with it so the bottom half reads diagonal, not level.
      var tiers2 = [[1, 7, 9], [2, 7, 10], [3, 6, 10], [4, 6, 11], [5, 5, 11], [6, 5, 12], [7, 4, 12], [8, 4, 13], [9, 4, 13], [10, 4, 13], [11, 5, 14]];
      for (var ti2 = 0; ti2 < tiers2.length; ti2++) {
        var tr2 = tiers2[ti2];
        row(tr2[0], cx - 8 + tr2[1], cx - 8 + tr2[2], tr2[0] <= 2 ? lite : dark);
        row(tr2[0], cx, cx - 8 + tr2[2], tr2[0] <= 2 ? lite : mid);
      }
      ctx.fillStyle = trunk;
      ctx.fillRect(sx + cx, sy + 12, 2, 2);
      ctx.fillRect(sx + cx + 1, sy + 14, 2, 2);
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.fillRect(sx + cx - 1, sy + 1, 2, 1);
    } else if (variant === 3) {
      // Sapling: short, small canopy, thin trunk, one sprout. The
      // canopy is half the width of the others, so the bottom half
      // reads small and bright with background showing around it.
      var tiers3 = [[8, 6, 9], [9, 5, 10], [10, 5, 10], [11, 6, 9]];
      for (var ti3 = 0; ti3 < tiers3.length; ti3++) {
        var tr3 = tiers3[ti3];
        row(tr3[0], cx - 8 + tr3[1], cx - 8 + tr3[2], tr3[0] <= 8 ? lite : mid);
        row(tr3[0], cx, cx - 8 + tr3[2], tr3[0] <= 8 ? lite : dark);
      }
      ctx.fillStyle = trunk;
      ctx.fillRect(sx + cx, sy + 12, 1, 4);
      ctx.fillStyle = mid;
      ctx.fillRect(sx + cx + 2, sy + 9, 2, 1);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillRect(sx + cx - 1, sy + 8, 2, 1);
    } else if (variant === 5) {
      // V102 BIRCH: narrow pale yellow-green canopy, tall white
      // trunk with dark marks, so it reads as a different species
      // at a glance, not a recolour. On snow it carries white
      // flecks on the canopy.
      var birch = [[3, 6, 9], [4, 5, 10], [5, 5, 10], [6, 4, 11], [7, 4, 11], [8, 5, 10], [9, 6, 9]];
      for (var bi5 = 0; bi5 < birch.length; bi5++) {
        var brow5 = birch[bi5];
        var bcol5 = brow5[0] <= 4 ? lite : (brow5[0] >= 8 ? deep : mid);
        row(brow5[0], cx - 8 + brow5[1], cx - 8 + brow5[2], bcol5);
      }
      ctx.fillStyle = '#e8e4d8';
      ctx.fillRect(sx + cx - 1, sy + 10, 2, 6);
      ctx.fillStyle = '#3a3a3a';
      ctx.fillRect(sx + cx - 1, sy + 12, 2, 1);
      ctx.fillRect(sx + cx, sy + 14, 1, 1);
      if (snow) {
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.fillRect(sx + cx - 2, sy + 3, 3, 1);
        ctx.fillRect(sx + cx + 1, sy + 5, 2, 1);
      }
    } else if (variant === 6) {
      // V102 BLOSSOM: round canopy like the oak but pink, with
      // white blossom flecks, on a dark trunk. The pink reads at a
      // glance against the green treeline. On snow it carries a
      // white cap.
      // V128 A-04: the V127 three shapes differed by a few pixels
      // and still read as one pink lollipop at play scale. The
      // shapes are now far apart in proportion, not just in shade:
      // a tall narrow spire (jx < 0), a big round globe (jx 0),
      // and a low wide two-lobed spreader (jx > 0). The bottom
      // half differs too, so the shapes still read apart where
      // the border row is cut by the screen edge. Each shape keeps
      // its own pink shade and fleck spots.
      // V130 A-04: the globe and the spreader still read as the
      // same round lollipop at play scale: both round canopies
      // ~10px wide with the same pink. The shapes are pushed
      // further apart in HEIGHT and TINT now, not just width: the
      // globe is the big one, nearly full tile, tall with a deep
      // pink; the spreader sits low with a deep 4px notch between
      // its lobes and a pale pink; the spire stays tall and
      // narrow. The three read apart at a glance.
      if (jx < 0) {
        // Spire: narrow tall pink column, pointed top, short trunk.
        var spire = [[0, 7, 8], [1, 6, 9], [2, 6, 9], [3, 5, 10], [4, 5, 10], [5, 5, 10], [6, 5, 10], [7, 5, 10], [8, 6, 9], [9, 6, 9], [10, 6, 9], [11, 7, 8]];
        for (var bi6a = 0; bi6a < spire.length; bi6a++) {
          var brow6a = spire[bi6a];
          row(brow6a[0], cx - 8 + brow6a[1], cx - 8 + brow6a[2], brow6a[0] <= 2 ? '#f2b8c6' : (brow6a[0] >= 9 ? '#8a3a52' : '#d97b92'));
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx + cx - 3, sy + 2, 2, 1);
        ctx.fillRect(sx + cx + 1, sy + 5, 2, 1);
        ctx.fillRect(sx + cx - 2, sy + 8, 2, 1);
        ctx.fillStyle = '#4a3018';
        ctx.fillRect(sx + cx - 1, sy + 12, 2, 4);
      } else if (jx === 0) {
        // Globe: the big one, nearly full tile, widest and tallest
        // of the three, deep pink with a light top, forked trunk.
        var globe = [[0, 6, 9], [1, 4, 11], [2, 3, 12], [3, 2, 13], [4, 1, 14], [5, 0, 15], [6, 0, 15], [7, 1, 14], [8, 2, 13], [9, 4, 11], [10, 6, 9]];
        for (var bi6b = 0; bi6b < globe.length; bi6b++) {
          var brow6b = globe[bi6b];
          row(brow6b[0], cx - 8 + brow6b[1], cx - 8 + brow6b[2], brow6b[0] <= 2 ? '#e89aae' : (brow6b[0] >= 9 ? '#7a3048' : '#c25a78'));
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx + cx - 5, sy + 3, 2, 1);
        ctx.fillRect(sx + cx + 2, sy + 5, 2, 1);
        ctx.fillRect(sx + cx - 1, sy + 7, 2, 1);
        ctx.fillStyle = '#4a3018';
        ctx.fillRect(sx + cx - 2, sy + 11, 1, 2);
        ctx.fillRect(sx + cx + 1, sy + 11, 1, 2);
        ctx.fillRect(sx + cx - 1, sy + 13, 2, 3);
      } else {
        // Spreader: low wide canopy in two lobes with a deep notch
        // at the top centre, pale pink, leaning trunk. The canopy
        // sits low, so it reads as a mound, not a lollipop, and
        // the notch reads at play scale.
        var spread = [[6, 2, 5], [6, 10, 13], [7, 1, 5], [7, 10, 13], [8, 1, 13], [9, 1, 13], [10, 2, 13], [11, 2, 12], [12, 3, 12], [13, 5, 10]];
        for (var bi6c = 0; bi6c < spread.length; bi6c++) {
          var brow6c = spread[bi6c];
          row(brow6c[0], cx - 8 + brow6c[1], cx - 8 + brow6c[2], brow6c[0] <= 7 ? '#f6cdd8' : (brow6c[0] >= 12 ? '#8a3a52' : '#e89aae'));
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx + cx - 5, sy + 8, 2, 1);
        ctx.fillRect(sx + cx + 3, sy + 9, 2, 1);
        ctx.fillRect(sx + cx - 1, sy + 11, 2, 1);
        ctx.fillStyle = '#4a3018';
        ctx.fillRect(sx + cx + 1, sy + 14, 2, 2);
      }
      if (snow) {
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.fillRect(sx + cx - 4, sy + 2, 8, 1);
      }
    } else if (variant === 7) {
      // V128 A-06 FROST PINE: a tall narrow pine in frost colours,
      // not green and never pink, so the Dreamrest border reads as
      // a snow treeline. Same stepped tiers as the tall pine but
      // paler and narrower, with a heavy snow cap on the apex and
      // flecks down the tiers, so it reads frosted at a glance.
      var frost = [[0, 7, 8], [1, 7, 8], [2, 6, 9], [3, 6, 9], [4, 5, 10], [5, 5, 10], [6, 4, 11], [7, 4, 11], [8, 3, 12], [9, 3, 12], [10, 4, 11], [11, 5, 10]];
      for (var bi7 = 0; bi7 < frost.length; bi7++) {
        var brow7 = frost[bi7];
        var bcol7 = brow7[0] <= 2 ? '#e8f2fb' : (brow7[0] >= 9 ? deep : mid);
        row(brow7[0], cx - 8 + brow7[1], cx - 8 + brow7[2], bcol7);
        row(brow7[0], cx, cx - 8 + brow7[2], brow7[0] <= 2 ? '#ffffff' : dark);
      }
      ctx.fillStyle = '#4a3018';
      ctx.fillRect(sx + cx - 1, sy + 12, 2, 4);
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.fillRect(sx + cx - 1, sy, 2, 1);
      ctx.fillRect(sx + cx - 2, sy + 2, 1, 1);
      ctx.fillRect(sx + cx + 1, sy + 2, 1, 1);
      ctx.fillRect(sx + cx - 2, sy + 5, 2, 1);
      ctx.fillRect(sx + cx + 1, sy + 8, 2, 1);
    } else {
      // Shrub: low wide mound, no trunk, light top and dark base
      // with a ground shadow, so a border bush never reads as a
      // small tree. On snow it carries a white cap.
      var bush = [[9, 3, 12], [10, 2, 13], [11, 1, 14], [12, 2, 13], [13, 3, 12]];
      for (var bi = 0; bi < bush.length; bi++) {
        var brow = bush[bi];
        var bcol = brow[0] <= 9 ? lite : (brow[0] >= 13 ? deep : mid);
        row(brow[0], cx - 8 + brow[1], cx - 8 + brow[2], bcol);
      }
      ctx.fillStyle = deep;
      ctx.fillRect(sx + cx - 5, sy + 14, 10, 1);
      if (snow) {
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.fillRect(sx + cx - 4, sy + 9, 8, 1);
      }
    }
  }
  function pathTileIndex(map, x, y, snow) {
    var gU = isGrassChar(tileAt(map, x, y - 1));
    var gD = isGrassChar(tileAt(map, x, y + 1));
    var gL = isGrassChar(tileAt(map, x - 1, y));
    var gR = isGrassChar(tileAt(map, x + 1, y));
    if (snow) {
      // V20 SNOW BLEND: cell 9 is snow over path, so a path tile
      // with snow meadow above gets the blend instead of plain
      // snow; the center stays cell 2. Cell 3 stays the plain
      // snow field tile and is never a path tile now. Cells 0, 3
      // and 5 are untouched by this change.
      return gU ? 9 : 2;
    }
    if (gU && gL) return 9;
    if (gU && gR) return 10;
    if (gD && gL) return 11;
    if (gD && gR) return 12;
    // V20 VERGE PATH: a straight path with grass on both sides
    // takes the verge-blend cell 15 (worn track with grassy
    // verges) instead of the plain straight 7. Reaching here
    // with grass left and right means no grass above or below
    // (the corner checks above already fired for those), so this
    // is a vertical straight only; horizontal straights still
    // take 5 and 6 below.
    if (gL && gR) return 15;
    if (gU) return 5;
    if (gD) return 6;
    // V21 WORN EDGE: a straight path edge no longer repeats one cell
    // down the whole run. A left edge takes the top-left corner (9)
    // or bottom-left corner (11) on two bands, so the grass bites
    // into the dirt at intervals; same mirrored on the right (10,
    // 12). Corners keep grass on the edge side, so the path stays
    // readable and the edge reads worn, not broken. The bands key
    // off (x + 2y) % 5, not tileHash: tileHash is constant down
    // column x9, so a hash rule would never fire on the road's
    // right edge.
    var ev = (x + 2 * y) % 5;
    if (gL) {
      if (ev === 0) return 9;
      if (ev === 3) return 11;
      return 7;
    }
    if (gR) {
      if (ev === 1) return 10;
      if (ev === 4) return 12;
      return 8;
    }
    if (isGrassChar(tileAt(map, x - 1, y - 1))) return 9;
    if (isGrassChar(tileAt(map, x + 1, y - 1))) return 10;
    if (isGrassChar(tileAt(map, x - 1, y + 1))) return 11;
    if (isGrassChar(tileAt(map, x + 1, y + 1))) return 12;
    return 4;
  }
  function waterTile(mapId, map, x, y) {
    var gU = isGrassChar(tileAt(map, x, y - 1));
    var gD = isGrassChar(tileAt(map, x, y + 1));
    var gL = isGrassChar(tileAt(map, x - 1, y));
    var gR = isGrassChar(tileAt(map, x + 1, y));
    if (mapId === 'dreamrest') {
      // V24 D5: a pond tile with snow above takes the snow-bank
      // shore edge. V30: nature cell 1 is a grass-bank shore for
      // the road pond, so it cannot render on snow; the Dreamrest
      // top edge takes the snow drift (snow 11) instead. The rest
      // vary across the four redrawn ice variants by (x + 2y) % 4,
      // not tileHash: tileHash is constant down a column (row 1
      // ponds all hash 3), so a hash rule would put every variant
      // pond on one cell and the ponds would stay one flat slab.
      // V36: the drift rule only fires when the tile below is also
      // water, so it can no longer eat a whole one-row pond. Cell 11
      // is redrawn as a frozen shore with a blue ice lip, not plain
      // snow, so a drift top row still reads as ice edge.
      // V66 DREAMREST PONDS: the (x+2y)%4 rotation included snow 7,
      // deep open water, so a frozen pond read as flat blue squares
      // among pale ice. The pond is now uniformly pale ice (4/5/0),
      // and every edge tile gets a frozen rim: 11 where the shore
      // lip faces the water below, 12 (wind ripple) on the other
      // edges, so the pond meets the snow field with a drifted rim
      // instead of a hard line.
      // V68 POND CONTRAST (v67 freeroam F-01): the V66 rotation left
      // the deep ice cell 7 out, so every interior tile was pale
      // (#e6f1fb to #cfe4f6) against near-white snow and the ponds
      // read as snow at a glance. The interior now rotates over the
      // deep cell 7 twice, mid 5 once and pale 4 once, so a frozen
      // pool reads as a pool. Cell 0 (palest, snow-white) leaves the
      // rotation. Rim (11/12) and the V67 seam rule are untouched:
      // the repaint branch already handles index 7, and the seam
      // still runs only on edges facing non-ice.
      // V69 F-03 ROUND 2 (v69-v2-freeroam2 regression): the round-1 fix
      // changed this rim from cell 12 to cell 0, claiming cell 12 art
      // averages near-white. That is wrong: the V68 repaint branch in
      // drawTile governs the rendered rim color, NOT the raw tile art.
      // Cell 12 repaints to #6f9fd4 vivid mid-deep blue with a white
      // ripple; cell 0 repaints to #e6f1fb near-white. The round-1 change
      // therefore inverted its own intent and the ponds read MORE as
      // snow. Rim is back on cell 12. Do not change this to cell 0 again.
      // Top shore lip (11) untouched.
      if (gU && tileAt(map, x, y + 1) === '~') return { sheet: TILE_SHEETS.snow, index: 11 };
      if (tileAt(map, x - 1, y) !== '~' || tileAt(map, x + 1, y) !== '~' || tileAt(map, x, y + 1) !== '~') {
        return { sheet: TILE_SHEETS.snow, index: 12 };
      }
      var pv = (x + 2 * y) % 4;
      return { sheet: TILE_SHEETS.snow, index: pv === 0 ? 7 : pv === 1 ? 5 : pv === 2 ? 7 : 4 };
    }
    if (mapId === 'saltquay' && gU) {
      // Harbor water under grass: dock edge, planks meeting water.
      return { sheet: TILE_SHEETS.snow, index: 10 };
    }
    if (mapId === 'saltquay') {
      // V11: the harbor runs the whole south edge under the
      // boardwalk. Planks above mean a dock edge; anything else
      // above is open harbor water, with a sparkle variant.
      // V20 FOAM EDGE: water directly under a boardwalk pier
      // varies between the dock edge (8, planks over water) and
      // the foam edge (12, foam lapping the pier) by hash, so
      // the three pier bases are not identical.
      // V30 SHORE: water with land above it (the row 11 dirt quay)
      // takes the foam edge (sqDecor 12) instead of open water,
      // so the harbor meets the quay on foam, not a razor line.
      // Only row 13 water has water above it, so only row 13
      // stays open harbor water.
      if (tileAt(map, x, y - 1) === 'w') {
        return { sheet: TILE_SHEETS.sqDecor, index: tileHash(x, y) < 5 ? 8 : 12 };
      }
      if (tileAt(map, x, y - 1) !== '~') {
        return { sheet: TILE_SHEETS.sqDecor, index: 12 };
      }
      return tileHash(x, y) < 3
        ? { sheet: TILE_SHEETS.nature, index: 0 }
        : { sheet: TILE_SHEETS.sqDecor, index: 9 };
    }
    if (gU && gL) return { sheet: TILE_SHEETS.nature, index: 5 };
    if (gU && gR) return { sheet: TILE_SHEETS.nature, index: 6 };
    // V30 SHORE: the bottom corners used to return nature 7/8, but
    // 7 is the two-rock cluster and 8 is a tree cell, not water;
    // a pond corner would have rendered as rocks/a tree in the
    // water. Bottom corners take the redrawn grass-bottom shore
    // (nature 2, water + foam + sand bank) instead. No live pond
    // fires these branches today (gU fires first), but they are
    // correct now if a pond ever does.
    if (gD && gL) return { sheet: TILE_SHEETS.nature, index: 2 };
    if (gD && gR) return { sheet: TILE_SHEETS.nature, index: 2 };
    if (gU) return { sheet: TILE_SHEETS.nature, index: 1 };
    if (gD) return { sheet: TILE_SHEETS.nature, index: 2 };
    if (gL) return { sheet: TILE_SHEETS.nature, index: 3 };
    if (gR) return { sheet: TILE_SHEETS.nature, index: 4 };
    if (isGrassChar(tileAt(map, x - 1, y - 1))) return { sheet: TILE_SHEETS.nature, index: 5 };
    if (isGrassChar(tileAt(map, x + 1, y - 1))) return { sheet: TILE_SHEETS.nature, index: 6 };
    if (isGrassChar(tileAt(map, x - 1, y + 1))) return { sheet: TILE_SHEETS.nature, index: 2 };
    if (isGrassChar(tileAt(map, x + 1, y + 1))) return { sheet: TILE_SHEETS.nature, index: 2 };
    // V30 POND: the interior fallback was ground 15, which is the
    // dirt verge-path cell, not water; a big pond interior would
    // have rendered as dirt. Interior water is the redrawn water
    // sparkle (nature 0, depth variation) now.
    return { sheet: TILE_SHEETS.nature, index: 0 };
  }
  // V18 BUILDINGS: the two Gatehollow houses and the Dreamrest
  // temple get distinct identities from existing cells only. The
  // schoolhouse (block origin x11) gets a gold roof and a signpost
  // cell on its wall; Home (origin x2) keeps its red roof with a
  // chimney on the roof end and timber framing on the wall. The
  // Dreamrest temple (G block, origin x8) gets a gold roof and
  // timber columns on both wall ends, and the east Dreamrest house
  // gets a blue roof so the north row is not three copies. Door
  // column 1 and window column 2 never move.
  // V43 B25 SNOW ROOFS: tile_buildings.png cells 3, 4, 5 (blue slate)
  // are now snow-capped, so BOTH Dreamrest houses take the blue roof
  // base 3, not just the east one. The temple keeps gold: gold is
  // shared with the Gatehollow schoolhouse and Cragfall M blocks,
  // so snowing it would snow those too.
  function buildingTile(map, ch, x, y, mapId) {
    // Each block is 4 wide x 2 tall. Find the block origin by
    // scanning left and up while the same char continues.
    var lx = x;
    while (lx > 0 && tileAt(map, lx - 1, y) === ch) lx--;
    var ty = y;
    while (ty > 0 && tileAt(map, x, ty - 1) === ch) ty--;
    var col = x - lx, row = y - ty;
    var isSchool = mapId === 'gatehollow' && ch === 'H' && lx === 11;
    var isHome = mapId === 'gatehollow' && ch === 'H' && lx === 2;
    var isTemple = mapId === 'dreamrest' && ch === 'G';
    var isDreamHouse = mapId === 'dreamrest' && ch === 'H';
    if (row === 0) {
      if (isHome && col === 3) return { sheet: TILE_SHEETS.buildings, index: 13 };
      var base = ch === 'B' ? 3 : ch === 'M' ? 6 : 0;
      if (isSchool || isTemple) base = 6;
      else if (isDreamHouse) base = 3;
      return { sheet: TILE_SHEETS.buildings, index: base + (col === 0 ? 0 : col === 3 ? 2 : 1) };
    }
    if (col === 1) return { sheet: TILE_SHEETS.buildings, index: 11 };
    if (col === 2) return { sheet: TILE_SHEETS.buildings, index: 10 };
    if (isSchool && col === 3) return { sheet: TILE_SHEETS.buildings, index: 15 };
    if (isHome && col === 0) return { sheet: TILE_SHEETS.buildings, index: 12 };
    if (isTemple && (col === 0 || col === 3)) return { sheet: TILE_SHEETS.buildings, index: 12 };
    return { sheet: TILE_SHEETS.buildings, index: 9 };
  }
  // V11 SALTQUAY: plaza cobble edges. A cobble tile picks an edge
  // or corner tile when a grass, dirt or sand tile touches it on
  // that side, so the plaza reads as laid stone with a finished
  // border instead of a square cut. Interior tiles vary by hash.
  function cobbleTileIndex(map, x, y) {
    var edge = function (ch) { return ch === ',' || ch === 'g' || ch === '.' || ch === 'a'; };
    var eU = edge(tileAt(map, x, y - 1));
    var eD = edge(tileAt(map, x, y + 1));
    var eL = edge(tileAt(map, x - 1, y));
    var eR = edge(tileAt(map, x + 1, y));
    if (eU && eL) return 12;
    if (eU && eR) return 13;
    if (eD && eL) return 14;
    if (eD && eR) return 15;
    if (eU) return 10;
    if (eD) return 11;
    // V30 COBBLES: cells 0/1/2 now share one stone grid geometry
    // (same stone positions, same mortar, mid-gray tones), so the
    // alternation reads as laid stone, not a checkerboard. Spread
    // evenly by (x + 2y), which varies down a column where tileHash
    // does not.
    // V47 CRACK RARITY: the crack cell (2) ran on a third of the
    // plaza, so its diagonal crack repeated as a black worm on
    // every third tile. It now fires only on the hash-8 band
    // (about one tile in ten); the rest alternate warm (0) and
    // mossy (1) by (x + 2y), so the plaza reads as worn stone
    // with the odd cracked flag, not a crack pattern.
    // V52 COBBLES: the warm/mossy alternation still read as one
    // monotone gray at play scale because (x + 2y) % 2 is a strict
    // checkerboard and the two cells were too close in value. The
    // cells are redrawn with clearly different values now (warm
    // light, mossy mid, dark slate), and the rotation keys off
    // (x*3 + y*5 + (x*y)%7) % 5, which varies down a column as
    // well as across a row, so no checkerboard forms: roughly
    // three warm flags to two mossy ones, crack still hash-8 only.
    if (tileHash(x, y) === 8) return 2;
    return (x * 3 + y * 5 + ((x * y) % 7)) % 5 < 3 ? 0 : 1;
  }
  // V11 SALTQUAY: buildings from the sq roofs and walls sheets.
  // Same 4 wide x 2 tall blocks and the same column logic as the
  // generic sheet: roof row is left, middle, middle, right with a
  // chimney (guild, bank, house) or a flag (market); wall row is
  // plain, door, lit window, sign for guild, bank and house, and
  // lamp post, counter, goods, lamp post for the market stall.
  function buildingTileSaltquay(map, ch, x, y) {
    var lx = x;
    while (lx > 0 && tileAt(map, lx - 1, y) === ch) lx--;
    var ty = y;
    while (ty > 0 && tileAt(map, x, ty - 1) === ch) ty--;
    var col = x - lx, row = y - ty;
    var base = ch === 'B' ? 4 : ch === 'M' ? 8 : ch === 'H' ? 12 : 0;
    if (row === 0) {
      return { sheet: TILE_SHEETS.sqRoofs, index: base + (col === 0 ? 0 : col === 3 ? 3 : col === 1 ? 1 : 2) };
    }
    if (ch === 'M') {
      // V19 MARKET GOODS, corrected by the art worker: the audit's
      // cell numbering was off by one. Cell 8 is plain vertical
      // brown planks, not goods; cell 10 is two framed pictures and
      // cell 11 is the single framed yellow rectangle. The real
      // colourful-boxes goods cell is 9, already used as col 1, so
      // col 2 maps to base + 1 as well. Never map anything to 8.
      // Lamp, goods, goods, lamp.
      return { sheet: TILE_SHEETS.sqWalls, index: base + (col === 0 ? 3 : col === 1 ? 1 : col === 2 ? 1 : 3) };
    }
    return { sheet: TILE_SHEETS.sqWalls, index: base + (col === 0 ? 0 : col === 1 ? 2 : col === 2 ? 1 : 3) };
  }
  // V11 SALTQUAY: is this tile the wall row of a building block,
  // and which column of the block is it. Used by the evening light
  // passes: only wall-row windows glow, and only wall-row tiles get
  // the old generic light rect on other maps.
  function buildingBlockPos(map, ch, x, y) {
    var lx = x;
    while (lx > 0 && tileAt(map, lx - 1, y) === ch) lx--;
    var ty = y;
    while (ty > 0 && tileAt(map, x, ty - 1) === ch) ty--;
    return { col: x - lx, row: y - ty, ox: lx, oy: ty };
  }
  // V25 GROUNDED DECOR: the sqDecor lamp, flower bed, crate and
  // barrel cells all carry a grass green background baked into the
  // art. That is correct on a grass verge, but the Saltquay lamps
  // stand on the dirt plaza street and in the harbor water row, the
  // Gatehollow and Saltquay flower beds stand on dirt, and the two
  // east Saltquay crates stand on the dirt street edge. On those
  // tiles the grass square floats on dirt or water (measured: a
  // Saltquay lamp tile is 193 of 256 px flat grass green, a flower
  // bed 125, a crate 156, against 0 on the dirt next door). For the
  // tiles named here resolveTile returns the ground tile instead of
  // the grass backed cell, and drawTile paints the decor back on
  // top procedurally, the same overlay pattern as the signpost
  // board. Tiles not named here keep their art cell exactly as
  // before: the Saltquay flower bed at (2,9) sits in the grass
  // verge, the road crates and the Saltquay crates at (17,6) and
  // (17,7) sit on grass, and the Dreamrest lamp keeps its snow art.
  function dirtDecorGround(mapId, map, ch, x, y) {
    var h = tileHash(x, y);
    // V43 FIXES: lamps on the grass maps (Gatehollow, road,
    // Cragfall) stand on meadow grass, not snow. The old generic
    // L route returned the snow lamp cell (snow 14, pale snow
    // background), which read as an opaque white square on green
    // grass. Returning a grass ground cell here lets the drawTile
    // lamp overlay paint the same procedural lamp on top of grass,
    // the way Saltquay lamps already stand on dirt. Dreamrest
    // keeps its snow art cell and never reaches this branch.
    if (ch === 'L' && (mapId === 'gatehollow' || mapId === 'road' || mapId === 'cragfall')) {
      // V96 NIT-01: Gatehollow grass is one uniform base tone now,
      // so a lamp there stands on the plain cell, never the dark
      // cell the old rotation could pick. Road and Cragfall keep
      // the rotation; their grass is not repainted.
      if (mapId === 'gatehollow') return { sheet: TILE_SHEETS.ground, index: 0 };
      var gvL = (x + 2 * y) % 3;
      return { sheet: TILE_SHEETS.ground, index: gvL === 0 ? 0 : gvL === 1 ? 2 : 3 };
    }
    // Saltquay lamps: a lamp in the harbor row stands on the
    // boardwalk over water; a lamp anywhere else in Saltquay
    // stands on the dirt street.
    if (mapId === 'saltquay' && ch === 'L') {
      if (tileAt(map, x, y + 1) === '~') return { sheet: TILE_SHEETS.sqDecor, index: 8 };
      return { sheet: TILE_SHEETS.sqGround, index: h < 5 ? 3 : 4 };
    }
    // Flower beds planted on dirt: Gatehollow house-front beds (2,4)
    // and (14,4), road shrine and standing-stone beds (1,3), (6,9)
    // and (8,9), Saltquay street beds (1,4), (17,4) and (18,4).
    if (ch === 'F' && ((mapId === 'gatehollow' && ((x === 2 && y === 4) || (x === 14 && y === 4))) ||
        (mapId === 'road' && ((x === 1 && y === 3) || (x === 6 && y === 9) || (x === 8 && y === 9))) ||
        (mapId === 'saltquay' && ((x === 1 && y === 4) || (x === 17 && y === 4) || (x === 18 && y === 4))))) {
      if (mapId === 'gatehollow' || mapId === 'road') {
        return { sheet: TILE_SHEETS.ground, index: pathTileIndex(map, x, y, false) };
      }
      return { sheet: TILE_SHEETS.sqGround, index: h < 5 ? 3 : 4 };
    }
    // East Saltquay crates on the dirt street edge: the barrel at
    // (17,5) and the crate at (18,5). V96 plaza corners: the new
    // crates at (16,5), (15,8) and (2,8) join them, so every plaza
    // crate stands on dirt with the procedural crate overlay, never
    // the grass-backed art cell.
    if (mapId === 'saltquay' && ch === 'C' && ((x === 17 && y === 5) || (x === 18 && y === 5) ||
        (x === 16 && y === 5) || (x === 15 && y === 8) || (x === 2 && y === 8))) {
      return { sheet: TILE_SHEETS.sqGround, index: h < 5 ? 3 : 4 };
    }
    return null;
  }
  function resolveTile(mapId, map, x, y) {
    var ch = tileAt(map, x, y);
    var h = tileHash(x, y);
    // V43 B18 TEMPLE STEPS: the path tile directly in front of the
    // Dreamrest temple door (9,4) takes the snow-dusted stone steps
    // cell, tile_sq_walls.png index 8. That cell is structurally
    // spare (buildingTileSaltquay never returns it), so no Saltquay
    // render changes. Position-keyed, same style as the flower-bed
    // special cases. The tile stays '.', so the door approach and
    // the temple door dialogue are untouched.
    if (mapId === 'dreamrest' && x === 9 && y === 4) {
      return { sheet: TILE_SHEETS.sqWalls, index: 8 };
    }
    // V11 HOUSES: interiors draw from their own tileset
    // (tile_interior.png): wood plank floors, woven rug, timber
    // walls, lit window, fireplace, table, chair, bed, stove, shelf,
    // door threshold, wall lantern, crate. The same chars mean other
    // things outdoors, so this branch only runs on interior maps.
    if (INTERIOR_MAPS[mapId]) {
      // V43 FIXES: index 3 is the repainted timber wall (pale cream
      // plaster with dark timber beams). It used to be the cream
      // 4-pane window cell, so every wall and every out-of-bounds
      // tile drew as a window. W keeps the curtained window at
      // index 4, so no window is lost.
      // V64 INTERIORS: the wall varies by position so the band
      // stops reading as a checkerboard. Top rows take the
      // beam-topped cell 16, the bottom row the railed cell 17,
      // the side columns the posted cell 18. Cell 3 stays the
      // fallback, including for out-of-bounds tiles, which tileAt
      // reports as '#'.
      // V94 INTERIORS FIX: the wall rows are the map's own first
      // two and last rows, not hardcoded 14/19. The 20x15 towns
      // keep their old cells; the 12-row interiors take the
      // railed cell on their last row and the posted cell on
      // their own side columns.
      if (ch === '#') {
        if (y === 0 || y === 1) return { sheet: TILE_SHEETS.interior, index: 16 };
        if (y === map.rows.length - 1) return { sheet: TILE_SHEETS.interior, index: 17 };
        if (x === 0 || x === map.rows[0].length - 1) return { sheet: TILE_SHEETS.interior, index: 18 };
        return { sheet: TILE_SHEETS.interior, index: 3 };
      }
      // V20 FLOORBOARD VARIANT (F16): cell 9 is the floorboard
      // variant with a knot/gap (the stove moved to the fireplace
      // cell 5 below), so the floor rotates across three cells and
      // the 64 percent single-cell floor breaks up. Cell 15 stays
      // the framed picture by recorded decision and is untouched.
      // V47 FIXES FLOORS: all three floor cells (0, 1, 9) are now
      // quiet horizontal wood planks, not brick courses. The old
      // brick art is what made every interior read as a brick wall
      // laid flat; the per-room tint wash in drawTile still tells
      // the rooms apart.
      if (ch === '.') return { sheet: TILE_SHEETS.interior, index: h % 3 === 0 ? 0 : h % 3 === 1 ? 1 : 9 };
      // V19 PER-ROOM PALETTE: interior cell 15 stays the framed
      // picture (art-worker decision), so no per-room rug split can
      // use it. The rug keeps its shared cell (index 2); the
      // per-room rug color is painted in drawTile (V70 FIX 2),
      // and the rooms are told apart by that color plus the
      // floor tint wash in drawTile.
      // V22 FLOOR MAT: interior cell 15 is the woven floor mat.
      // The cell was the framed picture, 0-use in code (no branch
      // ever returned interior index 15), so repurposing it costs
      // nothing visible. Cell 9 stays the floorboard variant: it
      // is live on a third of all floor tiles (h % 3 == 2) and the
      // stove already shares the fireplace cell 5, so redrawing
      // cell 9 would change a third of every floor. The mat is
      // walkable: 'o' is not in SOLID, same as the rug.
      if (ch === 'o') return { sheet: TILE_SHEETS.interior, index: 15 };
      if (ch === 'R') return { sheet: TILE_SHEETS.interior, index: 2 };
      if (ch === 'J') return { sheet: TILE_SHEETS.interior, index: 13 };
      if (ch === 'W') return { sheet: TILE_SHEETS.interior, index: 4 };
      if (ch === 'F') return { sheet: TILE_SHEETS.interior, index: 5 };
      if (ch === 'T') return { sheet: TILE_SHEETS.interior, index: 6 };
      if (ch === 'C') return { sheet: TILE_SHEETS.interior, index: 7 };
      if (ch === 'B') return { sheet: TILE_SHEETS.interior, index: 8 };
      // V20 STOVE SHARES FIREPLACE: cell 9 is a floorboard variant
      // now, so the cottage stove (K) shares the fireplace cell 5;
      // both are hearth fixtures. The steam overlay in drawTile
      // still keys off the K char, so the kettle steam stays.
      if (ch === 'K') return { sheet: TILE_SHEETS.interior, index: 5 };
      if (ch === 'S') return { sheet: TILE_SHEETS.interior, index: 10 };
      if (ch === 'E') return { sheet: TILE_SHEETS.interior, index: 11 };
      if (ch === 'L') return { sheet: TILE_SHEETS.interior, index: 12 };
      if (ch === 'D') return { sheet: TILE_SHEETS.interior, index: 14 };
      // V64 INTERIORS: new furniture cells 19-23. N/U/V already
      // mean other things outdoors, but this branch only runs on
      // interior maps, so the outdoor meanings are untouched.
      if (ch === 'N') return { sheet: TILE_SHEETS.interior, index: 19 };
      if (ch === 'U') return { sheet: TILE_SHEETS.interior, index: 20 };
      if (ch === 'V') return { sheet: TILE_SHEETS.interior, index: 21 };
      if (ch === 'X') return { sheet: TILE_SHEETS.interior, index: 22 };
      if (ch === 'Y') return { sheet: TILE_SHEETS.interior, index: 23 };
      return null;
    }
    // V11 SALTQUAY: the hometown draws from its own sheets.
    if (mapId === 'saltquay') {
      if (ch === ',') {
        // V18: wider verge bands, flower and tuft repeat, rare pebble.
        // V20 VERGE B: hashes 1 and 3 split between the tuft (6) and
        // the second verge grass (7) by position, and hashes 4 and 9
        // take the second verge (7), so the verge band rows 9-11 is
        // not one cell doing 48 tiles. V20 ROCK CLUSTER: the hash 8
        // rock band varies between the round boulder (15) and the
        // two-rock cluster (7); the split keys off x mod 4 because
        // the hash itself is even exactly when x and y are both even,
        // so an (x+y) parity split would never fire here.
        // V30 GRASS: the fallback band (hashes 5, 6, 7) rotates
        // across the three redrawn grass cells 0/2/3 by (x + 2y),
        // so the verge is not one tuft tile repeated edge to edge.
        if (h === 0) return { sheet: TILE_SHEETS.sqGround, index: 5 };
        if (h === 1) return { sheet: TILE_SHEETS.sqGround, index: ((x + y) % 2 === 0) ? 6 : 7 };
        if (h === 2) return { sheet: TILE_SHEETS.sqGround, index: 5 };
        if (h === 3) return { sheet: TILE_SHEETS.sqGround, index: ((x + y) % 2 === 0) ? 7 : 6 };
        if (h === 4 || h === 9) return { sheet: TILE_SHEETS.sqGround, index: 7 };
        if (h === 8) return { sheet: TILE_SHEETS.nature, index: ((x + 2 * y) % 4 === 0) ? 7 : 15 };
        var gv = (x + 2 * y) % 3;
        return { sheet: TILE_SHEETS.ground, index: gv === 0 ? 0 : gv === 1 ? 2 : 3 };
      }
      if (ch === 'g') {
        // V32: hash scatter, not (x+y) parity; the redrawn 13/14 share
        // values, so either split blends, but parity tiled visibly.
        return { sheet: TILE_SHEETS.ground, index: (tileHash(x, y) < 5) ? 13 : 14 };
      }
      if (ch === 'E') {
        // V43 FIXES: the north-exit tile is a stone threshold under
        // the gate arch, not dirt with the gold exit marker line
        // across it (that read as a lone brown plank).
        return { sheet: TILE_SHEETS.sqDecor, index: 4 };
      }
      if (ch === '.') {
        return { sheet: TILE_SHEETS.sqGround, index: h < 5 ? 3 : 4 };
      }
      if (ch === 'P') {
        return { sheet: TILE_SHEETS.sqGround, index: cobbleTileIndex(map, x, y) };
      }
      if (ch === 'w') {
        return { sheet: TILE_SHEETS.sqGround, index: tileAt(map, x, y + 1) === '~' ? 8 : 7 };
      }
      if (ch === 'a') {
        return { sheet: TILE_SHEETS.sqGround, index: 9 };
      }
      if (ch === '~') return waterTile(mapId, map, x, y);
      if (ch === 'H' || ch === 'G' || ch === 'B' || ch === 'M') {
        return buildingTileSaltquay(map, ch, x, y);
      }
      if (ch === 'F') {
        var fgSq = dirtDecorGround(mapId, map, ch, x, y);
        if (fgSq) return fgSq;
        return { sheet: TILE_SHEETS.sqDecor, index: 1 };
      }
      if (ch === 'L') {
        var lgSq = dirtDecorGround(mapId, map, ch, x, y);
        if (lgSq) return lgSq;
        return { sheet: TILE_SHEETS.sqDecor, index: 0 };
      }
      if (ch === 'S') return { sheet: TILE_SHEETS.sqDecor, index: 10 };
      if (ch === 'C') {
        var cgSq = dirtDecorGround(mapId, map, ch, x, y);
        if (cgSq) return cgSq;
        return { sheet: TILE_SHEETS.sqDecor, index: h < 4 ? 2 : h < 7 ? 3 : h < 9 ? 14 : 15 };
      }
      if (ch === 'D') {
        // V69 F-04 ROUND 2: dock decor standing IN the water row
        // (row 12, water directly below) used to take the
        // grass-background cells 11/13 by hash, so green mooring
        // posts and a brown trapdoor sat in the middle of the harbor
        // water and broke the water band from the plaza. Water-side
        // dock decor is the dock edge (sqDecor 8, planks over water)
        // instead, so the row reads as docks on water. Land-side D
        // (row 8, grass below) keeps the old 11/12/13 split.
        if (tileAt(map, x, y + 1) === '~') return { sheet: TILE_SHEETS.sqDecor, index: 8 };
        return { sheet: TILE_SHEETS.sqDecor, index: h < 4 ? 11 : h < 7 ? 12 : 13 };
      }
      if (ch === '#') {
        // North edge is a stone town wall with a gate arch over the
        // exit street; the side borders stay trees and bushes.
        // V32: y <= 0, so the camera push-up rows above the wall draw
        // as wall too, not a repeating row of tree-tops.
        if (y <= 0) {
          return { sheet: TILE_SHEETS.sqDecor, index: (x === 9 || x === 10) ? 5 : 4 };
        }
        // V42 MAPS: the bottom row is the sea edge, stone wall, never
        // a green tree or bush strip below the harbor water.
        if (y >= 14) {
          return { sheet: TILE_SHEETS.sqDecor, index: 4 };
        }
        // V33 BORDER: side borders vary tree 6, bush 7 and a
        // stray rock (nature 15) by hash, not one tree repeated.
        // V55 OVERWORLD: the V52 comment lied. The period-7 key
        // steps by 5 down a column, so its residue order is
        // 0,5,3,1,6,4,2 and the mapping put tree on 6,4,2 in a
        // row: x0 reads bush, rock, bush, rock, tree, tree, tree
        // and x19 the same run. The sides now use an explicit
        // 7-step pattern with no adjacent repeat, tree, bush,
        // rock, bush, tree, rock, bush, indexed by y with the
        // right border offset 3 steps so the sides never mirror.
        // Verified by computation on both borders, y1 to y13.
        var SQB_PAT = [6, 7, 15, 7, 6, 15, 7];
        var sqCell = SQB_PAT[(y + (x === 0 ? 0 : 3)) % 7];
        if (sqCell === 15) return { sheet: TILE_SHEETS.nature, index: 15 };
        return { sheet: TILE_SHEETS.sqDecor, index: sqCell };
      }
      return null;
    }
    if (ch === ',') {
      if (mapId === 'dreamrest') {
        // V19 SNOW TUFTS: the old default was snow cell 0, a dense
        // green speckle that read as astroturf squares on white snow.
        // Plain white snow is cell 3, so it is the default now and
        // the pale tufts (cell 1), flowers (folded into cell 1 in
        // V36) and rock (cell 8) stay sparse hash bands on top of it.
        // V36: cell 15 is the frosted snow-bush for the border, so
        // it no longer renders on plain snow tiles.
        // V20 SNOW VARIANTS: hashes 5 and 7 take the drift (11)
        // and wind ripple (12), so the 90-tile plain-snow field
        // spreads across four snow textures instead of two. Hashes
        // 4 and 6 stay plain snow 3 so the drift overlay in
        // drawTile still lands on plain snow only.
        if (h === 0) return { sheet: TILE_SHEETS.snow, index: 1 };
        if (h === 1) return { sheet: TILE_SHEETS.snow, index: 1 };
        if (h === 2) return { sheet: TILE_SHEETS.snow, index: 8 };
        if (h === 3) return { sheet: TILE_SHEETS.snow, index: 1 };
        // V49 FLOORS: the drift lip (11) ran on close to a quarter
        // of the field, every lip glued to the tile bottom, so the
        // whole field read with faint horizontal blue stripes. The
        // drift band is thinned and scattered: hash 5 takes the lip
        // only on half its tiles, and the plain band takes a lip or
        // a ripple on one tile in eight each, keyed by
        // (x*3 + y*5 + (x*y)%7), which varies down a column as well
        // as across a row, so lips never line up in runs. The field
        // is now mostly plain snow with drift accents, not stripes.
        // V89 F-89-01 FIELD LIPS: the lip is retired on open snow.
        // Its blue bottom band still read as flat light-blue
        // rectangles scattered on the field (v89 before analysis:
        // lip tiles rendered [181,200,226] against plain snow
        // [195,210,231]). Hash 5 takes plain snow 3 now and the
        // plain band keeps only the wind ripple (12) as its accent.
        // The ponds keep their own rim and repaint, so the town
        // keeps its ice; the field keeps drifts, tufts and prints.
        if (h === 5) return { sheet: TILE_SHEETS.snow, index: 3 };
        if (h === 7) return { sheet: TILE_SHEETS.snow, index: 12 };
        // V30 SNOW: the plain-snow band (hashes 4, 6, 8, 9) rotates
        // across plain snow (3) and wind ripple (12) by
        // (x + 2y), so the field is not one flat repeated tile.
        var sv = (x * 3 + y * 5 + ((x * y) % 7)) % 8;
        return { sheet: TILE_SHEETS.snow, index: sv === 0 ? 3 : sv === 1 ? 12 : 3 };
      }
      // V18: wider meadow bands, flower, tuft, dark and tall flower
      // repeat, rare pebble. Hash 5, 6, 7 and 9 stay plain grass.
      // V20 ROCK CLUSTER: the hash 8 rock band varies between the
      // round boulder (15) and the two-rock cluster (7); the split
      // keys off x mod 4 because the hash itself is even exactly
      // when x and y are both even, so an (x+y) parity split would
      // never fire here.
      if (h === 0) return { sheet: TILE_SHEETS.ground, index: 1 };
      if (h === 1) return { sheet: TILE_SHEETS.ground, index: 2 };
      if (h === 2) return { sheet: TILE_SHEETS.ground, index: 3 };
      if (h === 3) return { sheet: TILE_SHEETS.ground, index: 14 };
      if (h === 4) return { sheet: TILE_SHEETS.ground, index: 2 };
      if (h === 8) return { sheet: TILE_SHEETS.nature, index: ((x + 2 * y) % 4 === 0) ? 7 : 15 };
      // V30 GRASS: the plain band (hashes 5, 6, 7, 9, 40% of the
      // meadow) rotates across the three redrawn grass cells 0/2/3
      // by (x + 2y), so no one tuft tile repeats edge to edge.
      var gv2 = (x + 2 * y) % 3;
      return { sheet: TILE_SHEETS.ground, index: gv2 === 0 ? 0 : gv2 === 1 ? 2 : 3 };
    }
    if (ch === 'g') {
      // V20 SNOW TUFTS (F5): tall grass on Dreamrest is snow, never
      // green. The patch tiles take the pale snow tuft (1) and the
      // two new snow variants (11, 12) instead of ground 13/14, so
      // no green grass cell can render on a snow map. Other maps
      // keep the green tall grass.
      if (mapId === 'dreamrest') {
        return { sheet: TILE_SHEETS.snow, index: h === 5 ? 11 : h === 7 ? 12 : 1 };
      }
      // V32: hash scatter, not (x+y) parity (see saltquay branch above).
      return { sheet: TILE_SHEETS.ground, index: (tileHash(x, y) < 5) ? 13 : 14 };
    }
    if (ch === '.' || ch === 'E') {
      // V24 D16: the south exits at Gatehollow and on the Road take
      // the stone gate arch (snow cell 13), the same cell Dreamrest
      // already uses for its E exit tile. The Road north exit takes
      // it too; it is the same gate. Saltquay keeps its own north
      // gate arch from the Saltquay branch above.
      if (ch === 'E' && (mapId === 'dreamrest' || mapId === 'gatehollow' || mapId === 'road')) {
        return { sheet: TILE_SHEETS.snow, index: 13 };
      }
      var snowPath = mapId === 'dreamrest';
      var pathIdx = pathTileIndex(map, x, y, snowPath);
      // V18: pebble speckle on the path center, rare hash band only.
      // Exit tiles keep their plain path tile so the gate marker stays clear.
      if (ch === '.' && pathIdx === 4 && h === 7) return { sheet: TILE_SHEETS.nature, index: 15 };
      if (ch === '.' && snowPath && pathIdx === 2 && h === 7) return { sheet: TILE_SHEETS.snow, index: 8 };
      // V24 D15: the Dreamrest snow path center varies instead of
      // repeating snow cell 2 down the whole run.
      // V30 SNOW PATH: snow cell 2 is redrawn as packed snow (it
      // was warm brown dirt art), and the old variant B / snow-left
      // cells (nature 2 and 3) were brown dirt art too, so they no
      // longer render on the path at all. A path tile with snow on
      // its left takes the drift (snow 11); the rest rotate across
      // packed snow (snow 2), wind ripple (snow 12) and drift (snow
      // 11) by (x*3 + y*5 + (x*y)%7) % 3, which varies down a column
      // as well as across a row.
      // V60: the old (x + y) % 2 split was a strict checkerboard, so
      // the packed-snow crystal zigzag repeated in neat rows across
      // the whole square. The 3-way irregular key breaks the grid.
      // V89 F-89-01 PATH LIPS: the same lip (11) banded down the
      // path centre (17 tiles, the whole x9 column of the square)
      // into a blue-striped track. A path tile with snow on its
      // left, and the third rotation slot, take packed snow (2)
      // now, the path's own centre cell, so the track reads as
      // trodden snow with ripple (12) accents. The keys are
      // unchanged; only the cell changes. Footprints still draw
      // on every path tile.
      if (ch === '.' && snowPath && pathIdx === 2) {
        if (isGrassChar(tileAt(map, x - 1, y))) return { sheet: TILE_SHEETS.snow, index: 2 };
        var sv3 = (x * 3 + y * 5 + ((x * y) % 7)) % 3;
        if (sv3 === 0) return { sheet: TILE_SHEETS.snow, index: 2 };
        if (sv3 === 1) return { sheet: TILE_SHEETS.snow, index: 12 };
        return { sheet: TILE_SHEETS.snow, index: 2 };
      }
      // V30 DIRT: a path center varies between the two redrawn dirt
      // cells (ground 4, ruts + pebbles; sqGround 3, the Saltquay
      // dirt street, same warm brown) by (x + 2y), so the run is
      // not one flat speckle tile end to end. Edge and corner tiles
      // keep pathTileIndex as before.
      if (ch === '.' && !snowPath && pathIdx === 4 && (x + 2 * y) % 3 === 2) {
        return { sheet: TILE_SHEETS.sqGround, index: 3 };
      }
      return {
        sheet: snowPath ? TILE_SHEETS.snow : TILE_SHEETS.ground,
        index: pathIdx
      };
    }
    if (ch === '~') return waterTile(mapId, map, x, y);
    if (ch === 'H' || ch === 'G' || ch === 'B' || ch === 'M') {
      return buildingTile(map, ch, x, y, mapId);
    }
    if (ch === '#') {
      // V36 BORDER: the V33 varied branch lived only in the generic
      // fallthrough below, and Dreamrest and Cragfall returned early
      // above it, so those two borders stayed clone stamps. Both maps
      // now vary here. The key is (x + 2y + (x * 3) % 7), never
      // tileHash: tileHash is constant down column x19, so a hash
      // rule puts one sprite down the whole Cragfall east border,
      // and it repeats with period 10 along a 20-tile Dreamrest row.
      // The (x * 3) % 7 term breaks the plain (x + 2y) period-5
      // rhythm along a row, so no row repeats inside 10 tiles.
      if (mapId === 'dreamrest') {
        // V47 FIXES FLOORS: the north edge (y 0) varies in HEIGHT,
        // not just in sprite: tall pine, short frosted bush, flat
        // snow drift, low rock, so the treeline stops reading as a
        // row of evenly spaced identical pines. Border tiles stay
        // solid '#', only the drawn cell changes.
        if (y === 0) {
          // V49 FLOORS: the north edge is an explicit per-column
          // table, not a period-7 hash, so the row can never fall
          // into a repeating rhythm. Pines sit at x2, x6, x9, x10
          // and x16: gaps of 4, 3, 1 and 6, with a tall-plus-sapling
          // pair at x9-10 and a four-tile low stretch (lip, drift,
          // rock, bush) before the last pine, so no run of the row
          // reads as evenly spaced. Each pine carries a shape tag
          // (wide, lean, tall, sapling, snow) that drawTile paints
          // as a distinct silhouette; the tag travels on the tile
          // object so the shape and the position can never drift
          // apart. Columns x4, x13 and x17 are ',' in the map rows
          // and never reach this branch; their table entries are
          // unused defaults.
          // V55 OVERWORLD: the old table repeated 15,15 at x0-1,
          // 12,12 at x4-5 and x12-13, and 6,6 at x9-10. The table
          // below has no adjacent repeat; the pine tags below are
          // unchanged, so the silhouettes sit where they did.
          var NORTH_ROW = [15, 8, 6, 8, 12, 8, 6, 15, 12, 6, 12, 11, 12, 15, 8, 15, 6, 12, 11, 12];
          var NORTH_PINE = { 2: 'wide', 6: 'lean', 9: 'tall', 10: 'sapling', 16: 'snow' };
          var nCell = NORTH_ROW[x] || 12;
          var nTile = { sheet: TILE_SHEETS.snow, index: nCell };
          if (NORTH_PINE[x]) nTile.pine = NORTH_PINE[x];
          return nTile;
        }
        // V52 FLOORS: the south edge (y 14) gets the same explicit
        // per-column treatment as the north row: the old % 5 key
        // repeated pine, pine, bush, bush down the row, so the
        // south border read as a line of identical small pines.
        // Pines sit at irregular gaps with distinct silhouettes
        // (tall, wide, lean, sapling, snow) and low drift, lip,
        // rock and bush stretches between them.
        if (y === 14) {
          // V55 OVERWORLD: the old table repeated 6,6 at x15-16.
          // The table below has no adjacent repeat; the pine tags
          // below are unchanged, so the silhouettes sit where they did.
          var SOUTH_ROW = [6, 15, 12, 6, 8, 15, 6, 12, 6, 15, 11, 6, 8, 12, 15, 6, 12, 11, 8, 15];
          var SOUTH_PINE = { 0: 'tall', 3: 'wide', 6: 'lean', 8: 'snow', 11: 'sapling', 15: 'tall', 16: 'lean' };
          var sCell = SOUTH_ROW[x] || 12;
          var sTile = { sheet: TILE_SHEETS.snow, index: sCell };
          if (SOUTH_PINE[x]) sTile.pine = SOUTH_PINE[x];
          return sTile;
        }
        // V52 FLOORS: the side columns used the same % 5 key, which
        // steps by 2 down a column and repeats rock, pine, pine,
        // bush, bush.
        // V55 OVERWORLD: the V52 key had no adjacent identical
        // cells, but its period-7 rhythm still read as a uniform
        // row. The true side columns (x0, x19) now use an explicit
        // 7-step pattern with no adjacent repeat, pine, drift,
        // bush, lip, pine, rock, bush, indexed by y with the right
        // border offset 3 steps. Interior '#' tiles (the row 1
        // posts, the y13 gate flanks) keep the old key, so only
        // the border itself changes.
        if (x === 0 || x === 19) {
          var DRB_PAT = [6, 12, 15, 11, 6, 8, 15];
          return { sheet: TILE_SHEETS.snow, index: DRB_PAT[(y + (x === 0 ? 0 : 3)) % 7] };
        }
        var bk = (x * 7 + y * 5 + ((x * y) % 11)) % 7;
        if (bk === 0) return { sheet: TILE_SHEETS.snow, index: 8 };
        if (bk === 1) return { sheet: TILE_SHEETS.snow, index: 15 };
        if (bk === 2) return { sheet: TILE_SHEETS.snow, index: 6 };
        if (bk === 3) return { sheet: TILE_SHEETS.snow, index: 12 };
        if (bk === 4) return { sheet: TILE_SHEETS.snow, index: 15 };
        if (bk === 5) return { sheet: TILE_SHEETS.snow, index: 6 };
        return { sheet: TILE_SHEETS.snow, index: 11 };
      }
      // V52 FLOORS: the top row (y 0) is an explicit per-column
      // treeline, not a hash: tall trees, oaks, a pine pair and
      // low grass gaps at irregular spacing, so the row never reads
      // as evenly spaced stamps. The pattern rotates per map
      // (Gatehollow 0, road +5, Cragfall +11) so the three towns
      // do not share one identical treeline. 20 is the gap marker:
      // plain meadow grass, still solid '#', only the drawn cell
      // changes. The side columns use a period-7 key with no
      // adjacent pair repeating.
      if (y === 0) {
        // V55 OVERWORLD: the old table repeated 8,8 at x6-7 and,
        // cyclically, 15,15 at x19-0, which the road (+5) and
        // Cragfall (+11) rotations surfaced as adjacent pairs.
        // The table below has no adjacent repeat, cyclically.
        var TOP_ROW = [9, 11, 10, 9, 20, 9, 8, 11, 10, 9, 11, 20, 9, 10, 20, 8, 10, 9, 11, 15];
        var topShift = mapId === 'road' ? 5 : mapId === 'cragfall' ? 11 : 0;
        var topCell = TOP_ROW[(x + topShift) % 20];
        if (topCell === 20) return { sheet: TILE_SHEETS.ground, index: 0 };
        return { sheet: TILE_SHEETS.nature, index: topCell };
      }
      // V55 OVERWORLD: the old key had no adjacent identical
      // cells, but it cycled tree, bush, tree, bush down both
      // sides, which read as a uniform row. The true side columns
      // (x0, x19) now use an explicit 7-step pattern with no
      // adjacent repeat, tree, bush, tree, rock, tree, bush,
      // tree, indexed by y with the right border offset 3 steps.
      // Interior '#' tiles (Gatehollow house side walls) keep the
      // old key, so only the border itself changes.
      if (x === 0 || x === 19) {
        var GEN_PAT = [11, 8, 10, 15, 9, 8, 10];
        return { sheet: TILE_SHEETS.nature, index: GEN_PAT[(y + (x === 0 ? 0 : 3)) % 7] };
      }
      // V58 BUSH-PAIR: the bottom-row bush pair (9,14)-(10,14)
      // both hash to bk2 5, nature 11, so the grass-map south
      // border reads as two identical bushes side by side. Vary
      // the (10,14) cell to a tree trunk (nature 10): it differs
      // from both horizontal neighbours (bush 11 at x9, rock 15
      // at x11) and from the cell above (tree 9 at (10,13)), so
      // no new identical pair is created. The first pick, rock
      // 15, paired with the rock already at (11,14) and was
      // rejected by the pair check.
      if (y === 14 && x === 10) return { sheet: TILE_SHEETS.nature, index: 10 };
      var bk2 = (x * 7 + y * 5 + ((x * y) % 11)) % 7;
      if (bk2 === 0) return { sheet: TILE_SHEETS.nature, index: 15 };
      if (bk2 === 1) return { sheet: TILE_SHEETS.nature, index: 11 };
      if (bk2 === 2) return { sheet: TILE_SHEETS.nature, index: 10 };
      if (bk2 === 3) return { sheet: TILE_SHEETS.nature, index: 8 };
      if (bk2 === 4) return { sheet: TILE_SHEETS.nature, index: 9 };
      if (bk2 === 5) return { sheet: TILE_SHEETS.nature, index: 11 };
      return { sheet: TILE_SHEETS.nature, index: 8 };
    }
    // V19 NEW MAP CHARS (generic outdoor branch; saltquay has its own
    // branch above and already maps F, L, S, C and D there).
    // S signpost: nature 14 fence post, the drawTile board overlay
    // paints the wide board on top, same as the Saltquay signposts.
    // V47 FIXES FLOORS: on Dreamrest the nature 14 cell carries a
    // grass-green background, so every signpost sat on a bright
    // green square in a snow town. Dreamrest signposts take plain
    // snow ground instead; drawTile paints the post back on top.
    if (ch === 'S' && mapId === 'dreamrest') return { sheet: TILE_SHEETS.snow, index: 3 };
    if (ch === 'S') return { sheet: TILE_SHEETS.nature, index: 14 };
    // N standing stone: nature 12, the tall pointed stone with a
    // rune (V24 D12). Nature 15 stays the generic small rock
    // everywhere else; only this tile maps to 12. Nature 12 was
    // the horizontal fence cell, and no V fence tile is placed on
    // any live map, so nothing else loses a cell.
    if (ch === 'N') return { sheet: TILE_SHEETS.nature, index: 12 };
    // U shrine: buildings 14, now real shrine art (gold roof, red
    // door, paper streamers, stone base, on meadow grass). Plain
    // return, no overlay needed.
    if (ch === 'U') return { sheet: TILE_SHEETS.buildings, index: 14 };
    // V fence: nature 12 horizontal, 13 vertical (reworked by the
    // art worker with crossbars), 14 post. Orientation follows the
    // neighbours, same pattern as pathTileIndex. No V tile is placed
    // on any v19 map row yet.
    if (ch === 'V') {
      if (tileAt(map, x - 1, y) === 'V' || tileAt(map, x + 1, y) === 'V') return { sheet: TILE_SHEETS.nature, index: 12 };
      if (tileAt(map, x, y - 1) === 'V' || tileAt(map, x, y + 1) === 'V') return { sheet: TILE_SHEETS.nature, index: 13 };
      return { sheet: TILE_SHEETS.nature, index: 14 };
    }
    // C crate: sqDecor 2. F flower bed: sqDecor 1.
    if (ch === 'C') return { sheet: TILE_SHEETS.sqDecor, index: 2 };
    if (ch === 'F') {
      var fgGen = dirtDecorGround(mapId, map, ch, x, y);
      if (fgGen) return fgGen;
      return { sheet: TILE_SHEETS.sqDecor, index: 1 };
    }
    // L lamp post: snow cell 14 was redrawn by the art worker as a
    // lit lamp on snow (glowing head, slim post, stone base, snow
    // mound), so the art route replaces the procedural overlay the
    // audit suggested. Saltquay L never reaches this branch; its own
    // branch above maps L to sqDecor 0. Dreamrest keeps the snow
    // cell; grass maps take the grounded route above, so the lamp
    // stands on grass instead of a white snow square.
    if (ch === 'L') {
      var lgGen = dirtDecorGround(mapId, map, ch, x, y);
      if (lgGen) return lgGen;
      return { sheet: TILE_SHEETS.snow, index: 14 };
    }
    return null;
  }
  function drawTile(ctx, ch, sx, sy, mapId, x, y, map) {
    var m = map || MAPS[mapId];
    var tx = (typeof x === 'number') ? x : 0;
    var ty = (typeof y === 'number') ? y : 0;
    var t = resolveTile(mapId, m, tx, ty);
    if (t && drawTileBase(ctx, t.sheet, t.index, sx, sy)) {
      // Exit gate marker on top of the path or gate arch tile.
      // V132 FIXES (item 5): on Gatehollow, Dreamrest and the road
      // the gold line stays off, the tall arch below marks the
      // exit instead. Saltquay keeps its own gate arch cell plus
      // the line.
      if (ch === 'E' && !(mapId === 'gatehollow' || mapId === 'dreamrest' || mapId === 'road')) {
        ctx.fillStyle = '#7d6608';
        ctx.fillRect(sx, sy + 7, TILE, 2);
      }
      // V132 FIXES (item 5): the south gate read as a tiny half-cut
      // shed (freeroam-a f5040): the snow-13 cell is a pale flat
      // tile with a pinprick door, and it sits at the screen's
      // bottom edge. The E tile now carries a tall stone arch
      // painted over the cell: two posts rising 6px into the tile
      // above (so the gate reads even when its own tile is at the
      // bottom frame edge), a lintel beam with a gold keystone, and
      // a dark open doorway between the posts. Paint only; the E
      // tile, exits, spawns and gate-seal walk are untouched.
      if (ch === 'E' && (mapId === 'gatehollow' || mapId === 'dreamrest' || mapId === 'road')) {
        ctx.fillStyle = '#8a8f96';
        ctx.fillRect(sx + 1, sy - 6, 4, 22);
        ctx.fillRect(sx + 11, sy - 6, 4, 22);
        ctx.fillRect(sx, sy - 6, TILE, 5);
        ctx.fillStyle = '#5d636a';
        ctx.fillRect(sx + 4, sy - 6, 1, 22);
        ctx.fillRect(sx + 11, sy - 6, 1, 22);
        ctx.fillRect(sx, sy - 1, TILE, 1);
        ctx.fillStyle = '#d9a441';
        ctx.fillRect(sx + 7, sy - 5, 2, 2);
        ctx.fillRect(sx + 6, sy - 3, 4, 2);
        ctx.fillStyle = '#20242a';
        ctx.fillRect(sx + 5, sy + 2, 6, 14);
        ctx.fillStyle = '#3a3d44';
        ctx.fillRect(sx + 5, sy + 2, 6, 1);
        ctx.fillStyle = '#d9a441';
        ctx.fillRect(sx + 5, sy + 14, 6, 1);
      }
      // V93 D4: roofs get a darker south edge (bottom 2px of the
      // roof row) and a darker east edge (right 2px of the right
      // roof tile), so a roof reads as a solid with a shaded side
      // instead of a flat sticker. Roof row only; the wall row
      // keeps its own art and windows.
      if (!INTERIOR_MAPS[mapId] && (ch === 'H' || ch === 'G' || ch === 'B' || ch === 'M')) {
        var rbp = buildingBlockPos(m, ch, tx, ty);
        if (rbp.row === 0) {
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.fillRect(sx, sy + 14, TILE, 2);
          if (rbp.col === 3) ctx.fillRect(sx + 14, sy, 2, TILE);
        }
      }
      // V18: widen the signpost board so it reads as a sign, not a
      // fence post. Stays inside the tile box; the cell art post
      // below the board stays visible. Interiors keep their shelf.
      // V24 D17: a light arrow is painted on the board, so it reads
      // as a sign and not a plain brown plank or crate.
      if (ch === 'S' && !INTERIOR_MAPS[mapId]) {
        ctx.fillStyle = '#7a5230';
        ctx.fillRect(sx + 1, sy + 3, 14, 7);
        ctx.fillStyle = '#4a3018';
        ctx.fillRect(sx + 1, sy + 3, 14, 1);
        ctx.fillRect(sx + 1, sy + 9, 14, 1);
        ctx.fillStyle = '#ffe9a8';
        ctx.fillRect(sx + 3, sy + 6, 7, 1);
        ctx.fillRect(sx + 10, sy + 5, 1, 3);
        ctx.fillRect(sx + 11, sy + 6, 1, 1);
        // V47 FIXES FLOORS: Dreamrest signposts stand on plain snow
        // ground now, so the post the nature 14 cell used to carry
        // is painted back under the board.
        if (mapId === 'dreamrest') {
          ctx.fillStyle = '#7a5230';
          ctx.fillRect(sx + 7, sy + 10, 2, 6);
          ctx.fillStyle = '#4a3018';
          ctx.fillRect(sx + 7, sy + 10, 2, 1);
        }
      }
      // V47 FIXES FLOORS: the Dreamrest temple roof gets a light snow
      // dusting along its ridge, gold still showing below, so it
      // matches the snow-capped houses without losing the gold that
      // marks the temple. Roof row only; the wall row is untouched.
      if (mapId === 'dreamrest' && ch === 'G') {
        var tbp = buildingBlockPos(m, ch, tx, ty);
        if (tbp.row === 0) {
          var snowDepth = 3 + ((tx * 5 + tbp.col) % 3);
          ctx.fillStyle = 'rgba(255,255,255,0.92)';
          ctx.fillRect(sx, sy, TILE, snowDepth);
          ctx.fillStyle = 'rgba(235,242,250,0.9)';
          ctx.fillRect(sx, sy + snowDepth, TILE, 1);
          if ((tx + tbp.col) % 2 === 0) {
            ctx.fillStyle = 'rgba(255,255,255,0.85)';
            ctx.fillRect(sx + 3, sy + 8, 2, 1);
            ctx.fillRect(sx + 10, sy + 11, 2, 1);
          }
        }
      }
      // V60 LANDMARKS: the temple and the schoolhouse were house clones
      // with only a gold roof to tell them apart. Each gets a roof
      // silhouette break and a wall emblem, painted here over the base
      // cells. The spire and bell cote rise into the tile above the
      // roof (plain snow/grass), which the tile pass already drew, so
      // they read as part of the building. Temple origin (8,2), door
      // column x9; school origin (11,2), door column x12.
      if (mapId === 'dreamrest' && ch === 'G' && tx === 9 && ty === 2) {
        // Temple spire: stepped gold pyramid over the door column,
        // gold orb on top.
        ctx.fillStyle = '#d9a441';
        ctx.fillRect(sx + 7, sy - 10, 2, 2);
        ctx.fillRect(sx + 6, sy - 8, 4, 3);
        ctx.fillRect(sx + 5, sy - 5, 6, 3);
        ctx.fillRect(sx + 4, sy - 2, 8, 3);
        ctx.fillRect(sx + 4, sy + 1, 8, 4);
        ctx.fillStyle = '#ffe9a8';
        ctx.fillRect(sx + 7, sy - 13, 3, 3);
        ctx.fillRect(sx + 4, sy - 2, 1, 3);
        ctx.fillRect(sx + 5, sy - 5, 1, 3);
      }
      if (mapId === 'dreamrest' && ch === 'G' && ty === 3 && tx >= 8 && tx <= 11) {
        // Gold eave trim across the temple wall row.
        ctx.fillStyle = '#d9a441';
        ctx.fillRect(sx, sy, TILE, 1);
        if (tx === 9) {
          // Gold star emblem over the temple door.
          ctx.fillStyle = '#ffd65a';
          ctx.fillRect(sx + 7, sy, 2, 5);
          ctx.fillRect(sx + 5, sy + 1, 6, 2);
        }
      }
      // V66 GUILD FACADE: the guild hall already has a red roof,
      // plaster walls, a double door, lit windows and a sword sign,
      // but it read flat next to the bank and market. A gold eave
      // line across the wall row (the same trim as the Dreamrest
      // temple above) and a gold diamond over the door column mark
      // it as the guild landmark.
      if (mapId === 'saltquay' && ch === 'G' && ty === 3 && tx >= 2 && tx <= 5) {
        ctx.fillStyle = '#d9a441';
        ctx.fillRect(sx, sy, TILE, 1);
        if (tx === 3) {
          ctx.fillStyle = '#ffd65a';
          ctx.fillRect(sx + 7, sy + 2, 2, 2);
          ctx.fillRect(sx + 6, sy + 4, 4, 2);
          ctx.fillRect(sx + 7, sy + 6, 2, 2);
        }
      }
      // V84 F-84-03: the sky dock (row 12 D tiles) read as a plain
      // harbor dock: planks over water, posts, lamps. The pulley
      // rigs and lanterns lived only in the examine text and the
      // departure cutscene. Each dock tile now carries a loading
      // gantry painted over the dock edge cell: two dark posts and
      // a crossbeam rising into the tile above (same over-tile
      // pattern as the Dreamrest temple spire), with a rope and
      // hook on even tiles and a hanging lantern on odd tiles, so
      // the wide dock (x4 hook, x5 lantern) and the east dock
      // (x15 lantern) read as sky docks in the field, no dialogue
      // needed. Position-keyed, deterministic, paint only: the D
      // tile stays solid, the examine text and the departure
      // cutscene are untouched.
      if (mapId === 'saltquay' && ch === 'D' && ty === 12) {
        ctx.fillStyle = '#4a3018';
        ctx.fillRect(sx + 2, sy - 6, 2, 16);
        ctx.fillRect(sx + 12, sy - 6, 2, 16);
        ctx.fillStyle = '#7a5230';
        ctx.fillRect(sx + 2, sy - 6, 1, 16);
        ctx.fillRect(sx + 12, sy - 6, 1, 16);
        ctx.fillRect(sx + 1, sy - 7, 14, 2);
        ctx.fillStyle = '#4a3018';
        ctx.fillRect(sx + 1, sy - 7, 14, 1);
        ctx.fillStyle = '#5d3a1a';
        ctx.fillRect(sx + 1, sy + 9, 4, 2);
        ctx.fillRect(sx + 11, sy + 9, 4, 2);
        if (tx % 2 === 0) {
          ctx.fillStyle = '#4a3018';
          ctx.fillRect(sx + 6, sy - 5, 3, 2);
          ctx.fillStyle = '#d8c090';
          ctx.fillRect(sx + 7, sy - 3, 1, 6);
          ctx.fillStyle = '#d9a441';
          ctx.fillRect(sx + 6, sy + 3, 3, 2);
          ctx.fillRect(sx + 8, sy + 4, 1, 2);
        } else {
          ctx.fillStyle = 'rgba(255,214,90,0.18)';
          ctx.fillRect(sx + 8, sy - 4, 6, 8);
          ctx.fillStyle = '#d8c090';
          ctx.fillRect(sx + 10, sy - 5, 1, 3);
          ctx.fillStyle = '#20242a';
          ctx.fillRect(sx + 10, sy - 3, 2, 1);
          ctx.fillRect(sx + 9, sy - 2, 4, 5);
          ctx.fillStyle = '#ffd65a';
          ctx.fillRect(sx + 10, sy - 1, 2, 3);
        }
      }
      // V84 F-84-06: the Cragfall mid-map grass between the house
      // rows (rows 2-3) and the market (rows 9-10) read as one bare
      // green expanse. Three flower clusters on named meadow tiles
      // (9,5), (11,6), (7,7), same red/yellow/white head inks as
      // the flower-bed overlay, mirrored by tile parity so no two
      // clusters clone. Paint only on walkable ',' tiles: no map
      // change, no collision change, no NPC roam or wild spawn
      // moves, nothing blocks a path.
      if (mapId === 'cragfall' && ch === ',' && ((tx === 9 && ty === 5) || (tx === 11 && ty === 6) || (tx === 7 && ty === 7))) {
        var flMir = ((tx + ty) % 2 === 0);
        var flRects = [
          [3, 7, 1, 6, '#2e783c'], [2, 5, 3, 2, '#e63c3c'],
          [8, 9, 1, 4, '#2e783c'], [7, 7, 3, 2, '#f0dc50'],
          [12, 8, 1, 5, '#2e783c'], [11, 6, 2, 2, '#f5f0dc'],
          [5, 11, 1, 3, '#3a8a48'], [10, 11, 1, 3, '#3a8a48']
        ];
        for (var flI = 0; flI < flRects.length; flI++) {
          var flR = flRects[flI];
          var flDx = flMir ? 16 - flR[0] - flR[2] : flR[0];
          ctx.fillStyle = flR[4];
          ctx.fillRect(sx + flDx, sy + flR[1], flR[2], flR[3]);
        }
      }
      if (mapId === 'gatehollow' && ch === 'H' && tx === 12 && ty === 2) {
        // School bell cote: dark housing on the roof ridge over the
        // door column, gold bell inside, gold finial on top.
        ctx.fillStyle = '#4a3018';
        ctx.fillRect(sx + 6, sy - 6, 4, 2);
        ctx.fillRect(sx + 5, sy - 4, 6, 8);
        ctx.fillStyle = '#d9a441';
        ctx.fillRect(sx + 7, sy - 8, 2, 2);
        ctx.fillRect(sx + 7, sy - 2, 2, 3);
        ctx.fillStyle = '#8a6a2a';
        ctx.fillRect(sx + 7, sy + 1, 2, 1);
      }
      if (mapId === 'gatehollow' && ch === 'H' && tx === 12 && ty === 3) {
        // School book board: white open-book sign over the door.
        ctx.fillStyle = '#f5f0dc';
        ctx.fillRect(sx + 3, sy, 10, 5);
        ctx.fillStyle = '#4a3018';
        ctx.fillRect(sx + 3, sy, 10, 1);
        ctx.fillRect(sx + 3, sy + 4, 10, 1);
        ctx.fillRect(sx + 3, sy, 1, 5);
        ctx.fillRect(sx + 12, sy, 1, 5);
        ctx.fillRect(sx + 7, sy + 1, 1, 3);
        ctx.fillStyle = '#8a6a42';
        ctx.fillRect(sx + 4, sy + 2, 2, 1);
        ctx.fillRect(sx + 10, sy + 2, 2, 1);
      }
      // V61 MARKET SIGN: the market awning right end (sqRoofs 11)
      // carries a blank 3x3 yellow patch at its top-right corner,
      // a flat solid-yellow square with no glyph. It is widened
      // here into a 5x4 gold plaque with a dark border and a dark
      // plus mark, matching the bank's gold coin sign across the
      // plaza (gold field, dark symbol). Roof row, right end only.
      if (mapId === 'saltquay' && ch === 'M' && tx === 14 && ty === 6) {
        ctx.fillStyle = '#f0dc50';
        ctx.fillRect(sx + 11, sy, 5, 4);
        ctx.fillStyle = '#8a6a2a';
        ctx.fillRect(sx + 11, sy, 1, 4);
        ctx.fillRect(sx + 11, sy + 3, 5, 1);
        ctx.fillStyle = '#4a3018';
        ctx.fillRect(sx + 12, sy + 1, 3, 1);
        ctx.fillRect(sx + 13, sy, 1, 3);
      }
      // V42 MAPS: the standing stone carries a carved rune, a gold
      // vertical stroke with cross strokes on the stone face, so it
      // reads as carved, not a plain grey slab.
      if (ch === 'N') {
        ctx.fillStyle = '#ffe9a8';
        ctx.fillRect(sx + 7, sy + 3, 2, 9);
        ctx.fillRect(sx + 4, sy + 5, 8, 1);
        ctx.fillRect(sx + 5, sy + 8, 6, 1);
        ctx.fillStyle = '#8a6a2a';
        ctx.fillRect(sx + 7, sy + 12, 2, 2);
      }
      // V19 OVERLAYS, all deterministic per tile (hash-driven, never
      // random per frame), same pattern as the signpost board above.
      // The shrine (U, buildings 14) and the Dreamrest lamp (L, snow
      // 14) are real art now, so they need no overlay here; the
      // procedural versions were removed when the art landed.
      // V19 DREAMREST DRIFTS AND FOOTPRINTS: drifts are white mounds
      // on plain snow tiles only (hash 4 and 6), never on the path
      // or the ponds. Footprints are two small dark dot pairs on
      // path tiles, alternating left and right down the path by
      // tile hash, dark blue-grey and subtle.
      // V57 SNOW: the V49 drift fired on a twentieth of the field
      // at one fixed height and read as faint striping, not drifts.
      // It now fires on a tenth of the field (hash 4/6, half the
      // tiles), with a bigger mound (rx 5-7, ry 5), a stronger blue
      // shadow (alpha 0.55) and a centre that wanders left and right
      // per tile, plus a small second mound on a third of them, so
      // the field carries visible snow mounds, not flat pale ground.
      if (mapId === 'dreamrest' && ch === ',' && (tileHash(tx, ty) === 4 || tileHash(tx, ty) === 6) && ((tx * 3 + ty * 7) % 2 === 0)) {
        var dCx = sx + 6 + ((tx + ty) % 3) * 2;
        var dCy = sy + 7 + ((tx + ty) % 3) * 2;
        var dRx = 5 + ((tx + 2 * ty) % 3);
        ctx.fillStyle = 'rgba(110,150,200,' + (0.78 + ((tx * 2 + ty) % 3) * 0.07).toFixed(2) + ')'; /* V204 drift shadow deeper, mounds read on the snowfield */
        ctx.beginPath(); ctx.ellipse(dCx, dCy + 2, dRx + 1, 2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.beginPath(); ctx.ellipse(dCx, dCy, dRx, 5, 0, 0, Math.PI * 2); ctx.fill();
        if ((tx * 5 + ty) % 3 === 0) {
          ctx.fillStyle = 'rgba(170,195,220,0.5)';
          ctx.beginPath(); ctx.ellipse(dCx - 5, dCy + 4, 3, 1, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.beginPath(); ctx.ellipse(dCx - 5, dCy + 3, 3, 2, 0, 0, Math.PI * 2); ctx.fill();
        }
      }
      // V57 FOOTPRINT TRAILS: a dotted trail crosses the open snow
      // on a diagonal key, so the field reads as walked, not
      // untouched. Two 2px dark blue-grey dots per tile, alternating
      // sides by (x+y) parity, the same ink as the path footprints.
      if (mapId === 'dreamrest' && ch === ',' && (tx + 2 * ty) % 9 === 4) {
        ctx.fillStyle = 'rgba(70,95,130,0.75)';
        if ((tx + ty) % 2 === 0) {
          ctx.fillRect(sx + 5, sy + 4, 2, 2); ctx.fillRect(sx + 10, sy + 11, 2, 2);
        } else {
          ctx.fillRect(sx + 10, sy + 4, 2, 2); ctx.fillRect(sx + 5, sy + 11, 2, 2);
        }
      }
      // V93 D7: the Dreamrest path is repainted as a trodden track,
      // not a dotted white line: full-bleed packed snow in 2 pale
      // tones keyed by row, a soft blue shade along both
      // grass-facing sides, and footprints that read as prints.
      // The temple steps tile (9,4) keeps its own steps art cell.
      if (mapId === 'dreamrest' && ch === '.' && !(tx === 9 && ty === 4)) {
        // V130 A-05: the fill alternated tone every row (a stripe)
        // and the boots sat at fixed spots in every tile, so the
        // track still read as a dotted centre line, like road lane
        // markings. The fill now runs in 2-tile runs, and the
        // prints are irregular: some tiles have one print, some
        // two, one in six has none, with wide sideways jitter and
        // varying heights, so the track reads as walked snow.
        /* V151 PATH: packed ice-blue fill, clearly darker than
         * the near-white snowfield, so the track reads at a
         * glance like a Pokemon snow route. */
        /* V204 PATH: packed blue-grey one clear step darker than the
         * #eaf3fc snowfield. V167 paled it to within a few RGB points
         * of the field and the track vanished (Dreamrest washed).
         * Still far paler and less saturated than pond ice, so the
         * V167 no-ice-confusion intent stands. Footprints on top. */
        ctx.fillStyle = ((Math.floor(ty / 2) + tx) % 2 === 0) ? '#c9d9ea' : '#bcd0e6';
        ctx.fillRect(sx, sy, TILE, TILE);
        var fpShade = 2 + ((tx + ty) % 2);
        if (isGrassChar(tileAt(m, tx - 1, ty))) {
          ctx.fillStyle = 'rgba(100,140,190,0.55)'; /* V204 path edge firmer */
          ctx.fillRect(sx, sy, fpShade, TILE);
        }
        if (isGrassChar(tileAt(m, tx + 1, ty))) {
          ctx.fillStyle = 'rgba(100,140,190,0.55)'; /* V204 path edge firmer */
          ctx.fillRect(sx + 16 - fpShade, sy, fpShade, TILE);
        }
        /* V152 PATH ENDS: the side path strips ended in flat
         * blue rectangles (v151 freeroam: blank ice slabs).
         * A path tile facing snow to the north or south now
         * takes the same edge shade across that end plus
         * snow bites at the corners, so the track feathers
         * into the snowfield like a Pokemon snow route
         * instead of stopping at a ruler edge. A pale crack
         * sparkle on some tiles breaks the flat fill. */
        if (isGrassChar(tileAt(m, tx, ty - 1))) {
          ctx.fillStyle = 'rgba(100,140,190,0.55)'; /* V204 path edge firmer */
          ctx.fillRect(sx, sy, TILE, fpShade);
          ctx.fillStyle = '#eaf3fc';
          ctx.fillRect(sx, sy, 3, 2);
          ctx.fillRect(sx + 13, sy, 3, 2);
          ctx.fillRect(sx + 6 + ((tx + ty) % 3), sy, 2, 1);
        }
        if (isGrassChar(tileAt(m, tx, ty + 1))) {
          ctx.fillStyle = 'rgba(100,140,190,0.55)'; /* V204 path edge firmer */
          ctx.fillRect(sx, sy + 16 - fpShade, TILE, fpShade);
          ctx.fillStyle = '#eaf3fc';
          ctx.fillRect(sx, sy + 14, 3, 2);
          ctx.fillRect(sx + 13, sy + 14, 3, 2);
          ctx.fillRect(sx + 5 + ((tx * 2 + ty) % 4), sy + 15, 2, 1);
        }
        if ((tx * 5 + ty * 3) % 4 === 1) {
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.fillRect(sx + 3 + ((tx + ty) % 5), sy + 4 + ((tx * 2 + ty) % 6), 3, 1);
          ctx.fillRect(sx + 4 + ((tx + ty) % 5), sy + 5 + ((tx * 2 + ty) % 6), 1, 2);
        }
        /* V154 SIDE SLABS: the isolated side path tiles (x3, x6,
         * x13, x16 columns, no path neighbour left or right)
         * still read as blank pale-blue rectangles against the
         * snow (v152/v153 freeroam carried observation). The
         * central track and the row-4 strips have path neighbours
         * and are untouched. A side slab now takes a deeper ice
         * wash, edge shade on both snow-facing sides, a dark
         * crack with a white highlight lip and two sparkles, so
         * it reads as cracked ice like a Pokemon snow route
         * stepping stone, not a flat slab. Keyed by tile coords,
         * never random per frame. */
        if (tileAt(m, tx - 1, ty) !== '.' && tileAt(m, tx + 1, ty) !== '.') {
          ctx.fillStyle = 'rgba(105,150,205,0.22)';
          ctx.fillRect(sx, sy, TILE, TILE);
          ctx.fillStyle = 'rgba(80,120,175,0.60)';
          ctx.fillRect(sx, sy, 2, TILE);
          ctx.fillRect(sx + 14, sy, 2, TILE);
          ctx.fillStyle = '#eaf3fc';
          ctx.fillRect(sx, sy, 2, 2);
          ctx.fillRect(sx + 14, sy + 14, 2, 2);
          var crk = (tx + ty) % 3;
          var crx = sx + 3 + crk * 2;
          ctx.fillStyle = 'rgba(60,95,145,0.80)';
          ctx.fillRect(crx, sy + 2, 2, 3);
          ctx.fillRect(crx + 2, sy + 5, 2, 3);
          ctx.fillRect(crx + 1, sy + 8, 2, 3);
          ctx.fillRect(crx + 3, sy + 11, 2, 3);
          ctx.fillRect(crx + 4, sy + 6, 3, 1);
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.fillRect(crx + 2, sy + 2, 1, 3);
          ctx.fillRect(crx + 4, sy + 5, 1, 3);
          ctx.fillRect(crx + 3, sy + 8, 1, 3);
          ctx.fillRect(sx + 10 - crk, sy + 3, 3, 1);
          ctx.fillRect(sx + 11 - crk, sy + 2, 1, 3);
          ctx.fillRect(sx + 4 + crk, sy + 12, 3, 1);
          ctx.fillRect(sx + 5 + crk, sy + 11, 1, 3);
        }
        var fpH = (tx * 7 + ty * 11) % 6;
        if (fpH !== 0) {
          var fpJ = ((tx * 5 + ty * 3) % 5) - 2;
          var fpJ2 = ((tx * 3 + ty * 7) % 5) - 2;
          var fpY1 = 2 + ((tx + ty * 2) % 3);
          var fpY2 = 9 + ((tx * 2 + ty) % 3);
          ctx.fillStyle = 'rgba(55,80,120,0.85)';
          if ((tx + ty) % 2 === 0) {
            ctx.fillRect(sx + 4 + fpJ, sy + fpY1, 3, 2); ctx.fillRect(sx + 5 + fpJ, sy + fpY1 + 2, 2, 1);
            if (fpH % 2 === 0) {
              ctx.fillRect(sx + 9 - fpJ2, sy + fpY2, 3, 2); ctx.fillRect(sx + 10 - fpJ2, sy + fpY2 + 2, 2, 1);
            }
          } else {
            ctx.fillRect(sx + 9 - fpJ, sy + fpY1, 3, 2); ctx.fillRect(sx + 10 - fpJ, sy + fpY1 + 2, 2, 1);
            if (fpH % 2 === 0) {
              ctx.fillRect(sx + 4 + fpJ2, sy + fpY2, 3, 2); ctx.fillRect(sx + 5 + fpJ2, sy + fpY2 + 2, 2, 1);
            }
          }
        }
        // Faint packed-snow patch on some tiles, so the track
        // carries tone variation besides the prints.
        if ((tx * 3 + ty * 5) % 4 === 0) {
          ctx.fillStyle = 'rgba(140,175,215,0.55)';
          ctx.fillRect(sx + 3 + ((tx + ty) % 3) * 3, sy + 6, 6, 3);
        }
      }
      // V132 FIXES (item 6): the temple steps read as a grey slab
      // in front of the door (freeroam-a f5094/f5102), a statue no
      // one can read at this zoom. They are now a real staircase:
      // two pale treads with light tops and dark risers on every
      // tile, a shadow under the run, and a stone newel post with
      // a gold cap at each end of the run, so the door reads as a
      // temple entrance with steps, not a grey box. The centre
      // tile (9,4) is excluded: it takes the real steps art cell
      // (tile_sq_walls.png index 8) from resolveTile above, and
      // the procedural tread would paint over it. Walkable '.'
      // tiles, the door tile (9,3) and its dialogue are untouched.
      if (mapId === 'dreamrest' && ch === '.' && ty === 4 && tx >= 8 && tx <= 11 && tx !== 9) {
        ctx.fillStyle = '#c9d6e6';
        ctx.fillRect(sx + 1, sy + 8, 14, 7);
        ctx.fillStyle = '#e9eef5';
        ctx.fillRect(sx + 1, sy + 8, 14, 1);
        ctx.fillRect(sx + 1, sy + 12, 14, 1);
        ctx.fillStyle = '#8a9bb5';
        ctx.fillRect(sx + 1, sy + 11, 14, 1);
        ctx.fillRect(sx + 1, sy + 14, 14, 1);
        ctx.fillStyle = '#7a8aa5';
        ctx.fillRect(sx + 1, sy + 15, 14, 1);
        if (tx === 8) {
          ctx.fillStyle = '#aab4c4';
          ctx.fillRect(sx + 1, sy + 3, 4, 12);
          ctx.fillStyle = '#8a9bb5';
          ctx.fillRect(sx + 4, sy + 3, 1, 12);
          // V132 FIXES (item 6, cap relocation): the gold cap was
          // painted at sy+1..sy+2, the top rows of the step tile,
          // and never rendered: live canvas reads (item6-cap.json,
          // 2026-12-09) show those rows as the wall cells' tan
          // base (178,168,147) in both clean framings, while the
          // post below it renders. The cap now sits on the post's
          // own top rows (sy+3..sy+4), inside the post area the
          // live reads prove renders, so the gold top reads.
          ctx.fillStyle = '#d9a441';
          ctx.fillRect(sx + 1, sy + 3, 4, 2);
        }
        if (tx === 11) {
          ctx.fillStyle = '#aab4c4';
          ctx.fillRect(sx + 11, sy + 3, 4, 12);
          ctx.fillStyle = '#8a9bb5';
          ctx.fillRect(sx + 11, sy + 3, 1, 12);
          // V132 FIXES (item 6, cap relocation): same as the left
          // post above; the cap moves from sy+1..sy+2 (covered)
          // onto the post's top rows (sy+3..sy+4), which render.
          ctx.fillStyle = '#d9a441';
          ctx.fillRect(sx + 11, sy + 3, 4, 2);
        }
      }
      // V60 INTERIOR FLOORS: the three floor cells (0/1/9) sit within 9 RGB
      // of each other in mean value and share one plank/gap geometry, so
      // 190 cells of floor read as one uniform plank desert. Each floor
      // tile is repainted here in one of three clearly separated wood
      // values, keyed by the same h % 3 the resolver uses, with the plank
      // gap lines at a different height per shade so the geometry differs
      // too. This sits BEFORE the per-room tint wash below, so the wash
      // still tints the planks and the rooms keep their warm/cool/honey
      // identity. The interior knot overlay further down still draws on
      // top. Keyed by tileHash, never random per frame.
      // V60 FIX (finish): the three values above were too far apart and
      // keyed per tile, so the floor read as a loud three-tone tile
      // quilt, not planks. The three values are now close together
      // (#c9a26b / #bd955c / #b08850, within ~25 RGB) and the tone is
      // keyed by the GLOBAL plank row (ty*4 + plank), so each plank
      // runs horizontally across tiles instead of changing tone every
      // tile. Per-tile variation now comes from the gap-line jog and
      // the knot position, not the base tone. Rug and stove untouched.
      if (INTERIOR_MAPS[mapId] && ch === '.') {
        // V97 INTERIORS: each room has its own plank species now.
        // Harbor keeps the warm amber boards, Home gets deep
        // honey-red boards. V127 B-04: the cottage's cool grey
        // driftwood read as a flat cold-gray slab in the middle
        // band, so the cottage takes warm honey oak instead, a
        // touch deeper than Harbor's amber so the rooms still read
        // apart, with the cool slate wash below swapped for warm.
        var flTones = mapId === 'saltquay_cottage' ? ['#b3905e', '#a5824f', '#96743f']
          : mapId === 'gatehollow_home' ? ['#c98a4b', '#bd7a3e', '#a86a34']
          : ['#c9a26b', '#bd955c', '#b08850'];
        var flGapC = mapId === 'saltquay_cottage' ? '#7a5a34' : mapId === 'gatehollow_home' ? '#7a4a28' : '#7a5a34';
        var flLiteC = mapId === 'saltquay_cottage' ? '#c8a06a' : mapId === 'gatehollow_home' ? '#d99a58' : '#d9b47e';
        var flKnotC = mapId === 'saltquay_cottage' ? '#6e4f2a' : mapId === 'gatehollow_home' ? '#6e3f1e' : '#6e4f2a';
        var flJog = (tx * 3 + ty * 5) % 2;
        for (var flP = 0; flP < 4; flP++) {
          var flRow = ty * 4 + flP;
          ctx.fillStyle = flTones[flRow % 3];
          ctx.fillRect(sx, sy + flP * 4, TILE, 4);
          ctx.fillStyle = flGapC;
          ctx.fillRect(sx, sy + flP * 4 + 3 + flJog, TILE, 1);
          if (flRow % 3 === 0) {
            ctx.fillStyle = flLiteC;
            ctx.fillRect(sx, sy + flP * 4, TILE, 1);
          }
        }
        var flKx = 3 + ((tx * 3 + ty * 5) % 8);
        var flKy = 4 + ((tx + 2 * ty) % 7);
        ctx.fillStyle = flKnotC;
        ctx.fillRect(sx + flKx, sy + flKy, 2, 2);
      }
      // V60 STOVE: K shared the fireplace cell 5, so the cottage stove
      // read as a 2x2 block of flat grey tiles with X marks. The stove
      // gets its own iron body here, painted over the fireplace base:
      // black iron box, round fire door with an orange glow, stovepipe
      // up the middle, kettle on top. The kettle steam overlay at the
      // end of drawTile still keys off K and draws above the pipe.
      // Fireplace F is untouched and keeps cell 5 as drawn.
      if (INTERIOR_MAPS[mapId] && ch === 'K') {
        ctx.fillStyle = '#2a2a30';
        ctx.fillRect(sx + 2, sy + 5, 12, 10);
        ctx.fillStyle = '#1a1a1e';
        ctx.fillRect(sx + 2, sy + 5, 12, 1);
        ctx.fillRect(sx + 2, sy + 14, 12, 1);
        ctx.fillStyle = '#3a3a42';
        ctx.fillRect(sx + 2, sy + 5, 1, 10);
        ctx.fillRect(sx + 13, sy + 5, 1, 10);
        ctx.fillStyle = '#e67828';
        ctx.fillRect(sx + 6, sy + 8, 4, 4);
        ctx.fillStyle = '#ffd65a';
        ctx.fillRect(sx + 7, sy + 9, 2, 2);
        ctx.fillStyle = '#2a2a30';
        ctx.fillRect(sx + 7, sy, 2, 5);
        ctx.fillStyle = '#4a4a52';
        ctx.fillRect(sx + 7, sy, 2, 1);
        ctx.fillStyle = '#5a5a62';
        ctx.fillRect(sx + 4, sy + 3, 8, 2);
        ctx.fillStyle = '#8a8a92';
        ctx.fillRect(sx + 6, sy + 2, 4, 1);
      }
      // V19 PER-ROOM FLOOR TINT, V30 UNIFIED: the same '.' tile
      // rendered three different tints (Harbor warm brown, Cottage
      // muddy gray-brown, Home olive-khaki) for no in-world reason.
      // All three rooms now get the same warm wood wash (Harbor's
      // warm brown, the best of the three); only the alpha varies
      // slightly per room, so the rooms still read as different
      // rooms without the floor changing species.
      // V36 PER-ROOM FLOORS: the three rooms no longer share one wash.
      // Harbor stays warm amber, the cottage goes cool slate, Home goes
      // honey gold, on top of floor cells 0/1/9. V44 REPAINT: the
      // cells are now three wide quiet horizontal planks in
      // different tones, not horizontal/vertical/worn-dark. The
      // per-room wash is what still tells the rooms apart.
      if (INTERIOR_MAPS[mapId] && (ch === '.' || ch === 'R' || ch === 'o')) {
        ctx.fillStyle = mapId === 'harbor_house' ? 'rgba(255,180,80,0.20)'
          : mapId === 'saltquay_cottage' ? 'rgba(255,180,90,0.14)'
          : 'rgba(230,190,110,0.18)';
        ctx.fillRect(sx, sy, TILE, TILE);
      }
      /* V42 MAPS: the cottage is a different room, not Harbor House
       * again. Its timber walls wash cool slate, so the second
       * house never reads as the same room. Harbor House keeps
       * its warm amber floor wash above and no wall wash.
       * The V42 teal rug wash that used to sit here is gone: the
       * V66 one-piece rug block below paints a full-tile field
       * over it, so it never showed. Per-room rug color now
       * lives in that block (V70 FIX 2). */
      if (mapId === 'saltquay_cottage' && ch === '#') {
        ctx.fillStyle = 'rgba(120,150,185,0.22)';
        ctx.fillRect(sx, sy, TILE, TILE);
      }
      // V66 FIX2 RUG: the V60 repaint drew the SAME gold border,
      // inner border and centre diamond on EVERY rug tile, so a 4x2
      // rug read as eight identical marker tiles, not one rug. The
      // rug is now rendered as one piece: the gold border and inner
      // border run only along the block's outer edges (neighbours
      // checked per tile), the field carries a quiet woven stripe,
      // and ONE medallion sits at the block's centre junction,
      // drawn as four gold triangles, one per centre tile, with a
      // room-colour centre. Block origin is found by scanning left/up.
      // V70 FIX 2: each room has its own rug color. Harbor keeps
      // the warm red, the cottage gets teal, Home gets forest
      // green. The gold border, fleck and medallion stay the same
      // on all three, so the rugs still read as one set.
      if (INTERIOR_MAPS[mapId] && ch === 'R') {
        var rL = tileAt(m, tx - 1, ty) === 'R';
        var rR = tileAt(m, tx + 1, ty) === 'R';
        var rU = tileAt(m, tx, ty - 1) === 'R';
        var rD = tileAt(m, tx, ty + 1) === 'R';
        var rugField, rugWeft, rugLight, rMedal;
        // V128 FIX 8: block origin, found by scanning left/up, so
        // each rug block can carry its own colour and medallion.
        // The cottage has four small mats that all read as one
        // flat teal rectangle; they now take three palettes keyed
        // on the origin, with no two neighbouring mats sharing
        // one. Harbor and Home keep their single room colours.
        var rOx = tx;
        while (rOx > 0 && tileAt(m, rOx - 1, ty) === 'R') rOx--;
        var rOy = ty;
        while (rOy > 0 && tileAt(m, tx, rOy - 1) === 'R') rOy--;
        var rBw = 1;
        while (tileAt(m, rOx + rBw, rOy) === 'R') rBw++;
        var rBh = 1;
        while (tileAt(m, rOx, rOy + rBh) === 'R') rBh++;
        if (mapId === 'saltquay_cottage') {
          var rPi = (rOx + 2 * rOy + (rOy % 2)) % 3;
          if (rPi === 1) { rugField = '#4a6a3a'; rugWeft = '#38512c'; rugLight = '#5a8a4a'; }
          else if (rPi === 2) { rugField = '#2a5a52'; rugWeft = '#1e423c'; rugLight = '#387065'; } /* V175 part05 R7: brown mat read as tabletop */
          else { rugField = '#2f6a72'; rugWeft = '#24565e'; rugLight = '#3d7d86'; }
          rMedal = rPi;
        } else {
          rugField = mapId === 'gatehollow_home' ? '#3d6a38' : '#8e2f28';
          rugWeft = mapId === 'gatehollow_home' ? '#2f522c' : '#7a241f';
          rugLight = mapId === 'gatehollow_home' ? '#4c7d47' : '#a83d34';
          rMedal = 0;
        }
        ctx.fillStyle = rugField;
        ctx.fillRect(sx, sy, TILE, TILE);
        // V111 F-B4/F-A16: the V102 checker was a perfect 4px grid,
        // so at play scale the rug read as a checkerboard, not
        // woven fabric. The field now carries horizontal weft
        // stripes keyed on the GLOBAL pixel row, so stripes continue
        // across tile seams with no per-tile motif: a 6px repeat of
        // 2px light stripe, 3px field, 1px dark weft line.
        var rGy;
        for (rGy = 0; rGy < TILE; rGy++) {
          var rRow = (ty * TILE + rGy) % 6;
          if (rRow < 2) { ctx.fillStyle = rugLight; ctx.fillRect(sx, sy + rGy, TILE, 1); }
          else if (rRow === 5) { ctx.fillStyle = rugWeft; ctx.fillRect(sx, sy + rGy, TILE, 1); }
        }
        // Woven field: one small gold fleck whose corner alternates
        // per tile, so the field has texture without repeating a
        // motif on every tile.
        ctx.fillStyle = '#c8a85a';
        if ((tx + ty) % 2 === 0) ctx.fillRect(sx + 4, sy + 8, 1, 1);
        else ctx.fillRect(sx + 11, sy + 8, 1, 1);
        // Outer gold border, only where no rug neighbour continues.
        if (!rU) ctx.fillRect(sx, sy, TILE, 1);
        if (!rD) ctx.fillRect(sx, sy + 15, TILE, 1);
        if (!rL) ctx.fillRect(sx, sy, 1, TILE);
        if (!rR) ctx.fillRect(sx + 15, sy, 1, TILE);
        // Inner gold border, inset 2px, only along outer edges, so
        // it forms one continuous rectangle around the whole rug.
        // Each segment runs edge to edge where a rug neighbour
        // continues along that side, so no gap opens at tile seams.
        if (!rU) ctx.fillRect(rL ? sx : sx + 2, sy + 2, (rR ? 16 : 14) - (rL ? 0 : 2), 1);
        if (!rD) ctx.fillRect(rL ? sx : sx + 2, sy + 13, (rR ? 16 : 14) - (rL ? 0 : 2), 1);
        if (!rL) ctx.fillRect(sx + 2, rU ? sy : sy + 2, 1, (rD ? 16 : 14) - (rU ? 0 : 2));
        if (!rR) ctx.fillRect(sx + 13, rU ? sy : sy + 2, 1, (rD ? 16 : 14) - (rU ? 0 : 2));
        // V102 SECOND BORDER: a weft-dark line inset 4px, only along
        // outer edges, so the rug carries a double frame instead of
        // one thin gold line around a flat field.
        ctx.fillStyle = rugWeft;
        if (!rU) ctx.fillRect(rL ? sx : sx + 4, sy + 4, (rR ? 16 : 12) - (rL ? 0 : 4), 1);
        if (!rD) ctx.fillRect(rL ? sx : sx + 4, sy + 11, (rR ? 16 : 12) - (rL ? 0 : 4), 1);
        if (!rL) ctx.fillRect(sx + 4, rU ? sy : sy + 4, 1, (rD ? 16 : 12) - (rU ? 0 : 4));
        if (!rR) ctx.fillRect(sx + 11, rU ? sy : sy + 4, 1, (rD ? 16 : 12) - (rU ? 0 : 4));
        // One centre medallion on the four tiles around the
        // block's centre junction. Harbor and Home keep the
        // diamond. The cottage mats take a motif per palette:
        // diamond, square or cross. A block narrower than 2x2
        // (the cottage door runner) carries no medallion, so no
        // half motif paints on a 1-row mat.
        /* V175 part05 R7: medallion only on a truly rectangular
         * block, else border and weft only, no stray arrows. */
        var rRect = true;
        for (var rRy = 0; rRy < rBh && rRect; rRy++) {
          for (var rRx = 0; rRx < rBw; rRx++) {
            if (tileAt(m, rOx + rRx, rOy + rRy) !== 'R') { rRect = false; break; }
          }
        }
        /* V177 RUG: rRect only proves this tile pseudo-box is
         * solid. A rectangular lobe of an irregular rug passes
         * it and mirror tiles derive a different origin, so
         * half a medallion painted (Harbor runner, Home east
         * rug). Require the whole connected rug rectangle:
         * flood fill count equals bbox area. Paint only. */
        var rSeen = {}, rStack = [[tx, ty]], rCount = 0;
        var rMinX = tx, rMaxX = tx, rMinY = ty, rMaxY = ty;
        rSeen[tx + ',' + ty] = true;
        while (rStack.length) {
          var rCur = rStack.pop(), rPX = rCur[0], rPY = rCur[1];
          rCount++;
          if (rPX < rMinX) rMinX = rPX; if (rPX > rMaxX) rMaxX = rPX;
          if (rPY < rMinY) rMinY = rPY; if (rPY > rMaxY) rMaxY = rPY;
          var rDirs = [[1,0],[-1,0],[0,1],[0,-1]], rDi;
          for (rDi = 0; rDi < 4; rDi++) {
            var rNX = rPX + rDirs[rDi][0], rNY = rPY + rDirs[rDi][1];
            if (!rSeen[rNX + ',' + rNY] && tileAt(m, rNX, rNY) === 'R') {
              rSeen[rNX + ',' + rNY] = true;
              rStack.push([rNX, rNY]);
            }
          }
        }
        var rCompRect = rCount === (rMaxX - rMinX + 1) * (rMaxY - rMinY + 1);
        if (rRect && rCompRect && rBw >= 2 && rBh >= 2) {
        var rCx = rOx + Math.floor(rBw / 2) - 1;
        var rCy = rOy + Math.floor(rBh / 2) - 1;
        if (tx >= rCx && tx <= rCx + 1 && ty >= rCy && ty <= rCy + 1) {
          var rLeft = (tx === rCx), rTop = (ty === rCy);
          ctx.fillStyle = '#e8c85a';
          if (rMedal === 1) {
            ctx.fillRect(rLeft ? sx + 11 : sx, rTop ? sy + 11 : sy, 5, 5);
          } else if (rMedal === 2) {
            ctx.fillRect(rLeft ? sx + 10 : sx, rTop ? sy + 14 : sy, 6, 2);
            ctx.fillRect(rLeft ? sx + 14 : sx, rTop ? sy + 10 : sy, 2, 6);
          } else {
            var rK;
            for (rK = 0; rK < 6; rK++) {
              if (rLeft) ctx.fillRect(sx + 10 + rK, rTop ? sy + 15 - rK : sy + rK, 6 - rK, 1);
              else ctx.fillRect(sx, rTop ? sy + 15 - rK : sy + rK, 6 - rK, 1);
            }
          }
          ctx.fillStyle = rugField;
          ctx.fillRect(rLeft ? sx + 14 : sx, rTop ? sy + 14 : sy, 2, 2);
        }
        }
        // V102 CORNER DIAMONDS: a small gold diamond on each true
        // outer corner of the rug shape (a tile with two adjacent
        // outer edges), so the corners read finished. Shape-aware,
        // so the Harbor rug's stepped edge gets its step corners.
        var rCorn = (!rL && !rU) ? 0 : (!rR && !rU) ? 1 : (!rL && !rD) ? 2 : (!rR && !rD) ? 3 : -1;
        if (rCorn >= 0) {
          var rDX = (rCorn === 0 || rCorn === 2) ? sx + 2 : sx + 10;
          var rDY = (rCorn === 0 || rCorn === 1) ? sy + 2 : sy + 11;
          ctx.fillStyle = '#e8c85a';
          ctx.fillRect(rDX + 1, rDY, 2, 1);
          ctx.fillRect(rDX, rDY + 1, 4, 1);
          ctx.fillRect(rDX + 1, rDY + 2, 2, 1);
        }
      }
      // V66 INTERIOR WALLS: the north wall band was one flat cream
      // cell (16) repeated 20 wide, so the wall read as an empty
      // band. Timber posts break it into bays, a framed picture
      // hangs on row 1 at intervals in the room's own colour
      // (Harbor sea blue, Cottage green, Home warm red), and a dark
      // wood wainscot with a gold trim line anchors the bottom of
      // the band where it meets the floor. Pictures sit on row 1,
      // not row 0: the frame strip covers row 0's top 8px, so a
      // row-0 picture hides behind the chrome. Side walls and the
      // south wall keep the plain cell.
      // V94 INTERIORS FIX: the north-wall band runs to the map's
      // own last column, not hardcoded 19. The 16-wide interiors
      // end their bays at 14.
      if (INTERIOR_MAPS[mapId] && ch === '#' && ty <= 1 && tx > 0 && tx < m.rows[0].length - 1) {
        if (tx % 3 === 0) {
          ctx.fillStyle = 'rgba(90,60,35,0.9)';
          ctx.fillRect(sx, sy, 2, TILE);
        }
        if (ty === 1 && tx % 5 === 2) {
          var picArt = mapId === 'harbor_house' ? '#3a6ea5' : mapId === 'saltquay_cottage' ? '#4a7a4a' : '#a54a3a';
          ctx.fillStyle = '#8a6a2f';
          ctx.fillRect(sx + 3, sy + 2, 10, 8);
          ctx.fillStyle = picArt;
          ctx.fillRect(sx + 4, sy + 3, 8, 6);
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          ctx.fillRect(sx + 5, sy + 4, 2, 2);
        }
        if (ty === 1) {
          // V97 INTERIORS: the wainscot carries the room colour.
          // Harbor sea blue, cottage moss green, Home warm red.
          ctx.fillStyle = mapId === 'harbor_house' ? '#2f5a7a' : mapId === 'saltquay_cottage' ? '#4a6a3a' : '#7a3a2f';
          ctx.fillRect(sx, sy + 11, TILE, 5);
          ctx.fillStyle = 'rgba(212,175,55,0.75)';
          ctx.fillRect(sx, sy + 10, TILE, 1);
        }
      }
      // V94 INTERIORS FIX: the south wall band (last row) was one
      // flat cream cell, so the bottom of the view read as an
      // empty cream band. A dark wood wainscot with a gold trim
      // line anchors the top of the band where it meets the floor,
      // mirroring the north wall's row-1 wainscot, so the wall
      // reads as finished woodwork instead of blank plaster.
      if (INTERIOR_MAPS[mapId] && ch === '#' && ty === m.rows.length - 1 && tx > 0 && tx < m.rows[0].length - 1) {
        // V97 INTERIORS: the south wainscot matches the north one.
        ctx.fillStyle = mapId === 'harbor_house' ? '#2f5a7a' : mapId === 'saltquay_cottage' ? '#4a6a3a' : '#7a3a2f';
        ctx.fillRect(sx, sy, TILE, 5);
        ctx.fillStyle = 'rgba(212,175,55,0.75)';
        ctx.fillRect(sx, sy + 5, TILE, 1);
      }
      // V91 D2: the road path reads as scattered brown splats
      // because the edge and corner base cells are half dirt: a
      // 3-wide vertical run is dirt only down its middle with
      // grass wedges on both sides, and the half tiles never line
      // up into one band. Repaint every road path tile full-bleed
      // dirt first, then bite grass back in on the grass-facing
      // sides only, so adjacent path tiles merge into one
      // continuous winding band from the north exit to the south
      // exit. The V55 overlay below still adds its tufts,
      // speckles and bites on top, and the center pebble overlay
      // above still speckles path centers. Map data, walkability,
      // spawns and the road walk are untouched: paint only. The
      // exit arch tiles (E) keep their own cell, so the band runs
      // into both gates without painting over them.
      if (mapId === 'road' && ch === '.') {
        var rpU = isGrassChar(tileAt(m, tx, ty - 1));
        var rpD = isGrassChar(tileAt(m, tx, ty + 1));
        var rpL = isGrassChar(tileAt(m, tx - 1, ty));
        var rpR = isGrassChar(tileAt(m, tx + 1, ty));
        ctx.fillStyle = ((tx + 2 * ty) % 3 === 2) ? '#9a7350' : '#a88056';
        ctx.fillRect(sx, sy, TILE, TILE);
        // Speckle: two dark pebbles and one light pebble,
        // deterministic per tile, the same tones the V55 center
        // overlay uses, so the flat fill keeps the baked texture.
        var rpH = tileHash(tx, ty);
        ctx.fillStyle = '#6e5a40';
        ctx.fillRect(sx + 3 + (rpH % 3) * 4, sy + 4 + ((tx + ty) % 3) * 3, 2, 2);
        ctx.fillRect(sx + 10 - (rpH % 2) * 3, sy + 11 - ((tx * 2 + ty) % 3) * 2, 2, 2);
        // V132 FIXES (item 3): the light pebble was pale cream
        // (#c8bda8) on dark dirt, reading as scattered debris on the
        // road (freeroam-a f5142/f5144). It is now a mid tan close
        // to the fill tones, so it reads as a pebble in the dirt,
        // not a pale block dropped on it.
        ctx.fillStyle = '#b99a68';
        ctx.fillRect(sx + 7 + ((tx + 2 * ty) % 3) * 2, sy + 8, 2, 2);
        // Grass bites on the grass-facing sides only: one 4x4
        // bite per side, offset by (tx + ty) so bites never line
        // up down a run, plus a 2x2 tuft beside each bite.
        ctx.fillStyle = '#3f8f3e';
        var rpB = 2 + (((tx + ty) % 3) * 4);
        var rpT = (rpB + 8) % 12;
        if (rpU) { ctx.fillRect(sx + rpB, sy, 4, 4); ctx.fillRect(sx + rpT, sy + 1, 2, 2); }
        if (rpD) { ctx.fillRect(sx + rpB, sy + 12, 4, 4); ctx.fillRect(sx + rpT, sy + 13, 2, 2); }
        if (rpL) { ctx.fillRect(sx, sy + rpB, 4, 4); ctx.fillRect(sx + 1, sy + rpT, 2, 2); }
        if (rpR) { ctx.fillRect(sx + 12, sy + rpB, 4, 4); ctx.fillRect(sx + 13, sy + rpT, 2, 2); }
      }
      /* V110 F-C2 CRAGFALL DIRT: the road path gets a full repaint
       * above (two-tone fill, speckles, grass bites), but Cragfall
       * dirt never did, so its streets and house aprons render as
       * flat brown rectangles of base art with ruler-straight
       * edges. Same recipe, cragfall-only: a two-tone fill varying
       * by (tx + 2ty), speckle pebbles on every tile, grass bites
       * on every grass-facing side, and a worn darker rut down the
       * run direction on straights and edge tiles, so the dirt
       * reads as a trodden track, not a brown slab. Rendering
       * only; the V21 centre pebbles and V55 edge tufts still run
       * after this block, on top. Gatehollow and road dirt are
       * untouched: this block is cragfall-gated. */
      if (mapId === 'cragfall' && ch === '.') {
        var cfU = isGrassChar(tileAt(m, tx, ty - 1));
        var cfD = isGrassChar(tileAt(m, tx, ty + 1));
        var cfL = isGrassChar(tileAt(m, tx - 1, ty));
        var cfR = isGrassChar(tileAt(m, tx + 1, ty));
        var cfPe = pathTileIndex(m, tx, ty, false);
        ctx.fillStyle = ((tx + 2 * ty) % 3 === 2) ? '#9a7350' : '#a88056';
        ctx.fillRect(sx, sy, TILE, TILE);
        var cfH = tileHash(tx, ty);
        ctx.fillStyle = '#6e5a40';
        ctx.fillRect(sx + 3 + (cfH % 3) * 4, sy + 4 + ((tx + ty) % 3) * 3, 2, 2);
        ctx.fillRect(sx + 10 - (cfH % 2) * 3, sy + 11 - ((tx * 2 + ty) % 3) * 2, 2, 2);
        // V132 FIXES (item 3): same pale-pebble blend as the road
        // below: the light pebble drops from pale cream to mid tan.
        ctx.fillStyle = '#b99a68';
        ctx.fillRect(sx + 7 + ((tx + 2 * ty) % 3) * 2, sy + 8, 2, 2);
        // Grass bites on the grass-facing sides only: one 4x4 bite
        // per side, offset by (tx + ty) so bites never line up down
        // a run, plus a 2x2 tuft beside each bite.
        ctx.fillStyle = '#3f8f3e';
        var cfB = 2 + (((tx + ty) % 3) * 4);
        var cfT = (cfB + 8) % 12;
        if (cfU) { ctx.fillRect(sx + cfB, sy, 4, 4); ctx.fillRect(sx + cfT, sy + 1, 2, 2); }
        if (cfD) { ctx.fillRect(sx + cfB, sy + 12, 4, 4); ctx.fillRect(sx + cfT, sy + 13, 2, 2); }
        if (cfL) { ctx.fillRect(sx, sy + cfB, 4, 4); ctx.fillRect(sx + 1, sy + cfT, 2, 2); }
        if (cfR) { ctx.fillRect(sx + 12, sy + cfB, 4, 4); ctx.fillRect(sx + 13, sy + cfT, 2, 2); }
        // Worn rut: a darker 2px track down the run direction, so
        // a street reads walked, not painted. Vertical straights
        // (15) and vertical edges (7/8) rut down the dirt half;
        // horizontal edges (5/6) rut across it; deep-interior
        // centres (4, apron middles with no grass neighbour) take
        // a worn patch instead, so no apron tile stays flat.
        ctx.fillStyle = '#8a6a42';
        if (cfPe === 15) {
          ctx.fillRect(sx + 7 + (ty % 2), sy, 2, TILE);
        } else if (cfPe === 7) {
          ctx.fillRect(sx + 11 + (ty % 2), sy, 2, TILE);
        } else if (cfPe === 8) {
          ctx.fillRect(sx + 3 + (ty % 2), sy, 2, TILE);
        } else if (cfPe === 5) {
          ctx.fillRect(sx, sy + 11 + (tx % 2), TILE, 2);
        } else if (cfPe === 6) {
          ctx.fillRect(sx, sy + 3 + (tx % 2), TILE, 2);
        } else if (cfPe === 4) {
          var cfPx = 3 + ((tx * 2 + ty) % 3) * 2;
          var cfPy = 4 + ((tx + ty) % 3) * 2;
          ctx.fillRect(sx + cfPx, sy + cfPy, 6, 2);
          ctx.fillRect(sx + cfPx + 1, sy + cfPy + 2, 4, 2);
        }
      }
      /* V111 F-B8 SALTQUAY DIRT: the dirt street and quay rendered
       * as flat brown base art (sqGround cells 3/4) with no repaint,
       * so the whole street read as one flat brown band next to the
       * varied cobbles. Same recipe as the road and Cragfall dirt:
       * a two-tone fill varying by (tx + 2ty), speckle pebbles on
       * every tile, grass bites on every grass-facing side, and a
       * worn rut down the run direction, so the street reads as a
       * trodden track. Rendering only; the V21 overlay below still
       * adds its pebbles on top. Cobble 'P', boardwalk 'w' and the
       * quay edge tiles are untouched: this block is '.'-gated. */
      if (mapId === 'saltquay' && ch === '.') {
        // V127 B-02 / NIT 5: the V111 two-tone fill sat within ~10
        // RGB, the rut was one 2px line and the pebbles 2px, so the
        // street and the quay band still read as flat brown slabs
        // (before-shot street std 9.9). The tones spread wider,
        // the ruts are two 3px wheel tracks, the pebbles are bigger
        // and more numerous, and the worn patches grow, so the dirt
        // reads as a trodden street, not a brown fill.
        var sqU = isGrassChar(tileAt(m, tx, ty - 1));
        var sqD = isGrassChar(tileAt(m, tx, ty + 1));
        var sqL = isGrassChar(tileAt(m, tx - 1, ty));
        var sqR = isGrassChar(tileAt(m, tx + 1, ty));
        // V127 B-02 round 2: the first widened fill still measured
        // street std 11 in the evening after-shot, the dusk tint
        // crushing the ruts and pebbles to mud. The fill spread
        // widens (#7a5230 to #b88f5c), the pebbles go darker and
        // more numerous, and the ruts below go darker and wider.
        // V130 QUAY: the row-11 quay band alternated tone per tile,
        // which averages to one flat brown strip at distance. The
        // fill now runs in 2-tile tone runs on the quay row, with
        // a wider spread, so the band breaks into visible patches.
        if (ty === 11) {
          var qRun = Math.floor(tx / 2) % 3;
          ctx.fillStyle = qRun === 0 ? '#7a5230' : qRun === 1 ? '#b88f5c' : '#96683f';
        } else {
          // V132 FIXES (item 8): the per-tile alternation averaged
          // to one flat brown at distance, and with the full-height
          // wheel tracks below the 2-tile street read as a tree
          // trunk with bark striations (freeroam-b f110/f186/f124).
          // 3-row tone runs break the street column into visible
          // patches instead of one vertical band.
          var sqRun = Math.floor(ty / 3) % 3;
          // V150 TRUNK STREET: the dark brown runs plus dark ruts
          // still read as one vertical trunk band at play scale.
          // The street fill lightens to sandy trodden earth (the
          // quay row keeps its darker wet tones), so the column
          // reads as a sunlit harbor street, not bark.
          /* V167 STREET (audit part02 #2): fill lightens toward
           * the cobble family so street and plaza are one ground
           * plane, not a beige monument between grey fields. */
          ctx.fillStyle = sqRun === 0 ? '#b89a6e' : sqRun === 1 ? '#dcc096' : '#c8aa7c';
        }
        ctx.fillRect(sx, sy, TILE, TILE);
        var sqH = tileHash(tx, ty);
        ctx.fillStyle = '#4a3018';
        ctx.fillRect(sx + 2 + (sqH % 3) * 4, sy + 3 + ((tx + ty) % 3) * 3, 3, 2);
        ctx.fillRect(sx + 9 - (sqH % 2) * 3, sy + 10 - ((tx * 2 + ty) % 3) * 2, 2, 2);
        ctx.fillRect(sx + 5 + ((tx + ty * 2) % 3) * 3, sy + 6 + ((tx * 3 + ty) % 2) * 4, 2, 2);
        ctx.fillRect(sx + 12 - (sqH % 3) * 3, sy + 2 + ((tx + ty) % 3) * 2, 2, 2);
        // V132 FIXES (item 3): the pale-cream pebbles (#d8cba8)
        // read as debris on the street; mid tan blends them in.
        ctx.fillStyle = '#c0a06e';
        ctx.fillRect(sx + 7 + ((tx + 2 * ty) % 3) * 2, sy + 8, 2, 2);
        ctx.fillRect(sx + 3 + ((tx * 2 + ty) % 4) * 2, sy + 12 - ((tx + ty) % 3), 2, 2);
        ctx.fillStyle = '#3f8f3e';
        var sqB = 2 + (((tx + ty) % 3) * 4);
        var sqT = (sqB + 8) % 12;
        if (sqU) { ctx.fillRect(sx + sqB, sy, 4, 4); ctx.fillRect(sx + sqT, sy + 1, 2, 2); }
        if (sqD) { ctx.fillRect(sx + sqB, sy + 12, 4, 4); ctx.fillRect(sx + sqT, sy + 13, 2, 2); }
        if (sqL) { ctx.fillRect(sx, sy + sqB, 4, 4); ctx.fillRect(sx + 1, sy + sqT, 2, 2); }
        if (sqR) { ctx.fillRect(sx + 12, sy + sqB, 4, 4); ctx.fillRect(sx + 13, sy + sqT, 2, 2); }
        // Worn ruts: two wheel tracks down the street columns
        // (offset by row so the pair weaves), two across the quay
        // row, a bigger worn patch on deep-interior tiles.
        // Round 2: the 3px #6e4f2a tracks washed out under the
        // dusk tint, so the ruts go 4px wide and #4a2f16, and the
        // worn strips go brighter, so wheel-wear reads at a glance.
        ctx.fillStyle = '#4a2f16';
        if (tileAt(m, tx, ty - 1) === '.' && tileAt(m, tx, ty + 1) === '.') {
          // V133 FIXES (item 1): the v132 dashed ruts broke the trunk
          // read at crop scale, but at full-frame play scale the
          // street was still one flat brown band: no edge, no worn
          // middle, nothing to read as a street. The street now has
          // a cart-track cross-section: a dark edge line on each
          // outer side, a pair of dashed wheel ruts moved in from
          // the tile edges to flank the middle, and a bright worn
          // center straddling the seam between the two street
          // columns. The ruts stay dashed (v132) and the center
          // wear is dashed too, phased by row, so no element runs
          // the full height as a ruler line. Prototyped offline
          // (verify/v133-fixes/street_prototype.py): cross-section
          // edge 49 / ruts 83 / center 151 / fill 115, reads as a
          // track at 2x play scale, not a band or a trunk.
          var sqPh = (ty % 2) * 3;
          // sqLeft is true when this tile is the RIGHT column of
          // the pair (its left neighbor is street). The rut and
          // wear x positions mirror across the seam.
          var sqLeft = tileAt(m, tx - 1, ty) === '.';
          // Dark edge lines on the outer sides only. The inner
          // sides face the other street column, not grass or
          // cobble, so they get no line.
          /* V167 STREET (audit part02 #2): continuous dark edge
           * lines deleted; broken 3-4px edge ticks only, phased
           * by row, so the column stops reading as a trunk/wall. */
          ctx.fillStyle = 'rgba(90,64,36,0.65)';
          if (!sqLeft && ty % 2 === 0) { ctx.fillRect(sx, sy + 2 + (ty % 3), 1, 4); ctx.fillRect(sx, sy + 10, 1, 3); }
          if (tileAt(m, tx + 1, ty) !== '.' && ty % 2 === 1) { ctx.fillRect(sx + 15, sy + 1 + (ty % 3), 1, 4); ctx.fillRect(sx + 15, sy + 11, 1, 3); }
          // Wheel ruts, 3px, dashed, flanking the worn center:
          // street-local x 7-9 on the left column, 22-24 on the
          // right column (13px gauge).
          var sqRutX = sqLeft ? 6 : 7;
          /* V167: ruts lighten and narrow so they read as wear,
           * not bark striations. */
          ctx.fillStyle = 'rgba(122,90,56,0.75)';
          ctx.fillRect(sx + sqRutX, sy + sqPh, 2, 5);
          ctx.fillRect(sx + sqRutX, sy + 9 + sqPh, 2, 4);
          // Worn center, bright #d8b878, dashed, straddling the
          // seam: 5px on the left column (sx+11..15), 4px on the
          // right column (sx..3), 9px total. Second run is 5px
          // tall so it ends exactly at the tile edge.
          var sqWearX = sqLeft ? 0 : 11, sqWearW = sqLeft ? 4 : 5;
          ctx.fillStyle = '#ecd09a';
          ctx.fillRect(sx + sqWearX, sy + 1 + sqPh, sqWearW, 6);
          ctx.fillRect(sx + sqWearX, sy + 9 + sqPh, sqWearW, 5);
          // V150 FLAGSTONES: pale stepping slabs laid across the
          // seam every other row break the vertical band into a
          // walked street rhythm, the way Pokemon town paths use
          // light paving to carry the eye along the route. Each
          // slab half is drawn by its own column tile.
          /* V167 STREET (audit part02 #2): flagstones every 3rd
           * row max, offset half-slabs, so they stop reading as
           * ladder rungs across the full street width. */
          if (ty % 3 === 0) {
            var sqSlabX = sqLeft ? 2 : 4, sqSlabW = 8;
            ctx.fillStyle = '#e3d3ac';
            ctx.fillRect(sx + sqSlabX, sy + 6, sqSlabW, 4);
            ctx.fillStyle = '#b89a6a';
            ctx.fillRect(sx + sqSlabX, sy + 9, sqSlabW, 1);
            ctx.fillStyle = '#f2e6c4';
            ctx.fillRect(sx + sqSlabX + 1, sy + 6, sqSlabW - 2, 1);
          }
        } else if (tileAt(m, tx - 1, ty) === '.' && tileAt(m, tx + 1, ty) === '.') {
          ctx.fillRect(sx, sy + 1 + (tx % 2), TILE, 4);
          ctx.fillRect(sx, sy + 11 - (tx % 2), TILE, 4);
          ctx.fillStyle = '#d8b878';
          ctx.fillRect(sx + 2, sy + 6 + (tx % 2), 4, 2);
          ctx.fillRect(sx + 10, sy + 7 - (tx % 2), 4, 2);
        } else if (!sqU && !sqD && !sqL && !sqR) {
          var sqPx = 2 + ((tx * 2 + ty) % 3) * 2;
          var sqPy = 3 + ((tx + ty) % 3) * 2;
          ctx.fillStyle = '#4a2f16';
          ctx.fillRect(sx + sqPx, sy + sqPy, 8, 3);
          ctx.fillRect(sx + sqPx + 1, sy + sqPy + 3, 6, 2);
          ctx.fillStyle = '#d8b878';
          ctx.fillRect(sx + sqPx + 2, sy + sqPy + 1, 4, 1);
        }
        // V130 QUAY: a darker worn strip along the water-side edge
        // of the quay row, depth varying per tile, plus a lighter
        // dry strip on the grass side and a bigger pebble, so the
        // band has a top and a bottom instead of one flat fill.
        if (ty === 11) {
          var qW = 3 + ((tx * 5) % 3);
          ctx.fillStyle = '#4a2f16';
          ctx.fillRect(sx, sy + 16 - qW, TILE, qW);
          if ((tx % 3) === 0) {
            ctx.fillStyle = '#d8b878';
            ctx.fillRect(sx + 2, sy + 1, 12, 2);
          }
          ctx.fillStyle = '#4a3018';
          ctx.fillRect(sx + 3 + ((tx * 3) % 5) * 2, sy + 6, 3, 2);
        }
        // V127 NIT 5/6: sand spills from the quay dirt onto the
        // beach below. The dirt tiles directly above each sand
        // inlet carry a stepped sand spill at their foot, so the
        // dirt-to-sand boundary undulates instead of running
        // straight across row 11.
        if (ty === 11 && (tx === 6 || tx === 7 || tx === 12 || tx === 16 || tx === 18)) {
          var sqSp = 4 + ((tx * 3) % 3);
          ctx.fillStyle = '#d9c48f';
          ctx.fillRect(sx, sy + 16 - sqSp, 8, sqSp);
          ctx.fillRect(sx + 8, sy + 16 - sqSp - 1, 8, sqSp + 1);
          ctx.fillStyle = '#b89a5e';
          ctx.fillRect(sx, sy + 14 - sqSp, 8, 1);
          ctx.fillRect(sx + 8, sy + 13 - sqSp, 8, 1);
        }
      }
      /* V127 A-03 GATEHOLLOW DIRT: the road and Cragfall dirt got
       * full repaints (V91/V110) but Gatehollow dirt never did, so
       * its street rendered as flat brown base art with a straight
       * 4-wide ribbon edge, even with the V21 worn edge and the
       * V93 half-grass transition. Same recipe as the road dirt:
       * a two-tone fill varying by (tx + 2ty), speckle pebbles on
       * every tile, grass bites on every grass-facing side, and a
       * worn rut down the run direction on straights, so the street
       * reads as a trodden track. Rendering only; the V21 pebbles,
       * V55 edge tufts and V93 half-grass still run after this
       * block, on top. The map bites (V127, five 'g' tiles) break
       * the ribbon edge in the data as well. Exit tiles (E) keep
       * their own cell, so the band runs into the south gate
       * without painting over it. */
      if (mapId === 'gatehollow' && ch === '.') {
        var ghU = isGrassChar(tileAt(m, tx, ty - 1));
        var ghD = isGrassChar(tileAt(m, tx, ty + 1));
        var ghL = isGrassChar(tileAt(m, tx - 1, ty));
        var ghR = isGrassChar(tileAt(m, tx + 1, ty));
        var ghPe = pathTileIndex(m, tx, ty, false);
        // V130 STREET: the fill alternated tone per tile, which
        // averages to one continuous brown band at distance. The
        // fill now runs in 3-tile vertical runs with a wider
        // spread, so the band breaks into visible patches.
        var ghRun = Math.floor(ty / 3) % 3;
        ctx.fillStyle = ghRun === 0 ? '#8a5f33' : ghRun === 1 ? '#ad8256' : '#c09a68';
        ctx.fillRect(sx, sy, TILE, TILE);
        var ghH = tileHash(tx, ty);
        ctx.fillStyle = '#6e4f2a';
        ctx.fillRect(sx + 3 + (ghH % 3) * 4, sy + 4 + ((tx + ty) % 3) * 3, 2, 2);
        ctx.fillRect(sx + 10 - (ghH % 2) * 3, sy + 11 - ((tx * 2 + ty) % 3) * 2, 2, 2);
        // V132 FIXES (item 3): the light pebble drops from pale
        // cream (#d8cba8) to mid tan, so it reads as a pebble in
        // the street, not debris on it (freeroam-a f5032).
        ctx.fillStyle = '#c0a06e';
        ctx.fillRect(sx + 7 + ((tx + 2 * ty) % 3) * 2, sy + 8, 2, 2);
        ctx.fillStyle = '#3f8f3e';
        var ghB = 2 + (((tx + ty) % 3) * 4);
        var ghT = (ghB + 8) % 12;
        if (ghU) { ctx.fillRect(sx + ghB, sy, 4, 4); ctx.fillRect(sx + ghT, sy + 1, 2, 2); }
        if (ghD) { ctx.fillRect(sx + ghB, sy + 12, 4, 4); ctx.fillRect(sx + ghT, sy + 13, 2, 2); }
        if (ghL) { ctx.fillRect(sx, sy + ghB, 4, 4); ctx.fillRect(sx + 1, sy + ghT, 2, 2); }
        if (ghR) { ctx.fillRect(sx + 12, sy + ghB, 4, 4); ctx.fillRect(sx + 13, sy + ghT, 2, 2); }
        // V130 STREET: one tile in three takes a deeper 6px grass
        // bite, so the street edge breaks up harder at distance.
        if ((tx * 3 + ty * 5) % 3 === 0) {
          if (ghL) { ctx.fillRect(sx, sy + ghB, 6, 6); }
          if (ghR) { ctx.fillRect(sx + 10, sy + ghB, 6, 6); }
          if (ghU) { ctx.fillRect(sx + ghB, sy, 6, 6); }
          if (ghD) { ctx.fillRect(sx + ghB, sy + 10, 6, 6); }
        }
        // Worn rut down the run direction on straights and edges,
        // a worn patch on deep-interior centres, so no street or
        // apron tile stays flat.
        ctx.fillStyle = '#6e4f2a';
        if (ghPe === 15) {
          ctx.fillRect(sx + 3 + (ty % 3), sy, 3, TILE);
          ctx.fillRect(sx + 10 - (ty % 3), sy, 3, TILE);
        } else if (ghPe === 7) {
          ctx.fillRect(sx + 11 + (ty % 3), sy, 3, TILE);
        } else if (ghPe === 8) {
          ctx.fillRect(sx + 3 + (ty % 3), sy, 3, TILE);
        } else if (ghPe === 5) {
          ctx.fillRect(sx, sy + 11 + (tx % 3), TILE, 3);
        } else if (ghPe === 6) {
          ctx.fillRect(sx, sy + 3 + (tx % 3), TILE, 3);
        } else if (ghPe === 4) {
          var ghPx = 3 + ((tx * 2 + ty) % 3) * 2;
          var ghPy = 4 + ((tx + ty) % 3) * 2;
          ctx.fillRect(sx + ghPx, sy + ghPy, 6, 2);
          ctx.fillRect(sx + ghPx + 1, sy + ghPy + 2, 4, 2);
        }
        // V132 FIXES (item 3): the V130 pale worn patch (4x3
        // #c8a878 on straight tiles) is removed outright: on the
        // brown street it read as a pale block dropped at random
        // (freeroam-a f5032), the same debris read as the pebbles
        // above. The 3-tone fill runs above already carry the
        // light variation, so nothing replaces it.
      }
      /* V119 HARBOR WATER: the open harbor water (row 13, water
       * above) was one flat blue band: its two base cells average
       * within ~20 RGB of each other. A second blue tone is painted
       * over a hash-varied third of the tiles, plus a pale wave line
       * at a hash-varied height on every tile, so the band reads as
       * two tones with a wave rhythm. Paint only, open water only:
       * row 12 keeps its foam edge, dock edge and piers. The foam
       * and shimmer passes in render() still draw on top. */
      if (mapId === 'saltquay' && ch === '~' && tileAt(m, tx, ty - 1) === '~') {
        var hwH = tileHash(tx, ty);
        if (hwH % 3 === 0) {
          ctx.fillStyle = 'rgba(8,50,120,0.45)';
          ctx.fillRect(sx, sy, TILE, TILE);
        }
        ctx.fillStyle = '#7fb2e8';
        var hwY = 3 + (hwH % 8);
        var hwX = 2 + ((tx * 3 + ty) % 4);
        ctx.fillRect(sx + hwX, sy + hwY, 10, 1);
      }
      /* V111 F-B8 VERGE TUFTS: the Saltquay verge grass cells carry
       * baked white speckles on a fixed dot grid, so the verge reads
       * as dotted wallpaper. The dots are baked into the sheet, so
       * they cannot move; instead a dark-green tuft overlay on a
       * hash-varied third of the grass tiles breaks the regularity,
       * two blades at offsets keyed off (tx + ty) so no two adjacent
       * tiles share a tuft position. */
      if (mapId === 'saltquay' && ch === ',' && tileHash(tx, ty) % 3 === 0) {
        var tuX = 2 + ((tx * 3 + ty * 2) % 11);
        var tuY = 3 + ((tx + ty * 3) % 9);
        ctx.fillStyle = '#2f6b2f';
        ctx.fillRect(sx + tuX, sy + tuY, 1, 3);
        ctx.fillRect(sx + tuX + 2, sy + tuY + 1, 1, 2);
      }
      // V21 TILE OVERLAYS, all deterministic per tile (hash-driven,
      // never random per frame), same pattern as the Dreamrest
      // drifts above. Round 2 variation on top of the base cells:
      // dirt path centers get pebble speckle, plain snow gets a
      // glint, Saltquay cobbles get moss and its dirt street gets
      // pebbles, interior floors get a worn plank mark.
      if ((mapId === 'gatehollow' || mapId === 'road' || mapId === 'cragfall') && ch === '.' && pathTileIndex(m, tx, ty, false) === 4) {
        if (tileHash(tx, ty) === 1) {
          ctx.fillStyle = '#6e5a40';
          ctx.fillRect(sx + 4, sy + 5, 2, 2); ctx.fillRect(sx + 11, sy + 10, 2, 2);
        } else if (tileHash(tx, ty) === 6) {
          // V132 FIXES (item 3): the centre light speck drops from
          // pale cream (#c8bda8) to mid tan, same debris read as
          // the repaint pebbles above.
          ctx.fillStyle = '#b99a68';
          ctx.fillRect(sx + 7, sy + 8, 2, 2);
          ctx.fillStyle = '#6e5a40';
          ctx.fillRect(sx + 12, sy + 4, 2, 2);
        } else if (tileHash(tx, ty) === 8) {
          ctx.fillStyle = '#6e5a40';
          ctx.fillRect(sx + 6, sy + 11, 2, 2);
        }
      }
      // V55 DIRT: the path edge and corner cells (ground 5-12) put
      // a flat tan half tile on the grass with a hard straight edge
      // and one tone, so a lone edge tile on the winding road read
      // as a brown stain, not a path. The base art is untouched:
      // this overlay only breaks the edge and varies the tone. Two
      // grass tufts straddle the dirt boundary at hash-shifted
      // spots, and two speckles (one dark, one light) sit inside
      // the dirt half. Path centers (4) keep their own pebble
      // overlay above, the verge blend (15) is already grassy, and
      // Saltquay and Dreamrest never reach this branch.
      if ((mapId === 'gatehollow' || mapId === 'road' || mapId === 'cragfall') && ch === '.') {
        var pe = pathTileIndex(m, tx, ty, false);
        if (pe >= 5 && pe <= 12) {
          var eo = (tx + 2 * ty) % 3;
          var eShift = eo * 4;
          // Per-cell points: [tuftA, tuftB, darkSpeck, lightSpeck].
          // Tufts sit on the dirt side of the boundary; specks sit
          // inside the dirt half.
          var eCells = {
            5: [[2, 7], [10, 9], [6, 12], [12, 13]],
            6: [[2, 7], [10, 5], [6, 2], [12, 3]],
            7: [[7, 2], [9, 10], [12, 6], [13, 12]],
            8: [[7, 2], [5, 10], [2, 6], [3, 12]],
            9: [[8, 3], [3, 8], [11, 11], [12, 6]],
            10: [[5, 3], [10, 8], [3, 11], [2, 6]],
            11: [[8, 10], [3, 5], [11, 3], [12, 10]],
            12: [[5, 10], [10, 5], [3, 3], [2, 10]]
          };
          var ePts = eCells[pe];
          if (ePts) {
            ctx.fillStyle = '#3f8f3e';
            if (pe === 5 || pe === 6) {
              ctx.fillRect(sx + ePts[0][0] + eShift, sy + ePts[0][1], 2, 2);
              ctx.fillRect(sx + ePts[1][0] - eShift, sy + ePts[1][1], 2, 2);
            } else if (pe === 7 || pe === 8) {
              ctx.fillRect(sx + ePts[0][0], sy + ePts[0][1] + eShift, 2, 2);
              ctx.fillRect(sx + ePts[1][0], sy + ePts[1][1] - eShift, 2, 2);
            } else {
              ctx.fillRect(sx + ePts[0][0], sy + ePts[0][1], 2, 2);
              ctx.fillRect(sx + ePts[1][0], sy + ePts[1][1], 2, 2);
            }
            ctx.fillStyle = '#8a6a42';
            ctx.fillRect(sx + ePts[2][0], sy + ePts[2][1], 2, 2);
            // V132 FIXES (item 3): the edge light speck drops from
            // pale cream (#c8a878) to mid tan, same debris read as
            // the centre pebbles above.
            ctx.fillStyle = '#b08d5e';
            ctx.fillRect(sx + ePts[3][0], sy + ePts[3][1], 2, 2);
            // V55 DIRT (strengthened): the tufts and speckles alone
            // were too small to break the flat tan rectangle at 1x.
            // One 4x4 grass bite straddles the dirt boundary on every
            // edge tile, so the edge reads as grass growing into the
            // path, not a straight cut. The bite always touches the
            // grass side (it spans the boundary line), so it never
            // floats as a lone green square on dirt. Its position
            // along the boundary varies by (x*3 + y), which varies
            // down a column where tileHash does not.
            var eBite = 2 + (((tx * 3 + ty) % 3) * 4);
            ctx.fillStyle = '#3f8f3e';
            if (pe === 5 || pe === 6) {
              ctx.fillRect(sx + eBite, sy + 6, 4, 4);
            } else if (pe === 7 || pe === 8) {
              ctx.fillRect(sx + 6, sy + eBite, 4, 4);
            } else {
              ctx.fillRect(sx + 6, sy + 6, 4, 4);
            }
          }
        }
      }
      if (mapId === 'dreamrest' && ch === '.' && pathTileIndex(m, tx, ty, true) === 2) {
        // V130 A-05: these fixed dots sat at the same spots as the
        // boot prints and reinforced the dotted centre line. They
        // jitter per tile now and the dark pair is lighter.
        var spJx = ((tx * 3 + ty) % 3) - 1;
        var spJy = ((tx + ty * 2) % 3) - 1;
        if (tileHash(tx, ty) === 1) {
          ctx.fillStyle = 'rgba(90,100,110,0.45)';
          ctx.fillRect(sx + 5 + spJx, sy + 6 + spJy, 2, 2); ctx.fillRect(sx + 10 - spJx, sy + 11 - spJy, 2, 2);
        } else if (tileHash(tx, ty) === 6) {
          ctx.fillStyle = 'rgba(200,205,215,0.8)';
          ctx.fillRect(sx + 7 + spJx, sy + 8 + spJy, 2, 2);
        }
      }
      if (mapId === 'dreamrest' && ch === ',') {
        /* V111 F-A14: the sparkle dots used FIXED offsets per hash,
         * so the same dot sat at the same spot on every tile of
         * that hash and the snow read as a dotted grid. Every dot
         * now shifts by a per-tile delta keyed off (tx + ty), -1 to
         * +1 px on each axis, so no two adjacent tiles share a dot
         * position. The plus-shape glints keep their shape. */
        var spDx = ((tx * 2 + ty) % 3) - 1;
        var spDy = ((tx + ty * 2) % 3) - 1;
        if (tileHash(tx, ty) === 9) {
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.fillRect(sx + 5 + spDx, sy + 4 + spDy, 2, 2);
          ctx.fillStyle = 'rgba(170,200,230,0.7)';
          ctx.fillRect(sx + 11 + spDx, sy + 10 + spDy, 2, 2);
          // V57 SPARKLE: a plus-shaped glint on the hash 9 tiles,
          // so the sparkle reads as glint, not speckle.
          ctx.fillStyle = 'rgba(255,255,255,0.95)';
          ctx.fillRect(sx + 7 + spDx, sy + 7 + spDy, 2, 2);
          ctx.fillRect(sx + 7 + spDx, sy + 5 + spDy, 1, 1);
          ctx.fillRect(sx + 7 + spDx, sy + 10 + spDy, 1, 1);
          ctx.fillRect(sx + 5 + spDx, sy + 7 + spDy, 1, 1);
          ctx.fillRect(sx + 10 + spDx, sy + 7 + spDy, 1, 1);
        } else if (tileHash(tx, ty) === 8) {
          ctx.fillStyle = 'rgba(170,200,230,0.7)';
          ctx.fillRect(sx + 7 + spDx, sy + 12 + spDy, 2, 2);
        } else if (tileHash(tx, ty) === 6) {
          // V55 OVERWORLD: a third sparkle hash, so the snow field
          // carries a little more glint between the drifts. Same
          // 2px dots, mirrored offsets from the hash 9 pair.
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.fillRect(sx + 11 + spDx, sy + 5 + spDy, 2, 2);
          ctx.fillStyle = 'rgba(170,200,230,0.7)';
          ctx.fillRect(sx + 4 + spDx, sy + 11 + spDy, 2, 2);
        } else if (tileHash(tx, ty) === 3) {
          // V57 SPARKLE: a fourth glint hash, so the open snow
          // carries sparkle between the drifts, not only on the
          // ponds. Same 2px dots, fresh offsets.
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.fillRect(sx + 4 + spDx, sy + 12 + spDy, 2, 2);
          ctx.fillStyle = 'rgba(170,200,230,0.7)';
          ctx.fillRect(sx + 11 + spDx, sy + 4 + spDy, 2, 2);
        }
      }
      // V93 D7: the open snow gets a second drift tone, sparkle
      // clusters, footprints straying off the path, and named props,
      // so the field stops reading as 70 percent empty blank. All
      // paint only, on walkable ',' tiles; no collision changes.
      if (mapId === 'dreamrest' && ch === ',') {
        // Second pale-blue drift tone, on the hash-5 plain tiles
        // the V57 drift never touched.
        if (tileHash(tx, ty) === 5) {
          var sCx = sx + 6 + ((tx + ty) % 3) * 2;
          var sCy = sy + 9;
          ctx.fillStyle = 'rgba(163,190,220,0.6)';
          ctx.beginPath(); ctx.ellipse(sCx, sCy + 2, 6, 2, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#eaf3fc';
          ctx.beginPath(); ctx.ellipse(sCx, sCy, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.95)';
          ctx.fillRect(sCx - 2, sCy - 2, 3, 1);
        }
        // Sparkle cluster: three glints grouped, on a fresh key so
        // they never line up with the single-dot hashes above.
        if ((tx + 2 * ty) % 11 === 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.95)';
          ctx.fillRect(sx + 3, sy + 3, 2, 2);
          ctx.fillRect(sx + 3, sy + 2, 1, 1);
          ctx.fillRect(sx + 3, sy + 5, 1, 1);
          ctx.fillRect(sx + 2, sy + 3, 1, 1);
          ctx.fillRect(sx + 5, sy + 3, 1, 1);
          ctx.fillRect(sx + 11, sy + 11, 2, 2);
          ctx.fillStyle = 'rgba(170,200,230,0.8)';
          ctx.fillRect(sx + 12, sy + 5, 2, 2);
        }
        // Footprints straying off the path: a print pair on open
        // snow tiles that touch the path, so the field reads walked.
        if ((tileAt(m, tx - 1, ty) === '.' || tileAt(m, tx + 1, ty) === '.' ||
             tileAt(m, tx, ty - 1) === '.' || tileAt(m, tx, ty + 1) === '.') &&
            (tx + ty) % 3 === 0) {
          ctx.fillStyle = 'rgba(70,95,130,0.55)';
          ctx.fillRect(sx + 5, sy + 5, 2, 2);
          ctx.fillRect(sx + 10, sy + 11, 2, 2);
        }
        // Snow-mound and frozen-bush props are painted after the
        // V60 snow-rock block below (see V93 D7 FIX): the (12,12)
        // mound sits on a snow-8 rock tile V60 repaints.
      }
      // V111 F-A3 POND REBUILD: the V89/V110/V111 passes failed
      // because every detail was 1-4px on a 16px tile, invisible
      // at play scale. This rebuild works at the scale the eye
      // actually sees. One flat base for the whole pond, no
      // banding, no per-tile tone steps, no slabs, no horizontal
      // cracks. The shape comes from big moves: a deep snow
      // intrusion on the top row, 6-8px snow wedges on every other
      // snow-facing edge (in the V47 block below), 7px corner
      // stairs, and two large soft pale washes keyed on GLOBAL
      // map position so they span tile seams. The cracks are 2px
      // global diagonals, one continuous line per pond, so
      // segments join across seams instead of restarting in each
      // tile. The frozen-shore cell (snow 11) is now IN the gate:
      // it was raw PNG art, a straight snow/ice line across the
      // whole top edge of each pond.
      // V128 A-01 FROZEN POOLS: the V111/V127 pond read as a jagged
      // deep-blue slash, not a pool. The old stack painted a
      // deep-blue base, then diagonal crack lines across the whole
      // pond, then snow wedges, bites, intrusions and 7px corner
      // stairs ate the base from every side until only a diagonal
      // remnant showed. The pond is now a solid pale-ice pool: one
      // flat pale-ice base across the whole blob, a soft deeper
      // wash low in each pond for depth, thin white crack accents
      // that stay short and inside the pond, frost speckle, and a
      // thin mid-blue shore rim on snow-facing sides with small
      // snow corner cuts so the pool reads round. No diagonal
      // lines, no deep wedges, no bites. The V111 frost halo below
      // still bleeds the pool into the snow. The old V74 rim,
      // V57/V89 corner stairs, V89 cracked-edge notch and V111
      // edge bites are deleted with this change: they were the
      // carvers. Road pond and harbor water are other maps and
      // untouched.
      if (mapId === 'dreamrest' && ch === '~' && t.sheet === TILE_SHEETS.snow &&
          (t.index === 0 || t.index === 4 || t.index === 5 || t.index === 7 || t.index === 11 || t.index === 12)) {
        /* V167 PONDS (audit part03 #1/#4): deeper glossy blue,
         * unmistakably the darkest blue in town, so pond and
         * packed-snow path never interchange. */
        var iceBase = '#5f97cc';
        var iceDeep = '#3f74b0';
        var iceLite = '#eaf3fc';
        // One flat pale-ice sheet for the whole pond.
        ctx.fillStyle = iceBase;
        ctx.fillRect(sx, sy, TILE, TILE);
        // Soft washes keyed on global position so they span seams:
        // a deeper wash low in each pond for depth, a pale wash
        // high for frost sheen. Thin alphas, never a band.
        var iceWash = function (cxL, cyL, rx, ry, alpha, color) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(sx, sy, TILE, TILE);
          ctx.clip();
          ctx.fillStyle = color;
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.ellipse(sx + (cxL - tx * 16), sy + (cyL - ty * 16), rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        };
        // V136: the 0.30 washes were invisible at play scale and
        // the ponds still read as one flat slab. The deep wash is
        // stronger and bigger now, so each pond has a visible deep
        // heart low in the pool; the pale sheen stays subtle.
        // V139 DREAMREST ICE: the V136 heart was still a faint
        // darker patch and the pool read flat. Depth is a real
        // gradient now: a bigger deep heart plus a darker core
        // low in each pond, so the pool has a visible deep centre.
        var iceCore = '#2f5f96';
        iceWash(284, 140, 28, 14, 0.70, iceDeep);
        iceWash(70, 162, 24, 12, 0.70, iceDeep);
        iceWash(276, 138, 11, 6, 0.50, iceCore);
        iceWash(52, 158, 10, 6, 0.50, iceCore);
        iceWash(264, 120, 24, 19, 0.10, iceLite);
        iceWash(56, 144, 20, 15, 0.10, iceLite);
        // V139 SHEEN: one broad diagonal glossy band per pond,
        // keyed on global position so it spans tile seams, so the
        // ice catches light as a sheet instead of a flat matte
        // slab. Clipped to this tile; alpha low so it never
        // whites out. A second thinner band sits just below it.
        // V139 ROUND 2: the 0.12 band was invisible at play scale.
        // The main band is 0.20 alpha and 9px thick now, the
        // second 0.12, so the gloss actually reads.
        var iceSheen = function (cxL, cyL, len, thick) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(sx, sy, TILE, TILE);
          ctx.clip();
          ctx.translate(sx + (cxL - tx * 16), sy + (cyL - ty * 16));
          ctx.rotate(-0.5);
          ctx.fillStyle = 'rgba(255,255,255,0.20)';
          ctx.fillRect(-len / 2, -thick / 2, len, thick);
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.fillRect(-len / 2, thick / 2 + 3, len, 4);
          ctx.restore();
        };
        iceSheen(272, 126, 52, 9);
        iceSheen(48, 150, 44, 9);
        // V139 DREAMREST ICE: the V136 white dashes read as
        // scratches, not cracks, because the white line was the
        // visible mark and each segment was 6-8px and disconnected.
        // A crack is a dark split with light catching one edge:
        // dark core first (2px), white lit edge 1px above it, a
        // faint dark echo 1px below. Segments are 12-20px and
        // branch into forks, keyed on global position so each line
        // joins across seams. Still never a straight 45-degree
        // diagonal across the whole pond: every line bends and
        // forks inside the pool.
        // V139 ROUND 2: the 1px dark core was still too thin to
        // read as a split at play scale. The core is 2px tall now
        // (two 0.95 rows under the white lit edge), so each crack
        // shows as a dark split, not a white scratch.
        var iceCrackSeg = function (x0, y0, x1, y1) {
          var steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
          var s, gx, gy, lx, ly;
          for (s = 0; s <= steps; s++) {
            gx = Math.round(x0 + (x1 - x0) * s / steps);
            gy = Math.round(y0 + (y1 - y0) * s / steps);
            lx = gx - tx * 16; ly = gy - ty * 16;
            if (lx >= 0 && lx < 16 && ly >= 0 && ly < 16) {
              if (ly > 0) {
                ctx.fillStyle = 'rgba(255,255,255,0.9)';
                ctx.fillRect(sx + lx, sy + ly - 1, lx < 15 ? 2 : 1, 1);
              }
              ctx.fillStyle = 'rgba(63,110,168,0.95)';
              ctx.fillRect(sx + lx, sy + ly, lx < 15 ? 2 : 1, 1);
              if (ly < 15) {
                ctx.fillStyle = 'rgba(63,110,168,0.95)';
                ctx.fillRect(sx + lx, sy + ly + 1, lx < 15 ? 2 : 1, 1);
              }
            }
          }
        };
        // East pond crack systems: a main line across the pool
        // with two forks, and a second line low in the pool with
        // one fork. V139 ROUND 2: a third system in the top arm,
        // so the upper tiles are cracked too, not bare blue.
        iceCrackSeg(258, 124, 272, 120);
        iceCrackSeg(272, 120, 286, 124);
        iceCrackSeg(286, 124, 296, 120);
        iceCrackSeg(272, 120, 277, 130);
        iceCrackSeg(277, 130, 271, 138);
        iceCrackSeg(286, 124, 291, 133);
        iceCrackSeg(260, 142, 274, 146);
        iceCrackSeg(274, 146, 290, 141);
        iceCrackSeg(274, 146, 279, 154);
        iceCrackSeg(264, 104, 278, 108);
        iceCrackSeg(278, 108, 292, 104);
        iceCrackSeg(278, 108, 282, 116);
        // West pond crack systems: same shape, mirrored layout.
        // V139 ROUND 2: a third system in the top row as well.
        iceCrackSeg(26, 148, 42, 144);
        iceCrackSeg(42, 144, 58, 148);
        iceCrackSeg(58, 148, 68, 144);
        iceCrackSeg(42, 144, 47, 154);
        iceCrackSeg(58, 148, 62, 158);
        iceCrackSeg(32, 162, 48, 166);
        iceCrackSeg(48, 166, 62, 162);
        iceCrackSeg(24, 134, 38, 132);
        iceCrackSeg(38, 132, 52, 136);
        iceCrackSeg(38, 132, 42, 140);
        // V136: two bold glints per pond, a 3px white plus each, so
        // the ice catches light at play scale. Fixed global spots
        // inside the ponds (east 272,132 and 290,122; west 56,152
        // and 74,140), painted only when they land in this tile.
        var iceGlint = function (gx, gy) {
          var glx = gx - tx * 16, gly = gy - ty * 16;
          if (glx < 1 || glx > 14 || gly < 1 || gly > 14) return;
          ctx.fillStyle = 'rgba(255,255,255,0.95)';
          ctx.fillRect(sx + glx, sy + gly - 1, 1, 3);
          ctx.fillRect(sx + glx - 1, sy + gly, 3, 1);
        };
        iceGlint(272, 132); iceGlint(290, 122);
        iceGlint(56, 152); iceGlint(74, 140);
        // Frost speckle: 8 tiny white flecks per tile, same as before.
        var iceK;
        for (iceK = 0; iceK < 8; iceK++) {
          var fpx = (tx * 7 + ty * 13 + iceK * 11) % 15;
          var fpy = (tx * 5 + ty * 11 + iceK * 17) % 15;
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          ctx.fillRect(sx + fpx, sy + fpy, iceK % 3 === 0 ? 2 : 1, 1);
        }
        // V130 PONDS: the v129 rim was a uniform 2px frame with a
        // continuous white lip, so the pool still read as an ice
        // rink with a white frame and its outline stepped in
        // 90-degree corners. The shoreline is organic now: the rim
        // depth wobbles 2-4px in 4px segments along each shore
        // side, the white lip is dashed (a gap every fourth
        // segment), convex corners are cut round with a 5px snow
        // stair, and snow creeps into the ice at the shore edge on
        // some tiles, so the pool meets the snow on a rounded,
        // uneven edge instead of a frame. The cracks above are
        // untouched and still never a straight diagonal.
        // Per-tile ice tone: a faint wash keyed by tile so adjacent
        // tiles differ slightly instead of one flat sheet. V139:
        // the 0.25/0.18 alphas were too faint to break the slab at
        // play scale; bumped to 0.30/0.22, still faint enough that
        // no checkerboard shows.
        var iceTone = (tx * 3 + ty * 5) % 3;
        if (iceTone === 0) { ctx.fillStyle = 'rgba(168,200,236,0.30)'; ctx.fillRect(sx, sy, TILE, TILE); }
        else if (iceTone === 1) { ctx.fillStyle = 'rgba(111,159,212,0.22)'; ctx.fillRect(sx, sy, TILE, TILE); }
        var iceShoreU = tileAt(m, tx, ty - 1) !== '~';
        var iceShoreD = tileAt(m, tx, ty + 1) !== '~';
        var iceShoreL = tileAt(m, tx - 1, ty) !== '~';
        var iceShoreR = tileAt(m, tx + 1, ty) !== '~';
        // Rim depth per 4px segment, keyed on the global segment
        // position so the wobble joins across seams.
        // V136: the 2-4px wobble still read as a uniform dark
        // frame at play scale. The rim now wobbles 2-6px, so the
        // shoreline steps visibly instead of framing the pond.
        var iceSegD = function (side, seg) {
          return 2 + ((tx * 3 + ty * 7 + side * 5 + seg * 2) % 5);
        };
        var iceSeg, iceD;
        for (iceSeg = 0; iceSeg < 4; iceSeg++) {
          iceD = iceSegD(0, iceSeg);
          if (iceShoreU) { ctx.fillStyle = iceDeep; ctx.fillRect(sx + iceSeg * 4, sy, 4, iceD); }
          iceD = iceSegD(2, iceSeg);
          if (iceShoreD) { ctx.fillStyle = iceDeep; ctx.fillRect(sx + iceSeg * 4, sy + 16 - iceD, 4, iceD); }
          iceD = iceSegD(1, iceSeg);
          if (iceShoreL) { ctx.fillStyle = iceDeep; ctx.fillRect(sx, sy + iceSeg * 4, iceD, 4); }
          iceD = iceSegD(3, iceSeg);
          if (iceShoreR) { ctx.fillStyle = iceDeep; ctx.fillRect(sx + 16 - iceD, sy + iceSeg * 4, iceD, 4); }
        }
        // Dashed white lip just inside the rim, following its
        // wobble: a 1px line on three of four segments per side.
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        for (iceSeg = 0; iceSeg < 4; iceSeg++) {
          if ((tx + ty + iceSeg) % 4 === 3) continue;
          if (iceShoreU) ctx.fillRect(sx + iceSeg * 4, sy + iceSegD(0, iceSeg), 4, 1);
          if (iceShoreD) ctx.fillRect(sx + iceSeg * 4, sy + 15 - iceSegD(2, iceSeg), 4, 1);
          if (iceShoreL) ctx.fillRect(sx + iceSegD(1, iceSeg), sy + iceSeg * 4, 1, 4);
          if (iceShoreR) ctx.fillRect(sx + 15 - iceSegD(3, iceSeg), sy + iceSeg * 4, 1, 4);
        }
        // Rounded corners: a 5px snow stair cut into each convex
        // corner (two adjacent shore sides), so no corner of the
        // pool is a 90-degree step.
        ctx.fillStyle = iceLite;
        if (iceShoreU && iceShoreL) {
          ctx.fillRect(sx, sy, 5, 1); ctx.fillRect(sx, sy + 1, 4, 1);
          ctx.fillRect(sx, sy + 2, 3, 1); ctx.fillRect(sx, sy + 3, 2, 1);
          ctx.fillRect(sx, sy + 4, 1, 1);
        }
        if (iceShoreU && iceShoreR) {
          ctx.fillRect(sx + 11, sy, 5, 1); ctx.fillRect(sx + 12, sy + 1, 4, 1);
          ctx.fillRect(sx + 13, sy + 2, 3, 1); ctx.fillRect(sx + 14, sy + 3, 2, 1);
          ctx.fillRect(sx + 15, sy + 4, 1, 1);
        }
        if (iceShoreD && iceShoreL) {
          ctx.fillRect(sx, sy + 15, 5, 1); ctx.fillRect(sx, sy + 14, 4, 1);
          ctx.fillRect(sx, sy + 13, 3, 1); ctx.fillRect(sx, sy + 12, 2, 1);
          ctx.fillRect(sx, sy + 11, 1, 1);
        }
        if (iceShoreD && iceShoreR) {
          ctx.fillRect(sx + 11, sy + 15, 5, 1); ctx.fillRect(sx + 12, sy + 14, 4, 1);
          ctx.fillRect(sx + 13, sy + 13, 3, 1); ctx.fillRect(sx + 14, sy + 12, 2, 1);
          ctx.fillRect(sx + 15, sy + 11, 1, 1);
        }
        // Snow creep: on one tile in four, a snow drift intrudes
        // 3-4px into the ice from a shore side, breaking the rim
        // line so the edge reads as snow drifting over ice.
        var iceCreep = (tx * 5 + ty * 3) % 4;
        ctx.fillStyle = iceLite;
        if (iceCreep === 0 && iceShoreU) {
          ctx.beginPath(); ctx.ellipse(sx + 8, sy + 1, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
        } else if (iceCreep === 1 && iceShoreD) {
          ctx.beginPath(); ctx.ellipse(sx + 8, sy + 15, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
        } else if (iceCreep === 2 && iceShoreL) {
          ctx.beginPath(); ctx.ellipse(sx + 1, sy + 8, 4, 6, 0, 0, Math.PI * 2); ctx.fill();
        } else if (iceCreep === 3 && iceShoreR) {
          ctx.beginPath(); ctx.ellipse(sx + 15, sy + 8, 4, 6, 0, 0, Math.PI * 2); ctx.fill();
        }
      }
      // V69 F-04 ROUND 2: a moored fishing boat on the harbor water,
      // row 12 tiles (9,12) and (10,12), dead center of the plaza
      // view and one tile south of the boardwalk stand, so the harbor
      // reads as a harbor from the plaza instead of a thin blue trim.
      // Tiles only: no map, NPC, quest or walkability change, the
      // water stays solid. Each half is painted by its own tile call
      // (the tile pass draws left to right, so a whole-boat paint
      // from the left tile would be overpainted by the right tile).
      // Hull brown with a cream trim, mast on the center seam, white
      // main sail with a deep-blue band at its foot.
      // V69 F-04 ROUND 2 ATTEMPT 2: the round-1 boat read as a dark
      // smudge, its white sail lost against the foam speckles, and
      // the plaza deep share stayed flat. Two changes. (a) The main
      // sail now rises through the quay row above (tile (9,11)), so
      // the sail stands ~26px tall and reads unmistakably as a boat
      // from the plaza; masts rising into the tile above already
      // have precedent in the V60 landmarks. (b) The foam crest on
      // row-12 water repaints from near-white (220,235,250) to deep
      // pale blue #7fb0dd, so the visible water band counts deep
      // instead of pale while keeping a light wave-top.
      // V130 HARBOR EDGE: the crest was one straight 3px band, so
      // the water's top edge still ran ruler-straight. The crest
      // now wobbles 2-4px in 4px segments with a deeper blue on
      // some segments, and on some tiles a water scallop laps 3px
      // up into the quay dirt, so the waterline undulates along
      // the whole quay. Painting above the tile is safe: row 11
      // is drawn before row 12, like the boat sail above. The
      // scallop skips the sand-spill columns, where the spill
      // already breaks the edge.
      if (mapId === 'saltquay' && ch === '~' && ty === 12) {
        var hwSeg, hwD;
        for (hwSeg = 0; hwSeg < 4; hwSeg++) {
          hwD = 2 + ((tx * 3 + hwSeg * 2) % 3);
          ctx.fillStyle = ((tx + hwSeg) % 3 === 0) ? '#5f9cd8' : '#7fb0dd';
          ctx.fillRect(sx + hwSeg * 4, sy, 4, hwD);
        }
        if (tileAt(m, tx, ty - 1) === '.' && (tx !== 6 && tx !== 7 && tx !== 12 && tx !== 16 && tx !== 18) &&
            (tx * 3 + ty) % 3 === 0) {
          var hwUp = 2 + ((tx * 5 + ty) % 3);
          var hwUx = 2 + ((tx * 7) % 3) * 4;
          ctx.fillStyle = '#356aaf';
          ctx.fillRect(sx + hwUx, sy - hwUp, 4, hwUp);
          ctx.fillStyle = '#a8c8ec';
          ctx.fillRect(sx + hwUx, sy - hwUp, 4, 1);
        }
      }
      // V94 D18: the V69 boat read as a tiny white triangle because
      // the sail was one flat cream block and the hull a dark smudge
      // lost against the water. The boat is redrawn with a visible
      // two-tone hull (cream gunwale, brown body, tan stripe, tapered
      // keel), a 2px mast with a red flag, and sails in two tones:
      // the main sail is cream with a deep-blue band and a dark
      // leading edge, the jib the same smaller, so the boat reads as
      // a boat from the plaza at a glance. Same tiles, same water,
      // still solid; the sail still rises through the quay row above.
      if (mapId === 'saltquay' && ch === '~' && ty === 12 && (tx === 9 || tx === 10)) {
        var boatL = (tx === 9);
        // V127 B-03: the V94 sail was flat near-white #f5f0dc, so it
        // read as a cursor or paper plane, and the hull was a 6px
        // brown sliver. The sail is now warm canvas #e6dcc0 with a
        // pale blue-gray shadow on the mast side and fold lines, so
        // it reads as cloth, not a white triangle. The hull gains a
        // second stripe and a red-brown trim, and the keel tip plus
        // a soft reflection (next block) carry it onto row 13.
        // Hull: cream gunwale, brown body, tan stripe, red-brown
        // trim, tapered keel.
        /* V155 BOAT: hull raised and deepened, sail widened to
         * the full tile, pennant enlarged, so hull, cream sail
         * and red pennant read from the plaza. Same painted
         * tiles as before ((9,11) upper sail, (9,12)-(10,12)
         * hull and lower sails, row 13 reflection); no walkable
         * tile, NPC or dock interaction is newly covered. */
        ctx.fillStyle = '#e8d5a8';
        ctx.fillRect(sx + (boatL ? 0 : 0), sy + 8, boatL ? 16 : 15, 1);
        ctx.fillStyle = '#5d3a1a';
        ctx.fillRect(sx + (boatL ? 0 : 0), sy + 9, boatL ? 16 : 15, 6);
        ctx.fillRect(sx + (boatL ? 3 : 1), sy + 15, boatL ? 13 : 12, 1);
        ctx.fillStyle = '#a8763e';
        ctx.fillRect(sx + (boatL ? 0 : 0), sy + 11, boatL ? 16 : 15, 1);
        ctx.fillStyle = '#8a4a2a';
        ctx.fillRect(sx + (boatL ? 0 : 0), sy + 13, boatL ? 16 : 15, 1);
        ctx.fillStyle = '#3a2410';
        ctx.fillRect(sx + (boatL ? 5 : 2), sy + 15, boatL ? 9 : 10, 1);
        /* V152 BOAT: bow and stern taper plus a foam wake at
         * the waterline, so the hull sits in the harbor
         * instead of reading as a brown bar (v151 freeroam:
         * boat small, sail hides behind the quay). The wake
         * is pale foam flecks along both hull ends. */
        ctx.fillStyle = '#5d3a1a';
        if (boatL) { ctx.fillRect(sx + 1, sy + 13, 2, 2); } else { ctx.fillRect(sx + 12, sy + 13, 2, 2); }
        ctx.fillStyle = 'rgba(230,242,252,0.9)';
        ctx.fillRect(sx + (boatL ? 0 : 11), sy + 15, 4, 1);
        ctx.fillRect(sx + (boatL ? 3 : 8), sy + 10, 3, 1);
        // Mast on the center seam: 1px from each tile, 2px total.
        ctx.fillStyle = '#4a3018';
        ctx.fillRect(sx + (boatL ? 15 : 0), sy, 1, 11);
        // Sails: main sail left of the mast, small jib right of it.
        if (boatL) {
          // Main sail, lower half: stepped triangle down to the hull,
          // warm canvas with a deep-blue band at the foot, a dark
          // leading edge so it separates from the foam, a shadow
          // on the mast side and fold lines so it reads as cloth.
          // V130 SAIL: the v127 warm canvas #e6dcc0 still read as
          // a stark white triangle at day. The canvas deepens to
          // #d9c69a with a darker mid-tone patch, the mast-side
          // shadow widens to two tones, and two horizontal cloth
          // seams cross the sail, so it reads as sewn canvas, not
          // a white triangle.
          // V142: the two mast-side shadow tones were pale
          // blue-gray #b9c6d8/#9fb0c8 and drove a blue-white read
          // against the warm canvas. They warm to tan #cbb694 and
          // #b3a17c, so the whole sail reads as warm canvas now.
          ctx.fillStyle = '#2a2f38';
          ctx.fillRect(sx + 11, sy + 2, 1, 1);
          ctx.fillRect(sx + 9, sy + 3, 1, 2);
          ctx.fillRect(sx + 7, sy + 5, 1, 2);
          ctx.fillRect(sx + 5, sy + 7, 1, 4);
          ctx.fillStyle = '#f7ecc8';
          ctx.fillRect(sx + 11, sy + 1, 3, 2);
          ctx.fillRect(sx + 9, sy + 3, 5, 2);
          ctx.fillRect(sx + 6, sy + 5, 8, 2);
          ctx.fillRect(sx + 3, sy + 7, 11, 2);
          ctx.fillStyle = '#bf9a5f';
          ctx.fillRect(sx + 6, sy + 7, 4, 2);
          ctx.fillStyle = '#bd9a5e';
          ctx.fillRect(sx + 13, sy + 3, 1, 2);
          ctx.fillRect(sx + 12, sy + 5, 1, 2);
          ctx.fillRect(sx + 11, sy + 7, 1, 2);
          ctx.fillStyle = '#a37f47';
          ctx.fillRect(sx + 12, sy + 3, 1, 2);
          ctx.fillRect(sx + 11, sy + 5, 1, 2);
          ctx.fillRect(sx + 10, sy + 7, 1, 2);
          ctx.fillStyle = '#8f7440';
          ctx.fillRect(sx + 11, sy + 4, 1, 2);
          ctx.fillRect(sx + 9, sy + 6, 1, 2);
          ctx.fillRect(sx + 7, sy + 8, 1, 1);
          ctx.fillStyle = '#96763f';
          ctx.fillRect(sx + 8, sy + 5, 6, 1);
          ctx.fillRect(sx + 6, sy + 8, 7, 1);
          /* V151 SAIL: canvas deepened again to golden tan
           * (#cfa96a body, #bd9a5e/#a37f47 shade, #96763f seams)
           * so the sail reads warm tan at play scale, not
           * blue-white against the harbor water. V142: foot band warmed from deep blue #2f6fb8 to rust
           * #a85a28, so the sail reads as warm canvas, not blue
           * and white. The band keeps its contrast against the
           * #d9c69a canvas. */
          ctx.fillStyle = '#a85a28';
          ctx.fillRect(sx + 3, sy + 9, 11, 2);
          /* V152 SAIL EDGE: dark outline down the mast side
           * and along the foot, so the golden sail separates
           * from the pale quay stone behind it. */
          ctx.fillStyle = '#2a2f38';
          ctx.fillRect(sx + 14, sy + 1, 1, 10);
          ctx.fillRect(sx + 3, sy + 11, 11, 1);
          ctx.fillRect(sx + 2, sy + 7, 1, 4);
          ctx.fillRect(sx + 5, sy + 5, 1, 2);
        } else {
          // V130 SAIL: jib in the same deeper canvas with a seam
          // and a mid-tone patch, so it matches the main sail.
          ctx.fillStyle = '#f7ecc8';
          ctx.fillRect(sx + 2, sy + 3, 2, 2);
          ctx.fillRect(sx + 2, sy + 5, 4, 2);
          ctx.fillRect(sx + 2, sy + 7, 6, 2);
          ctx.fillRect(sx + 2, sy + 9, 6, 1);
          ctx.fillStyle = '#bf9a5f';
          ctx.fillRect(sx + 2, sy + 9, 3, 1);
          ctx.fillStyle = '#bd9a5e';
          ctx.fillRect(sx + 6, sy + 7, 2, 2);
          ctx.fillRect(sx + 7, sy + 9, 1, 1);
          ctx.fillStyle = '#8f7440';
          ctx.fillRect(sx + 4, sy + 6, 1, 2);
          ctx.fillRect(sx + 5, sy + 8, 1, 1);
          ctx.fillStyle = '#96763f';
          ctx.fillRect(sx + 2, sy + 7, 4, 1);
          /* V142: jib foot band warmed, same as the main sail. */
          ctx.fillStyle = '#a85a28';
          ctx.fillRect(sx + 2, sy + 10, 6, 1);
          /* V153 JIB EDGE: dark leading edge on the jib. */
          ctx.fillStyle = '#2a2f38';
          ctx.fillRect(sx + 4, sy + 5, 1, 1);
          ctx.fillRect(sx + 6, sy + 7, 1, 2);
          ctx.fillRect(sx + 8, sy + 9, 1, 2);
        }
      }
      // Main sail, upper half: the tall triangle rising through the
      // quay row (9,11), apex at the top, widening down to meet the
      // lower half on row 12. Mast continues on the center seam,
      // 1px from each tile, with a small red flag at its top.
      if (mapId === 'saltquay' && ch === '.' && ty === 11 && tx === 9) {
        // V127 B-03: upper main sail in the same warm canvas with
        // mast-side shadow and fold lines as the lower half.
        // V130 SAIL: deeper canvas, two-tone shadow, mid-tone
        // patch and cloth seams, matching the lower half.
        /* V153 BOAT: pennant bigger and raised to the mast
         * top, sail body cream #f2e2b6 (was golden tan
         * #cfa96a, camouflaged against the quay sand from
         * the north), dark outline on both sail edges, so
         * mast, sail and flag read from the plaza. Same
         * tiles, boat unmoved, water still solid. */
        /* V156 BOAT: pennant widened 7 to 10px inside the same
         * (9,11) tile, cream stripe and dark edges, so the flag
         * reads at play scale (v155 play: pennant tiny). Same
         * tile, mast and sail untouched. */
        ctx.fillStyle = '#5a1010';
        ctx.fillRect(sx + 5, sy, 10, 4);
        ctx.fillStyle = '#d83838';
        ctx.fillRect(sx + 6, sy + 1, 9, 2);
        ctx.fillStyle = '#f7ecc8';
        ctx.fillRect(sx + 6, sy + 1, 9, 1);
        ctx.fillStyle = '#4a3018';
        ctx.fillRect(sx + 15, sy + 4, 1, 12);
        ctx.fillStyle = '#2a2f38';
        ctx.fillRect(sx + 12, sy + 4, 1, 2);
        ctx.fillRect(sx + 10, sy + 6, 1, 2);
        ctx.fillRect(sx + 7, sy + 8, 1, 2);
        ctx.fillRect(sx + 4, sy + 10, 1, 2);
        ctx.fillRect(sx + 2, sy + 12, 1, 2);
        ctx.fillRect(sx, sy + 14, 1, 2);
        ctx.fillStyle = '#f7ecc8';
        ctx.fillRect(sx + 13, sy + 4, 3, 2);
        ctx.fillRect(sx + 11, sy + 6, 5, 2);
        ctx.fillRect(sx + 8, sy + 8, 8, 2);
        ctx.fillRect(sx + 5, sy + 10, 11, 2);
        ctx.fillRect(sx + 3, sy + 12, 13, 2);
        ctx.fillRect(sx + 1, sy + 14, 15, 2);
        ctx.fillStyle = '#bf9a5f';
        ctx.fillRect(sx + 8, sy + 10, 4, 2);
        ctx.fillStyle = '#bd9a5e';
        ctx.fillRect(sx + 14, sy + 6, 1, 2);
        ctx.fillRect(sx + 13, sy + 8, 1, 2);
        ctx.fillRect(sx + 12, sy + 10, 1, 2);
        ctx.fillRect(sx + 11, sy + 12, 1, 2);
        ctx.fillStyle = '#a37f47';
        ctx.fillRect(sx + 13, sy + 6, 1, 2);
        ctx.fillRect(sx + 12, sy + 8, 1, 2);
        ctx.fillRect(sx + 11, sy + 10, 1, 2);
        ctx.fillRect(sx + 10, sy + 12, 1, 2);
        ctx.fillStyle = '#8f7440';
        ctx.fillRect(sx + 12, sy + 7, 1, 2);
        ctx.fillRect(sx + 10, sy + 9, 1, 2);
        ctx.fillRect(sx + 9, sy + 11, 1, 2);
        ctx.fillRect(sx + 8, sy + 13, 1, 2);
        ctx.fillStyle = '#96763f';
        ctx.fillRect(sx + 10, sy + 8, 6, 1);
        ctx.fillRect(sx + 7, sy + 12, 9, 1);
        /* V153 SAIL EDGE: dark outline down the mast side
         * of the upper sail, matching the lower half, so
         * the cream sail separates from the quay sand. */
        ctx.fillStyle = '#2a2f38';
        ctx.fillRect(sx + 15, sy + 4, 1, 12);
      }
      if (mapId === 'saltquay' && ch === '.' && ty === 11 && tx === 10) {
        ctx.fillStyle = '#4a3018';
        ctx.fillRect(sx, sy + 4, 1, 12);
      }
      // V127 B-03: the hull was a sliver on row 12 only. The keel
      // tip and a soft reflection carry it onto the row-13 water
      // below, so the boat has real presence instead of floating
      // as a white triangle over a brown line.
      if (mapId === 'saltquay' && ch === '~' && ty === 13 && (tx === 9 || tx === 10)) {
        var boatL13 = (tx === 9);
        ctx.fillStyle = '#3a2410';
        ctx.fillRect(sx + (boatL13 ? 4 : 2), sy, boatL13 ? 11 : 12, 2);
        ctx.fillStyle = '#5d3a1a';
        ctx.fillRect(sx + (boatL13 ? 6 : 3), sy + 2, boatL13 ? 7 : 8, 1);
        ctx.fillStyle = 'rgba(93,58,26,0.35)';
        ctx.fillRect(sx + (boatL13 ? 5 : 4), sy + 4, 2, 5);
        ctx.fillRect(sx + (boatL13 ? 11 : 8), sy + 5, 2, 4);
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(sx + (boatL13 ? 8 : 6), sy + 4, 3, 1);
      }
      // V94 D18: the boardwalk and dock edge read as one flat brown
      // strip. Plank seams every 4px, plank-end nails, and a mooring
      // post on alternating tiles break the strip into boards. Only
      // the water-side dock tiles (water directly below); land-side
      // D tiles keep their own art.
      if (mapId === 'saltquay' && (ch === 'w' || ch === 'D') && tileAt(m, tx, ty + 1) === '~') {
        // V130 QUAY: plank seams sat at fixed heights on every tile
        // and the planks one tone, so the boardwalk read as a flat
        // brown strip. Seams stagger per tile and each plank band
        // takes its own tone now.
        var plOff = (tx + ty) % 3;
        var plTone = (tx * 3 + ty) % 3;
        ctx.fillStyle = plTone === 0 ? 'rgba(168,118,62,0.5)' : plTone === 1 ? 'rgba(93,58,26,0.45)' : 'rgba(192,154,104,0.4)';
        ctx.fillRect(sx, sy + plOff, TILE, 5);
        ctx.fillStyle = '#5d3a1a';
        ctx.fillRect(sx, sy + 4 + plOff, TILE, 1);
        ctx.fillRect(sx, sy + 8 + plOff, TILE, 1);
        ctx.fillRect(sx, sy + 12 + plOff, TILE, 1);
        ctx.fillStyle = '#2a1a0c';
        ctx.fillRect(sx + 1, sy + 5 + plOff, 1, 1);
        ctx.fillRect(sx + 14, sy + 9 + plOff, 1, 1);
        ctx.fillRect(sx + 7, sy + 13 + plOff, 1, 1);
        if ((tx + ty) % 2 === 0) {
          ctx.fillStyle = '#3a2410';
          ctx.fillRect(sx + 2, sy + 1, 2, 3);
          ctx.fillStyle = '#5d3a1a';
          ctx.fillRect(sx + 2, sy + 1, 2, 1);
        } else {
          ctx.fillStyle = '#3a2410';
          ctx.fillRect(sx + 12, sy + 1, 2, 3);
          ctx.fillStyle = '#5d3a1a';
          ctx.fillRect(sx + 12, sy + 1, 2, 1);
        }
      }
      // V102 HARBOR COVE: the cove and east beach from the map change
      // above need shore detail, or two sand tiles read as dirt
      // splats on the waterline. Sand touching water gets a wet dark
      // strip on its water-facing edge, foam ticks on the strip and
      // two pebbles, so it reads as a beach. Two rock islets break
      // the straight row-13 water, one off the east beach and one
      // at the west end, each a gray rock with a foam ring, painted
      // on named water tiles so the piers, boat and water blocking
      // are untouched. Water beside a pier gets short foam dashes
      // on its pier-facing side, so the pier edging varies instead
      // of one foam line. Paint only, no map or collision change.
      // V108 COVE SCALLOPS: the wet strip ran straight across the
      // whole tile, so the cove still read as a flat beige rectangle
      // with a ruler edge. Water now bites into the sand in two
      // scallops per water-facing side, offset per tile so the
      // waterline undulates instead of running straight, with a
      // foam dash above each bite. The cove tiles (6-7,12) bite on
      // the bottom and (7,12) on the right; the east beach (18,12)
      // bites on the bottom and the left.
      if (mapId === 'saltquay' && ch === 'a') {
        // V129 MINOR 5: the cove and east beach still read as flat
        // beige rectangles: one base tone, two 2x1 pebbles, one
        // shell in three tiles, and a ruler-straight water edge.
        // The beach now gets four sand tints in irregular blobs,
        // dense speckles, pebble clusters and a shell on every
        // tile, so it reads as a beach at play scale. Paint only,
        // no map or collision change.
        var sdH = (tx * 7 + ty * 11) % 5;
        var sdH2 = (tx * 11 + ty * 7) % 4;
        // Tone blobs: mid tan, pale cream and darker tan patches,
        // positions vary per tile so no two tiles match.
        ctx.fillStyle = '#dcc78a';
        ctx.fillRect(sx + 1 + sdH, sy + 2 + sdH2, 5, 3);
        ctx.fillRect(sx + 9 - sdH2, sy + 5, 4, 3);
        ctx.fillStyle = '#efe0b4';
        ctx.fillRect(sx + 10 - sdH, sy + 1 + sdH2, 4, 2);
        ctx.fillRect(sx + 2 + sdH2, sy + 8, 5, 2);
        ctx.fillStyle = '#cbb27e';
        ctx.fillRect(sx + 5 + sdH2, sy + 3 + sdH, 3, 2);
        ctx.fillRect(sx + 12 - sdH, sy + 8 + sdH2, 3, 2);
        // Dense speckles: dark tan, cream and gray 1px dots.
        ctx.fillStyle = '#b89a5e';
        ctx.fillRect(sx + 2 + sdH, sy + 4, 1, 1);
        ctx.fillRect(sx + 6 + sdH2, sy + 2, 1, 1);
        ctx.fillRect(sx + 11, sy + 4 + sdH, 1, 1);
        ctx.fillRect(sx + 4, sy + 10 - sdH2, 1, 1);
        ctx.fillRect(sx + 13 - sdH, sy + 6, 1, 1);
        ctx.fillStyle = '#f5eeda';
        ctx.fillRect(sx + 3, sy + 6 + sdH2, 1, 1);
        ctx.fillRect(sx + 9 + sdH, sy + 3, 1, 1);
        ctx.fillRect(sx + 14 - sdH2, sy + 9, 1, 1);
        ctx.fillRect(sx + 7, sy + 11 - sdH, 1, 1);
        ctx.fillStyle = '#8a8d94';
        ctx.fillRect(sx + 5 + sdH, sy + 7, 1, 1);
        ctx.fillRect(sx + 12, sy + 2 + sdH2, 1, 1);
        ctx.fillRect(sx + 1 + sdH2, sy + 9, 1, 1);
        // Damp band: two halves at different depths, so the wet
        // edge steps mid-tile instead of running straight, with
        // a darker damp line and a foam tick under each half.
        if (tileAt(m, tx, ty + 1) === '~') {
          var wbL = 3 + ((tx * 3 + ty * 5) % 3);
          var wbR = 3 + ((tx * 5 + ty * 3) % 3);
          ctx.fillStyle = '#c9b183';
          ctx.fillRect(sx, sy + 15 - wbL, 8, wbL + 1);
          ctx.fillRect(sx + 8, sy + 15 - wbR, 8, wbR + 1);
          ctx.fillStyle = '#b89a5e';
          ctx.fillRect(sx, sy + 15 - wbL, 8, 1);
          ctx.fillRect(sx + 8, sy + 15 - wbR, 8, 1);
          ctx.fillStyle = '#a8c8ec';
          ctx.fillRect(sx + 2, sy + 15 - wbL, 3, 1);
          ctx.fillRect(sx + 9, sy + 15 - wbR, 4, 1);
        }
        var scOff = ((tx * 3 + ty * 5) % 3) * 2;
        ctx.fillStyle = '#356aaf';
        if (tileAt(m, tx, ty + 1) === '~') {
          // V130 SAND: the bites were rectangles, so the waterline
          // still stepped in 90-degree notches. Each bite tapers
          // now, wide at the bottom and narrow at the top, like a
          // rounded scoop out of the sand.
          ctx.fillRect(sx + 1 + scOff, sy + 13, 4, 3);
          ctx.fillRect(sx + 2 + scOff, sy + 12, 2, 1);
          ctx.fillRect(sx + 9 - scOff, sy + 14, 4, 2);
          ctx.fillRect(sx + 10 - scOff, sy + 13, 2, 1);
        }
        if (tileAt(m, tx + 1, ty) === '~') {
          ctx.fillRect(sx + 13, sy + 2 + scOff, 3, 4);
          ctx.fillRect(sx + 14, sy + 9 - scOff, 2, 3);
        }
        if (tileAt(m, tx - 1, ty) === '~') {
          ctx.fillRect(sx, sy + 3 + scOff, 3, 4);
          ctx.fillRect(sx, sy + 10 - scOff, 2, 3);
        }
        ctx.fillStyle = '#a8c8ec';
        if (tileAt(m, tx, ty + 1) === '~') {
          ctx.fillRect(sx + 2 + scOff, sy + 11, 2, 1);
          ctx.fillRect(sx + 10 - scOff, sy + 12, 2, 1);
        }
        if (tileAt(m, tx + 1, ty) === '~') {
          ctx.fillRect(sx + 12, sy + 2 + scOff, 1, 4);
          ctx.fillRect(sx + 13, sy + 9 - scOff, 1, 3);
        }
        if (tileAt(m, tx - 1, ty) === '~') {
          ctx.fillRect(sx + 3, sy + 3 + scOff, 1, 4);
          ctx.fillRect(sx + 2, sy + 10 - scOff, 1, 3);
        }
        // V130 SAND: round the bottom corners where the sand meets
        // open water, so the beach is a blob, not a rectangle. A
        // corner rounds only where the diagonal below it is water.
        if (tileAt(m, tx, ty + 1) === '~') {
          if (tileAt(m, tx - 1, ty + 1) === '~') {
            ctx.fillStyle = '#356aaf';
            ctx.fillRect(sx, sy + 15, 3, 1);
            ctx.fillRect(sx, sy + 14, 2, 1);
            ctx.fillRect(sx, sy + 13, 1, 1);
            ctx.fillStyle = '#a8c8ec';
            ctx.fillRect(sx + 1, sy + 13, 1, 1);
            ctx.fillRect(sx + 2, sy + 14, 1, 1);
            ctx.fillRect(sx + 3, sy + 15, 1, 1);
          }
          if (tileAt(m, tx + 1, ty + 1) === '~') {
            ctx.fillStyle = '#356aaf';
            ctx.fillRect(sx + 13, sy + 15, 3, 1);
            ctx.fillRect(sx + 14, sy + 14, 2, 1);
            ctx.fillRect(sx + 15, sy + 13, 1, 1);
            ctx.fillStyle = '#a8c8ec';
            ctx.fillRect(sx + 14, sy + 13, 1, 1);
            ctx.fillRect(sx + 13, sy + 14, 1, 1);
            ctx.fillRect(sx + 12, sy + 15, 1, 1);
          }
        }
        // Pebble clusters: a gray stone with a pale highlight
        // and a tan pebble beside it, two clusters per tile,
        // positions vary per tile.
        ctx.fillStyle = '#8a8d94';
        ctx.fillRect(sx + 3 + sdH, sy + 5 + sdH2, 2, 2);
        ctx.fillRect(sx + 10 + sdH2, sy + 8 + sdH, 2, 2);
        ctx.fillStyle = '#c9ced4';
        ctx.fillRect(sx + 3 + sdH, sy + 5 + sdH2, 1, 1);
        ctx.fillRect(sx + 10 + sdH2, sy + 8 + sdH, 1, 1);
        ctx.fillStyle = '#b89a5e';
        ctx.fillRect(sx + 5 + sdH, sy + 6 + sdH2, 2, 1);
        ctx.fillRect(sx + 12 + sdH2, sy + 9 + sdH, 2, 1);
        ctx.fillStyle = '#6a6e75';
        ctx.fillRect(sx + 4 + sdH, sy + 6 + sdH2, 1, 1);
        ctx.fillRect(sx + 11 + sdH2, sy + 9 + sdH, 1, 1);
        // V127 NIT 6: the sand's top edge against the row-11 dirt
        // ran straight, so each inlet still read as a beige
        // rectangle from above. A stepped sand lip bites up into
        // the dirt edge at a per-tile depth, and a shell sits on
        // one tile in three, so the beach reads as a beach from
        // every side, not a cut tile.
        if (tileAt(m, tx, ty - 1) === '.') {
          // V130 SAND: the lip ran in two straight halves, so the
          // sand's top edge still read as a ruler line. Four 4px
          // segments at varying depths wobble the edge.
          var sandSeg, sandD;
          for (sandSeg = 0; sandSeg < 4; sandSeg++) {
            sandD = 2 + ((tx * 3 + ty * 5 + sandSeg * 2) % 3);
            ctx.fillStyle = '#e2d2a0';
            ctx.fillRect(sx + sandSeg * 4, sy, 4, sandD);
            ctx.fillStyle = '#c9b183';
            ctx.fillRect(sx + sandSeg * 4, sy + sandD, 4, 1);
          }
        }
        // Shell on every tile: a small white arc with a pink
        // centre, position varies per tile; a second pink shell
        // sits on one tile in three.
        var shX = 5 + ((tx * 3 + ty) % 3) * 3;
        var shY = 4 + ((tx + ty * 2) % 3) * 2;
        ctx.fillStyle = '#f5f0dc';
        ctx.fillRect(sx + shX, sy + shY, 3, 1);
        ctx.fillRect(sx + shX + 1, sy + shY + 1, 1, 1);
        ctx.fillStyle = '#e8a8b8';
        ctx.fillRect(sx + shX + 1, sy + shY, 1, 1);
        if ((tx * 3 + ty) % 3 === 0) {
          ctx.fillStyle = '#f0c8d0';
          ctx.fillRect(sx + 6 + ((tx + ty) % 3) * 2, sy + 7, 2, 2);
          ctx.fillStyle = '#d8c8a0';
          ctx.fillRect(sx + 7 + ((tx + ty) % 3) * 2, sy + 8, 1, 1);
        }
      }
      if (mapId === 'saltquay' && ch === '~' && ((tx === 18 && ty === 13) || (tx === 1 && ty === 13))) {
        ctx.fillStyle = '#8f959c';
        ctx.fillRect(sx + 4, sy + 8, 8, 2);
        ctx.fillRect(sx + 3, sy + 10, 10, 2);
        ctx.fillRect(sx + 4, sy + 12, 8, 2);
        ctx.fillStyle = '#c9ced4';
        ctx.fillRect(sx + 5, sy + 8, 3, 1);
        ctx.fillStyle = '#5f636a';
        ctx.fillRect(sx + 5, sy + 13, 6, 1);
        ctx.fillStyle = '#a8c8ec';
        ctx.fillRect(sx + 2, sy + 6, 4, 1);
        ctx.fillRect(sx + 10, sy + 6, 4, 1);
        ctx.fillRect(sx + 1, sy + 12, 2, 1);
        ctx.fillRect(sx + 13, sy + 12, 2, 1);
      }
      if (mapId === 'saltquay' && ch === '~' && ty === 12) {
        if (tileAt(m, tx - 1, ty) === 'w') {
          ctx.fillStyle = '#a8c8ec';
          ctx.fillRect(sx, sy + 3, 1, 4);
          ctx.fillRect(sx, sy + 10, 1, 3);
        }
        if (tileAt(m, tx + 1, ty) === 'w') {
          ctx.fillStyle = '#a8c8ec';
          ctx.fillRect(sx + 15, sy + 5, 1, 4);
          ctx.fillRect(sx + 15, sy + 12, 1, 2);
        }
        // V127 NIT 8: the harbor water top edge ran ruler-straight
        // where it meets the row-11 dirt quay, broken only by the
        // cove. Every row-12 water tile under dirt now bites sand
        // or foam into its top edge at a per-tile offset, so the
        // waterline undulates along the whole quay, and the two new
        // sand inlets (12,12) and (16,12) break it further.
        if (tileAt(m, tx, ty - 1) === '.') {
          var hwSc = (tx * 3 + ty * 5) % 3;
          var hwSx = 1 + ((tx * 5 + ty) % 3) * 3;
          if (tx % 2 === 0) {
            ctx.fillStyle = '#d9c48f';
            ctx.fillRect(sx + hwSx, sy, 5, 3 + hwSc);
            ctx.fillRect(sx + hwSx + 2, sy + 3 + hwSc, 3, 1);
            var hwSx2 = (hwSx + 9) % 12;
            ctx.fillRect(sx + hwSx2, sy, 3, 2 + (hwSc % 2));
          } else {
            ctx.fillStyle = '#a8c8ec';
            ctx.fillRect(sx + hwSx, sy, 5, 1);
            ctx.fillRect(sx + hwSx + 1, sy + 1, 4, 1);
            ctx.fillRect(sx + hwSx + 8, sy, 3, 1);
          }
        }
      }
      // V111 F-A4 ROAD POND REBUILD: the V102/V110/V111 passes
      // failed because the sand was a 1-2px line, the bites 3-4px
      // and the seam a straight rectangle outline, all invisible
      // at play scale. This rebuild works at the scale the eye
      // actually sees. The sand ring is 3-5px deep with a stepped
      // inner edge and a damp darker band between sand and water,
      // on every grass-facing side. Grass bites are 6-8px deep
      // with a stepped two-depth bottom. Reed tufts rise from the
      // water at the shoreline on all four banks, and the straight
      // seam outline is gone. Ripples are two 2px arcs per tile.
      // Road only: Saltquay harbor water keeps its own art.
      if (mapId === 'road' && ch === '~') {
        var pU = isGrassChar(tileAt(m, tx, ty - 1));
        var pD = isGrassChar(tileAt(m, tx, ty + 1));
        var pL = isGrassChar(tileAt(m, tx - 1, ty));
        var pR = isGrassChar(tileAt(m, tx + 1, ty));
        var pN = 0;
        if (tileAt(m, tx, ty - 1) === '~') pN++;
        if (tileAt(m, tx, ty + 1) === '~') pN++;
        if (tileAt(m, tx - 1, ty) === '~') pN++;
        if (tileAt(m, tx + 1, ty) === '~') pN++;
        // V136: the pN buckets painted a hard 1-wide deep bar down
        // the pond middle (the two pN=4 tiles at x16) flanked by a
        // mid bar, so the pond read as nested rectangles. One pale
        // base for every tile now, then a smooth elliptical deep
        // wash centred on the pond heart (global px 264,128), so
        // depth fades with no tile-aligned edge. The pN count is
        // kept for the sand/foam geometry below; it no longer sets
        // the water tone.
        ctx.fillStyle = '#8fc3e8';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.save();
        ctx.beginPath();
        ctx.rect(sx, sy, TILE, TILE);
        ctx.clip();
        ctx.fillStyle = '#2f6fb8';
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.ellipse(sx + (264 - tx * 16), sy + (128 - ty * 16), 18, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        // Two ripple arcs per tile, 2px tall and 8px wide, pale
        // blue, interior only: clear of the sand and damp band on
        // every side, so they never touch the shoreline.
        var pRipY1 = pU ? 8 + ((tx + ty) % 2) : 3 + ((tx * 3 + ty) % 3);
        var pRipY2 = pD ? 6 : pRipY1 + 5;
        var pRipX1 = 3 + ((tx * 5 + ty * 2) % 4);
        var pRipX2 = 2 + ((tx * 2 + ty * 3) % 5);
        ctx.fillStyle = '#eaf3fc';
        ctx.fillRect(sx + pRipX1, sy + pRipY1, 2, 1);
        ctx.fillRect(sx + pRipX1 + 2, sy + pRipY1 + 1, 4, 1);
        ctx.fillRect(sx + pRipX1 + 6, sy + pRipY1, 2, 1);
        ctx.fillRect(sx + pRipX2, sy + pRipY2, 2, 1);
        ctx.fillRect(sx + pRipX2 + 2, sy + pRipY2 + 1, 4, 1);
        ctx.fillRect(sx + pRipX2 + 6, sy + pRipY2, 2, 1);
        // Sheen: a diagonal highlight running down-right across the
        // pond, positioned by (tx - ty) so the diagonal continues
        // across tiles instead of restarting in each one.
        if ((((tx - ty) % 6) + 6) % 6 === 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          ctx.fillRect(sx + 2, sy + 2, 3, 1);
          ctx.fillRect(sx + 6, sy + 6, 3, 1);
          ctx.fillRect(sx + 10, sy + 10, 3, 1);
        }
        // Sand ring, 3-5px deep with a stepped inner edge: each
        // side is two halves a pixel apart in depth, so the inner
        // edge steps mid-tile instead of running straight. A damp
        // darker band sits between sand and water on every side.
        // Depths vary per tile, so adjacent tiles never match.
        var pSand = '#d9c48f';
        var pDamp = '#b89a5e';
        var pSandN = 3 + ((tx * 5 + ty * 3) % 3);
        var pSandS = 3 + ((tx * 3 + ty * 5) % 3);
        var pSandW = 3 + ((tx * 7 + ty * 2) % 3);
        var pSandE = 3 + ((tx * 2 + ty * 7) % 3);
        if (pU) {
          var pStepN = ((tx + ty) % 2 === 0) ? 1 : -1;
          var pNR = Math.max(3, Math.min(5, pSandN + pStepN));
          ctx.fillStyle = pSand;
          ctx.fillRect(sx, sy, 8, pSandN);
          ctx.fillRect(sx + 8, sy, 8, pNR);
          ctx.fillStyle = pDamp;
          ctx.fillRect(sx, sy + pSandN, 8, 2);
          ctx.fillRect(sx + 8, sy + pNR, 8, 2);
        }
        if (pD) {
          var pStepS = ((tx + ty + 1) % 2 === 0) ? 1 : -1;
          var pSR = Math.max(3, Math.min(5, pSandS + pStepS));
          ctx.fillStyle = pSand;
          ctx.fillRect(sx, sy + 16 - pSandS, 8, pSandS);
          ctx.fillRect(sx + 8, sy + 16 - pSR, 8, pSR);
          ctx.fillStyle = pDamp;
          ctx.fillRect(sx, sy + 14 - pSandS, 8, 2);
          ctx.fillRect(sx + 8, sy + 14 - pSR, 8, 2);
        }
        if (pL) {
          var pStepW = ((tx + ty) % 2 === 0) ? 1 : -1;
          var pWB = Math.max(3, Math.min(5, pSandW + pStepW));
          ctx.fillStyle = pSand;
          ctx.fillRect(sx, sy, pSandW, 8);
          ctx.fillRect(sx, sy + 8, pWB, 8);
          ctx.fillStyle = pDamp;
          ctx.fillRect(sx + pSandW, sy, 2, 8);
          ctx.fillRect(sx + pWB, sy + 8, 2, 8);
        }
        if (pR) {
          var pStepE = ((tx + ty + 1) % 2 === 0) ? 1 : -1;
          var pEB = Math.max(3, Math.min(5, pSandE + pStepE));
          ctx.fillStyle = pSand;
          ctx.fillRect(sx + 16 - pSandE, sy, pSandE, 8);
          ctx.fillRect(sx + 16 - pEB, sy + 8, pEB, 8);
          ctx.fillStyle = pDamp;
          ctx.fillRect(sx + 14 - pSandE, sy, 2, 8);
          ctx.fillRect(sx + 14 - pEB, sy + 8, 2, 8);
        }
        // Broken foam just inside the damp band: short dashes
        // with gaps, never a full straight edge. Pale blue.
        var pFo = (tx * 5 + ty * 3) % 5;
        ctx.fillStyle = '#a8c8ec';
        if (pU) {
          ctx.fillRect(sx + pFo, sy + Math.max(pSandN, pNR) + 2, 5, 1);
          ctx.fillRect(sx + pFo + 8, sy + Math.max(pSandN, pNR) + 2, 4, 1);
        }
        if (pD) {
          ctx.fillRect(sx + pFo, sy + 13 - Math.max(pSandS, pSR), 5, 1);
          ctx.fillRect(sx + pFo + 8, sy + 13 - Math.max(pSandS, pSR), 4, 1);
        }
        if (pL) {
          ctx.fillRect(sx + Math.max(pSandW, pWB) + 2, sy + pFo, 1, 5);
          ctx.fillRect(sx + Math.max(pSandW, pWB) + 2, sy + pFo + 8, 1, 4);
        }
        if (pR) {
          ctx.fillRect(sx + 13 - Math.max(pSandE, pEB), sy + pFo, 1, 5);
          ctx.fillRect(sx + 13 - Math.max(pSandE, pEB), sy + pFo + 8, 1, 4);
        }
        // Grass corner cuts: a pond tile whose diagonal neighbour is
        // grass gets that corner overlapped in grass green, so the
        // pool reads round, not stepped. V108: the stair deepens
        // from 5px to 7px, so the silhouette rounds further at play
        // scale, where the 5px cut still left the 2-3-2 bean reading
        // as a rectangle. Same geometry as the Dreamrest ice corner
        // cuts below. V111 F-A4: 8px, the 7px stair still left the
        // south edge reading straight.
        var pondG = '#58b368';
        if (isGrassChar(tileAt(m, tx - 1, ty - 1))) {
          ctx.fillStyle = pondG;
          ctx.fillRect(sx, sy, 8, 1); ctx.fillRect(sx, sy + 1, 7, 1);
          ctx.fillRect(sx, sy + 2, 6, 1); ctx.fillRect(sx, sy + 3, 5, 1);
          ctx.fillRect(sx, sy + 4, 4, 1); ctx.fillRect(sx, sy + 5, 3, 1);
          ctx.fillRect(sx, sy + 6, 2, 1); ctx.fillRect(sx, sy + 7, 1, 1);
        }
        if (isGrassChar(tileAt(m, tx + 1, ty - 1))) {
          ctx.fillStyle = pondG;
          ctx.fillRect(sx + 8, sy, 8, 1); ctx.fillRect(sx + 9, sy + 1, 7, 1);
          ctx.fillRect(sx + 10, sy + 2, 6, 1); ctx.fillRect(sx + 11, sy + 3, 5, 1);
          ctx.fillRect(sx + 12, sy + 4, 4, 1); ctx.fillRect(sx + 13, sy + 5, 3, 1);
          ctx.fillRect(sx + 14, sy + 6, 2, 1); ctx.fillRect(sx + 15, sy + 7, 1, 1);
        }
        if (isGrassChar(tileAt(m, tx - 1, ty + 1))) {
          ctx.fillStyle = pondG;
          ctx.fillRect(sx, sy + 15, 8, 1); ctx.fillRect(sx, sy + 14, 7, 1);
          ctx.fillRect(sx, sy + 13, 6, 1); ctx.fillRect(sx, sy + 12, 5, 1);
          ctx.fillRect(sx, sy + 11, 4, 1); ctx.fillRect(sx, sy + 10, 3, 1);
          ctx.fillRect(sx, sy + 9, 2, 1); ctx.fillRect(sx, sy + 8, 1, 1);
        }
        if (isGrassChar(tileAt(m, tx + 1, ty + 1))) {
          ctx.fillStyle = pondG;
          ctx.fillRect(sx + 8, sy + 15, 8, 1); ctx.fillRect(sx + 9, sy + 14, 7, 1);
          ctx.fillRect(sx + 10, sy + 13, 6, 1); ctx.fillRect(sx + 11, sy + 12, 5, 1);
          ctx.fillRect(sx + 12, sy + 11, 4, 1); ctx.fillRect(sx + 13, sy + 10, 3, 1);
          ctx.fillRect(sx + 14, sy + 9, 2, 1); ctx.fillRect(sx + 15, sy + 8, 1, 1);
        }
        // Lily pads on named tiles: one broad pad with a pink flower
        // on the centre tile, one small pad on the south-west tile.
        // Paint only, the water stays solid. V108: the broad pad
        // moves to (15,7), the pond centre after the west move.
        if (tx === 15 && ty === 7) {
          ctx.fillStyle = '#2a6b32';
          ctx.fillRect(sx + 5, sy + 6, 7, 1);
          ctx.fillRect(sx + 4, sy + 7, 9, 2);
          ctx.fillRect(sx + 5, sy + 9, 7, 1);
          ctx.fillStyle = '#3d8b40';
          ctx.fillRect(sx + 5, sy + 7, 3, 1);
          ctx.fillStyle = '#e88bb0';
          ctx.fillRect(sx + 10, sy + 5, 2, 2);
          ctx.fillStyle = '#f5d76e';
          ctx.fillRect(sx + 10, sy + 6, 1, 1);
        }
        if (tx === 15 && ty === 8) {
          ctx.fillStyle = '#2a6b32';
          ctx.fillRect(sx + 3, sy + 9, 5, 1);
          ctx.fillRect(sx + 2, sy + 10, 7, 2);
          ctx.fillRect(sx + 3, sy + 12, 5, 1);
          ctx.fillStyle = '#3d8b40';
          ctx.fillRect(sx + 3, sy + 10, 2, 1);
        }
        // Shore bites, 6-8px deep with a stepped two-depth bottom:
        // one grass wedge per grass-facing edge, biting deep into
        // the water mid-edge, depth varying per tile and per side
        // so adjacent tiles differ, with a darker lip on the inner
        // edge so the bite reads as a grass tuft, not a green
        // square. On the protruding east tile (17,7) all three
        // grass-facing sides bite, so the hard right edge rounds
        // the most. A tile with three grass sides caps its bites
        // at 4-5px with no step, or the three wedges would meet
        // and eat the whole tile. The bites paint over the sand
        // and foam dashes where they cross, which is the point:
        // the shoreline breaks there instead of running straight.
        var pBiteK = tileHash(tx, ty);
        var pBiteMany = (pU + pD + pL + pR) >= 3;
        var pBiteStep = pBiteMany ? 0 : 2;
        if (pU) {
          var pBiteX = 2 + (pBiteK * 3) % 7;
          var pBiteW = 6 + (pBiteK % 3);
          var pBiteDN = pBiteMany ? 4 + (pBiteK % 2) : 6 + (pBiteK % 3);
          ctx.fillStyle = pondG;
          ctx.fillRect(sx + pBiteX, sy, pBiteW, pBiteDN);
          ctx.fillRect(sx + pBiteX + 2, sy + pBiteDN, pBiteW - 4, pBiteStep);
          ctx.fillStyle = '#3f8f3e';
          ctx.fillRect(sx + pBiteX + 2, sy + pBiteDN + pBiteStep, pBiteW - 4, 1);
        }
        if (pD) {
          var pBiteX2 = 2 + ((pBiteK + 3) * 3) % 7;
          var pBiteW2 = 6 + ((pBiteK + 1) % 3);
          var pBiteDS = pBiteMany ? 4 + ((pBiteK + 1) % 2) : 6 + ((pBiteK + 1) % 3);
          ctx.fillStyle = pondG;
          ctx.fillRect(sx + pBiteX2, sy + 16 - pBiteDS, pBiteW2, pBiteDS);
          ctx.fillRect(sx + pBiteX2 + 2, sy + 16 - pBiteDS - pBiteStep, pBiteW2 - 4, pBiteStep);
          ctx.fillStyle = '#3f8f3e';
          ctx.fillRect(sx + pBiteX2 + 2, sy + 15 - pBiteDS - pBiteStep, pBiteW2 - 4, 1);
        }
        if (pL) {
          var pBiteY = 2 + ((pBiteK + 1) * 3) % 7;
          var pBiteW3 = 6 + (pBiteK % 3);
          var pBiteDL = pBiteMany ? 4 + ((pBiteK + 2) % 2) : 6 + ((pBiteK + 2) % 3);
          ctx.fillStyle = pondG;
          ctx.fillRect(sx, sy + pBiteY, pBiteDL, pBiteW3);
          ctx.fillRect(sx + pBiteDL, sy + pBiteY + 2, pBiteStep, pBiteW3 - 4);
          ctx.fillStyle = '#3f8f3e';
          ctx.fillRect(sx + pBiteDL + pBiteStep, sy + pBiteY + 2, 1, pBiteW3 - 4);
        }
        if (pR) {
          var pBiteY2 = 2 + ((pBiteK + 2) * 3) % 7;
          var pBiteW4 = 6 + ((pBiteK + 1) % 3);
          var pBiteDR = pBiteMany ? 4 + ((pBiteK + 3) % 2) : 6 + ((pBiteK + 3) % 3);
          ctx.fillStyle = pondG;
          ctx.fillRect(sx + 16 - pBiteDR, sy + pBiteY2, pBiteDR, pBiteW4);
          ctx.fillRect(sx + 16 - pBiteDR - pBiteStep, sy + pBiteY2 + 2, pBiteStep, pBiteW4 - 4);
          ctx.fillStyle = '#3f8f3e';
          ctx.fillRect(sx + 15 - pBiteDR - pBiteStep, sy + pBiteY2 + 2, 1, pBiteW4 - 4);
        }
        // Water-edge reeds: tufts rising from the water at the
        // shoreline, dark green stems 6-10px tall with tan seed
        // heads, on all four banks: north (16,6), east (17,7),
        // south (15,8) and west (15,7). Stems start at the shore
        // edge and reach into the water, so the tuft reads as
        // reeds standing in the shallows.
        var pReed = function (bx, by, h) {
          ctx.fillStyle = '#1e5c26';
          ctx.fillRect(sx + bx, sy + by, 1, h);
          ctx.fillRect(sx + bx + 2, sy + by + 2, 1, h - 2);
          ctx.fillRect(sx + bx + 4, sy + by + 1, 1, h - 1);
          ctx.fillStyle = '#c8a85a';
          ctx.fillRect(sx + bx, sy + by, 1, 2);
          ctx.fillRect(sx + bx + 2, sy + by + 2, 1, 2);
        };
        if (tx === 16 && ty === 6) { pReed(4, 1, 9); pReed(9, 2, 7); }
        if (tx === 17 && ty === 7) { pReed(10, 3, 10); pReed(6, 6, 7); }
        if (tx === 15 && ty === 8) { pReed(8, 7, 8); pReed(12, 9, 6); }
        if (tx === 15 && ty === 7) { pReed(1, 8, 7); }
        // V127 A-02: reeds on the new west lobe (14,7), standing
        // in the shallows at its west shore.
        if (tx === 14 && ty === 7) { pReed(1, 3, 8); pReed(4, 5, 6); }
        // Interior ripple on the only fully interior tile (16,7,
        // pN 4): a short diagonal pair with a pale glint, so the
        // pond centre has life beyond the per-tile arcs.
        if (pN === 4) {
          ctx.fillStyle = '#a8c8ec';
          ctx.fillRect(sx + 4, sy + 3, 3, 1);
          ctx.fillRect(sx + 7, sy + 6, 3, 1);
          ctx.fillRect(sx + 10, sy + 9, 3, 1);
          ctx.fillStyle = 'rgba(255,255,255,0.5)';
          ctx.fillRect(sx + 5, sy + 4, 2, 1);
          ctx.fillRect(sx + 8, sy + 7, 2, 1);
        }
      }
      // V47 ICE EDGING, REEDS AND BORDER VARIATION: deterministic
      // per-tile overlays on top of the redrawn art, never random
      // per frame. Dreamrest ice gets a snow rim on every side
      // that meets the snow field, so the frozen sheet has a snow
      // edge instead of a square cut, plus a glint on some tiles.
      // The road pond gets reed tufts and a shore rock on its grass
      // banks (V52: tall stems on the bank tiles, not 1px strokes
      // on the water), so the bank reads as a shore, not a tile
      // edge. Border trees get per-tile variation: snow pines take
      // a snow cap, a shade wash, a tall crown or a wide canopy,
      // and generic pines, oaks and tall trees take the same tall
      // and wide variants, so the treeline never repeats one sprite.
      // V128 A-01: the V74 rim, V57/V89 corner stairs, V89
      // cracked-edge notch and V111 edge bites lived here.
      // They carved the pond down to a slash, so they are
      // deleted. The shore rim and corner cuts now live in
      // the V128 pond block above; the frost halo below stays.
      /* V111 F-A3 FROST HALO (rebuild): the V110 3px wash was too
       * thin to read, so the pond still met the snow on a hard
       * cut. Open snow tiles next to ice now carry a pale blue
       * wash 4-5px deep along each shared edge, depth varying
       * per tile, strongest at the boundary with a white lip on
       * the boundary itself, so the pond bleeds into the snow
       * instead of ending on a line. Snow tiles only, never the
       * path or a prop tile, and the wash is translucent so
       * drift and sparkle underneath still show. */
      if (mapId === 'dreamrest' && ch === ',') {
        var haloA = 'rgba(179,208,238,0.5)';
        var haloB = 'rgba(179,208,238,0.28)';
        var haloD = 4 + (tileHash(tx, ty) % 2);
        if (tileAt(m, tx, ty + 1) === '~') {
          ctx.fillStyle = haloA;
          ctx.fillRect(sx, sy + 16 - (haloD - 2), TILE, haloD - 2);
          ctx.fillStyle = haloB;
          ctx.fillRect(sx, sy + 16 - haloD, TILE, 2);
          ctx.fillStyle = 'rgba(255,255,255,0.8)';
          ctx.fillRect(sx, sy + 15, TILE, 1);
        }
        if (tileAt(m, tx, ty - 1) === '~') {
          ctx.fillStyle = haloA;
          ctx.fillRect(sx, sy, TILE, haloD - 2);
          ctx.fillStyle = haloB;
          ctx.fillRect(sx, sy + haloD - 2, TILE, 2);
          ctx.fillStyle = 'rgba(255,255,255,0.8)';
          ctx.fillRect(sx, sy, TILE, 1);
        }
        if (tileAt(m, tx - 1, ty) === '~') {
          ctx.fillStyle = haloA;
          ctx.fillRect(sx, sy, haloD - 2, TILE);
          ctx.fillStyle = haloB;
          ctx.fillRect(sx + haloD - 2, sy, 2, TILE);
          ctx.fillStyle = 'rgba(255,255,255,0.8)';
          ctx.fillRect(sx, sy, 1, TILE);
        }
        if (tileAt(m, tx + 1, ty) === '~') {
          ctx.fillStyle = haloA;
          ctx.fillRect(sx + 16 - (haloD - 2), sy, haloD - 2, TILE);
          ctx.fillStyle = haloB;
          ctx.fillRect(sx + 16 - haloD, sy, 2, TILE);
          ctx.fillStyle = 'rgba(255,255,255,0.8)';
          ctx.fillRect(sx + 15, sy, 1, TILE);
        }
      }
      // V52 BANK REEDS AND SHORE ROCK: the old reed tufts painted
      // 1px strokes on the water tiles themselves and were invisible
      // at play scale. Reeds now grow on the grass bank tiles next
      // to the pond, tall stems with tan seed heads rising from the
      // water-side edge, plus one gray shore rock, so the pond has
      // a visible organic shoreline. The pond tiles are fixed, so
      // the bank tiles are named, not hashed. V108: the second
      // named reed tile (14,7) is grass again (v110 bean fix
      // reverts the pond west move), so only the north-bank reed
      // (16,5) keeps bespoke art; the general reed pass below
      // paints every bank tile that touches water.
      if (mapId === 'road' && ch === ',' && tx === 16 && ty === 5) {
        var rBaseX = sx + 7;
        ctx.fillStyle = '#2a6b32';
        ctx.fillRect(rBaseX, sy + 7, 1, 8);
        ctx.fillRect(rBaseX + 2, sy + 8, 1, 7);
        ctx.fillRect(rBaseX + 4, sy + 9, 1, 6);
        ctx.fillStyle = '#c8a85a';
        ctx.fillRect(rBaseX, sy + 7, 1, 2);
        ctx.fillRect(rBaseX + 2, sy + 8, 1, 2);
      }
      if (mapId === 'road' && ch === ',' && tx === 17 && ty === 8) {
        ctx.fillStyle = '#8f959c';
        ctx.fillRect(sx + 4, sy + 10, 6, 3);
        ctx.fillRect(sx + 5, sy + 9, 4, 1);
        ctx.fillStyle = '#c9ced4';
        ctx.fillRect(sx + 5, sy + 10, 2, 1);
        ctx.fillStyle = '#5f636a';
        ctx.fillRect(sx + 5, sy + 12, 4, 1);
      }
      // V74 POND REEDS (general): the named reed tile above is the
      // only bank tile with bespoke reeds, so the rest of the
      // shoreline stays a bare tile edge. Every other grass bank
      // tile touching pond water grows a reed clump on its
      // water-facing side, so the whole shoreline reads organic.
      // The named tile is skipped, it keeps its bespoke art.
      if (mapId === 'road' && ch === ',' && !(tx === 16 && ty === 5)) {
        var rwU = tileAt(m, tx, ty - 1) === '~';
        var rwD = tileAt(m, tx, ty + 1) === '~';
        var rwL = tileAt(m, tx - 1, ty) === '~';
        var rwR = tileAt(m, tx + 1, ty) === '~';
        if (rwU || rwD || rwL || rwR) {
          var rwX = rwL ? sx + 2 : rwR ? sx + 11 : sx + 6 + ((tx + ty) % 3);
          var rwY = rwD ? sy + 8 : rwU ? sy + 1 : sy + 8;
          ctx.fillStyle = '#1e5c26';
          ctx.fillRect(rwX, rwY, 1, 9);
          ctx.fillRect(rwX + 4, rwY + 2, 1, 8);
          ctx.fillStyle = '#2a6b32';
          ctx.fillRect(rwX + 2, rwY + 1, 1, 10);
          ctx.fillRect(rwX + 6, rwY + 3, 1, 6);
          ctx.fillStyle = '#c8a85a';
          ctx.fillRect(rwX, rwY, 1, 2);
          ctx.fillRect(rwX + 2, rwY + 1, 1, 2);
          ctx.fillRect(rwX + 4, rwY + 2, 1, 2);
        }
      }
      /* V110 F-R1 DAMP SHORE: the pond meets the grass on a hard
       * cut, water tile against grass tile with nothing between,
       * the water-side mirror of the F-D1 frost halo. Grass bank
       * tiles next to pond water now carry a damp dark-green wash
       * 3px deep along each shared edge, strongest at the
       * boundary, so the pond bleeds into the bank instead of
       * ending on a line. Translucent, so the grass tufts and
       * reeds underneath still show. Bank tiles only, never the
       * path or a prop tile. */
      if (mapId === 'road' && ch === ',') {
        var dwA = 'rgba(38,110,52,0.40)';
        var dwB = 'rgba(38,110,52,0.22)';
        if (tileAt(m, tx, ty + 1) === '~') {
          ctx.fillStyle = dwA;
          ctx.fillRect(sx, sy + 14, TILE, 2);
          ctx.fillStyle = dwB;
          ctx.fillRect(sx, sy + 12, TILE, 2);
        }
        if (tileAt(m, tx, ty - 1) === '~') {
          ctx.fillStyle = dwA;
          ctx.fillRect(sx, sy, TILE, 2);
          ctx.fillStyle = dwB;
          ctx.fillRect(sx, sy + 2, TILE, 2);
        }
        if (tileAt(m, tx - 1, ty) === '~') {
          ctx.fillStyle = dwA;
          ctx.fillRect(sx, sy, 2, TILE);
          ctx.fillStyle = dwB;
          ctx.fillRect(sx + 2, sy, 2, TILE);
        }
        if (tileAt(m, tx + 1, ty) === '~') {
          ctx.fillStyle = dwA;
          ctx.fillRect(sx + 14, sy, 2, TILE);
          ctx.fillStyle = dwB;
          ctx.fillRect(sx + 12, sy, 2, TILE);
        }
      }
      // V74 BORDER TREES: the variant key was (tx*3 + ty*7) % 4, a
      // period-4 cycle along every row, so the treeline repeated its
      // rhythm every four tiles and still read as a clone grid. The
      // key is now an explicit 20-entry table with no adjacent repeat
      // and no short period, rotated per map so no two towns share a
      // treeline. Rows key off tx, side columns off ty, and the right
      // column takes a +7 offset so the sides never mirror. Five
      // variants now (0 tall, 1 wide, 2 lean, 3 sapling, 4 shrub).
      // V102 CLONED ROWS: the table only keyed the top and bottom
      // rows. Every other tile keyed off ty ALONE, so all trees in
      // one row took the same variant: a whole row of identical
      // lollipop oaks along Gatehollow's north edge, and the same
      // down every in-field row (v102 freeroam A #2, known
      // leftover). Non-border rows now key 2D, (tx*3 + ty*5), over
      // seven variants, so no two adjacent tiles (horizontal,
      // vertical or diagonal) share a variant. Two new variants join
      // the family: 5 birch (pale narrow canopy, white trunk) and
      // 6 blossom (pink round canopy), and the oak takes a gold
      // shade on half its tiles, so the treeline varies in shape
      // AND shade. The top/bottom table gains 5 and 6 too, with
      // no adjacent repeat, cyclically.
      var TREELINE_PAT = [0, 1, 5, 2, 4, 6, 1, 3, 0, 2, 5, 1, 4, 3, 6, 0, 2, 1, 5, 3];
      var treeShift = mapId === 'road' ? 5 : mapId === 'cragfall' ? 11 : mapId === 'dreamrest' ? 7 : mapId === 'saltquay' ? 3 : 0;
      function treeVariant() {
        var tv;
        if (ty === 0 || ty === 14) tv = TREELINE_PAT[((tx + treeShift) % 20 + 20) % 20];
        else tv = ((tx * 3 + ty * 5 + treeShift) % 7 + 7) % 7;
        // V128 A-06: pink blossom (6) has no place in the snow town.
        // On Dreamrest it becomes the frost pine (7) instead, so the
        // border reads as a snow treeline with no pink in it.
        if (mapId === 'dreamrest' && tv === 6) return 7;
        return tv;
      }
      function treeJitter() {
        return ((tx * 3 + ty * 7 + ((tx * ty) % 3)) % 5) - 2;
      }
      var v60Tree = false;
      if (ch === '#') {
        var bH = tileHash(tx, ty);
        if (mapId === 'dreamrest' && t.pine && (ty === 0 || ty === 14)) {
          // V49 FLOORS: north-row pines are painted as distinct
          // silhouettes, not one stamp: tall (apex at the tile top,
          // breaking the skyline), leaning (canopy drifts right, trunk
          // slants), wide squat, sapling, and snow-heavy. The base
          // cell is repainted flat snow first, then the pine is drawn
          // in stepped rows in the 16px tile grid, dark on the left
          // and light on the right like the base pine art, with a
          // snow cap on the apex and flecks on the tier starts.
          var pu = TILE / 16;
          var tiers = { tall: [[0, 7, 8], [1, 7, 8], [2, 6, 9], [3, 6, 9], [4, 5, 10], [5, 5, 10], [6, 4, 11], [7, 4, 11], [8, 3, 12], [9, 3, 12], [10, 2, 13], [11, 2, 13]], lean: [[1, 7, 8], [2, 7, 8], [3, 7, 9], [4, 7, 10], [5, 6, 10], [6, 6, 11], [7, 6, 11], [8, 5, 12], [9, 5, 12], [10, 4, 13], [11, 4, 13]], wide: [[5, 7, 8], [6, 6, 9], [7, 5, 10], [8, 4, 11], [9, 3, 12], [10, 2, 13], [11, 1, 14]], sapling: [[7, 7, 8], [8, 6, 9], [9, 6, 9], [10, 5, 10], [11, 5, 10]], snow: [[2, 7, 8], [3, 6, 9], [4, 6, 9], [5, 5, 10], [6, 5, 10], [7, 4, 11], [8, 4, 11], [9, 3, 12], [10, 3, 12], [11, 2, 13]] }[t.pine] || [[2, 7, 8], [3, 6, 9], [4, 6, 9], [5, 5, 10], [6, 5, 10], [7, 4, 11], [8, 4, 11], [9, 3, 12], [10, 3, 12], [11, 2, 13]];
          ctx.fillStyle = '#eaf3fc';
          ctx.fillRect(sx, sy, TILE, TILE);
          var ti;
          for (ti = 0; ti < tiers.length; ti++) {
            var tr = tiers[ti];
            // V150: pale frost blue, not grass green (see paintBorderTree).
            ctx.fillStyle = tr[0] <= 2 ? '#a8c8ec' : '#3f6ea8';
            ctx.fillRect(sx + tr[1] * pu, sy + tr[0] * pu, (8 - tr[1]) * pu, pu);
            ctx.fillStyle = tr[0] <= 2 ? '#cfe0f2' : '#5f97cc';
            ctx.fillRect(sx + 8 * pu, sy + tr[0] * pu, (tr[2] - 7) * pu, pu);
          }
          ctx.fillStyle = '#603e1e';
          if (t.pine === 'lean') {
            ctx.fillRect(sx + 8 * pu, sy + 12 * pu, 2 * pu, 2 * pu);
            ctx.fillRect(sx + 9 * pu, sy + 14 * pu, 2 * pu, 2 * pu);
          } else {
            ctx.fillRect(sx + 7 * pu, sy + 12 * pu, 2 * pu, 4 * pu);
          }
          ctx.fillStyle = 'rgba(255,255,255,0.95)';
          ctx.fillRect(sx + tiers[0][1] * pu, sy + tiers[0][0] * pu, (tiers[0][2] - tiers[0][1] + 1) * pu, pu);
          var si;
          for (si = 2; si < tiers.length; si += 2) {
            ctx.fillRect(sx + tiers[si][1] * pu, sy + tiers[si][0] * pu, pu, pu);
          }
          if (t.pine === 'snow') {
            for (si = 1; si < tiers.length; si += 2) {
              ctx.fillRect(sx + (tiers[si][2] - 1) * pu, sy + tiers[si][0] * pu, pu, pu);
            }
            ctx.fillRect(sx + 4 * pu, sy + 9 * pu, 2 * pu, pu);
          }
        } else if (mapId === 'dreamrest' && t.sheet === TILE_SHEETS.snow &&
            (t.index === 6 || t.index === 15 || ((tx === 0 || tx === 19) &&
              (t.index === 12 || t.index === 11 || t.index === 8)))) {
          // V57 BORDER TREES: the V52 1-2px accents were invisible
          // at play scale, so the pines still read as cloned blobs.
          // Border tiles only (true border coordinates, so the row
          // 1 posts and gate flanks keep their base art): full
          // repaint with one of four pine silhouettes plus jitter.
          // The variant key varies down a column and along a row
          // with no adjacent repeat; the jitter key varies too.
          // V60: the guard used to fire only on snow cell 6, but the
          // side columns resolve through DRB_PAT to 6/12/15/11/8, so
          // it repainted only 3 of 13 left-column tiles and 4 of 13
          // right-column tiles; the rest drew base drift, bush, shore
          // and rock stamps that all read as the same small green
          // triangle. The guard now covers all five side-column cells
          // (side columns only: top and bottom rows keep their
          // NORTH_ROW/SOUTH_ROW low stretches), so every side tile
          // gets one of the four value-distinct variants.
          /* V152 GATE PINES: interior Dreamrest pine and
           * bush cells (the gate flanks at row 13, the row 1
           * posts) entered this branch but never painted, so
           * the base snow-sheet art showed as small dark
           * green pines mixed into the frost treeline (v151
           * freeroam eye nit). Every pine or bush cell on
           * the snow map now takes the frost repaint. */
          paintBorderTree(ctx, sx, sy, treeVariant(), treeJitter(), true);
          v60Tree = true;
        } else if (mapId !== 'saltquay' && t.sheet === TILE_SHEETS.nature &&
            (t.index === 8 || t.index === 9 || t.index === 10 || t.index === 11)) {
          // V57 BORDER TREES: same full repaint as the snow pines
          // above, grass palette. V74: nature 11 (bush) is covered
          // too, so a bush cell paints as the trunkless shrub
          // variant instead of un-repainted base bush art.
          // V93 D6: the repaint is no longer border-only. In-field
          // '#' tree tiles get the same tall/round/pine variants
          // with varied heights, so the field trees stop being one
          // cloned stamp. Interior '#' tiles are walls and never
          // reach this branch (their sheet is interior, not
          // nature), so no tree sprouts on a wall.
          paintBorderTree(ctx, sx, sy, treeVariant(), treeJitter(), false);
        } else if (mapId === 'saltquay' && t.sheet === TILE_SHEETS.sqDecor && t.index === 6) {
          // V57 BORDER TREES: Saltquay side borders are stone wall
          // north and south, but the sides are sqDecor trees. Same
          // four-variant repaint as the grass maps, so Saltquay
          // borders vary too. Border columns only.
          if (tx === 0 || tx === 19) {
            paintBorderTree(ctx, sx, sy, treeVariant(), treeJitter(), false);
          }
        }
      }
      // V93 D4: every outdoor tree gets a soft ground shadow at its
      // base, so trees sit on the ground instead of floating on it.
      // NPCs already draw their ellipse shadow in drawSprite, and
      // the player and wilds share that same call.
      if (!INTERIOR_MAPS[mapId] && ch === '#' &&
          ((t.sheet === TILE_SHEETS.nature && (t.index === 8 || t.index === 9 || t.index === 10 || t.index === 11)) ||
           (t.sheet === TILE_SHEETS.snow && (t.index === 6 || t.index === 15)) ||
           (t.sheet === TILE_SHEETS.sqDecor && t.index === 6))) {
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath(); ctx.ellipse(sx + 8, sy + 14, 6, 2, 0, 0, Math.PI * 2); ctx.fill();
      }
      // V57 ROCK SHADING (LOW): the grey rock blobs (nature 7
      // two-rock cluster, nature 15 boulder, snow 8) read as flat
      // uniform grey. A light top strip and a dark bottom strip,
      // offset per tile so they never line up, give each rock a lit
      // top and a shaded base. Applies wherever the resolved tile
      // is a rock cell: meadow, border, path pebble, Saltquay side.
      if (t.sheet === TILE_SHEETS.nature && (t.index === 7 || t.index === 15)) {
        var rOx = 2 + ((tx + 2 * ty) % 3) * 2;
        ctx.fillStyle = 'rgba(223,227,232,0.9)';
        ctx.fillRect(sx + rOx, sy + 3, 5, 1);
        ctx.fillRect(sx + rOx + 1, sy + 4, 2, 1);
        ctx.fillStyle = 'rgba(95,99,106,0.75)';
        ctx.fillRect(sx + rOx, sy + 13, 5, 1);
        /* V111 F-A10: a dark crack line down the face and a light
         * dot beside it, so the boulder reads as stone with a split
         * face instead of a smooth grey blob. The crack keys off the
         * same per-tile offset as the shading, so cracks never line
         * up down a rock band. */
        ctx.fillStyle = 'rgba(80,84,90,0.8)';
        ctx.fillRect(sx + rOx + 2, sy + 6, 1, 4);
        ctx.fillStyle = 'rgba(240,242,245,0.8)';
        ctx.fillRect(sx + rOx + 1, sy + 7, 1, 1);
      }
      /* V111 F-A9 TALL GRASS: 'g' renders one of two ground cells
       * (13/14), so a tall-grass strip reads as the same blade
       * pattern repeated tile after tile. A darker base wash plus
       * lighter tip blades at hash-varied heights break the strip
       * identity: each tile gets blades of a different height, so
       * the strip reads as uneven grass, not a cloned tile. */
      if (ch === 'g' && !INTERIOR_MAPS[mapId]) {
        var gH = tileHash(tx, ty);
        var gTip = 3 + (gH % 3);
        if (mapId === 'dreamrest') {
          // V115 FIX C: tall grass on Dreamrest is snow, never
          // green (V20). The green wash and green tip blades below
          // painted a teal-green band on snow 'g' tiles. Frosted
          // tips only: a pale blue-white wash and pale tip blades
          // at the same varied heights, so the tufts read as
          // frosted grass on snow.
          ctx.fillStyle = 'rgba(205,225,245,0.55)';
          ctx.fillRect(sx, sy + 10, TILE, 6);
          ctx.fillStyle = '#e8f2fc';
          ctx.fillRect(sx + 2 + (gH % 3) * 4, sy + gTip, 1, 8 - gTip);
          ctx.fillRect(sx + 6 + ((gH + 1) % 3) * 3, sy + gTip + 1, 1, 7 - gTip);
        } else {
          ctx.fillStyle = 'rgba(28,110,60,0.55)';
          ctx.fillRect(sx, sy + 10, TILE, 6);
          ctx.fillStyle = '#7dd87d';
          ctx.fillRect(sx + 2 + (gH % 3) * 4, sy + gTip, 1, 8 - gTip);
          ctx.fillRect(sx + 6 + ((gH + 1) % 3) * 3, sy + gTip + 1, 1, 7 - gTip);
        }
      }
      if (mapId === 'dreamrest' && t.sheet === TILE_SHEETS.snow && t.index === 8 && !v60Tree) {
        var rOx2 = 2 + ((tx + 2 * ty) % 3) * 2;
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillRect(sx + rOx2, sy + 3, 5, 1);
        ctx.fillStyle = 'rgba(140,160,185,0.7)';
        ctx.fillRect(sx + rOx2, sy + 13, 5, 1);
      }
      // V60 SNOW ROCKS: the snow rock cell is a flat grey block (rows
      // 6-14 solid grey) with the shading strips above, so it reads as
      // a placeholder rectangle on the snow field. Open-snow rocks
      // (',' tiles) are repainted here as two shaped variants, a round
      // boulder and an angular crag, each with a snow cap, a lit face
      // and a shaded base.
      // V141 FLOORS: the same flat slab renders on Dreamrest border
      // '#' tiles (NORTH_ROW/SOUTH_ROW/DRB_PAT 8s and the row-1
      // posts), where the ','-only guard never reached it: measured
      // on the v141 before shots, three flat 8x4 grey slabs across
      // the north border row (cols 3, 5, 14) plus one on the (2,1)
      // post. The repaint now covers '#' too. Positions do not
      // change, so the V47/V49 height-variation design (pines plus
      // low rock/drift stretches) is preserved; only the slab art
      // becomes a shaped boulder.
      if (mapId === 'dreamrest' && (ch === ',' || ch === '#') && t.sheet === TILE_SHEETS.snow && t.index === 8) {
        ctx.fillStyle = '#eaf3fc';
        ctx.fillRect(sx, sy, TILE, TILE);
        if ((tx * 3 + ty * 5) % 2 === 0) {
          ctx.fillStyle = '#c9ced4';
          ctx.fillRect(sx + 6, sy + 4, 4, 1);
          ctx.fillRect(sx + 5, sy + 5, 6, 1);
          ctx.fillStyle = '#9aa0a8';
          ctx.fillRect(sx + 4, sy + 6, 8, 2);
          ctx.fillRect(sx + 3, sy + 8, 10, 2);
          ctx.fillStyle = '#6e737a';
          ctx.fillRect(sx + 4, sy + 10, 8, 2);
          ctx.fillRect(sx + 5, sy + 12, 6, 1);
          ctx.fillRect(sx + 6, sy + 13, 4, 1);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(sx + 6, sy + 4, 3, 1);
          ctx.fillStyle = '#d5d9de';
          ctx.fillRect(sx + 4, sy + 6, 2, 2);
        } else {
          ctx.fillStyle = '#c9ced4';
          ctx.fillRect(sx + 7, sy + 3, 3, 1);
          ctx.fillRect(sx + 6, sy + 4, 5, 1);
          ctx.fillStyle = '#9aa0a8';
          ctx.fillRect(sx + 5, sy + 5, 7, 1);
          ctx.fillRect(sx + 5, sy + 6, 8, 1);
          ctx.fillRect(sx + 4, sy + 7, 9, 1);
          ctx.fillRect(sx + 4, sy + 8, 8, 1);
          ctx.fillStyle = '#6e737a';
          ctx.fillRect(sx + 4, sy + 9, 7, 1);
          ctx.fillRect(sx + 5, sy + 10, 6, 1);
          ctx.fillRect(sx + 6, sy + 11, 4, 1);
          ctx.fillRect(sx + 7, sy + 12, 2, 1);
          ctx.fillStyle = '#4a4e54';
          ctx.fillRect(sx + 8, sy + 6, 1, 4);
          ctx.fillRect(sx + 7, sy + 10, 2, 1);
          ctx.fillStyle = '#d5d9de';
          ctx.fillRect(sx + 5, sy + 5, 1, 3);
        }
      }
      // V93 D7 FIX: the snow-mound and frozen-bush props live here,
      // AFTER the V60 snow-rock repaint, because the (12,12) mound
      // sits on a snow-8 rock tile and V60 full-tile repaints it,
      // erasing the mound. Painting the props last keeps them visible.
      if (mapId === 'dreamrest' && ch === ',') {
        // Snow-mound props: big soft mounds on named open tiles.
        if ((tx === 12 && ty === 5) || (tx === 12 && ty === 12)) {
          ctx.fillStyle = 'rgba(140,175,210,0.55)';
          ctx.beginPath(); ctx.ellipse(sx + 8, sy + 12, 7, 2, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#f2f8fe';
          ctx.beginPath(); ctx.ellipse(sx + 8, sy + 10, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#d7e6f5';
          ctx.beginPath(); ctx.ellipse(sx + 5, sy + 12, 3, 2, 0, 0, Math.PI * 2); ctx.fill();
        }
        // Frozen-bush props: a low dark bush with a snow cap on
        // named open tiles, breaking the blank at the field edges.
        if ((tx === 6 && ty === 9) || (tx === 2 && ty === 12)) {
          ctx.fillStyle = '#2a5c3a';
          ctx.fillRect(sx + 4, sy + 9, 8, 2);
          ctx.fillRect(sx + 3, sy + 11, 10, 2);
          ctx.fillRect(sx + 4, sy + 13, 8, 2);
          ctx.fillStyle = '#3d7a4c';
          ctx.fillRect(sx + 5, sy + 10, 3, 1);
          ctx.fillStyle = 'rgba(255,255,255,0.95)';
          ctx.fillRect(sx + 4, sy + 9, 8, 1);
          ctx.fillRect(sx + 6, sy + 7, 3, 1);
        }
        // V96 D7 NORTH: the top rows above the roofs (ty 0-1) were
        // blank pale snow with only the temple spire breaking them.
        // Named props on the open top-row snow, same paint-only
        // language as the mounds and bushes above: soft mounds,
        // frozen bushes, a footprint trail, and drifts on the two
        // plain border-row gaps. No map change, no collision change,
        // no NPC roam touches rows 0-1 (roams start at row 4), no
        // wild spawn up there. The spire tile (9,1) is left alone,
        // and the row-0 rock tile (4,0) keeps its V60 boulder; the
        // drifts take the plain gaps (13,0) and (17,0) instead.
        if (ty === 1 && (tx === 5 || tx === 14)) {
          ctx.fillStyle = 'rgba(140,175,210,0.80)';
          ctx.beginPath(); ctx.ellipse(sx + 8, sy + 12, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#cfe0f2';
          ctx.beginPath(); ctx.ellipse(sx + 8, sy + 11, 7, 3, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#f2f8fe';
          ctx.beginPath(); ctx.ellipse(sx + 8, sy + 9, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#d7e6f5';
          ctx.beginPath(); ctx.ellipse(sx + 4, sy + 12, 3, 2, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.95)';
          ctx.fillRect(sx + 6, sy + 6, 3, 1);
        }
        if (ty === 1 && (tx === 7 || tx === 12 || tx === 16 || tx === 18)) {
          ctx.fillStyle = '#2a5c3a';
          ctx.fillRect(sx + 4, sy + 9, 8, 2);
          ctx.fillRect(sx + 3, sy + 11, 10, 2);
          ctx.fillRect(sx + 4, sy + 13, 8, 2);
          ctx.fillStyle = '#3d7a4c';
          ctx.fillRect(sx + 5, sy + 10, 3, 1);
          ctx.fillStyle = 'rgba(255,255,255,0.95)';
          ctx.fillRect(sx + 4, sy + 9, 8, 1);
          ctx.fillRect(sx + 6, sy + 7, 3, 1);
        }
        if (ty === 1 && tx === 10) {
          ctx.fillStyle = 'rgba(70,95,130,0.85)';
          ctx.fillRect(sx + 5, sy + 4, 2, 2); ctx.fillRect(sx + 10, sy + 11, 2, 2);
          ctx.fillRect(sx + 10, sy + 4, 2, 2); ctx.fillRect(sx + 5, sy + 11, 2, 2);
          ctx.fillRect(sx + 7, sy + 7, 2, 2); ctx.fillRect(sx + 12, sy + 13, 2, 2);
        }
        if (ty === 0 && (tx === 13 || tx === 17)) {
          ctx.fillStyle = 'rgba(140,175,210,0.85)';
          ctx.beginPath(); ctx.ellipse(sx + 8, sy + 9, 6, 2, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#cfe0f2';
          ctx.beginPath(); ctx.ellipse(sx + 8, sy + 8, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.92)';
          ctx.beginPath(); ctx.ellipse(sx + 8, sy + 7, 6, 5, 0, 0, Math.PI * 2); ctx.fill();
        }
      }
      // V93 D5: the plaza cobbles are repainted as irregular stones,
      // not the two-tone checkerboard the base cells draw. Dark
      // mortar first, then stones in 3 grey tones in one of 4
      // deterministic layouts, so no two neighbours share a layout
      // and the grid never repeats. One layout in four carries a
      // varied crack.
      // V108 COBBLE EDGES: edge and corner cells (index 10-15)
      // used to keep their base art, a beige square grid that read
      // as bathroom tile around the whole plaza, sharply different
      // from the grey irregular stone inside. They now take the
      // same stone repaint as the interior, with a neighbour-colour
      // fringe on each grass, dirt or sand facing side, so the
      // plaza border stays finished in stone, not tile. The moss
      // overlay below still draws on top.
      if (mapId === 'saltquay' && ch === 'P' && (t.index <= 2 || (t.index >= 10 && t.index <= 15))) {
        // V127 B-01: the three V108 tones sat within ~20 RGB of
        // each other, all gray-blue, so the plaza read as one flat
        // monotone slab (before-shot plaza std 16). Five tones now,
        // spread across pale, mid, dark slate, warm tan and a moss
        // accent, with a darker mortar bed and stronger stone
        // shading, so the plaza reads as laid cobblestones.
        // Round 2: the first five tones still measured std 17 in
        // the evening after-shot, the dusk tint crushing the
        // spread to mud. The tones go wider (pale #e2e5e8 to dark
        // #4e5158, a ~150-point spread), the mortar drops to
        // #2c2e33, and the per-stone highlight/shadow strengthen,
        // so the spread survives the tint.
        /* V167 COBBLES (audit part02 #1): the 4 huge slabs in
         * pale/dark-slate/tan with near-black mortar read as a
         * checkerboard bathroom tile. Now 9-12 smaller stones in
         * one warm-grey family with a narrow value spread, 1px
         * mid-grey mortar, dark slate a rare accent. The compass
         * rose stays the only high-contrast paving feature. */
        var cbV = (tx * 3 + ty * 5 + ((tx * ty) % 7)) % 4;
        var cbTones = ['#c9c4b8', '#b8b2a4', '#d2ccbe', '#c0b498', '#8a8578'];
        ctx.fillStyle = '#7d786c';
        ctx.fillRect(sx, sy, TILE, TILE);
        var cbStones = [
          [[0, 0, 5, 4, 0], [6, 0, 5, 4, 1], [12, 0, 4, 4, 2], [0, 5, 4, 5, 2], [5, 5, 6, 5, 0], [12, 5, 4, 5, 1], [0, 11, 6, 5, 1], [7, 11, 4, 5, 2], [12, 11, 4, 5, 0]],
          [[0, 0, 4, 5, 1], [5, 0, 6, 5, 2], [12, 0, 4, 5, 0], [0, 6, 6, 4, 0], [7, 6, 4, 4, 1], [12, 6, 4, 4, 2], [0, 11, 5, 5, 2], [6, 11, 5, 5, 1], [12, 11, 4, 5, 0]],
          [[0, 0, 6, 4, 2], [7, 0, 4, 4, 0], [12, 0, 4, 4, 1], [0, 5, 5, 6, 1], [6, 5, 5, 6, 2], [12, 5, 4, 6, 0], [0, 12, 4, 4, 0], [5, 12, 6, 4, 1], [12, 12, 4, 4, 2]],
          [[0, 0, 5, 5, 0], [6, 0, 5, 5, 2], [12, 0, 4, 5, 1], [0, 6, 4, 4, 1], [5, 6, 7, 4, 0], [13, 6, 3, 4, 2], [0, 11, 6, 5, 2], [7, 11, 4, 5, 0], [12, 11, 4, 5, 1]]
        ][cbV];
        for (var cbI = 0; cbI < cbStones.length; cbI++) {
          var cbS = cbStones[cbI];
          /* V167: dark slate accent only on a sparse hash, the
           * rest cycle the four close warm greys; highlight and
           * shade soften so stones sit flat in the ground plane. */
          ctx.fillStyle = ((tx * 7 + ty * 11 + cbI * 3) % 13 === 0) ? cbTones[4] : cbTones[(cbS[4] + cbV) % 4];
          /* V226 COBBLES: chamfered stone corners back to
           * mortar and a per-tile course jog, so mortar joints
           * stop aligning into slab ruler lines across the
           * plaza; rounded FFTA/Pokemon paving read. */
          var cbJog = ((tx + ty) % 2 === 0) ? 0 : 1;
          var cbY = cbS[1] + (cbS[1] > 0 && cbS[1] < 11 ? cbJog : 0);
          var cbH = cbS[3] - (cbS[1] > 0 && cbS[1] < 11 ? cbJog : 0);
          ctx.fillRect(sx + cbS[0] + 1, sy + cbY, cbS[2] - 2, cbH);
          ctx.fillRect(sx + cbS[0], sy + cbY + 1, cbS[2], cbH - 2);
          ctx.fillStyle = 'rgba(255,255,255,0.16)';
          ctx.fillRect(sx + cbS[0] + 1, sy + cbY, cbS[2] - 2, 1);
          ctx.fillStyle = 'rgba(0,0,0,0.14)';
          ctx.fillRect(sx + cbS[0] + 1, sy + cbY + cbH - 1, cbS[2] - 2, 1);
        }
        // Moss accent: one tile in six carries a mossy flag, so a
        // worn green stone breaks the gray run without tiling.
        // Round 2: the moss deepens so it survives the dusk tint.
        if ((tx * 5 + ty * 7) % 6 === 0) {
          ctx.fillStyle = '#6d7a4a';
          ctx.fillRect(sx + 3 + ((tx + ty) % 3) * 3, sy + 4 + ((tx * 2 + ty) % 3) * 3, 4, 3);
          ctx.fillStyle = '#4a5a30';
          ctx.fillRect(sx + 4 + ((tx + ty) % 3) * 3, sy + 6 + ((tx * 2 + ty) % 3) * 3, 2, 1);
        }
        if (cbV === 2) {
          ctx.fillStyle = '#3a3b40';
          ctx.fillRect(sx + 3, sy + 7, 1, 3);
          ctx.fillRect(sx + 4, sy + 10, 1, 3);
          ctx.fillRect(sx + 3, sy + 13, 1, 2);
        }
        // V108 COBBLE EDGES (fringe): on edge and corner cells only,
        // a 3px fringe in the neighbour colour on each side facing
        // grass, dirt or sand, with a 1px jog so the fringe never
        // runs as a straight ruler line. The fringe is the finish:
        // without it the stone would cut straight into the verge.
        if (t.index >= 10) {
          var cbEdge = function (c) { return c === ',' || c === 'g' || c === '.' || c === 'a'; };
          var cbFringeCol = function (c) {
            return (c === '.') ? '#aa8052' : (c === 'a') ? '#e2d2a0' : '#53a44e';
          };
          var cbN = [tileAt(m, tx, ty - 1), tileAt(m, tx, ty + 1), tileAt(m, tx - 1, ty), tileAt(m, tx + 1, ty)];
          var cbJog = 3 + ((tx * 3 + ty * 5) % 8);
          var cbSide, cbCol;
          for (cbSide = 0; cbSide < 4; cbSide++) {
            if (!cbEdge(cbN[cbSide])) continue;
            cbCol = cbFringeCol(cbN[cbSide]);
            ctx.fillStyle = cbCol;
            if (cbSide === 0) { ctx.fillRect(sx, sy, TILE, 3); ctx.fillRect(sx + cbJog, sy + 3, 2, 1); }
            else if (cbSide === 1) { ctx.fillRect(sx, sy + 13, TILE, 3); ctx.fillRect(sx + cbJog, sy + 12, 2, 1); }
            else if (cbSide === 2) { ctx.fillRect(sx, sy, 3, TILE); ctx.fillRect(sx + 3, sy + cbJog, 1, 2); }
            else { ctx.fillRect(sx + 13, sy, 3, TILE); ctx.fillRect(sx + 12, sy + cbJog, 1, 2); }
          }
        }
      }
      if (mapId === 'saltquay' && ch === 'P') {
        if (tileHash(tx, ty) === 5) {
          ctx.fillStyle = 'rgba(70,140,70,0.8)';
          ctx.fillRect(sx + 3, sy + 7, 2, 2); ctx.fillRect(sx + 12, sy + 11, 2, 2);
        } else if (tileHash(tx, ty) === 6) {
          ctx.fillStyle = 'rgba(70,140,70,0.8)';
          ctx.fillRect(sx + 8, sy + 4, 2, 2);
        }
      }
      if (mapId === 'saltquay' && ch === '.') {
        if (tileHash(tx, ty) === 2) {
          ctx.fillStyle = '#c8bda8';
          ctx.fillRect(sx + 6, sy + 9, 2, 2);
        } else if (tileHash(tx, ty) === 8) {
          ctx.fillStyle = '#6e5a40';
          ctx.fillRect(sx + 11, sy + 5, 2, 2);
        }
      }
      // V96 NIT-01: the V93 three-tone repaint still read as a
      // checkerboard. Every tile took a flat fill of one of three
      // tones, so the 16px tile edges themselves formed the grid,
      // however irregular the assignment key was (the v95 shot
      // proves it: light/dark squares alternate across the open
      // field). The V89 ICE fix proved the cure on the Dreamrest
      // pond: no tone ever changes at a tile seam. The meadow now
      // takes ONE base tone on every tile, and all variation lives
      // inside tiles: a 6x4 patch of a second tone on one tile in
      // seven, blade clusters on every tile, a rare flower. The
      // three tones still show, but never as whole tiles, so the
      // grid is gone. Keyed by position, never random.
      if (mapId === 'gatehollow' && ch === ',') {
        var grTones = ['#56a850', '#4c9a4c', '#62b45e'];
        ctx.fillStyle = grTones[0];
        ctx.fillRect(sx, sy, TILE, TILE);
        if ((tx * 5 + ty * 3) % 7 === 0) {
          ctx.fillStyle = grTones[1 + ((tx * 3 + ty * 5) % 2)];
          ctx.fillRect(sx + 2 + ((tx + ty) % 3) * 3, sy + 3 + ((tx * 2 + ty) % 2) * 4, 6, 4);
        }
        var grB1 = 2 + ((tx * 3 + ty) % 9);
        var grB2 = 3 + ((tx + ty * 2) % 8);
        var grB3 = 2 + ((tx * 5 + ty * 3) % 9);
        ctx.fillStyle = '#3f8f3e';
        ctx.fillRect(sx + grB1, sy + grB2, 1, 3);
        ctx.fillRect(sx + grB1 + 2, sy + grB2 + 1, 1, 3);
        ctx.fillRect(sx + grB3, sy + 10 - ((tx + ty) % 3), 1, 3);
        ctx.fillStyle = '#7cc47a';
        ctx.fillRect(sx + grB1 + 1, sy + grB2, 1, 2);
        ctx.fillRect(sx + grB3 + 2, sy + 11 - ((tx + ty) % 3), 1, 2);
        ctx.fillRect(sx + 12 - ((tx * 2 + ty) % 4), sy + 4 + ((tx + ty) % 5), 1, 3);
        // V96 NIT-01: a second blade row, so the uniform base still
        // carries texture. Same inks as the first row, fresh keys.
        ctx.fillStyle = '#3f8f3e';
        ctx.fillRect(sx + 2 + ((tx * 7 + ty * 3) % 10), sy + 2 + ((tx + ty * 5) % 9), 1, 3);
        ctx.fillRect(sx + 9 + ((tx * 2 + ty) % 5), sy + 6 + ((tx * 3 + ty * 2) % 6), 1, 3);
        ctx.fillStyle = '#7cc47a';
        ctx.fillRect(sx + 3 + ((tx * 7 + ty * 3) % 10), sy + 2 + ((tx + ty * 5) % 9), 1, 2);
        if ((tx * 3 + ty * 5) % 7 === 0) {
          ctx.fillStyle = '#f5f0dc';
          ctx.fillRect(sx + 4 + ((tx + ty) % 6), sy + 6, 2, 2);
          ctx.fillStyle = '#f0dc50';
          ctx.fillRect(sx + 5 + ((tx + ty) % 6), sy + 7, 1, 1);
        }
      }
      // V93 D6: the Gatehollow path edge gets a half-grass
      // transition tile: the grass-facing half of an edge tile is
      // grass with blades, so the path blends into the meadow
      // instead of cutting it with a straight dirt edge. The V55
      // tufts and bites below still draw on top.
      if (mapId === 'gatehollow' && ch === '.') {
        var pgIdx = pathTileIndex(m, tx, ty, false);
        if (pgIdx >= 5 && pgIdx <= 12) {
          var pgU = isGrassChar(tileAt(m, tx, ty - 1));
          var pgD = isGrassChar(tileAt(m, tx, ty + 1));
          var pgL = isGrassChar(tileAt(m, tx - 1, ty));
          var pgR = isGrassChar(tileAt(m, tx + 1, ty));
          ctx.fillStyle = '#56a850';
          if (pgU) ctx.fillRect(sx, sy, TILE, 7);
          if (pgD) ctx.fillRect(sx, sy + 9, TILE, 7);
          if (pgL) ctx.fillRect(sx, sy, 7, TILE);
          if (pgR) ctx.fillRect(sx + 9, sy, 7, TILE);
          ctx.fillStyle = '#3f8f3e';
          if (pgU) { ctx.fillRect(sx + 3 + ((tx * 3) % 8), sy + 3, 1, 3); ctx.fillRect(sx + 10 - ((ty * 2) % 5), sy + 4, 1, 3); }
          if (pgD) { ctx.fillRect(sx + 4 + ((tx * 2) % 7), sy + 11, 1, 3); ctx.fillRect(sx + 11 - ((ty * 3) % 5), sy + 12, 1, 3); }
          if (pgL) { ctx.fillRect(sx + 3, sy + 3 + ((ty * 3) % 8), 1, 3); ctx.fillRect(sx + 4, sy + 10 - ((tx * 2) % 5), 1, 3); }
          if (pgR) { ctx.fillRect(sx + 11, sy + 4 + ((ty * 2) % 7), 1, 3); ctx.fillRect(sx + 12, sy + 11 - ((tx * 3) % 5), 1, 3); }
        }
      }
      if (INTERIOR_MAPS[mapId] && ch === '.') {
        if (tileHash(tx, ty) === 2) {
          ctx.fillStyle = 'rgba(60,40,20,0.5)';
          ctx.fillRect(sx + 7, sy + 4, 2, 3);
        } else if (tileHash(tx, ty) === 5) {
          ctx.fillStyle = 'rgba(255,255,255,0.06)';
          ctx.fillRect(sx + 4, sy + 5, 8, 2);
        } else if (tileHash(tx, ty) === 8) {
          ctx.fillStyle = 'rgba(0,0,0,0.10)';
          ctx.fillRect(sx + 11, sy + 10, 2, 2);
        }
      }
      // V25 GROUNDED DECOR OVERLAYS: for the tiles dirtDecorGround
      // moved onto a ground tile, paint the decor back on top, so
      // the lamp, flower bed, crate and barrel read as standing on
      // dirt or boardwalk instead of on a grass square. The shapes
      // copy the sqDecor cells they replace (lamp head and post,
      // planter box and flowers, crate X brace, barrel bands), so
      // the decor itself looks the same and only its background
      // changes. The crate or barrel variant follows the same hash
      // rule as the Saltquay C cell: 2 crate, 3 barrel, 14 basket,
      // 15 barrel. The harbor lamp gets a plank foot under its
      // base, so it stands on the boardwalk, not in the water.
      if (dirtDecorGround(mapId, m, ch, tx, ty)) {
        if (ch === 'L') {
          if (tileAt(m, tx, ty + 1) === '~') {
            ctx.fillStyle = '#a8763e';
            ctx.fillRect(sx + 4, sy + 11, 8, 4);
            ctx.fillStyle = '#5d3a1a';
            ctx.fillRect(sx + 4, sy + 12, 8, 1);
            ctx.fillRect(sx + 4, sy + 14, 8, 1);
          }
          // V94 D17: the old lamp was a 2px black post under a yellow
          // square, an exclamation mark at play scale. The new lamp
          // is a wider post with a lantern head, a warm glow halo,
          // and a light pool on the ground tile, so it reads as a
          // street lamp. Order: pool first (the base sits on it),
          // then post, base, lantern, halo last so the glow tints
          // the head. Dreamrest keeps its snow art cell; the same
          // lamp is repainted into tile_snow_harbor.png cell 14.
          ctx.fillStyle = 'rgba(255,214,90,0.30)';
          ctx.fillRect(sx + 2, sy + 14, 12, 2);
          ctx.fillStyle = 'rgba(255,214,90,0.18)';
          ctx.fillRect(sx + 4, sy + 13, 8, 1);
          ctx.fillStyle = '#2a2f38';
          ctx.fillRect(sx + 7, sy + 7, 3, 6);
          ctx.fillStyle = '#4a5260';
          ctx.fillRect(sx + 9, sy + 7, 1, 6);
          ctx.fillStyle = '#8a93a5';
          ctx.fillRect(sx + 4, sy + 13, 8, 3);
          ctx.fillStyle = '#5d6b7d';
          ctx.fillRect(sx + 4, sy + 15, 8, 1);
          ctx.fillStyle = '#20242a';
          ctx.fillRect(sx + 6, sy + 1, 4, 1);
          ctx.fillRect(sx + 4, sy + 2, 8, 1);
          ctx.fillStyle = '#ffd65a';
          ctx.fillRect(sx + 5, sy + 3, 6, 4);
          ctx.fillStyle = '#20242a';
          ctx.fillRect(sx + 7, sy + 3, 1, 4);
          ctx.fillRect(sx + 9, sy + 3, 1, 4);
          ctx.fillRect(sx + 2, sy + 4, 2, 1);
          ctx.fillRect(sx + 12, sy + 4, 2, 1);
          ctx.fillStyle = 'rgba(255,214,90,0.16)';
          ctx.fillRect(sx + 1, sy, 14, 8);
        } else if (ch === 'F') {
          ctx.fillStyle = '#2e783c';
          ctx.fillRect(sx + 4, sy + 5, 1, 3);
          ctx.fillRect(sx + 8, sy + 4, 1, 4);
          ctx.fillRect(sx + 11, sy + 5, 1, 3);
          ctx.fillStyle = '#e63c3c';
          ctx.fillRect(sx + 3, sy + 4, 3, 2);
          ctx.fillStyle = '#f0dc50';
          ctx.fillRect(sx + 7, sy + 3, 3, 2);
          ctx.fillStyle = '#f5f0dc';
          ctx.fillRect(sx + 11, sy + 4, 2, 2);
          ctx.fillStyle = '#e678c8';
          ctx.fillRect(sx + 5, sy + 6, 2, 2);
          // V55 OVERWORLD: a second row of heads (red, white) and
          // a leaf, so the bed reads as a flower bed at play scale
          // instead of a bare brown dirt tile with a few dots. The
          // planter box and dirt base below are unchanged.
          ctx.fillStyle = '#e63c3c';
          ctx.fillRect(sx + 12, sy + 4, 2, 2);
          ctx.fillStyle = '#2e783c';
          ctx.fillRect(sx + 13, sy + 6, 1, 2);
          ctx.fillStyle = '#f5f0dc';
          ctx.fillRect(sx + 9, sy + 6, 2, 2);
          ctx.fillStyle = '#2e783c';
          ctx.fillRect(sx + 2, sy + 6, 2, 1);
          ctx.fillStyle = '#7a5228';
          ctx.fillRect(sx + 2, sy + 8, 12, 2);
          ctx.fillStyle = '#5a3e26';
          ctx.fillRect(sx + 2, sy + 10, 12, 4);
          ctx.fillStyle = '#3a2a18';
          ctx.fillRect(sx + 3, sy + 10, 10, 1);
          ctx.fillStyle = '#2e1e10';
          ctx.fillRect(sx + 2, sy + 13, 12, 1);
        } else if (ch === 'C') {
          var cHash = tileHash(tx, ty);
          var cCell = cHash < 4 ? 2 : cHash < 7 ? 3 : cHash < 9 ? 14 : 15;
          if (cCell === 2) {
            ctx.fillStyle = '#a8763e';
            ctx.fillRect(sx + 3, sy + 3, 10, 10);
            ctx.fillStyle = '#7a5228';
            ctx.fillRect(sx + 3, sy + 3, 10, 1);
            ctx.fillRect(sx + 3, sy + 12, 10, 1);
            ctx.fillRect(sx + 3, sy + 3, 1, 10);
            ctx.fillRect(sx + 12, sy + 3, 1, 10);
            ctx.fillRect(sx + 4, sy + 4, 2, 2);
            ctx.fillRect(sx + 6, sy + 6, 2, 2);
            ctx.fillRect(sx + 8, sy + 8, 2, 2);
            ctx.fillRect(sx + 10, sy + 10, 2, 2);
            ctx.fillRect(sx + 10, sy + 4, 2, 2);
            ctx.fillRect(sx + 8, sy + 6, 2, 2);
            ctx.fillRect(sx + 6, sy + 8, 2, 2);
            ctx.fillRect(sx + 4, sy + 10, 2, 2);
          } else if (cCell === 14) {
            ctx.fillStyle = '#a8763e';
            ctx.fillRect(sx + 3, sy + 4, 10, 9);
            ctx.fillStyle = '#7a5228';
            ctx.fillRect(sx + 3, sy + 4, 10, 1);
            ctx.fillRect(sx + 3, sy + 12, 10, 1);
            ctx.fillRect(sx + 5, sy + 4, 1, 9);
            ctx.fillRect(sx + 8, sy + 4, 1, 9);
            ctx.fillRect(sx + 11, sy + 4, 1, 9);
          } else {
            ctx.fillStyle = '#a8763e';
            ctx.fillRect(sx + 4, sy + 3, 8, 11);
            ctx.fillStyle = '#7a5228';
            ctx.fillRect(sx + 4, sy + 3, 1, 11);
            ctx.fillRect(sx + 11, sy + 3, 1, 11);
            ctx.fillStyle = '#c8a06a';
            ctx.fillRect(sx + 5, sy + 3, 6, 2);
            ctx.fillStyle = '#3a3a4a';
            ctx.fillRect(sx + 4, sy + 5, 8, 1);
            ctx.fillRect(sx + 4, sy + 11, 8, 1);
          }
        }
      }
      // V32 FOUNDATION: a ground tile directly below a building wall row
      // gets a stone foundation strip, a ground shadow, and a lighter
      // doorstep under the door column, so houses sit on the ground
      // instead of pasted on grass.
      if (!INTERIOR_MAPS[mapId] && (ch === ',' || ch === '.' || ch === 'P')) {
        var abCh = tileAt(m, tx, ty - 1);
        if (abCh === 'H' || abCh === 'G' || abCh === 'B' || abCh === 'M') {
          var abp = buildingBlockPos(m, abCh, tx, ty - 1);
          if (abp.row === 1) {
            ctx.fillStyle = '#b8a888';
            ctx.fillRect(sx, sy, TILE, 3);
            ctx.fillStyle = 'rgba(0,0,0,0.25)';
            ctx.fillRect(sx, sy + 3, TILE, 1);
            ctx.fillRect(sx, sy + 13, TILE, 2);
            // V93 D4: a soft drop shadow on the ground just south
            // of the building, so the footprint sits on the ground
            // instead of floating on it. Runs under the whole wall
            // row, on grass, dirt and plaza cobble alike.
            ctx.fillStyle = 'rgba(0,0,0,0.18)';
            ctx.fillRect(sx, sy + 4, TILE, 3);
            ctx.fillStyle = 'rgba(0,0,0,0.10)';
            ctx.fillRect(sx, sy + 7, TILE, 2);
            if (abp.col === 1) {
              ctx.fillStyle = '#d8c8a0';
              ctx.fillRect(sx + 3, sy, 10, 3);
            }
          }
        }
      }
      // V32 COBBLE SIDE FRINGE: a plain cobble with grass, dirt or sand
      // on one side only (cobbleTileIndex has no left/right edge cell)
      // gets a 3px procedural fringe in the neighbour colour.
      if (mapId === 'saltquay' && ch === 'P' && t.index <= 2) {
        var nU = tileAt(m, tx, ty - 1), nD = tileAt(m, tx, ty + 1);
        var nL = tileAt(m, tx - 1, ty), nR = tileAt(m, tx + 1, ty);
        var isEdge = function (c) { return c === ',' || c === 'g' || c === '.' || c === 'a'; };
        var fringeCol = function (c) {
          return (c === '.') ? '#aa8052' : (c === 'a') ? '#e2d2a0' : '#53a44e';
        };
        if (!isEdge(nU) && !isEdge(nD) && isEdge(nL) !== isEdge(nR)) {
          var fc = fringeCol(isEdge(nL) ? nL : nR);
          ctx.fillStyle = fc;
          if (isEdge(nL)) {
            ctx.fillRect(sx, sy, 3, TILE);
            if ((tileHash(tx, ty) % 2) === 0) ctx.fillRect(sx + 3, sy + 4, 1, 8);
          } else {
            ctx.fillRect(sx + TILE - 3, sy, 3, TILE);
            if ((tileHash(tx, ty) % 2) === 0) ctx.fillRect(sx + TILE - 4, sy + 4, 1, 8);
          }
        }
      }
      /* V127 NIT 7 COMPASS ROSE: the V119 diamond plus post still
       * read as a small diamond road sign on a stick. A rose
       * inlaid in a plaza has no post and no single diamond: it is
       * an 8-point star flat in the stone. The post is gone. Each
       * of the four junction tiles paints its quarter of one
       * star, clipped to its own tile: long north/south points in
       * gold, long east/west points in deep blue, short diagonal
       * points alternating pale gold and pale blue, a dark rim
       * around every point, a dark ring and a gold-centred hub.
       * PLACEMENT MATTERS (as V119): this block must sit AFTER
       * the V108 cobble repaint above, which fills the whole tile
       * opaque on 'P' tiles and would cover the rose if the rose
       * drew first. Paint only; the Saltquay arrival trigger at
       * (10,7) is untouched. */
      if (mapId === 'saltquay') {
        var roseQ = (tx === 7 && ty === 6) ? 0 : (tx === 8 && ty === 6) ? 1 : (tx === 7 && ty === 7) ? 2 : (tx === 8 && ty === 7) ? 3 : -1;
        if (roseQ >= 0) {
          var rJx = (roseQ % 2 === 0) ? sx + 16 : sx;
          var rJy = (roseQ < 2) ? sy + 16 : sy;
          ctx.save();
          ctx.beginPath();
          ctx.rect(sx, sy, TILE, TILE);
          ctx.clip();
          // One star point: a triangle from the junction, drawn
          // first oversized in dark for the rim, then in color.
          var roseTri = function (ax, ay, bx, by, color) {
            ctx.fillStyle = '#3a2c14';
            ctx.beginPath();
            ctx.moveTo(rJx, rJy);
            ctx.lineTo(rJx + (ax - rJx) * 1.18, rJy + (ay - rJy) * 1.18);
            ctx.lineTo(rJx + (bx - rJx) * 1.18, rJy + (by - rJy) * 1.18);
            ctx.closePath(); ctx.fill();
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(rJx, rJy);
            ctx.lineTo(ax, ay);
            ctx.lineTo(bx, by);
            ctx.closePath(); ctx.fill();
          };
          // Long points: north/south gold, east/west deep blue.
          roseTri(rJx - 3, rJy - 13, rJx + 3, rJy - 13, '#e8c85a');
          roseTri(rJx - 3, rJy + 13, rJx + 3, rJy + 13, '#e8c85a');
          roseTri(rJx + 13, rJy - 3, rJx + 13, rJy + 3, '#2f6fb8');
          roseTri(rJx - 13, rJy - 3, rJx - 13, rJy + 3, '#2f6fb8');
          // Short diagonal points, alternating pale gold/blue.
          roseTri(rJx + 2, rJy - 8, rJx + 8, rJy - 2, '#f0dc50');
          roseTri(rJx - 2, rJy - 8, rJx - 8, rJy - 2, '#7fb0dd');
          roseTri(rJx + 2, rJy + 8, rJx + 8, rJy + 2, '#7fb0dd');
          roseTri(rJx - 2, rJy + 8, rJx - 8, rJy + 2, '#f0dc50');
          // Inlay ring and hub.
          ctx.strokeStyle = 'rgba(58,44,20,0.65)';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(rJx, rJy, 13, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#1a3a5c';
          ctx.beginPath(); ctx.arc(rJx, rJy, 3, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#e8c85a';
          ctx.beginPath(); ctx.arc(rJx, rJy, 1, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      }
      /* V127 NIT 9 NORTH BORDER: the Saltquay north edge (row 0) is
       * a stone town wall, and it rendered as one flat dark band
       * with no variation along its length. The plain wall tiles
       * (sqDecor 4) now carry merlons, ivy drips and tree canopies
       * peeking over the top, so the band reads as a lived-in wall
       * with trees behind it, not a flat strip. The gate arch
       * tiles (x9-10, sqDecor 5) are untouched. Paint only. */
      if (mapId === 'saltquay' && ch === '#' && ty === 0 && t.index === 4) {
        ctx.fillStyle = (tx % 3 === 0) ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(sx, sy, TILE, TILE);
        // V150 MERLONS: the v127 merlons were 3px of mid grey on
        // grey stone and never read at play scale. They now stand
        // 5px tall with a pale cap and a dark shadow line, and the
        // gaps between them are cut dark, so the north wall reads
        // as a crenellated town wall. Ivy drops below the caps.
        if (tx % 2 === 0) {
          ctx.fillStyle = '#2e3138';
          ctx.fillRect(sx, sy, 2, 5);
          ctx.fillRect(sx + 7, sy, 3, 5);
          ctx.fillRect(sx + 14, sy, 2, 5);
          ctx.fillStyle = '#aab0b8';
          ctx.fillRect(sx + 2, sy, 5, 5);
          ctx.fillRect(sx + 10, sy, 4, 5);
          ctx.fillStyle = '#e8ecf0';
          ctx.fillRect(sx + 2, sy, 5, 1);
          ctx.fillRect(sx + 10, sy, 4, 1);
          ctx.fillStyle = '#5d636a';
          ctx.fillRect(sx + 2, sy + 5, 5, 1);
          ctx.fillRect(sx + 10, sy + 5, 4, 1);
        } else {
          ctx.fillStyle = '#2e3138';
          ctx.fillRect(sx, sy, TILE, 4);
          ctx.fillStyle = '#aab0b8';
          ctx.fillRect(sx + 5, sy, 6, 4);
          ctx.fillStyle = '#e8ecf0';
          ctx.fillRect(sx + 5, sy, 6, 1);
          ctx.fillStyle = '#5d636a';
          ctx.fillRect(sx + 5, sy + 4, 6, 1);
        }
        if (tx % 3 === 1) {
          ctx.fillStyle = '#3f8f3e';
          ctx.fillRect(sx + 3, sy + 6, 2, 5);
          ctx.fillRect(sx + 11, sy + 7, 2, 4);
          ctx.fillStyle = '#5cb85c';
          ctx.fillRect(sx + 3, sy + 6, 1, 3);
          ctx.fillRect(sx + 11, sy + 7, 1, 2);
        }
        if (tx % 4 === 1) {
          ctx.fillStyle = '#2e7d32';
          ctx.fillRect(sx + 4, sy, 8, 2);
          ctx.fillRect(sx + 2, sy + 2, 12, 2);
          ctx.fillRect(sx + 3, sy + 4, 10, 2);
          ctx.fillStyle = '#5cb85c';
          ctx.fillRect(sx + 5, sy, 3, 1);
          ctx.fillRect(sx + 4, sy + 2, 2, 1);
        }
      }
      /* V130 SOUTH WALL: the row-14 sea wall under the harbor water
       * rendered as one flat gray stripe, the same cell (sqDecor 4)
       * as the north wall but with none of its variation. The sea
       * wall gets the waterline treatment instead: a wet dark band
       * along its top edge with foam dashes, per-tile stone tone
       * variation, and a few dark wet spots, so it reads as a wet
       * seawall, not a gray stripe. */
      if (mapId === 'saltquay' && ch === '#' && ty === 14 && t.index === 4) {
        ctx.fillStyle = (tx % 3 === 0) ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.10)';
        ctx.fillRect(sx, sy, TILE, TILE);
        var swD = 3 + ((tx * 3) % 3);
        ctx.fillStyle = '#3a3d44';
        ctx.fillRect(sx, sy, TILE, swD);
        ctx.fillStyle = '#a8c8ec';
        ctx.fillRect(sx + 1 + ((tx * 5) % 3) * 3, sy + 1, 3, 1);
        ctx.fillRect(sx + 9 + ((tx * 7) % 2) * 2, sy + swD - 1, 4, 1);
        if ((tx % 2) === 0) {
          ctx.fillStyle = 'rgba(40,42,48,0.6)';
          ctx.fillRect(sx + 4 + (tx % 3) * 3, sy + 9, 3, 2);
          ctx.fillRect(sx + 10 - (tx % 3) * 2, sy + 12, 2, 2);
        }
      }
      // V19 LETTER TABLE: the Home letter table at (14,5) draws as a
      // plain table cell, so a small white envelope with a V fold
      // and a red wax dot is painted on top of it.
      // V94 INTERIORS FIX: the table moved from mid-room (12,5)
      // to the east wall (14,5); the envelope moved with it.
      if (mapId === 'gatehollow_home' && tx === 14 && ty === 5) {
        ctx.fillStyle = '#f5f0dc';
        ctx.fillRect(sx + 3, sy + 6, 10, 6);
        ctx.strokeStyle = '#8a7a5a';
        ctx.lineWidth = 1;
        ctx.strokeRect(sx + 3.5, sy + 6.5, 9, 5);
        ctx.beginPath();
        ctx.moveTo(sx + 3, sy + 6); ctx.lineTo(sx + 8, sy + 10); ctx.lineTo(sx + 13, sy + 6);
        ctx.strokeStyle = '#b09a6a';
        ctx.stroke();
        ctx.fillStyle = '#a03028';
        ctx.fillRect(sx + 7, sy + 9, 2, 2);
      }
      // V19 STOVE KETTLE STEAM: two small steam puffs above the
      // cottage stove tile, so the kettle reads without new art.
      if (mapId === 'saltquay_cottage' && ch === 'K') {
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.beginPath(); ctx.arc(sx + 6, sy + 2, 1.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(sx + 10, sy + 1, 1.5, 0, Math.PI * 2); ctx.fill();
      }
      // V93 D9: 2-3 unique props per room, painted over furniture
      // that is already there, so each interior reads as its own
      // place instead of the same stamps in rows. Harbor House: a
      // ship's wheel on the north wall, fish on a drying rack,
      // cork floats on a net pile. Net-Mender Cottage: a twine
      // spool on the workbench, a rope coil on a crate, a hanging
      // net on the north wall. Gatehollow Home: a pillow on the
      // bed, fire glow in the hearth, coloured book spines on a
      // shelf. All position-keyed to tiles the V93 re-layout
      // guarantees; examine lines and solidity are untouched.
      if (mapId === 'harbor_house' && tx === 10 && ty === 1) {
        ctx.fillStyle = '#7a5230';
        ctx.fillRect(sx + 5, sy + 4, 6, 6);
        ctx.fillStyle = '#4a3018';
        ctx.fillRect(sx + 7, sy + 3, 2, 8);
        ctx.fillRect(sx + 3, sy + 6, 10, 2);
        ctx.fillStyle = '#d9a441';
        ctx.fillRect(sx + 7, sy + 6, 2, 2);
      }
      if (mapId === 'harbor_house' && ch === 'X' && tx === 11 && ty === 6) {
        ctx.fillStyle = '#c9ced4';
        ctx.fillRect(sx + 3, sy + 5, 5, 2);
        ctx.fillRect(sx + 9, sy + 9, 5, 2);
        ctx.fillStyle = '#5f636a';
        ctx.fillRect(sx + 3, sy + 5, 1, 2);
        ctx.fillRect(sx + 9, sy + 9, 1, 2);
        ctx.fillStyle = '#8a6a2a';
        ctx.fillRect(sx + 8, sy + 5, 1, 2);
      }
      if (mapId === 'harbor_house' && ch === 'N' && tx === 10 && ty === 3) {
        ctx.fillStyle = '#d8c090';
        ctx.fillRect(sx + 3, sy + 4, 2, 2);
        ctx.fillRect(sx + 8, sy + 7, 2, 2);
        ctx.fillRect(sx + 11, sy + 3, 2, 2);
      }
      if (mapId === 'saltquay_cottage' && ch === 'U' && tx === 7 && ty === 4) {
        ctx.fillStyle = '#8a6a2a';
        ctx.fillRect(sx + 6, sy + 4, 4, 6);
        ctx.fillStyle = '#d9a441';
        ctx.fillRect(sx + 6, sy + 5, 4, 2);
        ctx.fillRect(sx + 6, sy + 8, 4, 1);
        ctx.fillStyle = '#f5f0dc';
        ctx.fillRect(sx + 5, sy + 4, 1, 6);
        ctx.fillRect(sx + 10, sy + 4, 1, 6);
      }
      if (mapId === 'saltquay_cottage' && ch === 'D' && tx === 4 && ty === 5) {
        ctx.fillStyle = '#c8a06a';
        ctx.fillRect(sx + 5, sy + 5, 6, 1);
        ctx.fillRect(sx + 4, sy + 6, 8, 1);
        ctx.fillRect(sx + 4, sy + 8, 8, 1);
        ctx.fillRect(sx + 5, sy + 10, 6, 1);
        ctx.fillStyle = '#7a5230';
        ctx.fillRect(sx + 5, sy + 6, 1, 2);
        ctx.fillRect(sx + 10, sy + 6, 1, 2);
      }
      if (mapId === 'saltquay_cottage' && tx === 5 && ty === 1) {
        // V128 FIX 6: the V127 moss-green mesh was 1px lines on
        // cream wall, so at play scale it still read as a hollow
        // pale outline between the solid green pictures. The net
        // now fills the same gold frame solid green as its
        // neighbours, with the mesh lines drawn dark on top of
        // the fill and the hook above, so it reads as a solid
        // green square with netting texture, matching the sides.
        ctx.fillStyle = '#6a4a28';
        ctx.fillRect(sx + 7, sy + 1, 2, 3);
        ctx.fillStyle = '#8a6a2f';
        ctx.fillRect(sx + 3, sy + 2, 10, 8);
        ctx.fillStyle = '#4a7a4a';
        ctx.fillRect(sx + 4, sy + 3, 8, 6);
        ctx.fillStyle = '#3a6a34';
        ctx.fillRect(sx + 4, sy + 5, 8, 1);
        ctx.fillRect(sx + 4, sy + 7, 8, 1);
        ctx.fillRect(sx + 6, sy + 3, 1, 6);
        ctx.fillRect(sx + 9, sy + 3, 1, 6);
        ctx.fillStyle = '#7cb56a';
        ctx.fillRect(sx + 5, sy + 6, 2, 1);
        ctx.fillRect(sx + 8, sy + 8, 2, 1);
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(sx + 5, sy + 4, 2, 2);
      }
      // V139-FB F3: the home bed (2,2)-(3,2) read as blue/white
      // shelving: the base cell paints one small pillow per tile
      // and the V93 overlay only touched (2,2), so the two tiles
      // never read as one piece of furniture. Both tiles now
      // paint as one double bed: dark headboard along the north
      // wall, two white pillows, blue blanket with a fold stripe
      // and tuft dots, wood footboard at the south edge. Same
      // mapId/ch/ty guard as the V93 block it replaces, so no
      // other room moves; drawTile is deterministic and the
      // upper layer re-draws through this same function.
      if (mapId === 'gatehollow_home' && ch === 'B' && ty === 2 && (tx === 2 || tx === 3)) {
        ctx.fillStyle = '#6a4a28';
        ctx.fillRect(sx, sy + 1, 16, 3);
        ctx.fillStyle = '#8a6a42';
        ctx.fillRect(sx, sy + 1, 16, 1);
        ctx.fillStyle = '#f5f0dc';
        ctx.fillRect(sx + 2, sy + 4, 12, 4);
        ctx.fillStyle = '#d8d0b8';
        ctx.fillRect(sx + 2, sy + 7, 12, 1);
        ctx.fillStyle = '#3a6ea5';
        ctx.fillRect(sx, sy + 8, 16, 6);
        ctx.fillStyle = '#5a8ec5';
        ctx.fillRect(sx, sy + 8, 16, 1);
        ctx.fillStyle = '#2a5a8a';
        ctx.fillRect(sx + 4, sy + 11, 2, 2);
        ctx.fillRect(sx + 10, sy + 11, 2, 2);
        ctx.fillStyle = '#7a5230';
        ctx.fillRect(sx, sy + 14, 16, 2);
        ctx.fillStyle = '#a8763e';
        ctx.fillRect(sx, sy + 14, 16, 1);
      }
      if (mapId === 'gatehollow_home' && ch === 'F' && tx === 17 && ty === 12) {
        ctx.fillStyle = 'rgba(230,120,40,0.85)';
        ctx.fillRect(sx + 6, sy + 7, 4, 5);
        ctx.fillStyle = '#ffd65a';
        ctx.fillRect(sx + 7, sy + 9, 2, 3);
        ctx.fillStyle = '#e67828';
        ctx.fillRect(sx + 5, sy + 11, 6, 1);
      }
      if (mapId === 'gatehollow_home' && ch === 'V' && tx === 14 && ty === 3) {
        ctx.fillStyle = '#a03028';
        ctx.fillRect(sx + 3, sy + 4, 2, 6);
        ctx.fillStyle = '#3a6ea5';
        ctx.fillRect(sx + 6, sy + 4, 2, 6);
        ctx.fillStyle = '#4a7a4a';
        ctx.fillRect(sx + 9, sy + 4, 2, 6);
        ctx.fillStyle = '#d9a441';
        ctx.fillRect(sx + 12, sy + 4, 2, 6);
      }
      // V97 INTERIORS: one signature feature per room on the north
      // wall row 1, visible in the spawn view, on tiles with no
      // timber post and no picture frame (tx 11 and 13 are clear
      // in all three rooms). Harbor House: an iron anchor, the
      // fisher's mark. Net-Mender Cottage: a hanging herb bundle
      // on a twine line. Gatehollow Home: a family crest banner
      // with a gold diamond. Paint only, wall tiles only.
      if (mapId === 'harbor_house' && tx === 13 && ty === 1) {
        ctx.fillStyle = '#3a3f45';
        ctx.fillRect(sx + 6, sy + 1, 4, 1);
        ctx.fillRect(sx + 6, sy + 2, 1, 1);
        ctx.fillRect(sx + 9, sy + 2, 1, 1);
        ctx.fillRect(sx + 7, sy + 3, 2, 6);
        ctx.fillRect(sx + 4, sy + 5, 8, 2);
        ctx.fillRect(sx + 3, sy + 8, 3, 2);
        ctx.fillRect(sx + 10, sy + 8, 3, 2);
        ctx.fillStyle = '#7a8288';
        ctx.fillRect(sx + 7, sy + 3, 1, 6);
      }
      if (mapId === 'saltquay_cottage' && tx === 11 && ty === 1) {
        ctx.fillStyle = '#8a6a2a';
        ctx.fillRect(sx + 2, sy + 2, 12, 1);
        ctx.fillStyle = '#d9a441';
        ctx.fillRect(sx + 4, sy + 2, 2, 1);
        ctx.fillRect(sx + 7, sy + 2, 2, 1);
        ctx.fillRect(sx + 11, sy + 2, 2, 1);
        ctx.fillStyle = '#3d6a38';
        ctx.fillRect(sx + 4, sy + 3, 2, 6);
        ctx.fillRect(sx + 7, sy + 3, 2, 7);
        ctx.fillRect(sx + 11, sy + 3, 2, 6);
        ctx.fillStyle = '#5a8a4a';
        ctx.fillRect(sx + 3, sy + 5, 4, 2);
        ctx.fillRect(sx + 6, sy + 6, 4, 2);
        ctx.fillRect(sx + 10, sy + 5, 4, 2);
      }
      if (mapId === 'gatehollow_home' && tx === 13 && ty === 1) {
        ctx.fillStyle = '#7a2a20';
        ctx.fillRect(sx + 4, sy + 2, 8, 9);
        ctx.fillStyle = '#d9a441';
        ctx.fillRect(sx + 4, sy + 2, 8, 1);
        ctx.fillRect(sx + 4, sy + 10, 8, 1);
        ctx.fillRect(sx + 4, sy + 2, 1, 9);
        ctx.fillRect(sx + 11, sy + 2, 1, 9);
        ctx.fillRect(sx + 7, sy + 4, 2, 2);
        ctx.fillRect(sx + 6, sy + 6, 4, 2);
        ctx.fillRect(sx + 7, sy + 8, 2, 2);
      }

      /* ================= V167 MAP GRAPHICS PASS =================
       * Paint only, keyed by mapId+char+coords. No map rows,
       * SOLID, spawns, exits, NPCs or navigation touched. This
       * block runs last in the tile pass, under sprites. */
      var v167Hash = (tx * 31 + ty * 17) % 12;
      /* DREAMREST part03 #3: snowfield blue shadow drifts at
       * tile scale, keyed on global position so drifts span
       * seams instead of tiling. */
      if (mapId === 'dreamrest' && ch === ',') {
        ctx.save();
        ctx.beginPath(); ctx.rect(sx, sy, TILE, TILE); ctx.clip();
        /* V206: evaluate drift in global coords on every tile so
         * it crosses seams and fades; gated 2x2 blocks checkerboarded. */
        ctx.fillStyle = 'rgba(140,175,215,0.11)';
        var drGx = (tx * 16) % 64, drGy = (ty * 16) % 48;
        ctx.beginPath();
        ctx.ellipse(sx + (24 - drGx), sy + (20 - drGy), 26, 9, -0.25, 0, Math.PI * 2);
        ctx.fill();
        if (v167Hash === 3) { ctx.fillStyle='rgba(255,255,255,0.8)'; ctx.fillRect(sx+5+(tx%5),sy+5,1,1); }
        ctx.restore();
      }
      /* GATEHOLLOW part03 fix5: subtle two-tone meadow patches
       * spanning seams (anti-checkerboard kept: one base below,
       * patches are translucent and global), stronger tuft and
       * flower clusters on a sparse key. */
      if (mapId === 'gatehollow' && ch === ',') {
        ctx.save();
        ctx.beginPath(); ctx.rect(sx, sy, TILE, TILE); ctx.clip();
        var ghGx = (tx * 16) % 80, ghGy = (ty * 16) % 64;
        if (ghGx < 48 && ghGy < 40) {
          ctx.fillStyle = 'rgba(46,120,52,0.30)';
          ctx.beginPath(); ctx.ellipse(sx + (30 - ghGx), sy + (24 - ghGy), 34, 16, 0.2, 0, Math.PI * 2); ctx.fill();
        }
        if (ghGx >= 32 && ghGy >= 24) {
          ctx.fillStyle = 'rgba(140,200,110,0.26)';
          ctx.beginPath(); ctx.ellipse(sx + (62 - ghGx), sy + (48 - ghGy), 30, 14, -0.15, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
        if (v167Hash === 2 || v167Hash === 7) {
          var ghFx = sx + 3 + ((tx * 5 + ty) % 8), ghFy = sy + 4 + ((tx + ty * 3) % 7);
          ctx.fillStyle = '#2e7d32';
          ctx.fillRect(ghFx, ghFy + 2, 1, 4); ctx.fillRect(ghFx + 3, ghFy + 3, 1, 3); ctx.fillRect(ghFx + 6, ghFy + 2, 1, 4);
          ctx.fillStyle = (v167Hash === 2) ? '#ffffff' : '#f7d54d';
          ctx.fillRect(ghFx - 1, ghFy, 3, 2); ctx.fillRect(ghFx + 5, ghFy, 3, 2);
          ctx.fillStyle = '#f2a0b5';
          ctx.fillRect(ghFx + 2, ghFy + 1, 3, 2);
        }
        if (v167Hash === 5) {
          ctx.fillStyle = '#2e7d32';
          ctx.fillRect(sx + 4, sy + 8, 1, 5); ctx.fillRect(sx + 6, sy + 7, 1, 6); ctx.fillRect(sx + 8, sy + 8, 1, 5);
          ctx.fillStyle = '#8fd07a';
          ctx.fillRect(sx + 5, sy + 8, 1, 4); ctx.fillRect(sx + 7, sy + 9, 1, 3);
        }
      }
      /* PILGRIM ROAD + CRAGFALL part04 fix4: quiet the meadow
       * with a soft desaturating wash so speckle stops shouting,
       * sparse flower only. Cragfall street tiles below repaint
       * over this. */
      if ((mapId === 'road' || mapId === 'cragfall') && ch === ',') {
        ctx.fillStyle = 'rgba(96,160,92,0.34)';
        ctx.fillRect(sx, sy, TILE, TILE);
        if (v167Hash === 4) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(sx + 5 + (tx % 4), sy + 6, 2, 2);
          ctx.fillStyle = '#f7d54d';
          ctx.fillRect(sx + 9, sy + 10, 2, 2);
        }
      }
      /* CRAGFALL part04 fix1: main street painted onto existing
       * walkable grass spine x8-10 rows 1-13, plaza x6-11 rows
       * 8-11 in front of the market. Door yards already dirt and
       * now connect to the spine. Greyer dirt/cobble recipe. */
      if (mapId === 'cragfall' && ch === ',' &&
          ((tx >= 8 && tx <= 10 && ty >= 1 && ty <= 13) ||
           (tx >= 6 && tx <= 11 && ty >= 8 && ty <= 11))) {
        ctx.fillStyle = ((tx + ty) % 2 === 0) ? '#b09a78' : '#a8906c';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = 'rgba(90,70,44,0.55)';
        ctx.fillRect(sx, sy + 7, TILE, 1);
        ctx.fillRect(sx + ((ty % 2) ? 7 : 3), sy, 1, 7);
        ctx.fillRect(sx + ((ty % 2) ? 3 : 11), sy + 8, 1, 8);
        ctx.fillStyle = 'rgba(255,244,214,0.35)';
        ctx.fillRect(sx + 2 + ((tx * 3 + ty) % 9), sy + 3, 3, 1);
        ctx.fillRect(sx + 4 + ((tx + ty * 2) % 7), sy + 11, 3, 1);
        ctx.fillStyle = 'rgba(70,54,32,0.5)';
        ctx.fillRect(sx + 3 + ((tx * 5 + ty) % 8), sy + 13, 2, 1);
        /* Grass fringe bites where street meets meadow. */
        ctx.fillStyle = '#4c9a4c';
        if (tileAt(m, tx - 1, ty) === ',' && !(tx - 1 >= 8 && tx - 1 <= 10) && !(tx - 1 >= 6 && tx - 1 <= 11 && ty >= 8 && ty <= 11)) {
          ctx.fillRect(sx, sy + 2 + ((ty * 3) % 8), 2, 4);
        }
        if (tileAt(m, tx + 1, ty) === ',' && !(tx + 1 >= 8 && tx + 1 <= 10) && !(tx + 1 >= 6 && tx + 1 <= 11 && ty >= 8 && ty <= 11)) {
          ctx.fillRect(sx + 14, sy + 4 + ((ty * 5) % 7), 2, 4);
        }
      }
      /* PILGRIM ROAD + CRAGFALL part04 fix4: bold tall grass.
       * Darker base than meadow, tall blade silhouettes breaking
       * the tile top edge, pale seed heads, so every encounter
       * patch outlines at a glance. */
      if ((mapId === 'road' || mapId === 'cragfall') && ch === 'g') {
        ctx.fillStyle = 'rgba(24,92,44,0.62)';
        ctx.fillRect(sx, sy + 6, TILE, 10);
        ctx.fillStyle = '#1e6b34';
        for (var gb = 0; gb < 5; gb++) {
          var gbx = sx + 1 + gb * 3 + ((tx + gb) % 2);
          var gbh = 9 + ((tx * 3 + ty + gb * 2) % 5);
          ctx.fillRect(gbx, sy + 16 - gbh, 2, gbh);
        }
        ctx.fillStyle = '#57a85a';
        for (var gb2 = 0; gb2 < 4; gb2++) {
          ctx.fillRect(sx + 3 + gb2 * 4, sy + 5 + ((ty + gb2) % 3), 1, 8);
        }
        ctx.fillStyle = '#e8d98a';
        ctx.fillRect(sx + 2 + (tx % 3), sy + 2, 2, 2);
        ctx.fillRect(sx + 8, sy + 1 + (ty % 3), 2, 2);
        ctx.fillRect(sx + 13, sy + 3, 2, 2);
      }
      /* PILGRIM ROAD part04 fix5: pond centre depth darker.
       * Centre tiles (15-16,7-8) deep blue-green heart with a
       * gloss streak; water ends darker than the meadow. */
      if (mapId === 'road' && ch === '~' && tx >= 15 && tx <= 16 && ty >= 7 && ty <= 8) {
        ctx.save();
        ctx.beginPath(); ctx.rect(sx, sy, TILE, TILE); ctx.clip();
        ctx.fillStyle = 'rgba(18,84,110,0.58)';
        ctx.beginPath();
        ctx.ellipse(sx + (256 - tx * 16), sy + (128 - ty * 16), 17, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(220,242,255,0.5)';
        ctx.fillRect(sx + 3 + ((tx + ty) % 4), sy + 4, 6, 1);
        ctx.fillRect(sx + 6, sy + 9, 4, 1);
        ctx.restore();
      }
      /* SALTQUAY part02 #3: boat sail stronger dark outline and
       * contrast against water/sky/quay. 2px ink hypotenuse,
       * mast and foot on upper sail (9,11), lower sail and jib
       * (9-10,12), dark hull waterline. Boat unmoved. */
      if (mapId === 'saltquay' && tx === 9 && ty === 11) {
        ctx.strokeStyle = '#1e242e';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(sx + 14, sy + 4); ctx.lineTo(sx + 1, sy + 15); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(sx + 15, sy + 4); ctx.lineTo(sx + 15, sy + 16); ctx.stroke();
        ctx.lineCap = 'butt';
        ctx.fillStyle = 'rgba(255,252,238,0.55)';
        ctx.fillRect(sx + 8, sy + 9, 5, 1);
        ctx.fillRect(sx + 5, sy + 12, 6, 1);
      }
      if (mapId === 'saltquay' && ch === '~' && ty === 12 && (tx === 9 || tx === 10)) {
        ctx.strokeStyle = '#1e242e';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        if (tx === 9) {
          ctx.beginPath(); ctx.moveTo(sx + 12, sy + 1); ctx.lineTo(sx + 3, sy + 9); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(sx + 3, sy + 10); ctx.lineTo(sx + 15, sy + 10); ctx.stroke();
        } else {
          ctx.beginPath(); ctx.moveTo(sx + 2, sy + 3); ctx.lineTo(sx + 8, sy + 9); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(sx + 2, sy + 10); ctx.lineTo(sx + 8, sy + 10); ctx.stroke();
        }
        ctx.lineCap = 'butt';
        ctx.fillStyle = '#241608';
        ctx.fillRect(sx, sy + 8, TILE, 1);
        ctx.fillStyle = 'rgba(240,250,255,0.85)';
        ctx.fillRect(sx + 1, sy + 15, 5, 1);
        ctx.fillRect(sx + 10, sy + 15, 4, 1);
      }

      /* ================= V171 SALTQUAY GRAPHICS =================
       * Audit part02 items 3-6, paint only, keyed by mapId +
       * char + coords, last in the tile pass under sprites.
       * No map rows, SOLID, spawns, exits, NPCs or navigation. */
      /* Item 6: verge desaturate wash over the baked white dot
       * grid, flower clusters instead of speckle, bold tall
       * grass (the v167 road/cragfall recipe Saltquay missed),
       * so encounter patches read darker and taller than lawn. */
      if (mapId === 'saltquay' && ch === ',') {
        ctx.fillStyle = 'rgba(96,160,92,0.24)';
        ctx.fillRect(sx, sy, TILE, TILE);
        if (v167Hash === 2) {
          ctx.fillStyle = '#2e7d32';
          ctx.fillRect(sx + 4, sy + 9, 1, 4); ctx.fillRect(sx + 7, sy + 10, 1, 3); ctx.fillRect(sx + 10, sy + 9, 1, 4);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(sx + 3, sy + 7, 3, 2); ctx.fillRect(sx + 9, sy + 7, 3, 2);
          ctx.fillStyle = '#f2a0b5';
          ctx.fillRect(sx + 6, sy + 8, 3, 2);
        }
        if (v167Hash === 7) {
          ctx.fillStyle = 'rgba(38,96,44,0.35)';
          ctx.beginPath(); ctx.ellipse(sx + 8, sy + 11, 7, 4, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#57a85a';
          ctx.fillRect(sx + 4, sy + 8, 2, 1); ctx.fillRect(sx + 9, sy + 7, 2, 1); ctx.fillRect(sx + 12, sy + 9, 2, 1);
        }
      }
      if (mapId === 'saltquay' && ch === 'g') {
        ctx.fillStyle = 'rgba(24,92,44,0.62)';
        ctx.fillRect(sx, sy + 6, TILE, 10);
        ctx.fillStyle = '#1e6b34';
        for (var v171gb = 0; v171gb < 5; v171gb++) {
          var v171gx = sx + 1 + v171gb * 3 + ((tx + v171gb) % 2);
          var v171gh = 9 + ((tx * 3 + ty + v171gb * 2) % 5);
          ctx.fillRect(v171gx, sy + 16 - v171gh, 2, v171gh);
        }
        ctx.fillStyle = '#57a85a';
        for (var v171gb2 = 0; v171gb2 < 4; v171gb2++) {
          ctx.fillRect(sx + 3 + v171gb2 * 4, sy + 5 + ((ty + v171gb2) % 3), 1, 8);
        }
        ctx.fillStyle = '#e8d98a';
        ctx.fillRect(sx + 2 + (tx % 3), sy + 2, 2, 2);
        ctx.fillRect(sx + 8, sy + 1 + (ty % 3), 2, 2);
        ctx.fillRect(sx + 13, sy + 3, 2, 2);
      }
      /* Item 3: boat landmark. Hull widened onto the solid
       * neighbour tiles (8,12) stern and (11,12) bow so the
       * hull silhouettes on blue water about 3 tiles wide;
       * quay walkway strip repainted across the bottom of the
       * walkable sail tiles (9,11)-(10,11) so feet land on
       * ground paint; pennant tapered; mooring rope to the
       * pier post; reflection and hull shadow strengthened. */
      if (mapId === 'saltquay' && ty === 12 && tx === 8) {
        ctx.fillStyle = '#241608';
        ctx.fillRect(sx + 9, sy + 8, 7, 1);
        ctx.fillStyle = '#e8d5a8';
        ctx.fillRect(sx + 10, sy + 9, 6, 1);
        ctx.fillStyle = '#5d3a1a';
        ctx.fillRect(sx + 10, sy + 10, 6, 4);
        ctx.fillRect(sx + 12, sy + 14, 4, 1);
        ctx.fillStyle = '#a8763e';
        ctx.fillRect(sx + 10, sy + 11, 6, 1);
        ctx.fillStyle = 'rgba(240,250,255,0.85)';
        ctx.fillRect(sx + 8, sy + 15, 5, 1);
      }
      if (mapId === 'saltquay' && ty === 12 && tx === 11) {
        ctx.fillStyle = '#241608';
        ctx.fillRect(sx, sy + 8, 8, 1);
        ctx.fillStyle = '#e8d5a8';
        ctx.fillRect(sx, sy + 9, 7, 1);
        ctx.fillStyle = '#5d3a1a';
        ctx.fillRect(sx, sy + 10, 7, 3);
        ctx.fillRect(sx, sy + 13, 5, 1);
        ctx.fillRect(sx, sy + 14, 3, 1);
        ctx.fillStyle = '#a8763e';
        ctx.fillRect(sx, sy + 11, 7, 1);
        ctx.fillStyle = 'rgba(240,250,255,0.85)';
        ctx.fillRect(sx + 2, sy + 15, 6, 1);
        /* Mooring rope: bow up to the pier post. */
        ctx.fillStyle = '#d8c090';
        ctx.fillRect(sx + 6, sy + 8, 2, 1); ctx.fillRect(sx + 8, sy + 6, 2, 1);
        ctx.fillRect(sx + 10, sy + 5, 2, 1); ctx.fillRect(sx + 12, sy + 3, 2, 1);
        ctx.fillStyle = '#4a3018';
        ctx.fillRect(sx + 6, sy + 9, 2, 1); ctx.fillRect(sx + 10, sy + 6, 2, 1);
      }
      if (mapId === 'saltquay' && ty === 11 && (tx === 9 || tx === 10)) {
        ctx.fillStyle = '#96683f';
        ctx.fillRect(sx, sy + 12, TILE, 4);
        ctx.fillStyle = '#7a5230';
        ctx.fillRect(sx, sy + 12, TILE, 1);
        ctx.fillStyle = '#4a2f16';
        ctx.fillRect(sx, sy + 15, TILE, 1);
        ctx.fillRect(sx + ((tx === 9) ? 5 : 10), sy + 12, 1, 4);
        ctx.fillStyle = 'rgba(255,244,214,0.3)';
        ctx.fillRect(sx + 2, sy + 13, 4, 1); ctx.fillRect(sx + 9, sy + 14, 4, 1);
      }
      if (mapId === 'saltquay' && tx === 9 && ty === 11) {
        /* Tapered pennant over the old red sign bar: dirt tone
         * clears the bar corners, stepped triangle flies east. */
        ctx.fillStyle = '#96683f';
        ctx.fillRect(sx + 5, sy, 11, 4);
        ctx.fillStyle = '#5a1010';
        ctx.fillRect(sx + 5, sy, 10, 1);
        ctx.fillStyle = '#d83838';
        ctx.fillRect(sx + 5, sy + 1, 9, 1);
        ctx.fillRect(sx + 5, sy + 2, 6, 1);
        ctx.fillRect(sx + 5, sy + 3, 3, 1);
      }
      if (mapId === 'saltquay' && ch === '~' && ty === 13 && (tx === 9 || tx === 10)) {
        ctx.fillStyle = 'rgba(10,40,80,0.35)';
        ctx.fillRect(sx, sy, TILE, 3);
        ctx.fillStyle = 'rgba(93,58,26,0.5)';
        ctx.fillRect(sx + ((tx === 9) ? 4 : 3), sy + 4, 3, 6);
        ctx.fillRect(sx + ((tx === 9) ? 11 : 8), sy + 5, 3, 5);
        if (tx === 9) {
          ctx.fillStyle = 'rgba(247,236,200,0.18)';
          ctx.fillRect(sx + 7, sy + 3, 4, 7);
        }
      }
      /* Item 4: south edge separation. Quay row darkened away
       * from sand, sand cooled pale, water deepens southward,
       * piers get vertical plank seams and side shadow, gantry
       * posts thickened, row 14 repainted dark wet rock so the
       * harbor stops reading as a canal with a kerb. */
      if (mapId === 'saltquay' && ch === '.' && ty === 11) {
        ctx.fillStyle = 'rgba(90,58,30,0.22)';
        ctx.fillRect(sx, sy, TILE, 12);
      }
      if (mapId === 'saltquay' && ch === 'a') {
        ctx.fillStyle = 'rgba(244,236,208,0.28)';
        ctx.fillRect(sx, sy, TILE, 11);
      }
      if (mapId === 'saltquay' && ch === '~' && ty === 12) {
        ctx.fillStyle = 'rgba(20,70,140,0.22)';
        ctx.fillRect(sx, sy + 5, TILE, 11);
      }
      if (mapId === 'saltquay' && ch === '~' && ty === 13) {
        ctx.fillStyle = 'rgba(8,44,104,0.34)';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = 'rgba(111,168,220,0.8)';
        ctx.fillRect(sx + 2 + ((tx * 3) % 5), sy + 9 + (tx % 4), 7, 1);
      }
      if (mapId === 'saltquay' && ch === 'w' && ty === 12 && tx !== 11) {
        ctx.fillStyle = '#6e4520';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = '#3a2410';
        ctx.fillRect(sx + 3, sy, 1, TILE); ctx.fillRect(sx + 7, sy, 1, TILE); ctx.fillRect(sx + 11, sy, 1, TILE);
        ctx.fillStyle = '#a8763e';
        ctx.fillRect(sx + 4, sy, 1, TILE); ctx.fillRect(sx + 8, sy, 1, TILE); ctx.fillRect(sx + 12, sy, 1, TILE);
        ctx.fillStyle = 'rgba(10,40,80,0.4)';
        ctx.fillRect(sx, sy, 2, TILE); ctx.fillRect(sx + 14, sy, 2, TILE);
        ctx.fillStyle = '#3a2410';
        ctx.fillRect(sx + 6, sy + 1, 3, 4);
        ctx.fillStyle = '#5d3a1a';
        ctx.fillRect(sx + 6, sy + 1, 3, 1);
      }
      if (mapId === 'saltquay' && ch === 'D' && ty === 12) {
        ctx.fillStyle = '#3a2410';
        ctx.fillRect(sx + 1, sy - 6, 3, 16);
        ctx.fillRect(sx + 12, sy - 6, 3, 16);
        ctx.fillRect(sx + 1, sy - 7, 14, 3);
        ctx.fillStyle = '#7a5230';
        ctx.fillRect(sx + 1, sy - 6, 1, 16);
        ctx.fillRect(sx + 12, sy - 6, 1, 16);
        ctx.fillRect(sx + 1, sy - 7, 14, 1);
        ctx.fillStyle = '#20242a';
        ctx.fillRect(sx + 6, sy - 4, 5, 6);
        ctx.fillStyle = '#ffd65a';
        ctx.fillRect(sx + 7, sy - 3, 3, 3);
      }
      if (mapId === 'saltquay' && ch === '#' && ty === 14) {
        ctx.fillStyle = '#2e3438';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = '#232a2e';
        ctx.fillRect(sx, sy, TILE, 4);
        ctx.fillStyle = '#454d52';
        ctx.fillRect(sx + 2 + (tx % 4), sy + 7, 5, 3);
        ctx.fillRect(sx + 9, sy + 11, 4, 2);
        ctx.fillStyle = 'rgba(53,106,175,0.35)';
        ctx.fillRect(sx + 1, sy + 5, 9, 1);
        ctx.fillRect(sx + 6, sy + 13, 8, 1);
        ctx.fillStyle = 'rgba(220,240,255,0.75)';
        ctx.fillRect(sx + 3 + ((tx * 5) % 7), sy + 4, 4, 1);
      }
      /* Item 5: buildings. Stronger eave shadow on the wall
       * row, stone door aprons with path spurs below each door,
       * hanging icon signs (guild shield, bank coin, cottage
       * fish, house lantern), window shutters in roof colours,
       * market stall posts and counter crates. */
      if (mapId === 'saltquay' && (ch === 'G' || ch === 'B' || ch === 'H' || ch === 'M')) {
        var v171bp = buildingBlockPos(m, ch, tx, ty);
        if (v171bp.row === 1) {
          ctx.fillStyle = 'rgba(0,0,0,0.3)';
          ctx.fillRect(sx, sy, TILE, 2);
          if (v171bp.col === 2 && ch !== 'M') {
            var v171sh = (ch === 'G') ? '#a03028' : (ch === 'B') ? '#2f5a8a' : '#6e4520';
            ctx.fillStyle = '#4a3018';
            ctx.fillRect(sx + 2, sy + 3, 12, 10);
            ctx.fillStyle = v171sh;
            ctx.fillRect(sx + 2, sy + 4, 3, 8);
            ctx.fillRect(sx + 11, sy + 4, 3, 8);
            ctx.fillStyle = 'rgba(255,244,200,0.9)';
            ctx.fillRect(sx + 6, sy + 5, 4, 6);
            ctx.fillStyle = '#4a3018';
            ctx.fillRect(sx + 7, sy + 5, 1, 6);
            ctx.fillRect(sx + 6, sy + 7, 4, 1);
          }
        }
        if (v171bp.row === 0 && (v171bp.col === 1 || v171bp.col === 2)) {
          ctx.fillStyle = 'rgba(255,255,255,0.32)';
          ctx.fillRect(sx, sy + 1, TILE, 1);
        }
      }
      if (mapId === 'saltquay' && ((tx === 3 && ty === 4) || (tx === 12 && ty === 4) ||
          (tx === 16 && ty === 4) || (tx === 3 && ty === 8))) {
        ctx.fillStyle = '#8a7f68';
        ctx.fillRect(sx + 1, sy, 14, 7);
        ctx.fillStyle = '#c9bfa8';
        ctx.fillRect(sx + 2, sy + 1, 12, 5);
        ctx.fillStyle = '#8a7f68';
        ctx.fillRect(sx + 7, sy + 1, 1, 5);
        ctx.fillRect(sx + 2, sy + 3, 12, 1);
        ctx.fillStyle = '#b8a888';
        ctx.fillRect(sx + 5, sy + 7, 6, 9);
        ctx.fillStyle = 'rgba(90,70,44,0.5)';
        ctx.fillRect(sx + 5, sy + 11, 6, 1);
        ctx.fillRect(sx + 8, sy + 7, 1, 9);
      }
      if (mapId === 'saltquay' && tx === 5 && ty === 3) {
        ctx.fillStyle = '#4a3018';
        ctx.fillRect(sx + 4, sy + 2, 8, 10);
        ctx.fillStyle = '#a03028';
        ctx.fillRect(sx + 5, sy + 3, 6, 8);
        ctx.fillStyle = '#d9a441';
        ctx.fillRect(sx + 5, sy + 3, 6, 1);
        ctx.fillStyle = '#e8ecf2';
        ctx.fillRect(sx + 7, sy + 4, 2, 6);
        ctx.fillRect(sx + 6, sy + 6, 4, 1);
      }
      if (mapId === 'saltquay' && tx === 14 && ty === 3) {
        ctx.fillStyle = '#4a3018';
        ctx.fillRect(sx + 4, sy + 2, 8, 10);
        ctx.fillStyle = '#f5f0dc';
        ctx.fillRect(sx + 5, sy + 3, 6, 8);
        ctx.fillStyle = '#8a6a2a';
        ctx.beginPath(); ctx.arc(sx + 8, sy + 7, 3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f0dc50';
        ctx.beginPath(); ctx.arc(sx + 8, sy + 7, 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#8a6a2a';
        ctx.fillRect(sx + 7, sy + 6, 2, 2);
      }
      if (mapId === 'saltquay' && tx === 18 && ty === 3) {
        ctx.fillStyle = '#4a3018';
        ctx.fillRect(sx + 3, sy + 2, 10, 10);
        ctx.fillStyle = '#f5f0dc';
        ctx.fillRect(sx + 4, sy + 3, 8, 8);
        ctx.fillStyle = '#3a6ea5';
        ctx.beginPath(); ctx.ellipse(sx + 8, sy + 7, 3, 2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(sx + 10, sy + 5, 2, 1); ctx.fillRect(sx + 10, sy + 8, 2, 1);
        ctx.fillStyle = '#f5f0dc';
        ctx.fillRect(sx + 6, sy + 6, 1, 1);
      }
      if (mapId === 'saltquay' && tx === 5 && ty === 7) {
        ctx.fillStyle = '#20242a';
        ctx.fillRect(sx + 6, sy + 2, 5, 8);
        ctx.fillStyle = '#ffd65a';
        ctx.fillRect(sx + 7, sy + 4, 3, 4);
        ctx.fillStyle = '#4a3018';
        ctx.fillRect(sx + 5, sy + 1, 7, 1);
        ctx.fillRect(sx + 5, sy + 10, 7, 1);
      }
      if (mapId === 'saltquay' && ch === 'M' && ty === 7 && (tx === 11 || tx === 14)) {
        ctx.fillStyle = '#4a3018';
        ctx.fillRect(sx + ((tx === 11) ? 1 : 13), sy - 2, 2, 18);
        ctx.fillStyle = '#7a5230';
        ctx.fillRect(sx + ((tx === 11) ? 1 : 13), sy - 2, 1, 18);
      }
      if (mapId === 'saltquay' && ch === 'M' && ty === 7 && (tx === 12 || tx === 13)) {
        ctx.fillStyle = '#7a5230';
        ctx.fillRect(sx + 1, sy + 9, 6, 6);
        ctx.fillStyle = '#4a3018';
        ctx.fillRect(sx + 1, sy + 9, 6, 1);
        ctx.fillRect(sx + 3, sy + 10, 1, 5);
        ctx.fillStyle = '#8a5a30';
        ctx.fillRect(sx + 9, sy + 8, 5, 7);
        ctx.fillStyle = '#3a2410';
        ctx.fillRect(sx + 9, sy + 10, 5, 1);
        ctx.fillRect(sx + 9, sy + 13, 5, 1);
        ctx.fillStyle = '#d83838';
        ctx.fillRect(sx + 2, sy + 7, 2, 2);
        ctx.fillStyle = '#f0dc50';
        ctx.fillRect(sx + 5, sy + 7, 2, 2);
        ctx.fillStyle = '#57a85a';
        ctx.fillRect(sx + 10, sy + 6, 2, 2);
      }
      /* INTERIORS part05 R1/R2/R5/R6, all three rooms. */
      if (INTERIOR_MAPS[mapId]) {
        /* R1: quiet/lighten floor planks vs furniture. Pale wash
         * plus one soft 8px plank band line; furniture browns
         * now pop off a lighter, calmer floor. */
        if (ch === '.') {
          ctx.fillStyle = 'rgba(244,226,188,0.34)';
          ctx.fillRect(sx, sy, TILE, TILE);
          ctx.fillStyle = 'rgba(120,88,52,0.28)';
          ctx.fillRect(sx, sy + 7, TILE, 1);
          ctx.fillRect(sx, sy + 15, TILE, 1);
          /* R2: north wall base shadow + shadow south of row-2
           * furniture, grounding the north row. */
          if (ty === 2) {
            ctx.fillStyle = 'rgba(60,38,18,0.34)';
            ctx.fillRect(sx, sy, TILE, 3);
          }
          if (ty === 3 && SOLID[tileAt(m, tx, 2)] && tileAt(m, tx, 2) !== '#') {
            ctx.fillStyle = 'rgba(60,38,18,0.30)';
            ctx.fillRect(sx, sy, TILE, 4);
            ctx.fillStyle = 'rgba(60,38,18,0.16)';
            ctx.fillRect(sx, sy + 4, TILE, 2);
          }
          /* R6: light spill on the floor tile south of a window. */
          if (tileAt(m, tx, ty - 1) === 'W') {
            ctx.fillStyle = 'rgba(255,240,190,0.42)';
            ctx.beginPath();
            ctx.moveTo(sx + 2, sy); ctx.lineTo(sx + 14, sy);
            ctx.lineTo(sx + 16, sy + 14); ctx.lineTo(sx, sy + 14);
            ctx.closePath(); ctx.fill();
          }
          /* R5: worn runner tint on the spawn-to-door lane. */
          if (tx === 8 && (ty === 8 || ty === 9)) {
            ctx.fillStyle = 'rgba(150,60,48,0.30)';
            ctx.fillRect(sx + 2, sy, 12, TILE);
            ctx.fillStyle = 'rgba(217,164,65,0.55)';
            ctx.fillRect(sx + 2, sy, 1, TILE);
            ctx.fillRect(sx + 13, sy, 1, TILE);
          }
        }
        /* R2: contact shadow strip at the south edge of every
         * SOLID furniture tile (walls excluded). */
        if (SOLID[ch] && ch !== '#') {
          ctx.fillStyle = 'rgba(40,24,10,0.42)';
          ctx.fillRect(sx, sy + 14, TILE, 2);
          ctx.fillStyle = 'rgba(40,24,10,0.20)';
          ctx.fillRect(sx, sy + 12, TILE, 2);
        }
        /* R5: door E as a dark doorway with frame + threshold. */
        if (ch === 'E') {
          ctx.fillStyle = '#4a3018';
          ctx.fillRect(sx + 1, sy, 14, TILE);
          ctx.fillStyle = '#16100a';
          ctx.fillRect(sx + 3, sy + 1, 10, 13);
          ctx.fillStyle = '#2a1c0e';
          ctx.fillRect(sx + 3, sy + 1, 10, 2);
          ctx.fillStyle = '#d9a441';
          ctx.fillRect(sx + 11, sy + 7, 2, 2);
          ctx.fillStyle = '#8a8f96';
          ctx.fillRect(sx + 1, sy + 14, 14, 2);
          ctx.fillStyle = '#c9ced4';
          ctx.fillRect(sx + 1, sy + 14, 14, 1);
        }
        /* R5: doormat o clear and readable. */
        if (ch === 'o') {
          ctx.fillStyle = '#2a6a6a';
          ctx.fillRect(sx + 1, sy + 3, 14, 10);
          ctx.fillStyle = '#a84a3a';
          ctx.fillRect(sx + 1, sy + 3, 14, 2);
          ctx.fillRect(sx + 1, sy + 11, 14, 2);
          ctx.fillStyle = '#e8d8a8';
          ctx.fillRect(sx + 3, sy + 6, 10, 1);
          ctx.fillRect(sx + 3, sy + 9, 10, 1);
          ctx.strokeStyle = '#173f3f';
          ctx.lineWidth = 1;
          ctx.strokeRect(sx + 1.5, sy + 3.5, 13, 9);
        }
        /* R6: window W curtains + sill + pale pane. */
        if (ch === 'W') {
          ctx.fillStyle = '#5a3a22';
          ctx.fillRect(sx + 1, sy + 1, 14, 13);
          ctx.fillStyle = '#cfe4f4';
          ctx.fillRect(sx + 3, sy + 3, 10, 9);
          ctx.fillStyle = 'rgba(255,255,255,0.75)';
          ctx.fillRect(sx + 4, sy + 4, 3, 3);
          ctx.fillStyle = '#5a3a22';
          ctx.fillRect(sx + 7, sy + 3, 2, 9);
          ctx.fillRect(sx + 3, sy + 7, 10, 1);
          ctx.fillStyle = '#8a3a3a';
          ctx.fillRect(sx + 1, sy + 1, 4, 11);
          ctx.fillRect(sx + 11, sy + 1, 4, 11);
          ctx.fillStyle = '#6e2a2a';
          ctx.fillRect(sx + 3, sy + 1, 1, 11);
          ctx.fillRect(sx + 12, sy + 1, 1, 11);
          ctx.fillStyle = '#d9a441';
          ctx.fillRect(sx + 1, sy + 1, 14, 1);
          ctx.fillStyle = '#7a5230';
          ctx.fillRect(sx, sy + 14, TILE, 2);
          ctx.fillStyle = '#a8763e';
          ctx.fillRect(sx, sy + 14, TILE, 1);
        }
      }
      /* ================= V175 MAP GRAPHICS PASS =================
       * Audit parts 03-05 deeper items, paint only, keyed by
       * mapId + char + coords, last in the tile pass under
       * sprites. No map rows, SOLID, spawns, exits, NPCs or
       * navigation touched. */
      var v175Hash = (tx * 37 + ty * 19) % 11;
      /* DREAMREST part03 #1 remainder: side path columns were
       * cracked-ice slabs, walkable tiles that looked solid.
       * Repaint isolated side '.' as packed snow with footprint
       * pairs, and connect them to the centre track with prints
       * on the intervening snow. Ponds stay the only deep blue. */
      if (mapId === 'dreamrest' && ch === '.' &&
          tileAt(m, tx - 1, ty) !== '.' && tileAt(m, tx + 1, ty) !== '.') {
        /* V205 DREAMREST VALUE LADDER: V175 repainted these side
         * columns #e9f0f7/#e0eaf3, within a few points of the
         * #eaf3fc snowfield, undoing V154/V204 and leaving pale
         * ghost rectangles (play hour Dec 16 05:45). Side track
         * now sits one step below the centre path #c9d9ea, far
         * paler than pond ice, with firm 2px edge ink, the
         * Pokemon snow-route ladder: light field, mid track,
         * dark edge. Paint only. */
        /* V205b coordinator eye check: the darker slab read as a
         * blue rectangle, worse. Isolated side tiles now blend
         * into the snowfield value with no edge ink; footprint
         * pairs alone mark the walked line, so no ghost
         * rectangle can form. Centre track keeps the ladder. */
        /* V206: exact snowfield cover, inset irregular packed
         * patch never touching all edges, sparse jittered prints.
         * Parity slabs + fixed dashes read as ghost facades. */
        ctx.fillStyle = '#eaf3fc'; ctx.fillRect(sx, sy, TILE, TILE);
        var h206 = (tx * 37 + ty * 19) % 5;
        ctx.fillStyle = 'rgba(150,180,215,0.12)';
        ctx.beginPath(); ctx.ellipse(sx + 6 + h206, sy + 8, 5.5, 7, 0.15, 0, Math.PI * 2); ctx.fill();
        if (h206 !== 0) { ctx.fillStyle='rgba(55,80,120,0.40)'; ctx.fillRect(sx+5+h206,sy+4,2,3); }
        if (h206 === 2 || h206 === 4) { ctx.fillStyle='rgba(55,80,120,0.35)'; ctx.fillRect(sx+9-h206,sy+11,2,3); }
      }
      /* V205 DREAMREST EAVE: houses had no dark separator, so
       * snow-capped blue roof and cream wall met pale snow and
       * washed out. Wall row takes a slate eave line under the
       * roof and a soft ground shadow, the outline rung every
       * Pokemon snow town building carries. Paint only. */
      if (mapId === 'dreamrest' && ch === 'H') {
        var hbp205 = buildingBlockPos(m, ch, tx, ty);
        if (hbp205.row === 1) {
          ctx.fillStyle = '#3a4a63';
          ctx.fillRect(sx, sy, TILE, 2);
          ctx.fillStyle = 'rgba(58,74,99,0.45)';
          ctx.fillRect(sx, sy + 14, TILE, 2);
        }
      }
      /* V206 connector dash prints deleted: floating dashes in open snow. */
      /* DREAMREST part03 #8/#2: north and south tagged pines
       * were frost-blue triangles; interior post (8,1) was a
       * flat pale slab. Dark teal pines with snow caps, wider
       * tiers, contact shadow. '#' stays solid. */
      if (mapId === 'dreamrest' && ch === '#' &&
          (ty === 0 || ty === 14 || (tx === 8 && ty === 1))) {
        ctx.fillStyle = '#dfeaf4';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = 'rgba(90,125,170,0.45)';
        ctx.beginPath(); ctx.ellipse(sx + 8, sy + 15, 7, 2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4a3520';
        ctx.fillRect(sx + 7, sy + 12, 2, 4);
        ctx.fillStyle = '#1f4a3a';
        ctx.fillRect(sx + 1, sy + 11, 14, 3);
        ctx.fillRect(sx + 3, sy + 8, 10, 3);
        ctx.fillRect(sx + 5, sy + 5, 6, 3);
        ctx.fillRect(sx + 7, sy + 2, 2, 3);
        ctx.fillStyle = '#2a5c46';
        ctx.fillRect(sx + 8, sy + 11, 7, 3);
        ctx.fillRect(sx + 8, sy + 8, 5, 3);
        ctx.fillRect(sx + 8, sy + 5, 3, 3);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx + 2, sy + 11, 5, 1); ctx.fillRect(sx + 9, sy + 8, 4, 1);
        ctx.fillRect(sx + 6, sy + 5, 4, 1); ctx.fillRect(sx + 7, sy + 2, 2, 1);
      }
      /* DREAMREST part03 #9/#10: frost tufts in mid blue-grey
       * with scalloped top; lamps get a real lantern head and
       * halo; signs get snow cap and ground shadow. */
      if (mapId === 'dreamrest' && ch === 'g') {
        /* V206 tufts: no full-width band, 3 tapered clumps. */
        ctx.fillStyle = '#eaf3fc'; ctx.fillRect(sx, sy, TILE, TILE);
        [[3,9],[7,12],[11,8]].forEach(function(c206,ci){
          var bx=sx+c206[0]+((tx+ci)%2), bh=c206[1]-((ty+ci)%3);
          ctx.fillStyle='#5f87a8';
          ctx.fillRect(bx,sy+16-bh,1,bh); ctx.fillRect(bx+1,sy+16-bh+3,1,bh-3); ctx.fillRect(bx-1,sy+16-bh+4,1,bh-4);
          ctx.fillStyle='#dfeefb'; ctx.fillRect(bx,sy+16-bh,1,2);
        });
      }
      if (mapId === 'dreamrest' && ch === 'L') {
        ctx.fillStyle = 'rgba(255,220,140,0.28)';
        ctx.beginPath(); ctx.arc(sx + 8, sy + 6, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2a2e36';
        ctx.fillRect(sx + 4, sy + 2, 8, 2); ctx.fillRect(sx + 7, sy + 10, 2, 6);
        ctx.fillRect(sx + 5, sy + 15, 6, 1);
        ctx.fillStyle = '#ffd76a';
        ctx.fillRect(sx + 5, sy + 4, 6, 6);
        ctx.fillStyle = '#fff3c4';
        ctx.fillRect(sx + 7, sy + 5, 2, 3);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx + 4, sy + 1, 8, 1);
      }
      if (mapId === 'dreamrest' && ch === 'S') {
        ctx.fillStyle = 'rgba(90,125,170,0.40)';
        ctx.beginPath(); ctx.ellipse(sx + 8, sy + 15, 6, 2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx + 2, sy + 3, 12, 2);
      }
      /* DREAMREST part03 #4: snow patches on the pond ice so
       * ponds stop reading as bare angular slabs. */
      if (mapId === 'dreamrest' && ch === '~' && v175Hash % 3 === 0) {
        ctx.fillStyle = 'rgba(240,248,255,0.85)';
        ctx.beginPath(); ctx.ellipse(sx + 5 + (tx % 4), sy + 6 + (ty % 3) * 3, 4, 2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(sx + 11, sy + 12, 3, 1, 0, 0, Math.PI * 2); ctx.fill();
      }
      /* GATEHOLLOW part03 #6: street was a dark mud blob with
       * horizontal bands. Pale packed dirt, global tone, grass
       * verge bites and a stone-dash edge where path meets
       * grass, continuous ruts. Tiles stay walkable. */
      if (mapId === 'gatehollow' && ch === '.') {
        ctx.fillStyle = (v175Hash % 3 === 0) ? '#b08d5e' : '#a8845a';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = 'rgba(255,240,205,0.30)';
        ctx.fillRect(sx + 2 + (v175Hash % 7), sy + 3, 4, 1);
        ctx.fillRect(sx + 4 + ((tx + ty) % 6), sy + 11, 4, 1);
        ctx.fillStyle = 'rgba(120,90,55,0.45)';
        if ((ty + tx) % 2 === 0) ctx.fillRect(sx + 4, sy + 2, 1, 9);
        if ((ty + tx) % 2 === 1) ctx.fillRect(sx + 11, sy + 5, 1, 9);
        ctx.fillStyle = '#4c9a4c';
        if (tileAt(m, tx - 1, ty) === ',' || tileAt(m, tx - 1, ty) === 'g') {
          ctx.fillRect(sx, sy + 1 + ((ty * 3) % 9), 3, 5);
          ctx.fillRect(sx, sy + 10 + ((ty * 5) % 4), 2, 4);
        }
        if (tileAt(m, tx + 1, ty) === ',' || tileAt(m, tx + 1, ty) === 'g') {
          ctx.fillRect(sx + 13, sy + 2 + ((ty * 5) % 8), 3, 5);
          ctx.fillRect(sx + 14, sy + 11 + ((ty * 3) % 3), 2, 4);
        }
        if (tileAt(m, tx, ty - 1) === ',' || tileAt(m, tx, ty - 1) === 'g') {
          ctx.fillRect(sx + 2 + ((tx * 3) % 8), sy, 5, 2);
        }
        if (tileAt(m, tx, ty + 1) === ',' || tileAt(m, tx, ty + 1) === 'g') {
          ctx.fillRect(sx + 3 + ((tx * 5) % 7), sy + 14, 5, 2);
        }
        /* V226 GATEHOLLOW: embedded flagstones at hash spots
         * break the flat dirt slab grid, Pokemon route-stone
         * read; paint only, tiles stay walkable. */
        if (v175Hash % 4 === 1) {
          var ghFx = sx + 3 + (v175Hash % 5), ghFy = sy + 4 + ((tx * 3 + ty) % 6);
          ctx.fillStyle = 'rgba(90,70,45,0.55)';
          ctx.beginPath(); ctx.ellipse(ghFx + 3, ghFy + 3, 3.4, 1.6, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#b9b0a0';
          ctx.beginPath(); ctx.ellipse(ghFx + 3, ghFy + 2, 3.2, 1.9, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.beginPath(); ctx.ellipse(ghFx + 2, ghFy + 1.2, 1.8, 0.8, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#8a8f96';
        if (tileAt(m, tx - 1, ty) === ',') { ctx.fillRect(sx + 3, sy + 4, 2, 2); ctx.fillRect(sx + 3, sy + 11, 2, 2); }
        if (tileAt(m, tx + 1, ty) === ',') { ctx.fillRect(sx + 11, sy + 6, 2, 2); ctx.fillRect(sx + 11, sy + 13, 2, 2); }
      }
      /* GATEHOLLOW part03 #5/#9: desaturate the flat green,
       * mow stripes in front of the houses, tall grass loses
       * its rectangle outline with scalloped top and cut
       * corners in meadow green. */
      if (mapId === 'gatehollow' && ch === ',') {
        ctx.fillStyle = 'rgba(150,190,120,0.20)';
        ctx.fillRect(sx, sy, TILE, TILE);
        if (ty >= 4 && ty <= 5 && ((tx >= 2 && tx <= 5) || (tx >= 11 && tx <= 14))) {
          ctx.fillStyle = (tx % 2 === 0) ? 'rgba(255,255,220,0.16)' : 'rgba(30,90,40,0.16)';
          ctx.fillRect(sx, sy, TILE, TILE);
        }
      }
      if (mapId === 'gatehollow' && ch === 'g') {
        ctx.fillStyle = 'rgba(24,92,44,0.55)';
        ctx.fillRect(sx, sy + 7, TILE, 9);
        ctx.fillStyle = '#1e6b34';
        for (var gg = 0; gg < 5; gg++) {
          var ggx = sx + 1 + gg * 3 + ((tx + gg) % 2);
          var ggh = 8 + ((tx * 3 + ty + gg * 2) % 5);
          ctx.fillRect(ggx, sy + 16 - ggh, 2, ggh);
        }
        ctx.fillStyle = '#8fd07a';
        ctx.fillRect(sx + 3, sy + 5, 1, 7); ctx.fillRect(sx + 9, sy + 4, 1, 8);
        ctx.fillStyle = '#e8d98a';
        ctx.fillRect(sx + 2 + (tx % 3), sy + 3, 2, 2);
        ctx.fillRect(sx + 10, sy + 2 + (ty % 3), 2, 2);
        if (tileAt(m, tx - 1, ty) !== 'g') {
          ctx.fillStyle = '#63ac58';
          ctx.fillRect(sx, sy + 7, 2, 3); ctx.fillRect(sx, sy + 13, 1, 3);
        }
        if (tileAt(m, tx + 1, ty) !== 'g') {
          ctx.fillStyle = '#63ac58';
          ctx.fillRect(sx + 14, sy + 8, 2, 3); ctx.fillRect(sx + 15, sy + 13, 1, 3);
        }
      }
      /* CRAGFALL part04 #3: cliff face on the north row and
       * east column, boulder cluster on the interior blocks.
       * West and south stay trees: a town cut into a crag. */
      if (mapId === 'cragfall' && ch === '#' &&
          (ty === 0 || tx === 17 || (ty >= 5 && ty <= 6 && tx >= 7 && tx <= 9))) {
        var cfOff = (tx * 3 + ty * 5) % 4;
        ctx.fillStyle = '#6b5d4f';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = '#7d6c58';
        ctx.fillRect(sx, sy + 2, TILE, 4 + cfOff);
        ctx.fillStyle = '#57493c';
        ctx.fillRect(sx, sy + 10 + cfOff, TILE, 6 - cfOff);
        ctx.fillStyle = '#a08b6d';
        ctx.fillRect(sx, sy, TILE, 2);
        ctx.fillStyle = '#3e342a';
        ctx.fillRect(sx, sy + 15, TILE, 1);
        ctx.fillRect(sx + 3 + cfOff * 2, sy + 6, 1, 5);
        ctx.fillRect(sx + 10 - cfOff, sy + 9, 1, 4);
        ctx.fillStyle = '#8d7c64';
        ctx.fillRect(sx + 2 + (v175Hash % 6), sy + 13, 2, 1);
        ctx.fillRect(sx + 9 + (v175Hash % 4), sy + 14, 2, 1);
        if (ty === 0 && v175Hash % 4 === 0) {
          ctx.fillStyle = '#4c7a44';
          ctx.fillRect(sx + 4, sy + 2, 3, 1); ctx.fillRect(sx + 11, sy + 3, 2, 1);
        }
      }
      /* CRAGFALL part04 #10 half: east alley worn path under
       * the cliff, shadow strip and stepping stones. */
      if (mapId === 'cragfall' && tx === 18 && ty >= 2 && ty <= 10 && ch === ',') {
        ctx.fillStyle = 'rgba(40,32,24,0.35)';
        ctx.fillRect(sx, sy, 4, TILE);
        if (ty % 2 === 0) {
          ctx.fillStyle = '#9a8d76';
          ctx.beginPath(); ctx.ellipse(sx + 10, sy + 8, 4, 3, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#7d6f58';
          ctx.fillRect(sx + 7, sy + 10, 6, 1);
        }
      }
      /* CRAGFALL part04 #2: rock-cut gates. Threshold dirt on
       * both exits, stone posts and lintel, red banners, no
       * gold line. Street finally ends at a gate. */
      if (mapId === 'cragfall' && ch === 'E') {
        ctx.fillStyle = '#b09a78';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = '#6b5d4f';
        ctx.fillRect(sx + 1, sy - 6, 4, 22);
        ctx.fillRect(sx + 11, sy - 6, 4, 22);
        ctx.fillStyle = '#57493c';
        ctx.fillRect(sx, sy - 6, TILE, 5);
        ctx.fillStyle = '#a08b6d';
        ctx.fillRect(sx, sy - 6, TILE, 1);
        ctx.fillRect(sx + 1, sy - 6, 4, 1); ctx.fillRect(sx + 11, sy - 6, 4, 1);
        ctx.fillStyle = '#8a2f2f';
        ctx.fillRect(sx + 5, sy - 1, 2, 5); ctx.fillRect(sx + 9, sy - 1, 2, 5);
        ctx.fillStyle = '#20242a';
        ctx.fillRect(sx + 5, sy + 4, 6, 12);
        ctx.fillStyle = '#ffd76a';
        ctx.fillRect(sx + 2, sy + 2, 2, 2); ctx.fillRect(sx + 12, sy + 2, 2, 2);
      }
      /* CRAGFALL part04 #1 remainder: street de-checkered with
       * hash tone and broken grout, west door spur painted,
       * plaza corners bitten by grass. */
      if (mapId === 'cragfall' && ch === ',' &&
          ((tx >= 8 && tx <= 10 && ty >= 1 && ty <= 13) ||
           (tx >= 6 && tx <= 11 && ty >= 8 && ty <= 11) ||
           (tx === 7 && ty >= 4 && ty <= 7))) {
        ctx.fillStyle = (v175Hash % 3 === 0) ? '#b5a07e' : (v175Hash % 3 === 1 ? '#ab9672' : '#a38c68');
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = 'rgba(90,70,44,0.45)';
        ctx.fillRect(sx + 1 + (v175Hash % 4), sy + 7, 6, 1);
        ctx.fillRect(sx + 9 - (v175Hash % 3), sy + 7, 5, 1);
        ctx.fillRect(sx + ((ty % 2) ? 7 : 3), sy + 1, 1, 5);
        ctx.fillStyle = 'rgba(255,244,214,0.30)';
        ctx.fillRect(sx + 2 + (v175Hash % 8), sy + 3, 3, 1);
        if ((tx === 6 && ty === 8) || (tx === 11 && ty === 8) ||
            (tx === 6 && ty === 11) || (tx === 11 && ty === 11)) {
          ctx.fillStyle = '#4c9a4c';
          ctx.fillRect(tx === 6 ? sx : sx + 12, ty === 8 ? sy : sy + 12, 4, 4);
        }
      }
      /* CRAGFALL + GATEHOLLOW + DREAMREST part04 #7 / part03
       * #7: buildings stop being clones. Foundation course on
       * every wall row, side shading, then per-building paint
       * keyed by block origin. Door and window columns stay. */
      if (!INTERIOR_MAPS[mapId] && (ch === 'H' || ch === 'G' || ch === 'M')) {
        var v175bp = buildingBlockPos(m, ch, tx, ty);
        if (v175bp.row === 1) {
          ctx.fillStyle = '#8d8272';
          ctx.fillRect(sx, sy + 13, TILE, 3);
          ctx.fillStyle = '#6e6455';
          ctx.fillRect(sx, sy + 15, TILE, 1);
          ctx.fillRect(sx + 5, sy + 13, 1, 3); ctx.fillRect(sx + 11, sy + 13, 1, 3);
          if (v175bp.col === 0) { ctx.fillStyle = 'rgba(0,0,0,0.14)'; ctx.fillRect(sx, sy, 2, 13); }
          if (v175bp.col === 3) { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(sx + 14, sy, 2, 13); }
        }
        if (mapId === 'cragfall' && ch === 'H' && v175bp.ox === 2) {
          if (v175bp.row === 0 && v175bp.col === 3) {
            ctx.fillStyle = '#8a4a3a';
            ctx.fillRect(sx + 9, sy - 6, 5, 8);
            ctx.fillStyle = '#6e382c';
            ctx.fillRect(sx + 8, sy - 7, 7, 2);
            ctx.fillStyle = 'rgba(240,240,240,0.75)';
            ctx.beginPath(); ctx.arc(sx + 12, sy - 10, 3, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(sx + 15, sy - 13, 2, 0, Math.PI * 2); ctx.fill();
          }
          if (v175bp.row === 1 && v175bp.col === 3) {
            ctx.fillStyle = '#7a5230';
            ctx.fillRect(sx + 2, sy + 6, 12, 7);
            ctx.fillStyle = '#c9a06a';
            ctx.fillRect(sx + 3, sy + 7, 3, 3); ctx.fillRect(sx + 8, sy + 7, 3, 3);
            ctx.fillRect(sx + 5, sy + 10, 3, 3); ctx.fillRect(sx + 10, sy + 10, 3, 2);
          }
        }
        if (mapId === 'cragfall' && ch === 'H' && v175bp.ox === 11) {
          if (v175bp.row === 0) {
            ctx.fillStyle = 'rgba(70,90,120,0.50)';
            ctx.fillRect(sx, sy, TILE, TILE);
            ctx.fillStyle = 'rgba(220,235,250,0.35)';
            ctx.fillRect(sx, sy + 2, TILE, 1);
          }
          if (v175bp.row === 1 && v175bp.col === 2) {
            ctx.fillStyle = '#3a5a7a';
            ctx.fillRect(sx + 1, sy + 3, 3, 8); ctx.fillRect(sx + 12, sy + 3, 3, 8);
            ctx.fillStyle = '#5a3a22';
            ctx.fillRect(sx + 3, sy + 11, 10, 3);
            ctx.fillStyle = '#e86a8a';
            ctx.fillRect(sx + 4, sy + 10, 2, 2); ctx.fillRect(sx + 8, sy + 10, 2, 2);
            ctx.fillRect(sx + 11, sy + 10, 2, 2);
          }
        }
        if (mapId === 'cragfall' && ch === 'M') {
          if (v175bp.row === 1) {
            for (var aw = 0; aw < 4; aw++) {
              ctx.fillStyle = (aw % 2 === 0) ? '#a83a32' : '#f2e2c4';
              ctx.fillRect(sx + aw * 4, sy, 4, 4);
            }
            ctx.fillStyle = 'rgba(0,0,0,0.25)';
            ctx.fillRect(sx, sy + 4, TILE, 1);
            if (v175bp.col === 0) {
              ctx.fillStyle = '#8a6a42';
              ctx.fillRect(sx + 1, sy + 8, 7, 5);
              ctx.fillStyle = '#6e5230';
              ctx.fillRect(sx + 1, sy + 10, 7, 1);
            }
            if (v175bp.col === 3) {
              ctx.fillStyle = '#5a3a22';
              ctx.fillRect(sx + 8, sy + 5, 7, 7);
              ctx.fillStyle = '#f7d54d';
              ctx.beginPath(); ctx.arc(sx + 11, sy + 8, 2, 0, Math.PI * 2); ctx.fill();
            }
          }
        }
        if (mapId === 'dreamrest' && ch === 'H' && v175bp.ox === 2 &&
            v175bp.row === 0 && v175bp.col === 3) {
          ctx.fillStyle = '#7a4a3a';
          ctx.fillRect(sx + 9, sy - 5, 5, 7);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(sx + 8, sy - 6, 7, 2);
          ctx.fillStyle = 'rgba(255,255,255,0.8)';
          ctx.beginPath(); ctx.arc(sx + 12, sy - 9, 3, 0, Math.PI * 2); ctx.fill();
        }
        if (mapId === 'dreamrest' && ch === 'H' && v175bp.ox === 14 &&
            v175bp.row === 1 && v175bp.col === 1) {
          ctx.strokeStyle = '#2a5c46';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(sx + 8, sy + 7, 3, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#c23a3a';
          ctx.fillRect(sx + 7, sy + 3, 2, 2);
        }
        if (mapId === 'dreamrest' && ch === 'G' && v175bp.row === 1 &&
            (v175bp.col === 0 || v175bp.col === 3)) {
          ctx.fillStyle = '#7a1f2a';
          ctx.fillRect(sx + 5, sy + 1, 6, 11);
          ctx.fillStyle = '#d9a441';
          ctx.fillRect(sx + 7, sy + 4, 2, 2); ctx.fillRect(sx + 6, sy + 11, 4, 1);
        }
      }
      /* ROAD part04 #5 remainder: pond edge tiles get mid
       * depth, east edge broken, damp shore ring on the grass
       * next to water. Water darker than meadow everywhere. */
      if (mapId === 'road' && ch === '~') {
        ctx.fillStyle = 'rgba(38,110,140,0.45)';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = 'rgba(220,242,255,0.55)';
        if (v175Hash % 3 === 0) ctx.fillRect(sx + 3, sy + 4, 5, 1);
        if (tx === 17) {
          ctx.fillStyle = '#58b368';
          ctx.fillRect(sx + 14, sy + 2 + ((ty * 3) % 6), 2, 4);
          ctx.fillRect(sx + 14, sy + 11, 2, 4);
        }
      }
      if (mapId === 'road' && ch === ',' &&
          (tileAt(m, tx - 1, ty) === '~' || tileAt(m, tx + 1, ty) === '~' ||
           tileAt(m, tx, ty - 1) === '~' || tileAt(m, tx, ty + 1) === '~')) {
        ctx.fillStyle = 'rgba(138,122,82,0.55)';
        if (tileAt(m, tx + 1, ty) === '~') ctx.fillRect(sx + 12, sy, 4, TILE);
        if (tileAt(m, tx - 1, ty) === '~') ctx.fillRect(sx, sy, 4, TILE);
        if (tileAt(m, tx, ty + 1) === '~') ctx.fillRect(sx, sy + 12, TILE, 4);
        if (tileAt(m, tx, ty - 1) === '~') ctx.fillRect(sx, sy, TILE, 4);
        ctx.fillStyle = '#e8d8a0';
        ctx.fillRect(sx + 4 + (v175Hash % 6), sy + 6, 2, 1);
      }
      /* ROAD part04 #6: south gate threshold dirt and posts,
       * arch already paints above. No new solids. */
      if (mapId === 'road' && ((tx >= 8 && tx <= 10 && ty === 13) || (tx === 9 && ty === 12))) {
        if (ch !== 'E') {
          ctx.fillStyle = (v175Hash % 2 === 0) ? '#a88056' : '#9a7350';
          ctx.fillRect(sx, sy, TILE, TILE);
          ctx.fillStyle = '#4c9a4c';
          if (tx === 8) ctx.fillRect(sx, sy + 3, 3, 6);
          if (tx === 10) ctx.fillRect(sx + 13, sy + 5, 3, 6);
        }
        if (tx === 8 || tx === 10) {
          ctx.fillStyle = '#8a8f96';
          ctx.fillRect(tx === 8 ? sx + 12 : sx, sy + 4, 4, 12);
          ctx.fillStyle = '#ffd76a';
          ctx.fillRect(tx === 8 ? sx + 13 : sx + 1, sy + 6, 2, 2);
        }
      }
      /* ROAD part04 #9: shrine alcove and fence rails. */
      if (mapId === 'road' && ch === 'U') {
        ctx.fillStyle = '#8d8272';
        ctx.fillRect(sx - 2, sy + 12, 20, 4);
        ctx.fillStyle = '#2a2018';
        ctx.fillRect(sx + 3, sy + 4, 10, 9);
        ctx.fillStyle = '#a83a32';
        ctx.fillRect(sx - 2, sy + 1, 20, 4);
        ctx.fillStyle = '#7a2822';
        ctx.fillRect(sx - 2, sy + 4, 20, 1);
        ctx.fillStyle = '#ffd76a';
        ctx.fillRect(sx + 7, sy + 7, 2, 3);
        ctx.fillStyle = '#c9ced4';
        ctx.fillRect(sx + 1, sy + 13, 3, 2); ctx.fillRect(sx + 12, sy + 13, 3, 2);
      }
      if (mapId === 'road' && ch === 'V') {
        ctx.fillStyle = 'rgba(40,60,30,0.35)';
        ctx.fillRect(sx, sy + 13, TILE, 3);
        ctx.fillStyle = '#7a5230';
        ctx.fillRect(sx, sy + 5, TILE, 2);
        ctx.fillRect(sx, sy + 10, TILE, 2);
        ctx.fillStyle = '#5a3a22';
        ctx.fillRect(sx + 1, sy + 3, 3, 12);
        ctx.fillRect(sx + 12, sy + 3, 3, 12);
        ctx.fillStyle = '#a8763e';
        ctx.fillRect(sx + 1, sy + 3, 3, 1); ctx.fillRect(sx + 12, sy + 3, 3, 1);
      }
      /* INTERIORS part05 R3/R4: full-tile prop glyphs. Drawn
       * footprint finally equals solid footprint, and every
       * prop reads as itself instead of a brown box. */
      if (INTERIOR_MAPS[mapId]) {
        if (ch === 'N') {
          ctx.fillStyle = '#b8a888';
          ctx.fillRect(sx + 1, sy + 3, 14, 13);
          ctx.strokeStyle = '#8a7a5c';
          ctx.lineWidth = 1;
          for (var nn = -2; nn < 4; nn++) {
            ctx.beginPath(); ctx.moveTo(sx + 1 + nn * 4, sy + 16); ctx.lineTo(sx + 9 + nn * 4, sy + 3); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(sx + 1 + nn * 4, sy + 3); ctx.lineTo(sx + 9 + nn * 4, sy + 16); ctx.stroke();
          }
          ctx.fillStyle = '#d8c090';
          ctx.fillRect(sx + 2, sy + 4, 3, 3); ctx.fillRect(sx + 11, sy + 4, 3, 3);
          ctx.fillRect(sx + 6, sy + 12, 3, 3);
          ctx.fillStyle = '#6e5c3e';
          ctx.fillRect(sx + 1, sy + 15, 14, 1);
        }
        if (ch === 'X') {
          ctx.fillStyle = '#5a3a22';
          ctx.fillRect(sx + 1, sy + 2, 2, 14); ctx.fillRect(sx + 13, sy + 2, 2, 14);
          ctx.fillRect(sx, sy + 3, TILE, 2);
          ctx.fillStyle = '#b8c8d4';
          ctx.fillRect(sx + 4, sy + 6, 3, 7); ctx.fillRect(sx + 10, sy + 6, 3, 7);
          ctx.fillStyle = '#8aa4b4';
          ctx.fillRect(sx + 4, sy + 13, 3, 2); ctx.fillRect(sx + 10, sy + 13, 3, 2);
          ctx.fillStyle = '#2a2e36';
          ctx.fillRect(sx + 5, sy + 7, 1, 1); ctx.fillRect(sx + 11, sy + 7, 1, 1);
        }
        if (ch === 'U') {
          ctx.fillStyle = '#7a5230';
          ctx.fillRect(sx, sy + 10, TILE, 6);
          ctx.fillStyle = '#5a3a22';
          ctx.fillRect(sx + 1, sy + 2, 2, 9); ctx.fillRect(sx + 13, sy + 2, 2, 9);
          ctx.fillRect(sx, sy + 2, TILE, 2);
          ctx.strokeStyle = '#e8dcc0';
          ctx.lineWidth = 1;
          for (var uu = 0; uu < 4; uu++) {
            ctx.beginPath(); ctx.moveTo(sx + 4 + uu * 3, sy + 4); ctx.lineTo(sx + 4 + uu * 3, sy + 10); ctx.stroke();
          }
          ctx.fillStyle = '#a83a32';
          ctx.fillRect(sx + 6, sy + 12, 4, 3);
        }
        if (ch === 'V') {
          ctx.fillStyle = '#5a3a22';
          ctx.fillRect(sx + 1, sy + 1, 14, 15);
          ctx.fillStyle = '#3e2812';
          ctx.fillRect(sx + 2, sy + 8, 12, 1); ctx.fillRect(sx + 2, sy + 14, 12, 1);
          var vCols = ['#a83a32', '#3a6a8a', '#3a7a4a', '#d9a441', '#7a4a8a'];
          for (var vv = 0; vv < 5; vv++) {
            ctx.fillStyle = vCols[(vv + v175Hash) % 5];
            ctx.fillRect(sx + 2 + vv * 2 + (vv > 2 ? 1 : 0), sy + 3, 2, 5);
            ctx.fillStyle = vCols[(vv + v175Hash + 2) % 5];
            ctx.fillRect(sx + 2 + vv * 2 + (vv > 2 ? 1 : 0), sy + 9, 2, 5);
          }
        }
        if (ch === 'Y') {
          ctx.fillStyle = '#8a6a42';
          ctx.fillRect(sx + 1, sy + 6, 14, 10);
          ctx.fillStyle = '#6e5230';
          ctx.fillRect(sx + 1, sy + 6, 14, 3);
          ctx.fillRect(sx + 1, sy + 11, 14, 1);
          ctx.fillStyle = '#d9a441';
          ctx.fillRect(sx + 7, sy + 9, 2, 3);
          ctx.fillStyle = '#c23a3a';
          ctx.beginPath(); ctx.arc(sx + 5, sy + 4, 3, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#3a6a8a';
          ctx.beginPath(); ctx.arc(sx + 11, sy + 5, 2, 0, Math.PI * 2); ctx.fill();
        }
        if (ch === 'C') {
          ctx.fillStyle = '#7a5230';
          ctx.fillRect(sx + 2, sy + 2, 12, 5);
          ctx.fillStyle = '#a8763e';
          ctx.fillRect(sx + 2, sy + 8, 12, 4);
          ctx.fillStyle = '#5a3a22';
          ctx.fillRect(sx + 2, sy + 12, 2, 4); ctx.fillRect(sx + 12, sy + 12, 2, 4);
          ctx.fillStyle = '#c23a3a';
          ctx.fillRect(sx + 4, sy + 9, 8, 2);
        }
        if (ch === 'J') {
          ctx.fillStyle = '#2e7d32';
          ctx.fillRect(sx + 2, sy + 3, 4, 6); ctx.fillRect(sx + 10, sy + 3, 4, 6);
          ctx.fillRect(sx + 6, sy + 1, 4, 8);
          ctx.fillStyle = '#57a85a';
          ctx.fillRect(sx + 4, sy + 5, 3, 4); ctx.fillRect(sx + 9, sy + 5, 3, 4);
          ctx.fillStyle = '#a85a3a';
          ctx.fillRect(sx + 4, sy + 10, 8, 2);
          ctx.fillRect(sx + 5, sy + 12, 6, 4);
          ctx.fillStyle = '#7a3e26';
          ctx.fillRect(sx + 5, sy + 15, 6, 1);
        }
        if (ch === 'D') {
          ctx.fillStyle = '#9a7448';
          ctx.fillRect(sx + 1, sy + 2, 14, 14);
          ctx.strokeStyle = '#6e5230';
          ctx.lineWidth = 2;
          ctx.strokeRect(sx + 2, sy + 3, 12, 12);
          ctx.beginPath(); ctx.moveTo(sx + 2, sy + 3); ctx.lineTo(sx + 14, sy + 15); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(sx + 14, sy + 3); ctx.lineTo(sx + 2, sy + 15); ctx.stroke();
        }
        if (ch === 'T') {
          ctx.fillStyle = '#a8763e';
          ctx.fillRect(sx, sy + 4, TILE, 7);
          ctx.fillStyle = '#c98a4b';
          ctx.fillRect(sx, sy + 4, TILE, 2);
          ctx.fillStyle = '#6e5230';
          ctx.fillRect(sx + 1, sy + 11, 2, 5); ctx.fillRect(sx + 13, sy + 11, 2, 5);
          ctx.fillStyle = 'rgba(255,240,205,0.35)';
          ctx.fillRect(sx + 3 + (v175Hash % 6), sy + 7, 4, 1);
        }
        if (ch === 'S') {
          ctx.fillStyle = '#6e5230';
          ctx.fillRect(sx + 1, sy + 2, 14, 14);
          ctx.fillStyle = '#4a3018';
          ctx.fillRect(sx + 2, sy + 8, 12, 1); ctx.fillRect(sx + 2, sy + 14, 12, 1);
          var sCols = ['#c9d4c0', '#d9a441', '#a83a32', '#7fb0c9'];
          for (var ss = 0; ss < 4; ss++) {
            ctx.fillStyle = sCols[(ss + v175Hash) % 4];
            ctx.fillRect(sx + 3 + ss * 3, sy + 4, 2, 4);
            ctx.fillStyle = sCols[(ss + v175Hash + 1) % 4];
            ctx.fillRect(sx + 3 + ss * 3, sy + 10, 2, 4);
          }
        }
        /* R8: hearth stone surround and mantel; Harbor bed
         * gets the unified double-bed read. */
        if (ch === 'F') {
          ctx.fillStyle = '#8d8272';
          ctx.fillRect(sx, sy + 2, TILE, 14);
          ctx.fillStyle = '#6e6455';
          ctx.fillRect(sx, sy + 2, TILE, 3);
          ctx.fillStyle = '#2a2018';
          ctx.fillRect(sx + 4, sy + 7, 8, 8);
          ctx.fillStyle = '#e86a2a';
          ctx.fillRect(sx + 6, sy + 10, 4, 4);
          ctx.fillStyle = '#ffd76a';
          ctx.fillRect(sx + 7, sy + 9, 2, 3);
          ctx.fillStyle = '#5a3a22';
          ctx.fillRect(sx - 1, sy + 1, 18, 2);
        }
        if (mapId === 'harbor_house' && ch === 'B') {
          var v175bb = buildingBlockPos(m, ch, tx, ty);
          ctx.fillStyle = '#3a5a8a';
          ctx.fillRect(sx, sy + 6, TILE, 10);
          ctx.fillStyle = '#5a7ab0';
          ctx.fillRect(sx, sy + 6, TILE, 2);
          ctx.fillStyle = '#f2ede0';
          if (v175bb.col === 0) ctx.fillRect(sx + 2, sy + 2, 12, 5);
          if (v175bb.col === 1) ctx.fillRect(sx + 2, sy + 2, 12, 5);
          ctx.fillStyle = '#8a6a42';
          ctx.fillRect(sx, sy + 15, TILE, 1);
        }
        /* R5 remainder: runner lane paints in every room, over
         * rug or floor, spawn mat to door. */
        if ((ch === '.' || ch === 'R') &&
            ((mapId !== 'saltquay_cottage' && tx === 8 && (ty === 8 || ty === 9)) ||
             (mapId === 'saltquay_cottage' && ((tx === 9 && ty === 8) || (tx === 8 && ty === 9))))) {
          ctx.fillStyle = 'rgba(150,60,48,0.42)';
          ctx.fillRect(sx + 2, sy, 12, TILE);
          ctx.fillStyle = 'rgba(217,164,65,0.8)';
          ctx.fillRect(sx + 2, sy, 1, TILE);
          ctx.fillRect(sx + 13, sy, 1, TILE);
        }
        /* R9: side walls get posts and wainscot so rooms read
         * enclosed on all four sides. */
        if (ch === '#' && (tx === 0 || tx === 15) && ty >= 2 && ty <= 10) {
          ctx.fillStyle = '#e8dcc4';
          ctx.fillRect(sx, sy, TILE, TILE);
          ctx.fillStyle = (mapId === 'saltquay_cottage') ? '#2f6a72' :
            (mapId === 'gatehollow_home' ? '#3d6a38' : '#962c28');
          ctx.fillRect(tx === 0 ? sx + 12 : sx, sy, 4, TILE);
          ctx.fillStyle = '#7a5230';
          ctx.fillRect(tx === 0 ? sx + 11 : sx + 4, sy, 1, TILE);
          if (ty % 3 === 0) ctx.fillRect(sx, sy, TILE, 2);
          if (ty === 5) {
            ctx.fillStyle = '#5a3a22';
            ctx.fillRect(sx + 4, sy + 4, 8, 8);
            ctx.fillStyle = '#9fc4d8';
            ctx.fillRect(sx + 5, sy + 5, 6, 6);
          }
        }
        /* R2 remainder: contact shadow spills onto the floor
         * or rug tile south of furniture, every row. */
        if ((ch === '.' || ch === 'R' || ch === 'o') &&
            SOLID[tileAt(m, tx, ty - 1)] && tileAt(m, tx, ty - 1) !== '#') {
          ctx.fillStyle = 'rgba(60,38,18,0.28)';
          ctx.fillRect(sx, sy, TILE, 3);
          ctx.fillStyle = 'rgba(60,38,18,0.14)';
          ctx.fillRect(sx, sy + 3, TILE, 2);
        }
      }
      return;
    }
    // Tileset not loaded yet: flat fill plus a simple mark, so the
    // map stays readable instead of black.
    var flat = { '#': '#1e6b34', '~': '#2e86c1', 'g': '#229954', ',': '#58b368', '.': '#d5c69a', 'E': '#d5c69a', 'H': '#f5e6c8', 'G': '#f5e6c8', 'B': '#f5e6c8', 'M': '#f5e6c8', 'P': '#8a8f9e', 'w': '#a8763e', 'a': '#e8d8a0', 'F': '#3a8a48', 'L': '#3a3a4a', 'C': '#8a6a42', 'D': '#5d3a1a', 'S': '#6a4a28', 'T': '#8a6a42', 'K': '#3a3a4a', 'W': '#ffbe5a', 'R': '#962c28', 'N': '#8a8d94', 'U': '#7a6a8a', 'J': '#3a8a48', 'V': '#8a6a42' };
    ctx.fillStyle = flat[ch] || '#58b368';
    ctx.fillRect(sx, sy, TILE, TILE);
    if (ch === '#') {
      ctx.fillStyle = '#2e8b47';
      ctx.beginPath(); ctx.arc(sx + 8, sy + 7, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5d3a1a';
      ctx.fillRect(sx + 7, sy + 11, 2, 5);
    } else if (ch === '~') {
      ctx.fillStyle = '#85c1e9';
      ctx.fillRect(sx + 2, sy + 4, 12, 1);
      ctx.fillRect(sx + 4, sy + 10, 8, 1);
    } else if (ch === 'g') {
      ctx.fillStyle = '#1e8449';
      ctx.fillRect(sx + 2, sy + 3, 2, 10);
      ctx.fillRect(sx + 7, sy + 2, 2, 11);
      ctx.fillRect(sx + 12, sy + 4, 2, 9);
    } else if (ch === 'H' || ch === 'G' || ch === 'B' || ch === 'M') {
      var roof = ch === 'G' ? '#922b21' : ch === 'B' ? '#1a5276' : ch === 'M' ? '#7d6608' : '#922b21';
      ctx.fillStyle = roof;
      ctx.fillRect(sx, sy, TILE, 6);
      ctx.fillStyle = '#5d4037';
      ctx.fillRect(sx + 6, sy + 9, 4, 7);
    } else if (ch === 'E') {
      ctx.fillStyle = '#7d6608';
      ctx.fillRect(sx, sy + 7, TILE, 2);
    } else if (ch === ',') {
      ctx.fillStyle = '#229954';
      ctx.fillRect(sx + 3, sy + 5, 2, 2);
      ctx.fillRect(sx + 11, sy + 10, 2, 2);
    }
  }

  /* TEXTBOX-FIT v10: the same defect class as the engine v9 dialogue
   * fit. The old box wrapped at a fixed 10px and capped the draw at
   * 4 lines, so a line wrapping to 5 lost its tail on screen (all
   * three Broker Voss lines), and a 4-line line at 10px put its 4th
   * line at by+42, ink to by+53.6, 1.6px past the 52px box bottom
   * (every Wren line, every 4-line caption). The fit measures with
   * the font that will be drawn, on an offscreen context, so it never
   * depends on whatever font the last draw left behind (the v8
   * lesson), and shrinks 10 to 9 to 8px until the wrap fits 4 lines.
   * The 4-line geometry is 11px steps from by+5, so 4 lines of 10px
   * ink end at by+49.6, inside the box with room to spare. */
  var TEXT_BOX_FONT_SIZES = [10, 9, 8];
  var TEXT_BOX_MAX_LINES = 4;
  var measureCanvas = null;
  function textMeasureCtx() {
    if (!measureCanvas) { measureCanvas = document.createElement('canvas'); }
    return measureCanvas.getContext('2d');
  }
  function wrapLinesFor(ctx, text, maxW) {
    var words = String(text).split(' ');
    var lines = [];
    var cur = '';
    for (var i = 0; i < words.length; i++) {
      var test = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = words[i];
      } else { cur = test; }
    }
    if (cur) { lines.push(cur); }
    return lines;
  }
  function fitTextBoxLine(text, textW) {
    var mctx = textMeasureCtx();
    var lines = null;
    var px = 8;
    for (var s = 0; s < TEXT_BOX_FONT_SIZES.length; s++) {
      mctx.font = TEXT_BOX_FONT_SIZES[s] + 'px monospace';
      lines = wrapLinesFor(mctx, text, textW);
      px = TEXT_BOX_FONT_SIZES[s];
      if (lines.length <= TEXT_BOX_MAX_LINES) { break; }
    }
    return { fontPx: px, lines: lines };
  }

  function drawTextBox(ctx, lines, index, shown) {
    /* V143 EVENING-DIALOG-FIX: match the engine text box geometry
     * (engine.js DIALOGUE-FIT v9). The ov3_dialog_box art is 512x128
     * with its cream interior at art y 20-108; drawn 52 high, the
     * cream ran by+8 to by+44 while text started at by+5 with an
     * 11px step, so line 1 glyphs were cut by the top frame and
     * line 4 descenders by the bottom frame (eye-graded v143
     * evening field dialogue, Fisher + Broker Voss, both
     * viewports). At 58 high the cream runs by+9 to by+49 and
     * text at by+9 with a 9px step keeps all 4 lines inside. */
    var boxH = 58;
    var bx = 4, by = VIEW_H - boxH - 4, bw = VIEW_W - 8;
    var line = lines[index] || '';
    // Speaker portrait, resolved from the "Name: text" prefix.
    // No portrait file means no portrait and no frame, text full width.
    var pFile = speakerPortraitFile(line);
    var pImg = pFile ? portraitImage(pFile) : null;
    var hasPortrait = ov3Ready(pImg);
    // V36: the no-portrait text started at bx + 8, on the box frame,
    // so the first glyph of every line was sliced. It now starts at
    // bx + 16, clear of the frame, and ends at bx + bw - 16, clear
    // of the right frame. Portrait text is unchanged.
    // V38 L13: the first glyph still hugged the inner frame at
    // phone zoom, so the start padding is bx + 18 now, with the
    // wrap width narrowed to match (bw - 34). expandDialogueLines
    // uses the same width, so pages still hold.
    var textX = hasPortrait ? bx + 56 : bx + 18;
    var textW = hasPortrait ? bw - 64 : bw - 34;
    ctx.save();
    var boxImg = ov3Image('ov3_dialog_box.png');
    if (ov3Ready(boxImg)) {
      ctx.drawImage(boxImg, bx, by, bw, boxH);
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx, by, bw, boxH);
      ctx.strokeStyle = '#1a1a2e';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx + 1, by + 1, bw - 2, boxH - 2);
    }
    if (hasPortrait) {
      // BUBBLE-FIX: square portrait, square gold frame. No circle
      // clip, no ring art. The portrait is square, so it fills the
      // frame exactly, DS style.
      ctx.save();
      ctx.beginPath();
      ctx.rect(bx + 6, by + 6, 40, 40);
      ctx.clip();
      ctx.drawImage(pImg, bx + 6, by + 6, 40, 40);
      ctx.restore();
      ctx.strokeStyle = '#d9a441';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx + 5, by + 5, 42, 42);
      ctx.strokeStyle = '#20242a';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 7.5, by + 7.5, 37, 37);
    }
    /* TEXTBOX-FIT v10: fit the FULL line, not the typed prefix, so
     * the wrap never shifts as the text types out (greedy wrap is
     * prefix-stable, so the shown prefix wraps the same way). The
     * fitted size is the largest of 10/9/8 whose wrap fits 4 lines;
     * every current line fits, and openDialogue pages any future
     * line that still runs past 4 at 8px. */
    ctx.fillStyle = '#1a1a2e';
    ctx.textBaseline = 'top';
    var fit = fitTextBoxLine(line, textW);
    var text = line.slice(0, shown);
    wrapText(ctx, text, textX, by + 9, textW, 9, fit.fontPx);
    // Continue prompt blinks on the same 400ms beat as the other
    // dialogue screens. ov3_dialog_arrow.png replaces the 'v'/'A'
    // text when it has loaded; the text is the fallback.
    if (shown >= line.length) {
      var arrowA = 0.55 + 0.45 * Math.sin(Date.now() / 280);
      var arrowBob = Math.round(Math.sin(Date.now() / 280));
      ctx.save();
      ctx.globalAlpha = arrowA;
      var arrowImg = ov3Image('ov3_dialog_arrow.png');
      if (ov3Ready(arrowImg)) {
        ctx.drawImage(arrowImg, bx + bw - 18, by + boxH - 16 + arrowBob, 12, 12);
      } else if (index < lines.length - 1) {
        ctx.fillText('v', bx + bw - 14, by + boxH - 16 + arrowBob);
      } else {
        ctx.fillText('A', bx + bw - 14, by + boxH - 16 + arrowBob);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  /* TEXTBOX-FIT v10: the font is set here, before measuring, so the
   * wrap always measures with the font that is drawn (the v8 lesson:
   * never trust whatever font the last draw left on the context).
   * Returns the number of lines drawn, so callers advance by the
   * true wrapped count instead of a width estimate. The 4-line cap
   * stays as a safety net only; fitTextBoxLine and openDialogue
   * guarantee no fitted text ever reaches it with a tail. */
  function wrapText(ctx, text, x, y, maxW, lh, fontPx) {
    ctx.textAlign = 'left';
    if (fontPx) { ctx.font = fontPx + 'px monospace'; }
    var lines = wrapLinesFor(ctx, text, maxW);
    var drawn = 0;
    for (var i = 0; i < lines.length && drawn < 4; i++) {
      ctx.fillText(lines[i], x, y + drawn * lh);
      drawn++;
    }
    return drawn;
  }

  /* TEXTBOX-FIT v10: Grimoire detail pages. V112 F-02: pages are cut
   * on visual lines at 10px, 9 lines per page, matching the engine
   * Grimoire (engine.js screens.grimoire.draw). The old code measured
   * at 11px while the draw rendered at 10px, and paged by height at
   * 8 lines, so the same entry paginated differently on the two
   * paths (Arts and Crafts 4 pages overworld vs 3 engine). The wrap
   * width defaults to the parchment card text width (VIEW_W - 40);
   * clip summaries pass VIEW_W - 28 to match the engine clip wrap
   * (W - 28). */
  function grimoireDetailPages(entry, wrapW) {
    var mctx = textMeasureCtx();
    mctx.font = '10px monospace';
    var w = wrapW || (VIEW_W - 40);
    var pages = [[]];
    (entry.lines || []).forEach(function (ln) {
      // V91 D1: wrap to the parchment card text width, not the full
      // canvas, so a detail line never touches the card border or
      // its inner rule. Measure and draw are both 10px now.
      var wl = wrapLinesFor(mctx, ln, w);
      for (var i = 0; i < wl.length; i++) {
        /* V114: paginate at 8 lines, not 9. Detail lines start at
         * y 94 on a 9px pitch, so line 9 landed at y 166 with its
         * glyphs straddling the card bottom edge (172) and the
         * navy hint strip; the Wildlife entry is the default first
         * entry, so every player saw the last line half-covered.
         * At 8 lines the last line sits at y 157, clear of the
         * card edge. The draw cap below matches, so no line is
         * ever dropped, it just turns a page. */
        if (pages[pages.length - 1].length >= 8) { pages.push([]); }
        pages[pages.length - 1].push({ text: wl[i] });
      }
    });
    return pages;
  }

  /* V91 D1: Grimoire reskin, ported from the engine Grimoire
   * (engine.js screens.grimoire, D1M1 receipt). Navy panel with a
   * gold border, parchment cream entry cards, a small book icon per
   * entry, and the party screen portrait treatment (square art plus
   * gold frame) for the shown entry. The Wildlife entry shows the
   * starter front art, the Bondkin entry shows the bloodline art,
   * every other entry shows a book glyph in the same framed square.
   * The overworld owns only the top canvas, so the whole treatment
   * lives on one 256x192 screen: the entry list is cards on the
   * navy panel, and a detail or clip view is one parchment card
   * with the portrait, title, sub and detail lines inside it. No
   * Grimoire content, entry, navigation, paging or replay logic
   * changes. No new text here carries an em dash. */
  var GRIMOIRE_PARCHMENT = '#f2e8c8';
  var GRIMOIRE_INK = '#1a1a2e';
  var GRIMOIRE_SUB = '#5d6d7e';
  var GRIMOIRE_GOLD = '#d9a441';
  var GRIMOIRE_PANEL = '#1a2a6b';
  var GRIMOIRE_PANEL_GOLD = '#e8c838';
  var GRIMOIRE_PANEL_TEXT = '#c8c8e8';
  function drawGrimoireBookIcon(ctx, x, y, w, h, cover, page) {
    ctx.fillStyle = cover || '#8a6d1f';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = page || GRIMOIRE_PARCHMENT;
    ctx.fillRect(x + 2, y + 1, w - 3, h - 2);
    ctx.fillStyle = cover || '#8a6d1f';
    ctx.fillRect(x, y, 2, h);
    ctx.fillStyle = '#5d6d7e';
    var ly = y + 3;
    while (ly + 1 < y + h - 2) { ctx.fillRect(x + 4, ly, w - 6, 1); ly += 3; }
  }
  function grimoirePortraitFile(entry) {
    if (!entry) { return null; }
    if (entry.id === 'wildlife') {
      var nm = String(starterWildlifeName() || 'whelp').toLowerCase();
      if (nm !== 'whelp' && nm !== 'puk' && nm !== 'mandragora') { nm = 'whelp'; }
      return 'assets/b_' + nm + '_front.png';
    }
    if (entry.id === 'bondkin') {
      var t = (typeof FED13 !== 'undefined' && FED13.state && FED13.state.trainer) || {};
      var bid = String(t.bloodline || (FED13.state && FED13.state.player && FED13.state.player.bloodline) || 'Elf').toLowerCase();
      if (['elf', 'puffkin', 'elderkin', 'harefolk', 'drakescale'].indexOf(bid) < 0) { bid = 'elf'; }
      return 'assets/bl_' + bid + '.png';
    }
    return null;
  }

  function drawSkyGalleonTypesIcon(ctx, x, y, size) {
    /* V190: three separate types in divided cells, not one stacked
     * totem. Blimp alone on top with empty space below it, no boat
     * part. Sail hull with wings bottom left. Balloon over boat
     * bottom right. Local 40x40 coords. */
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 40, size / 40);
    ctx.strokeStyle = 'rgba(217,164,65,0.55)'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(2, 14.5); ctx.lineTo(38, 14.5);
    ctx.moveTo(20.5, 15); ctx.lineTo(20.5, 38);
    ctx.stroke();
    /* BLIMP: armored body alone, nothing hanging below. */
    ctx.fillStyle = '#c98a4a';
    ctx.beginPath(); ctx.moveTo(6, 7); ctx.lineTo(2.5, 3.5); ctx.lineTo(2.5, 10.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7a4a22';
    ctx.beginPath(); ctx.ellipse(20, 7, 15, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.ellipse(20, 7, 15, 4.5, 0, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#3f7a5a';
    ctx.fillRect(12.5, 2, 3, 10); ctx.fillRect(18.5, 2, 3, 10); ctx.fillRect(24.5, 2, 3, 10);
    ctx.fillStyle = '#d9a441'; ctx.fillRect(5, 6.5, 30, 1);
    ctx.restore();
    /* SAIL: mast, sail, wings, boat hull with gear inside. */
    ctx.strokeStyle = '#f2e8c8'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(10, 17); ctx.lineTo(10, 31); ctx.stroke();
    ctx.fillStyle = '#f2e8c8';
    ctx.beginPath(); ctx.moveTo(11, 18); ctx.lineTo(17, 27); ctx.lineTo(11, 27); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d9a441';
    ctx.beginPath(); ctx.moveTo(9, 20); ctx.lineTo(4, 27); ctx.lineTo(9, 27); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#c98a4a'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(4, 31); ctx.lineTo(1.5, 26.5);
    ctx.moveTo(16, 31); ctx.lineTo(18.5, 26.5);
    ctx.stroke();
    ctx.fillStyle = '#6b3f1d';
    ctx.beginPath(); ctx.moveTo(3, 31); ctx.lineTo(17, 31); ctx.lineTo(14, 36); ctx.lineTo(6, 36); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(10, 33.5, 1.8, 0, Math.PI * 2); ctx.stroke();
    /* HOT AIR: striped balloon with sigil, ropes, boat below. */
    ctx.save();
    ctx.beginPath(); ctx.arc(30, 22, 6, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#b84a6b'; ctx.fillRect(24, 16, 3, 12); ctx.fillRect(33, 16, 3, 12);
    ctx.fillStyle = '#3f7a8a'; ctx.fillRect(27, 16, 3, 12);
    ctx.fillStyle = '#d9a441'; ctx.fillRect(30, 16, 3, 12);
    ctx.restore();
    ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(30, 22, 2, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#f2e8c8';
    ctx.beginPath();
    ctx.moveTo(26, 27); ctx.lineTo(25, 33);
    ctx.moveTo(34, 27); ctx.lineTo(35, 33);
    ctx.stroke();
    ctx.fillStyle = '#6b3f1d';
    ctx.beginPath(); ctx.moveTo(24, 33); ctx.lineTo(36, 33); ctx.lineTo(33, 37); ctx.lineTo(27, 37); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function drawGrimoirePortrait(ctx, entry, x, y, size) {
    var path = grimoirePortraitFile(entry);
    ctx.fillStyle = '#14142a';
    ctx.fillRect(x, y, size, size);
    var pImg = path ? portraitImage(path) : null;
    if (entry && entry.id === 'skyGalleons') {
      drawSkyGalleonTypesIcon(ctx, x, y, size);
    } else if (pImg && ov3Ready(pImg)) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, size, size);
      ctx.clip();
      ctx.drawImage(pImg, x, y, size, size);
      ctx.restore();
    } else {
      drawGrimoireBookIcon(ctx, x + Math.floor(size / 2) - 8, y + Math.floor(size / 2) - 10, 16, 20, '#d9a441', GRIMOIRE_PARCHMENT);
    }
    // Portrait frame: gold outer border, dark inner line, gold
    // corner studs. Same treatment the engine drawPortraitFrame
    // and the overworld dialogue box use.
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(x - 2, y - 2, size + 4, 2);
    ctx.fillRect(x - 2, y + size, size + 4, 2);
    ctx.fillRect(x - 2, y - 2, 2, size + 4);
    ctx.fillRect(x + size, y - 2, 2, size + 4);
    ctx.strokeStyle = '#20242a';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(x - 2, y - 2, 4, 4);
    ctx.fillRect(x + size - 2, y - 2, 4, 4);
    ctx.fillRect(x - 2, y + size - 2, 4, 4);
    ctx.fillRect(x + size - 2, y + size - 2, 4, 4);
  }
  function drawGrimoireCard(ctx, x, y, w, h) {
    ctx.fillStyle = GRIMOIRE_PARCHMENT;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = GRIMOIRE_GOLD;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    ctx.strokeStyle = '#20242a';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7);
  }
  /* V149 IDENTITY INK: kind word in its identity color, dark
   * shades for parchment and the selected gold row. Same helper
   * as the engine Grimoire. */
  function drawGrimoireTitle(ctx, title, x, y, ink) {
    var words = ['Wildlife', 'Bondkin'];
    var kindColors = { Wildlife: '#145214', Bondkin: '#173a7d' };
    ctx.fillStyle = ink;
    for (var wi = 0; wi < words.length; wi++) {
      var at = String(title).indexOf(words[wi]);
      if (at >= 0) {
        var pre = String(title).slice(0, at);
        var post = String(title).slice(at + words[wi].length);
        ctx.fillText(pre, x, y);
        var kx = x + ctx.measureText(pre).width;
        ctx.fillStyle = kindColors[words[wi]];
        ctx.fillText(words[wi], kx, y);
        ctx.fillStyle = ink;
        ctx.fillText(post, kx + ctx.measureText(words[wi]).width, y);
        return;
      }
    }
    ctx.fillText(title, x, y);
  }
  function drawGrimoire(ctx) {
    var entries = buildGrimoireEntries();
    var shown = state.grimoireDetail >= 0 ? entries[state.grimoireDetail] : entries[state.grimoireIndex];
    var cutE = grimoireCutsceneEntry(entries);
    var isCut = (cutE.index === state.grimoireDetail);
    var cutClips = (isCut && cutE.entry && cutE.entry.clips) || [];
    var clipListOpen = isCut && state.grimoireCut >= 0 && state.grimoireClipDetail < 0;
    var clipDetailOpen = isCut && state.grimoireClipDetail >= 0;
    ctx.save();
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = GRIMOIRE_PANEL;
    ctx.fillRect(4, 4, VIEW_W - 8, VIEW_H - 8);
    ctx.strokeStyle = GRIMOIRE_PANEL_GOLD;
    ctx.lineWidth = 2;
    ctx.strokeRect(5, 5, VIEW_W - 10, VIEW_H - 10);
    ctx.fillStyle = GRIMOIRE_PANEL_GOLD;
    ctx.font = 'bold 12px monospace';
    ctx.fillText('GRIMOIRE', 12, 10);
    ctx.font = '10px monospace';
    ctx.fillStyle = GRIMOIRE_PANEL_TEXT;
    ctx.fillText(clipListOpen ? (cutE.entry && cutE.entry.title ? cutE.entry.title : ('Cutscenes: ' + cutClips.length + ' seen')) : 'Wiki and contact book', 12, 26);
    if (clipListOpen) {
      /* V84 E-31: the Cutscenes entry draws a sub-list, not lines.
       * L1 is the clip list (scrolling window of 7 rows). Rows sit
       * inside one parchment card; the selected row is gold fill,
       * the rest are gold-outlined rows with a book icon each. */
      drawGrimoireCard(ctx, 6, 38, 244, 134);
      var win = 7;
      var start = 0;
      if (cutClips.length > win) {
        start = Math.max(0, Math.min(state.grimoireCut - 3, cutClips.length - win));
      }
      for (var ci = start; ci < Math.min(cutClips.length, start + win); ci++) {
        var cyy = 46 + (ci - start) * 17;
        var cSel = (ci === state.grimoireCut);
        if (cSel) {
          ctx.fillStyle = GRIMOIRE_PANEL_GOLD;
          ctx.fillRect(10, cyy, 236, 15);
        } else {
          ctx.strokeStyle = GRIMOIRE_GOLD;
          ctx.lineWidth = 1;
          ctx.strokeRect(10.5, cyy + 0.5, 235, 14);
        }
        drawGrimoireBookIcon(ctx, 14, cyy + 2, 8, 11, cSel ? '#101030' : '#8a6d1f', cSel ? '#f2e8c8' : GRIMOIRE_PARCHMENT);
        ctx.fillStyle = GRIMOIRE_INK;
        ctx.font = '10px monospace';
        ctx.fillText(cutClips[ci].title, 28, cyy + 3);
      }
      ctx.font = '10px monospace';
      ctx.fillStyle = GRIMOIRE_PANEL_TEXT;
      ctx.fillText('Up/Down  A: summary  B: back  ' + (state.grimoireCut + 1) + '/' + cutClips.length, 12, VIEW_H - 16);
    } else if (clipDetailOpen || state.grimoireDetail >= 0) {
      /* Detail view, entry or clip summary: one parchment card
       * with the framed portrait, navy title, grey sub, gold
       * divider and detail lines. The title shrinks 11px to 8px
       * to fit, the same as the engine Grimoire. */
      var pageTitle, pageSub, pageLines;
      if (clipDetailOpen) {
        var clip = cutClips[state.grimoireClipDetail] || { title: '', summary: [] };
        var shownClip = { title: 'Cutscene: ' + clip.title, lines: clip.summary };
        var cpages = grimoireDetailPages(shownClip, VIEW_W - 28);
        var cpageIdx = Math.min(state.grimoirePage || 0, cpages.length - 1);
        pageTitle = shownClip.title;
        pageSub = (cpages.length > 1) ? ('Page ' + (cpageIdx + 1) + ' / ' + cpages.length) : 'Cutscene summary';
        pageLines = cpages[cpageIdx];
      } else {
        var pages = grimoireDetailPages(shown);
        var pageIdx = Math.min(state.grimoirePage || 0, pages.length - 1);
        pageTitle = shown.title;
        pageSub = shown.sub;
        pageLines = pages[pageIdx];
      }
      drawGrimoireCard(ctx, 6, 38, 244, 134);
      var shownForPortrait = clipDetailOpen ? (cutE.entry || shown) : shown;
      drawGrimoirePortrait(ctx, shownForPortrait, 14, 46, 40);
      var titlePx = 11;
      ctx.font = 'bold ' + titlePx + 'px monospace';
      while (titlePx > 8 && ctx.measureText(pageTitle).width > VIEW_W - 62 - 14) {
        titlePx--;
        ctx.font = 'bold ' + titlePx + 'px monospace';
      }
      drawGrimoireTitle(ctx, pageTitle, 62, 48, GRIMOIRE_INK);
      ctx.font = '9px monospace';
      var subLines = wrapLinesFor(ctx, pageSub, VIEW_W - 62 - 14);
      for (var si = 0; si < subLines.length && si < 2; si++) {
        ctx.fillStyle = GRIMOIRE_SUB;
        ctx.fillText(subLines[si], 62, 64 + si * 11);
      }
      ctx.fillStyle = GRIMOIRE_GOLD;
      ctx.fillRect(14, 88, 216, 1);
      ctx.font = '10px monospace';
      ctx.fillStyle = GRIMOIRE_INK;
      var lineY = 94;
      /* V114: draw at most 8 detail lines per page, matching the
       * grimoireDetailPages pagination above. The 9th line used
       * to land at y 166, half under the hint bar. */
      for (var li = 0; li < pageLines.length && li < 8; li++) {
        ctx.fillText(pageLines[li].text, 14, lineY);
        lineY += 9;
      }
      ctx.font = '10px monospace';
      ctx.fillStyle = GRIMOIRE_PANEL_TEXT;
      if (clipDetailOpen) {
        if (cpages.length > 1 && (state.grimoirePage || 0) < cpages.length - 1) {
          ctx.fillText('B: next page ' + ((state.grimoirePage || 0) + 1) + '/' + cpages.length + '  X: back', 12, VIEW_H - 16);
        } else {
          ctx.fillText('B: replay clip  X: back', 12, VIEW_H - 16);
        }
      } else if (pages.length > 1 && pageIdx < pages.length - 1) {
        ctx.fillText('B: next page ' + (pageIdx + 1) + '/' + pages.length + '  X: back', 12, VIEW_H - 16);
      } else if (pages.length > 1) {
        ctx.fillText('B: back to the list  X: back', 12, VIEW_H - 16);
      } else {
        ctx.fillText('B: back to the list  X: back', 12, VIEW_H - 16);
      }
    } else {
      /* Main list: parchment entry cards on the navy panel, a
       * book icon at the left of each, the selected card gold
       * with navy text. The preview below the cards is the first
       * wrapped line of the selected entry sub, clear of the
       * last card and the footer, as before. */
      var winM = 7;
      var startM = 0;
      if (entries.length > winM) { startM = Math.max(0, Math.min(state.grimoireIndex - 3, entries.length - winM)); }
      for (var i = startM; i < Math.min(entries.length, startM + winM); i++) {
        var yy = 42 + (i - startM) * 17;
        var eSel = (i === state.grimoireIndex);
        if (eSel) {
          ctx.fillStyle = GRIMOIRE_PANEL_GOLD;
          ctx.fillRect(8, yy, 240, 15);
        } else {
          ctx.fillStyle = GRIMOIRE_PARCHMENT;
          ctx.fillRect(8, yy, 240, 15);
          ctx.strokeStyle = GRIMOIRE_GOLD;
          ctx.lineWidth = 1;
          ctx.strokeRect(8.5, yy + 0.5, 239, 14);
        }
        drawGrimoireBookIcon(ctx, 12, yy + 2, 8, 11, eSel ? '#101030' : '#8a6d1f', eSel ? '#f2e8c8' : GRIMOIRE_PARCHMENT);
        ctx.font = '10px monospace';
        drawGrimoireTitle(ctx, entries[i].title, 26, yy + 3, GRIMOIRE_INK);
      }
      /* V84 E-31: the seventh entry pushes the old sub slot into
       * the footer, so the list preview is one wrapped line at a
       * fixed y that clears the last card (159) and the footer
       * (176); the full sub shows in the detail view. */
      var subFirst = wrapLinesFor(ctx, shown.sub, VIEW_W - 24);
      if (subFirst.length) {
        ctx.font = '10px monospace';
        ctx.fillStyle = GRIMOIRE_PANEL_TEXT;
        ctx.fillText(subFirst[0], 12, 164);
      }
      ctx.font = '10px monospace';
      ctx.fillStyle = GRIMOIRE_PANEL_TEXT;
      ctx.fillText('A: open  B or X: back to the field', 12, VIEW_H - 16); /* V191 */
    }
    ctx.restore();
  }


  // EQUIPMENT BROWSER DRAW (2026-12-07): same navy panel / gold
  // border / parchment cards as the Grimoire, so it reads as part
  // of the game. List: 7 scrolling rows, 14x14 sprite thumb + name.
  // Detail: 96x96 sprite, name, category, stats unknown.
  function drawEquipment(ctx) {
    var m = equipManifest();
    ctx.save();
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = GRIMOIRE_PANEL;
    ctx.fillRect(4, 4, VIEW_W - 8, VIEW_H - 8);
    ctx.strokeStyle = GRIMOIRE_PANEL_GOLD;
    ctx.lineWidth = 2;
    ctx.strokeRect(5, 5, VIEW_W - 10, VIEW_H - 10);
    ctx.fillStyle = GRIMOIRE_PANEL_GOLD;
    ctx.font = 'bold 12px monospace';
    ctx.fillText('EQUIPMENT', 12, 10);
    ctx.font = '10px monospace';
    ctx.fillStyle = GRIMOIRE_PANEL_TEXT;
    ctx.fillText('123 items in this build. View only.', 12, 26);
    if (!m) {
      ctx.fillStyle = GRIMOIRE_PANEL_TEXT;
      ctx.fillText('Equipment data did not load.', 12, 46);
      ctx.fillText('B or X: back to the menu.', 12, 60);
      ctx.restore();
      return;
    }
    var cat = m.categories[state.equipCat] || m.categories[0];
    var list = equipList();
    if (state.equipDetail >= 0) {
      var it = list[state.equipDetail] || list[0];
      if (!it) { ctx.restore(); return; }
      drawGrimoireCard(ctx, 6, 38, 244, 134);
      var img = ov3Image('equipment/' + it.slug + '.png');
      if (ov3Ready(img)) {
        ctx.drawImage(img, 14, 46, 96, 96);
      } else {
        ctx.strokeStyle = GRIMOIRE_GOLD;
        ctx.lineWidth = 1;
        ctx.strokeRect(14.5, 46.5, 95, 95);
        ctx.fillStyle = GRIMOIRE_SUB;
        ctx.font = '10px monospace';
        ctx.fillText('loading...', 38, 88);
      }
      var titlePx = 11;
      ctx.font = 'bold ' + titlePx + 'px monospace';
      while (titlePx > 9 && ctx.measureText(it.name).width > VIEW_W - 118 - 14) {
        titlePx--;
        ctx.font = 'bold ' + titlePx + 'px monospace';
      }
      ctx.fillStyle = GRIMOIRE_INK;
      ctx.fillText(it.name, 118, 48);
      ctx.font = '9px monospace';
      ctx.fillStyle = GRIMOIRE_SUB;
      ctx.fillText(it.category, 118, 64);
      ctx.fillText((state.equipDetail + 1) + ' / ' + list.length + ' in ' + cat, 118, 76);
      ctx.fillStyle = GRIMOIRE_GOLD;
      ctx.fillRect(118, 90, 124, 1);
      ctx.font = '10px monospace';
      ctx.fillStyle = GRIMOIRE_INK;
      ctx.fillText('Stats: unknown.', 118, 96);
      ctx.fillText('No equipment system', 118, 108);
      ctx.fillText('yet. View only.', 118, 120);
      ctx.font = '10px monospace';
      ctx.fillStyle = GRIMOIRE_PANEL_TEXT;
      ctx.fillText('A/B: back to list  X: menu', 12, VIEW_H - 16);
      ctx.restore();
      return;
    }
    // Category header: Left/Right switches category.
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText('< ' + cat + ' >', 12, 40);
    ctx.font = '10px monospace';
    ctx.fillStyle = GRIMOIRE_PANEL_TEXT;
    ctx.fillText(list.length + ' items', 180, 41);
    // List: scrolling window of 7 rows.
    var win = 7;
    var start = 0;
    if (list.length > win) {
      start = Math.max(0, Math.min(state.equipIndex - 3, list.length - win));
    }
    drawGrimoireCard(ctx, 6, 58, 244, 114);
    for (var i = start; i < Math.min(list.length, start + win); i++) {
      var yy = 64 + (i - start) * 15;
      var sel = (i === state.equipIndex);
      if (sel) {
        ctx.fillStyle = GRIMOIRE_PANEL_GOLD;
        ctx.fillRect(10, yy, 236, 14);
      } else {
        ctx.strokeStyle = GRIMOIRE_GOLD;
        ctx.lineWidth = 1;
        ctx.strokeRect(10.5, yy + 0.5, 235, 13);
      }
      var thumb = ov3Image('equipment/' + list[i].slug + '.png');
      if (ov3Ready(thumb)) {
        ctx.drawImage(thumb, 13, yy + 1, 12, 12);
      } else {
        ctx.strokeStyle = sel ? '#101030' : GRIMOIRE_GOLD;
        ctx.lineWidth = 1;
        ctx.strokeRect(13.5, yy + 1.5, 11, 11);
      }
      ctx.fillStyle = GRIMOIRE_INK;
      ctx.font = '10px monospace';
      ctx.fillText(list[i].name, 29, yy + 2);
    }
    ctx.font = '10px monospace';
    ctx.fillStyle = GRIMOIRE_PANEL_TEXT;
    ctx.fillText('Up/Down pick  L/R cat.  A view  B back', 12, VIEW_H - 16);
    ctx.restore();
  }

  /* V69 F-02 MEDIUM: the pause menu used to draw a full-view panel
   * (ov3_menu_panel.png over the whole 256x192 field, 410x216 on
   * screen, ~58% of the field covered) so the player and the map
   * vanished while the menu was open. It is now a slim right-side
   * panel, Pokemon-style: x138-256 (46% of the width), the left 54%
   * of the field stays visible with the player in it. Same 7 items,
   * plus Ride once Trial Battle 1 is won (V112), same order, same
   * selection behavior and sounds; navigation is
   * D-pad/keyboard by menuIndex, so no tap coordinates change. The
   * panel is a plain dark-blue box with a gold border (the old
   * fallback look); the full-view art is no longer drawn. Wallet
   * strip moves inside the panel. */
  // V94 D14: one small icon per menu item, drawn in the row text
  // colour (dark on the gold selection bar, cream otherwise), so
  // the icon reads on both. 10x10 glyphs, pixel shapes only.
  /* V116 REALM MAP: the Realm Map screen, opened from the pause
   * menu Map entry. Navy panel with a gold border, the same as the
   * Grimoire cards. Four towns on a stylised map: Gatehollow
   * north-west, Dreamrest north-east, Cragfall centre, Saltquay
   * south. A solid gold path joins Gatehollow to Cragfall to
   * Saltquay; a dashed path joins Dreamrest to Cragfall. A visited
   * town is a gold dot with its name; an unvisited town is a grey
   * hollow dot with ???. The player marker is a pulsing gold ring
   * with YOU beside the current town (interiors read as their
   * parent town, the road reads as the nearest town by path).
   * B or X returns to the pause menu; A does nothing here. */
  /* V121 REALM MAP: full-bleed canvas coords (256x192). Node
   * positions respread for the wider canvas. Label boxes are
   * proven by verify/v121-build/label-check.py: zero label-label
   * overlaps, zero label-icon overlaps, min gap 3px (cragfall vs
   * reedbridge, vertical). Never shrink the text; offset only.
   * V140 NIT-1: label nudges only, no node or road moves. Measured
   * from the draw code and the v140 before shot (verify/v140-nit1):
   * barleyford dy -4 to -6 (road edge 4.7px to 6.5px clear of the
   * text, cragfall gap stays 4px), dunewell dy 6 to 10 (road edge
   * 4.4px to 8.4px clear), hollowmoot dy 32 to 30 and gap 24 to 22
   * (the cragfall-dunewell road edge overlapped its text by 0.8px;
   * now 2.1px clear, still 1px clear of the reedbridge ring).
   * Checker: verify/v140-nit1/realm-label-check.py, ALL CLEAR. */
  /* V154 LABELS: Dunewell dy -2 to 8 (plaque y158-170). Centred
   * on its ring put the plaque across the Saltquay-Dunewell road
   * line at y150-152, so the road vanished behind the plaque
   * (v152/v153 freeroam carried minor, legible but overlapping).
   * Below the road the plaque clears the road by 6px, the ring
   * bottom (160, plaque ends x182, ring starts x188), the south
   * lake (right edge 129) and the footer (top 178, gap 8px).
   * Nodes/roads unmoved.
   * V153 LABELS: Dunewell dy 2 to -2 (plaque y148-160 now
   * centred on its ring y144-160; the v152 before shot still
   * showed the plaque low-left with the ring up-right).
   * Cragfall dy -3 to -6 (plaque y80-92, gap to Barleyford
   * plaque y102-114 grows 7px to 10px; the pair still read
   * stacked in the v152 before shot). Nodes/roads unmoved.
   * V152 LABELS: Barleyford dy -6 to 0 and gap 24 to 20
   * (backing gap to Cragfall 1px to 7px, label nearer its
   * ring); Dunewell dy 9 to 2 and gap 16 to 14 (label sits
   * beside its ring, backing y152-164 clear of the footer
   * and the south lake). Nodes and roads unmoved.
   * V151 LABELS: Reedbridge dy -21 to -26 and Hollowmoot
   * dy 30 to 33 separate the stacked mid-map labels (9px
   * between backings, was 1px). Dunewell dy 15 to 9 and
   * gap 20 to 16 lift it clear of the footer (backing
   * y159-171, footer top 178) and the south lake (label
   * x131-180, lake right edge 129). Nodes/roads unmoved. */
  var REALM_PX = 0, REALM_PY = 0, REALM_PW = 256, REALM_PH = 192;
  var REALM_MONTHS = ['Kingmoon', 'Madmoon', 'Sagemoon', 'Huntmoon', 'Bardmoon'];
  var REALM_NODES = {
    gatehollow: { x: 40, y: 52, name: 'Gatehollow', type: 'town', map: 'gatehollow', label: 'right', dy: -7, gap: 15 /* V222 plaque tight to ring, pictogram smaller */, /* V217 dy -10 to -7, plaque centred on icon */ /* V195 gap 26 to 18, plaque tight to icon FFTA style */
      desc: 'Gatehollow: home town below the gate.' },
    dreamrest: { x: 210, y: 46, name: 'Dreamrest', type: 'town', map: 'dreamrest', label: 'left', dy: -4, gap: 15 /* V222 plaque tight to ring, pictogram smaller */, /* V195 gap 26 to 18 */
      desc: 'Dreamrest: snow town, ice and pines.' },
    cragfall: { x: 128, y: 88, name: 'Cragfall', type: 'mountain', story: true, label: 'left', dy: -6, gap: 15 /* V222 plaque tight to ring, pictogram smaller */, /* V215 gap 20 to 18, plaque tight to ring like towns */
      desc: 'Cragfall: the Trial road climbs here.' },
    saltquay: { x: 118, y: 150, name: 'Saltquay', type: 'town', map: 'saltquay', label: 'left', dy: -4, gap: 15 /* V222 plaque tight to ring, pictogram smaller */, /* V195 gap 24 to 18 */
      desc: 'Saltquay: harbor town and guild hall.' },
    barleyford: { x: 30, y: 104, name: 'Barleyford', type: 'plain', label: 'right', dy: -3, gap: 15 /* V222 plaque tight to ring, pictogram smaller */, /* V217 dy 0 to -3 gap 18 to 19, windmill blade clear */ /* V215 gap 20 to 18, plaque tight to ring */
      desc: 'Barleyford: barley plains, wild roams.' },
    reedbridge: { x: 216, y: 104, name: 'Reedbridge', type: 'river', label: 'left', dy: -11, gap: 15 /* V222 plaque tight to ring, pictogram smaller */, /* V217 dy -15 to -11, plaque tight to river icon */ /* V203 plaque beside its own ring, was dy -26 up by Hollowmoot */
      desc: 'Reedbridge: river crossing, ferries.' },
    dunewell: { x: 196, y: 152, name: 'Dunewell', type: 'desert', label: 'left', dy: 6, gap: 15 /* V222 plaque tight to ring, pictogram smaller */, /* V217 dy 8 to 6 gap 14 to 16, plaque up tight to dune icon */
      desc: 'Dunewell: dunes and a deep well.' },
    hollowmoot: { x: 228, y: 66, name: 'Hollowmoot', type: 'forest', label: 'left', dy: -5, gap: 15 /* V222 plaque tight to ring, pictogram smaller */, /* V210 gap 22 to 19, plaque tight to ring like the rest of the east cluster */ /* V193: gap 33 to 22, plaque ends x206 beside its own disc (ring starts x219), leader shortens from about 23px to about 12px so the plaque reads Hollowmoot, not Dreamrest/Reedbridge. Plaque y60-70 clears Dreamrest y41-51 and Reedbridge y77-87. Node unmoved. V190 dy -5 kept. */
      desc: 'Hollowmoot: old forest, moot oak.' }
  };
  var REALM_EDGES = [
    ['gatehollow', 'cragfall'], ['gatehollow', 'barleyford'],
    ['dreamrest', 'cragfall'], ['dreamrest', 'reedbridge'], ['dreamrest', 'hollowmoot'],
    ['cragfall', 'saltquay'], ['cragfall', 'dunewell'],
    ['barleyford', 'saltquay'], ['reedbridge', 'dunewell'],
    ['dunewell', 'saltquay'], ['hollowmoot', 'reedbridge']
  ];
  /* Engagement box layout, shared by draw and tap so the tap bands
   * can never drift from the painted rows. */
  var REALM_ENGAGE_BOX = { x: 48, y: 68, w: 160, h: 64 }; /* V174: h 56 to 64, Blocked line clears the Leave row and its selected band. Tap bands use fixed offsets, input unchanged. */
  function realmHash(x, y) {
    var h = (x * 374761393 + y * 668265263) ^ 0;
    h = (h ^ (h >> 13)) * 1274126177;
    return ((h ^ (h >> 16)) >>> 0) / 4294967295;
  }
  function realmRawNeighbors(id) {
    var out = [];
    for (var i = 0; i < REALM_EDGES.length; i++) {
      if (REALM_EDGES[i][0] === id) out.push(REALM_EDGES[i][1]);
      else if (REALM_EDGES[i][1] === id) out.push(REALM_EDGES[i][0]);
    }
    return out;
  }
  /* V233 FFTA MAP FIRST (Git-FED Dec 18): the Realm Map is the
   * first walking surface, so its roads open only when the story
   * opens them. Locks key on story flags only, never visitedMaps
   * or saltquayArrived, which Realm arrival itself can earn.
   * Stage 0, before the road gauntlet is won: no road is open, a
   * new player at Gatehollow cannot Realm-walk to Saltquay and
   * forge the arrival. Stage 1, real arrival done: only the
   * Cragfall to Saltquay road retraces. Stage 2, first scripted
   * grid battle won (arcBondkinAsked): the wild loop opens and
   * human clan Captains may engage. Stage 3, Main Mission 1
   * complete: every road opens, home towns included. */
  function realmFlags() {
    return (typeof FED13 !== 'undefined' && FED13.state && FED13.state.flags) || {};
  }
  function realmGridBattlesUnlocked() {
    var f = realmFlags();
    return !!(f.arcBondkinAsked || f.mainMission1Complete || f.trial2Complete);
  }
  function realmEdgeUnlocked(a, b) {
    var f = realmFlags();
    if (f.mainMission1Complete || f.trial2Complete) return true;
    var key = [a, b].sort().join('|');
    if (key === 'cragfall|saltquay') {
      return !!((f.roadGauntletWon && f.saltquayArrived) || f.arcBondkinAsked);
    }
    if (!realmGridBattlesUnlocked()) return false;
    return key === 'barleyford|saltquay' || key === 'dunewell|saltquay' ||
      key === 'cragfall|dunewell' || key === 'dunewell|reedbridge' ||
      key === 'hollowmoot|reedbridge';
  }
  function realmLockedReason(id) {
    var f = realmFlags();
    var name = (REALM_NODES[id] && REALM_NODES[id].name) || 'That road';
    if (!f.roadGauntletWon && !f.arcBondkinAsked) {
      return 'Locked: walk the road down first. ' + name + ' waits.';
    }
    if (!realmGridBattlesUnlocked()) {
      return 'Locked: win the first clan battle in Saltquay to open ' + name + '.';
    }
    return 'Locked: the home gate stays sealed until Main Mission 1 is complete.';
  }
  function realmNodeEnterable(id) {
    var node = REALM_NODES[id];
    if (!node || !node.map) return false;
    var f = realmFlags();
    if (f.mainMission1Complete || f.trial2Complete) return true;
    if (id === 'saltquay') return !!((f.roadGauntletWon && f.saltquayArrived) || f.arcBondkinAsked);
    if (realmCurNodeId() === id) return true;
    if (state.realmEntry === 'new' && id === 'gatehollow') return true;
    if (f.trialLossReturnedHome && isHomeTown(node.map)) return true;
    return false;
  }
  function realmNeighbors(id) {
    return realmRawNeighbors(id).filter(function (nb) { return realmEdgeUnlocked(id, nb); });
  }
  function realmDistances(from) {
    var dist = {}; dist[from] = 0;
    var q = [from];
    while (q.length) {
      var cur = q.shift();
      realmNeighbors(cur).forEach(function (nb) {
        if (dist[nb] === undefined) { dist[nb] = dist[cur] + 1; q.push(nb); }
      });
    }
    return dist;
  }
  function realmBfs(from, to) {
    if (from === to) return [];
    var prev = {}; prev[from] = null;
    var q = [from];
    while (q.length) {
      var cur = q.shift();
      var nbs = realmNeighbors(cur);
      for (var i = 0; i < nbs.length; i++) {
        var nb = nbs[i];
        if (prev[nb] !== undefined) continue;
        prev[nb] = cur;
        if (nb === to) {
          var path = []; var c = to;
          while (c !== null && c !== from) { path.unshift(c); c = prev[c]; }
          return path;
        }
        q.push(nb);
      }
    }
    return null;
  }
  function realmFarthestNode(fromId, exclude) {
    var dists = realmDistances(fromId);
    var best = null, bestD = -1;
    Object.keys(REALM_NODES).forEach(function (id) {
      if (id === fromId) return;
      if (exclude && exclude.indexOf(id) !== -1) return;
      var d = dists[id];
      if (d == null) return;
      if (d > bestD) { bestD = d; best = id; }
    });
    return best;
  }
  function realmDate() {
    var day = state.realmDay || 1;
    var mi = Math.floor((day - 1) / 20) % REALM_MONTHS.length;
    return { month: REALM_MONTHS[mi], day: ((day - 1) % 20) + 1 };
  }
  /* V173 DAY PHASE: one move is one day, and the chart now
   * shows it. Phase cycles day, dusk, night, dawn by realmDay
   * so every arrival visibly changes the light. Paint and
   * notice only; the calendar math above is unchanged. */
  function realmPhase() {
    var names = ['DAY', 'DUSK', 'NIGHT', 'DAWN'];
    return names[(((state.realmDay || 1) - 1) % 4 + 4) % 4];
  }
  function realmDayNotice(moved) {
    var day = state.realmDay || 1;
    var roamers = state.realmRoamers || [];
    if (!roamers.length) return 'DAY ' + day + ': the roads are quiet.';
    var r = roamers[day % roamers.length];
    var node = REALM_NODES[r.node];
    if (!node) return '';
    if (day % 3 === 0 && node.type === 'town') {
      return 'DAY ' + day + ': ' + r.name + ' threatens ' + node.name + '!';
    }
    if (day % 4 === 0) {
      return 'DAY ' + day + ': ' + r.name + ' spotted near ' + node.name + '.';
    }
    var mv = null;
    (moved || []).forEach(function (m) { if (m.name === r.name) mv = m; });
    if (mv && mv.from !== mv.to) {
      return 'DAY ' + day + ': ' + r.name + ' moved to ' + node.name + '.';
    }
    return 'DAY ' + day + ': ' + r.name + ' holds ' + node.name + '.';
  }
  function realmCurNodeId() {
    var realmParent = { harbor_house: 'saltquay', saltquay_cottage: 'saltquay', gatehollow_home: 'gatehollow' };
    var curId = realmParent[state.mapId] || state.mapId;
    if (curId === 'road') { curId = 'gatehollow'; }
    if (!REALM_NODES[curId]) { curId = 'gatehollow'; }
    return curId;
  }
  function realmSeedRoamers() {
    /* V233: seed by raw chart distance, so the human clans start
     * far east even while every road is story-locked. */
    var dists = {};
    dists[state.realmNode] = 0;
    var seedQ = [state.realmNode];
    while (seedQ.length) {
      var seedCur = seedQ.shift();
      realmRawNeighbors(seedCur).forEach(function (nb) {
        if (dists[nb] === undefined) { dists[nb] = dists[seedCur] + 1; seedQ.push(nb); }
      });
    }
    var ids = Object.keys(REALM_NODES).filter(function (id) { return id !== state.realmNode; });
    ids.sort(function (a, b) { return (dists[b] || 0) - (dists[a] || 0); });
    var names = ['Clan Ash', 'Clan Ember'];
    state.realmRoamers = ids.slice(0, 2).map(function (id, i) { return { node: id, name: names[i] }; });
  }
  function realmSpawnReplacement() {
    var roamers = state.realmRoamers || [];
    var taken = [state.realmNode];
    roamers.forEach(function (r) { taken.push(r.node); });
    var far = realmFarthestNode(state.realmNode, taken);
    if (!far) return;
    var names = ['Clan Ash', 'Clan Ember'];
    var used = {};
    roamers.forEach(function (r) { used[r.name] = true; });
    var name = used[names[0]] ? names[1] : names[0];
    roamers.push({ node: far, name: name });
    return { node: far, name: name };
  }
  function realmMapOpen(entry) {
    if (!state.realmNode || !REALM_NODES[state.realmNode]) { state.realmNode = realmCurNodeId(); }
    if (!state.realmRoamers || !state.realmRoamers.length) { realmSeedRoamers(); }
    state.realmAnim = null;
    state.realmPath = [];
    state.realmEngage = null;
    state.realmInfo = '';
    state.realmDest = null;
    state.realmNotice = '';
    state.realmEntry = entry || 'menu';
    state.mode = 'realmmap';
  }
  /* V233 XIV LOADING (Git-FED Dec 18): his watercolor art is the
   * fake loading screen when New Game or Continue loads into the
   * Realm Map. The bar fills, then the screen waits. It only
   * goes away on an actual click, tap, or confirm press, never
   * on a timer. The asset is preloaded in index.html and here. */
  function realmOpenWithLoading(entry) {
    realmMapOpen(entry);
    ov3Image('xiv-loading-screen.png');
    state.realmLoading = { startedAt: Date.now(), entry: entry };
    state.mode = 'realmloading';
  }
  function realmLoadingDismiss() {
    if (state.mode !== 'realmloading') return false;
    state.realmLoading = null;
    clearHeld();
    state.mode = 'realmmap';
    return true;
  }
  function realmStartPath(path) {
    if (!path || !path.length || state.realmAnim) return;
    /* V233: every leg must be story-unlocked before queueing. A
     * locked leg spends no day, moves no clan, marks nothing. */
    var legFrom = state.realmNode;
    for (var li = 0; li < path.length; li++) {
      if (!realmEdgeUnlocked(legFrom, path[li])) {
        state.realmInfo = realmLockedReason(path[li]);
        state.realmNotice = state.realmInfo;
        return;
      }
      legFrom = path[li];
    }
    /* V173 ROUTE DAYS: picking a town 4 spots away shows 4
     * days at once and counts down one per arrival. Travel
     * itself is unchanged, one section is still one day. */
    state.realmDest = { target: path[path.length - 1], total: path.length, left: path.length };
    /* V174: the per-day clan notice is NOT cleared at departure.
     * It stays visible in the footer under the route banner
     * while travelling, and each arrival replaces it. */
    state.realmPath = path.slice(1);
    state.realmAnim = { from: state.realmNode, to: path[0], t0: Date.now(), dur: 380 };
    owFootstep();
  }
  /* V202 B-CANCEL: B cancels the queued route at the next node
   * (tested semantics), but the countdown banner, gold preview
   * and days-away info must clear at press time, not on arrival.
   * Before, only realmPath cleared, so TO <town>: N DAYS kept
   * painting for the rest of the leg and B read as dead. The
   * in-flight leg still arrives (+1 day, roamer check), arrival
   * overwrites the notice. One helper for keyboard + touch B. */
  function realmCancelRoute() {
    state.realmPath = [];
    state.realmDest = null;
    state.realmInfo = '';
    state.realmNotice = 'Route cancelled.';
  }
  function realmStep(dir) {
    if (state.mode !== 'realmmap' || state.realmAnim || state.realmEngage ||
        (state.realmPath && state.realmPath.length)) return;
    var cur = REALM_NODES[state.realmNode];
    if (!cur) return;
    var v = DIR_VEC[dir];
    if (!v) return;
    var best = null, bestScore = 0.3;
    var rawBest = null, rawBestScore = 0.3;
    realmRawNeighbors(state.realmNode).forEach(function (id) {
      var n = REALM_NODES[id];
      var dx = n.x - cur.x, dy = n.y - cur.y;
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      var score = (dx * v[0] + dy * v[1]) / len;
      if (score > rawBestScore) { rawBestScore = score; rawBest = id; }
      if (realmEdgeUnlocked(state.realmNode, id) && score > bestScore) { bestScore = score; best = id; }
    });
    /* V233: pressing toward a locked road says why, in game, and
     * spends no day. It never reroutes the walker somewhere else. */
    if (rawBest && !realmEdgeUnlocked(state.realmNode, rawBest) && rawBestScore >= bestScore) {
      state.realmInfo = realmLockedReason(rawBest);
      state.realmNotice = state.realmInfo;
      return;
    }
    if (!best) return;
    state.realmInfo = '';
    realmStartPath([best]);
  }
  function realmMapTick() {
    var anim = state.realmAnim;
    if (!anim) return;
    if (Date.now() - anim.t0 < anim.dur) return;
    state.realmAnim = null;
    realmArrive(anim.to, anim.from);
  }
  /* V219 ENGAGE-LOOP FIX: after a Leave, the node just left is
   * grace-barred to every roamer for the one immediate retry
   * arrival. Without it, a camper boxed in by the other roamer
   * (Ash hollowmoot, Ember reedbridge, player cragfall) had
   * Dreamrest as its only legal move on retry and bumped the
   * player back into the engagement box forever, 12 attempts
   * in the Dec 16 play hour. Node-wide, not roamer-only, so the
   * other clan cannot bump instead. realmArrive increments the
   * day before roamers move, so untilDay = leave day + 1 covers
   * exactly the retry, then expires. */
  function realmGraceActive(node) {
    var g = state.realmGrace;
    return !!(g && g.node === node && (state.realmDay || 1) <= g.untilDay);
  }
  function realmMoveRoamers() {
    var roamers = state.realmRoamers || [];
    state.realmMoved = [];
    for (var i = 0; i < roamers.length; i++) {
      var r = roamers[i];
      var opts = realmNeighbors(r.node).filter(function (id) {
        if (realmGraceActive(id)) return false; /* V219 grace after Leave */
        /* V233: no Final Fantasy battles until unlocked, so a
         * human clan Captain never moves onto the player early. */
        if (!realmGridBattlesUnlocked() && id === state.realmNode) return false;
        for (var j = 0; j < roamers.length; j++) {
          if (j !== i && roamers[j].node === id) return false;
        }
        return true;
      });
      if (!opts.length) continue;
      var fromNode = r.node;
      r.node = opts[Math.floor(Math.random() * opts.length)];
      state.realmMoved.push({ name: r.name, from: fromNode, to: r.node });
      if (r.node === state.realmNode) return r;
    }
    return null;
  }
  function realmArrive(to, prevNode) {
    /* V233 defense in depth: a locked leg never arrives, even
     * from stale queued state. No day, no visited mark, no clan
     * move. The walker stays on the previous node. */
    if (prevNode && REALM_NODES[prevNode] && !realmEdgeUnlocked(prevNode, to)) {
      state.realmNode = prevNode;
      state.realmPath = [];
      state.realmDest = null;
      state.realmInfo = realmLockedReason(to);
      state.realmNotice = state.realmInfo;
      return;
    }
    state.realmNode = to;
    /* V203 REALM VISITED: arriving marks the node visited, so the
     * five nodes with no field map (Cragfall, Barleyford,
     * Reedbridge, Dunewell, Hollowmoot) earn their pictogram
     * instead of staying plain gold discs forever. saveGame below
     * persists it on every arrival path. */
    if (!state.visitedMaps) state.visitedMaps = {};
    state.visitedMaps[to] = true;
    state.realmDay = (state.realmDay || 1) + 1;
    state.realmInfo = '';
    var roamers = state.realmRoamers || [];
    var i;
    var steppedAside = null;
    for (i = 0; i < roamers.length; i++) {
      if (roamers[i].node === to && !realmGraceActive(to)) {
        if (!realmGridBattlesUnlocked()) {
          /* V233: pre-unlock the human clan steps aside. No
           * engagement box, no Fight row, no grid battle, and
           * the route keeps walking. */
          state.realmGrace = { node: to, untilDay: state.realmDay + 1 };
          realmMoveOneRoamer(roamers[i]);
          steppedAside = roamers[i];
          break;
        }
        state.realmPath = [];
        state.realmDest = null;
        state.realmNotice = 'DAY ' + state.realmDay + ': ' + roamers[i].name + ' blocks ' + REALM_NODES[to].name + '!';
        realmStartEngage(roamers[i], prevNode);
        saveGame();
        return;
      }
    }
    var bumped = realmMoveRoamers();
    if (state.realmDest) {
      state.realmDest.left = Math.max(0, state.realmDest.left - 1);
      /* V174: no legs left means the route is over, including a
       * B-cancelled route, so no stale TO banner while standing. */
      if (!state.realmDest.left || !(state.realmPath && state.realmPath.length)) state.realmDest = null;
    }
    /* V173 DAY TICK: every day that passes, something happens
     * on the chart and the banner says what. Existing roamers
     * only, no new system beyond the notice. */
    state.realmNotice = realmDayNotice(state.realmMoved);
    if (steppedAside) {
      state.realmNotice = 'DAY ' + state.realmDay + ': ' + steppedAside.name +
        ' stepped aside. Battles locked yet.';
    }
    if (bumped && !realmGridBattlesUnlocked()) {
      state.realmGrace = { node: to, untilDay: state.realmDay + 1 };
      realmMoveOneRoamer(bumped);
      state.realmNotice = 'DAY ' + state.realmDay + ': ' + bumped.name +
        ' stepped aside. Battles locked yet.';
      bumped = null;
    }
    if (bumped) {
      state.realmPath = [];
      state.realmDest = null;
      realmStartEngage(bumped, prevNode);
      saveGame();
      return;
    }
    saveGame();
    if (state.realmPath && state.realmPath.length) {
      var next = state.realmPath[0];
      state.realmPath = state.realmPath.slice(1);
      state.realmAnim = { from: to, to: next, t0: Date.now(), dur: 380 };
      owFootstep();
    }
  }
  function realmStartEngage(roamer, prevNode) {
    if (!realmGridBattlesUnlocked()) {
      /* V233: the engagement box never opens pre-unlock. */
      if (roamer) {
        state.realmGrace = { node: state.realmNode, untilDay: (state.realmDay || 1) + 1 };
        realmMoveOneRoamer(roamer);
        state.realmNotice = roamer.name + ' stepped aside. Battles locked yet.';
      }
      state.realmPath = [];
      state.realmAnim = null;
      return;
    }
    state.realmEngage = { roamer: roamer, prevNode: prevNode, sel: 0 };
    state.realmPath = [];
    state.realmAnim = null;
    owSfx('confirm');
  }
  function realmShowInfo(id) {
    var node = REALM_NODES[id];
    if (!node) return;
    state.realmInfo = node.desc;
    /* V173: info on a far place states the walk in days. */
    if (id !== state.realmNode) {
      var p = realmBfs(state.realmNode, id);
      if (p && p.length) {
        state.realmInfo += ' ' + p.length + (p.length === 1 ? ' day' : ' days') + ' away.';
      } else {
        state.realmInfo += ' ' + realmLockedReason(id);
      }
    } else if (node.map && !realmNodeEnterable(id) &&
        !(state.realmEntry === 'continue' && realmCurNodeId() === id)) {
      state.realmInfo += ' ' + realmLockedReason(id);
    }
  }
  function realmMapConfirm() {
    if (state.mode !== 'realmmap') return;
    if (state.realmEngage) {
      if (state.realmEngage.sel === 0) realmEngageFight();
      else realmEngageLeave();
      return;
    }
    if (state.realmAnim || (state.realmPath && state.realmPath.length)) return;
    var node = REALM_NODES[state.realmNode];
    if (!node) return;
    if (node.map) {
      /* V233: confirming the town you already stand in on a new
       * game or Continue drops into that exact Pokemon field,
       * saved tile and interior included. Confirming any other
       * town needs the story to have opened it, so Realm entry
       * can never forge Saltquay arrival or re-enter a sealed
       * home town early. */
      var exactField = (state.realmEntry === 'new' || state.realmEntry === 'continue') &&
        realmCurNodeId() === state.realmNode;
      if (exactField) {
        var wasNew = state.realmEntry === 'new';
        state.realmEntry = null;
        clearHeld();
        state.mode = 'field';
        if (wasNew) saveGame();
        return;
      }
      if (!realmNodeEnterable(state.realmNode)) {
        state.realmInfo = realmLockedReason(state.realmNode);
        state.realmNotice = state.realmInfo;
        return;
      }
      state.realmEntry = null;
      loadMap(node.map);
      return;
    }
    realmShowInfo(state.realmNode);
  }
  /* V118 FIX (finish, touch seg2): a Leave used to leave the camping
   * roamer on the bump node, so tapping the same node again bumped
   * again and burned another day, forever, with no way through except
   * walking elsewhere first. The camper steps aside when the player
   * backs off, so a retry can reach the node. Never onto the player's
   * node or the other roamer's node; if boxed in, it stays. */
  function realmMoveOneRoamer(roamer) {
    if (!roamer) return;
    var roamers = state.realmRoamers || [];
    var opts = realmNeighbors(roamer.node).filter(function (id) {
      if (id === state.realmNode) return false;
      for (var j = 0; j < roamers.length; j++) {
        if (roamers[j] !== roamer && roamers[j].node === id) return false;
      }
      return true;
    });
    if (!opts.length) return;
    roamer.node = opts[Math.floor(Math.random() * opts.length)];
  }
  function realmEngageLeave() {
    var eng = state.realmEngage;
    state.realmEngage = null;
    if (eng && eng.prevNode && REALM_NODES[eng.prevNode]) { state.realmNode = eng.prevNode; }
    if (eng && eng.roamer) {
      var roamerFrom = eng.roamer.node;
      state.realmGrace = { node: roamerFrom, untilDay: (state.realmDay || 1) + 1 };
      realmMoveOneRoamer(eng.roamer);
      /* V174: the red blocks notice is stale the moment the
       * player leaves and the clan steps aside. Replace it
       * with the new fact so no false banner persists. */
      if (REALM_NODES[eng.roamer.node]) {
        state.realmNotice = 'DAY ' + (state.realmDay || 1) + ': ' + eng.roamer.name +
          (eng.roamer.node !== roamerFrom
            ? ' stepped aside to ' + REALM_NODES[eng.roamer.node].name + '.'
            : ' holds ' + REALM_NODES[eng.roamer.node].name + '.');
      } else {
        state.realmNotice = '';
      }
    }
    saveGame();
  }
  function realmEngageFight() {
    var eng = state.realmEngage;
    if (!eng) return;
    if (!realmGridBattlesUnlocked()) {
      /* V233 defense in depth: even stale engage state cannot
       * start a Final Fantasy grid battle before the unlock. */
      state.realmInfo = 'Clan battles unlock after the first grid battle in Saltquay.';
      realmEngageLeave();
      state.realmNotice = state.realmInfo;
      return;
    }
    var party = (FED13.state && FED13.state.party) || [];
    var wild = null, bond = null;
    for (var i = 0; i < party.length; i++) {
      var p = party[i];
      if (!p) continue;
      var k = String(p.kind || '').toLowerCase();
      if (!wild && k === 'wildlife') wild = p;
      if (!bond && k === 'bondkin') bond = p;
    }
    if (!wild) {
      state.realmInfo = 'You have no Wildlife at your side to battle with.';
      return;
    }
    /* V118: the full roster goes through the engine wrapper, so
     * firstGridBattle stays false (no first-grid Saltwake script,
     * no asking scene) and the grid builds the given units. Foe
     * count matches the player count: one rival against a lone
     * Wildlife, two against a Wildlife and a Bondkin. HP syncs
     * back through persistGridToParty, which matches by name. */
    var units = [{ name: wild.name, kind: 'Wildlife', side: 'me', x: 0, y: 2, hp: wild.hp, maxHp: wild.maxHp }];
    if (bond) { units.push({ name: bond.name, kind: 'Bondkin', side: 'me', x: 0, y: 3, hp: bond.hp, maxHp: bond.maxHp }); }
    units.push({ name: 'Rival Cutthroat', kind: 'Mankind', side: 'foe', x: 5, y: 1, hp: 30, maxHp: 30 });
    if (units.length > 2) { units.push({ name: 'Rival Lookout', kind: 'Mankind', side: 'foe', x: 5, y: 4, hp: 26, maxHp: 26 }); }
    if (typeof FED13 === 'undefined' || typeof FED13.startGridBattle !== 'function') {
      /* Fallback: the grid entry is not loaded, so there is no
       * honest fight to start. Step back like a Leave instead of
       * conjuring a 1v1 against a species that is not a clan. */
      state.realmInfo = 'The road battle is not ready. Step back and try again.';
      return;
    }
    FED13.startGridBattle(units, function (result) { onRoamerBattleEnd(result); }, { map: 'grass' });
  }
  function onRoamerBattleEnd(result) {
    var eng = state.realmEngage;
    state.realmEngage = null;
    if (result && result.victory && eng && eng.roamer) {
      state.realmRoamers = (state.realmRoamers || []).filter(function (r) { return r !== eng.roamer; });
      var spawned = realmSpawnReplacement();
      if (spawned && REALM_NODES[spawned.node]) {
        state.realmNotice = 'DAY ' + (state.realmDay || 1) + ': ' + spawned.name +
          ' appeared near ' + REALM_NODES[spawned.node].name + '.';
      }
    } else if (eng && eng.prevNode && REALM_NODES[eng.prevNode]) {
      state.realmNode = eng.prevNode;
      /* V174: after a defeat the blocks banner is stale too. */
      if (eng.roamer && REALM_NODES[eng.roamer.node]) {
        state.realmNotice = 'DAY ' + (state.realmDay || 1) + ': ' + eng.roamer.name +
          ' holds ' + REALM_NODES[eng.roamer.node].name + '.';
      }
    }
    /* V174: victory with no replacement spawned leaves a blocks
     * notice naming a clan that is gone. Clear it. */
    if (result && result.victory && state.realmNotice &&
        state.realmNotice.indexOf('blocks') !== -1) {
      state.realmNotice = '';
    }
    saveGame();
  }
  function realmTap(vx, vy) {
    if (state.realmEngage) {
      var b = REALM_ENGAGE_BOX;
      if (vx >= REALM_PX + b.x && vx <= REALM_PX + b.x + b.w) {
        if (vy >= REALM_PY + b.y + 20 && vy < REALM_PY + b.y + 34) {
          state.realmEngage.sel = 0; realmMapConfirm(); return;
        }
        if (vy >= REALM_PY + b.y + 34 && vy < REALM_PY + b.y + 48) {
          state.realmEngage.sel = 1; realmMapConfirm(); return;
        }
      }
      return;
    }
    if (state.realmAnim || (state.realmPath && state.realmPath.length)) return;
    var best = null, bestD = 15;
    Object.keys(REALM_NODES).forEach(function (id) {
      var n = REALM_NODES[id];
      var sx = REALM_PX + n.x, sy = REALM_PY + n.y;
      var d = Math.sqrt((vx - sx) * (vx - sx) + (vy - sy) * (vy - sy));
      if (d < bestD) { bestD = d; best = id; }
    });
    if (!best) return;
    if (best === state.realmNode) { realmMapConfirm(); return; }
    var path = realmBfs(state.realmNode, best);
    if (path && path.length) {
      state.realmInfo = REALM_NODES[best].desc + ' ' + path.length +
        (path.length === 1 ? ' day' : ' days') + ' away.';
      realmStartPath(path);
    } else {
      /* V233: tapping a locked place says why and walks nowhere.
       * No day spent, no visited mark, no route queued. */
      state.realmInfo = realmLockedReason(best);
      state.realmNotice = state.realmInfo;
    }
  }
  function drawRealmIcon(ctx, type, cx, cy, id) {
    ctx.save();
    if (type === 'town') {
      /* V158: FFTA town pictogram bolder. Ink-outlined walls and
       * roofs, chimney, lit windows, ground shadow, all in ring. */
      ctx.fillStyle = 'rgba(60,40,15,0.25)';
      ctx.beginPath(); ctx.ellipse(cx, cy + 6, 7, 1.6, 0, 0, Math.PI * 2); ctx.fill();
      /* V168 TOWN ICONS (audit part01 #7): the three towns shared
       * one pictogram and Saltquay the harbor had no harbor. Each
       * town now carries its own silhouette inside the same ring,
       * FFTA2 style: a stone gate arch behind Gatehollow roofs,
       * a mast and sail behind Saltquay, a guild hall tower
       * behind Dreamrest. Backdrops paint before the houses so
       * the roofs overlap them; ring and footprint unchanged. */
      if (id === 'gatehollow') {
        ctx.fillStyle = '#9a8a72';
        ctx.fillRect(cx - 7.5, cy - 2, 2, 7);
        ctx.fillRect(cx + 5.5, cy - 2, 2, 7);
        ctx.strokeStyle = '#9a8a72';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cx, cy - 2, 6.5, Math.PI, 0); ctx.stroke();
        ctx.strokeStyle = 'rgba(74,58,36,0.85)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(cx, cy - 2, 7.5, Math.PI, 0); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy - 2, 5.5, Math.PI, 0); ctx.stroke();
        ctx.strokeRect(cx - 7.5, cy - 2, 2, 7);
        ctx.strokeRect(cx + 5.5, cy - 2, 2, 7);
        ctx.fillStyle = '#c8b490';
        ctx.fillRect(cx - 0.8, cy - 9.2, 1.6, 2.2);
      } else if (id === 'saltquay') {
        ctx.strokeStyle = '#5a3a22';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(cx + 6.2, cy + 1); ctx.lineTo(cx + 6.2, cy - 8); ctx.stroke();
        ctx.fillStyle = '#f6e8c2';
        ctx.beginPath();
        ctx.moveTo(cx + 5.8, cy - 7.8); ctx.lineTo(cx + 5.8, cy - 2.2); ctx.lineTo(cx + 1.2, cy - 2.2);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(90,58,34,0.85)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx + 5.8, cy - 7.8); ctx.lineTo(cx + 5.8, cy - 2.2); ctx.lineTo(cx + 1.2, cy - 2.2);
        ctx.closePath(); ctx.stroke();
        ctx.fillStyle = '#2a5a8a';
        ctx.beginPath();
        ctx.moveTo(cx + 6.2, cy - 8); ctx.lineTo(cx + 8.2, cy - 7.2); ctx.lineTo(cx + 6.2, cy - 6.4);
        ctx.closePath(); ctx.fill();
      } else if (id === 'dreamrest') {
        ctx.fillStyle = '#d8c8a8';
        ctx.fillRect(cx - 1.6, cy - 6, 3.2, 7);
        ctx.strokeStyle = 'rgba(90,58,34,0.8)';
        ctx.lineWidth = 1;
        ctx.strokeRect(cx - 1.6, cy - 6, 3.2, 7);
        ctx.fillStyle = '#7a4a6a';
        ctx.beginPath();
        ctx.moveTo(cx - 2.4, cy - 6); ctx.lineTo(cx, cy - 8.6); ctx.lineTo(cx + 2.4, cy - 6);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e8c838';
        ctx.fillRect(cx - 0.7, cy - 5, 1.4, 1.8);
      }
      ctx.fillStyle = '#e8dcc0';
      ctx.fillRect(cx - 6, cy, 5, 5);
      ctx.fillRect(cx + 1, cy - 1, 5, 6);
      ctx.strokeStyle = 'rgba(90,58,34,0.8)';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - 5.5, cy + 0.5, 4, 4);
      ctx.strokeRect(cx + 1.5, cy - 0.5, 4, 5);
      ctx.fillStyle = '#7a6a5a';
      ctx.fillRect(cx + 4, cy - 6, 2, 3);
      ctx.fillStyle = '#a84a3a';
      ctx.beginPath(); ctx.moveTo(cx - 7, cy + 1); ctx.lineTo(cx - 3.5, cy - 4); ctx.lineTo(cx, cy + 1); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + 3.5, cy - 5); ctx.lineTo(cx + 7, cy); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#6e2f22';
      ctx.beginPath(); ctx.moveTo(cx - 7, cy + 1); ctx.lineTo(cx - 3.5, cy - 4); ctx.lineTo(cx, cy + 1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + 3.5, cy - 5); ctx.lineTo(cx + 7, cy); ctx.stroke();
      ctx.fillStyle = '#5a3a22';
      ctx.fillRect(cx + 3, cy + 3, 2, 3);
      ctx.fillStyle = '#e8c838';
      ctx.fillRect(cx - 5, cy + 2, 2, 2);
      /* V165 TOWN ICON: pale roof ridge light on both slopes,
       * a second lit window and a wall shade strip, so the
       * settlement pictogram reads painted like the FFTA town
       * icon instead of flat roof triangles. All inside ring. */
      ctx.strokeStyle = 'rgba(255,214,170,0.85)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx - 7, cy + 1); ctx.lineTo(cx - 3.5, cy - 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + 3.5, cy - 5); ctx.stroke();
      ctx.fillStyle = '#e8c838';
      ctx.fillRect(cx + 1.8, cy + 1.6, 1.6, 1.6);
      ctx.fillStyle = 'rgba(122,90,52,0.45)';
      ctx.fillRect(cx - 6, cy + 4.2, 12, 0.9);
      /* V168 TOWN ICONS: front marks per town, over the walls:
       * Saltquay anchor at the wall base, Dreamrest guild banner
       * flying from the hall tower. Gatehollow arch already reads
       * behind the roofs. All inside the ring. */
      if (id === 'saltquay') {
        ctx.strokeStyle = '#2a4a6a';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(cx - 0.4, cy + 0.6, 1.1, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - 0.4, cy + 1.7); ctx.lineTo(cx - 0.4, cy + 5.6);
        ctx.moveTo(cx - 2, cy + 2.6); ctx.lineTo(cx + 1.2, cy + 2.6);
        ctx.stroke();
        ctx.beginPath(); ctx.arc(cx - 0.4, cy + 3.4, 2.1, Math.PI * 0.12, Math.PI * 0.88); ctx.stroke();
      } else if (id === 'dreamrest') {
        ctx.strokeStyle = '#5a3a22';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(cx, cy - 8.6); ctx.lineTo(cx, cy - 11.4); ctx.stroke();
        ctx.fillStyle = '#a83a5a';
        ctx.beginPath();
        ctx.moveTo(cx, cy - 11.4); ctx.lineTo(cx + 5.2, cy - 10.2); ctx.lineTo(cx, cy - 8.8);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(90,26,44,0.9)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 11.4); ctx.lineTo(cx + 5.2, cy - 10.2); ctx.lineTo(cx, cy - 8.8);
        ctx.closePath(); ctx.stroke();
        ctx.fillStyle = '#e8c838';
        ctx.fillRect(cx + 1, cy - 10.6, 1.4, 1.4);
      }
    } else if (type === 'plain') {
      /* V158: plain reads as FFTA open ground. Low hill line and
       * sun fleck behind bolder grass tufts. V159: ground shadow
       * to match town and mountain pictograms. */
      ctx.fillStyle = 'rgba(60,40,15,0.22)';
      ctx.beginPath(); ctx.ellipse(cx, cy + 6, 7, 1.5, 0, 0, Math.PI * 2); ctx.fill();
      /* V205 BARLEYFORD: plain icon minus the east details the
       * windmill overlay covers. Two stacked pictograms in a
       * 16px disc read as mud at 1x (play hour Dec 16 05:45);
       * FFTA icons carry one bold silhouette. Sun, east wheat
       * head and east grass tuft are Barleyford-deleted; west
       * sheaf reads plain, east windmill reads place. */
      if (id !== 'barleyford') {
        ctx.fillStyle = '#e8b03a';
        ctx.beginPath(); ctx.arc(cx + 4, cy - 4, 2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = '#7a9a4a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - 7, cy + 5);
      ctx.quadraticCurveTo(cx - 2, cy + 1, cx + 2, cy + 4);
      ctx.quadraticCurveTo(cx + 5, cy + 6, cx + 7, cy + 5);
      ctx.stroke();
      /* V165 PLAIN ICON: gold wheat heads on the outer tufts
       * and a soft hill shade under the crest, the FFTA plain
       * read of open worked ground. Inside the ring. */
      ctx.fillStyle = '#d9a441';
      /* V226: west gold head deleted for Barleyford, the V225
       * sheaf stands there; one silhouette per half-disc. */
      if (id !== 'barleyford') { ctx.beginPath(); ctx.ellipse(cx - 5, cy - 3.4, 1, 1.7, 0.3, 0, Math.PI * 2); ctx.fill(); }
      if (id !== 'barleyford') { ctx.beginPath(); ctx.ellipse(cx + 5, cy - 3.4, 1, 1.7, -0.3, 0, Math.PI * 2); ctx.fill(); }
      ctx.strokeStyle = 'rgba(90,120,50,0.5)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy + 6);
      ctx.quadraticCurveTo(cx, cy + 3.4, cx + 6, cy + 6);
      ctx.stroke();
      /* V167 PLAIN ICON (audit part01 #3): a bound barley sheaf
       * with dark stems and a tie band in the centre, so the
       * plain pictogram carries dark ink on its pale green disc
       * instead of washing out. Inside the ring. */
      if (id !== 'barleyford') { /* V206 one silhouette: windmill only */
      ctx.strokeStyle = '#5a4416';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - 2.2, cy + 5); ctx.lineTo(cx - 1.2, cy - 4);
      ctx.moveTo(cx, cy + 5); ctx.lineTo(cx, cy - 5);
      ctx.moveTo(cx + 2.2, cy + 5); ctx.lineTo(cx + 1.2, cy - 4);
      ctx.stroke();
      ctx.fillStyle = '#b57f1e'; /* V205 sheaf deeper, survives ghost wash */
      ctx.strokeStyle = '#5a4416'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.ellipse(cx - 1.4, cy - 4.6, 1.1, 2, 0.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx, cy - 5.4, 1.1, 2.1, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx + 1.4, cy - 4.6, 1.1, 2, -0.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#7a3a1e';
      ctx.fillRect(cx - 2.4, cy + 1.4, 4.8, 1.6);
      }
      ctx.strokeStyle = '#2e6b22';
      ctx.lineWidth = 1.6;
      (id === 'barleyford' ? [] : [-5, 5]).forEach(function (dx) { /* V226 west tuft deleted for Barleyford, sheaf replaces it */
        ctx.beginPath();
        ctx.moveTo(cx + dx, cy + 4); ctx.lineTo(cx + dx - 2, cy - 2);
        ctx.moveTo(cx + dx, cy + 4); ctx.lineTo(cx + dx, cy - 3);
        ctx.moveTo(cx + dx, cy + 4); ctx.lineTo(cx + dx + 2, cy - 2);
        ctx.stroke();
      });
    } else if (type === 'mountain') {
      /* V158: shaded facets and ink ridge lines, FFTA peak depth. */
      ctx.fillStyle = 'rgba(60,40,15,0.25)';
      ctx.beginPath(); ctx.ellipse(cx, cy + 6, 7.5, 1.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8a8a92';
      ctx.beginPath(); ctx.moveTo(cx - 7, cy + 5); ctx.lineTo(cx - 2, cy - 5); ctx.lineTo(cx + 3, cy + 5); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx - 2, cy + 5); ctx.lineTo(cx + 3, cy - 6); ctx.lineTo(cx + 8, cy + 5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(70,72,88,0.5)';
      ctx.beginPath(); ctx.moveTo(cx - 2, cy - 5); ctx.lineTo(cx + 3, cy + 5); ctx.lineTo(cx - 2, cy + 5); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx + 3, cy - 6); ctx.lineTo(cx + 8, cy + 5); ctx.lineTo(cx + 3, cy + 5); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(60,60,74,0.75)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx - 7, cy + 5); ctx.lineTo(cx - 2, cy - 5); ctx.lineTo(cx + 3, cy + 5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - 2, cy + 5); ctx.lineTo(cx + 3, cy - 6); ctx.lineTo(cx + 8, cy + 5); ctx.stroke();
      ctx.fillStyle = '#f4f4f4';
      ctx.beginPath(); ctx.moveTo(cx - 4, cy - 2); ctx.lineTo(cx - 2, cy - 5); ctx.lineTo(cx, cy - 2); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx + 1, cy - 3); ctx.lineTo(cx + 3, cy - 6); ctx.lineTo(cx + 5, cy - 3); ctx.closePath(); ctx.fill();
      /* V165 MOUNTAIN ICON: ink hatch strokes down both shaded
       * facets and scree dots at the base, matching the chart
       * peaks so the node pictogram and the ridge paint agree. */
      ctx.strokeStyle = 'rgba(52,54,70,0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - 1, cy); ctx.lineTo(cx + 1.4, cy + 2);
      ctx.moveTo(cx + 4, cy - 1); ctx.lineTo(cx + 6.2, cy + 1.4);
      ctx.moveTo(cx + 3.6, cy + 1.6); ctx.lineTo(cx + 6, cy + 3.8);
      ctx.stroke();
      ctx.fillStyle = 'rgba(96,96,110,0.65)';
      ctx.fillRect(cx - 6.4, cy + 5.6, 1.4, 1);
      ctx.fillRect(cx + 5.6, cy + 5.6, 1.4, 1);
      /* V227 CRAGFALL: dark crag crack zigzag and a pale fall
       * streak down the centre peak, so the story mountain
       * reads crag and falling water, not a soft grey blob.
       * Inside the ring, ghost alpha unchanged. */
      if (id === 'cragfall') {
        ctx.strokeStyle = '#2e3448'; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + 2.2, cy - 4.6); ctx.lineTo(cx + 0.8, cy - 1.8);
        ctx.lineTo(cx + 2.4, cy + 0.8); ctx.lineTo(cx + 1.2, cy + 4.6);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(190,226,250,0.95)'; ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(cx - 0.6, cy - 3.4); ctx.lineTo(cx - 1.2, cy + 0.4);
        ctx.lineTo(cx - 0.4, cy + 4.8);
        ctx.stroke(); ctx.lineCap = 'butt';
      }
    } else if (type === 'forest') {
      /* V159: ground shadow under the tree cluster. */
      ctx.fillStyle = 'rgba(60,40,15,0.25)';
      ctx.beginPath(); ctx.ellipse(cx, cy + 6, 7.5, 1.6, 0, 0, Math.PI * 2); ctx.fill();
      [-5, 0, 5].forEach(function (dx, i) {
        var top = (i === 1) ? cy - 7 : cy - 5;
        ctx.fillStyle = '#6a4a2a';
        ctx.fillRect(cx + dx - 1, cy + 2, 2, 3);
        ctx.fillStyle = (i === 1) ? '#3a6a2a' : '#4a7a3a';
        ctx.beginPath(); ctx.moveTo(cx + dx - 4, cy + 3); ctx.lineTo(cx + dx, top); ctx.lineTo(cx + dx + 4, cy + 3); ctx.closePath(); ctx.fill();
        /* V158: layered canopy. Dark lower tier, sunlit left
         * facet, so the cluster reads as FFTA forest pictogram. */
        ctx.fillStyle = 'rgba(28,66,28,0.55)';
        ctx.beginPath(); ctx.moveTo(cx + dx - 4, cy + 3); ctx.lineTo(cx + dx, cy - 1); ctx.lineTo(cx + dx + 4, cy + 3); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(140,190,100,0.6)';
        ctx.beginPath(); ctx.moveTo(cx + dx - 4, cy + 3); ctx.lineTo(cx + dx, top); ctx.lineTo(cx + dx, cy + 3); ctx.closePath(); ctx.fill();
        /* V165 FOREST ICON: ink outline on each tree and pale
         * canopy flecks, so the cluster reads as the FFTA
         * forest pictogram instead of flat triangles. */
        ctx.strokeStyle = 'rgba(30,60,26,0.65)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(cx + dx - 4, cy + 3); ctx.lineTo(cx + dx, top); ctx.lineTo(cx + dx + 4, cy + 3); ctx.stroke();
        ctx.fillStyle = 'rgba(190,225,150,0.8)';
        ctx.fillRect(cx + dx - 1.6, cy - 0.6, 1.2, 1);
        ctx.fillRect(cx + dx + 0.8, cy + 1.4, 1.2, 1);
      });
    } else if (type === 'desert') {
      /* V157: dune curves plus a sun disc; the old two arcs and
       * dot read like a clock at node size. All inside the ring.
       * V159: ground shadow under the dunes. */
      ctx.fillStyle = 'rgba(60,40,15,0.22)';
      ctx.beginPath(); ctx.ellipse(cx, cy + 7, 7, 1.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e8b03a';
      ctx.beginPath(); ctx.arc(cx + 3.5, cy - 3.5, 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8a6428'; /* V225 sun ink deeper, ghost read */
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(cx + 3.5, cy - 3.5, 2.4, 0, Math.PI * 2); ctx.stroke();
      /* V165 DESERT ICON: short sun rays and a pale lee
       * highlight on the front dune, the FFTA desert read at
       * node size. Rays stay inside the ring. */
      ctx.strokeStyle = 'rgba(201,144,44,0.85)';
      ctx.beginPath();
      ctx.moveTo(cx + 3.5, cy - 6.8); ctx.lineTo(cx + 3.5, cy - 7.6);
      ctx.moveTo(cx + 6.4, cy - 5.6); ctx.lineTo(cx + 7, cy - 6.2);
      ctx.moveTo(cx + 0.6, cy - 5.6); ctx.lineTo(cx, cy - 6.2);
      ctx.moveTo(cx + 6.8, cy - 3.5); ctx.lineTo(cx + 7.6, cy - 3.5);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(250,238,200,0.75)';
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy + 5.2);
      ctx.quadraticCurveTo(cx - 1, cy + 2.2, cx + 2.4, cy + 4.8);
      ctx.stroke();
      /* V167 DESERT ICON (audit part01 #3): filled dune body
       * with a dark brown crest line and a small well ring at
       * the foot (the name promises a well), so the pictogram
       * carries dark ink on its sand disc. Inside the ring. */
      ctx.fillStyle = '#e0b96e';
      ctx.beginPath();
      ctx.moveTo(cx - 6.5, cy + 6);
      ctx.quadraticCurveTo(cx - 2.5, cy - 1.5, cx + 0.5, cy + 2.5);
      ctx.quadraticCurveTo(cx + 3.5, cy + 5.5, cx + 6.5, cy + 3.5);
      ctx.lineTo(cx + 6.5, cy + 6);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#7a521e';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 6.5, cy + 3.4);
      ctx.quadraticCurveTo(cx - 2.5, cy - 1.8, cx + 0.5, cy + 2.2);
      ctx.quadraticCurveTo(cx + 3.5, cy + 5.2, cx + 6.5, cy + 3.2);
      ctx.stroke();
      ctx.strokeStyle = '#5a4416';
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.ellipse(cx - 3.4, cy + 5.6, 2.1, 1.1, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#3a6fd8';
      ctx.beginPath(); ctx.ellipse(cx - 3.4, cy + 5.6, 1.2, 0.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8a6428';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy + 3);
      ctx.quadraticCurveTo(cx - 2.5, cy - 1.5, cx + 0.5, cy + 2.5);
      ctx.quadraticCurveTo(cx + 3.5, cy + 5.5, cx + 6, cy + 3.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy + 6);
      ctx.quadraticCurveTo(cx - 1, cy + 2.5, cx + 3, cy + 5.5);
      ctx.quadraticCurveTo(cx + 4.5, cy + 6.2, cx + 5.5, cy + 5);
      ctx.stroke();
      /* V195 DESERT ICON: dark lee shade and a well frame
       * over the well ring, dark ink on the sand disc so
       * Dunewell stops reading as sun over a smear. */
      ctx.fillStyle = 'rgba(146,96,36,0.62)'; /* V225 lee shade deeper */
      ctx.beginPath();
      ctx.moveTo(cx + 0.5, cy + 2.5);
      ctx.quadraticCurveTo(cx + 3.5, cy + 5.5, cx + 6.5, cy + 3.5);
      ctx.lineTo(cx + 6.5, cy + 6); ctx.lineTo(cx + 0.5, cy + 6);
      ctx.closePath(); ctx.fill();
      /* V225 DUNEWELL: interior dune contour arcs east of the
       * well frame, so the disc interior reads dune instead
       * of flat sand at ghost alpha. Inside the ring. */
      ctx.strokeStyle = 'rgba(122,82,30,0.85)'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 0.5, cy + 5.2);
      ctx.quadraticCurveTo(cx + 2.5, cy + 2.8, cx + 6, cy + 4.2);
      ctx.moveTo(cx + 0.5, cy + 6.2);
      ctx.quadraticCurveTo(cx + 3.5, cy + 4.6, cx + 6.2, cy + 5.4);
      ctx.stroke(); ctx.lineCap = 'butt';
      ctx.fillStyle = '#5a3a22';
      ctx.fillRect(cx - 5.3, cy + 2.7, 1.1, 3);
      ctx.fillRect(cx - 1.7, cy + 2.7, 1.1, 3);
      ctx.fillRect(cx - 5.3, cy + 2.7, 4.7, 1);
      ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx - 3.4, cy + 3.7); ctx.lineTo(cx - 3.4, cy + 5.2); ctx.stroke();
      ctx.lineCap = 'butt';
    } else if (type === 'river') {
      /* V158: bridge with posts and plank ticks over a two-tone
       * wave, the FFTA river crossing read. V159: ground shadow
       * under the wave. */
      ctx.fillStyle = 'rgba(60,40,15,0.22)';
      ctx.beginPath(); ctx.ellipse(cx, cy + 7, 7, 1.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3a6fd8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy + 3);
      ctx.quadraticCurveTo(cx - 3, cy - 2, cx, cy + 3);
      ctx.quadraticCurveTo(cx + 3, cy + 7, cx + 6, cy + 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(190,222,250,0.9)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy + 2);
      ctx.quadraticCurveTo(cx - 3, cy - 3, cx, cy + 2);
      ctx.quadraticCurveTo(cx + 3, cy + 6, cx + 6, cy + 1);
      ctx.stroke();
      ctx.fillStyle = '#8a6a3a';
      ctx.fillRect(cx - 6, cy - 5, 12, 2);
      ctx.fillRect(cx - 5, cy - 3, 2, 4);
      ctx.fillRect(cx + 3, cy - 3, 2, 4);
      ctx.fillStyle = '#5a3a22';
      ctx.fillRect(cx - 3, cy - 5, 1, 2);
      ctx.fillRect(cx, cy - 5, 1, 2);
      ctx.fillRect(cx + 3, cy - 5, 1, 2);
      /* V165 RIVER ICON: bridge handrail on posts above the
       * deck, so the crossing reads as a built FFTA river
       * bridge instead of a plank over a wave. Inside ring. */
      ctx.strokeStyle = '#6a4a26';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx - 6, cy - 7); ctx.lineTo(cx + 6, cy - 7); ctx.stroke();
      ctx.fillStyle = '#6a4a26';
      ctx.fillRect(cx - 6, cy - 7, 1, 2);
      ctx.fillRect(cx - 0.5, cy - 7, 1, 2);
      ctx.fillRect(cx + 5, cy - 7, 1, 2);
    } else if (type === 'cave') {
      /* V172 CAVE ICON: FFTA cave pictogram, dark mouth in a
       * grey rock face with a pale rim and scree, inside ring. */
      ctx.fillStyle = 'rgba(60,40,15,0.25)';
      ctx.beginPath(); ctx.ellipse(cx, cy + 6, 7, 1.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8a7c66';
      ctx.beginPath();
      ctx.moveTo(cx - 7, cy + 6); ctx.lineTo(cx - 5, cy - 4); ctx.lineTo(cx, cy - 7);
      ctx.lineTo(cx + 5, cy - 4); ctx.lineTo(cx + 7, cy + 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#241c14';
      ctx.beginPath();
      ctx.moveTo(cx - 3.4, cy + 6); ctx.quadraticCurveTo(cx - 3.4, cy - 2, cx, cy - 3.4);
      ctx.quadraticCurveTo(cx + 3.4, cy - 2, cx + 3.4, cy + 6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(246,232,196,0.8)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - 3.4, cy + 6); ctx.quadraticCurveTo(cx - 3.4, cy - 2, cx, cy - 3.4);
      ctx.stroke();
      ctx.fillStyle = 'rgba(110,96,76,0.8)';
      ctx.fillRect(cx - 6, cy + 5.4, 1.6, 1); ctx.fillRect(cx + 4.6, cy + 5.4, 1.6, 1);
    } else if (type === 'dungeon') {
      /* V172 DUNGEON ICON: FFTA dungeon pictogram, dark stone
       * keep with battlements, barred door and a lit slit. */
      ctx.fillStyle = 'rgba(60,40,15,0.25)';
      ctx.beginPath(); ctx.ellipse(cx, cy + 6, 7, 1.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6e6a72';
      ctx.fillRect(cx - 5, cy - 5, 10, 11);
      ctx.fillRect(cx - 5, cy - 7.4, 2.2, 2.4); ctx.fillRect(cx - 1.1, cy - 7.4, 2.2, 2.4);
      ctx.fillRect(cx + 2.8, cy - 7.4, 2.2, 2.4);
      ctx.strokeStyle = 'rgba(40,38,48,0.85)';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - 5, cy - 5, 10, 11);
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy - 1); ctx.lineTo(cx + 5, cy - 1);
      ctx.moveTo(cx - 5, cy + 2.6); ctx.lineTo(cx + 5, cy + 2.6);
      ctx.stroke();
      ctx.fillStyle = '#1c1a24';
      ctx.beginPath();
      ctx.moveTo(cx - 1.8, cy + 6); ctx.lineTo(cx - 1.8, cy + 1);
      ctx.quadraticCurveTo(cx, cy - 0.6, cx + 1.8, cy + 1);
      ctx.lineTo(cx + 1.8, cy + 6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(200,200,210,0.8)';
      ctx.beginPath();
      ctx.moveTo(cx - 0.7, cy + 1.2); ctx.lineTo(cx - 0.7, cy + 6);
      ctx.moveTo(cx + 0.7, cy + 1.2); ctx.lineTo(cx + 0.7, cy + 6);
      ctx.stroke();
      ctx.fillStyle = '#e8c838';
      ctx.fillRect(cx + 3, cy - 3.6, 1.2, 1.8);
    }
    /* V193 PICTOGRAM VARIETY: per-place marks over the type
     * pictogram, FFTA location-icon style, same ring footprint.
     * Hollowmoot moot oak with stone circle, Reedbridge ferry,
     * Cragfall summit pennant, Barleyford windmill. */
    if (id === 'hollowmoot') {
      /* V195 oak rescale: canopy r 5.2 to 4.1 so the side
       * pines read and the forest cluster returns; ink
       * outline and flecks match the generic forest paint. */
      ctx.fillStyle = '#4a3420'; ctx.fillRect(cx - 0.8, cy - 0.5, 1.6, 6.5);
      ctx.fillStyle = '#2e5c22';
      ctx.beginPath(); ctx.arc(cx, cy - 3.9, 4.1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3f7a30';
      ctx.beginPath(); ctx.arc(cx - 2, cy - 4.8, 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(30,60,26,0.7)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy - 3.9, 4.1, Math.PI * 0.9, Math.PI * 2.05); ctx.stroke();
      ctx.fillStyle = 'rgba(190,225,150,0.85)';
      ctx.fillRect(cx - 2.4, cy - 5.4, 1.2, 1); ctx.fillRect(cx + 1.2, cy - 3, 1.2, 1);
      ctx.fillStyle = '#9a8a72';
      [-6, -3, 0, 3, 6].forEach(function (dx193) { ctx.fillRect(cx + dx193 - 0.8, cy + 5.6, 1.6, 1.6); });
    } else if (id === 'reedbridge') {
      ctx.fillStyle = '#5a3a22';
      ctx.beginPath(); ctx.moveTo(cx - 6, cy + 4.6); ctx.lineTo(cx + 6, cy + 4.6);
      ctx.lineTo(cx + 4, cy + 7); ctx.lineTo(cx - 4, cy + 7); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(cx + 4.6, cy + 4.6); ctx.lineTo(cx + 6.4, cy - 1); ctx.stroke();
      ctx.fillStyle = '#e8c838'; ctx.fillRect(cx - 1, cy + 2.8, 2, 1.8);
      /* V195 REEDBRIDGE: reed stalks at both banks and a
       * bold wave over the pale disc centre, so the river
       * read survives the ferry hull. Inside the ring. */
      ctx.strokeStyle = '#2e6b22'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 5.8, cy + 2.5); ctx.lineTo(cx - 6.2, cy - 1.5);
      ctx.moveTo(cx - 4.6, cy + 2.8); ctx.lineTo(cx - 4.4, cy - 0.8);
      ctx.moveTo(cx + 5.6, cy + 2.5); ctx.lineTo(cx + 6, cy - 1.2);
      ctx.stroke(); ctx.lineCap = 'butt';
      ctx.fillStyle = '#7a4a22';
      ctx.fillRect(cx - 6.7, cy - 2.6, 1.1, 1.8);
      ctx.fillRect(cx + 5.5, cy - 2.3, 1.1, 1.8);
      ctx.strokeStyle = '#2456a8'; ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy + 3.9);
      ctx.quadraticCurveTo(cx - 2.5, cy + 1.8, cx, cy + 3.9);
      ctx.quadraticCurveTo(cx + 2.5, cy + 5.6, cx + 5, cy + 3.6);
      ctx.stroke();
      /* V225 REEDBRIDGE: one bold winding-river S-mark in the
       * empty band between bridge deck and ferry hull, deep
       * ink so the ghost reads river, not pale block. Inside
       * the ring, ghost alpha unchanged. */
      ctx.strokeStyle = '#1e4a8a'; ctx.lineWidth = 2.0; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 5.5, cy + 1.5);
      ctx.quadraticCurveTo(cx - 2, cy - 2.5, cx + 0.5, cy + 0.5);
      ctx.quadraticCurveTo(cx + 3, cy + 3, cx + 5.5, cy + 0.8);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(223,240,255,0.9)'; ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(cx - 5.5, cy + 0.8);
      ctx.quadraticCurveTo(cx - 2, cy - 3.2, cx + 0.5, cy - 0.2);
      ctx.quadraticCurveTo(cx + 3, cy + 2.3, cx + 5.5, cy + 0.1);
      ctx.stroke(); ctx.lineCap = 'butt';
    } else if (id === 'cragfall') {
      ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(cx + 3, cy - 6); ctx.lineTo(cx + 3, cy - 10); ctx.stroke();
      ctx.fillStyle = '#d83a2a';
      ctx.beginPath(); ctx.moveTo(cx + 3, cy - 10); ctx.lineTo(cx + 8, cy - 8.8); ctx.lineTo(cx + 3, cy - 7.6);
      ctx.closePath(); ctx.fill();
    } else if (id === 'barleyford') {
      /* V206 diagonal X windmill, one bold FFTA silhouette.
       * Tapered cream sails, thin ink, negative space between. */
      ctx.fillStyle = '#54371e'; /* V210 tower wider and darker for 1x read */
      ctx.beginPath(); ctx.moveTo(cx + 0.8, cy + 6); ctx.lineTo(cx + 1.9, cy - 1);
      ctx.lineTo(cx + 4.5, cy - 1); ctx.lineTo(cx + 5.6, cy + 6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 1.3; ctx.stroke();
      ctx.fillStyle = '#ffd76a'; ctx.fillRect(cx + 2.7, cy + 2.5, 1.2, 1.6);
      var hub206x = cx + 3.2, hub206y = cy - 3.6;
      ctx.strokeStyle = '#4a2e18'; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hub206x - 3.2, hub206y - 3.2); ctx.lineTo(hub206x + 3.2, hub206y + 3.2);
      ctx.moveTo(hub206x + 3.2, hub206y - 3.2); ctx.lineTo(hub206x - 3.2, hub206y + 3.2);
      ctx.stroke(); ctx.lineCap = 'butt';
      /* V225 BARLEYFORD: bound wheat sheaf in the empty west
       * half, dark stems and deep heads, so the ghost reads
       * barley ground beside the windmill, one FFTA disc with
       * two named silhouettes. Sails paint over it east. */
      ctx.strokeStyle = '#5a4416'; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 5.6, cy + 5.5); ctx.lineTo(cx - 5.8, cy - 0.6);
      ctx.moveTo(cx - 4.6, cy + 5.5); ctx.lineTo(cx - 4.6, cy - 1.8);
      ctx.moveTo(cx - 3.6, cy + 5.5); ctx.lineTo(cx - 3.4, cy - 0.6);
      ctx.stroke(); ctx.lineCap = 'butt';
      ctx.fillStyle = '#d98a1e'; ctx.strokeStyle = '#4a3410'; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.ellipse(cx - 5.8, cy - 2.2, 1.0, 1.9, 0.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx - 4.6, cy - 3.4, 1.0, 1.9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx - 3.4, cy - 2.2, 1.0, 1.9, -0.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#7a3a1e';
      ctx.fillRect(cx - 6, cy + 2.2, 2.8, 1.4);
      ctx.fillStyle = '#e8940f'; ctx.strokeStyle = '#2a1a0c'; ctx.lineWidth = 1.4; /* V225 sails deeper amber, survives ghost wash; V210 amber sails */
      [[1,-1],[-1,-1],[-1,1],[1,1]].forEach(function(d206){
        var tx206 = hub206x + d206[0]*4.6, ty206 = hub206y + d206[1]*4.6;
        var px206 = -d206[1], py206 = d206[0];
        ctx.beginPath();
        ctx.moveTo(hub206x + px206*0.55, hub206y + py206*0.55); /* V210 sails wider, same length */
        ctx.lineTo(tx206 + px206*1.5, ty206 + py206*1.5);
        ctx.lineTo(tx206 - px206*1.4, ty206 - py206*1.4);
        ctx.lineTo(hub206x - px206*0.55, hub206y - py206*0.55);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      });
      ctx.fillStyle = '#3a2a1a'; ctx.beginPath(); ctx.arc(hub206x, hub206y, 1.2, 0, Math.PI*2); ctx.fill(); /* V210 hub bolder */
    }
    ctx.restore();
  }
  function drawRealmLabel(ctx, text, nx, ny, side, dy, color, gap) {
    /* V177 LABELS: plates were the dominant chart texture.
     * Padding trim only, font stays 9px for mobile
     * legibility, plate subset of old geometry. */
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = side === 'left' ? 'right' : 'left';
    // V132 FIXES (item 7): the offset was 11px, and the walker's
    // pulsing gold ring (radius up to 9, 2px stroke) touched the
    // first letter of a right-hand label (freeroam-b f5174,
    // Gatehollow). 14px clears the ring with a gap on both sides.
    // V133 FIXES (item 2): the gap is per-node now (n.gap, 14 by
    // default). Some labels need more room to clear a road or a
    // roamer ring; the gap moves only the label, never the node.
    gap = gap || 14;
    var lx = side === 'left' ? nx - gap : nx + gap;
    var ly = ny + dy;
    // V139-FB F2: parchment backing behind every label, so no
    // route line, river or tree can ever show through the text
    // (freeroam-b: Gatehollow sat 2.6px from its route line,
    // Hollowmoot overlapped the Reedbridge node ring). The
    // backing is the landmass parchment, 2px padding, drawn
    // before the outline text. Gatehollow and Hollowmoot also
    // move in REALM_NODES (dy/gap), so the backing itself
    // clears the rings and lines.
    var tw = ctx.measureText(text).width;
    var bx0 = side === 'left' ? lx - tw - 0.5 : lx - 0.5; /* V193 tighter plaque, was V177 tw+2 wide */
    /* V152 LABELS: the backing is a parchment plaque with a
     * thin brown edge, so each label reads anchored to its
     * node ring instead of floating on the landmass. The
     * outline is four offset dark strikes, not strokeText:
     * a 3px mitered stroke at 9px threw drip spikes below
     * every letter (v151 freeroam eye read). Offset strikes
     * give the clean FFTA label outline with no spikes. */
    /* V156 LABELS: soft drop shadow under the plaque and a
     * firmer ink edge, so labels sit on the chart like FFTA
     * place names. Plaque geometry and text are unchanged. */
    /* V163 LABELS: ink leader tick from the plaque edge nearest
     * the node to just outside the ring, with a small ink dot
     * on the plaque edge, so every bold label reads tied to its
     * pictogram like an FFTA chart place name instead of a
     * floating plaque. Plaque, text and node are unmoved; the
     * tick paints under the plaque and over the roads. */
    var pcx = Math.max(bx0, Math.min(bx0 + tw + 1, nx));
    var pcy = Math.max(ly - 1, Math.min(ly + 10, ny)); /* V177 plate box */
    /* V225 DUNEWELL leader aims at the plaque right-edge centre
     * instead of its top corner, a longer tick clear of the
     * dashed Saltquay road, so plaque pairs to ring at a glance. */
    if (text === 'Dunewell') pcy = ly + 4.5;
    var ldx = pcx - nx, ldy = pcy - ny;
    var llen = Math.sqrt(ldx * ldx + ldy * ldy) || 1;
    /* V167 LABELS (audit part01 #1): the 1px 0.75-alpha leader
     * vanished at page scale, so swapped-order east labels read
     * paired with the wrong rings. Leader is now 1.5px full-alpha
     * ink with a dot on the ring edge as well as the plaque edge.
     * Plaque, text, node and gap geometry are unchanged. */
    if (text === 'Dunewell') { /* V225 pale casing under the longer tick, tan desert */
      ctx.strokeStyle = 'rgba(246,236,204,0.85)';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(nx + ldx / llen * 8.6, ny + ldy / llen * 8.6);
      ctx.lineTo(pcx, pcy);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(74,44,20,0.95)'; /* V203 leader firmer, east plaques pair to their own rings */
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(nx + ldx / llen * 8.6, ny + ldy / llen * 8.6);
    ctx.lineTo(pcx, pcy);
    ctx.stroke();
    ctx.fillStyle = 'rgba(74,44,20,0.9)';
    ctx.beginPath(); ctx.arc(pcx, pcy, 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(nx + ldx / llen * 8.6, ny + ldy / llen * 8.6, 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(60,40,15,0.16)'; /* V223 plaque shadow lighter, chart tag not slab */
    ctx.fillRect(bx0 + 1, ly + 0.5, tw + 1, 10); /* V193 tighter plaque height */
    /* V165 LABELS: parchment gradient plaque with a pale top
     * bevel line and a dark bottom line inside the ink edge,
     * so each place name sits on a painted FFTA chart tag
     * instead of a flat tan slab. Plaque geometry, leader
     * tick and text are unchanged; bevel lines clear glyphs. */
    /* V169 LABELS (audit part01 #12): plaque fill goes slightly
     * translucent parchment with a thinner edge, so terrain
     * ghosts through and the eight plaques stop covering more
     * chart than the pictograms. Text, geometry, leader same. */
    /* V178 LABELS: chamfered chart tag inside the same plate
     * rect, night-dimmed so plaques stop glowing after dark.
     * Geometry, gap and 9px font unchanged. */
    var nightTag = (typeof realmPhase === 'function' && realmPhase() === 'NIGHT');
    var pg = ctx.createLinearGradient(bx0, ly - 0.5, bx0, ly + 9.5);
    pg.addColorStop(0, nightTag ? 'rgba(196,178,150,0.92)' : 'rgba(248,236,200,0.78)'); /* V223 plaque fill lighter */
    pg.addColorStop(1, nightTag ? 'rgba(158,138,108,0.92)' : 'rgba(228,202,148,0.78)'); /* V223 */
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.moveTo(bx0 + 2, ly - 0.5); ctx.lineTo(bx0 + tw - 1, ly - 0.5); ctx.lineTo(bx0 + tw + 1, ly + 1.5);
    ctx.lineTo(bx0 + tw + 1, ly + 7.5); ctx.lineTo(bx0 + tw - 1, ly + 9.5); ctx.lineTo(bx0 + 2, ly + 9.5);
    ctx.lineTo(bx0, ly + 7.5); ctx.lineTo(bx0, ly + 1.5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(100,70,30,0.45)'; /* V223 plaque edge lighter */
    ctx.lineWidth = 1; ctx.stroke();
    /* V200 type pin tick moved below bevels, was covered. */
    /* V172 LABELS: the walker node's plaque gets a gold fill
     * and red-brown border so the current place reads first,
     * the FFTA single big place name read. Plaque geometry,
     * text and leader are unchanged; paint only. */
    var curNode = REALM_NODES[state.realmNode];
    if (curNode && curNode.name === text) {
      ctx.fillStyle = 'rgba(240,198,84,0.92)'; /* V178 current solid gold */
      /* V200 current plaque reuses the chamfered tag path,
       * was a square rect over the chamfer. Same box. */
      ctx.beginPath();
      ctx.moveTo(bx0 + 2, ly - 0.5); ctx.lineTo(bx0 + tw - 1, ly - 0.5); ctx.lineTo(bx0 + tw + 1, ly + 1.5);
      ctx.lineTo(bx0 + tw + 1, ly + 7.5); ctx.lineTo(bx0 + tw - 1, ly + 9.5); ctx.lineTo(bx0 + 2, ly + 9.5);
      ctx.lineTo(bx0, ly + 7.5); ctx.lineTo(bx0, ly + 1.5); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(140,44,30,0.95)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,250,230,0.40)'; /* V223 plaque bevel lighter */
    ctx.fillRect(bx0 + 1, ly - 0.3, tw - 1, 0.8); /* V193 bevel inside tighter plaque */
    ctx.fillStyle = 'rgba(122,90,42,0.30)'; /* V223 plaque bevel lighter */
    ctx.fillRect(bx0 + 1, ly + 8.6, tw, 0.8);
    ctx.fillStyle = color; /* V200 type pin tick last, visible */
    ctx.fillRect(side === 'left' ? bx0 + tw - 1 : bx0 + 1, ly + 8.4, 2, 1.2);
    /* V157 LABELS: dark ink text on the plaque like FFTA place
     * names (visited colour set at the call site); the offset
     * strikes become a faint pale halo so letters stay crisp
     * instead of smeared. Plaque and geometry unchanged. */
    ctx.fillStyle = 'rgba(255,248,225,0.38)'; /* V217 halo softer, counters stay open */
    ctx.fillText(text, lx - 1, ly);
    ctx.fillText(text, lx + 1, ly);
    ctx.fillText(text, lx, ly - 1);
    ctx.fillText(text, lx, ly + 1);
    ctx.fillStyle = color; /* V217 single ink strike, was doubled */
    ctx.fillText(text, lx, ly);
    ctx.textAlign = 'left';
  }
  function drawRealmWalker(ctx, wx, wy, flip) {
    flip = flip || 1;
    /* V121 REALM MAP: bigger walker, about 20px tall, reads as a
     * character on the node at a glance. Same signature and same
     * easing in drawRealmMap; only the drawing changed. */
    /* V169 WALKER (audit part01 #14): clan banner on a pole
     * behind the walker, blue pennant with a gold bead, the
     * FFTA clan identity the flat block sprite was missing.
     * Painted first so the body overlaps the pole base; same
     * 20px height class, same anchor. */
    ctx.strokeStyle = '#5a4a3a';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(wx - flip * 7, wy + 7); ctx.lineTo(wx - flip * 7, wy - 14); ctx.stroke();
    ctx.fillStyle = '#3a6fd8';
    ctx.beginPath();
    ctx.moveTo(wx - flip * 7, wy - 14);
    ctx.lineTo(wx - flip * 7 + flip * 7, wy - 11.5);
    ctx.lineTo(wx - flip * 7, wy - 9);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8c838';
    ctx.beginPath(); ctx.arc(wx - flip * 7, wy - 14.6, 1.1, 0, Math.PI * 2); ctx.fill();
    var pulse = 8 + Math.round(Math.sin(Date.now() / 300));
    ctx.strokeStyle = '#e8c838';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(wx, wy, pulse, 0, Math.PI * 2); ctx.stroke();
    /* V164 WALKER: same 20px marker, same spot, now shaded
     * like an FFTA map character instead of flat blocks. Ink
     * outline, sunlit left side, shaded right side, red scarf
     * knot and boot tops. Paint only; position and pulse ring
     * are unchanged. */
    ctx.fillStyle = '#20242a';
    ctx.fillRect(wx - 4, wy + 6, 2, 5);
    ctx.fillRect(wx + 2, wy + 6, 2, 5);
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(wx - 4, wy + 9, 2, 2);
    ctx.fillRect(wx + 2, wy + 9, 2, 2);
    ctx.fillStyle = '#3a6fd8';
    ctx.fillRect(wx - 4, wy - 1, 8, 7);
    ctx.fillStyle = 'rgba(120,170,240,0.75)';
    ctx.fillRect(wx - 4, wy - 1, 2, 7);
    ctx.fillStyle = 'rgba(18,40,96,0.55)';
    ctx.fillRect(wx + 2, wy - 1, 2, 7);
    ctx.fillStyle = '#e8c838';
    ctx.fillRect(wx - 4, wy + 4, 8, 2);
    ctx.fillStyle = '#b8922a';
    ctx.fillRect(wx - 1, wy + 4, 2, 2);
    ctx.fillStyle = '#c03a2a';
    ctx.fillRect(wx - 4, wy - 2, 8, 2);
    /* V169 WALKER (audit part01 #14): scarf knot and tail flip
     * with travel direction, and shoulder and hem steps break
     * the hard rectangle outline. Same anchor, paint only. */
    ctx.beginPath(); ctx.moveTo(wx + flip * 3, wy); ctx.lineTo(wx + flip * 6, wy + 3); ctx.lineTo(wx + flip * 3, wy + 3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a6fd8';
    ctx.fillRect(wx - 5, wy - 1, 1, 3);
    ctx.fillRect(wx + 4, wy - 1, 1, 3);
    ctx.fillStyle = 'rgba(18,40,96,0.55)';
    ctx.fillRect(wx - 4, wy + 6, 3, 1);
    ctx.fillRect(wx + 1, wy + 6, 3, 1);
    ctx.fillStyle = '#f0c8a0';
    ctx.fillRect(wx - 4, wy - 8, 8, 7);
    ctx.fillStyle = 'rgba(190,130,84,0.55)';
    ctx.fillRect(wx + 2, wy - 8, 2, 7);
    ctx.fillStyle = '#3a2a1a';
    ctx.fillRect(wx - 4, wy - 9, 8, 2);
    ctx.fillRect(wx - 4, wy - 8, 1, 3);
    ctx.fillRect(wx + 3, wy - 8, 1, 3);
    ctx.fillStyle = 'rgba(150,104,58,0.8)';
    ctx.fillRect(wx - 4, wy - 9, 3, 1);
    ctx.fillStyle = '#20242a';
    /* V169 WALKER (audit part01 #14): eyes shift toward the
     * travel direction so westward travel reads facing west. */
    ctx.fillRect(wx - 2 + flip, wy - 6, 1, 1);
    ctx.fillRect(wx + 1 + flip, wy - 6, 1, 1);
    ctx.strokeStyle = 'rgba(24,20,16,0.85)';
    ctx.lineWidth = 1;
    ctx.strokeRect(wx - 4.5, wy - 9.5, 9, 16);
    /* V167 WALKER (audit part01 #4): broken pulse arc painted
     * AFTER the sprite at radius 11-12, gold over an ink casing,
     * so the node ring survives around the feet instead of
     * hiding under the body. Same anchor, paint only. */
    var wp = 11.5 + Math.round(Math.sin(Date.now() / 300) * 0.5);
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(74,44,20,0.9)';
    ctx.lineWidth = 3;
    [0.15, 1.05, 1.95, 2.85].forEach(function (a0) {
      ctx.beginPath(); ctx.arc(wx, wy, wp, a0 * Math.PI, (a0 + 0.55) * Math.PI); ctx.stroke();
    });
    ctx.strokeStyle = '#e8c838';
    ctx.lineWidth = 1.8;
    [0.15, 1.05, 1.95, 2.85].forEach(function (a0) {
      ctx.beginPath(); ctx.arc(wx, wy, wp, a0 * Math.PI, (a0 + 0.55) * Math.PI); ctx.stroke();
    });
    ctx.lineCap = 'butt';
  }
  function drawRealmRoamer(ctx, rx, ry) {
    /* V207: 0.60 scale about the anchor. FFTA opposing clan
     * symbol is a small marker, not a second pictogram; at
     * 0.72 it half-covered Gatehollow/Hollowmoot ghosts. */
    ctx.save();
    ctx.translate(rx, ry);
    ctx.scale(0.60, 0.60);
    ctx.translate(-rx, -ry);
    /* V121 REALM MAP: bigger rival soldier, about 20px tall with
     * helmet, plume and spear. Reads as a character, not a dot.
     * Same signature; the roamer still sits on its node over the
     * icon, as in v118. */
    /* V167 ROAMER (audit part01 #4): cream casing under the red
     * ring so it separates from the red roads it stands on. */
    ctx.strokeStyle = 'rgba(250,240,210,0.95)';
    ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.arc(rx, ry, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#d83a2a';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(rx, ry, 10, 0, Math.PI * 2); ctx.stroke();
    /* V164 ROAMER: same rival marker, same spot, shaded to
     * match the walker. Ink outline, sunlit and shaded armor
     * sides, gold belt and helmet band, plume shading. Paint
     * only; position, ring and spear are unchanged. */
    ctx.fillStyle = '#20242a';
    ctx.fillRect(rx - 3, ry + 6, 2, 5);
    ctx.fillRect(rx + 1, ry + 6, 2, 5);
    ctx.fillStyle = '#3a2a1a';
    ctx.fillRect(rx - 3, ry + 9, 2, 2);
    ctx.fillRect(rx + 1, ry + 9, 2, 2);
    ctx.fillStyle = '#c02a20';
    ctx.fillRect(rx - 4, ry - 1, 8, 7);
    ctx.fillStyle = 'rgba(240,130,100,0.7)';
    ctx.fillRect(rx - 4, ry - 1, 2, 7);
    ctx.fillStyle = 'rgba(84,10,6,0.55)';
    ctx.fillRect(rx + 2, ry - 1, 2, 7);
    ctx.fillStyle = '#e8c838';
    ctx.fillRect(rx - 4, ry + 4, 8, 1);
    ctx.fillStyle = '#a01a10';
    ctx.fillRect(rx - 4, ry - 8, 8, 7);
    ctx.fillStyle = 'rgba(240,130,100,0.55)';
    ctx.fillRect(rx - 4, ry - 8, 2, 7);
    ctx.fillStyle = '#e8c838';
    ctx.fillRect(rx - 4, ry - 3, 8, 1);
    ctx.fillStyle = '#f0c8a0';
    ctx.fillRect(rx - 3, ry - 5, 6, 3);
    ctx.fillStyle = '#e8c838';
    ctx.beginPath(); ctx.moveTo(rx, ry - 13); ctx.lineTo(rx - 2, ry - 8); ctx.lineTo(rx + 2, ry - 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(184,146,42,0.85)';
    ctx.beginPath(); ctx.moveTo(rx, ry - 13); ctx.lineTo(rx, ry - 8); ctx.lineTo(rx + 2, ry - 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#20242a';
    ctx.fillRect(rx - 2, ry - 4, 1, 1);
    ctx.fillRect(rx + 1, ry - 4, 1, 1);
    ctx.strokeStyle = 'rgba(24,20,16,0.85)';
    ctx.lineWidth = 1;
    ctx.strokeRect(rx - 4.5, ry - 8.5, 9, 15);
    ctx.strokeStyle = '#5a4a3a';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(rx + 5, ry - 10); ctx.lineTo(rx + 7, ry + 8); ctx.stroke();
    /* V169 ROAMER (audit part01 #14): rival banner on the side
     * opposite the spear, crimson pennant with a black bead,
     * matching clan identity to the walker banner. Same
     * anchor and ring, paint only. */
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(rx - 7, ry + 7); ctx.lineTo(rx - 7, ry - 14); ctx.stroke();
    ctx.fillStyle = '#a01a10';
    ctx.beginPath();
    ctx.moveTo(rx - 7, ry - 14);
    ctx.lineTo(rx - 14, ry - 11.5);
    ctx.lineTo(rx - 7, ry - 9);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#20242a';
    ctx.beginPath(); ctx.arc(rx - 7, ry - 14.6, 1.1, 0, Math.PI * 2); ctx.fill();
    /* V167 ROAMER (audit part01 #4): broken arc after the sprite
     * at radius 11-12, red over cream casing, so the covered
     * node still reads ringed around the rival feet. */
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(250,240,210,0.95)';
    ctx.lineWidth = 3.2;
    [0.3, 1.2, 2.1, 3.0].forEach(function (a0) {
      ctx.beginPath(); ctx.arc(rx, ry, 11.5, a0 * Math.PI, (a0 + 0.5) * Math.PI); ctx.stroke();
    });
    ctx.strokeStyle = '#d83a2a';
    ctx.lineWidth = 1.8;
    [0.3, 1.2, 2.1, 3.0].forEach(function (a0) {
      ctx.beginPath(); ctx.arc(rx, ry, 11.5, a0 * Math.PI, (a0 + 0.5) * Math.PI); ctx.stroke();
    });
    ctx.lineCap = 'butt';
    ctx.restore(); /* V207 roamer scale */
  }
  /* V172 BADGE: tiny type badge at a sprite foot (audit part01
   * #4 second half). Walker and roamer sprites cover their node
   * pictogram; a parchment disc with the place type glyph at
   * the foot keeps the covered place identified, FFTA style.
   * Paint only, no position or logic change. */
  function drawRealmTypeBadge(ctx, bx, by, type) {
    ctx.fillStyle = 'rgba(60,40,15,0.35)';
    ctx.beginPath(); ctx.arc(bx + 0.7, by + 0.9, 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f6e8c2';
    ctx.beginPath(); ctx.arc(bx, by, 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(90,58,34,0.9)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(bx, by, 4.4, 0, Math.PI * 2); ctx.stroke();
    ctx.lineCap = 'round';
    if (type === 'town') {
      ctx.fillStyle = '#a84a3a';
      ctx.beginPath(); ctx.moveTo(bx - 3, by - 0.4); ctx.lineTo(bx, by - 3); ctx.lineTo(bx + 3, by - 0.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8dcc0'; ctx.fillRect(bx - 2, by - 0.4, 4, 2.8);
      ctx.fillStyle = '#5a3a22'; ctx.fillRect(bx - 0.7, by + 0.8, 1.4, 1.6);
    } else if (type === 'mountain') {
      ctx.fillStyle = '#8a8a92';
      ctx.beginPath(); ctx.moveTo(bx - 3.2, by + 2.4); ctx.lineTo(bx - 0.6, by - 2.6); ctx.lineTo(bx + 1.4, by + 2.4); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(bx - 0.4, by + 2.4); ctx.lineTo(bx + 1.8, by - 1.8); ctx.lineTo(bx + 3.4, by + 2.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f4f4f4'; ctx.fillRect(bx - 1.2, by - 2.6, 1.3, 1);
    } else if (type === 'forest') {
      /* V201: drooping two-tier pine. Straight triangles plus a
       * straight cream bar read as a green block with a slit at
       * legend scale (0.72), apex/corners under the legend ring.
       * Curved skirt tiers, curved parchment gap, no ink stroke,
       * glyph inside r3.2 so a parchment moat separates pine
       * from ring. Same painter, foot badge same silhouette. */
      ctx.fillStyle = '#6a4a2a'; ctx.fillRect(bx - 0.6, by + 1.15, 1.2, 1.6);
      ctx.fillStyle = '#123f16';
      ctx.beginPath();
      ctx.moveTo(bx, by - 1.2);
      ctx.quadraticCurveTo(bx + 1.3, by + 0.1, bx + 2.7, by + 1.6);
      ctx.quadraticCurveTo(bx + 1.3, by + 0.95, bx, by + 1.0);
      ctx.quadraticCurveTo(bx - 1.3, by + 0.95, bx - 2.7, by + 1.6);
      ctx.quadraticCurveTo(bx - 1.3, by + 0.1, bx, by - 1.2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2e7d2a';
      ctx.beginPath();
      ctx.moveTo(bx, by - 3.2);
      ctx.quadraticCurveTo(bx + 1.1, by - 1.9, bx + 2.1, by - 0.5);
      ctx.quadraticCurveTo(bx + 1.0, by - 0.95, bx, by - 0.85);
      ctx.quadraticCurveTo(bx - 1.0, by - 0.95, bx - 2.1, by - 0.5);
      ctx.quadraticCurveTo(bx - 1.1, by - 1.9, bx, by - 3.2);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#f6e8c2'; ctx.lineWidth = 0.85; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx - 1.65, by - 0.65);
      ctx.quadraticCurveTo(bx, by - 1.08, bx + 1.65, by - 0.65);
      ctx.stroke();
    } else if (type === 'desert') {
      ctx.fillStyle = '#e8b03a';
      ctx.beginPath(); ctx.arc(bx + 1.4, by - 1.6, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7a521e'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(bx - 3.2, by + 2.4);
      ctx.quadraticCurveTo(bx - 0.6, by - 0.6, bx + 1.6, by + 1.8);
      ctx.quadraticCurveTo(bx + 2.6, by + 2.6, bx + 3.4, by + 1.6); ctx.stroke();
    } else if (type === 'river') {
      ctx.strokeStyle = '#3a6fd8'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(bx - 3.2, by + 0.6);
      ctx.quadraticCurveTo(bx - 1.4, by - 1.8, bx + 0.4, by + 0.6);
      ctx.quadraticCurveTo(bx + 2, by + 2.6, bx + 3.4, by + 0.2); ctx.stroke();
      ctx.fillStyle = '#8a6a3a'; ctx.fillRect(bx - 3, by - 2.8, 6, 1.3);
    } else {
      ctx.strokeStyle = '#5a4416'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(bx - 1.4, by + 2.6); ctx.lineTo(bx - 0.8, by - 1.6);
      ctx.moveTo(bx + 1.4, by + 2.6); ctx.lineTo(bx + 0.8, by - 1.6);
      ctx.stroke();
      ctx.fillStyle = '#c9932e';
      ctx.beginPath(); ctx.ellipse(bx - 0.9, by - 2.2, 0.9, 1.5, 0.25, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(bx + 0.9, by - 2.2, 0.9, 1.5, -0.25, 0, Math.PI * 2); ctx.fill();
    }
    ctx.lineCap = 'butt';
  }
  function drawRealmMap(ctx) {
    /* V121 REALM MAP: full-bleed FFTA map. The painted landmass
     * fills the whole 256x192 top screen, no dark void, no side
     * panel. Sea at the edges, dense terrain, bold outlined
     * labels, corner chips for title and date, footer strip for
     * the legend. Mechanics unchanged: same nodes, edges, walker
     * easing, roamers, engagement box, info line (now the footer
     * strip), A/R/B behavior. */
    ctx.save();
    var PX = REALM_PX, PY = REALM_PY, PW = REALM_PW, PH = REALM_PH;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    /* V156 REALM MAP (FFTA chart pass, paint only): sea gradient
     * with wave marks, painted terrain regions clipped to the
     * landmass (snow north-east, green plains west and centre,
     * forest east, grey highland centre), parchment speckle,
     * foam coast and inner coast shading. Node positions, hit
     * areas, label text and navigation are untouched; terrain
     * paints before roads, icons and labels, so nothing new can
     * cover text. Judged against FFTA/FFTA2 world maps: regions
     * read by colour first, chart texture second. V157: red FFTA
     * route lines, dark ink labels, stronger region washes with
     * detail, irregular lakes, winding river, east ridge pulled
     * onto land, desert pictogram redrawn. Paint only. */
    var seaGrad = ctx.createLinearGradient(PX, PY, PX, PY + PH);
    /* V169 SEA (audit part01 #9): deeper sea gradient so open
     * water reads as water against the parchment, not a pale
     * frame. Land silhouette change is in landPath below. */
    /* V176 SEA: pale teal FFTA chart water, mint shallows at
     * the top deepening south, instead of deep navy that read
     * as a dark frame. Land paints over inland overlap. */
    seaGrad.addColorStop(0, '#7fb0cd'); /* V222 flat FFTA chart sea, near single tone */
    seaGrad.addColorStop(0.55, '#7aabc9'); /* V222 */
    seaGrad.addColorStop(1, '#76a6c4'); /* V222 */
    ctx.fillStyle = seaGrad;
    ctx.fillRect(PX, PY, PW, PH);
    /* Wave marks across the whole canvas; the landmass paints
     * over the inland ones, leaving waves only on open sea. */
    ctx.strokeStyle = 'rgba(230,242,252,0.45)';
    ctx.lineWidth = 1;
    var wi;
    for (wi = 0; wi < 46; wi++) {
      var wx0 = PX + 4 + realmHash(wi, 11) * (PW - 14);
      var wy0 = PY + 4 + realmHash(wi, 12) * (PH - 10);
      ctx.beginPath();
      ctx.arc(wx0, wy0, 3, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
      /* V158: darker trough under each crest, chart wave depth. */
      ctx.strokeStyle = 'rgba(38,78,128,0.35)';
      ctx.beginPath();
      ctx.arc(wx0, wy0 + 2, 3, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(230,242,252,0.45)';
    }
    /* V161 SEA: a few larger hand-drawn wave crests in the open
     * water corners, the FFTA chart sea read at play scale. The
     * landmass paints over any overlap, so crests only ever show
     * on water. */
    ctx.strokeStyle = 'rgba(238,248,255,0.8)';
    ctx.lineWidth = 1.4;
    [[16, 182], [34, 186], [240, 184], [14, 8], [246, 10], [13, 117], [230, 171]].forEach(function (wv) {
      ctx.beginPath();
      ctx.arc(PX + wv[0], PY + wv[1], 6, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(PX + wv[0] + 7, PY + wv[1] + 2, 3, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
    });
    ctx.lineWidth = 1;
    /* V176 SEA GRID: faint chart graticule over the water,
     * the FFTA map-paper read. Painted before the landmass,
     * so lines show only on sea. */
    ctx.strokeStyle = 'rgba(235,248,246,0.20)';
    for (var sgi = 16; sgi < PW; sgi += 16) {
      ctx.beginPath(); ctx.moveTo(PX + sgi, PY); ctx.lineTo(PX + sgi, PY + PH); ctx.stroke();
    }
    for (var sgj = 16; sgj < PH; sgj += 16) {
      ctx.beginPath(); ctx.moveTo(PX, PY + sgj); ctx.lineTo(PX + PW, PY + sgj); ctx.stroke();
    }
    /* V166 SEA: a tiny chart sea serpent in the south-west open
     * water, the FFTA map ornament read the flat blue corner was
     * missing. Two humps, a head with an eye and a wake, ink and
     * pale foam only; the landmass paints over any overlap, so
     * it only ever shows on water, clear of the footer. */
    ctx.strokeStyle = 'rgba(28,58,96,0.75)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(PX + 26, PY + 172, 5, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    ctx.beginPath(); ctx.arc(PX + 37, PY + 173, 4, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(PX + 44, PY + 173);
    ctx.quadraticCurveTo(PX + 47, PY + 166, PX + 51, PY + 165);
    ctx.stroke();
    ctx.fillStyle = 'rgba(28,58,96,0.85)';
    ctx.beginPath(); ctx.arc(PX + 52, PY + 165, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(238,248,255,0.9)';
    ctx.fillRect(PX + 52, PY + 164, 1, 1);
    ctx.strokeStyle = 'rgba(238,248,255,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PX + 18, PY + 175); ctx.quadraticCurveTo(PX + 34, PY + 178, PX + 50, PY + 175);
    ctx.stroke();
    /* Landmass: one big parchment blob with a wavy coastline.
     * Sea shows as a band at the edges, like the references.
     * The path is a helper so fill, terrain clip, foam and the
     * coastline stroke all trace the identical shore. */
    function landPath() {
      ctx.beginPath();
      ctx.moveTo(PX + 10, PY + 26);
      ctx.quadraticCurveTo(PX + 60, PY + 12, PX + 120, PY + 16);
      ctx.quadraticCurveTo(PX + 180, PY + 10, PX + 222, PY + 14);
      /* V223 COAST: NE bay cut into the corner between the north
       * headland and the east coast, tip (234,30), FFTA bays on
       * every side instead of a rounded rectangle corner. Tip is
       * 15px east of the Dreamrest ring and 27px north of the
       * Hollowmoot ring; east coast keeps x246. Snowfield paint
       * is land-clipped below so no wash sits on bay water. */
      ctx.quadraticCurveTo(PX + 238, PY + 16, PX + 234, PY + 30);
      ctx.quadraticCurveTo(PX + 246, PY + 44, PX + 246, PY + 72);
      ctx.quadraticCurveTo(PX + 248, PY + 92, PX + 246, PY + 110);
      /* V169 COAST (audit part01 #9): shallow bays break the
       * smooth rounded rectangle, a south-east bay below the
       * east ridge and a west bay between Barleyford and the
       * west pines, with headlands either side. Every coast
       * effect traces this path, so foam, shallows and sand
       * rim follow. Bays clear every node ring and plaque:
       * Barleyford ring x21-39 y95-113, west pines from y126,
       * Dunewell plaque x131-180 y158-171, footer top y178.
       * Nodes, roads and hit areas are untouched. */
      ctx.quadraticCurveTo(PX + 250, PY + 142, PX + 242, PY + 158);
      /* V222 COAST: SE bay deepened and SW bay cut between two
       * headlands, FFTA bays and peninsulas instead of a smooth
       * blob. Sea, waves and shallows already paint under the
       * land, so new water reveals finished chart sea. Bays
       * clear every ring, plaque and road: Dunewell ring east
       * x205, south pines west x44, west pines bottom y150.
       * Nodes, roads and hit areas are untouched. */
      ctx.quadraticCurveTo(PX + 234, PY + 166, PX + 218, PY + 169);
      ctx.quadraticCurveTo(PX + 212, PY + 176, PX + 210, PY + 178);
      ctx.quadraticCurveTo(PX + 150, PY + 182, PX + 90, PY + 178);
      ctx.quadraticCurveTo(PX + 62, PY + 180, PX + 42, PY + 176);
      ctx.quadraticCurveTo(PX + 34, PY + 168, PX + 30, PY + 156);
      ctx.quadraticCurveTo(PX + 20, PY + 146, PX + 10, PY + 138);
      ctx.quadraticCurveTo(PX + 9, PY + 128, PX + 16, PY + 118);
      /* V223 COAST: west bay north of Barleyford between two
       * headlands, mouth y58-94, tip (22,76). Clears the
       * Barleyford ring (top y95), the Gatehollow-Barleyford
       * route (x31-34 at bay height) and the compass (bottom
       * y53). Detail paint is bay-guarded in detailClear. */
      ctx.quadraticCurveTo(PX + 9, PY + 110, PX + 8, PY + 94);
      ctx.quadraticCurveTo(PX + 24, PY + 88, PX + 22, PY + 76);
      ctx.quadraticCurveTo(PX + 24, PY + 64, PX + 7, PY + 58);
      ctx.quadraticCurveTo(PX + 6, PY + 42, PX + 10, PY + 26);
      ctx.closePath();
    }
    /* V158 SEA DEPTH: pale shallows bands hugging the coast,
     * FFTA chart water. Wide translucent strokes centred on the
     * shore; the land fill below covers the inner half, leaving
     * graded bands in the sea only. Silhouette unmoved. */
    landPath();
    ctx.strokeStyle = 'rgba(168,204,236,0.35)';
    ctx.lineWidth = 17;
    ctx.stroke();
    landPath();
    ctx.strokeStyle = 'rgba(190,220,244,0.45)';
    ctx.lineWidth = 9;
    ctx.stroke();
    landPath();
    ctx.strokeStyle = 'rgba(220,238,252,0.55)';
    ctx.lineWidth = 4;
    ctx.stroke();
    /* V159 SEA DEPTH: hand-drawn depth contour dashes over the
     * smooth shallows halo, the FFTA chart bathymetry read.
     * Two dashed strokes centred on the shore; the land fill
     * below covers the inner half, so only broken contour arcs
     * show in the sea. Silhouette unmoved. */
    ctx.lineCap = 'round';
    landPath();
    ctx.strokeStyle = 'rgba(62,110,168,0.40)';
    ctx.lineWidth = 13;
    ctx.setLineDash([6, 5]);
    ctx.stroke();
    landPath();
    ctx.strokeStyle = 'rgba(52,96,152,0.30)';
    ctx.lineWidth = 21;
    ctx.setLineDash([3, 8]);
    ctx.lineDashOffset = 4;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    /* V161 SHALLOWS: break the smooth halo so it reads hand
     * painted, not airbrushed. Irregular sea-blue bites chew
     * chunks out of the pale bands at uneven spacing, a pale
     * stipple contour dots the outer edge, and one more broken
     * contour sits further out with wider gaps. The land fill
     * below still covers the inner half of every stroke, so
     * only the sea side shows. Silhouette unmoved. */
    ctx.lineCap = 'round';
    landPath();
    ctx.strokeStyle = 'rgba(84,128,184,0.34)';
    ctx.lineWidth = 15;
    ctx.setLineDash([4, 13, 9, 7]);
    ctx.lineDashOffset = 6;
    ctx.stroke();
    landPath();
    ctx.strokeStyle = 'rgba(226,242,252,0.50)';
    ctx.lineWidth = 10;
    ctx.setLineDash([0.1, 8]);
    ctx.lineDashOffset = 2;
    ctx.stroke();
    landPath();
    ctx.strokeStyle = 'rgba(52,96,152,0.22)';
    ctx.lineWidth = 27;
    ctx.setLineDash([2, 14, 6, 10]);
    ctx.lineDashOffset = 9;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    ctx.lineCap = 'butt';
    /* V229 TURQUOISE SHALLOWS: stepped turquoise bands hugging
     * the coast, FFTA flat chart water (study w2: flat blue sea,
     * darker deep water). Two hard-edged strokes centred on the
     * shore, painted after the V159/V161 contours (which buried
     * a weaker first pass in the thin margins) and before the
     * land fill, so land covers the inner half and only
     * sea-side shallows show: mid turquoise outer, pale
     * turquoise against the sand. Silhouette/nodes unmoved. */
    landPath();
    ctx.strokeStyle = 'rgba(64,188,182,0.55)';
    ctx.lineWidth = 14;
    ctx.stroke();
    landPath();
    ctx.strokeStyle = 'rgba(128,226,202,0.60)';
    ctx.lineWidth = 7;
    ctx.stroke();
    /* V172 LAND: saturated FFTA gold landmass. The pale beige
     * base read washed out against the reference gold Ivalice;
     * a warm gold gradient (pale north, deeper south) now fills
     * the same landPath silhouette, regions and detail paint
     * over it unchanged. */
    var landGrad = ctx.createLinearGradient(PX, PY, PX, PY + PH);
    landGrad.addColorStop(0, '#f2d894'); /* V222 flat FFTA yellow-gold landmass */
    landGrad.addColorStop(0.55, '#eed18c'); /* V222 */
    landGrad.addColorStop(1, '#ead086'); /* V222 */
    ctx.fillStyle = landGrad;
    landPath();
    ctx.fill();
    /* V225 SEA MARGIN: explicit wave arcs in the thin west and
     * east margins the hash scatter misses, FFTA chart water
     * to the frame edge. Painted after the land fill and shallows
     * (which cover pre-land paint in the margins), before
     * terrain, roads and labels; centres sit on open sea. */
    [[11, 76], [9, 104], [10, 150], [249, 60], [248, 144] /* V235 EAST wave arc dropped */, [241, 25]].forEach(function (wv225) {
      ctx.strokeStyle = 'rgba(238,248,255,0.75)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(PX + wv225[0], PY + wv225[1], 2.6, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(38,78,128,0.30)';
      ctx.beginPath();
      ctx.arc(PX + wv225[0], PY + wv225[1] + 1.6, 2.6, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    });
    ctx.save();
    landPath();
    ctx.clip();
    /* Painted terrain regions, soft edges, FFTA style. */
    function region(rx, ry, rw, rh, rgb, alpha) {
      /* Radial gradient wash, scaled to an ellipse, so region
       * edges melt into the parchment with no hard rim. */
      ctx.save();
      ctx.translate(PX + rx, PY + ry);
      ctx.scale(1, rh / rw);
      var rg = ctx.createRadialGradient(0, 0, rw * 0.55, 0, 0, rw); /* V217 flat region core */
      rg.addColorStop(0, 'rgba(' + rgb + ',' + alpha + ')');
      rg.addColorStop(0.90, 'rgba(' + rgb + ',' + alpha + ')'); /* V217 harder FFTA region edge, rim dither breaks ellipse */
      rg.addColorStop(1, 'rgba(' + rgb + ',0)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(0, 0, rw, 0, Math.PI * 2); ctx.fill();
      /* V169 REGIONS (audit part01 #11): deterministic stipple
       * dots around the wash rim break the smooth ellipse edge
       * into FFTA pixel dither. Dots sit on and just outside
       * the rim at hash jitter, still inside the land clip. */
      ctx.fillStyle = 'rgba(' + rgb + ',' + (alpha * 0.55) + ')';
      for (var rk = 0; rk < 72; rk++) { /* V215 denser rim dither */
        if (realmHash(rx + rk, ry + 7) < 0.25) continue;
        var ra = rk / 72 * Math.PI * 2;
        var rr = rw * (0.92 + realmHash(ry + rk, rx + 3) * 0.16);
        ctx.fillRect(Math.cos(ra) * rr - 0.8, Math.sin(ra) * rr - 0.8, 1.6, 1.6); /* V215 */
      }
      ctx.restore();
    }
    /* V157 REGIONS: deeper washes so regions read by colour
     * first (snow north-east, green plains west and centre,
     * dark forest east, grey highland centre, warm desert
     * south-east). Still clipped to land, still painted before
     * roads, icons and labels. */
    region(212, 40, 56, 28, '240,246,252', 0.50); /* V235 EAST snow trim */ /* V176: snow wash softened, was a white fog blob */
    /* V177 SNOW: blue drift contours on the NE snowfield
     * so it reads as snow ground, not an eraser smudge.
     * Paint only, clear of Dreamrest plaque by position. */
    ctx.strokeStyle = 'rgba(150,180,220,0.55)';
    ctx.lineWidth = 1.2;
    [[196,34,18],[206,42,22],[192,48,14]].forEach(function (dr) {
      ctx.beginPath();
      ctx.ellipse(PX + dr[0], PY + dr[1], dr[2], dr[2] * 0.32, 0, Math.PI * 0.08, Math.PI * 0.72);
      ctx.stroke();
    });
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    [[200,30,14],[214,38,16]].forEach(function (dr2) {
      ctx.beginPath();
      ctx.ellipse(PX + dr2[0], PY + dr2[1], dr2[2], dr2[2] * 0.30, 0, Math.PI * 1.05, Math.PI * 1.70);
      ctx.stroke();
    });
    region(52, 108, 62, 50, '96,150,66', 0.48); /* V224 gold land first: green is plains/forest patch, not the landmass (FFTA study) */
    region(122, 124, 56, 42, '110,162,72', 0.44); /* V224 */
    region(228, 88, 40, 54, '54,98,50', 0.42); /* V235 EAST forest trim */ /* V220 */
    region(128, 80, 48, 30, '134,134,150', 0.60);
    region(96, 44, 66, 26, '196,178,116', 0.50);
    region(158, 168, 70, 24, '228,196,128', 0.62);
    /* V172 REGIONS: flatter FFTA region blocks over the gold
     * base, green plain west, ochre highland centre, warm sand
     * south-east, so regions read as flat colour areas like the
     * reference instead of soft washes only. Same clip, same
     * paint order, under roads, icons and labels. */
    region(46, 104, 52, 44, '96,150,66', 0.26); /* V224 */
    region(128, 84, 44, 28, '176,138,74', 0.34);
    region(196, 154, 46, 24, '238,204,122', 0.36);
    region(96, 46, 58, 22, '214,182,96', 0.30);
    /* V176 REGIONS: dead zones get biome colour, north-centre
     * ochre steppe, centre-east scrub, south-centre meadow,
     * west coast green. Same clip, under roads and labels. */
    region(112, 52, 44, 20, '202,160,84', 0.42);
    region(178, 118, 34, 30, '122,140,72', 0.44);
    region(104, 140, 40, 22, '124,168,80', 0.46);
    region(30, 70, 30, 34, '104,154,72', 0.48);
    /* Parchment speckle and fibre flecks, deterministic. */
    var si;
    for (si = 0; si < 440; si++) { /* V176 mottling */
      var sx0 = PX + 6 + realmHash(si, 21) * (PW - 12);
      var sy0 = PY + 10 + realmHash(si, 22) * (PH - 20);
      ctx.fillStyle = (si % 3) ? 'rgba(122,90,42,0.19)' : 'rgba(250,240,210,0.22)';
      ctx.fillRect(sx0, sy0, (si % 5 === 0) ? 2 : 1, 1);
    }
    /* V176: land checker grid killed to a whisper, it read as
     * graph paper through the wash. Sea graticule carries the
     * chart-paper feel now. */
    ctx.strokeStyle = 'rgba(120,90,40,0.10)'; /* V227 parchment grid reads, FFTA faint grid lines (study w2) */
    ctx.lineWidth = 1;
    var gi;
    for (gi = 16; gi < PW; gi += 16) {
      ctx.beginPath(); ctx.moveTo(PX + gi, PY); ctx.lineTo(PX + gi, PY + PH); ctx.stroke();
    }
    for (gi = 16; gi < PH; gi += 16) {
      ctx.beginPath(); ctx.moveTo(PX, PY + gi); ctx.lineTo(PX + PW, PY + gi); ctx.stroke();
    }
    /* Inner coast shading: a soft brown band inside the shore. */
    landPath();
    ctx.strokeStyle = 'rgba(138,106,58,0.28)';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.restore();
    /* Foam line on the sea side, then the inked coastline. */
    landPath();
    ctx.strokeStyle = 'rgba(232,244,252,0.55)';
    ctx.lineWidth = 3;
    ctx.stroke();
    /* V159 COAST: irregular foam scallops, a dotted round-cap
     * stroke centred on the shore so white foam beads break up
     * the smooth foam line, FFTA hand-inked coast. */
    landPath();
    ctx.strokeStyle = 'rgba(248,252,255,0.80)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.setLineDash([0.1, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineCap = 'butt';
    landPath();
    ctx.strokeStyle = '#54381c'; /* V176 coast ink */
    ctx.lineWidth = 2;
    ctx.stroke();
    /* V158 COAST: pale sand rim just inside the ink line,
     * clipped to land so it never bleeds into the sea. */
    ctx.save();
    landPath();
    ctx.clip();
    landPath();
    ctx.strokeStyle = 'rgba(246,230,188,0.32)'; /* V195 single coast ink, no sticker rim */
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
    /* Plains variation: soft tan blobs, deterministic by hash.
     * A blob is skipped when its center falls inside any label
     * box (expanded 4px) or within 14px of a node, so labels
     * stay readable. */
    function labelBox(id) {
      var n = REALM_NODES[id];
      var w = n.name.length * 5.4;
      var g = n.gap || 14;
      var x0, x1;
      // V133 FIXES (item 2): this box still used the pre-v132 offset
      // of 11px while drawRealmLabel uses 14px, so the blob keep-out
      // was 3px narrower than the drawn label. It now uses the same
      // per-node gap as the draw, so blobs stay off the moved labels.
      if (n.label === 'right') { x0 = n.x + g - 2; x1 = n.x + g + w + 2; }
      else { x1 = n.x - g + 2; x0 = n.x - g - w - 2; }
      return [x0, n.y + n.dy - 2, x1, n.y + n.dy + 9 + 2];
    }
    var bi;
    for (bi = 0; bi < 16; bi++) {
      var bx = 10 + realmHash(bi, 1) * 236;
      var by = 22 + realmHash(bi, 2) * 148;
      var blocked = false;
      Object.keys(REALM_NODES).forEach(function (id) {
        var lb = labelBox(id);
        if (bx >= lb[0] - 4 && bx <= lb[2] + 4 && by >= lb[1] - 4 && by <= lb[3] + 4) blocked = true;
        var n = REALM_NODES[id];
        var dx = bx - n.x, dy = by - n.y;
        if (dx * dx + dy * dy < 14 * 14) blocked = true;
      });
      if (blocked) continue;
      var br = 6 + realmHash(bi, 3) * 10;
      /* Coast guard: a blob whose ellipse leaves the land hangs
       * tan paint on blue sea. Skip it. */
      if (bx + br > 246 || bx - br < 8 || by + br * 0.6 > 180 || by - br * 0.6 < 12) continue;
      if (bx - br < 24 && by > 54 && by < 96) continue; /* V223 west bay */
      if (bx + br > 224 && by - br * 0.6 < 44) continue; /* V223 NE bay */
      ctx.fillStyle = (bi % 2) ? 'rgba(201,177,131,0.5)' : 'rgba(226,203,150,0.5)';
      ctx.beginPath(); ctx.ellipse(PX + bx, PY + by, br, br * 0.6, 0, 0, Math.PI * 2); ctx.fill();
    }
    /* V157 REGION DETAIL: deterministic grass tufts on the
     * plains and snow flecks near Dreamrest, painted with the
     * terrain (before roads, icons and labels). Every mark is
     * kept out of the label boxes and 13px clear of nodes, the
     * same keep-out the plains blobs use, so detail never sits
     * under a label plaque. */
    function detailClear(x, y) {
      var ok = true;
      /* V223 bay guards: unclipped detail never paints on the
       * new west bay (x<24, y54-96) or NE bay (x>224, y<44). */
      if (x < 24 && y > 54 && y < 96) ok = false;
      if (x > 224 && y < 44) ok = false;
      Object.keys(REALM_NODES).forEach(function (id) {
        var lb = labelBox(id);
        if (x >= lb[0] - 3 && x <= lb[2] + 3 && y >= lb[1] - 3 && y <= lb[3] + 3) ok = false;
        var n = REALM_NODES[id];
        var dx = x - n.x, dy = y - n.y;
        if (dx * dx + dy * dy < 13 * 13) ok = false;
      });
      return ok;
    }
    var ti2;
    ctx.strokeStyle = 'rgba(52,102,40,0.75)';
    ctx.lineWidth = 1;
    for (ti2 = 0; ti2 < 34; ti2++) {
      var gx = 16 + realmHash(ti2, 31) * 132;
      var gy = 62 + realmHash(ti2, 32) * 104;
      if (!detailClear(gx, gy)) continue;
      ctx.beginPath();
      ctx.moveTo(PX + gx, PY + gy); ctx.lineTo(PX + gx - 2, PY + gy - 4);
      ctx.moveTo(PX + gx, PY + gy); ctx.lineTo(PX + gx, PY + gy - 5);
      ctx.moveTo(PX + gx, PY + gy); ctx.lineTo(PX + gx + 2, PY + gy - 4);
      ctx.stroke();
    }
    /* V159 TERRAIN TEXTURE: a second, finer grass-stroke pass
     * and dark forest stipple in the east wash, same label and
     * node keep-out as the v157 detail, so the plains and the
     * Hollowmoot woods read textured like FFTA region fill
     * instead of flat wash. Painted before roads and labels. */
    ctx.strokeStyle = 'rgba(74,124,52,0.55)';
    ctx.lineWidth = 1;
    for (ti2 = 0; ti2 < 46; ti2++) {
      var hx = 14 + realmHash(ti2, 51) * 150;
      var hy = 58 + realmHash(ti2, 52) * 112;
      if (!detailClear(hx, hy)) continue;
      ctx.beginPath();
      ctx.moveTo(PX + hx, PY + hy); ctx.lineTo(PX + hx - 1, PY + hy - 3);
      ctx.moveTo(PX + hx + 2, PY + hy); ctx.lineTo(PX + hx + 3, PY + hy - 3);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(30,70,32,0.55)';
    for (ti2 = 0; ti2 < 40; ti2++) {
      var fx = 196 + realmHash(ti2, 61) * 42;
      var fy = 58 + realmHash(ti2, 62) * 76;
      if (!detailClear(fx, fy)) continue;
      ctx.fillRect(PX + fx, PY + fy, 2, 1);
      ctx.fillRect(PX + fx + 0.5, PY + fy - 1, 1, 1);
    }
    /* V176 TERRAIN: contour hatch arcs and scrub/stone
     * clusters in the bare dead zones (north-centre,
     * centre-east, south-centre), FFTA hand-engraved landform.
     * detailClear-guarded, before roads, icons and labels. */
    ctx.strokeStyle = 'rgba(122,90,42,0.40)';
    ctx.lineWidth = 1;
    [[92, 58, 13], [132, 52, 11], [168, 104, 12], [96, 132, 14], [58, 62, 10], [150, 140, 11]].forEach(function (ct) {
      if (!detailClear(ct[0], ct[1])) return;
      for (var cr = 0; cr < 3; cr++) {
        ctx.beginPath();
        ctx.ellipse(PX + ct[0], PY + ct[1], ct[2] - cr * 3.4, (ct[2] - cr * 3.4) * 0.42, 0, Math.PI * 1.04, Math.PI * 1.96);
        ctx.stroke();
      }
    });
    ctx.strokeStyle = 'rgba(66,112,44,0.80)';
    [[86, 66], [118, 58], [172, 112], [186, 126], [88, 140], [138, 134], [44, 86], [160, 66]].forEach(function (sb) {
      if (!detailClear(sb[0], sb[1])) return;
      ctx.beginPath();
      ctx.moveTo(PX + sb[0] - 3, PY + sb[1]); ctx.lineTo(PX + sb[0] - 4, PY + sb[1] - 4);
      ctx.moveTo(PX + sb[0], PY + sb[1]); ctx.lineTo(PX + sb[0], PY + sb[1] - 5);
      ctx.moveTo(PX + sb[0] + 3, PY + sb[1]); ctx.lineTo(PX + sb[0] + 4, PY + sb[1] - 4);
      ctx.stroke();
      ctx.fillStyle = 'rgba(52,96,36,0.75)';
      ctx.beginPath(); ctx.ellipse(PX + sb[0], PY + sb[1] - 3.4, 3.6, 2, 0, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = 'rgba(120,108,88,0.85)';
    [[102, 70], [156, 96], [76, 148], [176, 140]].forEach(function (stn) {
      if (!detailClear(stn[0], stn[1])) return;
      ctx.beginPath();
      ctx.moveTo(PX + stn[0] - 3, PY + stn[1] + 1.6);
      ctx.lineTo(PX + stn[0] - 1, PY + stn[1] - 2.2);
      ctx.lineTo(PX + stn[0] + 2.4, PY + stn[1] - 1.4);
      ctx.lineTo(PX + stn[0] + 3.4, PY + stn[1] + 1.6);
      ctx.closePath(); ctx.fill();
    });
    /* V224 NORTH STEPPE: the flat tan dead zone between the
     * north ridge and the diagonal routes gains dry contour
     * arcs and straw tufts, FFTA open steppe instead of blank
     * parchment. detailClear-guarded, before roads and labels,
     * clear of both plaques and the ridge shade. */
    ctx.strokeStyle = 'rgba(140,104,48,0.62)';
    ctx.lineWidth = 1;
    [[100, 50, 10], [120, 55, 12], [140, 49, 10], [162, 57, 9], [110, 60, 8]].forEach(function (stp) {
      if (!detailClear(stp[0], stp[1])) return;
      ctx.beginPath();
      ctx.ellipse(PX + stp[0], PY + stp[1], stp[2], stp[2] * 0.36, 0, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(PX + stp[0] + 3, PY + stp[1] + 3, stp[2] * 0.62, stp[2] * 0.24, 0, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
    });
    ctx.strokeStyle = 'rgba(150,120,52,0.85)';
    [[94, 56], [112, 48], [130, 58], [148, 54], [168, 50], [104, 64], [156, 62]].forEach(function (dt) {
      if (!detailClear(dt[0], dt[1])) return;
      ctx.beginPath();
      ctx.moveTo(PX + dt[0] - 2, PY + dt[1]); ctx.lineTo(PX + dt[0] - 3, PY + dt[1] - 4);
      ctx.moveTo(PX + dt[0], PY + dt[1]); ctx.lineTo(PX + dt[0], PY + dt[1] - 5);
      ctx.moveTo(PX + dt[0] + 2, PY + dt[1]); ctx.lineTo(PX + dt[0] + 3, PY + dt[1] - 4);
      ctx.stroke();
    });
    /* Snow flecks: fixed safe spots north-east, clear of the
     * Dreamrest label and node, the river and the title chip. */
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    [[188, 26], [197, 33], [226, 25], [237, 35], [191, 59], [240, 56], [220, 31], [240, 48],
     [182, 38], [204, 22], [214, 44], [233, 64], [186, 50]].forEach(function (sp) {
      if (!detailClear(sp[0], sp[1])) return;
      ctx.fillRect(PX + sp[0] - 1, PY + sp[1], 3, 1);
      ctx.fillRect(PX + sp[0], PY + sp[1] - 1, 1, 3);
    });
    /* V166 SNOWFIELD: the Dreamrest corner read tan parchment
     * with sparkles, not the snow town its plaque promises. A
     * pale blue-white wash with soft drift arcs and a blue
     * shade edge now sits under the sparkles, north-east only,
     * painted with the terrain before roads, icons and labels,
     * so the plaque, node and river paint over it untouched. */
    ctx.save(); /* V223 snowfield clipped to land, NE bay water stays sea */
    landPath();
    ctx.clip();
    ctx.fillStyle = 'rgba(232,242,250,0.55)';
    ctx.beginPath(); ctx.ellipse(PX + 212, PY + 38, 34, 17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(214,232,246,0.45)';
    ctx.beginPath(); ctx.ellipse(PX + 226, PY + 56, 22, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.2;
    [[196, 30, 9], [232, 34, 8], [204, 58, 8], [238, 58, 7]].forEach(function (dr) {
      if (!detailClear(dr[0], dr[1])) return;
      ctx.beginPath(); ctx.arc(PX + dr[0], PY + dr[1], dr[2], Math.PI * 1.08, Math.PI * 1.72); ctx.stroke();
    });
    ctx.strokeStyle = 'rgba(140,175,215,0.5)';
    ctx.lineWidth = 1;
    [[196, 32, 9], [232, 36, 8], [204, 60, 8]].forEach(function (dr2) {
      if (!detailClear(dr2[0], dr2[1])) return;
      ctx.beginPath(); ctx.arc(PX + dr2[0], PY + dr2[1], dr2[2], Math.PI * 0.15, Math.PI * 0.75); ctx.stroke();
    });
    /* Desert patch around Dunewell, bottom right. V169: clipped
     * to the landmass so the patch cannot paint over the new
     * south-east bay water (audit part01 #9). */
    ctx.save();
    landPath();
    ctx.clip();
    ctx.fillStyle = 'rgba(232,208,146,0.82)';
    ctx.beginPath(); ctx.ellipse(PX + 202, PY + 158, 42, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c8a04a';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(PX + 182, PY + 164, 8, Math.PI, 0); ctx.stroke();
    ctx.beginPath(); ctx.arc(PX + 216, PY + 166, 9, Math.PI, 0); ctx.stroke();
    /* V157 DESERT DETAIL: stipple and dune arcs inside the
     * Dunewell patch, clear of its label plaque and node. */
    ctx.fillStyle = 'rgba(168,132,46,0.65)';
    var di2;
    for (di2 = 0; di2 < 30; di2++) {
      var ddx = 166 + realmHash(di2, 41) * 66;
      var ddy = 140 + realmHash(di2, 42) * 34;
      if (ddy > 166 && ddx > 222) continue;
      if (!detailClear(ddx, ddy)) continue;
      ctx.fillRect(PX + ddx, PY + ddy, 1, 1);
    }
    ctx.strokeStyle = 'rgba(168,132,46,0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(PX + 214, PY + 168, 7, Math.PI, 0); ctx.stroke();
    ctx.beginPath(); ctx.arc(PX + 230, PY + 160, 6, Math.PI, 0); ctx.stroke();
    ctx.beginPath(); ctx.arc(PX + 204, PY + 176, 6, Math.PI, 0); ctx.stroke();
    /* V159 DESERT: two more dune crest arcs with pale lee
     * highlights, FFTA desert region texture. */
    ctx.beginPath(); ctx.arc(PX + 188, PY + 152, 7, Math.PI, 0); ctx.stroke();
    ctx.beginPath(); ctx.arc(PX + 222, PY + 146, 6, Math.PI, 0); ctx.stroke();
    ctx.strokeStyle = 'rgba(250,238,200,0.7)';
    ctx.beginPath(); ctx.arc(PX + 188, PY + 151, 7, Math.PI * 1.1, Math.PI * 1.7); ctx.stroke();
    ctx.beginPath(); ctx.arc(PX + 222, PY + 145, 6, Math.PI * 1.1, Math.PI * 1.7); ctx.stroke();
    /* V224 DESERT RIPPLES: wind ripple arcs on the flat sand
     * strip below the Dunewell plaque and in the south-east
     * corner, FFTA dune texture instead of blank beach band.
     * Centres detailClear-guarded, inside the land clip, clear
     * of the plaque, ring, cacti and footer. */
    ctx.strokeStyle = 'rgba(168,132,46,0.78)';
    ctx.lineWidth = 1;
    [[146, 176, 5], [164, 177, 6], [184, 176, 5], [238, 174, 5], [226, 177, 4]].forEach(function (rp2) {
      if (!detailClear(rp2[0], rp2[1])) return;
      ctx.beginPath(); ctx.arc(PX + rp2[0], PY + rp2[1], rp2[2], Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      ctx.beginPath(); ctx.arc(PX + rp2[0] + 2, PY + rp2[1] + 1.6, rp2[2] * 0.66, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    });
    /* V230 DUNE SHADOWS: lee-side shadow crescents under the
     * dune crest arcs, alpha varied per dune (0.38 to 0.62) so
     * the Dunewell sand reads modelled like the V229 peaks
     * instead of flat stipple, FFTA desert relief. Same dune
     * centres, inside the land clip, before roads and labels;
     * plaque, ring and cacti paint over untouched. */
    [[182, 164, 8, 0.48], [216, 166, 9, 0.62], [214, 168, 7, 0.40],
     [230, 160, 6, 0.55], [188, 152, 7, 0.42], [222, 146, 6, 0.60],
     [204, 176, 6, 0.38]].forEach(function (dsh) {
      ctx.strokeStyle = 'rgba(128,88,36,' + dsh[3] + ')';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(PX + dsh[0], PY + dsh[1] + 1.6, dsh[2], Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(120,82,34,' + (dsh[3] * 0.7).toFixed(2) + ')';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(PX + dsh[0] + 1, PY + dsh[1] + 3.0, dsh[2] * 0.72, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    });
    /* V169 DESERT (audit part01 #11): hash stipple around the
     * desert ellipse rim, same dither break as the region
     * washes, still inside the land clip. */
    ctx.fillStyle = 'rgba(196,158,84,0.6)';
    for (var dk = 0; dk < 48; dk++) {
      if (realmHash(202 + dk, 165) < 0.35) continue;
      var da = dk / 48 * Math.PI * 2;
      var dr3 = 0.94 + realmHash(165 + dk, 205) * 0.12;
      ctx.fillRect(PX + 202 + Math.cos(da) * 42 * dr3 - 0.7,
                   PY + 158 + Math.sin(da) * 20 * dr3 - 0.7, 1.4, 1.4);
    }
    /* V170 DESERT: cactus, rock and bone pictograms in the
     * empty south-east sand, FFTA terrain-cluster style, so
     * the Dunewell quarter reads as desert country instead of
     * blank tan wash east of the river. Every spot is
     * detailClear-guarded and inside the land clip; the
     * Dunewell plaque, ring, river and road are untouched. */
    [[228, 168, 1], [215, 174, 0.72]].forEach(function (cc) {
      if (!detailClear(cc[0], cc[1])) return;
      var cs = cc[2];
      ctx.fillStyle = 'rgba(60,40,15,0.25)';
      ctx.beginPath(); ctx.ellipse(PX + cc[0] + 1, PY + cc[1] + 0.5, 4 * cs, 1.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3a7a44';
      ctx.lineWidth = 2.6 * cs;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(PX + cc[0], PY + cc[1]); ctx.lineTo(PX + cc[0], PY + cc[1] - 8 * cs);
      ctx.moveTo(PX + cc[0], PY + cc[1] - 4.5 * cs);
      ctx.lineTo(PX + cc[0] - 3 * cs, PY + cc[1] - 4.5 * cs);
      ctx.lineTo(PX + cc[0] - 3 * cs, PY + cc[1] - 7 * cs);
      ctx.moveTo(PX + cc[0], PY + cc[1] - 3 * cs);
      ctx.lineTo(PX + cc[0] + 3 * cs, PY + cc[1] - 3 * cs);
      ctx.lineTo(PX + cc[0] + 3 * cs, PY + cc[1] - 5.5 * cs);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(190,225,150,0.8)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(PX + cc[0] - 0.7, PY + cc[1] - 1); ctx.lineTo(PX + cc[0] - 0.7, PY + cc[1] - 7.4 * cs);
      ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.fillStyle = '#e86a8a';
      ctx.beginPath(); ctx.arc(PX + cc[0], PY + cc[1] - 8.6 * cs, 1.1, 0, Math.PI * 2); ctx.fill();
    });
    [[238, 158], [222, 150]].forEach(function (rk2) {
      if (!detailClear(rk2[0], rk2[1])) return;
      ctx.fillStyle = 'rgba(60,40,15,0.25)';
      ctx.beginPath(); ctx.ellipse(PX + rk2[0] + 1, PY + rk2[1] + 2.4, 4.4, 1.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#a89a86';
      ctx.beginPath();
      ctx.moveTo(PX + rk2[0] - 4, PY + rk2[1] + 2);
      ctx.lineTo(PX + rk2[0] - 2, PY + rk2[1] - 2.4);
      ctx.lineTo(PX + rk2[0] + 1.6, PY + rk2[1] - 3.2);
      ctx.lineTo(PX + rk2[0] + 4.2, PY + rk2[1] + 2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(110,96,76,0.65)';
      ctx.beginPath();
      ctx.moveTo(PX + rk2[0] + 1.6, PY + rk2[1] - 3.2);
      ctx.lineTo(PX + rk2[0] + 4.2, PY + rk2[1] + 2);
      ctx.lineTo(PX + rk2[0] + 0.6, PY + rk2[1] + 2);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(84,70,50,0.8)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(PX + rk2[0] - 4, PY + rk2[1] + 2);
      ctx.lineTo(PX + rk2[0] - 2, PY + rk2[1] - 2.4);
      ctx.lineTo(PX + rk2[0] + 1.6, PY + rk2[1] - 3.2);
      ctx.lineTo(PX + rk2[0] + 4.2, PY + rk2[1] + 2);
      ctx.stroke();
    });
    if (detailClear(208, 166)) {
      ctx.strokeStyle = 'rgba(246,240,224,0.95)';
      ctx.lineWidth = 1.3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(PX + 208, PY + 166, 3.4, Math.PI * 1.15, Math.PI * 1.85);
      ctx.arc(PX + 208, PY + 167.6, 2.4, Math.PI * 1.15, Math.PI * 1.85);
      ctx.moveTo(PX + 204.6, PY + 168.6); ctx.lineTo(PX + 211.4, PY + 168.6);
      ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.fillStyle = '#f6f0e0';
      ctx.beginPath(); ctx.arc(PX + 213.4, PY + 167.6, 1.9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5a4a32';
      ctx.fillRect(PX + 212.4, PY + 166.8, 0.9, 0.9);
      ctx.fillRect(PX + 214.2, PY + 166.8, 0.9, 0.9);
    }
    ctx.restore();
    /* V162 RELIEF: painted hill shading in the open interior,
     * the FFTA chart landform read. Each hill is a soft shade
     * ellipse with a pale north-west light arc, a brown
     * south-east shade arc and two faint contour arcs, so the
     * flat region washes gain landform. Fixed spots chosen in
     * open ground and re-checked with detailClear; painted
     * with the terrain, before roads, icons and labels, so
     * nothing readable is covered. */
    [[38, 78, 16], [100, 64, 18], [150, 60, 15], [84, 122, 20], [168, 132, 16]].forEach(function (hl) {
      if (!detailClear(hl[0], hl[1])) return;
      /* V168 RELIEF (audit part01 #5): hill ink raised so the
       * interior landforms read as land, not stains. Same spots,
       * same detailClear guard, paint only. */
      ctx.fillStyle = 'rgba(122,90,42,0.17)';
      ctx.beginPath(); ctx.ellipse(PX + hl[0], PY + hl[1], hl[2], hl[2] * 0.45, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,248,225,0.52)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(PX + hl[0], PY + hl[1], hl[2] * 0.82, hl[2] * 0.36, 0, Math.PI * 1.05, Math.PI * 1.75); ctx.stroke();
      ctx.strokeStyle = 'rgba(122,90,42,0.48)';
      ctx.beginPath(); ctx.ellipse(PX + hl[0], PY + hl[1], hl[2] * 0.82, hl[2] * 0.36, 0, Math.PI * 0.08, Math.PI * 0.72); ctx.stroke();
      ctx.strokeStyle = 'rgba(122,90,42,0.30)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(PX + hl[0], PY + hl[1], hl[2] * 0.52, hl[2] * 0.23, 0, Math.PI * 0.05, Math.PI * 0.95); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(PX + hl[0], PY + hl[1], hl[2] * 0.26, hl[2] * 0.12, 0, Math.PI * 0.05, Math.PI * 0.95); ctx.stroke();
    });
    /* V164 FIELDS: painted farmland plots on the plains, the
     * FFTA chart farmland read the flat green wash was missing.
     * Three furrowed plots (gold barley rows west, green crop
     * rows south-west, pale fallow rows south-centre), each a
     * soft-edged patch with inked furrow lines and a hedge edge,
     * detailClear-guarded at the centre and painted with the
     * terrain, before roads, icons and labels, so routes cross
     * the fields like chart roads and no plaque is covered. */
    [[58, 82, 30, 13, '216,184,96', '150,116,44'], [66, 132, 26, 12, '116,164,74', '62,106,40'],
     [150, 124, 28, 12, '202,176,116', '140,112,62']].forEach(function (fd) {
      if (!detailClear(fd[0], fd[1])) return;
      ctx.fillStyle = 'rgba(' + fd[4] + ',0.54)';
      ctx.beginPath(); ctx.ellipse(PX + fd[0], PY + fd[1], fd[2] / 2, fd[3] / 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(' + fd[5] + ',0.72)';
      ctx.lineWidth = 1;
      for (var fr = -2; fr <= 2; fr++) {
        var fy2 = fd[1] + fr * 2.4;
        var fw2 = (fd[2] / 2 - 2) * Math.sqrt(Math.max(0, 1 - (fr * 2.4) * (fr * 2.4) / ((fd[3] / 2) * (fd[3] / 2))));
        ctx.beginPath();
        ctx.moveTo(PX + fd[0] - fw2, PY + fy2);
        ctx.quadraticCurveTo(PX + fd[0], PY + fy2 + 1.2, PX + fd[0] + fw2, PY + fy2);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(74,96,44,0.68)';
      ctx.beginPath(); ctx.ellipse(PX + fd[0], PY + fd[1], fd[2] / 2, fd[3] / 2, 0, Math.PI * 0.08, Math.PI * 0.62); ctx.stroke();
      /* V227 BARLEYFORD FIELD: amber wheat-head ticks standing
       * on the west gold plot furrows, so Barleyford barley
       * identity reaches its terrain, FFTA plains pictogram
       * ground. Terrain paint, before roads and labels. */
      if (fd[0] === 58) {
        ctx.strokeStyle = '#5a4416'; ctx.lineWidth = 1;
        [[48, 80], [55, 78], [62, 80], [68, 78], [51, 85], [59, 86], [66, 84]].forEach(function (wh) {
          ctx.beginPath(); ctx.moveTo(PX + wh[0], PY + wh[1] + 2.4); ctx.lineTo(PX + wh[0], PY + wh[1] - 0.6); ctx.stroke();
          ctx.fillStyle = '#d98a1e';
          ctx.beginPath(); ctx.ellipse(PX + wh[0], PY + wh[1] - 1.4, 0.9, 1.6, 0, 0, Math.PI * 2); ctx.fill();
        });
      }
    });
    /* Lakes: south-center and north-west. */
    /* V157 LAKES: irregular hand-drawn shores (quadratic curves
     * through offset points) instead of perfect ovals, same
     * footprint and position. South lake clears the Dunewell
     * and Saltquay labels and the footer; north lake clears
     * the title chip, compass N and Gatehollow label. */
    function lakePath(cx, cy, pts, s) {
      var n = pts.length;
      ctx.beginPath();
      ctx.moveTo(PX + cx + (pts[n - 1][0] + pts[0][0]) / 2 * s, PY + cy + (pts[n - 1][1] + pts[0][1]) / 2 * s);
      for (var li2 = 0; li2 < n; li2++) {
        var p0 = pts[li2], p1 = pts[(li2 + 1) % n];
        ctx.quadraticCurveTo(PX + cx + p0[0] * s, PY + cy + p0[1] * s,
          PX + cx + (p0[0] + p1[0]) / 2 * s, PY + cy + (p0[1] + p1[1]) / 2 * s);
      }
      ctx.closePath();
    }
    var southLake = [[-23, -1], [-15, -7], [-1, -7], [13, -6], [23, -2], [17, 4], [1, 6], [-13, 5], [-22, 3]];
    var northLake = [[-17, -1], [-11, -6], [2, -6], [14, -5], [17, 0], [10, 5], [-4, 6], [-14, 4]];
    ctx.fillStyle = '#6793c2'; /* V217 one chart blue for inland water */
    lakePath(105, 171, southLake, 1); ctx.fill();
    lakePath(58, 28, northLake, 1); ctx.fill();
    ctx.fillStyle = 'rgba(150,188,226,0.35)'; /* V217 lake inner ring softened, no target read */
    lakePath(105, 171, southLake, 0.78); ctx.fill();
    lakePath(58, 28, northLake, 0.78); ctx.fill();
    /* V230 LAKE SHALLOWS: turquoise shore bands matching the
     * V229 sea shallows, so inland water and sea read as one
     * FFTA chart water family. Stepped strokes inside the same
     * lake footprint: mid turquoise at the shore, pale inside.
     * Footprint, boat, reeds and labels unmoved. */
    ctx.strokeStyle = 'rgba(64,188,182,0.55)';
    ctx.lineWidth = 2.6;
    lakePath(105, 171, southLake, 0.97); ctx.stroke();
    lakePath(58, 28, northLake, 0.97); ctx.stroke();
    ctx.strokeStyle = 'rgba(128,226,202,0.50)';
    ctx.lineWidth = 1.6;
    lakePath(105, 171, southLake, 0.86); ctx.stroke();
    lakePath(58, 28, northLake, 0.86); ctx.stroke();
    /* V170 LAKES: a deep centre pool inside each lake and lily
     * pads with a pink bud, so the water has depth and life
     * like an FFTA chart lake instead of two flat blue ovals
     * (audit part01 unranked lake finish). Same footprint;
     * pads clear of the boat, reeds and both label plaques. */
    ctx.fillStyle = 'rgba(46,92,150,0.18)'; /* V217 lake deep centre softer */
    lakePath(105, 171, southLake, 0.52); ctx.fill();
    lakePath(58, 28, northLake, 0.52); ctx.fill();
    [[48, 30], [67, 29], [117, 168]].forEach(function (lp) {
      ctx.fillStyle = '#4a8a4a';
      ctx.beginPath(); ctx.ellipse(PX + lp[0], PY + lp[1], 2.6, 1.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(140,190,100,0.8)';
      ctx.beginPath(); ctx.ellipse(PX + lp[0] - 0.7, PY + lp[1] - 0.4, 1.4, 0.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e8a8c8';
      ctx.beginPath(); ctx.arc(PX + lp[0] + 1.2, PY + lp[1] - 0.8, 0.9, 0, Math.PI * 2); ctx.fill();
    });
    /* Pale shore ring and a sparkle fleck on each lake. */
    ctx.strokeStyle = 'rgba(232,244,252,0.65)';
    ctx.lineWidth = 1;
    lakePath(105, 171, southLake, 1); ctx.stroke();
    lakePath(58, 28, northLake, 1); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(PX + 96, PY + 169, 5, 1);
    ctx.fillRect(PX + 50, PY + 27, 4, 1);
    /* V159 LAKES: reflection streaks and a darker south shore
     * shade inside each lake, so the water reads glossy FFTA
     * chart blue instead of a flat fill. Same footprint. */
    ctx.fillStyle = 'rgba(220,240,255,0.55)';
    ctx.fillRect(PX + 104, PY + 172, 7, 1);
    ctx.fillRect(PX + 92, PY + 173, 4, 1);
    ctx.fillRect(PX + 58, PY + 30, 6, 1);
    ctx.fillStyle = 'rgba(46,92,150,0.45)';
    ctx.fillRect(PX + 96, PY + 175, 16, 1);
    ctx.fillRect(PX + 50, PY + 32, 14, 1);
    /* V163 LAKES: reed tufts at the shore ends and grey pebble
     * dots along the south shore of each lake, so the water
     * sits in the land like an FFTA chart lake instead of a
     * blue sticker. Fixed spots clear of both labels, the
     * footer and the tree patches; footprint unchanged. */
    ctx.strokeStyle = 'rgba(52,110,52,0.85)';
    ctx.lineWidth = 1;
    [[84, 174], [126, 173], [42, 31], [73, 30]].forEach(function (lk) {
      ctx.beginPath();
      ctx.moveTo(PX + lk[0], PY + lk[1]); ctx.lineTo(PX + lk[0] - 2, PY + lk[1] - 5);
      ctx.moveTo(PX + lk[0] + 1, PY + lk[1]); ctx.lineTo(PX + lk[0] + 1, PY + lk[1] - 6);
      ctx.moveTo(PX + lk[0] + 2, PY + lk[1]); ctx.lineTo(PX + lk[0] + 4, PY + lk[1] - 5);
      ctx.stroke();
    });
    ctx.fillStyle = 'rgba(110,110,120,0.75)';
    [[92, 177], [100, 178], [112, 177], [120, 176], [50, 34], [60, 35], [68, 34]].forEach(function (pb) {
      ctx.fillRect(PX + pb[0], PY + pb[1], 1.6, 1);
    });
    /* V165 LAKE BOAT: a tiny chart sailboat on the south
     * lake below Saltquay, hull, mast, pale sail and wake, so
     * the harbor water reads used like an FFTA chart sea
     * instead of empty blue. Clear of both label plaques,
     * the reeds and the footer; lake footprint unchanged. */
    /* V170 LAKE BOAT: the straight white wake line becomes a
     * curved V spreading from the stern with foam dots, the
     * FFTA chart boat read. Hull, mast and sail unchanged. */
    ctx.strokeStyle = 'rgba(230,242,252,0.75)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PX + 93, PY + 172.8);
    ctx.quadraticCurveTo(PX + 89, PY + 171.8, PX + 86, PY + 171);
    ctx.moveTo(PX + 93, PY + 174);
    ctx.quadraticCurveTo(PX + 89, PY + 175.2, PX + 86, PY + 176);
    ctx.stroke();
    ctx.fillStyle = 'rgba(248,252,255,0.85)';
    [[90, 173.4], [87.5, 173.4], [91, 175], [88, 175.6]].forEach(function (fm) {
      ctx.fillRect(PX + fm[0], PY + fm[1], 1.4, 0.9);
    });
    ctx.fillStyle = '#7a4a26';
    ctx.beginPath();
    ctx.moveTo(PX + 93, PY + 171.5); ctx.lineTo(PX + 103, PY + 171.5);
    ctx.lineTo(PX + 101, PY + 174); ctx.lineTo(PX + 95, PY + 174);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5a3a22';
    ctx.beginPath(); ctx.moveTo(PX + 98, PY + 171.5); ctx.lineTo(PX + 98, PY + 165.5); ctx.stroke();
    ctx.fillStyle = '#f6e8c2';
    ctx.beginPath();
    ctx.moveTo(PX + 98.6, PY + 165.8); ctx.lineTo(PX + 98.6, PY + 170.8); ctx.lineTo(PX + 102.4, PY + 170.8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c03a2a';
    ctx.beginPath();
    ctx.moveTo(PX + 98, PY + 165.5); ctx.lineTo(PX + 101, PY + 166.4); ctx.lineTo(PX + 98, PY + 167.2);
    ctx.closePath(); ctx.fill();
    /* Forest patches: west, north, Hollowmoot surround, south.
     * Kept clear of nodes and labels by the design table. */
    function drawTreePatch(x0, y0, cols, rows, skipFirst) {
      /* V177 FOREST: dark canopy mass under the patch so
       * woods read as one area, not stamped trees in rows.
       * Soft ellipse, terrain paint only, trees unchanged. */
      ctx.fillStyle = 'rgba(34,74,34,0.30)';
      ctx.beginPath();
      ctx.ellipse(PX + x0 + (cols - 1) * 4, PY + y0 + (rows - 1) * 4 + 2,
        cols * 5.2, rows * 4.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(24,54,26,0.22)';
      ctx.beginPath();
      ctx.ellipse(PX + x0 + (cols - 1) * 4 + 2, PY + y0 + (rows - 1) * 4 + 3.4,
        cols * 4.6, rows * 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
      for (var ti = 0; ti < cols * rows; ti++) {
        if (skipFirst && ti === 0) continue;
        /* V168 FOREST (audit part01 #6): every pine centre now
         * passes detailClear (label boxes plus node keep-out),
         * the guard the grass and stipple passes already had, so
         * no crown can paint behind a label plaque again. */
        if (!detailClear(x0 + (ti % cols) * 8, y0 + Math.floor(ti / cols) * 8)) continue;
        /* V162 FOREST: each pine jittered off the rigid 8px
         * grid, scaled and tinted by a deterministic hash of
         * its grid spot, so a patch reads as a hand-painted
         * FFTA copse instead of stamped identical trees in
         * rows. Patch footprints and positions are unchanged
         * (jitter under 2px, scale 0.85 to 1.15). */
        var gx0 = x0 + (ti % cols) * 8, gy0 = y0 + Math.floor(ti / cols) * 8;
        var tx = gx0 + (realmHash(gx0, gy0) - 0.5) * 3;
        var ty = gy0 + (realmHash(gy0, gx0 + 7) - 0.5) * 2.4;
        var ts = 0.78 + realmHash(gx0 + 3, gy0 + 5) * 0.48; /* V176 forest variance */
        var tw = 4 * ts, th = 6 * ts;
        ctx.fillStyle = '#6a4a2a';
        ctx.fillRect(tx - 1, ty + 2, 2, 3);
        /* V158: ground shadow under each pine. */
        ctx.fillStyle = 'rgba(60,40,15,0.22)';
        ctx.beginPath(); ctx.ellipse(tx + 1, ty + 4, 4 * ts, 1.4, 0, 0, Math.PI * 2); ctx.fill();
        /* V170 FOREST: every third tree is a round-canopy oak
         * instead of a pine, deterministic by grid spot, so the
         * patches read as mixed FFTA woodland instead of one
         * stamped conifer repeated. Same footprint, trunk and
         * ground shadow; detailClear guard already passed. */
        if ((gx0 + gy0) % 3 === 0) {
          ctx.fillStyle = '#4a7a34';
          ctx.beginPath(); ctx.arc(tx - tw * 0.55, ty + 0.6, tw * 0.66, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(tx + tw * 0.55, ty + 0.6, tw * 0.66, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#568a3c';
          ctx.beginPath(); ctx.arc(tx, ty - th * 0.34, tw * 0.92, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(28,66,28,0.45)';
          ctx.beginPath(); ctx.arc(tx + tw * 0.3, ty + 1.2, tw * 0.62, 0, Math.PI); ctx.fill();
          ctx.fillStyle = 'rgba(160,205,110,0.75)';
          ctx.beginPath(); ctx.arc(tx - tw * 0.34, ty - th * 0.52, tw * 0.34, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(30,60,26,0.6)';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(tx, ty - th * 0.34, tw * 0.92, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
          continue;
        }
        ctx.fillStyle = ['#3a6a2a', '#4a7a3a', '#35602e', '#527f38'][ti % 4];
        ctx.beginPath(); ctx.moveTo(tx - tw, ty + 3); ctx.lineTo(tx, ty - th); ctx.lineTo(tx + tw, ty + 3); ctx.closePath(); ctx.fill();
        /* V158: dark lower canopy tier for cluster depth. */
        ctx.fillStyle = 'rgba(28,66,28,0.5)';
        ctx.beginPath(); ctx.moveTo(tx - tw, ty + 3); ctx.lineTo(tx, ty - th * 0.18); ctx.lineTo(tx + tw, ty + 3); ctx.closePath(); ctx.fill();
        /* V156: sunlit left facet so each pine reads painted. */
        ctx.fillStyle = 'rgba(140,190,100,0.55)';
        ctx.beginPath(); ctx.moveTo(tx - tw, ty + 3); ctx.lineTo(tx, ty - th); ctx.lineTo(tx, ty + 3); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(30,60,26,0.6)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(tx - tw, ty + 3); ctx.lineTo(tx, ty - th); ctx.lineTo(tx + tw, ty + 3); ctx.stroke();
      }
    }
    /* V169 FOREST (audit part01 #10): west patch pushed east
     * off the shore foam and the new west bay, corner tree
     * dropped so the 3 by 3 grid stops reading stamped. */
    drawTreePatch(15, 126, 3, 3, true);
    drawTreePatch(82, 28, 3, 2);
    /* V168 FOREST (audit part01 #6): the east patch at (198,76)
     * painted crowns directly behind the Reedbridge plaque. It
     * moves north to open ground west of the river, clear of
     * the Dreamrest, Reedbridge and Hollowmoot plaques and the
     * Hollowmoot ring, still the Hollowmoot forest surround. */
    /* V235 EAST: patch at (196,58) removed, its trees were detailClear-blocked and only the canopy blob painted behind the Hollowmoot plaque. */
    drawTreePatch(52, 165, 3, 2);
    /* V227 HOLLOWMOOT FOREST GROUND: dark forest wash and two
     * round-canopy oaks south-east of the Hollowmoot disc, so
     * the forest node sits in forest terrain like FFTA forest
     * clusters, not alone on tan parchment. Clear of the disc
     * (ends x237), blank point (224,86), bridge (215,69) and
     * both east plaques; terrain paint before roads/labels. */
    ctx.fillStyle = 'rgba(34,74,34,0.30)';
    ctx.beginPath(); ctx.ellipse(PX + 235, PY + 81, 10, 6.4, 0, 0, Math.PI * 2); ctx.fill();
    [[239, 79]] /* V235 EAST: second oak dropped, east strip breathing room */.forEach(function (oak227) {
      ctx.fillStyle = '#4a3420'; ctx.fillRect(PX + oak227[0] - 0.7, PY + oak227[1] + 1.6, 1.4, 3);
      ctx.fillStyle = '#2e5c22';
      ctx.beginPath(); ctx.arc(PX + oak227[0], PY + oak227[1], 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3f7a30';
      ctx.beginPath(); ctx.arc(PX + oak227[0] - 1.4, PY + oak227[1] - 1.2, 2.1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(190,225,150,0.85)';
      ctx.fillRect(PX + oak227[0] - 2, PY + oak227[1] - 2.2, 1.2, 1);
      ctx.strokeStyle = 'rgba(30,60,26,0.7)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(PX + oak227[0], PY + oak227[1], 3.6, Math.PI * 0.15, Math.PI * 0.9); ctx.stroke();
    });
    /* V228 STEPPE AND RIVER BANKS: dry amber grass ticks on the
     * north-centre steppe and green reed ticks along the east
     * river west bank, FFTA terrain texture where flat wash sat
     * bare. Every spot passes detailClear, clear of plaques,
     * rings and the river stroke; terrain paint before roads,
     * icons and labels. */
    ctx.lineWidth = 1;
    [[108,30],[118,36],[128,27],[138,34],[124,48],[114,24],[120,70],[140,64]].forEach(function (sp228) {
      if (!detailClear(sp228[0], sp228[1])) return;
      ctx.strokeStyle = 'rgba(150,104,38,0.85)';
      ctx.beginPath();
      ctx.moveTo(PX + sp228[0], PY + sp228[1]); ctx.lineTo(PX + sp228[0] - 2, PY + sp228[1] - 4);
      ctx.moveTo(PX + sp228[0] + 1, PY + sp228[1]); ctx.lineTo(PX + sp228[0] + 1, PY + sp228[1] - 5);
      ctx.moveTo(PX + sp228[0] + 2, PY + sp228[1]); ctx.lineTo(PX + sp228[0] + 4, PY + sp228[1] - 4);
      ctx.stroke();
      ctx.fillStyle = 'rgba(214,150,52,0.95)';
      ctx.fillRect(PX + sp228[0], PY + sp228[1] - 6, 1.6, 1.6);
      ctx.fillRect(PX + sp228[0] + 3.4, PY + sp228[1] - 5, 1.4, 1.4);
    });
    [[221,133],[212,152],[211,168],[202,66],[197,148]].forEach(function (rd228) {
      if (!detailClear(rd228[0], rd228[1])) return;
      ctx.strokeStyle = 'rgba(38,96,44,0.9)';
      ctx.beginPath();
      ctx.moveTo(PX + rd228[0], PY + rd228[1]); ctx.lineTo(PX + rd228[0] - 1.6, PY + rd228[1] - 5);
      ctx.moveTo(PX + rd228[0] + 1.4, PY + rd228[1]); ctx.lineTo(PX + rd228[0] + 1.4, PY + rd228[1] - 6);
      ctx.moveTo(PX + rd228[0] + 2.8, PY + rd228[1]); ctx.lineTo(PX + rd228[0] + 4.4, PY + rd228[1] - 5);
      ctx.stroke();
      ctx.fillStyle = 'rgba(96,58,28,0.95)';
      ctx.fillRect(PX + rd228[0] + 0.9, PY + rd228[1] - 7.4, 1.4, 2.2);
    });
    /* Mountain ridges: east edge, north, and two peaks flanking
     * Cragfall. */
    function drawPeak(mx, my) {
      /* V168 PEAKS (audit part01 #6): peak centres pass the same
       * detailClear guard as the tree patches, so no peak can
       * peek over a label plaque corner again. */
      if (!detailClear(mx, my)) return;
      /* V162 PEAKS: width and height vary per peak by a
       * deterministic hash of its spot, and grey scree dots
       * spill at the base, so a ridge reads hand-painted
       * instead of one stamped triangle repeated. Peak
       * centres are unchanged; east peaks stay on land. */
      var pw2 = 5.2 + realmHash(mx, my) * 1.8;
      var ph2 = 4.4 + realmHash(my, mx + 11) * 1.8;
      ctx.fillStyle = 'rgba(96,96,110,0.5)';
      ctx.fillRect(mx - pw2 - 1, my + 5, 1.4, 1);
      ctx.fillRect(mx + pw2 - 0.4, my + 5.6, 1.4, 1);
      ctx.fillRect(mx - 1, my + 6.2, 1.6, 1);
      /* V158: base shadow and ink ridge for peak depth. */
      ctx.fillStyle = 'rgba(60,40,15,0.22)';
      ctx.beginPath(); ctx.ellipse(mx + 1, my + 6, pw2, 1.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#9a9aa2';
      ctx.beginPath(); ctx.moveTo(mx - pw2, my + 5); ctx.lineTo(mx, my - ph2); ctx.lineTo(mx + pw2, my + 5); ctx.closePath(); ctx.fill();
      /* V156: shaded right facet, FFTA peak modelling.
       * V229 PEAK SHADOW: shadow depth varies per peak by hash
       * (two-plus grey steps, east bank range reads modelled,
       * not stamped) with a deeper inner shadow sliver along
       * the ridge foot. Same footprint, light stays west. */
      ctx.fillStyle = 'rgba(70,72,88,' + (0.52 + realmHash(mx * 3 + 7, my * 5) * 0.24).toFixed(2) + ')';
      ctx.beginPath(); ctx.moveTo(mx, my - ph2); ctx.lineTo(mx + pw2, my + 5); ctx.lineTo(mx, my + 5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(46,48,66,' + (0.25 + realmHash(my * 3 + 1, mx * 5) * 0.20).toFixed(2) + ')';
      ctx.beginPath(); ctx.moveTo(mx, my - ph2); ctx.lineTo(mx + pw2, my + 5); ctx.lineTo(mx + pw2 * 0.45, my + 5); ctx.closePath(); ctx.fill();
      /* V170 PEAKS: a warm sunlit facet on the west slope and
       * a jagged snow cap with a broken lower edge, so the
       * chart peaks read as painted rock and snow instead of
       * grey triangles with a white tip. Same footprint. */
      ctx.fillStyle = 'rgba(198,174,138,0.42)';
      ctx.beginPath(); ctx.moveTo(mx - pw2, my + 5); ctx.lineTo(mx, my - ph2); ctx.lineTo(mx, my + 5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f4f4f4';
      ctx.beginPath();
      /* V215 smaller snow cap, FFTA brown/grey peaks not alpine */
      ctx.moveTo(mx - pw2 * 0.26, my - ph2 * 0.52);
      ctx.lineTo(mx - pw2 * 0.13, my - ph2 * 0.68);
      ctx.lineTo(mx, my - ph2);
      ctx.lineTo(mx + pw2 * 0.14, my - ph2 * 0.70);
      ctx.lineTo(mx + pw2 * 0.26, my - ph2 * 0.52);
      ctx.lineTo(mx + pw2 * 0.13, my - ph2 * 0.44);
      ctx.lineTo(mx, my - ph2 * 0.58);
      ctx.lineTo(mx - pw2 * 0.13, my - ph2 * 0.42);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(74,116,52,0.8)';
      ctx.fillRect(mx - pw2 - 0.6, my + 4.4, 1.8, 1.1);
      ctx.fillRect(mx + pw2 - 1.2, my + 4.6, 1.8, 1.1);
      ctx.strokeStyle = 'rgba(70,72,88,0.7)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(mx - pw2, my + 5); ctx.lineTo(mx, my - ph2); ctx.lineTo(mx + pw2, my + 5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(mx, my - ph2); ctx.lineTo(mx, my + 5); ctx.stroke();
      /* V161 PEAKS: short ink hatch strokes down the shaded
       * facet, hand-engraved chart mountains instead of flat
       * grey triangles. Same peak footprint. */
      ctx.strokeStyle = 'rgba(52,54,70,0.55)';
      ctx.beginPath();
      ctx.moveTo(mx + 1.5, my - 1); ctx.lineTo(mx + 3.5, my + 1);
      ctx.moveTo(mx + 1, my + 1.5); ctx.lineTo(mx + 4, my + 3.5);
      ctx.moveTo(mx + 0.5, my + 3.5); ctx.lineTo(mx + 3, my + 5);
      ctx.stroke();
    }
    /* V157: east ridge pulled west onto the land; at x244 the
     * peaks hung half over the sea. x236 clears the Reedbridge
     * and Dunewell labels, the river and the Hollowmoot node. */
    /* V169 RIDGE (audit part01 #10): connecting ridge shade and
     * scree spill behind the east peaks, and the four centres
     * staggered in x and y, so the column reads as one range
     * instead of four stamped triangles on tan wash. Clear of
     * the Hollowmoot and Reedbridge plaques (both end x206)
     * and the river; peaks keep the detailClear guard. */
    ctx.fillStyle = 'rgba(110,104,96,0.34)';
    ctx.beginPath();
    ctx.moveTo(PX + 228, PY + 152);
    ctx.lineTo(PX + 231, PY + 118);
    ctx.lineTo(PX + 234, PY + 88);
    ctx.lineTo(PX + 240, PY + 84);
    ctx.lineTo(PX + 245, PY + 116);
    ctx.lineTo(PX + 244, PY + 152);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(96,96,110,0.5)';
    [[229, 104], [232, 120], [228, 136], [233, 150]].forEach(function (sc) {
      ctx.fillRect(PX + sc[0], PY + sc[1], 1.6, 1);
    });
    drawPeak(234, 94); drawPeak(233, 127); drawPeak(237, 145); /* V235 EAST: peak level with Reedbridge ring dropped */
    /* V170 CAVE: a dark cave mouth in the east ridge shade
     * between the lower peaks, the FFTA dungeon pictogram
     * read on the chart. Guarded by detailClear, clear of
     * the Hollowmoot and Reedbridge plaques, both rings and
     * the river; terrain paint only, no new node. */
    if (detailClear(229, 140)) {
      ctx.fillStyle = 'rgba(60,40,15,0.28)';
      ctx.beginPath(); ctx.ellipse(PX + 230, PY + 144.6, 5.4, 1.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8a7c66';
      ctx.beginPath();
      ctx.moveTo(PX + 224.6, PY + 144);
      ctx.lineTo(PX + 226.4, PY + 136.6);
      ctx.lineTo(PX + 231, PY + 134.8);
      ctx.lineTo(PX + 235, PY + 137.4);
      ctx.lineTo(PX + 235.6, PY + 144);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(110,96,76,0.6)';
      ctx.beginPath();
      ctx.moveTo(PX + 231, PY + 134.8);
      ctx.lineTo(PX + 235, PY + 137.4);
      ctx.lineTo(PX + 235.6, PY + 144);
      ctx.lineTo(PX + 231.4, PY + 144);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#241c14';
      ctx.beginPath();
      ctx.moveTo(PX + 227.2, PY + 144);
      ctx.lineTo(PX + 227.2, PY + 140.4);
      ctx.quadraticCurveTo(PX + 230, PY + 137.6, PX + 232.8, PY + 140.4);
      ctx.lineTo(PX + 232.8, PY + 144);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#6e604c';
      ctx.beginPath();
      ctx.moveTo(PX + 228.6, PY + 139.6); ctx.lineTo(PX + 229.4, PY + 139.6); ctx.lineTo(PX + 229, PY + 141.4);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(PX + 230.8, PY + 139.2); ctx.lineTo(PX + 231.6, PY + 139.2); ctx.lineTo(PX + 231.2, PY + 141.2);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(74,62,44,0.85)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(PX + 224.6, PY + 144);
      ctx.lineTo(PX + 226.4, PY + 136.6);
      ctx.lineTo(PX + 231, PY + 134.8);
      ctx.lineTo(PX + 235, PY + 137.4);
      ctx.lineTo(PX + 235.6, PY + 144);
      ctx.stroke();
    }
    /* V177 NORTH RIDGE: connecting ridge shade and scree
     * apron behind the north peaks, like the east range,
     * so three triangles read as one mountain range.
     * Clear of Gatehollow/Dreamrest plaques, paint only. */
    ctx.fillStyle = 'rgba(110,104,96,0.32)';
    ctx.beginPath();
    ctx.moveTo(PX + 116, PY + 38);
    ctx.lineTo(PX + 124, PY + 26);
    ctx.lineTo(PX + 142, PY + 22);
    ctx.lineTo(PX + 160, PY + 24);
    ctx.lineTo(PX + 168, PY + 38);
    ctx.quadraticCurveTo(PX + 142, PY + 42, PX + 116, PY + 38);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(96,96,110,0.5)';
    [[122, 39], [134, 40], [148, 39], [160, 40], [128, 42], [154, 42]].forEach(function (sc2) {
      ctx.fillRect(PX + sc2[0], PY + sc2[1], 1.6, 1);
    });
    drawPeak(126, 30); drawPeak(142, 28); drawPeak(158, 30);
    /* V224 NORTH RANGE: three smaller front-row satellite
     * peaks overlap the back row so the north mountains read
     * as one clustered FFTA range, not three stamped triangles
     * in a line. Same drawPeak guard, clear of both plaques. */
    drawPeak(118, 35); drawPeak(150, 35); drawPeak(166, 36);
    /* V168 PEAKS (audit part01 #6): Cragfall flanking peaks up
     * 4px so their bases clear the Cragfall and Reedbridge
     * plaque tops cleanly instead of peeking over the corners. */
    drawPeak(108, 68); drawPeak(148, 66);
    /* V168 INTERIOR (audit part01 #5): the central-south blank
     * inside the road polygon gains chart detail in the FFTA
     * manner, terrain pictogram clusters instead of empty wash:
     * a copse and standing stones around (84,122), hedgerow
     * lines along the (150,124) field plot and a ruined tower
     * north of it. Every cluster is detailClear-guarded at its
     * centre and paints with the terrain, before river, roads,
     * icons and labels, so no plaque, ring or route is covered. */
    drawTreePatch(98, 128, 2, 1);
    if (detailClear(78, 121)) {
      ctx.fillStyle = 'rgba(60,40,15,0.22)';
      ctx.beginPath(); ctx.ellipse(PX + 78, PY + 126, 9, 1.8, 0, 0, Math.PI * 2); ctx.fill();
      [[72, 118, 3, 8], [78, 116, 3.4, 10], [84, 119, 2.8, 7]].forEach(function (st) {
        ctx.fillStyle = '#a8a49a';
        ctx.beginPath();
        ctx.moveTo(PX + st[0], PY + st[1] + st[3]);
        ctx.lineTo(PX + st[0] + 0.6, PY + st[1]);
        ctx.lineTo(PX + st[0] + st[2] - 0.6, PY + st[1] + 0.8);
        ctx.lineTo(PX + st[0] + st[2], PY + st[1] + st[3]);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(84,84,92,0.55)';
        ctx.fillRect(PX + st[0] + st[2] - 1.1, PY + st[1] + 1, 1.1, st[3] - 1);
        ctx.strokeStyle = 'rgba(70,68,60,0.8)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(PX + st[0], PY + st[1] + st[3]);
        ctx.lineTo(PX + st[0] + 0.6, PY + st[1]);
        ctx.lineTo(PX + st[0] + st[2] - 0.6, PY + st[1] + 0.8);
        ctx.lineTo(PX + st[0] + st[2], PY + st[1] + st[3]);
        ctx.stroke();
      });
      ctx.strokeStyle = 'rgba(62,106,40,0.75)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(PX + 68, PY + 127);
      ctx.quadraticCurveTo(PX + 78, PY + 124.5, PX + 88, PY + 127);
      ctx.stroke();
    }
    if (detailClear(150, 124)) {
      ctx.strokeStyle = 'rgba(62,106,40,0.8)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 2]);
      ctx.beginPath();
      ctx.moveTo(PX + 137, PY + 130.5);
      ctx.quadraticCurveTo(PX + 150, PY + 133, PX + 163, PY + 130.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(PX + 137, PY + 117.5);
      ctx.quadraticCurveTo(PX + 150, PY + 115, PX + 163, PY + 117.5);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (detailClear(164, 120)) {
      ctx.fillStyle = 'rgba(60,40,15,0.22)';
      ctx.beginPath(); ctx.ellipse(PX + 164, PY + 125, 6, 1.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#b8a888';
      ctx.fillRect(PX + 160.5, PY + 116, 7, 9);
      ctx.fillStyle = 'rgba(122,96,62,0.55)';
      ctx.fillRect(PX + 165.5, PY + 116, 2, 9);
      ctx.strokeStyle = 'rgba(84,64,36,0.85)';
      ctx.lineWidth = 1;
      ctx.strokeRect(PX + 160.5, PY + 116, 7, 9);
      ctx.beginPath();
      ctx.moveTo(PX + 160.5, PY + 119); ctx.lineTo(PX + 167.5, PY + 119);
      ctx.moveTo(PX + 160.5, PY + 122); ctx.lineTo(PX + 167.5, PY + 122);
      ctx.stroke();
      ctx.fillStyle = '#3a2c1c';
      ctx.fillRect(PX + 163, PY + 117.6, 2, 3);
      ctx.fillStyle = '#e8dcc0';
      ctx.fillRect(PX + 160.5, PY + 116, 2.4, 1.6);
      ctx.fillRect(PX + 165.2, PY + 116, 2.3, 1.2);
      ctx.fillStyle = 'rgba(62,106,40,0.8)';
      ctx.fillRect(PX + 160.5, PY + 121, 1.6, 4);
      ctx.fillRect(PX + 158.6, PY + 124, 1.8, 1.2);
      ctx.fillRect(PX + 168, PY + 124.4, 1.6, 1.1);
    }
    /* River: blue band from the top edge, through Reedbridge, to
     * the bottom edge. Drawn before the roads, under the icons. */
    /* V172 DUNGEON: a ruined stone keep in the east interior,
     * the FFTA dungeon terrain pictogram the chart was missing
     * (cave mouth shipped v170, dungeon never did). Fixed spot
     * detailClear-guarded, painted with the terrain under the
     * river, roads, icons and labels. */
    if (detailClear(182, 122)) {
      ctx.fillStyle = 'rgba(60,40,15,0.28)';
      ctx.beginPath(); ctx.ellipse(PX + 183, PY + 129, 9, 2.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7a766e';
      ctx.fillRect(PX + 176, PY + 114, 9, 14);
      ctx.fillRect(PX + 176, PY + 111, 2.4, 3); ctx.fillRect(PX + 180, PY + 111, 2.4, 3);
      ctx.fillRect(PX + 183.6, PY + 111, 2.4, 3);
      ctx.fillStyle = '#8f8a80';
      ctx.fillRect(PX + 185, PY + 120, 7, 8);
      ctx.beginPath();
      ctx.moveTo(PX + 185, PY + 120); ctx.lineTo(PX + 189, PY + 117); ctx.lineTo(PX + 192, PY + 120);
      ctx.lineTo(PX + 192, PY + 128); ctx.lineTo(PX + 185, PY + 128); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(52,50,44,0.85)';
      ctx.lineWidth = 1;
      ctx.strokeRect(PX + 176, PY + 114, 9, 14);
      ctx.beginPath();
      ctx.moveTo(PX + 176, PY + 119); ctx.lineTo(PX + 185, PY + 119);
      ctx.moveTo(PX + 176, PY + 124); ctx.lineTo(PX + 192, PY + 124);
      ctx.stroke();
      ctx.fillStyle = '#1c1a24';
      ctx.beginPath();
      ctx.moveTo(PX + 179, PY + 128); ctx.lineTo(PX + 179, PY + 121);
      ctx.quadraticCurveTo(PX + 180.5, PY + 119.4, PX + 182, PY + 121);
      ctx.lineTo(PX + 182, PY + 128); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8c838';
      ctx.fillRect(PX + 183.2, PY + 115.6, 1.3, 2);
      ctx.fillStyle = 'rgba(90,84,70,0.8)';
      ctx.fillRect(PX + 173.6, PY + 127, 2, 1.2); ctx.fillRect(PX + 193, PY + 127.4, 1.8, 1.1);
      /* V227 KEEP: red pennant on the keep roof and a dashed
       * dirt footpath west to the blank point, so the dungeon
       * pictogram reads held and reached, FFTA dungeon ground,
       * not a grey castle floating on green. Banner clears the
       * Reedbridge plaque (bottom y102); terrain paint only. */
      ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(PX + 180.5, PY + 111); ctx.lineTo(PX + 180.5, PY + 108); /* V235 EAST: pennant clear of Reedbridge plaque */ ctx.stroke();
      ctx.fillStyle = '#c8321e';
      ctx.beginPath();
      ctx.moveTo(PX + 180.5, PY + 108); ctx.lineTo(PX + 184, PY + 109.2); ctx.lineTo(PX + 180.5, PY + 110.4);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(150,116,64,0.45)'; /* V235 EAST footpath fade */ ctx.lineWidth = 1.6; ctx.setLineDash([3, 2]);
      ctx.beginPath();
      ctx.moveTo(PX + 176, PY + 126.5);
      ctx.quadraticCurveTo(PX + 169, PY + 129, PX + 163.5, PY + 124.5);
      ctx.stroke(); ctx.setLineDash([]);
    }
    /* V231 EAST CLEARING: quiet parchment clearings behind the
     * Dreamrest, Hollowmoot and Reedbridge plaque rows mute the
     * snow, forest and peak detail crowding the east cluster,
     * FFTA flat gold land with pictograms and ink dominant.
     * Painted with the terrain before river, roads, rings and
     * plaques, so every route and label stays crisp; nodes,
     * labels and routes unmoved. */
    ctx.fillStyle = 'rgba(246,238,214,0.34)'; /* V235 EAST inner clearing up */
    [[172, 46, 36, 11], [182, 66, 36, 11], [174, 95, 38, 10]].forEach(function (ec) {
      ctx.beginPath();
      ctx.ellipse(PX + ec[0], PY + ec[1], ec[2], ec[3], 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = 'rgba(246,238,214,0.12)'; /* V235 EAST outer halo shrunk, halos no longer merge */
    [[172, 46, 36, 11], [182, 66, 36, 11], [174, 95, 38, 11]].forEach(function (ec2) {
      ctx.beginPath();
      ctx.ellipse(PX + ec2[0], PY + ec2[1], ec2[2], ec2[3], 0, 0, Math.PI * 2);
      ctx.fill();
    });
    /* V168 RIVER (audit part01 #8): two control points bow a
     * few px so the course meanders instead of running as a
     * straight border stripe: upper reach 2px west, lower reach
     * 2px east away from the Dunewell ring. The Reedbridge
     * control (216,104) and its neighbours are untouched, so
     * the course still passes through Reedbridge and every
     * node keep-out holds. */
    /* V195 RIVER: 11 alternating controls, five direction
     * reversals, endpoints and Reedbridge (216,104) fixed,
     * so the course winds like an FFTA river instead of a
     * straight canal stripe. Tapers below carry 10 widths. */
    var riverPts = [[204, 0], [200, 18], [212, 38], [220, 58], [210, 80],
      [216, 104], [225, 124], [209, 144], [202, 160], [207, 176], [196, 192]];
    /* V157 RIVER: quadratic curves through the same points, so
     * the course through Reedbridge is unchanged but the river
     * winds instead of bending like a pipe. Sandy bank, blue
     * body and flow dashes kept, round joins throughout. */
    function riverPath() {
      ctx.beginPath();
      ctx.moveTo(PX + riverPts[0][0], PY + riverPts[0][1]);
      for (var rp = 1; rp < riverPts.length - 1; rp++) {
        ctx.quadraticCurveTo(PX + riverPts[rp][0], PY + riverPts[rp][1],
          PX + (riverPts[rp][0] + riverPts[rp + 1][0]) / 2, PY + (riverPts[rp][1] + riverPts[rp + 1][1]) / 2);
      }
      ctx.lineTo(PX + riverPts[riverPts.length - 1][0], PY + riverPts[riverPts.length - 1][1]);
    }
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    /* V168 RIVER (audit part01 #8): the stroke tapers segment
     * by segment, narrow at the spring, wider toward the delta,
     * instead of one uniform-width stripe. Each segment is the
     * same quadratic piece riverPath draws (midpoint to
     * midpoint through its control point, last piece the line
     * to the bottom edge), stroked with round caps so joints
     * stay seamless. Course and Reedbridge crossing unchanged. */
    function riverSeg(si) {
      var pA = si === 0 ? riverPts[0] :
        [(riverPts[si][0] + riverPts[si + 1][0]) / 2, (riverPts[si][1] + riverPts[si + 1][1]) / 2];
      ctx.beginPath();
      ctx.moveTo(PX + pA[0], PY + pA[1]);
      if (si < riverPts.length - 2) {
        ctx.quadraticCurveTo(PX + riverPts[si + 1][0], PY + riverPts[si + 1][1],
          PX + (riverPts[si + 1][0] + riverPts[si + 2][0]) / 2,
          PY + (riverPts[si + 1][1] + riverPts[si + 2][1]) / 2);
      } else {
        ctx.lineTo(PX + riverPts[riverPts.length - 1][0], PY + riverPts[riverPts.length - 1][1]);
      }
      ctx.stroke();
    }
    function riverTaper(widths) {
      for (var si2 = 0; si2 < widths.length; si2++) {
        ctx.lineWidth = widths[si2];
        riverSeg(si2);
      }
    }
    ctx.strokeStyle = 'rgba(168,132,78,0.55)';
    riverTaper([6, 6.6, 7.4, 8, 7.6, 8.4, 8, 8.5, 8.8, 9]);
    /* V159 RIVER: deep bank edge under the body and a second
     * offset flow highlight, so the river reads banked and
     * moving. Course through Reedbridge unchanged. */
    ctx.strokeStyle = 'rgba(46,92,150,0.65)';
    riverTaper([4.4, 5, 5.6, 6, 5.6, 6.4, 6, 6.6, 6.9, 7.2]);
    ctx.strokeStyle = '#6793c2'; /* V217 river matches lakes */
    riverTaper([3.4, 4, 4.6, 5, 4.6, 5.4, 5, 5.6, 5.9, 6.2]);
    ctx.strokeStyle = 'rgba(150,188,226,0.45)'; /* V217 river centreline softened, no pipe gloss */
    riverTaper([1.4, 1.7, 2, 2.2, 1.8, 2.3, 2, 2.3, 2.5, 2.6]);
    ctx.strokeStyle = 'rgba(255,255,255,0.38)'; /* V195 flow glints, no pipe centreline */
    ctx.lineWidth = 1;
    ctx.setLineDash([2.5, 9]);
    riverPath(); ctx.stroke();
    ctx.strokeStyle = 'rgba(190,222,250,0.42)';
    ctx.setLineDash([1.5, 11]);
    ctx.lineDashOffset = 6;
    riverPath(); ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
    /* Red-brown roads under the icons, the travel graph. */
    function nodeXY(id) { return { x: PX + REALM_NODES[id].x, y: PY + REALM_NODES[id].y }; }
    /* V157 ROADS: FFTA red route lines on the same straight
     * geometry. A thin pale parchment casing under a red-brown
     * route line, round caps and joins. The thick tan chart
     * bars are gone, so roads stop dominating the terrain and
     * never swallow labels. */
    /* V161 ROADS: routes bow gently like hand-drawn FFTA chart
     * roads instead of ruler-straight lines. Each edge paints
     * as one quadratic curve whose control point sits off the
     * midpoint by a subtle deterministic bow (10 percent of
     * the edge length, clamped 3 to 9px, so the painted road
     * deviates at most about 4px). The sign per edge is fixed
     * in the table below, chosen so every curve bows away
     * from the nearest label plaque. Endpoints stay exactly
     * at the node rings; REALM_EDGES, node positions, hit
     * areas, navigation and walker travel are unchanged,
     * paint geometry only. */
    var ROAD_BOW = [-1, 1, 1, -1, -1, 1, 1, 1, 1, 1, -1];
    var ei;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (ei = 0; ei < REALM_EDGES.length; ei++) {
      var a = nodeXY(REALM_EDGES[ei][0]), b = nodeXY(REALM_EDGES[ei][1]);
      var rdx = b.x - a.x, rdy = b.y - a.y;
      var rlen = Math.sqrt(rdx * rdx + rdy * rdy);
      var bow = Math.max(3, Math.min(9, rlen * 0.10)) * (ROAD_BOW[ei] || 1);
      var rcx = (a.x + b.x) / 2 - rdy / rlen * bow;
      var rcy = (a.y + b.y) / 2 + rdx / rlen * bow;
      /* V176 ROADS: dirt track bed under the FFTA red route,
       * wide tan wash, pale casing, thinner bright red core,
       * so routes sit in the land instead of floating over it.
       * Same bow geometry, endpoints and hit areas. */
      ctx.strokeStyle = 'rgba(186,146,88,0.18)'; /* V195 slim FFTA red route */
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(rcx, rcy, b.x, b.y); ctx.stroke();
      ctx.strokeStyle = 'rgba(246,236,204,0.30)'; /* V217 casing down */
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(rcx, rcy, b.x, b.y); ctx.stroke();
      var routeLocked233 = !realmEdgeUnlocked(REALM_EDGES[ei][0], REALM_EDGES[ei][1]);
      ctx.strokeStyle = routeLocked233 ? 'rgba(96,92,88,0.75)' : '#c8321e'; /* V233 locked roads read grey, V217 red when open */
      ctx.lineWidth = 1.9;
      /* V210 ROUTES: FFTA dashed segments on routes touching an
       * unvisited node, solid red once both ends are known, so
       * known country reads at a glance like the ghost rings.
       * Bed and casing stay solid, geometry untouched. */
      var routeKnown210 = ((state.visitedMaps || {})[REALM_EDGES[ei][0]] || state.realmNode === REALM_EDGES[ei][0]) &&
        ((state.visitedMaps || {})[REALM_EDGES[ei][1]] || state.realmNode === REALM_EDGES[ei][1]);
      ctx.setLineDash(routeKnown210 && !routeLocked233 ? [] : [5, 3]); /* V217 unknown dash longer, V233 locked dashed */
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(rcx, rcy, b.x, b.y); ctx.stroke();
      ctx.setLineDash([]);
      /* V159 ROADS, V161 curve: FFTA route waypoint dots,
       * cream beads with a dark rim every 16px, kept clear of
       * both node rings, now sampled on the bowed curve so
       * the beads sit on the painted road. */
      for (var rd2 = 20; routeKnown210 && !routeLocked233 && rd2 < rlen - 12; rd2 += 20) /* V217 beads sparser */ { /* V210 no beads on dashed unknown routes */
        var rt = rd2 / rlen, ru = 1 - rt;
        var rpx = ru * ru * a.x + 2 * ru * rt * rcx + rt * rt * b.x;
        var rpy = ru * ru * a.y + 2 * ru * rt * rcy + rt * rt * b.y;
        var rda = Math.sqrt((rpx - a.x) * (rpx - a.x) + (rpy - a.y) * (rpy - a.y));
        var rdb = Math.sqrt((rpx - b.x) * (rpx - b.x) + (rpy - b.y) * (rpy - b.y));
        if (rda < 13 || rdb < 13) continue;
        /* V172 ROADS: waypoint beads also keep clear of label
         * plaques, not just node rings, so no bead ghosts under
         * a translucent plaque. Paint only. */
        if (!detailClear(rpx - PX, rpy - PY)) continue;
        ctx.fillStyle = '#f6e8c2';
        ctx.beginPath(); ctx.arc(rpx, rpy, 1.0, 0, Math.PI * 2); ctx.fill(); /* V176 bead */
        ctx.strokeStyle = 'rgba(110,40,26,0.85)';
        ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.arc(rpx, rpy, 1.0, 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
    /* V220 BLANK POINTS: FFTA chart carries blank ring points
     * for places not yet placed; five pale blank rings in open
     * routes make the realm read larger than eight nodes.
     * Paint only, no node, no hit area. Painted after the
     * road loop so the cream disc breaks the red route
     * instead of the route crossing the disc. */
    [[86, 66], [150, 74], [224, 86], [159, 123], [72, 131]] /* V225 blank off Hollowmoot plaque: (157,73) clearance -1.78, (150,74) +4.41 and nearer the bowed route; V223 blanks break routes like unplaced FFTA points */.forEach(function (bp) {
      /* V227 BLANK POINTS: smaller pale blue-grey rings, the
       * FFTA unplaced point read (study: plain rings clearly
       * smaller than placed icons), so blanks stop competing
       * with the eight placed discs as cream coins. Centres
       * and route break unchanged, still no hit area. */
      ctx.fillStyle = 'rgba(60,40,15,0.22)';
      ctx.beginPath(); ctx.arc(PX + bp[0] + 0.7, PY + bp[1] + 1.2, 3.9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(214,226,232,0.92)';
      ctx.beginPath(); ctx.arc(PX + bp[0], PY + bp[1], 3.9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(70,90,110,0.9)';
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(PX + bp[0], PY + bp[1], 3.9, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(120,140,160,0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(PX + bp[0], PY + bp[1], 2.1, 0, Math.PI * 2); ctx.stroke();
    });
    /* V163 RIVER: reed tufts on both banks, spring rings where
     * the river enters at the top edge and a delta fan where it
     * leaves at the bottom, the FFTA chart water read. Every
     * tuft is detailClear-guarded (label boxes and 13px node
     * keep-out) and painted with the terrain, before roads,
     * icons and labels. Course and width unchanged. */
    ctx.strokeStyle = 'rgba(52,110,52,0.85)';
    ctx.lineWidth = 1;
    [[198, 26], [224, 84], [214, 126], [218, 140], [190, 168]].forEach(function (rd3) { /* V195 reeds on new course */
      if (!detailClear(rd3[0], rd3[1])) return;
      ctx.beginPath();
      ctx.moveTo(PX + rd3[0], PY + rd3[1]); ctx.lineTo(PX + rd3[0] - 2, PY + rd3[1] - 5);
      ctx.moveTo(PX + rd3[0] + 1, PY + rd3[1]); ctx.lineTo(PX + rd3[0] + 1, PY + rd3[1] - 6);
      ctx.moveTo(PX + rd3[0] + 2, PY + rd3[1]); ctx.lineTo(PX + rd3[0] + 4, PY + rd3[1] - 5);
      ctx.stroke();
      ctx.fillStyle = 'rgba(122,90,42,0.8)';
      ctx.fillRect(PX + rd3[0], PY + rd3[1] - 7, 1, 2);
      ctx.fillRect(PX + rd3[0] + 3, PY + rd3[1] - 6, 1, 2);
    });
    /* V168 RIVER (audit part01 #8): spring rings move south
     * from (205,7), where the date chip painted over them, to
     * (208,24) on the upper course, clear of the chip (bottom
     * edge y18), the Dreamrest plaque and ring. */
    ctx.strokeStyle = 'rgba(190,222,250,0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(PX + 205, PY + 24, 5, 2, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(PX + 205, PY + 24, 2.6, 1.1, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(122,168,216,0.8)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(PX + 204, PY + 176); ctx.quadraticCurveTo(PX + 195, PY + 184, PX + 188, PY + 191);
    ctx.moveTo(PX + 204, PY + 176); ctx.quadraticCurveTo(PX + 207, PY + 184, PX + 208, PY + 191);
    ctx.stroke();
    ctx.lineWidth = 1;
    /* V230 RIVER DELTA: the east river mouth fans into the
     * south sea above the footer instead of one blue stripe
     * hitting the frame. Three distributary channels in river
     * blue with turquoise shallows edges (V229 sea family),
     * silt islands between them and foam flecks at the mouths,
     * FFTA chart delta. Clear of the Dunewell plaque (ends
     * x180), ring (bottom y161) and cactus (215,174); nodes,
     * routes and labels unmoved. */
    ctx.lineCap = 'round';
    [[204, 168, 196, 174, 191, 178, 3.4], [205, 169, 204, 175, 203, 178, 3.8],
     [206, 168, 211, 173, 215, 178, 3.0]].forEach(function (dch) {
      ctx.strokeStyle = 'rgba(64,188,182,0.55)';
      ctx.lineWidth = dch[6] + 2.2;
      ctx.beginPath();
      ctx.moveTo(PX + dch[0], PY + dch[1]);
      ctx.quadraticCurveTo(PX + dch[2], PY + dch[3], PX + dch[4], PY + dch[5]);
      ctx.stroke();
      ctx.strokeStyle = '#6793c2';
      ctx.lineWidth = dch[6];
      ctx.beginPath();
      ctx.moveTo(PX + dch[0], PY + dch[1]);
      ctx.quadraticCurveTo(PX + dch[2], PY + dch[3], PX + dch[4], PY + dch[5]);
      ctx.stroke();
    });
    ctx.fillStyle = 'rgba(238,214,156,0.95)';
    [[198.5, 174.5, 2.6, 1.3], [208.5, 174, 2.4, 1.2], [201, 177, 2.0, 1.0]].forEach(function (silt) {
      ctx.beginPath();
      ctx.ellipse(PX + silt[0], PY + silt[1], silt[2], silt[3], 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = 'rgba(248,252,255,0.85)';
    [[191, 177.4], [203, 177.6], [215, 177.4], [197, 172.6], [210, 171.8]].forEach(function (dff) {
      ctx.fillRect(PX + dff[0], PY + dff[1], 1.6, 0.9);
    });
    /* V232 DELTA MOUTH FOAM LIFT: the V231 arcs centred
     * y176.4 r3.6 bottomed at y180, under the footer strip
     * (top y178, painted later), so only the arc end ticks
     * survived and the east tick blended into the turquoise
     * shallows (play probe mouth cream 191:32 203:16 215:0).
     * Arcs and deep band lifted wholly above the footer,
     * slightly fatter, flecks raised and enlarged, so all
     * three mouths read as active water on the FFTA chart.
     * Clear of the Dunewell plaque and the cactus (215,174);
     * channels, nodes and labels unmoved. */
    ctx.strokeStyle = 'rgba(46,92,150,0.55)';
    ctx.lineWidth = 2.6;
    [[191, 174.2], [203, 174.4], [215, 174.2]].forEach(function (dm) {
      ctx.beginPath();
      ctx.arc(PX + dm[0], PY + dm[1], 4.0, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    });
    ctx.strokeStyle = 'rgba(250,246,230,0.98)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([2.6, 1.4]);
    [[191, 173.4], [203, 173.6], [215, 173.4]].forEach(function (dm2) {
      ctx.beginPath();
      ctx.arc(PX + dm2[0], PY + dm2[1], 3.6, Math.PI * 0.1, Math.PI * 0.9);
      ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(250,246,230,0.95)';
    [[187.3, 172.6], [194.3, 173], [199.3, 172.8], [206.3, 173.2],
     [211.3, 172.6], [217.8, 173]].forEach(function (df2) {
      ctx.fillRect(PX + df2[0], PY + df2[1], 2.2, 1.2);
    });
    /* V232 COAST FOAM CONTINUITY: broken cream arcs tying the
     * delta foam family east along the SE coast and into the
     * west bay, matching the V159 coast scallops so the chart
     * sea edge reads as one inked FFTA coastline. Paint only,
     * clear of plaques, rings and the footer.
     * V234 COAST FOAM LIFT: v233 play measured the middle arcs
     * (233,167) and (11.5,76) at 0 strict cream px. One thin
     * dashed stroke on diagonal/steep runs has no full
     * coverage core pixel, so it blends under cream; the delta
     * mouths pass because a fatter arc stacks with solid
     * flecks. Coast arcs now match the delta weight (alpha
     * 0.98, width 1.6, dash 2.6/1.4) and each arc gains one
     * solid crest fleck in delta fleck style. NE coast arcs
     * join the family so the foam runs unbroken from the west
     * bay around to the delta. Centres, radii, labels, nodes
     * unmoved; flecks clear of plaques, compass and footer. */
    ctx.strokeStyle = 'rgba(250,246,230,0.98)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([2.6, 1.4]);
    [[224, 171.5], [233, 167], [240.5, 160.5]].forEach(function (cf) {
      ctx.beginPath();
      ctx.ellipse(PX + cf[0], PY + cf[1], 3.6, 2.2, -0.6, Math.PI * 0.05, Math.PI * 0.95);
      ctx.stroke();
    });
    [[13, 66], [11.5, 76], [13, 86]].forEach(function (wf) {
      ctx.beginPath();
      ctx.ellipse(PX + wf[0], PY + wf[1], 2.4, 3.6, 0, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();
    });
    [[238, 34], [244, 44], [246, 56]].forEach(function (nf) {
      ctx.beginPath();
      ctx.ellipse(PX + nf[0], PY + nf[1], 2.4, 3.6, 0, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(250,246,230,0.95)';
    [[224, 173], [233, 168], [241, 162], [14, 65], [13, 75],
     [14, 85], [239, 33], [245, 43], [247, 55]].forEach(function (cff) {
      ctx.fillRect(PX + cff[0], PY + cff[1], 2.2, 1.2);
    });
    ctx.lineCap = 'butt';
    /* V170 RIVER: white riffle chevrons at the bends and grey
     * pebbles on the west bank, so the course reads as moving
     * water over a bed instead of a smooth blue band. Every
     * mark is detailClear-guarded, clear of both plaques,
     * the Reedbridge and Dunewell rings and the bridges;
     * course, width and crossing are unchanged. */
    ctx.strokeStyle = 'rgba(248,252,255,0.75)';
    ctx.lineWidth = 1;
    [[214, 88], [221, 120], [212, 140], [205, 168]].forEach(function (rf) { /* V195 riffles on new course */
      if (!detailClear(rf[0], rf[1])) return;
      ctx.beginPath();
      ctx.moveTo(PX + rf[0] - 3, PY + rf[1] - 2);
      ctx.lineTo(PX + rf[0], PY + rf[1] + 1);
      ctx.lineTo(PX + rf[0] + 3, PY + rf[1] - 2);
      ctx.moveTo(PX + rf[0] - 2, PY + rf[1] + 1.6);
      ctx.lineTo(PX + rf[0], PY + rf[1] + 3.6);
      ctx.lineTo(PX + rf[0] + 2, PY + rf[1] + 1.6);
      ctx.stroke();
    });
    ctx.fillStyle = 'rgba(110,110,120,0.8)';
    [[202, 30], [207, 76], [227, 118], [208, 136]].forEach(function (pb2) { /* V195 pebbles on new course */
      if (!detailClear(pb2[0], pb2[1])) return;
      ctx.fillRect(PX + pb2[0], PY + pb2[1], 1.7, 1.1);
      ctx.fillRect(PX + pb2[0] + 2.2, PY + pb2[1] + 1.2, 1.3, 1);
    });
    /* Compass rose, top left, fully inside the parchment. V122:
     * the old rose was a 12px circle at (20,34) with a 6px 'N'
     * that straddled the coastline and sat half over the blue sea
     * under the title chip, so it read small and clipped. The rose
     * is now a 20px four-point rose centred at (18,48): the ring
     * clears the Gatehollow node ring by 4px, the walker pulse by
     * 2px, and the north lake by 12px, and the 8px 'N' sits
     * between the ring top (38) and the coastline (about 24 at
     * this x), fully on parchment. */
    var cx0 = PX + 15, cy0 = PY + 45; /* V194 compass NW + smaller: banner-tip gap 2.3 to 3.5px, arc gap 2.5 to 4.5px, west edge stays on parchment */
    /* V158 COMPASS: double ring, diagonal ticks, split north
     * point (red west half, ink east half), FFTA chart rose. */
    ctx.fillStyle = 'rgba(246,232,196,0.92)'; /* V235 compass backing opaque, terrain no longer bleeds through disc */
    ctx.beginPath(); ctx.arc(cx0, cy0, 7.9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5a3a22';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx0, cy0, 7.9, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(90,58,34,0.55)';
    ctx.beginPath(); ctx.arc(cx0, cy0, 5.8, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#5a3a22';
    [[5.4, -5.4], [5.4, 5.4], [-5.4, 5.4], [-5.4, -5.4]].forEach(function (tk) {
      ctx.beginPath();
      ctx.moveTo(cx0 + tk[0] * 0.72, cy0 + tk[1] * 0.72);
      ctx.lineTo(cx0 + tk[0], cy0 + tk[1]);
      ctx.stroke();
    });
    /* V165 COMPASS: pale diagonal star points between the
     * cardinal points, the full FFTA chart rose read instead
     * of a plain four-point cross. Same centre and ring. */
    ctx.fillStyle = 'rgba(168,132,78,0.75)';
    [[4.4, -4.4], [4.4, 4.4], [-4.4, 4.4], [-4.4, -4.4]].forEach(function (dp) {
      var px2 = dp[1] > 0 ? 1.4 : -1.4, py2 = dp[0] > 0 ? -1.4 : 1.4;
      ctx.beginPath();
      ctx.moveTo(cx0 + dp[0], cy0 + dp[1]);
      ctx.lineTo(cx0 + px2, cy0 + py2);
      ctx.lineTo(cx0 - px2, cy0 - py2);
      ctx.closePath(); ctx.fill();
    });
    ctx.fillStyle = '#a83a2a';
    ctx.beginPath(); ctx.moveTo(cx0, cy0 - 7.1); ctx.lineTo(cx0 - 3, cy0); ctx.lineTo(cx0, cy0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5a3a22';
    ctx.beginPath(); ctx.moveTo(cx0, cy0 - 7.1); ctx.lineTo(cx0, cy0); ctx.lineTo(cx0 + 3, cy0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5a3a22';
    ctx.beginPath(); ctx.moveTo(cx0, cy0 + 7.1); ctx.lineTo(cx0 - 2, cy0); ctx.lineTo(cx0 + 2, cy0); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx0 + 7.1, cy0); ctx.lineTo(cx0, cy0 - 2); ctx.lineTo(cx0, cy0 + 2); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx0 - 7.1, cy0); ctx.lineTo(cx0, cy0 - 2); ctx.lineTo(cx0, cy0 + 2); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(cx0, cy0, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.font = 'bold 8px monospace';
    ctx.fillStyle = '#5a3a22';
    ctx.fillText('N', cx0 - 3, cy0 - 17);
    /* V158 PARCHMENT: edge vignette and worn chart frame.
     * Painted over terrain and sea, under roads, icons and
     * labels, so nothing readable is dimmed. Frame is a double
     * ink rule with corner ticks, the FFTA chart border. */
    var vg = ctx.createRadialGradient(PX + PW / 2, PY + PH / 2, PH * 0.42, PX + PW / 2, PY + PH / 2, PW * 0.62);
    vg.addColorStop(0, 'rgba(90,60,20,0)');
    vg.addColorStop(1, 'rgba(90,60,20,0.08)'); /* V217 vignette down, flat chart */
    ctx.fillStyle = vg;
    ctx.fillRect(PX, PY, PW, PH);
    /* V159 PARCHMENT: faint fold lines, one vertical and one
     * horizontal, each a soft brown crease with a pale edge,
     * the folded FFTA chart paper read. Painted over terrain
     * and sea, under roads, icons and labels. */
    /* V169 PARCHMENT (audit part01 #11): fold creases offset
     * off the Cragfall and Barleyford node rows and softened,
     * so the folded chart read stays without crossing rings. */
    ctx.fillStyle = 'rgba(120,90,40,0.06)';
    ctx.fillRect(PX + 114, PY + 4, 1, PH - 8);
    ctx.fillRect(PX + 4, PY + 118, PW - 8, 1);
    ctx.fillStyle = 'rgba(255,248,225,0.08)';
    ctx.fillRect(PX + 115, PY + 4, 1, PH - 8);
    ctx.fillRect(PX + 4, PY + 119, PW - 8, 1);
    ctx.strokeStyle = 'rgba(74,50,24,0.85)';
    ctx.lineWidth = 2;
    ctx.strokeRect(PX + 1, PY + 1, PW - 2, PH - 2);
    ctx.strokeStyle = 'rgba(217,164,65,0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(PX + 3.5, PY + 3.5, PW - 7, PH - 7);
    ctx.strokeStyle = 'rgba(74,50,24,0.9)';
    [[PX + 1, PY + 1, 1, 1], [PX + PW - 1, PY + 1, -1, 1], [PX + 1, PY + PH - 1, 1, -1], [PX + PW - 1, PY + PH - 1, -1, -1]].forEach(function (cn) {
      ctx.beginPath();
      ctx.moveTo(cn[0] + cn[2] * 9, cn[1]);
      ctx.lineTo(cn[0], cn[1]);
      ctx.lineTo(cn[0], cn[1] + cn[3] * 9);
      ctx.stroke();
    });
    /* V172 CHART: graticule numerals on the sea margins and
     * offshore islets with skerries, the FFTA chart dressing
     * the smooth single landmass was missing. Numerals sit in
     * the thin sea band clear of compass, chips and footer;
     * islets paint over sea only, under roads and labels. */
    ctx.font = 'bold 7px monospace';
    [[4, 82, '4'], [4, 132, '5'], [248, 82, '4'], [248, 132, '5']].forEach(function (gn) {
      ctx.fillStyle = 'rgba(28,58,96,0.65)';
      ctx.fillText(gn[2], PX + gn[0] + 0.7, PY + gn[1] + 0.7);
      ctx.fillStyle = 'rgba(232,244,252,0.85)';
      ctx.fillText(gn[2], PX + gn[0], PY + gn[1]);
    });
    [[11, 169, 5.5, 1], [244, 167, 5, 0]].forEach(function (isl) {
      ctx.strokeStyle = 'rgba(248,252,255,0.75)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(PX + isl[0], PY + isl[1] + 1, isl[2] + 2.4, isl[2] * 0.52, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#e2c98e';
      ctx.beginPath(); ctx.ellipse(PX + isl[0], PY + isl[1], isl[2], isl[2] * 0.55, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#6a4a26';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(PX + isl[0], PY + isl[1], isl[2], isl[2] * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
      if (isl[3]) {
        ctx.fillStyle = '#6a4a2a'; ctx.fillRect(PX + isl[0] - 0.7, PY + isl[1] - 2.4, 1.4, 2.4);
        ctx.fillStyle = '#3a6a2a';
        ctx.beginPath();
        ctx.moveTo(PX + isl[0] - 3.2, PY + isl[1] - 2); ctx.lineTo(PX + isl[0], PY + isl[1] - 8);
        ctx.lineTo(PX + isl[0] + 3.2, PY + isl[1] - 2); ctx.closePath(); ctx.fill();
      } else {
        ctx.fillStyle = '#8a7c66';
        ctx.beginPath();
        ctx.moveTo(PX + isl[0] - 3, PY + isl[1] + 1); ctx.lineTo(PX + isl[0] - 1, PY + isl[1] - 3.6);
        ctx.lineTo(PX + isl[0] + 2.4, PY + isl[1] - 2.4); ctx.lineTo(PX + isl[0] + 3.4, PY + isl[1] + 1);
        ctx.closePath(); ctx.fill();
      }
    });
    ctx.fillStyle = 'rgba(52,62,72,0.8)';
    [[5, 74], [4, 92], [5, 110], [4, 124]].forEach(function (sk) {
      ctx.beginPath(); ctx.ellipse(PX + sk[0], PY + sk[1], 1.8, 1, 0, 0, Math.PI * 2); ctx.fill();
    });
    /* V166 BRIDGES: the Hollowmoot-Reedbridge and Reedbridge-
     * Dunewell routes cross the river as bare red line over
     * blue. Small plank bridges now sit on those two crossings,
     * brown deck, plank ticks and rail posts, painted over the
     * road and river and under the icons and labels. Route
     * geometry, nodes and hit areas are unchanged. */
    [[215, 69, 1.43]].forEach(function (brg) { /* V200 deck on the real Dreamrest-Reedbridge river crossing, orphan decks at 218,88 and 218,127 removed */
      ctx.save();
      ctx.translate(PX + brg[0], PY + brg[1]);
      ctx.rotate(brg[2]);
      /* V226 BRIDGE DECK: dark ink casing, deeper deck and
       * long rails so the crossing reads built over the river
       * and red route, FFTA chart bridge, not a tan smudge.
       * Centre, rotation and route geometry unchanged. */
      ctx.fillStyle = 'rgba(58,42,26,0.92)';
      ctx.fillRect(-6.7, -3.7, 13.4, 7.4);
      ctx.fillStyle = '#7a4e26';
      ctx.fillRect(-6, -3, 12, 6);
      ctx.fillStyle = 'rgba(255,238,200,0.22)';
      ctx.fillRect(-5, -2, 10, 1);
      ctx.fillStyle = '#4a2e18';
      ctx.fillRect(-6, -3, 12, 1);
      ctx.fillRect(-6, 2, 12, 1);
      ctx.strokeStyle = '#3a2a1a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (var bp = -4; bp <= 4; bp += 2) {
        ctx.moveTo(bp, -3); ctx.lineTo(bp, 3);
      }
      ctx.stroke();
      ctx.fillStyle = '#5a3a22';
      ctx.fillRect(-6, -4, 1.6, 1.6); ctx.fillRect(4.4, -4, 1.6, 1.6);
      ctx.fillRect(-6, 2.6, 1.6, 1.6); ctx.fillRect(4.4, 2.6, 1.6, 1.6);
      ctx.restore();
    });
    /* V173 PHASE TINT: dusk warms the chart, night blues it,
     * dawn pales it. Terrain and roads only, painted under
     * chips, nodes and labels so text stays readable. */
    var phase = realmPhase();
    if (phase === 'DUSK') { ctx.fillStyle = 'rgba(232,120,40,0.16)'; ctx.fillRect(PX, PY, PW, PH); }
    if (phase === 'NIGHT') {
      ctx.fillStyle = 'rgba(16,24,66,0.42)'; /* V178 real night */ ctx.fillRect(PX, PY, PW, PH);
      /* V176 NIGHT: warm lantern glow at the towns so night
       * is lived-in, not a flat blue filter. Under chips,
       * nodes and labels, paint only. */
      ['gatehollow', 'dreamrest', 'saltquay', 'cragfall', 'reedbridge', 'barleyford', 'dunewell', 'hollowmoot'].forEach(function (tid) {
        var tn = REALM_NODES[tid];
        var tg = ctx.createRadialGradient(PX + tn.x, PY + tn.y, 1, PX + tn.x, PY + tn.y, 15);
        tg.addColorStop(0, 'rgba(255,190,90,0.42)');
        tg.addColorStop(1, 'rgba(255,190,90,0)');
        ctx.fillStyle = tg;
        ctx.beginPath(); ctx.arc(PX + tn.x, PY + tn.y, 15, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,214,130,0.95)';
        ctx.fillRect(PX + tn.x - 4, PY + tn.y - 1, 1.6, 1.6);
        ctx.fillRect(PX + tn.x + 3, PY + tn.y + 2, 1.6, 1.6);
      });
      ctx.fillStyle = 'rgba(255,252,220,0.85)';
      for (var sti = 0; sti < 44; sti++) {
        var stx = PX + 8 + realmHash(sti, 7) * (PW - 16);
        var sty = PY + 22 + realmHash(3, sti) * 60;
        ctx.fillRect(stx, sty, 1, 1);
      }
    }
    if (phase === 'DAWN') { ctx.fillStyle = 'rgba(255,190,150,0.13)'; ctx.fillRect(PX, PY, PW, PH); }
    /* Title chips: REALM MAP left, FFTA date and wallet right.
     * Dark chips with gold text, like the reference corner boxes. */
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    /* V158 CHIPS: drop shadow and inner bevel on both chips. */
    ctx.fillStyle = 'rgba(40,26,8,0.35)';
    ctx.fillRect(PX + 6, PY + 6, 60, 14); /* V174: title chip fixed slot x4..64 */
    /* V169 CHIPS (audit part01 #12): dark parchment plate fill
     * in the engage box family instead of a black slab. Chip
     * geometry, rivets and text are unchanged. */
    ctx.fillStyle = 'rgba(58,40,20,0.9)';
    ctx.fillRect(PX + 4, PY + 4, 60, 14);
    ctx.strokeStyle = 'rgba(217,164,65,0.9)';
    ctx.lineWidth = 1;
    ctx.strokeRect(PX + 4.5, PY + 4.5, 59, 13);
    ctx.strokeStyle = 'rgba(255,233,168,0.35)';
    ctx.strokeRect(PX + 6.5, PY + 6.5, 55, 9);
    /* V164 CHIPS: brass rivets in the title chip corners, the
     * nailed-on chart plate read. Paint only, text unmoved. */
    ctx.fillStyle = '#d9a441';
    [[PX + 6, PY + 6], [PX + 62, PY + 6], [PX + 6, PY + 16], [PX + 62, PY + 16]].forEach(function (rv) {
      ctx.beginPath(); ctx.arc(rv[0], rv[1], 1.1, 0, Math.PI * 2); ctx.fill();
    });
    /* V174 HUD SLOTS: title x4..64, DAY plate x66..126, date
     * and funds x128..252. Fixed slots, so a 1, 2 or 3 digit
     * DAY can never cover the title or date chips, and the
     * exact Cr figure is never abbreviated. */
    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = '#e8c838';
    ctx.fillText('REALM MAP', PX + 7, PY + 6);
    var rd = realmDate();
    var dateText = rd.month + ' ' + rd.day + '  Cr ' + formatCr(walletCr());
    /* V174: date text shrinks to fit the x128..252 slot
     * (112px of text) instead of the chip growing left over
     * the DAY plate as the wallet grows. */
    var dateFontPx = 8;
    ctx.font = dateFontPx + 'px monospace';
    var dateW = ctx.measureText(dateText).width;
    while (dateW > 102 && dateFontPx > 6.5) /* V221 chip right edge 248, cap fits slot x128-248 */ {
      dateFontPx -= 0.5;
      ctx.font = dateFontPx + 'px monospace';
      dateW = ctx.measureText(dateText).width;
    }
    ctx.fillStyle = 'rgba(40,26,8,0.35)';
    ctx.fillRect(PX + PW - 6 - dateW - 18, PY + 6, dateW + 16, 14); /* V200 shadow trimmed clear of gold frame */
    ctx.fillStyle = 'rgba(58,40,20,0.9)';
    ctx.fillRect(PX + PW - 8 - dateW - 18, PY + 4, dateW + 18, 14);
    ctx.strokeStyle = 'rgba(217,164,65,0.9)';
    ctx.lineWidth = 1;
    ctx.strokeRect(PX + PW - 7.5 - dateW - 18, PY + 4.5, dateW + 17, 13);
    ctx.strokeStyle = 'rgba(255,233,168,0.35)';
    ctx.strokeRect(PX + PW - 5.5 - dateW - 18, PY + 6.5, dateW + 13, 9);
    /* V172 CHIPS: FFTA plate colours on the date chip, blue
     * date plate and green clan funds plate with pale bevels,
     * same chip geometry and text. The split follows the Cr
     * portion width so the funds sit on the green plate. */
    var fundsText = 'Cr ' + formatCr(walletCr());
    var fundsW = ctx.measureText(fundsText).width;
    var chipX = Math.max(PX + 128, PX + PW - 8 - dateW - 18); /* V174 slot clamp */
    var splitX = PX + PW - 17 - fundsW - 5; /* V198 follows text inset */
    var dateGrad = ctx.createLinearGradient(chipX, PY + 4, chipX, PY + 18);
    dateGrad.addColorStop(0, 'rgba(66,46,26,0.96)'); /* V178 unified HUD */
    dateGrad.addColorStop(1, 'rgba(44,30,16,0.96)');
    ctx.fillStyle = dateGrad;
    ctx.fillRect(chipX, PY + 4, splitX - chipX, 14);
    var fundsGrad = ctx.createLinearGradient(splitX, PY + 4, splitX, PY + 18);
    fundsGrad.addColorStop(0, 'rgba(66,46,26,0.96)');
    fundsGrad.addColorStop(1, 'rgba(44,30,16,0.96)');
    ctx.fillStyle = fundsGrad;
    ctx.fillRect(splitX, PY + 4, PX + PW - 8 - splitX, 14);
    ctx.fillStyle = 'rgba(220,242,255,0.5)';
    ctx.fillRect(chipX + 1, PY + 5, splitX - chipX - 2, 1);
    ctx.fillStyle = 'rgba(210,246,220,0.5)';
    ctx.fillRect(splitX + 1, PY + 5, PX + PW - 9 - splitX, 1);
    ctx.fillStyle = 'rgba(217,164,65,0.9)';
    ctx.fillRect(splitX, PY + 4, 1, 14);
    ctx.fillStyle = '#5a8ac8'; ctx.fillRect(chipX + 1, PY + 16.4, splitX - chipX - 2, 1.2); /* V178 rules */
    ctx.fillStyle = '#4aa864'; ctx.fillRect(splitX + 1, PY + 16.4, PX + PW - 9 - splitX, 1.2);
    ctx.strokeStyle = 'rgba(217,164,65,0.9)';
    ctx.lineWidth = 1;
    ctx.strokeRect(PX + PW - 7.5 - dateW - 18, PY + 4.5, dateW + 17, 13);
    /* V165 CHIPS: brass rivets in the date chip corners to
     * match the v164 title chip, both chart plates nailed on
     * the same way. Paint only, text unmoved. */
    ctx.fillStyle = '#d9a441';
    [[PX + PW - 19 - dateW, PY + 7], [PX + PW - 11, PY + 7],
     [PX + PW - 19 - dateW, PY + 15], [PX + PW - 11, PY + 15]].forEach(function (rv2) {
      ctx.beginPath(); ctx.arc(rv2[0], rv2[1], 1.1, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'right';
    ctx.fillText(dateText, PX + PW - 20, /* V198 right padding, digit clears rivet */ PY + 4 + Math.round((14 - dateFontPx) / 2)); /* V188: inset 10 to 13, last Cr digit clears rivet and chip edge at 1,000,000. */
    ctx.textAlign = 'left';
    /* V174 DAY PLATE: fixed slot x66..126 between the title
     * and date chips. The v173 plate hung off the date chip
     * and grew left over REALM MAP from DAY 10. Icon and text
     * centre as one group, so 1, 2 and 3 digit days all sit
     * clear of both neighbours. Phase stays sun/moon plus
     * chart tint: the phase word does not fit this row next
     * to the exact Cr figure, so it is not painted. */
    var dayPlateText = 'DAY ' + (state.realmDay || 1);
    ctx.font = 'bold 9px monospace';
    var dayTextW = ctx.measureText(dayPlateText).width;
    var dayPlateW = 60;
    var dayPlateX = PX + 66;
    var dayGroupX = dayPlateX + Math.round((dayPlateW - 14 - dayTextW) / 2);
    ctx.fillStyle = 'rgba(40,26,8,0.35)';
    ctx.fillRect(dayPlateX + 2, PY + 6, dayPlateW, 14);
    var dayGrad = ctx.createLinearGradient(dayPlateX, PY + 4, dayPlateX, PY + 18);
    if (phase === 'NIGHT') { dayGrad.addColorStop(0, 'rgba(30,42,96,0.96)'); dayGrad.addColorStop(1, 'rgba(16,24,62,0.96)'); }
    else if (phase === 'DUSK') { dayGrad.addColorStop(0, 'rgba(150,72,28,0.96)'); dayGrad.addColorStop(1, 'rgba(104,44,18,0.96)'); }
    else { dayGrad.addColorStop(0, 'rgba(176,128,32,0.96)'); dayGrad.addColorStop(1, 'rgba(128,88,20,0.96)'); }
    ctx.fillStyle = dayGrad;
    ctx.fillRect(dayPlateX, PY + 4, dayPlateW, 14);
    ctx.strokeStyle = 'rgba(255,233,168,0.95)';
    ctx.lineWidth = 1;
    ctx.strokeRect(dayPlateX + 0.5, PY + 4.5, dayPlateW - 1, 13);
    var sunX = dayGroupX + 7, sunY = PY + 11;
    if (phase === 'NIGHT') {
      ctx.fillStyle = '#f4ecd0';
      ctx.beginPath(); ctx.arc(sunX, sunY, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(22,32,78,1)';
      ctx.beginPath(); ctx.arc(sunX + 2, sunY - 1, 3.4, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.strokeStyle = '#ffe9a8';
      ctx.lineWidth = 1.2;
      for (var ray = 0; ray < 8; ray++) {
        var ra = ray * Math.PI / 4;
        ctx.beginPath();
        ctx.moveTo(sunX + Math.cos(ra) * 4.6, sunY + Math.sin(ra) * 4.6);
        ctx.lineTo(sunX + Math.cos(ra) * 6.2, sunY + Math.sin(ra) * 6.2);
        ctx.stroke();
      }
      ctx.fillStyle = phase === 'DUSK' ? '#ff9a3c' : '#ffd83c';
      ctx.beginPath(); ctx.arc(sunX, sunY, 3.8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(122,72,16,0.9)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(sunX, sunY, 3.8, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = '#fff6d8';
    ctx.fillText(dayPlateText, dayGroupX + 14, PY + 6);
    ctx.font = '8px monospace';
    /* Nodes: FFT dot ring color, pictogram + gold label when
     * visited, blank grey ring and NO text when not. The
     * question-mark text is gone: FFTA uses a blank ring for
     * unknown places. */
    /* V132 FIXES (item 10): the nodes were mostly unlabeled
     * (freeroam-b f184/f185): only visited nodes got a name, so
     * five of eight nodes were bare rings. Every node now gets
     * its name, gold for visited, muted parchment brown for
     * unvisited, so the map reads at a glance while still
     * distinguishing known places from unknown ones. The ring
     * and the pictogram stay as before: grey ring and no icon
     * for unvisited. */
    var visited = state.visitedMaps || {};
    Object.keys(REALM_NODES).forEach(function (id) {
      var n = REALM_NODES[id];
      var seen = !!visited[id] || id === state.realmNode; /* V203 standing node always full pictogram */
      var p = nodeXY(id);
      var ring = n.story ? '#d83a2a' : (n.type === 'town' ? '#3a6fd8' : '#3a9a4a');
      /* V156 NODES: a pale parchment disc with a soft shadow
       * inside every ring, so the pictogram reads on any terrain
       * colour and the node reads as an FFTA ring marker, not a
       * bare circle over paint. Ring radius and position are
       * unchanged; unvisited nodes keep no pictogram, only a
       * dashed inner ring on the disc. */
      ctx.fillStyle = 'rgba(60,40,15,0.30)';
      ctx.beginPath(); ctx.arc(p.x + 1, p.y + 2, 8, 0, Math.PI * 2); ctx.fill();
      /* V172 NODES: blue-grey oval plinth under every ring, the
       * FFTA icon plinth read, with a darker south edge. Ring
       * radius, position and hit area are unchanged. */
      ctx.fillStyle = 'rgba(90,110,132,0.24)'; /* V222 plinth faint, icon pinned flat on parchment */
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 7.6, 10, 3.0, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(140,164,190,0.30)'; /* V222 */
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 6.8, 10, 3.0, 0, Math.PI, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(52,72,96,0.40)'; /* V222 */
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 7.6, 10, 3.0, 0, Math.PI * 0.08, Math.PI * 0.92); ctx.stroke(); /* V217 */
      /* V167 NODES (audit part01 #3): disc tinted per type so
       * pale plain/desert pictograms stop washing out on cream:
       * sand desert, pale green plain, blue-grey mountain, cream
       * town (forest/river get matching pale tints). Unvisited
       * keeps the grey-parchment disc. Ring/hit area unchanged. */
      ctx.fillStyle = /* V203 per-type tint even unvisited, ghost pictogram needs its ground */
        n.type === 'desert' ? '#e8c078' :
        n.type === 'plain' ? '#cfe0a0' :
        n.type === 'mountain' ? '#aebccb' :
        n.type === 'forest' ? '#bcd89a' :
        n.type === 'river' ? '#aecfe8' : '#eed9a8'; /* V193 deeper disc tints, east pictograms stop washing out */
      ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, Math.PI * 2); ctx.fill();
      if (!seen) { /* V204 GHOST GROUND: pale wash greys the disc only, so the
        * silhouette stays legible while visited saturated disc vs ghost
        * washed disc reads instantly, Pokemon greyed-but-known. */
        ctx.fillStyle = 'rgba(240,236,222,0.64)'; /* V220 ghost disc wash stronger: east wild discs read visited (play hour Dec 17) */
        ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, Math.PI * 2); ctx.fill();
      }
      /* V158 NODES: top light arc on the disc and a darker
       * under-ring on visited nodes, ring depth without moving
       * the ring, hit area or pictogram. */
      ctx.strokeStyle = 'rgba(255,252,238,0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, 6.8, Math.PI * 1.15, Math.PI * 1.75); ctx.stroke();
      /* V165 NODES: ink edge just outside the coloured ring
       * and a pale bead highlight at the ring top-left, so
       * every node reads as an inked FFTA ring marker pinned
       * on the chart instead of a flat coloured circle. Ring
       * radius, pictogram and hit area are unchanged. */
      ctx.strokeStyle = 'rgba(74,50,24,0.70)'; /* V204 ghost ink edge matches visited, identity carries the node */
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(p.x, p.y, 9.3, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,252,238,0.55)'; /* V222 bead faint, flat chart ring */
      ctx.beginPath(); ctx.arc(p.x - 5.7, p.y - 5.7, 0.9, 0, Math.PI * 2); ctx.fill();
      if (seen) {
        ctx.strokeStyle = 'rgba(74,50,24,0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(p.x, p.y, 9, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
      }
      if (seen) {
        ctx.strokeStyle = ring;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(90,58,34,0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.stroke();
        /* V172 ICONS: pictograms scale up and break the ring
         * like FFTA location icons, roofs, crowns and peaks
         * rising above the ring on the plinth. Checked against
         * every plaque and chip: east overflow at Hollowmoot
         * stays inside the frame, tops clear both chips, no
         * plaque is covered. Ring and hit area unchanged. */
        ctx.save();
        ctx.translate(p.x, p.y + 1);
        ctx.scale(1.02, 1.02); /* V222 smaller pictogram inside ring, FFTA pinned icon */
        drawRealmIcon(ctx, n.type, 0, -1, id);
        ctx.restore();
        drawRealmLabel(ctx, n.name, p.x, p.y, n.label, n.dy, '#2a1c0e', n.gap);
      } else {
        /* V203 UNVISITED GHOST: muted type silhouette under the
         * dashed ring, Pokemon greyed-but-known read. A plain gold
         * disc is FFTA for no place here; every named node now
         * shows what it is before the first visit. */
        ctx.save();
        ctx.translate(p.x, p.y + 1);
        ctx.scale(1.02, 1.02); /* V222 smaller pictogram inside ring, FFTA pinned icon */
        ctx.globalAlpha = 0.54; /* V224 ghost pictogram legible fresh, still washed vs visited (V219: 0.82 read visited) */
        drawRealmIcon(ctx, n.type, 0, -1, id);
        ctx.restore();
        /* V221 HOLLOWMOOT GHOST: the disc wash paints under the
         * pictogram, so the forest canopy stayed as saturated
         * unvisited as visited (play Dec 17). A post-icon wash
         * over forest ghosts only pales the canopy itself;
         * visited and Reedbridge are untouched. */
        if (true) {
          /* V226 GHOST BARLEYFORD: post-icon wash calms the
           * amber sheaf/sails at ghost alpha (fresh amber px
           * matched visited in v225); visited untouched.
           * V229 GHOST CONSISTENCY: the post-icon wash now
           * covers every ghost type at one strength (forest
           * keeps its stronger 0.42, all others the proven
           * Barleyford 0.30), so east ghost discs (Reedbridge,
           * Dunewell) sit at the same washed saturation as the
           * west instead of reading nearer visited. */
          ctx.fillStyle = n.type === 'forest' ? 'rgba(240,236,222,0.36)' : 'rgba(240,236,222,0.30)'; /* V231 forest ghost wash nearer the common 0.30, canopy still calm vs visited */
          ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 0.42; /* V224 ghost ring type colour readable fresh, label ink kept */
        ctx.strokeStyle = ring;
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(74,58,36,0.30)'; /* V215 dashed ring softer, ghost pictogram reads first */
        ctx.lineWidth = 1;
        ctx.setLineDash([1.5, 2.5]);
        ctx.beginPath(); ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        /* V204: V166 mist swirl and centre dot deleted. At full ink
         * over the ghost pictogram they were the darkest marks on the
         * node and every unvisited place read as the same spiral
         * target (play hour Dec 16 03:45). The washed disc, half
         * ring and dashed ring carry the unknown read now. */
        drawRealmLabel(ctx, n.name, p.x, p.y, n.label, n.dy, '#38280f', n.gap); /* V193 unvisited label ink dark */
      }
    });
    /* Roaming rival clans sit on their nodes, over the icons. */
    (state.realmRoamers || []).forEach(function (r) {
      if (!REALM_NODES[r.node]) return;
      var rp = nodeXY(r.node);
      /* V159 ROAMER, V161 contact: two-layer ground shadow
       * under the rival sprite, a soft outer pool and a dark
       * core right at the feet, so it reads standing on the
       * node disc, not pasted over the pictogram. Shadow
       * only; sprite position untouched. */
      /* V207 ROAMER SHOULDER: rival marker shrinks to 0.60 and
       * stands higher on the node NW shoulder (-8,-9), FFTA
       * opposing-clan-symbol style, so the ghost pictogram
       * and ring stay readable under it. Shadow follows the
       * scaled feet. Type badge and logic unchanged. */
      ctx.fillStyle = 'rgba(40,26,8,0.22)';
      ctx.beginPath(); ctx.ellipse(rp.x - 8, rp.y - 1.8, 5.4, 1.7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(32,20,6,0.52)';
      ctx.beginPath(); ctx.ellipse(rp.x - 8, rp.y - 2.1, 3.3, 1.0, 0, 0, Math.PI * 2); ctx.fill();
      drawRealmRoamer(ctx, rp.x - 8, rp.y - 9);
      drawRealmTypeBadge(ctx, rp.x + (r.node === 'dreamrest' ? -10.5 : 10.5), rp.y + 10, REALM_NODES[r.node].type); /* V194 Dreamrest badge SW foot, clear of Hollowmoot oak */
    });
    /* The walker: pulsing gold ring plus the player sprite,
     * eased along the road while travelling between nodes. */
    var cur = REALM_NODES[state.realmNode] || REALM_NODES.gatehollow;
    var wx = PX + cur.x, wy = PY + cur.y;
    if (state.realmAnim) {
      var anim = state.realmAnim;
      var from = REALM_NODES[anim.from], to = REALM_NODES[anim.to];
      if (from && to) {
        var ap = Math.min(1, (Date.now() - anim.t0) / anim.dur);
        var ae = ap < 0.5 ? 2 * ap * ap : 1 - Math.pow(-2 * ap + 2, 2) / 2;
        /* V168 WALKER (audit part01 #2): roads paint as bowed
         * quadratics but the walker lerped straight, standing
         * beside the red line mid-edge. It now samples the same
         * quadratic, same ROAD_BOW sign table and control point
         * math as the road loop above, measured from the edge
         * first endpoint so both travel directions ride the
         * painted curve. Timing, nodes and navigation unchanged;
         * straight lerp remains the fallback off-graph. */
        wx = PX + from.x + (to.x - from.x) * ae;
        wy = PY + from.y + (to.y - from.y) * ae;
        for (var we = 0; we < REALM_EDGES.length; we++) {
          var ea = REALM_EDGES[we][0], eb = REALM_EDGES[we][1];
          if (!((ea === anim.from && eb === anim.to) ||
                (ea === anim.to && eb === anim.from))) continue;
          var wa = nodeXY(ea), wb = nodeXY(eb);
          var wdx = wb.x - wa.x, wdy = wb.y - wa.y;
          var wlen = Math.sqrt(wdx * wdx + wdy * wdy) || 1;
          var wbow = Math.max(3, Math.min(9, wlen * 0.10)) * (ROAD_BOW[we] || 1);
          var wcx = (wa.x + wb.x) / 2 - wdy / wlen * wbow;
          var wcy = (wa.y + wb.y) / 2 + wdx / wlen * wbow;
          var wt = ea === anim.from ? ae : 1 - ae;
          var wu = 1 - wt;
          wx = wu * wu * wa.x + 2 * wu * wt * wcx + wt * wt * wb.x;
          wy = wu * wu * wa.y + 2 * wu * wt * wcy + wt * wt * wb.y;
          break;
        }
      }
    }
    /* V166 CURSOR: gold corner ticks around the walker node,
     * the FFTA map cursor read. The pulse ring hides under the
     * sprite and disc, so the current place did not read at a
     * glance; four L ticks at radius 12 now mark it, painted
     * under the sprite and clear of every plaque. Walker
     * position, easing and logic are unchanged. */
    ctx.strokeStyle = 'rgba(232,200,56,0.95)';
    ctx.lineWidth = 1.6;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (ct) {
      ctx.beginPath();
      ctx.moveTo(wx + ct[0] * 12, wy + ct[1] * 8);
      ctx.lineTo(wx + ct[0] * 12, wy + ct[1] * 12);
      ctx.lineTo(wx + ct[0] * 8, wy + ct[1] * 12);
      ctx.stroke();
    });
    ctx.strokeStyle = 'rgba(90,58,34,0.55)';
    ctx.lineWidth = 0.8;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (ct2) {
      ctx.beginPath();
      ctx.moveTo(wx + ct2[0] * 13.2, wy + ct2[1] * 8);
      ctx.lineTo(wx + ct2[0] * 13.2, wy + ct2[1] * 13.2);
      ctx.lineTo(wx + ct2[0] * 8, wy + ct2[1] * 13.2);
      ctx.stroke();
    });
    /* V159 WALKER, V161 contact: two-layer ground shadow
     * under the player sprite, same standing-on-the-chart
     * read as the roamer. Shadow only; position untouched. */
    ctx.fillStyle = 'rgba(40,26,8,0.22)';
    ctx.beginPath(); ctx.ellipse(wx, wy + 11.5, 9, 2.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(32,20,6,0.52)';
    ctx.beginPath(); ctx.ellipse(wx, wy + 11, 5.5, 1.7, 0, 0, Math.PI * 2); ctx.fill();
    /* V169 WALKER (audit part01 #14): facing sign from the
     * travel direction, east when idle or heading east. */
    var wFlip = (state.realmAnim && REALM_NODES[state.realmAnim.to] &&
      REALM_NODES[state.realmAnim.from] &&
      REALM_NODES[state.realmAnim.to].x < REALM_NODES[state.realmAnim.from].x) ? -1 : 1;
    drawRealmWalker(ctx, wx, wy, wFlip);
    if (!state.realmAnim) drawRealmTypeBadge(ctx, wx + (state.realmNode === 'dreamrest' ? -10.5 : 10.5), wy + 10, cur.type); /* V194 same oak clear for walker */
    /* V173 ROUTE PREVIEW: remaining road sections glow gold
     * with a numbered bead per day, so a 4 spot trip reads
     * 1 2 3 4 on the chart itself. Paint only. */
    if (state.realmDest && REALM_NODES[state.realmDest.target]) {
      var routeIds = [];
      if (state.realmAnim) routeIds.push(state.realmAnim.to);
      (state.realmPath || []).forEach(function (rid) { routeIds.push(rid); });
      if (!routeIds.length) routeIds.push(state.realmDest.target);
      var prevPt = { x: wx, y: wy };
      var prevId = state.realmAnim ? null : state.realmNode;
      ctx.strokeStyle = 'rgba(255,214,64,0.95)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(prevPt.x, prevPt.y);
      routeIds.forEach(function (rid2) {
        var rp2 = nodeXY(rid2);
        /* V200 preview rides the same bowed quadratic as the
         * red road and walker, was straight dashes floating
         * off the road mid-edge. First segment mid-travel
         * stays straight from the walker. */
        var bowed = false;
        if (prevId) {
          for (var pe = 0; pe < REALM_EDGES.length; pe++) {
            var pa = REALM_EDGES[pe][0], pb = REALM_EDGES[pe][1];
            if (!((pa === prevId && pb === rid2) || (pa === rid2 && pb === prevId))) continue;
            var pA = nodeXY(pa), pB = nodeXY(pb);
            var pdx = pB.x - pA.x, pdy = pB.y - pA.y;
            var plen = Math.sqrt(pdx * pdx + pdy * pdy) || 1;
            var pbow = Math.max(3, Math.min(9, plen * 0.10)) * (ROAD_BOW[pe] || 1);
            var pcx2 = (pA.x + pB.x) / 2 - pdy / plen * pbow;
            var pcy2 = (pA.y + pB.y) / 2 + pdx / plen * pbow;
            if (pa === prevId) ctx.quadraticCurveTo(pcx2, pcy2, rp2.x, rp2.y);
            else {
              /* Reverse travel: sample the same curve backwards
               * so dashes stay on the painted road. */
              for (var ps = 1; ps <= 12; ps++) {
                var pt2 = 1 - ps / 12, pu2 = 1 - pt2;
                ctx.lineTo(pu2 * pu2 * pA.x + 2 * pu2 * pt2 * pcx2 + pt2 * pt2 * pB.x,
                           pu2 * pu2 * pA.y + 2 * pu2 * pt2 * pcy2 + pt2 * pt2 * pB.y);
              }
            }
            bowed = true;
            break;
          }
        }
        if (!bowed) ctx.lineTo(rp2.x, rp2.y);
        prevId = rid2;
      });
      ctx.stroke();
      ctx.setLineDash([]);
      routeIds.forEach(function (rid3, ridx) {
        var bp2 = nodeXY(rid3);
        ctx.fillStyle = '#2a1c0e';
        ctx.beginPath(); ctx.arc(bp2.x + 11, bp2.y - 11, 5.4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffd640'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(bp2.x + 11, bp2.y - 11, 5.4, 0, Math.PI * 2); ctx.stroke();
        ctx.font = 'bold 8px monospace';
        ctx.fillStyle = '#ffe9a8';
        ctx.textAlign = 'center';
        ctx.fillText(String(ridx + 1), bp2.x + 11, bp2.y - 15);
        ctx.textAlign = 'left';
      });
    }
    /* V174 BANNER: route days while travelling, else the
     * per-day clan notice. While travelling the notice reads
     * in the footer under this banner, so both stay visible.
     * The banner also paints during an engagement: the plate
     * at PY+20 clears the engage box top at PY+68. */
    var bannerText = '';
    if (state.realmDest && REALM_NODES[state.realmDest.target]) {
      bannerText = 'TO ' + REALM_NODES[state.realmDest.target].name.toUpperCase() + ': ' +
        state.realmDest.left + (state.realmDest.left === 1 ? ' DAY' : ' DAYS');
    } else if (state.realmNotice) {
      bannerText = state.realmNotice;
    }
    if (bannerText) { /* V174: engage no longer suppresses the banner */
      /* V174: shrink to fit before any slicing, so a long
       * notice never loses its tail. */
      var bannerFontPx = 8;
      ctx.font = 'bold ' + bannerFontPx + 'px monospace';
      while (ctx.measureText(bannerText).width > PW - 36 && bannerFontPx > 6.5) {
        bannerFontPx -= 0.5;
        ctx.font = 'bold ' + bannerFontPx + 'px monospace';
      }
      while (bannerText.length > 1 && ctx.measureText(bannerText).width > PW - 36) {
        bannerText = bannerText.slice(0, -1);
      }
      var bannerW = ctx.measureText(bannerText).width + 16;
      var bannerX = PX + Math.round((PW - bannerW) / 2);
      ctx.fillStyle = 'rgba(40,26,8,0.35)';
      ctx.fillRect(bannerX + 2, PY + 22, bannerW, 12);
      ctx.fillStyle = bannerText.indexOf('threatens') !== -1 || bannerText.indexOf('blocks') !== -1 ?
        'rgba(112,28,20,0.94)' : 'rgba(58,40,20,0.94)';
      ctx.fillRect(bannerX, PY + 20, bannerW, 12);
      ctx.strokeStyle = 'rgba(217,164,65,0.95)';
      ctx.lineWidth = 1;
      ctx.strokeRect(bannerX + 0.5, PY + 20.5, bannerW - 1, 11);
      ctx.fillStyle = '#ffe9a8';
      ctx.textAlign = 'center';
      ctx.fillText(bannerText, PX + PW / 2, PY + 20 + Math.round((12 - bannerFontPx) / 2));
      ctx.textAlign = 'left';
    }
    /* Footer strip: legend and keys in gold on dark, readable.
     * The legend draws the actual dot colors with short words,
     * so the two strings fit on one line with room to spare.
     * When a place info line is set, the strip shows it instead. */
    /* V169 FOOTER (audit part01 #12): dark parchment strip to
     * match the chips, geometry and legend text unchanged. */
    ctx.fillStyle = 'rgba(48,34,18,0.88)';
    ctx.fillRect(PX, PY + PH - 14, PW, 14);
    ctx.fillStyle = 'rgba(217,164,65,0.9)';
    ctx.fillRect(PX, PY + PH - 14, PW, 1);
    /* V158 FOOTER: second faint gold rule under the first. */
    ctx.fillStyle = 'rgba(217,164,65,0.4)';
    ctx.fillRect(PX, PY + PH - 12, PW, 1);
    /* V174 FOOTER: while travelling, the per-day clan notice
     * reads here under the route banner (the route banner
     * already states destination and days, so it outranks the
     * place info line). Otherwise the info line. Either text
     * shrinks to fit the strip before any ellipsis, so the
     * days-away tail is never truncated. */
    var footerText = '';
    var footerAlert = false;
    if (state.realmDest && state.realmNotice) {
      footerText = state.realmNotice;
      footerAlert = footerText.indexOf('threatens') !== -1 ||
        footerText.indexOf('blocks') !== -1;
    } else if (state.realmInfo) {
      footerText = state.realmInfo;
    }
    ctx.font = '8px monospace';
    if (footerText) {
      var footerFontPx = 8;
      while (ctx.measureText(footerText).width > PW - 16 && footerFontPx > 6.5) {
        footerFontPx -= 0.5;
        ctx.font = footerFontPx + 'px monospace';
      }
      var info = footerText;
      while (info.length > 1 && ctx.measureText(info).width > PW - 16) { info = info.slice(0, -1); }
      if (info !== footerText) { info = info.slice(0, -3) + '...'; }
      ctx.fillStyle = footerAlert ? '#ffb0a0' : '#ffe9a8';
      ctx.textAlign = 'center';
      ctx.fillText(info, PX + PW / 2, PY + PH - 14 + Math.round((14 - footerFontPx) / 2));
      ctx.textAlign = 'left';
      ctx.font = '8px monospace';
    } else {
      var lx = PX + 11, lcy = PY + PH - 7; /* V188 legend inset, first ring clears strip edge */
      var legend = [['#3a6fd8', 'town', 'town'], ['#3a9a4a', 'wild', 'forest'], ['#d83a2a', 'story', 'mountain']]; /* V195 legend pictograms */
      /* V165 FOOTER: legend dots become mini node rings,
       * parchment disc, coloured ring and ink edge, matching
       * the map nodes they explain, plus brass rivets at the
       * strip corners like the title and date chips. */
      ctx.fillStyle = '#d9a441';
      ctx.beginPath(); ctx.arc(PX + 3.5, lcy, 1.1, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(PX + PW - 3.5, lcy, 1.1, 0, Math.PI * 2); ctx.fill();
      for (var li = 0; li < legend.length; li++) {
        ctx.save(); /* V195 legend glyph: badge painter scaled into the mini ring */
        ctx.translate(lx + 2, lcy);
        ctx.scale(0.72, 0.72); /* V196: glyphs +16%, still inside ring outer r4.1 */
        drawRealmTypeBadge(ctx, 0, 0, legend[li][2]);
        ctx.restore();
        ctx.strokeStyle = legend[li][0];
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(lx + 2, lcy, 3.3, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(74,50,24,0.7)';
        ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.arc(lx + 2, lcy, 3.6, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#e8c838';
        ctx.fillText(legend[li][1], lx + 7, PY + PH - 11);
        lx += 7 + ctx.measureText(legend[li][1]).width + 10; /* V188 legend spacing */
      }
      ctx.fillStyle = '#ffe9a8';
      ctx.textAlign = 'right';
      ctx.fillText(state.realmEntry === 'new' ? 'A: enter Gatehollow' :
        state.realmEntry === 'continue' ? 'A: enter  B: return' :
        'R/tap: info  B/X: menu', PX + PW - 11, PY + PH - 11); /* V188 keys inset, V233 entry hints */
      ctx.textAlign = 'left';
    }
    /* Engagement box, modal over the map. */
    if (state.realmEngage) {
      var eng = state.realmEngage;
      var eb = REALM_ENGAGE_BOX;
      var ex = PX + eb.x, ey = PY + eb.y;
      /* V164 ENGAGE BOX: the rival prompt reads as an FFTA
       * parchment menu instead of a flat blue slab. Same box
       * geometry, same rows, same tap bands; only the paint
       * changed (drop shadow, parchment fill, double ink and
       * gold frame, corner ticks, selected-row band). */
      ctx.fillStyle = 'rgba(40,26,8,0.38)';
      ctx.fillRect(ex + 3, ey + 3, eb.w, eb.h);
      var eg = ctx.createLinearGradient(ex, ey, ex, ey + eb.h);
      eg.addColorStop(0, '#f2e2b8');
      eg.addColorStop(1, '#dec48e');
      ctx.fillStyle = eg;
      ctx.fillRect(ex, ey, eb.w, eb.h);
      ctx.strokeStyle = '#5a3a22';
      ctx.lineWidth = 2;
      ctx.strokeRect(ex + 1, ey + 1, eb.w - 2, eb.h - 2);
      ctx.strokeStyle = 'rgba(217,164,65,0.9)';
      ctx.lineWidth = 1;
      ctx.strokeRect(ex + 4.5, ey + 4.5, eb.w - 9, eb.h - 9);
      ctx.strokeStyle = '#5a3a22';
      [[ex + 1, ey + 1, 1, 1], [ex + eb.w - 1, ey + 1, -1, 1],
       [ex + 1, ey + eb.h - 1, 1, -1], [ex + eb.w - 1, ey + eb.h - 1, -1, -1]].forEach(function (cn2) {
        ctx.beginPath();
        ctx.moveTo(cn2[0] + cn2[2] * 8, cn2[1]);
        ctx.lineTo(cn2[0], cn2[1]);
        ctx.lineTo(cn2[0], cn2[1] + cn2[3] * 8);
        ctx.stroke();
      });
      /* V169 ENGAGE (audit part01 #13): selected band darkened
       * so the chosen row reads at a glance. Geometry same. */
      ctx.fillStyle = 'rgba(168,58,42,0.32)';
      ctx.fillRect(ex + 6, ey + 20 + eng.sel * 14, eb.w - 12, 13);
      ctx.font = 'bold 8px monospace';
      ctx.fillStyle = '#7a2418';
      ctx.fillText(((eng.roamer && eng.roamer.name) || 'A rival clan') + ' Captain blocks road!', ex + 8, ey + 6); /* V233 human clan Captain, never a monster */
      ctx.font = '9px monospace';
      var opts = ['Fight', 'Leave'];
      for (var oi = 0; oi < opts.length; oi++) {
        var oy = ey + 22 + oi * 14;
        if (eng.sel === oi) {
          /* V169 ENGAGE (audit part01 #13): filled cursor
           * triangle plus the angle bracket, bigger than the
           * old lone glyph. Row and tap bands unchanged. */
          ctx.fillStyle = '#a83a2a';
          ctx.beginPath();
          ctx.moveTo(ex + 8, oy + 1);
          ctx.lineTo(ex + 14, oy + 4.5);
          ctx.lineTo(ex + 8, oy + 8);
          ctx.closePath(); ctx.fill();
          ctx.font = 'bold 9px monospace';
          ctx.fillText('>', ex + 13, oy);
          ctx.font = '9px monospace';
          ctx.fillStyle = '#2a1c0e';
        } else {
          ctx.fillStyle = '#6e5c3e';
        }
        ctx.fillText(opts[oi], ex + 20, oy);
      }
      /* V169 ENGAGE (audit part01 #13): contested place named
       * in the free strip under the rows, rival banner glyph
       * beside it, and a red ring segment on the box edge
       * toward the roamer node so the blocker stays visible
       * when the box covers it. Box geometry and tap bands
       * are untouched; header and rows are unchanged. */
      var engNode = eng.roamer && REALM_NODES[eng.roamer.node];
      if (engNode) {
        ctx.font = '7px monospace';
        ctx.fillStyle = '#5a4630';
        ctx.fillText('Blocked at ' + engNode.name, ex + 8, ey + eb.h - 12);
        ctx.strokeStyle = '#5a4a3a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(ex + eb.w - 14, ey + eb.h - 4);
        ctx.lineTo(ex + eb.w - 14, ey + eb.h - 12);
        ctx.stroke();
        ctx.fillStyle = '#a01a10';
        ctx.beginPath();
        ctx.moveTo(ex + eb.w - 14, ey + eb.h - 12);
        ctx.lineTo(ex + eb.w - 21, ey + eb.h - 10);
        ctx.lineTo(ex + eb.w - 14, ey + eb.h - 8);
        ctx.closePath(); ctx.fill();
        var ecx = Math.max(ex + 2, Math.min(ex + eb.w - 2, PX + engNode.x));
        var ecy = Math.max(ey + 2, Math.min(ey + eb.h - 2, PY + engNode.y));
        if (ecx !== PX + engNode.x || ecy !== PY + engNode.y) {
          ctx.strokeStyle = 'rgba(250,240,210,0.95)';
          ctx.lineWidth = 3.2;
          ctx.beginPath(); ctx.arc(ecx, ecy, 6, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = '#d83a2a';
          ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.arc(ecx, ecy, 6, 0, Math.PI * 2); ctx.stroke();
        }
      }
    }
    ctx.restore();
  }
  function drawMenuIcon(ctx, item, ix, iy, color) {
    ctx.fillStyle = color;
    if (item === 'Party') {
      ctx.fillRect(ix + 3, iy, 4, 4);
      ctx.fillRect(ix + 2, iy + 5, 6, 5);
    } else if (item === 'Jobs') {
      ctx.fillRect(ix + 1, iy + 3, 8, 6);
      ctx.fillRect(ix + 3, iy + 1, 4, 2);
      ctx.fillRect(ix + 4, iy + 5, 2, 2);
    } else if (item === 'Bag') {
      ctx.fillRect(ix + 1, iy + 3, 8, 7);
      ctx.fillRect(ix + 3, iy + 1, 4, 2);
    } else if (item === 'Grimoire') {
      ctx.fillRect(ix + 1, iy + 1, 4, 9);
      ctx.fillRect(ix + 5, iy + 1, 4, 9);
    } else if (item === 'Monster Bank') {
      ctx.fillRect(ix + 1, iy + 1, 8, 1);
      ctx.fillRect(ix + 1, iy + 8, 8, 1);
      ctx.fillRect(ix + 1, iy + 1, 1, 8);
      ctx.fillRect(ix + 8, iy + 1, 1, 8);
      ctx.fillRect(ix + 4, iy + 4, 2, 2);
    } else if (item === 'Save') {
      ctx.fillRect(ix + 1, iy + 2, 8, 7);
      ctx.fillRect(ix + 3, iy + 1, 4, 2);
    } else if (item === 'Settings') {
      ctx.fillRect(ix + 4, iy, 2, 10);
      ctx.fillRect(ix, iy + 4, 10, 2);
      ctx.fillRect(ix + 3, iy + 3, 4, 4);
    } else if (item === 'World Tick') {
      ctx.fillRect(ix + 2, iy, 6, 1);
      ctx.fillRect(ix + 2, iy + 9, 6, 1);
      ctx.fillRect(ix, iy + 2, 1, 6);
      ctx.fillRect(ix + 9, iy + 2, 1, 6);
      ctx.fillRect(ix + 5, iy + 2, 1, 3);
      ctx.fillRect(ix + 5, iy + 5, 3, 1);
    } else if (item === 'Equipment') {
      ctx.fillRect(ix + 2, iy + 7, 2, 2);
      ctx.fillRect(ix + 3, iy + 5, 2, 2);
      ctx.fillRect(ix + 5, iy + 3, 2, 2);
      ctx.fillRect(ix + 7, iy + 1, 2, 2);
      ctx.fillRect(ix + 1, iy + 6, 4, 2);
    } else if (item === 'Ride' || item === 'Dismount') {
      /* V112 RIDING: a small mount glyph, saddle over four legs. */
      ctx.fillRect(ix + 1, iy + 3, 8, 4);
      ctx.fillRect(ix + 3, iy + 1, 4, 2);
      ctx.fillRect(ix + 2, iy + 7, 2, 2);
      ctx.fillRect(ix + 6, iy + 7, 2, 2);
    } else if (item === 'Map') {
      /* V116 REALM MAP: a folded map glyph, two panels with a gold
       * dot marking the player's town. */
      ctx.fillRect(ix + 1, iy + 1, 3, 8);
      ctx.fillRect(ix + 6, iy + 1, 3, 8);
      ctx.fillRect(ix + 4, iy + 3, 2, 2);
    }
  }
  function drawMenu(ctx) {
    ctx.save();
    // V94 D14: dim the map behind the menu to 40 percent brightness,
    // so the town stops competing with the panel. The dim covers the
    // whole view and is drawn before the panel, never over it.
    ctx.fillStyle = 'rgba(4,4,16,0.60)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    var PANEL_X = 138, PANEL_Y = 24, PANEL_W = 118, PANEL_H = 168; // V116 REALM MAP: 168, was 156, so 10 rows (9 base incl. Map + Ride) clear the wallet strip
    ctx.fillStyle = '#1a2a6b';
    ctx.fillRect(PANEL_X, PANEL_Y, PANEL_W, PANEL_H);
    ctx.strokeStyle = '#e8c838';
    ctx.lineWidth = 3;
    ctx.strokeRect(PANEL_X + 1, PANEL_Y + 1, PANEL_W - 2, PANEL_H - 2);
    // V94 D14: gold header rule under a PAUSE title, so the panel
    // reads as a menu, not a bare list.
    ctx.textBaseline = 'top';
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = '#e8c838';
    ctx.fillText('PAUSE', PANEL_X + 8, 28);
    ctx.fillStyle = '#e8c838';
    ctx.fillRect(PANEL_X + 8, 41, PANEL_W - 16, 2);
    ctx.font = '11px monospace';
    /* V112 RIDING: the eighth row is Ride / Dismount when the trial
     * is won. It sits at y130, clear of the wallet strip below. */
    var menuShown = visibleMenuItems();
    var rowStep = menuShown.length > 10 ? 11 : 12; /* V216: 11 rows with Jobs and Ride */
    for (var i = 0; i < menuShown.length; i++) {
      var y = 46 + i * rowStep;
      if (i === state.menuIndex) {
        ctx.fillStyle = 'rgba(232,200,56,' + (0.85 + 0.15 * Math.sin(Date.now() / 350)).toFixed(3) + ')';
        ctx.fillRect(PANEL_X + 4, y - 1, PANEL_W - 8, 13);
        ctx.strokeStyle = '#20242a';
        ctx.lineWidth = 1;
        ctx.strokeRect(PANEL_X + 4.5, y - 0.5, PANEL_W - 9, 12);
        ctx.fillStyle = '#101030';
        ctx.font = 'bold 11px monospace';
        drawMenuIcon(ctx, menuShown[i], PANEL_X + 8, y + 1, '#101030');
        ctx.fillText(menuShown[i], PANEL_X + 22 + Math.round(1 + Math.sin(Date.now() / 400)), y);
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.font = '11px monospace';
        drawMenuIcon(ctx, menuShown[i], PANEL_X + 8, y + 1, '#ffffff');
        ctx.fillText(menuShown[i], PANEL_X + 22, y);
      }
    }
    // Wallet Cr readout at the bottom of the pause menu, below the
    // eight menu items, which keep their order. Reads the same wallet
    // state as the Bag screen, so the 1,000,000 Cr Trial Battle 1
    // bounty is visible here as soon as it lands. It sits at y146
    // on its own dark strip, fully inside the panel, clear of the
    // bottom gold border that used to clip it.
    // The map title is NOT drawn here: the header pill in render()
    // already draws it once, and drawing it here doubled it.
    ctx.font = '10px monospace';
    ctx.fillStyle = 'rgba(5,5,15,0.62)';
    ctx.fillRect(PANEL_X + 4, 170, PANEL_W - 8, 14);
    ctx.fillStyle = '#c8c8e8';
    ctx.fillText('Cr: ' + formatCr(walletCr()), PANEL_X + 8, 172);
    ctx.restore();
  }

  /* V42 MAPS: the in-canvas chrome is gone. The location and period
   * go to the DOM bar above the top canvas (#fed13-location) and the
   * field hints (house enter prompt, road walk) go to the DOM bar
   * below the bottom canvas (#fed13-field-hint). The controls help
   * already lives in the DOM footer (#fed13-hint), so the canvas
   * hint strip has no replacement to draw. Nothing here draws on
   * the canvas, so no tile row is ever covered again. */
  function setLocationHeader() {
    if (typeof document === 'undefined') return;
    /* V94 M9: the banner must not move before the overworld has
     * ever run: the title and creation screens keep the
     * "FED XIV: Blood & Ice" pill until the first field entry. */
    if (!state.everStarted) return;
    var el = document.getElementById('fed13-location');
    if (!el) return;
    var place185 = ((state.mode === 'realmmap' || state.mode === 'realmloading') && REALM_NODES[state.realmNode])
      ? REALM_NODES[state.realmNode].name : MAPS[state.mapId].name; /* V185 */
    var text = place185 + ' - ' + PERIODS[state.period].label;
    if (state._locText !== text) { state._locText = text; el.textContent = text; }
  }
  function setFieldHint(text) {
    if (typeof document === 'undefined') return;
    var el = document.getElementById('fed13-field-hint');
    if (!el) return;
    var t = text || '';
    /* V83 SHOP-FIX: compare against the live DOM text, not the cached
     * value. Engine setScreen clears the pill when the field is left,
     * so the cache still held the old hint on return and the pill
     * stayed empty even though the field branch kept asking for it. */
    if (el.textContent !== t) { state._fieldHint = t; el.textContent = t; }
  }


  /* V208 FED DISTRICT: Federal Entertainment District, Saltquay
   * center. Stalls and crowd solid since v209, no service, price, or mechanic.
   * Stalls, banners, lanterns, crowd silhouettes and festival
   * props fill the plaza around the center street. Subtle FED-XIV
   * corruption: violet lantern, black pennant, dark street cracks
   * under the festive surface. Drawn after tiles, before actors. */
  function drawFedDistrict(ctx, cam) {
    if (state.mapId !== 'saltquay') return;
    function X(tx) { return tx * TILE - cam.x; }
    function Y(ty) { return ty * TILE - cam.y; }
    ctx.save();
    // Festival runner down the center street, clear walking lane.
    ctx.fillStyle = 'rgba(146,32,44,0.38)'; ctx.fillRect(X(9) + 2, Y(4), 28, 80);
    ctx.fillStyle = 'rgba(232,200,56,0.75)'; ctx.fillRect(X(9) + 4, Y(4), 2, 80); ctx.fillRect(X(10) + 10, Y(4), 2, 80);
    // Corruption cracks creeping through the runner.
    ctx.strokeStyle = 'rgba(24,10,38,0.85)'; ctx.lineWidth = 1; ctx.beginPath();
    ctx.moveTo(X(9) + 7, Y(6) + 2); ctx.lineTo(X(9) + 12, Y(6) + 9); ctx.lineTo(X(9) + 9, Y(7) + 3); ctx.lineTo(X(9) + 15, Y(7) + 12);
    ctx.moveTo(X(10) + 4, Y(7) + 6); ctx.lineTo(X(10) + 9, Y(8) + 2); ctx.lineTo(X(10) + 6, Y(8) + 11);
    ctx.stroke();
    ctx.fillStyle = 'rgba(90,40,140,0.55)'; ctx.fillRect(X(9) + 11, Y(7) + 4, 2, 2); ctx.fillRect(X(10) + 5, Y(8) + 5, 2, 2);
    // Market stalls both sides: awning stripes, counter, goods dots.
    var stalls = [
      { x: 5, y: 5, a: '#c22a3a', b: '#f5e6c8' }, { x: 12, y: 5, a: '#1f7a6d', b: '#f5e6c8' },
      { x: 5, y: 8, a: '#2456a8', b: '#f5e6c8' }, { x: 12, y: 8, a: '#e8862a', b: '#7a2a4a' }
    ];
    stalls.forEach(function (s) {
      var sx = X(s.x), sy = Y(s.y);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(sx + 2, sy + 13, 30, 3);
      ctx.fillStyle = '#3a2418'; ctx.fillRect(sx + 1, sy, 2, 15); ctx.fillRect(sx + 29, sy, 2, 15); for (var i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? s.b : s.a; ctx.fillRect(sx + i * 8, sy - 2, 8, 7); }
      ctx.fillStyle = '#5a3a22'; ctx.fillRect(sx + 1, sy + 6, 30, 3); ctx.fillRect(sx + 2, sy + 9, 28, 7);
      ctx.fillStyle = '#e8c838'; ctx.fillRect(sx + 5, sy + 10, 3, 3); ctx.fillStyle = '#d83838'; ctx.fillRect(sx + 12, sy + 10, 3, 3);
      ctx.fillStyle = '#2fae8f'; ctx.fillRect(sx + 19, sy + 10, 3, 3); ctx.fillStyle = '#f5e6c8'; ctx.fillRect(sx + 25, sy + 10, 3, 3);
    });
    // Crowd silhouettes at plaza edges, heads and shoulders only.
    var crowd = [[8,6,'#24304a'],[8,7,'#5a2438'],[11,6,'#1f4a44'],[11,7,'#4a3418'],[4,5,'#34244a'],[12,7,'#243a5a'],[8,8,'#4a2430'],[11,8,'#1c2c3c']];
    crowd.forEach(function (c, idx) {
      var cx = X(c[0]) + (idx % 2 ? 11 : 5), cy = Y(c[1]) + 7 + (idx % 3);
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(cx, cy + 8, 5, 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#141824'; ctx.fillRect(cx - 4, cy - 1, 8, 9); ctx.fillStyle = c[2]; ctx.fillRect(cx - 3, cy, 6, 7);
      ctx.fillStyle = '#c89878'; ctx.beginPath(); ctx.arc(cx, cy - 2, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = ['#d83838','#e8c838','#2fae8f','#7a4fd0'][idx % 4]; ctx.fillRect(cx - 4, cy + 1, 8, 2);
    });
    // Lantern strings and pennant banners across the street.
     [5, 8].forEach(function (row, bi) {
      var y0 = Y(row) + 2;
      ctx.strokeStyle = 'rgba(40,26,18,0.9)'; ctx.beginPath(); ctx.moveTo(X(8), y0); ctx.quadraticCurveTo(X(10), y0 + 7, X(12), y0); ctx.stroke();
      var cols = ['#d83838','#e8c838','#2fae8f','#2456a8','#e8862a','#7a4fd0','#d83838'];
      for (var i = 0; i < 7; i++) {
        var px = X(8) + 4 + i * 9, py = y0 + 3 + Math.sin(i / 6 * Math.PI) * 4;
        ctx.fillStyle = (bi === 1 && i === 5) ? '#12081e' : cols[i];
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 6, py); ctx.lineTo(px + 3, py + 6); ctx.closePath(); ctx.fill();
      }
    });
    // Arch banner over center street: FED, gold on deep red.
    ctx.fillStyle = '#3a2418'; ctx.fillRect(X(8) + 13, Y(4), 3, 30); ctx.fillRect(X(11), Y(4), 3, 30);
    ctx.fillStyle = '#8c1f2e'; ctx.fillRect(X(8) + 10, Y(4) - 2, 44, 13);
    ctx.strokeStyle = '#e8c838'; ctx.strokeRect(X(8) + 10.5, Y(4) - 1.5, 43, 12);
    ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center'; ctx.fillText('FED', X(10), Y(4) + 8); ctx.textAlign = 'left';
    // Lanterns: warm festival row, one violet corruption lantern.
    [[8,5,'#ffd76a'],[11,5,'#ffd76a'],[8,8,'#ffd76a'],[11,8,'#9a5cff']].forEach(function (l) {
      var lx = X(l[0]) + 8, ly = Y(l[1]) + 5;
      ctx.fillStyle = 'rgba(255,200,80,0.20)'; ctx.beginPath(); ctx.arc(lx, ly, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = l[2]; ctx.fillRect(lx - 2, ly - 3, 5, 7); ctx.fillStyle = '#3a2418'; ctx.fillRect(lx - 2, ly - 4, 5, 1); ctx.fillRect(lx - 2, ly + 4, 5, 1);
    });
    ctx.restore();
  }

  /* V233 XIV LOADING: the exact watercolor, whole composition,
   * fitted inside the top screen with parchment letterbox. The
   * dragon, ship, knight, and XIV are never cropped. The bottom
   * screen carries NOW LOADING, the bar, and a tip. The bar
   * fills in about 2.5 seconds and then waits for a press. */
  function realmLoadingProgress() {
    if (!state.realmLoading) return 1;
    return Math.max(0, Math.min(1, (Date.now() - state.realmLoading.startedAt) / 2500));
  }
  function drawRealmLoading(ctx) {
    ctx.fillStyle = '#f4efe4';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    var img = ov3Image('xiv-loading-screen.png');
    if (ov3Ready(img)) {
      var scale = Math.min(VIEW_W / img.naturalWidth, VIEW_H / img.naturalHeight);
      var dw = Math.round(img.naturalWidth * scale);
      var dh = Math.round(img.naturalHeight * scale);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(img, Math.round((VIEW_W - dw) / 2), Math.round((VIEW_H - dh) / 2), dw, dh);
      ctx.imageSmoothingEnabled = false;
    } else {
      ctx.fillStyle = '#38280f';
      ctx.font = 'bold 28px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('XIV', VIEW_W / 2, VIEW_H / 2);
      ctx.textAlign = 'left';
    }
    ctx.strokeStyle = '#d9a441';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, VIEW_W - 2, VIEW_H - 2);
    setLocationHeader();
  }
  function drawRealmLoadingBottom(bctx, w, h) {
    var p = realmLoadingProgress();
    bctx.fillStyle = '#0a0a1e';
    bctx.fillRect(0, 0, w, h);
    bctx.fillStyle = '#1c2a4a';
    bctx.fillRect(6, 8, w - 12, h - 16);
    bctx.strokeStyle = '#d9a441';
    bctx.lineWidth = 2;
    bctx.strokeRect(7, 9, w - 14, h - 18);
    bctx.textAlign = 'center';
    bctx.textBaseline = 'top';
    bctx.fillStyle = '#ffe9a8';
    bctx.font = 'bold 16px monospace';
    bctx.fillText('NOW LOADING', w / 2, 28);
    bctx.font = '9px monospace';
    bctx.fillStyle = '#c8c8e8';
    bctx.fillText('The Realm Map comes first.', w / 2, 56);
    bctx.fillText('Towns and wild places open from it.', w / 2, 70);
    bctx.fillText('Human clan Captains roam the roads.', w / 2, 84);
    var barX = 28, barY = 112, barW = w - 56, barH = 12;
    bctx.fillStyle = '#101030';
    bctx.fillRect(barX, barY, barW, barH);
    bctx.fillStyle = '#d9a441';
    bctx.fillRect(barX + 1, barY + 1, Math.round((barW - 2) * p), barH - 2);
    bctx.strokeStyle = '#ffe9a8';
    bctx.lineWidth = 1;
    bctx.strokeRect(barX + 0.5, barY + 0.5, barW - 1, barH - 1);
    var pulse = 0.55 + 0.45 * Math.sin(Date.now() / 450);
    bctx.save();
    bctx.globalAlpha = pulse;
    bctx.fillStyle = '#ffe9a8';
    bctx.font = 'bold 10px monospace';
    bctx.fillText(p >= 1 ? 'CLICK OR PRESS A TO CONTINUE' : 'LOADING...', w / 2, 142);
    bctx.restore();
    bctx.textAlign = 'left';
  }

  function render() {
    var ctx = state.ctx;
    if (!ctx) return;
    if (state.mode === 'cinematic') { drawCinematic(ctx); return; }
    if (state.mode === 'realmloading') { drawRealmLoading(ctx); return; }
    // V32 HINT: re-show the controls hint for 6s on entering the field.
    if (state.mode === 'field' && state._prevMode !== 'field') { state._hintUntil = Date.now() + 6000; }
    state._prevMode = state.mode;
    var map = MAPS[state.mapId];
    var cam = camera();
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // OV6: always draw per tile from the tileset. No flat scene
    // picture is ever drawn as the map layer. V24 D6: y0 may go
    // negative when the camera is pushed up for a north-edge
    // stand; tileAt returns '#' above row 0, so those rows draw
    // as the border tree or wall row, never as a black strip.
    var x0 = Math.max(0, Math.floor(cam.x / TILE));
    var y0 = Math.floor(cam.y / TILE);
    var x1 = Math.min(map.rows[0].length - 1, x0 + VIEW_TILES_X);
    var y1 = Math.min(map.rows.length - 1, y0 + VIEW_TILES_Y);
    for (var y = y0; y <= y1; y++) {
      for (var x = x0; x <= x1; x++) {
        drawTile(ctx, tileAt(map, x, y), x * TILE - cam.x, y * TILE - cam.y, state.mapId, x, y, map);
      }
    }

    // V18 WATER SHIMMER and STEP DUST: both render-only, both in the
    // tile pass before any actor draws, so neither can cover a sprite.
    // Shimmer rotates a sparkle subset over open water on a 2s cycle
    // driven by state.lastT; the base tile never changes per frame.
    // Saltquay gets the same pass over both water rows, which is the
    // second sparkle row feel. Dust puffs fade over 250ms.
    var shimT = state.lastT || 0;
    for (var shmY = y0; shmY <= y1; shmY++) {
      for (var shmX = x0; shmX <= x1; shmX++) {
        if (tileAt(map, shmX, shmY) !== '~') continue;
        if (tileAt(map, shmX, shmY - 1) !== '~') {
          var foamA = 0.18 + 0.12 * Math.sin(shimT / 800 + shmX * 1.3 + shmY);
          // V94 D18: the foam was one full-width 2px bar, a hard
          // straight line where the harbor water meets the quay. It
          // is broken dashes now, offset by hash, so the shoreline
          // reads as foam lapping, not a razor edge. The 1-tile
          // foam transition the finding asks for is this dashed
          // top row over the foam-edge water tile below the quay.
          var fOff = (shmX * 5 + shmY * 3) % 6;
          var fW2 = Math.min(4, 16 - (fOff + 9));
          ctx.save();
          ctx.fillStyle = 'rgba(255,255,255,' + foamA.toFixed(3) + ')';
          ctx.fillRect(shmX * TILE - cam.x + fOff, shmY * TILE - cam.y, 6, 2);
          if (fW2 > 0) { ctx.fillRect(shmX * TILE - cam.x + fOff + 9, shmY * TILE - cam.y + 1, fW2, 1); }
          ctx.restore();
        }
        // Open water only: skip shore edges and Saltquay dock edges,
        // so the edge art is never covered.
        if (isGrassChar(tileAt(map, shmX, shmY - 1)) || isGrassChar(tileAt(map, shmX, shmY + 1)) ||
            isGrassChar(tileAt(map, shmX - 1, shmY)) || isGrassChar(tileAt(map, shmX + 1, shmY))) continue;
        if (state.mapId === 'saltquay' && tileAt(map, shmX, shmY - 1) === 'w') continue;
        var glPhase = tileHash(shmX, shmY) * 1.7 + shmX * 0.31;
        var glTw = Math.sin(shimT / 650 + glPhase);
        var glA = 0.12 + 0.38 * glTw * glTw;
        ctx.save();
        ctx.globalAlpha = glA;
        drawTileBase(ctx, state.mapId === 'dreamrest' ? TILE_SHEETS.snow : TILE_SHEETS.nature,
          state.mapId === 'dreamrest' ? 5 : 0, shmX * TILE - cam.x, shmY * TILE - cam.y);
        ctx.restore();
        var glDx = Math.round(Math.sin(shimT / 1200 + glPhase) * 2);
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,' + (glA * 0.9).toFixed(3) + ')';
        ctx.fillRect(shmX * TILE - cam.x + 5 + glDx, shmY * TILE - cam.y + 6, 2, 1);
        ctx.fillRect(shmX * TILE - cam.x + 10 - glDx, shmY * TILE - cam.y + 10, 1, 1);
        ctx.restore();
      }
    }
    if (state.dust && state.dust.length) {
      var nowT = state.lastT || 0;
      state.dust = state.dust.filter(function (d) { return nowT - d.born < (d.life || 250); });
      state.dust.forEach(function (d) {
        var dLife = d.life || 250;
        var age = nowT - d.born;
        // V107 WALK-VISIBLE: dust reads at play scale now. Alpha
        // 0.35 to 0.55, base radius 2 to 3 with faster growth, and
        // a wider 4px puff spread, so every step leaves a visible
        // puff instead of a faint speck.
        var alpha = 0.55 * (1 - age / dLife);
        if (alpha <= 0) return;
        var dR = 3 + age / 150;
        var dsx = d.x * TILE - cam.x + 8 + (d.dx || 0), dsy = d.y * TILE - cam.y + 13 - age / 150;
        ctx.save();
        ctx.fillStyle = 'rgba(220,210,190,' + alpha.toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(dsx - 4, dsy, dR, 0, Math.PI * 2); ctx.fill();
        ctx.arc(dsx, dsy - 3, dR, 0, Math.PI * 2); ctx.fill();
        ctx.arc(dsx + 4, dsy, dR, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      });
    }

    // V11 SALTQUAY EVENING: long soft shadows. At dusk the sun sits
    // low in the west, so building and lamp shadows stretch east.
    // Drawn on the ground right after the tiles, before any actor,
    // so sprites walk over the shadow. A fading dark wash, never a
    // hard shape. Skipped inside houses: a bed is not a building
    // and must not cast a street shadow.
    var shadowPeriod = state.period;
    if ((shadowPeriod === 'evening' || shadowPeriod === 'afternoon') && !INTERIOR_MAPS[state.mapId]) {
      var shLen = shadowPeriod === 'afternoon' ? 14 : 32;
      var shA = shadowPeriod === 'afternoon' ? 0.10 : 0.20;
      ctx.save();
      for (var shY = y0; shY <= y1; shY++) {
        for (var shX = x0; shX <= x1; shX++) {
          var shCh = tileAt(map, shX, shY);
          if (shCh === 'H' || shCh === 'G' || shCh === 'B' || shCh === 'M') {
            var bp = buildingBlockPos(map, shCh, shX, shY);
            if (bp.row === 0 && bp.col === 0) {
              var shSx = bp.ox * TILE - cam.x + 4 * TILE;
              var shSy = bp.oy * TILE - cam.y;
              var shGrad = ctx.createLinearGradient(shSx, 0, shSx + shLen, 0);
              shGrad.addColorStop(0, 'rgba(10,10,30,' + shA.toFixed(3) + ')');
              shGrad.addColorStop(1, 'rgba(10,10,30,0)');
              ctx.fillStyle = shGrad;
              ctx.fillRect(shSx, shSy + 2, shLen, 30);
            }
          } else if (shCh === 'L') {
            var lampSx = shX * TILE - cam.x + TILE;
            var lampSy = shY * TILE - cam.y;
            var lampGrad = ctx.createLinearGradient(lampSx, 0, lampSx + 12, 0);
            lampGrad.addColorStop(0, 'rgba(10,10,30,0.18)');
            lampGrad.addColorStop(1, 'rgba(10,10,30,0)');
            ctx.fillStyle = lampGrad;
            ctx.fillRect(lampSx, lampSy + 10, 12, 6);
          }
        }
      }
      ctx.restore();
    }

    drawFedDistrict(ctx, cam); /* V208 FED district overlay */
    // Tall grass rustle markers are drawn by the tile layer already.
    // V6 LABEL KEEP-OUT: every wild label is placed once per frame
    // before any actor draws, so no label can ever be unreadable.
    // V42 MAPS: the header pill and hint strip moved to DOM bars
    // above and below the canvas, so no in-canvas chrome keep-out
    // remains. Labels use the full playfield inside the 8px frame
    // strips, top and bottom.
    // A label pill is 10px tall with a 2px gap to any keep-out edge.
    // V8 SPRITE KEEP-OUT: a pill must also clear every actor sprite
    // on screen (wilds, NPCs, player, including its own sprite). A
    // 32x32 sprite frame drawn at screen (sx, sy) occupies x sx-8
    // to sx+24, y sy-18 to sy+14, plus up to 1px of bob, so each
    // keep-out box carries a 1px margin. The old code only kept
    // labels clear of the header, the hint strip and each other, so
    // a label dropped below a top-edge sprite (or staggered down a
    // crowded column) could land on a neighbour sprite: the
    // Saltquay harbor framing put the Whelp Lv6 pill across the
    // Goblin, Puk and NPC sprites. Placement now searches, per wild
    // top to bottom, candidate slots above and below the sprite in
    // 12px steps, then horizontal shifts, and takes the first slot
    // clear of every sprite box and every placed label. A fully
    // packed column hides the label for that frame instead of
    // taking the least-overlapping candidate (V78 B8: the old
    // scoring fallback is gone; hidden beats unreadable). V15
    // ROOF KEEP-OUT: the same search also clears building roofs
    // (G/B/H/M tiles), so a label in a crowded Saltquay framing
    // cannot land across a roof.
    var LABEL_H = 10, LABEL_GAP = 2;
    var HEADER_BOTTOM = 8, HINT_TOP = VIEW_H - 8;
    /* V57 LABEL BOTTOM CLIP: HINT_TOP was VIEW_H - 2, as if the
     * bottom frame strip were 2px. It is 8px like the top strip,
     * so LABEL_TOP_MAX was 178 and a pill there ran to y187, three
     * pixels under the frame: the v56 Mandragora Lv6 label read as
     * clipped by the bottom screen edge. HINT_TOP is now VIEW_H - 8,
     * so LABEL_TOP_MAX is 172 and the pill bottom (181) clears the
     * frame by 3px. */
    var LABEL_TOP_MIN = HEADER_BOTTOM + LABEL_GAP + 1;
    var LABEL_TOP_MAX = HINT_TOP - LABEL_GAP - LABEL_H;
    /* V24 D13: the edge clamp is on the pill RIGHT edge, not the
     * label anchor. A pill runs from x - PAD to x + w + PAD, so
     * the text x must stay at or below PILL_RIGHT_MAX - w - PAD.
     * The old clamp let the pill reach x246, and measure-to-draw
     * font slack put its right edge into the strip, which is how
     * the Road "Goblin Lv4" pill got clipped.
     * V44: clearance widened to 16px both sides. The V24 clamp
     * worked (pill right edge exactly x244) but read as sliced
     * because it sat 2-4px from the frame; the pill now stops at
     * x240 on the right and its left edge at x14, clear of the
     * 8px frame strips (x0-8 and x248-256) by 6px or more.
     * V84 F-84-04: still flush against the frame strip in some
     * framings at 390px width, so the clamp widens 4px more on
     * both sides: pill right edge x236, pill left edge x18,
     * 10px or more clear of the frame strips.
     * V55 OVERWORLD: the pill padding is 3px, not 2, and the
     * text x minimum is 21, so the pill left edge stays at x18.
     * The freeroam "sliced" bar was the first glyph, not the
     * pill: labelX is fractional (measureText returns fractions
     * like 48.16), and fillText at a fractional x drops or dims
     * the first glyph's 1px edge column (measured live: "Goblin
     * Lv5" drawn at x20.5 loses a full ink column, at x20.3 its
     * left column falls to alpha 96). Every placed x and top is
     * rounded to a whole pixel below, so glyphs land on whole
     * pixels with full ink width. */
    var PILL_PAD = 3;
    var PILL_LEFT_MIN = 21;
    var PILL_RIGHT_MAX = VIEW_W - 20;
    var spriteBoxes = [];
    function spriteBox(sx, sy) {
      return { x: sx - 8 - 1, y: sy - 18 - 1, w: 34, h: 34 };
    }
    state.wild.forEach(function (w) { spriteBoxes.push(spriteBox(w.px - cam.x, w.py - cam.y)); });
    state.npcs.forEach(function (n) { spriteBoxes.push(spriteBox(n.px - cam.x, n.py - cam.y)); });
    spriteBoxes.push(spriteBox(state.player.px - cam.x, state.player.py - cam.y));
    /* V116 F-... FOLLOWER KEEP-OUT: the party follower is an actor
     * with a sprite, but it was never in the keep-out set, so a
     * wild label could land on the follower and read as a level
     * pill on the party member (the v114 "Whelp Lv6 on the
     * follower" case). The follower's box joins the set whenever
     * it is placed and not riding, the same conditions as its
     * actor draw, so no wild label can ever sit on it. */
    if (state.follower && state.follower.placed && !state.riding) {
      spriteBoxes.push(spriteBox(state.follower.px - cam.x, state.follower.py - cam.y));
    }
    /* V15 ROOF KEEP-OUT: a wild label must also clear building
     * roofs, not just sprites. Every visible building tile (G
     * guild, B bank, H house, M market) is a keep-out box the
     * size of the tile, so a label can no longer land across a
     * roof in a crowded Saltquay framing. */
    var roofBoxes = [];
    for (var rby = y0; rby <= y1; rby++) {
      for (var rbx = x0; rbx <= x1; rbx++) {
        var rbch = tileAt(map, rbx, rby);
        if (rbch === 'G' || rbch === 'B' || rbch === 'H' || rbch === 'M') {
          roofBoxes.push({ x: rbx * TILE - cam.x - 1, y: rby * TILE - cam.y - 1, w: TILE + 2, h: TILE + 2 });
        }
      }
    }
    /* V21 WATER KEEP-OUT: a wild label must also clear open water,
     * not just sprites and roofs. Saltquay wilds wander the harbor
     * front, and the below-slot of a wild at row 11 lands its pill
     * across the row 12 water. Water tiles get the same keep-out
     * box as a roof tile. */
    var waterBoxes = [];
    for (var wby = y0; wby <= y1; wby++) {
      for (var wbx = x0; wbx <= x1; wbx++) {
        if (tileAt(map, wbx, wby) === '~') {
          waterBoxes.push({ x: wbx * TILE - cam.x - 1, y: wby * TILE - cam.y - 1, w: TILE + 2, h: TILE + 2 });
        }
      }
    }
    function pillHitsWater(x, top, w) {
      var px0 = x - PILL_PAD, py0 = top - 1, px1 = x + w + PILL_PAD, py1 = top - 1 + LABEL_H;
      for (var i = 0; i < waterBoxes.length; i++) {
        var s = waterBoxes[i];
        if (px0 < s.x + s.w && s.x < px1 && py0 < s.y + s.h && s.y < py1) { return true; }
      }
      return false;
    }
    function pillHitsRoof(x, top, w) {
      var px0 = x - PILL_PAD, py0 = top - 1, px1 = x + w + PILL_PAD, py1 = top - 1 + LABEL_H;
      for (var i = 0; i < roofBoxes.length; i++) {
        var s = roofBoxes[i];
        if (px0 < s.x + s.w && s.x < px1 && py0 < s.y + s.h && s.y < py1) { return true; }
      }
      return false;
    }
    function pillHitsSprite(x, top, w) {
      var px0 = x - PILL_PAD, py0 = top - 1, px1 = x + w + PILL_PAD, py1 = top - 1 + LABEL_H;
      for (var i = 0; i < spriteBoxes.length; i++) {
        var s = spriteBoxes[i];
        if (px0 < s.x + s.w && s.x < px1 && py0 < s.y + s.h && s.y < py1) { return true; }
      }
      return false;
    }
    function labelHits(r, list) {
      // Pill rects, not text rects: a pill is 2 * PILL_PAD wider
      // than its text and runs from top-1 to top+9, so two labels
      // whose text boxes sit 2px apart have pills that overlap by
      // 2px and read as one label. Saltquay guildhall proved it:
      // "Puk Lv7" and "Goblin Lv5" ran together above the
      // yellow-roofed house. Require a full LABEL_GAP between
      // the pills themselves.
      for (var pi = 0; pi < list.length; pi++) {
        var p = list[pi];
        var touchV = (r.top - 1 - LABEL_GAP < p.top + LABEL_H - 1) && (p.top - 1 - LABEL_GAP < r.top + LABEL_H - 1);
        var touchH = (r.x - PILL_PAD - LABEL_GAP < p.x + p.w + PILL_PAD) && (p.x - PILL_PAD - LABEL_GAP < r.x + r.w + PILL_PAD);
        if (touchV && touchH) { return true; }
      }
      return false;
    }
    var labelRects = [];
    ctx.save();
    ctx.textBaseline = 'top';
    ctx.font = '8px monospace';
    // V133 FIXES (item 3): the old cap took the 3 nearest wilds (1
    // on the road, V43 A20) before any on-screen test, so the road
    // showed at most one label and a near off-screen wild consumed
    // a slot an on-screen wild never got (road-natural before-shot:
    // 1 label for 8 wilds; replica M-multi-BEFORE: 0 of 4). The cap
    // is now the 6 nearest wilds whose sprite CENTER is on screen,
    // the same center the V47 anchor rule uses, on every non-town
    // map; the road loses its special cap of 1. Render-only: no
    // wild is moved or removed. Towns (TOWN_SAFE) still get no wild
    // labels. The keep-out pass below is untouched, so a label with
    // no clear anchored slot still hides (V78/V26): more wilds TRY,
    // nothing is forced onto a sprite, a roof, water, or another
    // label. Replica-verified in verify/v133-fixes/label_replica.py
    // (caps 4/6/8 run): zero pill overlaps and zero escaping pills
    // in every probe case.
    var labelWilds = TOWN_SAFE[state.mapId] ? [] : state.wild.slice();
    labelWilds.sort(function (a, b) {
      var da = Math.abs(a.px - state.player.px) + Math.abs(a.py - state.player.py);
      var db = Math.abs(b.px - state.player.px) + Math.abs(b.py - state.player.py);
      return da - db;
    });
    labelWilds = labelWilds.filter(function (w) {
      var scx = w.px - cam.x + 8, scy = w.py - cam.y + 8;
      return scx >= 0 && scx <= VIEW_W && scy >= 0 && scy <= VIEW_H;
    }).slice(0, 6);
    labelWilds.forEach(function (w) {
      var wildLabel = (w.kind === 'friendly') ? w.species + ' (friendly)' : w.species + ' Lv' + w.level;
      var sy = w.py - cam.y;
      var labelW = ctx.measureText(wildLabel).width;
      // V47 ANCHOR: the pill is centered on its sprite (sprite
      // center sx + 8), not left-aligned to the sprite's left edge,
      // so it can never sit a tile to one side of its creature.
      // Edge clipping: clamp so the full pill fits inside the screen
      // and the text clears the 8px frame strips painted over the
      // view after the actors (x0 to 8 and x248 to 256). The pill
      // is 2 * PILL_PAD wider than the text on each side, so the
      // clamp is on the pill right edge (V24 D13, V44): text x + w
      // + PILL_PAD stays at or inside PILL_RIGHT_MAX (x236, V84 F-84-04). If
      // the clamp pulls the pill off its sprite (sprite center
      // outside the pill span, which happens when the sprite
      // itself is half off screen), the label hides this frame
      // instead of floating detached: a hidden label is better
      // than a floating one, and it returns next frame when the
      // wild moves back into view.
      // V55 OVERWORLD: round the anchor x to a whole pixel here,
      // so the placed x below starts integer and the drawn glyphs
      // never sit on a fractional pixel (see the PILL_PAD note).
      var labelX = Math.round(w.px - cam.x + 8 - labelW / 2);
      if (labelX < PILL_LEFT_MIN) { labelX = PILL_LEFT_MIN; }
      var maxLabelX = PILL_RIGHT_MAX - PILL_PAD - labelW;
      if (labelX > maxLabelX) { labelX = Math.floor(maxLabelX); }
      if (labelX < PILL_LEFT_MIN) { labelX = PILL_LEFT_MIN; }
      var anchorHidden = (w.px - cam.x + 8 < labelX - PILL_PAD) || (w.px - cam.x + 8 > labelX + labelW + PILL_PAD);
      // Natural spots: above the sprite (11px above the frame top)
      // and below it (pill top sy+17, so the pill starts below the
      // sprite box even with 1px of bob).
      var aboveTop = sy - 20 - 11;
      var belowTop = sy + 17;
      labelRects.push({ text: wildLabel, x: labelX, top: aboveTop, w: labelW, sy: sy, sx: w.px - cam.x, aboveTop: aboveTop, belowTop: belowTop, hidden: anchorHidden, anchorHidden: anchorHidden });
    });
    ctx.restore();
    // V47 ANCHOR: place top to bottom so a placed label never moves.
    // Each label tries ONLY its two natural slots (directly above
    // or directly below its sprite, 3px gap, stem drawn), with up
    // to an 18px horizontal nudge (V86 E-40, was 6px), taking the
    // first slot clear of every sprite box and every placed label.
    // The nudge is guarded by the anchor check in labelSlotFree,
    // so a shifted pill always stays over its own sprite. The old
    // search walked 12 steps up and down and shifted up to 60px
    // sideways, so a label whose
    // natural slots were blocked landed far from its creature and
    // read as floating across roofs or empty ground (Cragfall
    // before run: "Whelp Lv6" two rows below its sprite, "Goblin
    // Lv5" a tile sideways from its sprite). A label with no clear
    // anchored slot hides now: the fallback below can only place
    // a fully clear slot from the same short candidate list, so it
    // can never float a label either. A hidden label is not placed,
    // so it cannot push later labels away.
    var labelOrder = labelRects.map(function (r, i) { return i; });
    labelOrder.sort(function (a, b) { return (labelRects[a].aboveTop - labelRects[b].aboveTop) || (labelRects[a].x - labelRects[b].x); });
    var placedLabels = [];
    function labelSlotFree(r, top, x) {
      if (top < LABEL_TOP_MIN || top > LABEL_TOP_MAX) { return false; }
      if (x < PILL_LEFT_MIN || x > PILL_RIGHT_MAX - PILL_PAD - r.w) { return false; }
      /* V116 F-A8 ANCHOR: the old guard only required the sprite
       * center to fall somewhere inside the pill span, so a wide
       * pill could sit up to half its own width off its sprite and
       * still count as anchored (the v114 Wisp case: 32px off).
       * The pill center must now sit within 12px of the rendered
       * sprite's drawn center (sx + 8) or the slot is not free.
       * A shifted pill that cannot stay on its sprite hides instead
       * of floating: hidden beats detached.
       * V132 FIXES (item 4, resume #3): the 12px rule hid every
       * wide label whose wild stands at the viewport edge: a
       * "Mandragora Lv6" pill (67px) clamped to x21 has its center
       * 31px from a sprite at screen x16, so no slot was ever free
       * and the label vanished (item4-probe.json cases A-D,
       * hidden:true). A pill pinned against the viewport clamp is
       * as close to its sprite as the screen allows, and the sprite
       * center still falls inside the pill span, so it reads as
       * attached, not floating. The carve-out applies ONLY to a
       * pinned pill with the sprite center inside its span; a
       * merely shifted pill still faces the 12px rule, so the v114
       * Wisp case stays hidden. The right-edge pin test uses
       * Math.floor, the same floor the shift clamp uses for the
       * max x, so a pill parked at the floored max counts as
       * pinned (without it a right-edge pill missed by 0.57px and
       * hid, sweep case S7). */
      var v132Pinned = (x <= PILL_LEFT_MIN) || (x >= Math.floor(PILL_RIGHT_MAX - PILL_PAD - r.w));
      var v132SpriteInPill = (r.sx + 8 >= x - PILL_PAD) && (r.sx + 8 <= x + r.w + PILL_PAD);
      if (Math.abs((x + r.w / 2) - (r.sx + 8)) > 12 && !(v132Pinned && v132SpriteInPill)) { return false; }
      if (pillHitsSprite(x, top, r.w)) { return false; }
      /* V15 ROOF KEEP-OUT: a slot across a roof is not free. */
      if (pillHitsRoof(x, top, r.w)) { return false; }
      /* V21 WATER KEEP-OUT: a slot across open water is not free. */
      if (pillHitsWater(x, top, r.w)) { return false; }
      var probeRect = { x: x, top: top, w: r.w };
      return !labelHits(probeRect, placedLabels);
    }
    /* V116 F-A8: labelSideSlotFree is gone with the side slots
     * above. A side pill can never satisfy the 12px center
     * anchor, so the slot no longer exists. */
    labelOrder.forEach(function (idx) {
      var r = labelRects[idx];
      if (r.hidden) { return; }
      // V57 ANCHOR: only the two natural slots, directly above or
      // directly below the sprite. The old list also tried one 12px
      // step away from each, and the step is what detached labels:
      // a stepped above slot sits 16px clear of the sprite box, past
      // the 14px stem reach, so the label read as floating a tile
      // away from its creature (v57 before run: Goblin Lv4 and Whelp
      // Lv6 both at a 16px gap). A label with no clear natural slot
      // hides now, like the V26 crowded rule: hidden beats detached.
      // V133 FIXES (item 3): clamp the above candidate up to
      // LABEL_TOP_MIN instead of rejecting it. An above slot 1-3px
      // out of bounds (aboveTop 8-10) now places legally inside the
      // frame; the sprite keep-out in labelSlotFree still rejects
      // any clamped pill that would sit on its own sprite box, so
      // the rescue window is exactly aboveTop 8-10 and nothing
      // further out is affected. The below candidate is untouched.
      var cands = [Math.max(LABEL_TOP_MIN, Math.round(r.aboveTop)), Math.round(r.belowTop)];
      /* V86 E-40: shifts widen to 18px each way. Three adjacent
       * wilds carry pills 34 to 48px wide on 16px centers, so a
       * 6px nudge can never clear a neighbour pill: the old search
       * showed all 3 pills in 0 of 40 staged samples. An 18px
       * shift lets the outer pills spread far enough to share a
       * row, and the anchor guard in labelSlotFree keeps every
       * shifted pill over its own sprite. Slots stay the two
       * natural ones only, no stepped tops: a 12px step up or down
       * was measured in the v86 replica and won nothing (same
       * 8 of 40 all-3 as the plain widened search), so it stays
       * out and every placed pill keeps its short stem. */
      var shifts = [0, -6, 6, -12, 12, -18, 18];
      var placed = false;
      for (var ci = 0; ci < cands.length && !placed; ci++) {
        for (var si = 0; si < shifts.length && !placed; si++) {
          var nx = Math.round(r.x + shifts[si]);
          if (nx < PILL_LEFT_MIN) { nx = PILL_LEFT_MIN; }
          if (nx > PILL_RIGHT_MAX - PILL_PAD - r.w) { nx = Math.floor(PILL_RIGHT_MAX - PILL_PAD - r.w); }
          if (labelSlotFree(r, cands[ci], nx)) {
            r.top = cands[ci];
            r.x = nx;
            placed = true;
          }
        }
      }
      /* V116 F-A8: the side slots are gone. A pill parked to the
       * left or right of its sprite sits 28px or more off the
       * drawn center by construction, so it reads as floating
       * no matter how short its stem is. A label with no clear
       * above/below slot hides now, the same as the V26 crowded
       * rule below. */
      if (!placed) {
        /* V78 B8: hide on no clear slot. The old best-effort
         * fallback scored every candidate and placed the
         * least-overlapping one when no slot was fully clear, so a
         * packed road or Cragfall framing could still draw a pill
         * across a roof, water or a sprite. The scoring is gone:
         * the search above already tried every candidate in this
         * same list with the same clearance checks, so nothing is
         * left to score, and a label with no fully clear slot
         * hides for this frame, the same hide the anchor check
         * above uses. The wild is still visible as a sprite, the
         * label returns next frame when the wild or NPC moves, and
         * a hidden label is not placed, so it cannot push later
         * labels away. Keep-out boxes untouched. */
        r.hidden = true;
      }
      if (!r.hidden) { placedLabels.push(r); }
    });
    /* V116 F-A8: the band shelf is gone. A label parked on a
     * fixed bottom row with a long leader line reads as floating
     * no matter how short the leader guard claims it is (the v114
     * Wisp case measured a 79.4px leader). A label with no clear
     * above/below slot hides now, the same as the V26 crowded
     * rule: hidden beats detached. */
    /* V24 D1/D2/D18/D19 REPAIR SWEEP: the free search above already
     * refuses label, roof and water hits. V78 B8: the old
     * best-effort fallback is gone, so nothing can land a pill on
     * another pill, a roof or water any more; this sweep is a safety
     * net only, and a pill that still hits hides instead of moving.
     * After placement, walk the labels top to bottom and
     * push any pill that still hits another pill, a roof or water
     * down one row (12px) at a time until it clears or reaches the
     * hint strip; a label that reaches the strip walks back up to
     * the first clear slot instead. A pill is only moved to a slot
     * that is fully clear, so the sweep can never make a framing
     * worse. Sprite hits are left alone: sprites move every frame,
     * so a sprite hit is transient, and pushing off a sprite onto
     * a roof would trade a passing overlap for a static one.
     * V26: the fallback above no longer places a non-clear pill,
     * so this sweep is a safety net only, and hidden labels are
     * skipped outright: a hidden label is not drawn, so it can
     * neither collide nor be repaired.
     * V47 ANCHOR: the old sweep pushed a bad pill down one row at
     * a time until it cleared, which is exactly how a label ended
     * up rows below its sprite, floating over empty ground. The
     * sweep now tries one 12px step down, then one 12px step up,
     * and hides the label if neither clears: a label stays within
     * one step of its sprite or it does not draw at all. */
    for (var rp = 0; rp < 4; rp++) {
      var repaired = false;
      for (var ri = 0; ri < labelRects.length; ri++) {
        var rr = labelRects[ri];
        if (rr.hidden) { continue; }
        var rrOthers = [];
        for (var ro = 0; ro < labelRects.length; ro++) { if (ro !== ri && !labelRects[ro].hidden) { rrOthers.push(labelRects[ro]); } }
        var rrBad = function (top) {
          return labelHits({ x: rr.x, top: top, w: rr.w }, rrOthers) ||
            pillHitsRoof(rr.x, top, rr.w) || pillHitsWater(rr.x, top, rr.w);
        };
        if (!rrBad(rr.top)) { continue; }
        /* V57 ANCHOR: the old sweep pushed a bad pill one 12px step
         * down or up, which is exactly how a label ended up a tile
         * away from its sprite. The sweep no longer steps at all:
         * a pill that still hits another pill, a roof or water
         * hides, the same as the V26 crowded rule. A label stays
         * in its natural slot or it does not draw. */
        rr.hidden = true; repaired = true;
      }
      if (!repaired) { break; }
    }
    // Probe aid: the exact label rects drawn this frame, read by the
    // v8 labels probe instead of a Python replica of this algorithm.
    state._debugLabels = labelRects;

    // Draw wild Wildlife, then NPCs, then the player, sorted by Y.
    var actors = [];
    state.wild.forEach(function (w) {
      actors.push({ kind: 'wild', y: w.py, draw: function () {
        var bob = w.moving ? walkBobForFrame(w.frame) : Math.round(Math.sin(w.bob / 700) * 1);
        var hop = 0;
        if (w.hopAt && (state.lastT || 0) - w.hopAt < 300) {
          hop = -2 * Math.sin(Math.PI * ((state.lastT || 0) - w.hopAt) / 300);
        }
        // V94 D11: species rim + strong shadow, so a wild reads as a
        // creature at 20px instead of a coloured lump on the grass.
        drawSprite(ctx, w.sheet, w.dir, w.frame, w.px - cam.x, w.py - cam.y, bob + hop, 0.625, 0, WILD_OUTLINE[w.sheet] || '#1a1a2e', true);
      }});
    });
    state.npcs.forEach(function (n) {
      actors.push({ kind: 'npc', y: n.py, draw: function () {
        // V35 FIX C item 4: NPCs draw at the same 0.625 world scale
        // as wild Wildlife and the player, so no one towers.
        var nBob = n.moving ? walkBobForFrame(n.frame) : Math.round(Math.sin((state.lastT || 0) / 900 + (n.swaySeed || 0)) * 1);
        var nLean = n.moving ? (n.dir === 'right' ? 1 : n.dir === 'left' ? -1 : 0) : 0;
        // V94 D10: dark rim so an NPC reads on snow, plus one strong
        // colour accent (scarf, hat or apron) so NPCs read as distinct
        // people at 16px instead of dark blobs. The accent is drawn
        // over the sprite in sprite-box space: the 20px draw sits at
        // dx sx-2+lean, dy sy-6+bob, head top, neck at +8, torso +10.
        drawSprite(ctx, n.sheet, n.dir, n.frame, n.px - cam.x, n.py - cam.y, nBob, 0.625, nLean, '#1a1a2e', false);
        var acc = npcAccentFor(n);
        var adx = (n.px - cam.x) - 2 + nLean, ady = (n.py - cam.y) - 6 + nBob;
        ctx.fillStyle = acc.color;
        if (acc.kind === 'scarf') {
          ctx.fillRect(adx + 3, ady + 8, 14, 2);
          ctx.fillRect(adx + 13, ady + 10, 3, 4);
        } else if (acc.kind === 'hat') {
          ctx.fillRect(adx + 4, ady + 1, 12, 2);
          ctx.fillRect(adx + 2, ady + 3, 16, 1);
        } else {
          ctx.fillRect(adx + 6, ady + 10, 8, 7);
          ctx.fillRect(adx + 7, ady + 8, 1, 2);
          ctx.fillRect(adx + 12, ady + 8, 1, 2);
        }
      }});
    });
    actors.push({ kind: 'player', y: state.player.py, draw: function () {
      var p = state.player;
      var bob = walkBobForFrame(p.frame);
      var lean = p.moving ? (p.dir === 'right' ? 1 : p.dir === 'left' ? -1 : 0) : 0;
      var bumpY = 0;
      /* V93 W3: the bump is a real jolt now, 3-4px toward the
       * obstacle and back over ~120ms (sine, peak 4px at 60ms),
       * replacing the old 1px lean held for 90ms. */
      if (p.bumpAt) {
        var bEl = (state.lastT || 0) - p.bumpAt;
        if (bEl >= 0 && bEl < 120) {
          var bv = DIR_VEC[p.bumpDir] || [0, 0];
          var bMag = 4 * Math.sin(Math.PI * bEl / 120);
          lean += bv[0] * bMag; bumpY = bv[1] * bMag;
        }
      }
      // V35 FIX C item 4: the player draws at the 0.625 world scale
      // (20px), matching NPCs and wild Wildlife, instead of 32px.
      // V94 D10: dark rim + strong shadow on every map, so the pale
      // player never vanishes into snow.
      /* V112 RIDING: the lead monster back sprite rides under the
       * player sprite, same tile, same 0.625 scale and step bob,
       * player on top. One actor, one tile; the player's own
       * shadow is the only shadow drawn. */
      if (state.riding) {
        var rideMon = leadFollowerMonster();
        if (rideMon) {
          var rImg = ov3Image(rideMon.file);
          var rSize = Math.round(FRAME * 0.625);
          var rdx = p.px - cam.x + TILE / 2 - rSize / 2;
          var rdy = p.py - cam.y + TILE - 2 - rSize + bob;
          if (ov3Ready(rImg)) { ctx.drawImage(rImg, rdx, rdy, rSize, rSize); }
        }
      }
      drawSprite(ctx, 'player', p.dir, p.frame, p.px - cam.x, p.py - cam.y + bumpY, bob, 0.625, lean, '#1a1a2e', true);
    }});
    /* V107 FOLLOWERS: the lead monster trails one tile behind, drawn
     * as its back sprite at the same 0.625 world scale as the
     * player, bobbing with the player's step (walkBobForFrame, so
     * the 2px bob from the walking pass applies here too). Paint
     * only: it never blocks, never triggers, never talks. Hidden
     * while the player sprite is hidden (cinematic, road walk,
     * battle, Grimoire cover, map transition). The pause menu only
     * dims the field, so the follower stays visible there like the
     * player. A missing back file draws only its shadow, the same
     * rule drawSprite uses for a missing sheet. */
    if ((state.mode === 'field' || state.mode === 'dialogue' || state.mode === 'submenu' || state.mode === 'menu') && state.follower && state.follower.placed && !state.riding) {
      var leadMon = leadFollowerMonster();
      if (leadMon) {
        /* V116 F-... FOLLOWER UP: when the follower trails directly
         * behind the player moving north, its tile is one south of
         * the player's, so the sort (y ascending, later draws on
         * top) paints the player OVER the follower and the
         * follower's head and ears hide behind the player's back.
         * The sort key becomes the player's tile plus a half, so
         * the follower draws just after the player: its head reads
         * over the player's heels, the same order a follower
         * standing beside the player already gets. Every other
         * trailing direction keeps the plain tile sort. */
        var folSortY = state.follower.py;
        if (state.player.dir === 'up' && state.follower.py > state.player.py
          && Math.abs(state.follower.px - state.player.px) < TILE
          && state.follower.py - state.player.py <= TILE * 1.5) {
          folSortY = state.player.py + 0.5;
        }
        actors.push({ kind: 'follower', y: folSortY, draw: function () {
          var f = state.follower;
          var fImg = ov3Image(leadMon.file);
          var fBob = walkBobForFrame(state.player.frame);
          var fSize = Math.round(FRAME * 0.625);
          // V139-FB F4: when the follower trails directly behind
          // the player, its 20px sprite on a 16px tile overlaps
          // the player's lower 4px and the two read as one blob
          // (freeroam-b f7484: Whelp over the player's heels).
          // Push the follower 6px away from the player along the
          // trail axis, so a 2px gap opens between the sprites in
          // every facing. Shadow moves with the sprite. Only the
          // directly-behind tile; side-by-side is untouched.
          var fp = state.player;
          var offX = 0, offY = 0;
          if (fp.dir === 'up' && f.x === fp.x && f.y === fp.y + 1) { offY = 6; }
          else if (fp.dir === 'down' && f.x === fp.x && f.y === fp.y - 1) { offY = -6; }
          else if (fp.dir === 'left' && f.x === fp.x + 1 && f.y === fp.y) { offX = 6; }
          else if (fp.dir === 'right' && f.x === fp.x - 1 && f.y === fp.y) { offX = -6; }
          var fdx = f.px - cam.x + TILE / 2 - fSize / 2 + offX;
          var fdy = f.py - cam.y + TILE - 2 - fSize + fBob + offY;
          drawShadow(ctx, f.px - cam.x + TILE / 2 + offX, f.py - cam.y + TILE + 2 + offY, fBob < 0 ? 0.8 : 1);
          if (ov3Ready(fImg)) {
            ctx.save();
            ctx.fillStyle = 'rgba(0,0,0,0.18)';
            ctx.beginPath();
            ctx.ellipse(f.px - cam.x + TILE / 2 + offX, f.py - cam.y + TILE + 2 + offY, 10, 4, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            ctx.drawImage(fImg, fdx, fdy, fSize, fSize);
          }
        }});
      }
    }
    actors.sort(function (a, b) { return a.y - b.y; });
    actors.forEach(function (a) { a.draw(); });

    /* V33 road walk wildlife: three idle wild Wildlife at the grass
     * edges from ROAD_DOWN.roadWalk.wildlife, drawn in the road walk
     * render path only. Scenery: no blocking, no encounters. The
     * nearest one hops once as the trainer passes. */
    if (state.roadWalk && (state.mode === 'roadwalk' || state.mode === 'dialogue')) {
      var rwList = (ROAD_DOWN.roadWalk && ROAD_DOWN.roadWalk.wildlife) || [];
      for (var rwi = 0; rwi < rwList.length; rwi++) {
        var rw = rwList[rwi];
        var rwx = rw.x * TILE - cam.x;
        var rwy = rw.y * TILE - cam.y;
        var rwBob = Math.sin((state.lastT || 0) / 900 + rwi * 1.7) * 2;
        var rwHop = 0;
        if (state.player.y === rw.y) {
          var rwDist = Math.min(1, Math.abs(state.player.px - rw.x * TILE) / 32);
          rwHop = -6 * Math.sin(Math.PI * (1 - rwDist));
        }
        drawSprite(ctx, rw.sheet, 'down', 0, rwx, rwy, rwBob + rwHop, 0.625, 0, WILD_OUTLINE[rw.sheet] || '#1a1a2e', true);
      }
      /* V33 Cragfall glimpse: a small dark silhouette on the
       * horizon while the glimpse window is open at waypoint y 9. */
      var gw = state.roadWalk;
      var glimpseOn = (gw && gw.glimpseAt && Date.now() - gw.glimpseAt < 1200) || (gw && gw.paused && state.player.y === 9);
      if (glimpseOn) {
        var gElapsed = gw.glimpseAt ? Date.now() - gw.glimpseAt : 0;
        var gA = gw.paused ? 1 : Math.min(1, gElapsed / 300) * Math.min(1, Math.max(0, 1200 - gElapsed) / 300);
        ctx.save();
        ctx.globalAlpha = Math.max(0, gA);
        var gImg = ov3Image('ov3_cragfall_glimpse.png');
        if (ov3Ready(gImg)) {
          ctx.drawImage(gImg, 80, 12, 96, 32);
        } else {
          ctx.fillStyle = 'rgba(20,20,35,0.9)';
          ctx.beginPath();
          ctx.moveTo(80, 44); ctx.lineTo(92, 22); ctx.lineTo(100, 34); ctx.lineTo(112, 16); ctx.lineTo(124, 36); ctx.lineTo(136, 20); ctx.lineTo(148, 38); ctx.lineTo(160, 26); ctx.lineTo(176, 44); ctx.closePath(); ctx.fill();
          ctx.fillRect(122, 12, 6, 32);
        }
        ctx.fillStyle = '#e8c838';
        ctx.font = '8px monospace';
        ctx.fillText('Cragfall', 104, 52);
        ctx.fillRect(104, 54, 34, 1);
        ctx.restore();
      }
    }

    /* V110 F-X1 UPPER LAYER: roofs and north wall decor draw over an
     * actor standing behind them, Pokemon style. The tile pass draws
     * every tile first and the actor pass draws after it, so an actor
     * teleported onto a roof row (every v110 north viewpoint) or onto
     * a north wall furniture tile (every interior north viewpoint)
     * rendered on top of the roof or the furniture, reading as
     * walking on roofs. This pass re-draws each tall tile after the
     * actors, but only where an actor actually stands on it or
     * directly north of it, so legal play is untouched: a player
     * walking the north row at row 1 never overlaps a roof tile at
     * row 2 (the 20px sprite reaches 6px into the row above, never
     * into the row below), and a player standing in front of a house
     * or a bed keeps their head over the wall or furniture, because
     * they are south of it, in front. The trigger is the actor tile
     * row against the tile row, plus a screen rect overlap, so a
     * teleport onto the tile is the only way it fires for the tile
     * itself. Roofs: the roof row (block row 0) of every H/G/B/M
     * building, plus the overhang band above it (temple spire, school
     * bell cote) for an actor standing one row north. Interiors:
     * every solid furniture tile and wall tile. Borders: '#' tree and
     * wall tiles. V111 F-A1/F-B1: the wall row (block row 1) of every
     * building and every outdoor solid decor tile join the set, same
     * row rule (actor standing ON the tile only), so a follower
     * parked on a wall by a house exit or a teleport is covered too.
     * An actor standing in front of a house keeps their head over
     * its wall, because they are south of it, in front. The pass
     * sits here, after every actor and before the period tint, so the re-drawn tile takes the same tint as the
     * rest of the world, and before the label layer, so a label
     * still draws on top. drawTile is deterministic (no random, no
     * clock), so the re-draw is pixel identical to the tile pass. */
    (function upperLayer() {
      var upActors = [];
      function upPush(px, py) {
        if (typeof px !== 'number' || typeof py !== 'number') return;
        upActors.push({ row: Math.floor(py / TILE), x0: px - cam.x - 2, y0: py - cam.y - 6, x1: px - cam.x + 18, y1: py - cam.y + 14 });
      }
      state.wild.forEach(function (w) { upPush(w.px, w.py); });
      state.npcs.forEach(function (n) { upPush(n.px, n.py); });
      upPush(state.player.px, state.player.py);
      if (state.follower && state.follower.placed) { upPush(state.follower.px, state.follower.py); }
      if (state.roadWalk && (state.mode === 'roadwalk' || state.mode === 'dialogue')) {
        var rwList2 = (ROAD_DOWN.roadWalk && ROAD_DOWN.roadWalk.wildlife) || [];
        for (var rwi2 = 0; rwi2 < rwList2.length; rwi2++) {
          upPush(rwList2[rwi2].x * TILE, rwList2[rwi2].y * TILE);
        }
      }
      if (!upActors.length) return;
      var interior = !!INTERIOR_MAPS[state.mapId];
      /* Interior solid furniture and wall tiles. Walkable floor
       * (., R, o, E) is never in this set: a rug or mat re-drawn
       * over the player would bury their feet. */
      var INTERIOR_UPPER = { '#': true, 'F': true, 'L': true, 'C': true, 'D': true, 'S': true, 'T': true, 'K': true, 'W': true, 'N': true, 'U': true, 'J': true, 'V': true, 'X': true, 'Y': true, 'B': true };
      /* V111 F-A1/F-B1: outdoor solid decor. The V110 set covered
       * roofs and border trees only, so an actor parked on a wall
       * row (house-exit follower, teleport) still drew over the
       * wall, the lamp, the crate and the signpost. Every solid
       * decor char now re-draws over an actor standing on its own
       * tile, same row rule as the roofs. Tall grass 'g' stays out:
       * actors walk through grass legally, so covering it would
       * bury every wild and the player on a patch. Water '~' stays
       * out too: it is ground, not tall, and an actor on water is
       * a placement bug to fix at the source, not to hide. */
      var OUTDOOR_UPPER = { 'L': true, 'C': true, 'D': true, 'S': true, 'F': true, 'N': true, 'U': true, 'J': true, 'V': true, 'T': true, 'K': true, 'X': true, 'Y': true };
      for (var uy = y0; uy <= y1; uy++) {
        for (var ux = x0; ux <= x1; ux++) {
          var uch = tileAt(map, ux, uy);
          var overhang = false;
          if (interior) {
            if (!INTERIOR_UPPER[uch]) continue;
          } else if (uch === '#') {
            /* Border tree or wall tile. */
          } else if (uch === 'H' || uch === 'G' || uch === 'B' || uch === 'M') {
            /* V111 F-A1/F-B1: the wall row (block row 1) joins the
             * roof row. A follower parked on the wall row by a
             * house exit or a teleport used to draw over the wall
             * and the roof edge below it. The row rule below still
             * protects legal play: an actor one row south is in
             * front of the wall and keeps their head over it, so
             * only an actor standing ON the wall row triggers. */
            var bRow = buildingBlockPos(map, uch, ux, uy).row;
            if (bRow !== 0 && bRow !== 1) continue;
            overhang = (bRow === 0);
          } else if (OUTDOOR_UPPER[uch]) {
            /* Solid decor tile: lamp, crate, dock, sign, flower
             * bed, stone, shrine, fence, table, stove, rack, chest. */
          } else continue;
          var tsx = ux * TILE - cam.x, tsy = uy * TILE - cam.y;
          /* Roof overhang band (spire, bell cote) reaches 13px
           * above the roof tile; other tall tiles paint inside
           * their own tile only. */
          var bandTop = overhang ? tsy - 13 : tsy;
          var hit = false;
          for (var ai = 0; ai < upActors.length && !hit; ai++) {
            var a = upActors[ai];
            /* Row rule: the actor must stand on the tile row, or
             * (roofs only) one row north under the overhang. An
             * actor south of the tile is in front of it and keeps
             * their head over it, so their row never triggers. */
            if (a.row !== uy && !(overhang && a.row === uy - 1)) continue;
            if (a.x1 <= tsx || a.x0 >= tsx + TILE) continue;
            if (a.y1 <= bandTop || a.y0 >= tsy + TILE) continue;
            hit = true;
          }
          if (hit) { drawTile(ctx, uch, tsx, tsy, state.mapId, ux, uy, map); }
        }
      }
    })();

    // V6 LABEL LAYER: moved below, after the day/night tint (see
    // V26 note there). Labels used to draw here, before the tint,
    // so the evening dusk gradient dimmed the pills and text along
    // with the world. They still draw in one pass after every
    // actor sprite, so a later-drawn sprite can never paint over
    // an earlier wild label. A label hidden by the keep-out pass
    // (V26) is skipped at draw time.

    // V11 EVENING LIGHTS: warm glow around every lit window and
    // lamp. Saltquay wall tiles already carry lit windows in the
    // art, so the glow is a soft halo, never a flat rect on the
    // roof. On other maps the old generic rect survives, but only
    // on wall-row tiles: the old code painted a yellow square on
    // every building tile, roofs included. Skipped inside houses:
    // the interior tiles already carry lit windows and fire.
    if (PERIODS[state.period].lights && !INTERIOR_MAPS[state.mapId]) {
      ctx.save();
      // V18: glow takes an alpha multiplier so lamps can flicker.
      var glow = function (cx, cy, r, aMul) {
        var a = (typeof aMul === 'number') ? aMul : 1;
        var g = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
        g.addColorStop(0, 'rgba(255,205,100,' + (0.30 * a).toFixed(3) + ')');
        g.addColorStop(0.55, 'rgba(255,190,80,' + (0.12 * a).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(255,190,80,0)');
        ctx.fillStyle = g;
        ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      };
      for (var ly = y0; ly <= y1; ly++) {
        for (var lx = x0; lx <= x1; lx++) {
          var lch = tileAt(map, lx, ly);
          if (lch === 'L') {
            // V18: per-lamp glow radius by hash, and a slow flicker
            // phased by hash so lamps do not pulse in lockstep.
            // Evening only, like the rest of this pass.
            var lampH = tileHash(lx, ly);
            var lampR = 14 + (lampH % 3) * 2 + Math.sin((state.lastT || 0) / 900 + lampH) * 1.5;
            var flick = 0.85 + 0.10 * Math.sin((state.lastT || 0) / 650 + lampH * 1.7) + 0.05 * Math.sin((state.lastT || 0) / 173 + lampH * 3.1);
            glow(lx * TILE - cam.x + 8, ly * TILE - cam.y + 6, lampR, flick);
            ctx.fillStyle = 'rgba(255,220,140,' + (0.8 * flick).toFixed(3) + ')';
            ctx.fillRect(lx * TILE - cam.x + 7, ly * TILE - cam.y + 5, 2, 2);
          } else if (lch === 'H' || lch === 'G' || lch === 'B' || lch === 'M') {
            var lbp = buildingBlockPos(map, lch, lx, ly);
            if (lbp.row === 1 && lbp.col === 2) {
              glow(lx * TILE - cam.x + 8, ly * TILE - cam.y + 8, 14 + (tileHash(lx, ly) % 3));
            }
            // Saltquay market stall posts carry a hanging lantern.
            if (state.mapId === 'saltquay' && lch === 'M' && lbp.row === 1 && (lbp.col === 0 || lbp.col === 3)) {
              glow(lx * TILE - cam.x + 8, ly * TILE - cam.y + 5, 12);
            }
            /* V24 D7: lit window glass on the generic buildings
             * sheet. Only the window column (col 2, buildings cell
             * 10) gets glass, at the cell glass rect x5-10, y6-9,
             * warm yellow (255,205,100). Evening only, since this
             * pass only runs when the period has lights on, so the
             * window stays dark by day and matches the lit Saltquay
             * windows at evening. The old 4x5 rect painted a yellow
             * smudge on every wall-row tile, doors and timber
             * included. */
            if (state.mapId !== 'saltquay' && lbp.row === 1 && lbp.col === 2) {
              ctx.fillStyle = 'rgba(255,205,100,0.95)';
              ctx.fillRect(lx * TILE - cam.x + 5, ly * TILE - cam.y + 6, 6, 4);
            }
          }
        }
      }
      ctx.restore();
    }

    /* V24 D11: Saltquay lit windows go dark at night. The lit glass
     * is baked into tile_sq_walls.png, so it glows in every period
     * even though the period spec says lights off at night. Paint a
     * dark night-glass rect over the window column (wall row, col 2)
     * at night only, before the night tint, so the window reads
     * dark like the other towns. Evening is untouched: the lights
     * pass above still glows and the baked glass still shows. */
    if (state.period === 'night' && state.mapId === 'saltquay') {
      ctx.save();
      for (var ny = y0; ny <= y1; ny++) {
        for (var nx = x0; nx <= x1; nx++) {
          var nch = tileAt(map, nx, ny);
          if (nch === 'H' || nch === 'G' || nch === 'B') {
            var nbp = buildingBlockPos(map, nch, nx, ny);
            if (nbp.row === 1 && nbp.col === 2) {
              var ng = ctx.createLinearGradient(0, ny * TILE - cam.y + 5, 0, ny * TILE - cam.y + 11);
              ng.addColorStop(0, '#2a3550');
              ng.addColorStop(1, '#161d30');
              ctx.fillStyle = ng;
              ctx.fillRect(nx * TILE - cam.x + 4, ny * TILE - cam.y + 5, 8, 6);
              ctx.fillStyle = 'rgba(180,200,255,0.30)';
              ctx.fillRect(nx * TILE - cam.x + 4, ny * TILE - cam.y + 5, 8, 1);
              ctx.fillStyle = 'rgba(220,230,255,0.55)';
              ctx.fillRect(nx * TILE - cam.x + 5, ny * TILE - cam.y + 6, 1, 1);
            }
          }
        }
      }
      ctx.restore();
    }

    // Day and night tint over the whole overworld. Evening is a
    // dusk gradient, not a flat wash: violet sky darkening toward
    // the top of the screen, warm horizon light along the bottom,
    // so the town reads as dusk instead of a dimmed day.
    // V11 HOUSES: interiors stay warm whatever the hour outside.
    // A soft lamp wash plus a glow at the fireplace or stove, never
    // the outdoor dusk or night tint, so the room reads as lit.
    if (INTERIOR_MAPS[state.mapId]) {
      ctx.save();
      for (var iy = y0; iy <= y1; iy++) {
        for (var ix = x0; ix <= x1; ix++) {
          var ich = tileAt(map, ix, iy);
          if (ich === 'F' || ich === 'K') {
            var icx = ix * TILE - cam.x + 8, icy = iy * TILE - cam.y + 8;
            var flameT = state.lastT || 0;
            var iR = 22 + 2 * Math.sin(flameT / 500 + ix * 1.7);
            var ig = ctx.createRadialGradient(icx, icy, 1, icx, icy, iR);
            ig.addColorStop(0, 'rgba(255,190,90,0.28)');
            ig.addColorStop(0.6, 'rgba(255,170,70,0.10)');
            ig.addColorStop(1, 'rgba(255,170,70,0)');
            ctx.fillStyle = ig;
            ctx.fillRect(icx - iR, icy - iR, iR * 2, iR * 2);
            var fl = 1 + 0.25 * Math.sin(flameT / 90 + ix) + 0.12 * Math.sin(flameT / 47 + iy * 2.3);
            ctx.fillStyle = 'rgba(255,120,30,0.85)';
            ctx.beginPath(); ctx.arc(icx, icy + 1, 4 * fl, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = 'rgba(255,210,90,0.95)';
            ctx.beginPath(); ctx.arc(icx, icy, 2.5 * fl, 0, Math.PI * 2); ctx.fill();
            for (var ei = 0; ei < 3; ei++) {
              var eAge = ((flameT / 700 + ei * 0.33 + ix * 0.11) % 1);
              ctx.fillStyle = 'rgba(255,200,90,' + (0.8 * (1 - eAge)).toFixed(3) + ')';
              ctx.fillRect(icx - 2 + ei * 2 + Math.sin(flameT / 300 + ei) * 1, icy - 4 - eAge * 9, 1, 1);
            }
          }
          // V18: interior evening windows glow warm. Evening only,
          // inside the interior warm pass, never the outdoor glow.
          if (ich === 'W' && state.period === 'evening') {
            var wcx = ix * TILE - cam.x + 8, wcy = iy * TILE - cam.y + 8;
            var wr = 12 + 2 * Math.sin((state.lastT || 0) / 1100 + ix);
            var wg = ctx.createRadialGradient(wcx, wcy, 1, wcx, wcy, wr);
            wg.addColorStop(0, 'rgba(255,205,100,0.30)');
            wg.addColorStop(0.6, 'rgba(255,190,80,0.12)');
            wg.addColorStop(1, 'rgba(255,190,80,0)');
            ctx.fillStyle = wg;
            ctx.fillRect(wcx - wr, wcy - wr, wr * 2, wr * 2);
          }
        }
      }
      ctx.fillStyle = 'rgba(255,180,90,0.07)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.restore();
    } else if (state.period === 'evening') {
      /* V22 EVENING TINT: stronger again (top 0.72, mid 0.52,
       * horizon 0.38). The V15 gradient measured only a 23
       * percent luminance drop against day at the Saltquay harbor
       * (110 to 85), so evening still read as day at a glance.
       * The sky darkens hardest and the horizon stays warm, so
       * the town reads as dusk while the sprites keep their
       * light.
       * V26: stronger still (top 0.80, mid 0.62, horizon 0.45).
       * The v25 build measured evening at mean luminance 75-78
       * against day 105-110, only a 30 percent drop, and the
       * carry-forward nit still read "barely visible". The
       * gradient stops rise but the warm horizon stays, so the
       * town reads as dusk at a glance without going night-dark,
       * and the sprites keep their light. Labels are drawn after
       * the tint (V26 label layer below), so the header pill and
       * the name pills stay crisp. */
      /* V32: stops eased back (0.62/0.45/0.28). The V26 stops crushed
       * Saltquay floors to mud at evening; dusk still reads at a glance. */
      /* V132 FIXES (item 1): the V32 stops still crushed Saltquay
       * floors (freeroam-b: water flat lavender grey, sand muddy
       * brown, planks unreadable). Stops ease to 0.38/0.26/0.14
       * with the lighter flat tint above, so dusk reads at a
       * glance while water stays blue and sand stays pale. Night
       * keeps its own stronger gradient, so night stays darkest. */
      var duskMix = periodTintBlend(state.lastT || 0).eveningMix;
      ctx.fillStyle = periodTintBlend(state.lastT || 0).flat;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      var dusk = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      dusk.addColorStop(0, 'rgba(16,16,58,' + (0.38 * duskMix).toFixed(3) + ')');
      dusk.addColorStop(0.55, 'rgba(40,26,74,' + (0.26 * duskMix).toFixed(3) + ')');
      dusk.addColorStop(1, 'rgba(255,130,55,' + (0.14 * duskMix).toFixed(3) + ')');
      ctx.fillStyle = dusk;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    } else if (state.period === 'night') {
      /* V76 NIGHT TINT (F-01): night gets its own darkening pass
       * like evening, all navy, darkest at the top of the screen,
       * fading toward the bottom so sprites stay legible. The flat
       * tint alone (even at 0.62) left bright snow reading as day;
       * the gradient on top pushes night below evening on every
       * outdoor map. nightMix fades the gradient in and out during
       * a period blend exactly the way eveningMix fades dusk, so a
       * dusk to night change blends instead of snapping. Evening,
       * morning and day are untouched: this branch runs at night
       * only, and interiors never reach it (interior branch above). */
      var nightBlend = periodTintBlend(state.lastT || 0);
      ctx.fillStyle = nightBlend.flat;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      var nightMix = nightBlend.nightMix;
      var nightGrad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      /* V94 M6: gradient eased back with the flat tint (was
       * 0.30/0.20/0.10), so night is a notch brighter overall. */
      nightGrad.addColorStop(0, 'rgba(6,8,30,' + (0.22 * nightMix).toFixed(3) + ')');
      nightGrad.addColorStop(0.55, 'rgba(10,12,44,' + (0.15 * nightMix).toFixed(3) + ')');
      nightGrad.addColorStop(1, 'rgba(14,16,50,' + (0.07 * nightMix).toFixed(3) + ')');
      ctx.fillStyle = nightGrad;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    } else {
      var blend = periodTintBlend(state.lastT || 0);
      ctx.fillStyle = blend.flat;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    /* V94 M6 NIGHT LIGHT: after the tint, a warm pool around the
     * player and every lamp post, so sprites separate from the
     * darkened ground. The player pool is wide (56 px) and soft;
     * lamp pools match the Dreamrest/Saltquay lamp treatment
     * (20 px). Dreamrest already paints lamp pools in every
     * period and Saltquay paints its own at night, so this pass
     * skips lamp tiles on those two maps and never doubles them.
     * Interiors never reach this branch (interior branch above). */
    if (state.period === 'night' && !INTERIOR_MAPS[state.mapId]) {
      ctx.save();
      var pcx = state.player.px - cam.x + 8, pcy = state.player.py - cam.y + 8;
      var pR = 56;
      var pg = ctx.createRadialGradient(pcx, pcy, 1, pcx, pcy, pR);
      pg.addColorStop(0, 'rgba(255,210,130,0.20)');
      pg.addColorStop(0.55, 'rgba(255,195,110,0.09)');
      pg.addColorStop(1, 'rgba(255,195,110,0)');
      ctx.fillStyle = pg;
      ctx.fillRect(pcx - pR, pcy - pR, pR * 2, pR * 2);
      if (state.mapId !== 'dreamrest' && state.mapId !== 'saltquay') {
        for (var nly = y0; nly <= y1; nly++) {
          for (var nlx = x0; nlx <= x1; nlx++) {
            if (tileAt(map, nlx, nly) !== 'L') continue;
            var ncx = nlx * TILE - cam.x + 8, ncy = nly * TILE - cam.y + 6;
            var nR = 20;
            var ng = ctx.createRadialGradient(ncx, ncy, 1, ncx, ncy, nR);
            ng.addColorStop(0, 'rgba(255,205,100,0.24)');
            ng.addColorStop(0.6, 'rgba(255,190,80,0.09)');
            ng.addColorStop(1, 'rgba(255,190,80,0)');
            ctx.fillStyle = ng;
            ctx.fillRect(ncx - nR, ncy - nR, nR * 2, nR * 2);
          }
        }
      }
      ctx.restore();
    }
    /* V42 MAPS: Dreamrest morning is cold, not Gatehollow morning
     * again. A blue wash plus a white snow glare at the top sets the
     * snow town apart in every period. Lamp posts cast a warm pool
     * on the snow around them in every period, not only at evening. */
    if (state.mapId === 'dreamrest' && !INTERIOR_MAPS[state.mapId]) {
      ctx.save();
      ctx.fillStyle = 'rgba(120,170,235,0.10)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      /* V76 NIGHT (F-01): no white snow glare at night. The glare
       * is daylight on snow; at night it lifts the top strip back
       * toward day and fights the night tint. The blue wash and the
       * lamp pools below stay, so Dreamrest keeps its cold blue
       * night identity. Evening, morning and day are untouched. */
      if (state.period !== 'night') {
        var glare = ctx.createLinearGradient(0, 0, 0, 48);
        glare.addColorStop(0, 'rgba(255,255,255,0.10)');
        glare.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = glare;
        ctx.fillRect(0, 0, VIEW_W, 48);
      }
      for (var dly = y0; dly <= y1; dly++) {
        for (var dlx = x0; dlx <= x1; dlx++) {
          if (tileAt(map, dlx, dly) !== 'L') continue;
          var dcx = dlx * TILE - cam.x + 8, dcy = dly * TILE - cam.y + 6;
          var dg = ctx.createRadialGradient(dcx, dcy, 1, dcx, dcy, 20);
          dg.addColorStop(0, 'rgba(255,205,100,0.20)');
          dg.addColorStop(0.6, 'rgba(255,190,80,0.08)');
          dg.addColorStop(1, 'rgba(255,190,80,0)');
          ctx.fillStyle = dg;
          ctx.fillRect(dcx - 20, dcy - 20, 40, 40);
        }
      }
      ctx.restore();
    }

    /* V57 SALTQUAY NIGHT: Dreamrest night reads as night because
     * the block above paints a blue wash and warm lamp pools on the
     * snow after the tint, in every period. Saltquay night had
     * nothing after the tint, so its water, grass and cobbles stayed
     * nearly day-bright and its lamps threw no light. This mirrors
     * the Dreamrest treatment for Saltquay at night only: a deeper
     * night wash plus a warm glow pool around every lamp post,
     * painted after the tint so the pools survive it. Evening is
     * untouched: the lights pass already glows there. Windows stay
     * dark at night per the V24 D11 pass above.
     * V58 NIGHT-BLUE: the V57 wash (10,10,40,0.18) left Saltquay
     * night reading neutral grey (B-R -0.4 whole canvas, -6.4 on
     * the field) while Dreamrest under the same tint is +26.5,
     * because Saltquay's warm stone eats the navy wash. The wash
     * is now a stronger steel blue (35,75,175,0.22), which reads
     * blue on the warm palette without touching Dreamrest. */
    if (state.mapId === 'saltquay' && state.period === 'night' && !INTERIOR_MAPS[state.mapId]) {
      ctx.save();
      ctx.fillStyle = 'rgba(35,75,175,0.22)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      for (var sly = y0; sly <= y1; sly++) {
        for (var slx = x0; slx <= x1; slx++) {
          if (tileAt(map, slx, sly) !== 'L') continue;
          var scx = slx * TILE - cam.x + 8, scy = sly * TILE - cam.y + 6;
          var sR = 20;
          var sg = ctx.createRadialGradient(scx, scy, 1, scx, scy, sR);
          sg.addColorStop(0, 'rgba(255,205,100,0.26)');
          sg.addColorStop(0.6, 'rgba(255,190,80,0.10)');
          sg.addColorStop(1, 'rgba(255,190,80,0)');
          ctx.fillStyle = sg;
          ctx.fillRect(scx - sR, scy - sR, sR * 2, sR * 2);
          ctx.fillStyle = 'rgba(255,220,140,0.85)';
          ctx.fillRect(scx - 1, scy - 1, 2, 2);
        }
      }
      ctx.restore();
    }

    /* V24 D7-FIX: lit window glass redrawn AFTER the dusk tint.
     * The pre-tint rect above is crushed by the 0.72-alpha dusk
     * gradient (measured taupe [109,87,78] at the window), so the
     * same rect is painted again here, after the tint, the way the
     * labels are drawn after the tint. Evening only, generic
     * buildings only (never Saltquay, its baked glass stays),
     * window column only, same glass rect x5-10, y6-9, same warm
     * yellow (255,205,100). The dusk gradient itself and the
     * night pass are untouched. */
    if (state.period === 'evening' && !INTERIOR_MAPS[state.mapId] && state.mapId !== 'saltquay') {
      ctx.save();
      for (var wy = y0; wy <= y1; wy++) {
        for (var wx = x0; wx <= x1; wx++) {
          var wch = tileAt(map, wx, wy);
          if (wch === 'H' || wch === 'G' || wch === 'B' || wch === 'M') {
            var wbp = buildingBlockPos(map, wch, wx, wy);
            if (wbp.row === 1 && wbp.col === 2) {
              ctx.fillStyle = 'rgba(255,205,100,0.95)';
              ctx.fillRect(wx * TILE - cam.x + 5, wy * TILE - cam.y + 6, 6, 4);
            }
          }
        }
      }
      ctx.restore();
    }

    // V32: Saltquay windows get the same post-tint warm glass the
    // generic maps got in V24 D7, using the night-glass rect
    // (x+4, y+5, 8x6). The baked glass is crushed by dusk otherwise.
    if (state.period === 'evening' && state.mapId === 'saltquay') {
      ctx.save();
      for (var qy = y0; qy <= y1; qy++) {
        for (var qx = x0; qx <= x1; qx++) {
          var qch = tileAt(map, qx, qy);
          if (qch === 'H' || qch === 'G' || qch === 'B') {
            var qbp = buildingBlockPos(map, qch, qx, qy);
            if (qbp.row === 1 && qbp.col === 2) {
              ctx.fillStyle = 'rgba(255,205,100,0.95)';
              ctx.fillRect(qx * TILE - cam.x + 4, qy * TILE - cam.y + 5, 8, 6);
            }
          }
        }
      }
      ctx.restore();
    }

    // V6 LABEL LAYER (V26): wild labels draw here, after the
    // day/night tint and after every actor sprite, in one pass, so
    // a later-drawn sprite can never paint over an earlier wild
    // label and the dusk/night tint can never wash the pills out.
    // The road run proved the sprite need: the Goblin below the
    // Ghoul is Y-sorted after it, so its sprite covered the
    // "Ghoul Lv5" label. Actor order and sprite drawing are
    // unchanged, only the label layer sits on top. Label positions
    // come from the keep-out pass above: header clear, edge
    // clamped, hint clear, stacked labels staggered. The dark
    // backing pill stays behind every label. A label the keep-out
    // pass hid (V26, no clear slot) is skipped, never drawn.
    // V33: the pill is near-opaque with a gold edge, and a short
    // gold stem joins it to its sprite when it sits straight above
    // or below, so it reads as attached, not floating.
    labelRects.forEach(function (lr) {
      if (lr.hidden) { return; }
      // V44 DRAW CLAMP: placement already clamps, but the drawn pill
      // is the last word. Pill runs lr.x - PILL_PAD to
      // lr.x + lr.w + PILL_PAD, so keep its left edge at or right
      // of x18 and its right edge at or left of x236 (V84 F-84-04);
      // it can never touch the frame strips.
      // V55 OVERWORLD: snap the drawn x and top to whole pixels
      // as the last step, so no fractional coordinate survives
      // from any path (placement, fallback or repair sweep).
      lr.x = Math.round(lr.x);
      lr.top = Math.round(lr.top);
      if (lr.x < PILL_LEFT_MIN) { lr.x = PILL_LEFT_MIN; }
      if (lr.x + lr.w + PILL_PAD > PILL_RIGHT_MAX) { lr.x = Math.floor(PILL_RIGHT_MAX - PILL_PAD - lr.w); }
      if (lr.x < PILL_LEFT_MIN) { lr.x = PILL_LEFT_MIN; }
      // V57 DRAW BACKSTOP: placement already clamps the top, but
      // the drawn pill is the last word, the same as the x clamp
      // above. Keep the pill inside the frame strips, and never draw
      // it across open water or a roof: the x clamp above can shift
      // a placed pill sideways after the keep-out pass ran, so the
      // water and roof checks run again here on the final rect. A
      // pill that fails here is skipped, never drawn floating over
      // a pond or clipped by the frame.
      if (lr.top < LABEL_TOP_MIN) { lr.top = LABEL_TOP_MIN; }
      if (lr.top > LABEL_TOP_MAX) { lr.top = LABEL_TOP_MAX; }
      /* V116 F-A8 DRAW BACKSTOP: the x clamp above can push a pill
       * off its sprite at the screen edges, so after clamping, if
       * the pill center is still more than 12px from the rendered
       * sprite's drawn center (sx + 8), draw nothing at all. A
       * label that cannot stay on its sprite hides, even here.
       * This is the same 12px rule the placement guard enforces,
       * re-checked after clamping, so no code path can paint a
       * detached pill.
       * V132 FIXES (item 4, resume #3): same pinned-pill carve-out
       * as the placement guard above. A pill pinned at the viewport
       * clamp with its sprite center inside the pill span is
       * attached, not detached, and draws; anything else still
       * hides here.
       * V142 FIXES: the center here used to add PILL_PAD (lr.x +
       * lr.w / 2 + PILL_PAD), 3px stricter than the placement
       * guard on right-shifted pills, so a pill placement accepted
       * (center-off 9..12) was hidden at draw time: the D3
       * reproduction hid Whelp Lv6 placed at above shift +12
       * (center-off 11.67) because the draw check read 14.67.
       * The draw check now uses the same plain center as the
       * placement guard, as its comment always claimed. */
      var v132DrawPinned = (lr.x <= PILL_LEFT_MIN) || (lr.x >= Math.floor(PILL_RIGHT_MAX - PILL_PAD - lr.w));
      var v132DrawSpriteInPill = (lr.sx + 8 >= lr.x - PILL_PAD) && (lr.sx + 8 <= lr.x + lr.w + PILL_PAD);
      if (Math.abs((lr.x + lr.w / 2) - (lr.sx + 8)) > 12 && !(v132DrawPinned && v132DrawSpriteInPill)) { lr.hidden = true; return; }
      if (pillHitsWater(lr.x, lr.top, lr.w) || pillHitsRoof(lr.x, lr.top, lr.w)) { return; }
      /* V116 F-A8: the band leader cap is gone with the band shelf
       * above. No band pills exist any more, so no leader can ever
       * paint. */
      ctx.save();
      ctx.textBaseline = 'top';
      ctx.font = '8px monospace';
      // V33 STEM: a 1px gold stem joins the pill to its own sprite
      // when the pill sits straight above or below it and the gap
      // is short, so the label reads as attached, not floating.
      // Placement is untouched: the stem only draws, it never moves
      // a label, and a far-pushed label gets no stem.
      var stemX = Math.round(lr.x + lr.w / 2);
      /* V132 FIXES (item 4, resume #3): a viewport-pinned pill's
       * center sits off its sprite, so the stem would draw nowhere
       * (stemX outside the sprite span). When the sprite center
       * lies inside the pill span, drop the stem from the sprite
       * center instead, so the pill still reads as attached to its
       * creature. */
      if ((stemX < lr.sx - 8 || stemX > lr.sx + 24) && (lr.sx + 8 >= lr.x - PILL_PAD && lr.sx + 8 <= lr.x + lr.w + PILL_PAD)) { stemX = lr.sx + 8; }
      var sTop = lr.sy - 18, sBot = lr.sy + 14;
      if (stemX >= lr.sx - 8 && stemX <= lr.sx + 24) {
        ctx.fillStyle = 'rgba(217,164,65,0.9)';
        if (lr.top + 9 < sTop && sTop - (lr.top + 9) <= 14) {
          // V91 D2: 2px stem, so the anchor reads at play scale.
          ctx.fillRect(stemX - 1, lr.top + 9, 2, sTop - (lr.top + 9));
        } else if (lr.top > sBot && lr.top - sBot <= 14) {
          ctx.fillRect(stemX - 1, sBot, 2, lr.top - sBot);
        }
      }
      /* V116 F-A8: the side stem is gone with the side slots
       * above. No side pills exist any more. */
      /* V116 F-A8: the band leader is gone with the band shelf
       * above. No band pills exist any more. */
      // V91 D2: the wild label is a small parchment nameplate now,
      // not a floating black bar: cream fill, navy ink, gold edge,
      // the same parchment and gold the Grimoire cards use. Rect,
      // text, placement, shelf gate and leader cap are untouched.
      ctx.fillStyle = 'rgba(242,232,200,0.95)';
      ctx.fillRect(lr.x - PILL_PAD, lr.top - 1, lr.w + 2 * PILL_PAD, 10);
      ctx.strokeStyle = 'rgba(217,164,65,0.95)';
      ctx.lineWidth = 1;
      ctx.strokeRect(lr.x - PILL_PAD + 0.5, lr.top - 0.5, lr.w + 2 * PILL_PAD - 1, 9);
      ctx.fillStyle = '#1a1a2e';
      ctx.fillText(lr.text, lr.x, lr.top);
      ctx.restore();
    });

    // ov3 frame overlay, after the map, actors and tint. The
    // frame art is RGB with no alpha, so only its outer edge
    // strips are drawn as a border; the center of the image is
    // never drawn over the view. Drawn before the location label
    // so the label stays on top.
    var frameImg = ov3Image('ov3_ow_frame.png');
    if (ov3Ready(frameImg)) {
      ctx.drawImage(frameImg, 0, 0, 512, 16, 0, 0, VIEW_W, 8);
      ctx.drawImage(frameImg, 0, 368, 512, 16, 0, VIEW_H - 8, VIEW_W, 8);
      ctx.drawImage(frameImg, 0, 16, 16, 352, 0, 8, 8, VIEW_H - 16);
      ctx.drawImage(frameImg, 496, 16, 16, 352, VIEW_W - 8, 8, 8, VIEW_H - 16);
    }

    // V42 MAPS: the location label lives in the DOM bar above the
    // canvas now, not as a pill over the top tile row.
    setLocationHeader();

    if (state.mode === 'menu') drawMenu(ctx);
    if (state.mode === 'grimoire') drawGrimoire(ctx);
    if (state.mode === 'equipment') drawEquipment(ctx);
    if (state.mode === 'realmmap') drawRealmMap(ctx);
    if ((state.mode === 'dialogue' || state.mode === 'submenu') && state.dialogue) {
      var d = state.dialogue;
      if (state.mode === 'dialogue' || state.mode === 'submenu') {
        if (d.shown < d.lines[d.index].length) d.shown = Math.min(d.lines[d.index].length, d.shown + 1);
      }
      drawTextBox(ctx, d.lines, d.index, d.shown);
    }
    // V42 MAPS: the enter prompt and the road walk hints live in the
    // DOM bar below the bottom canvas now, never over the playfield.
    if (state.mode === 'field') {
      var enterDoor = facingEnterableDoor();
      state._enterPrompt = enterDoor ? enterDoor.name : null;
      if (enterDoor) {
        var enterText = (enterDoor.name === 'Home')
          ? 'Walk in to enter Home'
          : 'Walk in to enter the ' + enterDoor.name;
        setFieldHint(enterText);
      } else {
        // V82 E-30: proximity prompt for whatever A answers in front.
        setFieldHint(facingInteractHint());
      }
    }
    // V83 SHOP-FIX HINT PILL: the pill is a DOM bar under the canvas,
    // so it stayed visible over the pause menu the same way it stayed
    // over the party screen. Clear it while a menu is open; the field
    // branch above re-sets it on return to the field.
    // V112 F-01: a wild battle runs in battle mode with the overworld
    // loop still rendering, so the last field hint froze on screen
    // for the whole battle. Clear it in battle mode too; the field
    // branch re-sets it when the battle ends.
    if (state.mode === 'menu' || state.mode === 'submenu' || state.mode === 'battle') {
      setFieldHint('');
    }
    if (state.roadWalk && state.mode === 'roadwalk') {
      setFieldHint('Auto walk. Press A to skip.');
    }
    if (dialogueAAdvance()) {
      setFieldHint('Press A, B, or tap to continue.');
    }
    if (state.roadWalk && state.mode === 'dialogue' && state.dialogue) {
      /* V107 B-ADVANCE: a waypoint caption is plain text, so B
       * continues it now. The walk skip itself stays on A. */
      setFieldHint('Auto walk. Press B to continue.');
    }
    if (state.mode === 'transition' && state._mapTrans) {
      var trP = Math.min(1, (Date.now() - state._mapTrans.start) / 250);
      ctx.fillStyle = 'rgba(0,0,0,' + (trP * trP).toFixed(3) + ')';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    } else if (state._mapFadeIn) {
      var fiP = Math.min(1, (Date.now() - state._mapFadeIn) / FADE_IN_MS);
      if (fiP < 1) {
        ctx.fillStyle = 'rgba(0,0,0,' + (1 - fiP).toFixed(3) + ')';
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      } else { state._mapFadeIn = 0; }
    }
  }

  function loop(t) {
    if (!state.running) return;
    loopFrame++; /* V203 tap guard clock */
    // V94 W8: the dt clamp rises from 100ms to 250ms, so a long frame
    // no longer makes game time run slower than wall time. The update
    // then runs in ~16ms substeps, so a long frame advances the step
    // by real elapsed time and chains into the next step instead of
    // stretching one step. The render still runs once per frame.
    var dt = state.lastT ? Math.min(250, t - state.lastT) : 16;
    state.lastT = t;
    /* ROUND 2 BUG A: the gate seal trigger is deferred, never fired
     * synchronously from inside start() during a screen transition.
     * start() only sets gateSealPending. The first loop tick runs
     * after engine setScreen('overworld') has fully returned, so the
     * overworld screen is established and running when the trigger
     * fires and hands off to the story screen. If the hand off stops
     * the overworld, this tick ends here and nothing draws over it.
     * If the loop never ticks, the pending flag stays set and the
     * player can still fire the seal on foot at the south exit. */
    if (state.periodAuto) {
      var nowMs = Date.now();
      if (!state._periodCheckT || nowMs - state._periodCheckT > 5000) { state._periodCheckT = nowMs; updatePeriod(); }
    }
    /* V91 W1: the seal chain plays on the road, never in the home
     * town. The flag is consumed only on the road, on the first
     * tick where the field is showing and the map fade-in has
     * finished, so the player is standing on the road (with
     * control) before the chain takes over. The overworld is the
     * road by then, so any chain end, including a lost gauntlet
     * battle, lands on the road instead of back in Gatehollow.
     * A pending flag seen in the home town (grad-arc auto-fire, or
     * a south exit taken before the tick ran) seals the gate and
     * walks the player out through the plain south transition
     * instead, leaving the flag set for the road landing. A pending
     * flag seen mid-transition, mid-fade-in, or on the road in any
     * other mode waits: a menu opened during the fade-in must not
     * clear it. Any other pending flag is stale and cleared. */
    if (state.gateSealPending) {
      if (state.mapId === 'road' && state.mode === 'field' && !state._mapFadeIn) {
        state.gateSealPending = false;
        var sealHandedOff = storyTrigger('gateSeals', {});
        /* FIX BATCH B3, same as the old tryExit fallback: when the
         * trigger did not hand off to the engine story screen, the
         * standalone cinematic owns the seal, and it loads the road
         * and starts the pilgrim road walk when it finishes. */
        if (sealHandedOff !== 'engine') { startCinematic('gateSeal'); }
      } else if (state.mapId === 'road' || state.mode === 'transition' ||
          state.mode === 'realmmap' || state.mode === 'realmloading') {
        /* On the road (or mid-transition to it) but not yet standing
         * in the field with the fade-in done: wait for the landing. */
      } else if (isHomeTown(state.mapId) && state.mode === 'field' && FED13.state.flags && !FED13.state.flags.gateSealed && !state.gateSealed) {
        state.gateSealed = true;
        FED13.state.flags.gateSealed = true;
        FED13.state.flags.gateSealSeen = true;
        var homeExit = (MAPS[state.mapId] && MAPS[state.mapId].exits && MAPS[state.mapId].exits.south) || null;
        if (homeExit) { beginMapTransition(homeExit.to, homeExit); }
        else { state.gateSealPending = false; storyTrigger('gateSeals', {}); }
      } else {
        state.gateSealPending = false;
      }
      if (!state.running) return;
    }
    /* V52 L3: the deferred trial-win heal cue. Fires on the first
     * loop tick where the field is actually showing, so the line
     * lands as an overworld dialogue line after the grid closes,
     * never under a story scene or another dialogue. The engine
     * flag was already cleared in start(), so this speaks once. */
    if (state.trialHealCuePending && state.mode === 'field') {
      state.trialHealCuePending = false;
      openDialogue(['Your party was fully healed.']);
    }
    /* V73: the deferred roster-full story catch cue. Same shape as
     * the heal cue above: fires on the first loop tick where the
     * field is actually showing, so the two lines land as overworld
     * dialogue after the road chain ends, worded exactly like the
     * overworld catch path (onWildBattleEnd), never under a story
     * scene or another dialogue. The engine flag was already cleared
     * in start(), so this speaks once. */
    if (state.rosterFullCatchPending && state.mode === 'field') {
      var cueSpecies = state.rosterFullCatchPending;
      state.rosterFullCatchPending = false;
      openDialogue(['You caught the wild ' + cueSpecies + ' with a Snare Orb.', 'The Monster Bank roster is full at 500 Wildlife.']);
    }
    /* V90 F-87-T1: the gauntlet signpost. The flag is set on
     * Saltquay entry with an unfinished gauntlet (loadMap above)
     * and spoken here on the first loop tick where the field is
     * actually showing, so the line lands as an overworld
     * dialogue line after the arrival, never under a story scene
     * or another dialogue. The fire-time check re-reads the
     * current flags: if the gauntlet was won before this tick,
     * the flag clears without speaking. The line tells the
     * player the gauntlet waits back north and how to get it
     * back: walk north out of Saltquay, then come south again.
     * Dialogue only, no heal, no balance change. */
    if (state.gauntletSignpostPending && state.mode === 'field') {
      state.gauntletSignpostPending = false;
      var _gf = (FED13.state && FED13.state.flags) || {};
      if (_gf.roadGauntletStarted && !_gf.roadGauntletWon) {
        openDialogue(['The road gauntlet still waits to the north.', 'Walk north out of Saltquay, then come back south to face it.']);
      }
    }
    // V94 W8: substep the update in ~16ms slices, so a long frame
    // advances movement by real elapsed time. The render still runs
    // once per frame, after the substeps.
    var remaining = dt;
    while (remaining > 0) {
      var chunk = Math.min(remaining, 16);
      update(chunk);
      remaining -= chunk;
      if (!state.running) return;
    }
    /* V118 REALM MAP: the walker travel clock. Arrival finalizes
     * here, on the loop tick, never inside a draw call: day +1,
     * roamers move, bump opens the engagement box. */
    if (state.mode === 'realmmap') realmMapTick();
    render();
    // Redraw the overworld bottom view on every frame while the
    // overworld runs, not just on start(), so a grid VICTORY frame
    // repainted after the return is overwritten at once. Skipped
    // while a battle is active, so battles keep their own bottom.
    if (state.mode !== 'battle') { drawBottomView(); }
    state.raf = requestAnimationFrame(loop);
  }

  // V27, PART 2: the duplicate in-game cross pad is removed. The HTML
  // bar (#fed13-controls) is the single controller now, wired by
  // wireHtmlControls below. buildDpad is kept as a stub so any old call
  // site still just removes a leftover pad instead of building one.
  function buildDpad() {
    destroyDpad();
  }

  // V27, PART 2: wire the HTML bar as the single controller. Runs once.
  // Direction buttons hold to walk; A/B/X/START fire once on pointerdown.
  var htmlHold = null; // { dir, x, y, menuIndex, grimoireIndex, mode } for the current hold
  var keyHold = null; // V202: same snapshot for a fresh field keyboard direction press
  var htmlDirBtns = {}; // V58: direction action -> button element, for the visual-only .is-held class
  function wireHtmlControls() {
    if (state.htmlControlsWired || typeof document === 'undefined') return;
    var bar = document.getElementById('fed13-controls');
    if (!bar) return;
    var btns = bar.querySelectorAll('button[data-fed13-action]');
    if (!btns.length) return;
    state.htmlControlsWired = true;
    for (var i = 0; i < btns.length; i++) {
      (function (btn) {
        var action = btn.getAttribute('data-fed13-action');
        if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
          htmlDirBtns[action] = btn; // V58: remember the button for the .is-held visual
          btn.addEventListener('pointerdown', function (e) { htmlDirDown(action, e); });
          btn.addEventListener('pointerup', function (e) { htmlDirUp(action, e); });
          btn.addEventListener('pointerleave', function (e) { htmlDirUp(action, e); });
          btn.addEventListener('pointercancel', function (e) { htmlDirUp(action, e); });
          btn.addEventListener('lostpointercapture', function (e) { htmlDirUp(action, e); });
        } else {
          if (action === 'cancel') {
            // V107 B-ADVANCE: holding the B button runs, same as the
            // KeyB hold, but only when the press starts in the field.
            // This listener is registered before the press below, so
            // it reads the pre-press mode: a B tap that closes a
            // dialogue never arms run, so no run step follows the
            // close. The hold only sets the run flag, cleared on
            // release. In the field cancel is a no-op, so the button
            // is free to be the run button there.
            btn.addEventListener('pointerdown', function () { if (state.mode === 'field') { state.runHeld = true; } });
            ['pointerup', 'pointerleave', 'pointercancel', 'lostpointercapture'].forEach(function (ev) {
              btn.addEventListener(ev, function () { state.runHeld = false; });
            });
          }
          btn.addEventListener('pointerdown', function (e) { btn._fed13PtrPending = true; htmlActionDown(action, e); });
          /* V223: the release click follows pointerup within ms at
           * any hold length, so expire the pending flag shortly
           * after release. A drag-off release (no click on this
           * button) then cannot swallow a later click-only tap. */
          btn.addEventListener('pointerup', function () {
            setTimeout(function () { btn._fed13PtrPending = false; }, 500);
          });
          btn.addEventListener('pointercancel', function () { btn._fed13PtrPending = false; });
        }
        // Swallow the compatibility click that follows a pointer tap:
        // every button below fires on pointerdown only, so a click
        // must never act a second time. The old onclick attributes
        // are gone from index.html; this is the guard if one returns.
        // V221: action buttons (A/B/X/START) get a deduped click
        // fallback. A lost first pointerdown at title read as a
        // dead A tap with no second chance (play Dec 17).
        // V223: dedup is an unconsumed-pointer flag, not a 500ms
        // window from pointerdown. The window double-acted any
        // tap held over 500ms before release (play Dec 17 v222:
        // Realm opened then instantly fast-travelled, press
        // delta 2 at 585ms and 815ms spans). A click with no
        // handled pointerdown is still the tap; a click after a
        // handled pointerdown is swallowed at any hold length.
        // Direction buttons keep hold logic.
        btn.addEventListener('click', function (e) {
          e.preventDefault();
          if (action === 'up' || action === 'down' || action === 'left' || action === 'right') return;
          if (btn._fed13PtrPending) { btn._fed13PtrPending = false; return; }
          htmlActionDown(action, null);
        });
        btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      })(btns[i]);
    }
    // V59 DECK: the center system area shows the battle speed
    // (SPD 1x). Read-only mirror, refreshed twice a second, only
    // rewritten when the value changes.
    if (!state._deckSpeedTimer) {
      updateDeckSpeed();
      state._deckSpeedTimer = setInterval(updateDeckSpeed, 500);
    }
  }
  // V59 DECK: read the current battle speed without touching
  // battle1v1.js. Live battle state first, then the mirrored engine
  // option, then the stored speed. Never writes anything.
  function updateDeckSpeed() {
    if (typeof document === 'undefined') return;
    var el = document.getElementById('fed13-deck-speed');
    if (!el) return;
    var sp = 1;
    try {
      if (window.FED13 && window.FED13.battle1v1 && typeof window.FED13.battle1v1.getState === 'function') {
        var bs = window.FED13.battle1v1.getState();
        if (bs && typeof bs.speed === 'number') sp = bs.speed;
        else if (window.FED13 && window.FED13.state && typeof window.FED13.state.battleSpeed === 'number') sp = window.FED13.state.battleSpeed;
        else if (typeof localStorage !== 'undefined') {
          var raw0 = localStorage.getItem('fed13_battle_speed');
          if (raw0 !== null && !isNaN(Number(raw0))) sp = Number(raw0);
        }
      } else if (window.FED13 && window.FED13.state && typeof window.FED13.state.battleSpeed === 'number') {
        sp = window.FED13.state.battleSpeed;
      } else if (typeof localStorage !== 'undefined') {
        var raw = localStorage.getItem('fed13_battle_speed');
        if (raw !== null && !isNaN(Number(raw))) sp = Number(raw);
      }
    } catch (e) { /* keep last speed */ }
    var label = 'SPD ' + sp + 'x';
    if (el.textContent !== label) el.textContent = label;
  }
  // V27: one HTML direction press. While the overworld owns input,
  // pointerdown holds the direction (with a press order stamp) and the
  // player walks until release. While another screen owns input
  // (overworld stopped, or a wild battle overlaying it), the press is
  // a single tap through the engine routing, exactly as the old
  // onclick tap behaved, so grid and battle cursors still move.
  function htmlDirDown(dir, e) {
    if (e) e.preventDefault();
    if (state.running && state.mode !== 'battle') {
      stampHeld(dir);
      // V58: visual only. The held direction button stays depressed
      // for the whole hold; state.held / heldWhen / heldSeq untouched.
      if (htmlDirBtns[dir]) htmlDirBtns[dir].classList.add('is-held');
      htmlHold = { dir: dir, x: state.player.x, y: state.player.y,
        menuIndex: state.menuIndex, grimoireIndex: state.grimoireIndex, mode: state.mode,
        equipCat: state.equipCat, equipIndex: state.equipIndex,
        realmNode: state.realmNode, realmAnim: !!state.realmAnim,
        /* V135 FIX 1: the step in progress when the button went down,
         * so release can tell a step the hold caused from one already
         * running. See htmlDirUp. */
        moving: state.player.moving, toX: state.player.toX, toY: state.player.toY };
    } else if (window.FED13 && typeof window.FED13.press === 'function') {
      window.FED13.press(dir);
    }
  }
  // V27, TAP VS HOLD: a quick tap must step exactly once, a hold must
  // walk without stalling, and neither may double-step. The hold
  // already steps through state.held while the button is down, so on
  // release this checks whether anything moved during the hold: player
  // position, a step still in progress, a menu, Grimoire or Equipment
  // cursor move, or a mode change (battle, dialogue). If nothing moved, the
  // press was a tap and handlePress queues exactly one step (field)
  // or one cursor move (menu, Grimoire). If something moved, nothing
  // is queued, so a hold never adds a bonus step on release.
  function htmlDirUp(dir, e) {
    if (e) e.preventDefault();
    if (!htmlHold || htmlHold.dir !== dir) { clearHeldDir(dir); return; }
    var h = htmlHold; htmlHold = null;
    clearHeldDir(dir);
    /* V135 FIX 1: a step already in progress when the button went
     * down is not movement this hold caused. The old check counted
     * any moving flag at release as moved, so a tap landing in the
     * last ~30ms of a 150ms step was swallowed: no pressDir, no bump,
     * no auto-enter. The seg2 harbor bump lost exactly that race:
     * walk_to returns the moment the tile changes while the step
     * animation still runs, so the tap's release saw moving true and
     * queued nothing, and the player stood at the Harbor House door
     * doing nothing. Movement now counts only when the tile changed,
     * or a step is running toward a different tile than the one in
     * progress at press time, or a step started from idle during the
     * hold. A tap during a step queues exactly one step on release,
     * the same as a tap from idle. A hold that starts a step still
     * queues nothing extra. */
    var stepStillSame = state.player.moving && h.moving && state.player.toX === h.toX && state.player.toY === h.toY;
    var moved = (state.player.x !== h.x || state.player.y !== h.y ||
      (state.player.moving && !stepStillSame));
    /* V138 EQUIPMENT DOUBLE-STEP: the update latch steps the
     * Equipment cursor while the button is held, but this check
     * used to compare only menuIndex and grimoireIndex, so a latch
     * step in the Equipment browser looked like no movement and
     * release queued a second step through handlePress (delta 2
     * on every hold, and a skipped category when a tap straddled
     * a frame). Track equipCat and equipIndex here too. */
    var menuMoved = (state.menuIndex !== h.menuIndex || state.grimoireIndex !== h.grimoireIndex ||
      state.equipCat !== h.equipCat || state.equipIndex !== h.equipIndex);
    var modeChanged = (state.mode !== h.mode);
    /* V118 REALM MAP: a walker section started during the hold, or
     * a walker still travelling, counts as moved, so the release
     * never queues a bonus section on top of it. */
    var realmMoved = (state.realmNode !== h.realmNode) || !!state.realmAnim || !!h.realmAnim;
    if (!moved && !menuMoved && !modeChanged && !realmMoved) handlePress(dir);
  }
  // V27: A/B/X/START fire once, on pointerdown, for touch response.
  // The click swallow in wireHtmlControls stops the compatibility
  // click from firing a second action. This keeps the M4 result: one
  // tap, one action, no double-fire.
  function htmlActionDown(action, e) {
    if (e) e.preventDefault();
    if (window.FED13 && typeof window.FED13.press === 'function') window.FED13.press(action);
  }

  function destroyDpad() {
    if (state.dpadEl && state.dpadEl.parentNode) state.dpadEl.parentNode.removeChild(state.dpadEl);
    state.dpadEl = null;
    clearHeld(); // V27: destroying the pad drops held directions
  }

  // Public API.
  var overworld = {
    maps: MAPS,
    interiors: INTERIORS,
    interiorMaps: INTERIOR_MAPS,
    periods: PERIODS,
    menuItems: MENU_ITEMS,
    grimoireEntries: buildGrimoireEntries,
    state: state,

    init: function (canvasOrId, opts) {
      var canvas = typeof canvasOrId === 'string' ? document.getElementById(canvasOrId) : canvasOrId;
      if (!canvas) throw new Error('FED13.overworld.init: canvas not found');
      state.canvas = canvas;
      canvas.width = VIEW_W;
      canvas.height = VIEW_H;
      canvas.style.imageRendering = 'pixelated';
      /* V32 SCALE SNAP: same 384px snap as engine.js setupCanvases.
       * This hardcoded 448px used to override it on overworld entry,
       * and max-width then clamped it to 388px (uneven, 3px overflow). */
      canvas.style.width = (typeof window !== 'undefined' && window.innerWidth && window.innerWidth <= 430) ? '384px' : '512px';
      /* V32 mobile: height follows the rendered width (4:3), same
       * fix as engine.js setupCanvases. A pinned 336px stretched
       * the 256x192 surface ~21% taller on a 390px phone. */
      canvas.style.height = 'auto';
      canvas.style.aspectRatio = '4 / 3';
      canvas.style.maxWidth = '100%';
      state.ctx = canvas.getContext('2d');
      resolvePlayerSheets();
      loadImages();
      if (opts && opts.period) { state.period = opts.period; state.periodAuto = false; }
      /* V104 FIX 2: init() used to set state.mapId without clearing
       * the stale insideScene flag (loadMap clears it for non
       * interiors, overworld.js:3022-3026). No caller passes
       * opts.mapId today (engine.js:2483, battle1v1.js:3510 and
       * overworld.js:10227 all pass a canvas only), so this is a
       * no-op for every live path and only closes the residual. */
      if (opts && opts.mapId) { state.mapId = opts.mapId; if (!INTERIOR_MAPS[opts.mapId]) { state.insideScene = null; } }
      if (opts && typeof opts.autoPeriod === 'boolean') state.periodAuto = opts.autoPeriod;
      if (!state.keyHandler) {
        state.keyHandler = onKeyDown;
        state.keyUpHandler = onKeyUp;
        document.addEventListener('keydown', state.keyHandler);
        document.addEventListener('keyup', state.keyUpHandler);
      }
      if (!state.blurHandler) { // V27: blur clears held, no keyup arrives
        state.blurHandler = onWindowBlur;
        window.addEventListener('blur', state.blurHandler);
      }
      destroyDpad(); // V27: no duplicate pad; remove any leftover
      wireHtmlControls(); // V27: HTML bar is the single controller
      /* V118 REALM MAP: tap a node to walk there, tap the standing
       * node to enter it, tap a Fight / Leave row in the engagement
       * box. Wired once; the engine title tap on the same canvas is
       * gated to the title screen, so the two never fight. */
      if (canvas && !state.realmTapWired) {
        state.realmTapWired = true;
        canvas.addEventListener('click', function (e) {
          if (!state.running) return;
          if (state.mode === 'realmloading') { realmLoadingDismiss(); return; }
          if (dialogueAAdvance()) { advanceDialogue(); return; } /* V201 dock tap */
          if (state.mode !== 'realmmap') return;
          var r = canvas.getBoundingClientRect();
          if (!r.width || !r.height) return;
          var vx = (e.clientX - r.left) * (VIEW_W / r.width);
          var vy = (e.clientY - r.top) * (VIEW_H / r.height);
          realmTap(vx, vy);
        });
        /* V233: a click or tap on the bottom NOW LOADING screen
         * dismisses it too, exactly once. */
        var bottomCanvas233 = document.getElementById('bottomScreen');
        if (bottomCanvas233) {
          bottomCanvas233.addEventListener('click', function () {
            if (state.running && state.mode === 'realmloading') realmLoadingDismiss();
          });
        }
      }
      flushQueuedStoryTriggers();
      return overworld;
    },

    start: function (mapId, spawn) {
      // The overworld takes over the screen here: redraw its own
      // bottom view first, so a VICTORY screen left by a grid battle
      // or the title screen left by the title never stays visible
      // underneath the overworld. loop() then redraws it every frame
      // for as long as the overworld runs, so a late repaint from a
      // still-running grid loop cannot bring the stale frame back.
      drawBottomView();
      // V32: the controls hint shows for 6s after entry, then fades.
      state._hintUntil = Date.now() + 6000;
      resolvePlayerSheets();
      /* ROUND 2 BUG A/C: the engine flags are the shared source of
       * truth for chain progress. Sync the local seal and arrival
       * flags from them on every entry, so a chain that already
       * sealed the gate (story hook sealGate) is never replayed by
       * this module walking south or firing a pending seal. */
      if (FED13.state.flags) {
        if (FED13.state.flags.gateSealed) { state.gateSealed = true; }
        if (FED13.state.flags.roadWalkDone) { state.roadWalkDone = true; }
        if (FED13.state.flags.saltquayArrived) {
          state.saltquayArrived = true; state.visitedSaltquay = true;
          /* V94 W6: a reload with the arrival never played restores
           * the pending trigger, so the chain cannot be lost to a
           * save. The guild board is seen inside the chain, so an
           * unseen board means the arrival never played. A gauntlet
           * resume is handled by loadMap instead, never here. */
          if (!FED13.state.flags.guildBoardSeen && !(FED13.state.flags.roadGauntletStarted && !FED13.state.flags.roadGauntletWon)) {
            state.saltquayArrivalPending = true;
          }
        }
      }
      /* ROUND 2 BUG B: start() restores input idempotently. stop()
       * removes the keyboard listeners and destroys the D-pad, and
       * the battle return path runs start() without init(), so start()
       * must re-attach whatever is missing, or the loop runs with no
       * input at all. init() already guards the same way. */
      if (!state.keyHandler) {
        state.keyHandler = onKeyDown;
        state.keyUpHandler = onKeyUp;
        document.addEventListener('keydown', state.keyHandler);
        document.addEventListener('keyup', state.keyUpHandler);
      }
      if (!state.blurHandler) { // V27: blur clears held, no keyup arrives
        state.blurHandler = onWindowBlur;
        window.addEventListener('blur', state.blurHandler);
      }
      destroyDpad(); // V27: no duplicate pad; remove any leftover
      wireHtmlControls(); // V27: HTML bar is the single controller
      var freshEntry233 = false;
      var hadSave233 = false;
      if (mapId) {
        loadMap(mapId, spawn);
      } else if (state.everStarted) {
        /* ROUND 2 BUG C: resume in place. A later start() with no
         * map is a return to a live overworld (after a battle, after
         * a story chain, after a menu screen), not a fresh entry.
         * Reloading the save here used to teleport the player back
         * to the last saved map and position, so fleeing a wild
         * battle on the road dropped the player back in Gatehollow
         * at (10,12) with the gate unsealed. Keep the current map,
         * position, and flags. Only a battle left the mode set to
         * 'battle', and that ends with the battle, so back to field. */
        if (state.mode === 'battle') { state.mode = 'field'; state.dialogue = null; }
      } else {
        freshEntry233 = true;
        var save = loadSave();
        if (save && save.mapId && MAPS[save.mapId]) {
          hadSave233 = true;
          state.gateSealed = !!save.gateSealed;
          state.visitedSaltquay = !!save.visitedSaltquay;
          state.visitedMaps = (save.visitedMaps && typeof save.visitedMaps === 'object') ? save.visitedMaps : {};
          /* V118 REALM MAP: the FFTA calendar day, walker node and
           * roamer positions persist with the visited towns. A saved
           * node that is not on the map (old save) resets to null
           * so the next map open re-derives it from the field map. */
          state.realmDay = (typeof save.realmDay === 'number' && save.realmDay >= 1) ? Math.floor(save.realmDay) : 1;
          state.realmNode = (save.realmNode && REALM_NODES[save.realmNode]) ? save.realmNode : null;
          state.realmRoamers = Array.isArray(save.realmRoamers)
            ? save.realmRoamers.filter(function (r) { return r && REALM_NODES[r.node]; })
            : [];
          state.realmGrace = (save.realmGrace && REALM_NODES[save.realmGrace.node] &&
            typeof save.realmGrace.untilDay === 'number') ? save.realmGrace : null;
          state.roadWalkDone = !!save.roadWalkDone;
          state.saltquayArrived = !!save.saltquayArrived;
          state.boardSighted = !!save.boardSighted;
          /* V8 FIX: a save written before the arrival fix (or any
           * stale home town save) must not resurrect the home town
           * dump: once the story flags say Saltquay was reached,
           * the home town is sealed and the player belongs in
           * Saltquay, at the map start.
           * V22 TRIAL-LOSS CARVE-OUT: a home town save written by
           * the trial-loss return (flags.trialLossReturnedHome,
           * set by the story hook) is a deliberate return home,
           * not a stale save, so the V8 bounce must not fire on
           * an overworld start after a reload.
           * V44 DURABILITY: the flag is NOT consumed here any
           * more. Consuming it meant a second reload in Gatehollow
           * bounced the player back to Saltquay under the V8 rule.
           * loadMap() clears it only when the player actually
           * leaves the home set, so every reload in Gatehollow
           * keeps the carve-out. Ordinary returns are unchanged. */
          if (isHomeTown(save.mapId) && FED13.state.flags && FED13.state.flags.saltquayArrived && !FED13.state.flags.trialLossReturnedHome) {
            loadMap('saltquay');
          } else {
            loadMap(save.mapId, { x: save.x, y: save.y, dir: save.dir || 'down' });
          }
          if (save.period) { state.period = save.period; }
          /* V124 FIX 1: the day/night clock is part of the save now.
           * A Continue used to restore save.period but never
           * periodAuto, and the Saltquay morning pin in loadMap had
           * already set periodAuto false on the first Saltquay load
           * of the session, so updatePeriod() never ran again and
           * the pill showed the stale saved period all session.
           * When the arrival already played, the clock resumes at
           * once and snaps to the real hour. When the arrival is
           * still pending and the pin fired on this load, the pin
           * holds morning for the beat and the arrival chain end
           * re-enables the clock. Otherwise the saved clock state
           * returns (old saves carry no field, so they default to
           * auto). */
          if (FED13.state.flags && FED13.state.flags.guildBoardSeen) {
            state.periodAuto = true;
            updatePeriod();
          } else if (!state.saltquayMorningForced) {
            state.periodAuto = (typeof save.periodAuto === 'boolean') ? save.periodAuto : true;
            if (state.periodAuto) { updatePeriod(); }
          }
        } else {
          loadMap(homeMapId(), spawn);
        }
      }
      state.everStarted = true;
      if (!state.running) {
        state.running = true;
        state.lastT = 0;
        state.raf = requestAnimationFrame(loop);
      }
      /* ROUND 2 BUG A: the grad arc ends in the overworld with
       * roadDownPending set. The player spawns in the home town, whose
       * south exit fires gateSeals on foot, but if the chain is ever
       * pending here and the gate is not sealed, fire it once now so
       * the road down is reachable even without finding the exit.
       * The flag is cleared before deferring, so it can never loop.
       * DEFERRED, never synchronous: start() only sets
       * gateSealPending, and the first loop tick fires it, after the
       * engine setScreen('overworld') call has fully returned. The
       * old synchronous fire from inside start() re-entered
       * setScreen('storyScene'), which stopped the module overworld,
       * and the outer setScreen then overwrote currentScreen back to
       * 'overworld' and entered the engine fallback overworld with
       * no exit logic. The gate seal chain still fires exactly once. */
      if (isHomeTown(state.mapId) && FED13.state.flags && FED13.state.flags.roadDownPending && !FED13.state.flags.gateSealed && !state.gateSealed) {
        /* V233 FFTA MAP FIRST (Git-FED Dec 18): a new game opens
         * on the Final Fantasy Realm Map at Gatehollow, before any
         * Pokemon field walking. The XIV loading art waits for a
         * press, then the chart. Confirming Gatehollow enters the
         * Pokemon town with the gate still unsealed; leaving south
         * on foot fires the existing seal and road chain. The old
         * auto-seal on the first tick is gone. Quitting on the
         * loading screen or chart reloads here again, because the
         * engine save still carries roadDownPending until town
         * entry saves. */
        FED13.state.flags.roadDownPending = false;
        state.gateSealPending = false;
        state.realmNode = 'gatehollow';
        realmOpenWithLoading('new');
        state.realmNotice = 'Gatehollow. Press A to enter town.';
        state.realmInfo = 'Gatehollow: home town below the gate. Roads locked until the road down is walked.';
      } else if (freshEntry233 && hadSave233 && state.mode === 'field' && !state.dialogue &&
          !state.cinematic && !state.gateSealPending && !state.saltquayArrivalPending &&
          !(FED13.state.flags && FED13.state.flags.roadGauntletStarted && !FED13.state.flags.roadGauntletWon) &&
          !(FED13.state.flags && FED13.state.flags.trialWinHealCue) &&
          !(FED13.state.flags && FED13.state.flags.rosterFullCatchCue) &&
          FED13.state.trainer && FED13.state.trainer.name) {
        /* V233: Continue from a normal field save lands on the
         * Realm Map first at the saved or current node, over the
         * exact restored field. Confirm enters that town or
         * place; B returns to the saved field tile. Saves with a
         * pending story beat, an unfinished gauntlet, or a cue
         * land in the field exactly as before, so interiors,
         * dialogue, battle, and story reloads stay conservative:
         * none of those modes are saved, and the field under the
         * chart is the last position save either way. */
        realmOpenWithLoading('continue');
        state.realmNotice = 'Continue: ' + ((REALM_NODES[state.realmNode] || {}).name || 'Realm Map') + '. A enters, B returns.';
      }
      /* V52 L3: the trial-win heal cue. The engine sets
       * state.flags.trialWinHealCue when the trial result screen
       * is dismissed on a win. Consume it here: clear the engine
       * flag at once and save, so the cue can never repeat, even
       * across a reload, then defer the line itself to the first
       * loop tick in field mode, the same deferred pattern as the
       * gate seal above. A start() that runs while the overworld
       * is mid-dialogue or mid-story leaves the pending flag set
       * until the field resumes, and the line still speaks once. */
      if (FED13.state.flags && FED13.state.flags.trialWinHealCue) {
        FED13.state.flags.trialWinHealCue = false;
        try { if (typeof FED13.saveGame === 'function') { FED13.saveGame(); } } catch (e) {}
        state.trialHealCuePending = true;
      }
      /* V73: the roster-full story catch cue. The engine sets
       * state.flags.rosterFullCatchCue to the caught species when a
       * story catch finds the Monster Bank roster full. Consume it
       * here the same way as the heal cue above: clear the engine
       * flag at once and save, so the cue can never repeat, even
       * across a reload, then defer the lines to the first loop
       * tick in field mode. */
      if (FED13.state.flags && FED13.state.flags.rosterFullCatchCue) {
        var cueSpecies = FED13.state.flags.rosterFullCatchCue;
        FED13.state.flags.rosterFullCatchCue = false;
        try { if (typeof FED13.saveGame === 'function') { FED13.saveGame(); } } catch (e) {}
        state.rosterFullCatchPending = cueSpecies;
      }
      return overworld;
    },

    stop: function () {
      state.running = false;
      if (state.raf) cancelAnimationFrame(state.raf);
      state.raf = 0;
      if (state.keyHandler) {
        document.removeEventListener('keydown', state.keyHandler);
        document.removeEventListener('keyup', state.keyUpHandler);
        state.keyHandler = null; state.keyUpHandler = null;
      }
      if (state.blurHandler) { // V27: blur listener goes with the keys
        window.removeEventListener('blur', state.blurHandler);
        state.blurHandler = null;
      }
      clearHeld(); // V27: stop drops held directions
      destroyDpad();
      return overworld;
    },

    loadMap: loadMap,
    setLocationHeader: setLocationHeader, // V94 M9: engine setScreen refreshes the pill on every screen change
    press: handlePress,
    handlePress: handlePress,
    wildDefs: WILD_DEFS,
    checkWildTouch: checkWildTouch,
    startFriendlyEncounter: startFriendlyEncounter,
    interact: interact,
    openMenu: openMenu,
    closeMenu: closeMenu,
    menuSelect: menuSelect,
    openDialogue: openDialogue,
    advanceDialogue: advanceDialogue,
    saveGame: saveGame,
    loadSave: loadSave,

    setPeriod: function (period) {
      if (!PERIODS[period]) return false;
      state.period = period;
      state._tint = { from: period, to: period, start: 0 };
      state.periodAuto = false;
      /* V41 AUDIO: a new period can change the track (night). */
      owMusic();
      return true;
    },
    setPeriodAuto: function (auto) {
      state.periodAuto = !!auto;
      if (auto) updatePeriod();
      /* V41 AUDIO: the clock can move the period to night. */
      owMusic();
      return state.periodAuto;
    },
    /* V124 FIX 2: the engine-handoff arrival never runs the
     * overworld cinematic, so advanceCinematic never re-enables the
     * clock after the dawn beat and a fresh session stays on morning
     * all game. The guild board sighting is the next scene after
     * the arrival, so resuming here keeps the arrival itself in
     * morning light and restarts the clock when the beat is over.
     * Same resume as the cinematic end (periodAuto true plus
     * updatePeriod), and the morning beat is marked done so the
     * loadMap pin cannot re-force dawn on a later return to
     * Saltquay. Called from story.js markGuildBoardSeen only. */
    resumeClockAfterArrival: function () {
      state.periodAuto = true;
      state.saltquayMorningForced = true;
      updatePeriod();
      return true;
    },
    getPeriod: function () { return state.period; },
    periodForHour: periodForHour,

    teleport: function (mapId, x, y, dir) {
      return loadMap(mapId, { x: x, y: y, dir: dir || 'down' });
    },
    /* ROUND 2 BUG C: a fresh entry must load the save, a resume must
     * not. everStarted tells start() which it is. New Game and title
     * Continue are fresh entries in the same page session, so they
     * clear the resume flag first; the next start() then loads the
     * save (Continue) or the default spawn (New Game) instead of
     * resuming the old map and position. */
    clearResume: function () {
      state.everStarted = false;
      state.gateSealPending = false;
      state.realmEntry = null;
      state.realmLoading = null;
      return overworld;
    },
    resetForNewGame: function () {
      state.everStarted = false;
      state.gateSealPending = false;
      /* V136 NEW-GAME-STALE-SAVE: a stored overworld save used to
       * survive New Game, resurrecting the old map and position.
       * Removing the key makes New Game start at Gatehollow. */
      try { localStorage.removeItem('FED13_OVERWORLD_SAVE'); } catch (e) {}
      clearHeld(); // V27: a new game starts with no held direction
      state.gateSealed = false;
      state.visitedSaltquay = false;
      state.visitedMaps = {};
      state.realmDay = 1;
      state.realmNode = null;
      state.realmRoamers = [];
      state.realmGrace = null;
      state.realmAnim = null;
      state.realmPath = [];
      state.realmEngage = null;
      state.realmEntry = null;
      state.realmLoading = null;
      state.realmInfo = '';
      state.roadWalkDone = false;
      state.saltquayArrived = false;
      state.boardSighted = false;
      state.roadWalkPending = false;
      state.saltquayMorningForced = false;
      state.dust = [];
      return overworld;
    },
    sealGate: function () {
      state.gateSealed = true;
      FED13.state.flags.gateSealed = true;
      return true;
    },
    isGateSealed: function () { return state.gateSealed; },
    roadDown: ROAD_DOWN,
    gateSealDef: gateSealDef,
    playGateSeal: function () { return startCinematic('gateSeal'); },
    playRoadWalk: function () { return startRoadWalk(); },
    playSaltquayArrival: function () { return startCinematic('saltquayArrival'); },
    advanceCinematic: advanceCinematic,
    isRoadWalkDone: function () { return state.roadWalkDone; },
    hasSeenGuildBoard: function () { return state.boardSighted; },
    hasArrivedSaltquay: function () { return state.saltquayArrived; },
    startWildBattle: startWildBattle,
    dismountRide: dismountRide, // V112 RIDING: engine battle entry calls this before starting
    wireHtmlControls: wireHtmlControls, // V32: engine init wires the bar at boot, before any overworld entry
    storyTrigger: storyTrigger,
    triggerCutscene: function (name, data) { return storyTrigger(name, data); }
  };

  FED13.overworld = overworld;

  // Auto-init if engine.js already created a canvas with this id.
  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', function () {
      var c = document.getElementById('fed13-overworld');
      if (c && !state.canvas) {
        try { overworld.init(c); overworld.start(); } catch (e) { /* host page starts it later */ }
      }
    });
  }
})();
