import { describe, expect, it } from 'vitest';
import { comprobanteVisible, PERMISOS_ESQUELA, validarArchivoEsquela } from './faregas-esquela.api';
import { esPermisoSensible } from '../views/Usuarios/permisosSensibles';
import { etiquetaTipoSolicitud } from './faregas-solicitudes-operacion.api';

const archivo = (nombre: string, tamano: number) => ({ name: nombre, size: tamano }) as File;

describe('certificación por esquela en el navegador', () => {
  it('acepta solo PDF, DOC y DOCX de hasta 10 MB', () => {
    expect(validarArchivoEsquela(null)).toMatch(/Adjunte/);
    expect(validarArchivoEsquela(archivo('esquela.pdf', 2048))).toBeNull();
    expect(validarArchivoEsquela(archivo('esquela.DOCX', 2048))).toBeNull();
    expect(validarArchivoEsquela(archivo('esquela.doc', 2048))).toBeNull();
    expect(validarArchivoEsquela(archivo('esquela.docm', 2048))).toMatch(/PDF, DOC o DOCX/);
    expect(validarArchivoEsquela(archivo('esquela.exe', 2048))).toMatch(/PDF, DOC o DOCX/);
    expect(validarArchivoEsquela(archivo('esquela.pdf', 0))).toMatch(/vacío/);
    expect(validarArchivoEsquela(archivo('esquela.pdf', 10 * 1024 * 1024 + 1))).toMatch(/10 MB/);
  });

  it('los cuatro permisos de esquela son sensibles y separados', () => {
    const claves = Object.values(PERMISOS_ESQUELA);
    expect(new Set(claves).size).toBe(4);
    claves.forEach((clave) => expect(esPermisoSensible(clave)).toBe(true));
  });

  it('muestra el comprobante y el tipo de registro administrativo', () => {
    expect(comprobanteVisible({ nroComprobante: null, serie: 'B001', numero: 15 })).toBe('B001-15');
    expect(comprobanteVisible(null)).toBe('-');
    expect(etiquetaTipoSolicitud('CERTIFICACION_ESQUELA')).toBe('Certificación por esquela');
  });
});
