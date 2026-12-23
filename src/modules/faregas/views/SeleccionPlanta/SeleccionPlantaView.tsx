import { useState, type FormEvent } from 'react';
import type { PlantaAsignada } from '@/types/auth';
import { ArrowLeft, LoaderCircle, MapPin } from 'lucide-react';
import { AccesoLayout } from '../../components/ui/AccesoLayout';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { ListaSedes } from '../../components/ui/ListaSedes';

interface SeleccionPlantaViewProps {
  plantas: PlantaAsignada[];
  /** Nombre real de la persona que acaba de iniciar sesión. */
  nombreUsuario?: string;
  onConfirmPlanta: (plantaKey: string) => Promise<void> | void;
  onCancel: () => void;
}

export function SeleccionPlantaView({
  plantas,
  nombreUsuario,
  onConfirmPlanta,
  onCancel
}: SeleccionPlantaViewProps) {
  const unicaPlanta = plantas.length === 1 ? plantas[0] : null;

  const [selectedKey, setSelectedKey] = useState(() => unicaPlanta?.key ?? '');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const selectedKeyValido = unicaPlanta?.key
    ?? (plantas.some((planta) => planta.key === selectedKey) ? selectedKey : '');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedKeyValido) {
      setError('Por favor selecciona una sede operativa.');
      return;
    }

    try {
      setLoading(true);
      await onConfirmPlanta(selectedKeyValido);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo confirmar la sede seleccionada.');
    } finally {
      setLoading(false);
    }
  };

  const saludo = nombreUsuario ? <>Hola, <strong>{nombreUsuario}</strong>. </> : null;
  return (
    <AccesoLayout titulo={unicaPlanta ? 'Tu sede asignada' : 'Selecciona tu sede'}
      subtitulo={<>{saludo}{unicaPlanta ? 'Ingresarás a FAREGAS con esta sede.' : 'Elige dónde vas a trabajar en esta sesión.'}</>}>
      <form onSubmit={handleSubmit} aria-busy={loading} className="space-y-5">
        {plantas.length === 0 && <Alert tipo="error">No tienes sedes asignadas en FAREGAS. Pide a un administrador que te asigne una.</Alert>}
        {error && <Alert tipo="error">{error}</Alert>}

        {unicaPlanta ? (
          <p className="fg-sede fg-sede-unica"><MapPin aria-hidden="true" size={20} className="shrink-0" />{unicaPlanta.nombre}</p>
        ) : plantas.length > 1 ? (
          <ListaSedes sedes={plantas} seleccionada={selectedKeyValido} disabled={loading} onElegir={(key) => { setSelectedKey(key); setError(null); }} />
        ) : null}

        <div className="space-y-2">
          <Button type="submit" variante="destacado" disabled={loading || !selectedKeyValido} className="fg-acceso-boton">
            {loading && <LoaderCircle aria-hidden="true" size={20} className="animate-spin" />}
            {loading ? 'Ingresando…' : 'Confirmar sede'}
          </Button>
          <button type="button" onClick={onCancel} disabled={loading} className="fg-acceso-enlace">
            <ArrowLeft aria-hidden="true" size={18} />Volver al inicio de sesión
          </button>
        </div>
      </form>
    </AccesoLayout>
  );
}
