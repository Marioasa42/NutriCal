/**
 * Un esqueleto esquemático para animar ejercicios con SVG (D-064).
 *
 * Son figuras de palitos, a propósito: se dibujan con unas pocas líneas, no
 * pesan nada, funcionan sin conexión y no tienen derechos de nadie. Cada
 * ejercicio se describe con dos o más posturas clave y el SVG interpola
 * entre ellas.
 *
 * Convención de ángulos (en grados, coordenadas de pantalla con la y hacia
 * abajo): 0 = hacia abajo, 90 = hacia delante (derecha), 180 = hacia arriba,
 * −90 = hacia atrás. Así "brazo colgando" es 0 y "brazo por encima de la
 * cabeza" es 180, que es como lo diría cualquiera.
 */

export type Vec = readonly [number, number];

/** Longitudes de los huesos, en unidades del viewBox (160 × 120). */
export const BONES = {
  torso: 30,
  neck: 3,
  headRadius: 6,
  upperArm: 16,
  forearm: 15,
  thigh: 22,
  shin: 21,
  foot: 7,
  /** Medio ancho de hombros y de cadera en la vista frontal. */
  shoulderHalfWidth: 9,
  hipHalfWidth: 5,
} as const;

export const FLOOR_Y = 110;

/**
 * Una extremidad se describe de una de dos maneras, y la unión discriminada
 * por la presencia de `to` o de `upper` obliga a elegir una:
 * - por ángulos absolutos de sus dos huesos;
 * - por el punto donde tiene que acabar (un pie apoyado, una mano en la
 *   barra), y entonces la rodilla o el codo se calculan solos con
 *   cinemática inversa. Es lo que impide que los pies "patinen" en una
 *   sentadilla cuando cambia la postura.
 */
export type LimbSpec =
  { readonly upper: number; readonly lower: number } | { readonly to: Vec; readonly bend: 1 | -1 };

/** Postura de perfil, mirando a la derecha. */
export interface ProfilePose {
  readonly hip: Vec;
  /** Inclinación del tronco desde la vertical: 0 = erguido, 90 = horizontal hacia delante. */
  readonly lean: number;
  readonly arm: LimbSpec;
  readonly leg: LimbSpec;
  /** Brazo y pierna del lado de atrás, si se mueven distinto (zancada, bici, boxeo). */
  readonly arm2?: LimbSpec;
  readonly leg2?: LimbSpec;
  /** Ángulo del pie desde el tobillo; por defecto 90, apoyado en horizontal. */
  readonly foot?: number;
}

/** Postura de frente. El lado izquierdo es el espejo del derecho salvo que se diga otra cosa. */
export interface FrontPose {
  /** Centro de la cadera. */
  readonly hip: Vec;
  /** Ángulos hacia fuera desde la vertical: 0 = pegado al cuerpo, 90 = en cruz, 180 = arriba. */
  readonly arm: LimbSpec;
  readonly leg: LimbSpec;
  readonly arm2?: LimbSpec;
  readonly leg2?: LimbSpec;
}

export interface Skeleton {
  readonly head: Vec;
  /** Centro de la cadera: el extremo inferior del tronco. En perfil coincide con `hip`. */
  readonly pelvis: Vec;
  readonly neckBase: Vec;
  readonly hip: Vec;
  readonly shoulder: Vec;
  readonly elbow: Vec;
  readonly hand: Vec;
  readonly knee: Vec;
  readonly ankle: Vec;
  readonly toe: Vec;
  readonly shoulder2: Vec;
  readonly elbow2: Vec;
  readonly hand2: Vec;
  readonly hip2: Vec;
  readonly knee2: Vec;
  readonly ankle2: Vec;
  readonly toe2: Vec;
}

export type Joint = keyof Skeleton;

const toRad = (degrees: number): number => (degrees * Math.PI) / 180;

/** Vector unitario para un ángulo de la convención de este archivo. */
export const direction = (degrees: number): Vec => [
  Math.sin(toRad(degrees)),
  Math.cos(toRad(degrees)),
];

const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1]];
const times = (v: Vec, k: number): Vec => [v[0] * k, v[1] * k];
export const distance = (a: Vec, b: Vec): number => Math.hypot(b[0] - a[0], b[1] - a[1]);

/**
 * Cinemática inversa de dos huesos: dónde queda la articulación intermedia
 * (rodilla, codo) para que la extremidad vaya de `root` a `target`.
 *
 * Es el teorema del coseno: con los tres lados del triángulo
 * raíz-articulación-objetivo conocidos, el ángulo en la raíz sale de
 * `acos`. `bend` elige hacia qué lado se dobla, porque hay dos soluciones
 * simétricas. Si el objetivo queda fuera de alcance, la extremidad se estira
 * del todo hacia él en vez de romperse.
 */
export function solveTwoBone(
  root: Vec,
  target: Vec,
  upperLength: number,
  lowerLength: number,
  bend: 1 | -1,
): { readonly joint: Vec; readonly end: Vec } {
  const dx = target[0] - root[0];
  const dy = target[1] - root[1];
  const reach = upperLength + lowerLength;
  const minReach = Math.abs(upperLength - lowerLength);
  const d = Math.min(Math.max(Math.hypot(dx, dy), minReach + 1e-6), reach - 1e-6);
  const base = Math.atan2(dy, dx);
  const cosAlpha = (upperLength ** 2 + d ** 2 - lowerLength ** 2) / (2 * upperLength * d);
  const alpha = Math.acos(Math.min(1, Math.max(-1, cosAlpha)));
  const angle = base + bend * alpha;
  const joint: Vec = [
    root[0] + upperLength * Math.cos(angle),
    root[1] + upperLength * Math.sin(angle),
  ];
  const end: Vec = [root[0] + d * Math.cos(base), root[1] + d * Math.sin(base)];
  return { joint, end };
}

/** Resuelve una extremidad, por ángulos o por objetivo. `mirror` la refleja en horizontal. */
function limb(
  root: Vec,
  spec: LimbSpec,
  upperLength: number,
  lowerLength: number,
  mirror = false,
): { readonly joint: Vec; readonly end: Vec } {
  if ('to' in spec) {
    return solveTwoBone(root, spec.to, upperLength, lowerLength, spec.bend);
  }
  const flip = (v: Vec): Vec => (mirror ? [-v[0], v[1]] : v);
  const joint = add(root, times(flip(direction(spec.upper)), upperLength));
  return { joint, end: add(joint, times(flip(direction(spec.lower)), lowerLength)) };
}

export function profileSkeleton(pose: ProfilePose): Skeleton {
  const torsoDirection = direction(180 - pose.lean);
  const shoulder = add(pose.hip, times(torsoDirection, BONES.torso));
  const head = add(shoulder, times(torsoDirection, BONES.neck + BONES.headRadius));
  const arm = limb(shoulder, pose.arm, BONES.upperArm, BONES.forearm);
  const leg = limb(pose.hip, pose.leg, BONES.thigh, BONES.shin);
  const arm2 = limb(shoulder, pose.arm2 ?? pose.arm, BONES.upperArm, BONES.forearm);
  const leg2 = limb(pose.hip, pose.leg2 ?? pose.leg, BONES.thigh, BONES.shin);
  const foot = direction(pose.foot ?? 90);

  return {
    head,
    pelvis: pose.hip,
    neckBase: shoulder,
    hip: pose.hip,
    shoulder,
    elbow: arm.joint,
    hand: arm.end,
    knee: leg.joint,
    ankle: leg.end,
    toe: add(leg.end, times(foot, BONES.foot)),
    shoulder2: shoulder,
    elbow2: arm2.joint,
    hand2: arm2.end,
    hip2: pose.hip,
    knee2: leg2.joint,
    ankle2: leg2.end,
    toe2: add(leg2.end, times(foot, BONES.foot)),
  };
}

/** Refleja un objetivo de la extremidad derecha al lado izquierdo, respecto al eje del cuerpo. */
function mirrorSpec(spec: LimbSpec, axisX: number): LimbSpec {
  return 'to' in spec
    ? { to: [2 * axisX - spec.to[0], spec.to[1]], bend: spec.bend === 1 ? -1 : 1 }
    : spec;
}

export function frontSkeleton(pose: FrontPose): Skeleton {
  const [cx, hy] = pose.hip;
  const shoulderY = hy - BONES.torso;
  const right: Vec = [cx + BONES.shoulderHalfWidth, shoulderY];
  const left: Vec = [cx - BONES.shoulderHalfWidth, shoulderY];
  const hipRight: Vec = [cx + BONES.hipHalfWidth, hy];
  const hipLeft: Vec = [cx - BONES.hipHalfWidth, hy];

  const arm = limb(right, pose.arm, BONES.upperArm, BONES.forearm);
  const arm2 = pose.arm2
    ? limb(left, pose.arm2, BONES.upperArm, BONES.forearm)
    : limb(left, mirrorSpec(pose.arm, cx), BONES.upperArm, BONES.forearm, true);
  const leg = limb(hipRight, pose.leg, BONES.thigh, BONES.shin);
  const leg2 = pose.leg2
    ? limb(hipLeft, pose.leg2, BONES.thigh, BONES.shin)
    : limb(hipLeft, mirrorSpec(pose.leg, cx), BONES.thigh, BONES.shin, true);

  return {
    head: [cx, shoulderY - BONES.neck - BONES.headRadius],
    pelvis: pose.hip,
    neckBase: [cx, shoulderY],
    hip: hipRight,
    shoulder: right,
    elbow: arm.joint,
    hand: arm.end,
    knee: leg.joint,
    ankle: leg.end,
    toe: add(leg.end, [3, 0]),
    shoulder2: left,
    elbow2: arm2.joint,
    hand2: arm2.end,
    hip2: hipLeft,
    knee2: leg2.joint,
    ankle2: leg2.end,
    toe2: add(leg2.end, [-3, 0]),
  };
}
