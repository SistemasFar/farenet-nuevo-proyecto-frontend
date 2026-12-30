import type { VentaChipOperacion } from '../services/faregas-chips.api';
import { fechaHoraLima } from './fecha-hora-lima';
import { nombreUsuario } from './nombres-usuario';
import type { ExcelCellValue, ExcelColumn } from './exportar-excel';

/** Listado de ventas de inventario: una fila por venta, chips y hojas juntos. */
export const COLUMNAS_VENTAS_INVENTARIO: ExcelColumn[] = [
  { key: 'operacion', header: 'N° venta', width: 11 }, { key: 'fecha', header: 'Fecha y hora', width: 20, format: 'text' }, { key: 'sede', header: 'Sede', width: 16 },
  { key: 'tipoProducto', header: 'Tipo de producto', width: 22 }, { key: 'tipoHoja', header: 'Tipo de hoja', width: 20 }, { key: 'taller', header: 'Taller vendedor', width: 34 },
  { key: 'desde', header: 'Correlativo inicial', width: 19, format: 'text' }, { key: 'hasta', header: 'Correlativo final', width: 19, format: 'text' }, { key: 'chips', header: 'Códigos de chip', width: 34, format: 'text' },
  { key: 'cantidad', header: 'Cantidad', width: 11 }, { key: 'precio', header: 'Precio unitario', width: 16, format: 'decimal2' }, { key: 'total', header: 'Importe total', width: 15, format: 'decimal2' },
  { key: 'tipoDocumento', header: 'Tipo doc.', width: 11 }, { key: 'documento', header: 'DNI / RUC', width: 15, format: 'text' }, { key: 'cliente', header: 'Cliente', width: 38 }, { key: 'operador', header: 'Operador', width: 30 },
  { key: 'comprobante', header: 'Comprobante', width: 18 }, { key: 'estadoVenta', header: 'Estado de venta', width: 18 }, { key: 'estadoComprobante', header: 'Estado del comprobante', width: 22 },
];

export const filasVentasInventario = (ventas: VentaChipOperacion[]): Record<string, ExcelCellValue>[] => ventas.map((v) => {
  const cantidad = v.hojas ? v.hojas.cantidad : v.chips.length || (v.productos || []).reduce((s, p) => s + Number(p.cantidad), 0);
  return {
    operacion: v.operacionId, fecha: fechaHoraLima(v.creadoEn), sede: v.sede, tipoProducto: v.hojas ? 'Hojas para venta' : v.chips.length ? 'Chips y porta chips' : (v.productos || []).map((p) => p.descripcion).join(', '),
    tipoHoja: v.hojas?.nombre, taller: v.hojas?.taller, desde: v.hojas?.desde, hasta: v.hojas?.hasta, chips: v.chips.join(', '), cantidad,
    // En un rango con lotes de distinto precio es el promedio; el detalle por lote está en el reporte financiero.
    precio: cantidad ? Math.round((v.importeTotal / cantidad) * 100) / 100 : null, total: v.importeTotal,
    tipoDocumento: v.tipoDocumentoCliente, documento: v.documentoCliente, cliente: v.nombreCliente, operador: nombreUsuario(v.operador, ''),
    comprobante: v.facturacion?.nroComprobante, estadoVenta: v.estadoVenta, estadoComprobante: v.facturacion?.estado,
  };
});
