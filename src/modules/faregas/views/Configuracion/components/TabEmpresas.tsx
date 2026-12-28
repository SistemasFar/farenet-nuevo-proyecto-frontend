import { BotonConsultaDocumento } from '../../../components/BotonConsultaDocumento';
import { Undo2, Download, Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  faregasConfigApi,
  type ContactoSede,
  type EmpresaFaregas,
  type Sede
} from '../../../services/faregas-config.api';
import { exportarExcel } from '../../../utils/exportar-excel';
import { validarContactoSede } from '../../../utils/faregas-contacto-sede';
import { IconButton } from '../../../components/ui/IconButton';
import { StatusBadge } from '../../../components/ui/StatusBadge';

const contactoDe = (sede: Sede): ContactoSede => ({ telefono: sede.telefono || '', correo: sede.correo || '' });

export default function TabEmpresas() {
  const [empresas, setEmpresas] = useState<EmpresaFaregas[]>([]);
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [buscar, setBuscar] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editando, setEditando] = useState<EmpresaFaregas | null>(null);
  const [creando, setCreando] = useState(false);
  // Contactos modificados y aún sin guardar, por código de sede.
  const [borradores, setBorradores] = useState<Record<string, ContactoSede>>({});
  const [guardandoSede, setGuardandoSede] = useState('');
  const [avisoSede, setAvisoSede] = useState<{ key: string; tipo: 'ok' | 'error'; texto: string } | null>(null);

  const cargar = async () => {
    try {
      setLoading(true);
      setError('');
      const [empresasData, sedesData] = await Promise.all([
        faregasConfigApi.obtenerEmpresas(),
        faregasConfigApi.obtenerSedesEmpresas()
      ]);
      setEmpresas(empresasData);
      setSedes(sedesData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar empresas');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelado = false;
    void Promise.all([faregasConfigApi.obtenerEmpresas(), faregasConfigApi.obtenerSedesEmpresas()])
      .then(([empresasData, sedesData]) => {
        if (!cancelado) { setEmpresas(empresasData); setSedes(sedesData); setError(''); }
      })
      .catch((err) => { if (!cancelado) setError(err instanceof Error ? err.message : 'Error al cargar empresas'); })
      .finally(() => { if (!cancelado) setLoading(false); });
    return () => { cancelado = true; };
  }, []);

  const sedesFiltradas = useMemo(() => {
    const texto = buscar.trim().toLowerCase();
    if (!texto) return sedes;
    return sedes.filter((sede) =>
      sede.key.toLowerCase().includes(texto)
      || sede.nombre.toLowerCase().includes(texto)
      || sede.empresa_nombre.toLowerCase().includes(texto)
      || (sede.telefono || '').toLowerCase().includes(texto)
      || (sede.correo || '').toLowerCase().includes(texto)
    );
  }, [buscar, sedes]);

  const asignar = async (sede: Sede, empresaKey: string) => {
    if (empresaKey === sede.empresa_key) return;
    const empresa = empresas.find((item) => item.key === empresaKey);
    if (!empresa || !confirm(`¿Asignar la sede ${sede.nombre} a ${empresa.nombre}?`)) return;
    try {
      await faregasConfigApi.asignarEmpresaSede(sede.key, empresaKey);
      await cargar();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error al asignar empresa');
    }
  };

  const editarContacto = (sede: Sede, cambio: Partial<ContactoSede>) => {
    setAvisoSede(null);
    setBorradores((previos) => ({ ...previos, [sede.key]: { ...(previos[sede.key] || contactoDe(sede)), ...cambio } }));
  };

  const descartarContacto = (key: string) => {
    setAvisoSede(null);
    setBorradores((previos) => Object.fromEntries(Object.entries(previos).filter(([sede]) => sede !== key)));
  };

  const guardarContacto = async (sede: Sede, contacto: ContactoSede) => {
    const nuevo = { telefono: contacto.telefono.trim(), correo: contacto.correo.trim() };
    if (!confirm(`¿Guardar el contacto de la sede ${sede.nombre}?\n\nTeléfono: ${nuevo.telefono || '(vacío)'}\nCorreo: ${nuevo.correo || '(vacío)'}\n\nSe usará en los comprobantes que esta sede emita desde ahora.`)) return;
    try {
      setGuardandoSede(sede.key);
      const guardado = await faregasConfigApi.guardarContactoSede(sede.key, nuevo);
      setSedes((previas) => previas.map((item) => (item.key === sede.key ? { ...item, ...guardado } : item)));
      descartarContacto(sede.key);
      setAvisoSede({ key: sede.key, tipo: 'ok', texto: 'Contacto guardado.' });
    } catch (err) {
      setAvisoSede({ key: sede.key, tipo: 'error', texto: err instanceof Error ? err.message : 'No se pudo guardar el contacto.' });
    } finally {
      setGuardandoSede('');
    }
  };

  const cambiarEstado = async (empresa: EmpresaFaregas) => {
    const accion = empresa.activo ? 'desactivar' : 'activar';
    if (!confirm(`¿Deseas ${accion} la empresa ${empresa.nombre}?`)) return;
    try {
      await faregasConfigApi.cambiarEstadoEmpresa(empresa.key, !empresa.activo);
      await cargar();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error al cambiar el estado de la empresa');
    }
  };

  if (loading) return <div className="p-10 text-center text-slate-500">Cargando empresas y relaciones históricas...</div>;
  if (error) return <div className="p-10 text-center text-red-600">{error}</div>;

  return <div className="space-y-6">
    <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
      <strong>Empresas disponibles y asignación por sede.</strong> Este maestro multiempresa se administra de forma independiente; editarlo aquí no modifica las tablas legacy.
    </div>

    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="fg-encabezado flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
        <div><h3 className="font-bold text-slate-700">Administración de Empresas</h3><p className="text-xs text-slate-500">{empresas.length} empresas registradas</p></div>
        <div className="flex flex-wrap gap-2"><button type="button" onClick={() => exportarExcel('Empresas_Emisoras_FAREGAS', 'Empresas', [
          { key: 'codigo', header: 'CÓDIGO', width: 18 },
          { key: 'nombre', header: 'RAZÓN SOCIAL', width: 42 },
          { key: 'ruc', header: 'RUC', width: 18 },
          { key: 'telefono', header: 'TELÉFONO', width: 20 },
          { key: 'sedes', header: 'SEDES', width: 12 }
        ], empresas.map((empresa) => ({ codigo: empresa.key, nombre: empresa.nombre, ruc: empresa.ruc || '', telefono: empresa.telefono || '', sedes: empresa.total_sedes })))} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"><Download aria-hidden="true" size={16} className="mr-1.5 inline-block align-text-bottom" />Exportar Excel</button><button type="button" onClick={() => setCreando(true)} className="rounded-lg bg-fg-azul px-4 py-2 text-sm font-semibold text-white hover:bg-blue-900"><Plus aria-hidden="true" size={16} className="mr-1.5 inline-block align-text-bottom" />Nueva Empresa</button></div>
      </div>
      <div className="max-h-[34vh] overflow-auto"><table className="min-w-full text-left text-sm"><thead className="sticky top-0 bg-white text-xs capitalize text-slate-500"><tr><th className="px-4 py-3">Código</th><th className="px-4 py-3">Razón social</th><th className="px-4 py-3">RUC</th><th className="px-4 py-3">Teléfono</th><th className="px-4 py-3 text-center">Sedes</th><th className="px-4 py-3 text-center">Estado</th><th className="px-4 py-3 text-center">Acciones</th></tr></thead><tbody className="divide-y divide-slate-100">{empresas.map((empresa) => <tr key={empresa.key} className="hover:bg-slate-50"><td className="px-4 py-3 font-mono font-bold text-fg-azul">{empresa.key}</td><td className="px-4 py-3 font-semibold">{empresa.nombre}</td><td className="px-4 py-3 font-mono">{empresa.ruc || '—'}</td><td className="px-4 py-3">{empresa.telefono || '—'}</td><td className="px-4 py-3 text-center font-bold">{empresa.total_sedes}</td><td className="px-4 py-3 text-center"><StatusBadge tono={empresa.activo ? 'exito' : 'error'}>{empresa.activo ? 'ACTIVA' : 'INACTIVA'}</StatusBadge></td><td className="px-4 py-3 text-center"><div className="flex justify-center gap-2"><IconButton accion="editar" onClick={() => setEditando(empresa)} title="Editar" /><IconButton accion={empresa.activo ? 'desactivar' : 'activar'} onClick={() => void cambiarEstado(empresa)} title={empresa.activo ? "Desactivar" : "Activar"} /></div></td></tr>)}</tbody></table></div>
    </section>

    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 md:flex-row md:items-center md:justify-between"><div><h3 className="font-bold text-slate-700">Empresa asignada por sede</h3><p className="text-xs text-slate-500">Cada sede pertenece a una empresa y tiene su propio teléfono y correo, que se muestran en sus comprobantes.</p></div><input value={buscar} onChange={(event) => setBuscar(event.target.value)} placeholder="Buscar sede, empresa, teléfono o correo" aria-label="Buscar sede, empresa, teléfono o correo" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm md:max-w-md" /></div>
      <div className="max-h-[42vh] overflow-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="sticky top-0 z-10 bg-white text-xs capitalize text-slate-500">
            <tr>
              <th className="px-3 py-3">Código</th>
              <th className="px-3 py-3">Sede</th>
              <th className="px-3 py-3">Empresa asignada</th>
              <th className="px-3 py-3">Teléfono corporativo</th>
              <th className="px-3 py-3">Correo corporativo</th>
              <th className="px-3 py-3 text-center">Estado sede</th>
              <th className="px-3 py-3 text-center">Contacto</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sedesFiltradas.map((sede) => {
              const original = contactoDe(sede);
              const contacto = borradores[sede.key] || original;
              const modificado = contacto.telefono.trim() !== original.telefono || contacto.correo.trim() !== original.correo;
              const errores = modificado ? validarContactoSede(contacto) : {};
              const guardando = guardandoSede === sede.key;
              const aviso = avisoSede?.key === sede.key ? avisoSede : null;
              const claseCampo = (invalido?: string) => `w-full rounded-lg border bg-white p-2 ${invalido ? 'border-red-400' : modificado ? 'border-amber-400' : 'border-slate-300'}`;
              return (
                <tr key={sede.key} className="align-top hover:bg-slate-50">
                  <td className="px-3 py-3 font-mono">{sede.key}</td>
                  <td className="px-3 py-3 font-semibold">{sede.nombre}</td>
                  <td className="px-3 py-2">
                    <select value={sede.empresa_key} onChange={(event) => void asignar(sede, event.target.value)} aria-label={`Empresa de ${sede.nombre}`} className="w-full min-w-56 rounded-lg border border-slate-300 bg-white p-2">
                      <option value={sede.empresa_key}>{sede.empresa_nombre}</option>
                      {empresas.filter((empresa) => empresa.activo && empresa.key !== sede.empresa_key).map((empresa) => <option key={empresa.key} value={empresa.key}>{empresa.nombre}</option>)}
                    </select>
                  </td>
                  <td className="min-w-36 px-3 py-2">
                    <input type="tel" maxLength={100} value={contacto.telefono} disabled={guardando} onChange={(event) => editarContacto(sede, { telefono: event.target.value })} aria-label={`Teléfono de ${sede.nombre}`} aria-invalid={Boolean(errores.telefono)} placeholder="Sin teléfono" className={claseCampo(errores.telefono)} />
                    {errores.telefono && <p className="mt-1 text-xs font-semibold text-red-600">{errores.telefono}</p>}
                  </td>
                  <td className="min-w-60 px-3 py-2">
                    <input type="email" maxLength={150} value={contacto.correo} disabled={guardando} onChange={(event) => editarContacto(sede, { correo: event.target.value })} aria-label={`Correo de ${sede.nombre}`} aria-invalid={Boolean(errores.correo)} placeholder="Sin correo" className={claseCampo(errores.correo)} />
                    {errores.correo && <p className="mt-1 text-xs font-semibold text-red-600">{errores.correo}</p>}
                    {aviso && <p role="status" className={`mt-1 text-xs font-semibold ${aviso.tipo === 'ok' ? 'text-green-700' : 'text-red-600'}`}>{aviso.texto}</p>}
                  </td>
                  <td className="px-3 py-3 text-center"><StatusBadge tono={sede.activo ? 'exito' : 'error'}>{sede.activo ? 'ACTIVA' : 'INACTIVA'}</StatusBadge></td>
                  <td className="px-3 py-2">
                    <div className="flex justify-center gap-2">
                      <IconButton accion="guardar" disabled={!modificado || guardando || Object.keys(errores).length > 0} onClick={() => void guardarContacto(sede, contacto)} title="Guardar contacto" aria-label={`Guardar contacto de ${sede.nombre}`} />
                      <button type="button" disabled={!modificado || guardando} onClick={() => descartarContacto(sede.key)} title="Descartar cambios" aria-label={`Descartar cambios de ${sede.nombre}`} className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-slate-600 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"><Undo2 size={18} /></button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {sedesFiltradas.length === 0 && <tr><td colSpan={7} className="px-3 py-8 text-center text-slate-400">No se encontraron sedes.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>

    {editando && <EmpresaModal empresa={editando} onClose={() => setEditando(null)} onSaved={async () => { setEditando(null); await cargar(); }} />}
    {creando && <NuevaEmpresaModal onClose={() => setCreando(false)} onSaved={async () => { setCreando(false); await cargar(); }} />}
  </div>;
}

function NuevaEmpresaModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => Promise<void> }) {
  const [form, setForm] = useState({ key: '', nombre: '', ruc: '', direccion: '', telefono: '', cuenta_banco_nacion: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const guardar = async (event: React.FormEvent) => {
    event.preventDefault();
    try { setSaving(true); setError(''); await faregasConfigApi.crearEmpresa(form); await onSaved(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Error al crear empresa'); }
    finally { setSaving(false); }
  };
  return <div className="fg-modal fixed inset-0 z-50"><div className="fg-modal-panel fg-modal-panel--relleno max-w-2xl"><div className="fg-modal-cabecera"><div><h3>Nueva Empresa</h3><p>La empresa será propia de FAREGAS y se creará activa.</p></div></div><form onSubmit={guardar} className="space-y-4"><div className="grid gap-4 md:grid-cols-2"><div><label className="mb-1 block text-xs font-bold text-slate-500">Código</label><input required maxLength={30} value={form.key} onChange={(event) => setForm({ ...form, key: event.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '') })} className="w-full rounded-lg border border-slate-300 p-2.5 font-mono font-bold" placeholder="EMPRESA_NUEVA" /></div><div><label className="mb-1 block text-xs font-bold text-slate-500">RUC</label><div className="flex gap-2"><input inputMode="numeric" maxLength={11} value={form.ruc} onChange={(event) => setForm({ ...form, ruc: event.target.value.replace(/\D/g, '') })} className="min-w-0 flex-1 rounded-lg border border-slate-300 p-2.5 font-mono" /><BotonConsultaDocumento soloConsulta tipoDocumento="RUC" numero={form.ruc} actual={{ nombreRazonSocial: form.nombre, direccion: form.direccion }} disabled={saving} onDatos={(datos) => setForm((previo) => ({ ...previo, nombre: datos.nombreRazonSocial, direccion: datos.direccion || previo.direccion }))} /></div></div></div><div><label className="mb-1 block text-xs font-bold text-slate-500">Razón social</label><input required value={form.nombre} onChange={(event) => setForm({ ...form, nombre: event.target.value })} className="w-full rounded-lg border border-slate-300 p-2.5" /></div><div><label className="mb-1 block text-xs font-bold text-slate-500">Dirección</label><input value={form.direccion} onChange={(event) => setForm({ ...form, direccion: event.target.value })} className="w-full rounded-lg border border-slate-300 p-2.5" /></div><div className="grid gap-4 md:grid-cols-2"><div><label className="mb-1 block text-xs font-bold text-slate-500">Teléfono</label><input value={form.telefono} onChange={(event) => setForm({ ...form, telefono: event.target.value })} className="w-full rounded-lg border border-slate-300 p-2.5" /></div><div><label className="mb-1 block text-xs font-bold text-slate-500">Cuenta Banco de la Nación</label><input value={form.cuenta_banco_nacion} onChange={(event) => setForm({ ...form, cuenta_banco_nacion: event.target.value })} className="w-full rounded-lg border border-slate-300 p-2.5 font-mono" /></div></div>{error && <div className="rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</div>}<div className="fg-modal-pie"><button type="button" disabled={saving} onClick={onClose} className="rounded-lg px-5 py-2 font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button><button disabled={saving} className="rounded-lg bg-fg-azul px-5 py-2 font-bold text-white disabled:opacity-50">{saving ? 'Creando...' : 'Crear Empresa'}</button></div></form></div></div>;
}

function EmpresaModal({ empresa, onClose, onSaved }: { empresa: EmpresaFaregas; onClose: () => void; onSaved: () => Promise<void> }) {
  const [form, setForm] = useState({ nombre: empresa.nombre, ruc: empresa.ruc || '', direccion: empresa.direccion || '', telefono: empresa.telefono || '', cuenta_banco_nacion: empresa.cuenta_banco_nacion || '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const guardar = async (event: React.FormEvent) => {
    event.preventDefault();
    try { setSaving(true); setError(''); await faregasConfigApi.editarEmpresa(empresa.key, form); await onSaved(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Error al editar empresa'); }
    finally { setSaving(false); }
  };
  return <div className="fg-modal fixed inset-0 z-50"><div className="fg-modal-panel fg-modal-panel--relleno max-w-2xl"><div className="fg-modal-cabecera"><div><h3>Editar Empresa</h3><p>Código inmutable: <span className="font-mono font-bold">{empresa.key}</span></p></div></div><form onSubmit={guardar} className="space-y-4"><div><label className="mb-1 block text-xs font-bold text-slate-500">Razón social</label><input required value={form.nombre} onChange={(event) => setForm({ ...form, nombre: event.target.value })} className="w-full rounded-lg border border-slate-300 p-2.5" /></div><div className="grid gap-4 md:grid-cols-2"><div><label className="mb-1 block text-xs font-bold text-slate-500">RUC</label><div className="flex gap-2"><input inputMode="numeric" maxLength={11} value={form.ruc} onChange={(event) => setForm({ ...form, ruc: event.target.value.replace(/\D/g, '') })} className="min-w-0 flex-1 rounded-lg border border-slate-300 p-2.5 font-mono" /><BotonConsultaDocumento soloConsulta tipoDocumento="RUC" numero={form.ruc} actual={{ nombreRazonSocial: form.nombre, direccion: form.direccion }} disabled={saving} onDatos={(datos) => setForm((previo) => ({ ...previo, nombre: datos.nombreRazonSocial, direccion: datos.direccion || previo.direccion }))} /></div></div><div><label className="mb-1 block text-xs font-bold text-slate-500">Teléfono</label><input value={form.telefono} onChange={(event) => setForm({ ...form, telefono: event.target.value })} className="w-full rounded-lg border border-slate-300 p-2.5" /></div></div><div><label className="mb-1 block text-xs font-bold text-slate-500">Dirección</label><input value={form.direccion} onChange={(event) => setForm({ ...form, direccion: event.target.value })} className="w-full rounded-lg border border-slate-300 p-2.5" /></div><div><label className="mb-1 block text-xs font-bold text-slate-500">Cuenta Banco de la Nación</label><input value={form.cuenta_banco_nacion} onChange={(event) => setForm({ ...form, cuenta_banco_nacion: event.target.value })} className="w-full rounded-lg border border-slate-300 p-2.5 font-mono" /></div>{error && <div className="rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</div>}<div className="fg-modal-pie"><button type="button" disabled={saving} onClick={onClose} className="rounded-lg px-5 py-2 font-semibold text-slate-600 hover:bg-slate-100">Cancelar</button><button disabled={saving} className="rounded-lg bg-fg-azul px-5 py-2 font-bold text-white disabled:opacity-50">{saving ? 'Guardando...' : 'Guardar Empresa'}</button></div></form></div></div>;
}
