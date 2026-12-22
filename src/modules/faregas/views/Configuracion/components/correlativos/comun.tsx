import type { ReactNode } from 'react';
import { MIXTO, type CatalogoCorrelativos, type FiltrosCorrelativos } from '../../../../services/faregas-correlativos-sede.api';
import { botonPeligro, botonPrimario, botonSecundario, campo, nombreSerie } from './utilidades';

export function Etiqueta({ texto, children }: { texto: string; children: ReactNode }) {
  return <label className="block"><span className="mb-1 block text-xs font-bold text-slate-500">{texto}</span>{children}</label>;
}

export function FiltroTipo({ catalogo, valor, onChange }: { catalogo: CatalogoCorrelativos; valor?: string; onChange: (v: string) => void }) {
  return (
    <Etiqueta texto="Tipo de certificado">
      <select value={valor || ''} onChange={(e) => onChange(e.target.value)} className={campo}>
        <option value="">Todos</option>
        {catalogo.tipos.map((t) => <option key={t.clave} value={t.codigo}>{nombreSerie(t.codigo, t.nombre)}</option>)}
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

export function Tabla({ columnas, cargando, error, vacio, filas, children }: {
  columnas: string[]; cargando: boolean; error: string; vacio: string; filas: number; children: ReactNode;
}) {
  const aviso = error || (cargando && !filas ? 'Cargando...' : !filas ? vacio : '');
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
          <tr>{columnas.map((c) => <th key={c} className="whitespace-nowrap p-3 font-bold">{c}</th>)}</tr>
        </thead>
        <tbody>
          {aviso
            ? <tr><td colSpan={columnas.length} role={error ? 'alert' : undefined} className={`p-8 text-center ${error ? 'text-red-600' : 'text-slate-500'}`}>{aviso}</td></tr>
            : children}
        </tbody>
      </table>
    </div>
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

export function Modal({ titulo, guardando, textoGuardar, onCerrar, onGuardar, children, peligro = false, soloLectura = false, bloqueado = false }: {
  peligro?: boolean; soloLectura?: boolean; bloqueado?: boolean; titulo: string; guardando: boolean; textoGuardar: string; onCerrar: () => void; onGuardar: () => void; children: ReactNode;
}) {
  return (
    <div className="fg-modal fixed inset-0 z-50">
      <form role="dialog" aria-label={titulo} noValidate onSubmit={(e) => { e.preventDefault(); onGuardar(); }}
        className="fg-modal-panel max-w-xl">
        <div className="fg-modal-cabecera">
          <h2 className="text-xl font-bold text-slate-800">{titulo}</h2>
          <button type="button" aria-label="Cerrar" disabled={guardando} onClick={onCerrar} className="text-xl font-bold text-slate-400 hover:text-slate-600">&times;</button>
        </div>
        <div className="fg-modal-cuerpo space-y-4">{children}</div>
        <div className="fg-modal-pie">
          <button type="button" disabled={guardando} onClick={onCerrar} className="rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50">{soloLectura ? 'Volver' : 'Cancelar'}</button>
          {!soloLectura && <button type="submit" disabled={guardando || bloqueado} className={peligro ? botonPeligro : botonPrimario}>{guardando ? 'Guardando...' : textoGuardar}</button>}
        </div>
      </form>
    </div>
  );
}
