import { describe, expect, it } from 'vitest';
import type { ReporteFinancieroResponse } from '../services/faregas-dashboard.api';
import { crearExcelVariasHojasBytes } from './exportar-excel';
import {
  construirFilasConsolidadoVigente, construirFilasReporteFinancieroBase, construirHojaAnulados, construirHojaConsolidado,
  construirHojaNotasCredito, obtenerColumnasReporteFinanciero
} from './faregas-reporte-financiero';

const ENCABEZADOS = [
  'Ejecutivo (FT ,BV)', 'Marca Vehículo (BV ,FT)', 'Modelo Vehículo (FT ,BV)', 'Motor Vehículo (FT ,BV)',
  'Numero Certificado (BV ,NC ,ND ,FT)', 'Placa (FT ,BV)',
  'Referencia de pago (ND ,BV ,FT ,NC)', 'Teléfono (ND ,FT ,BV ,NC)', 'Tipo Vehículo (BV ,FT)',
  // Venta de hojas: siempre después de las nueve anteriores.
  'Tipo de hoja', 'Taller vendedor', 'Correlativo inicial', 'Correlativo final'
];
const vehiculo = { vehiculo_placa: 'ABC123', vehiculo_marca: 'TOYOTA', vehiculo_modelo: 'YARIS', vehiculo_motor: '2NZ000777', vehiculo_tipo: 'M1' };
const doc = (id: number, operacion_id: number, tipo: string, importe: number, extra = {}) => ({
  id, operacion_id, tipo_comprobante: tipo, nro_comprobante: `${tipo[0]}001-${id}`, estado: 'ACEPTADO', aceptada_sunat: true,
  importe_total: importe, telefono: `90000000${operacion_id}`, ...extra
});
const CHIP = `CHIP${'0'.repeat(39)}1`;
const datos = (): ReporteFinancieroResponse => ({
  metadatos: { desde: '2026-12-01', hasta: '2026-12-31', fechaGeneracion: '', usuarioExportador: 'tester', plantas: ['98'], razonSocialEmisor: '', rucEmisor: '' },
  sedes: [{ planta_key: '98', planta_nombre: 'SURCO' }],
  operaciones: [1, 2, 3, 4, 5, 6].map((id) => ({ id, planta_nombre: 'SURCO', fecha_creacion: '2026-12-10T15:00:00Z', estado: 'FACTURADO', importe_total: 100 })),
  lineas: [
    { id: 1, operacion_id: 1, tipo_item: 'SERVICIO', certificado_id: 11, certificado_estado: 'EMITIDO', importe_total: 100, numero_certificado: 'DG-39-000001', ...vehiculo },
    { id: 2, operacion_id: 2, tipo_item: 'PRODUCTO', importe_total: 30, numero_chip: CHIP },
    { id: 3, operacion_id: 3, tipo_item: 'SERVICIO', certificado_id: 13, certificado_estado: 'EMITIDO', importe_total: 100, numero_certificado: 'DG-22-000001', ...vehiculo },
    { id: 4, operacion_id: 3, tipo_item: 'PRODUCTO', importe_total: 30 },
    { id: 5, operacion_id: 4, tipo_item: 'SERVICIO', certificado_id: 14, certificado_estado: 'EMITIDO', importe_total: 90,
      numero_certificado: 'DG-41-000001', numero_certificado_vigente: 'DG-41-000003', ...vehiculo },
    { id: 6, operacion_id: 5, tipo_item: 'SERVICIO', certificado_id: 15, certificado_estado: 'EMITIDO', importe_total: 80, numero_certificado: 'DG-41-000009', ...vehiculo },
    { id: 7, operacion_id: 6, tipo_item: 'SERVICIO', duplicado_id: 4, certificado_id: null, importe_total: 20, numero_certificado: 'DG-41-000003', ...vehiculo }
  ],
  ventasDirectas: [{ id: 7, planta_nombre: 'SURCO', fecha_creacion: '2026-12-10T15:00:00Z', estado: 'FACTURADO', importe_total: 30, detalle_id: 71, importe_detalle: 30, cantidad: 1 }],
  comprobantes: [
    doc(101, 1, 'FACTURA', 100), doc(102, 2, 'BOLETA', 30), doc(103, 3, 'BOLETA', 130), doc(104, 4, 'FACTURA', 90),
    doc(105, 5, 'BOLETA', 80, { notas_credito: 'BC01-1', cantidad_notas_credito: 1, estado_nota_credito: 'ACEPTADO', tipo_afectacion_nota_credito: 'PARCIAL', importe_nota_credito: 10, nota_credito_parcial_total: 10 }),
    doc(106, 6, 'BOLETA', 20), { ...doc(107, 7, 'BOLETA', 30), operacion_id: null, venta_id: 7 }
  ],
  ordenes: [{ id: 201, operacion_id: 1 }, { id: 202, operacion_id: 2 }, { id: 207, venta_id: 7 }],
  pagos: [
    { id: 1, orden_pago_id: 201, estado: 'CAN', tipocontado_key: 'BANCO', importe: 60, nrooperacionbanco: '000123' },
    { id: 2, orden_pago_id: 201, estado: 'CAN', tipocontado_key: 'TARJETA', importe: 40, nrooperaciontarjeta: '998877' },
    { id: 3, orden_pago_id: 201, estado: 'REV', tipocontado_key: 'TARJETA', importe: 40, nrooperaciontarjeta: 'REVERTIDO' },
    { id: 4, orden_pago_id: 202, estado: 'CAN', tipocontado_key: 'EFECTIVO', importe: 30 },
    { id: 5, orden_pago_id: 207, estado: 'CAN', tipocontado_key: 'TARJETA', importe: 30, nrooperaciontarjeta: '555' }
  ],
  descuentos: [
    { id: 1, orden_pago_id: 201, estado: 'APLICADO', importe_descuento: 10, nombre_descuento: 'ALIANZA NORTE', tipo_descuento: 'ALIANZA', ejecutivo: 'ANA PEREZ' },
    { id: 2, facturacion_id: 102, estado: 'APLICADO', importe_descuento: 5, tipo_descuento: 'CUPON' },
    { id: 3, orden_pago_id: 201, estado: 'ANULADO', importe_descuento: 10, nombre_descuento: 'NO APLICADO', ejecutivo: 'OTRO' }
  ],
  ajustes: []
});
const fila = (clave: string, data = datos()) => construirHojaConsolidado(data).rows.find((row) => row.operacion === clave)!;

describe('Consolidado_Datos: 9 columnas de datos relacionados', () => {
  it('las agrega al final, en el orden pedido y como texto, sin tocar las anteriores ni las otras hojas', () => {
    const { columns } = construirHojaConsolidado(datos());
    const previas = obtenerColumnasReporteFinanciero();
    expect(columns.slice(0, previas.length)).toEqual(previas);
    expect(columns.slice(previas.length).map((c) => c.header)).toEqual(ENCABEZADOS);
    expect(columns.slice(previas.length).every((c) => c.format === 'text' && !c.hidden)).toBe(true);
    for (const hoja of [construirHojaAnulados(datos()), construirHojaNotasCredito(datos())]) {
      expect(hoja.columns.some((c) => ENCABEZADOS.includes(c.header))).toBe(false);
    }
  });

  it('factura de certificado con descuento y varios pagos: una sola fila y sin pagos ni descuentos revertidos', () => {
    expect(construirHojaConsolidado(datos()).rows.filter((row) => row.operacion === 'OP-1')).toHaveLength(1);
    expect(fila('OP-1')).toMatchObject({
      ejecutivo: 'ANA PEREZ', marcaVehiculo: 'TOYOTA', modeloVehiculo: 'YARIS', motorVehiculo: '2NZ000777',
      numeroCertificadoRelacionado: 'DG-39-000001', placaRelacionada: 'ABC123',
      referenciaPago: '000123, 998877', telefono: '900000001', tipoVehiculo: 'M1'
    });
  });

  it('venta solo de chip: aparece sin vehículo ni certificado y con lo que sí existe', () => {
    const sinVehiculo = { marcaVehiculo: '', modeloVehiculo: '', motorVehiculo: '', numeroCertificadoRelacionado: '', placaRelacionada: '', tipoVehiculo: '' };
    expect(fila('OP-2')).toMatchObject({ ...sinVehiculo, telefono: '900000002', referenciaPago: '', chip: CHIP });
    expect(fila('VD-7')).toMatchObject({ ...sinVehiculo, telefono: '900000007', referenciaPago: '555' });
  });

  it('toma la referencia real del extendido aun cuando el resumen de ventas omite pagos', () => {
    const data = datos();
    const base = construirHojaConsolidado(data);
    const sinPagos = { ...data, pagos: [] };
    const cabeceras = [
      { facturacion_id: 101, operacion_id: 1, referencia_pago_detallada: 'Yape: 000123 | Tarjeta de débito: 998877' },
      { facturacion_id: 101, operacion_id: 1, referencia_pago_detallada: 'Yape: 000123' },
      { facturacion_id: 107, venta_id: 7, referencia_pago_detallada: 'Transferencia o depósito bancario: 000555' },
      { facturacion_id: 103, operacion_id: 3, referencia_pago_detallada: null }
    ];
    const hoja = construirHojaConsolidado(sinPagos, 'Consolidado_Datos', cabeceras);
    const encontrar = (clave: string) => hoja.rows.find(row => row.operacion === clave);
    expect(encontrar('OP-1')?.referenciaPago).toBe('Yape: 000123 | Tarjeta de débito: 998877');
    expect(encontrar('VD-7')?.referenciaPago).toBe('Transferencia o depósito bancario: 000555');
    expect(encontrar('OP-3')?.referenciaPago).toBe('');
    expect(hoja.rows.filter(row => row.operacion === 'OP-1')).toHaveLength(1);
    expect(encontrar('OP-1')?.importeNeto).toBe(base.rows.find(row => row.operacion === 'OP-1')?.importeNeto);
  });

  it('ejecutivo: manda el asignado en el descuento; si no hay, quien atendió si es ejecutivo; nunca el cajero', () => {
    const data = datos();
    data.lineas[0].ejecutivo_atencion = 'QUIEN ATENDIO';
    data.lineas[2].ejecutivo_atencion = 'LUIS ROJAS';
    data.comprobantes.find((d) => d.id === 107)!.ejecutivo_atencion = 'ROSA DIAZ';
    expect(fila('OP-1', data).ejecutivo).toBe('ANA PEREZ');
    expect(fila('OP-3', data).ejecutivo).toBe('LUIS ROJAS');
    expect(fila('VD-7', data).ejecutivo).toBe('ROSA DIAZ');
    data.operaciones[3].usuario_creacion = 'cajero';
    expect(fila('OP-4', data).ejecutivo).toBe('');
  });

  it('certificado más chip conserva el vehículo y no duplica importes', () => {
    expect(fila('OP-3')).toMatchObject({ placaRelacionada: 'ABC123', numeroCertificadoRelacionado: 'DG-22-000001', importeNeto: 130 });
  });

  it('certificado reemplazado: conserva el número del comprobante e indica el vigente; el duplicado muestra el suyo', () => {
    expect(fila('OP-4')).toMatchObject({ certificado: 'DG-41-000001', numeroCertificadoRelacionado: 'DG-41-000001 (reemplazado por DG-41-000003)' });
    expect(fila('OP-6')).toMatchObject({ numeroCertificadoRelacionado: 'DG-41-000003', placaRelacionada: 'ABC123' });
  });

  it('una venta con nota de crédito sigue excluida de los ingresos vigentes, salvo que el servidor la informe como emitida', () => {
    expect(fila('OP-5')).toBeUndefined();
    const data = datos();
    data.ventasEmitidas = {
      totales: { bruto: 80, descuentos: 0, ajustes: 10, reducciones: 10, neto: 70, comprobantes: 1, certificados: 1, cortesias: 0, cobrado: 0, saldo: 70 },
      operaciones: [{ clave: 'OP-5', fecha: '2026-12-10', sede: 'SURCO', bruto: 80, descuentos: 0, ajustes: 10, neto: 70, comprobantes: 1, cobrado: 0, saldo: 70, documentos: ['105'] }]
    };
    expect(fila('OP-5', data)).toMatchObject({ numeroCertificadoRelacionado: 'DG-41-000009', telefono: '900000005', importeNeto: 70, numeroNotaCredito: 'BC01-1' });
  });

  it('un comprobante antiguo sin detalle comercial usa su propio certificado', () => {
    const data = datos();
    data.comprobantes.push({ id: 900, certificado_id: 77, tipo_comprobante: 'BOLETA', numero_certificado: 'DG-41-000077', telefono: '911', ...vehiculo });
    data.ventasEmitidas = {
      totales: { bruto: 50, descuentos: 0, ajustes: 0, reducciones: 0, neto: 50, comprobantes: 1, certificados: 1, cortesias: 0, cobrado: 0, saldo: 50 },
      operaciones: [{ clave: 'CE-77', fecha: '2026-12-10', sede: 'SURCO', bruto: 50, descuentos: 0, ajustes: 0, neto: 50, comprobantes: 1, cobrado: 0, saldo: 50, documentos: ['900'] }]
    };
    expect(fila('CE-77', data)).toMatchObject({ numeroCertificadoRelacionado: 'DG-41-000077', marcaVehiculo: 'TOYOTA', telefono: '911' });
  });

  it('filas, importes y totales son idénticos a los de antes de agregar las columnas', () => {
    const antes = construirFilasConsolidadoVigente(construirFilasReporteFinancieroBase(datos()));
    const previas = obtenerColumnasReporteFinanciero().map((c) => c.key);
    const soloPrevias = (rows: typeof antes) => rows.map((row) => previas.map((key) => row[key]));
    expect(soloPrevias(construirHojaConsolidado(datos()).rows)).toEqual(soloPrevias(antes));
    expect(antes.at(-2)).toMatchObject({ sede: 'TOTAL VENTAS VIGENTES', importeNeto: 400 });
  });

  it('el autofiltro del archivo abarca las columnas nuevas', async () => {
    const hoja = construirHojaConsolidado(datos());
    const xml = new TextDecoder().decode(await crearExcelVariasHojasBytes([hoja]));
    let n = hoja.columns.length, letra = '';
    while (n) { letra = String.fromCharCode(65 + (n - 1) % 26) + letra; n = Math.floor((n - 1) / 26); }
    expect(xml).toMatch(new RegExp(`<autoFilter ref="A7:${letra}\\d+"`));
    expect(xml).toContain(CHIP);
  });
});
