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
- Snakes patrol, pause to signal first detection, pursue and search their last-seen position. They do not occupy exit tiles.
- Grass permits Hide. Waiting preserves hiding; movement reveals the mouse. An animal that already observed the hiding square can investigate it.
- Mouse sight: three-square Chebyshev radius, rock-occluded. Previously explored terrain stays dim; unseen dynamic entities/food are not drawn. Nearby snakes trigger a non-directional rustle warning.
- Retry restores the current trail, removing its attempt's points and collected items. Earlier completed-trail points remain.
- Entering an exit resolves before enemies move. Intermediate exits bank the trail once; the last exit completes the trip.

## Controls and presentation

Portrait primary. Follow-camera with tiles at least 44 CSS pixels, swipe-to-step, adjacent-tap, 44+ pixel direction buttons, contextual Hide and Wait. Keyboard arrows/WASD, Space, H. Help pauses input.

Small screens may show less of the sight radius at once; camera follows the mouse. Landscape remains usable by vertical scrolling. Original Canvas woodland artwork, no audio.

## Deliberately deferred

Additional playable species and sight ranges; chase/pounce/climb; procedural maps; full food-chain simulation; upgrades; online leaderboards; multiplayer; installable/offline PWA.

## Balance

Each trail has an obvious low-risk northern route. The complete direct route scores 60 from twelve seed piles; richer berry/prey detours are optional. This is an initial balance baseline, not a claim of ideal difficulty or an optimal-score solution.
