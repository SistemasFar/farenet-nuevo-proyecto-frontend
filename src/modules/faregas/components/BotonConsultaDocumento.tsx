import { useEffect, useRef, useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import Swal from 'sweetalert2';
import { faregasClientesApi } from '../services/faregas-clientes.api';

export interface DatosDocumento {
  nombreRazonSocial: string;
  nombres: string;
  apellidos: string;
  direccion: string;
  correo: string;
  telefono: string;
}

interface Props {
  tipoDocumento: string;
  numero: string;
  /** Lo ya escrito en el formulario; si la consulta trae otro nombre o dirección, se pregunta antes de cambiarlo. */
  actual?: { nombreRazonSocial?: string; direccion?: string };
  /** Usuarios, empresas y campañas sólo consultan: no se crea un cliente. */
  soloConsulta?: boolean;
  disabled?: boolean;
  onDatos: (datos: DatosDocumento) => void;
  className?: string;
}

const LONGITUD: Record<string, number> = { DNI: 8, RUC: 11 };
const ORIGENES: Record<string, string> = {
  FAREGAS: 'Datos recuperados de Faregas.', FARENET: 'Datos recuperados de Farenet.',
  RENIEC: 'Datos obtenidos de consulta DNI.', SUNAT: 'Datos obtenidos de consulta RUC.'
};
const texto = (valor: unknown) => String(valor ?? '').trim();
const comparable = (valor?: string) => texto(valor).toUpperCase().replace(/\s+/g, ' ');
const distinto = (escrito?: string, nuevo?: string) => Boolean(comparable(escrito) && comparable(nuevo) && comparable(escrito) !== comparable(nuevo));

/** Busca primero en los registros propios y, si no está, consulta RENIEC o SUNAT desde el servidor. */
const consultar = async (tipo: string, numero: string, soloConsulta: boolean): Promise<Record<string, unknown>> => {
  if (!soloConsulta) {
    try {
      const local = await faregasClientesApi.autocompletarPersona(tipo, numero);
      if (texto(local?.data?.nombreRazonSocial)) return local.data;
    } catch (error) {
      if ((error as { status?: number })?.status !== 404) throw error;
    }
  }
  const respuesta = await faregasClientesApi.consultarDocumento(tipo, numero, soloConsulta);
  if (respuesta?.encontrado && respuesta.data) return { ...respuesta.data, origen: respuesta.origen };
  throw new Error(respuesta?.mensaje || 'No se encontraron datos para este documento.');
};

/** Lupa junto a «Número de documento». Si la consulta falla, el formulario se sigue llenando a mano. */
export function BotonConsultaDocumento({ tipoDocumento, numero, actual, soloConsulta = false, disabled, onDatos, className = '' }: Props) {
  const [buscando, setBuscando] = useState(false);
  const tipo = texto(tipoDocumento).toUpperCase();
  const documento = texto(numero).toUpperCase();
  const vigente = useRef('');
  useEffect(() => { vigente.current = `${tipo}:${documento}`; }, [tipo, documento]);

  const buscar = async () => {
    if (buscando) return;
    const largo = LONGITUD[tipo];
    if (largo ? !new RegExp(`^\\d{${largo}}$`).test(documento) : !/^[A-Z0-9]{1,20}$/.test(documento)) {
      await Swal.fire({ icon: 'warning', title: 'Documento inválido', text: largo ? `El ${tipo} debe tener ${largo} dígitos.` : 'Escriba el número de documento.' });
      return;
    }
    setBuscando(true);
    try {
      const persona = await consultar(tipo, documento, soloConsulta);
      // El documento cambió mientras se esperaba: la respuesta ya no corresponde.
      if (vigente.current !== `${tipo}:${documento}`) return;
      const datos: DatosDocumento = {
        nombreRazonSocial: texto(persona.nombreRazonSocial), nombres: texto(persona.nombres), apellidos: texto(persona.apellidos),
        direccion: texto(persona.direccion), correo: texto(persona.correo || persona.email), telefono: texto(persona.telefono)
      };
      if (distinto(actual?.nombreRazonSocial, datos.nombreRazonSocial) || distinto(actual?.direccion, datos.direccion)) {
        const respuesta = await Swal.fire({
          icon: 'question', title: '¿Reemplazar los datos escritos?',
          text: `El documento figura a nombre de ${datos.nombreRazonSocial}${datos.direccion ? `, ${datos.direccion}` : ''}.`,
          showCancelButton: true, confirmButtonText: 'Reemplazar', cancelButtonText: 'Mantener lo escrito'
        });
        if (!respuesta.isConfirmed || vigente.current !== `${tipo}:${documento}`) return;
      }
      onDatos(datos);
      await Swal.fire({ icon: 'success', title: 'Datos encontrados', text: ORIGENES[texto(persona.origen)] || 'Datos recuperados.', timer: 1800, showConfirmButton: false });
    } catch (error) {
      const mensaje = error instanceof Error ? error.message : 'No se pudo consultar el documento.';
      await Swal.fire({ icon: 'info', title: 'Sin datos para este documento', text: /manualmente/i.test(mensaje) ? mensaje : `${mensaje} Puede completar los datos manualmente.` });
    } finally {
      setBuscando(false);
    }
  };

  return (
    <button type="button" onClick={() => void buscar()} disabled={disabled || buscando} aria-busy={buscando} aria-label="Buscar documento" title="Buscar datos por documento"
      className={`flex h-[42px] shrink-0 items-center justify-center rounded-lg bg-slate-200 px-3 text-slate-600 transition-colors hover:bg-slate-300 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}>
      {buscando ? <Loader2 className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5" />}
    </button>
  );
}
