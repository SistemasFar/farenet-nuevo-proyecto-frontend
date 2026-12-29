import { useEffect, useMemo, useRef, useState } from 'react';
import { faregasCertificadosApi } from '../../services/faregas-certificados.api';
import { faregasSolicitudesOperacionApi } from '../../services/faregas-solicitudes-operacion.api';

import { useNavigate, useOutletContext } from 'react-router-dom';
import type { MainLayoutContext } from '../Dashboard/MainLayout';
import type { FacturacionFaregas } from '../../types/faregas-api';
import Swal from 'sweetalert2';
import { nombreTipoCertificadoPanel } from './tipo-certificado-panel';
import { abrirPdfFaregas, abrirPdfNotaCreditoNubefact, abrirPdfNubefact } from '../../services/faregas-comprobante-visor.service';
import { AvisoNumeroConsultado } from '../components/AvisoReemplazos';
import type { ReemplazoCertificado } from '../../services/faregas-rectificaciones.api';
import { DuplicadoCertificadoModal } from './DuplicadoCertificadoModal';
import { SolicitudOperacionModal } from './SolicitudOperacionModal';
import { NotaCreditoModal } from './NotaCreditoModal';
import { SolicitudNotaCreditoModal } from './SolicitudNotaCreditoModal';
import { mensajeNotaCreditoTotal } from '../../utils/nota-credito-certificado';
import { estadoCertificadoPanel, estadoComprobantePanel } from '../../utils/documentos-electronicos';
import { fechaFiscalEsAnteriorALima, fechaFiscalEsHoyLima, milisegundosHastaMedianocheLima, obtenerFechaHoyLima, parsearFechaFiscal } from '../../utils/fecha-fiscal-dia';
import { nombreUsuario } from '../../utils/nombres-usuario';
import { resolverFechaEvaluacionNotaCreditoPanel, usaFechaSimuladaNotaCreditoDG41000444 } from './nota-credito-simulacion';
import { IconButton } from '../../components/ui/IconButton';
import { Copy, FileSearch, Plus, Search } from 'lucide-react';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Paginacion } from '../components/Paginacion';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatusBadge, type TonoEstado } from '../../components/ui/StatusBadge';

interface FiltrosPanel { busqueda: string; estado: string; fechaDesde: string; fechaHasta: string; }

/** Etiquetas discretas de certificación por esquela, con enlace en ambos sentidos. No abren la fila. */
export function EtiquetasEsquela({ item, onAbrir }: { item: BorradorPanel; onAbrir: (certificadoId: number) => void }) {
  const enlace = (destino: number, texto: string, titulo: string) => (
    <button
      type="button"
      title={titulo}
      onClick={(event) => { event.stopPropagation(); onAbrir(destino); }}
      onKeyDown={(event) => event.stopPropagation()}
      className="mt-0.5 block text-left text-[10px] font-semibold text-blue-700 underline decoration-dotted hover:text-blue-900"
    >
      {texto}
    </button>
  );
  const etiquetas = [];
  if (item.esquela && item.esquela.estado !== 'ANULADO') {
    etiquetas.push(
      <span key="esquela" className="mt-1 inline-block rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">Por esquela</span>,
      enlace(item.esquela.origenCertificadoId, `Atiende a ${item.esquela.origenNumero || `operación ${item.esquela.origenCertificadoId}`}`,
        'Abrir el certificado u operación original')
    );
  }
  if (item.reemplazadoPorEsquela) {
    etiquetas.push(
      <span key="reemplazado" className="mt-1 inline-block rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
        {item.reemplazadoPorEsquela.tipoOrigen === 'CERTIFICADO_EMITIDO' ? 'Reemplazado' : 'Atendido por esquela'}
      </span>,
      enlace(item.reemplazadoPorEsquela.certificadoId, `Por ${item.reemplazadoPorEsquela.numero || 'certificado nuevo'}`,
        'Abrir el certificado emitido por esquela')
    );
  }
  return etiquetas.length ? <span className="block">{etiquetas}</span> : null;
}

export interface BorradorPanel {
  id: number;
  /** Certificado emitido por esquela: enlace a la operación que atiende. */
  esquela?: { estado: string; origenCertificadoId: number; origenNumero: string | null } | null;
  /** Certificado u operación atendida por una esquela emitida: enlace al certificado nuevo. */
  reemplazadoPorEsquela?: { certificadoId: number; numero: string | null; tipoOrigen: string } | null;
  fechaCreacion?: string;
  fechaActualizacion?: string;
  fechaEmision?: string | null;
  fechaHoraEmision?: string | null;
  fechaDocumentoFiscal?: string | null;
  facturacionId?: number | null;
  facturacionProveedor?: string | null;
  facturacionSerie?: string | null;
  facturacionNumero?: number | string | null;
  enlaceXml?: string | null;
  numeroCertificado?: string | null;
  reemplazos?: ReemplazoCertificado[] | null;
  placa?: string;
  clienteDocumento?: string;
  clienteNombre?: string;
  propietarioTipoDocumento?: string | null;
  propietarioDocumento?: string | null;
  propietarioNombre?: string | null;
  facturacionTipoDocumento?: string | null;
  facturacionDocumento?: string | null;
  facturacionNombre?: string | null;
  tipoCertificadoClave?: string;
  modalidad?: string | null;
  conceptoVehicular?: string;
  pasoActual?: string;
  estado?: string;
  estadoPago?: string;
  estadoFacturacion?: string;
  aceptadaSunat?: boolean | null;
  entornoFacturador?: string | null;
  enlacePdf?: string | null;
  enlacePdfFaregas?: string | null;
  nroComprobante?: string | null;
  importeFinal?: number | string | null;
  anulacionImporteCero?: boolean | null;
  anulacionImporteNoDeterminable?: boolean | null;
  anulacionEnPlazo?: boolean | null;
  anulacionHastaMs?: number | string | null;
  anulacionId?: number | null;
  estadoAnulacion?: string | null;
  descripcionAnulacion?: string | null;
  fechaAnulacion?: string | null;
  motivoAnulacion?: string | null;
  usuarioAnulacion?: string | null;
  solicitudOperacionId?: number | null;
  solicitudOperacionEstado?: string | null;
  solicitudOperacionTipo?: string | null;
  solicitudOperacionMotivo?: string | null;
  solicitudOperacionResultadoFiscal?: Record<string, unknown> | null;
  notaCreditoId?: number | null;
  estadoNotaCredito?: string | null;
  nroNotaCredito?: string | null;
  notaCreditoPdfDisponible?: boolean | null;
  /** Alcance de la última nota de crédito. */
  tipoNotaCredito?: 'TOTAL' | 'PARCIAL' | 'CORRECCION' | null;
  /** La última consulta a NubeFact respondió que ese documento no existe allí. */
  notaCreditoNoEncontrada?: boolean | null;
  comprobanteNoEncontrado?: boolean | null;
  /** Nota de crédito total autorizada: el certificado original ya no se entrega. */
  notaCreditoTotalId?: number | null;
  nroNotaCreditoTotal?: string | null;
  notaCreditoTotalDemo?: boolean | null;
}

const normalizarTexto = (valor?: string | null): string => {
  if (!valor || valor.trim() === '') return '-';
  return valor.trim();
};

const formatearDocumento = (tipo?: string | null, numero?: string | null): string => {
  const documento = normalizarTexto(numero);
  if (documento === '-') return documento;
  const tipoDocumento = normalizarTexto(tipo);
  return tipoDocumento === '-' ? documento : `${tipoDocumento}: ${documento}`;
};

const tonoEstado = (valor?: string | null): TonoEstado => {
  const estado = normalizarTexto(valor).toUpperCase();
  const tiene = (...partes: string[]) => partes.some((parte) => estado.includes(parte));
  if (tiene('ANULAD', 'DESAPROBADO', 'VENCIDO', 'INACTIVO', 'RECHAZAD', 'ERROR')) return 'error';
  if (tiene('PROCESO', 'PENDIENTE', 'NUEVO', 'INCERT')) return 'aviso';
  if (tiene('CRÉDITO', 'CREDITO')) return 'nc';
  if (tiene('FINALIZADO', 'APROBADO', 'VIGENTE', 'EMITIDO', 'ACEPTAD')) return 'exito';
  return 'neutro';
};

/** `base` es el color de la columna: azul para el comprobante y ámbar para el certificado. Lo anulado o rechazado va siempre en rojo. */
function BadgeEstado({ value, base }: { value?: string | null; base?: TonoEstado }) {
  const texto = normalizarTexto(value)?.toLowerCase();
  const tono = tonoEstado(value);
  return <StatusBadge tono={base && tono !== 'error' && tono !== 'nc' ? base : tono}>{texto && texto.charAt(0).toUpperCase() + texto.slice(1)}</StatusBadge>;
}

const PASO_PANEL: Record<string, string> = {
  DATOS_INICIALES: 'Datos iniciales',
  PAGO: 'Pago pendiente',
  VEHICULO: 'Vehículo y datos técnicos',
  FACTURACION: 'Facturación pendiente',
  PREVISUALIZACION: 'Previsualización del certificado',
  VERIFICACION_EMISION: 'Verificación / emisión',
};

const formatearFecha = (valor?: string) => {
  if (!valor) return '-';
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? valor : fecha.toLocaleString('es-PE');
};

const formatearFechaHoraLima = (valor?: string | null): string => {
  if (!valor) return '-';
  const texto = String(valor).trim();
  const fecha = new Date(texto);
  if (Number.isNaN(fecha.getTime())) return texto;
  const parts = new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).formatToParts(fecha);
  const part = (t: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === t)?.value || '';
  return `${part('day')}/${part('month')}/${part('year')}, ${part('hour')}:${part('minute')}:${part('second')}`;
};

/** Fecha arriba y hora debajo: la emisión si está emitido, o la creación del registro. */
function FechaPanel({ item }: { item: BorradorPanel }) {
  const emitido = item.estado === 'EMITIDO' || (item.estado === 'ANULADO' && Boolean(item.fechaHoraEmision || item.fechaEmision));
  if (emitido && !item.fechaHoraEmision && item.fechaEmision) {
    return <>{item.fechaEmision}<span className="block">Hora sin registro</span></>;
  }
  const [fecha, hora] = formatearFechaHoraLima(emitido ? item.fechaHoraEmision : item.fechaCreacion).split(', ');
  return <>{fecha}<span className="block">{hora?.slice(0, 5)}</span></>;
}

/** Quién anuló el certificado, cuándo y por qué, al pasar por su estado. */
export const detalleAnulacionPanel = (item: Pick<BorradorPanel, 'estado' | 'fechaAnulacion' | 'usuarioAnulacion' | 'motivoAnulacion'>) => (
  item.estado === 'ANULADO' ? [
    item.fechaAnulacion && `Anulado el ${formatearFechaHoraLima(item.fechaAnulacion)}`,
    item.usuarioAnulacion && `Por ${nombreUsuario(item.usuarioAnulacion)}`,
    item.motivoAnulacion && `Motivo: ${item.motivoAnulacion}`,
  ].filter(Boolean).join(' · ') || undefined : undefined
);

const SinAccion = () => <span aria-hidden="true" className="fg-sin-accion">–</span>;

const obtenerFechaLocal = () => {
  const ahora = new Date();
  const fechaLocal = new Date(ahora.getTime() - ahora.getTimezoneOffset() * 60_000);
  return fechaLocal.toISOString().slice(0, 10);
};

const filtrosDelDia = (): FiltrosPanel => {
  const hoy = obtenerFechaLocal();
  return { busqueda: '', estado: 'TODOS', fechaDesde: hoy, fechaHasta: hoy };
};

const esComprobanteOperable = (facturacion: Pick<FacturacionFaregas, 'estado' | 'aceptadaSunat' | 'entornoFacturador' | 'enlacePdf' | 'enlaceXml' | 'nroComprobante'>) => {
  const entorno = String(facturacion.entornoFacturador || '').trim().toUpperCase();
  const aceptadoProduccion = facturacion.estado === 'ACEPTADO' && facturacion.aceptadaSunat === true;
  const generadoDemo = entorno === 'DEMO'
    && facturacion.estado === 'PENDIENTE_SUNAT'
    && Boolean(facturacion.nroComprobante)
    && Boolean(facturacion.enlacePdf || facturacion.enlaceXml);
  return aceptadoProduccion || generadoDemo;
};

const esResumenComprobanteOperable = (item: BorradorPanel) => {
  const entorno = String(item.entornoFacturador || '').trim().toUpperCase();
  const estado = String(item.estadoFacturacion || '').trim().toUpperCase();
  const identidadCompleta = Boolean(String(item.facturacionSerie || '').trim())
    && Number(item.facturacionNumero) > 0
    && Boolean(String(item.nroComprobante || '').trim());
  const tieneArtefactoFiscal = Boolean(item.enlacePdf || item.enlaceXml);
  return (estado === 'ACEPTADO' && item.aceptadaSunat === true)
    || (entorno === 'DEMO'
      && String(item.facturacionProveedor || '').trim().toUpperCase() === 'NUBEFACT'
      && estado === 'PENDIENTE_SUNAT'
      && identidadCompleta
      && tieneArtefactoFiscal);
};

const esAnulacionPendiente = (item: BorradorPanel) => ['BORRADOR', 'PENDIENTE']
  .includes(String(item.estadoAnulacion || '').trim().toUpperCase());

const esAnulacionAceptada = (item: BorradorPanel) => (
  String(item.estadoAnulacion || '').trim().toUpperCase() === 'ACEPTADO'
);

export const esNotaCreditoPendiente = (item: BorradorPanel) => {
  const estado = String(item.estadoNotaCredito || '').trim().toUpperCase();
  return estado === 'PENDIENTE' || estado === 'PENDIENTE_SUNAT' || estado === 'INCERTA' || estado === 'ERROR';
};

export const esNotaCreditoAceptada = (item: BorradorPanel) => (
  String(item.estadoNotaCredito || '').trim().toUpperCase() === 'ACEPTADA'
);

export const esNotaCreditoRechazada = (item: BorradorPanel) => (
  String(item.estadoNotaCredito || '').trim().toUpperCase() === 'RECHAZADA'
);

export const notaCreditoExiste = (item: BorradorPanel) => (
  Boolean(item.notaCreditoId) && Boolean(String(item.estadoNotaCredito || '').trim())
);

export const notaCreditoBloqueaOperacionesFiscales = (item: BorradorPanel) => {
  if (esNotaCreditoPendiente(item)) return true;
  if (esNotaCreditoAceptada(item)) return true;
  if (esNotaCreditoRechazada(item)) return true;
  return false;
};

export const etiquetaEstadoNotaCredito = (estado?: string | null): string => {
  switch (String(estado || '').trim().toUpperCase()) {
    case 'PENDIENTE': return 'Nota de Crédito Pendiente';
    case 'PENDIENTE_SUNAT': return 'Nota de Crédito Pendiente SUNAT';
    case 'ACEPTADO':
    case 'ACEPTADA': return 'Nota de Crédito Autorizada';
    case 'RECHAZADO':
    case 'RECHAZADA': return 'Nota de Crédito Rechazada';
    case 'ERROR': return 'Nota de Crédito Error';
    case 'INCERTA': return 'Nota de Crédito Estado Incierto';
    default: return 'Sin Nota de Crédito';
  }
};

/** Estado y alcance de la última nota. En DEMO no hay aceptación de SUNAT: la nota total ya generada figura como autorizada (DEMO). */
export const etiquetaNotaCreditoPanel = (item: BorradorPanel): string => {
  const demo = Boolean(item.notaCreditoTotalId && item.notaCreditoTotalDemo && item.notaCreditoTotalId === item.notaCreditoId);
  const etiqueta = demo ? 'Nota de Crédito Autorizada (DEMO)' : etiquetaEstadoNotaCredito(item.estadoNotaCredito);
  const alcance = item.tipoNotaCredito && { TOTAL: 'total', PARCIAL: 'parcial', CORRECCION: 'corrección de datos' }[item.tipoNotaCredito];
  return [etiqueta, alcance, item.notaCreditoNoEncontrada && 'no encontrada en NubeFact'].filter(Boolean).join(' · ');
};

/** Diferencia entre lo registrado en FAREGAS y lo que respondió NubeFact. Avisa; no cambia ningún estado fiscal. */
export const advertenciaNubefactPanel = (item: BorradorPanel): string | null => {
  const faltantes = [
    item.comprobanteNoEncontrado && `el comprobante ${item.nroComprobante || ''}`.trim(),
    item.notaCreditoNoEncontrada && `la nota de crédito ${item.nroNotaCredito || ''}`.trim(),
  ].filter(Boolean);
  if (!faltantes.length) return null;
  return `NubeFact ya no encuentra ${faltantes.join(' ni ')}. FAREGAS conserva el registro; eliminarlo en NubeFact no es una anulación fiscal.`;
};

/** Certificado vigente cuya nota de crédito total no lo dejó sin efecto: solo se invalida con una solicitud aprobada. */
export const puedeSolicitarInvalidacion = (item: BorradorPanel, permisos: string[]): boolean => (
  puedeCrearSolicitudAnulacion(permisos)
  && certificadoEmitidoVisible(item)
  && !item.reemplazadoPorEsquela
  && !item.notaCreditoTotalId
  && item.tipoNotaCredito === 'TOTAL'
  && (item.notaCreditoNoEncontrada === true || String(item.estadoNotaCredito || '').trim().toUpperCase() === 'RECHAZADO')
  && !esSolicitudActivaAnulacion(item.solicitudOperacionEstado)
  && !certificadoAnulacionBloqueadaPorImporte(item)
);

export const claseEstadoNotaCredito = (estado?: string | null): string => {
  const estadoUpper = String(estado || '').trim().toUpperCase();
  if (estadoUpper === 'ACEPTADA' || estadoUpper === 'ACEPTADO') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (estadoUpper === 'RECHAZADA' || estadoUpper === 'RECHAZADO' || estadoUpper === 'ERROR') return 'bg-red-50 text-red-700 border-red-200';
  if (estadoUpper === 'PENDIENTE' || estadoUpper === 'PENDIENTE_SUNAT' || estadoUpper === 'INCERTA') return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-slate-50 text-slate-700 border-slate-200';
};


export const tieneCertificadoDefinitivo = (item: BorradorPanel) => {
  const estadoTecnico = String(item.estado || '').trim().toUpperCase();
  const tieneNumeroValido = Boolean(String(item.numeroCertificado || '').trim());
  return (estadoTecnico === 'EMITIDO' || estadoTecnico === 'ANULADO') && tieneNumeroValido;
};

export const certificadoEmitidoVisible = (item: BorradorPanel) => (
  String(item.estado || '').trim().toUpperCase() === 'EMITIDO'
  && Boolean(String(item.numeroCertificado || '').trim())
);

export const puedeCrearSolicitudAnulacion = (permisos: string[]) =>
  permisos.includes('FAREGAS_SOLICITUD_CREAR');

export const ESTADOS_SOLICITUD_ANULACION_ACTIVOS = [
  'PENDIENTE_APROBACION',
  'APROBADA',
  'EN_EJECUCION',
  'REQUIERE_INTERVENCION',
] as const;

export const esSolicitudActivaAnulacion = (estado?: string | null): boolean => (
  (ESTADOS_SOLICITUD_ANULACION_ACTIVOS as readonly string[]).includes(
    String(estado || '').trim().toUpperCase()
  )
);

export const esSolicitudCompletadaAnulacion = (estado?: string | null): boolean => (
  String(estado || '').trim().toUpperCase() === 'COMPLETADA'
);

export const etiquetaSolicitudAnulacion = (estado?: string | null): string => {
  switch (String(estado || '').trim().toUpperCase()) {
    case 'PENDIENTE_APROBACION': return 'Pendiente de aprobación';
    case 'APROBADA': return 'Aprobada — pendiente de ejecución';
    case 'EN_EJECUCION': return 'Baja fiscal pendiente de confirmación';
    case 'REQUIERE_INTERVENCION': return 'Requiere intervención';
    case 'COMPLETADA': return 'Anulado';
    case 'RECHAZADA': return 'Anulación rechazada';
    case 'CANCELADA': return 'Solicitud cancelada';
    case 'ERROR': return 'Error en anulación';
    default: return 'Sin solicitud';
  }
};

export const etiquetaSolicitudOperacionPanel = (item: Pick<BorradorPanel,
  'solicitudOperacionEstado' | 'solicitudOperacionTipo' | 'solicitudOperacionResultadoFiscal'>): string => {
  if (item.solicitudOperacionTipo !== 'EMITIR_NOTA_CREDITO') {
    return etiquetaSolicitudAnulacion(item.solicitudOperacionEstado);
  }
  const fiscal = String(item.solicitudOperacionResultadoFiscal?.estado || '').trim().toUpperCase();
  const etiquetas: Record<string, string> = {
    AUTORIZADA_EN_COLA: 'Nota autorizada — en cola',
    ESPERANDO_COMPROBANTE: 'Nota autorizada — esperando confirmación del comprobante',
    EMITIENDO: 'Nota en emisión',
    PENDIENTE: 'Nota pendiente de SUNAT',
    PENDIENTE_SUNAT: 'Nota pendiente de SUNAT',
    ACEPTADO: 'Nota aceptada',
    ACEPTADA: 'Nota aceptada',
    RECHAZADO: 'Nota rechazada',
    RECHAZADA: 'Nota rechazada',
    BLOQUEADA: 'Emisión de nota bloqueada',
    RESULTADO_INCIERTO: 'Resultado de nota incierto — pendiente de consulta',
    ERROR: 'Error al emitir la nota',
  };
  return etiquetas[fiscal] || etiquetaEstadoSolicitudNota(item.solicitudOperacionEstado);
};

const etiquetaEstadoSolicitudNota = (estado?: string | null): string => {
  switch (String(estado || '').trim().toUpperCase()) {
    case 'PENDIENTE_APROBACION': return 'Nota por autorizar';
    case 'APROBADA': return 'Nota autorizada — pendiente de ejecución';
    case 'EN_EJECUCION': return 'Nota en ejecución';
    case 'COMPLETADA': return 'Nota aceptada';
    case 'RECHAZADA': return 'Autorización de nota rechazada';
    case 'CANCELADA': return 'Solicitud de nota cancelada';
    case 'ERROR': return 'Error al emitir la nota';
    default: return 'Sin solicitud';
  }
};

export const certificadoImporteFinalCero = (item: Pick<BorradorPanel, 'anulacionImporteCero' | 'importeFinal'>): boolean => {
  if (item.anulacionImporteCero === true) return true;
  if (item.importeFinal === null || item.importeFinal === undefined || item.importeFinal === '') return false;
  const importe = Number(item.importeFinal);
  return Number.isFinite(importe) && Math.abs(importe) < 0.005;
};

export const certificadoAnulacionBloqueadaPorImporte = (
  item: Pick<BorradorPanel, 'anulacionImporteCero' | 'anulacionImporteNoDeterminable' | 'importeFinal'>
): boolean => (
  certificadoImporteFinalCero(item) || item.anulacionImporteNoDeterminable === true
);

export const mensajeBloqueoAnulacionCertificado = (item: Pick<BorradorPanel, 'anulacionImporteNoDeterminable'>): string => (
  item.anulacionImporteNoDeterminable === true
    ? 'No se pudo determinar el importe final del certificado; la anulación está bloqueada hasta regularizar el importe.'
    : 'Este certificado tiene un importe final de S/ 0.00 y no admite anulación.'
);

/** Un certificado reemplazado por esquela conserva sus documentos, pero no admite anulación ni nota de crédito. */
export const MENSAJE_REEMPLAZADO_POR_ESQUELA = 'Reemplazado por esquela: no admite anulación ni nota de crédito.';

export const puedeSolicitarAnulacionCertificado = (item: BorradorPanel, permisos: string[], hoyLima = obtenerFechaHoyLima()) => (
  !item.reemplazadoPorEsquela
  && puedeCrearSolicitudAnulacion(permisos)
  && certificadoEmitidoVisible(item)
  && Boolean(item.facturacionId)
  && fechaFiscalEsHoyLima(item.fechaDocumentoFiscal, hoyLima)
  && esResumenComprobanteOperable(item)
  && !certificadoAnulacionBloqueadaPorImporte(item)
  && !esSolicitudActivaAnulacion(item.solicitudOperacionEstado)
  && !esSolicitudCompletadaAnulacion(item.solicitudOperacionEstado)
  && !notaCreditoBloqueaOperacionesFiscales(item)
);

export const puedeCrearNotaCreditoPanel = (item: BorradorPanel, permisos: string[], hoyLima = obtenerFechaHoyLima()) => {
  if (!permisos.includes('FAREGAS_NOTA_CREDITO')) return false;
  return puedeSolicitarNotaCreditoPanel(item, hoyLima);
};

export const puedeSolicitarNotaCreditoPanel = (item: BorradorPanel, hoyLima = obtenerFechaHoyLima()) => {
  if (item.reemplazadoPorEsquela || certificadoImporteFinalCero(item)) return false;
  if (!fechaFiscalEsAnteriorALima(item.fechaDocumentoFiscal, hoyLima)) return false;

  if (esSolicitudActivaAnulacion(item.solicitudOperacionEstado) || esSolicitudCompletadaAnulacion(item.solicitudOperacionEstado)) return false;
  if (esAnulacionPendiente(item) || esAnulacionAceptada(item)) return false;
  if (notaCreditoBloqueaOperacionesFiscales(item)) return false;
  const comprobanteAceptado = esResumenComprobanteOperable(item);
  return comprobanteAceptado;
};

export const motivoNotaCreditoNoDisponible = (item: BorradorPanel, permisos: string[], hoyLima = obtenerFechaHoyLima()): string | null => {
  if (item.reemplazadoPorEsquela) {
    return permisos.includes('FAREGAS_NOTA_CREDITO') || puedeCrearSolicitudAnulacion(permisos) ? MENSAJE_REEMPLAZADO_POR_ESQUELA : null;
  }
  if (certificadoImporteFinalCero(item) || !permisos.includes('FAREGAS_NOTA_CREDITO')) return null;
  if (!item.facturacionId) return 'Sin comprobante fiscal asociado.';
  if (!parsearFechaFiscal(item.fechaDocumentoFiscal)) return 'Falta una fecha fiscal verificable; no se habilitan acciones fiscales.';
  if (!fechaFiscalEsAnteriorALima(item.fechaDocumentoFiscal, hoyLima)) return 'La nota de crédito se habilita desde el día siguiente a la fecha fiscal de emisión.';
  if (esSolicitudActivaAnulacion(item.solicitudOperacionEstado)) return 'Hay una solicitud fiscal en trámite.';
  if (esSolicitudCompletadaAnulacion(item.solicitudOperacionEstado)) return 'La operación fiscal de este comprobante ya fue completada.';
  if (esAnulacionPendiente(item)) return 'Hay una anulación pendiente; consulte su resultado antes de continuar.';
  if (esAnulacionAceptada(item) || String(item.estadoFacturacion || '').toUpperCase() === 'ANULADO') return 'El comprobante ya está anulado.';
  if (notaCreditoBloqueaOperacionesFiscales(item)) {
    return item.estadoNotaCredito
      ? `Ya existe una nota de crédito con estado ${etiquetaEstadoNotaCredito(item.estadoNotaCredito)}.`
      : 'Ya existe una nota de crédito vinculada a este comprobante.';
  }
  if (String(item.estado || '').toUpperCase() !== 'EMITIDO') return 'El certificado no está emitido.';
  if (esResumenComprobanteOperable(item)) return null;
  const estado = String(item.estadoFacturacion || '').trim().toUpperCase();
  if (estado === 'PENDIENTE_SUNAT') {
    return String(item.entornoFacturador || '').trim().toUpperCase() === 'DEMO'
      ? 'El comprobante DEMO aún no tiene identidad o archivos fiscales completos.'
      : 'El comprobante está pendiente de aceptación SUNAT; no admite nota de crédito todavía.';
  }
  if (estado === 'RECHAZADO') return 'El comprobante fue rechazado; no admite nota de crédito.';
  if (estado === 'ANULADO') return 'El comprobante ya está anulado.';
  if (estado === 'ACEPTADO' && item.aceptadaSunat !== true) return 'No hay aceptación fiscal verificable de SUNAT.';
  return 'El estado fiscal actual del comprobante no admite nota de crédito.';
};

export function InicioView() {
  const navigate = useNavigate();
  const { plantaKey: plantaSeleccionada, permisos } = useOutletContext<MainLayoutContext>();
  // La visibilidad depende del permiso asignado al perfil, nunca del nombre
  // del perfil: así el acceso se puede restringir luego desde Configuración.
  const puedeVerSolicitudes = permisos.includes('FAREGAS_SOLICITUD_VER') || permisos.includes('FAREGAS_SOLICITUD_ADMINISTRAR');
  const [borradores, setBorradores] = useState<BorradorPanel[]>([]);
  const [loading, setLoading] = useState(false);
  const [hoyLima, setHoyLima] = useState(() => obtenerFechaHoyLima());
  const [error, setError] = useState('');
  const [accionEnProceso, setAccionEnProceso] = useState<number | null>(null);
  const [mostrarDuplicado, setMostrarDuplicado] = useState(false);
  const [certificadoSolicitudId, setCertificadoSolicitudId] = useState<number | null>(null);
  const [solicitudSolicitadaId, setSolicitudSolicitadaId] = useState<number | null>(null);
  const [solicitudNotaCreditoMotivo, setSolicitudNotaCreditoMotivo] = useState<'01' | '02' | '03' | null>(null);
  const [notaSolicitadaId, setNotaSolicitadaId] = useState<number | null>(null);
  const [solicitudNotaCreditoItemIndice, setSolicitudNotaCreditoItemIndice] = useState<number | null>(null);
  const [solicitudNotaCreditoDescripcion, setSolicitudNotaCreditoDescripcion] = useState<string>('');
  const [notaCreditoModal, setNotaCreditoModal] = useState<{
    certificadoId: number;
    permitirMotivosAnulacion: boolean;
    motivoBloqueoNota?: string;
    soloLecturaFechaSimulada?: boolean;
  } | null>(null);

  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);

  const [filtros, setFiltros] = useState<FiltrosPanel>(filtrosDelDia);
  const filtrosRef = useRef(filtros);

  useEffect(() => {
    filtrosRef.current = filtros;
  }, [filtros]);
  const puedeConsultar = useMemo(() => {
    return plantaSeleccionada && plantaSeleccionada.trim() !== '';
  }, [plantaSeleccionada]);

  useEffect(() => {
    const actualizarFecha = () => setHoyLima(obtenerFechaHoyLima());
    const temporizador = window.setTimeout(actualizarFecha, milisegundosHastaMedianocheLima());
    const alVolver = () => {
      actualizarFecha();
      if (document.visibilityState === 'visible') void cargarInspecciones(page, pageSize);
    };
    window.addEventListener('focus', alVolver);
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      window.clearTimeout(temporizador);
      window.removeEventListener('focus', alVolver);
      document.removeEventListener('visibilitychange', alVolver);
    };
    // Se programa un solo temporizador hasta medianoche; al ejecutarse, el nuevo
    // día recalcula y programa la próxima transición.
  }, [hoyLima, page, pageSize]);



  const cargarInspecciones = async (
    _paginaConsulta = page,
    pageSizeConsulta = pageSize
  ) => {
    if (!puedeConsultar) {
      return;
    }

    try {
      setLoading(true);
      setError('');

      const response = await faregasCertificadosApi.obtenerBorradores(
        _paginaConsulta,
        pageSizeConsulta,
        filtrosRef.current.busqueda,
        filtrosRef.current.fechaDesde,
        filtrosRef.current.fechaHasta,
        filtrosRef.current.estado
      );
      setBorradores(response.data || []);
      setTotal(Number(response.total || 0));
      setPage(Number(response.page || _paginaConsulta));
      setPageSize(pageSizeConsulta);
      setTotalPages(Math.max(1, Number(response.totalPages || 1)));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Error al cargar borradores.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cargarInspecciones(1, pageSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plantaSeleccionada]);

  const handleFiltroChange = (
    field: keyof FiltrosPanel,
    value: string
  ) => {
    setFiltros((prev) => ({
      ...prev,
      [field]: value
    }));
  };

  const aplicarFiltros = () => {
    if (!filtros.fechaDesde || !filtros.fechaHasta) {
      setError('Debe seleccionar las fechas Desde y Hasta.');
      return;
    }
    if (filtros.fechaDesde > filtros.fechaHasta) {
      setError('La fecha Desde no puede ser posterior a la fecha Hasta.');
      return;
    }
    setPage(1);
    cargarInspecciones(1, pageSize);
  };

  const limpiarFiltros = () => {
    const limpios = filtrosDelDia();
    setFiltros(limpios);
    filtrosRef.current = limpios;

    setPage(1);

    setTimeout(() => {
      cargarInspecciones(1, pageSize);
    }, 0);
  };

  const cambiarPageSize = (nuevoPageSize: number) => {
    setPageSize(nuevoPageSize);
    setPage(1);
    cargarInspecciones(1, nuevoPageSize);
  };

  const obtenerFacturacion = async (certificadoId: number): Promise<FacturacionFaregas | null> => {
    const response = await faregasCertificadosApi.obtenerFacturacion(certificadoId);
    return (response.data?.facturacion || null) as FacturacionFaregas | null;
  };

  const comprobarComprobanteDisponible = async (
    certificadoId: number
  ): Promise<FacturacionFaregas | null> => {
    const facturacion = await obtenerFacturacion(certificadoId);

    if (!facturacion?.enlacePdf) {
      await Swal.fire({
        icon: 'info',
        title: 'Comprobante no disponible',
        text: 'Todavía no está disponible el PDF oficial de NubeFact para este comprobante.',
        confirmButtonColor: '#07358F',
      });
      return null;
    }
    return facturacion;
  };

  const comprobarComprobanteOperable = async (certificadoId: number) => {
    const facturacion = await obtenerFacturacion(certificadoId);
    if (!facturacion || !esComprobanteOperable(facturacion)) {
      await Swal.fire({
        icon: 'info',
        title: 'Acción no disponible',
        text: 'En PRODUCCIÓN se requiere aceptación de SUNAT. En DEMO se requiere que NubeFact haya generado el comprobante y sus archivos.',
        confirmButtonColor: '#07358F',
      });
      return null;
    }
    return facturacion;
  };

  const verComprobante = async (certificadoId: number) => {
    try {
      setAccionEnProceso(certificadoId);
      const facturacion = await comprobarComprobanteDisponible(certificadoId);
      if (!facturacion) return;
      await abrirPdfNubefact(certificadoId);
    } catch (err) {
      await Swal.fire('No se pudo consultar', err instanceof Error ? err.message : 'No se pudo obtener el comprobante.', 'error');
    } finally {
      setAccionEnProceso(null);
    }
  };

  const verComprobanteFaregas = async (certificadoId: number) => {
    try {
      setAccionEnProceso(certificadoId);
      await abrirPdfFaregas(certificadoId);
    } finally {
      setAccionEnProceso(null);
    }
  };

  const verNotaCredito = async (certificadoId: number, notaCreditoId: number) => {
    try {
      setAccionEnProceso(certificadoId);
      await abrirPdfNotaCreditoNubefact(certificadoId, notaCreditoId);
    } finally {
      setAccionEnProceso(null);
    }
  };

  const abrirCertificadoRelacionado = (destino: number) => navigate(`/faregas/certificados/${destino}/continuar?vista=consulta`);

  const abrirRegistro = (ins: BorradorPanel) => {
    if (ins.notaCreditoTotalId && ins.nroNotaCreditoTotal) {
      void Swal.fire({
        icon: 'info',
        title: 'Certificado no disponible',
        text: mensajeNotaCreditoTotal(ins.numeroCertificado, { numero: ins.nroNotaCreditoTotal }),
        confirmButtonText: 'Entendido',
        confirmButtonColor: '#07358F',
      });
      return;
    }
    setHoyLima(obtenerFechaHoyLima());
    const editable = ins.estado === 'BORRADOR' && !esAnulacionPendiente(ins) && !esAnulacionAceptada(ins);
    navigate(`/faregas/certificados/${ins.id}/continuar${editable ? '' : '?vista=consulta'}`);
  };

  const solicitarAnulacionTotal = async (ins: BorradorPanel) => {
    try {
      const facturacion = await obtenerFacturacion(ins.id);
      const hoy = obtenerFechaHoyLima();
      setHoyLima(hoy);
      if (!facturacion || !fechaFiscalEsHoyLima(facturacion.fechaDocumento, hoy)) {
        await Swal.fire('Acción no disponible', 'La anulación solo puede solicitarse durante el día fiscal de emisión (hora de Perú).', 'warning');
        await cargarInspecciones(page, pageSize);
        return;
      }
    } catch (err) {
      await Swal.fire('No se pudo validar la fecha', err instanceof Error ? err.message : 'No se pudo verificar la fecha fiscal del comprobante.', 'error');
      return;
    }
    setCertificadoSolicitudId(ins.id);
    setSolicitudSolicitadaId(null);
  };

  const solicitarInvalidacion = async (ins: BorradorPanel) => {
    const respuesta = await Swal.fire({
      icon: 'warning',
      title: 'Solicitar invalidación del certificado',
      text: `${ins.numeroCertificado} sigue vigente porque ${ins.notaCreditoNoEncontrada ? 'NubeFact no encuentra su nota de crédito' : 'su nota de crédito fue rechazada'}. Al aprobarse y ejecutarse por otro usuario, el certificado quedará anulado. No cambia el comprobante ni la nota.`,
      input: 'textarea',
      inputLabel: 'Motivo',
      inputAttributes: { maxlength: '500' },
      inputValidator: (valor: string) => (String(valor || '').trim() ? undefined : 'Ingrese el motivo.'),
      showCancelButton: true,
      confirmButtonText: 'Enviar solicitud',
      cancelButtonText: 'Volver',
      confirmButtonColor: '#07358F',
    });
    if (!respuesta.isConfirmed) return;
    try {
      setAccionEnProceso(ins.id);
      await faregasSolicitudesOperacionApi.crear({
        certificadoId: ins.id, tipoOperacion: 'ANULAR_CERTIFICADO', motivo: String(respuesta.value).trim(),
        idempotenciaClave: crypto.randomUUID(),
      });
      await cargarInspecciones(page, pageSize);
      await Swal.fire('Solicitud enviada', 'Otro usuario autorizado debe aprobarla y ejecutarla en Solicitudes.', 'success');
    } catch (err) {
      await Swal.fire('No se pudo enviar', err instanceof Error ? err.message : 'Intente nuevamente.', 'error');
    } finally {
      setAccionEnProceso(null);
    }
  };

  const abrirSolicitudExistente = (ins: BorradorPanel) => {
    if (!ins.solicitudOperacionId) return;
    setCertificadoSolicitudId(ins.id);
    setSolicitudSolicitadaId(ins.solicitudOperacionId);
  };

  const consultarAnulacion = async (certificadoId: number, anulacionId: number) => {
    try {
      setAccionEnProceso(certificadoId);
      await faregasCertificadosApi.consultarAnulacionElectronica(certificadoId, anulacionId);
      await cargarInspecciones(page, pageSize);
      await Swal.fire({
        icon: 'info',
        title: 'Estado actualizado',
        text: 'Se consultó la solicitud en NubeFact. El panel muestra ahora el último estado informado.',
        confirmButtonColor: '#07358F',
      });
    } catch (err) {
      await Swal.fire('No se pudo consultar', err instanceof Error ? err.message : 'No se pudo actualizar la anulación.', 'error');
    } finally {
      setAccionEnProceso(null);
    }
  };

  const crearNotaCredito = async (
    certificadoId: number,
    permitirMotivosAnulacion = true,
    motivoBloqueoNota?: string,
    fechaEvaluacion = obtenerFechaHoyLima(),
    soloLecturaFechaSimulada = false,
  ) => {
    try {
      setAccionEnProceso(certificadoId);
      const facturacion = await comprobarComprobanteOperable(certificadoId);
      if (!facturacion) return;
      const hoyReal = obtenerFechaHoyLima();
      setHoyLima(hoyReal);
      if (!fechaFiscalEsAnteriorALima(facturacion.fechaDocumento, fechaEvaluacion)) {
        await Swal.fire('Acción no disponible', 'La nota de crédito se habilita desde el día siguiente a la fecha fiscal de emisión (hora de Perú).', 'warning');
        await cargarInspecciones(page, pageSize);
        return;
      }
      setNotaCreditoModal({
        certificadoId,
        permitirMotivosAnulacion,
        motivoBloqueoNota,
        soloLecturaFechaSimulada,
      });
    } catch (err) {
      await Swal.fire('No se pudo abrir la nota', err instanceof Error ? err.message : 'No se pudo cargar el comprobante.', 'error');
    } finally {
      setAccionEnProceso(null);
    }
  };

  const abrirNotaCreditoDesdePanel = async (
    item: BorradorPanel,
    permitirMotivosAnulacion = true,
    motivoBloqueoNota?: string,
  ) => {
    const hoyReal = obtenerFechaHoyLima();
    const usaFechaSimulada = usaFechaSimuladaNotaCreditoDG41000444(item, hoyReal);
    const fechaEvaluacion = resolverFechaEvaluacionNotaCreditoPanel(item, hoyReal);
    await crearNotaCredito(
      item.id,
      permitirMotivosAnulacion,
      motivoBloqueoNota,
      fechaEvaluacion,
      usaFechaSimulada,
    );
  };

  return (
    <div className="space-y-4 pb-8">
      <PageHeader titulo="Panel principal de operación" />

      <div className="flex flex-wrap gap-3 sm:gap-4">
        <Button tamano="grande" icono={Plus} onClick={() => navigate('/faregas/certificados/nuevo')}>Nuevo certificado</Button>
        <Button tamano="grande" variante="destacado" icono={Copy} onClick={() => setMostrarDuplicado(true)}>Nuevo duplicado</Button>
        {puedeVerSolicitudes && (
          <Button tamano="grande" variante="secundario" icono={FileSearch} onClick={() => navigate('/faregas/auditoria/solicitudes')}>Solicitudes para revisión</Button>
        )}
      </div>

      <form className="fg-busqueda" onSubmit={(e) => { e.preventDefault(); aplicarFiltros(); }}>
        <div className="fg-buscador fg-busqueda-texto">
          <Search aria-hidden="true" size={24} />
          <input
            type="text"
            aria-label="Buscar"
            value={filtros.busqueda}
            onChange={(e) => handleFiltroChange('busqueda', e.target.value)}
            placeholder="Buscar por N° de certificado, placa, propietario o facturado a"
          />
        </div>
        <label className="fg-campo-caja">
          <span>Fecha desde</span>
          <input type="date" value={filtros.fechaDesde} max={filtros.fechaHasta || undefined} onChange={(e) => handleFiltroChange('fechaDesde', e.target.value)} />
        </label>
        <label className="fg-campo-caja">
          <span>Fecha hasta</span>
          <input type="date" value={filtros.fechaHasta} min={filtros.fechaDesde || undefined} onChange={(e) => handleFiltroChange('fechaHasta', e.target.value)} />
        </label>
        <Button type="submit" tamano="grande" icono={Search} disabled={loading || !puedeConsultar} className="fg-boton-buscar">Buscar</Button>
        <Button variante="discreto" tamano="grande" onClick={limpiarFiltros} disabled={loading}>Limpiar</Button>
      </form>

      <AvisoNumeroConsultado busqueda={filtros.busqueda} />

      <div className="fg-resumen">
        <span><strong>{total}</strong> {total === 1 ? 'registro' : 'registros'}</span>
        <span>Página <strong>{page}</strong> de <strong>{totalPages || 1}</strong></span>
        <label>Registros por página:
          <select value={pageSize} onChange={(e) => cambiarPageSize(Number(e.target.value))} disabled={loading}>
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
          </select>
        </label>
        <label>Estado de certificado:
          <select className="sm:min-w-52" value={filtros.estado} onChange={(e) => handleFiltroChange('estado', e.target.value)} disabled={loading}>
            <option value="TODOS">Todos</option>
            <option value="BORRADOR">Borrador</option>
            <option value="EMITIDO">Emitido</option>
            <option value="ANULADO">Anulado</option>
          </select>
        </label>
      </div>

      {error && (
        <Alert tipo="error">{error}</Alert>
      )}

      <section className="fg-panel">
        <h2 className="faregas-titulo-seccion">Operaciones recientes</h2>

        <div className="flex-1 overflow-x-auto">
          <table className="fg-rejilla hidden min-w-[62rem] w-full md:table">
            <thead>
              <tr>
                {['N° certificado', 'Fecha de emisión', 'Placa', 'Propietario', 'Facturado a', 'Tipo de certificado', 'Estado comprobante', 'Estado certificado', 'Acciones']
                  .map((columna) => <th key={columna} scope="col">{columna}</th>)}
              </tr>
            </thead>

            <tbody>
              {loading && (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-8 text-center text-slate-500 font-medium"
                  >
                    Cargando borradores...
                  </td>
                </tr>
              )}

              {!loading && borradores.length === 0 && (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-8 text-center text-slate-400"
                  >
                    No hay borradores activos o pendientes para esta sede.
                  </td>
                </tr>
              )}

              {!loading &&
                borradores.map((ins) => {
                  const anulacionPendiente = esAnulacionPendiente(ins);
                  const anulacionAceptada = esAnulacionAceptada(ins);
                  const solicitudEstado = ins.solicitudOperacionEstado || null;
                  const solicitudActiva = esSolicitudActivaAnulacion(solicitudEstado);
                  const solicitudCompletada = esSolicitudCompletadaAnulacion(solicitudEstado);
                  const accionesCongeladas = solicitudActiva || anulacionPendiente || anulacionAceptada;
                  const notaCreditoBloquea = notaCreditoBloqueaOperacionesFiscales(ins);
                  const accionesFiscalesCongeladas = accionesCongeladas || notaCreditoBloquea;
                  const certificadoEditable = ins.estado === 'BORRADOR' && !accionesFiscalesCongeladas;
                  const puedeSolicitar = puedeSolicitarAnulacionCertificado(ins, permisos, hoyLima) && !notaCreditoBloquea;
                  const anulacionBloqueadaPorImporte = !ins.reemplazadoPorEsquela && certificadoAnulacionBloqueadaPorImporte(ins)
                    && certificadoEmitidoVisible(ins)
                    && puedeCrearSolicitudAnulacion(permisos);
                  const fechaEvaluacionNotaCredito = resolverFechaEvaluacionNotaCreditoPanel(ins, hoyLima);
                  const puedeCrearNota = puedeCrearNotaCreditoPanel(ins, permisos, fechaEvaluacionNotaCredito) && !notaCreditoBloquea;
                  const motivoAccionFiscal = !puedeCrearNota && !puedeSolicitar
                    ? motivoNotaCreditoNoDisponible(ins, permisos, fechaEvaluacionNotaCredito)
                    : null;
                  const motivoSinAnulacion = solicitudCompletada ? '' : notaCreditoBloquea
                    ? 'Nota de crédito registrada: operaciones fiscales bloqueadas para este comprobante'
                    : accionesCongeladas ? 'Anulación en revisión: las acciones tributarias están bloqueadas'
                      : anulacionBloqueadaPorImporte ? mensajeBloqueoAnulacionCertificado(ins) : '';
                  // Los controles permanecen visibles aunque el resumen todavía no se haya
                  // refrescado. Cada acción vuelve a consultar la facturación completa antes
                  // de abrir/enviar algo, por lo que no debilita la validación tributaria.
                  const puedeVerComprobante = Boolean(ins.enlacePdf);
                  const puedeVerNotaCredito = Boolean(ins.notaCreditoId && ins.notaCreditoPdfDisponible);

                  return (
                    <tr
                      key={ins.id}
                      className="cursor-pointer focus-visible:outline-2 focus-visible:outline-fg-azul"
                      onClick={() => abrirRegistro(ins)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' && event.target === event.currentTarget) {
                          abrirRegistro(ins);
                        }
                      }}
                      tabIndex={0}
                      role="link"
                      aria-label={certificadoEditable ? `Continuar borrador ${ins.id}` : `Consultar registro ${ins.id} en solo lectura`}
                    >
                      <td className="whitespace-nowrap font-bold">
                        {tieneCertificadoDefinitivo(ins) ? (
                          <>
                            {ins.numeroCertificado}
                            {ins.reemplazos?.length ? <span className="block text-[10px] font-medium text-slate-500">Reemplaza al {ins.reemplazos.at(-1)!.numeroAnterior}</span> : null}
                          </>
                        ) : (
                          <>
                            Borrador #{ins.id}
                            {ins.numeroCertificado && <span className="block text-[10px] font-medium text-slate-500">{ins.numeroCertificado}</span>}
                          </>
                        )}
                        <EtiquetasEsquela item={ins} onAbrir={abrirCertificadoRelacionado} />
                      </td>
                      <td title={ins.estado === 'EMITIDO' || ins.estado === 'ANULADO' ? 'Fecha y hora de emisión del certificado' : 'Fecha de creación del registro'}>
                        <FechaPanel item={ins} />
                      </td>
                      <td className="whitespace-nowrap">
                        {normalizarTexto(ins.placa)}
                      </td>
                      <td>
                        <span className="block">
                          {normalizarTexto(ins.propietarioNombre || ins.clienteNombre)}
                        </span>
                        <span className="block text-xs text-slate-500">
                          {formatearDocumento(ins.propietarioTipoDocumento, ins.propietarioDocumento || ins.clienteDocumento)}
                        </span>
                      </td>
                      <td>
                        <span className="block">
                          {normalizarTexto(ins.facturacionNombre)}
                        </span>
                        <span className="block text-xs text-slate-500">
                          {formatearDocumento(ins.facturacionTipoDocumento, ins.facturacionDocumento)}
                        </span>
                      </td>
                      <td>
                        {nombreTipoCertificadoPanel(ins)}
                      </td>

                      <td className="whitespace-nowrap">
                        <BadgeEstado value={estadoComprobantePanel(ins)} base="info" />
                      </td>
                      <td className="whitespace-nowrap" title={detalleAnulacionPanel(ins)}>
                        <BadgeEstado value={estadoCertificadoPanel(ins)} base="aviso" />
                      </td>
                      <td onClick={(event) => event.stopPropagation()}>
                        <div className="fg-acciones">
                          {tieneCertificadoDefinitivo(ins)
                            ? <IconButton accion="ver" title="Ver certificado" onClick={() => abrirRegistro(ins)} />
                            : <SinAccion />}
                          {puedeVerComprobante
                            ? <IconButton accion="documento" disabled={accionEnProceso === ins.id} onClick={() => void verComprobante(ins.id)}
                                title="Ver PDF fiscal original de NubeFact" />
                            : <SinAccion />}
                          {ins.enlacePdfFaregas
                            ? <IconButton accion="descargar" disabled={accionEnProceso === ins.id} onClick={() => void verComprobanteFaregas(ins.id)}
                                title="Descargar PDF comercial FAREGAS" />
                            : <SinAccion />}
                          {!solicitudCompletada && solicitudActiva && ins.solicitudOperacionId ? (
                            <IconButton accion="solicitud" disabled={accionEnProceso === ins.id} onClick={() => abrirSolicitudExistente(ins)}
                              title={`Abrir solicitud: ${etiquetaSolicitudOperacionPanel(ins)}`} />
                          ) : !solicitudCompletada && anulacionPendiente && ins.anulacionId ? (
                            <IconButton accion="actualizar" girando={accionEnProceso === ins.id} disabled={accionEnProceso === ins.id}
                              onClick={() => void consultarAnulacion(ins.id, Number(ins.anulacionId))} title="Consultar estado de anulación" />
                          ) : !solicitudCompletada && puedeSolicitar ? (
                            <IconButton accion="anular" onClick={() => solicitarAnulacionTotal(ins)}
                              title="Solicitar anulación total — requiere autorización de un usuario con permiso para aprobar" />
                          ) : puedeSolicitarInvalidacion(ins, permisos) ? (
                            <IconButton accion="anular" disabled={accionEnProceso === ins.id} onClick={() => void solicitarInvalidacion(ins)}
                              title="Solicitar invalidación del certificado — requiere autorización de otro usuario" />
                          ) : motivoSinAnulacion ? <IconButton accion="anular" disabled title={motivoSinAnulacion} /> : <SinAccion />}
                          {puedeVerNotaCredito && ins.notaCreditoId ? (
                            <IconButton accion="verNotaCredito" disabled={accionEnProceso === ins.id}
                              onClick={() => void verNotaCredito(ins.id, Number(ins.notaCreditoId))}
                              title={`Ver o descargar nota de crédito ${ins.nroNotaCredito || ''}`.trim()} />
                          ) : !solicitudCompletada && puedeCrearNota ? (
                            <IconButton accion="solicitarNotaCredito" disabled={accionEnProceso === ins.id}
                              onClick={() => void abrirNotaCreditoDesdePanel(
                                ins,
                                !certificadoAnulacionBloqueadaPorImporte(ins),
                                certificadoAnulacionBloqueadaPorImporte(ins) ? mensajeBloqueoAnulacionCertificado(ins) : undefined
                              )}
                              title={certificadoAnulacionBloqueadaPorImporte(ins)
                                ? 'Solo corrección: no se pudo determinar el importe final del certificado'
                                : 'Crear nota de crédito'} />
                          ) : tieneCertificadoDefinitivo(ins) && motivoAccionFiscal
                            ? <IconButton accion="solicitarNotaCredito" disabled title={motivoAccionFiscal} /> : <SinAccion />}
                        </div>
                        {solicitudActiva && !solicitudCompletada && <p className="fg-accion-nota">{etiquetaSolicitudOperacionPanel(ins)}</p>}
                        {notaCreditoExiste(ins) && <p className="fg-accion-nota">{etiquetaNotaCreditoPanel(ins)}</p>}
                        {advertenciaNubefactPanel(ins) && <p className="fg-accion-nota" role="note">{advertenciaNubefactPanel(ins)}</p>}
                      </td>
                    </tr>
                  );
                })
              }
            </tbody>
          </table>
          
          {/* Vista Móvil (Tarjetas) */}
          <div className="md:hidden flex flex-col divide-y divide-gray-100">
            {loading && (
              <div className="p-8 text-center text-slate-500 font-medium">Cargando borradores...</div>
            )}
            {!loading && borradores.length === 0 && (
              <div className="p-8 text-center text-slate-400">No hay borradores activos o pendientes para esta sede.</div>
            )}
            {!loading && borradores.map((ins) => {
              const etapa = PASO_PANEL[ins.pasoActual || ''] || 'Datos iniciales';
              const anulacionPendiente = esAnulacionPendiente(ins);
              const anulacionAceptada = esAnulacionAceptada(ins);
              const solicitudEstado = ins.solicitudOperacionEstado || null;
              const solicitudActiva = esSolicitudActivaAnulacion(solicitudEstado);
              const solicitudCompletada = esSolicitudCompletadaAnulacion(solicitudEstado);
              const accionesCongeladas = solicitudActiva || anulacionPendiente || anulacionAceptada;
              const notaCreditoBloquea = notaCreditoBloqueaOperacionesFiscales(ins);
              const accionesFiscalesCongeladas = accionesCongeladas || notaCreditoBloquea;
              const certificadoEditable = ins.estado === 'BORRADOR' && !accionesFiscalesCongeladas;
              const puedeVerComprobante = Boolean(ins.enlacePdf);
              const puedeVerComprobanteFaregas = Boolean(ins.enlacePdfFaregas);
              const puedeVerNotaCredito = Boolean(ins.notaCreditoId && ins.notaCreditoPdfDisponible);
              const fechaEvaluacionNotaCredito = resolverFechaEvaluacionNotaCreditoPanel(ins, hoyLima);
              const puedeCrearNotaCredito = puedeCrearNotaCreditoPanel(ins, permisos, fechaEvaluacionNotaCredito) && !notaCreditoBloquea;
              const puedeSolicitar = puedeSolicitarAnulacionCertificado(ins, permisos, hoyLima);
              const motivoAccionFiscal = !puedeCrearNotaCredito && !puedeSolicitar
                ? motivoNotaCreditoNoDisponible(ins, permisos, fechaEvaluacionNotaCredito)
                : null;
              const anulacionBloqueadaPorImporte = !ins.reemplazadoPorEsquela && certificadoAnulacionBloqueadaPorImporte(ins)
                && certificadoEmitidoVisible(ins)
                && puedeCrearSolicitudAnulacion(permisos);
              return (
                <div
                  key={ins.id}
                  className="cursor-pointer flex flex-col gap-3 bg-white p-4 focus-visible:outline-2 focus-visible:outline-fg-azul"
                  onClick={() => abrirRegistro(ins)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && event.target === event.currentTarget) {
                      abrirRegistro(ins);
                    }
                  }}
                  tabIndex={0}
                  role="link"
                  aria-label={certificadoEditable ? `Continuar borrador ${ins.id}` : `Consultar registro ${ins.id} en solo lectura`}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      {tieneCertificadoDefinitivo(ins) ? (
                         <div className="font-bold text-blue-700">
                           {ins.numeroCertificado}
                           {ins.reemplazos?.length ? <span className="block text-[10px] font-medium text-slate-500">Reemplaza al {ins.reemplazos.at(-1)!.numeroAnterior}</span> : null}
                         </div>
                       ) : (
                         <div className="font-bold text-blue-700">Borrador #{ins.id}</div>
                       )}
                      <EtiquetasEsquela item={ins} onAbrir={abrirCertificadoRelacionado} />
                      {!tieneCertificadoDefinitivo(ins) && ins.numeroCertificado && <div className="text-xs text-slate-600">{ins.numeroCertificado}</div>}
                      <div className="text-xs text-slate-500">
                        {ins.estado === 'EMITIDO' || (ins.estado === 'ANULADO' && ins.fechaHoraEmision)
                          ? (ins.fechaHoraEmision ? formatearFechaHoraLima(ins.fechaHoraEmision) : (ins.fechaEmision || '-'))
                          : formatearFecha(ins.fechaCreacion)}
                      </div>
                    </div>
                    <BadgeEstado value={estadoCertificadoPanel(ins)} />
                    {notaCreditoExiste(ins) && (
                      <BadgeEstado value={etiquetaNotaCreditoPanel(ins)} />
                    )}
                  </div>

                  {anulacionPendiente && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800">
                      Pendiente de revisión · las acciones tributarias están congeladas.
                    </div>
                  )}
                  {notaCreditoBloquea && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800">
                      {etiquetaNotaCreditoPanel(ins)} · operaciones fiscales bloqueadas.
                    </div>
                  )}
                  
                  {advertenciaNubefactPanel(ins) && (
                    <div role="note" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">{advertenciaNubefactPanel(ins)}</div>
                  )}
                  {puedeSolicitarInvalidacion(ins, permisos) && (
                    <div onClick={(event) => event.stopPropagation()}>
                      <IconButton accion="anular" title="Solicitar invalidación" disabled={accionEnProceso === ins.id}
                        onClick={() => void solicitarInvalidacion(ins)}>Solicitar invalidación</IconButton>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <span className="block text-[10px] font-semibold text-slate-500">Placa</span>
                      <span className="font-bold text-slate-800">{normalizarTexto(ins.placa)}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-semibold text-slate-500">Etapa</span>
                      <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 text-[10px] font-bold tracking-wide text-amber-700">{etapa}</span>
                    </div>
                    <div className="col-span-2 flex items-center justify-between rounded-md bg-slate-50 p-2">
                      <span className="text-[10px] font-semibold text-slate-500">Estado del comprobante</span>
                      <BadgeEstado value={estadoComprobantePanel(ins)} />
                    </div>
                    <div className="col-span-2 rounded-md bg-slate-50 p-2">
                      <span className="block text-[10px] font-semibold text-slate-500">Propietario</span>
                      <span className="block text-xs font-semibold text-slate-800">{normalizarTexto(ins.propietarioNombre || ins.clienteNombre)}</span>
                      <span className="block text-[11px] text-slate-600">{formatearDocumento(ins.propietarioTipoDocumento, ins.propietarioDocumento || ins.clienteDocumento)}</span>
                    </div>
                    <div className="col-span-2 rounded-md bg-blue-50 p-2">
                      <span className="block text-[10px] font-semibold text-blue-700">Facturado a</span>
                      <span className="block text-xs font-semibold text-slate-800">{normalizarTexto(ins.facturacionNombre)}</span>
                      <span className="block text-[11px] text-slate-600">{formatearDocumento(ins.facturacionTipoDocumento, ins.facturacionDocumento)}</span>
                    </div>
                  </div>

                  {((!certificadoEditable && !solicitudCompletada) || puedeVerComprobante || puedeVerComprobanteFaregas || puedeVerNotaCredito) && (
                    <div className="pt-3 flex flex-wrap gap-2" onClick={(event) => event.stopPropagation()}>
                      {!certificadoEditable && !solicitudCompletada && (
                        <IconButton title="Ver historial" accion="historial"
                          onClick={() => abrirRegistro(ins)}
                          className="flex-1">Ver historial</IconButton>
                      )}
                      {puedeVerComprobante && (
                        <IconButton title="PDF NubeFact" accion="documento"
                          disabled={accionEnProceso === ins.id}
                          onClick={() => void verComprobante(ins.id)}
                          className="flex-1">PDF NubeFact</IconButton>
                      )}
                      {puedeVerComprobanteFaregas && (
                        <IconButton title="PDF comercial FAREGAS" accion="documento"
                          disabled={accionEnProceso === ins.id}
                          onClick={() => void verComprobanteFaregas(ins.id)} className="flex-1">PDF comercial FAREGAS</IconButton>
                      )}
                      {puedeVerNotaCredito && ins.notaCreditoId && (
                        <IconButton accion="verNotaCredito"
                          disabled={accionEnProceso === ins.id}
                          onClick={() => void verNotaCredito(ins.id, Number(ins.notaCreditoId))}
                          title="Ver / Descargar nota de crédito"
                          className="flex-1">Nota de crédito</IconButton>
                      )}
                    </div>
                  )}
                  {!solicitudCompletada && (puedeSolicitarNotaCreditoPanel(ins) || puedeCrearNotaCredito || accionesCongeladas || puedeSolicitar || motivoAccionFiscal || (anulacionBloqueadaPorImporte && !solicitudActiva)) && (
                    <div className="flex flex-wrap gap-2" onClick={(event) => event.stopPropagation()}>
                      {anulacionPendiente && ins.anulacionId && (
                        <IconButton title="Consultar anulación" accion="actualizar" girando={accionEnProceso === ins.id}
                          disabled={accionEnProceso === ins.id}
                          onClick={() => void consultarAnulacion(ins.id, Number(ins.anulacionId))}
                          className="flex-1">Consultar anulación</IconButton>
                      )}
                      {puedeSolicitarNotaCreditoPanel(ins) && <IconButton title="Solicitar nota de crédito" accion="solicitarNotaCredito" onClick={() => setNotaSolicitadaId(ins.id)} className="flex-1">Solicitar nota de crédito</IconButton>}
                      {puedeCrearNotaCredito && (
                        <IconButton title="Nota de Crédito" accion="solicitarNotaCredito"
                          disabled={accionEnProceso === ins.id}
                          onClick={() => void abrirNotaCreditoDesdePanel(
                                ins,
                                !certificadoAnulacionBloqueadaPorImporte(ins),
                                certificadoAnulacionBloqueadaPorImporte(ins)
                                  ? mensajeBloqueoAnulacionCertificado(ins)
                                  : undefined
                              )}
                          className="flex-1">Nota de Crédito</IconButton>
                      )}
                      {anulacionBloqueadaPorImporte && !solicitudActiva && (
                        <button
                          type="button"
                          disabled
                          title={mensajeBloqueoAnulacionCertificado(ins)}
                          className="flex-1 rounded-md border border-slate-200 bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-400"
                        >{ins.anulacionImporteNoDeterminable === true ? 'Anulación no disponible' : 'Anulación no disponible · S/ 0.00'}</button>
                      )}
                      {puedeSolicitar && (
                        <IconButton accion="anular"
                          onClick={() => solicitarAnulacionTotal(ins)}
                          title="Solicitar anulación total — requiere autorización de un usuario con permiso para aprobar"
                          className="flex-1">Solicitar anulación total</IconButton>
                      )}
                      {solicitudActiva && ins.solicitudOperacionId && (
                        <IconButton title="Abrir la solicitud" accion="solicitud"
                          disabled={accionEnProceso === ins.id}
                          onClick={() => abrirSolicitudExistente(ins)}
                          className="flex-1">{etiquetaSolicitudOperacionPanel(ins)}</IconButton>
                      )}
                      {!solicitudActiva && accionesCongeladas && !solicitudCompletada && (
                        <button type="button" disabled className="flex-1 rounded-md border border-slate-200 bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-400">
                          Acciones congeladas
                        </button>
                      )}
                      {motivoAccionFiscal && <p className="w-full text-xs text-slate-500">{motivoAccionFiscal}</p>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <Paginacion resumen={{ page, limit: pageSize, total, totalPages: totalPages || 1 }} deshabilitado={loading}
          onCambioPagina={(destino) => { setPage(destino); void cargarInspecciones(destino, pageSize); }} />
      </section>

      {mostrarDuplicado && <DuplicadoCertificadoModal onClose={() => { setMostrarDuplicado(false); void cargarInspecciones(page, pageSize); }} />}
      <SolicitudOperacionModal
        abierto={certificadoSolicitudId !== null}
        certificadoId={certificadoSolicitudId}
        solicitudId={solicitudSolicitadaId}
        tipoSolicitudInicial={solicitudNotaCreditoMotivo ? 'EMITIR_NOTA_CREDITO' : 'ANULAR_AMBOS'}
        motivoNotaCredito={solicitudNotaCreditoMotivo}
        motivoNotaCreditoItemIndice={solicitudNotaCreditoItemIndice}
        motivoNotaCreditoDescripcion={solicitudNotaCreditoDescripcion}
        onCerrar={() => { setCertificadoSolicitudId(null); setSolicitudSolicitadaId(null); setSolicitudNotaCreditoMotivo(null); setSolicitudNotaCreditoItemIndice(null); setSolicitudNotaCreditoDescripcion(''); }}
        onCreada={() => { void cargarInspecciones(page, pageSize); }}
      />
      {notaSolicitadaId !== null && <SolicitudNotaCreditoModal key={notaSolicitadaId} certificadoId={notaSolicitadaId} onCerrar={() => setNotaSolicitadaId(null)} onCreada={() => { void cargarInspecciones(page, pageSize); }} />}
      <NotaCreditoModal
        abierto={notaCreditoModal !== null}
        certificadoId={notaCreditoModal?.certificadoId || null}
        permitirMotivosAnulacion={notaCreditoModal?.permitirMotivosAnulacion}
        motivoBloqueoAnulacion={notaCreditoModal?.motivoBloqueoNota}
        soloLecturaFechaSimulada={notaCreditoModal?.soloLecturaFechaSimulada}
        onCerrar={() => setNotaCreditoModal(null)}
        onProcesada={() => cargarInspecciones(page, pageSize)}
        onSolicitarAutorizacion={notaCreditoModal?.soloLecturaFechaSimulada ? undefined : (motivoCodigo, itemIndice, descripcionCorregida) => {
          const certificadoId = notaCreditoModal?.certificadoId || null;
          setNotaCreditoModal(null);
          setSolicitudSolicitadaId(null);
          setSolicitudNotaCreditoMotivo(motivoCodigo);
          setSolicitudNotaCreditoItemIndice(itemIndice ?? null);
          setSolicitudNotaCreditoDescripcion(descripcionCorregida ?? '');
          setCertificadoSolicitudId(certificadoId);
        }}
      />
    </div>
  );
}
