type NullableText = string | null;
type NullableNumberInput = number | string | null;

export interface CrearClienteFaregasRequest {
  tipoDocumento: string;
  nroDocumento: string;
  nombreRazonSocial: string;
  direccion?: string;
  telefono?: string;
  correo?: string;
}

export interface FaregasSede {
  key: string;
  nombre: string;
  direccion: string;
  telefono: string;
  correo?: string;
  empresa_key: string;
  empresa_nombre?: string;
  activo: boolean;
  total_tarifas?: number;
}

export interface FaregasSerie {
  id: number;
  planta_key: string;
  sede_nombre?: string;
  tipo_comprobante: string;
  serie: string;
  ultimo_numero: number;
  es_predeterminada: boolean;
  autogenerada: boolean;
  contingencia: boolean;
  activo: boolean;
  tipo_documento_referencia?: string;
  serie_pos?: boolean;
  fuente_correlativo?: 'COMPARTIDO_FARENET' | 'FAREGAS';
}

export interface CrearBorradorFaregasRequest {
  tipoCertificadoClave: string;
  clienteId?: string;
  observaciones?: string;
  tarifaCodigo?: string;
  placa?: NullableText;
  categoria?: NullableText;
  tallerNombre?: NullableText;
}

export type PasoBorradorFaregas = 'DATOS_INICIALES' | 'PAGO' | 'VEHICULO' | 'FACTURACION' | 'PREVISUALIZACION' | 'VERIFICACION_EMISION';

export interface ActualizarBorradorFaregasRequest {
  /** fg_certificado.cliente_id es bigint; el id llega como número. */
  clienteId?: string | number | null;
  observaciones?: string;
  tarifaCodigo?: string;
}

export interface PagoFaregasRequest {
  tipo: 'EFECTIVO' | 'TARJETA' | 'BANCO';
  importe: number | string;
  tarjetaKey?: NullableText;
  nroOperacion?: NullableText;
  cuentaCorrienteKey?: NullableText;
  entidadFinancieraKey?: NullableText;
  fechaDeposito?: NullableText;
}

export interface GuardarPagosFaregasRequest {
  soloPreparacion?: boolean;
  importeTotal: number | string;
  tipoComprobante?: 'BOLETA' | 'FACTURA' | string;
  condicionPago: 'CONTADO' | 'CREDITO';
  fechaInicioCredito?: NullableText;
  fechaVencimientoCredito?: NullableText;
  pagos: PagoFaregasRequest[];
  pagosPreparados?: PagoFaregasRequest[];
  pagosConfirmadosIds?: string[];
}

export interface GuardarFacturacionFaregasRequest {
  tipoComprobante: 'BOLETA' | 'FACTURA' | string;
  tipoDocumentoCliente?: 'DNI' | 'RUC' | 'CARNETEXTRANJERIA' | string;
  nroDocumento: string;
  nombreRazonSocial: string;
  direccion: string;
  email?: NullableText;
  telefono?: NullableText;
  condicionPago?: 'CONTADO' | 'CREDITO';
  fechaInicioCredito?: NullableText;
  fechaVencimiento?: NullableText;
  medioPago?: NullableText;
  facturarAlDuenoPrincipal?: boolean;
  cuotas?: Array<{
    numeroCuota: number;
    fechaPago: string;
    importe: number | string;
  }>;
}

export interface CuotaFacturacionFaregas {
  id: number;
  numeroCuota: number;
  fechaPago: string;
  importe: number;
  estado: 'PENDIENTE' | 'PAGADA' | 'ANULADA';
}

export interface FacturacionFaregas {
  id: number;
  certificadoId: number;
  tipoComprobante: 'BOLETA' | 'FACTURA';
  tipoDocumentoCliente: 'DNI' | 'RUC' | 'CARNETEXTRANJERIA';
  nroDocumento: string;
  nombreRazonSocial: string;
  direccion: string;
  email: NullableText;
  telefono: NullableText;
  fechaDocumento?: NullableText;
  sedeNombre?: NullableText;
  sedeDireccion?: NullableText;
  sedeTelefono?: NullableText;
  sedeCorreo?: NullableText;
  codigoDescuento?: NullableText;

  condicionPago: 'CONTADO' | 'CREDITO';
  fechaInicioCredito: NullableText;
  fechaVencimiento: NullableText;
  medioPago: NullableText;
  facturarAlDuenoPrincipal: boolean;
  cuotas: CuotaFacturacionFaregas[];
  baseImponible: number;
  igv: number;
  importeTotal: number;
  estado: 'BORRADOR' | 'PENDIENTE' | 'PENDIENTE_SUNAT' | 'ACEPTADO' | 'RECHAZADO' | 'ERROR' | 'ANULADO';
  serie: NullableText;
  numero: number | null;
  nroComprobante: NullableText;
  proveedor: NullableText;
  plantaKey: NullableText;
  empresaKey: NullableText;
  rucEmisor: NullableText;
  razonSocialEmisor: NullableText;
  entornoFacturador: NullableText;
  codigoUnico: NullableText;
  codigoHash?: NullableText;
  aceptadaSunat: boolean | null;
  sunatDescription: NullableText;
  motivoLimiteDemo?: NullableText;
  esRechazoDefinitivo?: boolean;
  esFalloTemporal?: boolean;
  enlacePdf: NullableText;
  tieneNotaCredito?: boolean;
  enlacePdfFaregas?: NullableText;
  enlaceXml: NullableText;
  enlaceCdr: NullableText;
  intentos: number;
  anulacionEnPlazo?: boolean;
  anulacionHastaMs?: number | null;
}

export interface ResumenTributarioItemFaregas {
  orden: number;
  productoFacturacionId: number | null;
  codigoInterno: string;
  codigoSunat: NullableText;
  descripcion: string;
  unidad: NullableText;
  cantidad: number;
  afectacionIgv: NullableText;
  valorUnitario: number;
  precioUnitario: number;
  descuentoSinIgv: number;
  baseImponible: number;
  igv: number;
  total: number;
}

export interface ResumenTributarioFaregas {
  estado: 'LISTO' | 'INCOMPLETO';
  errores: string[];
  advertencias: string[];
  emisor: {
    empresaKey: NullableText;
    razonSocial: NullableText;
    ruc: NullableText;
    direccion: NullableText;
  };
  sede: {
    key: NullableText;
    nombre: NullableText;
    direccion: NullableText;
    telefono: NullableText;
    correo: NullableText;
  };
  integracion: {
    proveedor: 'NUBEFACT';
    entorno: string;
    habilitada: boolean;
    simulacion: boolean;
    configurada: boolean;
  };
  comprobante: {
    tipo: NullableText;
    serie: NullableText;
    numero: number | null;
    numeroAsignado: boolean;
    fuenteSerie: 'SERIE_DOCUMENTO_BASE' | 'FG_SERIE_COMPROBANTE' | 'SIN_CONFIGURAR';
    codigoSerie?: string | null;
    fechaDocumento: NullableText;
  };
  cliente: {
    tipoDocumento: NullableText;
    numeroDocumento: NullableText;
    nombreRazonSocial: NullableText;
    direccion: NullableText;
    email: NullableText;
    telefono: NullableText;
  };
  vehiculo: {
    placa: NullableText;
    tipo: NullableText;
    marca: NullableText;
    modelo: NullableText;
    motor: NullableText;
  };
  certificado: {
    tipo: NullableText;
    numero: NullableText;
    servicio: NullableText;
  };
  operacion: {
    id: number | null;
  };
  descuento: {
    codigo: NullableText;
    importeOriginal: number;
    importe: number;
    importeFinal: number;
  };
  items: ResumenTributarioItemFaregas[];
  totales: {
    moneda: string;
    precioAntesDescuento: number;
    descuento: number;
    baseImponible: number;
    igv: number;
    total: number;
  };
  pago: {
    condicion: 'CONTADO' | 'CREDITO';
    medio: NullableText;
    fechaVencimiento: NullableText;
  };
}

export interface FacturacionContextoFaregas {
  facturacion: FacturacionFaregas | null;
  integracion: {
    enabled: boolean;
    configured: boolean;
    simulationEnabled?: boolean;
    correlativosV2Enabled?: boolean;
    environment?: string;
    detractionDecision?: string;
  } | null;
  resumenTributario: ResumenTributarioFaregas;
}

export interface NotaElectronicaFaregas {
  id: number;
  tipo: 'CREDITO' | 'DEBITO';
  facturacionId: number;
  motivoCodigo: string;
  sustento: string;
  nroComprobante: NullableText;
  importeTotal: number;
  estado: 'BORRADOR' | 'PENDIENTE' | 'ACEPTADO' | 'RECHAZADO' | 'ERROR' | 'ANULADO';
  enlacePdf: NullableText;
  enlaceXml?: NullableText;
  enlaceCdr?: NullableText;
  sunatDescription?: NullableText;
  aceptadaSunat?: boolean | null;
  intentos?: number;
  fechaEmision?: NullableText;
  usuarioEmisor?: NullableText;
  anulacionEnPlazo?: boolean;
  anulacionHastaMs?: number | null;
}

export interface ContextoNotaCreditoFaregas {
    puedeEmitir: boolean;
  motivos: Array<{
    codigo: '01' | '02' | '03' | '04' | '05' | '06' | '07' | '08' | '09' | '10' | '11' | '12' | '13';
    descripcion: string;
    requiereSolicitud: boolean;
    modificaDescripcion: boolean;
  }>;
  comprobante: {
    id: number;
    tipo: 'BOLETA' | 'FACTURA';
    serie: string;
    numero: number;
    nroComprobante: string;
    fechaEmision: string;
    cliente: {
      tipoDocumentoCodigo: number;
      tipoDocumento: string;
      numeroDocumento: string;
      nombreRazonSocial: string;
      direccion: string;
    };
    monedaCodigo: number;
    moneda: string;
    totales: {
      descuento: number;
      gravada: number;
      inafecta: number;
      exonerada: number;
      igv: number;
      gratuita: number;
      otrosCargos: number;
      total: number;
    };
    enlaces: { pdf: NullableText; xml: NullableText; cdr: NullableText };
  };
  items: Array<{
    indice: number;
    codigo: string;
    descripcion: string;
    unidad: string;
    cantidad: number;
    valorUnitario: number;
    precioUnitario: number;
    descuento: number;
    subtotal: number;
    tipoIgv: number;
    igv: number;
    total: number;
  }>;
  autorizaciones: Array<{
    id: number;
    tipoOperacion: string;
    estado: 'APROBADA' | 'EN_EJECUCION';
    motivo: string;
    observaciones: NullableText;
    usuarioSolicitante: string;
    usuarioDecision: NullableText;
    fechaSolicitud: string;
    fechaDecision: NullableText;
      motivoCodigo: '01' | '02' | null;
    ejecutablePorUsuario: boolean;
  }>;
}

export interface AnulacionElectronicaFaregas {
  id: number;
  tipoDocumento: 'FACTURACION' | 'CREDITO' | 'DEBITO';
  documentoId: number;
  motivo: string;
  estado: 'BORRADOR' | 'PENDIENTE' | 'ACEPTADO' | 'RECHAZADO' | 'ERROR';
  ticketSunat: NullableText;
  sunatDescription: NullableText;
}

export interface VehiculoBorradorFaregasRequest {
  placa?: NullableText;
  categoria?: NullableText;
  clase?: NullableText;
  marca?: NullableText;
  modelo?: NullableText;
  version?: NullableText;
  anioFabricacion?: NullableNumberInput;
  anioModelo?: NullableNumberInput;
  vin?: NullableText;
  serieChasis?: NullableText;
  numeroMotor?: NullableText;
  combustible?: NullableText;
  color?: NullableText;
  carroceria?: NullableText;
  numeroCilindros?: NullableNumberInput;
  cilindrada?: NullableNumberInput;
  numeroEjes?: NullableNumberInput;
  numeroRuedas?: NullableNumberInput;
  numeroAsientos?: NullableNumberInput;
  numeroPasajeros?: NullableNumberInput;
  longitud?: NullableNumberInput;
  ancho?: NullableNumberInput;
  alto?: NullableNumberInput;
  pesoNeto?: NullableNumberInput;
  pesoBruto?: NullableNumberInput;
  cargaUtil?: NullableNumberInput;
  potencia?: NullableText;
  formulaRodante?: NullableText;
}

export interface CrearTitularFaregasRequest {
  clienteId?: string | number | null;
  orden: number;
  tipoDocumento?: NullableText;
  nroDocumento?: NullableText;
  nombreRazonSocial: string;
  direccion?: NullableText;
}

export type ActualizarTitularFaregasRequest = Partial<CrearTitularFaregasRequest>;

export interface VerificacionFaregasRequest {
  codigo: string;
  orden: number;
  descripcion?: NullableText;
  cumple: boolean | null;
  observacion?: NullableText;
}

export interface GuardarGnvFaregasRequest {
  vigenciaHasta?: NullableText;
  modalidad?: NullableText;
  numeroChip?: NullableText;
  observaciones?: NullableText;
  combustiblePosterior?: NullableText;
  pesoNetoPosterior?: NullableNumberInput;
}

export interface GuardarVerificacionesFaregasRequest {
  verificaciones: VerificacionFaregasRequest[];
}

export interface ComponenteGlpFaregasRequest {
  orden: number;
  componente: string;
  marca?: NullableText;
  modelo?: NullableText;
  capacidadLitros?: NullableNumberInput;
  mesFabricacion?: NullableNumberInput;
  anioFabricacion?: NullableNumberInput;
  numeroSerie?: NullableText;
}

export interface GuardarGlpFaregasRequest {
  tallerAutorizadoId?: number | string | null;
  expedienteTecnico?: NullableText;
  vigenciaHasta?: NullableText;
  modalidad?: NullableText;
  combustiblePosterior?: NullableText;
  pesoNetoPosterior?: NullableNumberInput;
  cargaUtilPosterior?: NullableNumberInput;
}

export interface GuardarComponentesGlpFaregasRequest {
  componentes: ComponenteGlpFaregasRequest[];
}

export interface GuardarConformidadFaregasRequest {
  tipoConformidad?: 'MODIFICACION' | 'MONTAJE' | 'FABRICACION' | null;
  tipoTramite?: NullableText;
  caracteristicaRegistrable?: NullableText;
  motivo?: NullableText;
  descripcion?: NullableText;
  usoOriginalVehiculo?: NullableText;
  marcaModificacion?: boolean;
  marcaMontaje?: boolean;
  marcaFabricacion?: boolean;
}

interface UsuarioFaregasBaseRequest {
  username: string;
  perfil_id: string | null;
  estado: boolean | 'true' | 'false';
  user_type?: string;
  tipoDocumentoKey?: NullableText;
  nroDocumento?: NullableText;
  nombres?: NullableText;
  apellidos?: NullableText;
  nombreRazonSocial?: NullableText;
  paisKey?: NullableText;
  departamentoKey?: NullableText;
  provinciaKey?: NullableText;
  distritoKey?: NullableText;
  direccion?: NullableText;
  email?: NullableText;
  telefono?: NullableText;
  personaContacto?: NullableText;
  sedes: string[];
}

export interface MaestroUsuario {
  key: string;
  nombre: string;
}

export interface UsuarioFaregas extends Omit<UsuarioFaregasBaseRequest, 'estado' | 'password' | 'sedes'> {
  estado: boolean;
  tipoDocumentoNombre?: string;
  paisNombre?: string;
  departamentoNombre?: string;
  provinciaNombre?: string;
  distritoNombre?: string;
  sedes: { key: string; nombre: string }[];
}

export interface CrearUsuarioFaregasRequest extends UsuarioFaregasBaseRequest {
  password: string;
  confirmPassword: string;
}

export type ActualizarUsuarioFaregasRequest = UsuarioFaregasBaseRequest;

interface PerfilFaregasBaseRequest {
  nombre: string;
  visible: boolean | 'true' | 'false';
  sedes: string[];
  /**
   * Lista completa de permisos del perfil, incluidas las claves sensibles.
   * El backend valida que el actor tenga MENU_USUARIOS y persiste el diff.
   */
  permisos: string[];
}

export interface CrearPerfilFaregasRequest extends PerfilFaregasBaseRequest {
  clave: string;
}

export type ActualizarPerfilFaregasRequest = PerfilFaregasBaseRequest & { permisosRevocados?: string[] };

export type ModalidadServicioFaregas = 'INICIAL' | 'ANUAL' | null;

export interface TarifaCatalogoFaregas {
  id: number;
  codigo: string;
  precio: number;
  productoFacturacionId: number | null;
  requiereChip: boolean;
  chip: {
    productoInventariableId: number | null;
    codigo: NullableText;
    nombre: NullableText;
    productoFacturacionId: number | null;
    codigoSku: NullableText;
    descripcion: NullableText;
    precio: number | null;
  } | null;
  importeTotal: number;
}

export interface ResumenComercialFaregas {
  precioCertificado: number;
  descuentoCertificado: number;
  certificadoNeto: number;
  requiereChip: boolean;
  productoChipId: number | null;
  precioChip: number;
  importeTotal: number;
}

export interface ServicioCatalogoFaregas {
  id: number;
  codigo: string;
  nombre: string;
  orden: number;
  tipo_flujo: string;
  requiere_certificado: boolean;
  requiere_vehiculo: boolean;
  tipo_certificado_clave: string;
  modalidad: ModalidadServicioFaregas;
  spot?: {
    naturaleza?: 'BIEN' | 'SERVICIO' | null; sujetoDetraccion: boolean | null; codigo: string | null; porcentaje: number | null };
  tarifa: TarifaCatalogoFaregas;
}

export interface CategoriaCatalogoFaregas {
  codigo: string;
  nombre: string;
  orden: number;
  servicios: ServicioCatalogoFaregas[];
}

export interface CatalogoFaregas {
  sede: {
    key: string;
    nombre: string;
  };
  categorias: CategoriaCatalogoFaregas[];
}

export interface GuardarTallerFaregasRequest {
  nombre?: NullableText;
  direccion?: NullableText;
  telefono?: NullableText;
  ciudad?: NullableText;
  representanteLegal?: NullableText;
  numeroAutorizacion?: NullableText;
  observaciones?: NullableText;
  fechaProximaInspeccion?: NullableText;
  valores?: Record<string, string | null>;
}

export interface CampoFormatoDinamicoFaregas {
  key: string;
  label: string;
  grupo: string;
  optionalGroup?: string;
  tipo: 'text' | 'date';
  requerido: boolean;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  patternError?: string;
  inputMode?: 'none' | 'text' | 'decimal' | 'numeric' | 'tel' | 'search' | 'email' | 'url';
  soloDigitos?: boolean;
  valor: string;
}

export interface FormularioFormatoDinamicoFaregas {
  formatoId: number;
  formatoNombre: string;
  versionId: number;
  version: number;
  versionEstado: 'BORRADOR' | 'VIGENTE' | 'INACTIVA';
  motor: 'HTML_DINAMICO' | 'DOCX_DINAMICO';
  campos: CampoFormatoDinamicoFaregas[];
  valores: Record<string, string>;
}
