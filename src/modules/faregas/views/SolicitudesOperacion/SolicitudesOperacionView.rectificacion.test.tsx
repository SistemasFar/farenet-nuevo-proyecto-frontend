// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { SolicitudesOperacionView } from './SolicitudesOperacionView';

const mocks = vi.hoisted(() => ({ listar: vi.fn() }));
vi.mock('../../services/faregas-solicitudes-operacion.api', async (original) => ({
  ...await original<typeof import('../../services/faregas-solicitudes-operacion.api')>(), faregasSolicitudesOperacionApi: { listar: mocks.listar },
}));
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
const esperar = () => act(async () => { await new Promise((ok) => setTimeout(ok, 20)); });

async function abrir(permisos: string[]) {
  const caja = document.body.appendChild(document.createElement('div'));
  root = createRoot(caja);
  await act(async () => root?.render(
    <MemoryRouter initialEntries={['/faregas/auditoria/solicitudes']}><Routes>
      <Route element={<Outlet context={{ permisos, plantaKey: '98' }} />}>
        <Route path="/faregas/auditoria/solicitudes" element={<SolicitudesOperacionView />} />
        <Route path="*" element={null} />
      </Route>
    </Routes></MemoryRouter>));
  await esperar();
  return caja;
}
const solicitud = { id: 7, fechaSolicitud: '2026-12-29T15:00:00Z', usuarioSolicitante: 'caja1', plantaKey: '98', plantaNombre: 'SURCO', numeroCertificado: 'DG-41-017840',
  nroComprobante: 'BBB1-00000001', tipoOperacion: 'RECTIFICAR_CERTIFICADO', motivo: 'Color equivocado', estado: 'COMPLETADA' };

describe('Solicitudes administrativas', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.listar.mockResolvedValue({ data: [solicitud], total: 1, page: 1, pageSize: 10, totalPages: 1 }); });
  afterEach(async () => { await act(async () => root?.unmount()); document.body.innerHTML = ''; });

  it('no ofrece iniciar rectificaciones y conserva actualizar, filtros, historial y detalle', async () => {
    const caja = await abrir(['MENU_INICIO', 'FAREGAS_SOLICITUD_VER', 'FAREGAS_SOLICITUD_CREAR', 'FAREGAS_SOLICITUD_ADMINISTRAR']);
    const botones = [...caja.querySelectorAll('button')].map((b) => b.textContent?.trim());
    expect(caja.textContent).not.toContain('Solicitar rectificación de certificado');
    expect(botones).toEqual(expect.arrayContaining(['Actualizar', 'Buscar']));
    expect(caja.querySelectorAll('input, select')).toHaveLength(5);
    expect(caja.textContent).toContain('DG-41-017840');
    expect(caja.querySelector('[aria-label="Ver solicitud 7"]')).not.toBeNull();
    const antes = mocks.listar.mock.calls.length;
    await act(async () => [...caja.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Actualizar')!.click());
    await esperar();
    expect(mocks.listar.mock.calls.length).toBe(antes + 1);
  });
});
