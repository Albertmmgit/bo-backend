import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EstanciaEntity } from '../database/entities';
import { Seccion } from '../common/interfaces';

export interface EstanciaInforme {
  tarjetaId: string;
  titulo: string;
  descripcion: string;
  tableroId: string;
  tableroNombre: string;
  columna: string;
  /** Posición de la columna en su tablero; null si ya no existe. */
  orden: number | null;
  desde: Date;
  hasta: Date | null;
  completa: boolean;
}

/** Como guarda TypeORM las fechas en SQLite. */
const enSqlite = (d: Date) =>
  d.toISOString().replace('T', ' ').replace('Z', '');

/** Cuánto lleva o ha pasado cada tarjeta en cada columna. */
@Injectable()
export class EstanciasService {
  constructor(
    @InjectRepository(EstanciaEntity)
    private readonly estanciaRepo: Repository<EstanciaEntity>,
  ) {}

  /**
   * Cierra las estancias de las tarjetas que ya no están en esa columna y abre las que
   * faltan. Se llama al cambiar una tarjeta y cada minuto, para incluir los cambios hechos
   * directamente en la base de datos.
   */
  async actualizar(): Promise<void> {
    const ahora = enSqlite(new Date());
    await this.estanciaRepo.query(
      `UPDATE estancias SET hasta = ?
       WHERE hasta IS NULL AND NOT EXISTS (
         SELECT 1 FROM tarjetas t
         WHERE t.id = estancias.tarjetaId AND t.archivada = 0
           AND t.columnaId = estancias.columnaId
       )`,
      [ahora],
    );
    await this.estanciaRepo.query(
      `INSERT INTO estancias (tarjetaId, tableroId, columnaId, columnaNombre, desde, completa)
       SELECT t.id, c.tableroId, c.id, c.nombre, ?, 1
       FROM tarjetas t JOIN columnas c ON c.id = t.columnaId
       WHERE t.archivada = 0 AND NOT EXISTS (
         SELECT 1 FROM estancias e WHERE e.tarjetaId = t.id AND e.hasta IS NULL
       )`,
      [ahora],
    );
  }

  /**
   * Tarjetas que están ahora en la columna y desde cuándo. Con una del tablero general, las
   * de esa columna en todos los talleres.
   */
  async enColumna(
    columnaId: string,
  ): Promise<Pick<EstanciaEntity, 'tarjetaId' | 'desde'>[]> {
    return this.estanciaRepo
      .createQueryBuilder('e')
      .select(['e.id', 'e.tarjetaId', 'e.desde'])
      .innerJoin('columnas', 'c', 'c.id = e.columnaId')
      .where('e.hasta IS NULL')
      .andWhere('(c.id = :columnaId OR c.comunId = :columnaId)', { columnaId })
      .getMany();
  }

  async paraInforme(seccion: Seccion): Promise<EstanciaInforme[]> {
    await this.actualizar();
    const { entities, raw } = await this.estanciaRepo
      .createQueryBuilder('e')
      .innerJoinAndSelect('e.tarjeta', 'tarjeta')
      .innerJoin('tableros', 'tablero', 'tablero.id = e.tableroId')
      .leftJoin('columnas', 'columna', 'columna.id = e.columnaId')
      .addSelect('tablero.nombre', 'tableroNombre')
      .addSelect('columna.nombre', 'columnaActual')
      .addSelect('columna.orden', 'columnaOrden')
      .where('tablero.tipo = :seccion', { seccion })
      .orderBy('e.id', 'ASC')
      .getRawAndEntities<{
        tableroNombre: string;
        columnaActual: string | null;
        columnaOrden: number | null;
      }>();
    return entities.map((e, i) => ({
      tarjetaId: e.tarjetaId,
      titulo: e.tarjeta!.titulo,
      descripcion: e.tarjeta!.descripcion ?? '',
      tableroId: e.tableroId,
      tableroNombre: raw[i].tableroNombre,
      columna: raw[i].columnaActual ?? e.columnaNombre,
      orden: raw[i].columnaOrden,
      desde: e.desde,
      hasta: e.hasta ?? null,
      completa: e.completa,
    }));
  }
}
