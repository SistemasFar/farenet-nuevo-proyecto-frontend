import type { ReactNode } from 'react';

/** Fila de filtros. En teléfono cada filtro ocupa todo el ancho. */
export function FilterBar({ children }: { children: ReactNode }) {
  return <div className="fg-filtros flex flex-wrap items-end gap-3">{children}</div>;
}
