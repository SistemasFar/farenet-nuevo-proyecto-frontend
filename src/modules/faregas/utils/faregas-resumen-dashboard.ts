import type { FiltrosDashboard, VentasEmitidasDashboard } from '../services/faregas-dashboard.api';
import { exportarExcelVariasHojas, type ExcelColumn, type ExcelSheetDefinition } from './exportar-excel';
import { nombreArchivo, periodoArchivo } from './nombre-archivo';
import { nombreUsuario } from './nombres-usuario';

const columnas = (...items: Array<[string, string, number?, ExcelColumn['format']?]>): ExcelColumn[] =>
  items.map(([key, header, width, format]) => ({ key, header, width, format }));
const moneda = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });

export function construirHojasResumenDashboard(data: VentasEmitidasDashboard): ExcelSheetDefinition[] {
  const { metadatos, totales, sedes, tipos, usuarios, inventario } = data;
  const metadata: Array<[string, string]> = [
    ['Empresa', metadatos.empresas.join(', ') || 'FAREGAS'],
    ['Período', `${metadatos.desde} al ${metadatos.hasta}`],
    ['Sede', metadatos.sedes.join(', ')],
    ['Generado por', nombreUsuario(metadatos.usuarioExportador)],
    ['Fecha de generación', new Date(metadatos.fechaGeneracion).toLocaleString('es-PE', { timeZone: 'America/Lima' })],
    ...(metadatos.usuarioEmisor ? [['Usuario emisor', nombreUsuario(metadatos.usuarioEmisor)] as [string, string]] : [])
  ];
  return [
    { name: 'Resumen Ejecutivo', title: 'FAREGAS — Resumen Dashboard', metadata,
      columns: columnas(['indicador', 'Indicador', 37], ['importe', 'Importe (S/)', 19, 'currency'], ['cantidad', 'Cantidad', 15], ['criterio', 'Criterios de cálculo', 90]),
      rows: [
        { indicador: 'Venta neta emitida', importe: totales.neto, criterio: 'Facturas y boletas emitidas por fecha fiscal de Lima. Se excluyen borradores y ventas sin comprobante.' },
        { indicador: 'Comprobantes emitidos', cantidad: totales.comprobantes, criterio: 'Cada documento se cuenta una vez. Pendiente SUNAT se muestra según su estado fiscal.' },
        { indicador: 'Certificados emitidos', cantidad: totales.certificados, criterio: 'Las cortesías emitidas cuentan como certificados y aportan S/ 0.00 de venta.' },
        ...(inventario ? [{ indicador: 'Ventas de inventario (chips y hojas)', importe: inventario.neto, cantidad: inventario.cantidad, criterio: 'Ya incluidas en la venta neta. Una venta anulada no suma unidades ni importe.' }] : []),
        { indicador: 'Descuentos + NC / Anulaciones', importe: totales.reducciones, criterio: 'Descuentos aplicados y ajustes fiscales efectivos, sin descontar dos veces una reversión.' }
      ]
    },
    { name: 'Detalle por sede', title: 'Conciliación por sede', metadata,
      columns: columnas(['sede', 'Sede', 27], ['bruto', 'Bruto emitido (S/)', 19, 'currency'], ['descuentos', 'Descuentos (S/)', 19, 'currency'],
        ['ajustes', 'NC / Anulaciones (S/)', 22, 'currency'], ['neto', 'Venta neta (S/)', 20, 'currency']),
      rows: [...sedes, { sede: 'TOTAL', bruto: totales.bruto, descuentos: totales.descuentos, ajustes: totales.ajustes, neto: totales.neto }]
    },
    { name: 'Detalle por usuario', title: 'Comprobantes y ventas por emisor', metadata,
      columns: columnas(['usuario', 'Usuario emisor', 27], ['neto', 'Venta neta (S/)', 20, 'currency'],
        ['comprobantes', 'Comprobantes', 16], ['certificados', 'Certificados', 16],
        ['duplicados', 'Duplicados', 15], ['productos', 'Chips / Hojas', 16]),
      rows: usuarios.map(u => ({ ...u, usuario: nombreUsuario(u.usuario, 'Sin registro') }))
    },
    { name: 'Detalle por tipo', title: 'Composición de ventas emitidas', metadata: [...metadata, ['NC y anulaciones aplicadas', moneda.format(totales.ajustes)],
      ['Cobrado asociado', moneda.format(totales.cobrado)], ['Saldo pendiente', moneda.format(totales.saldo)]],
      columns: columnas(['tipo', 'Tipo', 28], ['cantidad', 'Cantidad', 15], ['neto', 'Venta neta (S/)', 20, 'currency'], ['participacion', 'Participación (%)', 19, 'decimal2']),
      rows: [...tipos.map(t => ({ ...t })),
        ...(inventario ? [{ tipo: 'Subtotal inventario (chips y hojas)', cantidad: inventario.cantidad, neto: inventario.neto }] : []),
        { tipo: 'TOTAL GENERAL', neto: totales.neto }]
    }
  ];
}

export function exportarResumenDashboard(data: VentasEmitidasDashboard, filtros: FiltrosDashboard, sede?: string) {
  if (!data?.totales) throw new Error('El servidor no devolvió el resumen del Dashboard.');
  exportarExcelVariasHojas(nombreArchivo('Resumen_Dashboard', sede || filtros.plantaKey || filtros.alcance, periodoArchivo(filtros.desde, filtros.hasta)), construirHojasResumenDashboard(data));
}
