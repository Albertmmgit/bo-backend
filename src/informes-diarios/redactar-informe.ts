import { hoy, sumarDias } from '../common/fechas';
import { escaparHtml, urlApp } from '../notificaciones/email.service';

const MAX_FILAS = 25;

export interface Bloque {
  titulo: string;
  filas: {
    titulo: string;
    /** Los vacíos se omiten. */
    detalle: (string | false | null | undefined)[];
    /** Null en lo que no tiene plazo. */
    fechaLimite: string | null;
    enlace: string;
  }[];
}

export interface Resumen {
  asunto: string;
  texto: string;
  html: string;
}

const plazo = (fecha: string | null): string => {
  if (!fecha) return '';
  if (fecha === hoy()) return 'Hoy';
  if (fecha === sumarDias(hoy(), 1)) return 'Mañana';
  const texto = fecha.split('-').reverse().join('/');
  return fecha < hoy() ? `Venció el ${texto}` : texto;
};

export function redactar(
  informe: string,
  nombre: string,
  bloques: Bloque[],
  menciones: number,
): Resumen {
  const miDia = `${urlApp()}/mi-dia`;
  const total = bloques.reduce((n, b) => n + b.filas.length, 0);
  const secciones = bloques.map((b) => ({
    titulo: b.titulo,
    total: b.filas.length,
    filas: b.filas.slice(0, MAX_FILAS).map((f) => ({
      ...f,
      detalle: f.detalle.filter(Boolean).join(' · '),
    })),
    resto:
      b.filas.length > MAX_FILAS
        ? `Y ${b.filas.length - MAX_FILAS} más en la aplicación.`
        : '',
  }));
  const textoMenciones = menciones
    ? `Tienes ${menciones} ${menciones === 1 ? 'mención' : 'menciones'} sin leer.`
    : '';

  const texto = [
    `Buenos días, ${nombre}:`,
    ...secciones.map((s) =>
      [
        `${s.titulo.toUpperCase()} (${s.total})`,
        ...s.filas.map(
          (f) =>
            `- ${f.titulo}${f.detalle ? ` (${f.detalle})` : ''}${f.fechaLimite ? `: ${plazo(f.fechaLimite)}` : ''}\n  ${f.enlace}`,
        ),
        s.resto,
      ]
        .filter(Boolean)
        .join('\n'),
    ),
    textoMenciones,
    `Ver Mi día: ${miDia}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const gris = 'color:#6e6e73;font-size:13px';
  const html = `
<div style="font-family:Arial,sans-serif;max-width:600px;color:#1d1d1f">
  <p>Buenos días, ${escaparHtml(nombre)}:</p>
  ${secciones
    .map(
      (s) => `
  <h3 style="margin:24px 0 8px;font-size:15px">${escaparHtml(s.titulo)} (${s.total})</h3>
  <table role="presentation" width="100%" style="border-collapse:collapse">${s.filas
    .map(
      (f) => `
    <tr>
      <td style="padding:8px 8px 8px 0;border-top:1px solid #e5e5ea">
        <a href="${escaparHtml(f.enlace)}" style="color:#0071e3;text-decoration:none">${escaparHtml(f.titulo)}</a>
        ${f.detalle ? `<br><span style="${gris}">${escaparHtml(f.detalle)}</span>` : ''}
      </td>
      <td align="right" valign="top" style="padding:8px 0;border-top:1px solid #e5e5ea;white-space:nowrap;font-size:13px;color:${f.fechaLimite && f.fechaLimite < hoy() ? '#c9252d' : '#1d1d1f'}">${plazo(f.fechaLimite)}</td>
    </tr>`,
    )
    .join('')}
  </table>
  ${s.resto ? `<p style="${gris}">${s.resto}</p>` : ''}`,
    )
    .join('')}
  ${textoMenciones ? `<p>${textoMenciones}</p>` : ''}
  <p style="margin-top:24px"><a href="${escaparHtml(miDia)}" style="display:inline-block;padding:10px 18px;background:#0071e3;color:#ffffff;text-decoration:none;border-radius:8px">Ver Mi día</a></p>
</div>`;

  return {
    asunto: total
      ? `${informe}: ${total} ${total === 1 ? 'asunto pendiente' : 'asuntos pendientes'}`
      : `${informe}: menciones sin leer`,
    texto,
    html,
  };
}
