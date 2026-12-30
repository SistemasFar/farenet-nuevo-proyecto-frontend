import { useCallback, useMemo, useRef, useState } from 'react';
import Swal from 'sweetalert2';
import { FileSpreadsheet, FileStack, PackagePlus, Settings2, SlidersHorizontal } from 'lucide-react';
import { faregasHojasApi as api, type ClaveHoja, type FiltrosMovimientosHojas, type IngresoHojas, type MovimientoHojas, type TipoInventarioHojas } from '../../services/faregas-hojas.api';
import { evaluarRangoHojas, importeHojas, limpiarNumeroHoja, MOVIMIENTOS_HOJAS, rangoHojas, soles } from '../../utils/hojas-venta';
import { exportarExcel } from '../../utils/exportar-excel';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { confirmarConMotivo } from '../../components/ui/confirmar';
import { DataTable } from '../../components/ui/DataTable';
import { FilterBar } from '../../components/ui/FilterBar';
import { FormField } from '../../components/ui/FormField';
import { IconButton } from '../../components/ui/IconButton';
import { UserDisplayName } from '../../components/ui/UserDisplayName';
import { Paginacion } from '../components/Paginacion';
import { Modal } from '../Configuracion/components/correlativos/comun';
import { campo, fechaHora, mensajeError, useConsulta } from '../Configuracion/components/correlativos/utilidades';
import { nombreUsuario } from '../../utils/nombres-usuario';
import { HojasConfiguracion } from './HojasConfiguracion';

const avisar = (icon: 'success' | 'error', title: string, text?: string) => Swal.fire({ icon, title, text, confirmButtonColor: '#07358F', ...(icon === 'success' ? { timer: 3500 } : {}) });

/** Rangos cortos en la tarjeta: con muchos huecos se muestran los primeros y el resto se cuenta. */
const RANGOS_VISIBLES = 6;

function TarjetaTipo({ tipo, puedeIngresar, puedeAdministrar, onDetalle, onHistorial, onIngresar, onAjustar }: {
  tipo: TipoInventarioHojas; puedeIngresar: boolean; puedeAdministrar: boolean; onDetalle: () => void; onHistorial: () => void; onIngresar: () => void; onAjustar: () => void;
}) {
  const cantidades: [string, number][] = [['Ingresadas', tipo.ingresadas], ['Reservadas', tipo.reservadas], ['Vendidas', tipo.vendidas],
    ...(tipo.porDevolver ? [['Por verificar', tipo.porDevolver] as [string, number]] : []), ...(tipo.retiradas ? [['Retiradas', tipo.retiradas] as [string, number]] : [])];
  return (
    <article aria-label={tipo.nombre} className="flex min-w-0 flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <header className="flex items-start justify-between gap-2">
        <div><h3 className="font-bold text-slate-800">{tipo.nombre}</h3><p className="text-xs text-slate-500">DG-{tipo.codigoDg}</p></div>
        <div className="flex gap-1">
          <IconButton accion="ver" title={`Ver ingresos de ${tipo.nombre}`} onClick={onDetalle} />
          <IconButton accion="historial" title={`Ver historial de ${tipo.nombre}`} onClick={onHistorial} />
        </div>
      </header>
      <p><span className="text-3xl font-bold tabular-nums text-fg-azul">{tipo.disponibles.toLocaleString('es-PE')}</span> <span className="text-sm text-slate-600">disponibles</span></p>
      <dl className="grid grid-cols-3 gap-2 text-sm">
        {cantidades.map(([nombre, valor]) => <div key={nombre}><dt className="text-xs text-slate-500">{nombre}</dt><dd className="font-bold tabular-nums">{valor.toLocaleString('es-PE')}</dd></div>)}
      </dl>
      <dl className="space-y-1 border-t border-slate-100 pt-3 text-sm">
        <div className="flex justify-between gap-2"><dt className="text-slate-500">Precio unitario</dt><dd className="font-bold">{tipo.precios.length ? tipo.precios.map(soles).join(' / ') : '-'}</dd></div>
        <div className="flex justify-between gap-2"><dt className="text-slate-500">Valor del stock</dt><dd className="font-bold">{soles(tipo.valor)}</dd></div>
        <div><dt className="text-slate-500">Rangos disponibles</dt>
          <dd className="mt-1 flex flex-wrap gap-1">{tipo.rangos.slice(0, RANGOS_VISIBLES).map((r) => <span key={r.desde} className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-mono text-xs font-semibold text-blue-800">{rangoHojas(r.desde, r.hasta)}</span>)}
            {tipo.rangos.length > RANGOS_VISIBLES && <button type="button" onClick={onDetalle} className="text-xs font-semibold text-fg-enlace">y {tipo.rangos.length - RANGOS_VISIBLES} más</button>}
            {!tipo.rangos.length && <span className="text-slate-500">Sin hojas disponibles</span>}</dd></div>
      </dl>
      {!tipo.productoValido && <Alert tipo="aviso">Falta el producto de facturación. Asígnalo en Configurar.</Alert>}
      <footer className="mt-auto flex flex-wrap gap-2">
        {puedeIngresar && <Button icono={PackagePlus} onClick={onIngresar}>Ingresar hojas</Button>}
        {puedeAdministrar && tipo.disponibles > 0 && <Button variante="neutro" icono={SlidersHorizontal} onClick={onAjustar}>Retirar</Button>}
      </footer>
    </article>
  );
}

/** Ingreso de un lote, o retiro autorizado de hojas dañadas o perdidas. */
function ModalRango({ modo, tipos, inicial, plantaKey, sede, onCerrar, onListo }: {
  modo: 'ingreso' | 'ajuste'; tipos: TipoInventarioHojas[]; inicial: ClaveHoja; plantaKey: string; sede: string; onCerrar: () => void; onListo: (mensaje: string) => void;
}) {
  const [clave, setClave] = useState<ClaveHoja>(inicial);
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [precio, setPrecio] = useState('');
  const [nota, setNota] = useState('');
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const solicitud = useRef<{ datos: string; id: string } | null>(null);
  const ingreso = modo === 'ingreso';
  const rango = evaluarRangoHojas(desde, hasta);
  const nombre = tipos.find((t) => t.clave === clave)?.nombre || '';
  const precioValido = /^\d{1,7}(\.\d{1,2})?$/.test(precio) && Number(precio) > 0;

  const guardar = async () => {
    if (guardando) return;
    if (!rango.cantidad) { setError(rango.error || 'Escribe el correlativo inicial y el final.'); return; }
    if (ingreso && !precioValido) { setError('Escribe un precio unitario mayor a cero, con dos decimales como máximo.'); return; }
    if (!ingreso && !nota.trim()) { setError('Indica el motivo del retiro.'); return; }
    const datos = { tipo: clave, desde, hasta, plantaKey };
    const identidad = JSON.stringify([datos, precio, nota]);
    // Un reintento del mismo formulario usa la misma identificación: el servidor no lo registra dos veces.
    if (solicitud.current?.datos !== identidad) solicitud.current = { datos: identidad, id: crypto.randomUUID() };
    setGuardando(true); setError('');
    try {
      const r = ingreso ? await api.ingresar({ ...datos, precio: Number(precio), observacion: nota.trim(), idempotencia: solicitud.current.id })
        : await api.ajustar({ ...datos, motivo: nota.trim(), idempotencia: solicitud.current.id });
      onListo(r.message);
    } catch (e) { setError(mensajeError(e)); setGuardando(false); }
  };

  return (
    <Modal icono={ingreso ? PackagePlus : SlidersHorizontal} titulo={ingreso ? 'Ingresar hojas para venta' : 'Retirar hojas del inventario'} detalle={`Sede ${sede}`}
      guardando={guardando} textoGuardar={ingreso ? 'Registrar ingreso' : 'Retirar hojas'} peligro={!ingreso} onCerrar={onCerrar} onGuardar={() => { void guardar(); }}>
      <FormField texto="Tipo de hoja">
        <select className={campo} value={clave} onChange={(e) => setClave(e.target.value as ClaveHoja)}>{tipos.map((t) => <option key={t.clave} value={t.clave}>{t.nombre} (DG-{t.codigoDg})</option>)}</select>
      </FormField>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField texto="Correlativo inicial"><input className={campo} inputMode="numeric" autoComplete="off" value={desde} onChange={(e) => setDesde(limpiarNumeroHoja(e.target.value))} /></FormField>
        <FormField texto="Correlativo final"><input className={campo} inputMode="numeric" autoComplete="off" value={hasta} onChange={(e) => setHasta(limpiarNumeroHoja(e.target.value))} /></FormField>
      </div>
      {ingreso && <FormField texto="Precio unitario (S/, incluye IGV)"><input className={campo} inputMode="decimal" autoComplete="off" value={precio} onChange={(e) => setPrecio(e.target.value.replace(',', '.').trim())} /></FormField>}
      <FormField texto={ingreso ? 'Observación (opcional)' : 'Motivo'}><textarea className={campo} rows={2} maxLength={500} value={nota} onChange={(e) => setNota(e.target.value)} /></FormField>
      {rango.error && <Alert tipo="aviso">{rango.error}</Alert>}
      {rango.cantidad > 0 && <dl className="grid grid-cols-2 gap-3 rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm" aria-live="polite">
        <div><dt className="text-xs text-slate-600">Cantidad</dt><dd className="text-lg font-bold text-fg-azul">{rango.cantidad.toLocaleString('es-PE')} {nombre.toLowerCase().includes('conformidad') ? 'hojas de conformidad' : nombre.replace(/^Hojas/, 'hojas')}</dd></div>
        {ingreso && <div><dt className="text-xs text-slate-600">Valor total</dt><dd className="text-lg font-bold text-fg-azul">{precioValido ? soles(importeHojas(Number(precio), rango.cantidad)) : '-'}</dd></div>}
      </dl>}
      <p className="text-xs text-slate-500">Se guardará con la fecha y hora de Lima y tu usuario.{ingreso && ' Este stock es solo para venta y no cambia los correlativos con que se emiten certificados.'}</p>
      {error && <Alert tipo="error">{error}</Alert>}
    </Modal>
  );
}

function ModalIngresos({ tipo, puedeAdministrar, onCerrar, onCambio }: { tipo: TipoInventarioHojas; puedeAdministrar: boolean; onCerrar: () => void; onCambio: (mensaje: string) => void }) {
  const [ocupado, setOcupado] = useState(false);
  const ejecutar = async (accion: () => Promise<{ message: string }>) => {
    setOcupado(true);
    try { onCambio((await accion()).message); } catch (e) { await avisar('error', 'No se pudo guardar', mensajeError(e)); } finally { setOcupado(false); }
  };
  const cambiarPrecio = async (i: IngresoHojas) => {
    const r = await Swal.fire({
      title: `Precio del lote ${rangoHojas(i.desde, i.hasta)}`, text: `Vale para las ${i.disponibles} hojas que faltan vender. Las ventas ya hechas conservan su precio.`,
      input: 'text', inputLabel: `Precio nuevo (hoy ${soles(i.precio)})`, inputAttributes: { inputmode: 'decimal' }, showCancelButton: true, confirmButtonText: 'Continuar', cancelButtonText: 'Cancelar', confirmButtonColor: '#07358F',
      inputValidator: (v: string) => (/^\d{1,7}(\.\d{1,2})?$/.test(v.trim().replace(',', '.')) && Number(v.replace(',', '.')) > 0 ? null : 'Escribe un precio mayor a cero, con dos decimales como máximo.'),
    });
    if (!r.isConfirmed) return;
    const precio = Number(String(r.value).trim().replace(',', '.'));
    const motivo = await confirmarConMotivo({ titulo: 'Cambiar precio', texto: `De ${soles(i.precio)} a ${soles(precio)} por hoja.`, boton: 'Cambiar precio' });
    if (motivo) await ejecutar(() => api.cambiarPrecio(i.id, precio, motivo));
  };
  const anular = async (i: IngresoHojas) => {
    const motivo = await confirmarConMotivo({ titulo: 'Anular ingreso', texto: `Se retiran del inventario las ${i.cantidad} hojas ${rangoHojas(i.desde, i.hasta)}. El movimiento original se conserva.`, boton: 'Anular ingreso', peligro: true });
    if (motivo) await ejecutar(() => api.anularIngreso(i.id, motivo));
  };
  return (
    <Modal icono={FileStack} ancha titulo={`Ingresos de ${tipo.nombre}`} detalle={`DG-${tipo.codigoDg}`} guardando={ocupado} soloLectura textoGuardar="" onCerrar={onCerrar} onGuardar={onCerrar}>
      <div className="flex flex-wrap gap-1" aria-label="Rangos disponibles">{tipo.rangos.map((r) => <span key={r.desde} className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-mono text-xs font-semibold text-blue-800">{rangoHojas(r.desde, r.hasta)} · {r.cantidad} · {soles(r.precio)}</span>)}</div>
      <DataTable columnas={['Fecha y hora', 'Rango', 'Cantidad', 'Disponibles', 'Precio', 'Valor total', 'Observación', 'Usuario', ...(puedeAdministrar ? ['Acciones'] : [])]} cargando={false} error="" vacio="Todavía no hay ingresos de este tipo." filas={tipo.ingresos.length}>
        {tipo.ingresos.map((i) => <tr key={i.id} className="border-b border-slate-100">
          <td className="whitespace-nowrap p-3 text-xs">{fechaHora(i.registradoEn)}</td>
          <td className="whitespace-nowrap p-3 font-mono text-fg-azul">{rangoHojas(i.desde, i.hasta)}{i.estado !== 'ACTIVO' && <span className="block font-sans text-xs text-slate-500">Anulado</span>}</td>
          <td className="p-3">{i.cantidad}</td><td className="p-3 font-bold">{i.disponibles}</td>
          <td className="whitespace-nowrap p-3">{soles(i.precio)}{i.precio !== i.precioIngreso && <span className="block text-xs text-slate-500">Ingresó a {soles(i.precioIngreso)}</span>}</td>
          <td className="whitespace-nowrap p-3">{soles(i.valor)}</td><td className="max-w-48 p-3 text-xs">{i.observacion || '-'}</td><td className="p-3 text-xs"><UserDisplayName usuario={i.usuario} /></td>
          {puedeAdministrar && <td className="p-3"><div className="flex gap-1">
            {i.estado === 'ACTIVO' && i.disponibles > 0 && <IconButton accion="editar" title="Cambiar precio" disabled={ocupado} onClick={() => { void cambiarPrecio(i); }} />}
            {i.anulable && <IconButton accion="anular" title="Anular ingreso" disabled={ocupado} onClick={() => { void anular(i); }} />}
          </div></td>}
        </tr>)}
      </DataTable>
    </Modal>
  );
}

const detalleMovimiento = (m: MovimientoHojas) => [m.operacionId && `Venta #${m.operacionId}`, m.comprobante, m.taller, m.motivo].filter(Boolean).join('. ');

function KardexHojas({ plantaKey, sede, tipos, version, tipo, onTipo }: { plantaKey: string; sede: string; tipos: TipoInventarioHojas[]; version: number; tipo: string; onTipo: (t: string) => void }) {
  const [filtros, setFiltros] = useState<FiltrosMovimientosHojas>({});
  const [pagina, setPagina] = useState({ page: 1, pageSize: 10 });
  const [descargando, setDescargando] = useState(false);
  const consultar = useCallback(() => api.movimientos(plantaKey, { ...filtros, tipo, ...pagina }), [plantaKey, filtros, tipo, pagina]);
  const { datos, error, cargando } = useConsulta(consultar, version);
  const cambiar = (c: FiltrosMovimientosHojas) => { setFiltros((f) => ({ ...f, ...c })); setPagina((p) => ({ ...p, page: 1 })); };
  const exportar = async () => {
    setDescargando(true);
    try {
      const filas: MovimientoHojas[] = [];
      for (let page = 1, paginas = 1; page <= paginas; page += 1) {
        const r = await api.movimientos(plantaKey, { ...filtros, tipo, page, pageSize: 100 });
        paginas = r.totalPages; filas.push(...r.items);
      }
      exportarExcel(`Kardex_Hojas_${sede}`, 'Kardex de hojas', [
        { key: 'fecha', header: 'Fecha y hora', width: 20, format: 'text' }, { key: 'tipo', header: 'Tipo de hoja', width: 20 }, { key: 'movimiento', header: 'Movimiento', width: 22 },
        { key: 'desde', header: 'Correlativo inicial', width: 19, format: 'text' }, { key: 'hasta', header: 'Correlativo final', width: 19, format: 'text' }, { key: 'cantidad', header: 'Cantidad', width: 11 },
        { key: 'efecto', header: 'Efecto en stock', width: 16 }, { key: 'saldo', header: 'Saldo disponible', width: 17 }, { key: 'precio', header: 'Precio unitario', width: 16, format: 'decimal2' },
        { key: 'venta', header: 'Venta', width: 11 }, { key: 'taller', header: 'Taller', width: 34 }, { key: 'comprobante', header: 'Comprobante', width: 18 }, { key: 'motivo', header: 'Detalle', width: 44 }, { key: 'usuario', header: 'Usuario', width: 28 },
      ], filas.map((m) => ({ fecha: fechaHora(m.registradoEn), tipo: m.tipoNombre, movimiento: MOVIMIENTOS_HOJAS[m.movimiento] || m.movimiento, desde: m.desde, hasta: m.hasta, cantidad: m.cantidad, efecto: m.efecto,
        saldo: m.saldo, precio: m.precio, venta: m.operacionId, taller: m.taller, comprobante: m.comprobante, motivo: m.motivo, usuario: nombreUsuario(m.usuario) })));
    } catch (e) { await avisar('error', 'No se pudo descargar', mensajeError(e)); } finally { setDescargando(false); }
  };
  return (
    <section id="kardex-hojas" aria-label="Kardex de hojas para venta" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Kardex de hojas para venta</h2>
        <Button variante="excel" icono={FileSpreadsheet} disabled={descargando || !datos?.total} onClick={() => { void exportar(); }}>{descargando ? 'Preparando…' : 'Exportar Excel'}</Button></div>
      <FilterBar>
        <FormField texto="Tipo de hoja"><select className={campo} value={tipo} onChange={(e) => { onTipo(e.target.value); setPagina((p) => ({ ...p, page: 1 })); }}><option value="">Todos</option>{tipos.map((t) => <option key={t.clave} value={t.clave}>{t.nombre}</option>)}</select></FormField>
        <FormField texto="Movimiento"><select className={campo} value={filtros.movimiento || ''} onChange={(e) => cambiar({ movimiento: e.target.value })}><option value="">Todos</option>{Object.entries(MOVIMIENTOS_HOJAS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></FormField>
        <FormField texto="Número de hoja"><input className={campo} inputMode="numeric" value={filtros.numero || ''} onChange={(e) => cambiar({ numero: limpiarNumeroHoja(e.target.value) })} /></FormField>
        <FormField texto="Desde"><input type="date" className={campo} value={filtros.desde || ''} onChange={(e) => cambiar({ desde: e.target.value })} /></FormField>
        <FormField texto="Hasta"><input type="date" className={campo} value={filtros.hasta || ''} onChange={(e) => cambiar({ hasta: e.target.value })} /></FormField>
      </FilterBar>
      <DataTable columnas={['Fecha y hora', 'Tipo', 'Movimiento', 'Rango', 'Cantidad', 'Efecto', 'Saldo', 'Precio', 'Detalle', 'Usuario']} cargando={cargando} error={error} vacio="No hay movimientos con estos filtros." filas={datos?.items.length || 0}>
        {datos?.items.map((m) => <tr key={m.id} className="border-b border-slate-100">
          <td className="whitespace-nowrap p-3 text-xs">{fechaHora(m.registradoEn)}</td><td className="whitespace-nowrap p-3">{m.tipoNombre}</td><td className="p-3 font-semibold">{MOVIMIENTOS_HOJAS[m.movimiento] || m.movimiento}</td>
          <td className="whitespace-nowrap p-3 font-mono text-fg-azul">{rangoHojas(m.desde, m.hasta)}</td><td className="p-3">{m.cantidad}</td>
          <td className={`p-3 font-bold ${m.efecto > 0 ? 'text-emerald-700' : m.efecto < 0 ? 'text-red-700' : 'text-slate-500'}`}>{m.efecto > 0 ? `+${m.efecto}` : m.efecto}</td><td className="p-3 font-bold">{m.saldo}</td>
          <td className="whitespace-nowrap p-3">{m.precio == null ? '-' : soles(m.precio)}</td><td className="max-w-64 p-3 text-xs">{detalleMovimiento(m) || '-'}</td><td className="p-3 text-xs"><UserDisplayName usuario={m.usuario} /></td>
        </tr>)}
      </DataTable>
      <Paginacion resumen={datos} onCambioPagina={(page) => setPagina((p) => ({ ...p, page }))} onCambioPageSize={(pageSize) => setPagina({ page: 1, pageSize })} etiqueta="movimiento" deshabilitado={cargando} />
    </section>
  );
}

/** Hojas para venta de una sede. Es mercadería: se lleva aparte de los chips y de los correlativos con que se emiten certificados. */
export function HojasInventario({ plantaKey, version: externa, puedeIngresar }: { plantaKey: string; version: number; puedeIngresar: boolean }) {
  const [propia, setPropia] = useState(0);
  const [formulario, setFormulario] = useState<{ modo: 'ingreso' | 'ajuste'; clave: ClaveHoja } | null>(null);
  const [detalle, setDetalle] = useState<ClaveHoja | null>(null);
  const [configurar, setConfigurar] = useState(false);
  const [tipoKardex, setTipoKardex] = useState('');
  const version = externa + propia;
  const { datos, error, cargando } = useConsulta(useCallback(() => api.inventario(plantaKey), [plantaKey]), version);
  const tipoDetalle = useMemo(() => datos?.tipos.find((t) => t.clave === detalle), [datos, detalle]);
  const listo = (mensaje: string) => { setFormulario(null); setPropia((v) => v + 1); void avisar('success', mensaje); };

  if (error) return <Alert tipo="error">{error}</Alert>;
  if (!datos) return <p role="status">{cargando ? 'Cargando hojas…' : ''}</p>;
  const valor = datos.tipos.reduce((s, t) => s + t.valor, 0);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">Valor del stock en {datos.sede}: <b className="text-slate-800">{soles(valor)}</b></p>
        {datos.puedeAdministrar && <Button variante="secundario" icono={Settings2} onClick={() => setConfigurar(true)}>Talleres y puntos de venta</Button>}
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {datos.tipos.map((t) => <TarjetaTipo key={t.clave} tipo={t} puedeIngresar={puedeIngresar} puedeAdministrar={datos.puedeAdministrar} onDetalle={() => setDetalle(t.clave)}
          onHistorial={() => { setTipoKardex(t.clave); document.getElementById('kardex-hojas')?.scrollIntoView({ behavior: 'smooth' }); }}
          onIngresar={() => setFormulario({ modo: 'ingreso', clave: t.clave })} onAjustar={() => setFormulario({ modo: 'ajuste', clave: t.clave })} />)}
      </div>
      <KardexHojas plantaKey={plantaKey} sede={datos.sede} tipos={datos.tipos} version={version} tipo={tipoKardex} onTipo={setTipoKardex} />
      {formulario && <ModalRango modo={formulario.modo} inicial={formulario.clave} tipos={datos.tipos} plantaKey={plantaKey} sede={datos.sede} onCerrar={() => setFormulario(null)} onListo={listo} />}
      {tipoDetalle && <ModalIngresos tipo={tipoDetalle} puedeAdministrar={datos.puedeAdministrar} onCerrar={() => setDetalle(null)} onCambio={listo} />}
      {configurar && <HojasConfiguracion onCerrar={() => { setConfigurar(false); setPropia((v) => v + 1); }} />}
    </div>
  );
}
