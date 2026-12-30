import { describe, expect, it } from 'vitest';
import { evaluarRangoHojas, importeHojas, limpiarNumeroHoja } from './hojas-venta';
import { filasVentasInventario } from './faregas-ventas-inventario-excel';
import { construirHojaVentasInventario } from './faregas-reporte-financiero';
import { resolverTipoProductoLinea, resolverUnidadMedidaSunatLine } from './faregas-documentos-emitidos-extendido';
import type { ReporteFinancieroResponse } from '../services/faregas-dashboard.api';
import type { VentaChipOperacion } from '../services/faregas-chips.api';

describe('Rango de hojas', () => {
  it('cuenta incluyendo los dos extremos y conserva los ceros iniciales', () => {
    expect(evaluarRangoHojas('1000', '1099')).toEqual({ cantidad: 100, error: '' });
    expect(evaluarRangoHojas('0999', '1000')).toEqual({ cantidad: 2, error: '' });
    expect(evaluarRangoHojas('7', '7').cantidad).toBe(1);
    expect(limpiarNumeroHoja(' 00-12a')).toBe('0012');
  });
  it('explica por qué un rango no sirve', () => {
    expect(evaluarRangoHojas('999', '1000').error).toContain('misma cantidad de dígitos');
    expect(evaluarRangoHojas('1020', '1019').error).toContain('igual o mayor');
    expect(evaluarRangoHojas('0', '5').error).toContain('mayor que cero');
    expect(evaluarRangoHojas('1000', '')).toEqual({ cantidad: 0, error: '' });
  });
  it('el importe es precio por cantidad, en céntimos exactos', () => {
    expect(importeHojas(5, 20)).toBe(100);
    expect(importeHojas(1.15, 3)).toBe(3.45);
  });
});

const reporte = {
  metadatos: { desde: '2026-12-01', hasta: '2026-12-31', usuarioExportador: '', plantas: ['98'] },
  operaciones: [{ id: 1, usuario_creacion: 'op' }, { id: 2 }, { id: 3 }],
  lineas: [
    { id: 1, operacion_id: 1, tipo_item: 'PRODUCTO', hoja_tipo: 'GNV', hoja_nombre: 'Hojas GNV', hoja_desde: '1090', hoja_hasta: '1099', hoja_taller: 'TALLER UNO', cantidad: 10, precio_unitario: 5, importe_total: 50 },
    { id: 2, operacion_id: 1, tipo_item: 'PRODUCTO', hoja_tipo: 'GNV', hoja_nombre: 'Hojas GNV', hoja_desde: '1100', hoja_hasta: '1109', hoja_taller: 'TALLER UNO', cantidad: 10, precio_unitario: 8, importe_total: 80 },
    { id: 3, operacion_id: 2, tipo_item: 'PRODUCTO', numero_chip: 'C1', cantidad: 1, precio_unitario: 180, importe_total: 180 },
    { id: 4, operacion_id: 3, tipo_item: 'SERVICIO', certificado_id: 9, cantidad: 1, precio_unitario: 80, importe_total: 80 },
  ],
  ventasDirectas: [], comprobantes: [{ id: 11, nombre_razon_social: 'CLIENTE', nro_documento: '20123456789', serie: 'F001', numero: 1, tipo_comprobante: 'FACTURA' }],
  ventasEmitidas: { operaciones: [
    { clave: 'OP-1', fecha: '2026-12-10', sede: 'SURCO', neto: 130, documentos: ['11'] },
    { clave: 'OP-2', fecha: '2026-12-10', sede: 'SURCO', neto: 0, documentos: [] },
    { clave: 'OP-3', fecha: '2026-12-10', sede: 'SURCO', neto: 80, documentos: [] },
  ] },
} as unknown as ReporteFinancieroResponse;

describe('Excel de ventas de inventario', () => {
  it('una fila por lote, sin certificados, y el total es el neto vigente', () => {
    const { rows } = construirHojaVentasInventario(reporte);
    expect(rows).toHaveLength(4);
    expect(rows[0]).toMatchObject({ tipoProducto: 'Hojas para venta', tipoHoja: 'Hojas GNV', tallerVendedor: 'TALLER UNO', correlativoInicial: '1090', correlativoFinal: '1099', cantidad: 10, precioUnitario: 5, neto: 50, documento: '20123456789', comprobante: 'F001-00000001' });
    expect(rows[1]).toMatchObject({ precioUnitario: 8, neto: 80 });
    expect(rows[2]).toMatchObject({ tipoProducto: 'Chips y porta chips', chip: 'C1', importe: 180, neto: 0 });
    expect(rows[3]).toMatchObject({ sede: 'TOTAL', cantidad: 20, neto: 130 });
  });
  it('«Hojas GNV» es mercadería: unidad NIU y no un certificado GNV', () => {
    const linea = { hoja_tipo: 'GNV', producto: 'HOJAS GNV', unidad: 'NIU', tipo_producto: 'GNV' };
    expect(resolverUnidadMedidaSunatLine(linea)).toBe('NIU');
    expect(resolverTipoProductoLinea(linea)).toBe('COMPLEMENTARIO VENTA DE PRODUCTO');
    expect(resolverUnidadMedidaSunatLine({ producto: 'CERTIFICADO GNV ANUAL', certificado_id: 1 })).toBe('ZZ');
  });
  it('el listado exporta chips y hojas en las mismas columnas, con la hora de Lima', () => {
    const base = { operacionId: 1, creadoEn: '2026-12-30T01:30:00Z', tipoDocumentoCliente: 'RUC', documentoCliente: '20123456789', nombreCliente: 'C', estadoVenta: 'PAGADO', sede: 'SURCO', facturacion: null };
    const [hojas, chips] = filasVentasInventario([
      { ...base, chips: [], importeTotal: 100, hojas: { tipo: 'GNV', nombre: 'Hojas GNV', desde: '1000', hasta: '1019', cantidad: 20, taller: 'T', puntoVenta: null, estado: 'VENDIDA' } },
      { ...base, chips: ['A', 'B'], importeTotal: 360 },
    ] as VentaChipOperacion[]);
    expect(hojas).toMatchObject({ tipoProducto: 'Hojas para venta', desde: '1000', hasta: '1019', cantidad: 20, precio: 5, taller: 'T' });
    expect(String(hojas.fecha)).toContain('29/12/2026');
    expect(chips).toMatchObject({ tipoProducto: 'Chips y porta chips', chips: 'A, B', cantidad: 2, precio: 180 });
  });
});
