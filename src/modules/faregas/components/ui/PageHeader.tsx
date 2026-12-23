import type { ReactNode } from 'react';
import { FaregasTitle } from '../FaregasTypography';

/** Encabezado de una pantalla: título, descripción y acciones a la derecha. */
export function PageHeader({ titulo, descripcion, children }: { titulo: string; descripcion?: ReactNode; children?: ReactNode }) {
  return (
    <header className="fg-encabezado flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <FaregasTitle>{titulo}</FaregasTitle>
        {descripcion && <p className="text-sm text-slate-600">{descripcion}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center justify-end gap-2">{children}</div>}
    </header>
  );
}
