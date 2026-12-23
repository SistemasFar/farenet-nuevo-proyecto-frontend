import type { ReactNode } from 'react';

/** Tabla con sus estados de carga, error y vacío. Se desplaza dentro de su propio cuadro. */
export function DataTable({ columnas, cargando, error, vacio, filas, children }: {
  columnas: string[]; cargando: boolean; error: string; vacio: string; filas: number; children: ReactNode;
}) {
  const aviso = error || (cargando && !filas ? 'Cargando...' : !filas ? vacio : '');
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200">
          <tr>{columnas.map((c) => <th key={c} className="whitespace-nowrap p-3">{c}</th>)}</tr>
        </thead>
        <tbody aria-busy={cargando}>
          {aviso
            ? <tr><td colSpan={columnas.length} role={error ? 'alert' : undefined} className={`p-8 text-center ${error ? 'text-red-600' : 'text-slate-500'}`}>{aviso}</td></tr>
            : children}
        </tbody>
      </table>
    </div>
  );
}
