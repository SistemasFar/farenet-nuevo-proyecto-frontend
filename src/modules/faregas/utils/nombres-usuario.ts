import { useSyncExternalStore } from 'react';
import { faregasFetch } from '../services/faregas-http-client';

/**
 * Nombre real de cada usuario. Los registros guardan el login; en pantalla y en las exportaciones se muestra
 * a la persona. El nombre viene siempre de su ficha de usuario y nunca se deduce del login.
 */
let nombres = new Map<string, string | null>();
let version = 0;
const oyentes = new Set<() => void>();

const publicar = (nuevos: Map<string, string | null>) => {
  nombres = nuevos;
  version += 1;
  oyentes.forEach((avisar) => avisar());
};

/** Se llama al iniciar la sesión y después de cambiar usuarios. Si falla, se sigue mostrando el login. */
export const cargarNombresUsuario = async (): Promise<void> => {
  try {
    const { data } = await faregasFetch('/usuarios/nombres') as unknown as { data: { username: string; nombre: string | null }[] };
    if (Array.isArray(data)) publicar(new Map(data.map((u) => [u.username, u.nombre])));
  } catch (error) {
    console.error('No se pudieron cargar los nombres de los usuarios:', error);
  }
};

/** Admite también valores que ya son nombres, o responsables automáticos como SISTEMA: se devuelven sin cambios. */
export const nombreUsuario = (usuario?: string | null, vacio = '-'): string => {
  const valor = String(usuario ?? '').trim();
  if (!valor) return vacio;
  if (!nombres.has(valor)) return valor;
  return nombres.get(valor) || `${valor} (sin nombre registrado)`;
};

/** Logins con nombre, para ofrecerlos como opciones en un filtro. */
export const usuariosConNombre = () => [...nombres.keys()]
  .map((username) => ({ username, nombre: nombreUsuario(username) }))
  .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

const suscribir = (avisar: () => void) => {
  oyentes.add(avisar);
  return () => { oyentes.delete(avisar); };
};

/** Igual que `nombreUsuario`, y vuelve a dibujar cuando llegan los nombres. */
export const useNombreUsuario = () => {
  useSyncExternalStore(suscribir, () => version);
  return nombreUsuario;
};
