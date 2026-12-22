import { describe, expect, it } from 'vitest';
import { fechaArchivoLima, nombreArchivo, nombreDesdeEncabezado, nombreDescargado, periodoArchivo } from './nombre-archivo';

describe('nombres de los archivos descargados', () => {
  it('usa el nombre que asignó el backend con el número real', () => {
    expect(nombreDesdeEncabezado('attachment; filename="Certificado_DG-22-0800001.pdf"')).toBe('Certificado_DG-22-0800001.pdf');
    expect(nombreDesdeEncabezado('inline; filename="Factura_F001-00001234.pdf"')).toBe('Factura_F001-00001234.pdf');
    expect(nombreDesdeEncabezado(null)).toBeNull();
  });

  it('prefiere el nombre recibido y deja el respaldo para respuestas sin nombre', () => {
    expect(nombreDescargado(new File(['x'], 'Boleta_B001-00001234.xml'), 'Comprobante_9.xml')).toBe('Boleta_B001-00001234.xml');
    expect(nombreDescargado(new Blob(['x']), 'Comprobante_9.xml')).toBe('Comprobante_9.xml');
  });

  it('describe el reporte con sede, período y filtros', () => {
    expect(nombreArchivo('Documentos_Emitidos', 'San Martín de Porres', periodoArchivo('2026-12-01', '2026-12-22'), null))
      .toBe('Documentos_Emitidos_San-Martin-de-Porres_2026-12-01_a_2026-12-22');
    expect(periodoArchivo('2026-12-22', '2026-12-22')).toBe('2026-12-22');
    expect(periodoArchivo('', '2026-12-22')).toBe('hasta_2026-12-22');
  });

  it('fecha el archivo con el día de Lima', () => {
    expect(fechaArchivoLima(new Date('2026-12-23T02:00:00Z'))).toBe('2026-12-22');
  });
});
