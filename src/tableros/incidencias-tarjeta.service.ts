import { randomUUID } from 'crypto';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import {
  IncidenciaTarjetaEntity,
  TableroEntity,
  TarjetaEntity,
} from '../database/entities';
import { avisoVigente, Etiquetado, etiquetadosEn } from '../common/etiquetados';
import { enSerie } from '../common/en-serie';
import { sumarDias } from '../common/fechas';
import { AvisoResuelta, SIN_INCIDENCIA } from '../common/interfaces';
import { DIAS_INCIDENCIA_TARJETA } from '../common/plazos';

/** La incidencia y su comentario se guardan a la vez, y el comentario puede llegar antes. */
const MARGEN_AVISO_MS = 60_000;

/** Lo que muestra la pestaña de seguimiento: el registro más el estado actual de la tarjeta. */
export interface IncidenciaTarjeta extends IncidenciaTarjetaEntity {
  tarjetaSituacion: 'activa' | 'completada' | 'eliminada';
  /** AAAA-MM-DD, según el plazo de common/plazos.ts. */
  fechaLimite: string;
  asignadaA: string;
  asignadaAId: string;
  /** Personas avisadas en los comentarios desde que se detectó la incidencia. */
  etiquetados: Etiquetado[];
  comentarios: number;
  ultimoComentario: { autor: string; texto: string; fecha: Date } | null;
}

@Injectable()
export class IncidenciasTarjetaService {
  constructor(
    @InjectRepository(IncidenciaTarjetaEntity)
    private readonly incidenciaRepo: Repository<IncidenciaTarjetaEntity>,
    @InjectRepository(TarjetaEntity)
    private readonly tarjetaRepo: Repository<TarjetaEntity>,
    @InjectRepository(TableroEntity)
    private readonly tableroRepo: Repository<TableroEntity>,
  ) {}

  async listar(tipo?: 'carroceria' | 'renting'): Promise<IncidenciaTarjeta[]> {
    const incidencias = await this.incidenciaRepo.find({
      where: tipo ? { tableroTipo: tipo } : {},
      order: { fechaDeteccion: 'ASC' },
    });
    return this.conTarjeta(incidencias);
  }

  /**
   * Se llama al guardar una tarjeta. Anotar una incidencia abre el seguimiento, cambiarla
   * corrige el que está pendiente y volver a "Sin incidencia" lo da por resuelto.
   */
  async registrarCambio(
    tarjeta: Pick<TarjetaEntity, 'id' | 'titulo' | 'descripcion' | 'incidencia'>,
    anterior: string | undefined,
    tableroId: string,
    usuario = '',
  ): Promise<void> {
    const actual = tarjeta.incidencia || SIN_INCIDENCIA;
    if (actual === (anterior || SIN_INCIDENCIA)) return;
    // Dos cambios a la vez no deben abrir dos seguimientos
    await enSerie(`incidencia ${tarjeta.id}`, () =>
      this.registrar(tarjeta, actual, tableroId, usuario),
    );
  }

  private async registrar(
    tarjeta: Pick<TarjetaEntity, 'id' | 'titulo' | 'descripcion'>,
    actual: string,
    tableroId: string,
    usuario: string,
  ): Promise<void> {
    const pendiente = await this.buscarPendiente(tarjeta.id);
    if (actual === SIN_INCIDENCIA) {
      if (pendiente) await this.marcarResuelta(pendiente, usuario);
      return;
    }

    if (pendiente) {
      await this.incidenciaRepo.update(pendiente.id, { incidencia: actual });
      return;
    }

    const tablero = await this.tableroRepo.findOneBy({ id: tableroId });
    await this.incidenciaRepo.save(
      this.incidenciaRepo.create({
        id: `it-${randomUUID()}`,
        tarjetaId: tarjeta.id,
        tarjetaTitulo: tarjeta.titulo,
        tarjetaDescripcion: tarjeta.descripcion ?? '',
        tableroId,
        tableroNombre: tablero?.nombre ?? '',
        tableroTipo: tablero?.tipo ?? 'carroceria',
        incidencia: actual,
        fechaDeteccion: new Date(),
        detectadaPor: usuario,
      }),
    );
  }

  async cambiarEstado(
    id: string,
    estado: 'PENDIENTE' | 'RESUELTA',
    usuario: string,
  ): Promise<IncidenciaTarjeta> {
    const incidencia = await this.buscar(id);

    if (estado === 'RESUELTA') {
      if (incidencia.estado !== 'RESUELTA') {
        await this.marcarResuelta(incidencia, usuario);
        await this.actualizarTarjeta(incidencia.tarjetaId, SIN_INCIDENCIA);
      }
    } else if (incidencia.estado !== 'PENDIENTE') {
      if (await this.buscarPendiente(incidencia.tarjetaId)) {
        throw new ConflictException(
          'La tarjeta ya tiene otra incidencia pendiente',
        );
      }
      await this.incidenciaRepo.update(id, {
        estado,
        fechaResolucion: null,
        resueltaPor: '',
        avisoResuelta: null,
      });
      await this.actualizarTarjeta(
        incidencia.tarjetaId,
        incidencia.incidencia,
      );
    }

    const actualizada = await this.incidenciaRepo.findOneByOrFail({ id });
    return (await this.conTarjeta([actualizada]))[0];
  }

  async guardarAvisoResuelta(id: string, aviso: AvisoResuelta): Promise<void> {
    await this.incidenciaRepo.update(id, { avisoResuelta: aviso });
  }

  /** Al restaurar una tarjeta en otro tablero, su seguimiento la acompaña. */
  async cambiarTablero(
    tarjetaId: string,
    { id, nombre }: Pick<TableroEntity, 'id' | 'nombre'>,
  ): Promise<void> {
    await this.incidenciaRepo.update(
      { tarjetaId },
      { tableroId: id, tableroNombre: nombre },
    );
  }

  async buscar(id: string): Promise<IncidenciaTarjetaEntity> {
    const incidencia = await this.incidenciaRepo.findOneBy({ id });
    if (!incidencia) {
      throw new NotFoundException(`Incidencia ${id} no encontrada`);
    }
    return incidencia;
  }

  buscarPendiente(tarjetaId: string): Promise<IncidenciaTarjetaEntity | null> {
    return this.incidenciaRepo.findOneBy({ tarjetaId, estado: 'PENDIENTE' });
  }

  private async marcarResuelta(
    { id }: IncidenciaTarjetaEntity,
    usuario: string,
  ): Promise<void> {
    await this.incidenciaRepo.update(id, {
      estado: 'RESUELTA',
      fechaResolucion: new Date(),
      resueltaPor: usuario,
    });
  }

  /** Las tarjetas completadas no se tocan: conservan su incidencia para los informes. */
  private async actualizarTarjeta(
    id: string,
    incidencia: string,
  ): Promise<void> {
    await this.tarjetaRepo.update({ id, archivada: false }, { incidencia });
  }

  private async conTarjeta(
    incidencias: IncidenciaTarjetaEntity[],
  ): Promise<IncidenciaTarjeta[]> {
    const tarjetas = new Map(
      (
        await this.tarjetaRepo.find({
          where: { id: In(incidencias.map((i) => i.tarjetaId)) },
          relations: { comentarios: true },
        })
      ).map((t) => [t.id, t]),
    );

    return incidencias.map((inc) => {
      const tarjeta = tarjetas.get(inc.tarjetaId);
      const comentarios = tarjeta?.comentarios ?? [];
      const ultimo = comentarios.reduce<(typeof comentarios)[0] | null>(
        (a, c) => (!a || c.fecha > a.fecha ? c : a),
        null,
      );
      return {
        ...inc,
        // El título puede haber cambiado desde que se anotó
        tarjetaTitulo: tarjeta?.titulo ?? inc.tarjetaTitulo,
        tarjetaDescripcion: tarjeta?.descripcion ?? inc.tarjetaDescripcion,
        tarjetaSituacion: !tarjeta
          ? 'eliminada'
          : tarjeta.archivada
            ? 'completada'
            : 'activa',
        avisoResuelta: avisoVigente(inc.avisoResuelta, comentarios),
        fechaLimite: sumarDias(inc.fechaDeteccion, DIAS_INCIDENCIA_TARJETA),
        asignadaA: tarjeta?.asignadoA?.nombre ?? '',
        asignadaAId: tarjeta?.asignadoA?.id ?? '',
        etiquetados: etiquetadosEn(
          comentarios.filter(
            (c) =>
              c.fecha.getTime() >= inc.fechaDeteccion.getTime() - MARGEN_AVISO_MS,
          ),
        ),
        comentarios: comentarios.length,
        ultimoComentario: ultimo && {
          autor: ultimo.autor,
          texto: ultimo.texto,
          fecha: ultimo.fecha,
        },
      };
    });
  }
}
