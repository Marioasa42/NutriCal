import type { ReactNode } from 'react';

import type {
  ExerciseAnimation,
  Prop,
  Scenery,
} from '@/features/gym/animation/exercise-animations';
import {
  BONES,
  frontSkeleton,
  profileSkeleton,
  type Joint,
  type Skeleton,
} from '@/features/gym/animation/skeleton';

/**
 * Dibuja una animación propia como SVG animado (D-064).
 *
 * La animación es SMIL (`<animate>` dentro del SVG), no JavaScript: el
 * navegador la reproduce solo, sin re-renderizar React 60 veces por segundo,
 * y sigue funcionando en una imagen que no tiene el foco. Con
 * `prefers-reduced-motion` no se anima nada: se pinta la primera postura y,
 * en tenue, la segunda, que transmite el mismo gesto sin movimiento.
 */

/** Segmentos del lado cercano, dibujados encima. */
const NEAR: readonly (readonly [Joint, Joint, number])[] = [
  ['pelvis', 'neckBase', 5],
  ['shoulder', 'elbow', 4],
  ['elbow', 'hand', 3.5],
  ['hip', 'knee', 5],
  ['knee', 'ankle', 4.5],
  ['ankle', 'toe', 3],
];

/** Segmentos del lado de atrás (o izquierdo de frente), en un tono más claro. */
const FAR: readonly (readonly [Joint, Joint, number])[] = [
  ['shoulder2', 'elbow2', 4],
  ['elbow2', 'hand2', 3.5],
  ['hip2', 'knee2', 5],
  ['knee2', 'ankle2', 4.5],
  ['ankle2', 'toe2', 3],
];

/** Solo de frente: la línea de los hombros y la de la cadera. */
const FRONT_GIRDLES: readonly (readonly [Joint, Joint, number])[] = [
  ['shoulder2', 'shoulder', 4],
  ['hip2', 'hip', 4],
];

const EASE = '0.42 0 0.58 1';

const round = (value: number): number => Math.round(value * 10) / 10;

function skeletonsOf(animation: ExerciseAnimation): readonly Skeleton[] {
  return animation.view === 'profile'
    ? animation.poses.map(profileSkeleton)
    : animation.poses.map(frontSkeleton);
}

interface Timeline {
  readonly frames: readonly Skeleton[];
  readonly seconds: number;
  readonly animate: boolean;
}

/** `<animate>` para un atributo numérico, o nada si el valor no cambia entre posturas. */
function animated(
  timeline: Timeline,
  attribute: string,
  read: (skeleton: Skeleton) => number,
): ReactNode {
  const values = timeline.frames.map((frame) => round(read(frame)));
  if (!timeline.animate || values.every((value) => value === values[0])) {
    return null;
  }
  const loop = [...values, values[0]];
  const steps = loop.length - 1;
  return (
    <animate
      attributeName={attribute}
      dur={`${timeline.seconds}s`}
      repeatCount="indefinite"
      values={loop.join(';')}
      keyTimes={loop.map((_, index) => round(index / steps)).join(';')}
      calcMode="spline"
      keySplines={Array.from({ length: steps }, () => EASE).join(';')}
    />
  );
}

function animatedTranslate(timeline: Timeline, joint: Joint): ReactNode {
  const points = timeline.frames.map(
    (frame) => `${round(frame[joint][0])},${round(frame[joint][1])}`,
  );
  if (!timeline.animate || points.every((point) => point === points[0])) {
    return null;
  }
  const loop = [...points, points[0]];
  const steps = loop.length - 1;
  return (
    <animateTransform
      attributeName="transform"
      type="translate"
      dur={`${timeline.seconds}s`}
      repeatCount="indefinite"
      values={loop.join(';')}
      keyTimes={loop.map((_, index) => round(index / steps)).join(';')}
      calcMode="spline"
      keySplines={Array.from({ length: steps }, () => EASE).join(';')}
    />
  );
}

function Bone({
  timeline,
  from,
  to,
  width,
  className,
}: {
  timeline: Timeline;
  from: Joint;
  to: Joint;
  width: number;
  className: string;
}) {
  const [first] = timeline.frames;
  if (first === undefined) {
    return null;
  }
  return (
    <line
      x1={round(first[from][0])}
      y1={round(first[from][1])}
      x2={round(first[to][0])}
      y2={round(first[to][1])}
      strokeWidth={width}
      strokeLinecap="round"
      className={className}
    >
      {animated(timeline, 'x1', (s) => s[from][0])}
      {animated(timeline, 'y1', (s) => s[from][1])}
      {animated(timeline, 'x2', (s) => s[to][0])}
      {animated(timeline, 'y2', (s) => s[to][1])}
    </line>
  );
}

/** El objeto del ejercicio dibujado en el origen y trasladado a la articulación. */
function PropShape({ prop, timeline }: { prop: Prop; timeline: Timeline }) {
  const [first] = timeline.frames;
  if (first === undefined) {
    return null;
  }

  if (prop.kind === 'cable') {
    return (
      <line
        x1={prop.from[0]}
        y1={prop.from[1]}
        x2={round(first[prop.joint][0])}
        y2={round(first[prop.joint][1])}
        strokeWidth={1.2}
        className="stroke-slate-500"
      >
        {animated(timeline, 'x2', (s) => s[prop.joint][0])}
        {animated(timeline, 'y2', (s) => s[prop.joint][1])}
      </line>
    );
  }

  const [x, y] = first[prop.joint];
  const shape = (() => {
    switch (prop.kind) {
      case 'plate':
        return (
          <circle
            r={prop.radius ?? 9}
            className="fill-emerald-700/80 stroke-emerald-900"
            strokeWidth={1.5}
          />
        );
      case 'dumbbell':
        return (
          <g className="fill-emerald-700 stroke-emerald-900" strokeWidth={1}>
            <rect x={-6} y={-1.5} width={12} height={3} rx={1} />
            <rect x={-7} y={-4} width={3.5} height={8} rx={1} />
            <rect x={3.5} y={-4} width={3.5} height={8} rx={1} />
          </g>
        );
      case 'kettlebell':
        return (
          <g className="fill-emerald-700 stroke-emerald-900" strokeWidth={1}>
            <circle cy={5} r={5} />
            <path d="M -3 1 Q 0 -4 3 1" fill="none" strokeWidth={1.6} />
          </g>
        );
      case 'pad':
        return <circle r={3.5} className="fill-slate-400 stroke-slate-600" strokeWidth={1} />;
      case 'segment':
        return (
          <line
            x1={-prop.half[0]}
            y1={-prop.half[1]}
            x2={prop.half[0]}
            y2={prop.half[1]}
            strokeWidth={3}
            strokeLinecap="round"
            className="stroke-slate-600"
          />
        );
    }
  })();

  return (
    <g transform={`translate(${round(x)},${round(y)})`}>
      {animatedTranslate(timeline, prop.joint)}
      {shape}
    </g>
  );
}

function SceneryShape({ shape }: { shape: Scenery }) {
  switch (shape.kind) {
    case 'line':
      return (
        <line
          x1={shape.from[0]}
          y1={shape.from[1]}
          x2={shape.to[0]}
          y2={shape.to[1]}
          strokeWidth={shape.width ?? 2}
          strokeLinecap="round"
          className="stroke-slate-300"
        />
      );
    case 'rect':
      return (
        <rect
          x={shape.x}
          y={shape.y}
          width={shape.width}
          height={shape.height}
          rx={1}
          className="fill-slate-300"
        />
      );
    case 'circle':
      return (
        <circle
          cx={shape.at[0]}
          cy={shape.at[1]}
          r={shape.radius}
          strokeWidth={2}
          className="fill-none stroke-slate-300"
        />
      );
  }
}

function Figure({ timeline, ghost = false }: { timeline: Timeline; ghost?: boolean }) {
  const [first] = timeline.frames;
  if (first === undefined) {
    return null;
  }
  const opacity = ghost ? 0.3 : 1;
  return (
    <g opacity={opacity}>
      {FAR.map(([from, to, width]) => (
        <Bone
          key={`${from}-${to}`}
          timeline={timeline}
          from={from}
          to={to}
          width={width}
          className="stroke-slate-400"
        />
      ))}
      {NEAR.map(([from, to, width]) => (
        <Bone
          key={`${from}-${to}`}
          timeline={timeline}
          from={from}
          to={to}
          width={width}
          className="stroke-slate-700"
        />
      ))}
      <circle
        cx={round(first.head[0])}
        cy={round(first.head[1])}
        r={BONES.headRadius}
        className="fill-slate-700"
      >
        {animated(timeline, 'cx', (s) => s.head[0])}
        {animated(timeline, 'cy', (s) => s.head[1])}
      </circle>
    </g>
  );
}

export function ExerciseFigure({
  animation,
  label,
  reducedMotion,
  className,
}: {
  animation: ExerciseAnimation;
  label: string;
  reducedMotion: boolean;
  className?: string;
}) {
  const frames = skeletonsOf(animation);
  const timeline: Timeline = { frames, seconds: animation.seconds, animate: !reducedMotion };
  const girdles = animation.view === 'front' ? FRONT_GIRDLES : [];
  const second = frames[1];

  return (
    <svg
      viewBox="0 0 160 120"
      role="img"
      aria-label={label}
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      {animation.scenery.map((shape, index) => (
        <SceneryShape key={index} shape={shape} />
      ))}
      {reducedMotion && second !== undefined ? (
        <Figure timeline={{ frames: [second], seconds: 1, animate: false }} ghost />
      ) : null}
      {girdles.map(([from, to, width]) => (
        <Bone
          key={`${from}-${to}`}
          timeline={timeline}
          from={from}
          to={to}
          width={width}
          className="stroke-slate-700"
        />
      ))}
      <Figure timeline={timeline} />
      {animation.props.map((prop, index) => (
        <PropShape key={index} prop={prop} timeline={timeline} />
      ))}
    </svg>
  );
}
