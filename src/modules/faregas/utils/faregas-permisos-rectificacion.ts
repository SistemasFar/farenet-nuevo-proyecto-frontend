const incluyeAlguno = (permisos: readonly string[], claves: string[]) => claves.some((clave) => permisos.includes(clave));

/**
 * Permisos que ya exige el backend para rectificar un certificado emitido. SOLICITAR deja la rectificación pendiente
 * de aprobación; DIRECTA la aplica en el acto. Ambos usan el asistente de rectificación, que pertenece a Inicio.
 */
export const tienePermisoRectificacion = (permisos: readonly string[], modo: 'SOLICITAR' | 'DIRECTA') =>
  permisos.includes('MENU_INICIO') && incluyeAlguno(permisos, modo === 'SOLICITAR'
    ? ['FAREGAS_SOLICITUD_CREAR', 'FAREGAS_SOLICITUD_ADMINISTRAR']
    : ['FAREGAS_CERTIFICADO_RECTIFICAR_EJECUTAR']);

export const puedeVerSolicitudes = (permisos: readonly string[]) =>
  incluyeAlguno(permisos, ['FAREGAS_SOLICITUD_VER', 'FAREGAS_SOLICITUD_ADMINISTRAR']);
