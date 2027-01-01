import type {FoodKind,Level,Species} from './game/types';
import type {Sprite} from './sprite-art';
import {foodPoints} from './game/food';
export const FALCON_ENERGY_RULE='Each turn uses **Energy**. Food and resting do not refill it; reach the exit before it runs out.';
export const FALCON_LEGACY_SHOT='A Falcon previews a flight path and its dashed grab area before committing.';
export interface HelpFood {kind:FoodKind;sprite:Sprite;label:string;points:number}
export interface HelpContent {name:string;fact:string;foods:readonly HelpFood[];predators:readonly {sprite:Sprite;label:string}[];rules:readonly string[];shot:string}
/** Curated copy from vault projects/animal-game-help-content.md, verified d152694/v18.
 * Only the authored portrait/fact/foods/predators/rules/one screenshot; no general manual. */
export const HELP_CONTENT:Record<Species,HelpContent>={
  "mouse": {
    "name": "Mouse",
    "fact": "Mice use their whiskers to feel their way through narrow spaces.",
    "foods": [
      {
        "kind": "berry",
        "sprite": "berry",
        "label": "Berries",
        "points": 10
      },
      {
        "kind": "seed",
        "sprite": "seed",
        "label": "Seeds",
        "points": 5
      },
      {
        "kind": "beetle",
        "sprite": "beetle",
        "label": "Beetles",
        "points": 25
      }
    ],
    "predators": [
      {
        "sprite": "snake",
        "label": "Snake"
      },
      {
        "sprite": "raccoon",
        "label": "Raccoon"
      },
      {
        "sprite": "fox",
        "label": "Fox"
      },
      {
        "sprite": "owl",
        "label": "Owl"
      }
    ],
    "rules": [
      "**Hide:** hide in grass after breaking a predator's sight. Moving reveals you; waiting keeps you hidden.",
      "Nearby Raccoons can sniff you out.",
      "**Squeeze:** tap a diagonal arrow to slip between two rocks. No special button needed."
    ],
    "shot": "A hidden Mouse in grass beside a narrow diagonal gap between two rocks."
  },
  "rabbit": {
    "name": "Rabbit",
    "fact": "Rabbits use their strong back legs to leap away from danger.",
    "foods": [
      {
        "kind": "shoots",
        "sprite": "shoots",
        "label": "Shoots",
        "points": 3
      },
      {
        "kind": "clover",
        "sprite": "clover",
        "label": "Clover",
        "points": 4
      },
      {
        "kind": "dandelion",
        "sprite": "dandelion",
        "label": "Dandelions",
        "points": 6
      }
    ],
    "predators": [
      {
        "sprite": "fox",
        "label": "Fox"
      },
      {
        "sprite": "wolf",
        "label": "Wolf"
      },
      {
        "sprite": "owl",
        "label": "Owl"
      },
      {
        "sprite": "falcon",
        "label": "Falcon"
      },
      {
        "sprite": "bear",
        "label": "Bear"
      }
    ],
    "rules": [
      "**Bound:** tap a two-square arrow to cross two clear squares in one turn. Rocks and trees block the route.",
      "Take one ordinary move or **Wait** before bounding again.",
      "The **Bound** button shows only your two-square targets.",
      "A Bear grabs the outlined squares after its next step. Move clear."
    ],
    "shot": "A Rabbit has a highlighted two-square Bound across open grass to clover."
  },
  "squirrel": {
    "name": "Squirrel",
    "fact": "Squirrels bury nuts, and some forgotten seeds grow into trees.",
    "foods": [
      {
        "kind": "acorn",
        "sprite": "acorn",
        "label": "Acorns",
        "points": 10
      },
      {
        "kind": "berry",
        "sprite": "berry",
        "label": "Berries",
        "points": 10
      },
      {
        "kind": "mushroom",
        "sprite": "mushroom",
        "label": "Mushrooms",
        "points": 20
      }
    ],
    "predators": [
      {
        "sprite": "fox",
        "label": "Fox"
      },
      {
        "sprite": "owl",
        "label": "Owl"
      },
      {
        "sprite": "falcon",
        "label": "Falcon"
      }
    ],
    "rules": [
      "**Climb:** stand on a tree and tap Climb. Foxes and Falcons cannot reach you there—but Owls can.",
      "Up a tree, you can see farther and over obstacles.",
      "**Descend** before moving or collecting food."
    ],
    "shot": "A Squirrel sits safely in a tree while a Fox stands on the ground below."
  },
  "deer": {
    "name": "Deer",
    "fact": "Deer use keen hearing and a strong sense of smell to notice danger.",
    "foods": [
      {
        "kind": "shoots",
        "sprite": "shoots",
        "label": "Shoots",
        "points": 6
      },
      {
        "kind": "clover",
        "sprite": "clover",
        "label": "Clover",
        "points": 8
      },
      {
        "kind": "leaves",
        "sprite": "leaves",
        "label": "Leaves",
        "points": 12
      }
    ],
    "predators": [
      {
        "sprite": "wolf",
        "label": "Wolf"
      },
      {
        "sprite": "bear",
        "label": "Bear"
      }
    ],
    "rules": [
      "**Vault:** tap a highlighted landing to jump over one rock. The landing must be clear; you cannot jump trees or animals.",
      "Take three ordinary turns before vaulting again. **Vault** shows only jump targets.",
      "A Bear grabs the outlined squares after its next step. Move clear.",
      "**Tall:** see over rocks, not through trees."
    ],
    "shot": "A Deer can Vault over a rock to a clear clover-covered landing."
  },
  "bobcat": {
    "name": "Bobcat",
    "fact": "Bobcats are quiet hunters named for their short, bobbed tails.",
    "foods": [
      {
        "kind": "mouse",
        "sprite": "mouse",
        "label": "Mice",
        "points": 30
      },
      {
        "kind": "squirrel",
        "sprite": "squirrel",
        "label": "Grounded Squirrels",
        "points": 30
      },
      {
        "kind": "rabbit",
        "sprite": "rabbit",
        "label": "Rabbits",
        "points": 45
      }
    ],
    "predators": [
      {
        "sprite": "wolf",
        "label": "Wolf"
      }
    ],
    "rules": [
      "**Scramble:** step onto a rock to hide from your prey and stay safe from Wolves. No special button needed.",
      "From a rock, see over other rocks, not through trees.",
      "Step down to hunt; Squirrels up trees remain out of reach."
    ],
    "shot": "A Bobcat perches on a rock, sheltered from a Wolf on the ground."
  },
  "raccoon": {
    "name": "Raccoon",
    "fact": "Raccoons use their sensitive front paws to explore and handle food.",
    "foods": [
      {
        "kind": "berry",
        "sprite": "berry",
        "label": "Berries",
        "points": 10
      },
      {
        "kind": "egg",
        "sprite": "egg",
        "label": "Eggs",
        "points": 10
      },
      {
        "kind": "beetle",
        "sprite": "beetle",
        "label": "Beetles",
        "points": 25
      },
      {
        "kind": "mouse",
        "sprite": "mouse",
        "label": "Mice",
        "points": 30
      },
      {
        "kind": "snake",
        "sprite": "snake",
        "label": "Snakes",
        "points": 25
      }
    ],
    "predators": [
      {
        "sprite": "wolf",
        "label": "Wolf"
      }
    ],
    "rules": [
      "**Grab:** each step gathers reachable food on your landing and the four squares beside it—not diagonally. Waiting does not gather food.",
      "**Climb** a tree to escape Wolves and see over rocks, not through trees.",
      "**Descend** before moving or gathering again."
    ],
    "shot": "A Raccoon shelters in a tree above a Wolf, with Descend available."
  },
  "moose": {
    "name": "Moose",
    "fact": "Moose are the largest members of the deer family.",
    "foods": [
      {
        "kind": "shoots",
        "sprite": "shoots",
        "label": "Shoots",
        "points": 6
      },
      {
        "kind": "twigs",
        "sprite": "twigs",
        "label": "Twigs",
        "points": 8
      },
      {
        "kind": "leaves",
        "sprite": "leaves",
        "label": "Leaves",
        "points": 12
      }
    ],
    "predators": [
      {
        "sprite": "wolf",
        "label": "Wolf"
      },
      {
        "sprite": "bear",
        "label": "Bear"
      }
    ],
    "rules": [
      "**Charge:** tap an outlined animal up to two squares away in a straight line.",
      "Push it one square if there is room; stun it even if the push is blocked.",
      "It gets a normal action before you can stun it again.",
      "A Bear grabs the outlined squares after moving; **Charge** cancels that attack.",
      "**Tall:** see over rocks, not through trees."
    ],
    "shot": "A Moose has pushed a Wolf back and left it stunned."
  },
  "fox": {
    "name": "Fox",
    "fact": "Foxes use sharp hearing to find small animals hidden in grass.",
    "foods": [
      {
        "kind": "berry",
        "sprite": "berry",
        "label": "Berries",
        "points": 10
      },
      {
        "kind": "mouse",
        "sprite": "mouse",
        "label": "Mice",
        "points": 30
      },
      {
        "kind": "squirrel",
        "sprite": "squirrel",
        "label": "Grounded Squirrels",
        "points": 30
      },
      {
        "kind": "rabbit",
        "sprite": "rabbit",
        "label": "Rabbits",
        "points": 45
      },
      {
        "kind": "snake",
        "sprite": "snake",
        "label": "Snakes",
        "points": 25
      },
      {
        "kind": "lizard",
        "sprite": "lizard",
        "label": "Lizards",
        "points": 20
      }
    ],
    "predators": [
      {
        "sprite": "wolf",
        "label": "Wolf"
      }
    ],
    "rules": [
      "**Distract:** tap Distract, then a visible animal—even a predator—to change its next move when possible. This costs no turn.",
      "Watch its new arrow, then make your move. Distract is ready again after two ordinary turns.",
      "Squirrels up trees are out of reach; distracting one can make it descend on the next turn."
    ],
    "shot": "A Fox has distracted a nearby Wolf, whose red movement arrow now points away."
  },
  "hedgehog": {
    "name": "Hedgehog",
    "fact": "Hedgehogs curl into a ball so their spines protect their soft belly.",
    "foods": [
      {
        "kind": "beetle",
        "sprite": "hedgehog-beetle",
        "label": "Beetles",
        "points": 25
      },
      {
        "kind": "earthworm",
        "sprite": "earthworm",
        "label": "Earthworms",
        "points": 10
      },
      {
        "kind": "caterpillar",
        "sprite": "caterpillar",
        "label": "Caterpillars",
        "points": 15
      }
    ],
    "predators": [
      {
        "sprite": "wolf",
        "label": "Wolf"
      },
      {
        "sprite": "fox",
        "label": "Fox"
      },
      {
        "sprite": "badger",
        "label": "Badger"
      }
    ],
    "rules": [
      "**Curl:** stay still and protected for six turns, including activation. At **0/5**, protection is over.",
      "Badgers can unroll you; Foxes may wait nearby.",
      "**Uncurl** leaves you vulnerable. Take three uncurled turns to recharge."
    ],
    "shot": "A curled Hedgehog waits safely while a Wolf walks away."
  },
  "owl": {
    "name": "Owl",
    "fact": "Owls have soft-edged feathers that help them fly quietly.",
    "foods": [
      {
        "kind": "mouse",
        "sprite": "mouse",
        "label": "Mice",
        "points": 30
      },
      {
        "kind": "squirrel",
        "sprite": "squirrel",
        "label": "Squirrels",
        "points": 30
      },
      {
        "kind": "rabbit",
        "sprite": "rabbit",
        "label": "Rabbits",
        "points": 45
      },
      {
        "kind": "snake",
        "sprite": "snake",
        "label": "Snakes",
        "points": 25
      },
      {
        "kind": "lizard",
        "sprite": "lizard",
        "label": "Lizards",
        "points": 20
      }
    ],
    "predators": [
      {
        "sprite": "falcon",
        "label": "Falcon"
      }
    ],
    "rules": [
      "Fly over rocks and trees, and see over obstacles.",
      "**Swoop:** strike prey two straight squares away while it cannot see you. Tap its gold arrow, or Swoop for an available target.",
      "Stand on a tree to shelter from Falcons—no Climb button needed. You can catch Squirrels even up trees."
    ],
    "shot": "An Owl shelters on a tree and can Swoop across a rock to an unaware Mouse."
  },
  "bear": {
    "name": "Bear",
    "fact": "Most bears eat both plants and animals.",
    "foods": [
      {
        "kind": "berry",
        "sprite": "berry",
        "label": "Berries",
        "points": 10
      },
      {
        "kind": "acorn",
        "sprite": "acorn",
        "label": "Acorns",
        "points": 10
      },
      {
        "kind": "mushroom",
        "sprite": "mushroom",
        "label": "Mushrooms",
        "points": 20
      },
      {
        "kind": "rabbit",
        "sprite": "rabbit",
        "label": "Rabbits",
        "points": 45
      },
      {
        "kind": "deer",
        "sprite": "deer",
        "label": "Deer",
        "points": 60
      },
      {
        "kind": "squirrel",
        "sprite": "squirrel",
        "label": "Grounded Squirrels",
        "points": 30
      },
      {
        "kind": "raccoon",
        "sprite": "raccoon",
        "label": "Raccoons",
        "points": 45
      }
    ],
    "predators": [],
    "rules": [
      "**Grab:** after a step, gather reachable nearby forage, Rabbits and grounded Squirrels, including diagonals. Step onto Deer and Raccoons to catch them.",
      "**Tall:** see over rocks, not through trees.",
      "Start **Hungry**. Eating refills the gauge; turns use hunger and score. **Empty** ends the run.",
      "Come home **Sated** to win."
    ],
    "shot": "A Bear can step beside food and gather it, with the Hungry gauge visible."
  },
  "wolf": {
    "name": "Wolf",
    "fact": "Wolves often hunt together in family groups called packs.",
    "foods": [
      {
        "kind": "rabbit",
        "sprite": "rabbit",
        "label": "Rabbits",
        "points": 45
      },
      {
        "kind": "deer",
        "sprite": "deer",
        "label": "Deer",
        "points": 60
      },
      {
        "kind": "moose",
        "sprite": "moose",
        "label": "Moose",
        "points": 90
      },
      {
        "kind": "fox",
        "sprite": "fox",
        "label": "Foxes",
        "points": 45
      },
      {
        "kind": "bobcat",
        "sprite": "bobcat",
        "label": "Bobcats",
        "points": 60
      }
    ],
    "predators": [],
    "rules": [
      "Move one visible square at a time, including diagonals.",
      "While **Hungry**, other animals act only every other turn, giving you more chances to catch them.",
      "Start Hungry. Eating refills the gauge; turns use hunger and score. **Empty** ends the run.",
      "Returning Hungry lowers your award by one grade; no star means no victory."
    ],
    "shot": "A Hungry Wolf has diagonal movement choices while pursuing a Rabbit."
  },
  "badger": {
    "name": "Badger",
    "fact": "Badgers use strong front claws to dig underground homes.",
    "foods": [
      {
        "kind": "earthworm",
        "sprite": "earthworm",
        "label": "Earthworms",
        "points": 10
      },
      {
        "kind": "beetle",
        "sprite": "hedgehog-beetle",
        "label": "Beetles",
        "points": 25
      },
      {
        "kind": "berry",
        "sprite": "berry",
        "label": "Berries",
        "points": 10
      },
      {
        "kind": "mouse",
        "sprite": "mouse",
        "label": "Mice",
        "points": 30
      },
      {
        "kind": "hedgehog",
        "sprite": "hedgehog",
        "label": "Hedgehogs",
        "points": 35
      }
    ],
    "predators": [
      {
        "sprite": "wolf",
        "label": "Wolf"
      }
    ],
    "rules": [
      "**Daze:** tap an outlined animal directly beside you—not diagonally—to stun it without spending a turn. Ready again after two ordinary turns.",
      "Daze opens a curled Hedgehog, letting you catch it on your next move.",
      "Daze the same animal twice within four turns to make it flee for ten turns."
    ],
    "shot": "A Badger has dazed an adjacent Hedgehog, unrolling it for capture."
  },
  "snake": {
    "name": "Snake",
    "fact": "Snakes flick their tongues to pick up scents from the air and ground.",
    "foods": [
      {
        "kind": "egg",
        "sprite": "egg",
        "label": "Eggs",
        "points": 10
      },
      {
        "kind": "mouse",
        "sprite": "mouse",
        "label": "Mice",
        "points": 30
      },
      {
        "kind": "lizard",
        "sprite": "lizard",
        "label": "Lizards",
        "points": 20
      }
    ],
    "predators": [
      {
        "sprite": "raccoon",
        "label": "Raccoon"
      },
      {
        "sprite": "fox",
        "label": "Fox"
      },
      {
        "sprite": "owl",
        "label": "Owl"
      }
    ],
    "rules": [
      "**Hide** in grass to break a predator's sight from three squares away. Nearby hunters can still find you; moving reveals you.",
      "**Wait** or Hide twice to charge **Pounce**. Moving resets the charge.",
      "Pounce to food two straight squares away or one diagonally. Tap its gold arrow, or Pounce for an available target; rocks block the route."
    ],
    "shot": "A hidden Snake has a charged Pounce toward a Mouse two squares away."
  },
  "falcon": {
    "name": "Falcon",
    "fact": "Falcons use keen eyesight and fast flight to hunt.",
    "foods": [
      {
        "kind": "mouse",
        "sprite": "mouse",
        "label": "Mice",
        "points": 30
      },
      {
        "kind": "squirrel",
        "sprite": "squirrel",
        "label": "Grounded Squirrels",
        "points": 30
      },
      {
        "kind": "rabbit",
        "sprite": "rabbit",
        "label": "Rabbits",
        "points": 45
      },
      {
        "kind": "snake",
        "sprite": "snake",
        "label": "Exposed Snakes",
        "points": 25
      },
      {
        "kind": "owl",
        "sprite": "owl",
        "label": "Owls away from trees",
        "points": 60
      }
    ],
    "predators": [],
    "rules": [
      "Tap highlighted landings to fly over rocks and trees. Your heading limits turns; you cannot instantly reverse.",
      "**Stop** works after a one-square flight, not a two-square flight. Once stopped, choose a new direction.",
      "**Preview On:** tap a landing to inspect it, then tap the same landing again to fly. **Preview Off:** one tap flies.",
      "Catch prey along your route; otherwise grab one from the three-square fan ahead of your landing.",
      FALCON_ENERGY_RULE
    ],
    "shot": "A Falcon previews a flight path and its dashed grab area before committing, with Energy shown."
  }
};
/** Stable ascending point order, including saved-map price overrides; never mutate curated copy. */
export function helpFoods(species:Species,level?:Level):HelpFood[]{
 return HELP_CONTENT[species].foods.map(f=>({...f,points:level?foodPoints(f.kind,level):f.points})).sort((a,b)=>a.points-b.points);
}
