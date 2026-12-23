import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, MapPin, Search } from 'lucide-react';
import type { PlantaAsignada } from '@/types/auth';

const normalizar = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Lista de sedes con buscador. Solo muestra las sedes recibidas: qué sedes tiene cada persona lo decide el backend. */
export function ListaSedes({ sedes, seleccionada, onElegir, conBuscador = sedes.length > 5, enfocar = false, disabled = false }: {
  sedes: PlantaAsignada[]; seleccionada: string; onElegir: (key: string) => void; conBuscador?: boolean; enfocar?: boolean; disabled?: boolean;
}) {
  const id = useId();
  const [texto, setTexto] = useState('');
  const [marcada, setMarcada] = useState(() => Math.max(0, sedes.findIndex((s) => s.key === seleccionada)));
  const controlRef = useRef<HTMLElement | null>(null);
  const listaRef = useRef<HTMLUListElement>(null);
  const visibles = useMemo(() => sedes.filter((s) => normalizar(s.nombre).includes(normalizar(texto.trim()))), [sedes, texto]);
  const actual = Math.min(marcada, visibles.length - 1);

  useEffect(() => { if (enfocar) controlRef.current?.focus(); }, [enfocar]);
  useEffect(() => { (listaRef.current?.children[actual] as HTMLElement | undefined)?.scrollIntoView?.({ block: 'nearest' }); }, [actual]);

  const alPulsar = (e: React.KeyboardEvent) => {
    const destino = { ArrowDown: actual + 1, ArrowUp: actual - 1, Home: 0, End: visibles.length - 1 }[e.key];
    if (destino !== undefined && !(conBuscador && texto && (e.key === 'Home' || e.key === 'End'))) {
      e.preventDefault();
      setMarcada(Math.max(0, Math.min(visibles.length - 1, destino)));
    } else if ((e.key === 'Enter' || (e.key === ' ' && !conBuscador)) && visibles[actual] && !disabled) {
      e.preventDefault();
      onElegir(visibles[actual].key);
    }
  };

  const activo = actual >= 0 ? `${id}-${visibles[actual].key}` : undefined;
  return (
    <div className="fg-sedes">
      {conBuscador && (
        <div className="fg-buscador">
          <Search aria-hidden="true" size={18} />
          <input ref={(el) => { controlRef.current = el; }} type="text" role="combobox" aria-expanded="true" aria-controls={`${id}-lista`} aria-activedescendant={activo}
            aria-label="Buscar sede" placeholder="Buscar sede" autoComplete="off" value={texto} disabled={disabled}
            onChange={(e) => { setTexto(e.target.value); setMarcada(0); }} onKeyDown={alPulsar} />
        </div>
      )}
      <ul ref={(el) => { listaRef.current = el; if (!conBuscador) controlRef.current = el; }} id={`${id}-lista`} role="listbox" aria-label="Sedes"
        tabIndex={conBuscador ? -1 : 0} aria-activedescendant={conBuscador ? undefined : activo} onKeyDown={conBuscador ? undefined : alPulsar} className="fg-sedes-lista">
        {visibles.map((sede, i) => (
          <li key={sede.key} id={`${id}-${sede.key}`} role="option" aria-selected={sede.key === seleccionada} aria-disabled={disabled || undefined} data-marcada={i === actual}
            onMouseDown={(e) => e.preventDefault()} onClick={() => { if (!disabled) { setMarcada(i); onElegir(sede.key); } }} className="fg-sede">
            <MapPin aria-hidden="true" size={18} className="shrink-0" />
            <span className="min-w-0 flex-1 truncate">{sede.nombre}</span>
            {sede.key === seleccionada && <Check aria-hidden="true" size={18} strokeWidth={2.75} className="shrink-0" />}
          </li>
        ))}
      </ul>
      {!visibles.length && <p role="status" className="px-3 py-4 text-center text-sm">No hay sedes con ese nombre.</p>}
    </div>
  );
}
