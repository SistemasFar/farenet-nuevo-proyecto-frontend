import type { EstadoVentaHojas, MovimientoHojaTipo } from '../services/faregas-hojas.api';

export const TIPOS_PRODUCTO_VENTA = [
  ['TODOS', 'Todos'], ['CHIPS', 'Chips y porta chips'], ['GNV', 'Hojas GNV'], ['GLP', 'Hojas GLP'], ['CONFORMIDAD', 'Hojas de conformidad'],
] as const;

export const MOVIMIENTOS_HOJAS: Record<MovimientoHojaTipo, string> = {
  INGRESO: 'Ingreso', ANULACION_INGRESO: 'Anulación de ingreso', RESERVA: 'Reserva', LIBERACION: 'Liberación de reserva', VENTA: 'Venta',
  ANULACION_VENTA: 'Anulación de venta', DEVOLUCION: 'Devolución', NO_DEVUELTA: 'No devueltas', AJUSTE: 'Ajuste autorizado', CAMBIO_PRECIO: 'Cambio de precio',
};

export const ESTADOS_VENTA_HOJAS: Record<EstadoVentaHojas, string> = {
  RESERVADA: 'Reservadas', VENDIDA: 'Vendidas', LIBERADA: 'Liberadas', PENDIENTE_DEVOLUCION: 'Anulada: hojas por verificar', DEVUELTA: 'Devueltas al inventario',
};

/** Solo dígitos y hasta 15: los correlativos conservan sus ceros iniciales, por eso se manejan como texto. */
export const limpiarNumeroHoja = (valor: string) => valor.replace(/\D/g, '').slice(0, 15);

/** Cantidad del rango, o el motivo por el que no sirve. El servidor aplica las mismas reglas. */
export function evaluarRangoHojas(desde: string, hasta: string): { cantidad: number; error: string } {
  if (!desde || !hasta) return { cantidad: 0, error: '' };
  if (desde.length !== hasta.length) return { cantidad: 0, error: 'El número inicial y el final deben tener la misma cantidad de dígitos.' };
  const cantidad = Number(hasta) - Number(desde) + 1;
  if (Number(desde) < 1) return { cantidad: 0, error: 'El número inicial debe ser mayor que cero.' };
  if (cantidad < 1) return { cantidad: 0, error: 'El número final debe ser igual o mayor que el inicial.' };
  return { cantidad, error: '' };
}

export const rangoHojas = (desde: string, hasta: string) => (desde === hasta ? desde : `${desde}–${hasta}`);
export const soles = (valor: number) => `S/ ${valor.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** Importe exacto en céntimos: precio por cantidad, sin sumar IGV porque el precio ya lo incluye. */
export const importeHojas = (precio: number, cantidad: number) => Math.round(Math.round(precio * 100) * cantidad) / 100;
