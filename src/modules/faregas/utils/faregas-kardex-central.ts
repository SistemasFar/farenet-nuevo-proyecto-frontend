import type { MovimientoCentral, SerieCentral } from '../services/faregas-correlativos-sede.api';
import { nombreCorrelativo } from './correlativo-dg';
import type { ExcelCellValue, ExcelColumn, ExcelSheetDefinition } from './exportar-excel';

/** Kardex de certificados del Almacén central: una hoja por tipo, con las columnas del control en Excel que ya se usaba. */
const COLUMNAS: ExcelColumn[] = [
  { key: 'fechaIngreso', header: 'Fecha', width: 30, format: 'text' }, { key: 'ingreso', header: 'Ingreso', width: 12 },
  { key: 'fecha', header: 'Fecha', width: 13, format: 'text' }, { key: 'desde', header: 'Del número', width: 13 }, { key: 'hasta', header: 'Al número', width: 13 },
  { key: 'cantidad', header: 'Cantidad', width: 11 }, { key: 'tipo', header: 'Tipo', width: 20 }, { key: 'descripcion', header: 'Descripción', width: 26 },
  { key: 'observacion', header: 'Observación', width: 44 },
];

type Fila = Record<string, ExcelCellValue>;
const fecha = (valor: string) => new Date(valor).toLocaleDateString('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric' });
const sumar = (filas: Fila[], clave: string) => filas.reduce((total, fila) => total + Number(fila[clave] || 0), 0);

export const hojasKardexCentral = (series: SerieCentral[], movimientos: MovimientoCentral[]): ExcelSheetDefinition[] => series.map((serie) => {
  const propios = movimientos.filter((m) => m.serie === serie.serie && m.recurso === 'CORRELATIVO').sort((a, b) => a.id - b.id);
  // Un reinicio de ciclo retira lo que quedaba: resta de los ingresos con su propio nombre, no como rectificación.
  const ingresos: Fila[] = propios.filter((m) => (m.tipo === 'RECEPCION' && !m.anulado) || m.tipo === 'REINICIO')
    .map((m) => (m.tipo === 'REINICIO' ? { fechaIngreso: `Reinicio de ciclo ${fecha(m.registradoEn)}`, ingreso: m.entrada - m.salida }
      : { fechaIngreso: fecha(m.registradoEn), ingreso: m.entrada }));
  const despachos: Fila[] = propios.filter((m) => m.tipo === 'DISTRIBUCION' || m.tipo === 'DEVOLUCION').map((m) => ({
    fecha: fecha(m.registradoEn), desde: m.numeroDesde, hasta: m.numeroHasta, cantidad: m.salida - m.entrada,
    tipo: m.tipo === 'DISTRIBUCION' ? 'Distribución a sede' : 'Devolución de sede', descripcion: m.destino,
    observacion: [m.documento, m.observacion].filter(Boolean).join('. '),
  }));
  // Una rectificación vuelve a entregar números corregidos: se muestra aparte para que los totales sean los del almacén.
  const rectificado = serie.distribuidos.CORRELATIVO - sumar(despachos, 'cantidad');
  if (rectificado) despachos.push({ cantidad: rectificado, tipo: 'Rectificación', observacion: 'Números reemplazados por una rectificación de correlativos' });
  const ingresoRectificado = serie.ingresos.CORRELATIVO - sumar(ingresos, 'ingreso');
  if (ingresoRectificado) ingresos.push({ fechaIngreso: 'Rectificación', ingreso: ingresoRectificado });

  const filas: Fila[] = Array.from({ length: Math.max(ingresos.length, despachos.length) }, (_, i) => ({ ...ingresos[i], ...despachos[i] }));
  return {
    name: nombreCorrelativo(serie.serie),
    title: `KARDEX DE CORRELATIVOS ${nombreCorrelativo(serie.serie)}`,
    metadata: [
      ['Ingreso Proveedor', serie.ingresos.CORRELATIVO], ['Distribución Sedes', serie.distribuidos.CORRELATIVO], ['Stock Almacén', serie.central.CORRELATIVO],
    ],
    groupHeaders: [{ header: 'Ingreso', start: 1, end: 2 }, { header: 'Despachos', start: 3, end: 9 }],
    headerRow: 7,
    columns: COLUMNAS,
    rows: [...filas, { fechaIngreso: 'TOTAL', ingreso: sumar(ingresos, 'ingreso'), cantidad: sumar(despachos, 'cantidad') }],
    totalsRow: true,
  };
});
