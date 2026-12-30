import Swal from 'sweetalert2';
import { faregasFetchBlob } from './faregas-http-client';
import { nombreDescargado } from '../utils/nombre-archivo';

export interface AbrirPdfNubefactOptions {
  /**
   * Ventana previamente abierta de forma sincrona en el click del usuario
   * para evitar que el navegador la bloquee por popup blocker tras una operacion asincrona.
   */
  ventanaPrevia?: Window | null;
}

export function mostrarCargaComprobanteNubefact(ventana: Window | null): void {
  if (!ventana || ventana.closed) return;

  try {
    ventana.document.open();
    ventana.document.write(`<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Generando comprobante</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      background: #f4f7fb;
      color: #0f2f68;
      font-family: Arial, Helvetica, sans-serif;
    }
    .panel {
      width: min(560px, calc(100% - 32px));
      padding: 42px 32px;
      border: 1px solid #dbe5f2;
      border-radius: 20px;
      background: #fff;
      text-align: center;
      box-shadow: 0 18px 50px rgba(5, 42, 121, .14);
    }
    .pista {
      position: relative;
      height: 70px;
      margin: 8px auto 24px;
      overflow: hidden;
      border-bottom: 4px solid #f59e0b;
    }
    .carrito {
      position: absolute;
      bottom: 7px;
      left: -58px;
      animation: recorrer 2.2s ease-in-out infinite;
    }
    .carrito svg { display: block; width: 64px; height: 42px; }
    @keyframes recorrer {
      0% { left: -58px; transform: scaleX(1); }
      48% { left: calc(100% - 48px); transform: scaleX(1); }
      52% { left: calc(100% - 48px); transform: scaleX(-1); }
      96%, 100% { left: -58px; transform: scaleX(-1); }
    }
    h1 { margin: 0 0 12px; font-size: 24px; }
    p { margin: 0; color: #52637a; font-size: 16px; line-height: 1.55; }
    strong { display: block; margin-top: 8px; color: #b45309; }
  </style>
</head>
<body>
  <main class="panel" role="status" aria-live="polite">
    <div class="pista" aria-hidden="true">
      <div class="carrito">
        <svg viewBox="0 0 80 48" xmlns="http://www.w3.org/2000/svg">
          <path fill="#0b57d0" d="M12 24h7l8-13h25l11 13h5c5 0 9 4 9 9v5H3v-5c0-5 4-9 9-9Z"/>
          <path fill="#b9dcff" d="M30 15h10v9H24l6-9Zm14 0h6l8 9H44v-9Z"/>
          <circle cx="20" cy="38" r="7" fill="#17365d"/><circle cx="60" cy="38" r="7" fill="#17365d"/>
          <circle cx="20" cy="38" r="3" fill="#dbeafe"/><circle cx="60" cy="38" r="3" fill="#dbeafe"/>
        </svg>
      </div>
    </div>
    <h1>Generando comprobante</h1>
    <p>NubeFact está preparando el documento electrónico.</p>
    <strong>No cierre esta página.</strong>
  </main>
</body>
</html>`);
    ventana.document.close();
  } catch {
    // La emisión debe continuar aunque el navegador no permita personalizar la pestaña previa.
  }
}

export function descargarBlobComoArchivo(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = filename;
  enlace.style.display = 'none';
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

/**
 * Muestra el PDF en la pestaña con su nombre real como título. El visor del navegador guardaría un `blob:` con un
 * código al azar, así que la barra ofrece la descarga y la impresión con el nombre del documento.
 */
function mostrarPdf(blob: Blob, nombre: string, ventana: Window | null): void {
  if (ventana && !ventana.closed && typeof ventana.document?.write === 'function') {
    const documento = ventana.document;
    // La URL pertenece a la pestaña nueva: sigue sirviendo aunque se cierre o recargue FAREGAS.
    const url = ((ventana as Window & typeof globalThis).URL || URL).createObjectURL(blob);
    documento.open();
    documento.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title></title><style>
html,body{margin:0;height:100%;font-family:Arial,sans-serif}body{display:flex;flex-direction:column}
header{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:8px 14px;background:#052a79;color:#fff}
strong{flex:1;min-width:0;overflow-wrap:anywhere;font-size:14px}
a,button{border:0;border-radius:8px;padding:8px 14px;background:#fff;color:#052a79;font:bold 13px Arial;text-decoration:none;cursor:pointer}
iframe{flex:1;width:100%;border:0}</style></head><body><header><strong></strong><a>Descargar</a><button type="button">Imprimir</button></header><iframe title="Documento"></iframe></body></html>`);
    documento.close();
    documento.title = nombre;
    const marco = documento.querySelector('iframe')!;
    const enlace = documento.querySelector('a')!;
    documento.querySelector('strong')!.textContent = nombre;
    enlace.href = url;
    enlace.download = nombre;
    marco.src = `${url}#toolbar=0&view=FitH`;
    documento.querySelector('button')!.addEventListener('click', () => {
      marco.contentWindow?.focus();
      marco.contentWindow?.print();
    });
    return;
  }

  const url = URL.createObjectURL(blob);
  if (ventana && !ventana.closed) {
    ventana.location.href = url;
  } else if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.target = '_blank';
    enlace.rel = 'noopener noreferrer';
    enlace.click();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export type OrigenDocumentoElectronico = 'facturacion' | 'credito' | 'debito';
export type FormatoDocumentoElectronico = 'pdf' | 'xml' | 'cdr';

/**
 * Entrega el PDF, XML o CDR del proveedor con el número real del comprobante. El PDF se abre en otra pestaña; los
 * demás formatos se descargan.
 */
export async function abrirDocumentoElectronico(
  origen: OrigenDocumentoElectronico,
  documentoId: number,
  formato: FormatoDocumentoElectronico,
): Promise<boolean> {
  const ventana = formato === 'pdf' ? window.open('', '_blank') : null;
  if (ventana) ventana.opener = null;
  try {
    const blob = await faregasFetchBlob(`/certificados/facturacion/documentos/${origen}/${documentoId}/${formato}`);
    const nombre = nombreDescargado(blob, `Comprobante_${documentoId}.${formato === 'cdr' ? 'xml' : formato}`);
    if (formato === 'pdf') mostrarPdf(blob, nombre, ventana);
    else descargarBlobComoArchivo(blob, nombre);
    return true;
  } catch (error) {
    ventana?.close();
    await Swal.fire('No se pudo abrir', error instanceof Error ? error.message : 'El documento no está disponible.', 'error');
    return false;
  }
}

export async function descargarPdfNubefact(certificadoId: number): Promise<boolean> {
  try {
    const blob = await faregasFetchBlob(`/certificados/borradores/${certificadoId}/facturacion/pdf-nubefact`);
    descargarBlobComoArchivo(blob, nombreDescargado(blob, `Comprobante_${certificadoId}.pdf`));
    return true;
  } catch (error) {
    await Swal.fire(
      'No se pudo descargar',
      error instanceof Error ? error.message : 'No se pudo descargar el PDF de NubeFact.',
      'error',
    );
    return false;
  }
}

export interface OpcionesDescargaPdfFaregas {
  porFacturacionId?: boolean;
}

/** Descarga la representación comercial complementaria generada por FAREGAS. */
export async function descargarPdfFaregas(
  id: number,
  options: OpcionesDescargaPdfFaregas = {},
): Promise<boolean> {
  try {
    const endpoint = options.porFacturacionId
      ? `/certificados/facturacion/${id}/pdf`
      : `/certificados/borradores/${id}/facturacion/pdf`;
    const blob = await faregasFetchBlob(endpoint);
    descargarBlobComoArchivo(blob, nombreDescargado(blob, `Comprobante_FAREGAS_${id}.pdf`));
    return true;
  } catch (error) {
    await Swal.fire(
      'No se pudo descargar',
      error instanceof Error ? error.message : 'No se pudo generar la representación comercial FAREGAS.',
      'error',
    );
    return false;
  }
}

export async function descargarCertificadoFaregas(certificadoId: number): Promise<boolean> {
  try {
    const blob = await faregasFetchBlob(`/certificados/borradores/${certificadoId}/certificado/pdf`);
    descargarBlobComoArchivo(blob, nombreDescargado(blob, `Certificado_${certificadoId}.pdf`));
    return true;
  } catch (error) {
    await Swal.fire(
      'No se pudo descargar',
      error instanceof Error ? error.message : 'No se pudo generar el PDF del certificado.',
      'error',
    );
    return false;
  }
}

/** Abre exclusivamente el PDF oficial proporcionado por NubeFact. */
export async function abrirPdfNubefact(
  certificadoId: number,
  options: AbrirPdfNubefactOptions = {},
): Promise<boolean> {
  const ventana = options.ventanaPrevia !== undefined
    ? options.ventanaPrevia
    : (typeof window !== 'undefined' && typeof window.open === 'function' ? window.open('', '_blank') : null);
  if (ventana) ventana.opener = null;

  try {
    const blob = await faregasFetchBlob(`/certificados/borradores/${certificadoId}/facturacion/pdf-nubefact`);
    mostrarPdf(blob, nombreDescargado(blob, `Comprobante_${certificadoId}.pdf`), ventana);
    return true;
  } catch (error) {
    ventana?.close();
    await Swal.fire(
      'No se pudo abrir',
      error instanceof Error ? error.message : 'El PDF oficial de NubeFact no está disponible.',
      'error',
    );
    return false;
  }
}

/**
 * Abre la representación comercial complementaria de FAREGAS. El endpoint es
 * distinto del PDF fiscal de NubeFact para que ambos documentos sigan siendo
 * identificables y accesibles por separado.
 */
export interface AbrirPdfFaregasOptions extends AbrirPdfNubefactOptions {
  porFacturacionId?: boolean;
}

export async function abrirPdfFaregas(
  id: number,
  options: AbrirPdfFaregasOptions = {},
): Promise<boolean> {
  const ventana = options.ventanaPrevia !== undefined
    ? options.ventanaPrevia
    : (typeof window !== 'undefined' && typeof window.open === 'function' ? window.open('', '_blank') : null);
  if (ventana) ventana.opener = null;

  try {
    const endpoint = options.porFacturacionId
      ? `/certificados/facturacion/${id}/pdf`
      : `/certificados/borradores/${id}/facturacion/pdf`;
    return await mostrarPdfComercial(endpoint, id, ventana);
  } catch (error) {
    ventana?.close();
    await Swal.fire(
      'No se pudo abrir',
      error instanceof Error ? error.message : 'La representación comercial FAREGAS no está disponible.',
      'error',
    );
    return false;
  }
}

async function mostrarPdfComercial(endpoint: string, id: number, ventana: Window | null): Promise<true> {
  const blob = await faregasFetchBlob(endpoint);
  mostrarPdf(blob, nombreDescargado(blob, `Comprobante_FAREGAS_${id}.pdf`), ventana);
  return true;
}

async function abrirPdfComercial(endpoint: string, id: number): Promise<boolean> {
  const ventana = window.open('', '_blank');
  if (ventana) ventana.opener = null;
  try {
    return await mostrarPdfComercial(endpoint, id, ventana);
  } catch (error) {
    ventana?.close();
    await Swal.fire('No se pudo abrir', error instanceof Error ? error.message : 'El PDF comercial no está disponible.', 'error');
    return false;
  }
}

/** PDF comercial de una venta de inventario: chips u hojas. */
export const abrirPdfComercialVenta = (operacionId: number) => abrirPdfComercial(`/chips/ventas/${operacionId}/comprobante/pdf-faregas`, operacionId);

/** PDF comercial de un duplicado. */
export const abrirPdfComercialDuplicado = (solicitudId: number) => abrirPdfComercial(`/duplicados/${solicitudId}/comprobante/pdf-faregas`, solicitudId);

/**
 * Abre el PDF oficial ya persistido de una nota de crédito. Esta operación es
 * estrictamente de lectura: el endpoint no consulta ni reenvía el documento.
 */
export async function abrirPdfNotaCreditoNubefact(
  certificadoId: number,
  notaCreditoId: number,
  options: AbrirPdfNubefactOptions = {},
): Promise<boolean> {
  const ventana = options.ventanaPrevia !== undefined
    ? options.ventanaPrevia
    : (typeof window !== 'undefined' && typeof window.open === 'function' ? window.open('', '_blank') : null);
  if (ventana) ventana.opener = null;

  try {
    const blob = await faregasFetchBlob(
      `/certificados/borradores/${certificadoId}/facturacion/notas/credito/${notaCreditoId}/pdf`,
    );
    mostrarPdf(blob, nombreDescargado(blob, `Nota_Credito_${notaCreditoId}.pdf`), ventana);
    return true;
  } catch (error) {
    ventana?.close();
    await Swal.fire(
      'No se pudo abrir la nota de crédito',
      error instanceof Error ? error.message : 'El PDF oficial de la nota de crédito no está disponible.',
      'error',
    );
    return false;
  }
}

/**
 * Asegura que el HTML del certificado se previsualice centrado horizontalmente
 * en pantalla (@media screen) sin romper ni alterar los márgenes de impresión (@media print / A4).
 */
function normalizarEncabezadoConformidad(html: string): string {
  if (!html.includes('CERTIFICADO DE CONFORMIDAD') || !html.includes('76.2pt')) return html;
  let fixed = html;
  fixed = fixed.replace(
    'padding: 107.45pt 56.65pt 70.9pt 84.75pt;',
    'padding: 30pt 56.65pt 60pt 84.75pt;'
  );
  fixed = fixed.replace(
    /\.header-sub\s*\{[\s\S]*?position:\s*absolute;[\s\S]*?top:\s*76\.2pt;[\s\S]*?\}/i,
    `.header-sub {
      width: 254pt;
      box-sizing: border-box;
      font-size: 8pt;
      color: #000;
      line-height: 9.6pt;
      text-align: center;
      margin: 0 0 16pt -61.55pt;
    }`
  );
  fixed = fixed.replace(
    /(\.title\s*\{[\s\S]*?)margin:\s*18\.55pt\s+0\s+0;/i,
    '$1margin: 0;'
  );
  fixed = fixed.replace(
    '<div class="header-sub" style="text-align: left;">',
    '<div class="header-sub">'
  );
  return fixed;
}

export function asegurarCentradoHtml(html: string | null | undefined): string {
  if (!html || typeof html !== 'string') return '';
  const normalizado = normalizarEncabezadoConformidad(html);
  if (/@media\s+screen[\s\S]*?body[\s\S]*?margin-(?:left|inline)/i.test(normalizado)) {
    return normalizado;
  }
  const estiloCentrado = `
    <style id="faregas-preview-centrado">
      @media screen {
        html {
          width: 100% !important;
          min-height: 100% !important;
        }
        body {
          margin-left: auto !important;
          margin-right: auto !important;
        }
      }
    </style>
  `;
  if (html.includes('</head>')) {
    return html.replace('</head>', `${estiloCentrado}</head>`);
  }
  return estiloCentrado + normalizado;
}
