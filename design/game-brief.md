# Game Brief: Realm of Aldermere

## In your words
A game like might and magic 6 but modernized, same charm, same scope, full length, scrap the turn-based-mode.

1. World: usual
2. Party: party creation screen just like mm6
3. Modernized: modernized means better lightning, quality of life, amount of props, detail of architecture, towns, buildings, effects
4. Fights: same as mm6
5. Charm: writing was completely unironic and didnt make fun of itself. art looked like digitized photographs, low-poly 3D world, low-poly 3D monsters, use of screen and texture filters and special renderers, bright glowing particles, meaty combat, powerful spells, everything should habe weight and impact movement spells attacks and monsters alike, diagetic UI and inventory, four portraits reacting, skill trainers and guild spell shops, roaming freely into areas too hard for you
6. Look: 90s low-poly 3D with low poly 3d monsters run through filters and renderers. palette like mm6
7. Setting: no scifi layer
8. Difficulty: usual

Change: add gore and dismemberment

After play: ok, but it looks like shit on the screenshots
After play: i will provide mm6 reference images now (21 screenshots supplied: town, hills, shop and temple interiors, goods on planks, stats, skills and spell book pages)
After play: man look at your screenshots its not even close to the quality of mm6
After play: you can use meshy, but be carefuly, text to 3d is pure shit, you have to use image to 3d.

**Pitch:** Roll four heroes, walk out of town into a sunlit open valley, and fight packs of monsters in weighty real time through one first-person view.

**Genre:** first-person party RPG (free-roaming dungeon crawler + action RPG + open world) *(inferred (strong))*

**Controls:** WASD to move, mouse to look, click to attack with whoever is ready, number keys for each hero's readied spell, Tab frees the cursor for portraits, inventory and shops *(provisional)*

**Question:** Is roaming and fighting as a four-hero party fun in real time alone, with no turn-based mode to fall back on?

**Hooks:** one view, four heroes each on their own recovery timer; a region you can cross freely into fights you can't yet win; earnest, straight-faced fantasy.

**Intent:** payoff builds (from Might and Magic VI)

## Look and references
- Look: 90s low-poly 3D world and low-poly 3D monsters, textures that are digitized photographs (generated photo textures, photo portraits with hurt and unconscious faces, tree cut-outs, pictured item goods, building interiors shown as rendered rooms with their keeper; monsters and townsfolk are image-to-3D models, rigged and animated), run through screen and texture filters (dithered colour depth, soft bloom, slight film grain). Saturated green hills, blue sky, warm stone and red roofs; monsters and spell effects brightest on screen. Modern lighting: a real sun, cast shadows, torch-lit interiors, dense props and detailed buildings. Signature: bright glowing particles that light the walls around them. Blood sprays and pools on the ground and walls; monsters lose limbs and heads to heavy blows and burst apart under strong spells, and the pieces stay where they fall. Every figure drawn, no emoji, no plain circles.
- Screen: the 3D view framed top-left in grey marble, a right column with an arched map, quest and chronicle, gold and buttons, and the four oval portraits with health and spell bars along the bottom; shop goods on wooden planks, stats on dark slate, spells on parchment.
- References: Might and Magic VI (structure, palette mood, tone, the portrait row, screen layout from the supplied screenshots; all art original), Lunacid (90s low poly under modern light) *(guessed)*.
- View: 3D · Camera: first person, through the party's eyes

## First minute
The creation screen: four heroes, a class each, points to spread across stats, starting skills to pick, or take the ready party. You appear in the town square at midday, portraits and gold framed in carved stone along the screen's edge. A townsman tells you plainly what took the old mine. You walk out the gate; within sight, a pack of goblins turns on you. Each click swings the next ready hero's weapon with a thud and a stagger; a portrait winces when its hero is hit. Your mage's first firebolt blows the pack apart in sparks, blood and gold, and a severed goblin arm lands on the road.

## Challenge
The road is safe to learn on. The first real trouble is the mine's second room: a pack with archers behind it and a tougher leader, enough to down a careless party. Past the river stands a camp of ogres far above your level, open from the start. A wipe returns you to the town temple with some gold lost. Later: deeper rooms mix kinds, and the trainers' ranks are what make them winnable.

## Core loop
- Roam the valley and the mine, fighting packs in real time
- Gain experience, gold and gear
- Return to town: train levels and skills, buy spells, heal at the temple
- Go further than you could before; fall, and wake at the temple poorer

## Goal & fail state
- Clear the mine, take what lies at the bottom, and claim the reward in town *(provisional)*. The whole party down sends you to the temple with gold lost.

## Features
- [x] Party creation: four heroes, six original classes, stat points, starting skills
- [x] One open valley with a detailed town, a road, a river and the mine
- [x] Real-time party combat: melee, bows and spells, each hero on a recovery timer, hits with weight, knockback and screen shake
- [x] 4 monster kinds, each attacking differently, in packs around a tougher leader *(guessed)*
- [x] Four reacting portraits and a diegetic frame, inventory and gear compare
- [x] Six powerful spells with glowing particle effects
- [x] The photo-texture, filter and lighting pipeline
- [x] An over-levelled area open from the start
- [x] Gore and dismemberment: blood on hits, limbs and heads severed by killing blows, bodies and pieces that stay
- [x] Skill trainer, spell guild, temple and shop as building screens (thin stand-in)

## Your systems
- party creation screen · in the slice
- meaty real-time combat and powerful spells · in the slice
- four portraits reacting · in the slice
- screen and texture filters, special renderers, glowing particles · in the slice
- roaming freely into areas too hard for you · in the slice
- gore and dismemberment · in the slice
- diegetic UI and inventory · in the slice *(guessed)*
- skill trainers and guild spell shops · thin stand-in *(guessed)*
- towns and buildings · thin stand-in *(guessed)*
- same scope, full length · later

## Keep
-

## Avoid
- No turn-based mode
- No science-fiction layer
- No jokes at the game's own expense: the writing is earnest
- Might and Magic VI's name, art, characters, maps and interface art: this is an original world

## Out of scope
- The full-length world, more regions and towns: grow it
- Several dungeons and a quest line: grow it
- A world map with markers and fast travel: grow it
- Progress saved between sessions, a stash: grow it
- The full class, skill and spell-school roster: add it as a feature
- Traps, secret rooms, bosses with phases: change it after play

## Build order
1. The slice: creation, the town, the valley, the mine, combat, the wipe and the reward
2. Deepen trainers, guilds and inventory
3. Grow into a project and add regions, quests and saving

---
**Kill condition:** if real-time fights with four heroes still feel like button-mashing after two tuning rounds. *(guessed)*

**Who it's for / what they feel:** players who loved late-90s party RPGs and want that wonder and weight again. *(guessed)*

**Games you love / don't:** Love Might and Magic VI (charm, scope, earnest tone); don't love its turn-based mode.
