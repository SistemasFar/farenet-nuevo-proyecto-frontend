import { useState } from 'react';
import { ChevronDown, LoaderCircle, MapPin } from 'lucide-react';
import type { PlantaAsignada } from '@/types/auth';
import { ListaSedes } from './ListaSedes';
import { useDesplegable } from './useDesplegable';

/** Sede activa en la cabecera. El cambio lo resuelve `onCambiar`, que conserva las confirmaciones y permisos de siempre. */
export function SelectorSede({ sedes, activa, nombre, onCambiar }: {
  sedes: PlantaAsignada[]; activa: string; nombre: string; onCambiar: (key: string) => Promise<void> | void;
}) {
  const { abierto, setAbierto, ref } = useDesplegable();
  const [cambiando, setCambiando] = useState(false);

  const elegir = async (key: string) => {
    setAbierto(false);
    ref.current?.querySelector<HTMLElement>('[aria-expanded]')?.focus();
    if (key === activa) return;
    setCambiando(true);
    try { await onCambiar(key); } catch (error) { console.error('Error cambiando sede:', error); } finally { setCambiando(false); }
  };

  return (
    <div className="relative min-w-0" ref={ref}>
      <button type="button" onClick={() => setAbierto((v) => !v)} disabled={cambiando} aria-haspopup="listbox" aria-expanded={abierto}
        aria-label={`Sede activa: ${nombre}. Cambiar sede`} className="fg-barra-boton max-w-full gap-2 px-2">
        <MapPin aria-hidden="true" size={24} strokeWidth={1.8} className="shrink-0" />
        <span className="hidden whitespace-nowrap font-normal lg:inline">Sede activa:</span>
        <span className="truncate font-bold">{nombre}</span>
        {cambiando ? <LoaderCircle aria-hidden="true" size={18} className="shrink-0 animate-spin" /> : <ChevronDown aria-hidden="true" size={18} strokeWidth={2.5} className="shrink-0" />}
      </button>
      {cambiando && <span role="status" className="sr-only">Cambiando sede</span>}
      {abierto && (
        <div className="faregas-header-popover fg-panel-sedes absolute right-0 z-50 w-[min(20rem,calc(100vw-1.5rem))]">
          <p className="fg-panel-titulo">Cambiar sede</p>
          <ListaSedes sedes={sedes} seleccionada={activa} onElegir={(key) => void elegir(key)} conBuscador enfocar />
        </div>
      )}
    </div>
  );
}
