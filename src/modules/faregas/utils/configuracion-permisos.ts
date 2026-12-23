export type ConfiguracionTabId = 'SEDES' | 'CATALOGO' | 'TARIFAS' | 'EMPRESAS' | 'CORRELATIVOS';

export interface ConfiguracionTabAutorizada {
  id: ConfiguracionTabId;
  label: string;
}

const PERMISOS_IMPLICITOS: Record<string, readonly string[]> = {
  MENU_CONFIGURACION_SEDES: ['CONFIGURACION_SEDES'],
  MENU_CONFIGURACION_CATALOGO: ['CONFIGURACION_CATEGORIAS', 'CONFIGURACION_PRODUCTOS', 'CONFIGURACION_SERVICIOS'],
  MENU_CONFIGURACION_TARIFAS: ['CONFIGURACION_TARIFAS'],
  MENU_CONFIGURACION_EMPRESAS: ['CONFIGURACION_EMPRESAS'],
};

export const tienePermisoConfiguracionFaregas = (permisos: readonly string[] = [], clave: string): boolean => (
  permisos.includes(clave)
  || Object.entries(PERMISOS_IMPLICITOS).some(([submodulo, ordinarios]) =>
    permisos.includes(submodulo) && ordinarios.includes(clave))
);

export const resolverPermisosConfiguracionFaregas = (permisos: readonly string[] = []) => {
  const tiene = (clave: string) => tienePermisoConfiguracionFaregas(permisos, clave);
  const hasSedes = tiene('CONFIGURACION_SEDES');
  const hasServicios = tiene('CONFIGURACION_SERVICIOS');
  const hasCategorias = tiene('CONFIGURACION_CATEGORIAS');
  const hasProductos = tiene('CONFIGURACION_PRODUCTOS');
  const hasTarifas = tiene('CONFIGURACION_TARIFAS');
  // Solo su propia casilla. Facturación > Series y el permiso antiguo CONFIGURACION_SERIES son independientes.
  const hasCorrelativos = permisos.includes('MENU_CONFIGURACION_CORRELATIVOS');
  const hasEmpresas = tiene('CONFIGURACION_EMPRESAS');
  const hasCatalogo = hasCategorias || hasServicios || hasProductos;
  const tabs: ConfiguracionTabAutorizada[] = [];

  if (hasSedes) tabs.push({ id: 'SEDES', label: 'Sedes / Categorías DMS' });
  if (hasCatalogo) tabs.push({ id: 'CATALOGO', label: 'Catálogo' });
  if (hasTarifas) tabs.push({ id: 'TARIFAS', label: 'Tarifas' });
  if (hasCorrelativos) tabs.push({ id: 'CORRELATIVOS', label: 'Correlativos' });
  if (hasEmpresas) tabs.push({ id: 'EMPRESAS', label: 'Empresas' });

  return {
    hasSedes,
    hasServicios,
    hasCategorias,
    hasProductos,
    hasTarifas,
    hasEmpresas,
    hasCatalogo,
    hasCorrelativos,
    hasAnySubmodule: tabs.length > 0,
    tabs,
  };
};

export const puedeAbrirConfiguracionFaregas = (permisos: readonly string[] = []): boolean => {
  return resolverPermisosConfiguracionFaregas(permisos).hasAnySubmodule;
};
