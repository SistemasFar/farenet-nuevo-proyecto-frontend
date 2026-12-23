// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import Swal from 'sweetalert2';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { exportarExcel } from '../../../utils/exportar-excel';
import TabCorrelativos from './TabCorrelativos';
import { AvisoCupoCorrelativo } from '../../NuevoCertificado/components/NuevoCertificado/AvisoCupoCorrelativo';

vi.mock('sweetalert2', () => ({ default: { fire: vi.fn() } }));
vi.mock('../../../utils/exportar-excel', () => ({ exportarExcel: vi.fn() }));

const fisico = (cambios = {}) => ({ configurado: false, porCertificado: null, obligatorio: false, recibido: false, saldo: 0, reservados: 0, disponibles: 0, consumidos: 0, ...cambios });
const serie = (cambios = {}) => ({
  serie: '41', tipoCertificado: 'GLP_ANUAL', nombre: 'GLP Anual', numeracionConfigurada: true, enUso: true, rangosVigentes: 1, tieneRecepciones: true,
  ultimaRecepcion: '2026-11-16', disponibles: 40, reservados: 0, pendientes: 0, consumidos: 0, inutilizados: 0, nivel: 'VERDE', hojas: fisico(), stickers: fisico(), ...cambios,
});
const tipo = (clave: string, codigo: string, nombre: string, ancho: number | null) => ({
  clave, codigo, nombre, ancho, activo: true, hojasPorCertificado: null, stickersPorCertificado: null, hojasObligatorio: false, stickersObligatorio: false });
const catalogo = {
  instalado: true, umbralBajo: 10, permisos: { ajustar: true, compensar: true, cerrar: true, activar: true, configurar: true }, sedes: [{ key: 'P1', nombre: 'SURCO' }, { key: 'P2', nombre: 'ATE' }],
  tipos: [tipo('GLP_ANUAL', '41', 'GLP Anual', 6), tipo('TALLER_GLP', 'T1', 'Taller GLP', null)],
};
const recepcion = (cambios = {}) => ({
  id: 7, plantaKey: 'P1', sede: 'SURCO', serie: '41', tipoNombre: 'GLP Anual', rangoInicio: 70521, rangoFin: 70560, numeroActual: 70520, cantidad: 40,
  restantes: 40, inutilizados: 0, estado: 'VIGENTE', fechaRecepcion: '2026-11-16', responsable: 'RESPONSABLE DE PRUEBA', hojas: 40, stickers: 40,
  documento: 'RE-LOG-19', observacion: null, usuarioRegistro: 'lab', registradoEn: '2026-11-16T15:00:00Z', cerradoEn: null, ...cambios,
});
const movimiento = (cambios = {}) => ({
  id: 3, registradoEn: '2026-11-16T15:00:00Z', plantaKey: 'P1', sede: 'SURCO', serie: '41', tipoNombre: 'GLP Anual', recurso: 'CORRELATIVO', tipo: 'INUTILIZACION',
  entrada: 0, salida: 2, saldoAnterior: 40, saldoPosterior: 38, numeroDesde: 70521, numeroHasta: 70522, certificadoId: null, numeroCertificado: null,
  documento: null, motivo: 'Hoja rota', usuario: 'lab', responsable: null, compensado: false, ...cambios,
});

let root: Root;
let host: HTMLDivElement;
let respuestas: Record<string, unknown>;
let peticiones: { ruta: string; metodo: string; cuerpo: Record<string, unknown> | null }[];
const swal = vi.mocked(Swal.fire);

const esperar = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const montar = async (nodo = <TabCorrelativos />) => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => { root.render(nodo); });
  await esperar();
};
const boton = (texto: string) => [...host.querySelectorAll<HTMLButtonElement>('button,summary')].find((b) => b.textContent?.trim() === texto || b.title === texto)!;
const pulsar = async (elemento: HTMLElement) => { await act(async () => { elemento.click(); }); await esperar(); };
/** Control con esa etiqueta. En una recepción, el tipo es un grupo de tarjetas y la cantidad, un resultado calculado. */
const campo = (etiqueta: string, dentro: ParentNode = host) => ([...dentro.querySelectorAll('fieldset')].find((f) => f.querySelector('legend')?.textContent === etiqueta)
  ?? dentro.querySelector(`output[aria-label="${etiqueta}"]`)
  ?? [...dentro.querySelectorAll('label')].find((l) => l.querySelector('span')?.textContent === etiqueta)!.querySelector('input, select, textarea')) as HTMLInputElement;
const escribir = async (elemento: HTMLInputElement, valor: string) => {
  if ((elemento as HTMLElement) instanceof HTMLFieldSetElement) return pulsar(elemento.querySelector<HTMLInputElement>(`input[value="${valor}"]`)!);
  const prototipo = elemento instanceof HTMLSelectElement ? HTMLSelectElement : elemento instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
  await act(async () => {
    Object.getOwnPropertyDescriptor(prototipo.prototype, 'value')!.set!.call(elemento, valor);
    elemento.dispatchEvent(new Event(elemento instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
  });
  await esperar();
};
const enviar = async () => {
  await act(async () => { host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  await esperar();
};
const pagina = (filas: unknown[], total = filas.length) => ({ total, pagina: 1, limite: 50, filas });
/** Los movimientos dados, en una sola operación. */
const operacion = (clave: string, ...movimientos: unknown[]) => ({ operacion: clave, movimientos });
/** La tabla de recepciones es la segunda: la primera muestra lo disponible en el Almacén central. */
const filasRecepcion = () => [...host.querySelectorAll('table')[1].querySelectorAll('tbody tr')];

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  sessionStorage.setItem('faregasAccessToken', 'token-de-prueba');
  swal.mockReset();
  swal.mockResolvedValue({ isConfirmed: true, value: 'Motivo de prueba' } as never);
  vi.mocked(exportarExcel).mockReset();
  peticiones = [];
  respuestas = {
    catalogo, disponibilidad: [{ plantaKey: 'P1', sede: 'SURCO', modo: 'POR_TIPO', series: [serie()] }],
    recepciones: pagina([recepcion()]), movimientos: pagina([movimiento()]), 'central-disponible': [], reservas: [], eventos: pagina([]), reemplazos: pagina([]), materiales: pagina([]),
  };
  vi.stubGlobal('fetch', vi.fn(async (url: string, opciones: RequestInit = {}) => {
    const ruta = url.split('/faregas')[1];
    const metodo = opciones.method || 'GET';
    peticiones.push({ ruta, metodo, cuerpo: opciones.body ? JSON.parse(String(opciones.body)) : null });
    const clave = `${metodo} ${ruta}`;
    // Sin operaciones propias, cada movimiento de la prueba es una operación.
    if (!respuestas.operaciones && ruta.startsWith('/certificados/correlativos-sede/operaciones')) {
      const p = respuestas.movimientos as { filas: { id: number }[] };
      return new Response(JSON.stringify({ ok: true, data: { ...p, filas: p.filas.map((m) => operacion(`MOV|${m.id}`, m)) } }), { status: 200 });
    }
    const r = clave in respuestas ? respuestas[clave] : metodo === 'GET' ? respuestas[ruta.split('?')[0].split('/').pop()!] : { id: 1 };
    const error = r as { status?: number } | undefined;
    if (error?.status) return new Response(JSON.stringify(r), { status: error.status });
    return new Response(JSON.stringify({ ok: true, data: r }), { status: 200 });
  }));
});

afterEach(async () => {
  await act(async () => { root.unmount(); });
  host.remove();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

const serieCentral = { serie: '41', tipoCertificado: 'GLP_ANUAL', nombre: 'GLP Anual', recibe: true, central: { CORRELATIVO: 60, HOJA: 60, STICKER: 10 },
  ingresos: { CORRELATIVO: 100, HOJA: 100, STICKER: 10 }, distribuidos: { CORRELATIVO: 40, HOJA: 40, STICKER: 0 },
  tramos: [{ desde: 1041, hasta: 1100, cantidad: 60 }], sedes: [{ plantaKey: 'P1', sede: 'SURCO', saldos: { CORRELATIVO: 38, HOJA: 30, STICKER: 0 } }] };
const enCentral = (cambios = {}) => ({ id: 1, solicitud: 's1', registradoEn: '2026-12-22T15:00:00Z', serie: '41', tipoNombre: 'GLP Anual', recurso: 'CORRELATIVO',
  tipo: 'RECEPCION', entrada: 100, salida: 0, saldoAnterior: 0, saldoPosterior: 100, numeroDesde: 1001, numeroHasta: 1100, destino: null, documento: 'GR-1',
  observacion: null, usuario: 'lab', anulado: false, ...cambios });
const sinNumeros = { numeroDesde: null, numeroHasta: null };

describe('Almacén central de correlativos', () => {
  const abrir = async (central: Record<string, boolean>) => {
    respuestas.catalogo = { ...catalogo, central: { instalado: true, ver: true, recibir: false, distribuir: false, ...central } };
    respuestas['almacen-central'] = [serieCentral];
    respuestas['GET /certificados/correlativos-sede/almacen-central/operaciones?pagina=1'] = pagina([
      operacion('s2', enCentral({ id: 4, solicitud: 's2', tipo: 'DISTRIBUCION', entrada: 0, salida: 40, destino: 'SURCO', numeroHasta: 1040, saldoPosterior: 60 }),
        enCentral({ id: 5, solicitud: 's2', tipo: 'DISTRIBUCION', recurso: 'HOJA', entrada: 0, salida: 40, destino: 'SURCO', saldoPosterior: 60, ...sinNumeros })),
      operacion('s1', enCentral(), enCentral({ id: 2, recurso: 'HOJA', ...sinNumeros }), enCentral({ id: 3, recurso: 'STICKER', entrada: 10, saldoPosterior: 10, ...sinNumeros })),
    ]);
    await montar();
  };
  const celdas = (fila: Element) => [...fila.children].map((c) => c.textContent);

  it('no aparece sin el permiso de consulta', async () => {
    await abrir({ ver: false, recibir: true });
    expect(boton('Almacén central')).toBeUndefined();
  });

  it('muestra ingresos, distribuciones, stock y rangos por tipo; el reparto por sede está en el detalle', async () => {
    await abrir({});
    await pulsar(boton('Almacén central'));
    expect(celdas(host.querySelector('tbody tr')!)).toEqual(['DG-41 GLP', '100', '40', '60', '1041 - 1100', '60', '10', '']);
    expect([...host.querySelector('thead tr')!.children].map((c) => c.textContent)).not.toContain('SURCO');
    for (const accion of ['Registrar ingreso', 'Anular ingreso']) expect(boton(accion)).toBeUndefined();
    await pulsar(boton('Ver distribución por sede'));
    const detalle = host.querySelector('form')!;
    expect([...detalle.querySelectorAll('tbody tr')].map(celdas)).toEqual([['Ingresos del proveedor', '100', '100', '10'], ['Distribuido a sedes', '40', '40', '0'],
      ['Stock disponible', '60', '60', '10'], ['SURCO', '38', '30', '0']]);
  });

  it('no ofrece distribuir ni con todos los permisos: eso se hace desde la sede', async () => {
    await abrir({ recibir: true, distribuir: true });
    await pulsar(boton('Almacén central'));
    expect([...host.querySelectorAll('button')].some((b) => /^distribuir/i.test(b.textContent!.trim() || b.title))).toBe(false);
  });

  it('una operación ocupa una fila con sus tres recursos, y el detalle conserva cada movimiento', async () => {
    await abrir({ recibir: true });
    await pulsar(boton('Almacén central'));
    const [distribucion, ingreso] = [...host.querySelectorAll('section[aria-label="Movimientos del Almacén central"] tbody tr')];
    expect(celdas(distribucion).slice(2, 8)).toEqual(['Distribución a sede', '1001 - 1040', '-40Saldo 60', '-40Saldo 60', '-', 'Almacén central → SURCO']);
    expect(celdas(ingreso).slice(2, 10)).toEqual(['Ingreso de proveedor', '1001 - 1100', '+100Saldo 100', '+100Saldo 100', '+10Saldo 10', 'Proveedor → Almacén central', 'lab', 'GR-1']);
    expect([...distribucion.querySelectorAll('button')].map((b) => b.title)).toEqual(['Ver detalle']);
    const [ver, anular] = [...ingreso.querySelectorAll('button')];
    expect([ver.title, anular.title]).toEqual(['Ver detalle', 'Anular ingreso']);
    expect([ver.dataset.tono, anular.dataset.tono]).toEqual(['azul', 'rojo']);
    expect(ver.querySelector('.lucide-eye')).not.toBeNull();
    expect(anular.querySelector('.lucide-file-x, .lucide-file-x-corner')).not.toBeNull();
    await pulsar(ver);
    expect([...host.querySelectorAll('form tbody tr')].map((f) => celdas(f)[5])).toEqual(['N° 1', 'N° 2', 'N° 3']);
    await pulsar(boton('Volver'));
    await pulsar(boton('Anular ingreso'));
    expect(peticiones.find((p) => p.metodo === 'POST')).toMatchObject({ ruta: '/certificados/correlativos-sede/almacen-central/recepciones/s1/anular', cuerpo: { motivo: 'Motivo de prueba' } });
  });

  it('el ingreso calcula cantidad, hojas y stickers con el rango y se registra en una sola confirmación', async () => {
    await abrir({ recibir: true });
    await pulsar(boton('Almacén central'));
    await pulsar(boton('Registrar ingreso'));
    const modal = host.querySelector('form')!;
    for (const [c, v] of [['Tipo de correlativo', '41'], ['Número inicial', '0800001'], ['Número final', '0800100']]) await escribir(campo(c, modal), v);
    expect(['Cantidad', 'Hojas', 'Stickers'].map((c) => campo(c, modal).value)).toEqual(['100', '100', '100']);
    // Es una sugerencia: si el proveedor entregó otra cantidad se corrige y se avisa.
    await escribir(campo('Stickers', modal), '95');
    expect(modal.querySelector('[role=note]')!.textContent).toContain('corresponden 100 hojas y 100 stickers');
    await enviar();
    const envios = peticiones.filter((x) => x.metodo === 'POST');
    expect(envios).toHaveLength(1);
    expect(envios[0].ruta).toBe('/certificados/correlativos-sede/almacen-central/recepciones');
    expect(envios[0].cuerpo).toMatchObject({ tipoCertificado: 'GLP_ANUAL', rangoInicio: 800001, rangoFin: 800100, hojas: 100, stickers: 95 });
  });

  it('respeta las cantidades configuradas del tipo', async () => {
    respuestas.catalogo = null;
    const original = catalogo.tipos;
    catalogo.tipos = [{ ...original[0], hojasPorCertificado: 2 as never, stickersPorCertificado: 0 as never }, original[1]];
    try {
      await abrir({ recibir: true });
      await pulsar(boton('Almacén central'));
      await pulsar(boton('Registrar ingreso'));
      const modal = host.querySelector('form')!;
      for (const [c, v] of [['Tipo de correlativo', '41'], ['Número inicial', '1'], ['Número final', '10']]) await escribir(campo(c, modal), v);
      expect(['Cantidad', 'Hojas', 'Stickers'].map((c) => campo(c, modal).value)).toEqual(['10', '20', '0']);
    } finally { catalogo.tipos = original; }
  });

  it('recibe solo hojas, sin inventar un rango', async () => {
    await abrir({ recibir: true });
    await pulsar(boton('Almacén central'));
    await pulsar(boton('Registrar ingreso'));
    const modal = host.querySelector('form')!;
    await escribir(campo('Tipo de correlativo', modal), '41');
    await enviar();
    expect(peticiones.some((x) => x.metodo === 'POST')).toBe(false);
    await escribir(campo('Hojas', modal), '50');
    await enviar();
    const p = peticiones.find((x) => x.metodo === 'POST')!;
    expect(p.cuerpo).toMatchObject({ hojas: 50, stickers: null });
    expect(p.cuerpo).not.toHaveProperty('rangoInicio');
  });
});

describe('Configuración, Correlativos', () => {
  it('avisa cuando la base de datos aún no tiene la migración y no consulta nada más', async () => {
    respuestas.catalogo = { ...catalogo, instalado: false };
    await montar();
    expect(host.textContent).toContain('aún no está instalado');
    expect(peticiones).toHaveLength(1);
  });

  it.each([[40, 'Disponible', 'bg-green-50'], [39, 'Stock bajo', 'bg-amber-50'], [20, 'Stock bajo', 'bg-amber-50'],
    [19, 'Crítico', 'bg-red-50'], [0, 'Crítico', 'bg-red-50']])(
    'con %i hojas disponibles la fila dice %s y se pinta entera (%s)', async (disponibles, texto, fondo) => {
      respuestas.disponibilidad = [{ plantaKey: 'P1', sede: 'SURCO', modo: 'POR_TIPO', series: [serie({ disponibles, hojas: fisico({ disponibles }) })] }];
      await montar();
      const fila = host.querySelector('tr[aria-label^="DG-41"]')!;
      expect(fila.textContent).toContain(String(disponibles));
      expect(fila.textContent).toContain(texto);
      expect(fila.className).toContain(fondo);
    });

  it('muestra solo los tres DG y conserva saldos independientes de hojas y stickers', async () => {
    respuestas.disponibilidad = [{ plantaKey: 'P1', sede: 'SURCO', modo: 'POR_TIPO', series: [
      serie({ hojas: fisico({ disponibles: 20 }), stickers: fisico({ disponibles: 7 }) }),
      serie({ serie: 'T1', nombre: 'Taller GLP' }),
    ] }];
    await montar();
    const filas = [...host.querySelectorAll('tr[aria-label]')];
    expect(filas).toHaveLength(3);
    expect(filas.map((f) => f.children[1].textContent)).toEqual(['DG-22 GNV', 'DG-39 Conformidad', 'DG-41 GLP']);
    expect(filas[2].children[5].textContent).toBe('20');
    expect(filas[2].children[6].textContent).toBe('7');
    expect(host.querySelector('tr[aria-label^="DG-T1"]')).toBeNull();
  });

  it('oculta activación, configuración y ajustes a quien no tiene el permiso', async () => {
    respuestas.catalogo = { ...catalogo, permisos: { ajustar: false, compensar: false, cerrar: false, activar: false, configurar: false } };
    await montar();
    expect(host.textContent).not.toContain('Volver al rango mixto');
    expect(host.textContent).not.toContain('Hojas y stickers por tipo');
    expect(boton('Registrar ajuste')).toBeUndefined();
    expect(boton('Anular movimiento')).toBeUndefined();
  });

  it.each([
    ['ajustar', 'Kardex', 'Registrar ajuste'], ['compensar', 'Kardex', 'Anular movimiento'],
    ['cerrar', 'Almacén / Recepción por sede', 'Anular recepción'],
  ])('el permiso %s es el único que muestra en %s el botón "%s"', async (permiso, seccion, texto) => {
    const con = (valor: boolean) => ({ ...catalogo, permisos: Object.fromEntries(Object.keys(catalogo.permisos).map((p) => [p, p === permiso ? valor : !valor])) });
    respuestas.catalogo = con(true);
    await montar();
    if (seccion !== 'Kardex') await pulsar(boton(seccion));
    expect(boton(texto)).toBeDefined();
    await act(async () => { root.unmount(); });
    host.remove();
    respuestas.catalogo = con(false);
    await montar();
    if (seccion !== 'Kardex') await pulsar(boton(seccion));
    expect(boton(texto)).toBeUndefined();
  });

  it('desde un aviso abre la sede y resalta el tipo; una sede no asignada no se consulta', async () => {
    await montar(<TabCorrelativos sede="P1" serie="41" />);
    expect(peticiones.at(-1)?.ruta).toContain('plantaKey=P1');
    expect(host.querySelector('tr[aria-selected="true"]')?.getAttribute('aria-label')).toBe('DG-41 GLP');
    await act(async () => { root.unmount(); });
    host.remove();
    peticiones = [];
    await montar(<TabCorrelativos sede="P9" serie="41" />);
    expect(host.textContent).toContain('una sede que no tienes asignada');
    expect(host.querySelector('tr[aria-selected="true"]')).toBeNull();
    expect(peticiones.some((p) => p.ruta.includes('P9'))).toBe(false);
  });

  it('sin permiso central ofrece dos submódulos y no solicita activación manual', async () => {
    await montar();
    expect([...host.querySelectorAll('[role=tab]')].map(t => t.textContent)).toEqual(['Kardex por sede', 'Almacén / Recepción por sede']);
    expect(boton('Activar correlativos por tipo')).toBeUndefined();
    expect(peticiones.every(p => p.metodo === 'GET')).toBe(true);
  });

  it('no muestra la configuración de hojas y stickers por tipo ni sus botones, aunque tenga el permiso', async () => {
    await montar();
    expect(host.textContent).not.toContain('Hojas y stickers por tipo');
    expect(boton('DG-41 GLP')).toBeUndefined();
    expect(peticiones.some((p) => p.metodo === 'PUT')).toBe(false);
  });

  it('consulta siempre una sola sede: la activa por defecto y, al cambiarla, solo la elegida', async () => {
    await montar(<MemoryRouter><Routes><Route element={<Outlet context={{ plantaKey: 'P2' }} />}><Route path="*" element={<TabCorrelativos />} /></Route></Routes></MemoryRouter>);
    const sede = campo('Sede') as unknown as HTMLSelectElement;
    expect([...sede.options].map((o) => o.textContent)).toEqual(['SURCO', 'ATE']);
    expect(host.textContent).not.toContain('Todas mis sedes');
    expect(sede.value).toBe('P2');
    const consultas = () => peticiones.filter((p) => /correlativos-sede\/(disponibilidad|operaciones)/.test(p.ruta));
    expect(consultas().length).toBeGreaterThanOrEqual(2);
    expect(consultas().every((p) => p.ruta.includes('plantaKey=P2'))).toBe(true);
    peticiones = [];
    await escribir(campo('Sede'), 'P1');
    expect(consultas().map((p) => p.ruta.split('?')[0].split('/').pop()).sort()).toEqual(['disponibilidad', 'operaciones']);
    expect(consultas().every((p) => p.ruta.includes('plantaKey=P1'))).toBe(true);
  });

  const disponible = [
    { serie: '41', tipoCertificado: 'GLP_ANUAL', nombre: 'GLP Anual', recibe: true, central: { CORRELATIVO: 200, HOJA: 150, STICKER: 10 }, tramos: [{ desde: 70521, hasta: 70720, cantidad: 200 }] },
    { serie: '39', tipoCertificado: 'CONFORMIDAD', nombre: 'Conformidad', recibe: true, central: { CORRELATIVO: 0, HOJA: 0, STICKER: 0 }, tramos: [] },
    { serie: 'T1', tipoCertificado: 'TALLER_GLP', nombre: 'Taller GLP', recibe: false, central: { CORRELATIVO: 0, HOJA: 0, STICKER: 0 }, tramos: [] },
  ];
  const abrirRecepcion = async (central: unknown = disponible) => {
    respuestas['central-disponible'] = central;
    await montar();
    await pulsar(boton('Almacén / Recepción por sede'));
    await pulsar(boton('Recibir del Almacén central'));
    return host.querySelector('form')!;
  };
  const guardarRecepcion = (formulario: HTMLFormElement) => formulario.querySelector<HTMLButtonElement>('button[type="submit"]')!;

  it('la recepción de sede muestra lo que tiene el central, fija la sede y descuenta correlativos y hojas', async () => {
    const formulario = await abrirRecepcion();
    expect((campo('Sede que recibe', formulario)).value).toBe('P1');
    expect([...campo('Tipo de correlativo', formulario).querySelectorAll('input')].map((o) => o.value)).toEqual(['41', '39']);
    await escribir(campo('Tipo de correlativo', formulario), '41');
    const saldos = () => [...formulario.querySelectorAll('tbody tr')].map((f) => [...f.children].map((c) => c.textContent));
    expect(saldos()).toEqual([['Correlativos', '200', '0', '200'], ['Hojas', '150', '0', '150'], ['Stickers', '10', '0', '10']]);
    await escribir(campo('Rango disponible en el Almacén central', formulario), '0');
    expect([campo('Número inicial', formulario).value, campo('Número final', formulario).value]).toEqual(['70521', '70720']);
    expect(guardarRecepcion(formulario).disabled).toBe(true); // hay 200 números y solo 150 hojas
    expect(saldos()[1]).toEqual(['Hojas', '150', '200', 'No alcanza']);
    await escribir(campo('Número inicial', formulario), '70521');
    await escribir(campo('Número final', formulario), '70620');
    expect(['Cantidad', 'Hojas', 'Stickers'].map((c) => campo(c, formulario).value)).toEqual(['100', '100', '']);
    expect(formulario.querySelector('[role=note]')!.textContent).toContain('no incluye stickers: el Almacén central tiene 10 y el rango necesita 100');
    expect(guardarRecepcion(formulario).disabled).toBe(false);
    await enviar();
    const { ruta, cuerpo } = peticiones.find((p) => p.metodo === 'POST')!;
    expect(ruta).toBe('/certificados/correlativos-sede');
    expect(cuerpo).toMatchObject({ plantaKey: 'P1', tipoCertificado: 'GLP_ANUAL', rangoInicio: 70521, rangoFin: 70620, hojas: 100, stickers: null });
    expect(host.querySelector('form')).toBeNull();
  });

  it.each([
    ['otro tipo sin saldo', { 'Tipo de correlativo': '39', Stickers: '1' }, 'no tiene material DG-39 Conformidad'],
    ['números fuera del central', { 'Tipo de correlativo': '41', 'Número inicial': '70700', 'Número final': '70730' }, 'no están completos'],
    ['más hojas que las disponibles', { 'Tipo de correlativo': '41', Hojas: '151' }, 'solo tiene 150 hojas DG-41 GLP'],
    ['más stickers que los disponibles', { 'Tipo de correlativo': '41', Stickers: '11' }, 'solo tiene 10 stickers DG-41 GLP'],
    ['más correlativos que los disponibles', { 'Tipo de correlativo': '41', 'Número inicial': '1', 'Número final': '999' }, 'solo tiene 200 correlativos DG-41 GLP'],
  ])('no permite recibir %s: el botón se deshabilita y nada se envía', async (_caso, datos, mensaje) => {
    const formulario = await abrirRecepcion();
    for (const [c, v] of Object.entries(datos)) await escribir(campo(c, formulario), v);
    expect(formulario.querySelector('[role="alert"]')!.textContent).toContain(mensaje);
    expect(guardarRecepcion(formulario).disabled).toBe(true);
    await enviar();
    expect(peticiones.some((p) => p.metodo === 'POST')).toBe(false);
  });

  it('sin autorización las hojas y los stickers siguen al rango; con ella, la diferencia exige una observación', async () => {
    const limitado = { ...catalogo, permisos: { ...catalogo.permisos, ajustar: false } };
    respuestas.catalogo = limitado;
    let formulario = await abrirRecepcion();
    for (const [c, v] of [['Tipo de correlativo', '41'], ['Número inicial', '70521'], ['Número final', '70530']]) await escribir(campo(c, formulario), v);
    expect(['Hojas', 'Stickers'].map((c) => [campo(c, formulario).value, campo(c, formulario).disabled])).toEqual([['10', true], ['10', true]]);
    await act(async () => { root.unmount(); });
    host.remove();
    respuestas.catalogo = catalogo;
    formulario = await abrirRecepcion();
    for (const [c, v] of [['Tipo de correlativo', '41'], ['Número inicial', '70521'], ['Número final', '70530'], ['Hojas', '9']]) await escribir(campo(c, formulario), v);
    await enviar();
    expect(swal.mock.lastCall?.[1]).toContain('Explica en Observación');
    expect(peticiones.some((p) => p.metodo === 'POST')).toBe(false);
    await escribir(campo('Observación', formulario), 'Una hoja llegó rota');
    await enviar();
    expect(peticiones.find((p) => p.metodo === 'POST')!.cuerpo).toMatchObject({ hojas: 9, stickers: 10, observacion: 'Una hoja llegó rota' });
  });

  it('una recepción ocupa una fila del Kardex y cada recurso suelto se anula por separado en el detalle', async () => {
    const recibido = (id: number, recurso: string) => movimiento({ id, recurso, tipo: 'RECEPCION', entrada: 20, salida: 0, numeroDesde: null, numeroHasta: null, devolvible: true, conCentral: true });
    respuestas.operaciones = pagina([operacion('CEN|a', recibido(8, 'HOJA'), recibido(9, 'STICKER'))]);
    await montar();
    const filas = [...host.querySelectorAll('section[aria-label=Kardex] tbody tr')];
    expect(filas).toHaveLength(1);
    expect(filas[0].textContent).toContain('Almacén central → SURCO');
    expect([...filas[0].querySelectorAll('button')].map((b) => b.title)).toEqual(['Ver detalle']);
    await pulsar(boton('Ver detalle'));
    const anular = [...host.querySelectorAll<HTMLButtonElement>('form tbody button')];
    expect(anular.map((b) => b.title)).toEqual(['Anular recepción', 'Anular recepción']);
    await pulsar(anular[1]);
    expect(peticiones.find((p) => p.metodo === 'POST')!.ruta).toBe('/certificados/correlativos-sede/movimientos/9/compensar');
    expect(host.querySelector('form')).toBeNull();
  });

  it('con el central en cero no hay nada que recibir', async () => {
    const formulario = await abrirRecepcion([disponible[1]]);
    expect(formulario.textContent).toContain('El Almacén central no tiene material disponible');
    expect(guardarRecepcion(formulario).disabled).toBe(true);
  });

  it('un reintento de la misma recepción conserva la clave de idempotencia y los datos escritos', async () => {
    respuestas['POST /certificados/correlativos-sede'] = { status: 409, codigo: 'CENTRAL_SALDO_INSUFICIENTE', message: 'Otra sede recibió ese material.' };
    const formulario = await abrirRecepcion();
    for (const [c, v] of [['Tipo de correlativo', '41'], ['Número inicial', '70521'], ['Número final', '70560']]) await escribir(campo(c, formulario), v);
    await enviar();
    expect(swal.mock.lastCall?.[1]).toContain('Otra sede recibió');
    expect(campo('Número final', formulario).value).toBe('70560');
    await enviar();
    const claves = peticiones.filter((p) => p.metodo === 'POST').map((p) => p.cuerpo!.idempotencia);
    expect(claves).toHaveLength(2);
    expect(claves[0]).toBe(claves[1]);
  });

  it('no envía un rango invertido', async () => {
    const formulario = await abrirRecepcion();
    for (const [c, v] of [['Tipo de correlativo', '41'], ['Número inicial', '70560'], ['Número final', '70521']]) await escribir(campo(c, formulario), v);
    await enviar();
    expect(swal.mock.lastCall?.[1]).toContain('el número final no puede ser menor que el inicial');
    expect(peticiones.some((p) => p.metodo === 'POST')).toBe(false);
  });

  it('filtra por sede, tipo, estado y fecha y exporta con los mismos filtros', async () => {
    await montar();
    await pulsar(boton('Almacén / Recepción por sede'));
    await escribir(campo('Sede'), 'P2');
    await escribir(campo('Tipo de correlativo'), '41');
    await escribir(campo('Estado'), 'AGOTADO');
    await escribir(campo('Desde'), '2026-11-01');
    const filtros = 'estado=AGOTADO';
    expect(peticiones.at(-1)!.ruta).toContain(filtros);
    await pulsar(boton('Exportar Excel'));
    const exportacion = new URLSearchParams(peticiones.at(-1)!.ruta.split('?')[1]);
    expect(Object.fromEntries(exportacion)).toEqual({ pagina: '1', limite: '5000', plantaKey: 'P2', serie: '41', estado: 'AGOTADO', desde: '2026-11-01' });
    expect(vi.mocked(exportarExcel).mock.calls[0][3][0]).toMatchObject({ sede: 'SURCO', dg: '41', desde: 70521, hasta: 70560, cantidad: 40, fecha: '16/11/2026' });
  });

  it('Anular va junto a Editar en recepciones por tipo y mixtas; un rango cerrado no tiene acciones', async () => {
    respuestas.recepciones = pagina([recepcion({ numeroActual: 70525 }), recepcion({ id: 8, serie: 'MIXTO', estado: 'ACTIVO', tipoNombre: null }),
      recepcion({ id: 9, estado: 'ANULADO' })]);
    await montar();
    await pulsar(boton('Almacén / Recepción por sede'));
    const [tipada, mixta, anulada] = filasRecepcion().map((f) => [...f.querySelectorAll('button')].map((b) => b.title));
    expect(tipada).toEqual(['Editar', 'Anular recepción']);
    expect(mixta).toEqual(['Editar', 'Anular recepción']);
    expect(anulada).toEqual([]);
  });

  const abrirEliminar = async (evaluacion: object, cambios = {}) => {
    respuestas.recepciones = pagina([recepcion(cambios)]);
    respuestas.eliminacion = { accion: 'ANULAR', permitido: true, entregados: 0, inutilizados: 0, restantes: 40, reservados: 0, ...evaluacion };
    await montar();
    await pulsar(boton('Almacén / Recepción por sede'));
    await pulsar(boton('Anular recepción'));
    return host.querySelector('form')!;
  };
  const envios = () => peticiones.filter((p) => p.metodo !== 'GET');

  it('eliminar muestra los datos de la recepción y no se envía sin motivo', async () => {
    const formulario = await abrirEliminar({}, { hojas: 41, stickers: 82 });
    for (const dato of ['SURCO', 'DG-41 GLP', '70521 - 70560', 'Correlativos40', 'Hojas41', 'Stickers82']) expect(formulario.textContent).toContain(dato);
    await escribir(campo('Motivo de anulación', formulario), '   ');
    await enviar();
    expect(swal.mock.lastCall?.[0]).toBe('Falta el motivo');
    expect(envios()).toEqual([]);
    await escribir(campo('Motivo de anulación', formulario), ' Se digitó mal ');
    await enviar();
    expect(envios()).toEqual([{ ruta: '/certificados/correlativos-sede/7/anular', metodo: 'POST', cuerpo: { motivo: 'Se digitó mal', confirmaSinNumeros: false } }]);
    expect(host.querySelector('form')).toBeNull();
  });

  it('con consumos explica el motivo y solo ofrece cerrar el saldo', async () => {
    const formulario = await abrirEliminar({ accion: 'CERRAR', entregados: 5, restantes: 35 }, { numeroActual: 70525 });
    expect(formulario.textContent).toContain('ya se usó, así que no se puede anular');
    await escribir(campo('Motivo del cierre', formulario), 'Saldo devuelto');
    await enviar();
    expect(envios()).toEqual([{ ruta: '/certificados/correlativos-sede/7/cerrar', metodo: 'PATCH', cuerpo: { motivo: 'Saldo devuelto' } }]);
  });

  it('si no se puede eliminar muestra la explicación y ningún botón de envío', async () => {
    const formulario = await abrirEliminar({ permitido: false, codigo: 'RANGO_CON_RESERVAS', mensaje: 'Hay certificados cobrados que dependen de estos números.' });
    expect(formulario.querySelector('[role="alert"]')!.textContent).toContain('Hay certificados cobrados');
    expect(formulario.querySelector('button[type="submit"]')).toBeNull();
    await enviar();
    expect(envios()).toEqual([]);
  });

  it('el rango mixto en uso exige aceptar que la sede se queda sin números', async () => {
    const formulario = await abrirEliminar({ dejaSinNumeros: true }, { serie: 'MIXTO', estado: 'ACTIVO', tipoNombre: null, hojas: null, stickers: null });
    await escribir(campo('Motivo de anulación', formulario), 'Rango equivocado');
    await enviar();
    expect(swal.mock.lastCall?.[0]).toBe('Falta confirmar');
    expect(envios()).toEqual([]);
    await pulsar(formulario.querySelector<HTMLElement>('input[type="checkbox"]')!);
    await enviar();
    expect(envios()[0].cuerpo).toEqual({ motivo: 'Rango equivocado', confirmaSinNumeros: true });
  });

  const agotado = { serie: 'MIXTO', estado: 'AGOTADO', tipoNombre: null, hojas: null, stickers: null, rangoInicio: 451, rangoFin: 500, numeroActual: 500, cantidad: 50, restantes: 0 };
  const sinUso = { certificados: 0, certificadosOtrasSedes: 0, consumos: 0, inutilizados: 0, reemplazos: 0, regularizaciones: 0 };

  it('un mixto agotado sin registros que lo usen se anula solo si se declara que nunca se usó', async () => {
    const formulario = await abrirEliminar({ entregados: 50, restantes: 0, archivable: true, requiereDeclaracion: true, evidencia: sinUso, sedeSinNumeros: true }, agotado);
    expect(formulario.textContent).toContain('El contador indica 50 números usados, pero no encontramos certificados');
    expect(formulario.textContent).toContain('SURCO no tiene otro rango con números disponibles');
    await escribir(campo('Motivo de anulación', formulario), 'Registro de prueba');
    await enviar();
    expect(swal.mock.lastCall?.[0]).toBe('Falta confirmar');
    expect(envios()).toEqual([]);
    await pulsar(formulario.querySelector<HTMLElement>('input[type="checkbox"]')!);
    await enviar();
    expect(envios()).toEqual([{ ruta: '/certificados/correlativos-sede/7/anular', metodo: 'POST',
      cuerpo: { motivo: 'Registro de prueba', confirmaSinNumeros: false, confirmaSinUso: true } }]);
  });

  it('si no hay certeza, el mismo rango se puede archivar sin declarar nada', async () => {
    const formulario = await abrirEliminar({ entregados: 50, restantes: 0, archivable: true, requiereDeclaracion: true, evidencia: sinUso }, agotado);
    await pulsar(formulario.querySelectorAll<HTMLElement>('input[type="radio"]')[1]);
    expect(formulario.querySelector('input[type="checkbox"]')).toBeNull();
    await escribir(campo('Motivo del archivo', formulario), 'Orden del listado');
    await enviar();
    expect(envios()).toEqual([{ ruta: '/certificados/correlativos-sede/7/archivar', metodo: 'POST', cuerpo: { motivo: 'Orden del listado' } }]);
  });

  it('con certificados vinculados solo permite archivar y dice cuáles son los registros', async () => {
    const formulario = await abrirEliminar({ accion: 'ARCHIVAR', entregados: 50, restantes: 0, archivable: true, evidencia: { ...sinUso, certificados: 48 } }, agotado);
    expect(formulario.textContent).toContain('no se puede anular porque tiene registros vinculados: 48 certificado(s) emitido(s) en la sede.');
    expect(formulario.querySelector('input[type="radio"]')).toBeNull();
    expect(formulario.querySelector('button[type="submit"]')?.textContent).toBe('Archivar');
  });

  it('el listado habitual no pide anulados ni archivados, y el filtro los recupera con su motivo', async () => {
    respuestas.recepciones = pagina([recepcion({ ...agotado, estado: 'CERRADO', archivadoEn: '2026-12-16T15:00:00Z', archivadoPor: 'kelly', archivadoMotivo: 'Orden' })]);
    await montar();
    await pulsar(boton('Almacén / Recepción por sede'));
    expect(campo('Estado').querySelector('option')!.textContent).toBe('Habitual (sin anulados ni archivados)');
    expect(peticiones.at(-1)!.ruta).not.toContain('estado=');
    await escribir(campo('Estado'), 'ARCHIVADO');
    expect(peticiones.at(-1)!.ruta).toContain('estado=ARCHIVADO');
    const [fila] = filasRecepcion();
    expect(fila.textContent).toContain('Archivado 16/12/2026');
    expect(fila.querySelector('[title*="Archivado por kelly: Orden"]')).not.toBeNull();
    expect(fila.querySelectorAll('button')).toHaveLength(0);
  });

  it('el kardex distingue el origen y la relación entre certificados', async () => {
    respuestas.movimientos = pagina([movimiento({ tipo: 'CONSUMO', origen: 'RECTIFICACION', motivo: null, numeroCertificado: 'DG-41-070522', numeroAnterior: 'DG-41-070521',
      numeroNuevo: 'DG-41-070522', reemplazadoPor: 'DG-41-070523' })]);
    await montar();
    const texto = host.querySelector('section[aria-label=Kardex] tbody tr')!.textContent!;
    for (const parte of ['Rectificación', 'Reemplaza al DG-41-070521', 'lo reemplaza el DG-41-070523']) expect(texto).toContain(parte);
    await escribir(campo('Origen'), 'DUPLICADO');
    expect(peticiones.at(-1)!.ruta).toContain('origen=DUPLICADO');
  });

  // Simplificación 2026-12-18: el Historial deja de verse en la pantalla. Sus registros siguen en la auditoría interna y en la API.
  it('no muestra Historial ni consulta reservas, eventos o reemplazos', async () => {
    await montar();
    expect(boton('Historial')).toBeUndefined();
    expect(host.textContent).not.toContain('Historial');
    expect(peticiones.some((p) => /\/correlativos-sede\/(reservas|eventos|reemplazos)/.test(p.ruta))).toBe(false);
  });

  it('no muestra Material por conciliar ni lo consulta', async () => {
    respuestas.materiales = pagina([{ id: 5 }]);
    await montar();
    expect(host.textContent).not.toContain('Material por conciliar');
    expect(peticiones.some((p) => p.ruta.includes('/materiales'))).toBe(false);
  });

  it('al hacer clic en una fila de Disponibilidad el Kardex se filtra por esa sede y ese código, y la fila queda resaltada', async () => {
    respuestas.disponibilidad = [{ plantaKey: 'P1', sede: 'SURCO', modo: 'POR_TIPO', series: [serie({ hojas: fisico({ disponibles: 40 }) })] }];
    await montar();
    expect(host.querySelector('button[title="Ver movimientos"]')).toBeNull();
    peticiones = [];
    const fila = host.querySelector<HTMLElement>('tr[aria-label^="DG-41"]')!;
    await pulsar(fila);
    const ruta = peticiones.find((p) => p.ruta.includes('/correlativos-sede/operaciones'))!.ruta;
    expect(ruta).toContain('serie=41');
    expect(ruta).toContain('plantaKey=P1');
    const elegida = host.querySelector('tr[aria-label^="DG-41"]')!;
    expect(elegida.getAttribute('aria-selected')).toBe('true');
    expect(elegida.className).toContain('bg-green-50');
  });

  it.each([[45, 5, 'Disponible'], [0, 30, 'Crítico'], [40, 0, 'Disponible'], [30, 50, 'Stock bajo'], [19, 100, 'Crítico'], [20, 0, 'Stock bajo'], [39, 0, 'Stock bajo']])(
    'el estado depende solo de las hojas: %i hojas y %i correlativos es %s', async (hojas, disponibles, texto) => {
      respuestas.disponibilidad = [{ plantaKey: 'P1', sede: 'SURCO', modo: 'POR_TIPO',
        series: [serie({ disponibles, hojas: fisico({ recibido: true, disponibles: hojas }) })] }];
      await montar();
      expect(host.querySelector('tr[aria-label^="DG-41"]')!.textContent).toContain(texto);
    });

  it('el filtro DG superior actualiza Kardex y cambiar de sede reinicia la selección', async () => {
    await montar();
    await escribir(campo('Tipo de correlativo'), '39');
    expect(peticiones.at(-1)?.ruta).toContain('serie=39');
    expect(peticiones.at(-1)?.ruta).toContain('plantaKey=P1');
    expect(host.querySelector('tr[aria-selected=true]')?.getAttribute('aria-label')).toMatch(/^DG-39/);
    peticiones = [];
    await escribir(campo('Sede'), 'P2');
    const movimientos = peticiones.filter(p => p.ruta.includes('/operaciones'));
    expect(movimientos).toHaveLength(1);
    expect(movimientos[0].ruta).toContain('plantaKey=P2');
    expect(movimientos[0].ruta).not.toContain('serie=');
    expect(host.querySelector('tr[aria-selected=true]')).toBeNull();
  });

  it('una sede que aún emite del rango histórico lo informa en lugar de parecer agotada', async () => {
    respuestas.disponibilidad = [{ plantaKey: 'P1', sede: 'SURCO', modo: 'HISTORICO', series: [serie({ serie: 'MIXTO', disponibles: 12 })] },
      { plantaKey: 'P2', sede: 'LIMA', modo: 'POR_TIPO', series: [serie()] }];
    await montar();
    const nota = host.querySelector('[role=note]')!;
    expect(nota.textContent).toContain('SURCO: quedan 12 números del rango histórico');
    expect(nota.textContent).not.toContain('LIMA');
    expect([...host.querySelectorAll('tbody tr')].some((tr) => tr.textContent!.includes('Mixto'))).toBe(false);
  });

  it('la edición no ofrece cambiar números, hojas ni stickers: solo la fecha y la observación', async () => {
    await montar();
    await pulsar(boton('Almacén / Recepción por sede'));
    await pulsar(boton('Editar'));
    const formulario = host.querySelector('form')!;
    expect(campo('Número inicial', formulario).disabled).toBe(true);
    expect(campo('Número final', formulario).disabled).toBe(true);
    expect(formulario.textContent).toContain('vuelve al Almacén central');
    await escribir(campo('Observaciones', formulario), 'Caja 3');
    await enviar();
    expect(peticiones.find((p) => p.metodo === 'PATCH')).toEqual({ ruta: '/certificados/correlativos-sede/7', metodo: 'PATCH',
      cuerpo: { fechaRecepcion: '2026-11-16', observacion: 'Caja 3' } });
  });

  it('un ajuste de hojas solo puede descontar', async () => {
    await montar();
    await pulsar(boton('Registrar ajuste'));
    const formulario = host.querySelector('form')!;
    for (const [c, v] of [['Recurso', 'HOJA'], ['Tipo de correlativo', '41'], ['Movimiento', 'AJUSTE'], ['Cantidad', '5'], ['Motivo', 'Conteo']]) await escribir(campo(c, formulario), v);
    expect(formulario.textContent).not.toContain('Agrega');
    await enviar();
    expect(peticiones.find((p) => p.metodo === 'POST')!.cuerpo).toMatchObject({ recurso: 'HOJA', cantidad: 5, sentido: 'SALIDA' });
  });

  it('las hojas sueltas recibidas del central se pueden devolver; una recepción con rango no se compensa aquí', async () => {
    respuestas.movimientos = pagina([movimiento({ id: 8, tipo: 'RECEPCION', recurso: 'HOJA', entrada: 20, salida: 0, numeroDesde: null, numeroHasta: null, devolvible: true })]);
    await montar();
    await pulsar(boton('Anular recepción'));
    expect(peticiones.find((p) => p.metodo === 'POST')!.ruta).toBe('/certificados/correlativos-sede/movimientos/8/compensar');
    await act(async () => { root.unmount(); });
    host.remove();
    respuestas.movimientos = pagina([movimiento({ id: 9, tipo: 'RECEPCION', devolvible: false })]);
    await montar();
    expect(boton('Anular recepción')).toBeUndefined();
    expect(boton('Anular movimiento')).toBeUndefined();
  });

  it('un ajuste que afecta certificados cobrados pide confirmación y reutiliza la clave', async () => {
    const ruta = 'POST /certificados/correlativos-sede/ajustes';
    respuestas[ruta] = { status: 409, codigo: 'AJUSTE_AFECTA_RESERVAS', message: 'Afecta reservas.' };
    await montar();
    await pulsar(boton('Registrar ajuste'));
    const formulario = host.querySelector('form')!;
    for (const [c, v] of [['Sede', 'P1'], ['Tipo de correlativo', '41'], ['Desde el número', '70530'], ['Motivo', 'Rota']]) await escribir(campo(c, formulario), v);
    swal.mockImplementationOnce(async () => { respuestas[ruta] = { id: 9, degradadas: 1 }; return { isConfirmed: true } as never; });
    await enviar();
    const envios = peticiones.filter((p) => p.metodo === 'POST').map((p) => p.cuerpo!);
    expect(envios.map((e) => e.aceptarReservasAfectadas)).toEqual([false, true]);
    expect(envios[0].idempotencia).toBe(envios[1].idempotencia);
    expect(envios[1]).toMatchObject({ numeroDesde: 70530, numeroHasta: 70530, tipo: 'INUTILIZACION' });
    expect(envios[1]).not.toHaveProperty('sentido');
  });

  it('compensa un movimiento sin borrar el original', async () => {
    await montar();
    expect(host.textContent).toContain('70521 - 70522');
    await pulsar(boton('Anular movimiento'));
    expect(peticiones.find((p) => p.metodo === 'POST')).toMatchObject({ ruta: '/certificados/correlativos-sede/movimientos/3/compensar', cuerpo: { motivo: 'Motivo de prueba' } });
  });

  it('al registrar la primera recepción por tipo informa que la sede ya emite por tipo', async () => {
    respuestas['POST /certificados/correlativos-sede'] = { id: 9, atendidas: 0, activada: true };
    const formulario = await abrirRecepcion();
    for (const [c, v] of [['Tipo de correlativo', '41'], ['Número inicial', '70521'], ['Número final', '70550']]) await escribir(campo(c, formulario), v);
    await enviar();
    expect(swal.mock.calls.at(-1)![1]).toContain('30 correlativos (70521 - 70550), 30 hojas');
    expect(swal.mock.calls.at(-1)![1]).toContain('ya emite con correlativos por tipo');
  });
});

describe('Aviso de cupo en Nuevo certificado', () => {
  const ver = async (cupo: unknown) => {
    respuestas['cupo-correlativo'] = cupo;
    await montar(<AvisoCupoCorrelativo certificadoId={5} version={0} />);
    return host.textContent!;
  };
  it('no muestra nada en sedes sin activar', async () => { expect(await ver({ controlado: false })).toBe(''); });
  it('no muestra nada si el certificado ya tiene su correlativo', async () => {
    expect(await ver({ controlado: true, reserva: 'ACTIVA', disponibles: 0, nivel: 'ROJO', faltantes: [] })).toBe('');
  });
  it('pide no cobrar cuando faltan correlativos o stickers obligatorios', async () => {
    expect(await ver({ controlado: true, reserva: null, disponibles: 0, nivel: 'ROJO', faltantes: ['CORRELATIVO', 'STICKER'] })).toContain('no tiene correlativos, stickers disponibles');
  });
  it('informa que el cobro registrado espera una recepción', async () => {
    expect(await ver({ controlado: true, reserva: 'PENDIENTE', disponibles: 0, nivel: 'ROJO', faltantes: ['CORRELATIVO'] })).toContain('sigue sin correlativo');
  });
  it('advierte cuando quedan pocos', async () => {
    expect(await ver({ controlado: true, reserva: null, disponibles: 4, nivel: 'AMBAR', faltantes: [] })).toContain('Quedan 4 correlativos');
  });
  it('si la consulta falla no bloquea ni muestra un error', async () => {
    expect(await ver({ status: 500, message: 'x' })).toBe('');
  });
});
