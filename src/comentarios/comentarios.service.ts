import { obtenerIniciales } from '../common/iniciales';
import { Seccion } from '../common/interfaces';
import { randomUUID } from 'crypto';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ComentarioEntity, UsuarioEntity } from '../database/entities';
import {
  DatosMencion,
  NotificacionesService,
} from '../notificaciones/notificaciones.service';
import { UsuariosService } from '../usuarios/usuarios.service';
import { puedeVerEn } from '../auth/permisos';
import { CrearComentarioDto } from './dto/crear-comentario.dto';

export type AutorComentario = Pick<
  UsuarioEntity,
  'id' | 'nombre' | 'avatarColor'
>;

/** Dónde se escribe el comentario y qué se muestra en el aviso. */
export interface DestinoComentario {
  relacion: { tarjeta: { id: string } } | { incidencia: { id: string } };
  aviso: Pick<
    DatosMencion,
    'tableroId' | 'tableroNombre' | 'tarjetaId' | 'tarjetaTitulo'
  > & { tableroTipo: Seccion };
}

@Injectable()
export class ComentariosService {
  constructor(
    @InjectRepository(ComentarioEntity)
    private readonly comentarioRepo: Repository<ComentarioEntity>,
    private readonly notificacionesService: NotificacionesService,
    private readonly usuariosService: UsuariosService,
  ) {}

  /** Guarda el comentario y avisa a los usuarios mencionados. */
  async crear(
    dto: CrearComentarioDto,
    autor: AutorComentario,
    { relacion, aviso }: DestinoComentario,
  ): Promise<{ avisados: number; porEmail: boolean }> {
    // Solo cuentan los usuarios activos, con acceso a la tarjeta, cuyo @Nombre aparece en el texto
    const mencionados = (
      await this.usuariosService.findActivosByIds([
        ...new Set(dto.menciones ?? []),
      ])
    ).filter(
      (u) =>
        dto.texto.includes(`@${u.nombre}`) &&
        puedeVerEn(u, aviso.tableroTipo, aviso.tableroId),
    );

    const iniciales = obtenerIniciales(autor.nombre);

    // El autor sale del token, nunca del cuerpo de la petición
    await this.comentarioRepo.save(
      this.comentarioRepo.create({
        id: `cm-${randomUUID()}`,
        autor: autor.nombre,
        iniciales,
        colorAvatar: autor.avatarColor,
        texto: dto.texto,
        fecha: new Date(),
        menciones: mencionados.map(({ id, nombre }) => ({ id, nombre })),
        ...relacion,
      }),
    );

    const destinatarios = mencionados.filter((u) => u.id !== autor.id);
    const porEmail = await this.notificacionesService.notificarMencion(
      destinatarios,
      {
        ...aviso,
        autorNombre: autor.nombre,
        autorIniciales: iniciales,
        autorColor: autor.avatarColor,
        texto: dto.texto,
      },
      dto.enviarEmail ?? false,
    );
    return { avisados: destinatarios.length, porEmail };
  }
}
