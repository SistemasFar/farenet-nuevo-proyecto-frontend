import { useState } from 'react';
import Swal from 'sweetalert2';
import { AlertTriangle, CheckCircle2, Download, FileUp, Loader2, Search, ShieldCheck, XCircle } from 'lucide-react';
import {
  comprobanteVisible,
  faregasEsquelaApi,
  formatoSoles,
  guardarDocumentoEsquela,
  validarArchivoEsquela,
  type BusquedaEsquela,
  type ComprobanteEsquela,
  type DocumentoEsquela,
  type ResumenEsquela,
  type ServicioOriginalEsquela,
} from '../../services/faregas-esquela.api';
import { DocumentosAsociadosEsquela } from '../../components/DocumentosAsociadosEsquela';
import { UserDisplayName } from '../../components/ui/UserDisplayName';
import { Alert } from '../../components/ui/Alert';

export type TipoOperacionCertificado = 'NORMAL' | 'ESQUELA';

const mensajeError = (e: unknown) => (e instanceof Error ? e.message : '');

/** Error técnico devuelto por el servidor al validar la emisión. */
export interface ErrorTecnicoEmision {
  seccion?: string;
  campo?: string;
  codigo?: string;
  mensaje?: string;
}

const SECCIONES_EMISION: Record<string, string> = {
  vehiculo: 'Datos del vehículo',
  titular: 'Propietarios',
  glp: 'Datos técnicos GLP',
  gnv: 'Datos técnicos GNV',
  conformidad: 'Datos de conformidad',
  cabecera: 'Certificado',
  formato: 'Formato',
};

const ETIQUETAS_VEHICULO_EMISION: Record<string, string> = {
  categoria: 'Categoría', marca: 'Marca', modelo: 'Modelo', version: 'Versión', anio_fabricacion: 'Año de fabricación',
  numero_motor: 'Número de motor', numero_cilindros: 'Número de cilindros', cilindrada: 'Cilindrada', numero_ejes: 'Número de ejes',
  numero_ruedas: 'Número de ruedas', numero_asientos: 'Número de asientos', numero_pasajeros: 'Número de pasajeros',
  longitud: 'Largo', ancho: 'Ancho', alto: 'Alto', peso_neto: 'Peso neto', peso_bruto: 'Peso bruto', carga_util: 'Carga útil',
  vin: 'VIN / N° de serie o chasis', serie_chasis: 'Serie de chasis', combustible: 'Combustible', placa: 'Placa', color: 'Color',
};

const ETIQUETAS_TECNICAS_EMISION: Record<string, string> = {
  vigencia_hasta: 'Vigencia hasta', modalidad: 'Modalidad', taller_autorizado_id: 'Taller autorizado',
  componentes: 'Componentes', verificaciones: 'Verificaciones', observaciones: 'Observaciones',
  expediente_tecnico: 'Expediente técnico', combustible_posterior: 'Combustible posterior', peso_neto_posterior: 'Peso neto posterior',
  nro_documento: 'N° de documento', tipo_documento: 'Tipo de documento', nombre_razon_social: 'Nombre o razón social',
};

const aCamel = (texto: string) => texto.replace(/_([a-z])/g, (_, letra: string) => letra.toUpperCase());

/** Clave del campo del asistente donde se corrige el error técnico informado por el servidor. */
export const campoWizardDeErrorEmision = (error: ErrorTecnicoEmision): string => {
  const seccion = String(error.seccion || '');
  const campoServidor = String(error.campo || '');
  if (seccion === 'vehiculo') return aCamel(campoServidor);
  if (seccion === 'titular') return 'titulares';
  if (seccion === 'glp' || seccion === 'gnv') {
    if (campoServidor === 'modalidad') return 'modalidadCertificado';
    if (campoServidor === 'vigencia_hasta') return `${seccion}.fechaVigencia`;
    if (campoServidor === 'taller_autorizado_id') return `${seccion}.tallerAutorizadoId`;
    return `${seccion}.${aCamel(campoServidor)}`;
  }
  return `${seccion}.${aCamel(campoServidor)}`;
};

/** Texto legible: sección, campo y motivo exacto del incumplimiento. */
export const describirErrorEmision = (error: ErrorTecnicoEmision) => {
  const seccion = SECCIONES_EMISION[String(error.seccion || '')] || 'Datos técnicos';
  const etiquetaVehiculo = error.seccion === 'vehiculo'
    ? ETIQUETAS_VEHICULO_EMISION[String(error.campo || '')]
    : (ETIQUETAS_TECNICAS_EMISION[String(error.campo || '')] || '');
  const mensaje = String(error.mensaje || '').startsWith('Campo vehiculo requerido')
    ? `Falta completar ${etiquetaVehiculo || error.campo}.`
    : String(error.mensaje || 'Dato no válido.');
  return { seccion, campo: etiquetaVehiculo || '', mensaje };
};

const erroresTecnicosDe = (e: unknown): ErrorTecnicoEmision[] => {
  const detalles = (e as { detalles?: { errores?: unknown } } | null)?.detalles;
  return Array.isArray(detalles?.errores) ? (detalles?.errores as ErrorTecnicoEmision[]) : [];
};

const etiqueta = 'block text-[11px] font-bold uppercase tracking-wide text-slate-500';
const campo = 'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-fg-azul focus:outline-none';

const fecha = (valor?: string | null) => {
  if (!valor) return '-';
  const texto = String(valor);
  const d = new Date(texto.length === 10 ? `${texto}T12:00:00-05:00` : texto);
  return Number.isNaN(d.getTime()) ? texto : new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric',
  }).format(d);
};

const Dato = ({ titulo, valor }: { titulo: string; valor?: string | number | null }) => (
  <div>
    <dt className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{titulo}</dt>
    <dd className="mt-0.5 text-sm font-semibold text-slate-800 break-words">{valor === null || valor === undefined || valor === '' ? '-' : valor}</dd>
  </div>
);

/** Selector de Datos Iniciales. La opción de esquela solo aparece con su permiso. */
export function SelectorTipoOperacion({ valor, onCambiar, puedeEsquela, bloqueado }: {
  valor: TipoOperacionCertificado;
  onCambiar: (valor: TipoOperacionCertificado) => void;
  puedeEsquela: boolean;
  bloqueado?: boolean;
}) {
  // El selector se muestra siempre; sin el permiso la opción se ve deshabilitada y explica qué falta.
  return (
    <div className="mb-4 rounded-xl border border-slate-200 bg-white p-4">
      <label htmlFor="fg-tipo-operacion" className={etiqueta}>Tipo de operación</label>
      <select
        id="fg-tipo-operacion"
        className={`${campo} max-w-sm`}
        value={valor}
        disabled={bloqueado}
        onChange={(event) => onCambiar(event.target.value as TipoOperacionCertificado)}
      >
        <option value="NORMAL">Certificación normal</option>
        <option value="ESQUELA" disabled={!puedeEsquela}>
          {puedeEsquela ? 'Certificación por esquela' : 'Certificación por esquela (requiere permiso)'}
        </option>
      </select>
      {!puedeEsquela && (
        <p className="mt-2 text-xs text-slate-500">
          Para usar la certificación por esquela, un administrador debe asignar a su perfil el permiso
          «Registrar esquela» (bloque Certificación por esquela) en Usuarios &gt; Perfiles.
        </p>
      )}
      {valor === 'ESQUELA' && (
        <p className="mt-2 text-xs text-slate-600">
          Reinspección de un vehículo observado o desaprobado. Se respalda en el comprobante original: no genera cobro ni comprobante nuevo.
        </p>
      )}
    </div>
  );
}

export function ResumenComprobanteOriginal({ comprobante, titulo = 'Comprobante original (solo lectura)' }: {
  comprobante: ComprobanteEsquela | null;
  titulo?: string;
}) {
  if (!comprobante) return null;
  return (
    <section className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <h4 className="mb-3 text-sm font-black text-slate-700">{titulo}</h4>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Dato titulo="Tipo" valor={comprobante.tipoComprobante} />
        <Dato titulo="Serie y número" valor={comprobanteVisible(comprobante)} />
        <Dato titulo="Cliente facturado" valor={comprobante.clienteFacturado} />
        <Dato titulo="Importe original" valor={formatoSoles(comprobante.importeOriginal)} />
        <Dato titulo="Estado fiscal" valor={comprobante.estadoFiscal} />
        <Dato titulo="Fecha" valor={fecha(comprobante.fechaDocumento)} />
        <Dato titulo="Nuevo cobro" valor="S/ 0.00 (sin cobro)" />
      </dl>
    </section>
  );
}

export const textoModalidad = (servicio?: ServicioOriginalEsquela | null) => {
  if (!servicio) return '-';
  if (servicio.familia === 'CONFORMIDAD') return 'No aplica (conformidad)';
  return servicio.modalidad ? (servicio.modalidad === 'ANUAL' ? 'Anual' : 'Inicial') : 'Sin registrar';
};

/** Servicio que la esquela hereda de la operación original: solo lectura, el operador no lo vuelve a elegir. */
export function ServicioHeredado({ servicio, numeroCertificado, placa, comprobante }: {
  servicio?: ServicioOriginalEsquela | null; numeroCertificado: string | null; placa: string | null; comprobante: string | null;
}) {
  if (!servicio) return null;
  return (
    <section className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4" aria-label="Servicio heredado de la operación original">
      <h4 className="mb-1 text-sm font-black text-fg-azul">Servicio heredado (solo lectura)</h4>
      <p className="mb-3 text-xs text-slate-600">La esquela usa el mismo tipo de certificado y la misma modalidad de la operación original.</p>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Dato titulo="Código del certificado original" valor={numeroCertificado || 'Sin certificado emitido'} />
        <Dato titulo="Servicio" valor={[servicio.servicioCodigo, servicio.servicioNombre].filter(Boolean).join(' · ') || '-'} />
        <Dato titulo="Categoría" valor={servicio.categoria || '-'} />
        <Dato titulo="Modalidad" valor={textoModalidad(servicio)} />
        <Dato titulo="Placa" valor={placa} />
        <Dato titulo="Comprobante original" valor={comprobante || '-'} />
      </dl>
    </section>
  );
}

function DatosOrigen({ resultado }: { resultado: BusquedaEsquela }) {
  const { origen, pago } = resultado;
  return (
    <>
    <ServicioHeredado servicio={origen.servicioOriginal} numeroCertificado={origen.numeroCertificado} placa={origen.placa}
      comprobante={resultado.comprobante ? comprobanteVisible(resultado.comprobante) : null} />
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <h4 className="mb-3 text-sm font-black text-slate-700">Operación original (solo lectura)</h4>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Dato titulo="Certificado anterior" valor={origen.numeroCertificado || 'Sin certificado emitido'} />
        <Dato titulo="Placa" valor={origen.placa} />
        <Dato titulo="Vehículo" valor={[origen.vehiculo?.marca, origen.vehiculo?.modelo].filter(Boolean).join(' ')} />
        <Dato titulo="Propietario" valor={origen.propietario?.nombre_razon_social} />
        <Dato titulo="Servicio" valor={origen.servicio} />
        <Dato titulo="Categoría" valor={origen.categoriaServicio} />
        <Dato titulo="Sede" valor={origen.sede} />
        <Dato titulo="Fecha" valor={fecha(origen.fechaOperacion)} />
        <Dato titulo="Resultado anterior" valor={origen.resultadoAnterior} />
        <Dato titulo="Chip" valor={origen.chip?.numeroChip || 'Sin chip'} />
        <Dato titulo="Estado del pago" valor={pago ? `${pago.estado} · saldo ${formatoSoles(pago.saldoPendiente)}` : 'Sin orden de pago'} />
      </dl>
    </section>
    </>
  );
}

function DocumentoActual({ documento }: { documento: DocumentoEsquela | null }) {
  if (!documento) return <p className="text-xs font-semibold text-amber-700">Aún no se adjuntó el documento de esquela.</p>;
  return (
    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700">
      <span className="font-bold">{documento.nombre}</span>
      <span>{(documento.tamano / 1024).toFixed(0)} KB</span>
      <span>{fecha(documento.subidoEn)} · <UserDisplayName usuario={documento.usuario} /></span>
      <button
        type="button"
        onClick={() => guardarDocumentoEsquela(documento).catch((e) => Swal.fire('No se pudo descargar', e.message, 'error'))}
        className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 font-bold text-fg-azul hover:bg-slate-50"
      >
        <Download className="h-3.5 w-3.5" /> Descargar
      </button>
    </div>
  );
}

/**
 * Paso 1 de la certificación por esquela. Sin borrador: busca la operación original, muestra sus datos y su
 * comprobante, y registra la esquela con su documento. Con borrador: muestra el resumen y permite reemplazar el
 * documento mientras siga en borrador.
 */
export function EsquelaDatosIniciales({ certificadoId, resumen, soloLectura, onCreado, onResumen }: {
  certificadoId: number | null;
  resumen: ResumenEsquela | null;
  soloLectura: boolean;
  onCreado: (certificadoId: number) => void;
  onResumen: (resumen: ResumenEsquela | null) => void;
}) {
  const [numeroCertificado, setNumeroCertificado] = useState('');
  const [placa, setPlaca] = useState('');
  const [motivo, setMotivo] = useState('');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [resultado, setResultado] = useState<BusquedaEsquela | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const buscar = async () => {
    setError('');
    setResultado(null);
    if (!numeroCertificado.trim() && !placa.trim()) {
      setError('Ingrese el código del certificado anterior o la placa del vehículo.');
      return;
    }
    setBuscando(true);
    try {
      const respuesta = await faregasEsquelaApi.buscar({ numeroCertificado, placa });
      setResultado(respuesta);
      if (!placa.trim() && respuesta.origen.placa) setPlaca(respuesta.origen.placa);
    } catch (e) {
      setError(mensajeError(e) || 'No se pudo buscar la operación original.');
    } finally {
      setBuscando(false);
    }
  };

  const registrar = async () => {
    if (!resultado?.elegible) return;
    const errorArchivo = validarArchivoEsquela(archivo);
    if (!placa.trim()) { setError('Ingrese la placa del vehículo que regresa a la reinspección.'); return; }
    if (!motivo.trim()) { setError('Indique el motivo u observaciones de la reinspección.'); return; }
    if (errorArchivo) { setError(errorArchivo); return; }
    setGuardando(true);
    setError('');
    try {
      const creado = await faregasEsquelaApi.crear({
        // La operación original se recupera internamente desde la búsqueda.
        numeroCertificado: numeroCertificado.trim() || undefined,
        operacionId: numeroCertificado.trim() ? undefined : String(resultado.origen.operacionId),
        placa, motivo,
      });
      try {
        await faregasEsquelaApi.subirDocumento(creado.certificadoId, archivo as File);
      } catch (e) {
        await Swal.fire('Esquela registrada sin documento', `${mensajeError(e) || 'No se pudo adjuntar el documento.'} Adjúntelo de nuevo antes de emitir.`, 'warning');
      }
      onCreado(creado.certificadoId);
    } catch (e) {
      setError(mensajeError(e) || 'No se pudo registrar la certificación por esquela.');
    } finally {
      setGuardando(false);
    }
  };

  const reemplazarDocumento = async () => {
    if (!certificadoId) return;
    const errorArchivo = validarArchivoEsquela(archivo);
    if (errorArchivo) { setError(errorArchivo); return; }
    setGuardando(true);
    setError('');
    try {
      await faregasEsquelaApi.subirDocumento(certificadoId, archivo as File);
      const actualizado = await faregasEsquelaApi.resumen(certificadoId);
      onResumen(actualizado.esquela);
      setArchivo(null);
    } catch (e) {
      setError(mensajeError(e) || 'No se pudo adjuntar el documento.');
    } finally {
      setGuardando(false);
    }
  };

  const selectorArchivo = (
    <div>
      <label htmlFor="fg-esquela-documento" className={etiqueta}>Documento de esquela (PDF, DOC o DOCX, hasta 10 MB) *</label>
      <input
        id="fg-esquela-documento"
        type="file"
        accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        className={campo}
        onChange={(event) => setArchivo(event.target.files?.[0] || null)}
      />
    </div>
  );

  if (certificadoId && resumen) {
    return (
      <div className="space-y-4">
        <section className="rounded-xl border border-blue-200 bg-blue-50 p-4">
          <h3 className="text-sm font-black text-fg-azul">Certificación por esquela</h3>
          <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Dato titulo="Certificado u operación original" valor={resumen.origenNumeroCertificado || `Operación ${resumen.origenCertificadoId}`} />
            <Dato titulo="Placa" valor={resumen.placa} />
            <Dato titulo="Chip (se conserva)" valor={resumen.chip?.numeroChip || 'Sin chip'} />
            <Dato titulo="Estado" valor={resumen.estado} />
          </dl>
          <p className="mt-3 text-xs text-slate-700"><span className="font-bold">Motivo:</span> {resumen.motivo}</p>
        </section>
        <ResumenComprobanteOriginal comprobante={resumen.comprobante} />
        <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
          <h4 className="text-sm font-black text-slate-700">Documento de esquela</h4>
          <DocumentoActual documento={resumen.documento} />
          {!soloLectura && resumen.estado === 'BORRADOR' && (
            <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              {selectorArchivo}
              <button type="button" onClick={reemplazarDocumento} disabled={guardando || !archivo}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-fg-azul px-4 py-2 text-xs font-black text-white disabled:bg-slate-300">
                {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
                {resumen.documento ? 'Reemplazar documento' : 'Adjuntar documento'}
              </button>
            </div>
          )}
          {error && <p role="alert" className="text-xs font-semibold text-red-700">{error}</p>}
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="mb-3 text-sm font-black text-slate-700">Buscar la operación original</h3>
        <p className="mb-3 text-xs text-slate-600">Busque por el código del certificado anterior o por la placa. La operación original y su comprobante se recuperan automáticamente.</p>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div>
            <label htmlFor="fg-esquela-certificado" className={etiqueta}>Código del certificado</label>
            <input id="fg-esquela-certificado" className={campo} value={numeroCertificado} placeholder="DG-41-000123"
              onChange={(e) => { setNumeroCertificado(e.target.value.toUpperCase()); setResultado(null); }} />
          </div>
          <div>
            <label htmlFor="fg-esquela-placa" className={etiqueta}>Placa</label>
            <input id="fg-esquela-placa" className={campo} value={placa} maxLength={10}
              onChange={(e) => { setPlaca(e.target.value.toUpperCase()); setResultado(null); }} />
          </div>
          <div className="flex items-end">
            <button type="button" onClick={buscar} disabled={buscando}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-fg-azul px-4 py-2 text-xs font-black text-white disabled:bg-slate-300">
              {buscando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} Buscar
            </button>
          </div>
        </div>
      </section>

      {error && <Alert tipo="error">{error}</Alert>}

      {resultado && (
        <>
          {resultado.bloqueos.length > 0 && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4">
              <p className="flex items-center gap-2 text-sm font-black text-red-800"><XCircle className="h-4 w-4" /> No admite certificación por esquela</p>
              <ul className="mt-2 list-disc pl-6 text-xs text-red-800">
                {resultado.bloqueos.map((b) => (
                  <li key={b.codigo}>{b.mensaje}{b.certificadoReemplazante ? ` (${b.certificadoReemplazante})` : ''}</li>
                ))}
              </ul>
            </div>
          )}
          <DatosOrigen resultado={resultado} />
          <ResumenComprobanteOriginal comprobante={resultado.comprobante} />
          {resultado.elegible && (
            <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
              <p className="flex items-center gap-2 text-sm font-black text-emerald-700"><ShieldCheck className="h-4 w-4" /> Operación válida para certificación por esquela</p>
              <div>
                <label htmlFor="fg-esquela-motivo" className={etiqueta}>Motivo u observaciones *</label>
                <textarea id="fg-esquela-motivo" className={campo} rows={3} maxLength={500} value={motivo}
                  onChange={(e) => setMotivo(e.target.value)} />
              </div>
              {selectorArchivo}
              <div className="flex justify-end">
                <button type="button" onClick={registrar} disabled={guardando}
                  className="inline-flex items-center gap-2 rounded-lg bg-gold-3d px-6 py-2.5 text-xs font-black shadow-sm disabled:bg-slate-200">
                  {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  Registrar certificación por esquela
                </button>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

/** Paso 4: resumen del comprobante original y emisión sin cobro. También registra una reinspección desaprobada. */
export function EsquelaEmisionStep({ certificadoId, resumen, certificadoEstado, numeroCertificado, puedeEmitir, onEmitido, onDesaprobado, onIrDatosTecnicos }: {
  certificadoId: number | null;
  resumen: ResumenEsquela | null;
  certificadoEstado: string;
  numeroCertificado: string | null;
  puedeEmitir: boolean;
  puedeDescargar?: boolean;
  onEmitido: (numero: string | null) => void;
  onDesaprobado: () => void;
  onIrDatosTecnicos: (errores?: ErrorTecnicoEmision[]) => void;
}) {
  const [emitiendo, setEmitiendo] = useState(false);
  const [error, setError] = useState('');
  const [erroresTecnicos, setErroresTecnicos] = useState<ErrorTecnicoEmision[]>([]);

  if (!certificadoId || !resumen) return null;
  const emitido = certificadoEstado === 'EMITIDO' || resumen.estado === 'EMITIDO';

  const emitir = async () => {
    if (!resumen.documento) { setError('Adjunte el documento de esquela en el paso 1 antes de emitir.'); return; }
    const confirmacion = await Swal.fire({
      title: 'Emitir certificado por esquela',
      html: `Se emitirá un certificado nuevo con su propio número.<br>Comprobante original: <b>${comprobanteVisible(resumen.comprobante)}</b><br>Nuevo cobro: <b>S/ 0.00</b>`,
      icon: 'question', showCancelButton: true, confirmButtonText: 'Emitir certificado', cancelButtonText: 'Cancelar',
    });
    if (!confirmacion.isConfirmed) return;
    setEmitiendo(true);
    setError('');
    setErroresTecnicos([]);
    try {
      const respuesta = await faregasEsquelaApi.emitir(certificadoId);
      onEmitido(respuesta.numero_certificado || respuesta.numeroCertificado || null);
    } catch (e) {
      const tecnicos = erroresTecnicosDe(e);
      setErroresTecnicos(tecnicos);
      setError(tecnicos.length
        ? 'La nueva inspección no cumple las validaciones técnicas. Corrija estos datos o registre el resultado desaprobado:'
        : (mensajeError(e) || 'No se pudo emitir el certificado.'));
    } finally {
      setEmitiendo(false);
    }
  };

  const desaprobar = async () => {
    const { value, isConfirmed } = await Swal.fire({
      title: 'Registrar reinspección desaprobada',
      input: 'textarea',
      inputLabel: 'Resultado de la reinspección (no se emitirá certificado)',
      inputAttributes: { maxlength: '500' },
      inputValidator: (texto) => (!String(texto || '').trim() ? 'Describa el resultado desaprobado.' : undefined),
      showCancelButton: true, confirmButtonText: 'Registrar resultado', cancelButtonText: 'Cancelar', icon: 'warning',
    });
    if (!isConfirmed) return;
    setEmitiendo(true);
    try {
      await faregasEsquelaApi.desaprobar(certificadoId, String(value));
      await Swal.fire('Resultado registrado', 'No se emitió certificado. La operación original sigue disponible para una nueva reinspección.', 'info');
      onDesaprobado();
    } catch (e) {
      setError(mensajeError(e) || 'No se pudo registrar el resultado.');
    } finally {
      setEmitiendo(false);
    }
  };

  return (
    <div className="space-y-4">
      <ResumenComprobanteOriginal comprobante={resumen.comprobante} titulo="Sustento financiero: comprobante original" />
      <ServicioHeredado servicio={resumen.servicioOriginal} numeroCertificado={resumen.origenNumeroCertificado} placa={resumen.placa}
        comprobante={resumen.comprobante?.nroComprobante || null} />
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Dato titulo="Certificado u operación original" valor={resumen.origenNumeroCertificado || `Operación ${resumen.origenCertificadoId}`} />
          <Dato titulo="Documento de esquela" valor={resumen.documento?.nombre || 'Pendiente'} />
          <Dato titulo="Certificado nuevo" valor={numeroCertificado || (emitido ? '-' : 'Se asignará al emitir')} />
          <Dato titulo="N° operación de esquela" valor={resumen.numeroOperacion || '-'} />
        </dl>
      </section>
      {emitido ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold text-emerald-800">
          <CheckCircle2 className="mr-2 inline h-4 w-4" />Certificado {numeroCertificado || ''} emitido por esquela. El certificado anterior queda reemplazado.
        </div>
      ) : resumen.estado !== 'BORRADOR' ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
          Reinspección {resumen.estado.toLowerCase()}{resumen.resultadoObservacion ? `: ${resumen.resultadoObservacion}` : ''}.
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="flex items-center gap-2 text-xs text-slate-600">
            <AlertTriangle className="h-4 w-4 text-amber-600" /> Sin pago ni facturación: el certificado se respalda en el comprobante original.
          </p>
          {puedeEmitir ? (
            <div className="flex gap-2">
              <button type="button" onClick={desaprobar} disabled={emitiendo}
                className="rounded-lg border border-red-300 bg-white px-4 py-2 text-xs font-black text-red-700 hover:bg-red-50 disabled:opacity-50">
                Registrar desaprobado
              </button>
              <button type="button" onClick={emitir} disabled={emitiendo}
                className="inline-flex items-center gap-2 rounded-lg bg-gold-3d px-6 py-2.5 text-xs font-black shadow-sm disabled:bg-slate-200">
                {emitiendo ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Emitir certificado
              </button>
            </div>
          ) : (
            <p className="text-xs font-semibold text-slate-600">Su perfil no tiene permiso para emitir certificaciones por esquela.</p>
          )}
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">
          {error}
          {erroresTecnicos.length > 0 ? (
            <ul className="mt-2 space-y-1">
              {erroresTecnicos.map((item, indice) => {
                const descripcion = describirErrorEmision(item);
                return (
                  <li key={`${item.seccion}-${item.campo}-${indice}`}>
                    <button type="button" onClick={() => onIrDatosTecnicos([item])} className="text-left underline" title="Ir a este campo">
                      <span className="font-black">{descripcion.seccion}{descripcion.campo ? ` · ${descripcion.campo}` : ''}:</span> {descripcion.mensaje}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : /validaci|técnic|datos/i.test(error) && (
            <button type="button" onClick={() => onIrDatosTecnicos()} className="ml-3 underline">Corregir vehículo y datos técnicos</button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Documentos de una esquela cerrada. Se dibuja fuera del formulario del asistente: en la consulta de solo
 * lectura el formulario es un <fieldset disabled>, que desactiva cualquier botón que contenga.
 */
export function DocumentosEsquelaCerrada({ certificadoId, resumen, numeroCertificado, emitido, puedeDescargar }: {
  certificadoId: number | null;
  resumen: ResumenEsquela | null;
  numeroCertificado: string | null;
  emitido: boolean;
  puedeDescargar: boolean;
}) {
  if (!certificadoId || !resumen || resumen.estado === 'BORRADOR') return null;
  const comprobante = comprobanteVisible(resumen.comprobante);
  return (
    <DocumentosAsociadosEsquela certificadoId={certificadoId} autorizado={puedeDescargar}
      nuevo={emitido && resumen.estado === 'EMITIDO' ? (numeroCertificado || resumen.certificadoNuevo) : null}
      anterior={resumen.origenNumeroCertificado} comprobante={comprobante === '-' ? null : comprobante}
      adjunto={resumen.documento} />
  );
}
