import { useEffect } from 'react';

/** Tiempo, en milisegundos, en que se espera a que la lista se vuelva a cargar. */
const ESPERA_RECARGA = 4000;

/**
 * Algunas ventanas recargan la lista de fondo al cerrarse. Mientras se carga, la
 * página se queda sin alto y el navegador la devuelve al inicio. Este hook anota
 * dónde estaba la página al abrir la ventana y la deja en el mismo lugar cuando
 * la lista reaparece, salvo que la persona ya se haya desplazado por su cuenta.
 */
export function useConservarDesplazamiento(idContenedor: string) {
  useEffect(() => {
    const contenedor = document.getElementById(idContenedor);
    if (!contenedor) return;

    let habiaVentana = false;
    let posicion = 0;
    let limite = 0;
    let ruta = '';

    const soltar = () => { limite = 0; };

    const revisar = () => {
      const hayVentana = contenedor.querySelector('.fg-modal, .fg-pantalla') !== null;
      if (hayVentana && !habiaVentana) {
        posicion = contenedor.scrollTop;
        ruta = window.location.pathname;
        limite = 0;
      } else if (!hayVentana && habiaVentana) {
        limite = posicion > 0 ? Date.now() + ESPERA_RECARGA : 0;
      }
      habiaVentana = hayVentana;

      if (!limite || hayVentana) return;
      if (Date.now() > limite || window.location.pathname !== ruta) {
        soltar();
        return;
      }
      const cabe = contenedor.scrollHeight - contenedor.clientHeight >= posicion;
      if (cabe && contenedor.scrollTop < posicion) contenedor.scrollTop = posicion;
    };

    const observador = new MutationObserver(revisar);
    observador.observe(contenedor, { childList: true, subtree: true });

    const gestos = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
    gestos.forEach((gesto) => window.addEventListener(gesto, soltar, { passive: true, capture: true }));

    return () => {
      observador.disconnect();
      gestos.forEach((gesto) => window.removeEventListener(gesto, soltar, { capture: true }));
    };
  }, [idContenedor]);
}
