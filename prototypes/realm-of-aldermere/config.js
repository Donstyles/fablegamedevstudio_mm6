// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is roaming and fighting as a four-hero party fun in real time alone, with no turn-based mode to fall back on?
// Date: 2026-12-06
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (index.html); the tweak panel, an add-on, writes them back here.
window.CONFIG = {
  seed: 1, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
  volume: { value: 0.5, min: 0, max: 1, step: 0.05 },

  // ---- The party's body: movement with weight ----
  walk_speed: { value: 7.5, min: 3, max: 14, step: 0.25 },      // m/s at full stride
  walk_accel: { value: 38, min: 8, max: 120, step: 1 },         // m/s^2 getting up to speed
  walk_friction: { value: 9, min: 2, max: 30, step: 0.5 },      // 1/s slowing when keys are released
  turn_speed: { value: 2.4, min: 0.8, max: 5, step: 0.1 },      // rad/s on the arrow keys
  mouse_sens: { value: 0.0024, min: 0.0005, max: 0.008, step: 0.0001 }, // rad per pixel
  head_bob: { value: 0.085, min: 0, max: 0.25, step: 0.005 },   // m of bob at full stride
  stride_length: { value: 2.3, min: 1, max: 4, step: 0.1 },     // m between footfalls

  // ---- The fight: real time only ----
  melee_reach: { value: 3.6, min: 2, max: 6, step: 0.1 },       // m from the party to a monster's hide
  recovery_scale: { value: 1, min: 0.4, max: 2, step: 0.05 },   // multiplies every hero's recovery time
  hero_damage_scale: { value: 1, min: 0.4, max: 3, step: 0.05 },
  spell_damage_scale: { value: 1, min: 0.4, max: 3, step: 0.05 },
  monster_hp_scale: { value: 1, min: 0.3, max: 3, step: 0.05 },
  monster_damage_scale: { value: 1, min: 0.3, max: 3, step: 0.05 },
  monster_speed_scale: { value: 1, min: 0.4, max: 2, step: 0.05 },
  aggro_range: { value: 26, min: 8, max: 60, step: 1 },         // m at which a pack turns on the party
  knockback: { value: 7, min: 0, max: 20, step: 0.5 },          // m/s a solid blow shoves a goblin-weight monster
  hit_stop: { value: 0.07, min: 0, max: 0.2, step: 0.005 },     // s the world holds on a heavy blow
  shake_hit: { value: 0.05, min: 0, max: 0.2, step: 0.005 },    // rad of view kick when the party lands a blow
  shake_hurt: { value: 0.09, min: 0, max: 0.3, step: 0.005 },   // rad of view kick when a hero is struck
  front_row_weight: { value: 3, min: 1, max: 8, step: 0.25 },   // how much likelier the first two heroes are struck
  sp_regen: { value: 0.22, min: 0, max: 2, step: 0.02 },        // spell points per second, each hero
  potion_heal: { value: 28, min: 5, max: 80, step: 1 },

  // ---- Gore ----
  blood_amount: { value: 1, min: 0, max: 3, step: 0.1 },        // multiplies blood particles and pools
  sever_chance: { value: 0.75, min: 0, max: 1, step: 0.05 },    // chance each killing blow takes a limb or the head
  burst_overkill: { value: 0.5, min: 0.1, max: 2, step: 0.05 }, // a spell kill past this share of max health bursts the body
  gib_limit: { value: 160, min: 20, max: 400, step: 10 },       // pieces kept on the ground
  decal_limit: { value: 380, min: 40, max: 400, step: 10 },     // blood pools kept

  // ---- The challenge ----
  wipe_gold_loss: { value: 0.3, min: 0, max: 0.9, step: 0.05 }, // share of gold the temple keeps after a wipe
  start_gold: { value: 200, min: 0, max: 2000, step: 10 },
  xp_scale: { value: 1, min: 0.25, max: 4, step: 0.05 },
  gold_scale: { value: 1, min: 0.25, max: 4, step: 0.05 },
  train_cost: { value: 40, min: 5, max: 400, step: 5 },         // gold per level being trained to
  temple_cost: { value: 30, min: 0, max: 300, step: 5 },
  mine_reward: { value: 500, min: 0, max: 5000, step: 50 },
  ogre_power: { value: 1, min: 0.3, max: 3, step: 0.05 },       // the over-levelled camp past the river

  // ---- The look: filters and renderers ----
  render_height: { value: 540, min: 240, max: 1080, step: 60 }, // lines the 3D view is drawn at before the filter
  color_levels: { value: 28, min: 6, max: 64, step: 1 },        // shades per channel after dithering
  dither: { value: 1, min: 0, max: 2, step: 0.05 },
  bloom: { value: 0.75, min: 0, max: 2, step: 0.05 },
  grain: { value: 0.045, min: 0, max: 0.2, step: 0.005 },
  vignette: { value: 0.35, min: 0, max: 1, step: 0.05 },
  saturation: { value: 1.18, min: 0.5, max: 2, step: 0.02 },
  fov: { value: 68, min: 50, max: 100, step: 1 },               // degrees
  view_distance: { value: 210, min: 80, max: 400, step: 10 },   // m to the fog's end outdoors
};
