import { useRef, useState } from 'react';
import { Eye } from 'lucide-react';
import {
  faregasCorrelativosSedeApi as api, type DatosRectificacion, type DestinoRectificacion, type ViaDocumento, type VistaRectificacion,
} from '../../../../services/faregas-correlativos-sede.api';
import { Etiqueta, Paginador, Tabla } from './comun';
import { DetalleRectificacion } from './DetalleRectificacion';
import { botonPrimario, botonSecundario, campo, codigoError, fechaCorta, fechaHora, mensajeError, nombreSerie, rango, useConsulta, type PanelProps } from './utilidades';
import { IconButton } from '../../../../components/ui/IconButton';
import { UserDisplayName } from '../../../../components/ui/UserDisplayName';
import { Alert } from '../../../../components/ui/Alert';

const VIAS: Record<ViaDocumento, string> = { NINGUNA: 'Ya resuelto', ANULACION: 'Anulación', NOTA_CREDITO: 'Nota de crédito', MANUAL: 'Resolver aparte' };
const FILAS = 50;
const VACIO = { tipoCertificado: '', originalInicio: '', originalFin: '', nuevoInicio: '', nuevoFin: '' };

function Dato({ texto, valor, alerta = false }: { texto: string; valor: number; alerta?: boolean }) {
  return (
    <div className={`rounded-lg border p-3 ${alerta && valor ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-slate-50'}`}>
      <dt className="text-xs font-bold text-slate-500">{texto}</dt>
      <dd className="text-xl font-bold text-slate-800">{valor}</dd>
    </div>
  );
}

function VistaPrevia({ vista, guardando, onDestino, onConfirmar }: {
  vista: VistaRectificacion; guardando: boolean; onDestino: (destino: DestinoRectificacion) => void; onConfirmar: (motivo: string, aceptaManuales: boolean) => void;
}) {
  const [motivo, setMotivo] = useState('');
  const [confirmado, setConfirmado] = useState(false);
  const [aceptaManuales, setAceptaManuales] = useState(false);
  const [pagina, setPagina] = useState(1);
  const { totales, impacto } = vista;
  const porResolver = totales.certificados - totales.yaResueltos;
  const enEspera = impacto.sedes.reduce((n, s) => n + s.enEspera, 0);
  const impedido = vista.permisosFaltantes.length > 0;
  return (
    <section aria-label="Vista previa de la rectificación" className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="text-lg font-bold">
        {nombreSerie(vista.serie)}: {rango(vista.original.desde, vista.original.hasta)} pasa a {rango(vista.nuevo.desde, vista.nuevo.hasta)}
      </h3>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Dato texto="Números del rango original" valor={vista.original.cantidad} />
        <Dato texto="Números del rango corregido" valor={vista.nuevo.cantidad} />
        <Dato texto="Disponibles" valor={totales.enCentral + totales.enSedes} />
        <Dato texto="Consumidos" valor={totales.consumidos} />
        <Dato texto="Certificados afectados" valor={totales.certificados} />
        <Dato texto="Comprobantes asociados" valor={totales.comprobantes} />
        <Dato texto="Ya anulados o reemplazados" valor={totales.yaResueltos} />
        <Dato texto="Requieren anulación" valor={totales.porAnular} alerta />
        <Dato texto="Requieren nota de crédito" valor={totales.porNotaCredito} alerta />
        <Dato texto="Se resuelven aparte" valor={totales.manuales} alerta />
      </dl>
      {vista.mismaCantidad && impacto.sedes.length > 0 && (
        <fieldset disabled={guardando} className="space-y-1 text-sm">
          <legend className="mb-1 text-xs font-bold text-slate-500">Dónde quedan los números corregidos</legend>
          {([['MISMAS_SEDES', 'Repartidos igual que ahora, en las mismas sedes'], ['CENTRAL', 'Todos en el Almacén central']] as const).map(([clave, texto]) => (
            <label key={clave} className="flex items-center gap-2">
              <input type="radio" name="destino" checked={vista.destino === clave} onChange={() => onDestino(clave)} /> {texto}
            </label>
          ))}
        </fieldset>
      )}
      <Tabla columnas={['Ubicación', 'Rango original', 'Consumidos', 'Disponibles', 'Rango corregido']} cargando={false} error="" vacio="" filas={vista.tramos.length}>
        {vista.tramos.map((t) => (
          <tr key={`${t.plantaKey}-${t.desde}`} className="border-b border-slate-100">
            <td className="p-3 font-bold">{t.sede}</td>
            <td className="p-3 font-mono">{rango(t.desde, t.hasta)}</td>
            <td className="p-3">{t.consumidos}</td>
            <td className="p-3">{t.disponibles}</td>
            <td className="p-3 font-mono">{t.nuevoDesde !== null && t.nuevoHasta !== null ? rango(t.nuevoDesde, t.nuevoHasta) : 'Almacén central'}</td>
          </tr>
        ))}
      </Tabla>
      <div className="space-y-2">
        <h4 className="font-semibold">Impacto en el inventario y el Kardex</h4>
        <Tabla columnas={['Lugar', 'Saldo actual', 'Sale', 'Entra', 'Saldo final', 'Hojas y stickers']} cargando={false} error="" vacio="" filas={1}>
          <tr className="border-b border-slate-100">
            <td className="p-3 font-bold">Almacén central</td>
            <td className="p-3">{impacto.central.saldo}</td>
            <td className="p-3 text-red-700">{impacto.central.salida + impacto.central.distribuidos}</td>
            <td className="p-3 text-green-700">{impacto.central.entrada}</td>
            <td className="p-3 font-bold">{impacto.central.saldoFinal}</td>
            <td className="p-3 text-slate-500">Sin cambios</td>
          </tr>
          {impacto.sedes.map((s) => (
            <tr key={s.plantaKey} className="border-b border-slate-100">
              <td className="p-3 font-bold">{s.sede}</td>
              <td className="p-3">{s.saldo}</td>
              <td className="p-3 text-red-700">{s.salida}</td>
              <td className="p-3 text-green-700">{s.entrada}</td>
              <td className="p-3 font-bold">{s.saldoFinal}</td>
              <td className="p-3 text-slate-500">Sin cambios ({s.hojas} y {s.stickers})</td>
            </tr>
          ))}
        </Tabla>
        <p className="text-sm text-slate-600">
          {porResolver > 0
            ? 'Los números sin usar se retiran al confirmar. Los corregidos entran cuando todos los documentos estén resueltos.'
            : 'Los números sin usar se retiran y los corregidos entran en la misma operación.'}
          {' '}Las hojas, los stickers y los chips ya usados no vuelven al inventario.
        </p>
        {enEspera > 0 && <p className="text-sm font-semibold text-amber-800">{enEspera} cobros sin emitir quedarán en espera hasta que su sede tenga números otra vez.</p>}
      </div>
      {vista.documentos.length > 0 && (
        <div className="space-y-2">
          <h4 className="font-semibold">Certificados y comprobantes afectados</h4>
          <Tabla columnas={['Certificado', 'Sede', 'Placa', 'Estado', 'Comprobante', 'Fecha', 'Importe', 'Qué corresponde']} cargando={false} error="" vacio="" filas={vista.documentos.length}>
            {vista.documentos.slice((pagina - 1) * FILAS, pagina * FILAS).map((d) => (
              <tr key={d.numero} className="border-b border-slate-100">
                <td className="whitespace-nowrap p-3 font-mono font-bold">{d.numero}</td>
                <td className="p-3">{d.sede}</td>
                <td className="p-3">{d.placa || '-'}</td>
                <td className="p-3">{d.estadoCertificado}</td>
                <td className="whitespace-nowrap p-3">{d.comprobante || 'Sin comprobante'}</td>
                <td className="p-3">{fechaCorta(d.fechaComprobante)}</td>
                <td className="p-3">{d.importe === null ? '-' : `S/ ${d.importe.toFixed(2)}`}</td>
                <td className="p-3"><b>{VIAS[d.via]}</b>{d.mensaje && <span className="block text-xs text-slate-500">{d.mensaje}</span>}</td>
              </tr>
            ))}
          </Tabla>
          <Paginador pagina={pagina} limite={FILAS} total={vista.documentos.length} onChange={setPagina} />
          <p className="text-sm text-slate-600">Ningún certificado ni comprobante se vuelve a emitir solo. Los originales se conservan anulados, con su número.</p>
        </div>
      )}
      {impedido ? (
        <Alert tipo="aviso">
          Tu perfil no puede anular ni emitir las notas de crédito de estos documentos. Faltan: {vista.permisosFaltantes.join(', ')}.
        </Alert>
      ) : (
        <form className="space-y-3 border-t border-slate-200 pt-4" onSubmit={(e) => { e.preventDefault(); onConfirmar(motivo.trim(), aceptaManuales); }}>
          <Etiqueta texto="Motivo (obligatorio)">
            <textarea value={motivo} maxLength={500} rows={2} disabled={guardando} onChange={(e) => setMotivo(e.target.value)} className={campo} />
          </Etiqueta>
          {totales.manuales > 0 && (
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={aceptaManuales} disabled={guardando} onChange={(e) => setAceptaManuales(e.target.checked)} className="mt-1" />
              Entiendo que {totales.manuales} documentos no se pueden anular desde aquí y que el rango corregido no entrará hasta resolverlos aparte.
            </label>
          )}
          <label className="flex items-start gap-2 text-sm font-semibold">
            <input type="checkbox" checked={confirmado} disabled={guardando} onChange={(e) => setConfirmado(e.target.checked)} className="mt-1" />
            {porResolver > 0
              ? `Revisé la vista previa y confirmo la rectificación, incluida la anulación o nota de crédito de ${porResolver - totales.manuales} documentos. No se puede deshacer.`
              : 'Revisé la vista previa y confirmo la rectificación. No se puede deshacer.'}
          </label>
          <button type="submit" disabled={guardando || !motivo.trim() || !confirmado || (totales.manuales > 0 && !aceptaManuales)} className={botonPrimario}>
            {guardando ? 'Guardando...' : 'Rectificar correlativos'}
          </button>
        </form>
      )}
    </section>
  );
}

/**
 * Corrige un rango mal registrado, esté en el Almacén central, en una o varias sedes, usado o no. El servidor decide qué
 * corresponde a cada documento con las reglas vigentes de anulación y nota de crédito; aquí solo se muestra y se confirma.
 */
export function PanelRectificar({ catalogo, version, refrescar }: PanelProps) {
  const [form, setForm] = useState(VACIO);
  const [vista, setVista] = useState<VistaRectificacion | null>(null);
  const [datos, setDatos] = useState<DatosRectificacion | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState('');
  const [abierta, setAbierta] = useState<{ id: number; iniciar: boolean } | null>(null);
  // La misma clave para la misma vista previa: un doble envío o un corte de red no crean dos rectificaciones.
  const idempotencia = useRef('');
  const historial = useConsulta(api.rectificaciones, version);
  const nombreTipo = (clave: string) => catalogo.tipos.find((t) => t.clave === clave)?.nombre;

  if (abierta) {
    return <DetalleRectificacion id={abierta.id} iniciar={abierta.iniciar} nombreTipo={nombreTipo} onVolver={() => { setAbierta(null); refrescar(); }} />;
  }

  const cambiar = (clave: keyof typeof VACIO) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [clave]: e.target.value }));
    setVista(null);
    setAviso('');
  };
  const consultar = async (entrada: DatosRectificacion) => {
    setOcupado(true);
    setAviso('');
    try {
      const respuesta = await api.vistaPreviaRectificacion(entrada);
      idempotencia.current = crypto.randomUUID();
      setDatos({ ...entrada, destino: respuesta.destino });
      setVista(respuesta);
    } catch (error) {
      setVista(null);
      setAviso(mensajeError(error));
    } finally {
      setOcupado(false);
    }
  };
  const revisar = () => {
    const numeros = [form.originalInicio, form.originalFin, form.nuevoInicio, form.nuevoFin].map(Number);
    if (!form.tipoCertificado || numeros.some((n) => !Number.isInteger(n) || n < 1)) return setAviso('Indica el tipo de certificado y los cuatro números.');
    if (numeros[0] > numeros[1] || numeros[2] > numeros[3]) return setAviso('El número final no puede ser menor que el inicial.');
    const [originalInicio, originalFin, nuevoInicio, nuevoFin] = numeros;
    return void consultar({ tipoCertificado: form.tipoCertificado, originalInicio, originalFin, nuevoInicio, nuevoFin });
  };
  const confirmar = async (motivo: string, aceptaManuales: boolean) => {
    if (!vista || !datos) return;
    setOcupado(true);
    setAviso('');
    try {
      const { id, estado } = await api.rectificar({ ...datos, huella: vista.huella, motivo, confirmacion: true, aceptaManuales, idempotencia: idempotencia.current });
      setForm(VACIO);
      setVista(null);
      setAbierta({ id, iniciar: estado === 'EN_PROCESO' });
    } catch (error) {
      setAviso(mensajeError(error));
      if (codigoError(error) === 'RECTIFICACION_VISTA_DESACTUALIZADA') setVista(null);
    } finally {
      setOcupado(false);
    }
  };
  const numero = (clave: Exclude<keyof typeof VACIO, 'tipoCertificado'>, texto: string) => (
    <Etiqueta texto={texto}><input type="number" min={1} value={form[clave]} disabled={ocupado} onChange={cambiar(clave)} className={campo} /></Etiqueta>
  );

  return (
    <div className="space-y-4">
      <form noValidate onSubmit={(e) => { e.preventDefault(); revisar(); }} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-sm text-slate-600">Corrige un rango que se registró con números equivocados. Primero verás qué cambia: nada se guarda hasta que confirmes.</p>
        <div className="grid gap-3 md:grid-cols-3">
          <Etiqueta texto="Tipo de certificado">
            <select value={form.tipoCertificado} disabled={ocupado} onChange={cambiar('tipoCertificado')} className={campo}>
              <option value="">Elige un tipo</option>
              {catalogo.tipos.filter((t) => t.activo && t.ancho).map((t) => <option key={t.clave} value={t.clave}>{nombreSerie(t.codigo, t.nombre)}</option>)}
            </select>
          </Etiqueta>
          <div className="grid grid-cols-2 gap-3">{numero('originalInicio', 'Original: desde')}{numero('originalFin', 'Original: hasta')}</div>
          <div className="grid grid-cols-2 gap-3">{numero('nuevoInicio', 'Corregido: desde')}{numero('nuevoFin', 'Corregido: hasta')}</div>
        </div>
        <button type="submit" disabled={ocupado} className={botonSecundario}><Eye size={16} /> {ocupado && !vista ? 'Consultando...' : 'Ver qué cambia'}</button>
      </form>
      {aviso && <Alert tipo="error">{aviso}</Alert>}
      {vista && datos && (
        <VistaPrevia key={vista.huella} vista={vista} guardando={ocupado} onDestino={(destino) => { void consultar({ ...datos, destino }); }}
          onConfirmar={(motivo, aceptaManuales) => { void confirmar(motivo, aceptaManuales); }} />
      )}
      <section className="space-y-3" aria-label="Rectificaciones registradas">
        <h3 className="font-semibold">Rectificaciones registradas</h3>
        <Tabla columnas={['Fecha y hora', 'Tipo', 'Rango original', 'Rango corregido', 'Sedes', 'Documentos', 'Estado', 'Motivo', 'Usuario', '']}
          cargando={historial.cargando} error={historial.error} vacio="No hay rectificaciones registradas." filas={historial.datos?.length || 0}>
          {historial.datos?.map((r) => (
            <tr key={r.id} className="border-b border-slate-100">
              <td className="whitespace-nowrap p-3 text-xs">{fechaHora(r.creadaEn)}</td>
              <td className="p-3">{nombreSerie(r.serie, nombreTipo(r.tipoCertificado))}</td>
              <td className="whitespace-nowrap p-3 font-mono">{rango(r.original.desde, r.original.hasta)}</td>
              <td className="whitespace-nowrap p-3 font-mono">{rango(r.nuevo.desde, r.nuevo.hasta)}</td>
              <td className="p-3">{r.sedes}</td>
              <td className="p-3">{r.documentos ? `${r.resueltos} de ${r.documentos} resueltos` : 'Sin documentos'}</td>
              <td className={`p-3 font-bold ${r.estado === 'COMPLETADA' ? 'text-green-700' : 'text-amber-800'}`}>{r.estado === 'COMPLETADA' ? 'Completada' : 'En proceso'}</td>
              <td className="max-w-56 p-3 text-xs">{r.motivo}</td>
              <td className="p-3 text-xs"><UserDisplayName usuario={r.usuario} /></td>
              <td className="p-3"><IconButton accion="ver" title="Ver rectificación" onClick={() => setAbierta({ id: r.id, iniciar: false })} /></td>
            </tr>
          ))}
        </Tabla>
      </section>
    </div>
  );
}
