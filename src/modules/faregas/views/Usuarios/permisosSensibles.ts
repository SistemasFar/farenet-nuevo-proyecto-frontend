/**
 * Catálogo de permisos sensibles del editor de perfiles.
 *
 * "Sensible" es sólo una etiqueta visual para resaltar permisos de alto impacto.
 * No bloquea las casillas: cualquier usuario autorizado a administrar perfiles
 * (MENU_USUARIOS, validado por el backend) puede concederlos o revocarlos.
 *
 * Debe coincidir con `faregas-permisos-sensibles.constants.js` del backend.
 */

export const PERMISOS_SENSIBLES = [
  'FAREGAS_SOLICITUD_APROBAR',
  'FAREGAS_SOLICITUD_AUTOAPROBAR',
  'FAREGAS_SOLICITUD_AUTOEJECUTAR',
  'FAREGAS_SOLICITUD_RECHAZAR',
  'FAREGAS_SOLICITUD_ADMINISTRAR',
  'FAREGAS_ACCESO_GLOBAL_SEDES',
  'FAREGAS_CERTIFICADO_ANULAR_EJECUTAR',
  'FAREGAS_CERTIFICADO_RECTIFICAR_EJECUTAR',
  'FAREGAS_NOTA_CREDITO',
  'FAREGAS_NOTA_CREDITO_APROBAR',
  'FAREGAS_NOTA_CREDITO_AUTOAPROBAR',
  'FAREGAS_CONFIRMAR_DEVOLUCION',
  'FAREGAS_ANULAR_COMPROBANTE',
  'FAREGAS_CORRELATIVOS_AJUSTAR',
  'FAREGAS_CORRELATIVOS_COMPENSAR',
  'FAREGAS_CORRELATIVOS_CERRAR',
  'FAREGAS_CORRELATIVOS_ACTIVAR',
  'FAREGAS_CORRELATIVOS_CONFIGURAR',
  'FAREGAS_CORRELATIVOS_RECTIFICAR',
  // Cierra el ciclo de numeración. Ningún perfil lo recibe automáticamente.
  'FAREGAS_CORRELATIVOS_REINICIAR',
  // Precios, retiros, devoluciones, talleres y puntos de venta de las hojas para venta.
  'FAREGAS_HOJAS_ADMINISTRAR',
  // Certificación por esquela: ningún perfil los recibe automáticamente.
  'FAREGAS_ESQUELA_REGISTRAR',
  'FAREGAS_ESQUELA_EMITIR',
  'FAREGAS_ESQUELA_DOCUMENTOS',
  'FAREGAS_ESQUELA_HISTORIAL',
  // Almacén central: seis permisos separados que ningún perfil recibe automáticamente.
  'FAREGAS_CHIPS_CENTRAL_VER',
  'FAREGAS_CHIPS_CENTRAL_RECIBIR',
  'FAREGAS_CHIPS_CENTRAL_DISTRIBUIR',
  'FAREGAS_CORRELATIVOS_CENTRAL_VER',
  'FAREGAS_CORRELATIVOS_CENTRAL_RECIBIR',
  'FAREGAS_CORRELATIVOS_CENTRAL_DISTRIBUIR',
] as const;

export const MENU_CORRELATIVOS = 'MENU_CONFIGURACION_CORRELATIVOS';

/** Permiso inmediato que el backend exige además de cada permiso del Almacén central, del reinicio y de las hojas para venta. */
export const REQUISITO_CENTRAL: Record<string, string> = {
  FAREGAS_CHIPS_CENTRAL_VER: 'MENU_CHIPS_INVENTARIO',
  FAREGAS_CHIPS_CENTRAL_RECIBIR: 'FAREGAS_CHIPS_CENTRAL_VER',
  FAREGAS_CHIPS_CENTRAL_DISTRIBUIR: 'FAREGAS_CHIPS_CENTRAL_VER',
  FAREGAS_CORRELATIVOS_CENTRAL_VER: MENU_CORRELATIVOS,
  FAREGAS_CORRELATIVOS_CENTRAL_RECIBIR: 'FAREGAS_CORRELATIVOS_CENTRAL_VER',
  FAREGAS_CORRELATIVOS_CENTRAL_DISTRIBUIR: 'FAREGAS_CORRELATIVOS_CENTRAL_VER',
  FAREGAS_CORRELATIVOS_REINICIAR: 'FAREGAS_CORRELATIVOS_CENTRAL_VER',
  FAREGAS_HOJAS_ADMINISTRAR: 'MENU_CHIPS_INVENTARIO',
};
const MODULO_DE_SUBMODULO: Record<string, string> = { MENU_CHIPS_INVENTARIO: 'MENU_CHIPS', [MENU_CORRELATIVOS]: 'MENU_CONFIGURACION' };

/** Todo lo que necesita un permiso del Almacén central: consulta, submódulo y módulo. */
const requisitosCentral = (clave: string): string[] => {
  const requisito = REQUISITO_CENTRAL[clave] || MODULO_DE_SUBMODULO[clave];
  return requisito ? [requisito, ...requisitosCentral(requisito)] : [];
};
/** Permisos del Almacén central que dejan de servir al retirar `clave`. */
export const dependientesCentral = (clave: string): string[] =>
  Object.keys(REQUISITO_CENTRAL).filter((central) => requisitosCentral(central).includes(clave));

/** Operaciones sensibles del submódulo Correlativos: solo sirven junto con él. */
export const OPERACIONES_CORRELATIVOS: Record<string, string> = {
  FAREGAS_CORRELATIVOS_AJUSTAR: 'Registrar ajustes, pérdidas, deterioros e inutilizaciones',
  FAREGAS_CORRELATIVOS_COMPENSAR: 'Compensar movimientos del kardex',
  FAREGAS_CORRELATIVOS_CERRAR: 'Cerrar rangos, eliminar (anular) recepciones y archivar rangos',
  FAREGAS_CORRELATIVOS_ACTIVAR: 'Activar sedes y regularizar rangos mixtos',
  FAREGAS_CORRELATIVOS_CONFIGURAR: 'Configurar hojas y stickers por certificado (todas las sedes)',
  FAREGAS_CORRELATIVOS_RECTIFICAR: 'Corregir un rango mal registrado. Para certificados ya emitidos exige además los permisos de anulación o nota de crédito',
};

/** Se muestra junto a Correlativos, pero es independiente: se puede avisar a un perfil que no entra al submódulo. */
export const AVISOS_CORRELATIVOS: Record<string, string> = {
  FAREGAS_NOTIFICACION_CORRELATIVOS_RECIBIR: 'Recibir alertas de stock bajo o agotado en la campanita',
};

/** Certificación por esquela: se muestran juntos, con nombre y explicación, en su propio bloque. */
export const PERMISOS_ESQUELA_PERFIL: Record<string, { nombre: string; ayuda: string }> = {
  FAREGAS_ESQUELA_REGISTRAR: {
    nombre: 'Registrar esquela',
    ayuda: 'Ver la opción en Nuevo certificado, buscar la operación original y adjuntar el documento',
  },
  FAREGAS_ESQUELA_EMITIR: {
    nombre: 'Emitir certificado por esquela',
    ayuda: 'Emitir el certificado o registrar la reinspección desaprobada',
  },
  FAREGAS_ESQUELA_DOCUMENTOS: {
    nombre: 'Descargar documentos de esquela',
    ayuda: 'Descargar el PDF o Word adjunto, también desde Solicitudes administrativas',
  },
  FAREGAS_ESQUELA_HISTORIAL: {
    nombre: 'Consultar historial de reemplazos',
    ayuda: 'Ver la cadena de intentos y reemplazos de un certificado',
  },
};

const PERMISOS_SENSIBLES_SET = new Set<string>(PERMISOS_SENSIBLES);

/**
 * Permiso de la implementación anterior. Si una base de datos ya lo tiene
 * registrado, se ignora en la UI y no se envía al backend. No se elimina ningún
 * registro automáticamente.
 */
export const PERMISOS_OBSOLETOS = [
  'MENU_FACTURACION_PREPARACION',
    'FAREGAS_PERMISOS_SENSIBLES_ADMINISTRAR',
] as const;

const PERMISOS_OBSOLETOS_SET = new Set<string>(PERMISOS_OBSOLETOS);

export const esPermisoSensible = (clave: string): boolean =>
  PERMISOS_SENSIBLES_SET.has(clave);

export const esPermisoObsoleto = (clave: string): boolean =>
  PERMISOS_OBSOLETOS_SET.has(clave);

/** Quita claves obsoletas y duplicados conservando el orden recibido. */
export const filtrarPermisosVigentes = (permisos: readonly string[] = []): string[] => [
  ...new Set(permisos.filter((clave) => !PERMISOS_OBSOLETOS_SET.has(clave))),
];

/**
 * Deja en el payload únicamente las claves que el backend devolvió como
 * catálogo autorizado del editor. El perfil puede tener permisos históricos u
 * operativos que este editor no muestra; enviarlos haría que la validación los
 * rechazara. El backend no los borra: los conserva tal como estaban.
 */
export const filtrarPermisosDelCatalogo = (
  permisos: readonly string[],
  catalogo: ReadonlyArray<{ clave: string }>,
): string[] => {
  const autorizadas = new Set(catalogo.map((permiso) => permiso.clave));
  return filtrarPermisosVigentes(permisos).filter((clave) => autorizadas.has(clave));
};

export const diferenciasPermisosPerfil = (
  iniciales: readonly string[],
  seleccionados: readonly string[],
  catalogo: ReadonlyArray<{ clave: string }>,
) => {
  const antes = new Set(filtrarPermisosDelCatalogo(iniciales, catalogo));
  const despues = new Set(filtrarPermisosDelCatalogo(seleccionados, catalogo));
  return {
    permisos: [...despues].filter(clave => !antes.has(clave)),
    permisosRevocados: [...antes].filter(clave => !despues.has(clave)),
  };
};
