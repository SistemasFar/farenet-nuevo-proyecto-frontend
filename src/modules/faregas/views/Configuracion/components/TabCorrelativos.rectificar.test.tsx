// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { exportarExcel } from '../../../utils/exportar-excel';
import TabCorrelativos from './TabCorrelativos';

vi.mock('sweetalert2', () => ({ default: { fire: vi.fn() } }));
vi.mock('../../../utils/exportar-excel', () => ({ exportarExcel: vi.fn() }));

const catalogo = (rectificacion?: object) => ({
  instalado: true, umbralBajo: 10, permisos: {}, sedes: [{ key: 'P1', nombre: 'SURCO' }], rectificacion,
  tipos: [{ clave: 'GLP_ANUAL', codigo: '41', nombre: 'GLP Anual', ancho: 6, activo: true }],
});
const vista = (cambios: object = {}, totales: object = {}) => ({
  tipoCertificado: 'GLP_ANUAL', serie: '41', original: { desde: 1, hasta: 10, cantidad: 10 }, nuevo: { desde: 101, hasta: 110, cantidad: 10 }, destino: 'MISMAS_SEDES',
  mismaCantidad: true, tramos: [{ plantaKey: 'P1', sede: 'SURCO', estado: 'VIGENTE', desde: 1, hasta: 10, consumidos: 2, disponibles: 8, nuevoDesde: 101, nuevoHasta: 110 }],
  totales: { enCentral: 0, enSedes: 8, consumidos: 2, certificados: 2, comprobantes: 2, yaResueltos: 0, porAnular: 1, porNotaCredito: 1, manuales: 0, ...totales },
  documentos: [
    { certificadoId: 5, numero: 'DG-41-000001', sede: 'SURCO', placa: 'ABC123', estadoCertificado: 'EMITIDO', comprobante: 'BBB1-00000001', fechaComprobante: '2026-12-20', importe: 90, via: 'NOTA_CREDITO', mensaje: null },
    { certificadoId: 6, numero: 'DG-41-000002', sede: 'SURCO', placa: null, estadoCertificado: 'EMITIDO', comprobante: 'BBB1-00000002', fechaComprobante: '2026-12-22', importe: 90, via: 'ANULACION', mensaje: null },
  ],
  impacto: { central: { saldo: 0, salida: 0, entrada: 10, distribuidos: 10, saldoFinal: 0 },
    sedes: [{ plantaKey: 'P1', sede: 'SURCO', saldo: 8, salida: 8, entrada: 10, saldoFinal: 10, hojas: 8, stickers: 8, reservados: 0, enEspera: 0 }] },
  permisosFaltantes: [], huella: 'h1', ...cambios,
});
const progreso = (cambios: object = {}) => ({ total: 2, resueltos: 0, pendientes: 2, enProceso: 0, errores: 0, intervencion: 0, ...cambios });
const documento = (cambios: object = {}) => ({ id: 1, certificadoId: 5, numero: 'DG-41-000001', sede: 'SURCO', comprobante: 'BBB1-00000001', via: 'ANULACION', estado: 'RESUELTO',
  solicitudId: 9, intentos: 1, codigo: 'ANULADO', mensaje: 'Certificado anulado.', actualizadoEn: '2026-12-22T15:00:00Z', notaCredito: null, ...cambios });
const detalle = (cambios: object = {}) => ({
  id: 7, serie: '41', tipoCertificado: 'GLP_ANUAL', original: { desde: 1, hasta: 10 }, nuevo: { desde: 101, hasta: 110 }, destino: 'MISMAS_SEDES', motivo: 'Mal digitado',
  estado: 'EN_PROCESO', error: null, usuario: 'lab', creadaEn: '2026-12-22T15:00:00Z', completadaPor: null, completadaEn: null,
  tramos: [{ plantaKey: 'P1', sede: 'SURCO', desde: 1, hasta: 10, consumidos: 2, retirados: 8, nuevoDesde: null, nuevoHasta: null }],
  documentos: [documento(), documento({ id: 2, numero: 'DG-41-000002', estado: 'ERROR', mensaje: 'Sin respuesta del proveedor.' })],
  eventos: [], movimientos: [{ registradoEn: '2026-12-22T15:00:00Z', lugar: 'SURCO', tipo: 'RECTIFICACION', entrada: 0, salida: 8, saldo: 0, desde: 3, hasta: 10, usuario: 'lab' }],
  progreso: progreso({ resueltos: 1, pendientes: 0, errores: 1 }), ...cambios,
});

let root: Root;
let host: HTMLDivElement;
let respuestas: Record<string, unknown>;
let peticiones: { ruta: string; cuerpo: Record<string, unknown> }[];
const esperar = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const boton = (texto: string) => [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === texto || b.title === texto)!;
const pulsar = async (e: HTMLElement) => { await act(async () => { e.click(); }); await esperar(); };
const campo = (etiqueta: string) => [...host.querySelectorAll('label')].find((l) => l.textContent?.startsWith(etiqueta))!.querySelector('input, select, textarea') as HTMLInputElement;
const escribir = async (e: HTMLInputElement, valor: string) => {
  const p = e instanceof HTMLSelectElement ? HTMLSelectElement : e instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
  await act(async () => {
    Object.getOwnPropertyDescriptor(p.prototype, 'value')!.set!.call(e, valor);
    e.dispatchEvent(new Event(e instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
  });
};
const montar = async () => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => { root.render(<TabCorrelativos />); });
  await esperar();
};
const abrir = async () => {
  await montar();
  await pulsar(boton('Rectificar correlativos'));
};
const revisar = async () => {
  await escribir(campo('Tipo de correlativo'), 'GLP_ANUAL');
  for (const [etiqueta, valor] of [['Original: desde', '1'], ['Original: hasta', '10'], ['Corregido: desde', '101'], ['Corregido: hasta', '110']]) await escribir(campo(etiqueta), valor);
  await pulsar(boton('Ver qué cambia'));
};
const enviadas = (final: string) => peticiones.filter((p) => p.ruta.endsWith(final)).map((p) => p.cuerpo);
const confirmarBoton = () => host.querySelector<HTMLButtonElement>('[aria-label="Vista previa de la rectificación"] button[type="submit"]');

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  sessionStorage.setItem('faregasAccessToken', 'token-de-prueba');
  vi.mocked(exportarExcel).mockReset();
  peticiones = [];
  respuestas = {
    'GET catalogo': catalogo({ instalado: true, permitido: true }), 'GET disponibilidad': [], 'GET movimientos': { total: 0, pagina: 1, limite: 50, filas: [] },
    'GET rectificaciones': [], 'POST vista-previa': vista(), 'POST rectificaciones': { id: 7, estado: 'EN_PROCESO' }, 'GET 7': detalle(),
  };
  vi.stubGlobal('fetch', vi.fn(async (url: string, opciones: RequestInit = {}) => {
    const ruta = url.split('/faregas')[1];
    if (opciones.body) peticiones.push({ ruta, cuerpo: JSON.parse(String(opciones.body)) });
    const valor = respuestas[`${opciones.method || 'GET'} ${ruta.split('?')[0].split('/').pop()}`];
    const r = (Array.isArray(valor) && ruta.endsWith('/procesar') ? valor.shift() : valor) as { status?: number };
    return new Response(JSON.stringify(r?.status ? r : { ok: true, data: r }), { status: r?.status || 200 });
  }));
});
afterEach(async () => { await act(async () => { root.unmount(); }); host.remove(); sessionStorage.clear(); vi.unstubAllGlobals(); });

describe('Rectificar correlativos', () => {
  it('solo aparece con el permiso y la base actualizada', async () => {
    for (const estado of [undefined, { instalado: true, permitido: false }, { instalado: false, permitido: true }]) {
      respuestas['GET catalogo'] = catalogo(estado);
      await montar();
      expect(boton('Rectificar correlativos')).toBeUndefined();
      await act(async () => { root.unmount(); });
      host.remove();
    }
    respuestas['GET catalogo'] = catalogo({ instalado: true, permitido: true });
    await montar();
    expect(boton('Rectificar correlativos')).toBeTruthy();
  });

  it('muestra la vista previa y no guarda hasta tener motivo y confirmación', async () => {
    await abrir();
    await pulsar(boton('Ver qué cambia'));
    expect(host.textContent).toContain('Indica el tipo de certificado y los cuatro números.');
    await revisar();
    expect(enviadas('/vista-previa')).toEqual([{ tipoCertificado: 'GLP_ANUAL', originalInicio: 1, originalFin: 10, nuevoInicio: 101, nuevoFin: 110 }]);
    for (const texto of ['DG-41-000001', 'BBB1-00000001', 'Nota de crédito', 'Anulación', 'SURCO', '101 - 110', 'no vuelven al inventario']) expect(host.textContent).toContain(texto);
    expect(confirmarBoton()!.disabled).toBe(true);
    await escribir(campo('Motivo'), '   ');
    await pulsar(campo('Revisé la vista previa'));
    expect(confirmarBoton()!.disabled).toBe(true);
    await escribir(campo('Motivo'), 'Mal digitado');
    expect(confirmarBoton()!.disabled).toBe(false);
    expect(enviadas('/rectificaciones')).toEqual([]);
  });

  it('al confirmar envía lo revisado y procesa por lotes hasta terminar', async () => {
    respuestas['POST procesar'] = [
      { estado: 'EN_PROCESO', procesados: 1, progreso: progreso({ resueltos: 1, pendientes: 1 }) },
      { estado: 'COMPLETADA', procesados: 1, progreso: progreso({ resueltos: 2, pendientes: 0 }) }];
    respuestas['GET 7'] = detalle({ estado: 'COMPLETADA', completadaPor: 'lab', completadaEn: '2026-12-22T15:10:00Z', progreso: progreso({ resueltos: 2, pendientes: 0 }) });
    await abrir();
    await revisar();
    await escribir(campo('Motivo'), 'Mal digitado');
    await pulsar(campo('Revisé la vista previa'));
    await pulsar(confirmarBoton()!);
    await esperar();
    const [envio] = enviadas('/rectificaciones');
    expect(envio).toMatchObject({ huella: 'h1', motivo: 'Mal digitado', confirmacion: true, aceptaManuales: false, destino: 'MISMAS_SEDES' });
    expect(envio.idempotencia).toMatch(/^[0-9a-f-]{36}$/);
    expect(enviadas('/procesar')).toEqual([{}, {}]);
    expect(host.textContent).toContain('2 de 2 resueltos');
    expect(host.textContent).toContain('Completada');
    expect(boton('Continuar')).toBeUndefined();
  });

  it('los documentos que se resuelven aparte se aceptan expresamente', async () => {
    respuestas['POST vista-previa'] = vista({}, { manuales: 1, porAnular: 0 });
    await abrir();
    await revisar();
    await escribir(campo('Motivo'), 'Mal digitado');
    await pulsar(campo('Revisé la vista previa'));
    expect(confirmarBoton()!.disabled).toBe(true);
    await pulsar(campo('Entiendo que 1'));
    await pulsar(confirmarBoton()!);
    expect(enviadas('/rectificaciones')[0]).toMatchObject({ aceptaManuales: true });
  });

  it('sin permisos fiscales explica qué falta y no ofrece confirmar', async () => {
    respuestas['POST vista-previa'] = vista({ permisosFaltantes: ['FAREGAS_NOTA_CREDITO'] });
    await abrir();
    await revisar();
    expect(host.textContent).toContain('Faltan: FAREGAS_NOTA_CREDITO');
    expect(confirmarBoton()).toBeNull();
  });

  it('si los datos cambiaron, retira la vista previa y pide revisarla otra vez', async () => {
    respuestas['POST rectificaciones'] = { status: 409, codigo: 'RECTIFICACION_VISTA_DESACTUALIZADA', message: 'Los datos cambiaron desde la vista previa.' };
    await abrir();
    await revisar();
    await escribir(campo('Motivo'), 'Mal digitado');
    await pulsar(campo('Revisé la vista previa'));
    await pulsar(confirmarBoton()!);
    expect(host.textContent).toContain('Los datos cambiaron desde la vista previa.');
    expect(confirmarBoton()).toBeNull();
  });

  it('una rectificación con errores se reabre, muestra cada documento, reintenta solo el fallido y se exporta', async () => {
    respuestas['GET rectificaciones'] = [{ ...detalle(), documentos: 2, resueltos: 1, sedes: 'SURCO' }];
    respuestas['POST procesar'] = [{ estado: 'EN_PROCESO', procesados: 1, progreso: progreso({ resueltos: 1, pendientes: 0, enProceso: 1 }) }];
    await abrir();
    expect(host.textContent).toContain('1 de 2 resueltos');
    await pulsar(boton('Ver rectificación'));
    expect(enviadas('/procesar')).toEqual([]);
    for (const texto of ['Con error', 'Sin respuesta del proveedor.', 'Resuelto', 'Retiro por rectificación', '1 por revisar']) expect(host.textContent).toContain(texto);
    await pulsar(boton('Reintentar DG-41-000002'));
    expect(enviadas('/procesar')).toEqual([{ reintentar: true, documentoId: 2 }]);
    await pulsar(boton('Exportar Excel'));
    expect(vi.mocked(exportarExcel).mock.calls[0][0]).toBe('Rectificacion_Correlativos_DG-41_1-10_a_101-110');
  });
});
