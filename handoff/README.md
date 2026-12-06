# Realm of Aldermere: generated asset handoff

Everything that was generated for the prototype, in its original full-size form, plus the
shrunken versions the browser game ships. 204 asset files, about 590 MB. `manifest.csv` lists
every file with its kind, size, pixel size or triangle/joint/clip details.

All of it was generated with Meshy on 2026-12-06: images with text-to-image and
image-to-image (model `nano-banana-2`), 3D models with image-to-3D from the concept images
(never text-to-3D), then Meshy rigging and animation. Designs are original; no third-party art
is included. Check Meshy's terms for your plan before commercial use.

## Folders

| Folder | What is in it |
|---|---|
| `characters/<name>/` | One folder per 3D character, see below. 10 characters. |
| `portraits/heroes/` | 8 party faces `f0`..`f7`, each in three expressions: calm (`f0.png`), `_wince`, `_out` (unconscious). |
| `portraits/npcs/` | 5 keeper faces: `orlen` (smith), `varga` (weapon master), `ilmar` (sage), `maren` (temple sister), `reeve`. |
| `rooms/` | 5 interior pictures (`shop`, `guild`, `temple`, `hall`, `rest`) and the `title` backdrop. |
| `textures/` | 24 tiling surface photos (grass, dirt, cobble, stone, brick, timber, roof, water, sky and so on). |
| `sprites/` | 7 foliage cut-outs (`oak`, `oak2`, `pine`, `bush`, `blossom`, `flower`, `tuft`). Backgrounds are flat; the game keys them out. |
| `icons/` | 23 item pictures, named by the game's item id. |
| `web_pack/` | The three files the browser game loads: the same art packed as base64 inside JavaScript. |
| `meta/` | Every prompt sent, and the Meshy task ids. |

## Characters

`goblin`, `archer` (goblin archer), `chief` (goblin chief), `skeleton`, `ogre`, `wolf`,
`spider`, and the townspeople `reeve`, `man`, `woman`.

| File | What it is |
|---|---|
| `concept.png` | The picture the model was made from. |
| `model_static.glb` | Textured mesh, 12,000 triangles, no skeleton. |
| `basecolor.png` | The model's colour texture, 2048 x 2048. |
| `rigged.glb` / `rigged.fbx` | Skinned to a skeleton, rest pose, no clips. |
| `animations.glb` / `animations.fbx` | Skinned, with every clip the game uses in one file. **Start here.** |
| `extra_walking.*`, `extra_running.*` | Stock walk and run clips that came free with rigging. Not used in the game. |
| `game_ready.glb` | What the game ships: about 6,000 triangles, 512 px WebP texture, same clips. |

Clips, in file order (the game reads them by position):

| Character | Clips |
|---|---|
| goblin | Idle, Run_02, Attack, Hit_Reaction, Dead |
| archer | Idle, Run_02, Archery_Shot, Hit_Reaction, Shot_and_Fall_Backward |
| chief | Combat_Stance, Walk_Fight_Forward, Charged_Axe_Chop, Hit_Reaction, Knock_Down |
| skeleton | Idle, Monster_Walk, Attack, Hit_Reaction, dying_backwards |
| ogre | Idle, Slow_Orc_Walk, Heavy_Hammer_Swing, Hit_Reaction, Knock_Down |
| wolf | wolf_idle_fight, wolf_run_fight_forward, wolf_jump_start, wolf_dead |
| reeve, man | Idle, Casual_Walk, Stand_and_Chat |
| woman | Idle, Walking_Woman, Stand_and_Chat |
| spider | none: static mesh only, the game moves it in code |

Bipeds have 24 joints, the wolf 54.

## Known problems

- **spider** was never rigged, so it has no skeleton, no clips and no FBX.
- **chief** lost the axe and shield from its concept picture in the 3D conversion.
- The **shop** room picture shows a keeper who does not match the `orlen` portrait.
- Textures were prompted as seamless but were not checked tile-by-tile; expect visible seams on some.
- Sprites and icons have a flat background, not real transparency.
- `meta/image_prompts.json` has a leftover entry `p_warden` (a pilot picture that was not kept)
  and no entry for `p_f0`; that prompt is in `meta/prompt_jobs_all.json`.
- Meshy's own download links for these tasks expire about three days after generation.
  These files are the copies.

## Meta files

- `image_prompts.json`: name, Meshy task id, model and prompt for each picture.
- `prompt_jobs_all.json`, `prompt_jobs_expressions.json`, `prompt_jobs_portrait_redo.json`: the
  job lists as sent (the expression pictures were made from the calm portrait with image-to-image).
- `meshy_task_ids.json`: image-to-3D, rigging and animation task id per character.
- `meshy_animation_action_ids.json`: the Meshy animation library ids requested per character, in clip order.
