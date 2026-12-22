// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UsuariosView } from './UsuariosView';
import { faregasUsuariosApi } from '../../services/faregas-usuarios.api';

vi.mock('../../services/faregas-usuarios.api', () => ({
  faregasUsuariosApi: {
    obtenerUsuarios: vi.fn(), obtenerPerfiles: vi.fn(), obtenerPlantas: vi.fn(), obtenerPermisos: vi.fn(), getMaestrosPersona: vi.fn(),
    obtenerPoliticaPassword: vi.fn(), actualizarPerfil: vi.fn(), crearPerfil: vi.fn(),
    getDepartamentos: vi.fn(async () => []), getProvincias: vi.fn(async () => []), getDistritos: vi.fn(async () => []),
  },
}));

const api = vi.mocked(faregasUsuariosApi);
const OPERACIONES = ['AJUSTAR', 'COMPENSAR', 'CERRAR', 'ACTIVAR', 'CONFIGURAR', 'RECTIFICAR'].map((p) => `FAREGAS_CORRELATIVOS_${p}`);
const AVISOS = 'FAREGAS_NOTIFICACION_CORRELATIVOS_RECIBIR';
const CATALOGO = ['MENU_CONFIGURACION', 'MENU_CONFIGURACION_SEDES', 'MENU_CONFIGURACION_CORRELATIVOS', ...OPERACIONES, AVISOS]
  .map((clave) => ({ clave, nombre: clave }));
let host: HTMLDivElement;
let root: Root;

const boton = (texto: string) => [...host.querySelectorAll('button')].find((b) => b.textContent?.trim() === texto || b.title === texto)!;
const pulsar = async (e: HTMLElement) => { await act(async () => { e.click(); }); };
const casilla = (texto: string) => [...host.querySelectorAll('label')].find((l) => l.textContent?.startsWith(texto))!.querySelector('input')!;
const abrir = async (permisos: string[]) => {
  api.obtenerUsuarios.mockResolvedValue([]);
  api.obtenerPerfiles.mockResolvedValue([{ clave: 'ALMACEN', nombre: 'Almacén', visible: true, num_usuarios: 1, sedes: ['P1'], permisos }] as never);
  api.obtenerPlantas.mockResolvedValue([{ key: 'P1', nombre: 'SURCO', activo: true }] as never);
  api.obtenerPermisos.mockResolvedValue(CATALOGO as never);
  api.getMaestrosPersona.mockResolvedValue({ tiposDocumentos: [], paises: [] } as never);
  api.obtenerPoliticaPassword.mockResolvedValue({ minLongitud: 4, esProduccion: false } as never);
  api.actualizarPerfil.mockResolvedValue({ clave: 'ALMACEN' } as never);
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => { root.render(<UsuariosView />); });
  const perfiles = [...host.querySelectorAll('button')].find((b) => /perfiles/i.test(b.textContent || ''));
  if (perfiles) await pulsar(perfiles);
  await pulsar(boton('Editar'));
};
const guardar = async () => {
  await pulsar(boton('Guardar'));
  const [, datos] = api.actualizarPerfil.mock.lastCall as unknown as [string, { permisos: string[]; permisosRevocados: string[] }];
  return { permisos: [...datos.permisos].sort(), revocados: [...datos.permisosRevocados].sort() };
};

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  // Administrador que puede asignar todo el catálogo: el editor respeta su alcance.
  sessionStorage.setItem('faregasUser', JSON.stringify({ username: 'admin', permisos: CATALOGO.map((p) => p.clave) }));
});
afterEach(async () => { await act(async () => { root.unmount(); }); host.remove(); sessionStorage.clear(); });

describe('permisos de Correlativos en la gestión de perfiles', () => {
  it('agrupa los permisos de Correlativos dentro de Configuración, una sola vez cada uno y con nombre legible', async () => {
    await abrir([]);
    const grupo = host.querySelector('[data-modulo="configuracion"]')!;
    // Casilla del módulo en el título + 2 submódulos + aviso + 6 operaciones sensibles.
    expect(grupo.querySelectorAll('input')).toHaveLength(10);
    expect(grupo.textContent).not.toContain('FAREGAS_');
    expect(grupo.textContent).not.toContain('MENU_');
    expect(host.querySelectorAll('input[type="checkbox"][class*="accent-[#052a79]"]').length).toBeGreaterThan(0);
    for (const texto of ['Ajustes, pérdidas', 'Compensar movimientos', 'Cerrar, anular', 'Activar sedes', 'Configurar hojas', 'Rectificar correlativos', 'Recibir alertas de stock']) {
      expect([...host.querySelectorAll('label')].filter((l) => l.textContent?.startsWith(texto)), texto).toHaveLength(1);
    }
  });

  it('una operación solo se puede marcar con Correlativos habilitado; los avisos son independientes', async () => {
    await abrir(['MENU_CONFIGURACION']);
    expect(casilla('Ajustes, pérdidas').disabled).toBe(true);
    expect(casilla('Recibir alertas').disabled).toBe(false);
    await pulsar(casilla('Correlativos'));
    await pulsar(casilla('Ajustes, pérdidas'));
    await pulsar(casilla('Recibir alertas'));
    expect(await guardar()).toEqual({ permisos: ['FAREGAS_CORRELATIVOS_AJUSTAR', AVISOS, 'MENU_CONFIGURACION_CORRELATIVOS'], revocados: [] });
  });

  it('al quitar Correlativos se retiran sus operaciones y se conservan los avisos', async () => {
    await abrir(CATALOGO.map((p) => p.clave));
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(true);
    await pulsar(casilla('Correlativos'));
    expect(confirmar).toHaveBeenCalledOnce();
    expect(await guardar()).toEqual({ permisos: [], revocados: [...OPERACIONES, 'MENU_CONFIGURACION_CORRELATIVOS'].sort() });
  });

  it('retira una sola operación sin tocar las demás', async () => {
    await abrir(CATALOGO.map((p) => p.clave));
    await pulsar(casilla('Cerrar, anular'));
    expect(await guardar()).toEqual({ permisos: [], revocados: ['FAREGAS_CORRELATIVOS_CERRAR'] });
  });
});
