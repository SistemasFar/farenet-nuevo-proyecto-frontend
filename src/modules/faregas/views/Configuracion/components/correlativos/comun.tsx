import type { ReactNode } from 'react';
import { X, type LucideIcon } from 'lucide-react';
import { MIXTO, type CatalogoCorrelativos, type FiltrosCorrelativos } from '../../../../services/faregas-correlativos-sede.api';
import { botonPeligro, botonPrimario, botonSecundario, campo, nombreSerie } from './utilidades';
import { FormField as Etiqueta } from '../../../../components/ui/FormField';

export { FormField as Etiqueta } from '../../../../components/ui/FormField';
export { DataTable as Tabla } from '../../../../components/ui/DataTable';

export function FiltroTipo({ catalogo, valor, onChange }: { catalogo: CatalogoCorrelativos; valor?: string; onChange: (v: string) => void }) {
  return (
    <Etiqueta texto="Tipo de correlativo">
      <select value={valor || ''} onChange={(e) => onChange(e.target.value)} className={campo}>
        <option value="">Todos</option>
        {catalogo.tipos.map((t) => <option key={t.clave} value={t.codigo}>{nombreSerie(t.codigo)}</option>)}
        <option value={MIXTO}>Mixto histórico</option>
      </select>
    </Etiqueta>
  );
}

export function FiltroFechas({ filtros, cambiar }: { filtros: FiltrosCorrelativos; cambiar: (f: FiltrosCorrelativos) => void }) {
  return (
    <>
      <Etiqueta texto="Desde"><input type="date" value={filtros.desde || ''} onChange={(e) => cambiar({ desde: e.target.value })} className={campo} /></Etiqueta>
      <Etiqueta texto="Hasta"><input type="date" value={filtros.hasta || ''} onChange={(e) => cambiar({ hasta: e.target.value })} className={campo} /></Etiqueta>
    </>
  );
}

export function Paginador({ pagina, limite, total, onChange }: { pagina: number; limite: number; total: number; onChange: (p: number) => void }) {
  if (total <= limite) return null;
  const ultima = Math.ceil(total / limite);
  return (
    <div className="flex items-center justify-end gap-3 text-sm text-slate-600">
      <span>Página {pagina} de {ultima} ({total} registros)</span>
      <button type="button" disabled={pagina <= 1} onClick={() => onChange(pagina - 1)} className={botonSecundario}>Anterior</button>
      <button type="button" disabled={pagina >= ultima} onClick={() => onChange(pagina + 1)} className={botonSecundario}>Siguiente</button>
    </div>
  );
}

/** Ventana de la gestión de correlativos. `icono` y `detalle` completan la cabecera azul. */
export function Modal({ icono: Icono, detalle, ancha = false, titulo, guardando, textoGuardar, onCerrar, onGuardar, children, peligro = false, soloLectura = false, bloqueado = false }: {
  icono?: LucideIcon; detalle?: string; ancha?: boolean; peligro?: boolean; soloLectura?: boolean; bloqueado?: boolean; titulo: string; guardando: boolean; textoGuardar: string; onCerrar: () => void; onGuardar: () => void; children: ReactNode;
}) {
  return (
    <div className="fg-modal fixed inset-0 z-50">
      <form role="dialog" aria-label={titulo} noValidate onSubmit={(e) => { e.preventDefault(); onGuardar(); }}
        className={`fg-modal-panel ${ancha ? 'max-w-2xl' : 'max-w-xl'}`}>
        <div className="fg-modal-cabecera">
          <div className="flex min-w-0 items-center gap-3">
            {Icono && <span className="fg-modal-icono"><Icono aria-hidden="true" size={24} /></span>}
            <div className="min-w-0">
              <h2 className="text-xl font-bold text-slate-800">{titulo}</h2>
              {detalle && <p className="text-sm">{detalle}</p>}
            </div>
          </div>
          <button type="button" aria-label="Cerrar" disabled={guardando} onClick={onCerrar} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"><X aria-hidden="true" size={20} /></button>
        </div>
        <div className="fg-modal-cuerpo space-y-4">{children}</div>
        <div className="fg-modal-pie">
          <button type="button" disabled={guardando} onClick={onCerrar} className={botonSecundario}>{soloLectura ? 'Volver' : 'Cancelar'}</button>
          {!soloLectura && <button type="submit" disabled={guardando || bloqueado} className={peligro ? botonPeligro : botonPrimario}>{guardando ? 'Guardando...' : textoGuardar}</button>}
        </div>
      </form>
    </div>
  );
}
