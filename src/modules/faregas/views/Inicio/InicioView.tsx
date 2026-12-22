import { FaregasTitle } from '@/modules/faregas/components/FaregasTypography';
import { useEffect, useMemo, useRef, useState } from 'react';
import { faregasCertificadosApi } from '../../services/faregas-certificados.api';

import { useNavigate, useOutletContext } from 'react-router-dom';
import type { MainLayoutContext } from '../Dashboard/MainLayout';
import type { FacturacionFaregas } from '../../types/faregas-api';
import Swal from 'sweetalert2';
import { FileText, FileEdit, Eye, Ban, RefreshCw, ClipboardX } from 'lucide-react';
import { nombreTipoCertificadoPanel } from './tipo-certificado-panel';
import { abrirPdfFaregas, abrirPdfNotaCreditoNubefact, abrirPdfNubefact } from '../../services/faregas-comprobante-visor.service';
import { AvisoNumeroConsultado } from '../components/AvisoReemplazos';
import type { ReemplazoCertificado } from '../../services/faregas-rectificaciones.api';
import { DuplicadoCertificadoModal } from './DuplicadoCertificadoModal';
import { SolicitudOperacionModal } from './SolicitudOperacionModal';
import { NotaCreditoModal } from './NotaCreditoModal';
import { SolicitudNotaCreditoModal } from './SolicitudNotaCreditoModal';
import {
  estadoCertificadoPanel,
  estadoComprobantePanel,
} from '../../utils/documentos-electronicos';
import { fechaFiscalEsAnteriorALima, fechaFiscalEsHoyLima, milisegundosHastaMedianocheLima, obtenerFechaHoyLima, parsearFechaFiscal } from '../../utils/fecha-fiscal-dia';
import { resolverFechaEvaluacionNotaCreditoPanel, usaFechaSimuladaNotaCreditoDG41000444 } from './nota-credito-simulacion';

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
  solicitudOperacionId?: number | null;
  solicitudOperacionEstado?: string | null;
  solicitudOperacionTipo?: string | null;
  solicitudOperacionMotivo?: string | null;
  solicitudOperacionResultadoFiscal?: Record<string, unknown> | null;
  notaCreditoId?: number | null;
  estadoNotaCredito?: string | null;
  nroNotaCredito?: string | null;
  notaCreditoPdfDisponible?: boolean | null;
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

const obtenerClaseBadge = (valor?: string | null): string => {

  const estado = normalizarTexto(valor).toUpperCase();

  if (
    estado.includes('FINALIZADO') ||
    estado.includes('APROBADO') ||
    estado.includes('VIGENTE')
  ) {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }

  if (
    estado.includes('ANULADO') ||
    estado.includes('DESAPROBADO') ||
    estado.includes('VENCIDO') ||
    estado.includes('INACTIVO')
  ) {
    return 'bg-red-50 text-red-700 border-red-200';
  }

  if (
    estado.includes('PROCESO') ||
    estado.includes('PENDIENTE') ||
    estado.includes('NUEVO')
  ) {
    return 'bg-amber-50 text-amber-700 border-amber-200';
  }

  return 'bg-slate-50 text-slate-700 border-slate-200';
};

function BadgeEstado({ value }: { value?: string | null }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold capitalize tracking-wide ${obtenerClaseBadge(
        value
      )}`}
    >
      {normalizarTexto(value)?.toLowerCase()}
    </span>
  );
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
    case 'ACEPTADA': return 'Nota de Crédito Aceptada';
    case 'RECHAZADA': return 'Nota de Crédito Rechazada';
    case 'ERROR': return 'Nota de Crédito Error';
    case 'INCERTA': return 'Nota de Crédito Estado Incierto';
    default: return 'Sin Nota de Crédito';
  }
};

export const claseEstadoNotaCredito = (estado?: string | null): string => {
  const estadoUpper = String(estado || '').trim().toUpperCase();
  if (estadoUpper === 'ACEPTADA') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (estadoUpper === 'RECHAZADA' || estadoUpper === 'ERROR') return 'bg-red-50 text-red-700 border-red-200';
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
  const tienePermisoNotaCredito = permisos.includes('FAREGAS_NOTA_CREDITO');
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

  const irPaginaAnterior = () => {
    if (page <= 1) return;

    const nuevaPagina = page - 1;
    setPage(nuevaPagina);
    cargarInspecciones(nuevaPagina, pageSize);
  };

  const irPaginaSiguiente = () => {
    if (page >= totalPages) return;

    const nuevaPagina = page + 1;
    setPage(nuevaPagina);
    cargarInspecciones(nuevaPagina, pageSize);
  };

  const registroInicio =
    total === 0 ? 0 : (page - 1) * pageSize + 1;

  const registroFin = Math.min(page * pageSize, total);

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
        confirmButtonColor: '#052A79',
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
        confirmButtonColor: '#052A79',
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
        confirmButtonColor: '#052A79',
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
      <div>
        <FaregasTitle className="text-gray-800">Panel principal de operación</FaregasTitle>
        <p className="text-sm text-gray-500">Nuevos registros de certificados</p>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <input
            type="text"
            value={filtros.busqueda}
            onChange={(e) => handleFiltroChange('busqueda', e.target.value)}
            placeholder="Buscar por placa, N° de certificado, propietario o cliente facturado"
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#052A79] md:col-span-2"
          />
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-gray-500">Desde</span>
            <input
              type="date"
              value={filtros.fechaDesde}
              max={filtros.fechaHasta || undefined}
              onChange={(e) => handleFiltroChange('fechaDesde', e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#052A79]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-gray-500">Hasta</span>
            <input
              type="date"
              value={filtros.fechaHasta}
              min={filtros.fechaDesde || undefined}
              onChange={(e) => handleFiltroChange('fechaHasta', e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#052A79]"
            />
          </label>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <button
              type="button"
              onClick={aplicarFiltros}
              disabled={loading || !puedeConsultar}
              className="rounded-lg bg-[#052A79] px-6 py-2 text-sm font-semibold text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Buscar
            </button>
            <button
              type="button"
              onClick={limpiarFiltros}
              disabled={loading}
              className="rounded-lg border border-gray-300 bg-white px-6 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              Limpiar
            </button>
          </div>
        </div>
      </div>

      <AvisoNumeroConsultado busqueda={filtros.busqueda} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 lg:gap-4">
        <div className="flex flex-col justify-center rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-gray-500">
            Total registros
          </p>
          <p className="text-lg font-bold text-gray-800">{total}</p>
        </div>

        <div className="flex flex-col justify-center rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-gray-500">
            Página actual
          </p>
          <p className="text-lg font-bold text-gray-800">
            {page} / {totalPages || 1}
          </p>
        </div>

        <div className="flex flex-col justify-center rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-gray-500">
            Mostrando
          </p>
          <p className="text-lg font-bold text-gray-800">
            {registroInicio}-{registroFin}
          </p>
        </div>

        <div className="flex flex-col justify-center rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <p className="mb-1 text-xs font-semibold text-gray-500">
            Registros por página
          </p>
          <select
            value={pageSize}
            onChange={(e) => cambiarPageSize(Number(e.target.value))}
            disabled={loading}
            className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-semibold text-gray-700 outline-none focus:border-[#052A79]"
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
          </select>
        </div>

        <div className="col-span-2 flex flex-col justify-center rounded-xl border border-gray-200 bg-white p-4 shadow-sm lg:col-span-1">
          <p className="mb-1 text-xs font-semibold text-gray-500">
            Estado de Certificado
          </p>
          <select
            value={filtros.estado}
            onChange={(e) => handleFiltroChange('estado', e.target.value)}
            disabled={loading}
            className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-semibold text-gray-700 outline-none focus:border-[#052A79]"
          >
            <option value="TODOS">Todos los estados</option>
            <option value="BORRADOR">Borrador</option>
            <option value="EMITIDO">Emitido</option>
            <option value="ANULADO">Anulado</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600 shadow-sm">
          {error}
        </div>
      )}

      <div className="flex flex-col rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="fg-encabezado flex items-center justify-between gap-3 border-b border-gray-200 px-4 py-3">
          <h2 className="faregas-titulo-seccion text-gray-700">Operaciones recientes</h2>
          <div className="flex flex-wrap justify-end gap-2">
            {puedeVerSolicitudes && (
              <button
                type="button"
                onClick={() => navigate('/faregas/auditoria/solicitudes')}
                className="rounded-lg border border-blue-300 bg-blue-50 px-4 py-2 text-sm font-semibold text-[#052A79] hover:bg-blue-100"
              >
                Solicitudes para revisión
              </button>
            )}
            <button
              type="button"
              onClick={() => setMostrarDuplicado(true)}
              className="rounded-lg border border-amber-500 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-800 hover:bg-amber-100"
            >
              + Nuevo Duplicado
            </button>
            <button
              type="button"
              onClick={() => navigate('/faregas/certificados/nuevo')}
              className="rounded-lg bg-[#052A79] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-900"
            >
              + Nuevo Certificado
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-x-auto">
          <table className="hidden md:table min-w-[1400px] w-full border-collapse text-sm">
            <thead className="bg-gray-50 text-xs font-semibold capitalize text-gray-500">
              <tr>
                <th className="px-4 py-3 text-left">
                  N° Certificado
                </th>
                <th className="px-4 py-3 text-left">
                  Fecha de emisión / creación
                </th>
                <th className="px-4 py-3 text-left">
                  Placa
                </th>
                <th className="px-4 py-3 text-left">
                  Propietario
                </th>
                <th className="px-4 py-3 text-left">
                  Facturado a
                </th>
                <th className="px-4 py-3 text-left">
                  Tipo de Certificado
                </th>
                <th className="px-4 py-3 text-left">
                  Estado comprobante
                </th>
                <th className="px-4 py-3 text-left">
                  Estado certificado
                </th>
                <th className="px-4 py-3 text-center">
                  Acción
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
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
                  // Los controles permanecen visibles aunque el resumen todavía no se haya
                  // refrescado. Cada acción vuelve a consultar la facturación completa antes
                  // de abrir/enviar algo, por lo que no debilita la validación tributaria.
                  const puedeVerComprobante = Boolean(ins.enlacePdf);
                  const puedeVerNotaCredito = Boolean(ins.notaCreditoId && ins.notaCreditoPdfDisponible);

                  return (
                    <tr
                      key={ins.id}
                      className="cursor-pointer text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#052A79]"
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
                      <td className={`px-4 py-3 font-semibold whitespace-nowrap text-blue-700`}>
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
                      <td className="px-4 py-3 whitespace-nowrap text-slate-500" title={ins.estado === 'EMITIDO' ? 'Fecha y hora de emisión del certificado' : 'Fecha de creación del registro'}>
                        {ins.estado === 'EMITIDO' ? (
                          ins.fechaHoraEmision ? (
                            formatearFechaHoraLima(ins.fechaHoraEmision)
                          ) : ins.fechaEmision ? (
                            <span>
                              {ins.fechaEmision}
                              <span className="block text-[11px] text-slate-400">Hora sin registro</span>
                            </span>
                          ) : (
                            '-'
                          )
                        ) : (
                          <span>
                            {formatearFecha(ins.fechaCreacion)}
                            <span className="block text-[11px] text-slate-400">Creación</span>
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-bold whitespace-nowrap">
                        {normalizarTexto(ins.placa)}
                      </td>
                      <td className="px-4 py-3 min-w-[220px]">
                        <span className="block font-semibold text-slate-800">
                          {normalizarTexto(ins.propietarioNombre || ins.clienteNombre)}
                        </span>
                        <span className="block text-xs text-slate-500">
                          {formatearDocumento(ins.propietarioTipoDocumento, ins.propietarioDocumento || ins.clienteDocumento)}
                        </span>
                      </td>
                      <td className="px-4 py-3 min-w-[240px]">
                        <span className="block font-semibold text-slate-800">
                          {normalizarTexto(ins.facturacionNombre)}
                        </span>
                        <span className="block text-xs text-slate-500">
                          {formatearDocumento(ins.facturacionTipoDocumento, ins.facturacionDocumento)}
                        </span>
                      </td>
                      <td className="px-4 py-3 min-w-[180px]">
                        {nombreTipoCertificadoPanel(ins)}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <BadgeEstado value={estadoComprobantePanel(ins)} />
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <BadgeEstado value={estadoCertificadoPanel(ins)} />
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-center align-middle" onClick={(event) => event.stopPropagation()}>
                        <div className="flex h-full flex-wrap items-center justify-center gap-1.5">
                          {notaCreditoExiste(ins) && (
                            <BadgeEstado value={ins.estadoNotaCredito} />
                          )}
                          {notaCreditoBloquea && (
                            <button
                              type="button"
                              disabled
                              title="Nota de crédito registrada: operaciones fiscales bloqueadas para este comprobante"
                              className="rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1.5 text-slate-400"
                            ><Ban size={16} /></button>
                          )}
                          {puedeVerComprobante && (
                            <button
                              type="button"
                              disabled={accionEnProceso === ins.id}
                              onClick={() => void verComprobante(ins.id)}
                              title="Ver PDF fiscal original de NubeFact"
                              aria-label="Ver PDF fiscal original de NubeFact"
                              className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[#052A79] hover:bg-blue-100 disabled:opacity-50"
                            ><FileText size={16} /></button>
                          )}
                          {puedeVerNotaCredito && ins.notaCreditoId && (
                            <button
                              type="button"
                              disabled={accionEnProceso === ins.id}
                              onClick={() => void verNotaCredito(ins.id, Number(ins.notaCreditoId))}
                              title="Ver / Descargar nota de crédito"
                              aria-label={`Ver / Descargar nota de crédito ${ins.nroNotaCredito || ''}`.trim()}
                              className="rounded-md border border-orange-300 bg-orange-50 px-2.5 py-1.5 text-orange-700 hover:bg-orange-100 disabled:opacity-50"
                            ><FileText size={16} /></button>
                          )}
                          {!solicitudCompletada && anulacionPendiente && ins.anulacionId && (
                            <button
                              type="button"
                              disabled={accionEnProceso === ins.id}
                              onClick={() => void consultarAnulacion(ins.id, Number(ins.anulacionId))}
                              title="Consultar estado de anulación"
                              className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-amber-700 hover:bg-amber-100 disabled:opacity-50"
                            ><RefreshCw size={16} className={accionEnProceso === ins.id ? 'animate-spin' : ''} /></button>
                          )}
                          {!solicitudCompletada && accionesCongeladas && !solicitudActiva && (
                            <button
                              type="button"
                              disabled
                              title="Anulación en revisión: las acciones tributarias están bloqueadas"
                              className="rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1.5 text-slate-400"
                            ><Ban size={16} /></button>
                          )}
                          {!solicitudCompletada && puedeCrearNota && (
                            <button
                              type="button"
                              disabled={accionEnProceso === ins.id}
                              onClick={() => void abrirNotaCreditoDesdePanel(
                                ins,
                                !certificadoAnulacionBloqueadaPorImporte(ins),
                                certificadoAnulacionBloqueadaPorImporte(ins)
                                  ? mensajeBloqueoAnulacionCertificado(ins)
                                  : undefined
                              )}
                              title={certificadoAnulacionBloqueadaPorImporte(ins)
                                ? 'Solo corrección: no se pudo determinar el importe final del certificado'
                                : 'Crear nota de crédito'}
                              className="rounded-md border border-violet-200 bg-violet-50 px-2.5 py-1.5 text-[#052A79] hover:bg-violet-100 disabled:opacity-50"
                            ><FileEdit size={16} /></button>
                          )}
                          {!solicitudCompletada && !solicitudActiva && anulacionBloqueadaPorImporte && (
                            <button
                              type="button"
                              disabled
                              title={mensajeBloqueoAnulacionCertificado(ins)}
                              className="rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1.5 text-slate-400"
                            ><Ban size={16} /></button>
                          )}
                          {!solicitudCompletada && puedeSolicitar && (
                            <button
                              type="button"
                              onClick={() => solicitarAnulacionTotal(ins)}
                              title="Solicitar anulación total — requiere autorización de un usuario con permiso para aprobar"
                              className="rounded-md border border-red-300 bg-red-50 px-2.5 py-1.5 text-red-700 hover:bg-red-100"
                            ><ClipboardX size={16} /></button>
                          )}
                          {!solicitudCompletada && solicitudActiva && ins.solicitudOperacionId && (
                            <button
                              type="button"
                              disabled={accionEnProceso === ins.id}
                              onClick={() => abrirSolicitudExistente(ins)}
                              title="Abrir solicitud de anulación existente"
                              className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-700 hover:bg-amber-100 disabled:opacity-50"
                            >
                              <ClipboardX size={16} />
                              {etiquetaSolicitudOperacionPanel(ins)}
                            </button>
                          )}
                          {!solicitudCompletada && accionesCongeladas && tienePermisoNotaCredito && !certificadoImporteFinalCero(ins) && (
                            <button
                              type="button"
                              disabled
                              title="No se puede crear una nota mientras la anulación esté activa"
                              className="rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1.5 text-slate-400"
                            ><FileEdit size={16} /></button>
                          )}
                        </div>
                        {motivoAccionFiscal && <p className="mt-1 max-w-[220px] whitespace-normal text-left text-[10px] text-slate-500">{motivoAccionFiscal}</p>}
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
                  className="cursor-pointer flex flex-col gap-3 bg-white p-4 focus-visible:outline-2 focus-visible:outline-[#052A79]"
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
                        {ins.estado === 'EMITIDO'
                          ? (ins.fechaHoraEmision ? formatearFechaHoraLima(ins.fechaHoraEmision) : (ins.fechaEmision || '-'))
                          : formatearFecha(ins.fechaCreacion)}
                      </div>
                    </div>
                    <BadgeEstado value={estadoCertificadoPanel(ins)} />
                    {notaCreditoExiste(ins) && (
                      <BadgeEstado value={ins.estadoNotaCredito} />
                    )}
                  </div>

                  {anulacionPendiente && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800">
                      Pendiente de revisión · las acciones tributarias están congeladas.
                    </div>
                  )}
                  {notaCreditoBloquea && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800">
                      Nota de Crédito {etiquetaEstadoNotaCredito(ins.estadoNotaCredito)} · operaciones fiscales bloqueadas.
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
                        <button
                          type="button"
                          onClick={() => abrirRegistro(ins)}
                          className="flex-1 flex items-center justify-center gap-1.5 rounded-md border border-blue-300 bg-blue-50 px-3 py-2 text-sm font-semibold text-[#052A79] transition-colors hover:bg-blue-100"
                        >
                          <Eye size={16} /> Ver historial
                        </button>
                      )}
                      {puedeVerComprobante && (
                        <button
                          type="button"
                          disabled={accionEnProceso === ins.id}
                          onClick={() => void verComprobante(ins.id)}
                          className="flex-1 flex items-center justify-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-semibold text-[#052A79] hover:bg-blue-100 disabled:opacity-50"
                        ><FileText size={16} /> PDF NubeFact</button>
                      )}
                      {puedeVerComprobanteFaregas && (
                        <button
                          type="button"
                          disabled={accionEnProceso === ins.id}
                          onClick={() => void verComprobanteFaregas(ins.id)}
                          className="flex-1 flex items-center justify-center gap-1.5 rounded-md border border-cyan-200 bg-cyan-50 px-3 py-2 text-sm font-semibold text-cyan-800 hover:bg-cyan-100 disabled:opacity-50"
                        ><FileText size={16} /> PDF comercial FAREGAS</button>
                      )}
                      {puedeVerNotaCredito && ins.notaCreditoId && (
                        <button
                          type="button"
                          disabled={accionEnProceso === ins.id}
                          onClick={() => void verNotaCredito(ins.id, Number(ins.notaCreditoId))}
                          title="Ver / Descargar nota de crédito"
                          className="flex-1 flex items-center justify-center gap-1.5 rounded-md border border-orange-300 bg-orange-50 px-3 py-2 text-sm font-semibold text-orange-700 hover:bg-orange-100 disabled:opacity-50"
                        ><FileText size={16} /> Nota de crédito</button>
                      )}
                    </div>
                  )}
                  {!solicitudCompletada && (puedeSolicitarNotaCreditoPanel(ins) || puedeCrearNotaCredito || accionesCongeladas || puedeSolicitar || motivoAccionFiscal || (anulacionBloqueadaPorImporte && !solicitudActiva)) && (
                    <div className="flex flex-wrap gap-2" onClick={(event) => event.stopPropagation()}>
                      {anulacionPendiente && ins.anulacionId && (
                        <button
                          type="button"
                          disabled={accionEnProceso === ins.id}
                          onClick={() => void consultarAnulacion(ins.id, Number(ins.anulacionId))}
                          className="flex-1 flex items-center justify-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                        ><RefreshCw size={16} className={accionEnProceso === ins.id ? 'animate-spin' : ''} /> Consultar anulación</button>
                      )}
                      {puedeSolicitarNotaCreditoPanel(ins) && <button type="button" onClick={() => setNotaSolicitadaId(ins.id)} className="rounded-md border border-violet-200 px-3 py-2 text-sm text-violet-800">Solicitar nota de crédito</button>}
                      {puedeCrearNotaCredito && (
                        <button
                          type="button"
                          disabled={accionEnProceso === ins.id}
                          onClick={() => void abrirNotaCreditoDesdePanel(
                                ins,
                                !certificadoAnulacionBloqueadaPorImporte(ins),
                                certificadoAnulacionBloqueadaPorImporte(ins)
                                  ? mensajeBloqueoAnulacionCertificado(ins)
                                  : undefined
                              )}
                          className="flex-1 flex items-center justify-center gap-1.5 rounded-md border border-violet-200 bg-violet-50 px-3 py-2 text-sm font-semibold text-violet-700 hover:bg-violet-100 disabled:opacity-50"
                        ><FileEdit size={16} /> Nota de Crédito</button>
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
                        <button
                          type="button"
                          onClick={() => solicitarAnulacionTotal(ins)}
                          title="Solicitar anulación total — requiere autorización de un usuario con permiso para aprobar"
                          className="flex-1 flex items-center justify-center gap-1.5 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-100"
                        ><ClipboardX size={16} /> Solicitar anulación total</button>
                      )}
                      {solicitudActiva && ins.solicitudOperacionId && (
                        <button
                          type="button"
                          disabled={accionEnProceso === ins.id}
                          onClick={() => abrirSolicitudExistente(ins)}
                          className="flex-1 flex items-center justify-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                        >
                          <ClipboardX size={16} /> {etiquetaSolicitudOperacionPanel(ins)}
                        </button>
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

        <div className="flex flex-col gap-3 border-t border-gray-200 px-4 py-3 text-xs text-gray-500 md:flex-row md:items-center md:justify-between">
          <div>
            Mostrando{' '}
            <span className="font-semibold text-gray-700">
              {registroInicio}
            </span>{' '}
            a{' '}
            <span className="font-semibold text-gray-700">
              {registroFin}
            </span>{' '}
            de{' '}
            <span className="font-semibold text-gray-700">
              {total}
            </span>{' '}
            registros.
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={irPaginaAnterior}
              disabled={loading || page <= 1}
              className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Anterior
            </button>

            <span className="text-[11px] font-semibold text-gray-500">
              Página {page} de {totalPages || 1}
            </span>

            <button
              type="button"
              onClick={irPaginaSiguiente}
              disabled={loading || page >= totalPages}
              className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Siguiente
            </button>
          </div>
        </div>
      </div>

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
