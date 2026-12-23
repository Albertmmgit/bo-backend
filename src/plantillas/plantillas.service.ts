import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { IsNull, Repository } from 'typeorm';
import { esAdminGeneral, exigirVer, puedeEditar } from '../auth/permisos';
import { Seccion } from '../common/interfaces';
import { PlantillaEntity, UsuarioEntity } from '../database/entities';
import { PlantillaDto } from './plantilla.dto';

@Injectable()
export class PlantillasService {
  constructor(
    @InjectRepository(PlantillaEntity)
    private readonly plantillaRepo: Repository<PlantillaEntity>,
  ) {}

  /** Las de la sección y las comunes a todas. */
  async listar(
    seccion: Seccion,
    usuario: UsuarioEntity,
  ): Promise<PlantillaEntity[]> {
    exigirVer(usuario, seccion);
    const plantillas = await this.plantillaRepo.find({
      where: [{ seccion }, { seccion: IsNull() }],
    });
    return plantillas.sort((a, b) => a.titulo.localeCompare(b.titulo));
  }

  async crear(
    { seccion, titulo, texto }: PlantillaDto,
    usuario: UsuarioEntity,
  ): Promise<PlantillaEntity> {
    this.exigirGestionar(usuario, seccion);
    return this.plantillaRepo.save(
      this.plantillaRepo.create({
        id: `pla-${randomUUID()}`,
        seccion: seccion ?? null,
        titulo,
        texto,
      }),
    );
  }

  async actualizar(
    id: string,
    { seccion, titulo, texto }: PlantillaDto,
    usuario: UsuarioEntity,
  ): Promise<PlantillaEntity> {
    const plantilla = await this.buscar(id);
    this.exigirGestionar(usuario, plantilla.seccion);
    this.exigirGestionar(usuario, seccion);
    return this.plantillaRepo.save(
      Object.assign(plantilla, { seccion: seccion ?? null, titulo, texto }),
    );
  }

  async eliminar(id: string, usuario: UsuarioEntity): Promise<void> {
    const plantilla = await this.buscar(id);
    this.exigirGestionar(usuario, plantilla.seccion);
    await this.plantillaRepo.delete(id);
  }

  private async buscar(id: string): Promise<PlantillaEntity> {
    const plantilla = await this.plantillaRepo.findOneBy({ id });
    if (!plantilla) throw new NotFoundException('Plantilla no encontrada.');
    return plantilla;
  }

  /** Las comunes solo las cambia el administrador general. */
  private exigirGestionar(
    usuario: UsuarioEntity,
    seccion?: Seccion | null,
  ): void {
    if (seccion ? puedeEditar(usuario, seccion) : esAdminGeneral(usuario)) {
      return;
    }
    throw new ForbiddenException(
      seccion
        ? 'No puedes gestionar las plantillas de esta sección.'
        : 'Solo el administrador general gestiona las plantillas comunes.',
    );
  }
}
