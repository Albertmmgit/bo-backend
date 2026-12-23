import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { fechaLocal, hoy } from '../common/fechas';
import {
  InformeDiarioEntity,
  InformeDiarioEnvioEntity,
  UsuarioEntity,
} from '../database/entities';
import { EmailService } from '../notificaciones/email.service';
import { UsuariosService } from '../usuarios/usuarios.service';
import { ContenidoInformeService } from './contenido-informe.service';

const CADA_MINUTO_MS = 60_000;
/** Si el correo falla, se vuelve a intentar pasado este tiempo. */
const REINTENTO_MS = 15 * 60_000;
/** Pasado este tiempo ya no se envía: es un informe para empezar el día. */
const MARGEN_MINUTOS = 3 * 60;

/** Envía cada informe a su hora, de lunes a viernes y una sola vez al día por persona. */
@Injectable()
export class EnvioInformesService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(EnvioInformesService.name);
  private intervalo?: NodeJS.Timeout;
  private enviando = false;

  constructor(
    @InjectRepository(InformeDiarioEntity)
    private readonly informeRepo: Repository<InformeDiarioEntity>,
    @InjectRepository(InformeDiarioEnvioEntity)
    private readonly envioRepo: Repository<InformeDiarioEnvioEntity>,
    private readonly contenidoService: ContenidoInformeService,
    private readonly usuariosService: UsuariosService,
    private readonly emailService: EmailService,
  ) {}

  onApplicationBootstrap() {
    if (!this.emailService.disponible) return;
    this.intervalo = setInterval(() => void this.revisar(), CADA_MINUTO_MS);
  }

  onApplicationShutdown() {
    clearInterval(this.intervalo);
  }

  async revisar(ahora = new Date()): Promise<void> {
    const finDeSemana = [0, 6].includes(ahora.getDay());
    // Un envío lento no debe solaparse con la revisión del minuto siguiente
    if (this.enviando || finDeSemana) return;
    this.enviando = true;
    try {
      const minutos = ahora.getHours() * 60 + ahora.getMinutes();
      const informes = await this.informeRepo.findBy({ activo: true });
      for (const informe of informes) {
        const [h, m] = informe.hora.split(':').map(Number);
        const pasados = minutos - (h * 60 + m);
        if (pasados < 0 || pasados >= MARGEN_MINUTOS) continue;
        if (informe.desde > fechaLocal(ahora)) continue;
        await this.enviar(informe, ahora);
      }
    } catch (err) {
      this.logger.error(
        `No se han podido enviar los informes diarios: ${(err as Error).message}`,
      );
    } finally {
      this.enviando = false;
    }
  }

  private async enviar(
    informe: InformeDiarioEntity,
    ahora: Date,
  ): Promise<void> {
    const envios = await this.envioRepo.findBy({ informeId: informe.id });
    const destinatarios = await this.usuariosService.findActivosByIds(
      informe.destinatarios,
    );
    for (const usuario of destinatarios) {
      const ultimo = envios.find((e) => e.usuarioId === usuario.id);
      if (ultimo && fechaLocal(ultimo.fecha) === hoy()) {
        const reintentar =
          ultimo.resultado === 'error' &&
          ahora.getTime() - ultimo.fecha.getTime() >= REINTENTO_MS;
        if (!reintentar) continue;
      }
      await this.envioRepo.save({
        informeId: informe.id,
        usuarioId: usuario.id,
        resultado: await this.enviarA(informe, usuario),
        fecha: new Date(),
      });
    }
  }

  /** Que falle uno no impide enviar los demás. */
  private async enviarA(
    informe: InformeDiarioEntity,
    usuario: UsuarioEntity,
  ): Promise<InformeDiarioEnvioEntity['resultado']> {
    try {
      const resumen = await this.contenidoService.preparar(
        informe,
        usuario,
        true,
      );
      if (!resumen) return 'sin_pendientes';
      return (await this.emailService.enviar(usuario, resumen))
        ? 'enviado'
        : 'error';
    } catch (err) {
      this.logger.error(
        `No se ha podido preparar el informe ${informe.id}: ${(err as Error).message}`,
      );
      return 'error';
    }
  }
}
