import type { ReactNode } from 'react';

/** Campo con su etiqueta. La etiqueta envuelve al control, así que no necesita `htmlFor`. */
export function FormField({ texto, children }: { texto: string; children: ReactNode }) {
  return <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600">{texto}</span>{children}</label>;
}
