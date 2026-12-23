import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { obtenerIniciales } from '../common/iniciales';
import {
  NotificacionEntity,
  TareaEntity,
  UsuarioEntity,
} from '../database/entities';
import { EmailService } from './email.service';

export type DatosMencion = Pick<
  NotificacionEntity,
  | 'autorNombre'
  | 'autorIniciales'
  | 'autorColor'
  | 'texto'
  | 'tableroId'
  | 'tableroTipo'
  | 'tableroNombre'
  | 'tarjetaId'
  | 'tarjetaTitulo'
>;

@Injectable()
export class NotificacionesService {
  constructor(
    @InjectRepository(NotificacionEntity)
    private readonly notificacionRepo: Repository<NotificacionEntity>,
    private readonly emailService: EmailService,
  ) {}

  async listar(usuarioId: string) {
    const [items, noLeidas] = await Promise.all([
      this.notificacionRepo.find({
        where: { usuarioId },
        order: { fecha: 'DESC' },
        take: 30,
      }),
      this.notificacionRepo.count({ where: { usuarioId, leida: false } }),
    ]);
    return { items, noLeidas };
  }

  async marcarLeida(usuarioId: string, id: string) {
    // Filtrar por usuarioId impide tocar notificaciones ajenas
    const res = await this.notificacionRepo.update(
      { id, usuarioId },
      { leida: true },
    );
    if (!res.affected) {
      throw new NotFoundException(`Notificación ${id} no encontrada`);
    }
    return { success: true };
  }

  async marcarTodasLeidas(usuarioId: string) {
    await this.notificacionRepo.update(
      { usuarioId, leida: false },
      { leida: true },
    );
    return { success: true };
  }

  /** Avisa de algo sobre una tarea de la agenda, solo la primera vez que se envía esa clave. */
  async avisarTarea(
    usuarioId: string,
    clave: string,
    tarea: TareaEntity,
    datos: Pick<DatosMencion, 'texto' | 'autorNombre' | 'autorColor'>,
  ): Promise<void> {
    await this.avisarUnaVez(
      usuarioId,
      clave,
      {
        ...datos,
        autorIniciales: obtenerIniciales(datos.autorNombre),
        tableroId: 'tareas',
        tableroTipo: 'tareas',
        tableroNombre: 'Tareas',
        tarjetaId: tarea.id,
        tarjetaTitulo: tarea.titulo,
      },
      'tarea',
    );
  }

  async contarMencionesSinLeer(usuarioId: string): Promise<number> {
    return this.notificacionRepo.countBy({
      usuarioId,
      tipo: 'mencion',
      leida: false,
    });
  }

  /** Avisa solo la primera vez que se envía esa clave. Sin clave, siempre. */
  async avisarUnaVez(
    usuarioId: string,
    clave: string,
    datos: DatosMencion,
    tipo: 'plazo' | 'tarea' | 'tarjeta',
  ): Promise<void> {
    const { tarjetaId } = datos;
    if (
      clave &&
      (await this.notificacionRepo.existsBy({ usuarioId, tarjetaId, clave }))
    ) {
      return;
    }
    await this.notificacionRepo.save(
      this.notificacionRepo.create({
        ...datos,
        id: `ntf-${randomUUID()}`,
        usuarioId,
        tipo,
        clave,
        leida: false,
        fecha: new Date(),
      }),
    );
  }

  /** Devuelve si se ha pedido el envío por email a alguien. */
  async notificarMencion(
    destinatarios: UsuarioEntity[],
    datos: DatosMencion,
    enviarEmail: boolean,
  ): Promise<boolean> {
    if (!destinatarios.length) return false;

    const notificaciones = destinatarios.map((usuario) =>
      this.notificacionRepo.create({
        ...datos,
        id: `ntf-${randomUUID()}`,
        usuarioId: usuario.id,
        tipo: 'mencion',
        leida: false,
        fecha: new Date(),
      }),
    );
    await this.notificacionRepo.save(notificaciones);

    if (!enviarEmail || !this.emailService.disponible) return false;
    // Sin await: el servidor de correo no debe retrasar la respuesta
    destinatarios.forEach((usuario, i) => {
      void this.emailService.enviarMencion(usuario, notificaciones[i]);
    });
    return true;
  }
}
