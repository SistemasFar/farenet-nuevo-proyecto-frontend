import {
  BadgePercent, Bell, CircleCheck, CircleX, ClipboardList, PackageCheck, PackageMinus, PackageX, type LucideIcon,
} from 'lucide-react';
import {
  eventoNotificacion, formatearFechaHora, resumenNotificacion, tituloNotificacionLegible,
  type EventoNotificacion, type NotificacionHistorial,
} from './historial-notificaciones.utils';

const ICONOS: Record<EventoNotificacion, { icono: LucideIcon; tono: string }> = {
  cortesia: { icono: BadgePercent, tono: 'dorado' },
  pendiente: { icono: ClipboardList, tono: 'azul' },
  aprobada: { icono: CircleCheck, tono: 'verde' },
  rechazada: { icono: CircleX, tono: 'rojo' },
  stockBajo: { icono: PackageMinus, tono: 'dorado' },
  sinStock: { icono: PackageX, tono: 'rojo' },
  recepcion: { icono: PackageCheck, tono: 'verde' },
  aviso: { icono: Bell, tono: 'azul' },
};

export function NotificationIcon({ notificacion }: { notificacion: NotificacionHistorial }) {
  const { icono: Icono, tono } = ICONOS[eventoNotificacion(notificacion)];
  return (
    <span className="fg-icono h-9 w-9 shrink-0 rounded-lg" data-tono={tono} aria-hidden="true">
      <Icono />
    </span>
  );
}

export function EstadoLectura({ leida }: { leida: boolean }) {
  return (
    <span className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold ${leida
      ? 'border-slate-200 bg-slate-100 text-slate-600' : 'border-blue-200 bg-blue-100 text-blue-800'}`}>
      {leida ? 'Leída' : 'Nueva'}
    </span>
  );
}

/** Aviso breve de la campana: qué pasó, en qué documento y sede, y quién lo hizo. El detalle queda en el historial. */
export function NotificationItem({ notificacion, onAbrir }: { notificacion: NotificacionHistorial; onAbrir: () => void }) {
  return (
    <button
      type="button"
      onClick={onAbrir}
      className={`flex w-full items-start gap-3 rounded-lg border p-2.5 text-left transition hover:border-fg-medio ${notificacion.leida
        ? 'border-slate-200 bg-white' : 'border-blue-200 bg-blue-50'}`}
    >
      <NotificationIcon notificacion={notificacion} />
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-2">
          <span className="text-sm font-semibold text-slate-900">{tituloNotificacionLegible(notificacion)}</span>
          <EstadoLectura leida={notificacion.leida} />
        </span>
        {resumenNotificacion(notificacion).map((linea) => (
          <span key={linea} className="mt-0.5 block text-xs font-normal text-slate-700">{linea}</span>
        ))}
        <span className="mt-1 block text-xs font-normal text-slate-500">{formatearFechaHora(notificacion.fecha_creacion)}</span>
      </span>
    </button>
  );
}
