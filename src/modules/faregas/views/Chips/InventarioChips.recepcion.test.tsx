// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  catalogosProductosInventariables: vi.fn(), sedesInventarioFisico: vi.fn(), inventarioFisico: vi.fn(), listar: vi.fn(), kardex: vi.fn(), moverInventarioFisico: vi.fn(),
}));
vi.mock('../../services/faregas-chips.api', () => ({ faregasChipsApi: api }));
vi.mock('react-router-dom', () => ({
  useOutletContext: () => ({ plantaKey: '98', plantaNombre: 'SURCO', permisos: ['MENU_CHIPS_INVENTARIO'] }),
  useSearchParams: () => [new URLSearchParams()],
}));

import { ChipsView } from './ChipsView';

let host: HTMLDivElement;
let root: Root;
const esperar = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const stock = (centralDisponible: number, pendiente = 0, movimientos: unknown[] = []) => ({
  productoId: 1, stockPermitido: true, centralDisponible, movimientos,
  saldos: { fisico: pendiente, disponibles: 0, pendiente, reservados: 0, vendidos: 0 },
});
const montar = async (datos: unknown) => {
  api.inventarioFisico.mockResolvedValue(datos);
  act(() => root.render(<ChipsView />));
  for (let i = 0; i < 4; i += 1) await esperar();
};
const escribir = async (selector: string, valor: string) => {
  const e = host.querySelector(selector) as HTMLInputElement;
  await act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'value')!.set!.call(e, valor);
    e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
};
const cantidad = (valor: string) => escribir('form input[type="number"]', valor);
const boton = () => host.querySelector<HTMLButtonElement>('form button[type="submit"]')!;
const enviar = async () => { await act(async () => { host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); }); await esperar(); };

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  const sedes = [{ key: '98', nombre: 'SURCO' }, { key: '13', nombre: 'COLINA' }];
  api.catalogosProductosInventariables.mockResolvedValue({ sedes });
  api.sedesInventarioFisico.mockResolvedValue(sedes);
  api.listar.mockResolvedValue({ items: [], total: 0, page: 1, limit: 10, totalPages: 0 });
  api.kardex.mockResolvedValue({ saldoInicial: 0, saldoAntesDelRango: 0, entradas: 0, salidas: 0, total: 0, page: 1, limit: 10, totalPages: 0, movimientos: [] });
  api.moverInventarioFisico.mockResolvedValue({});
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.clearAllMocks(); });

describe('Recepción de chips en una sede', () => {
  it('muestra el saldo del central y la sede, y solo acepta hasta ese saldo', async () => {
    await montar(stock(100));
    expect(host.querySelector('form')!.textContent).toContain('Disponibles en el Almacén central: 100 chips. Sede de destino: SURCO.');
    for (const exceso of ['101', '999']) {
      await cantidad(exceso);
      expect(boton().disabled).toBe(true);
      expect(host.textContent).toContain('El Almacén central solo tiene 100 chips disponibles.');
      await enviar();
    }
    expect(api.moverInventarioFisico).not.toHaveBeenCalled();
    await cantidad('30');
    expect(boton().disabled).toBe(false);
    await enviar();
    expect(api.moverInventarioFisico).toHaveBeenCalledWith('recepciones', { cantidad: 30, plantaKey: '98', solicitud: expect.any(String) });
    expect(host.textContent).toContain('SURCO recibió 30 chips del Almacén central');
  });

  it('con el central en cero no se puede recibir', async () => {
    await montar(stock(0));
    expect(boton().disabled).toBe(true);
    expect(host.textContent).toContain('No se pueden registrar recepciones');
  });

  it('avisa que lo distribuido por el central ya está sumado y muestra el último ingreso', async () => {
    await montar(stock(70, 30, [{ solicitud: 's', fecha: '2026-12-22T15:00:00Z', usuario: 'ana', cantidad: 30, tipo: 'RECEPCION', sede_origen: '98', sede_destino: null, desde_central: true }]));
    expect(host.querySelector('form')!.textContent).toContain('ya están sumados: no los registre otra vez');
    expect(host.querySelector('form')!.textContent).toContain('Último ingreso desde el central: 30 chips');
  });

  it('una transferencia de pendientes no supera lo que tiene la sede de origen', async () => {
    await montar(stock(100, 20));
    await escribir('select[aria-label="Operación de inventario"]', 'transferencias');
    await cantidad('21');
    expect(boton().disabled).toBe(true);
    expect(host.textContent).toContain('La sede solo tiene 20 chips pendientes de consolidar.');
  });
});
