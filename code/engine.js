/* FED-13 DS Engine
   Plain JavaScript. No frameworks. No libraries.
   Nintendo DS layout: two 256x192 screens, scaled 2x.
   Top screen: action. Bottom screen: commands and text.
   60 Hz render loop. 16 color friendly palettes.
   All asset paths are relative: assets/<filename>
   Save slot: localStorage key fed13_save_v1
   Story: The Gilded Voice sits above The Thirteen as the 14th. King: King Malachar Duskspire.
   Bank: Monster Bank. Names: Mankind, Bondkin, Wildlife.
   ADV-ROAD (worker A8, 2026-11-24): the road down presentation.
   playRoadDownCinematic chains the Gate seal and Saltquay arrival
   cutscenes over map_gatehollow.png, map_road.png, map_saltquay.png
   and bg_harbor.png. Scratch copy only, build/code untouched.
   Pause menu (X): Party, Bag, Grimoire, Monster Bank, Save, Settings.
   Grimoire: in-game wiki and contact book. Guide form is picked at
   creation: Sword gives a fairy, Staff gives a mystical orb, Shield
   gives the Grimoire itself. Four guide Grimoires: Muse, Grok, the
   Wisp, the Chronicler. Same answers, only the voice differs.
   Staging: staged story scenes draw background plus sprites on the top
   screen, one beat per dialogue line (see FED13.engine.staging).
*/
(function () {
  'use strict';

  var W = 256;
  var H = 192;
  var SCALE = 2; /* V181 integer scale, no moire grain */
  var SAVE_KEY = 'fed13_save_v1';
  var VERSION = '4.0.0-overhaul';
  var BUILD_ITERATION = 'v237';

  /* ---------- Exact 52 Mankind classes, in design file order ---------- */
  var CLASSES = [
    { name: 'Warrior', group: 'Tank', desc: 'Sword, shield, balanced tank.' },
    { name: 'Paladin', group: 'Tank', desc: 'Holy sword, shield, heal.' },
    { name: 'Knight', group: 'Tank', desc: 'Sword, shield, defense.' },
    { name: 'Guardian', group: 'Tank', desc: 'Shield, taunt, protect.' },
    { name: 'Warden', group: 'Tank', desc: 'Shield, nature, protect.' },
    { name: 'Defender', group: 'Tank', desc: 'Shield, heavy defense.' },
    { name: 'Keeper', group: 'Healer and Support', desc: 'Heal, support.' },
    { name: 'White Mage', group: 'Healer and Support', desc: 'Heal, holy magic.' },
    { name: 'Cleric', group: 'Healer and Support', desc: 'Heal, holy magic.' },
    { name: 'Priest', group: 'Healer and Support', desc: 'Heal, buff.' },
    { name: 'Druid', group: 'Healer and Support', desc: 'Heal, nature magic.' },
    { name: 'Bard', group: 'Healer and Support', desc: 'Buff, music, support.' },
    { name: 'Dancer', group: 'Healer and Support', desc: 'Buff, dance, support.' },
    { name: 'Fighter', group: 'Melee', desc: 'Sword, fist, balanced melee.' },
    { name: 'Monk', group: 'Melee', desc: 'Fist, fast, counter.' },
    { name: 'Rogue', group: 'Melee', desc: 'Dagger, steal, fast.' },
    { name: 'Thief', group: 'Melee', desc: 'Dagger, steal, fast.' },
    { name: 'Assassin', group: 'Melee', desc: 'Dagger, crit, stealth.' },
    { name: 'Samurai', group: 'Melee', desc: 'Katana, iaido, crit.' },
    { name: 'Dragoon', group: 'Melee', desc: 'Spear, jump, dragon.' },
    { name: 'Lancer', group: 'Melee', desc: 'Spear, jump, reach.' },
    { name: 'Berserker', group: 'Melee', desc: 'Axe, rage, high damage.' },
    { name: 'Dark Knight', group: 'Melee', desc: 'Sword, dark magic, drain.' },
    { name: 'Mage', group: 'Caster', desc: 'Magic, elemental.' },
    { name: 'Black Mage', group: 'Caster', desc: 'Dark magic, fire, ice, lightning.' },
    { name: 'Red Mage', group: 'Caster', desc: 'Magic and sword, balanced.' },
    { name: 'Blue Mage', group: 'Caster', desc: 'Learn enemy moves.' },
    { name: 'Summoner', group: 'Caster', desc: 'Summon, magic.' },
    { name: 'Necromancer', group: 'Caster', desc: 'Dark magic, undead.' },
    { name: 'Sorcerer', group: 'Caster', desc: 'Magic, raw power.' },
    { name: 'Wizard', group: 'Caster', desc: 'Magic, elemental.' },
    { name: 'Elementalist', group: 'Caster', desc: 'Magic, elements.' },
    { name: 'Time Mage', group: 'Caster', desc: 'Time magic, slow, haste.' },
    { name: 'Geomancer', group: 'Caster', desc: 'Magic, terrain.' },
    { name: 'Scholar', group: 'Caster', desc: 'Magic, books, support.' },
    { name: 'Archer', group: 'Ranged', desc: 'Bow, long range.' },
    { name: 'Hunter', group: 'Ranged', desc: 'Bow, trap, beast.' },
    { name: 'Ranger', group: 'Ranged', desc: 'Bow, nature, trap.' },
    { name: 'Sniper', group: 'Ranged', desc: 'Bow, crit, long range.' },
    { name: 'Gunner', group: 'Ranged', desc: 'Gun, long range.' },
    { name: 'Machinist', group: 'Ranged', desc: 'Gun, tech, gadgets.' },
    { name: 'Engineer', group: 'Ranged', desc: 'Gun, tech, traps.' },
    { name: 'Merchant', group: 'Other', desc: 'Money, trade, support.' },
    { name: 'Gambler', group: 'Other', desc: 'Luck, dice, crit.' },
    { name: 'Freelancer', group: 'Other', desc: 'Any skill, balanced.' },
    { name: 'Adventurer', group: 'Other', desc: 'Explore, balanced.' },
    { name: 'Chef', group: 'Other', desc: 'Cook, buff food.' },
    { name: 'Angler', group: 'Other', desc: 'Fish, support.' },
    { name: 'Miner', group: 'Other', desc: 'Mine, gather.' },
    { name: 'Logger', group: 'Other', desc: 'Chop wood, gather.' },
    { name: 'Gatherer', group: 'Other', desc: 'Harvest, gather.' },
    { name: 'Scavenger', group: 'Other', desc: 'Find items, gather.' }
  ];

  /* ---------- Class picker groups, in design file order ----------
   * Design file groups: Tank (6), Healer and Support (7), Melee (10),
   * Caster (12), Ranged (7), Other (10). Total 52 unique classes.
   * White Mage is listed in the design file under Healer and Support
   * and again under Caster, but it is one class, counted once.
   * Group tabs on the bottom screen, class detail on the top screen.
   * Icons are drawn procedurally, no new asset files needed. */
  var CLASS_GROUPS = [
    { group: 'Tank', short: 'TANK', color: '#e83838', blurb: 'Hold the line. Shield and guard.' },
    { group: 'Healer and Support', short: 'HEAL', color: '#38b838', blurb: 'Heal, buff, and keep the party standing.' },
    { group: 'Melee', short: 'MELEE', color: '#e88038', blurb: 'Close range blades, fists, and spears.' },
    { group: 'Caster', short: 'CAST', color: '#b838e8', blurb: 'Magic, elements, time, and summons.' },
    { group: 'Ranged', short: 'RANGD', color: '#38b8c8', blurb: 'Bows, guns, traps, and tech.' },
    { group: 'Other', short: 'OTHER', color: '#e8c838', blurb: 'Trade, luck, craft, and gather.' }
  ];
  function classGroupIndex(name) {
    for (var i = 0; i < CLASS_GROUPS.length; i++) { if (CLASS_GROUPS[i].group === name) { return i; } }
    return 0;
  }
  function classesInGroup(group) {
    var out = [];
    for (var i = 0; i < CLASSES.length; i++) { if (CLASSES[i].group === group) { out.push(i); } }
    return out;
  }
  var CLASS_ICONS = {
    'Warrior': 'sword', 'Paladin': 'holy', 'Knight': 'shield', 'Guardian': 'shield',
    'Warden': 'leaf', 'Defender': 'shield',
    'Keeper': 'cross', 'White Mage': 'holy', 'Cleric': 'cross', 'Priest': 'cross',
    'Druid': 'leaf', 'Bard': 'music', 'Dancer': 'music',
    'Fighter': 'fist', 'Monk': 'fist', 'Rogue': 'dagger', 'Thief': 'dagger',
    'Assassin': 'dagger', 'Samurai': 'katana', 'Dragoon': 'spear', 'Lancer': 'spear',
    'Berserker': 'axe', 'Dark Knight': 'dark',
    'Mage': 'staff', 'Black Mage': 'fire', 'Red Mage': 'sword', 'Blue Mage': 'book',
    'Summoner': 'star', 'Necromancer': 'skull', 'Sorcerer': 'staff', 'Wizard': 'staff',
    'Elementalist': 'fire', 'Time Mage': 'clock', 'Geomancer': 'mountain', 'Scholar': 'book',
    'Archer': 'bow', 'Hunter': 'bow', 'Ranger': 'bow', 'Sniper': 'bow',
    'Gunner': 'gun', 'Machinist': 'gear', 'Engineer': 'gear',
    'Merchant': 'coin', 'Gambler': 'dice', 'Freelancer': 'star', 'Adventurer': 'compass',
    'Chef': 'pot', 'Angler': 'rod', 'Miner': 'pick', 'Logger': 'axe',
    'Gatherer': 'basket', 'Scavenger': 'sack'
  };
  /* Draw one small class icon in a 16x16 cell, scaled to size.
   * ctx is a 2d canvas context, x/y is the cell top left, color is the
   * group color, ink is the glyph color. All shapes are rects, lines,
   * circles, and triangles, so the icon stays crisp at 2x pixel scale. */
  function drawClassIcon(ctx, cls, x, y, size, color) {
    var icon = CLASS_ICONS[cls.name] || 'star';
    var ink = '#ffffff';
    ctx.save();
    ctx.fillStyle = '#101030';
    ctx.fillRect(x, y, size, size);
    ctx.strokeStyle = color || '#e8c838';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
    ctx.translate(x, y);
    var k = size / 16;
    ctx.scale(k, k);
    ctx.fillStyle = ink;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1;
    function r(a, b, w, h) { ctx.fillRect(a, b, w, h); }
    function tri(x1, y1, x2, y2, x3, y3) {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.closePath(); ctx.fill();
    }
    function circ(cx, cy, rad) { ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.fill(); }
    function line(x1, y1, x2, y2, w) {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineWidth = w || 1; ctx.stroke();
    }
    if (icon === 'sword') { r(7, 1, 2, 8); tri(8, 0, 6, 2, 10, 2); r(4, 9, 8, 2); r(7, 11, 2, 4); }
    else if (icon === 'shield') { ctx.beginPath(); ctx.moveTo(8, 1); ctx.lineTo(14, 3); ctx.lineTo(14, 8); ctx.lineTo(8, 15); ctx.lineTo(2, 8); ctx.lineTo(2, 3); ctx.closePath(); ctx.fill(); r(7, 4, 2, 7); r(5, 6, 6, 2); }
    else if (icon === 'holy') { r(7, 2, 2, 11); r(4, 5, 8, 2); circ(8, 2, 1.5); }
    else if (icon === 'cross') { r(7, 3, 2, 10); r(4, 6, 8, 2); }
    else if (icon === 'leaf') { ctx.beginPath(); ctx.moveTo(8, 1); ctx.lineTo(14, 7); ctx.lineTo(8, 14); ctx.lineTo(2, 7); ctx.closePath(); ctx.fill(); line(8, 3, 8, 13, 1); }
    else if (icon === 'music') { r(5, 3, 1, 9); r(10, 3, 1, 9); circ(4, 12, 2); circ(9, 12, 2); r(5, 3, 6, 1); }
    else if (icon === 'fist') { r(4, 5, 8, 7); r(4, 3, 2, 2); r(7, 3, 2, 2); r(10, 3, 2, 2); r(5, 12, 6, 2); }
    else if (icon === 'dagger') { tri(8, 0, 6, 6, 10, 6); r(7, 6, 2, 5); r(5, 11, 6, 2); r(7, 13, 2, 2); }
    else if (icon === 'katana') { line(2, 13, 13, 3, 2); line(3, 14, 5, 12, 2); r(11, 2, 3, 3); }
    else if (icon === 'spear') { tri(8, 0, 5, 5, 11, 5); r(7, 5, 2, 10); }
    else if (icon === 'axe') { r(3, 2, 8, 4); r(11, 2, 2, 12); r(3, 2, 2, 6); }
    else if (icon === 'dark') { circ(8, 8, 6); ctx.fillStyle = '#101030'; circ(10, 7, 5); ctx.fillStyle = ink; circ(5, 5, 1); circ(11, 11, 1); }
    else if (icon === 'staff') { circ(8, 3, 3); r(7, 6, 2, 9); r(5, 13, 6, 2); }
    else if (icon === 'fire') { tri(8, 1, 13, 10, 3, 10); tri(8, 6, 11, 13, 5, 13); r(7, 13, 2, 2); }
    else if (icon === 'book') { r(3, 3, 10, 11); ctx.fillStyle = '#101030'; r(7, 3, 1, 11); r(4, 5, 2, 7); r(9, 5, 2, 7); }
    else if (icon === 'star') { tri(8, 1, 10, 6, 6, 6); tri(8, 15, 10, 10, 6, 10); r(6, 7, 4, 2); tri(1, 8, 6, 6, 6, 10); tri(15, 8, 10, 6, 10, 10); }
    else if (icon === 'skull') { circ(8, 7, 5); r(5, 10, 6, 4); ctx.fillStyle = '#101030'; circ(6, 7, 1.2); circ(10, 7, 1.2); }
    else if (icon === 'clock') { circ(8, 8, 6); ctx.fillStyle = '#101030'; circ(8, 8, 4.5); ctx.fillStyle = ink; r(7, 4, 2, 4); r(8, 8, 4, 1); }
    else if (icon === 'mountain') { tri(8, 2, 15, 14, 1, 14); ctx.fillStyle = '#101030'; tri(8, 2, 11, 8, 5, 8); }
    else if (icon === 'bow') { ctx.beginPath(); ctx.arc(6, 8, 6, -1.2, 1.2); ctx.stroke(); line(6, 2, 6, 14, 1); line(4, 7, 11, 9, 1); }
    else if (icon === 'gun') { r(2, 5, 11, 3); r(4, 8, 3, 6); r(12, 6, 2, 2); }
    else if (icon === 'gear') { r(5, 2, 6, 12); r(2, 5, 12, 6); circ(8, 8, 3); ctx.fillStyle = '#101030'; circ(8, 8, 1.5); }
    else if (icon === 'coin') { circ(8, 8, 6); ctx.fillStyle = '#101030'; circ(8, 8, 4); ctx.fillStyle = ink; r(7, 5, 2, 6); }
    else if (icon === 'dice') { r(3, 3, 10, 10); ctx.fillStyle = '#101030'; circ(6, 6, 1.2); circ(10, 6, 1.2); circ(8, 8, 1.2); circ(6, 10, 1.2); circ(10, 10, 1.2); }
    else if (icon === 'compass') { circ(8, 8, 6); ctx.fillStyle = '#101030'; circ(8, 8, 4.5); ctx.fillStyle = ink; tri(8, 4, 10, 10, 6, 10); }
    else if (icon === 'pot') { r(4, 5, 8, 8); r(3, 3, 10, 2); r(6, 1, 4, 2); }
    else if (icon === 'rod') { line(3, 13, 12, 3, 1); r(11, 2, 3, 2); line(12, 4, 14, 6, 1); }
    else if (icon === 'pick') { line(4, 2, 12, 2, 2); line(8, 2, 8, 14, 2); tri(4, 2, 2, 5, 5, 4); tri(12, 2, 14, 5, 11, 4); }
    else if (icon === 'basket') { tri(4, 7, 12, 7, 10, 14); ctx.beginPath(); ctx.moveTo(4, 7); ctx.lineTo(12, 7); ctx.lineTo(10, 14); ctx.lineTo(6, 14); ctx.closePath(); ctx.fill(); line(5, 4, 11, 4, 1); line(5, 4, 4, 7, 1); line(11, 4, 12, 7, 1); }
    else if (icon === 'sack') { circ(8, 9, 5); r(6, 2, 4, 4); line(6, 2, 4, 1, 1); line(10, 2, 12, 1, 1); }
    ctx.restore();
  }

  /* ---------- 5 core Bondkin bloodlines ----------
     Showcase portraits live in assets/p_bondkin_<id>.png (96x96 each).
     Arc partner names are the story draft names in story.js NAMES_DRAFT.
     Greetings are the story draft greetings, quoted on the showcase. */
  var BLOODLINES = [
    { id: 'elf', num: '001', name: 'Elf', totem: 'Starwarden', totemTitle: 'guardian of the Elf bloodline', trait: 'Balanced, all special jobs.', reward: 'Starwarden Oath', desc: 'Forest and starlit. Long eared. Totem Spirit Starwarden.', img: 'assets/bl_elf.png', arc: 'Aelindra', line: 'Long eared, forest and starlit. A balanced wanderer, master of all jobs.', greeting: 'The stars have been watching this road a long time, trainer.' },
    { id: 'puffkin', num: '002', name: 'Puffkin', totem: 'Brightpom Sovereign', totemTitle: 'master tinkerer of the Puffkin bloodline', trait: 'Magic, fairy.', reward: 'Brightpom Gear', desc: 'Small, bright, clever. Totem Spirit Brightpom Sovereign.', img: 'assets/bl_puffkin.png', arc: 'Pip', line: 'Small, bright, clever. A master tinkerer from the Tinkerwright Guild.', greeting: 'Oh good, a trainer! I have six ideas and no hands free!' },
    { id: 'elderkin', num: '003', name: 'Elderkin', totem: 'Quiet Flame Sage', totemTitle: 'keeper of the Elderkin bloodline', trait: 'Magic, strong.', reward: 'Quiet Flame Tome', desc: 'Old, calm, deep magic. Totem Spirit Quiet Flame Sage.', img: 'assets/bl_elderkin.png', arc: 'Halden', line: 'Old, calm, deep magic. A quiet sage who keeps the old flame lore.', greeting: 'Quiet now. The harbor listens, and so do I.' },
    { id: 'harefolk', num: '004', name: 'Harefolk', totem: 'Moonhare Matriarch', totemTitle: 'swiftest of the Harefolk bloodline', trait: 'Fighting, fast.', reward: 'Moonhare Flute', desc: 'Swift, sharp, moonlit. Totem Spirit Moonhare Matriarch.', img: 'assets/bl_harefolk.png', arc: 'Marnie', line: 'Swift, sharp, moonlit. Fastest runners of the deep forest.', greeting: 'You walk like prey that never learned to run. I can fix that.' },
    { id: 'drakescale', num: '005', name: 'Drakescale', totem: 'Emberwyrm King', totemTitle: 'strongest of the Drakescale bloodline', trait: 'Dragon, tough.', reward: 'Emberwyrm Horn', desc: 'Scaled, hardy, ember born. Totem Spirit Emberwyrm King.', img: 'assets/bl_drakescale.png', arc: 'Cinder', line: 'Scaled, hardy, ember born. Tough warriors with fire in their blood.', greeting: 'Hmph. Small trainer, loud harbor. Let us see your fire.' }
  ];

  /* ---------- Craft Grimoires (hold Crafts, picked at creation) ---------- */
  var GRIMOIRES = [
    { name: 'Grimoire of Dawn', desc: 'Light Crafts. Healing and guard. For trainers who stand in front.' },
    { name: 'Grimoire of Dusk', desc: 'Shadow Crafts. Dark strikes and drains. For trainers who end fights fast.' },
    { name: 'Grimoire of Stars', desc: 'Star Crafts. Balanced light and fate. Linked to the Starwarden.' },
    { name: 'Grimoire of Tides', desc: 'Water Crafts. Swift strikes and flow. For trainers who keep moving.' }
  ];

  /* ---------- Guide forms: picked at creation, Sword, Staff, Shield ----------
   * The opening choice sets the first guide. Sword gives a fairy, Staff
   * gives a mystical orb, Shield gives the Grimoire itself. The fairy,
   * the orb, and the Grimoire do the same job: the wiki and the contacts.
   * ---------------------------------------------------------------------- */
  var GUIDE_FORMS = [
    { name: 'Sword', guide: 'fairy', desc: 'Attack. Your guide is a fairy.' },
    { name: 'Staff', guide: 'mystical orb', desc: 'Magic. Your guide is a mystical orb.' },
    { name: 'Shield', guide: 'Grimoire itself', desc: 'In between. Your guide is the Grimoire itself.' }
  ];

  /* ---------- Guide Grimoires: the in-game AI wiki and contact book -------
   * Four are offered: Muse, Grok, the Wisp, the Chronicler. All four do
   * the same two jobs only, the wiki and the contacts, and all four give
   * the same answers. Only the voice differs. Switch at any Puffkin shop
   * for 500 Crests, as often as wanted. Contacts and notes carry over.
   * ---------------------------------------------------------------------- */
  var GUIDE_GRIMOIRES = [
    { name: 'Muse', voice: 'Calm, plain, direct.' },
    { name: 'Grok', voice: 'Blunt, quick, dry.' },
    { name: 'Wisp', voice: 'Warm, soft, a guiding light.' },
    { name: 'Chronicler', voice: 'Formal, careful, keeper of records.' }
  ];

  /* Arc Bondkin names, one per starter bloodline (story.js namesDraft). */
  var ARC_BONDKIN_NAMES = {
    elf: 'Aelindra', puffkin: 'Pip', elderkin: 'Halden',
    harefolk: 'Marnie', drakescale: 'Cinder'
  };

  /* Starter Wildlife, from the 3 eggs the kind Wisp dropped. */
  var STARTER_DEFS = {
    whelp: { name: 'Whelp', codex: '002', type: 'Fire', note: 'A small ember cub. Quick to spark, quick to learn.' },
    puk: { name: 'Puk', codex: '104', type: 'Flying and Dragon', note: 'A bright winged whelp. Fast in the air, proud on the ground.' },
    mandragora: { name: 'Mandragora', codex: '029', type: 'Grass', note: 'A root singer. Slow to move, steady to grow.' }
  };

  var PRONOUNS = [
    { id: 'him', label: 'him', he: 'he', him: 'him', his: 'his' },
    { id: 'her', label: 'her', he: 'she', him: 'her', his: 'her' },
    { id: 'they', label: 'they', he: 'they', him: 'them', his: 'their' }
  ];

  /* V9-ART: eggs redrawn from scratch (egg9_*.png), each distinct and
   * matched to what hatches. front is the front-facing hatch reveal
   * sprite: the reveal shows the Wildlife facing the player, never
   * its back. hint is the one-line hatch preview shown at the pick. */
  var EGGS = [
    { id: 'whelp', codex: '002', name: 'Whelp', type: 'Fire', img: 'assets/egg9_whelp.png', cracked: 'assets/egg9_cracked_whelp.png', front: 'assets/b_whelp_front.png', back: 'assets/b_whelp_back.png', hatchColor: '#ff7a2a', hint: 'Hatches a Whelp, Fire. A small ember cub, quick to spark.' },
    { id: 'puk', codex: '104', name: 'Puk', type: 'Flying and Dragon', img: 'assets/egg9_puk.png', cracked: 'assets/egg9_cracked_puk.png', front: 'assets/b_puk_front.png', back: 'assets/b_puk_back.png', hatchColor: '#bfe0ff', hint: 'Hatches a Puk, Flying and Dragon. Fast in the air, proud on the ground.' },
    { id: 'mandragora', codex: '029', name: 'Mandragora', type: 'Grass', img: 'assets/egg9_mandragora.png', cracked: 'assets/egg9_cracked_mandragora.png', front: 'assets/b_mandragora_front.png', back: 'assets/b_mandragora_back.png', hatchColor: '#7ad06a', hint: 'Hatches a Mandragora, Grass. A root singer, slow to move, steady to grow.' }
  ];

  function hatchEggById(id) {
    /* V35-FIXA item 7: match by egg id OR by Wildlife name. The
     * staging resolver and the player profile carry the starter as
     * a name (state.starterWildlife is party[0].name, so Puk or
     * Mandragora), and the old id-only match silently returned the
     * Whelp egg for both. Id callers are unaffected: an id still
     * matches its own row first. */
    var want = String(id || '').toLowerCase();
    for (var i = 0; i < EGGS.length; i++) {
      if (EGGS[i].id === want || EGGS[i].name.toLowerCase() === want) { return EGGS[i]; }
    }
    return EGGS[0];
  }

  var WALLET_CAP = 1000000;

  /* V77 STORAGE: one item type holds at most 1,098 (Pokemon bag 999
   * plus FFTA 99, Git-FED Dec 2 ~23:05 EST). The build has no item
   * gain path (battles only spend), so the clamp is the choke point
   * for every write: loadGame below and the battle1v1 write-back.
   * Starting counts are unchanged: 5 orbs, 2 lurefruit, 3 potions. */
  var ITEM_MAX = 1098;
  function clampItemCount(n) {
    if (typeof n !== 'number' || isNaN(n)) { return 0; }
    return Math.max(0, Math.min(ITEM_MAX, Math.floor(n)));
  }
  function clampBagCounts(b) {
    if (!b) { return; }
    if (typeof b.snareOrbs === 'number') { b.snareOrbs = clampItemCount(b.snareOrbs); }
    if (typeof b.potions === 'number') { b.potions = clampItemCount(b.potions); }
    if (typeof b.lurefruit === 'number') { b.lurefruit = clampItemCount(b.lurefruit); }
  }

  /* ---------- State ---------- */
  function freshState() {
    return {
      version: VERSION,
      trainer: {
        name: '',
        sex: '',           /* girl or boy */
        race: '',          /* Solar or Polar */
        path: '',          /* Rebel, Peacekeeper, Hunter, Peacemaker */
        pronouns: '',      /* him, her, they */
        klass: '',         /* Mankind class, one of the 52 */
        advancedClass: '',
        bloodline: '',     /* Elf, Puffkin, Elderkin, Harefolk, Drakescale */
        totem: '',
        grimoire: '',
        guideForm: '',     /* Sword, Staff, or Shield: fairy, orb, or Grimoire */
        guideGrimoire: '', /* Muse, Grok, the Wisp, or the Chronicler */
        level: 1,
        xp: 0,
        hp: 20,
        maxHp: 20
      },
      party: [],           /* Bondkin and Wildlife partners */
      monsterBank: null,   /* Roster 500, deploy 6, sales. Built by ensureMonsterBank. */
      contacts: [],        /* Grimoire contacts: trainers who wrote their names in */
      wallet: { cr: 0, cap: WALLET_CAP },
      bag: { snareOrbs: 5, potions: 3, lurefruit: 2 }, /* V14: lurefruit is a real bag field now, not a hardcoded 2 at every battle launch. */
      /* V51 TICK: shared world tick record. playerId is minted on first
       * World Tick open and stored here (see code/tick.js). The local
       * wallet is never overwritten from a tick report. */
      tick: { worldDay: 1, lastTickAt: '', nextTickAt: 0, lastReport: [], playerId: '',
        submitted: [], resources: { food: 5, water: 5, wood: 0, stone: 0, hunger: 80, thirst: 80, stamina: 100, weakened: false },
        lastAppliedDay: 0 },
      flags: {},
      location: 'Gatehollow',
      playtimeSec: 0,
      createdAt: ''
    };
  }

  var state = freshState();

  /* ---------- Asset loader (relative paths, missing files fall back) ---------- */
  var imageCache = {};
  function loadImage(path) {
    if (imageCache[path]) { return imageCache[path]; }
    var img = new Image();
    img.src = path;
    img.onerror = function () { img._missing = true; };
    imageCache[path] = img;
    return img;
  }
  function drawImageOrNull(ctx, path, x, y, w, h) {
    var img = loadImage(path);
    if (!img.complete || img.naturalWidth === 0 || img._missing) { return false; }
    if (w && h) { ctx.drawImage(img, x, y, w, h); }
    else { ctx.drawImage(img, x, y); }
    return true;
  }
  function drawStagingSpriteImg(ctx, path, x, y, w, h) {
    /* V39 staging sprite fix: overworld sheets are 128x128, 4x4 frames
     * of 32x32. Drawing the whole sheet scaled to w x h shows 16 tiny
     * figures at once. Crop the front facing standing frame only,
     * column 0, row 0, the same standing frame the cold open uses for
     * Maren through introDrawOwFrame and the creation screen uses
     * through drawCreationSpriteFrame. Any image that is not 128x128
     * (b_*_front 80x80, egg art 64x64, portraits 96x96) draws whole,
     * exactly as before. */
    if (!path) { return false; }
    var img = loadImage(path);
    if (!img.complete || img.naturalWidth === 0 || img._missing) { return false; }
    if (img.naturalWidth === 128 && img.naturalHeight === 128) {
      ctx.drawImage(img, 0, 0, 32, 32, x, y, w, h);
      return true;
    }
    return drawImageOrNull(ctx, path, x, y, w, h);
  }

  /* ---------- ov3 visual overhaul helpers (Phase B) ----------
   * 512x384 ov3 art covers one DS screen when drawn at 0,0,W,H.
   * RGB ov3 files have no alpha channel, so an overlay asset whose
   * surround must disappear is keyed in code, never drawn raw. */
  var _keyedWhiteCache = {};
  function keyedWhiteCanvas(path) {
    /* ov3_title_frame.png is RGB with a solid white center. Key out
     * near-white pixels to transparent so it composites as a frame
     * over the title background instead of painting a white box. */
    if (_keyedWhiteCache[path]) { return _keyedWhiteCache[path]; }
    var img = loadImage(path);
    if (!img.complete || img.naturalWidth === 0 || img._missing) { return null; }
    var c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    var g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    try {
      var d = g.getImageData(0, 0, c.width, c.height);
      var px = d.data;
      for (var i = 0; i < px.length; i += 4) {
        if (px[i] > 240 && px[i + 1] > 240 && px[i + 2] > 240) { px[i + 3] = 0; }
      }
      g.putImageData(d, 0, 0);
    } catch (e) { return null; }
    _keyedWhiteCache[path] = c;
    return c;
  }
  function drawTitleFrame(ctx) {
    var c = keyedWhiteCanvas('assets/ov3_title_frame.png');
    if (c) { ctx.drawImage(c, 0, 0, W, H); }
  }
  function drawScreenBg(ctx, path) {
    /* Full-screen ov3 backdrop. Falls back to the old flat fill. */
    if (!drawImageOrNull(ctx, path, 0, 0, W, H)) { clearScreen(ctx, '#0a0a1e'); }
  }
  function drawBannerOverBg(ctx, path, title, sub) {
    /* drawTopBanner without the clearScreen, so the ov3 backdrop
     * underneath survives. Title and sub sit at the same coords.
     * The sub sits on a dark strip so it stays readable over busy
     * art, which used to wash the faint grey question line out. */
    drawScreenBg(ctx, path);
    /* BANNER-FIX v8: title moved down 4px so the full glyphs show
     * clear of the top edge; the sub strip moves down with it.
     * V22 CREATION BANNER: the title sat tight over the sub, its ink
     * ending 2px above the strip. Title up 2px (y12), so a clear gap
     * sits between the title ink and the strip on every banner. */
    /* V147 D6: dark backing behind the banner title, same idea as
     * the sub strip below. The creation arch art struck through
     * CREATION at the left edge on every step; party, bank and
     * menu banners share this path and read the same or better. */
    ctx.fillStyle = 'rgba(5,5,15,0.85)';
    ctx.fillRect(0, 6, W, 24);
    drawText(ctx, title, 10, 12, '#e8c838', '14px monospace');
    if (sub) {
      /* V58 BATCH 4 (UI-L2): the sub strip used to be 0.62 alpha,
       * so faint stonework showed through behind the sub-line.
       * Fully opaque now; the line stays white on near-black and
       * the 4-line strip below is unchanged. */
      ctx.fillStyle = 'rgba(5,5,15,1)';
      ctx.fillRect(0, 30, W, 16);
      /* BANNER-FIX v8: long subs (deploy, sell) ran off the right
       * edge at 10px. Measure first; shrink to 8px when the sub
       * would not fit, so every sub reads in full. Wording unchanged. */
      /* V151 BANNER: bold sub text. At plain 10px monospace
       * the thin letter stems antialias to grey on the black
       * strip (Party "1 member" read as a grey block behind
       * "memb"); bold stems render white at play scale.
       * V152 BANNER: bold 10px still read grey on the dense
       * "member" stems in the v151 play hour (freeroam eye
       * nit, same grey block). The sub now sets at bold 11px
       * (10px, then 8px, only when it would not fit) and
       * draws twice in place: the second strike saturates
       * the antialiased stem edges to white, the way a
       * Pokemon menu header stays solid at small size. */
      var subFont = 'bold 11px monospace';
      ctx.font = subFont;
      if (ctx.measureText(sub).width > W - 20) { subFont = 'bold 10px monospace'; ctx.font = subFont; }
      if (ctx.measureText(sub).width > W - 20) { subFont = 'bold 8px monospace'; }
      drawText(ctx, sub, 10, 33, '#ffffff', subFont);
      drawText(ctx, sub, 10, 33, '#ffffff', subFont);
    }
  }
  function drawOv3Panel(ctx, x, y, w, h, fill, border) {
    /* ov3_create_panel.png has black outside its rounded frame, not
     * transparency, so it is drawn as the full panel itself, never as
     * an overlay on top of the creation background. */
    if (!drawImageOrNull(ctx, 'assets/ov3_create_panel.png', x, y, w, h)) {
      drawBox(ctx, x, y, w, h, fill, border);
    } else if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    }
  }
  function drawPortraitFrame(ctx, x, y, w, h) {
    /* BUBBLE-FIX: square DS frame, no circular ring art. Gold outer
     * border, dark inner line, gold corner studs. The portrait images
     * are square, so they fill the frame exactly. */
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(x - 2, y - 2, w + 4, 2);
    ctx.fillRect(x - 2, y + h, w + 4, 2);
    ctx.fillRect(x - 2, y - 2, 2, h + 4);
    ctx.fillRect(x + w, y - 2, 2, h + 4);
    ctx.strokeStyle = '#20242a';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(x - 2, y - 2, 4, 4);
    ctx.fillRect(x + w - 2, y - 2, 4, 4);
    ctx.fillRect(x - 2, y + h - 2, 4, 4);
    ctx.fillRect(x + w - 2, y + h - 2, 4, 4);
  }
  function isNightHour() {
    var h = new Date().getHours();
    return h >= 21 || h < 5;
  }

  /* ---------- Canvas setup: two stacked 256x192 screens, scaled 2x ---------- */
  var topCanvas = null, bottomCanvas = null;
  var topCtx = null, bottomCtx = null;
  var rootEl = null;

  function setupCanvases() {
    topCanvas = document.getElementById('topScreen');
    bottomCanvas = document.getElementById('bottomScreen');
    if (!topCanvas || !bottomCanvas) {
      rootEl = document.createElement('div');
      rootEl.id = 'fed13-ds';
      rootEl.style.textAlign = 'center';
      rootEl.style.background = '#0a0a14';
      rootEl.style.padding = '8px';
      rootEl.style.fontFamily = 'monospace';
      topCanvas = document.createElement('canvas');
      topCanvas.id = 'topScreen';
      bottomCanvas = document.createElement('canvas');
      bottomCanvas.id = 'bottomScreen';
      rootEl.appendChild(topCanvas);
      rootEl.appendChild(document.createElement('br'));
      rootEl.appendChild(bottomCanvas);
      document.body.appendChild(rootEl);
    }
    [topCanvas, bottomCanvas].forEach(function (c) {
      c.width = W;
      c.height = H;
      /* V32 SCALE SNAP: on a narrow phone the 448px width shrank to ~370px
       * (1.46x, uneven pixels, tile shimmer). 384px is 1.5x, exactly 3
       * device px per game px at DSF 2, so pixels stay uniform. 2x (512)
       * does not fit a 390px phone. 4:3 fit unchanged (height auto). */
      var cw = (typeof window !== 'undefined' && window.innerWidth && window.innerWidth <= 430) ? 384 : (W * SCALE);
      c.style.width = cw + 'px';
      /* V32 mobile: height follows the rendered width (4:3) instead
       * of a pinned 336px. On a 390px phone max-width shrank the
       * width to ~370px while the height stayed 336px, stretching
       * the 256x192 surface ~21% taller. */
      c.style.height = 'auto';
      c.style.aspectRatio = '4 / 3';
      c.style.maxWidth = '100%';
      c.style.imageRendering = 'pixelated';
      c.style.background = '#000';
      c.style.border = '2px solid #222244';
      c.style.display = 'inline-block';
    });
    /* START FIX: tapping either canvas on the title screen works like
     * START / Enter. Gated to the title screen only, so battle taps
     * (battle1v1 owns its own canvas handlers while it runs) and
     * overworld input are untouched. */
    function onTitleCanvasTap() {
      if (currentScreen === 'title' || currentScreen === 'splash') { press('start'); }
    }
    topCanvas.addEventListener('click', onTitleCanvasTap);
    bottomCanvas.addEventListener('click', onTitleCanvasTap);
    topCtx = topCanvas.getContext('2d');
    bottomCtx = bottomCanvas.getContext('2d');
    topCtx.imageSmoothingEnabled = false;
    bottomCtx.imageSmoothingEnabled = false;
  }

  /* ---------- On-screen controls: D-pad plus A / B / X ---------- */
  function setupControls() {
    var holder = document.getElementById('fed13-controls');
    if (holder) { return; }
    holder = document.createElement('div');
    holder.id = 'fed13-controls';
    holder.style.textAlign = 'center';
    holder.style.marginTop = '8px';
    holder.style.userSelect = 'none';
    var parent = rootEl || document.body;
    parent.appendChild(holder);

    function mkBtn(label, action, w) {
      var b = document.createElement('button');
      b.textContent = label;
      b.setAttribute('data-fed13-btn', action);
      b.style.width = (w || 44) + 'px';
      b.style.height = '44px';
      b.style.margin = '2px';
      b.style.fontSize = '16px';
      b.style.fontFamily = 'monospace';
      b.style.fontWeight = 'bold';
      b.style.cursor = 'pointer';
      /* DS controls: deep navy face, gold border, pale gold label. */
      b.style.background = '#1c2a4a';
      b.style.color = '#ffe9a8';
      b.style.border = '2px solid #d9a441';
      b.style.borderRadius = '4px';
      b.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        press(action);
      });
      holder.appendChild(b);
      return b;
    }
    /* D-pad cluster */
    mkBtn('UP', 'up'); mkBtn('LEFT', 'left'); mkBtn('DOWN', 'down'); mkBtn('RIGHT', 'right');
    mkBtn('A', 'confirm', 56);
    mkBtn('B', 'cancel', 56);
    mkBtn('X', 'menu', 56);
    /* START stands out: gold face, dark navy label. */
    var startBtn = mkBtn('START', 'start', 64);
    startBtn.style.background = '#d9a441';
    startBtn.style.color = '#101030';
  }

  /* ---------- Helpers: drawing ---------- */
  function clearScreen(ctx, color) {
    ctx.fillStyle = color || '#000';
    ctx.fillRect(0, 0, W, H);
  }
  function drawBox(ctx, x, y, w, h, fill, border) {
    ctx.fillStyle = fill || '#fff';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = border || '#101030';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  }
  function drawText(ctx, text, x, y, color, font) {
    ctx.fillStyle = color || '#101030';
    ctx.font = font || '10px monospace';
    ctx.textBaseline = 'top';
    ctx.fillText(text, x, y);
  }
  function wrapLines(ctx, text, maxWidth) {
    var words = String(text).split(' ');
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
  /* DIALOGUE-FIT v9: the box art's cream interior is narrower than the
   * box rect. Light art 512x128, centre profiles: cream x 32-480,
   * y 24-104, drawn at 244x58 from x 6 y 128, so canvas cream is
   * x 15.5-239.6, y 137.1-176.9. The old textX 14 / textW 228 put the
   * first glyph on the left gold frame and full-width lines on the
   * right frame, and 4 lines on a 10px step ran descenders past the
   * cream bottom (10px DejaVu ink runs to y + 11.6). Text now sits
   * inside the cream: left 30, right 234 (portrait text starts at 64),
   * first line top 137, 9px step, so 4 lines end at canvas y 175.6.
   * The dark art's interior is full-bleed, so the same inset fits it.
   * Worker D's v8 "242.9 edge" was the box rect edge, not the cream,
   * which is why his portrait lines measured fine while full-width
   * narration lines still clipped on both sides.
   * V9 STUD FIX (2026-11-25): left 20 was still wrong. The box art's
   * corner stud diamond reaches canvas x 25.5 at y 130.7-139.8 on BOTH
   * arts (its bottom tip sits where line 1's first glyph starts), so
   * the tail page "single flaw anywhere ever." had its first 's'
   * clipped by the stud even though ink minX 20 was inside the cream.
   * The dark art's left frame line also runs to x 18.4 in the text
   * bands. Left 30 clears the diamond tip by 4.5px on every line
   * (top and bottom studs share the 25.5 tip). Right 234 clears the
   * dark art's right ornament, which starts at x 236.7. */
  var DIALOGUE_TEXT_X = 30;       /* no-portrait left edge, canvas px */
  var DIALOGUE_TEXT_PORTRAIT_X = 64;
  var DIALOGUE_TEXT_RIGHT = 234;  /* right edge for every layout */
  var DIALOGUE_TEXT_Y = 9;        /* first line top, relative to box y */
  var DIALOGUE_LINE_STEP = 9;
  var DIALOGUE_MAX_LINES = 4;
  var DIALOGUE_FONT_SIZES = [10, 9, 8];
  var measureCanvas = null;
  function dialogueMeasureCtx() {
    if (!measureCanvas) { measureCanvas = document.createElement('canvas'); }
    return measureCanvas.getContext('2d');
  }
  function dialogueTextW(portrait) {
    return DIALOGUE_TEXT_RIGHT - (portrait ? DIALOGUE_TEXT_PORTRAIT_X : DIALOGUE_TEXT_X);
  }
  /* Largest size (10, 9, 8) whose wrap of text fits 4 lines, plus the
   * wrapped lines at that size. Measured with the real font, on an
   * offscreen context, so the fit never depends on whatever font the
   * last draw left on a screen context (the v8 lesson). */
  function fitDialogueText(text, textW) {
    var mctx = dialogueMeasureCtx();
    var lines = null;
    var px = 8;
    for (var s = 0; s < DIALOGUE_FONT_SIZES.length; s++) {
      mctx.font = DIALOGUE_FONT_SIZES[s] + 'px monospace';
      lines = wrapLines(mctx, text, textW);
      px = DIALOGUE_FONT_SIZES[s];
      if (lines.length <= DIALOGUE_MAX_LINES) { break; }
    }
    return { fontPx: px, lines: lines };
  }
  function hpColor(hp, maxHp) {
    var r = hp / Math.max(1, maxHp);
    if (r > 0.521) { return '#38b838'; }
    if (r > 0.208) { return '#e8c838'; }
    return '#e83838';
  }
  function drawHpBar(ctx, x, y, w, hp, maxHp) {
    ctx.fillStyle = '#101030';
    ctx.fillRect(x - 1, y - 1, w + 2, 8);
    ctx.fillStyle = '#888';
    ctx.fillRect(x, y, w, 6);
    ctx.fillStyle = hpColor(hp, maxHp);
    ctx.fillRect(x, y, Math.round(w * hp / Math.max(1, maxHp)), 6);
  }
  function timeTint() {
    var h = new Date().getHours();
    if (h >= 5 && h < 9) { return 'rgba(40,40,90,0.18)'; }      /* morning */
    if (h >= 9 && h < 15) { return null; }                        /* day */
    if (h >= 15 && h < 18) { return 'rgba(230,120,40,0.12)'; }  /* afternoon */
    if (h >= 18 && h < 21) { return 'rgba(20,20,60,0.30)'; }    /* evening */
    return 'rgba(8,8,32,0.62)';                                /* night, V76 F-01: matches overworld.js PERIOD_TINTS.night */
  }

  /* ---------- Save and load ---------- */
  function saveGame() {
    try {
      state.playtimeSec = state.playtimeSec || 0;
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
      return true;
    } catch (e) { return false; }
  }
  function loadGame() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (!raw) { return null; }
      var data = JSON.parse(raw);
      if (!data || !data.trainer) { return null; }
      state = data;
      /* V23: the wallet cap rose from 999999 to 1000000. A save
       * written under the old cap still carries cap 999999, so
       * raise a stored cap below the new cap on load; the Cr
       * balance itself is untouched. */
      if (state.wallet && typeof state.wallet.cap === 'number' && state.wallet.cap < WALLET_CAP) {
        state.wallet.cap = WALLET_CAP;
      }
      /* V77 STORAGE: an old save carries its bag as stored. Clamp it
       * to the 1,098 per-type cap on load; counts below the cap and
       * the save format itself are untouched. */
      clampBagCounts(state.bag);
      /* V51 TICK: old saves have no state.tick; build it with defaults. */
      ensureTick();
      /* V22 BAG PERSISTENCE: loading replaces the closure state, so
       * the live window.FED13.state reference must move with it.
       * Title Continue called this inner loadGame directly, and the
       * stale FED13.state kept pointing at the pre-load object, so
       * the 1v1 win write-back (bag, party HP and levels) landed on
       * a stale object and saveGame serialized the untouched load:
       * every battle opened with 3 Tonics again. Refresh here, so
       * every load path (title Continue, init, the FED13.loadGame
       * wrapper) keeps the two references on the same object. */
      if (typeof window !== 'undefined' && window.FED13) { window.FED13.state = state; }
      return state;
    } catch (e) { return null; }
  }
  function hasSave() {
    try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; }
  }
  function addCr(amount, isBounty) {
    /* V23: wallet cap is 1000000, so the 1000000 Cr bounty simply
       fills the wallet to its cap. The old bounty exception (cap
       999999 with the bounty allowed one Cr over) is gone: every
       gain, bounty or not, stops at the cap, and no gain lands
       while the wallet is at the cap. isBounty stays a parameter
       so existing callers do not change. */
    if (amount <= 0) { return state.wallet.cr; }
    if (state.wallet.cr >= WALLET_CAP) { return state.wallet.cr; }
    state.wallet.cr = Math.min(WALLET_CAP, state.wallet.cr + amount);
    /* V41 AUDIO: a wallet gain rings the coin sound. */
    try { audioApi.playSfx('coin'); } catch (e) {}
    return state.wallet.cr;
  }
  function spendCr(amount) {
    /* V83 SHOP-FIX: the market shop spends Cr. Mirrors addCr: a
     * non-positive amount or a short wallet spends nothing and
     * returns null, so the caller can show the shortfall; a good
     * spend deducts, rings the coin sound, and returns the new
     * balance. The wallet never goes below 0. */
    if (amount <= 0) { return null; }
    if (state.wallet.cr < amount) { return null; }
    state.wallet.cr -= amount;
    try { audioApi.playSfx('coin'); } catch (e) {}
    return state.wallet.cr;
  }
  function setFlag(name, value) { state.flags[name] = (value === undefined) ? true : value; }
  function getFlag(name) { return !!state.flags[name]; }

  /* ---------- Typewriter text engine ---------- */
  var textBox = {
    active: false,
    lines: [],
    portrait: null,
    speaker: null,
    lineIndex: 0,
    charsShown: 0,
    done: false,
    onDone: null,
    fontPx: 10,        /* DIALOGUE-FIT v9: size showText fitted for this call */
    speed: 2,          /* chars per frame at 60 Hz, slow DS text */
    timer: 0,
    speedSetting: 'slow',
    /* V84 F-84-01: the screen that opened this box. setScreen clears
     * a box whose owner screen is gone, so a stale box can never
     * swallow the A button for the session. V84 F-84-02: oneTap
     * boxes (shop receipts) dismiss whole on one A tap. */
    screen: null,
    oneTap: false
  };
  function textSpeedChars() {
    /* V44: 'instant' is a real 4th option now. 9999 chars a frame
     * is the whole line at once, which is what the old "Awhile"
     * description promised but no option delivered. */
    if (textBox.speedSetting === 'instant') { return 9999; }
    if (textBox.speedSetting === 'fast') { return 4; }
    if (textBox.speedSetting === 'normal') { return 3; }
    return 2;
  }
  function showText(lines, portrait, onDone, speaker, opts) {
    if (typeof lines === 'string') { lines = [lines]; }
    /* DIALOGUE-FIT v9: fit every line to the cream before it is shown.
     * Each line is measured at the real text width (portrait or not)
     * and shrunk 10 to 9 to 8px until it wraps to 4 lines. A line
     * still longer than 4 visual lines at 8px is split into 4-line
     * pages, one textBox line per page, so no tail is ever silently
     * dropped by the draw cap (the old code showed the first 4 wrapped
     * lines and threw the rest away: the tail of the 194-char creation
     * narration and the 212-char Petra opener never displayed). A page
     * types out like any other line: A finishes it, A again turns the
     * page. Short lines are untouched: one page at 10px. Every page
     * draws at the call's single fitted size, so the wrap on screen is
     * the wrap that was fitted. */
    var textW = dialogueTextW(!!portrait);
    var fitPx = 10;
    var perLine = [];
    for (var li = 0; li < lines.length; li++) {
      var fit0 = fitDialogueText(lines[li] || '', textW);
      perLine.push(fit0);
      if (fit0.fontPx < fitPx) { fitPx = fit0.fontPx; }
    }
    var expanded = [];
    for (var k = 0; k < lines.length; k++) {
      var fl = perLine[k].lines;
      if (perLine[k].fontPx !== fitPx) {
        var mctx = dialogueMeasureCtx();
        mctx.font = fitPx + 'px monospace';
        fl = wrapLines(mctx, lines[k] || '', textW);
      }
      if (fl.length <= DIALOGUE_MAX_LINES) {
        expanded.push(lines[k]);
      } else {
        for (var p = 0; p < fl.length; p += DIALOGUE_MAX_LINES) {
          expanded.push(fl.slice(p, p + DIALOGUE_MAX_LINES).join(' '));
        }
      }
    }
    textBox.lines = expanded.length ? expanded : lines.slice();
    textBox.fontPx = fitPx;
    textBox.portrait = portrait || null;
    textBox.speaker = speaker || null;
    textBox.lineIndex = 0;
    textBox.charsShown = 0;
    textBox.done = false;
    textBox.active = true;
    textBox.onDone = (typeof onDone === 'function') ? onDone : null;
    textBox.timer = 0;
    textBox.pauseFrames = 0;
    /* V84 F-84-01: record the owning screen so setScreen can tell a
     * live box from a stale one. V84 F-84-02: opts.oneTap marks a
     * box that dismisses whole on one A tap (shop receipts). */
    textBox.screen = currentScreen;
    textBox.oneTap = !!(opts && opts.oneTap);
  }
  /* V84 F-84-01: drop a text box without firing its onDone. The
   * callback belongs to the departed screen (an intro next() or a
   * cutscene cb must never run after the screen moved on). */
  function clearTextBox() {
    textBox.active = false;
    textBox.done = true;
    textBox.lines = [];
    textBox.lineIndex = 0;
    textBox.charsShown = 0;
    textBox.onDone = null;
    textBox.screen = null;
    textBox.oneTap = false;
  }
  function textAdvance() {
    if (!textBox.active) { return false; }
    /* V84 F-84-02: a oneTap box (shop receipt) dismisses whole on
     * one A tap, whatever the typewriter state, so the drain is
     * deterministic instead of timing-dependent. */
    if (textBox.oneTap) {
      textBox.active = false;
      textBox.done = true;
      var cb1 = textBox.onDone;
      textBox.onDone = null;
      textBox.screen = null;
      textBox.oneTap = false;
      if (cb1) { cb1(); }
      return true;
    }
    var full = textBox.lines[textBox.lineIndex] || '';
    if (textBox.charsShown < full.length) {
      textBox.charsShown = full.length; /* A while typing: finish the line */
      return true;
    }
    textBox.lineIndex++;
    textBox.charsShown = 0;
    if (textBox.lineIndex >= textBox.lines.length) {
      textBox.active = false;
      textBox.done = true;
      var cb = textBox.onDone;
      textBox.onDone = null;
      textBox.screen = null;
      textBox.oneTap = false;
      if (cb) { cb(); }
    }
    return true;
  }
  function textUpdate() {
    if (!textBox.active) { return; }
    if (textBox.pauseFrames > 0) { textBox.pauseFrames--; return; }
    var full = textBox.lines[textBox.lineIndex] || '';
    if (textBox.charsShown < full.length) {
      textBox.charsShown = Math.min(full.length, textBox.charsShown + textSpeedChars());
      /* V43: punctuation breathes. A comma holds 2 frames, a full
       * stop or exclamation holds 5, like a DS narrator pausing. */
      var last = full.charAt(textBox.charsShown - 1);
      if (last === ',' || last === ';' || last === ':') { textBox.pauseFrames = 2; }
      else if (last === '.' || last === '!' || last === '?' || last === '...') { textBox.pauseFrames = 5; }
    }
  }
  /* V16 IDENTITY COLORS: the color code lives in the sprite art
   * (gold Mankind, blue Bondkin, green Wildlife, red/black Thirteen,
   * white angel and 7 Hidden). Dialogue name tags now carry it too:
   * Maren reads Thirteen red on black, the trainer reads Mankind
   * gold, Bondkin names read blue, Wildlife names read green. Anyone
   * not named here is a person of the towns, so Mankind gold is the
   * default. Grid dialogue has its own copy in grid.js. Data colors
   * and grid rings are untouched. */
  var IDENTITY_BONDKIN_NAMES = ['aelindra', 'pip', 'halden', 'marnie', 'cinder',
    'elf', 'harefolk', 'drakescale', 'puffkin', 'elderkin']; /* V149: the five Bondkin bloodline names read blue too, not Mankind gold. */
  var IDENTITY_WILDLIFE_NAMES = ['whelp', 'puk', 'mandragora', 'ghoul', 'slime', 'goblin', 'wisp'];
  function identityTagColors(speakerName) {
    var n = String(speakerName || '').toLowerCase();
    if (n.indexOf('maren') !== -1) { return { bg: '#2a0a0a', border: '#e84a3a', ink: '#ff6a5a' }; }
    if (n.indexOf('angel') !== -1 || n.indexOf('hidden') !== -1) { return { bg: '#23232e', border: '#ffffff', ink: '#ffffff' }; }
    for (var bi = 0; bi < IDENTITY_BONDKIN_NAMES.length; bi++) {
      if (n.indexOf(IDENTITY_BONDKIN_NAMES[bi]) !== -1) { return { bg: '#12203a', border: '#3a7ae8', ink: '#8ab4f8' }; }
    }
    for (var wi = 0; wi < IDENTITY_WILDLIFE_NAMES.length; wi++) {
      if (n.indexOf(IDENTITY_WILDLIFE_NAMES[wi]) !== -1) { return { bg: '#14260f', border: '#7ec850', ink: '#9ad86a' }; }
    }
    return { bg: '#1c2c4e', border: '#e8c838', ink: '#ffe98a' };
  }
  function drawTextBox(ctx, darkOpt) {
    if (!textBox.active) { return; }
    var x = 6, y = 128, w = W - 12, h = 58;
    /* Night (21:00 to 05:00) and cutscene boxes use the dark art.
     * Every other box uses the light art. Either falls back to the
     * old procedural box when its file is missing. */
    var dark = (darkOpt === true) || (darkOpt !== false && isNightHour());
    var boxOk = false;
    if (dark) {
      boxOk = drawImageOrNull(ctx, 'assets/ov3_dialog_box_dark.png', x, y, w, h);
    } else {
      boxOk = drawImageOrNull(ctx, 'assets/ov3_dialog_box.png', x, y, w, h);
    }
    if (!boxOk) { drawBox(ctx, x, y, w, h, dark ? '#10131a' : '#ffffff', '#101030'); }
    var ink = dark ? '#f8f0c8' : '#101030';
    /* Speaker name tag above the box, from the speakerName the story
     * line already carries. Cutscene lines carry the name only as a
     * "Name: " prefix in the text, so that prefix is the fallback. */
    var speaker = textBox.speaker;
    var full0 = textBox.lines[textBox.lineIndex] || '';
    if (!speaker) {
      var m = full0.match(/^([A-Za-z][A-Za-z .'\-]{1,30}): /);
      if (m) { speaker = m[1]; }
    }
    if (speaker) {
      /* NAME-TAG-FIX v8-grid-pill: the ov3_name_tag.png art is a small
       * pill floating in the middle of a 128x32 canvas (opaque x 42-84,
       * y 7-25), so stretching it to the tag rect put the pill on top
       * of the middle of a long name ("Guild Clerk Petra") while the
       * ends hung off it. Draw a procedural pill sized to the measured
       * name instead, so the pill always sits behind the whole name.
       * Text is drawn with an explicit middle baseline, centred in
       * the pill. */
      ctx.save();
      ctx.font = '9px monospace';
      var tagW = Math.min(W - 12, Math.ceil(ctx.measureText(speaker).width) + 16);
      var tagH = 16;
      var tagY = y - tagH - 2;
      if (tagY >= 0) {
        /* V16 IDENTITY COLORS: the tag pill takes the speaker's
         * identity colors instead of one uniform pill for all. */
        var tagColors = identityTagColors(speaker);
        ctx.fillStyle = tagColors.bg;
        ctx.fillRect(x, tagY, tagW, tagH);
        ctx.strokeStyle = tagColors.border;
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, tagY + 0.5, tagW - 1, tagH - 1);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = tagColors.ink;
        ctx.fillText(speaker, x + tagW / 2, tagY + tagH / 2 + 1);
      }
      ctx.restore();
    }
    /* DIALOGUE-FIT v9: text sits inside the cream, not the box rect:
     * left 30, right 234; portrait text starts at 64. The old x + 8 /
     * w - 16 (14 / 228) put the first glyph on the left gold frame and
     * full-width lines on the right frame. V9 STUD FIX: left 30 clears
     * the corner stud diamond (right tip x 25.5, both arts). */
    var textX = DIALOGUE_TEXT_X;
    var textW = DIALOGUE_TEXT_RIGHT - DIALOGUE_TEXT_X;
    if (textBox.portrait) {
      var ok = drawImageOrNull(ctx, textBox.portrait, x + 6, y + 6, 44, 44);
      if (!ok) {
        ctx.fillStyle = '#c8c8f0';
        ctx.fillRect(x + 6, y + 6, 44, 44);
        drawText(ctx, '?', x + 22, y + 18, '#101030', '16px monospace');
      }
      drawPortraitFrame(ctx, x + 6, y + 6, 44, 44);
      textX = DIALOGUE_TEXT_PORTRAIT_X;
      textW = DIALOGUE_TEXT_RIGHT - DIALOGUE_TEXT_PORTRAIT_X;
    }
    var full = textBox.lines[textBox.lineIndex] || '';
    var shown = full.slice(0, textBox.charsShown);
    /* DIALOGUE-FIX v8: measure with the font that is actually drawn.
     * wrapLines used to run before ctx.font was set to 10px, so it
     * measured with whatever font the previous draw left on this
     * context and wrapped lines wider than the box, clipping the
     * last words at the right edge. DIALOGUE-FIT v9: the size comes
     * from showText (textBox.fontPx), so the wrap on screen is the
     * wrap that was fitted, and a 4th line is allowed so a long
     * line is never silently dropped. */
    var fontPx = textBox.fontPx || 10;
    var font = fontPx + 'px monospace';
    ctx.font = font;
    var wrapped = wrapLines(ctx, shown, textW);
    /* DIALOGUE-LAYOUT-FIX v8-grid-pill: the box art's cream interior
     * is canvas y 137-177 (the art is 512x128 drawn at 244x58, cream
     * y 20-108). DIALOGUE-FIT v9: a 9px step (tops 137, 146, 155, 164)
     * keeps 4 lines of 10px ink (bottom 175.6) inside the cream; the
     * old 10px step put line 4 at 167-179, its descenders cut by the
     * bottom frame. */
    for (var i = 0; i < wrapped.length && i < DIALOGUE_MAX_LINES; i++) {
      drawText(ctx, wrapped[i], textX, y + DIALOGUE_TEXT_Y + i * DIALOGUE_LINE_STEP, ink, font);
    }
    /* V43: a soft blinking caret rides the typing edge while text
     * is still coming out, so the eye follows the typewriter. */
    if (textBox.charsShown < full.length && wrapped.length > 0) {
      var caretLine = wrapped[wrapped.length - 1] || '';
      ctx.save();
      ctx.globalAlpha = 0.55 + 0.45 * Math.sin(Date.now() / 180);
      ctx.fillStyle = ink;
      var caretW = ctx.measureText(caretLine).width;
      ctx.fillRect(textX + caretW + 2, y + DIALOGUE_TEXT_Y + (wrapped.length - 1) * DIALOGUE_LINE_STEP - 1, 5, 9);
      ctx.restore();
    }
    /* Continue prompt when the line is complete: smooth fade and a
     * gentle bob instead of a hard 400 ms on/off blink. */
    if (textBox.charsShown >= full.length) {
      var bobY = Math.sin(Date.now() / 260) * 2;
      ctx.save();
      ctx.globalAlpha = 0.55 + 0.45 * Math.sin(Date.now() / 260);
      var ax = x + w - 18, ay = y + h - 16 + bobY;
      if (!drawImageOrNull(ctx, 'assets/ov3_dialog_arrow.png', ax, ay, 12, 12)) {
        ctx.fillStyle = '#101030';
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(ax + 8, ay);
        ctx.lineTo(ax + 4, ay + 6);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }
  function drawTextBoxTop(ctx) {
    /* Portrait on the top screen while text runs, DS style. */
    if (!textBox.active || !textBox.portrait) { return; }
    drawImageOrNull(ctx, textBox.portrait, 8, 8, 48, 48);
    drawPortraitFrame(ctx, 8, 8, 48, 48);
  }

  /* ---------- Story staging: one framed beat on the top screen ------- */
  /* A staged story scene (see FED13.story.ghoulEncounterStaging) names
   * one beat per dialogue line: a background plus sprites placed on the
   * 256x192 top screen. showDialogue picks the beat from line.beat and
   * the cutscene screen draws it. The bag has no image file, so it is
   * drawn procedurally. A missing sprite draws a labeled block, never
   * a blank screen and never a stop. FX reuse FED13.story.fx when the
   * story module is loaded, and are skipped when it is not. */
  var stagingState = null; /* { beats, beat, lineBeats } */
  function setStaging(beats, beat) {
    stagingState = { beats: beats || [], beat: (typeof beat === 'number') ? beat : 0, lineBeats: null };
  }
  function clearStaging() {
    stagingState = null;
    stagingAnim.key = null;
    stagingAnim.prevFrame = null;
    stagingAnim.prevAt = 0;
    stagingAnim.fade = 1;
  }
  function currentStagingBeat() {
    if (!stagingState || !stagingState.beats || stagingState.beats.length === 0) { return null; }
    var idx = stagingState.beat || 0;
    if (stagingState.lineBeats && textBox.active) {
      var li = Math.min(textBox.lineIndex, stagingState.lineBeats.length - 1);
      idx = stagingState.lineBeats[li];
    }
    idx = Math.max(0, Math.min(stagingState.beats.length - 1, idx || 0));
    return stagingState.beats[idx];
  }
  function drawBagImage(ctx, x, y, w, h) {
    /* Wisp's bag: v13 generated bag_wisp.png art, drawn in place of
     * the old procedural cloth bag. */
    drawImageOrNull(ctx, 'assets/bag_wisp.png', x, y, w || 40, h || 32);
  }
  /* ---------- Cutscene top screen motion (W9 v11) ----------
   * Git-FED played it and said the cutscene top screen is just kind
   * of like an image. So the staged frame now moves on every line:
   * the background slowly pans across its art (source rect pan, the
   * same trick drawCoverOrNull uses on the title), sprites bob and
   * drift or walk between their marks, clouds drift over outdoor
   * scenes, dust motes float in the hall, water shimmers on harbor
   * art, lamp light flickers indoors, and a beat change crossfades
   * over 600 ms instead of hard cutting. Everything runs off the
   * rAF clock t the main loop already passes in, so the motion is
   * continuous while dialogue types and advances, and it costs no
   * per-frame allocations: the cloud, mote and spark tables below
   * are built once at load, and every effect is fillRects and
   * ellipses. No audio. The Ghoul beats are flagged still in
   * story.js, so the mountain road monster pop-up (small ow_ghoul
   * stepping in, then the big b_ghoul_front looming) is untouched:
   * only the pan, the crossfade, the smoke FX and the light move
   * around it. Sprite motion fields a beat may carry: still (no
   * positional motion), drift (px, sine sway), bob (px, vertical),
   * walk {from, to, dur} (ping-pong along x). A beat may carry
   * motion {pan, mood}; mood is outdoor, hall, water or glow, and
   * the engine also derives it from the background filename, so
   * beats without a motion field still move. */
  var CUTSCENE_CLOUDS = [
    { x: 10, y: 26, v: 0.004, s: 1.0, a: 0.16 }, { x: 120, y: 14, v: 0.003, s: 0.7, a: 0.12 },
    { x: 200, y: 34, v: 0.005, s: 1.2, a: 0.18 }, { x: 70, y: 44, v: 0.0025, s: 0.6, a: 0.10 },
    { x: 160, y: 20, v: 0.0035, s: 0.85, a: 0.14 }, { x: 40, y: 52, v: 0.002, s: 1.35, a: 0.09 },
    { x: 230, y: 48, v: 0.0045, s: 0.55, a: 0.13 }, { x: 90, y: 10, v: 0.0028, s: 0.9, a: 0.11 }
  ];
  var CUTSCENE_MOTES = [];
  var CUTSCENE_SPARKS = [];
  (function () {
    var i, seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (i = 0; i < 12; i++) { CUTSCENE_MOTES.push({ x: Math.floor(rnd() * 256), y: Math.floor(rnd() * 192), ph: rnd() * 6.28, s: 1 + Math.floor(rnd() * 2) }); }
    for (i = 0; i < 8; i++) { CUTSCENE_SPARKS.push({ x: Math.floor(rnd() * 256), y: Math.floor(rnd() * 192), ph: rnd() * 6.28 }); }
  })();
  var stagingAnim = { key: null, start: 0, prevFrame: null, prevElapsed: 0, prevAt: 0, prevCanvas: null, lastT: 0, panX: 0, panY: 0, fade: 1, mood: 'outdoor', focusX: 0.5, focusY: 0.5 };
  /* V33 CUTSCENE CAMERA: one shared camera/FX layer for every story
   * cutscene, beside stagingAnim. No scene gets its own camera.
   * Zoom is a source-window scale in drawStagingBg (no canvas scale,
   * so text and sprites stay sharp). Shake is a translate applied
   * around drawStagingFrame, never baked into the crossfade snapshot.
   * Holds are timestamps only, never blocking waits. */
  var cutsceneCam = { zoom: 1, zoomFrom: 1, zoomTarget: 1, zoomStart: 0, zoomDur: 0, shakeAt: 0, shakeDur: 0, shakeMag: 0, flashAt: 0, flashDur: 0, flashColor: '#ffffff', fadeVal: 0, fadeTarget: 0, fadeRate: 0.002, letterbox: 0, letterboxFrom: 0, letterboxTarget: 0, letterboxAt: 0, holdUntil: 0, cardTitle: null, cardSub: null, cardUntil: 0, lastT: 0 };
  function cutsceneEaseOutCubic(p) { p = Math.max(0, Math.min(1, p)); return 1 - Math.pow(1 - p, 3); }
  function cutsceneEaseInOutCubic(p) { p = Math.max(0, Math.min(1, p)); return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
  function cutsceneEaseOutBack(p) { p = Math.max(0, Math.min(1, p)); var c = 1.70158; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); }
  function cutsceneEaseInCubic(p) { p = Math.max(0, Math.min(1, p)); return p * p * p; }
  function cutsceneSmooth(p) { p = Math.max(0, Math.min(1, p)); return p * p * (3 - 2 * p); }
  function cutsceneClamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  /* V43 2D: menu selection motion clock. drawMenuList has no t param,
   * so selection changes are stamped here and the slide/pulse reads them. */
  var menuSelAnim = { sel: -1, at: 0 };
  var eggSelAnim = { sel: -1, at: 0 };
  var creationSelAnim = { sel: -1, at: 0 };
  var videoBlendAt = 0; /* timestamp the video first drew, for the PNG crossfade */
  function cutsceneCamReset() {
    cutsceneCam.zoom = 1; cutsceneCam.zoomFrom = 1; cutsceneCam.zoomTarget = 1; cutsceneCam.zoomDur = 0;
    cutsceneCam.shakeDur = 0; cutsceneCam.flashDur = 0; cutsceneCam.fadeTarget = 0;
    cutsceneCam.letterboxTarget = 0; cutsceneCam.holdUntil = 0; cutsceneCam.cardTitle = null; cutsceneCam.cardSub = null; cutsceneCam.cardUntil = 0;
  }
  function cutsceneZoomTo(target, durMs) {
    cutsceneCam.zoomFrom = cutsceneCurrentZoom(Date.now());
    cutsceneCam.zoomTarget = Math.max(0.75, Math.min(1.45, target || 1));
    cutsceneCam.zoomStart = Date.now();
    cutsceneCam.zoomDur = durMs || 500;
  }
  function cutsceneCurrentZoom(now) {
    if (!cutsceneCam.zoomDur) { return cutsceneCam.zoomTarget; }
    var p = (now - cutsceneCam.zoomStart) / cutsceneCam.zoomDur;
    if (p >= 1) { cutsceneCam.zoom = cutsceneCam.zoomTarget; cutsceneCam.zoomDur = 0; return cutsceneCam.zoomTarget; }
    return cutsceneCam.zoomFrom + (cutsceneCam.zoomTarget - cutsceneCam.zoomFrom) * cutsceneEaseInOutCubic(p);
  }
  function cutsceneShake(mag, durMs) {
    cutsceneCam.shakeAt = Date.now(); cutsceneCam.shakeDur = durMs || 260; cutsceneCam.shakeMag = mag || 3;
  }
  function cutsceneShakeOffset(now) {
    var ms = now - cutsceneCam.shakeAt;
    if (!cutsceneCam.shakeDur || ms < 0 || ms >= cutsceneCam.shakeDur) { return { x: 0, y: 0, rot: 0 }; }
    var p = ms / cutsceneCam.shakeDur;
    var amp = cutsceneCam.shakeMag * (1 - p) * (1 - p);
    var x = amp * (Math.sin(ms * 0.11) + 0.5 * Math.sin(ms * 0.23 + 1.3));
    var y = amp * (Math.cos(ms * 0.09) + 0.5 * Math.sin(ms * 0.19 + 0.6));
    return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, rot: amp * 0.004 * Math.sin(ms * 0.13) };
  }
  function cutsceneFlash(color, durMs) {
    cutsceneCam.flashAt = Date.now(); cutsceneCam.flashDur = durMs || 200; cutsceneCam.flashColor = color || '#ffffff';
  }
  function cutsceneFlashAlpha(now) {
    var ms = now - cutsceneCam.flashAt;
    if (!cutsceneCam.flashDur || ms < 0 || ms >= cutsceneCam.flashDur) { return 0; }
    var p = ms / cutsceneCam.flashDur;
    if (p < 0.18) { return cutsceneEaseOutCubic(p / 0.18); }
    return 1 - cutsceneEaseInOutCubic((p - 0.18) / 0.82);
  }
  function cutsceneFadeTo(target, rate) {
    cutsceneCam.fadeTarget = target ? 1 : 0;
    if (rate) { cutsceneCam.fadeRate = rate; }
  }
  function cutsceneLetterbox(on) {
    cutsceneCam.letterboxFrom = cutsceneCam.letterbox;
    cutsceneCam.letterboxTarget = on ? 1 : 0;
    cutsceneCam.letterboxAt = Date.now();
  }
  function cutsceneLetterboxH(now) {
    var p = Math.min(1, (now - cutsceneCam.letterboxAt) / 380);
    var v = cutsceneCam.letterboxFrom + (cutsceneCam.letterboxTarget - cutsceneCam.letterboxFrom) * cutsceneEaseInOutCubic(p);
    cutsceneCam.letterbox = v;
    return v;
  }
  function cutsceneHold(ms) { cutsceneCam.holdUntil = Date.now() + (ms || 0); cutsceneCam.holdAt = Date.now(); }
  function cutsceneHoldMsLeft() { return Math.max(0, cutsceneCam.holdUntil - Date.now()); }
  function cutsceneHoldBreathe(now) {
    if (!cutsceneCam.holdUntil || now >= cutsceneCam.holdUntil) { return 1; }
    var p = (now - (cutsceneCam.holdAt || now)) / 900;
    return 1 + 0.012 * Math.sin(p * Math.PI * 2);
  }
  function cutsceneShowCard(title, sub, holdMs) {
    cutsceneCam.cardTitle = title || null; cutsceneCam.cardSub = sub || null;
    cutsceneCam.cardAt = Date.now();
    cutsceneCam.cardUntil = Date.now() + (holdMs || 1200);
  }
  function cutsceneCardActive(now) { return !!cutsceneCam.cardTitle && now < cutsceneCam.cardUntil; }
  function cutsceneDrawCard(ctx, now) {
    if (!cutsceneCardActive(now)) { return; }
    var total = Math.max(1, cutsceneCam.cardUntil - (cutsceneCam.cardAt || now));
    var age = now - (cutsceneCam.cardAt || now);
    var fadeIn = cutsceneEaseOutCubic(age / 350);
    var fadeOut = cutsceneEaseInOutCubic(Math.max(0, Math.min(1, (cutsceneCam.cardUntil - now) / 300)));
    var a = Math.min(fadeIn, fadeOut);
    var slide = (1 - cutsceneEaseOutCubic(age / 450)) * 10;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(5,5,15,0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(232,200,56,0.9)';
    ctx.fillRect(128 - 52 * fadeIn, 70 - slide, 104 * fadeIn, 2);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8c838';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(cutsceneCam.cardTitle, 128, 92 - slide);
    if (cutsceneCam.cardSub) {
      ctx.fillStyle = '#ffffff';
      ctx.font = '10px monospace';
      ctx.globalAlpha = a * cutsceneEaseOutCubic(Math.max(0, (age - 150) / 300));
      ctx.fillText(cutsceneCam.cardSub, 128, 110 - slide * 0.5);
    }
    ctx.textAlign = 'left';
    ctx.restore();
  }
  /* Runtime sprite resolution for beat sprite: 'pickedEgg' etc.
   * Resolves from live state at draw time, never hard-coded. */
  function resolveStagingSpriteImg(spr) {
    if (!spr || !spr.sprite) { return spr ? spr.img : null; }
    if (spr.sprite === 'pickedEgg') {
      var egg = hatchEggById((state && state.starterWildlife) || '');
      return egg.img;
    }
    if (spr.sprite === 'hatchedWildlife') {
      var egg2 = hatchEggById((state && state.starterWildlife) || '');
      return egg2.front;
    }
    if (spr.sprite === 'trainer') {
      var tr = (state && state.trainer) || {};
      var sex = (tr.sex === 'girl' || tr.sex === 'boy') ? tr.sex : 'boy';
      var race = String(tr.race || 'Solar').toLowerCase();
      if (race !== 'solar' && race !== 'polar') { race = 'solar'; }
      return 'assets/ow_trainer_' + sex + '_' + race + '.png';
    }
    if (spr.sprite === 'arcBondkin') {
      var bl = String((state && state.trainer && state.trainer.bloodline) || 'Elf').toLowerCase();
      return 'assets/g_' + bl + '.png';
    }
    return spr.img;
  }
  /* Apply one beat camera block. A beat with no camera field returns
   * the camera to normal, so a letterboxed beat does not leak into
   * the next beat. */
  function cutsceneApplyBeatCamera(frame) {
    var cam = frame && frame.camera;
    if (!cam) {
      /* V43: ease back to normal over 600 ms instead of snapping. */
      cutsceneZoomTo(1, 600);
      cutsceneLetterbox(false);
      cutsceneCam.fadeTarget = 0;
      /* V43: a screen-level title card (playCutscene card) survives
       * beat changes until its own hold expires; only clear it then. */
      if (!cutsceneCardActive(Date.now())) { cutsceneCam.cardTitle = null; cutsceneCam.cardSub = null; cutsceneCam.cardUntil = 0; }
      return;
    }
    if (typeof cam.zoom === 'number') { cutsceneZoomTo(cam.zoom, cam.zoomDur || 500); }
    if (cam.shake) { cutsceneShake(cam.shake.mag || 3, cam.shake.dur || 260); }
    if (cam.flash) { cutsceneFlash(cam.flash.color || '#ffffff', cam.flash.dur || 200); }
    if (typeof cam.letterbox === 'boolean') { cutsceneLetterbox(cam.letterbox); }
    if (cam.holdMs) { cutsceneHold(cam.holdMs); }
    if (frame.card) { cutsceneShowCard(frame.card.title, frame.card.sub, frame.card.holdMs || 1200); }
  }
  function cutsceneHash(s) {
    var h = 0;
    s = String(s || '');
    for (var i = 0; i < s.length; i++) { h = ((h * 31) + s.charCodeAt(i)) % 997; }
    return h / 997;
  }
  function cutsceneMood(frame) {
    if (frame && frame.motion && frame.motion.mood) { return frame.motion.mood; }
    var bg = (frame && frame.background) || '';
    if (bg.indexOf('harbor') >= 0) { return 'water'; }
    if (bg.indexOf('hall') >= 0) { return 'hall'; }
    return 'outdoor';
  }
  function cutscenePan(frame, elapsed) {
    /* Slow ping-pong pan, phase seeded by the beat id so each beat
     * drifts a different way. motion.pan picks the axis: left and
     * right bias x, up and down bias y, in holds almost still while
     * the zoom breathes. Values are the source rect offset in px. */
    var ph = cutsceneHash(frame.id || frame.title || frame.background || '') * 6.28;
    var pan = (frame && frame.motion && frame.motion.pan) || '';
    var ax = Math.sin(elapsed / 9000 + ph);
    var ay = Math.sin(elapsed / 13000 + ph * 1.7);
    var px = ax * 18, py = ay * 10;
    if (pan === 'left') { px = -Math.abs(ax) * 18; }
    else if (pan === 'right') { px = Math.abs(ax) * 18; }
    else if (pan === 'up') { py = -Math.abs(ay) * 10; }
    else if (pan === 'down') { py = Math.abs(ay) * 10; }
    else if (pan === 'in') { px *= 0.3; py *= 0.3; }
    stagingAnim.panX = px;
    stagingAnim.panY = py;
    return { x: px, y: py };
  }
  function drawStagingBg(ctx, frame, elapsed) {
    /* V34: a staging beat with a video uses the video frame as the
     * background, full top screen like the PNG below. Any video
     * failure falls through to the PNG. A beat with no video stops
     * whatever clip was playing. */
    if (frame.video) {
      cutsceneVideoShow(frame.video);
      var vidImg = frame.background ? loadImage(frame.background) : null;
      if (vidImg && vidImg.complete && vidImg.naturalWidth > 0 && !vidImg._missing) {
        ctx.drawImage(vidImg, 0, 0, W, H);
      }
      if (drawCutsceneVideoCover(ctx, 0, 0, W, H)) { return; }
      if (vidImg && vidImg.complete && vidImg.naturalWidth > 0 && !vidImg._missing) { return; }
    } else {
      cutsceneVideoClear();
    }
    var img = frame.background ? loadImage(frame.background) : null;
    if (!img || !img.complete || img.naturalWidth === 0 || img._missing) {
      ctx.fillStyle = '#3a7a3a';
      ctx.fillRect(0, 0, W, H);
      return;
    }
    var pan = cutscenePan(frame, elapsed);
    var nw = img.naturalWidth, nh = img.naturalHeight;
    /* V33: zoom is a source-window scale. shot close pushes in,
     * camera.zoom pushes in or pulls back. Focus recenters the
     * window on a beat focus point when one is given. */
    var shotZoom = (frame.shot === 'close') ? 1.22 : 1;
    var breatheZoom = 1 + 0.015 * Math.sin(elapsed / 2400);
    var zoomEff = Math.max(0.75, Math.min(1.45, cutsceneCurrentZoom(Date.now()) * shotZoom * breatheZoom * cutsceneHoldBreathe(Date.now())));
    var win = 0.875 / zoomEff;
    var srcW = nw * win, srcH = nh * win;
    var focus = (frame.camera && frame.camera.focus) || null;
    var txFrac = focus ? (focus.x / 256) : 0.5;
    var tyFrac = focus ? (focus.y / 192) : 0.5;
    stagingAnim.focusX += (txFrac - stagingAnim.focusX) * 0.06;
    stagingAnim.focusY += (tyFrac - stagingAnim.focusY) * 0.06;
    var cxFrac = stagingAnim.focusX;
    var cyFrac = stagingAnim.focusY;
    var srcX = (nw - srcW) * cxFrac + pan.x * (nw / 256) * 0.5;
    var srcY = (nh - srcH) * cyFrac + pan.y * (nh / 192) * 0.5;
    if (srcX < 0) { srcX = 0; }
    if (srcY < 0) { srcY = 0; }
    if (srcX + srcW > nw) { srcX = nw - srcW; }
    if (srcY + srcH > nh) { srcY = nh - srcH; }
    ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, W, H);
  }
  function drawStagingSprite(ctx, spr, i, elapsed) {
    var sx = spr.x || 0, sy = spr.y || 0, sw = spr.w || 48, sh = spr.h || 48;
    var dx = 0, dy = 0;
    var imgPath = resolveStagingSpriteImg(spr);
    /* V33 enter: one-way arrival with ease-out cubic, same curve as
     * battle1v1 tokenAnim. exit slides out after exit.afterMs. */
    if (spr.enter) {
      var ep = cutsceneEaseOutBack(Math.min(1, elapsed / (spr.enter.durMs || 600)));
      var from = spr.enter.from || 'right';
      var startX = sx, startY = sy;
      if (from === 'right') { startX = 256; }
      else if (from === 'left') { startX = -sw; }
      else if (from === 'top') { startY = -sh; }
      else if (from === 'bottom') { startY = 192; }
      sx = startX + ((spr.x || 0) - startX) * ep;
      sy = startY + ((spr.y || 0) - startY) * ep;
    } else if (spr.exit && elapsed > (spr.exit.afterMs || 6000)) {
      var xp = cutsceneEaseInCubic((elapsed - (spr.exit.afterMs || 6000)) / (spr.exit.durMs || 600));
      var to = spr.exit.to || 'right';
      if (to === 'right') { sx = sx + (256 - sx) * xp; }
      else if (to === 'left') { sx = sx - (sx + sw) * xp; }
      else if (to === 'top') { sy = sy - (sy + sh) * xp; }
      else if (to === 'bottom') { sy = sy + (192 - sy) * xp; }
    }
    if (spr.hop) {
      /* V43: one clean hop per beat, not a 300 ms loop. Staggered by
       * sprite index, with a ground shadow that shrinks at the peak. */
      var hopDur = spr.hop.durMs || 420;
      var hopStart = i * 140;
      var hopPh = cutsceneClamp((elapsed - hopStart) / hopDur, 0, 1);
      dy -= Math.sin(hopPh * Math.PI) * (spr.hop.h || 8);
      spr._hopPh = hopPh;
    }
    if (!spr.still) {
      if (spr.walk) {
        var dur = spr.walk.dur || 4000;
        var cyc = (elapsed % (dur * 2)) / (dur * 2);
        var triRaw = (cyc < 0.5) ? (cyc * 2) : (2 - cyc * 2);
        var tri = cutsceneSmooth(triRaw);
        sx = (spr.walk.from || sx) + ((spr.walk.to || sx) - (spr.walk.from || sx)) * tri;
        /* Walk cycle: step bob plus a slight lean into the step. */
        dy -= Math.abs(Math.sin(elapsed / 220 + i)) * 2;
        spr._lean = Math.sin(elapsed / 220 + i) * 0.03;
      } else if (spr.drift) {
        dx = Math.sin(elapsed / 1600 + i * 1.7) * spr.drift;
        dy = Math.cos(elapsed / 1300 + i) * spr.drift * 0.5;
      } else if (spr.bob) {
        dy = Math.sin(elapsed / 700 + i * 2.1) * spr.bob;
        dx = Math.sin(elapsed / 1900 + i * 1.1) * spr.bob * 0.35;
      } else if (sh <= 56) {
        dx = Math.sin(elapsed / 1400 + i * 1.3) * 1.5;
        dy = Math.sin(elapsed / 900 + i) * 2;
      } else {
        /* V43: portraits hold still in place but breathe 0.5 px. */
        dy = Math.sin(elapsed / 1800 + i) * 0.5;
      }
    }
    if (spr.draw === 'bag') {
      drawBagImage(ctx, sx + dx, sy + dy, sw, sh);
      return;
    }
    /* V33 faint: sink and fade over 600 ms from the beat start, the
     * 1v1 faint pattern, for defenders who go down on the loss line. */
    if (spr._hopPh !== undefined && spr._hopPh > 0 && spr._hopPh < 1) {
      var shScale = 1 - 0.35 * Math.sin(spr._hopPh * Math.PI);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(sx + dx + sw / 2, sy + dy + sh - 2, sw * 0.32 * shScale, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (spr.faint) {
      var ff = cutsceneEaseInCubic(Math.min(1, elapsed / 600));
      ctx.save();
      ctx.globalAlpha = 1 - ff;
      ctx.translate(sx + dx + sw / 2, sy + dy + sh);
      ctx.rotate(-0.18 * ff);
      ctx.translate(-(sx + dx + sw / 2), -(sy + dy + sh));
      drawStagingSpriteImg(ctx, imgPath, sx + dx, sy + dy + ff * 15, sw, sh);
      ctx.restore();
      return;
    }
    if (spr._lean) {
      ctx.save();
      ctx.translate(sx + dx + sw / 2, sy + dy + sh);
      ctx.rotate(spr._lean);
      ctx.translate(-(sx + dx + sw / 2), -(sy + dy + sh));
      drawStagingSpriteImg(ctx, imgPath, sx + dx, sy + dy, sw, sh);
      ctx.restore();
    } else {
      drawStagingSpriteImg(ctx, imgPath, sx + dx, sy + dy, sw, sh);
    }
  }
  function drawCutsceneAmbient(ctx, mood, elapsed, frame) {
    var i, a;
    if (mood === 'outdoor') {
      /* Drifting clouds, soft white ellipses over the sky band. */
      for (i = 0; i < CUTSCENE_CLOUDS.length; i++) {
        var cl = CUTSCENE_CLOUDS[i];
        var cx = ((cl.x + elapsed * cl.v) % 340) - 42;
        var cy = cl.y + Math.sin(elapsed / 6000 + i * 1.7) * 2;
        ctx.fillStyle = 'rgba(255,255,255,' + (cl.a || 0.12).toFixed(3) + ')';
        ctx.beginPath(); ctx.ellipse(cx, cy, 26 * cl.s, 7, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(cx + 14, cy + 3, 16 * cl.s, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(cx - 12, cy + 3, 12 * cl.s, 4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,' + ((cl.a || 0.12) * 0.6).toFixed(3) + ')';
        ctx.beginPath(); ctx.ellipse(cx, cy + 5, 22 * cl.s, 3, 0, 0, Math.PI * 2); ctx.fill();
      }
      /* Pollen and leaves drifting down across the scene. */
      for (i = 0; i < CUTSCENE_SPARKS.length; i++) {
        var sp = CUTSCENE_SPARKS[i];
        var sx = sp.x + Math.sin(elapsed / 2000 + sp.ph) * 8;
        var sy = (sp.y + elapsed * (0.004 + (i % 3) * 0.002)) % 192;
        var tw = 0.5 + 0.5 * Math.sin(elapsed / 500 + sp.ph * 3);
        ctx.fillStyle = (i % 3 === 0) ? 'rgba(255,220,140,' + (0.25 + 0.3 * tw).toFixed(3) + ')' : 'rgba(255,250,220,' + (0.25 + 0.3 * tw).toFixed(3) + ')';
        var ps = (i % 3 === 0) ? 3 : 2;
        ctx.save(); ctx.translate(Math.floor(sx), Math.floor(sy)); ctx.rotate(elapsed / 900 + sp.ph);
        ctx.fillRect(-ps / 2, -ps / 2, ps, ps); ctx.restore();
      }
    } else if (mood === 'hall') {
      /* Dust motes in the hall light, slow fall with a sway. */
      for (i = 0; i < CUTSCENE_MOTES.length; i++) {
        var mo = CUTSCENE_MOTES[i];
        var mx = mo.x + Math.sin(elapsed / 2000 + mo.ph) * 5;
        var my = (mo.y + elapsed * 0.008) % 192;
        var mtw = 0.5 + 0.5 * Math.sin(elapsed / 600 + mo.ph * 2);
        ctx.fillStyle = 'rgba(232,200,110,' + (0.15 + 0.35 * mtw).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(Math.floor(mx), Math.floor(my), mo.s, 0, Math.PI * 2); ctx.fill();
        if (mtw > 0.85) { ctx.fillStyle = 'rgba(255,240,200,0.5)'; ctx.fillRect(Math.floor(mx) - 1, Math.floor(my), 3, 1); ctx.fillRect(Math.floor(mx), Math.floor(my) - 1, 1, 3); }
      }
      /* Lamp and torch flicker: two anchored lamp glows that flare
       * out of phase, plus rising embers, over a breathing wash. */
      a = 0.04 + 0.025 * Math.sin(elapsed / 130) + 0.015 * Math.sin(elapsed / 47);
      ctx.fillStyle = 'rgba(255,180,80,' + a.toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
      var lampPos = [[28, 52], [228, 52]];
      for (var li = 0; li < 2; li++) {
        var lf = 0.75 + 0.25 * Math.sin(elapsed / 130 + li * 2.4) * Math.sin(elapsed / 47 + li);
        var lg = ctx.createRadialGradient(lampPos[li][0], lampPos[li][1], 2, lampPos[li][0], lampPos[li][1], 34);
        lg.addColorStop(0, 'rgba(255,200,110,' + (0.22 * lf).toFixed(3) + ')');
        lg.addColorStop(1, 'rgba(255,180,80,0)');
        ctx.fillStyle = lg;
        ctx.fillRect(lampPos[li][0] - 34, lampPos[li][1] - 34, 68, 68);
      }
      for (var ei = 0; ei < 4; ei++) {
        var ex = lampPos[ei % 2][0] + Math.sin(elapsed / 700 + ei * 2) * 4;
        var ey = lampPos[ei % 2][1] - ((elapsed / 14 + ei * 23) % 34);
        ctx.fillStyle = 'rgba(255,190,90,' + (0.5 * (1 - ((elapsed / 14 + ei * 23) % 34) / 34)).toFixed(3) + ')';
        ctx.fillRect(Math.floor(ex), Math.floor(ey), 1, 1);
      }
    } else if (mood === 'water') {
      /* Water shimmer: sine-wave light lines that roll, not stripes. */
      for (i = 0; i < 4; i++) {
        a = 0.06 + 0.06 * Math.sin(elapsed / 700 + i * 2.1);
        ctx.strokeStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (var wx2 = 0; wx2 <= W; wx2 += 8) {
          var wy2 = 136 + i * 13 + Math.sin(wx2 / 26 + elapsed / 800 + i * 1.9) * 3;
          if (wx2 === 0) { ctx.moveTo(wx2, wy2); } else { ctx.lineTo(wx2, wy2); }
        }
        ctx.stroke();
      }
      for (i = 0; i < CUTSCENE_SPARKS.length; i++) {
        var wp = CUTSCENE_SPARKS[i];
        var wx = (wp.x + elapsed * 0.01) % 256;
        var wtw = 0.5 + 0.5 * Math.sin(elapsed / 450 + wp.ph * 2);
        ctx.fillStyle = 'rgba(255,255,255,' + (0.12 + 0.3 * wtw).toFixed(3) + ')';
        ctx.fillRect(Math.floor(wx), 150 + (i % 3) * 10, 3, 1);
      }
    }
    if (mood === 'gulls') {
      /* V33: three procedural gulls, white chevrons on sine paths. */
      for (i = 0; i < 3; i++) {
        var gx = ((elapsed * 0.02 + i * 90) % 300) - 20;
        var gy = 26 + i * 14 + Math.sin(elapsed / 900 + i * 2.1) * 3;
        var flap = Math.sin(elapsed / 160 + i * 2.4);
        var glide = (Math.sin(elapsed / 2400 + i) > 0.2) ? 0.25 : 1;
        var wing = 4 * flap * glide;
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(gx, gy); ctx.lineTo(gx + 5, gy - 2 - wing); ctx.lineTo(gx + 10, gy);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(gx + 10, gy); ctx.lineTo(gx + 15, gy - 2 + wing); ctx.lineTo(gx + 20, gy);
        ctx.stroke();
      }
    }
    if (mood === 'dawn') {
      /* V33: warm gold wash that fades from 0.25 to 0.05 over the
       * first beat, driven by beat elapsed time. */
      var dawnP = Math.max(0, 1 - elapsed / 8000);
      var dawnA = 0.05 + 0.20 * dawnP;
      var dg = ctx.createLinearGradient(0, 0, 0, H);
      dg.addColorStop(0, 'rgba(255,150,60,' + (dawnA * 0.7).toFixed(3) + ')');
      dg.addColorStop(0.5, 'rgba(255,190,90,' + dawnA.toFixed(3) + ')');
      dg.addColorStop(1, 'rgba(255,220,150,' + (dawnA * 0.5).toFixed(3) + ')');
      ctx.fillStyle = dg;
      ctx.fillRect(0, 0, W, H);
      var sunY = 60 - (1 - dawnP) * 34;
      var sg = ctx.createRadialGradient(200, sunY, 2, 200, sunY, 40);
      sg.addColorStop(0, 'rgba(255,240,190,' + (0.35 * dawnP).toFixed(3) + ')');
      sg.addColorStop(1, 'rgba(255,220,120,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(160, sunY - 40, 80, 80);
    }
    if (mood === 'glow') {
      /* The egg glow beat: gold light pulsing behind the egg. */
      var fxAt = (frame && frame.fxAt) || { x: 128, y: 120 };
      a = 0.10 + 0.07 * Math.sin(elapsed / 600);
      var gg = ctx.createRadialGradient(fxAt.x, fxAt.y, 2, fxAt.x, fxAt.y, 66);
      gg.addColorStop(0, 'rgba(255,240,170,' + a.toFixed(3) + ')');
      gg.addColorStop(0.5, 'rgba(232,200,56,' + (a * 0.7).toFixed(3) + ')');
      gg.addColorStop(1, 'rgba(232,200,56,0)');
      ctx.fillStyle = gg;
      ctx.beginPath(); ctx.ellipse(fxAt.x, fxAt.y, 66, 46, 0, 0, Math.PI * 2); ctx.fill();
      var ringP = ((elapsed % 1800) / 1800);
      ctx.strokeStyle = 'rgba(255,230,140,' + (0.35 * (1 - ringP)).toFixed(3) + ')';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(fxAt.x, fxAt.y, 20 + ringP * 44, 14 + ringP * 30, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }
  function drawStagingFrameInto(ctx, frame, t, elapsed, animate) {
    if (!ctx || !frame) { return false; }
    clearScreen(ctx, '#0a0a1e');
    drawStagingBg(ctx, frame, elapsed);
    var sprites = frame.sprites || [];
    for (var i = 0; i < sprites.length; i++) {
      if (animate) { drawStagingSprite(ctx, sprites[i], i, elapsed); }
      else {
        var spr = sprites[i];
        if (spr.draw === 'bag') { drawBagImage(ctx, spr.x || 0, spr.y || 0, spr.w || 48, spr.h || 48); continue; }
        drawStagingSpriteImg(ctx, resolveStagingSpriteImg(spr), spr.x || 0, spr.y || 0, spr.w || 48, spr.h || 48);
      }
    }
    if (animate) { drawCutsceneAmbient(ctx, cutsceneMood(frame), elapsed, frame); }
    /* FX at the beat anchor, else the frame center. */
    var fxList = frame.fx || [];
    if (fxList.length > 0) {
      var fxAt = frame.fxAt || { x: 128, y: 96 };
      var fxApi = null;
      try { fxApi = window.FED13 && window.FED13.story && window.FED13.story.fx; } catch (e) { fxApi = null; }
      if (fxApi && typeof fxApi.draw === 'function') {
        var ft = cutsceneClamp((elapsed % 1400) / 1400, 0, 1);
        var build = cutsceneEaseOutCubic(Math.min(1, elapsed / 900));
        for (var f = 0; f < fxList.length; f++) {
          try { fxApi.draw(ctx, fxList[f], fxAt.x, fxAt.y, 72 * (0.7 + 0.3 * build), ft); } catch (e) {}
          try { fxApi.draw(ctx, fxList[f], fxAt.x + 26, fxAt.y + 18, 36, (ft + 0.5) % 1); } catch (e) {}
        }
      }
    }
    /* V33 fxOnce: one-shot FX with a delay from beat start, drawn
     * once, not looped. The looping fx list above is untouched. */
    var fxOnceList = frame.fxOnce || [];
    if (fxOnceList.length > 0) {
      var fxApi2 = null;
      try { fxApi2 = window.FED13 && window.FED13.story && window.FED13.story.fx; } catch (e) { fxApi2 = null; }
      for (var fo = 0; fo < fxOnceList.length; fo++) {
        var once = fxOnceList[fo];
        var delay = once.delayMs || 0;
        if (elapsed < delay) { continue; }
        var ot = cutsceneEaseOutCubic(Math.min(1, (elapsed - delay) / 650));
        var oAt = once.at || { x: 128, y: 96 };
        if (once.name === 'burst' && fxApi2 && typeof fxApi2.drawBurst === 'function') {
          try { fxApi2.drawBurst(ctx, oAt.x, oAt.y, once.size || 72, ot, once.color || '#ffd75e'); } catch (e) {}
        } else if (fxApi2 && typeof fxApi2.draw === 'function') {
          try { fxApi2.draw(ctx, once.name, oAt.x, oAt.y, once.size || 72, ot); } catch (e) {}
        }
      }
    }
    if (frame.title) {
      ctx.fillStyle = 'rgba(10,10,30,0.65)';
      ctx.fillRect(0, 0, W, 16);
      /* V22 STAGING HEADER: shrink a long beat title to fit the strip
       * instead of running it off the right edge at fixed 10px. */
      var beatTitlePx = 10;
      ctx.font = beatTitlePx + 'px monospace';
      while (beatTitlePx > 8 && ctx.measureText(frame.title).width > W - 12) {
        beatTitlePx--;
        ctx.font = beatTitlePx + 'px monospace';
      }
      drawText(ctx, frame.title, 6, 4, '#f8f0c8', beatTitlePx + 'px monospace');
    }
    return true;
  }
  function drawStagingFrame(ctx, frame, t) {
    if (!ctx || !frame) { return false; }
    /* V33: wall clock, not the rAF timestamp the caller passes, so
     * the cutscene camera stamps (shake, flash, hold, card) and the
     * beat clock share one time base. */
    var now = Date.now();
    stagingAnim.lastT = now;
    var key = frame.id || frame.title || frame.background || '';
    if (stagingAnim.key !== key) {
      /* Beat changed: freeze the old beat into the offscreen canvas
       * so the new beat crossfades over it for 600 ms. The snapshot
       * is rendered, not copied, because the story scene clears the
       * top canvas before this draw runs, so there is nothing live
       * left to copy. The first beat of a scene has no previous
       * frame and fades in from the cleared screen instead. */
      var oldElapsed = stagingAnim.prevElapsed;
      if (stagingAnim.key !== null && stagingAnim.prevFrame) {
        try {
          if (!stagingAnim.prevCanvas && typeof document !== 'undefined') {
            stagingAnim.prevCanvas = document.createElement('canvas');
            stagingAnim.prevCanvas.width = W;
            stagingAnim.prevCanvas.height = H;
          }
          if (stagingAnim.prevCanvas) {
            var pctx = stagingAnim.prevCanvas.getContext('2d');
            drawStagingFrameInto(pctx, stagingAnim.prevFrame, stagingAnim.lastT, oldElapsed, false);
            stagingAnim.prevAt = now;
          }
        } catch (e) { stagingAnim.prevCanvas = null; }
      }
      stagingAnim.prevFrame = frame;
      stagingAnim.key = key;
      stagingAnim.start = now;
      stagingAnim.prevElapsed = 0;
      cutsceneApplyBeatCamera(frame);
    }
    var elapsed = now - stagingAnim.start;
    stagingAnim.prevElapsed = elapsed;
    stagingAnim.mood = cutsceneMood(frame);
    /* V33: shake is a translate around the whole frame draw, never
     * baked into the crossfade snapshot. Fade advances toward its
     * target on the rAF clock. */
    var dtMs = Math.max(0, now - (cutsceneCam.lastT || now));
    cutsceneCam.lastT = now;
    var fadeStep = cutsceneCam.fadeRate * dtMs;
    if (cutsceneCam.fadeVal < cutsceneCam.fadeTarget) { cutsceneCam.fadeVal = Math.min(cutsceneCam.fadeTarget, cutsceneCam.fadeVal + fadeStep * (0.6 + 0.8 * (1 - cutsceneCam.fadeVal))); }
    else if (cutsceneCam.fadeVal > cutsceneCam.fadeTarget) { cutsceneCam.fadeVal = Math.max(cutsceneCam.fadeTarget, cutsceneCam.fadeVal - fadeStep * (0.6 + 0.8 * cutsceneCam.fadeVal)); }
    var shOff = cutsceneShakeOffset(now);
    ctx.save();
    if (shOff.x || shOff.y || shOff.rot) { ctx.translate(128 + shOff.x, 96 + shOff.y); if (shOff.rot) { ctx.rotate(shOff.rot); } ctx.translate(-128, -96); }
    drawStagingFrameInto(ctx, frame, now, elapsed, true);
    ctx.restore();
    /* Crossfade: the old beat lingers over the picture area (below
     * the title strip) and fades out over 600 ms. */
    if (stagingAnim.prevCanvas && stagingAnim.prevAt) {
      var fade = cutsceneEaseInOutCubic((now - stagingAnim.prevAt) / 850);
      if (fade < 1) {
        stagingAnim.fade = fade;
        ctx.save();
        ctx.globalAlpha = 1 - fade;
        ctx.drawImage(stagingAnim.prevCanvas, 0, 40, W, H - 40, 0, 40, W, H - 40);
        ctx.restore();
      } else {
        stagingAnim.fade = 1;
        stagingAnim.prevAt = 0;
      }
    } else {
      stagingAnim.fade = 1;
    }
    /* V33 overlays, drawn after the frame and the crossfade, above
     * the picture: flash, letterbox bars, fade, title card. The
     * letterbox covers only the top screen picture area, never the
     * bottom text box, which lives on the other canvas. */
    var flA = cutsceneFlashAlpha(now);
    if (flA > 0) {
      ctx.fillStyle = cutsceneCam.flashColor;
      ctx.globalAlpha = flA * 0.55;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = flA;
      var flG = ctx.createRadialGradient(128, 96, 4, 128, 96, 150);
      flG.addColorStop(0, cutsceneCam.flashColor);
      flG.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = flG;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    var lbH = Math.round(26 * cutsceneLetterboxH(now));
    if (lbH > 0) {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, lbH);
      ctx.fillRect(0, H - lbH, W, lbH);
    }
    if (cutsceneCam.fadeVal > 0) {
      ctx.fillStyle = 'rgba(0,0,0,' + cutsceneCam.fadeVal.toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    cutsceneDrawCard(ctx, now);
    return true;
  }
  /* Panning inset for cutscene art that is not a staging beat: the
   * plain background under a story scene, and the map on a
   * playCutscene step. Same source rect pan as the staged
   * background, kept inside the inset the layout already uses, so
   * the school arc scenes without staging (family, creation intro)
   * move too instead of sitting still. */
  /* V34 VIDEO LAYER: one shared detached video element, never
   * appended to the DOM, so it cannot capture touch. Muted,
   * playsInline, preload auto. Lazy loaded per cutscene step from
   * assets/video/. V35: the clip fills the whole top screen, cover
   * fit, and plays ONCE per scene instead of looping. Every clip
   * fades in from black and out to black, so the draw holds the PNG
   * fallback until the clip is past its black opening (1.5 s), and
   * a timeupdate pause parks the clip at 80 percent, before its
   * fade out to black. No seek is involved anywhere: a seek needs
   * Range support the local server lacks, and a failed seek lands
   * back at 0. Every caller falls back to the PNG when the video
   * is not ready. Nothing here changes input, pacing, or lines. */
  var cutsceneVideoEl = null;
  var cutsceneVideoSrc = null;
  var cutsceneVideoBad = false;
  var cutsceneVideoHeld = false;
  var cutsceneVideoLoadAt = 0;
  /* V59 VIDEO PARK: the park check used to live only in the canvas
   * draw path and the 4 Hz timeupdate listener. In the headless
   * software renderer a 720p drawImage costs so much that the draw
   * loop runs far slower than the video clock, so the first draw
   * past the target could be 0.5 s late (saltquay 0.800 vs 0.75).
   * The park now runs on its own fast paths, decoupled from the
   * draw: a requestVideoFrameCallback loop (one check per presented
   * video frame) plus a 20 ms interval that reads the media clock
   * directly. Both funnel into cutsceneVideoTryPark. The draw check
   * and timeupdate listener stay as backstops. Lead: pause when the
   * clock reaches target minus one video frame (0.04 s at 24 fps),
   * so the frozen frame lands on target instead of one check past
   * it. No seek anywhere, targets unchanged.
   * V59 CORRECTION: the first sweep with a 0.04 s lead still
   * missed twice on desktop (gate-seal 0.776, dreamrest 0.771).
   * The trace probe showed currentTime itself advances in bursts
   * (steps up to 0.09 s light, ~0.25 s inferred under sweep load),
   * so a check can first see the clock already 0.25 s past the
   * threshold. Lead is now 0.15 s: the first check past
   * target-minus-lead lands in [target-0.15, target+0.10] even
   * with a 0.25 s step, which is 0.735-0.760 on a 10 s clip,
   * inside tolerance, and still on a bright frame (fade-out
   * starts near 8 s, Ghoul plateau runs to 7 s). */
  var cutsceneVideoParkTimer = null;
  var cutsceneVideoRvfSrc = null;
  var CUTSCENE_VIDEO_PARK_LEAD = 0.15;
  var cutsceneVideoParkBy = null; /* V59 DIAG: which path held the clip */
  /* V39 L5: per-clip park points. The default 0.75 parks before the
   * fade out, but the Ghoul clip fades out early (bright plateau
   * ends near 7.0 s of 10.0 s, file-frame mean 83.4 at 5.0 s,
   * 54.0 at 7.75 s), so its 75 percent park lands on a dim frame.
   * Park this clip only at 0.50 instead. No other clip has an
   * override, so every other clip still parks at 0.75.
   * V66 (e): the Gate seal clip is a slow zoom out that fades in
   * from black, peaks near 3.5 s, then fades out from ~7 s, so its
   * 0.75 park (7.44 s held in-game) landed on the dim wide shot
   * (source mean lum 24.4 at 7.5 s). It parked at 0.50 through v72.
   * V73: both dark clips were re-encoded brighter in place
   * (ffmpeg eq brightness 0.15, same codec, size, duration), so
   * the gate-seal 0.75 frame now measures bright (mean 64.4,
   * dark_frac 0.000 at 7.4 s) and the 0.50 override is removed:
   * the clip parks at 0.75 like every clip except the Ghoul. */
  var cutsceneVideoParkAt = {
    'assets/video/cs-mountain-road-ghoul.mp4': 0.50
  };
  /* V35 DEBUG: event log for the cutscene video element, read by
   * verification through FED13.engine.cutsceneVideo. Kept small. */
  var cutsceneVideoLog = [];
  function cutsceneVideoLogEv(name) {
    try {
      var v = cutsceneVideoEl;
      cutsceneVideoLog.push([Date.now(), name,
        v ? +v.currentTime.toFixed(2) : null,
        v ? v.readyState : null,
        v && v.error ? v.error.code : null]);
      if (cutsceneVideoLog.length > 40) { cutsceneVideoLog.shift(); }
    } catch (e) {}
  }
  function cutsceneVideoState() {
    var v = cutsceneVideoEl;
    if (!v) { return { src: cutsceneVideoSrc, bad: cutsceneVideoBad, held: cutsceneVideoHeld, el: false, log: cutsceneVideoLog.slice() }; }
    return {
      src: cutsceneVideoSrc, bad: cutsceneVideoBad, held: cutsceneVideoHeld, el: true,
      readyState: v.readyState, currentTime: +v.currentTime.toFixed(2), duration: v.duration,
      paused: v.paused, ended: v.ended, seeking: v.seeking, loop: v.loop,
      error: v.error ? v.error.code : null, videoWidth: v.videoWidth,
      parkBy: cutsceneVideoParkBy,
      log: cutsceneVideoLog.slice()
    };
  }
  function cutsceneVideoElGet() {
    if (cutsceneVideoEl) { return cutsceneVideoEl; }
    try {
      var v = document.createElement('video');
      v.muted = true;
      v.loop = false;
      v.playsInline = true;
      v.preload = 'auto';
      v.addEventListener('error', function () {
        cutsceneVideoBad = true;
        cutsceneVideoLogEv('error');
        try { console.warn('[FED13] cutscene video failed to load: ' + cutsceneVideoSrc); } catch (e) {}
      });
      v.addEventListener('seeked', function () { cutsceneVideoLogEv('seeked'); });
      v.addEventListener('ended', function () { cutsceneVideoLogEv('ended'); });
      v.addEventListener('timeupdate', function () {
        /* V59: backstop only. The fast park paths in
         * cutsceneVideoTryPark normally hold the clip first. */
        cutsceneVideoTryPark('timeupdate');
      });
      v.addEventListener('ended', function () {
        /* Backstop: if the timeupdate pause missed, the clip still
         * plays once and stops. No seek back: a seek needs Range
         * support and lands at 0 without it. */
        cutsceneVideoHeld = true;
        try { v.pause(); } catch (e) {}
      });
      cutsceneVideoEl = v;
    } catch (e) { cutsceneVideoEl = null; }
    return cutsceneVideoEl;
  }
  /* V59 VIDEO PARK, shared check. Every clip fades out to black
   * over its last ~2 s, so letting it run to the end parks on
   * black, and the old loop replayed that black seam forever.
   * Pause at 75 percent, before the fade out, and hold that bright
   * frame. A pause needs no seek, so it holds on any host. V39 L5:
   * a clip with a park override in cutsceneVideoParkAt parks at its
   * own fraction instead. The lead (one video frame, 0.04 s) makes
   * the pause land on target: without it the first check past the
   * target is up to a whole check interval late. */
  function cutsceneVideoTryPark(by) {
    var v = cutsceneVideoEl;
    if (!v || cutsceneVideoHeld || !cutsceneVideoSrc) { return false; }
    try {
      var parkAt = cutsceneVideoParkAt[cutsceneVideoSrc] || 0.75;
      if (v.duration && isFinite(v.duration) && v.currentTime >= v.duration * parkAt - CUTSCENE_VIDEO_PARK_LEAD) {
        cutsceneVideoHeld = true;
        cutsceneVideoParkBy = by || '?';
        cutsceneVideoLogEv(parkAt === 0.75 ? 'hold75' : 'holdPark');
        v.pause();
        cutsceneVideoParkStop();
        return true;
      }
    } catch (e) {}
    return false;
  }
  /* V59: one requestVideoFrameCallback check per presented video
   * frame. Re-arms itself until the clip holds, changes, or clears.
   * The callback waits silently while the clip is paused (no new
   * frame is presented), so a pending callback from a blocked
   * autoplay fires when playback resumes. */
  function cutsceneVideoRvfTick(now, metadata) {
    if (!cutsceneVideoEl || cutsceneVideoSrc !== cutsceneVideoRvfSrc) { cutsceneVideoRvfSrc = null; return; }
    if (cutsceneVideoHeld) { cutsceneVideoRvfSrc = null; return; }
    try {
      if (typeof cutsceneVideoEl.requestVideoFrameCallback === 'function') {
        cutsceneVideoEl.requestVideoFrameCallback(cutsceneVideoRvfTick);
      }
    } catch (e) {}
    cutsceneVideoTryPark('rvfc');
  }
  function cutsceneVideoParkStart() {
    cutsceneVideoParkStop();
    if (!cutsceneVideoEl || !cutsceneVideoSrc || cutsceneVideoHeld) { return; }
    /* Fast poll: the media clock advances in real time, so a 20 ms
     * read catches the target even when the canvas draw loop is
     * busy scaling a 720p frame in software. Cheap: one
     * currentTime read per tick, stopped on hold or clear. */
    try {
      cutsceneVideoParkTimer = setInterval(function () {
        if (!cutsceneVideoEl || !cutsceneVideoSrc || cutsceneVideoHeld) { cutsceneVideoParkStop(); return; }
        cutsceneVideoTryPark('interval');
      }, 20);
    } catch (e) { cutsceneVideoParkTimer = null; }
    try {
      if (typeof cutsceneVideoEl.requestVideoFrameCallback === 'function') {
        cutsceneVideoRvfSrc = cutsceneVideoSrc;
        cutsceneVideoEl.requestVideoFrameCallback(cutsceneVideoRvfTick);
      }
    } catch (e) { cutsceneVideoRvfSrc = null; }
  }
  function cutsceneVideoParkStop() {
    try {
      if (cutsceneVideoParkTimer !== null) { clearInterval(cutsceneVideoParkTimer); }
    } catch (e) {}
    cutsceneVideoParkTimer = null;
    cutsceneVideoRvfSrc = null;
  }
  function cutsceneVideoReady() {
    var v = cutsceneVideoEl;
    if (!v || cutsceneVideoBad) { return false; }
    try {
      if (v.readyState < 2) {
        /* V35: a clip with no frame after 10 s is a failed load,
         * not a slow one. Mark it bad so the PNG fallback wins
         * instead of a black frame. */
        if (cutsceneVideoLoadAt && Date.now() - cutsceneVideoLoadAt > 10000) {
          cutsceneVideoBad = true;
          try { console.warn('[FED13] cutscene video timed out: ' + cutsceneVideoSrc); } catch (e) {}
        }
        return false;
      }
      return v.videoWidth > 0;
    } catch (e) { return false; }
  }
  function cutsceneVideoShow(path) {
    var v = cutsceneVideoElGet();
    if (!v) { return false; }
    if (!path) {
      if (cutsceneVideoSrc) {
        try { v.pause(); } catch (e) {}
        try { v.removeAttribute('src'); v.load(); } catch (e) {}
        cutsceneVideoSrc = null;
        cutsceneVideoBad = false;
        cutsceneVideoHeld = false;
        cutsceneVideoLoadAt = 0;
        cutsceneVideoParkBy = null;
        cutsceneVideoParkStop();
      }
      return false;
    }
    if (cutsceneVideoSrc !== path) {
      /* V84 E-31: the cutscene logbook records every clip the
       * player actually sees, whatever screen plays it. The story
       * runner hook covers story scenes; this hook covers the
       * engine intro cold open and the road cinematics, which play
       * their videos outside the story runner. The cs- guard keeps
       * non-cutscene video out of the log; seenCutscenes only ever
       * lists the 18 catalog clips. */
      try {
        if (window.FED13 && window.FED13.story && typeof window.FED13.story.recordCutsceneSeen === 'function') {
          var clipName = String(path).split('/').pop();
          if (clipName.indexOf('cs-') === 0 && clipName.slice(-4) === '.mp4') {
            window.FED13.story.recordCutsceneSeen(clipName, state);
          }
        }
      } catch (e) {}
      videoBlendAt = 0;
      cutsceneVideoSrc = path;
      cutsceneVideoBad = false;
      cutsceneVideoHeld = false;
      cutsceneVideoLoadAt = Date.now();
      cutsceneVideoParkBy = null;
      try {
        v.pause();
        v.src = path;
        v.load();
        var pr = v.play();
        if (pr && typeof pr.catch === 'function') { pr.catch(function () {}); }
      } catch (e) {}
      /* V59: arm the fast park paths for the new clip. */
      cutsceneVideoParkStart();
    } else if (!cutsceneVideoHeld && v.paused && !cutsceneVideoBad && v.readyState >= 2) {
      /* Autoplay was blocked before the first gesture, or the
       * element was paused elsewhere: retry once it can play.
       * A held clip (played once, parked on a bright frame) is
       * never resumed: it already played for this scene. */
      try {
        var pr2 = v.play();
        if (pr2 && typeof pr2.catch === 'function') { pr2.catch(function () {}); }
      } catch (e) {}
    }
    return cutsceneVideoReady();
  }
  function cutsceneVideoClear() { cutsceneVideoShow(null); }
  function drawCutsceneVideoCover(ctx, x, y, w, h) {
    if (!cutsceneVideoReady()) { return false; }
    try {
      var v = cutsceneVideoEl;
      /* V59 PER-FRAME PARK: backstop only now. The fast park paths
       * (requestVideoFrameCallback + 20 ms interval, see
       * cutsceneVideoTryPark) normally hold the clip first; this
       * draw check catches it if both fast paths missed. The
       * target is untouched: 0.75 everywhere, 0.50 for the Ghoul
       * clip. */
      if (!cutsceneVideoHeld) { cutsceneVideoTryPark('draw'); }
      /* V35: every clip fades in from black, so the first 1.5 s is
       * dark. Hold the PNG fallback until the clip is past its
       * black opening, then cut to the video. No seek is involved,
       * so this holds on hosts without Range support. */
      if (v.currentTime < 1.5) { return false; }
      var vw = v.videoWidth, vh = v.videoHeight;
      if (!vw || !vh) { return false; }
      if (!videoBlendAt) { videoBlendAt = Date.now(); }
      var blend = cutsceneEaseInOutCubic(Math.min(1, (Date.now() - videoBlendAt) / 600));
      var s = Math.max(w / vw, h / vh);
      var dw = vw * s, dh = vh * s;
      ctx.save();
      ctx.globalAlpha = blend;
      ctx.drawImage(v, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
      ctx.restore();
      return true; /* blending: the video is on screen, the PNG underlay (staging) or dark field shows through until blend hits 1 */
    } catch (e) { return false; }
  }
  /* Video first, PNG second: draws the current video frame into the
   * inset, and falls back to the panning PNG whenever the video
   * file is missing, undecodable, blocked, or not ready yet. */
  function drawVideoOrPanningInset(ctx, videoPath, pngPath, x, y, w, h, t) {
    if (videoPath) {
      cutsceneVideoShow(videoPath);
      if (drawCutsceneVideoCover(ctx, x, y, w, h)) { return true; }
    } else {
      cutsceneVideoClear();
    }
    return drawPanningInset(ctx, pngPath, x, y, w, h, t);
  }
  /* V35 FULLSCREEN: a cutscene clip fills the whole top screen,
   * cover fit, instead of the old 224x110 inset. The PNG fallback
   * fills the same frame when the clip is not ready or failed, so
   * a failed video still reads as a full picture, never a black
   * hole. The title strip below is the same thin strip staging
   * beats use, so a fullscreen clip keeps its scene title. */
  function drawPanningCover(ctx, path, t) {
    var img = loadImage(path);
    if (!img || !img.complete || img.naturalWidth === 0 || img._missing) {
      return drawImageOrNull(ctx, path, 0, 0, W, H);
    }
    var nw = img.naturalWidth, nh = img.naturalHeight;
    var kb = 1 + 0.04 * (0.5 + 0.5 * Math.sin((t || 0) / 11000));
    var s = Math.max(W / nw, H / nh) * kb;
    var dw = nw * s, dh = nh * s;
    var ox = (W - dw) / 2 + ((dw - W) / 2) * 0.9 * Math.sin((t || 0) / 9000);
    var oy = (H - dh) / 2 + ((dh - H) / 2) * 0.9 * Math.sin((t || 0) / 13000 + 1);
    ctx.drawImage(img, ox, oy, dw, dh);
    return true;
  }
  /* V91 M1: story scenes left the bottom canvas above the dialogue
   * box as flat empty navy. The bottom canvas now carries a dimmed
   * cover of the same scene backdrop, so the frame reads as one
   * picture instead of art over a void. Staged scenes use the beat
   * background, plain scenes use the scene background. A scene with
   * no backdrop art gets a faint starfield on the navy instead of
   * flat navy. The dialogue box, choice list, and confirm panel
   * draw over it unchanged. */
  function drawStoryBottomBackdrop(ctx, scene, staged) {
    var path = (staged && staged.background) || (scene && scene.background) || null;
    var img = path ? loadImage(path) : null;
    if (img && img.complete && img.naturalWidth !== 0 && !img._missing) {
      var nw = img.naturalWidth, nh = img.naturalHeight;
      var s = Math.max(W / nw, H / nh);
      var dw = nw * s, dh = nh * s;
      ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
      ctx.fillStyle = 'rgba(10,10,30,0.55)';
      ctx.fillRect(0, 0, W, H);
      return true;
    }
    var dots = [12, 20, 44, 8, 70, 60, 96, 30, 118, 14, 140, 52, 168, 24, 196, 70, 224, 18, 240, 44, 30, 90, 88, 110, 150, 96, 210, 120, 60, 140, 120, 150, 180, 138, 232, 160, 18, 170, 100, 176, 160, 178, 220, 182];
    ctx.fillStyle = 'rgba(232,200,56,0.35)';
    for (var i = 0; i < dots.length; i += 2) { ctx.fillRect(dots[i], dots[i + 1], 2, 2); }
    return false;
  }
  /* V219 VEXHALL DRESSING: the three Vexhall story scenes reused the
   * Saltquay guild hall art (banners and all) while their text says
   * sealed black stone, no banners, bells on schedule, Aldous on the
   * Charter Dais. Procedural overlay in the v218 token palette: cold
   * wash, black pillars, schedule board with bells, dais steps,
   * Bronzeguard silhouettes, and a large Aldous bust holding a
   * charter scroll big enough to read as a calendar with a red seal.
   * Aftermath drops bust and guards for the fallen charter and empty
   * clerk desks. vexhall_ledger is the guild hall and stays plain. */
  function drawVexhallDressing(ctx, sceneId, t) {
    if (sceneId !== 'vexhall_arrival' && sceneId !== 'vexhall_trial' &&
        sceneId !== 'vexhall_aftermath') { return false; }
    var aftermath = sceneId === 'vexhall_aftermath';
    var trial = sceneId === 'vexhall_trial';
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    /* V221 VEXHALL SHELL: draw the sealed black stone room, do
     * not tint the Saltquay guild hall. The v219 wash left wood
     * ceiling, lit lanterns, banner edges and the plank floor
     * plainly visible (play hour Dec 17). Opaque stone shell:
     * ceiling beams, coursed back wall, slab floor. Title strip
     * paints after the dressing, so covering y0-40 is safe. */
    ctx.fillStyle = '#10131b'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(30, 0, 14, 40); ctx.fillRect(121, 0, 14, 40); ctx.fillRect(212, 0, 14, 40);
    ctx.strokeStyle = 'rgba(90,102,128,0.18)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (var wy = 52; wy < 132; wy += 12) { ctx.moveTo(0, wy + 0.5); ctx.lineTo(W, wy + 0.5); }
    for (var wr = 0; wr < 8; wr++) {
      for (var wx2 = 32 + ((wr * 37) % 64); wx2 < W; wx2 += 64) {
        ctx.moveTo(wx2 + 0.5, 40 + wr * 12); ctx.lineTo(wx2 + 0.5, 52 + wr * 12);
      }
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(217,164,65,0.45)'; ctx.fillRect(0, 40, W, 1);
    ctx.fillStyle = '#171a22'; ctx.fillRect(0, 132, W, H - 132);
    ctx.strokeStyle = 'rgba(90,102,128,0.22)';
    ctx.beginPath();
    [140, 154, 170, 186].forEach(function (fy) { ctx.moveTo(0, fy + 0.5); ctx.lineTo(W, fy + 0.5); });
    [[132, 48], [140, 96], [154, 32], [170, 80], [186, 56]].forEach(function (fb) {
      for (var fx = fb[1]; fx < W; fx += 64) { ctx.moveTo(fx + 0.5, fb[0]); ctx.lineTo(fx + 0.5, fb[0] + 14); }
    });
    ctx.stroke();
    /* V221 sealed schedule niches where the guild banners hang:
     * ledger-lined slates with a wax seal, cracked in aftermath,
     * so no blank black void reads in any scene. No banners. */
    [108, 186].forEach(function (px) {
      ctx.fillStyle = '#141821'; ctx.fillRect(px, 58, 44, 70);
      ctx.strokeStyle = '#2b2f3a'; ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, 58.5, 43, 69);
      ctx.fillStyle = '#0d1017'; ctx.fillRect(px + 4, 62, 36, 62);
      ctx.strokeStyle = 'rgba(217,164,65,0.35)';
      ctx.strokeRect(px + 4.5, 62.5, 35, 61);
      ctx.strokeStyle = 'rgba(200,200,216,0.16)';
      ctx.beginPath();
      [76, 92, 108].forEach(function (ly) { ctx.moveTo(px + 6, ly + 0.5); ctx.lineTo(px + 38, ly + 0.5); });
      [px + 16, px + 28].forEach(function (lx) { ctx.moveTo(lx + 0.5, 64); ctx.lineTo(lx + 0.5, 122); });
      ctx.stroke();
      ctx.fillStyle = '#c0392b';
      ctx.beginPath(); ctx.arc(px + 22, 68, 2, 0, Math.PI * 2); ctx.fill();
      if (aftermath) {
        ctx.strokeStyle = 'rgba(200,200,216,0.35)';
        ctx.beginPath(); ctx.moveTo(px + 8, 66); ctx.lineTo(px + 36, 120); ctx.stroke();
      }
    });
    function rect(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
    function poly(pts, c) {
      ctx.fillStyle = c; ctx.beginPath();
      ctx.moveTo(pts[0], pts[1]);
      for (var i = 2; i < pts.length; i += 2) { ctx.lineTo(pts[i], pts[i + 1]); }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#14100c'; ctx.lineWidth = 1; ctx.stroke();
    }
    function circ(x, y, r, c) {
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    /* black stone pillars, slit windows, no banners */
    [0, 230].forEach(function (px) {
      rect(px, 40, 26, 152, '#171a22');
      rect(px === 0 ? 24 : 230, 40, 2, 152, '#2b2f3a');
      rect(px, 40, 26, 12, '#20242e'); rect(px, 176, 26, 16, '#20242e');
      rect(px + 7, 66, 3, 12, 'rgba(255,214,120,0.55)');
      rect(px + 16, 66, 3, 12, 'rgba(255,214,120,0.35)');
      rect(px + 7, 104, 3, 12, 'rgba(255,214,120,0.35)');
      rect(px + 16, 104, 3, 12, 'rgba(255,214,120,0.55)');
    });
    /* schedule board with calendar grid, red pins, bronze bells */
    rect(34, 54, 72, 66, '#20242e');
    ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 1; ctx.strokeRect(34.5, 54.5, 71, 65);
    ctx.strokeStyle = 'rgba(217,164,65,0.35)';
    ctx.beginPath();
    for (var gx = 46; gx < 106; gx += 12) { ctx.moveTo(gx + 0.5, 56); ctx.lineTo(gx + 0.5, 118); }
    for (var gy = 65; gy < 120; gy += 11) { ctx.moveTo(36, gy + 0.5); ctx.lineTo(104, gy + 0.5); }
    ctx.stroke();
    var pins = aftermath ? [[44, 62], [70, 84], [96, 60], [58, 108], [90, 102]]
                         : [[46, 65], [70, 76], [94, 65], [58, 98], [82, 109]];
    pins.forEach(function (p) { circ(p[0], p[1], 2, '#c0392b'); });
    [52, 88].forEach(function (bx) {
      ctx.fillStyle = '#a66a33'; ctx.beginPath();
      ctx.arc(bx, 50, 6, Math.PI, 0); ctx.fill();
      rect(bx - 7, 50, 14, 3, '#c98a3f'); circ(bx, 55, 2, '#7a2e22');
    });
    /* Charter Dais steps */
    rect(70, 158, 116, 10, '#262a34'); rect(58, 168, 140, 12, '#20242e');
    rect(46, 180, 164, 12, '#1a1e27');
    rect(70, 158, 116, 1, '#3a4050'); rect(58, 168, 140, 1, '#3a4050');
    rect(58, 174, 140, 1, 'rgba(217,164,65,0.6)');
    if (!aftermath) {
      /* Bronzeguard silhouettes flanking the dais */
      [44, 212].forEach(function (cx) {
        var outer = cx < 128 ? cx - 13 : cx + 13;
        rect(outer, 96, 2, 72, '#8a6a2f'); poly([outer - 2, 96, outer + 4, 96, outer + 1, 86], '#c8c8d8');
        ctx.fillStyle = '#8a5a2e'; ctx.beginPath();
        ctx.arc(cx, 112, 9, Math.PI, 0); ctx.fill();
        rect(cx - 7, 100, 14, 3, '#7a2e22'); rect(cx - 10, 112, 20, 3, '#a66a33');
        rect(cx - 6, 115, 12, 8, '#2e2119');
        poly([cx - 11, 124, cx + 11, 124, cx + 9, 152, cx, 164, cx - 9, 152], '#a66a33');
        circ(cx, 138, 3, '#e8c838');
        rect(cx - 8, 164, 6, 6, '#20242e'); rect(cx + 2, 164, 6, 6, '#20242e');
      });
      /* Aldous bust: collar horns, robe, stole, circlet, stern face */
      poly([140, 118, 134, 58, 152, 84, 152, 118], '#1d1611');
      poly([196, 118, 202, 58, 184, 84, 184, 118], '#1d1611');
      ctx.strokeStyle = '#b3312a'; ctx.lineWidth = 1; ctx.beginPath();
      ctx.moveTo(141, 116); ctx.lineTo(136, 62); ctx.moveTo(195, 116); ctx.lineTo(200, 62); ctx.stroke();
      poly([140, 116, 196, 116, 206, 174, 130, 174], '#2e2119');
      ctx.strokeStyle = '#6a5138'; ctx.beginPath();
      ctx.moveTo(141, 118); ctx.lineTo(132, 172); ctx.stroke();
      rect(156, 118, 6, 50, '#b3312a'); rect(174, 118, 6, 50, '#b3312a');
      rect(167, 118, 2, 50, '#d9a441');
      circ(168, 92, 24, '#e8c39a');
      ctx.strokeStyle = '#14100c'; ctx.beginPath(); ctx.arc(168, 92, 24, 0, Math.PI * 2); ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.arc(168, 92, 24, 0, Math.PI * 2); ctx.clip();
      rect(144, 66, 48, 16, '#4a3421'); ctx.restore();
      rect(144, 80, 48, 6, '#d9a441'); rect(165, 80, 6, 6, '#c0392b');
      ctx.strokeStyle = '#14100c'; ctx.strokeRect(165.5, 80.5, 5, 5);
      rect(167, 82, 1, 1, '#ffffff');
      if (trial) {
        /* V221: pulse a gold ring around the circlet gem, not a
         * pink disc on the forehead, which read as a wound. */
        var gemPulse = 0.5 + 0.5 * Math.sin((t || 0) / 300);
        ctx.strokeStyle = 'rgba(255,214,90,' + (0.35 + 0.35 * gemPulse).toFixed(3) + ')';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(168, 83, 5 + 1.5 * gemPulse, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.strokeStyle = '#4a3421'; ctx.lineWidth = 2; ctx.beginPath();
      ctx.moveTo(152, 94); ctx.lineTo(162, 97); ctx.moveTo(184, 94); ctx.lineTo(174, 97); ctx.stroke();
      ctx.lineWidth = 1;
      rect(156, 99, 4, 5, '#202020'); rect(176, 99, 4, 5, '#202020');
      rect(163, 110, 10, 2, '#7a4a3a');
      /* charter scroll, calendar grid and wax seal readable at 1x */
      var sy = trial ? 110 : 124;
      rect(112, sy - 4, 54, 6, '#d9a441'); rect(112, sy + 44, 54, 6, '#d9a441');
      rect(116, sy, 46, 44, '#f2e2b8');
      ctx.strokeStyle = '#8a6a2f'; ctx.strokeRect(116.5, sy + 0.5, 45, 43);
      rect(120, sy + 4, 38, 3, '#6a543a');
      ctx.strokeStyle = 'rgba(106,84,58,0.55)'; ctx.beginPath();
      for (var cx2 = 127; cx2 < 162; cx2 += 11) { ctx.moveTo(cx2 + 0.5, sy + 10); ctx.lineTo(cx2 + 0.5, sy + 42); }
      for (var cy2 = sy + 19; cy2 < sy + 44; cy2 += 9) { ctx.moveTo(118, cy2 + 0.5); ctx.lineTo(160, cy2 + 0.5); }
      ctx.stroke();
      rect(128, sy + 20, 10, 8, 'rgba(179,49,42,0.35)');
      rect(139, sy + 29, 10, 8, 'rgba(179,49,42,0.35)');
      circ(150, sy + 32, 7, '#c0392b');
      ctx.strokeStyle = '#7a2e22'; ctx.beginPath(); ctx.arc(150, sy + 32, 4, 0, Math.PI * 2); ctx.stroke();
      circ(150, sy + 32, 1.5, '#e8c838');
      circ(164, sy + 22, 6, '#e8c39a');
    } else {
      /* aftermath: fallen charter, cracked seal, empty clerk desks */
      [40, 172].forEach(function (dx) {
        rect(dx, 140, 44, 6, '#2a2119');
        rect(dx + 3, 146, 4, 14, '#1d1611'); rect(dx + 37, 146, 4, 14, '#1d1611');
        rect(dx + 8, 134, 16, 6, '#e8d9ae');
      });
      poly([96, 166, 158, 160, 166, 176, 104, 182], '#e8d9ae');
      ctx.strokeStyle = 'rgba(106,84,58,0.55)'; ctx.beginPath();
      ctx.moveTo(112, 164); ctx.lineTo(118, 180); ctx.moveTo(130, 162); ctx.lineTo(136, 178);
      ctx.moveTo(100, 172); ctx.lineTo(162, 167); ctx.stroke();
      circ(146, 170, 6, '#c0392b');
      ctx.strokeStyle = '#14100c'; ctx.beginPath();
      ctx.moveTo(141, 165); ctx.lineTo(146, 170); ctx.lineTo(151, 176); ctx.stroke();
    }
    ctx.restore();
    return true;
  }
  function drawVideoOrPanningFullscreen(ctx, videoPath, pngPath, t) {
    if (videoPath) {
      cutsceneVideoShow(videoPath);
      if (drawCutsceneVideoCover(ctx, 0, 0, W, H)) { return true; }
    } else {
      cutsceneVideoClear();
    }
    return drawPanningCover(ctx, pngPath, t);
  }
  function drawVideoTitleStrip(ctx, title) {
    var str = String(title || 'CUTSCENE');
    ctx.fillStyle = 'rgba(10,10,30,0.65)';
    ctx.fillRect(0, 0, W, 16);
    var px = 10;
    ctx.font = px + 'px monospace';
    while (px > 8 && ctx.measureText(str).width > W - 12) {
      px--;
      ctx.font = px + 'px monospace';
    }
    drawText(ctx, str, 6, 4, '#e8c838', px + 'px monospace');
  }
  var cutsceneMapAnim = { map: null, start: 0, fade: 1 };
  function drawPanningInset(ctx, path, x, y, w, h, t) {
    var img = loadImage(path);
    if (!img.complete || img.naturalWidth === 0 || img._missing) {
      return drawImageOrNull(ctx, path, x, y, w, h);
    }
    var nw = img.naturalWidth, nh = img.naturalHeight;
    var kb2 = 0.88 - 0.02 * (0.5 + 0.5 * Math.sin((t || 0) / 11000));
    var srcW = nw * kb2, srcH = nh * kb2;
    var srcX = (nw - srcW) / 2 + (nw - srcW) / 2 * 0.9 * Math.sin((t || 0) / 9000);
    var srcY = (nh - srcH) / 2 + (nh - srcH) / 2 * 0.9 * Math.sin((t || 0) / 13000 + 1);
    ctx.drawImage(img, srcX, srcY, srcW, srcH, x, y, w, h);
    return true;
  }
  function drawCutsceneMap(ctx, path, t, videoPath) {
    var now = (typeof t === 'number') ? t : Date.now();
    var key = (videoPath || '') + '|' + (path || '');
    if (cutsceneMapAnim.map !== key) { cutsceneMapAnim.map = key; cutsceneMapAnim.start = now; }
    var fade = cutsceneEaseInOutCubic(Math.min(1, (now - cutsceneMapAnim.start) / 700));
    cutsceneMapAnim.fade = fade;
    ctx.save();
    ctx.globalAlpha = fade;
    var mapScale = 1.04 - 0.04 * fade;
    ctx.translate(128, 96); ctx.scale(mapScale, mapScale); ctx.translate(-128, -96);
    var drewVideo = false;
    if (videoPath) {
      cutsceneVideoShow(videoPath);
      drewVideo = drawCutsceneVideoCover(ctx, 0, 0, W, H);
    } else {
      cutsceneVideoClear();
    }
    if (!drewVideo && path) { drawPanningCover(ctx, path, now); }
    ctx.restore();
    return fade;
  }

  /* ---------- Input: keyboard + on-screen buttons ---------- */
  var currentScreen = 'splash'; /* V226 BOOT: init setScreen('splash') is same-screen, no 450ms wipe over first splash frames (title-splash-title flash) */
  var screenData = null;
  var lastPressAt = 0;

  /* ---------- Delegated input forwarding (on-screen buttons) ----------
   * FED13.press is the on-screen button path: the D-pad and A / B / X /
   * START buttons in index.html and the engine fallback controls call
   * it. The overworld and grid modules own their screens and take
   * input only through their own document keydown listeners, and
   * neither module exposes a press hook, so a button press is
   * replayed here as a synthetic key event carrying the same code
   * and key a real key would carry. A module that later gains a
   * press hook is called directly instead. Real keyboard presses
   * already reach those listeners on their own, so they are never
   * replayed: setupKeyboard passes fromKeyboard true, and the
   * synthetic events themselves are flagged so the keyboard
   * listener ignores them instead of re-entering press. */
  var syntheticForward = false;
  var syntheticKeyTimers = {};
  var DELEGATED_KEY_BY_ACTION = {
    up: { code: 'ArrowUp', key: 'ArrowUp' },
    down: { code: 'ArrowDown', key: 'ArrowDown' },
    left: { code: 'ArrowLeft', key: 'ArrowLeft' },
    right: { code: 'ArrowRight', key: 'ArrowRight' },
    confirm: { code: 'Enter', key: 'Enter' },
    cancel: { code: 'Escape', key: 'Escape' },
    menu: { code: 'KeyX', key: 'x' },
    start: { code: 'Space', key: ' ' }
  };
  function dispatchSyntheticKey(type, spec) {
    if (typeof document === 'undefined' || !spec) { return; }
    var ev;
    try {
      ev = new KeyboardEvent(type, { code: spec.code, key: spec.key, bubbles: true, cancelable: true });
    } catch (e) { return; }
    syntheticForward = true;
    try { document.dispatchEvent(ev); } catch (e) {}
    syntheticForward = false;
  }
  function forwardPressToDelegated(action) {
    var mod = null;
    if (delegatedScreen === 'overworld') { mod = window.FED13 && window.FED13.overworld; }
    else if (delegatedScreen === 'grid') { mod = window.FED13 && window.FED13.grid; }
    else if (delegatedScreen === 'battle1v1') { mod = window.FED13 && window.FED13.battle1v1; }
    if (!mod) { return false; }
    /* Prefer a real press hook when the module offers one. */
    if (typeof mod.press === 'function') {
      try { mod.press(action); } catch (e) {}
      return true;
    }
    if (delegatedScreen === 'battle1v1' && typeof mod.handlePress === 'function') {
      try { mod.handlePress(action); } catch (e) {}
      return true;
    }
    var spec = DELEGATED_KEY_BY_ACTION[action];
    if (!spec) { return false; }
    /* The grid has no X key handling, so X backs out like Escape. */
    if (delegatedScreen === 'grid' && action === 'menu') {
      spec = { code: 'Escape', key: 'Escape' };
    }
    dispatchSyntheticKey('keydown', spec);
    if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
      /* Directions are held, not tapped: the overworld steps while
       * the key is held and its menu latch clears on release, so
       * release after one tile step (150 ms) plus a frame. */
      if (syntheticKeyTimers[spec.code]) { clearTimeout(syntheticKeyTimers[spec.code]); }
      syntheticKeyTimers[spec.code] = setTimeout(function () {
        syntheticKeyTimers[spec.code] = null;
        dispatchSyntheticKey('keyup', spec);
      }, 200);
    }
    return true;
  }

  /* V41 AUDIO: engine screens with a cursor. Arrow presses on
   * these play the menu move sound; the intro, cutscene and
   * hatch screens have no cursor, so arrows stay silent there.
   * Delegated screens (overworld, grid, battle) play their own
   * sounds in their modules. */
  var MENU_SCREENS = { title: true, settings: true, menu: true, party: true, bag: true, grimoire: true, monsterBank: true, jobBoard: true, worldTick: true, creation: true, egg: true, trialCheck: true, trialResult: true, storyScene: true, shop: true };

  function press(action, fromKeyboard) {
    /* Route one logical press to the active screen. */
    var now = Date.now();
    if (now - lastPressAt < 90 && (action === 'up' || action === 'down' || action === 'left' || action === 'right')) {
      /* Light repeat guard for held keys; taps still pass. */
    }
    lastPressAt = now;
    /* V41 AUDIO: any press is a user gesture, so it unlocks
     * audio for the first time. Never throws. */
    try { audioApi.unlock(); } catch (e) {}
    /* FIX BATCH (battle1v1 canvas): while a 1v1 battle is active, route
     * the press to the battle module, which draws on the engine
     * canvases and owns its own input. This runs before the delegated
     * early return below, so it covers both entry paths: the engine
     * startBattle1v1 path (delegatedScreen is battle1v1) and the direct
     * overworld path (delegatedScreen is still overworld). */
    if (window.FED13.battle1v1 && typeof window.FED13.battle1v1.isActive === 'function' && window.FED13.battle1v1.isActive()) {
      if (typeof window.FED13.battle1v1.handlePress === 'function') { window.FED13.battle1v1.handlePress(action); }
      return;
    }
    /* V107 B-ADVANCE: B advances plain text, A does not. Tap B
     * advances dialogue lines, cutscene beats, signpost text, shop
     * receipts, Grimoire entries, NPC talks and story scenes; A
     * acts only on real choices (Yes/No confirms, story choices,
     * shop buy confirms, egg pick confirm, menu selections, battle
     * commands). No choice panel is ever live while the text box
     * is active: every screen guards its onPress with a textBox
     * return, and the shop receipt is a oneTap box, so a cancel
     * here is always an advance, never a No. The one exception
     * was the shop, whose onPress exited the shop on a cancel
     * while a receipt showed; B now dismisses the receipt first,
     * and a second B leaves the shop. */
    if (textBox.active && action === 'cancel') {
      /* V41 AUDIO: advancing a dialogue line confirms it. */
      try { audioApi.playSfx('confirm'); } catch (e) {}
      textAdvance();
      return;
    }
    if (textBox.active && (action === 'confirm' || action === 'start')) {
      /* V216 JOBS TEXTBOX: on the Jobs screen Enter/Space (confirm
       * and start) advance and dismiss the box, the way the play
       * hour expected. Every other screen keeps V107 B-ADVANCE. */
      if (currentScreen === 'jobs') {
        try { audioApi.playSfx('confirm'); } catch (e) {}
        textAdvance();
        return;
      }
      /* V107 B-ADVANCE: A does nothing while plain text is showing.
       * No textAdvance on A when no choice is on screen. */
      return;
    }
    if (delegatedScreen) {
      /* On-screen buttons forward to the module that owns the
       * screen. Real keyboard presses already reached that module
       * through its own listener, so they stop here as before. */
      if (!fromKeyboard) { forwardPressToDelegated(action); }
      return;
    }
    /* V41 AUDIO: engine screens play their own UI sounds here.
     * Delegated screens play theirs in their own modules, and
     * battles play theirs in battle1v1.js, so this branch never
     * double plays. */
    try {
      if (action === 'confirm' || action === 'start') { audioApi.playSfx('confirm'); }
      else if (action === 'cancel' || action === 'menu') { audioApi.playSfx('cancel'); }
      else if ((action === 'up' || action === 'down' || action === 'left' || action === 'right') && MENU_SCREENS[currentScreen]) { audioApi.playSfx('menu-move'); }
    } catch (e) {}
    var s = screens[currentScreen];
    if (s && s.onPress) { s.onPress(action); }
  }

  function keyToAction(e) {
    switch (e.code) {
      case 'ArrowUp': case 'KeyW': return 'up';
      case 'ArrowDown': case 'KeyS': return 'down';
      case 'ArrowLeft': case 'KeyA': return 'left';
      case 'ArrowRight': case 'KeyD': return 'right';
      case 'Enter': case 'NumpadEnter': return 'confirm';
      case 'Escape': return 'cancel';
      case 'KeyX': return 'menu';
      case 'Space': return 'start';
      default: return null;
    }
  }

  function setupKeyboard() {
    document.addEventListener('keydown', function (e) {
      /* Synthetic keys replayed by forwardPressToDelegated for the
       * on-screen buttons are for the delegated module only. Ignore
       * them here, or press would re-enter and forward them twice. */
      if (syntheticForward) { return; }
      /* V41 AUDIO: any key is a user gesture, so it unlocks audio
       * for the first time. Never throws. */
      try { audioApi.unlock(); } catch (err) {}
      /* V41 AUDIO: M toggles mute anywhere except while typing a
       * name, where M is a letter. The mute persists in settings. */
      if (e.code === 'KeyM' && !(currentScreen === 'creation' && CREATION_STEPS[creation.step] === 'name')) {
        e.preventDefault();
        try { audioApi.toggleMute(); } catch (err) {}
        return;
      }
      /* BUG B1: on the name entry screen, typed letters take priority
         over the D-pad mapping. KeyW, KeyA, KeyS and KeyD are letters
         here, not up, left, down and right, and KeyA is not confirm
         here. Arrows still move the letter grid cursor. Confirm stays
         available on this screen through Enter, KeyZ and the on-screen
         A button, and delete stays available through KeyB, Backspace,
         Escape and the on-screen B button. This branch runs only on
         the creation name step, so no other screen changes. */
      if (currentScreen === 'creation' && CREATION_STEPS[creation.step] === 'name' &&
          !e.ctrlKey && !e.metaKey && !e.altKey &&
          (e.code === 'KeyW' || e.code === 'KeyA' || e.code === 'KeyS' || e.code === 'KeyD') &&
          e.key && e.key.length === 1 && NAME_LETTERS.indexOf(e.key) >= 0) {
        e.preventDefault();
        var nameScreen = screens[currentScreen];
        if (nameScreen && nameScreen.onKey) { nameScreen.onKey(e); }
        return;
      }
      /* In overworld, A moves left and Enter talks. In menus and text,
         A also confirms. KeyZ is a second confirm key. */
      if (e.code === 'KeyZ') {
        e.preventDefault();
        press('confirm', true);
        return;
      }
      if (textBox.active && (e.code === 'KeyA' || e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        press('confirm', true);
        return;
      }
      if (e.code === 'KeyB') {
        e.preventDefault();
        press('cancel', true);
        return;
      }
      /* FIX BATCH (battle1v1 canvas): on the direct overworld path the
       * engine currentScreen stays overworld while a battle runs, and
       * there A means left. A must still confirm while a battle is
       * active, so the battle check joins the confirm branch. */
      if (e.code === 'KeyA' && (currentScreen !== 'overworld' || (window.FED13.battle1v1 && typeof window.FED13.battle1v1.isActive === 'function' && window.FED13.battle1v1.isActive())) && !textBox.active) {
        e.preventDefault();
        press('confirm', true);
        return;
      }
      var action = keyToAction(e);
      if (!action) {
        /* Letter typing for the name entry screen. */
        var s = screens[currentScreen];
        if (s && s.onKey) { s.onKey(e); }
        return;
      }
      if (action === 'up' || action === 'down' || action === 'left' || action === 'right' || action === 'start') {
        e.preventDefault();
      }
      press(action, true);
    });
    /* V41 AUDIO: a tap anywhere is a user gesture too, so the
     * first canvas tap unlocks audio even when it never reaches
     * FED13.press. */
    document.addEventListener('pointerdown', function () {
      try { audioApi.unlock(); } catch (e) {}
    });
  }

  /* ---------- Screen manager ---------- */
  var screens = {};
  /* BUILD PATCH: delegation to the dedicated modules. When a module is
   * present, its screen owns input and drawing for that screen, and the
   * engine loop skips its own duplicate screen. If a module failed to
   * load, the engine fallback screens below still run. */
  var delegatedScreen = null;
  var delegatedOverworldStarted = false;
  /* V43 2D screen transitions: setScreen snapshots the outgoing top
   * and bottom canvases, then the loop draws the new screen with the
   * old frame wiping, irising or dissolving away over 450 ms. Kind is
   * picked by destination: creation/intro dissolve, title iris,
   * overworld wipe, everything else wipe. A same-screen setScreen
   * never transitions. */
  var screenTrans = { active: false, kind: 'wipe', start: 0, dur: 450, topSnap: null, botSnap: null };
  function screenTransSnapshot() {
    try {
      if (typeof document === 'undefined' || !topCanvas || !bottomCanvas) { return null; }
      var tc = document.createElement('canvas'); tc.width = W; tc.height = H;
      tc.getContext('2d').drawImage(topCanvas, 0, 0);
      var bc = document.createElement('canvas'); bc.width = W; bc.height = H;
      bc.getContext('2d').drawImage(bottomCanvas, 0, 0);
      return { top: tc, bot: bc };
    } catch (err) { return null; }
  }
  function screenTransStart(toName) {
    var snap = screenTransSnapshot();
    if (!snap) { return; }
    var kind = 'wipe';
    if (toName === 'title') { kind = 'iris'; }
    else if (toName === 'intro' || toName === 'creation' || toName === 'hatch') { kind = 'dissolve'; }
    screenTrans = { active: true, kind: kind, start: Date.now(), dur: 450, topSnap: snap.top, botSnap: snap.bot };
  }
  function screenTransDraw() {
    if (!screenTrans.active) { return; }
    var p = (Date.now() - screenTrans.start) / screenTrans.dur;
    if (p >= 1) { screenTrans.active = false; screenTrans.topSnap = null; screenTrans.botSnap = null; return; }
    var q = cutsceneEaseInOutCubic(p);
    var i, ctxs = [[topCtx, screenTrans.topSnap], [bottomCtx, screenTrans.botSnap]];
    for (i = 0; i < 2; i++) {
      var c = ctxs[i][0], snap = ctxs[i][1];
      if (!c || !snap) { continue; }
      c.save();
      if (screenTrans.kind === 'wipe') {
        var wLeft = W * (1 - q);
        c.beginPath(); c.rect(0, 0, wLeft, H); c.clip();
        c.drawImage(snap, 0, 0);
        c.fillStyle = '#e8c838'; c.fillRect(Math.max(0, wLeft - 2), 0, 2, H);
      } else if (screenTrans.kind === 'iris') {
        var r = 150 * (1 - q) + 2;
        c.beginPath(); c.arc(128, 96, r, 0, Math.PI * 2); c.clip();
        c.drawImage(snap, 0, 0);
        c.strokeStyle = 'rgba(232,200,56,0.8)'; c.lineWidth = 2;
        c.beginPath(); c.arc(128, 96, r, 0, Math.PI * 2); c.stroke();
      } else {
        c.globalAlpha = 1 - q;
        c.drawImage(snap, 0, 0);
      }
      c.restore();
    }
  }
  function setScreen(name, data) {
    if (!screens[name]) { name = 'title'; }
    /* V84 F-84-01: a text box opened on a departed screen must never
     * outlive the jump. The box was recorded with its owner screen
     * in showText; if the destination is a different screen, drop
     * it here (no onDone: the callback belongs to the dead screen)
     * so engine press() stops routing every A tap to textAdvance()
     * and the new screen gets its input back. Real play is
     * untouched: every live box is opened on the current screen,
     * so its owner always matches the destination, and boxes are
     * already closed before their onDone calls setScreen. */
    if (textBox.active && textBox.screen && textBox.screen !== name) { clearTextBox(); }
    if (name !== currentScreen) { screenTransStart(name); }
    /* V34: only the cutscene and story screens draw video. Any
     * other screen stops the clip, so a cutscene video never keeps
     * playing behind a battle, the overworld, or the title. */
    if (name !== 'cutscene' && name !== 'storyScene') {
      try { cutsceneVideoClear(); } catch (e) {}
    }
    /* V83 SHOP-FIX HINT PILL: the field hint is a DOM bar under the
     * canvas, so it stays visible after the overworld module stops
     * and the party, bag, bank, shop and settings screens all showed
     * the stale "Press A to ..." text. Clear it on every leave from
     * the field; the overworld render loop re-sets it on return, and
     * the world tick screen sets its own pill text each frame. */
    if (name !== 'overworld' && typeof document !== 'undefined') {
      try { var _fh = document.getElementById('fed13-field-hint'); if (_fh) { _fh.textContent = ''; } } catch (e) {}
    }
    if (delegatedScreen === 'overworld' && name !== 'overworld') {
      delegatedScreen = null;
      try { if (window.FED13.overworld && typeof window.FED13.overworld.stop === 'function') { window.FED13.overworld.stop(); } } catch (e) {}
      delegatedOverworldStarted = false;
    }
    if (name === 'overworld' && window.FED13 && window.FED13.overworld && typeof window.FED13.overworld.start === 'function') {
      currentScreen = 'overworld';
      screenData = data || null;
      delegatedScreen = 'overworld';
      try {
        if (!delegatedOverworldStarted) {
          window.FED13.overworld.init(topCanvas);
          delegatedOverworldStarted = true;
        }
        window.FED13.overworld.start();
      } catch (e) { delegatedScreen = null; delegatedOverworldStarted = false; }
      /* ROUND 2 BUG A, defense in depth: a story trigger fired from
       * inside overworld.start() (or from a map load inside it) hands
       * off to another screen, which stops the module overworld and
       * changes currentScreen. The outer call must not then overwrite
       * currentScreen back to 'overworld' and enter the engine
       * fallback overworld. If the screen moved during start(), leave
       * the new screen alone. Only a start() that threw, leaving
       * currentScreen still 'overworld', falls through to fallback. */
      if (currentScreen !== 'overworld') { return; }
      /* BANK RETURN: the overworld module only resets its own mode
       * to field when it was 'battle'. A bank screen opened from the
       * pause menu leaves it at 'menu' (or 'submenu'), so a plain
       * return would land back in the menu instead of the field.
       * Clear a stale pause-menu mode here, on the engine side of
       * the handoff. Dialogue mode is left alone: a story trigger
       * may have fired inside start(). */
      try {
        var ow = window.FED13.overworld;
        if (ow && ow.state && (ow.state.mode === 'menu' || ow.state.mode === 'submenu')) {
          ow.state.mode = 'field';
          ow.state.submenu = null;
          ow.state.dialogue = null;
        }
      } catch (e) {}
      /* V41 AUDIO: back in the field, the map and period pick
       * the music again. */
      try { audioApi.playMusicForOverworld(); } catch (e) {}
      if (delegatedScreen) { return; }
    }
    if (delegatedScreen && name !== 'overworld' && name !== 'battle1v1' && name !== 'grid') {
      /* COLD OPEN POLISH: leaving a delegated battle or grid screen
       * for an engine screen (title, intro, creation, menu). The
       * battle module already ended, so the engine loop must draw
       * again. Without this, the intro farewell after a cold open
       * battle would never draw, because the loop skips drawing
       * while delegatedScreen is set. */
      delegatedScreen = null;
    }
    currentScreen = name;
    screenData = data || null;
    var s = screens[name];
    if (s && s.enter) { s.enter(data); }
    /* V41 AUDIO: scene music. The screen that just entered owns
     * the track; a screen with no track leaves the current music
     * alone. The overworld reads its own map and period, and
     * battles set theirs in their own modules. The currentScreen
     * guard skips this when enter() redirected to another screen,
     * so the redirect target keeps its own track. */
    try {
      if (currentScreen === name) {
        if (name === 'overworld') { audioApi.playMusicForOverworld(); }
        else {
          var screenTrack = audioApi.musicForScreen(name, data);
          if (screenTrack) { audioApi.playMusic(screenTrack); }
        }
      }
    } catch (e) {}
    /* V94 M9: the location pill is a DOM bar, and the overworld
     * render loop that refreshes it stops the moment the field is
     * left, so a teleport into a story chain, a shop, a battle or
     * a trial left the pill showing the old town for the whole
     * visit. Refresh it on every screen change from the live
     * overworld map and period; setLocationHeader itself skips
     * before the first field entry, so the title pill is untouched. */
    try {
      /* V218: story scenes name their own location in
       * storyPlayLines; refreshing from the overworld map here
       * would repaint the last town over it. */
      if (name !== 'storyScene' && window.FED13 && window.FED13.overworld && typeof window.FED13.overworld.setLocationHeader === 'function') {
        window.FED13.overworld.setLocationHeader();
      }
    } catch (e) {}
  }

  /* ---------- Shared menu drawing ---------- */
  function drawMenuList(ctx, title, items, selected, y0, showIndex, x0, maxRight) {
    var tx = (typeof x0 === 'number') ? x0 : 10;
    drawText(ctx, title, tx, 10, '#fff', '12px monospace');
    if (menuSelAnim.sel !== selected) { menuSelAnim.sel = selected; menuSelAnim.at = Date.now(); }
    var selSlide = (1 - cutsceneEaseOutCubic((Date.now() - menuSelAnim.at) / 180)) * 10;
    var selPulse = 0.5 + 0.5 * Math.sin(Date.now() / 420);
    for (var i = 0; i < items.length; i++) {
      var y = y0 + i * 14;
      if (y > H - 16) { break; }
      if (i === selected) {
        /* V43: the selected row slides in from the left, its gold
         * bar grows to full width, and its border breathes. */
        /* V144: optional maxRight caps the gold bar inside a panel
         * border (World Tick panel interior ends at x 241); the
         * slide offset comes off the width so the bar never crosses
         * that edge mid-animation either. */
        var barRight = (typeof maxRight === 'number') ? maxRight : W - 6;
        var barW = Math.max(0, (barRight - (tx - 4)) * cutsceneEaseOutCubic(Math.min(1, (Date.now() - menuSelAnim.at) / 180) * 0.6 + 0.4) - selSlide);
        ctx.fillStyle = '#e8c838';
        ctx.fillRect(tx - 4 + selSlide, y - 1, barW, 13);
        ctx.strokeStyle = 'rgba(32,36,42,' + (0.6 + 0.4 * selPulse).toFixed(3) + ')';
        ctx.lineWidth = 1;
        ctx.strokeRect(tx - 3.5 + selSlide, y - 0.5, barW - 1, 12);
        drawText(ctx, '> ' + items[i], tx + selSlide, y, '#101030', 'bold 10px monospace');
      } else {
        drawText(ctx, '  ' + items[i], tx, y, '#d8d8f0');
      }
    }
    if (showIndex) {
      drawText(ctx, String(selected + 1) + ' / ' + items.length, W - 52, H - 14, '#8888aa');
    }
  }
  function drawBottomHint(ctx, text) {
    /* Hint sits on its own dark strip so it reads over bright art
     * (floor tiles, gold counter) instead of washing out on it. */
    ctx.fillStyle = 'rgba(5,5,15,0.62)';
    ctx.fillRect(0, H - 16, W, 16);
    drawText(ctx, text, 10, H - 14, '#c8c8e8');
  }
  /* V9-SYS: shared Are you sure? panel. Any screen guarding a
   * destructive or irreversible action draws this on the bottom
   * screen: a gold title, plain lines saying exactly what will
   * happen and what will be lost, then Yes and No. Destructive
   * callers pass sel defaulted to 1 (No), so an accidental A press
   * backs out instead of destroying something. B or X also backs
   * out. The one exception is the egg pick confirm: picking an egg
   * is forward progress, not destruction, so it passes sel 0 (Yes)
   * and a straight A press picks the egg. The bank sell flow keeps
   * its own two step confirms; this panel is the same pattern for
   * the other guarded actions, not a second copy of the sell flow. */
  var CONFIRM_ITEMS = ['Yes', 'No'];
  function drawConfirmPanel(ctx, title, lines, sel) {
    clearScreen(ctx, '#0a0a1e');
    drawText(ctx, title, 10, 10, '#e8c838', '12px monospace');
    ctx.font = '10px monospace';
    var y = 30;
    for (var i = 0; i < lines.length; i++) {
      var sub = wrapLines(ctx, lines[i], W - 20);
      for (var j = 0; j < sub.length; j++) {
        drawText(ctx, sub[j], 10, y, '#fff');
        y += 13;
      }
    }
    drawMenuList(ctx, '', CONFIRM_ITEMS, sel, y + 6, false);
    drawBottomHint(ctx, 'B: advance A: choose');
  }
  function drawTopBanner(ctx, title, sub) {
    clearScreen(ctx, '#0a0a1e');
    drawText(ctx, title, 10, 10, '#e8c838', fitBannerFont(ctx, title, W - 20, 14, 10));
    if (sub) { drawText(ctx, sub, 10, 30, '#c8c8e8', fitBannerFont(ctx, sub, W - 20, 10, 8)); }
  }
  /* DIALOGUE-FIT v9: banner text used to draw unwrapped at a fixed size,
   * so a long subtitle ran off the right edge of the screen ("Saltquay
   * guild hall. First card on the bo"). Shrink it to fit in one line
   * instead; the layout has no room for a second subtitle line.
   * Returns a font string; leaves ctx.font at the fitted size. */
  function fitBannerFont(ctx, text, maxW, startPx, minPx) {
    var px = startPx;
    while (px > minPx) {
      ctx.font = px + 'px monospace';
      if (ctx.measureText(text).width <= maxW) { break; }
      px--;
    }
    return px + 'px monospace';
  }

  /* ---------- TITLE SCREEN ---------- */
  var titleSel = 0;
  var titleMode = 'menu'; /* menu or confirmNewGame. Options is now the full settings screen (screens.settings), opened from the title menu and the pause menu. */
  var titleMenuOpened = false; /* PRESS START shows until the first non-cancel press opens the menu. */
  /* V9-SYS: New Game confirm selection. 1 is No, the default, so an
   * accidental A press keeps the saved game. */
  var titleConfirmSel = 1;
  /* ---------- SETTINGS (W5 v11 redo) ----------
   * The old screen had two rows, nothing persisted, and Sound flipped
   * a boolean nothing read (no audio engine existed). The new store
   * lives in localStorage key fed13_settings_v1, separate from the
   * game save, so settings survive with no save on file and survive
   * a save being replaced. Every change saves and applies at once.
   * Battle speed mirrors into state.battleSpeed and localStorage
   * fed13_battle_speed, the keys battle1v1.js and grid.js already
   * read when a battle starts, so the next battle opens at the
   * chosen speed. Trial, Elite, Champion and Crown battles still
   * force 1x by their own reset rules. */
  var SETTINGS_KEY = 'fed13_settings_v1';
  var DEFAULT_SETTINGS = { textSpeed: 'slow', sound: true, battleSpeed: 1, confirmPrompts: true, brightness: 'normal' };
  var settingsFromDisk = false;
  function loadSettings() {
    var out = {};
    for (var k in DEFAULT_SETTINGS) { out[k] = DEFAULT_SETTINGS[k]; }
    try {
      var raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) { return out; }
      var saved = JSON.parse(raw);
      if (!saved || typeof saved !== 'object') { return out; }
      settingsFromDisk = true;
      if (saved.textSpeed === 'slow' || saved.textSpeed === 'normal' || saved.textSpeed === 'fast' || saved.textSpeed === 'instant') { out.textSpeed = saved.textSpeed; }
      if (typeof saved.sound === 'boolean') { out.sound = saved.sound; }
      if (saved.battleSpeed === 1 || saved.battleSpeed === 2 || saved.battleSpeed === 4) { out.battleSpeed = saved.battleSpeed; }
      if (typeof saved.confirmPrompts === 'boolean') { out.confirmPrompts = saved.confirmPrompts; }
      if (saved.brightness === 'dim' || saved.brightness === 'normal' || saved.brightness === 'bright') { out.brightness = saved.brightness; }
    } catch (e) { /* corrupt settings: defaults stand */ }
    return out;
  }
  var options = loadSettings();
  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(options)); } catch (e) { /* storage unavailable */ }
  }
  function brightnessFilter() {
    if (options.brightness === 'dim') { return 'brightness(0.72)'; }
    if (options.brightness === 'bright') { return 'brightness(1.28)'; }
    return 'brightness(1)';
  }
  function applySettings() {
    textBox.speedSetting = options.textSpeed;
    var f = brightnessFilter();
    try { if (topCanvas) { topCanvas.style.filter = f; } } catch (e) {}
    try { if (bottomCanvas) { bottomCanvas.style.filter = f; } } catch (e) {}
    /* Battle speed default: mirrored where both battle modules look
     * when a battle starts. The live speed buttons and F key still
     * change speed mid-battle, and those writes update the same keys,
     * so a mid-battle change sticks as the new default. */
    try { if (state) { state.battleSpeed = options.battleSpeed; } } catch (e) {}
    try { localStorage.setItem('fed13_battle_speed', String(options.battleSpeed)); } catch (e) {}
    /* V41 AUDIO: a Sound change pauses or resumes the music at
     * once, so the toggle is audible, not decorative. */
    try { if (typeof audioApi !== 'undefined' && audioApi && typeof audioApi.applyMuteState === 'function') { audioApi.applyMuteState(); } } catch (e) {}
  }
  function resetSettings() {
    for (var k in DEFAULT_SETTINGS) { options[k] = DEFAULT_SETTINGS[k]; }
    saveSettings();
    applySettings();
  }
  /* First run with no settings file: adopt a battle speed the player
   * already picked mid-battle (F key or speed button), instead of
   * silently forcing 1x over it. Runs once, in init, after loadGame. */
  function adoptRememberedBattleSpeed() {
    if (settingsFromDisk) { return; }
    var n = 0;
    try { if (state && (state.battleSpeed === 1 || state.battleSpeed === 2 || state.battleSpeed === 4)) { n = state.battleSpeed; } } catch (e) {}
    if (!n) {
      try { var raw = localStorage.getItem('fed13_battle_speed'); var p = parseInt(raw, 10); if (p === 1 || p === 2 || p === 4) { n = p; } } catch (e) {}
    }
    if (n && n !== options.battleSpeed) { options.battleSpeed = n; saveSettings(); }
  }
  /* ---------- AUDIO (V41, HTMLAudio) ----------
   * The first real audio system: 14 music loops and 12 effects
   * as MP3 files under assets/music and assets/sfx, played with
   * plain HTMLAudio elements, no new dependencies. One Audio
   * element carries the music loop, short effects use a small
   * per-name pool so rapid taps never stack or cut each other
   * off. Nothing plays before the first user gesture: playMusic
   * and playSfx both park their request until unlock() runs, and
   * unlock() is called from FED13.press and from the first
   * keydown or pointerdown, so browser autoplay rules are never
   * fought. The pending track starts 100ms after unlock, not at
   * once: a gesture that switches screens in the same instant
   * (title tap to New Game) supersedes the pending track first,
   * so its fetch never starts and is never aborted mid-flight.
   * Every call is guarded, so a missing file or a
   * blocked play() can never throw into game code. Mute is the
   * Sound setting (options.sound): OFF pauses the music and
   * silences effects, and it persists in fed13_settings_v1 like
   * every other setting. */
  var MUSIC_TRACKS = {
    'title-theme': 'assets/music/title-theme.mp3',
    'town-overworld': 'assets/music/town-overworld.mp3',
    'exploration': 'assets/music/exploration.mp3',
    'dungeon-cave': 'assets/music/dungeon-cave.mp3',
    'harbor-sailing': 'assets/music/harbor-sailing.mp3',
    'battle-wild': 'assets/music/battle-wild.mp3',
    'battle-boss': 'assets/music/battle-boss.mp3',
    'victory-fanfare': 'assets/music/victory-fanfare.mp3',
    'defeat': 'assets/music/defeat.mp3',
    'emotional-cutscene': 'assets/music/emotional-cutscene.mp3',
    'night-calm': 'assets/music/night-calm.mp3',
    'shop-menu': 'assets/music/shop-menu.mp3',
    'mystery': 'assets/music/mystery.mp3',
    'festival': 'assets/music/festival.mp3'
  };
  var SFX_FILES = {
    'confirm': 'assets/sfx/sfx-confirm.mp3',
    'cancel': 'assets/sfx/sfx-cancel.mp3',
    'menu-move': 'assets/sfx/sfx-menu-move.mp3',
    'footstep': 'assets/sfx/sfx-footstep.mp3',
    'hit': 'assets/sfx/sfx-hit.mp3',
    'heal': 'assets/sfx/sfx-heal.mp3',
    'level-up': 'assets/sfx/sfx-level-up.mp3',
    'catch': 'assets/sfx/sfx-catch.mp3',
    'door': 'assets/sfx/sfx-door.mp3',
    'coin': 'assets/sfx/sfx-coin.mp3',
    'battle-start': 'assets/sfx/sfx-battle-start.mp3',
    'fanfare': 'assets/sfx/sfx-fanfare.mp3'
  };
  /* Legacy battle bleep names map to the real effects. lose and
   * wobble have no MP3 sting, so they keep the old WebAudio bleep
   * as a fallback instead of going silent. */
  var LEGACY_SFX_MAP = { select: 'confirm', confirm: 'confirm', cancel: 'cancel', attack: 'hit', heal: 'heal', catch: 'catch', levelup: 'level-up', move: 'menu-move' };
  var MUSIC_VOLUME = 0.5;
  var SFX_VOLUME = 0.9;
  var FOOTSTEP_VOLUME = 0.3;
  var FOOTSTEP_MIN_MS = 260;
  var audioUnlocked = false;
  var musicEl = null;
  var musicSrcTrack = null;
  var currentMusicTrack = null;
  var pendingMusicTrack = null;
  /* V58 FANFARE ABORT FIX: the victory fanfare used to play on the
   * single shared music element, so the track switch right after
   * a win (overworld music, trial result screen) re-src'd that
   * element while the fanfare fetch was still in flight and the
   * browser aborted it: the win went silent, and the abort
   * logged as a failed request. The fanfare now plays on its own
   * dedicated element, never re-src'd by a loop switch. The loop
   * pauses while the fanfare plays and resumes after it. A loop
   * switch that arrives during the sting parks as
   * deferredLoopTrack and starts once the fanfare has played its
   * floor (FANFARE_MIN_MS of audio), never by cutting the fetch.
   * loopTrack is the last loop track asked for; currentMusicTrack
   * keeps meaning the loop track the game wants, never the
   * fanfare, so mute and unmute resume the loop, not the sting. */
  var fanfareEl = null;
  var fanfareSrcTrack = null;
  var fanfareActive = false;
  var fanfareRequested = false;
  var fanfarePlayed = false;
  var fanfareStartedAt = 0;
  var fanfareResumeTimer = null;
  var loopTrack = null;
  var deferredLoopTrack = null;
  var FANFARE_MIN_MS = 4000;
  var FANFARE_STALL_MS = 30000;
  var sfxPool = {};
  var sfxPoolIndex = {};
  var lastFootstepAt = 0;
  var audioCtx = null;
  var AUDIO_TONES = { select: [660, 0.06], confirm: [880, 0.08], cancel: [330, 0.08], attack: [180, 0.12], heal: [523, 0.12], catch: [990, 0.1], lose: [220, 0.2], levelup: [784, 0.15], wobble: [440, 0.1] };
  function audioContext() {
    if (audioCtx) {
      try { if (audioCtx.state === 'suspended') { audioCtx.resume(); } } catch (e) {}
      return audioCtx;
    }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { return null; }
      audioCtx = new AC();
      return audioCtx;
    } catch (e) { return null; }
  }
  function musicElement() {
    if (musicEl) { return musicEl; }
    try {
      musicEl = new Audio();
      musicEl.loop = true;
      musicEl.volume = MUSIC_VOLUME;
      musicEl.preload = 'auto';
    } catch (e) { musicEl = null; }
    return musicEl;
  }
  function fanfareElement() {
    if (fanfareEl) { return fanfareEl; }
    try {
      fanfareEl = new Audio();
      fanfareEl.loop = false;
      fanfareEl.volume = MUSIC_VOLUME;
      fanfareEl.preload = 'auto';
      fanfareEl.addEventListener('playing', function () { fanfarePlayed = true; });
      fanfareEl.addEventListener('ended', function () { onFanfareDone(); });
      fanfareEl.addEventListener('error', function () { onFanfareDone(); });
    } catch (e) { fanfareEl = null; }
    return fanfareEl;
  }
  /* V134 MUSIC ABORT FIX: the fully-buffered test, shared by every
   * pause site below. Same test as the V118 playMusic guard:
   * readyState 4 (HAVE_ENOUGH_DATA) is not "fetch finished" (a
   * throttled fetch reaches 4 while the tail is still streaming),
   * so only a fully buffered element is safe to pause. Pausing a
   * loading element aborts its fetch with net::ERR_ABORTED: the
   * v134 music probe proved it 4 times at element level (retired
   * battle-wild paused at 12.28/75s buffered, retired festival
   * paused at 0/75s by the 30s backstop, fanfare paused at 0/60s
   * by the M3 mute, retired town-overworld paused at 47.74/75s).
   * A track with no metadata yet (duration NaN) fails safe: not
   * fully buffered, so it is muted instead of paused. */
  function musicFullyBuffered(el) {
    try {
      return !!(el && el.duration && el.buffered && el.buffered.length &&
        el.buffered.end(el.buffered.length - 1) >= el.duration - 0.25);
    } catch (e) { return false; }
  }
  /* V134 MUSIC ABORT FIX: pause a music element only when its fetch
   * is fully buffered. A loading element is muted (volume 0) instead
   * and left alone: muting stops the sound at once, pausing aborts
   * the fetch. Callers that restart the track (playMusic, playFanfare)
   * restore MUSIC_VOLUME, so the mute never sticks past the switch. */
  function pauseMusicEl(el) {
    if (!el || el.paused) { return; }
    try {
      if (musicFullyBuffered(el)) { el.pause(); }
      else { el.volume = 0; }
    } catch (e) {}
  }
  function stopFanfare() {
    fanfareActive = false;
    if (fanfareResumeTimer) { clearTimeout(fanfareResumeTimer); fanfareResumeTimer = null; }
    if (fanfareEl) {
      /* V134: never pause or seek a loading fanfare element. The M3
       * mute probe paused it at readyState 0 with nothing buffered
       * and the fetch aborted. Mute it instead; pause and rewind
       * only once the fetch has fully arrived. A muted fanfare that
       * keeps playing silently ends on its own and onFanfareDone
       * returns early, since fanfareActive is already false. */
      try { fanfareEl.volume = 0; } catch (e) {}
      if (musicFullyBuffered(fanfareEl)) {
        try { fanfareEl.pause(); } catch (e) {}
        try { if (fanfareEl.currentTime > 0) { fanfareEl.currentTime = 0; } } catch (e) {}
      }
    }
  }
  /* The fanfare finished or failed: resume the loop track that was
   * parked during the sting, or the last loop track if none was. */
  function onFanfareDone() {
    if (!fanfareActive) { return; }
    var track = deferredLoopTrack || loopTrack || currentMusicTrack;
    stopFanfare();
    deferredLoopTrack = null;
    if (track && options.sound && audioUnlocked) { audioApi.playMusic(track); }
  }
  /* A loop switch arrived while the fanfare plays. Start the loop
   * only once the sting has played its floor; otherwise wait out
   * the rest of the floor and re-check, so a fast press-through
   * never cuts the fanfare short and a slow fetch never stalls
   * the loop. The check reads currentTime, not the paused flag:
   * the element is still paused in the instant after play() while
   * its fetch runs, and cutting there would re-create the abort.
   * A fetch stalled past FANFARE_STALL_MS gives up and resumes
   * the loop instead of holding the music silent forever. A
   * fanfare that never starts (rejected play, error) resumes the
   * loop at once through onFanfareDone. */
  function resumeLoopAfterFanfare() {
    if (!fanfareActive) { return; }
    var playedMs = 0;
    try { playedMs = fanfareEl ? fanfareEl.currentTime * 1000 : 0; } catch (e) {}
    if (!fanfareEl || fanfareEl.ended || playedMs >= FANFARE_MIN_MS ||
        (fanfareStartedAt && Date.now() - fanfareStartedAt > FANFARE_STALL_MS)) {
      onFanfareDone();
      return;
    }
    if (fanfareResumeTimer) { return; }
    var wait = Math.max(0, FANFARE_MIN_MS - playedMs);
    fanfareResumeTimer = setTimeout(function () {
      fanfareResumeTimer = null;
      resumeLoopAfterFanfare();
    }, wait + 50);
  }
  /* Victory fanfare on its own element. The loop pauses first so
   * the sting plays alone, and no later track switch can re-src
   * this element mid-fetch. A replay only seeks when the element
   * has actually played: seeking a fresh element whose fetch is
   * still in flight can abort that fetch, the same class of bug
   * as the shared element re-src. */
  function playFanfare() {
    fanfareRequested = true;
    if (!audioUnlocked || !options.sound) {
      pendingMusicTrack = 'victory-fanfare';
      /* V134: same gate as the sounding branch below. */
      pauseMusicEl(musicEl);
      return false;
    }
    var el = fanfareElement();
    if (!el) { return false; }
    pendingMusicTrack = null;
    try {
      /* V134: the loop pauses for the sting, but never by pausing a
       * loading element (see musicFullyBuffered). A loading loop is
       * muted instead; playMusic restores its volume on resume. */
      pauseMusicEl(musicEl);
      if (fanfareSrcTrack !== 'victory-fanfare') { el.src = MUSIC_TRACKS['victory-fanfare']; fanfareSrcTrack = 'victory-fanfare'; }
      el.loop = false;
      el.volume = MUSIC_VOLUME;
      try { if (el.currentTime > 0) { el.currentTime = 0; } } catch (e) {}
      fanfareActive = true;
      fanfareStartedAt = Date.now();
      var p = el.play();
      if (p && typeof p.catch === 'function') { p.catch(function () { onFanfareDone(); }); }
      return true;
    } catch (e) { return false; }
  }
  function sfxElement(name) {
    var pool = sfxPool[name];
    if (!pool) {
      pool = [];
      sfxPool[name] = pool;
      sfxPoolIndex[name] = 0;
    }
    var idx = sfxPoolIndex[name] % 3;
    sfxPoolIndex[name] = idx + 1;
    if (!pool[idx]) {
      try {
        var el = new Audio();
        el.src = SFX_FILES[name];
        el.preload = 'auto';
        pool[idx] = el;
      } catch (e) { return null; }
    }
    return pool[idx];
  }
  function stopAllSfx() {
    /* V47: pause every pooled SFX element and rewind it, so a
     * sound already playing stops the moment mute engages instead
     * of finishing. Unmuting never resumes a stopped effect. */
    for (var name in sfxPool) {
      var pool = sfxPool[name];
      if (!pool) { continue; }
      for (var i = 0; i < pool.length; i++) {
        var el = pool[i];
        if (!el) { continue; }
        try { el.pause(); } catch (e) {}
        try { el.currentTime = 0; } catch (e) {}
      }
    }
  }
  /* V61 AUDIO ABORT FIX: retired music elements. A track switch
   * that lands while the old track's fetch is still in flight
   * retires the loading element instead of re-srcing it. The
   * element is MUTED (volume 0), never paused: it keeps playing
   * silently, so the browser finishes its fetch instead of
   * cancelling it with net::ERR_ABORTED. Pausing a loading
   * element is not safe: run 3 of the v61 cottage re-probe still
   * aborted the town-overworld fetch 308ms after it started,
   * with the pause as the only touch on the element (the same
   * pause was harmless in runs 1 and 2, so it is a race on the
   * fetch phase, not a clean rule). A muted playing element's
   * fetch always completes (proved by the standalone test: the
   * muted element reached canplaythrough and played on silently
   * with no failed request). The reference is held until the
   * fetch settles (canplaythrough or error) or a 30s backstop
   * fires, and only then is the element paused and released:
   * dropping the reference while the fetch is in flight would
   * let the collector cancel it, which logs the same abort. */
  var retiredMusicEls = [];
  function retireMusicElement(oldEl) {
    if (!oldEl) { return; }
    try { oldEl.volume = 0; } catch (e) {}
    var entry = { el: oldEl, timer: null, done: false, rearms: 0 };
    /* V134 MUSIC ABORT FIX: release only when the fetch has settled.
     * The old release paused on canplaythrough, but canplaythrough
     * fires while the tail is still streaming (v134 probe: retired
     * battle-wild released at 12.28/75s buffered, retired
     * town-overworld at 47.74/75s), and the 30s backstop fired
     * regardless of buffering (retired festival released at 0/75s).
     * Both paused a loading element and aborted its fetch with
     * net::ERR_ABORTED. Now a not-yet-buffered element is left
     * alone (muted, still fetching): progress and canplaythrough
     * only release once it IS fully buffered, and the backstop
     * re-arms instead of pausing. An errored fetch releases at
     * once: there is nothing left to abort. After 10 backstop
     * re-arms (5 minutes stalled) the reference is dropped WITHOUT
     * pausing, so no game-code pause ever aborts a fetch. */
    function onSettled() {
      if (entry.done) { return; }
      if (musicFullyBuffered(oldEl)) { release(); }
    }
    function onError() { release(); }
    function onBackstop() {
      if (entry.done) { return; }
      if (musicFullyBuffered(oldEl)) { release(); return; }
      entry.rearms++;
      if (entry.rearms > 10) {
        entry.done = true;
        if (entry.timer) { clearTimeout(entry.timer); entry.timer = null; }
        try { oldEl.removeEventListener('canplaythrough', onSettled); } catch (e) {}
        try { oldEl.removeEventListener('progress', onSettled); } catch (e) {}
        try { oldEl.removeEventListener('error', onError); } catch (e) {}
        var di = retiredMusicEls.indexOf(entry);
        if (di >= 0) { retiredMusicEls.splice(di, 1); }
        return;
      }
      entry.timer = setTimeout(onBackstop, 30000);
    }
    function release() {
      if (entry.done) { return; }
      entry.done = true;
      if (entry.timer) { clearTimeout(entry.timer); entry.timer = null; }
      try { oldEl.removeEventListener('canplaythrough', onSettled); } catch (e) {}
      try { oldEl.removeEventListener('progress', onSettled); } catch (e) {}
      try { oldEl.removeEventListener('error', onError); } catch (e) {}
      /* The fetch has settled, so pausing now cannot abort it. */
      try { oldEl.pause(); } catch (e) {}
      var i = retiredMusicEls.indexOf(entry);
      if (i >= 0) { retiredMusicEls.splice(i, 1); }
    }
    try { oldEl.addEventListener('canplaythrough', onSettled); } catch (e) {}
    try { oldEl.addEventListener('progress', onSettled); } catch (e) {}
    try { oldEl.addEventListener('error', onError); } catch (e) {}
    entry.timer = setTimeout(onBackstop, 30000);
    retiredMusicEls.push(entry);
  }
  var audioApi = {
    enabled: function () { return !!options.sound; },
    isMuted: function () { return !options.sound; },
    unlock: function () {
      if (audioUnlocked) { return; }
      audioUnlocked = true;
      if (!options.sound) { return; }
      if (pendingMusicTrack) {
        /* V42 AUDIO ABORT FIX: do not start the pending track in
         * the same gesture that may switch screens. A tap on the
         * title canvas unlocks audio on pointerdown and then, in
         * the same click, starts New Game, whose intro switches
         * the same music element to emotional-cutscene: the
         * in-flight title-theme fetch was aborted and logged as a
         * requestfailed. Defer the pending start, long enough for
         * the gesture's screen switch to land first: playMusic for
         * the new screen clears pendingMusicTrack, and the deferred
         * start then sees nothing pending and stays silent, so
         * title-theme is never fetched. A gesture that switches no
         * screen leaves the pending track standing and it plays as
         * before, a beat later. V61: the defer is 500ms, not
         * 100ms. A walk tap unlocks audio and the step it causes
         * can land the player on a house stand, whose auto-enter
         * switches the track about 350ms later, after the pending
         * fetch already started (v60 cottage flow: town-overworld
         * fetch aborted by the dungeon-cave switch). 500ms lets
         * that switch land first, so the pending track is cleared
         * and never fetched. A switch landing after the defer is
         * still safe: playMusic never re-srcs a loading element
         * (see the V61 guard there). */
        var track = pendingMusicTrack;
        setTimeout(function () {
          if (pendingMusicTrack === track) { audioApi.playMusic(track); }
        }, 500);
        return;
      }
      if (currentMusicTrack) { audioApi.applyMuteState(); }
    },
    playMusic: function (track) {
      if (!track || !MUSIC_TRACKS[track]) { return false; }
      /* V58: the victory fanfare plays on its own element, never
       * on the shared loop element, so a track switch can never
       * re-src it mid-fetch. */
      if (track === 'victory-fanfare') { return playFanfare(); }
      loopTrack = track;
      if (fanfareActive) {
        /* A loop switch during the sting parks the new track
         * instead of touching the loop element: the fanfare keeps
         * playing, and the loop starts once the sting has played
         * its floor. currentMusicTrack still records the loop the
         * game wants, so mute and unmute stay consistent. */
        deferredLoopTrack = track;
        currentMusicTrack = track;
        resumeLoopAfterFanfare();
        return true;
      }
      if (track === currentMusicTrack && musicEl && !musicEl.paused) { return true; }
      if (!audioUnlocked || !options.sound) {
        pendingMusicTrack = track;
        /* V134: never pause a loading loop element here either. */
        pauseMusicEl(musicEl);
        return false;
      }
      var el = musicElement();
      if (!el) { return false; }
      pendingMusicTrack = null;
      /* V61 AUDIO ABORT FIX: never re-src the shared music element
       * while the previous track's fetch is still in flight. A
       * re-src then aborts that fetch and logs net::ERR_ABORTED
       * (v60 cottage flow, proved by element-level logging: the
       * unlock timer starts town-overworld, and the cottage
       * auto-enter switches to dungeon-cave about 350ms later
       * while the 1.8MB fetch is still downloading, readyState 1,
       * nothing played yet). The v60 diagnosis blamed a same-track
       * re-request; the log shows the same-track call is harmless
       * (no src-set, the playing guard returns first) and the
       * abort is a cross-track re-src. Retire the loading element
       * instead (muted, never paused, so its fetch completes) and
       * start the new track on a fresh element, which fetches and
       * plays on its own schedule. A switch after the old fetch
       * finished (readyState 4) still takes the fast re-src path
       * below.
       * V118: readyState 4 (HAVE_ENOUGH_DATA) is not "fetch
       * finished": under a slow fetch the element reaches 4 while
       * the HTTP request is still streaming the tail (music probe
       * 3: rs 4 with responseEnd null), and the fast re-src below
       * then cancels that request with net::ERR_ABORTED. Only take
       * the fast path when the outgoing track is fully buffered;
       * otherwise retire it like a loading element (probe 4: the
       * retire path is clean under throttle). A track with no
       * metadata yet (duration NaN) fails safe into retire. */
      try {
        var oldFullyBuffered = false;
        try {
          oldFullyBuffered = !!(el.duration && el.buffered && el.buffered.length &&
            el.buffered.end(el.buffered.length - 1) >= el.duration - 0.25);
        } catch (e) { oldFullyBuffered = false; }
        if (musicSrcTrack && musicSrcTrack !== track && !oldFullyBuffered) {
          retireMusicElement(el);
          musicEl = null;
          musicSrcTrack = null;
          el = musicElement();
          if (!el) { return false; }
        }
      } catch (e) {}
      try {
        if (musicSrcTrack !== track) { el.src = MUSIC_TRACKS[track]; musicSrcTrack = track; }
        el.loop = true;
        el.volume = MUSIC_VOLUME;
        currentMusicTrack = track;
        var p = el.play();
        if (p && typeof p.catch === 'function') { p.catch(function () {}); }
        return true;
      } catch (e) { return false; }
    },
    playSfx: function (name) {
      if (!name || !SFX_FILES[name]) { return false; }
      if (!options.sound || !audioUnlocked) { return false; }
      var el = sfxElement(name);
      if (!el) { return false; }
      try {
        el.volume = (name === 'footstep') ? FOOTSTEP_VOLUME : SFX_VOLUME;
        /* V58: only seek when the element has actually played. A
         * seek on a fresh pool element whose fetch is still in
         * flight can abort that fetch, the same class of bug as
         * the shared music element re-src; a fresh element is
         * already at 0, so skipping the seek changes nothing. */
        if (el.currentTime > 0) { el.currentTime = 0; }
        var p = el.play();
        if (p && typeof p.catch === 'function') { p.catch(function () {}); }
        return true;
      } catch (e) { return false; }
    },
    playFootstep: function () {
      var now = Date.now();
      if (now - lastFootstepAt < FOOTSTEP_MIN_MS) { return false; }
      lastFootstepAt = now;
      return audioApi.playSfx('footstep');
    },
    applyMuteState: function () {
      if (!options.sound) {
        /* V134: muting pauses the loop only when its fetch has
         * fully arrived; a loading loop is muted, not paused. */
        pauseMusicEl(musicEl);
        /* V47: mute used to stop only the music. An SFX already
         * playing, the confirm click fired by the mute toggle
         * itself, played to completion. Stop every pooled SFX
         * element in flight too, so mute cuts sound at once. */
        try { stopAllSfx(); } catch (e) {}
        /* V58: mute cuts the fanfare too, in flight. Clearing the
         * active flag stops the ended handler resuming the loop
         * later; the loop resumes on unmute through the track
         * below. */
        try { stopFanfare(); } catch (e) {}
        return;
      }
      if (!audioUnlocked) { return; }
      var track = pendingMusicTrack || currentMusicTrack;
      if (track) { audioApi.playMusic(track); }
    },
    setMuted: function (muted) {
      options.sound = !muted;
      saveSettings();
      applySettings();
      return !options.sound;
    },
    toggleMute: function () { return audioApi.setMuted(!audioApi.isMuted()); },
    /* V58: read-only music state for verification. The fanfare
     * lives on its own element, so the loop element alone cannot
     * show whether a win sting fetched and played. */
    musicState: function () {
      var f = null;
      try {
        if (fanfareEl) {
          f = { active: fanfareActive, src: fanfareSrcTrack, currentTime: +fanfareEl.currentTime.toFixed(2), duration: fanfareEl.duration, paused: fanfareEl.paused, ended: fanfareEl.ended, readyState: fanfareEl.readyState, played: fanfarePlayed };
        } else {
          f = { active: fanfareActive, src: fanfareSrcTrack, played: fanfarePlayed };
        }
      } catch (e) { f = { active: fanfareActive, error: String(e) }; }
      var m = null;
      try {
        if (musicEl) { m = { src: musicSrcTrack, currentTime: +musicEl.currentTime.toFixed(2), paused: musicEl.paused, readyState: musicEl.readyState }; }
      } catch (e) { m = { error: String(e) }; }
      return { track: currentMusicTrack, loopTrack: loopTrack, deferredLoopTrack: deferredLoopTrack, pending: pendingMusicTrack, unlocked: audioUnlocked, sound: !!options.sound, music: m, fanfare: f };
    },
    /* V58: true when the music system is healthy. A fanfare that
     * was requested must have fetched and played (played flag set
     * by its playing event) instead of being aborted by a track
     * switch; with no fanfare requested yet, there is nothing to
     * fail. Loop state is reported alongside for the driver. */
    musicDiagnosis: function () {
      var st = audioApi.musicState();
      var fanfareOk = !fanfareRequested || !!fanfarePlayed;
      return { ok: fanfareOk, fanfareRequested: fanfareRequested, fanfarePlayed: fanfarePlayed, fanfareOk: fanfareOk, track: st.track, loopTrack: st.loopTrack, deferredLoopTrack: st.deferredLoopTrack, fanfare: st.fanfare, music: st.music };
    },
    musicForOverworld: function () {
      var ow = null;
      try { ow = (window.FED13 && window.FED13.overworld && window.FED13.overworld.state) || null; } catch (e) { ow = null; }
      if (!ow || !ow.mapId) { return null; }
      if (ow.period === 'night') { return 'night-calm'; }
      if (ow.mapId === 'harbor_house' || ow.mapId === 'saltquay_cottage' || ow.mapId === 'gatehollow_home') { return 'dungeon-cave'; }
      if (ow.mapId === 'road') { return 'exploration'; }
      if (ow.mapId === 'saltquay' && ow.player && typeof ow.player.y === 'number' && ow.player.y >= 10) { return 'harbor-sailing'; }
      /* V81 E-19: Saltquay in daylight plays the festival track.
       * Saltquay is the market town, so the market track fits the
       * town rows. Night still wins: the night check above returns
       * night-calm first. Harbor rows (y >= 10) still win too: the
       * harbor-sailing check above returns first. Interiors are
       * separate maps and never reach this line. */
      if (ow.mapId === 'saltquay') { return 'festival'; }
      if (ow.mapId === 'gatehollow' || ow.mapId === 'dreamrest' || ow.mapId === 'cragfall' || ow.mapId === 'saltquay') { return 'town-overworld'; }
      return null;
    },
    playMusicForOverworld: function () {
      var track = audioApi.musicForOverworld();
      if (track) { return audioApi.playMusic(track); }
      return false;
    },
    musicForScreen: function (name, data) {
      if (name === 'title' || name === 'splash') { return 'title-theme'; }
      if (name === 'intro') { return 'emotional-cutscene'; }
      if (name === 'settings' || name === 'menu' || name === 'party' || name === 'bag' || name === 'grimoire' || name === 'monsterBank' || name === 'jobBoard' || name === 'shop') { return 'shop-menu'; }
      if (name === 'storyScene') {
        var sid = (data && data.sceneId) || '';
        if (sid === 'cold_open_farewell') { return 'emotional-cutscene'; }
        if (sid === 'road_down_gate') { return 'mystery'; }
        return null;
      }
      if (name === 'cutscene') {
        var hay = ((data && data.title) || '') + ' ' + ((data && data.video) || '') + ' ' + ((data && data.map) || '');
        if (/farewell/i.test(hay)) { return 'emotional-cutscene'; }
        if (/gate/i.test(hay)) { return 'mystery'; }
        return null;
      }
      return null;
    },
    play: function (name) {
      if (!options.sound) { return false; }
      var mapped = LEGACY_SFX_MAP[name];
      if (mapped) { return audioApi.playSfx(mapped); }
      var ctx = audioContext();
      if (!ctx) { return false; }
      var tone = AUDIO_TONES[name] || AUDIO_TONES.select;
      try {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = tone[0];
        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + tone[1]);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + tone[1]);
        return true;
      } catch (e) { return false; }
    }
  };
  applySettings();

  function titleItems() {
    var items = ['New Game', 'Options'];
    if (hasSave()) { items.splice(1, 0, 'Continue'); }
    return items;
  }
  /* Title stars: fixed set, drifted by time. Deterministic positions so
   * the drift never jumps between frames. */
  var TITLE_STARS = [];
  (function () {
    for (var i = 0; i < 28; i++) {
      TITLE_STARS.push({
        x: (i * 53 + 11) % W,
        y: (i * 37 + 7) % H,
        s: (i % 3 === 0) ? 2 : 1,
        v: 2 + (i % 5),          /* drift px per second */
        ph: (i % 7) * 0.9        /* twinkle phase */
      });
    }
  })();
  function drawTitleStars(ctx, t, speedMul, alphaMul) {
    for (var i = 0; i < TITLE_STARS.length; i++) {
      var st = TITLE_STARS[i];
      var x = (st.x + t / 1000 * st.v * speedMul) % W;
      var tw = 0.5 + 0.5 * Math.sin(t / 700 + st.ph);
      var a = (0.25 + 0.45 * tw) * alphaMul;
      ctx.fillStyle = 'rgba(200,220,255,' + a.toFixed(3) + ')';
      ctx.fillRect(Math.floor(x), st.y, st.s, st.s);
      if (tw > 0.92) {
        ctx.fillStyle = 'rgba(220,235,255,' + (a * 0.7).toFixed(3) + ')';
        ctx.fillRect(Math.floor(x) - 2, st.y, st.s + 4, 1);
        ctx.fillRect(Math.floor(x), st.y - 2, 1, st.s + 4);
      }
    }
    /* Shooting star every ~7 s, gold-white, fading tail. */
    var shootP = (t % 7000) / 7000;
    if (shootP < 0.22) {
      var sx0 = 30 + shootP * 700, sy0 = 12 + shootP * 130;
      ctx.strokeStyle = 'rgba(255,240,200,' + (0.8 * (1 - shootP / 0.22)).toFixed(3) + ')';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(sx0 - 16, sy0 - 8); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillRect(Math.floor(sx0), Math.floor(sy0), 2, 2);
    }
  }
  /* Cover art is a full 512x384 scene, not a cutout. Draw it full bleed
   * with a slow pan, plus a gentle vertical float. v13: the title
   * figure is cover_figure.png (hooded star-mage); ov3_title_bg.png
   * stays as the fallback if the figure file is missing. Returns
   * false when both files are missing so the caller can fall back. */
  function drawCoverOrNull(ctx, t) {
    var img = loadImage('assets/cover_figure.png');
    /* V160 INTRO FIX: fall back to ov3_title_bg.png only when the
     * cover file actually failed. The old check also fired while
     * the cover was still downloading, so every cold start fetched
     * both big title images at once and the intro panel sat dark
     * with orbiting dots until one of them landed. */
    if (img._missing) {
      img = loadImage('assets/ov3_title_bg.png');
    }
    if (!img.complete || img.naturalWidth === 0 || img._missing) { return false; }
    var srcW = 448, srcH = 336; /* 7/8 of the art, leaves room to pan */
    var srcX = 32 + 30 * Math.sin(t / 9000);
    var srcY = 24 + 12 * Math.sin(t / 12000 + 1);
    var floatY = Math.round(2 * Math.sin(t / 1600));
    var coverKb = 1 + 0.02 * Math.sin(t / 11000);
    /* Dest is oversized by 8px so the float never shows a gap at an edge. */
    ctx.drawImage(img, srcX, srcY, srcW, srcH, -4 - (W * (coverKb - 1)) / 2, -4 + floatY - (H * (coverKb - 1)) / 2, (W + 8) * coverKb, (H + 8) * coverKb);
    return true;
  }
  function drawTitleTop(ctx, t) {
    t = t || 0;
    clearScreen(ctx, '#05050f');
    var pulse = 0.5 + 0.5 * Math.sin(t / 1100); /* slow logo glow pulse */
    /* Cover figure: the art file full bleed, else a dark void with
     * stars. v13: the procedural hooded figure is gone; the art
     * file cover_figure.png is the figure. */
    var ok = drawCoverOrNull(ctx, t);
    if (!ok) {
      /* V160 INTRO FIX: the cover art is still downloading (or both
       * art files failed). Draw a real intro panel, never an empty
       * dark screen: night sky, moon, mountain silhouettes, snow
       * ground, the story hook, and a loading bar that fills as the
       * four title art files land. The old dark void plus orbiting
       * gold dots read as a stuck spinner with nothing there. */
      var sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#1a2450');
      sky.addColorStop(0.55, '#101638');
      sky.addColorStop(1, '#05050f');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);
      var g = ctx.createRadialGradient(128, 92, 8, 128, 92, 110);
      g.addColorStop(0, 'rgba(80,120,255,' + (0.35 + 0.3 * pulse) + ')');
      g.addColorStop(0.6, 'rgba(40,40,120,0.25)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      drawTitleStars(ctx, t, 1, 1);
      /* Moon with a soft halo, upper right. */
      var moonGlow = ctx.createRadialGradient(206, 34, 4, 206, 34, 34);
      moonGlow.addColorStop(0, 'rgba(240,240,255,0.5)');
      moonGlow.addColorStop(1, 'rgba(240,240,255,0)');
      ctx.fillStyle = moonGlow;
      ctx.fillRect(168, 0, 76, 72);
      ctx.fillStyle = '#e8ecff';
      ctx.beginPath(); ctx.arc(206, 34, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c9d2f2';
      ctx.beginPath(); ctx.arc(201, 30, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(211, 39, 2, 0, Math.PI * 2); ctx.fill();
      /* Far peaks, then near peaks, then the snow ground. */
      ctx.fillStyle = '#232c5c';
      ctx.beginPath();
      ctx.moveTo(0, 128); ctx.lineTo(38, 84); ctx.lineTo(70, 116);
      ctx.lineTo(108, 72); ctx.lineTo(146, 112); ctx.lineTo(184, 80);
      ctx.lineTo(220, 114); ctx.lineTo(256, 88); ctx.lineTo(256, 192);
      ctx.lineTo(0, 192); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#141b40';
      ctx.beginPath();
      ctx.moveTo(0, 150); ctx.lineTo(46, 106); ctx.lineTo(88, 140);
      ctx.lineTo(130, 100); ctx.lineTo(172, 138); ctx.lineTo(214, 108);
      ctx.lineTo(256, 142); ctx.lineTo(256, 192); ctx.lineTo(0, 192);
      ctx.closePath(); ctx.fill();
      /* Snow caps on the near peaks. */
      ctx.fillStyle = 'rgba(232,238,255,0.85)';
      ctx.beginPath();
      ctx.moveTo(38, 114); ctx.lineTo(46, 106); ctx.lineTo(54, 114);
      ctx.lineTo(49, 112); ctx.lineTo(46, 116); ctx.lineTo(43, 112);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(122, 108); ctx.lineTo(130, 100); ctx.lineTo(138, 108);
      ctx.lineTo(133, 106); ctx.lineTo(130, 110); ctx.lineTo(127, 106);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(206, 116); ctx.lineTo(214, 108); ctx.lineTo(222, 116);
      ctx.lineTo(217, 114); ctx.lineTo(214, 118); ctx.lineTo(211, 114);
      ctx.closePath(); ctx.fill();
      var snow = ctx.createLinearGradient(0, 158, 0, H);
      snow.addColorStop(0, '#aebbe0');
      snow.addColorStop(1, '#5d6b9e');
      ctx.fillStyle = snow;
      ctx.fillRect(0, 164, W, H - 164);
      /* Story hook, clear of the moon and of the title frame
       * art drawn after this panel: the frame top band is solid
       * to about y22 and its side bands to about x20, so the old
       * (14,14)/(14,30) hook sat under the ornaments (v160 play
       * hour: first line fully hidden, second read "ace the
       * Blood & Ice."). At (28,28)/(28,44) both lines sit in
       * the frame clear interior, ending near x167, clear of
       * the moon at x193. V162 INTRO HOOK FIX. */
      ctx.save();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = 'bold 11px monospace';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#101030';
      ctx.strokeText('Bond with Bondkin.', 28, 28);
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText('Bond with Bondkin.', 28, 28);
      ctx.strokeText('Face the Blood & Ice.', 28, 44);
      ctx.fillText('Face the Blood & Ice.', 28, 44);
      ctx.restore();
      /* Loading bar: one quarter per title art file landed. A file
       * that failed counts as settled, so the bar never sticks. */
      var artPaths = ['assets/cover_figure.png', 'assets/ov3_title_logo.png',
        'assets/ov3_title_frame.png', 'assets/ov3_press_start.png'];
      var settled = 0;
      for (var api = 0; api < artPaths.length; api++) {
        var aimg = loadImage(artPaths[api]);
        if (aimg._missing || (aimg.complete && aimg.naturalWidth > 0)) { settled++; }
      }
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.font = 'bold 9px monospace';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#101030';
      ctx.strokeText('LOADING INTRO ART', 128, 64);
      ctx.fillStyle = '#e8e8f8';
      ctx.fillText('LOADING INTRO ART', 128, 64);
      ctx.restore();
      ctx.fillStyle = 'rgba(5,5,15,0.8)';
      ctx.fillRect(58, 78, 140, 10);
      ctx.strokeStyle = '#d9a441';
      ctx.lineWidth = 1;
      ctx.strokeRect(58.5, 78.5, 139, 9);
      ctx.fillStyle = '#e8c838';
      ctx.fillRect(60, 80, Math.floor(136 * settled / artPaths.length), 6);
    }
    /* Bottom shade so the logo stays readable over the art. */
    var shade = ctx.createLinearGradient(0, 140, 0, H);
    shade.addColorStop(0, 'rgba(5,5,15,0)');
    shade.addColorStop(1, 'rgba(5,5,15,0.5)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 140, W, H - 140);
    /* V105 FIX 1: logo art moved up to the y100-166 zone (was
     * y112-178) so the tagline has its own strip directly under the
     * logo, above the BLOOD & ICE ribbon at y178. 176x66 keeps the
     * art's own 512x192 aspect. Falls back to the canvas FED-13
     * text. */
    var logoOk = drawImageOrNull(ctx, 'assets/ov3_title_logo.png', 40, 100, 176, 66);
    if (!logoOk) {
      /* Gold halo behind the logo, breathing with the same pulse. */
      var halo = ctx.createRadialGradient(128, 146, 4, 128, 146, 90);
      halo.addColorStop(0, 'rgba(232,200,56,' + (0.10 + 0.12 * pulse) + ')');
      halo.addColorStop(1, 'rgba(232,200,56,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(38, 106, 180, 74);
      /* Game logo with a slow glow pulse. */
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = 'bold 34px monospace';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#101030';
      ctx.strokeText('FED XIII', 128, 156);
      ctx.shadowColor = '#e8c838';
      ctx.shadowBlur = 6 + 12 * pulse;
      ctx.fillStyle = '#f8f0c8';
      ctx.fillText('FED XIII', 128, 156);
      ctx.restore();
    }
    /* V160 INTRO FIX: the five gold dots that orbited the logo are
     * gone. On a slow connection they were the only moving thing on
     * a dark panel and read as a stuck loading spinner. The stars,
     * cover pan, and logo glow carry the motion now. */
    drawTitleFrame(ctx);
    /* Subtitle ribbon on a gold tab over the frame bottom ornament
     * band, dark text on gold so it reads as a DS title ribbon. */
    ctx.fillStyle = '#e8c838';
    ctx.fillRect(44, 178, 168, 14);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = '#101030';
    ctx.fillText('BLOOD & ICE', 128, 180);
    ctx.restore();
    /* V105 FIX 1: the tagline "A MONSTER TRAINER TALE", drawn under
     * the logo on its own strip. The old comments claimed it was
     * always drawn here, but the code under them drew only the
     * BLOOD & ICE ribbon and the logo PNG carries no tagline, so the
     * title showed no tagline at all. The strip is the logo PNG's
     * own navy (#130f37), same x and width as the logo, so it reads
     * as the bottom edge of the logo block: logo y100-166, tagline
     * ink y168-175, ribbon y178-192. Gold text with a dark outline,
     * drawn after the frame so no frame ornament crosses a letter.
     * 10px bold monospace is 22 chars at 132px wide, centred with
     * room on both sides at 256 wide, and stays readable when the
     * canvas scales down to a 390px phone viewport. */
    ctx.fillStyle = '#130f37';
    ctx.fillRect(40, 166, 176, 12);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = 'bold 10px monospace';
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#101030';
    ctx.strokeText('A MONSTER TRAINER TALE', 128, 168);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText('A MONSTER TRAINER TALE', 128, 168);
    ctx.restore();
    drawTextBoxTop(ctx);
  }
  function drawTitleBottom(ctx, t) {
    t = t || 0;
    /* DS title menu: deep navy gradient, not flat dark blue. */
    var bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#141d42');
    bgGrad.addColorStop(0.6, '#0a0a1e');
    bgGrad.addColorStop(1, '#05050f');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);
    drawTitleStars(ctx, t, 0.5, 0.5); /* slow faint drift behind the menu */
    /* V9-SYS: the New Game confirm replaces the title menu on the
     * bottom screen. It names the saved trainer and what starting
     * over costs, and defaults to No. */
    if (titleMode === 'confirmNewGame') {
      var savedName = (state && state.trainer && state.trainer.name) ? state.trainer.name : 'your trainer';
      // V43 FIXES: fall back to flags.prologueLevel (story level 5) when trainer.level was never set.
      var savedLv = (state && state.trainer && typeof state.trainer.level === 'number') ? state.trainer.level : (state && state.flags && typeof state.flags.prologueLevel === 'number' ? state.flags.prologueLevel : 1);
      /* The panel draws last and clears the screen, so the title
       * frame never covers its title or first line. Drawing the
       * frame after the panel hid both behind its ornaments. */
      drawConfirmPanel(ctx, 'ARE YOU SURE?', [
        'A saved game exists: ' + savedName + ', Lv ' + savedLv + '.',
        'A new game replaces it. The saved trainer, party,',
        'and progress will be lost when the new game saves.'
      ], titleConfirmSel);
      return;
    }
    /* PRESS START: smooth fade in and out instead of a hard on/off blink.
     * The 256x64 art is drawn at 104x26 at y 34. The title frame art
     * covers the top 22 px of the screen, so the old y 8 strip had its
     * glyphs half hidden behind the frame, and the menu list moves to
     * y 68 so the strip ends clear of it. Same fade alpha applies.
     * V20 U16: the whole block moved down 10-16px and a version line
     * fills the old dead gap between the menu and the flavor lines,
     * so the bottom of the screen no longer reads as empty dark
     * space. The tagline is unchanged. */
    /* PRESS START shows only until the menu is opened: once the
     * player has pressed anything, the menu is open and the prompt
     * would only double the menu on screen. */
    if (!titleMenuOpened) {
    var alpha = 0.6 + 0.4 * (0.5 + 0.5 * Math.sin(t / 500));
    var pressBob = Math.sin(t / 500) * 1.5;
    var pressScale = 1 + 0.03 * Math.sin(t / 500);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(128, 47 + pressBob); ctx.scale(pressScale, pressScale); ctx.translate(-128, -47);
    if (!drawImageOrNull(ctx, 'assets/ov3_press_start.png', 76, 34, 104, 26)) {
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#101030';
      ctx.strokeText('PRESS START', 128, 42);
      ctx.shadowColor = '#e8c838';
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText('PRESS START', 128, 42);
    }
    ctx.restore();
    }
    ctx.textAlign = 'left';
    /* V228 TITLE: Pokemon two-step title. PRESS START owns the
     * screen until the first press; the DS menu panel and list
     * stay hidden until then, instead of both showing at once.
     * The first press is consumed opening the menu (see onPress),
     * so nothing activates unseen. */
    if (titleMenuOpened) {
    ctx.fillStyle = '#0b0b20';
    ctx.fillRect(6, 66, W - 12, 52);
    ctx.strokeStyle = '#d9a441';
    ctx.lineWidth = 1;
    ctx.strokeRect(6.5, 66.5, W - 13, 51);
    drawMenuList(ctx, '', titleItems(), titleSel, 68, false);
    }
    /* V160 INTRO FIX: control hint in the empty band under the menu
     * panel, so the second screen never reads as a blank panel with
     * two words on it. Centred 8px, clear of the frame sides. */
    if (titleMenuOpened) {
    ctx.font = '8px monospace';
    var hintText = 'D-pad choose · A confirm · START menu';
    var hintW = ctx.measureText(hintText).width;
    drawText(ctx, hintText, 128 - Math.floor(hintW / 2), 120, '#9a9ac8', '8px monospace');
    }
    /* V20 U16: version line in the old dead gap, centred, dim grey. */
    ctx.font = '8px monospace';
    var verText = 'Version ' + VERSION + ' · ' + BUILD_ITERATION;
    var verW = ctx.measureText(verText).width;
    drawText(ctx, verText, 128 - Math.floor(verW / 2), 130, '#c8c8e8', '8px monospace');
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(32, 140, W - 64, 1);
    /* Tagline inset to x 42: the frame art covers the left 20 px,
     * and its bottom corner ornament reaches further right still,
     * so the old x 32 start lost the left stroke of the "w" of
     * "watches" behind it.
     * V156 TITLE: both tagline lines lift 6px (rule 142 to 140,
     * lines 150/162 to 144/156). The second line descenders sat
     * on the right panel bottom gold border (v155 play hour);
     * at y156 the descenders end near y168, clear of the frame
     * band and the y175 footer strip. Same text, same size. */
    drawText(ctx, 'The Gilded Voice', 42, 144, '#c8c8e8');
    drawText(ctx, 'watches from the Crownspire.', 42, 156, '#c8c8e8');
    /* V84 E-32: copyright drawn AFTER the frame, on a dark strip so
     * the frame bottom ornament band cannot cross the glyphs. */
    drawTitleFrame(ctx);
    drawTextBox(ctx);
    /* V85 E-32: the v84 strip (x38-226, y173-188) was too small to
     * clear the band. 10px glyph ink runs to y + 11.6, so the glyph
     * bottoms sat on the dense gold rule at y188, and the dim
     * #555577 ink on near-black read faint. The frame bottom band
     * carries gold across the full width at y165-192, so no
     * text-sized strip can clear it. Full-width footer strip
     * instead, y175-192, drawn LAST so nothing paints over it.
     * Bright ink, text centred, glyphs y177-188.6 inside the strip,
     * with the flavor line descenders clear above it. */
    ctx.fillStyle = 'rgba(5,5,15,1)';
    ctx.fillRect(0, 175, W, 17);
    ctx.font = '10px monospace';
    var copyW = ctx.measureText('(c) 2026 FED XIII: Blood & Ice').width;
    ctx.textAlign = 'left';
    drawText(ctx, '(c) 2026 FED XIII: Blood & Ice', Math.floor((W - copyW) / 2), 177, '#e8e8f8');
  }

  /* V216 OPENING INTRO (Git-FED Dec 16): the exact approved Blood
   * and Ice cover shows first when the game turns on, company-logo
   * style, over the exact worlds atmosphere art on the bottom
   * screen. V233 (Git-FED Dec 18): intro screens only go away
   * when someone actually clicks or presses. No timer advance.
   * Any confirm, start, cancel or menu press, or a canvas tap,
   * advances cleanly to the title. Cold start, New
   * Game and Continue all live on the title, untouched. */
  var splashAt = 0;
  function drawSplashCover(ctx, path, t) {
    clearScreen(ctx, '#05050f');
    var img = loadImage(path);
    if (!img.complete || img.naturalWidth === 0 || img._missing) {
      drawTitleStars(ctx, t, 1, 1);
      ctx.save(); ctx.textAlign = 'center'; ctx.font = 'bold 20px monospace';
      ctx.fillStyle = '#ffe9a8'; ctx.fillText('FED XIII', 128, 92); ctx.restore();
      return;
    }
    var fade = Math.min(1, (Date.now() - splashAt) / 600);
    var zoom = 1.04 - 0.04 * Math.min(1, (Date.now() - splashAt) / 4000);
    var scale = Math.max(W / img.naturalWidth, H / img.naturalHeight) * zoom;
    var dw = img.naturalWidth * scale, dh = img.naturalHeight * scale;
    ctx.save(); ctx.globalAlpha = fade;
    ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
    ctx.restore();
    ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 2; ctx.strokeRect(1, 1, W - 2, H - 2);
  }
  function drawSplashWorlds(ctx, t) {
    clearScreen(ctx, '#07070f');
    var img = loadImage('assets/worlds-atmosphere-perfect.webp');
    if (img.complete && img.naturalWidth > 0 && !img._missing) {
      var fade = Math.min(1, (Date.now() - splashAt) / 600);
      var scale = Math.min(W / img.naturalWidth, (H - 18) / img.naturalHeight);
      var dw = img.naturalWidth * scale, dh = img.naturalHeight * scale;
      ctx.save(); ctx.globalAlpha = fade;
      ctx.drawImage(img, (W - dw) / 2, 0, dw, dh);
      ctx.restore();
      ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 1;
      ctx.strokeRect((W - dw) / 2 + 0.5, 0.5, dw - 1, dh - 1);
    } else {
      drawTitleStars(ctx, t, 0.5, 0.6);
    }
    var pulse = 0.55 + 0.45 * Math.sin(t / 450);
    ctx.fillStyle = 'rgba(5,5,15,0.92)'; ctx.fillRect(0, H - 18, W, 18);
    ctx.fillStyle = '#d9a441'; ctx.fillRect(0, H - 18, W, 1);
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.font = 'bold 9px monospace';
    ctx.globalAlpha = pulse; ctx.fillStyle = '#ffe9a8';
    ctx.fillText('CLICK OR PRESS A TO CONTINUE', 128, H - 14); ctx.restore();
  }
  screens.splash = {
    enter: function () { splashAt = Date.now(); },
    onPress: function (a) {
      if (a === 'confirm' || a === 'start' || a === 'cancel' || a === 'menu') { setScreen('title'); }
    },
    update: function () {
      /* V233: no auto-advance. The cover and worlds splash stay
       * until an actual click, tap, or confirm/start press. */
    },
    draw: function (t) {
      drawSplashCover(topCtx, 'assets/intro-cutscene-cover.webp', t);
      drawSplashWorlds(bottomCtx, t);
    }
  };

  screens.title = {
    enter: function () { titleSel = hasSave() ? 1 : 0; /* V226 TITLE: cursor defaults to Continue when a save exists, Pokemon style; first A no longer lands on New Game */ titleMode = 'menu'; titleMenuOpened = false; },
    onPress: function (a) {
      /* V9-SYS: New Game with a save on file asks first. Yes starts
       * the new game; No and B go back to the title menu with the
       * save untouched. */
      if (titleMode === 'confirmNewGame') {
        if (a === 'up' || a === 'down') { titleConfirmSel = (titleConfirmSel + 1) % 2; }
        else if (a === 'cancel') { titleMode = 'menu'; }
        else if (a === 'confirm' || a === 'start') {
          if (titleConfirmSel === 0) { startNewGame(); }
          else { titleMode = 'menu'; }
        }
        return;
      }
      /* V228 TITLE: first non-cancel press opens the menu and is
       * consumed, Pokemon two-step. The menu is hidden behind
       * PRESS START until this press, so confirm/start must not
       * fall through and blind-activate an unseen selection. */
      if (!titleMenuOpened) {
        if (a === 'cancel') { return; }
        titleMenuOpened = true;
        return;
      }
      var items = titleItems();
      if (a === 'up') { titleSel = (titleSel + items.length - 1) % items.length; }
      else if (a === 'down') { titleSel = (titleSel + 1) % items.length; }
      else if (a === 'confirm' || a === 'start') {
        var pick = items[titleSel];
        /* V9-SYS: New Game over an existing save asks first, unless
         * Confirm prompts is OFF in Settings. The old save is only
         * replaced when the new trainer finishes creation and saves,
         * but the player must know that is what starting a new game
         * means before the intro plays. */
        if (pick === 'New Game') {
          if (hasSave() && options.confirmPrompts) { titleMode = 'confirmNewGame'; titleConfirmSel = 1; }
          else { startNewGame(); }
        }
        else if (pick === 'Continue') {
          /* ROUND 2 BUG C: Continue in the same page session is a
           * fresh entry, so the overworld loads the save instead of
           * resuming the old map and position. */
          try { if (window.FED13.overworld && typeof window.FED13.overworld.clearResume === 'function') { window.FED13.overworld.clearResume(); } } catch (e) {}
          if (loadGame()) { setScreen('overworld'); }
        }
        else if (pick === 'Options') { setScreen('settings', { returnTo: 'title' }); }
      }
    },
    update: function () {},
    draw: function (t) { drawTitleTop(topCtx, t); drawTitleBottom(bottomCtx, t); }
  };

  /* BUILD PATCH: mirror the engine trainer shape into state.player, the
   * shape overworld.js and story.js read. Called whenever state is
   * replaced or creation finishes. */
  function syncPlayerProfile() {
    if (!state) { return; }
    var t = state.trainer || {};
    state.player = state.player || {};
    state.player.name = t.name || state.player.name || '';
    state.player.gender = (t.sex === 'girl' || t.sex === 'boy') ? t.sex : (state.player.gender || 'boy');
    state.player.appearance = state.player.gender;
    state.player.race = (t.race || 'Solar').toLowerCase();
    state.player.bloodline = t.bloodline || state.player.bloodline || '';
    state.player.guideForm = t.guideForm || state.player.guideForm || '';
    state.player.guideGrimoire = t.guideGrimoire || state.player.guideGrimoire || '';
    state.player.starterBloodline = state.player.bloodline;
    if (state.party && state.party[0] && state.party[0].name) { state.player.starterWildlife = state.party[0].name; }
    state.flags = state.flags || {};
  }
  function startNewGame() {
    state = freshState();
    window.FED13.state = state;
    syncPlayerProfile();
    /* ROUND 2 BUG C: a New Game in the same page session is a fresh
     * entry, not a resume of the old overworld map and position. */
    try { if (window.FED13.overworld && typeof window.FED13.overworld.resetForNewGame === 'function') { window.FED13.overworld.resetForNewGame(); } } catch (e) {}
    setScreen('intro');
  }

  /* ---------- INTRO: cold open, unbeatable mission ---------- */
  /* COLD OPEN POLISH (adv-coldopen): the cold open plays as staged
   * beats, DS style. Beat 0 is the Realm Map banner. Beat 1 is Maren
   * walking in on her overworld sprite, ow_maren.png, sliding in from
   * the right. Beat 2 is the close up: her battle art,
   * b_maren_front.png, large on the top screen, with the defender
   * answer and the warning that this mission cannot be won. Beat 3
   * is the loss: white flash, slow fade to black, her farewell lines
   * with her portrait. Beat 4 is the farewell: the sky closes, then
   * a ONE YEAR LATER card, then creation. If a playable cold open
   * battle is wired in (FED13.startColdOpenBattle, worker C1), beat 2
   * hands off to it after the warning, and the farewell plays when
   * the battle ends with a scripted loss. Without it, the intro stays
   * text only, as in v1. All lines match story.js cold_open_defense
   * and cold_open_farewell. Pronouns follow the story file: he, him.
   */
  var COLD_OPEN = {
    banner: 'assets/map_realm.png',
    entranceSprite: 'assets/ow_maren.png',
    battleSprite: 'assets/b_maren_front.png',
    portrait: 'assets/p_maren.png',
    lossTurn: 3
  };
  var introStage = 0;        /* 0 banner, 1 entrance, 2 close up, 3 loss, 4 farewell, 5 year card */
  var introMarenX = 260;     /* entrance slide: starts off the right edge */
  /* V33: eased entrance (600 ms ease-out cubic, battle1v1 tokenAnim),
   * dust puff on arrival, close-up punch, loss shake and hold. */
  var introMarenAt = 0;      /* timestamp the entrance started */
  var introMarenDustAt = 0;  /* timestamp Maren arrived, dust shows 400 ms */
  var introCloseAt = 0;      /* timestamp the close-up punch started */
  var introFarewellAt = 0;   /* timestamp the farewell panels started */
  var introCardAt = 0;       /* timestamp the ONE YEAR LATER card started */
  var introLossAt = 0;       /* timestamp the loss line started */
  var introFlash = 0;        /* white flash overlay, 0 to 1, decays fast */
  var introFade = 0;         /* black fade overlay, 0 to 1, moves slow */
  var introFadeTarget = 0;
  var introFlashAt = 0;      /* V43: flash is time based, not per frame */
  var introFadeAt = 0;

  function introBeat(lines, portrait, next) {
    showText(lines, portrait, next);
  }
  function introStartBeat0() {
    introStage = 0;
    introMarenX = 260;
    introFlash = 0;
    introFade = 0;
    introFadeTarget = 0;
    introBeat([
      'One of the 13 has come to Earth.',
      'The defense line is scattered. You stand alone against one of the Thirteen.'
    ], null, introStartBeat1);
  }
  function introStartBeat1() {
    introStage = 1;
    introMarenAt = Date.now();
    introMarenDustAt = 0;
    cutsceneLetterbox(true);
    introBeat([
      'So this is Earth. Small skies. Loud little defenders. I had heard so much more.',
      'Oh, good. You give orders. That makes this fun. Come at me, then.'
    ], COLD_OPEN.portrait, introStartBeat2);
  }
  function introStartBeat2() {
    introStage = 2;
    introCloseAt = Date.now();
    introBeat([
      'Hold the line! I stand alone if I must.',
      'This mission cannot be won. It is not meant to be won.'
    ], null, function () {
      /* Hand off to the playable battle when one is wired in. */
      if (window.FED13 && typeof window.FED13.startColdOpenBattle === 'function') {
        try {
          window.FED13.startColdOpenBattle(function () { introStartFarewell(); });
          return;
        } catch (e) { /* fall through to the text only loss */ }
      }
      introStartBeat3();
    });
  }
  function introStartBeat3() {
    introStage = 3;
    introFlash = 1;
    introFlashAt = Date.now();
    introFadeTarget = 0;
    /* V33 loss: white flash, mag 4 shake for 260 ms, then a 900 ms
     * slow-motion hold where the frame freezes before the farewell
     * lines type. The hold is a setTimeout, never a blocking wait,
     * and A still works on the lines once they start. */
    cutsceneShake(4, 260);
    cutsceneHold(900);
    introLossAt = Date.now();
    setTimeout(function () {
      if (introStage !== 3) { return; }
      introBeat([
        'Down. All of you, down. I did not even have to try.',
        'I had fun, little defenders. Real fun. I will return again in one year.',
        'But this time I will not give you a second chance at defeating me. Train. Pray. It will not matter.'
      ], COLD_OPEN.portrait, introStartFarewell);
    }, 900);
  }
  function introStartFarewell() {
    introStage = 4;
    introFarewellAt = Date.now();
    /* V35: the old fade to black (target 1) closed the screen in
     * about 1 to 2 seconds, before the farewell clip gets past its
     * own black opening, so the player saw black. The farewell
     * clip now plays bright to the end of its lines. The stage 5
     * ONE YEAR LATER card clears the screen black itself, so no
     * fade is needed here. */
    introFadeTarget = 0;
    setFlag('cold_open_seen');
    introBeat([
      'Maren Saltwright is gone. The sky closes behind him like a door.',
      'One year later.'
    ], null, function () {
      introStage = 5;
    });
  }
  function introDrawOwFrame(ctx, path, col, row, x, y, w, h) {
    /* Overworld sheets are 4x4 frames of 32x32. Draw one frame only,
     * so the entrance shows one Maren, not the whole sheet. */
    var img = loadImage(path);
    if (!img.complete || img.naturalWidth === 0 || img._missing) { return false; }
    ctx.drawImage(img, col * 32, row * 32, 32, 32, x, y, w, h);
    return true;
  }
  /* V94 D15: the cold open pastes bright flat sprites onto a muted
   * painterly backdrop, so two art styles clash in one frame. Pasted
   * sprites are re-rendered muted: a cool grey multiply veil over a
   * cached copy knocks the flat cartoon brightness down toward the
   * backdrop palette. The veil only touches opaque pixels (multiply
   * over transparent stays transparent), so the sprite shape is
   * unchanged. Cached per path (whole image) or per sheet frame.
   * Every pasted sprite also gets a soft ground shadow in introDraw
   * so it sits in the scene instead of on top of it. */
  var introMutedCache = {};
  function introMutedCanvas(path) {
    if (introMutedCache[path]) return introMutedCache[path];
    var img = loadImage(path);
    if (!img.complete || img.naturalWidth === 0 || img._missing) { return null; }
    var c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    var g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = 'rgb(168,172,190)';
    g.fillRect(0, 0, c.width, c.height);
    // V94 D15 FIX: multiply over a transparent backdrop paints the
    // veil colour into the transparent pixels too, so the sprite
    // came out on a solid grey square. Mask back to the original
    // silhouette: destination-in keeps only where the source image
    // has alpha, so the muted sprite keeps its own transparent
    // surround and the grey square is gone.
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(img, 0, 0);
    introMutedCache[path] = c;
    return c;
  }
  function introMutedFrame(path, col, row) {
    var key = path + '|' + col + '|' + row;
    if (introMutedCache[key]) return introMutedCache[key];
    var img = loadImage(path);
    if (!img.complete || img.naturalWidth === 0 || img._missing) { return null; }
    var c = document.createElement('canvas');
    c.width = 32; c.height = 32;
    var g = c.getContext('2d');
    g.drawImage(img, col * 32, row * 32, 32, 32, 0, 0, 32, 32);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = 'rgb(168,172,190)';
    g.fillRect(0, 0, 32, 32);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(img, col * 32, row * 32, 32, 32, 0, 0, 32, 32);
    introMutedCache[key] = c;
    return c;
  }
  function introDrawMutedOwFrame(ctx, path, col, row, x, y, w, h) {
    var c = introMutedFrame(path, col, row);
    if (c) { ctx.drawImage(c, x, y, w, h); return true; }
    return introDrawOwFrame(ctx, path, col, row, x, y, w, h);
  }
  function drawMutedImageOrNull(ctx, path, x, y, w, h) {
    var c = introMutedCanvas(path);
    if (c) {
      if (w && h) { ctx.drawImage(c, x, y, w, h); }
      else { ctx.drawImage(c, x, y); }
      return true;
    }
    return drawImageOrNull(ctx, path, x, y, w, h);
  }
  function introUpdate() {
    textUpdate();
    /* V33: Maren eases in over 600 ms (ease-out cubic, copied from
     * battle1v1 tokenAnim), then stops with a dust puff and a hold. */
    if (introStage === 1 && introMarenAt) {
      var mp = Math.min(1, (Date.now() - introMarenAt) / 600);
      introMarenX = 260 + (168 - 260) * cutsceneEaseOutCubic(mp);
      if (mp >= 1 && !introMarenDustAt) { introMarenDustAt = Date.now(); }
    }
    if (introFlashAt) {
      var flAge = Date.now() - introFlashAt;
      introFlash = (flAge < 350) ? 1 - cutsceneEaseInOutCubic(flAge / 350) : 0;
    }
    if (introFadeTarget !== introFade) {
      if (!introFadeAt) { introFadeAt = Date.now(); }
      var fdAge = Date.now() - introFadeAt;
      var fdP = cutsceneEaseInOutCubic(Math.min(1, fdAge / 800));
      introFade = introFadeTarget ? fdP : 1 - fdP;
      if (fdP >= 1) { introFadeAt = 0; }
    }
  }
  function introDraw(t) {
    t = t || 0;
    if (introStage === 5) {
      /* V33: letterboxed card, gold 16 px type, 600 ms fade in. */
      if (!introCardAt) { introCardAt = Date.now(); }
      var cardA = cutsceneEaseOutCubic(Math.min(1, (Date.now() - introCardAt) / 600));
      var cardScale = 0.92 + 0.08 * cardA;
      clearScreen(topCtx, '#000');
      topCtx.fillStyle = '#000';
      topCtx.fillRect(0, 0, W, 20);
      topCtx.fillRect(0, H - 20, W, 20);
      topCtx.save();
      topCtx.globalAlpha = cardA;
      topCtx.translate(128, 88); topCtx.scale(cardScale, cardScale); topCtx.translate(-128, -88);
      topCtx.fillStyle = '#e8c838';
      topCtx.font = 'bold 16px monospace';
      topCtx.textAlign = 'center';
      /* V103 FIX: drawText leaves textBaseline 'top' behind, which
       * put the title glyphs at 88..104 and the divider at 96 right
       * through their middle. Alphabetic baseline puts the glyphs
       * at ~73..88, so the divider at 96 sits below the title. */
      topCtx.textBaseline = 'alphabetic';
      topCtx.fillText('ONE YEAR LATER', 128, 88);
      topCtx.fillStyle = 'rgba(232,200,56,0.9)';
      topCtx.fillRect(128 - 52 * cardA, 96, 104 * cardA, 2);
      topCtx.textAlign = 'center';
      /* V103 FIX: the subtitle ran 246 px from x=18, past the 256 px
       * screen edge ("trainin"). Center it and shrink it to fit. */
      topCtx.font = fitBannerFont(topCtx, 'One year of waiting. One year of training.', W - 20, 10, 8);
      topCtx.globalAlpha = cardA * cutsceneEaseOutCubic(Math.max(0, (Date.now() - introCardAt - 250) / 350));
      topCtx.fillStyle = '#8888aa';
      topCtx.fillText('One year of waiting. One year of training.', 128, 114);
      topCtx.restore();
      clearScreen(bottomCtx, '#000');
      drawText(bottomCtx, 'Press A to begin creation.', 10, 90, '#e8c838');
      return;
    }
    /* V103 FIX: the banner title and the strip below both printed
     * THE COLD OPEN on the same frame, offset, and the strip is the
     * only copy that rides OVER the clip (the banner draws before
     * the video, so the clip covers it once it starts playing).
     * The banner now prints the subtitle only; the strip prints the
     * title once per frame, in its dark band over the clip. */
    drawTopBanner(topCtx, '', 'Realm Map. The day the darkness came.');
    /* W9 v11: the Realm Map banner pans slowly instead of sitting
     * still, with clouds drifting over it, so the cold open top
     * screen is alive from the first line. */
    /* V35: the cold open clip fills the whole top screen, stage
     * dependent: stages 0-3 the defense line clip, stage 4 the
     * farewell clip. The banner title rides a thin strip over the
     * clip, and the defenders and Maren draw over it like the
     * Ghoul staging beats. The old letterbox bars and the stage 4
     * sky panels are gone: they covered the clip. Stage 5 clears
     * the screen itself. */
    var introVideo = (introStage <= 3) ? 'assets/video/cs-cold-open-defense.mp4' : 'assets/video/cs-cold-open-farewell.mp4';
    drawVideoOrPanningFullscreen(topCtx, introVideo, COLD_OPEN.banner, t);
    drawVideoTitleStrip(topCtx, 'THE COLD OPEN');
    if (introStage >= 1) {
      /* V33 defense line: three defenders stand left of center,
       * facing right, with a 2 px idle sway. On the loss line
       * (stage 3) they faint: sink 15 px and fade over 600 ms,
       * the 1v1 faint pattern. */
      var defSway = Math.sin(t / 900) * 2;
      for (var di = 0; di < 3; di++) {
        var defX = 36 + di * 36;
        var defFaint = (introStage >= 3) ? cutsceneEaseInCubic(Math.min(1, Math.max(0, (Date.now() - (introLossAt || Date.now()) - di * 140) / 600))) : 0;
        var defY = 96 + Math.sin(t / 900 + di * 1.4) * 2 + defFaint * 15;
        // V94 D15: soft ground shadow under each defender (they used
        // to float) and the muted frame, so the bright flat sprites
        // sit in the painterly scene instead of on top of it.
        topCtx.fillStyle = 'rgba(0,0,0,' + (0.30 * (1 - defFaint)).toFixed(3) + ')';
        topCtx.beginPath();
        topCtx.ellipse(defX + 16, defY + 30, 13, 3, 0, 0, Math.PI * 2);
        topCtx.fill();
        topCtx.save();
        if (defFaint > 0) { topCtx.globalAlpha = 1 - defFaint; }
        topCtx.translate(defX + 16, defY + 32);
        topCtx.rotate(-0.15 * defFaint);
        topCtx.translate(-(defX + 16), -(defY + 32));
        introDrawMutedOwFrame(topCtx, 'assets/g_defender.png', 0, 0, defX, defY, 32, 32);
        topCtx.restore();
      }
      /* Maren entrance: overworld sprite eases in from the right,
       * then idles with a soft bob once she has arrived. V43: a
       * ground shadow grows under her as she slides in, she lands
       * with a small hop, and the dust is five puffs, not two. */
      var marenArrived = introMarenX <= 168.5;
      var marenBob = marenArrived ? Math.sin(t / 800) * 1.5 : 0;
      var marenHop = 0;
      if (introMarenDustAt) {
        var hopAge = Date.now() - introMarenDustAt;
        if (hopAge < 220) { marenHop = -Math.sin((hopAge / 220) * Math.PI) * 4; }
      }
      var marenShadowA = marenArrived ? 0.3 : 0.3 * (1 - (introMarenX - 168) / 92);
      topCtx.fillStyle = 'rgba(0,0,0,' + marenShadowA.toFixed(3) + ')';
      topCtx.beginPath(); topCtx.ellipse(introMarenX + 24, 146, 16, 4, 0, 0, Math.PI * 2); topCtx.fill();
      // V94 D15: the muted frame, same treatment as the defenders.
      introDrawMutedOwFrame(topCtx, COLD_OPEN.entranceSprite, 0, 0, introMarenX, 96 + marenBob + marenHop, 48, 48);
      if (introMarenDustAt && Date.now() - introMarenDustAt < 600) {
        var dustAge = Date.now() - introMarenDustAt;
        var dustP = dustAge / 600;
        for (var dpi = 0; dpi < 5; dpi++) {
          var dustA = 0.35 * (1 - dustP);
          var ddx = (dpi - 2) * 7 * dustP;
          topCtx.fillStyle = 'rgba(220,210,190,' + dustA.toFixed(3) + ')';
          topCtx.beginPath();
          topCtx.arc(introMarenX + 24 + ddx, 142 - dustP * 6, 2 + dustP * 4, 0, Math.PI * 2); topCtx.fill();
        }
      }
    }
    if (introStage >= 2) {
      /* Close up: her battle art, large, facing the defense line.
       * V33 punch-in: 80 px to 110 px over 500 ms on the "This
       * mission cannot be won" line, then a slow breathe. */
      var punchP = introCloseAt ? cutsceneEaseOutBack((Date.now() - introCloseAt) / 500) : 1;
      var breathe = 80 + 32 * punchP + Math.sin(t / 1000) * 2;
      var closeShake = (introStage === 3) ? Math.sin(t / 60) * 1.5 : 0;
      // V94 D15: soft ground shadow under the close-up art and the
      // muted frame, so the large pasted sprite sits in the scene.
      var closeBottom = 56 - (breathe - 80) / 2 + breathe;
      topCtx.fillStyle = 'rgba(0,0,0,0.25)';
      topCtx.beginPath();
      topCtx.ellipse(128 + closeShake, closeBottom + 2, 34, 4, 0, 0, Math.PI * 2);
      topCtx.fill();
      drawMutedImageOrNull(topCtx, COLD_OPEN.battleSprite, 88 - (breathe - 80) / 2 + closeShake, 56 - (breathe - 80) / 2, breathe, breathe);
      var vigA = 0.10 + 0.08 * Math.sin(t / 700);
      var vig = topCtx.createRadialGradient(128, 96, 40, 128, 96, 130);
      vig.addColorStop(0, 'rgba(180,20,20,0)');
      vig.addColorStop(1, 'rgba(180,20,20,' + vigA.toFixed(3) + ')');
      topCtx.fillStyle = vig;
      topCtx.fillRect(0, 0, W, H);
    }
    /* V35: the stage 4 sky panels are gone. They slid in to 48 px
     * top and bottom and covered most of the farewell clip on top
     * of the fade. The farewell clip plays uncovered now. */
    if (introFlash > 0) {
      topCtx.fillStyle = 'rgba(255,255,255,' + introFlash.toFixed(2) + ')';
      topCtx.fillRect(0, 0, W, H);
    }
    if (introFade > 0) {
      topCtx.fillStyle = 'rgba(0,0,0,' + introFade.toFixed(2) + ')';
      topCtx.fillRect(0, 0, W, H);
    }
    /* V35: the cold open letterbox bars are gone. They barred the
     * top and bottom of the clip for stages 1 to 4. The staging
     * frame letterbox (drawStagingFrame) is untouched: it belongs
     * to the staged beats, not to this screen. */
    clearScreen(bottomCtx, '#0a0a1e');
    drawTextBox(bottomCtx);
  }
  screens.intro = {
    enter: function (data) {
      if (data && data.farewell) { introStartFarewell(); return; }
      introStartBeat0();
    },
    onPress: function (a) {
      if (introStage === 5 && (a === 'confirm' || a === 'start')) {
        /* V33: the card holds 900 ms before A works. */
        if (introCardAt && Date.now() - introCardAt < 900) { return; }
        setFlag('cold_open_farewell_seen');
        setScreen('creation');
      }
    },
    update: function () { introUpdate(); },
    draw: function (t) { introDraw(t); }
  };

  /* ---------- CUTSCENE: line by line, then onDone ---------- */
  /* Optional 6th playCutscene arg staging: { beats, lineBeats }.
   * beats is a staging beat list (see FED13.story.ghoulEncounterStaging)
   * and lineBeats maps each cutscene line index to a beat index, so the
   * top screen shows the staged frame for the line being read. When no
   * staging is passed, the cutscene draws the banner and map as before. */
  var cutsceneCb = null;
  screens.cutscene = {
    enter: function (data) {
      cutsceneCb = (data && data.onDone) || null;
      showText((data && data.lines) || ['...'], (data && data.portrait) || null, function () {
        var cb = cutsceneCb;
        cutsceneCb = null;
        clearStaging();
        if (cb) { cb(); }
      });
      screens.cutscene._map = (data && data.map) || null;
      screens.cutscene._video = (data && data.video) || null;
      screens.cutscene._title = (data && data.title) || 'CUTSCENE';
      /* GATE-SEAL SHIELD: a cutscene step can carry an FX list, the
       * same shape staging beats use. The gate seal steps carry
       * ['shield']; the draw below renders it over the map. */
      screens.cutscene._fx = (data && data.fx) || null;
      screens.cutscene._fxStart = Date.now();
      if (data && data.staging && data.staging.beats) {
        stagingState = {
          beats: data.staging.beats,
          beat: 0,
          lineBeats: data.staging.lineBeats || null
        };
      } else {
        clearStaging();
      }
      if (data && data.card) { cutsceneShowCard(data.card.title, data.card.sub, data.card.holdMs || 900); }
      else { cutsceneCam.cardTitle = null; cutsceneCam.cardSub = null; cutsceneCam.cardUntil = 0; }
    },
    onPress: function () {},
    update: function () { textUpdate(); },
    draw: function (t) {
      var beat = currentStagingBeat();
      if (beat) {
        /* Race matched staging art: the cutscene was passed a map,
         * and the staging beat drew its own bg over it, so the map
         * never showed. The old code overrode the beat background
         * only when the passed map was map_dreamrest.png, so the
         * Solar school cutscene still showed mountain and grass
         * art. Any passed map now overrides the beat background:
         * Solar shows its map_gatehollow.png art, Polar shows its
         * map_dreamrest.png art, with the beat sprites, FX and
         * title overlaid on top. */
        if (screens.cutscene._map) {
          var raceBeat = {};
          for (var bk in beat) { if (beat.hasOwnProperty(bk)) { raceBeat[bk] = beat[bk]; } }
          raceBeat.background = screens.cutscene._map;
          drawStagingFrame(topCtx, raceBeat, t);
        } else {
          drawStagingFrame(topCtx, beat, t);
        }
      } else {
        drawTopBanner(topCtx, screens.cutscene._title || 'CUTSCENE', '');
        /* W9 v11: a map-only cutscene step (gate seal, arrival) pans
         * across its map and fades in over 500 ms instead of hard
         * cutting to a still image. V35: a step with a video plays
         * the clip fullscreen across the whole top screen, PNG
         * cover if the clip fails; a step with neither map nor
         * video keeps the banner-only frame it always had. The
         * fullscreen clip covers the banner drawn above, so the
         * scene title rides a thin strip over the clip. */
        if (screens.cutscene._map) { drawCutsceneMap(topCtx, screens.cutscene._map, t, screens.cutscene._video); }
        else if (screens.cutscene._video) { drawCutsceneMap(topCtx, null, t, screens.cutscene._video); }
        else { cutsceneVideoClear(); }
        if (screens.cutscene._map || screens.cutscene._video) {
          drawVideoTitleStrip(topCtx, screens.cutscene._title || 'CUTSCENE');
        }
        /* GATE-SEAL SHIELD: a step FX list draws here, over the map
         * and video, under the title card. The gate seal steps carry
         * ['shield'], so the procedural hexagon shield animates on
         * the cutscene path through FED13.story.fx.draw, never from
         * an image file. A staged beat draws its own FX above, so
         * this branch only runs when no staging beat is showing. */
        var cutFx = screens.cutscene._fx || [];
        if (cutFx.indexOf('shield') >= 0) {
          var cutElapsed = Date.now() - (screens.cutscene._fxStart || Date.now());
          var cutT = ((cutElapsed % 1400) / 1400);
          var cutBuild = Math.min(1, cutElapsed / 900);
          var cutEase = cutBuild * cutBuild * (3 - 2 * cutBuild);
          var cutFxApi = null;
          try { cutFxApi = window.FED13 && window.FED13.story && window.FED13.story.fx; } catch (e) { cutFxApi = null; }
          if (cutFxApi && typeof cutFxApi.draw === 'function') {
            try { cutFxApi.draw(topCtx, 'shield', 128, 96, 84 * (0.55 + 0.45 * cutEase), cutT); } catch (e) {}
          }
        }
      }
      cutsceneDrawCard(topCtx, Date.now());
      clearScreen(bottomCtx, '#0a0a1e');
      drawTextBox(bottomCtx, true);
    }
  };
  function playCutscene(title, lines, portrait, map, onDone, staging, card, video, fx) {
    setScreen('cutscene', { title: title, lines: lines, portrait: portrait, map: map, onDone: onDone, staging: staging || null, card: card || null, video: video || null, fx: fx || null });
  }

  /* ADV-ROAD: the road down presentation, engine side. Each cinematic
   * chains two cutscene steps over the shipped map art, DS style:
   * full screen map on top, text box on the bottom, A advances.
   * gateSeal: map_gatehollow.png for a Gatehollow departure (Solar),
   * map_dreamrest.png for a Dreamrest departure (Polar), then
   * map_road.png. playRoadDownCinematic picks the departure art and
   * caption from the player's race and location at play time.
   * saltquayArrival: map_saltquay.png, then bg_harbor.png.
   * The story module holds the same beats as data; the overworld
   * drives the in-play seal and arrival, this player is the
   * engine-side route for the same beats. */
  var ROAD_DOWN_CINEMATIC = {
    gateSeal: {
      title: 'The Gatehollow Gate Seals',
      steps: [
        {
          map: 'assets/map_gatehollow.png',
          video: 'assets/video/cs-gate-seal.mp4',
          fx: ['shield'],
          lines: [
            'You step through the Gatehollow Gate, the old land gate between the 14th world and the Realm Map.',
            'Behind you, stone grinds on stone. The light narrows to a line, then to nothing.'
          ]
        },
        {
          map: 'assets/map_road.png',
          video: 'assets/video/cs-pilgrim-road-walk.mp4',
          fx: ['shield'],
          lines: [
            'The gate seals. It stays sealed until after the Hall of Fame. There is no way back now, only the road down.',
            'One bag. One permit. One small Wildlife in a sling. The pilgrim road runs south to Cragfall, then to Saltquay.'
          ]
        },
        {
          /* V35: cs-cragfall-ahead.mp4 is the Cragfall lies ahead
           * beat of the pilgrim road walk. It sat in assets/video
           * unwired. It plays here as its own fullscreen step. */
          map: 'assets/map_road.png',
          video: 'assets/video/cs-cragfall-ahead.mp4',
          fx: ['shield'],
          lines: [
            'Cragfall lies ahead, then Saltquay harbor. The training on this road is what prepares you for Main Mission 1.',
            'Last slope. Salt wind on the air now. The harbor gate at dawn is close.'
          ]
        }
      ]
    },
    saltquayArrival: {
      title: 'Saltquay Arrival',
      steps: [
        {
          map: 'assets/map_saltquay.png',
          video: 'assets/video/cs-saltquay-arrival.mp4',
          card: { title: 'SALTQUAY', sub: 'The harbor gate at dawn', holdMs: 900 },
          lines: [
            'Saltquay harbor gate, at dawn. Mankind level 5.',
            'Gulls, salt air, and the harbor spread out below the gate. You made it.'
          ]
        },
        {
          map: 'assets/bg_harbor.png',
          video: 'assets/video/cs-guild-hall.mp4',
          lines: [
            'Your arc Bondkin waits in this town. First, the guild hall. The board is already posted.',
            'The guild job board holds Main Mission 1: Maren Saltwright, 1,000,000 Cr.'
          ]
        }
      ]
    }
  };
  function playRoadDownCinematic(kind, onDone) {
    var def = ROAD_DOWN_CINEMATIC[kind];
    if (!def) {
      if (typeof onDone === 'function') { onDone(false); }
      return false;
    }
    if (kind === 'gateSeal') {
      /* A Dreamrest departure (Polar) seals the Dreamrest Gate over
       * Dreamrest art; a Gatehollow departure (Solar) keeps the
       * Gatehollow art and captions in ROAD_DOWN_CINEMATIC. The
       * second step (the road down) is the same for both. */
      var polarDeparture = (state.trainer && state.trainer.race === 'Polar') || state.location === 'Dreamrest';
      if (polarDeparture) {
        def = {
          title: 'The Dreamrest Gate Seals',
          steps: [
            {
              map: 'assets/map_dreamrest.png',
              video: 'assets/video/cs-gate-seal-dreamrest.mp4',
              fx: ['shield'],
              lines: [
                'You step through the Dreamrest Gate, the old land gate between the 14th world and the Realm Map.',
                'Behind you, stone grinds on stone. The light narrows to a line, then to nothing.'
              ]
            },
            ROAD_DOWN_CINEMATIC.gateSeal.steps[1],
            ROAD_DOWN_CINEMATIC.gateSeal.steps[2]
          ]
        };
      }
    }
    var step = 0;
    (function nextStep() {
      if (step >= def.steps.length) {
        if (typeof onDone === 'function') { onDone(true); }
        return;
      }
      var s = def.steps[step];
      step++;
      playCutscene(def.title, s.lines, null, s.map, nextStep, null, s.card || null, s.video || null, s.fx || null);
    })();
    return true;
  }

  /* ---------- STORY SCENE PLAYER: grad arc and other story.js scenes ---
   * The story module owns the dialogue. This screen plays one story scene
   * at a time: lines first, one text box each with its static portrait,
   * then the scene choice if it has one, then the next scene from
   * FED13.story.resolveNext. A scene with examQuestion shows Clerk Ivo
   * feedback after the answer, then moves on. A router scene jumps at
   * once, after its lines. A scene with gradArcEnd hands off to the
   * overworld instead of following next, so the road down stays with
   * the overworld story triggers (gateSeals). If the story module or
   * the scene is missing, this screen falls back to the overworld so
   * the game never stalls on a story beat.
   * Wired in from the egg pick: after THE HATCH cutscene, the game
   * starts grad_hatch here instead of dropping straight to overworld.
   * Before this patch the grad arc scenes existed as data only and
   * were never played. */
  var storyPlay = null;
  /* V9-SYS: egg pick confirm. The picked egg id waits here while the
   * player answers Yes or No. V107 B-ADVANCE: selection defaults
   * to No (1), so a player mashing B to advance through the story
   * text cannot hatch an egg by accident; the mash trap is closed.
   * A straight A press on No backs out to the choice list with
   * nothing picked, and Up reaches Yes. B still backs out. The
   * destructive guards (title New Game, menu save / quit, bank
   * sell) keep their No default. */
  var storyEggConfirmSel = 1;
  var storyEggPending = null;
  /* FIX BATCH B1: single story battle consumer. The engine story
   * runner calls it from storyLinesDone; the overworld trigger chain
   * hands its scenes to this same story screen, so both paths run
   * battles through here and nowhere else. Set while a chain battle
   * is running so the battle's own return to the overworld is
   * suppressed and the chain owns the next screen. */
  var storyChainBattleActive = false;
  function storyBattleFoe(b) {
    var kind = (b && b.kind) || '';
    if (kind === 'scripted_loss') {
      return { name: 'Maren', displayName: (b && b.opponent) || 'Maren Saltwright', trainerName: (b && b.opponent) || 'Maren Saltwright', level: 50, hp: 999, maxHp: 999, isWild: false, scriptedLoss: { turn: 3 } };
    }
    /* Trial Battle 1 (kind 'trial', mm1_accept): NO LONGER ROUTED
     * HERE. The trial runs on the grid now: dispatchStoryBattle
     * sends kind 'trial' to startGridBattle with the trial roster
     * (grid.js makeTrialBattleRoster), per the design: a team battle
     * in the FFTA style with the Wildlife and the arc Bondkin beside
     * the player. This return stays only so a stale scene still
     * yields a foe instead of crashing. Never the cold open foe
     * above: that one is level 50, HP 999, loss on turn 3. */
    if (kind === 'trial') {
      return { name: 'Maren', displayName: (b && b.opponent) || 'Maren Saltwright', trainerName: (b && b.opponent) || 'Maren Saltwright', level: 5, isWild: false };
    }
    return { name: 'Ghoul', level: 5, hp: 20, maxHp: 20, isWild: true };
  }
  /* ---------- V16 TRIAL BATTLE 1 RUNNER ---------- *
   * Audit finding (a): the trial had a briefing, a roster, a reward
   * and a loss retry, but no pre-trial party check, no heal path and
   * no dedicated result screen. Those three land here.
   * - trialPartyStatus reads the live engine party (raw hp/maxHp,
   * falling back to the normalized slot view for story-hook members
   * that carry no HP fields) and reports who is hurt or down.
   * - healPartyFull restores every party member to full HP. It heals
   * the engine party record; the grid trial roster already starts at
   * full HP, so a healed record and a fresh grid agree.
   * - runTrialPreCheck is the gate before the trial grid starts. A
   * full party goes straight in with no screen. A hurt party gets
   * the trialCheck screen: Heal the party to full, or fight hurt.
   * B backs out of the offer by fighting hurt, so the screen can
   * never strand the chain with nowhere to go.
   * - showTrialResult is the dedicated result screen after the grid
   * ends. It names Trial Battle 1, the outcome, and what happens
   * next, distinct from the grid VICTORY / DEFEAT banner that shows
   * first. A lost trial heals the party before the screen, so the
   * retry the screen promises starts at full HP. Only the win
   * dismiss pays the bounty; the loss dismiss returns the player
   * to Saltquay (V131), healed, and the retry is the guild door
   * right there. */
  var trialCheckRecord = null;
  var trialResultRecord = null;
  function trialPartyStatus() {
    var slots = [];
    try { slots = getPartySlots(); } catch (e) { slots = []; }
    var members = [];
    for (var i = 0; i < (state.party || []).length; i++) {
      var p = state.party[i];
      if (!p || p.dead || p.permanentDeath) { continue; } /* V211 dead stays dead */
      var slot = slots[i] || null;
      var hp = (typeof p.hp === 'number') ? p.hp : (slot ? slot.hp : 0);
      var maxHp = (typeof p.maxHp === 'number' && p.maxHp > 0) ? p.maxHp : (slot ? slot.maxHp : hp);
      var kind = String(p.kind || (slot ? slot.kind : '') || '').toLowerCase() === 'bondkin' ? 'Bondkin' : 'Wildlife';
      members.push({ name: p.name || (slot ? slot.name : 'Partner'), kind: kind, hp: hp, maxHp: maxHp });
    }
    var hurt = members.filter(function (m) { return m.hp < m.maxHp; });
    var down = members.filter(function (m) { return m.hp <= 0; });
    return { members: members, hurt: hurt, down: down, allFull: members.length === 0 || hurt.length === 0 };
  }
  function healPartyFull() {
    var healed = [];
    var slots = [];
    try { slots = getPartySlots(); } catch (e) { slots = []; }
    for (var i = 0; i < (state.party || []).length; i++) {
      var p = state.party[i];
      if (!p) { continue; }
      var slot = slots[i] || null;
      var maxHp = (typeof p.maxHp === 'number' && p.maxHp > 0) ? p.maxHp : (slot ? slot.maxHp : 0);
      if (!maxHp) { continue; }
      p.maxHp = maxHp;
      p.hp = maxHp;
      healed.push(p.name || (slot ? slot.name : 'Partner'));
    }
    saveGame();
    return healed;
  }
  function runTrialPreCheck(onProceed) {
    var st = trialPartyStatus();
    trialCheckRecord = {
      hurt: st.hurt.map(function (m) { return { name: m.name, kind: m.kind, hp: m.hp, maxHp: m.maxHp }; }),
      down: st.down.map(function (m) { return m.name; }),
      allFull: st.allFull, choice: null, healed: []
    };
    if (st.allFull) {
      trialCheckRecord.choice = 'full';
      onProceed();
      return;
    }
    setScreen('trialCheck', {
      hurt: trialCheckRecord.hurt, down: trialCheckRecord.down,
      onChoose: function (choice) {
        trialCheckRecord.choice = choice;
        if (choice === 'heal') { trialCheckRecord.healed = healPartyFull(); }
        onProceed();
      }
    });
    if (trialMeta.n === 2) { /* V221 pill, same clobber as trialResult */
      try {
        var locEl221b = document.getElementById('fed13-location');
        if (locEl221b) { locEl221b.textContent = 'Vexhall Charter Dais'; }
        if (window.FED13.overworld && window.FED13.overworld.state) { window.FED13.overworld.state._locText = null; }
      } catch (e221b) {}
    }
  }
  var trialMeta={n:1,name:'Maren Saltwright'};
  function showTrialResult(won, rewardCr, result, onDone) {
    trialResultRecord = {
      won: won, rewardCr: rewardCr || 0,
      rounds: (result && result.rounds) || 0,
      survivors: (result && result.survivors) || [],
      // V68 TRIAL WARD: the ward outcome from the grid summary, so
      // the result screen can name it.
      ward: (result && result.trialWard) || null
    };
    setScreen('trialResult', {
      won: won, rewardCr: rewardCr || 0, rounds: trialResultRecord.rounds, ward: trialResultRecord.ward, onDone: onDone
    });
    /* V221 PILL: setScreen repaints the location pill from the
     * overworld map, clobbering Vexhall with Saltquay - Day at
     * the Trial 2 result (play Dec 17). Repaint the dais name
     * and clear the cache so the town returns on field entry. */
    if (trialMeta.n === 2) {
      try {
        var locEl221 = document.getElementById('fed13-location');
        if (locEl221) { locEl221.textContent = 'Vexhall Charter Dais'; }
        if (window.FED13.overworld && window.FED13.overworld.state) { window.FED13.overworld.state._locText = null; }
      } catch (e221) {}
    }
  }

  /* V16 TRIAL CHECK SCREEN: shown only when the party is hurt.
   * Top names the hurt members in their identity colors (Wildlife
   * green, Bondkin blue, down members red). Bottom offers the heal.
   * Default selection is Heal, so a straight A press heals. */
  var trialCheckSel = 0;
  var trialCheckData = null;
  screens.trialCheck = {
    enter: function (data) {
      trialCheckSel = 0;
      trialCheckData = data || null;
    },
    onPress: function (a) {
      if (!trialCheckData || typeof trialCheckData.onChoose !== 'function') { return; }
      if (a === 'up' || a === 'down') { trialCheckSel = (trialCheckSel + 1) % 2; }
      else if (a === 'confirm' || a === 'start') {
        var cb = trialCheckData.onChoose;
        trialCheckData = null;
        cb(trialCheckSel === 0 ? 'heal' : 'fight');
      } else if (a === 'cancel') {
        var cb2 = trialCheckData.onChoose;
        trialCheckData = null;
        cb2('fight');
      }
    },
    update: function () { textUpdate(); },
    draw: function () {
      var d = trialCheckData || { hurt: [], down: [] };
      drawTopBanner(topCtx, 'TRIAL BATTLE '+trialMeta.n, trialMeta.n===2?'Vexhall Charter Dais. Aldous Vex waits.':'Saltquay harbor hall. Maren Saltwright waits.');
      drawText(topCtx, 'Your party is hurt. A trial fought hurt', 10, 52, '#ffffff');
      drawText(topCtx, 'is a trial half lost before it starts.', 10, 66, '#ffffff');
      var y = 86;
      for (var i = 0; i < d.hurt.length && i < 4; i++) {
        var h = d.hurt[i];
        var col = h.kind === 'Bondkin' ? '#8ab4f8' : '#9ad86a';
        drawText(topCtx, h.name + '  ' + h.hp + ' / ' + h.maxHp + ' HP', 10, y, col);
        y += 14;
      }
      if (d.down && d.down.length) {
        drawText(topCtx, 'Down: ' + d.down.join(', ') + '.', 10, y, '#ff6a5a');
      }
      drawText(topCtx, 'Petra can heal the party to full', 10, 150, '#c8c8e8', '9px monospace');
      drawText(topCtx, 'right here, before you step in.', 10, 162, '#c8c8e8', '9px monospace');
      clearScreen(bottomCtx, '#0a0a1e');
      drawMenuList(bottomCtx, 'HEAL BEFORE THE TRIAL?', ['Heal the party to full', 'Fight hurt as we are'], trialCheckSel, 30, false, 10);
      drawBottomHint(bottomCtx, 'A: choose  B: fight hurt');
    }
  };

  /* V16 TRIAL RESULT SCREEN: shown after the grid VICTORY / DEFEAT
   * banner, once per trial. Maren's name reads Thirteen red. The win
   * screen names the bounty and what it unlocks; the loss screen
   * names the retry path. One A press dismisses it, then the chain
   * continues (win) or re-runs mm1_accept (loss). */
  var trialResultData = null;
  var trialResultDone = false;
  screens.trialResult = {
    enter: function (data) {
      trialResultData = data || null;
      trialResultDone = false;
    },
    onPress: function (a) {
      if (!trialResultData || trialResultDone) { return; }
      if (a === 'confirm' || a === 'start' || a === 'cancel') {
        trialResultDone = true;
        var cb = trialResultData.onDone;
        trialResultData = null;
        if (typeof cb === 'function') { cb(); }
      }
    },
    update: function () { textUpdate(); },
    draw: function () {
      var d = trialResultData || { won: false, rewardCr: 0, rounds: 0 };
      drawTopBanner(topCtx, 'TRIAL BATTLE '+trialMeta.n, trialMeta.n===2?'Aldous Vex. Capricorn of the Thirteen.':'Main Mission 1. Maren Saltwright.');
      drawText(topCtx, d.won ? 'VICTORY' : 'DEFEAT', 10, 52, d.won ? '#e8c838' : '#e84a3a', 'bold 20px monospace');
      /* V221: Trial 2 result named and pictured Maren under an
       * Aldous header (play hour Dec 17). No Aldous portrait asset
       * exists, so Trial 2 shows his charter seal, the Vexhall
       * motif, and every line names the right boss and place. */
      var bossName = trialMeta.n === 2 ? 'Aldous Vex' : 'Maren Saltwright';
      if (trialMeta.n === 2) {
        topCtx.fillStyle = '#f2e2b8'; topCtx.fillRect(200, 52, 40, 40);
        topCtx.strokeStyle = '#8a6a2f'; topCtx.lineWidth = 1;
        topCtx.strokeRect(200.5, 52.5, 39, 39);
        topCtx.strokeStyle = 'rgba(106,84,58,0.55)';
        topCtx.beginPath();
        for (var sgx = 210; sgx < 240; sgx += 10) { topCtx.moveTo(sgx + 0.5, 54); topCtx.lineTo(sgx + 0.5, 90); }
        for (var sgy = 62; sgy < 92; sgy += 10) { topCtx.moveTo(202, sgy + 0.5); topCtx.lineTo(238, sgy + 0.5); }
        topCtx.stroke();
        topCtx.fillStyle = '#c0392b';
        topCtx.beginPath(); topCtx.arc(220, 72, 8, 0, Math.PI * 2); topCtx.fill();
        topCtx.strokeStyle = '#7a2e22';
        topCtx.beginPath(); topCtx.arc(220, 72, 4.5, 0, Math.PI * 2); topCtx.stroke();
        topCtx.fillStyle = '#e8c838';
        topCtx.beginPath(); topCtx.arc(220, 72, 1.5, 0, Math.PI * 2); topCtx.fill();
      } else {
        drawImageOrNull(topCtx, 'assets/p_maren.png', 196, 48, 48, 48);
      }
      drawPortraitFrame(topCtx, 196, 48, 48, 48);
      drawText(topCtx, bossName, 10, 84, '#ff6a5a', 'bold 11px monospace');
      if (d.won) {
        drawText(topCtx, bossName + ' is beaten.', 10, 102, '#ffffff');
        drawText(topCtx, trialMeta.n === 2 ? 'No bounty. The orders stop.' : 'Bounty: ' + fmtCr(d.rewardCr) + ' Cr.', 10, 116, '#ffe98a'); /* V221 Trial 2 pays 0, never print Bounty: 0 Cr */
        drawText(topCtx, trialMeta.n === 2 ? 'The steward schedule breaks.' : 'The harbor pen breaks.', 10, 130, '#ffffff');
        drawText(topCtx, trialMeta.n === 2 ? 'The second sky lane opens.' : 'The first sky lane opens.', 10, 144, '#ffffff');
      } else {
        drawText(topCtx, bossName + ' still stands.', 10, 102, '#ffffff');
        drawText(topCtx, 'No bounty this time.', 10, 116, '#c8c8e8');
        drawText(topCtx, trialMeta.n === 2 ? 'You withdraw from Vexhall, healed.' : 'You return to Saltquay, healed.', 10, 130, '#ffffff');
        var retryLine = trialMeta.n === 2 ? 'The trial waits on the Charter Dais.' : 'The trial waits at the Saltquay guild hall.';
        drawText(topCtx, retryLine, 10, 144, '#ffffff', fitBannerFont(topCtx, retryLine, W - 20, 10, 8));
      }
      // V68 TRIAL WARD: the ward holds and breaks lines scroll out
      // of the 6-line battle log before the result is delivered, so
      // no played path ever showed them (v63 issue #5). The outcome
      // is named here, on the result screen the player actually
      // sees. Two short lines, inside the 236px text width.
      var ward = d.ward || null;
      if (ward && (ward.held || ward.broke)) {
        if (ward.held && ward.broke) {
          drawText(topCtx, 'Trial ward: it held ' + bossName.split(' ')[0] + ' at 1 HP,', 10, 158, '#9dc2e8');
          drawText(topCtx, 'then broke at round 4.', 10, 172, '#9dc2e8');
        } else if (ward.broke) {
          drawText(topCtx, 'Trial ward: it broke at round 4,', 10, 158, '#9dc2e8');
          drawText(topCtx, 'leaving ' + bossName.split(' ')[0] + ' open.', 10, 172, '#9dc2e8');
        } else {
          drawText(topCtx, 'Trial ward: it held ' + bossName.split(' ')[0] + ' at 1 HP', 10, 158, '#9dc2e8');
          drawText(topCtx, 'through the early rounds.', 10, 172, '#9dc2e8');
        }
      }
      clearScreen(bottomCtx, '#0a0a1e');
      drawText(bottomCtx, 'TRIAL BATTLE '+trialMeta.n+': ' + (d.won ? 'VICTORY' : 'DEFEAT'), 10, 10, d.won ? '#e8c838' : '#e84a3a', 'bold 12px monospace');
      if (d.won) {
        /* V47: the bounty line is 44 chars, 264px at 10px, wider
         * than the 236px the screen allows, so its final "r" was
         * cut at the right edge. Shrink it to fit, wording kept. */
        var bountyLine221 = trialMeta.n === 2 ? 'The steward schedule breaks for a day.' : 'Bounty paid as you continue: ' + fmtCr(d.rewardCr) + ' Cr.';
        drawText(bottomCtx, bountyLine221, 10, 30, '#ffffff', fitBannerFont(bottomCtx, bountyLine221, W - 20, 10, 8));
        drawText(bottomCtx, 'The story continues from Trial Battle ' + trialMeta.n + '.', 10, 44, '#ffffff');
        drawText(bottomCtx, 'Trial won in ' + d.rounds + ' rounds.', 10, 58, '#c8c8e8');
      } else {
        drawText(bottomCtx, trialMeta.n === 2 ? 'Press A to leave Vexhall.' : 'Press A to return to Saltquay.', 10, 30, '#ffffff');
        drawText(bottomCtx, trialMeta.n === 2 ? 'Face the Charter Dais to try again.' : 'Face the guild door to try again.', 10, 44, '#ffffff');
        drawText(bottomCtx, 'Your party fights the retry at full HP.', 10, 58, '#c8c8e8');
      }
      drawBottomHint(bottomCtx, 'A: continue');
    }
  };

  function dispatchStoryBattle(scene, done) {
    var list = scene.battles ? scene.battles.slice() : (scene.battle ? [scene.battle] : []);
    function runNext(i) {
      if (i >= list.length) { done(true); return; }
      var b = list[i] || {};
      var kind = b.kind || '';
      if (kind === 'grid') {
        storyChainBattleActive = true;
        startGridBattle(null, function (result) {
          if (result && result.victory) { runNext(i + 1); } else { done(false); }
        });
        return;
      }
      if (kind === 'trial') {
        /* TRIAL BATTLE 1 FIX: the design says Trial Battle 1 is a team
         * battle in the FFTA style (new-game.md, Saltquay: Trial
         * Battle 1) fought with the hatched Wildlife and the arc
         * Bondkin beside the player (complete story, Part 6), so it
         * runs on the grid, not as a 1v1. The 1v1 route below stays
         * for road battles and the scripted loss cold open. */
        storyChainBattleActive = true;
        /* V131 TRIAL RETURN (was V21): the party is checked and
         * offered a full heal before the grid starts
         * (runTrialPreCheck shows the trialCheck screen only when
         * someone is hurt; a full party goes straight in). After
         * the grid ends, the dedicated trial result screen names
         * Trial Battle 1, the outcome, and what happens next, and
         * only its dismiss pays the bounty or returns the loss to
         * Saltquay. A lost trial heals the party before the result
         * screen, so the retry the screen promises starts at full
         * HP. The v15 instant re-run of mm1_accept is gone:
         * done(false) now returns the player to Saltquay through
         * the story hook. */
        trialMeta={n:b.trialNumber||1,name:b.opponent||'Maren Saltwright'};
        runTrialPreCheck(function () {
          startGridBattle(null, function (result) {
            var won = !!(result && result.victory);
            if (!won) { healPartyFull(); }
            showTrialResult(won, won ? (b.rewardCr || 0) : 0, result, function () { /*trial2*/
              if (won) {
                /* V32 GUARD FIX: Trial Battle 1 is won only here, on the
                 * win dismiss of the trial result screen, the same
                 * moment the bounty lands. Set mainMission1Complete so
                 * the Saltquay guild guard stops re-triggering the
                 * mission scene after the arc. Never set on a loss:
                 * the else branch below leaves it unset, so the retry
                 * stays open. Lives in state.flags, so it persists
                 * through save/load like mainMission1Accepted.
                 * V52 L3: the trial-win heal cue ("Your party was
                 * fully healed.") lives in the grid result log and
                 * on the victory screen, but never as an overworld
                 * dialogue line. Set the pending cue here; the
                 * overworld speaks it once when the field resumes
                 * after the chain ends, then clears the flag, so a
                 * re-entry never repeats it. Never set on a loss:
                 * the loss screen already says the party returns
                 * healed. */
                if ((b.trialNumber||1)===2) { setFlag('trial2Complete', true); setFlag('skyLane2Open', true); } else { setFlag('mainMission1Complete', true); }
                setFlag('trialWinHealCue', true);
                /* V58 S1: a trial win after a declined ask IS the join
                 * moment. Record it here, on the win dismiss, so the
                 * chain routes mm1_accept to the trial join scene
                 * instead of ending. The flag is cleared by the join
                 * scene hook when she joins. A Yes path never sets
                 * it: arcBondkinJoined is already true there. */
                if (state.flags && state.flags.arcBondkinAsked && !state.flags.arcBondkinJoined) {
                  setFlag('trialJoinPending', true);
                }
                /* Trial Battle 1 pays the Main Mission 1 bounty on the win:
                 * the one reward allowed to land the wallet at 1,000,000 Cr. */
                if (b.rewardCr) { addCr(b.rewardCr, true); }
                try{ if(window.FED13.jobs){window.FED13.jobs.awardParty(state,80);(state.party||[]).forEach(function(m){if(m.titleCounters!==undefined||String(m.kind||'').toLowerCase()==='bondkin'){m.titleCounters=m.titleCounters||{};m.titleCounters.wins=(m.titleCounters.wins||0)+1;m.titleCounters.trialWins=(m.titleCounters.trialWins||0)+1;window.FED13.jobs.checkTitles(m);}});} }catch(e){}
                runNext(i + 1);
              } else { done(false); }
            });
          }, { trialBattle: true, trialNumber: b.trialNumber||1, mapId: b.mapId||null, map: b.trialNumber===2?'vexhall':'harbor' });
        });
        return;
      }
      if (kind === '1v1' || kind === 'wildlife_1v1' || kind === 'scripted_loss') {
        startBattle1v1(storyBattleFoe(b), function (result) {
          var won = !!(result && (result.outcome === 'win' || result.outcome === 'caught' || result.scriptedLoss));
          /* V70 H3 FIX: bank a story road catch. persistWinToParty
           * writes XP, levels, HP and the spent Snare Orb back to
           * the party, but it never banks the caught Wildlife, and
           * this callback never called monsterBank.addCaught, so
           * the catch vanished while the orb stayed spent. Mirror
           * the overworld wild-battle rule (overworld.js
           * onWildBattleEnd): a catch always goes to the Monster
           * Bank roster, never straight to the party or deploy
           * team. Bank before the chain advances, so a later
           * battle in the same chain sees the roster updated.
           * bankAddCaught is in this same file scope and saves. */
          if (result && result.outcome === 'caught' && result.foeSpecies) {
            // V74 ITEM 7: one catch banks exactly once. The stamp
            // blocks a double-fired callback on the same result
            // object, and the battle token lets bankAddCaught refuse
            // a repeat of the same catch event. A different battle
            // carries a different token, so a second legitimate
            // catch of the same Wildlife still banks.
            var banked = null;
            if (result._bankedCatch) { banked = { ok: true, duplicate: true }; }
            else {
              result._bankedCatch = true;
              try { banked = bankAddCaught(result.foeSpecies, result.foeLevel, result.battleId ? 'battle:' + result.battleId : null); } catch (e) {}
            }
            /* V73 ROSTER-FULL STORY CATCH: a catch with a full
             * roster used to vanish silently here, because the
             * return value was thrown away. The overworld catch
             * path tells the player (overworld.js onWildBattleEnd),
             * the story path did not. A showText here cannot
             * render: this callback runs while currentScreen is
             * still battle1v1 and the live battle module owns the
             * draw, so drawTextBox never renders here, and the next
             * chain step would overwrite the box and
             * lose its onDone. So the cue is deferred, the same
             * pattern as the trial-win heal cue (V52 L3): set a
             * flag carrying the species, and the overworld speaks
             * the two overworld-matching lines once when the field
             * resumes. The chain advances at once, nothing stalls. */
            if (banked && !banked.ok) { setFlag('rosterFullCatchCue', result.foeSpecies); }
          }
          if (won) {
            runNext(i + 1);
          } else { done(false); }
        }, { noOverworldReturn: true });
        return;
      }
      /* Unknown kinds are skipped gracefully so the chain never
       * stalls on a battle block it does not know. */
      runNext(i + 1);
    }
    runNext(0);
  }
  function storyStateForEngine() {
    state.flags = state.flags || {};
    state.appearance = state.trainer.sex || 'boy';
    state.race = (state.trainer.race || 'Solar').toLowerCase();
    state.starterBloodline = (state.trainer.bloodline || 'Elf').toLowerCase();
    return state;
  }
  function startStoryScene(sceneId) {
    if (!window.FED13 || !window.FED13.story || typeof window.FED13.story.getScene !== 'function') {
      setScreen('overworld');
      return;
    }
    if (!window.FED13.story.getScene(sceneId)) {
      setScreen('overworld');
      return;
    }
    setScreen('storyScene', { sceneId: sceneId });
  }
  /* V66 FIX POST-TRIAL LOOP: after Trial Battle 1 is won the chain
   * ends at the Saltquay guild door with the player still facing the
   * guild, so every A press re-talked the guild (guildDone, 3 lines
   * at 2 presses a line through the typewriter) and the post-trial
   * dialogue never ended: 200 presses of field/dialogue alternation
   * at (3,4) in the v66h2 run, scene stuck on mm1_accept. The win
   * itself is real (bounty paid, mainMission1Complete set); the
   * re-trigger is the player standing nose to the door. When a
   * trial-win chain ends, turn the player away from the guild door
   * (face down the plaza) before the overworld resumes, so the next
   * A press meets empty plaza and the player is left in free field.
   * (3,5) is clear of every Saltquay roam patch, so nothing can
   * wander in front of the turned player. */
  function endTrialWinChain() {
    try {
      var ow = window.FED13 && window.FED13.overworld;
      if (ow && ow.state && ow.state.mapId === 'saltquay' && ow.state.player) {
        var p = ow.state.player;
        if (p.y === 4 && p.x >= 2 && p.x <= 5 && p.dir === 'up') {
          p.dir = 'down';
        }
      }
    } catch (e) { /* overworld not ready; the field still resumes */ }
  }
  function storyAdvance() {
    if (!storyPlay || !storyPlay.scene) {
      saveGame();
      setScreen('overworld');
      return;
    }
    var scene = storyPlay.scene;
    if (scene.gradArcEnd) {
      /* FIX BATCH B2: the grad arc used to drop scene.next here, so the
       * road down was never reached through the story runner. Record
       * the pending road down before saving; the overworld fires the
       * gateSeals trigger from gatehollow when this flag is set, and
       * the gatehollow south exit fires it on foot as well. */
      state.flags = state.flags || {};
      state.flags.roadDownPending = true;
      /* V66: the chain ends here, so the runner no longer owns a
       * scene; clear storyPlay so the probe hook stops reporting a
       * stale scene id after the chain is over. */
      storyPlay = null;
      saveGame();
      setScreen('overworld');
      return;
    }
    var next = null;
    try {
      next = window.FED13.story.resolveNext(scene, storyStateForEngine());
    } catch (e) { next = null; }
    if (!next) {
      /* V66: a trial-win chain ends here (mm1_accept, or the trial
       * join scene it routes to after a declined ask). Turn the
       * player away from the guild door first, then clear storyPlay
       * so no stale scene id is reported after the chain ends. */
      if (scene.id === 'mm1_accept' || (scene.id && scene.id.indexOf('saltquay_trial_join_') === 0)) {
        endTrialWinChain();
      }
      storyPlay = null;
      saveGame();
      setScreen('overworld');
      return;
    }
    startStoryScene(next);
  }
  function storyLinesDone() {
    if (!storyPlay || !storyPlay.scene) {
      storyAdvance();
      return;
    }
    var scene = storyPlay.scene;
    if (scene.router && typeof scene.routeTo === 'function') {
      var routed = null;
      try { routed = scene.routeTo(storyStateForEngine()); } catch (e) { routed = null; }
      if (routed && routed !== scene.id) {
        startStoryScene(routed);
        return;
      }
      storyAdvance();
      return;
    }
    /* FIX BATCH B1/B3: a scene with a battle field fights it here,
     * through the one consumer above. Victory continues the chain at
     * the scene's next; defeat ends the chain at the overworld, except
     * for the first grid battle, which retries (see below). A scene
     * with a cinematic or a walk carries no battle, so it falls
     * through to the choice or advance below: the cinematic and walk
     * beats are skipped gracefully in this screen, and the chain
     * never stalls on them. */
    if (scene.battle || scene.battles) {
      storyPlay.phase = 'battle';
      dispatchStoryBattle(scene, function (won) {
        if (won) { storyAdvance(); return; }
        /* FIRST GRID DEFEAT RETRY: losing saltquay_first_grid_<bloodline>
         * used to strand the chain at the overworld, because the gate
         * was already sealed and the Saltquay arrival flag was already
         * set, so neither trigger re-fired. Send the player back to
         * the arc meeting scene for this bloodline, which leads to the
         * first grid battle again. Reset the arc flags the grid
         * callback set on defeat, so the retry is a clean first
         * attempt and the asking scene hook does not treat the loss
         * as a declined join. The gate and arrival flags are left
         * set: the retry re-enters directly through startStoryScene,
         * not through those triggers, so they do not block it. Other
         * battle defeats still end the chain at the overworld. */
        if (scene.id && String(scene.id).indexOf('saltquay_first_grid_') === 0) {
          var retryBloodline = String(scene.bloodline || storyStateForEngine().starterBloodline || 'elf').toLowerCase();
          state.flags = state.flags || {};
          state.flags.arcBondkinAsked = false;
          state.flags.arcBondkinJoined = false;
          saveGame();
          startStoryScene('saltquay_arc_meeting_' + retryBloodline);
          return;
        }
        /* TRIAL LOSS RETURN (V131, was V21): losing Trial Battle 1
         * returns the player to Saltquay, healed, instead of
         * replaying the guild hall at once. The story hook moves the
         * overworld to Saltquay and records the location; the retry
         * is the guild door right there, which re-fires the Main
         * Mission 1 board scene. No flags reset: the arc Bondkin
         * already joined. The old V21 home-town return and its
         * trialLossReturnedHome flag stay in overworld.js only, so
         * old saves keep working. */
        if (scene.battle && scene.battle.kind === 'trial') {
          try {
            var sh = window.FED13 && window.FED13.story && window.FED13.story.hooks;
            if (sh && typeof sh.returnToSaltquayAfterTrialLoss === 'function') {
              sh.returnToSaltquayAfterTrialLoss(window.FED13.state);
            }
          } catch (e) { /* hook is best effort; the overworld return below still runs */ }
          saveGame();
          setScreen('overworld');
          /* V131 RETURN RE-ASSERT: a first start in a fresh page
           * session loads the overworld save, and the V8 home-town
           * redirect in overworld start() bounces a home-town save
           * back to Saltquay once saltquayArrived is set. The hook
           * already saved Saltquay, so put the live map there
           * outright when start() landed anywhere else. Runs only
           * on this trial-loss return, never on ordinary returns. */
          try {
            var ow21 = window.FED13 && window.FED13.overworld;
            if (ow21 && ow21.state && ow21.state.mapId !== 'saltquay' && typeof ow21.loadMap === 'function') {
              ow21.loadMap('saltquay');
            }
          } catch (e) { /* overworld not ready; the saved position still says Saltquay */ }
          return;
        }
        saveGame(); setScreen('overworld');
      });
      return;
    }
    if (scene.choice) {
      storyPlay.phase = 'choice';
      storyPlay.choiceSel = 0;
      return;
    }
    storyAdvance();
  }
  function storyPlayLines(sceneId) {
    var story = window.FED13.story;
    /* Pass the race aware state so a race variant scene (road_down_gate
     * for a Polar player) draws with its Dreamrest title, location and
     * background instead of the Solar Gatehollow ones. */
    var scene = story.getScene(sceneId, storyStateForEngine());
    storyPlay.scene = scene;
    /* V218 STORY HEADER: the location pill only ever updated from
     * the overworld loop, so story scenes froze it on the last town
     * (Saltquay - Night through the Vexhall scenes). Name the scene
     * location here and clear the overworld pill cache so the town
     * name repaints on return to the field. Guarded on everStarted
     * so title and creation keep their blank pill. */
    if (scene && scene.location) {
      try {
        var owState218 = window.FED13.overworld && window.FED13.overworld.state;
        if (owState218 && owState218.everStarted) {
          var locEl218 = document.getElementById('fed13-location');
          if (locEl218) { locEl218.textContent = scene.location; }
          owState218._locText = null;
        }
      } catch (e218) {}
    }
    storyPlay.phase = 'lines';
    storyPlay.choiceSel = 0;
    storyPlay.lineVideo = null;
    storyPlay.fxStart = Date.now();
    var total = 0;
    var shown = 0;
    var res = story.playScene(sceneId, storyStateForEngine(), function (ln, next, sc) {
      /* V9-SYS: staged scenes pick their beat frame from the line,
       * the same rule FED13.engine.showDialogue uses. The story
       * runner passes its own display here, so showDialogue never
       * runs for story scenes and the staging state would stay
       * empty forever: the celebration sparkle and the Ghoul beats
       * would never draw. Set or clear the staging per line. */
      if (sc && sc.staging && sc.staging.beats && typeof ln.beat === 'number') {
        setStaging(sc.staging.beats, ln.beat);
      } else {
        clearStaging();
      }
      /* V35: a line can carry its own video, which beats the scene
       * video for that line only. The Cragfall lies ahead line of
       * the pilgrim road walk carries cs-cragfall-ahead.mp4. A
       * line with no video falls back to the scene video. */
      storyPlay.lineVideo = (ln && ln.video) || null;
      shown++;
      var portrait = (ln && ln.portrait) || null;
      var who = (ln && ln.speakerName) ? ln.speakerName + ': ' : '';
      var text = who + ((ln && ln.text) || '');
      showText([text], portrait, function () {
        if (total > 0 && shown >= total) {
          storyLinesDone();
        } else if (typeof next === 'function') {
          next();
        } else {
          storyLinesDone();
        }
      }, (ln && ln.speakerName) || null);
    });
    total = (res && res.lines) ? res.lines.length : 0;
    if (total === 0) {
      storyLinesDone();
    }
  }
  /* V9-ART: egg pick preview, top screen during the egg_choice
   * choice phase. All 3 eggs large in a row with name and type under
   * each, the selected one in a gold frame, and a preview panel below
   * showing the selected egg's hatched Wildlife FRONT sprite, its
   * name, Codex number, type, and one-line hatch hint. Nothing here
   * shows a back sprite: the preview faces the player. */
  function drawEggPickPreviewTop(ctx, t) {
    var sel = (storyPlay && storyPlay.choiceSel) || 0;
    for (var i = 0; i < EGGS.length; i++) {
      var x = 16 + i * 84;
      var eggBob = Math.sin((t || 0) / 700 + i * 2.1) * 3 - (i === sel ? 2 : 0);
      var eggSize = 56;
      if (i === sel) {
        eggSize = 56 + 8 * cutsceneEaseOutBack(Math.min(1, (Date.now() - (eggSelAnim.at || Date.now())) / 260));
        var eggGlow = ctx.createRadialGradient(x + 28, 72, 4, x + 28, 72, 44);
        eggGlow.addColorStop(0, 'rgba(232,200,56,0.28)');
        eggGlow.addColorStop(1, 'rgba(232,200,56,0)');
        ctx.fillStyle = eggGlow;
        ctx.fillRect(x - 16, 28, 88, 88);
      }
      var ok = drawImageOrNull(ctx, EGGS[i].img, x + (56 - eggSize) / 2, 44 + eggBob - (eggSize - 56) / 2, eggSize, eggSize);
      if (i === sel) {
        var framePulse = 0.5 + 0.5 * Math.sin(Date.now() / 380);
        ctx.strokeStyle = 'rgba(232,200,56,' + (0.7 + 0.3 * framePulse).toFixed(3) + ')';
        ctx.lineWidth = 3;
        ctx.strokeRect(x - 4, 40, 64, 64);
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.4 * framePulse).toFixed(3) + ')';
        ctx.lineWidth = 1;
        ctx.strokeRect(x - 7, 37, 70, 70);
      }
      drawText(ctx, EGGS[i].name, x + 6, 106, i === sel ? '#e8c838' : '#fff');
      /* Type centred under its egg: "Flying and Dragon" at 8px is
       * wider than the 84px column, and left aligned it ran into the
       * next egg's type ("Dragon Grass"). */
      ctx.font = '8px monospace';
      var typeW = ctx.measureText(EGGS[i].type).width;
      drawText(ctx, EGGS[i].type, x + 28 - Math.floor(typeW / 2), 118, '#8888aa', '8px monospace');
    }
    var egg = EGGS[sel];
    /* V10-EGG: the preview panel used to spill its third hint line
     * ("ground." / "to grow.") across the bottom gold border: header
     * 137, type 148, hint lines at 159/170/181, and 9px ink runs to
     * y + 11, so the third line ended at 192, past the panel bottom
     * at 188. Panel now starts 2px higher and the rows are tightened
     * (header 134, type 144, hint 154 step 10), so the third hint
     * line tops at 174 and its ink ends at 185, inside the panel.
     * Eggs, sprites, and the hatch animation are untouched. */
    ctx.fillStyle = 'rgba(5,5,15,0.72)';
    ctx.fillRect(6, 128, W - 12, 60);
    ctx.strokeStyle = '#e8c838';
    ctx.lineWidth = 1;
    ctx.strokeRect(7, 129, W - 14, 58);
    drawImageOrNull(ctx, egg.front, 12, 134, 48, 48);
    drawText(ctx, 'Hatches: ' + egg.name + ', Codex ' + egg.codex, 66, 134, '#e8c838');
    drawText(ctx, egg.type, 66, 144, '#fff', '9px monospace');
    /* Hint wraps to 3 lines: the Puk and Mandragora hints run long,
     * and the old 2-line cap silently dropped the tail ("ground."). */
    ctx.font = '9px monospace';
    var hintLines = wrapLines(ctx, egg.hint, W - 76);
    for (var h = 0; h < hintLines.length && h < 3; h++) {
      drawText(ctx, hintLines[h], 66, 154 + h * 10, '#c8c8e8', '9px monospace');
    }
  }
  function drawStoryChoice(ctx, scene, selected) {
    ctx.font = '10px monospace';
    drawText(ctx, 'PICK ONE', 10, 8, '#e8c838', '11px monospace');
    var y = 26;
    var promptLines = wrapLines(ctx, scene.choice.prompt, W - 20);
    for (var i = 0; i < promptLines.length; i++) {
      drawText(ctx, promptLines[i], 10, y, '#fff');
      y += 12;
    }
    y += 4;
    if (menuSelAnim.sel !== selected) { menuSelAnim.sel = selected; menuSelAnim.at = Date.now(); }
    var choiceSlide = (1 - cutsceneEaseOutCubic((Date.now() - menuSelAnim.at) / 180)) * 10;
    var choicePulse = 0.5 + 0.5 * Math.sin(Date.now() / 420);
    for (var j = 0; j < scene.choice.options.length; j++) {
      var optLines = wrapLines(ctx, scene.choice.options[j].label, W - 34);
      var h = optLines.length * 12 + 4;
      if (j === selected) {
        ctx.fillStyle = 'rgba(232,200,56,' + (0.88 + 0.12 * choicePulse).toFixed(3) + ')';
        ctx.fillRect(6 + choiceSlide, y - 2, W - 12, h + 2);
        ctx.strokeStyle = 'rgba(16,16,48,' + (0.6 + 0.4 * choicePulse).toFixed(3) + ')';
        ctx.strokeRect(6.5 + choiceSlide, y - 1.5, W - 13, h + 1);
      }
      for (var k = 0; k < optLines.length; k++) {
        var marker = (j === selected && k === 0) ? '> ' : '  ';
        var rowX = 10 + ((j === selected) ? choiceSlide + Math.sin(Date.now() / 300) * 1.5 : 0);
        drawText(ctx, marker + optLines[k], rowX, y + k * 12, j === selected ? '#101030' : '#fff');
      }
      /* V9-ART: egg pick rows carry their egg sprite at the right,
       * so each option reads as its egg at a glance. */
      if (scene.id === 'egg_choice') {
        var eggOpt = hatchEggById(scene.choice.options[j].id);
        drawImageOrNull(ctx, eggOpt.img, W - 34, y - 2, 20, 20);
      }
      y += h + 2;
    }
    drawBottomHint(ctx, 'Up and Down to pick. A to confirm.');
  }
  /* V9-SYS: the egg pick hatch, run only after the Yes on the egg
   * confirm panel. Moved here verbatim from the old egg_choice
   * branch in the choice handler (SCHOOL SCENES FIX v8-grid-pill):
   * the story choice hook (setStarterWildlife, already run) only
   * sets state fields, so this does the party push and the hatch
   * into grad_hatch, exactly as the old egg screen did. */
  function eggChoiceHatch(eggId) {
    var egg = hatchEggById(eggId);
    /* V35-FIXA item 7: same pre-hatch entry shape as the egg screen
     * pick, id and egg art included, so the pick-to-hatch window
     * never shows a Wildlife sprite for the egg. */
    /* V77 STORAGE: the hatch joins the party unless the five-monster
     * cap is full, in which case it waits in the Monster Bank. */
    var hatchWhere = partyAddPartner({ kind: 'Wildlife', id: egg.id, name: egg.name, codex: egg.codex, type: egg.type, level: 1, hp: 12, maxHp: 12, egg: true, bond: 1, img: egg.img });
    syncPlayerProfile();
    setFlag('egg_picked');
    setFlag('egg_' + egg.id);
    saveGame();
    /* V9-ART: the pick confirms visibly before the hatch starts: a
     * text box with the picked egg as its portrait, naming the egg
     * and its type. Phase flips to feedback so the text box draws
     * instead of the choice list. A advances it, then the hatch
     * sequence plays. */
    storyPlay.phase = 'feedback';
    var hatchLines = ['You picked the ' + egg.name + ' egg, ' + egg.type + '.',
      'It is warm in your hands. The hatch begins.'];
    if (hatchWhere === 'bank') { hatchLines.push('Your party is full, so it waits in the Monster Bank.'); }
    showText(hatchLines, egg.img, function () {
      playHatchSequence(egg.id, function () {
        startStoryScene('grad_hatch');
      });
    });
  }
  screens.storyScene = {
    enter: function (data) {
      var sceneId = (data && data.sceneId) || null;
      var story = (window.FED13 && window.FED13.story) || null;
      if (!story || !sceneId || !story.getScene(sceneId)) {
        setScreen('overworld');
        return;
      }
      storyPlay = { sceneId: sceneId, scene: null, phase: 'lines', choiceSel: 0 };
      storyPlayLines(sceneId);
    },
    onPress: function (a) {
      if (textBox.active) { return; }
      /* V10-EGG: egg pick confirm defaults to No (1), so a straight
       * A press backs out to the choice list with nothing picked.
       * Up and Down flip Yes and No, B backs out to the choice
       * list, A on Yes hatches the pending egg, A on No backs out.
       * Nothing is picked until Yes. */
      if (storyPlay && storyPlay.phase === 'eggConfirm') {
        if (a === 'up' || a === 'down') { storyEggConfirmSel = (storyEggConfirmSel + 1) % 2; }
        else if (a === 'cancel') { storyEggPending = null; storyPlay.phase = 'choice'; }
        else if (a === 'confirm' || a === 'start') {
          if (storyEggConfirmSel === 0) {
            var pendingEgg = storyEggPending;
            storyEggPending = null;
            eggChoiceHatch(pendingEgg);
          } else {
            storyEggPending = null;
            storyPlay.phase = 'choice';
          }
        }
        return;
      }
      if (!storyPlay || storyPlay.phase !== 'choice' || !storyPlay.scene || !storyPlay.scene.choice) { return; }
      var opts = storyPlay.scene.choice.options || [];
      if (!opts.length) { return; }
      if (a === 'up') { storyPlay.choiceSel = (storyPlay.choiceSel + opts.length - 1) % opts.length; }
      else if (a === 'down') { storyPlay.choiceSel = (storyPlay.choiceSel + 1) % opts.length; }
      else if (a === 'confirm' || a === 'start') {
        var scene = storyPlay.scene;
        var opt = opts[storyPlay.choiceSel];
        var story = window.FED13.story;
        try { story.choose(scene.id, opt.id, storyStateForEngine()); } catch (e) {}
        saveGame();
        if (scene.id === 'egg_choice') {
          /* V9-SYS: the egg pick is the one story choice that cannot
           * be undone, so it asks first. The pick only hatches when
           * the player answers Yes on the confirm panel; No returns
           * to the choice list with nothing picked. */
          storyEggPending = opt.id;
          storyEggConfirmSel = 1;
          storyPlay.phase = 'eggConfirm';
          return;
        }
        if (scene.examQuestion && typeof story.examQuestionFeedback === 'function') {
          var fb = null;
          try { fb = story.examQuestionFeedback(scene.examQuestion, opt.id); } catch (e) { fb = null; }
          if (fb) {
            storyPlay.phase = 'feedback';
            var verdict = fb.correct ? 'Correct. ' : 'Wrong. ';
            showText(['Clerk Ivo: ' + verdict + fb.explain], story.portraits.hunterClerk, function () {
              storyAdvance();
            }, 'Clerk Ivo');
            return;
          }
        }
        storyAdvance();
      }
    },
    update: function () { textUpdate(); },
    draw: function (t) {
      if (!storyPlay || !storyPlay.scene) { return; }
      var scene = storyPlay.scene;
      clearScreen(topCtx, '#0a0a1e');
      /* V22 STAGING HEADER: the title fits on ONE line now. It used
       * to wrap at 12px to two lines ("GRAD ARC: REGISTER WITH A
       * BAZAAR OR GUILD"), and the second line crowded the subtitle
       * below it. Shrink 12px down to 8px until the whole title fits
       * the screen width; every shipped title fits at 8px or larger.
       * Only a title still too wide at 8px wraps, to at most two
       * lines, and the subtitle always sits below the last title
       * line, so the two can never overlap. */
      var stagingTitle = (scene.title || 'STORY').toUpperCase();
      var stagingTitlePx = 12;
      topCtx.font = stagingTitlePx + 'px monospace';
      while (stagingTitlePx > 8 && topCtx.measureText(stagingTitle).width > W - 20) {
        stagingTitlePx--;
        topCtx.font = stagingTitlePx + 'px monospace';
      }
      var titleLines = [stagingTitle];
      if (topCtx.measureText(stagingTitle).width > W - 20) {
        titleLines = wrapLines(topCtx, stagingTitle, W - 20).slice(0, 2);
      }
      var stagingTitleStep = stagingTitlePx + 2;
      for (var ti = 0; ti < titleLines.length; ti++) {
        drawText(topCtx, titleLines[ti], 10, 8 + ti * stagingTitleStep, '#e8c838', stagingTitlePx + 'px monospace');
      }
      /* V43 L2: the location line had no fit guard, unlike the title
       * directly above it: fixed 9px, so any long location clipped
       * at the right canvas edge. Shrink 9px down to 7px, then wrap
       * to at most two lines, the same pattern as the title. Both
       * draw sites below use these lines. */
      var stagingLocPx = 9;
      topCtx.font = stagingLocPx + 'px monospace';
      while (stagingLocPx > 7 && scene.location && topCtx.measureText(scene.location).width > W - 20) {
        stagingLocPx--;
        topCtx.font = stagingLocPx + 'px monospace';
      }
      var stagingLocLines = [];
      if (scene.location) {
        stagingLocLines = (topCtx.measureText(scene.location).width > W - 20)
          ? wrapLines(topCtx, scene.location, W - 20).slice(0, 2)
          : [scene.location];
      }
      for (var sli = 0; sli < stagingLocLines.length; sli++) {
        drawText(topCtx, stagingLocLines[sli], 10, 8 + titleLines.length * stagingTitleStep + sli * 11, '#c8c8e8', stagingLocPx + 'px monospace');
      }
      /* V9-ART: during the egg pick, the top screen is the egg
       * preview (3 eggs, selected preview panel) instead of the
       * mountain background. */
      /* V9-SYS: a staged scene draws its current beat frame under
       * the title, clipped to the picture area so the title and
       * location stay readable. The beat carries the background,
       * sprites, and FX (sparkle for the permit celebration). A
       * scene without staging, or a line without a beat, falls back
       * to the plain background image as before. */
      var staged = (scene.staging && scene.staging.beats) ? currentStagingBeat() : null;
      if ((storyPlay.phase === 'choice' || storyPlay.phase === 'eggConfirm') && scene.id === 'egg_choice') { cutsceneVideoClear(); drawEggPickPreviewTop(topCtx, t); }
      else if (staged) {
        /* V80 E-27: a staged beat with a video plays fullscreen like
         * every other clip. The old clip rect (0, 48, 256, 144) kept
         * the Ghoul clip in the picture area under the title block
         * while the other ten clips filled the whole top screen.
         * The Ghoul scene is the only staged scene whose beats carry
         * a video, so this branch only changes that scene. Draw the
         * clip fullscreen first (video, PNG cover if it is not ready
         * yet), redraw the scene title strip over it, then draw the
         * beat frame clipped to the picture area as before, so the
         * sprites, FX, and beat title keep their exact layout. The
         * clipped frame redraws the same video over the picture area,
         * same pixels, so nothing double-draws visibly. A staged beat
         * with no video keeps the old picture-area clip. */
        if (staged.video) {
          drawVideoOrPanningFullscreen(topCtx, staged.video, staged.background, t);
          var stagedStripH = 8 + titleLines.length * stagingTitleStep + (stagingLocLines.length * 11) + 4;
          topCtx.fillStyle = 'rgba(10,10,30,0.65)';
          topCtx.fillRect(0, 0, W, stagedStripH);
          for (var sst = 0; sst < titleLines.length; sst++) {
            drawText(topCtx, titleLines[sst], 10, 8 + sst * stagingTitleStep, '#e8c838', stagingTitlePx + 'px monospace');
          }
          for (var ssl = 0; ssl < stagingLocLines.length; ssl++) {
            drawText(topCtx, stagingLocLines[ssl], 10, 8 + titleLines.length * stagingTitleStep + ssl * 11, '#c8c8e8', stagingLocPx + 'px monospace');
          }
        }
        topCtx.save();
        topCtx.beginPath();
        /* V14 STAGING HEADER: the picture clip starts at y 48, not
         * y 40, so a two-line title's location line (y 36-45) is never
         * sliced by the picture edge. */
        topCtx.rect(0, 48, W, H - 48);
        topCtx.clip();
        drawStagingFrame(topCtx, staged, t);
        topCtx.restore();
      }
      /* W9 v11: a scene without staging pans across its background
       * instead of sitting still under the title. V35: a scene with
       * a video plays the clip fullscreen across the whole top
       * screen, PNG cover if the clip fails. The clip covers the
       * title drawn above, so the title and location ride a thin
       * translucent strip over the clip, the same strip staging
       * beats use. A scene with no video keeps the old inset. */
      else if (scene.background) {
        var storyVideo = (storyPlay && storyPlay.lineVideo) || scene.video || null;
        if (storyVideo) {
          drawVideoOrPanningFullscreen(topCtx, storyVideo, scene.background, t);
          var storyStripH = 8 + titleLines.length * stagingTitleStep + (stagingLocLines.length * 11) + 4;
          topCtx.fillStyle = 'rgba(10,10,30,0.65)';
          topCtx.fillRect(0, 0, W, storyStripH);
          for (var sti = 0; sti < titleLines.length; sti++) {
            drawText(topCtx, titleLines[sti], 10, 8 + sti * stagingTitleStep, '#e8c838', stagingTitlePx + 'px monospace');
          }
          for (var sli2 = 0; sli2 < stagingLocLines.length; sli2++) {
            drawText(topCtx, stagingLocLines[sli2], 10, 8 + titleLines.length * stagingTitleStep + sli2 * 11, '#c8c8e8', stagingLocPx + 'px monospace');
          }
        } else {
          /* V91 M1: the old 224x110 inset left the bottom of the top
           * canvas as flat navy. The background now covers the full
           * top canvas, cover fit, with the same thin title strip
           * the video branch draws over it. */
          drawVideoOrPanningFullscreen(topCtx, null, scene.background, t);
          drawVexhallDressing(topCtx, scene.id, t); /* V219 */
          var insetStripH = 8 + titleLines.length * stagingTitleStep + (stagingLocLines.length * 11) + 4;
          topCtx.fillStyle = 'rgba(10,10,30,0.65)';
          topCtx.fillRect(0, 0, W, insetStripH);
          for (var iti = 0; iti < titleLines.length; iti++) {
            drawText(topCtx, titleLines[iti], 10, 8 + iti * stagingTitleStep, '#e8c838', stagingTitlePx + 'px monospace');
          }
          for (var ili = 0; ili < stagingLocLines.length; ili++) {
            drawText(topCtx, stagingLocLines[ili], 10, 8 + titleLines.length * stagingTitleStep + ili * 11, '#c8c8e8', stagingLocPx + 'px monospace');
          }
        }
      }
      /* GATE-SEAL SHIELD: the live route to the gate seal is this
       * screen playing road_down_gate, whose scene carries
       * fx ['shield']. No staging beat covers it, so the scene FX
       * draws here, over the background and video, under the title
       * strip, through FED13.story.fx.draw, never from an image
       * file. It forms over the first 900 ms of the scene, then
       * loops on the same 1400 ms clock the staging FX uses, so
       * the hexagon shield animates for the whole seal scene. A
       * staged scene draws its own beat FX instead, never both. */
      var sceneFx = (scene.fx || []);
      if (!staged && sceneFx.indexOf('shield') >= 0) {
        var sceneElapsed = Date.now() - (storyPlay.fxStart || Date.now());
        var sceneT = ((sceneElapsed % 1400) / 1400);
        var sceneBuild = Math.min(1, sceneElapsed / 900);
        var sceneEase = sceneBuild * sceneBuild * (3 - 2 * sceneBuild);
        var sceneFxApi = null;
        try { sceneFxApi = window.FED13 && window.FED13.story && window.FED13.story.fx; } catch (e) { sceneFxApi = null; }
        if (sceneFxApi && typeof sceneFxApi.draw === 'function') {
          try { sceneFxApi.draw(topCtx, 'shield', 128, 112, 84 * (0.55 + 0.45 * sceneEase), sceneT); } catch (e) {}
        }
      }
      clearScreen(bottomCtx, '#0a0a1e');
      /* V91 M1: dimmed scene backdrop behind the dialogue box, so
       * the bottom canvas is themed art, not flat navy void. */
      drawStoryBottomBackdrop(bottomCtx, scene, staged);
      if (storyPlay.phase === 'eggConfirm') {
        /* V9-SYS: the egg pick confirm panel. It names the pending
         * egg and says the pick cannot be changed. */
        var pendEgg = hatchEggById(storyEggPending);
        drawConfirmPanel(bottomCtx, 'PICK THIS EGG?', [
          'The ' + pendEgg.name + ' egg, ' + pendEgg.type + ', will be',
          'your starter Wildlife. This pick cannot be changed.'
        ], storyEggConfirmSel);
        drawTextBox(bottomCtx);
      } else if (storyPlay.phase === 'choice' && scene.choice) {
        drawStoryChoice(bottomCtx, scene, storyPlay.choiceSel);
      } else {
        drawTextBox(bottomCtx);
      }
    }
  };

  /* ---------- GUILD JOB BOARD: Main Mission 1 card ---------- */
  /* DS style. Top screen: the pinned card, Maren Saltwright portrait,
   * seal, and the 1,000,000 Cr bounty in large gold type. Bottom
   * screen: the mission text, the stakes, the fine print toggle, and
   * the accept flow. Reading the card never accepts it. Accepting
   * happens only on the Accept option, and it calls the story choice
   * hook so the viewed, accepted, and declined flags stay in one
   * place. Declining, or B, walks away and stops the board dialogue
   * chain without accepting. After the board lines play, the menu
   * offers the harbor hall, which hands mm1_accept to the story
   * runner, so Trial Battle 1 launches, then the story continues
   * after the battle outcome. If the mission is already accepted, the card
   * opens straight at the harbor hall menu instead of Accept. */
  var jobBoardView = null;
  var jobBoardCb = null;
  var jobBoardSel = 0;
  var jobBoardFinePrint = false;
  var jobBoardMenuOpen = true;
  var jobBoardPhase = 'card'; /* card, accepted, ready, briefed, done */
  var jobBoardStoryMode = false;
  var jobBoardReturnScreen = 'overworld';

  function getMainMission1Card() {
    try {
      if (window.FED13 && window.FED13.story && window.FED13.story.mainMission1) {
        return window.FED13.story.mainMission1;
      }
    } catch (e) {}
    return null;
  }

  function normalizeMissionCard(card) {
    var raw = card || getMainMission1Card() || {};
    var c = raw.card || raw;
    /* V20 U12: the card front draws the danger text in 2 lines at
     * 9px over a 168px width, under the portrait. The Maren front
     * text ("He beat the whole defense a year ago and promised
     * to return.") wraps to 3 lines, so the third line ("return.")
     * was cut by the 2-line cap and the front ended mid-sentence.
     * The front is shortened to a sentence that fits its 2 lines;
     * the full text stays on the card back (body lines), which
     * this does not touch. story.js keeps the long text. */
    var frontDanger = c.danger || '';
    if (frontDanger === 'He beat the whole defense a year ago and promised to return.') {
      frontDanger = 'He beat our defense a year ago.';
    }
    return {
      rank: c.rank || 'Main Mission 1',
      heading: c.heading || 'TAKEDOWN: MAREN SALTWRIGHT',
      body: c.body || '',
      lines: c.lines || (c.body ? [c.body] : []),
      reward: c.reward || '1,000,000 Cr',
      postedBy: c.postedBy || 'Saltquay Guild',
      seal: c.seal || 'ONE OF THE 13',
      zodiac: c.zodiac || 'Pisces',
      targetRoleShort: c.targetRoleShort || 'Pisces of the 12 zodiacs',
      placeShort: c.placeShort || 'Realm Map member',
      danger: frontDanger,
      stakes: c.stakes || '',
      location: c.location || raw.location || 'Saltquay harbor hall',
      trial: c.trial || 'Trial Battle 1',
      finePrint: c.finePrint || raw.rewardNote || '',
      acceptLabel: c.acceptLabel || 'Accept the mission',
      finePrintLabel: c.finePrintLabel || 'Read the fine print',
      declineLabel: c.declineLabel || 'Walk away for now',
      portrait: raw.targetPortrait || c.portrait || 'assets/p_maren.png',
      targetName: raw.target || 'Maren Saltwright'
    };
  }

  function jobBoardItems() {
    if (!jobBoardView) { return []; }
    if (jobBoardPhase === 'ready') { return ['Go to the harbor hall', 'Stay at the board']; }
    if (jobBoardPhase === 'done') { return ['Back to Saltquay']; }
    return [jobBoardView.acceptLabel, jobBoardView.finePrintLabel, jobBoardView.declineLabel];
  }

  function jobBoardClose() {
    var ret = jobBoardReturnScreen || 'overworld';
    if (ret === 'jobBoard') { ret = 'overworld'; }
    jobBoardView = null;
    jobBoardCb = null;
    jobBoardMenuOpen = true;
    jobBoardFinePrint = false;
    jobBoardPhase = 'card';
    jobBoardStoryMode = false;
    setScreen(ret);
  }

  function jobBoardAccept() {
    var cb = jobBoardCb;
    try {
      if (window.FED13 && window.FED13.story && window.FED13.story.hooks &&
          typeof window.FED13.story.hooks.chooseMainMission1 === 'function') {
        window.FED13.story.hooks.chooseMainMission1(state, 'accept');
      } else {
        setFlag('mainMission1Accepted', true);
        setFlag('mainMission1Declined', false);
      }
    } catch (e) {}
    jobBoardPhase = 'accepted';
    jobBoardMenuOpen = false;
    if (cb && typeof cb.onAccept === 'function') {
      cb.onAccept();
      return;
    }
    jobBoardClose();
  }

  function jobBoardDecline() {
    var cb = jobBoardCb;
    try {
      if (window.FED13 && window.FED13.story && window.FED13.story.hooks &&
          typeof window.FED13.story.hooks.chooseMainMission1 === 'function') {
        window.FED13.story.hooks.chooseMainMission1(state, 'decline');
      } else {
        setFlag('mainMission1Accepted', false);
        setFlag('mainMission1Declined', true);
      }
    } catch (e) {}
    jobBoardClose();
    if (cb && typeof cb.onDecline === 'function') { cb.onDecline(); }
  }

  function showMissionCard(card, cb) {
    if (!topCanvas || !bottomCanvas) { return { ok: false, error: 'engine not started' }; }
    var view = normalizeMissionCard(card);
    if (!view) { return { ok: false, error: 'no mission card data' }; }
    jobBoardView = view;
    jobBoardCb = cb || null;
    jobBoardSel = 0;
    jobBoardFinePrint = false;
    jobBoardMenuOpen = true;
    jobBoardStoryMode = !!(cb && cb.story);
    /* Reopening the card from the card screen itself (already
     * accepted, board lines replaying) must not overwrite the way
     * back out with the card screen. */
    if (currentScreen !== 'jobBoard') {
      jobBoardReturnScreen = currentScreen || 'overworld';
    }
    var already = !!(cb && cb.alreadyAccepted);
    if (!already && state && state.flags && state.flags.mainMission1Accepted) { already = true; }
    jobBoardPhase = already ? 'ready' : 'card';
    setScreen('jobBoard');
    return { ok: true, phase: jobBoardPhase, reward: view.reward, target: view.targetName };
  }

  function drawMissionCardTop(ctx, t) {
    var v = jobBoardView;
    drawTopBanner(ctx, 'GUILD JOB BOARD', 'Saltquay guild hall. First card on the board.');
    if (!v) { return; }
    drawBox(ctx, 6, 46, 244, 140, '#f8f0c8', '#e8c838');
    ctx.fillStyle = '#a01818';
    ctx.fillRect(8, 48, 240, 16);
    drawText(ctx, v.rank.toUpperCase(), 12, 52, '#ffffff', 'bold 9px monospace');
    var sealW = ctx.measureText(v.seal).width;
    drawText(ctx, v.seal, 248 - 4 - sealW, 52, '#ffe98a', 'bold 9px monospace');
    drawImageOrNull(ctx, v.portrait, 14, 70, 56, 56);
    ctx.strokeStyle = '#101030';
    ctx.lineWidth = 2;
    ctx.strokeRect(15, 71, 54, 54);
    drawText(ctx, v.targetName.toUpperCase(), 78, 70, '#101030', 'bold 11px monospace');
    drawText(ctx, v.targetRoleShort, 78, 84, '#5a3a1a', '9px monospace');
    drawText(ctx, v.placeShort, 78, 96, '#5a3a1a', '9px monospace');
    ctx.font = '9px monospace';
    var dangerLines = wrapLines(ctx, v.danger, 168);
    for (var i = 0; i < dangerLines.length && i < 2; i++) {
      drawText(ctx, dangerLines[i], 78, 108 + i * 11, '#a01818', '9px monospace');
    }
    var pulse = 0.5 + 0.5 * Math.sin((t || 0) / 500);
    /* DIALOGUE-FIT v9: the label was drawn left-aligned at x 128, so it
     * sat right of centre over the centred reward below it. Centre it. */
    ctx.font = 'bold 9px monospace';
    var bountyW = ctx.measureText('BOUNTY').width;
    drawText(ctx, 'BOUNTY', 128 - bountyW / 2, 132, '#8a6d00', 'bold 9px monospace');
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8a6d00';
    ctx.font = 'bold 20px monospace';
    ctx.textBaseline = 'top';
    ctx.fillText(v.reward, 128, 144);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(232,200,56,' + (0.4 + 0.5 * pulse) + ')';
    ctx.fillRect(58, 168, 140, 2);
    var sweepX = 58 + ((Date.now() / 8) % 140);
    ctx.fillStyle = 'rgba(255,255,255,' + (0.35 + 0.35 * pulse).toFixed(3) + ')';
    ctx.fillRect(sweepX, 168, 10, 2);
  }

  function drawMissionCardBottom(ctx) {
    var v = jobBoardView;
    clearScreen(ctx, '#0a0a1e');
    if (!v) { return; }
    drawText(ctx, v.heading, 10, 8, '#e8c838', 'bold 11px monospace');
    ctx.font = '10px monospace';
    var y = 24;
    var lines = [];
    var i = 0;
    if (jobBoardFinePrint) {
      drawText(ctx, 'FINE PRINT', 10, y, '#a8d8f0', 'bold 10px monospace');
      y += 14;
      /* DIALOGUE-FIT v9: measure with the font that is drawn. The wrap
       * below used to measure with the bold 10px the label left on the
       * context; bold monospace advances the same as regular, so this
       * only locks the assumption in place. */
      ctx.font = '10px monospace';
      lines = wrapLines(ctx, v.finePrint, W - 20);
      for (i = 0; i < lines.length && i < 6; i++) {
        drawText(ctx, lines[i], 10, y + i * 12, '#c8c8e8');
      }
      y += Math.min(lines.length, 6) * 12 + 4;
      /* DIALOGUE-FIT v9: this line was drawn unwrapped at 9px, 67 chars
       * (363px) from x 10, so the 1,000,000 Cr tail ran off the right
       * edge of the screen. Wrap it at the size it is drawn. */
      ctx.font = '9px monospace';
      var walletLines = wrapLines(ctx, 'Wallet cap 1,000,000 Cr. This bounty alone lands at 1,000,000 Cr.', W - 20);
      for (i = 0; i < walletLines.length && i < 2; i++) {
        drawText(ctx, walletLines[i], 10, y + i * 11, '#ffe98a', '9px monospace');
      }
    } else {
      for (i = 0; i < v.lines.length; i++) {
        var wl = wrapLines(ctx, v.lines[i], W - 20);
        for (var j = 0; j < wl.length && y < 84; j++) {
          drawText(ctx, wl[j], 10, y, '#ffffff');
          y += 10;
        }
      }
      y += 2;
      drawText(ctx, 'STAKES', 10, y, '#e8c838', 'bold 9px monospace');
      y += 11;
      /* V10-ENGINE-UI item 3: the trial line used to land at y 138,
       * exactly under the menu (rows start y 138), so the gold
       * highlight bar hid it. The card bottom is reworked to a
       * fixed budget: body and stakes at 10px pitch, the trial
       * strip fixed at y 118 and 128, and the stakes capped to
       * whatever fits above that strip, so the trial line can
       * never slide under the menu whatever the card text is.
       * Trial line 2 ends at 128 + 9 = 137, one pixel above the
       * menu highlight. Its colour is brightened from dim grey
       * to readable light blue-grey. */
      ctx.font = '10px monospace';
      var sl = wrapLines(ctx, v.stakes, W - 20);
      var stakesRoom = 118 - y;
      var stakesMax = Math.max(0, Math.min(3, Math.floor(stakesRoom / 10)));
      for (i = 0; i < sl.length && i < stakesMax; i++) {
        drawText(ctx, sl[i], 10, y + i * 10, '#c8c8e8');
      }
      ctx.font = '9px monospace';
      var trialLines = wrapLines(ctx, v.trial + '. ' + v.location + '. Posted by the ' + v.postedBy + '.', W - 20);
      for (i = 0; i < trialLines.length && i < 2; i++) {
        drawText(ctx, trialLines[i], 10, 118 + i * 10, '#c8c8e8', '9px monospace');
      }
    }
    if (textBox.active) {
      drawTextBox(ctx);
      return;
    }
    if (jobBoardMenuOpen) {
      var items = jobBoardItems();
      var y0 = 138;
      for (var m = 0; m < items.length; m++) {
        var my = y0 + m * 14;
        if (m === jobBoardSel) {
          ctx.fillStyle = '#e8c838';
          ctx.fillRect(6, my - 1, W - 12, 13);
          drawText(ctx, '> ' + items[m], 10, my, '#101030');
        } else {
          drawText(ctx, '  ' + items[m], 10, my, '#ffffff');
        }
      }
      drawBottomHint(ctx, 'A: choose  B: walk away');
    }
  }

  screens.jobBoard = {
    enter: function () { jobBoardSel = 0; },
    onPress: function (a) {
      if (textBox.active) { return; }
      if (!jobBoardView) { return; }
      var items = jobBoardItems();
      if (a === 'up') { jobBoardSel = (jobBoardSel + items.length - 1) % items.length; }
      else if (a === 'down') { jobBoardSel = (jobBoardSel + 1) % items.length; }
      else if (a === 'cancel') {
        if (jobBoardPhase === 'card') { jobBoardDecline(); }
        else { jobBoardClose(); }
      }
      else if (a === 'confirm' || a === 'start') {
        if (!jobBoardMenuOpen) { return; }
        if (jobBoardPhase === 'ready') {
          if (jobBoardSel === 0) {
            /* Harbor hall: hand mm1_accept to the story runner, the
             * same runner that plays the cold open and grad arc
             * battles, so Trial Battle 1 launches from its battle
             * block instead of playing as dialogue only. The bare
             * playScene call that used to sit here played the lines
             * through showDialogue and never consumed the battle.
             * Clear the board state first; the runner owns the next
             * screen from here, and the win continues the story. */
            jobBoardView = null;
            jobBoardCb = null;
            jobBoardMenuOpen = true;
            jobBoardFinePrint = false;
            jobBoardPhase = 'card';
            jobBoardStoryMode = false;
            try {
              if (window.FED13 && window.FED13.story && typeof window.FED13.story.getScene === 'function' && window.FED13.story.getScene('mm1_accept')) {
                startStoryScene('mm1_accept');
              } else { jobBoardClose(); }
            } catch (e) { jobBoardClose(); }
          } else { jobBoardClose(); }
          return;
        }
        if (jobBoardPhase === 'done') { jobBoardClose(); return; }
        if (jobBoardSel === 0) { jobBoardAccept(); }
        else if (jobBoardSel === 1) { jobBoardFinePrint = !jobBoardFinePrint; }
        else if (jobBoardSel === 2) { jobBoardDecline(); }
      }
    },
    update: function () {
      textUpdate();
      if (jobBoardStoryMode && jobBoardView && !textBox.active) {
        if (jobBoardPhase === 'accepted') {
          jobBoardPhase = 'ready';
          jobBoardMenuOpen = true;
          jobBoardSel = 0;
        } else if (jobBoardPhase === 'briefed') {
          jobBoardPhase = 'done';
          jobBoardMenuOpen = true;
          jobBoardSel = 0;
        }
      }
    },
    draw: function (t) {
      drawMissionCardTop(topCtx, t);
      drawMissionCardBottom(bottomCtx);
    }
  };

  /* ---------- V51 TICK: WORLD TICK SCREEN ----------
   * New engine screen next to screens.jobBoard. Reached as the 7th item
   * in both pause menus. Commands go through code/tick.js (FED13.tick)
   * to the shared Worker; when no tick URL is set, the screen says so
   * plainly and submissions fail visibly, never silently to localStorage. */
  var worldTickSel = 0;
  var worldTickPhase = 'status'; /* status, train, deck, survival, confirm, report, done */
  var worldTickPrevPhase = 'status';
  var worldTickMsg = '';
  var worldTickConfirm = null;
  var worldTickConfirmSel = 1;
  var worldTickHintShown = '';
  function worldTickItems() {
    if (worldTickPhase === 'train') {
      var items = [];
      var party = state.party || [];
      for (var i = 0; i < party.length; i++) {
        items.push('Train ' + (party[i].name || 'partner') + ' Lv ' + (party[i].level || 1));
      }
      if (!items.length) { items.push('No partners yet'); }
      items.push('Back');
      return items;
    }
    if (worldTickPhase === 'deck') { return ['Submit current deploy team', 'Back']; }
    if (worldTickPhase === 'survival') { return ['Gather (Forage)', 'Mine', 'Log', 'Scout', 'Back']; }
    if (worldTickPhase === 'report') { return ['Back']; }
    return ['Train a creature', 'Set deploy deck', 'Survival task', 'Refresh world', 'Last tick report'];
  }
  function worldTickTick() {
    return (typeof window !== 'undefined' && window.FED13 && window.FED13.tick) ? window.FED13.tick : null;
  }
  /* V61 A-05: the World Tick pill carries two times, a countdown and
   * a wall-clock time, and the player must be able to tell them
   * apart. The connected label comes from tick.js and already says
   * "Next tick in 16h 31m", so the pill appends the wall-clock time
   * in parens: the countdown is the "in ..." half, the wall-clock
   * time is the parenthetical. When tick.js is missing there is no
   * countdown to show, so the pill falls back to the wall-clock
   * time alone, never a literal "--h --m" placeholder. */
  function worldTickPillText() {
    var tk = worldTickTick();
    if (tk) { return tk.nextTickLabel() + ' (03:00 Eastern).'; }
    return 'Next tick 03:00 Eastern.';
  }
  function worldTickSendConfirm() {
    var tk = worldTickTick();
    var c = worldTickConfirm;
    if (!c) { worldTickPhase = 'status'; return; }
    if (!tk || !tk.connected) {
      worldTickMsg = 'Not sent. Try again at the next tick.';
      worldTickPhase = 'done';
      return;
    }
    worldTickMsg = 'Sending...';
    worldTickPhase = 'done';
    tk.submitCommand(c.type, c.payload).then(function (j) {
      if (j && j.ok) { worldTickMsg = 'Sent. Command id ' + j.commandId + '.'; }
      else { worldTickMsg = 'Not sent. ' + ((j && (j.error_description || j.error)) || 'error'); }
    }).catch(function (err) { worldTickMsg = 'Not sent. ' + String(err); });
  }
  screens.worldTick = {
    enter: function (data) {
      screens.worldTick._returnTo = (data && data.returnTo) || 'overworld';
      worldTickSel = 0;
      worldTickPhase = 'status';
      worldTickMsg = '';
      worldTickConfirm = null;
      ensureTick();
      var tk = worldTickTick();
      if (tk) {
        try { tk.ensurePlayerId(); } catch (err) {}
        if (tk.connected) { tk.refresh().catch(function () {}); }
      }
      worldTickHintShown = '';
    },
    onPress: function (a) {
      if (textBox.active) { return; }
      if (worldTickPhase === 'confirm') {
        if (a === 'up' || a === 'down') { worldTickConfirmSel = (worldTickConfirmSel + 1) % 2; }
        else if (a === 'cancel' || a === 'menu') { worldTickPhase = worldTickPrevPhase; }
        else if (a === 'confirm') {
          if (worldTickConfirmSel === 0) { worldTickSendConfirm(); }
          else { worldTickPhase = worldTickPrevPhase; }
        }
        return;
      }
      if (worldTickPhase === 'done') {
        if (a === 'confirm' || a === 'cancel' || a === 'menu') { worldTickPhase = 'status'; worldTickSel = 0; }
        return;
      }
      var items = worldTickItems();
      if (a === 'up') { worldTickSel = (worldTickSel + items.length - 1) % items.length; }
      else if (a === 'down') { worldTickSel = (worldTickSel + 1) % items.length; }
      else if (a === 'cancel' || a === 'menu') {
        /* V142: in a sub-phase B goes back to the list (the status
         * phase), the Grimoire "B: back to the list" convention,
         * instead of dumping the player out of the whole screen.
         * At the top level (status) B still leaves the screen. */
        if (worldTickPhase === 'train' || worldTickPhase === 'deck' || worldTickPhase === 'survival' || worldTickPhase === 'report') { worldTickPhase = 'status'; worldTickSel = 0; }
        else { setScreen(screens.worldTick._returnTo || 'overworld'); }
      }
      else if (a === 'confirm' || a === 'start') {
        var pick = items[worldTickSel];
        if (pick === 'Back') { worldTickPhase = 'status'; worldTickSel = 0; return; }
        if (worldTickPhase === 'status') {
          if (pick === 'Train a creature') { worldTickPhase = 'train'; worldTickSel = 0; }
          else if (pick === 'Set deploy deck') { worldTickPhase = 'deck'; worldTickSel = 0; }
          else if (pick === 'Survival task') { worldTickPhase = 'survival'; worldTickSel = 0; }
          else if (pick === 'Refresh world') {
            var tk = worldTickTick();
            if (!tk || !tk.connected) { worldTickMsg = 'No new report. Next tick 03:00 Eastern.'; worldTickPhase = 'done'; }
            else {
              worldTickMsg = 'Refreshing...';
              worldTickPhase = 'done';
              tk.refresh().then(function (j) {
                worldTickMsg = (j && j.ok) ? 'World is up to date.' : 'Refresh failed. The world tick did not answer.';
              }).catch(function () { worldTickMsg = 'Refresh failed. The world tick did not answer.'; });
            }
          }
          else if (pick === 'Last tick report') { worldTickPhase = 'report'; worldTickSel = 0; }
          return;
        }
        if (worldTickPhase === 'train') {
          var party = state.party || [];
          var p = party[worldTickSel];
          if (!p) { return; }
          var tk2 = worldTickTick();
          var cid = p._bankId ? String(p._bankId) : ('party-' + worldTickSel);
          worldTickConfirm = { kind: 'train', type: 'TRAIN',
            label: 'Train ' + (p.name || 'partner') + ' (Balanced, 100 XP at the tick).',
            payload: { creatureIds: [cid], focus: 'BALANCED' } };
          worldTickPrevPhase = 'train';
          worldTickPhase = 'confirm';
          worldTickConfirmSel = 1;
          return;
        }
        if (worldTickPhase === 'deck') {
          var tk3 = worldTickTick();
          var deck = tk3 ? tk3.deployedIds() : [];
          if (!deck.length) { worldTickMsg = 'No deploy team yet. Visit the Monster Bank first.'; worldTickPhase = 'done'; return; }
          worldTickConfirm = { kind: 'deck', type: 'DECK_SET',
            label: 'Set the deploy deck to the current team of ' + deck.length + '.',
            payload: { deck: deck } };
          worldTickPrevPhase = 'deck';
          worldTickPhase = 'confirm';
          worldTickConfirmSel = 1;
          return;
        }
        if (worldTickPhase === 'survival') {
          var tasks = ['FORAGE', 'MINE', 'LOG', 'SCOUT'];
          var task = tasks[worldTickSel];
          if (!task) { return; }
          worldTickConfirm = { kind: 'survival', type: 'SURVIVAL',
            label: 'Survival task ' + task.toLowerCase() + ' in Saltquay.',
            payload: { task: task, territory: 'SALTQUAY', creatureIds: [] } };
          worldTickPrevPhase = 'survival';
          worldTickPhase = 'confirm';
          worldTickConfirmSel = 1;
          return;
        }
        if (worldTickPhase === 'report') { worldTickPhase = 'status'; worldTickSel = 0; return; }
      }
    },
    update: function () {
      textUpdate();
      /* V149: the next-tick line lives on the top screen once.
       * The field pill under the screens repeated it, so it is
       * cleared while this screen is open. */
      try {
        worldTickHintShown = '';
        var el = document.getElementById('fed13-field-hint');
        if (el && el.textContent) { el.textContent = ''; }
      } catch (err) {}
    },
    draw: function (t) {
      var tk = worldTickTick();
      var tick = ensureTick();
      var day = tick.worldDay || 1;
      var sub = 'Day ' + day + '  ' + (state.trainer.name || 'Trainer') + '  Cr ' + fmtCr(state.wallet.cr); /* V55: tick header wallet grouped (1,000,000), same as the trial bounty and the bank. The v52 low, still raw on v54. */
      drawTopBanner(topCtx, 'WORLD TICK', sub);
      /* V149: the YOUR ORDERS card leads the top screen. Connection
       * state is one quiet status line under it, the next-tick time
       * is stated once here (the field pill under the screens was
       * the duplicate, so update() no longer sets it on this
       * screen), the day is in the banner only, and the A/B hint
       * lives on the bottom screen only. All values are the same
       * real state as before, reordered and deduplicated. */
      var tickParty = (state.party || []).length;
      var tickDeploy = (state.monsterBank && state.monsterBank.deployedIds) ? state.monsterBank.deployedIds.length : tickParty;
      var tickOrders = (tick.submitted || []).length;
      var tickReport = (tick.lastReport && tick.lastReport.length) ? 'ready to read' : 'none yet';
      topCtx.fillStyle = '#101826';
      topCtx.fillRect(6, 48, W - 12, 46);
      topCtx.strokeStyle = '#5a7ab8';
      topCtx.lineWidth = 1;
      topCtx.strokeRect(6.5, 48.5, W - 13, 45);
      drawText(topCtx, 'YOUR ORDERS', 12, 52, '#e8c838', '9px monospace');
      drawText(topCtx, 'Party: ' + tickParty + (tickParty === 1 ? ' partner' : ' partners') + '. Deploy team: ' + tickDeploy + '.', 12, 64, '#ffffff', '9px monospace');
      drawText(topCtx, 'Orders sent: ' + tickOrders + '. Report: ' + tickReport + '.', 12, 76, '#c8c8e8', '9px monospace');
      var y = 102;
      var conn = (tk && tk.connected) ? 'Connected to the world tick.' : 'Not connected to the world tick.';
      drawText(topCtx, conn, 10, y, '#8a8ab0', '8px monospace'); y += 12;
      drawText(topCtx, worldTickPillText(), 10, y, '#c8c8e8', '9px monospace'); y += 13;
      var w = tk ? tk.cachedWorld : null;
      if (w) {
        drawText(topCtx, 'Market x' + (w.economy ? w.economy.priceIndex.toFixed(2) : '1.00') + '.', 10, y, '#c8c8e8', '9px monospace'); y += 13;
        var terrLine = 'Holds: ';
        var first = true;
        var terrs = ['SALTQUAY', 'HIGHLAND_ROAD', 'CRAGFALL', 'SNOWFIELD'];
        for (var i = 0; i < terrs.length; i++) {
          var holder = w.territories && w.territories[terrs[i]] ? w.territories[terrs[i]].holderPlayerId : null;
          var name = holder && w.players && w.players[holder] ? w.players[holder].displayName : 'wilds';
          terrLine += (first ? '' : ', ') + terrs[i].slice(0, 4) + ':' + name;
          first = false;
        }
        drawText(topCtx, terrLine.slice(0, 42), 10, y, '#c8c8e8', '9px monospace'); y += 13;
      } else {
        drawText(topCtx, 'No tick report yet.', 10, y, '#c8c8e8', '9px monospace'); y += 13;
      }
      if (tick.lastTickAt) { drawText(topCtx, 'Last tick ' + String(tick.lastTickAt).slice(0, 16) + '.', 10, y, '#c8c8e8', '9px monospace'); y += 13; }
      drawScreenBg(bottomCtx, 'assets/ov3_menu_panel.png');
      if (worldTickPhase === 'confirm' && worldTickConfirm) {
        drawConfirmPanel(bottomCtx, 'SEND THIS ORDER?', [worldTickConfirm.label, 'One order of each kind per day.', 'The tick runs at 03:00 Eastern.'], worldTickConfirmSel);
      } else if (worldTickPhase === 'done') {
        drawText(bottomCtx, worldTickMsg || '', 10, 20, '#fff');
        /* V120: the A: line sat at (10,40), on the menu-panel
         * backdrop's top gold border (border bottom ~y42), so the
         * A: was half-clipped. The panel interior is x 14-241,
         * y 36-156 (V52 measurement), so the line moves to (20,46),
         * inside the panel and clear of both borders. */
        drawText(bottomCtx, 'A: back to the list', 20, 46, '#c8c8e8');
      } else if (worldTickPhase === 'report') {
        var lines = (tick.lastReport && tick.lastReport.length) ? tick.lastReport : ['No tick report yet.'];
        drawText(bottomCtx, 'LAST TICK REPORT', 10, 10, '#e8c838', '12px monospace');
        /* V52 V51b: the report lines used to start at ry 30, and the
         * ov3 menu panel backdrop's top gold border sits at about
         * y 34, so the border struck through the first headline
         * line. The panel interior is x 14-241, y 36-156 (measured
         * from ov3_menu_panel.png: left border x 10-13, top border
         * y 35, right border x 242-244), so the lines also sat on
         * the left border at x 10. Start the lines at x 20, y 46,
         * inside the panel and clear of both borders, wrapping at
         * 216 so no line reaches the right border; 8 lines at a
         * 12px pitch still end at 142, clear of the Back menu
         * at 158. */
        var ry = 46;
        for (var li = 0; li < lines.length && li < 8; li++) {
          var sub2 = wrapLines(bottomCtx, lines[li], 216);
          for (var sj = 0; sj < sub2.length && ry < 150; sj++) { drawText(bottomCtx, sub2[sj], 20, ry, '#fff'); ry += 12; }
        }
        drawMenuList(bottomCtx, '', ['Back'], worldTickSel, 158, false, 24, 238);
      } else {
        if (worldTickMsg) { drawText(bottomCtx, worldTickMsg, 10, 12, '#fff'); }
        var tickItems = worldTickItems();
        drawMenuList(bottomCtx, '', tickItems, worldTickSel, 38, false, 24, 238);
        /* V148 F3: the picked order explains itself in the empty
         * lower half of the panel. Wording restates what each
         * existing order already does; nothing new is promised.
         * Only when the list is short enough to leave the space. */
        if (tickItems.length <= 5) {
          var tickDesc = '';
          var tickPick = tickItems[worldTickSel] || '';
          if (worldTickPhase === 'status') {
            if (tickPick === 'Train a creature') { tickDesc = 'Pick a partner. Training lands at the tick.'; }
            else if (tickPick === 'Set deploy deck') { tickDesc = 'Send your current deploy team as the deck.'; }
            else if (tickPick === 'Survival task') { tickDesc = 'Gather, mine, log, or scout in Saltquay.'; }
            else if (tickPick === 'Refresh world') { tickDesc = 'Ask the world tick for the latest report.'; }
            else if (tickPick === 'Last tick report') { tickDesc = 'Read the report from the last tick.'; }
          } else if (worldTickPhase === 'survival') {
            tickDesc = 'One survival task runs at the tick.';
          } else if (worldTickPhase === 'deck') {
            tickDesc = 'The deck is your current deploy team.';
          } else if (worldTickPhase === 'train') {
            tickDesc = 'Training lands at the tick.';
          }
          if (tickDesc) {
            bottomCtx.fillStyle = 'rgba(255,233,138,0.55)';
            bottomCtx.fillRect(24, 118, 204, 1);
            bottomCtx.font = '9px monospace';
            var tickDescLines = wrapLines(bottomCtx, tickDesc, 204);
            for (var tdi = 0; tdi < tickDescLines.length && tdi < 2; tdi++) {
              drawText(bottomCtx, tickDescLines[tdi], 24, 124 + tdi * 12, '#ffffff', '9px monospace');
            }
          }
        }
      }
      /* V142: the hint names the real back destination per phase.
       * In a sub-phase B returns to the status list (see onPress),
       * so the hint says so; at the top level B leaves the screen. */
      var tickHint = (worldTickPhase === 'train' || worldTickPhase === 'deck' || worldTickPhase === 'survival' || worldTickPhase === 'report') ? 'A: pick  B: back to the list' : 'A: pick  B: back';
      drawBottomHint(bottomCtx, tickHint);
      drawTextBox(bottomCtx);
    }
  };

  /* ---------- CREATION SCREENS ---------- */
  var CREATION_STEPS = ['sex', 'race', 'path', 'pronouns', 'class', 'bloodline', 'grimoire', 'guideForm', 'guide', 'name', 'confirm'];
  var creation = { step: 0, sel: 0, name: '', nameCol: 0, nameRow: 0, nameMoved: false };
  var NAME_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  var NAME_COLS = 9;

  function creationOptions() {
    var step = CREATION_STEPS[creation.step];
    if (step === 'sex') { return ['girl', 'boy']; }
    if (step === 'race') { return ['Solar', 'Polar']; }
    if (step === 'path') {
      if (state.trainer.race === 'Polar') { return ['Hunter', 'Peacemaker']; }
      return ['Rebel', 'Peacekeeper'];
    }
    if (step === 'pronouns') { return ['him', 'her', 'they']; }
    if (step === 'class') { return CLASSES.map(function (c) { return c.name; }); }
    if (step === 'bloodline') { return BLOODLINES.map(function (b) { return b.name; }); }
    if (step === 'grimoire') { return GRIMOIRES.map(function (g) { return g.name; }); }
    if (step === 'guideForm') { return GUIDE_FORMS.map(function (g) { return g.name; }); }
    if (step === 'guide') { return GUIDE_GRIMOIRES.map(function (g) { return g.name; }); }
    return [];
  }
  function creationTitle() {
    var map = {
      sex: 'Are you a girl or a boy?',
      race: 'Pick your Mankind race.',
      path: 'Pick your path.',
      pronouns: 'Pick your pronouns.',
      class: 'Pick your Mankind class.',
      bloodline: 'Pick your starter bloodline.',
      grimoire: 'Pick your Craft Grimoire.',
      guideForm: 'Pick your guide form: Sword, Staff, or Shield.',
      guide: 'Pick your Grimoire guide.',
      name: 'What is your trainer name?',
      confirm: 'Is this your trainer?'
    };
    return map[CREATION_STEPS[creation.step]] || 'Creation';
  }
  function creationHint() {
    var step = CREATION_STEPS[creation.step];
    if (step === 'sex') { return 'Girl or boy sets how you look.'; }
    if (step === 'race') { return 'Solar: Gatehollow. Polar: Dreamrest.'; }
    if (step === 'path') { return 'Your path changes how you move.'; }
    if (step === 'pronouns') { return 'Pronouns change how others call you.'; }
    if (step === 'class') { return 'Up/Down pick. Left/Right change group.'; }
    if (step === 'bloodline') { return 'Up and Down to view. A picks it.'; }
    if (step === 'grimoire') { return 'Your Craft Grimoire holds your Crafts.'; }
    if (step === 'guideForm') { return 'Sword: fairy. Staff: orb. Shield: book.'; }
    if (step === 'guide') { return 'Same answers, only the voice differs.'; }
    if (step === 'name') { return 'Type letters, or use the D-pad.'; }
    return 'A: confirm  B: back';
  }
  function creationApply(step, value) {
    var t = state.trainer;
    if (step === 'sex') { t.sex = value; }
    else if (step === 'race') { t.race = value; }
    else if (step === 'path') { t.path = value; }
    else if (step === 'pronouns') { t.pronouns = value; }
    else if (step === 'class') { t.klass = value; }
    else if (step === 'bloodline') {
      t.bloodline = value;
      var b = BLOODLINES.filter(function (x) { return x.name === value; })[0];
      if (b) { t.totem = b.totem; }
    }
    else if (step === 'grimoire') { t.grimoire = value; }
    else if (step === 'guideForm') { t.guideForm = value; }
    else if (step === 'guide') { t.guideGrimoire = value; }
  }
  function creationNext() {
    if (creation.step < CREATION_STEPS.length - 1) {
      creation.step++;
      creation.sel = 0;
    }
  }
  function creationBack() {
    if (creation.step > 0) {
      creation.step--;
      creation.sel = 0;
    } else { setScreen('title'); }
  }
  function creationFinish() {
    state.trainer.name = creation.name || 'FED';
    syncPlayerProfile();
    state.createdAt = new Date().toISOString();
    state.location = state.trainer.race === 'Polar' ? 'Dreamrest' : 'Gatehollow';
    saveGame();
    /* SCHOOL SCENES FIX v8-grid-pill: the school arc lives in story.js
     * as creation_intro -> family_rival -> school_road_ghoul ->
     * egg_choice, with the egg choice wired to the hatch in the
     * storyScene choice handler below. The old hardcoded 6-line
     * cutscene skipped all of it, so none of those scenes ever
     * played (scenesPlayed was empty at the egg screen). Start the
     * chain and let it run to the hatch and the grad arc. */
    startStoryScene('creation_intro');
  }

  /* ---------- Creation helpers: home town, sprite, pronouns ---------- */
  function creationHomeTown() {
    return state.trainer.race === 'Polar' ? 'Dreamrest' : 'Gatehollow';
  }
  function creationSpritePath(race) {
    var sex = (state.trainer.sex || '').toLowerCase();
    var r = (race || state.trainer.race || '').toLowerCase();
    if ((sex !== 'girl' && sex !== 'boy') || (r !== 'solar' && r !== 'polar')) { return null; }
    return 'assets/ow_trainer_' + sex + '_' + r + '.png';
  }
  function drawCreationSprite(ctx, path, x, y, w, h) {
    if (!path) { return false; }
    var ok = drawImageOrNull(ctx, path, x, y, w, h);
    if (ok) { return true; }
    return false;
  }
  function drawCreationSpriteFrame(ctx, path, x, y, w, h) {
    /* Overworld sheets are 4x4 frames of 32x32. Draw the front facing
     * standing frame only: column 0, row 0. Drawing the whole sheet
     * would show all 16 frames at once. Same standing frame the
     * cold open uses for Maren through introDrawOwFrame. */
    if (!path) { return false; }
    var img = loadImage(path);
    if (!img.complete || img.naturalWidth === 0 || img._missing) {
      drawCreationSprite(ctx, path, x, y, w, h);
      return false;
    }
    ctx.drawImage(img, 0, 0, 32, 32, x, y, w, h);
    return true;
  }
  function creationPortraitPath(sex, race) {
    var s = (sex || state.trainer.sex || '').toLowerCase();
    var r = (race || state.trainer.race || '').toLowerCase();
    if ((s !== 'girl' && s !== 'boy') || (r !== 'solar' && r !== 'polar')) { return null; }
    return 'assets/ov4_portrait_trainer_' + s + '_' + r + '.png';
  }
  function drawCreationPortrait(ctx, sex, race, x, y, w, h) {
    var path = creationPortraitPath(sex, race);
    if (!path) { return false; }
    var ok = drawImageOrNull(ctx, path, x, y, w, h);
    if (!ok) { return false; }
    drawPortraitFrame(ctx, x, y, w, h);
    return true;
  }
  function pronounExample(id) {
    var p = null;
    for (var i = 0; i < PRONOUNS.length; i++) { if (PRONOUNS[i].id === id) { p = PRONOUNS[i]; } }
    if (!p) { return ''; }
    var capHe = p.he.charAt(0).toUpperCase() + p.he.slice(1);
    var verb = p.id === 'they' ? 'are' : 'is';
    return capHe + ' ' + verb + ' ready. Talk to ' + p.him + '. That is ' + p.his + ' Grimoire.';
  }
  /* Race pick preview for the top screen: one panel per starting area.
   * The picked human is the dominant visual in each panel: the big
   * framed portrait for that race. Map art is dropped from the panel
   * so the landscape never outshines the human. */
  function drawRacePreviewTop(ctx) {
    var cols = [
      { race: 'Solar', town: 'Gatehollow', tone: 'Deep tones.', sub: 'Warm lowlands.', map: 'assets/ov3_create_race_solar.png' },
      { race: 'Polar', town: 'Dreamrest', tone: 'Palest tones.', sub: 'Cold highlands.', map: 'assets/ov3_create_race_polar.png' }
    ];
    for (var i = 0; i < cols.length; i++) {
      var c = cols[i];
      var x = 6 + i * 124;
      var selected = creationOptions()[creation.sel] === c.race;
      /* V22 CREATION BANNER: panels start at y48 now, clear of the
       * banner sub strip above (which ends at y46). The old y44
       * start put the panel top border 2px inside the strip.
       * Panel 48 to 162. The panel art has a border band about an
       * eighth of its height top and bottom, so the header, portrait,
       * sprite and town all sit inside the light interior (about
       * y63 to y151), in dark ink that reads on the light art. The
       * tone and sub lines live on as the two summary lines below
       * the panels, so nothing overflows the panel bottom. */
      var cPulse = 0.5 + 0.5 * Math.sin(Date.now() / 420);
      var cLift = selected ? -2 : 0;
      if (selected) {
        ctx.save();
        ctx.shadowColor = '#e8c838';
        ctx.shadowBlur = 8 + 8 * cPulse;
        drawOv3Panel(ctx, x, 48 + cLift, 120, 114, '#2a2a4e', 'rgba(232,200,56,' + (0.7 + 0.3 * cPulse).toFixed(3) + ')');
        ctx.restore();
      } else {
        drawOv3Panel(ctx, x, 48, 120, 114, '#14142a', '#444466');
      }
      drawText(ctx, c.race.toUpperCase(), x + 16, 64, '#101030', '10px monospace');
      /* V47: the 64px portrait ended at y140 and the town caption
       * at y142 sat half sunk in the panel bottom border, its tops
       * cut. The portrait is 56px now (ends y132, in line with the
       * sprite) and the caption sits at y136, clear inside the
       * light panel interior. */
      /* V146 D7: square 56x56 (was 64x56 squash); right edge now
       * clears the sprite frame instead of crossing it. */
      drawCreationPortrait(ctx, state.trainer.sex, c.race, x + 10, 76, 56, 56);
      drawCreationSpriteFrame(ctx, creationSpritePath(c.race), x + 70, 84, 48, 48);
      /* Framed sprite, same gold frame as the portrait beside it. */
      ctx.strokeStyle = '#e8c838';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 69.5, 83.5, 49, 49);
      drawText(ctx, c.town, x + 16, 138, '#101030', '9px monospace');
    }
  }

  screens.creation = {
    enter: function () {
      creation.step = 0;
      creation.sel = 0;
      creation.name = '';
      creation.nameCol = 0;
      creation.nameRow = 0;
      creation.nameMoved = false;
    },
    onPress: function (a) {
      var step = CREATION_STEPS[creation.step];
      var opts = creationOptions();
      if (step === 'name') { creationNamePress(a); return; }
      if (step === 'confirm') {
        if (a === 'confirm') { creationFinish(); }
        else if (a === 'cancel') { creationBack(); }
        return;
      }
      if (step === 'class') {
        /* Class picker: Up and Down stay inside the current group,
         * Left and Right jump to the first class of the next group. */
        var curGroup = CLASSES[creation.sel].group;
        var inGroup = classesInGroup(curGroup);
        var pos = inGroup.indexOf(creation.sel);
        if (a === 'up') { creation.sel = inGroup[(pos + inGroup.length - 1) % inGroup.length]; }
        else if (a === 'down') { creation.sel = inGroup[(pos + 1) % inGroup.length]; }
        else if (a === 'left' || a === 'right') {
          var gi = classGroupIndex(curGroup);
          gi = (a === 'left') ? (gi + CLASS_GROUPS.length - 1) % CLASS_GROUPS.length : (gi + 1) % CLASS_GROUPS.length;
          creation.sel = classesInGroup(CLASS_GROUPS[gi].group)[0];
        }
        else if (a === 'confirm') {
          creationApply(step, opts[creation.sel]);
          creationNext();
        }
        else if (a === 'cancel') { creationBack(); }
        return;
      }
      if (a === 'up') { creation.sel = (creation.sel + opts.length - 1) % opts.length; }
      else if (a === 'down') { creation.sel = (creation.sel + 1) % opts.length; }
      else if (a === 'left') { creation.sel = Math.max(0, creation.sel - 1); }
      else if (a === 'right') { creation.sel = Math.min(opts.length - 1, creation.sel + 1); }
      else if (a === 'confirm') {
        creationApply(step, opts[creation.sel]);
        creationNext();
      }
      else if (a === 'cancel') { creationBack(); }
    },
    onKey: function (e) {
      /* Direct typing for the name step. */
      if (CREATION_STEPS[creation.step] !== 'name') { return; }
      if (e.code === 'Backspace') {
        creation.name = creation.name.slice(0, -1);
        e.preventDefault();
      } else if (e.key && e.key.length === 1 && NAME_LETTERS.indexOf(e.key) >= 0 && creation.name.length < 10) {
        creation.name += e.key;
      }
    },
    update: function () {},
    draw: function () { drawCreationTop(topCtx); drawCreationBottom(bottomCtx); }
  };

  /* ---------- BLOODLINE SHOWCASE: portrait, Totem Spirit, line, eggs ----------
     Top screen shows the selected bloodline large. Bottom screen shows the
     list of 5, the arc reward, and the 3 eggs that come next. */
  function drawPortraitOrPlaceholder(ctx, path, x, y, w, h) {
    var ok = drawImageOrNull(ctx, path, x, y, w, h);
    if (!ok) {
      ctx.fillStyle = '#c8c8f0';
      ctx.fillRect(x, y, w, h);
      drawText(ctx, '?', x + Math.floor(w / 2) - 4, y + Math.floor(h / 2) - 8, '#101030', '16px monospace');
    }
  }
  function drawBloodlineShowcaseTop(ctx) {
    var b = BLOODLINES[creation.sel];
    if (!b) { return; }
    /* V22 CREATION BANNER: everything sits 2px lower than before, so
     * the panel clears the banner sub strip above (ends y46). */
    drawOv3Panel(ctx, 8, 48, 84, 84, '#101030', '#e8c838');
    drawPortraitOrPlaceholder(ctx, b.img, 10, 50, 80, 80);
    drawPortraitFrame(ctx, 10, 50, 80, 80);
    /* Dark backing behind the right-column text: the bloodline art
     * has five gold medallions right where these lines sit, and the
     * white and gold text washed out on them. */
    ctx.fillStyle = 'rgba(5,5,15,0.85)';
    ctx.fillRect(96, 48, W - 102, 86);
    drawText(ctx, '#' + b.num + ' ' + b.name, 100, 50, '#e8c838', '11px monospace');
    drawText(ctx, 'Totem Spirit:', 100, 66, '#8888aa');
    drawText(ctx, b.totem, 100, 78, '#fff', '11px monospace');
    ctx.font = '10px monospace';
    var titleLines = wrapLines(ctx, b.totemTitle, 148);
    for (var i = 0; i < titleLines.length && i < 2; i++) {
      drawText(ctx, titleLines[i], 100, 94 + i * 12, '#c8c8e8');
    }
    drawText(ctx, 'Arc partner: ' + b.arc, 100, 120, '#fff');
    /* Dark backing behind the two lower lines, same reason: the
     * medallion row ends just above them. */
    ctx.fillStyle = 'rgba(5,5,15,0.85)';
    ctx.fillRect(6, 136, W - 12, 56);
    ctx.font = '10px monospace';
    /* V146 D6: inset both wraps inside the backing. The greeting
     * ran edge to edge and its quote clipped on the art. */
    var lineLines = wrapLines(ctx, b.line, W - 28);
    for (var j = 0; j < lineLines.length && j < 2; j++) {
      drawText(ctx, lineLines[j], 14, 140 + j * 12, '#fff');
    }
    ctx.font = '10px monospace';
    var greetLines = wrapLines(ctx, '"' + b.greeting + '"', W - 28);
    for (var k = 0; k < greetLines.length && k < 2; k++) {
      drawText(ctx, greetLines[k], 14, 166 + k * 12, '#e8c838');
    }
  }
  function drawBloodlineShowcaseBottom(ctx) {
    var b = BLOODLINES[creation.sel];
    /* Dark backing behind the list, the arc reward, and the eggs
     * header: the bloodline art medallions sit right behind them,
     * and the rows read struck through without it. */
    /* V146 D6: backing runs to y176 so the eggs and their labels
     * sit on it too, not on the bright floor and candles. */
    ctx.fillStyle = 'rgba(5,5,15,0.78)';
    ctx.fillRect(6, 26, W - 12, 150);
    for (var i = 0; i < BLOODLINES.length; i++) {
      var y = 30 + i * 14;
      var label = '#' + BLOODLINES[i].num + ' ' + BLOODLINES[i].name + '  ' + BLOODLINES[i].totem;
      if (i === creation.sel) {
        ctx.fillStyle = '#e8c838';
        ctx.fillRect(6, y - 2, W - 12, 14);
        drawText(ctx, '> ' + label, 10, y, '#101030');
      } else {
        drawText(ctx, '  ' + label, 10, y, '#fff');
      }
    }
    if (b) { drawText(ctx, 'Arc reward: ' + b.reward, 10, 106, '#e8c838'); }
    drawText(ctx, 'The 3 eggs come next:', 10, 122, '#c8c8e8');
    for (var e = 0; e < EGGS.length; e++) {
      var x = 24 + e * 78;
      var ok = drawImageOrNull(ctx, EGGS[e].img, x, 136, 26, 26);
      if (!ok) {
        ctx.fillStyle = '#e8c838';
        ctx.beginPath();
        ctx.ellipse(x + 13, 149, 11, 13, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      /* V146 D6: label centered under its egg and clamped inside
       * the screen. The old x - 4 left Whelp and Mandragora
       * reading clipped against the floor art at both edges. */
      ctx.font = '10px monospace';
      var eggLabelW = ctx.measureText(EGGS[e].name).width;
      var eggLabelX = Math.max(4, Math.min(W - 4 - eggLabelW, x + 13 - eggLabelW / 2));
      drawText(ctx, EGGS[e].name, eggLabelX, 164, '#fff');
    }
    /* V146 D6: hint on its own dark strip below the egg labels,
     * never struck through them at the same band. */
    ctx.fillStyle = 'rgba(5,5,15,0.85)';
    ctx.fillRect(0, H - 16, W, 16);
    drawText(ctx, creationHint(), 10, H - 14, '#c8c8e8');
  }

  /* Long creation lines shrink from 10px to 8px when they would run
   * off the right edge, the same rule the banner sub uses. Wording
   * is never changed. maxW is the width the text has from x. */
  function drawCreationLine(ctx, text, x, y, color, maxW) {
    var f = '10px monospace';
    ctx.font = f;
    if (ctx.measureText(text).width > maxW) { f = '9px monospace'; ctx.font = f; }
    if (ctx.measureText(text).width > maxW) { f = '8px monospace'; }
    drawText(ctx, text, x, y, color, f);
  }

  function drawCreationTop(ctx) {
    var step = CREATION_STEPS[creation.step];
    /* Bloodline step gets its own showcase backdrop on both screens;
     * every other step gets the creation backdrop. */
    var createBg = (step === 'bloodline') ? 'assets/ov3_create_bloodline.png' : 'assets/ov3_create_bg.png';
    drawBannerOverBg(ctx, createBg, 'CREATION', creationTitle());
    if (step === 'bloodline') { drawBloodlineShowcaseTop(ctx); return; }
    var t = state.trainer;
    if (step === 'sex') {
      var sexPortraits = [
        { label: 'GIRL', sex: 'girl', x: 28 },
        { label: 'BOY', sex: 'boy', x: 148 }
      ];
      for (var si = 0; si < sexPortraits.length; si++) {
        var sp = sexPortraits[si];
        /* V22 CREATION TABS: the portrait is 72px now (y54-126) and
         * the GIRL/BOY tab sits BELOW it on its own dark tab
         * (y130-146), clear of the portrait art and of the sprite
         * below (y148-188). V69 F-05: the tab used to sit at y128
         * inside the selection frame (y50-146), so the dark strip
         * covered the bottom ~15% of the portrait frame and read as
         * overlapping the portrait. The frame now hugs the portrait
         * only (y50-128) and the tab sits below the frame, clear of
         * both the portrait and the frame. */
        /* V146 D7: square 72x72 portrait (was 80x72 squash of
         * square art), selection frame hugs it, GIRL/BOY tab sits
         * fully below the frame, sprite below the tab. */
        drawCreationPortrait(ctx, sp.sex, 'Solar', sp.x + 4, 52, 72, 72);
        drawCreationSpriteFrame(ctx, 'assets/ow_trainer_' + sp.sex + '_solar.png', sp.x + 20, 150, 40, 40);
        if (creation.sel === si) {
          ctx.strokeStyle = '#e8c838';
          ctx.lineWidth = 3;
          ctx.strokeRect(sp.x, 48, 80, 80);
        }
        ctx.fillStyle = 'rgba(5,5,15,0.85)';
        ctx.fillRect(sp.x + 22, 132, 36, 16);
        drawText(ctx, sp.label, sp.x + 22 + (36 - sp.label.length * 6) / 2, 135, creation.sel === si ? '#e8c838' : '#fff');
      }
      /* The two hint lines lived at y168 and y180, inside the sprite
       * band below the portraits. The hint still shows on the bottom
       * screen, so the top lines are dropped, not moved. */
      return;
    }
    if (step === 'race') {
      drawRacePreviewTop(ctx);
      /* Summary lines on their own solid navy panel with a gold
       * rule, clear of the panels above (panels end at y162). */
      ctx.fillStyle = '#0b0b20';
      ctx.fillRect(0, 164, W, 26);
      ctx.fillStyle = '#e8c838';
      ctx.fillRect(0, 164, W, 1);
      drawText(ctx, 'Solar: deep tones, warm lowlands.', 10, 168, '#fff');
      drawText(ctx, 'Polar: pale tones, cold highlands.', 10, 180, '#fff');
      return;
    }
    /* The name step summary lines already show on the bottom screen
     * (Name line plus hint), so the top screen drops its two extra
     * lines here: they used to land on the summary rows below. */
    var y = 48;
    var rows = [
      'Name: ' + (creation.name || t.name || '-'),
      'Look: ' + (t.sex || '-'),
      'Race: ' + (t.race || '-'),
      'Path: ' + (t.path || '-'),
      'Pronouns: ' + (t.pronouns || '-'),
      'Mankind class: ' + (t.klass || '-'),
      'Bloodline: ' + (t.bloodline || '-'),
      'Totem Spirit: ' + (t.totem || '-'),
      'Craft Grimoire: ' + (t.grimoire || '-'),
      'Guide form: ' + (t.guideForm || '-'),
      'Guide Grimoire: ' + (t.guideGrimoire || '-')
    ];
    var rowCount = (step === 'class') ? 5 : rows.length;
    /* Guide steps keep their two guide lines at y168 and y180, so
     * their summary stops after 9 rows, clear of those lines. */
    if (step === 'guideForm' || step === 'guide') { rowCount = 9; }
    /* V22 CREATION BANNER: the backing starts at y48 now, clear of
     * the banner sub strip above (which ends at y46). The old y44
     * start painted 2px of backing over the strip.
     * Dark backing behind the summary block so the lines read over
     * the hall art. The block starts at y48, clear of the banner sub
     * strip above it (which ends at y46): the old y40 start put the
     * first row straight on top of the sub line. 12 px pitch so each
     * row has its own clear row. Rows at or below y120 sit below the
     * YOU sprite (which ends at y102, label at y104), so those rows
     * get the full width to x246 instead of stopping at x182:
     * "Craft Grimoire: Grimoire of Dawn" is 32 chars and was
     * truncated to "Grimoire ..." at the old 172px cap. A row that
     * still does not fit at 10px is set at 9px first, and only then
     * truncated. */
    ctx.fillStyle = 'rgba(5,5,15,0.62)';
    ctx.fillRect(6, 48, W - 12, rowCount * 12 + 8);
    for (var i = 0; i < rowCount; i++) {
      var rowText = rows[i];
      var rowY = y + i * 12;
      var rowMaxW = (rowY >= 120) ? 236 : 172;
      var rowFont = '10px monospace';
      ctx.font = rowFont;
      if (ctx.measureText(rowText).width > rowMaxW) {
        rowFont = '9px monospace';
        ctx.font = rowFont;
      }
      while (rowText.length > 1 && ctx.measureText(rowText + '...').width > rowMaxW) {
        rowText = rowText.slice(0, -1);
      }
      if (ctx.measureText(rows[i]).width > rowMaxW) { rowText = rowText + '...'; }
      drawText(ctx, rowText, 10, rowY, '#ffffff', rowFont);
    }
    /* Picked trainer sprite, top right, once sex and race are set.
     * Drawn AFTER the summary block, so the summary backing can no
     * longer dim the sprite and the YOU label: the old order drew
     * them first and the 62% dark backing painted over both. The
     * sprite is 56px now and the label sits at y104, clear of the
     * class panel below (which starts at y116). */
    var sprite = creationSpritePath();
    if (sprite) {
      drawCreationSpriteFrame(ctx, sprite, 188, 46, 56, 56);
      /* Framed portrait box with a centered YOU label naming the
       * chosen look, so the sprite reads as the picked trainer. */
      ctx.strokeStyle = '#e8c838';
      ctx.lineWidth = 1;
      ctx.strokeRect(187.5, 45.5, 57, 57);
      ctx.fillStyle = 'rgba(5,5,15,0.78)';
      ctx.fillRect(184, 102, 64, 14);
      ctx.save();
      ctx.textAlign = 'center';
      drawText(ctx, 'YOU: ' + ((t.sex || '').toLowerCase() === 'girl' ? 'GIRL' : 'BOY'), 216, 104, '#e8c838');
      ctx.restore();
      ctx.textAlign = 'left';
    }
    if (step === 'guideForm' || step === 'guide') {
      /* Guide lines sit on their own dark strip, clear of the
       * summary block above (which stops at 9 rows for these steps).
       * The guide-form strip is a solid navy panel with a gold rule:
       * one description line only, no duplicated gold line. */
      if (step === 'guideForm') {
        ctx.fillStyle = '#0b0b20';
        ctx.fillRect(0, 164, W, 26);
        ctx.fillStyle = '#e8c838';
        ctx.fillRect(0, 164, W, 1);
      } else {
        ctx.fillStyle = 'rgba(5,5,15,0.55)';
        ctx.fillRect(0, 164, W, 26);
      }
    }
    if (step === 'guideForm') {
      var gf = GUIDE_FORMS[creation.sel];
      if (gf) {
        drawCreationLine(ctx, gf.desc, 10, 174, '#fff', W - 20);
      }
    }
    if (step === 'guide') {
      var gg = GUIDE_GRIMOIRES[creation.sel];
      if (gg) {
        drawCreationLine(ctx, gg.name + ': ' + gg.voice, 10, 168, '#e8c838', W - 20);
        drawCreationLine(ctx, 'Wiki and contacts only. Same answers, new voice.', 10, 180, '#fff', W - 20);
      }
    }
    if (step === 'class') {
      /* Class detail panel on the top screen: big icon, name, group,
       * one line description, group blurb, and count out of 52.
       * DARK panel, not the light ov3 panel art: the name, desc, and
       * blurb are light text made for a dark field, and on the light
       * art the name washed out, the desc sat on the bottom border
       * band, and the blurb fell below the panel entirely. The panel
       * starts at y116, clear of the YOU label above it (ends y114),
       * and every line sits inside it with room to spare. */
      var c = CLASSES[creation.sel];
      if (c) {
        var gm = CLASS_GROUPS[classGroupIndex(c.group)];
        var groupCount = classesInGroup(c.group).length;
        ctx.fillStyle = '#0b0b20';
        ctx.fillRect(6, 116, W - 12, 70);
        ctx.strokeStyle = gm.color;
        ctx.lineWidth = 2;
        ctx.strokeRect(7, 117, W - 14, 68);
        drawClassIcon(ctx, c, 14, 122, 36, gm.color);
        drawText(ctx, c.name.toUpperCase(), 58, 122, '#f8f0c8', '12px monospace');
        drawText(ctx, gm.group + '  ' + groupCount + ' in group', 58, 138, gm.color, '9px monospace');
        drawText(ctx, 'Class ' + (creation.sel + 1) + ' of ' + CLASSES.length, 58, 150, '#8888aa', '9px monospace');
        /* Measure the desc with the font it is drawn in: the old code
         * wrapped at whatever font the previous line left, so a long
         * desc wrapped too late and ran past the panel edge. */
        ctx.font = '10px monospace';
        var descLines = wrapLines(ctx, c.desc, W - 20);
        for (var di = 0; di < descLines.length && di < 1; di++) {
          drawCreationLine(ctx, descLines[di], 58, 164, '#fff', W - 68);
        }
        drawText(ctx, gm.blurb, 10, 176, '#c8c8e8', '8px monospace');
      }
    }
  }

  /* Guide options carry a voice line each, and the Chronicler line
   * ran off the right edge on one row. Two lines per option: name
   * on line one, voice on line two, so the full wording fits. */
  function drawGuideListBottom(ctx) {
    /* Dark backing behind the option rows: the hall art is bright
     * where the rows sit, and the first letters of the unselected
     * rows washed out on the left arch pillar. */
    ctx.fillStyle = 'rgba(5,5,15,0.55)';
    ctx.fillRect(0, 26, W, 108);
    for (var i = 0; i < GUIDE_GRIMOIRES.length; i++) {
      var g = GUIDE_GRIMOIRES[i];
      var y = 30 + i * 26;
      if (i === creation.sel) {
        ctx.fillStyle = '#e8c838';
        ctx.fillRect(6, y - 2, W - 12, 24);
        drawText(ctx, '> ' + g.name, 10, y, '#101030');
        drawText(ctx, '  ' + g.voice, 10, y + 12, '#101030', '9px monospace');
      } else {
        drawText(ctx, '  ' + g.name, 10, y, '#fff');
        drawText(ctx, '  ' + g.voice, 10, y + 12, '#c8c8e8', '9px monospace');
      }
    }
    ctx.fillStyle = 'rgba(5,5,15,0.62)';
    ctx.fillRect(0, H - 16, W, 16);
    drawText(ctx, creationHint(), 10, H - 14, '#8888aa');
  }

  /* V148 D7: sex and path are two-option steps. The generic list put
   * two thin rows at the top of the bottom screen and left the hall
   * art empty below. These steps now draw two large stacked option
   * cards filling the screen, in the race panel style: light panel
   * art, dark ink, gold glow on the picked card, the other dimmed.
   * Art is existing only (trainer portraits, overworld sprite frame,
   * class icons). Option values, order, and input are unchanged. */
  function drawCreationChoiceCardsBottom(ctx, step) {
    var opts = creationOptions();
    var cardH = (step === 'sex') ? 72 : 78;
    var cards = {
      /* V149: distinct card copy from existing game facts only.
       * A girl trainer's rival is Theo, the male neighbor; a boy
       * trainer's rival is Sera (story.js family_rival). */
      girl: { title: 'GIRL', lines: ['Sets how you look.', 'Rival: Theo nearby.'] },
      boy: { title: 'BOY', lines: ['Sets how you look.', 'Rival: Sera nearby.'] },
      Rebel: { title: 'REBEL', icon: 'Rogue', lines: ['Walk your own road.', 'Answer to your call.'] },
      Peacekeeper: { title: 'PEACEKEEPER', icon: 'Keeper', lines: ['Keep the peace.', 'Guard the road.'] },
      Hunter: { title: 'HUNTER', icon: 'Hunter', lines: ['Track what moves.', 'Read the wild signs.'] },
      Peacemaker: { title: 'PEACEMAKER', icon: 'Druid', lines: ['Make peace stand.', 'Settle it calmly.'] }
    };
    var pulse = 0.5 + 0.5 * Math.sin(Date.now() / 420);
    for (var i = 0; i < opts.length; i++) {
      var opt = opts[i];
      var card = cards[opt] || { title: String(opt).toUpperCase(), lines: [] };
      var x = 6;
      var y = 8 + i * (cardH + 6);
      var selected = (i === creation.sel);
      if (selected) {
        ctx.save();
        ctx.shadowColor = '#e8c838';
        ctx.shadowBlur = 8 + 8 * pulse;
        drawOv3Panel(ctx, x, y, W - 12, cardH, '#2a2a4e', 'rgba(232,200,56,' + (0.7 + 0.3 * pulse).toFixed(3) + ')');
        ctx.restore();
      } else {
        drawOv3Panel(ctx, x, y, W - 12, cardH, '#14142a', '#444466');
      }
      if (step === 'sex') {
        drawCreationPortrait(ctx, opt, 'Solar', x + 12, y + 9, 54, 54);
        drawCreationSpriteFrame(ctx, 'assets/ow_trainer_' + opt + '_solar.png', x + 198, y + 16, 40, 40);
        ctx.strokeStyle = '#e8c838';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 197.5, y + 15.5, 41, 41);
      } else {
        drawClassIcon(ctx, { name: card.icon }, x + 16, y + 16, 46, '#e8c838');
        var pathSprite = creationSpritePath();
        if (pathSprite) {
          drawCreationSpriteFrame(ctx, pathSprite, x + 198, y + 19, 40, 40);
          ctx.strokeStyle = '#e8c838';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 197.5, y + 18.5, 41, 41);
        }
      }
      var textX = x + 76;
      drawText(ctx, (selected ? '> ' : '') + card.title, textX, y + 12, '#101030', '14px monospace');
      ctx.fillStyle = '#d9a441';
      ctx.fillRect(textX, y + 31, 46, 2);
      for (var li = 0; li < card.lines.length; li++) {
        drawText(ctx, card.lines[li], textX, y + 36 + li * 12, '#2a2a4e');
      }
      if (step === 'path') {
        /* Footer clear of the panel bottom border band. */
        drawText(ctx, state.trainer.race + ' path. ' + creationHomeTown() + '.', textX, y + 58, '#5a4a12', '9px monospace');
      }
      if (!selected) {
        ctx.fillStyle = 'rgba(5,5,15,0.30)';
        ctx.fillRect(x, y, W - 12, cardH);
        ctx.strokeStyle = '#444466';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, W - 14, cardH - 2);
      }
    }
    /* Hint wording unchanged; strip darker so it reads over the
     * bright floor tiles below the cards. */
    if (step === 'sex') {
      ctx.fillStyle = 'rgba(5,5,15,0.88)';
      ctx.fillRect(0, H - 30, W, 30);
      drawText(ctx, 'Up/Down pick. A confirms.', 10, H - 28, '#c8c8e8');
    } else {
      ctx.fillStyle = 'rgba(5,5,15,0.88)';
      ctx.fillRect(0, H - 16, W, 16);
    }
    drawText(ctx, creationHint(), 10, H - 14, '#c8c8e8');
  }

  function drawCreationBottom(ctx) {
    var step = CREATION_STEPS[creation.step];
    /* Name step gets its own entry backdrop on the bottom screen;
     * bloodline step gets the showcase backdrop; other steps get the
     * creation backdrop. The step title is drawn over it. */
    var createBottomBg = 'assets/ov3_create_bg.png';
    if (step === 'bloodline') { createBottomBg = 'assets/ov3_create_bloodline.png'; }
    /* Name step uses the plain creation backdrop, not
     * ov3_create_name.png: that art has a whole keyboard grid
     * (A to Z plus Back and OK) baked into it, which printed a ghost
     * grid behind the drawn letter grid. */
    drawScreenBg(ctx, createBottomBg);
    /* V47: the race step title is the banner sub on the top screen
     * already, so the bottom screen drops its copy here instead of
     * printing "Pick your Mankind race." twice on one step. The
     * guide-form title is the banner sub too, so it drops its copy
     * the same way instead of clipping it at the right edge. */
    /* V146 D7: sex drops its bottom duplicate title as well. The
     * banner sub on the top screen already asks the question, and
     * the gold copy washed out over the arch art. */
    /* V147 D6: no bottom duplicate title on any step. The banner
     * sub on the top screen asks the question once; the gold copy
     * washed out over the arch art (path, pronouns, class,
     * bloodline, grimoire, guide, and name in the after shots). */
    if (step === 'bloodline') { drawBloodlineShowcaseBottom(ctx); return; }
    if (step === 'name') { drawNameEntry(ctx); return; }
    if (step === 'confirm') {
      var t = state.trainer;
      var confirmName = creation.name || 'FED';
      /* Dark backing behind the summary lines: the hall art is bright
       * where these lines sit, and the first letters washed out on
       * the arch pillars. Drawn BEFORE the portrait, so the portrait
       * paints over it undimmed. */
      ctx.fillStyle = 'rgba(5,5,15,0.55)';
      ctx.fillRect(6, 30, W - 12, 122);
      drawCreationPortrait(ctx, t.sex, t.race, 166, 30, 80, 80);
      drawText(ctx, confirmName + ', ' + t.sex + ', ' + t.race + ' ' + t.path, 10, 34, '#fff');
      drawText(ctx, 'Pronouns: ' + t.pronouns, 10, 50, '#fff');
      drawText(ctx, 'Class: ' + t.klass, 10, 66, '#fff');
      drawText(ctx, 'Bloodline: ' + t.bloodline + ' #' + (BLOODLINES.filter(function (b) { return b.name === t.bloodline; })[0] || { num: '?' }).num, 10, 82, '#fff');
      drawText(ctx, 'Totem Spirit: ' + t.totem, 10, 98, '#fff');
      drawText(ctx, 'Craft Grimoire: ' + t.grimoire, 10, 114, '#fff');
      drawText(ctx, 'Guide form: ' + (t.guideForm || '-'), 10, 130, '#fff');
      drawText(ctx, 'Guide Grimoire: ' + (t.guideGrimoire || '-'), 10, 146, '#fff');
      /* Footer on its own dark strip, each line on its own row with
       * a clear gap, so the two lines can no longer read as one. */
      ctx.fillStyle = 'rgba(5,5,15,0.62)';
      ctx.fillRect(6, 156, W - 12, 32);
      drawText(ctx, 'A: begin  B: go back', 10, 160, '#e8c838');
      drawText(ctx, 'Your story starts in ' + creationHomeTown() + '.', 10, 176, '#e8e8f8');
      return;
    }
    if (step === 'class') { drawClassPickerBottom(ctx); return; }
    if (step === 'guide') { drawGuideListBottom(ctx); return; }
    if (step === 'sex' || step === 'path') { drawCreationChoiceCardsBottom(ctx, step); return; }
    var opts = creationOptions();
    var pageSize = 8;
    var page = Math.floor(creation.sel / pageSize);
    var start = page * pageSize;
    var end = Math.min(opts.length, start + pageSize);
    /* Dark backing behind the option rows: the hall art is bright
     * where the rows sit, and the first letters of the unselected
     * rows washed out on the left arch pillar. Sized to the rows
     * actually shown, so the race sprite below keeps its own space;
     * the pronouns step gets extra height for its two example lines
     * below the rows (y96 and y109), which washed out the same way. */
    ctx.fillStyle = (step === 'sex' || step === 'race') ? 'rgba(5,5,15,0.78)' : 'rgba(5,5,15,0.55)';
    ctx.fillRect(0, 26, W, (step === 'pronouns') ? 96 : (end - start) * 15 + 2);
    for (var i = start; i < end; i++) {
      var y = 30 + (i - start) * 15;
      var label = opts[i];
      if (step === 'bloodline') {
        var b = BLOODLINES[i];
        label = '#' + b.num + ' ' + b.name + '  ' + b.totem;
      }
      if (step === 'guideForm') {
        label = GUIDE_FORMS[i].name + '  (' + GUIDE_FORMS[i].guide + ')';
      }
      if (step === 'guide') {
        label = GUIDE_GRIMOIRES[i].name + '  (' + GUIDE_GRIMOIRES[i].voice + ')';
      }
      if (step === 'class') {
        label = CLASSES[i].name + '  (' + CLASSES[i].group + ')';
      }
      if (step === 'race') {
        label = opts[i] + '  ' + (opts[i] === 'Solar' ? 'Gatehollow' : 'Dreamrest');
      }
      if (step === 'pronouns') {
        var pr = PRONOUNS[i];
        if (pr) { label = opts[i] + '  (' + pr.he + ' / ' + pr.him + ' / ' + pr.his + ')'; }
      }
      /* A label that would run off the right edge shrinks to 9px,
       * then 8px, rather than truncating. The guide step uses two
       * lines per option instead (drawGuideListBottom), so this net
       * only ever fires on a future long label. */
      var fullLabel = ((i === creation.sel) ? '> ' : '  ') + label;
      var labelFont = '10px monospace';
      ctx.font = labelFont;
      if (ctx.measureText(fullLabel).width > W - 20) { labelFont = '9px monospace'; ctx.font = labelFont; }
      if (ctx.measureText(fullLabel).width > W - 20) { labelFont = '8px monospace'; }
      if (i === creation.sel) {
        ctx.fillStyle = '#e8c838';
        ctx.fillRect(6, y - 2, W - 12, 14);
        drawText(ctx, '> ' + label, 10, y, '#101030', labelFont);
      } else {
        drawText(ctx, '  ' + label, 10, y, '#fff', labelFont);
      }
    }
    if (opts.length > pageSize) {
      drawText(ctx, 'Page ' + (page + 1) + ' of ' + Math.ceil(opts.length / pageSize), W - 70, H - 28, '#8888aa');
    }
    if (step === 'race') {
      var raceSprite = creationSpritePath(opts[creation.sel]);
      if (raceSprite) {
        /* Clear of the option rows and their gold selection bar:
         * the sprite sits in the empty lower right instead. V21:
         * the 48px sprite stood so tall its feet crowded the
         * caption strip below ("Solar: Gatehollow. Polar:
         * Dreamrest." at H-14), so the sprite is 40px and sits
         * higher, with the YOU label up with it, leaving clear
         * space above the caption line. V114: the group moved up
         * another 8px, because the YOU label at y 130 sat on the
         * backdrop's lower gold trim (y 135) and its glyph bottoms
         * clipped; at y 122 the label clears the trim. */
        drawCreationSpriteFrame(ctx, raceSprite, 202, 78, 40, 40);
        /* Framed sprite with the same centered YOU label as the top
         * screen, naming the chosen look. */
        ctx.strokeStyle = '#e8c838';
        ctx.lineWidth = 1;
        ctx.strokeRect(201.5, 77.5, 41, 41);
        /* V146 D7: YOU label inset from the right edge on its own
         * dark backing, instead of clipping on the pillar. */
        ctx.fillStyle = 'rgba(5,5,15,0.78)';
        ctx.fillRect(188, 120, 64, 14);
        ctx.save();
        ctx.textAlign = 'center';
        drawText(ctx, 'YOU: ' + ((state.trainer.sex || '').toLowerCase() === 'girl' ? 'GIRL' : 'BOY'), 220, 122, '#e8c838');
        ctx.restore();
        ctx.textAlign = 'left';
      }
    }
    if (step === 'pronouns') {
      var exLines = wrapLines(ctx, pronounExample(opts[creation.sel]), W - 20);
      ctx.font = '10px monospace';
      for (var li = 0; li < exLines.length && li < 2; li++) {
        drawText(ctx, exLines[li], 10, 96 + li * 13, '#fff');
      }
    }
    /* Hint lines sit on a dark strip so they read over the bright
     * floor tiles. The sex step has two hint lines, so its strip
     * covers both; other steps get the single-line strip. */
    if (step === 'sex') {
      ctx.fillStyle = 'rgba(5,5,15,0.62)';
      ctx.fillRect(0, H - 30, W, 30);
      drawText(ctx, 'Up/Down pick. A confirms.', 10, H - 28, '#8888aa');
    } else if (step === 'race') {
      /* Race caption on a solid navy panel with a gold rule. */
      ctx.fillStyle = '#0b0b20';
      ctx.fillRect(0, H - 16, W, 16);
      ctx.fillStyle = '#e8c838';
      ctx.fillRect(0, H - 16, W, 1);
    } else {
      ctx.fillStyle = 'rgba(5,5,15,0.62)';
      ctx.fillRect(0, H - 16, W, 16);
    }
    drawText(ctx, creationHint(), 10, H - 14, (step === 'race' || step === 'guideForm') ? '#c8c8e8' : '#8888aa');
  }

  function drawClassPickerBottom(ctx) {
    /* DS class picker, bottom screen: 6 group tabs on top, then the
     * classes in the selected group, each with its small icon. The
     * whole group fits on screen, so there is no paging here. */
    var sel = CLASSES[creation.sel];
    var gi = classGroupIndex(sel.group);
    var gm = CLASS_GROUPS[gi];
    var inGroup = classesInGroup(sel.group);
    var pos = inGroup.indexOf(creation.sel);
    /* Group tabs: 6 tabs across 256 px, about 42 px each. */
    for (var g = 0; g < CLASS_GROUPS.length; g++) {
      var tx = 4 + g * 42;
      var tw = 40;
      if (g === gi) {
        ctx.fillStyle = CLASS_GROUPS[g].color;
        ctx.fillRect(tx, 26, tw, 14);
        drawText(ctx, CLASS_GROUPS[g].short, tx + 4, 29, '#101030', '9px monospace');
      } else {
        drawBox(ctx, tx, 26, tw, 14, '#101030', CLASS_GROUPS[g].color);
        drawText(ctx, CLASS_GROUPS[g].short, tx + 4, 29, '#c8c8e8', '9px monospace');
      }
    }
    drawText(ctx, gm.group + ' (' + inGroup.length + ')', 10, 46, gm.color, '9px monospace');
    drawText(ctx, (pos + 1) + ' / ' + inGroup.length, W - 46, 46, '#8888aa', '9px monospace');
    /* Dark backing behind the class rows: the hall art is bright
     * where the names sit, and the first letters washed out on the
     * left arch pillar. */
    ctx.fillStyle = 'rgba(5,5,15,0.55)';
    ctx.fillRect(0, 54, W, inGroup.length * 10 + 8);
    for (var i = 0; i < inGroup.length; i++) {
      var ci = inGroup[i];
      var c = CLASSES[ci];
      var y = 58 + i * 10;
      drawClassIcon(ctx, c, 10, y - 1, 10, CLASS_GROUPS[classGroupIndex(c.group)].color);
      if (i === pos) {
        ctx.fillStyle = '#e8c838';
        ctx.fillRect(24, y - 2, W - 30, 11);
        drawText(ctx, '> ' + c.name, 26, y - 1, '#101030', '9px monospace');
      } else {
        drawText(ctx, '  ' + c.name, 26, y - 1, '#fff', '9px monospace');
      }
    }
    /* Hint on its own dark strip, like the other bottom screens:
     * it used to sit straight on the bright floor tiles. */
    ctx.fillStyle = 'rgba(5,5,15,0.62)';
    ctx.fillRect(0, H - 16, W, 16);
    drawText(ctx, 'Up/Down pick. Left/Right group. A confirms.', 10, H - 14, '#8888aa', '8px monospace');
  }

  function drawNameEntry(ctx) {
    /* V114: the name line shows only the typed name. It used to
     * append the look/race/pronoun summary ("FED boy Solar, her"),
     * which read as if the name itself were that whole string. The
     * summary already lives in the top-screen side panel, so the
     * field keeps just the name. */
    var nt = state.trainer;
    /* Solid fixed-height panel behind the name line, so a long
     * typed name reads clean of the hall art and the portrait. */
    ctx.fillStyle = '#0b0b20';
    ctx.fillRect(6, 24, W - 12, 18);
    /* 10 px name line: even a 10-letter name ends by x202, clear of
     * the portrait at x208. The 12 px line ran under the portrait. */
    drawText(ctx, 'Name: ' + (creation.name || '_'), 10, 30, '#fff', '10px monospace');
    /* Solid fixed-height panel behind the whole letter grid
     * including the DEL / DONE row, so every letter reads clean of
     * the hall art (torches, arches, bright floor) behind it. Grid
     * rows run y52 to y146, DEL / DONE at y156, so the panel runs
     * y46 to y174; the hint strip below starts at y176. */
    ctx.fillStyle = '#0b0b20';
    ctx.fillRect(6, 46, W - 12, 128);
    var rows = Math.ceil(NAME_LETTERS.length / NAME_COLS);
    var gridPitch = 14;
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < NAME_COLS; c++) {
        var idx = r * NAME_COLS + c;
        if (idx >= NAME_LETTERS.length) { break; }
        var x = 10 + c * 26, y = 52 + r * gridPitch;
        var ch = NAME_LETTERS[idx];
        if (r === creation.nameRow && c === creation.nameCol) {
          ctx.fillStyle = '#e8c838';
          ctx.fillRect(x - 2, y - 2, 22, 14);
          drawText(ctx, ch, x + 4, y, '#101030');
        } else {
          drawText(ctx, ch, x + 4, y, '#fff');
        }
      }
    }
    /* 14 px grid pitch leaves the DEL / DONE row clear of the hint
     * line below it; the old 16 px pitch ran the two together. */
    var extraY = 52 + rows * gridPitch + 6;
    var extras = ['DEL', 'DONE'];
    for (var e = 0; e < extras.length; e++) {
      var ex = 10 + e * 60;
      if (creation.nameRow === rows && creation.nameCol === e) {
        ctx.fillStyle = '#e8c838';
        ctx.fillRect(ex - 2, extraY - 2, 54, 14);
        drawText(ctx, extras[e], ex + 4, extraY, '#101030');
      } else {
        drawText(ctx, extras[e], ex + 4, extraY, '#fff');
      }
    }
    drawCreationPortrait(ctx, nt.sex, nt.race, 208, 4, 44, 44);
    /* Hint on its own dark strip, clear of the bright floor. Gold
     * warning, so the rule reads before the first letter is typed. */
    ctx.fillStyle = 'rgba(5,5,15,0.62)';
    ctx.fillRect(0, H - 16, W, 16);
    drawText(ctx, 'A types a letter. Move to DONE to finish.', 10, H - 14, '#e8c838');
  }
  function creationNamePress(a) {
    var rows = Math.ceil(NAME_LETTERS.length / NAME_COLS);
    if (a === 'up') {
      creation.nameRow = (creation.nameRow + rows) % (rows + 1);
      creation.nameMoved = true;
    } else if (a === 'down') {
      creation.nameRow = (creation.nameRow + 1) % (rows + 1);
      creation.nameMoved = true;
    } else if (a === 'left') {
      var maxCol = creation.nameRow === rows ? 1 : NAME_COLS - 1;
      creation.nameCol = (creation.nameCol + maxCol) % (maxCol + 1);
      creation.nameMoved = true;
    } else if (a === 'right') {
      var maxCol2 = creation.nameRow === rows ? 1 : NAME_COLS - 1;
      creation.nameCol = (creation.nameCol + 1) % (maxCol2 + 1);
      creation.nameMoved = true;
    } else if (a === 'confirm') {
      if (creation.nameRow === rows) {
        if (creation.nameCol === 0) {
          creation.name = creation.name.slice(0, -1);
        } else if (creation.name.length >= 1) {
          creationNext();
        }
      } else {
        /* First-confirm guard: A types a letter only after the
         * cursor has moved, so mashing A on entry cannot fill the
         * name with one repeated letter. */
        if (!creation.nameMoved) { return; }
        var idx = creation.nameRow * NAME_COLS + creation.nameCol;
        if (idx < NAME_LETTERS.length && creation.name.length < 10) {
          creation.name += NAME_LETTERS[idx];
        }
      }
    } else if (a === 'cancel') {
      if (creation.name.length > 0) { creation.name = creation.name.slice(0, -1); }
      else { creationBack(); }
    }
  }

  /* ---------- EGG PICK: 3 eggs from the kind Wisp ---------- */
  var eggSel = 0;
  screens.egg = {
    enter: function () { eggSel = 0; eggSelAnim = { sel: 0, at: Date.now() }; },
    onPress: function (a) {
      if (a === 'left' || a === 'up') { eggSel = (eggSel + 2) % 3; eggSelAnim = { sel: eggSel, at: Date.now() }; }
      else if (a === 'right' || a === 'down') { eggSel = (eggSel + 1) % 3; eggSelAnim = { sel: eggSel, at: Date.now() }; }
      else if (a === 'confirm') {
        var egg = EGGS[eggSel];
        /* V35-FIXA item 7: the pre-hatch entry carries its own id
         * and egg art from the pick, so no read in the pick-to-hatch
         * window falls back to a Wildlife sprite, and hatchFinish
         * can match by id instead of by name alone. */
        /* V77 STORAGE: the hatch joins the party unless the five-monster
         * cap is full, in which case it waits in the Monster Bank. */
        partyAddPartner({ kind: 'Wildlife', id: egg.id, name: egg.name, codex: egg.codex, type: egg.type, level: 1, hp: 12, maxHp: 12, egg: true, bond: 1, img: egg.img });
        syncPlayerProfile();
        setFlag('egg_picked');
        setFlag('egg_' + egg.id);
        saveGame();
        /* The picked egg hatches on the hatch screen: shake, crack,
         * flash, reveal. Then the grad arc plays as story scenes
         * (hunter exam, permit, guild registration). */
        playHatchSequence(egg.id, function () {
          startStoryScene('grad_hatch');
        });
      }
    },
    update: function () {},
    draw: function (t) {
      drawTopBanner(topCtx, 'PICK ONE EGG', 'The kind Wisp left a bag of 3 eggs.');
      for (var i = 0; i < 3; i++) {
        var x = 20 + i * 78;
        var egg = EGGS[i];
        var pickBob = Math.sin((t || 0) / 700 + i * 2.1) * 3 - (i === eggSel ? 3 : 0);
        var pickSize = 60;
        if (i === eggSel) {
          pickSize = 60 + 8 * cutsceneEaseOutBack(Math.min(1, (Date.now() - (eggSelAnim.at || Date.now())) / 260));
          var pickPulse = 0.5 + 0.5 * Math.sin(Date.now() / 380);
          topCtx.fillStyle = 'rgba(232,200,56,' + (0.75 + 0.25 * pickPulse).toFixed(3) + ')';
          topCtx.fillRect(x - 4, 56, 68, 76);
          var pickGlow = topCtx.createRadialGradient(x + 30, 92, 4, x + 30, 92, 48);
          pickGlow.addColorStop(0, 'rgba(232,200,56,0.30)');
          pickGlow.addColorStop(1, 'rgba(232,200,56,0)');
          topCtx.fillStyle = pickGlow;
          topCtx.fillRect(x - 18, 44, 96, 96);
        }
        drawImageOrNull(topCtx, egg.img, x + (60 - pickSize) / 2, 62 + pickBob - (pickSize - 60) / 2, pickSize, pickSize);
        drawText(topCtx, egg.name, x + 6, 128, '#fff');
        drawText(topCtx, '#' + egg.codex, x + 6, 140, '#8888aa');
        /* B2 fix: the Puk type "Flying and Dragon" is 17 chars, about
         * 102 px at 10px monospace, wider than the 78 px egg column,
         * so it ran into the next egg's label ("Flying and Dragaas").
         * Draw the type wrapped on " and " and centered in the egg
         * column, so every line fits its column with room to spare.
         * The type words, egg names, and Codex numbers are unchanged. */
        var typeLines = String(egg.type).split(' and ');
        topCtx.font = '10px monospace';
        for (var ti = 0; ti < typeLines.length; ti++) {
          var typeW = topCtx.measureText(typeLines[ti]).width;
          drawText(topCtx, typeLines[ti], x + 30 - typeW / 2, 152 + ti * 11, '#c8c8e8', '10px monospace');
        }
      }
      clearScreen(bottomCtx, '#0a0a1e');
      drawText(bottomCtx, 'Whelp: Fire. Puk: Flying and Dragon.', 10, 20, '#fff');
      drawText(bottomCtx, 'Mandragora: Grass.', 10, 36, '#fff');
      drawText(bottomCtx, 'Left and Right to pick. A to confirm.', 10, 60, '#e8c838');
    }
  };

  /* ---------- EGG HATCH: shake, crack, flash, reveal, DS style ----------
   * Plays the grad arc hatch for the picked egg. Steps in order:
   * shake (the egg wobbles, 3 beats), crack (cracked egg art when the
   * file is present, else a procedural crack overlay on the whole egg),
   * flash (white flash, auto), reveal (hatched Wildlife FRONT sprite,
   * facing the player, name, Codex number, and type, DS style). A
   * advances shake and crack. The flash runs on its own, then the
   * reveal text plays, then the party entry flips from egg to hatched
   * and the onDone callback runs. The closing lines carry the hunter
   * exam hook, the next step in the story order after grad_hatch.
   * V9-ART: the reveal used to show the back sprite, so the player
   * looked at the Whelp's back. It now shows the front sprite at
   * every step of the reveal, including the text portrait and the
   * party entry it creates. */
  var HATCH_FLASH_MS = 450;
  var HATCH_COLORS = { whelp: '#ff7a2a', puk: '#bfe0ff', mandragora: '#7ad06a' };
  function hatchColorForEgg(egg) { return HATCH_COLORS[(egg && egg.id) || ''] || '#e8c838'; }
  var hatch = { egg: null, phase: 'shake', flashStart: 0, onDone: null, shakeStart: 0, holdStart: 0, revealStart: 0 };

  function hatchRevealLines(egg) {
    return [
      egg.name + ' hatched! Codex ' + egg.codex + ', ' + egg.type + '.',
      'Your starter Wildlife travels with you in a carry sling.',
      'It is too young to fight yet. Train it well.',
      'Next: the hunter exam, the permit, and the road to Saltquay.'
    ];
  }

  function hatchFinish() {
    var egg = hatch.egg || EGGS[0];
    /* Flip the party entry from egg to hatched at the reveal, the
     * visible moment the Wildlife exists. V35-FIXA item 7: match by
     * egg id where the entry has one, so two entries sharing a
     * Wildlife name cannot flip the wrong egg. Entries from older
     * saves have no id, so the name stays as the fallback. The egg
     * flag is required either way, so an already hatched entry is
     * never flipped twice. */
    for (var i = state.party.length - 1; i >= 0; i--) {
      var p = state.party[i];
      if (p.egg && (p.id ? p.id === egg.id : p.name === egg.name)) {
        p.egg = false;
        p.hatched = true;
        /* V9-ART: front sprite, facing the player. backImg stays the
         * back view for any battle back-view use. */
        p.img = egg.front;
        p.backImg = egg.back;
        break;
      }
    }
    setFlag('egg_hatched');
    setFlag('hatched_' + egg.id);
    saveGame();
    var cb = hatch.onDone;
    hatch.onDone = null;
    hatch.egg = null;
    if (cb) { cb(); }
    else { setScreen('overworld'); }
  }

  function playHatchSequence(eggId, onDone) {
    var egg = (typeof eggId === 'string') ? hatchEggById(eggId) : (eggId || EGGS[0]);
    setScreen('hatch', { egg: egg, onDone: onDone });
  }

  screens.hatch = {
    enter: function (data) {
      var egg = (data && data.egg) || EGGS[0];
      if (typeof egg === 'string') { egg = hatchEggById(egg); }
      hatch.egg = egg;
      hatch.phase = 'shake';
      hatch.flashStart = 0;
      hatch.shakeStart = Date.now();
      hatch.holdStart = 0;
      hatch.revealStart = 0;
      hatch.onDone = (data && data.onDone) || null;
    },
    onPress: function (a) {
      if (textBox.active) { return; }
      if (a !== 'confirm' && a !== 'start') { return; }
      if (hatch.phase === 'shake') { hatch.phase = 'crack'; }
      else if (hatch.phase === 'crack') {
        /* V33: slow-motion hold before the flash. The cracked egg
         * holds still for 700 ms with the glow at full alpha, then
         * the flash fires. Timestamp checked in update, never a block. */
        hatch.phase = 'hold';
        hatch.holdStart = Date.now();
      }
    },
    update: function (t) {
      textUpdate();
      if (hatch.phase === 'hold' && Date.now() - hatch.holdStart >= 700) {
        hatch.phase = 'flash';
        hatch.flashStart = Date.now();
      }
      if (hatch.phase === 'flash' && Date.now() - hatch.flashStart >= HATCH_FLASH_MS) {
        hatch.phase = 'reveal';
        hatch.revealStart = Date.now();
        var egg = hatch.egg || EGGS[0];
        /* V9-ART: front sprite as the text portrait, so the hatched
         * Wildlife faces the player while the reveal lines play. */
        showText(hatchRevealLines(egg), egg.front, function () { hatchFinish(); });
      }
    },
    draw: function (t) {
      var egg = hatch.egg || EGGS[0];
      drawTopBanner(topCtx, 'THE EGG HATCHES', 'Graduation week. The egg is warm in your hands.');
      if (hatch.phase === 'shake') {
        /* V33: the shake escalates with time in phase: 2 px, then
         * 4 px, then 7 px with a wider tilt, interval shortening.
         * After 1600 ms a crack hairline shows, so the third shake
         * in the text and the picture agree. */
        var shakeAge = Date.now() - (hatch.shakeStart || Date.now());
        var shakeAmp = (shakeAge < 800) ? 2 : (shakeAge < 1600) ? 4 : 8;
        var shakeInt = (shakeAge < 800) ? 90 : (shakeAge < 1600) ? 70 : 50;
        var shakeTilt = (shakeAge < 1600) ? 0.08 : 0.14;
        var wob = Math.sin((t || 0) / shakeInt) * shakeAmp + Math.sin((t || 0) / 31) * shakeAmp * 0.4;
        var tilt = Math.sin((t || 0) / shakeInt) * shakeTilt;
        var squash = 1 + 0.05 * Math.sin((t || 0) / shakeInt * 2);
        topCtx.save();
        topCtx.translate(128 + wob, 96);
        topCtx.rotate(tilt);
        topCtx.scale(2 - squash, squash);
        drawImageOrNull(topCtx, egg.img, -32, -32, 64, 64);
        topCtx.restore();
        if (shakeAge >= 1600) {
          /* V43: cracks branch and widen with age, with light
           * leaking through them, instead of two thin hairlines. */
          var crackP = Math.min(1, (shakeAge - 1600) / 900);
          topCtx.save();
          topCtx.translate(128 + wob, 96);
          topCtx.rotate(tilt);
          var crackCol = hatchColorForEgg(egg);
          var cracks = [[[-18, -20], [-10, -8], [-4, 2], [-12, 12], [-8, 20]], [[16, -16], [8, -6], [4, 4], [12, 12], [14, 20]], [[0, -24], [2, -12], [-2, -2], [4, 10]]];
          for (var ci = 0; ci < cracks.length; ci++) {
            var pts = cracks[ci];
            topCtx.strokeStyle = 'rgba(255,240,170,' + (0.5 * crackP).toFixed(3) + ')';
            topCtx.lineWidth = 3;
            topCtx.beginPath(); topCtx.moveTo(pts[0][0], pts[0][1]);
            for (var cj = 1; cj < pts.length; cj++) { topCtx.lineTo(pts[cj][0], pts[cj][1]); }
            topCtx.stroke();
            topCtx.strokeStyle = 'rgba(20,10,10,' + (0.5 + 0.4 * crackP).toFixed(3) + ')';
            topCtx.lineWidth = 1 + crackP;
            topCtx.beginPath(); topCtx.moveTo(pts[0][0], pts[0][1]);
            for (var cj2 = 1; cj2 < pts.length; cj2++) { topCtx.lineTo(pts[cj2][0], pts[cj2][1]); }
            topCtx.stroke();
          }
          topCtx.restore();
          topCtx.fillStyle = crackCol;
          topCtx.globalAlpha = 0.12 * crackP;
          topCtx.beginPath(); topCtx.ellipse(128, 96, 40, 36, 0, 0, Math.PI * 2); topCtx.fill();
          topCtx.globalAlpha = 1;
        }
      } else if (hatch.phase === 'crack' || hatch.phase === 'hold') {
        /* W9 v11: the cracked egg trembles and light leaks out in
         * pulses while the player watches, instead of sitting still.
         * V33: the glow is the per-egg hatch color, and the hold
         * phase is still at full glow with no tremble. */
        var hatchCol = hatchColorForEgg(egg);
        var crackGlow = (hatch.phase === 'hold') ? 0.18 : 0.10 + 0.08 * Math.sin((t || 0) / 500);
        var crackGrad = topCtx.createRadialGradient(128, 96, 4, 128, 96, 56);
        crackGrad.addColorStop(0, hatchCol);
        crackGrad.addColorStop(1, 'rgba(0,0,0,0)');
        topCtx.fillStyle = crackGrad;
        topCtx.globalAlpha = crackGlow / 0.18;
        topCtx.beginPath();
        topCtx.ellipse(128, 96, 56, 48, 0, 0, Math.PI * 2);
        topCtx.fill();
        topCtx.globalAlpha = 1;
        /* Light rays leaking from the cracks. */
        for (var ri2 = 0; ri2 < 6; ri2++) {
          var ra = (ri2 / 6) * Math.PI * 2 + (t || 0) / 3000;
          topCtx.strokeStyle = hatchCol;
          topCtx.globalAlpha = (0.25 + 0.2 * Math.sin((t || 0) / 300 + ri2)) * (crackGlow / 0.18);
          topCtx.lineWidth = 2;
          topCtx.beginPath();
          topCtx.moveTo(128 + Math.cos(ra) * 30, 96 + Math.sin(ra) * 26);
          topCtx.lineTo(128 + Math.cos(ra) * 52, 96 + Math.sin(ra) * 44);
          topCtx.stroke();
        }
        topCtx.globalAlpha = 1;
        var tremble = (hatch.phase === 'hold') ? Math.sin((t || 0) / 400) * 0.5 : Math.sin((t || 0) / 70) * 2;
        if (hatch.phase === 'hold') {
          var holdP = Math.min(1, (Date.now() - hatch.holdStart) / 700);
          topCtx.strokeStyle = hatchColorForEgg(egg);
          topCtx.globalAlpha = 0.5 * holdP;
          topCtx.lineWidth = 2;
          topCtx.beginPath(); topCtx.ellipse(128, 96, 34 + holdP * 22, 30 + holdP * 18, 0, 0, Math.PI * 2); topCtx.stroke();
          topCtx.globalAlpha = 1;
        }
        var crackedOk = drawImageOrNull(topCtx, egg.cracked, 96 + tremble, 64, 64, 64);
        if (!crackedOk) {
          drawImageOrNull(topCtx, egg.img, 96 + tremble, 64, 64, 64);
        }
      } else if (hatch.phase === 'flash') {
        var elapsed = Date.now() - hatch.flashStart;
        var flashP = Math.min(1, elapsed / HATCH_FLASH_MS);
        var alpha = flashP < 0.18 ? cutsceneEaseOutCubic(flashP / 0.18) : 1 - cutsceneEaseInOutCubic((flashP - 0.18) / 0.82);
        drawImageOrNull(topCtx, egg.cracked, 96, 64, 64, 64);
        topCtx.fillStyle = hatchColorForEgg(egg);
        topCtx.globalAlpha = alpha * 0.45;
        topCtx.fillRect(0, 0, W, H);
        topCtx.globalAlpha = 1;
        topCtx.fillStyle = 'rgba(255,255,255,' + alpha.toFixed(2) + ')';
        topCtx.fillRect(0, 0, W, H);
        topCtx.strokeStyle = hatchColorForEgg(egg);
        topCtx.globalAlpha = alpha * 0.8;
        topCtx.lineWidth = 3;
        topCtx.beginPath(); topCtx.ellipse(128, 96, 20 + flashP * 110, 16 + flashP * 80, 0, 0, Math.PI * 2); topCtx.stroke();
        topCtx.globalAlpha = 1;
      } else if (hatch.phase === 'reveal') {
        /* Hatched Wildlife, FRONT sprite facing the player, DS style,
         * with name, Codex number, and type under it. V9-ART: this
         * used to draw egg.back, so the Whelp showed its back.
         * W9 v11: the newborn bobs gently and sparkles drift around
         * it while the reveal lines play. */
        /* V33 scale punch: 40 px to 110 px over 350 ms ease-out,
         * hold at 110 px for 600 ms, then settle to 96 px. One-shot
         * 12-point burst in the per-egg hatch color over 500 ms. */
        var revealAge = Date.now() - (hatch.revealStart || Date.now());
        var revealBob = Math.sin((t || 0) / 900) * 3;
        var revealSize;
        if (revealAge < 350) { revealSize = 40 + 76 * cutsceneEaseOutBack(revealAge / 350); }
        else if (revealAge < 950) { revealSize = 116; }
        else { revealSize = 96 + Math.sin((t || 0) / 1000) * 2; }
        var landSquash = (revealAge >= 350 && revealAge < 550) ? 1 + 0.08 * Math.sin(((revealAge - 350) / 200) * Math.PI) : 1;
        topCtx.save();
        topCtx.translate(128, 84 + revealBob);
        topCtx.scale(2 - landSquash, landSquash);
        var frontOk = drawImageOrNull(topCtx, egg.front, -revealSize / 2, -revealSize / 2, revealSize, revealSize);
        topCtx.restore();
        if (revealAge < 700) {
          var burstP = revealAge / 700;
          topCtx.strokeStyle = hatchColorForEgg(egg);
          topCtx.globalAlpha = (1 - burstP) * 0.9;
          topCtx.lineWidth = 2;
          topCtx.beginPath(); topCtx.ellipse(128, 84, 14 + burstP * 70, 12 + burstP * 50, 0, 0, Math.PI * 2); topCtx.stroke();
          for (var bi = 0; bi < 16; bi++) {
            var ba = (bi / 16) * Math.PI * 2;
            var bd = 70 * cutsceneEaseOutCubic(burstP);
            var starR = (bi % 3 === 0) ? 6 : 3;
            topCtx.fillStyle = (bi % 2 === 0) ? hatchColorForEgg(egg) : '#ffd94d';
            topCtx.globalAlpha = 1 - burstP;
            topCtx.save();
            topCtx.translate(128 + Math.cos(ba) * bd, 84 + Math.sin(ba) * bd);
            topCtx.rotate(ba);
            topCtx.beginPath();
            topCtx.moveTo(0, -starR); topCtx.quadraticCurveTo(0, 0, starR, 0); topCtx.quadraticCurveTo(0, 0, 0, starR); topCtx.quadraticCurveTo(0, 0, -starR, 0); topCtx.quadraticCurveTo(0, 0, 0, -starR);
            topCtx.fill();
            topCtx.restore();
          }
          topCtx.globalAlpha = 1;
        }
        for (var ri = 0; ri < CUTSCENE_SPARKS.length; ri++) {
          var rsp = CUTSCENE_SPARKS[ri];
          var rsx = rsp.x + Math.sin((t || 0) / 2000 + rsp.ph) * 6;
          var rsy = 192 - ((rsp.y + (t || 0) * 0.005) % 192);
          var rtw = 0.5 + 0.5 * Math.sin((t || 0) / 400 + rsp.ph * 3);
          topCtx.fillStyle = 'rgba(255,220,140,' + (0.25 + 0.45 * rtw).toFixed(3) + ')';
          var rsz = (ri % 3 === 0) ? 3 : 2;
          topCtx.fillRect(Math.floor(rsx), Math.floor(rsy), rsz, rsz);
        }
        if (!frontOk) {
          drawImageOrNull(topCtx, egg.img, 96, 64, 64, 64);
        }
        drawText(topCtx, egg.name, 10, 140, '#e8c838', '14px monospace');
        drawText(topCtx, 'Codex ' + egg.codex + '  ' + egg.type, 10, 160, '#fff');
        drawText(topCtx, 'Lv 1  Your first partner.', 10, 174, '#8888aa');
      }
      clearScreen(bottomCtx, '#0a0a1e');
      if (hatch.phase === 'shake') {
        drawText(bottomCtx, 'The egg shakes. Once. Twice. Three times.', 10, 20, '#fff');
        drawText(bottomCtx, 'A: keep watching.', 10, 60, '#e8c838');
      } else if (hatch.phase === 'crack') {
        drawText(bottomCtx, 'Crack! Light spills out through the shell.', 10, 20, '#fff');
        drawText(bottomCtx, 'A: keep watching.', 10, 60, '#e8c838');
      } else if (hatch.phase === 'hold') {
        drawText(bottomCtx, 'The shell holds its breath.', 10, 20, '#fff');
      } else if (hatch.phase === 'flash') {
        drawText(bottomCtx, 'A flash of white light fills the room.', 10, 20, '#fff');
      }
      drawTextBox(bottomCtx);
    }
  };

  /* ---------- OVERWORLD ---------- */
  var MAPS = {
    Gatehollow: [
      '################',
      '#..............#',
      '#..,,....,,....#',
      '#..,,....,,..N.#',
      '#..............#',
      '#....####......#',
      '#....#..#...,,.#',
      '#....#..#...,,.#',
      '#....####......#',
      '#..,,..........#',
      '#..,,....,,....#',
      '################'
    ],
    Dreamrest: [
      '################',
      '#..............#',
      '#..~~....~~....#',
      '#..~~....~~..N.#',
      '#..............#',
      '#....####......#',
      '#....#..#......#',
      '#....#..#...~~.#',
      '#....####...~~.#',
      '#..............#',
      '#..~~....~~....#',
      '################'
    ],
    Saltquay: [
      '################',
      '#..............#',
      '#..,,....,,....#',
      '#..,,....,,..N.#',
      '#......~~......#',
      '#....######....#',
      '#....#....#....#',
      '#....#....#..N.#',
      '#....######....#',
      '#..,,..........#',
      '#..,,....,,....#',
      '################'
    ]
  };
  var player = { tx: 2, ty: 2, px: 32, py: 32, dir: 'down', moving: false, step: 0 };
  var overworldReturn = null;

  function mapAt(map, tx, ty) {
    if (ty < 0 || ty >= map.length || tx < 0 || tx >= map[0].length) { return '#'; }
    return map[ty][tx];
  }
  function isWalkable(map, tx, ty) {
    var c = mapAt(map, tx, ty);
    return c !== '#' && c !== '~';
  }
  function currentMap() {
    return MAPS[state.location] || MAPS.Gatehollow;
  }

  screens.overworld = {
    enter: function (data) {
      overworldReturn = (data && data.returnTo) || null;
      player.tx = 2; player.ty = 2;
      player.px = player.tx * 16; player.py = player.ty * 16;
      player.dir = 'down';
    },
    onPress: function (a) {
      if (textBox.active) { return; }
      var map = currentMap();
      var dx = 0, dy = 0;
      if (a === 'up') { dy = -1; player.dir = 'up'; }
      else if (a === 'down') { dy = 1; player.dir = 'down'; }
      else if (a === 'left') { dx = -1; player.dir = 'left'; }
      else if (a === 'right') { dx = 1; player.dir = 'right'; }
      else if (a === 'menu') { setScreen('menu'); return; }
      else if (a === 'confirm') {
        var fx = player.tx, fy = player.ty;
        if (player.dir === 'up') { fy--; }
        if (player.dir === 'down') { fy++; }
        if (player.dir === 'left') { fx--; }
        if (player.dir === 'right') { fx++; }
        var cell = mapAt(map, fx, fy);
        if (cell === 'N') {
          showText(['Traveler, the harbor road leads to Saltquay.', 'Maren Saltwright waits there. Train first.'], 'assets/p_warden.png');
        } else if (cell === ',') {
          showText(['Tall grass rustles. Wildlife moves in the field, visible, no surprise fights.'], null);
        } else if (cell === '~') {
          showText(['Cold water. No crossing here on foot.'], null);
        } else {
          showText([state.location + '. The road is open. Press X for the menu.'], null);
        }
        return;
      } else if (a === 'cancel') { return; }
      if (dx || dy) {
        var nx = player.tx + dx, ny = player.ty + dy;
        if (isWalkable(map, nx, ny)) {
          player.tx = nx; player.ty = ny;
          player.step++;
          var stepped = mapAt(map, nx, ny);
          if (stepped === ',' && Math.random() < 0.12) {
            showText(['Wildlife stirs in the tall grass nearby.'], null);
          }
        }
      }
    },
    update: function () {
      textUpdate();
      /* Smooth step toward the tile target. */
      var txp = player.tx * 16, typ = player.ty * 16;
      if (player.px < txp) { player.px = Math.min(txp, player.px + 2); }
      if (player.px > txp) { player.px = Math.max(txp, player.px - 2); }
      if (player.py < typ) { player.py = Math.min(typ, player.py + 2); }
      if (player.py > typ) { player.py = Math.max(typ, player.py - 2); }
    },
    draw: function () {
      var map = currentMap();
      clearScreen(topCtx, '#3a7a3a');
      var imgOk = drawImageOrNull(topCtx, 'assets/map_' + state.location.toLowerCase() + '.png', 0, 0, W, H);
      if (!imgOk) {
        for (var ty = 0; ty < 12; ty++) {
          for (var tx = 0; tx < 16; tx++) {
            var c = mapAt(map, tx, ty);
            if (c === '#') { topCtx.fillStyle = '#5a4a3a'; }
            else if (c === ',') { topCtx.fillStyle = '#2a6a2a'; }
            else if (c === '~') { topCtx.fillStyle = '#3a6ac8'; }
            else { topCtx.fillStyle = '#4a9a4a'; }
            topCtx.fillRect(tx * 16, ty * 16, 16, 16);
            if (c === 'N') {
              topCtx.fillStyle = '#e8c838';
              topCtx.fillRect(tx * 16 + 4, ty * 16 + 2, 8, 12);
            }
          }
        }
      }
      /* Player: the overworld sheet for the trainer picked at creation. */
      var sprite = 'assets/ow_trainer_' + (state.trainer.sex || 'boy').toLowerCase() + '_' + (state.trainer.race || 'Solar').toLowerCase() + '.png';
      drawImageOrNull(topCtx, sprite, player.px, player.py - 4, 16, 20);
      var tint = timeTint();
      if (tint) { topCtx.fillStyle = tint; topCtx.fillRect(0, 0, W, H); }
      drawText(topCtx, state.location, 6, 4, '#fff', '10px monospace');
      /* Bottom screen: Poketch style watch panel. */
      clearScreen(bottomCtx, '#0a0a1e');
      drawBox(bottomCtx, 6, 8, W - 12, 52, '#c8e8c8', '#101030');
      drawText(bottomCtx, state.trainer.name || 'Trainer', 12, 14, '#101030', '11px monospace');
      drawText(bottomCtx, 'Lv ' + (state.trainer.level || (state.flags && state.flags.prologueLevel) || 1) + '  ' + state.trainer.klass, 12, 30, '#101030');
      drawText(bottomCtx, 'Cr ' + fmtCr(state.wallet.cr) + ' / ' + fmtCr(state.wallet.cap), 12, 44, '#101030'); /* V55: grouped like the tick header. */
      drawText(bottomCtx, 'D-pad: move  A: talk  X: menu', 10, 72, '#c8c8e8');
      /* V94 M7: same fix as the live overworld HUD: the count reads
       * the party array itself, no +1, so it can never disagree
       * with the slots and the Lead line. */
      drawText(bottomCtx, 'Party: ' + state.party.length + '  Location: ' + state.location, 10, 88, '#8888aa');
      /* V61 B-3: the Monster Bank caption belongs to Saltquay, where
       * the bank stands, not to every map. The fallback overworld
       * draws it only when the location is Saltquay. The live
       * overworld module draws its own copy of this line
       * (overworld.js), which this gate cannot reach. */
      if (state.location === 'Saltquay') { drawText(bottomCtx, 'Monster Bank: your stored Wildlife.', 10, 104, '#8888aa'); }
      drawTextBox(bottomCtx);
    }
  };

  /* COLD OPEN PATCH: playable scripted loss battle. New Game flow
   * is now intro text, cold open battle, farewell scene, creation.
   * The battle runs before creation, so there is no trainer name,
   * no egg and no Bondkin yet. The player fights as Defender, one
   * of the defense line, Lv 5, against Maren Saltwright Lv 50 with
   * 999 HP. The battle module ends it in a scripted loss on Maren
   * third attack, whatever the player does, and reports
   * result.scriptedLoss true. Any outcome here still goes to the
   * farewell scene: the loss is scripted, never a real defeat. */
  /* MERGE (C1 + A6): startColdOpenBattle takes the optional onDone
   * callback A6's intro beat 2 passes (introStartFarewell). When the
   * battle result carries scriptedLoss true, the battle calls
   * FED13.startColdOpenFarewell(), which re-enters the intro at the
   * farewell beat. Otherwise the callback runs, or the C1 cutscene
   * farewell plays as a fallback. */
  function startColdOpenBattle(onDone) {
    setFlag('cold_open_battle');
    var foe = {
      name: 'Maren',
      displayName: 'Maren Saltwright',
      trainerName: 'Maren Saltwright',
      level: 50,
      hp: 999,
      maxHp: 999,
      isWild: false,
      scriptedLoss: { turn: 3 }
    };
    startBattle1v1(foe, function (result) {
      if (result && result.scriptedLoss) {
        setFlag('cold_open_lost');
        if (window.FED13 && typeof window.FED13.startColdOpenFarewell === 'function') {
          window.FED13.startColdOpenFarewell();
          return;
        }
      }
      if (typeof onDone === 'function') { onDone(result); return; }
      playColdOpenFarewell();
    }, {
      noOverworldReturn: true,
      environment: 'grass',
      playerName: 'Defender',
      playerWildlife: { species: 'Defender', level: 5, hp: 34, maxHp: 34, moves: ['Tackle', 'Ember'] },
      bondkin: [],
      scriptedLoss: { turn: 3 }
    });
  }

  /* COLD OPEN PATCH: farewell scene cold_open_farewell from story.js,
   * read live so the story file stays the source of truth. Falls back
   * to the same lines written out here if the story module is missing.
   * After the farewell, creation follows, one year later. */
  function playColdOpenFarewell() {
    setFlag('cold_open_lost');
    var lines = [
      'Turn 3. Maren Saltwright does not even look tired. The defense line is broken. You are the last one standing, and you cannot stand much longer.',
      'Maren Saltwright: Down. All of you, down. I did not even have to try.',
      'Maren Saltwright: I had fun, little defenders. Real fun. I will return again in one year.',
      'Maren Saltwright: But this time I will not give you a second chance at defeating me. Train. Pray. It will not matter.',
      'Maren Saltwright is gone. The sky closes behind him like a door.',
      'One year later.',
      'One year of waiting. One year of training. One year of remembering his laugh. Now your story begins.'
    ];
    var scene = null;
    try {
      if (window.FED13 && window.FED13.story && typeof window.FED13.story.getScene === 'function') {
        scene = window.FED13.story.getScene('cold_open_farewell');
      }
    } catch (e) { scene = null; }
    if (scene && scene.lines && scene.lines.length) {
      lines = scene.lines.map(function (ln) {
        var who = ln.speakerName ? ln.speakerName + ': ' : '';
        return who + (ln.text || '');
      });
    }
    /* V35: the farewell clip rides the playCutscene video path,
     * fullscreen across the whole top screen. The map stays null,
     * as before: with no video file the frame is the banner only,
     * exactly as it was. */
    var farewellVideo = (scene && scene.video) || 'assets/video/cs-cold-open-farewell.mp4';
    playCutscene('THE COLD OPEN: I WILL RETURN IN ONE YEAR', lines, 'assets/p_maren.png', null, function () {
      setScreen('creation');
    }, null, null, farewellVideo);
  }

  /* ---------- BATTLE 1v1 ---------- */
  function startBattle1v1(foe, onDone, opts) {
    /* V112 RIDING: a battle always starts on foot. */
    try { if (window.FED13 && window.FED13.overworld && typeof window.FED13.overworld.dismountRide === 'function') { window.FED13.overworld.dismountRide(); } } catch (e) {}
    if (window.FED13 && window.FED13.battle1v1 && typeof window.FED13.battle1v1.startBattle === 'function') {
      /* COLD OPEN PATCH: opts lets the cold open override the player
       * side (Defender, no Bondkin yet) and pass the scripted loss
       * through. Wild battles pass no opts and behave as before. */
      opts = opts || {};
      var lead0 = (opts.playerWildlife) || state.party[0] || { name: 'Whelp', level: 1, hp: 12, maxHp: 12 };
      var known = ['Whelp', 'Puk', 'Mandragora', 'Ghoul', 'Slime', 'Goblin', 'Maren', 'Defender', 'Wisp'];
      var foeSpecies = (foe && known.indexOf(foe.name) !== -1) ? foe.name : 'Ghoul';
      /* V115 F-115-02: a Bondkin lead is a fighter, not a Wildlife
       * name. When party[0] is a Bondkin (Aelindra, species 'Elf'),
       * the old resolution fell through the Wildlife list to
       * 'Whelp', so the 1v1 sent out Whelp's sprite and name at
       * Aelindra's HP. The Bondkin now leads as herself: her name,
       * bloodline, level, HP, moves and PP ride in
       * cfg.player.leadBondkin, and battle1v1 makes her the active
       * battler. She leaves the bench list, so she is never also
       * offered as a swap-in. A Wildlife lead is untouched. */
      var leadIsBondkin = !!(lead0 && String(lead0.kind || '').toLowerCase() === 'bondkin');
      var leadSpecies = (lead0 && known.indexOf(lead0.name) !== -1) ? lead0.name : ((lead0 && lead0.species && known.indexOf(lead0.species) !== -1) ? lead0.species : 'Whelp');
      var leadBondkin = leadIsBondkin ? { name: lead0.name, bloodline: lead0.bloodline || state.trainer.bloodline || 'Elf', level: lead0.level || 5, hp: lead0.hp, maxHp: lead0.maxHp, xp: lead0.xp, xpNext: lead0.xpNext, moves: lead0.moves, pp: lead0.pp } : null;
      var bondkin0 = null;
      for (var bi = 0; bi < state.party.length; bi++) {
        if (state.party[bi] && state.party[bi] !== lead0 && String(state.party[bi].kind || '').toLowerCase() === 'bondkin') { bondkin0 = state.party[bi]; }
      }
      var bondkinList = (opts.bondkin !== undefined) ? opts.bondkin
        /* V84 E-33: no phantom Starwarden. No party Bondkin means an
         * empty list, so the battle module routes a fainted lead to
         * the standard defeat flow instead of offering an
         * unrecruited Lv 5 Elf. */
        : (bondkin0 ? [{ name: bondkin0.name, bloodline: bondkin0.bloodline || state.trainer.bloodline || 'Elf', level: bondkin0.level || 5, hp: bondkin0.hp, maxHp: bondkin0.maxHp, xp: bondkin0.xp, xpNext: bondkin0.xpNext, moves: bondkin0.moves, pp: bondkin0.pp }] : []);
      var cfg = {
        environment: opts.environment || 'grass',
        scriptedLoss: opts.scriptedLoss || (foe && foe.scriptedLoss) || null,
        /* FAST FORWARD: forward the reset hook so Trial, Elite Four,
         * Champion, and Crown Trial callers can force 1x through
         * opts.resetSpeed or opts.battleKind. Wild battles pass
         * neither and keep the remembered speed. */
        resetSpeed: !!opts.resetSpeed,
        battleKind: opts.battleKind || null,
        player: {
          name: opts.playerName || state.trainer.name || 'Trainer',
          gender: (state.trainer.sex === 'girl') ? 'girl' : 'boy',
          /* V115 F-115-02: a Bondkin lead fights as herself, so the
           * Wildlife slot stays empty and her record rides in
           * leadBondkin instead of being recast as a Whelp. */
          wildlife: leadIsBondkin ? null : { species: leadSpecies, level: (lead0 && lead0.level) || 5, hp: lead0.hp, maxHp: lead0.maxHp, moves: lead0.moves,
            /* V77 PP FIX: pass the lead's stored PP into the battle,
             * so the battler starts from the party record instead of
             * full move PP. The Bondkin list above already passed pp;
             * the Wildlife config did not, so every battle opened the
             * lead at full PP and the write-backs wrote a full PP
             * back: wins silently refilled PP and flees reverted it. */ pp: lead0.pp },
          /* V115 F-115-02: the Bondkin lead record, null on a
           * Wildlife lead. battle1v1 makes this the active battler. */
          leadBondkin: leadBondkin,
          bondkin: bondkinList,
          /* V14 BAG WRITE-BACK: nullish checks, not ||, so a real 0
           * stays 0 for Snare Orbs and Lurefruit. V78 B12: the tonic
           * count is passed along as the persisted stock, no reset:
           * the battle opens from state.bag.potions (3 only when no
           * bag exists) and the win/flee/loss write-backs persist
           * what was spent. There is no restock source anywhere in
           * code yet; adding one needs Git-FED's call. */
          bag: { snareOrb: (state.bag && typeof state.bag.snareOrbs === 'number') ? state.bag.snareOrbs : 5, lurefruit: (state.bag && typeof state.bag.lurefruit === 'number') ? state.bag.lurefruit : 2, tonic: (state.bag && typeof state.bag.potions === 'number') ? state.bag.potions : 3 }
        },
        foe: { species: foeSpecies, displayName: (foe && foe.displayName) || null, trainerName: (foe && foe.trainerName) || null, level: (foe && foe.level) || 5, hp: foe && foe.hp, maxHp: foe && foe.maxHp, moves: foe && foe.moves, isWild: (foe && typeof foe.isWild === 'boolean') ? foe.isWild : true }
      };
      /* FIX BATCH (battle1v1 canvas): the battle now draws on the same
       * top canvas the overworld loop draws on, so stop the overworld
       * first, the same way startGridBattle does. The end callback
       * below returns to the overworld through setScreen, which
       * re-inits and restarts it. */
      try { if (window.FED13.overworld && typeof window.FED13.overworld.stop === 'function') { window.FED13.overworld.stop(); } } catch (e) {}
      /* V112 F-01 FIX: the field hint is a DOM bar, and the overworld
       * loop is stopped for the whole battle, so the render() clear
       * never runs and the last field hint froze on screen. 1v1
       * battles bypass setScreen, so its clear never fires either.
       * Clear the pill here at battle start; the overworld render
       * loop re-sets it on return to the field. */
      try { var _fh1v1 = document.getElementById('fed13-field-hint'); if (_fh1v1) { _fh1v1.textContent = ''; } } catch (e) {}
      delegatedOverworldStarted = false;
      delegatedScreen = 'battle1v1';
      currentScreen = 'battle1v1';
      /* V94 M9: 1v1 battles bypass setScreen, so refresh the pill
       * here; the overworld loop is stopped for the whole battle. */
      try {
        if (window.FED13 && window.FED13.overworld && typeof window.FED13.overworld.setLocationHeader === 'function') {
          window.FED13.overworld.setLocationHeader();
        }
      } catch (e) {}
      window.FED13.battle1v1.startBattle(cfg, function (result) {
        delegatedScreen = null;
        if (typeof onDone === 'function') { try { onDone(result); } catch (e) {} }
        /* COLD OPEN PATCH: the cold open onDone plays the farewell
         * scene, which sets its own screen. Do not return to the
         * overworld after it. */
        if (!opts.noOverworldReturn) { setScreen('overworld'); }
      });
      return;
    }
    /* V80 E-29: the legacy 1v1 fallback screen is removed. It only
     * ran when FED13.battle1v1.startBattle was missing, which cannot
     * happen: battle1v1.js loads on the same page and always defines
     * it. Its defeat line promised Saltquay while the live game
     * lands the player at the home spawn, and it never played. */
    try { console.warn('[FED13] startBattle1v1: battle1v1 module missing, no battle started'); } catch (e) {}
  }

  /* ---------- GRID BATTLE (FFTA2 style) ---------- */
  var grid = null;
  function startGridBattle(units, onDone, opts) {
    /* V112 RIDING: a battle always starts on foot. */
    try { if (window.FED13 && window.FED13.overworld && typeof window.FED13.overworld.dismountRide === 'function') { window.FED13.overworld.dismountRide(); } } catch (e) {}
    if (window.FED13 && window.FED13.grid && typeof window.FED13.grid.startGridBattle === 'function') {
      opts = opts || {};
      var bloodId = (state.trainer.bloodline || 'Elf').toLowerCase();
      var arcName = null;
      try { if (window.FED13.story && window.FED13.story.namesDraft && window.FED13.story.namesDraft.arcBondkin) { arcName = window.FED13.story.namesDraft.arcBondkin[bloodId]; } } catch (e) {}
      var starterId = 'whelp';
      if (state.party[0] && state.party[0].name) { starterId = String(state.party[0].name).toLowerCase(); }
      if (['whelp', 'puk', 'mandragora'].indexOf(starterId) === -1) { starterId = 'whelp'; }
      var gcfg = { bloodline: bloodId, starter: starterId, bondkinName: arcName || undefined, playerName: state.trainer.name || 'Trainer', map: opts.map || 'grass', firstGridBattle: true };
      /* TRIAL BATTLE 1 FIX: the trial is a grid battle with its own
       * roster (grid.js makeTrialBattleRoster), not the first grid
       * battle, so it skips the first grid script and asking scene. */
      if (opts.trialBattle) {
        gcfg.trialBattle = true;
        gcfg.trialNumber = opts.trialNumber || 1;
        if (opts.mapId) { gcfg.mapId = opts.mapId; }
        gcfg.firstGridBattle = false;
      }
      /* FAST FORWARD: forward the reset hook so Trial, Elite Four,
       * Champion, and Crown Trial callers can force 1x through
       * opts.resetSpeed or opts.battleKind. Trial Battle 1 is
       * already detected by grid.js through trialBattle. */
      if (opts.resetSpeed) { gcfg.resetSpeed = true; }
      if (opts.battleKind) { gcfg.battleKind = opts.battleKind; }
      if (units && units.length) {
        gcfg.units = units.map(function (u) {
          /* V118: a caller-supplied kind wins (roamer engagements
           * pass Wildlife for the party Wildlife and Mankind for the
           * rival clan, so the grid action menu and unit list read
           * right); the old side-derived default covers callers
           * that pass no kind. */
          /* V131 FIX 2: carry the caller-supplied bloodline and sheet
           * through. The old remap forced sheet null and dropped
           * bloodline, so an Elf Bondkin in a generic grid lost Leaf
           * Cut (grid gates it on bloodline elf) and drew as a
           * token. makeUnit already reads both; no grid change. */
          return { name: u.name, kind: u.kind || ((u.side === 'foe') ? 'Wildlife' : 'Bondkin'), bloodline: u.bloodline || null, side: (u.side === 'foe') ? 'enemy' : 'player', x: u.x, y: u.y, hp: (u.hp == null ? 30 : u.hp), maxHp: (u.maxHp == null ? (u.hp == null ? 30 : u.hp) : u.maxHp), sheet: u.sheet || null };
        });
        gcfg.firstGridBattle = false;
      }
      delegatedScreen = 'grid';
      currentScreen = 'grid';
      try { if (window.FED13.overworld && typeof window.FED13.overworld.stop === 'function') { window.FED13.overworld.stop(); } } catch (e) {}
      /* V112 F-01 FIX: same stale-pill path as 1v1 battles. The field
       * hint is a DOM bar, the overworld loop is stopped for the whole
       * grid battle, and grid battles bypass setScreen, so neither
       * the render() clear nor the setScreen clear ever fires. Clear
       * the pill here at battle start; the overworld render loop
       * re-sets it on return to the field. */
      try { var _fhGrid = document.getElementById('fed13-field-hint'); if (_fhGrid) { _fhGrid.textContent = ''; } } catch (e) {}
      /* V216 TRIAL 2 HEADER: Vexhall is not an overworld map, so the
       * location pill froze on the last town (Saltquay - Night) for
       * the whole fight. Name the dais here and clear the overworld
       * pill cache so the town name returns after the battle. */
      if (gcfg.trialBattle && gcfg.trialNumber === 2) {
        try {
          var _locGrid = document.getElementById('fed13-location');
          if (_locGrid) { _locGrid.textContent = 'Vexhall Charter Dais'; }
          if (window.FED13.overworld && window.FED13.overworld.state) { window.FED13.overworld.state._locText = null; }
        } catch (e) {}
      }
      delegatedOverworldStarted = false;
      window.FED13.grid.startGridBattle(gcfg, function (result) {
        delegatedScreen = null;
        /* First grid win plus a yes in the asking scene: the arc
         * Bondkin joins the engine party, so the party screen shows
         * one Wildlife and one Bondkin from here. A no answer leaves
         * joined false and nothing is added. Record the answer on the
         * shared state first, so the story asking scene hook can
         * respect it and never double add. TRIAL BATTLE 1 FIX: this
         * block runs only for the first grid battle. The trial runs
         * after the Bondkin already joined and plays no asking scene,
         * so its joined false must never clobber arcBondkinJoined. */
        if (gcfg.firstGridBattle) {
          state.flags = state.flags || {};
          state.flags.arcBondkinAsked = true;
          state.flags.arcBondkinJoined = !!(result && result.victory && result.joined);
          if (result && result.victory && result.joined) { addArcBondkinToParty(); }
        }
        var fromChain = storyChainBattleActive;
        storyChainBattleActive = false;
        if (typeof onDone === 'function') { try { onDone(result); } catch (e) {} }
        /* FIX BATCH B1: a battle launched from the story chain must
         * not return to the overworld here; its onDone owns the next
         * screen (the chain continues, or the dispatcher ends it). */
        if (!fromChain) { setScreen('overworld'); }
      });
      return;
    }
    /* Legacy grid fallback roster, v13: the trainer fights on the new
     * g_trainer.png sheet. V14: the party Wildlife fights on its own
     * starter sheet (ow_whelp.png / ow_puk.png / ow_mandragora.png),
     * the same starter-to-sheet table the grid module uses, not
     * g_elf.png. The grid module maps starters to their own ow_
     * sheets when the real grid roster is built. */
    /* V14: starter sheet for the fallback party Wildlife. */
    var _pwName = String((state.party[0] && state.party[0].name) || 'Whelp').toLowerCase();
    var _pwSheet = (['whelp', 'puk', 'mandragora', 'ghoul', 'slime', 'goblin'].indexOf(_pwName) !== -1) ? 'assets/ow_' + _pwName + '.png' : 'assets/ow_whelp.png';
    grid = {
      size: 8,
      units: units || [
        { name: state.trainer.name || 'Trainer', side: 'me', x: 1, y: 6, hp: 20, maxHp: 20, img: 'assets/g_trainer.png' },
        { name: (state.party[0] && state.party[0].name) || 'Whelp', side: 'me', x: 2, y: 6, hp: 12, maxHp: 12, img: _pwSheet },
        { name: 'Foe', side: 'foe', x: 5, y: 1, hp: 16, maxHp: 16, img: 'assets/g_maren.png' }
      ],
      cursor: { x: 1, y: 6 },
      sel: null, phase: 'pick', menuSel: 0,
      onDone: onDone || null, turn: 0
    };
    setScreen('grid');
  }
  function gridUnitAt(x, y) {
    for (var i = 0; i < grid.units.length; i++) {
      if (grid.units[i].x === x && grid.units[i].y === y && grid.units[i].hp > 0) { return grid.units[i]; }
    }
    return null;
  }
  screens.grid = {
    enter: function () {},
    onPress: function (a) {
      if (!grid || textBox.active) { return; }
      if (grid.phase === 'menu') {
        var items = ['Move', 'Action', 'Wait'];
        if (a === 'up') { grid.menuSel = (grid.menuSel + 2) % 3; }
        else if (a === 'down') { grid.menuSel = (grid.menuSel + 1) % 3; }
        else if (a === 'confirm') {
          if (grid.menuSel === 2) {
            showText([grid.sel.name + ' waits. The turn comes back sooner.'], null, function () { grid.phase = 'pick'; grid.sel = null; });
          } else if (grid.menuSel === 1) {
            var target = null;
            for (var i = 0; i < grid.units.length; i++) {
              var u = grid.units[i];
              if (u.side === 'foe' && u.hp > 0 && Math.abs(u.x - grid.sel.x) + Math.abs(u.y - grid.sel.y) === 1) { target = u; }
            }
            if (target) {
              var dmg = 5 + Math.floor(Math.random() * 4);
              target.hp = Math.max(0, target.hp - dmg);
              showText([grid.sel.name + ' strikes ' + target.name + ' for ' + dmg + ' damage.'], null, function () {
                grid.phase = 'pick'; grid.sel = null;
                if (grid.units.filter(function (x) { return x.side === 'foe' && x.hp > 0; }).length === 0) {
                  var cb = grid.onDone;
                  showText(['Grid battle won.'], null, function () { grid = null; if (cb) { cb(true); } setScreen('overworld'); });
                }
              });
            } else {
              showText(['No foe next to ' + grid.sel.name + '. Move first, then act.'], null, function () { grid.phase = 'menu'; });
            }
          } else { grid.phase = 'move'; }
        }
        else if (a === 'cancel') { grid.phase = 'pick'; grid.sel = null; }
        return;
      }
      if (a === 'up') { grid.cursor.y = Math.max(0, grid.cursor.y - 1); }
      else if (a === 'down') { grid.cursor.y = Math.min(7, grid.cursor.y + 1); }
      else if (a === 'left') { grid.cursor.x = Math.max(0, grid.cursor.x - 1); }
      else if (a === 'right') { grid.cursor.x = Math.min(7, grid.cursor.x + 1); }
      else if (a === 'cancel') {
        if (grid.phase === 'move') { grid.phase = 'menu'; }
        else { grid.phase = 'pick'; grid.sel = null; }
      }
      else if (a === 'confirm') {
        var u = gridUnitAt(grid.cursor.x, grid.cursor.y);
        if (grid.phase === 'pick') {
          if (u && u.side === 'me') { grid.sel = u; grid.phase = 'menu'; grid.menuSel = 0; }
          else if (u) { showText([u.name + ', foe, HP ' + u.hp + ' / ' + u.maxHp + '.'], null); }
        } else if (grid.phase === 'move') {
          var dist = Math.abs(grid.cursor.x - grid.sel.x) + Math.abs(grid.cursor.y - grid.sel.y);
          if (dist <= 3 && !gridUnitAt(grid.cursor.x, grid.cursor.y)) {
            grid.sel.x = grid.cursor.x; grid.sel.y = grid.cursor.y;
            grid.phase = 'menu';
          } else {
            showText(['Too far, or the tile is taken. Move range is 3.'], null, function () { grid.phase = 'move'; });
          }
        }
      }
    },
    update: function () { textUpdate(); },
    draw: function () {
      if (!grid) { return; }
      clearScreen(topCtx, '#2a4a2a');
      drawImageOrNull(topCtx, 'assets/grid_harbor.png', 0, 0, W, H); /* Saltquay is a harbor town; using the harbor map (the old name had no file). */
      var ox = 48, oy = 8, ts = 22;
      for (var y = 0; y < 8; y++) {
        for (var x = 0; x < 8; x++) {
          var px = ox + x * ts, py = oy + y * ts;
          topCtx.fillStyle = (x + y) % 2 === 0 ? '#5a9a4a' : '#4a8a3a';
          topCtx.fillRect(px, py, ts - 1, ts - 1);
          if (grid.sel && Math.abs(x - grid.sel.x) + Math.abs(y - grid.sel.y) <= 3 && grid.phase === 'move') {
            topCtx.fillStyle = 'rgba(60,120,255,0.55)';
            topCtx.fillRect(px, py, ts - 1, ts - 1);
          }
          if (grid.cursor.x === x && grid.cursor.y === y) {
            topCtx.strokeStyle = '#fff';
            topCtx.lineWidth = 2;
            topCtx.strokeRect(px + 1, py + 1, ts - 3, ts - 3);
          }
        }
      }
      for (var i = 0; i < grid.units.length; i++) {
        var unit = grid.units[i];
        if (unit.hp <= 0) { continue; }
        var ux = ox + unit.x * ts, uy = oy + unit.y * ts;
        drawImageOrNull(topCtx, unit.img, ux + 2, uy + 1, 18, 18);
      }
      drawText(topCtx, 'Turn order: speed decides. No fixed sides.', 6, 4, '#fff', '8px monospace');
      clearScreen(bottomCtx, '#0a0a1e');
      if (grid.phase === 'menu' && grid.sel) {
        drawText(bottomCtx, grid.sel.name + '  HP ' + grid.sel.hp + ' / ' + grid.sel.maxHp, 10, 10, '#fff');
        var items = ['Move', 'Action', 'Wait'];
        for (var j = 0; j < 3; j++) {
          var by = 36 + j * 18;
          if (j === grid.menuSel) {
            bottomCtx.fillStyle = '#e8c838';
            bottomCtx.fillRect(6, by - 2, 120, 16);
            drawText(bottomCtx, '> ' + items[j], 10, by, '#101030');
          } else { drawText(bottomCtx, '  ' + items[j], 10, by, '#fff'); }
        }
      } else {
        drawText(bottomCtx, 'D-pad: cursor  A: pick  B: cancel', 10, 10, '#fff');
        drawText(bottomCtx, 'Blue tiles: move range. Red: target.', 10, 26, '#8888aa');
        var cur = gridUnitAt(grid.cursor.x, grid.cursor.y);
        if (cur) { drawText(bottomCtx, cur.name + ' HP ' + cur.hp + ' / ' + cur.maxHp, 10, 44, '#e8c838'); }
      }
      drawTextBox(bottomCtx);
    }
  };

  /* ---------- PARTY: deploy 6, bond meter, arc Bondkin join ---------- */
  /* Deploy 6: the party holds up to 6. Early in the game the trainer
   * has one Wildlife and one Bondkin, after the first grid battle
   * asking scene in Saltquay. Slots 3 to 6 stay empty until filled.
   * Bond is 1 to 5, shown as filled boxes. A new partner starts at
   * bond 1. No bond gain rule exists yet, so the meter is display
   * only for now. It is stored on the party entry for later battles
   * to raise. Job and HP below mirror grid.js BLOODLINES, the same
   * table the first grid battle builds its Bondkin from. The Elderkin
   * portrait is p_bondkin_elderkin.png and the Elderkin arc Bondkin
   * is Halden (DRAFT FOR GIT-FED REVISION, renamed from Bram to end
   * the collision with Guildmaster Bram Hollis). */
  /* V77 STORAGE: the party is the main player plus five Bondkin plus
   * five monsters, 11 in all (Git-FED Dec 2 ~23:04 EST, revising the
   * old six Bondkin and three monsters rule). state.party holds
   * partners only, never the player, so PARTY_SIZE is the 10 partner
   * slots and the total reads 1 + partners on the Party screen. */
  var PARTY_SIZE = 10;
  var PARTY_BONDKIN_MAX = 5;
  var PARTY_WILDLIFE_MAX = 5;
  var PARTY_TOTAL_MAX = 11; /* Player + 5 Bondkin + 5 monsters. */
  var PARTY_PAGE_ROWS = 6; /* Bottom screen fits 6 party rows; the rest page. */
  var PARTY_BOND_MAX = 5;
  var BONDKIN_PARTY = {
    elf: { job: 'Starwarden', hp: 34, portrait: 'assets/p_bondkin_elf.png', sprite: 'assets/g_elf.png', moves: ['Tackle', 'Leaf Cut'], pp: { 'Tackle': 35, 'Leaf Cut': 30 } },
    puffkin: { job: 'Tinker', hp: 38, portrait: 'assets/p_bondkin_puffkin.png', sprite: 'assets/g_puffkin.png', moves: ['Tackle', 'Gust'], pp: { 'Tackle': 35, 'Gust': 35 } },
    elderkin: { job: 'Sage', hp: 42, portrait: 'assets/p_bondkin_elderkin.png', sprite: 'assets/g_elderkin.png', moves: ['Tackle', 'Ember'], pp: { 'Tackle': 35, 'Ember': 25 } },
    harefolk: { job: 'Scout', hp: 30, portrait: 'assets/p_bondkin_harefolk.png', sprite: 'assets/g_harefolk.png', moves: ['Tackle', 'Gust'], pp: { 'Tackle': 35, 'Gust': 35 } },
    drakescale: { job: 'Warrior', hp: 40, portrait: 'assets/p_bondkin_drakescale.png', sprite: 'assets/g_drakescale.png', moves: ['Tackle', 'Ember'], pp: { 'Tackle': 35, 'Ember': 25 } }
  };
  var WILDLIFE_PARTY = {
    whelp: { sprite: 'assets/b_whelp_front.png', portrait: 'assets/p_whelp.png', egg: 'assets/egg9_whelp.png' },
    puk: { sprite: 'assets/b_puk_front.png', portrait: 'assets/p_puk.png', egg: 'assets/egg9_puk.png' },
    mandragora: { sprite: 'assets/b_mandragora_front.png', portrait: 'assets/p_mandragora.png', egg: 'assets/egg9_mandragora.png' }
  };
  var ARC_BONDKIN_FALLBACK_NAMES = { elf: 'Aelindra', puffkin: 'Pip', elderkin: 'Halden', harefolk: 'Marnie', drakescale: 'Cinder' };
  function clampBond(v) {
    var n = parseInt(v, 10);
    if (isNaN(n)) { return 1; }
    if (n < 1) { return 1; }
    if (n > PARTY_BOND_MAX) { return PARTY_BOND_MAX; }
    return n;
  }
  function bloodlineByName(name) {
    var want = String(name || '').toLowerCase();
    for (var i = 0; i < BLOODLINES.length; i++) {
      if (BLOODLINES[i].name.toLowerCase() === want || BLOODLINES[i].id === want) { return BLOODLINES[i]; }
    }
    return BLOODLINES[0];
  }
  function eggByName(name) {
    var want = String(name || '').toLowerCase();
    for (var i = 0; i < EGGS.length; i++) {
      if (EGGS[i].name.toLowerCase() === want || EGGS[i].id === want) { return EGGS[i]; }
    }
    return null;
  }
  function arcBondkinName(bloodId) {
    try {
      if (window.FED13 && window.FED13.story && window.FED13.story.namesDraft && window.FED13.story.namesDraft.arcBondkin) {
        var n = window.FED13.story.namesDraft.arcBondkin[bloodId];
        if (n) { return n; }
      }
    } catch (e) {}
    return ARC_BONDKIN_FALLBACK_NAMES[bloodId] || ARC_BONDKIN_FALLBACK_NAMES.elf;
  }
  /* One normalized view per deploy slot. Accepts both party shapes in
   * the build: the engine shape (kind 'Wildlife' or 'Bondkin') and the
   * story hook shape (kind 'wildlife' or 'bondkin', no level or HP).
   * Missing fields fall back to the story facts, never to a throw. */
  function normalizePartyMember(p) {
    if (!p) { return null; }
    var kind = String(p.kind || '').toLowerCase() === 'bondkin' ? 'Bondkin' : 'Wildlife';
    var bond = clampBond(p.bond);
    if (kind === 'Bondkin') {
      var blood = bloodlineByName(p.bloodline || p.bloodlineId || state.trainer.bloodline || 'Elf');
      var table = BONDKIN_PARTY[blood.id] || BONDKIN_PARTY.elf;
      var hp = p.maxHp || p.hp || table.hp;
      /* V78 C15: pass the party entry's moves and PP through, falling
       * back to the BONDKIN_PARTY table. The old record carried
       * neither, so any path rebuilding a battler from a normalized
       * slot lost the bloodline move PP (Aelindra's Leaf Cut 30/30
       * included). Grid spells are untouched: grid Leaf Cut stays
       * 8 MP by design, this is the 1v1 PP only. */
      var normMoves = (p.moves && p.moves.slice) ? p.moves.slice() : ((table.moves || ['Tackle']).slice());
      var normPp = p.pp ? JSON.parse(JSON.stringify(p.pp))
        : (table.pp ? JSON.parse(JSON.stringify(table.pp)) : { 'Tackle': 35 });
      return {
        kind: 'Bondkin', name: p.name || arcBondkinName(blood.id),
        bloodline: blood.name, bloodlineId: blood.id,
        job: p.job || table.job, totem: p.totem || blood.totem,
        level: p.level || 5, hp: (p.hp == null ? hp : p.hp), maxHp: hp,
        type: null, codex: null, bond: bond,
        moves: normMoves, pp: normPp,
        portrait: p.portrait || table.portrait, sprite: p.sprite || table.sprite,
        dead: !!p.dead, permanentDeath: !!p.permanentDeath,
        jobId: p.jobId || null, secondaryJobId: p.secondaryJobId || null,
        reactionSkillId: p.reactionSkillId || null, supportSkillId: p.supportSkillId || null, comboSkillId: p.comboSkillId || null,
        equipped: p.equipped || null, skillProgress: p.skillProgress || null,
        earnedTitles: p.earnedTitles || null, equippedTitle: p.equippedTitle || null, titleCounters: p.titleCounters || null
      };
    }
    var egg = eggByName(p.name || p.id);
    var art = WILDLIFE_PARTY[String(p.id || p.name || '').toLowerCase()] || (egg ? WILDLIFE_PARTY[egg.id] : null) || WILDLIFE_PARTY.whelp;
    var maxHp = p.maxHp || p.hp || 12;
    /* V35-FIXA item 7: an unhatched egg shows its egg art on the
     * party screen, never the hatched Wildlife front. Before, the
     * pre-hatch entry had no img, so this fell through to the
     * hatched front sprite and the egg looked already hatched. */
    var slotSprite = p.egg ? art.egg : (p.sprite || art.sprite);
    /* V20 U13: the Codex number is canonical per species (Whelp
     * 002, Puk 104, Mandragora 029 in every table: STARTER_DEFS,
     * EGGS, grid, overworld, story). A party entry carrying a
     * stale number (a staged entry once showed "Codex 1" for
     * Whelp) must never win over the table: the egg table's
     * number is used for a known species, the stored number
     * only for a species with no table entry. */
    return {
      kind: 'Wildlife', name: p.name || (egg ? egg.name : 'Whelp'),
      bloodline: null, bloodlineId: null, job: null, totem: null,
      level: p.level || 1, hp: (p.hp == null ? maxHp : p.hp), maxHp: maxHp,
      type: p.type || (egg ? egg.type : 'Fire'),
      codex: egg ? egg.codex : (p.codex || '002'), bond: bond,
      portrait: p.portrait || art.portrait, sprite: slotSprite,
      dead: !!p.dead, permanentDeath: !!p.permanentDeath
    };
  }
  function getPartySlots() {
    var slots = [];
    for (var i = 0; i < PARTY_SIZE; i++) {
      var m = normalizePartyMember(state.party[i]);
      if (m) { m.slot = i + 1; m.empty = false; slots.push(m); }
      else { slots.push({ slot: i + 1, empty: true, kind: null, name: 'Empty', level: 0, hp: 0, maxHp: 0, type: null, codex: null, bloodline: null, job: null, totem: null, bond: 0, portrait: null, sprite: null }); }
    }
    return slots;
  }
  /* V77 STORAGE: party join caps. A Wildlife join past the cap goes
   * to the Monster Bank roster instead (catches already bank; the
   * hatch uses the same route). A Bondkin join past the cap does not
   * happen, because the bank holds Wildlife only. Battle deploy
   * logic is untouched: deploy stays 6, and bankSyncParty still
   * rebuilds the party from the deploy team. */
  function partyCountByKind(kind) {
    var n = 0;
    for (var i = 0; i < state.party.length; i++) {
      var p = state.party[i];
      if (p && String(p.kind || '').toLowerCase() === String(kind || '').toLowerCase()) { n++; }
    }
    return n;
  }
  function partyCanAdd(kind) {
    var k = String(kind || '').toLowerCase();
    if (k === 'bondkin' && partyCountByKind('bondkin') >= PARTY_BONDKIN_MAX) { return false; }
    if (k === 'wildlife' && partyCountByKind('wildlife') >= PARTY_WILDLIFE_MAX) { return false; }
    if (state.party.length >= PARTY_BONDKIN_MAX + PARTY_WILDLIFE_MAX) { return false; }
    return true;
  }
  function partyAddPartner(member) {
    var kind = String((member && member.kind) || '').toLowerCase();
    if (partyCanAdd(kind)) { state.party.push(member); return 'party'; }
    if (kind === 'wildlife') {
      var banked = bankAddCaught(member.name, member.level || 1, null);
      if (banked && banked.ok) { return 'bank'; }
    }
    return 'full';
  }
  /* The asking scene answer, in engine state. Called when the first
   * grid battle ends won with joined true. Adds the arc Bondkin once.
   * Returns true when a Bondkin was added, false when one is already
   * in the party or the bloodline cannot be resolved. */
  function addArcBondkinToParty() {
    for (var i = 0; i < state.party.length; i++) {
      if (state.party[i] && String(state.party[i].kind || '').toLowerCase() === 'bondkin') { return false; }
    }
    /* V77 STORAGE: five Bondkin at most in the party. */
    if (!partyCanAdd('Bondkin')) { return false; }
    var blood = bloodlineByName(state.trainer.bloodline || 'Elf');
    var table = BONDKIN_PARTY[blood.id] || BONDKIN_PARTY.elf;
    /* V23: the party record carries the Bondkin's moves and PP, so
     * the battle sees the stored values. Elf carries Leaf Cut at
     * 30/30 PP (battle1v1 MOVES table); other bloodlines fall back
     * to Tackle only and makeBondkinBattler fills the bloodline
     * move PP from its own table. */
    state.party.push({
      kind: 'Bondkin', name: arcBondkinName(blood.id),
      bloodline: blood.name, bloodlineId: blood.id,
      job: table.job, totem: blood.totem,
      level: 5, hp: table.hp, maxHp: table.hp, bond: 1,
      moves: (table.moves || ['Tackle']).slice(),
      pp: table.pp ? JSON.parse(JSON.stringify(table.pp)) : { 'Tackle': 35 },
      portrait: table.portrait, sprite: table.sprite
    });
    setFlag('arc_bondkin_joined');
    saveGame();
    return true;
  }
  function drawBondMeter(ctx, x, y, bond) {
    drawText(ctx, 'Bond', x, y, '#c8c8e8', '9px monospace');
    for (var i = 0; i < PARTY_BOND_MAX; i++) {
      var bx = x + 34 + i * 12;
      if (i < bond) {
        ctx.fillStyle = '#e8c838';
        ctx.fillRect(bx, y, 9, 9);
      } else {
        ctx.fillStyle = '#0a0a1e';
        ctx.fillRect(bx, y, 9, 9);
        ctx.strokeStyle = '#555577';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx + 0.5, y + 0.5, 8, 8);
      }
    }
    drawText(ctx, bond + ' / ' + PARTY_BOND_MAX, x + 34 + PARTY_BOND_MAX * 12 + 4, y, '#c8c8e8', '9px monospace');
  }
  function drawPartyImageOrInitial(ctx, path, x, y, w, h, initial, fill) {
    if (path && drawImageOrNull(ctx, path, x, y, w, h)) {
      drawPortraitFrame(ctx, x, y, w, h);
      return true;
    }
    drawPortraitFrame(ctx, x, y, w, h);
    return false;
  }
  /* ---------- GRIMOIRE: wiki and contact book ---------- */
  function guideFormDef() {
    var f = state.trainer.guideForm || '';
    for (var i = 0; i < GUIDE_FORMS.length; i++) {
      if (GUIDE_FORMS[i].name === f) { return GUIDE_FORMS[i]; }
    }
    return null;
  }
  function guideGrimoireDef() {
    var g = state.trainer.guideGrimoire || '';
    for (var i = 0; i < GUIDE_GRIMOIRES.length; i++) {
      if (GUIDE_GRIMOIRES[i].name === g) { return GUIDE_GRIMOIRES[i]; }
    }
    return null;
  }
  function guideSummary() {
    var f = guideFormDef();
    var g = guideGrimoireDef();
    if (!f && !g) { return 'No guide picked yet'; }
    return (f ? f.name + ' ' + f.guide : 'No form') + ', ' + (g ? g.name : 'No Grimoire');
  }
  function starterWildlife() {
    for (var i = 0; i < state.party.length; i++) {
      if (state.party[i] && state.party[i].kind === 'Wildlife') { return state.party[i]; }
    }
    return null;
  }
  function arcBondkin() {
    for (var i = 0; i < state.party.length; i++) {
      if (state.party[i] && state.party[i].kind === 'Bondkin') { return state.party[i]; }
    }
    return null;
  }
  function bloodlineDef() {
    var name = state.trainer.bloodline || 'Elf';
    for (var i = 0; i < BLOODLINES.length; i++) {
      if (BLOODLINES[i].name === name) { return BLOODLINES[i]; }
    }
    return BLOODLINES[0];
  }
  /* One entry per Grimoire page: starter Wildlife, arc Bondkin, guide,
   * contacts. Each entry has a title, a short sub line, and detail lines
   * for the top screen. */
  function grimoireEntries() {
    var entries = [];
    var w = starterWildlife();
    var wdef = STARTER_DEFS[(w && String(w.name).toLowerCase()) || 'whelp'] || STARTER_DEFS.whelp;
    entries.push({
      id: 'wildlife',
      title: 'Starter Wildlife: ' + (w ? w.name : wdef.name),
      /* V20 U13: the Grimoire shows the canonical table number
       * (Whelp 002), never a stale stored number on the entry. */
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
    var blood = bloodlineDef();
    var arcName = ARC_BONDKIN_NAMES[blood.id] || blood.totem;
    var joined = arcBondkin();
    entries.push({
      id: 'bondkin',
      title: 'Arc Bondkin: ' + arcName,
      sub: 'Bloodline #' + blood.num + ' ' + blood.name + '  Totem Spirit ' + blood.totem,
      lines: [
        arcName + ', arc Bondkin of the ' + blood.name + ' bloodline, #' + blood.num + '.',
        'Totem Spirit: ' + blood.totem + '. ' + blood.desc,
        'Trait: ' + blood.trait + ' Reward: ' + blood.reward + '.',
        joined ? 'Status: Joined your party. Fights beside your Wildlife.' : 'Status: Not yet joined. Meet in Saltquay.',
        'Bondkin ask to join. Trainers never hunt them.',
        'First grid battle: the arc Bondkin lends a hand beside the hatched Wildlife.'
      ]
    });
    var f = guideFormDef();
    var g = guideGrimoireDef();
    entries.push({
      id: 'guide',
      title: 'Guide: ' + (f ? f.name + ' ' + f.guide : 'No guide picked yet'),
      sub: 'Grimoire: ' + (g ? g.name : 'Not picked yet'),
      lines: [
        f ? 'Guide form: ' + f.name + '. Your guide is a ' + f.guide + '.' : 'Guide form: not picked yet. Sword gives a fairy, Staff gives a mystical orb, Shield gives the Grimoire itself.',
        g ? 'Guide Grimoire: ' + g.name + '. Voice: ' + g.voice : 'Guide Grimoire: not picked yet. Muse, Grok, the Wisp, or the Chronicler.',
        'The Grimoire is the in-game wiki and contact book.',
        'It does two jobs only: the wiki and the contacts.',
        'All four Grimoires give the same answers. Only the voice differs.',
        'Switch Grimoires at any Puffkin shop for 500 Crests. Contacts and notes carry over.'
      ]
    });
    var contacts = [];
    if (state.contacts && state.contacts.length) {
      state.contacts.forEach(function (c) {
        contacts.push(typeof c === 'string' ? c : (c.name || String(c)));
      });
    }
    if (joined) { contacts.push(arcName + ' (' + blood.name + ' Bondkin, joined)'); }
    /* V51 TICK: read-only world tick status in the Grimoire. */
    (function () {
      var tk = (typeof ensureTick === 'function') ? ensureTick() : null;
      var day = tk ? (tk.worldDay || 1) : 1;
      var when = 'Next tick at 03:00 Eastern.';
      try {
        if (window.FED13 && window.FED13.tick) { when = window.FED13.tick.nextTickLabel() + ' (03:00 Eastern).'; }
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
      /* V149: contacts are trainer names only, so the count says
       * so. The guide and the arc Bondkin listed on other pages are
       * not contacts and never made this number wrong, it just read
       * that way beside their names. */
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
    /* V81 E-14: sixth entry, Arts and Crafts, sourced facts only.
     * Same text as the overworld Grimoire entry: the picked Craft
     * Grimoire, the Lattice/Shards rule, the AP scale, the Lost Arts
     * note, and "No Arts learned yet." No Arts or Crafts names are
     * invented here. */
    (function () {
      var picked = null;
      var pickName = (state.trainer && state.trainer.grimoire) || '';
      GRIMOIRES.forEach(function (g) { if (g.name === pickName) picked = g; });
      entries.push({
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
      });
    })();
    /* V208 FED DISTRICT: Git-FED canon Dec 16, 2026. FED is the
     * Federal Entertainment District in Saltquay. FED-XIV is the
     * place on Earth slowly corrupted by the 13. No services,
     * prices, or mechanics invented. Same text in overworld. */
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
     * air are the boat hull types. Same text in overworld fallback. */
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
    /* V84 E-31: Cutscenes section. Same text as the overworld
     * Grimoire entry: one entry for the whole section, with the
     * seen clips attached for the sub-list. The clips live in a
     * sub-list because 18 clip rows cannot fit the bottom screen. */
    (function () {
      var seenClips = [];
      try {
        if (window.FED13 && window.FED13.story && typeof window.FED13.story.seenCutscenes === 'function') {
          seenClips = window.FED13.story.seenCutscenes(state) || [];
        }
      } catch (e) { seenClips = []; }
      /* No total claimed: branch-exclusive clips make the full
       * log unattainable in one run. */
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
    })();
    return entries;
  }

  /* ---------- PARTY ---------- */
  var partySel = 0;

  /* V213 JOBS DRAFT: 72 jobs, equip teaching items, AP mastery, titles. */
  var jobsSel=0;
  var jobsBondkinIdx=0;
  function jobsBondkinList(){return (state.party||[]).filter(function(m){return String(m.kind||'').toLowerCase()==='bondkin';});}
  function jobsBondkin(){var list=jobsBondkinList();if(!list.length)return null;jobsBondkinIdx=((jobsBondkinIdx%list.length)+list.length)%list.length;return list[jobsBondkinIdx];}
  /* V216 JOBS VISIBILITY (Git-FED Dec 16): unseen jobs stay hidden.
   * A fresh Bondkin sees Tier 1 jobs for its own bloodline only.
   * Tier 2 is revealed greyed with its requirement once this
   * Bondkin has mastered a first A skill, Tier 3 once a Tier 2 job
   * is unlocked, Tier 4 once a Tier 3 job is unlocked. A job any
   * party Bondkin has unlocked is also revealed. Revealed is not
   * earned: J.unlocked still checks this character personally. */
  function jobsRequirement(job){
    if(job.tier===2)return 'Master 2 A skills in one job';
    if(job.tier===3)return 'Master 2 A skills in 2 jobs';
    if(job.tier===4)return 'Master 3 A skills in a Tier 3 job';
    return '';
  }
  function jobsVisibleList(m){
    var J=window.FED13.jobs;if(!J)return [];
    var party=jobsBondkinList();
    function anyUnlocked(job){return party.some(function(p){return J.unlocked(p,job);});}
    function masteredCount(mm){if(!mm)return 0;var prog=mm.skillProgress||{};var n=0;
      J.data.items.forEach(function(it){if(it.type==='A'&&(prog[it.skill]||0)>=it.ap)n++;});return n;}
    var reveal2=m&&masteredCount(m)>=1;
    var reveal3=m&&J.data.jobs.some(function(j){return j.tier===2&&J.unlocked(m,j);});
    var reveal4=m&&J.data.jobs.some(function(j){return j.tier===3&&J.unlocked(m,j);});
    return J.data.jobs.filter(function(job){
      if(m&&job.bloodlines.indexOf(m.bloodline||'')<0)return false;
      if(job.tier===1)return true;
      if(m&&J.unlocked(m,job))return true;
      if(anyUnlocked(job))return true;
      if(job.tier===2)return !!reveal2;
      if(job.tier===3)return !!reveal3;
      if(job.tier===4)return !!reveal4;
      return false;
    }).sort(function(a,b){return a.tier-b.tier||a.name.localeCompare(b.name);});
  }
  screens.jobs={
    enter:function(data){screens.jobs._returnTo=(data&&data.returnTo)||'menu';jobsSel=0;jobsBondkinIdx=0;},
    onPress:function(a){if(textBox.active)return;var J=window.FED13.jobs;if(!J){setScreen('menu');return;}
      var m=jobsBondkin();var list=jobsVisibleList(m);
      if(!list.length)list=[J.data.jobs[0]];
      jobsSel=Math.max(0,Math.min(jobsSel,list.length-1));
      if(a==='up')jobsSel=(jobsSel+list.length-1)%list.length;
      else if(a==='down')jobsSel=(jobsSel+1)%list.length;
      else if(a==='left')jobsSel=(jobsSel+list.length-10)%list.length;
      else if(a==='right')jobsSel=(jobsSel+10)%list.length;
      else if(a==='menu'){var bl=jobsBondkinList();if(bl.length>1){jobsBondkinIdx=(jobsBondkinIdx+1)%bl.length;jobsSel=0;}else setScreen(screens.jobs._returnTo||'menu');}
      else if(a==='cancel')setScreen(screens.jobs._returnTo||'menu');
      else if(a==='confirm'){var job=list[jobsSel];
        if(!m){showText(['No Bondkin in the party yet. Jobs are Bondkin only.']);return;}
        J.ensure(m);
        if(!J.unlocked(m,job)){showText([job.name+' is locked for '+(m.name||'this Bondkin')+'.',jobsRequirement(job)+'.']);return;}
        m.jobId=job.name;J.equipJobItems(m);saveGame();
        showText([m.name+' is now a '+job.name+'.','Teaching items equipped. Win battles to earn AP and master skills forever.']);}
      else if(a==='start'){if(m){var learned=J.awardAP(m,100);saveGame();showText(['Training AP +100 to worn skills.'].concat(learned.length?['Mastered: '+learned.join(', ')]:[]));}}
    },
    update:function(){textUpdate();},
    draw:function(){var J=window.FED13.jobs;var m=jobsBondkin();
      /* V214 FFTA job card, V216 visible-jobs list. Navy panel,
       * gold border, parchment teaching-item cards, AP bars. */
      var list=J?jobsVisibleList(m):[];
      drawTopBanner(topCtx,'JOBS',m?(m.name+' - '+list.length+' known jobs'):'No Bondkin yet');
      clearScreen(bottomCtx,'#0a0a1e');
      if(!J){drawText(bottomCtx,'Jobs data missing.',10,20,'#fff');drawTextBox(bottomCtx);return;}
      if(!list.length){drawText(bottomCtx,'No jobs known yet.',10,20,'#fff');drawTextBox(bottomCtx);return;}
      jobsSel=Math.max(0,Math.min(jobsSel,list.length-1));
      var start=Math.max(0,Math.min(jobsSel-4,Math.max(0,list.length-10)));
      var sel=list[jobsSel];var its=J.itemsForJob(sel.name);
      var prog=(m&&m.skillProgress)||{};
      function trunc(s,n){s=String(s||'');return s.length>n?s.slice(0,n-1)+'.':s;}
      /* V219: shrink-to-fit by measured width so long skill and item
       * names read whole instead of char-count truncation. Skill
       * parentheticals (the job name repeated) drop for display. */
      function fitDraw(ctx,s,x,y,color,maxW,px,bold){
        s=String(s||'').replace(/\s*\([^)]*\)\s*$/,'');
        var size=px;
        ctx.font=(bold?'bold ':'')+size+'px monospace';
        while(size>6&&ctx.measureText(s).width>maxW){size--;ctx.font=(bold?'bold ':'')+size+'px monospace';}
        while(s.length>1&&ctx.measureText(s).width>maxW){s=s.slice(0,-2)+'.';}
        drawText(ctx,s,x,y,color,(bold?'bold ':'')+size+'px monospace');}
      topCtx.fillStyle='#0b0b20';topCtx.fillRect(6,44,W-12,142);
      topCtx.strokeStyle='#e8c838';topCtx.lineWidth=1;topCtx.strokeRect(6.5,44.5,W-13,141);
      drawText(topCtx,trunc(sel.name,20),12,50,'#e8c838','bold 13px monospace');
      topCtx.fillStyle='#d9a441';topCtx.fillRect(W-62,48,50,14);
      drawText(topCtx,'TIER '+sel.tier,W-56,51,'#20242a','bold 9px monospace');
      var selUn=m&&J.unlocked(m,sel);var selEq=m&&m.jobId===sel.name;
      var mastered=0;its.forEach(function(it){if((prog[it.skill]||0)>=it.ap)mastered++;});
      drawText(topCtx,selEq?'EQUIPPED':(selUn?'UNLOCKED':'LOCKED'),12,66,selEq?'#9ad86a':(selUn?'#8ab4f8':'#ff8a7a'),'bold 8px monospace');
      drawText(topCtx,'Mastered '+mastered+'/6',76,66,'#ffe98a','8px monospace');
      if(sel.exclusive)drawText(topCtx,'EXCLUSIVE',150,66,'#d9a441','bold 8px monospace');
      drawText(topCtx,selUn?trunc(sel.bloodlines.join(', '),52):trunc(jobsRequirement(sel),52),12,76,selUn?'#c8c8e8':'#ffb0a0','8px monospace');
      topCtx.fillStyle='#d9a441';topCtx.fillRect(12,86,W-24,1);
      its.forEach(function(it,i){var y=90+i*16;var cur=Math.min(it.ap,prog[it.skill]||0);
        var done=cur>=it.ap;var worn=m&&m.equipped&&m.equipped[it.slot]===it.name;
        topCtx.fillStyle=done?'#e6d9a8':'#f2e8c8';topCtx.fillRect(10,y,W-20,14);
        topCtx.fillStyle=worn?'#3f7a5a':'#8a6d1f';topCtx.fillRect(10,y,14,14);
        drawText(topCtx,it.slot.charAt(0),14,y+3,'#ffffff','bold 8px monospace');
        fitDraw(topCtx,it.name,27,y+3,'#20242a',82,8,true);
        fitDraw(topCtx,it.skill,112,y+3,'#5d6d7e',60,8,false);
        topCtx.fillStyle='#cbbd93';topCtx.fillRect(174,y+4,28,6);
        topCtx.fillStyle=done?'#d9a441':'#3f7a5a';topCtx.fillRect(176,y+4,Math.round(28*cur/it.ap),6);
        drawText(topCtx,(done?'*':'')+cur+'/'+it.ap,205,y+3,'#20242a','8px monospace');});
      bottomCtx.fillStyle='#0b0b20';bottomCtx.fillRect(4,4,W-16,164);
      bottomCtx.strokeStyle='#d9a441';bottomCtx.lineWidth=1;bottomCtx.strokeRect(4.5,4.5,W-17,163);
      /* V219: no "Elf Elf" dup when name equals bloodline, cap width. */
      drawText(bottomCtx,m?trunc(m.name+((m.bloodline&&m.bloodline!==m.name)?' '+m.bloodline:'')+' job: '+(m.jobId||'none')+' title: '+(m.equippedTitle||'none'),43):'No Bondkin yet',10,8,'#ffe98a','9px monospace');
      for(var i=0;i<10;i++){var job=list[start+i];if(!job)break;var un=m&&J.unlocked(m,job);
        var isSel=(start+i)===jobsSel;var y2=24+i*14;
        if(isSel){bottomCtx.fillStyle='#e8c838';bottomCtx.fillRect(6,y2-2,W-22,13);}
        drawText(bottomCtx,(isSel?'> ':'  ')+trunc(job.name,21)+(m&&m.jobId===job.name?' *':''),10,y2,isSel?'#20242a':(un?'#ffffff':'#777799'),'10px monospace');
        /* V219: right-align the tier tag so "T3 EX locked" stays
         * inside the panel instead of running under the scrollbar. */
        var tag='T'+job.tier+(job.exclusive?' EX':'')+(un?'':' locked');
        bottomCtx.font='9px monospace';
        drawText(bottomCtx,tag,W-18-bottomCtx.measureText(tag).width,y2,isSel?'#20242a':(un?'#c8c8e8':'#777799'),'9px monospace');} /* V225 tag right edge inside the gold highlight (was W-14, dark text past highlight read clipped) */
      bottomCtx.fillStyle='#3a3a5a';bottomCtx.fillRect(W-8,24,3,140);
      bottomCtx.fillStyle='#e8c838';bottomCtx.fillRect(W-8,24+Math.round(126*jobsSel/Math.max(1,list.length-1)),3,14);
      if(list.length<10){
        /* V219 fill, V221 tiered by row count: the pinned y=150
         * line collided at 7-9 known jobs (Mastered overprinted
         * More at 8, Next spilled over the panel border). Fill
         * anchors to the 14px row grid and drops lines as space
         * shortens; nothing draws at y>=164. Label names the
         * Tier 2 unlock requirement, which is what the text is. */
        var masteredA=0;J.data.items.forEach(function(it){if(it.type==='A'&&(prog[it.skill]||0)>=it.ap)masteredA++;});
        if(list.length<=6){
          var infoY=24+list.length*14+14;
          drawText(bottomCtx,'Mastered A skills: '+masteredA,10,infoY,'#c8c8e8','9px monospace');
          drawText(bottomCtx,'Tier 2 unlock: '+jobsRequirement({tier:2}),10,infoY+16,'#8888aa','8px monospace');
          drawText(bottomCtx,'More jobs reveal as A skills master.',10,150,'#8888aa','8px monospace');
        }else if(list.length<=8){
          drawText(bottomCtx,'Mastered A skills: '+masteredA,10,136,'#c8c8e8','9px monospace');
          drawText(bottomCtx,'Tier 2 unlock: '+jobsRequirement({tier:2}),10,150,'#8888aa','8px monospace');
        }else{
          drawText(bottomCtx,'Mastered A skills: '+masteredA,10,150,'#c8c8e8','9px monospace');
        }}
      drawBottomHint(bottomCtx,'A equip  START AP  X Bondkin  B back');
      /* V216: the textbox was never drawn on this screen, so equip
       * and locked messages were invisible while input waited. */
      drawTextBox(bottomCtx);}
  };
  screens.party = {
    enter: function (data) {
      screens.party._returnTo = (data && data.returnTo) || 'overworld';
      partySel = 0;
    },
    onPress: function (a) {
      if (a === 'up' || a === 'left') { partySel = (partySel + PARTY_SIZE - 1) % PARTY_SIZE; }
      else if (a === 'down' || a === 'right') { partySel = (partySel + 1) % PARTY_SIZE; }
      else if (a === 'cancel' || a === 'confirm' || a === 'menu') { setScreen(screens.party._returnTo || 'overworld'); }
    },
    update: function () { textUpdate(); },
    draw: function () {
      var slots = getPartySlots();
      var sel = slots[partySel] || slots[0];
      var filled = 0;
      for (var fi = 0; fi < slots.length; fi++) { if (!slots[fi].empty) { filled++; } }
      /* Filled partner slots only: the player is not a member count. */
      var partyMembersLabel = (filled === 0) ? 'No members' : (filled === 1) ? '1 member' : filled + ' members';
      drawBannerOverBg(topCtx, 'assets/ov3_party_bg.png', 'PARTY', partyMembersLabel);
      /* PARTY-FIX: the detail text used to sit straight on the ring
       * art, so rings hid "Whelp", struck through "Codex 002", cut
       * the Bond line at the left, and the bottom lines ran off the
       * screen edge. The whole detail block now sits on one solid
       * dark panel, clear of the rings, with the bottom lines moved
       * up and the footer set smaller so it fits in full. */
      topCtx.fillStyle = '#0b0b20';
      topCtx.fillRect(6, 46, W - 12, 140);
      topCtx.strokeStyle = '#e8c838';
      topCtx.lineWidth = 1;
      topCtx.strokeRect(6.5, 46.5, W - 13, 139);
      if (sel.empty) {
        drawPartyImageOrInitial(topCtx, null, 12, 52, 56, 56, '?', '#14142a');
        drawText(topCtx, 'Slot ' + sel.slot + ': Empty', 76, 54, '#ffffff', '12px monospace');
        drawText(topCtx, 'No partner here yet.', 76, 72, '#c8c8e8');
        drawText(topCtx, 'Catch Wildlife or meet a', 76, 88, '#c8c8e8');
        drawText(topCtx, 'Bondkin to fill this slot.', 76, 104, '#c8c8e8');
      } else if (sel.kind === 'Wildlife') {
        drawPartyImageOrInitial(topCtx, sel.sprite, 12, 52, 56, 56, sel.name.charAt(0), '#3a2a1a');
        /* V149 IDENTITY INK: party name and kind line carry the
         * identity color (Wildlife green here, Bondkin blue below). */
        drawText(topCtx, sel.name, 76, 54, '#9ad86a', 'bold 12px monospace');
        drawText(topCtx, 'Lv ' + sel.level + '  ' + sel.type, 76, 72, '#e8c838');
        drawText(topCtx, 'Wildlife  Codex ' + sel.codex, 76, 88, '#9ad86a');
        drawText(topCtx, 'HP ' + sel.hp + ' / ' + sel.maxHp, 76, 104, '#ffffff', '9px monospace');
        drawHpBar(topCtx, 76, 118, 120, sel.hp, sel.maxHp);
        /* V47 FAINTED: a 0 HP member used to show only an empty grey
         * bar, which reads as "no HP" rather than "fainted". A
         * fainted member gets the word in red beside its bar, plus
         * a red outline on the bar itself. */
        if (sel.hp <= 0) {
          topCtx.strokeStyle = '#ff5a4a';
          topCtx.lineWidth = 1;
          topCtx.strokeRect(75.5, 117.5, 121, 7);
          drawText(topCtx, 'FAINTED', 200, 118, '#ff5a4a', 'bold 9px monospace');
        }
        drawBondMeter(topCtx, 12, 134, sel.bond);
        drawText(topCtx, 'Hatched from an egg. Your first partner.', 12, 150, '#8888aa', '9px monospace');
      } else {
        drawPartyImageOrInitial(topCtx, sel.portrait, 12, 52, 56, 56, sel.name.charAt(0), '#1a2a3a');
        drawText(topCtx, sel.name, 76, 54, '#8ab4f8', 'bold 12px monospace');
        drawText(topCtx, sel.bloodline + '  ' + sel.job, 76, 72, '#e8c838');
        drawText(topCtx, 'Bondkin  Lv ' + sel.level, 76, 88, '#8ab4f8');
        drawText(topCtx, 'Totem: ' + sel.totem, 76, 104, '#c8c8e8', '9px monospace');
        drawText(topCtx, 'HP ' + sel.hp + ' / ' + sel.maxHp, 12, 120, '#ffffff', '9px monospace');
        drawHpBar(topCtx, 76, 118, 120, sel.hp, sel.maxHp);
        /* V47 FAINTED: same marker as the Wildlife branch, beside
         * the same bar, so a fainted Bondkin reads as fainted too. */
        if (sel.hp <= 0) {
          topCtx.strokeStyle = '#ff5a4a';
          topCtx.lineWidth = 1;
          topCtx.strokeRect(75.5, 117.5, 121, 7);
          drawText(topCtx, 'FAINTED', 200, 118, '#ff5a4a', 'bold 9px monospace');
        }
        drawBondMeter(topCtx, 12, 134, sel.bond);
        drawText(topCtx, 'Asked to join after the first grid battle.', 12, 150, '#8888aa', '9px monospace');
      }
      /* Footer at 8px, not 9px: at 9px the 46 chars run 248px wide
       * and spill past the right edge from x12; at 8px it is 221px
       * and fits inside the panel with room to spare. */
      drawText(topCtx, 'Bondkin ask to join. Trainers never hunt them.', 12, 166, '#8888aa', '8px monospace');
      drawScreenBg(bottomCtx, 'assets/ov3_party_bg.png');
      /* The count is the filled partner slots, from the same label
       * as the top header. */
      /* V132 FIXES (item 11): the page count came from PARTY_SIZE
       * (10 slots), so one member showed Page 1 / 2. It now comes
       * from the filled slots, so one member shows Page 1 / 1.
       * The cursor still roams all 10 slots, so paging behaviour
       * when the party grows past 6 is unchanged. */
      var partyPages = Math.max(1, Math.ceil(filled / PARTY_PAGE_ROWS));
      var partyPage = Math.min(Math.floor(partySel / PARTY_PAGE_ROWS) + 1, partyPages);
      /* V135 FIXES: the header read "PARTY, 1 member" with a stray
       * comma after PARTY. The comma is dropped; the count and the
       * page count are unchanged. */
      drawText(bottomCtx, 'PARTY ' + partyMembersLabel + '   Page ' + partyPage + ' / ' + partyPages, 10, 8, '#e8c838', '12px monospace');
      /* V77 STORAGE: 10 partner slots, 6 rows fit the bottom screen,
       * so the list pages. The window follows the selected slot. */
      var partyWin = Math.floor(partySel / PARTY_PAGE_ROWS) * PARTY_PAGE_ROWS;
      for (var i = partyWin; i < Math.min(slots.length, partyWin + PARTY_PAGE_ROWS); i++) {
        var s = slots[i];
        /* Two lines per slot at a 25 px pitch: name and level on
         * line one, kind and HP on line two, so every member shows
         * portrait or sprite, name, kind, level, and HP. Line two
         * sits at y+13, not y+12, so the 10px line one and the 9px
         * line two no longer touch, and the Bondkin kind drops the
         * job ("Bondkin Elf Starwarden" ran into the HP label), so
         * the kind and the HP label keep a clear gap. */
        var y = 24 + (i - partyWin) * 25;
        var rowInk = i === partySel ? '#101030' : '#ffffff';
        var rowGold = i === partySel ? '#101030' : '#e8c838';
        /* V16 IDENTITY COLORS: the kind line on each party row reads
         * in the kind's identity color (Wildlife green, Bondkin blue)
         * instead of gold for both kinds. On the selected row the
         * gold field needs a dark shade of the same color so it
         * still reads. Names and HP keep their selection colors. */
        /* V149: darker identity shades on the selected gold row
         * (the old green on gold read low contrast), full identity
         * ink on the dark rows, and the member name itself carries
         * the same color in both states. */
        var rowKind = (s.kind === 'Wildlife')
          ? (i === partySel ? '#0d3d12' : '#9ad86a')
          : (i === partySel ? '#0d2a5e' : '#8ab4f8');
        var rowNameInk = rowKind;
        /* BUBBLE-FIX: slot rows are drawn procedurally now, no slot
         * art with its circular portrait well at the left. Sharp DS
         * rows: dark navy field, gold border on the selected row,
         * navy border on the rest. The portrait at the left is a
         * square, framed by drawPortraitFrame.
         * V139 PARTY-DASHES: the row field is 25px tall, the full
         * row pitch, not 24. At 24 a 1px gap sat between rows and
         * the busy party backdrop showed through it as gold dashes
         * at every row boundary. */
        bottomCtx.fillStyle = (i === partySel) ? '#e8c838' : '#0b0b20';
        bottomCtx.fillRect(6, y - 2, W - 12, 25);
        bottomCtx.strokeStyle = (i === partySel) ? '#20242a' : '#3a3a5a';
        bottomCtx.lineWidth = 1;
        bottomCtx.strokeRect(6.5, y - 1.5, W - 13, 23);
        /* PARTY-FIX 2: paint a flat field behind the text columns
         * (x62 to the right edge, the square portrait at the left
         * sits on the row field): solid gold for the selected row so
         * the dark text reads, solid dark for the rest so the white
         * and gold text reads. */
        bottomCtx.fillStyle = (i === partySel) ? '#e8c838' : '#0b0b20';
        bottomCtx.fillRect(62, y - 2, W - 68, 25);
        /* V47 FAINTED: a 0 HP row used to show only "HP 0/36" with
         * no marker. A fainted member gets a red bar at the row's
         * left edge, and the kind line on line two becomes the red
         * FAINTED word, so the chip reads as fainted at a glance. */
        var rowFainted = !s.empty && s.hp <= 0;
        if (rowFainted) {
          bottomCtx.fillStyle = '#e83838';
          bottomCtx.fillRect(6, y - 2, 4, 24);
        }
        if (s.empty) {
          drawPartyImageOrInitial(bottomCtx, null, 27, y + 1, 16, 16, '', '#14142a');
          drawText(bottomCtx, 'Slot ' + s.slot + '  Empty', 66, y + 2, i === partySel ? '#101030' : '#8888aa');
          /* V148 D7: empty rows carry the same second line filled
           * rows do, restating the top detail panel, so they read
           * as open slots instead of placeholder frames. */
          drawText(bottomCtx, 'Open for a new partner.', 66, y + 13, i === partySel ? '#101030' : '#5a5a7a', '9px monospace');
        } else if (s.kind === 'Wildlife') {
          drawPartyImageOrInitial(bottomCtx, s.sprite, 27, y + 1, 16, 16, s.name.charAt(0), '#3a2a1a');
          drawText(bottomCtx, 'Slot ' + s.slot + '  ', 66, y + 2, rowInk);
          bottomCtx.font = '10px monospace';
          drawText(bottomCtx, s.name, 66 + bottomCtx.measureText('Slot ' + s.slot + '  ').width, y + 2, rowNameInk, 'bold 10px monospace');
          drawText(bottomCtx, 'Lv ' + s.level, 196, y + 2, rowInk, '9px monospace');
          /* PARTY-FIX 3 (v10, v20 U1): a long type ran into the HP label at
           * x196. Puk is canonically "Flying and Dragon", so its row
           * read "Wildlife Flying and Dra[n]20/20". The old fix dropped
           * whole words from the end until it cleared x192, which
           * silently cut "Dragon". The egg screen wraps the type on
           * " and " into two lines, but a slot row is 25px tall with
           * no room for a second kind line (it would collide with
           * the next row's name), so the slot list keeps the full
           * type on one line and fits it instead: the kind is drawn
           * at 9px, stepping down to 8px then 7px until the whole
           * "Wildlife Flying and Dragon" clears x192. No word is
           * ever dropped. */
          bottomCtx.font = '9px monospace';
          var wKind = 'Wildlife  ' + (s.type || '');
          var wKindPx = 9;
          while (wKindPx > 7 && 66 + bottomCtx.measureText(wKind).width > 192) {
            wKindPx -= 1;
            bottomCtx.font = wKindPx + 'px monospace';
          }
          if (rowFainted) { drawText(bottomCtx, 'FAINTED', 66, y + 13, (i === partySel) ? '#a82820' : '#ff5a4a', 'bold 9px monospace'); }
          else { drawText(bottomCtx, wKind, 66, y + 13, rowKind, ((i === partySel) ? 'bold ' : '') + wKindPx + 'px monospace'); }
          drawText(bottomCtx, 'HP ' + s.hp + '/' + s.maxHp, 196, y + 13, rowGold, '9px monospace');
        } else {
          drawPartyImageOrInitial(bottomCtx, s.portrait, 27, y + 1, 16, 16, s.name.charAt(0), '#1a2a3a');
          drawText(bottomCtx, 'Slot ' + s.slot + '  ', 66, y + 2, rowInk);
          bottomCtx.font = '10px monospace';
          drawText(bottomCtx, s.name, 66 + bottomCtx.measureText('Slot ' + s.slot + '  ').width, y + 2, rowNameInk, 'bold 10px monospace');
          drawText(bottomCtx, 'Lv ' + s.level, 196, y + 2, rowInk, '9px monospace');
          if (rowFainted) { drawText(bottomCtx, 'FAINTED', 66, y + 13, (i === partySel) ? '#a82820' : '#ff5a4a', 'bold 9px monospace'); }
          else { drawText(bottomCtx, 'Bondkin  ' + s.bloodline, 66, y + 13, rowKind, ((i === partySel) ? 'bold ' : '') + '9px monospace'); }
          drawText(bottomCtx, 'HP ' + s.hp + '/' + s.maxHp, 196, y + 13, rowGold, '9px monospace');
        }
      }
      drawBottomHint(bottomCtx, 'D-pad: pick slot  A or B: back');
      drawTextBox(bottomCtx);
    }
  };

  /* Thousands separators for Cr amounts, so the bank wallet reads
   * 1,000,000 Cr the same way the pause menu shows it. */
  function fmtCr(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  /* ---------- MONSTER BANK (Saltquay main branch, Broker Voss) ----------
   * Design source: new-game.md, Selling Wildlife at The Monster Bank.
   * Roster holds up to 500 Wildlife. Deploy team holds 6. Broker Voss
   * buys Wildlife at the Saltquay main branch, and his licensed agents
   * staff every other branch and post under his name, same rules.
   * Daily cap is 3 sales, reset each new day. A sold Wildlife is gone
   * forever: no buyback, no buyback window, no reclaim, no return.
   * Every sale needs a two step confirm showing name, rarity, Stage,
   * level, variant, fusion status, and the exact sale price in Cr.
   * Price = (base by rarity x Stage multiplier + level x 10 Cr)
   *          x variant multiplier x fusion multiplier, rounded down.
   * Base at Stage 1: Uncommon 150, Rare 400, Epic 900, Legendary 2500,
   * Mythic 6000, Common 0 and never sold. Stage: x1, x1.5, x2.
   * Variant: Standard x1, Hollow x2, Echo x2.5. Fused: x3.
   * Never sold: starters, story Wildlife, Common Wildlife, Wildlife
   * in the middle of evolution or fusion. Wildlife on the deploy team
   * must come off the team before it can be sold. At least 1 Wildlife
   * must stay in the roster. A sale that would pass the wallet cap of
   * 1,000,000 Cr is blocked. Bondkin are never sold here. The bank is
   * the Monster Bank, never Wild Bank.
   * Portraits and sheets: Broker Voss portrait assets/p_voss.png,
   * overworld sheet assets/ow_voss.png. Both exist in build/assets.
   * State lives on state.monsterBank so it saves with the game. Old
   * saves without it get it built on first open by ensureMonsterBank.
   */
  var BANK_ROSTER_MAX = 500;
  var BANK_PAGE_SIZE = 24; /* One grid page: 4 columns x 6 rows. 500 slots page over 21 pages. */
  var BANK_DEPLOY_MAX = 6;
  var BANK_SELL_CAP = 3;
  var BANK_BASE_CR = { Common: 0, Uncommon: 150, Rare: 400, Epic: 900, Legendary: 2500, Mythic: 6000 };
  var BANK_STAGE_MULT = { 1: 1, 2: 1.5, 3: 2 };
  var BANK_VARIANT_MULT = { Standard: 1, Hollow: 2, Echo: 2.5 };
  var BANK_FUSED_MULT = 3;
  /* Real rarity by species, from the 19 wild spawns in overworld.js
   * WILD_DEFS (gatehollow 2, road 8, cragfall 4, saltquay 5) and their
   * kind: enemy is a common field enemy, wild is a common battlable
   * Wildlife, rare is a rare visible Wildlife, friendly is the one
   * rare friendly Wisp, never caught and never battled.
   * Slime Common (3 spawns), Goblin Common (4 spawns), Ghoul
   * Uncommon (3 spawns, Lv 5 to 6 field enemy), Whelp Uncommon
   * (4 spawns, wild), Puk Rare (2 spawns, kind rare), Mandragora
   * Rare (2 spawns, kind rare), Wisp Rare (1 spawn, friendly).
   * Tiers and Stage 1 base values are the design values in
   * new-game.md: Uncommon 150, Rare 400, Epic 900, Legendary 2500,
   * Mythic 6000 Cr. No wild spawn in the build is Epic or higher,
   * so those tiers stay available for later Wildlife and fusions.
   * The table wins over a stored default for a known wild species;
   * a species outside the table keeps its own rarity (fusions get
   * a new name and their own rarity tier). */
  var BANK_RARITY_BY_SPECIES = {
    Slime: 'Common', Goblin: 'Common', Ghoul: 'Uncommon',
    Whelp: 'Uncommon', Puk: 'Rare', Mandragora: 'Rare', Wisp: 'Rare'
  };
  function bankRarityFor(species) {
    return BANK_RARITY_BY_SPECIES[species] || 'Uncommon';
  }
  /* V73 CODEX GAP: every catchable wild species now has a number.
   * Ghoul 013 and Wisp 043 are canonical from the story narration
   * (story.js: the road Ghoul line says Codex 013, the Wisp line
   * says Codex 043). Slime and Goblin have no canonical number
   * anywhere in the code, drive-study, or design docs, and the
   * known numbers are sparse (002, 013, 029, 043, 104) with no
   * discernible ordering scheme, so they take the next free
   * numbers after the highest known, Slime 105 and Goblin 106.
   * The table is the single source: bankAddCaught, the roster
   * correction loop, and the bank detail lines all read it. */
  var BANK_CODEX_BY_SPECIES = { Whelp: '002', Ghoul: '013', Mandragora: '029', Wisp: '043', Puk: '104', Slime: '105', Goblin: '106' };

  function bankTodayStr() {
    var d = new Date();
    var m = d.getMonth() + 1;
    var day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
  }
  function bankIsWildlife(p) {
    return !!p && String(p.kind || '').toLowerCase() === 'wildlife';
  }
  function bankIsBondkin(p) {
    return !!p && String(p.kind || '').toLowerCase() === 'bondkin';
  }
  /* V51 TICK: build state.tick with defaults when missing. Old saves
   * have no tick record; the accessor builds it, never assumes it. */
  function ensureTick() {
    if (!state.tick || typeof state.tick !== 'object') {
      state.tick = { worldDay: 1, lastTickAt: '', nextTickAt: 0, lastReport: [], playerId: '',
        submitted: [], resources: { food: 5, water: 5, wood: 0, stone: 0, hunger: 80, thirst: 80, stamina: 100, weakened: false },
        lastAppliedDay: 0 };
    }
    if (!state.tick.resources) {
      state.tick.resources = { food: 5, water: 5, wood: 0, stone: 0, hunger: 80, thirst: 80, stamina: 100, weakened: false };
    }
    if (!Array.isArray(state.tick.submitted)) { state.tick.submitted = []; }
    if (!Array.isArray(state.tick.lastReport)) { state.tick.lastReport = []; }
    return state.tick;
  }
  function ensureMonsterBank() {
    if (!state.monsterBank) {
      state.monsterBank = { roster: [], deployedIds: [], soldToday: 0, soldDay: bankTodayStr(), soldNames: [], nextId: 1 };
    }
    var bank = state.monsterBank;
    if (bank.soldDay !== bankTodayStr()) {
      bank.soldDay = bankTodayStr();
      bank.soldToday = 0;
    }
    /* Correct any roster entry stored under the old placeholder
     * default, so the Monster Bank displays the real rarity for
     * every stored Wildlife. Known wild species take the table
     * value; any other species keeps its own rarity. */
    for (var ri = 0; ri < bank.roster.length; ri++) {
      var knownRarity = BANK_RARITY_BY_SPECIES[bank.roster[ri].name];
      if (knownRarity) { bank.roster[ri].rarity = knownRarity; }
      /* V20 U13: same correction for the Codex number. A roster
       * entry stored with a stale number (Whelp once showed
       * "No. 1") takes the canonical table number (Whelp 002,
       * Puk 104, Mandragora 029, Ghoul 013, Wisp 043, Slime 105,
       * Goblin 106), so party, egg preview and bank always agree.
       * Species with no table number keep their own. */
      var knownCodex = BANK_CODEX_BY_SPECIES[bank.roster[ri].name];
      if (knownCodex) { bank.roster[ri].codex = knownCodex; }
    }
    /* Migrate Wildlife already in the party into the roster. The first
     * Wildlife in party order is the starter from the hatched egg. */
    var firstWildlife = true;
    for (var i = 0; i < state.party.length; i++) {
      var p = state.party[i];
      if (!bankIsWildlife(p)) { continue; }
      var found = null;
      for (var j = 0; j < bank.roster.length; j++) {
        if (bank.roster[j].id === p._bankId) { found = bank.roster[j]; }
      }
      if (!found) {
        var entry = {
          id: 'bk_' + (bank.nextId++),
          kind: 'Wildlife',
          name: p.name || 'Wildlife',
          /* V20 U13: the canonical table number wins over a stale
           * number on the party entry (a staged Whelp once
           * carried codex 1). See the correction loop above. */
          codex: BANK_CODEX_BY_SPECIES[p.name] || p.codex || '',
          type: p.type || '',
          level: p.level || 1,
          hp: (p.hp == null ? 12 : p.hp),
          maxHp: p.maxHp || 12,
          rarity: BANK_RARITY_BY_SPECIES[p.name] || p.rarity || 'Uncommon',
          stage: p.stage || 1,
          variant: p.variant || 'Standard',
          fused: !!p.fused,
          starter: firstWildlife || !!p.egg,
          story: firstWildlife || !!p.story || !!p.egg,
          evolving: false,
          fusing: false
        };
        p._bankId = entry.id;
        entry._bankId = entry.id;
        bank.roster.push(entry);
        found = entry;
        /* Only a newly migrated Wildlife joins the deploy team. A
         * Wildlife already in the roster keeps its deploy state, so
         * removing one from the team is never undone by a later sync. */
        if (bank.deployedIds.indexOf(found.id) === -1 && bank.deployedIds.length < BANK_DEPLOY_MAX) {
          bank.deployedIds.push(found.id);
        }
      }
      firstWildlife = false;
    }
    /* V20 U13: second correction pass, after the migration above.
     * A roster entry created by the migration itself must also
     * carry the canonical number, not a stale number from the
     * party entry it was built from. */
    for (var ci = 0; ci < bank.roster.length; ci++) {
      var fixCodex = BANK_CODEX_BY_SPECIES[bank.roster[ci].name];
      if (fixCodex) { bank.roster[ci].codex = fixCodex; }
    }
    return bank;
  }
  function bankRoster() { return ensureMonsterBank().roster; }
  function bankDeployed() {
    var bank = ensureMonsterBank();
    var out = [];
    for (var i = 0; i < bank.deployedIds.length; i++) {
      var w = bankWildlifeById(bank.deployedIds[i]);
      if (w) { out.push(w); }
    }
    return out;
  }
  function bankWildlifeById(id) {
    var roster = ensureMonsterBank().roster;
    for (var i = 0; i < roster.length; i++) {
      if (roster[i].id === id) { return roster[i]; }
    }
    return null;
  }
  function bankPrice(w) {
    if (!w) { return 0; }
    var base = BANK_BASE_CR[w.rarity] || 0;
    if (!base) { return 0; }
    var stageMult = BANK_STAGE_MULT[w.stage] || 1;
    var variantMult = BANK_VARIANT_MULT[w.variant] || 1;
    var fusedMult = w.fused ? BANK_FUSED_MULT : 1;
    var level = (typeof w.level === 'number') ? w.level : 1;
    return Math.floor((base * stageMult + level * 10) * variantMult * fusedMult);
  }
  /* Returns a block reason string, or null when the sale can start. */
  function bankSellBlock(w) {
    var bank = ensureMonsterBank();
    if (!w) { return 'No Wildlife picked.'; }
    if (bank.deployedIds.indexOf(w.id) !== -1) { return 'Remove it from the deploy team of 6 first.'; }
    if (w.starter || w.story) { return 'Starters and story Wildlife are never sold.'; }
    if (w.evolving || w.fusing) { return 'It must finish evolving or fusing first.'; }
    if (!w.rarity || w.rarity === 'Common') { return 'Broker Voss does not buy Common Wildlife.'; }
    if (bank.roster.length <= 1) { return 'At least 1 Wildlife must stay in the roster.'; }
    if (bank.soldToday >= BANK_SELL_CAP) { return 'Daily cap reached. Broker Voss buys 3 Wildlife a day.'; }
    var price = bankPrice(w);
    if (state.wallet.cr + price > WALLET_CAP) { return 'The sale would pass the wallet cap of 1,000,000 Cr. Spend Crests first.'; }
    return null;
  }
  function bankSyncParty() {
    var bank = ensureMonsterBank();
    /* syncPlayerProfile takes the starter name from party[0]. Keep the
     * real starter name when the deploy order changes, so removing the
     * starter from the team never renames the starter. */
    var starterName = null;
    for (var s = 0; s < bank.roster.length; s++) {
      if (bank.roster[s].starter) { starterName = bank.roster[s].name; }
    }
    var bondkin = [];
    for (var i = 0; i < state.party.length; i++) {
      if (bankIsBondkin(state.party[i])) { bondkin.push(state.party[i]); }
    }
    state.party = bankDeployed().concat(bondkin);
    syncPlayerProfile();
    if (starterName && state.player) { state.player.starterWildlife = starterName; }
  }
  function bankToggleDeploy(id) {
    var bank = ensureMonsterBank();
    var w = bankWildlifeById(id);
    if (!w) { return 'No Wildlife in that slot.'; }
    var at = bank.deployedIds.indexOf(id);
    if (at !== -1) {
      bank.deployedIds.splice(at, 1);
      bankSyncParty();
      saveGame();
      return w.name + ' leaves the deploy team. It waits in the roster.';
    }
    if (bank.deployedIds.length >= BANK_DEPLOY_MAX) {
      return 'The deploy team is full at 6. Remove one first.';
    }
    bank.deployedIds.push(id);
    bankSyncParty();
    saveGame();
    return w.name + ' joins the deploy team. Deploy: ' + bank.deployedIds.length + ' / 6.';
  }
  /* Caught Wildlife goes to the Monster Bank roster, never straight
   * onto the deploy team. Returns ok plus the new roster count. */
  function bankAddCaught(species, level, token) {
    var bank = ensureMonsterBank();
    // V74 ITEM 7 (bank guard): a catch event must bank exactly once.
    // The v73 chain report showed a roster of 3 after what looked
    // like one catch; forensics proved two separate battles, each
    // banked once, but nothing in this function stops the same catch
    // event from banking twice if its callback fires twice. A token
    // is the battle the catch came from ('battle:<id>'), stored on
    // the bank object; a repeat token returns the existing entry
    // without pushing. Dedupe is by token only, never by species and
    // level, so a second legitimate catch of the same Wildlife at
    // the same level still banks.
    if (token) {
      if (!bank._catchTokens) { bank._catchTokens = {}; }
      if (bank._catchTokens[token]) {
        var dupEntry = null;
        var di;
        for (di = 0; di < bank.roster.length; di++) {
          if (bank.roster[di].id === bank._catchTokens[token]) { dupEntry = bank.roster[di]; break; }
        }
        return { ok: true, entry: dupEntry, rosterCount: bank.roster.length, duplicate: true };
      }
    }
    if (bank.roster.length >= BANK_ROSTER_MAX) {
      return { ok: false, message: 'The Monster Bank roster is full at 500 Wildlife.', rosterCount: bank.roster.length };
    }
    var entry = {
      id: 'bk_' + (bank.nextId++),
      kind: 'Wildlife',
      name: species || 'Wildlife',
      codex: BANK_CODEX_BY_SPECIES[species] || '',
      type: '',
      level: level || 1,
      hp: 12 + (level || 1),
      maxHp: 12 + (level || 1),
      rarity: bankRarityFor(species),
      stage: 1,
      variant: 'Standard',
      fused: false,
      starter: false,
      story: false,
      evolving: false,
      fusing: false
    };
    entry._bankId = entry.id;
    bank.roster.push(entry);
    if (token) {
      if (!bank._catchTokens) { bank._catchTokens = {}; }
      bank._catchTokens[token] = entry.id;
    }
    saveGame();
    return { ok: true, entry: entry, rosterCount: bank.roster.length };
  }
  /* Runs only after both confirms. Re-checks every block at sale time. */
  function bankSellComplete(id) {
    var bank = ensureMonsterBank();
    var w = bankWildlifeById(id);
    var block = bankSellBlock(w);
    if (block) { return { ok: false, reason: block }; }
    var price = bankPrice(w);
    var name = w.name;
    bank.roster = bank.roster.filter(function (r) { return r.id !== id; });
    var at = bank.deployedIds.indexOf(id);
    if (at !== -1) { bank.deployedIds.splice(at, 1); }
    bank.soldToday += 1;
    bank.soldNames.push(name);
    addCr(price);
    bankSyncParty();
    saveGame();
    return { ok: true, name: name, price: price, cr: state.wallet.cr, soldToday: bank.soldToday };
  }
  var monsterBankApi = {
    ROSTER_MAX: BANK_ROSTER_MAX,
    DEPLOY_MAX: BANK_DEPLOY_MAX,
    SELL_CAP: BANK_SELL_CAP,
    WALLET_CAP: WALLET_CAP,
    ITEM_MAX: ITEM_MAX, /* V77 STORAGE: 1,098 per item type. */
    PARTY_TOTAL_MAX: PARTY_TOTAL_MAX, /* V77 STORAGE: player + 5 Bondkin + 5 monsters. */
    ensure: ensureMonsterBank,
    rarityFor: bankRarityFor,
    roster: bankRoster,
    deployed: bankDeployed,
    price: bankPrice,
    canSell: bankSellBlock,
    addCaught: bankAddCaught,
    toggleDeploy: bankToggleDeploy,
    syncParty: bankSyncParty,
    sell: bankSellComplete
  };

  /* ---------- MONSTER BANK SCREEN (DS style, two screens) ---------- */
  var bankPhase = 'counter'; /* counter, roster, deploy, sell, sellConfirm1, sellConfirm2, rarity */
  var bankSel = 0;
  var bankCursor = 0;        /* roster slot 0 to 499 */
  var bankPage = 0;          /* grid page 0 to 20, follows the cursor */
  var bankSellId = null;
  var bankReturnTo = 'overworld';
  var BANK_COUNTER_ITEMS = ['View Roster', 'Deploy Team', 'Sell Wildlife', 'Rarity Prices', 'Leave'];

  function bankShortName(name) {
    return String(name || '').slice(0, 5);
  }
  function bankSlotAt(slot) {
    var roster = ensureMonsterBank().roster;
    return roster[slot] || null;
  }
  function bankIsDeployed(id) {
    return ensureMonsterBank().deployedIds.indexOf(id) !== -1;
  }
  function bankPageCount() { return Math.ceil(BANK_ROSTER_MAX / BANK_PAGE_SIZE); }
  function bankDrawGrid() {
    var bank = ensureMonsterBank();
    /* BANK-FIX v8: 4 columns of 60px at 8px, so full names fit. The
     * old 6x40 grid sliced names to 5 chars (Gobli, Mandr). Longest
     * roster name is Mandragora, 10 chars, 11 with the deploy star.
     * V77 STORAGE: 500 slots are 125 rows, far past the top screen,
     * so the grid draws one page of 24 (6 rows) and the page follows
     * the cursor. The last page holds 20 slots. */
    var x0 = 4, y0 = 48, cw = 60, ch = 15, gap = 2, cols = 4;
    var pageStart = bankPage * BANK_PAGE_SIZE;
    var pageEnd = Math.min(BANK_ROSTER_MAX, pageStart + BANK_PAGE_SIZE);
    for (var slot = pageStart; slot < pageEnd; slot++) {
      /* V77 STORAGE: column and row are page-relative, so page 2
       * starts at the top of the grid again instead of 6 rows down. */
      var col = (slot - pageStart) % cols, row = Math.floor((slot - pageStart) / cols);
      var x = x0 + col * (cw + gap), y = y0 + row * (ch + gap);
      var w = bankSlotAt(slot);
      if (!w) { topCtx.fillStyle = '#30304a'; }
      else if (bankIsDeployed(w.id)) { topCtx.fillStyle = '#2a6a3a'; }
      else { topCtx.fillStyle = '#e8e8f0'; }
      topCtx.fillRect(x, y, cw, ch);
      if (slot === bankCursor) {
        topCtx.strokeStyle = '#e8c838';
        topCtx.lineWidth = 2;
        topCtx.strokeRect(x + 1, y + 1, cw - 2, ch - 2);
      }
      if (w) {
        var label = w.name + (bankIsDeployed(w.id) ? '*' : '');
        drawText(topCtx, label, x + 3, y + 3, bankIsDeployed(w.id) ? '#ffffff' : '#101030', '8px monospace');
      } else {
        drawText(topCtx, '-', x + 27, y + 3, '#8888aa', '8px monospace');
      }
    }
    /* BANK-FIX v8: both info lines sit on one dark strip, drawn
     * BEFORE the text. The old code drew the first line bare on the
     * bright gold seal, then put the strip under only the second
     * line, so the first line washed out. The first line is set at
     * 8px so the full Roster / Deploy / Sold counts fit the width. */
    topCtx.fillStyle = 'rgba(5,5,15,0.85)';
    topCtx.fillRect(6, 150, W - 12, 28);
    drawText(topCtx, 'Roster ' + bank.roster.length + ' / 500   Deploy ' + bank.deployedIds.length + ' / 6   Sold today ' + bank.soldToday + ' / 3', 6, 152, '#c8c8e8', '8px monospace');
    drawText(topCtx, '* = deploy team. Gold box = cursor. Page ' + (bankPage + 1) + ' / ' + bankPageCount() + '.', 6, 166, '#c8c8e8', '8px monospace');
  }
  function bankDetailLines(w) {
    if (!w) { return ['Empty slot.', 'Catch Wildlife with a Snare Orb', 'to fill the roster.']; }
    var block = bankSellBlock(w);
    /* V20 U13: the bank shows the canonical table number for a
     * known species (Whelp 002), never a stale stored number. */
    var showCodex = BANK_CODEX_BY_SPECIES[w.name] || w.codex;
    var lines = [
      w.name + (showCodex ? '  No. ' + showCodex : '') + '  Lv ' + (w.level || 1),
      'Rarity: ' + (w.rarity || 'Uncommon') + '  Stage ' + (w.stage || 1) + '  ' + (w.variant || 'Standard') + (w.fused ? '  Fused' : ''),
      'HP ' + (w.hp || 1) + ' / ' + (w.maxHp || 1) + '  ' + (w.type || ''),
      'Deployed: ' + (bankIsDeployed(w.id) ? 'yes, on the team of 6' : 'no, resting in the roster'),
      'Sale price: ' + bankPrice(w) + ' Cr'
    ];
    if (w.starter || w.story) { lines.push('Never sold: starter or story Wildlife.'); }
    else if (block) { lines.push('Cannot sell: ' + block); }
    else { lines.push('Sellable. Pick Sell Wildlife to sell it.'); }
    return lines;
  }
  function bankDrawDetail(lines) {
    drawScreenBg(bottomCtx, 'assets/ov3_bank_bg.png');
    /* BANK-FIX v8: wrap every detail line to the bottom screen width
     * with the drawn font, so long lines like the Cannot-sell wallet
     * cap line wrap inside the screen instead of running off the
     * right edge. First line stays gold. */
    bottomCtx.font = '10px monospace';
    var y = 12;
    for (var i = 0; i < lines.length; i++) {
      var sub = wrapLines(bottomCtx, lines[i], W - 20);
      for (var j = 0; j < sub.length; j++) {
        drawText(bottomCtx, sub[j], 10, y, (i === 0 && j === 0) ? '#e8c838' : '#fff');
        y += 15;
      }
    }
  }

  screens.monsterBank = {
    enter: function (data) {
      bankReturnTo = (data && data.returnTo) || 'overworld';
      ensureMonsterBank();
      bankPhase = 'counter';
      bankSel = 0;
      bankCursor = 0;
      bankPage = 0;
      bankSellId = null;
    },
    onPress: function (a) {
      if (textBox.active) { return; }
      var bank = ensureMonsterBank();
      if (bankPhase === 'counter') {
        if (a === 'up') { bankSel = (bankSel + BANK_COUNTER_ITEMS.length - 1) % BANK_COUNTER_ITEMS.length; }
        else if (a === 'down') { bankSel = (bankSel + 1) % BANK_COUNTER_ITEMS.length; }
        else if (a === 'cancel') { setScreen(bankReturnTo); }
        else if (a === 'confirm') {
          if (bankSel === 0) { bankPhase = 'roster'; }
          else if (bankSel === 1) { bankPhase = 'deploy'; }
          else if (bankSel === 2) { bankPhase = 'sell'; }
          else if (bankSel === 3) { bankPhase = 'rarity'; }
          else { setScreen(bankReturnTo); }
        }
        return;
      }
      if (bankPhase === 'rarity') {
        if (a === 'cancel') { bankPhase = 'counter'; }
        return;
      }
      if (bankPhase === 'roster' || bankPhase === 'deploy' || bankPhase === 'sell') {
        if (a === 'cancel') { bankPhase = 'counter'; return; }
        if (a === 'left') { bankCursor = (bankCursor + BANK_ROSTER_MAX - 1) % BANK_ROSTER_MAX; bankPage = Math.floor(bankCursor / BANK_PAGE_SIZE); return; }
        if (a === 'right') { bankCursor = (bankCursor + 1) % BANK_ROSTER_MAX; bankPage = Math.floor(bankCursor / BANK_PAGE_SIZE); return; }
        if (a === 'up') { bankCursor = (bankCursor + BANK_ROSTER_MAX - 4) % BANK_ROSTER_MAX; bankPage = Math.floor(bankCursor / BANK_PAGE_SIZE); return; }
        if (a === 'down') { bankCursor = (bankCursor + 4) % BANK_ROSTER_MAX; bankPage = Math.floor(bankCursor / BANK_PAGE_SIZE); return; }
        if (a === 'confirm') {
          var w = bankSlotAt(bankCursor);
          if (bankPhase === 'roster') {
            if (!w) { showText(['Empty slot. Catch Wildlife with a Snare Orb to fill the roster.'], null); }
            return;
          }
          if (bankPhase === 'deploy') {
            if (!w) { showText(['Empty slot. Nothing to deploy here.'], null); return; }
            showText([bankToggleDeploy(w.id)], null);
            return;
          }
          if (bankPhase === 'sell') {
            if (!w) { showText(['Empty slot. Nothing to sell here.'], null); return; }
            var block = bankSellBlock(w);
            if (block) { showText(['Cannot sell ' + w.name + '. ' + block], null); return; }
            bankSellId = w.id;
            bankPhase = 'sellConfirm1';
            return;
          }
        }
        return;
      }
      if (bankPhase === 'sellConfirm1') {
        if (a === 'cancel') { bankPhase = 'sell'; bankSellId = null; return; }
        if (a === 'confirm') { bankPhase = 'sellConfirm2'; return; }
        return;
      }
      if (bankPhase === 'sellConfirm2') {
        if (a === 'cancel') { bankPhase = 'sell'; bankSellId = null; return; }
        if (a === 'confirm') {
          var res = bankSellComplete(bankSellId);
          bankSellId = null;
          if (!res.ok) {
            showText(['Sale stopped. ' + res.reason], null, function () { bankPhase = 'sell'; });
            return;
          }
          showText([
            'Sold ' + res.name + ' for ' + res.price + ' Cr.',
            'Wallet: ' + res.cr + ' Cr. Sold today: ' + res.soldToday + ' / 3.',
            res.name + ' is gone forever. No buyback.'
          ], null, function () { bankPhase = 'sell'; });
          return;
        }
        return;
      }
    },
    update: function () { textUpdate(); },
    draw: function () {
      var bank = ensureMonsterBank();
      if (bankPhase === 'counter') {
        drawBannerOverBg(topCtx, 'assets/ov3_bank_bg.png', 'MONSTER BANK', 'Saltquay main branch. Broker Voss.');
        drawImageOrNull(topCtx, 'assets/p_voss.png', 10, 52, 48, 48);
        drawPortraitFrame(topCtx, 10, 52, 48, 48);
        /* V55 BANK-FIX: the four info lines sat at a 16 px pitch
         * (y56/72/88/104) on a 0.85-alpha strip, so the Wallet line
         * at y104 ran its glyph bottoms (to y114) under the warning
         * panel top at y112, and the gold seal ghosted through the
         * translucent strip behind all four lines on phone. Lines
         * now run at a 14 px pitch (y52/66/80/94, glyph bottoms to
         * y104) on a solid '#05050f' strip with a gold edge, the
         * same pattern as the warning panel below, which stays at
         * y112. Strip runs y48 to y108, so the Wallet line clears
         * both the strip edge and the panel. */
        drawBox(topCtx, 62, 48, W - 68, 60, '#05050f', '#e8c838');
        drawText(topCtx, 'Broker Voss, licensed buyer.', 66, 52, '#fff');
        drawText(topCtx, 'Roster ' + bank.roster.length + ' / 500. Deploy ' + bank.deployedIds.length + ' / 6.', 66, 66, '#fff', '9px monospace');
        drawText(topCtx, 'Sold today ' + bank.soldToday + ' / 3.', 66, 80, '#fff');
        drawText(topCtx, 'Wallet ' + fmtCr(state.wallet.cr) + ' Cr.', 66, 94, '#fff');
        /* BANK-FIX v54: the 0.85 alpha strip let the bright gold seal
         * bleed through behind these two lines, so the gold line read
         * muddy on desktop and phone. The strip is now a solid opaque
         * panel with a gold edge (same pattern as the counter menu
         * panel below), the grey line is white like the four info
         * lines above it, and the gold line is pale gold. */
        drawBox(topCtx, 6, 112, W - 12, 32, '#05050f', '#e8c838');
        drawText(topCtx, 'Same roster at every branch and post.', 10, 116, '#ffffff');
        drawText(topCtx, 'A sold Wildlife is gone forever.', 10, 130, '#ffe98a');
        drawScreenBg(bottomCtx, 'assets/ov3_bank_bg.png');
        /* Counter strip art behind the counter menu list. */
        drawImageOrNull(bottomCtx, 'assets/ov3_bank_counter.png', 0, 12, W, 64);
        /* BANK-FIX v6: the menu items sat bare on the counter art.
         * They now sit on a dark panel with a gold edge. Five items
         * run y20 to y76, so the panel runs y14 to y90. */
        drawBox(bottomCtx, 6, 14, W - 12, 76, 'rgba(5,5,15,0.85)', '#e8c838');
        drawMenuList(bottomCtx, '', BANK_COUNTER_ITEMS, bankSel, 20, false);
        drawBottomHint(bottomCtx, 'A: pick  B: leave');
        drawTextBox(bottomCtx);
        return;
      }
      if (bankPhase === 'roster') {
        drawBannerOverBg(topCtx, 'assets/ov3_bank_bg.png', 'MONSTER BANK ROSTER', 'Saltquay main branch. Broker Voss.');
        bankDrawGrid();
        bankDrawDetail(bankDetailLines(bankSlotAt(bankCursor)));
        drawBottomHint(bottomCtx, 'D-pad: move  B: back to the counter');
        drawTextBox(bottomCtx);
        return;
      }
      if (bankPhase === 'deploy') {
        drawBannerOverBg(topCtx, 'assets/ov3_bank_bg.png', 'DEPLOY TEAM OF 6', 'A: add or remove. The team fights beside you.');
        bankDrawGrid();
        var lines = bankDetailLines(bankSlotAt(bankCursor));
        lines.push('Deploy ' + bank.deployedIds.length + ' / 6. A sold Wildlife must leave the team first.');
        bankDrawDetail(lines);
        drawBottomHint(bottomCtx, 'D-pad: move  A: toggle  B: back');
        drawTextBox(bottomCtx);
        return;
      }
      if (bankPhase === 'sell') {
        drawBannerOverBg(topCtx, 'assets/ov3_bank_bg.png', 'SELL WILDLIFE', 'Broker Voss buys 3 Wildlife a day. Gone forever.');
        bankDrawGrid();
        var w = bankSlotAt(bankCursor);
        var sellLines = bankDetailLines(w);
        /* V20 U2: this hint used to read "A: pick this Wildlife
         * B: back to the counter" (44 chars), which wrapped to a
         * second line ("counter") that the Cannot-sell text box
         * covered. Shortened to one line so it always sits clear
         * of the text box. */
        sellLines.push('A: pick  B: back to counter');
        bankDrawDetail(sellLines);
        drawBottomHint(bottomCtx, 'Daily cap 3. No buyback. Two confirms.');
        drawTextBox(bottomCtx);
        return;
      }
      if (bankPhase === 'rarity') {
        drawBannerOverBg(topCtx, 'assets/ov3_bank_bg.png', 'RARITY PRICES', 'What Broker Voss pays at Stage 1.');
        /* V10-ENGINE-BANK-PARTY item 7: the rarity tiers and their
         * Stage 1 base values lived only in the code comments and
         * the price function, never on the Bank screen. Six tiers
         * from BANK_BASE_CR, on one dark panel with a gold edge,
         * same BANK-FIX pattern as the counter screen. */
        drawBox(topCtx, 6, 48, W - 12, 96, 'rgba(5,5,15,0.85)', '#e8c838');
        drawText(topCtx, 'Tier        Stage 1 base', 10, 52, '#e8c838');
        var rarityRows = [
          ['Common', '0 Cr', 'never bought'],
          ['Uncommon', '150 Cr', ''],
          ['Rare', '400 Cr', ''],
          ['Epic', '900 Cr', ''],
          ['Legendary', '2,500 Cr', ''],
          ['Mythic', '6,000 Cr', '']
        ];
        for (var rri = 0; rri < rarityRows.length; rri++) {
          var ry = 68 + rri * 13;
          drawText(topCtx, rarityRows[rri][0], 10, ry, '#fff');
          drawText(topCtx, rarityRows[rri][1], 76, ry, '#ffe98a');
          if (rarityRows[rri][2]) { drawText(topCtx, rarityRows[rri][2], 140, ry, '#c8c8e8', '9px monospace'); }
        }
        drawScreenBg(bottomCtx, 'assets/ov3_bank_bg.png');
        /* The pricing rules, wrapped to the bottom screen width,
         * on one dark panel with a gold edge. */
        drawBox(bottomCtx, 6, 6, W - 12, 132, 'rgba(5,5,15,0.85)', '#e8c838');
        bottomCtx.font = '10px monospace';
        var rarityRules = [
          'Price = base x Stage + Lv x 10 Cr, then variant and fusion multipliers.',
          'Stage x1, x1.5, x2. Hollow x2. Echo x2.5. Fused x3.',
          'Common is never bought. Starters and story Wildlife are never sold.',
          'Broker Voss buys 3 Wildlife a day. No buyback. No reclaim.'
        ];
        var rry = 12;
        for (var rli = 0; rli < rarityRules.length; rli++) {
          var rsub = wrapLines(bottomCtx, rarityRules[rli], W - 20);
          for (var rsj = 0; rsj < rsub.length; rsj++) {
            drawText(bottomCtx, rsub[rsj], 10, rry, '#fff');
            rry += 16;
          }
        }
        drawBottomHint(bottomCtx, 'B: back to the counter');
        drawTextBox(bottomCtx);
        return;
      }
      var sw = bankWildlifeById(bankSellId);
      if (bankPhase === 'sellConfirm1') {
        drawBannerOverBg(topCtx, 'assets/ov3_bank_bg.png', 'SELL: FIRST CONFIRM', sw ? sw.name + '  ' + bankPrice(sw) + ' Cr' : 'No Wildlife picked.');
        if (sw) {
          /* V10-ENGINE-UI item 4: these five lines used to sit bare
           * on the big gold seal emblem, and the gold sale-price
           * line was struck through by it. They now sit on one
           * solid dark panel with a gold edge (the same BANK-FIX
           * pattern the counter screen uses), and the price line
           * is brightened to pale gold so it reads on the dark. */
          drawBox(topCtx, 6, 48, W - 12, 80, 'rgba(5,5,15,0.85)', '#e8c838');
          drawText(topCtx, 'Name: ' + sw.name, 10, 52, '#fff');
          drawText(topCtx, 'Rarity: ' + sw.rarity + '  Stage ' + sw.stage + '  Lv ' + sw.level, 10, 68, '#fff');
          drawText(topCtx, 'Variant: ' + sw.variant + '  Fused: ' + (sw.fused ? 'yes' : 'no'), 10, 84, '#fff');
          drawText(topCtx, 'Sale price: ' + bankPrice(sw) + ' Cr, paid at once.', 10, 100, '#ffe98a');
          drawText(topCtx, 'Wallet after sale: ' + fmtCr(state.wallet.cr + bankPrice(sw)) + ' Cr.', 10, 116, '#fff'); /* V55: grouped like the tick header. */
        }
        drawScreenBg(bottomCtx, 'assets/ov3_bank_bg.png');
        /* V10-ENGINE-UI item 4: the warning block below sat bare
         * on the seal too (gold-on-gold for the first two lines).
         * One dark panel behind the whole block, same pattern.
         * BANK-FIX v54: the 0.85 alpha panel let the seal bleed
         * through, dimming the gold warning lines. The panel is now
         * solid opaque and both gold lines are pale gold. */
        drawBox(bottomCtx, 6, 6, W - 12, 108, '#05050f', '#e8c838');
        drawText(bottomCtx, 'A sold Wildlife is gone forever.', 10, 12, '#ffe98a', '11px monospace');
        drawText(bottomCtx, 'No buyback. No reclaim. No return.', 10, 30, '#ffe98a');
        /* The two warning lines used to run straight off the right
         * edge (43 and 54 chars at 10px). They wrap to two lines
         * each now, same words, 16px pitch. */
        bottomCtx.font = '10px monospace';
        var warnLines = wrapLines(bottomCtx, 'Broker Voss trades it on to other Mankind.', W - 20)
          .concat(wrapLines(bottomCtx, 'The Codex entry stays unlocked. The Wildlife does not.', W - 20));
        for (var wi = 0; wi < warnLines.length; wi++) {
          drawText(bottomCtx, warnLines[wi], 10, 48 + wi * 16, '#fff');
        }
        /* BANK-FIX v54-lows (b): the hint sat on drawBottomHint's
         * translucent strip over the bright gold seal arc, the
         * weakest contrast on the bank screens. Same treatment as
         * the warning panel above: solid opaque black behind the
         * hint text. */
        bottomCtx.fillStyle = '#05050f';
        bottomCtx.fillRect(0, H - 16, W, 16);
        drawBottomHint(bottomCtx, 'A: continue  B: stop, keep ' + (sw ? sw.name : 'it'));
        drawTextBox(bottomCtx);
        return;
      }
      if (bankPhase === 'sellConfirm2') {
        drawBannerOverBg(topCtx, 'assets/ov3_bank_bg.png', 'SELL: FINAL CHECK', sw ? sw.name + '  ' + bankPrice(sw) + ' Cr' : 'No Wildlife picked.');
        if (sw) {
          /* V10-ENGINE-BANK-PARTY follow-on from item 4: these three
           * lines sat bare on the big gold seal emblem, the same
           * defect confirm-1 had. One solid dark panel with a gold
           * edge behind them, same BANK-FIX pattern. */
          drawBox(topCtx, 6, 48, W - 12, 52, 'rgba(5,5,15,0.85)', '#e8c838');
          drawText(topCtx, 'Final check: ' + sw.name + ' for ' + bankPrice(sw) + ' Cr.', 10, 52, '#fff');
          drawText(topCtx, 'Sold today after this sale: ' + (bank.soldToday + 1) + ' / 3.', 10, 68, '#fff');
          drawText(topCtx, 'Roster after this sale: ' + (bank.roster.length - 1) + ' / 500.', 10, 84, '#fff');
        }
        drawScreenBg(bottomCtx, 'assets/ov3_bank_bg.png');
        /* V10-ENGINE-BANK-PARTY follow-on from item 4: the last
         * chance lines sat bare on the seal too (gold on gold for
         * the first line). One dark panel behind the whole block. */
        drawBox(bottomCtx, 6, 6, W - 12, 58, 'rgba(5,5,15,0.85)', '#e8c838');
        drawText(bottomCtx, 'This is the last chance to stop.', 10, 12, '#e8a838', '11px monospace');
        drawText(bottomCtx, 'Press A and the sale goes through.', 10, 30, '#fff');
        drawText(bottomCtx, 'Press B and nothing is sold.', 10, 48, '#fff');
        /* BANK-FIX v54-lows (b): same opaque strip as confirm 1.
         * The hint sat on the translucent strip over the seal arc. */
        bottomCtx.fillStyle = '#05050f';
        bottomCtx.fillRect(0, H - 16, W, 16);
        drawBottomHint(bottomCtx, 'A: sell now  B: stop, keep ' + (sw ? sw.name : 'it'));
        drawTextBox(bottomCtx);
        return;
      }
    }
  };

  /* ---------- MARKET SHOP (v83 SHOP-FIX) ----------
   * Freeroam run-5 defect: both markets answered A with a 3-line
   * flavour dialogue and no way to buy, while two NPCs tell the
   * player to buy Snare Orbs at the market and the player starts
   * with 5 Orbs and 0 Potions. Pressing A at either market now opens
   * this screen from overworld interact(), same pattern as the bank
   * screen (phases, drawMenuList, drawConfirmPanel, showText receipt,
   * saveGame at once). Prices sit on the bank scale: one Uncommon
   * Wildlife sells for 150 Cr, so one Snare Orb costs exactly one
   * Uncommon sale; a Potion costs less than the catch tool, and
   * Lurefruit is the cheapest battle consumable. Post-trial the
   * 1,000,000 Cr bounty fills the wallet cap, so prices stop
   * mattering then, the same as a Pokemon mart after the league.
   * Buying is forward progress, so the confirm defaults to Yes like
   * the egg pick, not No like the destructive bank sale. */
  var SHOP_ITEMS = [
    { id: 'snare', name: 'Snare Orb', price: 150, bagKey: 'snareOrbs', desc: 'Catches a wild creature after you weaken it in battle.' },
    { id: 'potion', name: 'Potion', price: 100, bagKey: 'potions', desc: 'Heals 20 HP. Use it from the Bag.' },
    { id: 'lure', name: 'Lurefruit', price: 50, bagKey: 'lurefruit', desc: 'Calms a wild creature in battle.' }
  ];
  var shopSel = 0;
  var shopPhase = 'browse'; /* 'browse' or 'confirm' */
  var shopConfirmSel = 0;
  var shopPick = null;
  var shopReturnTo = 'overworld';
  var shopMarket = 'Market';
  /* V84 E-31 PROGRESSION: after Trial Battle 1 the harbor tax is
   * lifted and the Saltquay Market prices fall 20 percent. The
   * Cragfall Market keeps the old prices, and the flag is the
   * trial win, so the fall applies to any save that beat Maren.
   * The 20 percent rate is a design pick, flagged for Git-FED. */
  var SHOP_TAX_LIFT_RATE = 0.8;
  function shopTaxLifted() {
    return shopMarket === 'Saltquay Market' && !!(state.flags && state.flags.mainMission1Complete);
  }
  function shopPriceOf(item) {
    if (!item) { return 0; }
    return shopTaxLifted() ? Math.floor(item.price * SHOP_TAX_LIFT_RATE) : item.price;
  }
  function shopMenuItems() {
    var b = state.bag || {};
    var rows = [];
    for (var i = 0; i < SHOP_ITEMS.length; i++) {
      var it = SHOP_ITEMS[i];
      rows.push(it.name + ' - ' + shopPriceOf(it) + ' Cr, carry ' + (b[it.bagKey] || 0)); /* V149: say the count is what you carry. */
    }
    rows.push('Leave');
    return rows;
  }
  function shopBuyBlock(item) {
    var b = state.bag || {};
    if (!item) { return 'Nothing picked.'; }
    if ((b[item.bagKey] || 0) >= ITEM_MAX) { return 'Your bag already holds ' + fmtCr(ITEM_MAX) + ' ' + item.name + 's.'; }
    if (state.wallet.cr < shopPriceOf(item)) { return 'Not enough Cr. A ' + item.name + ' costs ' + shopPriceOf(item) + ' Cr and your wallet holds ' + fmtCr(state.wallet.cr) + ' Cr.'; }
    return null;
  }
  function shopBuyComplete(item) {
    /* Re-checks every block at sale time, like bankSellComplete. */
    var block = shopBuyBlock(item);
    if (block) { return { ok: false, reason: block }; }
    var cr = spendCr(shopPriceOf(item));
    if (cr === null) { return { ok: false, reason: 'Not enough Cr. A ' + item.name + ' costs ' + shopPriceOf(item) + ' Cr.' }; }
    state.bag = state.bag || {};
    state.bag[item.bagKey] = (state.bag[item.bagKey] || 0) + 1;
    saveGame();
    return { ok: true, name: item.name, price: shopPriceOf(item), cr: cr, count: state.bag[item.bagKey] };
  }
  function shopDrawWrapped(ctx, text, x, y, color) {
    /* Wrapped-line helper for the shop top screen: item descs and
     * the stalls line wrap at the panel width, never past the edge.
     * V87 F-87-01: the old two-line cap silently dropped the third
     * wrapped line, so the tax-lifted stalls line lost "down 20%.".
     * Every wrapped line now draws; callers place later lines off
     * the returned y, and the longest shop strings wrap to 3 lines
     * ending at y~190, inside the 192px top screen. */
    var sub = wrapLines(ctx, text, W - 20);
    for (var i = 0; i < sub.length; i++) {
      drawText(ctx, sub[i], x, y + i * 13, color);
    }
    return y + sub.length * 13;
  }
  function drawItemList(ctx, title, rows, selected, y0) {
    /* V115 F-115-01: the description on line two now wraps inside
     * the row instead of running past the right edge. The Snare Orb
     * desc is 56 chars, about 293px at 9px monospace, against a
     * 236px panel width, so it used to clip off "in battle.". Rows
     * grow to fit their wrapped lines (one line 30px, two lines
     * 42px, 4px gap), so a wrapped row never overlaps the next row
     * or the hint strip: the shop list (Snare Orb wrapped, the rest
     * single-line) ends at y 172, above the hint at y 176. Both
     * callers (shop, bag) share this; the bag descs are all one
     * line, so the bag list only tightens its pitch. */
    drawText(ctx, title, 10, 10, '#fff', '12px monospace');
    var y = y0;
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      ctx.font = '9px monospace';
      var desc = wrapLines(ctx, String(row.line2 || ''), W - 20);
      if (!desc.length) { desc = ['']; }
      var rowH = 30 + 12 * (desc.length - 1);
      ctx.fillStyle = (i === selected) ? '#e8c838' : '#0b0b20';
      ctx.fillRect(6, y, W - 12, rowH);
      ctx.strokeStyle = (i === selected) ? '#20242a' : '#3a3a5a';
      ctx.lineWidth = 1;
      ctx.strokeRect(6.5, y + 0.5, W - 13, rowH - 1);
      var descColor = (i === selected) ? '#101030' : '#c8c8e8';
      if (i === selected) {
        drawText(ctx, '> ' + row.line1, 10, y + 5, '#101030', 'bold 10px monospace');
      } else {
        drawText(ctx, row.line1, 10, y + 5, '#ffffff');
      }
      for (var d = 0; d < desc.length; d++) {
        drawText(ctx, desc[d], 10, y + 17 + d * 12, descColor, '9px monospace');
      }
      y += rowH + 4;
    }
  }
  screens.shop = {
    enter: function (data) {
      shopReturnTo = (data && data.returnTo) || 'overworld';
      shopMarket = (data && data.market) || 'Market';
      shopSel = 0;
      shopPhase = 'browse';
      shopConfirmSel = 0;
      shopPick = null;
    },
    onPress: function (a) {
      /* V84 F-84-02: a receipt (or blocked-sale line) used to swallow
       * every input while it typed out, so Down during the receipt
       * moved nothing and Leave via down x3 + A needed a
       * timing-dependent number of A taps to drain first. While a
       * shop box is up, directions still move the selection and
       * cancel/menu leaves at once (setScreen clears the box, V84
       * F-84-01); A still goes to the box through engine press(),
       * and the box itself is oneTap, so one A dismisses it whole. */
      if (textBox.active) {
        if (a === 'cancel' || a === 'menu') { setScreen(shopReturnTo); return; }
        var items = shopMenuItems();
        if (a === 'up' || a === 'left') { shopSel = (shopSel + items.length - 1) % items.length; }
        else if (a === 'down' || a === 'right') { shopSel = (shopSel + 1) % items.length; }
        return;
      }
      if (shopPhase === 'confirm') {
        if (a === 'up' || a === 'left') { shopConfirmSel = (shopConfirmSel + CONFIRM_ITEMS.length - 1) % CONFIRM_ITEMS.length; return; }
        if (a === 'down' || a === 'right') { shopConfirmSel = (shopConfirmSel + 1) % CONFIRM_ITEMS.length; return; }
        if (a === 'cancel' || a === 'menu') { shopPhase = 'browse'; shopPick = null; return; }
        if (a === 'confirm' || a === 'start') {
          if (shopConfirmSel !== 0) { shopPhase = 'browse'; shopPick = null; return; }
          var item = shopPick;
          shopPick = null;
          shopPhase = 'browse';
          if (!item) { return; }
          var res = shopBuyComplete(item);
          if (!res.ok) {
            showText(['The sale stopped. ' + res.reason], null, null, null, { oneTap: true });
            return;
          }
          showText(['Bought 1 ' + res.name + ' for ' + res.price + ' Cr.', 'Wallet: ' + fmtCr(res.cr) + ' Cr. ' + res.name + 's: ' + res.count + '.'], null, null, null, { oneTap: true });
          return;
        }
        return;
      }
      var items = shopMenuItems();
      if (a === 'up' || a === 'left') { shopSel = (shopSel + items.length - 1) % items.length; }
      else if (a === 'down' || a === 'right') { shopSel = (shopSel + 1) % items.length; }
      else if (a === 'cancel' || a === 'menu') { setScreen(shopReturnTo); }
      else if (a === 'confirm' || a === 'start') {
        if (shopSel >= SHOP_ITEMS.length) { setScreen(shopReturnTo); return; }
        var pick = SHOP_ITEMS[shopSel];
        var block = shopBuyBlock(pick);
        if (block) {
          showText([block], null, null, null, { oneTap: true });
          return;
        }
        shopPick = pick;
        shopConfirmSel = 0;
        shopPhase = 'confirm';
      }
    },
    update: function () { textUpdate(); },
    draw: function () {
      if (shopPhase === 'confirm' && shopPick) {
        drawTopBanner(topCtx, 'BUY: ' + shopPick.name.toUpperCase(), shopMarket + ' - Trader');
        var cy = shopDrawWrapped(topCtx, shopPick.desc, 10, 52, '#fff');
        drawText(topCtx, 'Price: ' + shopPriceOf(shopPick) + ' Cr, paid at once.', 10, cy + 4, '#ffe98a');
        drawText(topCtx, 'Wallet after: ' + fmtCr(state.wallet.cr - shopPriceOf(shopPick)) + ' Cr.', 10, cy + 20, '#fff');
        drawText(topCtx, 'You carry ' + ((state.bag || {})[shopPick.bagKey] || 0) + ' ' + shopPick.name + 's now.', 10, cy + 36, '#fff');
        drawConfirmPanel(bottomCtx, 'BUY 1 ' + shopPick.name.toUpperCase() + ' FOR ' + shopPriceOf(shopPick) + ' CR?', [
          shopPick.desc,
          'Wallet: ' + fmtCr(state.wallet.cr) + ' Cr.'
        ], shopConfirmSel);
        drawTextBox(bottomCtx);
        return;
      }
      /* Top screen is the selected-item detail card only: name,
       * desc, price and carry, wallet and wallet-after, stalls line.
       * The three duplicated count lines are gone; the counts live
       * in the one list below. */
      drawTopBanner(topCtx, 'MARKET', shopMarket + (shopTaxLifted() ? ' - Harbor tax lifted' : ''));
      var selItem = SHOP_ITEMS[shopSel];
      if (selItem) {
        drawText(topCtx, selItem.name, 10, 52, '#e8c838', '12px monospace');
        var dy = shopDrawWrapped(topCtx, selItem.desc, 10, 72, '#fff');
        drawText(topCtx, 'Price: ' + shopPriceOf(selItem) + ' Cr   You carry: ' + ((state.bag || {})[selItem.bagKey] || 0), 10, dy + 6, '#ffe98a');
        drawText(topCtx, 'Wallet: ' + fmtCr(state.wallet.cr) + ' Cr (cap ' + fmtCr(state.wallet.cap) + ')', 10, dy + 22, '#fff');
        drawText(topCtx, 'Wallet after buying: ' + fmtCr(state.wallet.cr - shopPriceOf(selItem)) + ' Cr', 10, dy + 38, '#fff');
        shopDrawWrapped(topCtx, shopTaxLifted() ? 'Stalls of food, rope, lanterns, and Snare Orbs. Harbor tax lifted, prices down 20%.' : 'Stalls of food, rope, lanterns, and Snare Orbs.', 10, dy + 58, '#8888aa');
      } else {
        drawText(topCtx, 'Thanks for stopping by.', 10, 52, '#fff');
        shopDrawWrapped(topCtx, shopTaxLifted() ? 'Stalls of food, rope, lanterns, and Snare Orbs. Harbor tax lifted, prices down 20%.' : 'Stalls of food, rope, lanterns, and Snare Orbs.', 10, 72, '#8888aa');
      }
      clearScreen(bottomCtx, '#0a0a1e');
      var shopLabels = shopMenuItems();
      var shopRows = [];
      for (var sri = 0; sri < SHOP_ITEMS.length; sri++) {
        shopRows.push({ line1: shopLabels[sri], line2: SHOP_ITEMS[sri].desc });
      }
      shopRows.push({ line1: 'Leave', line2: 'Thanks for stopping by.' });
      drawItemList(bottomCtx, 'BUY', shopRows, shopSel, 28);
      drawBottomHint(bottomCtx, 'Up/Down pick  A: buy  B: leave');
      drawTextBox(bottomCtx);
    }
  };

  /* ---------- BAG ----------
   * V75C BAG USE: the bag screen was display-only (any press left
   * the screen, no item could be used), so a hurt party member
   * could only be healed inside a battle. It is now usable from
   * the pause menu: pick an item, pick a party member, the item
   * applies. The Potion heals 20 HP, the same amount as the battle
   * Tonic (battle1v1.js useTonic, panel sub 'Heal 20 HP'), and
   * spends one Potion from state.bag.potions, the same count the
   * battle writes back to (battle1v1.js write-back maps tonic to
   * potions). The heal lands on state.party directly and saveGame
   * runs at once, so the healed HP and the spent Potion persist
   * the same way a battle use persists. Snare Orbs and Lurefruit
   * only work in battle, so picking one here says so and spends
   * nothing. A fainted member cannot be woken by a Potion, and a
   * member already at full HP spends nothing. */
  var bagSel = 0;
  var bagPhase = 'items'; /* 'items' or 'target' */
  var bagTargetSel = 0;
  var BAG_TONIC_HEAL = 20; /* Same heal as the battle Tonic. */
  var BAG_NAMES = ['Potion', 'Snare Orb', 'Lurefruit', 'Back'];
  var BAG_KEYS = ['potions', 'snareOrbs', 'lurefruit', null];
  var BAG_DESCS = [
    'Heals 20 HP. Pick it, then pick a party member to use it.',
    'Catches a wild creature after you weaken it in battle.',
    'Calms a wild creature in battle.',
    'Back to the menu.'
  ];
  var BAG_USE = [
    'Use on a party member.',
    'Only works in battle.',
    'Only works in battle.',
    'Back to the menu.'
  ];
  function bagMenuItems() {
    var b = state.bag || {};
    return [
      /* V149: count only on the row. The 1,098 cap is stated once
       * on the top screen, not as a fraction on every row. */
      { id: 'potion', label: 'Potion x' + (b.potions || 0) + ' - Heal 20 HP' },
      { id: 'snare', label: 'Snare Orb x' + (b.snareOrbs || 0) + ' - Catch foes' },
      { id: 'lure', label: 'Lurefruit x' + (b.lurefruit || 0) + ' - Calm foes' },
      { id: 'back', label: 'Back' }
    ];
  }
  function bagTargetItems() {
    var rows = [];
    var members = state.party || [];
    for (var i = 0; i < members.length; i++) {
      var m = members[i];
      if (!m) { continue; }
      var hp = (typeof m.hp === 'number') ? m.hp : 0;
      var maxHp = (typeof m.maxHp === 'number') ? m.maxHp : 1;
      rows.push({
        id: 'member', index: i, hp: hp, maxHp: maxHp,
        label: m.name + '  Lv ' + (m.level || 1) + '  HP ' + hp + '/' + maxHp + (hp <= 0 ? '  FAINTED' : '')
      });
    }
    rows.push({ id: 'back', index: -1, label: 'Back' });
    return rows;
  }
  screens.bag = {
    enter: function (data) {
      screens.bag._returnTo = (data && data.returnTo) || 'menu';
      bagSel = 0;
      bagPhase = 'items';
      bagTargetSel = 0;
    },
    onPress: function (a) {
      if (textBox.active) { return; }
      if (bagPhase === 'target') {
        var targets = bagTargetItems();
        if (!targets.length) { bagPhase = 'items'; return; }
        if (a === 'up' || a === 'left') { bagTargetSel = (bagTargetSel + targets.length - 1) % targets.length; }
        else if (a === 'down' || a === 'right') { bagTargetSel = (bagTargetSel + 1) % targets.length; }
        else if (a === 'cancel' || a === 'menu') { bagPhase = 'items'; }
        else if (a === 'confirm' || a === 'start') {
          var pick = targets[bagTargetSel] || targets[0];
          if (!pick || pick.id === 'back') { bagPhase = 'items'; return; }
          var member = (state.party || [])[pick.index];
          if (!member) { bagPhase = 'items'; return; }
          if ((member.hp || 0) <= 0) {
            showText([member.name + ' has fainted. A Potion cannot wake it.']);
            return;
          }
          if (member.hp >= member.maxHp) {
            showText([member.name + ' is already at full HP.']);
            return;
          }
          var healed = Math.min(BAG_TONIC_HEAL, member.maxHp - member.hp);
          member.hp += healed;
          state.bag = state.bag || {};
          state.bag.potions = Math.max(0, (state.bag.potions || 0) - 1);
          try { audioApi.playSfx('heal'); } catch (e) {}
          saveGame();
          bagPhase = 'items';
          showText(['You used a Potion on ' + member.name + '.', member.name + ' recovered ' + healed + ' HP.']);
        }
        return;
      }
      var items = bagMenuItems();
      if (a === 'up' || a === 'left') { bagSel = (bagSel + items.length - 1) % items.length; }
      else if (a === 'down' || a === 'right') { bagSel = (bagSel + 1) % items.length; }
      else if (a === 'cancel' || a === 'menu') { setScreen(screens.bag._returnTo || 'menu'); }
      else if (a === 'confirm' || a === 'start') {
        var item = items[bagSel];
        if (!item || item.id === 'back') { setScreen(screens.bag._returnTo || 'menu'); return; }
        if (item.id === 'snare') {
          showText(['Snare Orbs only work in battle.']);
          return;
        }
        if (item.id === 'lure') {
          showText(['Lurefruit only works in battle.']);
          return;
        }
        if ((state.bag && state.bag.potions || 0) <= 0) {
          showText(['No Potions left.']);
          return;
        }
        bagPhase = 'target';
        /* V147 D5: open on the first member a Potion can actually
         * help, not a fainted or full member. Same default the
         * Bondkin bench got in v146. Falls back to the first
         * non-fainted member, then to the first row. */
        bagTargetSel = 0;
        var bagTargets = bagTargetItems();
        var bagFallback = -1;
        for (var bti = 0; bti < bagTargets.length; bti++) {
          var bt = bagTargets[bti];
          if (bt.id !== 'member') { continue; }
          if (bt.hp > 0 && bagFallback < 0) { bagFallback = bti; }
          if (bt.hp > 0 && bt.hp < bt.maxHp) { bagTargetSel = bti; bagFallback = -2; break; }
        }
        if (bagFallback >= 0) { bagTargetSel = bagFallback; }
      }
    },
    update: function () { textUpdate(); },
    draw: function () {
      drawTopBanner(topCtx, 'BAG', bagPhase === 'target' ? 'Use a Potion on who?' : 'What you carry. Snare Orbs catch wild creatures.');
      /* Top screen is the selected-item detail card only: name,
       * desc, carry count, wallet, bounty lines. The three
       * duplicated count lines are gone; the counts live in the one
       * list below. */
      var bagName = BAG_NAMES[bagSel] || 'Potion';
      var bagKey = BAG_KEYS[bagSel];
      var bagCount = bagKey ? ((state.bag || {})[bagKey] || 0) : 0;
      drawText(topCtx, bagName, 10, 52, '#e8c838', '12px monospace');
      shopDrawWrapped(topCtx, BAG_DESCS[bagSel] || '', 10, 72, '#fff');
      if (bagKey) { drawText(topCtx, 'You carry: ' + bagCount, 10, 116, '#ffe98a'); } /* V144: Back row carries nothing. */
      drawText(topCtx, 'Wallet: ' + fmtCr(state.wallet.cr) + ' Cr (cap ' + fmtCr(state.wallet.cap) + ')', 10, 132, '#fff');
      drawText(topCtx, 'Bag holds ' + fmtCr(ITEM_MAX) + ' of each item.', 10, 148, '#8888aa', '9px monospace');
      /* V144: 9px so both bounty lines end inside the screen
       * (42 chars at 10px monospace ran past the right edge). */
      drawText(topCtx, 'The 1,000,000 Cr bounty is the one reward', 10, 164, '#8888aa', '9px monospace');
      drawText(topCtx, 'that fills the 1,000,000 Cr wallet cap.', 10, 176, '#8888aa', '9px monospace');
      clearScreen(bottomCtx, '#0a0a1e');
      if (bagPhase === 'target') {
        /* V144: windowed target cards (max 5 visible) with an HP
         * bar, a pale heal-preview segment (+20 capped at max HP)
         * and a status word, Pokemon party-picker style. The label
         * strings are unchanged, cursor prefix included. */
        var targets = bagTargetItems();
        if (bagTargetSel >= targets.length) { bagTargetSel = 0; }
        drawText(bottomCtx, 'USE A POTION ON WHO?', 10, 10, '#fff', '12px monospace');
        var tStart = Math.min(Math.max(0, bagTargetSel - 4), Math.max(0, targets.length - 5));
        if (tStart > 0) { drawText(bottomCtx, '^', 232, 10, '#e8c838'); }
        if (tStart + 5 < targets.length) { drawText(bottomCtx, 'v', 244, 10, '#e8c838'); }
        for (var ti = tStart; ti < Math.min(targets.length, tStart + 5); ti++) {
          var tg = targets[ti];
          var ty = 28 + (ti - tStart) * 27;
          var tSel = (ti === bagTargetSel);
          bottomCtx.fillStyle = tSel ? '#e8c838' : '#0b0b20';
          bottomCtx.fillRect(6, ty, W - 12, 25);
          bottomCtx.strokeStyle = tSel ? '#20242a' : '#3a3a5a';
          bottomCtx.lineWidth = 1;
          bottomCtx.strokeRect(6.5, ty + 0.5, W - 13, 24);
          drawText(bottomCtx, (tSel ? '> ' : '  ') + tg.label, 10, ty + 3, tSel ? '#101030' : '#ffffff', tSel ? 'bold 10px monospace' : '10px monospace');
          if (tg.id === 'member') {
            drawHpBar(bottomCtx, 22, ty + 16, 110, tg.hp, tg.maxHp);
            var heal = (tg.hp <= 0) ? 0 : Math.min(BAG_TONIC_HEAL, tg.maxHp - tg.hp);
            if (heal > 0) {
              var curW = Math.round(110 * tg.hp / Math.max(1, tg.maxHp));
              var prevW = Math.round(110 * (tg.hp + heal) / Math.max(1, tg.maxHp)) - curW;
              bottomCtx.fillStyle = '#aef29a';
              bottomCtx.fillRect(22 + curW, ty + 16, Math.max(1, prevW), 6);
            }
            var tStatus = (tg.hp <= 0) ? 'Cannot wake' : (heal <= 0 ? 'FULL HP' : '+' + heal + ' HP');
            var tStatusColor = (tg.hp <= 0) ? (tSel ? '#a01818' : '#ff7d7d') : (tSel ? '#101030' : '#7dff8a');
            drawText(bottomCtx, tStatus, 140, ty + 15, tStatusColor, '9px monospace');
          } else {
            drawText(bottomCtx, 'Back to items.', 22, ty + 15, tSel ? '#101030' : '#c8c8e8', '9px monospace');
          }
        }
        drawBottomHint(bottomCtx, 'Up/Down pick  A: use  B: back');
      } else {
        var items = bagMenuItems();
        var bagRows = [];
        for (var ii = 0; ii < items.length; ii++) { bagRows.push({ line1: items[ii].label, line2: BAG_USE[ii] || '' }); }
        if (bagSel >= bagRows.length) { bagSel = 0; }
        drawItemList(bottomCtx, 'BAG', bagRows, bagSel, 28);
        drawBottomHint(bottomCtx, 'Up/Down pick  A: use  B: back to menu');
      }
      drawTextBox(bottomCtx);
    }
  };

  /* ---------- SETTINGS (W5 v11 redo) ----------
   * DS style: the top screen explains the selected row and shows a
   * live preview of what it does; the bottom screen holds the
   * sectioned list. Left and Right change a row as well as A, so a
   * row can be flipped without leaving it. B, X and Escape all go
   * back to where the player came from (title, pause menu, or the
   * overworld field). Every change saves to fed13_settings_v1 and
   * applies at once. No row is decorative. */
  var settingsSel = 0;
  var settingsPage = 'main'; /* main, controls or credits */
  var settingsNote = '';
  /* V20 U3: the pangram was 44 chars and ran past the preview
   * panel at 10px, so "dog." never showed. Shortened to one
   * line that fits the panel width with room to spare. */
  var SETTINGS_PREVIEW_TEXT = 'The quick brown fox jumps.';
  var settingsPreviewChars = 0;
  var SETTINGS_ROWS = [
    { id: 'textSpeed', section: 'TEXT AND BATTLES' },
    { id: 'battleSpeed', section: null },
    { id: 'sound', section: 'SOUND AND SCREEN' },
    { id: 'brightness', section: null },
    { id: 'confirmPrompts', section: 'SAFETY AND HELP' },
    { id: 'controls', section: null },
    { id: 'credits', section: null },
    { id: 'reset', section: null },
    { id: 'back', section: null }
  ];
  var SETTINGS_DESC = {
    textSpeed: ['How fast words type out.', 'Slow types 2 letters a frame, Normal 3, Fast 4, Instant all at once.', 'Instant: the whole line shows at once.'],
    battleSpeed: ['Default speed for 1v1 and grid battles.', '2x and 4x shorten waits and flourishes, never skip them.', 'Trial, Elite, Champion and Crown battles still start at 1x.'],
    sound: ['Music and sound effects.', 'ON plays them, OFF mutes everything.', 'M also toggles mute anywhere.'],
    brightness: ['Dim, Normal or Bright screens.', 'Bright helps in daylight, Dim at night.', 'Applies to both screens at once, right now.'],
    confirmPrompts: ['ON asks Are you sure first.', 'It guards a new game over a save, saving over a save, and quitting without saving.', 'OFF does each of those at once, with no asking.'],
    controls: ['Every key and on screen button, on one page.', 'A opens the list.'],
    credits: ['Music credits for all 14 tracks.', 'A opens the credits list. Up and Down scroll it.'],
    reset: ['Put every setting back to how the game shipped.', 'A resets now.'],
    back: ['Back to where you came from.', 'B does the same.']
  };
  function settingsLabel(id) {
    if (id === 'textSpeed') { return 'Text speed'; }
    if (id === 'battleSpeed') { return 'Battle speed'; }
    if (id === 'sound') { return 'Sound'; }
    if (id === 'brightness') { return 'Brightness'; }
    if (id === 'confirmPrompts') { return 'Confirm prompts'; }
    if (id === 'controls') { return 'Controls'; }
    if (id === 'credits') { return 'Music credits'; }
    if (id === 'reset') { return 'Reset to defaults'; }
    return 'Back';
  }
  function settingsValue(id) {
    if (id === 'textSpeed') { return options.textSpeed.charAt(0).toUpperCase() + options.textSpeed.slice(1); }
    if (id === 'battleSpeed') { return options.battleSpeed + 'x'; }
    if (id === 'sound') { return options.sound ? 'ON' : 'OFF'; }
    if (id === 'brightness') { return options.brightness.charAt(0).toUpperCase() + options.brightness.slice(1); }
    if (id === 'confirmPrompts') { return options.confirmPrompts ? 'ON' : 'OFF'; }
    if (id === 'controls') { return 'View'; }
    if (id === 'credits') { return 'View'; }
    if (id === 'reset') { return 'Reset'; }
    return 'Back';
  }
  function cycleSetting(id, dir) {
    dir = (dir === -1) ? -1 : 1;
    if (id === 'textSpeed') {
      var speeds = ['slow', 'normal', 'fast', 'instant'];
      options.textSpeed = speeds[(speeds.indexOf(options.textSpeed) + dir + speeds.length) % speeds.length];
    } else if (id === 'battleSpeed') {
      var sp = [1, 2, 4];
      options.battleSpeed = sp[(sp.indexOf(options.battleSpeed) + dir + sp.length) % sp.length];
    } else if (id === 'sound') { options.sound = !options.sound; }
    else if (id === 'brightness') {
      var br = ['dim', 'normal', 'bright'];
      options.brightness = br[(br.indexOf(options.brightness) + dir + br.length) % br.length];
    } else if (id === 'confirmPrompts') { options.confirmPrompts = !options.confirmPrompts; }
    else { return; }
    saveSettings();
    applySettings();
    if (id === 'textSpeed') { settingsPreviewChars = 0; }
    if (id === 'sound' && options.sound) { audioApi.play('select'); }
  }
  function drawControlsPage() {
    drawTopBanner(topCtx, 'CONTROLS', 'Every key and button. B goes back to Settings.');
    /* Measure and draw at the same font: drawTopBanner leaves the
     * context at the subtitle fit size, and wrapping at that size
     * while drawing at 10px runs words off the right edge. */
    topCtx.font = '10px monospace';
    var note = [
      'Keyboard and the on screen buttons below do the same things.',
      'Two keys change meaning by screen: in the overworld A moves left and Enter talks, while in menus and text A also confirms.'
    ];
    var y = 52;
    for (var i = 0; i < note.length; i++) {
      var wrapped = wrapLines(topCtx, note[i], W - 20);
      for (var j = 0; j < wrapped.length; j++) { drawText(topCtx, wrapped[j], 10, y, '#fff'); y += 12; }
      y += 4;
    }
    clearScreen(bottomCtx, '#0a0a1e');
    var rows = [
      { h: 'KEYBOARD' },
      { t: 'Move: Arrow keys or WASD' },
      { t: 'Confirm (A): Z or Enter' },
      { t: 'Cancel (B): B or Escape' },
      { t: 'Menu (X): X' },
      { t: 'Start: Space' },
      { t: 'Battle speed: F, in battle' },
      { t: 'Mute: M, anywhere' },
      { t: 'Name entry: type letters, B deletes' },
      { h: 'ON SCREEN BUTTONS' },
      { t: 'D-pad moves, A confirms, B cancels,' },
      { t: 'X opens the menu, START starts.' }
    ];
    var ry = 8;
    for (var k = 0; k < rows.length; k++) {
      if (rows[k].h) { drawText(bottomCtx, rows[k].h, 10, ry, '#e8c838', '11px monospace'); ry += 15; }
      else { drawText(bottomCtx, rows[k].t, 10, ry, '#fff'); ry += 13; }
    }
    drawBottomHint(bottomCtx, 'B or X: back to Settings');
  }
  /* V41 AUDIO: the music credits page. The 13 Kevin MacLeod
   * tracks in the exact credit format from the music inventory,
   * wrapped to the screen and scrolled with Up and Down. The
   * boss loop is CC0, so its note sits on the bottom screen
   * instead of the scroll list. V58: 14 music tracks play in
   * game, 13 MacLeod plus the CC0 boss loop, so the header says
   * 14, not 13. */
  var CREDITS_VISIBLE = 12;
  var creditsScroll = 0;
  var MUSIC_CREDITS = [
    '"Our Story Begins" Kevin MacLeod (incompetech.com), Licensed under Creative Commons: By Attribution 4.0',
    '"Thatched Villagers" Kevin MacLeod (incompetech.com), Licensed under Creative Commons: By Attribution 4.0',
    '"Chee Zee Cave" Kevin MacLeod (incompetech.com), Licensed under Creative Commons: By Attribution 4.0',
    '"Five Armies" Kevin MacLeod (incompetech.com), Licensed under Creative Commons: By Attribution 4.0',
    '"Heroic Age" Kevin MacLeod (incompetech.com), Licensed under Creative Commons: By Attribution 4.0',
    '"For the Fallen" Kevin MacLeod (incompetech.com), Licensed under Creative Commons: By Attribution 4.0',
    '"Lamentation" Kevin MacLeod (incompetech.com), Licensed under Creative Commons: By Attribution 4.0',
    '"At Rest" Kevin MacLeod (incompetech.com), Licensed under Creative Commons: By Attribution 4.0',
    '"Monkeys Spinning Monkeys" Kevin MacLeod (incompetech.com), Licensed under Creative Commons: By Attribution 4.0',
    '"Call to Adventure" Kevin MacLeod (incompetech.com), Licensed under Creative Commons: By Attribution 4.0',
    '"On the Shore" Kevin MacLeod (incompetech.com), Licensed under Creative Commons: By Attribution 4.0',
    '"Hidden Agenda" Kevin MacLeod (incompetech.com), Licensed under Creative Commons: By Attribution 4.0',
    '"Folk Round" Kevin MacLeod (incompetech.com), Licensed under Creative Commons: By Attribution 4.0'
  ];
  var MUSIC_CREDIT_LINES = null;
  function musicCreditLines() {
    if (MUSIC_CREDIT_LINES) { return MUSIC_CREDIT_LINES; }
    var lines = [];
    topCtx.font = '8px monospace';
    for (var i = 0; i < MUSIC_CREDITS.length; i++) {
      var wrapped = wrapLines(topCtx, MUSIC_CREDITS[i], W - 20);
      for (var j = 0; j < wrapped.length; j++) { lines.push(wrapped[j]); }
      lines.push('');
    }
    MUSIC_CREDIT_LINES = lines;
    return lines;
  }
  function drawCreditsPage() {
    var lines = musicCreditLines();
    var maxScroll = Math.max(0, lines.length - CREDITS_VISIBLE);
    if (creditsScroll > maxScroll) { creditsScroll = maxScroll; }
    /* V47: the old sub ran 55 chars, 264px even at 8px, so "Down."
     * ran off the right edge. The sub now names the tracks only;
     * the scroll instruction moved to the footer line below, which
     * has room for it. */
    drawTopBanner(topCtx, 'MUSIC CREDITS', '14 music tracks: 13 Kevin MacLeod + 1 CC0.');
    topCtx.font = '8px monospace';
    var y = 52;
    for (var i = 0; i < CREDITS_VISIBLE; i++) {
      var ln = lines[creditsScroll + i];
      if (ln === undefined) { break; }
      if (ln) { drawText(topCtx, ln, 10, y, '#fff', '8px monospace'); }
      y += 11;
    }
    drawText(topCtx, 'Line ' + (creditsScroll + 1) + ' to ' + Math.min(lines.length, creditsScroll + CREDITS_VISIBLE) + ' of ' + lines.length + '. Up/Down scroll.', 10, 184, '#8888aa', '8px monospace');
    clearScreen(bottomCtx, '#0a0a1e');
    drawText(bottomCtx, 'ALSO IN THE MIX', 10, 8, '#e8c838', '11px monospace');
    var notes = [
      'Boss Battle (loop) by Alex McCulloch, CC0.',
      'No credit required, listed as a courtesy.',
      'All 12 sound effects are CC0, no credit required.',
      'The festival track Folk Round plays in Saltquay town',
      'in daylight, the market town rows above the harbor.'
    ];
    var ny = 30;
    for (var k = 0; k < notes.length; k++) {
      var w = wrapLines(bottomCtx, notes[k], W - 20);
      for (var m = 0; m < w.length; m++) { drawText(bottomCtx, w[m], 10, ny, '#fff'); ny += 12; }
      ny += 2;
    }
    drawBottomHint(bottomCtx, 'Up/Down scroll  A or B: back to Settings');
  }
  screens.settings = {
    enter: function (data) {
      settingsSel = 0;
      settingsPage = 'main';
      settingsNote = '';
      settingsPreviewChars = 0;
      creditsScroll = 0;
      screens.settings._returnTo = (data && data.returnTo) || 'menu';
    },
    onPress: function (a) {
      if (settingsPage === 'controls') {
        if (a === 'cancel' || a === 'menu' || a === 'confirm' || a === 'start') { settingsPage = 'main'; }
        return;
      }
      if (settingsPage === 'credits') {
        if (a === 'up') { creditsScroll = Math.max(0, creditsScroll - 1); }
        else if (a === 'down') { creditsScroll = Math.min(Math.max(0, musicCreditLines().length - CREDITS_VISIBLE), creditsScroll + 1); }
        else if (a === 'cancel' || a === 'menu' || a === 'confirm' || a === 'start') { settingsPage = 'main'; }
        return;
      }
      var id = SETTINGS_ROWS[settingsSel].id;
      if (a === 'up') {
        settingsSel = (settingsSel + SETTINGS_ROWS.length - 1) % SETTINGS_ROWS.length;
        if (SETTINGS_ROWS[settingsSel].id === 'textSpeed') { settingsPreviewChars = 0; }
      }
      else if (a === 'down') {
        settingsSel = (settingsSel + 1) % SETTINGS_ROWS.length;
        if (SETTINGS_ROWS[settingsSel].id === 'textSpeed') { settingsPreviewChars = 0; }
      }
      else if (a === 'left') { cycleSetting(id, -1); }
      else if (a === 'right' || a === 'confirm' || a === 'start') {
        if (id === 'controls') { settingsPage = 'controls'; }
        else if (id === 'credits') { settingsPage = 'credits'; creditsScroll = 0; }
        else if (id === 'reset') { resetSettings(); settingsNote = 'Settings reset to defaults.'; settingsPreviewChars = 0; }
        else if (id === 'back') { setScreen(screens.settings._returnTo || 'menu'); }
        else { cycleSetting(id, 1); }
      }
      else if (a === 'cancel' || a === 'menu') { setScreen(screens.settings._returnTo || 'menu'); }
    },
    update: function () {
      if (settingsPage === 'main' && SETTINGS_ROWS[settingsSel].id === 'textSpeed') {
        if (settingsPreviewChars < SETTINGS_PREVIEW_TEXT.length) {
          settingsPreviewChars = Math.min(SETTINGS_PREVIEW_TEXT.length, settingsPreviewChars + textSpeedChars());
        }
      }
    },
    draw: function () {
      if (settingsPage === 'controls') { drawControlsPage(); return; }
      if (settingsPage === 'credits') { drawCreditsPage(); return; }
      var id = SETTINGS_ROWS[settingsSel].id;
      var settingsIsAction = (id === 'controls' || id === 'credits' || id === 'reset' || id === 'back');
      drawTopBanner(topCtx, 'SETTINGS', settingsIsAction ? settingsLabel(id) + '. Saved on this device.' : settingsLabel(id) + ': ' + settingsValue(id) + '. Saved on this device.');
      /* Measure and draw at the same font: drawTopBanner leaves the
       * context at the subtitle fit size, and wrapping at that size
       * while drawing at 10px runs words off the right edge. */
      topCtx.font = '10px monospace';
      var lines = SETTINGS_DESC[id] || [];
      var y = 52;
      for (var i = 0; i < lines.length; i++) {
        var wrapped = wrapLines(topCtx, lines[i], W - 20);
        for (var j = 0; j < wrapped.length; j++) { drawText(topCtx, wrapped[j], 10, y, '#fff'); y += 12; }
        y += 4;
      }
      var preview = '';
      if (id === 'textSpeed') { preview = SETTINGS_PREVIEW_TEXT.slice(0, settingsPreviewChars); }
      else if (id === 'battleSpeed') { preview = 'Next battle opens at ' + options.battleSpeed + 'x.'; }
      else if (id === 'sound') { preview = options.sound ? 'Sound is ON. Music and effects play. Press A to hear a click.' : 'Sound is OFF. Music and effects are muted.'; }
      else if (id === 'brightness') { preview = 'Both screens are ' + options.brightness + ' right now.'; }
      else if (id === 'confirmPrompts') { preview = options.confirmPrompts ? 'New Game, Save and Quit will ask first.' : 'New Game, Save and Quit will not ask.'; }
      else if (id === 'controls') { preview = 'A opens the controls list.'; }
      else if (id === 'credits') { preview = 'A opens the music credits.'; }
      else if (id === 'reset') { preview = 'A resets every setting now.'; }
      else { preview = 'B returns to where you came from.'; }
      drawText(topCtx, 'PREVIEW', 10, 138, '#8888aa', '9px monospace');
      topCtx.font = '10px monospace'; /* V144: PREVIEW label leaks 9px into the measure; preview draws at 10px, so wrap at 10px or lines clip. */
      var pwrapped = wrapLines(topCtx, preview, W - 20);
      for (var k = 0; k < pwrapped.length && k < 2; k++) { drawText(topCtx, pwrapped[k], 10, 152 + k * 12, '#e8c838'); }
      if (settingsNote) { drawText(topCtx, settingsNote, 10, 178, '#7dff8a'); }
      clearScreen(bottomCtx, '#0a0a1e');
      var by = 8;
      for (var m = 0; m < SETTINGS_ROWS.length; m++) {
        var row = SETTINGS_ROWS[m];
        if (row.section) { drawText(bottomCtx, row.section, 10, by, '#8888aa', '9px monospace'); by += 10; }
        var label = (row.id === 'controls' || row.id === 'credits' || row.id === 'reset' || row.id === 'back') ? settingsLabel(row.id) : settingsLabel(row.id) + ': ' + settingsValue(row.id); /* V144: action rows have no value. */
        if (m === settingsSel) {
          bottomCtx.fillStyle = '#e8c838';
          bottomCtx.fillRect(6, by - 2, W - 12, 14);
          drawText(bottomCtx, '> ' + label, 10, by, '#101030', 'bold 10px monospace');
        } else { drawText(bottomCtx, '  ' + label, 10, by, '#fff'); }
        by += 14;
      }
      drawText(bottomCtx, 'Left/Right changes a row too.', 10, by + 2, '#8888aa', '9px monospace');
      drawBottomHint(bottomCtx, 'Up/Down pick  A: change  B: back');
    }
  };

  /* ---------- GRIMOIRE SCREEN ---------- */
  var grimoireSel = 0;
  var grimoireDetail = -1;
  /* V84 E-31: engine Grimoire Cutscenes sub-list. grimoireClipSel
   * is the clip cursor (-1 means the sub-list is not open);
   * grimoireClipDetail is the open clip summary index (-1 means
   * no summary open); grimoireClipPage pages a summary 9 lines
   * at a time. Levels mirror the overworld Grimoire: main list,
   * clip list, clip summary. V109: B-ADVANCE, same as the
   * overworld Grimoire: B turns a summary page and B on the last
   * page replays the clip; A does nothing on text. The runner
   * returns to the overworld field when the replay ends, not here.
   * grimoireDetailPage pages a plain entry detail the same way,
   * 9 lines at a time; the old code drew only the first 9 lines
   * and closed on any key, so long entries were truncated. */
  var grimoireClipSel = -1;
  var grimoireClipDetail = -1;
  var grimoireClipPage = 0;
  var grimoireDetailPage = 0;
  function grimoireCutsceneEntry(entries) {
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].id === 'cutscenes') { return { index: i, entry: entries[i] }; }
    }
    return { index: -1, entry: null };
  }
  function grimoireClipLines(ctx, clip) {
    var out = [];
    /* V91 D1: wrapped to the parchment card width (W - 28), not the
     * full canvas, so a summary line never crosses the card border. */
    (clip.summary || []).forEach(function (ln) { out = out.concat(wrapLines(ctx, ln, W - 28)); });
    return out;
  }
  /* V91 D1: Grimoire reskin onto the pause menu chrome. Navy panel
   * with a gold border, parchment cream entry cards, a small book
   * icon per entry, and the party screen portrait treatment (square
   * art plus drawPortraitFrame) for the shown entry. The Wildlife
   * entry shows the starter front art, the Bondkin entry shows the
   * bloodline art, every other entry shows a book glyph in the same
   * framed square. No new text here carries an em dash. */
  var GRIMOIRE_PARCHMENT = '#f2e8c8';
  var GRIMOIRE_INK = '#20242a';
  var GRIMOIRE_SUB = '#5d6d7e';
  var GRIMOIRE_GOLD = '#d9a441';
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
  function grimoirePortraitFor(entry) {
    if (!entry) { return null; }
    if (entry.id === 'wildlife') {
      var w = starterWildlife();
      try {
        var egg = hatchEggById((w && w.name) || 'whelp');
        return egg ? egg.front : null;
      } catch (e) { return null; }
    }
    if (entry.id === 'bondkin') {
      var blood = bloodlineDef();
      return blood ? blood.img : null;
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
    var path = grimoirePortraitFor(entry);
    ctx.fillStyle = '#14142a';
    ctx.fillRect(x, y, size, size);
    if (entry && entry.id === 'skyGalleons') {
      drawSkyGalleonTypesIcon(ctx, x, y, size);
    } else if (path) {
      drawImageOrNull(ctx, path, x, y, size, size);
    } else {
      drawGrimoireBookIcon(ctx, x + Math.floor(size / 2) - 8, y + Math.floor(size / 2) - 10, 16, 20, '#d9a441', GRIMOIRE_PARCHMENT);
    }
    drawPortraitFrame(ctx, x, y, size, size);
  }
  /* V149 IDENTITY INK: the kind word in a Grimoire title reads in
   * its identity color, dark shades so it holds on parchment and
   * on the selected gold row (Wildlife green, Bondkin blue). The
   * rest of the title keeps the row ink. */
  function drawGrimoireTitle(ctx, title, x, y, ink, font) {
    var words = ['Wildlife', 'Bondkin'];
    var kindColors = { Wildlife: '#145214', Bondkin: '#173a7d' };
    for (var wi = 0; wi < words.length; wi++) {
      var at = String(title).indexOf(words[wi]);
      if (at >= 0) {
        var pre = String(title).slice(0, at);
        var post = String(title).slice(at + words[wi].length);
        ctx.font = font;
        drawText(ctx, pre, x, y, ink, font);
        var kx = x + ctx.measureText(pre).width;
        drawText(ctx, words[wi], kx, y, kindColors[words[wi]], font);
        ctx.font = font;
        drawText(ctx, post, kx + ctx.measureText(words[wi]).width, y, ink, font);
        return;
      }
    }
    drawText(ctx, title, x, y, ink, font);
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
  screens.grimoire = {
    enter: function (data) {
      grimoireSel = 0;
      grimoireDetail = -1;
      grimoireClipSel = -1;
      grimoireClipDetail = -1;
      grimoireClipPage = 0;
      grimoireDetailPage = 0;
      screens.grimoire._returnTo = (data && data.returnTo) || 'menu';
    },
    onPress: function (a) {
      var entries = grimoireEntries();
      var cut = grimoireCutsceneEntry(entries);
      var clips = (cut.entry && cut.entry.clips) || [];
      /* V109 B-ADVANCE: clip summary open. B turns the page; B on
       * the last page replays the clip; X back to the clip list.
       * A does nothing on text, the same as the overworld Grimoire. */
      if (grimoireClipDetail >= 0) {
        var clip = clips[grimoireClipDetail];
        if (!clip) { grimoireClipDetail = -1; grimoireClipPage = 0; return; }
        if (a === 'menu') { grimoireClipDetail = -1; grimoireClipPage = 0; return; }
        if (a === 'cancel') {
          var total = grimoireClipLines(topCtx, clip);
          var pages = Math.max(1, Math.ceil(total.length / 9));
          if (grimoireClipPage < pages - 1) { grimoireClipPage++; return; }
          grimoireClipDetail = -1;
          grimoireClipPage = 0;
          grimoireClipSel = -1;
          grimoireDetail = -1;
          setScreen('storyScene', { sceneId: clip.replay });
        }
        return;
      }
      /* Clip list open: Up/Down moves the clip cursor, A opens the
       * summary, B or X back to the main list. */
      if (grimoireClipSel >= 0) {
        if (!clips.length) { grimoireClipSel = -1; return; }
        if (a === 'up') { grimoireClipSel = (grimoireClipSel + clips.length - 1) % clips.length; }
        else if (a === 'down') { grimoireClipSel = (grimoireClipSel + 1) % clips.length; }
        else if (a === 'confirm') { grimoireClipDetail = grimoireClipSel; grimoireClipPage = 0; }
        else if (a === 'cancel' || a === 'menu') { grimoireClipSel = -1; grimoireDetail = -1; }
        return;
      }
      /* V109 B-ADVANCE: plain entry detail, paged 9 lines at a time
       * like the clip summary. B turns the page; B on the last page
       * goes back to the list; X backs out at once. A does nothing
       * on text, the same as the overworld Grimoire. */
      if (grimoireDetail >= 0) {
        if (a === 'menu') { grimoireDetail = -1; grimoireDetailPage = 0; return; }
        if (a === 'cancel') {
          var shownD = entries[grimoireDetail];
          var allD = [];
          topCtx.font = '10px monospace';
          (shownD.lines || []).forEach(function (ln) { allD = allD.concat(wrapLines(topCtx, ln, W - 12 - 28)); });
          var pagesD = Math.max(1, Math.ceil(allD.length / 9));
          if (grimoireDetailPage < pagesD - 1) { grimoireDetailPage++; return; }
          grimoireDetail = -1;
          grimoireDetailPage = 0;
        }
        return;
      }
      if (a === 'up') { grimoireSel = (grimoireSel + entries.length - 1) % entries.length; }
      else if (a === 'down') { grimoireSel = (grimoireSel + 1) % entries.length; }
      else if (a === 'confirm') {
        grimoireDetail = grimoireSel;
        grimoireClipDetail = -1;
        grimoireClipPage = 0;
        grimoireDetailPage = 0;
        /* A on the Cutscenes entry opens the clip list when clips
         * are seen, else the plain intro lines. */
        if (cut.index === grimoireDetail && (clips || []).length) { grimoireClipSel = 0; }
        else { grimoireClipSel = -1; }
      }
      else if (a === 'cancel' || a === 'menu') { setScreen(screens.grimoire._returnTo || 'menu'); }
    },
    update: function () { textUpdate(); },
    draw: function () {
      var entries = grimoireEntries();
      var cut = grimoireCutsceneEntry(entries);
      var clips = (cut.entry && cut.entry.clips) || [];
      var shown = grimoireDetail >= 0 ? entries[grimoireDetail] : entries[grimoireSel];
      drawTopBanner(topCtx, 'GRIMOIRE', 'Wiki and contact book. Guide: ' + guideSummary() + '.');
      /* V91 D1: the shown page sits on a parchment card with a gold
       * border, a framed portrait at the left, and dark ink text.
       * The wrap font is set before every wrapLines call, so the
       * measured width is the drawn width and no line clips at the
       * right edge the way the old preview line did. */
      var cardX = 6, cardY = 42, cardW = W - 12, cardH = 148;
      drawGrimoireCard(topCtx, cardX, cardY, cardW, cardH);
      var pageTitle, pageSub, pageLines;
      if (grimoireClipDetail >= 0 && clips[grimoireClipDetail]) {
        /* Clip summary, paged 9 lines at a time. */
        var clip = clips[grimoireClipDetail];
        topCtx.font = '10px monospace';
        var all = grimoireClipLines(topCtx, clip);
        var pages = Math.max(1, Math.ceil(all.length / 9));
        var pg = Math.min(grimoireClipPage || 0, pages - 1);
        pageTitle = 'Cutscene: ' + clip.title;
        pageSub = (pages > 1) ? ('Page ' + (pg + 1) + ' / ' + pages) : 'Cutscene summary';
        pageLines = all.slice(pg * 9, (pg + 1) * 9);
      } else if (grimoireClipSel >= 0) {
        pageTitle = 'Cutscenes';
        pageSub = clips.length + ' seen. Pick one for its summary.';
        topCtx.font = '10px monospace';
        pageLines = wrapLines(topCtx, 'B on the last summary page replays the clip.', cardW - 28);
      } else {
        pageTitle = shown.title;
        pageSub = shown.sub;
        pageLines = [];
        topCtx.font = '10px monospace';
        if (grimoireDetail >= 0) {
          shown.lines.forEach(function (ln) { pageLines = pageLines.concat(wrapLines(topCtx, ln, cardW - 28)); });
          /* V109: plain detail pages 9 lines at a time, like the
           * clip summary, so long entries are read, not truncated. */
          var detailPages = Math.max(1, Math.ceil(pageLines.length / 9));
          var detailPg = Math.min(grimoireDetailPage || 0, detailPages - 1);
          pageLines = pageLines.slice(detailPg * 9, (detailPg + 1) * 9);
        } else {
          /* List preview: the sub already sits beside the portrait,
           * so the card body previews the first two detail lines
           * plus the open hint, instead of repeating the sub. */
          shown.lines.slice(0, 2).forEach(function (ln) { pageLines = pageLines.concat(wrapLines(topCtx, ln, cardW - 28)); });
          pageLines = pageLines.concat(wrapLines(topCtx, 'A: open this page. The Grimoire lists what you have met.', cardW - 28));
        }
      }
      var shownForPortrait = (grimoireClipDetail >= 0 || grimoireClipSel >= 0) ? (cut.entry || shown) : shown;
      drawGrimoirePortrait(topCtx, shownForPortrait, 14, 50, 40);
      var titlePx = 11;
      topCtx.font = 'bold ' + titlePx + 'px monospace';
      while (titlePx > 8 && topCtx.measureText(pageTitle).width > W - 62 - 14) {
        titlePx--;
        topCtx.font = 'bold ' + titlePx + 'px monospace';
      }
      drawGrimoireTitle(topCtx, pageTitle, 62, 52, '#101030', 'bold ' + titlePx + 'px monospace');
      topCtx.font = '9px monospace';
      var subLines = wrapLines(topCtx, pageSub, W - 62 - 14);
      for (var si = 0; si < subLines.length && si < 2; si++) {
        drawText(topCtx, subLines[si], 62, 68 + si * 11, GRIMOIRE_SUB, '9px monospace');
      }
      topCtx.fillStyle = GRIMOIRE_GOLD;
      topCtx.fillRect(14, 94, cardW - 28, 1);
      topCtx.font = '10px monospace';
      for (var i = 0; i < pageLines.length && i < 9; i++) {
        drawText(topCtx, pageLines[i], 14, 100 + i * 9, GRIMOIRE_INK, '10px monospace');
      }
      clearScreen(bottomCtx, '#0a0a1e');
      if (grimoireClipSel >= 0) {
        /* Bottom screen becomes the clip list: parchment cards in a
         * scrolling window of 9 rows, cursor centred, so all 18
         * clips fit. The count rides in the header, so no count line
         * collides with the hint strip. */
        drawText(bottomCtx, 'GRIMOIRE   Clip ' + (grimoireClipSel + 1) + ' / ' + clips.length, 10, 8, '#e8c838', '11px monospace');
        var win = 9;
        var start = 0;
        if (clips.length > win) { start = Math.max(0, Math.min(grimoireClipSel - 4, clips.length - win)); }
        for (var j = start; j < Math.min(clips.length, start + win); j++) {
          var cy = 22 + (j - start) * 17;
          var cSel = (j === grimoireClipSel);
          if (cSel) {
            bottomCtx.fillStyle = '#e8c838';
            bottomCtx.fillRect(6, cy, W - 12, 15);
          } else {
            bottomCtx.fillStyle = GRIMOIRE_PARCHMENT;
            bottomCtx.fillRect(6, cy, W - 12, 15);
            bottomCtx.strokeStyle = GRIMOIRE_GOLD;
            bottomCtx.lineWidth = 1;
            bottomCtx.strokeRect(6.5, cy + 0.5, W - 13, 14);
          }
          drawGrimoireBookIcon(bottomCtx, 11, cy + 3, 8, 10, cSel ? '#101030' : '#8a6d1f', cSel ? '#f2e8c8' : GRIMOIRE_PARCHMENT);
          drawText(bottomCtx, clips[j].title, 24, cy + 3, cSel ? '#101030' : GRIMOIRE_INK, '9px monospace');
        }
      } else {
        drawText(bottomCtx, 'GRIMOIRE', 10, 8, '#e8c838', '11px monospace');
        var win2 = 7;
        var start2 = 0;
        if (entries.length > win2) { start2 = Math.max(0, Math.min(grimoireSel - 3, entries.length - win2)); }
        for (var j2 = start2; j2 < Math.min(entries.length, start2 + win2); j2++) {
          var ey = 24 + (j2 - start2) * 21;
          var eSel = (j2 === grimoireSel);
          if (eSel) {
            bottomCtx.fillStyle = '#e8c838';
            bottomCtx.fillRect(6, ey, W - 12, 19);
          } else {
            bottomCtx.fillStyle = GRIMOIRE_PARCHMENT;
            bottomCtx.fillRect(6, ey, W - 12, 19);
            bottomCtx.strokeStyle = GRIMOIRE_GOLD;
            bottomCtx.lineWidth = 1;
            bottomCtx.strokeRect(6.5, ey + 0.5, W - 13, 18);
          }
          drawGrimoireBookIcon(bottomCtx, 11, ey + 4, 10, 12, eSel ? '#101030' : '#8a6d1f', eSel ? '#f2e8c8' : GRIMOIRE_PARCHMENT);
          drawGrimoireTitle(bottomCtx, entries[j2].title, 26, ey + 5, eSel ? '#101030' : GRIMOIRE_INK, '10px monospace');
        }
      }
      var hint;
      if (grimoireClipDetail >= 0) {
        topCtx.font = '10px monospace';
        var allH = grimoireClipLines(topCtx, clips[grimoireClipDetail] || { summary: [] });
        var pagesH = Math.max(1, Math.ceil(allH.length / 9));
        hint = (grimoireClipPage < pagesH - 1) ? 'B: next page ' + (grimoireClipPage + 1) + '/' + pagesH + '  X: back' : 'B: replay clip  X: back';
      } else if (grimoireClipSel >= 0) {
        hint = 'A: summary  B: back to the list';
      } else if (grimoireDetail >= 0) {
        /* V109: plain detail hint pages with B, like the overworld. */
        topCtx.font = '10px monospace';
        var allD2 = [];
        (shown.lines || []).forEach(function (ln) { allD2 = allD2.concat(wrapLines(topCtx, ln, W - 12 - 28)); });
        var pagesD2 = Math.max(1, Math.ceil(allD2.length / 9));
        hint = (pagesD2 > 1 && (grimoireDetailPage || 0) < pagesD2 - 1) ? 'B: next page ' + ((grimoireDetailPage || 0) + 1) + '/' + pagesD2 + '  X: back' : 'B: back to the list  X: back';
      } else {
        hint = 'A: open  B or X: back to the menu'; /* V191: engine Grimoire returns to menu; overworld footer says field */
      }
      drawBottomHint(bottomCtx, hint);
      drawTextBox(bottomCtx);
    }
  };

  /* ---------- MENU (X) ---------- */
  var menuSel = 0;
  /* V20 U15: the pause menu is the same 6 items however it is
   * opened. The overworld X menu (overworld.js) lists Party, Bag,
   * Grimoire, Monster Bank, Save, Settings, with no Quit. This
   * engine menu used to add a 7th item, "Quit to Title", so the
   * same menu showed 7 items after declining a guild card and 6
   * from the field. Quit is removed here so both menus match;
   * adding Quit to the overworld menu instead would need an
   * overworld.js edit, outside this file's scope. The confirmQuit
   * handler below stays as dead code in case Quit returns. */
  var MENU_ITEMS = ['Party', 'Jobs', 'Bag', 'Grimoire', 'Monster Bank', 'Save', 'Settings', 'World Tick'];
  /* V9-SYS: menu confirm mode. main, confirmSave (overwrite the save
   * on file), or confirmQuit (quit to title without saving). The
   * selection defaults to No, so an accidental A press changes
   * nothing. */
  var menuMode = 'main';
  var menuConfirmSel = 1;
  screens.menu = {
    enter: function () { menuSel = 0; menuMode = 'main'; menuConfirmSel = 1; },
    onPress: function (a) {
      if (textBox.active) { return; }
      /* V9-SYS: confirm modes eat every press until they resolve.
       * Up and Down flip Yes and No, B and X back out to the menu,
       * A on No backs out, A on Yes does the guarded action. */
      if (menuMode === 'confirmSave' || menuMode === 'confirmQuit') {
        if (a === 'up' || a === 'down') { menuConfirmSel = (menuConfirmSel + 1) % 2; }
        else if (a === 'cancel' || a === 'menu') { menuMode = 'main'; }
        else if (a === 'confirm') {
          if (menuConfirmSel === 0) {
            if (menuMode === 'confirmSave') {
              menuMode = 'main';
              var ok = saveGame();
              showText([ok ? 'Saved. Do not turn off the power.' : 'Save failed.'], null, function () { setScreen('menu'); });
            } else {
              menuMode = 'main';
              setScreen('title');
            }
          } else { menuMode = 'main'; }
        }
        return;
      }
      if (a === 'up') { menuSel = (menuSel + MENU_ITEMS.length - 1) % MENU_ITEMS.length; }
      else if (a === 'down') { menuSel = (menuSel + 1) % MENU_ITEMS.length; }
      else if (a === 'cancel' || a === 'menu') { setScreen('overworld'); }
      else if (a === 'confirm') {
        var pick = MENU_ITEMS[menuSel];
        if (pick === 'Party') { setScreen('party', { returnTo: 'menu' }); }
        else if (pick === 'Jobs') { setScreen('jobs', { returnTo: 'menu' }); }
        else if (pick === 'Bag') { setScreen('bag', { returnTo: 'menu' }); }
        else if (pick === 'Grimoire') { setScreen('grimoire', { returnTo: 'menu' }); }
        else if (pick === 'Monster Bank') {
          /* MENU-BANK fix: the bank screen existed but had no menu entry.
           * Locked line is A9 verbatim. Unlock flag is set by the
           * monster_bank_stop story scene (unlockMonsterBank hook). */
          if (!getFlag('monsterBankUnlocked')) {
            showText(['The Monster Bank unlocks on the road to Saltquay. Broker Voss waits at the Saltquay branch.'], null);
          } else {
            /* Back from the bank returns to the overworld in field
             * mode, not to the menu. setScreen('overworld') clears
             * the stale pause-menu mode on the way back. */
            setScreen('monsterBank', { returnTo: 'overworld' });
          }
        }
        else if (pick === 'Save') {
          /* V9-SYS: saving over a save on file asks first, unless
           * Confirm prompts is OFF in Settings. First save of a
           * session has nothing to overwrite, so it saves straight
           * away either way. */
          if (hasSave() && options.confirmPrompts) { menuMode = 'confirmSave'; menuConfirmSel = 1; }
          else {
            var ok = saveGame();
            showText([ok ? 'Saved. Do not turn off the power.' : 'Save failed.'], null, function () { setScreen('menu'); });
          }
        }
        else if (pick === 'World Tick') { setScreen('worldTick', { returnTo: 'menu' }); }
        else if (pick === 'Settings') { setScreen('settings', { returnTo: 'menu' }); }
        else if (pick === 'Quit to Title') {
          /* V9-SYS: quitting never saves. The confirm says so, and
           * No or B leaves the player in the game, untouched. With
           * Confirm prompts OFF, quitting goes straight to title. */
          if (options.confirmPrompts) { menuMode = 'confirmQuit'; menuConfirmSel = 1; }
          else { setScreen('title'); }
        }
      }
    },
    update: function () { textUpdate(); },
    draw: function () {
      drawBannerOverBg(topCtx, 'assets/ov3_menu_bg.png', 'MENU', state.trainer.name + '  Lv ' + (state.trainer.level || (state.flags && state.flags.prologueLevel) || 1) + '  Cr ' + fmtCr(state.wallet.cr)); /* V55: grouped like the tick header. */
      drawText(topCtx, 'Guide: ' + guideSummary() + '.', 10, 52, '#c8c8e8');
      drawText(topCtx, 'Monster Bank: branches in every town.', 10, 66, '#c8c8e8');
      /* Menu panel art backs the bottom screen list. The list starts
       * at y38 and x24 so every item sits inside the art's blue
       * panel instead of straddling its top gold border or its left
       * gold edge. */
      drawScreenBg(bottomCtx, 'assets/ov3_menu_panel.png');
      if (menuMode === 'confirmSave') {
        drawConfirmPanel(bottomCtx, 'OVERWRITE SAVE?', [
          'Your saved game will be replaced by',
          'this session. The old save cannot',
          'be brought back.'
        ], menuConfirmSel);
      } else if (menuMode === 'confirmQuit') {
        drawConfirmPanel(bottomCtx, 'QUIT TO TITLE?', [
          'Any progress since your last save',
          'will be lost. Quitting does not',
          'save the game.'
        ], menuConfirmSel);
      } else {
        drawMenuList(bottomCtx, '', MENU_ITEMS, menuSel, 38, false, 24);
        drawBottomHint(bottomCtx, 'X or B: close');
      }
      drawTextBox(bottomCtx);
    }
  };

  /* ---------- Main loop: 60 Hz ---------- */
  var lastFrame = 0;
  function loop(t) {
    requestAnimationFrame(loop);
    if (t - lastFrame < 16) { return; }
    lastFrame = t;
    var s = screens[currentScreen];
    if (!delegatedScreen) {
      if (s && s.update) { s.update(t); }
      if (s && s.draw) { s.draw(t); }
    }
    screenTransDraw();
    if (currentScreen === 'overworld' && !delegatedScreen) { state.playtimeSec += 1 / 60; }
  }

  /* ---------- Init and public API ---------- */
  var initDone = false;
  function init() {
    if (initDone) { return; }
    initDone = true;
    setupCanvases();
    setupControls();
    /* V32 mobile: wire the HTML control bar at boot, not at first
     * overworld entry. setupControls() returns early because the bar
     * ships statically in index.html, and the only other wiring
     * (overworld init/start) runs ~15 minutes in, so a phone player
     * soft-locked on the intro cutscene with dead buttons. The v27
     * handlers already route pre-overworld input correctly
     * (htmlDirDown falls through to FED13.press when the overworld
     * is not running; htmlActionDown always calls FED13.press), and
     * the htmlControlsWired guard makes repeat calls safe, so the
     * later overworld init/start calls are no-ops. One wiring only:
     * do NOT add a second engine-side pointerdown wiring here. */
    try {
      if (window.FED13 && window.FED13.overworld && typeof window.FED13.overworld.wireHtmlControls === 'function') {
        window.FED13.overworld.wireHtmlControls();
      }
    } catch (e) {}
    setupKeyboard();
    if (window.FED13) {
      window.FED13.screens = { top: topCanvas, bottom: bottomCanvas };
      window.FED13.canvasTop = topCanvas;
      window.FED13.canvasBottom = bottomCanvas;
      window.FED13.getScreen = function (which) { return which === 'bottom' ? bottomCanvas : topCanvas; };
      /* FIX BATCH (battle1v1 canvas): the battle module stops the
       * overworld itself on the direct overworld entry path, where the
       * engine startBattle1v1 stop above never runs. This helper also
       * clears the delegated overworld flag so the return to the
       * overworld re-inits it (key handlers and D-pad included). */
      window.FED13._stopOverworldForBattle = function () {
        try { if (window.FED13.overworld && typeof window.FED13.overworld.stop === 'function') { window.FED13.overworld.stop(); } } catch (e) {}
        delegatedOverworldStarted = false;
      };
      window.FED13.engine = {
        showDialogue: function (line, next, scene) {
          /* Staged scene: the line names its beat, the top screen draws
           * that beat. A scene without staging clears the frame. */
          if (scene && scene.staging && scene.staging.beats && typeof line.beat === 'number') {
            setStaging(scene.staging.beats, line.beat);
          } else {
            clearStaging();
          }
          /* Main Mission 1: the first line of the board scene opens
           * the DS mission card instead of a plain text box. Accept
           * continues the board lines on the card screen. Decline
           * walks away and the board lines never play. Later lines
           * of the same scene play as normal text on the card screen. */
          if (scene && scene.jobBoardCard && line && scene.lines && scene.lines[0] &&
              line.text === scene.lines[0].text) {
            var st = window.FED13.state;
            var already = !!(st && st.flags && st.flags.mainMission1Accepted);
            showMissionCard(scene.jobBoardCard, {
              story: true,
              alreadyAccepted: already,
              onAccept: function () { if (typeof next === 'function') { next(); } },
              /* V65 H2: declining used to be an empty function, so the
               * board closed and the chain stopped in silence. Play
               * the decline scene through the story runner instead:
               * its next is null, so the runner returns to the
               * Saltquay overworld field when its lines finish. */
              onDecline: function () { startStoryScene('job_board_mm1_decline'); }
            });
            return;
          }
          var who = (line && line.speakerName) ? line.speakerName + ': ' : '';
          var text = who + ((line && line.text) || '');
          showText([text], (line && line.portrait) || null, function () { if (typeof next === 'function') { next(); } }, (line && line.speakerName) || null);
        },
        playRoadDown: playRoadDownCinematic,
        roadDownCinematic: ROAD_DOWN_CINEMATIC,
        cutsceneVideo: cutsceneVideoState,
        staging: {
          set: setStaging,
          clear: clearStaging,
          current: currentStagingBeat,
          drawFrame: drawStagingFrame,
          drawBag: drawBagImage,
          /* W9 v11: read-only cutscene motion probe. Reports the
           * live pan, beat age and crossfade so a driver can prove
           * the top screen moves without reading pixels. */
          motion: function () {
            return {
              key: stagingAnim.key,
              mood: stagingAnim.mood,
              panX: +stagingAnim.panX.toFixed(2),
              panY: +stagingAnim.panY.toFixed(2),
              fade: +stagingAnim.fade.toFixed(2),
              elapsed: (stagingAnim.lastT || 0) - stagingAnim.start,
              map: cutsceneMapAnim.map,
              mapFade: +cutsceneMapAnim.fade.toFixed(2),
              zoom: +cutsceneCurrentZoom(Date.now()).toFixed(3),
              shakeMag: cutsceneCam.shakeMag,
              flash: +cutsceneFlashAlpha(Date.now()).toFixed(3),
              letterbox: +cutsceneCam.letterbox.toFixed(2),
              holdMsLeft: cutsceneHoldMsLeft(),
              card: cutsceneCam.cardTitle
            };
          }
        },
        showMissionCard: showMissionCard,
        getMainMission1Card: getMainMission1Card,
        /* V9-SYS: read-only verification probe for the Are you sure?
         * confirms. The driver reads this to assert a panel is open
         * (title confirmNewGame, menu confirmSave / confirmQuit,
         * story eggConfirm) and that Cancel / No left it closed. It
         * reports state only and changes nothing. */
        confirmState: function () {
          return {
            title: titleMode,
            titleSel: titleConfirmSel,
            menu: menuMode,
            menuSel: menuConfirmSel,
            story: storyPlay ? storyPlay.phase : null,
            eggSel: storyEggConfirmSel,
            bank: bankPhase,
            bankSellId: bankSellId
          };
        },
        /* FIX BATCH B1: the one story battle consumer, shared by the
         * engine story runner and the overworld trigger chain. */
        startSceneBattle: dispatchStoryBattle,
        /* V16 TRIAL RUNNER: read-only probe for the trial check, heal
         * and result screen. Reports state only and changes nothing. */
        trialStatus: function () {
          return {
            check: trialCheckRecord,
            result: trialResultRecord,
            party: (state.party || []).map(function (p) { return { name: p.name, kind: p.kind, hp: p.hp, maxHp: p.maxHp }; })
          };
        }
      };
    }
    syncPlayerProfile();
    loadGame();
    adoptRememberedBattleSpeed();
    applySettings();
    /* V160 INTRO FIX: preload the real title art first, in draw
     * order, before the creation portraits. The old line preloaded
     * only the fallback background, so the cover, logo, frame, and
     * press-start art all started late and competed with each
     * other while the intro panel sat dark. */
    loadImage('assets/intro-cutscene-cover.webp');
    loadImage('assets/worlds-atmosphere-perfect.webp');
    loadImage('assets/cover_figure.png');
    loadImage('assets/ov3_title_logo.png');
    loadImage('assets/ov3_title_frame.png');
    loadImage('assets/ov3_press_start.png');
    loadImage('assets/ov4_portrait_trainer_girl_solar.png');
    loadImage('assets/ov4_portrait_trainer_boy_solar.png');
    loadImage('assets/ov4_portrait_trainer_girl_polar.png');
    loadImage('assets/ov4_portrait_trainer_boy_polar.png');
    if (state && state.trainer && state.trainer.name) {
      /* A save exists. Title screen offers Continue. */
    } else {
      state = freshState();
    }
    window.FED13.state = state;
    setScreen('splash');
    requestAnimationFrame(loop);
  }

  window.FED13 = {
    version: VERSION,
    buildIteration: BUILD_ITERATION,
    state: state,
    get stateRef() { return state; },
    CLASSES: CLASSES,
    CLASS_GROUPS: CLASS_GROUPS,
    CLASS_ICONS: CLASS_ICONS,
    classesInGroup: classesInGroup,
    BLOODLINES: BLOODLINES,
    GRIMOIRES: GRIMOIRES,
    GUIDE_FORMS: GUIDE_FORMS,
    GUIDE_GRIMOIRES: GUIDE_GRIMOIRES,
    ARC_BONDKIN_NAMES: ARC_BONDKIN_NAMES,
    STARTER_DEFS: STARTER_DEFS,
    grimoireEntries: grimoireEntries,
    guideSummary: guideSummary,
    PRONOUNS: PRONOUNS,
    EGGS: EGGS,
    WALLET_CAP: WALLET_CAP,
    ITEM_MAX: ITEM_MAX, /* V77 STORAGE: 1,098 per item type. */
    PARTY_TOTAL_MAX: PARTY_TOTAL_MAX, /* V77 STORAGE: player + 5 Bondkin + 5 monsters. */
    showText: showText,
    showMissionCard: showMissionCard,
    getMainMission1Card: getMainMission1Card,
    setScreen: setScreen,
    saveGame: saveGame,
    ensureTick: ensureTick,
    healPartyFull: healPartyFull, /* V51 TICK: test hook, exposes Petra's heal. */
    storyPlay: function () { return (typeof storyPlay !== 'undefined' && storyPlay) ? { sceneId: storyPlay.sceneId, phase: storyPlay.phase, choiceSel: storyPlay.choiceSel } : null; }, /* V51 TICK: read-only probe hook. */
    loadGame: loadGame,
    hasSave: hasSave,
    addCr: addCr,
    monsterBank: monsterBankApi,
    setFlag: setFlag,
    getFlag: getFlag,
    newGame: startNewGame,
    playCutscene: playCutscene,
    playHatchSequence: playHatchSequence,
    hatchEggById: hatchEggById,
    playRoadDownCinematic: playRoadDownCinematic,
    roadDownCinematic: ROAD_DOWN_CINEMATIC,
    coldOpen: COLD_OPEN,
    startColdOpenFarewell: function () { setScreen('intro', { farewell: true }); },
    startBattle1v1: startBattle1v1,
    startColdOpenBattle: startColdOpenBattle,
    playColdOpenFarewell: playColdOpenFarewell,
    startGridBattle: startGridBattle,
    getPartySlots: getPartySlots,
    addArcBondkinToParty: addArcBondkinToParty,
    press: press,
    init: init,
    get currentScreen() { return currentScreen; },
    get options() { return options; },
    audio: audioApi,
    /* W5 v11: read-only settings probe for verification. Reports the
     * stored settings plus what they actually do right now: the
     * typewriter rate, the canvas filter, and whether sound plays. */
    getSettings: function () {
      return {
        textSpeed: options.textSpeed,
        charsPerFrame: textSpeedChars(),
        sound: options.sound,
        audioPlays: audioApi.enabled(),
        battleSpeed: options.battleSpeed,
        confirmPrompts: options.confirmPrompts,
        brightness: options.brightness,
        filter: brightnessFilter(),
        textActive: textBox.active,
        textChars: textBox.charsShown,
        textLen: (textBox.lines[textBox.lineIndex] || '').length,
        stored: (function () { try { return localStorage.getItem(SETTINGS_KEY); } catch (e) { return null; } })()
      };
    },
    /* W5 v11: the hook other screens use to open Settings. The
     * overworld pause menu calls this with 'overworld' so B returns
     * to the field; the title menu uses 'title', the engine pause
     * menu uses 'menu'. */
    openSettings: function (returnTo) { setScreen('settings', { returnTo: returnTo || 'menu' }); }
  };

  /* Keep window.FED13.state live: refresh the reference on load. */
  var _loadGame = loadGame;
  window.FED13.loadGame = function () {
    var r = _loadGame();
    window.FED13.state = state;
    syncPlayerProfile();
    return r;
  };

  /* BUILD PATCH: index.html calls FED13.init() on load, so the engine
   * does not auto start here. Loading engine.js alone does not start
   * the game. */
})();
