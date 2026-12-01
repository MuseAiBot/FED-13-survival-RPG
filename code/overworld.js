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
   Names: Mankind, Bondkin, Wildlife. King: King Malachar Duskspire.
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
  var STEP_MS = 170;          // ms per tile step, DS walk pace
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
  function walkCycleFrame(moveT, parity) {
    var phase = Math.floor(moveT / (STEP_MS / 2)) % 2;
    return WALK_CYCLE[((parity || 0) % 2) * 2 + phase];
  }
  function walkBobForFrame(frame) { return frame === 2 ? -1 : 0; }
  function stepEase(t) { return t * t * (3 - 2 * t); }
  function spawnStepDust(x, y, side) {
    if (!state.dust) { state.dust = []; }
    state.dust.push({ x: x, y: y, born: state.lastT || 0, dx: side ? -3 : 3, life: 400 });
    if (state.dust.length > 16) { state.dust.shift(); }
  }
  // V43 ANIM (145): numeric day and night tints so a period change
  // can blend instead of snapping. Evening is a gradient in render,
  // so its flat entry is the mid dusk color used while blending.
  var PERIOD_TINTS = {
    morning: [70, 90, 140, 0.18], day: [255, 255, 255, 0],
    afternoon: [255, 140, 40, 0.16], evening: [40, 26, 74, 0.45],
    night: [10, 10, 40, 0.45]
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
    return { flat: tintString(out), eveningMix: eveningMix };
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
    evening:   { tint: 'rgba(30,30,80,0.48)',   label: 'Evening',   lights: true },
    night:     { tint: 'rgba(10,10,40,0.45)',   label: 'Night',     lights: false }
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
      var st = (typeof FED13 !== 'undefined' && FED13.state) || {};
      var t = st.trainer || {};
      var party = st.party || [];
      var cap = (st.wallet && typeof st.wallet.cap === 'number') ? st.wallet.cap : 1000000;
      bctx.save();
      bctx.clearRect(0, 0, w, h);
      bctx.fillStyle = '#0a0a1e';
      bctx.fillRect(0, 0, w, h);
      bctx.fillStyle = '#c8e8c8';
      bctx.fillRect(6, 8, w - 12, 52);
      bctx.strokeStyle = '#101030';
      bctx.lineWidth = 2;
      bctx.strokeRect(7, 9, w - 14, 50);
      bctx.fillStyle = '#101030';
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
      bctx.fillText('Party: ' + party.length + '  Location: ' + MAPS[state.mapId].name, 10, 88);
      bctx.fillStyle = '#8888aa';
      bctx.fillText('Monster Bank: your stored Wildlife.', 10, 104);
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
      var mmFlat = { '#': '#14532a', '~': '#1f6fb0', 'g': '#1d7a3d', ',': '#5cb868', '.': '#7d5a28', 'E': '#e8b820', 'H': '#d9a441', 'G': '#d4a017', 'B': '#d9a441', 'M': '#d9a441', 'P': '#d8d8d8', 'w': '#a8763e', 'a': '#e8d8a0', 'F': '#c25a8a' };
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
      var mmSnow = { '#': '#3c4a5e', ',': '#f2f6fb', '.': '#7d93b5', '~': '#5f9fd0', 'g': '#a8c8b8', 'E': '#e8b820', 'H': '#3f6db3', 'G': '#d4a017' };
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
      var mmInterior = { '#': '#4a2f18', '.': '#c8a86a', 'R': '#962c28', 'o': '#2a8a7a', 'W': '#ffbe5a', 'F': '#e86a2a', 'K': '#3a3a4a', 'T': '#8a6a42', 'C': '#7a5230', 'B': '#4a7ec2', 'S': '#6a4a28', 'D': '#5d3a1a', 'J': '#3a8a48', 'L': '#3a3a4a', 'E': '#e8b820' };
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
          bctx.fillStyle = mmPal[mmTile] || (mmIsInterior ? '#c8a86a' : (mmIsSnow ? '#e9eef5' : '#58b368'));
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
      var ringA = 0.45 + 0.35 * Math.sin(Date.now() / 500);
      bctx.strokeStyle = 'rgba(255,210,90,' + ringA.toFixed(3) + ')';
      bctx.lineWidth = 1;
      bctx.strokeRect(mmX + ptx - 2.5, mmY + pty - 2.5, mmS + 4, mmS + 4);
      bctx.fillStyle = '#ffffff';
      bctx.fillRect(mmX + ptx - 1, mmY + pty - 1, mmS + 2, mmS + 2);
      bctx.fillStyle = '#ff2d55';
      bctx.fillRect(mmX + ptx, mmY + pty, mmS, mmS);
      // V33: bag line, lead line and objective band fill the lower
      // half below the party strip. All values are live state.
      var bag = (st.bag) || {};
      bctx.fillStyle = '#c8c8e8';
      bctx.font = '8px monospace';
      bctx.fillText('Bag: Snare Orbs ' + (bag.snareOrbs || 0) + '  Potions ' + (bag.potions || 0), 10, 146);
      // V43 A12: the lead line also carries the lead's live HP numbers.
      var leadHp = '';
      if (party.length && typeof party[0].hp === 'number' && party[0].maxHp) {
        var leadDisp = (state._dispHp && typeof state._dispHp[0] === 'number') ? Math.round(state._dispHp[0]) : party[0].hp;
        leadHp = '  HP ' + leadDisp + '/' + party[0].maxHp;
      }
      var leadLine = party.length
        ? 'Lead: ' + String(party[0].name || '?') + ' Lv ' + (party[0].level || 1) + leadHp
        : 'Lead: none yet';
      bctx.fillText(leadLine, 10, 158);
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
      bctx.fillText(mm1Done ? 'Main Mission 1: DONE - Maren Saltwright beaten' : 'Main Mission 1: Maren Saltwright - 1,000,000 Cr', 14, 175);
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
      rows: [
        '####,##########,####',
        '#,,,#,,,,,,,#,,#,,,#',
        '#.HHHH.##,.HHHH.,#,#',
        '#.HHHH.##,.HHHH.,#,#',
        '#,F...,#......F,,#,#',
        '#,,S...,.......,S#,#',
        '#,,.g..,.........,,#',
        '#,.g..,,......gg.,,#',
        '#,....,#.......,,#,#',
        '#,,..,,,......,,,#,#',
        '#,,..........,,,,,,#',
        '#,,..,,,....,,,,,g,#',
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
      // left as it descends) and the west pond is 3+2 (rows 9-10),
      // so each reads as a frozen pool with an ice interior, not a
      // flat blue bar against the wall.
      rows: [
        '####,########,###,##',
        '#,#,,,,,#,,#,,,,,#,#',
        '#.HHHH..GGGG..HHHH.#',
        '#.HHHH..GGGG..HHHH.#',
        '#,....,S....,,....,#',
        '#,,S,,,,,..,,,,,S,,#',
        '#,,.gg.,,..,,.gg.~~#',
        '#,,.gg.,,..,,.gg~~~#',
        '#,,,,,,,L..,L,,~~~,#',
        '#,~~~,,,,..,,,,~~,,#',
        '#,~~,,,L,..L,,,,,,,#',
        '#,,.gg.,,..,,.gg..,#',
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
      rows: [
        '####################',
        '#,,,,,,,LE,L,,,,,,,#',
        '#,,gg,,,..,,,gg,,F,#',
        '#FVFg,,,..,,,gg,,,,#',
        '#VU.......,SCC,,,,,#',
        '#.V##,,,...,,##,,S,#',
        '#,,##,,,,...,##,~,,#',
        '#,,gg,,,,...gg,~~~,#',
        '#,,g,g....,,,g,~,,,#',
        '#,#S,.FNF.,,,,,,,,,#',
        '#,###,,...,,,##,,,,#',
        '#,F,,,,,...,,,,,,C,#',
        '#,,gg,,,,...,gg,,,,#',
        '#,,,,,,,,E,,,,,,,,,#',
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
      rows: [
        '####################',
        '#,,,,,,,LE,L,,,,,,,#',
        '#.GGGG.,,,.BBBBHHHH#',
        '#.GGGG.,,,.BBBBHHHH#',
        '#FPPPPPPP..PPPPPPFF#',
        '#PPPPPPPL..LPPPPPCC#',
        '#.HHHHPPP..MMMMPCP,#',
        '#.HHHHPPP..MMMMPCP,#',
        '#,PPPPPPP..PPPPPPD,#',
        '#,FS.,.,,,.,.,,SgFg#',
        '#,,gg,,,,,,,,gg,Fgg#',
        '#..gg........gg....#',
        '#~LwDD~~L~~w~L~D~w~#',
        '#~~~~~~~~~~~~~~~~~~#',
        '####################',
      ],
      exits: { north: { to: 'cragfall', x: 9, y: 13, dir: 'up' } },
      start: { x: 10, y: 1, dir: 'down' }
    },
    // V11 HOUSES (2026-11-25): real interiors, walkable maps, not
    // dialogue scenes. Same 20x15 grid as the towns. Chars, interior
    // only: # timber wall, . wood floor, R woven rug (walkable),
    // o woven floor mat (walkable, V22, interior cell 15),
    // W window with evening light, F fireplace, K iron stove,
    // T table, C chair, B bed, S shelf with jars, L wall lantern,
    // D crate, E the door out (row 13, the exit tile). The door out
    // is an E tile with a south exit, so walking down through it
    // returns the player to the exact door tile outside, facing out.
    // The fireplace and stove sit on the room floor where the spawn
    // camera can see them: Harbor F (4,5), cottage K (16,2), Home F (17,12).
    // V20 (F19): the windows moved off map row 1 (never fully
    // visible from any player position, the header pill always
    // covers its top half) down to row 2, so they are fully
    // visible once the player walks up into the room. Row 1 is
    // solid wall in all three rooms now.
    harbor_house: {
      name: 'Harbor House',
      file: 'map_saltquay.png',
      desc: 'Harbor House interior, Saltquay. Nets dry by the window.',
      // V55 OVERWORLD: refurnished. The old room was wall-to-wall
      // red medallion rugs and teal mats (37 mats, 14 rugs) with
      // shelf rows and plant rows, and almost no open floor. Now
      // one hearth rug, one centre rug, one door mat, two shelves,
      // three plants, one crate, one dining set, so the room reads
      // as a furnished room with a focal point and open lanes.
      // Windows, fireplace (4,5), bed, lantern and the Fisher
      // stand tile (14,5) are unchanged; spawn and E door too.
      rows: [
        '####################',
        '####################',
        '#W....S......L.BB.W#',
        '#.J............BB..#',
        '#.CTTC.............#',
        '#...F............J.#',
        '#..RR..............#',
        '#..................#',
        '#.......RR.......S.#',
        '#.......RR.........#',
        '#.J..............D.#',
        '#..................#',
        '#.........o........#',
        '#.........E........#',
        '####################',
      ],
      exits: { south: { to: 'saltquay', x: 3, y: 8, dir: 'down' } },
      start: { x: 10, y: 12, dir: 'up' }
    },
    saltquay_cottage: {
      name: 'Net-Mender Cottage',
      file: 'map_saltquay.png',
      desc: 'Net-Mender cottage interior, Saltquay. The stove is warm.',
      // V55 OVERWORLD: refurnished, same as Harbor House: one
      // stove rug, one centre rug, one door mat, two shelves,
      // three plants, one crate, one dining set. Windows, stove
      // (16,2), bed, lantern and the Net-Mender stand tile (8,4)
      // are unchanged; spawn and E door too.
      rows: [
        '####################',
        '####################',
        '#WBB...L...S..J.K.W#',
        '#.BB...............#',
        '#..............RR..#',
        '#......CC..........#',
        '#......TT..........#',
        '#................S.#',
        '#..........RR......#',
        '#..........RR......#',
        '#.J................#',
        '#................J.#',
        '#.........o......D.#',
        '#.........E........#',
        '####################',
      ],
      exits: { south: { to: 'saltquay', x: 16, y: 4, dir: 'down' } },
      start: { x: 10, y: 12, dir: 'up' }
    },
    gatehollow_home: {
      name: 'Home',
      file: 'map_gatehollow.png',
      desc: 'Home interior, Gatehollow. Your father left long ago.',
      // V39 L6: refurnished as a family home. Same solid/walkable
      // mask as before, so doors, exits, spawn and walkability are
      // unchanged. One dining table (the letter table at (12,5)),
      // four chairs around it, two beds, a stove by the east wall,
      // fireplace kept at (17,12), shelves, crates, plants, rugs.
      // V55 OVERWORLD: refurnished, same as the other rooms: one
      // hearth rug, one centre rug, one door mat, two shelves,
      // three plants, one crate, one dining set. Windows, beds,
      // stove (15,6), fireplace (17,12), lantern and the letter
      // table (12,5) are unchanged; spawn and E door too. The
      // letter faces (11,5) and (12,6) stay open floor.
      rows: [
        '####################',
        '####################',
        '#WBB.SJ........LDJW#',
        '#.BB...............#',
        '#...........CC.....#',
        '#...........TT.....#',
        '#...BB.........K...#',
        '#...BB.............#',
        '#.S.....RR.........#',
        '#.......RR.........#',
        '#..................#',
        '#.J.............RR.#',
        '#.........o......F.#',
        '#.........E........#',
        '####################',
      ],
      exits: { south: { to: 'gatehollow', x: 3, y: 4, dir: 'down' } },
      start: { x: 10, y: 12, dir: 'up' }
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
          { x: 9, y: 6, line: 'Tall grass on both sides. Wild Wildlife walk in the open here. There are no surprise attacks.' },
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
  var SOLID = { '#': true, '~': true, 'H': true, 'G': true, 'B': true, 'M': true, 'F': true, 'L': true, 'C': true, 'D': true, 'S': true, 'T': true, 'K': true, 'W': true, 'N': true, 'U': true, 'J': true, 'V': true };

  // V11 HOUSES: which building scenes are real enterable interiors.
  // The door tile is the wall-row second column of the drawn 4x2
  // block, found by buildingDoorTile below, never from the BUILDINGS
  // anchor: the Gatehollow anchors sit one tile right of their
  // blocks (the same anchor slip W2 fixed in Saltquay), so the
  // anchor column is not the door. V35 FIX C item 5: walking into a
  // house door tile enters the interior at once, no A press
  // (tryAutoEnterHouse in updatePlayer). Facing any other wall tile
  // of the same building keeps the existing dialogue scene. The guild
  // and the bank are NOT here: their doors still fire their story
  // scenes. spawn is just inside the interior door, facing up into
  // the room.
  var INTERIORS = {
    harborHouse: { mapId: 'harbor_house', spawn: { x: 10, y: 12, dir: 'up' }, returnName: 'Saltquay' },
    cottage: { mapId: 'saltquay_cottage', spawn: { x: 10, y: 12, dir: 'up' }, returnName: 'Saltquay' },
    home: { mapId: 'gatehollow_home', spawn: { x: 10, y: 12, dir: 'up' }, returnName: 'Gatehollow' }
  };
  var INTERIOR_MAPS = { harbor_house: true, saltquay_cottage: true, gatehollow_home: true };

  function tileAt(map, x, y) {
    if (x < 0 || y < 0 || y >= map.rows.length) return '#';
    var row = map.rows[y];
    if (x >= row.length) return '#';
    return row.charAt(x);
  }
  function isWalkable(map, x, y) {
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
      { x: 17, y: 5, text: ['Tall grass ahead. Wild Wildlife walk in the open here.', 'Walk into one to start a 1v1 battle.'] }
    ],
    cragfall: [
      { x: 3, y: 9, text: ['Cragfall. Highland road town.', 'Dawnspire and the Sun Altar stand on the highland road above.'] },
      { x: 16, y: 9, text: ['Market ahead. Traders rest here on the way to Saltquay.'] }
    ],
    saltquay: [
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
      { x: 3, y: 2, kind: 'house', name: 'Home', scene: 'home' },
      { x: 11, y: 2, kind: 'house', name: 'Schoolhouse', scene: 'school' }
    ],
    road: [],
    cragfall: [
      { x: 3, y: 2, kind: 'house', name: 'Cragfall House', scene: 'cragfallHouse' },
      // V43 L1: second house anchor was (14,2) while the drawn H block
      // is cols 11-14, so the visual door (12,3) answered nothing and
      // open grass at cols 15-17 answered as a house. Same slip as the
      // Gatehollow schoolhouse v42 fixed.
      { x: 11, y: 2, kind: 'house', name: 'Cragfall House', scene: 'cragfallHouse' },
      { x: 8, y: 9, kind: 'market', name: 'Cragfall Market', scene: 'market' }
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
          'Neighbor: I waited a whole year for you to come back down that road.',
          'Neighbor: You left for the hunter exam and never even said goodbye.',
          'Neighbor: Fine. Go chase your 1,000,000 Cr quest. Just come back to Gatehollow.'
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
        id: 'townGate3', sheet: 'townsfolk_b', name: 'Gatehollow Townsfolk', x: 3, y: 4, dir: 'down',
        roam: { x0: 2, y0: 4, x1: 4, y1: 5 },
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
          'Townsfolk: Welcome to Saltquay, harbor town of the Realm Map. Every road on the map ends here.',
          'Townsfolk: The guild hall stands to the north, and the Monster Bank stands beside it.',
          'Townsfolk: Your arc Bondkin waits somewhere in this town. Bondkin ask to join, so listen well.'
        ]
      },
      {
        id: 'townMarket', sheet: 'townsfolk_b', name: 'Saltquay Townsfolk', x: 13, y: 8, dir: 'down',
        roam: { x0: 12, y0: 8, x1: 14, y1: 9 },
        lines: [
          'Townsfolk: The Saltquay market sells food, rope, lanterns, and Snare Orbs for the road.',
          'Townsfolk: Fisherfolk mend nets by the harbor house while traders hawk the morning catch.',
          'Townsfolk: Buy Orbs before you leave town. Wild Wildlife will not wait for you to come back.'
        ]
      },
      {
        id: 'mirelle2', sheet: 'mirelle', name: 'Warden Mirelle Voss', x: 6, y: 8, dir: 'right',
        roam: { x0: 4, y0: 7, x1: 8, y1: 9 },
        lines: [
          'Warden Mirelle Voss: You made it to Saltquay at dawn, Mankind level 5. The prologue ends here.',
          'Mirelle Voss: Your arc Bondkin waits in this town. Elf, Puffkin, Elderkin, Harefolk, or Drakescale.',
          'Mirelle Voss: Bondkin ask to join. You never hunt them. When one asks, say yes.'
        ]
      },
      {
        id: 'town3', sheet: 'town', name: 'Saltquay Townsfolk', x: 16, y: 11, dir: 'up',
        roam: { x0: 14, y0: 10, x1: 18, y1: 12 },
        lines: [
          'Townsfolk: The harbor hall is where Trial Battle 1 will be fought.',
          'Townsfolk: Maren Saltwright holds Pisces of the 12 zodiacs. He serves King Malachar Duskspire.',
          'Townsfolk: The king sits above The Thirteen as the 14th. He is the one the angel could not free.'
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
          'Dreamsage: Tall grass hides Slime, Whelp, and Goblin here. They walk in the open. No surprises.'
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
    // on the table at (12,5) instead of an NPC.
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
      { id: 'w5', species: 'Whelp', sheet: 'whelp', kind: 'wild', level: 5, x: 3, y: 8 },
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
      'Your mother is gone, lost to a wild Wildlife before tame Wildlife were common.',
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
    // V11 HOUSES: the cottage dialogue, for wall tiles that are not
    // its door. The door itself loads the interior.
    cottage: [
      'Saltquay Cottage. Nets and rope hang by the door, and the stove is warm.',
      'Net-Mender: I mend the nets for half the boats in Saltquay. Every knot holds.',
      'Net-Mender: Come inside sometime. The door is never locked to a trainer.'
    ],
    market: [
      'Market. Stalls of food, rope, lanterns, and Snare Orbs.',
      'Trader: A Snare Orb catches a wild Wildlife after you weaken it in battle.',
      'Trader: No Orb, no catch. The battle still trains your team.'
    ],
    bank: [
      'Monster Bank, Saltquay main branch. Broker Voss works the counter here.',
      'Clerk: The roster holds 24 Wildlife, and the deploy team holds 6. Same roster at every branch and post.',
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
    elf: { num: '001', name: 'Elf', totem: 'Starwarden', trait: 'Balanced, all special jobs.' },
    puffkin: { num: '002', name: 'Puffkin', totem: 'Brightpom Sovereign', trait: 'Magic, fairy.' },
    elderkin: { num: '003', name: 'Elderkin', totem: 'Quiet Flame Sage', trait: 'Magic, strong.' },
    harefolk: { num: '004', name: 'Harefolk', totem: 'Moonhare Matriarch', trait: 'Fighting, fast.' },
    drakescale: { num: '005', name: 'Drakescale', totem: 'Emberwyrm King', trait: 'Dragon, tough.' }
  };
  var STARTER_DEFS = {
    whelp: { name: 'Whelp', codex: '002', type: 'Fire', note: 'A small ember cub. Quick to spark, quick to learn.' },
    puk: { name: 'Puk', codex: '104', type: 'Flying and Dragon', note: 'A bright winged whelp. Fast in the air, proud on the ground.' },
    mandragora: { name: 'Mandragora', codex: '029', type: 'Grass', note: 'A root singer. Slow to move, steady to grow.' }
  };

  // Grimoire entries: starter Wildlife, arc Bondkin, guide, contacts.
  // Reads the engine state when it exists, falls back to safe defaults.
  function buildGrimoireEntries() {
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
      sub: 'Codex #' + (w ? (w.codex || wdef.codex) : wdef.codex) + '  ' + wdef.type,
      lines: [
        (w ? w.name : wdef.name) + ', Codex #' + (w ? (w.codex || wdef.codex) : wdef.codex) + ', ' + wdef.type + ' type.',
        wdef.note,
        'Level ' + ((w && w.level) || 1) + ', HP ' + ((w && w.hp) || 12) + ' / ' + ((w && w.maxHp) || 12) + '.',
        'Hatched from one of the 3 eggs the kind Wisp dropped on the mountain road.',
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
        'Totem Spirit: ' + blood.totem + '. ' + blood.trait,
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
      var when = 'The world tick is not connected yet.';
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
      title: 'Contacts: ' + contacts.length + ' name' + (contacts.length === 1 ? '' : 's') + ' written in',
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
    return entries;
  }

  // X menu entries, Diamond and Pearl order.
  var MENU_ITEMS = ['Party', 'Bag', 'Grimoire', 'Monster Bank', 'Save', 'Settings', 'World Tick'];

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
    var bloodId = String(starterBloodline() || 'Elf').toLowerCase();
    var arcName = null;
    try { if (FED13.story && FED13.story.namesDraft && FED13.story.namesDraft.arcBondkin) { arcName = FED13.story.namesDraft.arcBondkin[bloodId]; } } catch (e) {}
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
    if (liveWild) {
      wildCfg.hp = liveWild.hp;
      wildCfg.maxHp = liveWild.maxHp;
      wildCfg.xp = liveWild.xp;
      wildCfg.xpNext = liveWild.xpNext;
      wildCfg.moves = liveWild.moves;
      wildCfg.pp = liveWild.pp;
    }
    var bondCfg = liveBond
      ? [{ name: liveBond.name, bloodline: liveBond.bloodline || starterBloodline(), level: liveBond.level || 5, hp: liveBond.hp, maxHp: liveBond.maxHp, xp: liveBond.xp, xpNext: liveBond.xpNext, moves: liveBond.moves, pp: liveBond.pp }]
      : [{ name: arcName || 'Starwarden', bloodline: starterBloodline(), level: 5 }];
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
      foe: { species: wild.species, level: wild.level, isWild: true }
    };
    try {
      if (FED13.battle1v1 && typeof FED13.battle1v1.startBattle === 'function') {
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
        var banked = null;
        try {
          if (FED13.monsterBank && typeof FED13.monsterBank.addCaught === 'function') {
            banked = FED13.monsterBank.addCaught(wild.species, wild.level);
          }
        } catch (e) { banked = null; }
        if (banked && banked.ok) {
          openDialogue(['You caught the wild ' + wild.species + ' with a Snare Orb.', 'It goes to the Monster Bank roster. Roster: ' + banked.rosterCount + ' / 24.']);
        } else if (banked && !banked.ok) {
          openDialogue(['You caught the wild ' + wild.species + ' with a Snare Orb.', banked.message || 'The Monster Bank roster is full at 24 Wildlife.']);
        } else {
          openDialogue(['You caught the wild ' + wild.species + ' with a Snare Orb.', 'It joins your team at the Monster Bank.']);
        }
      } else {
        openDialogue(['The wild ' + wild.species + ' was beaten. Your team grows stronger.']);
      }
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
      lines: def.lines, linesMale: def.linesMale || null, def: def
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
    held: {}, // held direction keys
    heldWhen: {}, // V27: press order stamps for last-pressed-wins
    heldSeq: 0, // V27: press order counter
    pressDir: null, // single-step direction queued by overworld.press, one tile per press
    moveCooldown: 0,
    dialogue: null, // { lines, index, shown }
    menuIndex: 0, submenu: null, // { title, lines }
    grimoireIndex: 0, grimoireDetail: -1, grimoirePage: 0, // Grimoire screen cursor, -1 is the list
    menuNavLatch: false, // D-pad edge latch so held Up/Down steps once
    period: 'day', periodAuto: true,
    gateSealed: false,
    everStarted: false, // set on the first start() in this page session
    gateSealPending: false, // ROUND 2 BUG A: deferred gate seal, fired on the first loop tick, never inside start()
    trialHealCuePending: false, // V52 L3: deferred trial-win heal cue, fired on the first field-mode loop tick, never inside start()
    visitedSaltquay: false,
    cinematic: null, // { kind, step, beats } while a seal or arrival cinematic plays
    roadWalk: null, // { waypointIndex, moveT, paused } while the pilgrim road auto walk runs
    roadWalkPending: false,
    roadWalkDone: false,
    saltquayArrived: false,
    boardSighted: false,
    dpadEl: null,
    keyHandler: null, keyUpHandler: null, blurHandler: null, // V27: blur handler
    htmlControlsWired: false // V27: HTML bar wired once as the single controller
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

  // Dialogue. A advances, B or X closes at the end.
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
  function advanceDialogue() {
    var d = state.dialogue;
    if (!d) { state.mode = 'field'; return; }
    var line = d.lines[d.index];
    if (d.shown < line.length) { d.shown = line.length; return; }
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
          drawSprite(ctx, 'player', 'up', cinFrame, 120, walkY, walkBobForFrame(cinFrame), 0.625);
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
          drawSprite(ctx, 'player', 'up', 0, 120, 96, 0, 0.625);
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
      var te = stepEase(t);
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
  function grimoireMove(d) {
    var entries = buildGrimoireEntries();
    if (state.grimoireDetail >= 0) return;
    /* V41 AUDIO: moving the Grimoire cursor. */
    owSfx('menu-move');
    state.grimoireIndex = (state.grimoireIndex + d + entries.length) % entries.length;
  }
  function grimoireConfirm() {
    // TEXTBOX-FIT v10: A on a multi-page detail turns the page; A on
    // the last page goes back to the list, as before.
    if (state.grimoireDetail >= 0) {
      var entries = buildGrimoireEntries();
      var pages = grimoireDetailPages(entries[state.grimoireDetail]);
      if ((state.grimoirePage || 0) < pages.length - 1) {
        state.grimoirePage = (state.grimoirePage || 0) + 1;
        return;
      }
      state.grimoireDetail = -1;
      state.grimoirePage = 0;
      return;
    }
    state.grimoireDetail = state.grimoireIndex;
    state.grimoirePage = 0;
  }
  function grimoireBack() {
    if (state.grimoireDetail >= 0) {
      state.grimoireDetail = -1;
      state.grimoirePage = 0;
      return;
    }
    state.mode = 'field';
  }

  function menuSelect() {
    /* V41 AUDIO: picking a menu item confirms it. */
    owSfx('confirm');
    var item = MENU_ITEMS[state.menuIndex];
    var lines = [];
    if (item === 'Grimoire') {
      clearHeld(); // V27: leaving field for the Grimoire drops held directions
      state.mode = 'grimoire';
      state.grimoireIndex = 0;
      state.grimoireDetail = -1;
      state.grimoirePage = 0;
      storyTrigger('grimoireOpened', { map: state.mapId });
      return;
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
      var bag = (FED13.state && FED13.state.bag) || {};
      var wallet = (FED13.state && FED13.state.wallet) || {};
      lines = ['Bag.'];
      if (typeof bag.snareOrbs === 'number' || typeof bag.potions === 'number') {
        lines.push('Snare Orbs: ' + (bag.snareOrbs || 0) + '. Potions: ' + (bag.potions || 0) + '.');
      } else {
        var oldBag = (FED13.state.player && FED13.state.player.bag) || ['Snare Orb x3', 'Potion x2', 'Lantern'];
        oldBag.forEach(function (b) { lines.push('- ' + b); });
      }
      lines.push('Cr: ' + (wallet.cr || 0) + ' / ' + (wallet.cap || 1000000) + '.');
      lines.push('Snare Orbs catch wild Wildlife after battle.');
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
          bankLines.push('Roster ' + bank.roster.length + ' / 24. Deploy ' + bank.deployedIds.length + ' / 6.');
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
    }
    state.submenu = { title: item, lines: lines };
    state.mode = 'submenu';
    state.dialogue = { lines: lines, index: 0, shown: 0 };
  }

  function saveGame() {
    var data = {
      mapId: state.mapId,
      x: state.player.x, y: state.player.y, dir: state.player.dir,
      period: state.period, gateSealed: state.gateSealed,
      visitedSaltquay: state.visitedSaltquay,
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

  function loadMap(mapId, spawn) {
    var map = MAPS[mapId];
    if (!map) return false;
    var prevMapId = state.mapId;
    /* V36: leaving an interior clears insideScene. enterInterior sets
     * it, but no exit path ever cleared it, so it read harborHouse /
     * cottage while the player stood outside. insideFrom is untouched:
     * the return tile comes from MAPS[interior].exits, not insideFrom. */
    if (INTERIOR_MAPS[prevMapId]) { state.insideScene = null; }
    state.mapId = mapId;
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
    state.player.x = s.x; state.player.y = s.y;
    state.player.px = s.x * TILE; state.player.py = s.y * TILE;
    state.player.fromX = s.x; state.player.fromY = s.y;
    state.player.toX = s.x; state.player.toY = s.y;
    state.player.dir = s.dir || 'down';
    state.player.moving = false; state.player.frame = 0;
    clearHeld(); // V27: a map load drops held directions (pressDir too)
    state.dialogue = null;
    state.mode = 'field';
    state._camX = null; state._camY = null;
    state._mapFadeIn = Date.now();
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
      /* FIX BATCH B4: fire the arrival only, and let the engine chain
       * carry it onward. The arc opening is already in that chain
       * (monster bank stop leads to the arc meeting router), so a
       * second immediate trigger overwrote the arrival in the shared
       * text box. The bloodline reaches the router lowercased through
       * storyTrigger. Only the legacy path, where no engine handoff
       * happened, still fires the arc opening and cinematic here. */
      var arrivalHandedOff = storyTrigger('saltquayArrival', { level: 5 });
      if (arrivalHandedOff !== 'engine') {
        storyTrigger('arcOpening', { bloodline: starterBloodline() });
        startCinematic('saltquayArrival');
      }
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
  // 400 ms (see render). Input is locked while the fade runs, and
  // the door, exit, spawn and waypoint tiles never move.
  function beginMapTransition(to, spawn) {
    if (state.mode === 'transition') return false;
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
    if (p.y >= 13 && tileAt(map, p.x, p.y) === 'E') { exit = map.exits.south; side = 'south'; }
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
      state.gateSealPending = false;
      state.gateSealed = true;
      FED13.state.flags.gateSealed = true;
      FED13.state.flags.gateSealSeen = true;
      var sealHandedOff = storyTrigger('gateSeals', {});
      // ADV-ROAD: the seal plays as a cinematic on map_gatehollow.png
      // then map_road.png. When it finishes it loads the road and
      // starts the pilgrim road walk. No plain dialogue here.
      /* FIX BATCH B3: when the trigger handed off to the engine story
       * screen, that chain owns the gate seal scene, so do not also
       * start the standalone cinematic on a stopped overworld. */
      if (sealHandedOff !== 'engine') { startCinematic('gateSeal'); }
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
      'T': 'A low mending table, scarred with nettle cuts and ringed with twine.'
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
    'J': 'A potted plant, green even in the cold season.'
  };

  /* V15 INTERIOR SPOTS: one tile with its own lines, checked
   * before the per-tile examine above. Gatehollow Home has no
   * NPC by the story (the father left for work long ago and the
   * mother is gone), so its interactable is the letter he left
   * on the table at (12,5): face the table from (11,5) or
   * (12,6) and press A. The harbor house and the cottage
   * already have their NPCs, so they need no spot.
   * V20 (F20): the table moved down from (12,4) so the envelope
   * overlay clears the header pill at spawn. */
  var INTERIOR_SPOTS = {
    gatehollow_home: {
      '12,5': [
        'A letter, folded twice, left on the table. It is in your father\'s handwriting.',
        'Father: The road south is long, but the harbor is worth it. Take the permit. Take the egg. Come home a hunter.'
      ]
    }
  };

  // V11 HOUSES: the door tile of a building block, found from the
  // drawn tiles, not the BUILDINGS anchor. Scan left and up from
  // the faced tile while the same char continues; the door is the
  // wall-row second column of that block. This is what makes the
  // Gatehollow home door answer: its anchor sits one tile right of
  // its block, so the anchor column (4,3) is a window, and the real
  // door is (3,3).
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
    var b = buildingAt(state.mapId, fx, fy);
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
    /* V41 AUDIO: A confirms the interaction. */
    owSfx('confirm');
    var p = state.player;
    var v = DIR_VEC[p.dir];
    var fx = p.x + v[0], fy = p.y + v[1];
    var map = MAPS[state.mapId];

    // NPC in front.
    for (var i = 0; i < state.npcs.length; i++) {
      var n = state.npcs[i];
      if (n.x === fx && n.y === fy) {
        facePlayer(n);
        var lines = (n.id === 'rival' && !playerIsGirl() && n.linesMale) ? n.linesMale : n.lines;
        if (n.id === 'rival' && playerIsGirl() && n.linesMale) lines = n.linesMale;
        openDialogue(lines);
        return;
      }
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
        openDialogue(['A wild ' + w.species + ', level ' + w.level + ', watches you.', 'Press A again to start a 1v1 battle.']);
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
    var b = buildingAt(state.mapId, fx, fy);
    if (b) {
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
        // V33 FINISH: the win is acknowledged; the board no longer
        // pitches Main Mission 1 as untaken after it is done.
        openDialogue(SCENES.guildDone);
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
      if (!buildingHandedOff) { openDialogue(scene); }
      return;
    }
    // Tall grass in front: rustle, no random encounter.
    if (tileAt(map, fx, fy) === 'g') {
      openDialogue(['Tall grass rustles. Wild Wildlife walk in the open here.', 'Walk into one to battle. There are no surprise attacks.']);
      return;
    }
    // Water, trees, walls: nothing to examine.
    if (tileAt(map, fx, fy) === '~') {
      openDialogue(['Harbor water laps the stone. A Sky Galleon will cross it one day.']);
      return;
    }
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
    state.heldWhen = {}; state.heldSeq = 0;
    state.menuNavLatch = false;
    // V58: the held visuals clear with the held state, so a blur or
    // mode exit never leaves a direction looking held. Visual only.
    for (var d in htmlDirBtns) { if (htmlDirBtns[d]) htmlDirBtns[d].classList.remove('is-held'); }
  }
  // V27: stamp one held direction with its press order, so the most
  // recently pressed held direction wins over an older stuck one.
  function stampHeld(dir) {
    state.held[dir] = true;
    state.heldWhen[dir] = ++state.heldSeq;
  }
  // V27: release one held direction and drop its press order stamp.
  function clearHeldDir(dir) {
    state.held[dir] = false;
    if (state.heldWhen) delete state.heldWhen[dir];
    // V58: release the held visual with the held direction. Visual only.
    if (htmlDirBtns[dir]) htmlDirBtns[dir].classList.remove('is-held');
  }
  // V27: window blur means no keyup will ever arrive for a held key.
  function onWindowBlur() { clearHeld(); }

  // Input: arrow keys and WASD move, A/Enter confirms, Space is Start
  // (opens the menu in the field), X menu, B cancels.
  var KEY_DIRS = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right'
  };

  function onKeyDown(e) {
    var code = e.code || e.key;
    // ADV-ROAD: A advances a cinematic. No movement during a cinematic
    // or during the pilgrim road auto walk.
    if (state.mode === 'cinematic') {
      if (code === 'Enter' || code === 'Space' || code === 'KeyZ') {
        advanceCinematic();
        e.preventDefault();
      }
      return;
    }
    if (state.mode === 'roadwalk') {
      if (KEY_DIRS[code]) { e.preventDefault(); }
      // V9-ROADWALK: A skips the auto walk. Directions stay locked
      // while the walk runs, but the player is never stuck in it.
      else if (code === 'Enter' || code === 'Space' || code === 'KeyZ') {
        skipRoadWalk();
        e.preventDefault();
      }
      return;
    }
    // FIX: arrows and W/S in the menu used to fall into the held-dir
    // branch below and return, so the menu cursor never moved. Handle
    // menu and Grimoire navigation first.
    if (state.mode === 'menu' || state.mode === 'grimoire') {
      if (code === 'ArrowUp' || code === 'KeyW') {
        if (state.mode === 'menu') { state.menuIndex = (state.menuIndex + MENU_ITEMS.length - 1) % MENU_ITEMS.length; owSfx('menu-move'); }
        else grimoireMove(-1);
        e.preventDefault();
        return;
      }
      if (code === 'ArrowDown' || code === 'KeyS') {
        if (state.mode === 'menu') { state.menuIndex = (state.menuIndex + 1) % MENU_ITEMS.length; owSfx('menu-move'); }
        else grimoireMove(1);
        e.preventDefault();
        return;
      }
    }
    var dir = KEY_DIRS[code];
    if (dir) {
      stampHeld(dir); // V27: press order stamp, last pressed wins
      if (state.mode === 'field') e.preventDefault();
      return;
    }
    if (code === 'KeyX' || code === 'Escape') {
      if (state.mode === 'menu') closeMenu();
      else if (state.mode === 'grimoire') grimoireBack();
      else if (state.mode === 'submenu' || state.mode === 'dialogue') { /* X does not skip dialogue */ }
      else if (state.mode === 'field') openMenu();
      e.preventDefault();
      return;
    }
    if (code === 'Enter' || code === 'Space' || code === 'KeyZ') {
      /* V54-LOWS (c): Space is Start, and START in the field opens
       * the pause menu. Enter and Z still talk in the field. */
      if (code === 'Space' && state.mode === 'field') { openMenu(); e.preventDefault(); return; }
      if (state.mode === 'dialogue' || state.mode === 'submenu') advanceDialogue();
      else if (state.mode === 'menu') menuSelect();
      else if (state.mode === 'grimoire') grimoireConfirm();
      else if (state.mode === 'field') interact();
      e.preventDefault();
      return;
    }
    if (code === 'KeyB') {
      if (state.mode === 'menu') closeMenu();
      else if (state.mode === 'grimoire') grimoireBack();
      else if (state.mode === 'dialogue') advanceDialogue();
      return;
    }
    if (code === 'ArrowUp' || code === 'ArrowDown') {
      if (state.mode === 'menu') {
        state.menuIndex = (state.menuIndex + (code === 'ArrowUp' ? MENU_ITEMS.length - 1 : 1)) % MENU_ITEMS.length;
        e.preventDefault();
      }
    }
  }
  function onKeyUp(e) {
    var dir = KEY_DIRS[e.code || e.key];
    if (dir) clearHeldDir(dir); // V27: drop the press order stamp too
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
  // across the map), moves the cursor once in the menu or Grimoire,
  // and does nothing during a cinematic or the road walk. Confirm is
  // A, cancel is B, menu is X, start opens the menu in the field
  // and acts as confirm everywhere else. Space on the keyboard
  // matches START: menu in the field, confirm everywhere else.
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
    if (state.mode === 'cinematic') {
      if (a === 'confirm') { advanceCinematic(); return true; }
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
        if (a === 'up') state.menuIndex = (state.menuIndex + MENU_ITEMS.length - 1) % MENU_ITEMS.length;
        else if (a === 'down') state.menuIndex = (state.menuIndex + 1) % MENU_ITEMS.length;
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
      if (state.mode === 'field') {
        state.pressDir = a;
        return true;
      }
      return false;
    }
    if (a === 'menu') {
      if (state.mode === 'menu') { closeMenu(); return true; }
      if (state.mode === 'grimoire') { grimoireBack(); return true; }
      if (state.mode === 'dialogue' || state.mode === 'submenu') return false;
      if (state.mode === 'field') { openMenu(); return true; }
      return false;
    }
    if (a === 'confirm') {
      if (state.mode === 'dialogue' || state.mode === 'submenu') { advanceDialogue(); return true; }
      if (state.mode === 'menu') { menuSelect(); return true; }
      if (state.mode === 'grimoire') { grimoireConfirm(); return true; }
      if (state.mode === 'field') { interact(); return true; }
      return false;
    }
    if (a === 'cancel') {
      if (state.mode === 'menu') { closeMenu(); return true; }
      if (state.mode === 'grimoire') { grimoireBack(); return true; }
      if (state.mode === 'dialogue') { advanceDialogue(); return true; }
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
    p.moving = true; p.moveT = 0;
    // V9-WALK: the first step pose at once, so no idle frame ever
    // shows while a step is in progress. updatePlayer and
    // updateRoadWalk keep cycling frames 1 and 2 from here.
    p.frame = 1;
    return true;
  }

  function updatePlayer(dt) {
    var p = state.player;
    if (p.moving) {
      p.moveT += dt;
      var t = Math.min(1, p.moveT / STEP_MS);
      // V9-WALK: gentle ease in and out of each step, so the sprite
      // slows into each tile instead of stopping dead at the edge.
      var te = stepEase(t);
      p.px = (p.fromX + (p.toX - p.fromX) * te) * TILE;
      p.py = (p.fromY + (p.toY - p.fromY) * te) * TILE;
      // V9-WALK: legs animate for the whole step, not one frozen pose.
      p.frame = walkCycleFrame(p.moveT, p.stepPhase % 2);
      if (t >= 1) {
        p.moving = false;
        p.stepPhase = (p.stepPhase || 0) + 1;
        p.px = p.toX * TILE; p.py = p.toY * TILE;
        // V9-WALK: only settle to the idle frame when no movement
        // input is left. A held key chains into the next step, and
        // the legs must not snap to standing between tiles.
        if (!state.pressDir && !heldDirection()) p.frame = 0;
        var exited = tryExit();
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
    if (state.pressDir) { dir = state.pressDir; state.pressDir = null; }
    else dir = heldDirection();
    if (dir) {
      // Standing on an exit tile and pressing toward the exit is a
      // real attempt to pass the gate, even though the wall beyond
      // blocks a step: the north exit tile (9, 1) on the road has a
      // wall at (9, 0), so without this the sealed gate could never
      // be tried from the spawn tile itself. tryExit still applies
      // its direction and sealed checks, so sideways presses do not
      // fire it.
      if (tileAt(MAPS[state.mapId], state.player.x, state.player.y) === 'E' &&
          ((state.player.y <= 1 && dir === 'up') || (state.player.y >= 13 && dir === 'down'))) {
        state.player.dir = dir;
        if (tryExit(dir)) return;
      }
      // V35 FIX C item 5: bumping a house door (a blocked step toward
      // it) enters too, so standing at the door and pressing toward
      // it works as well as walking up to it. Guild and bank doors
      // are not enterable, so a bump there still does nothing.
      if (!tryStep(dir)) { p.bumpAt = state.lastT || 0; p.bumpDir = dir; tryAutoEnterHouse(); }
    }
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

  function wanderNpc(n, dt) {
    if (n.moving) {
      n.moveT += dt;
      var t = Math.min(1, n.moveT / STEP_MS);
      var te = stepEase(t);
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
      var te = stepEase(t);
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
            if (sx2 === state.player.x && sy2 === state.player.y) continue;
            if (Math.abs(sx2 - w.homeX) + Math.abs(sy2 - w.homeY) > 2 && tileAt(sMap, sx2, sy2) !== 'g') continue;
            var free = true;
            for (var sj = 0; sj < state.wild.length; sj++) {
              if (state.wild[sj] !== w && state.wild[sj].x === sx2 && state.wild[sj].y === sy2) free = false;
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
    if (nx === state.player.x && ny === state.player.y) return;
    // V43 FIXES: never step onto a tile another wild occupies.
    for (var wi = 0; wi < state.wild.length; wi++) {
      if (state.wild[wi] !== w && state.wild[wi].x === nx && state.wild[wi].y === ny) return;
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
    if (state.mode === 'menu' || state.mode === 'grimoire') {
      // D-pad buttons only set held dirs, so step the cursor here once
      // per press, the same fix as the keyboard branch above.
      // V27: use heldDirection so last-pressed-wins applies here too.
      var navDir = heldDirection();
      if (navDir === 'up' || navDir === 'down') {
        if (!state.menuNavLatch) {
          state.menuNavLatch = true;
          if (state.mode === 'menu') state.menuIndex = (state.menuIndex + (navDir === 'up' ? MENU_ITEMS.length - 1 : 1)) % MENU_ITEMS.length;
          else grimoireMove(navDir === 'up' ? -1 : 1);
        }
      } else { state.menuNavLatch = false; }
    }
    if (state.mode === 'field') updatePlayer(dt);
    for (var i = 0; i < state.npcs.length; i++) wanderNpc(state.npcs[i], dt);
    for (var j = 0; j < state.wild.length; j++) wanderWild(state.wild[j], dt);
  }

  // Rendering.
  function camera() {
    var p = state.player;
    var maxX = MAPS[state.mapId].rows[0].length * TILE - VIEW_W;
    var maxY = MAPS[state.mapId].rows.length * TILE - VIEW_H;
    var leadX = 0, leadY = 0;
    if (p.moving) {
      var lv = DIR_VEC[p.dir] || [0, 0];
      leadX = lv[0] * 6; leadY = lv[1] * 6;
    }
    var cx = Math.max(0, Math.min(maxX, Math.round(p.px + TILE / 2 - VIEW_W / 2 + leadX)));
    var cy = Math.max(0, Math.min(maxY, Math.round(p.py + TILE / 2 - VIEW_H / 2 + leadY)));
    /* V43 ANIM (139): the camera used to snap to the player pixel
     * every frame, so each tile step jerked the whole view. The
     * target is now smoothed toward the player at 0.25 per frame,
     * with a 6 px look ahead in the walking direction, so the view
     * glides instead of stepping. The 24 px road walk south lead
     * stays, and the Cragfall glimpse pan now eases in and out on a
     * sine over 1200 ms instead of jumping 40 px for 800 ms and
     * snapping back. The camera snaps once per map load. */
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
    else { state._camX += (cx - state._camX) * 0.25; state._camY += (cy - state._camY) * 0.25; }
    return { x: Math.round(state._camX), y: Math.round(state._camY) };
  }

  function drawSprite(ctx, sheet, dir, frame, sx, sy, bob, scale, lean) {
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
    if (img) {
      var col = frame % 4;
      var row = DIR[dir] || 0;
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
    ctx.fillStyle = bg;
    ctx.fillRect(sx, sy, TILE, TILE);
    var cx = 8 + jx;
    function row(y, x0, x1, color) {
      ctx.fillStyle = color;
      ctx.fillRect(sx + x0, sy + y, x1 - x0 + 1, 1);
    }
    if (variant === 0) {
      // Tall pine: stepped tiers, apex at the tile top.
      var tiers0 = [[0, 7, 8], [1, 6, 9], [2, 6, 9], [3, 5, 10], [4, 5, 10], [5, 4, 11], [6, 4, 11], [7, 3, 12], [8, 3, 12], [9, 2, 13], [10, 2, 13], [11, 1, 14]];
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
        // Wide pine: broad tiers, canopy widest at mid height.
        var tiers1 = [[2, 6, 9], [3, 5, 10], [4, 4, 11], [5, 4, 11], [6, 3, 12], [7, 3, 12], [8, 2, 13], [9, 2, 13], [10, 2, 13], [11, 1, 14]];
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
        // Wide oak: round canopy, light top-left, dark bottom.
        var oak = [[2, 5, 10], [3, 3, 12], [4, 2, 13], [5, 2, 13], [6, 1, 14], [7, 1, 14], [8, 2, 13], [9, 3, 12], [10, 4, 11]];
        for (var oi = 0; oi < oak.length; oi++) {
          var orow = oak[oi];
          var ocol = orow[0] <= 4 ? lite : (orow[0] >= 9 ? deep : mid);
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
      // Lean: canopy drifts right, trunk slants right.
      var tiers2 = [[1, 7, 9], [2, 7, 10], [3, 6, 10], [4, 6, 11], [5, 5, 11], [6, 5, 12], [7, 4, 12], [8, 4, 13], [9, 3, 13], [10, 3, 13], [11, 2, 14]];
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
    } else {
      // Sapling: short, small canopy, thin trunk, one sprout.
      var tiers3 = [[7, 6, 9], [8, 5, 10], [9, 5, 10], [10, 4, 11], [11, 4, 11]];
      for (var ti3 = 0; ti3 < tiers3.length; ti3++) {
        var tr3 = tiers3[ti3];
        row(tr3[0], cx - 8 + tr3[1], cx - 8 + tr3[2], tr3[0] <= 7 ? lite : mid);
        row(tr3[0], cx, cx - 8 + tr3[2], tr3[0] <= 7 ? lite : dark);
      }
      ctx.fillStyle = trunk;
      ctx.fillRect(sx + cx, sy + 12, 1, 4);
      ctx.fillStyle = mid;
      ctx.fillRect(sx + cx + 2, sy + 9, 2, 1);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillRect(sx + cx - 1, sy + 7, 2, 1);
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
      if (gU && tileAt(map, x, y + 1) === '~') return { sheet: TILE_SHEETS.snow, index: 11 };
      var pv = (x + 2 * y) % 4;
      return { sheet: TILE_SHEETS.snow, index: pv === 0 ? 4 : pv === 1 ? 5 : pv === 2 ? 0 : 7 };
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
    // (17,5) and the crate at (18,5).
    if (mapId === 'saltquay' && ch === 'C' && ((x === 17 && y === 5) || (x === 18 && y === 5))) {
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
      if (ch === '#') return { sheet: TILE_SHEETS.interior, index: 3 };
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
      // use it. Every room keeps the red rug (cell 2) and the rooms
      // are told apart by the floor tint wash in drawTile.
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
        if (h === 5) return { sheet: TILE_SHEETS.snow, index: ((x + 3 * y) % 2 === 0) ? 11 : 3 };
        if (h === 7) return { sheet: TILE_SHEETS.snow, index: 12 };
        // V30 SNOW: the plain-snow band (hashes 4, 6, 8, 9) rotates
        // across plain snow (3), drift (11) and wind ripple (12) by
        // (x + 2y), so the field is not one flat repeated tile.
        var sv = (x * 3 + y * 5 + ((x * y) % 7)) % 8;
        return { sheet: TILE_SHEETS.snow, index: sv === 0 ? 11 : sv === 1 ? 12 : 3 };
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
      // its left takes the drift (snow 11); the rest alternate
      // between packed snow (snow 2) and wind ripple (snow 12) by
      // (x + y) % 2, not tileHash, which is constant down column x9.
      if (ch === '.' && snowPath && pathIdx === 2) {
        if (isGrassChar(tileAt(map, x - 1, y))) return { sheet: TILE_SHEETS.snow, index: 11 };
        if ((x + y) % 2 === 0) return { sheet: TILE_SHEETS.snow, index: 2 };
        return { sheet: TILE_SHEETS.snow, index: 12 };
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
      if (ch === 'E') {
        ctx.fillStyle = '#7d6608';
        ctx.fillRect(sx, sy + 7, TILE, 2);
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
        ctx.fillStyle = 'rgba(140,175,210,' + (0.70 + ((tx * 2 + ty) % 3) * 0.08).toFixed(2) + ')';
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
      if (mapId === 'dreamrest' && ch === '.') {
        ctx.fillStyle = 'rgba(70,95,130,0.5)';
        if ((tx + ty) % 2 === 0) {
          ctx.fillRect(sx + 5, sy + 5, 2, 2); ctx.fillRect(sx + 11, sy + 11, 2, 2);
        } else {
          ctx.fillRect(sx + 11, sy + 5, 2, 2); ctx.fillRect(sx + 5, sy + 11, 2, 2);
        }
      }
      // V43 B18 TEMPLE STEPS: the four path tiles directly in front
      // of the temple wall row (row 4, cols 8-11) get a pale stone
      // step tread painted across the foot of each tile, so the
      // temple reads as a temple from the square. The centre tile
      // (9,4) is excluded: it takes the real steps art cell
      // (tile_sq_walls.png index 8) from resolveTile above, and the
      // procedural tread would paint over it. Walkable '.' tiles,
      // the door tile (9,3) and its dialogue are untouched.
      if (mapId === 'dreamrest' && ch === '.' && ty === 4 && tx >= 8 && tx <= 11 && tx !== 9) {
        ctx.fillStyle = '#c9d6e6';
        ctx.fillRect(sx + 1, sy + 10, 14, 5);
        ctx.fillStyle = '#e9eef5';
        ctx.fillRect(sx + 1, sy + 11, 14, 1);
        ctx.fillStyle = '#8a9bb5';
        ctx.fillRect(sx + 1, sy + 10, 14, 1);
        ctx.fillRect(sx + 1, sy + 14, 14, 1);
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
          : mapId === 'saltquay_cottage' ? 'rgba(140,165,185,0.18)'
          : 'rgba(230,190,110,0.18)';
        ctx.fillRect(sx, sy, TILE, TILE);
      }
      /* V42 MAPS: the cottage is a different room, not Harbor House
       * again. Its rugs wash teal-blue over the shared red rug cell
       * and its timber walls wash cool slate, so the second house
       * never reads as the same room. Harbor House keeps its warm
       * amber floor wash above and no wall wash. */
      if (mapId === 'saltquay_cottage' && ch === 'R') {
        ctx.fillStyle = 'rgba(60,130,160,0.45)';
        ctx.fillRect(sx, sy, TILE, TILE);
      }
      if (mapId === 'saltquay_cottage' && ch === '#') {
        ctx.fillStyle = 'rgba(120,150,185,0.22)';
        ctx.fillRect(sx, sy, TILE, TILE);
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
          ctx.fillStyle = '#c8bda8';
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
            ctx.fillStyle = '#c8a878';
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
        if (tileHash(tx, ty) === 1) {
          ctx.fillStyle = 'rgba(90,100,110,0.7)';
          ctx.fillRect(sx + 5, sy + 6, 2, 2); ctx.fillRect(sx + 10, sy + 11, 2, 2);
        } else if (tileHash(tx, ty) === 6) {
          ctx.fillStyle = 'rgba(200,205,215,0.8)';
          ctx.fillRect(sx + 7, sy + 8, 2, 2);
        }
      }
      if (mapId === 'dreamrest' && ch === ',') {
        if (tileHash(tx, ty) === 9) {
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.fillRect(sx + 5, sy + 4, 2, 2);
          ctx.fillStyle = 'rgba(170,200,230,0.7)';
          ctx.fillRect(sx + 11, sy + 10, 2, 2);
          // V57 SPARKLE: a plus-shaped glint on the hash 9 tiles,
          // so the sparkle reads as glint, not speckle.
          ctx.fillStyle = 'rgba(255,255,255,0.95)';
          ctx.fillRect(sx + 7, sy + 7, 2, 2);
          ctx.fillRect(sx + 7, sy + 5, 1, 1);
          ctx.fillRect(sx + 7, sy + 10, 1, 1);
          ctx.fillRect(sx + 5, sy + 7, 1, 1);
          ctx.fillRect(sx + 10, sy + 7, 1, 1);
        } else if (tileHash(tx, ty) === 8) {
          ctx.fillStyle = 'rgba(170,200,230,0.7)';
          ctx.fillRect(sx + 7, sy + 12, 2, 2);
        } else if (tileHash(tx, ty) === 6) {
          // V55 OVERWORLD: a third sparkle hash, so the snow field
          // carries a little more glint between the drifts. Same
          // 2px dots, mirrored offsets from the hash 9 pair.
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.fillRect(sx + 11, sy + 5, 2, 2);
          ctx.fillStyle = 'rgba(170,200,230,0.7)';
          ctx.fillRect(sx + 4, sy + 11, 2, 2);
        } else if (tileHash(tx, ty) === 3) {
          // V57 SPARKLE: a fourth glint hash, so the open snow
          // carries sparkle between the drifts, not only on the
          // ponds. Same 2px dots, fresh offsets.
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.fillRect(sx + 4, sy + 12, 2, 2);
          ctx.fillStyle = 'rgba(170,200,230,0.7)';
          ctx.fillRect(sx + 11, sy + 4, 2, 2);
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
      if (mapId === 'dreamrest' && ch === '~') {
        var iceH = tileHash(tx, ty);
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        if (tileAt(m, tx, ty - 1) === ',') {
          ctx.fillRect(sx, sy, TILE, 2);
          ctx.fillRect(sx + ((tx * 3) % 8), sy + 2, 5, 1);
        }
        if (tileAt(m, tx, ty + 1) === ',') {
          ctx.fillRect(sx, sy + 14, TILE, 2);
          ctx.fillRect(sx + ((tx * 5) % 8), sy + 13, 5, 1);
        }
        if (tileAt(m, tx - 1, ty) === ',') {
          ctx.fillRect(sx, sy, 2, TILE);
          ctx.fillRect(sx + 2, sy + ((ty * 3) % 8), 1, 5);
        }
        if (tileAt(m, tx + 1, ty) === ',') {
          ctx.fillRect(sx + 14, sy, 2, TILE);
          ctx.fillRect(sx + 13, sy + ((ty * 5) % 8), 1, 5);
        }
        if (iceH === 9) {
          ctx.fillRect(sx + 5, sy + 4, 2, 2);
          ctx.fillStyle = 'rgba(170,200,230,0.8)';
          ctx.fillRect(sx + 11, sy + 10, 2, 2);
        }
        // V57 POND RIMS: the ponds are stepped diamonds of square
        // tiles, so their corners read as blocky steps. Each water
        // tile whose diagonal neighbour is open snow gets that
        // corner cut off in snow colour with a white lip along the
        // cut, so the pool reads round, not stepped. Straight edges
        // keep the rim above; only outer corners are cut.
        var snowC = '#eaf3fc';
        if (tileAt(m, tx - 1, ty - 1) === ',') {
          ctx.fillStyle = snowC;
          ctx.fillRect(sx, sy, 4, 1); ctx.fillRect(sx, sy + 1, 3, 1);
          ctx.fillRect(sx, sy + 2, 2, 1); ctx.fillRect(sx, sy + 3, 1, 1);
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.fillRect(sx + 4, sy, 1, 1); ctx.fillRect(sx + 3, sy + 1, 1, 1);
          ctx.fillRect(sx + 2, sy + 2, 1, 1); ctx.fillRect(sx + 1, sy + 3, 1, 1);
        }
        if (tileAt(m, tx + 1, ty - 1) === ',') {
          ctx.fillStyle = snowC;
          ctx.fillRect(sx + 12, sy, 4, 1); ctx.fillRect(sx + 13, sy + 1, 3, 1);
          ctx.fillRect(sx + 14, sy + 2, 2, 1); ctx.fillRect(sx + 15, sy + 3, 1, 1);
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.fillRect(sx + 11, sy, 1, 1); ctx.fillRect(sx + 12, sy + 1, 1, 1);
          ctx.fillRect(sx + 13, sy + 2, 1, 1); ctx.fillRect(sx + 14, sy + 3, 1, 1);
        }
        if (tileAt(m, tx - 1, ty + 1) === ',') {
          ctx.fillStyle = snowC;
          ctx.fillRect(sx, sy + 15, 4, 1); ctx.fillRect(sx, sy + 14, 3, 1);
          ctx.fillRect(sx, sy + 13, 2, 1); ctx.fillRect(sx, sy + 12, 1, 1);
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.fillRect(sx + 4, sy + 15, 1, 1); ctx.fillRect(sx + 3, sy + 14, 1, 1);
          ctx.fillRect(sx + 2, sy + 13, 1, 1); ctx.fillRect(sx + 1, sy + 12, 1, 1);
        }
        if (tileAt(m, tx + 1, ty + 1) === ',') {
          ctx.fillStyle = snowC;
          ctx.fillRect(sx + 12, sy + 15, 4, 1); ctx.fillRect(sx + 13, sy + 14, 3, 1);
          ctx.fillRect(sx + 14, sy + 13, 2, 1); ctx.fillRect(sx + 15, sy + 12, 1, 1);
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.fillRect(sx + 11, sy + 15, 1, 1); ctx.fillRect(sx + 12, sy + 14, 1, 1);
          ctx.fillRect(sx + 13, sy + 13, 1, 1); ctx.fillRect(sx + 14, sy + 12, 1, 1);
        }
      }
      // V52 BANK REEDS AND SHORE ROCK: the old reed tufts painted
      // 1px strokes on the water tiles themselves and were invisible
      // at play scale. Reeds now grow on the grass bank tiles next
      // to the pond, tall stems with tan seed heads rising from the
      // water-side edge, plus one gray shore rock, so the pond has
      // a visible organic shoreline. The pond tiles are fixed, so
      // the bank tiles are named, not hashed.
      if (mapId === 'road' && ch === ',' && ((tx === 16 && ty === 5) || (tx === 14 && ty === 7))) {
        var rBaseX = (tx === 16) ? sx + 7 : sx + 11;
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
            ctx.fillStyle = tr[0] <= 2 ? '#4ca84c' : '#266e2c';
            ctx.fillRect(sx + tr[1] * pu, sy + tr[0] * pu, (8 - tr[1]) * pu, pu);
            ctx.fillStyle = tr[0] <= 2 ? '#4ca84c' : '#348c38';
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
        } else if (mapId === 'dreamrest' && t.sheet === TILE_SHEETS.snow && t.index === 6) {
          // V57 BORDER TREES: the V52 1-2px accents were invisible
          // at play scale, so the pines still read as cloned blobs.
          // Border tiles only (true border coordinates, so the row
          // 1 posts and gate flanks keep their base art): full
          // repaint with one of four pine silhouettes plus jitter.
          // The variant key varies down a column and along a row
          // with no adjacent repeat; the jitter key varies too.
          if (ty === 0 || ty === 14 || tx === 0 || tx === 19) {
            var v57v = (tx * 3 + ty * 7 + ((tx * ty) % 5)) % 4;
            if (v57v < 0) { v57v += 4; }
            var v57j = ((tx * 3 + ty * 7 + ((tx * ty) % 3)) % 5) - 2;
            paintBorderTree(ctx, sx, sy, v57v, v57j, true);
          }
        } else if (mapId !== 'saltquay' && t.sheet === TILE_SHEETS.nature &&
            (t.index === 8 || t.index === 9 || t.index === 10)) {
          // V57 BORDER TREES: same full repaint as the snow pines
          // above, grass palette. Border tiles only: interior '#'
          // tiles (house side walls) keep their base art, so no
          // tree sprouts on a wall.
          if (ty === 0 || ty === 14 || tx === 0 || tx === 19) {
            var v57v2 = (tx * 3 + ty * 7 + ((tx * ty) % 5)) % 4;
            if (v57v2 < 0) { v57v2 += 4; }
            var v57j2 = ((tx * 3 + ty * 7 + ((tx * ty) % 3)) % 5) - 2;
            paintBorderTree(ctx, sx, sy, v57v2, v57j2, false);
          }
        } else if (mapId === 'saltquay' && t.sheet === TILE_SHEETS.sqDecor && t.index === 6) {
          // V57 BORDER TREES: Saltquay side borders are stone wall
          // north and south, but the sides are sqDecor trees. Same
          // four-variant repaint as the grass maps, so Saltquay
          // borders vary too. Border columns only.
          if (tx === 0 || tx === 19) {
            var v57v3 = (tx * 3 + ty * 7 + ((tx * ty) % 5)) % 4;
            if (v57v3 < 0) { v57v3 += 4; }
            var v57j3 = ((tx * 3 + ty * 7 + ((tx * ty) % 3)) % 5) - 2;
            paintBorderTree(ctx, sx, sy, v57v3, v57j3, false);
          }
        }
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
      }
      if (mapId === 'dreamrest' && t.sheet === TILE_SHEETS.snow && t.index === 8) {
        var rOx2 = 2 + ((tx + 2 * ty) % 3) * 2;
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillRect(sx + rOx2, sy + 3, 5, 1);
        ctx.fillStyle = 'rgba(140,160,185,0.7)';
        ctx.fillRect(sx + rOx2, sy + 13, 5, 1);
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
          ctx.fillStyle = '#20242a';
          ctx.fillRect(sx + 3, sy + 1, 10, 6);
          ctx.fillStyle = '#ffd65a';
          ctx.fillRect(sx + 5, sy + 2, 6, 4);
          ctx.fillRect(sx + 2, sy + 3, 1, 2);
          ctx.fillRect(sx + 13, sy + 3, 1, 2);
          ctx.fillStyle = '#20242a';
          ctx.fillRect(sx + 7, sy + 7, 2, 6);
          ctx.fillStyle = '#8a93a5';
          ctx.fillRect(sx + 5, sy + 13, 6, 3);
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
      // V19 LETTER TABLE: the Home letter table at (12,5) draws as a
      // plain table cell, so a small white envelope with a V fold
      // and a red wax dot is painted on top of it. V20 (F20): the
      // table moved down from (12,4) so the envelope clears the
      // header pill at spawn.
      if (mapId === 'gatehollow_home' && tx === 12 && ty === 5) {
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
    var boxH = 52;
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
    wrapText(ctx, text, textX, by + 5, textW, 11, fit.fontPx);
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

  /* TEXTBOX-FIT v10: Grimoire detail pages. A detail entry holds up
   * to 6 logical lines, each wrapping to as many as 4 visual lines
   * at 11px, but the panel only fits 8 visual lines above the footer
   * (y58 to VIEW_H-28). The old code drew every line and checked the
   * guard after, so the guide entry smeared its 4th line across the
   * footer and its last two lines never drew at all. Pages are cut
   * on visual lines at 11px, 12px a line plus 2px after each logical
   * line, so a page never crosses the footer. */
  function grimoireDetailPages(entry) {
    var mctx = textMeasureCtx();
    mctx.font = '11px monospace';
    var LIMIT = (VIEW_H - 28) - 58;
    var pages = [[]];
    var height = 0;
    (entry.lines || []).forEach(function (ln) {
      var wl = wrapLinesFor(mctx, ln, VIEW_W - 24);
      for (var i = 0; i < wl.length; i++) {
        var h = 12 + ((i === wl.length - 1) ? 2 : 0);
        if (height > 0 && height + h > LIMIT) { pages.push([]); height = 0; }
        pages[pages.length - 1].push({ text: wl[i], h: h });
        height += h;
      }
    });
    return pages;
  }

  function drawGrimoire(ctx) {
    var entries = buildGrimoireEntries();
    var shown = state.grimoireDetail >= 0 ? entries[state.grimoireDetail] : entries[state.grimoireIndex];
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(4, 4, VIEW_W - 8, VIEW_H - 8);
    ctx.strokeStyle = '#1a1a2e';
    ctx.lineWidth = 2;
    ctx.strokeRect(5, 5, VIEW_W - 10, VIEW_H - 10);
    ctx.fillStyle = '#1a1a2e';
    ctx.font = '12px monospace';
    ctx.textBaseline = 'top';
    ctx.fillText('GRIMOIRE', 12, 10);
    ctx.font = '10px monospace';
    ctx.fillStyle = '#5d6d7e';
    ctx.fillText('Wiki and contact book', 12, 26);
    if (state.grimoireDetail >= 0) {
      ctx.fillStyle = '#1a1a2e';
      ctx.font = '11px monospace';
      ctx.fillText(shown.title, 12, 42);
      var pages = grimoireDetailPages(shown);
      var pageIdx = Math.min(state.grimoirePage || 0, pages.length - 1);
      var y = 58;
      pages[pageIdx].forEach(function (v) {
        ctx.fillText(v.text, 12, y);
        y += v.h;
      });
      ctx.font = '10px monospace';
      ctx.fillStyle = '#5d6d7e';
      if (pages.length > 1 && pageIdx < pages.length - 1) {
        ctx.fillText('A: next page ' + (pageIdx + 1) + '/' + pages.length + '  B: back  X: close', 12, VIEW_H - 16);
      } else if (pages.length > 1) {
        ctx.fillText('A: back to list  B: back  X: close', 12, VIEW_H - 16);
      } else {
        ctx.fillText('A or B: back to the list  X: close', 12, VIEW_H - 16);
      }
    } else {
      for (var i = 0; i < entries.length; i++) {
        var yy = 44 + i * 18;
        if (i === state.grimoireIndex) ctx.fillText('>', 12, yy);
        ctx.fillStyle = '#1a1a2e';
        ctx.font = '11px monospace';
        ctx.fillText(entries[i].title, 24, yy);
      }
      ctx.font = '10px monospace';
      ctx.fillStyle = '#5d6d7e';
      wrapText(ctx, shown.sub, 12, 44 + entries.length * 18 + 4, VIEW_W - 24, 12, 10);
      ctx.fillText('A: open  B or X: close', 12, VIEW_H - 16);
    }
    ctx.restore();
  }

  function drawMenu(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Menu art, the same ov3_menu_panel.png the engine menu draws
    // behind its list with drawScreenBg: full view, so the list sits
    // inside the art's blue interior. The art is 512x384 and the
    // view is 256x192, the same 4:3 aspect, so nothing stretches.
    // If the art has not loaded yet, a dark blue panel with a gold
    // border stands in so the items stay readable.
    var panelImg = ov3Image('ov3_menu_panel.png');
    if (ov3Ready(panelImg)) {
      ctx.drawImage(panelImg, 0, 0, VIEW_W, VIEW_H);
    } else {
      ctx.fillStyle = '#1a2a6b';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.strokeStyle = '#e8c838';
      ctx.lineWidth = 3;
      ctx.strokeRect(20, 34, VIEW_W - 40, 126);
    }
    // List inset inside the panel's blue interior, the same inset
    // the engine menu uses (x24, first item y38): at this scale the
    // art's blue interior runs about x20 to x236 and y34 to y158,
    // so no item straddles the gold border. Seven items, order and
    // selection behavior unchanged; the selected item gets the gold
    // highlight bar the engine menu list uses. V51 TICK: pitch 14,
    // not 16, so the 7th item ends at y122, clear of the wallet
    // strip at y132. At 16 the 7th row landed exactly on it.
    ctx.textBaseline = 'top';
    ctx.font = '12px monospace';
    for (var i = 0; i < MENU_ITEMS.length; i++) {
      var y = 38 + i * 14;
      if (i === state.menuIndex) {
        ctx.fillStyle = 'rgba(232,200,56,' + (0.85 + 0.15 * Math.sin(Date.now() / 350)).toFixed(3) + ')';
        ctx.fillRect(20, y - 1, VIEW_W - 40, 15);
        ctx.strokeStyle = '#20242a';
        ctx.lineWidth = 1;
        ctx.strokeRect(20.5, y - 0.5, VIEW_W - 41, 14);
        ctx.fillStyle = '#101030';
        ctx.font = 'bold 12px monospace';
        ctx.fillText('> ' + MENU_ITEMS[i], 24 + Math.round(1 + Math.sin(Date.now() / 400)), y);
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.font = '12px monospace';
        ctx.fillText('  ' + MENU_ITEMS[i], 24, y);
      }
    }
    // Wallet Cr readout at the bottom of the pause menu, below the
    // seven menu items, which keep their order. Reads the same wallet
    // state as the Bag screen, so the 1,000,000 Cr Trial Battle 1
    // bounty is visible here as soon as it lands. It sits at y134
    // on its own dark strip, fully inside the panel interior, clear
    // of the bottom gold border that used to clip it.
    // The map title is NOT drawn here: the header pill in render()
    // already draws it once, and drawing it here doubled it.
    ctx.font = '10px monospace';
    ctx.fillStyle = 'rgba(5,5,15,0.62)';
    ctx.fillRect(20, 132, 120, 14);
    ctx.fillStyle = '#c8c8e8';
    ctx.fillText('Cr: ' + formatCr(walletCr()), 24, 134);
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
    var el = document.getElementById('fed13-location');
    if (!el) return;
    var text = MAPS[state.mapId].name + ' - ' + PERIODS[state.period].label;
    if (state._locText !== text) { state._locText = text; el.textContent = text; }
  }
  function setFieldHint(text) {
    if (typeof document === 'undefined') return;
    var el = document.getElementById('fed13-field-hint');
    if (!el) return;
    var t = text || '';
    if (state._fieldHint !== t) { state._fieldHint = t; el.textContent = t; }
  }

  function render() {
    var ctx = state.ctx;
    if (!ctx) return;
    if (state.mode === 'cinematic') { drawCinematic(ctx); return; }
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
          ctx.save();
          ctx.fillStyle = 'rgba(255,255,255,' + foamA.toFixed(3) + ')';
          ctx.fillRect(shmX * TILE - cam.x, shmY * TILE - cam.y, TILE, 2);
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
        var alpha = 0.35 * (1 - age / dLife);
        if (alpha <= 0) return;
        var dR = 2 + age / 200;
        var dsx = d.x * TILE - cam.x + 8 + (d.dx || 0), dsy = d.y * TILE - cam.y + 13 - age / 150;
        ctx.save();
        ctx.fillStyle = 'rgba(220,210,190,' + alpha.toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(dsx - 3, dsy, dR, 0, Math.PI * 2); ctx.fill();
        ctx.arc(dsx, dsy - 2, dR, 0, Math.PI * 2); ctx.fill();
        ctx.arc(dsx + 3, dsy, dR, 0, Math.PI * 2); ctx.fill();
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
    // packed column falls back to the least-overlapping candidate
    // instead of the old hint clamp. V15 ROOF KEEP-OUT: the same
    // search also clears building roofs (G/B/H/M tiles), so a
    // label in a crowded Saltquay framing cannot land across a
    // roof; the fallback scores a roof hit like a sprite hit.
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
     * V55 OVERWORLD: the pill padding is 3px, not 2, and the
     * text x minimum is 17, so the pill left edge stays at x14.
     * The freeroam "sliced" bar was the first glyph, not the
     * pill: labelX is fractional (measureText returns fractions
     * like 48.16), and fillText at a fractional x drops or dims
     * the first glyph's 1px edge column (measured live: "Goblin
     * Lv5" drawn at x20.5 loses a full ink column, at x20.3 its
     * left column falls to alpha 96). Every placed x and top is
     * rounded to a whole pixel below, so glyphs land on whole
     * pixels with full ink width. */
    var PILL_PAD = 3;
    var PILL_LEFT_MIN = 17;
    var PILL_RIGHT_MAX = VIEW_W - 16;
    var spriteBoxes = [];
    function spriteBox(sx, sy) {
      return { x: sx - 8 - 1, y: sy - 18 - 1, w: 34, h: 34 };
    }
    state.wild.forEach(function (w) { spriteBoxes.push(spriteBox(w.px - cam.x, w.py - cam.y)); });
    state.npcs.forEach(function (n) { spriteBoxes.push(spriteBox(n.px - cam.x, n.py - cam.y)); });
    spriteBoxes.push(spriteBox(state.player.px - cam.x, state.player.py - cam.y));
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
    // V18 LABEL CAP: only the 3 wilds nearest the player get labels,
    // so Saltquay (5) and the road (8) stop forming a label wall.
    // Render-only: no wild is moved or removed, and the keep-out
    // pass below only places these 3, so a far label can no longer
    // push a near one (like the Wisp) away from its sprite.
    // V43 A20: Pilgrim Road caps to the nearest 1 wild only, so the
    // road never shows a label row again. Other wild maps keep 3.
    // Labels are not removed entirely; that needs a scope call.
    var labelWilds = TOWN_SAFE[state.mapId] ? [] : state.wild.slice();
    labelWilds.sort(function (a, b) {
      var da = Math.abs(a.px - state.player.px) + Math.abs(a.py - state.player.py);
      var db = Math.abs(b.px - state.player.px) + Math.abs(b.py - state.player.py);
      return da - db;
    });
    labelWilds = labelWilds.slice(0, state.mapId === 'road' ? 1 : 3);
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
      // + PILL_PAD stays at or inside PILL_RIGHT_MAX (x240). If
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
      labelRects.push({ text: wildLabel, x: labelX, top: aboveTop, w: labelW, sy: sy, sx: w.px - cam.x, aboveTop: aboveTop, belowTop: belowTop, hidden: anchorHidden });
    });
    ctx.restore();
    // V47 ANCHOR: place top to bottom so a placed label never moves.
    // Each label tries ONLY its two natural slots (directly above
    // or directly below its sprite, 3px gap, stem drawn) plus one
    // 12px step away from each, with at most a 6px horizontal
    // nudge, taking the first slot clear of every sprite box and
    // every placed label. The old search walked 12 steps up and
    // down and shifted up to 60px sideways, so a label whose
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
      if (pillHitsSprite(x, top, r.w)) { return false; }
      /* V15 ROOF KEEP-OUT: a slot across a roof is not free. */
      if (pillHitsRoof(x, top, r.w)) { return false; }
      /* V21 WATER KEEP-OUT: a slot across open water is not free. */
      if (pillHitsWater(x, top, r.w)) { return false; }
      var probeRect = { x: x, top: top, w: r.w };
      return !labelHits(probeRect, placedLabels);
    }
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
      var cands = [Math.round(r.aboveTop), Math.round(r.belowTop)];
      var shifts = [0, -6, 6];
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
      if (!placed) {
        // Best-effort fallback: fewest sprite hits, then fewest
        // label hits, then closest to the natural above spot.
        // V26 HIDE WHEN CROWDED: the fallback below used to place
        // the least-bad slot even when every candidate crossed a
        // sprite, a roof or water, so a packed Saltquay framing
        // still drew a pill across two sprites (v26 before run:
        // "Whelp Lv6" at x180 top145 over the Goblin and an NPC,
        // "Goblin Lv5" over the Whelp and Puk). A hidden label is
        // better than an unreadable one: the wild is still visible
        // as a sprite, the label returns next frame when the
        // wild or NPC moves, and the 3-label cap already hides
        // far wilds the same way. So the fallback only places a
        // fully clear slot; anything else hides this label.
        var best = null, bestScore = null, bestHits = 0;
        for (var fi = 0; fi < cands.length; fi++) {
          var ft = cands[fi];
          if (ft < LABEL_TOP_MIN || ft > LABEL_TOP_MAX) { continue; }
          for (var fj = 0; fj < shifts.length; fj++) {
            var fx = Math.round(r.x + shifts[fj]);
            if (fx < PILL_LEFT_MIN) { fx = PILL_LEFT_MIN; }
            if (fx > PILL_RIGHT_MAX - PILL_PAD - r.w) { fx = Math.floor(PILL_RIGHT_MAX - PILL_PAD - r.w); }
            var sh = pillHitsSprite(fx, ft, r.w) ? 1 : 0;
            /* V15 ROOF KEEP-OUT: a fallback slot across a roof
             * costs the same as one across a sprite. V18: the
             * distance term is heavier, so a near slot wins over a
             * far clear one and the label stays by its sprite. Wall
             * tiles below the roofline were already in roofBoxes
             * (every building tile), so the Slime wall collisions
             * came from this fallback under crowding, which the
             * 3-label cap above removes. */
            var rh = pillHitsRoof(fx, ft, r.w) ? 1 : 0;
            /* V21 WATER KEEP-OUT: a fallback slot across open water
             * costs the same as one across a roof or a sprite. */
            var wh = pillHitsWater(fx, ft, r.w) ? 1 : 0;
            var lh = labelHits({ x: fx, top: ft, w: r.w }, placedLabels) ? 1 : 0;
            /* V24 D1/D2/D18/D19: a label landing on another label
             * garbles both into one unreadable pill ("Whe Goblin
             * Lv5", "Gob Whelp Lv6"), so a label hit costs 10000,
             * far more than a roof or water hit (1000) or a sprite
             * hit (100). The old weights scored a label hit at 10,
             * cheaper than one sprite hit, so the fallback chose
             * the garbled slot whenever every candidate touched a
             * sprite. Same-top labels are a collision by this
             * scoring even when both wilds sit at the same screen
             * height: the loser is pushed down a row by the repair
             * sweep below. */
            var score = sh * 100 + rh * 1000 + wh * 1000 + lh * 10000 + Math.abs(ft - r.aboveTop) / 8 + Math.abs(fx - r.x) / 40;
            if (bestScore === null || score < bestScore) { bestScore = score; best = { top: ft, x: fx }; bestHits = sh + rh + wh + lh; }
          }
        }
        /* V26: place only a fully clear slot. Any hit at all hides
         * the label this frame instead of drawing it across a
         * sprite, roof, water or another label. A hidden label is
         * not placed, so it cannot push later labels away. */
        if (best && bestHits === 0) { r.top = best.top; r.x = best.x; }
        else { r.hidden = true; }
      }
      if (!r.hidden) { placedLabels.push(r); }
    });
    /* V24 D1/D2/D18/D19 REPAIR SWEEP: the free search above already
     * refuses label, roof and water hits, but the best-effort
     * fallback can still land a pill on another pill, a roof or
     * water when the column is packed, which is exactly how "Whe
     * Goblin Lv5", "Gob Whelp Lv6" and the Slime roof labels
     * happened. After placement, walk the labels top to bottom and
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
        drawSprite(ctx, w.sheet, w.dir, w.frame, w.px - cam.x, w.py - cam.y, bob + hop, 0.625);
      }});
    });
    state.npcs.forEach(function (n) {
      actors.push({ kind: 'npc', y: n.py, draw: function () {
        // V35 FIX C item 4: NPCs draw at the same 0.625 world scale
        // as wild Wildlife and the player, so no one towers.
        var nBob = n.moving ? walkBobForFrame(n.frame) : Math.round(Math.sin((state.lastT || 0) / 900 + (n.swaySeed || 0)) * 1);
        var nLean = n.moving ? (n.dir === 'right' ? 1 : n.dir === 'left' ? -1 : 0) : 0;
        drawSprite(ctx, n.sheet, n.dir, n.frame, n.px - cam.x, n.py - cam.y, nBob, 0.625, nLean);
      }});
    });
    actors.push({ kind: 'player', y: state.player.py, draw: function () {
      var p = state.player;
      var bob = walkBobForFrame(p.frame);
      var lean = p.moving ? (p.dir === 'right' ? 1 : p.dir === 'left' ? -1 : 0) : 0;
      var bumpY = 0;
      if (p.bumpAt && (state.lastT || 0) - p.bumpAt < 90) {
        var bv = DIR_VEC[p.bumpDir] || [0, 0];
        lean += bv[0]; bumpY = bv[1];
      }
      // V35 FIX C item 4: the player draws at the 0.625 world scale
      // (20px), matching NPCs and wild Wildlife, instead of 32px.
      drawSprite(ctx, 'player', p.dir, p.frame, p.px - cam.x, p.py - cam.y + bumpY, bob, 0.625, lean);
    }});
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
        drawSprite(ctx, rw.sheet, 'down', 0, rwx, rwy, rwBob + rwHop, 0.625);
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
      var duskMix = periodTintBlend(state.lastT || 0).eveningMix;
      ctx.fillStyle = periodTintBlend(state.lastT || 0).flat;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      var dusk = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      dusk.addColorStop(0, 'rgba(16,16,58,' + (0.62 * duskMix).toFixed(3) + ')');
      dusk.addColorStop(0.55, 'rgba(40,26,74,' + (0.45 * duskMix).toFixed(3) + ')');
      dusk.addColorStop(1, 'rgba(255,130,55,' + (0.28 * duskMix).toFixed(3) + ')');
      ctx.fillStyle = dusk;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    } else {
      var blend = periodTintBlend(state.lastT || 0);
      ctx.fillStyle = blend.flat;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    /* V42 MAPS: Dreamrest morning is cold, not Gatehollow morning
     * again. A blue wash plus a white snow glare at the top sets the
     * snow town apart in every period. Lamp posts cast a warm pool
     * on the snow around them in every period, not only at evening. */
    if (state.mapId === 'dreamrest' && !INTERIOR_MAPS[state.mapId]) {
      ctx.save();
      ctx.fillStyle = 'rgba(120,170,235,0.10)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      var glare = ctx.createLinearGradient(0, 0, 0, 48);
      glare.addColorStop(0, 'rgba(255,255,255,0.10)');
      glare.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glare;
      ctx.fillRect(0, 0, VIEW_W, 48);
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
      // of x14 and its right edge at or left of x240; it can never
      // touch the frame strips.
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
      if (pillHitsWater(lr.x, lr.top, lr.w) || pillHitsRoof(lr.x, lr.top, lr.w)) { return; }
      ctx.save();
      ctx.textBaseline = 'top';
      ctx.font = '8px monospace';
      // V33 STEM: a 1px gold stem joins the pill to its own sprite
      // when the pill sits straight above or below it and the gap
      // is short, so the label reads as attached, not floating.
      // Placement is untouched: the stem only draws, it never moves
      // a label, and a far-pushed label gets no stem.
      var stemX = Math.round(lr.x + lr.w / 2);
      var sTop = lr.sy - 18, sBot = lr.sy + 14;
      if (stemX >= lr.sx - 8 && stemX <= lr.sx + 24) {
        ctx.fillStyle = 'rgba(217,164,65,0.9)';
        if (lr.top + 9 < sTop && sTop - (lr.top + 9) <= 14) {
          ctx.fillRect(stemX, lr.top + 9, 1, sTop - (lr.top + 9));
        } else if (lr.top > sBot && lr.top - sBot <= 14) {
          ctx.fillRect(stemX, sBot, 1, lr.top - sBot);
        }
      }
      ctx.fillStyle = 'rgba(0,0,0,0.85)';
      ctx.fillRect(lr.x - PILL_PAD, lr.top - 1, lr.w + 2 * PILL_PAD, 10);
      ctx.strokeStyle = 'rgba(217,164,65,0.9)';
      ctx.lineWidth = 1;
      ctx.strokeRect(lr.x - PILL_PAD + 0.5, lr.top - 0.5, lr.w + 2 * PILL_PAD - 1, 9);
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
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
        setFieldHint('');
      }
    }
    if (state.roadWalk && state.mode === 'roadwalk') {
      setFieldHint('Auto walk. Press A to skip.');
    }
    if (state.roadWalk && state.mode === 'dialogue' && state.dialogue) {
      setFieldHint('Auto walk. Press A to continue.');
    }
    if (state.mode === 'transition' && state._mapTrans) {
      var trP = Math.min(1, (Date.now() - state._mapTrans.start) / 250);
      ctx.fillStyle = 'rgba(0,0,0,' + (trP * trP).toFixed(3) + ')';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    } else if (state._mapFadeIn) {
      var fiP = Math.min(1, (Date.now() - state._mapFadeIn) / 400);
      if (fiP < 1) {
        ctx.fillStyle = 'rgba(0,0,0,' + (1 - fiP).toFixed(3) + ')';
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      } else { state._mapFadeIn = 0; }
    }
  }

  function loop(t) {
    if (!state.running) return;
    var dt = state.lastT ? Math.min(100, t - state.lastT) : 16;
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
    if (state.gateSealPending) {
      state.gateSealPending = false;
      if (isHomeTown(state.mapId) && FED13.state.flags && !FED13.state.flags.gateSealed && !state.gateSealed) {
        storyTrigger('gateSeals', {});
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
    update(dt);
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
          btn.addEventListener('pointerdown', function (e) { htmlActionDown(action, e); });
        }
        // Swallow the compatibility click that follows a pointer tap:
        // every button below fires on pointerdown only, so a click
        // must never act a second time. The old onclick attributes
        // are gone from index.html; this is the guard if one returns.
        btn.addEventListener('click', function (e) { e.preventDefault(); });
        btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      })(btns[i]);
    }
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
        menuIndex: state.menuIndex, grimoireIndex: state.grimoireIndex, mode: state.mode };
    } else if (window.FED13 && typeof window.FED13.press === 'function') {
      window.FED13.press(dir);
    }
  }
  // V27, TAP VS HOLD: a quick tap must step exactly once, a hold must
  // walk without stalling, and neither may double-step. The hold
  // already steps through state.held while the button is down, so on
  // release this checks whether anything moved during the hold: player
  // position, a step still in progress, a menu or Grimoire cursor
  // move, or a mode change (battle, dialogue). If nothing moved, the
  // press was a tap and handlePress queues exactly one step (field)
  // or one cursor move (menu, Grimoire). If something moved, nothing
  // is queued, so a hold never adds a bonus step on release.
  function htmlDirUp(dir, e) {
    if (e) e.preventDefault();
    if (!htmlHold || htmlHold.dir !== dir) { clearHeldDir(dir); return; }
    var h = htmlHold; htmlHold = null;
    clearHeldDir(dir);
    var moved = (state.player.x !== h.x || state.player.y !== h.y || state.player.moving);
    var menuMoved = (state.menuIndex !== h.menuIndex || state.grimoireIndex !== h.grimoireIndex);
    var modeChanged = (state.mode !== h.mode);
    if (!moved && !menuMoved && !modeChanged) handlePress(dir);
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
      canvas.style.width = (typeof window !== 'undefined' && window.innerWidth && window.innerWidth <= 430) ? '384px' : '448px';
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
      if (opts && opts.mapId) { state.mapId = opts.mapId; }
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
        if (FED13.state.flags.saltquayArrived) { state.saltquayArrived = true; state.visitedSaltquay = true; }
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
        var save = loadSave();
        if (save && save.mapId && MAPS[save.mapId]) {
          state.gateSealed = !!save.gateSealed;
          state.visitedSaltquay = !!save.visitedSaltquay;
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
        FED13.state.flags.roadDownPending = false;
        state.gateSealPending = true;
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
      return overworld;
    },
    resetForNewGame: function () {
      state.everStarted = false;
      state.gateSealPending = false;
      clearHeld(); // V27: a new game starts with no held direction
      state.gateSealed = false;
      state.visitedSaltquay = false;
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
