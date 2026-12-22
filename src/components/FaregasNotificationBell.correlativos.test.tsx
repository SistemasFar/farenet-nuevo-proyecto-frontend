// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, useLocation } from 'react-router-dom';
import Swal from 'sweetalert2';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FaregasNotificationBell } from './FaregasNotificationBell';

vi.mock('socket.io-client', () => ({ io: vi.fn(() => ({ on: vi.fn(), off: vi.fn(), disconnect: vi.fn() })) }));
vi.mock('sweetalert2', () => ({ default: { fire: vi.fn(async () => ({})) } }));

const DESTINO = '/faregas/configuracion?tab=correlativos&sede=P1&serie=41';
let host: HTMLDivElement;
let root: Root;
let destino: string;

const Ruta = () => { const { pathname, search } = useLocation(); return <output>{pathname + search}</output>; };
const ruta = () => host.querySelector('output')!.textContent;
const esperar = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const abrirAviso = async (permisos: string[]) => {
  sessionStorage.setItem('faregasUser', JSON.stringify({ permisos }));
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root.render(<MemoryRouter><FaregasNotificationBell user={{ username: 'lab' }} accessToken="t" /><Ruta /></MemoryRouter>);
  });
  await esperar();
  await act(async () => { host.querySelector<HTMLButtonElement>('button[aria-label^="Notificaciones"]')!.click(); });
  const aviso = [...host.querySelectorAll('span')].find((s) => s.textContent === 'Pocos correlativos')!;
  await act(async () => { aviso.click(); });
  await esperar();
};

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  sessionStorage.setItem('faregasAccessToken', 't');
  destino = DESTINO;
  vi.mocked(Swal.fire).mockClear();
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ ok: true, count: 1, data: [{
    id: 1, tipo: 'CORRELATIVO_STOCK', titulo: 'Pocos correlativos', mensaje: 'SURCO', planta_key: 'P1', destino_navegacion: destino,
    fecha_creacion: '2026-12-15T10:00:00Z', leida: false }] }), { status: 200 })));
});
afterEach(async () => {
  await act(async () => { root.unmount(); });
  host.remove();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

describe('avisos de correlativos en la campanita', () => {
  it('con el submódulo habilitado abre el registro del aviso, sin importar el perfil', async () => {
    await abrirAviso(['MENU_CONFIGURACION_CORRELATIVOS']);
    expect(ruta()).toBe(DESTINO);
  });

  it.each([[['FAREGAS_NOTIFICACION_CORRELATIVOS_RECIBIR']], [['MENU_FACTURACION_SERIES', 'FAREGAS_CORRELATIVOS_AJUSTAR']], [[]]])(
    'sin el submódulo no navega y explica el motivo: %j', async (permisos) => {
      await abrirAviso(permisos);
      expect(ruta()).toBe('/');
      expect(vi.mocked(Swal.fire).mock.lastCall?.[0]).toMatchObject({ title: 'Sin acceso a Correlativos' });
    });

  it('no acepta otros destinos dentro de Configuración', async () => {
    destino = '/faregas/configuracion?tab=empresas';
    await abrirAviso(['MENU_CONFIGURACION_CORRELATIVOS']);
    expect(ruta()).toBe('/');
    expect(vi.mocked(Swal.fire).mock.lastCall?.[0]).toMatchObject({ title: 'Destino no permitido' });
  });
});
