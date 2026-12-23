import React, { useEffect, useState } from 'react';
import { Search, ReceiptText, Loader2 } from 'lucide-react';
import Swal from 'sweetalert2';
import type { FormFacturacionState } from '../../NuevoCertificadoView';
import type { TitularState } from './TitularesList';
import { MensajeError, claseConError, type ErroresCampo } from '../../faregas-wizard-errores';
import { faregasClientesApi } from '../../../../services/faregas-clientes.api';
import { atributosDocumento, REGLAS_DOCUMENTO, validarDocumento } from '../../../Usuarios/usuariosValidacion';
import { resolverTipoComprobantePorDocumento } from '../../faregas-wizard.validation';
import { obtenerTitularPrincipal } from '../../titular-principal';

const TIPOS_DOCUMENTO_FACTURACION = [
  { value: 'DNI', catalogKey: 'dni', label: 'DNI' },
  { value: 'RUC', catalogKey: 'ruc', label: 'RUC' },
  { value: 'CARNETEXTRANJERIA', catalogKey: 'carnetextranjeria', label: 'CARNÉ DE EXTRANJERÍA' },
] as const;

const normalizarTipoDocumento = (value: unknown) => {
  const tipo = String(value || '').trim().toUpperCase().replace(/[^A-Z]/g, '');
  if (tipo === 'CARNETDEEXTRANJERIA' || tipo === 'CE') return 'CARNETEXTRANJERIA';
  return tipo;
};

const claveCatalogoDocumento = (tipo: string) =>
  TIPOS_DOCUMENTO_FACTURACION.find((item) => item.value === tipo)?.catalogKey || '';

export interface DatosFacturacionProps {
  titulares: TitularState[];
  /** Permite ajustar DNI o RUC del dueño cuando se cambia el comprobante y todavía no tiene número. */
  setTitulares?: React.Dispatch<React.SetStateAction<TitularState[]>>;
  formFacturacion: FormFacturacionState;
  setFormFacturacion: React.Dispatch<React.SetStateAction<FormFacturacionState>>;
  erroresCampo?: ErroresCampo;
  onCorregirCampo?: (campo: string) => void;
  tituloSeccion?: string;
  dataSeccion?: string;
  soloLectura?: boolean;
}

export function DatosFacturacion({
  titulares,
  setTitulares,
  formFacturacion,
  setFormFacturacion,
  erroresCampo = {},
  onCorregirCampo,
  tituloSeccion,
  dataSeccion,
  soloLectura = false,
}: DatosFacturacionProps) {
  const [buscando, setBuscando] = useState(false);
  const [errorDocumentoConsulta, setErrorDocumentoConsulta] = useState<string | null>(null);
  const titularPrincipal = obtenerTitularPrincipal(titulares);
  const facturarAlTitular = Boolean(titulares.length > 0 && formFacturacion.usarTitularPrincipalFac);
  const titularSinDocumento = Boolean(titularPrincipal && !titularPrincipal.nroDocumento);
  // Al facturar al dueño, su documento se escribe una sola vez: en la tarjeta del propietario.
  const documentoDelTitular = facturarAlTitular;
  const direccionDelTitular = facturarAlTitular && Boolean(titularPrincipal?.direccion);
  const tipoDocumentoSeleccionado = normalizarTipoDocumento(formFacturacion.tipoDocumentoFac || (formFacturacion.tipoDocFac === 'FACTURA' ? 'RUC' : 'DNI'));
  const atributosNumeroDocumento = atributosDocumento(claveCatalogoDocumento(tipoDocumentoSeleccionado));

  useEffect(() => {
    setFormFacturacion((prev) => {
      const tipoDocFac = resolverTipoComprobantePorDocumento(prev.tipoDocumentoFac, prev.tipoDocFac);
      if (!tipoDocFac || tipoDocFac === prev.tipoDocFac) return prev;
      return {
        ...prev,
        tipoDocFac,
        condicionPagoFac: tipoDocFac === 'BOLETA' ? 'CONTADO' : prev.condicionPagoFac,
        fechaVencimientoFac: tipoDocFac === 'BOLETA' ? '' : prev.fechaVencimientoFac,
        cuotasFac: tipoDocFac === 'BOLETA' ? [] : prev.cuotasFac,
      };
    });
  }, [formFacturacion.tipoDocumentoFac, setFormFacturacion]);

  const handleFacturacionChange = (field: keyof FormFacturacionState, value: string | boolean) => {
    onCorregirCampo?.(String(field));
    setFormFacturacion((prev) => {
      if (typeof value === 'boolean') return { ...prev, [field]: value };

      let normalizado = typeof value === 'string' ? value.toUpperCase() : value;
      if (field === 'emailFac') normalizado = (value as string).trim().toLowerCase();
      if (field === 'nroDocFac') {
        const regla = REGLAS_DOCUMENTO[claveCatalogoDocumento(tipoDocumentoSeleccionado)];
        normalizado = regla?.soloDigitos
          ? (value as string).replace(/\D/g, '').slice(0, regla.maxLength)
          : (value as string).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, regla?.maxLength || 20);
        setErrorDocumentoConsulta(
          normalizado ? validarDocumento(claveCatalogoDocumento(tipoDocumentoSeleccionado), normalizado) : null
        );
      }
      if (field === 'telefonoFac') normalizado = (value as string).replace(/\D/g, '').slice(0, 9);
      return { ...prev, [field]: normalizado };
    });
  };

  /** Dueño facturado y aún sin número: el comprobante elegido define si su documento será DNI o RUC. */
  const ajustarTipoDelTitular = (tipoDocumento: 'DNI' | 'RUC') => {
    if (!facturarAlTitular || !titularSinDocumento || !titularPrincipal) return;
    onCorregirCampo?.('titular.0.tipoDocumento');
    onCorregirCampo?.('titular.0.nroDocumento');
    setTitulares?.((prev) => prev.map((titular) => titular._uuid === titularPrincipal._uuid && !titular.nroDocumento
      ? { ...titular, tipoDocumento }
      : titular));
  };

  const handleTipoComprobanteChange = (comprobante: string) => {
    const comprobanteNormalizado = comprobante.trim().toUpperCase();
    onCorregirCampo?.('tipoDocFac');
    onCorregirCampo?.('tipoDocumentoFac');

    if (!comprobanteNormalizado) {
      setFormFacturacion((prev) => ({
        ...prev,
        tipoDocFac: '',
      }));
      return;
    }

    if (comprobanteNormalizado === 'FACTURA') {
      ajustarTipoDelTitular('RUC');
      const titularEsRuc = titularPrincipal?.tipoDocumento === 'RUC';
      const eraIncompatible = tipoDocumentoSeleccionado !== 'RUC';
      if (eraIncompatible) {
        onCorregirCampo?.('nroDocFac');
        onCorregirCampo?.('razonSocialFac');
        onCorregirCampo?.('direccionFac');
      }
      setErrorDocumentoConsulta(null);
      setFormFacturacion((prev) => ({
        ...prev,
        tipoDocFac: 'FACTURA',
        tipoDocumentoFac: 'RUC',
        usarTitularPrincipalFac: (titularEsRuc || titularSinDocumento) ? prev.usarTitularPrincipalFac : false,
        nroDocFac: eraIncompatible ? '' : prev.nroDocFac,
        razonSocialFac: eraIncompatible && !(titularSinDocumento && prev.usarTitularPrincipalFac) ? '' : prev.razonSocialFac,
        direccionFac: eraIncompatible ? '' : prev.direccionFac,
      }));
      return;
    }

    if (comprobanteNormalizado === 'BOLETA') {
      ajustarTipoDelTitular('DNI');
      const titularEsDniOCe = Boolean(
        titularPrincipal?.tipoDocumento && titularPrincipal.tipoDocumento !== 'RUC'
      );
      const eraIncompatible = tipoDocumentoSeleccionado === 'RUC';
      if (eraIncompatible) {
        onCorregirCampo?.('nroDocFac');
        onCorregirCampo?.('razonSocialFac');
        onCorregirCampo?.('direccionFac');
      }
      setErrorDocumentoConsulta(null);
      setFormFacturacion((prev) => ({
        ...prev,
        tipoDocFac: 'BOLETA',
        tipoDocumentoFac: eraIncompatible ? 'DNI' : (prev.tipoDocumentoFac || 'DNI'),
        usarTitularPrincipalFac: (titularEsDniOCe || titularSinDocumento) ? prev.usarTitularPrincipalFac : false,
        nroDocFac: eraIncompatible ? '' : prev.nroDocFac,
        razonSocialFac: eraIncompatible && !(titularSinDocumento && prev.usarTitularPrincipalFac) ? '' : prev.razonSocialFac,
        direccionFac: eraIncompatible ? '' : prev.direccionFac,
        condicionPagoFac: 'CONTADO',
        fechaVencimientoFac: '',
        cuotasFac: [],
      }));
      return;
    }

    setFormFacturacion((prev) => ({
      ...prev,
      tipoDocFac: comprobanteNormalizado,
    }));
  };

  const handleTipoDocumentoChange = (tipo: string) => {
    const tipoNormalizado = normalizarTipoDocumento(tipo);
    const nuevoComprobante = tipoNormalizado === 'RUC' ? 'FACTURA' : 'BOLETA';
    const eraIncompatible = (tipoNormalizado === 'RUC' && tipoDocumentoSeleccionado !== 'RUC')
      || (tipoNormalizado !== 'RUC' && tipoDocumentoSeleccionado === 'RUC');

    onCorregirCampo?.('tipoDocumentoFac');
    onCorregirCampo?.('tipoDocFac');
    if (eraIncompatible) {
      onCorregirCampo?.('nroDocFac');
      onCorregirCampo?.('razonSocialFac');
      onCorregirCampo?.('direccionFac');
    }
    setErrorDocumentoConsulta(null);

    const titularEsCompatible = tipoNormalizado === 'RUC'
      ? titularPrincipal?.tipoDocumento === 'RUC'
      : Boolean(titularPrincipal?.tipoDocumento && titularPrincipal.tipoDocumento !== 'RUC');

    setFormFacturacion((prev) => ({
      ...prev,
      tipoDocumentoFac: tipoNormalizado,
      tipoDocFac: nuevoComprobante,
      usarTitularPrincipalFac: (titularEsCompatible || titularSinDocumento) ? prev.usarTitularPrincipalFac : false,
      nroDocFac: eraIncompatible ? '' : prev.nroDocFac,
      razonSocialFac: eraIncompatible && !(titularSinDocumento && prev.usarTitularPrincipalFac) ? '' : prev.razonSocialFac,
      direccionFac: eraIncompatible ? '' : prev.direccionFac,
      condicionPagoFac: nuevoComprobante === 'BOLETA' ? 'CONTADO' : prev.condicionPagoFac,
      fechaVencimientoFac: nuevoComprobante === 'BOLETA' ? '' : prev.fechaVencimientoFac,
      cuotasFac: nuevoComprobante === 'BOLETA' ? [] : prev.cuotasFac,
    }));
  };

  const buscarClienteFacturacion = async () => {
    if (buscando) return;
    const tipoDocumento = tipoDocumentoSeleccionado;
    const claveCatalogo = claveCatalogoDocumento(tipoDocumento);
    if (!claveCatalogo) {
      await Swal.fire({
        icon: 'warning',
        title: 'Tipo de documento requerido',
        text: 'Seleccione el tipo de documento que desea consultar.',
      });
      return;
    }
    const docNormalizado = String(formFacturacion.nroDocFac || '').trim().toUpperCase();
    const errorDocumento = validarDocumento(claveCatalogo, docNormalizado);
    setErrorDocumentoConsulta(errorDocumento);
    if (errorDocumento) {
      await Swal.fire({ icon: 'warning', title: 'Documento inválido', text: errorDocumento });
      return;
    }

    setBuscando(true);
    try {
      const response = await faregasClientesApi.consultarDocumento(tipoDocumento, docNormalizado);
      if (response && response.encontrado && response.data) {
        const cliente = response.data;

        onCorregirCampo?.('nroDocFac');
        onCorregirCampo?.('razonSocialFac');
        onCorregirCampo?.('direccionFac');
        onCorregirCampo?.('emailFac');
        onCorregirCampo?.('telefonoFac');

        setFormFacturacion((prev) => {
          const tipoComprobante = resolverTipoComprobantePorDocumento(tipoDocumento, prev.tipoDocFac);
          return {
            ...prev,
            tipoDocFac: tipoComprobante,
            tipoDocumentoFac: tipoDocumento,
            razonSocialFac: cliente.nombreRazonSocial || prev.razonSocialFac,
            direccionFac: cliente.direccion || prev.direccionFac,
            emailFac: cliente.correo || cliente.email || prev.emailFac,
            telefonoFac: cliente.telefono || prev.telefonoFac,
            condicionPagoFac: tipoComprobante === 'BOLETA' ? 'CONTADO' : prev.condicionPagoFac,
            fechaVencimientoFac: tipoComprobante === 'BOLETA' ? '' : prev.fechaVencimientoFac,
            cuotasFac: tipoComprobante === 'BOLETA' ? [] : prev.cuotasFac,
          };
        });

        const textoOrigen = response.origen === 'FAREGAS'
          ? 'Datos recuperados de Faregas.'
          : response.origen === 'RENIEC'
            ? 'Datos obtenidos de consulta DNI.'
            : response.origen === 'SUNAT'
              ? 'Datos obtenidos de consulta RUC.'
              : 'Datos obtenidos de consulta externa.';
        await Swal.fire({
          icon: 'success',
          title: 'Cliente encontrado',
          text: textoOrigen,
          timer: 2000,
          showConfirmButton: false,
        });
      } else if (response?.origen === 'EXTERNO_NO_CONFIGURADO') {
        await Swal.fire({
          icon: 'info',
          title: 'Consulta externa no configurada',
          text: 'Consulta externa no configurada. Puede completar los datos manualmente.',
        });
      } else if (response?.origen === 'SIN_PROVEEDOR_PARA_TIPO') {
        await Swal.fire({
          icon: 'info',
          title: 'Consulta externa no disponible para este tipo',
          text: 'No existe consulta externa configurada para este tipo de documento. Complete los datos manualmente.',
        });
      } else if (response?.origen === 'EXTERNO_NO_AUTORIZADO') {
        await Swal.fire({
          icon: 'warning',
          title: 'Consulta externa no autorizada',
          text: 'No fue posible autenticar la consulta externa. Puede completar los datos manualmente.',
        });
      } else if (response?.origen === 'EXTERNO_TIMEOUT') {
        await Swal.fire({
          icon: 'info',
          title: 'Servicio temporalmente no disponible',
          text: 'El servicio de consulta no está disponible temporalmente. Puede completar los datos manualmente.',
        });
      } else if (response?.origen === 'ERROR_EXTERNO') {
        await Swal.fire({
          icon: 'info',
          title: 'Consulta no disponible',
          text: 'No fue posible consultar el documento. Puede completar los datos manualmente.',
        });
      } else if (response?.origen === 'NO_ENCONTRADO') {
        await Swal.fire({
          icon: 'info',
          title: 'Sin coincidencias',
          text: 'No se encontraron datos para este documento.',
          timer: 2500,
          showConfirmButton: false,
        });
      } else {
        await Swal.fire({
          icon: 'info',
          title: 'Consulta no disponible',
          text: 'No fue posible consultar el documento. Puede completar los datos manualmente.',
        });
      }
    } catch {
      await Swal.fire({
        icon: 'info',
        title: 'Consulta no disponible',
        text: 'No fue posible consultar el documento. Puede completar los datos manualmente.',
      });
    } finally {
      setBuscando(false);
    }
  };

  return (
    <div
      className="overflow-hidden rounded-xl border-2 border-blue-200 bg-white"
      data-seccion-facturacion={dataSeccion || 'datos-facturacion'}
    >
      <div className="flex flex-col gap-3 border-b border-blue-200 bg-white p-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-[#052a79] p-2 text-white">
            <ReceiptText className="h-5 w-5" />
          </div>
          <div>
            <h5 className="text-sm font-black capitalize text-[#052a79]">
              {tituloSeccion || 'DATOS PARA FACTURACIÓN'}
            </h5>
            <p className="text-xs font-medium text-slate-600">
              Se utilizarán posteriormente para emitir la boleta o factura.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-4">
        {facturarAlTitular && !titulares.length && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800 md:col-span-4">
            Agregue el dueño principal para completar automáticamente los datos de facturación.
          </div>
        )}

        <div>
          <label htmlFor="tipoDocFac" className="mb-1 block text-xs font-bold text-slate-500">
            TIPO DE COMPROBANTE <span className="text-red-500" aria-hidden="true">*</span>
          </label>
          <select
            id="tipoDocFac"
            name="tipoDocFac"
            value={formFacturacion.tipoDocFac}
            disabled={soloLectura}
            onChange={(event) => handleTipoComprobanteChange(event.target.value)}
            className={claseConError(
              'h-[42px] w-full rounded-lg border-2 border-slate-200 px-3 font-semibold text-slate-800 focus:border-[#f59e0b] disabled:bg-slate-100 disabled:text-slate-500',
              Boolean(erroresCampo['tipoDocFac'])
            )}
            data-campo-error={erroresCampo['tipoDocFac'] ? true : undefined}
            aria-invalid={erroresCampo['tipoDocFac'] ? true : undefined}
            aria-describedby={erroresCampo['tipoDocFac'] ? 'error-tipoDocFac' : undefined}
          >
            <option value="">Seleccione BOLETA o FACTURA</option>
            <option value="BOLETA">BOLETA</option>
            <option value="FACTURA">FACTURA</option>
          </select>
          <MensajeError campo="tipoDocFac" errores={erroresCampo} />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-500">
            TIPO DE DOCUMENTO <span className="text-red-500" aria-hidden="true">*</span>
          </label>
          <select
            aria-label="Tipo de documento de facturación"
            value={tipoDocumentoSeleccionado}
            disabled={documentoDelTitular || soloLectura}
            onChange={(event) => handleTipoDocumentoChange(event.target.value)}
            className={claseConError(
              'h-[42px] w-full rounded-lg border-2 border-slate-200 px-3 font-semibold text-slate-800 focus:border-[#f59e0b] disabled:bg-slate-100 disabled:text-slate-500',
              Boolean(erroresCampo['tipoDocumentoFac'])
            )}
            data-campo-error={erroresCampo['tipoDocumentoFac'] ? true : undefined}
          >
            {TIPOS_DOCUMENTO_FACTURACION.map((tipo) => (
              <option key={tipo.value} value={tipo.value}>{tipo.label}</option>
            ))}
          </select>
          <MensajeError campo="tipoDocumentoFac" errores={erroresCampo} />
        </div>

        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-bold text-slate-500">
            NÚMERO DE DOCUMENTO <span className="text-red-500" aria-hidden="true">*</span>
          </label>
          <div className="flex gap-2">
            <input
              aria-label="Número de documento de facturación"
              value={formFacturacion.nroDocFac}
              readOnly={documentoDelTitular || soloLectura}
              onChange={(event) => handleFacturacionChange('nroDocFac', event.target.value)}
              onBlur={() => setErrorDocumentoConsulta(
                formFacturacion.nroDocFac
                  ? validarDocumento(claveCatalogoDocumento(tipoDocumentoSeleccionado), formFacturacion.nroDocFac)
                  : null
              )}
              inputMode={atributosNumeroDocumento.inputMode}
              maxLength={atributosNumeroDocumento.maxLength}
              className={claseConError(
                'h-[42px] min-w-0 flex-1 rounded-lg border-2 border-slate-200 px-3 font-semibold text-slate-800 focus:border-[#f59e0b] read-only:bg-slate-100 read-only:text-slate-500',
                Boolean(erroresCampo['nroDocFac'] || errorDocumentoConsulta)
              )}
              data-campo-error={(erroresCampo['nroDocFac'] || errorDocumentoConsulta) ? true : undefined}
              aria-invalid={(erroresCampo['nroDocFac'] || errorDocumentoConsulta) ? true : undefined}
              aria-describedby={(erroresCampo['nroDocFac'] || errorDocumentoConsulta) ? 'error-nroDocFac' : undefined}
            />
            <button
              type="button"
              onClick={buscarClienteFacturacion}
              disabled={soloLectura || buscando}
              className="flex h-[42px] items-center justify-center rounded-lg bg-slate-200 px-3 transition-colors hover:bg-slate-300 disabled:opacity-50 disabled:cursor-not-allowed"
              title="Buscar cliente en Faregas / Consulta externa"
              aria-label="Buscar cliente"
            >
              {buscando ? (
                <Loader2 className="h-5 w-5 animate-spin text-slate-600" />
              ) : (
                <Search className="h-5 w-5 text-slate-600" />
              )}
            </button>
          </div>
          {errorDocumentoConsulta
            ? <p id="error-nroDocFac" className="mt-1 text-xs font-semibold text-red-600">{errorDocumentoConsulta}</p>
            : <MensajeError campo="nroDocFac" errores={erroresCampo} />}
        </div>

        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-bold text-slate-500">NOMBRE / RAZÓN SOCIAL</label>
          <input
            value={formFacturacion.razonSocialFac}
            readOnly={facturarAlTitular || soloLectura}
            onChange={(event) => handleFacturacionChange('razonSocialFac', event.target.value)}
            maxLength={100}
            className={claseConError(
              'h-[42px] w-full rounded-lg border-2 border-slate-200 px-3 font-semibold capitalize text-slate-800 focus:border-[#f59e0b] read-only:bg-slate-100 read-only:text-slate-500',
              Boolean(erroresCampo['razonSocialFac'])
            )}
            data-campo-error={erroresCampo['razonSocialFac'] ? true : undefined}
            aria-invalid={erroresCampo['razonSocialFac'] ? true : undefined}
            aria-describedby={erroresCampo['razonSocialFac'] ? 'error-razonSocialFac' : undefined}
          />
        </div>

        <div className="md:col-span-4">
          <label className="mb-1 block text-xs font-bold text-slate-500">DIRECCIÓN FISCAL (OPCIONAL)</label>
          <input
            value={formFacturacion.direccionFac}
            readOnly={direccionDelTitular || soloLectura}
            onChange={(event) => handleFacturacionChange('direccionFac', event.target.value)}
            maxLength={100}
            className={claseConError(
              'h-[42px] w-full rounded-lg border-2 border-slate-200 px-3 font-semibold capitalize text-slate-800 focus:border-[#f59e0b] read-only:bg-slate-100 read-only:text-slate-500',
              Boolean(erroresCampo['direccionFac'])
            )}
            data-campo-error={erroresCampo['direccionFac'] ? true : undefined}
            aria-invalid={erroresCampo['direccionFac'] ? true : undefined}
            aria-describedby={erroresCampo['direccionFac'] ? 'error-direccionFac' : undefined}
          />
        </div>

        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-bold text-slate-500">
            CORREO ELECTRÓNICO (OPCIONAL)
          </label>
          <input
            type="email"
            value={formFacturacion.emailFac}
            readOnly={soloLectura}
            onChange={(event) => handleFacturacionChange('emailFac', event.target.value)}
            className={claseConError(
              'h-[42px] w-full rounded-lg border-2 border-slate-200 px-3 font-semibold text-slate-800 focus:border-[#f59e0b]',
              Boolean(erroresCampo['emailFac'])
            )}
            data-campo-error={erroresCampo['emailFac'] ? true : undefined}
            aria-invalid={erroresCampo['emailFac'] ? true : undefined}
            aria-describedby={erroresCampo['emailFac'] ? 'error-emailFac' : undefined}
          />
        </div>

        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-bold text-slate-500">
            TELÉFONO <span className="text-red-500" aria-hidden="true">*</span>
          </label>
          <input
            type="tel"
            required
            aria-required="true"
            value={formFacturacion.telefonoFac}
            readOnly={soloLectura}
            onChange={(event) => handleFacturacionChange('telefonoFac', event.target.value)}
            maxLength={9}
            className={claseConError(
              'h-[42px] w-full rounded-lg border-2 border-slate-200 px-3 font-semibold text-slate-800 focus:border-[#f59e0b]',
              Boolean(erroresCampo['telefonoFac'])
            )}
            data-campo-error={erroresCampo['telefonoFac'] ? true : undefined}
            aria-invalid={erroresCampo['telefonoFac'] ? true : undefined}
            aria-describedby={erroresCampo['telefonoFac'] ? 'error-telefonoFac' : undefined}
          />
        </div>

        <div className="rounded-lg border border-blue-100 bg-white px-4 py-3 text-xs font-medium text-slate-600 md:col-span-4">
          {facturarAlTitular
            ? 'El documento y el nombre se toman del propietario. Para cambiarlos, edite la tarjeta del dueño principal. La dirección fiscal es opcional.'
            : 'La boleta o factura se emitirá a una persona o empresa diferente del dueño del vehículo.'}
        </div>
      </div>
    </div>
  );
}
