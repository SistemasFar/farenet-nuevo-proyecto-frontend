import { useState } from 'react';
import { esPermisoSensible } from './permisosSensibles';
import { TITULOS_SECCION, type TipoSeccionPermisos } from './estructuraPermisosPerfil';

export interface SedePerfil {
  key: string;
  nombre: string;
  activo: boolean;
  asignablePerfil?: boolean;
}

export interface OpcionPermiso {
  clave: string;
  nombre: string;
  ayuda?: string;
  padre?: { clave: string; nombre: string };
  /** Submódulos que ya conceden esta función en el backend (solo informativo). */
  incluidoPor?: string[];
}

const busqueda = (texto: string) => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
const botonSecundario = 'rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-[#052a79] hover:bg-slate-50 disabled:opacity-45';

export function EditorSedesPerfil({ sedes, seleccion, sistemas, onCambiar }: {
  sedes: SedePerfil[];
  seleccion: string[];
  sistemas: boolean;
  onCambiar: (sedes: string[]) => void;
}) {
  const [filtro, setFiltro] = useState('');
  const [inactivas, mostrarInactivas] = useState(false);
  const autorizadas = new Set(sedes.filter((s) => s.activo && s.asignablePerfil).map((s) => s.key));
  const visibles = sedes.filter((s) => (inactivas || s.activo) && busqueda(s.nombre).includes(busqueda(filtro)));

  return (
    <section className="space-y-2 rounded-xl border border-slate-200 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-800">Sedes disponibles</h3>
        <span aria-live="polite" className="text-xs text-slate-600">
          {sistemas ? 'Acceso global' : `${seleccion.length} seleccionadas`}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input aria-label="Buscar sedes" placeholder="Buscar sedes" value={filtro} onChange={(e) => setFiltro(e.target.value)}
          className="min-w-36 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <button type="button" className={botonSecundario} disabled={sistemas || !autorizadas.size}
          onClick={() => onCambiar([...new Set([...seleccion, ...autorizadas])])}>Seleccionar todas</button>
        <button type="button" className={botonSecundario} disabled={sistemas || !seleccion.some((key) => autorizadas.has(key))}
          onClick={() => onCambiar(seleccion.filter((key) => !autorizadas.has(key)))}>Deseleccionar todas</button>
      </div>
      <label className="flex items-center gap-2 text-xs text-slate-600">
        <input type="checkbox" checked={inactivas} onChange={(e) => mostrarInactivas(e.target.checked)} />
        Mostrar sedes inactivas
      </label>
      {!visibles.length && <p className="text-sm text-slate-500">No hay sedes que coincidan.</p>}
      <div className="grid max-h-40 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
        {visibles.map((sede) => {
          const marcada = seleccion.includes(sede.key);
          return (
            <label key={sede.key} className="flex items-center gap-2 rounded-lg bg-slate-50 px-2 py-1.5 text-sm">
              <input type="checkbox" disabled={sistemas || !autorizadas.has(sede.key)} checked={sistemas || marcada}
                onChange={() => onCambiar(marcada ? seleccion.filter((key) => key !== sede.key) : [...seleccion, sede.key])} />
              <span>{sede.nombre} {!sede.activo && <small className="text-slate-600">(Inactiva)</small>}</span>
            </label>
          );
        })}
      </div>
    </section>
  );
}

export interface ModuloPermisos {
  id: string;
  nombre: string;
  /** Permiso real que abre el módulo: su casilla va en el título del acordeón. */
  acceso?: OpcionPermiso & { ayudaAcceso?: string };
  secciones: { tipo: TipoSeccionPermisos; opciones: OpcionPermiso[] }[];
}

/** Azul corporativo: módulos y submódulos. Dorado corporativo: funcionalidades individuales. */
const CASILLA_ACCESO = 'accent-[#052a79]';
const CASILLA_FUNCION = 'accent-[#f59e0b]';

function FilaPermiso({ permiso, marcados, alcance, nombres, onCambiar, sangria, submodulo }: {
  permiso: OpcionPermiso;
  marcados: ReadonlySet<string>;
  alcance: ReadonlySet<string>;
  nombres: ReadonlyMap<string, string>;
  onCambiar: (clave: string) => void;
  sangria?: boolean;
  submodulo?: boolean;
}) {
  const activo = marcados.has(permiso.clave);
  const sensible = esPermisoSensible(permiso.clave);
  const requierePadre = permiso.padre && !marcados.has(permiso.padre.clave);
  const bloqueado = !activo && (!alcance.has(permiso.clave) || Boolean(requierePadre));
  const incluidoPor = !activo ? (permiso.incluidoPor || []).filter((clave) => marcados.has(clave)) : [];
  const estado = !activo && !alcance.has(permiso.clave) ? 'Fuera de su alcance de asignación'
    : requierePadre ? `Requiere ${permiso.padre?.nombre}`
      : incluidoPor.length ? `Ya incluido con ${incluidoPor.map((clave) => nombres.get(clave) || clave).join(' y ')}` : '';
  return (
    <label title={[permiso.ayuda, estado].filter(Boolean).join(' · ') || undefined}
      className={`flex items-start gap-2 rounded-md px-2 py-1 text-[13px] leading-snug hover:bg-slate-50 ${sangria ? 'ml-5 border-l-2 border-slate-200 pl-3' : ''} ${bloqueado ? 'text-slate-400' : 'text-slate-800'}`}>
      <input type="checkbox" className={`mt-0.5 h-4 w-4 shrink-0 ${submodulo ? CASILLA_ACCESO : CASILLA_FUNCION}`} checked={activo} disabled={bloqueado}
        onChange={() => onCambiar(permiso.clave)} />
      <span className="min-w-0">
        <span className="font-medium">{permiso.nombre}</span>
        {sensible && <span className="ml-1.5 rounded bg-red-50 px-1 py-px text-[10px] font-bold uppercase text-red-700">Sensible</span>}
        {estado && <small className="block text-[11px] text-slate-500">{estado}</small>}
        {permiso.ayuda && <span className="sr-only">. {permiso.ayuda}</span>}
      </span>
    </label>
  );
}

export function EditorPermisosPerfil({ modulos, seleccion, alcance, onCambiar }: {
  modulos: ModuloPermisos[];
  seleccion: string[];
  alcance: ReadonlySet<string>;
  onCambiar: (clave: string) => void;
}) {
  const [filtro, setFiltro] = useState('');
  const [abiertos, setAbiertos] = useState<string[]>([]);
  const termino = busqueda(filtro);
  const marcados = new Set(seleccion);
  const nombres = new Map<string, string>();
  modulos.forEach((m) => {
    if (m.acceso) nombres.set(m.acceso.clave, m.nombre);
    m.secciones.forEach((s) => s.opciones.forEach((p) => nombres.set(p.clave, p.nombre)));
  });
  const coincide = (modulo: ModuloPermisos, p: OpcionPermiso) =>
    !termino || busqueda(`${modulo.nombre} ${p.nombre} ${p.clave} ${p.ayuda || ''}`).includes(termino);
  const visibles = modulos.map((modulo) => ({
    ...modulo,
    seccionesVisibles: modulo.secciones.map((s) => ({ ...s, opciones: s.opciones.filter((p) => coincide(modulo, p)) }))
      .filter((s) => s.opciones.length),
    total: [modulo.acceso, ...modulo.secciones.flatMap((s) => s.opciones)].filter(Boolean) as OpcionPermiso[],
  })).filter((m) => m.seccionesVisibles.length || (m.acceso && coincide(m, m.acceso)));

  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-800">Permisos por módulo</h3>
        <span className="text-xs text-slate-600" aria-live="polite">{seleccion.length} habilitados</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input aria-label="Buscar permisos" placeholder="Buscar permisos" value={filtro} onChange={(e) => {
          const texto = e.target.value;
          setFiltro(texto);
          setAbiertos(texto.trim() ? modulos.map(({ id }) => id) : []);
        }} className="min-w-36 flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
        <button type="button" className={botonSecundario} onClick={() => setAbiertos(visibles.map(({ id }) => id))}>Expandir todos</button>
        <button type="button" className={botonSecundario} onClick={() => setAbiertos([])}>Contraer todos</button>
      </div>
      {!visibles.length && <p className="text-sm text-slate-500">No hay permisos que coincidan.</p>}
      <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200">
        {visibles.map((modulo) => {
          const abierto = abiertos.includes(modulo.id);
          const id = `permisos-${modulo.id}`;
          const habilitados = modulo.total.filter((p) => marcados.has(p.clave)).length;
          const acceso = modulo.acceso;
          const accesoActivo = Boolean(acceso && marcados.has(acceso.clave));
          const accesoBloqueado = Boolean(acceso && !accesoActivo && !alcance.has(acceso.clave));
          return (
            <section key={modulo.id} aria-label={modulo.nombre} data-modulo={modulo.id}>
              <div className={`flex items-center gap-2 px-3 py-2 ${abierto ? 'bg-[#f4f9ff]' : 'bg-white'}`}>
                {acceso ? (
                  <input type="checkbox" className={`h-4 w-4 shrink-0 ${CASILLA_ACCESO}`} checked={accesoActivo} disabled={accesoBloqueado}
                    aria-label={`Acceso al módulo ${modulo.nombre}`}
                    title={accesoBloqueado ? 'Fuera de su alcance de asignación' : acceso.ayudaAcceso || acceso.ayuda || `Habilita el módulo ${modulo.nombre}`}
                    onChange={() => onCambiar(acceso.clave)} />
                ) : <span className="w-4 shrink-0" aria-hidden="true" />}
                <button type="button" aria-expanded={abierto} aria-controls={id}
                  className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                  onClick={() => setAbiertos(abierto ? abiertos.filter((m) => m !== modulo.id) : [...abiertos, modulo.id])}>
                  <span className="truncate text-sm font-bold text-[#052a79]">{modulo.nombre}</span>
                  <span className="flex shrink-0 items-center gap-2 text-xs text-slate-600">
                    <span className={`rounded-full px-2 py-0.5 font-semibold ${habilitados ? 'bg-[#052a79]/10 text-[#052a79]' : 'bg-slate-100'}`}>
                      {habilitados}/{modulo.total.length}
                    </span>
                    <span aria-hidden="true" className="w-3 text-center font-bold">{abierto ? '−' : '+'}</span>
                  </span>
                </button>
              </div>
              <div id={id} hidden={!abierto} className="space-y-2 border-t border-slate-100 bg-white px-3 py-2">
                {!modulo.seccionesVisibles.length && <p className="text-xs text-slate-500">Este módulo no tiene permisos adicionales.</p>}
                {modulo.seccionesVisibles.map((seccion) => (
                  <div key={seccion.tipo}>
                    <h5 className={`mb-1 text-[11px] font-bold uppercase tracking-wide ${seccion.tipo === 'sensibles' ? 'text-red-700' : 'text-slate-500'}`}>
                      {TITULOS_SECCION[seccion.tipo]}
                    </h5>
                    <div className={`grid gap-x-3 ${seccion.tipo === 'submodulos' ? 'sm:grid-cols-2' : 'sm:grid-cols-2 xl:grid-cols-3'} ${seccion.tipo === 'sensibles' ? 'rounded-md bg-red-50/40 py-1' : ''}`}>
                      {seccion.opciones.map((permiso) => (
                        <FilaPermiso key={permiso.clave} permiso={permiso} marcados={marcados} alcance={alcance} nombres={nombres}
                          onCambiar={onCambiar} submodulo={seccion.tipo === 'submodulos'} sangria={seccion.tipo === 'submodulos' && Boolean(acceso)} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </section>
  );
}

