import { describe, expect, it } from 'vitest';
import { estructurarErroresPaso } from './faregas-wizard-errores';
import { validarFormularioVehiculoVisible } from './faregas-wizard.validation';

// El documento del dueño principal no se pide ni bloquea: el DNI o RUC se exige sólo en facturación.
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
  it.each(['GLP_ANUAL', 'CONFORMIDAD'] as const)('%s avanza con el dueño solo con nombre, facturando a un tercero o al dueño', (tipo) => {
    expect(errores(tipo, [dueno])).toEqual({});
    expect(errores(tipo, [dueno], { ...factura, usarTitularPrincipalFac: true })).toEqual({});
  });

  it.each([['', '74045612'], ['DNI', '123'], ['RUC', ''], ['CE', 'X1']])('un documento histórico incompleto (%s %s), que no se ve, no bloquea', (tipoDocumento, nroDocumento) => {
    expect(errores('GLP_ANUAL', [{ ...dueno, tipoDocumento, nroDocumento }])).toEqual({});
  });

  it('el documento de facturación sigue siendo obligatorio y se marca en facturación, también al facturar al dueño', () => {
    const alDueno = { ...factura, usarTitularPrincipalFac: true };
    expect(Object.keys(errores('GLP_ANUAL', [dueno], { ...alDueno, nroDocFac: '' }))).toEqual(['nroDocFac']);
    const rucMalo = errores('CONFORMIDAD', [dueno], { ...alDueno, tipoDocFac: 'FACTURA', tipoDocumentoFac: 'RUC', nroDocFac: '20600444530' });
    expect(Object.keys(rucMalo)).toEqual(['nroDocFac']);
    expect(rucMalo.nroDocFac).toContain('dígito verificador');
  });

  it('sin nombre del dueño facturado, pide un solo dato en su tarjeta', () => {
    const resultado = errores('GLP_ANUAL', [{ ...dueno, nombreRazonSocial: '' }], { ...factura, usarTitularPrincipalFac: true, razonSocialFac: '' });
    expect(Object.keys(resultado)).toEqual(['titular.0.nombreRazonSocial']);
    expect(estructurarErroresPaso(resultado)[0].etiqueta).toBe('Propietario (nombre completo)');
  });

  it('los copropietarios históricos conservan sus reglas', () => {
    expect(Object.keys(errores('GLP_ANUAL', [dueno, { ...dueno, orden: 2 }]))).toEqual(['titular.1.tipoDocumento', 'titular.1.nroDocumento']);
  });

  it('esquela, rectificación y GNV tampoco lo exigen', () => {
    expect(errores('GLP_ANUAL', [dueno], factura, { omitirFacturacion: true })).toEqual({});
    expect(errores('CONFORMIDAD', [dueno], { ...factura, usarTitularPrincipalFac: true }, { propietarioSoloLectura: true })).toEqual({});
    expect(errores('GNV_ANUAL', [dueno])).toEqual({});
  });
});
