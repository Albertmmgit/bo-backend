import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { Repository } from 'typeorm';
import { HistorialTarjetaEntity } from '../database/entities';

@Injectable()
export class HistorialService {
  constructor(
    @InjectRepository(HistorialTarjetaEntity)
    private readonly historialRepo: Repository<HistorialTarjetaEntity>,
  ) {}

  async anotar(
    tarjetaId: string,
    texto: string,
    autor = '',
    automatico = false,
  ): Promise<void> {
    await this.historialRepo.insert({
      id: `hist-${randomUUID()}`,
      tarjetaId,
      fecha: new Date(),
      texto,
      autor,
      automatico,
    });
  }

  /** Lo más reciente primero. */
  async listar(tarjetaId: string): Promise<HistorialTarjetaEntity[]> {
    return this.historialRepo
      .createQueryBuilder('h')
      .where('h.tarjetaId = :tarjetaId', { tarjetaId })
      .orderBy('h.fecha', 'DESC')
      .addOrderBy('h.rowid', 'DESC')
      .take(100)
      .getMany();
  }
}
