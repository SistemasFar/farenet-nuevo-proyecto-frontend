// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ almacenCentral: vi.fn(), kardexAlmacenCentral: vi.fn(), moverAlmacenCentral: vi.fn(), anularRecepcionCentral: vi.fn(), anularDistribucionCentral: vi.fn() }));
vi.mock('sweetalert2', () => ({ default: { fire: vi.fn(async () => ({ isConfirmed: true, value: ' Sede equivocada ' })) } }));
vi.mock('../../services/faregas-chips.api', () => ({ faregasChipsApi: api }));

import { AlmacenCentralChips } from './AlmacenCentralChips';

const TODOS = ['FAREGAS_CHIPS_CENTRAL_VER', 'FAREGAS_CHIPS_CENTRAL_RECIBIR', 'FAREGAS_CHIPS_CENTRAL_DISTRIBUIR'];
let host: HTMLDivElement;
let root: Root;
const esperar = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const montar = async (permisos: string[]) => { act(() => root.render(<AlmacenCentralChips permisos={permisos} />)); await esperar(); };
const campo = (texto: string) => [...host.querySelectorAll('form label')].find((l) => l.textContent?.startsWith(texto))!.querySelector('input,select') as HTMLInputElement;
const fijar = async (texto: string, valor: string) => {
  const e = campo(texto);
  await act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'value')!.set!.call(e, valor);
    e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
};
const enviar = async () => { await act(async () => { host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); }); await esperar(); };

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  api.almacenCentral.mockResolvedValue({ saldo: 60, recibidos: 100, distribuidos: 40, sedes: [
    { key: '98', nombre: 'SURCO', pendiente: 38, disponibles: 2, reservados: 0, fisico: 40 }, { key: '13', nombre: 'COLINA', pendiente: 0, disponibles: 0, reservados: 0, fisico: 0 }] });
  api.kardexAlmacenCentral.mockResolvedValue({ total: 2, page: 1, limit: 50, totalPages: 1, movimientos: [
    { id: 2, solicitud: 's2', fecha: '2026-12-22T15:00:00Z', tipo: 'DISTRIBUCION', cantidad: 40, saldoAnterior: 100, saldoPosterior: 60, sedeDestino: '98', destino: 'SURCO', documento: null, observacion: null, usuario: 'ana', anulado: false },
    { id: 1, solicitud: 's1', fecha: '2026-12-22T14:00:00Z', tipo: 'RECEPCION', cantidad: 100, saldoAnterior: 0, saldoPosterior: 100, sedeDestino: null, destino: null, documento: 'GR-1', observacion: null, usuario: 'ana', anulado: false }] });
  api.moverAlmacenCentral.mockResolvedValue({});
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.clearAllMocks(); });

describe('Almacén central de chips', () => {
  it('con solo consulta muestra saldos y Kardex, sin formularios ni anulación', async () => {
    await montar([TODOS[0]]);
    expect(host.textContent).toContain('Saldo del Almacén central60');
    expect(host.textContent).toContain('Stock físico en tus sedes40');
    expect(host.querySelector('form')).toBeNull();
    expect([...host.querySelectorAll('button')].some((b) => b.title.startsWith('Anular'))).toBe(false);
    const fila = host.querySelector('table[aria-label="Kardex del Almacén central"] tbody tr')!;
    expect([...fila.children].slice(2, 7).map((c) => c.textContent)).toEqual(['Almacén central', 'SURCO', '', '40', '60']);
  });

  it('distribuye a la sede elegida y no envía más de lo disponible', async () => {
    await montar(TODOS);
    await fijar('Tipo de movimiento', 'distribuciones');
    await fijar('Cantidad', '61');
    await fijar('Sede de destino', '13');
    await enviar();
    expect(api.moverAlmacenCentral).not.toHaveBeenCalled();
    expect(host.textContent).toContain('El Almacén central solo tiene 60 chips.');
    expect(host.querySelector<HTMLButtonElement>('form button')!.disabled).toBe(true);
    await fijar('Cantidad', '25');
    await enviar();
    expect(api.moverAlmacenCentral).toHaveBeenCalledWith('distribuciones', expect.objectContaining({ plantaKey: '13', cantidad: 25, solicitud: expect.any(String) }));
    expect(host.textContent).toContain('pendientes de consolidar');
  });

  it('la recepción general no pide ni envía documento; el histórico se conserva en el Kardex', async () => {
    await montar(TODOS);
    expect(host.querySelector('form')!.textContent).not.toContain('Documento');
    await fijar('Cantidad', '10');
    await enviar();
    const [accion, datos] = api.moverAlmacenCentral.mock.calls[0];
    expect([accion, datos.cantidad]).toEqual(['recepciones', 10]);
    expect(datos).not.toHaveProperty('documento');
    expect(host.textContent).toContain('Mov. 1. GR-1');
  });

  it('un reintento tras un error usa la misma solicitud', async () => {
    api.moverAlmacenCentral.mockRejectedValueOnce(new Error('Sin conexión'));
    await montar(TODOS);
    await fijar('Cantidad', '10');
    await enviar();
    expect(host.textContent).toContain('Sin conexión');
    await enviar();
    const [a, b] = api.moverAlmacenCentral.mock.calls.map(([, datos]) => datos.solicitud);
    expect(a).toBe(b);
  });

  it('una distribución equivocada se anula con el permiso de distribuir y vuelve al central', async () => {
    await montar([TODOS[0], TODOS[2]]);
    const anular = [...host.querySelectorAll('button')].filter((b) => b.title.startsWith('Anular'));
    expect(anular).toHaveLength(1);
    await act(async () => { anular[0].click(); });
    await esperar();
    expect(api.anularDistribucionCentral).toHaveBeenCalledWith('s2', 'Sede equivocada');
    expect(api.anularRecepcionCentral).not.toHaveBeenCalled();
    expect(host.textContent).toContain('Los chips volvieron al Almacén central');
  });

  it('la devolución de una sede suma en el Kardex del central', async () => {
    api.kardexAlmacenCentral.mockResolvedValue({ total: 1, page: 1, limit: 50, totalPages: 1, movimientos: [
      { id: 3, solicitud: 's3', fecha: '2026-12-22T16:00:00Z', tipo: 'DEVOLUCION', cantidad: 40, saldoAnterior: 60, saldoPosterior: 100, sedeDestino: '98', destino: 'SURCO', documento: null, observacion: null, usuario: 'ana', anulado: false }] });
    await montar([TODOS[0]]);
    const fila = host.querySelector('table[aria-label="Kardex del Almacén central"] tbody tr')!;
    expect([...fila.children].slice(1, 7).map((c) => c.textContent)).toEqual(['Devolución de una sede', 'SURCO', 'Almacén central', '40', '', '100']);
  });
});
