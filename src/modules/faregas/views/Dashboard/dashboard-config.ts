export const DASHBOARD_TAB_CONFIG = [
  { id: 'resumen', label: 'Resumen Ejecutivo' },
  { id: 'detalle', label: 'Detalle Operativo' }
] as const;

export function resolverPermisosDashboard(permisos: string[] = [], _perfilId?: string | null) {
  void _perfilId;
  const tieneAcceso = tieneAccesoDashboard(permisos);
  return {
    puedeVerGlobal: tieneAcceso && (permisos || []).includes('DASHBOARD_GLOBAL'),
    puedeExportar: tieneAcceso && (permisos || []).includes('DASHBOARD_EXPORTAR')
  };
}

export const tieneAccesoDashboard = (permisos: string[] = []): boolean => (
  (permisos || []).includes('MENU_DASHBOARD')
);
