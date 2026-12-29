// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { InicioView, claseEstadoNotaCredito, etiquetaNotaCreditoPanel, type BorradorPanel } from './InicioView';
import { AvisoNotaCredito } from '../../components/AvisoNotaCredito';

const mocks = vi.hoisted(() => ({ obtenerBorradores: vi.fn(), swal: vi.fn(), pdfNota: vi.fn() }));
vi.mock('sweetalert2', () => ({ default: { fire: mocks.swal } }));
vi.mock('../../services/faregas-certificados.api', () => ({ faregasCertificadosApi: { obtenerBorradores: mocks.obtenerBorradores } }));
vi.mock('../../services/faregas-comprobante-visor.service', () => ({ abrirPdfFaregas: vi.fn(), abrirPdfNubefact: vi.fn(), abrirPdfNotaCreditoNubefact: mocks.pdfNota }));
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
function Ruta() { return <span data-testid="ruta">{useLocation().pathname}</span>; }
const montar = async (nodo: React.ReactNode) => {
  const caja = document.body.appendChild(document.createElement('div'));
  root = createRoot(caja);
  await act(async () => root?.render(nodo));
  await act(async () => { await new Promise((ok) => setTimeout(ok, 30)); });
  return caja;
};
const panel = (item: BorradorPanel) => {
  mocks.obtenerBorradores.mockResolvedValue({ data: [item], total: 1, page: 1, pageSize: 10, totalPages: 1 });
  return montar(<MemoryRouter initialEntries={['/faregas/inicio']}><Ruta /><Routes>
    <Route element={<Outlet context={{ permisos: ['MENU_INICIO'], plantaKey: '98' }} />}><Route path="/faregas/inicio" element={<InicioView />} /></Route>
    <Route path="*" element={null} />
  </Routes></MemoryRouter>);
};
const ruta = (caja: HTMLElement) => caja.querySelector('[data-testid="ruta"]')?.textContent;
const base: BorradorPanel = { id: 9, estado: 'ANULADO', numeroCertificado: 'DG-41-000077', notaCreditoId: 5, estadoNotaCredito: 'ACEPTADO', nroNotaCredito: 'BC01-00000033',
  notaCreditoPdfDisponible: true, tipoNotaCredito: 'TOTAL' };
const total = { ...base, notaCreditoTotalId: 5, nroNotaCreditoTotal: 'BC01-00000033', notaCreditoTotalDemo: false };

describe('certificado con nota de crédito', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(async () => { await act(async () => root?.unmount()); document.body.innerHTML = ''; });

  it('con nota total autorizada muestra solo el mensaje y deja disponible la nota', async () => {
    const caja = await panel(total);
    await act(async () => caja.querySelector<HTMLButtonElement>('table [title="Ver certificado"]')!.click());
    await act(async () => caja.querySelector<HTMLElement>('tbody tr')!.click());
    expect(ruta(caja)).toBe('/faregas/inicio');
    expect(mocks.swal).toHaveBeenCalledTimes(2);
    expect(mocks.swal.mock.calls[0][0].text).toBe('El certificado DG-41-000077 tiene una nota de crédito autorizada N.º BC01-00000033.');
    await act(async () => caja.querySelector<HTMLButtonElement>('table [title^="Ver o descargar nota de crédito"]')!.click());
    expect(mocks.pdfNota).toHaveBeenCalledWith(9, 5);
  });

  it('con nota parcial se sigue abriendo el certificado', async () => {
    const caja = await panel({ ...base, estado: 'EMITIDO', tipoNotaCredito: 'PARCIAL' });
    await act(async () => caja.querySelector<HTMLButtonElement>('table [title="Ver certificado"]')!.click());
    expect(ruta(caja)).toBe('/faregas/certificados/9/continuar');
    expect(mocks.swal).not.toHaveBeenCalled();
  });

  it('diferencia pendiente, rechazada y autorizada, total y parcial, con los estados que guarda la base', () => {
    expect(etiquetaNotaCreditoPanel({ ...base, estadoNotaCredito: 'PENDIENTE' })).toBe('Nota de Crédito Pendiente · total');
    expect(etiquetaNotaCreditoPanel({ ...base, estadoNotaCredito: 'RECHAZADO' })).toBe('Nota de Crédito Rechazada · total');
    expect(etiquetaNotaCreditoPanel(total)).toBe('Nota de Crédito Autorizada · total');
    expect(etiquetaNotaCreditoPanel({ ...base, tipoNotaCredito: 'PARCIAL' })).toBe('Nota de Crédito Autorizada · parcial');
    expect(etiquetaNotaCreditoPanel({ ...total, estadoNotaCredito: 'PENDIENTE', notaCreditoTotalDemo: true })).toBe('Nota de Crédito Autorizada (DEMO) · total');
    expect(claseEstadoNotaCredito('RECHAZADO')).toContain('red');
    expect(claseEstadoNotaCredito('ACEPTADO')).toContain('emerald');
  });

  it('al entrar por la dirección directa solo están el mensaje, la nota y volver', async () => {
    const onVerNota = vi.fn();
    const caja = await montar(<AvisoNotaCredito numero="DG-41-000077" nota={{ id: 5, numero: 'BC01-00000033' }} onVerNota={onVerNota} onVolver={vi.fn()} />);
    expect(caja.querySelector('p')?.textContent).toBe('El certificado DG-41-000077 tiene una nota de crédito autorizada N.º BC01-00000033.');
    expect([...caja.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['Ver nota de crédito', 'Volver']);
    await act(async () => caja.querySelectorAll('button')[0].click());
    expect(onVerNota).toHaveBeenCalledOnce();
  });
});
