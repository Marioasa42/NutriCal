import { useState } from 'react';

import type { CatalogExercise } from '@/domain/training/exercise';
import { animationFor } from '@/features/gym/animation/exercise-animations';
import { ExerciseFigure } from '@/features/gym/animation/ExerciseFigure';
import { exerciseImageUrl } from '@/features/gym/exercise-images';
import { useReducedMotion } from '@/features/gym/useReducedMotion';

/**
 * La "animación tipo GIF" de un ejercicio, con degradación elegante
 * (decisión 7 del proyecto, D-064):
 *
 * 1. Si la fuente tiene las dos fotos (inicio y final), se alternan con un
 *    fundido. Es lo que pasa en 873 de los 880 ejercicios.
 * 2. Si las fotos no cargan (sin conexión y aún no están en caché) o no
 *    existen, se usa la animación SVG propia, si la hay.
 * 3. Si tampoco hay animación propia, un recuadro con los músculos: nunca
 *    una imagen rota.
 */
export function ExerciseMedia({
  exercise,
  size = 'large',
}: {
  exercise: CatalogExercise;
  size?: 'small' | 'large';
}) {
  const reducedMotion = useReducedMotion();
  const [photosFailed, setPhotosFailed] = useState(false);
  const animation = animationFor(exercise.id);
  const frame =
    size === 'small' ? 'h-20 w-24 shrink-0 rounded-md' : 'aspect-[4/3] w-full max-w-md rounded-lg';
  const label = `Cómo se hace: ${exercise.name}`;

  if (exercise.imageCount >= 2 && !photosFailed) {
    const onError = () => {
      setPhotosFailed(true);
    };
    if (reducedMotion && size === 'large') {
      return (
        <div className="grid w-full max-w-md grid-cols-2 gap-2">
          {([0, 1] as const).map((index) => (
            <img
              key={index}
              src={exerciseImageUrl(exercise.id, index)}
              alt={`${label}, ${index === 0 ? 'posición inicial' : 'posición final'}`}
              loading="lazy"
              decoding="async"
              onError={onError}
              className="aspect-[4/3] w-full rounded-lg bg-white object-contain"
            />
          ))}
        </div>
      );
    }
    return (
      <div className={`relative overflow-hidden bg-white ${frame}`}>
        <img
          src={exerciseImageUrl(exercise.id, 0)}
          alt={label}
          loading="lazy"
          decoding="async"
          onError={onError}
          className="absolute inset-0 h-full w-full object-contain"
        />
        <img
          src={exerciseImageUrl(exercise.id, 1)}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          onError={onError}
          className={`absolute inset-0 h-full w-full object-contain ${
            reducedMotion ? 'opacity-0' : 'exercise-frame-swap'
          }`}
        />
      </div>
    );
  }

  if (animation !== undefined) {
    return (
      <div className={`bg-white ${frame}`}>
        <ExerciseFigure
          animation={animation}
          label={label}
          reducedMotion={reducedMotion}
          className="h-full w-full"
        />
      </div>
    );
  }

  return (
    <div
      className={`flex items-center justify-center bg-slate-100 p-2 text-center text-xs text-slate-500 ${frame}`}
    >
      {size === 'small' ? 'Sin imagen' : 'Imagen no disponible sin conexión'}
    </div>
  );
}
