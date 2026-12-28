import { randomUUID } from 'crypto';
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { enSerie } from '../common/en-serie';
import { PwaGarantiaEntity } from '../database/entities';
import { PwaDto } from './dto/pwa.dto';
import { EnviadosPorOr, GarantiasService } from './garantias.service';

export type PwaGarantia = PwaGarantiaEntity & {
  /** ESTADO DE OR GM: el de la reclamación con esa OR en Mecánica, o «NO ESTA». */
  estadoOrGm: string;
};

@Injectable()
export class PwaService {
  constructor(
    @InjectRepository(PwaGarantiaEntity)
    private readonly pwaRepo: Repository<PwaGarantiaEntity>,
    private readonly garantiasService: GarantiasService,
  ) {}

  async findAll(): Promise<PwaGarantia[]> {
    const [filas, enviados] = await Promise.all([
      this.pwaRepo.find({ order: { envioPwa: 'DESC', id: 'ASC' } }),
      this.garantiasService.enviadosPorOr(),
    ]);
    return filas.map((f) => this.conEstadoGm(f, enviados));
  }

  async crear(datos: PwaDto): Promise<PwaGarantia> {
    const { id } = await this.pwaRepo.save({
      ...datos,
      id: `pwa-${randomUUID()}`,
    });
    return this.findOne(id);
  }

  async actualizar(id: string, datos: PwaDto): Promise<PwaGarantia> {
    await this.findOne(id);
    await this.pwaRepo.save({ ...datos, id });
    return this.findOne(id);
  }

  async eliminar(id: string): Promise<{ success: boolean }> {
    const { affected } = await this.pwaRepo.delete(id);
    if (!affected) throw new NotFoundException(`PWA ${id} no encontrada`);
    return { success: true };
  }

  /** Las que ya están, con la misma OR y el mismo motivo y envío, no se repiten. */
  importar(items: PwaDto[]): Promise<{ creados: number; duplicados: number }> {
    return enSerie('importar pwa', async () => {
      const clave = (p: PwaDto) =>
        [p.or, p.motivo, p.envioPwa].map((v) => v ?? '').join('|');
      const vistas = new Set((await this.pwaRepo.find()).map(clave));
      const nuevas = items.filter((p) => {
        if (vistas.has(clave(p))) return false;
        vistas.add(clave(p));
        return true;
      });
      await this.pwaRepo.save(
        nuevas.map((p) => ({ ...p, id: `pwa-${randomUUID()}` })),
        { chunk: 100 },
      );
      return {
        creados: nuevas.length,
        duplicados: items.length - nuevas.length,
      };
    });
  }

  private async findOne(id: string): Promise<PwaGarantia> {
    const fila = await this.pwaRepo.findOneBy({ id });
    if (!fila) throw new NotFoundException(`PWA ${id} no encontrada`);
    return this.conEstadoGm(fila, await this.garantiasService.enviadosPorOr());
  }

  private conEstadoGm(
    fila: PwaGarantiaEntity,
    { reclamaciones }: EnviadosPorOr,
  ): PwaGarantia {
    return {
      ...fila,
      estadoOrGm: reclamaciones.get(fila.or.trim()) ?? 'NO ESTA',
    };
  }
}
