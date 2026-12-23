import { useEffect, useRef, useState, type FormEvent } from 'react';
import Swal from 'sweetalert2';

import { Paginacion } from '../components/Paginacion';
import { faregasChipsApi, type AlmacenCentralChips as Resumen, type KardexCentralChips, type MovimientoCentralChips } from '../../services/faregas-chips.api';
import { IconButton } from '../../components/ui/IconButton';
import { UserDisplayName } from '../../components/ui/UserDisplayName';
import { Alert } from '../../components/ui/Alert';

const campo = 'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm';
const boton = 'rounded-lg bg-fg-azul px-4 py-2 text-sm font-semibold text-white disabled:opacity-40';
const celda = 'px-3 py-2';
const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Ocurrió un error inesperado.';
const TIPOS: Record<MovimientoCentralChips['tipo'], string> = {
  RECEPCION: 'Recepción general', DISTRIBUCION: 'Distribución a sede', ANULACION: 'Anulación de recepción', DEVOLUCION: 'Devolución de una sede',
};
/** Número interno del movimiento y, si los tiene, su documento histórico y su observación. */
const referencia = (m: MovimientoCentralChips) => [`Mov. ${m.id}`, m.documento, m.observacion].filter(Boolean).join('. ');
type Accion = 'recepciones' | 'distribuciones';
const FORMULARIO = { cantidad: '', plantaKey: '', documento: '', observacion: '' };

/**
 * Almacén central de chips: recibe por cantidad y reparte a las sedes. No es una sede: no vende ni emite.
 * Lo distribuido llega a la sede como pendiente de consolidar y sus códigos se registran allí, como siempre.
 */
export function AlmacenCentralChips({ permisos }: { permisos: string[] }) {
  const acciones = ([
    ['recepciones', 'Registrar recepción general', 'FAREGAS_CHIPS_CENTRAL_RECIBIR'],
    ['distribuciones', 'Distribuir a una sede', 'FAREGAS_CHIPS_CENTRAL_DISTRIBUIR'],
  ] as const).filter(([, , permiso]) => permisos.includes(permiso));
  const puedeDistribuir = permisos.includes('FAREGAS_CHIPS_CENTRAL_DISTRIBUIR');
  const puedeRecibir = permisos.includes('FAREGAS_CHIPS_CENTRAL_RECIBIR');
  const [accion, setAccion] = useState<Accion | undefined>(acciones[0]?.[0]);
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [kardex, setKardex] = useState<KardexCentralChips | null>(null);
  const [filtros, setFiltros] = useState({ tipo: '', desde: '', hasta: '' });
  const [pagina, setPagina] = useState(1);
  const [version, setVersion] = useState(0);
  const [form, setForm] = useState(FORMULARIO);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [guardando, setGuardando] = useState(false);
  // Un reintento del mismo movimiento usa la misma solicitud y no se registra dos veces.
  const solicitud = useRef<{ datos: string; id: string } | null>(null);

  useEffect(() => {
    let vigente = true;
    faregasChipsApi.almacenCentral().then(r => { if (vigente) setResumen(r); }).catch(e => { if (vigente) setError(errorMessage(e)); });
    return () => { vigente = false; };
  }, [version]);
  useEffect(() => {
    let vigente = true;
    faregasChipsApi.kardexAlmacenCentral({ ...filtros, page: pagina })
      .then(r => { if (vigente) setKardex(r); }).catch(e => { if (vigente) setError(errorMessage(e)); });
    return () => { vigente = false; };
  }, [version, filtros, pagina]);

  const cambiar = (clave: keyof typeof FORMULARIO) => (e: { target: { value: string } }) => setForm({ ...form, [clave]: e.target.value });
  const filtrar = (cambio: Partial<typeof filtros>) => { setPagina(1); setFiltros({ ...filtros, ...cambio }); };
  const entraAlCentral = (m: MovimientoCentralChips) => m.tipo === 'RECEPCION' || m.tipo === 'DEVOLUCION';
  const sinSaldo = accion === 'distribuciones' && Boolean(resumen) && (resumen!.saldo === 0 || Number(form.cantidad) > resumen!.saldo);
  const nombreSede = (key: string) => resumen?.sedes.find(s => s.key === key)?.nombre || key;

  const guardar = async (event: FormEvent) => {
    event.preventDefault();
    if (!accion || !resumen || guardando) return;
    const cantidad = Number(form.cantidad);
    setMensaje('');
    if (!Number.isSafeInteger(cantidad) || cantidad < 1) { setError('Ingrese una cantidad entera mayor a cero.'); return; }
    if (accion === 'distribuciones' && !form.plantaKey) { setError('Seleccione la sede de destino.'); return; }
    if (accion === 'distribuciones' && cantidad > resumen.saldo) { setError(`El Almacén central solo tiene ${resumen.saldo} chips.`); return; }
    const payload = { cantidad, observacion: form.observacion, ...(accion === 'distribuciones' ? { plantaKey: form.plantaKey, documento: form.documento } : {}) };
    const identidad = JSON.stringify([accion, payload]);
    if (solicitud.current?.datos !== identidad) solicitud.current = { datos: identidad, id: crypto.randomUUID() };
    setError('');
    setGuardando(true);
    try {
      await faregasChipsApi.moverAlmacenCentral(accion, { ...payload, solicitud: solicitud.current.id });
      solicitud.current = null;
      setMensaje(accion === 'recepciones' ? `Se recibieron ${cantidad} chips en el Almacén central.`
        : `Se distribuyeron ${cantidad} chips a ${nombreSede(form.plantaKey)}. Quedaron pendientes de consolidar en esa sede.`);
      setForm(FORMULARIO);
      setPagina(1);
      setVersion(v => v + 1);
    } catch (e) { setError(errorMessage(e)); }
    finally { setGuardando(false); }
  };

  const anular = async (m: MovimientoCentralChips) => {
    const distribucion = m.tipo === 'DISTRIBUCION';
    const titulo = distribucion ? 'Anular distribución' : 'Anular recepción';
    const r = await Swal.fire({
      title: titulo, text: distribucion
        ? `Los ${m.cantidad} chips vuelven de ${m.destino} al Almacén central. Solo es posible si la sede todavía los tiene pendientes de consolidar. El movimiento original se conserva.`
        : `Se descontarán ${m.cantidad} chips del Almacén central. El movimiento original se conserva.`, icon: 'warning',
      input: 'textarea', inputLabel: 'Motivo', inputValidator: valor => (valor?.trim() ? null : 'Indique el motivo.'),
      showCancelButton: true, confirmButtonText: titulo, cancelButtonText: 'Cancelar', confirmButtonColor: '#07358F', reverseButtons: true,
    });
    if (!r.isConfirmed) return;
    setError(''); setMensaje('');
    try {
      await faregasChipsApi[distribucion ? 'anularDistribucionCentral' : 'anularRecepcionCentral'](m.solicitud, String(r.value).trim());
      setMensaje(distribucion ? 'Distribución anulada. Los chips volvieron al Almacén central.' : 'Recepción anulada.');
      setVersion(v => v + 1);
    } catch (e) { setError(errorMessage(e)); }
  };

  const enSedes = resumen?.sedes.reduce((suma, s) => suma + s.fisico, 0) ?? 0;
  return (
    <div className="space-y-4">
      {resumen && <>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {([['Saldo del Almacén central', resumen.saldo], ['Recibidos en total', resumen.recibidos], ['Distribuidos a sedes', resumen.distribuidos],
            ['Stock físico en tus sedes', enSedes]] as const).map(([titulo, valor]) => (
            <div key={titulo} className="rounded-xl border border-slate-200 bg-white p-3">
              <dt className="text-xs text-slate-600">{titulo}</dt><dd className="text-lg font-bold tabular-nums">{valor}</dd>
            </div>
          ))}
        </dl>
        <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full whitespace-nowrap text-left text-sm" aria-label="Resumen por sede">
            <thead className="bg-slate-50 text-slate-500"><tr>
              {['Ubicación', 'Pendientes de consolidar', 'Disponibles', 'Reservados', 'Stock físico'].map(c => <th key={c} className={celda}>{c}</th>)}
            </tr></thead>
            <tbody>
              <tr className="border-t border-slate-100 font-semibold"><td className={celda}>Almacén central</td><td className={celda}>-</td><td className={celda}>-</td><td className={celda}>-</td><td className={celda}>{resumen.saldo}</td></tr>
              {resumen.sedes.map(s => <tr key={s.key} className="border-t border-slate-100"><td className={celda}>{s.nombre}</td><td className={celda}>{s.pendiente}</td>
                <td className={celda}>{s.disponibles}</td><td className={celda}>{s.reservados}</td><td className={celda}>{s.fisico}</td></tr>)}
            </tbody>
          </table>
        </section>
      </>}
      {accion && resumen && <form className="space-y-3 rounded-xl border border-slate-200 bg-white p-4" onSubmit={guardar} noValidate>
        <fieldset disabled={guardando} className="space-y-3">
          <legend className="font-semibold">Movimiento del Almacén central</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <label>Tipo de movimiento<select className={campo} value={accion} onChange={e => { setAccion(e.target.value as Accion); setError(''); setMensaje(''); }}>
              {acciones.map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
            </select></label>
            <label>Cantidad de chips<input className={campo} type="number" min="1" max={accion === 'distribuciones' ? resumen.saldo : undefined} step="1" value={form.cantidad} onChange={cambiar('cantidad')} /></label>
            {accion === 'distribuciones' && <label>Sede de destino<select className={campo} value={form.plantaKey} onChange={cambiar('plantaKey')}>
              <option value="">Seleccione la sede</option>{resumen.sedes.map(s => <option key={s.key} value={s.key}>{s.nombre}</option>)}
            </select></label>}
            {accion === 'distribuciones' && <label>Documento (opcional)<input className={campo} maxLength={100} value={form.documento} onChange={cambiar('documento')} /></label>}
            <label>Observación (opcional)<input className={campo} maxLength={500} value={form.observacion} onChange={cambiar('observacion')} /></label>
          </div>
          {accion === 'distribuciones' && <p role={sinSaldo ? 'alert' : undefined} className={`rounded-lg p-3 text-sm ${sinSaldo ? 'bg-amber-50 text-amber-900' : 'bg-blue-50 text-blue-900'}`}>
            {sinSaldo ? `El Almacén central solo tiene ${resumen.saldo} chips.` : `Disponibles en el Almacén central: ${resumen.saldo} chips. Al distribuir se suman a la sede: allí no se registran de nuevo.`}
          </p>}
          <button className={boton} type="submit" disabled={sinSaldo}>{guardando ? 'Registrando…' : accion === 'recepciones' ? 'Registrar recepción' : 'Distribuir chips'}</button>
        </fieldset>
      </form>}
      {error && <Alert tipo="error">{error}</Alert>}
      {mensaje && <p role="status" className="rounded-lg bg-green-50 p-3 text-green-800">{mensaje}</p>}
      {kardex && <section className="space-y-3">
        <h2 className="font-semibold">Kardex del Almacén central</h2>
        <div className="flex flex-wrap items-end gap-3 text-xs font-bold text-slate-600">
          <label>Movimiento<select className={campo} value={filtros.tipo} onChange={e => filtrar({ tipo: e.target.value })}>
            <option value="">Todos</option>{Object.entries(TIPOS).map(([clave, texto]) => <option key={clave} value={clave}>{texto}</option>)}
          </select></label>
          <label>Desde<input type="date" className={campo} value={filtros.desde} max={filtros.hasta || undefined} onChange={e => filtrar({ desde: e.target.value })} /></label>
          <label>Hasta<input type="date" className={campo} value={filtros.hasta} min={filtros.desde || undefined} onChange={e => filtrar({ hasta: e.target.value })} /></label>
        </div>
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-left text-xs text-slate-600" aria-label="Kardex del Almacén central">
              <thead className="bg-slate-50 text-slate-500"><tr>
                {['Fecha y hora', 'Movimiento', 'Origen', 'Destino', 'Entrada', 'Salida', 'Saldo', 'Referencia', 'Usuario', 'Acciones'].map(c => <th key={c} className={celda}>{c}</th>)}
              </tr></thead>
              <tbody>
                {kardex.movimientos.map(m => <tr key={m.solicitud} className="border-t border-slate-100">
                  <td className={celda}>{new Date(m.fecha).toLocaleString('es-PE', { timeZone: 'America/Lima' })}</td>
                  <td className={`${celda} font-semibold text-slate-700`}>{TIPOS[m.tipo]}{m.anulado && ' (anulada)'}</td>
                  <td className={celda}>{m.tipo === 'RECEPCION' ? 'Ingreso externo' : m.tipo === 'DEVOLUCION' ? m.destino || '-' : 'Almacén central'}</td>
                  <td className={celda}>{entraAlCentral(m) ? 'Almacén central' : m.destino || '-'}</td>
                  <td className={`${celda} text-emerald-700`}>{entraAlCentral(m) ? m.cantidad : ''}</td>
                  <td className={`${celda} text-red-700`}>{entraAlCentral(m) ? '' : m.cantidad}</td>
                  <td className={`${celda} font-bold text-slate-800`}>{m.saldoPosterior}</td>
                  <td className={`${celda} max-w-[260px] truncate`} title={referencia(m)}>{referencia(m)}</td>
                  <td className={celda}><UserDisplayName usuario={m.usuario} /></td>
                  <td className={celda}>{((puedeRecibir && m.tipo === 'RECEPCION') || (puedeDistribuir && m.tipo === 'DISTRIBUCION')) && !m.anulado
                    && <IconButton accion="anular" title={m.tipo === 'DISTRIBUCION' ? 'Anular distribución' : 'Anular recepción'}  onClick={() => void anular(m)} />}</td>
                </tr>)}
                {!kardex.movimientos.length && <tr><td colSpan={10} className="p-6 text-center">Sin movimientos para estos filtros.</td></tr>}
              </tbody>
            </table>
          </div>
          <Paginacion resumen={kardex} onCambioPagina={setPagina} etiqueta="movimiento" />
        </div>
      </section>}
    </div>
  );
}
