import { expect, it } from 'vitest';
import type { MovimientoCentral, SerieCentral } from '../services/faregas-correlativos-sede.api';
import { hojasKardexCentral } from './faregas-kardex-central';

const recursos = (CORRELATIVO: number) => ({ CORRELATIVO, HOJA: 0, STICKER: 0 });
const serie = (ingresos: number, distribuidos: number) => ({
  serie: '41', nombre: 'GLP', ingresos: recursos(ingresos), distribuidos: recursos(distribuidos), central: recursos(ingresos - distribuidos),
}) as SerieCentral;
let id = 0;
const mov = (datos: Partial<MovimientoCentral>) => ({
  id: ++id, serie: '41', recurso: 'CORRELATIVO', registradoEn: '2026-12-01T15:00:00Z', entrada: 0, salida: 0, anulado: false,
  numeroDesde: null, numeroHasta: null, destino: null, documento: null, observacion: null, ...datos,
}) as MovimientoCentral;

it('una hoja por tipo con ingresos, despachos y totales iguales a los del almacén', () => {
  const [hoja] = hojasKardexCentral([serie(1000, 150)], [
    mov({ tipo: 'DISTRIBUCION', salida: 200, numeroDesde: 1, numeroHasta: 200, destino: 'SURCO', observacion: 'CARGO OK' }),
    mov({ tipo: 'RECEPCION', entrada: 1000 }), mov({ tipo: 'RECEPCION', entrada: 500, anulado: true }), mov({ tipo: 'ANULACION', salida: 500 }),
    mov({ tipo: 'DEVOLUCION', entrada: 50, numeroDesde: 151, numeroHasta: 200, destino: 'SURCO' }),
    mov({ tipo: 'DISTRIBUCION', recurso: 'HOJA', salida: 200, destino: 'SURCO' }), mov({ serie: '22', tipo: 'RECEPCION', entrada: 9 }),
  ]);
  expect(hoja.metadata).toEqual([['Ingreso Proveedor', 1000], ['Distribución Sedes', 150], ['Stock Almacén', 850]]);
  expect(hoja.rows).toEqual([
    { fechaIngreso: '01/12/2026', ingreso: 1000, fecha: '01/12/2026', desde: 1, hasta: 200, cantidad: 200, tipo: 'Distribución a sede', descripcion: 'SURCO', observacion: 'CARGO OK' },
    { fecha: '01/12/2026', desde: 151, hasta: 200, cantidad: -50, tipo: 'Devolución de sede', descripcion: 'SURCO', observacion: '' },
    { fechaIngreso: 'TOTAL', ingreso: 1000, cantidad: 150 },
  ]);
});

it('los números reentregados por una rectificación no inflan lo distribuido', () => {
  const [hoja] = hojasKardexCentral([serie(100, 100)], [
    mov({ tipo: 'RECEPCION', entrada: 100 }), mov({ tipo: 'DISTRIBUCION', salida: 100 }), mov({ tipo: 'DISTRIBUCION', salida: 100 }),
  ]);
  expect(hoja.rows.at(-1)).toMatchObject({ ingreso: 100, cantidad: 100 });
  expect(hoja.rows.at(-2)).toMatchObject({ cantidad: -100, tipo: 'Rectificación' });
});

it('un reinicio de ciclo sale con su nombre y deja los totales del almacén', () => {
  const [hoja] = hojasKardexCentral([serie(100, 100)], [
    mov({ tipo: 'RECEPCION', entrada: 1001 }), mov({ tipo: 'DISTRIBUCION', salida: 100 }), mov({ tipo: 'REINICIO', salida: 901 }),
  ]);
  expect(hoja.rows).toMatchObject([{ ingreso: 1001, cantidad: 100 }, { fechaIngreso: 'Reinicio de ciclo 01/12/2026', ingreso: -901 }, { fechaIngreso: 'TOTAL', ingreso: 100, cantidad: 100 }]);
});
