// @vitest-environment jsdom
import { act } from 'react';
import type { ComponentProps } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SelectorDescuento } from './components/NuevoCertificado/SelectorDescuento';
import { CajaStep } from './components/NuevoCertificado/CajaStep';
import Swal from 'sweetalert2';
import * as descuentosApi from '../../services/faregas-descuentos.api';
import { PagoStep } from './components/NuevoCertificado/PagoStep';

afterEach(() => vi.restoreAllMocks());

describe('FAREGAS — Implementación de Descuentos sin Códigos', () => {

  it('1. SelectorDescuento se renderiza sin campos de texto ni botones de consulta manual', () => {
    const html = renderToStaticMarkup(
      <SelectorDescuento
        certificadoId={123}
        onDescuentoChange={() => undefined}
      />
    );

    expect(html).toContain('Descuento');
    expect(html).toContain('Sin descuento');
    expect(html).toContain('Con descuento');
    expect(html).not.toContain('Ingresa el código de descuento');
    expect(html).not.toContain('Ingrese el código de descuento');
    expect(html).not.toContain('placeholder="Ingresa el código');
    expect(html).not.toContain('CONSULTAR CÓDIGO');
  });

  it('2. SelectorDescuento muestra desglose claro si hay un descuento ya aplicado en el borrador', () => {
    const descuentoMock = {
      descuentoId: 15,
      codigo: 'CUPONCITO',
      nombre: 'CUPONCITO',
      tipo: 'CAMPANA' as const,
      tipoCalculo: 'PORCENTAJE' as const,
      valor: 50,
      formaPago: 'CONTADO' as const,
      tarifaOriginal: 90,
      importeDescuento: 45,
      importeFinal: 45,
      fechaFin: '2027-01-01',
      beneficio: '50% (-S/ 45.00)',
      autorizaGratuidad: false,
    };

    const html = renderToStaticMarkup(
      <SelectorDescuento
        certificadoId={123}
        descuentoActual={descuentoMock}
        onDescuentoChange={() => undefined}
      />
    );

    expect(html).toContain('CUPONCITO');
    expect(html).toContain('Tarifa Original');
    expect(html).toContain('S/ 90.00');
    expect(html).toContain('- S/ 45.00');
    expect(html).toContain('S/ 45.00');
  });

  it('3. CajaStep (Datos Iniciales) NO renderiza selector de descuento', () => {
    const catalogoMock = {
      sede: { key: '98', nombre: 'SURCO' },
      categorias: [
        {
          codigo: 'GNV',
          nombre: 'GNV',
          orden: 1,
          servicios: [
            {
              id: 1,
              codigo: '0126',
              nombre: 'GNV ANUAL',
              tipo_flujo: 'CERTIFICACION',
              tipo_certificado_clave: 'GNV_ANUAL',
              requiere_vehiculo: true,
              tarifa: {
                codigo: 'TAR-01',
                nombre: 'Tarifa GNV Anual',
                precio: 90,
                importeTotal: 90,
                requiereChip: false,
              },
            },
          ],
        },
      ],
    };

    const html = renderToStaticMarkup(
      <CajaStep
        catalogoInicial={catalogoMock as unknown as ComponentProps<typeof CajaStep>['catalogoInicial']}
        plantaSeleccionada="98"
        plantaNombre="SURCO"
        formCaja={{
          tipoPlaca: 'PARTICULAR',
          placa: 'ABC-123',
          tallerNombre: '',
          concepto: 'GNV ANUAL',
          categoria: 'M1',
          tipoInspeccion: 'ANUAL',
          tipoCertificado: 'GNV_ANUAL',
          modalidadCertificado: '',
          tipo_flujo: 'CERTIFICACION',
          requiere_certificado: true,
          servicioCodigo: '0126',
          tipoAutorizacion: '',
          tarifaCodigo: 'TAR-01',
        }}
        setFormCaja={() => undefined}
        certificadoId={123}
        consultaRealizada={true}
        consultando={false}
        onConsultar={async () => undefined}
        onInvalidarConsulta={() => undefined}
      />
    );

    // Datos Iniciales NO debe mostrar SIN DESCUENTO ni CON DESCUENTO
    expect(html).not.toContain('Sin descuento');
    expect(html).not.toContain('Con descuento');

    // NO debe existir rastro de ConsultaDescuento con código manual
    expect(html).not.toContain('Consulta uno de los códigos vinculados');
    expect(html).not.toContain('Ingresa el código de descuento');
  });

  it('4. PagoStep renderiza la sección DESCUENTO debajo de Condición de Pago', () => {
    const html = renderToStaticMarkup(
      <PagoStep
        pagoTab="EFECTIVO"
        setPagoTab={() => undefined}
        formPago={{ importe: '', tarjetaKey: '', entidadFinancieraKey: '' }}
        setFormPago={() => undefined}
        pagosAgregados={[]}
        handleAgregarPago={() => undefined}
        eliminarPago={() => undefined}
        totalPagar={90}
        tarifaOriginal={90}
        descuento={0}
        resumenComercial={null}
        maestrosPago={{ tarjetas: [] } as unknown as ComponentProps<typeof PagoStep>['maestrosPago']}
        tipoComprobante="FACTURA"
        condicionPago="CONTADO"
        onCondicionPagoChange={() => undefined}
        fechaInicioCredito="2026-11-02"
        fechaVencimientoCredito="2026-12-02"
        onFechaInicioCreditoChange={() => undefined}
        onFechaVencimientoCreditoChange={() => undefined}
        certificadoId={719}
        descuentoActual={null}
        onDescuentoChange={() => undefined}
      />
    );

    // La sección DESCUENTO debe estar presente en Pago
    expect(html).toContain('Descuento');
    expect(html).toContain('Sin descuento');
    expect(html).toContain('Con descuento');

    // Debe estar debajo de CONDICIÓN DE PAGO (aparece antes en el HTML)
    const condicionIdx = html.indexOf('Condición de pago');
    const descuentoIdx = html.indexOf('Descuento');
    expect(condicionIdx).toBeGreaterThanOrEqual(0);
    expect(descuentoIdx).toBeGreaterThanOrEqual(0);
    expect(descuentoIdx).toBeGreaterThan(condicionIdx);

    // NO debe haber campo de código manual
    expect(html).not.toContain('Ingresa el código de descuento');
    expect(html).not.toContain('CONSULTAR CÓDIGO');
  });

  it('5. PagoStep muestra descuento aplicado cuando existe uno en el borrador', () => {
    const descuentoMock = {
      descuentoId: 15,
      codigo: 'DESC719',
      nombre: 'DESCUENTO GLP SURCO',
      tipo: 'CAMPANA' as const,
      tipoCalculo: 'PORCENTAJE' as const,
      valor: 10,
      formaPago: 'CONTADO' as const,
      tarifaOriginal: 90,
      importeDescuento: 9,
      importeFinal: 81,
      fechaFin: '2027-01-01',
      beneficio: '10% (-S/ 9.00)',
      autorizaGratuidad: false,
    };

    const html = renderToStaticMarkup(
      <PagoStep
        pagoTab="EFECTIVO"
        setPagoTab={() => undefined}
        formPago={{ importe: '', tarjetaKey: '', entidadFinancieraKey: '' }}
        setFormPago={() => undefined}
        pagosAgregados={[]}
        handleAgregarPago={() => undefined}
        eliminarPago={() => undefined}
        totalPagar={81}
        tarifaOriginal={90}
        descuento={9}
        resumenComercial={{
          precioCertificado: 90,
          descuentoCertificado: 9,
          certificadoNeto: 81,
          requiereChip: false,
          productoChipId: null,
          precioChip: 0,
          importeTotal: 81,
        }}
        maestrosPago={{ tarjetas: [] } as unknown as ComponentProps<typeof PagoStep>['maestrosPago']}
        tipoComprobante="FACTURA"
        condicionPago="CONTADO"
        onCondicionPagoChange={() => undefined}
        fechaInicioCredito="2026-11-02"
        fechaVencimientoCredito="2026-12-02"
        onFechaInicioCreditoChange={() => undefined}
        onFechaVencimientoCreditoChange={() => undefined}
        certificadoId={719}
        descuentoActual={descuentoMock}
        onDescuentoChange={() => undefined}
      />
    );

    expect(html).toContain('DESCUENTO GLP SURCO');
    expect(html).toContain('Tarifa Original');
    expect(html).toContain('S/ 90.00');
    expect(html).not.toContain('Ingresa el código de descuento');
  });

  it('6. Una autorización de cortesía persistida se presenta separada y sin etiqueta heredada FARENET', () => {
    const html = renderToStaticMarkup(
      <SelectorDescuento
        certificadoId={123}
        descuentoActual={{
          descuentoId: 17,
          codigo: 'D_CONVENIO_A88137BB742F4157',
          nombre: 'DESCUENTO CERTIFICADO TALLER',
          empresaAliada: 'FARENET',
          tipo: 'CONVENIO',
          tipoCalculo: 'PORCENTAJE',
          valor: 100,
          formaPago: 'CONTADO',
          tarifaOriginal: 90,
          importeDescuento: 90,
          importeFinal: 0,
          fechaFin: '2027-01-01',
          beneficio: '100% (-S/ 90.00)',
          autorizaGratuidad: true,
        }}
        onDescuentoChange={() => undefined}
      />
    );

    expect(html).toContain('CORTESÍA FAREGAS');
    expect(html).toContain('Operación gratuita autorizada');
    expect(html).not.toContain('DESCUENTO CERTIFICADO TALLER');
    expect(html).not.toContain('FARENET');
    expect(html).not.toContain('100%');
  });

  it('7. Venta sin certificado puede volver de CON DESCUENTO a SIN DESCUENTO', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<SelectorDescuento />);
    });

    const radios = container.querySelectorAll<HTMLInputElement>('input[type="radio"]');
    expect(radios).toHaveLength(3);
    expect(radios[0].checked).toBe(true);
    expect(container.textContent).toContain('Cortesía');

    await act(async () => {
      radios[1].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(radios[1].checked).toBe(true);

    await act(async () => {
      radios[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(radios[0].checked).toBe(true);
    expect(radios[1].checked).toBe(false);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('8. Al volver de CRÉDITO, guarda el paso Pago antes de aplicar el descuento', async () => {
    const orden: string[] = [];
    vi.spyOn(Swal, 'fire').mockResolvedValue({ isConfirmed: true } as never);
    const disponible = { id: 15, codigo: 'MITAD', nombre: 'MITAD', autorizaGratuidad: false };
    vi.spyOn(descuentosApi, 'listarDescuentosDisponibles').mockResolvedValue([disponible] as never);
    vi.spyOn(descuentosApi, 'obtenerDescuentoBorrador').mockResolvedValue(null as never);
    vi.spyOn(descuentosApi, 'aplicarDescuentoDirecto').mockImplementation(async () => {
      orden.push('descuento');
      return { descuentoId: 15, nombre: 'MITAD', tarifaOriginal: 80, importeDescuento: 40, importeFinal: 40 } as never;
    });
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(<SelectorDescuento certificadoId={123} sincronizarPago={async () => { orden.push('pago'); }} />);
    });
    await act(async () => {
      container.querySelectorAll<HTMLInputElement>('input[type="radio"]')[1].click();
    });
    const select = container.querySelector('select')!;
    await act(async () => {
      select.value = '15';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(orden).toEqual(['pago', 'descuento']);
    await act(async () => root.unmount());
    container.remove();
  });

});
