import { useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { authApi } from '@/services/api';
import { Eye, EyeOff, LoaderCircle, LockKeyhole, LogIn, User } from 'lucide-react';
import { AccesoLayout } from '@/modules/faregas/components/ui/AccesoLayout';
import { Alert } from '@/modules/faregas/components/ui/Alert';
import { Button } from '@/modules/faregas/components/ui/Button';

import type {
  PlantaAsignada,
  UserSession,
  EmpresaAsignada
} from '@/types/auth';

import { useEmpresa } from '@/context/EmpresaContext';

interface LoginViewProps {
  onRequireEmpresa: (
    username: string,
    plantas: PlantaAsignada[],
    empresas: EmpresaAsignada[],
    user?: UserSession,
    permisos?: string[],
    password?: string
  ) => void;
}

export function LoginView({
  onRequireEmpresa
}: LoginViewProps) {
  const location = useLocation();
  const sessionExpired = location.state?.sessionExpired;
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [verClave, setVerClave] = useState(false);
  
  const { limpiarEmpresa } = useEmpresa();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanUsername = username.trim();
    const cleanPassword = password.trim();

    if (!cleanUsername || !cleanPassword) {
      setError('Por favor ingresa tu usuario y contraseña.');
      return;
    }

    setLoading(true);

    try {
      const resp = await authApi.detectarEmpresasAsync(
        cleanUsername,
        cleanPassword
      );

      const empresas = resp.empresasDisponibles || [];

      // Validar si el usuario tiene empresas asignadas
      if (empresas.length === 0) {
        limpiarEmpresa();
        setError('Credenciales inválidas o sin empresas asignadas.');
        return;
      }

      // Mostrar SIEMPRE la pantalla de selección de empresa (el auto-login a FARENET/FAREGAS se hará después)
      onRequireEmpresa(
        cleanUsername,
        [], // plantas vacías temporalmente, se obtendrán al elegir FARENET
        empresas,
        undefined,
        undefined,
        cleanPassword
      );
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Ocurrió un error inesperado.';

      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AccesoLayout titulo="Bienvenido a FAREGAS" subtitulo="Plataforma de certificación vehicular">
      <form onSubmit={handleSubmit} aria-busy={loading} className="space-y-5">
        {sessionExpired && !error && <Alert tipo="aviso">Tu sesión expiró. Vuelve a iniciar sesión.</Alert>}
        {error && <Alert tipo="error">{error}</Alert>}

        <div>
          <label htmlFor="login-username">Usuario</label>
          <div className="fg-campo-icono">
            <User aria-hidden="true" size={20} />
            <input id="login-username" type="text" placeholder="Ingresa tu usuario" value={username} onChange={(e) => setUsername(e.target.value)}
              disabled={loading} autoComplete="username" autoFocus />
          </div>
        </div>

        <div>
          <label htmlFor="login-password">Contraseña</label>
          <div className="fg-campo-icono">
            <LockKeyhole aria-hidden="true" size={20} />
            <input id="login-password" type={verClave ? 'text' : 'password'} placeholder="Ingresa tu contraseña" value={password}
              onChange={(e) => setPassword(e.target.value)} disabled={loading} autoComplete="current-password" />
            <button type="button" onClick={() => setVerClave((v) => !v)} disabled={loading} aria-pressed={verClave}
              aria-label={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'} title={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
              {verClave ? <EyeOff aria-hidden="true" size={20} /> : <Eye aria-hidden="true" size={20} />}
            </button>
          </div>
        </div>

        <Button type="submit" variante="destacado" disabled={loading} className="fg-acceso-boton">
          {loading ? <LoaderCircle aria-hidden="true" size={20} className="animate-spin" /> : <LogIn aria-hidden="true" size={20} />}
          {loading ? 'Iniciando sesión…' : 'Iniciar sesión'}
        </Button>
      </form>
    </AccesoLayout>
  );
}
