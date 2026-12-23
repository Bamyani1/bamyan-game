# BAMYAN: The Light of Salsal

Third-person open-world browser game on real Bamyan map data, summer, before 2021. Three.js 0.187 (WebGL2), Rapier, postprocessing, TypeScript, Vite.

## Rules for every module
- Contract: `src/core/types.ts`. Talk to other modules only through `Game`. Each module exports `create(g): System` and sets its API on `g` inside `create` (e.g. `g.player = ...`), not in `init`.
- Metres; x east, z south, y up; yaw 0 faces +z and yaw = atan2(dx, dz). Vehicles and characters face +z at yaw 0.
- Ground height: `g.world.heightAt(x, z)`; on galleries, stairs, bridges, floors: `g.world.floorAt` or `g.physics.groundY`.
- Real data: `g.world.j` (roads, rivers, bridges, cliff), `g.world.buildings`, `g.world.trees`. Never invent a layout where real data exists.
- Colliders: `g.physics.stream(...)` for anything numerous, `trimesh`/`staticBox` for large unique pieces. Use the groups in `src/core/physics.ts`.
- Materials: normal `MeshStandardMaterial`; the engine adds cascaded shadows, fog and shared uniforms by itself. In a custom `onBeforeCompile`, `gTime`, `gWind`, `gNight` are available if you declare them; `gSunDir` and `gFogSun` are already declared. If two materials share onBeforeCompile source but differ in behaviour, give each a `customProgramCacheKey`.
- Performance budget at 1600x900 high on an M4, whole game at 60 fps: 700 draw calls, 3.5 M triangles. Merge or instance by 128-256 m cell, cull by distance, no per-frame allocation in hot paths, no `new Material` per object.
- A missing asset must degrade to something plausible, never crash. Assets: `public/assets/**/manifest*.json` (still being delivered; check what exists, use the names in the briefs).
- Look for quality: PBR textures, wear, dust, variation, contact with the ground. No flat colours, no cartoon shapes, no repeated clones in a row.
- Setting: read `docs/research.md` (arrives early). No flags, no real political or armed groups, no sectarian or ethnic content, no real private people. The looters are just criminals.
- UI and code comments short and plain. English text with optional Dari line in Persian script.

## Checking your work
Dev server is already running at http://localhost:5199 (do not start another). Typecheck: `npx tsc --noEmit`.
Screenshot: `node tools/qa/shot.mjs <out.png> "<query>" [seconds] [--eval "js"] [--size 1600x900]`. Chromium cannot start inside the Bash sandbox (mach port denied), so that one command needs `dangerouslyDisableSandbox: true`; nothing else does.
Query: `qa` (skip title), `only=a,b` / `off=a,b` (modules: ground nature heritage town player npcs vehicles audio ui missions), `t=16.5` (hour), `cam=x,y,z,tx,ty,tz` (y above ground), `quality=high`. `window.__game` is the Game.
Run one browser at a time, use `only=` to keep it light, write files whole (others hot-reload from the same server), and look at every screenshot you take.

## Places (x, z)
Big niche (-1004,-718), small niche (-215,-955), cliff line in `world.j.cliff`; road below the cliff z about -570..-670. Bazaar road (-46,-201) to (1274,-123) along z about -200..-290. West bridge (-267,-82), north bridge (663,-473). Gholghola hill polygon `world.j.gholghola`, summit (886,560), ticket office side is south-west (736,745), road to it from (107,71) via (502,199).

## Anchors (`g.world.setAnchor`, set in `init`; read with `g.world.anchor(name, fallbackX, fallbackZ)`)
- heritage: big_base, big_stairs (entry at the foot), big_head (gallery above the head), dig_site, evidence_1..3, projector, crowd_centre, small_base, ghol_parking, ghol_gate, ghol_yard, ghol_top, ghol_guard_1..6, relic_spot
- town: home, home_bike, teahouse_door, tea_seat_player, tea_seat_uncle, depot, potato_field, sack_1..6, hilux_spot, police_post, garage

## Story
Hero: Nawroz, about 25, driver. Kaka Qurban: his uncle, tea-house owner and potato grower. Ustad Zahra: archaeologist. Basir: 12, cave-side boy who sees everything. The Broker (Dalal): buys looted pieces.
1. **Chai Sabz**: morning, home near the cliff road. Walk, take the motorbike, ride to the tea house, tea with Kaka Qurban. Teaches walking, camera, interacting, driving.
2. **Kachalu**: load potato sacks on the Hilux, drive them to the bazaar depot in time; hard knocks lose sacks.
3. **The Empty Niche**: Zahra at the big niche. Climb the stairs inside the cliff to the gallery above the head, find the fresh dig, photograph three pieces of evidence. The looters arrive, take the relic, run.
4. **Dust**: chase their pickup east along the cliff road, over the north bridge, through the bazaar, to Gholghola. Ram it or keep up.
5. **City of Screams**: up the ruins at sunset. Sneak or fight through the crew, beat the Broker, take the relic back.
6. **The Light of Salsal**: drive the relic home at dusk with their cars behind you. The village gathers at the niche, lamps, dambura; Salsal returns as light. Credits, then free roam.
Free roam: tea, taxi-style rides, 12 hidden pottery sherds, police heat for bad driving and brawls.

## Shared machine queue (required)
The machine also runs the owner's own work. Every QA browser must come from `import { launch } from './browser.mjs'` (tools/qa); close it in `finally`. Every heavy job (Blender, long Python, ffmpeg batches) runs as `node tools/qa/heavy.mjs <command> args`. Never start parallel copies of a job; stop your own leftovers before starting a new run, and never touch processes you did not start.
