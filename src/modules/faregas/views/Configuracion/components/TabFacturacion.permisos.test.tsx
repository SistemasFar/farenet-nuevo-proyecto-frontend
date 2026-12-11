// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import TabFacturacion from './TabFacturacion';

vi.mock('./TabSeries', () => ({ default: () => <div>Panel series</div> }));
vi.mock('./TabDocumentosFacturacion', () => ({ default: () => <div>Panel comprobantes</div> }));
vi.mock('./TabClientesFacturacion', () => ({ default: () => <div>Panel clientes</div> }));

it('ignora la URL directa a Series sin permiso y muestra las tres pestañas solo al autorizado', async () => {
  const host = document.createElement('div');
  const root = createRoot(host);
  const render = async (permisos: string[]) => {
    await act(async () => root.render(
      <MemoryRouter initialEntries={['/facturacion?tab=series']}>
        <Routes>
          <Route element={<Outlet context={{ permisos }} />}>
            <Route path="/facturacion" element={<TabFacturacion plantaKey="0008" plantaNombre="SURCO" />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    ));
  };
  const tabs = () => Array.from(host.querySelectorAll('button'), tab => tab.textContent);
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  try {
    await render(['MENU_FACTURACION_COMPROBANTES']);
    expect(tabs()).toEqual(['COMPROBANTES']);
    expect(host.textContent).toContain('Panel comprobantes');
    expect(host.textContent).not.toContain('Panel series');

    await render(['MENU_FACTURACION_SERIES', 'MENU_FACTURACION_COMPROBANTES', 'MENU_FACTURACION_CLIENTES']);
    expect(tabs()).toEqual(['SERIES', 'COMPROBANTES', 'CLIENTES']);
    expect(host.textContent).toContain('Panel series');
  } finally {
    await act(async () => root.unmount());
  }
});
