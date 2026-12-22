// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import TabEmpresas from './TabEmpresas';
import { faregasConfigApi } from '../../../services/faregas-config.api';

const sede = (key: string, nombre: string, telefono: string | null, correo: string | null, activo = true) => ({
  key, nombre, direccion: '', telefono, correo, activo, empresa_key: 'FAREGAS', empresa_nombre: 'FAREGAS S.A.C.',
});

let root: Root;
let host: HTMLDivElement;

const campo = (etiqueta: string) => host.querySelector<HTMLInputElement>(`[aria-label="${etiqueta}"]`)!;
const boton = (etiqueta: string) => host.querySelector<HTMLButtonElement>(`[aria-label="${etiqueta}"]`)!;
const escribir = async (input: HTMLInputElement, valor: string) => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, valor);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
};
const codigos = () => [...host.querySelectorAll('table')].at(-1)!.querySelectorAll('tbody tr td:first-child');

describe('Empresa asignada por sede: teléfono y correo corporativo', () => {
  beforeEach(async () => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    vi.spyOn(faregasConfigApi, 'obtenerEmpresas').mockResolvedValue([]);
    vi.spyOn(faregasConfigApi, 'obtenerSedesEmpresas').mockResolvedValue([
      sede('98', 'SURCO', '932601537', 'cert_surco@faregas.pe'),
      sede('160', 'SURQUILLO', '942903484', 'cert_surquillo@faregas.pe'),
      sede('25', 'ICA', null, null, false),
    ] as never);
    vi.stubGlobal('confirm', vi.fn(() => true));
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => { root.render(<TabEmpresas />); });
  });

  afterEach(async () => {
    await act(async () => { root.unmount(); });
    host.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('muestra las columnas y el contacto propio de cada sede', () => {
    const titulos = [...[...host.querySelectorAll('table')].at(-1)!.querySelectorAll('th')].map((th) => th.textContent);
    expect(titulos).toEqual(['Código', 'Sede', 'Empresa asignada', 'Teléfono corporativo', 'Correo corporativo', 'Estado sede', 'Contacto']);
    expect(campo('Teléfono de SURCO').value).toBe('932601537');
    expect(campo('Correo de SURQUILLO').value).toBe('cert_surquillo@faregas.pe');
    expect(campo('Teléfono de ICA').value).toBe('');
  });

  it('busca también por teléfono y por correo', async () => {
    const buscar = campo('Buscar sede, empresa, teléfono o correo');
    await escribir(buscar, '942903');
    expect([...codigos()].map((td) => td.textContent)).toEqual(['160']);
    await escribir(buscar, 'cert_surco@');
    expect([...codigos()].map((td) => td.textContent)).toEqual(['98']);
  });

  it('pide confirmación, guarda solo la sede editada y lo avisa', async () => {
    const guardar = vi.spyOn(faregasConfigApi, 'guardarContactoSede').mockImplementation(async (_key, contacto) => contacto);
    expect(boton('Guardar contacto de SURCO').disabled).toBe(true);
    await escribir(campo('Teléfono de SURCO'), ' 999888777 ');
    vi.mocked(confirm).mockReturnValueOnce(false);
    await act(async () => { boton('Guardar contacto de SURCO').click(); });
    expect(guardar).not.toHaveBeenCalled();
    await act(async () => { boton('Guardar contacto de SURCO').click(); });
    expect(guardar.mock.calls).toEqual([['98', { telefono: '999888777', correo: 'cert_surco@faregas.pe' }]]);
    expect(host.textContent).toContain('Contacto guardado.');
    expect(campo('Teléfono de SURCO').value).toBe('999888777');
    expect(campo('Teléfono de SURQUILLO').value).toBe('942903484');
    expect(boton('Guardar contacto de SURCO').disabled).toBe(true);
  });

  it('no deja guardar un formato inválido y muestra el error del servidor sin perder lo escrito', async () => {
    await escribir(campo('Correo de SURCO'), 'surco@');
    expect(host.textContent).toContain('Use un formato como cert_surco@faregas.pe.');
    expect(boton('Guardar contacto de SURCO').disabled).toBe(true);
    vi.spyOn(faregasConfigApi, 'guardarContactoSede').mockRejectedValue(new Error('Su usuario no tiene asignada esta sede.'));
    await escribir(campo('Correo de SURCO'), 'otro@faregas.pe');
    await act(async () => { boton('Guardar contacto de SURCO').click(); });
    expect(host.textContent).toContain('Su usuario no tiene asignada esta sede.');
    expect(campo('Correo de SURCO').value).toBe('otro@faregas.pe');
    await act(async () => { boton('Descartar cambios de SURCO').click(); });
    expect(campo('Correo de SURCO').value).toBe('cert_surco@faregas.pe');
  });
});
