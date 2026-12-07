import { describe, expect, it } from 'vitest';

import { EXERCISE_ANIMATIONS } from '@/features/gym/animation/exercise-animations';
import {
  BONES,
  distance,
  frontSkeleton,
  profileSkeleton,
  solveTwoBone,
} from '@/features/gym/animation/skeleton';
import catalogJson from '@/data/exercise-catalog.json';

describe('solveTwoBone', () => {
  it('respeta la longitud de los dos huesos y llega al objetivo', () => {
    const { joint, end } = solveTwoBone([60, 90], [78, 107], BONES.thigh, BONES.shin, -1);
    expect(distance([60, 90], joint)).toBeCloseTo(BONES.thigh, 6);
    expect(distance(joint, end)).toBeCloseTo(BONES.shin, 6);
    expect(end[0]).toBeCloseTo(78, 6);
    expect(end[1]).toBeCloseTo(107, 6);
  });

  it('con bend −1, la rodilla de una sentadilla queda hacia delante', () => {
    const { joint } = solveTwoBone([60, 90], [78, 107], BONES.thigh, BONES.shin, -1);
    expect(joint[0]).toBeGreaterThan(78);
  });

  it('si el objetivo está fuera de alcance, estira sin romper la extremidad', () => {
    const { joint, end } = solveTwoBone([0, 0], [0, 100], BONES.thigh, BONES.shin, -1);
    expect(distance(joint, end)).toBeCloseTo(BONES.shin, 3);
    expect(end[1]).toBeLessThanOrEqual(BONES.thigh + BONES.shin);
  });
});

describe('animaciones propias', () => {
  const catalogIds = new Set(
    (catalogJson as { id: string; imageCount: number }[]).map((e) => e.id),
  );

  it('cada animación corresponde a un ejercicio del catálogo', () => {
    for (const id of Object.keys(EXERCISE_ANIMATIONS)) {
      expect(catalogIds.has(id), id).toBe(true);
    }
  });

  it('cubren todos los ejercicios que no traen fotos en la fuente', () => {
    const withoutPhotos = (catalogJson as { id: string; imageCount: number }[])
      .filter((e) => e.imageCount < 2)
      .map((e) => e.id);
    expect(withoutPhotos.length).toBeGreaterThan(0);
    for (const id of withoutPhotos) {
      expect(id in EXERCISE_ANIMATIONS, id).toBe(true);
    }
  });

  it('todas las posturas producen coordenadas finitas dentro del lienzo', () => {
    for (const [id, animation] of Object.entries(EXERCISE_ANIMATIONS)) {
      expect(animation.poses.length, id).toBeGreaterThanOrEqual(2);
      const skeletons =
        animation.view === 'profile'
          ? animation.poses.map(profileSkeleton)
          : animation.poses.map(frontSkeleton);
      for (const skeleton of skeletons) {
        for (const [x, y] of Object.values(skeleton)) {
          expect(Number.isFinite(x) && Number.isFinite(y), id).toBe(true);
          expect(x, id).toBeGreaterThan(-5);
          expect(x, id).toBeLessThan(165);
          expect(y, id).toBeGreaterThan(-5);
          expect(y, id).toBeLessThan(120);
        }
      }
    }
  });
});
