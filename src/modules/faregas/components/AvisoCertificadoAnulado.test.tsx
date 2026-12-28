import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AvisoCertificadoAnulado } from './AvisoCertificadoAnulado';

describe('aviso de certificado anulado', () => {
  it('dice que no puede imprimirse y conserva motivo, fecha de Lima y usuario', () => {
    // 28/12 a las 23:30 en Lima ya es 29/12 en UTC.
    const html = renderToStaticMarkup(<AvisoCertificadoAnulado numero="DG-41-017846" motivo="Error de datos" fecha="2026-12-29T04:30:00.000Z" usuario="caja1" />);
    expect(html).toContain('El certificado DG-41-017846 se encuentra ANULADO y no puede ser impreso.');
    expect(html).toContain('28/12/2026');
    expect(html).toContain('Error de datos');
    expect(html).not.toContain('listo para imprimir');
  });
});
