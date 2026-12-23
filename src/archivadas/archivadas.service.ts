import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TarjetaEntity } from '../database/entities';
import { Tarjeta } from '../common/interfaces';
import { IncidenciasTarjetaService } from '../tableros/incidencias-tarjeta.service';
import { EstanciasService } from '../tarjetas/estancias.service';
import { TablerosService } from '../tableros/tableros.service';

@Injectable()
export class ArchivadasService {
  constructor(
    @InjectRepository(TarjetaEntity)
    private readonly tarjetaRepo: Repository<TarjetaEntity>,
    private readonly tablerosService: TablerosService,
    private readonly incidenciasService: IncidenciasTarjetaService,
    private readonly estanciasService: EstanciasService,
  ) {}

  async findAll(tableroId?: string): Promise<Tarjeta[]> {
    if (tableroId) {
      return this.tarjetaRepo.find({
        where: { archivada: true, origenTableroId: tableroId },
        order: { fechaArchivado: 'DESC' },
        relations: ['comentarios'],
      });
    }
    return this.tarjetaRepo.find({
      where: { archivada: true },
      order: { fechaArchivado: 'DESC' },
      relations: ['comentarios'],
    });
  }

  async findById(id: string): Promise<TarjetaEntity> {
    const tarjeta = await this.tarjetaRepo.findOneBy({ id, archivada: true });
    if (!tarjeta) {
      throw new NotFoundException(`Tarjeta archivada ${id} no encontrada`);
    }
    return tarjeta;
  }

  /**
   * Guarda la tarjeta como está en la base de datos: quien la completa puede tener en
   * pantalla una versión anterior a los cambios de otros. Su incidencia sigue pendiente en
   * el seguimiento.
   */
  async archive(tableroId: string, tarjetaId: string): Promise<Tarjeta> {
    const { columna } =
      (await this.tarjetaRepo.findOne({
        where: {
          id: tarjetaId,
          archivada: false,
          columna: { tablero: { id: tableroId } },
        },
        relations: { columna: { tablero: true } },
        loadEagerRelations: false,
      })) ?? {};
    if (!columna) {
      throw new NotFoundException(`Tarjeta ${tarjetaId} no encontrada`);
    }

    await this.tarjetaRepo.update(tarjetaId, {
      archivada: true,
      fechaArchivado: new Date(),
      origenTableroId: columna.tablero.id,
      origenTableroNombre: columna.tablero.nombre,
      origenColumnaNombre: columna.nombre,
      columna: null as any, // Quitar la vinculación con la columna del tablero activo
    });
    await this.estanciasService.actualizar();
    return this.tarjetaRepo.findOneByOrFail({ id: tarjetaId });
  }

  async restore(tarjetaId: string, tableroId: string): Promise<Tarjeta> {
    const tarjeta = await this.tarjetaRepo.findOne({
      where: { id: tarjetaId, archivada: true },
      relations: ['comentarios'],
    });
    if (!tarjeta) {
      throw new NotFoundException(`Tarjeta archivada ${tarjetaId} no encontrada`);
    }

    const tablero = await this.tablerosService.findById(tableroId);
    let columnaDestino = tablero.columnas.find(
      (c) => c.nombre === tarjeta.origenColumnaNombre,
    );
    if (!columnaDestino && tablero.columnas.length) {
      columnaDestino = tablero.columnas[0];
    }

    tarjeta.archivada = false;
    tarjeta.reglasAplicadas = true; // No es nueva para las automatizaciones
    tarjeta.fechaArchivado = null as any;
    tarjeta.fechaActividad = new Date();
    // Si la incidencia se resolvió mientras estaba completada, no debe volver con ella
    if (!(await this.incidenciasService.buscarPendiente(tarjetaId))) {
      tarjeta.incidencia = 'Sin incidencia';
    }
    if (columnaDestino) {
      tarjeta.columna = { id: columnaDestino.id } as any;
    }

    await this.tarjetaRepo.save(tarjeta);
    await this.estanciasService.actualizar();
    return tarjeta;
  }

  /** Marca o desmarca como pagada una tarjeta completada. */
  async marcarPago(id: string, pagada: boolean, usuario: string) {
    const pago = {
      fechaPago: pagada ? new Date() : null,
      pagadaPor: pagada ? usuario : '',
    };
    const res = await this.tarjetaRepo.update({ id, archivada: true }, pago);
    if (!res.affected) {
      throw new NotFoundException(`Tarjeta archivada ${id} no encontrada`);
    }
    return pago;
  }

  async delete(id: string): Promise<{ success: boolean }> {
    const res = await this.tarjetaRepo.delete({ id, archivada: true });
    if (!res.affected) {
      throw new NotFoundException(`Tarjeta archivada ${id} no encontrada`);
    }
    return { success: true };
  }
}
