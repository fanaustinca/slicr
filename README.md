# SLICR

A 3D glass block puzzle for the browser. Fill a flat layer of the cube and a blade of light slices it clean off.

**Play: https://fanaustinca.github.io/slicr/**

## Modes
- **Classic**: Beginner (4×4×4), Medium (5×5×5) and Expert (6×6×6 with multi-layer pieces). Levels rise as you slice, shapes get harder, and short dares pay out power-ups.
- **Gem rush**: the same three sizes with glowing gems worth 500 points each, which also push your combo up.
- **Daily cube**: one seeded cube per day, with a streak.
- **Adventure**: 200 levels in ten worlds, plus two seasonal worlds of 20 levels, each with its own rule, scenery, block material, song and sounds.
  - Mosswood: creeping vines. Coral Deep: bubbles that float up. Starfall: black holes that swallow neighbours.
  - Emberforge: magma that melts down a layer at a time. Brasswork: gears that make whole layers turn.
  - Sunscar: hourglasses that crumble when their sand runs out. Thunderhead: storm blocks whose lightning fills gaps. Glowdeep: spores that grow caps beside them.
  - Voltline: flicker blocks that switch off and on. Northreach: frost hearts that freeze their neighbours.
  - Seasonal, open 1 December to 15 January and not counted in the level total: Winterlight (Christmas) has presents to open, Midnight (New Year) has rockets that clear their column.

In the endless modes a **lifeline** turns up two or three times a game: just before you run out of room you get a golden piece cut to finish a layer.

## Controls
| | Mouse / touch | Keys |
|---|---|---|
| Place a piece | drag it onto the glowing layer | `1` `2` `3`, then click |
| Spin it | tap it (right-click while dragging) | `R` |
| Tip it forward / roll it sideways | the two buttons on its slot | `F` `G` |
| Change layer | layer bar or scroll wheel | `↑` `↓` |
| Look around the cube | drag empty space | `Q` `E` |
| Power-ups | buttons on the left | `Z` `X` `C` |
| Pause | button at the top | `P` |

## Offline app (iPhone, iPad, Android, computers)

The website installs as an app that plays with no internet. On iPhone or iPad, open the site in Safari or Chrome, tap Share, then **Add to Home Screen**. On Android or a computer, use Chrome's **Install** option. After the first visit, every file is saved on the device (`pwa/sw.js`), and a new version is picked up the next time the app opens online. The installed app keeps its own progress, separate from the browser tab. Only the plain website build has this. The portal and Android builds leave it out (`pwa/plugin.js`).

## Android
The app is the same game inside Capacitor (`android/`, `src/platform/android.js`). GitHub builds it (workflow *Android app*), plays it on an emulated phone (`tests/android.mjs`) and keeps the APK and the unsigned store bundle as artifacts. `npm run android` refreshes the web part; `node tools/icons.mjs` redraws the icons.

No ad ever interrupts the app. From the second game on, players can choose to watch one for an undo, a used up power-up or a second chance after losing. These never run out, but the price rises within a game from 1 ad to 2 to 3. All numbers are in `src/rewards.js`; `node tests/rewards.mjs` checks the flow with a stand-in. The ad ids in `src/platform/admob.js` and `strings.xml` are Google's public test ids and earn nothing: **replace them before a store release**, with one ad unit per reward so that AdMob reports each one separately.

## Development
```
npm install
npm run dev     # http://localhost:8961
npm test        # build, rules tests, then a real browser playing with the mouse
node tools/endless.mjs  # how long endless games last for a hasty bot and one that plans ahead
npm run tune    # the bot plays every level and rewrites star targets and move limits
GPU=1 npm run shots -- title classic l30 clear --tag review
```
- `src/core/`: the rules, with no DOM or rendering. Every turn returns a list of steps.
- `src/render/`: Three.js. `blocks.js` is the ray-cast glass shader, `stage.js` has the water simulation and post effects, `view.js` plays the steps back.
- `src/dsp.js`, `src/songs.js`, `src/audio.js`: every sound and every song is synthesized on load; there are no audio files.

## Game portals
Work on `main` only. The `crazygames` and `poki` branches hold the same code with a different `platform.json`, and GitHub merges every tested push to `main` into them by itself. Each run keeps the finished builds as the artifacts `slicr-crazygames` and `slicr-poki`.

- `src/platform/`: one small file per site with its SDK calls (ads, saves, mute, gameplay signals). Nothing else in the game knows which site it is on.
- `node tests/portal.mjs crazygames` (or `poki`) builds for that site and checks it against the site's rules with a stand-in SDK. The folder to upload is `portal/<site>`.
- `node tools/media.mjs` films the covers and preview videos into `media/`.
- `node tools/bench.mjs` measures the frame cost of every scene.
