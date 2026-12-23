import type { ReactNode } from 'react';
import {
  ESTADOS_CON_DECISION, estadoEjecucion, etiquetaEstadoNotificacion, formatearFechaHora, motivoNotaLegible, nombreUsuarioLegible,
  operacionLegible, resumenNotificacion, tituloNotificacionLegible, type NotificacionHistorial,
} from './historial-notificaciones.utils';
import { EstadoLectura, NotificationIcon } from './NotificationItem';

function Dato({ titulo, children, ancho = false }: { titulo: string; children: ReactNode; ancho?: boolean }) {
  return (
    <div className={ancho ? 'sm:col-span-2 lg:col-span-4' : undefined}>
      <dt className="text-xs text-slate-500">{titulo}</dt>
      <dd className="break-words text-sm font-medium text-slate-900">{children || '-'}</dd>
    </div>
  );
}

const persona = (nombre?: string | null, username?: string | null, perfil?: string | null) => (
  <>
    {nombreUsuarioLegible(nombre, username)}
    {perfil && <span className="block text-xs font-normal text-slate-500">{perfil}</span>}
  </>
);

/** Quien solicita, quien autoriza y quien ejecuta se muestran por separado: son responsabilidades distintas. */
function DetalleSolicitud({ n }: { n: NotificacionHistorial }) {
  const estado = String(n.estado_solicitud || '').trim().toUpperCase();
  const decidida = ESTADOS_CON_DECISION.has(estado) && Boolean(n.fecha_decision);
  const rechazo = estado === 'RECHAZADA';
  const ejecucion = estadoEjecucion(n);
  return (
    <>
      <Dato titulo="Operación">{operacionLegible(n)}</Dato>
      <Dato titulo="Solicitud">#{n.solicitud_id || n.entidad_id || '-'}</Dato>
      <Dato titulo="Certificado">{n.certificado_numero}</Dato>
      <Dato titulo="Comprobante">{n.comprobante_numero}</Dato>
      <Dato titulo="Sede">{n.planta_nombre || n.planta_key}</Dato>
      <Dato titulo="Solicitado por">{persona(n.solicitante_nombre, n.solicitante_username, n.solicitante_perfil)}</Dato>
      {decidida && n.autorizador_username && (
        <Dato titulo={rechazo ? 'Rechazado por' : 'Autorizado por'}>
          {persona(n.autorizador_nombre, n.autorizador_username, n.autorizador_perfil)}
        </Dato>
      )}
      {decidida && <Dato titulo={rechazo ? 'Fecha de rechazo' : 'Fecha de autorización'}>{formatearFechaHora(n.fecha_decision)}</Dato>}
      {n.ejecutor_username && <Dato titulo="Ejecutado por">{persona(n.ejecutor_nombre, n.ejecutor_username)}</Dato>}
      {n.fecha_ejecucion && <Dato titulo="Fecha de ejecución">{formatearFechaHora(n.fecha_ejecucion)}</Dato>}
      <Dato titulo="Estado de la solicitud">{ejecucion ? 'Aprobada' : etiquetaEstadoNotificacion(estado)}</Dato>
      {ejecucion && <Dato titulo="Estado de ejecución">{ejecucion}</Dato>}
      {(n.motivo_nota_codigo || n.sustento_solicitud) && (
        <Dato titulo="Motivo" ancho>{[motivoNotaLegible(n.motivo_nota_codigo), n.sustento_solicitud].filter(Boolean).join('. ')}</Dato>
      )}
      {rechazo && n.justificacion_decision && <Dato titulo="Motivo del rechazo" ancho>{n.justificacion_decision}</Dato>}
    </>
  );
}

function DetalleAviso({ n }: { n: NotificacionHistorial }) {
  return (
    <>
      {n.certificado_numero && <Dato titulo="Certificado">{n.certificado_numero}</Dato>}
      {n.certificado_tipo && <Dato titulo="Tipo de certificado">{n.certificado_tipo.replaceAll('_', ' ')}</Dato>}
      {(n.planta_nombre || n.planta_key) && <Dato titulo="Sede">{n.planta_nombre || n.planta_key}</Dato>}
      {n.creador_username && <Dato titulo={n.tipo === 'CORTESIA_EMITIDA' ? 'Operador' : 'Registrado por'}>{persona(n.creador_nombre, n.creador_username)}</Dato>}
      {n.tipo === 'CORTESIA_EMITIDA'
        ? <Dato titulo="Importe cobrado">Operación gratuita, S/ 0.00</Dato>
        : <Dato titulo="Detalle" ancho>{resumenNotificacion(n).join('. ')}</Dato>}
    </>
  );
}

interface Props {
  notificaciones: NotificacionHistorial[];
  onIr?: (destino: string | null, id: number) => void;
}

export function NotificationHistory({ notificaciones, onIr }: Props) {
  return (
    <div className="space-y-2">
      {notificaciones.map((n) => (
        <article key={n.id} className={`rounded-xl border p-3 ${n.leida ? 'border-slate-200 bg-white' : 'border-blue-200 bg-blue-50'}`}>
          <header className="flex flex-wrap items-center gap-3">
            <NotificationIcon notificacion={n} />
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-slate-900">{tituloNotificacionLegible(n)}</h3>
              <p className="text-xs text-slate-500">{formatearFechaHora(n.fecha_creacion)}</p>
            </div>
            {n.autoaprobacion_excepcional === true && (
              <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                Autoaprobación excepcional
              </span>
            )}
            <EstadoLectura leida={n.leida} />
            {n.destino_navegacion && onIr && (
              <button type="button" onClick={() => onIr(n.destino_navegacion, n.id)}
                className="min-h-8 rounded-md border border-fg-borde bg-white px-3 text-xs font-semibold text-fg-azul hover:bg-blue-50">
                Abrir
              </button>
            )}
          </header>
          <dl className="mt-2 grid gap-x-4 gap-y-2 border-t border-slate-200 pt-2 sm:grid-cols-2 lg:grid-cols-4">
            {n.solicitud_id || n.entidad_tipo === 'SOLICITUD_OPERACION' ? <DetalleSolicitud n={n} /> : <DetalleAviso n={n} />}
          </dl>
        </article>
      ))}
    </div>
  );
}
