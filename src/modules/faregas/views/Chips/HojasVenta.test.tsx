// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
  chips: { listarProductosVendibles: vi.fn(), validarVentaDirecta: vi.fn(), ventaDirecta: vi.fn(), obtenerDetalleVenta: vi.fn() },
  hojas: { catalogo: vi.fn(), validar: vi.fn(), inventario: vi.fn(), movimientos: vi.fn(), ingresar: vi.fn(), resolverDevolucion: vi.fn(), cancelarVenta: vi.fn() },
  correlativos: { resumenReinicio: vi.fn(), reiniciarCorrelativos: vi.fn() },
  fire: vi.fn(), contexto: { permisos: [] as string[] },
}));
vi.mock('../../services/faregas-chips.api', () => ({ faregasChipsApi: m.chips }));
vi.mock('../../services/faregas-hojas.api', () => ({ faregasHojasApi: m.hojas }));
vi.mock('../../services/faregas-correlativos-sede.api', () => ({ faregasCorrelativosSedeApi: m.correlativos, MIXTO: 'MIXTO' }));
vi.mock('../../services/faregas-pagos.api', () => ({ faregasPagosApi: { obtenerMaestros: vi.fn().mockResolvedValue({ data: { politicaSpot: { umbralComercial: 700 } } }) } }));
vi.mock('../../services/faregas-clientes.api', () => ({ faregasClientesApi: {} }));
vi.mock('sweetalert2', () => ({ default: { fire: m.fire } }));
vi.mock('react-router-dom', () => ({ useOutletContext: () => m.contexto }));
vi.mock('./ChipScannerInput', async () => {
  const R = await vi.importActual<typeof import('react')>('react');
  return { ChipScannerInput: () => R.createElement('textarea', { 'data-testid': 'escaner' }) };
});

import { ModalVentaChips } from './ModalVentaChips';
import { HojasInventario } from './HojasInventario';
import { ModalDetalleVentaChips } from './ModalDetalleVentaChips';
import { ModalReinicio } from '../Configuracion/components/correlativos/ModalReinicio';

let host: HTMLDivElement;
let root: Root;
const esperar = () => act(async () => { for (let i = 0; i < 4; i += 1) await new Promise((r) => setTimeout(r, 0)); });
const montar = async (nodo: React.ReactNode) => { await act(async () => root.render(nodo)); await esperar(); };
const escribir = async (e: Element, valor: string) => { await act(async () => {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'value')!.set!.call(e, valor);
  e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
}); await esperar(); };
const campo = (etiqueta: string) => [...host.querySelectorAll('label')].find((l) => l.textContent?.startsWith(etiqueta))!.querySelector('input,select,textarea')!;
const boton = (texto: string) => [...host.querySelectorAll('button')].find((b) => b.textContent?.includes(texto)) as HTMLButtonElement;
const pulsar = async (texto: string) => { await act(async () => boton(texto).click()); await esperar(); };

const rangos = [{ ingresoId: 1, desde: '1000', hasta: '1099', cantidad: 100, precio: 5 }];
const catalogo = { instalado: true, habilitada: true, sedesHabilitadas: ['98'], puedeAdministrar: false, talleres: [{ id: 7, ruc: '20123456789', razonSocial: 'TALLER UNO', nombreComercial: null, activo: true }],
  puntosVenta: [{ id: 1, plantaKey: '98', nombre: 'FAREGAS - SURCO', activo: true, predeterminado: true }],
  tipos: [{ clave: 'GNV', codigoDg: '22', nombre: 'Hojas GNV', productoValido: true, producto: 'x', disponible: 100, rangos }] };

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  Element.prototype.scrollIntoView = vi.fn();
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  m.contexto.permisos = [];
  m.chips.listarProductosVendibles.mockResolvedValue([{ id: 1, codigo: 'CHIP', nombre: 'Chip + Porta Chip', tipo: 'CHIP_SERIALIZADO', sedes: [{ precioVenta: 180 }] }]);
  m.hojas.catalogo.mockResolvedValue(catalogo);
  m.fire.mockResolvedValue({ isConfirmed: true, value: 'motivo' });
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.clearAllMocks(); });

describe('Nueva venta con hojas', () => {
  const abrir = () => montar(<ModalVentaChips onClose={vi.fn()} onVentaExitosa={vi.fn()} />);

  it('cambia el formulario: sin escáner, con taller, rango, cantidad calculada y precio del inventario', async () => {
    m.hojas.validar.mockResolvedValue({ tipo: 'GNV', nombre: 'Hojas GNV', desde: '1000', hasta: '1019', cantidad: 20, lineas: [{ desde: '1000', hasta: '1019', cantidad: 20, precio: 5, importe: 100 }], precio: 5, total: 100, spotSujeto: false, spotCodigo: null, spotPorcentaje: null, mensaje: 'Rango 1000–1019 disponible' });
    m.chips.ventaDirecta.mockResolvedValue({ success: true, operacionId: 9, operacionEstado: 'PAGADO', facturacionEstado: 'ACEPTADO', facturacion: { id: 3, estado: 'ACEPTADO', nroComprobante: 'B001-00000001' } });
    await abrir();
    expect(host.querySelector('[data-testid="escaner"]')).not.toBeNull();
    await escribir(campo('Producto'), 'H:GNV');
    expect(host.querySelector('[data-testid="escaner"]')).toBeNull();
    expect(boton('Validar chips')).toBeUndefined();
    expect(host.textContent).toContain('Hojas GNV disponibles');
    expect(host.textContent).toContain('Seleccione el taller vendedor.');
    await escribir(campo('Taller vendedor'), '7');
    await escribir(campo('Correlativo inicial'), '1000');
    await escribir(campo('Correlativo final'), '1019');
    expect((campo('Cantidad') as HTMLInputElement).value).toBe('20');
    expect((campo('Cantidad') as HTMLInputElement).readOnly).toBe(true);
    await pulsar('Validar disponibilidad');
    expect(m.hojas.validar).toHaveBeenCalledWith('GNV', '1000', '1019');
    expect(host.textContent).toContain('Rango 1000–1019 disponible');
    // El resumen de cuenta nombra el producto y ya no dice «Certificado:».
    expect(host.textContent).toContain('Hojas GNV:S/ 100.00');
    expect(host.textContent).not.toContain('Certificado:');

    await escribir(campo('Nro Documento'), '12345678');
    await escribir(campo('Nombre / Razón Social'), 'CLIENTE');
    await escribir(host.querySelector('input[name="importe"]')!, '100');
    await pulsar('Agregar pago');
    expect(host.textContent).not.toContain('Complete estos requisitos');
    await pulsar('Confirmar cobro y emitir');
    expect(m.chips.ventaDirecta).toHaveBeenCalledTimes(1);
    const enviado = m.chips.ventaDirecta.mock.calls[0][0];
    expect(enviado.hojas).toEqual({ tipo: 'GNV', desde: '1000', hasta: '1019', tallerId: 7, puntoVentaId: 1, total: 100 });
    expect(enviado).not.toHaveProperty('chips');
    expect(host.textContent).toContain('Venta registrada: 20 hojas GNV');
    expect(boton('PDF comercial FAREGAS')).toBeDefined();
  });

  it('cambiar el rango después de validar obliga a validar otra vez', async () => {
    m.hojas.validar.mockResolvedValue({ nombre: 'Hojas GNV', cantidad: 1, lineas: [{ desde: '1000', hasta: '1000', cantidad: 1, precio: 5, importe: 5 }], total: 5, mensaje: 'Rango disponible' });
    await abrir();
    await escribir(campo('Producto'), 'H:GNV');
    await escribir(campo('Correlativo inicial'), '1000');
    await escribir(campo('Correlativo final'), '1000');
    await pulsar('Validar disponibilidad');
    expect(host.textContent).toContain('Rango disponible');
    await escribir(campo('Correlativo final'), '1001');
    expect(host.textContent).not.toContain('Rango disponible');
    expect(host.textContent).toContain('Valide la disponibilidad de las hojas');
  });

  it('muestra el rechazo del servidor y no habilita la venta', async () => {
    m.hojas.validar.mockRejectedValue(new Error('El rango contiene hojas vendidas'));
    await abrir();
    await escribir(campo('Producto'), 'H:GNV');
    await escribir(campo('Correlativo inicial'), '1030');
    await escribir(campo('Correlativo final'), '1050');
    await pulsar('Validar disponibilidad');
    expect(host.textContent).toContain('El rango contiene hojas vendidas');
    expect(boton('Confirmar cobro y emitir').disabled).toBe(true);
  });

  it('en una sede que no vende hojas solo ofrece chips', async () => {
    m.hojas.catalogo.mockResolvedValue({ ...catalogo, habilitada: false });
    await abrir();
    expect((campo('Producto') as HTMLSelectElement).textContent).not.toContain('Hojas');
  });
});

describe('Inventario de hojas', () => {
  const tipo = { clave: 'GNV', codigoDg: '22', nombre: 'Hojas GNV', productoValido: true, ingresadas: 100, disponibles: 80, reservadas: 0, vendidas: 20, porDevolver: 0, retiradas: 0, valor: 400, precios: [5],
    rangos: [{ ingresoId: 1, desde: '1000', hasta: '1019', cantidad: 20, precio: 5 }, { ingresoId: 1, desde: '1040', hasta: '1099', cantidad: 60, precio: 5 }], ingresos: [] };
  beforeEach(() => {
    m.hojas.inventario.mockResolvedValue({ plantaKey: '98', sede: 'SURCO', puedeAdministrar: false, tipos: [tipo] });
    m.hojas.movimientos.mockResolvedValue({ items: [], total: 0, page: 1, limit: 10, totalPages: 0 });
  });

  it('muestra existencias, rangos restantes, precio y valor', async () => {
    await montar(<HojasInventario plantaKey="98" version={0} puedeIngresar />);
    const texto = host.textContent!;
    for (const esperado of ['Hojas GNV', '80', '1000–1019', '1040–1099', 'S/ 5.00', 'S/ 400.00']) expect(texto).toContain(esperado);
    expect(boton('Retirar')).toBeUndefined();
    expect(boton('Talleres y puntos de venta')).toBeUndefined();
  });

  it('calcula cantidad y valor del ingreso y reintenta con la misma identificación', async () => {
    m.hojas.ingresar.mockRejectedValueOnce(new Error('Sin conexión')).mockResolvedValue({ message: 'Ingreso registrado: 100 hojas GNV' });
    await montar(<HojasInventario plantaKey="98" version={0} puedeIngresar />);
    await pulsar('Ingresar hojas');
    await escribir(campo('Correlativo inicial'), '2000');
    await escribir(campo('Correlativo final'), '2099');
    await escribir(campo('Precio unitario (S/'), '5');
    expect(host.querySelector('[role="dialog"]')!.textContent).toContain('100 hojas GNV');
    expect(host.querySelector('[role="dialog"]')!.textContent).toContain('S/ 500.00');
    const enviar = async () => { await act(async () => { host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); }); await esperar(); };
    await enviar();
    expect(host.textContent).toContain('Sin conexión');
    await enviar();
    const [a, b] = m.hojas.ingresar.mock.calls.map(([d]) => d);
    expect(a).toMatchObject({ tipo: 'GNV', desde: '2000', hasta: '2099', precio: 5, plantaKey: '98' });
    expect(b.idempotencia).toBe(a.idempotencia);
    expect(host.querySelector('[role="dialog"]')).toBeNull();
  });
});

describe('Detalle de una venta anulada', () => {
  const venta = { operacionId: 9, plantaKey: '98', cliente: {}, detalles: [], pagos: [], ordenPago: null, facturacion: null,
    hojas: { tipo: 'GNV', nombre: 'Hojas GNV', desde: '1000', hasta: '1019', cantidad: 20, estado: 'PENDIENTE_DEVOLUCION', lineas: [], taller: { id: 1, ruc: null, nombre: 'TALLER UNO' }, puntoVenta: { nombre: 'FAREGAS - SURCO' } } };
  it('las hojas solo vuelven al stock si alguien autorizado confirma la devolución', async () => {
    m.chips.obtenerDetalleVenta.mockResolvedValue({ venta });
    m.hojas.resolverDevolucion.mockResolvedValue({ message: 'Listo' });
    await montar(<ModalDetalleVentaChips operacionId={9} onClose={vi.fn()} />);
    expect(host.textContent).toContain('Las hojas no volvieron al stock');
    expect(boton('Hojas devueltas')).toBeUndefined();
    await act(async () => root.render(null));
    m.contexto.permisos = ['FAREGAS_HOJAS_ADMINISTRAR'];
    await montar(<ModalDetalleVentaChips operacionId={9} onClose={vi.fn()} />);
    await pulsar('Hojas devueltas');
    expect(m.hojas.resolverDevolucion).toHaveBeenCalledWith(9, 'DEVUELTAS', 'motivo');
  });
});

describe('Reinicio de correlativos', () => {
  const resumen = { todos: false, tipos: [{ serie: '22', etiqueta: 'DG-22 GNV', ciclo: 1, cicloNuevo: 2, rangosActivos: 2, disponibles: 50, utilizados: 30, reservados: 0, hojas: 10, stickers: 0, sedes: ['SURCO'] }],
    rangosSinTipo: [], hojas: 10, stickers: 0, bloqueos: [], permitido: true, huella: 'h' };
  it('exige tratar el material, el motivo y la palabra antes de reiniciar', async () => {
    m.correlativos.resumenReinicio.mockResolvedValue(resumen);
    m.correlativos.reiniciarCorrelativos.mockResolvedValue({ id: 1, series: ['22'] });
    const listo = vi.fn();
    await montar(<ModalReinicio onCerrar={vi.fn()} onListo={listo} />);
    await escribir(campo('Qué reiniciar'), '22');
    expect(host.textContent).toContain('Los certificados emitidos y el historial anterior se conservarán');
    const guardar = boton('Reiniciar correlativos');
    expect(guardar.disabled).toBe(true);
    await escribir(campo('Motivo'), 'Papel nuevo');
    await escribir(campo('Escribe REINICIAR'), 'REINICIAR');
    expect(guardar.disabled).toBe(true);
    await act(async () => (host.querySelector('input[type="checkbox"]') as HTMLInputElement).click());
    expect(guardar.disabled).toBe(false);
    await act(async () => { host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    await esperar();
    expect(m.correlativos.reiniciarCorrelativos).toHaveBeenCalledWith(expect.objectContaining({ tipos: ['22'], motivo: 'Papel nuevo', palabra: 'REINICIAR', confirmado: true, retirarMaterial: true, huella: 'h' }));
    expect(listo).toHaveBeenCalled();
  });
  it('con operaciones pendientes solo informa qué falta resolver', async () => {
    m.correlativos.resumenReinicio.mockResolvedValue({ ...resumen, permitido: false, bloqueos: [{ codigo: 'RESERVA', serie: '22', total: 1, mensaje: 'DG-22 GNV: 1 certificados cobrados que esperan su número.' }] });
    await montar(<ModalReinicio onCerrar={vi.fn()} onListo={vi.fn()} />);
    await escribir(campo('Qué reiniciar'), 'TODOS');
    expect(host.textContent).toContain('esperan su número');
    expect(boton('Reiniciar correlativos').disabled).toBe(true);
  });
});
