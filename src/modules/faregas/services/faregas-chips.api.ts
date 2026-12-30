import { faregasFetch } from './faregas-http-client';
import type { HojasDeVenta } from './faregas-hojas.api';
import type { PagoAgregado } from '../views/NuevoCertificado/NuevoCertificadoView';

export type ChipEstado = 'DISPONIBLE' | 'RESERVADO' | 'VENDIDO' | 'BAJA';
export interface Chip { id:number; numero_chip:string; estado:ChipEstado; planta_actual_key:string; planta_nombre:string; producto_inventariable_id:number; producto_codigo:string; producto_nombre:string; creado_en:string; ultimo_movimiento?:string|null; }
export interface ChipResumen {
  total: number;
  disponibles: number;
  reservados: number;
  vendidos: number;
  baja: number;
  precio: number;
  stockPermitido: boolean;
  ventaHabilitada: boolean;
  mappingFiscalCompleto: boolean;
  productoInventariableId?: number;
  productoCodigo?: string;
  productoNombre?: string;
}

export interface ProductoInventariableSede {
  plantaKey: string;
  plantaNombre: string;
  precio: number | string;
  precioLegacy?: number | string;
  precioVenta?: number | string | null;
  stockPermitido: boolean;
  ventaHabilitada: boolean;
  productoFacturacionId?: number | null;
  productoFiscalCodigo?: string | null;
  productoFiscalDescripcion?: string | null;
  productoFiscalActivo?: boolean;
  productoFiscalParaVenta?: boolean;
}

export interface ProductoFiscalChipOpcion {
  id: number;
  codigoSku: string;
  descripcion: string;
  precioVenta: number;
}

export interface ProductoInventariable {
  id: number;
  codigo: string;
  nombre: string;
  tipo: string;
  controlStock: boolean;
  activo: boolean;
  codigoAutogenerable?: boolean;
  productoFacturacionId?: number | null;
  sedes: ProductoInventariableSede[];
  stockTotal: number;
  stockSede: number;
  disponiblesSede: number;
  reservadosSede: number;
  vendidosSede: number;
  bajasSede: number;
}

export interface MovimientoInventarioCantidad {
  id: number;
  tipoMovimiento: 'INGRESO' | 'VENTA' | 'AJUSTE' | 'DEVOLUCION';
  sentido: 'ENTRADA' | 'SALIDA';
  cantidad: number;
  usuario: string;
  referencia: string | null;
  operacionDetalleId: number | null;
  fechaCreacion: string;
}


export interface CuotaFacturacion {
  id?: number;
  numeroCuota: number;
  fechaPago: string;
  importe: number | string;
  estado?: string;
}

export interface VentaDirectaFacturacion {
  id: number;
  certificadoId?: number | null;
  operacionId?: number | null;
  estado: string;
  nroComprobante?: string | null;
  serie?: string | null;
  numero?: number | null;
  condicionPago?: string;
  fechaInicioCredito?: string | null;
  fechaVencimiento?: string | null;
  cuotas?: CuotaFacturacion[];
  sunatDescription?: string | null;
  enlacePdf?: string | null;
  enlaceXml?: string | null;
  enlaceCdr?: string | null;
  mensaje?: string | null;
}

export interface VentaDirectaResponse {
  success: boolean;
  operacionId: number;
  operacionEstado: string;
  facturacion?: VentaDirectaFacturacion | null;
  facturacionEstado?: string;
  message?: string;
}

export interface VentaDirectaPayload {
  recepcionConfirmada?: boolean;
  tipoComprobante: string;
  tipoDocumentoCliente: string;
  nroDocumento: string;
  nombreRazonSocial: string;
  direccion?: string;
  // `null` cuando el operador no lo completa: el backend lo trata igual que
  // un campo ausente y cae al dato del maestro de clientes si lo hubiera.
  email?: string | null;
  telefono?: string | null;
  condicionPago: string;
  fechaInicioCredito?: string | null;
  fechaVencimiento?: string | null;
  cuotas?: Array<{ numeroCuota: number; fechaPago: string; importe: string | number }>;
  medioPago: string;
  pagosAgregados: PagoAgregado[];
  chips?: string[];
  productoInventariableId?: number;
  cantidad?: number;
  /** `total` es lo que vio el operador: el servidor lo rechaza si no coincide con su propio cálculo. */
  hojas?: { tipo: string; desde: string; hasta: string; tallerId: number; puntoVentaId?: number; total: number };
}

export interface CrearProductoInventariablePayload {
  productoFacturacionId?: number;
  codigo: string;
  nombre: string;
  tipo: string;
  codigoAutogenerable?: boolean;
  sedes: Array<{
    plantaKey: string;
    precio: number;
    stockPermitido: boolean;
    ventaHabilitada: boolean;
    productoFacturacionId?: number;
  }>;
}

export interface ChipDisponibilidad {
  id?: number;
  numeroChip: string;
  encontrado: boolean;
  disponible: boolean;
  asignadoAlCertificado: boolean;
  estado?: ChipEstado;
  plantaNombre?: string;
  codigo: 'DISPONIBLE' | 'ASIGNADO_CERTIFICADO' | 'CHIP_NO_ENCONTRADO' | 'CHIP_OTRA_SEDE' | 'CHIP_NO_DISPONIBLE';
}

export interface ValidacionChipVentaDirecta {
  numeroChip: string | null;
  existe: boolean;
  estado: ChipEstado | null;
  plantaKey: string | null;
  plantaNombre: string | null;
  productoInventariableId: number | null;
  productoFacturacionId: number | null;
  productoCodigo: string | null;
  productoNombre: string | null;
  precio: number | null;
  precioConfigurado: boolean;
  stockPermitido: boolean;
  ventaHabilitada: boolean;
  productoFiscalValido: boolean;
  spotSujeto?: boolean | null;
  spotCodigo?: string | null;
  spotPorcentaje?: number | null;
  validoParaVenta: boolean;
  codigo: string | null;
  motivo: string | null;
  mensajeStockSede?: string | null;
  stockSede?: StockSedeInfo | null;
  cantidad?: number;
  disponible?: number;
}

export interface StockSedeInfo {
  plantaKey: string;
  plantaNombre: string;
  total: number;
  disponible: number;
  reservado: number;
  vendido: number;
  baja: number;
}

export interface ValidacionVentaDirectaResponse {
  success: boolean;
  modo?: 'SERIALIZADO' | 'CANTIDAD';
  items: ValidacionChipVentaDirecta[];
  totalEstimado: number;
  cantidadSolicitados: number;
  cantidadValidos: number;
  stockSedeActual?: StockSedeInfo | null;
}

export interface ComprobanteVentaChip {
  id: number;
  estado: string;
  nroComprobante: string | null;
  enlacePdf: string | null;
  enlaceXml: string | null;
  aceptadaSunat: boolean | null;
  entornoFacturador: string | null;
  anulacionEnPlazo: boolean;
  anulacionHastaMs: string | number | null;
  anulacionId: number | null;
  estadoAnulacion: string | null;
  solicitudAnulacionId?: number | null;
  estadoSolicitudAnulacion?: string | null;
}

export interface VentaChipOperacion {
  operacionId: number;
  creadoEn: string;
  tipoDocumentoCliente: string | null;
  documentoCliente: string | null;
  nombreCliente: string | null;
  chips: string[];
  productos?: Array<{ codigo: string | null; descripcion: string | null; cantidad: number; serial: string | null }>;
  sede?: string | null;
  operador?: string | null;
  hojas?: { tipo: string; nombre: string; desde: string; hasta: string; cantidad: number; taller: string; puntoVenta: string | null; estado: string } | null;
  estadoVenta: string;
  importeTotal: number;
  facturacion: ComprobanteVentaChip | null;
}

export interface DetallePagoVentaChip {
  id: number | null;
  estado: string | null;
  tipo: string;
  medioPago: string | null;
  entidadFinanciera: string | null;
  numeroOperacion: string | null;
  fechaDeposito: string | null;
  importe: number;
}

export interface DetalleItemVentaChip {
  id: number;
  tipoItem: string | null;
  codigo: string | null;
  descripcion: string | null;
  unidad: string | null;
  afectacionIgv: string | null;
  codigoSunat: string | null;
  cantidad: number;
  valorUnitario: number;
  precioUnitario: number;
  baseImponible: number;
  igv: number;
  importeTotal: number;
  chip: {
    id: number;
    numero: string;
    estado: string;
    sedeKey: string | null;
    sedeNombre: string | null;
  } | null;
}

export interface DetalleFacturacionVentaChip {
  id: number;
  estado: string;
  tipoComprobante: string | null;
  serie: string | null;
  numero: number | null;
  nroComprobante: string | null;
  condicionPago?: string | null;
  fechaVencimiento?: string | null;
  cuotas?: CuotaFacturacion[];
  sunatResponseCode: string | number | null;
  sunatDescription: string | null;
  mensajeRechazo: string | null;
  enlacePdf: string | null;
  intentos: number;
  fechaUltimoIntento: string | null;
  ultimoIntento: {
    numero: number;
    estado: string;
    httpStatus: number | null;
    error: string | null;
  } | null;
}

export interface DetalleVentaChip {
  operacionId: number;
  plantaKey: string;
  fechaOperacion: string;
  estado: string;
  cliente: {
    tipoDocumento: string | null;
    documento: string | null;
    nombre: string | null;
    direccion: string | null;
  };
  moneda: string | null;
  total: number;
  detalles: DetalleItemVentaChip[];
  ordenPago: {
    id: number;
    estado: string;
    condicionPago: string;
    total: number;
    pagado: number;
    saldoPendiente: number;
  } | null;
  pagos: DetallePagoVentaChip[];
  facturacion: DetalleFacturacionVentaChip | null;
  hojas?: HojasDeVenta | null;
}

export interface FiltrosListadoVentasChips {
  fechaDesde?: string;
  fechaHasta?: string;
  producto?: string;
  page?: number;
  pageSize?: number;
}

export interface ImpactoTipoChip {
  ambiente: 'DEMO' | 'PRODUCCION';
  limpiezaHabilitada: boolean;
  eliminable: boolean;
  requiereConfirmacion: boolean;
  bloqueos: Array<{ motivo: string; detalle: string }>;
  tipo: { id: number; codigo: string; nombre: string; tipo: string; activo: boolean };
  configuracionesSede: Array<{ id: number; planta_key: string; precio: number | null }>;
  chips: Array<{ id: number; numero_chip: string; planta_actual_key: string; estado: string }>;
  movimientos: Array<{ id: number; chip_id: number; tipo_movimiento: string }>;
  asignacionesCertificado: Array<{ certificado_id: number; chip_id: number }>;
  asignacionesOperacion: Array<{ operacion_detalle_id: number; chip_id: number }>;
  ventas: Array<{ id: number }>;
  productosFiscalesPreservados: Array<{ id: number; codigo_sku: string; descripcion: string }>;
  certificadosPreservados: Array<{ id: number }>;
}

export interface EliminarTipoChipResultado {
  tipoEliminado: number;
  codigo: string;
  nombre: string;
  chipsEliminados: number;
  movimientosEliminados: number;
  asignacionesCertificadoEliminadas: number;
  asignacionesOperacionEliminadas: number;
  configuracionesSedeEliminadas: number;
  certificadosDesvinculados: number;
  productosFiscalesDesvinculados: number;
}

const filtrarInventarioOperativo = (productos: ProductoInventariable[]) =>
  productos.filter(({ codigo, nombre }) => ![codigo, nombre].some(valor =>
    /^HOJAS? (?:DE (?:CERTIFICADOS? )?)?(?:GLP|CONFORMIDAD)$/.test(
      String(valor ?? '').trim().toUpperCase().replace(/[\s_-]+/g, ' ')
    )
  ));

export type InventarioFisicoChips = {
  productoId: number;
  stockPermitido: boolean;
  /** Lo máximo que cualquier sede puede recibir ahora. */
  centralDisponible: number;
  saldos: Record<'fisico' | 'disponibles' | 'pendiente' | 'reservados' | 'vendidos', number>;
  movimientos: {
    solicitud: string; fecha: string; usuario: string; cantidad: number;
    tipo: 'RECEPCION' | 'CONSOLIDACION' | 'TRANSFERENCIA' | 'DEVOLUCION' | 'REVERSION';
    sede_origen: string; sede_destino: string | null;
    /** La recepción llegó del Almacén central. */
    desde_central?: boolean;
  }[];
};

export type MovimientoKardexChips = {
  fecha: string; tipo: string; origen: 'PENDIENTE' | 'IDENTIFICADO';
  entrada: number; salida: number; informativo: number; saldo: number;
  otraSede: string | null; usuario: string; referencia: string | null; codigos: string[];
};
export type KardexChips = {
  productoId: number; saldoActual: number; saldoInicial: number; saldoAntesDelRango: number;
  entradas: number; salidas: number; total: number; page: number; limit: number; totalPages: number;
  movimientos: MovimientoKardexChips[];
};

/** Almacén central: chips recibidos por cantidad que todavía no se repartieron. No es una sede. */
export type AlmacenCentralChips = {
  saldo: number; recibidos: number; distribuidos: number;
  sedes: { key: string; nombre: string; pendiente: number; disponibles: number; reservados: number; fisico: number }[];
};
export type MovimientoCentralChips = {
  id: number; solicitud: string; fecha: string; tipo: 'RECEPCION' | 'DISTRIBUCION' | 'ANULACION' | 'DEVOLUCION'; cantidad: number; saldoAnterior: number; saldoPosterior: number;
  sedeDestino: string | null; destino: string | null; documento: string | null; observacion: string | null; usuario: string; anulado: boolean;
};
export type KardexCentralChips = { total: number; page: number; limit: number; totalPages: number; movimientos: MovimientoCentralChips[] };

export const faregasChipsApi = {
  almacenCentral: () => faregasFetch('/chips/almacen-central') as Promise<AlmacenCentralChips>,
  kardexAlmacenCentral: (filtros: { tipo?: string; desde?: string; hasta?: string; page?: number }) => {
    const params = new URLSearchParams();
    for (const [clave, valor] of Object.entries(filtros)) if (valor) params.set(clave, String(valor));
    return faregasFetch('/chips/almacen-central/kardex?' + params.toString()) as Promise<KardexCentralChips>;
  },
  moverAlmacenCentral: (accion: 'recepciones' | 'distribuciones', datos: {
    solicitud: string; cantidad: number; plantaKey?: string; documento?: string; observacion?: string;
  }) => faregasFetch('/chips/almacen-central/' + accion, { method: 'POST', body: JSON.stringify(datos) }),
  anularRecepcionCentral: (recepcion: string, observacion: string) =>
    faregasFetch('/chips/almacen-central/recepciones/' + recepcion + '/anular', { method: 'POST', body: JSON.stringify({ solicitud: crypto.randomUUID(), observacion }) }),
  /** Corrige una distribución o una recepción de sede: los chips que siguen pendientes vuelven al Almacén central. */
  anularDistribucionCentral: (distribucion: string, observacion: string) =>
    faregasFetch('/chips/almacen-central/distribuciones/' + distribucion + '/anular', { method: 'POST', body: JSON.stringify({ solicitud: crypto.randomUUID(), observacion }) }),
  kardex: (filtros: { plantaKey: string; tipo?: string; desde?: string; hasta?: string; page?: number; pageSize?: number }) => {
    const params = new URLSearchParams({ plantaKey: filtros.plantaKey });
    if (filtros.tipo) params.set('tipo', filtros.tipo);
    if (filtros.desde) params.set('desde', filtros.desde);
    if (filtros.hasta) params.set('hasta', filtros.hasta);
    params.set('page', String(filtros.page || 1));
    params.set('pageSize', String(filtros.pageSize || 50));
    return faregasFetch('/chips/inventario-fisico/kardex?' + params.toString()) as Promise<KardexChips>;
  },
  // La sede se envía siempre de forma explícita: la sede activa del usuario no decide dónde quedan los chips.
  sedesInventarioFisico: async () => ((await faregasFetch('/chips/inventario-fisico/sedes')) as { sedes: { key: string; nombre: string }[] }).sedes,
  movimientosChipSede: (id: number, plantaKey: string) => faregasFetch('/chips/inventario-fisico/chips/' + id + '/movimientos?plantaKey=' + encodeURIComponent(plantaKey)) as Promise<{ movimientos: { tipo: string; fecha: string; usuario: string }[] }>,
  inventarioFisico: (plantaKey: string) => faregasFetch('/chips/inventario-fisico?plantaKey=' + encodeURIComponent(plantaKey)) as Promise<InventarioFisicoChips>,
  moverInventarioFisico: (accion: 'recepciones' | 'consolidaciones' | 'transferencias', datos: {
    solicitud: string; plantaKey: string; cantidad?: number; numeros?: string[]; destinoKey?: string;
  }) => faregasFetch('/chips/inventario-fisico/' + accion, { method: 'POST', body: JSON.stringify(datos) }),
  listarCatalogoChipsFiscales: async () => {
    const res = await faregasFetch('/chips/catalogo-fiscales') as { chips: { id: number; codigo: string; nombre: string; }[] };
    return res.chips;
  },
  listar: async (filtros: { productoInventariableId?:number; estado?:string; buscar?:string; page?:number; pageSize?:number; plantaKey?:string } = {}) => {
    const params=new URLSearchParams();
    if(filtros.plantaKey)params.set('plantaKey',filtros.plantaKey);
    if(filtros.productoInventariableId)params.set('productoInventariableId',String(filtros.productoInventariableId));
    if(filtros.estado)params.set('estado',filtros.estado);
    if(filtros.buscar)params.set('buscar',filtros.buscar);
    if(filtros.page)params.set('page',String(filtros.page));
    if(filtros.pageSize)params.set('pageSize',String(filtros.pageSize));
    return faregasFetch(`/chips?${params}`) as Promise<{
      items: Chip[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    }>;
  },
  listarVentas: async (filtros: FiltrosListadoVentasChips = {}) => {
    const params = new URLSearchParams();
    if (filtros.fechaDesde) params.set('fechaDesde', filtros.fechaDesde);
    if (filtros.fechaHasta) params.set('fechaHasta', filtros.fechaHasta);
    if (filtros.producto && filtros.producto !== 'TODOS') params.set('producto', filtros.producto);
    if (filtros.page) params.set('page', String(filtros.page));
    if (filtros.pageSize) params.set('pageSize', String(filtros.pageSize));
    const query = params.toString();
    return faregasFetch(`/chips/ventas${query ? `?${query}` : ''}`) as Promise<{
      success: boolean;
      items: VentaChipOperacion[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
      /** Se conserva por compatibilidad con el consumidor anterior. */
      ventas: VentaChipOperacion[];
    }>;
  },
  obtenerDetalleVenta: async (operacionId: number) => faregasFetch(`/chips/ventas/${operacionId}`) as Promise<{ success: boolean; venta: DetalleVentaChip }>,
  resumen: async (productoInventariableId?:number) => {
    const params=new URLSearchParams();
    if(productoInventariableId)params.set('productoInventariableId',String(productoInventariableId));
    const query=params.toString();
    return (await faregasFetch(`/chips/resumen${query?`?${query}`:''}`)).resumen as ChipResumen;
  },
  consultarDisponibilidad: async (numeroChip:string, certificadoId?:number|null) => {
    const params = new URLSearchParams();
    if(certificadoId)params.set('certificadoId',String(certificadoId));
    const query=params.toString();
    return (await faregasFetch(`/chips/disponibilidad/${encodeURIComponent(numeroChip)}${query?`?${query}`:''}`)).chip as ChipDisponibilidad;
  },
  transferir: async (productoInventariableId:number,destinoKey:string,numeros:string[],referencia?:string,origenKey?:string) => faregasFetch('/chips/transferencias',{method:'POST',body:JSON.stringify({productoInventariableId,destinoKey,numeros,referencia,...(origenKey ? { origenKey } : {})})}),
  baja: async (numeroChip:string,referencia:string) => faregasFetch('/chips/bajas',{method:'POST',body:JSON.stringify({numeroChip,referencia})}),
  validarVentaDirecta: async (entrada: string[] | { productoInventariableId: number; cantidad: number }): Promise<ValidacionVentaDirectaResponse> => faregasFetch('/chips/venta-directa/validar', { method: 'POST', body: JSON.stringify(Array.isArray(entrada) ? { chips: entrada } : entrada) }) as Promise<ValidacionVentaDirectaResponse>,
  listarMovimientosCantidad: async (productoInventariableId:number) => (await faregasFetch(`/chips/inventario-cantidad/${productoInventariableId}/movimientos`)).movimientos as MovimientoInventarioCantidad[],
  ventaDirecta: async (payload: VentaDirectaPayload): Promise<VentaDirectaResponse> => faregasFetch('/chips/venta-directa', { method: 'POST', body: JSON.stringify(payload) }) as Promise<VentaDirectaResponse>,
  /**
   * Reintenta la emisión del comprobante de una operación ya registrada.
   *
   * Reutiliza la ruta que ya existía y que hasta ahora nadie invocaba
   * (POST /operaciones/:operacionId/facturacion/reintentar). No crea venta,
   * ni pago, ni mueve inventario, ni reserva otro correlativo: el backend
   * reutiliza la serie y el número ya guardados en fg_facturacion.
   */
  reintentarFacturacionOperacion: async (operacionId: number) => faregasFetch(
    `/operaciones/${operacionId}/facturacion/reintentar`,
    { method: 'POST' }
  ) as Promise<{ success: boolean; facturacion: VentaDirectaFacturacion }>,
  solicitarAnulacionOperacion: async (operacionId: number, motivo: string) => faregasFetch(
    `/chips/ventas/${operacionId}/facturacion/solicitudes-anulacion`,
    { method: 'POST', body: JSON.stringify({ motivo, idempotenciaClave: crypto.randomUUID() }) }
  ) as Promise<{ ok: boolean; data: { id: number; estado: string } }>,
  consultarAnulacionOperacion: async (operacionId: number, anulacionId: number) => faregasFetch(
    `/chips/ventas/${operacionId}/facturacion/anulaciones/${anulacionId}/consultar`,
    { method: 'POST' }
  ) as Promise<{ ok: boolean; data: { id: number; estado: string } }>,
  historial: async (id:number) => (await faregasFetch(`/chips/${id}/movimientos`)).movimientos,
  listarProductosInventariables: async () => filtrarInventarioOperativo((await faregasFetch('/chips/productos')).productos),
  listarProductosVendibles: async () => filtrarInventarioOperativo((await faregasFetch('/chips/productos/venta')).productos),
  catalogosProductosInventariables: async () => (await faregasFetch('/chips/productos/catalogos')) as {
    sedes: Array<{key:string;nombre:string}>;
    productosFiscales: ProductoFiscalChipOpcion[];
  },
  crearProductoInventariable: async (payload:CrearProductoInventariablePayload) => faregasFetch('/chips/productos',{method:'POST',body:JSON.stringify(payload)}),
  editarProductoInventariable: async (id:number, payload:CrearProductoInventariablePayload) => faregasFetch(`/chips/productos/${id}`,{method:'PUT',body:JSON.stringify(payload)}),
  obtenerImpactoTipoChip: async (id:number) => (await faregasFetch(`/chips/productos/${id}/impacto`)).impacto as ImpactoTipoChip,
  eliminarTipoChip: async (id:number) => (await faregasFetch(`/chips/productos/${id}`,{method:'DELETE'})).resultado as EliminarTipoChipResultado
};
