import { AvisoCertificadoAnulado } from '../../components/AvisoCertificadoAnulado';
import { AvisoNotaCredito } from '../../components/AvisoNotaCredito';
import type { NotaCreditoTotal } from '../../utils/nota-credito-certificado';
import { abrirPdfNotaCreditoNubefact } from '../../services/faregas-comprobante-visor.service';
import { FaregasTitle } from '@/modules/faregas/components/FaregasTypography';
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable react-hooks/set-state-in-effect */
import React, { useState, useEffect } from 'react';
import { maestrosApi } from '@/services/api';
import { faregasCertificadosApi } from '../../services/faregas-certificados.api';
import { faregasClientesApi } from '../../services/faregas-clientes.api';
import { faregasPagosApi } from '../../services/faregas-pagos.api';
import { quitarDescuentoBorrador, type ConsultaDescuentoResult } from '../../services/faregas-descuentos.api';
import Swal from 'sweetalert2';
import type { MaestrosCajaResponse, MaestrosPagoResponse, MaestrosVehiculoResponse } from '@/types/maestros';
import { CheckCircle2, FileText, CreditCard, ArrowLeft, Search, Loader2, Save, Eye, PencilLine, History, Send, FilePenLine } from 'lucide-react';
import { CajaStep } from './components/NuevoCertificado/CajaStep';
import { PagoStep } from './components/NuevoCertificado/PagoStep';
import { actualizarVencimientosCuotas } from '../components/GestorCuotasCredito';
import { VehiculoStep } from './components/NuevoCertificado/VehiculoStep';
import { TallerStep } from './components/NuevoCertificado/TallerStep';
import { CertificateChipSection } from './components/NuevoCertificado/CertificateChipSection';
import type { FormularioFormatoDinamicoFaregas, ResumenComercialFaregas } from '../../types/faregas-api';
import type { TitularState } from './components/NuevoCertificado/TitularesList';
import { documentoTitularValido, obtenerTitularPrincipal } from './titular-principal';
import { FacturacionEmisionStep } from './components/NuevoCertificado/FacturacionEmisionStep';
import { PrevisualizacionCertificadoStep } from './components/NuevoCertificado/PrevisualizacionCertificadoStep';
import { AvisoReemplazos } from '../components/AvisoReemplazos';
import { puedeVerSolicitudes, tienePermisoRectificacion } from '../../utils/faregas-permisos-rectificacion';
import { RectificacionConfirmacionStep } from './components/NuevoCertificado/RectificacionConfirmacionStep';
import { construirPropuestaRectificacion, seleccionarCambiosRectificacion } from './rectificacion-propuesta';
import { obtenerPasoWizard, validarCargaRectificacion } from './rectificacion-inicializacion';
import {
  CAUSA_REEMPLAZO,
  faregasRectificacionesApi,
  type ContextoRectificacion,
  type PrevisualizacionRectificacion,
  type ReemplazoCertificado
} from '../../services/faregas-rectificaciones.api';
import type { TipoCertificadoFaregas } from '../../types/faregas';
import type { FacturacionFaregas, PasoBorradorFaregas } from '../../types/faregas-api';
import { useLocation, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import type { MainLayoutContext } from '../Dashboard/MainLayout';
import { evaluarSpotWizard, resolverCuotasCredito, resolverTipoComprobantePorDocumento, sumarImportesPEN, validarDatosFacturacionCampos, validarDatosInicialesCampos, validarPasoPago, validarFormularioVehiculoVisible, validarFormularioFormatoDinamico } from './faregas-wizard.validation';
import { useErroresPaso, PanelResumenErroresWizard, estructurarErroresPaso } from './faregas-wizard-errores';
import { calcularMedioPago } from './faregas-facturacion.utils';
import { indicePasoVisual, puedeRetrocederWizard } from './faregas-emision';
import { DocumentosEsquelaCerrada, EsquelaDatosIniciales, EsquelaEmisionStep, ResumenComprobanteOriginal, SelectorTipoOperacion, campoWizardDeErrorEmision, describirErrorEmision, type TipoOperacionCertificado } from './EsquelaSteps';
import { PERMISOS_ESQUELA, faregasEsquelaApi, type ResumenEsquela } from '../../services/faregas-esquela.api';
import { manejarNavegacionFormulario, normalizarEnteroCertificado } from './faregas-formulario-operativo';
import { descargarPdfFaregas, descargarPdfNubefact } from '../../services/faregas-comprobante-visor.service';
import { normalizarCombustibleGnvAnual } from './faregas-certificado-campos';
import { ControlAutosave, crearSnapshotAutosave } from './autosave-control';
import { AvisoCupoCorrelativo } from './components/NuevoCertificado/AvisoCupoCorrelativo';
import { ADVERTENCIA_PESO_POSTERIOR, conversionInicial, normalizarCategoriaRecuperada, normalizarCombustibleRecuperado, type ConversionInicial } from './normalizar-recuperacion-vehiculo';
import { pesosGnvSonIguales } from './gnv-conversion';
import { nombreUsuario } from '../../utils/nombres-usuario';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Alert } from '../../components/ui/Alert';





export interface FormCajaState {
  tipoPlaca: string;
  placa: string;
  tallerNombre: string;
  concepto: string;
  categoria: string;
  tipoInspeccion: string;
  tipoCertificado: string;
  modalidadCertificado: string;
  tipo_flujo: string;
  requiere_certificado: boolean;
  servicioCodigo: string;
  tarifaCodigo: string;
  spotNaturaleza?: 'BIEN' | 'SERVICIO' | null;
  spotSujetoDetraccion?: boolean | null;
  spotCodigo?: string | null;
  spotPorcentaje?: number | null;
  tipoAutorizacion: string;
  descuentoObj?: { source_table: string; source_id: string; isCuponidad?: boolean; documentoBusqueda?: string; uuid?: string };
  nrodocumentoreinspeccion?: string;
}

export interface FormPagoState {
  importe: string;
  tarjetaKey: string;
  modalidadTarjeta?: '' | 'DEBITO' | 'CREDITO';
  entidadFinancieraKey: string;
  voucher?: string;
  nroOperacion?: string;
  digitosTarjeta?: string;
  fechaOperacion?: string;
  cuentaCorrienteKey?: string;
  fechaDeposito?: string;
}

export interface PagoAgregado extends FormPagoState {
  id?: number | string;
  tipo: 'EFECTIVO' | 'TARJETA' | 'BANCO';
}

export interface FormVehiculoState {
  clase: string; marca: string; modelo: string; version: string; carroceria: string; marcaCarroceria: string; placaNueva: string;
  anioFabricacion: string; anioModelo: string; vin: string; combustible: string; serieChasis: string; numeroMotor: string; color: string;
  numeroAsientos: string; numeroPasajeros: string; nroPisos: string; longitud: string; ancho: string; alto: string;
  pesoNeto: string; pesoBruto: string; cargaUtil: string; numeroCilindros: string; cilindrada: string;
  numeroRuedas: string; numeroEjes: string; potencia: string;
  nroSerie?: string; nroMotor?: string; nroAsientos?: string; nroPasajeros?: string; altura?: string;
  pesoSeco?: string; nroCilindros?: string; nroRuedas?: string; nroEjes?: string;
  formulaRodante?: string; nroPuertas: string; nroTubosEscape?: string; kilometraje: string; salidasEmergencia?: string;
  fechaEmisionSoat?: string; fechaVencimientoSoat?: string; aseguradora?: string; poliza?: string; useMtcParams?: boolean;
}

export interface FormFacturacionState {
  tipoDocFac: string; tipoDocumentoFac?: string; nroDocFac: string; razonSocialFac: string; nombresFac: string; apellidosFac: string;
  paisFac: string; departamentoFac: string; provinciaFac: string; distritoFac: string; direccionFac: string;
  emailFac: string; telefonoFac: string;
  usarTitularPrincipalFac: boolean;
  condicionPagoFac: 'CONTADO' | 'CREDITO'; fechaInicioCreditoFac: string; fechaVencimientoFac: string; medioPagoFac: string;
  cuotasFac: Array<{ numeroCuota: number; fechaPago: string; importe: string }>;
}

export interface FormVerificacionState {
  tipoInspeccion: string;
  tipoCertificado: string;
  tipoAutorizacion: string;
  linea?: string;
}

const textValue = (value: unknown) => value === null || value === undefined ? '' : String(value);
const mensajeErrorConEstadoHttp = (error: any, fallback: string) => {
  const mensaje = String(error?.message || fallback).trim();
  const status = Number(error?.status);
  return Number.isInteger(status) && status > 0 && !/\bHTTP\s+\d{3}\b/i.test(mensaje)
    ? `${mensaje} (HTTP ${status})`
    : mensaje;
};
const normalizarPlacaWizard = (value: unknown) => textValue(value).trim().toUpperCase();
const fechaLocalIso = (fecha = new Date()) => {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
};

/**
 * Calcula la fecha de vigencia automática: exactamente un año calendario
 * después de la fecha actual en zona horaria America/Lima.
 * Maneja años bisiestos: 29 de febrero → 28 de febrero en año no bisiesto.
 * Retorna cadena YYYY-MM-DD.
 */
const calcularVigenciaHasta = (): string => {
  const hoyPeruStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  const [year, month, day] = hoyPeruStr.split('-').map(Number);
  const anioSiguiente = year + 1;

  let diaFinal = day;
  let mesFinal = month;

  if (month === 2 && day === 29) {
    const esBisiesto = (anioSiguiente % 4 === 0 && anioSiguiente % 100 !== 0) || anioSiguiente % 400 === 0;
    if (!esBisiesto) {
      diaFinal = 28;
    }
  }

  return `${String(anioSiguiente).padStart(4, '0')}-${String(mesFinal).padStart(2, '0')}-${String(diaFinal).padStart(2, '0')}`;
};

export { calcularVigenciaHasta };
const enteroValue = (value: unknown, maximoDigitos: number) =>
  normalizarEnteroCertificado(textValue(value), maximoDigitos);

const mapVehiculoBorrador = (vehiculo: any, conversion: ConversionInicial = null): Partial<FormVehiculoState> => ({
  placaNueva: normalizarPlacaWizard(vehiculo.placa),
  clase: textValue(vehiculo.clase),
  marca: textValue(vehiculo.marca),
  modelo: textValue(vehiculo.modelo),
  version: textValue(vehiculo.version),
  anioFabricacion: enteroValue(vehiculo.anio_fabricacion ?? vehiculo.anioFabricacion, 4),
  anioModelo: enteroValue(vehiculo.anio_modelo ?? vehiculo.anioModelo, 4),
  vin: textValue(vehiculo.vin),
  serieChasis: textValue(vehiculo.serie_chasis ?? vehiculo.serieChasis),
  numeroMotor: textValue(vehiculo.numero_motor ?? vehiculo.numeroMotor),
  combustible: normalizarCombustibleRecuperado(vehiculo.combustible, conversion).valor,
  color: textValue(vehiculo.color),
  carroceria: textValue(vehiculo.carroceria),
  marcaCarroceria: textValue(vehiculo.marca_carroceria ?? vehiculo.marcaCarroceria),
  numeroCilindros: enteroValue(vehiculo.numero_cilindros ?? vehiculo.numeroCilindros, 4),
  cilindrada: enteroValue(vehiculo.cilindrada, 5),
  numeroEjes: enteroValue(vehiculo.numero_ejes ?? vehiculo.numeroEjes, 4),
  numeroRuedas: enteroValue(vehiculo.numero_ruedas ?? vehiculo.numeroRuedas, 4),
  numeroAsientos: enteroValue(vehiculo.numero_asientos ?? vehiculo.numeroAsientos, 4),
  numeroPasajeros: enteroValue(vehiculo.numero_pasajeros ?? vehiculo.numeroPasajeros, 4),
  longitud: textValue(vehiculo.longitud),
  ancho: textValue(vehiculo.ancho),
  alto: textValue(vehiculo.alto),
  pesoNeto: enteroValue(vehiculo.peso_neto ?? vehiculo.pesoNeto, 6),
  pesoBruto: enteroValue(vehiculo.peso_bruto ?? vehiculo.pesoBruto, 6),
  cargaUtil: enteroValue(vehiculo.carga_util ?? vehiculo.cargaUtil, 6),
  potencia: textValue(vehiculo.potencia),
  formulaRodante: textValue(vehiculo.formula_rodante ?? vehiculo.formulaRodante),
  kilometraje: textValue(vehiculo.kilometraje),
  nroPuertas: textValue(vehiculo.nro_puertas ?? vehiculo.nroPuertas),
  nroPisos: textValue(vehiculo.nro_pisos ?? vehiculo.nroPisos),
  salidasEmergencia: textValue(vehiculo.salidas_emergencia ?? vehiculo.salidasEmergencia),
});

const generarIdTemporal = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
};

const mapTitularBorrador = (titular: any): TitularState => ({
  _uuid: generarIdTemporal(),
  titularId: titular.id ? Number(titular.id) : null,
  orden: Number(titular.orden),
  clienteId: titular.cliente_id ? Number(titular.cliente_id) : null,
  tipoDocumento: textValue(titular.tipo_documento ?? titular.tipoDocumento),
  nroDocumento: textValue(titular.nro_documento ?? titular.nroDocumento),
  nombreRazonSocial: textValue(titular.nombre_razon_social ?? titular.nombreRazonSocial),
  direccion: textValue(titular.direccion),
});

const mapVerificacionBorrador = (verificacion: any) => ({
  codigo: textValue(verificacion.codigo),
  orden: Number(verificacion.orden),
  descripcion: textValue(verificacion.descripcion),
  cumple: verificacion.cumple === null || verificacion.cumple === undefined ? null : Boolean(verificacion.cumple),
  observacion: textValue(verificacion.observacion),
});

interface EstadoVehiculoPersistible {
  formCaja: FormCajaState;
  formVehiculo: FormVehiculoState;
  titulares: TitularState[];
  formGlp: any;
  formGnv: any;
  formConformidad: any;
  formatoFormulario: FormularioFormatoDinamicoFaregas | null;
  formatoValores: Record<string, string>;
}

const crearSnapshotVehiculo = (estado: EstadoVehiculoPersistible) => crearSnapshotAutosave({
  tipoCertificado: estado.formCaja.tipoCertificado,
  modalidadCertificado: estado.formCaja.modalidadCertificado,
  categoria: estado.formCaja.categoria,
  placa: normalizarPlacaWizard(estado.formCaja.placa),
  formVehiculo: estado.formVehiculo,
  titulares: estado.titulares,
  formGlp: estado.formGlp,
  formGnv: estado.formGnv,
  formConformidad: estado.formConformidad,
  formatoFormularioId: estado.formatoFormulario?.formatoId ?? null,
  formatoVersionId: estado.formatoFormulario?.versionId ?? null,
  formatoValores: estado.formatoValores,
});

const construirEstadoVehiculoRecuperado = (
  data: any,
  actual: EstadoVehiculoPersistible,
  placaSolicitada: string,
  categoriasDisponibles: Array<{ key: string; nombre: string }> = [],
): EstadoVehiculoPersistible => {
  const conversion = conversionInicial(
    actual.formCaja.tipoCertificado,
    actual.formCaja.modalidadCertificado,
  );
  const placa = normalizarPlacaWizard(data.placa) || placaSolicitada;
  const categoriaRecuperada = normalizarCategoriaRecuperada(data.categoriaKey ?? data.categoria, categoriasDisponibles);
  const categoria = categoriaRecuperada.valor || (categoriaRecuperada.valorOriginal ? '' : actual.formCaja.categoria);
  const titularesRecuperados = Array.isArray(data.titularesFaregas) && data.titularesFaregas.length > 0
    ? data.titularesFaregas.map((titular: any) => mapTitularBorrador({ ...titular, id: null }))
    : actual.titulares;

  let formGlp = actual.formGlp;
  if (data.glpFaregas) {
    const glp = data.glpFaregas;
    formGlp = {
      ...actual.formGlp,
      tallerAutorizadoId: glp.taller_autorizado_id || actual.formGlp.tallerAutorizadoId,
      fechaVigencia: actual.formGlp.fechaVigencia || textValue(glp.vigencia_hasta).slice(0, 10),
      expedienteTecnico: glp.expediente_tecnico || actual.formGlp.expedienteTecnico,
      combustiblePosterior: glp.combustible_posterior || actual.formGlp.combustiblePosterior || '',
      pesoNetoPosterior: glp.peso_neto_posterior == null
        ? actual.formGlp.pesoNetoPosterior ?? ''
        : enteroValue(glp.peso_neto_posterior, 6),
      cargaUtilPosterior: glp.carga_util_posterior == null
        ? actual.formGlp.cargaUtilPosterior ?? ''
        : enteroValue(glp.carga_util_posterior, 6),
      componentes: (glp.componentes || []).map((componente: any) => ({
        orden: Number(componente.orden),
        componente: componente.componente,
        marca: componente.marca || '',
        modelo: componente.modelo || '',
        capacidadLitros: enteroValue(componente.capacidad_litros, 5),
        mesFabricacion: textValue(componente.mes_fabricacion),
        anioFabricacion: enteroValue(componente.anio_fabricacion, 4),
        numeroSerie: componente.numero_serie || '',
      })),
      verificaciones: (glp.verificaciones || []).map(mapVerificacionBorrador),
    };
  }

  let formGnv = actual.formGnv;
  if (data.gnvFaregas) {
    const gnv = data.gnvFaregas;
    formGnv = {
      ...actual.formGnv,
      tallerAutorizadoId: gnv.taller_autorizado_id || actual.formGnv.tallerAutorizadoId,
      fechaVigencia: actual.formGnv.fechaVigencia || textValue(gnv.vigencia_hasta).slice(0, 10),
      expedienteTecnico: gnv.expediente_tecnico || actual.formGnv.expedienteTecnico,
      observaciones: gnv.observaciones || actual.formGnv.observaciones || '',
      combustiblePosterior: gnv.combustible_posterior || actual.formGnv.combustiblePosterior || '',
      pesoNetoPosterior: gnv.peso_neto_posterior == null
        ? actual.formGnv.pesoNetoPosterior ?? ''
        : enteroValue(gnv.peso_neto_posterior, 6),
      componentes: (gnv.componentes || []).map((componente: any) => {
        const capacidad = textValue(componente.capacidad_litros);
        const noAplica = capacidad.trim().toUpperCase() === 'NO APLICA';
        return {
          orden: Number(componente.orden),
          componente: componente.componente,
          marca: componente.marca || '',
          modelo: componente.modelo || '',
          capacidadLitros: noAplica ? 'NO APLICA' : enteroValue(capacidad, 5),
          modoCapacidad: noAplica ? 'NO_APLICA' : 'VALOR',
          mesFabricacion: textValue(componente.mes_fabricacion),
          anioFabricacion: enteroValue(componente.anio_fabricacion, 4),
          numeroSerie: componente.numero_serie || '',
        };
      }),
      cilindros: (gnv.cilindros || []).map((cilindro: any) => ({
        orden: Number(cilindro.orden),
        marca: cilindro.marca || '',
        mesFabricacion: textValue(cilindro.mes_fabricacion),
        anioFabricacion: enteroValue(cilindro.anio_fabricacion, 4),
        numeroSerie: cilindro.numero_serie || '',
        capacidadLitros: enteroValue(cilindro.capacidad_litros, 5),
        pesoVacio: cilindro.peso_vacio || '',
      })),
      verificaciones: (gnv.verificaciones || []).map(mapVerificacionBorrador),
    };
  }

  let formConformidad = actual.formConformidad;
  if (data.conformidadFaregas) {
    const conformidad = data.conformidadFaregas;
    const valor = (nuevo: unknown, previo: unknown) => (
      nuevo !== null && nuevo !== undefined && (typeof nuevo !== 'string' || nuevo.trim() !== '')
        ? nuevo
        : previo
    );
    formConformidad = {
      ...actual.formConformidad,
      tipoConformidad: valor(conformidad.tipo_conformidad, actual.formConformidad.tipoConformidad),
      tipoTramite: valor(conformidad.tipo_tramite, actual.formConformidad.tipoTramite),
      caracteristicaRegistrable: valor(conformidad.caracteristica_registrable, actual.formConformidad.caracteristicaRegistrable),
      motivo: valor(conformidad.motivo, actual.formConformidad.motivo),
      usoOriginalVehiculo: valor(
        conformidad.uso_original_vehiculo === 'MERCANCIAS' ? 'MERCANCÍAS' : conformidad.uso_original_vehiculo,
        actual.formConformidad.usoOriginalVehiculo
      ),
      descripcion: valor(conformidad.descripcion, actual.formConformidad.descripcion),
    };
  }

  const formVehiculo = { ...actual.formVehiculo, ...mapVehiculoBorrador(data, conversion), placaNueva: placa };
  if (conversion === 'GNV' && pesosGnvSonIguales(formVehiculo.pesoNeto, formGnv.pesoNetoPosterior)) {
    formGnv = { ...formGnv, pesoNetoPosterior: '' };
  }

  return {
    ...actual,
    formCaja: { ...actual.formCaja, placa, categoria },
    formVehiculo,
    titulares: titularesRecuperados,
    formGlp,
    formGnv,
    formConformidad,
  };
};

export function NuevoCertificadoView() {
  const location = useLocation();
  return <NuevoCertificadoWizard key={location.pathname} />;
}

function NuevoCertificadoWizard() {
  const navigate = useNavigate();
  const location = useLocation();
  const { plantaKey: plantaSeleccionada, plantaNombre, permisos = [] } = useOutletContext<MainLayoutContext>();
  const { id } = useParams<{ id?: string }>();
  const [certificadoId, setCertificadoId] = useState<number | undefined>(id ? parseInt(id, 10) : undefined);

  const descargarComprobanteOficial = async () => {
    if (!certificadoId) return;
    await descargarPdfNubefact(certificadoId);
  };

  const descargarComprobanteComercialFaregas = async () => {
    if (!certificadoId) return;
    await descargarPdfFaregas(certificadoId);
  };

  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [furthestStepIndex, setFurthestStepIndex] = useState(0);
  const [minimumEditableStepIndex, setMinimumEditableStepIndex] = useState(0);
  const [certificadoEstado, setCertificadoEstado] = useState(id ? 'CARGANDO' : 'BORRADOR');
  const [numeroCertificadoOficial, setNumeroCertificadoOficial] = useState<string | null>(null);
  const modoRectificacion = /\/rectificar\/?$/.test(location.pathname);
  // Certificación por esquela: lo decide el backend por la relación persistida; aquí solo cambia los pasos.
  const [tipoOperacion, setTipoOperacion] = useState<TipoOperacionCertificado>('NORMAL');
  const [esquelaResumen, setEsquelaResumen] = useState<ResumenEsquela | null>(null);
  const modoEsquela = !modoRectificacion && tipoOperacion === 'ESQUELA';
  const indicePaso = React.useCallback((paso?: string) => {
    if (!modoRectificacion) return modoEsquela ? Math.min(indicePasoVisual(paso), 3) : indicePasoVisual(paso);
    const pasoNormalizado = String(paso || '').trim().toUpperCase();
    if (pasoNormalizado === 'DATOS_INICIALES') return 0;
    if (pasoNormalizado === 'VEHICULO') return 1;
    if (pasoNormalizado === 'PREVISUALIZACION') return 2;
    return 3;
  }, [modoRectificacion, modoEsquela]);
  const soloLectura = !modoRectificacion
    && (new URLSearchParams(location.search).get('vista') === 'consulta' || certificadoEstado !== 'BORRADOR');
  const [contextoRectificacion, setContextoRectificacion] = useState<ContextoRectificacion | null>(null);
  const [previewRectificacion, setPreviewRectificacion] = useState<PrevisualizacionRectificacion | null>(null);
  const [motivoRectificacion, setMotivoRectificacion] = useState('');
  const [observacionesRectificacion, setObservacionesRectificacion] = useState('');
  const [enviandoRectificacion, setEnviandoRectificacion] = useState(false);
  // Mismos permisos que exige el backend: solicitar requiere aprobación; aplicar directamente, su propio permiso.
  const puedeSolicitarRectificacion = tienePermisoRectificacion(permisos, 'SOLICITAR');
  const puedeRectificarDirectamente = tienePermisoRectificacion(permisos, 'DIRECTA');
  const vieneDeSolicitudes = new URLSearchParams(location.search).get('desde') === 'solicitudes';
  const idempotenciaRectificacionRef = React.useRef<string | null>(null);
  const propuestaInicialRectificacion = React.useRef<{
    certificadoId: number;
    datos: ReturnType<typeof construirPropuestaRectificacion>;
  } | null>(null);
  const [isSavingStep, setIsSavingStep] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [saveError, setSaveError] = useState('');
  const autosaveQueueRef = React.useRef<Promise<void>>(Promise.resolve());
  const autosaveControlRef = React.useRef(new ControlAutosave());
  // Verdadero desde que el servidor confirma que el certificado dejó de ser BORRADOR. Es una referencia para que
  // también la lean los guardados que ya estaban en cola cuando se emitió.
  const borradorCerradoRef = React.useRef(false);
  const sembrarAutosaveTrasCargaRef = React.useRef(Boolean(id));
  // Secciones técnicas que no tienen fila en la base de datos al hidratar
  // (por ejemplo, un borrador de esquela recién creado). No se siembran como
  // persistidas: deben guardarse al avanzar aunque el usuario no las cambie.
  const seccionesSinRegistroRef = React.useRef<Set<string>>(new Set());
  const [maestros, setMaestros] = useState<MaestrosCajaResponse['data'] | null>(null);
  const [maestrosVehiculo, setMaestrosVehiculo] = useState<MaestrosVehiculoResponse['data'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingRegistro, setLoadingRegistro] = useState(Boolean(id));
  const [loadingContextoRectificacion, setLoadingContextoRectificacion] = useState(modoRectificacion && Boolean(id));
  const [errorContextoRectificacion, setErrorContextoRectificacion] = useState('');
  const [error, setError] = useState('');

  const [isConsultado, setIsConsultado] = useState(false);



  const [precioSubtotal, setPrecioSubtotal] = useState<number>(0);
  const [descuento, setDescuento] = useState<number>(0);
  const [descuentoAplicado, setDescuentoAplicado] = useState<ConsultaDescuentoResult | null>(null);
  const [precioTotal, setPrecioTotal] = useState<number>(0);
  const [resumenComercial, setResumenComercial] = useState<ResumenComercialFaregas | null>(null);

  const aplicarResumenComercial = (data: any) => {
    const resumen = data?.resumenComercial as ResumenComercialFaregas | undefined;
    if (resumen) {
      const normalizado: ResumenComercialFaregas = {
        precioCertificado: Number(resumen.precioCertificado || 0),
        descuentoCertificado: Number(resumen.descuentoCertificado || 0),
        certificadoNeto: Number(resumen.certificadoNeto || 0),
        requiereChip: Boolean(resumen.requiereChip),
        productoChipId: resumen.productoChipId ? Number(resumen.productoChipId) : null,
        precioChip: Number(resumen.precioChip || 0),
        importeTotal: Number(resumen.importeTotal || 0),
      };
      setResumenComercial(normalizado);
      setPrecioSubtotal(normalizado.precioCertificado);
      setDescuento(normalizado.descuentoCertificado);
      setPrecioTotal(normalizado.importeTotal);
      return;
    }
    const importe = Number(data?.orden?.importe_total ?? data?.importeTotal ?? 0);
    if (importe > 0) {
      setResumenComercial(null);
      setPrecioSubtotal(importe);
      setDescuento(0);
      setPrecioTotal(importe);
    }
  };

  // Form State (Caja)
  const [formCaja, setFormCaja] = useState<FormCajaState>({
    tipoPlaca: '',
    placa: '',
    tallerNombre: '',
    concepto: '',
    categoria: '',
    tipoInspeccion: '',
    tipoCertificado: '',
    modalidadCertificado: '',
    tipo_flujo: '',
    requiere_certificado: true,
    servicioCodigo: '',
    tipoAutorizacion: '',
    tarifaCodigo: ''
  });
  // La placa de Datos Iniciales es la fuente única del wizard. Este ref
  // permite descartar respuestas asíncronas que llegan después de un cambio.
  const placaActualRef = React.useRef(normalizarPlacaWizard(formCaja.placa));

  // Pago State
  const [maestrosPago, setMaestrosPago] = useState<MaestrosPagoResponse['data'] | null>(null);
  const [pagosAgregados, setPagosAgregados] = useState<PagoAgregado[]>([]);
  const [pagoTab, setPagoTab] = useState<'EFECTIVO' | 'TARJETA' | 'BANCO'>('EFECTIVO');


  // Form State (Pago)
  const [formPago, setFormPago] = useState<FormPagoState>({
    importe: '',
    tarjetaKey: '',
    modalidadTarjeta: '',
    entidadFinancieraKey: '',
    cuentaCorrienteKey: '',
    nroOperacion: '',
    fechaDeposito: fechaLocalIso()
  });

  const [editingPagoIndex, setEditingPagoIndex] = useState<number | null>(null);

  // Form State (Vehículo)
  const [formPropietario, setFormPropietario] = useState<any>({});
  const [formGlp, setFormGlp] = useState<any>({ fechaVigencia: calcularVigenciaHasta() });
  const [formGnv, setFormGnv] = useState<any>({ fechaVigencia: calcularVigenciaHasta() });
  const [formConformidad, setFormConformidad] = useState<any>({});
  const [formatoFormulario, setFormatoFormulario] = useState<FormularioFormatoDinamicoFaregas | null>(null);
  const [formatoValores, setFormatoValores] = useState<Record<string, string>>({});
  const [formatoFormularioLoading, setFormatoFormularioLoading] = useState(false);
  const [formatoFormularioError, setFormatoFormularioError] = useState('');

  const [titulares, setTitulares] = useState<TitularState[]>([]);
  const [catalogoVerificaciones, setCatalogoVerificaciones] = useState<any>({});
  const [isEmitido, setIsEmitido] = useState(false);
  const [notaCreditoTotal, setNotaCreditoTotal] = useState<NotaCreditoTotal | null>(null);
  const [datosAnulacion, setDatosAnulacion] = useState<{ fecha?: string | null; motivo?: string | null; usuario?: string | null }>({});
  const [reemplazos, setReemplazos] = useState<ReemplazoCertificado[]>([]);
  const [vehiculoOrigen, setVehiculoOrigen] = useState<'FARENET' | 'FAREGAS' | 'MIXTO' | 'BORRADOR' | 'MANUAL'>('MANUAL');
  const [advertenciaRecuperacion, setAdvertenciaRecuperacion] = useState('');
  const [expedienteError, setExpedienteError] = useState('');
  const [formVehiculo, setFormVehiculo] = useState<FormVehiculoState>({
    clase: '', marca: '', modelo: '', version: '', carroceria: '', marcaCarroceria: '', placaNueva: '',
    anioFabricacion: '', anioModelo: '', vin: '', combustible: '', serieChasis: '', numeroMotor: '', color: '',
    numeroAsientos: '', numeroPasajeros: '', nroPisos: '', longitud: '', ancho: '', alto: '',
    numeroEjes: '', numeroRuedas: '', numeroCilindros: '', cilindrada: '', pesoNeto: '', cargaUtil: '', pesoBruto: '', potencia: '',
    nroPuertas: '', salidasEmergencia: '', kilometraje: ''
  });

  // Form State (Facturación)
  const [formFacturacion, setFormFacturacion] = useState<FormFacturacionState>({
    tipoDocFac: 'BOLETA', tipoDocumentoFac: 'DNI', nroDocFac: '', razonSocialFac: '', nombresFac: '', apellidosFac: '',
    paisFac: '', departamentoFac: '', provinciaFac: '', distritoFac: '', direccionFac: '',
    emailFac: '', telefonoFac: '', usarTitularPrincipalFac: false,
    condicionPagoFac: 'CONTADO', fechaInicioCreditoFac: fechaLocalIso(), fechaVencimientoFac: '',
    medioPagoFac: '', cuotasFac: []
  });
  const [facturacion, setFacturacion] = useState<FacturacionFaregas | null>(null);
  const tipoItemSpotPago = resumenComercial?.requiereChip ? 'MIXTO' as const : 'SERVICIO' as const;
  const retrocesoBloqueadoPorEmision = !puedeRetrocederWizard(certificadoEstado, facturacion);
  const medioPagoCalculado = React.useMemo(
    () => calcularMedioPago(pagosAgregados),
    [pagosAgregados]
  );
  const cuotasCreditoResueltas = React.useMemo(
    () => resolverCuotasCredito({
      condicionPago: formFacturacion.condicionPagoFac,
      tipoComprobante: formFacturacion.tipoDocFac,
      pagos: pagosAgregados,
      precioTotal,
      fechaVencimientoCredito: formFacturacion.fechaVencimientoFac,
      cuotas: formFacturacion.cuotasFac,
      esCortesia: Boolean(descuentoAplicado?.autorizaGratuidad),
      spotServicio: { naturalezaSpot: formCaja.spotNaturaleza, sujetoDetraccion: formCaja.spotSujetoDetraccion, codigoSpot: formCaja.spotCodigo, porcentajeSpot: formCaja.spotPorcentaje },
      tipoItemSpot: tipoItemSpotPago,
      umbralComercialSpot: maestrosPago?.politicaSpot?.umbralComercial,
    }).map((cuota) => ({ ...cuota, importe: String(cuota.importe) })),
    [formFacturacion.condicionPagoFac, formFacturacion.tipoDocFac, formFacturacion.cuotasFac, formFacturacion.fechaVencimientoFac, pagosAgregados, precioTotal, descuentoAplicado, formCaja.spotNaturaleza, formCaja.spotSujetoDetraccion, formCaja.spotCodigo, formCaja.spotPorcentaje, tipoItemSpotPago, maestrosPago?.politicaSpot?.umbralComercial]
  );

  const onDescuentoChange = React.useCallback((desc: ConsultaDescuentoResult | null) => {
    // Defensa adicional de UI: el backend también rechaza toda combinación
    // CRÉDITO + descuento/cortesía.
    if (desc && formFacturacion.condicionPagoFac === 'CREDITO' && !desc.autorizaGratuidad) return;
    const precioChip = Number(resumenComercial?.precioChip || 0);
    const precioCertificado = desc ? Number(desc.importeFinal) : precioSubtotal;
    const importeTotal = sumarImportesPEN(precioCertificado, precioChip);
    if (!Number.isFinite(importeTotal)) return;

    setPrecioSubtotal(desc?.tarifaOriginal ?? precioSubtotal);
    setDescuento(desc?.importeDescuento ?? 0);
    setPrecioTotal(desc?.autorizaGratuidad ? 0 : importeTotal);
    setDescuentoAplicado(desc);
    setResumenComercial((actual) => actual ? {
      ...actual,
      precioCertificado: desc?.tarifaOriginal ?? precioSubtotal,
      descuentoCertificado: desc?.importeDescuento ?? 0,
      certificadoNeto: desc?.importeFinal ?? precioSubtotal,
      importeTotal: desc?.autorizaGratuidad ? 0 : importeTotal,
    } : actual);

    if (desc?.autorizaGratuidad) {
      setFormFacturacion((prev) => ({ ...prev, condicionPagoFac: 'CONTADO', cuotasFac: [] }));
    }
  }, [formFacturacion.condicionPagoFac, precioSubtotal, resumenComercial?.precioChip]);

  const confirmarCambioACortesia = React.useCallback(async () => {
    if (formFacturacion.condicionPagoFac === 'CREDITO') {
      await Swal.fire({
        icon: 'warning',
        title: 'La cortesía requiere CONTADO',
        text: 'Primero cambie la condición a CONTADO y descarte el plan de cuotas. Después podrá aplicar la cortesía.',
        confirmButtonText: 'Entendido',
        confirmButtonColor: '#07358F',
      });
      return false;
    }
    return true;
  }, [formFacturacion.condicionPagoFac]);

  const titularPrincipal = React.useMemo(
    () => obtenerTitularPrincipal(titulares),
    [titulares]
  );

  const estadoVehiculoActual = React.useMemo<EstadoVehiculoPersistible>(() => ({
    formCaja,
    formVehiculo,
    titulares,
    formGlp,
    formGnv,
    formConformidad,
    formatoFormulario,
    formatoValores,
  }), [formCaja, formVehiculo, titulares, formGlp, formGnv, formConformidad, formatoFormulario, formatoValores]);
  const snapshotVehiculoAutosave = React.useMemo(
    () => crearSnapshotVehiculo(estadoVehiculoActual),
    [estadoVehiculoActual]
  );
  const snapshotPagoAutosave = React.useMemo(() => crearSnapshotAutosave({
    pagosAgregados,
    precioTotal,
    condicionPago: formFacturacion.condicionPagoFac,
    fechaInicioCredito: formFacturacion.fechaInicioCreditoFac,
    fechaVencimiento: formFacturacion.fechaVencimientoFac,
    cuotas: cuotasCreditoResueltas,
  }), [pagosAgregados, precioTotal, formFacturacion.condicionPagoFac, formFacturacion.fechaInicioCreditoFac, formFacturacion.fechaVencimientoFac, cuotasCreditoResueltas]);
  const snapshotFacturacionAutosave = React.useMemo(
    () => crearSnapshotAutosave(formFacturacion),
    [formFacturacion],
  );

  const snapshotsSeccionesVehiculo = (estado: EstadoVehiculoPersistible) => {
    const { componentes: glpComponentes, verificaciones: glpVerificaciones, ...glpCabecera } = estado.formGlp || {};
    const {
      componentes: gnvComponentes,
      verificaciones: gnvVerificaciones,
      cilindros: _gnvCilindros,
      ...gnvCabecera
    } = estado.formGnv || {};
    return ({
      VEHICULO_BASE: crearSnapshotAutosave({
      tipoCertificado: estado.formCaja.tipoCertificado,
      modalidad: estado.formCaja.modalidadCertificado,
      placa: normalizarPlacaWizard(estado.formCaja.placa),
      categoria: estado.formCaja.categoria,
      vehiculo: estado.formVehiculo,
    }),
    TITULARES: crearSnapshotAutosave(estado.titulares),
    GLP_CABECERA: crearSnapshotAutosave({ modalidad: estado.formCaja.modalidadCertificado, ...glpCabecera }),
    GLP_COMPONENTES: crearSnapshotAutosave(glpComponentes || []),
    GLP_VERIFICACIONES: crearSnapshotAutosave(glpVerificaciones || []),
    GNV_CABECERA: crearSnapshotAutosave({ modalidad: estado.formCaja.modalidadCertificado, ...gnvCabecera }),
    GNV_COMPONENTES: crearSnapshotAutosave(gnvComponentes || []),
    GNV_VERIFICACIONES: crearSnapshotAutosave(gnvVerificaciones || []),
    CONFORMIDAD: crearSnapshotAutosave(estado.formConformidad),
    TALLER: crearSnapshotAutosave({
      formularioId: estado.formatoFormulario?.formatoId ?? null,
      versionId: estado.formatoFormulario?.versionId ?? null,
      valores: estado.formatoValores,
    }),
    });
  };

  const sembrarSeccionesVehiculo = (estado: EstadoVehiculoPersistible) => {
    const sinRegistro = seccionesSinRegistroRef.current;
    Object.entries(snapshotsSeccionesVehiculo(estado)).forEach(([bloque, snapshot]) => {
      if (sinRegistro.has(bloque)) return;
      autosaveControlRef.current.sembrar(bloque, snapshot);
    });
    seccionesSinRegistroRef.current = new Set();
  };

  useEffect(() => {
    if (!formFacturacion.usarTitularPrincipalFac || !titularPrincipal) return;

    // Del dueño sólo se toma el nombre. El DNI o RUC, la dirección y el comprobante se escriben en facturación y no se pisan.
    setFormFacturacion((prev) => prev.razonSocialFac === titularPrincipal.nombreRazonSocial
      ? prev
      : { ...prev, razonSocialFac: titularPrincipal.nombreRazonSocial });

    let activo = true;
    const sincronizarContacto = async () => {
      if (!documentoTitularValido(titularPrincipal.tipoDocumento, titularPrincipal.nroDocumento)) return;
      try {
        const response = await faregasClientesApi.autocompletarPersona(
          titularPrincipal.tipoDocumento,
          titularPrincipal.nroDocumento
        );
        const persona = response?.data;
        if (!activo || !persona) return;
        const emailFac = persona.correo || persona.email || '';
        const telefonoFac = persona.telefono || '';
        if (!emailFac && !telefonoFac) return;
        // El contacto histórico sólo sirve si se factura con ese mismo documento.
        setFormFacturacion((prev) => prev.nroDocFac !== titularPrincipal.nroDocumento ? prev : ({
          ...prev,
          emailFac: emailFac || prev.emailFac,
          telefonoFac: telefonoFac || prev.telefonoFac,
        }));
      } catch {
        // Los datos básicos ya quedaron sincronizados; el contacto puede
        // completarse manualmente cuando la consulta no responde.
      }
    };

    void sincronizarContacto();
    return () => {
      activo = false;
    };
  }, [formFacturacion.usarTitularPrincipalFac, titularPrincipal, formCaja.tipoCertificado]);

  const construirPayloadFacturacion = (cuotas = formFacturacion.cuotasFac) => {
    const tipoComprobante = formFacturacion.tipoDocFac || '';
    const condicionPago = tipoComprobante === 'BOLETA' ? 'CONTADO' : formFacturacion.condicionPagoFac;
    return ({
      tipoComprobante,
      tipoDocumentoCliente: formFacturacion.tipoDocumentoFac || (formFacturacion.nroDocFac.length === 11 ? 'RUC' : (tipoComprobante === 'FACTURA' ? 'RUC' : 'DNI')),
      nroDocumento: formFacturacion.nroDocFac,
      nombreRazonSocial: formFacturacion.razonSocialFac,
      direccion: formFacturacion.direccionFac,
      email: formFacturacion.emailFac || null,
      telefono: formFacturacion.telefonoFac || null,
      condicionPago,
      fechaInicioCredito: condicionPago === 'CREDITO' ? formFacturacion.fechaInicioCreditoFac : null,
      fechaVencimiento: condicionPago === 'CREDITO' ? (formFacturacion.fechaVencimientoFac || null) : null,
      medioPago: medioPagoCalculado || null,
      cuotas: condicionPago === 'CREDITO' ? cuotas : [],
      facturarAlDuenoPrincipal: formCaja.tipoCertificado === 'GNV_ANUAL' ? false : formFacturacion.usarTitularPrincipalFac,
    });
  };



  const plantaAnterior = React.useRef(plantaSeleccionada);
  useEffect(() => {
    if (plantaAnterior.current && plantaAnterior.current !== plantaSeleccionada) {
      setFormCaja((actual) => ({
        ...actual,
        servicioCodigo: '',
        tarifaCodigo: '',
        tipoCertificado: '',
        modalidadCertificado: '',
        tipo_flujo: '',
        placa: '',
        tallerNombre: '',
      }));
      setPrecioSubtotal(0);
      setPrecioTotal(0);
    }
    plantaAnterior.current = plantaSeleccionada;
  }, [plantaSeleccionada]);

  const STEPS = React.useMemo(() => {
    if (modoRectificacion) {
      return [
        { id: 'datos_iniciales', label: 'Certificado Original', icon: FileText },
        { id: 'vehiculo', label: formCaja.tipo_flujo === 'TALLER_INSPECCION' ? 'Datos a Rectificar' : 'Vehículo y Datos Técnicos', icon: PencilLine },
        { id: 'previsualizacion', label: 'Previsualización Corregida', icon: Eye },
        { id: 'rectificacion', label: 'Confirmar Rectificación', icon: CheckCircle2 }
      ];
    }
    if (modoEsquela) {
      return [
        { id: 'datos_iniciales', label: 'Datos Iniciales y Esquela', icon: FileText },
        { id: 'vehiculo', label: 'Vehículo y Datos Técnicos', icon: Search },
        { id: 'previsualizacion', label: 'Previsualización', icon: Eye },
        { id: 'emision_esquela', label: 'Emisión del Certificado', icon: CheckCircle2 }
      ];
    }
    return [
      { id: 'datos_iniciales', label: 'Datos Iniciales', icon: FileText },
      { id: 'vehiculo', label: formCaja.tipo_flujo === 'TALLER_INSPECCION' ? 'Datos del Taller' : 'Vehículo y Datos Técnicos', icon: Search },
      { id: 'previsualizacion', label: 'Previsualización del Certificado', icon: Eye },
      { id: 'pago', label: 'Pago', icon: CreditCard },
      { id: 'facturacion', label: 'Facturación y Emisión', icon: CheckCircle2 }
    ];
  }, [formCaja.tipo_flujo, modoRectificacion, modoEsquela]);
  const pasoActual = obtenerPasoWizard(STEPS, currentStepIndex);

  useEffect(() => {
    if (pasoActual) return;
    // Al cambiar desde la consulta emitida (paso 4) a rectificación (pasos
    // 0-3), React puede conservar el estado de la instancia durante un render.
    // Restablecer el índice evita que un paso del flujo anterior gobierne el
    // nuevo wizard mientras se recupera el certificado original.
    setCurrentStepIndex(0);
    setFurthestStepIndex(0);
    setMinimumEditableStepIndex(0);
  }, [modoRectificacion, pasoActual]);

  const persistirPaso = async (idBorrador: number, paso: PasoBorradorFaregas) => {
    await faregasCertificadosApi.actualizarPasoBorrador(idBorrador, paso);
  };



  const mostrarErroresPaso = (errores: string[]) => {
    if (errores.length === 0) return false;
    Swal.fire({
      icon: 'warning',
      title: 'Complete este paso',
      html: `<div style="text-align:left"><ul>${errores.map(error => `<li style="margin-bottom:6px">• ${error}</li>`).join('')}</ul></div>`,
      confirmButtonColor: '#07358F',
    });
    return true;
  };

  /**
   * Bloquea el avance de un paso marcando cada campo que falta. El resumen en
   * Swal se conserva como ayuda, pero la información principal queda en el
   * propio control: borde rojo y mensaje debajo, y el foco va al primer fallo.
   */
  const {
    errores,
    registrar: registrarErrores,
    limpiarCampo: limpiarErrorCampo,
    limpiarTodo: limpiarErroresPaso,
    enfocarPrimerError,
    enfocarCampo,
  } = useErroresPaso();

  const bloquearPaso = (erroresCampo: Record<string, string>, seccionPorDefecto = 'Datos del Certificado') => {
    if (registrarErrores(erroresCampo)) {
      const lista = estructurarErroresPaso(erroresCampo, seccionPorDefecto);
      const total = lista.length;
      Swal.fire({
        icon: 'warning',
        title: `Falta${total > 1 ? 'n' : ''} ${total} dato${total > 1 ? 's' : ''} para continuar`,
        html: `
          <div style="text-align: left; font-size: 13px;">
            <p style="font-weight: 700; color: #991b1b; margin-bottom: 8px;">
              No puedes continuar. Corrige los siguientes campos:
            </p>
            <ol style="padding-left: 20px; margin: 0; line-height: 1.6; color: #1e293b;">
              ${lista.map(item => `<li style="margin-bottom: 4px;"><strong>${item.etiqueta}:</strong> ${item.mensaje}</li>`).join('')}
            </ol>
          </div>
        `,
        confirmButtonColor: '#07358F',
        confirmButtonText: 'Entendido, voy a corregir',
        // El aviso devolvía el foco al botón «Siguiente Paso» y dejaba el campo fuera de la vista.
        returnFocus: false,
        didClose: enfocarPrimerError,
      });
      return true;
    }
    limpiarErroresPaso();
    return false;
  };



  useEffect(() => {
    // Cleanup de notificaciones flotantes (SweetAlert2 toasts) al desmontar la vista
    return () => {
      Swal.close();
    };
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentStepIndex]);

  // Mantiene el espejo técnico de la placa alineado con Datos Iniciales.
  // El paso 2 lee `placaRodaje` directamente, pero este espejo sigue siendo
  // necesario para guardados y compatibilidad con borradores anteriores.
  useEffect(() => {
    const placa = normalizarPlacaWizard(formCaja.placa);
    placaActualRef.current = placa;
    setFormVehiculo((prev) => prev.placaNueva === placa ? prev : { ...prev, placaNueva: placa });
  }, [formCaja.placa]);

  useEffect(() => {
    if (!advertenciaRecuperacion) return;
    const conversion = conversionInicial(formCaja.tipoCertificado, formCaja.modalidadCertificado);
    const combustibleValido = !conversion || Boolean(normalizarCombustibleRecuperado(formVehiculo.combustible, conversion).valor);
    const pesoValido = !advertenciaRecuperacion.includes(ADVERTENCIA_PESO_POSTERIOR) || Boolean(formGnv.pesoNetoPosterior);
    const categoriaValida = Boolean(formCaja.categoria)
      && (maestros?.categorias || []).some((item) => String(item.key) === String(formCaja.categoria));
    const tieneAdvertenciaCombustible = advertenciaRecuperacion.includes('combustible original');
    const tieneAdvertenciaCategoria = advertenciaRecuperacion.includes('categoría recuperada');
    if (pesoValido && (!tieneAdvertenciaCombustible || combustibleValido)
      && (!tieneAdvertenciaCategoria || categoriaValida || !maestros?.categorias?.length)) {
      setAdvertenciaRecuperacion('');
    }
  }, [advertenciaRecuperacion, formVehiculo.combustible, formGnv.pesoNetoPosterior, formCaja.categoria, formCaja.tipoCertificado, formCaja.modalidadCertificado, maestros?.categorias]);

  useEffect(() => {
    const cargarBorrador = async () => {
      if (!certificadoId) return;
      try {
        setLoading(true);
        setLoadingRegistro(true);
        setError('');
        const res = await faregasCertificadosApi.obtenerBorradorCompleto(certificadoId);
        if (!res?.data) {
          throw new Error('El servidor no devolvió los datos del certificado solicitado.');
        }
        if (modoRectificacion) {
          const errorInicializacion = validarCargaRectificacion(res.data);
          if (errorInicializacion) throw new Error(errorInicializacion);
        }
        if (res?.data) {
          seccionesSinRegistroRef.current = new Set();
          // Hidratar estado del borrador
          const esEsquelaCargada = !modoRectificacion && res.data.tipoOperacion === 'CERTIFICACION_ESQUELA';
          const modalidadHeredada = esEsquelaCargada ? res.data.esquela?.servicioOriginal?.modalidad : null;
          const modalidadServicio = modalidadHeredada || res.data.servicio?.modalidad;
          // Un certificado ya emitido se muestra tal como se emitió; solo un borrador editable deja pendiente lo incompatible.
          const conversionCargada = conversionInicial(res.data.tipo?.clave, modalidadServicio);
          const conversion = conversionCargada === 'GNV' && (modoRectificacion || res.data.estado !== 'BORRADOR') ? null : conversionCargada;
          setTipoOperacion(esEsquelaCargada ? 'ESQUELA' : 'NORMAL');
          setEsquelaResumen(esEsquelaCargada ? (res.data.esquela || null) : null);
          borradorCerradoRef.current = Boolean(res.data.estado) && res.data.estado !== 'BORRADOR';
          setCertificadoEstado(res.data.estado || 'BORRADOR');
          setNumeroCertificadoOficial(res.data.numeroCertificado || res.data.numero_certificado || null);
          setIsEmitido(res.data.estado === 'EMITIDO');
          setDatosAnulacion({ fecha: res.data.fechaAnulacion, motivo: res.data.motivoAnulacion, usuario: res.data.usuarioAnulacion });
          setNotaCreditoTotal(res.data.notaCreditoTotal || null);
          setReemplazos(res.data.reemplazos || []);
          if (res.data.tipo?.clave) {
            const categoriaRecuperada = normalizarCategoriaRecuperada(
              res.data.vehiculo?.categoria_key ?? res.data.vehiculo?.categoria,
              maestros?.categorias || [],
            );
            const combustibleRecuperado = normalizarCombustibleRecuperado(
              res.data.vehiculo?.combustible,
              conversion,
            );
            setAdvertenciaRecuperacion([categoriaRecuperada.advertencia, combustibleRecuperado.advertencia].filter(Boolean).join(' '));
            setFormCaja(prev => ({
              ...prev,
              tipoCertificado: res.data.tipo.clave,
              tarifaCodigo: res.data.tarifaCodigo || prev.tarifaCodigo,
              servicioCodigo: res.data.servicio?.codigo || prev.servicioCodigo,
              concepto: res.data.servicio?.nombre || prev.concepto,
              modalidadCertificado: modalidadServicio || prev.modalidadCertificado,
              tipo_flujo: res.data.servicio?.tipoFlujo || prev.tipo_flujo,
              tallerNombre: res.data.formatoDatosSnapshot?.taller?.nombre || prev.tallerNombre,
              categoria: categoriaRecuperada.valor || (categoriaRecuperada.valorOriginal ? '' : prev.categoria),
            }));
          }

          // La placa se recupera aunque el borrador todavía no tenga datos
          // técnicos (marca/clase/modelo/vin). Si el operador ya escribió una
          // placa mientras cargaba, esa placa válida no se reemplaza.
          const placaCargada = normalizarPlacaWizard(res.data.vehiculo?.placa);
          if (placaCargada) {
            setFormCaja(prev => (
              normalizarPlacaWizard(prev.placa)
                ? prev
                : { ...prev, placa: placaCargada }
            ));
          }

          if (res.data.formatoFormulario?.motor === 'HTML_DINAMICO') {
            setFormatoFormulario(res.data.formatoFormulario as FormularioFormatoDinamicoFaregas);
            setFormatoValores(res.data.formatoFormulario.valores || {});
            setFormatoFormularioError('');
          }

          if (res.data.vehiculo) {
            const combustibleRecuperado = normalizarCombustibleRecuperado(
              res.data.vehiculo.combustible,
              conversion,
            );
            const categoriaRecuperada = normalizarCategoriaRecuperada(
              res.data.vehiculo.categoria_key ?? res.data.vehiculo.categoria,
              maestros?.categorias || [],
            );
            setAdvertenciaRecuperacion(
              [categoriaRecuperada.advertencia, combustibleRecuperado.advertencia].filter(Boolean).join(' '),
            );
            setFormVehiculo(prev => {
              const datos = mapVehiculoBorrador(res.data.vehiculo, conversion);
              return {
                ...prev,
                ...datos,
                placaNueva: normalizarPlacaWizard(prev.placaNueva) || datos.placaNueva || '',
              };
            });
            setVehiculoOrigen('BORRADOR');
          }
          const titularesCargados = res.data.titulares
            ? res.data.titulares.map(mapTitularBorrador)
            : [];
          if (res.data.titulares) setTitulares(titularesCargados);

          // Una certificación por esquela no tiene pagos ni comprobante propios (el backend responde 409).
          const pagosDetalle = esEsquelaCargada ? { data: null as any } : await faregasCertificadosApi.obtenerPagos(certificadoId);
          aplicarResumenComercial(pagosDetalle.data);
          setFormFacturacion((prev) => ({
            ...prev,
            condicionPagoFac: pagosDetalle.data?.condicionPago || prev.condicionPagoFac,
            fechaInicioCreditoFac: String(pagosDetalle.data?.fechaInicioCredito || prev.fechaInicioCreditoFac || fechaLocalIso()).slice(0, 10),
            fechaVencimientoFac: String(pagosDetalle.data?.fechaVencimientoCredito || prev.fechaVencimientoFac || '').slice(0, 10),
          }));
          setPagosAgregados([
            ...mapearPagos(pagosDetalle.data?.pagos || []),
            ...(pagosDetalle.data?.pagosPreparados || []).map((pago: Omit<PagoAgregado, 'id'>) => ({
              ...pago, tipo: pago.tipo.toUpperCase() as PagoAgregado['tipo'], importe: Number(pago.importe).toFixed(2),
            })),
          ]);

          try {
            const facturacionRes = esEsquelaCargada ? { data: null as any } : await faregasCertificadosApi.obtenerFacturacion(certificadoId);
            const fac = facturacionRes.data?.facturacion;
            if (fac) {
              setFormFacturacion(prev => {
                const tipoDocumentoFac = fac.tipoDocumentoCliente || (String(fac.nroDocumento || '').length === 11 ? 'RUC' : 'DNI');
                const tipoDocFac = resolverTipoComprobantePorDocumento(tipoDocumentoFac, fac.tipoComprobante);
                return {
                  ...prev,
                  tipoDocFac,
                  tipoDocumentoFac,
                  nroDocFac: fac.nroDocumento || '',
                  razonSocialFac: fac.nombreRazonSocial || '',
                  direccionFac: fac.direccion || '',
                  emailFac: fac.email || '',
                  telefonoFac: fac.telefono || '',
                  usarTitularPrincipalFac: fac.facturarAlDuenoPrincipal === true,
                  condicionPagoFac: tipoDocFac === 'BOLETA' ? 'CONTADO' : (fac.condicionPago || 'CONTADO'),
                  fechaInicioCreditoFac: String(fac.fechaInicioCredito || prev.fechaInicioCreditoFac || fechaLocalIso()).slice(0, 10),
                  fechaVencimientoFac: tipoDocFac === 'BOLETA' ? '' : String(fac.fechaVencimiento || '').slice(0, 10),
                  medioPagoFac: fac.medioPago || '',
                  cuotasFac: tipoDocFac === 'BOLETA' ? [] : (fac.cuotas || []).map((cuota: any) => ({
                    numeroCuota: Number(cuota.numeroCuota),
                    fechaPago: String(cuota.fechaPago || '').slice(0, 10),
                    importe: String(cuota.importe)
                  }))
                };
              });
              setFacturacion(fac);
            }
          } catch (e) {
            console.log('Borrador sin facturacion guardada');
          }

          if (res.data.tipo?.clave === 'GNV_ANUAL') {
            const detalle = await faregasCertificadosApi.obtenerGnv(certificadoId);
            const gnv = detalle.data?.gnv;
            if (!gnv) {
              seccionesSinRegistroRef.current.add('GNV_CABECERA');
              setFormGnv((prev: any) => ({ ...prev, modalidad: modalidadServicio || prev.modalidad || '' }));
            }
            if (!(detalle.data?.componentes || []).length) seccionesSinRegistroRef.current.add('GNV_COMPONENTES');
            if (!(detalle.data?.verificaciones || []).length) seccionesSinRegistroRef.current.add('GNV_VERIFICACIONES');
            if (gnv) {
              setFormCaja(prev => ({ ...prev, modalidadCertificado: modalidadHeredada || gnv.modalidad || prev.modalidadCertificado || '' }));
              setFormGnv((prev: any) => ({
                ...prev,
                tallerAutorizadoId: gnv.taller_autorizado_id || prev.tallerAutorizadoId,
                fechaVigencia: modoRectificacion
                  ? textValue(gnv.vigencia_hasta).slice(0, 10)
                  : prev.fechaVigencia || textValue(gnv.vigencia_hasta).slice(0, 10),
                modalidad: modalidadHeredada || gnv.modalidad || modalidadServicio || '',
                numeroChip: gnv.numero_chip || '',
                observaciones: gnv.observaciones || '',
                // Características después de la conversión (sólo INICIAL).
                combustiblePosterior: gnv.combustible_posterior || '',
                pesoNetoPosterior: enteroValue(gnv.peso_neto_posterior, 6),
                componentes: (detalle.data?.componentes || []).map((componente: any) => {
                  const capRaw = String(componente.capacidad_litros ?? '').trim();
                  const esNoAplica = capRaw.toUpperCase() === 'NO APLICA';
                  return {
                    orden: Number(componente.orden),
                    componente: componente.componente,
                    marca: componente.marca || '',
                    modelo: componente.modelo || '',
                    capacidadLitros: esNoAplica ? 'NO APLICA'
                      : modoRectificacion ? capRaw : (enteroValue(componente.capacidad_litros, 5) || ''),
                    modoCapacidad: esNoAplica ? 'NO_APLICA' : 'VALOR',
                    mesFabricacion: textValue(componente.mes_fabricacion),
                    anioFabricacion: enteroValue(componente.anio_fabricacion, 4),
                    numeroSerie: componente.numero_serie || '',
                  };
                }),
                verificaciones: (detalle.data?.verificaciones || []).map(mapVerificacionBorrador),
              }));
            }
          } else if (res.data.tipo?.clave === 'GLP_ANUAL') {
            const detalle = await faregasCertificadosApi.obtenerGlp(certificadoId);
            const glp = detalle.data?.glp;
            if (!glp || !glp.modalidad) {
              // Sin cabecera GLP (o creada sin modalidad por el guardado de
              // componentes): se fuerza su guardado con la modalidad del servicio.
              seccionesSinRegistroRef.current.add('GLP_CABECERA');
              if (!glp) setFormGlp((prev: any) => ({ ...prev, modalidad: modalidadServicio || prev.modalidad || '' }));
            }
            if (!(detalle.data?.componentes || []).length) seccionesSinRegistroRef.current.add('GLP_COMPONENTES');
            if (!(detalle.data?.verificaciones || []).length) seccionesSinRegistroRef.current.add('GLP_VERIFICACIONES');
            if (glp) {
              setFormCaja(prev => ({ ...prev, modalidadCertificado: modalidadHeredada || glp.modalidad || prev.modalidadCertificado || '' }));
              setFormGlp((prev: any) => ({
                ...prev,
                tallerAutorizadoId: glp.taller_autorizado_id || prev.tallerAutorizadoId,
                fechaVigencia: modoRectificacion
                  ? textValue(glp.vigencia_hasta).slice(0, 10)
                  : prev.fechaVigencia || textValue(glp.vigencia_hasta).slice(0, 10),
                expedienteTecnico: glp.expediente_tecnico || prev.expedienteTecnico,
                modalidad: modalidadHeredada || glp.modalidad || modalidadServicio || '',
                combustiblePosterior: glp.combustible_posterior || '',
                pesoNetoPosterior: enteroValue(glp.peso_neto_posterior, 6),
                cargaUtilPosterior: enteroValue(glp.carga_util_posterior, 6),
                componentes: (detalle.data?.componentes || []).map((componente: any) => ({
                  orden: Number(componente.orden),
                  componente: componente.componente,
                  marca: componente.marca || '',
                  modelo: componente.modelo || '',
                  capacidadLitros: modoRectificacion ? textValue(componente.capacidad_litros) : enteroValue(componente.capacidad_litros, 5),
                  mesFabricacion: textValue(componente.mes_fabricacion),
                  anioFabricacion: enteroValue(componente.anio_fabricacion, 4),
                  numeroSerie: componente.numero_serie || '',
                })),
                verificaciones: (detalle.data?.verificaciones || []).map(mapVerificacionBorrador),
              }));
            }
          } else if (res.data.tipo?.clave === 'CONFORMIDAD') {
            const detalle = await faregasCertificadosApi.obtenerConformidad(certificadoId);
            const conformidad = detalle.data?.conformidad;
            if (conformidad) {
              setFormConformidad({
                tipoConformidad: conformidad.tipo_conformidad || '',
                tipoTramite: conformidad.tipo_tramite || '',
                caracteristicaRegistrable: conformidad.caracteristica_registrable || '',
                motivo: conformidad.motivo || '',
                descripcion: conformidad.descripcion || '',
                usoOriginalVehiculo: (conformidad.uso_original_vehiculo === 'MERCANCIAS' ? 'MERCANCÍAS' : (conformidad.uso_original_vehiculo || '')),
              });
            }
          }

          const pasoRecuperado = esEsquelaCargada ? Math.min(indicePasoVisual(res.data.pasoActual), 3) : indicePaso(res.data.pasoActual);
          if (modoRectificacion) {
            // La rectificación siempre inicia en el resumen del certificado
            // original, aunque el registro esté emitido y tenga pasos guardados.
            setCurrentStepIndex(0);
            setFurthestStepIndex(0);
          } else {
            setCurrentStepIndex(res.data.estado === 'BORRADOR' && new URLSearchParams(location.search).get('vista') !== 'consulta'
              ? pasoRecuperado : (esEsquelaCargada ? 3 : indicePaso('VERIFICACION_EMISION')));
            setFurthestStepIndex(pasoRecuperado);
          }
          // Un borrador sigue siendo editable aunque haya llegado al último
          // paso. El bloqueo real se decide con los estados de emisión.
          setMinimumEditableStepIndex(0);
          setIsConsultado(true);
          setLastSavedAt(res.data.fechaActualizacion ? new Date(res.data.fechaActualizacion) : new Date());
          setSaveError('');
        }
      } catch (error: any) {
        console.error("Error al cargar borrador FAREGAS:", error);
        setError(modoRectificacion
          ? `No se pudo iniciar la rectificación. ${error?.message || 'No fue posible recuperar los datos originales del certificado.'}`
          : 'No se pudo cargar el registro. Vuelva al inicio e inténtelo de nuevo.');
      } finally {
        setLoadingRegistro(false);
        setLoading(false);
      }
    };
    cargarBorrador();
  }, [certificadoId, location.search, modoRectificacion, indicePaso]);

  useEffect(() => {
    if (!certificadoId || !modoRectificacion) return;
    let vigente = true;
    setLoadingContextoRectificacion(true);
    setErrorContextoRectificacion('');
    setContextoRectificacion(null);
    void faregasRectificacionesApi.obtenerContexto(certificadoId)
      .then((respuesta) => {
        if (!vigente) return;
        if (!respuesta?.data) {
          throw new Error('El servidor no devolvió los datos de rectificación.');
        }
        setContextoRectificacion(respuesta.data);
      })
      .catch((error: any) => {
        if (!vigente) return;
        setContextoRectificacion(null);
        setErrorContextoRectificacion(
          `No se pudieron verificar los datos y condiciones de rectificación. ${error?.message || 'Intente nuevamente.'}`
        );
      })
      .finally(() => {
        if (vigente) setLoadingContextoRectificacion(false);
      });
    return () => {
      vigente = false;
    };
  }, [certificadoId, modoRectificacion]);

  const cargarMaestros = async () => {
    try {
      setLoading(true);
      const res = await maestrosApi.obtenerMaestrosCajaAsync();
      setMaestros(res.data);
    } catch (err: any) {
      setError(err.message || 'Error cargando maestros de caja');
    } finally {
      setLoading(false);
    }
  };

  const cargarMaestrosPago = async () => {
    try {
      setLoading(true);
      const res = await faregasPagosApi.obtenerMaestros();
      setMaestrosPago(res.data);
    } catch (err: any) {
      setError(err.message || 'Error cargando maestros de pago');
    } finally {
      setLoading(false);
    }
  };

  const cargarMaestrosVehiculo = async () => {
    try {
      setLoading(true);
      setExpedienteError('');
      const [maestrosResponse, verificacionesResponse] = await Promise.all([
        maestrosApi.obtenerMaestrosVehiculoAsync(),
        faregasCertificadosApi.obtenerCatalogoVerificaciones(),
      ]);
      setMaestrosVehiculo(maestrosResponse.data);
      setCatalogoVerificaciones(verificacionesResponse.data ?? verificacionesResponse);
    } catch (err: any) {
      const message = err.message || 'No se pudieron cargar los catálogos del expediente técnico';
      setExpedienteError(message);
      Swal.fire('Error de carga', message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const cargarFormularioFormato = async (idBorrador: number) => {
    try {
      setFormatoFormularioLoading(true);
      setFormatoFormularioError('');
      const respuesta = await faregasCertificadosApi.obtenerBorradorCompleto(idBorrador);
      const formulario = respuesta.data?.formatoFormulario as FormularioFormatoDinamicoFaregas | null;
      if (!formulario || formulario.motor !== 'HTML_DINAMICO') {
        setFormatoFormulario(null);
        setFormatoFormularioError('El servicio seleccionado no tiene una versión HTML con variables para construir este formulario.');
        return;
      }
      setFormatoFormulario(formulario);
      setFormatoValores(formulario.valores || {});
    } catch (err: any) {
      setFormatoFormularioError(err.message || 'No se pudo leer el formato del certificado.');
    } finally {
      setFormatoFormularioLoading(false);
    }
  };

  useEffect(() => {
    if ((currentStepIndex === indicePaso('DATOS_INICIALES') || (currentStepIndex === indicePaso('VEHICULO') && formCaja.tipo_flujo !== 'TALLER_INSPECCION')) && !maestros) {
      cargarMaestros();
    } else if (!modoEsquela && currentStepIndex === indicePaso('PAGO') && !maestrosPago) {
      cargarMaestrosPago();
    } else if (currentStepIndex === indicePaso('VEHICULO') && formCaja.tipo_flujo !== 'TALLER_INSPECCION' && !maestrosVehiculo) {
      cargarMaestrosVehiculo();
    }
  }, [currentStepIndex, maestros, maestrosPago, maestrosVehiculo, formCaja.tipo_flujo, indicePaso, modoEsquela]);

  useEffect(() => {
    if (currentStepIndex !== indicePaso('VEHICULO') || formCaja.tipo_flujo !== 'TALLER_INSPECCION' || !certificadoId || formatoFormulario) return;
    void cargarFormularioFormato(certificadoId);
  }, [currentStepIndex, formCaja.tipo_flujo, certificadoId, formatoFormulario, indicePaso]);

  // Sincronizar Marca con Marca Carrocería
  useEffect(() => {
    if (formVehiculo.marca && maestrosVehiculo?.marcas) {
      const selectedMarca = maestrosVehiculo.marcas.find((m: any) => m.key === formVehiculo.marca);
      if (selectedMarca && formVehiculo.marcaCarroceria !== selectedMarca.nombre) {
        setFormVehiculo((prev: any) => ({
          ...prev,
          marcaCarroceria: selectedMarca.nombre
        }));
      }
    }
  }, [formVehiculo.marca, formVehiculo.marcaCarroceria, maestrosVehiculo]);

  // Sincronizar Marca con Marca Carrocería









  const consultarVehiculoFarenet = async (excludeCertificadoId?: number | null): Promise<EstadoVehiculoPersistible | null> => {
    if (formCaja.tipo_flujo === 'TALLER_INSPECCION') return null;
    const placaSolicitada = normalizarPlacaWizard(formCaja.placa);
    if (!placaSolicitada) return null;
    try {
      const response = await faregasCertificadosApi.obtenerVehiculo(
        placaSolicitada,
        excludeCertificadoId,
        formCaja.tipoCertificado,
        formCaja.modalidadCertificado
      );
      // Si el operador cambió la placa mientras la consulta estaba en vuelo,
      // la respuesta pertenece a la placa anterior y no debe pisar la nueva.
      if (placaActualRef.current !== placaSolicitada) return null;
      if (response?.data) {
        const conversion = conversionInicial(
          estadoVehiculoActual.formCaja.tipoCertificado,
          estadoVehiculoActual.formCaja.modalidadCertificado,
        );
        const combustibleRecuperado = normalizarCombustibleRecuperado(
          response.data.combustible,
          conversion,
        );
        const categoriaRecuperada = normalizarCategoriaRecuperada(
          response.data.categoriaKey ?? response.data.categoria,
          maestros?.categorias || [],
        );
        const pesosIguales = conversion === 'GNV'
          && pesosGnvSonIguales(response.data.pesoNeto ?? response.data.peso_neto, response.data.gnvFaregas?.peso_neto_posterior);
        const advertenciasRecuperacion = [categoriaRecuperada.advertencia, combustibleRecuperado.advertencia, pesosIguales ? ADVERTENCIA_PESO_POSTERIOR : null]
          .filter(Boolean)
          .join(' ');
        setAdvertenciaRecuperacion(advertenciasRecuperacion);
        const estadoRecuperado = construirEstadoVehiculoRecuperado(
          response.data,
          estadoVehiculoActual,
          placaSolicitada,
          maestros?.categorias || [],
        );
        const placaEncontrada = normalizarPlacaWizard(response.data.placa) || placaSolicitada;
        const categoriaEncontrada = categoriaRecuperada.valor;
        setFormVehiculo(prev => ({ ...prev, ...mapVehiculoBorrador(response.data, conversion), placaNueva: placaEncontrada }));
        setFormCaja((prev: any) => ({
          ...prev,
          placa: placaEncontrada,
          categoria: categoriaEncontrada || prev.categoria,
        }));
        const origen = response.data.origen;
        setVehiculoOrigen(origen === 'FAREGAS' || origen === 'MIXTO' ? origen : 'FARENET');

        if (response.data.titularesFaregas && response.data.titularesFaregas.length > 0) {
          setTitulares(response.data.titularesFaregas.map((t: any) => mapTitularBorrador({ ...t, id: null })));
        }
        if (response.data.glpFaregas) {
          const glp = response.data.glpFaregas;
          setFormGlp((prev: any) => ({
            ...prev,
            tallerAutorizadoId: glp.taller_autorizado_id || prev.tallerAutorizadoId,
            fechaVigencia: prev.fechaVigencia || textValue(glp.vigencia_hasta).slice(0, 10),
            expedienteTecnico: glp.expediente_tecnico || prev.expedienteTecnico,
            componentes: (glp.componentes || []).map((componente: any) => ({
              orden: Number(componente.orden),
              componente: componente.componente,
              marca: componente.marca || '',
              modelo: componente.modelo || '',
              capacidadLitros: enteroValue(componente.capacidad_litros, 5),
              mesFabricacion: componente.mes_fabricacion || '',
              anioFabricacion: enteroValue(componente.anio_fabricacion, 4),
              numeroSerie: componente.numero_serie || '',
            })),
            verificaciones: (glp.verificaciones || []).map((v: any) => ({
              preguntaId: v.pregunta_id,
              codigo: v.codigo,
              orden: v.orden,
              descripcion: v.descripcion,
              cumple: v.cumple,
              observacion: v.observacion
            }))
          }));
        }
        if (response.data.gnvFaregas) {
          const gnv = response.data.gnvFaregas;
          setFormGnv((prev: any) => ({
            ...prev,
            tallerAutorizadoId: gnv.taller_autorizado_id || prev.tallerAutorizadoId,
            fechaVigencia: prev.fechaVigencia || textValue(gnv.vigencia_hasta).slice(0, 10),
            // Si el backend devuelve NULL no se pisa lo que el operador ya
            // escribió en pantalla; sólo se hidrata cuando hay valor guardado.
            observaciones: gnv.observaciones || prev.observaciones || '',
            // Igual que observaciones: un NULL del servidor no borra la
            // pantalla. El peso es numérico en BD, de ahí el ?? ''.
            combustiblePosterior: gnv.combustible_posterior || prev.combustiblePosterior || '',
            pesoNetoPosterior: gnv.peso_neto_posterior == null
              ? prev.pesoNetoPosterior ?? ''
              : enteroValue(gnv.peso_neto_posterior, 6),
            expedienteTecnico: gnv.expediente_tecnico || prev.expedienteTecnico,
            componentes: (gnv.componentes || []).map((componente: any) => ({
              orden: Number(componente.orden),
              componente: componente.componente,
              marca: componente.marca || '',
              modelo: componente.modelo || '',
              capacidadLitros: enteroValue(componente.capacidad_litros, 5),
              mesFabricacion: componente.mes_fabricacion || '',
              anioFabricacion: enteroValue(componente.anio_fabricacion, 4),
              numeroSerie: componente.numero_serie || '',
            })),
            cilindros: (gnv.cilindros || []).map((cilindro: any) => ({
              orden: Number(cilindro.orden),
              marca: cilindro.marca || '',
              mesFabricacion: cilindro.mes_fabricacion || '',
              anioFabricacion: enteroValue(cilindro.anio_fabricacion, 4),
              numeroSerie: cilindro.numero_serie || '',
              capacidadLitros: enteroValue(cilindro.capacidad_litros, 5),
              pesoVacio: cilindro.peso_vacio || '',
            })),
            verificaciones: (gnv.verificaciones || []).map((v: any) => ({
              preguntaId: v.pregunta_id,
              codigo: v.codigo,
              orden: v.orden,
              descripcion: v.descripcion,
              cumple: v.cumple,
              observacion: v.observacion
            }))
          }));
        }

        if (response.data.conformidadFaregas) {
          const conformidad = response.data.conformidadFaregas;
          const tieneValor = (value: unknown) =>
            value !== null &&
            value !== undefined &&
            (typeof value !== 'string' || value.trim() !== '');

          setFormConformidad((prev: any) => ({
            ...prev,
            tipoConformidad: tieneValor(conformidad.tipo_conformidad) ? conformidad.tipo_conformidad : prev.tipoConformidad,
            tipoTramite: tieneValor(conformidad.tipo_tramite) ? conformidad.tipo_tramite : prev.tipoTramite,
            caracteristicaRegistrable: tieneValor(conformidad.caracteristica_registrable) ? conformidad.caracteristica_registrable : prev.caracteristicaRegistrable,
            motivo: tieneValor(conformidad.motivo) ? conformidad.motivo : prev.motivo,
            usoOriginalVehiculo: tieneValor(conformidad.uso_original_vehiculo)
              ? (conformidad.uso_original_vehiculo === 'MERCANCIAS' ? 'MERCANCÍAS' : conformidad.uso_original_vehiculo)
              : prev.usoOriginalVehiculo,
            descripcion: tieneValor(conformidad.descripcion) ? conformidad.descripcion : prev.descripcion,
          }));
        }

        // Aplicar al final una única fotografía coherente. Las asignaciones
        // anteriores mantienen compatibilidad con DTO históricos; esta última
        // evita que una mezcla parcial deje fuera campos recuperados.
        setFormCaja(estadoRecuperado.formCaja);
        setFormVehiculo(estadoRecuperado.formVehiculo);
        setTitulares(estadoRecuperado.titulares);
        setFormGlp(estadoRecuperado.formGlp);
        setFormGnv(estadoRecuperado.formGnv);
        setFormConformidad(estadoRecuperado.formConformidad);

        Swal.fire({
          icon: advertenciasRecuperacion ? 'warning' : 'success',
          title: advertenciasRecuperacion ? 'Vehículo encontrado; revise los datos' : 'Vehículo encontrado',
          text: advertenciasRecuperacion || (origen === 'FAREGAS'
            ? 'Los datos se recuperaron desde Faregas y pueden editarse.'
            : origen === 'MIXTO'
              ? 'Los datos de Faregas se completaron con información disponible en Farenet.'
              : 'Los datos se autocompletaron desde Farenet y pueden editarse.'),
          confirmButtonColor: '#07358F',
          ...(advertenciasRecuperacion ? {} : { timer: 1800, showConfirmButton: false }),
        });
        return estadoRecuperado;
      }
    } catch (e: any) {
      if (placaActualRef.current !== placaSolicitada) return null;
      setVehiculoOrigen('MANUAL');
      if (e.status !== 404) {
        Swal.fire({
          icon: 'warning',
          title: 'Consulta no disponible',
          text: `${mensajeErrorConEstadoHttp(e, 'Falló la consulta del vehículo.')} El borrador fue creado y puede completar los datos manualmente.`,
        });
      }
    }
    return null;
  };

  const consultarDatosIniciales = async () => {
    if (bloquearPaso(validarDatosInicialesCampos(formCaja))) return;

    const placaConsultada = normalizarPlacaWizard(formCaja.placa);
    setIsSavingStep(true);
    setSaveError('');
    try {
      let idBorrador = certificadoId;
      let borradorCreado = false;
      if (!idBorrador) {
        const response = await faregasCertificadosApi.crearBorrador({
          tipoCertificadoClave: formCaja.tipoCertificado,
          tarifaCodigo: formCaja.tarifaCodigo,
          placa: formCaja.placa,
          categoria: formCaja.categoria,
          tallerNombre: formCaja.tallerNombre,
          observaciones: '',
        });
        idBorrador = Number(response?.data?.id);
        if (!idBorrador) throw new Error('El servidor no devolvió el identificador del borrador.');
        borradorCreado = true;
        setCertificadoId(idBorrador);
      } else {
        await faregasCertificadosApi.actualizarBorrador(idBorrador, { tarifaCodigo: formCaja.tarifaCodigo });
        if (formCaja.tipo_flujo === 'TALLER_INSPECCION') {
          await faregasCertificadosApi.guardarTaller(idBorrador, { valores: { 'taller.nombre': formCaja.tallerNombre.trim() } });
        } else {
          await faregasCertificadosApi.guardarVehiculoBorrador(idBorrador, {
            placa: formCaja.placa,
            categoria: formCaja.categoria,
          });
        }
      }

      const estadoRecuperado = await consultarVehiculoFarenet(idBorrador);
      if (placaActualRef.current !== placaConsultada) {
        setIsConsultado(false);
        setSaveError('La placa cambió durante la consulta. Presione Consultar nuevamente.');
        return;
      }
      // La ruta cambia al crear el borrador y el wizard se remonta. Persistir
      // primero la recuperación evita que ese remonte deje sólo la placa y
      // pierda vehículo, titulares y componentes históricos.
      let recuperacionGuardada = true;
      if (estadoRecuperado) {
        try {
          await guardarPasoVehiculo(idBorrador, false, estadoRecuperado);
        } catch (e: any) {
          // Los datos recuperados siguen en pantalla y se completan a mano: un dato rechazado no invalida la consulta.
          if (e?.status !== 400) throw e;
          recuperacionGuardada = false;
          const motivo = mensajeErrorConEstadoHttp(e, 'Revise los datos recuperados antes de continuar.');
          setSaveError(motivo);
          await Swal.fire('Datos por revisar', motivo, 'warning');
        }
      }
      const tarifaResponse = await faregasCertificadosApi.obtenerPagos(idBorrador);
      aplicarResumenComercial(tarifaResponse.data);
      setCurrentStepIndex(indicePaso('DATOS_INICIALES'));
      setFurthestStepIndex((actual) => Math.max(actual, indicePaso('DATOS_INICIALES')));
      setIsConsultado(true);
      if (recuperacionGuardada) setLastSavedAt(new Date());
      if (borradorCreado && recuperacionGuardada) {
        navigate(`/faregas/certificados/${idBorrador}/continuar`, { replace: true });
      }
    } catch (e: any) {
      setIsConsultado(false);
      setSaveError(mensajeErrorConEstadoHttp(e, 'No se pudieron consultar los datos iniciales.'));
      if (e.codigo === 'CONFIGURACION_CHIP_INCOMPLETA') {
        const productoChipId = Number(e.detalles?.productoChipId || 0);
        const resultado = await Swal.fire({
          icon: 'warning',
          title: 'Falta configurar la facturación del chip',
          html: '<p>El serial del chip se escaneará después, en la sección de datos del taller.</p><p style="margin-top:8px">Para continuar ahora, vincule el <b>producto fiscal que facturará el chip</b> en la sede actual.</p>',
          showCancelButton: true,
          confirmButtonText: 'Configurar producto fiscal',
          cancelButtonText: 'Cerrar',
          confirmButtonColor: '#07358F',
        });
        if (resultado.isConfirmed) {
          const productoParam = productoChipId ? `&producto=${productoChipId}` : '';
          navigate(`/faregas/chips?tab=productos${productoParam}`);
        }
        return;
      }
      Swal.fire('No se pudo consultar', mensajeErrorConEstadoHttp(e, 'Revise los datos ingresados.'), 'error');
    } finally {
      setIsSavingStep(false);
    }
  };

  const asegurarClienteFaregas = async (titular: TitularState) => {
    if (titular.clienteId) return titular.clienteId;
    if (!documentoTitularValido(titular.tipoDocumento, titular.nroDocumento)) return null;

    try {
      const response = await faregasClientesApi.crearCliente({
        tipoDocumento: titular.tipoDocumento,
        nroDocumento: titular.nroDocumento,
        nombreRazonSocial: titular.nombreRazonSocial,
        direccion: titular.direccion,
      });
      return Number(response.data.id);
    } catch (e: any) {
      if (e.status !== 409) throw e;
      const existente = await faregasClientesApi.autocompletarPersona(titular.tipoDocumento, titular.nroDocumento);
      if (existente?.data?.origen === 'FAREGAS' && existente.data.id) return Number(existente.data.id);
      throw e;
    }
  };

  const guardarTitularesBorrador = async (idBorrador: number, titularesFuente = titulares) => {
    const snapshotTitulares = crearSnapshotAutosave(titularesFuente);
    if (autosaveControlRef.current.estaPersistido('TITULARES', snapshotTitulares)) {
      return titularesFuente;
    }
    const ordenPrincipal = Math.min(...titularesFuente.map(t => t.orden));
    if (!titularesFuente.find(t => t.orden === ordenPrincipal)?.nombreRazonSocial.trim()) return titularesFuente;
    const titularesCompletos = titularesFuente.filter(t => (
      t.nombreRazonSocial.trim()
      && (t.orden === ordenPrincipal || documentoTitularValido(t.tipoDocumento, t.nroDocumento))
    ));
    if (titularesCompletos.length === 0) {
      autosaveControlRef.current.sembrar('TITULARES', snapshotTitulares);
      return titularesFuente;
    }

    let huboCambios = false;
    const guardados: TitularState[] = [];

    for (const titular of [...titularesCompletos].sort((a, b) => a.orden - b.orden)) {
      // El documento del principal no se ve ni se pide: uno histórico válido se conserva, y uno incompleto se retira para
      // que el servidor no rechace un dato que el usuario no puede corregir. El cliente fiscal se registra al facturar.
      const esPrincipal = titular.orden === ordenPrincipal;
      const documentoValido = documentoTitularValido(titular.tipoDocumento, titular.nroDocumento);
      const clienteId = esPrincipal ? titular.clienteId : await asegurarClienteFaregas(titular);
      const data = {
        clienteId,
        orden: titular.orden,
        tipoDocumento: documentoValido ? titular.tipoDocumento : null,
        nroDocumento: documentoValido ? titular.nroDocumento : null,
        nombreRazonSocial: titular.nombreRazonSocial.trim(),
        direccion: titular.direccion || null,
      };

      if (titular.titularId) {
        await faregasCertificadosApi.actualizarTitular(idBorrador, titular.titularId, data);
        if (titular.clienteId !== clienteId) {
          guardados.push({ ...titular, clienteId });
          huboCambios = true;
        } else {
          guardados.push(titular);
        }
      } else {
        const response = await faregasCertificadosApi.crearTitular(idBorrador, data);
        guardados.push({ ...titular, clienteId, titularId: Number(response.data.id) });
        huboCambios = true;
      }
    }

    if (huboCambios) {
      // Sólo se incorporan los identificadores: lo que se escribió mientras se guardaba no se pisa.
      const porUuid = new Map(guardados.map(t => [t._uuid, t]));
      setTitulares(prev => prev.map(t => {
        const guardado = porUuid.get(t._uuid);
        if (!guardado) return t;
        const mismoDocumento = t.tipoDocumento === guardado.tipoDocumento && t.nroDocumento === guardado.nroDocumento;
        return { ...t, titularId: guardado.titularId, clienteId: mismoDocumento ? guardado.clienteId : t.clienteId };
      }));
    }

    // fg_certificado_titular guarda el snapshot de TODOS los dueños; el
    // certificado se enlaza al maestro a través del principal (el de menor
    // `orden`, que es la misma definición que usa titularPrincipal). Así
    // fg_certificado.cliente_id deja de quedar NULL y las operaciones
    // comerciales del certificado heredan la relación desde
    // faregas-pagos.service.js, que ya copia este valor.
    const principal = [...guardados].sort((a, b) => a.orden - b.orden)[0];
    if (principal) {
      // Sin cliente (dueño sólo con nombre) se envía null, para no dejar enlazado al dueño anterior.
      await faregasCertificadosApi.actualizarBorrador(idBorrador, {
        clienteId: principal.clienteId ?? null
      });
    }
    autosaveControlRef.current.sembrar('TITULARES', crearSnapshotAutosave(guardados));
    return guardados;
  };

  const guardarExpedienteTecnico = async (
    idBorrador: number,
    confirmarMaestro = false,
    estado = estadoVehiculoActual
  ) => {
    const caja = estado.formCaja;
    const vehiculo = estado.formVehiculo;
    const guardarVehiculo = confirmarMaestro
      ? faregasCertificadosApi.confirmarVehiculoBorrador
      : faregasCertificadosApi.guardarVehiculoBorrador;
    const esGnvAnual = caja.tipoCertificado === 'GNV_ANUAL'
      && String(caja.modalidadCertificado || '').toUpperCase() === 'ANUAL';
    const esConformidad = caja.tipoCertificado === 'CONFORMIDAD';
    const combustibleVehiculo = esGnvAnual
      ? normalizarCombustibleGnvAnual(vehiculo.combustible)
      : vehiculo.combustible || (caja.tipoCertificado === 'GLP_ANUAL'
        && String(caja.modalidadCertificado || '').toUpperCase() === 'ANUAL'
        ? 'BI COMBUSTIBLE GLP'
        : null);
    const snapshotBase = snapshotsSeccionesVehiculo(estado).VEHICULO_BASE;
    if (confirmarMaestro || !autosaveControlRef.current.estaPersistido('VEHICULO_BASE', snapshotBase)) {
      await guardarVehiculo(idBorrador, {
      placa: caja.placa || vehiculo.placaNueva || null,
      categoria: caja.categoria || null,
      clase: vehiculo.clase || null,
      marca: vehiculo.marca || null,
      modelo: vehiculo.modelo || null,
      version: vehiculo.version || null,
      anioFabricacion: normalizarEnteroCertificado(vehiculo.anioFabricacion, 4) || null,
      anioModelo: normalizarEnteroCertificado(vehiculo.anioModelo, 4) || null,
      vin: vehiculo.vin || vehiculo.serieChasis || null,
      serieChasis: vehiculo.serieChasis || (caja.tipoCertificado !== 'CONFORMIDAD' ? vehiculo.vin : null) || null,
      numeroMotor: vehiculo.numeroMotor || null,
      combustible: combustibleVehiculo,
      color: vehiculo.color || null,
      carroceria: vehiculo.carroceria || null,
      numeroCilindros: normalizarEnteroCertificado(vehiculo.numeroCilindros, 4) || null,
      cilindrada: esConformidad
        ? (String(vehiculo.cilindrada ?? '').trim() || null)
        : (normalizarEnteroCertificado(vehiculo.cilindrada, 5) || null),
      numeroEjes: normalizarEnteroCertificado(vehiculo.numeroEjes, 4) || null,
      numeroRuedas: normalizarEnteroCertificado(vehiculo.numeroRuedas, 4) || null,
      numeroAsientos: normalizarEnteroCertificado(vehiculo.numeroAsientos, 4) || null,
      numeroPasajeros: normalizarEnteroCertificado(vehiculo.numeroPasajeros, 4) || null,
      longitud: vehiculo.longitud || null,
      ancho: vehiculo.ancho || null,
      alto: vehiculo.alto || null,
      pesoNeto: normalizarEnteroCertificado(vehiculo.pesoNeto, 6) || null,
      pesoBruto: normalizarEnteroCertificado(vehiculo.pesoBruto, 6) || null,
      cargaUtil: normalizarEnteroCertificado(vehiculo.cargaUtil, 6) || null,
      potencia: vehiculo.potencia || null,
        formulaRodante: vehiculo.formulaRodante || null,
      });
      autosaveControlRef.current.sembrar('VEHICULO_BASE', snapshotBase);
    }
    await guardarTitularesBorrador(idBorrador, estado.titulares);
  };

  const guardarPasoTaller = async (idBorrador: number) => {
    if (!formatoFormulario) throw new Error(formatoFormularioError || 'No se pudo cargar el formulario del formato.');
    const snapshotTaller = snapshotsSeccionesVehiculo(estadoVehiculoActual).TALLER;
    if (!autosaveControlRef.current.estaPersistido('TALLER', snapshotTaller)) {
      await faregasCertificadosApi.guardarTaller(idBorrador, { valores: formatoValores });
      autosaveControlRef.current.sembrar('TALLER', snapshotTaller);
    }
    await guardarTitularesBorrador(idBorrador);
  };

  const guardarPasoVehiculo = async (
    idBorrador: number,
    confirmarMaestro = false,
    estado = estadoVehiculoActual
  ) => {
    const caja = estado.formCaja;
    const gnvEstado = estado.formGnv;
    const glpEstado = estado.formGlp;
    const conformidadEstado = estado.formConformidad;
    const snapshots = snapshotsSeccionesVehiculo(estado);
    await guardarExpedienteTecnico(idBorrador, confirmarMaestro, estado);
    if (caja.tipoCertificado === 'GNV_ANUAL') {
      if (!autosaveControlRef.current.estaPersistido('GNV_CABECERA', snapshots.GNV_CABECERA)) {
        await faregasCertificadosApi.guardarGnv(idBorrador, {
          vigenciaHasta: gnvEstado.fechaVigencia || gnvEstado.vigencia_hasta || null,
          modalidad: caja.modalidadCertificado || null,
          numeroChip: gnvEstado.numeroChip || gnvEstado.numero_chip || null,
        // Campo opcional del inspector. Viaja al backend para que quede
        // persistido; el backend es quien lo recorta y guarda como NULL si
        // viene vacío. Antes no se enviaba y por eso se perdía.
          observaciones: gnvEstado.observaciones || null,
        // Características DESPUÉS de la conversión. Sólo existen y sólo se
        // envían en modalidad INICIAL: es la única donde el formulario pinta la
        // tabla "antes / después". En ANUAL no se envían, para no poner en NULL
        // valores que el inspector ya haya escrito.
          ...(caja.modalidadCertificado === 'INICIAL' ? {
            combustiblePosterior: gnvEstado.combustiblePosterior || 'BI - COMBUSTIBLE GNV',
            pesoNetoPosterior: normalizarEnteroCertificado(String(gnvEstado.pesoNetoPosterior || ''), 6) || null,
          } : {}),
        });
        autosaveControlRef.current.sembrar('GNV_CABECERA', snapshots.GNV_CABECERA);
      }
      if (gnvEstado.componentes?.length > 0
        && !autosaveControlRef.current.estaPersistido('GNV_COMPONENTES', snapshots.GNV_COMPONENTES)) {
        await faregasCertificadosApi.guardarComponentesGnv(idBorrador, {
          componentes: gnvEstado.componentes.map((c: any, i: number) => {
            const modo = c.modoCapacidad || (c.capacidadLitros === 'NO APLICA' ? 'NO_APLICA' : 'VALOR');
            return {
              ...c,
              orden: i + 1,
              capacidadLitros: modo === 'NO_APLICA' ? 'NO APLICA' : (c.capacidadLitros || null)
            };
          })
        });
        autosaveControlRef.current.sembrar('GNV_COMPONENTES', snapshots.GNV_COMPONENTES);
      }
      if (gnvEstado.verificaciones?.length > 0
        && !autosaveControlRef.current.estaPersistido('GNV_VERIFICACIONES', snapshots.GNV_VERIFICACIONES)) {
        await faregasCertificadosApi.guardarVerificacionesGnv(idBorrador, {
          verificaciones: gnvEstado.verificaciones,
        });
        autosaveControlRef.current.sembrar('GNV_VERIFICACIONES', snapshots.GNV_VERIFICACIONES);
      }
    } else if (caja.tipoCertificado === 'GLP_ANUAL') {
      if (!autosaveControlRef.current.estaPersistido('GLP_CABECERA', snapshots.GLP_CABECERA)) {
        await faregasCertificadosApi.guardarGlp(idBorrador, {
          tallerAutorizadoId: glpEstado.tallerAutorizadoId || null,
          vigenciaHasta: glpEstado.fechaVigencia || glpEstado.vigencia_hasta || null,
          expedienteTecnico: glpEstado.expedienteTecnico || null,
          modalidad: caja.modalidadCertificado || null,
          combustiblePosterior: caja.modalidadCertificado === 'INICIAL' ? 'BI-COMBUSTIBLE GLP' : null,
          pesoNetoPosterior: caja.modalidadCertificado === 'INICIAL'
            ? (normalizarEnteroCertificado(String(glpEstado.pesoNetoPosterior || ''), 6) || null)
            : null,
          cargaUtilPosterior: caja.modalidadCertificado === 'INICIAL'
            ? (normalizarEnteroCertificado(String(glpEstado.cargaUtilPosterior || ''), 6) || null)
            : null,
        });
        autosaveControlRef.current.sembrar('GLP_CABECERA', snapshots.GLP_CABECERA);
      }
      if (!autosaveControlRef.current.estaPersistido('GLP_COMPONENTES', snapshots.GLP_COMPONENTES)) {
        await faregasCertificadosApi.guardarComponentesGlp(idBorrador, {
          componentes: (glpEstado.componentes || []).map((componente: any, index: number) => ({
            orden: componente.orden || index + 1,
            componente: componente.componente,
            marca: componente.marca || null,
            modelo: componente.modelo || null,
            capacidadLitros: normalizarEnteroCertificado(String(componente.capacidadLitros || ''), 5) || null,
            mesFabricacion: componente.mesFabricacion || null,
            anioFabricacion: normalizarEnteroCertificado(String(componente.anioFabricacion || ''), 4) || null,
            numeroSerie: componente.numeroSerie || null,
          })),
        });
        autosaveControlRef.current.sembrar('GLP_COMPONENTES', snapshots.GLP_COMPONENTES);
      }
      if (glpEstado.verificaciones?.length > 0
        && !autosaveControlRef.current.estaPersistido('GLP_VERIFICACIONES', snapshots.GLP_VERIFICACIONES)) {
        await faregasCertificadosApi.guardarVerificacionesGlp(idBorrador, {
          verificaciones: glpEstado.verificaciones,
        });
        autosaveControlRef.current.sembrar('GLP_VERIFICACIONES', snapshots.GLP_VERIFICACIONES);
      }
    } else if (caja.tipoCertificado === 'CONFORMIDAD') {
      if (!autosaveControlRef.current.estaPersistido('CONFORMIDAD', snapshots.CONFORMIDAD)) {
        await faregasCertificadosApi.guardarConformidad(idBorrador, {
          tipoConformidad: conformidadEstado.tipoConformidad || null,
          tipoTramite: conformidadEstado.tipoTramite || null,
          caracteristicaRegistrable: conformidadEstado.caracteristicaRegistrable || null,
          motivo: conformidadEstado.motivo || null,
          descripcion: conformidadEstado.descripcion || null,
          usoOriginalVehiculo: conformidadEstado.usoOriginalVehiculo || null,
        });
        autosaveControlRef.current.sembrar('CONFORMIDAD', snapshots.CONFORMIDAD);
      }
    }
    autosaveControlRef.current.sembrar('VEHICULO', crearSnapshotVehiculo(estado));
    setLastSavedAt(new Date());
  };

  const solicitudCobroRef = React.useRef<{ huella: string; id: string } | null>(null);
  const mapearPagos = (pagos: Record<string, unknown>[]): PagoAgregado[] =>
    pagos.filter(pago => pago.estado === 'CAN').map(pago => ({
      id: textValue(pago.id),
      tipo: textValue(pago.tipoContadoKey).toUpperCase() as PagoAgregado['tipo'],
      importe: Number(pago.importe).toFixed(2),
      tarjetaKey: textValue(pago.tarjetaKey),
      modalidadTarjeta: pago.modalidadTarjeta === 'CREDITO' || pago.modalidadTarjeta === 'DEBITO' ? pago.modalidadTarjeta : '',
      nroOperacion: textValue(pago.nroOperacionBanco || pago.nroOperacionTarjeta),
      cuentaCorrienteKey: textValue(pago.cuentaCorrienteKey),
      entidadFinancieraKey: textValue(pago.entidadFinancieraKey),
      fechaDeposito: textValue(pago.fechdeposito).slice(0, 10),
    }));
  const guardarPasoPagos = async (idBorrador: number, confirmar = false, lista = pagosAgregados, soloPreparacion = false, registrarSinCupo = false) => {
    const data = {
      importeTotal: precioTotal,
      tipoComprobante: formFacturacion.tipoDocFac,
      condicionPago: formFacturacion.condicionPagoFac,
      fechaInicioCredito: formFacturacion.condicionPagoFac === 'CREDITO' ? formFacturacion.fechaInicioCreditoFac : null,
      fechaVencimientoCredito: formFacturacion.condicionPagoFac === 'CREDITO' ? formFacturacion.fechaVencimientoFac : null,
      pagos: lista.map(pago => ({
        tipo: pago.tipo,
        importe: pago.importe,
        tarjetaKey: pago.tarjetaKey || null,
        modalidadTarjeta: pago.modalidadTarjeta || null,
        nroOperacion: pago.nroOperacion || null,
        cuentaCorrienteKey: pago.cuentaCorrienteKey || null,
        entidadFinancieraKey: pago.entidadFinancieraKey || null,
        fechaDeposito: pago.fechaDeposito || null,
      })),
    };
    const pagosPreparados = data.pagos.filter((_, i) => !lista[i].id);
    const pagosConfirmadosIds = lista.flatMap(pago => pago.id ? [String(pago.id)] : []);
    if (confirmar) {
      const huella = JSON.stringify([idBorrador, data, pagosConfirmadosIds]);
      if (solicitudCobroRef.current?.huella !== huella) {
        solicitudCobroRef.current = { huella, id: crypto.randomUUID() };
      }
      const response = await faregasCertificadosApi.confirmarCobro(idBorrador, {
        ...data, recepcionConfirmada: true, idempotencia: solicitudCobroRef.current.id, pagosConfirmadosIds,
        ...(registrarSinCupo ? { registrarSinCupo } : {}),
      });
      setPagosAgregados(mapearPagos(response.data?.pagos || []));
      aplicarResumenComercial(response.data);
      setLastSavedAt(new Date());
      return response.data;
    }
    const response = await faregasCertificadosApi.guardarPagos(idBorrador, { ...data, pagosPreparados, pagosConfirmadosIds, soloPreparacion });
    aplicarResumenComercial(response.data);
    setLastSavedAt(new Date());
    return response.data;
  };

  const guardarPasoPagoCompleto = async (idBorrador: number, exigirFacturacion = false) => {
    const cuotas = formFacturacion.condicionPagoFac === 'CREDITO' ? cuotasCreditoResueltas : [];
    const erroresPago = validarPasoPago({
      tipoComprobante: formFacturacion.tipoDocFac,
      condicionPago: formFacturacion.condicionPagoFac,
      pagos: pagosAgregados,
      precioTotal,
      fechaInicioCredito: formFacturacion.fechaInicioCreditoFac,
      fechaVencimientoCredito: formFacturacion.fechaVencimientoFac,
      cuotas,
      esCortesia: Boolean(descuentoAplicado?.autorizaGratuidad),
      descuentoActivo: Number(descuento) > 0 || Boolean(descuentoAplicado && Number(descuentoAplicado.importeDescuento) > 0),
      spotServicio: { naturalezaSpot: formCaja.spotNaturaleza, sujetoDetraccion: formCaja.spotSujetoDetraccion, codigoSpot: formCaja.spotCodigo, porcentajeSpot: formCaja.spotPorcentaje },
      tipoItemSpot: tipoItemSpotPago,
      umbralComercialSpot: maestrosPago?.politicaSpot?.umbralComercial,
    });
    const erroresCliente = validarDatosFacturacionCampos(formFacturacion);
    const primerError = Object.values({ ...erroresCliente, ...erroresPago })[0];
    if (primerError && (exigirFacturacion || formFacturacion.condicionPagoFac === 'CREDITO')) {
      throw new Error(primerError);
    }
    const resumenPago = await guardarPasoPagos(idBorrador);
    if (primerError || pagosAgregados.some(pago => !pago.id)) {
      return resumenPago;
    }

    if (formFacturacion.condicionPagoFac === 'CREDITO') {
      setFormFacturacion((prev) => {
        const sinCambios = JSON.stringify(prev.cuotasFac) === JSON.stringify(cuotas);
        return sinCambios ? prev : { ...prev, cuotasFac: cuotas };
      });
    }
    const facturacionGuardada = await faregasCertificadosApi.guardarFacturacion(
      idBorrador,
      construirPayloadFacturacion(cuotas)
    );
    setFacturacion(facturacionGuardada.data as FacturacionFaregas);
    return resumenPago;
  };

  // Punto único por el que el asistente reconoce que ya no trabaja sobre un borrador: invalida los guardados en cola y
  // limpia los indicadores de cambios. Lo usan la emisión normal, la de solo certificado y la de esquela.
  const cerrarBorrador = (estado: string) => {
    borradorCerradoRef.current = true;
    autosaveQueueRef.current = Promise.resolve();
    autosaveControlRef.current.cerrar();
    setSaveError('');
    setCertificadoEstado(estado);
    setIsEmitido(estado === 'EMITIDO');
  };

  const encolarAutosave = (
    bloque: 'VEHICULO' | 'PAGO',
    snapshot: string,
    guardar: () => Promise<unknown>
  ) => {
    if (borradorCerradoRef.current || !autosaveControlRef.current.preparar(bloque, snapshot)) {
      return autosaveQueueRef.current;
    }
    autosaveQueueRef.current = autosaveQueueRef.current
      .catch(() => undefined)
      .then(async () => {
        if (borradorCerradoRef.current) return;
        setIsSavingStep(true);
        setSaveError('');
        try {
          await guardar();
          autosaveControlRef.current.confirmar(bloque, snapshot);
          setLastSavedAt(new Date());
        } catch (e: any) {
          // Un guardado que estaba en vuelo al emitir ya no corresponde: su rechazo no es un cambio pendiente.
          if (borradorCerradoRef.current) return;
          autosaveControlRef.current.fallar(bloque, snapshot);
          setSaveError(mensajeErrorConEstadoHttp(e, 'No se pudieron sincronizar los cambios.'));
          throw e;
        } finally {
          setIsSavingStep(false);
        }
      });
    return autosaveQueueRef.current;
  };

  // La hidratación es lectura: se registra como línea base y nunca dispara un
  // PUT. Para un borrador nuevo, la recuperación histórica se persiste de
  // forma explícita antes de cambiar la URL.
  useEffect(() => {
    if (!sembrarAutosaveTrasCargaRef.current
      || !certificadoId
      || loading
      || loadingRegistro) return;
    autosaveControlRef.current.sembrar('VEHICULO', snapshotVehiculoAutosave);
    autosaveControlRef.current.sembrar('PAGO', snapshotPagoAutosave);
    autosaveControlRef.current.sembrar('FACTURACION', snapshotFacturacionAutosave);
    sembrarSeccionesVehiculo(estadoVehiculoActual);
    sembrarAutosaveTrasCargaRef.current = false;
    // La siembra se ejecuta una sola vez por hidratación; la referencia mutable
    // evita convertirla en una escritura cada vez que se recrean los helpers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [certificadoId, loading, loadingRegistro, snapshotPagoAutosave, snapshotFacturacionAutosave, snapshotVehiculoAutosave, estadoVehiculoActual]);

  // Autosave por bloques, serializado y con debounce para no guardar por tecla.
  useEffect(() => {
    if (!certificadoId || loading || loadingRegistro || soloLectura || modoRectificacion || currentStepIndex !== indicePaso('VEHICULO')) return;
    if (autosaveControlRef.current.estaPersistido('VEHICULO', snapshotVehiculoAutosave)) return;
    const estadoCapturado = estadoVehiculoActual;
    const timer = window.setTimeout(() => {
      if (formCaja.tipo_flujo === 'TALLER_INSPECCION') {
        if (!formatoFormulario) return;
        void encolarAutosave('VEHICULO', snapshotVehiculoAutosave, () => guardarPasoTaller(certificadoId)).catch(() => undefined);
      } else {
        void encolarAutosave(
          'VEHICULO',
          snapshotVehiculoAutosave,
          () => guardarPasoVehiculo(certificadoId, false, estadoCapturado)
        ).catch(() => undefined);
      }
    }, 1500);
    return () => window.clearTimeout(timer);
    // Los objetos representan el bloque completo que se está editando.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [certificadoId, loading, loadingRegistro, soloLectura, modoRectificacion, currentStepIndex, snapshotVehiculoAutosave, estadoVehiculoActual, formCaja.tipo_flujo, formatoFormulario]);

  useEffect(() => {
    if (!certificadoId || loading || loadingRegistro || isSavingStep || soloLectura || modoRectificacion || modoEsquela || currentStepIndex !== indicePaso('PAGO') || precioTotal <= 0) return;
    if (autosaveControlRef.current.estaPersistido('PAGO', snapshotPagoAutosave)) return;
    if (formFacturacion.condicionPagoFac === 'CREDITO' && Number(descuento) > 0) return;
    if (formFacturacion.condicionPagoFac === 'CREDITO') {
      const erroresPagoCredito = validarPasoPago({
        tipoComprobante: formFacturacion.tipoDocFac,
        condicionPago: formFacturacion.condicionPagoFac,
        pagos: pagosAgregados,
        precioTotal,
        fechaInicioCredito: formFacturacion.fechaInicioCreditoFac,
        fechaVencimientoCredito: formFacturacion.fechaVencimientoFac,
        cuotas: cuotasCreditoResueltas,
        esCortesia: Boolean(descuentoAplicado?.autorizaGratuidad),
        descuentoActivo: Number(descuento) > 0 || Boolean(descuentoAplicado && Number(descuentoAplicado.importeDescuento) > 0),
        spotServicio: { naturalezaSpot: formCaja.spotNaturaleza, sujetoDetraccion: formCaja.spotSujetoDetraccion, codigoSpot: formCaja.spotCodigo, porcentajeSpot: formCaja.spotPorcentaje },
        tipoItemSpot: tipoItemSpotPago,
        umbralComercialSpot: maestrosPago?.politicaSpot?.umbralComercial,
      });
      if (Object.keys(erroresPagoCredito).length > 0 || Object.keys(validarDatosFacturacionCampos(formFacturacion)).length > 0) return;
    }
    if (formFacturacion.condicionPagoFac === 'CREDITO'
      && (!formFacturacion.fechaInicioCreditoFac
        || !formFacturacion.fechaVencimientoFac
        || formFacturacion.fechaVencimientoFac < formFacturacion.fechaInicioCreditoFac)) return;
    const timer = window.setTimeout(() => {
      if (isSavingStep) return;
      void encolarAutosave('PAGO', snapshotPagoAutosave, () => guardarPasoPagoCompleto(certificadoId)).catch(() => undefined);
    }, 1200);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [certificadoId, loading, loadingRegistro, isSavingStep, soloLectura, modoRectificacion, modoEsquela, currentStepIndex, snapshotPagoAutosave, snapshotFacturacionAutosave, precioTotal, descuento, formFacturacion.condicionPagoFac, formFacturacion.fechaInicioCreditoFac, formFacturacion.fechaVencimientoFac]);

  const eliminarTitularBorrador = async (titular: TitularState) => {
    if (!certificadoId || !titular.titularId) return;
    try {
      await faregasCertificadosApi.eliminarTitular(certificadoId, titular.titularId);
      setTitulares(prev => prev.filter(item => item._uuid !== titular._uuid));
    } catch (e: any) {
      Swal.fire('No se pudo eliminar', e.message || 'Ocurrió un error al eliminar el titular.', 'error');
    }
  };

  /**
   * Única puerta de salida del paso de Vehículo y Datos Técnicos.
   *
   * Todo lo que intente entrar a Previsualización pasa por aquí: el botón
   * SIGUIENTE, la flecha del teclado y cualquier navegación futura. No se
   * duplica la validación en otro sitio: si cambia la regla, cambia una vez.
   *
   * Devuelve true cuando el avance queda bloqueado.
   */
  const obtenerErroresVehiculo = (): Record<string, string> =>
    validarFormularioVehiculoVisible({
      tipoCertificado: formCaja.tipoCertificado as TipoCertificadoFaregas,
      modalidad: formCaja.modalidadCertificado,
      caja: formCaja,
      vehiculo: formVehiculo,
      titulares,
      gnv: formGnv,
      glp: formGlp,
      conformidad: formConformidad,
      facturacion: formFacturacion,
      omitirFacturacion: modoEsquela,
      propietarioSoloLectura: modoRectificacion,
    });

  const obtenerErroresDatosTecnicos = () => {
    if (formCaja.tipo_flujo === 'TALLER_INSPECCION') {
      return {
        campos: {} as Record<string, string>,
        resumen: formatoFormulario
          ? validarFormularioFormatoDinamico(formatoFormulario.campos, formatoValores)
          : [formatoFormularioError || 'No se pudo cargar el formulario dinámico del formato.'],
      };
    }

    return {
      campos: obtenerErroresVehiculo(),
      resumen: [] as string[],
    };
  };

  /**
   * Valida exclusivamente el contenido de Vehículo y Datos Técnicos. Cuando un
   * borrador antiguo ya estaba ubicado en Previsualización o Facturación, lo
   * devuelve al paso técnico en vez de permitir que esa posición guardada
   * omita los campos obligatorios.
   */
  const exigirDatosTecnicosCompletos = (regresarAlPasoTecnico = false): boolean => {
    const { campos, resumen } = obtenerErroresDatosTecnicos();
    const tieneErroresCampo = Object.keys(campos).length > 0;
    const estaIncompleto = tieneErroresCampo || resumen.length > 0;
    if (!estaIncompleto) {
      limpiarErroresPaso();
      return false;
    }

    if (tieneErroresCampo) {
      registrarErrores(campos);
    }

    if (regresarAlPasoTecnico) {
      setMinimumEditableStepIndex((actual) => Math.min(actual, indicePaso('VEHICULO')));
      setCurrentStepIndex(indicePaso('VEHICULO'));
    }

    const lista = estructurarErroresPaso(campos, 'Vehículo y Datos Técnicos');
    resumen.forEach((msg, idx) => {
      lista.push({
        campo: `formato_${idx}`,
        etiqueta: 'Formato de Inspección',
        seccion: 'Taller',
        mensaje: msg,
      });
    });

    const total = lista.length;
    Swal.fire({
      icon: 'warning',
      title: `Falta${total > 1 ? 'n' : ''} ${total} dato${total > 1 ? 's' : ''} para continuar`,
      html: `
        <div style="text-align: left; font-size: 13px;">
          <p style="font-weight: 700; color: #991b1b; margin-bottom: 8px;">
            ${regresarAlPasoTecnico
          ? 'El borrador tiene datos incompletos. Regresamos a Vehículo y Datos Técnicos para que corrija los siguientes campos:'
          : 'No puedes continuar. Corrige los siguientes campos:'}
          </p>
          <ol style="padding-left: 20px; margin: 0; line-height: 1.6; color: #1e293b;">
            ${lista.map(item => `<li style="margin-bottom: 4px;"><strong>${item.etiqueta}:</strong> ${item.mensaje}</li>`).join('')}
          </ol>
        </div>
      `,
      confirmButtonColor: '#07358F',
      confirmButtonText: 'Entendido, voy a corregir',
      returnFocus: false,
      didClose: enfocarPrimerError,
    });

    return true;
  };

  const propuestaFormularioRectificacion = React.useMemo(() => {
    if (!modoRectificacion) return null;
    return construirPropuestaRectificacion({
      tipoCertificado: formCaja.tipoCertificado,
      formCaja,
      formVehiculo,
      titulares,
      formGnv,
      formGlp,
      formConformidad,
      formatoValores,
      esTallerInspeccion: formCaja.tipo_flujo === 'TALLER_INSPECCION'
    });
  }, [
    modoRectificacion,
    formCaja,
    formVehiculo,
    titulares,
    formGnv,
    formGlp,
    formConformidad,
    formatoValores
  ]);
  const datosInicialesRectificacion = propuestaInicialRectificacion.current;
  const propuestaRectificacion = propuestaFormularioRectificacion && datosInicialesRectificacion
    && datosInicialesRectificacion.certificadoId === certificadoId
    ? seleccionarCambiosRectificacion(propuestaFormularioRectificacion, datosInicialesRectificacion.datos)
    : null;

  const verHistorialRectificacion = async () => {
    if (!certificadoId) return;
    try {
      const respuesta = await faregasRectificacionesApi.obtenerHistorial(certificadoId);
      const historial = respuesta?.data;
      const escapar = (valor: unknown) => String(valor ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
      const fechaHora = (valor?: string | null) => valor && !Number.isNaN(Date.parse(valor))
        ? new Date(valor).toLocaleString('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' })
        : valor || '—';
      const versionesHtml = (historial?.versiones || []).map((version: any) => `
        <tr style="border-bottom:1px solid #e2e8f0">
          <td style="padding:7px 6px;font-weight:800">v${escapar(version.numeroVersion)}</td>
          <td style="padding:7px 6px;text-align:left;font-weight:800;white-space:nowrap">${escapar(version.numeroCertificado || '—')}</td>
          <td style="padding:7px 6px;text-align:left">${version.esVigente ? 'VIGENTE' : version.reemplazadoPor
            ? `<span style="color:#b91c1c;font-weight:700">Anulado por ${escapar(CAUSA_REEMPLAZO[version.reemplazadoPor.tipo as ReemplazoCertificado['tipo']])}. Lo reemplaza el ${escapar(version.reemplazadoPor.numero)}</span>`
            : escapar(version.estadoVersion)}</td>
          <td style="padding:7px 6px;text-align:left">${escapar(fechaHora(version.fechaAplicacionOficial || version.fechaVersion))}</td>
          <td style="padding:7px 6px;text-align:left">${escapar(nombreUsuario(version.usuarioCreacion, '—'))}</td>
          <td style="padding:7px 6px">
            ${version.enlacePdfVersion || version.enlacePdfOriginal
          ? `<button type="button" data-version-pdf="${version.id}" data-version-archivo="CERTIFICADO-${escapar(version.numeroCertificado || certificadoId)}-v${escapar(version.numeroVersion)}${version.esVigente ? '' : '-NO-VIGENTE'}.pdf" style="border:1px solid #bfdbfe;background:#eff6ff;color:#1d4ed8;border-radius:7px;padding:4px 8px;font-weight:700;cursor:pointer">PDF</button>`
          : '—'}
          </td>
        </tr>
      `).join('');
      const solicitudesHtml = (historial?.solicitudes || []).map((solicitud: any) => `
        <tr style="border-bottom:1px solid #e2e8f0">
          <td style="padding:7px 6px;font-weight:800">#${escapar(solicitud.id)}</td>
          <td style="padding:7px 6px">${escapar(solicitud.estado)}</td>
          <td style="padding:7px 6px;text-align:left">${escapar(nombreUsuario(solicitud.usuarioSolicitante))}</td>
          <td style="padding:7px 6px;text-align:left">${escapar(fechaHora(solicitud.fechaSolicitud))}</td>
          <td style="padding:7px 6px;text-align:left">${Array.isArray(solicitud.resultadoTecnico?.diferencias) ? `${solicitud.resultadoTecnico.diferencias.length} cambio(s)` : '—'}</td>
        </tr>
      `).join('');

      await Swal.fire({
        title: 'Historial de rectificaciones y duplicados',
        width: 860,
        html: `
          <div style="text-align:left;font-size:12px;color:#334155">
            <p style="font-weight:800;margin:0 0 6px">Certificado vigente: ${escapar(historial?.numeroVigente || certificadoId)}</p>
            <p style="margin:0 0 10px;color:#64748b">Cada rectificación o duplicado recibe un número nuevo y anula el anterior. La fecha de emisión original no cambia. El PDF de un certificado reemplazado se descarga marcado como anulado.</p>
            <p style="font-weight:900;margin:12px 0 5px">Versiones</p>
            <table style="width:100%;border-collapse:collapse;font-size:11px">
              <thead><tr style="background:#f1f5f9"><th style="padding:6px;text-align:left">Versión</th><th style="padding:6px;text-align:left">Número</th><th style="padding:6px;text-align:left">Estado</th><th style="padding:6px;text-align:left">Fecha aplicación</th><th style="padding:6px;text-align:left">Usuario</th><th style="padding:6px">PDF</th></tr></thead>
              <tbody>${versionesHtml || '<tr><td colspan="6" style="padding:10px;text-align:center;color:#94a3b8">Sin versiones registradas.</td></tr>'}</tbody>
            </table>
            <p style="font-weight:900;margin:16px 0 5px">Operaciones registradas</p>
            <table style="width:100%;border-collapse:collapse;font-size:11px">
              <thead><tr style="background:#f1f5f9"><th style="padding:6px;text-align:left">Solicitud</th><th style="padding:6px;text-align:left">Estado</th><th style="padding:6px;text-align:left">Solicitante</th><th style="padding:6px;text-align:left">Fecha</th><th style="padding:6px;text-align:left">Cambios</th></tr></thead>
              <tbody>${solicitudesHtml || '<tr><td colspan="5" style="padding:10px;text-align:center;color:#94a3b8">Sin operaciones registradas.</td></tr>'}</tbody>
            </table>
          </div>
        `,
        confirmButtonText: 'Cerrar',
        confirmButtonColor: '#07358F',
        didOpen: () => {
          Swal.getPopup()?.querySelectorAll<HTMLButtonElement>('[data-version-pdf]').forEach((boton) => {
            boton.addEventListener('click', () => {
              const versionId = Number(boton.dataset.versionPdf);
              void faregasRectificacionesApi.descargarPdfVersion(
                certificadoId,
                versionId,
                boton.dataset.versionArchivo
              ).catch((error: any) => {
                void Swal.fire('No se pudo descargar', error?.message || 'El PDF histórico no está disponible.', 'error');
              });
            });
          });
        }
      });
    } catch (error: any) {
      await Swal.fire('No se pudo obtener el historial', error?.message || 'Intente nuevamente.', 'error');
    }
  };

  const guardarRectificacion = async (modo: 'SOLICITUD' | 'DIRECTA') => {
    if (!certificadoId || !propuestaRectificacion || enviandoRectificacion) return;
    if (!contextoRectificacion?.permiteRectificar) {
      await Swal.fire(
        'Rectificación no disponible',
        contextoRectificacion?.motivosBloqueo?.join(' · ')
        || 'El certificado ya no admite cambios o existe una operación incompatible en curso.',
        'warning'
      );
      return;
    }
    if (!motivoRectificacion.trim()) {
      await Swal.fire('Motivo requerido', 'Describa el motivo de la rectificación antes de guardar los cambios.', 'warning');
      return;
    }
    if (!previewRectificacion || previewRectificacion.diferencias.length === 0) {
      await Swal.fire(
        'Sin cambios detectados',
        'Regrese al paso de datos técnicos y modifique al menos un campo antes de guardar la rectificación.',
        'warning'
      );
      return;
    }
    if (!idempotenciaRectificacionRef.current) {
      idempotenciaRectificacionRef.current = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (caracter) => {
          const aleatorio = Math.floor(Math.random() * 16);
          const valor = caracter === 'x' ? aleatorio : (aleatorio & 0x3) | 0x8;
          return valor.toString(16);
        });
    }

    if (modo === 'SOLICITUD') {
      const envio = await Swal.fire({
        title: '¿Enviar solicitud de rectificación?',
        text: `El ${contextoRectificacion.certificado.numeroCertificado} no cambia hasta que la solicitud sea aprobada y ejecutada.`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: 'Sí, enviar solicitud',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#07358F'
      });
      if (!envio.isConfirmed) return;
      setEnviandoRectificacion(true);
      try {
        const respuesta = await faregasRectificacionesApi.crearSolicitud(certificadoId, {
          motivo: motivoRectificacion.trim(),
          observaciones: observacionesRectificacion.trim() || null,
          datosPropuestos: propuestaRectificacion,
          idempotenciaClave: idempotenciaRectificacionRef.current
        });
        const solicitudId = respuesta?.data?.solicitud?.id;
        await Swal.fire({
          title: 'Solicitud registrada',
          text: `La solicitud${solicitudId ? ` #${solicitudId}` : ''} quedó pendiente de aprobación. El certificado sigue vigente sin cambios.`,
          icon: 'success',
          confirmButtonColor: '#07358F'
        });
        navigate(puedeVerSolicitudes(permisos) ? '/faregas/auditoria/solicitudes'
          : `/faregas/certificados/${certificadoId}/continuar?vista=consulta`, { replace: true });
      } catch (error: any) {
        await Swal.fire('No se pudo enviar la solicitud', error?.message || 'Intente nuevamente.', 'error');
      } finally {
        setEnviandoRectificacion(false);
      }
      return;
    }

    const confirmacion = await Swal.fire({
      title: '¿Guardar rectificación y emitir certificado?',
      text: `Se emitirá un certificado con número nuevo${previewRectificacion.numeroNuevo?.numeroPrevisto ? ` (${previewRectificacion.numeroNuevo.numeroPrevisto})` : ''} y el ${contextoRectificacion.certificado.numeroCertificado} quedará anulado por reemplazo. Se descuenta un correlativo y la hoja configurada. La fecha original, el comprobante y los pagos no cambian.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, guardar y emitir',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#dc2626'
    });
    if (!confirmacion.isConfirmed) return;

    setEnviandoRectificacion(true);
    try {
      const versionBase = contextoRectificacion.versiones.reduce(
        (ultima, version) => Math.max(ultima, Number(version.numeroVersion || 0)),
        1
      );
      const respuesta = await faregasRectificacionesApi.ejecutarDirecta(certificadoId, {
        motivo: motivoRectificacion.trim(),
        observaciones: observacionesRectificacion.trim() || null,
        datosPropuestos: propuestaRectificacion,
        idempotenciaClave: idempotenciaRectificacionRef.current,
        versionBase
      });
      await Swal.fire({
        title: 'Certificado rectificado',
        text: respuesta?.data?.resultado?.numeroCertificado
          ? `Se emitió el ${respuesta.data.resultado.numeroCertificado}. El ${contextoRectificacion.certificado.numeroCertificado} quedó anulado por reemplazo. La fecha original y el comprobante electrónico se conservan.`
          : 'Se emitió el certificado con su número nuevo. La fecha original y el comprobante electrónico se conservan.',
        icon: 'success',
        confirmButtonColor: '#07358F'
      });
      navigate(`/faregas/certificados/${certificadoId}/continuar?vista=consulta`, { replace: true });
    } catch (error: any) {
      await Swal.fire('No se pudo guardar la rectificación', error?.message || 'Intente nuevamente.', 'error');
    } finally {
      setEnviandoRectificacion(false);
    }
  };

  const irSiguientePaso = async () => {
    if (isSavingStep) return;
    if (modoRectificacion) {
      if (!contextoRectificacion?.permiteRectificar) {
        await Swal.fire(
          'Rectificación no disponible',
          contextoRectificacion?.motivosBloqueo?.join(' · ')
          || 'El certificado no está disponible para rectificación.',
          'warning'
        );
        return;
      }
      if (currentStepIndex === 0) {
        if (!certificadoId || !propuestaFormularioRectificacion) return;
        if (propuestaInicialRectificacion.current?.certificadoId !== certificadoId) {
          propuestaInicialRectificacion.current = { certificadoId, datos: propuestaFormularioRectificacion };
          idempotenciaRectificacionRef.current = null;
        }
        const siguiente = 1;
        setFurthestStepIndex((actual) => Math.max(actual, siguiente));
        setCurrentStepIndex(siguiente);
        return;
      }
      if (currentStepIndex === 1) {
        if (!certificadoId) {
          mostrarErroresPaso(['No se encontró el certificado a rectificar. Recargue la pantalla.']);
          return;
        }
        if (exigirDatosTecnicosCompletos()) return;
        if (!propuestaRectificacion || Object.keys(propuestaRectificacion).length === 0) {
          mostrarErroresPaso(['Modifique al menos un dato técnico para rectificar el certificado.']);
          return;
        }
        const siguiente = 2;
        setFurthestStepIndex((actual) => Math.max(actual, siguiente));
        setCurrentStepIndex(siguiente);
        return;
      }
      if (currentStepIndex === 2) {
        if (!previewRectificacion) {
          await Swal.fire('Previsualización pendiente', 'Espere a que se cargue la previsualización corregida antes de continuar.', 'info');
          return;
        }
        if (previewRectificacion.diferencias.length === 0) {
          await Swal.fire(
            'Sin cambios detectados',
            'Regrese al paso anterior y modifique al menos un dato técnico. El certificado original no debe reenviarse sin correcciones.',
            'warning'
          );
          return;
        }
        const siguiente = 3;
        setFurthestStepIndex((actual) => Math.max(actual, siguiente));
        setCurrentStepIndex(siguiente);
        return;
      }
      return;
    }
    if (modoEsquela && currentStepIndex === 0) {
      if (!certificadoId) {
        Swal.fire('Registro requerido', 'Busque la operación original y registre la certificación por esquela.', 'info');
        return;
      }
      if (!esquelaResumen?.documento) {
        mostrarErroresPaso(['Adjunte el documento de esquela antes de continuar.']);
        return;
      }
      setIsSavingStep(true);
      try {
        await persistirPaso(certificadoId, 'VEHICULO');
        setFurthestStepIndex((prev) => Math.max(prev, 1));
        setCurrentStepIndex(1);
      } catch (e: any) {
        Swal.fire('Error', mensajeErrorConEstadoHttp(e, 'No se pudo continuar con la certificación por esquela.'), 'error');
      } finally {
        setIsSavingStep(false);
      }
      return;
    }
    if (currentStepIndex === indicePaso('DATOS_INICIALES')) {
      const esInspeccionTaller = formCaja.tipo_flujo === 'TALLER_INSPECCION';
      if (!isConsultado && !esInspeccionTaller) {
        Swal.fire('Consulta requerida', 'Primero presione Consultar para validar los datos iniciales.', 'info');
        return;
      }
      if (bloquearPaso(validarDatosInicialesCampos(formCaja))) return;
      setIsSavingStep(true);
      try {
        let idBorrador = certificadoId;
        let borradorCreado = false;
        if (!idBorrador) {
          const res = await faregasCertificadosApi.crearBorrador({
            tipoCertificadoClave: formCaja.tipoCertificado,
            tarifaCodigo: formCaja.tarifaCodigo,
            placa: formCaja.placa,
            categoria: formCaja.categoria,
            tallerNombre: formCaja.tallerNombre,
            observaciones: ''
          });
          idBorrador = Number(res?.data?.id);
          if (!idBorrador) throw new Error('El servidor no devolvió el identificador del borrador.');
          setCertificadoId(idBorrador);
          borradorCreado = true;
        } else {
          await faregasCertificadosApi.actualizarBorrador(idBorrador, { tarifaCodigo: formCaja.tarifaCodigo });
          if (formCaja.tipo_flujo === 'TALLER_INSPECCION') {
            await faregasCertificadosApi.guardarTaller(idBorrador, { valores: { 'taller.nombre': formCaja.tallerNombre.trim() } });
          } else {
            await faregasCertificadosApi.guardarVehiculoBorrador(idBorrador, {
              placa: formCaja.placa,
              categoria: formCaja.categoria,
            });
          }
        }
        if (formCaja.tipoCertificado === 'GLP_ANUAL') {
          setFormGlp((prev: any) => ({ ...prev, modalidad: formCaja.modalidadCertificado }));
        } else if (formCaja.tipoCertificado === 'GNV_ANUAL') {
          setFormGnv((prev: any) => ({ ...prev, modalidad: formCaja.modalidadCertificado }));
        }
        setFormFacturacion((prev) => ({ ...prev, usarTitularPrincipalFac: false }));
        const tarifaResponse = await faregasCertificadosApi.obtenerPagos(idBorrador);
        aplicarResumenComercial(tarifaResponse.data);
        setLastSavedAt(new Date());
        await persistirPaso(idBorrador, 'VEHICULO');
        const pasoVehiculo = indicePaso('VEHICULO');
        setFurthestStepIndex(prev => Math.max(prev, pasoVehiculo));
        setCurrentStepIndex(pasoVehiculo);
        if (borradorCreado) {
          navigate(`/faregas/certificados/${idBorrador}/continuar`, { replace: true });
        }
      } catch (e: any) {
      Swal.fire('Error', mensajeErrorConEstadoHttp(e, 'No se pudo crear el borrador'), 'error');
      } finally {
        setIsSavingStep(false);
      }
    } else if (currentStepIndex < STEPS.length - 1) {
      if (STEPS[currentStepIndex].id === 'vehiculo') {
        // Antes esta rama exigía `certificadoId` para entrar. Si el borrador no
        // estaba disponible, la validación se saltaba entera y el paso avanzaba
        // igual. Ahora la ausencia de borrador bloquea con un aviso claro.
        if (!certificadoId) {
          mostrarErroresPaso(['No se encontró el borrador del certificado. Recargue la pantalla para poder continuar.']);
          return;
        }
        try {
          // La esquela conserva el chip de la operación original: no se selecciona otro.
          const chipResponse = modoEsquela ? { data: null as any } : await faregasCertificadosApi.obtenerChipBorrador(certificadoId);
          if (chipResponse.data?.requiereChip && !chipResponse.data?.seleccionado) {
            mostrarErroresPaso(['Escanee o escriba y valide el chip requerido antes de continuar.']);
            return;
          }
        } catch (e: any) {
          mostrarErroresPaso([e.message || 'No se pudo validar el chip seleccionado.']);
          return;
        }
        // Regla única: todo control visible y editable de Vehículo y Datos
        // Técnicos debe estar completo, tanto en formularios vehiculares como
        // en los formatos dinámicos de inspección de taller.
        if (exigirDatosTecnicosCompletos()) return;
        setIsSavingStep(true);
        try {
          await autosaveQueueRef.current.catch(() => undefined);
          if (formCaja.tipo_flujo === 'TALLER_INSPECCION') await guardarPasoTaller(certificadoId);
          else await guardarPasoVehiculo(certificadoId, true);
          await persistirPaso(certificadoId, 'PREVISUALIZACION');
        } catch (e: any) {
          Swal.fire('No se pudo guardar', mensajeErrorConEstadoHttp(e, 'Revise los datos del expediente técnico.'), 'error');
          return;
        } finally {
          setIsSavingStep(false);
        }
      } else if (STEPS[currentStepIndex].id === 'pago' && certificadoId) {
        if (pagosAgregados.some(pago => !pago.id)) {
          await Swal.fire('Cobro por confirmar', 'Confirma el dinero recibido antes de continuar.', 'warning');
          return;
        }
        // Un borrador histórico guardado en PAGO conserva esa pantalla, pero no
        // puede saltar los datos técnicos que ahora aparecen antes en el flujo.
        if (exigirDatosTecnicosCompletos(true)) return;
        if (bloquearPaso(validarDatosFacturacionCampos(formFacturacion))) return;
        if (bloquearPaso(validarPasoPago({
          tipoComprobante: formFacturacion.tipoDocFac,
          condicionPago: formFacturacion.condicionPagoFac,
          pagos: pagosAgregados,
          precioTotal,
          fechaInicioCredito: formFacturacion.fechaInicioCreditoFac,
          fechaVencimientoCredito: formFacturacion.fechaVencimientoFac,
          cuotas: cuotasCreditoResueltas,
          esCortesia: Boolean(descuentoAplicado?.autorizaGratuidad),
          descuentoActivo: Number(descuento) > 0 || Boolean(descuentoAplicado && Number(descuentoAplicado.importeDescuento) > 0),
          spotServicio: { naturalezaSpot: formCaja.spotNaturaleza, sujetoDetraccion: formCaja.spotSujetoDetraccion, codigoSpot: formCaja.spotCodigo, porcentajeSpot: formCaja.spotPorcentaje },
          tipoItemSpot: tipoItemSpotPago,
          umbralComercialSpot: maestrosPago?.politicaSpot?.umbralComercial,
        }))) return;
        setIsSavingStep(true);
        try {
          // Orden, cliente fiscal y plan de cuotas se guardan antes de cambiar
          // de paso. Así un crédito nunca llega a emisión sin fg_facturacion_cuota.
          await guardarPasoPagos(certificadoId);
          const cuotas = formFacturacion.condicionPagoFac === 'CREDITO' ? cuotasCreditoResueltas : [];
          if (formFacturacion.condicionPagoFac === 'CREDITO') {
            setFormFacturacion((prev) => {
              const sinCambios = JSON.stringify(prev.cuotasFac) === JSON.stringify(cuotas);
              return sinCambios ? prev : { ...prev, cuotasFac: cuotas };
            });
          }
          const facturacionGuardada = await faregasCertificadosApi.guardarFacturacion(
            certificadoId,
            construirPayloadFacturacion(cuotas)
          );
          setFacturacion(facturacionGuardada.data as FacturacionFaregas);
          await persistirPaso(certificadoId, 'FACTURACION');
          setMinimumEditableStepIndex(0);
        } catch (e: any) {
          if (e.codigo === 'PRODUCTO_FISCAL_CHIP_INVALIDO') {
            const productoChipId = Number(e.detalles?.productoChipId || resumenComercial?.productoChipId || 0);
            const resultado = await Swal.fire({
              icon: 'warning',
              title: 'Falta completar el producto fiscal del chip',
              html: '<p>No se registró ningún cobro y el borrador sigue intacto. El SKU elegido para el chip no tiene los datos tributarios obligatorios.</p><p style="margin-top:8px">Seleccione un producto fiscal válido para la sede; el serial físico se escaneará después, en Datos del taller.</p>',
              showCancelButton: true,
              confirmButtonText: 'Configurar producto fiscal',
              cancelButtonText: 'Cerrar',
              confirmButtonColor: '#07358F',
            });
            if (resultado.isConfirmed) {
              const productoParam = productoChipId ? `&producto=${productoChipId}` : '';
              navigate(`/faregas/chips?tab=productos${productoParam}`);
            }
            return;
          }
          Swal.fire('No se pudo guardar el pago', mensajeErrorConEstadoHttp(e, 'Revise los medios de pago.'), 'error');
          return;
        } finally {
          setIsSavingStep(false);
        }
      } else if (STEPS[currentStepIndex].id === 'previsualizacion' && certificadoId) {
        if (exigirDatosTecnicosCompletos(true)) return;
        await persistirPaso(certificadoId, 'PAGO');
      }
      const siguiente = currentStepIndex + 1;
      setFurthestStepIndex(prev => Math.max(prev, siguiente));
      setCurrentStepIndex(siguiente);
    }
  };

  const irAtrasOStep = async (destino: number) => {
    if (isSavingStep || destino < minimumEditableStepIndex || destino >= currentStepIndex || destino > furthestStepIndex) return;
    if (modoRectificacion) {
      setCurrentStepIndex(destino);
      return;
    }
    if (STEPS[currentStepIndex].id === 'facturacion' && retrocesoBloqueadoPorEmision) {
      await Swal.fire(
        'Edición bloqueada',
        'El comprobante o certificado ya inició su emisión. No puede modificar los datos asociados a esta operación.',
        'warning',
      );
      return;
    }
    if (STEPS[currentStepIndex].id === 'vehiculo' && certificadoId) {
      setIsSavingStep(true);
      try {
        await autosaveQueueRef.current.catch(() => undefined);
        if (formCaja.tipo_flujo === 'TALLER_INSPECCION') await guardarPasoTaller(certificadoId);
        else await guardarPasoVehiculo(certificadoId);
      } catch (e: any) {
        Swal.fire('No se pudo guardar', mensajeErrorConEstadoHttp(e, 'No se cambió de paso para evitar perder información.'), 'error');
        return;
      } finally {
        setIsSavingStep(false);
      }
    } else if (STEPS[currentStepIndex].id === 'pago' && certificadoId) {
      setIsSavingStep(true);
      try {
        await autosaveQueueRef.current.catch(() => undefined);
        while (true) {
          try {
            await guardarPasoPagoCompleto(certificadoId);
            autosaveControlRef.current.confirmar('PAGO', snapshotPagoAutosave);
            setLastSavedAt(new Date());
            setSaveError('');
            break;
          } catch (e: any) {
            const mensaje = mensajeErrorConEstadoHttp(e, 'No se pudieron guardar los pagos.');
            setSaveError(mensaje);
            autosaveControlRef.current.fallar('PAGO', snapshotPagoAutosave);
            const decision = await Swal.fire({
              icon: 'error',
              title: 'No se pudo guardar el pago',
              text: `${mensaje} Los datos siguen en pantalla. Puede reintentar, quedarse o volver al paso anterior sin guardar.`,
              showDenyButton: true,
              showCancelButton: true,
              confirmButtonText: 'Reintentar',
              denyButtonText: 'Volver sin guardar',
              cancelButtonText: 'Quedarme',
              confirmButtonColor: '#07358F',
              denyButtonColor: '#b91c1c',
            });
            if (decision.isDenied) {
              setCurrentStepIndex(destino);
              return;
            }
            if (!decision.isConfirmed) return;
          }
        }
      } catch (e: any) {
        Swal.fire('No se pudo guardar', mensajeErrorConEstadoHttp(e, 'Los datos siguen en pantalla. Puede reintentar o volver sin guardar.'), 'error');
        return;
      } finally {
        setIsSavingStep(false);
      }
    } else if (STEPS[currentStepIndex].id === 'facturacion' && certificadoId) {
      const tieneDatosFacturacion = Boolean(formFacturacion.nroDocFac?.trim() || formFacturacion.razonSocialFac?.trim() || formFacturacion.direccionFac?.trim());
      if (tieneDatosFacturacion) {
        setIsSavingStep(true);
        try {
          const payloadFact = construirPayloadFacturacion();
          await faregasCertificadosApi.guardarFacturacion(certificadoId, payloadFact);
          autosaveControlRef.current.confirmar('FACTURACION', snapshotFacturacionAutosave);
        } catch (e: any) {
          const res = await Swal.fire({
            title: 'Facturación Incompleta',
            text: `${mensajeErrorConEstadoHttp(e, 'Los datos de facturación no son válidos.')}\n\n¿Desea omitir el guardado y cambiar de paso?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Sí, cambiar sin guardar',
            cancelButtonText: 'No, corregir datos',
          });
          if (!res.isConfirmed) {
            setIsSavingStep(false);
            return;
          }
        } finally {
          setIsSavingStep(false);
        }
      }
    }
    setCurrentStepIndex(destino);
  };

  const irPasoAnterior = () => irAtrasOStep(currentStepIndex - 1);

  const navegarConFlecha = React.useEffectEvent((direccion: 'ANTERIOR' | 'SIGUIENTE') => {
    if (soloLectura) {
      setCurrentStepIndex((actual) => Math.max(0, Math.min(STEPS.length - 1, actual + (direccion === 'SIGUIENTE' ? 1 : -1))));
      return;
    }
    if (modoRectificacion) {
      setCurrentStepIndex((actual) => Math.max(
        0,
        Math.min(furthestStepIndex, STEPS.length - 1, actual + (direccion === 'SIGUIENTE' ? 1 : -1))
      ));
      return;
    }
    if (direccion === 'SIGUIENTE') {
      void irSiguientePaso();
    } else {
      irPasoAnterior();
    }
  });

  // Navegación por teclado. Se registra después de construir ambos manejadores
  // para que siempre utilice las validaciones y el estado de la vista actual.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const tagName = (event.target as HTMLElement).tagName;
      if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') return;

      if (event.key === 'ArrowRight') {
        navegarConFlecha('SIGUIENTE');
      } else if (event.key === 'ArrowLeft') {
        navegarConFlecha('ANTERIOR');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const evaluacionSpotActual = React.useMemo(() => evaluarSpotWizard({
    tipoComprobante: formFacturacion.tipoDocFac,
    total: precioTotal,
    esCortesia: Boolean(descuentoAplicado?.autorizaGratuidad),
    servicio: { naturalezaSpot: formCaja.spotNaturaleza, sujetoDetraccion: formCaja.spotSujetoDetraccion, codigoSpot: formCaja.spotCodigo, porcentajeSpot: formCaja.spotPorcentaje },
    tipoItem: tipoItemSpotPago,
    umbralComercial: maestrosPago?.politicaSpot?.umbralComercial,
  }), [formFacturacion.tipoDocFac, precioTotal, descuentoAplicado, formCaja.spotNaturaleza, formCaja.spotSujetoDetraccion, formCaja.spotCodigo, formCaja.spotPorcentaje, tipoItemSpotPago, maestrosPago?.politicaSpot?.umbralComercial]);

  const esCreditoFac = formFacturacion.condicionPagoFac === 'CREDITO';
  const totalExigibleCaja = descuentoAplicado?.autorizaGratuidad
    ? 0
    : (esCreditoFac && evaluacionSpotActual.aplica ? evaluacionSpotActual.netoCobrar : precioTotal);
  const montoPendiente = Math.max(0, totalExigibleCaja - pagosAgregados.reduce((sum, p) => sum + parseFloat(p.importe || '0'), 0));

  // Efecto para auto-llenar pagos de Cortesía u otros que dejan el total en 0
  useEffect(() => {
    if (modoEsquela || currentStepIndex !== indicePaso('PAGO') || !maestrosPago || !formCaja.descuentoObj || montoPendiente !== 0) {
      return;
    }

    setFormPago((prev) => ({ ...prev, importe: '0' }));
    // Si el precio total es 0, no deben conservarse pagos de una tarifa anterior.
    if (precioTotal === 0 && pagosAgregados.length > 0) {
      setPagosAgregados([]);
    }
  }, [currentStepIndex, formCaja.descuentoObj, maestrosPago, precioTotal, montoPendiente, pagosAgregados.length, indicePaso, modoEsquela]);

  const handleAgregarPago = async () => {
    if (!formPago.importe || isNaN(parseFloat(formPago.importe)) || parseFloat(formPago.importe) <= 0) {
      alert('Ingrese un importe válido mayor a 0.');
      return;
    }

    const importeNumerico = parseFloat(formPago.importe);

    if (pagoTab === 'BANCO') {
      if (!formPago.entidadFinancieraKey || !formPago.cuentaCorrienteKey || !formPago.nroOperacion || !formPago.fechaDeposito) {
        alert('Complete todos los campos del banco.');
        return;
      }
    } else if (pagoTab === 'TARJETA') {
      const selected = maestrosPago?.tarjetas?.find(t => t.key === formPago.tarjetaKey);
      const nameUpper = selected ? selected.nombre.toUpperCase() : '';
      const isYapePlin = nameUpper.includes('YAPE') || nameUpper.includes('PLIN');
      const requiereModalidad = Boolean(selected) && !isYapePlin;

      if (!formPago.tarjetaKey || !formPago.nroOperacion) {
        alert('Complete los campos obligatorios de la tarjeta.');
        return;
      }
      if (requiereModalidad && !formPago.modalidadTarjeta) {
        alert('Seleccione si la operación fue con tarjeta de débito o crédito.');
        return;
      }
      if (isYapePlin) {
        const len = formPago.nroOperacion.trim().length;
        if (len < 4 || len > 10) {
          alert('El Nro de Operación de Yape/Plin debe tener entre 4 y 10 dígitos.');
          return;
        }
      }
    }

    let montoPendienteReal = montoPendiente;
    if (editingPagoIndex !== null) {
      montoPendienteReal += parseFloat(pagosAgregados[editingPagoIndex].importe || '0');
    }

    if (importeNumerico > montoPendienteReal) {
      alert(`El importe ingresado (S/ ${importeNumerico.toFixed(2)}) es mayor al monto pendiente (S/ ${montoPendienteReal.toFixed(2)}).`);
      return;
    }

    const nuevoPago: PagoAgregado = {
      tipo: pagoTab,
      ...formPago,
      importe: importeNumerico.toFixed(2),
      nroOperacion: formPago.nroOperacion?.trim() || ''
    };

    if (editingPagoIndex !== null) {
      const nuevosPagos = [...pagosAgregados];
      nuevosPagos[editingPagoIndex] = nuevoPago;
      setPagosAgregados(nuevosPagos);
      setEditingPagoIndex(null);
    } else {
      setPagosAgregados([...pagosAgregados, nuevoPago]);
    }

    // Reset form
    setFormPago({
      importe: '',
      tarjetaKey: '',
      modalidadTarjeta: '',
      entidadFinancieraKey: '',
      cuentaCorrienteKey: '',
      nroOperacion: '',
      fechaDeposito: fechaLocalIso()
    });
  };

  // El guardado automático espera 1,2 s. Si se vuelve de CRÉDITO y se elige un descuento antes, el servidor lo rechazaría.
  const sincronizarPagoAntesDeDescuento = async () => {
    await autosaveQueueRef.current.catch(() => undefined);
    if (!certificadoId || precioTotal <= 0 || formFacturacion.condicionPagoFac !== 'CONTADO'
      || !autosaveControlRef.current.tieneCambiosPendientes('PAGO', snapshotPagoAutosave)) return;
    await guardarPasoPagos(certificadoId);
    autosaveControlRef.current.confirmar('PAGO', snapshotPagoAutosave);
  };

  const eliminarPago = async (index: number) => {
    if (!pagosAgregados[index] || pagosAgregados[index].id || isSavingStep || reversionEnCurso.current) return;
    const nuevosPagos = [...pagosAgregados];
    nuevosPagos.splice(index, 1);
    if (!certificadoId) {
      setPagosAgregados(nuevosPagos);
      return;
    }
    reversionEnCurso.current = true;
    setIsSavingStep(true);
    try {
      await autosaveQueueRef.current;
      await guardarPasoPagos(certificadoId, false, nuevosPagos, true);
      setPagosAgregados(nuevosPagos);
    } catch (error) {
      await Swal.fire('No se pudo quitar el pago preparado', error instanceof Error ? error.message : 'Recarga el borrador antes de reintentar.', 'warning');
    } finally {
      reversionEnCurso.current = false;
      setIsSavingStep(false);
    }
  };

  const reversionEnCurso = React.useRef(false);
  const revertirPagoBorrador = async (index: number) => {
    const pago = pagosAgregados[index];
    if (!pago?.id || !certificadoId || certificadoEstado !== 'BORRADOR' || reversionEnCurso.current || isSavingStep) return;
    reversionEnCurso.current = true;
    try {
      const confirmacion = await Swal.fire<string>({
        title: 'Corregir cobro confirmado',
        text: 'Indica por qué el cobro se registró por error. Esta corrección no devuelve dinero ni revierte una operación bancaria.',
        icon: 'warning',
        input: 'textarea',
        inputLabel: 'Motivo obligatorio',
        inputAttributes: { maxlength: '500' },
        inputValidator: valor => !valor.trim() ? 'Ingresa el motivo de la corrección.' : undefined,
        showCancelButton: true,
        confirmButtonText: 'Confirmar corrección',
        cancelButtonText: 'Cancelar'
      });
      if (!confirmacion.isConfirmed || !confirmacion.value) return;
      setIsSavingStep(true);
      await autosaveQueueRef.current;
      const result = await faregasCertificadosApi.revertirCobroBorrador(certificadoId, String(pago.id), confirmacion.value.trim());
      setPagosAgregados(prev => [...mapearPagos(result.data.pagos), ...prev.filter(item => !item.id)]);
      aplicarResumenComercial(result.data);
      setLastSavedAt(new Date());
    } catch (error) {
      await Swal.fire('No se pudo corregir el cobro', error instanceof Error ? error.message : 'Recarga el borrador y comprueba los pagos antes de reintentar.', 'warning');
    } finally {
      reversionEnCurso.current = false;
      setIsSavingStep(false);
    }
  };

  // Un 409 al salir puede venir de una emisión confirmada en el servidor cuya respuesta no llegó, o hecha en otra
  // pestaña. Se consulta el estado real; si sigue en BORRADOR (o no se pudo consultar) el error se muestra como siempre.
  const reconocerBorradorCerrado = async (error: any) => {
    if (Number(error?.status) !== 409 || !certificadoId) return false;
    try {
      const estado = (await faregasCertificadosApi.obtenerBorradorCompleto(certificadoId))?.data?.estado;
      if (!estado || estado === 'BORRADOR') return false;
      cerrarBorrador(estado);
      return true;
    } catch {
      return false;
    }
  };

  const salirAlInicio = async () => {
    if (!certificadoId || (soloLectura && !modoRectificacion)) {
      // Sin borrador abierto (registro nuevo, emitido, anulado o en consulta) no hay nada que guardar.
      navigate('/faregas/inicio');
      return;
    }
    if (modoRectificacion) {
      navigate(vieneDeSolicitudes ? '/faregas/auditoria/solicitudes' : `/faregas/certificados/${certificadoId}/continuar?vista=consulta`);
      return;
    }
    setIsSavingStep(true);
    setSaveError('');
    try {
      try {
        await autosaveQueueRef.current;
      } catch {
        // La escritura rechazada se reintentará con el snapshot actual si aún
        // hay cambios. No se marca como guardado ni se oculta un fallo real.
        autosaveQueueRef.current = Promise.resolve();
      }

      const bloqueActual = currentStepIndex === indicePaso('FACTURACION')
        ? 'FACTURACION'
        : currentStepIndex === indicePaso('PAGO') ? 'PAGO' : 'VEHICULO';
      const snapshotActual = bloqueActual === 'FACTURACION'
        ? snapshotFacturacionAutosave
        : bloqueActual === 'PAGO' ? snapshotPagoAutosave : snapshotVehiculoAutosave;
      const hayCambios = currentStepIndex <= indicePaso('VEHICULO')
        ? autosaveControlRef.current.tieneCambiosPendientes('VEHICULO', snapshotVehiculoAutosave)
        : currentStepIndex === indicePaso('PAGO')
          ? autosaveControlRef.current.tieneCambiosPendientes('PAGO', snapshotPagoAutosave)
          : currentStepIndex === indicePaso('FACTURACION')
            ? autosaveControlRef.current.tieneCambiosPendientes('FACTURACION', snapshotFacturacionAutosave)
          : false;

      if (!hayCambios) {
        setSaveError('');
        navigate('/faregas/inicio');
        return;
      }

      const guardarPasoActual = async () => {
        if (currentStepIndex === indicePaso('DATOS_INICIALES')) {
          await faregasCertificadosApi.actualizarBorrador(certificadoId, { tarifaCodigo: formCaja.tarifaCodigo });
          if (formCaja.tipo_flujo === 'TALLER_INSPECCION') {
            await faregasCertificadosApi.guardarTaller(certificadoId, { valores: { 'taller.nombre': formCaja.tallerNombre.trim() } });
          } else {
            await faregasCertificadosApi.guardarVehiculoBorrador(certificadoId, { placa: formCaja.placa, categoria: formCaja.categoria });
          }
        } else if (currentStepIndex === indicePaso('PAGO') && precioTotal > 0) {
          await guardarPasoPagoCompleto(certificadoId);
        } else if (currentStepIndex === indicePaso('FACTURACION')) {
          await faregasCertificadosApi.guardarFacturacion(certificadoId, construirPayloadFacturacion());
        } else if (currentStepIndex === indicePaso('VEHICULO')) {
          if (formCaja.tipo_flujo === 'TALLER_INSPECCION') await guardarPasoTaller(certificadoId);
          else await guardarPasoVehiculo(certificadoId);
        }
      };

      while (true) {
        try {
          await guardarPasoActual();
          autosaveControlRef.current.confirmar(bloqueActual, snapshotActual);
          setLastSavedAt(new Date());
          setSaveError('');
          navigate('/faregas/inicio');
          return;
        } catch (e: any) {
          if (await reconocerBorradorCerrado(e)) {
            navigate('/faregas/inicio');
            return;
          }
          const mensaje = mensajeErrorConEstadoHttp(e, 'No se pudieron guardar los cambios pendientes.');
          setSaveError(mensaje);
          autosaveControlRef.current.fallar(bloqueActual, snapshotActual);
          const decision = await Swal.fire({
            icon: 'error',
            title: 'No se pudieron guardar los cambios',
            text: `${mensaje} Puede reintentar, permanecer en el borrador o salir descartando únicamente los cambios locales no guardados.`,
            showDenyButton: true,
            showCancelButton: true,
            confirmButtonText: 'Reintentar guardado',
            denyButtonText: 'Salir descartando',
            cancelButtonText: 'Permanecer',
            confirmButtonColor: '#07358F',
            denyButtonColor: '#b91c1c',
          });
          if (decision.isDenied) {
            navigate('/faregas/inicio');
            return;
          }
          if (!decision.isConfirmed) return;
        }
      }
    } finally {
      setIsSavingStep(false);
    }
  };

  const puedeAnularBorrador = Boolean(certificadoId)
    && certificadoEstado === 'BORRADOR'
    && (currentStepIndex < indicePaso('FACTURACION') || (!modoEsquela && !retrocesoBloqueadoPorEmision));

  const anularBorrador = async () => {
    if (!certificadoId || !puedeAnularBorrador) return;
    const confirmacion = await Swal.fire({
      icon: 'warning',
      title: '¿Deseas anular este borrador?',
      text: 'Esta acción conservará el registro pero ya no podrá continuarse.',
      showCancelButton: true,
      confirmButtonText: 'Anular borrador',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#dc2626',
    });
    if (!confirmacion.isConfirmed) return;

    setIsSavingStep(true);
    try {
      await autosaveQueueRef.current.catch(() => undefined);
      await faregasCertificadosApi.anularBorrador(certificadoId);
      cerrarBorrador('ANULADO');
      navigate('/faregas/inicio');
      void Swal.fire({ icon: 'success', title: `Borrador N.º ${certificadoId} anulado correctamente`, confirmButtonColor: '#07358F' });
    } catch (e: any) {
      await Swal.fire('No se pudo anular', mensajeErrorConEstadoHttp(e, 'No se pudo anular el borrador.'), 'error');
    } finally {
      setIsSavingStep(false);
    }
  };

  useEffect(() => {
    const advertirSalida = (event: BeforeUnloadEvent) => {
      if (!isSavingStep && !saveError) return;
      event.preventDefault();
    };
    window.addEventListener('beforeunload', advertirSalida);
    return () => window.removeEventListener('beforeunload', advertirSalida);
  }, [isSavingStep, saveError]);

  if (modoRectificacion && (loadingRegistro || loadingContextoRectificacion)) {
    return <div className="p-8 text-center text-slate-500">Cargando certificado original y condiciones de rectificación…</div>;
  }

  const errorInicializacion = error || errorContextoRectificacion;
  if (modoRectificacion && errorInicializacion) {
    return (
      <div className="w-full rounded-xl border border-red-200 bg-red-50 p-8 text-center shadow-sm">
        <h2 className="text-lg font-black text-red-800">No se pudo iniciar la rectificación</h2>
        <p className="mt-3 text-sm font-semibold text-red-700">{errorInicializacion}</p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-lg border border-red-300 bg-white px-5 py-2 text-xs font-black text-red-700"
          >
            Reintentar
          </button>
          <button
            type="button"
            onClick={() => navigate(vieneDeSolicitudes ? '/faregas/auditoria/solicitudes' : certificadoId ? `/faregas/certificados/${certificadoId}/continuar?vista=consulta` : '/faregas/inicio')}
            className="rounded-lg bg-fg-azul px-5 py-2 text-xs font-black text-white"
          >
            Volver sin guardar
          </button>
        </div>
      </div>
    );
  }

  if (notaCreditoTotal && certificadoId) {
    return (
      <AvisoNotaCredito
        numero={numeroCertificadoOficial}
        nota={notaCreditoTotal}
        onVerNota={() => void abrirPdfNotaCreditoNubefact(certificadoId, notaCreditoTotal.id)}
        onVolver={() => navigate('/faregas/inicio')}
      />
    );
  }

  if (loading && currentStepIndex === indicePaso('DATOS_INICIALES')) {
    return <div className="p-8 text-center text-slate-500">Cargando opciones...</div>;
  }

  if (error) {
    return <div className="p-8 text-center text-red-500">{error}</div>;
  }

  if (!pasoActual) {
    return <div className="p-8 text-center text-slate-500">Inicializando el paso de rectificación…</div>;
  }

  const rectificacionIncompleta = enviandoRectificacion || !contextoRectificacion?.permiteRectificar || !motivoRectificacion.trim()
    || !previewRectificacion || previewRectificacion.diferencias.length === 0;
  const pasoPosteriorADatosTecnicos = currentStepIndex >= indicePaso('PREVISUALIZACION');
  const datosTecnicosIncompletos = !soloLectura
    && pasoPosteriorADatosTecnicos
    && (() => {
      const { campos, resumen } = obtenerErroresDatosTecnicos();
      return Object.keys(campos).length > 0 || resumen.length > 0;
    })();

  const volverACorregirDatosTecnicos = () => {
    exigirDatosTecnicosCompletos(true);
  };

  return (
    <div className="faregas-certificate-wizard w-full bg-white rounded-xl shadow-sm border-t-[4px] border-solid border-t-fg-dorado overflow-hidden flex flex-col">

      {/* Header / Stepper */}
      <div className="bg-fg-superficie border-b border-fg-azul/10 p-4 sm:px-6">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={salirAlInicio}
            className="p-1.5 text-slate-400 hover:text-fg-azul hover:bg-slate-100 rounded-full transition"
            title="Volver"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <FaregasTitle as="h2" className="text-slate-800 capitalize">
            {modoRectificacion ? 'Rectificar Certificado' : soloLectura ? 'Consulta de Certificado' : 'Nuevo Certificado'}
          </FaregasTitle>
          {certificadoId && (
            <div className="ml-auto flex items-center gap-2 rounded-full border border-blue-100 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-600 shadow-sm">
              {modoRectificacion ? <FilePenLine className="h-3.5 w-3.5 text-red-600" /> : soloLectura ? <Eye className="h-3.5 w-3.5 text-fg-azul" /> : isSavingStep ? <Loader2 className="h-3.5 w-3.5 animate-spin text-fg-azul" /> : <Save className={`h-3.5 w-3.5 ${saveError ? 'text-red-600' : 'text-green-600'}`} />}
              <span>{modoRectificacion ? 'Certificado emitido' : soloLectura ? certificadoEstado : 'BORRADOR'} #{certificadoId}</span>
              <span className="text-slate-300">|</span>
              <span className={saveError ? 'text-red-600' : ''}>{modoRectificacion ? 'Sin cambios hasta aprobar' : soloLectura ? 'Solo lectura' : isSavingStep ? 'Guardando…' : saveError ? 'Error al guardar' : lastSavedAt ? `GUARDADO ${lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'CARGADO'}</span>
            </div>
          )}
        </div>

        <div className="relative grid grid-cols-2 gap-2 sm:flex sm:items-center sm:justify-between">
          <div className="absolute left-0 top-1/2 -z-10 hidden h-1 w-full -translate-y-1/2 bg-slate-200 sm:block">
            <div
              className="h-full bg-gold-3d transition-all duration-500"
              style={{ width: `${(currentStepIndex / (STEPS.length - 1)) * 100}%` }}
            ></div>
          </div>

          {STEPS.map((step, index) => {
            const StepIcon = step.icon;
            const isActive = index === currentStepIndex;
            const isCompleted = index < currentStepIndex;

            return (
              <button
                key={step.id}
                type="button"
                onClick={() => soloLectura ? setCurrentStepIndex(index) : irAtrasOStep(index)}
                disabled={!soloLectura && (index >= currentStepIndex || index < minimumEditableStepIndex || isSavingStep || (currentStepIndex === indicePaso('FACTURACION') && index < currentStepIndex && retrocesoBloqueadoPorEmision))}
                className={`flex min-w-0 flex-col items-center gap-2 bg-fg-superficie px-2 ${soloLectura || (index < currentStepIndex && index >= minimumEditableStepIndex && !isSavingStep && !retrocesoBloqueadoPorEmision) ? 'cursor-pointer' : 'cursor-default'}`}
                title={soloLectura ? `Consultar ${step.label}` : retrocesoBloqueadoPorEmision && currentStepIndex === indicePaso('FACTURACION') && index < currentStepIndex ? 'El comprobante o certificado ya inició su emisión' : index < minimumEditableStepIndex ? 'Este paso no es editable' : index < currentStepIndex ? `Volver a ${step.label}` : index === currentStepIndex ? 'Paso actual' : 'Complete el paso anterior'}
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${isActive ? 'bg-fg-azul text-white shadow-md ring-4 ring-blue-100' :
                    isCompleted ? 'bg-gold-3d shadow-sm border-none' :
                      'bg-white text-slate-400 border-2 border-slate-200'
                    }`}
                >
                  {isCompleted ? <CheckCircle2 className="w-4 h-4" /> : <StepIcon className="w-4 h-4" />}
                </div>
                <span className={`mt-1 break-words text-center ${isActive ? 'text-fg-azul' : isCompleted ? 'text-amber-800' : 'text-slate-500'}`}>
                  {step.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Content Area */}
      <div className="p-5 sm:p-6 lg:p-8">
        {soloLectura && <p className="mb-4 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-800">Consulta de solo lectura. Puede recorrer todos los pasos sin modificar el registro.</p>}
        {modoRectificacion && (
          <div className="mb-4 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
            <FilePenLine className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-600" />
            <p>
              {puedeRectificarDirectamente
                ? 'Los cambios se aplicarán únicamente al confirmar.'
                : 'Los cambios se enviarán como solicitud y solo se aplicarán cuando sea aprobada y ejecutada.'} No se emitirá ningún comprobante,
              no se registrarán pagos y el certificado rectificado recibirá un número DG nuevo.
            </p>
          </div>
        )}
        {advertenciaRecuperacion && (
          <Alert tipo="aviso">
            {advertenciaRecuperacion}
          </Alert>
        )}
        {reemplazos.length > 0 && <div className="mb-4"><AvisoReemplazos reemplazos={reemplazos} /></div>}
        <PanelResumenErroresWizard
          errores={estructurarErroresPaso(errores)}
          onEnfocarCampo={enfocarCampo}
          onCerrar={limpiarErroresPaso}
        />
        <fieldset disabled={soloLectura} className="faregas-formulario-operativo m-0 min-w-0 w-full border-0 p-0"
          onKeyDownCapture={manejarNavegacionFormulario}
          onClickCapture={soloLectura ? (event) => { event.preventDefault(); event.stopPropagation(); } : undefined}
          onSubmitCapture={soloLectura ? (event) => { event.preventDefault(); event.stopPropagation(); } : undefined}>
          {modoRectificacion && currentStepIndex === 0 && (
            <div className="space-y-5 animate-in fade-in slide-in-from-bottom-4">
              <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-5 shadow-sm">
                <div>
                  <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">Certificado original</p>
                  <h3 className="mt-1 text-2xl font-black text-slate-900">
                    {contextoRectificacion?.certificado.numeroCertificado || numeroCertificadoOficial || 'Cargando…'}
                  </h3>
                  <p className="mt-1 text-sm font-semibold text-slate-600">
                    {contextoRectificacion?.certificado.tipoNombre || formCaja.tipoCertificado}
                    {' · '}
                    {contextoRectificacion?.certificado.plantaNombre || plantaNombre}
                    {' · '}
                    {contextoRectificacion?.certificado.empresaNombre || 'FAREGAS'}
                  </p>
                </div>
                <StatusBadge tono="exito">
                  {contextoRectificacion?.certificado.estado || certificadoEstado}
                </StatusBadge>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">Fecha de emisión original</p>
                  <p className="mt-1 text-lg font-black text-slate-900">{String(contextoRectificacion?.certificado.fechaEmision || '—').replace(/^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/, '$3/$2/$1')}</p>
                  <p className="mt-1 text-xs font-semibold text-emerald-700">Se conserva sin cambios</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">Número DG</p>
                  <p className="mt-1 text-lg font-black text-slate-900">{contextoRectificacion?.certificado.numeroCertificado || '—'}</p>
                  <p className="mt-1 text-xs font-semibold text-amber-700">
                    {contextoRectificacion?.numeroNuevo?.numeroPrevisto ? `Se reemplazará por el ${contextoRectificacion.numeroNuevo.numeroPrevisto}` : 'Recibirá un número nuevo'}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">Comprobante asociado</p>
                  <p className="mt-1 text-sm font-black text-slate-900">
                    {contextoRectificacion?.comprobanteAsociado
                      ? `${(contextoRectificacion.comprobanteAsociado as any).tipo_comprobante || ''} ${(contextoRectificacion.comprobanteAsociado as any).nro_comprobante || ''}`.trim() || 'Asociado'
                      : 'Sin comprobante'}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-slate-500">No se anula ni se reemite</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">Versiones registradas</p>
                  <p className="mt-1 text-lg font-black text-slate-900">{contextoRectificacion?.versiones.length || 0}</p>
                  <button type="button" onClick={() => void verHistorialRectificacion()} className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:underline">
                    <History className="h-3.5 w-3.5" /> Ver historial
                  </button>
                </div>
              </div>

              {contextoRectificacion && !contextoRectificacion.permiteRectificar && (
                <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm font-bold text-red-800">
                  <p className="flex items-center gap-2 font-black"><History className="h-4 w-4" /> Certificado no disponible para rectificación</p>
                  <p className="mt-1 font-semibold">{contextoRectificacion.motivosBloqueo.join(' · ')}</p>
                </div>
              )}

              <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5">
                <h4 className="text-sm font-black uppercase tracking-wider text-blue-900">Qué puede corregirse</h4>
                <p className="mt-2 text-sm font-semibold text-blue-900">
                  Datos del vehículo, titular, marca, modelo, motor, VIN/serie, categoría, combustible, año, cilindrada,
                  datos técnicos GLP/GNV, componentes, verificaciones, taller y observaciones. Los datos comerciales, fiscales,
                  de pago y el comprobante electrónico no forman parte de esta rectificación.
                </p>
                <p className="mt-2 text-xs font-semibold text-blue-800">
                  La corrección se emite como un certificado nuevo que reemplaza al actual. Si el dato ya fue comunicado a una entidad externa
                  (por ejemplo MTC o SUNARP), deberá tramitarse también por el canal oficial correspondiente.
                </p>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs font-semibold text-amber-900">
                <p className="font-black">Flujo obligatorio</p>
                <p className="mt-1">Edición → previsualización → confirmación directa. La fecha real de rectificación se registra sólo en el historial; el PDF corregido conserva la fecha original, lleva un número nuevo e indica a cuál reemplaza.</p>
              </div>
            </div>
          )}
          {!modoRectificacion && soloLectura && certificadoEstado === 'ANULADO' && (
            <AvisoCertificadoAnulado numero={numeroCertificadoOficial} {...datosAnulacion} />
          )}
          {!modoRectificacion && pasoActual.id === 'datos_iniciales' && !certificadoId && (
            <SelectorTipoOperacion
              valor={tipoOperacion}
              onCambiar={setTipoOperacion}
              puedeEsquela={permisos.includes(PERMISOS_ESQUELA.REGISTRAR)}
              bloqueado={isSavingStep}
            />
          )}
          {modoEsquela && pasoActual.id === 'datos_iniciales' && (
            <EsquelaDatosIniciales
              certificadoId={certificadoId ?? null}
              resumen={esquelaResumen}
              soloLectura={soloLectura}
              onCreado={(nuevoId) => {
                setCertificadoId(nuevoId);
                navigate(`/faregas/certificados/${nuevoId}/continuar`, { replace: true });
              }}
              onResumen={setEsquelaResumen}
            />
          )}
          {!modoRectificacion && !modoEsquela && pasoActual.id === 'datos_iniciales' && (
            <CajaStep
              key={plantaSeleccionada}
              plantaSeleccionada={plantaSeleccionada}
              plantaNombre={plantaNombre}
              formCaja={formCaja}
              setFormCaja={setFormCaja}
              certificadoId={certificadoId}
              consultaRealizada={isConsultado}
              consultando={isSavingStep}
              erroresCampo={errores}
              onCorregirCampo={limpiarErrorCampo}
              onConsultar={consultarDatosIniciales}
              onInvalidarConsulta={() => {
                setIsConsultado(false);
                setDescuento(0);
                setDescuentoAplicado(null);
                setPrecioTotal(precioSubtotal + Number(resumenComercial?.precioChip || 0));
              }}
            />
          )}
          {modoEsquela && pasoActual.id === 'vehiculo' && (
            <p className="mb-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              Chip: se conserva el de la operación original ({esquelaResumen?.chip?.numeroChip || 'sin chip'}). No se consume otro chip.
            </p>
          )}
          {modoEsquela && pasoActual.id === 'vehiculo' && esquelaResumen?.comprobante && (
            <div className="mb-4">
              <ResumenComprobanteOriginal comprobante={esquelaResumen.comprobante} titulo="Comprobante original (solo lectura): no se emite comprobante ni cobro nuevo" />
            </div>
          )}
          {!modoRectificacion && !modoEsquela && pasoActual.id === 'vehiculo' && (
            <CertificateChipSection key={`${certificadoId}:${formCaja.tarifaCodigo}`} certificadoId={certificadoId} />
          )}
          {pasoActual.id === 'vehiculo' && (formCaja.tipo_flujo === 'CERTIFICACION' || formCaja.tipo_flujo === 'VEHICULAR_EXISTENTE') && (
            <>
              {expedienteError && (
                <div role="alert" className="mb-4 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700">
                  <span>{expedienteError}</span>
                  <button type="button" onClick={cargarMaestrosVehiculo} className="rounded-lg bg-red-700 px-3 py-2 text-xs font-black text-white">Reintentar</button>
                </div>
              )}
              <VehiculoStep
                tipoCertificado={formCaja.tipoCertificado as TipoCertificadoFaregas}
                modalidadCertificado={formCaja.modalidadCertificado}
                servicioCodigo={formCaja.servicioCodigo}
                servicioNombre={formCaja.concepto}
                numeroCertificadoOficial={numeroCertificadoOficial}
                formVehiculo={formVehiculo}
                placaRodaje={normalizarPlacaWizard(formCaja.placa)}
                setFormVehiculo={setFormVehiculo}
                formPropietario={formPropietario}
                setFormPropietario={setFormPropietario}
                formGlp={formGlp}
                setFormGlp={setFormGlp}
                formGnv={formGnv}
                setFormGnv={setFormGnv}
                formConformidad={formConformidad}
                setFormConformidad={setFormConformidad}
                titulares={titulares}
                setTitulares={setTitulares}
                formFacturacion={formFacturacion}
                setFormFacturacion={setFormFacturacion}
                onRemoveTitular={modoRectificacion
                  ? async () => {
                    await Swal.fire(
                      'Eliminación no disponible',
                      'Los titulares guardados no se eliminan directamente en modo rectificación. Puede corregir sus datos sin borrar el registro original.',
                      'info'
                    );
                  }
                  : eliminarTitularBorrador}
                catalogoVerificaciones={catalogoVerificaciones}
                vehiculoOrigen={vehiculoOrigen}
                maestrosVehiculo={maestrosVehiculo}
                categoriaVehicular={formCaja.categoria}
                categoriasVehiculares={maestros?.categorias || []}
                erroresCampo={errores}
                onCorregirCampo={limpiarErrorCampo}
                soloLectura={modoRectificacion}
                ocultarFacturacion={modoEsquela}
                onCategoriaVehicularChange={(categoria) => {
                  limpiarErrorCampo('categoria');
                  setFormCaja((prev) => ({ ...prev, categoria }));
                }}
              />
            </>
          )}

          {pasoActual.id === 'vehiculo' && formCaja.tipo_flujo === 'TALLER_INSPECCION' && (
            <TallerStep
              formulario={formatoFormulario}
              valores={formatoValores}
              setValores={setFormatoValores}
              cargando={formatoFormularioLoading}
              error={formatoFormularioError}
              titulares={titulares}
              setTitulares={setTitulares}
              formFacturacion={formFacturacion}
              setFormFacturacion={setFormFacturacion}
              onRemoveTitular={modoRectificacion
                ? async () => {
                  await Swal.fire(
                    'Eliminación no disponible',
                    'Los titulares guardados no se eliminan directamente en modo rectificación. Puede corregir sus datos sin borrar el registro original.',
                    'info'
                  );
                }
                : eliminarTitularBorrador}
              soloLectura={modoRectificacion}
            />
          )}
          {pasoActual.id === 'pago' && certificadoId && !modoRectificacion && (
            <AvisoCupoCorrelativo certificadoId={certificadoId} version={pagosAgregados.filter(pago => pago.id).length} />
          )}
          {pasoActual.id === 'pago' && certificadoId && !modoRectificacion && pagosAgregados.some(pago => !pago.id) && (
            <div className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3">
              <span>Los pagos preparados todavía no ingresaron a caja.</span>
              <button type="button" disabled={isSavingStep} className="rounded bg-blue-900 px-3 py-2 text-white disabled:opacity-50"
                onClick={async () => {
                  const importe = pagosAgregados.filter(pago => !pago.id).reduce((total, pago) => total + Number(pago.importe), 0);
                  const respuesta = await Swal.fire({
                    title: '¿Confirmar dinero recibido?',
                    text: 'Se registrará un ingreso de S/ ' + importe.toFixed(2) + '.',
                    icon: 'question', showCancelButton: true, confirmButtonText: 'Confirmar recepción',
                  });
                  if (!respuesta.isConfirmed) return;
                  setIsSavingStep(true);
                  try {
                    await autosaveQueueRef.current.catch(() => undefined);
                    try {
                      await guardarPasoPagos(certificadoId, true);
                    } catch (error) {
                      const { codigo, detalles, message } = error as { codigo?: string; detalles?: { permiteRegistrarSinCupo?: boolean }; message?: string };
                      if (codigo !== 'CUPO_NO_DISPONIBLE' || !detalles?.permiteRegistrarSinCupo) throw error;
                      const sinCupo = await Swal.fire({
                        title: 'No hay correlativos disponibles', icon: 'warning',
                        text: (message || '') + ' Si el cliente ya pagó con tarjeta, billetera o depósito, registra el cobro: el certificado quedará pendiente hasta que la sede reciba más correlativos.',
                        showCancelButton: true, confirmButtonText: 'El dinero ya se recibió, registrar', cancelButtonText: 'No registrar', reverseButtons: true, focusCancel: true,
                      });
                      if (!sinCupo.isConfirmed) return;
                      await guardarPasoPagos(certificadoId, true, pagosAgregados, false, true);
                    }
                  } catch (error) {
                    await Swal.fire('No se confirmó el cobro', error instanceof Error ? error.message : 'Vuelve a intentar con los mismos datos.', 'error');
                  } finally {
                    setIsSavingStep(false);
                  }
                }}>
                Confirmar dinero recibido
              </button>
            </div>
          )}
          {pasoActual.id === 'pago' && (
            <PagoStep
              pagoTab={pagoTab}
              setPagoTab={setPagoTab}
              formPago={formPago}
              setFormPago={setFormPago}
              pagosAgregados={pagosAgregados}
              handleAgregarPago={handleAgregarPago}
              eliminarPago={eliminarPago}
              revertirPago={certificadoEstado === 'BORRADOR' && !soloLectura ? revertirPagoBorrador : undefined}
              totalPagar={precioTotal}
              tarifaOriginal={precioSubtotal}
              descuento={descuento}
              resumenComercial={resumenComercial}
              maestrosPago={maestrosPago}
              tipoComprobante={formFacturacion.tipoDocFac}
              spotServicio={{ naturalezaSpot: formCaja.spotNaturaleza, sujetoDetraccion: formCaja.spotSujetoDetraccion, codigoSpot: formCaja.spotCodigo, porcentajeSpot: formCaja.spotPorcentaje }}
              tipoItemSpot={tipoItemSpotPago}
              condicionPago={formFacturacion.condicionPagoFac}
              fechaInicioCredito={formFacturacion.fechaInicioCreditoFac}
              fechaVencimientoCredito={formFacturacion.fechaVencimientoFac}
              cuotasCredito={cuotasCreditoResueltas}
              onCuotasCreditoChange={(nuevasCuotas) => {
                limpiarErrorCampo('cuotas');
                setFormFacturacion((prev) => ({
                  ...prev,
                  cuotasFac: nuevasCuotas.map((c) => ({
                    numeroCuota: c.numeroCuota,
                    fechaPago: c.fechaPago,
                    importe: String(c.importe),
                  })),
                }));
              }}
              erroresCampo={errores}
              onCorregirCampo={limpiarErrorCampo}
              certificadoId={certificadoId}
              descuentoActual={descuentoAplicado}
              onDescuentoChange={onDescuentoChange}
              confirmarCambioACortesia={confirmarCambioACortesia}
              sincronizarPago={sincronizarPagoAntesDeDescuento}
              onCondicionPagoChange={async (condicionPago) => {
                if (isSavingStep) return;
                if (formFacturacion.tipoDocFac === 'BOLETA' && condicionPago === 'CREDITO') return;
                if (condicionPago === formFacturacion.condicionPagoFac) return;
                if (condicionPago === 'CREDITO' && pagosAgregados.some((pago) => Boolean(pago.id))) {
                  await Swal.fire({
                    icon: 'warning',
                    title: 'No se puede cambiar a crédito',
                    text: 'Esta operación ya tiene pagos confirmados en caja. Se conservarán intactos; no se convertirán en cuotas. Mantenga CONTADO o, si el cobro se registró por error, use primero «Corregir cobro confirmado» en Pagos Registrados.',
                    confirmButtonText: 'Entendido',
                  });
                  return;
                }
                if (condicionPago === 'CREDITO') {
                  const pagosLocales = pagosAgregados.filter((pago) => !pago.id);
                  const hayBeneficio = Boolean(descuentoAplicado) || Number(descuento) > 0;
                  if (hayBeneficio && !descuentoAplicado) {
                    await Swal.fire(
                      'No se pudo cambiar a crédito',
                      'El borrador tiene un descuento sin detalle recuperable. Recargue el borrador o regularice el descuento desde CONTADO antes de continuar.',
                      'warning',
                    );
                    return;
                  }
                  if (descuentoAplicado || pagosLocales.length > 0) {
                    const totalOriginal = descuentoAplicado ? sumarImportesPEN(
                      Number(descuentoAplicado.tarifaOriginal),
                      Number(resumenComercial?.precioChip || 0),
                    ) : precioTotal;
                    const pagoLocalTotal = pagosLocales.reduce((total, pago) => total + Number(pago.importe || 0), 0);
                    const accionesConfirmacion = [
                      descuentoAplicado
                        ? `Se retirará ${descuentoAplicado.autorizaGratuidad ? 'la cortesía' : 'el descuento'} y el importe volverá a <strong>S/ ${totalOriginal.toFixed(2)}</strong>.`
                        : '',
                      pagosLocales.length > 0
                        ? `Se descartarán únicamente los pagos todavía no guardados por <strong>S/ ${pagoLocalTotal.toFixed(2)}</strong>.`
                        : '',
                      'Se generará un nuevo plan de cuotas. No se registrará ningún cobro automáticamente.'
                    ].filter(Boolean).map((texto) => `<p class="mt-2">${texto}</p>`).join('');
                    const confirmacion = await Swal.fire({
                      icon: 'warning',
                      title: 'Confirmar cambio a crédito',
                      html: `<p>CRÉDITO no admite descuentos, cortesías ni pagos iniciales.</p>${accionesConfirmacion}<p class="mt-2">Si cancela, la configuración actual seguirá igual.</p>`,
                      showCancelButton: true,
                      confirmButtonText: 'Confirmar y cambiar',
                      cancelButtonText: 'Cancelar',
                      confirmButtonColor: '#07358F',
                    });
                    if (!confirmacion.isConfirmed) return;
                    if (descuentoAplicado && !certificadoId) {
                      await Swal.fire('No se pudo cambiar', 'Guarde primero el borrador para poder retirar el descuento de forma segura.', 'warning');
                      return;
                    }
                    if (descuentoAplicado) {
                      setIsSavingStep(true);
                      try {
                        await autosaveQueueRef.current.catch(() => undefined);
                        await quitarDescuentoBorrador(certificadoId!);
                      } catch (error: any) {
                        await Swal.fire(
                          'No se retiró el descuento',
                          mensajeErrorConEstadoHttp(error, 'El descuento y los importes siguen sin cambios. Reintente o continúe en CONTADO.'),
                          'error',
                        );
                        return;
                      } finally {
                        setIsSavingStep(false);
                      }
                    }

                    if (descuentoAplicado) {
                      setPrecioSubtotal(Number(descuentoAplicado.tarifaOriginal));
                      setDescuento(0);
                      setPrecioTotal(totalOriginal);
                      setDescuentoAplicado(null);
                      setResumenComercial((actual) => actual ? {
                        ...actual,
                        precioCertificado: Number(descuentoAplicado.tarifaOriginal),
                        descuentoCertificado: 0,
                        certificadoNeto: Number(descuentoAplicado.tarifaOriginal),
                        importeTotal: totalOriginal,
                      } : actual);
                    }
                    if (pagosLocales.length > 0) {
                      setPagosAgregados((actuales) => actuales.filter((pago) => Boolean(pago.id)));
                      setFormPago({ importe: '', tarjetaKey: '', modalidadTarjeta: '', entidadFinancieraKey: '', cuentaCorrienteKey: '', nroOperacion: '', fechaDeposito: fechaLocalIso() });
                    }
                    limpiarErrorCampo('pagos');
                    limpiarErrorCampo('fechaInicioCredito');
                    limpiarErrorCampo('fechaVencimientoCredito');
                    limpiarErrorCampo('cuotas');
                    const inicioCredito = formFacturacion.fechaInicioCreditoFac || fechaLocalIso();
                    const cuotasRestauradas = resolverCuotasCredito({
                      condicionPago: 'CREDITO',
                      tipoComprobante: formFacturacion.tipoDocFac,
                      pagos: [],
                      precioTotal: totalOriginal,
                      fechaVencimientoCredito: formFacturacion.fechaVencimientoFac,
                      cuotas: [],
                      spotServicio: {
                        naturalezaSpot: formCaja.spotNaturaleza,
                        sujetoDetraccion: formCaja.spotSujetoDetraccion,
                        codigoSpot: formCaja.spotCodigo,
                        porcentajeSpot: formCaja.spotPorcentaje,
                      },
                      tipoItemSpot: tipoItemSpotPago,
                      umbralComercialSpot: maestrosPago?.politicaSpot?.umbralComercial,
                    }).map((cuota) => ({ ...cuota, importe: String(cuota.importe) }));
                    setFormFacturacion((prev) => ({
                      ...prev,
                      condicionPagoFac: 'CREDITO',
                      fechaInicioCreditoFac: inicioCredito,
                      cuotasFac: cuotasRestauradas,
                      medioPagoFac: '',
                    }));
                    return;
                  }

                  const inicioCredito = formFacturacion.fechaInicioCreditoFac || fechaLocalIso();
                  const cuotasCredito = resolverCuotasCredito({
                    condicionPago: 'CREDITO',
                    tipoComprobante: formFacturacion.tipoDocFac,
                    pagos: [],
                    precioTotal,
                    fechaVencimientoCredito: formFacturacion.fechaVencimientoFac,
                    cuotas: [],
                    esCortesia: false,
                    spotServicio: {
                      naturalezaSpot: formCaja.spotNaturaleza,
                      sujetoDetraccion: formCaja.spotSujetoDetraccion,
                      codigoSpot: formCaja.spotCodigo,
                      porcentajeSpot: formCaja.spotPorcentaje,
                    },
                    tipoItemSpot: tipoItemSpotPago,
                    umbralComercialSpot: maestrosPago?.politicaSpot?.umbralComercial,
                  }).map((cuota) => ({ ...cuota, importe: String(cuota.importe) }));
                  limpiarErrorCampo('pagos');
                  limpiarErrorCampo('fechaInicioCredito');
                  limpiarErrorCampo('fechaVencimientoCredito');
                  limpiarErrorCampo('cuotas');
                  setFormFacturacion((prev) => ({
                    ...prev,
                    condicionPagoFac: 'CREDITO',
                    fechaInicioCreditoFac: inicioCredito,
                    cuotasFac: cuotasCredito,
                    medioPagoFac: '',
                  }));
                  return;
                }
                if (condicionPago === 'CONTADO'
                  && formFacturacion.condicionPagoFac === 'CREDITO'
                  && formFacturacion.cuotasFac.length > 0) {
                  const confirmacion = await Swal.fire({
                    icon: 'warning',
                    title: 'Descartar el plan de cuotas',
                    text: 'El plan de crédito guardado se eliminará de esta operación. No se registrará ningún pago automáticamente.',
                    showCancelButton: true,
                    confirmButtonText: 'Descartar plan y continuar',
                    cancelButtonText: 'Mantener crédito',
                    confirmButtonColor: '#07358F',
                  });
                  if (!confirmacion.isConfirmed) return;
                }
                limpiarErrorCampo('pagos');
                limpiarErrorCampo('fechaInicioCredito');
                limpiarErrorCampo('fechaVencimientoCredito');
                limpiarErrorCampo('cuotas');
                setFormFacturacion((prev) => ({
                  ...prev,
                  condicionPagoFac: condicionPago,
                  fechaInicioCreditoFac: prev.fechaInicioCreditoFac || fechaLocalIso(),
                  cuotasFac: condicionPago === 'CONTADO' ? [] : prev.cuotasFac,
                }));
              }}
              onFechaInicioCreditoChange={(fecha) => {
                limpiarErrorCampo('fechaInicioCredito');
                limpiarErrorCampo('fechaVencimientoCredito');
                limpiarErrorCampo('cuotas');
                setFormFacturacion((prev) => ({ ...prev, fechaInicioCreditoFac: fecha }));
              }}
              onFechaVencimientoCreditoChange={(fecha) => {
                limpiarErrorCampo('fechaVencimientoCredito');
                limpiarErrorCampo('cuotas');
                setFormFacturacion((prev) => ({
                  ...prev,
                  fechaVencimientoFac: fecha,
                  cuotasFac: actualizarVencimientosCuotas(prev.cuotasFac, prev.fechaInicioCreditoFac, fecha),
                }));
              }}
            />
          )}
          {!modoRectificacion && pasoActual.id === 'previsualizacion' && soloLectura && !['EMITIDO', 'ANULADO'].includes(certificadoEstado) && (
            <p className="rounded-lg border border-slate-200 bg-slate-50 p-5 text-sm text-slate-700">Este registro no tiene un certificado emitido para previsualizar.</p>
          )}
          {pasoActual.id === 'previsualizacion' && datosTecnicosIncompletos && (
            <div role="alert" className="w-full rounded-xl border border-amber-300 bg-amber-50 p-6 text-center shadow-sm">
              <h3 className="text-lg font-black text-amber-900">Faltan datos del vehículo o del expediente técnico</h3>
              <p className="mt-2 text-sm text-amber-800">
                No se puede mostrar una previsualización válida ni continuar a facturación hasta completar todos los campos obligatorios.
              </p>
              <button type="button" onClick={volverACorregirDatosTecnicos} className="mt-5 rounded-lg bg-fg-azul px-6 py-2.5 text-xs font-black text-white">
                Corregir vehículo y datos técnicos
              </button>
            </div>
          )}
          {pasoActual.id === 'previsualizacion' && !datosTecnicosIncompletos && (!soloLectura || certificadoEstado === 'EMITIDO') && (
            <PrevisualizacionCertificadoStep
              certificadoId={certificadoId}
              datosPropuestos={modoRectificacion ? propuestaRectificacion : null}
              modoRectificacion={modoRectificacion}
              onPreviewResult={modoRectificacion ? setPreviewRectificacion : undefined}
            />
          )}
          {modoEsquela && pasoActual.id === 'emision_esquela' && (
            <EsquelaEmisionStep
              certificadoId={certificadoId ?? null}
              resumen={esquelaResumen}
              certificadoEstado={certificadoEstado}
              numeroCertificado={numeroCertificadoOficial}
              puedeEmitir={permisos.includes(PERMISOS_ESQUELA.EMITIR)}
              puedeDescargar={permisos.includes(PERMISOS_ESQUELA.DOCUMENTOS)}
              onEmitido={(numero) => {
                cerrarBorrador('EMITIDO');
                setNumeroCertificadoOficial(numero);
                if (certificadoId) {
                  faregasEsquelaApi.resumen(certificadoId).then((r) => setEsquelaResumen(r.esquela)).catch(() => undefined);
                }
              }}
              onDesaprobado={() => navigate('/faregas/inicio')}
              onIrDatosTecnicos={(erroresTecnicos) => {
                setCurrentStepIndex(1);
                if (erroresTecnicos?.length) {
                  // Marca el campo exacto que rechazó el servidor y lleva el foco a él.
                  const campos: Record<string, string> = {};
                  erroresTecnicos.forEach((item) => {
                    campos[campoWizardDeErrorEmision(item)] = describirErrorEmision(item).mensaje;
                  });
                  registrarErrores(campos);
                  window.setTimeout(() => enfocarCampo(Object.keys(campos)[0]), 400);
                }
              }}
            />
          )}
          {modoRectificacion && pasoActual.id === 'rectificacion' && (
            <RectificacionConfirmacionStep
              contexto={contextoRectificacion}
              preview={previewRectificacion}
              motivo={motivoRectificacion}
              setMotivo={setMotivoRectificacion}
              observaciones={observacionesRectificacion}
              setObservaciones={setObservacionesRectificacion}
              puedeSolicitar={puedeSolicitarRectificacion}
              puedeDirecta={puedeRectificarDirectamente}
            />
          )}
        </fieldset>
        {modoEsquela && pasoActual.id === 'emision_esquela' && (
          <div className="mt-4">
            <DocumentosEsquelaCerrada
              certificadoId={certificadoId ?? null}
              resumen={esquelaResumen}
              numeroCertificado={numeroCertificadoOficial}
              emitido={certificadoEstado === 'EMITIDO'}
              puedeDescargar={permisos.includes(PERMISOS_ESQUELA.DOCUMENTOS)}
            />
          </div>
        )}
        {pasoActual.id === 'facturacion' && soloLectura && !['EMITIDO', 'ANULADO'].includes(certificadoEstado) && (
          <p className="rounded-lg border border-slate-200 bg-slate-50 p-5 text-sm text-slate-700">Este registro no llegó a emitirse.</p>
        )}
        {pasoActual.id === 'facturacion' && datosTecnicosIncompletos && (
          <div role="alert" className="w-full rounded-xl border border-amber-300 bg-amber-50 p-6 text-center shadow-sm">
            <h3 className="text-lg font-black text-amber-900">La emisión está bloqueada por datos incompletos</h3>
            <p className="mt-2 text-sm text-amber-800">
              Complete primero Vehículo y Datos Técnicos. Ningún certificado puede facturarse o emitirse con campos obligatorios vacíos.
            </p>
            <button type="button" onClick={volverACorregirDatosTecnicos} className="mt-5 rounded-lg bg-fg-azul px-6 py-2.5 text-xs font-black text-white">
              Corregir vehículo y datos técnicos
            </button>
          </div>
        )}
        {pasoActual.id === 'facturacion' && !datosTecnicosIncompletos && (!soloLectura || ['EMITIDO', 'ANULADO'].includes(certificadoEstado)) && (
          <FacturacionEmisionStep
            certificadoId={certificadoId}
            certificadoEstado={certificadoEstado}
            soloLectura={soloLectura}
            onEmisionExitosa={() => cerrarBorrador('EMITIDO')}
            onAtras={irPasoAnterior}
            retrocesoBloqueado={retrocesoBloqueadoPorEmision}
            tipoCertificado={formCaja.tipoCertificado as TipoCertificadoFaregas}
            formCaja={formCaja}
            formVehiculo={formVehiculo}
            formPropietario={formPropietario}
            formGlp={formGlp}
            formGnv={formGnv}
            formConformidad={formConformidad}
            pagosAgregados={pagosAgregados}
            formFacturacion={formFacturacion}
            setFormFacturacion={setFormFacturacion}
            facturacion={facturacion}
            onFacturacionChange={setFacturacion}
            medioPago={medioPagoCalculado}
            onEditarDatosCliente={() => setCurrentStepIndex(indicePaso('VEHICULO'))}
          />
        )}
      </div>

      {/* FOOTER ACTIONS */}
      <div className="bg-slate-50 border-t border-slate-200 p-4 flex justify-between items-center">
        <div className="flex items-center gap-2">
          {currentStepIndex > 0 && (modoRectificacion || ((currentStepIndex !== STEPS.length - 1 || modoEsquela) && !isEmitido && !soloLectura)) && (
            <button
              type="button"
              onClick={irPasoAnterior}
              disabled={isSavingStep}
              className="rounded-lg border border-slate-300 bg-white px-5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
            >
              {isSavingStep ? 'Guardando…' : 'Atrás'}
            </button>
          )}
          {puedeAnularBorrador && !soloLectura && (
            <button
              type="button"
              onClick={anularBorrador}
              disabled={isSavingStep}
              className="rounded-lg border border-red-300 bg-white px-5 py-2 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-50 transition"
            >
              Anular borrador
            </button>
          )}
        </div>

        <div className="flex flex-col items-end gap-1.5">
          {modoRectificacion ? (
            <div className="flex items-center gap-3">
              {currentStepIndex < STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => void irSiguientePaso()}
                  disabled={isSavingStep || !contextoRectificacion?.permiteRectificar}
                  className="rounded-lg bg-gold-3d px-6 py-2.5 text-xs font-black transition shadow-sm hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
                >
                  {currentStepIndex === 0 ? 'Revisar datos a rectificar' : currentStepIndex === 1 ? 'Ver previsualización corregida' : 'Continuar a confirmación'}
                </button>
              ) : (
                <>
                  {puedeRectificarDirectamente && (
                    <button
                      type="button"
                      onClick={() => void guardarRectificacion('DIRECTA')}
                      disabled={rectificacionIncompleta}
                      className="inline-flex items-center gap-2 rounded-lg border border-red-300 bg-white px-6 py-2.5 text-xs font-black text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-200 disabled:text-slate-500"
                    >
                      Guardar rectificación y emitir certificado
                    </button>
                  )}
                  {puedeSolicitarRectificacion && (
                    <button
                      type="button"
                      onClick={() => void guardarRectificacion('SOLICITUD')}
                      disabled={rectificacionIncompleta || Boolean(contextoRectificacion?.rectificacionActiva)}
                      title={contextoRectificacion?.rectificacionActiva ? 'Ya existe una solicitud de rectificación en curso' : undefined}
                      className="inline-flex items-center gap-2 rounded-lg bg-fg-azul px-6 py-2.5 text-xs font-black text-white transition shadow-sm hover:bg-blue-900 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
                    >
                      {enviandoRectificacion ? <><Loader2 className="h-4 w-4 animate-spin" /> ENVIANDO…</> : <><Send className="h-4 w-4" /> Enviar solicitud de rectificación</>}
                    </button>
                  )}
                </>
              )}
            </div>
          ) : soloLectura ? (
            <div className="flex items-center gap-3">
              {certificadoEstado === 'EMITIDO' && currentStepIndex === STEPS.length - 1 && facturacion?.enlacePdf && (
                <button type="button" onClick={() => void descargarComprobanteOficial()} className="rounded-lg border border-blue-200 bg-white px-5 py-2.5 text-xs font-black text-blue-800 hover:bg-blue-50" title="Descargar PDF oficial de NubeFact">
                  PDF fiscal Nubefact
                </button>
              )}
              {certificadoEstado === 'EMITIDO' && currentStepIndex === STEPS.length - 1 && facturacion?.enlacePdfFaregas && (
                <button type="button" onClick={() => void descargarComprobanteComercialFaregas()} className="rounded-lg border border-cyan-200 bg-cyan-50 px-5 py-2.5 text-xs font-black text-cyan-800 hover:bg-cyan-100" title="Descargar representación comercial complementaria FAREGAS">
                  PDF comercial FAREGAS
                </button>
              )}
              <button type="button" onClick={salirAlInicio} className="rounded-lg bg-fg-azul px-6 py-2.5 text-xs font-black text-white">
                {certificadoEstado === 'EMITIDO' && currentStepIndex === STEPS.length - 1 ? 'Ir a inicio' : 'Volver al inicio'}
              </button>
            </div>
          ) : currentStepIndex === STEPS.length - 1 ? (
            (isEmitido || facturacion?.enlacePdf) ? (
              <div className="flex items-center gap-3">
                {facturacion?.enlacePdf && (
                  <button type="button" onClick={() => void descargarComprobanteOficial()} className="rounded-lg border border-blue-200 bg-white px-5 py-2.5 text-xs font-black text-blue-800 hover:bg-blue-50" title="Descargar PDF oficial de NubeFact">
                    PDF fiscal Nubefact
                  </button>
                )}
                {facturacion?.enlacePdfFaregas && (
                  <button type="button" onClick={() => void descargarComprobanteComercialFaregas()} className="rounded-lg border border-cyan-200 bg-cyan-50 px-5 py-2.5 text-xs font-black text-cyan-800 hover:bg-cyan-100" title="Descargar representación comercial complementaria FAREGAS">
                    PDF comercial FAREGAS
                  </button>
                )}
                {isEmitido && (
                  <button type="button" onClick={() => navigate('/faregas/inicio')} className="rounded-lg bg-gold-3d px-6 py-2.5 text-xs font-black transition shadow-sm">
                    Ir a inicio
                  </button>
                )}
              </div>
            ) : null
          ) : modoEsquela && currentStepIndex === 0 && !certificadoId ? (
            <span className="text-xs font-semibold text-slate-500">Busque la operación original y registre la esquela.</span>
          ) : currentStepIndex === indicePaso('DATOS_INICIALES') && !isConsultado && formCaja.tipo_flujo !== 'TALLER_INSPECCION' ? (
            <span className="text-xs font-semibold text-slate-500">Complete los datos y presione Consultar.</span>
          ) : (
            <button
              type="button"
              onClick={irSiguientePaso}
              // El botón no se bloquea por falta de datos: sigue siendo
              // pulsable para que la validación pueda señalar el campo exacto.
              // Sólo se deshabilita mientras se guarda.
              disabled={isSavingStep}
              className={`rounded-lg px-6 py-2.5 text-xs font-black transition shadow-sm
                ${isSavingStep
                  ? 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
                  : 'bg-gold-3d hover:-translate-y-0.5'
                }`}
            >
              {isSavingStep ? (
                <span className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Guardando…</span>
              ) : 'Siguiente Paso'}
            </button>
          )}
        </div>
      </div>

    </div>
  );
}
