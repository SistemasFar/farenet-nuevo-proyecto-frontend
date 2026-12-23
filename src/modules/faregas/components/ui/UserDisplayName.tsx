import { useNombreUsuario } from '../../utils/nombres-usuario';

/** Muestra a la persona detrás de un login. */
export function UserDisplayName({ usuario, vacio = '-' }: { usuario?: string | null; vacio?: string }) {
  return <>{useNombreUsuario()(usuario, vacio)}</>;
}
