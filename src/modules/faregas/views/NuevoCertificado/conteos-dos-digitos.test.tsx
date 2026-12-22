// @vitest-environment jsdom
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CamposVehiculoCertificado } from './components/NuevoCertificado/CamposVehiculoCertificado';
import { obtenerCamposVehiculoCertificado } from './faregas-certificado-campos';

let host: HTMLDivElement;
let root: Root;
let guardado: Record<string, unknown>;

function Formulario({ inicial }: { inicial: Record<string, unknown> }) {
  const [form, setForm] = useState(inicial);
  guardado = form;
  return (
    <CamposVehiculoCertificado campos={obtenerCamposVehiculoCertificado('CONFORMIDAD')} formVehiculo={form}
      onChange={(e) => { const { name, value } = e.target; setForm((f) => ({ ...f, [name]: value })); }}
      categoriaVehicular="M1" categoriasVehiculares={[]} onCategoriaVehicularChange={() => undefined} erroresCampo={{}} obligatorios={new Set()} />
  );
}
const montar = (inicial: Record<string, unknown>) => act(async () => { root.render(<Formulario inicial={inicial} />); });
const input = (nombre: string) => host.querySelector<HTMLInputElement>(`input[name="${nombre}"]`)!;
const escribir = (nombre: string, valor: string) => act(async () => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input(nombre), valor);
  input(nombre).dispatchEvent(new Event('input', { bubbles: true }));
});

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(async () => { await act(async () => { root.unmount(); }); host.remove(); });

describe.each(['numeroAsientos', 'numeroPasajeros'])('Conformidad: %s', (nombre) => {
  it('se puede borrar completo y volver a digitar sin que aparezca el cero mientras se escribe', async () => {
    await montar({ [nombre]: '05' });
    expect(input(nombre).value).toBe('05');
    await act(async () => { input(nombre).focus(); });
    await escribir(nombre, '');
    expect(input(nombre).value).toBe('');
    await escribir(nombre, '2');
    expect(input(nombre).value).toBe('2');
    await act(async () => { input(nombre).blur(); });
    expect(input(nombre).value).toBe('02');
    expect(guardado[nombre]).toBe('02');
  });

  it('un valor de dos cifras no cambia y vacío sigue vacío', async () => {
    await montar({ [nombre]: '' });
    await act(async () => { input(nombre).focus(); });
    await escribir(nombre, '15');
    expect(input(nombre).value).toBe('15');
    await act(async () => { input(nombre).blur(); });
    expect(input(nombre).value).toBe('15');
    await act(async () => { input(nombre).focus(); });
    await escribir(nombre, '');
    await act(async () => { input(nombre).blur(); });
    expect(input(nombre).value).toBe('');
  });
});
