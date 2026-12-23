import type { ReactNode } from 'react';

export type TonoEstado = 'exito' | 'aviso' | 'error' | 'info' | 'nc' | 'neutro';

/** Estado de un registro. El texto siempre acompaña al color. */
export function StatusBadge({ tono = 'neutro', children }: { tono?: TonoEstado; children: ReactNode }) {
  return <span className="fg-estado" data-tono={tono}>{children}</span>;
}
