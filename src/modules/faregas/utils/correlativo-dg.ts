import { MIXTO } from '../services/faregas-correlativos-sede.api';

/** Nombres con los que se muestran los correlativos en toda la aplicación. Son solo etiquetas: el código que se guarda es la clave. */
export const NOMBRES_DG: Record<string, string> = { 22: 'DG-22 GNV', 39: 'DG-39 Conformidad', 41: 'DG-41 GLP' };

export const nombreCorrelativo = (serie: string) => (serie === MIXTO ? 'Mixto histórico' : NOMBRES_DG[serie] ?? `DG-${serie}`);
