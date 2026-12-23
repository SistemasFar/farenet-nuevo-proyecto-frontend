import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const ZONA_ICONO = 40;
const DIAS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];
const iso = (d: Date) => `${String(d.getFullYear()).padStart(4, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const deIso = (texto: string) => { const [a, m, d] = texto.split('-').map(Number); return new Date(a, m - 1, d); };
const sumarDias = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
/** Mismo día de otro mes, o el último día si ese mes es más corto. */
const sumarMeses = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate()));
const esFecha = (e: EventTarget | null): e is HTMLInputElement => e instanceof HTMLInputElement && e.type === 'date' && !e.disabled && !e.readOnly;

/** Escribe como lo haría la persona, para que el formulario reciba su `onChange` de siempre. */
const escribir = (campo: HTMLInputElement, valor: string) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(campo, valor);
  campo.dispatchEvent(new Event('input', { bubbles: true }));
  campo.dispatchEvent(new Event('change', { bubbles: true }));
};

/**
 * Calendario de todos los campos de fecha de FAREGAS. Se monta una vez y se abre desde el icono del campo o con Alt + flecha abajo.
 * El campo sigue siendo un `input type="date"`: se puede escribir la fecha y respeta su mínimo y su máximo.
 * En pantallas táctiles se usa el selector del propio teléfono.
 */
export function Calendario() {
  const [campo, setCampo] = useState<HTMLInputElement | null>(null);
  const [dia, setDia] = useState(() => new Date());
  const [lugar, setLugar] = useState({ top: 0, left: 0 });
  const panel = useRef<HTMLDivElement>(null);
  const permitido = useCallback((d: Date) => (!campo?.min || iso(d) >= campo.min) && (!campo?.max || iso(d) <= campo.max), [campo]);
  const elegir = useCallback((valor: string) => { if (campo) { escribir(campo, valor); campo.focus(); } setCampo(null); }, [campo]);

  useEffect(() => {
    const abrir = (el: HTMLInputElement) => { el.focus(); setDia(el.value ? deIso(el.value) : new Date()); setCampo(el); };
    const alPulsar = (e: MouseEvent) => {
      if (panel.current?.contains(e.target as Node)) return;
      const abre = esFecha(e.target) && window.matchMedia('(pointer: fine)').matches && (e.target.closest('.fg-campo-caja') !== null || e.clientX > e.target.getBoundingClientRect().right - ZONA_ICONO);
      if (abre && e.target !== campo) { e.preventDefault(); abrir(e.target as HTMLInputElement); } else setCampo(null);
    };
    const alTeclear = (e: KeyboardEvent) => {
      if (!campo) {
        if (esFecha(e.target) && ((e.altKey && e.key === 'ArrowDown') || e.key === 'F4')) { e.preventDefault(); abrir(e.target); }
        return;
      }
      if (e.key === 'Tab') { setCampo(null); return; }
      const destino = {
        ArrowLeft: () => sumarDias(dia, -1), ArrowRight: () => sumarDias(dia, 1), ArrowUp: () => sumarDias(dia, -7), ArrowDown: () => sumarDias(dia, 7),
        PageUp: () => sumarMeses(dia, -1), PageDown: () => sumarMeses(dia, 1),
      }[e.key];
      if (!destino && e.key !== 'Enter' && e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      if (destino) setDia(destino());
      else if (e.key === 'Escape') setCampo(null);
      else if (permitido(dia)) elegir(iso(dia));
    };
    const cerrar = (e: Event) => { if (!panel.current?.contains(e.target as Node)) setCampo(null); };
    document.addEventListener('mousedown', alPulsar, true);
    window.addEventListener('keydown', alTeclear, true);
    window.addEventListener('scroll', cerrar, true);
    window.addEventListener('resize', cerrar);
    return () => {
      document.removeEventListener('mousedown', alPulsar, true);
      window.removeEventListener('keydown', alTeclear, true);
      window.removeEventListener('scroll', cerrar, true);
      window.removeEventListener('resize', cerrar);
    };
  }, [campo, dia, elegir, permitido]);

  useLayoutEffect(() => {
    if (!campo || !panel.current) return;
    const c = campo.getBoundingClientRect();
    const { offsetHeight: alto, offsetWidth: ancho } = panel.current;
    const abajo = c.bottom + 6 + alto <= window.innerHeight;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLugar({ top: abajo ? c.bottom + 6 : Math.max(8, c.top - alto - 6), left: Math.max(8, Math.min(c.left, window.innerWidth - ancho - 8)) });
  }, [campo]);

  if (!campo) return null;
  const inicio = new Date(dia.getFullYear(), dia.getMonth(), 1);
  const primero = sumarDias(inicio, -((inicio.getDay() + 6) % 7));
  const hoy = new Date();
  return (
    <div ref={panel} role="dialog" aria-label="Elegir fecha" className="fg-calendario" style={lugar} onMouseDown={(e) => e.preventDefault()}>
      <div className="flex items-center justify-between">
        <button type="button" tabIndex={-1} aria-label="Mes anterior" onClick={() => setDia(sumarMeses(dia, -1))}><ChevronLeft aria-hidden="true" size={20} /></button>
        <strong>{dia.toLocaleDateString('es-PE', { month: 'long', year: 'numeric' }).replace(/^./, (l) => l.toUpperCase())}</strong>
        <button type="button" tabIndex={-1} aria-label="Mes siguiente" onClick={() => setDia(sumarMeses(dia, 1))}><ChevronRight aria-hidden="true" size={20} /></button>
      </div>
      <span role="status" className="sr-only">{dia.toLocaleDateString('es-PE', { dateStyle: 'full' })}</span>
      <div className="fg-calendario-dias">
        {DIAS.map((d) => <span key={d} aria-hidden="true">{d}</span>)}
        {Array.from({ length: 42 }, (_, i) => sumarDias(primero, i)).map((d) => (
          <button key={iso(d)} type="button" tabIndex={-1} disabled={!permitido(d)} aria-label={d.toLocaleDateString('es-PE', { dateStyle: 'long' })}
            aria-pressed={iso(d) === campo.value} data-hoy={iso(d) === iso(hoy)} data-marcado={iso(d) === iso(dia)} data-otro-mes={d.getMonth() !== dia.getMonth()}
            onClick={() => elegir(iso(d))}>{d.getDate()}</button>
        ))}
      </div>
      <div className="flex justify-between">
        <button type="button" tabIndex={-1} disabled={campo.required} onClick={() => elegir('')} className="fg-calendario-texto">Borrar</button>
        <button type="button" tabIndex={-1} disabled={!permitido(hoy)} onClick={() => elegir(iso(hoy))} className="fg-calendario-texto">Hoy</button>
      </div>
    </div>
  );
}
