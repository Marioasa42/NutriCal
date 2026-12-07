import { Link } from 'react-router';

import { ExerciseBrowser } from '@/features/gym/ExerciseBrowser';

export function ExerciseCatalogPage() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Link
          to="/gimnasio"
          className="text-sm font-medium text-emerald-700 underline underline-offset-4"
        >
          ← Volver al gimnasio
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Catálogo de ejercicios</h1>
        <p className="text-sm text-slate-500">
          880 ejercicios de free-exercise-db (dominio público), con su animación. Funciona sin
          conexión; las fotos que ya hayas visto también.
        </p>
      </div>
      <ExerciseBrowser />
    </div>
  );
}
