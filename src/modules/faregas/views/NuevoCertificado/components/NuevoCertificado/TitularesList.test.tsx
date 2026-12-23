// @vitest-environment jsdom

import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FormFacturacionState } from '../../NuevoCertificadoView';
import { TitularesList, type TitularState } from './TitularesList';
import { faregasClientesApi } from '../../../../services/faregas-clientes.api';
import Swal from 'sweetalert2';

vi.mock('sweetalert2', () => ({
  default: {
    fire: vi.fn().mockResolvedValue({ isConfirmed: true }),
  },
}));

vi.mock('../../../../services/faregas-clientes.api', () => ({
  faregasClientesApi: {
    autocompletarPersona: vi.fn(),
    consultarDocumento: vi.fn(),
  },
}));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const titular: TitularState = {
  _uuid: 'principal-1',
  titularId: 1,
  orden: 1,
  clienteId: 1,
  tipoDocumento: 'DNI',
  nroDocumento: '74045612',
  nombreRazonSocial: 'GRACE IBARRA',
  direccion: 'CALLE AREQUIPA 152',
};

// Corrección 2026-12-23: el dueño principal vuelve a mostrar su documento; antes se exigía sin poder escribirlo.
const PRINCIPAL: TitularState = {
  _uuid: 'principal-sin-doc', titularId: null, orden: 1, clienteId: null, tipoDocumento: '', nroDocumento: '',
  nombreRazonSocial: 'PROPIETARIO PRINCIPAL', direccion: '',
};

const facturacionInicial: FormFacturacionState = {
  tipoDocFac: 'BOLETA',
  nroDocFac: '74045612',
  razonSocialFac: 'GRACE IBARRA',
  nombresFac: '',
  apellidosFac: '',
  paisFac: '',
  departamentoFac: '',
  provinciaFac: '',
  distritoFac: '',
  direccionFac: 'CALLE AREQUIPA 152',
  emailFac: 'grace@gmail.com',
  telefonoFac: '912344423',
  usarTitularPrincipalFac: false,
  condicionPagoFac: 'CONTADO',
  fechaInicioCreditoFac: '',
  fechaVencimientoFac: '',
  medioPagoFac: '',
  cuotasFac: [],
};

const contenedores: HTMLDivElement[] = [];

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  contenedores.splice(0).forEach((contenedor) => contenedor.remove());
});

describe('TitularesList - funcionalidad original', () => {
  it('permite al titular elegir DNI o RUC y adapta la longitud del documento', async () => {
    const contenedor = document.createElement('div');
    document.body.appendChild(contenedor);
    contenedores.push(contenedor);
    const root = createRoot(contenedor);

    const Caso = () => {
      const [titulares, setTitulares] = useState<TitularState[]>([PRINCIPAL, { ...titular, _uuid: 'secundario-1', orden: 2 }]);
      const [formFacturacion, setFormFacturacion] = useState(facturacionInicial);
      return (
        <TitularesList
          titulares={titulares}
          setTitulares={setTitulares}
          formFacturacion={formFacturacion}
          setFormFacturacion={setFormFacturacion}
          mostrarFacturacion={false}
        />
      );
    };

    await act(async () => root.render(<Caso />));
    const selector = contenedor.querySelector<HTMLSelectElement>('select');
    expect([...selector!.options].map(option => option.value)).toEqual(['DNI', 'RUC']);
    expect(contenedor.querySelector<HTMLInputElement>('input[inputmode="numeric"]')?.maxLength).toBe(8);

    await act(async () => {
      selector!.value = 'RUC';
      selector!.dispatchEvent(new Event('change', { bubbles: true }));
    });

    const documento = contenedor.querySelector<HTMLInputElement>('input[inputmode="numeric"]');
    expect(documento?.maxLength).toBe(11);
    expect(documento?.value).toBe('');
    await act(async () => root.unmount());
  });

  it('ubica el selector en el dueño principal y sincroniza sus datos al marcarlo', async () => {
    const contenedor = document.createElement('div');
    document.body.appendChild(contenedor);
    contenedores.push(contenedor);
    const root = createRoot(contenedor);

    const Caso = () => {
      const [formFacturacion, setFormFacturacion] = useState(facturacionInicial);
      return (
        <TitularesList
          titulares={[titular]}
          setTitulares={() => undefined}
          formFacturacion={formFacturacion}
          setFormFacturacion={setFormFacturacion}
          mostrarTitulares={true}
          mostrarFacturacion={true}
        />
      );
    };

    await act(async () => root.render(<Caso />));
    const tarjetaDueno = [...contenedor.querySelectorAll('div')]
      .find((elemento) => elemento.querySelector('h5')?.textContent?.includes('DUEÑO 1'));
    const checkbox = tarjetaDueno?.querySelector<HTMLInputElement>('input[type="checkbox"]') || null;
    expect(checkbox).not.toBeNull();
    expect(checkbox?.checked).toBe(false);
    expect(contenedor.querySelectorAll('input[type="checkbox"]')).toHaveLength(1);

    await act(async () => checkbox?.click());

    expect(checkbox?.checked).toBe(true);
    expect(contenedor.querySelector<HTMLInputElement>('input[aria-label="Número de documento de facturación"]')?.readOnly).toBe(true);
    await act(async () => root.unmount());
  });
});

describe('TitularesList - documento del dueño principal', () => {
  const estado: { titulares: TitularState[]; facturacion: FormFacturacionState } = { titulares: [], facturacion: facturacionInicial };
  const montar = async (iniciales: TitularState[], facturacion = facturacionInicial, props: Record<string, unknown> = {}) => {
    const contenedor = document.createElement('div');
    document.body.appendChild(contenedor);
    contenedores.push(contenedor);
    const root = createRoot(contenedor);
    const Caso = () => {
      const [titulares, setTitulares] = useState<TitularState[]>(iniciales);
      const [formFacturacion, setFormFacturacion] = useState(facturacion);
      estado.titulares = titulares;
      estado.facturacion = formFacturacion;
      return <TitularesList titulares={titulares} setTitulares={setTitulares} formFacturacion={formFacturacion}
        setFormFacturacion={setFormFacturacion} {...props} />;
    };
    await act(async () => root.render(<Caso />));
    const escribir = (elemento: Element, valor: string) => act(async () => {
      const prototipo = elemento instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(prototipo, 'value')!.set!.call(elemento, valor);
      elemento.dispatchEvent(new Event(elemento instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
    });
    const numero = () => contenedor.querySelector<HTMLInputElement>('input[name="titular.0.nroDocumento"]');
    const casilla = () => contenedor.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    return { contenedor, root, escribir, numero, casilla };
  };

  it('muestra y permite editar tipo, número y nombre al facturar a un tercero, sin copiar su documento', async () => {
    const { root, numero, escribir, contenedor } = await montar([PRINCIPAL], { ...facturacionInicial, nroDocFac: '11112222', razonSocialFac: 'UN TERCERO' });
    expect(numero()!.readOnly).toBe(false);
    expect(numero()!.value).toBe('');
    await escribir(numero()!, '40404040');
    expect(estado.titulares[0]).toMatchObject({ tipoDocumento: 'DNI', nroDocumento: '40404040', clienteId: null });
    expect(estado.facturacion.nroDocFac).toBe('11112222');
    expect(contenedor.querySelector<HTMLInputElement>('input[aria-label="Número de documento de facturación"]')!.readOnly).toBe(false);
    await act(async () => root.unmount());
  });

  it('al facturar al dueño, completa su documento con el ya escrito si es la misma persona', async () => {
    const { root, casilla } = await montar([{ ...PRINCIPAL, nombreRazonSocial: 'Grace  Ibarra' }]);
    await act(async () => casilla().click());
    expect(estado.titulares[0]).toMatchObject({ tipoDocumento: 'DNI', nroDocumento: '74045612' });
    expect(estado.facturacion).toMatchObject({ usarTitularPrincipalFac: true, nroDocFac: '74045612' });
    await act(async () => root.unmount());
  });

  it('al facturar al dueño, no toma el documento de un tercero', async () => {
    const { root, casilla } = await montar([PRINCIPAL]);
    await act(async () => casilla().click());
    expect(estado.titulares[0].nroDocumento).toBe('');
    expect(estado.facturacion).toMatchObject({ nroDocFac: '', razonSocialFac: 'PROPIETARIO PRINCIPAL' });
    await act(async () => root.unmount());
  });

  it('con el dueño facturado y sin número, elegir FACTURA cambia su documento a RUC sin desmarcar la casilla', async () => {
    const { root, casilla, contenedor, escribir, numero } = await montar([PRINCIPAL]);
    await act(async () => casilla().click());
    await escribir(contenedor.querySelector('#tipoDocFac')!, 'FACTURA');
    expect(estado.titulares[0].tipoDocumento).toBe('RUC');
    expect(estado.facturacion.usarTitularPrincipalFac).toBe(true);
    expect(numero()!.maxLength).toBe(11);
    await act(async () => root.unmount());
  });

  it('no ofrece agregar dueños ni eliminar al principal, y conserva a los copropietarios históricos', async () => {
    const { root, contenedor } = await montar([titular, { ...titular, _uuid: 'co', orden: 2, titularId: 2, nombreRazonSocial: 'COPROPIETARIO' }]);
    expect(contenedor.textContent).not.toMatch(/Agregar Dueño/i);
    expect(contenedor.querySelectorAll('button[aria-label="Eliminar copropietario"]')).toHaveLength(1);
    expect(contenedor.querySelector<HTMLInputElement>('input[name="titular.1.nombreRazonSocial"]')!.value).toBe('COPROPIETARIO');
    await act(async () => root.unmount());
  });

  it('un borrador guardado sin dueños muestra al principal para completarlo', async () => {
    const { root, numero } = await montar([]);
    expect(estado.titulares).toHaveLength(1);
    expect(numero()).not.toBeNull();
    await act(async () => root.unmount());
  });

  it('en la certificación por esquela, que no factura, el principal sigue mostrando solo el nombre', async () => {
    const { root, numero, contenedor } = await montar([titular], facturacionInicial, { ocultarOpcionFacturar: true, mostrarFacturacion: false });
    expect(numero()).toBeNull();
    expect(contenedor.querySelector('input[name="titular.0.nombreRazonSocial"]')).not.toBeNull();
    expect(estado.titulares[0].nroDocumento).toBe('74045612');
    await act(async () => root.unmount());
  });

  it('si el cliente no está registrado, consulta DNI/RUC como en facturación', async () => {
    vi.mocked(faregasClientesApi.autocompletarPersona).mockRejectedValueOnce(Object.assign(new Error('Persona no encontrada.'), { status: 404 }));
    vi.mocked(faregasClientesApi.consultarDocumento).mockResolvedValueOnce({ encontrado: true, origen: 'RENIEC', data: { nombreRazonSocial: 'NOMBRE RENIEC' } } as any);
    const { root, contenedor } = await montar([{ ...PRINCIPAL, tipoDocumento: 'DNI', nroDocumento: '40404040' }]);
    await act(async () => contenedor.querySelector<HTMLButtonElement>('button[aria-label="Buscar cliente"]')!.click());
    expect(estado.titulares[0].nombreRazonSocial).toBe('NOMBRE RENIEC');
    await act(async () => root.unmount());
  });
});

describe('TitularesList - Búsqueda de propietarios con lupa', () => {
  it('1. DNI existente: autocompleta los datos correspondientes', async () => {
    vi.mocked(faregasClientesApi.autocompletarPersona).mockResolvedValueOnce({
      ok: true,
      data: {
        origen: 'FAREGAS',
        id: 99,
        clienteExistente: true,
        tipoDocumento: 'DNI',
        nroDocumento: '74045612',
        nombreRazonSocial: 'JUAN PEREZ FLORES',
        direccion: 'AV. AREQUIPA 500',
      },
    } as any);

    const contenedor = document.createElement('div');
    document.body.appendChild(contenedor);
    contenedores.push(contenedor);
    const root = createRoot(contenedor);

    let estadoTitulares: TitularState[] = [];
    const Caso = () => {
      const [titulares, setTitulares] = useState<TitularState[]>([
        PRINCIPAL,
        { ...titular, orden: 2, nombreRazonSocial: '', direccion: '' },
      ]);
      estadoTitulares = titulares;
      const [formFacturacion, setFormFacturacion] = useState(facturacionInicial);
      return (
        <TitularesList
          titulares={titulares}
          setTitulares={setTitulares}
          formFacturacion={formFacturacion}
          setFormFacturacion={setFormFacturacion}
          mostrarFacturacion={false}
          mostrarDireccionTitular={true}
        />
      );
    };

    await act(async () => root.render(<Caso />));
    const botonLupa = contenedor.querySelectorAll<HTMLButtonElement>('button[aria-label="Buscar cliente"]')[1];
    expect(botonLupa).not.toBeNull();

    await act(async () => {
      botonLupa!.click();
    });

    expect(faregasClientesApi.autocompletarPersona).toHaveBeenCalledWith('DNI', '74045612');
    expect(estadoTitulares[1].nombreRazonSocial).toBe('JUAN PEREZ FLORES');
    expect(estadoTitulares[1].direccion).toBe('AV. AREQUIPA 500');
    expect(estadoTitulares[1].clienteId).toBe(99);
    expect(Swal.fire).toHaveBeenCalledWith(expect.objectContaining({ icon: 'success' }));

    await act(async () => root.unmount());
  });

  it('2. RUC existente: autocompleta los datos correspondientes', async () => {
    vi.mocked(faregasClientesApi.autocompletarPersona).mockResolvedValueOnce({
      ok: true,
      data: {
        origen: 'FARENET',
        clienteExistente: false,
        tipoDocumento: 'RUC',
        nroDocumento: '20601234567',
        nombreRazonSocial: 'EMPRESA DE TRANSPORTE SAC',
        direccion: 'AV. INDUSTRIAL 123',
      },
    } as any);

    const contenedor = document.createElement('div');
    document.body.appendChild(contenedor);
    contenedores.push(contenedor);
    const root = createRoot(contenedor);

    let estadoTitulares: TitularState[] = [];
    const Caso = () => {
      const [titulares, setTitulares] = useState<TitularState[]>([
        PRINCIPAL,
        {
          _uuid: 'ruc-1',
          titularId: null,
          orden: 2,
          clienteId: null,
          tipoDocumento: 'RUC',
          nroDocumento: '20601234567',
          nombreRazonSocial: '',
          direccion: '',
        },
      ]);
      estadoTitulares = titulares;
      const [formFacturacion, setFormFacturacion] = useState(facturacionInicial);
      return (
        <TitularesList
          titulares={titulares}
          setTitulares={setTitulares}
          formFacturacion={formFacturacion}
          setFormFacturacion={setFormFacturacion}
          mostrarFacturacion={false}
          mostrarDireccionTitular={true}
        />
      );
    };

    await act(async () => root.render(<Caso />));
    const botonLupa = contenedor.querySelectorAll<HTMLButtonElement>('button[aria-label="Buscar cliente"]')[1];

    await act(async () => {
      botonLupa!.click();
    });

    expect(faregasClientesApi.autocompletarPersona).toHaveBeenCalledWith('RUC', '20601234567');
    expect(estadoTitulares[1].nombreRazonSocial).toBe('EMPRESA DE TRANSPORTE SAC');
    expect(estadoTitulares[1].direccion).toBe('AV. INDUSTRIAL 123');
    expect(Swal.fire).toHaveBeenCalledWith(expect.objectContaining({ icon: 'success' }));

    await act(async () => root.unmount());
  });

  it('3. Documento inexistente: permite ingreso manual y no borra datos', async () => {
    const error404: any = new Error('Persona no encontrada.');
    error404.status = 404;
    vi.mocked(faregasClientesApi.autocompletarPersona).mockRejectedValueOnce(error404);

    const contenedor = document.createElement('div');
    document.body.appendChild(contenedor);
    contenedores.push(contenedor);
    const root = createRoot(contenedor);

    let estadoTitulares: TitularState[] = [];
    const Caso = () => {
      const [titulares, setTitulares] = useState<TitularState[]>([
        PRINCIPAL,
        { ...titular, orden: 2, nombreRazonSocial: 'NOMBRE PREVIO', direccion: 'DIR PREVIA' },
      ]);
      estadoTitulares = titulares;
      const [formFacturacion, setFormFacturacion] = useState(facturacionInicial);
      return (
        <TitularesList
          titulares={titulares}
          setTitulares={setTitulares}
          formFacturacion={formFacturacion}
          setFormFacturacion={setFormFacturacion}
          mostrarFacturacion={false}
        />
      );
    };

    await act(async () => root.render(<Caso />));
    const botonLupa = contenedor.querySelectorAll<HTMLButtonElement>('button[aria-label="Buscar cliente"]')[1];

    await act(async () => {
      botonLupa!.click();
    });

    expect(estadoTitulares[1].nombreRazonSocial).toBe('NOMBRE PREVIO');
    expect(estadoTitulares[1].direccion).toBe('DIR PREVIA');
    expect(Swal.fire).toHaveBeenCalledWith(expect.objectContaining({ icon: 'info' }));

    await act(async () => root.unmount());
  });

  it('4. Documento vacío o incompleto: muestra aviso sin consultar API', async () => {
    const contenedor = document.createElement('div');
    document.body.appendChild(contenedor);
    contenedores.push(contenedor);
    const root = createRoot(contenedor);

    const Caso = () => {
      const [titulares, setTitulares] = useState<TitularState[]>([
        PRINCIPAL,
        { ...titular, orden: 2, nroDocumento: '' },
      ]);
      const [formFacturacion, setFormFacturacion] = useState(facturacionInicial);
      return (
        <TitularesList
          titulares={titulares}
          setTitulares={setTitulares}
          formFacturacion={formFacturacion}
          setFormFacturacion={setFormFacturacion}
          mostrarFacturacion={false}
        />
      );
    };

    await act(async () => root.render(<Caso />));
    const botonLupa = contenedor.querySelectorAll<HTMLButtonElement>('button[aria-label="Buscar cliente"]')[1];

    await act(async () => {
      botonLupa!.click();
    });

    expect(faregasClientesApi.autocompletarPersona).not.toHaveBeenCalled();
    expect(Swal.fire).toHaveBeenCalledWith(expect.objectContaining({ icon: 'warning', title: 'Documento requerido' }));

    await act(async () => root.unmount());
  });

  it('5. Error de red: conserva los datos existentes', async () => {
    vi.mocked(faregasClientesApi.autocompletarPersona).mockRejectedValueOnce(new Error('Network error'));

    const contenedor = document.createElement('div');
    document.body.appendChild(contenedor);
    contenedores.push(contenedor);
    const root = createRoot(contenedor);

    let estadoTitulares: TitularState[] = [];
    const Caso = () => {
      const [titulares, setTitulares] = useState<TitularState[]>([
        PRINCIPAL,
        { ...titular, orden: 2, nombreRazonSocial: 'DATO CONSERVADO' },
      ]);
      estadoTitulares = titulares;
      const [formFacturacion, setFormFacturacion] = useState(facturacionInicial);
      return (
        <TitularesList
          titulares={titulares}
          setTitulares={setTitulares}
          formFacturacion={formFacturacion}
          setFormFacturacion={setFormFacturacion}
          mostrarFacturacion={false}
        />
      );
    };

    await act(async () => root.render(<Caso />));
    const botonLupa = contenedor.querySelectorAll<HTMLButtonElement>('button[aria-label="Buscar cliente"]')[1];

    await act(async () => {
      botonLupa!.click();
    });

    expect(estadoTitulares[1].nombreRazonSocial).toBe('DATO CONSERVADO');
    expect(Swal.fire).toHaveBeenCalledWith(expect.objectContaining({ icon: 'warning', title: 'Consulta no disponible' }));

    await act(async () => root.unmount());
  });

  it('6. Cambio de documento durante la consulta: descarta respuesta antigua', async () => {
    let resolverConsulta: (valor: any) => void = () => undefined;
    const promesaConsulta = new Promise((resolve) => {
      resolverConsulta = resolve;
    });
    vi.mocked(faregasClientesApi.autocompletarPersona).mockReturnValueOnce(promesaConsulta as any);

    const contenedor = document.createElement('div');
    document.body.appendChild(contenedor);
    contenedores.push(contenedor);
    const root = createRoot(contenedor);

    let estadoTitulares: TitularState[] = [];
    const Caso = () => {
      const [titulares, setTitulares] = useState<TitularState[]>([
        PRINCIPAL,
        { ...titular, orden: 2, nroDocumento: '74045612', nombreRazonSocial: 'ORIGINAL' },
      ]);
      estadoTitulares = titulares;
      const [formFacturacion, setFormFacturacion] = useState(facturacionInicial);
      return (
        <TitularesList
          titulares={titulares}
          setTitulares={setTitulares}
          formFacturacion={formFacturacion}
          setFormFacturacion={setFormFacturacion}
          mostrarFacturacion={false}
        />
      );
    };

    await act(async () => root.render(<Caso />));
    const botonLupa = contenedor.querySelectorAll<HTMLButtonElement>('button[aria-label="Buscar cliente"]')[1];

    // Click en la lupa para iniciar consulta de 74045612
    await act(async () => {
      botonLupa!.click();
    });

    // Mientras espera respuesta, el usuario cambia el input de documento a 12345678
    const inputDoc = contenedor.querySelectorAll<HTMLInputElement>('input[inputmode="numeric"]')[1];
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      setter?.call(inputDoc, '12345678');
      inputDoc!.dispatchEvent(new Event('change', { bubbles: true }));
      inputDoc!.dispatchEvent(new Event('input', { bubbles: true }));
    });

    // Ahora la respuesta remota de 74045612 finalmente se resuelve
    await act(async () => {
      resolverConsulta({
        ok: true,
        data: {
          origen: 'FAREGAS',
          nombreRazonSocial: 'RESPUESTA DESFASADA',
        },
      });
    });

    // No debe sobreescribir el nombre con la respuesta vieja
    expect(estadoTitulares[1].nombreRazonSocial).not.toBe('RESPUESTA DESFASADA');

    await act(async () => root.unmount());
  });

  it('7. Dos propietarios: consultar uno no modifica el otro', async () => {
    vi.mocked(faregasClientesApi.autocompletarPersona).mockResolvedValueOnce({
      ok: true,
      data: {
        origen: 'FAREGAS',
        id: 10,
        nombreRazonSocial: 'DUENO 1 NUEVO',
        direccion: 'DIR 1',
      },
    } as any);

    const contenedor = document.createElement('div');
    document.body.appendChild(contenedor);
    contenedores.push(contenedor);
    const root = createRoot(contenedor);

    let estadoTitulares: TitularState[] = [];
    const Caso = () => {
      const [titulares, setTitulares] = useState<TitularState[]>([
        PRINCIPAL,
        { ...titular, orden: 2, _uuid: 'd1', nroDocumento: '74045612', nombreRazonSocial: 'D1 ANTERIOR' },
        { ...titular, _uuid: 'd2', orden: 2, nroDocumento: '87654321', nombreRazonSocial: 'D2 INTACTO' },
      ]);
      estadoTitulares = titulares;
      const [formFacturacion, setFormFacturacion] = useState(facturacionInicial);
      return (
        <TitularesList
          titulares={titulares}
          setTitulares={setTitulares}
          formFacturacion={formFacturacion}
          setFormFacturacion={setFormFacturacion}
          mostrarFacturacion={false}
        />
      );
    };

    await act(async () => root.render(<Caso />));
    const botonesLupa = contenedor.querySelectorAll<HTMLButtonElement>('button[aria-label^="Buscar cliente"]');
    expect(botonesLupa.length).toBe(3);

    // Clic en la lupa del primer copropietario
    await act(async () => {
      botonesLupa[1].click();
    });

    expect(estadoTitulares[1].nombreRazonSocial).toBe('DUENO 1 NUEVO');
    expect(estadoTitulares[2].nombreRazonSocial).toBe('D2 INTACTO');

    await act(async () => root.unmount());
  });
});
