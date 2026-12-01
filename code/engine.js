/* FED-13 DS Engine
   Plain JavaScript. No frameworks. No libraries.
   Nintendo DS layout: two 256x192 screens, scaled 2x.
   Top screen: action. Bottom screen: commands and text.
   60 Hz render loop. 16 color friendly palettes.
   All asset paths are relative: assets/<filename>
   Save slot: localStorage key fed13_save_v1
   Story: King Malachar Duskspire sits above The Thirteen as the 14th.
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
  var SCALE = 1.75;
  var SAVE_KEY = 'fed13_save_v1';
  var VERSION = '4.0.0-overhaul';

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
      monsterBank: null,   /* Roster 24, deploy 6, sales. Built by ensureMonsterBank. */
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
      var subFont = '10px monospace';
      ctx.font = subFont;
      if (ctx.measureText(sub).width > W - 20) { subFont = '8px monospace'; }
      drawText(ctx, sub, 10, 34, '#ffffff', subFont);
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
      if (currentScreen === 'title') { press('start'); }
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
    return 'rgba(10,10,40,0.45)';                                /* night */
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
    speedSetting: 'slow'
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
  function showText(lines, portrait, onDone, speaker) {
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
  }
  function textAdvance() {
    if (!textBox.active) { return false; }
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
  var IDENTITY_BONDKIN_NAMES = ['aelindra', 'pip', 'halden', 'marnie', 'cinder'];
  var IDENTITY_WILDLIFE_NAMES = ['whelp', 'puk', 'mandragora', 'ghoul'];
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
  /* V39 L5: per-clip park points. The default 0.75 parks before the
   * fade out, but the Ghoul clip fades out early (bright plateau
   * ends near 7.0 s of 10.0 s, file-frame mean 83.4 at 5.0 s,
   * 54.0 at 7.75 s), so its 75 percent park lands on a dim frame.
   * Park this clip only at 0.50 instead. No other clip has an
   * override, so every other clip still parks at 0.75. */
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
        /* V35: every clip fades out to black over its last ~2 s, so
         * letting it run to the end parks on black, and the old
         * loop replayed that black seam forever. Pause at 75
         * percent, before the fade out, and hold that bright frame.
         * A pause needs no seek, so it holds on any host.
         * V39 L5: a clip with a park override in
         * cutsceneVideoParkAt parks at its own fraction instead. */
        if (cutsceneVideoHeld) { return; }
        try {
          var parkAt = cutsceneVideoParkAt[cutsceneVideoSrc] || 0.75;
          if (v.duration && isFinite(v.duration) && v.currentTime >= v.duration * parkAt) {
            cutsceneVideoHeld = true;
            cutsceneVideoLogEv(parkAt === 0.75 ? 'hold75' : 'holdPark');
            v.pause();
          }
        } catch (e) {}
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
      }
      return false;
    }
    if (cutsceneVideoSrc !== path) {
      videoBlendAt = 0;
      cutsceneVideoSrc = path;
      cutsceneVideoBad = false;
      cutsceneVideoHeld = false;
      cutsceneVideoLoadAt = Date.now();
      try {
        v.pause();
        v.src = path;
        v.load();
        var pr = v.play();
        if (pr && typeof pr.catch === 'function') { pr.catch(function () {}); }
      } catch (e) {}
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
      /* V58 PER-FRAME PARK: the timeupdate listener below fires
       * at about 4 Hz, so it parked up to a quarter second past
       * the target (0.771-0.775 seen vs 0.75, Ghoul 0.551 vs
       * 0.50). This draw runs every frame, so pause on the first
       * frame at or past the target instead. The target is
       * untouched: 0.75 everywhere, 0.50 for the Ghoul clip. The
       * timeupdate listener stays as a backstop. */
      if (!cutsceneVideoHeld) {
        try {
          var parkAt = cutsceneVideoParkAt[cutsceneVideoSrc] || 0.75;
          if (v.duration && isFinite(v.duration) && v.currentTime >= v.duration * parkAt) {
            cutsceneVideoHeld = true;
            cutsceneVideoLogEv(parkAt === 0.75 ? 'hold75' : 'holdPark');
            v.pause();
          }
        } catch (e) {}
      }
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
  var currentScreen = 'title';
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
       * release after one tile step (170 ms) plus a frame. */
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
  var MENU_SCREENS = { title: true, settings: true, menu: true, party: true, bag: true, grimoire: true, monsterBank: true, jobBoard: true, worldTick: true, creation: true, egg: true, trialCheck: true, trialResult: true, storyScene: true };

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
    if (textBox.active && (action === 'confirm' || action === 'start')) {
      /* V41 AUDIO: advancing a dialogue line confirms it. */
      try { audioApi.playSfx('confirm'); } catch (e) {}
      textAdvance();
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
    if (name !== currentScreen) { screenTransStart(name); }
    /* V34: only the cutscene and story screens draw video. Any
     * other screen stops the clip, so a cutscene video never keeps
     * playing behind a battle, the overworld, or the title. */
    if (name !== 'cutscene' && name !== 'storyScene') {
      try { cutsceneVideoClear(); } catch (e) {}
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
  }

  /* ---------- Shared menu drawing ---------- */
  function drawMenuList(ctx, title, items, selected, y0, showIndex, x0) {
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
        var barW = (W - (tx - 4) - 6) * cutsceneEaseOutCubic(Math.min(1, (Date.now() - menuSelAnim.at) / 180) * 0.6 + 0.4);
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
    drawBottomHint(ctx, 'Up/Down pick. A: confirm  B: no');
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
  function stopFanfare() {
    fanfareActive = false;
    if (fanfareResumeTimer) { clearTimeout(fanfareResumeTimer); fanfareResumeTimer = null; }
    if (fanfareEl) {
      try { fanfareEl.pause(); } catch (e) {}
      try { if (fanfareEl.currentTime > 0) { fanfareEl.currentTime = 0; } } catch (e) {}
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
      if (musicEl && !musicEl.paused) { try { musicEl.pause(); } catch (e) {} }
      return false;
    }
    var el = fanfareElement();
    if (!el) { return false; }
    pendingMusicTrack = null;
    try {
      if (musicEl && !musicEl.paused) { try { musicEl.pause(); } catch (e) {} }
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
         * requestfailed. Defer the pending start 100ms, long
         * enough for the gesture's screen switch to land first:
         * playMusic for the new screen clears pendingMusicTrack,
         * and the deferred start then sees nothing pending and
         * stays silent, so title-theme is never fetched. A gesture
         * that switches no screen leaves the pending track
         * standing and it plays as before, a beat later. */
        var track = pendingMusicTrack;
        setTimeout(function () {
          if (pendingMusicTrack === track) { audioApi.playMusic(track); }
        }, 100);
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
        if (musicEl && !musicEl.paused) { try { musicEl.pause(); } catch (e) {} }
        return false;
      }
      var el = musicElement();
      if (!el) { return false; }
      pendingMusicTrack = null;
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
        if (musicEl && !musicEl.paused) { try { musicEl.pause(); } catch (e) {} }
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
      if (ow.mapId === 'gatehollow' || ow.mapId === 'dreamrest' || ow.mapId === 'cragfall' || ow.mapId === 'saltquay') { return 'town-overworld'; }
      return null;
    },
    playMusicForOverworld: function () {
      var track = audioApi.musicForOverworld();
      if (track) { return audioApi.playMusic(track); }
      return false;
    },
    musicForScreen: function (name, data) {
      if (name === 'title') { return 'title-theme'; }
      if (name === 'intro') { return 'emotional-cutscene'; }
      if (name === 'settings' || name === 'menu' || name === 'party' || name === 'bag' || name === 'grimoire' || name === 'monsterBank' || name === 'jobBoard') { return 'shop-menu'; }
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
    if (!img.complete || img.naturalWidth === 0 || img._missing) {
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
      /* Dark void with a slow blue glow behind the cover figure. */
      var g = ctx.createRadialGradient(128, 92, 8, 128, 92, 110);
      g.addColorStop(0, 'rgba(80,120,255,' + (0.35 + 0.3 * pulse) + ')');
      g.addColorStop(0.6, 'rgba(40,40,120,0.25)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      drawTitleStars(ctx, t, 1, 1);
    }
    /* Bottom shade so the logo stays readable over the art. */
    var shade = ctx.createLinearGradient(0, 110, 0, H);
    shade.addColorStop(0, 'rgba(5,5,15,0)');
    shade.addColorStop(1, 'rgba(5,5,15,0.85)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 110, W, H - 110);
    /* Game logo art over the y108-192 zone, 224x84 keeps the art's
     * own 512x192 aspect. Falls back to the canvas FED-13 text. */
    var logoOk = drawImageOrNull(ctx, 'assets/ov3_title_logo.png', 16, 108, 224, 84);
    if (!logoOk) {
      /* Gold halo behind the logo, breathing with the same pulse. */
      var halo = ctx.createRadialGradient(128, 158, 4, 128, 158, 90);
      halo.addColorStop(0, 'rgba(232,200,56,' + (0.10 + 0.12 * pulse) + ')');
      halo.addColorStop(1, 'rgba(232,200,56,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(38, 118, 180, 74);
      /* Game logo with a slow glow pulse. */
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = 'bold 34px monospace';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#101030';
      ctx.strokeText('FED-13', 128, 168);
      ctx.shadowColor = '#e8c838';
      ctx.shadowBlur = 6 + 12 * pulse;
      ctx.fillStyle = '#f8f0c8';
      ctx.fillText('FED-13', 128, 168);
      ctx.restore();
    }
    for (var lsi = 0; lsi < 5; lsi++) {
      var la = t / 2600 + lsi * 1.26;
      var lx = 128 + Math.cos(la) * 92, ly = 150 + Math.sin(la) * 26;
      var ltw = 0.5 + 0.5 * Math.sin(t / 400 + lsi * 2);
      ctx.fillStyle = 'rgba(255,230,140,' + (0.3 + 0.5 * ltw).toFixed(3) + ')';
      ctx.fillRect(Math.floor(lx), Math.floor(ly), 2, 2);
    }
    drawTitleFrame(ctx);
    /* Tagline, always drawn under the FED-13 logo: it used to live
     * only in the no-logo fallback above, so the published title
     * with the logo art showed no tagline at all. It sits on its own
     * dark tab over the frame bottom ornament band (drawn after the
     * frame), so no frame ornament crosses a letter. */
    /* Tagline on a gold tab over the frame bottom ornament band,
     * dark text on gold so it reads as a DS title ribbon. */
    ctx.fillStyle = '#e8c838';
    ctx.fillRect(44, 178, 168, 14);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = '#101030';
    ctx.fillText('A MONSTER TRAINER TALE', 128, 180);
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
    var alpha = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t / 500));
    var pressBob = Math.sin(t / 500) * 1.5;
    var pressScale = 1 + 0.03 * Math.sin(t / 500);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(128, 47 + pressBob); ctx.scale(pressScale, pressScale); ctx.translate(-128, -47);
    if (!drawImageOrNull(ctx, 'assets/ov3_press_start.png', 76, 34, 104, 26)) {
      ctx.fillStyle = '#fff';
      ctx.font = '12px monospace';
      ctx.textAlign = 'center';
      ctx.shadowColor = '#e8c838';
      ctx.shadowBlur = 8;
      ctx.fillText('PRESS START', 128, 42);
    }
    ctx.restore();
    ctx.textAlign = 'left';
    /* DS menu panel: dark navy field with a gold border behind the
     * menu list, so the title menu reads as a framed DS menu, not
     * bare text on stars. */
    ctx.fillStyle = '#0b0b20';
    ctx.fillRect(6, 66, W - 12, 52);
    ctx.strokeStyle = '#d9a441';
    ctx.lineWidth = 1;
    ctx.strokeRect(6.5, 66.5, W - 13, 51);
    drawMenuList(ctx, '', titleItems(), titleSel, 68, false);
    /* V20 U16: version line in the old dead gap, centred, dim grey. */
    ctx.font = '8px monospace';
    var verText = 'Version ' + VERSION;
    var verW = ctx.measureText(verText).width;
    drawText(ctx, verText, 128 - Math.floor(verW / 2), 130, '#555577', '8px monospace');
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(32, 142, W - 64, 1);
    /* Tagline inset to x 42: the frame art covers the left 20 px,
     * and its bottom corner ornament reaches further right still,
     * so the old x 32 start lost the left stroke of the "w" of
     * "watches" behind it. */
    drawText(ctx, 'King Malachar Duskspire', 42, 150, '#c8c8e8');
    drawText(ctx, 'watches from the Crownspire.', 42, 162, '#c8c8e8');
    drawText(ctx, '(c) 2026 FED-13', 42, 178, '#555577');
    drawTitleFrame(ctx);
    drawTextBox(ctx);
  }

  screens.title = {
    enter: function () { titleSel = 0; titleMode = 'menu'; },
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
      'Mankind, Bondkin, and Wildlife rise together to defend their land.'
    ], null, introStartBeat1);
  }
  function introStartBeat1() {
    introStage = 1;
    introMarenAt = Date.now();
    introMarenDustAt = 0;
    cutsceneLetterbox(true);
    introBeat([
      'So this is Earth. Small skies. Loud little defenders. I had heard so much more.',
      'Oh, good. You give orders. That makes this fun. Come at me, all of you.'
    ], COLD_OPEN.portrait, introStartBeat2);
  }
  function introStartBeat2() {
    introStage = 2;
    introCloseAt = Date.now();
    introBeat([
      'Hold the line! Mankind in front! Bondkin, guard the flanks! Wildlife, watch the sky!',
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
      topCtx.fillText('ONE YEAR LATER', 128, 88);
      topCtx.fillStyle = 'rgba(232,200,56,0.9)';
      topCtx.fillRect(128 - 52 * cardA, 96, 104 * cardA, 2);
      topCtx.textAlign = 'left';
      topCtx.font = '10px monospace';
      topCtx.globalAlpha = cardA * cutsceneEaseOutCubic(Math.max(0, (Date.now() - introCardAt - 250) / 350));
      topCtx.fillStyle = '#8888aa';
      topCtx.fillText('One year of waiting. One year of training.', 18, 112);
      topCtx.restore();
      clearScreen(bottomCtx, '#000');
      drawText(bottomCtx, 'Press A to begin creation.', 10, 90, '#e8c838');
      return;
    }
    drawTopBanner(topCtx, 'THE COLD OPEN', 'Realm Map. The day the darkness came.');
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
        topCtx.save();
        if (defFaint > 0) { topCtx.globalAlpha = 1 - defFaint; }
        topCtx.translate(defX + 16, defY + 32);
        topCtx.rotate(-0.15 * defFaint);
        topCtx.translate(-(defX + 16), -(defY + 32));
        introDrawOwFrame(topCtx, 'assets/g_defender.png', 0, 0, defX, defY, 32, 32);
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
      introDrawOwFrame(topCtx, COLD_OPEN.entranceSprite, 0, 0, introMarenX, 96 + marenBob + marenHop, 48, 48);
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
      drawImageOrNull(topCtx, COLD_OPEN.battleSprite, 88 - (breathe - 80) / 2 + closeShake, 56 - (breathe - 80) / 2, breathe, breathe);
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
   * player answers Yes or No. Selection defaults to Yes (0), so a
   * player pressing confirm straight through picks the egg and moves
   * on. This is the one confirm that defaults Yes: picking an egg is
   * forward progress, not a destructive action, and the old No
   * default trapped a player who just pressed A into a loop back to
   * the choice list with nothing picked. Down still reaches No, and
   * B still backs out. The destructive guards (title New Game,
   * menu save / quit, bank sell) keep their No default. */
  var storyEggConfirmSel = 0;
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
   * dismiss pays the bounty; the loss dismiss sends the player
   * home to Gatehollow (V21), and the retry is the walk back to
   * Saltquay and the guild door. */
  var trialCheckRecord = null;
  var trialResultRecord = null;
  function trialPartyStatus() {
    var slots = [];
    try { slots = getPartySlots(); } catch (e) { slots = []; }
    var members = [];
    for (var i = 0; i < (state.party || []).length; i++) {
      var p = state.party[i];
      if (!p) { continue; }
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
  }
  function showTrialResult(won, rewardCr, result, onDone) {
    trialResultRecord = {
      won: won, rewardCr: rewardCr || 0,
      rounds: (result && result.rounds) || 0,
      survivors: (result && result.survivors) || []
    };
    setScreen('trialResult', {
      won: won, rewardCr: rewardCr || 0, rounds: trialResultRecord.rounds, onDone: onDone
    });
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
      drawTopBanner(topCtx, 'TRIAL BATTLE 1', 'Saltquay harbor hall. Maren Saltwright waits.');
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
      drawTopBanner(topCtx, 'TRIAL BATTLE 1', 'Main Mission 1. Maren Saltwright.');
      drawText(topCtx, d.won ? 'VICTORY' : 'DEFEAT', 10, 52, d.won ? '#e8c838' : '#e84a3a', 'bold 20px monospace');
      drawImageOrNull(topCtx, 'assets/p_maren.png', 196, 48, 48, 48);
      drawPortraitFrame(topCtx, 196, 48, 48, 48);
      drawText(topCtx, 'Maren Saltwright', 10, 84, '#ff6a5a', 'bold 11px monospace');
      if (d.won) {
        drawText(topCtx, 'Maren Saltwright is beaten.', 10, 102, '#ffffff');
        drawText(topCtx, 'Bounty: ' + fmtCr(d.rewardCr) + ' Cr.', 10, 116, '#ffe98a');
        drawText(topCtx, 'The harbor pen breaks.', 10, 130, '#ffffff');
        drawText(topCtx, 'The first sky lane opens.', 10, 144, '#ffffff');
      } else {
        drawText(topCtx, 'Maren Saltwright still stands.', 10, 102, '#ffffff');
        drawText(topCtx, 'No bounty this time.', 10, 116, '#c8c8e8');
        drawText(topCtx, 'You return to Gatehollow, healed.', 10, 130, '#ffffff');
        drawText(topCtx, 'The trial waits at the Saltquay guild hall.', 10, 144, '#ffffff');
      }
      clearScreen(bottomCtx, '#0a0a1e');
      drawText(bottomCtx, 'TRIAL BATTLE 1: ' + (d.won ? 'VICTORY' : 'DEFEAT'), 10, 10, d.won ? '#e8c838' : '#e84a3a', 'bold 12px monospace');
      if (d.won) {
        /* V47: the bounty line is 44 chars, 264px at 10px, wider
         * than the 236px the screen allows, so its final "r" was
         * cut at the right edge. Shrink it to fit, wording kept. */
        drawText(bottomCtx, 'Bounty paid as you continue: ' + fmtCr(d.rewardCr) + ' Cr.', 10, 30, '#ffffff', fitBannerFont(bottomCtx, 'Bounty paid as you continue: ' + fmtCr(d.rewardCr) + ' Cr.', W - 20, 10, 8));
        drawText(bottomCtx, 'The story continues from Trial Battle 1.', 10, 44, '#ffffff');
        drawText(bottomCtx, 'Trial won in ' + d.rounds + ' rounds.', 10, 58, '#c8c8e8');
      } else {
        drawText(bottomCtx, 'Press A to return home.', 10, 30, '#ffffff');
        drawText(bottomCtx, 'Walk back to Saltquay when ready.', 10, 44, '#ffffff');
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
        /* V21 TRIAL RETURN: the party is checked and offered a full
         * heal before the grid starts (runTrialPreCheck shows the
         * trialCheck screen only when someone is hurt; a full party
         * goes straight in). After the grid ends, the dedicated trial
         * result screen names Trial Battle 1, the outcome, and what
         * happens next, and only its dismiss pays the bounty or
         * sends the loss home to Gatehollow. A lost trial heals the
         * party before the result screen, so the retry the screen
         * promises starts at full HP. The v15 instant re-run of
         * mm1_accept is gone: done(false) now returns the player
         * to Gatehollow through the story hook. */
        runTrialPreCheck(function () {
          startGridBattle(null, function (result) {
            var won = !!(result && result.victory);
            if (!won) { healPartyFull(); }
            showTrialResult(won, won ? (b.rewardCr || 0) : 0, result, function () {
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
                setFlag('mainMission1Complete', true);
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
                runNext(i + 1);
              } else { done(false); }
            });
          }, { trialBattle: true, map: 'harbor' });
        });
        return;
      }
      if (kind === '1v1' || kind === 'wildlife_1v1' || kind === 'scripted_loss') {
        startBattle1v1(storyBattleFoe(b), function (result) {
          var won = !!(result && (result.outcome === 'win' || result.outcome === 'caught' || result.scriptedLoss));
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
      saveGame();
      setScreen('overworld');
      return;
    }
    var next = null;
    try {
      next = window.FED13.story.resolveNext(scene, storyStateForEngine());
    } catch (e) { next = null; }
    if (!next) {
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
        /* TRIAL LOSS RETURN (V21): losing Trial Battle 1 sends the
         * player home to Gatehollow, healed, instead of replaying
         * the guild hall at once. The story hook moves the
         * overworld to Gatehollow and records the return; the
         * retry is the walk back to Saltquay and the guild door,
         * which re-fires the Main Mission 1 board scene. No flags
         * reset: the arc Bondkin already joined. */
        if (scene.battle && scene.battle.kind === 'trial') {
          try {
            var sh = window.FED13 && window.FED13.story && window.FED13.story.hooks;
            if (sh && typeof sh.returnHomeAfterTrialLoss === 'function') {
              sh.returnHomeAfterTrialLoss(window.FED13.state);
            }
          } catch (e) { /* hook is best effort; the overworld return below still runs */ }
          saveGame();
          setScreen('overworld');
          /* V21 RETURN RE-ASSERT: a first start in a fresh page
           * session loads the overworld save, and the V8 home-town
           * redirect in overworld start() bounces the Gatehollow
           * save back to Saltquay once saltquayArrived is set (or
           * the race home town when no save exists). The hook
           * already saved Gatehollow, so put the live map there
           * outright when start() landed anywhere else. Runs only
           * on this trial-loss return, never on ordinary returns. */
          try {
            var ow21 = window.FED13 && window.FED13.overworld;
            if (ow21 && ow21.state && ow21.state.mapId !== 'gatehollow' && typeof ow21.loadMap === 'function') {
              ow21.loadMap('gatehollow');
            }
          } catch (e) { /* overworld not ready; the saved position still says Gatehollow */ }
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
    state.party.push({ kind: 'Wildlife', id: egg.id, name: egg.name, codex: egg.codex, type: egg.type, level: 1, hp: 12, maxHp: 12, egg: true, bond: 1, img: egg.img });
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
    showText(['You picked the ' + egg.name + ' egg, ' + egg.type + '.',
      'It is warm in your hands. The hatch begins.'], egg.img, function () {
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
      /* V10-EGG: egg pick confirm defaults to Yes (0), so a straight
       * A press picks the egg. Up and Down flip Yes and No, B
       * backs out to the choice list, A on Yes hatches the pending
       * egg, A on No backs out. Nothing is picked until Yes. */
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
          storyEggConfirmSel = 0;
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
          drawVideoOrPanningInset(topCtx, null, scene.background, 16, 52, 224, 110, t);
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
  function worldTickSendConfirm() {
    var tk = worldTickTick();
    var c = worldTickConfirm;
    if (!c) { worldTickPhase = 'status'; return; }
    if (!tk || !tk.connected) {
      worldTickMsg = 'The world tick is not connected yet. Nothing was sent.';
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
      else if (a === 'cancel' || a === 'menu') { setScreen(screens.worldTick._returnTo || 'overworld'); }
      else if (a === 'confirm' || a === 'start') {
        var pick = items[worldTickSel];
        if (pick === 'Back') { worldTickPhase = 'status'; worldTickSel = 0; return; }
        if (worldTickPhase === 'status') {
          if (pick === 'Train a creature') { worldTickPhase = 'train'; worldTickSel = 0; }
          else if (pick === 'Set deploy deck') { worldTickPhase = 'deck'; worldTickSel = 0; }
          else if (pick === 'Survival task') { worldTickPhase = 'survival'; worldTickSel = 0; }
          else if (pick === 'Refresh world') {
            var tk = worldTickTick();
            if (!tk || !tk.connected) { worldTickMsg = 'The world tick is not connected yet.'; worldTickPhase = 'done'; }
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
      try {
        var tk = worldTickTick();
        var label = tk ? tk.nextTickLabel() : 'Next tick 03:00 Eastern';
        if (label !== worldTickHintShown) {
          worldTickHintShown = label;
          var el = document.getElementById('fed13-field-hint');
          if (el) { el.textContent = label + ' (03:00 Eastern).'; }
        }
      } catch (err) {}
    },
    draw: function (t) {
      var tk = worldTickTick();
      var tick = ensureTick();
      var day = tick.worldDay || 1;
      var sub = 'Day ' + day + '  ' + (state.trainer.name || 'Trainer') + '  Cr ' + fmtCr(state.wallet.cr); /* V55: tick header wallet grouped (1,000,000), same as the trial bounty and the bank. The v52 low, still raw on v54. */
      drawTopBanner(topCtx, 'WORLD TICK', sub);
      var y = 48;
      var conn = (tk && tk.connected) ? 'Connected to the world tick.' : 'The world tick is not connected yet.';
      drawText(topCtx, conn, 10, y, '#c8c8e8'); y += 13;
      drawText(topCtx, (tk ? tk.nextTickLabel() : 'Next tick 03:00 Eastern') + ' (03:00 Eastern).', 10, y, '#c8c8e8'); y += 13;
      var w = tk ? tk.cachedWorld : null;
      if (w) {
        drawText(topCtx, 'Market x' + (w.economy ? w.economy.priceIndex.toFixed(2) : '1.00') + '. Day ' + w.worldDay + '.', 10, y, '#c8c8e8'); y += 13;
        var terrLine = 'Holds: ';
        var first = true;
        var terrs = ['SALTQUAY', 'HIGHLAND_ROAD', 'CRAGFALL', 'SNOWFIELD'];
        for (var i = 0; i < terrs.length; i++) {
          var holder = w.territories && w.territories[terrs[i]] ? w.territories[terrs[i]].holderPlayerId : null;
          var name = holder && w.players && w.players[holder] ? w.players[holder].displayName : 'wilds';
          terrLine += (first ? '' : ', ') + terrs[i].slice(0, 4) + ':' + name;
          first = false;
        }
        drawText(topCtx, terrLine.slice(0, 42), 10, y, '#c8c8e8'); y += 13;
      } else {
        drawText(topCtx, 'World day ' + day + '. Open Refresh world', 10, y, '#c8c8e8'); y += 13;
        drawText(topCtx, 'once the tick is connected.', 10, y, '#c8c8e8'); y += 13;
      }
      if (tick.lastTickAt) { drawText(topCtx, 'Last tick ' + String(tick.lastTickAt).slice(0, 16) + '.', 10, y, '#c8c8e8'); y += 13; }
      drawScreenBg(bottomCtx, 'assets/ov3_menu_panel.png');
      if (worldTickPhase === 'confirm' && worldTickConfirm) {
        drawConfirmPanel(bottomCtx, 'SEND THIS ORDER?', [worldTickConfirm.label, 'One order of each kind per day.', 'The tick runs at 03:00 Eastern.'], worldTickConfirmSel);
      } else if (worldTickPhase === 'done') {
        drawText(bottomCtx, worldTickMsg || '', 10, 20, '#fff');
        drawText(bottomCtx, 'A: back to the list', 10, 40, '#c8c8e8');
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
        drawMenuList(bottomCtx, '', ['Back'], worldTickSel, 158, false, 24);
      } else {
        if (worldTickMsg) { drawText(bottomCtx, worldTickMsg, 10, 12, '#fff'); }
        drawMenuList(bottomCtx, '', worldTickItems(), worldTickSel, 38, false, 24);
      }
      drawBottomHint(bottomCtx, 'A: pick  B: back');
      drawTextBox(bottomCtx);
    }
  };

  /* ---------- CREATION SCREENS ---------- */
  var CREATION_STEPS = ['sex', 'race', 'path', 'pronouns', 'class', 'bloodline', 'grimoire', 'guideForm', 'guide', 'name', 'confirm'];
  var creation = { step: 0, sel: 0, name: '', nameCol: 0, nameRow: 0 };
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
      drawCreationPortrait(ctx, state.trainer.sex, c.race, x + 6, 76, 64, 56);
      drawCreationSpriteFrame(ctx, creationSpritePath(c.race), x + 70, 84, 48, 48);
      drawText(ctx, c.town, x + 16, 136, '#101030', '9px monospace');
    }
  }

  screens.creation = {
    enter: function () {
      creation.step = 0;
      creation.sel = 0;
      creation.name = '';
      creation.nameCol = 0;
      creation.nameRow = 0;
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
    ctx.fillStyle = 'rgba(5,5,15,0.72)';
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
    ctx.fillStyle = 'rgba(5,5,15,0.72)';
    ctx.fillRect(6, 136, W - 12, 56);
    ctx.font = '10px monospace';
    var lineLines = wrapLines(ctx, b.line, W - 20);
    for (var j = 0; j < lineLines.length && j < 2; j++) {
      drawText(ctx, lineLines[j], 10, 140 + j * 12, '#fff');
    }
    ctx.font = '10px monospace';
    var greetLines = wrapLines(ctx, '"' + b.greeting + '"', W - 20);
    for (var k = 0; k < greetLines.length && k < 2; k++) {
      drawText(ctx, greetLines[k], 10, 166 + k * 12, '#e8c838');
    }
  }
  function drawBloodlineShowcaseBottom(ctx) {
    var b = BLOODLINES[creation.sel];
    /* Dark backing behind the list, the arc reward, and the eggs
     * header: the bloodline art medallions sit right behind them,
     * and the rows read struck through without it. */
    ctx.fillStyle = 'rgba(5,5,15,0.72)';
    ctx.fillRect(6, 26, W - 12, 110);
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
      drawText(ctx, EGGS[e].name, x - 4, 166, '#fff');
    }
    drawText(ctx, creationHint(), 10, H - 14, '#8888aa');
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
         * (y128-144), clear of the portrait art and of the sprite
         * below (y148-188). The old 80px portrait ran to y134 and
         * the tab at y118-134 sat on the portrait bottom, covering
         * the chin and shoulders. The selection frame covers the
         * portrait plus the tab (y50-146), not the sprite. */
        drawCreationPortrait(ctx, sp.sex, 'Solar', sp.x, 54, 80, 72);
        drawCreationSpriteFrame(ctx, 'assets/ow_trainer_' + sp.sex + '_solar.png', sp.x + 20, 148, 40, 40);
        if (creation.sel === si) {
          ctx.strokeStyle = '#e8c838';
          ctx.lineWidth = 3;
          ctx.strokeRect(sp.x - 4, 50, 88, 96);
        }
        ctx.fillStyle = 'rgba(5,5,15,0.78)';
        ctx.fillRect(sp.x + 22, 128, 36, 16);
        drawText(ctx, sp.label, sp.x + 28, 130, creation.sel === si ? '#e8c838' : '#fff');
      }
      /* The two hint lines lived at y168 and y180, inside the sprite
       * band below the portraits. The hint still shows on the bottom
       * screen, so the top lines are dropped, not moved. */
      return;
    }
    if (step === 'race') {
      drawRacePreviewTop(ctx);
      /* Summary lines on their own dark strip, clear of the panels
       * above (panels end at y162). */
      ctx.fillStyle = 'rgba(5,5,15,0.55)';
      ctx.fillRect(0, 164, W, 26);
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
      drawText(ctx, 'YOU', 212, 104, '#e8c838');
    }
    if (step === 'guideForm' || step === 'guide') {
      /* Guide lines sit on their own dark strip, clear of the
       * summary block above (which stops at 9 rows for these steps). */
      ctx.fillStyle = 'rgba(5,5,15,0.55)';
      ctx.fillRect(0, 164, W, 26);
    }
    if (step === 'guideForm') {
      var gf = GUIDE_FORMS[creation.sel];
      if (gf) {
        drawCreationLine(ctx, gf.name + ': your guide is a ' + gf.guide + '.', 10, 168, '#e8c838', W - 20);
        drawCreationLine(ctx, gf.desc, 10, 180, '#fff', W - 20);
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
     * printing "Pick your Mankind race." twice on one step. */
    if (step !== 'race') { drawText(ctx, creationTitle(), 10, 8, '#e8c838', '11px monospace'); }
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
    ctx.fillStyle = 'rgba(5,5,15,0.55)';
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
         * space above the caption line. */
        drawCreationSpriteFrame(ctx, raceSprite, 202, 86, 40, 40);
        drawText(ctx, 'YOU', 212, 130, '#e8c838');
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
      drawText(ctx, 'Left/Right pick. A confirms.', 10, H - 28, '#8888aa');
    } else {
      ctx.fillStyle = 'rgba(5,5,15,0.62)';
      ctx.fillRect(0, H - 16, W, 16);
    }
    drawText(ctx, creationHint(), 10, H - 14, '#8888aa');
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
    var nt = state.trainer;
    var ident = (nt.sex && nt.race) ? '  ' + nt.sex + ' ' + nt.race + ', ' + (nt.pronouns || '-') : '';
    /* 10 px name line: even a 10-letter name ends by x202, clear of
     * the portrait at x208. The 12 px line ran under the portrait. */
    drawText(ctx, 'Name: ' + (creation.name || '_') + ident, 10, 30, '#fff', '10px monospace');
    /* Dark backing panel behind the whole letter grid including
     * the DEL / DONE row, so every letter reads clean of the hall
     * art (torches, arches, bright floor) behind it. Grid rows run
     * y52 to y146, DEL / DONE at y156, so the panel runs y46 to
     * y174; the hint strip below starts at y176. */
    ctx.fillStyle = 'rgba(5,5,15,0.78)';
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
    /* Hint on its own dark strip, clear of the bright floor. */
    ctx.fillStyle = 'rgba(5,5,15,0.62)';
    ctx.fillRect(0, H - 16, W, 16);
    drawText(ctx, 'A picks a letter. DONE needs 1 letter.', 10, H - 14, '#8888aa');
  }
  function creationNamePress(a) {
    var rows = Math.ceil(NAME_LETTERS.length / NAME_COLS);
    if (a === 'up') {
      creation.nameRow = (creation.nameRow + rows) % (rows + 1);
    } else if (a === 'down') {
      creation.nameRow = (creation.nameRow + 1) % (rows + 1);
    } else if (a === 'left') {
      var maxCol = creation.nameRow === rows ? 1 : NAME_COLS - 1;
      creation.nameCol = (creation.nameCol + maxCol) % (maxCol + 1);
    } else if (a === 'right') {
      var maxCol2 = creation.nameRow === rows ? 1 : NAME_COLS - 1;
      creation.nameCol = (creation.nameCol + 1) % (maxCol2 + 1);
    } else if (a === 'confirm') {
      if (creation.nameRow === rows) {
        if (creation.nameCol === 0) {
          creation.name = creation.name.slice(0, -1);
        } else if (creation.name.length >= 1) {
          creationNext();
        }
      } else {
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
        state.party.push({ kind: 'Wildlife', id: egg.id, name: egg.name, codex: egg.codex, type: egg.type, level: 1, hp: 12, maxHp: 12, egg: true, bond: 1, img: egg.img });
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
      drawText(bottomCtx, 'Party: ' + state.party.length + '  Location: ' + state.location, 10, 88, '#8888aa');
      drawText(bottomCtx, 'Monster Bank: your stored Wildlife.', 10, 104, '#8888aa');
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
  var battle = null;
  function startBattle1v1(foe, onDone, opts) {
    if (window.FED13 && window.FED13.battle1v1 && typeof window.FED13.battle1v1.startBattle === 'function') {
      /* COLD OPEN PATCH: opts lets the cold open override the player
       * side (Defender, no Bondkin yet) and pass the scripted loss
       * through. Wild battles pass no opts and behave as before. */
      opts = opts || {};
      var lead0 = (opts.playerWildlife) || state.party[0] || { name: 'Whelp', level: 1, hp: 12, maxHp: 12 };
      var known = ['Whelp', 'Puk', 'Mandragora', 'Ghoul', 'Slime', 'Goblin', 'Maren', 'Defender'];
      var foeSpecies = (foe && known.indexOf(foe.name) !== -1) ? foe.name : 'Ghoul';
      var leadSpecies = (lead0 && known.indexOf(lead0.name) !== -1) ? lead0.name : ((lead0 && lead0.species && known.indexOf(lead0.species) !== -1) ? lead0.species : 'Whelp');
      var bondkin0 = null;
      for (var bi = 0; bi < state.party.length; bi++) {
        if (state.party[bi] && String(state.party[bi].kind || '').toLowerCase() === 'bondkin') { bondkin0 = state.party[bi]; }
      }
      var bondkinList = (opts.bondkin !== undefined) ? opts.bondkin
        : (bondkin0 ? [{ name: bondkin0.name, bloodline: bondkin0.bloodline || state.trainer.bloodline || 'Elf', level: bondkin0.level || 5, moves: bondkin0.moves, pp: bondkin0.pp }] : [{ name: 'Starwarden', bloodline: 'Elf', level: 5 }]);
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
          wildlife: { species: leadSpecies, level: (lead0 && lead0.level) || 5, hp: lead0.hp, maxHp: lead0.maxHp, moves: lead0.moves },
          bondkin: bondkinList,
          /* V14 BAG WRITE-BACK: nullish checks, not ||, so a real 0
           * stays 0 for Snare Orbs and Lurefruit. V23: the tonic
           * count is passed along but the battle resets it to its
           * per-battle allowance of 3 on start. */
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
      delegatedOverworldStarted = false;
      delegatedScreen = 'battle1v1';
      currentScreen = 'battle1v1';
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
    /* Legacy 1v1 fallback sprites rewired 2026-11-24 to existing front sprites (the old fallback names had no files). */
    var lead = state.party[0] || { name: 'Whelp', level: 1, hp: 12, maxHp: 12 };
    /* V35-FIXA item 7: the fallback never substitutes the Whelp
     * front for another starter. An unhatched egg shows its own egg
     * art, a hatched Wildlife its own front; only an entry for a
     * species with no egg row falls back to the Whelp front. */
    var leadEgg = eggByName(lead.name || lead.id);
    var leadImg = lead.img || (leadEgg ? (lead.egg ? leadEgg.img : leadEgg.front) : 'assets/b_whelp_front.png');
    battle = {
      foe: { name: foe.name, level: foe.level || 5, hp: foe.hp || 20, maxHp: foe.maxHp || 20, img: foe.img || 'assets/b_ghoul_front.png' },
      me: { name: lead.name, level: lead.level || 1, hp: lead.hp || 12, maxHp: lead.maxHp || 12, img: leadImg },
      phase: 'menu', sel: 0, moveSel: 0, onDone: onDone || null,
      moves: [
        /* V23: the legacy fallback battle carried no descs at all, so
         * its move list could never show one. Tackle and Ember use
         * the same wording as the live battle module; Guard and
         * Focus get short descs of their own. */
        { name: 'Tackle', type: 'Normal', pp: 20, desc: 'The user charges in and slams the foe.' },
        { name: 'Ember', type: 'Fire', pp: 15, desc: 'The user spits embers that burn the foe.' },
        { name: 'Guard', type: 'Normal', pp: 10, desc: 'The user braces for the next hit.' },
        { name: 'Focus', type: 'Normal', pp: 10, desc: 'The user focuses its power.' }
      ]
    };
    setScreen('battle1v1');
  }
  function battleEnd(won) {
    var cb = battle && battle.onDone;
    showText([won ? 'You won the 1v1 battle.' : 'Your Wildlife fainted. Back to Saltquay.'], null, function () {
      battle = null;
      if (cb) { cb(won); }
      setScreen('overworld');
    });
  }
  function battlePlayerMove(move) {
    var dmg = 4 + Math.floor(Math.random() * 6);
    battle.foe.hp = Math.max(0, battle.foe.hp - dmg);
    battle.phase = 'text';
    showText([state.party[0].name + ' used ' + move.name + '. It did ' + dmg + ' damage.'], null, function () {
      if (battle.foe.hp <= 0) { battleEnd(true); return; }
      var foeDmg = 3 + Math.floor(Math.random() * 5);
      battle.me.hp = Math.max(0, battle.me.hp - foeDmg);
      showText(['Foe ' + battle.foe.name + ' struck back for ' + foeDmg + ' damage.'], null, function () {
        if (battle.me.hp <= 0) { battleEnd(false); return; }
        battle.phase = 'menu';
      });
    });
  }

  screens.battle1v1 = {
    enter: function () { if (battle) { battle.phase = 'menu'; battle.sel = 0; } },
    onPress: function (a) {
      if (!battle || battle.phase === 'text') { return; }
      if (battle.phase === 'menu') {
        var items = ['FIGHT', 'BAG', 'BONDKIN', 'RUN'];
        if (a === 'left') { battle.sel = (battle.sel + 3) % 4; }
        else if (a === 'right') { battle.sel = (battle.sel + 1) % 4; }
        else if (a === 'up' || a === 'down') { battle.sel = (battle.sel + 2) % 4; }
        else if (a === 'confirm') {
          if (battle.sel === 0) { battle.phase = 'moves'; battle.moveSel = 0; }
          else if (battle.sel === 1) { showText(['Bag: Snare Orbs ' + state.bag.snareOrbs + ', Potions ' + state.bag.potions + '.'], null); }
          else if (battle.sel === 2) { setScreen('party', { returnTo: 'battle1v1' }); }
          else if (battle.sel === 3) {
            showText(['You ran from the battle.'], null, function () { battle = null; setScreen('overworld'); });
          }
        }
      } else if (battle.phase === 'moves') {
        if (a === 'up') { battle.moveSel = (battle.moveSel + 3) % 4; }
        else if (a === 'down') { battle.moveSel = (battle.moveSel + 1) % 4; }
        else if (a === 'confirm') { battlePlayerMove(battle.moves[battle.moveSel]); }
        else if (a === 'cancel') { battle.phase = 'menu'; }
      }
    },
    update: function () { textUpdate(); },
    draw: function () {
      if (!battle) { return; }
      clearScreen(topCtx, '#7ac87a');
      drawImageOrNull(topCtx, 'assets/bg_grass.png', 0, 0, W, H);
      /* Foe top right, player bottom left. */
      drawImageOrNull(topCtx, battle.foe.img, 168, 36, 64, 64);
      drawImageOrNull(topCtx, battle.me.img, 28, 112, 64, 64);
      drawBox(topCtx, 6, 6, 110, 34, '#fff', '#101030');
      drawText(topCtx, battle.foe.name.toUpperCase(), 10, 10, '#101030');
      drawText(topCtx, 'Lv ' + battle.foe.level, 10, 24, '#101030');
      drawBox(topCtx, 140, 150, 110, 36, '#fff', '#101030');
      drawText(topCtx, battle.me.name.toUpperCase(), 144, 154, '#101030');
      drawText(topCtx, 'Lv ' + battle.me.level, 144, 166, '#101030');
      drawHpBar(topCtx, 144, 178, 100, battle.me.hp, battle.me.maxHp);
      drawText(topCtx, battle.me.hp + ' / ' + battle.me.maxHp, 200, 166, '#101030', '8px monospace');
      clearScreen(bottomCtx, '#0a0a1e');
      if (battle.phase === 'moves') {
        drawText(bottomCtx, 'Pick a move. B goes back.', 10, 10, '#e8c838');
        for (var i = 0; i < 4; i++) {
          var m = battle.moves[i];
          var y = 34 + i * 16;
          if (i === battle.moveSel) {
            bottomCtx.fillStyle = '#e8c838';
            bottomCtx.fillRect(6, y - 2, W - 12, 14);
            drawText(bottomCtx, '> ' + m.name + '  ' + m.type + '  PP ' + m.pp, 10, y, '#101030');
          } else {
            drawText(bottomCtx, '  ' + m.name + '  ' + m.type + '  PP ' + m.pp, 10, y, '#fff');
          }
        }
        /* V23: the selected move's description, under the list. */
        var selMove = battle.moves[battle.moveSel];
        if (selMove && selMove.desc) {
          drawText(bottomCtx, selMove.desc, 10, 112, '#c8c8e8');
        }
      } else {
        drawText(bottomCtx, 'What will ' + battle.me.name + ' do?', 10, 10, '#fff', '11px monospace');
        var items = ['FIGHT', 'BAG', 'BONDKIN', 'RUN'];
        for (var j = 0; j < 4; j++) {
          var bx = 10 + (j % 2) * 124, by = 40 + Math.floor(j / 2) * 40;
          if (j === battle.sel) {
            bottomCtx.fillStyle = '#e8c838';
            bottomCtx.fillRect(bx, by, 116, 32);
            drawText(bottomCtx, items[j], bx + 10, by + 10, '#101030', '12px monospace');
          } else {
            drawBox(bottomCtx, bx, by, 116, 32, '#fff', '#101030');
            drawText(bottomCtx, items[j], bx + 10, by + 10, '#101030', '12px monospace');
          }
        }
      }
      drawTextBox(bottomCtx);
    }
  };

  /* ---------- GRID BATTLE (FFTA2 style) ---------- */
  var grid = null;
  function startGridBattle(units, onDone, opts) {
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
          return { name: u.name, kind: (u.side === 'foe') ? 'Wildlife' : 'Bondkin', side: (u.side === 'foe') ? 'enemy' : 'player', x: u.x, y: u.y, hp: u.hp || 30, maxHp: u.maxHp || u.hp || 30, sheet: null };
        });
        gcfg.firstGridBattle = false;
      }
      delegatedScreen = 'grid';
      currentScreen = 'grid';
      try { if (window.FED13.overworld && typeof window.FED13.overworld.stop === 'function') { window.FED13.overworld.stop(); } } catch (e) {}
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
  var PARTY_SIZE = 6;
  var PARTY_BOND_MAX = 5;
  var BONDKIN_PARTY = {
    elf: { job: 'Starwarden', hp: 34, portrait: 'assets/p_bondkin_elf.png', sprite: 'assets/g_elf.png', moves: ['Tackle', 'Leaf Cut'], pp: { 'Tackle': 35, 'Leaf Cut': 30 } },
    puffkin: { job: 'Tinker', hp: 38, portrait: 'assets/p_bondkin_puffkin.png', sprite: 'assets/g_puffkin.png' },
    elderkin: { job: 'Sage', hp: 42, portrait: 'assets/p_bondkin_elderkin.png', sprite: 'assets/g_elderkin.png' },
    harefolk: { job: 'Scout', hp: 30, portrait: 'assets/p_bondkin_harefolk.png', sprite: 'assets/g_harefolk.png' },
    drakescale: { job: 'Warrior', hp: 40, portrait: 'assets/p_bondkin_drakescale.png', sprite: 'assets/g_drakescale.png' }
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
      return {
        kind: 'Bondkin', name: p.name || arcBondkinName(blood.id),
        bloodline: blood.name, bloodlineId: blood.id,
        job: p.job || table.job, totem: p.totem || blood.totem,
        level: p.level || 5, hp: (p.hp == null ? hp : p.hp), maxHp: hp,
        type: null, codex: null, bond: bond,
        portrait: p.portrait || table.portrait, sprite: p.sprite || table.sprite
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
      portrait: p.portrait || art.portrait, sprite: slotSprite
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
  /* The asking scene answer, in engine state. Called when the first
   * grid battle ends won with joined true. Adds the arc Bondkin once.
   * Returns true when a Bondkin was added, false when one is already
   * in the party or the bloodline cannot be resolved. */
  function addArcBondkinToParty() {
    for (var i = 0; i < state.party.length; i++) {
      if (state.party[i] && String(state.party[i].kind || '').toLowerCase() === 'bondkin') { return false; }
    }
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
      var when = 'The world tick is not connected yet.';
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

  /* ---------- PARTY ---------- */
  var partySel = 0;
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
      drawBannerOverBg(topCtx, 'assets/ov3_party_bg.png', 'PARTY', filled + ' of ' + PARTY_SIZE + ' partners.');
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
        drawText(topCtx, sel.name, 76, 54, '#ffffff', '12px monospace');
        drawText(topCtx, 'Lv ' + sel.level + '  ' + sel.type, 76, 72, '#e8c838');
        drawText(topCtx, 'Wildlife  Codex ' + sel.codex, 76, 88, '#c8c8e8');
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
        drawText(topCtx, sel.name, 76, 54, '#ffffff', '12px monospace');
        drawText(topCtx, sel.bloodline + '  ' + sel.job, 76, 72, '#e8c838');
        drawText(topCtx, 'Bondkin  Lv ' + sel.level, 76, 88, '#c8c8e8');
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
      drawText(bottomCtx, 'PARTY OF ' + PARTY_SIZE, 10, 8, '#e8c838', '12px monospace');
      for (var i = 0; i < slots.length; i++) {
        var s = slots[i];
        /* Two lines per slot at a 25 px pitch: name and level on
         * line one, kind and HP on line two, so every member shows
         * portrait or sprite, name, kind, level, and HP. Line two
         * sits at y+13, not y+12, so the 10px line one and the 9px
         * line two no longer touch, and the Bondkin kind drops the
         * job ("Bondkin Elf Starwarden" ran into the HP label), so
         * the kind and the HP label keep a clear gap. */
        var y = 24 + i * 25;
        var rowInk = i === partySel ? '#101030' : '#ffffff';
        var rowGold = i === partySel ? '#101030' : '#e8c838';
        /* V16 IDENTITY COLORS: the kind line on each party row reads
         * in the kind's identity color (Wildlife green, Bondkin blue)
         * instead of gold for both kinds. On the selected row the
         * gold field needs a dark shade of the same color so it
         * still reads. Names and HP keep their selection colors. */
        var rowKind = (s.kind === 'Wildlife')
          ? (i === partySel ? '#1e5e1e' : '#7ec850')
          : (i === partySel ? '#1e3a6e' : '#6a9ae8');
        /* BUBBLE-FIX: slot rows are drawn procedurally now, no slot
         * art with its circular portrait well at the left. Sharp DS
         * rows: dark navy field, gold border on the selected row,
         * navy border on the rest. The portrait at the left is a
         * square, framed by drawPortraitFrame. */
        bottomCtx.fillStyle = (i === partySel) ? '#e8c838' : '#0b0b20';
        bottomCtx.fillRect(6, y - 2, W - 12, 24);
        bottomCtx.strokeStyle = (i === partySel) ? '#20242a' : '#3a3a5a';
        bottomCtx.lineWidth = 1;
        bottomCtx.strokeRect(6.5, y - 1.5, W - 13, 23);
        /* PARTY-FIX 2: paint a flat field behind the text columns
         * (x62 to the right edge, the square portrait at the left
         * sits on the row field): solid gold for the selected row so
         * the dark text reads, solid dark for the rest so the white
         * and gold text reads. */
        bottomCtx.fillStyle = (i === partySel) ? '#e8c838' : '#0b0b20';
        bottomCtx.fillRect(62, y - 2, W - 68, 24);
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
          drawText(bottomCtx, 'Slot ' + s.slot + '  Empty', 66, y + 3, i === partySel ? '#101030' : '#8888aa');
        } else if (s.kind === 'Wildlife') {
          drawPartyImageOrInitial(bottomCtx, s.sprite, 27, y + 1, 16, 16, s.name.charAt(0), '#3a2a1a');
          drawText(bottomCtx, 'Slot ' + s.slot + '  ' + s.name, 66, y + 2, rowInk);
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
          else { drawText(bottomCtx, wKind, 66, y + 13, rowKind, wKindPx + 'px monospace'); }
          drawText(bottomCtx, 'HP ' + s.hp + '/' + s.maxHp, 196, y + 13, rowGold, '9px monospace');
        } else {
          drawPartyImageOrInitial(bottomCtx, s.portrait, 27, y + 1, 16, 16, s.name.charAt(0), '#1a2a3a');
          drawText(bottomCtx, 'Slot ' + s.slot + '  ' + s.name, 66, y + 2, rowInk);
          drawText(bottomCtx, 'Lv ' + s.level, 196, y + 2, rowInk, '9px monospace');
          if (rowFainted) { drawText(bottomCtx, 'FAINTED', 66, y + 13, (i === partySel) ? '#a82820' : '#ff5a4a', 'bold 9px monospace'); }
          else { drawText(bottomCtx, 'Bondkin  ' + s.bloodline, 66, y + 13, rowKind, '9px monospace'); }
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
   * Roster holds up to 24 Wildlife. Deploy team holds 6. Broker Voss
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
  var BANK_ROSTER_MAX = 24;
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
  var BANK_CODEX_BY_SPECIES = { Whelp: '002', Puk: '104', Mandragora: '029' };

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
       * Puk 104, Mandragora 029), so party, egg preview and
       * bank always agree. Species with no table number keep
       * their own (Slime, Ghoul and Goblin have no Codex
       * number in any table, so nothing is invented for them). */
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
  function bankAddCaught(species, level) {
    var bank = ensureMonsterBank();
    if (bank.roster.length >= BANK_ROSTER_MAX) {
      return { ok: false, message: 'The Monster Bank roster is full at 24 Wildlife.', rosterCount: bank.roster.length };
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
  var bankCursor = 0;        /* roster slot 0 to 23 */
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
  function bankDrawGrid() {
    var bank = ensureMonsterBank();
    /* BANK-FIX v8: 4 columns of 60px at 8px, so full names fit. The
     * old 6x40 grid sliced names to 5 chars (Gobli, Mandr). Longest
     * roster name is Mandragora, 10 chars, 11 with the deploy star. */
    var x0 = 4, y0 = 48, cw = 60, ch = 15, gap = 2, cols = 4;
    for (var slot = 0; slot < BANK_ROSTER_MAX; slot++) {
      var col = slot % cols, row = Math.floor(slot / cols);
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
    drawText(topCtx, 'Roster ' + bank.roster.length + ' / 24   Deploy ' + bank.deployedIds.length + ' / 6   Sold today ' + bank.soldToday + ' / 3', 6, 152, '#c8c8e8', '8px monospace');
    drawText(topCtx, '* = on the deploy team. Gold box = cursor.', 6, 166, '#c8c8e8', '9px monospace');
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
        if (a === 'left') { bankCursor = (bankCursor + BANK_ROSTER_MAX - 1) % BANK_ROSTER_MAX; return; }
        if (a === 'right') { bankCursor = (bankCursor + 1) % BANK_ROSTER_MAX; return; }
        if (a === 'up') { bankCursor = (bankCursor + BANK_ROSTER_MAX - 4) % BANK_ROSTER_MAX; return; }
        if (a === 'down') { bankCursor = (bankCursor + 4) % BANK_ROSTER_MAX; return; }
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
        drawText(topCtx, 'Roster ' + bank.roster.length + ' / 24. Deploy ' + bank.deployedIds.length + ' / 6.', 66, 66, '#fff');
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
          drawText(topCtx, 'Roster after this sale: ' + (bank.roster.length - 1) + ' / 24.', 10, 84, '#fff');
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

  /* ---------- BAG ---------- */
  screens.bag = {
    enter: function (data) { screens.bag._returnTo = (data && data.returnTo) || 'menu'; },
    onPress: function (a) {
      if (a === 'cancel' || a === 'confirm' || a === 'menu') { setScreen(screens.bag._returnTo || 'menu'); }
    },
    update: function () {},
    draw: function () {
      drawTopBanner(topCtx, 'BAG', 'What you carry. Snare Orbs catch wild Wildlife.');
      drawText(topCtx, 'Snare Orbs: ' + (state.bag.snareOrbs || 0), 10, 52, '#fff');
      drawText(topCtx, 'Potions: ' + (state.bag.potions || 0), 10, 68, '#fff');
      drawText(topCtx, 'Cr: ' + fmtCr(state.wallet.cr) + ' / ' + fmtCr(state.wallet.cap), 10, 84, '#fff'); /* V55: grouped like the tick header. */
      drawText(topCtx, 'The 1,000,000 Cr bounty is the one reward', 10, 108, '#8888aa');
      drawText(topCtx, 'that fills the 1,000,000 Cr wallet cap.', 10, 120, '#8888aa');
      clearScreen(bottomCtx, '#0a0a1e');
      drawText(bottomCtx, 'A or B: back to the menu', 10, 20, '#e8c838');
      drawText(bottomCtx, 'A Snare Orb catches a wild Wildlife after', 10, 40, '#8888aa');
      drawText(bottomCtx, 'you weaken it in battle.', 10, 52, '#8888aa');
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
      'The festival track Folk Round is in the game files',
      'but no festival scene exists yet, so it plays nowhere.'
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
      drawTopBanner(topCtx, 'SETTINGS', settingsLabel(id) + ': ' + settingsValue(id) + '. Saved on this device.');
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
      var pwrapped = wrapLines(topCtx, preview, W - 20);
      for (var k = 0; k < pwrapped.length && k < 2; k++) { drawText(topCtx, pwrapped[k], 10, 152 + k * 12, '#e8c838'); }
      if (settingsNote) { drawText(topCtx, settingsNote, 10, 178, '#7dff8a'); }
      clearScreen(bottomCtx, '#0a0a1e');
      var by = 8;
      for (var m = 0; m < SETTINGS_ROWS.length; m++) {
        var row = SETTINGS_ROWS[m];
        if (row.section) { drawText(bottomCtx, row.section, 10, by, '#8888aa', '9px monospace'); by += 10; }
        var label = settingsLabel(row.id) + ': ' + settingsValue(row.id);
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
  screens.grimoire = {
    enter: function (data) {
      grimoireSel = 0;
      grimoireDetail = -1;
      screens.grimoire._returnTo = (data && data.returnTo) || 'menu';
    },
    onPress: function (a) {
      var entries = grimoireEntries();
      if (grimoireDetail >= 0) {
        if (a === 'cancel' || a === 'confirm' || a === 'menu') { grimoireDetail = -1; }
        return;
      }
      if (a === 'up') { grimoireSel = (grimoireSel + entries.length - 1) % entries.length; }
      else if (a === 'down') { grimoireSel = (grimoireSel + 1) % entries.length; }
      else if (a === 'confirm') { grimoireDetail = grimoireSel; }
      else if (a === 'cancel' || a === 'menu') { setScreen(screens.grimoire._returnTo || 'menu'); }
    },
    update: function () { textUpdate(); },
    draw: function () {
      var entries = grimoireEntries();
      var shown = grimoireDetail >= 0 ? entries[grimoireDetail] : entries[grimoireSel];
      drawTopBanner(topCtx, 'GRIMOIRE', 'Wiki and contact book. Guide: ' + guideSummary() + '.');
      drawText(topCtx, shown.title, 10, 52, '#e8c838', '11px monospace');
      var lines = [];
      if (grimoireDetail >= 0) {
        shown.lines.forEach(function (ln) { lines = lines.concat(wrapLines(topCtx, ln, W - 20)); });
      } else {
        lines = wrapLines(topCtx, shown.sub, W - 20);
        lines.push('A: open this page. The Grimoire lists what you have met.');
      }
      for (var i = 0; i < lines.length && i < 9; i++) {
        drawText(topCtx, lines[i], 10, 68 + i * 12, '#fff');
      }
      clearScreen(bottomCtx, '#0a0a1e');
      drawText(bottomCtx, 'GRIMOIRE', 10, 8, '#e8c838', '11px monospace');
      for (var j = 0; j < entries.length; j++) {
        var y = 30 + j * 18;
        if (j === grimoireSel) {
          bottomCtx.fillStyle = '#e8c838';
          bottomCtx.fillRect(6, y - 2, W - 12, 16);
          drawText(bottomCtx, '> ' + entries[j].title, 10, y, '#101030');
        } else { drawText(bottomCtx, '  ' + entries[j].title, 10, y, '#fff'); }
      }
      drawBottomHint(bottomCtx, grimoireDetail >= 0 ? 'A or B: back to the list' : 'A: open  B or X: back to the menu');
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
  var MENU_ITEMS = ['Party', 'Bag', 'Grimoire', 'Monster Bank', 'Save', 'Settings', 'World Tick'];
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
              onDecline: function () {}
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
    loadImage('assets/ov3_title_bg.png'); /* start the title art loading early so the title rarely shows the fallback */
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
    setScreen('title');
    requestAnimationFrame(loop);
  }

  window.FED13 = {
    version: VERSION,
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
