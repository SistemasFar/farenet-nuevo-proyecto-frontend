// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { NuevoCertificadoView } from './NuevoCertificadoView';

const mocks = vi.hoisted(() => ({ swal: vi.fn(), borrador: vi.fn(), vehiculo: vi.fn(), guardarVehiculo: vi.fn(), guardarGnv: vi.fn(), gnv: vi.fn() }));
vi.mock('sweetalert2', () => ({ default: { fire: mocks.swal, close: vi.fn(), showLoading: vi.fn() } }));
vi.mock('../../services/faregas-certificados.api', () => ({
  faregasCertificadosApi: new Proxy({
    obtenerBorradorCompleto: mocks.borrador, obtenerVehiculo: mocks.vehiculo, guardarVehiculoBorrador: mocks.guardarVehiculo,
    guardarGnv: mocks.guardarGnv, obtenerGnv: mocks.gnv,
  } as Record<string, unknown>, { get: (o, k: string) => o[k] || (async () => ({ ok: true, data: null })) }),
}));
vi.mock('../../services/faregas-pagos.api', () => ({ faregasPagosApi: new Proxy({}, { get: () => async () => ({ ok: true, data: null }) }) }));
vi.mock('../../services/faregas-tarifas.api', () => ({
  faregasTarifasApi: new Proxy({ obtenerCatalogo: async () => ({ ok: true, catalogo: { sede: { key: '98', nombre: 'SURCO' }, categorias: [{ id: 1, codigo: 'GNV', nombre: 'GNV', servicios: [{
    id: 1, codigo: '0439', nombre: 'CERTIFICADO INICIAL GNV + CHIP', tipo_flujo: 'VEHICULAR_EXISTENTE', tipo_certificado_clave: 'GNV_ANUAL', modalidad: 'INICIAL',
    requiere_vehiculo: true, requiere_certificado: true, tarifa: { codigo: '0439', precio: 100, importeTotal: 100 } }] }] } }) } as Record<string, unknown>, { get: (o, k: string) => o[k] || (async () => ({ ok: true, data: [] })) }),
}));
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
const esperar = (ms = 60) => act(async () => { await new Promise((ok) => setTimeout(ok, ms)); });
const abrir = async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ ok: true, data: [] }), { status: 200, headers: { 'content-type': 'application/json' } })));
  const caja = document.body.appendChild(document.createElement('div'));
  root = createRoot(caja);
  await act(async () => root?.render(<MemoryRouter initialEntries={['/faregas/certificados/71/continuar']}><Routes>
    <Route element={<Outlet context={{ permisos: ['MENU_INICIO'], plantaKey: '98', plantaNombre: 'SURCO' }} />}>
      <Route path="/faregas/certificados/:id/continuar" element={<NuevoCertificadoView />} /></Route>
  </Routes></MemoryRouter>));
  await esperar();
  return caja;
};
const consultar = async (caja: HTMLElement) => {
  const boton = [...caja.querySelectorAll('button')].find((b) => /^consultar/i.test(b.textContent?.trim() || ''));
  expect(boton, [...caja.querySelectorAll('button')].map((b) => b.textContent).join(' | ')).toBeTruthy();
  await act(async () => boton!.click());
  await esperar(120);
};
const borrador = (combustible: string | null, estado = 'BORRADOR', pasoActual = 'DATOS_INICIALES') => ({ ok: true, data: {
  id: 71, estado, pasoActual, tipo: { clave: 'GNV_ANUAL' }, tarifaCodigo: '0439',
  servicio: { codigo: '0439', nombre: 'CERTIFICADO INICIAL GNV + CHIP', modalidad: 'INICIAL' }, titulares: [],
  vehiculo: { placa: 'ABC123', categoria: 'M1', combustible, marca: 'TOYOTA' } } });
const historico = (extra = {}) => ({ data: { placa: 'ABC123', categoria: 'M1', marca: 'TOYOTA', modelo: 'YARIS', numeroMotor: 'MOTOR-1',
  combustible: 'BI-COMBUSTIBLE GNV', pesoNeto: '1100', origen: 'FAREGAS', ...extra } });
const titulos = () => mocks.swal.mock.calls.map(([arg]) => (typeof arg === 'string' ? arg : arg.title));

describe('consulta de placa en GNV inicial', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.swal.mockResolvedValue({ isConfirmed: true });
    mocks.guardarVehiculo.mockResolvedValue({ ok: true });
    mocks.guardarGnv.mockResolvedValue({ ok: true });
    mocks.gnv.mockResolvedValue({ data: { gnv: null, componentes: [], verificaciones: [] } });
  });
  afterEach(async () => { await act(async () => root?.unmount()); document.body.innerHTML = ''; vi.unstubAllGlobals(); });

  it('ABC123 con historial ya convertido: conserva los demás datos y guarda el combustible original vacío', async () => {
    mocks.borrador.mockResolvedValue(borrador(null));
    mocks.vehiculo.mockResolvedValue(historico());
    const caja = await abrir();
    await consultar(caja);
    const guardado = mocks.guardarVehiculo.mock.calls.at(-1)![1];
    expect(guardado).toMatchObject({ placa: 'ABC123', marca: 'TOYOTA', modelo: 'YARIS', numeroMotor: 'MOTOR-1', combustible: null });
    expect(mocks.guardarGnv.mock.calls.at(-1)![1]).toMatchObject({ modalidad: 'INICIAL', combustiblePosterior: 'BI - COMBUSTIBLE GNV' });
    expect(titulos()).toContain('Vehículo encontrado; revise los datos');
    expect(titulos()).not.toContain('No se pudo consultar');
    expect(caja.textContent).toContain('ya corresponde al resultado de la conversión a GNV');
  });

  it('un combustible original válido llega intacto y sin advertencia', async () => {
    mocks.borrador.mockResolvedValue(borrador(null));
    mocks.vehiculo.mockResolvedValue(historico({ combustible: 'GASOLINA' }));
    await consultar(await abrir());
    expect(mocks.guardarVehiculo.mock.calls.at(-1)![1].combustible).toBe('GASOLINA');
    expect(titulos()).toContain('Vehículo encontrado');
  });

  it('pesos iguales antes y después dejan pendiente el posterior', async () => {
    mocks.borrador.mockResolvedValue(borrador(null));
    mocks.vehiculo.mockResolvedValue(historico({ combustible: 'GASOLINA', gnvFaregas: { peso_neto_posterior: 1100, componentes: [] } }));
    const caja = await abrir();
    await consultar(caja);
    expect(mocks.guardarGnv.mock.calls.at(-1)![1].pesoNetoPosterior).toBeNull();
    expect(caja.textContent).toContain('verifique ambos pesos');
  });

  it('si el servidor rechaza un dato recuperado, la consulta no se pierde', async () => {
    mocks.borrador.mockResolvedValue(borrador(null));
    mocks.vehiculo.mockResolvedValue(historico({ combustible: 'GASOLINA' }));
    mocks.guardarGnv.mockRejectedValue(Object.assign(new Error('Dato observado'), { status: 400 }));
    const caja = await abrir();
    await consultar(caja);
    expect(titulos()).not.toContain('No se pudo consultar');
    expect(mocks.swal).toHaveBeenCalledWith('Datos por revisar', expect.stringContaining('Dato observado'), 'warning');
    expect(caja.textContent).toContain('Consultar nuevamente');
  });

  it('el borrador #71 ya guardado con el combustible convertido abre con el campo pendiente', async () => {
    mocks.borrador.mockResolvedValue(borrador('BI-COMBUSTIBLE GNV'));
    expect((await abrir()).textContent).toContain('ya corresponde al resultado de la conversión a GNV');
  });
});
