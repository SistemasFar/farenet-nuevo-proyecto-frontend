import React, { useEffect, useState } from 'react';
import { CreditCard, PlusCircle, Trash2, AlertCircle, ShieldAlert } from 'lucide-react';
import type { MaestrosPagoResponse } from '@/types/maestros';
import type { FormPagoState, PagoAgregado } from '../../NuevoCertificadoView';
import type { ResumenComercialFaregas } from '../../../../types/faregas-api';
import type { ConsultaDescuentoResult } from '../../../../services/faregas-descuentos.api';
import { SelectorDescuento } from './SelectorDescuento';
import { MensajeError, type ErroresCampo } from '../../faregas-wizard-errores';
import { GestorCuotasCredito, type CuotaCreditoItem } from '../../../components/GestorCuotasCredito';
import { evaluarSpotWizard } from '../../faregas-wizard.validation';

type TipoPago = PagoAgregado['tipo'];

interface PagoStepProps {
  pagoTab: 'EFECTIVO' | 'TARJETA' | 'BANCO';
  setPagoTab: (tab: TipoPago) => void;
  formPago: FormPagoState;
  setFormPago: React.Dispatch<React.SetStateAction<FormPagoState>>;
  pagosAgregados: PagoAgregado[];
  handleAgregarPago: () => void;
  eliminarPago: (index: number) => void;
  revertirPago?: (index: number) => void;
  totalPagar: number;
  tarifaOriginal?: number;
  descuento?: number;
  labelTarifaOriginal?: string;
  resumenComercial?: ResumenComercialFaregas | null;
  maestrosPago?: MaestrosPagoResponse['data'] | null;
  tipoComprobante: string;
  spotServicio?: { naturalezaSpot?: 'BIEN' | 'SERVICIO' | null; sujetoDetraccion?: boolean | null; codigoSpot?: string | null; porcentajeSpot?: number | null } | null;
  spotProducto?: { productoFacturacionId?: number | null; naturalezaSpot?: 'BIEN' | 'SERVICIO' | null; sujetoDetraccion?: boolean | null; codigoSpot?: string | null; porcentajeSpot?: number | null } | null;
  tipoItemSpot?: 'PRODUCTO' | 'SERVICIO' | 'MIXTO';
  condicionPago: 'CONTADO' | 'CREDITO';
  onCondicionPagoChange: (condicion: 'CONTADO' | 'CREDITO') => void;
  fechaInicioCredito: string;
  fechaVencimientoCredito: string;
  cuotasCredito?: CuotaCreditoItem[];
  onCuotasCreditoChange?: (cuotas: CuotaCreditoItem[]) => void;
  onFechaInicioCreditoChange: (fecha: string) => void;
  onFechaVencimientoCreditoChange: (fecha: string) => void;
  compact?: boolean;
  erroresCampo?: ErroresCampo;
  onCorregirCampo?: (campo: string) => void;
  certificadoId?: number;
  descuentoActual?: ConsultaDescuentoResult | null;
  onDescuentoChange?: (descuento: ConsultaDescuentoResult | null) => void;
  confirmarCambioACortesia?: () => Promise<boolean>;
}

export function PagoStep({
  pagoTab,
  setPagoTab,
  formPago,
  setFormPago,
  pagosAgregados,
  handleAgregarPago,
  eliminarPago,
  revertirPago,
  totalPagar,
  tarifaOriginal = totalPagar,
  descuento = 0,
  resumenComercial,
  maestrosPago,
  tipoComprobante,
  spotServicio,
  spotProducto,
  tipoItemSpot = 'SERVICIO',
  labelTarifaOriginal = "Certificado:",
  condicionPago,
  onCondicionPagoChange,
  fechaInicioCredito,
  fechaVencimientoCredito,
  cuotasCredito = [],
  onCuotasCreditoChange,
  onFechaInicioCreditoChange,
  onFechaVencimientoCreditoChange,
  compact = false,
  erroresCampo = {},
  onCorregirCampo,
  certificadoId,
  descuentoActual = null,
  onDescuentoChange = () => undefined,
  confirmarCambioACortesia,
}: PagoStepProps) {

  const [avisoPagoConfirmado, setAvisoPagoConfirmado] = useState<string>('');
  const esCortesia = Boolean(descuentoActual?.autorizaGratuidad);
  const totalPagarCalculado = esCortesia ? 0 : totalPagar;
  const evaluacionSpot = evaluarSpotWizard({
    tipoComprobante,
    total: totalPagar,
    esCortesia,
    servicio: tipoItemSpot === 'PRODUCTO' ? spotProducto : spotServicio,
    tipoItem: tipoItemSpot,
    umbralComercial: maestrosPago?.politicaSpot?.umbralComercial,
  });
  const totalExigible = esCortesia
    ? 0
    : (condicionPago === 'CREDITO' && evaluacionSpot.aplica ? evaluacionSpot.netoCobrar : totalPagarCalculado);
  const pagado = pagosAgregados.reduce((sum, p) => sum + parseFloat(p.importe), 0);
  const pendiente = esCortesia ? 0 : (totalExigible - pagado);
  const excesoPagado = Math.max(0, pagado - totalExigible);
  const descuentoVisual = esCortesia ? tarifaOriginal : descuento;
  const cuentaFaregas = maestrosPago?.cuentasCorrientes?.[0];
  const entidadFaregas = maestrosPago?.entidadesFinancieras?.find(
    (entidad) => entidad.key === cuentaFaregas?.entidadfinanciera_key
  );
  const detalleCuentaFaregas = maestrosPago?.cuentaFaregas;
  const tarjetaSeleccionada = (maestrosPago?.tarjetas || []).find((tarjeta) => tarjeta.key === formPago.tarjetaKey);
  const nombreTarjetaSeleccionada = String(tarjetaSeleccionada?.nombre || '').toUpperCase();
  const esMedioAlternativo = ['YAPE', 'PLIN', 'CUPONIDAD'].some((nombre) => nombreTarjetaSeleccionada.includes(nombre));
  const esBoleta = String(tipoComprobante || '').toUpperCase() === 'BOLETA';
  const prefijoEvaluacionSpot = evaluacionSpot.umbralComercialAlcanzado
    ? `El importe cumple el umbral comercial de S/ ${evaluacionSpot.umbralComercial.toFixed(2)}`
    : 'La evaluación legal del concepto confirma';
  const mensajeSpotNoAplicado = evaluacionSpot.motivoExclusion === 'BIEN_MUEBLE_NO_SUJETO_A_SPOT'
    ? `${prefijoEvaluacionSpot}, pero el producto está configurado como no sujeto a detracción. No se calcula SPOT y el total se mantiene en S/ ${totalPagarCalculado.toFixed(2)}.`
    : evaluacionSpot.motivoExclusion === 'SERVICIO_EXCLUIDO_POR_CONFIGURACION'
      ? `${prefijoEvaluacionSpot}, pero el servicio está configurado como no sujeto a detracción. No se calcula SPOT y el total se mantiene en S/ ${totalPagarCalculado.toFixed(2)}.`
      : evaluacionSpot.motivoExclusion === 'IMPORTE_MENOR_O_IGUAL_A_700'
        ? 'El concepto está clasificado como sujeto a SPOT, pero el importe no supera S/ 700.00; se conserva el total sin detracción.'
        : `Importe bajo el umbral comercial de evaluación de S/ ${evaluacionSpot.umbralComercial.toFixed(2)}. No se aplica detracción y se conserva el total.`;

  useEffect(() => {
    if (pagoTab !== 'BANCO' || !cuentaFaregas) return;
    setFormPago((prev) => {
      if (
        prev.entidadFinancieraKey === cuentaFaregas.entidadfinanciera_key
        && prev.cuentaCorrienteKey === cuentaFaregas.key
      ) return prev;
      return {
        ...prev,
        entidadFinancieraKey: cuentaFaregas.entidadfinanciera_key,
        cuentaCorrienteKey: cuentaFaregas.key,
      };
    });
  }, [
    cuentaFaregas,
    formPago.cuentaCorrienteKey,
    formPago.entidadFinancieraKey,
    pagoTab,
    setFormPago,
  ]);

  const handleInput = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormPago((prev) => ({
      ...prev,
      [e.target.name]: e.target.value.toUpperCase(),
      ...(e.target.name === 'tarjetaKey' ? { modalidadTarjeta: '' } : {}),
    }));
  };

  const agregarMockPago = () => {
    if (!formPago.importe) return;
    handleAgregarPago();
  };

  return (
    <div className={`${compact ? 'space-y-4' : 'space-y-8'} animate-in fade-in slide-in-from-bottom-4 duration-500`}>
      <div className={`flex items-center gap-3 border-b border-slate-200 ${compact ? 'pb-3' : 'pb-4'}`}>
        <div className="bg-[#052a79]/10 p-2.5 rounded-xl">
          <CreditCard className="w-6 h-6 text-[#052a79]" />
        </div>
        <div>
          <h3 className="text-xl font-bold text-slate-800">Pago</h3>
          <p className="text-sm text-slate-500">
            {condicionPago === 'CREDITO'
              ? 'Configure el período y las cuotas. No se registran cobros de caja para un crédito puro.'
              : 'Registre uno o varios medios de pago. La información se guarda en el borrador Faregas.'}
          </p>
        </div>
      </div>

      <div className={`grid grid-cols-1 lg:grid-cols-3 ${compact ? 'gap-5' : 'gap-8'}`}>
        
        {/* PANEL IZQUIERDO: INGRESAR PAGO */}
        <div className={`lg:col-span-2 ${compact ? 'space-y-4' : 'space-y-6'}`}>
          <div className={`rounded-2xl border-2 border-slate-200 bg-white ${compact ? 'p-4' : 'p-5'}`}>
            <label className="mb-2 block text-xs font-bold text-slate-500">CONDICIÓN DE PAGO</label>
            <select
              value={esCortesia ? 'CONTADO' : condicionPago}
              disabled={esBoleta || esCortesia}
              onChange={(event) => onCondicionPagoChange(event.target.value as 'CONTADO' | 'CREDITO')}
              className="w-full rounded-xl border-2 border-slate-200 p-3 font-bold text-[#052a79] disabled:bg-slate-100 disabled:text-slate-600"
            >
              <option value="CONTADO">{esCortesia ? 'CONTADO — CORTESÍA (Operación Gratuita)' : 'CONTADO — debe completar el pago'}</option>
              {!esBoleta && !esCortesia && <option value="CREDITO">CRÉDITO — el saldo se distribuirá en cuotas</option>}
            </select>
            {esCortesia ? (
              <p className="mt-2 text-xs font-semibold text-emerald-700">Las operaciones de cortesía se emiten exclusivamente al contado con importe S/ 0.00.</p>
            ) : esBoleta ? (
              <p className="mt-2 text-xs font-semibold text-slate-500">La boleta sólo admite condición de pago CONTADO.</p>
            ) : null}
            
            {!esCortesia && condicionPago === 'CREDITO' && (
              <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/60 p-3 space-y-3">
                <p className="text-xs font-black tracking-wide text-[#052a79]">PERÍODO DEL CRÉDITO</p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div data-campo-error={erroresCampo.fechaInicioCredito ? true : undefined}>
                    <label className="mb-1 block text-xs font-bold text-slate-600">FECHA DE INICIO *</label>
                    <input
                      type="date"
                      value={fechaInicioCredito}
                      onChange={(event) => onFechaInicioCreditoChange(event.target.value)}
                      className={`w-full rounded-lg border-2 p-2.5 font-semibold ${erroresCampo.fechaInicioCredito ? 'border-red-500' : 'border-slate-200'}`}
                    />
                    <MensajeError campo="fechaInicioCredito" errores={erroresCampo} />
                  </div>
                  <div data-campo-error={erroresCampo.fechaVencimientoCredito ? true : undefined}>
                    <label className="mb-1 block text-xs font-bold text-slate-600">FECHA DE VENCIMIENTO *</label>
                    <input
                      type="date"
                      min={fechaInicioCredito || undefined}
                      value={fechaVencimientoCredito}
                      onChange={(event) => onFechaVencimientoCreditoChange(event.target.value)}
                      className={`w-full rounded-lg border-2 p-2.5 font-semibold ${erroresCampo.fechaVencimientoCredito ? 'border-red-500' : 'border-slate-200'}`}
                    />
                    <MensajeError campo="fechaVencimientoCredito" errores={erroresCampo} />
                  </div>
                </div>

                {pagosAgregados.length > 0 ? (
                  <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs font-semibold text-amber-900 shadow-sm">
                    <div className="mb-1 flex items-center gap-2 font-bold text-amber-800">
                      <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />
                      <span>Hay cobros de caja previos</span>
                    </div>
                    <p>Se conservan los pagos por S/ {pagado.toFixed(2)}. El crédito puro no admite cobros iniciales; cambie a CONTADO o regularice esos pagos por el proceso autorizado antes de continuar.</p>
                  </div>
                ) : pendiente <= 0 ? (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs font-semibold text-amber-900 shadow-sm">
                    <div className="flex items-center gap-2 font-bold text-amber-800 mb-1">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>Pago Completo Confirmado</span>
                    </div>
                    <p>
                      Esta operación registra pagos confirmados por el 100% del importe (S/ {totalPagar.toFixed(2)}). No existe saldo pendiente para financiar al crédito.
                    </p>
                    <p className="mt-1 text-slate-600">
                      Para emitir a crédito, la operación debe conservar un saldo pendiente por financiar. Si se completó el pago, la condición debe ser <strong>CONTADO</strong>.
                    </p>
                  </div>
                ) : (
                  <div data-campo-error={erroresCampo.cuotas ? true : undefined}>
                    <GestorCuotasCredito
                      saldoAFinanciar={pendiente}
                      fechaInicioCredito={fechaInicioCredito}
                      fechaVencimientoCredito={fechaVencimientoCredito}
                      cuotas={cuotasCredito}
                      onChangeCuotas={(nuevas) => onCuotasCreditoChange?.(nuevas)}
                      compact={compact}
                      error={erroresCampo.cuotas}
                    />
                    <MensajeError campo="cuotas" errores={erroresCampo} />
                  </div>
                )}
              </div>
            )}
          </div>

          {condicionPago === 'CONTADO' && <div className="rounded-2xl border-2 border-slate-200 bg-white p-5 space-y-4">
            <SelectorDescuento
              certificadoId={certificadoId}
              descuentoActual={descuentoActual}
              onDescuentoChange={onDescuentoChange}
              tienePagosRegistrados={pagosAgregados.length > 0}
              confirmarCambioACortesia={confirmarCambioACortesia}
            />
          </div>}
          {condicionPago === 'CREDITO' && descuentoVisual > 0 && (
            <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
              CRÉDITO no admite descuentos ni cortesías. Vuelva a CONTADO para retirar el beneficio antes de continuar; no se emitirán cuotas con el total descontado.
            </div>
          )}

          {condicionPago === 'CONTADO' && <div className="bg-white border-2 border-slate-200 rounded-2xl overflow-hidden">
            {esCortesia && (
              <div className="p-4 bg-emerald-50 border-b border-emerald-200 flex items-center gap-3">
                <AlertCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                <div>
                  <p className="text-xs font-black text-emerald-900 uppercase">CORTESÍA — Operación gratuita. No requiere registrar pagos.</p>
                  <p className="text-[11px] font-semibold text-emerald-700">Esta certificación no genera deuda ni requiere registrar pagos en efectivo, tarjeta ni banco.</p>
                </div>
              </div>
            )}
            <div className="border-b border-slate-200 p-3"><div className="fg-pestanas">
              {['EFECTIVO', 'TARJETA', 'BANCO'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  disabled={esCortesia}
                  onClick={() => setPagoTab(tab as TipoPago)}
                  className={`fg-pestana ${esCortesia ? 'opacity-50 cursor-not-allowed' : ''}`} data-activa={pagoTab === tab}
                >
                  {tab}
                </button>
              ))}
            </div></div>

            <div className={`${compact ? 'space-y-4 p-4' : 'space-y-6 p-6'} ${esCortesia ? 'opacity-50 pointer-events-none' : ''}`}>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">MONTO (S/)</label>
                  <input
                    type="number"
                    name="importe"
                    disabled={esCortesia}
                    value={formPago.importe || ''}
                    onChange={handleInput}
                    className="w-full p-3 border-2 border-slate-200 rounded-xl font-bold text-lg focus:border-[#f59e0b] focus:ring-0 disabled:bg-slate-100"
                    placeholder="0.00"
                  />
                </div>
                {pagoTab !== 'EFECTIVO' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">N° OPERACIÓN / REFERENCIA</label>
                    <input
                      type="text"
                      name="nroOperacion"
                      disabled={esCortesia}
                      value={formPago.nroOperacion || ''}
                      onChange={handleInput}
                      className="w-full p-3 border-2 border-slate-200 rounded-xl capitalize font-bold focus:border-[#f59e0b] focus:ring-0 disabled:bg-slate-100"
                      placeholder="EJ: 123456"
                    />
                  </div>
                )}
              </div>

              {pagoTab === 'TARJETA' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">MARCA / MEDIO</label>
                    <select name="tarjetaKey" value={formPago.tarjetaKey || ''} onChange={handleInput} className="w-full p-3 border-2 border-slate-200 rounded-xl capitalize font-bold focus:border-[#f59e0b] focus:ring-0">
                      <option value="">-- SELECCIONAR --</option>
                      {(maestrosPago?.tarjetas || []).map((tarjeta) => (
                        <option key={tarjeta.key} value={tarjeta.key}>{tarjeta.nombre}</option>
                      ))}
                    </select>
                  </div>
                  {tarjetaSeleccionada && !esMedioAlternativo && (
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1">MODALIDAD DE TARJETA</label>
                      <select name="modalidadTarjeta" value={formPago.modalidadTarjeta || ''} onChange={handleInput} className="w-full p-3 border-2 border-slate-200 rounded-xl font-bold focus:border-[#f59e0b] focus:ring-0">
                        <option value="">-- SELECCIONAR --</option>
                        <option value="DEBITO">DÉBITO</option>
                        <option value="CREDITO">CRÉDITO</option>
                      </select>
                    </div>
                  )}
                </div>
              )}

              {pagoTab === 'BANCO' && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">ENTIDAD FINANCIERA</label>
                    <input
                      type="text"
                      readOnly
                      value={detalleCuentaFaregas?.entidad || entidadFaregas?.nombre || ''}
                      className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 p-3 font-bold text-slate-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">CUENTA FAREGAS</label>
                    <input
                      type="text"
                      readOnly
                      value={detalleCuentaFaregas?.numero || ''}
                      className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 p-3 font-bold text-slate-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">CCI</label>
                    <input
                      type="text"
                      readOnly
                      value={detalleCuentaFaregas?.cci || ''}
                      className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 p-3 font-bold text-slate-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">FECHA DEPÓSITO</label>
                    <input type="date" name="fechaDeposito" max={new Date().toISOString().slice(0, 10)} value={formPago.fechaDeposito || ''} onChange={handleInput} className="w-full p-3 border-2 border-slate-200 rounded-xl font-bold focus:border-[#f59e0b] focus:ring-0" />
                  </div>
                  {!cuentaFaregas && (
                    <p className="md:col-span-2 xl:col-span-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">
                      La cuenta bancaria FAREGAS no está configurada. No registre el pago hasta corregir la configuración.
                    </p>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={esCortesia}
                onClick={agregarMockPago}
                className={`w-full flex items-center justify-center gap-2 py-3 bg-[#052a79] text-white rounded-xl font-bold hover:bg-[#041e56] transition ${
                  esCortesia ? 'opacity-50 cursor-not-allowed' : ''
                }`}
              >
                <PlusCircle className="w-5 h-5" /> AGREGAR PAGO
              </button>
            </div>
          </div>}

          {condicionPago === 'CONTADO' && <div
            className={`rounded-2xl border-2 bg-white ${erroresCampo.pagos ? 'border-red-500' : 'border-slate-200'} ${compact ? 'p-4' : 'p-6'}`}
            data-campo-error={erroresCampo.pagos ? true : undefined}
          >
            <h4 className={`text-sm font-bold text-slate-700 capitalize ${compact ? 'mb-2' : 'mb-4'}`}>Pagos Registrados</h4>
            
            {avisoPagoConfirmado && (
              <div className="mb-3 rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-bold text-amber-800">Operación protegida</p>
                  <p>{avisoPagoConfirmado}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setAvisoPagoConfirmado('')}
                  className="text-amber-700 hover:text-amber-900 font-bold ml-1"
                >
                  ✕
                </button>
              </div>
            )}

            {esCortesia ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-center">
                <p className="text-xs font-bold text-emerald-800">Operación gratuita por cortesía: sin pagos registrados.</p>
              </div>
            ) : pagosAgregados.length === 0 ? (
              <p className="text-slate-400 text-sm italic">No hay pagos registrados.</p>
            ) : (
              <div className="space-y-3">
                {pagosAgregados.map((p, idx) => (
                  <div key={idx} className="flex justify-between items-center p-4 bg-slate-50 rounded-xl border border-slate-100">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-slate-800">{p.tipo} {p.tarjetaKey ? `- ${p.tarjetaKey}` : ''} {p.modalidadTarjeta ? `(${p.modalidadTarjeta === 'DEBITO' ? 'DÉBITO' : 'CRÉDITO'})` : ''}</p>
                        {p.id && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-300">
                            CONFIRMADO
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 capitalize">{p.nroOperacion ? `Operación: ${p.nroOperacion}` : 'Sin referencia'}</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="font-bold text-[#052a79] text-lg">S/ {parseFloat(p.importe).toFixed(2)}</span>
                      <button
                        type="button"
                        onClick={() => {
                          if (p.id) {
                            if (revertirPago) {
                              revertirPago(idx);
                              return;
                            }
                            setAvisoPagoConfirmado('Este pago está confirmado en caja y no puede eliminarse desde el borrador. Requiere el proceso de anulación o ajuste autorizado por caja.');
                            return;
                          }
                          setAvisoPagoConfirmado('');
                          onCorregirCampo?.('pagos');
                          eliminarPago(idx);
                        }}
                        className={`transition ${
                          p.id
                            ? 'text-slate-300 hover:text-amber-600 cursor-pointer'
                            : 'text-red-400 hover:text-red-600'
                        }`}
                        title={p.id ? (revertirPago ? 'Corregir cobro confirmado' : 'Pago confirmado en caja (protegido)') : 'Eliminar pago'}
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <MensajeError campo="pagos" errores={erroresCampo} />
          </div>}
        </div>

        {/* PANEL DERECHO: RESUMEN */}
        <div className="lg:col-span-1">
          <div className={`sticky top-6 rounded-2xl border-2 border-[#052a79]/10 bg-[#f4f9ff] ${compact ? 'p-4' : 'p-6'}`}>
            <h4 className={`font-bold text-[#052a79] capitalize tracking-wider ${compact ? 'mb-4' : 'mb-6'}`}>Resumen de Cuenta</h4>
            
            <div className={compact ? 'space-y-3' : 'space-y-4'}>
              <div className="flex justify-between items-center"><span className="text-slate-500 font-semibold">{labelTarifaOriginal}</span><span className="font-bold text-slate-700">S/ {tarifaOriginal.toFixed(2)}</span></div>
              {condicionPago === 'CONTADO' && descuentoVisual > 0 && (
                <div className="flex justify-between items-center">
                  <span className="text-emerald-700 font-semibold">{esCortesia ? 'Cortesía de taller:' : 'Descuento certificado:'}</span>
                  <span className="font-black text-emerald-700">- S/ {descuentoVisual.toFixed(2)}</span>
                </div>
              )}
              {resumenComercial?.requiereChip && (
                <div className="flex justify-between items-center"><span className="text-slate-500 font-semibold">Chip y porta chip:</span><span className="font-bold text-slate-700">S/ {resumenComercial.precioChip.toFixed(2)}</span></div>
              )}
              {resumenComercial?.requiereChip && <div className="h-px bg-slate-200" />}
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-semibold">Total comprobante:</span>
                <span className="text-slate-800 font-black text-xl">S/ {totalPagarCalculado.toFixed(2)}</span>
              </div>
              {evaluacionSpot.aplica && (
                <div className="space-y-1.5 rounded-xl bg-amber-50/90 p-2.5 border border-amber-200">
                  <p className="text-[11px] font-bold text-amber-900">Código SPOT {evaluacionSpot.codigoSpot} · {evaluacionSpot.descripcionSpot}</p>
                  <div className="flex justify-between items-center text-amber-800 font-semibold text-xs">
                    <span>Detracción SPOT ({evaluacionSpot.porcentaje}%):</span>
                    <span className="font-bold">S/ {evaluacionSpot.montoDetraccion.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center text-amber-900 font-semibold text-xs">
                    <span>Responsable del depósito:</span>
                    <span className="font-bold">EMPRESA</span>
                  </div>
                  <div className="flex justify-between items-center border-t border-amber-200/60 pt-1">
                    <span className="text-slate-700 font-bold text-xs">{condicionPago === 'CREDITO' ? 'Neto a financiar:' : 'Total a cobrar en caja:'}</span>
                    <span className="font-black text-slate-900 text-base">S/ {totalExigible.toFixed(2)}</span>
                  </div>
                </div>
              )}
              {condicionPago === 'CREDITO' ? descuentoVisual > 0 ? (
                <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
                  Total a financiar pendiente de corrección: retire el descuento desde CONTADO.
                </p>
              ) : pagosAgregados.length === 0 ? (
                <div className="flex justify-between items-center border-t border-slate-200 pt-3">
                  <span className="text-slate-600 font-bold text-sm">Total a financiar:</span>
                  <span className="text-[#052a79] font-black text-2xl">S/ {totalExigible.toFixed(2)}</span>
                </div>
              ) : (
                <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
                  Crédito bloqueado: hay cobros previos por S/ {pagado.toFixed(2)}. No se eliminaron ni se contarán como cuotas.
                </p>
              ) : <>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-semibold">Pagado en caja:</span>
                  <span className="text-green-600 font-bold text-lg">S/ {pagado.toFixed(2)}</span>
                </div>
                <div className={`h-px bg-slate-200 ${compact ? 'my-3' : 'my-4'}`} />
                <div className="flex justify-between items-center">
                  <span className="text-slate-600 font-bold text-sm">Falta Pagar:</span>
                  <span className={`font-black text-2xl ${pendiente <= 0.009 ? 'text-green-600' : 'text-red-600'}`}>
                    S/ {Math.max(0, pendiente).toFixed(2)}
                  </span>
                </div>
              </>}
            </div>
            {evaluacionSpot.aplica && (
              <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-2 text-center text-xs font-semibold text-amber-900 leading-tight">
                Detracción SPOT S/ {evaluacionSpot.montoDetraccion.toFixed(2)} ({evaluacionSpot.porcentaje}%) — depósito a cargo de la empresa. La empresa realizará el depósito de detracción al Banco de la Nación.
              </div>
            )}
            {tipoComprobante === 'BOLETA' && totalPagar > 700 && (
              <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
                Boleta: no se aplica detracción por este comprobante. Por superar S/ 700, los datos de identificación del comprador deben constar en el comprobante.
              </p>
            )}
            {tipoComprobante === 'FACTURA' && evaluacionSpot.requiereRevision && (
              <div role="alert" className="mt-3 rounded-lg border border-red-300 bg-red-50 p-3 text-xs font-semibold text-red-800">
                {evaluacionSpot.motivoExclusion === 'CONCEPTOS_MIXTOS_REQUIEREN_REVISION'
                  ? 'Esta factura combina productos y servicios. El tratamiento SPOT de cada base no se puede inferir del total; revise los conceptos antes de emitir.'
                  : tipoItemSpot === 'PRODUCTO'
                  ? `Producto fiscal #${spotProducto?.productoFacturacionId ?? 'sin vínculo'}: clasificación SPOT pendiente o incompleta. Revise este registro en Configuración → Productos antes de emitir.`
                  : 'No se puede verificar la clasificación SPOT de esta operación. Revise naturaleza fiscal, estado, código y tasa en Configuración → Productos fiscales (o la clasificación vigente del servicio) antes de emitir.'}
              </div>
            )}
            {tipoComprobante === 'FACTURA' && !evaluacionSpot.aplica && !evaluacionSpot.requiereRevision && (
              <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-700">
                {mensajeSpotNoAplicado}
              </p>
            )}
            {evaluacionSpot.aplica && (
              <div className="mt-2 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                <span>Estado del depósito de detracción</span><strong className="text-amber-700">PENDIENTE — constancia no registrada</strong>
              </div>
            )}
            {evaluacionSpot.aplica && (
              <p className="mt-2 text-[11px] text-slate-600">Cuenta Banco de la Nación: se usa la cuenta vinculada al RUC emisor en la configuración de NubeFact del ambiente activo.</p>
            )}
            {excesoPagado > 0.009 && (
              <div role="alert" className="mt-3 rounded-lg border border-red-300 bg-red-50 p-3 text-xs font-semibold text-red-800">
                Pago registrado excede el total a cobrar en S/ {excesoPagado.toFixed(2)}. El pago existente se conserva; revise y regularice la inconsistencia antes de confirmar.
              </div>
            )}
            {esCortesia ? (
              <div className={`${compact ? 'mt-4' : 'mt-6'} rounded-lg border border-emerald-300 bg-emerald-100 p-3 text-center text-xs font-bold text-emerald-800`}>
                Cortesía aplicada. Puede continuar sin registrar pagos.
              </div>
            ) : condicionPago === 'CREDITO' && pagosAgregados.length > 0 ? (
              <p className={`rounded-lg border border-amber-300 bg-amber-50 p-3 text-center text-xs font-bold text-amber-900 ${compact ? 'mt-4' : 'mt-6'}`}>
                Cambie a CONTADO o regularice los cobros previos antes de continuar con crédito.
              </p>
            ) : condicionPago === 'CREDITO' ? (
              <p className={`text-xs font-bold text-center text-blue-600 ${compact ? 'mt-4' : 'mt-6'}`}>
                No se registra dinero en caja. El total se financiará en las cuotas programadas.
              </p>
            ) : pendiente > 0.009 ? (
              <p className={`text-xs font-bold text-center capitalize ${compact ? 'mt-4' : 'mt-6'} text-red-500`}>
                Debe completar el saldo para continuar
              </p>
            ) : (
              <div className={`${compact ? 'mt-4' : 'mt-6'} rounded-lg border border-green-200 bg-green-100 p-3 text-center text-xs font-bold capitalize text-green-700`}>
                Monto Completo
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
