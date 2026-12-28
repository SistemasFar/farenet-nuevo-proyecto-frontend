import { DatosFacturacion } from './DatosFacturacion';
import React, { useEffect, useState } from 'react';
import { Trash2, Search, Loader2 } from 'lucide-react';
import Swal from 'sweetalert2';
import type { FormFacturacionState } from '../../NuevoCertificadoView';
import { MensajeError, claseConError, type ErroresCampo } from '../../faregas-wizard-errores';
import { faregasClientesApi } from '../../../../services/faregas-clientes.api';
import { resolverTipoComprobantePorDocumento } from '../../faregas-wizard.validation';
import { documentoTitularValido, esMismoNombre, obtenerTitularPrincipal } from '../../titular-principal';

/** Clase original de los campos de titular; el error sólo cambia el color. */
const CLASE_CAMPO = 'w-full h-[42px] px-3 border-2 border-slate-200 rounded-lg text-slate-800 font-semibold focus:border-fg-medio focus:ring-0 capitalize transition-colors';

export interface TitularState {
  _uuid: string; // for React keys
  titularId: number | null;
  orden: number;
  clienteId: number | null;
  tipoDocumento: string;
  nroDocumento: string;
  nombreRazonSocial: string;
  direccion: string;
}

interface TitularesListProps {
  titulares: TitularState[];
  setTitulares: React.Dispatch<React.SetStateAction<TitularState[]>>;
  formFacturacion: FormFacturacionState;
  setFormFacturacion: React.Dispatch<React.SetStateAction<FormFacturacionState>>;
  onRemoveTitular?: (titular: TitularState) => Promise<void>;
  erroresCampo?: ErroresCampo;
  onCorregirCampo?: (campo: string) => void;
  mostrarTitulares?: boolean;
  mostrarFacturacion?: boolean;
  /** Oculta la opción «Facturar al dueño principal» (certificación por esquela). */
  ocultarOpcionFacturar?: boolean;
  mostrarDireccionTitular?: boolean;
  integrarPropietarioGlpAnual?: boolean;
  soloLectura?: boolean;
}

export function TitularesList({
  titulares,
  setTitulares,
  formFacturacion,
  setFormFacturacion,
  onRemoveTitular,
  erroresCampo = {},
  onCorregirCampo,
  mostrarTitulares = true,
  mostrarFacturacion = true,
  ocultarOpcionFacturar = false,
  mostrarDireccionTitular = false,
  integrarPropietarioGlpAnual = false,
  soloLectura = false,
}: TitularesListProps) {
  const [buscandoUuid, setBuscandoUuid] = useState<string | null>(null);

  useEffect(() => {
    // El certificado siempre tiene un dueño principal que se pueda completar, también si el borrador se guardó sin él.
    if (titulares.length > 0) return;
    setTitulares(prev => prev.length > 0 ? prev : [
      {
        _uuid: Math.random().toString(36).substring(2) + Date.now().toString(36),
        titularId: null,
        orden: 1,
        clienteId: null,
        tipoDocumento: '',
        nroDocumento: '',
        nombreRazonSocial: '',
        direccion: ''
      }
    ]);
  }, [titulares, setTitulares]);

  const facturarAlTitular = Boolean(titulares.length > 0 && formFacturacion.usarTitularPrincipalFac);
  const titularPrincipal = obtenerTitularPrincipal(titulares);
  // Sin tipo ni número se muestra DNI, que es el habitual; un número guardado sin tipo obliga a elegirlo.
  const tipoVisible = (titular: TitularState) => titular.tipoDocumento || (titular.nroDocumento ? '' : 'DNI');
  const obligatorio = <span className="text-red-500" aria-hidden="true">*</span>;
  const errorTitular = (indice: number, campo: string) => erroresCampo[`titular.${indice}.${campo}`];
  const limpiarTitular = (indice: number, campo: string) => onCorregirCampo?.(`titular.${indice}.${campo}`);

  const handleFacturarAlTitularChange = (checked: boolean) => {
    if (!checked || !titularPrincipal) {
      setFormFacturacion((prev) => ({ ...prev, usarTitularPrincipalFac: false }));
      return;
    }

    // El DNI o RUC se pide sólo en facturación. Se conserva el que ya esté escrito si es de la misma persona o todavía no
    // tiene nombre; si era de un tercero se descarta. Un dueño histórico con documento válido lo propone, y se puede cambiar.
    // Con el dueño aún sin nombre, la persona ya escrita en facturación es el dueño.
    const nombreDueno = titularPrincipal.nombreRazonSocial.trim() ? titularPrincipal.nombreRazonSocial : formFacturacion.razonSocialFac;
    if (nombreDueno !== titularPrincipal.nombreRazonSocial) handleChange(titularPrincipal._uuid, 'nombreRazonSocial', nombreDueno);
    const documentoPropio = !formFacturacion.razonSocialFac.trim() || esMismoNombre(nombreDueno, formFacturacion.razonSocialFac);
    const conservarFacturado = documentoPropio && Boolean(formFacturacion.nroDocFac);
    const proponerHistorico = !conservarFacturado
      && documentoTitularValido(titularPrincipal.tipoDocumento, titularPrincipal.nroDocumento);
    const tipoDocumentoFac = (proponerHistorico && titularPrincipal.tipoDocumento)
      || formFacturacion.tipoDocumentoFac || (formFacturacion.tipoDocFac === 'FACTURA' ? 'RUC' : 'DNI');
    const nroDocFac = proponerHistorico ? titularPrincipal.nroDocumento : conservarFacturado ? formFacturacion.nroDocFac : '';
    limpiarTitular(0, 'nombreRazonSocial');
    ['tipoDocFac', 'tipoDocumentoFac', 'nroDocFac', 'razonSocialFac', 'direccionFac']
      .forEach((campo) => onCorregirCampo?.(campo));
    setFormFacturacion((prev) => {
      const tipoDocFac = resolverTipoComprobantePorDocumento(tipoDocumentoFac, prev.tipoDocFac);
      return {
        ...prev,
        usarTitularPrincipalFac: true,
        tipoDocFac,
        tipoDocumentoFac,
        nroDocFac,
        razonSocialFac: nombreDueno,
        direccionFac: (documentoPropio && prev.direccionFac) || titularPrincipal.direccion,
        condicionPagoFac: tipoDocFac === 'BOLETA' ? 'CONTADO' : prev.condicionPagoFac,
        fechaVencimientoFac: tipoDocFac === 'BOLETA' ? '' : prev.fechaVencimientoFac,
        cuotasFac: tipoDocFac === 'BOLETA' ? [] : prev.cuotasFac,
      };
    });
  };
  
  const handleChange = (uuid: string, field: keyof TitularState, value: string) => {
    setTitulares(prev => prev.map(t => {
      if (t._uuid !== uuid) return t;
      let finalValue = value.toUpperCase();
      
      if (field === 'nroDocumento') {
        const tipo = t.tipoDocumento || 'DNI';
        if (tipo === 'DNI') {
          finalValue = finalValue.replace(/[^0-9]/g, '').slice(0, 8);
        } else if (tipo === 'RUC') {
          finalValue = finalValue.replace(/[^0-9]/g, '').slice(0, 11);
        } else {
          finalValue = finalValue.replace(/[^A-Z0-9]/g, '').slice(0, 15);
        }
        // Otro documento es otra persona en el maestro de clientes.
        return { ...t, tipoDocumento: tipo, nroDocumento: finalValue, clienteId: finalValue === t.nroDocumento ? t.clienteId : null };
      } else if (field === 'tipoDocumento') {
        // Reset doc number if type changes
        return { ...t, [field]: finalValue, nroDocumento: '', clienteId: null };
      } else if (field === 'nombreRazonSocial' && uuid === titularPrincipal?._uuid) {
        // Su documento no se ve: con otro nombre, el DNI o RUC histórico podría ser de otra persona.
        return { ...t, nombreRazonSocial: finalValue, tipoDocumento: '', nroDocumento: '', clienteId: null };
      }
      
      return { ...t, [field]: finalValue };
    }));
  };

  /** Busca en los clientes propios y, si no está, usa la misma consulta DNI/RUC que facturación. */
  const consultarPersona = async (tipo: string, numero: string): Promise<any> => {
    try {
      const response = await faregasClientesApi.autocompletarPersona(tipo, numero);
      if (response?.data) return response.data;
    } catch (error: any) {
      if (error?.status !== 404) throw error;
      try {
        const externa = await faregasClientesApi.consultarDocumento(tipo, numero);
        if (externa?.encontrado && externa.data) return { ...externa.data, origen: externa.origen };
      } catch {
        // Sin consulta externa se informa «no encontrado» y se continúa a mano.
      }
      throw error;
    }
    return null;
  };

  const handleBuscarCliente = async (titular: TitularState, index: number) => {
    if (buscandoUuid) return;

    const tipo = String(titular.tipoDocumento || 'DNI').trim().toUpperCase();
    const numero = String(titular.nroDocumento || '').trim().toUpperCase();

    if (!numero) {
      await Swal.fire({
        icon: 'warning',
        title: 'Documento requerido',
        text: 'Ingrese el número de documento a consultar.',
      });
      return;
    }

    if (tipo === 'DNI' && !/^\d{8}$/.test(numero)) {
      await Swal.fire({
        icon: 'warning',
        title: 'Documento inválido',
        text: 'El DNI debe tener 8 dígitos numéricos.',
      });
      return;
    }

    if (tipo === 'RUC' && !/^\d{11}$/.test(numero)) {
      await Swal.fire({
        icon: 'warning',
        title: 'Documento inválido',
        text: 'El RUC debe tener 11 dígitos numéricos.',
      });
      return;
    }

    setBuscandoUuid(titular._uuid);
    try {
      const persona = await consultarPersona(tipo, numero);

      let actualizado = false;
      setTitulares((prev) => {
        const titularActual = prev.find((t) => t._uuid === titular._uuid);
        if (!titularActual) return prev;
        if (
          String(titularActual.tipoDocumento || '').trim().toUpperCase() !== tipo ||
          String(titularActual.nroDocumento || '').trim().toUpperCase() !== numero
        ) {
          return prev;
        }

        actualizado = true;
        limpiarTitular(index, 'nroDocumento');
        limpiarTitular(index, 'nombreRazonSocial');
        limpiarTitular(index, 'direccion');

        return prev.map((t) => {
          if (t._uuid !== titular._uuid) return t;
          return {
            ...t,
            nombreRazonSocial: (persona?.nombreRazonSocial || t.nombreRazonSocial || '').toUpperCase(),
            direccion: (persona?.direccion || t.direccion || '').toUpperCase(),
            clienteId: (persona?.origen === 'FAREGAS' && persona?.id) ? Number(persona.id) : t.clienteId,
          };
        });
      });

      if (actualizado && persona && (persona.nombreRazonSocial || persona.direccion)) {
        const origenTexto = ({
          FAREGAS: 'Datos recuperados de clientes Faregas.',
          RENIEC: 'Datos obtenidos de consulta DNI.',
          SUNAT: 'Datos obtenidos de consulta RUC.',
        } as Record<string, string>)[persona.origen] || 'Datos recuperados de clientes Farenet.';
        await Swal.fire({
          icon: 'success',
          title: 'Cliente encontrado',
          text: origenTexto,
          timer: 1800,
          showConfirmButton: false,
        });
      } else if (!actualizado) {
        // Documento modificado durante la espera
      } else {
        await Swal.fire({
          icon: 'info',
          title: 'Cliente no encontrado',
          text: 'No se encontraron datos para este documento. Puede ingresar los datos manualmente.',
          timer: 2500,
          showConfirmButton: false,
        });
      }
    } catch (err: any) {
      if (err?.status === 404 || err?.message?.toLowerCase().includes('no encontrada') || err?.message?.toLowerCase().includes('no encontrado')) {
        await Swal.fire({
          icon: 'info',
          title: 'Cliente no encontrado',
          text: 'No se encontraron datos para este documento. Puede ingresar los datos manualmente.',
          timer: 2500,
          showConfirmButton: false,
        });
      } else {
        await Swal.fire({
          icon: 'warning',
          title: 'Consulta no disponible',
          text: err?.message || 'No fue posible consultar el cliente. Puede ingresar los datos manualmente.',
        });
      }
    } finally {
      setBuscandoUuid(null);
    }
  };

  const handleRemove = (titular: TitularState) => {
    const { _uuid: uuid, titularId } = titular;
    if (titularId) {
      Swal.fire({
        title: '¿Quitar copropietario?',
        text: 'Dejará de figurar en este borrador. Los certificados emitidos no cambian.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Sí, eliminar',
        cancelButtonText: 'Cancelar'
      }).then((result) => {
        if (result.isConfirmed) {
          if (onRemoveTitular) void onRemoveTitular(titular);
        }
      });
    } else {
      setTitulares(prev => prev.filter(t => t._uuid !== uuid));
    }
  };

  return (
    <div className="space-y-4">
      {mostrarTitulares && (<>
      <div className="flex justify-between items-center border-b border-slate-200 pb-2" data-propietario-certificado={integrarPropietarioGlpAnual || undefined}>
        <h4 className="text-sm font-bold text-fg-azul capitalize tracking-wider">
          {integrarPropietarioGlpAnual ? '1. PROPIETARIO' : '1. Propietario / Dueño del Vehículo'}
        </h4>
      </div>

      {titulares.map((t, index) => (
        <div key={t._uuid} className="bg-white p-4 rounded-xl border border-slate-200 relative">
          <div className="mb-2 flex items-center justify-end gap-2 sm:absolute sm:right-4 sm:top-4 sm:mb-0">
            <span className="text-xs font-bold text-slate-400 bg-white px-2 py-1 rounded-md border border-slate-200 shadow-sm">
              {t.titularId ? 'GUARDADO' : 'NUEVO'} | ORDEN {t.orden}
            </span>
            {/* El principal se corrige, no se elimina: sin él no hay certificado. */}
            {t._uuid !== titularPrincipal?._uuid && <button type="button" onClick={() => handleRemove(t)} disabled={soloLectura} className={`text-red-500 hover:bg-red-100 p-1.5 rounded-lg transition-colors ${soloLectura ? 'opacity-50 cursor-not-allowed' : ''}`} title="Eliminar copropietario" aria-label="Eliminar copropietario">
              <Trash2 className="w-4 h-4" />
            </button>}
          </div>
          
          <h5 className="font-bold text-slate-700 mb-3 text-sm">Dueño {index + 1} {index === 0 && '(PRINCIPAL)'}</h5>

          {index === 0 && !ocultarOpcionFacturar && (
            <label className="mb-4 flex cursor-pointer items-center gap-3 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-fg-azul">
              <input
                type="checkbox"
                checked={facturarAlTitular}
                onChange={(event) => handleFacturarAlTitularChange(event.target.checked)}
                disabled={soloLectura}
                className="h-4 w-4 accent-fg-azul"
              />
              Facturar al dueño principal
            </label>
          )}
          
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Del dueño principal sólo se pide el nombre; su DNI o RUC se escribe en Datos para facturación. */}
            {t._uuid !== titularPrincipal?._uuid && <>
            <div className="md:col-span-1">
              <label className="block text-xs font-bold text-slate-500 mb-1">Tipo de documento {obligatorio}</label>
              <select
                name={`titular.${index}.tipoDocumento`}
                aria-label={`Tipo de documento del dueño ${index + 1}`}
                value={tipoVisible(t)}
                onChange={(e) => {
                  limpiarTitular(index, 'tipoDocumento');
                  limpiarTitular(index, 'nroDocumento');
                  handleChange(t._uuid, 'tipoDocumento', e.target.value);
                }}
                disabled={soloLectura}
                className={claseConError(CLASE_CAMPO, Boolean(errorTitular(index, 'tipoDocumento')))}
                data-campo-error={errorTitular(index, 'tipoDocumento') ? true : undefined}
              >
                {!tipoVisible(t) && <option value="">Seleccione</option>}
                <option value="DNI">DNI</option>
                <option value="RUC">RUC</option>
              </select>
              <MensajeError campo={`titular.${index}.tipoDocumento`} errores={erroresCampo} />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-bold text-slate-500 mb-1">
                {t.tipoDocumento === 'RUC' ? 'Número de RUC' : 'Número de DNI'} {obligatorio}
              </label>
              <div className="flex gap-2">
                <input
                  name={`titular.${index}.nroDocumento`}
                  aria-label={`Número de documento del dueño ${index + 1}`}
                  value={t.nroDocumento}
                  inputMode="numeric"
                  maxLength={t.tipoDocumento === 'RUC' ? 11 : 8}
                  placeholder={t.tipoDocumento === 'RUC' ? '11 dígitos' : '8 dígitos'}
                  onChange={(e) => {
                    limpiarTitular(index, 'nroDocumento');
                    handleChange(t._uuid, 'nroDocumento', e.target.value);
                  }}
                  readOnly={soloLectura}
                  className={claseConError(
                    'h-[42px] min-w-0 flex-1 px-3 border-2 border-slate-200 rounded-lg text-slate-800 font-semibold focus:border-fg-medio focus:ring-0 uppercase transition-colors',
                    Boolean(errorTitular(index, 'nroDocumento'))
                  )}
                  data-campo-error={errorTitular(index, 'nroDocumento') ? true : undefined}
                />
                <button
                  type="button"
                  onClick={() => handleBuscarCliente(t, index)}
                  disabled={soloLectura || Boolean(buscandoUuid)}
                  className="flex h-[42px] items-center justify-center rounded-lg bg-slate-200 px-3 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Buscar cliente en el sistema"
                  aria-label="Buscar cliente"
                >
                  {buscandoUuid === t._uuid ? (
                    <Loader2 className="h-5 w-5 animate-spin text-slate-600" />
                  ) : (
                    <Search className="h-5 w-5 text-slate-600" />
                  )}
                </button>
              </div>
              <MensajeError campo={`titular.${index}.nroDocumento`} errores={erroresCampo} />
            </div>
            </>}
            <div className="md:col-span-4">
              <label className="block text-xs font-bold text-slate-500 mb-1">{t._uuid === titularPrincipal?._uuid ? 'Nombre completo' : 'Nombre / razón social'} {obligatorio}</label>
              <input name={`titular.${index}.nombreRazonSocial`} value={t.nombreRazonSocial} onChange={(e) => { limpiarTitular(index, 'nombreRazonSocial'); handleChange(t._uuid, 'nombreRazonSocial', e.target.value); }} readOnly={soloLectura} className={claseConError(CLASE_CAMPO, Boolean(errorTitular(index, 'nombreRazonSocial')))} data-campo-error={errorTitular(index, 'nombreRazonSocial') ? true : undefined} />
              <MensajeError campo={`titular.${index}.nombreRazonSocial`} errores={erroresCampo} />
            </div>
            {mostrarDireccionTitular && t._uuid !== titularPrincipal?._uuid && <div className="md:col-span-4">
              <label className="block text-xs font-bold text-slate-500 mb-1">Dirección</label>
              <input value={t.direccion} onChange={(e) => { limpiarTitular(index, 'direccion'); handleChange(t._uuid, 'direccion', e.target.value); }} readOnly={soloLectura} className={claseConError(CLASE_CAMPO, Boolean(errorTitular(index, 'direccion')))} data-campo-error={errorTitular(index, 'direccion') ? true : undefined} />
              <MensajeError campo={`titular.${index}.direccion`} errores={erroresCampo} />
            </div>}
          </div>
        </div>
      ))}
      
      </>)}

      {mostrarFacturacion && (
        <DatosFacturacion
          titulares={titulares}
          setTitulares={setTitulares}
          formFacturacion={formFacturacion}
          setFormFacturacion={setFormFacturacion}
          erroresCampo={erroresCampo}
          onCorregirCampo={onCorregirCampo}
        />
      )}
    </div>
  );
}
