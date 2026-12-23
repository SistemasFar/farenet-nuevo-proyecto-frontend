// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { UserDisplayName } from '../components/ui/UserDisplayName';
import { cargarNombresUsuario, nombreUsuario, usuariosConNombre } from './nombres-usuario';

const { faregasFetch } = vi.hoisted(() => ({ faregasFetch: vi.fn() }));
vi.mock('../services/faregas-http-client', () => ({ faregasFetch }));

describe('nombre real de los usuarios', () => {
  beforeEach(() => {
    faregasFetch.mockResolvedValue({ data: [{ username: 'gibarra', nombre: 'GRACE IBARRA' }, { username: 'antiguo', nombre: null }] });
  });

  it('mientras no cargan los nombres muestra el login, y se actualiza solo', async () => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    const host = document.createElement('div');
    const root = createRoot(host);
    await act(async () => root.render(<UserDisplayName usuario="gibarra" />));
    expect(host.textContent).toBe('gibarra');
    await act(async () => cargarNombresUsuario());
    expect(host.textContent).toBe('GRACE IBARRA');
    await act(async () => root.unmount());
  });

  it('avisa cuando no hay nombre registrado y no toca lo que ya es un nombre', async () => {
    await cargarNombresUsuario();
    expect(['antiguo', 'SISTEMA', 'JUAN PÉREZ', '', null].map((u) => nombreUsuario(u)))
      .toEqual(['antiguo (sin nombre registrado)', 'SISTEMA', 'JUAN PÉREZ', '-', '-']);
    expect(usuariosConNombre().map((u) => u.username)).toEqual(['antiguo', 'gibarra']);
  });

  it('si la consulta falla conserva los nombres ya cargados', async () => {
    await cargarNombresUsuario();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    faregasFetch.mockRejectedValue(new Error('sin red'));
    await cargarNombresUsuario();
    expect(nombreUsuario('gibarra')).toBe('GRACE IBARRA');
  });
});
