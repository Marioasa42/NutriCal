import type {
  FrontPose,
  Joint,
  LimbSpec,
  ProfilePose,
  Vec,
} from '@/features/gym/animation/skeleton';

/**
 * Animaciones propias de ejercicios (D-064).
 *
 * Dos usos: los siete ejercicios del catálogo que no traen fotos (burpees,
 * jumping jacks, halo con kettlebell...) y una alternativa sin conexión para
 * los básicos más habituales, cuando sus fotos todavía no están en la caché.
 *
 * Cada animación es una lista de posturas clave; el SVG pasa de una a otra
 * y vuelve a la primera. Todas las cifras son coordenadas del viewBox
 * 160 × 120 con el suelo en y = 110.
 */

export type Scenery =
  | { readonly kind: 'line'; readonly from: Vec; readonly to: Vec; readonly width?: number }
  | {
      readonly kind: 'rect';
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
    }
  | { readonly kind: 'circle'; readonly at: Vec; readonly radius: number };

export type Prop =
  | { readonly kind: 'plate'; readonly joint: Joint; readonly radius?: number }
  | { readonly kind: 'dumbbell'; readonly joint: Joint }
  | { readonly kind: 'kettlebell'; readonly joint: Joint }
  | { readonly kind: 'pad'; readonly joint: Joint }
  /** Un segmento recto centrado en la articulación: la barra de un jalón, la plataforma de la prensa. */
  | { readonly kind: 'segment'; readonly joint: Joint; readonly half: Vec }
  /** Un cable desde un punto fijo (la polea) hasta la articulación. */
  | { readonly kind: 'cable'; readonly from: Vec; readonly joint: Joint };

interface AnimationBase {
  /** Duración de un ciclo completo, en segundos. */
  readonly seconds: number;
  readonly props: readonly Prop[];
  readonly scenery: readonly Scenery[];
}

/**
 * Unión discriminada por `view`: si es 'profile', las posturas son de perfil;
 * si es 'front', de frente. TypeScript no deja mezclarlas.
 */
export type ExerciseAnimation =
  | (AnimationBase & { readonly view: 'profile'; readonly poses: readonly ProfilePose[] })
  | (AnimationBase & { readonly view: 'front'; readonly poses: readonly FrontPose[] });

const FLOOR: Scenery = { kind: 'line', from: [8, 111], to: [152, 111], width: 2 };

const hanging: LimbSpec = { upper: 0, lower: 0 };
const planted = (x: number, y = 107): LimbSpec => ({ to: [x, y], bend: -1 });
const STANDING_HIP: Vec = [74, 65];

function standing(arm: LimbSpec, lean = 0): ProfilePose {
  return { hip: STANDING_HIP, lean, arm, leg: planted(76) };
}

const squat: ExerciseAnimation = {
  view: 'profile',
  seconds: 2.6,
  poses: [
    { hip: [74, 65], lean: 6, leg: planted(78), arm: { upper: -40, lower: 160 } },
    { hip: [60, 90], lean: 42, leg: planted(78), arm: { upper: -76, lower: 124 } },
  ],
  props: [{ kind: 'plate', joint: 'hand', radius: 10 }],
  scenery: [FLOOR],
};

const gobletSquat: ExerciseAnimation = {
  view: 'profile',
  seconds: 2.6,
  poses: [
    { hip: [74, 65], lean: 4, leg: planted(78), arm: { upper: 10, lower: 150 } },
    { hip: [62, 90], lean: 30, leg: planted(78), arm: { upper: -20, lower: 120 } },
  ],
  props: [{ kind: 'kettlebell', joint: 'hand' }],
  scenery: [FLOOR],
};

const deadlift: ExerciseAnimation = {
  view: 'profile',
  seconds: 2.8,
  poses: [
    { hip: [66, 82], lean: 65, leg: planted(78), arm: hanging },
    { hip: [74, 65], lean: -2, leg: planted(78), arm: hanging },
  ],
  props: [{ kind: 'plate', joint: 'hand', radius: 9 }],
  scenery: [FLOOR],
};

const romanianDeadlift: ExerciseAnimation = {
  view: 'profile',
  seconds: 2.8,
  poses: [
    { hip: [74, 65], lean: -2, leg: planted(76), arm: hanging },
    { hip: [62, 68], lean: 75, leg: planted(76), arm: hanging },
  ],
  props: [{ kind: 'plate', joint: 'hand', radius: 8 }],
  scenery: [FLOOR],
};

const BENCH: readonly Scenery[] = [
  FLOOR,
  { kind: 'rect', x: 44, y: 81, width: 56, height: 4 },
  { kind: 'line', from: [50, 85], to: [50, 111], width: 3 },
  { kind: 'line', from: [94, 85], to: [94, 111], width: 3 },
];

function benchPress(prop: Prop): ExerciseAnimation {
  const lying = (arm: LimbSpec): ProfilePose => ({
    hip: [92, 78],
    lean: 270,
    leg: { to: [112, 107], bend: -1 },
    arm,
  });
  return {
    view: 'profile',
    seconds: 2.4,
    poses: [lying({ upper: 180, lower: 180 }), lying({ upper: 40, lower: 175 })],
    props: [prop],
    scenery: BENCH,
  };
}

function overheadPress(prop: Prop): ExerciseAnimation {
  return {
    view: 'profile',
    seconds: 2.4,
    poses: [standing({ upper: 20, lower: 175 }, -3), standing({ upper: 178, lower: 180 }, -4)],
    props: [prop],
    scenery: [FLOOR],
  };
}

const dumbbellShoulderPress: ExerciseAnimation = {
  view: 'front',
  seconds: 2.4,
  poses: [
    { hip: [80, 65], leg: { upper: 4, lower: 4 }, arm: { upper: 92, lower: 178 } },
    { hip: [80, 65], leg: { upper: 4, lower: 4 }, arm: { upper: 160, lower: 178 } },
  ],
  props: [
    { kind: 'dumbbell', joint: 'hand' },
    { kind: 'dumbbell', joint: 'hand2' },
  ],
  scenery: [FLOOR],
};

const barbellRow: ExerciseAnimation = {
  view: 'profile',
  seconds: 2.2,
  poses: [
    { hip: [64, 72], lean: 72, leg: planted(76), arm: hanging },
    { hip: [64, 72], lean: 72, leg: planted(76), arm: { upper: -65, lower: 10 } },
  ],
  props: [{ kind: 'plate', joint: 'hand', radius: 8 }],
  scenery: [FLOOR],
};

const PULL_UP_BAR: readonly Scenery[] = [
  { kind: 'line', from: [50, 17], to: [114, 17], width: 3 },
  { kind: 'line', from: [112, 17], to: [112, 111], width: 3 },
  FLOOR,
];

const pullUp: ExerciseAnimation = {
  view: 'profile',
  seconds: 2.6,
  poses: [
    { hip: [80, 79], lean: 0, arm: { to: [82, 17], bend: 1 }, leg: { upper: 15, lower: -25 } },
    { hip: [80, 52], lean: 0, arm: { to: [82, 17], bend: 1 }, leg: { upper: 15, lower: -25 } },
  ],
  props: [],
  scenery: PULL_UP_BAR,
};

const pushUp: ExerciseAnimation = {
  view: 'profile',
  seconds: 2.2,
  poses: [
    {
      hip: [71.6, 86.8],
      lean: 71,
      arm: { to: [100, 108], bend: 1 },
      leg: { upper: -71, lower: -71 },
      foot: 0,
    },
    {
      hip: [73.2, 93.3],
      lean: 80,
      arm: { to: [100, 108], bend: 1 },
      leg: { upper: -80, lower: -80 },
      foot: 0,
    },
  ],
  props: [],
  scenery: [FLOOR],
};

const dips: ExerciseAnimation = {
  view: 'profile',
  seconds: 2.4,
  poses: [
    { hip: [79.4, 60.9], lean: 5, arm: { to: [82, 62], bend: 1 }, leg: { upper: 15, lower: -70 } },
    { hip: [79.3, 77.2], lean: 25, arm: { to: [82, 62], bend: 1 }, leg: { upper: 15, lower: -70 } },
  ],
  props: [],
  scenery: [
    { kind: 'line', from: [70, 63], to: [96, 63], width: 3 },
    { kind: 'line', from: [94, 63], to: [94, 111], width: 3 },
    FLOOR,
  ],
};

function curl(prop: Prop): ExerciseAnimation {
  return {
    view: 'profile',
    seconds: 2.2,
    poses: [standing({ upper: 3, lower: 3 }), standing({ upper: -8, lower: 155 })],
    props: [prop],
    scenery: [FLOOR],
  };
}

const PULLEY: Vec = [118, 8];
const CABLE_TOWER: readonly Scenery[] = [
  { kind: 'line', from: [118, 8], to: [118, 111], width: 3 },
  { kind: 'circle', at: PULLEY, radius: 3 },
  FLOOR,
];

const tricepsPushdown: ExerciseAnimation = {
  view: 'profile',
  seconds: 2.2,
  poses: [standing({ upper: -5, lower: 125 }, 12), standing({ upper: -5, lower: 5 }, 12)],
  props: [{ kind: 'cable', from: PULLEY, joint: 'hand' }],
  scenery: CABLE_TOWER,
};

const lateralRaise: ExerciseAnimation = {
  view: 'front',
  seconds: 2.4,
  poses: [
    { hip: [80, 65], leg: { upper: 4, lower: 4 }, arm: { upper: 12, lower: 12 } },
    { hip: [80, 65], leg: { upper: 4, lower: 4 }, arm: { upper: 85, lower: 88 } },
  ],
  props: [
    { kind: 'dumbbell', joint: 'hand' },
    { kind: 'dumbbell', joint: 'hand2' },
  ],
  scenery: [FLOOR],
};

const legPress: ExerciseAnimation = {
  view: 'profile',
  seconds: 2.6,
  poses: [
    {
      hip: [48, 96],
      lean: -55,
      leg: { upper: 125, lower: 125 },
      arm: { upper: 30, lower: 90 },
      foot: 160,
    },
    {
      hip: [48, 96],
      lean: -55,
      leg: { upper: 165, lower: 80 },
      arm: { upper: 30, lower: 90 },
      foot: 160,
    },
  ],
  props: [{ kind: 'segment', joint: 'ankle', half: [6, 8] }],
  scenery: [
    { kind: 'line', from: [16, 76], to: [50, 102], width: 4 },
    { kind: 'line', from: [50, 102], to: [62, 102], width: 4 },
    { kind: 'line', from: [62, 104], to: [112, 54], width: 2 },
    FLOOR,
  ],
};

const legExtension: ExerciseAnimation = {
  view: 'profile',
  seconds: 2.2,
  poses: [
    { hip: [52, 79], lean: -8, leg: { upper: 90, lower: 5 }, arm: { upper: 5, lower: 60 } },
    { hip: [52, 79], lean: -8, leg: { upper: 88, lower: 75 }, arm: { upper: 5, lower: 60 } },
  ],
  props: [{ kind: 'pad', joint: 'ankle' }],
  scenery: [
    { kind: 'rect', x: 42, y: 82, width: 36, height: 4 },
    { kind: 'line', from: [44, 82], to: [38, 46], width: 4 },
    { kind: 'line', from: [60, 86], to: [60, 111], width: 3 },
    FLOOR,
  ],
};

const lyingLegCurl: ExerciseAnimation = {
  view: 'profile',
  seconds: 2.2,
  poses: [
    { hip: [70, 78], lean: 90, leg: { upper: -90, lower: -90 }, arm: { upper: 20, lower: 40 } },
    { hip: [70, 78], lean: 90, leg: { upper: -92, lower: 160 }, arm: { upper: 20, lower: 40 } },
  ],
  props: [{ kind: 'pad', joint: 'ankle' }],
  scenery: [
    { kind: 'rect', x: 30, y: 81, width: 84, height: 4 },
    { kind: 'line', from: [40, 85], to: [40, 111], width: 3 },
    { kind: 'line', from: [104, 85], to: [104, 111], width: 3 },
    FLOOR,
  ],
};

const hipThrust: ExerciseAnimation = {
  view: 'profile',
  seconds: 2.4,
  poses: [
    {
      hip: [67, 91.2],
      lean: -50,
      leg: { to: [96, 107], bend: -1 },
      arm: { to: [69, 84], bend: 1 },
    },
    {
      hip: [73.6, 77.1],
      lean: -80,
      leg: { to: [96, 107], bend: -1 },
      arm: { to: [75.6, 70], bend: 1 },
    },
  ],
  props: [{ kind: 'plate', joint: 'hand', radius: 10 }],
  scenery: [{ kind: 'rect', x: 16, y: 74, width: 28, height: 6 }, FLOOR],
};

const lunge: ExerciseAnimation = {
  view: 'profile',
  seconds: 2.6,
  poses: [
    { hip: [75, 70], lean: 0, leg: planted(98), leg2: { to: [52, 103], bend: -1 }, arm: hanging },
    { hip: [75, 84], lean: 0, leg: planted(98), leg2: { to: [52, 103], bend: -1 }, arm: hanging },
  ],
  props: [{ kind: 'dumbbell', joint: 'hand' }],
  scenery: [FLOOR],
};

const calfRaise: ExerciseAnimation = {
  view: 'profile',
  seconds: 1.8,
  poses: [
    { hip: [74, 65], lean: 0, leg: planted(76), arm: hanging, foot: 90 },
    { hip: [74, 59], lean: 0, leg: planted(76, 101), arm: hanging, foot: 40 },
  ],
  props: [],
  scenery: [FLOOR],
};

const plank: ExerciseAnimation = {
  view: 'profile',
  seconds: 3,
  poses: [
    {
      hip: [72, 98],
      lean: 80,
      leg: { upper: -80, lower: -80 },
      arm: { upper: 0, lower: 90 },
      foot: -60,
    },
    {
      hip: [72, 97],
      lean: 80,
      leg: { upper: -80, lower: -80 },
      arm: { upper: 0, lower: 90 },
      foot: -60,
    },
  ],
  props: [],
  scenery: [FLOOR],
};

const crunch: ExerciseAnimation = {
  view: 'profile',
  seconds: 2,
  poses: [
    {
      hip: [80, 104],
      lean: 270,
      leg: { to: [104, 107], bend: -1 },
      arm: { to: [44, 98], bend: 1 },
    },
    {
      hip: [80, 104],
      lean: 295,
      leg: { to: [104, 107], bend: -1 },
      arm: { to: [48, 86], bend: 1 },
    },
  ],
  props: [],
  scenery: [FLOOR],
};

const latPulldown: ExerciseAnimation = {
  view: 'profile',
  seconds: 2.4,
  poses: [
    { hip: [72, 78], lean: -10, leg: { upper: 90, lower: 5 }, arm: { upper: 172, lower: 178 } },
    { hip: [72, 78], lean: -10, leg: { upper: 90, lower: 5 }, arm: { upper: 10, lower: 170 } },
  ],
  props: [
    { kind: 'cable', from: [80, 4], joint: 'hand' },
    { kind: 'segment', joint: 'hand', half: [10, 0] },
  ],
  scenery: [
    { kind: 'rect', x: 60, y: 80, width: 28, height: 4 },
    { kind: 'circle', at: [96, 74], radius: 4 },
    { kind: 'line', from: [74, 84], to: [74, 111], width: 3 },
    { kind: 'line', from: [80, 4], to: [118, 4], width: 3 },
    { kind: 'line', from: [118, 4], to: [118, 111], width: 3 },
    FLOOR,
  ],
};

const seatedCableRow: ExerciseAnimation = {
  view: 'profile',
  seconds: 2.4,
  poses: [
    { hip: [55, 90], lean: 15, leg: { to: [96, 96], bend: -1 }, arm: { to: [93, 66], bend: 1 } },
    { hip: [55, 90], lean: -5, leg: { to: [96, 96], bend: -1 }, arm: { upper: -60, lower: 85 } },
  ],
  props: [{ kind: 'cable', from: [104, 70], joint: 'hand' }],
  scenery: [
    { kind: 'rect', x: 38, y: 93, width: 34, height: 4 },
    { kind: 'line', from: [100, 84], to: [100, 106], width: 4 },
    { kind: 'line', from: [104, 66], to: [104, 111], width: 3 },
    FLOOR,
  ],
};

const facePull: ExerciseAnimation = {
  view: 'profile',
  seconds: 2.2,
  poses: [standing({ upper: 85, lower: 88 }, -5), standing({ upper: -95, lower: 150 }, -5)],
  props: [{ kind: 'cable', from: [118, 30], joint: 'hand' }],
  scenery: [{ kind: 'line', from: [118, 8], to: [118, 111], width: 3 }, FLOOR],
};

/* ---- Los siete ejercicios sin fotos en la fuente ---- */

const burpee: ExerciseAnimation = {
  view: 'profile',
  seconds: 3.2,
  poses: [
    { hip: [74, 65], lean: 0, leg: planted(76), arm: hanging },
    { hip: [66, 92], lean: 55, leg: planted(76), arm: { to: [98, 108], bend: 1 } },
    {
      hip: [69.6, 86.8],
      lean: 71,
      leg: { upper: -71, lower: -71 },
      arm: { to: [98, 108], bend: 1 },
      foot: 0,
    },
    { hip: [66, 92], lean: 55, leg: planted(76), arm: { to: [98, 108], bend: 1 } },
    { hip: [74, 60], lean: -3, leg: planted(76, 102), arm: { upper: 160, lower: 170 }, foot: 50 },
  ],
  props: [],
  scenery: [FLOOR],
};

const jumpingJacks: ExerciseAnimation = {
  view: 'front',
  seconds: 1.2,
  poses: [
    { hip: [80, 65], leg: { upper: 3, lower: 3 }, arm: { upper: 8, lower: 8 } },
    { hip: [80, 62], leg: { upper: 20, lower: 20 }, arm: { upper: 165, lower: 170 } },
  ],
  props: [],
  scenery: [FLOOR],
};

/** Las dos manos sujetan la misma kettlebell: un objetivo común, cada brazo doblado hacia su lado. */
function bothHands(at: Vec): Pick<FrontPose, 'arm' | 'arm2'> {
  return { arm: { to: at, bend: -1 }, arm2: { to: at, bend: 1 } };
}

const HALO_STANCE = { hip: [80, 65] as Vec, leg: { upper: 4, lower: 4 } as LimbSpec };

const kettlebellHalo: ExerciseAnimation = {
  view: 'front',
  seconds: 3,
  poses: [
    { ...HALO_STANCE, ...bothHands([80, 36]) },
    { ...HALO_STANCE, ...bothHands([97, 22]) },
    { ...HALO_STANCE, ...bothHands([80, 13]) },
    { ...HALO_STANCE, ...bothHands([63, 22]) },
  ],
  props: [{ kind: 'kettlebell', joint: 'hand' }],
  scenery: [FLOOR],
};

const kettlebellHaloWithExtension: ExerciseAnimation = {
  view: 'front',
  seconds: 3.8,
  poses: [
    { ...HALO_STANCE, ...bothHands([80, 36]) },
    { ...HALO_STANCE, ...bothHands([97, 22]) },
    { ...HALO_STANCE, ...bothHands([80, 13]) },
    { ...HALO_STANCE, ...bothHands([80, 6]) },
    { ...HALO_STANCE, ...bothHands([80, 13]) },
    { ...HALO_STANCE, ...bothHands([63, 22]) },
  ],
  props: [{ kind: 'kettlebell', joint: 'hand' }],
  scenery: [FLOOR],
};

const kettlebellOverheadExtension: ExerciseAnimation = {
  view: 'profile',
  seconds: 2.4,
  poses: [standing({ upper: 172, lower: -20 }), standing({ upper: 172, lower: 178 })],
  props: [{ kind: 'kettlebell', joint: 'hand' }],
  scenery: [FLOOR],
};

const PEDAL_CENTER: Vec = [88, 94];
const pedal = (degrees: number): Vec => [
  PEDAL_CENTER[0] + 8 * Math.cos((degrees * Math.PI) / 180),
  PEDAL_CENTER[1] + 8 * Math.sin((degrees * Math.PI) / 180),
];

const fanBike: ExerciseAnimation = {
  view: 'profile',
  seconds: 1.4,
  poses: [0, 90, 180, 270].map((angle, index) => ({
    hip: [62, 70] as Vec,
    lean: 12,
    leg: { to: pedal(angle), bend: -1 },
    leg2: { to: pedal(angle + 180), bend: -1 },
    arm: { to: [index < 2 ? 100 : 92, 50] as Vec, bend: 1 },
    arm2: { to: [index < 2 ? 92 : 100, 50] as Vec, bend: 1 },
  })),
  props: [],
  scenery: [
    { kind: 'line', from: [56, 73], to: [68, 73], width: 4 },
    { kind: 'line', from: [62, 74], to: PEDAL_CENTER, width: 3 },
    { kind: 'line', from: PEDAL_CENTER, to: [122, 86], width: 3 },
    { kind: 'line', from: [104, 50], to: [112, 86], width: 3 },
    { kind: 'circle', at: [122, 86], radius: 18 },
    { kind: 'circle', at: PEDAL_CENTER, radius: 2 },
    FLOOR,
  ],
};

const GUARD = { hip: [72, 66] as Vec, lean: 4, leg: planted(90), leg2: planted(58) };

const shadowBoxing: ExerciseAnimation = {
  view: 'profile',
  seconds: 1.6,
  poses: [
    { ...GUARD, arm: { to: [88, 30], bend: 1 }, arm2: { to: [84, 33], bend: 1 } },
    { ...GUARD, arm: { to: [106, 33], bend: 1 }, arm2: { to: [84, 33], bend: 1 } },
    { ...GUARD, arm: { to: [88, 30], bend: 1 }, arm2: { to: [84, 33], bend: 1 } },
    { ...GUARD, arm: { to: [88, 30], bend: 1 }, arm2: { to: [104, 34], bend: 1 } },
  ],
  props: [],
  scenery: [FLOOR],
};

/**
 * Animaciones por identificador del catálogo. `satisfies` comprueba que
 * cada valor es una `ExerciseAnimation` sin ensanchar el tipo de las
 * claves, que siguen siendo literales.
 */
export const EXERCISE_ANIMATIONS = {
  Barbell_Full_Squat: squat,
  Barbell_Squat: squat,
  Goblet_Squat: gobletSquat,
  Barbell_Deadlift: deadlift,
  Romanian_Deadlift: romanianDeadlift,
  'Barbell_Bench_Press_-_Medium_Grip': benchPress({ kind: 'plate', joint: 'hand', radius: 10 }),
  Dumbbell_Bench_Press: benchPress({ kind: 'dumbbell', joint: 'hand' }),
  Standing_Military_Press: overheadPress({ kind: 'plate', joint: 'hand', radius: 9 }),
  Barbell_Shoulder_Press: overheadPress({ kind: 'plate', joint: 'hand', radius: 9 }),
  Dumbbell_Shoulder_Press: dumbbellShoulderPress,
  Bent_Over_Barbell_Row: barbellRow,
  Pullups: pullUp,
  'Chin-Up': pullUp,
  Pushups: pushUp,
  'Dips_-_Triceps_Version': dips,
  Parallel_Bar_Dip: dips,
  Dumbbell_Bicep_Curl: curl({ kind: 'dumbbell', joint: 'hand' }),
  Barbell_Curl: curl({ kind: 'plate', joint: 'hand', radius: 8 }),
  Hammer_Curls: curl({ kind: 'dumbbell', joint: 'hand' }),
  Triceps_Pushdown: tricepsPushdown,
  Side_Lateral_Raise: lateralRaise,
  Leg_Press: legPress,
  Leg_Extensions: legExtension,
  Lying_Leg_Curls: lyingLegCurl,
  Barbell_Hip_Thrust: hipThrust,
  Dumbbell_Lunges: lunge,
  Barbell_Lunge: lunge,
  Standing_Calf_Raises: calfRaise,
  Plank: plank,
  Crunches: crunch,
  'Wide-Grip_Lat_Pulldown': latPulldown,
  Seated_Cable_Rows: seatedCableRow,
  Face_Pull: facePull,
  Burpees: burpee,
  Jumping_Jacks: jumpingJacks,
  Kettlebell_Halo: kettlebellHalo,
  Kettlebell_Halo_With_Overhead_Extension: kettlebellHaloWithExtension,
  Kettlebell_Overhead_Triceps_Extension: kettlebellOverheadExtension,
  Fan_Bike: fanBike,
  Shadow_Boxing: shadowBoxing,
} satisfies Record<string, ExerciseAnimation>;

export function animationFor(id: string): ExerciseAnimation | undefined {
  return (EXERCISE_ANIMATIONS as Record<string, ExerciseAnimation | undefined>)[id];
}
