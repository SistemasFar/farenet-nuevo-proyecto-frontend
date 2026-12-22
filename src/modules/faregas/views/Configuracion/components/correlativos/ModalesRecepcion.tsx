import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import Swal from 'sweetalert2';
import { faregasCorrelativosSedeApi as api, MIXTO, type CatalogoCorrelativos, type Recepcion } from '../../../../services/faregas-correlativos-sede.api';
import { Etiqueta, Modal } from './comun';
import { botonIcono, botonSecundario, campo, hoy, mensajeError, nombreSerie } from './utilidades';

interface Cierre { onCerrar: () => void; onListo: () => void }

/** Solo los tipos activos con numeración definida en el catálogo pueden recibir rangos. */
const conNumeracion = (catalogo: CatalogoCorrelativos) => catalogo.tipos.filter((t) => t.activo && t.ancho);

export function ModalEdicion({ rango, onCerrar, onListo }: Cierre & { rango: Recepcion }) {
  const mixto = rango.serie === MIXTO;
  const consumido = rango.numeroActual >= rango.rangoInicio;
  const [form, setForm] = useState({
    desde: String(rango.rangoInicio), hasta: String(rango.rangoFin), fecha: rango.fechaRecepcion?.slice(0, 10) || '', observacion: rango.observacion || '',
  });
  const [guardando, setGuardando] = useState(false);
  const cambiar = (clave: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [clave]: e.target.value });
  const guardar = async () => {
    setGuardando(true);
    try {
      await api.editar(rango.id, mixto
        ? { rangoInicio: Number(form.desde), rangoFin: Number(form.hasta), observacion: form.observacion }
        : { fechaRecepcion: form.fecha, observacion: form.observacion });
      onListo();
    } catch (error) {
      setGuardando(false);
      await Swal.fire('No se pudo guardar', mensajeError(error), 'error');
    }
  };
  return (
    <Modal titulo="Editar recepción" guardando={guardando} textoGuardar="Guardar cambios" onCerrar={onCerrar} onGuardar={() => { void guardar(); }}>
      <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
        {mixto
          ? 'Un rango mixto solo puede reducirse, sin tocar los números ya entregados. No se puede ampliar.'
          : 'Los números, las hojas y los stickers no se editan. Si la recepción está mal y no tiene uso, elimínala: el material vuelve al Almacén central y se recibe de nuevo.'}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Etiqueta texto="Número inicial"><input type="number" disabled={!mixto || consumido} value={form.desde} onChange={cambiar('desde')} className={campo} /></Etiqueta>
        <Etiqueta texto="Número final"><input type="number" disabled={!mixto} value={form.hasta} onChange={cambiar('hasta')} className={campo} /></Etiqueta>
        {!mixto && <Etiqueta texto="Fecha de recepción"><input type="date" max={hoy()} value={form.fecha} onChange={cambiar('fecha')} className={campo} /></Etiqueta>}
      </div>
      <Etiqueta texto="Observaciones"><textarea rows={2} value={form.observacion} onChange={cambiar('observacion')} className={campo} /></Etiqueta>
    </Modal>
  );
}

const TRAMO_VACIO = { tipoCertificado: '', rangoInicio: '', rangoFin: '' };

export function ModalRegularizar({ catalogo, rango, onCerrar, onListo }: Cierre & { catalogo: CatalogoCorrelativos; rango: Recepcion }) {
  const [tramos, setTramos] = useState([{ ...TRAMO_VACIO, rangoInicio: String(rango.numeroActual + 1), rangoFin: String(rango.rangoFin) }]);
  const [datos, setDatos] = useState({ motivo: '', fechaRecepcion: hoy(), responsable: '', documento: '' });
  const [guardando, setGuardando] = useState(false);
  const cambiar = (i: number, clave: keyof typeof TRAMO_VACIO, valor: string) =>
    setTramos(tramos.map((t, j) => (j === i ? { ...t, [clave]: valor } : t)));
  const guardar = async () => {
    if (!datos.motivo.trim() || !datos.responsable.trim() || tramos.some((t) => !t.tipoCertificado || !t.rangoInicio || !t.rangoFin)) {
      await Swal.fire('Faltan datos', 'Completa el tipo y los números de cada tramo, el responsable y el motivo.', 'warning');
      return;
    }
    const ok = await Swal.fire({
      title: 'Regularizar el rango mixto', icon: 'warning', showCancelButton: true, confirmButtonText: 'Regularizar', cancelButtonText: 'Cancelar',
      confirmButtonColor: '#052A79', reverseButtons: true, focusCancel: true,
      text: 'El rango mixto quedará cerrado y la sede ya no podrá volver al modo anterior. Los números que no incluyas en un tramo dejarán de usarse.',
    });
    if (!ok.isConfirmed) return;
    setGuardando(true);
    try {
      await api.regularizar(rango.id, {
        ...datos,
        tramos: tramos.map((t) => ({ tipoCertificado: t.tipoCertificado, rangoInicio: Number(t.rangoInicio), rangoFin: Number(t.rangoFin) })),
      });
      onListo();
    } catch (error) {
      setGuardando(false);
      await Swal.fire('No se pudo regularizar', mensajeError(error), 'error');
    }
  };
  return (
    <Modal titulo="Regularizar rango mixto" guardando={guardando} textoGuardar="Regularizar" onCerrar={onCerrar} onGuardar={() => { void guardar(); }}>
      <p className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900">
        Asigna los números que aún no se entregaron ({rango.numeroActual + 1} al {rango.rangoFin}) al tipo que indique el documento físico.
        Los certificados ya emitidos no cambian. Las hojas y los stickers se reciben aparte, desde el Almacén central.
      </p>
      {tramos.map((t, i) => (
        <div key={i} className="grid grid-cols-[2fr_1fr_1fr_auto] items-end gap-2">
          <Etiqueta texto="Tipo de certificado">
            <select value={t.tipoCertificado} onChange={(e) => cambiar(i, 'tipoCertificado', e.target.value)} className={campo}>
              <option value="">Selecciona</option>
              {conNumeracion(catalogo).map((x) => <option key={x.clave} value={x.clave}>{nombreSerie(x.codigo, x.nombre)}</option>)}
            </select>
          </Etiqueta>
          <Etiqueta texto="Desde"><input type="number" value={t.rangoInicio} onChange={(e) => cambiar(i, 'rangoInicio', e.target.value)} className={campo} /></Etiqueta>
          <Etiqueta texto="Hasta"><input type="number" value={t.rangoFin} onChange={(e) => cambiar(i, 'rangoFin', e.target.value)} className={campo} /></Etiqueta>
          <button type="button" aria-label="Quitar tramo" disabled={tramos.length === 1} onClick={() => setTramos(tramos.filter((_, j) => j !== i))} className={`${botonIcono} mb-1 disabled:opacity-40`}><Trash2 size={16} /></button>
        </div>
      ))}
      <button type="button" onClick={() => setTramos([...tramos, TRAMO_VACIO])} className={botonSecundario}><Plus size={16} /> Agregar tramo</button>
      <div className="grid gap-4 sm:grid-cols-2">
        <Etiqueta texto="Fecha de recepción"><input type="date" max={hoy()} value={datos.fechaRecepcion} onChange={(e) => setDatos({ ...datos, fechaRecepcion: e.target.value })} className={campo} /></Etiqueta>
        <Etiqueta texto="Responsable"><input value={datos.responsable} onChange={(e) => setDatos({ ...datos, responsable: e.target.value })} className={campo} /></Etiqueta>
      </div>
      <Etiqueta texto="Documento"><input value={datos.documento} onChange={(e) => setDatos({ ...datos, documento: e.target.value })} className={campo} /></Etiqueta>
      <Etiqueta texto="Motivo y evidencia"><textarea rows={2} value={datos.motivo} onChange={(e) => setDatos({ ...datos, motivo: e.target.value })} className={campo} /></Etiqueta>
    </Modal>
  );
}
