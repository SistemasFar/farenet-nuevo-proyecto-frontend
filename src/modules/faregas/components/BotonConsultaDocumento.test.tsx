// @vitest-environment jsdom
import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Swal from 'sweetalert2';
import { faregasClientesApi } from '../services/faregas-clientes.api';
import { BotonConsultaDocumento } from './BotonConsultaDocumento';

vi.mock('sweetalert2', () => ({ default: { fire: vi.fn() } }));
vi.mock('../services/faregas-clientes.api', () => ({ faregasClientesApi: { autocompletarPersona: vi.fn(), consultarDocumento: vi.fn() } }));

const noEncontrado = Object.assign(new Error('Persona no encontrada.'), { status: 404 });
let contenedor: HTMLDivElement;
let raiz: Root;
const mostrar = (elemento: ReactElement) => act(async () => raiz.render(elemento));
const boton = () => contenedor.querySelector<HTMLButtonElement>('button[aria-label="Buscar documento"]')!;
const pulsar = () => act(async () => { boton().click(); await new Promise((ok) => setTimeout(ok)); });

describe('lupa de documento (proveedor simulado)', () => {
  beforeEach(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    contenedor = document.body.appendChild(document.createElement('div'));
    raiz = createRoot(contenedor);
    vi.clearAllMocks();
    vi.mocked(Swal.fire).mockResolvedValue({ isConfirmed: true } as never);
    vi.mocked(faregasClientesApi.autocompletarPersona).mockRejectedValue(noEncontrado);
  });
  afterEach(() => { act(() => raiz.unmount()); contenedor.remove(); });

  it('RUC: trae razón social y dirección fiscal', async () => {
    vi.mocked(faregasClientesApi.consultarDocumento).mockResolvedValue({ encontrado: true, origen: 'SUNAT', data: { nombreRazonSocial: 'TALLER SAC', direccion: 'AV. LIMA 123' } } as never);
    const onDatos = vi.fn();
    await mostrar(<BotonConsultaDocumento tipoDocumento="RUC" numero="20000000001" onDatos={onDatos} />);
    await pulsar();
    expect(onDatos).toHaveBeenCalledWith(expect.objectContaining({ nombreRazonSocial: 'TALLER SAC', direccion: 'AV. LIMA 123' }));
  });

  it('pregunta antes de reemplazar otro nombre y respeta «Mantener lo escrito»', async () => {
    vi.mocked(faregasClientesApi.consultarDocumento).mockResolvedValue({ encontrado: true, origen: 'RENIEC', data: { nombreRazonSocial: 'QUISPE ROSA' } } as never);
    vi.mocked(Swal.fire).mockResolvedValue({ isConfirmed: false } as never);
    const onDatos = vi.fn();
    await mostrar(<BotonConsultaDocumento tipoDocumento="DNI" numero="40000001" actual={{ nombreRazonSocial: 'OTRA PERSONA' }} onDatos={onDatos} />);
    await pulsar();
    expect(Swal.fire).toHaveBeenCalledWith(expect.objectContaining({ title: '¿Reemplazar los datos escritos?' }));
    expect(onDatos).not.toHaveBeenCalled();
  });

  it('si el proveedor falla se puede seguir a mano', async () => {
    vi.mocked(faregasClientesApi.consultarDocumento).mockResolvedValue({ encontrado: false, origen: 'EXTERNO_TIMEOUT', mensaje: 'El servicio de consulta no está disponible temporalmente.' } as never);
    const onDatos = vi.fn();
    await mostrar(<BotonConsultaDocumento tipoDocumento="DNI" numero="40000001" onDatos={onDatos} />);
    await pulsar();
    expect(Swal.fire).toHaveBeenCalledWith(expect.objectContaining({ text: expect.stringContaining('manualmente') }));
    expect(onDatos).not.toHaveBeenCalled();
    expect(boton().disabled).toBe(false);
  });

  it('no consulta un documento incompleto y sólo-consulta no pasa por clientes', async () => {
    await mostrar(<BotonConsultaDocumento tipoDocumento="DNI" numero="4000" onDatos={vi.fn()} />);
    await pulsar();
    expect(Swal.fire).toHaveBeenCalled();
    expect(faregasClientesApi.consultarDocumento).not.toHaveBeenCalled();
    vi.mocked(faregasClientesApi.consultarDocumento).mockResolvedValue({ encontrado: false, mensaje: 'x' } as never);
    await mostrar(<BotonConsultaDocumento soloConsulta tipoDocumento="ruc" numero="20000000001" onDatos={vi.fn()} />);
    await pulsar();
    expect(faregasClientesApi.consultarDocumento).toHaveBeenCalledWith('RUC', '20000000001', true);
    expect(faregasClientesApi.autocompletarPersona).not.toHaveBeenCalled();
  });
});
