// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FaregasConfiguracionView } from './FaregasConfiguracionView';

vi.mock('./TabSedes', () => ({ default: () => <div>CONTENIDO SEDES</div> }));
vi.mock('./components/TabCatalogo', () => ({ default: () => null }));
vi.mock('./components/TabTarifas', () => ({ default: () => null }));
vi.mock('./components/TabEmpresas', () => ({ default: () => null }));
vi.mock('./components/TabCorrelativos', () => ({
  default: ({ sede, serie }: { sede: string | null; serie: string | null }) => <div>CORRELATIVOS DE {sede} {serie}</div>,
}));

const enlace = (sede: string) => `/faregas/configuracion?tab=correlativos&sede=${sede}&serie=41`;
let root: Root;
let host: HTMLDivElement;
const Aviso = () => { const navigate = useNavigate(); return <button type="button" onClick={() => navigate(enlace('P2'))}>AVISO</button>; };
const montar = async (permisos: string[]) => {
  sessionStorage.setItem('faregasUser', JSON.stringify({ permisos }));
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => { root.render(<MemoryRouter initialEntries={[enlace('P1')]}><Aviso /><FaregasConfiguracionView /></MemoryRouter>); });
};
const pulsar = (texto: string) => act(async () => { [...host.querySelectorAll('button')].find((b) => b.textContent?.startsWith(texto))!.click(); });

beforeEach(() => { Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }); });
afterEach(async () => { await act(async () => { root.unmount(); }); host.remove(); sessionStorage.clear(); });

describe('Configuración abierta desde un aviso', () => {
  it('ubica el registro, deja cambiar de pestaña y responde a un segundo aviso', async () => {
    await montar(['MENU_CONFIGURACION_SEDES', 'MENU_CONFIGURACION_CORRELATIVOS']);
    expect(host.textContent).toContain('CORRELATIVOS DE P1 41');
    await pulsar('Sedes');
    expect(host.textContent).toContain('CONTENIDO SEDES');
    await pulsar('AVISO');
    expect(host.textContent).toContain('CORRELATIVOS DE P2 41');
  });

  it('sin el submódulo, el enlace directo no muestra Correlativos', async () => {
    await montar(['MENU_CONFIGURACION_SEDES', 'FAREGAS_CORRELATIVOS_AJUSTAR', 'MENU_FACTURACION_SERIES']);
    expect(host.textContent).toContain('CONTENIDO SEDES');
    expect(host.textContent).not.toContain('CORRELATIVOS DE');
  });
});
