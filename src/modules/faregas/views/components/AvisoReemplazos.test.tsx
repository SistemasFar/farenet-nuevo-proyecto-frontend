// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { faregasCorrelativosSedeApi } from '../../services/faregas-correlativos-sede.api';
import { AvisoNumeroConsultado, AvisoReemplazos } from './AvisoReemplazos';

vi.mock('../../services/faregas-correlativos-sede.api', () => ({ faregasCorrelativosSedeApi: { consultarNumero: vi.fn() } }));
const consultar = vi.mocked(faregasCorrelativosSedeApi.consultarNumero);

let root: Root;
let host: HTMLDivElement;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  consultar.mockReset();
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(() => act(async () => { root.unmount(); host.remove(); }));
const mostrar = (nodo: React.ReactNode) => act(async () => { root.render(nodo); });

it('muestra a cuál reemplaza y la cadena completa, con un solo número vigente', async () => {
  await mostrar(<AvisoReemplazos reemplazos={[
    { tipo: 'RECTIFICACION', numeroAnterior: 'DG-39-000001', numeroNuevo: 'DG-39-000002' },
    { tipo: 'DUPLICADO', numeroAnterior: 'DG-39-000002', numeroNuevo: 'DG-39-000003' },
  ]} />);
  expect(host.textContent).toContain('Este certificado reemplaza al certificado N.° DG-39-000002, anulado por emisión de duplicado.');
  expect([...host.querySelectorAll('s')].map((n) => n.textContent)).toEqual(['DG-39-000001', 'DG-39-000002']);
  expect(host.querySelector('strong')?.textContent).toBe('DG-39-000003 (vigente)');
  await mostrar(<AvisoReemplazos reemplazos={[]} />);
  expect(host.textContent).toBe('');
});

it('advierte al buscar un número reemplazado y no consulta mientras se escribe otra cosa', async () => {
  consultar.mockResolvedValue({ numero: 'DG-39-000001', certificadoId: 1, situacion: 'ANULADO_POR_REEMPLAZO', numeroVigente: 'DG-39-000003', mensaje: 'El certificado DG-39-000001 no es válido' });
  await mostrar(<AvisoNumeroConsultado busqueda="ABC123" />);
  expect(consultar).not.toHaveBeenCalled();
  await mostrar(<AvisoNumeroConsultado busqueda=" dg-39-000001 " />);
  expect(consultar).toHaveBeenCalledWith('DG-39-000001');
  expect(host.querySelector('[role="alert"]')?.textContent).toContain('no es válido');
  await mostrar(<AvisoNumeroConsultado busqueda="DG-39-000003" />);
  expect(host.querySelector('[role="alert"]')).toBeNull();
});
