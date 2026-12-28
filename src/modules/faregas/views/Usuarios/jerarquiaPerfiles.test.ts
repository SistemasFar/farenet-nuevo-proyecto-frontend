import { describe, expect, it } from 'vitest';
import { perfilesAsignables, puedeAdministrarCuenta, puedeCambiarPerfil, puedeEditarPerfil, puedeEliminarPerfil } from './jerarquiaPerfiles';

const soporte = { username: 'soporte1', perfil_id: 'SOPORTE SISTEMAS' };
const sistemas = { username: 'jefe1', perfil_id: 'SISTEMAS' };
const perfiles = [{ clave: 'SISTEMAS' }, { clave: 'SOPORTE SISTEMAS' }, { clave: 'CAJA' }];

describe('jerarquía de perfiles en pantalla', () => {
  it('soporte no ve SISTEMAS, no administra esas cuentas ni cambia su propio perfil', () => {
    expect(perfilesAsignables(soporte, perfiles).map((p) => p.clave)).toEqual(['SOPORTE SISTEMAS', 'CAJA']);
    expect(puedeAdministrarCuenta(soporte, { perfil_id: 'SISTEMAS' })).toBe(false);
    expect(puedeCambiarPerfil(soporte, { username: 'SOPORTE1' })).toBe(false);
    expect(puedeEditarPerfil(soporte, 'SISTEMAS')).toBe(false);
    expect(puedeEliminarPerfil(soporte, 'SOPORTE SISTEMAS')).toBe(false);
  });
  it('conserva lo legítimo: otras cuentas para soporte y todo para SISTEMAS', () => {
    expect(puedeAdministrarCuenta(soporte, { perfil_id: 'CAJA' })).toBe(true);
    expect(puedeCambiarPerfil(soporte, { username: 'caja1' })).toBe(true);
    expect(perfilesAsignables(sistemas, perfiles)).toHaveLength(3);
    expect(puedeAdministrarCuenta(sistemas, { perfil_id: 'SISTEMAS' })).toBe(true);
  });
});
