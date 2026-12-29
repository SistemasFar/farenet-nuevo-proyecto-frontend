import type { ServicioOriginalEsquela } from './faregas-esquela.api';
import { faregasFetch } from './faregas-http-client';

export type TipoSolicitudOperacion =
  | 'ANULAR_CERTIFICADO'
  | 'ANULAR_COMPROBANTE'
  | 'ANULAR_AMBOS'
  | 'EMITIR_NOTA_CREDITO'
  | 'RECTIFICAR_CERTIFICADO'
  | 'RECTIFICAR_COMPROBANTE'
  | 'RECTIFICAR_AMBOS'
  /** Registro automático (COMPLETADA) creado al emitir una certificación por esquela. No se crea a mano. */
  | 'CERTIFICACION_ESQUELA';

export type EstadoSolicitudOperacion =
  | 'PENDIENTE_APROBACION'
  | 'APROBADA'
  | 'RECHAZADA'
  | 'CANCELADA'
  | 'EN_EJECUCION'
  | 'COMPLETADA'
  | 'ERROR'
  | 'REQUIERE_INTERVENCION';

export interface ContextoSolicitudOperacion {
  certificado: {
    id: number;
    numero: string | null;
    tipo: string;
    estado: string | null;
    fechaEmision: string | null;
    placa: string | null;
    importeFinal: number | null;
    monedaImporteFinal: string | null;
    anulacionImporteCero: boolean;
    anulacionImporteNoDeterminable: boolean;
  };
  reemplazadoPorEsquela?: { certificadoId: number; numero: string | null } | null;
  puedeSolicitarAnulacionTotal: boolean;
  motivoBloqueoAnulacion: string | null;
  comprobante: {
    id: number;
    tipo: string;
    numero: string | null;
    estado: string;
    fechaEmision: string | null;
    importeTotal: number | null;
    moneda: string | null;
    tipoDocumentoCliente: string | null;
    numeroDocumentoCliente: string | null;
    nombreRazonSocial: string | null;
    direccionCliente: string | null;
    descripcionServicio: string | null;
    serie: string | null;
    correlativo: number | null;
    proveedor: string | null;
    entorno: string | null;
    aceptadaSunat: boolean | null;
    sunatCodigo: string | null;
    sunatDescripcion: string | null;
  } | null;
  empresa: { key: string; nombre: string };
  planta: { key: string; nombre: string };
  tiposDisponibles: TipoSolicitudOperacion[];
  camposRectificables?: string[];
  camposRectificablesPorTipo?: Partial<Record<TipoSolicitudOperacion, string[]>>;
  datosTecnicosActuales?: Record<string, unknown> | null;
  datosFiscalesActuales?: Record<string, unknown> | null;
  comprobanteRestriccion?: {
    disponible: boolean;
    codigo: string | null;
    motivo: string | null;
  };
}

export interface SolicitudOperacion {
  id: number;
  /** Sólo en CERTIFICACION_ESQUELA. */
  esquela?: EsquelaSolicitud | null;
  tipoOperacion: TipoSolicitudOperacion;
  certificadoId: number | null;
  facturacionId: number | null;
  empresaKey: string;
  empresaNombre: string | null;
  plantaKey: string;
  plantaNombre: string | null;
  usuarioSolicitante: string;
  motivo: string;
  observaciones: string | null;
  estado: EstadoSolicitudOperacion;
  usuarioDecision: string | null;
  fechaSolicitud: string;
  fechaDecision: string | null;
  justificacionDecision: string | null;
  datosOriginalesCertificado: Record<string, unknown> | null;
  datosOriginalesComprobante: Record<string, unknown> | null;
  datosPropuestos: Record<string, unknown> | null;
  fechaEmisionOriginal: string | null;
  resultadoTecnico: Record<string, unknown> | null;
  resultadoFiscal: Record<string, unknown> | null;
  usuarioEjecucion?: string | null;
  fechaEjecucion?: string | null;
  autorizacionAutoejecucion?: boolean;
  detalle?: DetalleSolicitudOperacion;
  version: number;
  numeroCertificado: string | null;
  tipoCertificado: string | null;
  nroComprobante: string | null;
  placa: string | null;
  importeFinal?: number | null;
  monedaImporteFinal?: string | null;
  anulacionImporteCero?: boolean;
  anulacionImporteNoDeterminable?: boolean;
  diferencias?: Array<{
    campo: string;
    valorOriginal: unknown;
    valorPropuesto: unknown;
  }> | null;
  numeroVersion?: number;
}

export type ResultadoResolucionFiscal =
  | 'BAJA_ELEGIBLE'
  | 'NOTA_CREDITO_ELEGIBLE'
  | 'PENDIENTE_VERIFICACION'
  | 'NO_ELEGIBLE'
  | 'YA_ANULADO';

export interface ResolucionFiscalSolicitud {
  resultado: ResultadoResolucionFiscal;
  operacion: 'COMUNICACION_BAJA' | 'NOTA_CREDITO' | 'CONSULTAR' | 'NINGUNA';
  motivo: string;
  tipoComprobante: string | null;
  tipoComprobanteApi: number | null;
  requiereIntervencion: boolean;
  resuelto: boolean;
  siguientePaso?: string | null;
  reintentarMismoRegistro?: boolean;
  plazo: {
    dias: number;
    fechaBase: string | null;
    venceEn: string | null;
    vencido: boolean | null;
    fuente: string | null;
  } | null;
  evidencia: Record<string, unknown>;
}

export interface EstadoFiscalActualSolicitud {
  facturacionId: number;
  comprobante: string | null;
  tipoComprobante: string | null;
  estado: string;
  aceptadaSunat: boolean | null;
  sunatDescripcion: string | null;
  fechaEmision: string | null;
  fechaAceptacion: string | null;
  enlacePdf: string | null;
  enlaceCdr: string | null;
  entorno: string | null;
  pendienteSunat: boolean;
  anulaciones: Array<{
    id: number;
    tipo: string;
    estado: string;
    aceptadaSunat: boolean | null;
    ticketSunat: string | null;
    fechaCreacion: string | null;
  }>;
  notasCredito: Array<{
    id: number;
    tipo: string;
    estado: string;
    nroComprobante: string | null;
    motivoCodigo: string | null;
    importeTotal: number | null;
    fechaCreacion: string | null;
  }>;
}

export interface DetalleSolicitudOperacion {
  estadoAdministrativo: EstadoSolicitudOperacion;
  bloqueoImporte?: {
    codigo: 'CERTIFICADO_REEMPLAZADO_POR_ESQUELA' | 'CERTIFICADO_IMPORTE_CERO_NO_ANULABLE' | 'CERTIFICADO_IMPORTE_FINAL_NO_DETERMINABLE';
    motivo: string;
    importeFinal: number | null;
  } | null;
  estadoFiscalActual: EstadoFiscalActualSolicitud | null;
  resolucionFiscal: ResolucionFiscalSolicitud | null;
  estadoTecnico: Record<string, unknown> | null;
  puedeAprobar: boolean;
  puedeAprobarYEjecutar: boolean;
  esAutoaprobacion: boolean;
  motivoBloqueoAprobacion: string | null;
  ejecucion: {
    puedeEjecutar: boolean;
    esAutoejecucion: boolean;
    permisosFaltantes: string[];
    autoejecucionAutorizada: boolean;
    motivoBloqueo: string | null;
    requiereSincronizacionFiscal: boolean;
  };
}

export interface ResultadoEjecucionAnulacionTotal {
  data: SolicitudOperacion;
  resultadoFiscal: Record<string, unknown> | null;
  resultadoTecnico: Record<string, unknown> | null;
  completada: boolean;
  requiereIntervencion: boolean;
  yaCompletada: boolean;
}

export interface EventoSolicitudOperacion {
  id: number;
  solicitudId: number;
  tipoEvento: string;
  estadoAnterior: EstadoSolicitudOperacion | null;
  estadoPosterior: EstadoSolicitudOperacion;
  usuarioResponsable: string;
  fechaEvento: string;
  comentario: string | null;
  metadatos: Record<string, unknown> | null;
}

export interface FiltrosSolicitudOperacion {
  page?: number;
  pageSize?: number;
  fechaDesde?: string;
  fechaHasta?: string;
  plantaKey?: string;
  tipoOperacion?: TipoSolicitudOperacion | '';
  estado?: EstadoSolicitudOperacion | '';
  usuarioSolicitante?: string;
}

const queryString = (filtros: FiltrosSolicitudOperacion) => {
  const params = new URLSearchParams();
  Object.entries(filtros).forEach(([clave, valor]) => {
    if (valor !== undefined && valor !== null && valor !== '') params.set(clave, String(valor));
  });
  return params.toString();
};

export interface ResultadoAprobarYEjecutar {
  ok: boolean;
  data: SolicitudOperacion;
  aprobada: boolean;
  ejecucionIniciada: boolean;
  ejecucionFallida: boolean;
  codigoError: string | null;
  mensajeError: string | null;
  resultadoFiscal: Record<string, unknown> | null;
  resultadoTecnico: Record<string, unknown> | null;
  completada: boolean;
  requiereIntervencion: boolean;
  yaCompletada: boolean;
}

export const faregasSolicitudesOperacionApi = {
  contextoNotaCredito: async (certificadoId: number): Promise<ContextoSolicitudOperacion> => {
    const response = await faregasFetch(`/solicitudes-operacion/certificados/${certificadoId}/contexto?tipoOperacion=EMITIR_NOTA_CREDITO`);
    return response.data;
  },
  contexto: async (certificadoId: number): Promise<ContextoSolicitudOperacion> => {
    const respuesta = await faregasFetch(`/solicitudes-operacion/certificados/${certificadoId}/contexto`);
    return respuesta.data;
  },
  crear: async (payload: {
    certificadoId: number;
    tipoOperacion: TipoSolicitudOperacion;
    motivo: string;
    observaciones?: string;
    datosPropuestos?: Record<string, unknown>;
    idempotenciaClave: string;
  }): Promise<{ data: SolicitudOperacion; creada: boolean }> => faregasFetch('/solicitudes-operacion', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  listar: async (filtros: FiltrosSolicitudOperacion = {}): Promise<{
    data: SolicitudOperacion[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  }> => faregasFetch(`/solicitudes-operacion?${queryString(filtros)}`),
  obtener: async (id: number): Promise<SolicitudOperacion> => {
    const respuesta = await faregasFetch(`/solicitudes-operacion/${id}`);
    return respuesta.data;
  },
  aprobar: async (
    id: number,
    version: number,
    justificacion?: string,
    confirmarAutoaprobacion = false,
    confirmarAutoejecucion = false,
  ): Promise<SolicitudOperacion> => {
    const respuesta = await faregasFetch(`/solicitudes-operacion/${id}/aprobar`, {
      method: 'POST',
      body: JSON.stringify({
        version,
        justificacion,
        ...(confirmarAutoaprobacion ? { confirmarAutoaprobacion: true } : {}),
        ...(confirmarAutoejecucion ? { confirmarAutoejecucion: true } : {}),
      }),
    });
    return respuesta.data;
  },
  rechazar: async (id: number, version: number, justificacion: string): Promise<SolicitudOperacion> => {
    const respuesta = await faregasFetch(`/solicitudes-operacion/${id}/rechazar`, {
      method: 'POST', body: JSON.stringify({ version, justificacion }),
    });
    return respuesta.data;
  },
  cancelar: async (id: number, version: number, comentario: string): Promise<SolicitudOperacion> => {
    const respuesta = await faregasFetch(`/solicitudes-operacion/${id}/cancelar`, {
      method: 'POST', body: JSON.stringify({ version, comentario }),
    });
    return respuesta.data;
  },
  historial: async (id: number): Promise<EventoSolicitudOperacion[]> => {
    const respuesta = await faregasFetch(`/solicitudes-operacion/${id}/eventos`);
    return respuesta.data;
  },
  ejecutarAnulacionVenta: async (id: number, payload: {
    version: number;
    justificacion?: string;
    confirmarAutoejecucion?: boolean;
  }): Promise<{ data: SolicitudOperacion }> => faregasFetch(`/solicitudes-operacion/${id}/ejecutar-anulacion-venta`, {
    method: 'POST', body: JSON.stringify(payload),
  }),
  ejecutarInvalidacionCertificado: async (id: number, payload: { version: number; justificacion?: string }): Promise<{ data: SolicitudOperacion }> => (
    faregasFetch(`/solicitudes-operacion/${id}/ejecutar-invalidacion-certificado`, { method: 'POST', body: JSON.stringify(payload) })
  ),
  ejecutarAnulacionTotal: async (
    id: number,
    payload: {
      version: number;
      justificacion?: string;
      confirmarAutoejecucion?: boolean;
      idempotenciaClave?: string;
      soloSincronizar?: boolean;
    },
  ): Promise<ResultadoEjecucionAnulacionTotal> => faregasFetch(
    `/solicitudes-operacion/${id}/ejecutar-anulacion-total`,
    { method: 'POST', body: JSON.stringify(payload) },
  ),
  sincronizarAnulacionTotal: async (
    id: number,
    version: number,
  ): Promise<ResultadoEjecucionAnulacionTotal> => faregasFetch(
    `/solicitudes-operacion/${id}/ejecutar-anulacion-total`,
    { method: 'POST', body: JSON.stringify({ version, soloSincronizar: true }) },
  ),
  aprobarYEjecutarAnulacionTotal: async (
    id: number,
    payload: {
      version: number;
      justificacion?: string;
      confirmarAutoaprobacion?: boolean;
      confirmarAutoejecucion?: boolean;
      idempotenciaClave?: string;
    },
  ): Promise<ResultadoAprobarYEjecutar> => faregasFetch(
    `/solicitudes-operacion/${id}/aprobar-y-ejecutar-anulacion-total`,
    { method: 'POST', body: JSON.stringify(payload) },
  ),
};

export const etiquetaEstadoSolicitud = (estado: EstadoSolicitudOperacion) => ({
  PENDIENTE_APROBACION: 'Pendiente de aprobación',
  APROBADA: 'Aprobada — pendiente de ejecución',
  RECHAZADA: 'Rechazada',
  CANCELADA: 'Cancelada',
  EN_EJECUCION: 'En ejecución',
  COMPLETADA: 'Completada',
  ERROR: 'Error',
  REQUIERE_INTERVENCION: 'Requiere intervención',
}[estado] || estado);

export const etiquetaEstadoSolicitudDetallado = (solicitud: SolicitudOperacion) => {
  const fiscal = String(solicitud.resultadoFiscal?.estado || '').trim().toUpperCase();
  if (solicitud.tipoOperacion === 'EMITIR_NOTA_CREDITO') {
    const etiquetasNota: Record<string, string> = {
      AUTORIZADA_EN_COLA: 'Nota autorizada — en cola',
      ESPERANDO_COMPROBANTE: 'Esperando confirmación fiscal del comprobante original',
      EMITIENDO: 'Nota en emisión',
      PENDIENTE: 'Nota pendiente de SUNAT',
      PENDIENTE_SUNAT: 'Nota pendiente de SUNAT',
      ACEPTADO: 'Nota aceptada',
      ACEPTADA: 'Nota aceptada',
      RECHAZADO: 'Nota rechazada',
      RECHAZADA: 'Nota rechazada',
      BLOQUEADA: 'Emisión bloqueada',
      RESULTADO_INCIERTO: 'Resultado incierto — pendiente de consulta',
      ERROR: 'Error al emitir la nota',
    };
    if (etiquetasNota[fiscal]) return etiquetasNota[fiscal];
  }
  if (solicitud.tipoOperacion === 'ANULAR_AMBOS') {
    if (solicitud.estado === 'EN_EJECUCION' && [
      'PENDIENTE', 'PENDIENTE_SUNAT', 'EN_TRAMITE', 'BAJA_FISCAL_PENDIENTE',
    ].includes(fiscal)) return 'Baja fiscal pendiente de confirmación';
    if (solicitud.estado === 'ERROR' && ['RECHAZADO', 'BAJA_RECHAZADA'].includes(fiscal)) {
      return 'Baja rechazada';
    }
    if (solicitud.estado === 'COMPLETADA') return 'Anulación completada';
  }
  return etiquetaEstadoSolicitud(solicitud.estado);
};

export const etiquetaTipoSolicitud = (tipo: TipoSolicitudOperacion) => ({
  ANULAR_CERTIFICADO: 'Anular certificado',
  ANULAR_COMPROBANTE: 'Anular comprobante',
  ANULAR_AMBOS: 'Anular certificado y comprobante',
  EMITIR_NOTA_CREDITO: 'Autorizar nota de crédito',
  RECTIFICAR_CERTIFICADO: 'Rectificar certificado',
  RECTIFICAR_COMPROBANTE: 'Rectificar comprobante',
  RECTIFICAR_AMBOS: 'Rectificar certificado y comprobante',
  CERTIFICACION_ESQUELA: 'Certificación por esquela',
}[tipo] || tipo);

export interface DocumentoEsquelaSolicitud {
  id: number;
  nombre: string;
  extension: string;
  tamano: number;
  sha256: string;
  subidoEn: string;
  usuario: string;
  vigente: boolean;
}

export interface EsquelaSolicitud {
  certificadoNuevoId: number | null;
  certificadoNuevo: string | null;
  origenCertificadoId: number | null;
  certificadoAnterior: string | null;
  operacionOriginal: number | null;
  tipoOrigen: string | null;
  estadoRelacion: string | null;
  comprobanteOriginal: string | null;
  facturacionOriginalId: number | null;
  importeOriginal: number | null;
  importeNuevoCobro: 0;
  resultadoAnterior: string | null;
  motivo?: string;
  estado?: string;
  chip?: { id: number; numeroChip: string } | null;
  puedeDescargarDocumentos?: boolean;
  puedeVerHistorial?: boolean;
  documentos?: DocumentoEsquelaSolicitud[];
  documentosRegistrados?: number;
  /** Número de operación de esquela asignado automáticamente (ESQ-000001). */
  numeroOperacion?: string | null;
  placa?: string | null;
  sede?: string | null;
  raizCertificadoId?: number | null;
  resultadoInspeccion?: string | null;
  resultadoObservacion?: string | null;
  fechaCierre?: string | null;
  usuarioCierre?: string | null;
  /** Certificado de la esquela (nuevo o borrador desaprobado): identifica sus documentos asociados. */
  certificadoEsquelaId?: number | null;
  servicioOriginal?: ServicioOriginalEsquela | null;
  fechaRegistro?: string | null;
  usuarioRegistro?: string | null;
}

export const etiquetaEstadoFiscal = (estado: string | null | undefined) => ({
  ACEPTADO: 'Aceptado por SUNAT',
  BAJA_ACEPTADA: 'Baja confirmada',
  BAJA_FISCAL_PENDIENTE: 'Baja fiscal pendiente de confirmación',
  BAJA_RECHAZADA: 'Baja rechazada',
  PENDIENTE: 'Pendiente de envío',
  PENDIENTE_SUNAT: 'Pendiente de SUNAT',
  EN_TRAMITE: 'En trámite',
  RECHAZADO: 'Rechazado por SUNAT',
  ANULADO: 'Anulado',
  BORRADOR: 'Borrador (sin emisión)',
  ERROR: 'Error',
  ERROR_DEFINITIVO: 'Error definitivo',
  NO_REQUERIDA: 'No requerida',
  REGULARIZACION_INTERNA: 'Regularización interna',
  REQUIERE_INTERVENCION: 'Requiere intervención',
  ERROR_OPERACION_FISCAL_PREVIA: 'Operación fiscal previa con error',
}[String(estado || '').trim().toUpperCase()] || String(estado || 'Sin información'));

export const etiquetaEstadoTecnico = (estado: string | null | undefined) => ({
  BLOQUEADO_NORMATIVA: 'Bloqueado por normativa',
  BLOQUEADO_POR_FISCAL: 'Bloqueado hasta resolver lo fiscal',
  ANULADO: 'Anulado técnicamente',
  PENDIENTE: 'Pendiente',
  RESUELTO: 'Resuelto',
}[String(estado || '').trim().toUpperCase()] || String(estado || 'Sin información'));

export const etiquetaResultadoFiscal = (resultado: string | null | undefined) => ({
  BAJA_ELEGIBLE: 'Comunicación de baja elegible',
  NOTA_CREDITO_ELEGIBLE: 'Nota de crédito total elegible',
  PENDIENTE_VERIFICACION: 'Pendiente de verificación fiscal',
  NO_ELEGIBLE: 'No elegible',
  YA_ANULADO: 'Ya anulado',
}[String(resultado || '').trim().toUpperCase()] || 'Sin resolución fiscal');

export const etiquetaOperacionFiscal = (operacion: string | null | undefined) => ({
  COMUNICACION_BAJA: 'Comunicación de baja',
  NOTA_CREDITO: 'Nota de crédito total',
  CONSULTAR: 'Consultar estado fiscal',
  NINGUNA: 'Ninguna operación automática',
}[String(operacion || '').trim().toUpperCase()] || String(operacion || 'Sin operación'));
