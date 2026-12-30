import { faregasFetch } from './faregas-http-client';

/** Hojas para venta (SURCO). Son mercadería: no tienen relación con los correlativos con que se emiten certificados. */
export type ClaveHoja = 'GNV' | 'GLP' | 'CONFORMIDAD';
export type MovimientoHojaTipo = 'INGRESO' | 'ANULACION_INGRESO' | 'RESERVA' | 'LIBERACION' | 'VENTA' | 'ANULACION_VENTA' | 'DEVOLUCION' | 'NO_DEVUELTA' | 'AJUSTE' | 'CAMBIO_PRECIO';
export type EstadoVentaHojas = 'RESERVADA' | 'VENDIDA' | 'LIBERADA' | 'PENDIENTE_DEVOLUCION' | 'DEVUELTA';

export interface TallerHojas { id: number; ruc: string | null; razonSocial: string; nombreComercial: string | null; activo: boolean }
export interface PuntoVentaHojas {
  id: number; plantaKey: string; sede?: string; nombre: string; telefono: string | null; correo: string | null; predeterminado: boolean; activo: boolean;
}
export interface RangoHojas { ingresoId: number; desde: string; hasta: string; cantidad: number; precio: number }

export interface CatalogoHojas {
  instalado: boolean;
  /** La sede activa puede vender hojas. */
  habilitada: boolean;
  sedesHabilitadas: string[];
  puedeAdministrar: boolean;
  talleres: TallerHojas[];
  puntosVenta: PuntoVentaHojas[];
  tipos: { clave: ClaveHoja; codigoDg: string; nombre: string; productoValido: boolean; producto: string | null; disponible: number; rangos: RangoHojas[] }[];
}

export interface IngresoHojas {
  id: number; desde: string; hasta: string; cantidad: number; precioIngreso: number; precio: number; valor: number; observacion: string | null; estado: string;
  disponibles: number; anulable: boolean; usuario: string; registradoEn: string;
}
export interface TipoInventarioHojas {
  clave: ClaveHoja; codigoDg: string; nombre: string; productoValido: boolean; ingresadas: number; disponibles: number; reservadas: number; vendidas: number;
  porDevolver: number; retiradas: number; valor: number; precios: number[]; rangos: RangoHojas[]; ingresos: IngresoHojas[];
}
export interface InventarioHojas { plantaKey: string; sede: string; puedeAdministrar: boolean; tipos: TipoInventarioHojas[] }

export interface MovimientoHojas {
  id: number; tipo: ClaveHoja; tipoNombre: string; movimiento: MovimientoHojaTipo; desde: string; hasta: string; cantidad: number; efecto: number; saldo: number;
  precio: number | null; operacionId: number | null; taller: string | null; comprobante: string | null; motivo: string | null; usuario: string; operador: string | null; registradoEn: string;
}
export interface FiltrosMovimientosHojas { tipo?: string; movimiento?: string; numero?: string; desde?: string; hasta?: string; page?: number; pageSize?: number }

export interface ConfiguracionHojas {
  talleres: TallerHojas[]; puntosVenta: PuntoVentaHojas[]; sedes: { key: string; nombre: string }[];
  tipos: { clave: ClaveHoja; codigoDg: string; nombre: string; productoFacturacionId: number | null; productoValido: boolean }[];
  productos: { id: number; codigo: string; descripcion: string }[];
}

export interface LineaHojas { desde: string; hasta: string; cantidad: number; precio: number; importe: number }
export interface ValidacionHojas {
  tipo: ClaveHoja; nombre: string; desde: string; hasta: string; cantidad: number; lineas: LineaHojas[];
  /** null cuando el rango cruza lotes con precios distintos. */
  precio: number | null; total: number; spotSujeto: boolean | null; spotCodigo: string | null; spotPorcentaje: number | null; mensaje: string;
}

/** Datos de las hojas dentro de una venta registrada. */
export interface HojasDeVenta {
  tipo: ClaveHoja; nombre: string; codigoDg: string; desde: string; hasta: string; cantidad: number; leyenda: string; estado: EstadoVentaHojas; importe: number;
  lineas: { desde: string; hasta: string; cantidad: number; precio: number }[]; taller: { id: number; ruc: string | null; nombre: string }; puntoVenta: { nombre: string };
}

const BASE = '/chips/hojas';
const enviar = <T>(ruta: string, cuerpo: unknown, method = 'POST') => faregasFetch(`${BASE}${ruta}`, { method, body: JSON.stringify(cuerpo) }) as Promise<T>;
type DatosTaller = Pick<TallerHojas, 'ruc' | 'razonSocial' | 'nombreComercial' | 'activo'>;
type DatosPunto = Pick<PuntoVentaHojas, 'plantaKey' | 'nombre' | 'telefono' | 'correo' | 'predeterminado' | 'activo'>;

export const faregasHojasApi = {
  catalogo: () => faregasFetch(`${BASE}/catalogo`) as Promise<CatalogoHojas>,
  inventario: (plantaKey: string) => faregasFetch(`${BASE}/inventario?plantaKey=${encodeURIComponent(plantaKey)}`) as Promise<InventarioHojas>,
  movimientos: (plantaKey: string, filtros: FiltrosMovimientosHojas) => {
    const params = new URLSearchParams({ plantaKey });
    Object.entries(filtros).forEach(([clave, valor]) => { if (valor) params.set(clave, String(valor)); });
    return faregasFetch(`${BASE}/movimientos?${params}`) as Promise<{ items: MovimientoHojas[]; total: number; page: number; limit: number; totalPages: number }>;
  },
  configuracion: () => faregasFetch(`${BASE}/configuracion`) as Promise<ConfiguracionHojas>,
  ingresar: (datos: { tipo: ClaveHoja; desde: string; hasta: string; precio: number; observacion: string; plantaKey: string; idempotencia: string }) => enviar<{ message: string }>('/ingresos', datos),
  cambiarPrecio: (id: number, precio: number, motivo: string) => enviar<{ message: string }>(`/ingresos/${id}/precio`, { precio, motivo }),
  anularIngreso: (id: number, motivo: string) => enviar<{ message: string }>(`/ingresos/${id}/anular`, { motivo }),
  ajustar: (datos: { tipo: ClaveHoja; desde: string; hasta: string; motivo: string; plantaKey: string; idempotencia: string }) => enviar<{ message: string }>('/ajustes', datos),
  validar: (tipo: ClaveHoja, desde: string, hasta: string) => enviar<ValidacionHojas>('/validar', { tipo, desde, hasta }),
  cancelarVenta: (operacionId: number, motivo: string) => enviar<{ message: string }>(`/ventas/${operacionId}/cancelar`, { motivo }),
  resolverDevolucion: (operacionId: number, resultado: 'DEVUELTAS' | 'NO_DEVUELTAS', motivo: string) => enviar<{ message: string }>(`/ventas/${operacionId}/devolucion`, { resultado, motivo }),
  guardarTaller: (datos: DatosTaller, id?: number) => enviar<{ message: string }>(`/talleres${id ? `/${id}` : ''}`, datos, id ? 'PUT' : 'POST'),
  guardarPuntoVenta: (datos: DatosPunto, id?: number) => enviar<{ message: string }>(`/puntos-venta${id ? `/${id}` : ''}`, datos, id ? 'PUT' : 'POST'),
  guardarProducto: (clave: ClaveHoja, productoFacturacionId: number) => enviar<{ message: string }>(`/tipos/${clave}`, { productoFacturacionId }, 'PUT'),
};
