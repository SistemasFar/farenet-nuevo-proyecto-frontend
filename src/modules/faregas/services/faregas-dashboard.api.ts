import { faregasFetch } from './faregas-http-client';

export interface ResumenCaja {
  cobrosBrutos: number;
  historicosPendientes: number;
  cantidadHistoricosPendientes: number;
  devoluciones: number;
  cobrosNetos: number;
  ventasNetas: number;
  saldoAFavor: number;
}

export interface HistoricoCajaPendiente {
  pago_id: string;
  orden_pago_id: string;
  planta_key: string;
  fecha_registro: string;
  importe: number | null;
  medio_pago: string | null;
}

export interface DevolucionReporte {
  id: string;
  orden_pago_id: string;
  credito_id: string | null;
  planta_key: string;
  fecha_efectiva: string;
  usuario: string;
  autorizacion: string;
  motivo: string;
  referencia: string;
  pago_id: string;
  importe: string;
}

export interface KpiValor {
  actual: number;
  anterior: number;
  delta: number;
  porcentaje: number;
  tooltip: string;
}

export interface SerieDiariaItem {
  fecha: string;
  venta: number;
  operaciones: number;
}

export interface SerieCertificadoItem {
  fecha: string;
  total: number;
  emitidos: number;
  borradores: number;
  anulados: number;
}

export interface DistribucionCertificadoItem {
  tipo: string;
  cantidad: number;
  emitidos: number;
  pendientes: number;
  anulados: number;
  porcentaje: number;
  totalSoles: number;
}

export interface DistribucionPagoItem {
  medio: string;
  total: number;
  cantidad: number;
  porcentaje: number;
}

export interface AlertaInconsistencia {
  tipo: string;
  mensaje: string;
  ordenId: number;
  plantaKey: string;
  saldo: number;
}

export interface DashboardResumenResponse {
  caja?: ResumenCaja;
  rango: {
    desde: string;
    hasta: string;
    inicioActual: string;
    finActual: string;
  };
  plantasConsultadas: string[];
  kpis: {
    ventaOperativaGenerada: KpiValor;
    ventaPagada: KpiValor;
    ventaBruta: KpiValor;
    ventaNeta: KpiValor;
    totalCobrado: KpiValor;
    saldoPendiente: KpiValor;
    cantidadOperaciones: KpiValor;
    ticketPromedio: KpiValor;
    ventaOperativaCertificados: KpiValor;
    ventaBrutaCertificados: KpiValor;
    ventaNetaCertificados: KpiValor;
    ticketPromedioCertificados: KpiValor;
    certificadosEmitidos: KpiValor;
    certificadosPendientes: KpiValor;
    certificadosAnulados: KpiValor;
    duplicadosEmitidos: KpiValor;
    ventaDuplicados: KpiValor;
    totalCobradoDuplicados: KpiValor;
    saldoPendienteDuplicados: KpiValor;
    ticketPromedioDuplicados: KpiValor;
    productosVendidos: KpiValor;
    montoDescontado: KpiValor;
    facturasAceptadas: KpiValor;
    boletasAceptadas: KpiValor;
    comprobantesRechazadosOError: KpiValor;
  };
  serieDiaria: SerieDiariaItem[];
  serieCertificados: SerieCertificadoItem[];
  serieDuplicados?: Array<{ fecha: string; emitidos: number }>;
  distribucionCertificados: DistribucionCertificadoItem[];
  distribucionDuplicados?: Array<{ tipo: string; cantidad: number; porcentaje: number }>;
  distribucionProductos?: ProductoDetalleItem[];
  distribucionPagos: DistribucionPagoItem[];
  alertas: AlertaInconsistencia[];
}

export interface SedeDetalleItem {
  plantaKey: string;
  plantaNombre: string;
  cantidadOperaciones: number;
  ventaOperativa: number;
  certificadosEmitidos: number;
  certificadosPendientes: number;
  duplicadosEmitidos?: number;
  ventaDuplicados?: number;
  totalCobradoDuplicados?: number;
  saldoPendienteDuplicados?: number;
  ticketPromedioDuplicados?: number;
  totalCobrado: number;
  saldoPendiente: number;
  ticketPromedio: number;
}


export interface DuplicadoDetalleItem {
  id: number;
  certificadoOriginalId: number;
  operacionId: number;
  facturacionId: number;
  plantaKey: string;
  plantaNombre: string;
  placa: string;
  tipoCertificadoClave: string;
  tipoCertificado: string;
  tipoNombre: string;
  modalidad: string;
  numeroCertificadoOriginal: string;
  fechaCertificadoOriginal: string;
  fechaEmisionDuplicado: string;
  numeroDuplicado: number;
  importe: number;
  tipoComprobante: string;
  numeroComprobante: string;
  fechaComprobante: string;
  estado: string;
  estadoFacturacion: string;
  solicitadoPor: string;
}

export interface CertificadoDetalleItem {
  id: number;
  numeroCertificado: string | null;
  tipoCertificado: string;
  estado: string;
  plantaKey: string;
  plantaNombre: string;
  usuarioCreacion: string;
  fechaCreacion: string;
  fechaEmision: string | null;
  fechaHoraEmision: string | null;
  importeTotal: number;
  placa: string | null;
  marca: string | null;
  modelo: string | null;
}

export interface ProductoDetalleItem {
  id?: number;
  sku: string;
  descripcion: string;
  unidad: string;
  categoria?: string;
  unidadesVendidas: number;
  totalSoles: number;
  operaciones: number;
  precioPromedio: number;
}

export interface ComprobanteDetalleItem {
  id: number;
  tipoComprobante: string;
  serie: string;
  numero: number;
  nroComprobante: string;
  documentoCliente: string;
  cliente: string;
  condicionPago: string;
  medioPago: string | null;
  estado: string;
  baseImponible: number;
  igv: number;
  importeTotal: number;
  fechaDocumento: string;
  fechaCreacion: string;
  cuotasCantidad: number;
  cuotasImporteProgramado: number;
  proximoVencimiento: string | null;
  plantaKey: string;
  plantaNombre: string;
}

export interface PagoDetalleItem {
  estadoCertificado?: string | null;
  id: number;
  ordenPagoId: number;
  importe: number;
  medioPago: string;
  tarjetaTipo: string | null;
  banco: string | null;
  nroOperacion: string | null;
  fechaCreacion: string;
  estado: string;
  registradoPor: string;
  plantaKey: string;
  plantaNombre: string;
}

export interface DescuentoDetalleItem {
  id: number;
  cupon: string;
  campana: string;
  tipo: string | null;
  importeOriginal: number;
  importeDescuento: number;
  importeFinal: number;
  estado: string;
  fechaAplicacion: string;
  certificadoId: number | null;
  ordenPagoId: number | null;
  facturacionId: number | null;
  plantaKey: string;
  plantaNombre: string;
}

export interface UsuarioDetalleItem {
  username: string;
  nombre: string;
  totalOperaciones: number;
  totalVendido: number;
  certificadosGenerados: number;
  productosVendidos: number;
  ticketPromedio: number;
  ultimaOperacion: string;
}

export interface PaginadoResponse<T> {
  items: T[];
  total: number;
  pagina: number;
  limite: number;
}

export interface DashboardExportacionResponse {
  metadatos: {
    rango: string;
    fechaGeneracion: string;
    usuarioExportador: string;
    sedesIncluidas: string;
  };
  hojas: {
    resumen: DashboardResumenResponse;
    sedes: SedeDetalleItem[];
    certificados: CertificadoDetalleItem[];
    duplicados?: DuplicadoDetalleItem[];
    ventasProductos: ProductoDetalleItem[];
    comprobantes: ComprobanteDetalleItem[];
    pagos: PagoDetalleItem[];
    descuentos: DescuentoDetalleItem[];
    usuarios: UsuarioDetalleItem[];
  };
}

export interface FiltrosDashboard {
  alcance?: 'GLOBAL' | 'SEDE';
  plantaKey?: string;
  plantas?: string[];
  desde?: string;
  hasta?: string;
  tipoCertificado?: string;
  tipoDuplicado?: string;
  productoId?: number;
  estado?: string;
  usuario?: string;
  medioPago?: string;
  tipoComprobante?: string;
  pagina?: number;
  limite?: number;
}

export interface DashboardRequestOptions {
  signal?: AbortSignal;
}

export interface VentasEmitidasTotales {
  bruto: number; descuentos: number; ajustes: number; reducciones: number; neto: number;
  comprobantes: number; certificados: number; cortesias: number; cobrado: number; saldo: number;
}

export interface VentaOperacionEmitida {
  clave: string; fecha: string; sede: string; bruto: number; descuentos: number; ajustes: number;
  neto: number; comprobantes: number; cobrado: number; saldo: number; documentos: string[];
}

export interface VentasEmitidasDashboard {
  totales: VentasEmitidasTotales;
  sedes: Array<{ sede: string; bruto: number; descuentos: number; ajustes: number; neto: number }>;
  usuarios: Array<{ usuario: string; comprobantes: number; certificados: number; duplicados: number; productos: number; neto: number }>;
  tipos: Array<{ id: string; tipo: string; cantidad: number; neto: number; participacion: number }>;
  /** Chips y hojas juntos: unidades vendidas y venta neta. */
  inventario?: { cantidad: number; neto: number };
  emisores: string[];
  metadatos: { desde: string; hasta: string; fechaGeneracion: string; usuarioExportador: string;
    empresas: string[]; sedes: string[]; usuarioEmisor: string };
}

export interface ReporteFinancieroResponse {
  ventasEmitidas?: { totales: VentasEmitidasTotales; operaciones: VentaOperacionEmitida[] };
  caja?: ResumenCaja;
  devoluciones?: DevolucionReporte[];
  historicosPendientes?: HistoricoCajaPendiente[];
  metadatos: { desde: string; hasta: string; fechaGeneracion: string; usuarioExportador: string; plantas: string[]; razonSocialEmisor: string; rucEmisor: string };
  operaciones: Array<Record<string, any>>;
  lineas: Array<Record<string, any>>;
  ventasDirectas: Array<Record<string, any>>;
  comprobantes: Array<Record<string, any>>;
  ordenes: Array<Record<string, any>>;
  pagos: Array<Record<string, any>>;
  descuentos: Array<Record<string, any>>;
  ajustes: Array<Record<string, any>>;
  sedes?: Array<Record<string, any>>;
}

export interface DocumentosEmitidosExtendidoResponse {
  cabeceras: Array<Record<string, any>>;
  lineas: Array<Record<string, any>>;
}

export interface ResumenMensualFacturacionResponse {
  cabeceras: Array<Record<string, any>>;
  metadatos?: { empresasEmisoras?: string[]; rucEmisores?: string[] };
}

export interface RegistroVentasTributarioResponse {
  documentos: Array<Record<string, any>>;
}

function construirQueryString(params: Record<string, unknown>) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      if (Array.isArray(value)) {
        if (value.length > 0) query.set(key, value.join(','));
      } else {
        query.set(key, String(value));
      }
    }
  });
  const qs = query.toString();
  return qs ? `?${qs}` : '';
}

export const faregasDashboardApi = {
  obtenerVentasEmitidas: async (filtros: FiltrosDashboard, options: DashboardRequestOptions & { exportar?: boolean } = {}): Promise<VentasEmitidasDashboard> => {
    const ruta = options.exportar ? '/dashboard/ventas-emitidas/exportacion' : '/dashboard/ventas-emitidas';
    const res = await faregasFetch(`${ruta}${construirQueryString({ ...filtros })}`, { signal: options.signal });
    return res.data;
  },
  obtenerResumen: async (filtros: FiltrosDashboard, options: DashboardRequestOptions = {}): Promise<DashboardResumenResponse> => {
    const qs = construirQueryString(filtros as Record<string, unknown>);
    const res = await faregasFetch(`/dashboard/resumen${qs}`, { signal: options.signal });
    return res.data;
  },

  obtenerSedes: async (filtros: FiltrosDashboard, options: DashboardRequestOptions = {}): Promise<SedeDetalleItem[]> => {
    const qs = construirQueryString(filtros as Record<string, unknown>);
    const res = await faregasFetch(`/dashboard/sedes${qs}`, { signal: options.signal });
    return res.data;
  },

  obtenerCertificados: async (filtros: FiltrosDashboard, options: DashboardRequestOptions = {}): Promise<PaginadoResponse<CertificadoDetalleItem>> => {
    const qs = construirQueryString(filtros as Record<string, unknown>);
    const res = await faregasFetch(`/dashboard/detalle/certificados${qs}`, { signal: options.signal });
    return res.data;
  },

  obtenerDuplicados: async (filtros: FiltrosDashboard, options: DashboardRequestOptions = {}): Promise<PaginadoResponse<DuplicadoDetalleItem>> => {
    const qs = construirQueryString(filtros as Record<string, unknown>);
    const res = await faregasFetch(`/dashboard/detalle/duplicados${qs}`, { signal: options.signal });
    return res.data;
  },

  obtenerProductos: async (filtros: FiltrosDashboard, options: DashboardRequestOptions = {}): Promise<PaginadoResponse<ProductoDetalleItem>> => {
    const qs = construirQueryString(filtros as Record<string, unknown>);
    const res = await faregasFetch(`/dashboard/detalle/productos${qs}`, { signal: options.signal });
    return res.data;
  },

  obtenerComprobantes: async (filtros: FiltrosDashboard, options: DashboardRequestOptions = {}): Promise<PaginadoResponse<ComprobanteDetalleItem>> => {
    const qs = construirQueryString(filtros as Record<string, unknown>);
    const res = await faregasFetch(`/dashboard/detalle/comprobantes${qs}`, { signal: options.signal });
    return res.data;
  },

  obtenerPagos: async (filtros: FiltrosDashboard, options: DashboardRequestOptions = {}): Promise<PaginadoResponse<PagoDetalleItem>> => {
    const qs = construirQueryString(filtros as Record<string, unknown>);
    const res = await faregasFetch(`/dashboard/detalle/pagos${qs}`, { signal: options.signal });
    return res.data;
  },

  obtenerDescuentos: async (filtros: FiltrosDashboard, options: DashboardRequestOptions = {}): Promise<PaginadoResponse<DescuentoDetalleItem>> => {
    const qs = construirQueryString(filtros as Record<string, unknown>);
    const res = await faregasFetch(`/dashboard/detalle/descuentos${qs}`, { signal: options.signal });
    return res.data;
  },

  obtenerUsuarios: async (filtros: FiltrosDashboard, options: DashboardRequestOptions = {}): Promise<UsuarioDetalleItem[]> => {
    const qs = construirQueryString(filtros as Record<string, unknown>);
    const res = await faregasFetch(`/dashboard/detalle/usuarios${qs}`, { signal: options.signal });
    return res.data;
  },

  obtenerExportacion: async (filtros: FiltrosDashboard): Promise<DashboardExportacionResponse> => {
    const qs = construirQueryString(filtros as Record<string, unknown>);
    const res = await faregasFetch(`/dashboard/exportacion${qs}`);
    return res.data;
  },

  obtenerReporteFinanciero: async (filtros: FiltrosDashboard): Promise<ReporteFinancieroResponse> => {
    const qs = construirQueryString(filtros as Record<string, unknown>);
    const res = await faregasFetch(`/dashboard/exportacion-financiera${qs}`);
    return res.data;
  },

  obtenerDocumentosEmitidosExtendido: async (filtros: FiltrosDashboard): Promise<DocumentosEmitidosExtendidoResponse> => {
    const qs = construirQueryString(filtros as Record<string, unknown>);
    const res = await faregasFetch(`/dashboard/documentos-emitidos-extendido${qs}`);
    return res.data;
  },

  obtenerResumenMensualFacturacion: async (filtros: FiltrosDashboard): Promise<ResumenMensualFacturacionResponse> => {
    const qs = construirQueryString(filtros as Record<string, unknown>);
    const res = await faregasFetch(`/dashboard/resumen-mensual-facturacion${qs}`);
    return res.data;
  },

  obtenerRegistroVentasTributario: async (filtros: FiltrosDashboard): Promise<RegistroVentasTributarioResponse> => {
    const qs = construirQueryString(filtros as Record<string, unknown>);
    const res = await faregasFetch(`/dashboard/registro-ventas-tributario${qs}`);
    return res.data;
  }
};
