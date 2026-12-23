import type { ReactNode } from 'react';
import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react';

const TIPOS: Record<'exito' | 'aviso' | 'error' | 'info', { icono: LucideIcon; clase: string }> = {
  exito: { icono: CircleCheck, clase: 'border-green-200 bg-green-50 text-green-800' },
  aviso: { icono: TriangleAlert, clase: 'border-amber-300 bg-amber-100 text-amber-800' },
  error: { icono: CircleAlert, clase: 'border-red-200 bg-red-50 text-red-700' },
  info: { icono: Info, clase: 'border-blue-200 bg-blue-50 text-blue-800' },
};

/** Mensaje dentro de la pantalla. Los errores y avisos se anuncian de inmediato a los lectores de pantalla. */
export function Alert({ tipo = 'info', children }: { tipo?: keyof typeof TIPOS; children: ReactNode }) {
  const { icono: Icono, clase } = TIPOS[tipo];
  return (
    <div role={tipo === 'error' || tipo === 'aviso' ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${clase}`}>
      <Icono aria-hidden="true" size={18} className="mt-px shrink-0" /><div className="min-w-0">{children}</div>
    </div>
  );
}
