import { describe, expect, it } from 'vitest';
import { estructurarErroresPaso } from './faregas-wizard-errores';
import { validarFormularioVehiculoVisible } from './faregas-wizard.validation';
import { completarDocumentoPrincipal } from './titular-principal';

// Incidencia del borrador #48 de SURCO: se exigía el documento del dueño sin mostrar el campo para escribirlo.
const factura = {
  tipoDocFac: 'BOLETA', tipoDocumentoFac: 'DNI', nroDocFac: '74045612', razonSocialFac: 'GRACE IBARRA', telefonoFac: '912344423', usarTitularPrincipalFac: false,
};
const dueno = { orden: 1, tipoDocumento: '', nroDocumento: '', nombreRazonSocial: 'GRACE IBARRA' };
const errores = (tipoCertificado: 'GLP_ANUAL' | 'GNV_ANUAL' | 'CONFORMIDAD', titulares: any[], facturacion: any = factura, extra = {}) => {
  const todos = validarFormularioVehiculoVisible({
    tipoCertificado, modalidad: 'ANUAL', caja: {}, vehiculo: {}, titulares, gnv: {}, glp: {}, conformidad: {}, facturacion, ...extra,
  });
  return Object.fromEntries(Object.entries(todos).filter(([campo]) => campo.startsWith('titular') || campo.endsWith('Fac')));
};

describe('Documento del propietario al avanzar', () => {
  it.each(['GLP_ANUAL', 'CONFORMIDAD'] as const)('%s con tercero: pide un solo dato, en el campo del propietario', (tipo) => {
    const resultado = errores(tipo, [dueno]);
    expect(Object.keys(resultado)).toEqual(['titular.0.nroDocumento']);
    expect(estructurarErroresPaso(resultado)[0]).toMatchObject({
      etiqueta: 'Propietario (número de documento)', mensaje: 'Complete el número de DNI o RUC del propietario.',
    });
  });

  it('avanza con el documento completo, facturando a un tercero o al dueño', () => {
    const completo = [{ ...dueno, tipoDocumento: 'DNI', nroDocumento: '74045612' }];
    expect(errores('GLP_ANUAL', completo, { ...factura, nroDocFac: '11112222', razonSocialFac: 'TERCERO' })).toEqual({});
    expect(errores('CONFORMIDAD', completo, { ...factura, usarTitularPrincipalFac: true })).toEqual({});
  });

  it('al facturar al dueño, los errores se marcan en su tarjeta y no en los campos de solo lectura', () => {
    const alDueno = { ...factura, usarTitularPrincipalFac: true, nroDocFac: '' };
    expect(Object.keys(errores('GLP_ANUAL', [dueno], alDueno))).toEqual(['titular.0.nroDocumento']);
    const rucMalo = [{ ...dueno, tipoDocumento: 'RUC', nroDocumento: '20600444530' }];
    const resultado = errores('GLP_ANUAL', rucMalo, { ...alDueno, tipoDocFac: 'FACTURA', tipoDocumentoFac: 'RUC', nroDocFac: '20600444530' });
    expect(Object.keys(resultado)).toEqual(['titular.0.nroDocumento']);
    expect(resultado['titular.0.nroDocumento']).toContain('dígito verificador');
  });

  it.each([['DNI', '123'], ['RUC', '2060044453']])('rechaza un %s con longitud incorrecta', (tipoDocumento, nroDocumento) => {
    expect(errores('GLP_ANUAL', [{ ...dueno, tipoDocumento, nroDocumento }])['titular.0.nroDocumento']).toContain('debe contener');
  });

  it('un número histórico sin tipo pide elegir el tipo', () => {
    expect(Object.keys(errores('GLP_ANUAL', [{ ...dueno, nroDocumento: '74045612' }]))).toEqual(['titular.0.tipoDocumento']);
  });

  it('los copropietarios históricos conservan sus reglas', () => {
    const completo = { ...dueno, tipoDocumento: 'DNI', nroDocumento: '74045612' };
    expect(Object.keys(errores('GLP_ANUAL', [completo, { ...dueno, orden: 2 }]))).toEqual(['titular.1.tipoDocumento', 'titular.1.nroDocumento']);
  });

  it('no exige un documento que no se puede escribir: esquela, rectificación ni GNV', () => {
    expect(errores('GLP_ANUAL', [dueno], factura, { omitirFacturacion: true })).toEqual({});
    expect(errores('CONFORMIDAD', [dueno], { ...factura, usarTitularPrincipalFac: true }, { propietarioSoloLectura: true })).toEqual({});
    expect(errores('GNV_ANUAL', [dueno])).toEqual({});
  });
});

describe('Recuperación del documento desde la facturación del propio dueño', () => {
  const titular = { _uuid: 'a', titularId: 7, clienteId: 3, direccion: '', ...dueno };
  const otro = { ...titular, _uuid: 'b', orden: 2, nroDocumento: '1' };
  it('completa al principal y conserva a los demás', () => {
    const [principal, segundo] = completarDocumentoPrincipal([titular, otro], { tipoDocumento: 'DNI', nroDocumento: '74045612' });
    expect(principal).toMatchObject({ titularId: 7, tipoDocumento: 'DNI', nroDocumento: '74045612' });
    expect(segundo).toBe(otro);
  });
  it('no reemplaza un documento existente ni acepta uno inválido', () => {
    const conDocumento = [{ ...titular, tipoDocumento: 'DNI', nroDocumento: '40404040' }];
    expect(completarDocumentoPrincipal(conDocumento, { tipoDocumento: 'DNI', nroDocumento: '74045612' })).toBe(conDocumento);
    const vacio = [titular];
    expect(completarDocumentoPrincipal(vacio, { tipoDocumento: 'DNI', nroDocumento: '123' })).toBe(vacio);
  });
});
