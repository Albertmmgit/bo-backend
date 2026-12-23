import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { fechaLocal, hoy } from '../common/fechas';
import { TareaEntity } from '../database/entities';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { TareasService } from './tareas.service';

const CADA_MINUTO_MS = 60_000;

/** Recuerda cada tarea cuando llega su día y hora, y otra vez si se pasa el día sin hacerla. */
@Injectable()
export class RecordatoriosService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(RecordatoriosService.name);
  private intervalo?: NodeJS.Timeout;

  constructor(
    private readonly tareasService: TareasService,
    private readonly notificacionesService: NotificacionesService,
  ) {}

  onApplicationBootstrap() {
    this.intervalo = setInterval(() => void this.revisar(), CADA_MINUTO_MS);
  }

  onApplicationShutdown() {
    clearInterval(this.intervalo);
  }

  async revisar(): Promise<void> {
    try {
      for (const tarea of await this.tareasService.paraRecordar()) {
        const aviso = this.avisoDe(tarea);
        if (!aviso) continue;
        await this.notificacionesService.avisarTarea(
          tarea.asignadaAId,
          aviso.clave,
          tarea,
          {
            texto: aviso.texto,
            autorNombre: 'Recordatorio',
            autorColor: '#9e5b00',
          },
        );
      }
    } catch (err) {
      this.logger.error(
        `No se han podido enviar los recordatorios: ${(err as Error).message}`,
      );
    }
  }

  private avisoDe({ fecha, hora, fechaCreacion }: TareaEntity) {
    if (fecha < hoy()) {
      return {
        clave: `vencida:${fecha}`,
        texto: `Era para el ${fecha.split('-').reverse().join('/')} y sigue pendiente.`,
      };
    }
    if (!hora) {
      // Si se ha creado hoy mismo, ya la acaba de ver
      if (fechaLocal(fechaCreacion) === fecha) return null;
      return {
        clave: `recuerda:${fecha}`,
        texto: 'Tienes esta tarea para hoy.',
      };
    }
    const ahora = new Date().toTimeString().slice(0, 5);
    if (hora > ahora) return null;
    return {
      clave: `recuerda:${fecha}T${hora}`,
      texto: `Tienes esta tarea para hoy a las ${hora}.`,
    };
  }
}
