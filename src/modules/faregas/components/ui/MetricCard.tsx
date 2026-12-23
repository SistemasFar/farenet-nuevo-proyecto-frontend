import type { ReactNode } from 'react';

/** Indicador: etiqueta pequeña y valor grande. `ayuda` ocupa la esquina superior derecha. */
export function MetricCard({ titulo, valor, ayuda, principal = false }: { titulo: string; valor: ReactNode; ayuda?: ReactNode; principal?: boolean }) {
  return (
    <article className={`flex min-w-0 flex-col justify-between rounded-xl border px-4 py-3 ${principal ? 'fg-indicador-principal text-white' : 'border-slate-200 bg-white shadow-sm'}`}>
      <div className={`flex items-center justify-between gap-2 text-sm font-semibold ${principal ? '' : 'text-slate-600'}`}><span>{titulo}</span>{ayuda}</div>
      <p className="fg-indicador mt-1">{valor}</p>
    </article>
  );
}
