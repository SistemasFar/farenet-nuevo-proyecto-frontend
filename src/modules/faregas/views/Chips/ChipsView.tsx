import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import Swal from 'sweetalert2';
import { readSheet } from 'read-excel-file/browser';

import type { MainLayoutContext } from '../Dashboard/MainLayout';
import { Paginacion } from '../components/Paginacion';
import { useListadoPaginado } from '../hooks/useListadoPaginado';
import { faregasChipsApi, type InventarioFisicoChips, type VentaChipOperacion } from '../../services/faregas-chips.api';
import { ChipScannerInput } from './ChipScannerInput';
import { CeldaNumerica, extraerCodigosDeHoja, parseChipScan } from './chips-ingreso-masivo';
import { ModalDetalleVentaChips } from './ModalDetalleVentaChips';
import { ModalVentaChips } from './ModalVentaChips';
import { KardexChipsSede } from './KardexChipsSede';
import { AlmacenCentralChips } from './AlmacenCentralChips';
import { HojasInventario } from './HojasInventario';
import { faregasHojasApi } from '../../services/faregas-hojas.api';
import { abrirPdfComercialVenta } from '../../services/faregas-comprobante-visor.service';
import { exportarExcel } from '../../utils/exportar-excel';
import { COLUMNAS_VENTAS_INVENTARIO, filasVentasInventario } from '../../utils/faregas-ventas-inventario-excel';
import { rangoHojas, TIPOS_PRODUCTO_VENTA } from '../../utils/hojas-venta';
import { puedeGestionarVentasChips } from '../../utils/chips-permisos';
import { IconButton } from '../../components/ui/IconButton';
import { Boxes, Cpu, FileSpreadsheet, FileStack, Warehouse, Plus } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Tabs } from '../../components/ui/Tabs';
import { nombreUsuario } from '../../utils/nombres-usuario';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';

const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Ocurrió un error inesperado.';
const SEDES_OPERATIVAS = ['13', '98', '160'];
const campo = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm';
const boton = 'rounded-lg bg-fg-azul px-4 py-2 text-sm font-semibold text-white disabled:opacity-40';
const cuadro = 'space-y-3 rounded-xl border border-slate-200 bg-white p-4';
const estados = ['DISPONIBLE', 'RESERVADO', 'VENDIDO', 'BAJA'] as const;
const labels: Record<keyof InventarioFisicoChips['saldos'], string> = {
  fisico: 'Stock físico actual', disponibles: 'Disponibles para venta',
  pendiente: 'Pendientes de consolidar', reservados: 'Reservados', vendidos: 'Vendidos',
};
type Operacion = 'recepciones' | 'consolidaciones' | 'transferencias' | 'identificados';
type ListadoChips = Awaited<ReturnType<typeof faregasChipsApi.listar>>;
type PestanaChips = 'inventario' | 'ventas' | 'central';

export function ChipsView() {
  const { plantaNombre, plantaKey, permisos } = useOutletContext<MainLayoutContext>();
  const [searchParams] = useSearchParams();
  const puedeInventario = permisos.includes('MENU_CHIPS_INVENTARIO');
  const puedeVentas = permisos.includes('MENU_CHIPS_VENTAS');
  const puedeCentral = puedeInventario && permisos.includes('FAREGAS_CHIPS_CENTRAL_VER');
  // Los enlaces antiguos con ?tab=kardex abren Inventario por sede, que ahora incluye el Kardex.
  const tabDesdeUrl = (): PestanaChips => {
    const valor = searchParams.get('tab');
    return valor === 'ventas' || valor === 'central' ? valor : 'inventario';
  };
  const [tab, setTab] = useState<PestanaChips>(tabDesdeUrl);
  const [showVentaModal, setShowVentaModal] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    setTab(tabDesdeUrl());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const mostrandoVentas = puedeVentas && (tab === 'ventas' || !puedeInventario);
  const mostrandoCentral = !mostrandoVentas && puedeCentral && tab === 'central';
  return (
    <div className="space-y-4">
      <PageHeader titulo="Inventario" descripcion={`Sede activa: ${plantaNombre}`} />
      <Tabs<PestanaChips> etiqueta="Secciones de inventario" activa={mostrandoVentas ? 'ventas' : mostrandoCentral ? 'central' : 'inventario'} onChange={setTab}
        pestanas={[
          ...(puedeInventario ? [{ id: 'inventario' as const, texto: 'Inventario por sede', icono: Boxes }] : []),
          ...(puedeVentas ? [{ id: 'ventas' as const, texto: 'Ventas', icono: Cpu }] : []),
          ...(puedeCentral ? [{ id: 'central' as const, texto: 'Almacén central', icono: Warehouse }] : []),
        ]} />
      {!puedeInventario && !puedeVentas && <p role="alert">Tu perfil no tiene acceso a Inventario ni Ventas.</p>}
      {mostrandoVentas ? <TabVentas setShowVentaModal={setShowVentaModal} refreshToken={version} />
        : mostrandoCentral ? <AlmacenCentralChips permisos={permisos} />
        : puedeInventario && <InventarioChips key={plantaKey} plantaKey={plantaKey} version={version} />}
      {showVentaModal && mostrandoVentas && <ModalVentaChips onClose={() => setShowVentaModal(false)} onVentaExitosa={() => setVersion(v => v + 1)} />}
    </div>
  );
}

function InventarioChips({ plantaKey, version }: { plantaKey: string; version: number }) {
  const [resumen, setResumen] = useState<InventarioFisicoChips | null>(null);
  const [listado, setListado] = useState<ListadoChips | null>(null);
  // Sedes destino (todas las operativas) y sedes que el usuario puede operar o consultar.
  const [sedesDestino, setSedesDestino] = useState<{ key: string; nombre: string }[]>([]);
  const [sedesPropias, setSedesPropias] = useState<{ key: string; nombre: string }[] | null>(null);
  const [sedeKey, setSedeKey] = useState('');
  const [pagina, setPagina] = useState(1);
  const [buscar, setBuscar] = useState('');
  const [estado, setEstado] = useState('');
  const [refrescar, setRefrescar] = useState(0);
  const { permisos } = useOutletContext<MainLayoutContext>();
  // Sedes con un punto de venta de hojas activo. Hoy solo SURCO; el servidor lo vuelve a exigir en cada operación.
  const [sedesHojas, setSedesHojas] = useState<string[]>([]);
  const [categoria, setCategoria] = useState<'chips' | 'hojas'>('chips');
  const [operacion, setOperacion] = useState<Operacion>('recepciones');
  const [cantidad, setCantidad] = useState('');
  const [entrada, setEntrada] = useState('');
  const [destinoKey, setDestinoKey] = useState('');
  const [error, setError] = useState('');
  const [errorLectura, setErrorLectura] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [importando, setImportando] = useState(false);
  const solicitud = useRef<{ datos: string; id: string } | null>(null);
  const lote = parseChipScan(entrada);
  const destinoRequerido = operacion === 'transferencias' || operacion === 'identificados';
  const usaCodigos = operacion === 'consolidaciones' || operacion === 'identificados';
  const central = resumen?.centralDisponible ?? 0;
  const pendientes = resumen?.saldos.pendiente ?? 0;
  // Una recepción sale del Almacén central; una transferencia o una consolidación, de los pendientes de la propia sede.
  const limite = operacion === 'recepciones' ? central : operacion === 'identificados' ? Infinity : pendientes;
  const unidades = usaCodigos ? lote.validos.length : Number(cantidad);
  const sinSaldo = !resumen || limite === 0 || unidades > limite;
  const avisoSaldo = !resumen || !sinSaldo ? '' : operacion === 'recepciones'
    ? (central === 0 ? 'El Almacén central no tiene chips disponibles. No se pueden registrar recepciones.' : `El Almacén central solo tiene ${central} chips disponibles.`)
    : pendientes === 0 ? 'La sede no tiene chips pendientes de consolidar.' : `La sede solo tiene ${pendientes} chips pendientes de consolidar.`;
  const ultimaDelCentral = resumen?.movimientos?.find(m => m.tipo === 'RECEPCION' && m.desde_central);
  const puedeMover = Boolean(sedeKey) && SEDES_OPERATIVAS.includes(sedeKey) && resumen?.stockPermitido;
  const sedes = sedesDestino.filter(s => s.key !== sedeKey);
  const nombreSede = (key: string | null) => [...sedesDestino, ...(sedesPropias || [])].find(s => s.key === key)?.nombre || key || '';

  useEffect(() => {
    let vigente = true;
    faregasChipsApi.catalogosProductosInventariables().then(data => {
      if (vigente) setSedesDestino(data.sedes.filter(s => SEDES_OPERATIVAS.includes(s.key)));
    }).catch(e => { if (vigente) setError(errorMessage(e)); });
    faregasChipsApi.sedesInventarioFisico().then(lista => {
      if (!vigente) return;
      setSedesPropias(lista);
      // Por defecto la sede activa si es una de las habilitadas; si no, la primera autorizada.
      setSedeKey(actual => actual || (lista.some(s => s.key === plantaKey) ? plantaKey : lista[0]?.key || ''));
    }).catch(e => { if (vigente) { setSedesPropias([]); setErrorLectura(errorMessage(e)); } });
    return () => { vigente = false; };
  }, [plantaKey]);

  useEffect(() => {
    let vigente = true;
    faregasHojasApi.catalogo().then(c => { if (vigente && c.instalado) setSedesHojas(c.sedesHabilitadas); }).catch(() => undefined);
    return () => { vigente = false; };
  }, [plantaKey]);

  useEffect(() => {
    if (!sedeKey) return;
    let vigente = true;
    setResumen(null);
    faregasChipsApi.inventarioFisico(sedeKey)
      .then(data => { if (vigente) { setResumen(data); setErrorLectura(''); } })
      .catch(e => { if (vigente) setErrorLectura(errorMessage(e)); });
    return () => { vigente = false; };
  }, [sedeKey, version, refrescar]);

  const productoId = resumen?.productoId;
  useEffect(() => {
    if (!productoId || !sedeKey) return;
    let vigente = true;
    faregasChipsApi.listar({ productoInventariableId: productoId, page: pagina, buscar, estado, plantaKey: sedeKey })
      .then(data => { if (vigente) setListado(data); })
      .catch(e => { if (vigente) setError(errorMessage(e)); });
    return () => { vigente = false; };
  }, [productoId, sedeKey, buscar, estado, pagina, version, refrescar]);

  const cambiarSede = (key: string) => {
    setSedeKey(key); setDestinoKey(''); setPagina(1); setMensaje(''); setError(''); solicitud.current = null;
  };

  const verMovimientos = async (id: number) => {
    try {
      const { movimientos: historial } = await faregasChipsApi.movimientosChipSede(id, sedeKey);
      const lista = document.createElement('ul');
      lista.className = 'text-left';
      for (const movimiento of historial) {
        const fila = document.createElement('li');
        fila.textContent = [new Date(movimiento.fecha).toLocaleString('es-PE', { timeZone: 'America/Lima' }), movimiento.tipo, nombreUsuario(movimiento.usuario)].join(' · ');
        lista.append(fila);
      }
      if (!historial.length) lista.textContent = 'Sin movimientos registrados en esta sede.';
      await Swal.fire({ title: 'Movimientos del chip', html: lista });
    } catch (e) { setError(errorMessage(e)); }
  };

  const importar = async (event: ChangeEvent<HTMLInputElement>) => {
    const archivo = event.target.files?.[0];
    event.target.value = '';
    if (!archivo) return;
    setImportando(true);
    setError('');
    try {
      const filas = archivo.name.toLowerCase().endsWith('.xlsx')
        ? await readSheet(archivo, { parseNumber: texto => new CeldaNumerica(texto) })
        : (await archivo.text()).split(/\r?\n/).map(linea => linea.split(/[;,\t]/));
      const codigos = extraerCodigosDeHoja(filas, true);
      if (!codigos.length) throw new Error('El archivo no contiene códigos.');
      setEntrada(codigos.join('\n'));
    } catch (e) { setError(errorMessage(e)); }
    finally { setImportando(false); }
  };

  const guardar = async (event: FormEvent) => {
    event.preventDefault();
    if (!puedeMover || guardando || importando || !resumen || sinSaldo) return;
    setError('');
    setMensaje('');
    if (!Number.isSafeInteger(unidades) || unidades < 1 ||
        (usaCodigos && (unidades > 1000 || lote.duplicados.length || lote.errores.length
          || (operacion === 'consolidaciones' && lote.validos.some(codigo => codigo.length > 40))))) {
      setError('Revise la cantidad o los códigos del lote. La consolidación admite códigos de hasta 40 caracteres.');
      return;
    }
    if (destinoRequerido && !destinoKey) { setError('Seleccione una sede de destino.'); return; }
    const datos = usaCodigos ? { numeros: lote.validos } : { cantidad: unidades };
    const payload = { ...datos, plantaKey: sedeKey, ...(destinoRequerido ? { destinoKey } : {}) };
    const identidad = JSON.stringify([operacion, payload]);
    if (solicitud.current?.datos !== identidad) solicitud.current = { datos: identidad, id: crypto.randomUUID() };
    setGuardando(true);
    try {
      if (operacion === 'identificados') await faregasChipsApi.transferir(resumen.productoId, destinoKey, lote.validos, undefined, sedeKey);
      else await faregasChipsApi.moverInventarioFisico(operacion, { ...payload, solicitud: solicitud.current.id });
      solicitud.current = null;
      setMensaje(operacion === 'recepciones'
        ? `${nombreSede(sedeKey)} recibió ${unidades} chips del Almacén central. Quedaron pendientes de consolidar.`
        : `Movimiento registrado correctamente en ${nombreSede(sedeKey)}.`);
      setEntrada('');
      setCantidad('');
      setPagina(1);
      setRefrescar(v => v + 1);
    } catch (e) { setError(errorMessage(e)); }
    finally { setGuardando(false); }
  };

  const conHojas = sedesHojas.includes(sedeKey);
  const verHojas = conHojas && categoria === 'hojas';
  return (
    <div className="space-y-4">
      {sedesPropias && sedesPropias.length > 0 && <label className="block max-w-xs text-sm font-semibold">Sede
        <select className={campo} aria-label="Sede consultada" value={sedeKey} onChange={e => cambiarSede(e.target.value)}>
          {sedesPropias.map(s => <option key={s.key} value={s.key}>{s.nombre}</option>)}
        </select></label>}
      {sedesPropias && sedesPropias.length === 0 && !errorLectura && <Alert tipo="aviso">No tiene asignada ninguna sede habilitada para chips (COLINA, SURCO o SURQUILLO).</Alert>}
      {conHojas && <Tabs<'chips' | 'hojas'> ajustadas etiqueta="Categorías del inventario" activa={categoria} onChange={setCategoria}
        pestanas={[{ id: 'chips', texto: 'Chips y porta chips', icono: Cpu }, { id: 'hojas', texto: 'Hojas para venta', icono: FileStack }]} />}
      {verHojas ? <HojasInventario key={sedeKey} plantaKey={sedeKey} version={version} puedeIngresar={permisos.includes('MENU_CHIPS_INVENTARIO')} /> : <>
      {errorLectura && <Alert tipo="error">{errorLectura}</Alert>}
      {sedeKey && !resumen && !errorLectura && <p role="status">Cargando inventario…</p>}
      {resumen && <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
        {(Object.keys(labels) as (keyof typeof labels)[]).map(key => (
          <div className="rounded-xl border border-slate-200 bg-white p-3" key={key}>
            <dt className="text-xs text-slate-600">{labels[key]}</dt><dd className="text-lg font-bold tabular-nums">{resumen.saldos[key]}</dd>
          </div>
        ))}
      </dl>}
      {puedeMover && <form className={cuadro} onSubmit={guardar}>
        <fieldset disabled={guardando || importando} className="space-y-3">
          <legend className="font-semibold">Registrar movimiento en {nombreSede(sedeKey)}</legend>
          <label className="block">Tipo de movimiento<select className={campo} aria-label="Operación de inventario" value={operacion} onChange={e => { setOperacion(e.target.value as Operacion); setEntrada(''); setCantidad(''); setError(''); }}>
            <option value="recepciones">Recibir del Almacén central</option><option value="consolidaciones">Consolidar códigos</option>
            <option value="identificados">Transferir chips identificados</option><option value="transferencias">Transferir chips pendientes</option>
          </select></label>
          {operacion === 'recepciones' && <div className="space-y-1 rounded-lg bg-blue-50 p-3 text-sm text-blue-900">
            <p>Disponibles en el Almacén central: <b className="tabular-nums">{central}</b> chips. Sede de destino: <b>{nombreSede(sedeKey)}</b>.</p>
            <p className="text-xs">Si el Almacén central ya distribuyó los chips a esta sede, ya están sumados: no los registre otra vez.
              {ultimaDelCentral && ` Último ingreso desde el central: ${ultimaDelCentral.cantidad} chips, ${new Date(ultimaDelCentral.fecha).toLocaleString('es-PE', { timeZone: 'America/Lima' })}`}</p>
          </div>}
          {destinoRequerido && <label className="block">Sede de destino<select className={campo} required value={destinoKey} onChange={e => setDestinoKey(e.target.value)}>
            <option value="">Seleccione la sede</option>{sedes.map(s => <option key={s.key} value={s.key}>{s.nombre}</option>)}
          </select></label>}
          {usaCodigos ? <>
            {operacion === 'consolidaciones' && <label className="block">Importar códigos Excel o CSV<input className={campo} type="file" accept=".xlsx,.csv" onChange={importar} /></label>}
            <ChipScannerInput value={entrada} onChange={setEntrada} placeholder="Escanee o escriba un código por línea" />
          </> : <label className="block">Cantidad de chips<input className={campo} type="number" min="1" max={limite} step="1" required value={cantidad} onChange={e => setCantidad(e.target.value)} /></label>}
          {avisoSaldo && <Alert tipo="aviso">{avisoSaldo}</Alert>}
          <button className={boton} type="submit" disabled={sinSaldo}>{guardando ? 'Registrando…' : operacion === 'recepciones' ? 'Registrar recepción' : operacion === 'consolidaciones' ? 'Consolidar códigos' : 'Transferir chips'}</button>
        </fieldset>
      </form>}
      {error && <Alert tipo="error">{error}</Alert>}
      {mensaje && <p role="status" className="rounded-lg bg-green-50 p-3 text-green-800">{mensaje}</p>}
      {resumen && <>
        <section className={cuadro}>
          <h2 className="font-semibold">Chips identificados</h2>
          <div className="flex flex-wrap gap-3">
            <label>Código<input className={campo} value={buscar} onChange={e => { setBuscar(e.target.value); setPagina(1); }} /></label>
            <label>Estado<select className={campo} value={estado} onChange={e => { setEstado(e.target.value); setPagina(1); }}>
              <option value="">Todos</option>{estados.map(s => <option key={s}>{s}</option>)}
            </select></label>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-left"><thead><tr><th>Código</th><th>Estado</th><th>Último movimiento</th><th>Acciones</th></tr></thead>
              <tbody>{listado?.items.map(chip => <tr key={chip.id}><td>{chip.numero_chip}</td><td>{chip.estado}</td>
                <td>{new Date(chip.ultimo_movimiento ?? chip.creado_en).toLocaleString('es-PE', { timeZone: 'America/Lima' })}</td><td><IconButton accion="ver" title="Ver movimientos" aria-label={`Ver movimientos del chip ${chip.numero_chip}`}  onClick={() => void verMovimientos(chip.id)} /></td></tr>)}
              {listado?.items.length === 0 && <tr><td colSpan={4}>Sin chips identificados para estos filtros.</td></tr>}</tbody>
            </table>
          </div>
          <Paginacion resumen={listado} onCambioPagina={setPagina} etiqueta="chip" />
        </section>
        <KardexChipsSede key={sedeKey} sedeKey={sedeKey} version={version + refrescar} nombreSede={nombreSede} />
      </>}
      </>}
    </div>
  );
}
function TabVentas({ setShowVentaModal, refreshToken }: { setShowVentaModal: (v: boolean) => void; refreshToken: number }) {
  const { permisos } = useOutletContext<MainLayoutContext>();
  const listaPermisos = Array.isArray(permisos) ? permisos : [];
  const puedeVender = puedeGestionarVentasChips(listaPermisos);
  const puedeSolicitarAnulacion = puedeGestionarVentasChips(listaPermisos)
    && (listaPermisos.includes('FAREGAS_SOLICITUD_CREAR') || listaPermisos.includes('FAREGAS_SOLICITUD_ADMINISTRAR'));
  const [accionEnProceso, setAccionEnProceso] = useState<number | null>(null);
  const [detalleOperacionId, setDetalleOperacionId] = useState<number | null>(null);

  // Listado transaccional: abre en HOY -> HOY, 10 por pagina, y pagina en el
  // backend (LIMIT/OFFSET + COUNT con los mismos filtros).
  const listado = useListadoPaginado<VentaChipOperacion>({
    transaccional: true,
    cargar: async (params) => {
      const response = await faregasChipsApi.listarVentas({
        page: Number(params.page || 1),
        pageSize: Number(params.pageSize || 10),
        fechaDesde: String(params.fechaDesde || ''),
        fechaHasta: String(params.fechaHasta || ''),
        producto: String(params.producto || '')
      });
      return {
        items: response.ventas || [],
        total: Number(response.total || 0),
        page: Number(response.page || 1),
        limit: Number(response.limit || 10),
        totalPages: Number(response.totalPages || 0)
      };
    }
  });

  const ventas = listado.items;
  const [exportando, setExportando] = useState(false);
  const exportar = async () => {
    setExportando(true);
    try {
      const { fechaDesde, fechaHasta, producto } = listado.filtros;
      const todas: VentaChipOperacion[] = [];
      for (let page = 1, paginas = 1; page <= paginas; page += 1) {
        const r = await faregasChipsApi.listarVentas({ fechaDesde, fechaHasta, producto, page, pageSize: 100 });
        paginas = Number(r.totalPages || 0);
        todas.push(...(r.items || []));
      }
      exportarExcel(`Ventas_Inventario_${fechaDesde || ''}_${fechaHasta || ''}`, 'Ventas de inventario', COLUMNAS_VENTAS_INVENTARIO, filasVentasInventario(todas));
    } catch (error) {
      await Swal.fire('No se pudo exportar', errorMessage(error), 'error');
    } finally { setExportando(false); }
  };

  useEffect(() => {
    if (refreshToken > 0) void listado.refrescar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshToken]);

  const verComprobante = async (venta: VentaChipOperacion) => {
    if (!venta.facturacion?.enlacePdf?.trim()) {
      await Swal.fire({
        icon: 'info',
        title: 'Comprobante no disponible',
        text: 'Nubefact todavía no ha proporcionado un PDF para este comprobante.',
        confirmButtonColor: '#07358F'
      });
      return;
    }
    window.open(venta.facturacion.enlacePdf, '_blank', 'noopener,noreferrer');
  };

  const anularComprobante = async (operacionId: number, nroComprobante: string | null): Promise<boolean> => {


    const confirmacion = await Swal.fire({
      icon: 'warning',
      title: `Solicitar anulación de ${nroComprobante || 'comprobante'}`,
      input: 'text',
      inputLabel: 'Motivo de la anulación',
      inputPlaceholder: 'Ingrese el motivo',
      showCancelButton: true,
      confirmButtonText: 'Solicitar anulación',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#dc2626',
      inputValidator: value => !value.trim()
        ? 'El motivo es obligatorio.'
        : value.trim().length > 100 ? 'El motivo admite como máximo 100 caracteres.' : undefined
    });
    if (!confirmacion.isConfirmed) return false;
    try {
      setAccionEnProceso(operacionId);
      const resultado = await faregasChipsApi.solicitarAnulacionOperacion(operacionId, String(confirmacion.value).trim());
      await Swal.fire('Solicitud registrada', `Solicitud #${resultado.data.id}. Pendiente de revisión.`, 'success');
      await listado.refrescar();
      return true;
    } catch (error) {
      await Swal.fire('No se pudo anular', errorMessage(error), 'error');
      return false;
    } finally {
      setAccionEnProceso(null);
    }
  };

  const consultarAnulacion = async (venta: VentaChipOperacion) => {
    const anulacionId = venta.facturacion?.anulacionId;
    if (!anulacionId) return;
    try {
      setAccionEnProceso(venta.operacionId);
      const resultado = await faregasChipsApi.consultarAnulacionOperacion(venta.operacionId, anulacionId);
      await Swal.fire('Estado actualizado', `La solicitud se encuentra ${resultado.data.estado}.`, 'success');
      await listado.refrescar();
      return true;
    } catch (error) {
      await Swal.fire('No se pudo consultar', errorMessage(error), 'error');
      return false;
    } finally {
      setAccionEnProceso(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="fg-encabezado flex items-center justify-between gap-3 border-b border-slate-200 pb-2">
        <div>
          <h2 className="text-lg font-bold text-slate-800">Operaciones recientes</h2>
          <p className="text-xs text-slate-500">Chips, porta chips y hojas vendidas</p>
        </div>
        {puedeVender && (
          <button onClick={() => setShowVentaModal(true)} className="rounded-lg bg-fg-azul px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-fg-profundo">
            <Plus aria-hidden="true" size={16} className="mr-1.5 inline-block align-text-bottom" />Nueva venta
          </button>
        )}
      </div>

      <div className="fg-filtros flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <label className="text-xs font-bold text-slate-600">Desde
          <input type="date" value={listado.filtros.fechaDesde || ''} max={listado.filtros.fechaHasta || undefined} onChange={(event) => listado.setFiltro('fechaDesde', event.target.value)} className="mt-1 block rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-700" />
        </label>
        <label className="text-xs font-bold text-slate-600">Hasta
          <input type="date" value={listado.filtros.fechaHasta || ''} min={listado.filtros.fechaDesde || undefined} onChange={(event) => listado.setFiltro('fechaHasta', event.target.value)} className="mt-1 block rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-700" />
        </label>
        <label className="text-xs font-bold text-slate-600">Producto
          <select value={listado.filtros.producto || 'TODOS'} onChange={(event) => { listado.setFiltro('producto', event.target.value); listado.aplicarFiltros({ producto: event.target.value }); }} className="mt-1 block rounded-lg border border-slate-300 bg-white h-11 px-2 py-0 text-sm text-slate-700 md:h-[38px]">
            {TIPOS_PRODUCTO_VENTA.map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
          </select>
        </label>
        <button type="button" onClick={() => listado.aplicarFiltros()} className="rounded-lg bg-fg-azul px-3 py-2 text-xs font-bold text-white hover:bg-fg-profundo">Buscar</button>
        <button type="button" onClick={listado.limpiarFiltros} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100">Limpiar</button>
        <Button variante="excel" icono={FileSpreadsheet} disabled={exportando || !ventas.length} onClick={() => { void exportar(); }}>{exportando ? 'Preparando…' : 'Exportar Excel'}</Button>
      </div>
      {listado.rangoError && <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-bold text-red-700">{listado.rangoError}</p>}
      {listado.error && <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-bold text-red-700">{listado.error}</p>}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left text-xs text-slate-600">
            <thead className="bg-slate-50 capitalize text-slate-500">
              <tr>
                <th className="px-4 py-3 font-bold">N° venta</th>
                <th className="px-4 py-3 font-bold">Fecha y hora</th>
                <th className="px-4 py-3 font-bold">Sede</th>
                <th className="px-4 py-3 font-bold">Taller vendedor</th>
                <th className="px-4 py-3 font-bold">DNI / RUC</th>
                <th className="px-4 py-3 font-bold">Nombres / razón social</th>
                <th className="px-4 py-3 font-bold">Producto vendido</th>
                <th className="px-4 py-3 font-bold">Rango</th>
                <th className="px-4 py-3 font-bold text-center">Cantidad</th>
                <th className="px-4 py-3 font-bold">Estado de venta</th>
                <th className="px-4 py-3 font-bold text-right">Total</th>
                <th className="px-4 py-3 font-bold text-center">Comprobante</th>
                <th className="md:sticky right-0 bg-[#c8def6] px-4 py-3 font-bold text-center">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {listado.loading ? (
                <tr><td colSpan={13} className="p-8 text-center text-slate-500">Cargando registros...</td></tr>
              ) : ventas.length === 0 ? (
                <tr><td colSpan={13} className="p-8 text-center text-slate-500">No se encontraron registros para el rango seleccionado.</td></tr>
              ) : ventas.map((venta) => (
                <tr key={venta.operacionId} onClick={() => setDetalleOperacionId(venta.operacionId)} className="cursor-pointer border-t border-slate-100 transition hover:bg-blue-50/60">
                  <td className="px-4 py-3 font-bold text-fg-azul">OP. #{venta.operacionId}</td>
                  <td className="px-4 py-3">{new Date(venta.creadoEn).toLocaleString('es-PE', { timeZone: 'America/Lima' })}</td>
                  <td className="px-4 py-3">{venta.sede || '—'}</td>
                  <td className="max-w-[180px] truncate px-4 py-3" title={venta.hojas?.taller}>{venta.hojas?.taller || '—'}</td>
                  <td className="px-4 py-3 font-medium">
                    <span className="mr-1 text-[10px] text-slate-400">{venta.tipoDocumentoCliente || ''}</span>
                    {venta.documentoCliente || '—'}
                  </td>
                  <td className="px-4 py-3 font-medium">{venta.nombreCliente || '—'}</td>
                  <td className="px-4 py-3">
                    <div className="flex max-w-[180px] flex-wrap gap-1">
                      {venta.chips.map((chip) => (
                        <span key={chip} className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-blue-800">{chip}</span>
                      ))}
                      {venta.hojas && <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">{venta.hojas.nombre}</span>}
                      {!venta.hojas && venta.chips.length === 0 && (venta.productos || []).map((producto, index) => (
                        <span key={`${producto.codigo}-${index}`} className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">{producto.descripcion}</span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold text-fg-azul">{venta.hojas ? rangoHojas(venta.hojas.desde, venta.hojas.hasta) : '—'}</td>
                  <td className="px-4 py-3 text-center font-bold text-slate-700">
                    {venta.hojas ? venta.hojas.cantidad : venta.chips.length > 0 ? venta.chips.length : (venta.productos || []).reduce((sum, p) => sum + Number(p.cantidad), 0)}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${venta.estadoVenta === 'PAGADO' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : venta.estadoVenta === 'ANULADO' ? 'border-red-200 bg-red-50 text-red-700' : 'border-amber-200 bg-amber-50 text-amber-700'}`}>
                      {venta.estadoVenta}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-black text-slate-800">S/ {venta.importeTotal.toFixed(2)}</td>
                  <td className="px-4 py-3 text-center">
                    {venta.facturacion ? <span className="font-bold text-slate-700">{venta.facturacion.nroComprobante || venta.facturacion.estado}</span>
                      : <span className="text-[10px] text-slate-400">Sin facturación</span>}
                  </td>
                  <td className="md:sticky right-0 bg-[#f1f7ff] px-4 py-3 text-center">
                    {venta.facturacion ? (
                      <div className="space-y-1">
                        <div className="flex items-center justify-center gap-1">
                          <IconButton accion="ver" title="Ver detalle de la venta" />
                          <IconButton accion="documento" title="Ver comprobante" disabled={accionEnProceso === venta.operacionId}
                            onClick={(event) => { event.stopPropagation(); void verComprobante(venta); }} />
                          {venta.facturacion.nroComprobante && <IconButton accion="imprimir" title="PDF comercial FAREGAS" onClick={(event) => { event.stopPropagation(); void abrirPdfComercialVenta(venta.operacionId); }} />}
                          {['BORRADOR', 'PENDIENTE', 'ERROR'].includes(String(venta.facturacion.estadoAnulacion || '').toUpperCase()) ? (
                            <IconButton accion="actualizar" title="Consultar estado de anulación" girando={accionEnProceso === venta.operacionId}
                              disabled={accionEnProceso === venta.operacionId || !puedeVender}
                              onClick={(event) => { event.stopPropagation(); void consultarAnulacion(venta); }} />
                          ) : String(venta.facturacion.estadoAnulacion || '').toUpperCase() === 'ACEPTADO' || venta.facturacion.estado === 'ANULADO' ? (
                            <StatusBadge tono="error">Anulado</StatusBadge>
                          ) : venta.facturacion.solicitudAnulacionId && ['PENDIENTE_APROBACION', 'APROBADA', 'EN_EJECUCION', 'REQUIERE_INTERVENCION', 'COMPLETADA'].includes(venta.facturacion.estadoSolicitudAnulacion || '') ? (
                            <span className="text-[11px] font-semibold text-slate-600">Solicitud #{venta.facturacion.solicitudAnulacionId} · {venta.facturacion.estadoSolicitudAnulacion?.replaceAll('_', ' ')}</span>
                          ) : puedeSolicitarAnulacion && venta.facturacion.anulacionEnPlazo === true ? (
                            <IconButton accion="anular" title="Solicitar anulación del comprobante" disabled={accionEnProceso === venta.operacionId}
                              onClick={(event) => { event.stopPropagation(); void anularComprobante(venta.operacionId, venta.facturacion!.nroComprobante); }} />
                          ) : null}
                        </div>
                      </div>
                    ) : <IconButton accion="ver" title="Ver detalle de la venta" />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Paginacion
          resumen={listado.resumen}
          onCambioPagina={listado.irAPagina}
          onCambioPageSize={listado.cambiarPageSize}
          etiqueta="venta"
          deshabilitado={listado.loading}
        />
      </div>
      {detalleOperacionId !== null && (
        <ModalDetalleVentaChips
          operacionId={detalleOperacionId}
          onCambio={() => { void listado.refrescar(); }}
          onClose={() => setDetalleOperacionId(null)}
          onAnular={anularComprobante}
          puedeVender={puedeVender}
          anulando={accionEnProceso === detalleOperacionId}
        />
      )}
    </div>
  );
}

