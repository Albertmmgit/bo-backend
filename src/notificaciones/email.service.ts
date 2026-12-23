import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { NotificacionEntity } from '../database/entities';

export const escaparHtml = (texto: string): string =>
  texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** Dirección de la aplicación para los enlaces. */
export const urlApp = (): string =>
  (process.env.APP_URL || 'http://localhost:4200').replace(/\/+$/, '');

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly transporter: nodemailer.Transporter | null;

  constructor() {
    const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS } =
      process.env;

    if (!SMTP_HOST) {
      this.transporter = null;
      this.logger.warn(
        'SMTP_HOST no está definido: los avisos solo se verán en la aplicación, sin email.',
      );
      return;
    }

    const port = Number(SMTP_PORT) || 587;
    this.transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port,
      secure: SMTP_SECURE ? SMTP_SECURE === 'true' : port === 465,
      auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
    });
  }

  get disponible(): boolean {
    return this.transporter !== null;
  }

  /** Nunca lanza: un fallo de correo no debe impedir lo que lo provoca. */
  async enviar(
    destinatario: { nombre: string; email: string },
    { asunto, texto, html }: { asunto: string; texto: string; html: string },
  ): Promise<boolean> {
    if (!this.transporter) return false;
    try {
      await this.transporter.sendMail({
        from:
          process.env.MAIL_FROM ||
          process.env.SMTP_USER ||
          'AutoGestion Pro <no-reply@localhost>',
        to: { name: destinatario.nombre, address: destinatario.email },
        subject: asunto,
        text: texto,
        html,
      });
      return true;
    } catch (err) {
      this.logger.error(
        `No se pudo enviar el email «${asunto}»: ${(err as Error).message}`,
      );
      return false;
    }
  }

  async enviarMencion(
    destinatario: { nombre: string; email: string },
    n: NotificacionEntity,
  ): Promise<void> {
    const base = urlApp();
    const enGarantias = n.tableroTipo === 'garantias';
    const seccion = n.tableroTipo === 'renting' ? 'rentings' : 'carroceria';
    const enlace = enGarantias
      ? `${base}/garantias?incidencia=${encodeURIComponent(n.tarjetaId)}`
      : `${base}/${seccion}/${encodeURIComponent(n.tableroId)}?tarjeta=${encodeURIComponent(n.tarjetaId)}`;
    const elemento = enGarantias ? 'incidencia' : 'tarjeta';

    await this.enviar(destinatario, {
      asunto: `${n.autorNombre} te ha mencionado en "${n.tarjetaTitulo}"`,
      texto: `Hola ${destinatario.nombre}:\n\n${n.autorNombre} te ha mencionado en la ${elemento} "${n.tarjetaTitulo}" (${n.tableroNombre}):\n\n${n.texto}\n\nVer la ${elemento}: ${enlace}\n`,
      html: `
          <div style="font-family:Arial,sans-serif;max-width:560px;color:#1d1d1f">
            <p>Hola ${escaparHtml(destinatario.nombre)}:</p>
            <p><strong>${escaparHtml(n.autorNombre)}</strong> te ha mencionado en la ${elemento}
              <strong>${escaparHtml(n.tarjetaTitulo)}</strong> (${escaparHtml(n.tableroNombre)}):</p>
            <blockquote style="margin:16px 0;padding:12px 16px;background:#f5f5f7;border-left:3px solid #0071e3;white-space:pre-wrap">${escaparHtml(n.texto)}</blockquote>
            <p><a href="${escaparHtml(enlace)}" style="display:inline-block;padding:10px 18px;background:#0071e3;color:#ffffff;text-decoration:none;border-radius:8px">Ver la ${elemento}</a></p>
          </div>`,
    });
  }
}
