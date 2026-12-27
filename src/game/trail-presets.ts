// Certified starter stock and measured raw-score ceilings; see calibration/{training,holdout}.json.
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
      "n": 1152,
      "mean": 117.89930555555556,
      "p5": -10,
      "p50": 150,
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
      "n": 1152,
      "mean": 102.39149305555556,
      "p5": -10,
      "p50": 140,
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
      "n": 1152,
      "mean": 76.33680555555556,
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
      "n": 1152,
      "mean": 56.80555555555556,
      "p5": -10,
      "p50": 75,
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
      "n": 1152,
      "mean": 38.802083333333336,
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
      "n": 1152,
      "mean": 120.69444444444444,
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
      "n": 1152,
      "mean": 89.02777777777777,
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
      "n": 1152,
      "mean": 72.62152777777777,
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
      "n": 1152,
      "mean": 57.23090277777778,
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
      "n": 1152,
      "mean": 34.0625,
      "p5": -10,
      "p50": -10,
      "p95": 160,
      "min": -10,
      "max": 160
    }
  }
] as const;
