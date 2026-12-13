/**
 * De dónde salen las metas del gimnasio, en la propia aplicación. Es la
 * misma idea que citar la fuente de los valores de referencia: quien usa
 * la aplicación tiene derecho a saber por qué se le propone un número.
 */
const NOTES: readonly { topic: string; claim: string; source: string }[] = [
  {
    topic: 'Volumen semanal',
    claim:
      'Más hipertrofia con 10 o más series efectivas por músculo y semana. No se ha encontrado un techo claro en el rango estudiado: más series siguen sumando, aunque cada una aporta un poco menos y hay pocos datos por encima de ~30.',
    source:
      'Schoenfeld, Ogborn y Krieger (2017), J Sports Sci; Baz-Valle et al. (2022), J Hum Kinet; Schoenfeld et al. (2019), Med Sci Sports Exerc; Pelland et al. (2024), SportRxiv.',
  },
  {
    topic: 'Series indirectas',
    claim:
      'Contar media serie para los músculos que trabajan de forma secundaria explica mejor los resultados que contarlas enteras o ignorarlas.',
    source: 'Pelland et al. (2024), SportRxiv (preprint).',
  },
  {
    topic: 'Frecuencia',
    claim: 'Entrenar cada músculo al menos dos veces por semana supera a hacerlo una sola vez.',
    source: 'Schoenfeld, Ogborn y Krieger (2016), Sports Med.',
  },
  {
    topic: 'Cercanía al fallo',
    claim:
      'No hace falta llegar al fallo, pero la hipertrofia disminuye cuanto más lejos se queda la serie. Aquí cuenta como efectiva a 4 RIR o menos.',
    source: 'Refalo et al. (2023), Sports Med; Robinson et al. (2024), Sports Med.',
  },
  {
    topic: 'Repeticiones y carga',
    claim:
      'Cargas altas y bajas dan una hipertrofia parecida si las series van cerca del fallo: el rango de repeticiones es una cuestión práctica.',
    source: 'Schoenfeld, Grgic, Ogborn y Krieger (2017), J Strength Cond Res.',
  },
  {
    topic: 'Descanso',
    claim:
      'Pequeña ventaja al descansar más de 60 s entre series y ninguna diferencia apreciable por encima de 90 s.',
    source: 'Singer et al. (2024), Front Sports Act Living.',
  },
  {
    topic: 'Proteína',
    claim: 'El beneficio sobre la masa muscular se estabiliza alrededor de 1,6 g por kilo y día.',
    source: 'Morton et al. (2018), Br J Sports Med.',
  },
];

export function EvidenceNotes() {
  return (
    <details className="rounded-lg border border-slate-200 bg-white p-4 text-sm">
      <summary className="cursor-pointer font-medium">En qué se basan estas metas</summary>
      <dl className="mt-3 flex flex-col gap-3">
        {NOTES.map((note) => (
          <div key={note.topic}>
            <dt className="font-medium">{note.topic}</dt>
            <dd className="text-slate-700">{note.claim}</dd>
            <dd className="text-xs text-slate-500">{note.source}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-slate-500">
        Son promedios de estudios con grupos de personas, no reglas individuales. Todas las metas se
        pueden cambiar en Objetivos de entrenamiento.
      </p>
    </details>
  );
}
