// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { NuevoCertificadoView } from './NuevoCertificadoView';

const mocks = vi.hoisted(() => ({ swal: vi.fn(), anular: vi.fn(), borrador: vi.fn(), facturacion: vi.fn(), pdfNota: vi.fn(), preview: vi.fn() }));
vi.mock('sweetalert2', () => ({ default: { fire: mocks.swal, close: vi.fn(), showLoading: vi.fn() } }));
vi.mock('../../services/faregas-certificados.api', () => ({
  faregasCertificadosApi: new Proxy({ anularBorrador: mocks.anular, obtenerBorradorCompleto: mocks.borrador, obtenerFacturacion: mocks.facturacion, obtenerPrevisualizacion: mocks.preview } as Record<string, unknown>,
    { get: (o, k: string) => o[k] || (async () => ({ ok: true, data: null })) }),
}));
vi.mock('../../services/faregas-pagos.api', () => ({ faregasPagosApi: new Proxy({}, { get: () => async () => ({ ok: true, data: null }) }) }));
vi.mock('../../services/faregas-comprobante-visor.service', async (original) => ({
  ...await original<typeof import('../../services/faregas-comprobante-visor.service')>(), abrirPdfNotaCreditoNubefact: mocks.pdfNota,
}));
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
const esperar = (ms = 60) => act(async () => { await new Promise((ok) => setTimeout(ok, ms)); });
function Ruta() { return <span data-testid="ruta">{useLocation().pathname}</span>; }
const abrir = async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ ok: true, data: [] }), { status: 200, headers: { 'content-type': 'application/json' } })));
  const caja = document.body.appendChild(document.createElement('div'));
  root = createRoot(caja);
  await act(async () => root?.render(<MemoryRouter initialEntries={['/faregas/certificados/12/continuar']}><Ruta /><Routes>
    <Route element={<Outlet context={{ permisos: ['MENU_INICIO'], plantaKey: '98', plantaNombre: 'SURCO' }} />}>
      <Route path="/faregas/certificados/:id/continuar" element={<NuevoCertificadoView />} /></Route>
    <Route path="*" element={null} />
  </Routes></MemoryRouter>));
  await esperar();
  return caja;
};
const boton = (caja: HTMLElement) => [...caja.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Anular borrador');
const borrador = (extra = {}) => ({ ok: true, data: { id: 12, estado: 'BORRADOR', pasoActual: 'DATOS_INICIALES', tipo: { clave: 'GLP_ANUAL' }, servicio: { codigo: 'LAB', nombre: 'GLP', modalidad: 'ANUAL' }, titulares: [], ...extra } });

describe('Anular borrador desde el formulario', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.facturacion.mockResolvedValue({ ok: true, data: { facturacion: null, cuotas: [] } });
    mocks.swal.mockResolvedValue({ isConfirmed: true });
    mocks.anular.mockResolvedValue({ ok: true, data: { id: 12, estado: 'ANULADO' } });
  });
  afterEach(async () => { await act(async () => root?.unmount()); document.body.innerHTML = ''; vi.unstubAllGlobals(); });

  it.each(['DATOS_INICIALES', 'VEHICULO', 'PREVISUALIZACION', 'PAGO', 'FACTURACION'])('en %s anula, vuelve al panel y notifica con el número', async (pasoActual) => {
    mocks.borrador.mockResolvedValue(borrador({ pasoActual }));
    const caja = await abrir();
    await act(async () => boton(caja)!.click());
    await esperar();
    expect(mocks.anular).toHaveBeenCalledWith(12);
    expect(caja.querySelector('[data-testid="ruta"]')?.textContent).toBe('/faregas/inicio');
    expect(mocks.swal.mock.calls.at(-1)![0].title).toBe('Borrador N.º 12 anulado correctamente');
  });

  it('si el servidor lo rechaza muestra el motivo y no sale del formulario', async () => {
    mocks.borrador.mockResolvedValue(borrador());
    mocks.anular.mockRejectedValue(new Error('El borrador tiene un cobro confirmado'));
    const caja = await abrir();
    await act(async () => boton(caja)!.click());
    await esperar();
    expect(mocks.swal.mock.calls.at(-1)![1]).toContain('El borrador tiene un cobro confirmado');
    expect(caja.querySelector('[data-testid="ruta"]')?.textContent).toBe('/faregas/certificados/12/continuar');
  });

  it('un borrador anulado no ofrece anular ni continuar', async () => {
    mocks.borrador.mockResolvedValue(borrador({ estado: 'ANULADO' }));
    expect(boton(await abrir())).toBeUndefined();
  });

  it('un certificado con nota de crédito total abierto por su dirección solo muestra el mensaje', async () => {
    mocks.borrador.mockResolvedValue(borrador({ estado: 'ANULADO', numeroCertificado: 'DG-41-000077', pasoActual: 'PREVISUALIZACION', notaCreditoTotal: { id: 5, numero: 'BC01-00000033', demo: false } }));
    const caja = await abrir();
    expect(caja.querySelector('[role="alert"] p')?.textContent).toBe('El certificado DG-41-000077 tiene una nota de crédito autorizada N.º BC01-00000033.');
    expect(caja.querySelector('.faregas-certificate-wizard')).toBeNull();
    expect(mocks.preview).not.toHaveBeenCalled();
  });
});
