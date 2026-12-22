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
const CATALOGO = ['MENU_CHIPS', 'MENU_CHIPS_INVENTARIO', 'MENU_CHIPS_VENTAS', 'MENU_CHIPS_TIPOS', 'CHIPS_VER', 'CHIPS_BAJA',
  'MENU_FACTURACION', 'MENU_FACTURACION_COMPROBANTES', 'FAREGAS_ANULAR_COMPROBANTE', 'FAREGAS_NOTA_CREDITO',
  'FAREGAS_ESQUELA_REGISTRAR', 'FAREGAS_ESQUELA_DOCUMENTOS', 'PERMISO_DESCONOCIDO_X',
  'MENU_CONFIGURACION', 'MENU_CONFIGURACION_CORRELATIVOS', 'FAREGAS_CHIPS_CENTRAL_VER', 'FAREGAS_CHIPS_CENTRAL_RECIBIR', 'FAREGAS_CHIPS_CENTRAL_DISTRIBUIR',
  'FAREGAS_CORRELATIVOS_CENTRAL_VER', 'FAREGAS_CORRELATIVOS_CENTRAL_RECIBIR', 'FAREGAS_CORRELATIVOS_CENTRAL_DISTRIBUIR']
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

const modulo = (id: string) => host.querySelector(`[data-modulo="${id}"]`)!;
const acceso = (id: string) => modulo(id).querySelector<HTMLInputElement>('input[aria-label^="Acceso al módulo"]');

describe('editor jerárquico de permisos del perfil', () => {
  it('pone la casilla de acceso en el título del módulo y no la repite como tarjeta', async () => {
    await abrir([]);
    expect(acceso('chips')?.getAttribute('aria-label')).toBe('Acceso al módulo Inventario de chips');
    expect(host.textContent).not.toMatch(/Acceso a Inventario/);
    const textos = [...modulo('chips').querySelectorAll('label')].map((l) => l.textContent);
    expect(textos.some((t) => t?.startsWith('Inventario por sede'))).toBe(true);
    expect(textos.some((t) => t?.startsWith('Ventas'))).toBe(true);
    expect(textos.some((t) => t?.startsWith('Administración del catálogo de chips'))).toBe(true);
    // Esquela no tiene permiso de módulo: no se inventa casilla en el título.
    expect(acceso('esquela')).toBeNull();
    // Una clave desconocida nunca se oculta.
    expect(host.textContent).toContain('PERMISO_DESCONOCIDO_X');
  });

  it('activar un módulo concede solo su acceso: ni submódulos ni acciones sensibles', async () => {
    await abrir([]);
    await pulsar(acceso('chips')!);
    await pulsar(acceso('facturacion')!);
    expect(await guardar()).toEqual({ permisos: ['MENU_CHIPS', 'MENU_FACTURACION'], revocados: [] });
  });

  it('almacén central: seis permisos separados; cada acción exige la consulta y no arrastra a las demás', async () => {
    await abrir([]);
    expect(modulo('chips').textContent).toContain('Almacén central');
    expect(modulo('configuracion').textContent).toContain('Distribuir correlativos y materiales a las sedes');
    expect(casilla('Distribuir chips a las sedes').disabled).toBe(true);
    await pulsar(acceso('chips')!);
    await pulsar(casilla('Inventario por sede'));
    expect(casilla('Distribuir chips a las sedes').disabled).toBe(true);
    await pulsar(casilla('Almacén central'));
    await pulsar(casilla('Distribuir chips a las sedes'));
    await pulsar(acceso('configuracion')!);
    await pulsar(host.querySelector('[data-modulo="configuracion"] label input')!);
    await pulsar(casilla('Correlativos: Almacén central'));
    await pulsar(casilla('Registrar recepciones centrales de correlativos'));
    expect((await guardar()).permisos).toEqual(['FAREGAS_CHIPS_CENTRAL_DISTRIBUIR', 'FAREGAS_CHIPS_CENTRAL_VER', 'FAREGAS_CORRELATIVOS_CENTRAL_RECIBIR',
      'FAREGAS_CORRELATIVOS_CENTRAL_VER', 'MENU_CHIPS', 'MENU_CHIPS_INVENTARIO', 'MENU_CONFIGURACION', 'MENU_CONFIGURACION_CORRELATIVOS']);
  });

  it('almacén central: retirar la consulta o el submódulo retira lo que depende de él y nada más', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const central = ['FAREGAS_CHIPS_CENTRAL_VER', 'FAREGAS_CHIPS_CENTRAL_RECIBIR', 'FAREGAS_CHIPS_CENTRAL_DISTRIBUIR'];
    await abrir(['MENU_CHIPS', 'MENU_CHIPS_INVENTARIO', 'CHIPS_BAJA', ...central]);
    await pulsar(casilla('Almacén central'));
    expect(await guardar()).toEqual({ permisos: [], revocados: [...central].sort() });
    await act(async () => { root.unmount(); }); host.remove();
    await abrir(['MENU_CHIPS', 'MENU_CHIPS_INVENTARIO', 'MENU_CHIPS_VENTAS', ...central]);
    await pulsar(casilla('Inventario por sede'));
    expect(await guardar()).toEqual({ permisos: [], revocados: [...central, 'MENU_CHIPS_INVENTARIO'].sort() });
  });

  it('módulos y submódulos en azul, funcionalidades en dorado, en todos los módulos', async () => {
    await abrir([]);
    const color = (e: Element) => /accent-\[(#\w+)\]/.exec(e.className)?.[1];
    for (const seccion of host.querySelectorAll('[data-modulo] > div[id] > div')) {
      const esperado = seccion.querySelector('h5')!.textContent === 'Submódulos' ? '#052a79' : '#f59e0b';
      for (const e of seccion.querySelectorAll('input')) expect(color(e), e.closest('label')!.textContent!).toBe(esperado);
    }
    for (const id of ['chips', 'facturacion', 'configuracion']) expect(color(acceso(id)!)).toBe('#052a79');
    const submodulos = [...modulo('chips').querySelectorAll('h5')].find((h) => h.textContent === 'Submódulos')!.nextElementSibling!;
    expect([...submodulos.querySelectorAll('label .font-medium')].map((e) => e.textContent)).toEqual(
      ['Inventario por sede', 'Ventas', 'Almacén central', 'Administración del catálogo de chips']);
  });

  it('contraer y expandir no cambia asignaciones; guardar sin cambios no envía altas ni bajas', async () => {
    await abrir(['MENU_CHIPS', 'MENU_CHIPS_INVENTARIO', 'CHIPS_BAJA']);
    const plegar = modulo('chips').querySelector<HTMLButtonElement>('button[aria-expanded]')!;
    await pulsar(plegar);
    await pulsar(plegar);
    expect(await guardar()).toEqual({ permisos: [], revocados: [] });
  });
});
