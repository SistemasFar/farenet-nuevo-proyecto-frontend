import { describe, expect, it } from 'vitest';
import { calcularPreciosCatalogo, textoIgvCatalogo } from './faregas-precio-catalogo';

describe('precios del catálogo', () => {
  it('40.00 gravado da 33.90 sin IGV, 6.10 de IGV y 40.00 referencial', () => {
    const precios = calcularPreciosCatalogo(40, '10');
    expect(precios).toEqual({ precio_unitario: 33.9, precio_referencia: 40, valor_referencial_unitario: 40 });
    expect(textoIgvCatalogo({ ...precios, tipo_afectacion_igv: '10' })).toBe('IGV 18 %: S/ 6.10');
  });
  it.each(['20', '30', '40', '31'])('la afectación %s no aplica 18 %%', (codigo) => {
    expect(calcularPreciosCatalogo(40, codigo).precio_unitario).toBe(40);
    expect(textoIgvCatalogo({ ...calcularPreciosCatalogo(40, codigo), tipo_afectacion_igv: codigo })).toContain('no lleva IGV');
  });
  it('sin precio o sin afectación válida no inventa importes', () => {
    expect(calcularPreciosCatalogo(null, '10').precio_unitario).toBeNull();
    expect(calcularPreciosCatalogo(40, '99').precio_unitario).toBeNull();
  });
  it('redondea al centavo', () => {
    expect(calcularPreciosCatalogo(1.005, '20').precio_referencia).toBe(1.01);
  });
});
