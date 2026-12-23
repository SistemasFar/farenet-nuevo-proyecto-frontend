// @vitest-environment jsdom
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Calendario } from './Calendario';
import { ListaSedes } from './ListaSedes';
import { SelectorDG } from './SelectorDG';
import { SelectorSede } from './SelectorSede';
import { nombreCorrelativo } from '../../utils/correlativo-dg';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root;
let host: HTMLDivElement;
const montar = async (nodo: React.ReactNode) => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => { root.render(nodo); });
};
const tecla = (elemento: Element, key: string) => act(async () => { elemento.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); });
const pulsar = (elemento: Element) => act(async () => { (elemento as HTMLElement).click(); });
const escribir = (campo: HTMLInputElement, valor: string) => act(async () => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(campo, valor);
  campo.dispatchEvent(new Event('input', { bubbles: true }));
});
const opciones = () => [...host.querySelectorAll('[role=option]')].map((o) => o.textContent);
const sedes = ['ATE', 'COLINA', 'SAN BORJA', 'SURCO', 'SURQUILLO', 'TRUJILLO'].map((nombre, i) => ({ key: String(i), nombre }));

afterEach(async () => { await act(async () => { root.unmount(); }); host.remove(); });

describe('Sedes', () => {
  it('muestra solo las sedes recibidas, las filtra y se elige con el teclado', async () => {
    const elegir = vi.fn();
    await montar(<ListaSedes sedes={sedes} seleccionada="3" onElegir={elegir} />);
    expect(opciones()).toEqual(sedes.map((s) => s.nombre));
    expect(host.querySelector('[aria-selected=true]')?.textContent).toBe('SURCO');
    const buscador = host.querySelector('input')!;
    await escribir(buscador, 'surq');
    expect(opciones()).toEqual(['SURQUILLO']);
    await tecla(buscador, 'Enter');
    expect(elegir).toHaveBeenCalledWith('4');
    await escribir(buscador, 'lima');
    expect(host.textContent).toContain('No hay sedes con ese nombre');
  });

  it('el selector de la cabecera se cierra con Escape sin cambiar de sede', async () => {
    const cambiar = vi.fn();
    await montar(<SelectorSede sedes={sedes} activa="3" nombre="SURCO" onCambiar={cambiar} />);
    const boton = host.querySelector('button')!;
    await pulsar(boton);
    expect(boton.getAttribute('aria-expanded')).toBe('true');
    await tecla(document.activeElement ?? host, 'Escape');
    expect(host.querySelector('[role=listbox]')).toBeNull();
    expect(cambiar).not.toHaveBeenCalled();
  });
});

describe('Tipos de correlativo', () => {
  it('usa exactamente los tres nombres definidos', () => {
    expect(['22', '39', '41', 'MIXTO'].map(nombreCorrelativo)).toEqual(['DG-22 GNV', 'DG-39 Conformidad', 'DG-41 GLP', 'Mixto histórico']);
  });

  it('elige uno y conserva el código interno', async () => {
    const elegir = vi.fn();
    await montar(<SelectorDG series={[{ serie: '22' }, { serie: '39' }, { serie: '41' }]} valor="22" onElegir={elegir} />);
    const radios = [...host.querySelectorAll('input')];
    expect(radios.map((r) => [r.getAttribute('aria-label'), r.checked])).toEqual([['DG-22 GNV', true], ['DG-39 Conformidad', false], ['DG-41 GLP', false]]);
    await pulsar(radios[2]);
    expect(elegir).toHaveBeenCalledWith('41');
  });
});

describe('Calendario', () => {
  it('escribe la fecha en el campo y avisa a React', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const Prueba = () => { const [f, setF] = useState('2026-12-23'); return <><input type="date" value={f} onChange={(e) => setF(e.target.value)} /><output>{f}</output><Calendario /></>; };
    await montar(<Prueba />);
    await act(async () => { host.querySelector('input')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: 5 })); });
    const dia = [...document.querySelectorAll('.fg-calendario-dias button:not([data-otro-mes=true])')].find((b) => b.textContent === '15');
    expect(dia).toBeTruthy();
    await pulsar(dia!);
    expect(host.querySelector('output')!.textContent).toBe('2026-12-15');
    vi.unstubAllGlobals();
  });
});
