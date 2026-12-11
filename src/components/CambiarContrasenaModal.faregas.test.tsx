// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, test, vi } from 'vitest';
import { CambiarContrasenaModal } from './CambiarContrasenaModal';
import { authFaregasApi } from '@/services/api';

vi.mock('@/services/api', () => ({
  authApi: {},
  authFaregasApi: { cambiarContrasenaAsync: vi.fn() }
}));

test('el formulario acepta el envío corto y presenta la decisión de política del backend', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const api = vi.mocked(authFaregasApi.cambiarContrasenaAsync);
  api.mockRejectedValueOnce(new Error('La nueva contraseña debe tener al menos 5 caracteres.'));
  api.mockResolvedValueOnce({ success: true, message: 'Contraseña actualizada' });
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  vi.useFakeTimers();
  const logout = vi.fn();
  const valor = (posicion: number, value: string) => {
    const entrada = host.querySelectorAll('input')[posicion];
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(entrada, value);
    entrada.dispatchEvent(new Event('input', { bubbles: true }));
  };
  try {
    await act(async () => root.render(<CambiarContrasenaModal
      isOpen isFaregas username="operador" onClose={() => {}} onSuccessLogout={logout} />));
    expect(host.textContent).not.toContain('mínimo 12 caracteres');
    await act(async () => { valor(0, 'AnteriorFixture!'); valor(1, 'abcd'); valor(2, 'def'); });
    await act(async () => host.querySelector<HTMLButtonElement>('button[type=submit]')?.click());
    expect(api).not.toHaveBeenCalled();
    await act(async () => valor(2, 'abcd'));
    await act(async () => host.querySelector<HTMLButtonElement>('button[type=submit]')?.click());
    expect(host.textContent).toContain('al menos 5 caracteres');
    await act(async () => { valor(1, 'abcde'); valor(2, 'abcde'); });
    await act(async () => host.querySelector<HTMLButtonElement>('button[type=submit]')?.click());
    expect(api).toHaveBeenLastCalledWith('AnteriorFixture!', 'abcde', 'abcde');
    await act(async () => vi.advanceTimersByTime(2200));
    expect(logout).toHaveBeenCalledOnce();
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.useRealTimers();
  }
});
