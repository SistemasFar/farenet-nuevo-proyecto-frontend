import { faregasFetch } from './faregas-http-client';

const api = {
  get: async (path: string) => faregasFetch(path.replace('/api/faregas', '')),
  post: async (path: string, body: unknown) => faregasFetch(path.replace('/api/faregas', ''), { method: 'POST', body: JSON.stringify(body) }),
  put: async (path: string, body: unknown) => faregasFetch(path.replace('/api/faregas', ''), { method: 'PUT', body: JSON.stringify(body) }),
  delete: async (path: string, body?: unknown) => faregasFetch(path.replace('/api/faregas', ''), { method: 'DELETE', body: body ? JSON.stringify(body) : undefined })
};

export interface Sede {
  key: string;
  nombre: string;
  direccion?: string;
  telefono?: string;
  correo?: string;
  activo: boolean;
  empresa_key: string;
  empresa_nombre: string;
  total_tarifas?: number;
}

export interface ContactoSede {
  telefono: string;
  correo: string;
}

export interface EmpresaFaregas {
  key: string;
  nombre: string;
  ruc?: string | null;
  direccion?: string | null;
  telefono?: string | null;
  cuenta_banco_nacion?: string | null;
  activo: boolean;
  total_sedes: number;
}

export interface CategoriaServicio {
  id: number;
  codigo: string;
  nombre: string;
  descripcion?: string | null;
  activo: boolean;
  productos_vinculados?: number;
  servicios_vinculados?: number;
}

export interface OperacionBloqueadaCategoria {
  operacion_id: number;
  motivo: 'SERVICIO_DE_OTRA_CATEGORIA' | 'PRODUCTO_FISCAL_COMPARTIDO';
  referencias: number[];
}

export interface ImpactoCategoria {
  categoria: { id: number; codigo: string; nombre: string };
  requiereConfirmacion: boolean;
  eliminable: boolean;
  ambiente: 'DEMO' | 'PRODUCCION';
  limpiezaHabilitada: boolean;
  facturacionesProtegidas: Array<{ id: number; estado: string | null; nro_comprobante: string | null; serie: string | null; numero: number | null; entorno_facturador: string | null }>;
  facturacionesBloqueantes: Array<{ id: number; estado: string | null; nro_comprobante: string | null }>;
  servicios: Array<{ id: number; codigo: string; nombre: string; activo: boolean; formato_id: number | null }>;
  tarifas: Array<{ id: number; servicio_id: number; planta_key: string; codigo: string; nombre: string; activo: boolean; producto_facturacion_id: number | null }>;
  reglasConfiguracion: Array<{ id: number; servicio_id: number; planta_key: string; tipo_calculo: string; valor: number }>;
  operaciones: Array<{ id: number; estado: string | null; total_detalles: number; detalles: Array<{ id: number; servicio_id: number | null; certificado_id: number | null }> }>;
  operacionesBloqueadas: OperacionBloqueadaCategoria[];
  detalleProductoSnapshot: number;
  productosCompartidos: Array<{ id: number; codigo_sku: string; descripcion: string; motivo: string }>;
  certificados: Array<{ id: number; estado: string | null; numero_certificado: string | null; origen: string; operaciones_externas: number }>;
  certificadosAEliminar: number[];
  certificadosPreservados: Array<{ id: number; estado: string | null; numero_certificado: string | null; motivo: string }>;
  facturaciones: Array<{ id: number; estado: string | null; nro_comprobante: string | null; serie?: string | null; numero?: number | null; entorno_facturador?: string | null; aceptada_sunat?: boolean; intentos?: number }>;
  intentosFacturacion: Array<{ id: number; facturacion_id: number; numero_intento: number; estado: string | null }>;
  ordenesPago: Array<{ id: number; estado: string | null }>;
  pagos: Array<{ id: number; importe: number }>;
  formatos: Array<{ id: number; codigo: string; nombre: string; es_protegido: boolean; servicios_que_lo_usan: number; certificados: number }>;
  formatosConservados: number;
  mappingsPorSede: { tarifas: Array<{ id: number; planta_key: string; servicio_id: number }>; reglas: Array<{ id: number; planta_key: string; servicio_id: number }> };
  productos: Array<{ id: number; codigo_sku: string; descripcion: string }>;
  productosPreservados: number[];
  chips: { reservas: unknown[]; movimientos: unknown[] };
}

export type TipoFlujoServicioFaregas = 'CERTIFICACION' | 'SERVICIO_COMPLEMENTARIO' | 'TALLER_INSPECCION';

export interface ServicioConfiguracionFaregas {
  id: number;
  codigo: string;
  nombre: string;
  familia: string;
  categoria_id: number;
  categoria_codigo: string;
  categoria_nombre: string;
  tipo_flujo: TipoFlujoServicioFaregas;
  requiere_certificado: boolean;
  tipo_certificado_clave: string | null;
  modalidad: 'INICIAL' | 'ANUAL' | null;
  formato_id?: number | null;
  formato_codigo?: string | null;
  formato_nombre?: string | null;
  formato_motor?: string | null;
  requiere_vehiculo: boolean;
  activo: boolean;
  orden: number;
  sujeto_detraccion?: boolean | null;
  detraccion_codigo?: string | null;
  detraccion_porcentaje?: number | null;
}

export const faregasConfigApi = {
  obtenerEmpresas: async (): Promise<EmpresaFaregas[]> => {
    const response = await api.get('/api/faregas/config/empresas');
    return response.empresas || [];
  },

  obtenerSedesEmpresas: async (): Promise<Sede[]> => {
    const response = await api.get('/api/faregas/config/empresas/sedes');
    return response.sedes || [];
  },

  crearEmpresa: async (empresa: Partial<EmpresaFaregas>): Promise<void> => {
    await api.post('/api/faregas/config/empresas', empresa);
  },

  editarEmpresa: async (key: string, empresa: Partial<EmpresaFaregas>): Promise<void> => {
    await api.put(`/api/faregas/config/empresas/${encodeURIComponent(key)}`, empresa);
  },

  cambiarEstadoEmpresa: async (key: string, activo: boolean): Promise<void> => {
    await api.put(`/api/faregas/config/empresas/${encodeURIComponent(key)}/estado`, { activo });
  },

  asignarEmpresaSede: async (sedeKey: string, empresaKey: string): Promise<void> => {
    await api.put(`/api/faregas/config/sedes/${encodeURIComponent(sedeKey)}/empresa`, { empresa_key: empresaKey });
  },

  /** Teléfono y correo corporativo de la sede. Vacío los quita. */
  guardarContactoSede: async (sedeKey: string, contacto: ContactoSede): Promise<ContactoSede> => {
    const response = await api.put(`/api/faregas/config/sedes/${encodeURIComponent(sedeKey)}/contacto`, contacto);
    return { telefono: response.sede?.telefono || '', correo: response.sede?.correo || '' };
  },

  /**
   * Listado paginado de sedes. La búsqueda es por nombre de sede (obligatoria) y
   * también acepta código y empresa.
   *
   * La paginación es REAL en el backend: LIMIT/OFFSET + COUNT con los mismos
   * filtros, así que `total` es el del resultado filtrado y no el de la página.
   * El endpoint sigue devolviendo además el arreglo `sedes` en la raíz, para no
   * romper a cualquier consumidor que aún lo espere.
   */
  obtenerSedes: async (
    filtros: { buscar?: string; page?: number; pageSize?: number } = {}
  ): Promise<{ items: Sede[]; total: number; page: number; limit: number; totalPages: number }> => {
    const params = new URLSearchParams();
    if (filtros.buscar?.trim()) params.set('buscar', filtros.buscar.trim());
    if (filtros.page) params.set('page', String(filtros.page));
    if (filtros.pageSize) params.set('pageSize', String(filtros.pageSize));
    const query = params.toString();
    const response = await api.get(`/api/faregas/config/sedes${query ? `?${query}` : ''}`);
    const items: Sede[] = response.items || response.sedes || [];
    const limit = Number(response.limit || filtros.pageSize || 10);
    const total = Number(response.total ?? items.length);
    return {
      items,
      total,
      page: Number(response.page || filtros.page || 1),
      limit,
      totalPages: Number(response.totalPages ?? (total > 0 ? Math.ceil(total / limit) : 0))
    };
  },

  /**
   * Todas las sedes del filtro, sin paginar. La exportación a Excel debe
   * escribir el resultado completo (31 sin filtro, 18 con un filtro que
   * devuelva 18) y no sólo las 10 de la página visible.
   */
  obtenerSedesTodos: async (filtros: { buscar?: string } = {}): Promise<Sede[]> => {
    const params = new URLSearchParams({ todos: '1' });
    if (filtros.buscar?.trim()) params.set('buscar', filtros.buscar.trim());
    const response = await api.get(`/api/faregas/config/sedes?${params.toString()}`);
    return response.items || response.sedes || [];
  },

  crearSede: async (sede: Partial<Sede>): Promise<void> => {
    const response = await api.post('/api/faregas/config/sedes', sede);
    return response;
  },

  editarSede: async (key: string, sede: Partial<Sede>): Promise<void> => {
    const response = await api.put(`/api/faregas/config/sedes/${key}`, sede);
    return response;
  },

  cambiarEstadoSede: async (key: string, activo: boolean): Promise<void> => {
    const response = await api.put(`/api/faregas/config/sedes/${key}/estado`, { activo });
    return response;
  },

  obtenerCategorias: async (soloActivas = false): Promise<CategoriaServicio[]> => {
    const response = await api.get(`/api/faregas/config/categorias${soloActivas ? '?activas=true' : ''}`);
    return response.categorias || [];
  },

  crearCategoria: async (categoria: Partial<CategoriaServicio>): Promise<void> => {
    return api.post('/api/faregas/config/categorias', categoria);
  },

  editarCategoria: async (id: number, categoria: Partial<CategoriaServicio>): Promise<void> => {
    return api.put(`/api/faregas/config/categorias/${id}`, categoria);
  },

  obtenerImpactoCategoria: async (id: number): Promise<ImpactoCategoria> => {
    const response = await api.get(`/api/faregas/config/categorias/${id}/impacto`);
    return response.impacto;
  },

  eliminarCategoria: async (id: number, opciones: { confirmarTodo?: boolean } = {}): Promise<{
    productosDesvinculados: number;
    serviciosEliminados: number;
    tarifasEliminadas: number;
    reglasEliminadas: number;
    operacionesEliminadas: number;
    certificadosEliminados: number;
    facturacionesEliminadas: number;
    comprobantesLocalesEliminados: number;
    ambiente: string;
  }> => {
    return api.delete(`/api/faregas/config/categorias/${id}`, { confirmarTodo: Boolean(opciones.confirmarTodo) });
  },

  cambiarEstadoCategoria: async (id: number, activo: boolean): Promise<void> => {
    return api.put(`/api/faregas/config/categorias/${id}/estado`, { activo });
  },

  // Servicios
  getServicios: async (): Promise<ServicioConfiguracionFaregas[]> => {
    const response = await api.get('/api/faregas/config/servicios');
    return response.servicios || response;
  },

  crearServicio: async (servicio: Partial<ServicioConfiguracionFaregas>): Promise<number> => {
    const response = await api.post('/api/faregas/config/servicios', servicio);
    return response.servicio_id;
  },

  editarServicio: async (id: number, servicio: Partial<ServicioConfiguracionFaregas>): Promise<void> => {
    const response = await api.put(`/api/faregas/config/servicios/${id}`, servicio);
    return response;
  },

  cambiarEstadoServicio: async (id: number, activo: boolean): Promise<void> => {
    const response = await api.put(`/api/faregas/config/servicios/${id}/estado`, { activo });
    return response;
  },

  asignarFormato: async (id: number, formatoId: number): Promise<void> => {
    return api.put(`/api/faregas/config/servicios/${id}/formato`, { formato_id: formatoId });
  },

  crearVarianteFormato: async (id: number, formatoPadreId?: number): Promise<import('./faregas-formatos.api').Formato> => {
    const response = await api.post(`/api/faregas/config/servicios/${id}/formato/variante`, {
      formato_padre_id: formatoPadreId ?? null
    });
    return response.formato;
  },

  obtenerSedesPorServicio: async (): Promise<Record<number, SedeTarifaAsignada[]>> => {
    const response = await api.get('/api/faregas/config/servicios/sedes');
    return response.sedesPorServicio || {};
  }
};

export interface SedeTarifaAsignada {
  key: string;
  nombre: string;
  tarifa_id: number;
  precio: number;
  producto_facturacion_id: number | null;
  activo: boolean;
}
