import { faregasFetch, faregasFetchBlob } from './faregas-http-client';

/** Permisos propios de la certificación por esquela. Ninguno se asigna automáticamente. */
export const PERMISOS_ESQUELA = {
  REGISTRAR: 'FAREGAS_ESQUELA_REGISTRAR',
  EMITIR: 'FAREGAS_ESQUELA_EMITIR',
  DOCUMENTOS: 'FAREGAS_ESQUELA_DOCUMENTOS',
  HISTORIAL: 'FAREGAS_ESQUELA_HISTORIAL',
} as const;

export const EXTENSIONES_ESQUELA = ['pdf', 'doc', 'docx'] as const;
export const TAMANO_MAXIMO_ESQUELA = 10 * 1024 * 1024;

export interface BloqueoEsquela {
  codigo: string;
  mensaje: string;
  certificadoReemplazante?: string;
  certificadoId?: number;
}

/** Servicio y modalidad que la esquela hereda de la operación original (nunca los elige el operador). */
export interface ServicioOriginalEsquela {
  servicioId: number | null;
  servicioCodigo: string | null;
  servicioNombre: string | null;
  categoria: string | null;
  tipoCertificado: string;
  tarifaCodigo: string | null;
  familia: 'GLP' | 'GNV' | 'CONFORMIDAD' | null;
  modalidad: 'INICIAL' | 'ANUAL' | null;
  fuenteModalidad: 'CERTIFICADO_ORIGINAL' | 'SERVICIO_ORIGINAL' | 'NO_APLICA' | null;
}

export interface OrigenEsquela {
  certificadoId: number;
  operacionId: number;
  raizCertificadoId: number;
  tipoOrigen: 'CERTIFICADO_EMITIDO' | 'OPERACION_SIN_CERTIFICADO';
  estado: string;
  numeroCertificado: string | null;
  placa: string | null;
  vehiculo: { placa?: string; marca?: string; modelo?: string; categoria?: string; anio_fabricacion?: string | number } | null;
  propietario: { nombre_razon_social?: string; tipo_documento?: string; nro_documento?: string } | null;
  servicio: string | null;
  categoriaServicio: string | null;
  tipoCertificado: string;
  tarifaCodigo: string;
  servicioOriginal?: ServicioOriginalEsquela | null;
  plantaKey: string;
  sede: string | null;
  fechaOperacion: string | null;
  resultadoAnterior: string;
  chip: { id: number; numeroChip: string; estado: string } | null;
}

export interface ComprobanteEsquela {
  facturacionId: number;
  tipoComprobante: string;
  serie: string | null;
  numero: number | null;
  nroComprobante: string | null;
  clienteFacturado: string | null;
  documentoCliente?: string;
  importeOriginal: number;
  estadoFiscal: string;
  aceptadaSunat?: boolean | null;
  entorno?: string | null;
  fechaDocumento?: string | null;
  anulacion?: string | null;
  notasCreditoAceptadas?: number;
}

export interface PagoEsquela {
  ordenPagoId: number;
  estado: string;
  importeTotal: number;
  importePagado: number;
  saldoPendiente: number;
  formaPago: string | null;
}

export interface BusquedaEsquela {
  elegible: boolean;
  bloqueos: BloqueoEsquela[];
  origen: OrigenEsquela;
  comprobante: ComprobanteEsquela | null;
  pago: PagoEsquela | null;
}

export interface DocumentoEsquela {
  id: number;
  nombre: string;
  extension: string;
  mime: string;
  tamano: number;
  sha256: string;
  subidoEn: string;
  usuario: string;
  vigente: boolean;
}

export interface ResumenEsquela {
  id: number;
  /** Número de operación de esquela asignado automáticamente (ESQ-000001). */
  numeroOperacion?: string;
  certificadoNuevoId?: number;
  certificadoNuevo?: string | null;
  sede?: string | null;
  estado: 'BORRADOR' | 'EMITIDO' | 'DESAPROBADO' | 'ANULADO';
  tipoOrigen: OrigenEsquela['tipoOrigen'];
  origenCertificadoId: number;
  origenNumeroCertificado: string | null;
  raizCertificadoId: number;
  raizNumeroCertificado: string | null;
  placa: string;
  motivo: string;
  resultadoObservacion: string | null;
  chip: { id: number; numeroChip: string } | null;
  comprobante: ComprobanteEsquela;
  importeNuevoCobro: 0;
  servicioOriginal?: ServicioOriginalEsquela | null;
  documento: DocumentoEsquela | null;
  documentos: DocumentoEsquela[];
  fechaCreacion: string;
  fechaCierre: string | null;
}

export interface HistorialEsquela {
  raizCertificadoId: number;
  raizNumeroCertificado: string | null;
  cadena: Array<{
    esquelaId: number;
    estado: ResumenEsquela['estado'];
    tipoOrigen: OrigenEsquela['tipoOrigen'];
    origenCertificadoId: number;
    origenNumero: string | null;
    certificadoId: number;
    numeroCertificado: string | null;
    motivo: string;
    resultadoObservacion: string | null;
    sede: string | null;
    fechaCreacion: string;
    fechaCierre: string | null;
    usuario: string;
  }>;
}

export interface CriterioEsquela {
  numeroCertificado?: string;
  operacionId?: string;
  placa?: string;
}

const query = (criterio: CriterioEsquela) => {
  const params = new URLSearchParams();
  Object.entries(criterio).forEach(([clave, valor]) => {
    if (valor && String(valor).trim()) params.set(clave, String(valor).trim());
  });
  return params.toString();
};

/** Valida en el navegador lo que el servidor vuelve a validar: extensión y tamaño. */
export const validarArchivoEsquela = (archivo: File | null): string | null => {
  if (!archivo) return 'Adjunte el documento de esquela (PDF, DOC o DOCX).';
  const extension = archivo.name.split('.').pop()?.toLowerCase() || '';
  if (!(EXTENSIONES_ESQUELA as readonly string[]).includes(extension)) return 'El documento debe ser PDF, DOC o DOCX.';
  if (archivo.size === 0) return 'El documento está vacío.';
  if (archivo.size > TAMANO_MAXIMO_ESQUELA) return 'El documento supera los 10 MB permitidos.';
  return null;
};

export const faregasEsquelaApi = {
  buscar: (criterio: CriterioEsquela): Promise<BusquedaEsquela & { success: boolean }> =>
    faregasFetch(`/certificados/esquelas/buscar?${query(criterio)}`),
  crear: (datos: CriterioEsquela & { motivo: string }): Promise<BusquedaEsquela & { certificadoId: number; esquelaId: number }> =>
    faregasFetch('/certificados/esquelas', { method: 'POST', body: JSON.stringify(datos) }),
  resumen: (certificadoId: number): Promise<{ esquela: ResumenEsquela | null }> =>
    faregasFetch(`/certificados/borradores/${certificadoId}/esquela`),
  subirDocumento: (certificadoId: number, archivo: File): Promise<{ documento: DocumentoEsquela }> => {
    const form = new FormData();
    form.append('archivo', archivo, archivo.name);
    return faregasFetch(`/certificados/borradores/${certificadoId}/esquela/documento`, { method: 'POST', body: form });
  },
  descargarDocumento: (documentoId: number): Promise<Blob> =>
    faregasFetchBlob(`/certificados/esquelas/documentos/${documentoId}`),
  emitir: (certificadoId: number): Promise<{ numero_certificado?: string; numeroCertificado?: string; esquela: Record<string, unknown> | null }> =>
    faregasFetch(`/certificados/borradores/${certificadoId}/esquela/emitir`, { method: 'POST' }),
  desaprobar: (certificadoId: number, observacion: string) =>
    faregasFetch(`/certificados/borradores/${certificadoId}/esquela/desaprobar`, { method: 'POST', body: JSON.stringify({ observacion }) }),
  historial: (certificadoId: number): Promise<HistorialEsquela> =>
    faregasFetch(`/certificados/esquelas/${certificadoId}/historial`),
};

/** Descarga como archivo; nunca lo abre en el navegador. */
export const guardarDocumentoEsquela = async (documento: Pick<DocumentoEsquela, 'id' | 'nombre'>) => {
  const blob = await faregasEsquelaApi.descargarDocumento(documento.id);
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = documento.nombre;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const formatoSoles = (valor: number | null | undefined) =>
  valor === null || valor === undefined ? '-' : `S/ ${Number(valor).toFixed(2)}`;

export const comprobanteVisible = (comprobante: Pick<ComprobanteEsquela, 'nroComprobante' | 'serie' | 'numero'> | null | undefined) =>
  comprobante?.nroComprobante || [comprobante?.serie, comprobante?.numero].filter(Boolean).join('-') || '-';
