// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ kardex: vi.fn() }));
vi.mock('../../services/faregas-chips.api', () => ({ faregasChipsApi: api }));

import { KardexChipsSede } from './KardexChipsSede';

const nombreSede = (key: string | null) => ({ 13: 'COLINA', 98: 'SURCO' })[String(key)] || '';
const vista = (sedeKey: string, version = 0) => <KardexChipsSede sedeKey={sedeKey} version={version} nombreSede={nombreSede} />;

const esperar = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };

describe('Kardex de chips por sede', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    api.kardex.mockResolvedValue({
      productoId: 1, saldoActual: 16, saldoInicial: 0, saldoAntesDelRango: 0, entradas: 20, salidas: 4,
      total: 2, page: 1, limit: 50, totalPages: 1,
      movimientos: [
        { fecha: '2026-12-18T23:13:10Z', tipo: 'TRANSFERENCIA', origen: 'PENDIENTE', entrada: 0, salida: 4, informativo: 0, saldo: 16, otraSede: '13', usuario: 'ana', referencia: null, codigos: [] },
        { fecha: '2026-12-18T23:13:07Z', tipo: 'RECEPCION', origen: 'PENDIENTE', entrada: 20, salida: 0, informativo: 0, saldo: 20, otraSede: null, usuario: 'ana', referencia: null, codigos: [] },
      ],
    });
  });
  afterEach(() => { act(() => root.unmount()); container.remove(); vi.clearAllMocks(); });

  it('consulta la sede activa y muestra entradas, salidas y saldo con nombres legibles', async () => {
    act(() => root.render(vista('98')));
    await esperar();
    await esperar();
    expect(api.kardex).toHaveBeenCalledWith(expect.objectContaining({ plantaKey: '98', page: 1 }));
    const texto = container.textContent || '';
    expect(texto).toContain('Transferencia de pendientes');
    expect(texto).toContain('Salida a COLINA');
    expect(texto).toContain('Recepción física');
    expect([...container.querySelectorAll('th')].map((th) => th.textContent)).toEqual(['Fecha y hora', 'Movimiento', 'Entrada', 'Salida', 'Saldo', 'Referencia', 'Usuario']);
    // La sede y las existencias se eligen y se ven arriba, en Inventario por sede: aquí no se repiten.
    expect(texto).not.toContain('Stock físico actual');
    expect([...container.querySelectorAll('label')].slice(0, 3).map((l) => l.firstChild?.textContent?.trim())).toEqual(['Movimiento', 'Desde', 'Hasta']);
  });

  it('vuelve a consultar al cambiar de sede o después de un registro, y filtra por movimiento', async () => {
    act(() => root.render(vista('98')));
    await esperar();
    act(() => root.render(vista('98', 1)));
    await esperar();
    act(() => root.render(vista('13', 1)));
    await esperar();
    expect(api.kardex.mock.calls.map(([f]) => f.plantaKey)).toEqual(['98', '98', '13']);
    const tipo = container.querySelector('select')!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(tipo, 'RECEPCION');
      tipo.dispatchEvent(new Event('change', { bubbles: true }));
    });
    act(() => (Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'Buscar') as HTMLButtonElement).click());
    await esperar();
    expect(api.kardex).toHaveBeenLastCalledWith(expect.objectContaining({ plantaKey: '13', tipo: 'RECEPCION', page: 1 }));
  });

  it('no consulta un rango con Desde posterior a Hasta', async () => {
    act(() => root.render(vista('98')));
    await esperar();
    const [desde, hasta] = Array.from(container.querySelectorAll('input[type="date"]')) as HTMLInputElement[];
    const fijar = (input: HTMLInputElement, valor: string) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, valor);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    act(() => { fijar(desde, '2026-12-20'); fijar(hasta, '2026-12-01'); });
    const llamadas = api.kardex.mock.calls.length;
    act(() => (Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'Buscar') as HTMLButtonElement).click());
    await esperar();
    expect(api.kardex.mock.calls.length).toBe(llamadas);
    expect(container.textContent).toContain('La fecha Desde no puede ser posterior a la fecha Hasta.');
  });
});
