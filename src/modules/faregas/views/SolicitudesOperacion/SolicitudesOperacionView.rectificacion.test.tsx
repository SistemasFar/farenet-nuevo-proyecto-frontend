// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { SolicitudesOperacionView } from './SolicitudesOperacionView';

const mocks = vi.hoisted(() => ({ listar: vi.fn(), obtenerBorradores: vi.fn() }));
vi.mock('../../services/faregas-solicitudes-operacion.api', async (original) => ({
  ...await original<typeof import('../../services/faregas-solicitudes-operacion.api')>(), faregasSolicitudesOperacionApi: { listar: mocks.listar },
}));
vi.mock('../../services/faregas-certificados.api', () => ({ faregasCertificadosApi: { obtenerBorradores: mocks.obtenerBorradores } }));
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
const esperar = () => act(async () => { await new Promise((ok) => setTimeout(ok, 20)); });
function Ruta() { const l = useLocation(); return <span data-testid="ruta">{l.pathname + l.search}</span>; }

async function abrir(permisos: string[]) {
  const caja = document.body.appendChild(document.createElement('div'));
  root = createRoot(caja);
  await act(async () => root?.render(
    <MemoryRouter initialEntries={['/faregas/auditoria/solicitudes']}><Ruta /><Routes>
      <Route element={<Outlet context={{ permisos, plantaKey: '98' }} />}>
        <Route path="/faregas/auditoria/solicitudes" element={<SolicitudesOperacionView />} />
        <Route path="*" element={null} />
      </Route>
    </Routes></MemoryRouter>));
  await esperar();
  return caja;
}
const boton = (caja: HTMLElement, texto: string) => [...caja.querySelectorAll('button')].find((b) => b.textContent?.trim() === texto);
const buscar = async (caja: HTMLElement, texto: string) => {
  const campo = caja.querySelector<HTMLInputElement>('[role="dialog"] input')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(campo, texto);
    campo.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(async () => { campo.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  await esperar();
};
const fila = { id: 41, numeroCertificado: 'DG-41-017840', placa: 'ABC-123', conceptoVehicular: 'GLP ANUAL', propietarioNombre: 'LAB', fechaEmision: '21/12/2026' };

describe('Solicitar rectificación de certificado', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.listar.mockResolvedValue({ data: [], total: 0, page: 1, pageSize: 10, totalPages: 1 }); });
  afterEach(async () => { await act(async () => root?.unmount()); document.body.innerHTML = ''; });

  it('solo se ofrece a quien ya puede solicitar o rectificar', async () => {
    const caja = await abrir(['MENU_INICIO', 'FAREGAS_SOLICITUD_VER']);
    expect(boton(caja, 'Solicitar rectificación de certificado')).toBeUndefined();
  });

  it('busca por placa con o sin guion y abre el procedimiento existente', async () => {
    mocks.obtenerBorradores.mockImplementation(async (_p, _s, texto) => texto === 'ABC-123' ? { data: [fila], total: 1 } : { data: [], total: 0 });
    const caja = await abrir(['MENU_INICIO', 'FAREGAS_SOLICITUD_VER', 'FAREGAS_SOLICITUD_CREAR']);
    await act(async () => boton(caja, 'Solicitar rectificación de certificado')!.click());
    await buscar(caja, 'abc123');
    expect(mocks.obtenerBorradores.mock.calls.map((c) => [c[2], c[5]])).toEqual([['ABC123', 'EMITIDO'], ['ABC-123', 'EMITIDO']]);
    expect(caja.textContent).toContain('DG-41-017840');
    await act(async () => boton(caja, 'Rectificar')!.click());
    expect(caja.querySelector('[data-testid="ruta"]')?.textContent).toBe('/faregas/certificados/41/rectificar?desde=solicitudes');
  });

  it('busca por código y descarta coincidencias que no son código ni placa', async () => {
    mocks.obtenerBorradores.mockResolvedValue({ data: [fila, { ...fila, id: 42, numeroCertificado: 'DG-41-000009', placa: 'XYZ-999' }], total: 2 });
    const caja = await abrir(['MENU_INICIO', 'FAREGAS_SOLICITUD_VER', 'FAREGAS_SOLICITUD_CREAR']);
    await act(async () => boton(caja, 'Solicitar rectificación de certificado')!.click());
    await buscar(caja, '017840');
    expect(caja.querySelectorAll('[role="dialog"] tbody tr')).toHaveLength(1);
  });
});
