import { describe, expect, it } from 'vitest';
import { construirHojasDocumentosEmitidosExtendido } from './faregas-documentos-emitidos-extendido';
import type { DocumentosEmitidosExtendidoResponse } from '../services/faregas-dashboard.api';

const COLUMNAS_ESQUELA = [
  'TIPO DE OPERACIÓN DE CERTIFICACIÓN', 'CERTIFICADO U OPERACIÓN ORIGINAL', 'CERTIFICADO REEMPLAZANTE', 'ESTADO DEL REEMPLAZO',
  'COMPROBANTE ORIGINAL ASOCIADO', 'FECHA DE CERTIFICACIÓN POR ESQUELA', 'IMPORTE DE NUEVO COBRO', 'N° DE OPERACIÓN DE ESQUELA',
  'ESTADO DE VIGENCIA', 'DOCUMENTO DE ESQUELA',
];

const base = {
  id_documento: 1, tipo_comprobante: 'BOLETA', serie: 'B001', numero: 15, fecha_emision: '2026-12-10', importe_total: 80,
  base_imponible: 67.8, igv: 12.2, descuento: 0, moneda: 'PEN', certificados: 'DG-41-000100', placas: 'ABC123',
};

const datos = (cabecera: Record<string, unknown>): DocumentosEmitidosExtendidoResponse => ({
  cabeceras: [cabecera], lineas: [],
} as unknown as DocumentosEmitidosExtendidoResponse);

describe('Documentos emitidos extendido: certificación por esquela', () => {
  it('agrega las 10 columnas de esquela al final sin mover las existentes', () => {
    const [hoja] = construirHojasDocumentosEmitidosExtendido(datos(base));
    const headers = hoja.columns.map((c) => c.header);
    expect(headers.slice(-10)).toEqual(COLUMNAS_ESQUELA);
    expect(headers[0]).toBe('TIPO DE DOCUMENTO');
    expect(headers[headers.length - 11]).toBe('Tipo Descuento (BV ,FT)');
    const grupos = hoja.groupHeaders || [];
    expect(grupos.at(-1)).toEqual({ header: 'H. CERTIFICACIÓN POR ESQUELA', start: headers.length - 9, end: headers.length });
    expect(grupos.at(-2)?.end).toBe(headers.length - 10);
  });

  it('anota la esquela en la fila del comprobante original: una fila y S/80, no S/160', () => {
    const [hoja] = construirHojasDocumentosEmitidosExtendido(datos({
      ...base,
      tipo_operacion_certificacion: 'Certificación por esquela',
      certificado_operacion_original: 'DG-41-000100',
      certificado_reemplazante: 'DG-41-000222',
      estado_reemplazo: 'Reemplazado por esquela',
      comprobante_original_asociado: 'B001-15',
      fecha_certificacion_esquela: '2026-12-15T15:00:00Z',
      importe_nuevo_cobro: 0,
      referencia_esquela: 'ESQ-000007',
      estado_vigencia: 'Reemplazado · vigente: DG-41-000222',
      documento_esquela: 'esquela.pdf',
    }));
    expect(hoja.rows).toHaveLength(1);
    const fila = hoja.rows[0] as Record<string, unknown>;
    expect(fila.total).toBe(80);
    expect(fila.importeNuevoCobro).toBe(0);
    expect(fila.certificadoReemplazante).toBe('DG-41-000222');
    expect(fila.estadoReemplazo).toBe('Reemplazado por esquela');
    expect(fila.referenciaEsquela).toBe('ESQ-000007');
    expect(fila.estadoVigencia).toBe('Reemplazado · vigente: DG-41-000222');
    expect(fila.documentoEsquela).toBe('esquela.pdf');
  });

  it('un comprobante normal queda como certificación normal y sin datos de esquela', () => {
    const [hoja] = construirHojasDocumentosEmitidosExtendido(datos(base));
    const fila = hoja.rows[0] as Record<string, unknown>;
    expect(fila.tipoOperacionCertificacion).toBe('Certificación normal');
    expect(fila.certificadoReemplazante).toBe('');
    expect(fila.importeNuevoCobro).toBe('');
  });
});
