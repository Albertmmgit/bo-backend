import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { Repository } from 'typeorm';
import { puedeAsignarA } from '../auth/permisos';
import { AccionAutomatica, RESPONSABLE } from '../common/interfaces';
import {
  AutomatizacionEntity,
  ColumnaEntity,
  EtiquetaEntity,
  TableroEntity,
  UsuarioEntity,
} from '../database/entities';
import { CatalogoIncidenciasService } from '../incidencias/incidencias.service';
import { AsignacionService } from '../tarjetas/asignacion.service';
import { AccionDto, AutomatizacionDto } from './automatizacion.dto';

/** Alta, cambios y baja de las reglas de cada tablero. */
@Injectable()
export class AutomatizacionesService {
  constructor(
    @InjectRepository(AutomatizacionEntity)
    private readonly reglaRepo: Repository<AutomatizacionEntity>,
    @InjectRepository(TableroEntity)
    private readonly tableroRepo: Repository<TableroEntity>,
    @InjectRepository(ColumnaEntity)
    private readonly columnaRepo: Repository<ColumnaEntity>,
    @InjectRepository(EtiquetaEntity)
    private readonly etiquetaRepo: Repository<EtiquetaEntity>,
    private readonly asignacionService: AsignacionService,
    private readonly catalogoIncidencias: CatalogoIncidenciasService,
  ) {}

  /** En el orden en que se aplican. */
  async listar(tableroId: string): Promise<AutomatizacionEntity[]> {
    return this.reglaRepo.find({
      where: { tableroId },
      order: { fechaCreacion: 'ASC', id: 'ASC' },
    });
  }

  async crear(
    tableroId: string,
    dto: AutomatizacionDto,
    usuario: UsuarioEntity,
  ): Promise<AutomatizacionEntity> {
    return this.reglaRepo.save(
      this.reglaRepo.create({
        ...(await this.datosDe(tableroId, dto, usuario)),
        id: `auto-${randomUUID()}`,
        tableroId,
        activa: true,
        fechaCreacion: new Date(),
      }),
    );
  }

  async actualizar(
    tableroId: string,
    id: string,
    dto: AutomatizacionDto,
    usuario: UsuarioEntity,
  ): Promise<AutomatizacionEntity> {
    const regla = await this.buscar(tableroId, id);
    return this.reglaRepo.save(
      Object.assign(regla, await this.datosDe(tableroId, dto, usuario)),
    );
  }

  async activar(
    tableroId: string,
    id: string,
    activa: boolean,
  ): Promise<AutomatizacionEntity> {
    const regla = await this.buscar(tableroId, id);
    regla.activa = activa;
    return this.reglaRepo.save(regla);
  }

  async eliminar(tableroId: string, id: string): Promise<void> {
    const regla = await this.buscar(tableroId, id);
    await this.reglaRepo.delete(regla.id);
  }

  private async buscar(
    tableroId: string,
    id: string,
  ): Promise<AutomatizacionEntity> {
    const regla = await this.reglaRepo.findOneBy({ id, tableroId });
    if (!regla) throw new NotFoundException('Automatización no encontrada.');
    return regla;
  }

  private async datosDe(
    tableroId: string,
    { disparador, columnaId, dias, incidencia, acciones }: AutomatizacionDto,
    usuario: UsuarioEntity,
  ) {
    const tablero = await this.tableroRepo.findOneBy({ id: tableroId });
    if (!tablero) throw new NotFoundException('Tablero no encontrado.');

    const conDias = disparador === 'dias_en_columna';
    const conColumna = conDias || disparador === 'entra_columna';
    if (
      conColumna &&
      (!columnaId ||
        !(await this.columnaRepo.existsBy({
          id: columnaId,
          tablero: { id: tableroId },
        })))
    ) {
      throw new BadRequestException('Elige una columna de este tablero.');
    }

    if (conDias && dias == null) {
      throw new BadRequestException('Indica los días.');
    }

    if (disparador === 'incidencia' && incidencia) {
      await this.catalogoIncidencias.comprobar(tablero.tipo, incidencia);
    }

    const validadas: AccionAutomatica[] = [];
    for (const accion of acciones) {
      validadas.push(await this.validar(accion, tablero, usuario));
    }
    return {
      disparador,
      columnaId: conColumna ? columnaId : null,
      dias: conDias ? dias : null,
      incidencia: disparador === 'incidencia' ? (incidencia ?? null) : null,
      acciones: validadas,
      autorId: usuario.id,
      autorNombre: usuario.nombre,
    };
  }

  /** Comprueba que la acción está completa y deja solo los campos que usa. */
  private async validar(
    { tipo, etiquetaId, usuarioId, prioridad, dias, texto }: AccionDto,
    tablero: TableroEntity,
    usuario: UsuarioEntity,
  ): Promise<AccionAutomatica> {
    switch (tipo) {
      case 'poner_etiqueta':
      case 'quitar_etiqueta':
        if (
          !etiquetaId ||
          !(await this.etiquetaRepo.existsBy({ id: etiquetaId }))
        ) {
          throw new BadRequestException('Elige una etiqueta.');
        }
        return { tipo, etiquetaId };
      case 'prioridad':
        if (!prioridad) throw new BadRequestException('Elige una prioridad.');
        return { tipo, prioridad };
      case 'fecha_limite':
        if (dias == null) throw new BadRequestException('Indica los días.');
        return { tipo, dias };
      case 'quitar_responsable':
        return { tipo };
      case 'asignar':
        if (!usuarioId) throw new BadRequestException('Elige a una persona.');
        await this.exigirAcceso(usuarioId, tablero);
        return { tipo, usuarioId };
      case 'avisar':
        await this.exigirDestinatario(usuarioId, tablero);
        return { tipo, usuarioId: usuarioId!, texto: texto ?? '' };
      case 'crear_tarea': {
        if (!texto) throw new BadRequestException('Escribe qué hay que hacer.');
        if (dias == null) throw new BadRequestException('Indica los días.');
        const destino = await this.exigirDestinatario(usuarioId, tablero);
        if (destino && !puedeAsignarA(usuario, destino)) {
          throw new BadRequestException(
            'No puedes asignar tareas a esa persona.',
          );
        }
        return { tipo, usuarioId: usuarioId!, dias, texto };
      }
    }
  }

  /** Null si es quien lleve la tarjeta en ese momento. */
  private async exigirDestinatario(
    usuarioId: string | undefined,
    tablero: TableroEntity,
  ): Promise<UsuarioEntity | null> {
    if (!usuarioId) throw new BadRequestException('Elige a una persona.');
    if (usuarioId === RESPONSABLE) return null;
    return this.exigirAcceso(usuarioId, tablero);
  }

  /** Las reglas del tablero general pueden nombrar a gente de cualquier taller. */
  private exigirAcceso(
    usuarioId: string,
    { id, tipo, general }: TableroEntity,
  ): Promise<UsuarioEntity> {
    return this.asignacionService.exigirAsignable(
      usuarioId,
      tipo,
      general ? undefined : id,
    );
  }
}
