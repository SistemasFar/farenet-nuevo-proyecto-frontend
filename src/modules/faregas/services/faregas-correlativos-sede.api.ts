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
export type TipoMovimiento = TipoAjuste | 'RECEPCION' | 'SALDO_INICIAL' | 'CONSUMO' | 'ANULACION' | 'CIERRE' | 'COMPENSACION' | 'RECTIFICACION';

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
  /** Rectificación de correlativos (migración 022). Sin `permitido`, la sección no se muestra. */
  rectificacion?: Record<'instalado' | 'permitido', boolean>;
  /** Ciclos de numeración (migración 023). `reiniciar` = el usuario tiene el permiso de reinicio. */
  ciclos?: Record<'instalado' | 'reiniciar', boolean>;
}

export interface ResumenReinicio {
  todos: boolean;
  tipos: {
    serie: string; etiqueta: string; ciclo: number; cicloNuevo: number; rangosActivos: number; disponibles: number; enCentral: number; enSedes: number;
    utilizados: number; reservados: number; hojas: number; stickers: number; sedes: string[];
  }[];
  rangosSinTipo: { sede: string; desde: number; hasta: number }[];
  hojas: number;
  stickers: number;
  bloqueos: { codigo: string; serie: string | null; total: number; mensaje: string }[];
  permitido: boolean;
  huella: string;
}
export interface ResultadoReinicio { id: number; series: string[] }
export interface CiclosCorrelativos {
  ciclos: { serie: string; numero: number; estado: 'ACTIVO' | 'CERRADO'; abiertoPor: string; abiertoEn: string; cerradoPor: string | null; cerradoEn: string | null; reinicioId: number | null; certificados: number }[];
  reinicios: { id: number; series: string[]; motivo: string; usuario: string; registradoEn: string }[];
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
  /** Ingresado por el proveedor y no anulado. Siempre es lo distribuido más el stock. */
  ingresos: Record<Recurso, number>;
  /** Distribuido a todas las sedes, sin contar lo devuelto. */
  distribuidos: Record<Recurso, number>;
  sedes: { plantaKey: string; sede: string; saldos: Record<Recurso, number> }[];
}

export interface MovimientoCentral {
  id: number;
  solicitud: string;
  registradoEn: string;
  serie: string;
  tipoNombre: string;
  recurso: Recurso;
  tipo: 'RECEPCION' | 'DISTRIBUCION' | 'ANULACION' | 'DEVOLUCION' | 'RECTIFICACION' | 'REINICIO';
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

/** Movimientos registrados en una misma operación, uno por recurso. El servidor los relaciona por su solicitud, nunca por fecha o cantidad. */
export interface Operacion<T> {
  operacion: string;
  movimientos: T[];
}

/** Correlativos, hojas y stickers son independientes: se envía solo lo que se mueve. */
export interface DatosCentral {
  tipoCertificado: string;
  rangoInicio?: number;
  rangoFin?: number;
  hojas: number | null;
  stickers: number | null;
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
  /** La recepción vino del Almacén central, o la anulación le devolvió lo que vino de él. */
  conCentral?: boolean;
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

export type DestinoRectificacion = 'MISMAS_SEDES' | 'CENTRAL';
export type ViaDocumento = 'NINGUNA' | 'ANULACION' | 'NOTA_CREDITO' | 'MANUAL';
export type EstadoDocumentoRectificacion = 'PENDIENTE' | 'EN_PROCESO' | 'RESUELTO' | 'ERROR' | 'REQUIERE_INTERVENCION';

export interface DatosRectificacion {
  tipoCertificado: string;
  originalInicio: number;
  originalFin: number;
  nuevoInicio: number;
  nuevoFin: number;
  destino?: DestinoRectificacion;
}

interface RangoNumeros { desde: number; hasta: number }

/** Lo que pasaría al confirmar. `huella` identifica exactamente lo que se revisó: si algo cambia, hay que verlo otra vez. */
export interface VistaRectificacion {
  tipoCertificado: string;
  serie: string;
  original: RangoNumeros & { cantidad: number };
  nuevo: RangoNumeros & { cantidad: number };
  destino: DestinoRectificacion;
  mismaCantidad: boolean;
  tramos: (RangoNumeros & {
    plantaKey: string | null; sede: string; estado: string; consumidos: number; disponibles: number; nuevoDesde: number | null; nuevoHasta: number | null;
  })[];
  totales: Record<'enCentral' | 'enSedes' | 'consumidos' | 'certificados' | 'comprobantes' | 'yaResueltos' | 'porAnular' | 'porNotaCredito' | 'manuales', number>;
  documentos: {
    certificadoId: number; numero: string; sede: string; placa: string | null; estadoCertificado: string; comprobante: string | null;
    estadoComprobante: string | null; fechaComprobante: string | null; importe: number | null; via: ViaDocumento; mensaje: string | null;
  }[];
  impacto: {
    central: Record<'saldo' | 'salida' | 'entrada' | 'distribuidos' | 'saldoFinal', number>;
    sedes: ({ plantaKey: string; sede: string } & Record<'saldo' | 'salida' | 'entrada' | 'saldoFinal' | 'hojas' | 'stickers' | 'reservados' | 'enEspera', number>)[];
  };
  permisosFaltantes: string[];
  huella: string;
}

export interface Rectificacion {
  id: number;
  serie: string;
  tipoCertificado: string;
  original: RangoNumeros;
  nuevo: RangoNumeros;
  destino: DestinoRectificacion;
  motivo: string;
  estado: 'EN_PROCESO' | 'COMPLETADA';
  error: string | null;
  usuario: string;
  creadaEn: string;
  completadaPor: string | null;
  completadaEn: string | null;
}
export type RectificacionResumen = Rectificacion & { documentos: number; resueltos: number; sedes: string };

export type ProgresoRectificacion = Record<'total' | 'resueltos' | 'pendientes' | 'enProceso' | 'errores' | 'intervencion', number>;
export interface DocumentoRectificacion {
  id: number;
  certificadoId: number;
  numero: string;
  sede: string;
  comprobante: string | null;
  via: ViaDocumento;
  estado: EstadoDocumentoRectificacion;
  solicitudId: number | null;
  intentos: number;
  codigo: string | null;
  mensaje: string | null;
  actualizadoEn: string;
  notaCredito: string | null;
}
export interface DetalleRectificacion extends Rectificacion {
  tramos: (RangoNumeros & { plantaKey: string | null; sede: string; consumidos: number; retirados: number; nuevoDesde: number | null; nuevoHasta: number | null })[];
  documentos: DocumentoRectificacion[];
  eventos: { id: number; evento: string; detalle: string | null; numero: string | null; usuario: string; registradoEn: string }[];
  movimientos: (RangoNumeros & { registradoEn: string; lugar: string; tipo: TipoMovimiento | MovimientoCentral['tipo']; entrada: number; salida: number; saldo: number; usuario: string })[];
  progreso: ProgresoRectificacion;
}
export interface AvanceRectificacion {
  estado: Rectificacion['estado'];
  progreso: ProgresoRectificacion;
  procesados: number;
  error?: { codigo: string; mensaje: string } | null;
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
  rectificaciones: () => leer<RectificacionResumen[]>(`${BASE}/rectificaciones`),
  rectificacion: (id: number) => leer<DetalleRectificacion>(`${BASE}/rectificaciones/${id}`),
  vistaPreviaRectificacion: (datos: DatosRectificacion) => enviar<VistaRectificacion>(`${BASE}/rectificaciones/vista-previa`, 'POST', datos),
  rectificar: (datos: DatosRectificacion & { huella: string; motivo: string; confirmacion: true; aceptaManuales: boolean; idempotencia: string }) =>
    enviar<{ id: number; estado: Rectificacion['estado'] }>(`${BASE}/rectificaciones`, 'POST', datos),
  /** Procesa un lote corto y devuelve el avance. Se repite mientras queden pendientes; también retoma lo interrumpido. */
  procesarRectificacion: (id: number, datos: { reintentar?: boolean; documentoId?: number } = {}) =>
    enviar<AvanceRectificacion>(`${BASE}/rectificaciones/${id}/procesar`, 'POST', datos),
  ciclos: () => leer<CiclosCorrelativos>(`${BASE}/ciclos`),
  resumenReinicio: (tipos: string) => leer<ResumenReinicio>(`${BASE}/ciclos/resumen?tipos=${encodeURIComponent(tipos)}`),
  reiniciarCorrelativos: (datos: { tipos: 'TODOS' | string[]; motivo: string; palabra: string; confirmado: true; retirarMaterial: boolean; idempotencia: string; huella: string }) =>
    enviar<ResultadoReinicio>(`${BASE}/ciclos/reinicios`, 'POST', datos),
  almacenCentral: () => leer<SerieCentral[]>(`${BASE}/almacen-central`),
  operacionesCentral: (filtros: FiltrosCorrelativos) => leer<Pagina<Operacion<MovimientoCentral>>>(`${BASE}/almacen-central/operaciones${consulta(filtros)}`),
  /** Un movimiento por fila, para el Kardex. */
  movimientosCentral: (filtros: FiltrosCorrelativos) => leer<Pagina<MovimientoCentral>>(`${BASE}/almacen-central/movimientos${consulta(filtros)}`),
  recibirEnCentral: (datos: DatosCentral) => enviar<unknown>(`${BASE}/almacen-central/recepciones`, 'POST', datos),
  anularRecepcionCentral: (solicitud: string, motivo: string) =>
    enviar<unknown>(`${BASE}/almacen-central/recepciones/${solicitud}/anular`, 'POST', { motivo, idempotencia: crypto.randomUUID() }),
  catalogo: () => leer<CatalogoCorrelativos>(`${BASE}/catalogo`),
  disponibilidad: (filtros: FiltrosCorrelativos) => leer<DisponibilidadSede[]>(`${BASE}/disponibilidad${consulta(filtros)}`),
  recepciones: (filtros: FiltrosCorrelativos) => leer<Pagina<Recepcion>>(`${BASE}/recepciones${consulta(filtros)}`),
  operaciones: (filtros: FiltrosCorrelativos) => leer<Pagina<Operacion<Movimiento>>>(`${BASE}/operaciones${consulta(filtros)}`),
  /** Un movimiento por fila, para exportar el Kardex. */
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
