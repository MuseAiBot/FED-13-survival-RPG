// FED-13 Equipment - hard-coded manifest, 2026-12-07.
// All 123 equipment sprites live inside this build at
// assets/equipment/<slug>.png (96x96 RGBA, downscaled from the
// 1600x1600 clean masters). No Drive, Google, or external URLs
// anywhere in this file: deleting the Drive folder "FED-13
// Equipment Sprites" and its zip changes nothing in the game.
// Stats, effects and prices are NOT in this manifest: the
// equipment doc is a DRAFT and the equipment system is not
// built yet, so stats are recorded as unknown in-game. Nothing
// invented. Categories in slug-list order.
(function () {
  var ITEMS = [
  {
    "slug": "equip-weapon-ember-blade",
    "name": "Ember Blade",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-ember-blade.png"
  },
  {
    "slug": "equip-weapon-cinder-saber",
    "name": "Cinder Saber",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-cinder-saber.png"
  },
  {
    "slug": "equip-weapon-inferno-katana",
    "name": "Inferno Katana",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-inferno-katana.png"
  },
  {
    "slug": "equip-weapon-phoenixbrand",
    "name": "Phoenixbrand",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-phoenixbrand.png"
  },
  {
    "slug": "equip-weapon-frost-dagger",
    "name": "Frost Dagger",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-frost-dagger.png"
  },
  {
    "slug": "equip-weapon-glacis-kris",
    "name": "Glacis Kris",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-glacis-kris.png"
  },
  {
    "slug": "equip-weapon-rimefall-rod",
    "name": "Rimefall Rod",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-rimefall-rod.png"
  },
  {
    "slug": "equip-weapon-aurora-fang",
    "name": "Aurora Fang",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-aurora-fang.png"
  },
  {
    "slug": "equip-weapon-spark-pistol",
    "name": "Spark Pistol",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-spark-pistol.png"
  },
  {
    "slug": "equip-weapon-volt-lance",
    "name": "Volt Lance",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-volt-lance.png"
  },
  {
    "slug": "equip-weapon-stormcaller-gun",
    "name": "Stormcaller Gun",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-stormcaller-gun.png"
  },
  {
    "slug": "equip-weapon-ixion-horn",
    "name": "Ixion Horn",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-ixion-horn.png"
  },
  {
    "slug": "equip-weapon-gale-bow",
    "name": "Gale Bow",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-gale-bow.png"
  },
  {
    "slug": "equip-weapon-zephyr-spear",
    "name": "Zephyr Spear",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-zephyr-spear.png"
  },
  {
    "slug": "equip-weapon-tempest-bow",
    "name": "Tempest Bow",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-tempest-bow.png"
  },
  {
    "slug": "equip-weapon-sylphsong-longbow",
    "name": "Sylphsong Longbow",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-sylphsong-longbow.png"
  },
  {
    "slug": "equip-weapon-tide-rod",
    "name": "Tide Rod",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-tide-rod.png"
  },
  {
    "slug": "equip-weapon-coral-staff",
    "name": "Coral Staff",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-coral-staff.png"
  },
  {
    "slug": "equip-weapon-leviathan-rod",
    "name": "Leviathan Rod",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-leviathan-rod.png"
  },
  {
    "slug": "equip-weapon-tidal-surge-staff",
    "name": "Tidal Surge Staff",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-tidal-surge-staff.png"
  },
  {
    "slug": "equip-weapon-venom-dagger",
    "name": "Venom Dagger",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-venom-dagger.png"
  },
  {
    "slug": "equip-weapon-plague-whip",
    "name": "Plague Whip",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-plague-whip.png"
  },
  {
    "slug": "equip-weapon-miasma-fan",
    "name": "Miasma Fan",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-miasma-fan.png"
  },
  {
    "slug": "equip-weapon-foulbloom-thorn",
    "name": "Foulbloom Thorn",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-foulbloom-thorn.png"
  },
  {
    "slug": "equip-weapon-gravel-maul",
    "name": "Gravel Maul",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-gravel-maul.png"
  },
  {
    "slug": "equip-weapon-boulder-blade",
    "name": "Boulder Blade",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-boulder-blade.png"
  },
  {
    "slug": "equip-weapon-quake-maul",
    "name": "Quake Maul",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-quake-maul.png"
  },
  {
    "slug": "equip-weapon-bedrock-crusher",
    "name": "Bedrock Crusher",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-bedrock-crusher.png"
  },
  {
    "slug": "equip-weapon-dawn-blade",
    "name": "Dawn Blade",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-dawn-blade.png"
  },
  {
    "slug": "equip-weapon-seraph-sword",
    "name": "Seraph Sword",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-seraph-sword.png"
  },
  {
    "slug": "equip-weapon-radiant-orb",
    "name": "Radiant Orb",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-radiant-orb.png"
  },
  {
    "slug": "equip-weapon-sanctum-brand",
    "name": "Sanctum Brand",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-sanctum-brand.png"
  },
  {
    "slug": "equip-weapon-flarebrand-blade",
    "name": "Flarebrand Blade",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-flarebrand-blade.png"
  },
  {
    "slug": "equip-weapon-sunburst-cannon",
    "name": "Sunburst Cannon",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-sunburst-cannon.png"
  },
  {
    "slug": "equip-weapon-ultima-edge",
    "name": "Ultima Edge",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-ultima-edge.png"
  },
  {
    "slug": "equip-weapon-emberbrand-greatsword",
    "name": "Emberbrand Greatsword",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-emberbrand-greatsword.png"
  },
  {
    "slug": "equip-weapon-hawkeye-bow",
    "name": "Hawkeye Bow",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-hawkeye-bow.png"
  },
  {
    "slug": "equip-weapon-skyfall-lance",
    "name": "Skyfall Lance",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-skyfall-lance.png"
  },
  {
    "slug": "equip-weapon-ironhide-maul",
    "name": "Ironhide Maul",
    "category": "Weapon",
    "img": "assets/equipment/equip-weapon-ironhide-maul.png"
  },
  {
    "slug": "equip-armor-puffkin-cloth-robe",
    "name": "Puffkin Cloth Robe",
    "category": "Armor",
    "img": "assets/equipment/equip-armor-puffkin-cloth-robe.png"
  },
  {
    "slug": "equip-armor-apprentice-mend-robe",
    "name": "Apprentice Mend Robe",
    "category": "Armor",
    "img": "assets/equipment/equip-armor-apprentice-mend-robe.png"
  },
  {
    "slug": "equip-armor-clerics-vestment",
    "name": "Cleric's Vestment",
    "category": "Armor",
    "img": "assets/equipment/equip-armor-clerics-vestment.png"
  },
  {
    "slug": "equip-armor-saints-raiment",
    "name": "Saint's Raiment",
    "category": "Armor",
    "img": "assets/equipment/equip-armor-saints-raiment.png"
  },
  {
    "slug": "equip-armor-guardian-plate",
    "name": "Guardian Plate",
    "category": "Armor",
    "img": "assets/equipment/equip-armor-guardian-plate.png"
  },
  {
    "slug": "equip-armor-aegis-mail",
    "name": "Aegis Mail",
    "category": "Armor",
    "img": "assets/equipment/equip-armor-aegis-mail.png"
  },
  {
    "slug": "equip-armor-bulwark-plate",
    "name": "Bulwark Plate",
    "category": "Armor",
    "img": "assets/equipment/equip-armor-bulwark-plate.png"
  },
  {
    "slug": "equip-armor-wardweave-robe",
    "name": "Wardweave Robe",
    "category": "Armor",
    "img": "assets/equipment/equip-armor-wardweave-robe.png"
  },
  {
    "slug": "equip-armor-mystic-ward-robe",
    "name": "Mystic Ward Robe",
    "category": "Armor",
    "img": "assets/equipment/equip-armor-mystic-ward-robe.png"
  },
  {
    "slug": "equip-armor-arcane-bulwark-robe",
    "name": "Arcane Bulwark Robe",
    "category": "Armor",
    "img": "assets/equipment/equip-armor-arcane-bulwark-robe.png"
  },
  {
    "slug": "equip-armor-mirrorweave-mantle",
    "name": "Mirrorweave Mantle",
    "category": "Armor",
    "img": "assets/equipment/equip-armor-mirrorweave-mantle.png"
  },
  {
    "slug": "equip-armor-prism-mirror-mantle",
    "name": "Prism Mirror Mantle",
    "category": "Armor",
    "img": "assets/equipment/equip-armor-prism-mirror-mantle.png"
  },
  {
    "slug": "equip-armor-grand-mirror-mantle",
    "name": "Grand Mirror Mantle",
    "category": "Armor",
    "img": "assets/equipment/equip-armor-grand-mirror-mantle.png"
  },
  {
    "slug": "equip-armor-twinwall-coat",
    "name": "Twinwall Coat",
    "category": "Armor",
    "img": "assets/equipment/equip-armor-twinwall-coat.png"
  },
  {
    "slug": "equip-armor-lifebloom-tunic",
    "name": "Lifebloom Tunic",
    "category": "Armor",
    "img": "assets/equipment/equip-armor-lifebloom-tunic.png"
  },
  {
    "slug": "equip-armor-evergreen-tunic",
    "name": "Evergreen Tunic",
    "category": "Armor",
    "img": "assets/equipment/equip-armor-evergreen-tunic.png"
  },
  {
    "slug": "equip-armor-undying-vest",
    "name": "Undying Vest",
    "category": "Armor",
    "img": "assets/equipment/equip-armor-undying-vest.png"
  },
  {
    "slug": "equip-armor-revival-plate",
    "name": "Revival Plate",
    "category": "Armor",
    "img": "assets/equipment/equip-armor-revival-plate.png"
  },
  {
    "slug": "equip-helmet-cleansing-cap",
    "name": "Cleansing Cap",
    "category": "Helmet",
    "img": "assets/equipment/equip-helmet-cleansing-cap.png"
  },
  {
    "slug": "equip-helmet-purifiers-hood",
    "name": "Purifier's Hood",
    "category": "Helmet",
    "img": "assets/equipment/equip-helmet-purifiers-hood.png"
  },
  {
    "slug": "equip-helmet-saints-circlet",
    "name": "Saint's Circlet",
    "category": "Helmet",
    "img": "assets/equipment/equip-helmet-saints-circlet.png"
  },
  {
    "slug": "equip-helmet-null-helm",
    "name": "Null Helm",
    "category": "Helmet",
    "img": "assets/equipment/equip-helmet-null-helm.png"
  },
  {
    "slug": "equip-helmet-banishers-helm",
    "name": "Banisher's Helm",
    "category": "Helmet",
    "img": "assets/equipment/equip-helmet-banishers-helm.png"
  },
  {
    "slug": "equip-helmet-grand-banisher-helm",
    "name": "Grand Banisher Helm",
    "category": "Helmet",
    "img": "assets/equipment/equip-helmet-grand-banisher-helm.png"
  },
  {
    "slug": "equip-helmet-angels-circlet",
    "name": "Angel's Circlet",
    "category": "Helmet",
    "img": "assets/equipment/equip-helmet-angels-circlet.png"
  },
  {
    "slug": "equip-helmet-focus-band",
    "name": "Focus Band",
    "category": "Helmet",
    "img": "assets/equipment/equip-helmet-focus-band.png"
  },
  {
    "slug": "equip-helmet-seers-circlet",
    "name": "Seer's Circlet",
    "category": "Helmet",
    "img": "assets/equipment/equip-helmet-seers-circlet.png"
  },
  {
    "slug": "equip-helmet-tacticians-helm",
    "name": "Tactician's Helm",
    "category": "Helmet",
    "img": "assets/equipment/equip-helmet-tacticians-helm.png"
  },
  {
    "slug": "equip-helmet-poison-ward-helm",
    "name": "Poison Ward Helm",
    "category": "Helmet",
    "img": "assets/equipment/equip-helmet-poison-ward-helm.png"
  },
  {
    "slug": "equip-helmet-sleep-ward-helm",
    "name": "Sleep Ward Helm",
    "category": "Helmet",
    "img": "assets/equipment/equip-helmet-sleep-ward-helm.png"
  },
  {
    "slug": "equip-helmet-riposte-helm",
    "name": "Riposte Helm",
    "category": "Helmet",
    "img": "assets/equipment/equip-helmet-riposte-helm.png"
  },
  {
    "slug": "equip-helmet-vigil-crown",
    "name": "Vigil Crown",
    "category": "Helmet",
    "img": "assets/equipment/equip-helmet-vigil-crown.png"
  },
  {
    "slug": "equip-gloves-leather-gloves",
    "name": "Leather Gloves",
    "category": "Gloves",
    "img": "assets/equipment/equip-gloves-leather-gloves.png"
  },
  {
    "slug": "equip-gloves-brawler-gloves",
    "name": "Brawler Gloves",
    "category": "Gloves",
    "img": "assets/equipment/equip-gloves-brawler-gloves.png"
  },
  {
    "slug": "equip-gloves-iron-knuckles",
    "name": "Iron Knuckles",
    "category": "Gloves",
    "img": "assets/equipment/equip-gloves-iron-knuckles.png"
  },
  {
    "slug": "equip-gloves-meteor-gauntlets",
    "name": "Meteor Gauntlets",
    "category": "Gloves",
    "img": "assets/equipment/equip-gloves-meteor-gauntlets.png"
  },
  {
    "slug": "equip-gloves-thief-gloves",
    "name": "Thief Gloves",
    "category": "Gloves",
    "img": "assets/equipment/equip-gloves-thief-gloves.png"
  },
  {
    "slug": "equip-gloves-mugger-gloves",
    "name": "Mugger Gloves",
    "category": "Gloves",
    "img": "assets/equipment/equip-gloves-mugger-gloves.png"
  },
  {
    "slug": "equip-gloves-pilfer-gloves",
    "name": "Pilfer Gloves",
    "category": "Gloves",
    "img": "assets/equipment/equip-gloves-pilfer-gloves.png"
  },
  {
    "slug": "equip-gloves-breaker-gauntlets",
    "name": "Breaker Gauntlets",
    "category": "Gloves",
    "img": "assets/equipment/equip-gloves-breaker-gauntlets.png"
  },
  {
    "slug": "equip-gloves-sunder-gloves",
    "name": "Sunder Gloves",
    "category": "Gloves",
    "img": "assets/equipment/equip-gloves-sunder-gloves.png"
  },
  {
    "slug": "equip-gloves-hex-gloves",
    "name": "Hex Gloves",
    "category": "Gloves",
    "img": "assets/equipment/equip-gloves-hex-gloves.png"
  },
  {
    "slug": "equip-gloves-swiftbreaker-gloves",
    "name": "Swiftbreaker Gloves",
    "category": "Gloves",
    "img": "assets/equipment/equip-gloves-swiftbreaker-gloves.png"
  },
  {
    "slug": "equip-gloves-counter-gloves",
    "name": "Counter Gloves",
    "category": "Gloves",
    "img": "assets/equipment/equip-gloves-counter-gloves.png"
  },
  {
    "slug": "equip-gloves-throwing-gloves",
    "name": "Throwing Gloves",
    "category": "Gloves",
    "img": "assets/equipment/equip-gloves-throwing-gloves.png"
  },
  {
    "slug": "equip-gloves-medic-gloves",
    "name": "Medic Gloves",
    "category": "Gloves",
    "img": "assets/equipment/equip-gloves-medic-gloves.png"
  },
  {
    "slug": "equip-gloves-focus-wraps",
    "name": "Focus Wraps",
    "category": "Gloves",
    "img": "assets/equipment/equip-gloves-focus-wraps.png"
  },
  {
    "slug": "equip-shoes-leather-boots",
    "name": "Leather Boots",
    "category": "Shoes",
    "img": "assets/equipment/equip-shoes-leather-boots.png"
  },
  {
    "slug": "equip-shoes-sprinter-shoes",
    "name": "Sprinter Shoes",
    "category": "Shoes",
    "img": "assets/equipment/equip-shoes-sprinter-shoes.png"
  },
  {
    "slug": "equip-shoes-jump-boots",
    "name": "Jump Boots",
    "category": "Shoes",
    "img": "assets/equipment/equip-shoes-jump-boots.png"
  },
  {
    "slug": "equip-shoes-sky-boots",
    "name": "Sky Boots",
    "category": "Shoes",
    "img": "assets/equipment/equip-shoes-sky-boots.png"
  },
  {
    "slug": "equip-shoes-haste-boots",
    "name": "Haste Boots",
    "category": "Shoes",
    "img": "assets/equipment/equip-shoes-haste-boots.png"
  },
  {
    "slug": "equip-shoes-hastera-boots",
    "name": "Hastera Boots",
    "category": "Shoes",
    "img": "assets/equipment/equip-shoes-hastera-boots.png"
  },
  {
    "slug": "equip-shoes-hastega-boots",
    "name": "Hastega Boots",
    "category": "Shoes",
    "img": "assets/equipment/equip-shoes-hastega-boots.png"
  },
  {
    "slug": "equip-shoes-slow-boots",
    "name": "Slow Boots",
    "category": "Shoes",
    "img": "assets/equipment/equip-shoes-slow-boots.png"
  },
  {
    "slug": "equip-shoes-slowra-boots",
    "name": "Slowra Boots",
    "category": "Shoes",
    "img": "assets/equipment/equip-shoes-slowra-boots.png"
  },
  {
    "slug": "equip-shoes-slowga-boots",
    "name": "Slowga Boots",
    "category": "Shoes",
    "img": "assets/equipment/equip-shoes-slowga-boots.png"
  },
  {
    "slug": "equip-shoes-float-shoes",
    "name": "Float Shoes",
    "category": "Shoes",
    "img": "assets/equipment/equip-shoes-float-shoes.png"
  },
  {
    "slug": "equip-shoes-teleport-boots",
    "name": "Teleport Boots",
    "category": "Shoes",
    "img": "assets/equipment/equip-shoes-teleport-boots.png"
  },
  {
    "slug": "equip-shoes-shade-boots",
    "name": "Shade Boots",
    "category": "Shoes",
    "img": "assets/equipment/equip-shoes-shade-boots.png"
  },
  {
    "slug": "equip-shoes-swift-shoes",
    "name": "Swift Shoes",
    "category": "Shoes",
    "img": "assets/equipment/equip-shoes-swift-shoes.png"
  },
  {
    "slug": "equip-shoes-evade-boots",
    "name": "Evade Boots",
    "category": "Shoes",
    "img": "assets/equipment/equip-shoes-evade-boots.png"
  },
  {
    "slug": "equip-accessory-comet-charm",
    "name": "Comet Charm",
    "category": "Accessory",
    "img": "assets/equipment/equip-accessory-comet-charm.png"
  },
  {
    "slug": "equip-accessory-starfall-sigil",
    "name": "Starfall Sigil",
    "category": "Accessory",
    "img": "assets/equipment/equip-accessory-starfall-sigil.png"
  },
  {
    "slug": "equip-accessory-skyfall-circlet",
    "name": "Skyfall Circlet",
    "category": "Accessory",
    "img": "assets/equipment/equip-accessory-skyfall-circlet.png"
  },
  {
    "slug": "equip-accessory-flare-ring",
    "name": "Flare Ring",
    "category": "Accessory",
    "img": "assets/equipment/equip-accessory-flare-ring.png"
  },
  {
    "slug": "equip-accessory-holy-pendant",
    "name": "Holy Pendant",
    "category": "Accessory",
    "img": "assets/equipment/equip-accessory-holy-pendant.png"
  },
  {
    "slug": "equip-accessory-ultima-orb",
    "name": "Ultima Orb",
    "category": "Accessory",
    "img": "assets/equipment/equip-accessory-ultima-orb.png"
  },
  {
    "slug": "equip-accessory-reapers-earring",
    "name": "Reaper's Earring",
    "category": "Accessory",
    "img": "assets/equipment/equip-accessory-reapers-earring.png"
  },
  {
    "slug": "equip-accessory-stone-gaze-brooch",
    "name": "Stone Gaze Brooch",
    "category": "Accessory",
    "img": "assets/equipment/equip-accessory-stone-gaze-brooch.png"
  },
  {
    "slug": "equip-accessory-chrono-anklet",
    "name": "Chrono Anklet",
    "category": "Accessory",
    "img": "assets/equipment/equip-accessory-chrono-anklet.png"
  },
  {
    "slug": "equip-accessory-dreamweaver-band",
    "name": "Dreamweaver Band",
    "category": "Accessory",
    "img": "assets/equipment/equip-accessory-dreamweaver-band.png"
  },
  {
    "slug": "equip-accessory-tricksters-bead",
    "name": "Trickster's Bead",
    "category": "Accessory",
    "img": "assets/equipment/equip-accessory-tricksters-bead.png"
  },
  {
    "slug": "equip-accessory-mute-medallion",
    "name": "Mute Medallion",
    "category": "Accessory",
    "img": "assets/equipment/equip-accessory-mute-medallion.png"
  },
  {
    "slug": "equip-accessory-eclipse-charm",
    "name": "Eclipse Charm",
    "category": "Accessory",
    "img": "assets/equipment/equip-accessory-eclipse-charm.png"
  },
  {
    "slug": "equip-accessory-venom-fang-talisman",
    "name": "Venom Fang Talisman",
    "category": "Accessory",
    "img": "assets/equipment/equip-accessory-venom-fang-talisman.png"
  },
  {
    "slug": "equip-accessory-soul-siphon-ring",
    "name": "Soul Siphon Ring",
    "category": "Accessory",
    "img": "assets/equipment/equip-accessory-soul-siphon-ring.png"
  },
  {
    "slug": "equip-accessory-phoenix-feather-charm",
    "name": "Phoenix Feather Charm",
    "category": "Accessory",
    "img": "assets/equipment/equip-accessory-phoenix-feather-charm.png"
  },
  {
    "slug": "equip-accessory-dawn-amulet",
    "name": "Dawn Amulet",
    "category": "Accessory",
    "img": "assets/equipment/equip-accessory-dawn-amulet.png"
  },
  {
    "slug": "equip-accessory-lifespring-bangle",
    "name": "Lifespring Bangle",
    "category": "Accessory",
    "img": "assets/equipment/equip-accessory-lifespring-bangle.png"
  },
  {
    "slug": "equip-accessory-swiftwind-torque",
    "name": "Swiftwind Torque",
    "category": "Accessory",
    "img": "assets/equipment/equip-accessory-swiftwind-torque.png"
  },
  {
    "slug": "equip-accessory-aegis-ward-bracelet",
    "name": "Aegis Ward Bracelet",
    "category": "Accessory",
    "img": "assets/equipment/equip-accessory-aegis-ward-bracelet.png"
  },
  {
    "slug": "equip-accessory-retaliation-ring",
    "name": "Retaliation Ring",
    "category": "Accessory",
    "img": "assets/equipment/equip-accessory-retaliation-ring.png"
  },
  {
    "slug": "equip-accessory-vitality-gem",
    "name": "Vitality Gem",
    "category": "Accessory",
    "img": "assets/equipment/equip-accessory-vitality-gem.png"
  }
];
  var BY_SLUG = {};
  ITEMS.forEach(function (it) { BY_SLUG[it.slug] = it; });
  var CATEGORIES = ["Weapon", "Armor", "Helmet", "Gloves", "Shoes", "Accessory"];
  function byCategory(cat) {
    return ITEMS.filter(function (it) { return it.category === cat; });
  }
  window.FED13EQUIPMENT = {
    items: ITEMS,
    bySlug: BY_SLUG,
    categories: CATEGORIES,
    byCategory: byCategory
  };
})();
