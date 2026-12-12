# SLICR

A 3D glass block puzzle for the browser. Fill a flat layer of the cube and a blade of light slices it clean off.

**Play: https://fanaustinca.github.io/slicr/**

## Modes
- **Classic**: Beginner (4×4×4), Medium (5×5×5) and Expert (6×6×6 with multi-layer pieces). Levels rise as you slice, shapes get harder, and short dares pay out power-ups.
- **Gem rush**: the same three sizes with glowing gems worth 500 points each, which also push your combo up.
- **Daily cube**: one seeded cube per day, with a streak.
- **Adventure**: 60 levels in three worlds. Mosswood has creeping vines, Coral Deep has bubble blocks that float up, and Starfall has black holes that swallow neighbours.

## Controls
| | Mouse / touch | Keys |
|---|---|---|
| Place a piece | drag it onto the glowing layer | `1` `2` `3`, then click |
| Rotate it | tap it (right-click while dragging) | `R` |
| Change layer | layer bar or scroll wheel | `↑` `↓` |
| Spin the cube | drag empty space | `Q` `E` |
| Power-ups | buttons on the left | `Z` `X` `C` |

## Developer commands
Press `` ` `` in the game for a command box, or type `dev.help()` in the browser console. Handy ones: `dev.gallery()` shows every block style side by side, `dev.style('neon')` puts one on, `dev.tour()` cycles through them, `dev.unlock()` opens everything and `dev.lock()` undoes it. Games you cheat in are not scored.

## Development
```
npm install
npm run dev     # http://localhost:8961
npm test        # build, rules tests, then a real browser playing with the mouse
npm run tune    # the bot plays every level and rewrites star targets and move limits
GPU=1 npm run shots -- title classic l30 clear --tag review
```
- `src/core/`: the rules, with no DOM or rendering. Every turn returns a list of steps.
- `src/render/`: Three.js. `blocks.js` is the ray-cast glass shader, `stage.js` has the water simulation and post effects, `view.js` plays the steps back.
- `src/dsp.js`, `src/songs.js`, `src/audio.js`: every sound and all six songs are synthesized on load; there are no audio files.
