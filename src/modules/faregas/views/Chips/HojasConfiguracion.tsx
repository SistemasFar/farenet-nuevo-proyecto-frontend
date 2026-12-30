import { useCallback, useState } from 'react';
import { Plus, Settings2 } from 'lucide-react';
import { faregasHojasApi as api, type ConfiguracionHojas, type PuntoVentaHojas, type TallerHojas } from '../../services/faregas-hojas.api';
import { BotonConsultaDocumento } from '../../components/BotonConsultaDocumento';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { DataTable } from '../../components/ui/DataTable';
import { FormField } from '../../components/ui/FormField';
import { IconButton } from '../../components/ui/IconButton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Tabs } from '../../components/ui/Tabs';
import { Modal } from '../Configuracion/components/correlativos/comun';
import { campo, mensajeError, useConsulta } from '../Configuracion/components/correlativos/utilidades';

type Seccion = 'talleres' | 'puntos' | 'productos';
type Taller = Omit<TallerHojas, 'id'> & { id?: number };
type Punto = Omit<PuntoVentaHojas, 'id'> & { id?: number };
const TALLER_NUEVO: Taller = { ruc: '', razonSocial: '', nombreComercial: '', activo: true };

/** Catálogos de la venta de hojas: talleres vendedores, puntos de venta por sede y producto con el que se factura cada tipo. */
export function HojasConfiguracion({ onCerrar }: { onCerrar: () => void }) {
  const [seccion, setSeccion] = useState<Seccion>('talleres');
  const [version, setVersion] = useState(0);
  const [taller, setTaller] = useState<Taller | null>(null);
  const [punto, setPunto] = useState<Punto | null>(null);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const { datos, error: errorLectura, cargando } = useConsulta<ConfiguracionHojas>(useCallback(() => api.configuracion(), []), version);

  const guardar = async (accion: () => Promise<unknown>) => {
    setGuardando(true); setError('');
    try { await accion(); setTaller(null); setPunto(null); setVersion((v) => v + 1); } catch (e) { setError(mensajeError(e)); } finally { setGuardando(false); }
  };
  const editando = taller || punto;
  const cambiar = (s: Seccion) => { setSeccion(s); setTaller(null); setPunto(null); setError(''); };
  const confirmar = () => {
    if (taller) void guardar(() => api.guardarTaller(taller, taller.id));
    else if (punto) void guardar(() => api.guardarPuntoVenta(punto, punto.id));
  };
  const nuevoPunto = (): Punto => ({ plantaKey: datos?.puntosVenta[0]?.plantaKey || datos?.sedes[0]?.key || '', nombre: '', telefono: '', correo: '', predeterminado: !datos?.puntosVenta.length, activo: true });
  const sedeDe = (key: string) => datos?.sedes.find((s) => s.key === key)?.nombre || key;

  return (
    <Modal icono={Settings2} ancha titulo={taller ? (taller.id ? 'Editar taller' : 'Agregar taller') : punto ? (punto.id ? 'Editar punto de venta' : 'Agregar punto de venta') : 'Venta de hojas'}
      detalle="Talleres, puntos de venta y productos" guardando={guardando} soloLectura={!editando} textoGuardar="Guardar"
      onCerrar={() => { if (editando) { setTaller(null); setPunto(null); setError(''); } else onCerrar(); }} onGuardar={confirmar}>
      {!editando && <Tabs<Seccion> etiqueta="Configuración de hojas" activa={seccion} onChange={cambiar}
        pestanas={[{ id: 'talleres', texto: 'Talleres vendedores' }, { id: 'puntos', texto: 'Puntos de venta' }, { id: 'productos', texto: 'Productos' }]} />}
      {error && <Alert tipo="error">{error}</Alert>}

      {taller && <div className="grid gap-3 sm:grid-cols-2">
        <FormField texto="RUC (opcional)"><span className="flex gap-2"><input className={campo} inputMode="numeric" maxLength={11} value={taller.ruc || ''} onChange={(e) => setTaller({ ...taller, ruc: e.target.value.replace(/\D/g, '') })} />
          <BotonConsultaDocumento soloConsulta tipoDocumento="RUC" numero={taller.ruc || ''} actual={{ nombreRazonSocial: taller.razonSocial }} onDatos={(d) => setTaller((t) => t && { ...t, razonSocial: d.nombreRazonSocial || t.razonSocial })} /></span></FormField>
        <FormField texto="Nombre comercial (opcional)"><input className={campo} maxLength={250} value={taller.nombreComercial || ''} onChange={(e) => setTaller({ ...taller, nombreComercial: e.target.value })} /></FormField>
        <div className="sm:col-span-2"><FormField texto="Razón social"><input className={campo} maxLength={250} value={taller.razonSocial} onChange={(e) => setTaller({ ...taller, razonSocial: e.target.value })} /></FormField></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={taller.activo} onChange={(e) => setTaller({ ...taller, activo: e.target.checked })} /> Disponible para ventas nuevas</label>
      </div>}

      {punto && <div className="grid gap-3 sm:grid-cols-2">
        <FormField texto="Sede"><select className={campo} value={punto.plantaKey} disabled={Boolean(punto.id)} onChange={(e) => setPunto({ ...punto, plantaKey: e.target.value })}>{datos?.sedes.map((s) => <option key={s.key} value={s.key}>{s.nombre}</option>)}</select></FormField>
        <FormField texto="Nombre en el PDF comercial"><input className={campo} maxLength={120} value={punto.nombre} onChange={(e) => setPunto({ ...punto, nombre: e.target.value })} /></FormField>
        <FormField texto="Teléfono (opcional)"><input className={campo} maxLength={50} value={punto.telefono || ''} onChange={(e) => setPunto({ ...punto, telefono: e.target.value })} /></FormField>
        <FormField texto="Correo (opcional)"><input type="email" className={campo} maxLength={150} value={punto.correo || ''} onChange={(e) => setPunto({ ...punto, correo: e.target.value })} /></FormField>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={punto.predeterminado} disabled={!punto.activo} onChange={(e) => setPunto({ ...punto, predeterminado: e.target.checked })} /> Usar por defecto en su sede</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={punto.activo} onChange={(e) => setPunto({ ...punto, activo: e.target.checked, predeterminado: e.target.checked && punto.predeterminado })} /> Activo</label>
        {!punto.id && !datos?.puntosVenta.some((p) => p.activo && p.plantaKey === punto.plantaKey) && <div className="sm:col-span-2"><Alert tipo="aviso">Al guardar, la sede {sedeDe(punto.plantaKey)} podrá ingresar y vender hojas.</Alert></div>}
      </div>}

      {!editando && seccion === 'talleres' && <>
        <div className="flex justify-end"><Button icono={Plus} onClick={() => setTaller(TALLER_NUEVO)}>Agregar taller</Button></div>
        <DataTable columnas={['Razón social', 'RUC', 'Estado', 'Acciones']} cargando={cargando} error={errorLectura} vacio="Agrega el primer taller para poder vender hojas." filas={datos?.talleres.length || 0}>
          {datos?.talleres.map((t) => <tr key={t.id} className="border-b border-slate-100"><td className="p-3 font-semibold">{t.razonSocial}{t.nombreComercial && <span className="block text-xs font-normal text-slate-500">{t.nombreComercial}</span>}</td>
            <td className="p-3">{t.ruc || '-'}</td><td className="p-3"><StatusBadge tono={t.activo ? 'exito' : 'neutro'}>{t.activo ? 'Activo' : 'Inactivo'}</StatusBadge></td><td className="p-3"><IconButton accion="editar" title={`Editar ${t.razonSocial}`} onClick={() => setTaller(t)} /></td></tr>)}
        </DataTable></>}
      {!editando && seccion === 'puntos' && <>
        <div className="flex justify-end"><Button icono={Plus} onClick={() => setPunto(nuevoPunto())}>Agregar punto de venta</Button></div>
        <DataTable columnas={['Punto de venta', 'Sede', 'Teléfono', 'Correo', 'Estado', 'Acciones']} cargando={cargando} error={errorLectura} vacio="No hay puntos de venta." filas={datos?.puntosVenta.length || 0}>
          {datos?.puntosVenta.map((p) => <tr key={p.id} className="border-b border-slate-100"><td className="p-3 font-semibold">{p.nombre}{p.predeterminado && <span className="block text-xs font-normal text-slate-500">Por defecto</span>}</td>
            <td className="p-3">{p.sede || sedeDe(p.plantaKey)}</td><td className="p-3">{p.telefono || '-'}</td><td className="p-3">{p.correo || '-'}</td><td className="p-3"><StatusBadge tono={p.activo ? 'exito' : 'neutro'}>{p.activo ? 'Activo' : 'Inactivo'}</StatusBadge></td>
            <td className="p-3"><IconButton accion="editar" title={`Editar ${p.nombre}`} onClick={() => setPunto(p)} /></td></tr>)}
        </DataTable>
        <p className="text-xs text-slate-500">Si dejas vacío el teléfono o el correo, el PDF comercial usa los de la sede.</p></>}
      {!editando && seccion === 'productos' && <div className="space-y-3">
        <p className="text-sm text-slate-600">Producto con el que se emite el comprobante de cada tipo. El precio no sale de aquí: sale de cada ingreso.</p>
        {errorLectura && <Alert tipo="error">{errorLectura}</Alert>}
        {datos?.tipos.map((t) => <FormField key={t.clave} texto={`${t.nombre} (DG-${t.codigoDg})`}>
          <select className={campo} disabled={guardando} value={t.productoFacturacionId ?? ''} onChange={(e) => { if (e.target.value) void guardar(() => api.guardarProducto(t.clave, Number(e.target.value))); }}>
            <option value="">Sin asignar</option>{datos.productos.map((p) => <option key={p.id} value={p.id}>{p.codigo} · {p.descripcion}</option>)}
          </select></FormField>)}
      </div>}
    </Modal>
  );
}
