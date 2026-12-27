# Out for Berries — two woodland lives

## Confirmed direction

An animal parent ventures out for food and eventually reaches its babies. Phone-first web game inspired by Animal Quest; original implementation and visuals.

- Every fresh walk starts with New trail → choose the Mouse/Snake icon → Go. No animal is preselected; Go stays disabled until an explicit choice. Resume, retry and intermediate levels preserve the existing animal. Choosing/backing out never overwrites a save; Go asks confirmation before replacing an unfinished trip. Three discrete maps per mode: 12 × 16 for mouse, 14 × 20 for snake, not an open world. Both keep the stylized food-to-babies ending.
- Free exit squares lead from trail to trail. No quota, delivery or nest between levels.
- Final exit leads to the nest ending, score reveal, credits and a new trip.
- Easy completion, optional risky foraging for high scores.

## Prototype rules

Wood mouse and snake. Four-directional steps, Wait and Hide; one player action advances the woodland once. Blocked/invalid moves cost no turn. No clock, hunger or inventory limit.

- Berry 10, seed pile 5, beetle 25.
- Moving onto food/prey collects it once. Beetles wander without detecting or fleeing the player and pause every other turn. They have no !/? awareness marks, movement arrows or assistive perception/intent text; ordinary occupied-square safety still applies.
- Moving onto a snake or being reached by one ends that attempt.
- Snakes patrol, signal first detection, pursue and search their last-seen position. They skip movement on every fourth accepted trail turn but still observe. They do not occupy exit tiles.
- Snake moves commit before the mouse acts. Every visible predator and mouse/lizard prey shows its actual next-step arrow (red/blue, 27% opacity), including non-tracking animals; dodging does not retarget that move. ! means it currently detects the player (sight or a raccoon sniff); ? means it does not. Rest/first-alert/blocked turns show no movement arrow and no pause glyph. Wandering and last-known-location moves retain their arrows. Sight is refreshed after movement.
- Snake food: eggs 10, mice 30, lizards 20. Mice have player speed and two-square sight; lizards skip every third turn and see one square including diagonals. Both use square-radius, rock-blocked sight. Hidden players are unseen, but their occupied square is blocked to prey. All prey, including mouse-mode beetles, commit before input, except an intended step blocked by the player's new landing is canceled without retargeting. Followers stop behind a canceled leader, preserving occupancy and actual movement history. Catch prey by stepping/pouncing onto its current square, not by waiting for it to walk into you.
- Idle mice choose reachable destinations 4–8 path steps away and follow them across turns, rather than rotating neighboring moves. They remember 12 recent positions and prefer fresh destinations/first steps. Rechoose on arrival or obstruction; in confined pockets use the farthest reachable cells. Seeing the player clears the roaming destination and uses unchanged one-step fleeing. Roaming never hunts a hidden player; the current player square is excluded solely as occupied terrain. Goals/history are optional validated save fields; old saves start routes naturally.
- Raccoons are the snake's only predator: purposeful patrols, three-square rock-blocked sight, first-sighting warning pause, every-fourth-turn sniff pause. A sniff detects a hidden player one square away (including diagonals, with rock-occluded corners). It updates current awareness and last-seen/search memory without moving or catching that turn; other animals do not gain sight and cover is not globally removed. Food pickups within three squares provide a last-heard target (not updated player tracking). They pursue visible snakes, search their last seen/heard location for two turns, and resume patrol. Hiding does not erase a prior sighting. No persistent scent system or food stealing.
- Snake Pounce: two consecutive Wait/Hide actions (mixed allowed) charge it. A pounce takes one world turn and travels two cardinal cells or one diagonal cell, landing on a currently present egg/mouse/lizard. Empty cells, exits and predicted future prey positions are not pounce targets; food solely in the intermediate cell is insufficient. Straight pounces interact with both cells, including food and predators; no crossing rocks/exits or cutting blocked diagonal corners. Ordinary movement/pounce resets charge; invalid actions preserve it. Waiting while ready retains charge; retry/new trail resets it.
- Grass permits Hide. Waiting preserves hiding; movement reveals the player. An animal that already observed the hiding square can investigate it.
- Player sight in either mode: three-square Chebyshev radius, rock-occluded. Previously explored terrain stays dim; unseen dynamic entities/food are not drawn. Nearby snakes trigger a non-directional text rustle warning.
- Retry restores the current trail, removing its attempt's points and collected items. Earlier completed-trail points remain.
- Entering an exit resolves before enemies move. Intermediate exits bank the trail once; the last exit completes the trip.

## Controls and presentation

Portrait primary. Walkable adjacent map squares glow with translucent direction arrows; rocks have neither glow, arrows nor interactive movement targets; no bottom direction pad. Ordinary neighboring/far-cardinal taps take one step; a charged gold food target instead pounces directly. Empty diagonal taps and ambiguous diagonal swipes are ignored. Swipe-to-step and keyboard arrows/WASD, Space, H remain available; map controls also support keyboard/assistive activation. Bottom bar has Hide and Wait, plus a non-interactive Pounce charge indicator (0/2, 1/2, Ready) for snake. Gold food-target arrows appear automatically when charged; no arming/cancel mode. Normal neighboring steps and swipes remain available. Shift+arrows/WASD pounce straight, Q/E/Z/C diagonally; gold landing buttons also support keyboard/assistive activation. Targets refresh as prey moves; ready charge can remain without any food in range. Help pauses input.

Pinch zooms the map without spending turns or triggering a release move. − / + / Fit provide accessible alternatives. Fit sizes the camera to show the full sight diameter vertically and horizontally; zoom preference persists locally. Zooming changes neither animal sight nor explored terrain. Map tiles scale with zoom; ability/zoom controls retain 44+ pixel targets. Landscape can scroll vertically on short screens.

Visible snakes have a reddish outline and gentle pulsing/slithering accent, disabled under reduced-motion preferences. Animation pauses offscreen/in hidden tabs and never advances the game. Original Canvas woodland artwork: green player snake, masked/ring-tailed raccoon, small mice/lizards and eggs. Lizards have a low elongated body, angular earless snout, long tapered tail, bent/splayed legs with toes, dorsal stripe and markings rather than a round upright mammal silhouette. Mouse-mode player size stays unchanged; prey uses 55% mouse / 60% lizard art scale without shrinking world cells or hit targets. Both modes have family nest artwork.

Only two supplied clips play (Pete, 2026-12-26): Crunch Sound.wav, unchanged, for all food/prey pickups; Footstep Sound.wav for successful movement/pounces, including exits. The step file is attenuated to 15% amplitude for a subtle tap on phones too (iOS ignores element volume); its duration, channels and rate are preserved. No step for walls, waiting, hiding, retrying or fatal moves. Crunch replaces the step on food pickups. Both WAVs fetch and decode offline at page load; a low-latency Web Audio output warms on the first gesture, including touch-up activation on phones. A single buffer voice starts synchronously in the accepted input handler, before saving/drawing, with no media seek/startup or added scheduling delay. Each new cue stops the previous voice. If loading/output is not ready, skip that cue rather than replaying it late; gameplay never waits. Device/Bluetooth output latency is outside application scheduling. No snake/win/loss/UI effects; previous synthesized effects and speaker toggle stay removed. Visual warnings, rock-overlay fix and game saves are unchanged. The retired sound preference remains ignored. Playback failures never block turns; help/home/backgrounding stop playback.

## Deliberately deferred

Further playable species; climb; procedural maps; full food-chain simulation; upgrades; online leaderboards; multiplayer; installable/offline PWA.

## Balance

Each trail has an obvious low-risk northern route. The complete direct mouse route scores 60 from twelve seed piles; the direct snake route can finish with zero food. Larger snake trails add grass pockets and rock corners for optional hunting; richer berry/prey detours are optional. Best scores are tracked separately per animal. This is an initial balance baseline, not a claim of ideal difficulty or an optimal-score solution.
