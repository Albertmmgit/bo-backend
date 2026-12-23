import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { IsNull, LessThanOrEqual, MoreThan, Repository } from 'typeorm';
import { esAdminGeneral, puedeAsignarA } from '../auth/permisos';
import { hoy } from '../common/fechas';
import { TareaEntity, UsuarioEntity } from '../database/entities';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { UsuariosService } from '../usuarios/usuarios.service';
import { TareaDto } from './tarea.dto';

/** Días que se siguen mostrando las tareas hechas. */
const DIAS_HECHAS = 7;

export interface Tarea extends TareaEntity {
  /** Si el usuario que la consulta puede cambiarla o eliminarla. */
  editable: boolean;
}

const enTexto = ({ fecha, hora }: TareaEntity): string =>
  fecha.split('-').reverse().join('/') + (hora ? ` a las ${hora}` : '');

const esPersonal = (t: TareaEntity) => t.creadaPorId === t.asignadaAId;

/** Quien la creó y los administradores generales, salvo recordatorios personales de otros. */
const puedeCambiar = (usuario: UsuarioEntity, t: TareaEntity): boolean =>
  esPersonal(t)
    ? t.creadaPorId === usuario.id
    : esAdminGeneral(usuario) ||
      (usuario.rol === 'Administrador de sección' &&
        t.creadaPorId === usuario.id);

@Injectable()
export class TareasService {
  constructor(
    @InjectRepository(TareaEntity)
    private readonly tareaRepo: Repository<TareaEntity>,
    private readonly usuariosService: UsuariosService,
    private readonly notificacionesService: NotificacionesService,
  ) {}

  /** Las suyas o, con `equipo`, también las que lleva la gente a la que puede asignar. */
  async listar(usuario: UsuarioEntity, equipo: boolean): Promise<Tarea[]> {
    if (equipo && usuario.rol === 'Usuario de sección') return [];
    const desde = new Date(Date.now() - DIAS_HECHAS * 86_400_000);
    const suyas = equipo ? {} : { asignadaAId: usuario.id };
    const tareas = await this.tareaRepo.find({
      where: [
        { ...suyas, fechaHecha: IsNull() },
        { ...suyas, fechaHecha: MoreThan(desde) },
      ],
      order: { fecha: 'ASC', hora: 'ASC', fechaCreacion: 'ASC' },
    });

    const visibles = equipo ? await this.delEquipo(usuario, tareas) : tareas;
    return visibles.map((t) => ({ ...t, editable: puedeCambiar(usuario, t) }));
  }

  /** Personas activas a las que puede asignar tareas, incluido él mismo. */
  async asignables(usuario: UsuarioEntity) {
    return (await this.usuariosService.findAll())
      .filter((u) => u.estado === 'Activo' && puedeAsignarA(usuario, u))
      .map(({ id, nombre, rol, seccion }) => ({ id, nombre, rol, seccion }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
  }

  async crear(dto: TareaDto, usuario: UsuarioEntity): Promise<Tarea> {
    const destino = await this.exigirAsignable(usuario, dto.asignadaAId);
    const tarea = await this.tareaRepo.save(
      this.tareaRepo.create({
        ...this.datosDe(dto),
        id: `tarea-${randomUUID()}`,
        asignadaAId: destino.id,
        asignadaANombre: destino.nombre,
        creadaPorId: usuario.id,
        creadaPorNombre: usuario.nombre,
        fechaCreacion: new Date(),
      }),
    );
    await this.avisarAsignada(tarea, usuario);
    return { ...tarea, editable: true };
  }

  /** La crea una automatización: avisa siempre a quien la recibe. */
  async crearAutomatica(
    datos: Omit<TareaEntity, 'id' | 'fechaCreacion' | 'fechaHecha'>,
  ): Promise<void> {
    const tarea = await this.tareaRepo.save(
      this.tareaRepo.create({
        ...datos,
        id: `tarea-${randomUUID()}`,
        fechaCreacion: new Date(),
      }),
    );
    await this.notificacionesService.avisarTarea(
      tarea.asignadaAId,
      `asignada:${Date.now()}`,
      tarea,
      {
        texto: `Tienes una tarea nueva para el ${enTexto(tarea)}.`,
        autorNombre: 'Automatización',
        autorColor: '#5856d6',
      },
    );
  }

  async actualizar(
    id: string,
    dto: TareaDto,
    usuario: UsuarioEntity,
  ): Promise<Tarea> {
    const tarea = await this.buscarEditable(id, usuario);
    const cambiaPersona = tarea.asignadaAId !== dto.asignadaAId;
    if (cambiaPersona) {
      const destino = await this.exigirAsignable(usuario, dto.asignadaAId);
      tarea.asignadaAId = destino.id;
      tarea.asignadaANombre = destino.nombre;
      // Si vuelve a quien la creó, no es un recordatorio personal: se la pone otro
      if (destino.id === tarea.creadaPorId && destino.id !== usuario.id) {
        tarea.creadaPorId = usuario.id;
        tarea.creadaPorNombre = usuario.nombre;
      }
    }
    await this.tareaRepo.save(Object.assign(tarea, this.datosDe(dto)));
    if (cambiaPersona) await this.avisarAsignada(tarea, usuario);
    return { ...tarea, editable: puedeCambiar(usuario, tarea) };
  }

  /** La completa quien la tiene asignada o quien puede cambiarla. Se avisa a la otra parte. */
  async marcarHecha(
    id: string,
    hecha: boolean,
    usuario: UsuarioEntity,
  ): Promise<Tarea> {
    const tarea = await this.tareaRepo.findOneBy({ id });
    const editable = !!tarea && puedeCambiar(usuario, tarea);
    if (!tarea || (tarea.asignadaAId !== usuario.id && !editable)) {
      throw new NotFoundException('Tarea no encontrada.');
    }
    if (hecha !== !!tarea.fechaHecha) {
      tarea.fechaHecha = hecha ? new Date() : null;
      await this.tareaRepo.save(tarea);
      const otra =
        usuario.id === tarea.asignadaAId
          ? tarea.creadaPorId
          : tarea.asignadaAId;
      await this.avisar(
        otra,
        tarea,
        usuario,
        `cambio:${Date.now()}`,
        hecha ? 'Ha marcado la tarea como hecha.' : 'Ha reabierto la tarea.',
      );
    }
    return { ...tarea, editable };
  }

  async eliminar(id: string, usuario: UsuarioEntity): Promise<void> {
    const tarea = await this.buscarEditable(id, usuario);
    await this.tareaRepo.delete(tarea.id);
  }

  /** Pendientes para hoy o de días anteriores. */
  async paraRecordar(): Promise<TareaEntity[]> {
    return this.tareaRepo.findBy({
      fechaHecha: IsNull(),
      fecha: LessThanOrEqual(hoy()),
    });
  }

  private datosDe({ titulo, notas, fecha, hora }: TareaDto) {
    return { titulo, notas: notas ?? '', fecha, hora: hora ?? null };
  }

  private async delEquipo(
    usuario: UsuarioEntity,
    tareas: TareaEntity[],
  ): Promise<TareaEntity[]> {
    const equipo = new Set(
      (await this.usuariosService.findAll())
        .filter((u) => puedeAsignarA(usuario, u))
        .map((u) => u.id),
    );
    return tareas.filter(
      (t) =>
        t.creadaPorId === usuario.id ||
        t.asignadaAId === usuario.id ||
        // Los recordatorios que cada uno se pone a sí mismo son privados
        (!esPersonal(t) &&
          (esAdminGeneral(usuario) || equipo.has(t.asignadaAId))),
    );
  }

  private async exigirAsignable(
    usuario: UsuarioEntity,
    id: string,
  ): Promise<UsuarioEntity> {
    const [destino] = await this.usuariosService.findActivosByIds([id]);
    if (!destino || !puedeAsignarA(usuario, destino)) {
      throw new ForbiddenException('No puedes asignar tareas a esa persona.');
    }
    return destino;
  }

  private async buscarEditable(
    id: string,
    usuario: UsuarioEntity,
  ): Promise<TareaEntity> {
    const tarea = await this.tareaRepo.findOneBy({ id });
    if (!tarea || !puedeCambiar(usuario, tarea)) {
      throw new NotFoundException('Tarea no encontrada.');
    }
    return tarea;
  }

  private avisarAsignada(tarea: TareaEntity, autor: UsuarioEntity) {
    return this.avisar(
      tarea.asignadaAId,
      tarea,
      autor,
      `asignada:${Date.now()}`,
      `Te ha asignado una tarea para el ${enTexto(tarea)}.`,
    );
  }

  private async avisar(
    usuarioId: string,
    tarea: TareaEntity,
    autor: UsuarioEntity,
    clave: string,
    texto: string,
  ): Promise<void> {
    if (usuarioId === autor.id) return;
    await this.notificacionesService.avisarTarea(usuarioId, clave, tarea, {
      texto,
      autorNombre: autor.nombre,
      autorColor: autor.avatarColor,
    });
  }
}
