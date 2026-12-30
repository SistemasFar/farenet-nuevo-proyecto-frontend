/**
 * Un permiso figura como submódulo si abre una pestaña o sección propia; por eso las consultas de los dos almacenes
 * centrales están entre los submódulos, con los mismos nombres que muestran Inventario de chips y Correlativos.
 *
 * Organización visual del editor de perfiles: módulo -> acceso (casilla del título) -> submódulos,
 * funcionalidades operativas y acciones sensibles o administrativas.
 *
 * Solo ordena y nombra las claves que ya existen en fg_permiso: no crea, renombra ni elimina claves.
 * Una clave que no figure aquí se muestra igual, en el módulo que le corresponde por su prefijo o en
 * «Otros accesos y acciones», para que ningún permiso asignado quede oculto.
 */

export type TipoSeccionPermisos = 'submodulos' | 'funcionalidades' | 'sensibles';

export interface DefinicionModuloPermisos {
  id: string;
  nombre: string;
  /** Permiso real que abre el módulo. Sin él, el módulo no tiene casilla en el título. */
  acceso?: string;
  ayudaAcceso?: string;
  submodulos?: readonly string[];
  funcionalidades?: readonly string[];
  sensibles?: readonly string[];
}

export const TITULOS_SECCION: Record<TipoSeccionPermisos, string> = {
  submodulos: 'Submódulos',
  funcionalidades: 'Funcionalidades',
  sensibles: 'Acciones sensibles o administrativas',
};

export const MODULOS_PERMISOS: readonly DefinicionModuloPermisos[] = [
  {
    id: 'inicio',
    nombre: 'Inicio y solicitudes administrativas',
    acceso: 'MENU_INICIO',
    ayudaAcceso: 'Inicio, nuevo certificado, consulta de certificados y cobros',
    funcionalidades: ['FAREGAS_SOLICITUD_CREAR', 'FAREGAS_SOLICITUD_VER', 'FAREGAS_NOTIFICACION_CORTESIA_RECIBIR'],
    sensibles: [
      'FAREGAS_SOLICITUD_APROBAR', 'FAREGAS_SOLICITUD_RECHAZAR', 'FAREGAS_SOLICITUD_ADMINISTRAR',
      'FAREGAS_CERTIFICADO_ANULAR_EJECUTAR', 'FAREGAS_CERTIFICADO_RECTIFICAR_EJECUTAR',
      'FAREGAS_SOLICITUD_AUTOAPROBAR', 'FAREGAS_SOLICITUD_AUTOEJECUTAR',
    ],
  },
  {
    id: 'esquela',
    nombre: 'Certificación por esquela',
    funcionalidades: ['FAREGAS_ESQUELA_REGISTRAR', 'FAREGAS_ESQUELA_EMITIR', 'FAREGAS_ESQUELA_DOCUMENTOS', 'FAREGAS_ESQUELA_HISTORIAL'],
  },
  {
    id: 'dashboard',
    nombre: 'Dashboard y reportes',
    acceso: 'MENU_DASHBOARD',
    submodulos: ['DASHBOARD_SEDE', 'DASHBOARD_GLOBAL'],
    funcionalidades: ['DASHBOARD_EXPORTAR'],
  },
  {
    id: 'chips',
    nombre: 'Inventario de chips',
    acceso: 'MENU_CHIPS',
    ayudaAcceso: 'Muestra Inventario en el menú lateral; cada pestaña depende de su submódulo',
    submodulos: ['MENU_CHIPS_INVENTARIO', 'MENU_CHIPS_VENTAS', 'FAREGAS_CHIPS_CENTRAL_VER', 'MENU_CHIPS_TIPOS'],
    funcionalidades: ['CHIPS_VER', 'CHIPS_INGRESAR', 'CHIPS_TRANSFERIR', 'CHIPS_VENDER'],
    sensibles: ['CHIPS_BAJA', 'CHIPS_CONFIGURAR', 'FAREGAS_CHIPS_CENTRAL_RECIBIR', 'FAREGAS_CHIPS_CENTRAL_DISTRIBUIR', 'FAREGAS_HOJAS_ADMINISTRAR'],
  },
  {
    id: 'facturacion',
    nombre: 'Facturación',
    acceso: 'MENU_FACTURACION',
    submodulos: ['MENU_FACTURACION_SERIES', 'MENU_FACTURACION_COMPROBANTES', 'MENU_FACTURACION_CLIENTES', 'MENU_FACTURACION_PREPARACION'],
    sensibles: ['FAREGAS_ANULAR_COMPROBANTE', 'FAREGAS_NOTA_CREDITO', 'FAREGAS_NOTA_CREDITO_APROBAR', 'FAREGAS_NOTA_CREDITO_AUTOAPROBAR'],
  },
  {
    id: 'caja',
    nombre: 'Caja y devoluciones',
    sensibles: ['FAREGAS_CONFIRMAR_DEVOLUCION'],
  },
  {
    id: 'configuracion',
    nombre: 'Configuración',
    acceso: 'MENU_CONFIGURACION',
    submodulos: [
      'MENU_CONFIGURACION_SEDES', 'MENU_CONFIGURACION_CATALOGO', 'MENU_CONFIGURACION_TARIFAS',
      'MENU_CONFIGURACION_CORRELATIVOS', 'FAREGAS_CORRELATIVOS_CENTRAL_VER', 'MENU_CONFIGURACION_EMPRESAS',
    ],
    funcionalidades: [
      'CONFIGURACION_SEDES', 'CONFIGURACION_CATEGORIAS', 'CONFIGURACION_PRODUCTOS', 'CONFIGURACION_SERVICIOS',
      'CONFIGURACION_TARIFAS', 'CONFIGURACION_EMPRESAS', 'FAREGAS_NOTIFICACION_CORRELATIVOS_RECIBIR',
      'CONFIGURACION_SERIES',
    ],
    sensibles: [
      'FAREGAS_CORRELATIVOS_AJUSTAR', 'FAREGAS_CORRELATIVOS_COMPENSAR', 'FAREGAS_CORRELATIVOS_CERRAR',
      'FAREGAS_CORRELATIVOS_ACTIVAR', 'FAREGAS_CORRELATIVOS_CONFIGURAR', 'FAREGAS_CORRELATIVOS_RECTIFICAR',
      'FAREGAS_CORRELATIVOS_CENTRAL_RECIBIR', 'FAREGAS_CORRELATIVOS_CENTRAL_DISTRIBUIR', 'FAREGAS_CORRELATIVOS_REINICIAR',
    ],
  },
  {
    id: 'descuentos',
    nombre: 'Descuentos',
    acceso: 'MENU_DESCUENTOS',
    funcionalidades: ['DESCUENTOS_ADMINISTRAR'],
  },
  {
    id: 'usuarios',
    nombre: 'Usuarios y perfiles',
    acceso: 'MENU_USUARIOS',
    sensibles: ['FAREGAS_ACCESO_GLOBAL_SEDES'],
  },
  {
    id: 'auditoria',
    nombre: 'Auditoría',
    acceso: 'MENU_AUDITORIA',
  },
];

export const MODULO_OTROS = 'otros';

/** Nombres funcionales (lo que el permiso abre o permite), sin «Menú», «Submenú» ni «Acceso». */
export const NOMBRES_FUNCIONALES: Record<string, string> = {
  MENU_CHIPS_INVENTARIO: 'Inventario por sede',
  MENU_CHIPS_VENTAS: 'Ventas',
  MENU_CHIPS_TIPOS: 'Administración del catálogo de chips',
  CHIPS_VER: 'Consultar inventario, Kardex y ventas por sede',
  CHIPS_INGRESAR: 'Recibir, ingresar y consolidar chips, e ingresar hojas para venta',
  CHIPS_TRANSFERIR: 'Transferir chips entre sedes',
  CHIPS_VENDER: 'Vender chips y hojas',
  CHIPS_BAJA: 'Dar de baja chips',
  CHIPS_CONFIGURAR: 'Configurar productos inventariables',
  FAREGAS_CHIPS_CENTRAL_VER: 'Almacén central',
  FAREGAS_CHIPS_CENTRAL_RECIBIR: 'Registrar recepciones centrales de chips',
  FAREGAS_CHIPS_CENTRAL_DISTRIBUIR: 'Distribuir chips a las sedes',
  DASHBOARD_SEDE: 'Métricas de sus sedes',
  DASHBOARD_GLOBAL: 'Métricas de todas las sedes',
  DASHBOARD_EXPORTAR: 'Exportar métricas',
  MENU_FACTURACION_SERIES: 'Series',
  MENU_FACTURACION_COMPROBANTES: 'Comprobantes',
  MENU_FACTURACION_CLIENTES: 'Clientes',
  MENU_FACTURACION_PREPARACION: 'Preparación de facturación',
  MENU_CONFIGURACION_SEDES: 'Sedes',
  MENU_CONFIGURACION_CATALOGO: 'Catálogo',
  MENU_CONFIGURACION_TARIFAS: 'Tarifas',
  MENU_CONFIGURACION_CORRELATIVOS: 'Correlativos: Kardex y Recepción por sede',
  MENU_CONFIGURACION_EMPRESAS: 'Empresas',
  CONFIGURACION_SERIES: 'Series (clave anterior, sin uso)',
  DESCUENTOS_ADMINISTRAR: 'Administrar descuentos',
  FAREGAS_CONFIRMAR_DEVOLUCION: 'Confirmar devoluciones de caja',
  FAREGAS_NOTIFICACION_CORTESIA_RECIBIR: 'Recibir avisos de cortesías',
  FAREGAS_ACCESO_GLOBAL_SEDES: 'Acceso a todas las sedes',
  FAREGAS_SOLICITUD_CREAR: 'Solicitar anulaciones y rectificaciones',
  FAREGAS_SOLICITUD_VER: 'Consultar solicitudes',
  FAREGAS_NOTIFICACION_CORRELATIVOS_RECIBIR: 'Recibir alertas de stock de correlativos',
  FAREGAS_CORRELATIVOS_AJUSTAR: 'Ajustes, pérdidas, deterioros e inutilizaciones',
  FAREGAS_CORRELATIVOS_COMPENSAR: 'Compensar movimientos',
  FAREGAS_CORRELATIVOS_CERRAR: 'Cerrar, anular y archivar rangos',
  FAREGAS_CORRELATIVOS_ACTIVAR: 'Activar sedes y regularizar rangos mixtos',
  FAREGAS_CORRELATIVOS_CONFIGURAR: 'Configurar hojas y stickers (todas las sedes)',
  FAREGAS_CORRELATIVOS_RECTIFICAR: 'Rectificar correlativos',
  FAREGAS_CORRELATIVOS_CENTRAL_VER: 'Correlativos: Almacén central',
  FAREGAS_CORRELATIVOS_CENTRAL_RECIBIR: 'Registrar recepciones centrales de correlativos y materiales',
  FAREGAS_CORRELATIVOS_CENTRAL_DISTRIBUIR: 'Distribuir correlativos y materiales a las sedes',
  FAREGAS_CORRELATIVOS_REINICIAR: 'Reiniciar rangos de correlativos',
  FAREGAS_HOJAS_ADMINISTRAR: 'Administrar hojas para venta',
};

export const AYUDAS_FUNCIONALES: Record<string, string> = {
  MENU_CHIPS_INVENTARIO: 'Pestaña Inventario por sede: existencias, chips identificados, Kardex, recepción, consolidación y transferencias',
  MENU_CHIPS_VENTAS: 'Pestaña Ventas: venta de chips y hojas, y su historial',
  MENU_CHIPS_TIPOS: 'No tiene pestaña propia: autoriza las rutas de consulta y administración de productos inventariables',
  CONFIGURACION_SERIES: 'Clave conservada por compatibilidad: ya no abre ninguna pantalla',
  FAREGAS_ACCESO_GLOBAL_SEDES: 'Opera en todas las sedes sin asignarlas una por una',
  FAREGAS_CONFIRMAR_DEVOLUCION: 'Confirma la devolución de dinero en caja',
  FAREGAS_CHIPS_CENTRAL_VER: 'Pestaña Almacén central de Inventario de chips: saldos por sede y Kardex central',
  FAREGAS_CHIPS_CENTRAL_RECIBIR: 'Recibir por cantidad y anular recepciones que no se distribuyeron',
  FAREGAS_CHIPS_CENTRAL_DISTRIBUIR: 'Solo hacia las sedes asignadas al usuario',
  MENU_CONFIGURACION_CORRELATIVOS: 'Submódulos Kardex por sede y Almacén / Recepción por sede de Correlativos',
  FAREGAS_CORRELATIVOS_CENTRAL_VER: 'Submódulo Almacén central de Correlativos: saldos por DG y Kardex central',
  FAREGAS_CORRELATIVOS_CENTRAL_RECIBIR: 'Recibir correlativos, hojas y stickers, y anular recepciones que no se distribuyeron',
  FAREGAS_CORRELATIVOS_CENTRAL_DISTRIBUIR: 'Solo hacia las sedes asignadas al usuario',
  FAREGAS_CORRELATIVOS_REINICIAR: 'Cierra el ciclo de numeración de uno o todos los códigos DG. Conserva certificados e historial',
  FAREGAS_HOJAS_ADMINISTRAR: 'Cambiar precios, anular ingresos, retirar hojas, resolver devoluciones y mantener talleres y puntos de venta',
};

/**
 * Funciones ordinarias que el backend ya concede con el submódulo (PERMISOS_ORDINARIOS_POR_SUBMODULO en
 * faregas-autorizacion-permisos.service.js). Solo se usa para avisarlo: no marca ninguna casilla.
 */
export const INCLUIDOS_POR_SUBMODULO: Record<string, readonly string[]> = {
  MENU_CHIPS_INVENTARIO: ['CHIPS_VER', 'CHIPS_INGRESAR', 'CHIPS_TRANSFERIR', 'CHIPS_BAJA'],
  MENU_CHIPS_TIPOS: ['CHIPS_VER', 'CHIPS_CONFIGURAR'],
  MENU_CHIPS_VENTAS: ['CHIPS_VER', 'CHIPS_VENDER'],
  MENU_CONFIGURACION_SEDES: ['CONFIGURACION_SEDES'],
  MENU_CONFIGURACION_CATALOGO: ['CONFIGURACION_CATEGORIAS', 'CONFIGURACION_PRODUCTOS', 'CONFIGURACION_SERVICIOS'],
  MENU_CONFIGURACION_TARIFAS: ['CONFIGURACION_TARIFAS'],
  MENU_CONFIGURACION_EMPRESAS: ['CONFIGURACION_EMPRESAS'],
  MENU_DESCUENTOS: ['DESCUENTOS_ADMINISTRAR'],
};

/** Módulo de una clave que no figura en MODULOS_PERMISOS (misma regla que usaba el editor anterior). */
export const moduloPorPrefijo = (clave: string): string => {
  if (clave.startsWith('FAREGAS_ESQUELA_')) return 'esquela';
  if (clave.includes('NOTA_CREDITO') || clave.includes('ANULAR_COMPROBANTE') || clave.includes('FACTURACION')) return 'facturacion';
  if (clave.includes('SOLICITUD') || clave.startsWith('FAREGAS_CERTIFICADO_')) return 'inicio';
  if (clave.includes('DASHBOARD') || clave.includes('REPORTE')) return 'dashboard';
  if (clave.includes('CHIPS')) return 'chips';
  if (clave.includes('DEVOLUCION') || clave.includes('CAJA')) return 'caja';
  if (clave.includes('CONFIGURACION') || clave.includes('CORRELATIVOS')) return 'configuracion';
  if (clave.includes('DESCUENTO')) return 'descuentos';
  if (clave.includes('USUARIO')) return 'usuarios';
  if (clave.includes('AUDITORIA')) return 'auditoria';
  if (clave === 'MENU_INICIO' || clave.includes('DUPLICADO') || clave.includes('CERTIFICACION')) return 'inicio';
  return MODULO_OTROS;
};
