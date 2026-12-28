/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { AlertCircle, CheckCircle2, Loader2, SquarePen } from 'lucide-react';
import Swal from 'sweetalert2';
import type { TipoCertificadoFaregas } from '../../../../types/faregas';
import type { FacturacionFaregas } from '../../../../types/faregas-api';
import { faregasCertificadosApi, leerDiagnosticoContingencia, type ContextoContingencia } from '../../../../services/faregas-certificados.api';
import { abrirPdfNubefact, descargarCertificadoFaregas, mostrarCargaComprobanteNubefact } from '../../../../services/faregas-comprobante-visor.service';
import type { PagoAgregado, FormFacturacionState } from '../../NuevoCertificadoView';
import {
  ejecutarEmisionCertificado,
  ejecutarEmisionCombinada,
  esComprobanteYaEmitido,
  type ResultadoEmisionCertificado,
  type ValidacionEmisionOperacion,
} from '../../faregas-emision';
import {
  FacturacionStep,
  type FacturacionStepHandle,
} from './FacturacionStep';
import {
  VerificacionStep,
  type VerificacionStepHandle,
} from './VerificacionStep';
import { Alert } from '../../../../components/ui/Alert';

interface FacturacionEmisionStepProps {
  certificadoId?: number;
  certificadoEstado?: string;
  soloLectura?: boolean;
  onEmisionExitosa?: () => void;
  onAtras?: () => void;
  retrocesoBloqueado?: boolean;
  tipoCertificado: TipoCertificadoFaregas;
  formCaja: any;
  formVehiculo: any;
  formPropietario: any;
  formGlp: any;
  formGnv: any;
  formConformidad: any;
  pagosAgregados: PagoAgregado[];
  formFacturacion: FormFacturacionState;
  setFormFacturacion: Dispatch<SetStateAction<FormFacturacionState>>;
  facturacion: FacturacionFaregas | null;
  onFacturacionChange: (facturacion: FacturacionFaregas | null) => void;
  medioPago: string;
  onEditarDatosCliente: () => void;
}

const mensajeError = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

/**
 * Altura del visor del documento definitivo del certificado.
 *
 * El comprobante ya no se muestra embebido (Nubefact no permite incrustar su
 * PDF en un iframe), así que este es el único visor y puede ocupar todo el
 * ancho con una altura cómoda y su propio scroll interno.
 */
const explicarRestriccion = (codigo: string) => ({
  TIPO_SIN_AUTORIZACION_DEMO: 'Esta modalidad carece de autorización para la prueba DEMO.',
  OPERADOR_CONTINGENCIA_NO_AUTORIZADO: 'Tu cuenta no está habilitada para la emisión excepcional.',
  RESULTADO_REMOTO_NO_RESUELTO: 'Todavía se debe verificar si el comprobante fue generado.',
  IDENTIDAD_FISCAL_INCOMPLETA: 'La identidad fiscal no quedó reservada de forma verificable.',
  FECHA_FISCAL_REQUIERE_REVISION: 'Facturación debe revisar la fecha fiscal original.',
  CERTIFICADO_CON_OBSERVACIONES: 'Resuelve las observaciones del certificado antes de continuar.',
  ESTADO_NO_ELEGIBLE: 'El estado actual requiere verificación antes de emitir.',
  CONTINGENCIA_NO_HABILITADA: 'La emisión excepcional está desactivada en este ambiente.',
  CONTEXTO_CONTINGENCIA_NO_DISPONIBLE: 'No se pudo verificar si este certificado puede emitirse por separado. Consulta Facturación antes de reintentar.'
} as Record<string,string>)[codigo] || 'Consulte con Facturación antes de emitir.';

const contextoLimiteDemo = (descripcion: string, contexto: ContextoContingencia | null): ContextoContingencia => ({
  habilitada: contexto?.habilitada ?? false,
  permiteSoloCertificado: contexto?.habilitada === true && contexto.permiteSoloCertificado === true,
  motivo: contexto?.motivo ?? (!contexto ? 'CONTEXTO_CONTINGENCIA_NO_DISPONIBLE'
    : !contexto.habilitada ? 'CONTINGENCIA_NO_HABILITADA' : null),
  diagnostico: contexto?.diagnostico?.categoria === 'LIMITE_DEMO_AGOTADO' ? contexto.diagnostico : {
    proveedor: 'NubeFact', categoria: 'LIMITE_DEMO_AGOTADO', descripcion,
    recuperable: true, ausenciaConfirmada: true,
  },
});

const ALTO_DOCUMENTO = 'h-[680px] min-h-[420px]';

const detalleError = (error: unknown): string | null => {
  if (!error || typeof error !== 'object' || !('detalles' in error)) return null;
  const detalles = (error as { detalles?: unknown }).detalles;
  const motivo = Array.isArray(detalles)
    ? detalles.map(String).join('\n')
    : detalles && typeof detalles === 'object' && 'motivo' in detalles
      ? String((detalles as { motivo?: unknown }).motivo || '')
      : '';
  if (!motivo) return null;
  if (/50\s+documentos/i.test(motivo) && /demo/i.test(motivo)) {
    return 'NubeFact rechazó el comprobante: la cuenta DEMO alcanzó el límite de 50 documentos.';
  }
  return motivo.length <= 500 ? motivo : `${motivo.slice(0, 497)}...`;
};

export function FacturacionEmisionStep({
  certificadoId,
  certificadoEstado,
  soloLectura = false,
  onEmisionExitosa,
  onAtras,
  retrocesoBloqueado = false,
  tipoCertificado,
  formCaja,
  formVehiculo,
  formPropietario,
  formGlp,
  formGnv,
  formConformidad,
  pagosAgregados,
  formFacturacion,
  setFormFacturacion,
  facturacion,
  onFacturacionChange,
  medioPago,
  onEditarDatosCliente,
}: FacturacionEmisionStepProps) {
  const facturacionStepRef = useRef<FacturacionStepHandle>(null);
  const verificacionStepRef = useRef<VerificacionStepHandle>(null);
  const emisionLockRef = useRef(false);
  const avisoContingenciaRef = useRef<HTMLElement>(null);
  const enfocarContingenciaRef = useRef(false);
  const [isEmitting, setIsEmitting] = useState(false);
  const [errorEmision, setErrorEmision] = useState('');
  const [contingencia, setContingencia] = useState<ContextoContingencia | null>(null);
  const [estadoRegularizacion, setEstadoRegularizacion] = useState<string | null>(null);
  const [resultadoEmision, setResultadoEmision] = useState<ResultadoEmisionCertificado | null>(null);

  const certificadoEmitido = ['EMITIDO', 'ANULADO'].includes(certificadoEstado || '') || Boolean(resultadoEmision);
  const [vencimiento, setVencimiento] = useState<{ id: number; tiempo: number } | null>(null);
  const [vencePorTiempo, setVencePorTiempo] = useState(false);
  const plazo = vencimiento?.id === certificadoId ? vencimiento?.tiempo : undefined;
  const estaVencido = () => !certificadoEmitido && plazo !== undefined && Date.now() >= plazo;
  const borradorVencido = !certificadoEmitido && (estaVencido() || (plazo !== undefined && vencePorTiempo));

  useEffect(() => {
    if (!certificadoId || certificadoEmitido || soloLectura) return;
    let vigente = true;
    void faregasCertificadosApi.obtenerBorradorCompleto(certificadoId).then(({ data }) => {
      if (vigente && data?.estado === 'BORRADOR' && Number.isFinite(data.borradorVenceEnMs)) {
        setVencimiento({ id: certificadoId, tiempo: data.borradorVenceEnMs });
      }
    }).catch(() => {});
    return () => { vigente = false; };
  }, [certificadoId, certificadoEmitido, soloLectura]);

  useEffect(() => {
    setVencePorTiempo(false);
    if (plazo === undefined) return;
    const timer = setTimeout(() => setVencePorTiempo(true), Math.max(0, plazo - Date.now()));
    return () => clearTimeout(timer);
  }, [plazo]);

  useEffect(() => {
    if (!certificadoId || (!certificadoEmitido && !['ERROR', 'RECHAZADO', 'PENDIENTE'].includes(facturacion?.estado || ''))) return;
    let vigente = true;
    void faregasCertificadosApi.obtenerContingencia(certificadoId).then(({ data }) => {
      if (!vigente) return;
      setEstadoRegularizacion(data.estadoRegularizacion ?? null);
      if (data?.habilitada && !certificadoEmitido) {
        if (facturacion?.motivoLimiteDemo) {
          setContingencia(contextoLimiteDemo(facturacion.motivoLimiteDemo, data));
        } else if (data.diagnostico) {
          setContingencia(data);
        }
      } else {
        setContingencia(null);
      }
    }).catch(() => {
      if (vigente) setContingencia(null);
    });
    return () => { vigente = false; };
  }, [certificadoId, certificadoEmitido, facturacion?.estado, facturacion?.motivoLimiteDemo]);

  useEffect(() => {
    const aviso = avisoContingenciaRef.current;
    if (!aviso || !enfocarContingenciaRef.current) return;
    enfocarContingenciaRef.current = false;
    aviso.focus({ preventScroll: true });
    aviso.scrollIntoView?.({ block: 'nearest' });
  }, [contingencia]);

  // Sólo presentación de la cabecera: suma de lo efectivamente pagado.
  const totalPagado = pagosAgregados.reduce(
    (total, pago) => total + Number(pago.importe || 0),
    0,
  );

  const handleEmitirTodo = async () => {
    if (!certificadoId || soloLectura || certificadoEmitido || estaVencido() || emisionLockRef.current) return;

    setContingencia(null);
    emisionLockRef.current = true;
    setIsEmitting(true);
    setErrorEmision('');

    try {
      const confirmacion = await Swal.fire({
        title: '¿Emitir comprobante y certificado?',
        text: esComprobanteYaEmitido(facturacion)
          ? 'El comprobante ya fue emitido. Sólo se validará y emitirá el certificado, asignando su correlativo definitivo.'
          : 'La operación enviará el comprobante a Nubefact y, sólo si queda operativo, emitirá el certificado con su número definitivo.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Emitir ahora',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#07358F',
      });
      if (!confirmacion.isConfirmed || estaVencido()) return;

      // Abrir la ventana inmediatamente tras la confirmación para evitar bloqueo de popups por el navegador
      const ventanaPdf = window.open('', '_blank');
      if (ventanaPdf) ventanaPdf.opener = null;
      mostrarCargaComprobanteNubefact(ventanaPdf);

      try {
        const resultado = await ejecutarEmisionCombinada(certificadoId, facturacion, {
          emitirComprobante: async () => {
            if (!facturacionStepRef.current) {
              throw new Error('No se pudo preparar la facturación.');
            }
            if (facturacion?.estado === 'ANULADO') {
              throw new Error('El comprobante está anulado y no puede utilizarse para emitir un certificado.');
            }
            if (facturacion?.esRechazoDefinitivo) {
              throw new Error(facturacion.sunatDescription || 'El comprobante tiene un rechazo fiscal definitivo de SUNAT y requiere revisión operativa.');
            }
            if (facturacionStepRef.current.estaEnSimulacion()) {
              const contexto = await facturacionStepRef.current.guardar(false);
              return contexto.facturacion;
            }
            return facturacionStepRef.current.emitir({
              confirmar: false,
              propagarErrores: true,
              mostrarMensajes: false,
            });
          },
          validarCertificado: async (): Promise<ValidacionEmisionOperacion | null> => {
            if (!verificacionStepRef.current) {
              throw new Error('No se pudo validar el certificado.');
            }
            return verificacionStepRef.current.validar();
          },
          emitirCertificado: async (id) => {
            const certificado = await ejecutarEmisionCertificado(id);
            // El asistente debe saber que ya no es un borrador en cuanto el servidor lo confirma: las consultas y el
            // PDF que siguen pueden tardar o fallar, y no deben dejar el registro como si siguiera editable.
            onEmisionExitosa?.();
            return certificado;
          },
          marcarPasoVerificacion: async () => {
            await faregasCertificadosApi.actualizarPasoBorrador(certificadoId, 'VERIFICACION_EMISION');
          },
        });

        // Refrescar facturación para obtener enlace_pdf_faregas actualizado tras emisión
        let facturacionDefinitiva = resultado.facturacion;
        try {
          const respFact = await faregasCertificadosApi.obtenerFacturacion(certificadoId);
          if (respFact?.data?.facturacion) {
            facturacionDefinitiva = respFact.data.facturacion;
          }
        } catch {
          // Conservar resultado.facturacion si la consulta falla
        }
        onFacturacionChange(facturacionDefinitiva);

        let numeroCertificado = resultado.certificado.numero_certificado;
        let fechaEmision = resultado.certificado.fecha_emision || new Date().toISOString();
        try {
          const borradorResponse = await faregasCertificadosApi.obtenerBorradorCompleto(certificadoId);
          const borradorEmitido = borradorResponse?.data;
          if (borradorEmitido?.estado === 'EMITIDO') {
            numeroCertificado = borradorEmitido.numeroCertificado || borradorEmitido.numero_certificado || numeroCertificado;
            fechaEmision = borradorEmitido.fechaEmision || borradorEmitido.fecha_emision || fechaEmision;
          }
        } catch {
          // La respuesta de emisión ya es suficiente para mostrar el resultado.
        }
        setResultadoEmision({
          numero_certificado: numeroCertificado,
          fecha_emision: fechaEmision,
          estado: resultado.certificado.estado || 'EMITIDO',
        });
        // La respuesta definitiva se vuelve a obtener después de emitir; no se
        // reutiliza el HTML de borrador que contenía PENDIENTE DE EMISIÓN.
        await verificacionStepRef.current?.cargarDocumento();
        setErrorEmision('');

        // Apertura inmediata del comprobante oficial de NubeFact.
        await abrirPdfNubefact(certificadoId, {
          ventanaPrevia: ventanaPdf,
        });

        await Swal.fire(
          'Emisión completada',
          `El comprobante ${facturacionDefinitiva.nroComprobante || 'generado'} y el certificado fueron emitidos correctamente.`,
          'success',
        );
      } catch (errEmision) {
        ventanaPdf?.close();
        throw errEmision;
      }
    } catch (error: unknown) {
      const errorMessage = mensajeError(error, '');
      // Si el servidor confirmó la emisión pero se perdió la respuesta, se
      // reconcilia el estado existente en vez de asignar otro correlativo o
      // volver a enviar el comprobante.
      if (certificadoId && errorMessage === 'ESTADO_INVALIDO') {
        try {
          const borradorResponse = await faregasCertificadosApi.obtenerBorradorCompleto(certificadoId);
          const borrador = borradorResponse?.data;
          if (borrador?.estado === 'EMITIDO' && (borrador.numeroCertificado || borrador.numero_certificado)) {
            setResultadoEmision({
              numero_certificado: borrador.numeroCertificado || borrador.numero_certificado,
              fecha_emision: borrador.fechaEmision || borrador.fecha_emision || new Date().toISOString(),
              estado: 'EMITIDO',
            });
            onEmisionExitosa?.();
            await verificacionStepRef.current?.cargarDocumento();
            await Swal.fire('La emisión ya estaba completada', 'Se recuperó el certificado emitido sin duplicar la operación.', 'info');
            return;
          }
        } catch {
          // Si no se puede reconciliar, se conserva el error original.
        }
      }

      const diagnostico = leerDiagnosticoContingencia(error);
      const motivoLimiteDemo = diagnostico?.categoria === 'LIMITE_DEMO_AGOTADO'
        ? diagnostico.descripcion : null;
      const contexto = diagnostico
        ? await faregasCertificadosApi.obtenerContingencia(certificadoId).then(response => response.data).catch(() => null)
        : null;
      if (contexto?.habilitada && motivoLimiteDemo) {
        enfocarContingenciaRef.current = true;
        setErrorEmision('');
        setContingencia(contextoLimiteDemo(motivoLimiteDemo, contexto));
        return;
      }
      if (contexto?.habilitada && (diagnostico || contexto?.diagnostico)) {
        enfocarContingenciaRef.current = true;
        setErrorEmision('');
        setContingencia({
          habilitada: true,
          permiteSoloCertificado: contexto?.permiteSoloCertificado === true,
          motivo: contexto?.motivo,
          diagnostico: diagnostico || contexto?.diagnostico
        });
        return;
      }

      const comprobanteYaEmitido = Boolean(
        error && typeof error === 'object' && 'comprobanteEmitido' in error
          && (error as { comprobanteEmitido?: boolean }).comprobanteEmitido,
      );
      const detalle = detalleError(error) || mensajeError(error, 'Ocurrió un error durante la emisión.');
      const mensaje = comprobanteYaEmitido
        ? `El comprobante fue emitido correctamente, pero no se pudo completar la emisión del certificado. ${detalle}`
        : `No se pudo emitir el comprobante y el certificado. ${detalle}`;

      setErrorEmision(mensaje);
      await Swal.fire('No se completó la emisión', mensaje, 'error');
    } finally {
      emisionLockRef.current = false;
      setIsEmitting(false);
    }
  };

  const handleEmitirSolo = async () => {
    if (!certificadoId || !contingencia?.permiteSoloCertificado || soloLectura || certificadoEmitido || estaVencido() || emisionLockRef.current) return;
    emisionLockRef.current = true;
    setIsEmitting(true);
    try {
      const confirmacion = await Swal.fire({ title: 'Emitir solo el certificado en DEMO',
        text: 'El certificado tendrá su número definitivo y el comprobante quedará pendiente de regularización.',
        icon: 'warning', showCancelButton: true, confirmButtonText: 'Emitir solo certificado', cancelButtonText: 'Cancelar' });
      if (!confirmacion.isConfirmed || estaVencido()) return;
      const { data } = await faregasCertificadosApi.emitirSoloCertificado(certificadoId);
      onEmisionExitosa?.();
      setResultadoEmision(data);
      setEstadoRegularizacion(data.estadoRegularizacion);
      setContingencia(null);
      setErrorEmision('');
      const actual = await faregasCertificadosApi.obtenerFacturacion(certificadoId).catch(() => null);
      if (actual?.data?.facturacion) onFacturacionChange(actual.data.facturacion);
      await verificacionStepRef.current?.cargarDocumento().catch(() => {});
      await Swal.fire('Certificado emitido', data.estadoRegularizacion === 'REGULARIZADO'
        ? 'El comprobante ya está regularizado.' : 'El comprobante quedó pendiente de regularización. Consulte su avance en Facturación.', 'success');
      await descargarCertificadoFaregas(certificadoId);
    } catch (error: unknown) {
      const actual = await faregasCertificadosApi.obtenerContingencia(certificadoId).catch(() => null);
      setContingencia(actual?.data?.diagnostico ? actual.data : null);
      setErrorEmision(mensajeError(error, 'Revise el estado del certificado antes de volver a intentar.'));
    } finally {
      emisionLockRef.current = false;
      setIsEmitting(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Cabecera / resumen operativo. Concentra en una sola franja lo que antes
          se repetía en tres tarjetas: cliente, servicio, placa, comprobante,
          total, estado y forma de pago. */}
      <section className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-[11px] sm:grid-cols-3 lg:grid-cols-6">
          <div className="col-span-2 min-w-0 lg:col-span-1">
            <div className="text-[9px] font-bold text-slate-500">Cliente</div>
            <div className="mt-0.5 truncate font-black capitalize text-slate-800">
              {formFacturacion.razonSocialFac || 'SIN CLIENTE'}
            </div>
            <div className="truncate text-[10px] font-semibold text-slate-500">
              {formFacturacion.tipoDocFac || 'DOC'} {formFacturacion.nroDocFac || ''}
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-[9px] font-bold text-slate-500">Servicio</div>
            <div className="mt-0.5 truncate font-black text-slate-800">
              {formCaja.servicioCodigo || formCaja.tarifaCodigo || tipoCertificado || '—'}
            </div>
            <div className="truncate text-[10px] font-semibold text-slate-500">
              {formCaja.modalidadCertificado ? formCaja.modalidadCertificado : ''}
            </div>
          </div>
          <div>
            <div className="text-[9px] font-bold text-slate-500">Placa</div>
            <div className="mt-0.5 font-black uppercase text-fg-azul">{formCaja.placa || '—'}</div>
          </div>
          <div className="min-w-0">
            <div className="text-[9px] font-bold text-slate-500">Comprobante</div>
            <div className="mt-0.5 truncate font-black text-slate-800">
              {facturacion?.nroComprobante || (formFacturacion.tipoDocFac ? 'Sin número' : 'Pendiente')}
            </div>
            {facturacion?.nroComprobante && (
              <div className="truncate text-[10px] font-semibold text-slate-500">
                {formFacturacion.tipoDocFac || facturacion.tipoComprobante}
              </div>
            )}
          </div>
          <div>
            <div className="text-[9px] font-bold text-slate-500">Total</div>
            <div className="mt-0.5 font-black text-fg-azul">
              S/ {Number(facturacion?.importeTotal ?? totalPagado ?? 0).toFixed(2)}
            </div>
            <div className="truncate text-[10px] font-semibold text-slate-500">
              {pagosAgregados.length > 0
                ? `Pagado S/ ${totalPagado.toFixed(2)}`
                : 'Sin pagos registrados'}
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-[9px] font-bold text-slate-500">Estado</div>
            <div className="mt-0.5 font-black text-slate-800">
              {facturacion?.estado || certificadoEstado || 'BORRADOR'}
            </div>
            <div className="truncate text-[10px] font-semibold text-slate-500">
              {formFacturacion.condicionPagoFac === 'CREDITO' ? 'CRÉDITO' : 'CONTADO'}
            </div>
          </div>
        </div>
        {!soloLectura && (
          <div className="mt-2 flex justify-end border-t border-slate-100 pt-2">
            <button
              type="button"
              onClick={onEditarDatosCliente}
              disabled={isEmitting}
              className="inline-flex items-center gap-1 rounded-md border border-fg-azul bg-white px-2 py-1 text-[10px] font-black text-fg-azul transition hover:bg-blue-50 disabled:opacity-50"
            >
              <SquarePen className="h-3.5 w-3.5" /> Editar datos de facturación
            </button>
          </div>
        )}
      </section>

      <fieldset disabled={isEmitting} className="m-0 min-w-0 w-full space-y-3 border-0 p-0">
        {/* Información tributaria. El cliente ya no se repite aquí. */}
        <FacturacionStep
          ref={facturacionStepRef}
          certificadoId={certificadoId}
          formFacturacion={formFacturacion}
          setFormFacturacion={setFormFacturacion}
          facturacion={facturacion}
          onFacturacionChange={onFacturacionChange}
          medioPago={medioPago}
          onEditarDatosCliente={onEditarDatosCliente}
          soloLectura={soloLectura}
          variante="compacta"
          mostrarBotonEmision={false}
          mostrarEncabezado={false}
          mostrarCliente={false}
          ocultarDetalleProveedor={Boolean(contingencia?.diagnostico)}
        />

        {/*
          Documento definitivo del certificado, a todo el ancho.

          Ya no hay vista previa embebida del comprobante: Nubefact no permite
          mostrar su PDF en un iframe (responde con "ha rechazado la
          conexión"), así que la boleta se consulta con VER COMPROBANTE y su
          tipo, número y estado siguen en la cabecera de esta pantalla.
        */}
        {/* Anulado: se consultan sus comprobantes, pero el documento del certificado no se carga ni se imprime. */}
        {certificadoEstado !== 'ANULADO' && <VerificacionStep
          ref={verificacionStepRef}
          certificadoId={certificadoId}
          certificadoEstado={certificadoEstado}
          soloLectura={soloLectura}
          tipoCertificado={tipoCertificado}
          formCaja={formCaja}
          formVehiculo={formVehiculo}
          formPropietario={formPropietario}
          formGlp={formGlp}
          formGnv={formGnv}
          formConformidad={formConformidad}
          pagosAgregados={pagosAgregados}
          formFacturacion={formFacturacion}
          facturacion={facturacion}
          resultadoEmision={resultadoEmision}
          variante="compacta"
          mostrarAcciones={false}
          mostrarEncabezado={false}
          altoPreview={ALTO_DOCUMENTO}
        />}
      </fieldset>

      {(estadoRegularizacion === 'PENDIENTE' || estadoRegularizacion === 'REVISION') && (
        <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          {estadoRegularizacion === 'PENDIENTE'
            ? 'Certificado emitido. El comprobante electrónico está pendiente de regularización.'
            : 'Certificado emitido. El comprobante electrónico requiere revisión de Facturación.'}
        </p>
      )}
      {contingencia?.diagnostico && (
        <section ref={avisoContingenciaRef} role="alert" tabIndex={-1} className="scroll-mb-24 space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
          <h3 className="font-bold">{contingencia.diagnostico.categoria === 'LIMITE_DEMO_AGOTADO'
            ? 'Límite de NubeFact DEMO alcanzado' : 'No se pudo emitir el comprobante electrónico'}</h3>
          <p>{contingencia.diagnostico.proveedor} · {contingencia.diagnostico.categoria}
            {contingencia.diagnostico.codigoProveedor && ' · ' + contingencia.diagnostico.codigoProveedor}</p>
          <p>{contingencia.diagnostico.descripcion}</p>
          {contingencia.diagnostico.mensajeOriginalNormalizado && <p>{contingencia.diagnostico.mensajeOriginalNormalizado}</p>}
          {contingencia.diagnostico.seguimiento && <p>Seguimiento {contingencia.diagnostico.seguimiento}</p>}
          <p>{contingencia.permiteSoloCertificado ? 'Puede emitir el certificado y dejar el comprobante para regularización automática.'
            : contingencia.diagnostico.categoria === 'LIMITE_DEMO_AGOTADO' ? 'Pide a Sistemas restablecer el cupo de la cuenta DEMO.'
            : contingencia.diagnostico.recuperable ? 'Verifique el estado fiscal antes de reintentar.' : 'Corrija los datos o solicite una revisión.'}</p>
          {contingencia.motivo && <p>{explicarRestriccion(contingencia.motivo)}</p>}
          <div className="flex flex-wrap gap-2">
            {contingencia.diagnostico.recuperable && (contingencia.diagnostico.ausenciaConfirmada || contingencia.diagnostico.codigoProveedor === 'NUBEFACT_VALIDACION_CORRELATIVO_NO_DISPONIBLE') &&
              <button type="button" disabled={isEmitting || borradorVencido} onClick={() => void handleEmitirTodo()} className="rounded border border-amber-600 px-3 py-2">Reintentar emisión</button>}
            {contingencia.permiteSoloCertificado &&
              <button type="button" disabled={isEmitting || borradorVencido} onClick={() => void handleEmitirSolo()} className="rounded bg-fg-azul px-3 py-2 font-bold text-white">Emitir solo certificado</button>}
            <button type="button" disabled={isEmitting} onClick={() => setContingencia(null)} className="rounded px-3 py-2">Cerrar</button>
          </div>
        </section>
      )}

      {borradorVencido && (
        <Alert tipo="error">
          Borrador vencido. No se permite emitir certificados ni comprobantes
        </Alert>
      )}
      {errorEmision && !borradorVencido && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
          <span>{errorEmision}</span>
        </div>
      )}

      {!soloLectura && !certificadoEmitido && (
        <div className="sticky bottom-0 z-10 flex flex-col-reverse gap-2 rounded-lg border border-slate-200 bg-white/95 p-2 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-between">
          {onAtras ? (
            <button
              type="button"
              onClick={onAtras}
              disabled={isEmitting || retrocesoBloqueado}
              title={retrocesoBloqueado ? 'El comprobante o certificado ya inició su emisión.' : 'Volver al paso Pago'}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-black text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >Atrás</button>
          ) : <span className="hidden sm:block" />}
          <button
            type="button"
            onClick={() => void handleEmitirTodo()}
            disabled={isEmitting || !certificadoId || borradorVencido}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-fg-azul px-5 py-2.5 text-xs font-black text-white shadow-md transition hover:bg-[#041d59] disabled:cursor-not-allowed disabled:bg-slate-300 sm:w-auto"
          >
            {isEmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            {isEmitting ? 'Emitiendo...' : 'Emitir comprobante y certificado'}
          </button>
        </div>
      )}
    </div>
  );
}
