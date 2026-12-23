import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { nuevoId } from '../common/nuevo-id';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { EtiquetaEntity, TarjetaEntity } from '../database/entities';
import { Etiqueta } from '../common/interfaces';
import { EtiquetaDto } from './etiqueta.dto';

const mismoTexto = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

@Injectable()
export class EtiquetasService {
  constructor(
    @InjectRepository(EtiquetaEntity)
    private readonly etiquetaRepo: Repository<EtiquetaEntity>,
  ) {}

  async findAll(): Promise<Etiqueta[]> {
    return this.etiquetaRepo.find();
  }

  async findById(id: string): Promise<Etiqueta> {
    const encontrada = await this.etiquetaRepo.findOne({ where: { id } });
    if (!encontrada) {
      throw new NotFoundException(`Etiqueta ${id} no encontrada`);
    }
    return encontrada;
  }

  async create({ texto, color }: EtiquetaDto): Promise<Etiqueta> {
    await this.comprobarTextoLibre(texto);
    const nueva = this.etiquetaRepo.create({
      id: nuevoId('e-'),
      texto,
      color,
    });
    return this.etiquetaRepo.save(nueva);
  }

  /** Cambia la etiqueta en el catálogo y en todas las tarjetas que la tienen. */
  async update(id: string, { texto, color }: EtiquetaDto): Promise<Etiqueta> {
    const anterior = await this.findById(id);
    await this.comprobarTextoLibre(texto, id);
    const nueva = { id, texto, color };
    await this.etiquetaRepo.manager.transaction(async (manager) => {
      await manager.update(EtiquetaEntity, id, { texto, color });
      await this.cambiarEnTarjetas(manager, anterior.texto, nueva);
    });
    return nueva;
  }

  /** Borra la etiqueta del catálogo y la quita de las tarjetas. */
  async delete(id: string): Promise<{ success: boolean }> {
    const { texto } = await this.findById(id);
    await this.etiquetaRepo.manager.transaction(async (manager) => {
      await manager.delete(EtiquetaEntity, id);
      await this.cambiarEnTarjetas(manager, texto, null);
    });
    return { success: true };
  }

  /**
   * Las tarjetas guardan una copia de sus etiquetas. Se buscan por el texto, que es único
   * en el catálogo: hay tarjetas antiguas cuyo id corresponde a otra etiqueta.
   */
  private async cambiarEnTarjetas(
    manager: EntityManager,
    texto: string,
    nueva: Etiqueta | null,
  ): Promise<void> {
    const tarjetas = await manager.find(TarjetaEntity, {
      select: { id: true, etiquetas: true },
      loadEagerRelations: false,
    });
    for (const { id, etiquetas } of tarjetas) {
      if (!etiquetas?.some((e) => mismoTexto(e.texto, texto))) continue;
      await manager.update(TarjetaEntity, id, {
        etiquetas: etiquetas.flatMap((e) =>
          mismoTexto(e.texto, texto) ? (nueva ? [nueva] : []) : [e],
        ),
      });
    }
  }

  private async comprobarTextoLibre(texto: string, id?: string): Promise<void> {
    const etiquetas = await this.etiquetaRepo.find();
    if (etiquetas.some((e) => e.id !== id && mismoTexto(e.texto, texto))) {
      throw new ConflictException(`Ya existe una etiqueta «${texto}».`);
    }
  }
}
