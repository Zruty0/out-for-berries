# Out for Berries — first forage

## Confirmed direction

An animal parent ventures out for food and eventually reaches its babies. Phone-first web game inspired by Animal Quest; original implementation and visuals.

- Three distinct 12 × 16 maps, not an open world.
- Free exit squares lead from trail to trail. No quota, delivery or nest between levels.
- Final exit leads to the nest ending, score reveal, credits and a new trip.
- Easy completion, optional risky foraging for high scores.

## Prototype rules

Wood mouse only. Four-directional steps, Wait and Hide; one player action advances the woodland once. Blocked/invalid moves cost no turn. No clock, hunger or inventory limit.

- Berry 10, seed pile 5, beetle 25.
- Moving onto food/prey collects it once. Beetles wander/flee and pause every other turn.
- Moving onto a snake or being reached by one ends that attempt.
- Snakes patrol, signal first detection, pursue and search their last-seen position. They skip movement on every fourth accepted trail turn but still observe. They do not occupy exit tiles.
- Snake moves commit before the mouse acts. A visible tracking snake shows its actual next-step red arrow; dodging does not retarget that move. ! means it currently sees the mouse; ? means it cannot. Rest/first-alert pauses show Ⅱ, with no movement arrow; lost-sight snakes also have no arrow. Sight is refreshed after movement.
- Grass permits Hide. Waiting preserves hiding; movement reveals the mouse. An animal that already observed the hiding square can investigate it.
- Mouse sight: three-square Chebyshev radius, rock-occluded. Previously explored terrain stays dim; unseen dynamic entities/food are not drawn. Nearby snakes trigger a non-directional text rustle warning.
- Retry restores the current trail, removing its attempt's points and collected items. Earlier completed-trail points remain.
- Entering an exit resolves before enemies move. Intermediate exits bank the trail once; the last exit completes the trip.

## Controls and presentation

Portrait primary. Walkable adjacent map squares glow with translucent direction arrows; rocks have neither glow, arrows nor interactive movement targets; no bottom direction pad. Tap a neighbor or farther along the same row/column for exactly one step. Diagonal taps and ambiguous diagonal swipes are ignored. Swipe-to-step and keyboard arrows/WASD, Space, H remain available; map controls also support keyboard/assistive activation. Bottom bar contains only Hide and Wait. Help pauses input.

Pinch zooms the map without spending turns or triggering a release move. − / + / Fit provide accessible alternatives. Fit sizes the camera to show the full sight diameter vertically and horizontally; zoom preference persists locally. Zooming changes neither animal sight nor explored terrain. Map tiles scale with zoom; ability/zoom controls retain 44+ pixel targets. Landscape can scroll vertically on short screens.

Visible snakes have a reddish outline and gentle pulsing/slithering accent, disabled under reduced-motion preferences. Animation pauses offscreen/in hidden tabs and never advances the game. Original Canvas woodland artwork.

Optional original Web Audio Foley (no music or external samples): very quiet paw taps; distinct berry squishes, seed crunches and beetle shell cracks; dramatic homecoming whoosh/chatter and loss thump/gust. A brief hiss sounds when a snake becomes visible to the mouse after not being visible on the preceding turn, including reappearances. This is independent of the snake's own tracking state and camera zoom. No repeating warning while continuously visible; terminal cues take priority. Intermediate exits do not play the win effect.

Speaker button on every screen toggles sound and persists separately from saves. Audio starts only after interaction; mute/backgrounding stops active or pending effects, with no replay on resume. Unsupported/blocked audio must never affect gameplay.

## Deliberately deferred

Additional playable species and sight ranges; chase/pounce/climb; procedural maps; full food-chain simulation; upgrades; online leaderboards; multiplayer; installable/offline PWA.

## Balance

Each trail has an obvious low-risk northern route. The complete direct route scores 60 from twelve seed piles; richer berry/prey detours are optional. This is an initial balance baseline, not a claim of ideal difficulty or an optimal-score solution.
