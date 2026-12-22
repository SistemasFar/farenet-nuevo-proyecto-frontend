import { faregasFetch, faregasFetchBlob } from './faregas-http-client';
import { descargarBlobComoArchivo } from './faregas-comprobante-visor.service';
import { nombreDescargado } from '../utils/nombre-archivo';

export interface ClienteDuplicado {
  tipoDocumento: string;
  nroDocumento: string;
  nombreRazonSocial: string;
  direccion: string;
  email: string;
  telefono: string;
}

export interface CandidatoDuplicado {
  certificadoId: number;
  numeroCertificado: string;
  numeroDuplicado?: number | null;
  placa: string;
  tipoCertificadoClave: string;
  modalidad: 'INICIAL' | 'ANUAL';
  tipoNombre: string;
  fechaEmision: string;
  fechaLimiteDuplicado: string;
  vigente: boolean;
  anulacionAceptada: boolean;
  anulacionAdministrativaActiva?: boolean;
  duplicable: boolean;
  duplicadosEmitidosCount?: number;
  motivoNoDisponible: string | null;
  plantaKey: string;
  plantaNombre: string;
  cliente: ClienteDuplicado;
}

export interface TipoDuplicado {
  valor: string;
  clave: string;
  modalidad: 'INICIAL' | 'ANUAL';
  nombre: string;
}

export interface PagoDuplicadoItem {
  id?: number;
  tipo: 'EFECTIVO' | 'TARJETA' | 'BANCO';
  importe: number;
  tarjetaKey?: string;
  modalidadTarjeta?: 'DEBITO' | 'CREDITO';
  nroOperacion?: string;
  entidadFinancieraKey?: string;
  cuentaCorrienteKey?: string;
  fechaDeposito?: string;
}

interface CuotaDuplicado {
  numeroCuota: number;
  fechaPago: string;
  importe: number;
}

export interface SolicitudDuplicado {
  id: number;
  certificadoOriginalId: number;
  operacionId: number;
  facturacionId: number | null;
  numeroCertificado: string;
  /** Número que este duplicado dejó sin validez. Vacío en los duplicados anteriores a este cambio. */
  numeroAnterior?: string | null;
  /** Si después se volvió a reemplazar, el número que lo sustituyó. */
  reemplazadoPor?: string | null;
  numeroDuplicado?: number | null;
  placa: string;
  tipoNombre: string;
  fechaEmision: string;
  fechaLimiteDuplicado: string;
  precio: number;
  estado: 'PENDIENTE_PAGO' | 'PENDIENTE_COMPROBANTE' | 'DISPONIBLE' | 'ANULADO';
  operacionEstado: string;
  facturacionEstado: string | null;
  planConfirmado?: boolean;
  clienteFacturacion?: ClienteDuplicado | null;
  nroComprobante: string | null;
  tipoComprobante: 'BOLETA' | 'FACTURA' | null;
  fechaSolicitud: string | null;
  fechaDisponible: string | null;
  solicitadoPor: string | null;
  enlacePdf?: string | null;
  enlacePdfFaregas?: string | null;
  pagos?: PagoDuplicadoItem[];
  condicionPago?: 'CONTADO' | 'CREDITO';
  fechaInicioCredito?: string | null;
  fechaVencimiento?: string | null;
  cuotas?: CuotaDuplicado[];
}

export interface VistaDuplicado {
  html: string;
  numeroCertificado: string;
}

export interface HistorialDuplicadosResponse {
  items: SolicitudDuplicado[];
  paginacion: {
    pagina: number;
    porPagina: number;
    total: number;
    totalPaginas: number;
  };
}

export interface ProcesarDuplicadoRequest {
  recepcionConfirmada?: boolean;
  pagos: Array<{
    tipo: 'EFECTIVO' | 'TARJETA' | 'BANCO';
    importe: number;
    tarjetaKey?: string;
    modalidadTarjeta?: 'DEBITO' | 'CREDITO';
    nroOperacion?: string;
    entidadFinancieraKey?: string;
    cuentaCorrienteKey?: string;
    fechaDeposito?: string;
  }>;
  facturacion: {
    tipoComprobante: 'BOLETA' | 'FACTURA';
    tipoDocumentoCliente: 'DNI' | 'RUC' | 'CARNETEXTRANJERIA';
    nroDocumento: string;
    nombreRazonSocial: string;
    direccion: string;
    email: string | null;
    telefono: string | null;
    condicionPago: 'CONTADO' | 'CREDITO';
    fechaInicioCredito?: string | null;
    fechaVencimiento?: string | null;
    cuotas: CuotaDuplicado[];
    medioPago: string | null;
  };
}

export const faregasDuplicadosApi = {
  listarTipos: async (): Promise<TipoDuplicado[]> => {
    const response = await faregasFetch('/duplicados/tipos') as { ok: true; data: TipoDuplicado[] };
    return response.data;
  },

  buscar: async (placa: string, tipo = 'TODOS'): Promise<CandidatoDuplicado[]> => {
    const params = new URLSearchParams({ placa, tipo });
    const response = await faregasFetch(`/duplicados/buscar?${params.toString()}`) as { ok: true; data: CandidatoDuplicado[] };
    return response.data;
  },

  listarHistorial: async (filtros: { desde?: string; hasta?: string; pagina?: number } = {}): Promise<HistorialDuplicadosResponse> => {
    const params = new URLSearchParams();
    if (filtros.desde) params.set('desde', filtros.desde);
    if (filtros.hasta) params.set('hasta', filtros.hasta);
    params.set('pagina', String(filtros.pagina || 1));
    const response = await faregasFetch(`/duplicados/historial?${params.toString()}`) as { ok: true; data: HistorialDuplicadosResponse };
    return response.data;
  },

  crear: async (certificadoId: number): Promise<SolicitudDuplicado> => {
    const response = await faregasFetch('/duplicados', {
      method: 'POST',
      body: JSON.stringify({ certificadoId }),
    }) as { ok: true; data: SolicitudDuplicado };
    return response.data;
  },

  obtener: async (duplicadoId: number): Promise<SolicitudDuplicado> => {
    const response = await faregasFetch(`/duplicados/${duplicadoId}`) as { ok: true; data: SolicitudDuplicado };
    return response.data;
  },

  procesar: async (duplicadoId: number, payload: ProcesarDuplicadoRequest): Promise<SolicitudDuplicado> => {
    const response = await faregasFetch(`/duplicados/${duplicadoId}/procesar`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }) as { ok: true; data: SolicitudDuplicado };
    return response.data;
  },

  obtenerVista: async (duplicadoId: number): Promise<VistaDuplicado> => {
    const response = await faregasFetch(`/duplicados/${duplicadoId}/vista`) as { ok: true; data: VistaDuplicado };
    return response.data;
  },

  descargarCertificado: async (duplicadoId: number, numeroCertificado: string): Promise<void> => {
    const blob = await faregasFetchBlob(`/duplicados/${duplicadoId}/pdf`);
    descargarBlobComoArchivo(blob, nombreDescargado(blob, `Certificado_Duplicado_${numeroCertificado || duplicadoId}.pdf`));
  },

  descargarComprobante: async (duplicadoId: number): Promise<void> => {
    const blob = await faregasFetchBlob(`/duplicados/${duplicadoId}/comprobante/pdf`);
    descargarBlobComoArchivo(blob, nombreDescargado(blob, `Comprobante_Duplicado_${duplicadoId}.pdf`));
  },
};
