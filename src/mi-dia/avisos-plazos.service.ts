import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { puedeEditar, puedeVerEn } from '../auth/permisos';
import { hoy, sumarDias } from '../common/fechas';
import { UsuarioEntity } from '../database/entities';
import {
  DatosMencion,
  NotificacionesService,
} from '../notificaciones/notificaciones.service';
import { UsuariosService } from '../usuarios/usuarios.service';
import { MiDiaService, responsablesDe } from './mi-dia.service';

const PRIMERA_REVISION_MS = 5_000;
const CADA_HORA_MS = 3_600_000;

interface Aviso {
  /** Cambia si se modifica la fecha límite, para volver a avisar. */
  clave: string;
  texto: string;
}

/** Avisa en la aplicación a cada responsable de lo que vence, ha vencido o está parado. */
@Injectable()
export class AvisosPlazosService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(AvisosPlazosService.name);
  private primera?: NodeJS.Timeout;
  private intervalo?: NodeJS.Timeout;

  constructor(
    private readonly miDiaService: MiDiaService,
    private readonly notificacionesService: NotificacionesService,
    private readonly usuariosService: UsuariosService,
  ) {}

  onApplicationBootstrap() {
    // Con un margen para que la base de datos termine de prepararse
    this.primera = setTimeout(() => void this.revisar(), PRIMERA_REVISION_MS);
    this.intervalo = setInterval(() => void this.revisar(), CADA_HORA_MS);
  }

  onApplicationShutdown() {
    clearTimeout(this.primera);
    clearInterval(this.intervalo);
  }

  async revisar(): Promise<void> {
    try {
      const [tarjetas, incidencias] = await Promise.all([
        this.miDiaService.tarjetasPendientes(),
        this.miDiaService.incidenciasPendientes(),
      ]);

      for (const t of tarjetas) {
        if (!t.asignadaA) continue;
        const avisos = [this.avisoDePlazo('La tarjeta', t.fechaLimite)];
        if (t.diasParada) {
          avisos.push({
            clave: `parada:${t.fechaActividad.toISOString()}`,
            texto: `La tarjeta lleva ${t.diasParada} días sin cambios en «${t.columna}».`,
          });
        }
        await this.avisar(
          [t.asignadaA.id],
          (u) => puedeVerEn(u, t.seccion, t.tableroId),
          avisos,
          {
            tableroId: t.tableroId,
            tableroTipo: t.seccion,
            tableroNombre: t.tableroNombre,
            tarjetaId: t.id,
            tarjetaTitulo: t.titulo,
          },
        );
      }

      for (const i of incidencias) {
        const enGarantias = i.seccion === 'garantias';
        // Una tarjeta completada no se puede abrir desde el aviso
        if (!enGarantias && !i.tarjetaId) continue;
        const aviso = this.avisoDePlazo(
          `La incidencia «${i.incidencia}»`,
          i.fechaLimite,
        );
        await this.avisar(
          responsablesDe(i),
          // Si ya han avisado de que está resuelta, solo falta que backoffice la cierre
          (u) =>
            i.avisoResuelta
              ? puedeEditar(u, i.seccion)
              : puedeVerEn(u, i.seccion, i.tableroId),
          [aviso && { ...aviso, clave: `incidencia-${aviso.clave}` }],
          {
            tableroId: enGarantias ? 'garantias' : i.tableroId,
            tableroTipo: i.seccion,
            tableroNombre: i.tableroNombre,
            tarjetaId: enGarantias ? i.id : i.tarjetaId,
            tarjetaTitulo: i.titulo,
          },
        );
      }
    } catch (err) {
      this.logger.error(
        `No se han podido revisar los plazos: ${(err as Error).message}`,
      );
    }
  }

  /** Desde el día anterior al vencimiento, y otra vez cuando ya ha pasado. */
  private avisoDePlazo(
    sujeto: string,
    fechaLimite: string | null,
  ): Aviso | null {
    if (!fechaLimite) return null;
    const ahora = hoy();
    if (fechaLimite < ahora) {
      const fecha = fechaLimite.split('-').reverse().join('/');
      return {
        clave: `vencida:${fechaLimite}`,
        texto: `${sujeto} venció el ${fecha}.`,
      };
    }
    if (fechaLimite > sumarDias(ahora, 1)) return null;
    return {
      clave: `vence:${fechaLimite}`,
      texto: `${sujeto} vence ${fechaLimite === ahora ? 'hoy' : 'mañana'}.`,
    };
  }

  private async avisar(
    ids: string[],
    tieneAcceso: (usuario: UsuarioEntity) => boolean,
    avisos: (Aviso | null)[],
    destino: Pick<
      DatosMencion,
      | 'tableroId'
      | 'tableroTipo'
      | 'tableroNombre'
      | 'tarjetaId'
      | 'tarjetaTitulo'
    >,
  ): Promise<void> {
    const pendientes = avisos.filter((a): a is Aviso => a !== null);
    if (!pendientes.length || !ids.length) return;

    const usuarios: UsuarioEntity[] =
      await this.usuariosService.findActivosByIds(ids);
    for (const usuario of usuarios.filter(tieneAcceso)) {
      for (const { clave, texto } of pendientes) {
        await this.notificacionesService.avisarUnaVez(
          usuario.id,
          clave,
          {
            ...destino,
            texto,
            autorNombre: 'Plazos',
            autorIniciales: '⏰',
            autorColor: '#9e5b00',
          },
          'plazo',
        );
      }
    }
  }
}
