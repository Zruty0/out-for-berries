// Certified starter stock and screening-only ceilings; see calibration/{training,holdout}.json.
// Independent audit outcomes must never influence candidate acceptance.
export const TRAIL_PRESETS = [
  {
    "species": "mouse",
    "difficulty": 1,
    "seeds": [
      20890609,
      20270154,
      20278073,
      40262235
    ],
    "raw": {
      "n": 576,
      "mean": 121.953125,
      "p5": -10,
      "p50": 155,
      "p95": 160,
      "min": -10,
      "max": 160
    }
  },
  {
    "species": "mouse",
    "difficulty": 2,
    "seeds": [
      20367973,
      21213724,
      20279082,
      41310534
    ],
    "raw": {
      "n": 576,
      "mean": 100.3125,
      "p5": -10,
      "p50": 135,
      "p95": 160,
      "min": -10,
      "max": 160
    }
  },
  {
    "species": "mouse",
    "difficulty": 3,
    "seeds": [
      20264253,
      21110004,
      25830728,
      40683169
    ],
    "raw": {
      "n": 576,
      "mean": 75.46006944444444,
      "p5": -10,
      "p50": 95,
      "p95": 160,
      "min": -10,
      "max": 160
    }
  },
  {
    "species": "mouse",
    "difficulty": 4,
    "seeds": [
      25711170,
      21215742,
      22689867,
      42045655
    ],
    "raw": {
      "n": 576,
      "mean": 56.05034722222222,
      "p5": -10,
      "p50": 65,
      "p95": 160,
      "min": -10,
      "max": 160
    }
  },
  {
    "species": "mouse",
    "difficulty": 5,
    "seeds": [
      22884496,
      22578228,
      21957773,
      40580458
    ],
    "raw": {
      "n": 576,
      "mean": 39.626736111111114,
      "p5": -10,
      "p50": -10,
      "p95": 145,
      "min": -10,
      "max": 160
    }
  },
  {
    "species": "snake",
    "difficulty": 1,
    "seeds": [
      21262238,
      21374886,
      21487534,
      41366967
    ],
    "raw": {
      "n": 576,
      "mean": 121.68402777777777,
      "p5": -10,
      "p50": 130,
      "p95": 160,
      "min": -10,
      "max": 160
    }
  },
  {
    "species": "snake",
    "difficulty": 2,
    "seeds": [
      21682163,
      21794811,
      21279085,
      51631418
    ],
    "raw": {
      "n": 576,
      "mean": 89.91319444444444,
      "p5": -10,
      "p50": 120,
      "p95": 160,
      "min": -10,
      "max": 160
    }
  },
  {
    "species": "snake",
    "difficulty": 3,
    "seeds": [
      22206817,
      22214736,
      21384823,
      41787901
    ],
    "raw": {
      "n": 576,
      "mean": 74.47916666666667,
      "p5": -10,
      "p50": 90,
      "p95": 160,
      "min": -10,
      "max": 160
    }
  },
  {
    "species": "snake",
    "difficulty": 4,
    "seeds": [
      26292257,
      23996138,
      22537851,
      43569303
    ],
    "raw": {
      "n": 576,
      "mean": 55.39930555555556,
      "p5": -10,
      "p50": 40,
      "p95": 160,
      "min": -10,
      "max": 160
    }
  },
  {
    "species": "snake",
    "difficulty": 5,
    "seeds": [
      21999377,
      21588380,
      21596299,
      41475732
    ],
    "raw": {
      "n": 576,
      "mean": 39.670138888888886,
      "p5": -10,
      "p50": -10,
      "p95": 160,
      "min": -10,
      "max": 160
    }
  }
] as const;
