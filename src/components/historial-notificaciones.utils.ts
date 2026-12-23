export interface NotificacionHistorial {
  id: number;
  evento_clave: string;
  tipo: string;
  titulo: string;
  mensaje: string;
  planta_key: string | null;
  empresa_key: string | null;
  entidad_tipo: string | null;
  entidad_id: number | null;
  destino_navegacion: string | null;
  fecha_creacion: string;
  leida: boolean;
  fecha_lectura: string | null;
  estado_solicitud?: string | null;
  creador_username?: string | null;
  creador_nombre?: string | null;
  solicitud_id?: number | null;
  solicitud_tipo_operacion?: string | null;
  solicitante_username?: string | null;
  solicitante_nombre?: string | null;
  solicitante_perfil?: string | null;
  autorizador_username?: string | null;
  autorizador_nombre?: string | null;
  autorizador_perfil?: string | null;
  fecha_decision?: string | null;
  ejecutor_username?: string | null;
  ejecutor_nombre?: string | null;
  fecha_ejecucion?: string | null;
  sustento_solicitud?: string | null;
  justificacion_decision?: string | null;
  motivo_nota_codigo?: string | null;
  autoaprobacion_excepcional?: boolean | null;
  certificado_numero?: string | null;
  certificado_tipo?: string | null;
  comprobante_numero?: string | null;
  tipo_comprobante?: string | null;
  planta_nombre?: string | null;
}

export const ESTADOS_CON_DECISION = new Set([
  'APROBADA',
  'RECHAZADA',
  'EN_EJECUCION',
  'COMPLETADA',
  'ERROR',
  'REQUIERE_INTERVENCION',
]);

/** El nombre real. Un registro antiguo cuyo responsable no tiene nombre muestra su login y lo dice. */
export const nombreUsuarioLegible = (nombre?: string | null, username?: string | null): string => {
  const nombreLimpio = String(nombre || '').trim();
  const usuarioLimpio = String(username || '').trim();
  if (!nombreLimpio && !usuarioLimpio) return '-';
  if (nombreLimpio && nombreLimpio.toLowerCase() !== usuarioLimpio.toLowerCase()) return nombreLimpio;
  const login = usuarioLimpio || nombreLimpio;
  return login === 'SISTEMA' ? login : `${login} (sin nombre registrado)`;
};

const OPERACIONES: Record<string, string> = {
  EMITIR_NOTA_CREDITO: 'Nota de crédito',
  ANULAR_CERTIFICADO: 'Anulación de certificado',
  ANULAR_COMPROBANTE: 'Anulación de comprobante',
  ANULAR_AMBOS: 'Anulación de certificado y comprobante',
  RECTIFICAR_CERTIFICADO: 'Rectificación de certificado',
  RECTIFICAR_COMPROBANTE: 'Rectificación de comprobante',
  RECTIFICAR_AMBOS: 'Rectificación de certificado y comprobante',
};

const tipoOperacion = (n: NotificacionHistorial) => String(n.solicitud_tipo_operacion || '').trim().toUpperCase();
const estadoDe = (n: NotificacionHistorial) => String(n.estado_solicitud || '').trim().toUpperCase();

export const operacionLegible = (notificacion: NotificacionHistorial): string => {
  const tipo = tipoOperacion(notificacion);
  return OPERACIONES[tipo] || (tipo ? tipo.replaceAll('_', ' ').toLowerCase().replace(/^./, (letra) => letra.toUpperCase()) : '-');
};

/** Motivos SUNAT que admite una solicitud de nota de crédito en FAREGAS. */
const MOTIVOS_NOTA: Record<string, string> = {
  '01': 'Anulación de la operación',
  '02': 'Anulación por error en el RUC',
  '03': 'Corrección por error en la descripción',
};

export const motivoNotaLegible = (codigo?: string | null): string | null =>
  codigo ? `${codigo}${MOTIVOS_NOTA[codigo] ? ` — ${MOTIVOS_NOTA[codigo]}` : ''}` : null;

export const etiquetaEstadoNotificacion = (estado?: string | null): string => {
  const normalizado = String(estado || '').trim().toUpperCase();
  const etiquetas: Record<string, string> = {
    PENDIENTE_APROBACION: 'Pendiente de aprobación',
    APROBADA: 'Aprobada',
    RECHAZADA: 'Rechazada',
    CANCELADA: 'Cancelada',
    EN_EJECUCION: 'En ejecución',
    COMPLETADA: 'Completada',
    ERROR: 'Error',
    REQUIERE_INTERVENCION: 'Requiere intervención',
  };
  return etiquetas[normalizado] || normalizado.replaceAll('_', ' ') || '-';
};

/** Autorizar no es ejecutar: una nota aprobada todavía no está emitida. */
export const estadoEjecucion = (notificacion: NotificacionHistorial): string | null => ({
  APROBADA: 'Por ejecutar',
  EN_EJECUCION: 'En proceso',
  COMPLETADA: 'Completada',
  ERROR: 'Con error',
  REQUIERE_INTERVENCION: 'Requiere intervención',
}[estadoDe(notificacion)] || null);

export const tituloNotificacionLegible = (notificacion: NotificacionHistorial): string => {
  const estado = estadoDe(notificacion);
  const operacion = OPERACIONES[tipoOperacion(notificacion)] || 'Solicitud';
  if (estado === 'PENDIENTE_APROBACION') return `${operacion} por autorizar`;
  if (estado === 'RECHAZADA') return `${operacion} rechazada`;
  if (estado === 'CANCELADA') return `${operacion} cancelada`;
  if (ESTADOS_CON_DECISION.has(estado)) return `${operacion} aprobada`;
  return notificacion.titulo;
};

export type EventoNotificacion = 'cortesia' | 'pendiente' | 'aprobada' | 'rechazada' | 'stockBajo' | 'sinStock' | 'recepcion' | 'aviso';

export const eventoNotificacion = (n: NotificacionHistorial): EventoNotificacion => {
  if (n.tipo === 'CORTESIA_EMITIDA') return 'cortesia';
  if (n.tipo === 'CORRELATIVO_RECEPCION') return 'recepcion';
  if (n.tipo === 'CORRELATIVO_STOCK') return /^sin /i.test(n.titulo) ? 'sinStock' : 'stockBajo';
  const estado = estadoDe(n);
  if (estado === 'PENDIENTE_APROBACION') return 'pendiente';
  if (estado === 'RECHAZADA' || estado === 'CANCELADA') return 'rechazada';
  if (ESTADOS_CON_DECISION.has(estado)) return 'aprobada';
  return 'aviso';
};

/**
 * Descripción breve. Se arma con los datos del registro, no con su texto, así los avisos anteriores
 * también muestran el nombre real sin modificar lo guardado.
 */
export const resumenNotificacion = (n: NotificacionHistorial): string[] => {
  const sede = n.planta_nombre || n.planta_key;
  const unir = (...partes: Array<string | null | undefined>) => partes.filter(Boolean).join(' · ');
  const evento = eventoNotificacion(n);
  if (evento === 'cortesia' && n.certificado_numero) {
    return [unir(n.certificado_numero, sede), `Operador: ${nombreUsuarioLegible(n.creador_nombre, n.creador_username)}`];
  }
  if (evento === 'pendiente' || evento === 'aprobada' || evento === 'rechazada') {
    const documento = n.comprobante_numero ? `Comprobante: ${n.comprobante_numero}` : n.certificado_numero;
    const decidio = evento !== 'pendiente' && n.autorizador_username;
    return [
      unir(documento, sede),
      decidio
        ? `${evento === 'aprobada' ? 'Autorizó' : 'Rechazó'}: ${nombreUsuarioLegible(n.autorizador_nombre, n.autorizador_username)}`
        : `Solicitó: ${nombreUsuarioLegible(n.solicitante_nombre, n.solicitante_username)}`,
    ].filter(Boolean);
  }
  return String(n.mensaje || '').split('\n').filter(Boolean);
};

export const formatearFechaHora = (valor?: string | null): string => {
  if (!valor) return '-';
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? valor : fecha.toLocaleString('es-PE', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'America/Lima',
  });
};

export type PaginaVisible = number | 'ellipsis';

/**
 * Devuelve una paginación numérica compacta. Conserva siempre la primera y
 * última página y abre una ventana alrededor de la página actual.
 */
export const obtenerPaginasVisibles = (paginaActual: number, totalPaginas: number): PaginaVisible[] => {
  const total = Math.max(1, Math.floor(totalPaginas));
  const actual = Math.min(total, Math.max(1, Math.floor(paginaActual)));

  if (total <= 7) {
    return Array.from({ length: total }, (_, indice) => indice + 1);
  }

  const paginas = new Set<number>([1, total]);
  for (let numero = actual - 1; numero <= actual + 1; numero += 1) {
    if (numero > 1 && numero < total) paginas.add(numero);
  }

  const ordenadas = [...paginas].sort((a, b) => a - b);
  const resultado: PaginaVisible[] = [];
  ordenadas.forEach((numero, indice) => {
    const anterior = ordenadas[indice - 1];
    if (anterior && numero - anterior > 1) resultado.push('ellipsis');
    resultado.push(numero);
  });
  return resultado;
};
