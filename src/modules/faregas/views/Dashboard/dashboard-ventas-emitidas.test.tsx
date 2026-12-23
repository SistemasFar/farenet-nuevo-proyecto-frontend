// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import type { ReporteFinancieroResponse, VentasEmitidasDashboard } from '../../services/faregas-dashboard.api';
import { construirHojasResumenDashboard } from '../../utils/faregas-resumen-dashboard';
import { construirHojaConsolidado } from '../../utils/faregas-reporte-financiero';
import { FaregasDashboardView } from './FaregasDashboardView';

const mocks = vi.hoisted(() => ({
  obtener: vi.fn(),
  contexto: { permisos: ['MENU_DASHBOARD'], plantaKey: '98', plantaNombre: 'SURCO', plantasDisponibles: [] }
}));
vi.mock('react-router-dom', () => ({ useOutletContext: () => mocks.contexto }));
vi.mock('../../services/faregas-dashboard.api', () => ({ faregasDashboardApi: { obtenerVentasEmitidas: mocks.obtener } }));

const datos: VentasEmitidasDashboard = {
  totales: { bruto: 1000, descuentos: 190, ajustes: 0, reducciones: 190, neto: 810, comprobantes: 10, certificados: 8, cortesias: 1, cobrado: 650, saldo: 160 },
  sedes: [{ sede: 'SURCO', bruto: 1000, descuentos: 190, ajustes: 0, neto: 810 }],
  usuarios: [{ usuario: 'ejemplo', comprobantes: 10, certificados: 8, duplicados: 1, productos: 1, neto: 810 }],
  tipos: [
    { id: 'certificados', tipo: 'Certificados', cantidad: 8, neto: 810, participacion: 100 },
    { id: 'duplicados', tipo: 'Duplicados', cantidad: 0, neto: 0, participacion: 0 },
    { id: 'hojas', tipo: 'Hojas', cantidad: 0, neto: 0, participacion: 0 },
    { id: 'productos', tipo: 'Chips / Productos', cantidad: 0, neto: 0, participacion: 0 },
  ],
  emisores: ['ejemplo'],
  metadatos: { desde: '2026-12-01', hasta: '2026-12-11', empresas: ['FAREGAS'], sedes: ['SURCO'],
    usuarioExportador: 'prueba', fechaGeneracion: '2026-12-11T06:00:00Z', usuarioEmisor: '' }
};

it('presenta solo dos pestañas, cuatro tarjetas en cada una y ayudas que se abren y cierran', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  mocks.obtener.mockResolvedValue(datos);
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(<FaregasDashboardView />));
    expect([...host.querySelectorAll('[role="tab"]')].map(b => b.textContent)).toEqual(['Resumen Ejecutivo', 'Detalle Operativo']);
    expect(host.querySelectorAll('article')).toHaveLength(4);
    expect(host.querySelectorAll('section h2')).toHaveLength(3);
    const sedes = host.querySelector('svg[aria-label="Ventas netas por sede"]')!;
    expect(sedes.querySelectorAll('g[role="img"]')).toHaveLength(1);
    expect(sedes.querySelector('g[role="img"]')?.getAttribute('aria-label')).toMatch(/SURCO.*810/);
    expect(sedes.querySelectorAll('line').length).toBeGreaterThan(2);
    const dona = host.querySelector('svg[aria-label="Composición de ventas"]')!;
    expect(dona.querySelectorAll('path')).toHaveLength(1);
    expect(dona.querySelector('path')?.getAttribute('d')).toMatch(/^M.+A.+Z$/);
    expect(host.querySelector('[aria-label="Participación por tipo de venta"]')?.textContent).toMatch(/Certificados.*810.*100 %.*Duplicados.*Hojas.*Chips/);
    const barraEmisor = host.querySelector('svg[aria-label="Comparación por emisor"] g[role="img"]')!;
    expect(barraEmisor.getAttribute('aria-label')).toMatch(/ejemplo.*810/);
    await act(async () => barraEmisor.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
    expect(host.querySelector('[role="tooltip"]')?.textContent).toMatch(/ejemplo.*810.*Venta neta/);
    await act(async () => barraEmisor.dispatchEvent(new MouseEvent('mouseout', { bubbles: true })));
    const botonComprobantes = host.querySelectorAll<HTMLButtonElement>('[aria-label="Comparar usuarios por"] button')[1];
    await act(async () => botonComprobantes.click());
    expect(botonComprobantes.getAttribute('aria-pressed')).toBe('true');
    expect(barraEmisor.getAttribute('aria-label')).toBe('ejemplo: 10');
    expect(mocks.obtener).toHaveBeenCalledTimes(1);
    const info = host.querySelector<HTMLButtonElement>('[aria-label="Explicación de Venta neta emitida"]')!;
    await act(async () => info.click());
    expect(host.querySelector('[role="tooltip"]')?.textContent).toMatch(/descuentos y ajustes/);
    await act(async () => info.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(host.querySelector('[role="tooltip"]')).toBeNull();
    await act(async () => host.querySelectorAll('[role="tab"]')[1].dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(host.querySelectorAll('article')).toHaveLength(4);
    expect(host.querySelectorAll('table')).toHaveLength(3);
    expect(host.querySelectorAll('details, summary, section svg')).toHaveLength(0);
    expect(host.textContent).not.toMatch(/Ver tabla|Ocultar tabla/);
    expect(host.querySelector('[aria-label="Tabla de sede"]')?.textContent).toMatch(/SURCO.*190.*810/);
    expect(host.querySelector('[aria-label="Tabla de usuario"] tbody tr td:nth-child(2)')?.textContent).toBe('8');
    expect(host.querySelector('[aria-label="Tabla de tipo"]')?.textContent).toContain('100 %');
    expect(host.querySelectorAll('[aria-label="Tabla de tipo"] tbody tr')).toHaveLength(4);
    expect(host.textContent).toContain('Cortesías excluidas');
    expect(mocks.obtener).toHaveBeenCalledWith(expect.objectContaining({ alcance: 'SEDE', plantaKey: '98' }), expect.anything());
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

it('representa varias categorías, sedes y usuarios usando los valores filtrados de la API', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const respuesta: VentasEmitidasDashboard = {
    ...datos,
    sedes: [{ ...datos.sedes[0], neto: 600 }, { sede: 'CALLAO', bruto: 210, descuentos: 0, ajustes: 0, neto: 210 }],
    usuarios: [{ ...datos.usuarios[0], comprobantes: 3, neto: 600 },
      { usuario: 'segundo', comprobantes: 7, certificados: 1, duplicados: 0, productos: 0, neto: 210 }],
    tipos: datos.tipos.map((t, i) => ({ ...t, neto: i ? 90 : 540, participacion: i ? 100 / 9 : 200 / 3 })),
  };
  mocks.obtener.mockClear().mockResolvedValue(respuesta);
  const host = document.createElement('div');
  const root = createRoot(host);
  try {
    await act(async () => root.render(<FaregasDashboardView />));
    const dona = host.querySelector('svg[aria-label="Composición de ventas"]')!;
    expect(dona.querySelectorAll('path')).toHaveLength(4);
    expect(new Set([...dona.querySelectorAll('path')].map(p => p.getAttribute('fill'))).size).toBe(4);
    expect(host.querySelectorAll('svg[aria-label="Ventas netas por sede"] g[role="img"]')).toHaveLength(2);
    const emisores = host.querySelector('svg[aria-label="Comparación por emisor"]')!;
    expect(emisores.querySelector('g[role="img"]')?.getAttribute('aria-label')).toMatch(/^ejemplo/);
    await act(async () => host.querySelectorAll<HTMLButtonElement>('[aria-label="Comparar usuarios por"] button')[1].click());
    expect(emisores.querySelector('g[role="img"]')?.getAttribute('aria-label')).toBe('segundo: 7');
    expect(mocks.obtener).toHaveBeenCalledTimes(1);
  } finally {
    await act(async () => root.unmount());
  }
});

it('exporta al Resumen Dashboard los importes y filtros de la misma respuesta', () => {
  const hojas = construirHojasResumenDashboard(datos);
  expect(hojas.map(h => h.name)).toEqual(['Resumen Ejecutivo', 'Detalle por sede', 'Detalle por usuario', 'Detalle por tipo']);
  expect(hojas[0].rows).toHaveLength(4);
  expect(hojas[0].rows[0].importe).toBe(810);
  expect(hojas[1].rows.at(-1)?.neto).toBe(810);
  expect(hojas[2].columns.map(c => c.key)).toEqual(['usuario', 'neto', 'comprobantes', 'certificados', 'duplicados', 'productos']);
});

it('el consolidado extenso usa el importe del servidor y conserva la operación sin comprobante para consulta', () => {
  const reporte: ReporteFinancieroResponse = {
    metadatos: { ...datos.metadatos, plantas: ['98'], razonSocialEmisor: '', rucEmisor: '' },
    operaciones: [{ id: 9, planta_key: '98', estado: 'PAGADO', importe_total: 180 }],
    lineas: [{ id: 91, operacion_id: 9, tipo_item: 'PRODUCTO', importe_total: 180, cantidad: 1 }],
    ventasDirectas: [], ordenes: [], pagos: [], descuentos: [], ajustes: [],
    comprobantes: [{ id: 3, tipo_comprobante: 'FACTURA', nro_comprobante: 'FQA-3' }],
    ventasEmitidas: {
      totales: datos.totales,
      operaciones: [{ clave: 'F-3', fecha: '2026-12-10', sede: 'SURCO', bruto: 1000, descuentos: 190,
        ajustes: 0, neto: 810, cobrado: 650, saldo: 160, comprobantes: 10, documentos: ['3'] }]
    }
  };
  const hoja = construirHojaConsolidado(reporte);
  expect(hoja.rows.find(r => r.operacion === 'OP-9')?.importeConsiderado).toBe(0);
  expect(hoja.rows.find(r => r.operacion === 'F-3')).toMatchObject({ fecha: '2026-12-10', comprobante: 'FQA-3', importeConsiderado: 810 });
  expect(hoja.rows.find(r => r.sede === 'TOTAL VENTAS EMITIDAS')?.importeConsiderado).toBe(810);
});
