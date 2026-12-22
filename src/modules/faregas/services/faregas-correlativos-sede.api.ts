import { faregasFetchWithStatus as fetchWithToken } from './faregas-http-client';

/**
 * CORRELATIVOS DG DE CERTIFICADO POR SEDE Y TIPO.
 *
 * Cada recepción pertenece a una sede y a un código DG del catálogo. Los rangos anteriores, sin tipo,
 * figuran con la serie MIXTO. No confundir con los correlativos tributarios de facturas y boletas, que
 * viven en otro módulo y aquí no se tocan.
 */

export const MIXTO = 'MIXTO';

/** Tope del servidor para una descarga. */
export const LIMITE_EXPORTACION = 5000;

export type Nivel = 'VERDE' | 'AMBAR' | 'ROJO';
export type Recurso = 'CORRELATIVO' | 'HOJA' | 'STICKER';
export type EstadoRecepcion = 'VIGENTE' | 'ACTIVO' | 'AGOTADO' | 'CERRADO' | 'ANULADO';
export type TipoAjuste = 'AJUSTE' | 'PERDIDA' | 'DETERIORO' | 'INUTILIZACION';
export type TipoMovimiento = TipoAjuste | 'RECEPCION' | 'SALDO_INICIAL' | 'CONSUMO' | 'ANULACION' | 'CIERRE' | 'COMPENSACION';

export interface TipoCorrelativo {
  clave: string;
  codigo: string;
  nombre: string;
  /** Sin ancho, el tipo todavía no puede numerarse. */
  ancho: number | null;
  activo: boolean;
  hojasPorCertificado: number | null;
  stickersPorCertificado: number | null;
  hojasObligatorio: boolean;
  stickersObligatorio: boolean;
}

export interface CatalogoCorrelativos {
  /** false mientras no se haya ejecutado la migración de base de datos. */
  instalado: boolean;
  sedes: { key: string; nombre: string }[];
  tipos: TipoCorrelativo[];
  umbralBajo: number;
  permisos: Record<'ajustar' | 'compensar' | 'cerrar' | 'activar' | 'configurar', boolean>;
  /** Almacén central (migración 020). Sin `ver`, la sección no se muestra. */
  central?: Record<'instalado' | 'ver' | 'recibir' | 'distribuir', boolean>;
}

/** Lo que el Almacén central puede entregar hoy de un código DG. */
export interface DisponibleCentral {
  serie: string;
  tipoCertificado: string;
  nombre: string;
  /** El tipo está activo y tiene numeración configurada. */
  recibe: boolean;
  central: Record<Recurso, number>;
  /** Números que siguen en el Almacén central. */
  tramos: { desde: number; hasta: number; cantidad: number }[];
}

/** Saldos de un código DG en el Almacén central y en las sedes del usuario. */
export interface SerieCentral extends DisponibleCentral {
  sedes: { plantaKey: string; sede: string; saldos: Record<Recurso, number> }[];
}

export interface MovimientoCentral {
  id: number;
  solicitud: string;
  registradoEn: string;
  serie: string;
  tipoNombre: string;
  recurso: Recurso;
  tipo: 'RECEPCION' | 'DISTRIBUCION' | 'ANULACION' | 'DEVOLUCION';
  entrada: number;
  salida: number;
  saldoAnterior: number;
  saldoPosterior: number;
  numeroDesde: number | null;
  numeroHasta: number | null;
  destino: string | null;
  documento: string | null;
  observacion: string | null;
  usuario: string;
  anulado: boolean;
}

/** Correlativos, hojas y stickers son independientes: se envía solo lo que se mueve. */
export interface DatosCentral {
  tipoCertificado: string;
  rangoInicio?: number;
  rangoFin?: number;
  hojas: number | null;
  stickers: number | null;
  /** Solo al entregar a una sede y opcional: la recepción general se identifica por su movimiento, fecha y usuario. */
  documento?: string;
  observacion: string;
  idempotencia: string;
}

export interface RecursoFisico {
  configurado: boolean;
  porCertificado: number | null;
  obligatorio: boolean;
  recibido: boolean;
  recibidas: number;
  saldo: number;
  reservados: number;
  disponibles: number;
  consumidos: number;
}

export interface SerieDisponible {
  serie: string;
  tipoCertificado: string | null;
  nombre: string;
  numeracionConfigurada: boolean;
  enUso: boolean;
  rangosVigentes: number;
  tieneRecepciones: boolean;
  ultimaRecepcion: string | null;
  recibidos: number;
  disponibles: number;
  reservados: number;
  pendientes: number;
  consumidos: number;
  /** Nunca llegaron a un certificado. */
  inutilizados: number;
  /** Se emitieron y después los sustituyó otro número. Siguen contando como consumidos. */
  reemplazados: number;
  reemplazadosPorRectificacion: number;
  reemplazadosPorDuplicado: number;
  /** null = nunca se recibió un rango de este tipo. */
  nivel: Nivel | null;
  hojas: RecursoFisico;
  stickers: RecursoFisico;
}

export interface DisponibilidadSede {
  plantaKey: string;
  sede: string;
  modo: 'HISTORICO' | 'POR_TIPO';
  series: SerieDisponible[];
}

export interface Recepcion {
  id: number;
  plantaKey: string;
  sede: string;
  serie: string;
  tipoNombre: string | null;
  rangoInicio: number;
  rangoFin: number;
  numeroActual: number;
  cantidad: number;
  restantes: number;
  inutilizados: number;
  estado: EstadoRecepcion;
  fechaRecepcion: string | null;
  responsable: string | null;
  hojas: number | null;
  stickers: number | null;
  documento: string | null;
  observacion: string | null;
  usuarioRegistro: string | null;
  registradoEn: string;
  cerradoEn: string | null;
  archivadoEn: string | null;
  archivadoPor: string | null;
  archivadoMotivo: string | null;
  anuladoMotivo: string | null;
  anuladoPor: string | null;
}

/** Qué admite el botón Eliminar: anular si no hay uso comprobable, cerrar el saldo si ya se usó, archivar si terminó, o nada. */
export interface EvaluacionEliminacion {
  accion: 'ANULAR' | 'CERRAR' | 'ARCHIVAR' | null;
  permitido: boolean;
  mensaje?: string;
  entregados: number;
  inutilizados: number;
  restantes: number;
  reservados: number;
  /** El rango es el que usa hoy una sede sin activar. */
  dejaSinNumeros?: boolean;
  /** Terminó de usarse: puede ocultarse del listado conservando todo su registro. */
  archivable?: boolean;
  /** El contador indica uso, pero ningún registro lo respalda: anularlo exige declararlo. */
  requiereDeclaracion?: boolean;
  /** La sede no tiene otro rango que entregue números. */
  sedeSinNumeros?: boolean;
  evidencia?: Record<'certificados' | 'certificadosOtrasSedes' | 'consumos' | 'inutilizados' | 'reemplazos' | 'regularizaciones', number>;
}

export type OrigenMovimiento = 'EMISION' | 'RECTIFICACION' | 'DUPLICADO' | 'INUTILIZACION' | 'AJUSTE';

export interface Movimiento {
  id: number;
  registradoEn: string;
  plantaKey: string;
  sede: string;
  serie: string;
  tipoNombre: string | null;
  recurso: Recurso;
  tipo: TipoMovimiento;
  entrada: number;
  salida: number;
  saldoAnterior: number;
  saldoPosterior: number;
  numeroDesde: number | null;
  numeroHasta: number | null;
  certificadoId: number | null;
  /** El número que entregó este movimiento, aunque después se haya reemplazado. */
  numeroCertificado: string | null;
  origen: OrigenMovimiento | null;
  numeroAnterior: string | null;
  numeroNuevo: string | null;
  reemplazadoPor: string | null;
  documento: string | null;
  motivo: string | null;
  usuario: string;
  responsable: string | null;
  compensado: boolean;
  /** Hojas o stickers sueltos recibidos del Almacén central, que pueden volver a él. */
  devolvible?: boolean;
}

export interface ReservaCorrelativo {
  id: number;
  certificadoId: number;
  plantaKey: string;
  sede: string;
  serie: string;
  estado: 'ACTIVA' | 'PENDIENTE';
  creadaEn: string;
  duplicadoId: number | null;
  borradorVencido: boolean;
  cobrada: boolean;
}

/** Un certificado anulado por reemplazo y el número que lo sustituyó. */
export interface ReemplazoCertificado {
  id: number;
  registradoEn: string;
  sede: string;
  codigoDg: string;
  tipoNombre: string;
  /** De dónde salió el número nuevo: el código DG o MIXTO. */
  serie: string;
  numeroAnterior: string;
  numeroNuevo: string;
  origen: 'RECTIFICACION' | 'DUPLICADO';
  motivo: string;
  usuario: string;
}

/** Hojas o stickers usados por un reemplazo que no se descontaron de ningún saldo. */
export interface MaterialPendiente {
  id: number;
  registradoEn: string;
  sede: string;
  serie: string;
  recurso: 'HOJA' | 'STICKER';
  /** null = el tipo no tiene configurada la cantidad. */
  cantidadPrevista: number | null;
  causa: 'SEDE_SIN_CONTROL' | 'SALDO_INSUFICIENTE';
  usuario: string;
  origen: 'RECTIFICACION' | 'DUPLICADO';
  numeroAnterior: string;
  numeroNuevo: string;
  rangoInicio: number;
  rangoFin: number;
  cantidadReal: number | null;
  descontado: boolean;
  conciliadoEn: string | null;
  conciliadoPor: string | null;
  conciliadoMotivo: string | null;
}

export interface EventoCorrelativo {
  id: number;
  registradoEn: string;
  evento: string;
  mensaje: string | null;
  usuario: string | null;
  sede: string | null;
}

export interface SituacionNumero {
  numero: string;
  certificadoId: number;
  situacion: 'VIGENTE' | 'ANULADO' | 'ANULADO_POR_REEMPLAZO';
  numeroVigente: string | null;
  mensaje: string;
}

export interface Pagina<T> { total: number; pagina: number; limite: number; filas: T[] }

export interface FiltrosCorrelativos {
  plantaKey?: string;
  serie?: string;
  estado?: string;
  movimiento?: string;
  /** Un origen, o REEMPLAZO para rectificaciones y duplicados a la vez. */
  origen?: string;
  recurso?: string;
  desde?: string;
  hasta?: string;
  pagina?: number;
  limite?: number;
}

export interface CupoCorrelativo {
  controlado: boolean;
  serie?: string;
  reserva?: 'ACTIVA' | 'PENDIENTE' | 'CONSUMIDA' | null;
  disponibles?: number;
  nivel?: Nivel;
  faltantes?: Recurso[];
}

const BASE = '/certificados/correlativos-sede';

const consulta = (filtros: FiltrosCorrelativos) => {
  const q = new URLSearchParams();
  for (const [clave, valor] of Object.entries(filtros)) if (valor) q.set(clave, String(valor));
  const texto = q.toString();
  return texto ? `?${texto}` : '';
};
const leer = async <T>(ruta: string): Promise<T> => (await fetchWithToken(ruta)).data;
const enviar = async <T>(ruta: string, method: 'POST' | 'PUT' | 'PATCH', cuerpo: unknown): Promise<T> =>
  (await fetchWithToken(ruta, { method, body: JSON.stringify(cuerpo) })).data;

export const faregasCorrelativosSedeApi = {
  almacenCentral: () => leer<SerieCentral[]>(`${BASE}/almacen-central`),
  movimientosCentral: (filtros: FiltrosCorrelativos) => leer<Pagina<MovimientoCentral>>(`${BASE}/almacen-central/movimientos${consulta(filtros)}`),
  recibirEnCentral: (datos: DatosCentral) => enviar<unknown>(`${BASE}/almacen-central/recepciones`, 'POST', datos),
  distribuirDesdeCentral: (datos: DatosCentral & { plantaKey: string }) => enviar<unknown>(`${BASE}/almacen-central/distribuciones`, 'POST', datos),
  anularRecepcionCentral: (solicitud: string, motivo: string) =>
    enviar<unknown>(`${BASE}/almacen-central/recepciones/${solicitud}/anular`, 'POST', { motivo, idempotencia: crypto.randomUUID() }),
  catalogo: () => leer<CatalogoCorrelativos>(`${BASE}/catalogo`),
  disponibilidad: (filtros: FiltrosCorrelativos) => leer<DisponibilidadSede[]>(`${BASE}/disponibilidad${consulta(filtros)}`),
  recepciones: (filtros: FiltrosCorrelativos) => leer<Pagina<Recepcion>>(`${BASE}/recepciones${consulta(filtros)}`),
  movimientos: (filtros: FiltrosCorrelativos) => leer<Pagina<Movimiento>>(`${BASE}/movimientos${consulta(filtros)}`),
  reservas: (filtros: FiltrosCorrelativos) => leer<ReservaCorrelativo[]>(`${BASE}/reservas${consulta(filtros)}`),
  reemplazos: (filtros: FiltrosCorrelativos) => leer<Pagina<ReemplazoCertificado>>(`${BASE}/reemplazos${consulta(filtros)}`),
  materiales: (filtros: FiltrosCorrelativos) => leer<Pagina<MaterialPendiente>>(`${BASE}/materiales${consulta(filtros)}`),
  conciliarMaterial: (id: number, datos: { cantidad: number; descontar: boolean; motivo: string }) =>
    enviar<unknown>(`${BASE}/materiales/${id}/conciliar`, 'POST', datos),
  eventos: (filtros: FiltrosCorrelativos) => leer<Pagina<EventoCorrelativo>>(`${BASE}/eventos${consulta(filtros)}`),
  /** Dice si un número de certificado sigue vigente o cuál lo reemplazó. */
  consultarNumero: (numero: string) => leer<SituacionNumero>(`/certificados/numeros/${encodeURIComponent(numero)}`),
  cupo: (borradorId: number) => leer<CupoCorrelativo>(`/certificados/borradores/${borradorId}/cupo-correlativo`),

  centralDisponible: () => leer<DisponibleCentral[]>(`${BASE}/central-disponible`),
  /** Recibe en una sede. El servidor descuenta lo mismo del Almacén central en la misma operación. */
  recibir: (datos: DatosCentral & { plantaKey: string }) => enviar<{ id: number; atendidas: number; activada?: boolean }>(BASE, 'POST', datos),
  editar: (id: number, datos: {
    rangoInicio?: number; rangoFin?: number; fechaRecepcion?: string; documento?: string; observacion?: string;
  }) => enviar<unknown>(`${BASE}/${id}`, 'PATCH', datos),
  cerrar: (id: number, motivo: string) => enviar<unknown>(`${BASE}/${id}/cerrar`, 'PATCH', { motivo }),
  evaluarEliminacion: (id: number) => leer<EvaluacionEliminacion>(`${BASE}/${id}/eliminacion`),
  anular: (id: number, motivo: string, confirmaciones: { confirmaSinNumeros?: boolean; confirmaSinUso?: boolean } = {}) =>
    enviar<unknown>(`${BASE}/${id}/anular`, 'POST', { motivo, ...confirmaciones }),
  archivar: (id: number, motivo: string) => enviar<unknown>(`${BASE}/${id}/archivar`, 'POST', { motivo }),
  regularizar: (id: number, datos: {
    motivo: string; fechaRecepcion: string; responsable: string; documento: string;
    tramos: { tipoCertificado: string; rangoInicio: number; rangoFin: number }[];
  }) => enviar<unknown>(`${BASE}/${id}/regularizar`, 'POST', datos),

  ajustar: (datos: {
    plantaKey: string; serie: string; recurso: Recurso; tipo: TipoAjuste; sentido?: 'SALIDA'; cantidad?: number;
    numeroDesde?: number; numeroHasta?: number; motivo: string; documento: string; idempotencia: string; aceptarReservasAfectadas?: boolean;
  }) => enviar<{ id: number; degradadas: number }>(`${BASE}/ajustes`, 'POST', datos),
  compensar: (id: number, motivo: string) => enviar<unknown>(`${BASE}/movimientos/${id}/compensar`, 'POST', { motivo }),

  configurarTipo: (tipo: string, datos: {
    hojasPorCertificado: number | null; stickersPorCertificado: number | null; hojasObligatorio: boolean; stickersObligatorio: boolean;
  }) => enviar<unknown>(`${BASE}/tipos/${encodeURIComponent(tipo)}/configuracion`, 'PUT', datos),
  activarSede: (plantaKey: string, motivo: string) =>
    enviar<{ reservas: number; pendientes: number }>(`${BASE}/sedes/${encodeURIComponent(plantaKey)}/activar`, 'POST', { motivo }),
  desactivarSede: (plantaKey: string, motivo: string) =>
    enviar<unknown>(`${BASE}/sedes/${encodeURIComponent(plantaKey)}/desactivar`, 'POST', { motivo }),
};
