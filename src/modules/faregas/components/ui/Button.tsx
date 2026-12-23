import type { ComponentPropsWithoutRef } from 'react';
import type { LucideIcon } from 'lucide-react';

const VARIANTES = {
  primario: 'bg-fg-azul text-white',
  destacado: 'fg-boton-dorado',
  secundario: 'fg-boton-secundario',
  neutro: 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
  peligro: 'bg-red-600 text-white hover:bg-red-700',
  excel: 'bg-emerald-700 text-white hover:bg-emerald-800',
  discreto: 'text-fg-enlace hover:bg-white/70',
} as const;

type ButtonProps = ComponentPropsWithoutRef<'button'> & { variante?: keyof typeof VARIANTES; icono?: LucideIcon; tamano?: 'normal' | 'grande' };

/** Botón con texto. `primario` para la acción principal de la pantalla y `destacado` para la que se quiere resaltar. */
export function Button({ variante = 'primario', tamano = 'normal', icono: Icono, className, children, type = 'button', ...props }: ButtonProps) {
  return (
    <button type={type} {...props} className={['inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50',
      VARIANTES[variante], tamano === 'grande' && 'fg-boton-grande', className].filter(Boolean).join(' ')}>
      {Icono && <Icono aria-hidden="true" size={tamano === 'grande' ? 24 : 17} className="shrink-0" />}{children}
    </button>
  );
}
