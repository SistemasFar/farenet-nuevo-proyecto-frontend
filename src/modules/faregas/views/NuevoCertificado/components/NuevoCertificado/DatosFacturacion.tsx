import React, { useEffect, useState } from 'react';
import { Search, ReceiptText, Loader2 } from 'lucide-react';
import Swal from 'sweetalert2';
import type { FormFacturacionState } from '../../NuevoCertificadoView';
import type { TitularState } from './TitularesList';
import { MensajeError, claseConError, type ErroresCampo } from '../../faregas-wizard-errores';
import { faregasClientesApi } from '../../../../services/faregas-clientes.api';
import { atributosDocumento, REGLAS_DOCUMENTO, validarDocumento } from '../../../Usuarios/usuariosValidacion';
import { resolverTipoComprobantePorDocumento } from '../../faregas-wizard.validation';
import { esMismoNombre, obtenerTitularPrincipal } from '../../titular-principal';

const TIPOS_DOCUMENTO_FACTURACION = [
  { value: 'DNI', catalogKey: 'dni', label: 'DNI' },
  { value: 'RUC', catalogKey: 'ruc', label: 'RUC' },
  { value: 'CARNETEXTRANJERIA', catalogKey: 'carnetextranjeria', label: 'Carné de extranjería' },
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
  /** Permite completar el nombre del dueño, si está vacío, con el que devuelve la consulta del documento facturado. */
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
        nroDocFac: eraIncompatible ? '' : prev.nroDocFac,
        razonSocialFac: eraIncompatible && !facturarAlTitular ? '' : prev.razonSocialFac,
        direccionFac: eraIncompatible ? '' : prev.direccionFac,
      }));
      return;
    }

    if (comprobanteNormalizado === 'BOLETA') {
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
        nroDocFac: eraIncompatible ? '' : prev.nroDocFac,
        razonSocialFac: eraIncompatible && !facturarAlTitular ? '' : prev.razonSocialFac,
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

    setFormFacturacion((prev) => ({
      ...prev,
      tipoDocumentoFac: tipoNormalizado,
      tipoDocFac: nuevoComprobante,
      nroDocFac: eraIncompatible ? '' : prev.nroDocFac,
      razonSocialFac: eraIncompatible && !facturarAlTitular ? '' : prev.razonSocialFac,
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
        const nombreDueno = titularPrincipal?.nombreRazonSocial.trim() || '';
        const nombreConsultado = String(cliente.nombreRazonSocial || '').trim();
        if (facturarAlTitular && titularPrincipal && !nombreDueno && nombreConsultado) {
          onCorregirCampo?.('titular.0.nombreRazonSocial');
          setTitulares?.((prev) => prev.map((titular) => titular._uuid === titularPrincipal._uuid && !titular.nombreRazonSocial.trim()
            ? { ...titular, nombreRazonSocial: nombreConsultado.toUpperCase() }
            : titular));
        }
        // Con «Facturar al dueño principal» el nombre no cambia; en los demás casos no se pisa lo escrito sin preguntar.
        const escrito = String(formFacturacion.razonSocialFac || '').trim();
        if (!facturarAlTitular && escrito && nombreConsultado && !esMismoNombre(escrito, nombreConsultado)) {
          const respuesta = await Swal.fire({
            icon: 'question',
            title: '¿Reemplazar los datos escritos?',
            text: `El documento figura a nombre de ${nombreConsultado}.`,
            showCancelButton: true,
            confirmButtonText: 'Reemplazar',
            cancelButtonText: 'Mantener lo escrito',
          });
          if (!respuesta.isConfirmed) return;
        }
        const nombreDistinto = facturarAlTitular && Boolean(nombreDueno && nombreConsultado) && !esMismoNombre(nombreDueno, nombreConsultado);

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
            // Al facturar al dueño, el nombre es siempre el del certificado.
            razonSocialFac: (facturarAlTitular && nombreDueno) || cliente.nombreRazonSocial || prev.razonSocialFac,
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
        if (nombreDistinto) {
          await Swal.fire({
            icon: 'warning',
            title: 'Verifique el documento',
            text: `El documento figura a nombre de ${nombreConsultado}, pero el dueño principal es ${nombreDueno}. Corrija el que esté mal o desmarque «Facturar al dueño principal».`,
          });
          return;
        }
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
          <div className="rounded-lg bg-fg-azul p-2 text-white">
            <ReceiptText className="h-5 w-5" />
          </div>
          <div>
            <h5 className="text-sm font-black capitalize text-fg-azul">
              {tituloSeccion || 'Datos para facturación'}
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
            Tipo de comprobante <span className="text-red-500" aria-hidden="true">*</span>
          </label>
          <select
            id="tipoDocFac"
            name="tipoDocFac"
            value={formFacturacion.tipoDocFac}
            disabled={soloLectura}
            onChange={(event) => handleTipoComprobanteChange(event.target.value)}
            className={claseConError(
              'h-[42px] w-full rounded-lg border-2 border-slate-200 px-3 font-semibold text-slate-800 focus:border-fg-medio disabled:bg-slate-100 disabled:text-slate-500',
              Boolean(erroresCampo['tipoDocFac'])
            )}
            data-campo-error={erroresCampo['tipoDocFac'] ? true : undefined}
            aria-invalid={erroresCampo['tipoDocFac'] ? true : undefined}
            aria-describedby={erroresCampo['tipoDocFac'] ? 'error-tipoDocFac' : undefined}
          >
            <option value="">Seleccione BOLETA o FACTURA</option>
            <option value="BOLETA">Boleta</option>
            <option value="FACTURA">Factura</option>
          </select>
          <MensajeError campo="tipoDocFac" errores={erroresCampo} />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-500">
            Tipo de documento <span className="text-red-500" aria-hidden="true">*</span>
          </label>
          <select
            aria-label="Tipo de documento de facturación"
            value={tipoDocumentoSeleccionado}
            disabled={soloLectura}
            onChange={(event) => handleTipoDocumentoChange(event.target.value)}
            className={claseConError(
              'h-[42px] w-full rounded-lg border-2 border-slate-200 px-3 font-semibold text-slate-800 focus:border-fg-medio disabled:bg-slate-100 disabled:text-slate-500',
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
            Número de documento <span className="text-red-500" aria-hidden="true">*</span>
          </label>
          <div className="flex gap-2">
            <input
              aria-label="Número de documento de facturación"
              value={formFacturacion.nroDocFac}
              readOnly={soloLectura}
              onChange={(event) => handleFacturacionChange('nroDocFac', event.target.value)}
              onBlur={() => setErrorDocumentoConsulta(
                formFacturacion.nroDocFac
                  ? validarDocumento(claveCatalogoDocumento(tipoDocumentoSeleccionado), formFacturacion.nroDocFac)
                  : null
              )}
              inputMode={atributosNumeroDocumento.inputMode}
              maxLength={atributosNumeroDocumento.maxLength}
              className={claseConError(
                'h-[42px] min-w-0 flex-1 rounded-lg border-2 border-slate-200 px-3 font-semibold text-slate-800 focus:border-fg-medio read-only:bg-slate-100 read-only:text-slate-500',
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
          <label className="mb-1 block text-xs font-bold text-slate-500">Nombre / razón social</label>
          <input
            value={formFacturacion.razonSocialFac}
            readOnly={facturarAlTitular || soloLectura}
            onChange={(event) => handleFacturacionChange('razonSocialFac', event.target.value)}
            maxLength={100}
            className={claseConError(
              'h-[42px] w-full rounded-lg border-2 border-slate-200 px-3 font-semibold capitalize text-slate-800 focus:border-fg-medio read-only:bg-slate-100 read-only:text-slate-500',
              Boolean(erroresCampo['razonSocialFac'])
            )}
            data-campo-error={erroresCampo['razonSocialFac'] ? true : undefined}
            aria-invalid={erroresCampo['razonSocialFac'] ? true : undefined}
            aria-describedby={erroresCampo['razonSocialFac'] ? 'error-razonSocialFac' : undefined}
          />
        </div>

        <div className="md:col-span-4">
          <label className="mb-1 block text-xs font-bold text-slate-500">Dirección fiscal (opcional)</label>
          <input
            value={formFacturacion.direccionFac}
            readOnly={soloLectura}
            onChange={(event) => handleFacturacionChange('direccionFac', event.target.value)}
            maxLength={100}
            className={claseConError(
              'h-[42px] w-full rounded-lg border-2 border-slate-200 px-3 font-semibold capitalize text-slate-800 focus:border-fg-medio read-only:bg-slate-100 read-only:text-slate-500',
              Boolean(erroresCampo['direccionFac'])
            )}
            data-campo-error={erroresCampo['direccionFac'] ? true : undefined}
            aria-invalid={erroresCampo['direccionFac'] ? true : undefined}
            aria-describedby={erroresCampo['direccionFac'] ? 'error-direccionFac' : undefined}
          />
        </div>

        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-bold text-slate-500">
            Correo electrónico (opcional)
          </label>
          <input
            type="email"
            value={formFacturacion.emailFac}
            readOnly={soloLectura}
            onChange={(event) => handleFacturacionChange('emailFac', event.target.value)}
            className={claseConError(
              'h-[42px] w-full rounded-lg border-2 border-slate-200 px-3 font-semibold text-slate-800 focus:border-fg-medio',
              Boolean(erroresCampo['emailFac'])
            )}
            data-campo-error={erroresCampo['emailFac'] ? true : undefined}
            aria-invalid={erroresCampo['emailFac'] ? true : undefined}
            aria-describedby={erroresCampo['emailFac'] ? 'error-emailFac' : undefined}
          />
        </div>

        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-bold text-slate-500">
            Teléfono <span className="text-red-500" aria-hidden="true">*</span>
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
              'h-[42px] w-full rounded-lg border-2 border-slate-200 px-3 font-semibold text-slate-800 focus:border-fg-medio',
              Boolean(erroresCampo['telefonoFac'])
            )}
            data-campo-error={erroresCampo['telefonoFac'] ? true : undefined}
            aria-invalid={erroresCampo['telefonoFac'] ? true : undefined}
            aria-describedby={erroresCampo['telefonoFac'] ? 'error-telefonoFac' : undefined}
          />
        </div>

        <div className="rounded-lg border border-blue-100 bg-white px-4 py-3 text-xs font-medium text-slate-600 md:col-span-4">
          {facturarAlTitular
            ? 'El nombre se toma del dueño principal. Ingrese aquí su DNI o RUC para el comprobante. La dirección fiscal es opcional.'
            : 'La boleta o factura se emitirá a una persona o empresa diferente del dueño del vehículo.'}
        </div>
      </div>
    </div>
  );
}
