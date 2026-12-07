import { useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia(QUERY);
  media.addEventListener('change', onChange);
  return () => {
    media.removeEventListener('change', onChange);
  };
}

/**
 * Si la persona ha pedido al sistema menos movimiento.
 *
 * `useSyncExternalStore` es la forma que da React de leer un valor que vive
 * fuera de él (aquí, una media query del navegador) y volver a pintar cuando
 * cambia, sin efectos ni estado duplicado.
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}
