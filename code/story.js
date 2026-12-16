/* FED-13 story module. Batch 1, code worker C5, story and cutscenes.
 *
 * Source of truth: fed-13-complete-story.md (the whole story in order).
 * Style rule: fed-13-ds-style-guide.md section 9 and section 11D rule 8.
 * Every scene is dialogue with static portraits plus text. No voice acting.
 * The school road Ghoul scene also carries staging beats: background art
 * plus overworld and battle sprites on the top screen, one beat per line.
 * All art is generated from scratch. No ripped Nintendo sprites.
 * Names are Mankind, Bondkin, Wildlife. The bank is the Monster Bank.
 * The Gilded Voice sits above The Thirteen as the 14th. The king is King Malachar Duskspire. Elf is Bondkin bloodline 001.
 * Totem Spirit of Elf is Starwarden.
 * All asset paths are relative: assets/<filename>.
 * No em dashes in any visible text in this file.
 *
 * DRAFT NAMES (the complete story leaves these open for Git-FED revision):
 * rival girl Sera, male neighbor Theo, Elderkin arc Bondkin Halden
 * (DRAFT FOR GIT-FED REVISION, renamed from Bram to end the collision
 * with Guildmaster Bram Hollis),
 * Elf arc Bondkin Aelindra, Puffkin arc Bondkin Pip,
 * Harefolk arc Bondkin Marnie, Drakescale arc Bondkin Cinder,
 * Broker Voss, Headteacher Odo, Clerk Ivo, Guild Clerk Petra.
 * The father and mother are unnamed in the story file and stay unnamed here.
 * Change any draft name in NAMES_DRAFT and every scene follows it.
 * FIXED NAME, DO NOT RENAME: Guildmaster Bram Hollis, head of the guild
 * hall in the grad arc. The draft Elderkin arc Bondkin used to share
 * his given name Bram; he is Halden now, so the collision is ended.
 * Guild scenes still always use his full name and title, never plain Bram.
 * If Git-FED renames the draft Bondkin, only NAMES_DRAFT.arcBondkin
 * changes; Guildmaster Bram Hollis stays as named.
 * PORTRAIT: PORTRAITS.guildmaster points at p_guildmaster.png,
 * the redesigned Guildmaster Bram Hollis portrait. The Elderkin arc
 * Bondkin Halden has his own portrait, p_bondkin_elderkin.png.
 * No scene changes.
 *
 * FX fallback: fx_slash, fx_smoke, fx_sparkle and fx_shield now exist
 * as image files in build/assets, and this module loads those files
 * (FX_MISSING_PROCEDURAL below is empty). The procedural drawings stay
 * as a fallback if an image fails to load. It never stops for a missing
 * file and never retries generation.
 * See FED13.story.fx at the end of this file.
 *
 * ADV-ROAD (worker A8, 2026-11-24): the road down presentation. The
 * Gatehollow Gate seal cinematic, the pilgrim road walk with the
 * trainer sprite, and the Saltquay arrival with the first guild board
 * sighting. Data lives in ROAD_DOWN below. The seal plays on
 * map_gatehollow.png then map_road.png. The arrival plays on
 * map_saltquay.png then bg_harbor.png. DS style: static map art plus
 * text boxes, no voice acting. Scratch copy only, build/code untouched.
 *
 * Uses window.FED13 from engine.js. Defines FED13.story.
 * Plain JavaScript, no frameworks. Runnable in a browser and in node
 * (node only exercises the data and the runner logic, not the canvas).
 */
(function (root) {
  'use strict';

  var FED13 = root.FED13 || (root.FED13 = {});

  /* ------------------------------------------------------------------ */
  /* Constants                                                           */
  /* ------------------------------------------------------------------ */

  var ASSETS = 'assets/';
  var WALLET_CAP = 1000000;
  var MISSION_1_REWARD = 1000000;
  var COLD_OPEN_SCRIPTED_LOSS_TURN = 3;
  var PROLOGUE_ARRIVAL_LEVEL = 5;

  /* ------------------------------------------------------------------ */
  /* ADV-ROAD: the road down presentation data.                          */
  /* Gate seal cinematic, pilgrim road walk, Saltquay arrival.           */
  /* Maps are the shipped files: map_gatehollow.png, map_road.png,      */
  /* map_saltquay.png, bg_harbor.png. The walk uses the trainer sprite  */
  /* the overworld already resolves from creation: ow_trainer_<sex>_<race>.png. */
  /* The arrival plays at dawn, so the overworld sets period morning.   */
  /* No em dashes in any visible text here. No banned words.            */
  /* ------------------------------------------------------------------ */

  var ROAD_DOWN = {
    gateSeal: {
      id: 'gate_seal',
      title: 'The Gatehollow Gate Seals',
      maps: [asset('map_gatehollow.png'), asset('map_road.png')],
      background: asset('map_gatehollow.png'),
      fx: 'shield',
      beats: [
        { map: asset('map_gatehollow.png'), video: asset('video/cs-gate-seal.mp4'), fx: ['shield'], caption: 'You step through the Gatehollow Gate, the old land gate between the 14th world and the Realm Map.' },
        { map: asset('map_gatehollow.png'), video: asset('video/cs-gate-seal.mp4'), fx: ['shield'], caption: 'Behind you, stone grinds on stone. The light narrows to a line, then to nothing.' },
        { map: asset('map_road.png'), video: asset('video/cs-pilgrim-road-walk.mp4'), fx: ['shield'], caption: 'The gate seals. It stays sealed until after the Hall of Fame. There is no way back now, only the road down.' },
        { map: asset('map_road.png'), video: asset('video/cs-pilgrim-road-walk.mp4'), fx: ['shield'], caption: 'One bag. One permit. One small Wildlife in a sling. The pilgrim road runs south to Cragfall, then to Saltquay.' },
        { map: asset('map_road.png'), video: asset('video/cs-cragfall-ahead.mp4'), fx: ['shield'], caption: 'Cragfall lies ahead, then Saltquay harbor. The training on this road is what prepares you for Main Mission 1.' }
      ]
    },
    gateSealPolar: {
      id: 'gate_seal',
      title: 'The Dreamrest Gate Seals',
      maps: [asset('map_dreamrest.png'), asset('map_road.png')],
      background: asset('map_dreamrest.png'),
      fx: 'shield',
      beats: [
        { map: asset('map_dreamrest.png'), video: asset('video/cs-gate-seal-dreamrest.mp4'), fx: ['shield'], caption: 'You step through the Dreamrest Gate, the old land gate between the 14th world and the Realm Map.' },
        { map: asset('map_dreamrest.png'), video: asset('video/cs-gate-seal-dreamrest.mp4'), fx: ['shield'], caption: 'Behind you, stone grinds on stone. The light narrows to a line, then to nothing.' },
        { map: asset('map_road.png'), video: asset('video/cs-pilgrim-road-walk.mp4'), fx: ['shield'], caption: 'The gate seals. It stays sealed until after the Hall of Fame. There is no way back now, only the road down.' },
        { map: asset('map_road.png'), video: asset('video/cs-pilgrim-road-walk.mp4'), fx: ['shield'], caption: 'One bag. One permit. One small Wildlife in a sling. The pilgrim road runs south to Cragfall, then to Saltquay.' },
        { map: asset('map_road.png'), video: asset('video/cs-cragfall-ahead.mp4'), fx: ['shield'], caption: 'Cragfall lies ahead, then Saltquay harbor. The training on this road is what prepares you for Main Mission 1.' }
      ]
    },
    roadWalk: {
      id: 'road_walk',
      title: 'The Pilgrim Road Walk',
      map: asset('map_road.png'),
      mapId: 'road',
      spriteNote: 'The trainer sprite walks the center path south, tile by tile, 3 frame walk, DS style. The sprite file comes from creation: ow_trainer_boy_solar.png, ow_trainer_girl_solar.png, ow_trainer_boy_polar.png, or ow_trainer_girl_polar.png.',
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
      maps: [asset('map_saltquay.png'), asset('bg_harbor.png')],
      background: asset('bg_harbor.png'),
      period: 'morning',
      beats: [
        { map: asset('map_saltquay.png'), video: asset('video/cs-saltquay-arrival.mp4'), caption: 'Saltquay harbor gate, at dawn. Mankind level 5.', card: { title: 'SALTQUAY', sub: 'The harbor gate at dawn', holdMs: 900 } },
        { map: asset('bg_harbor.png'), video: asset('video/cs-guild-hall.mp4'), caption: 'Gulls, salt air, and the harbor spread out below the gate. You made it.' },
        { map: asset('bg_harbor.png'), video: asset('video/cs-guild-hall.mp4'), caption: 'Your arc Bondkin waits in this town. First, the guild hall. The board is already posted.' }
      ]
    },
    guildBoardSighting: {
      id: 'guild_board_sighting',
      title: 'First Guild Board Sighting',
      board: 'Saltquay guild job board',
      background: asset('bg_harbor.png'),
      topCard: 'Main Mission 1: Takedown of Maren Saltwright. Reward: 1,000,000 Cr.'
    }
  };
  /* COLD OPEN POLISH (adv-coldopen): one place for the cold open
   * presentation. The engine intro stages the entrance from this
   * data, the 1v1 battle stages the turn 3 loss from it, and the
   * grid stages Maren stepping onto the field from it. The Realm Map
   * banner, her overworld sprite, her battle art, her grid sheet,
   * and her portrait are all real files in assets. */
  var COLD_OPEN = {
    scriptedLossTurn: COLD_OPEN_SCRIPTED_LOSS_TURN,
    member: 'Maren Saltwright',
    sign: 'Pisces',
    banner: asset('map_realm.png'),
    entranceSprite: asset('ow_maren.png'),
    battleSprite: asset('b_maren_front.png'),
    gridSprite: asset('g_maren.png'),
    portrait: asset('p_maren.png'),
    defenseScene: 'cold_open_defense',
    farewellScene: 'cold_open_farewell'
  };

  function asset(name) {
    return ASSETS + name;
  }

  /* ------------------------------------------------------------------ */
  /* Draft names. One place to change them.                              */
  /* ------------------------------------------------------------------ */

  var NAMES_DRAFT = {
    rivalGirl: 'Sera',
    maleNeighbor: 'Theo',
    brokerVoss: 'Broker Voss',
    headteacher: 'Headteacher Odo',
    hunterClerk: 'Clerk Ivo',
    guildClerk: 'Guild Clerk Petra',
    guildmaster: 'Guildmaster Bram Hollis',
    arcBondkin: {
      elf: 'Aelindra',
      puffkin: 'Pip',
      elderkin: 'Halden', /* DRAFT FOR GIT-FED REVISION: renamed from Bram, which collided with Guildmaster Bram Hollis. */
      harefolk: 'Marnie',
      drakescale: 'Cinder'
    }
  };

  /* ------------------------------------------------------------------ */
  /* The 5 core Bondkin bloodlines, in creation order.                   */
  /* Elf is bloodline 001. Its Totem Spirit is Starwarden.              */
  /* ------------------------------------------------------------------ */

  var BLOODLINES = [
    {
      id: 'elf',
      name: 'Elf',
      number: '001',
      totem: 'Starwarden',
      totemTitle: 'guardian of the Elf bloodline',
      totemItem: 'Starwarden Oath',
      arcPlace: 'Dawnspire, the Sun Altar on the highland road above Cragfall',
      cutscene: 'The Starwarden Ascends',
      portrait: asset('p_bondkin_elf.png'),
      gridSprite: asset('g_elf.png'),
      greeting: 'The stars have been watching this road a long time, trainer.'
    },
    {
      id: 'puffkin',
      name: 'Puffkin',
      number: '002',
      totem: 'Brightpom Sovereign',
      totemTitle: 'master tinkerer of the Puffkin bloodline',
      totemItem: 'Brightpom Gear',
      arcPlace: 'Gearford, at the Tinkerwright Guild',
      cutscene: 'The Brightpom Sovereign',
      portrait: asset('p_bondkin_puffkin.png'),
      gridSprite: asset('g_puffkin.png'),
      greeting: 'Oh good, a trainer! I have six ideas and no hands free!'
    },
    {
      id: 'elderkin',
      name: 'Elderkin',
      number: '003',
      totem: 'Quiet Flame Sage',
      totemTitle: 'keeper of the Elderkin bloodline',
      totemItem: 'Quiet Flame Tome',
      arcPlace: 'Runestead',
      cutscene: 'The Quiet Flame Sage',
      portrait: asset('p_bondkin_elderkin.png'),
      gridSprite: asset('g_elderkin.png'),
      greeting: 'Quiet now. The harbor listens, and so do I.'
    },
    {
      id: 'harefolk',
      name: 'Harefolk',
      number: '004',
      totem: 'Moonhare Matriarch',
      totemTitle: 'swiftest of the Harefolk bloodline',
      totemItem: 'Moonhare Flute',
      arcPlace: 'Forestgate',
      cutscene: 'The Moonhare Matriarch',
      portrait: asset('p_bondkin_harefolk.png'),
      gridSprite: asset('g_harefolk.png'),
      greeting: 'You walk like prey that never learned to run. I can fix that.'
    },
    {
      id: 'drakescale',
      name: 'Drakescale',
      number: '005',
      totem: 'Emberwyrm King',
      totemTitle: 'strongest of the Drakescale bloodline',
      totemItem: 'Emberwyrm Horn',
      arcPlace: 'Goldmane',
      cutscene: 'The Emberwyrm King',
      portrait: asset('p_bondkin_drakescale.png'),
      gridSprite: asset('g_drakescale.png'),
      greeting: 'Hmph. Small trainer, loud harbor. Let us see your fire.'
    }
  ];

  function bloodlineById(id) {
    for (var i = 0; i < BLOODLINES.length; i++) {
      if (BLOODLINES[i].id === id) {
        return BLOODLINES[i];
      }
    }
    return BLOODLINES[0];
  }

  /* ------------------------------------------------------------------ */
  /* The 3 eggs. The kind Wisp drops the bag on the mountain road.       */
  /* ------------------------------------------------------------------ */

  var EGGS = [
    {
      id: 'whelp',
      name: 'Whelp',
      codex: '002',
      types: 'Fire',
      eggSprite: asset('egg9_whelp.png'),
      crackedSprite: asset('egg9_cracked_whelp.png'),
      frontSprite: asset('b_whelp_front.png'),
      backSprite: asset('b_whelp_back.png'),
      hatchColor: '#ff7a2a',
      blurb: 'A warm egg. It hums like a banked fire when you hold it.',
      hint: 'Hatches a Whelp, Fire. A small ember cub, quick to spark.'
    },
    {
      id: 'puk',
      name: 'Puk',
      codex: '104',
      types: 'Flying and Dragon',
      eggSprite: asset('egg9_puk.png'),
      crackedSprite: asset('egg9_cracked_puk.png'),
      frontSprite: asset('b_puk_front.png'),
      backSprite: asset('b_puk_back.png'),
      hatchColor: '#bfe0ff',
      blurb: 'A light egg. It shivers, and for a moment you feel wind on your face.',
      hint: 'Hatches a Puk, Flying and Dragon. Fast in the air, proud on the ground.'
    },
    {
      id: 'mandragora',
      name: 'Mandragora',
      codex: '029',
      types: 'Grass',
      eggSprite: asset('egg9_mandragora.png'),
      crackedSprite: asset('egg9_cracked_mandragora.png'),
      frontSprite: asset('b_mandragora_front.png'),
      backSprite: asset('b_mandragora_back.png'),
      hatchColor: '#7ad06a',
      blurb: 'A green egg. It smells of rain, and something inside is singing.',
      hint: 'Hatches a Mandragora, Grass. A root singer, slow to move, steady to grow.'
    }
  ];

  function eggById(id) {
    for (var i = 0; i < EGGS.length; i++) {
      if (EGGS[i].id === id) {
        return EGGS[i];
      }
    }
    /* V58 S1 STORY-L4: an unknown egg id is a bug, never a Whelp.
     * The old fallback silently returned EGGS[0], so a bad id
     * hatched the wrong starter. Fail loudly instead. The live
     * path is safe: every id handed here comes from the EGGS list. */
    throw new Error('unknown egg id: ' + String(id));
  }

  /* ------------------------------------------------------------------ */
  /* Ghoul encounter staging, school arc, scene school_road_ghoul.      */
  /* One beat per step of the encounter. Each dialogue line in the      */
  /* scene carries beat: <index> and the engine draws that beat on the  */
  /* top screen: background art, overworld and battle sprites, the      */
  /* bag the Wisp drops, and the 3 eggs the bag opens to reveal.        */
  /* Sprite slots are top screen pixels, 256 wide by 192 tall.          */
  /* A sprite is { img, x, y, w, h } or { draw: 'bag', x, y, w, h }.
     * v13: the bag sprite is the bag_wisp.png image; a draw: 'bag'
     * sprite still draws that same image through drawBagImage.    */
  /* The bag has no image file, so the engine draws it procedurally.    */
  /* fx names are story FX names, drawn at fxAt or at the frame center. */
  /* ------------------------------------------------------------------ */

  var GHOUL_ENCOUNTER_STAGING = {
    sceneId: 'school_road_ghoul',
    beats: [
      {
        id: 'road_quiet',
        title: 'The Mountain Road',
        background: asset('bg_mountain.png'),
        video: asset('video/cs-mountain-road-ghoul.mp4'),
        motion: { pan: 'left', mood: 'outdoor' },
        sprites: [],
        fx: [],
        note: 'The road to school. The trees are too still, the birds quiet.'
      },
      {
        id: 'ghoul_appears',
        title: 'The Ghoul Appears',
        background: asset('bg_mountain.png'),
        video: asset('video/cs-mountain-road-ghoul.mp4'),
        motion: { pan: 'right', mood: 'outdoor' },
        sprites: [
          /* W9 v11: still, so the monster pop-up Git-FED called
           * extremely impressive stays exactly as it was: the small
           * Ghoul stepping in, then the big Ghoul looming. Only the
           * pan, the crossfade, the smoke and the light move. */
          { img: asset('ow_ghoul.png'), x: 104, y: 100, w: 48, h: 48, label: 'Ghoul', still: true }
        ],
        fx: ['smoke'],
        fxAt: { x: 128, y: 124 },
        note: 'A Ghoul steps onto the road. Codex 013. A dangerous wild creature.'
      },
      {
        id: 'ghoul_looms',
        title: 'The Ghoul Looms',
        background: asset('bg_mountain.png'),
        video: asset('video/cs-mountain-road-ghoul.mp4'),
        sprites: [
          { img: asset('b_ghoul_front.png'), x: 88, y: 36, w: 80, h: 80, label: 'Ghoul', still: true }
        ],
        fx: ['smoke'],
        fxAt: { x: 128, y: 76 },
        note: 'The Ghoul lowers its head and steps closer. It is hungry.'
      },
      {
        id: 'wisp_arrives',
        title: 'The Kind Wisp Arrives',
        background: asset('bg_mountain.png'),
        video: asset('video/cs-mountain-road-ghoul.mp4'),
        sprites: [
          { img: asset('ow_wisp.png'), x: 40, y: 60, w: 48, h: 48, label: 'Wisp', drift: 5 },
          { img: asset('b_ghoul_front.png'), x: 168, y: 80, w: 48, h: 48, label: 'Ghoul', still: true }
        ],
        fx: ['sparkle'],
        fxAt: { x: 64, y: 84 },
        note: 'A light rises out of the trees. A kind Wisp, Codex 043, Ghost and Magic.'
      },
      {
        id: 'wisp_drives_off',
        title: 'The Wisp Drives the Ghoul Off',
        background: asset('bg_mountain.png'),
        video: asset('video/cs-mountain-road-ghoul.mp4'),
        sprites: [
          { img: asset('b_wisp_front.png'), x: 88, y: 36, w: 80, h: 80, label: 'Wisp', drift: 3 },
          { img: asset('ow_ghoul.png'), x: 216, y: 112, w: 32, h: 32, label: 'Ghoul', still: true }
        ],
        fx: ['sparkle', 'smoke'],
        fxAt: { x: 128, y: 76 },
        note: 'The Wisp burns bright and drives the Ghoul off the road, back into the trees.'
      },
      {
        id: 'bag_drops',
        title: 'The Bag Drops',
        background: asset('bg_grass.png'),
        video: asset('video/cs-mountain-road-ghoul.mp4'),
        sprites: [
          { img: asset('ow_wisp.png'), x: 196, y: 24, w: 40, h: 40, label: 'Wisp', drift: 5 },
          { img: asset('bag_wisp.png'), x: 108, y: 128, w: 40, h: 32, label: 'Bag' }
        ],
        fx: ['sparkle'],
        fxAt: { x: 128, y: 144 },
        note: 'The Wisp floats into the trees, and a bag falls from the branches.'
      },
      {
        id: 'eggs_revealed',
        title: 'The Bag Opens: 3 Eggs',
        background: asset('bg_grass.png'),
        video: asset('video/cs-mountain-road-ghoul.mp4'),
        sprites: [
          { img: asset('egg9_whelp.png'), x: 36, y: 96, w: 56, h: 56, label: 'Whelp egg', bob: 3 },
          { img: asset('egg9_puk.png'), x: 100, y: 96, w: 56, h: 56, label: 'Puk egg', bob: 3 },
          { img: asset('egg9_mandragora.png'), x: 164, y: 96, w: 56, h: 56, label: 'Mandragora egg', bob: 3 }
        ],
        fx: ['sparkle'],
        fxAt: { x: 128, y: 124 },
        note: 'The bag falls open. Inside are 3 eggs: Whelp, Puk, and Mandragora.'
      }
    ]
  };

  function stagingBeat(sceneId, index) {
    if (sceneId === GHOUL_ENCOUNTER_STAGING.sceneId) {
      var beats = GHOUL_ENCOUNTER_STAGING.beats;
      if (typeof index === 'number' && index >= 0 && index < beats.length) {
        return beats[index];
      }
    }
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* Static portraits. Style guide 11D rule 8: static portrait plus     */
  /* text, no voice acting, no animated talking head.                    */
  /* Portraits that already exist in assets are marked EXISTS. The rest  */
  /* are art targets for the sprite batch, same p_*.png naming.          */
  /* ------------------------------------------------------------------ */

  var PORTRAITS = {
    playerBoySolar: asset('p_trainer_boy.png'),
    playerGirlSolar: asset('p_trainer_girl.png'),
    playerBoyPolar: asset('p_trainer_boy_polar.png'),
    playerGirlPolar: asset('p_trainer_girl_polar.png'),
    maren: asset('p_maren.png'),
    father: asset('p_father.png'),
    rivalGirl: asset('p_rival_girl.png'),
    neighborBoy: asset('p_neighbor_boy.png'),
    wisp: asset('p_wisp.png'),
    ghoul: asset('p_ghoul.png'),
    headteacher: asset('p_headteacher.png'),
    hunterClerk: asset('p_hunter_clerk.png'),
    guildClerk: asset('p_guild_clerk.png'),
    /* Guildmaster portrait: p_guildmaster.png, the redesigned
     * Guildmaster Bram Hollis portrait (v56 art, wired in v58;
     * the v10 file stays in assets as a spare). The Elderkin
     * arc Bondkin Halden has his own portrait,
     * p_bondkin_elderkin.png. */
    guildmaster: asset('p_guildmaster.png'),
    brokerVoss: asset('p_voss.png'),
    wardenMirelle: asset('p_mirelle.png'),
    wardenWren: asset('p_wren.png'),
    kessa: asset('p_kessa.png'),
    dara: asset('p_dara.png'),
    bondkinElf: asset('p_bondkin_elf.png'),
    bondkinPuffkin: asset('p_bondkin_puffkin.png'),
    bondkinElderkin: asset('p_bondkin_elderkin.png'),
    bondkinHarefolk: asset('p_bondkin_harefolk.png'),
    bondkinDrakescale: asset('p_bondkin_drakescale.png'),
    whelp: asset('p_whelp.png'),
    puk: asset('p_puk.png'),
    mandragora: asset('p_mandragora.png'),
    narrator: null
  };

  /* Speaker key to portrait key, for dialogue lines. */
  var SPEAKER_PORTRAIT = {
    player: 'playerBoySolar',
    maren: 'maren',
    father: 'father',
    rival: 'rivalGirl',
    neighbor: 'neighborBoy',
    wisp: 'wisp',
    ghoul: 'ghoul',
    headteacher: 'headteacher',
    hunterClerk: 'hunterClerk',
    guildClerk: 'guildClerk',
    /* V80 E-10: the 14th-world guild hall clerk is a different
     * person from the Saltquay guild hall clerk. Same portrait art,
     * distinct speaker key and name: Guild Clerk Sella. */
    guildClerk14: 'guildClerk',
    guildmaster: 'guildmaster',
    brokerVoss: 'brokerVoss',
    mirelle: 'wardenMirelle',
    wren: 'wardenWren',
    kessa: 'kessa',
    dara: 'dara',
    bondkin: 'bondkinElf',
    whelp: 'whelp',
    puk: 'puk',
    mandragora: 'mandragora',
    narrator: 'narrator'
  };

  /* ------------------------------------------------------------------ */
  /* Game state for a new playthrough.                                   */
  /* ------------------------------------------------------------------ */

  function newGameState() {
    return {
      appearance: null,
      race: null,
      path: null,
      pronouns: null,
      mankindClass: null,
      starterBloodline: null,
      grimoire: null,
      rival: null,
      homeTown: null,
      prologueStart: null,
      warden: null,
      starterWildlife: null,
      starterWildlifeName: null,
      arcBondkin: null,
      party: [],
      hunterPermit: false,
      trainerRegistered: false,
      walletCr: 0,
      walletCap: WALLET_CAP,
      flags: {},
      sceneHistory: []
    };
  }

  /* ------------------------------------------------------------------ */
  /* Creation. Runs after the cold open cut to one year later.           */
  /* Order from the story: girl or boy, race Solar or Polar, path,       */
  /* pronouns, Mankind class, starter bloodline, Grimoire.               */
  /* ------------------------------------------------------------------ */

  var CREATION = {
    id: 'creation',
    title: 'Creation',
    steps: [
      {
        id: 'appearance',
        prompt: 'Are you a girl or a boy?',
        options: [
          { id: 'girl', label: 'Girl' },
          { id: 'boy', label: 'Boy' }
        ]
      },
      {
        id: 'race',
        prompt: 'Choose your Mankind race.',
        options: [
          { id: 'solar', label: 'Solar', note: 'Start at Gatehollow, at the foot of the mountain, low and warm.' },
          { id: 'polar', label: 'Polar', note: 'Start at Dreamrest, higher up the mountain, cold.' }
        ]
      },
      {
        id: 'path',
        prompt: 'Choose your path.',
        optionsByRace: {
          solar: [
            { id: 'rebel', label: 'Rebel' },
            { id: 'peacekeeper', label: 'Peacekeeper' }
          ],
          polar: [
            { id: 'hunter', label: 'Hunter' },
            { id: 'peacemaker', label: 'Peacemaker' }
          ]
        }
      },
      {
        id: 'pronouns',
        prompt: 'How should others address you?',
        options: [
          { id: 'him', label: 'Him' },
          { id: 'her', label: 'Her' },
          { id: 'they', label: 'They' }
        ]
      },
      {
        id: 'mankindClass',
        prompt: 'Choose your Mankind class.',
        options: [
          { id: 'fighter', label: 'Fighter' },
          { id: 'mage', label: 'Mage' },
          { id: 'archer', label: 'Archer' },
          { id: 'healer', label: 'Healer' }
        ]
      },
      {
        id: 'starterBloodline',
        prompt: 'Choose your starter bloodline. This Bondkin meets you in Saltquay and its arc plays through the game.',
        options: [
          { id: 'elf', label: 'Elf, bloodline 001, Totem Spirit Starwarden' },
          { id: 'puffkin', label: 'Puffkin, Totem Spirit Brightpom Sovereign' },
          { id: 'elderkin', label: 'Elderkin, Totem Spirit Quiet Flame Sage' },
          { id: 'harefolk', label: 'Harefolk, Totem Spirit Moonhare Matriarch' },
          { id: 'drakescale', label: 'Drakescale, Totem Spirit Emberwyrm King' }
        ]
      },
      {
        id: 'grimoire',
        prompt: 'Choose your Grimoire.',
        options: [
          { id: 'ember', label: 'Ember Grimoire' },
          { id: 'tide', label: 'Tide Grimoire' },
          { id: 'gale', label: 'Gale Grimoire' },
          { id: 'stone', label: 'Stone Grimoire' }
        ]
      }
    ],
    apply: function (state, picks) {
      state.appearance = picks.appearance || 'boy';
      state.race = picks.race || 'solar';
      state.path = picks.path || (state.race === 'polar' ? 'hunter' : 'rebel');
      state.pronouns = picks.pronouns || 'they';
      state.mankindClass = picks.mankindClass || 'fighter';
      state.starterBloodline = picks.starterBloodline || 'elf';
      state.grimoire = picks.grimoire || 'ember';
      state.homeTown = state.race === 'polar' ? 'Dreamrest' : 'Gatehollow';
      state.prologueStart = state.race === 'polar' ? 'Frostvein Hold' : 'Emberdeep';
      state.warden = state.race === 'polar' ? 'wren' : 'mirelle';
      state.rival = state.appearance === 'girl' ? 'neighbor' : 'rival';
      state.arcBondkin = NAMES_DRAFT.arcBondkin[state.starterBloodline];
      return state;
    }
  };

  /* ------------------------------------------------------------------ */
  /* Dialogue helpers. A line is one text box: one static portrait,     */
  /* one speaker name, one block of text. No voice acting.               */
  /* ------------------------------------------------------------------ */

  function line(speaker, speakerName, text, extra) {
    var out = {
      speaker: speaker,
      speakerName: speakerName,
      portrait: PORTRAITS[SPEAKER_PORTRAIT[speaker] || 'narrator'] || null,
      text: text
    };
    if (extra) {
      for (var key in extra) {
        if (extra.hasOwnProperty(key)) {
          out[key] = extra[key];
        }
      }
    }
    return out;
  }

  function narrate(text, extra) {
    return line('narrator', '', text, extra);
  }

  function choice(prompt, options) {
    return { type: 'choice', prompt: prompt, options: options };
  }

  /* Player display name used in dialogue. The story never names the
   * player, so scenes address the player as Trainer. */
  function playerName() {
    return 'Trainer';
  }

  function rivalName(state) {
    if (state && state.appearance === 'girl') {
      return NAMES_DRAFT.maleNeighbor;
    }
    return NAMES_DRAFT.rivalGirl;
  }

  function rivalSpeaker(state) {
    if (state && state.appearance === 'girl') {
      return 'neighbor';
    }
    return 'rival';
  }

  function wardenName(state) {
    if (state && state.race === 'polar') {
      return 'Warden Wren Hallowlight';
    }
    return 'Warden Mirelle Voss';
  }

  function wardenSpeaker(state) {
    if (state && state.race === 'polar') {
      return 'wren';
    }
    return 'mirelle';
  }

  function starterName(state) {
    if (state && state.starterWildlife) {
      return eggById(state.starterWildlife).name;
    }
    return 'your Wildlife';
  }

  /* ------------------------------------------------------------------ */
  /* SCENES. Each scene: id, chapter, title, location, background,      */
  /* lines (dialogue), and hooks the engine reads: battle, choice,      */
  /* onEnter, next. Scenes play in STORY_ORDER.                          */
  /* ------------------------------------------------------------------ */

  var SCENES = {};

  function defineScene(scene) {
    SCENES[scene.id] = scene;
    return scene;
  }

  /* ------------------------- */
  /* (1) Cold open, first.     */
  /* ------------------------- */

  defineScene({
    id: 'cold_open_defense',
    chapter: 1,
    title: 'The Cold Open: The Day Darkness Found Earth',
    location: 'The Realm Map, the defense line',
    background: asset('bg_hall.png'),
    video: asset('video/cs-cold-open-defense.mp4'),
    music: 'defense',
    /* COLD OPEN POLISH: entrance staging. The Realm Map banner hangs
     * behind the defense line, Maren walks in on her overworld
     * sprite, then the close up shows her battle art, then the grid
     * sheet when the fight goes to the grid. */
    mapBanner: asset('map_realm.png'),
    entranceSprite: asset('ow_maren.png'),
    battleSprite: asset('b_maren_front.png'),
    gridSprite: asset('g_maren.png'),
    staging: {
      banner: asset('map_realm.png'),
      entranceSprite: asset('ow_maren.png'),
      entranceFrom: 'right',
      closeUpSprite: asset('b_maren_front.png'),
      gridSprite: asset('g_maren.png'),
      portrait: asset('p_maren.png')
    },
    lines: [
      narrate('One of the 13 had appeared on the planet. The defense line is scattered. One defender stands against one of the Thirteen.'),
      line('maren', 'Maren Saltwright', 'So this is Earth. Small skies. Loud little defenders. I had heard so much more.'),
      narrate('Maren Saltwright stands alone against the whole defense line. Pisces of the 12 zodiacs. The Realm Map member.'),
      line('player', 'Defender', 'Hold the line! I stand alone if I must.'),
      line('maren', 'Maren Saltwright', 'Oh, good. You give orders. That makes this fun. Come at me, then.'),
      narrate('No defense line has ever held against one of The Thirteen, and Maren Saltwright does not look like he is trying. You fight anyway. That is what defenders do.')
    ],
    battle: {
      id: 'cold_open_maren',
      kind: 'scripted_loss',
      opponent: 'Maren Saltwright',
      opponentSprite: asset('b_maren_front.png'),
      opponentPortrait: asset('p_maren.png'),
      unbeatable: true,
      scriptedLossTurn: COLD_OPEN_SCRIPTED_LOSS_TURN,
      note: 'The player loses no matter what. On turn 3 the scripted loss plays.'
    },
    next: 'cold_open_farewell'
  });

  defineScene({
    id: 'cold_open_farewell',
    chapter: 1,
    title: 'The Cold Open: I Will Return in One Year',
    location: 'The Realm Map, the defense line',
    background: asset('bg_hall.png'),
    video: asset('video/cs-cold-open-farewell.mp4'),
    music: 'defense',
    /* COLD OPEN POLISH: the turn 3 loss cinematic, then the farewell
     * transition into creation. White flash, slow fade to black, her
     * lines with her portrait, then the ONE YEAR LATER card. The
     * 1v1 battle plays the same cinematic from this spec when the
     * scripted loss lands. */
    lossCinematic: {
      flash: 'white slow',
      flashMs: 350,
      shake: { mag: 4, dur: 260 },
      holdMs: 900,
      fade: 'black slow 1600ms',
      fadeMs: 1600,
      portrait: asset('p_maren.png'),
      battleSprite: asset('b_maren_front.png')
    },
    transition: { title: 'ONE YEAR LATER', next: 'creation_intro', cardFadeMs: 600, cardHoldMs: 1200, letterbox: true, wipe: 'dissolve' },
    lines: [
      narrate('Turn 3. Maren Saltwright does not even look tired. The defense line is broken. You are the last one standing, and you cannot stand much longer.'),
      line('maren', 'Maren Saltwright', 'Down. All of you, down. I did not even have to try.'),
      line('maren', 'Maren Saltwright', 'I had fun, little defenders. Real fun. I will return again in one year.'),
      line('maren', 'Maren Saltwright', 'But this time I will not give you a second chance at defeating me. Train. Pray. It will not matter.'),
      narrate('Maren Saltwright is gone. The sky closes behind him like a door.'),
      narrate('One year later.'),
      line('narrator', '', 'One year of waiting. One year of training. One year of remembering his laugh. Now your story begins.')
    ],
    next: 'creation_intro'
  });

  /* ------------------------- */
  /* (2) Creation hook, then   */
  /* school arc, 14th world.   */
  /* ------------------------- */

  defineScene({
    id: 'creation_intro',
    chapter: 2,
    title: 'Creation: One Year Later',
    location: 'The 14th world',
    background: asset('bg_mountain.png'),
    video: asset('video/cs-creation.mp4'),
    lines: [
      narrate('The 14th world. Before the darkness came to Earth, this world was an oasis. A paradise that looked way too nice and way too perfect, shiny and clean and amazing, not a single flaw anywhere ever.'),
      narrate('A year has passed since the cold open. Back then you were only a defender. Now you choose who you are.'),
      line('narrator', '', 'Choose well. Girl or boy, Solar or Polar, path, pronouns, Mankind class, starter bloodline, Grimoire. The year of waiting is the reason the first guild mission matters.')
    ],
    creation: true,
    next: 'family_rival'
  });

  /* V39 FIX BATCH (L3): family and egg scenes get their own pictures.
   * Same shape as GHOUL_ENCOUNTER_STAGING: background art plus sprites
   * on the 256x192 top screen, one beat per dialogue line. No new flags,
   * no new hooks, no plot change. */
  var FAMILY_RIVAL_STAGING = {
    sceneId: 'family_rival',
    beats: [
      {
        id: 'house_wide',
        title: 'Home at the Foot of the Mountain',
        background: asset('bg_home_mountain.png'),
        motion: { pan: 'left', mood: 'outdoor' },
        sprites: [],
        fx: [],
        note: 'Home. A small house, too quiet, at the foot of the mountain.'
      },
      {
        id: 'house_door',
        title: 'The Front Door',
        background: asset('bg_home_mountain.png'),
        shot: 'close',
        camera: { focus: { x: 128, y: 96 }, zoom: 1.12, zoomDur: 800 },
        sprites: [],
        fx: [],
        note: 'The front door, the garden path, and the letter from father.'
      },
      {
        id: 'rival_arrives',
        title: 'The Rival Arrives',
        background: asset('bg_home_mountain.png'),
        motion: { pan: 'right', mood: 'outdoor' },
        camera: { focus: { x: 128, y: 150 }, zoom: 1.15, zoomDur: 800, letterbox: true },
        sprites: [],
        fx: [],
        note: 'The road up from the village, where the rival comes walking.'
      }
    ]
  };

  var EGG_CHOICE_STAGING = {
    sceneId: 'egg_choice',
    beats: [
      {
        id: 'bag_open',
        title: 'The Bag With 3 Eggs',
        background: asset('bg_egg_bag.png'),
        motion: { pan: 'left', mood: 'outdoor' },
        sprites: [
          { img: asset('egg9_whelp.png'), x: 36, y: 96, w: 56, h: 56, label: 'Whelp egg', bob: 3 },
          { img: asset('egg9_puk.png'), x: 100, y: 96, w: 56, h: 56, label: 'Puk egg', bob: 3 },
          { img: asset('egg9_mandragora.png'), x: 164, y: 96, w: 56, h: 56, label: 'Mandragora egg', bob: 3 }
        ],
        fx: ['sparkle'],
        fxAt: { x: 128, y: 124 },
        note: 'The bag falls open. Inside are 3 eggs.'
      },
      {
        id: 'eggs_close',
        title: 'Three Eggs',
        background: asset('bg_egg_bag.png'),
        shot: 'close',
        sprites: [
          { img: asset('egg9_whelp.png'), x: 28, y: 72, w: 64, h: 64, label: 'Whelp egg', bob: 3 },
          { img: asset('egg9_puk.png'), x: 96, y: 72, w: 64, h: 64, label: 'Puk egg', bob: 3 },
          { img: asset('egg9_mandragora.png'), x: 164, y: 72, w: 64, h: 64, label: 'Mandragora egg', bob: 3 }
        ],
        fx: ['sparkle'],
        fxAt: { x: 128, y: 104 },
        note: 'Whelp, Puk, and Mandragora. Pick one, quick.'
      },
      {
        id: 'pick_one',
        title: 'Pick One Egg',
        background: asset('bg_egg_bag.png'),
        motion: { pan: 'in', mood: 'glow' },
        camera: { zoom: 1.12, zoomDur: 700, letterbox: true },
        sprites: [
          { img: asset('egg9_whelp.png'), x: 36, y: 96, w: 56, h: 56, label: 'Whelp egg', bob: 3 },
          { img: asset('egg9_puk.png'), x: 100, y: 96, w: 56, h: 56, label: 'Puk egg', bob: 3 },
          { img: asset('egg9_mandragora.png'), x: 164, y: 96, w: 56, h: 56, label: 'Mandragora egg', bob: 3 }
        ],
        fx: ['sparkle'],
        fxAt: { x: 128, y: 124 },
        note: 'The hatched Wildlife is your starter Wildlife.'
      }
    ]
  };

  defineScene({
    id: 'family_rival',
    chapter: 2,
    title: 'Family and Rival',
    location: 'Home, the 14th world',
    background: asset('bg_home_mountain.png'),
    staging: FAMILY_RIVAL_STAGING,
    lines: [
      narrate('Home. A small house, too quiet, at the foot of the mountain. Your father is never home. He left this world, the 14th world, for work a long time ago.', { beat: 0 }),
      line('player', 'You', 'Father sent a letter again. Three lines. Work is fine. The mountain is fine. He never says when he is coming back.', { beat: 1 }),
      narrate('Your mother passed away, attacked by a wild creature, before tame Wildlife were more common, in the era when wild creatures were more dangerous and few were tamed. You have no sibling.', { beat: 1 }),
      line('player', 'You', 'Mother would have liked the mountain school. She always said I ask too many questions. She was right.', { beat: 0 }),
      line('rival', 'Sera', 'There you are! I walked all the way up the road and you did not even wave!', { beat: 2 }),
      narrate('Your rival. Sera. She is madly in love with you, and the whole mountain school knows it except, somehow, you.', { beat: 2 }),
      line('rival', 'Sera', 'I am going to be the best trainer on this mountain. Better than you. And one day you will notice. You will!', { beat: 2 }),
      line('player', 'You', 'Sera, it is barely morning. Can the rivalry wait until after breakfast?', { beat: 0 }),
      line('rival', 'Sera', 'No! Rivals do not wait! Walk with me to school, slowpoke, or I will tell everyone you are scared of the mountain road.', { beat: 2 }),
      narrate('You walk with her anyway. That is what rivals are for.', { beat: 0 })
    ],
    rivalVariant: {
      girl: {
        speaker: 'neighbor',
        speakerName: 'Theo',
        lines: [
          line('neighbor', 'Theo', 'There you are! I walked all the way up the road and you did not even wave!', { beat: 2 }),
          narrate('Your rival. Theo, the male neighbor. He is madly in love with you, and the whole mountain school knows it except, somehow, you.', { beat: 2 }),
          line('neighbor', 'Theo', 'I am going to be the best trainer on this mountain. Better than you. And one day you will notice. You will!', { beat: 2 }),
          line('player', 'You', 'Theo, it is barely morning. Can the rivalry wait until after breakfast?', { beat: 0 }),
          line('neighbor', 'Theo', 'No! Rivals do not wait! Walk with me to school, slowpoke, or I will tell everyone you are scared of the mountain road.', { beat: 2 })
        ]
      }
    },
    next: 'school_road_ghoul'
  });

  defineScene({
    id: 'school_road_ghoul',
    chapter: 2,
    title: 'The Mountain Road: The Ghoul and the Kind Wisp',
    location: 'The mountain road, the 14th world',
    background: asset('bg_mountain.png'),
    video: asset('video/cs-mountain-road-ghoul.mp4'),
    staging: GHOUL_ENCOUNTER_STAGING,
    onEnter: 'markGhoulEncounter',
    lines: [
      narrate('The mountain road to school. The trees are too still. The birds have gone quiet.', { beat: 0 }),
      line('rival', 'Sera', 'Did you hear that? Something is moving in the trees. Something big.', { beat: 0 }),
      narrate('A Ghoul steps onto the road. Codex 013. A dangerous wild creature.', { beat: 1 }),
      line('ghoul', 'Ghoul', 'Grrrraaah!', { beat: 2 }),
      line('player', 'You', 'Back! Sera, back! It is a Ghoul! Run!', { beat: 2 }),
      line('rival', 'Sera', 'I am not leaving you! Do something!', { beat: 2 }),
      narrate('A light rises out of the trees. Small, soft, gold and white. A kind Wisp, Codex 043, Ghost and Magic, a floating light from the forests and swamps.', { beat: 3 }),
      line('wisp', 'Wisp', 'Little lights, hold still. Brave little trainer, hold still.', { beat: 3 }),
      narrate('The Wisp burns bright and drives the Ghoul off the road, back into the trees. The Ghoul is gone. The road is quiet again.', { beat: 4 }),
      line('wisp', 'Wisp', 'There. Safe now. The mountain keeps its own, little trainer.', { beat: 4 }),
      narrate('The Wisp floats into the trees, and something falls from the branches as it goes. A bag. It lands at your feet.', { beat: 5 }),
      line('rival', 'Sera', 'A bag? The Wisp dropped a bag! Open it! Open it!', { beat: 5 }),
      narrate('The bag falls open. Inside are 3 eggs. A Whelp egg, Codex 002, Fire. A Puk egg, Codex 104, Flying and Dragon. A Mandragora egg, Codex 029, Grass.', { beat: 6 })
    ],
    next: 'egg_choice'
  });

  defineScene({
    id: 'egg_choice',
    chapter: 2,
    title: 'The Bag With 3 Eggs',
    location: 'The mountain road, the 14th world',
    background: asset('bg_egg_bag.png'),
    staging: EGG_CHOICE_STAGING,
    lines: [
      narrate('In the bag are 3 eggs. Wildlife starters. A Whelp egg, Codex 002, Fire. A Puk egg, Codex 104, Flying and Dragon. A Mandragora egg, Codex 029, Grass.', { beat: 0 }),
      line('rival', 'Sera', 'Three eggs! The Wisp left them for you! Pick one, quick, before they get cold!', { beat: 1 }),
      narrate('Pick one egg. The hatched Wildlife is your starter Wildlife, raised and trained as your first partner.', { beat: 2 })
    ],
    choice: choice('Pick one egg.', [
      { id: 'whelp', label: 'Whelp egg, Fire', sprite: asset('egg9_whelp.png') },
      { id: 'puk', label: 'Puk egg, Flying and Dragon', sprite: asset('egg9_puk.png') },
      { id: 'mandragora', label: 'Mandragora egg, Grass', sprite: asset('egg9_mandragora.png') }
    ]),
    onChoose: 'setStarterWildlife',
    next: 'grad_hatch'
  });

  /* ------------------------------------------------------------------ */
  /* V10-STORY: grad arc staging. The grad arc was still boring because */
  /* only the permit cheer scene staged anything on the top screen;     */
  /* every other grad scene drew the same flat background image while   */
  /* the lines played. These beats give each grad scene a staged top   */
  /* screen in the existing story scene system: Clerk Ivo, Headteacher */
  /* Odo, Guild Clerk Sella, Guildmaster Bram Hollis, and the hall     */
  /* crowd, one beat per line, same shape as GHOUL_ENCOUNTER_STAGING   */
  /* and PERMIT_CELEBRATION_STAGING. Sprites are sex and race neutral  */
  /* on purpose: the player and the rival change with creation, so no  */
  /* staged beat ever shows the player or the rival. The engine draws  */
  /* the beat frame under the scene title and sets it per line from    */
  /* line.beat, so every line below carries a beat. No new flags, no   */
  /* new hooks, no plot change. FX anchors sit low (y 150) so gold     */
  /* sparkle does not cross a portrait face, per the v9 note.          */
  /* ------------------------------------------------------------------ */

  var GRAD_HATCH_STAGING = {
    sceneId: 'grad_hatch',
    beats: [
      {
        id: 'classroom',
        title: 'The Classroom',
        background: asset('bg_hall.png'),
        shot: 'crowd',
        sprites: [
          { img: asset('ow_townsfolk_a.png'), x: 36, y: 96, w: 48, h: 48, label: 'Classmate', hop: { h: 6, durMs: 300 } },
          { img: asset('ow_townsfolk_b.png'), x: 172, y: 96, w: 48, h: 48, label: 'Classmate', hop: { h: 6, durMs: 300 } }
        ],
        fx: [],
        note: 'Graduation week. The classroom turns to look.'
      },
      {
        id: 'egg_glow',
        title: 'The Egg Shakes',
        background: asset('bg_hall.png'),
        /* W9 v11: gold light pulses behind the shaking egg. */
        motion: { pan: 'in', mood: 'glow' },
        /* V33: the picked egg itself, resolved at draw time. */
        sprites: [
          { sprite: 'pickedEgg', x: 96, y: 64, w: 64, h: 64, label: 'Your egg' }
        ],
        camera: { zoom: 1.1, shake: { mag: 2, dur: 260 }, letterbox: true },
        fx: ['sparkle'],
        fxAt: { x: 128, y: 120 },
        note: 'The egg shakes, cracks, and light spills out.'
      },
      {
        id: 'hatch_cheer',
        title: 'It Hatched!',
        background: asset('bg_hall.png'),
        shot: 'crowd',
        sprites: [
          { img: asset('ow_townsfolk_a.png'), x: 36, y: 96, w: 48, h: 48, label: 'Classmate', hop: { h: 6, durMs: 300 } },
          { img: asset('ow_townsfolk_b.png'), x: 172, y: 96, w: 48, h: 48, label: 'Classmate', hop: { h: 6, durMs: 300 } }
        ],
        fx: ['sparkle'],
        fxAt: { x: 128, y: 60 },
        note: 'The hatch lands and the classroom cheers.'
      },
      {
        id: 'sling',
        title: 'Your First Partner',
        background: asset('bg_hall.png'),
        /* V33: the hatched Wildlife, resolved at draw time. */
        sprites: [
          { sprite: 'hatchedWildlife', x: 88, y: 56, w: 80, h: 80, bob: 2, label: 'Your first partner' }
        ],
        fx: ['sparkle'],
        fxAt: { x: 128, y: 150 },
        note: 'Your starter Wildlife, small enough for a carry sling.'
      },
      {
        id: 'odo',
        title: 'Headteacher Odo',
        background: asset('bg_hall.png'),
        shot: 'close',
        sprites: [
          { img: asset('p_headteacher.png'), x: 88, y: 44, w: 80, h: 80, label: 'Headteacher Odo' }
        ],
        fx: [],
        note: 'Headteacher Odo points at the door.'
      }
    ]
  };

  var GRAD_HUNTER_FAIL_STAGING = {
    sceneId: 'grad_hunter_fail',
    beats: [
      {
        id: 'office',
        title: 'The Registry Office',
        background: asset('bg_hall.png'),
        sprites: [
          { img: asset('ow_townsfolk_a.png'), x: 28, y: 110, w: 40, h: 40, label: 'Hunter' },
          { img: asset('p_hunter_clerk.png'), x: 104, y: 60, w: 48, h: 48, label: 'Clerk Ivo' },
          { img: asset('ow_townsfolk_b.png'), x: 188, y: 110, w: 40, h: 40, label: 'Hunter' }
        ],
        fx: [],
        note: 'The registry office, and the queue of hunters behind you.'
      },
      {
        id: 'ivo',
        title: 'Clerk Ivo',
        background: asset('bg_hall.png'),
        shot: 'close',
        sprites: [
          { img: asset('p_hunter_clerk.png'), x: 88, y: 44, w: 80, h: 80, label: 'Clerk Ivo' }
        ],
        fx: [],
        note: 'Clerk Ivo does not even look up.'
      },
      {
        id: 'queue_groan',
        title: 'The Queue Groans',
        background: asset('bg_hall.png'),
        shot: 'crowd',
        sprites: [
          { img: asset('ow_townsfolk_a.png'), x: 36, y: 96, w: 48, h: 48, label: 'Hunter' },
          { img: asset('ow_townsfolk_b.png'), x: 172, y: 96, w: 48, h: 48, label: 'Hunter' }
        ],
        fx: [],
        note: 'The hunters in line groan behind you.'
      }
    ]
  };

  var HUNTER_EXAM_STAGING = {
    sceneId: 'hunter_exam',
    beats: [
      {
        id: 'hall',
        title: 'The Exam Hall',
        background: asset('bg_hall.png'),
        sprites: [
          { img: asset('ow_townsfolk_a.png'), x: 28, y: 110, w: 40, h: 40, label: 'Test taker' },
          { img: asset('p_hunter_clerk.png'), x: 104, y: 60, w: 48, h: 48, label: 'Clerk Ivo' },
          { img: asset('ow_townsfolk_b.png'), x: 188, y: 110, w: 40, h: 40, label: 'Test taker' }
        ],
        fx: [],
        note: 'Long desks, hard chairs, and Clerk Ivo at the front.'
      },
      {
        id: 'ivo',
        title: 'Clerk Ivo',
        background: asset('bg_hall.png'),
        shot: 'close',
        sprites: [
          { img: asset('p_hunter_clerk.png'), x: 88, y: 44, w: 80, h: 80, label: 'Clerk Ivo' }
        ],
        fx: [],
        note: 'Clerk Ivo reads the rules out loud.'
      },
      {
        id: 'nerves',
        title: 'The Hall Waits',
        background: asset('bg_hall.png'),
        shot: 'crowd',
        sprites: [
          { img: asset('ow_townsfolk_a.png'), x: 36, y: 96, w: 48, h: 48, label: 'Test taker' },
          { img: asset('ow_townsfolk_b.png'), x: 172, y: 96, w: 48, h: 48, label: 'Test taker' }
        ],
        fx: [],
        note: 'Pencils scratch. Someone is sweating through their collar.'
      }
    ]
  };

  /* One shared staging for the three exam question scenes: Ivo asks,
   * Ivo waits while the player thinks, Ivo presses for the answer. */
  var HUNTER_EXAM_Q_STAGING = {
    sceneId: 'hunter_exam_q',
    beats: [
      {
        id: 'asks',
        title: 'Clerk Ivo',
        background: asset('bg_hall.png'),
        sprites: [
          { img: asset('p_hunter_clerk.png'), x: 88, y: 44, w: 80, h: 80, label: 'Clerk Ivo' }
        ],
        fx: [],
        note: 'Clerk Ivo asks the question.'
      },
      {
        id: 'waits',
        title: 'The Hall Waits',
        background: asset('bg_hall.png'),
        sprites: [
          { img: asset('p_hunter_clerk.png'), x: 104, y: 60, w: 48, h: 48, label: 'Clerk Ivo' }
        ],
        fx: [],
        note: 'Ivo waits. The hall waits with him.'
      },
      {
        id: 'presses',
        title: 'Clerk Ivo',
        background: asset('bg_hall.png'),
        sprites: [
          { img: asset('p_hunter_clerk.png'), x: 88, y: 44, w: 80, h: 80, label: 'Clerk Ivo' }
        ],
        fx: [],
        note: 'Clerk Ivo presses for the answer.'
      }
    ]
  };

  var HUNTER_EXAM_VERDICT_STAGING = {
    sceneId: 'hunter_exam_verdict',
    beats: [
      {
        id: 'verdict',
        title: 'The Verdict',
        background: asset('bg_hall.png'),
        sprites: [
          { img: asset('p_hunter_clerk.png'), x: 88, y: 44, w: 80, h: 80, label: 'Clerk Ivo' }
        ],
        fx: [],
        note: 'Clerk Ivo counts the marks twice.'
      }
    ]
  };

  var HUNTER_EXAM_RETRY_STAGING = {
    sceneId: 'hunter_exam_retry',
    beats: [
      {
        id: 'ivo',
        title: 'Clerk Ivo',
        background: asset('bg_hall.png'),
        sprites: [
          { img: asset('p_hunter_clerk.png'), x: 88, y: 44, w: 80, h: 80, label: 'Clerk Ivo' }
        ],
        fx: [],
        note: 'Wrong. One wrong answer is one too many.'
      },
      {
        id: 'hall',
        title: 'The Exam Hall',
        background: asset('bg_hall.png'),
        sprites: [
          { img: asset('ow_townsfolk_a.png'), x: 36, y: 96, w: 48, h: 48, label: 'Test taker' },
          { img: asset('ow_townsfolk_b.png'), x: 172, y: 96, w: 48, h: 48, label: 'Test taker' }
        ],
        fx: [],
        note: 'Study, then take it again.'
      }
    ]
  };

  var HUNTER_PERMIT_STAGING = {
    sceneId: 'hunter_permit',
    beats: [
      {
        id: 'ivo_blinks',
        title: 'Clerk Ivo',
        background: asset('bg_hall.png'),
        shot: 'close',
        sprites: [
          { img: asset('p_hunter_clerk.png'), x: 88, y: 44, w: 80, h: 80, label: 'Clerk Ivo' }
        ],
        fx: [],
        note: 'Three out of three. Ivo blinks at the paper.'
      },
      {
        id: 'stamp',
        title: 'The Stamp Lands',
        background: asset('bg_hall.png'),
        shot: 'close',
        sprites: [
          { img: asset('p_hunter_clerk.png'), x: 88, y: 44, w: 80, h: 80, label: 'Clerk Ivo' }
        ],
        /* V33 stamp impact: one-shot burst ring plus shake and a
         * short white flash when the line is first shown. */
        camera: { zoom: 1.15, shake: { mag: 3, dur: 200 }, flash: { color: '#ffffff', dur: 120 } },
        fx: ['sparkle'],
        fxAt: { x: 128, y: 150 },
        fxOnce: [{ name: 'burst', at: { x: 128, y: 150 }, size: 72, delayMs: 0 }],
        note: 'The brass stamp comes down with a thud.'
      },
      {
        id: 'permit',
        title: 'The Permit',
        background: asset('bg_hall.png'),
        sprites: [
          { img: asset('p_hunter_clerk.png'), x: 88, y: 44, w: 80, h: 80, label: 'Clerk Ivo' }
        ],
        fx: ['sparkle'],
        fxAt: { x: 128, y: 150 },
        note: 'Stamped, signed, and sealed.'
      },
      {
        id: 'whisper',
        title: 'The Hall Whispers',
        background: asset('bg_hall.png'),
        sprites: [
          { img: asset('ow_townsfolk_a.png'), x: 36, y: 96, w: 48, h: 48, label: 'Test taker' },
          { img: asset('ow_townsfolk_b.png'), x: 172, y: 96, w: 48, h: 48, label: 'Test taker' }
        ],
        fx: [],
        note: 'Three out of three, did you see that?'
      }
    ]
  };

  var GUILD_REGISTER_STAGING = {
    sceneId: 'guild_register',
    beats: [
      {
        id: 'hall',
        title: 'The Guild Hall',
        background: asset('bg_hall.png'),
        sprites: [
          { img: asset('ow_townsfolk_a.png'), x: 28, y: 110, w: 40, h: 40, label: 'Trainer' },
          { img: asset('p_guild_clerk.png'), x: 104, y: 60, w: 48, h: 48, label: 'Guild Clerk Sella' },
          { img: asset('ow_townsfolk_b.png'), x: 188, y: 110, w: 40, h: 40, label: 'Trainer' }
        ],
        fx: [],
        note: 'Banners, job boards, and the smell of fresh ink.'
      },
      {
        id: 'sella',
        title: 'Guild Clerk Sella',
        background: asset('bg_hall.png'),
        shot: 'close',
        sprites: [
          { img: asset('p_guild_clerk.png'), x: 88, y: 44, w: 80, h: 80, label: 'Guild Clerk Sella' }
        ],
        fx: [],
        note: 'Guild Clerk Sella waits at the long desk.'
      },
      {
        id: 'guildmaster',
        title: 'Guildmaster Bram Hollis',
        background: asset('bg_hall.png'),
        shot: 'close',
        camera: { zoom: 1.15, zoomDur: 800 },
        sprites: [
          { img: asset('p_guildmaster.png'), x: 88, y: 44, w: 80, h: 80, label: 'Guildmaster Bram Hollis' }
        ],
        fx: [],
        note: 'Every clerk in the hall stands a little straighter.'
      },
      {
        id: 'banners',
        title: 'The Banners',
        background: asset('bg_hall.png'),
        sprites: [
          { img: asset('ow_townsfolk_a.png'), x: 36, y: 96, w: 48, h: 48, label: 'Trainer' },
          { img: asset('ow_townsfolk_b.png'), x: 172, y: 96, w: 48, h: 48, label: 'Trainer' }
        ],
        fx: [],
        note: 'Banners hang from the rafters, one for every guild rank.'
      }
    ]
  };

  var GUILD_REGISTER_DONE_STAGING = {
    sceneId: 'guild_register_done',
    beats: [
      {
        id: 'sella',
        title: 'Guild Clerk Sella',
        background: asset('bg_hall.png'),
        sprites: [
          { img: asset('p_guild_clerk.png'), x: 88, y: 44, w: 80, h: 80, label: 'Guild Clerk Sella' }
        ],
        fx: [],
        note: 'Guild Clerk Sella opens the right ledger.'
      }
    ]
  };

  /* One shared staging for the two guild registration closers. */
  var GUILD_CLOSER_STAGING = {
    sceneId: 'guild_register_closer',
    beats: [
      {
        id: 'sella',
        title: 'Guild Clerk Sella',
        background: asset('bg_hall.png'),
        sprites: [
          { img: asset('p_guild_clerk.png'), x: 88, y: 44, w: 80, h: 80, label: 'Guild Clerk Sella' }
        ],
        fx: [],
        note: 'Sign here, and here.'
      },
      {
        id: 'guildmaster',
        title: 'Guildmaster Bram Hollis',
        background: asset('bg_hall.png'),
        sprites: [
          { img: asset('p_guildmaster.png'), x: 88, y: 44, w: 80, h: 80, label: 'Guildmaster Bram Hollis' }
        ],
        fx: [],
        note: 'A trainer is a trainer, guild or bazaar.'
      },
      {
        id: 'hall',
        title: 'The Guild Hall',
        background: asset('bg_hall.png'),
        sprites: [
          { img: asset('ow_townsfolk_a.png'), x: 36, y: 96, w: 48, h: 48, label: 'Trainer' },
          { img: asset('ow_townsfolk_b.png'), x: 172, y: 96, w: 48, h: 48, label: 'Trainer' }
        ],
        fx: ['sparkle'],
        fxAt: { x: 128, y: 60 },
        note: 'You are a monster trainer now.'
      }
    ]
  };

  /* ------------------------- */
  /* (3) Grad arc.             */
  /* ------------------------- */

  defineScene({
    id: 'grad_hatch',
    chapter: 3,
    title: 'Grad Arc: The Egg Hatches',
    location: 'The mountain school, the 14th world',
    background: asset('bg_mountain.png'),
    staging: GRAD_HATCH_STAGING,
    lines: [
      narrate('Graduation week. Your egg is warm in your hands. It shakes. Once. Twice. Three times.', { beat: 1 }),
      line('player', 'You', 'It is moving! Something inside is moving!', { beat: 1 }),
      narrate('A crack runs across the shell. Then another crack. Light spills out through the cracks.', { beat: 1 }),
      narrate('A flash of white light fills the room. When it fades, a small Wildlife blinks up at you.', { beat: 2 }),
      narrate('The classroom gasps. Desks scrape. Every head in the room turns toward you.', { beat: 0 }),
      line('rival', 'Sera', 'It hatched! Right in class! Yours actually hatched!', { beat: 2 }),
      narrate('Your starter Wildlife. Your first partner. It fits in a carry sling, too young to fight yet, and it is already yours.', { beat: 3 }),
      line('headteacher', 'Headteacher Odo', 'Trainer! That Wildlife does not belong in my classroom! And you do not belong in my school anymore!', { beat: 4 }),
      line('player', 'You', 'What? But I am graduating!', { beat: 4 }),
      line('headteacher', 'Headteacher Odo', 'You are dropping out. A trainer with a live Wildlife cannot sit in my school. Out. Now. Take your partner and go.', { beat: 4 }),
      line('rival', 'Sera', 'Good luck out there, trainer. Show them what the mountain school taught you.', { beat: 2 }),
      narrate('So the player drops out of school. The egg hatches, and the school door closes behind you.', { beat: 0 })
    ],
    /* Hatch beats, in order: shake, crack, flash, reveal. The engine
     * plays them on the hatch screen. The cracked art is per picked
     * egg: egg9_cracked_whelp.png, egg9_cracked_puk.png, or
     * egg9_cracked_mandragora.png. If the cracked art file is missing,
     * the engine draws a procedural crack overlay on the whole egg
     * instead. The reveal shows the hatched Wildlife FRONT sprite
     * (b_whelp_front.png, b_puk_front.png, or b_mandragora_front.png),
     * facing the player, with its name, Codex number, and type, DS
     * style. V9-ART: the reveal used to show the back sprite. The
     * name, Codex number, and type for the picked egg come from
     * hatchReveal(state). After the reveal, the story order goes on
     * to grad_hunter_fail and the hunter exam. */
    hatch: {
      steps: ['shake', 'crack', 'flash', 'reveal'],
      shakeBeats: 3,
      crackArt: 'egg9_cracked_<id>.png per picked egg, procedural crack overlay if missing',
      revealArt: 'front sprite per picked egg, name and Codex number and type shown DS style'
    },
    onEnter: 'markEggHatched',
    next: 'grad_hunter_fail'
  });

  defineScene({
    id: 'grad_hunter_fail',
    chapter: 3,
    title: 'Grad Arc: Register as a Monster Hunter, Fail the Test',
    location: 'The hunter registry, the 14th world',
    background: asset('bg_hall.png'),
    staging: GRAD_HUNTER_FAIL_STAGING,
    lines: [
      narrate('No school, no plan, one small Wildlife in a sling. The registry office smells of old paper and older coffee.', { beat: 0 }),
      line('hunterClerk', 'Clerk Ivo', 'Name? Age? Business? We register monster hunters here, not lost students.', { beat: 1 }),
      line('player', 'You', 'I want to register as a monster hunter. I have a Wildlife. I can do the work.', { beat: 1 }),
      line('hunterClerk', 'Clerk Ivo', 'Then take the test. Question one: what do you do when a wild creature charges?', { beat: 1 }),
      line('player', 'You', 'Uh. Pet it?', { beat: 1 }),
      narrate('The hunters in line behind you groan. One of them mutters, another first timer, and the clerk does not even look up.', { beat: 2 }),
      line('hunterClerk', 'Clerk Ivo', 'Fail. Next!', { beat: 1 }),
      line('player', 'You', 'Wait, that was the whole test? One question?', { beat: 1 }),
      narrate('You register as a monster hunter, and you fail the test. The clerk stamps the paper anyway, just to get rid of you.', { beat: 1 }),
      line('hunterClerk', 'Clerk Ivo', 'Take the hunter exam if you want the permit. Study first. The exam does not forgive guessing.', { beat: 1 })
    ],
    next: 'hunter_exam'
  });

  /* The hunter exam, staged. One scene per question, so the exam
   * plays as three turns with Clerk Ivo, not one flat block of text.
   * Each question scene asks its question in dialogue, then offers
   * its 3 options as a choice. The engine presents the choice, calls
   * FED13.story.choose to record the answer, shows Ivo's feedback,
   * and moves to the next question. After question 3 the verdict
   * router grades the recorded answers: all 3 true earns the permit,
   * anything less sends the player back to study and retake.
   * The exam data still lives on hunter_exam, so gradeExam is
   * unchanged and the old single-scene exam still grades the same. */

  defineScene({
    id: 'hunter_exam',
    chapter: 3,
    title: 'Grad Arc: The Hunter Exam',
    location: 'The hunter exam hall, the 14th world',
    background: asset('bg_hall.png'),
    staging: HUNTER_EXAM_STAGING,
    lines: [
      narrate('The hunter exam hall. Long desks, hard chairs, and Clerk Ivo at the front with a stack of papers and a stamp that has ended many dreams.', { beat: 0 }),
      line('hunterClerk', 'Clerk Ivo', 'Sit. Hands where I can see them. No shouting answers at your Wildlife.', { beat: 1 }),
      narrate('Pencils scratch. Someone two desks over is sweating through their collar. The hall smells of ink and nerves.', { beat: 2 }),
      line('hunterClerk', 'Clerk Ivo', 'No whispering. No peeking. Eyes on your own paper. The stamp decides, not your friends.', { beat: 1 }),
      line('hunterClerk', 'Clerk Ivo', 'Three questions, trainer. Answer true, or go back to school. Three true answers and the permit is yours. One wrong answer and you study again and take it over.', { beat: 1 }),
      line('player', 'You', 'Three questions. I studied. I know this. I know this.', { beat: 1 }),
      line('hunterClerk', 'Clerk Ivo', 'Then prove it. First question.', { beat: 1 })
    ],
    exam: {
      id: 'hunter_exam',
      passScore: 3,
      questions: [
        {
          id: 'q1_bank',
          prompt: 'What is the bank called, where Wildlife are kept and trained?',
          options: [
            { id: 'monster_bank', label: 'The Monster Bank' },
            { id: 'wild_bank', label: 'The Wild Bank' },
            { id: 'pet_bank', label: 'The Pet Bank' }
          ],
          answer: 'monster_bank',
          explain: 'The bank is the Monster Bank, never Wild Bank.'
        },
        {
          id: 'q2_king',
          prompt: 'Who sits above The Thirteen as the 14th?',
          options: [
            { id: 'gilded_voice', label: 'The Gilded Voice' },
            { id: 'maren', label: 'Maren Saltwright' },
            { id: 'warden', label: 'A Lumen Warden' }
          ],
          answer: 'gilded_voice',
          explain: 'The Gilded Voice sits above The Thirteen as the 14th.'
        },
        {
          id: 'q3_bondkin',
          prompt: 'A Bondkin has sense: speech, memory, and the power to choose. How does a Bondkin join a trainer?',
          options: [
            { id: 'asks', label: 'The Bondkin asks to join. The trainer never hunts them.' },
            { id: 'hunts', label: 'The trainer hunts the Bondkin down.' },
            { id: 'buys', label: 'The trainer buys the Bondkin at market.' }
          ],
          answer: 'asks',
          explain: 'Bondkin ask to join. The trainer never hunts them.'
        }
      ]
    },
    next: 'hunter_exam_q1'
  });

  defineScene({
    id: 'hunter_exam_q1',
    chapter: 3,
    title: 'Grad Arc: Exam Question 1 of 3',
    location: 'The hunter exam hall, the 14th world',
    background: asset('bg_hall.png'),
    staging: HUNTER_EXAM_Q_STAGING,
    lines: [
      line('hunterClerk', 'Clerk Ivo', 'Question one. What is the bank called, where Wildlife are kept and trained?', { beat: 0 }),
      line('player', 'You', 'The bank... the bank where Wildlife are kept and trained. I know this one.', { beat: 1 }),
      narrate('A pencil stops scratching somewhere behind you. The whole hall is listening too.', { beat: 1 }),
      line('hunterClerk', 'Clerk Ivo', 'Answer, trainer. The whole hall is listening.', { beat: 2 })
    ],
    examQuestion: 'q1_bank',
    choice: choice('What is the bank called?', [
      { id: 'monster_bank', label: 'The Monster Bank' },
      { id: 'wild_bank', label: 'The Wild Bank' },
      { id: 'pet_bank', label: 'The Pet Bank' }
    ]),
    onChoose: 'answerExamQuestion',
    next: 'hunter_exam_q2'
  });

  defineScene({
    id: 'hunter_exam_q2',
    chapter: 3,
    title: 'Grad Arc: Exam Question 2 of 3',
    location: 'The hunter exam hall, the 14th world',
    background: asset('bg_hall.png'),
    staging: HUNTER_EXAM_Q_STAGING,
    lines: [
      line('hunterClerk', 'Clerk Ivo', 'Question two. Who sits above The Thirteen as the 14th?', { beat: 0 }),
      line('player', 'You', 'Above The Thirteen... the 14th. Think. The whole mountain knows this name.', { beat: 1 }),
      narrate('The hall holds its breath. Even the clock on the wall seems to stop ticking.', { beat: 1 }),
      line('hunterClerk', 'Clerk Ivo', 'Careful. That title has ended more dreams than the other two questions together.', { beat: 2 })
    ],
    examQuestion: 'q2_king',
    choice: choice('Who sits above The Thirteen as the 14th?', [
      { id: 'gilded_voice', label: 'The Gilded Voice' },
      { id: 'maren', label: 'Maren Saltwright' },
      { id: 'warden', label: 'A Lumen Warden' }
    ]),
    onChoose: 'answerExamQuestion',
    next: 'hunter_exam_q3'
  });

  defineScene({
    id: 'hunter_exam_q3',
    chapter: 3,
    title: 'Grad Arc: Exam Question 3 of 3',
    location: 'The hunter exam hall, the 14th world',
    background: asset('bg_hall.png'),
    staging: HUNTER_EXAM_Q_STAGING,
    lines: [
      line('hunterClerk', 'Clerk Ivo', 'Last question. A Bondkin has sense: speech, memory, and the power to choose. How does a Bondkin join a trainer?', { beat: 0 }),
      line('player', 'You', 'Last one. Speech, memory, and the power to choose. How do they join?', { beat: 1 }),
      narrate('Somewhere, a chair creaks. Ivo does not blink. Neither does anyone else.', { beat: 1 }),
      line('hunterClerk', 'Clerk Ivo', 'Last one. Say it like you mean it.', { beat: 2 })
    ],
    examQuestion: 'q3_bondkin',
    choice: choice('How does a Bondkin join a trainer?', [
      { id: 'asks', label: 'The Bondkin asks to join. The trainer never hunts them.' },
      { id: 'hunts', label: 'The trainer hunts the Bondkin down.' },
      { id: 'buys', label: 'The trainer buys the Bondkin at market.' }
    ]),
    onChoose: 'answerExamQuestion',
    next: 'hunter_exam_verdict'
  });

  defineScene({
    id: 'hunter_exam_verdict',
    chapter: 3,
    title: 'Grad Arc: The Verdict',
    location: 'The hunter exam hall, the 14th world',
    background: asset('bg_hall.png'),
    router: true,
    routeTo: function (state) {
      var result = examVerdict(state);
      return result && result.passed ? 'hunter_permit' : 'hunter_exam_retry';
    },
    staging: HUNTER_EXAM_VERDICT_STAGING,
    lines: [
      narrate('Clerk Ivo counts the marks on your paper, twice, like he hopes he misread them.', { beat: 0 })
    ],
    next: 'hunter_permit'
  });

  defineScene({
    id: 'hunter_exam_retry',
    chapter: 3,
    title: 'Grad Arc: Fail the Exam, Study Again',
    location: 'The hunter exam hall, the 14th world',
    background: asset('bg_hall.png'),
    staging: HUNTER_EXAM_RETRY_STAGING,
    lines: [
      line('hunterClerk', 'Clerk Ivo', 'Wrong. One wrong answer is one too many. The permit is not for guessers.', { beat: 0 }),
      line('player', 'You', 'I... I will study. I will be back.', { beat: 0 }),
      line('hunterClerk', 'Clerk Ivo', 'Study first. The exam does not forgive guessing. The bank is the Monster Bank, the one above The Thirteen is the Gilded Voice, and Bondkin ask to join. Learn it cold, then come back.', { beat: 0 }),
      narrate('You failed the hunter exam. Study, then take it again.', { beat: 1 })
    ],
    next: 'hunter_exam'
  });

  /* The permit award, its own moment. The old build folded the permit
   * and the guild into one scene; they are two beats now. The stamp
   * lands here, in the exam hall, before the player ever reaches
   * the guild hall. */

  defineScene({
    id: 'hunter_permit',
    chapter: 3,
    title: 'Grad Arc: The Permit',
    location: 'The hunter exam hall, the 14th world',
    background: asset('bg_hall.png'),
    staging: HUNTER_PERMIT_STAGING,
    lines: [
      narrate('Three answers, all true. The clerk blinks at the paper like it has insulted him.', { beat: 0 }),
      line('hunterClerk', 'Clerk Ivo', 'Huh. Three out of three. Fine.', { beat: 0 }),
      narrate('Clerk Ivo takes a brass stamp from his drawer, inks it slow, and brings it down on your paper with a thud that echoes off the hall walls.', { beat: 1 }),
      line('hunterClerk', 'Clerk Ivo', 'Hunter permit. Stamped, signed, and sealed. Do not make me regret it.', { beat: 2 }),
      narrate('The permit is yours. Your name, your Wildlife, and the stamp of the hunter registry, all on one paper.', { beat: 2 }),
      narrate('Somewhere behind you, a chair scrapes. Another test taker whispers, three out of three, did you see that?', { beat: 3 }),
      line('player', 'You', 'A permit. My permit. I am a licensed hunter now.', { beat: 2 }),
      line('hunterClerk', 'Clerk Ivo', 'Licensed to hunt wild creatures, not to pet them. Now go. The guild hall is down the road, and Guild Clerk Sella is waiting on your signature.', { beat: 0 })
    ],
    fx: ['sparkle'],
    onEnter: 'grantHunterPermit',
    next: 'hunter_permit_cheer'
  });

  /* V9-SYS: the permit celebration, a new beat between the permit
   * and the guild hall. Same story: the permit is granted, the
   * trainer goes to register. Nothing here grants or changes a
   * flag; the permit was already granted by hunter_permit onEnter.
   * The hall erupts, Ivo almost smiles, and the staging carries
   * gold sparkle, the confetti light the engine draws. Every line
   * carries a staging beat, as the validator requires. */
  var PERMIT_CELEBRATION_STAGING = {
    sceneId: 'hunter_permit_cheer',
    beats: [
      {
        id: 'hall_erupts',
        background: asset('bg_hall.png'),
        shot: 'crowd',
        sprites: [
          { img: asset('ow_townsfolk_a.png'), x: 28, y: 110, w: 40, h: 40, label: 'Test taker', hop: { h: 6, durMs: 300 } },
          { img: asset('p_hunter_clerk.png'), x: 104, y: 60, w: 48, h: 48, label: 'Clerk Ivo' },
          { img: asset('ow_townsfolk_b.png'), x: 188, y: 110, w: 40, h: 40, label: 'Test taker', hop: { h: 6, durMs: 300 } }
        ],
        fx: ['sparkle'],
        fxAt: { x: 128, y: 150 },
        note: 'The exam hall erupts. Papers in the air, cheers off the walls.'
      },
      {
        id: 'ivo_almost_smiles',
        background: asset('bg_hall.png'),
        sprites: [
          { img: asset('p_hunter_clerk.png'), x: 88, y: 44, w: 80, h: 80, label: 'Clerk Ivo' }
        ],
        fx: ['sparkle'],
        fxAt: { x: 128, y: 150 },
        note: 'Clerk Ivo almost smiles. Almost.'
      }
    ]
  };

  defineScene({
    id: 'hunter_permit_cheer',
    chapter: 3,
    title: 'Grad Arc: The Hall Cheers',
    location: 'The hunter exam hall, the 14th world',
    background: asset('bg_hall.png'),
    staging: PERMIT_CELEBRATION_STAGING,
    lines: [
      narrate('The hall erupts. Chairs scrape, papers fly, and the other test takers cheer like the exam just ended for all of them.', { beat: 0 }),
      line('hunterClerk', 'Clerk Ivo', 'Quiet! Quiet in my hall! ... Fine. One cheer. You earned one cheer.', { beat: 1 }),
      narrate('Clerk Ivo waves the noise down, and for half a second he almost smiles. Then the stamp goes back in the drawer and the hall is his again.', { beat: 1 }),
      line('player', 'You', 'Three out of three. I did it. I really did it.', { beat: 0 }),
      narrate('Your Wildlife chirps from its sling, loud and proud, and the whole hall laughs with it, not at it.', { beat: 0 })
    ],
    fx: ['sparkle'],
    next: 'guild_register'
  });

  /* Guild registration, its own scene. Guild Clerk Sella checks the
   * permit, Guildmaster Bram Hollis welcomes the trainer, and the
   * player picks the road: register with the guild, or register with
   * the hiring bazaar across the square. Both roads make the player
   * a monster trainer. The choice hook records which road was picked,
   * and the done router plays the matching closing scene. */

  defineScene({
    id: 'guild_register',
    chapter: 3,
    title: 'Grad Arc: Register With a Bazaar or Guild',
    location: 'The guild hall, the 14th world',
    background: asset('bg_hall.png'),
    staging: GUILD_REGISTER_STAGING,
    lines: [
      narrate('The guild hall. Banners, job boards, and the smell of fresh ink. Guild Clerk Sella waits at the long desk with two ledgers open.', { beat: 0 }),
      narrate('Banners hang from the rafters, one for every guild rank, and the boards are crowded with trainers reading missions. A clerk at the next desk stamps a paper so hard the whole desk jumps.', { beat: 3 }),
      line('guildClerk14', 'Guild Clerk Sella', 'Permit, please. Good. Stamped by Ivo himself. That almost never happens on the first pass.', { beat: 1 }),
      line('player', 'You', 'I want to register to become a monster trainer.', { beat: 1 }),
      line('guildClerk14', 'Guild Clerk Sella', 'Then you register here, with the guild, or with the hiring bazaar across the square. Same permit, different road. The guild posts missions. The bazaar posts hire work. Pick one.', { beat: 1 }),
      narrate('A tall man in a blue coat with gold trim steps out of the back office. Every clerk in the hall stands a little straighter.', { beat: 2 }),
      line('guildmaster', 'Guildmaster Bram Hollis', 'Trainer. Sella tells me you passed Ivo on the first pass. Ivo fails everyone on the first pass. So either you studied, or you are lucky. Which is it?', { beat: 2 }),
      line('player', 'You', 'I studied, Guildmaster.', { beat: 2 }),
      line('guildmaster', 'Guildmaster Bram Hollis', 'Good answer. Luck runs out. Study does not. Sella, sign the trainer up.', { beat: 2 }),
      line('guildClerk14', 'Guild Clerk Sella', 'Heard that, hall? First pass on Ivo, and the Guildmaster noticed. Sign here, trainer, before he changes his mind.', { beat: 1 })
    ],
    choice: choice('Register with the guild, or with the hiring bazaar?', [
      { id: 'guild', label: 'Register with the guild' },
      { id: 'bazaar', label: 'Register with the hiring bazaar' }
    ]),
    onChoose: 'registerTrainer',
    next: 'guild_register_done'
  });

  defineScene({
    id: 'guild_register_done',
    chapter: 3,
    title: 'Grad Arc: Registered',
    location: 'The guild hall, the 14th world',
    background: asset('bg_hall.png'),
    router: true,
    routeTo: function (state) {
      if (state && state.flags && state.flags.bazaarRegistered) {
        return 'guild_register_bazaar';
      }
      return 'guild_register_guild';
    },
    staging: GUILD_REGISTER_DONE_STAGING,
    lines: [
      narrate('Guild Clerk Sella opens the right ledger and turns it toward you.', { beat: 0 })
    ],
    next: 'guild_register_guild'
  });

  defineScene({
    id: 'guild_register_guild',
    chapter: 3,
    title: 'Grad Arc: Monster Trainer, Guild Road',
    location: 'The guild hall, the 14th world',
    background: asset('bg_hall.png'),
    staging: GUILD_CLOSER_STAGING,
    lines: [
      line('guildClerk14', 'Guild Clerk Sella', 'Sign here, and here. Welcome to the guild, monster trainer.', { beat: 0 }),
      line('player', 'You', 'Monster trainer. That sounds right. Better than monster breeder, better than monster bank clerk. That is not a lucrative position at all.', { beat: 0 }),
      line('guildmaster', 'Guildmaster Bram Hollis', 'Trainer it is. Your Wildlife rides in a sling until it can fight. Keep it fed, keep it close, and keep your eyes on the road down.', { beat: 1 }),
      line('guildClerk14', 'Guild Clerk Sella', 'Your name is on the guild board now. Missions, pay, and the road to Saltquay. That is the guild road.', { beat: 0 }),
      line('guildClerk14', 'Guild Clerk Sella', 'The board is yours now, trainer. The whole hall saw you sign.', { beat: 0 }),
      narrate('The career ladder is climbed: egg, hatch, drop out, register, fail, exam, permit, guild, monster trainer. You are a monster trainer now.', { beat: 2 })
    ],
    gradArcEnd: true,
    next: 'road_down_gate'
  });

  defineScene({
    id: 'guild_register_bazaar',
    chapter: 3,
    title: 'Grad Arc: Monster Trainer, Bazaar Road',
    location: 'The guild hall, the 14th world',
    background: asset('bg_hall.png'),
    staging: GUILD_CLOSER_STAGING,
    lines: [
      line('guildClerk14', 'Guild Clerk Sella', 'The bazaar road it is. Same permit, different ledger. Sign here, and here.', { beat: 0 }),
      line('guildClerk14', 'Guild Clerk Sella', 'The broker across the square will stamp your hire papers. Hire work, day pay, and no guild board. You are a monster trainer either way.', { beat: 0 }),
      line('player', 'You', 'Monster trainer. That sounds right. Better than monster breeder, better than monster bank clerk. That is not a lucrative position at all.', { beat: 0 }),
      line('guildmaster', 'Guildmaster Bram Hollis', 'A trainer is a trainer, guild or bazaar. Your Wildlife rides in a sling until it can fight. Keep it fed, keep it close, and keep your eyes on the road down.', { beat: 1 }),
      line('guildClerk14', 'Guild Clerk Sella', 'The bazaar broker is waiting across the square. Tell him Sella sent you, and hold your head up.', { beat: 0 }),
      narrate('The career ladder is climbed: egg, hatch, drop out, register, fail, exam, permit, bazaar, monster trainer. You are a monster trainer now.', { beat: 2 })
    ],
    gradArcEnd: true,
    next: 'road_down_gate'
  });

  /* ------------------------- */
  /* (4) The road down.        */
  /* ------------------------- */

  /* Polar variant: getScene returns a Dreamrest copy of this scene
   * (roadDownGateScene) for a Polar player, so this Solar definition
   * below stays exactly as it is. */
  defineScene({
    id: 'road_down_gate',
    chapter: 4,
    title: 'The Road Down: The Gatehollow Gate Seals',
    location: 'The Gatehollow Gate, the 14th world',
    background: asset('map_gatehollow.png'),
    video: asset('video/cs-gate-seal.mp4'),
    cinematic: 'gateSeal',
    cinematicData: ROAD_DOWN.gateSeal,
    onEnter: 'sealGate',
    lines: [
      narrate('You leave the 14th world on foot, down the pilgrim road from the Gatehollow Gate at the foot of the mountain to the Realm Map road to Cragfall.'),
      line('player', 'You', 'One bag. One permit. One small Wildlife in a sling. And one year of waiting behind me.'),
      narrate('The Gatehollow Gate is the old land gate between the 14th world and the Realm Map. You step through it, and it seals behind you.'),
      narrate('Behind you, stone grinds on stone. The light narrows to a line, then to nothing. The gate seals.'),
      line('player', 'You', 'It sealed. The gate sealed behind me.'),
      narrate('That sealing is why the 14th world stays locked for the rest of the game until after the Hall of Fame, and why the return after the Hall of Fame is a return, not a first visit.'),
      line('player', 'You', 'Maren Saltwright. One million Cr. I set off from the 14th world to train and work at taking the 1 million quest. The training starts now.')
    ],
    fx: ['shield'],
    next: 'road_down_walk'
  });

  defineScene({
    id: 'road_down_walk',
    chapter: 4,
    title: 'The Road Down: The Pilgrim Road Walk',
    location: 'The pilgrim road, Gatehollow Gate to Cragfall',
    background: asset('map_road.png'),
    video: asset('video/cs-pilgrim-road-walk.mp4'),
    walk: 'roadWalk',
    walkData: ROAD_DOWN.roadWalk,
    onEnter: 'markRoadWalkDone',
    lines: [
      narrate('The pilgrim road runs straight and steep. You walk it on foot, step by step, south toward Cragfall. Your trainer sprite walks the center path, tall grass on both sides.'),
      narrate('Tall grass on both sides. Wild creatures walk in the open here. There are no surprise attacks.'),
      line('player', 'You', 'Cragfall first, then Saltquay harbor. One road, one direction, no way back.'),
      narrate('Cragfall lies ahead, then Saltquay harbor. The training on this road is what prepares you for Main Mission 1.', { video: asset('video/cs-cragfall-ahead.mp4') }),
      line('player', 'You', 'Last slope. Salt wind on the air now. The harbor gate at dawn is close.')
    ],
    next: 'prologue_solar'
  });

  /* ------------------------- */
  /* (5) Prologue, Realm Map.  */
  /* Mankind only work.        */
  /* ------------------------- */

  /* V39 FIX BATCH (M1): each prologue gets its own picture and staging.
   * Emberdeep is a dark underground hideout, Frostvein Hold is blue ice
   * houses under a cracked ice wall. The trainer sprite stands in as the
   * hooded player; the starter stays in the sling and never appears. */
  var PROLOGUE_SOLAR_STAGING = {
    sceneId: 'prologue_solar',
    beats: [
      {
        id: 'hideout_wide',
        title: 'Emberdeep',
        background: asset('bg_emberdeep.png'),
        /* V81 E-20: world-015, the opening beat before the Well
         * Mouth: Emberdeep above, dusk turning to night. */
        video: asset('video/cs-cragfall-above-emberdeep.mp4'),
        motion: { pan: 'left', mood: 'hall' },
        sprites: [
          { sprite: 'trainer', x: 104, y: 88, w: 48, h: 48, label: 'You' }
        ],
        fx: [],
        note: 'Emberdeep, a dark robed hood underground, hiding from the polar faction.'
      },
      {
        id: 'hood_up',
        title: 'Hood Up, Head Down',
        background: asset('bg_emberdeep.png'),
        shot: 'close',
        sprites: [
          { sprite: 'trainer', x: 88, y: 56, w: 80, h: 80, label: 'You' }
        ],
        fx: [],
        note: 'Hood up, head down. The polar faction hunts Solar down here.'
      },
      {
        id: 'sling',
        title: 'The Carry Sling',
        background: asset('bg_emberdeep.png'),
        motion: { pan: 'in', mood: 'hall' },
        sprites: [
          { sprite: 'trainer', x: 104, y: 88, w: 48, h: 48, label: 'You' }
        ],
        fx: [],
        note: 'Your starter Wildlife sleeps in its carry sling, too young to fight.'
      },
      {
        id: 'well_mouth',
        title: 'The Well Mouth',
        background: asset('bg_emberdeep.png'),
        /* V81 E-20: world-016, the Well Mouth itself, misty daylight.
         * Picked as the single Well Mouth; world-021 is the frost-rim
         * alternate and is NOT wired as a second Well Mouth. This beat
         * plays on the second prologue line, after the opening beat. */
        video: asset('video/cs-solar-opening-well-mouth.mp4'),
        motion: { pan: 'in', mood: 'outdoor' },
        sprites: [
          { sprite: 'trainer', x: 104, y: 88, w: 48, h: 48, label: 'You' }
        ],
        fx: [],
        note: 'The Well Mouth, the dry stone well behind the fallen shrine.'
      }
    ]
  };

  var PROLOGUE_POLAR_STAGING = {
    sceneId: 'prologue_polar',
    beats: [
      {
        id: 'hold_wide',
        title: 'Frostvein Hold',
        background: asset('bg_frostvein.png'),
        motion: { pan: 'left', mood: 'outdoor' },
        sprites: [
          { sprite: 'trainer', x: 104, y: 88, w: 48, h: 48, label: 'You' }
        ],
        fx: [],
        note: 'Frostvein Hold, a glacial tribe that fears their homes will melt.'
      },
      {
        id: 'thin_ice',
        title: 'The Ice Is Thin',
        background: asset('bg_frostvein.png'),
        shot: 'close',
        sprites: [
          { sprite: 'trainer', x: 88, y: 56, w: 80, h: 80, label: 'You' }
        ],
        fx: [],
        note: 'The ice is thin this year. The tribe says the sun god is angry.'
      },
      {
        id: 'sling',
        title: 'The Carry Sling',
        background: asset('bg_frostvein.png'),
        motion: { pan: 'in', mood: 'outdoor' },
        sprites: [
          { sprite: 'trainer', x: 104, y: 88, w: 48, h: 48, label: 'You' }
        ],
        fx: [],
        note: 'Your starter Wildlife sleeps in its carry sling, too young to fight.'
      }
    ]
  };

  defineScene({
    id: 'prologue_solar',
    chapter: 5,
    title: 'Prologue: Emberdeep',
    location: 'Emberdeep, the Realm Map',
    background: asset('bg_emberdeep.png'),
    race: 'solar',
    staging: PROLOGUE_SOLAR_STAGING,
    lines: [
      narrate('The prologue plays on the Realm Map, after the school arc. Solar players start in Emberdeep, a dark robed hood underground, hiding from the polar faction.', { beat: 0 }),
      /* V81 E-20: beat 3 is the Well Mouth clip, played here, on the
       * second line, so the opening beat (015) plays before it. No
       * prologue line names the Well Mouth in text; this is the first
       * line after the opening establishing shot. */
      narrate('The prologue is Mankind only work, using Crafts. No Bondkin fights in the prologue. No Wildlife catching in the prologue.', { beat: 3 }),
      line('player', 'You', 'Emberdeep. Hood up, head down. The polar faction hunts Solar down here, and I am Solar.', { beat: 1 }),
      narrate('Your starter Wildlife sleeps in its carry sling, too young to fight. It travels with you, and it does not fight. Its first battles come later, on the road to Saltquay.', { beat: 2 }),
      line('player', 'You', 'Sleep, little one. I will carry this part alone. Mankind only. That is the rule down here.', { beat: 1 })
    ],
    prologue: { race: 'solar', start: 'Emberdeep', combat: 'mankind_only_crafts' },
    next: 'prologue_proofs_solar'
  });

  defineScene({
    id: 'prologue_polar',
    chapter: 5,
    title: 'Prologue: Frostvein Hold',
    location: 'Frostvein Hold, the Realm Map',
    background: asset('bg_frostvein.png'),
    race: 'polar',
    staging: PROLOGUE_POLAR_STAGING,
    lines: [
      narrate('The prologue plays on the Realm Map, after the school arc. Polar players start in Frostvein Hold, as part of a glacial tribe that fears their homes will melt, sending warriors to appease the sun god.', { beat: 0 }),
      narrate('The prologue is Mankind only work, using Crafts. No Bondkin fights in the prologue. No Wildlife catching in the prologue.', { beat: 0 }),
      line('player', 'You', 'Frostvein Hold. The ice is thin this year. The tribe says the sun god is angry. I am not sure the sun god is the problem.', { beat: 1 }),
      narrate('Your starter Wildlife sleeps in its carry sling, too young to fight. It travels with you, and it does not fight. Its first battles come later, on the road to Saltquay.', { beat: 2 }),
      line('player', 'You', 'Sleep, little one. I will carry this part alone. Mankind only. That is the rule up here.', { beat: 1 })
    ],
    prologue: { race: 'polar', start: 'Frostvein Hold', combat: 'mankind_only_crafts' },
    next: 'prologue_proofs_polar'
  });

  defineScene({
    id: 'prologue_proofs_solar',
    chapter: 5,
    title: 'Prologue: First Proofs, Solar Road',
    location: 'The Solar road, the Realm Map',
    background: asset('bg_grass.png'),
    race: 'solar',
    lines: [
      narrate('In the prologue you meet the Lumen Wardens for the first time: Warden Mirelle Voss with her Echo Wisp on the Solar side.'),
      line('mirelle', 'Warden Mirelle Voss', 'Trainer. Stop. You walk into a war that was built, not born. Look, and I will show you the proof.'),
      line('mirelle', 'Warden Mirelle Voss', 'First proof: a sealed Hollow pen under Emberdeep. Forced Hollow Wildlife, locked away where no one looks.'),
      line('mirelle', 'Warden Mirelle Voss', 'Second proof: the Saltquay Proof. Third: the taint in the meltwater. Fourth: the Thirteen brand under the soot at the burned storehouse.'),
      narrate('Warden Mirelle Voss presses a sealed proof into your hand. The Saltquay Proof, stamped and tied with cord. You keep it safe.'),
      line('player', 'You', 'The Solar and Polar war is stoked, not natural. Someone wants us fighting each other.'),
      line('mirelle', 'Warden Mirelle Voss', 'Yes. Remember that when someone tells you the other side started it.'),
      narrate('You meet the other side for the first time on the Solar road: Kessa Frostmark. She survives the prologue, and she returns later.'),
      line('kessa', 'Kessa Frostmark', 'Solar. I should fight you. But my blade is tired of orders that make no sense. Go. We will meet again.'),
      narrate('The prologue ends at Saltquay, at the harbor gate at dawn. You are Mankind level 5 on arrival.')
    ],
    onEnter: 'setPrologueLevel5',
    next: 'road_to_saltquay'
  });

  defineScene({
    id: 'prologue_proofs_polar',
    chapter: 5,
    title: 'Prologue: First Proofs, Polar Pass',
    location: 'The Polar pass, the Realm Map',
    background: asset('bg_mountain.png'),
    race: 'polar',
    lines: [
      narrate('In the prologue you meet the Lumen Wardens for the first time: Warden Wren Hallowlight with her Echo Ghost Vigil on the Polar side.'),
      line('wren', 'Warden Wren Hallowlight', 'Trainer. Stop. You walk into a war that was built, not born. Look, and I will show you the proof.'),
      line('wren', 'Warden Wren Hallowlight', 'First proof: a sealed Hollow pen under Emberdeep. Forced Hollow Wildlife, locked away where no one looks.'),
      line('wren', 'Warden Wren Hallowlight', 'Second proof: the Saltquay Proof. Third: the taint in the meltwater. Fourth: the Thirteen brand under the soot at the burned storehouse.'),
      narrate('Warden Wren Hallowlight presses a sealed proof into your hand. The Saltquay Proof, stamped and tied with cord. You keep it safe.'),
      line('player', 'You', 'The Solar and Polar war is stoked, not natural. Someone wants us fighting each other.'),
      line('wren', 'Warden Wren Hallowlight', 'Yes. Remember that when someone tells you the other side started it.'),
      narrate('You meet the other side for the first time on the Polar pass: Dara Sunbrand. She survives the prologue, and she returns later.'),
      line('dara', 'Dara Sunbrand', 'Polar. I should fight you. But my blade is tired of orders that make no sense. Go. We will meet again.'),
      narrate('The prologue ends at Saltquay, at the harbor gate at dawn. You are Mankind level 5 on arrival.')
    ],
    onEnter: 'setPrologueLevel5',
    next: 'road_to_saltquay'
  });

  /* ------------------------- */
  /* (6) Road to Saltquay:     */
  /* first 1v1 battles.        */
  /* ------------------------- */

  /* V80 E-07: the road gauntlet is three scenes now, one battle
   * each, instead of one scene with three battles. A loss used to
   * end the whole chain at the overworld and the walk back to
   * Saltquay skipped the road entirely, so the lost battle was
   * never re-presented. One battle per scene lets each scene's
   * onEnter record the previous battle won, so the Saltquay
   * arrival trigger (roadResumeSceneId below) can send the player
   * back to the exact battle they lost, healed, with no soft lock:
   * every loss heals the party the same way as before and the
   * trigger re-presents the same scene again. The first scene
   * keeps the id road_to_saltquay, so the chain, the drivers, and
   * the loss staging all still open on the same scene. */
  defineScene({
    id: 'road_to_saltquay',
    chapter: 6,
    title: 'The Road to Saltquay: First Battles',
    location: 'The road to Saltquay, the Realm Map',
    background: asset('bg_grass.png'),
    onEnter: 'markRoadGauntletStarted',
    lines: [
      narrate('The road to Saltquay. Tall grass, open sky, and wild creatures on the field, visible, no random encounters.'),
      narrate('Your starter Wildlife is out of the sling now. Old enough to fight. This is its first battle.'),
      line('player', 'You', 'Ready, little one? First battle. Just us. One on one.'),
      narrate('On the road to Saltquay, after the prologue, you battle with the hatched egg Wildlife in 1v1 battles. Trial Battle 1 is still ahead. These battles are how you get there.')
    ],
    battles: [
      {
        id: 'road_1v1_first',
        kind: 'wildlife_1v1',
        note: 'First 1v1 battle with the hatched Wildlife. The starter fights alone here.'
      }
    ],
    next: 'road_to_saltquay_second'
  });

  defineScene({
    id: 'road_to_saltquay_second',
    chapter: 6,
    title: 'The Road to Saltquay: Second Battle',
    location: 'The road to Saltquay, the Realm Map',
    background: asset('bg_grass.png'),
    onEnter: 'markRoadBattle1Won',
    lines: [
      narrate('The road runs on. Another wild creature steps out of the tall grass, ready to fight.'),
      line('player', 'You', 'Again, little one. Same as before. One on one.')
    ],
    battles: [
      {
        id: 'road_1v1_second',
        kind: 'wildlife_1v1',
        note: 'Second 1v1 battle on the road to Saltquay.'
      }
    ],
    next: 'road_to_saltquay_third'
  });

  defineScene({
    id: 'road_to_saltquay_third',
    chapter: 6,
    title: 'The Road to Saltquay: Third Battle',
    location: 'The road to Saltquay, the Realm Map',
    background: asset('bg_grass.png'),
    onEnter: 'markRoadBattle2Won',
    lines: [
      line('player', 'You', 'Good. You are learning fast. One more patch of grass, then the harbor gate at dawn.'),
      narrate('One last wild creature on the road, between you and the harbor gate at dawn.')
    ],
    battles: [
      {
        id: 'road_1v1_third',
        kind: 'wildlife_1v1',
        note: 'Third 1v1 battle on the road to Saltquay.'
      }
    ],
    next: 'saltquay_arrival'
  });

  /* ------------------------- */
  /* (6b) Saltquay arrival.    */
  /* ADV-ROAD: harbor gate at  */
  /* dawn, then the first guild */
  /* board sighting.           */
  /* ------------------------- */

  defineScene({
    id: 'saltquay_arrival',
    chapter: 6,
    title: 'Saltquay Arrival: The Harbor Gate at Dawn',
    location: 'Saltquay, the harbor gate at dawn',
    background: asset('bg_harbor.png'),
    video: asset('video/cs-saltquay-arrival.mp4'),
    cinematic: 'saltquayArrival',
    cinematicData: ROAD_DOWN.saltquayArrival,
    onEnter: 'markSaltquayArrival',
    lines: [
      narrate('Saltquay harbor gate, at dawn. Mankind level 5. Gulls, salt air, and the harbor spread out below the gate. You made it.'),
      /* V59 BALANCE: the road battle gauntlet leaves the starter
       * Wildlife hurt, and the first grid is tight enough that a
       * hurt entry loses. Rest at the gate: the hook below heals
       * the party to full on arrival, once, so the first grid
       * starts at full HP. */
      narrate('You catch your breath at the gate. Your Wildlife rests a moment in the shade of the harbor wall, and the road wear falls away.'),
      narrate('Your party was fully healed.'),
      line('player', 'You', 'Saltquay. After the mountain, after the road, after the prologue. I am here.'),
      narrate('Your starter Wildlife rides out of its sling now, old enough to fight, and your arc Bondkin waits somewhere in this town.'),
      line('player', 'You', 'First, the guild hall. The board is already posted. Let me see what Saltquay is hiring for.')
    ],
    next: 'saltquay_guild_board_sighting'
  });

  defineScene({
    id: 'saltquay_guild_board_sighting',
    chapter: 6,
    title: 'First Guild Board Sighting',
    location: 'Saltquay guild hall steps',
    background: asset('bg_harbor.png'),
    video: asset('video/cs-guild-hall.mp4'),
    guildBoardSighting: ROAD_DOWN.guildBoardSighting,
    onEnter: 'markGuildBoardSeen',
    lines: [
      narrate('The guild hall steps. A posted copy of the job board hangs by the door, where every trainer walking in can read it.'),
      line('guildClerk', 'Guild Clerk Petra', 'That posted copy is real, trainer. Read the top card. It sits there in gold ink.'),
      line('player', 'You', 'Main Mission 1. Takedown of Maren Saltwright. Reward: 1,000,000 Cr.'),
      line('guildClerk', 'Guild Clerk Petra', 'Same man that beat you in the cold open. The full board is inside when you are ready to take it.'),
      line('player', 'You', 'I am ready. After the Monster Bank, I am taking that card.'),
      narrate('The first guild board sighting. The 1,000,000 Cr card is seen here, before the Monster Bank stop, and it is taken later on the full job board.')
    ],
    next: 'monster_bank_stop'
  });

  /* ------------------------- */
  /* (7) Monster Bank stop.    */
  /* ------------------------- */

  defineScene({
    id: 'monster_bank_stop',
    chapter: 7,
    title: 'Monster Bank Stop: Broker Voss Explains the Bank',
    location: 'The Monster Bank, Saltquay branch',
    background: asset('bg_hall.png'),
    lines: [
      narrate('The Monster Bank branch stands by the harbor, the one you passed on the way in from the gate, and a broad-shouldered Mankind in an apron waves you in.', { beat: 0 }),
      line('brokerVoss', 'Broker Voss', 'Trainer! First time at the Monster Bank? Come in, come in. I am Broker Voss, and this is my branch.', { beat: 0 }),
      line('player', 'You', 'What does the bank do, exactly?', { beat: 0 }),
      line('brokerVoss', 'Broker Voss', 'The Monster Bank keeps your Wildlife safe. You store Wildlife here, you train them here, you pick your team of six here.', { beat: 1 }),
      line('brokerVoss', 'Broker Voss', 'Think of it like a daycare and a bank in one building. Your Wildlife rest, grow, and wait for you, and you take them out when you need them.', { beat: 1 }),
      line('brokerVoss', 'Broker Voss', 'There is a branch in every town and a post in every village. Same rules everywhere. The bank is the Monster Bank, never Wild Bank. Remember that and we will get along.', { beat: 1 }),
      line('brokerVoss', 'Broker Voss', 'The roster holds 500 Wildlife, and the deploy team holds 6. Pick your six here, and the rest wait in the pens, safe and warm.', { beat: 1 }),
      line('brokerVoss', 'Broker Voss', 'I buy Wildlife too. Three sales a day, no more. I pay in Crests at once, and a sold Wildlife is gone forever. No buyback, no reclaim.', { beat: 1 }),
      line('player', 'You', 'Gone forever? Even the rare ones?', { beat: 1 }),
      line('brokerVoss', 'Broker Voss', 'Even the rare ones. Starters and story Wildlife are never for sale, and I do not buy Common Wildlife at all. A Wildlife on your deploy team must come off the team before I can buy it.', { beat: 1 }),
      line('brokerVoss', 'Broker Voss', 'Every sale needs two confirms, and the price is set by rarity, Stage, level, variant, and fusion. The wallet holds 1,000,000 Cr at most, so spend first if your purse is full.', { beat: 1 }),
      line('player', 'You', 'And the team? How many can I carry?', { beat: 2 }),
      line('brokerVoss', 'Broker Voss', 'Six on your team, trainer. The rest wait here, safe and warm. Now go on. The harbor is waiting, and so is your future.', { beat: 2 }),
      narrate('The Monster Bank is explained. Your Wildlife has a home on the road now, in every town you reach.', { beat: 2 })
    ],
    /* V114: Broker Voss staged in his own branch, existing art only:
     * his overworld sheet on the wide beats, his portrait on the
     * close up. This is story-scene staging, not the bank interior
     * rebuild. */
    staging: {
      sceneId: 'monster_bank_stop',
      beats: [
        {
          id: 'the_counter',
          title: 'The Monster Bank',
          background: asset('bg_hall.png'),
          sprites: [
            { img: asset('ow_townsfolk_a.png'), x: 28, y: 110, w: 40, h: 40, label: 'Trainer' },
            { img: asset('ow_voss.png'), x: 104, y: 60, w: 48, h: 48, label: 'Broker Voss' },
            { img: asset('ow_townsfolk_b.png'), x: 188, y: 110, w: 40, h: 40, label: 'Trainer' }
          ],
          fx: [],
          note: 'Broker Voss waves you into the Monster Bank branch.'
        },
        {
          id: 'broker_voss',
          title: 'Broker Voss',
          background: asset('bg_hall.png'),
          shot: 'close',
          sprites: [
            { img: asset('p_voss.png'), x: 88, y: 44, w: 80, h: 80, label: 'Broker Voss' }
          ],
          fx: [],
          note: 'Broker Voss explains the bank, the roster, and the sales.'
        },
        {
          id: 'the_pens',
          title: 'Safe and Warm',
          background: asset('bg_hall.png'),
          motion: { pan: 'in', mood: 'water' },
          sprites: [
            { img: asset('ow_voss.png'), x: 36, y: 72, w: 64, h: 64, label: 'Broker Voss', bob: 2 },
            { sprite: 'hatchedWildlife', x: 156, y: 80, w: 56, h: 56, label: 'Your Wildlife', bob: 2 }
          ],
          fx: ['sparkle'],
          fxAt: { x: 128, y: 100 },
          note: 'Six on the team, the rest wait in the pens, safe and warm.'
        }
      ]
    },
    onEnter: 'unlockMonsterBank',
    next: 'saltquay_arc_meeting'
  });

  /* ------------------------- */
  /* (8) Saltquay arc opening. */
  /* One scene per bloodline,   */
  /* built from BLOODLINES.    */
  /* ------------------------- */

  function arcBondkinSpeakerKey(bloodlineId) {
    return 'bondkin';
  }

  /* Article from first sound: an before a vowel sound, a otherwise.
   * Elf and Elderkin take an; Puffkin, Harefolk and Drakescale take a. */
  function articleFor(word) {
    if (!word) {
      return 'a';
    }
    var first = word.charAt(0).toLowerCase();
    return 'aeiou'.indexOf(first) !== -1 ? 'an' : 'a';
  }

  /* V39 FIX BATCH (M2): one staged meeting per bloodline. Each arc
   * meeting gets its own harbor picture (bg_arc_<id>.png) and three
   * beats: the Bondkin waiting at the harbor wall, the close up, and
   * the two partners together. V114: the Elf meeting gets the same
   * three-beat treatment. It has no bg_arc_elf.png, so its beats use
   * the shared harbor picture, and its two clips ride on the beats
   * the way Harefolk's road clips do, so the gate and market-square
   * clips still play. */
  function buildArcMeetingStaging(bloodline) {
    var name = NAMES_DRAFT.arcBondkin[bloodline.id];
    var bg = (bloodline.id === 'elf') ? asset('bg_harbor.png') : asset('bg_arc_' + bloodline.id + '.png');
    var staging = {
      sceneId: 'saltquay_arc_meeting_' + bloodline.id,
      beats: [
        {
          id: 'harbor_waiting',
          title: 'The Harbor Wall',
          background: bg,
          motion: { pan: 'left', mood: 'water' },
          sprites: [
            { img: asset('g_' + bloodline.id + '.png'), x: 88, y: 56, w: 80, h: 80, label: name, bob: 2 }
          ],
          fx: [],
          note: 'A Bondkin waiting by the harbor wall, patient as the tide.'
        },
        {
          id: 'bondkin_close',
          title: name + ' of the ' + bloodline.name,
          background: bg,
          shot: 'close',
          sprites: [
            { img: asset('b_bondkin_' + bloodline.id + '_front.png'), x: 88, y: 44, w: 80, h: 80, label: name }
          ],
          fx: [],
          note: 'The arc Bondkin of the starter bloodline picked at creation.'
        },
        {
          id: 'two_partners',
          title: 'Walk With Me',
          background: bg,
          motion: { pan: 'in', mood: 'water' },
          sprites: [
            { img: asset('g_' + bloodline.id + '.png'), x: 36, y: 72, w: 64, h: 64, label: name, bob: 2 },
            { sprite: 'hatchedWildlife', x: 156, y: 80, w: 56, h: 56, label: 'Your Wildlife', bob: 2 }
          ],
          fx: ['sparkle'],
          fxAt: { x: 128, y: 100 },
          note: 'Your Wildlife is brave, but it is young. Walk with me.'
        }
      ]
    };
    /* V81 E-20: Harefolk Palebranch Runner road beats, from the
     * finished watch catalog only. First beat is the canal road at
     * dawn (world-042), second beat is the towpath itself
     * (world-044), arrival beat is Reedbridge town at the road end
     * (world-050). Other bloodlines keep their plain beats. */
    if (bloodline.id === 'harefolk') {
      staging.beats[0].video = asset('video/cs-harefolk-canal-road.mp4');
      staging.beats[1].video = asset('video/cs-reedbridge-towpath.mp4');
      staging.beats[2].video = asset('video/cs-reedbridge-town.mp4');
    }
    /* V114: the Elf clips ride on the beats, same pattern as
     * Harefolk. Beat 0 keeps the market-square clip (the old line-0
     * video), beat 1 keeps the gate clip (the old scene video), beat
     * 2 has no video and falls back to the harbor picture pan. */
    if (bloodline.id === 'elf') {
      staging.beats[0].video = asset('video/cs-saltquay-market-square.mp4');
      staging.beats[1].video = asset('video/cs-elf-gate.mp4');
    }
    return staging;
  }

  function buildArcMeetingScene(bloodline) {
    var name = NAMES_DRAFT.arcBondkin[bloodline.id];
    var portraitKey = 'bondkin' + bloodline.name;
    var scene = {
      id: 'saltquay_arc_meeting_' + bloodline.id,
      chapter: 8,
      title: 'Saltquay Arc Opening: ' + name + ' of the ' + bloodline.name,
      location: 'Saltquay, the harbor',
      background: asset('bg_harbor.png'),
      bloodline: bloodline.id,
      lines: [
        narrate('Saltquay. The harbor gate at dawn. Gulls, salt air, and a Bondkin waiting by the harbor wall like it has been waiting for you.', { beat: 0 }),
        line('bondkin', name + ' of the ' + bloodline.name, bloodline.greeting, { beat: 0 }),
        line('player', 'You', 'You are ' + articleFor(bloodline.name) + ' ' + bloodline.name + ' Bondkin. My starter bloodline. I picked it at creation, before I even knew your name.', { beat: 1 }),
        line('bondkin', name + ' of the ' + bloodline.name, 'And I have been waiting for the trainer who picked us. The ' + bloodline.name + ' arc starts here, with you. I am ' + name + '.', { beat: 1 }),
        narrate('In Saltquay you meet the arc Bondkin, the Bondkin of the starter bloodline picked at creation. The arc opening plays in Saltquay, and the arc Bondkin joins as the arc partner.', { beat: 2 }),
        line('bondkin', name + ' of the ' + bloodline.name, 'Your Wildlife is brave, but it is young, and the road ahead is not. Walk with me. Fight beside me. Let me lend a hand.', { beat: 2 }) /* V211 F-114-02 shared beats park */,
        line('player', 'You', 'Then walk with me, ' + name + '. The harbor, the road, all of it. Together.', { beat: 2 })
      ],
      portraitOverride: { bondkin: PORTRAITS[portraitKey] || bloodline.portrait },
      next: 'saltquay_first_grid_' + bloodline.id
    };
    /* V34: the Elf meeting gets a scene video. The gate stands
     * behind them per the prompt, and cs-elf-gate.mp4 is that
     * gate. V39 (M2): the meetings get their own harbor picture
     * and staging instead of the shared inset. V81 E-20: the
     * Harefolk meeting carries its road clips on its staging
     * beats (see buildArcMeetingStaging). V114: the Elf meeting
     * gets staging too, with its clips riding on the beats. The
     * scene video and line-0 video stay set as the fallback: the
     * staged branch ignores them while every line carries a beat,
     * and a line without a beat would fall back to the gate clip. */
    if (bloodline.id === 'elf') {
      scene.video = asset('video/cs-elf-gate.mp4');
      /* V81 E-20: world-003, the market-square half of the Elf
       * Wanderer's Choice, as a line video on the first line only.
       * A line video beats the scene video for that line only, so
       * cs-elf-gate still plays on the other lines. */
      scene.lines[0].video = asset('video/cs-saltquay-market-square.mp4');
    }
    else {
      scene.background = asset('bg_arc_' + bloodline.id + '.png');
    }
    scene.staging = buildArcMeetingStaging(bloodline);
    return scene;
  }

  function buildFirstGridScene(bloodline) {
    var name = NAMES_DRAFT.arcBondkin[bloodline.id];
    var portraitKey = 'bondkin' + bloodline.name;
    return {
      id: 'saltquay_first_grid_' + bloodline.id,
      chapter: 8,
      title: 'First Grid Battle: The Arc Bondkin Lends a Hand',
      location: 'Saltquay, the harbor yard',
      background: asset('bg_harbor.png'),
      bloodline: bloodline.id,
      lines: [
        narrate('The first group battle comes, and the arc Bondkin lends a hand, fighting beside your Wildlife. That group battle is your first grid battle.'),
        line('bondkin', name + ' of the ' + bloodline.name, 'Beside me, little one. I will hold the line. You strike when I say.'),
        line('player', 'You', 'Grid battle. First one. ' + name + ', left flank. Little one, right. On my mark.'),
        narrate('You fight the group battle on the grid, your hatched Wildlife and the arc Bondkin side by side. This is the trainer\'s first grid battle.'),
        line('bondkin', name + ' of the ' + bloodline.name, 'We did it. Together. You fight well, trainer. Your Wildlife fights well too.'),
        narrate('The battle is won. The arc Bondkin looks at you, and you can see the question coming before it is asked.')
      ],
      battle: {
        id: 'saltquay_first_grid',
        kind: 'grid',
        note: 'First grid battle. The arc Bondkin lends a hand beside the hatched Wildlife.',
        deploy: ['starterWildlife', 'arcBondkin']
      },
      portraitOverride: { bondkin: PORTRAITS[portraitKey] || bloodline.portrait },
      next: 'saltquay_asking_' + bloodline.id
    };
  }

  function buildAskingScene(bloodline) {
    var name = NAMES_DRAFT.arcBondkin[bloodline.id];
    var portraitKey = 'bondkin' + bloodline.name;
    return {
      id: 'saltquay_asking_' + bloodline.id,
      chapter: 8,
      title: 'The Asking: ' + name + ' Asks to Join',
      location: 'Saltquay, the harbor yard',
      background: asset('bg_harbor.png'),
      bloodline: bloodline.id,
      lines: [
        line('bondkin', name + ' of the ' + bloodline.name, 'Trainer. I have fought beside you now. I know how you fight, and I know how you treat your Wildlife.'),
        line('bondkin', name + ' of the ' + bloodline.name, 'So I am asking, the way Bondkin ask. Will you let me join your party?'),
        narrate('After the battle the arc Bondkin asks to join the trainer\'s party, by the asking rule: Bondkin ask to join, the trainer never hunts them.'),
        line('player', 'You', 'Yes. Yes, ' + name + '. Join us. One Wildlife and one Bondkin. That is our party now.'),
        line('bondkin', name + ' of the ' + bloodline.name, 'Then it is settled. I travel with you from here. The ' + bloodline.name + ' arc is ours now.'),
        narrate('Early in the game the trainer has one Wildlife and one Bondkin, and the two travel together from here.')
      ],
      portraitOverride: { bondkin: PORTRAITS[portraitKey] || bloodline.portrait },
      onEnter: 'addArcBondkinToParty',
      next: 'party_screen'
    };
  }

  /* V58 S1: the join moment after a declined ask. When the player
   * answered "Not yet" at the asking menu and then won Trial Battle 1
   * alone, the arc Bondkin joins here, right after the trial win.
   * She saw the trainer win alone and joins now, so every later
   * line about two partners is true again. One scene per bloodline,
   * like the asking scene. The Yes path never plays this scene. */
  function buildTrialJoinScene(bloodline) {
    var name = NAMES_DRAFT.arcBondkin[bloodline.id];
    var portraitKey = 'bondkin' + bloodline.name;
    return {
      id: 'saltquay_trial_join_' + bloodline.id,
      chapter: 9,
      title: 'The Joining: ' + name + ' Joins After the Trial',
      location: 'Saltquay, the harbor hall',
      background: asset('bg_maren_trial.png'),
      bloodline: bloodline.id,
      lines: [
        narrate('Trial Battle 1 is won. You faced Maren with only your Wildlife beside you, and Maren Saltwright is beaten.'),
        line('bondkin', name + ' of the ' + bloodline.name, 'I watched from the harbor wall. You won with only your Wildlife beside you. That is the trainer I waited for.'),
        line('player', 'You', 'Then stop waiting, ' + name + '. Join us. One Wildlife and one Bondkin. That is our party now.'),
        line('bondkin', name + ' of the ' + bloodline.name, 'Then it is settled. I travel with you from here. The ' + bloodline.name + ' arc is ours now.'),
        narrate('The arc Bondkin joins the party now, after the trial. One Wildlife and one Bondkin travel together from here.')
      ],
      portraitOverride: { bondkin: PORTRAITS[portraitKey] || bloodline.portrait },
      onEnter: 'joinArcBondkinAfterTrial',
      next: null
    };
  }

  BLOODLINES.forEach(function (bloodline) {
    defineScene(buildArcMeetingScene(bloodline));
    defineScene(buildFirstGridScene(bloodline));
    defineScene(buildAskingScene(bloodline));
    defineScene(buildTrialJoinScene(bloodline));
  });

  /* Saltquay arc opening, router scene. The engine jumps from here to
   * the meeting scene for the starter bloodline picked at creation. */
  defineScene({
    id: 'saltquay_arc_meeting',
    chapter: 8,
    title: 'Saltquay Arc Opening',
    location: 'Saltquay, the harbor gate at dawn',
    background: asset('bg_harbor.png'),
    router: true,
    routeTo: function (state) {
      return 'saltquay_arc_meeting_' + String(state.starterBloodline || 'elf').toLowerCase();
    },
    lines: [
      narrate('Saltquay, at the harbor gate at dawn. You are Mankind level 5 on arrival. Your arc Bondkin is waiting.', { beat: 0 })
    ],
    /* V114: the router beat stages the arc Bondkin waiting at the
     * gate, so the meeting opens on a sprite instead of an empty
     * dock. The runtime arcBondkin sprite resolves to the starter
     * bloodline's grid art (g_<bloodline>.png). */
    staging: {
      sceneId: 'saltquay_arc_meeting',
      beats: [
        {
          id: 'arc_bondkin_waits',
          title: 'The Harbor Gate',
          background: asset('bg_harbor.png'),
          motion: { pan: 'left', mood: 'water' },
          sprites: [
            { sprite: 'arcBondkin', x: 88, y: 56, w: 80, h: 80, label: 'Your Arc Bondkin', bob: 2 }
          ],
          fx: [],
          note: 'Your arc Bondkin is waiting at the harbor gate.'
        }
      ]
    },
    next: 'party_screen'
  });

  defineScene({
    id: 'party_screen',
    chapter: 8,
    title: 'Party Screen: One Wildlife and One Bondkin',
    location: 'Saltquay',
    background: asset('bg_harbor.png'),
    lines: [
      narrate('Party screen. One Wildlife and one Bondkin. The hatched egg Wildlife you raised from the mountain road, and the arc Bondkin who asked to join in Saltquay.'),
      line('player', 'You', 'Two partners. That is the whole party, and it is enough. For now.'),
      narrate('From here the hatched egg Wildlife and the arc Bondkin travel together. The road, the guild, and the job board are next.')
    ],
    partyScreen: true,
    next: 'job_board_mm1'
  });

  /* ------------------------- */
  /* (9) Main Mission 1.       */
  /* ------------------------- */

  var MAIN_MISSION_1 = {
    id: 'main_mission_1',
    title: 'Main Mission 1: Takedown of Maren Saltwright',
    board: 'Saltquay guild job board',
    target: 'Maren Saltwright',
    targetRole: 'Pisces of the 12 zodiacs, the Realm Map member',
    targetPortrait: asset('p_maren.png'),
    targetSprite: asset('b_maren_front.png'),
    rewardCr: MISSION_1_REWARD,
    walletCapCr: WALLET_CAP,
    rewardNote: 'The 1,000,000 Cr bounty fills the wallet to its 1,000,000 Cr cap. After it lands, the wallet holds 1,000,000 Cr until the player spends, and no further Cr gain lands until the wallet is below 1,000,000 Cr.',
    trialBattle: 1,
    location: 'Saltquay harbor hall',
    card: {
      rank: 'Main Mission 1',
      heading: 'TAKEDOWN: MAREN SALTWRIGHT',
      body: 'One of the 13. Pisces. The Realm Map member. He defeated our defense a year ago and promised to return. He is here. Beat him.',
      reward: '1,000,000 Cr',
      postedBy: 'Saltquay Guild',
      /* DS card presentation. The engine draws this card on the guild
       * board: portrait top left, bounty in large gold type, mission
       * text below, fine print on the bottom screen. */
      seal: 'ONE OF THE 13',
      zodiac: 'Pisces',
      targetRoleShort: 'Pisces of the 12 zodiacs',
      placeShort: 'Realm Map member',
      danger: 'He beat the whole defense a year ago and promised to return.',
      lines: [
        'One of the 13. Pisces. The Realm Map member.',
        'He defeated our defense a year ago and promised to return. He is here.',
        'Beat him. Take back the harbor.'
      ],
      stakes: 'Beat Maren to break the harbor Hollow pen under Saltquay, free its forced Hollow Wildlife from collar control, and open the first sky lane.',
      location: 'Saltquay harbor hall',
      trial: 'Trial Battle 1',
      finePrint: 'The 1,000,000 Cr bounty fills the wallet to its 1,000,000 Cr cap. No Cr is lost. After it lands, no further Cr gain lands until the wallet is below 1,000,000 Cr.',
      acceptLabel: 'Accept the mission',
      finePrintLabel: 'Read the fine print',
      declineLabel: 'Walk away for now'
    }
  };

  defineScene({
    id: 'job_board_mm1',
    chapter: 9,
    title: 'Main Mission 1: The Guild Job Board',
    location: 'Saltquay guild job board',
    background: asset('bg_hall.png'),
    lines: [
      narrate('You set off from the 14th world to train and work at taking the 1 million quest, and the training and work on the road down is what prepares you to take it here. This is when you train and do missions and travel.', { beat: 0 }),
      narrate('Then you hear it. People are going on a mission to take down a 13 member. And it is the same man that defeated you.', { beat: 0 }),
      line('player', 'You', 'The job board. First card. Let me see it.', { beat: 0 }),
      narrate('The game starts out insane because the first mission quest on the guild job board is to take down a 13 member, and the gold is 1,000,000 Cr.', { beat: 1 }),
      line('guildClerk', 'Guild Clerk Petra', 'Read it out loud, trainer. So the whole hall hears it.', { beat: 1 }),
      line('player', 'You', 'Main Mission 1. Takedown of Maren Saltwright. Reward: 1,000,000 Cr.', { beat: 1 }),
      narrate('Silence in the hall. Then every head turns toward you. They all remember the defense line. They all remember the year of waiting.', { beat: 2 }),
      line('player', 'You', 'It is him. The same man that defeated me in the cold open. I am taking this mission.', { beat: 2 })
    ],
    /* V114: the board, the card, and Petra staged with existing art
     * only. Beat 0 is the hall and Petra at the board, beat 1 is the
     * card itself, Maren in close up, beat 2 is Petra reading the
     * hall. The DS mission card still opens through showDialogue
     * wherever that path runs; this staging covers the story lines
     * themselves, which play as text over the hall. */
    staging: {
      sceneId: 'job_board_mm1',
      beats: [
        {
          id: 'the_board',
          title: 'The Guild Job Board',
          background: asset('bg_hall.png'),
          sprites: [
            { img: asset('ow_townsfolk_a.png'), x: 28, y: 110, w: 40, h: 40, label: 'Trainer' },
            { img: asset('p_guild_clerk.png'), x: 104, y: 60, w: 48, h: 48, label: 'Guild Clerk Petra' },
            { img: asset('ow_townsfolk_b.png'), x: 188, y: 110, w: 40, h: 40, label: 'Trainer' }
          ],
          fx: [],
          note: 'Petra at the guild job board, the first card waiting.'
        },
        {
          id: 'the_card',
          title: 'Main Mission 1',
          background: asset('bg_hall.png'),
          shot: 'close',
          sprites: [
            { img: asset('b_maren_front.png'), x: 88, y: 44, w: 80, h: 80, label: 'Maren Saltwright' }
          ],
          fx: [],
          note: 'The gold-ink card: Takedown of Maren Saltwright, 1,000,000 Cr.'
        },
        {
          id: 'petra_reads',
          title: 'Read It Out Loud',
          background: asset('bg_hall.png'),
          shot: 'close',
          sprites: [
            { img: asset('p_guild_clerk.png'), x: 88, y: 44, w: 80, h: 80, label: 'Guild Clerk Petra' }
          ],
          fx: [],
          note: 'Petra has the whole hall hear it. Silence, then every head turns.'
        }
      ]
    },
    jobBoardCard: MAIN_MISSION_1,
    onEnter: 'viewMainMission1Card',
    choice: choice('Take Main Mission 1?', [
      { id: 'accept', label: 'Accept the mission' },
      { id: 'decline', label: 'Walk away for now' }
    ]),
    onChoose: 'chooseMainMission1',
    next: 'mm1_accept'
  });

  /* V65 H2: the decline path. Walking away from Main Mission 1 used
   * to end in silence: the card closed, the chain stopped, and no
   * line ever said the mission stays posted. Petra answers here, the
   * mission stays on the board, and the scene ends with next null so
   * the story runner returns to the Saltquay overworld field. The
   * guild door re-fires job_board_mm1 while the mission is unaccepted,
   * so the player can come back and take it. */
  defineScene({
    id: 'job_board_mm1_decline',
    chapter: 9,
    title: 'Main Mission 1: Not Yet',
    location: 'Saltquay guild hall',
    background: asset('bg_hall.png'),
    lines: [
      line('guildClerk', 'Guild Clerk Petra', 'Then it stays on the board, trainer. The card is not going anywhere.', { beat: 0 }),
      line('player', 'You', 'I need more time. He beat me once, and I will not walk into that hall unready.', { beat: 1 }),
      line('guildClerk', 'Guild Clerk Petra', 'Good. Main Mission 1 is yours whenever you are ready. Take your time. Train first, sharpen your team, and come back when the hall feels smaller.', { beat: 0 }),
      line('player', 'You', 'I will be back for it. I promise you that.', { beat: 1 }),
      line('guildClerk', 'Guild Clerk Petra', 'A hunter who knows when to wait is a hunter who comes home. The board will be here.', { beat: 0 }),
      narrate('Main Mission 1 stays posted on the board. You step back out into Saltquay.', { beat: 2 })
    ],
    next: null
  });

  /* V112 RIDING: First Ride. The Guildmaster offers the riding
   * lesson at the guild hall door after Trial Battle 1 is won.
   * Accept sets firstRideAccepted; the X menu Ride entry then
   * mounts the lead monster, and 10 ridden tiles complete the
   * mission from the overworld counter. Decline ends the scene
   * with nothing set, so the offer repeats on the next facing.
   * Next is null, so the runner returns to the Saltquay field. */
  defineScene({
    id: 'first_ride_offer',
    chapter: 9,
    title: 'First Ride: The Guildmaster Offers a Lesson',
    location: 'Saltquay guild hall',
    background: asset('bg_hall.png'),
    lines: [
      line('guildmaster', 'Guildmaster Bram Hollis', 'Trial winner. You walk everywhere on your own two feet, and your partner walks behind you. There is a better way to travel.'),
      line('guildmaster', 'Guildmaster Bram Hollis', 'Let me teach you to ride. Your lead monster will carry you, and you will cross the roads at a run. One lesson, then the road is yours.'),
      line('player', 'You', 'Ride my partner? Show me how it is done.')
    ],
    choice: choice('Take the riding lesson?', [
      { id: 'accept', label: 'Accept the lesson' },
      { id: 'decline', label: 'Not yet' }
    ]),
    onChoose: 'chooseFirstRide',
    next: null
  });

  /* V83 SKY GALLEON, FIRST DEPARTURE. Player-triggered from the
   * Saltquay sky dock (harbor front row 12) after Trial Battle 1
   * is won, once, via the skyGalleonDeparture trigger. The clip
   * cs-sky-galleon-departure.mp4 is a DOCK ESTABLISHING SHOT only
   * (world-011, clear dawn: wooden dock, pulley rigs, lanterns,
   * crates, town and harbor below in mist). It shows no Galleon,
   * no white and gold sails, and no departure. So the clip plays
   * fullscreen on beat 0 under the two dock lines, which describe
   * only what the footage shows, and the DEPARTURE itself is
   * staged by the engine on beats 1 and 2: letterbox, slow pull
   * back, title card, and narration. No line ever says the video
   * shows the Galleon departing. Next is null, so the story runner
   * returns to the Saltquay overworld field, like the MM1 decline. */
  var SKY_GALLEON_DEPARTURE_STAGING = {
    sceneId: 'sky_galleon_departure',
    beats: [
      {
        id: 'sky_dock_dawn',
        title: 'The Sky Dock at Dawn',
        background: asset('bg_harbor.png'),
        video: asset('video/cs-sky-galleon-departure.mp4'),
        motion: { pan: 'right', mood: 'water' },
        sprites: [],
        fx: [],
        note: 'The sky dock at clear dawn. The clip is the dock itself, empty and waiting.'
      },
      {
        id: 'the_word_given',
        title: 'The Word Is Given',
        background: asset('bg_harbor.png'),
        motion: { pan: 'up', mood: 'water' },
        camera: { zoom: 1.12, zoomDur: 1200, letterbox: true },
        card: { title: 'THE SKY GALLEON', sub: 'First departure', holdMs: 1500 },
        sprites: [],
        fx: [],
        note: 'The horns sound from the guild hall. The departure is staged here, not in the clip.'
      },
      {
        id: 'into_the_sky',
        title: 'Into the Open Sky',
        background: asset('bg_harbor.png'),
        motion: { pan: 'up', mood: 'water' },
        camera: { zoom: 0.8, zoomDur: 2500, letterbox: true },
        sprites: [],
        fx: [],
        note: 'Slow pull back as the Galleon climbs past the lanterns into the open sky.'
      }
    ]
  };

  defineScene({
    id: 'sky_galleon_departure',
    chapter: 9,
    title: 'The Sky Galleon: First Departure',
    location: 'Saltquay, the sky dock at dawn',
    background: asset('bg_harbor.png'),
    video: asset('video/cs-sky-galleon-departure.mp4'),
    staging: SKY_GALLEON_DEPARTURE_STAGING,
    onEnter: 'markSkyGalleonDeparted',
    lines: [
      narrate('Dawn over Saltquay harbor. The sky dock stands ready at first light: pulley rigs, lanterns still lit, crates lashed down, and the town asleep below in the mist.', { beat: 0 }),
      narrate('This is the dock the Sky Galleon leaves from. It stands empty now, the rigs waiting, the lanterns burning low, the harbor holding its breath.', { beat: 0 }),
      narrate('Then the horns sound from the guild hall. King Malachar Duskspire has given the word, and the Sky Galleon rises from the dock.', { beat: 1 }),
      narrate('White and gold sails catch the dawn. The Galleon climbs past the lanterns, past the rooftops, into the open sky.', { beat: 2 }),
      line('player', 'You', 'There it goes. The first Galleon out of Saltquay in years, and I am standing here watching it leave.', { beat: 2 }),
      narrate('The dock stands empty again, and the sky feels bigger for it. Whatever waits past the harbor, the road to it starts here.', { beat: 2 })
    ],
    next: null
  });

  /* V39 FIX BATCH (L4): Trial Battle 1 gets a real intro staging.
   * Maren walks into the Saltquay harbor hall, then the close up on
   * the dais. The battle config trial_battle_1 stays inside mm1_accept;
   * it is not a scene id and nothing here makes it one. */
  var MM1_ACCEPT_STAGING = {
    sceneId: 'mm1_accept',
    beats: [
      {
        id: 'hall_wide',
        title: 'The Saltquay Harbor Hall',
        background: asset('bg_maren_trial.png'),
        motion: { pan: 'left', mood: 'hall' },
        sprites: [
          { img: asset('ow_maren.png'), x: 104, y: 88, w: 48, h: 48, label: 'Maren Saltwright', enter: { from: 'right', durMs: 600 } }
        ],
        fx: [],
        note: 'Main Mission 1 is yours. Maren walks into the harbor hall.'
      },
      {
        id: 'maren_close',
        title: 'Maren Saltwright',
        background: asset('bg_maren_trial.png'),
        shot: 'close',
        sprites: [
          { img: asset('b_maren_front.png'), x: 88, y: 44, w: 80, h: 80, label: 'Maren Saltwright' }
        ],
        fx: [],
        note: 'He beat you once. He said he would return in one year.'
      },
      {
        id: 'trial_stage',
        title: 'Trial Battle 1',
        background: asset('bg_maren_trial.png'),
        motion: { pan: 'in', mood: 'hall' },
        sprites: [
          { img: asset('b_maren_front.png'), x: 96, y: 56, w: 64, h: 64, label: 'Maren Saltwright' }
        ],
        fx: ['sparkle'],
        fxAt: { x: 128, y: 88 },
        note: 'Trial Battle 1. You fight Maren Saltwright in the Saltquay harbor hall.'
      },
      {
        id: 'second_chance',
        title: 'A Second Chance',
        background: asset('bg_maren_trial.png'),
        shot: 'close',
        camera: { zoom: 1.15 },
        sprites: [
          { img: asset('b_maren_front.png'), x: 88, y: 44, w: 80, h: 80, label: 'Maren Saltwright' }
        ],
        fx: [],
        note: 'Beating Maren breaks the harbor Hollow pen and opens the first sky lane.'
      }
    ]
  };

  defineScene({
    id: 'mm1_accept',
    chapter: 9,
    title: 'Main Mission 1: Accept the Mission',
    location: 'Saltquay guild hall',
    background: asset('bg_maren_trial.png'),
    staging: MM1_ACCEPT_STAGING,
    lines: [
      line('guildClerk', 'Guild Clerk Petra', 'Done. Your name is on the card now. Main Mission 1 is yours.', { beat: 0 }),
      line('player', 'You', 'I am sure. He beat me once. He said he would return in one year and give us no second chance. This is my second chance anyway.', { beat: 1 }),
      line('guildClerk', 'Guild Clerk Petra', 'Then take it. Main Mission 1. The Saltquay harbor hall. Take your Wildlife and your Bondkin, and finish it.', { beat: 0 }),
      narrate('Main Mission 1 is Trial Battle 1. You fight Maren Saltwright in the Saltquay harbor hall, with the hatched Wildlife and the arc Bondkin beside you.', { beat: 2 }),
      line('player', 'You', 'Maren Saltwright. One year later. This time I am not the last one standing alone.', { beat: 1 }),
      narrate('Beating Maren breaks the harbor Hollow pen under Saltquay, frees its forced Hollow Wildlife from collar control, and opens the first sky lane. The story continues from Trial Battle 1.', { beat: 3 })
    ],
    battle: {
      id: 'trial_battle_1',
      kind: 'trial',
      trialNumber: 1,
      opponent: 'Maren Saltwright',
      opponentSprite: asset('b_maren_front.png'),
      opponentPortrait: asset('p_maren.png'),
      location: 'Saltquay harbor hall',
      rewardCr: MISSION_1_REWARD
    },
    next: null
  });

  /* V84 E-31 CUTSCENE REPLAYS. One scene per wired clip, built
   * from the CUTSCENE_LOG catalog above: the clip plays fullscreen
   * under one factual caption line, then next null returns to the
   * overworld field, like the MM1 decline scene. No staging, so
   * the engine draws the scene video fullscreen (story screen
   * branch for a scene with a video and no staging). No new
   * cutscene is added anywhere: these replay clips the player
   * already saw. The Grimoire opens them through the engine story
   * screen, and playScene records the clip as seen again, which
   * is idempotent. None of these scenes are in STORY_ORDER: they
   * are never part of the story chain, only the logbook. */
  function defineCutsceneReplay(clip, chapter, title, location, background, caption) {
    return defineScene({
      id: 'cutscene_replay_' + clip.replace(/\.mp4$/, ''),
      chapter: chapter,
      title: 'Cutscene Replay: ' + title,
      location: location,
      background: asset(background),
      video: asset('video/' + clip),
      lines: [narrate(caption)],
      next: null
    });
  }
  defineCutsceneReplay('cs-cold-open-defense.mp4', 1, 'The Defense Line Falls', 'The Realm Map, the defense line', 'bg_hall.png', 'Maren Saltwright stands alone against the whole defense line. You fight anyway.');
  defineCutsceneReplay('cs-cold-open-farewell.mp4', 1, 'I Will Return in One Year', 'The Realm Map, the defense line', 'bg_hall.png', 'Maren Saltwright is gone. The sky closes behind him like a door. One year later.');
  defineCutsceneReplay('cs-creation.mp4', 2, 'One Year Later: Creation', 'The 14th world', 'bg_mountain.png', 'A year has passed since the cold open. Now you choose who you are.');
  defineCutsceneReplay('cs-mountain-road-ghoul.mp4', 2, 'The Ghoul and the Kind Wisp', 'The mountain road, the 14th world', 'bg_mountain.png', 'A Ghoul steps onto the road. A kind Wisp drives it off and drops a bag with 3 eggs.');
  defineCutsceneReplay('cs-gate-seal.mp4', 4, 'The Gatehollow Gate Seals', 'The Gatehollow Gate, the 14th world', 'map_gatehollow.png', 'You step through the Gatehollow Gate. Behind you, stone grinds on stone, and the gate seals.');
  defineCutsceneReplay('cs-gate-seal-dreamrest.mp4', 4, 'The Dreamrest Gate Seals', 'The Dreamrest Gate, the 14th world', 'map_dreamrest.png', 'You step through the Dreamrest Gate. Behind you, stone grinds on stone, and the gate seals.');
  defineCutsceneReplay('cs-pilgrim-road-walk.mp4', 4, 'The Pilgrim Road Walk', 'The pilgrim road, Gatehollow Gate to Cragfall', 'map_road.png', 'The pilgrim road runs straight and steep, south toward Cragfall. One road, one direction, no way back.');
  defineCutsceneReplay('cs-cragfall-ahead.mp4', 4, 'Cragfall Lies Ahead', 'The pilgrim road, Gatehollow Gate to Cragfall', 'map_road.png', 'Cragfall lies ahead, then Saltquay harbor. The training on this road prepares you for Main Mission 1.');
  defineCutsceneReplay('cs-cragfall-above-emberdeep.mp4', 5, 'Emberdeep Above', 'Emberdeep, the Realm Map', 'bg_emberdeep.png', 'Emberdeep, a dark underground hideout. Hood up, head down. The polar faction hunts Solar down here.');
  defineCutsceneReplay('cs-solar-opening-well-mouth.mp4', 5, 'The Well Mouth', 'Emberdeep, the Realm Map', 'bg_emberdeep.png', 'The Well Mouth, the dry stone well behind the fallen shrine.');
  defineCutsceneReplay('cs-saltquay-arrival.mp4', 6, 'Saltquay at Dawn', 'Saltquay, the harbor gate at dawn', 'bg_harbor.png', 'Saltquay harbor gate, at dawn. Mankind level 5. Gulls, salt air, and the harbor spread out below the gate.');
  defineCutsceneReplay('cs-guild-hall.mp4', 6, 'The Guild Hall', 'Saltquay guild hall steps', 'bg_harbor.png', 'The guild hall steps. A posted copy of the job board hangs by the door. Main Mission 1 sits there in gold ink.');
  defineCutsceneReplay('cs-harefolk-canal-road.mp4', 8, 'The Canal Road at Dawn', 'Saltquay, the harbor', 'bg_arc_harefolk.png', 'The canal road at dawn, on the way to the Harefolk arc meeting in Saltquay.');
  defineCutsceneReplay('cs-reedbridge-towpath.mp4', 8, 'The Reedbridge Towpath', 'Saltquay, the harbor', 'bg_arc_harefolk.png', 'The towpath itself, on the way to the Harefolk arc meeting in Saltquay.');
  defineCutsceneReplay('cs-reedbridge-town.mp4', 8, 'Reedbridge Town', 'Saltquay, the harbor', 'bg_arc_harefolk.png', 'Reedbridge town at the road end, where the Harefolk arc meeting arrives.');
  defineCutsceneReplay('cs-elf-gate.mp4', 8, 'The Elf Gate', 'Saltquay, the harbor', 'bg_harbor.png', 'The Elf arc meeting in Saltquay. The gate stands behind them.');
  defineCutsceneReplay('cs-saltquay-market-square.mp4', 8, 'The Market Square', 'Saltquay, the harbor', 'bg_harbor.png', 'Saltquay. The harbor gate at dawn. Gulls, salt air, and a Bondkin waiting by the harbor wall.');
  defineCutsceneReplay('cs-sky-galleon-departure.mp4', 9, 'The Sky Galleon Departs', 'Saltquay, the sky dock at dawn', 'bg_harbor.png', 'Dawn over Saltquay harbor. The sky dock stands ready at first light, and the Sky Galleon rises from it.');

  /* V84 E-31 PROGRESSION: the morning after Trial Battle 1. The
   * designed rescue of the Realm Map (new-game.md: beating Maren
   * opens the sky lane and ends the harbor tax, the harbor opens,
   * the tax collectors leave the quay gates, and the market prices
   * fall the next morning), carried in dialogue at the guild door.
   * The price fall is real: the Saltquay Market sells at the
   * tax-lift prices once mainMission1Complete is set. The pen
   * break is the trial stakes from mm1_accept: the harbor Hollow
   * pen breaks and the forced Hollow Wildlife are free of collar
   * control. The sky lane to Vexhall is open and charted; the
   * crossing itself needs a World 2 map, which is a bigger build
   * and is flagged, not built here. Plays once, from the guild
   * door after the trial win; after that the guildDone dialogue
   * answers, as before. Next is null, so the runner returns to
   * the Saltquay field. */
  defineScene({
    id: 'guild_tax_lift',
    chapter: 9,
    title: 'The Morning After: The Harbor Tax Is Gone',
    location: 'Saltquay guild hall',
    background: asset('bg_hall.png'),
    onEnter: 'markTaxLiftSeen',
    lines: [
      line('guildClerk', 'Guild Clerk Petra', 'Morning, trial winner. The harbor woke up different today. Come and hear it.'),
      line('guildmaster', 'Guildmaster Bram Hollis', 'Maren taxed every crate that crossed this quay, and his collectors stood at the gates. They are gone. The gates stand open.'),
      line('guildmaster', 'Guildmaster Bram Hollis', 'The harbor is open, and the market prices fell this morning. The Saltquay Market sells cheaper now, because the tax is gone.'),
      line('guildClerk', 'Guild Clerk Petra', 'The pen under the harbor is broken too. The forced Hollow Wildlife are free of the collars now.'),
      line('guildmaster', 'Guildmaster Bram Hollis', 'And the first sky lane is open. The road to Vexhall is charted, and the Galleon road runs from the sky dock. Saltquay is your home base now, and the far worlds are next.'),
      line('player', 'You', 'Then the work starts here. Cheaper goods, an open harbor, and a sky lane. I will take the road when it is time.')
    ],
    next: null
  });


  /* V212 TRIAL 2 DRAFT FOR GIT-FED REVISION: Aldous Vex chain. */
  defineScene({id:'vexhall_ledger',chapter:10,title:'The Ledger Names Aldous',location:'Saltquay guild hall',background:asset('bg_hall.png'),onEnter:'markMarenLedgerSeen',lines:[
    line('guildClerk','Guild Clerk Petra','Maren kept a ledger under the harbor tax books. Every sealed order that paid the pen is copied here.'),
    narrate('Page after page of charters, calendars and sealed orders. One name signs the schedule behind them all.'),
    line('guildmaster','Guildmaster Bram Hollis','Aldous Vex. Capricorn of the Thirteen. High steward of Vexhall, keeper of their headquarters charter.'),
    line('player','You','Maren held the harbor. Aldous holds the calendar that told Maren when to squeeze it.'),
    line('guildClerk','Guild Clerk Petra','The sky lane is charted to Drakescale. The Galleon road runs from the sky dock when you are ready.')
  ],next:'vexhall_arrival'});
  defineScene({id:'vexhall_arrival',chapter:10,title:'Arrival at Vexhall',location:'Vexhall, Drakescale',background:asset('bg_hall.png'),lines:[
    narrate('The Galleon crosses the first sky lane. Below, Drakescale roads are checked at Umbragate, every cart stamped, every name written down.'),
    narrate('Vexhall rises ahead: a sealed black stone citadel, no banners, no festival, only bells that ring on schedule.'),
    line('player','You','No guild hall here. Missions come from Saltquay. This place runs on orders, and Aldous writes the order of the day.'),
    narrate('Inside the steward hall, Bronzeguard drill in perfect formation. Aldous Vex waits on the Charter Dais, charter in hand.')
  ],next:'vexhall_trial'});
  defineScene({id:'vexhall_trial',chapter:10,title:'Trial Battle 2: Aldous Vex',location:'Vexhall Charter Dais',background:asset('bg_hall.png'),lines:[
    line('player','You','Aldous Vex. Your sealed orders paid for Maren pen. Break the schedule, and the orders stop.'),
    narrate('Aldous does not raise his voice. He raises the charter, and the Bronzeguard close formation around the dais.'),
    narrate('Trial Battle 2. Beat Aldous and his Bronzeguard, and the steward schedule breaks for a day.')
  ],battle:{id:'trial_battle_2',kind:'trial',trialNumber:2,opponent:'Aldous Vex',location:'Vexhall Charter Dais',mapId:'vexhall',rewardCr:0},next:'vexhall_aftermath'});
  defineScene({id:'vexhall_aftermath',chapter:10,title:'The Schedule Breaks',location:'Vexhall steward hall',background:asset('bg_hall.png'),onEnter:'markTrial2Aftermath',lines:[
    narrate('The charter falls. For one full day, no sealed order leaves Vexhall. Clerks stare at empty desks, then start talking.'),
    narrate('The meeting calendar of the Thirteen lies open. The local Hollow pen breaks, and its forced Hollow Wildlife go free.'),
    line('guildClerk','Guild Clerk Petra','You claimed the Vexbrand and the Blackstone Steward Robes from the dais stores. The outer wall patrol route is open, and with it the Dragon Knight gate.'),
    narrate('One page is different. Orders pass through white rooms. Couriers come back with their memories wiped. The signature reads: Selene Whitehollow.'),
    line('player','You','Dark corridors. Wyrmwing. Selene is next, and the next sky lane is open.')
  ],next:null});

  /* ------------------------------------------------------------------ */
  /* Story order. Cold open first, then creation, school, grad, road,   */
  /* prologue, Saltquay road, Monster Bank, Saltquay arc, Main Mission 1. */
  /* Prologue and arc scenes branch by race and bloodline; the order    */
  /* below lists the router scenes, and the runner follows the branch.  */
  /* ------------------------------------------------------------------ */

  var STORY_ORDER = [
    'cold_open_defense',
    'cold_open_farewell',
    'creation_intro',
    'family_rival',
    'school_road_ghoul',
    'egg_choice',
    'grad_hatch',
    'grad_hunter_fail',
    'hunter_exam',
    'hunter_exam_q1',
    'hunter_exam_q2',
    'hunter_exam_q3',
    'hunter_exam_verdict',
    'hunter_exam_retry',
    'hunter_permit',
    'hunter_permit_cheer',
    'guild_register',
    'guild_register_done',
    'guild_register_guild',
    'guild_register_bazaar',
    'road_down_gate',
    'road_down_walk',
    'prologue_solar',
    'prologue_polar',
    'prologue_proofs_solar',
    'prologue_proofs_polar',
    'road_to_saltquay',
    'road_to_saltquay_second',
    'road_to_saltquay_third',
    'saltquay_arrival',
    'saltquay_guild_board_sighting',
    'monster_bank_stop',
    'saltquay_arc_meeting',
    'party_screen',
    'job_board_mm1',
    'job_board_mm1_decline',
    'mm1_accept'
  ];

  /* ------------------------------------------------------------------ */
  /* State hooks. onEnter and onChoose names used by scenes above.      */
  /* ------------------------------------------------------------------ */

  var HOOKS = {
    markGhoulEncounter: function (state) {
      state.flags.ghoulEncounterSeen = true;
      state.flags.wispMet = true;
      return state;
    },
    setStarterWildlife: function (state, choiceId) {
      var egg = eggById(choiceId);
      state.starterWildlife = egg.id;
      state.starterWildlifeName = egg.name;
      state.flags.eggPicked = true;
      return state;
    },
    /* Permit only. The old build granted the trainer registration here
     * too, because the permit and the guild shared one scene. They are
     * split now: the permit grants the permit, and registerTrainer
     * grants the trainer registration at the guild or the bazaar. */
    grantHunterPermit: function (state) {
      state.hunterPermit = true;
      state.flags.hunterExamPassed = true;
      return state;
    },
    markEggHatched: function (state) {
      state.flags.eggHatched = true;
      state.flags.hatchedWildlife = state.starterWildlife || null;
      if (state.party) {
        for (var i = 0; i < state.party.length; i++) {
          if (state.party[i].egg) {
            state.party[i].egg = false;
            state.party[i].hatched = true;
          }
        }
      }
      return state;
    },
    answerExamQuestion: function (state, choiceId, scene) {
      state.flags = state.flags || {};
      state.flags.examAnswers = state.flags.examAnswers || {};
      var qid = (scene && scene.examQuestion) || null;
      if (qid) {
        state.flags.examAnswers[qid] = choiceId;
      }
      state.flags.examAnswered = true;
      return state;
    },
    registerTrainer: function (state, choiceId) {
      state.flags = state.flags || {};
      state.trainerRegistered = true;
      if (choiceId === 'bazaar') {
        state.flags.bazaarRegistered = true;
        state.flags.guildRegistered = false;
        state.flags.trainerRoad = 'bazaar';
      } else {
        state.flags.guildRegistered = true;
        state.flags.bazaarRegistered = false;
        state.flags.trainerRoad = 'guild';
      }
      return state;
    },
    setPrologueLevel5: function (state) {
      state.flags.prologueLevel = PROLOGUE_ARRIVAL_LEVEL;
      /* V80 E-13: the Saltquay Proof is granted here, in the prologue
       * proof scenes. The warden hands the sealed proof to the player
       * in the lines above, so the road Mirelle line telling the
       * player to keep it safe is true from here on. Both proof
       * scenes share this onEnter hook, so one assignment covers
       * Solar and Polar. */
      state.flags.saltquayProof = true;
      // V43 FIXES: the trainer card reads trainer.level, and nothing
      // ever set it, so the card said Lv 1 against the story level 5.
      if (state.trainer) state.trainer.level = PROLOGUE_ARRIVAL_LEVEL;
      return state;
    },
    unlockMonsterBank: function (state) {
      state.flags.monsterBankUnlocked = true;
      /* V56 I1 FIX: the chapter 7 story flow plays monster_bank_stop,
       * which IS the bank visit, so mark it visited here too. Before
       * this, only the door path itself ever set monsterBankVisited,
       * so the first door facing after the trial replayed the whole
       * bank stop + arc meeting + first grid. */
      state.flags.monsterBankVisited = true;
      return state;
    },
    addArcBondkinToParty: function (state) {
      /* FIX BATCH B5: idempotent and non destructive. The old hook
       * rebuilt state.party wholesale on every enter, so a second
       * play double added and wiped anything else in the party. It
       * now returns at once when a Bondkin is already in the party,
       * and when the grid asking scene already ran and the player
       * said Not yet, it respects that answer and adds nothing. The
       * asking scene then plays as dialogue only. When it does add,
       * it appends the Bondkin to the existing party and never
       * replaces the Wildlife entry. Note on timing: playScene runs
       * onEnter before the lines display, so the grid asked/joined
       * flags are the guard that stops an add before the player
       * answers; the grid battle sets them before this hook runs. */
      state.flags = state.flags || {};
      state.party = state.party || [];
      if (state.flags.arcBondkinAsked && !state.flags.arcBondkinJoined) {
        return state;
      }
      for (var i = 0; i < state.party.length; i++) {
        if (state.party[i] && String(state.party[i].kind || '').toLowerCase() === 'bondkin') {
          return state;
        }
      }
      var bloodId = String(state.starterBloodline || 'elf').toLowerCase();
      var egg = eggById(state.starterWildlife);
      var wildlife = state.starterWildlife
        ? { kind: 'wildlife', id: state.starterWildlife, name: egg ? egg.name : 'Wildlife' }
        : { kind: 'wildlife', id: null, name: 'Wildlife' };
      var bondkin = {
        kind: 'bondkin',
        id: bloodId,
        name: NAMES_DRAFT.arcBondkin[bloodId],
        bloodline: bloodlineById(bloodId).name,
        totem: bloodlineById(bloodId).totem
      };
      /* V77 STORAGE: five Bondkin at most in the party, ten partners
       * in all. The build holds one arc Bondkin, so this guard is
       * forward-looking only; when it trips, the ask stays open and
       * the trial re-recruit path can try again later. */
      var bondkinCount = 0;
      for (var bi = 0; bi < state.party.length; bi++) {
        if (state.party[bi] && String(state.party[bi].kind || '').toLowerCase() === 'bondkin') { bondkinCount++; }
      }
      if (bondkinCount >= 5 || state.party.length >= 10) {
        state.flags.arcBondkinAsked = true;
        return state;
      }
      if (state.party.length === 0) {
        state.party = [wildlife, bondkin];
      } else {
        state.party.push(bondkin);
      }
      state.flags.arcBondkinAsked = true;
      state.flags.arcBondkinJoined = true;
      state.flags.partyFormed = true;
      return state;
    },
    joinArcBondkinAfterTrial: function (state) {
      /* V58 S1: the re-recruit path. Runs onEnter of the trial join
       * scene, after a declined ask and a solo trial win. Unlike
       * addArcBondkinToParty, it does NOT respect the asked and not
       * joined guard: the guard is what kept the decline in force,
       * and the trial win is the moment the decline ends. Idempotent:
       * a Bondkin already in the party adds nothing. The party entry
       * is the engine rich entry, the same one the Yes path gets from
       * the grid callback, so level, HP, moves, PP, portrait and
       * sprite all match a Yes join. Falls back to the local minimal
       * entry only when the engine adder is not reachable. */
      state.flags = state.flags || {};
      state.party = state.party || [];
      for (var i = 0; i < state.party.length; i++) {
        if (state.party[i] && String(state.party[i].kind || '').toLowerCase() === 'bondkin') {
          state.flags.arcBondkinJoined = true;
          state.flags.trialJoinPending = false;
          return state;
        }
      }
      var added = false;
      try {
        /* V58 S1 NOTE: the engine adder lives on FED13 itself, not
         * on FED13.engine: the engine.js public object is
         * window.FED13 = { addArcBondkinToParty, ... }, while
         * FED13.engine is the small cutscene/staging object. */
        var top = (typeof FED13 !== 'undefined') ? FED13 : null;
        if (top && typeof top.addArcBondkinToParty === 'function') {
          added = top.addArcBondkinToParty();
        }
      } catch (e) { added = false; }
      if (!added) {
        var bloodId = String(state.starterBloodline || 'elf').toLowerCase();
        var bondkin = {
          kind: 'bondkin',
          id: bloodId,
          name: NAMES_DRAFT.arcBondkin[bloodId],
          bloodline: bloodlineById(bloodId).name,
          totem: bloodlineById(bloodId).totem
        };
        /* V77 STORAGE: the engine adder above already enforces the
         * five-Bondkin cap and returns false when full, so the
         * fallback must not push past it either. */
        var bkCount = 0;
        for (var bki = 0; bki < state.party.length; bki++) {
          if (state.party[bki] && String(state.party[bki].kind || '').toLowerCase() === 'bondkin') { bkCount++; }
        }
        if (bkCount >= 5 || state.party.length >= 10) {
          state.flags.arcBondkinAsked = true;
          state.flags.trialJoinPending = false;
          return state;
        }
        state.party.push(bondkin);
      }
      state.flags.arcBondkinAsked = true;
      state.flags.arcBondkinJoined = true;
      state.flags.partyFormed = true;
      state.flags.trialJoinPending = false;
      return state;
    },
    acceptMainMission1: function (state) {
      state.flags.mainMission1Accepted = true;
      state.flags.mainMission1Declined = false;
      return state;
    },
    viewMainMission1Card: function (state) {
      /* Reading the card is not accepting it. Accepting happens only
       * through the card choice, chooseMainMission1 with id accept. */
      state.flags.mainMission1Viewed = true;
      return state;
    },
    chooseMainMission1: function (state, choiceId) {
      if (choiceId === 'accept') {
        return HOOKS.acceptMainMission1(state);
      }
      state.flags.mainMission1Accepted = false;
      state.flags.mainMission1Declined = true;
      return state;
    },
    /* V112 RIDING: First Ride acceptance. Accept opens the Ride
     * menu entry; decline sets nothing, so the guild door offers
     * the lesson again on the next facing. */
    chooseFirstRide: function (state, choiceId) {
      state.flags = state.flags || {};
      if (choiceId === 'accept') {
        state.flags.firstRideAccepted = true;
      }
      return state;
    },
    sealGate: function (state) {
      state.flags.gateSealed = true;
      state.flags.gateSealSeen = true;
      return state;
    },
    markRoadWalkDone: function (state) {
      state.flags.roadWalkDone = true;
      return state;
    },
    /* V80 E-07: road gauntlet progress. Each road scene's onEnter
     * records the previous battle won, because the engine runs a
     * scene's battles with no per-battle win hook: reaching the
     * second scene proves the first battle was won, and reaching
     * the third proves the second was won. markSaltquayArrival
     * proves the third was won. roadResumeSceneId reads these
     * flags to send a player who lost back to the exact battle
     * they lost. All three hooks are idempotent, so a re-presented
     * scene re-entering sets the same flag again. */
    markRoadGauntletStarted: function (state) {
      state.flags = state.flags || {};
      if (state.flags.roadGauntletStarted) {
        state.flags.roadGauntletRetry = true;
      }
      state.flags.roadGauntletStarted = true;
      return state;
    },
    markRoadBattle1Won: function (state) {
      state.flags = state.flags || {};
      state.flags.roadBattle1Won = true;
      return state;
    },
    markRoadBattle2Won: function (state) {
      state.flags = state.flags || {};
      state.flags.roadBattle2Won = true;
      return state;
    },
    markSaltquayArrival: function (state) {
      state.flags.saltquayArrived = true;
      state.flags.roadGauntletWon = true;
      state.flags.prologueLevel = PROLOGUE_ARRIVAL_LEVEL;
      // V43 FIXES: keep trainer.level on the same number as the story.
      if (state.trainer) state.trainer.level = PROLOGUE_ARRIVAL_LEVEL;
      /* V59 BALANCE: gate rest. The road battle gauntlet leaves the
       * starter Wildlife hurt, and the first grid is tight enough
       * that a hurt entry loses (v58: 8/28 and 18/28 HP entries
       * lost it). Heal the whole party to full here, at the gate,
       * before the guild board, the bank, the arc meeting, and the
       * first grid. Exactly once: the saltquayGateRestDone flag
       * guards any re-entry, and the first-grid defeat retry routes
       * back to the arc meeting, never to this scene, so the retry
       * path cannot re-fire it either. Uses the engine heal
       * (FED13.healPartyFull) when reachable, with a direct party
       * heal fallback on the state passed in. A loss on the road
       * already healed the party, so a full party heals to the same
       * numbers. Nothing else calls this hook, and no other scene
       * heals: the trial still has its own pre-check and win heal. */
      try {
        state.flags = state.flags || {};
        if (!state.flags.saltquayGateRestDone) {
          state.flags.saltquayGateRestDone = true;
          var healedByEngine = false;
          try {
            var top = (typeof FED13 !== 'undefined') ? FED13 : null;
            if (top && typeof top.healPartyFull === 'function') {
              top.healPartyFull();
              healedByEngine = true;
            }
          } catch (e) { healedByEngine = false; }
          if (!healedByEngine && state.party) {
            for (var hi = 0; hi < state.party.length; hi++) {
              var hp = state.party[hi];
              if (hp && typeof hp.maxHp === 'number' && hp.maxHp > 0) { hp.hp = hp.maxHp; }
            }
            try {
              var top2 = (typeof FED13 !== 'undefined') ? FED13 : null;
              if (top2 && typeof top2.saveGame === 'function') { top2.saveGame(); }
            } catch (e) {}
          }
        }
      } catch (e) { /* gate rest is best effort; the grid still plays */ }
      /* V8 FIX: the story chain never walks the overworld maps, so
       * the overworld module is still sitting on the home town map
       * when this scene plays. Move it to Saltquay now, at the
       * moment the story says the player arrives, so a chain end
       * (Trial Battle 1 win) resumes in Saltquay instead of
       * dropping the player back in the sealed home town. A
       * Trial Battle 1 loss now returns to Saltquay instead
       * (V131 returnToSaltquayAfterTrialLoss). The
       * flags are set first, so loadMap's own arrival trigger
       * cannot re-fire, and the load is skipped outright when the
       * player walked in on foot and is already on the Saltquay
       * map. The save is persisted too, so a reload and Continue
       * lands in Saltquay as well. */
      try {
        var ow = (typeof FED13 !== 'undefined' && FED13.overworld) || null;
        if (ow && ow.state && ow.state.mapId !== 'saltquay') {
          ow.state.visitedSaltquay = true;
          ow.state.saltquayArrived = true;
          if (typeof ow.loadMap === 'function') { ow.loadMap('saltquay'); }
          if (typeof ow.saveGame === 'function') { ow.saveGame(); }
        }
      } catch (e) { /* overworld not ready; the start() guard covers it */ }
      return state;
    },
    markGuildBoardSeen: function (state) {
      state.flags.guildBoardSeen = true;
      /* V124 FIX 2: the arrival chain runs through the engine, so
       * the overworld cinematic end that used to resume the clock
       * never runs and a fresh session stays frozen on morning. The
       * arrival scene itself is over by the time this next scene
       * opens, so resume the clock here: the dawn beat played in
       * morning light, and the clock runs from the guild board on.
       * Guarded: the story runner also plays scenes with no
       * overworld attached, and the hook is idempotent, so a
       * re-presented scene just resumes an already running clock. */
      try {
        var ow = (typeof FED13 !== 'undefined' && FED13.overworld) || null;
        if (ow && typeof ow.resumeClockAfterArrival === 'function') {
          ow.resumeClockAfterArrival();
        }
      } catch (e) { /* clock resume is best effort; Continue covers it */ }
      return state;
    },
    /* V83 SKY GALLEON: the first departure plays once. The flag is
     * set on scene entry, so the dock answers with the done line
     * after it, and the harbor water line changes with it. */
    markSkyGalleonDeparted: function (state) {
      state.flags = state.flags || {};
      state.flags.skyGalleonDeparted = true;
      return state;
    },
    /* V84 E-31 PROGRESSION: the morning-after guild scene plays
     * once. The flag is set on scene entry, so the guild door
     * falls back to the guildDone dialogue after it. */
    markMarenLedgerSeen: function (state) { state.flags=state.flags||{}; state.flags.marenLedgerSeen=true; return state; },
    markTrial2Aftermath: function (state) { state.flags=state.flags||{}; state.flags.trial2Complete=true; state.flags.skyLane2Open=true; state.flags.seleneNamed=true; state.flags.vexbrandClaimed=true; state.flags.blackstoneRobesClaimed=true; state.flags.dragonKnightUnlocked=true; return state; },
    markTaxLiftSeen: function (state) {
      state.flags = state.flags || {};
      state.flags.taxLiftSeen = true;
      return state;
    },
    /* V131 TRIAL LOSS RETURN (was V21 MAREN LOSS RETURN): losing
     * Trial Battle 1 (Main Mission 1) returns the player to
     * Saltquay instead of replaying the guild hall at once. The
     * party is already healed by the trial runner before the result
     * screen, so the return is only a move: the overworld goes to
     * Saltquay at its start spawn, the location follows, and the
     * save is persisted so the Saltquay return is the saved
     * position. The load is unconditional: the overworld module's
     * default mapId is already the home town before its first
     * start, so a guard on the current map would skip the save
     * exactly when the overworld was never started. The retry path
     * is the guild door right there, which re-fires the Main
     * Mission 1 board scene. The old V21 trialLossReturnedHome
     * flag is no longer set; overworld.js still honors it on old
     * saves so they keep working. */
    returnToSaltquayAfterTrialLoss: function (state) {
      state.flags = state.flags || {};
      state.location = 'Saltquay';
      try {
        var ow = (typeof FED13 !== 'undefined' && FED13.overworld) || null;
        if (ow && ow.state) {
          if (typeof ow.loadMap === 'function') { ow.loadMap('saltquay'); }
          if (typeof ow.saveGame === 'function') { ow.saveGame(); }
        }
      } catch (e) { /* overworld not ready; the engine branch saves anyway */ }
      return state;
    }
  };

  /* Hatch reveal data for the picked egg. The engine hatch screen
   * reads this to pick the cracked art and the front sprite. V9-ART:
   * the reveal shows the front sprite, facing the player. */
  function hatchReveal(state) {
    var egg = eggById(state && state.starterWildlife);
    return {
      id: egg.id,
      name: egg.name,
      codex: egg.codex,
      types: egg.types,
      eggSprite: egg.eggSprite,
      crackedSprite: egg.crackedSprite,
      backSprite: egg.backSprite,
      frontSprite: egg.frontSprite,
      steps: ['shake', 'crack', 'flash', 'reveal'],
      hatched: !!(state && state.flags && state.flags.eggHatched)
    };
  }

  function gradeExam(answers) {
    var scene = SCENES.hunter_exam;
    var questions = scene.exam.questions;
    var score = 0;
    var detail = [];
    for (var i = 0; i < questions.length; i++) {
      var q = questions[i];
      var given = answers ? answers[q.id] : null;
      var correct = given === q.answer;
      if (correct) {
        score++;
      }
      detail.push({ id: q.id, given: given, correct: correct, explain: q.explain });
    }
    return {
      score: score,
      total: questions.length,
      passed: score >= scene.exam.passScore,
      detail: detail
    };
  }

  /* Grade the answers recorded on state by answerExamQuestion. Used by
   * the hunter_exam_verdict router. No answers recorded yet grades 0. */
  function examVerdict(state) {
    var answers = (state && state.flags && state.flags.examAnswers) || null;
    return gradeExam(answers);
  }

  /* Feedback for one staged exam answer, for Clerk Ivo to speak after
   * the player picks. Returns null for an unknown question id. */
  function examQuestionFeedback(questionId, givenId) {
    var questions = SCENES.hunter_exam.exam.questions;
    for (var i = 0; i < questions.length; i++) {
      if (questions[i].id === questionId) {
        var q = questions[i];
        var correct = givenId === q.answer;
        var givenLabel = null;
        for (var j = 0; j < q.options.length; j++) {
          if (q.options[j].id === givenId) {
            givenLabel = q.options[j].label;
          }
        }
        return {
          questionId: q.id,
          given: givenId,
          givenLabel: givenLabel,
          correct: correct,
          answer: q.answer,
          explain: q.explain
        };
      }
    }
    return null;
  }

  /* Answer a scene choice. Runs the scene onChoose hook with the picked
   * option id and the scene, then returns the next scene id from
   * resolveNext. The engine calls this when the player confirms a
   * choice. Unknown scene, missing choice, or unknown option returns
   * ok false and never throws, so play continues. */
  function choose(sceneId, choiceId, state) {
    var scene = SCENES[sceneId];
    if (!scene) {
      return { ok: false, error: 'unknown scene: ' + sceneId, next: null };
    }
    if (!scene.choice) {
      return { ok: false, error: 'scene has no choice: ' + sceneId, next: resolveNext(scene, state) };
    }
    var options = scene.choice.options || [];
    var found = false;
    for (var i = 0; i < options.length; i++) {
      if (options[i].id === choiceId) {
        found = true;
      }
    }
    if (!found) {
      return { ok: false, error: 'unknown choice: ' + choiceId, next: null };
    }
    if (scene.onChoose && HOOKS[scene.onChoose]) {
      HOOKS[scene.onChoose](state, choiceId, scene);
    }
    return { ok: true, next: resolveNext(scene, state) };
  }

  /* ------------------------------------------------------------------ */
  /* Scene resolution: branching, rival variant, portraits.              */
  /* ------------------------------------------------------------------ */

  function resolveNext(scene, state) {
    if (!scene) {
      return null;
    }
    if (scene.id === 'road_down_gate') {
      return 'road_down_walk';
    }
    if (scene.id === 'road_down_walk') {
      return state && state.race === 'polar' ? 'prologue_polar' : 'prologue_solar';
    }
    if (scene.id === 'job_board_mm1') {
      /* Declining the card ends the board visit. Only an accepted
       * mission moves on to mm1_accept and Trial Battle 1. A decline
       * plays the decline scene first (V65 H2): Petra says the card
       * stays posted, and that scene's next is null, so the runner
       * returns to the Saltquay overworld field after it. The card
       * screen's own onDecline also plays the decline scene, so both
       * decline routes land in the same place. */
      if (state && state.flags && state.flags.mainMission1Accepted) {
        return 'mm1_accept';
      }
      return 'job_board_mm1_decline';
    }
    if (scene.id === 'mm1_accept') {
      /* V58 S1: a declined ask plus a won trial joins the Bondkin
       * here, before the chain ends. The engine sets trialJoinPending
       * on the trial win dismiss; the join scene plays next and its
       * own next is null, so the chain ends in the overworld after
       * it. A Yes path never sets the flag and ends here as before. */
      if (state && state.flags && state.flags.trialJoinPending) {
        var joinBlood = String((state.starterBloodline || 'elf')).toLowerCase();
        return 'saltquay_trial_join_' + joinBlood;
      }
      return null;
    }
    if (scene.router && typeof scene.routeTo === 'function') {
      return scene.routeTo(state);
    }
    return scene.next || null;
  }

  function resolvePortrait(lineObj, scene, state) {
    if (lineObj.speaker === 'player' && state) {
      /* V35-FIXA item 1: the player portrait follows sex AND race.
       * Before, a Polar trainer always talked with the Solar
       * portrait: playerBoyPolar and playerGirlPolar were defined
       * but never used. state.appearance is girl or boy and
       * state.race is solar or polar, both lowercase, set by
       * storyStateForEngine; the state.player mirror is the
       * fallback when the caller passes the profile shape. */
      var appearance = state.appearance || (state.player && (state.player.appearance || state.player.gender)) || 'boy';
      var race = String(state.race || (state.player && state.player.race) || 'Solar').toLowerCase();
      var isPolar = race === 'polar';
      if (appearance === 'girl') {
        return isPolar ? PORTRAITS.playerGirlPolar : PORTRAITS.playerGirlSolar;
      }
      return isPolar ? PORTRAITS.playerBoyPolar : PORTRAITS.playerBoySolar;
    }
    if (lineObj.speaker === 'bondkin' && scene && scene.portraitOverride) {
      return scene.portraitOverride.bondkin;
    }
    if (lineObj.speaker === 'neighbor') {
      return PORTRAITS.neighborBoy;
    }
    return lineObj.portrait || null;
  }

  function copyLine(ln) {
    var copy = {};
    for (var k in ln) {
      if (ln.hasOwnProperty(k)) {
        copy[k] = ln[k];
      }
    }
    return copy;
  }

  function getSceneLines(scene, state) {
    var lines = scene.lines ? scene.lines.slice() : [];
    if (!state) {
      return lines;
    }
    /* V58 S1: the declined ask. The grid asking menu recorded
     * asked true and joined false, so the asking scene, the party
     * screen, and the MM1 accept scene must narrate the real party:
     * one Wildlife, no Bondkin, until the trial win joins her. The
     * Yes path (asked and joined) keeps the original lines exactly.
     * A scene played with no ask at all also keeps them: the hook
     * adds the Bondkin in that case, so the lines stay true. */
    var declinedAsk = !!(state.flags && state.flags.arcBondkinAsked && !state.flags.arcBondkinJoined);
    if (declinedAsk && scene.id && scene.id.indexOf('saltquay_asking_') === 0) {
      var askName = 'Bondkin';
      if (lines[0] && lines[0].speakerName) {
        askName = String(lines[0].speakerName).split(' of the ')[0];
      }
      var askSpeaker = (lines[0] && lines[0].speakerName) || askName;
      lines = lines.slice(0, 3).concat([
        line('player', 'You', 'Not yet, ' + askName + '. Give me time. I want to earn your trust on my own feet first, and the trial is mine to win.'),
        line('bondkin', askSpeaker, 'Then I will wait at Saltquay. Win your trial, trainer. When you are ready, call for me, and I will come.'),
        narrate(askName + ' waits at Saltquay. The party stays one Wildlife, and the trial is yours alone.')
      ]);
    }
    if (declinedAsk && scene.id === 'party_screen') {
      lines = [
        narrate('Party screen. One Wildlife. The hatched egg Wildlife you raised from the mountain road travels with you. The arc Bondkin who asked to join in Saltquay waits there still.'),
        line('player', 'You', 'One partner. That is the whole party, and it is enough. For now.'),
        narrate('From here the hatched egg Wildlife travels alone. The road, the guild, and the job board are next.')
      ];
    }
    if (declinedAsk && scene.id === 'mm1_accept') {
      lines = lines.map(function (ln) {
        if (typeof ln.text === 'string' && ln.text.indexOf('Take your Wildlife and your Bondkin, and finish it.') !== -1) {
          var c1 = copyLine(ln);
          c1.text = ln.text.replace('Take your Wildlife and your Bondkin, and finish it.', 'Take your Wildlife, and finish it.');
          return c1;
        }
        if (typeof ln.text === 'string' && ln.text.indexOf('with the hatched Wildlife and the arc Bondkin beside you.') !== -1) {
          var c2 = copyLine(ln);
          c2.text = ln.text.replace('with the hatched Wildlife and the arc Bondkin beside you.', 'with the hatched Wildlife beside you.');
          return c2;
        }
        return ln;
      });
    }
    /* Girl appearance: the rival is Theo, the male neighbor. */
    if (state.appearance === 'girl') {
      if (scene.id === 'family_rival' && scene.rivalVariant && scene.rivalVariant.girl) {
        lines = lines.slice(0, 4)
          .concat(scene.rivalVariant.girl.lines)
          .concat(lines.slice(9));
      }
      lines = lines.map(function (ln) {
        var copy = null;
        /* Rewrite rival names inside line text, not just speaker fields.
         * Boy-path text says Sera and her; the girl path must say Theo
         * and him. Sera names only the rival, and the only rival-referring
         * her in line text is "with her anyway", so these two replacements
         * cannot touch other characters, and the boy path is untouched. */
        if (typeof ln.text === 'string') {
          var fixedText = ln.text
            .replace(/Sera/g, NAMES_DRAFT.maleNeighbor)
            .replace(/with her anyway/g, 'with him anyway');
          if (fixedText !== ln.text) {
            copy = copyLine(ln);
            copy.text = fixedText;
          }
        }
        if (ln.speaker === 'rival') {
          if (!copy) {
            copy = copyLine(ln);
          }
          copy.speaker = 'neighbor';
          copy.speakerName = NAMES_DRAFT.maleNeighbor;
          copy.portrait = PORTRAITS.neighborBoy;
        }
        return copy || ln;
      });
    }
    /* Polar gate seal: only the road_down_gate lines name the
     * Gatehollow Gate, so only those lines are rewritten, to the
     * Dreamrest Gate. Solar lines are untouched. */
    if (scene.id === 'road_down_gate' && isPolarState(state)) {
      lines = lines.map(function (ln) {
        if (typeof ln.text === 'string' && ln.text.indexOf('Gatehollow Gate') >= 0) {
          var copy = copyLine(ln);
          copy.text = ln.text.replace(/Gatehollow Gate/g, 'Dreamrest Gate');
          return copy;
        }
        return ln;
      });
    }
    /* V80 E-07: a re-presented first road battle is not the first
     * battle any more. The retry flag is set by the gauntlet
     * onEnter hook when the scene opens a second time, so the
     * first play keeps its lines exactly and only the retry swaps
     * the first-battle line. */
    if (scene.id === 'road_to_saltquay' && state.flags && state.flags.roadGauntletRetry) {
      lines = lines.map(function (ln) {
        if (typeof ln.text === 'string' && ln.text.indexOf('This is its first battle.') !== -1) {
          var copy = copyLine(ln);
          copy.text = ln.text.replace('This is its first battle.', 'Back on the road for another try, rested and ready.');
          return copy;
        }
        return ln;
      });
    }
    return lines;
  }

  /* Gate seal race variant. The story route (overworld storyTrigger
   * to engine storyScene) plays road_down_gate, not the engine
   * playRoadDownCinematic, so this is the live route. Solar keeps
   * ROAD_DOWN.gateSeal exactly; Polar gets gateSealPolar. isPolarState
   * accepts the story state (race 'polar'), the engine state
   * (trainer.race 'Polar', location 'Dreamrest'), or falls back to
   * FED13.state when no state is passed. */
  function isPolarState(state) {
    var s = state || null;
    if (!s && typeof FED13 !== 'undefined' && FED13.state) { s = FED13.state; }
    if (!s) { return false; }
    if (s.race === 'polar' || s.race === 'Polar') { return true; }
    if (s.trainer && (s.trainer.race === 'Polar' || s.trainer.race === 'polar')) { return true; }
    if (s.location === 'Dreamrest') { return true; }
    return false;
  }
  function gateSealFor(state) {
    return isPolarState(state) ? ROAD_DOWN.gateSealPolar : ROAD_DOWN.gateSeal;
  }
  function roadDownGateScene(state) {
    var scene = SCENES.road_down_gate;
    if (!scene) { return null; }
    if (!isPolarState(state)) { return scene; }
    var copy = {};
    for (var k in scene) { if (scene.hasOwnProperty(k)) { copy[k] = scene[k]; } }
    copy.title = 'The Road Down: The Dreamrest Gate Seals';
    copy.location = 'The Dreamrest Gate, the 14th world';
    copy.background = asset('map_dreamrest.png');
    copy.video = asset('video/cs-gate-seal-dreamrest.mp4');
    copy.cinematicData = ROAD_DOWN.gateSealPolar;
    return copy;
  }

  function getScene(id, state) {
    if (id === 'road_down_gate') { return roadDownGateScene(state); }
    /* V58 S1: the party screen title names the real party size.
     * After a decline it reads One Wildlife, not One Wildlife and
     * One Bondkin. The copy leaves the stored scene untouched. */
    if (id === 'party_screen' && state && state.flags && state.flags.arcBondkinAsked && !state.flags.arcBondkinJoined) {
      var partyCopy = {};
      for (var k in SCENES[id]) { if (SCENES[id].hasOwnProperty(k)) { partyCopy[k] = SCENES[id][k]; } }
      partyCopy.title = 'Party Screen: One Wildlife';
      return partyCopy;
    }
    return SCENES[id] || null;
  }

  /* ------------------------------------------------------------------ */
  /* FX fallback. fx_slash, fx_smoke and fx_sparkle now exist as image
   * files in build/assets, so this module loads the real files. Shield
   * stays procedural (FX_MISSING_PROCEDURAL below lists it) because the
   * shield image file cannot be pushed to the repo as a binary. The
   * procedural drawings stay as a fallback if an image fails to load.
   * Never stop the module for a missing file. Never retry generation.  */
  /* ------------------------------------------------------------------ */

  /* 'shield' stays procedural: the shield image file cannot be pushed
   * to the repo as a binary, so the procedural hexagon is the shield
   * on every copy. No circle, no bubble. */
  var FX_MISSING_PROCEDURAL = ['shield'];
  var FX_WITH_IMAGE = ['fire', 'fira', 'firaga', 'blizzard', 'thunder', 'cure', 'holy', 'snare_burst'];
  var FX_FALLBACK_COLORS = {
    fire: '#ff7a1a',
    fira: '#ff5a00',
    firaga: '#ff2a00',
    blizzard: '#bfe8ff',
    thunder: '#ffe94d',
    cure: '#7dff8a',
    holy: '#ffd94d',
    snare_burst: '#c98cff'
  };

  var fxImageCache = {};

  function prand(i) {
    var v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
  }

  function isProceduralFx(name) {
    return FX_MISSING_PROCEDURAL.indexOf(name) !== -1;
  }

  function loadFxImage(name) {
    if (isProceduralFx(name)) {
      return null;
    }
    if (fxImageCache.hasOwnProperty(name)) {
      return fxImageCache[name];
    }
    if (typeof Image === 'undefined') {
      fxImageCache[name] = null;
      return null;
    }
    var img = new Image();
    img.src = asset('fx_' + name + '.png');
    img.onerror = function () {
      fxImageCache[name] = null;
    };
    fxImageCache[name] = img;
    return img;
  }

  function fxImageReady(name) {
    var img = fxImageCache[name];
    return !!img && img.complete && img.naturalWidth > 0;
  }

  function drawStar(ctx, x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y);
    ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.closePath();
    ctx.fill();
  }

  /* fx_slash: white sword slash arc with impact sparks. */
  function drawFxSlash(ctx, x, y, size, t) {
    var r = size * 0.5;
    var sweep = t * Math.PI * 0.9;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = 1 - t * 0.6;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, size * 0.09);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, r, -Math.PI * 0.75, -Math.PI * 0.75 + sweep + 0.5);
    ctx.stroke();
    ctx.strokeStyle = '#cfe8ff';
    ctx.lineWidth = Math.max(1, size * 0.04);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.82, -Math.PI * 0.75, -Math.PI * 0.75 + sweep);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = Math.max(2, size * 0.12);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.94, -Math.PI * 0.75, -Math.PI * 0.75 + sweep * 0.6);
    ctx.stroke();
    var tipX = Math.cos(-Math.PI * 0.75 + sweep + 0.5) * r;
    var tipY = Math.sin(-Math.PI * 0.75 + sweep + 0.5) * r;
    ctx.fillStyle = '#ffffff';
    for (var i = 0; i < 6; i++) {
      var a = prand(i * 3 + 1) * Math.PI * 2;
      var d = r * (0.25 + prand(i * 7 + 2) * 0.45);
      drawStar(ctx, tipX + Math.cos(a) * d, tipY + Math.sin(a) * d, Math.max(2, size * 0.05));
    }
    ctx.restore();
  }

  /* fx_smoke: grey and purple dispersing smoke puff. */
  function drawFxSmoke(ctx, x, y, size, t) {
    ctx.save();
    ctx.translate(x, y);
    for (var i = 0; i < 9; i++) {
      var a = prand(i * 5 + 1) * Math.PI * 2;
      var dist = size * 0.28 * t + prand(i * 11 + 2) * size * 0.12;
      var swirl = a + t * 0.9;
      var px = Math.cos(swirl) * dist;
      var py = Math.sin(swirl) * dist - size * 0.18 * t;
      var rad = size * (0.14 + prand(i * 13 + 3) * 0.16) * (1 + t * 0.9);
      ctx.globalAlpha = (1 - t) * (0.45 + prand(i * 17 + 4) * 0.25);
      ctx.fillStyle = i % 3 === 0 ? '#8f7fb8' : '#9a9a9a';
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /* fx_sparkle: gold star sparkles. */
  function drawFxSparkle(ctx, x, y, size, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#ffd94d';
    for (var i = 0; i < 10; i++) {
      var px = (prand(i * 3 + 1) - 0.5) * size;
      var py = (prand(i * 7 + 2) - 0.5) * size - t * size * 0.15;
      var tw = 0.5 + 0.5 * Math.sin(t * Math.PI * 2 + i * 1.7);
      var r = size * (0.04 + 0.06 * tw);
      ctx.globalAlpha = 0.35 + 0.65 * tw;
      drawStar(ctx, px, py, r);
    }
    ctx.fillStyle = '#fff6c8';
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * Math.PI * 2);
    drawStar(ctx, size * 0.2, -size * 0.2, size * 0.05);
    ctx.fillStyle = '#fff6c8';
    ctx.globalAlpha = 1 - t * 0.5;
    drawStar(ctx, 0, 0, size * 0.12);
    ctx.restore();
  }

  /* fx_shield: angular DS barrier, v45 procedural upgrade. A soft
   * radial glow sits behind the hex, an inner hex counter-pulses
   * against the outer one, the fill breathes on an envelope instead
   * of a flat sine, two sets of shimmer lines slide in opposite
   * directions, the edge is a glow stroke plus a crisp inner line,
   * every vertex carries a bright glint, and a ring ripples out as
   * the shield forms. No circle, no bubble, no image file: the
   * shield stays procedural, never from fx_shield.png. */
  function drawFxShield(ctx, x, y, size, t) {
    var r = size * 0.5 * (1 + 0.06 * Math.sin(t * Math.PI * 2));
    var pts = [];
    for (var i = 0; i < 6; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 3;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    function hexPath() {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (var h = 1; h < 6; h++) { ctx.lineTo(pts[h][0], pts[h][1]); }
      ctx.closePath();
    }
    ctx.save();
    ctx.translate(x, y);
    /* Soft glow behind the barrier. */
    var glow = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.75);
    glow.addColorStop(0, 'rgba(90,168,240,0.30)');
    glow.addColorStop(1, 'rgba(90,168,240,0)');
    ctx.globalAlpha = 1 - t * 0.5;
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, size * 0.75, 0, Math.PI * 2); ctx.fill();
    /* Forming ring, gone by half life. */
    if (t < 0.5) {
      ctx.globalAlpha = (1 - t / 0.5) * 0.5;
      ctx.strokeStyle = '#c8e8ff';
      ctx.lineWidth = Math.max(1, size * 0.025);
      ctx.beginPath(); ctx.arc(0, 0, size * (0.2 + t * 0.6), 0, Math.PI * 2); ctx.stroke();
    }
    /* Main hex fill, breathing on an envelope. */
    ctx.globalAlpha = 0.14 + 0.16 * Math.sin(t * Math.PI);
    ctx.fillStyle = '#5aa8f0';
    hexPath();
    ctx.fill();
    /* Inner hex, counter-pulsing, fainter. */
    var innerR = r * (0.72 - 0.04 * Math.sin(t * Math.PI * 2));
    ctx.globalAlpha = 0.20 + 0.10 * Math.sin(t * Math.PI);
    ctx.fillStyle = '#9ac8f8';
    ctx.beginPath();
    for (var ih = 0; ih < 6; ih++) {
      var ia = -Math.PI / 2 + ih * Math.PI / 3;
      var ix = Math.cos(ia) * innerR, iy = Math.sin(ia) * innerR;
      if (ih === 0) { ctx.moveTo(ix, iy); } else { ctx.lineTo(ix, iy); }
    }
    ctx.closePath();
    ctx.fill();
    /* Two shimmer sets sliding opposite ways, clipped to the hex. */
    ctx.save();
    hexPath();
    ctx.clip();
    var ease = t * t * (3 - 2 * t);
    ctx.globalAlpha = 0.8 * (1 - t * 0.5);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1, size * 0.03);
    var off = (ease * r * 0.8) - r * 0.4;
    for (var m = -1; m <= 1; m++) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.7 + off + m * r * 0.35, r * 0.9);
      ctx.lineTo(r * 0.2 + off + m * r * 0.35, -r * 0.9);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.35 * (1 - t * 0.5);
    ctx.lineWidth = Math.max(1, size * 0.015);
    var off2 = r * 0.4 - ease * r * 0.8;
    for (var m2 = -1; m2 <= 1; m2++) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.2 + off2 + m2 * r * 0.35, r * 0.9);
      ctx.lineTo(-r * 0.7 + off2 + m2 * r * 0.35, -r * 0.9);
      ctx.stroke();
    }
    ctx.restore();
    /* Top highlight arc, bright early, gone late. */
    ctx.globalAlpha = 0.6 * (1 - t);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1, size * 0.025);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.92, -Math.PI * 0.75, -Math.PI * 0.25);
    ctx.stroke();
    /* Edge: wide glow stroke, then a crisp inner line. */
    ctx.globalAlpha = 0.35 + 0.15 * Math.sin(t * Math.PI);
    ctx.strokeStyle = '#6ab8ff';
    ctx.lineWidth = Math.max(2, size * 0.05);
    ctx.lineJoin = 'miter';
    hexPath();
    ctx.stroke();
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = '#e8f6ff';
    ctx.lineWidth = Math.max(1, size * 0.025);
    hexPath();
    ctx.stroke();
    /* Bright glints on every vertex, pulsing. */
    ctx.fillStyle = '#ffffff';
    for (var gi = 0; gi < 6; gi++) {
      ctx.globalAlpha = 0.4 + 0.5 * Math.max(0, Math.sin(t * Math.PI * 2 + gi));
      ctx.beginPath();
      ctx.arc(pts[gi][0], pts[gi][1], Math.max(1, size * 0.03), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /* Generic procedural burst, used only if an image-backed effect file
   * fails to load. The four missing effects never reach this path. */
  function drawFxBurst(ctx, x, y, size, t, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color;
    ctx.globalAlpha = (1 - t) * 0.9;
    ctx.lineWidth = Math.max(1, size * 0.04);
    ctx.beginPath();
    ctx.arc(0, 0, size * (0.1 + 0.45 * t), 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, size * (0.05 + 0.3 * t), 0, Math.PI * 2);
    ctx.globalAlpha = (1 - t) * 0.5;
    ctx.stroke();
    for (var i = 0; i < 12; i++) {
      var a = (i / 12) * Math.PI * 2;
      var d = size * 0.42 * t;
      var r = size * (i % 3 === 0 ? 0.09 : 0.05) * (1 - t * 0.4);
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = i % 2 === 0 ? color : '#ffd94d';
      var px = Math.cos(a) * d, py = Math.sin(a) * d;
      ctx.beginPath();
      ctx.moveTo(px, py - r); ctx.quadraticCurveTo(px, py, px + r, py); ctx.quadraticCurveTo(px, py, px, py + r); ctx.quadraticCurveTo(px, py, px - r, py); ctx.quadraticCurveTo(px, py, px, py - r);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFxProcedural(ctx, name, x, y, size, t) {
    if (!ctx) {
      return false;
    }
    var tt = Math.max(0, Math.min(1, typeof t === 'number' ? t : 0));
    var s = size || 64;
    if (name === 'slash') {
      drawFxSlash(ctx, x, y, s, tt);
    } else if (name === 'smoke') {
      drawFxSmoke(ctx, x, y, s, tt);
    } else if (name === 'sparkle') {
      drawFxSparkle(ctx, x, y, s, tt);
    } else if (name === 'shield') {
      drawFxShield(ctx, x, y, s, tt);
    } else {
      drawFxBurst(ctx, x, y, s, tt, FX_FALLBACK_COLORS[name] || '#ffffff');
    }
    return true;
  }

  /* Draw an effect by name. Uses the image when present and loaded,
   * procedural drawing when the image failed to load. Never throws. */
  function drawEffect(ctx, name, x, y, size, t) {
    if (!ctx || !name) {
      return false;
    }
    if (isProceduralFx(name)) {
      return drawFxProcedural(ctx, name, x, y, size, t);
    }
    loadFxImage(name);
    if (fxImageReady(name)) {
      var s = size || 64;
      /* V43: image FX grows, spins slightly and fades over t, like
       * the 1v1 FX grow, instead of a still picture pasted on. */
      var grow = 0.6 + 0.55 * t;
      var ds = s * grow;
      var fade = t < 0.2 ? t / 0.2 : 1 - 0.55 * Math.max(0, (t - 0.2) / 0.8);
      var rot = (t - 0.5) * 0.12;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.globalAlpha = Math.max(0, Math.min(1, fade));
      ctx.drawImage(fxImageCache[name], -ds / 2, -ds / 2, ds, ds);
      ctx.restore();
      return true;
    }
    if (fxImageCache[name] === null) {
      return drawFxProcedural(ctx, name, x, y, size, t);
    }
    return drawFxProcedural(ctx, name, x, y, size, t);
  }

  var FX = {
    missingProcedural: FX_MISSING_PROCEDURAL.slice(),
    withImage: FX_WITH_IMAGE.slice(),
    isProcedural: isProceduralFx,
    loadImage: loadFxImage,
    imageReady: fxImageReady,
    draw: drawEffect,
    drawBurst: function (ctx, x, y, size, t, color) { drawFxBurst(ctx, x, y, size, t, color || '#ffd75e'); },
    drawProcedural: drawFxProcedural,
    drawSlash: drawFxSlash,
    drawSmoke: drawFxSmoke,
    drawSparkle: drawFxSparkle,
    drawShield: drawFxShield
  };

  /* ------------------------------------------------------------------ */
  /* Runner. Pure logic, no DOM. The engine can pass a display function */
  /* that renders one line (static portrait plus text) and calls back.  */
  /* If no display is passed and FED13.engine.showDialogue exists, the  */
  /* runner uses it. Otherwise playScene returns the lines for the      */
  /* caller to render. A scene never fails because art is missing.      */
  /* Choices are presented by the engine, never by this runner: after   */
  /* the lines, the engine shows scene.choice, then calls choose() with */
  /* the picked option id. choose() runs the onChoose hook and returns  */
  /* the next scene. Exam staging works the same way, one question      */
  /* scene per question, graded at the verdict router by examVerdict.   */
  /* Battles are launched by the engine story runner, never by this     */
  /* runner: the playScene return carries both scene.battle and         */
  /* scene.battles, so a consumer reading the return can launch the     */
  /* road battles too, not just a single battle block.                   */
  /* ------------------------------------------------------------------ */

  function runSceneHooks(scene, state) {
    if (scene && scene.onEnter && HOOKS[scene.onEnter]) {
      HOOKS[scene.onEnter](state);
    }
    return state;
  }

  function playScene(id, state, display) {
    var scene = getScene(id, state);
    if (!scene) {
      return { ok: false, error: 'unknown scene: ' + id, lines: [] };
    }
    runSceneHooks(scene, state);
    var lines = getSceneLines(scene, state).map(function (ln) {
      var copy = {};
      for (var k in ln) {
        if (ln.hasOwnProperty(k)) {
          copy[k] = ln[k];
        }
      }
      copy.portrait = resolvePortrait(ln, scene, state);
      return copy;
    });
    /* V84 E-31: the scene is playing, so its clips count as seen.
     * Covers every chained scene the trigger hook never sees: cold
     * open, creation, road down, prologue, road to Saltquay, and
     * every scene the engine story runner plays through here. */
    recordSceneCutscenes(scene, lines, state);
    var show = display;
    if (!show && FED13.engine && typeof FED13.engine.showDialogue === 'function') {
      show = FED13.engine.showDialogue;
    }
    if (show) {
      var i = 0;
      var step = function () {
        if (i < lines.length) {
          var ln = lines[i];
          i++;
          show(ln, step, scene);
        }
      };
      step();
    }
    return {
      ok: true,
      scene: scene,
      lines: lines,
      next: resolveNext(scene, state),
      choice: scene.choice || null,
      exam: scene.exam || null,
      hatch: scene.hatch || null,
      battle: scene.battle || null,
      battles: scene.battles || null,
      jobBoardCard: scene.jobBoardCard || null,
      cinematic: scene.cinematic || null,
      cinematicData: scene.cinematicData || null,
      walk: scene.walk || null,
      walkData: scene.walkData || null,
      guildBoardSighting: scene.guildBoardSighting || null
    };
  }

  function start(state, display) {
    var s = state || newGameState();
    return playScene('cold_open_defense', s, display);
  }

  /* ------------------------------------------------------------------ */
  /* Validation. Run before shipping: every scene must have lines,      */
  /* every portrait must be a relative assets path, no banned words,    */
  /* no em dash anywhere in visible text, every branch target exists.   */
  /* ------------------------------------------------------------------ */

  function collectStrings(value, out) {
    if (typeof value === 'string') {
      out.push(value);
    } else if (value && typeof value === 'object') {
      for (var k in value) {
        if (value.hasOwnProperty(k)) {
          collectStrings(value[k], out);
        }
      }
    }
    return out;
  }

  function validate() {
    var issues = [];
    var ids = Object.keys(SCENES);
    for (var i = 0; i < ids.length; i++) {
      var scene = SCENES[ids[i]];
      if (!scene.lines || scene.lines.length === 0) {
        issues.push(scene.id + ': no dialogue lines');
      }
      if (scene.next && !SCENES[scene.next]) {
        issues.push(scene.id + ': next scene missing: ' + scene.next);
      }
    }
    for (var j = 0; j < STORY_ORDER.length; j++) {
      if (!SCENES[STORY_ORDER[j]]) {
        issues.push('STORY_ORDER: missing scene: ' + STORY_ORDER[j]);
      }
    }
    BLOODLINES.forEach(function (b) {
      if (!SCENES['saltquay_arc_meeting_' + b.id]) {
        issues.push('missing arc meeting scene for bloodline: ' + b.id);
      }
      if (!SCENES['saltquay_first_grid_' + b.id]) {
        issues.push('missing first grid scene for bloodline: ' + b.id);
      }
      if (!SCENES['saltquay_asking_' + b.id]) {
        issues.push('missing asking scene for bloodline: ' + b.id);
      }
      if (!SCENES['saltquay_trial_join_' + b.id]) {
        issues.push('missing trial join scene for bloodline: ' + b.id);
      }
    });
    /* Staging: every beat index on a line must exist, every staging
     * sprite must be a relative assets path or the procedural bag. */
    for (var v = 0; v < ids.length; v++) {
      var vscene = SCENES[ids[v]];
      if (!vscene.staging || !vscene.staging.beats) {
        continue;
      }
      var beats = vscene.staging.beats;
      if (beats.length === 0) {
        issues.push(vscene.id + ': staging has no beats');
        continue;
      }
      for (var li = 0; li < vscene.lines.length; li++) {
        var beat = vscene.lines[li].beat;
        if (typeof beat !== 'number' || beat < 0 || beat >= beats.length) {
          issues.push(vscene.id + ': line ' + li + ' has no valid staging beat');
        }
      }
      for (var bi = 0; bi < beats.length; bi++) {
        var beatDef = beats[bi];
        if (beatDef.background && beatDef.background.indexOf(ASSETS) !== 0) {
          issues.push(vscene.id + ': beat ' + bi + ' background is not a relative assets path');
        }
        for (var si = 0; si < (beatDef.sprites || []).length; si++) {
          var spr = beatDef.sprites[si];
          if (spr.draw === 'bag') {
            continue;
          }
          if (spr.sprite) {
            if (['pickedEgg', 'hatchedWildlife', 'trainer', 'arcBondkin'].indexOf(spr.sprite) < 0) {
              issues.push(vscene.id + ': beat ' + bi + ' sprite ' + si + ' has unknown runtime sprite: ' + spr.sprite);
            }
            continue;
          }
          if (!spr.img || spr.img.indexOf(ASSETS) !== 0) {
            issues.push(vscene.id + ': beat ' + bi + ' sprite ' + si + ' is not a relative assets path');
          }
        }
        /* V33 beat schema: camera zoom range, shot values, fxOnce names. */
        if (beatDef.camera && typeof beatDef.camera.zoom === 'number' && (beatDef.camera.zoom < 0.8 || beatDef.camera.zoom > 1.3)) {
          issues.push(vscene.id + ': beat ' + bi + ' camera.zoom out of range: ' + beatDef.camera.zoom);
        }
        if (beatDef.shot && ['wide', 'close', 'crowd'].indexOf(beatDef.shot) < 0) {
          issues.push(vscene.id + ': beat ' + bi + ' has unknown shot: ' + beatDef.shot);
        }
        for (var foi = 0; foi < (beatDef.fxOnce || []).length; foi++) {
          var fon = beatDef.fxOnce[foi].name;
          if (['slash', 'smoke', 'sparkle', 'shield', 'burst'].indexOf(fon) < 0) {
            issues.push(vscene.id + ': beat ' + bi + ' fxOnce names unknown FX: ' + fon);
          }
        }
      }
    }
    /* Staged exam and choice checks. Every examQuestion stage must name
     * a question on hunter_exam, and its choice options must match that
     * question exactly, so the staged answer and gradeExam agree.
     * Every choice scene needs a real onChoose hook, and every onEnter
     * hook and router routeTo must exist. */
    var examIds = {};
    SCENES.hunter_exam.exam.questions.forEach(function (q) {
      examIds[q.id] = true;
    });
    for (var k = 0; k < ids.length; k++) {
      var sc = SCENES[ids[k]];
      if (sc.examQuestion && !examIds[sc.examQuestion]) {
        issues.push(sc.id + ': examQuestion missing from hunter_exam: ' + sc.examQuestion);
      }
      if (sc.choice && sc.choice.options) {
        if (!sc.onChoose) {
          issues.push(sc.id + ': choice scene has no onChoose hook');
        } else if (!HOOKS[sc.onChoose]) {
          issues.push(sc.id + ': onChoose hook missing: ' + sc.onChoose);
        }
        var seenOpts = {};
        for (var o = 0; o < sc.choice.options.length; o++) {
          if (seenOpts[sc.choice.options[o].id]) {
            issues.push(sc.id + ': duplicate choice option: ' + sc.choice.options[o].id);
          }
          seenOpts[sc.choice.options[o].id] = true;
        }
        if (sc.examQuestion) {
          var qMatch = null;
          for (var qi = 0; qi < SCENES.hunter_exam.exam.questions.length; qi++) {
            if (SCENES.hunter_exam.exam.questions[qi].id === sc.examQuestion) {
              qMatch = SCENES.hunter_exam.exam.questions[qi];
            }
          }
          if (qMatch) {
            var qOptIds = qMatch.options.map(function (op) { return op.id; }).sort().join(',');
            var cOptIds = sc.choice.options.map(function (op) { return op.id; }).sort().join(',');
            if (qOptIds !== cOptIds) {
              issues.push(sc.id + ': choice options do not match exam question options');
            }
          }
        }
      }
      if (sc.onEnter && !HOOKS[sc.onEnter]) {
        issues.push(sc.id + ': onEnter hook missing: ' + sc.onEnter);
      }
      if (sc.router && typeof sc.routeTo !== 'function') {
        issues.push(sc.id + ': router scene has no routeTo function');
      }
    }
    var strings = collectStrings(SCENES, []);
    strings = strings.concat(collectStrings(MAIN_MISSION_1, []));
    /* Main Mission 1 card presentation: the board card must carry the
     * portrait, the large bounty, the mission text, the stakes, the
     * fine print, and both accept and decline labels, or the engine
     * has nothing dramatic to draw. */
    var card = MAIN_MISSION_1.card || {};
    var cardFields = ['seal', 'zodiac', 'danger', 'stakes', 'finePrint', 'acceptLabel', 'declineLabel', 'finePrintLabel'];
    for (var c = 0; c < cardFields.length; c++) {
      if (!card[cardFields[c]]) {
        issues.push('MAIN_MISSION_1 card missing field: ' + cardFields[c]);
      }
    }
    if (!card.lines || card.lines.length < 2) {
      issues.push('MAIN_MISSION_1 card needs at least 2 mission text lines');
    }
    if (MAIN_MISSION_1.rewardCr !== 1000000 || card.reward !== '1,000,000 Cr') {
      issues.push('MAIN_MISSION_1 reward must be 1,000,000 Cr');
    }
    if (!MAIN_MISSION_1.targetPortrait || MAIN_MISSION_1.targetPortrait.indexOf(ASSETS) !== 0) {
      issues.push('MAIN_MISSION_1 target portrait must be a relative assets path');
    }
    var boardScene = SCENES.job_board_mm1;
    if (!boardScene || !boardScene.choice || !boardScene.onChoose) {
      issues.push('job_board_mm1 needs a choice and an onChoose hook so the mission is accepted, never auto accepted');
    }
    if (SCENES.mm1_accept && SCENES.mm1_accept.onEnter === 'acceptMainMission1') {
      issues.push('mm1_accept must not auto accept on enter; acceptance happens on the card choice');
    }
    strings = strings.concat(collectStrings(BLOODLINES, []));
    strings = strings.concat(collectStrings(EGGS, []));
    /* Hatch data: every egg needs a cracked sprite and a back sprite,
     * both relative assets paths, and grad_hatch must carry the four
     * hatch steps in order: shake, crack, flash, reveal. */
    for (var e = 0; e < EGGS.length; e++) {
      if (!EGGS[e].crackedSprite || EGGS[e].crackedSprite.indexOf(ASSETS) !== 0) {
        issues.push('egg missing cracked sprite path: ' + EGGS[e].id);
      }
      if (!EGGS[e].backSprite || EGGS[e].backSprite.indexOf(ASSETS) !== 0) {
        issues.push('egg missing back sprite path: ' + EGGS[e].id);
      }
    }
    var hatchScene = SCENES.grad_hatch;
    if (!hatchScene || !hatchScene.hatch || !hatchScene.hatch.steps) {
      issues.push('grad_hatch: no hatch steps');
    } else {
      var want = ['shake', 'crack', 'flash', 'reveal'];
      for (var h = 0; h < want.length; h++) {
        if (hatchScene.hatch.steps[h] !== want[h]) {
          issues.push('grad_hatch: hatch step ' + h + ' should be ' + want[h]);
        }
      }
      if (hatchScene.next !== 'grad_hunter_fail') {
        issues.push('grad_hatch: next should be grad_hunter_fail, the hunter exam hook');
      }
    }
    var bannedWords = ['prof' + 'essor', 'crea' + 'ture', 'char' + 'acter'];
    for (var s = 0; s < strings.length; s++) {
      var text = strings[s];
      if (text.indexOf('\u2014') !== -1 || text.indexOf('\u2013') !== -1) {
        issues.push('dash found in text: ' + text.slice(0, 60));
      }
      var lower = text.toLowerCase();
      for (var b = 0; b < bannedWords.length; b++) {
        if (lower.indexOf(bannedWords[b]) !== -1) {
          issues.push('banned word in text: ' + text.slice(0, 60));
        }
      }
    }
    var portraits = Object.keys(PORTRAITS);
    for (var p = 0; p < portraits.length; p++) {
      var pv = PORTRAITS[portraits[p]];
      if (pv !== null && pv.indexOf(ASSETS) !== 0) {
        issues.push('portrait not a relative assets path: ' + portraits[p]);
      }
    }
    return { ok: issues.length === 0, issues: issues, sceneCount: ids.length };
  }

  /* ------------------------------------------------------------------ */
  /* V84 E-31 CUTSCENE LOGBOOK. The Grimoire records every cutscene   */
  /* clip the player has seen, one entry per clip, with a factual     */
  /* summary and a replay scene. 18 clips are wired in the build.     */
  /* Summaries come from the scene text where each clip plays; no     */
  /* plot is invented. The seen set lives in state.flags              */
  /* .cutscenesSeen, keyed by clip file name, so it persists through  */
  /* the engine save like every other flag. Recording is idempotent:  */
  /* playScene records a scene when it plays, triggerSceneId records  */
  /* a trigger scene when it resolves, and a replay records itself.   */
  /* ------------------------------------------------------------------ */

  var CUTSCENE_LOG = [
    { clip: 'cs-cold-open-defense.mp4', title: 'The Defense Line Falls', scene: 'cold_open_defense', background: 'bg_hall.png', replay: 'cutscene_replay_cs-cold-open-defense',
      caption: 'Maren Saltwright stands alone against the whole defense line. You fight anyway.',
      summary: [
        'Maren Saltwright appears on the defense line. One of the 13, Pisces.',
        'The defense line is scattered. One defender stands and holds it.',
        'Maren laughs and says: Come at me, then. You fight anyway.',
        'The fight is a scripted loss. On turn 3 Maren wins, no matter what.'
      ] },
    { clip: 'cs-cold-open-farewell.mp4', title: 'I Will Return in One Year', scene: 'cold_open_farewell', background: 'bg_hall.png', replay: 'cutscene_replay_cs-cold-open-farewell',
      caption: 'Maren Saltwright is gone. The sky closes behind him like a door. One year later.',
      summary: [
        'Turn 3. Maren does not even look tired. The defense line is broken.',
        'You are the last one standing, and you cannot stand much longer.',
        'Maren says he will return in one year, and give you no second chance.',
        'Maren is gone. One year later, your story begins.'
      ] },
    { clip: 'cs-creation.mp4', title: 'One Year Later: Creation', scene: 'creation_intro', background: 'bg_mountain.png', replay: 'cutscene_replay_cs-creation',
      caption: 'A year has passed since the cold open. Now you choose who you are.',
      summary: [
        'The 14th world. Before the darkness came, an oasis, a paradise.',
        'A year has passed since the cold open. You were only a defender then.',
        'Now you choose who you are: race, path, class, bloodline, Grimoire.',
        'The year of waiting is why the first guild mission matters.'
      ] },
    { clip: 'cs-mountain-road-ghoul.mp4', title: 'The Ghoul and the Kind Wisp', scene: 'school_road_ghoul', background: 'bg_mountain.png', replay: 'cutscene_replay_cs-mountain-road-ghoul',
      caption: 'A Ghoul steps onto the road. A kind Wisp drives it off and drops a bag with 3 eggs.',
      summary: [
        'The mountain road to school. The trees are too still, the birds quiet.',
        'A Ghoul steps onto the road. Codex 013. Sera refuses to leave you.',
        'A kind Wisp rises from the trees, Codex 043, and drives the Ghoul off.',
        'The Wisp drops a bag. Inside are 3 eggs: Whelp, Puk, and Mandragora.'
      ] },
    { clip: 'cs-gate-seal.mp4', title: 'The Gatehollow Gate Seals', scene: 'road_down_gate', background: 'map_gatehollow.png', replay: 'cutscene_replay_cs-gate-seal',
      caption: 'You step through the Gatehollow Gate. Behind you, stone grinds on stone, and the gate seals.',
      summary: [
        'You leave the 14th world on foot, down the pilgrim road.',
        'One bag. One permit. One small Wildlife in a sling.',
        'You step through the Gatehollow Gate. Stone grinds on stone behind you.',
        'The gate seals. It stays sealed until after the Hall of Fame.'
      ] },
    { clip: 'cs-gate-seal-dreamrest.mp4', title: 'The Dreamrest Gate Seals', scene: 'road_down_gate', background: 'map_dreamrest.png', replay: 'cutscene_replay_cs-gate-seal-dreamrest',
      caption: 'You step through the Dreamrest Gate. Behind you, stone grinds on stone, and the gate seals.',
      summary: [
        'Polar players leave through the Dreamrest Gate, not Gatehollow.',
        'One bag. One permit. One small Wildlife in a sling.',
        'You step through the Dreamrest Gate. Stone grinds on stone behind you.',
        'The gate seals. It stays sealed until after the Hall of Fame.'
      ] },
    { clip: 'cs-pilgrim-road-walk.mp4', title: 'The Pilgrim Road Walk', scene: 'road_down_walk', background: 'map_road.png', replay: 'cutscene_replay_cs-pilgrim-road-walk',
      caption: 'The pilgrim road runs straight and steep, south toward Cragfall. One road, one direction, no way back.',
      summary: [
        'The pilgrim road runs straight and steep, south toward Cragfall.',
        'Tall grass on both sides. Wild creatures walk in the open here.',
        'Cragfall first, then Saltquay. One road, one direction, no way back.',
        'Last slope. Salt wind on the air now. The harbor gate at dawn is close.'
      ] },
    { clip: 'cs-cragfall-ahead.mp4', title: 'Cragfall Lies Ahead', scene: 'road_down_walk', background: 'map_road.png', replay: 'cutscene_replay_cs-cragfall-ahead',
      caption: 'Cragfall lies ahead, then Saltquay harbor. The training on this road prepares you for Main Mission 1.',
      summary: [
        'Cragfall lies ahead, then Saltquay harbor.',
        'The training on this road is what prepares you for Main Mission 1.',
        'You walk the pilgrim road south, and the last slope is close.',
        'Salt wind is on the air now. The harbor gate at dawn is close.'
      ] },
    { clip: 'cs-cragfall-above-emberdeep.mp4', title: 'Emberdeep Above', scene: 'prologue_solar', background: 'bg_emberdeep.png', replay: 'cutscene_replay_cs-cragfall-above-emberdeep',
      caption: 'Emberdeep, a dark underground hideout. Hood up, head down. The polar faction hunts Solar down here.',
      summary: [
        'Emberdeep, a dark underground hideout, dusk turning to night.',
        'Solar players hide here from the polar faction. Hood up, head down.',
        'The prologue is Mankind only work, using Crafts. No Bondkin fights.',
        'Your starter Wildlife sleeps in its sling, too young to fight.'
      ] },
    { clip: 'cs-solar-opening-well-mouth.mp4', title: 'The Well Mouth', scene: 'prologue_solar', background: 'bg_emberdeep.png', replay: 'cutscene_replay_cs-solar-opening-well-mouth',
      caption: 'The Well Mouth, the dry stone well behind the fallen shrine.',
      summary: [
        'The Well Mouth, the dry stone well behind the fallen shrine.',
        'Misty daylight, after the Emberdeep opening shot.',
        'Mankind only work. Your starter Wildlife sleeps in its sling.',
        'You carry this part alone. That is the rule down here.'
      ] },
    { clip: 'cs-saltquay-arrival.mp4', title: 'Saltquay at Dawn', scene: 'saltquay_arrival', background: 'bg_harbor.png', replay: 'cutscene_replay_cs-saltquay-arrival',
      caption: 'Saltquay harbor gate, at dawn. Mankind level 5. Gulls, salt air, and the harbor spread out below the gate.',
      summary: [
        'Saltquay harbor gate, at dawn. Mankind level 5.',
        'Gulls, salt air, and the harbor below the gate. You made it.',
        'Your party heals at the gate. Your Wildlife rides out of its sling.',
        'Your arc Bondkin waits somewhere in this town. First, the guild hall.'
      ] },
    { clip: 'cs-guild-hall.mp4', title: 'The Guild Hall', scene: 'saltquay_guild_board_sighting', background: 'bg_harbor.png', replay: 'cutscene_replay_cs-guild-hall',
      caption: 'The guild hall steps. A posted copy of the job board hangs by the door. Main Mission 1 sits there in gold ink.',
      summary: [
        'The guild hall steps. A posted copy of the job board hangs by the door.',
        'Guild Clerk Petra says the posted copy is real. Read the top card.',
        'Main Mission 1. Takedown of Maren Saltwright. Reward: 1,000,000 Cr.',
        'Petra says Maren beat you in the cold open. The full board is inside.'
      ] },
    { clip: 'cs-harefolk-canal-road.mp4', title: 'The Canal Road at Dawn', scene: 'saltquay_arc_meeting_harefolk', background: 'bg_arc_harefolk.png', replay: 'cutscene_replay_cs-harefolk-canal-road',
      caption: 'The canal road at dawn, on the way to the Harefolk arc meeting in Saltquay.',
      summary: [
        'Harefolk only. The arc meeting opens on the canal road at dawn.',
        'Your arc Bondkin waits by the harbor wall, patient as the tide.',
        'The Bondkin says: Walk with me. Fight beside me. Let me lend a hand.',
        'The arc starts here, with you. The Bondkin joins as the arc partner.'
      ] },
    { clip: 'cs-reedbridge-towpath.mp4', title: 'The Reedbridge Towpath', scene: 'saltquay_arc_meeting_harefolk', background: 'bg_arc_harefolk.png', replay: 'cutscene_replay_cs-reedbridge-towpath',
      caption: 'The towpath itself, on the way to the Harefolk arc meeting in Saltquay.',
      summary: [
        'Harefolk only. Second road beat of the arc meeting: the towpath.',
        'The road runs on toward Reedbridge, and the meeting waits at the end.',
        'The Bondkin says: Walk with me. Fight beside me. Let me lend a hand.',
        'The arc starts here, with you. The Bondkin joins as the arc partner.'
      ] },
    { clip: 'cs-reedbridge-town.mp4', title: 'Reedbridge Town', scene: 'saltquay_arc_meeting_harefolk', background: 'bg_arc_harefolk.png', replay: 'cutscene_replay_cs-reedbridge-town',
      caption: 'Reedbridge town at the road end, where the Harefolk arc meeting arrives.',
      summary: [
        'Harefolk only. Arrival beat: Reedbridge town at the road end.',
        'Your arc Bondkin waits by the harbor wall, patient as the tide.',
        'The Bondkin says: Walk with me. Fight beside me. Let me lend a hand.',
        'You say: Then walk with me. The harbor, the road, all of it. Together.'
      ] },
    { clip: 'cs-elf-gate.mp4', title: 'The Elf Gate', scene: 'saltquay_arc_meeting_elf', background: 'bg_harbor.png', replay: 'cutscene_replay_cs-elf-gate',
      caption: 'The Elf arc meeting in Saltquay. The gate stands behind them.',
      summary: [
        'Elf only. The Elf arc meeting: the gate stands behind them.',
        'Saltquay. The harbor gate at dawn. A Bondkin waits by the harbor wall.',
        'The Bondkin says: I have been waiting for the trainer who picked us.',
        'The Elf arc starts here, with you. The Bondkin joins you.'
      ] },
    { clip: 'cs-saltquay-market-square.mp4', title: 'The Market Square', scene: 'saltquay_arc_meeting_elf', background: 'bg_harbor.png', replay: 'cutscene_replay_cs-saltquay-market-square',
      caption: 'Saltquay. The harbor gate at dawn. Gulls, salt air, and a Bondkin waiting by the harbor wall.',
      summary: [
        'Elf only. The market square half of the Elf Wanderer Choice.',
        'Saltquay at dawn. Gulls, salt air, and a Bondkin waiting by the wall.',
        'The Bondkin waits by the harbor wall, like it has been waiting for you.',
        'The Elf arc starts here, with you. The Bondkin joins you.'
      ] },
    { clip: 'cs-sky-galleon-departure.mp4', title: 'The Sky Galleon Departs', scene: 'sky_galleon_departure', background: 'bg_harbor.png', replay: 'cutscene_replay_cs-sky-galleon-departure',
      caption: 'Dawn over Saltquay harbor. The sky dock stands ready at first light, and the Sky Galleon rises from it.',
      summary: [
        'Dawn over Saltquay harbor. The sky dock stands ready at first light.',
        'Pulley rigs, lanterns lit, crates lashed down. The town asleep in mist.',
        'The horns sound. King Malachar Duskspire has given the word.',
        'White and gold sails catch the dawn. The Galleon climbs into the sky.'
      ] }
  ];

  /* Clip file names carried by a scene: its own video, its staging
   * beat videos, and its line videos. A line video beats the scene
   * video for that line only, so both are recorded when present. */
  function cutsceneClipsForScene(scene, lines) {
    var out = [];
    function add(v) {
      if (!v || typeof v !== 'string') { return; }
      var m = /video\/(cs-[a-z0-9-]+\.mp4)$/.exec(v);
      if (m && out.indexOf(m[1]) === -1) { out.push(m[1]); }
    }
    if (scene) {
      add(scene.video);
      var beats = (scene.staging && scene.staging.beats) || [];
      for (var i = 0; i < beats.length; i++) { add(beats[i].video); }
    }
    (lines || []).forEach(function (ln) { if (ln) { add(ln.video); } });
    return out;
  }

  function recordCutsceneSeen(clip, state) {
    if (!clip || !state) { return; }
    try {
      state.flags = state.flags || {};
      var seen = state.flags.cutscenesSeen;
      if (!seen || typeof seen !== 'object') { seen = {}; state.flags.cutscenesSeen = seen; }
      seen[clip] = true;
    } catch (e) {}
  }

  function recordSceneCutscenes(scene, lines, state) {
    var clips = cutsceneClipsForScene(scene, lines);
    for (var i = 0; i < clips.length; i++) { recordCutsceneSeen(clips[i], state); }
    return clips;
  }

  /* Seen clips, in catalog order, for the Grimoire. Unseen clips
   * never appear: a Harefolk player never sees the Elf gate, and a
   * Solar player never sees the Dreamrest seal. */
  function seenCutscenes(state) {
    var seen = (state && state.flags && state.flags.cutscenesSeen) || {};
    var out = [];
    CUTSCENE_LOG.forEach(function (c) { if (seen[c.clip]) { out.push(c); } });
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* Trigger entry point for the overworld. overworld.js calls          */
  /* FED13.story.trigger(name, data) on map events. Unknown triggers    */
  /* return ok false and never throw, so play continues.                */
  /* ------------------------------------------------------------------ */

  var TRIGGER_SCENES = {
    schoolRoadGhoul: 'school_road_ghoul',
    gateSeals: 'road_down_gate',
    roadWalk: 'road_down_walk',
    saltquayArrival: 'saltquay_arrival',
    guildBoardSighting: 'saltquay_guild_board_sighting',
    arcOpening: 'saltquay_arc_meeting',
    monsterBankVisit: 'monster_bank_stop',
    mainMission1: 'job_board_mm1',
    skyGalleonDeparture: 'sky_galleon_departure',
    guildTaxLift: 'guild_tax_lift',
    firstRide: 'first_ride_offer',
    vexhallTrial2: 'vexhall_ledger'
  };

  /* FIX BATCH B3/B4: triggerSceneId resolves a trigger name to its
   * scene id without playing any lines. The overworld chain follower
   * uses it to hand the scene to the engine story screen, which is
   * the one chain runner, instead of firing playScene here and
   * overwriting the shared text box with a second trigger. */
  /* V80 E-07: road gauntlet resume. After a road battle loss the
   * engine ends the chain at the overworld and the player walks
   * back to Saltquay on foot. The walk fires the saltquayArrival
   * trigger, which used to play saltquay_arrival and skip the road
   * battles for good. When the gauntlet was started but not won,
   * the trigger instead returns the first unfinished road scene,
   * so the lost battle is re-presented, healed, with no soft lock:
   * losing it again routes here again. A gauntlet never started,
   * or already won, keeps the plain arrival. The flags are the
   * road onEnter hooks above; saltquayArrived is NOT used here,
   * because the overworld sets it before the trigger fires. */
  function roadResumeSceneId(state) {
    var flags = (state && state.flags) || {};
    if (!flags.roadGauntletStarted || flags.roadGauntletWon) { return null; }
    if (!flags.roadBattle1Won) { return 'road_to_saltquay'; }
    if (!flags.roadBattle2Won) { return 'road_to_saltquay_second'; }
    return 'road_to_saltquay_third';
  }

  function triggerSceneId(name) {
    var resolved = null;
    if (name === 'saltquayArrival') {
      var resume = null;
      try {
        resume = roadResumeSceneId(typeof FED13 !== 'undefined' ? FED13.state : null);
      } catch (e) { resume = null; }
      if (resume) { resolved = resume; }
    }
    if (name === 'vexhallTrial2') { try { var f=(FED13.state&&FED13.state.flags)||{}; resolved = f.trial2Complete ? null : (f.marenLedgerSeen ? 'vexhall_arrival' : 'vexhall_ledger'); } catch(e){} }
    if (!resolved && name !== 'vexhallTrial2') { resolved = TRIGGER_SCENES[name] || null; }
    /* V84 E-31: the trigger fired, so the resolved scene is about
     * to play and its clips count as seen. The scene itself is
     * recorded again by playScene when the runner plays it; the
     * seen set is idempotent, so the double record is harmless. */
    if (resolved) {
      try {
        var st0 = (typeof FED13 !== 'undefined' && FED13.state) || null;
        var sc0 = st0 ? getScene(resolved, st0) : null;
        if (sc0) { recordSceneCutscenes(sc0, sc0.lines || [], st0); }
      } catch (e) {}
    }
    return resolved;
  }

  function trigger(name, data, state, display) {
    var s = state || (FED13.state || newGameState());
    if (data) {
      if (data.bloodline) {
        /* FIX BATCH B4: the overworld passes the bloodline raw
         * ('Elf'), which built saltquay_arc_meeting_Elf, a scene
         * that does not exist. Lowercase it here, so routeTo
         * resolves to the lowercase scene id. */
        var bl = String(data.bloodline).toLowerCase();
        s.starterBloodline = bl;
        s.arcBondkin = NAMES_DRAFT.arcBondkin[bl];
      }
      if (data.level) {
        s.flags.prologueLevel = data.level;
      }
    }
    if (name === 'grimoireOpened') {
      return { ok: true, scene: null, note: 'Grimoire was picked at creation. No cutscene.' };
    }
    var sceneId = TRIGGER_SCENES[name];
    if (name === 'vexhallTrial2') { var f2=s.flags||{}; sceneId = f2.trial2Complete ? null : (f2.marenLedgerSeen ? 'vexhall_arrival' : 'vexhall_ledger'); }
    if (name === 'saltquayArrival') {
      var resume = roadResumeSceneId(s);
      if (resume) { sceneId = resume; }
    }
    if (!sceneId) {
      return { ok: false, error: 'unknown story trigger: ' + name };
    }
    return playScene(sceneId, s, display);
  }

  /* ------------------------------------------------------------------ */
  /* Public API.                                                         */
  /* ------------------------------------------------------------------ */

  FED13.story = {
    version: 'batch1-fixbatch-merged',
    roadDown: ROAD_DOWN,
    gateSealFor: gateSealFor,
    source: 'fed-13-complete-story.md',
    styleGuide: 'fed-13-ds-style-guide.md section 9 and 11D rule 8',
    walletCap: WALLET_CAP,
    mission1Reward: MISSION_1_REWARD,
    coldOpenScriptedLossTurn: COLD_OPEN_SCRIPTED_LOSS_TURN,
    coldOpen: COLD_OPEN,
    prologueArrivalLevel: PROLOGUE_ARRIVAL_LEVEL,
    namesDraft: NAMES_DRAFT,
    bloodlines: BLOODLINES,
    bloodlineById: bloodlineById,
    eggs: EGGS,
    eggById: eggById,
    hatchReveal: hatchReveal,
    ghoulEncounterStaging: GHOUL_ENCOUNTER_STAGING,
    stagingBeat: stagingBeat,
    portraits: PORTRAITS,
    creation: CREATION,
    scenes: SCENES,
    storyOrder: STORY_ORDER,
    mainMission1: MAIN_MISSION_1,
    fx: FX,
    newGameState: newGameState,
    getScene: getScene,
    getSceneLines: getSceneLines,
    resolveNext: resolveNext,
    playScene: playScene,
    start: start,
    trigger: trigger,
    triggerSceneId: triggerSceneId,
    cutsceneLog: CUTSCENE_LOG,
    seenCutscenes: seenCutscenes,
    recordCutsceneSeen: recordCutsceneSeen,
    cutsceneClipsForScene: cutsceneClipsForScene,
    gradeExam: gradeExam,
    examVerdict: examVerdict,
    examQuestionFeedback: examQuestionFeedback,
    choose: choose,
    hooks: HOOKS,
    validate: validate
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = FED13.story;
  }

  /* Overworld fallback name: overworld.js also tries FED13.storyTrigger. */
  FED13.storyTrigger = trigger;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
