import { describe, expect, it } from 'vitest';
import { CeldaNumerica, codigosSospechosos, extraerCodigosDeHoja, generarCodigosPorRango, limpiarNumeroChip, parseChipScan } from './chips-ingreso-masivo';

describe('ingreso masivo de chips', () => {
  it('extrae la columna de códigos de un Excel con cabecera', () => {
    expect(extraerCodigosDeHoja([
      ['Descripción', 'Código del chip', 'Cantidad'],
      ['Kit 1', 'chip001', 1],
      ['Kit 2', 'CHIP002', 1]
    ])).toEqual(['CHIP001', 'CHIP002']);
  });

  it('usa la primera columna cuando la hoja no tiene cabecera', () => {
    expect(extraerCodigosDeHoja([['chip010'], ['chip011']])).toEqual(['CHIP010', 'CHIP011']);
  });

  it('genera un rango consecutivo respetando los ceros', () => {
    expect(generarCodigosPorRango({ prefijo: 'CHIP', desde: 1, hasta: 3, digitos: 3 }))
      .toEqual(['CHIP001', 'CHIP002', 'CHIP003']);
  });

  it('rechaza rangos invertidos o mayores a 1000 unidades', () => {
    expect(() => generarCodigosPorRango({ prefijo: 'CHIP', desde: 5, hasta: 1, digitos: 3 })).toThrow();
    expect(() => generarCodigosPorRango({ prefijo: 'CHIP', desde: 1, hasta: 1001, digitos: 4 })).toThrow(/1000/);
  });

  it.each([15, 16, 20, 30, 40])('genera códigos de %i dígitos sin perder cifras', (digitos) => {
    const base = '9'.repeat(digitos - 2);
    const codigos = generarCodigosPorRango({ prefijo: 'CHIP', desde: `${base}08`, hasta: `${base}11`, digitos });
    expect(codigos).toEqual(['08', '09', '10', '11'].map((fin) => `CHIP${base}${fin}`));
    expect(codigos.every((codigo) => codigo.length === digitos + 4)).toBe(true);
  });

  it('el ejemplo de 40 dígitos con ceros produce exactamente tres códigos', () => {
    const ceros = '0'.repeat(39);
    const esperado = [`CHIP${ceros}1`, `CHIP${ceros}2`, `CHIP${ceros}3`];
    expect(generarCodigosPorRango({ prefijo: 'CHIP', desde: `${ceros}1`, hasta: `${ceros}3`, digitos: 40 })).toEqual(esperado);
    expect(generarCodigosPorRango({ prefijo: 'chip', desde: '1', hasta: '3', digitos: '40' })).toEqual(esperado);
    expect(parseChipScan(esperado.join('\n')).validos).toEqual(esperado);
  });

  it('rechaza más de 40 dígitos, texto, ceros que se perderían y lotes enormes', () => {
    const generar = (cambios: object) => () => generarCodigosPorRango({ prefijo: 'CHIP', desde: '1', hasta: '3', digitos: 40, ...cambios });
    expect(generar({ digitos: 41 })).toThrow(/entre 1 y 40/);
    expect(generar({ hasta: '1'.repeat(41) })).toThrow(/hasta 40 dígitos/);
    for (const hasta of ['', '1e5', '0x10', '3.5', '-3']) expect(generar({ hasta })).toThrow(/solo dígitos/);
    expect(generar({ desde: '0001', hasta: '0003', digitos: 3 })).toThrow(/ceros a la izquierda/);
    expect(generar({ hasta: '9'.repeat(40) })).toThrow(/1000/);
  });

  it('lee códigos largos guardados como texto en Excel o CSV', () => {
    const largo = `${'0'.repeat(10)}${'123456789'.repeat(3)}123`;
    expect(extraerCodigosDeHoja([['CODIGO'], [largo], [`"${largo}"`], [`="${largo}"`]])).toEqual([largo, largo, largo]);
    expect(extraerCodigosDeHoja([['CODIGO'], [new CeldaNumerica('123456789012345')]])).toEqual(['123456789012345']);
  });

  it('no acepta como bueno un código que Excel ya alteró', () => {
    for (const celda of [new CeldaNumerica('1.2345678901234501E+39'), new CeldaNumerica('12345678901234500'), '1.23457E+39', '1,23457E+39']) {
      expect(() => extraerCodigosDeHoja([['CODIGO'], [celda]])).toThrow(/perdió sus últimas cifras.*formato Texto/);
    }
    expect(extraerCodigosDeHoja([['CODIGO'], ['12E5']])).toEqual(['12E5']);
    expect(codigosSospechosos(['123456789012345000000', '000123456789012345', 'CHIP100000000000000000'])).toEqual(['123456789012345000000']);
  });

  it('el lector no recorta códigos largos', () => {
    const codigo = `CHIP${'0'.repeat(39)}1`;
    expect(limpiarNumeroChip(` ${codigo.toLowerCase()} `)).toBe(codigo);
  });

  it('mantiene la validación de lecturas duplicadas e inválidas', () => {
    expect(parseChipScan('chip001\nCHIP001\nCODIGO CON ESPACIO')).toEqual({
      validos: ['CHIP001'],
      duplicados: ['CHIP001'],
      errores: ['CODIGO CON ESPACIO']
    });
  });
});

it('la consolidación preserva el código de 40 caracteres y exige Excel en formato texto', () => {
  const codigo = '00000000000000000000000000000000000000A1';
  expect(codigo).toHaveLength(40);
  expect(extraerCodigosDeHoja([['CÓDIGO'], [codigo]], true)).toEqual([codigo]);
  expect(() => extraerCodigosDeHoja([['CÓDIGO'], [new CeldaNumerica('12345')]], true)).toThrow('tipo Texto');
});
