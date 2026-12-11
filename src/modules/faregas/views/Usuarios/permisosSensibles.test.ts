import { describe, expect, it } from 'vitest';
import {
  diferenciasPermisosPerfil,
  esPermisoObsoleto,
  esPermisoSensible,
  filtrarPermisosDelCatalogo,
  filtrarPermisosVigentes,
  PERMISOS_OBSOLETOS,
  PERMISOS_SENSIBLES,
} from './permisosSensibles';

describe('permisos sensibles del editor de perfiles', () => {
  it('envía solo cambios explícitos y conserva claves que el editor no recibió', () => {
    expect(diferenciasPermisosPerfil(
      ['MENU_INICIO', 'MENU_FACTURACION_SERIES', 'FAREGAS_ACCESO_GLOBAL_SEDES'],
      ['MENU_INICIO', 'MENU_FACTURACION_CLIENTES'],
      [{ clave: 'MENU_INICIO' }, { clave: 'MENU_FACTURACION_SERIES' }, { clave: 'MENU_FACTURACION_CLIENTES' }],
    )).toEqual({
      permisos: ['MENU_FACTURACION_CLIENTES'],
      permisosRevocados: ['MENU_FACTURACION_SERIES'],
    });
  });
  it('marca como sensibles los permisos operativos de alto impacto', () => {
    expect(esPermisoSensible('FAREGAS_SOLICITUD_APROBAR')).toBe(true);
    expect(esPermisoSensible('FAREGAS_CERTIFICADO_RECTIFICAR_EJECUTAR')).toBe(true);
    expect(esPermisoSensible('FAREGAS_ACCESO_GLOBAL_SEDES')).toBe(true);
    expect(esPermisoSensible('FAREGAS_SOLICITUD_CREAR')).toBe(false);
    expect(esPermisoSensible('MENU_USUARIOS')).toBe(false);
  });

  it('ya no exige ni muestra el permiso administrativo adicional', () => {
    expect(esPermisoSensible('FAREGAS_PERMISOS_SENSIBLES_ADMINISTRAR')).toBe(false);
    expect(PERMISOS_SENSIBLES).not.toContain('FAREGAS_PERMISOS_SENSIBLES_ADMINISTRAR');
    expect(esPermisoObsoleto('FAREGAS_PERMISOS_SENSIBLES_ADMINISTRAR')).toBe(true);
  });

  it('filtra el permiso obsoleto sin tocar los permisos vigentes', () => {
    const permisos = [
      'MENU_INICIO',
      'FAREGAS_SOLICITUD_APROBAR',
      'FAREGAS_PERMISOS_SENSIBLES_ADMINISTRAR',
      'FAREGAS_SOLICITUD_APROBAR',
    ];

    expect(filtrarPermisosVigentes(permisos)).toEqual([
      'MENU_INICIO',
      'FAREGAS_SOLICITUD_APROBAR',
    ]);
    expect(PERMISOS_OBSOLETOS).toEqual(['MENU_FACTURACION_PREPARACION', 'FAREGAS_PERMISOS_SENSIBLES_ADMINISTRAR']);
    expect(filtrarPermisosVigentes(['MENU_FACTURACION_PREPARACION', 'MENU_FACTURACION_SERIES', 'MENU_FACTURACION_COMPROBANTES', 'MENU_FACTURACION_CLIENTES'])).toEqual(['MENU_FACTURACION_SERIES', 'MENU_FACTURACION_COMPROBANTES', 'MENU_FACTURACION_CLIENTES']);
  });

  it('el catálogo no contiene duplicados', () => {
    expect(new Set(PERMISOS_SENSIBLES).size).toBe(PERMISOS_SENSIBLES.length);
  });

  it('envía sólo las claves del catálogo autorizado y conserva los sensibles', () => {
    const catalogo = [
      { clave: 'MENU_INICIO' },
      { clave: 'MENU_USUARIOS' },
      { clave: 'FAREGAS_SOLICITUD_APROBAR' },
    ];

    expect(filtrarPermisosDelCatalogo([
      'MENU_INICIO',
      'CHIPS_VER',
      'FAREGAS_PERMISOS_SENSIBLES_ADMINISTRAR',
      'FAREGAS_SOLICITUD_APROBAR',
      'CONFIGURACION_SEDES',
      'FAREGAS_SOLICITUD_APROBAR',
    ], catalogo)).toEqual([
      'MENU_INICIO',
      'FAREGAS_SOLICITUD_APROBAR',
    ]);
  });
});
