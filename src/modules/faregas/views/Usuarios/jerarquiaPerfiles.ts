/**
 * Lo que la pantalla ofrece según la jerarquía de SISTEMAS. El servidor aplica las mismas reglas y es quien decide:
 * aquí solo se evita mostrar acciones que terminarían rechazadas.
 */
export const PERFIL_SISTEMAS = 'SISTEMAS';

interface SesionPerfil { username?: string; perfil_id?: string | null; esSistemas?: boolean }

const esPerfilSistemas = (perfil?: string | null) => String(perfil || '').trim().toUpperCase() === PERFIL_SISTEMAS;

export const esSesionSistemas = (sesion: SesionPerfil) => sesion.esSistemas === true || esPerfilSistemas(sesion.perfil_id);

export const puedeAdministrarCuenta = (sesion: SesionPerfil, cuenta: { perfil_id?: string | null }) => (
  esSesionSistemas(sesion) || !esPerfilSistemas(cuenta.perfil_id)
);

export const puedeCambiarPerfil = (sesion: SesionPerfil, cuenta?: { username?: string } | null) => (
  esSesionSistemas(sesion) || !cuenta || String(cuenta.username || '').toLowerCase() !== String(sesion.username || '').toLowerCase()
);

export const perfilesAsignables = <T extends { clave: string }>(sesion: SesionPerfil, perfiles: T[]) => (
  esSesionSistemas(sesion) ? perfiles : perfiles.filter((perfil) => !esPerfilSistemas(perfil.clave))
);

export const puedeEditarPerfil = (sesion: SesionPerfil, clave: string) => esSesionSistemas(sesion) || !esPerfilSistemas(clave);

export const puedeEliminarPerfil = (sesion: SesionPerfil, clave: string) => (
  !esPerfilSistemas(clave) && (esSesionSistemas(sesion) || clave !== sesion.perfil_id)
);
