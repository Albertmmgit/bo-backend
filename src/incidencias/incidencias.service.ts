import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { exigirEditar, exigirVer, seccionDeTablero } from '../auth/permisos';
import { enSerie } from '../common/en-serie';
import { Seccion, SIN_INCIDENCIA } from '../common/interfaces';
import { nuevoId } from '../common/nuevo-id';
import {
  AutomatizacionEntity,
  IncidenciaEntity,
  IncidenciaGarantiaEntity,
  IncidenciaTarjetaEntity,
  TarjetaEntity,
  UsuarioEntity,
} from '../database/entities';
import { CrearIncidenciaDto } from './incidencia.dto';

const igual = (a: string, b: string) =>
  a.localeCompare(b, 'es', { sensitivity: 'base' }) === 0;

/** Incidencias que se pueden anotar en cada sección. */
@Injectable()
export class CatalogoIncidenciasService {
  constructor(
    @InjectRepository(IncidenciaEntity)
    private readonly incidenciaRepo: Repository<IncidenciaEntity>,
  ) {}

  async listar(
    seccion: Seccion,
    usuario: UsuarioEntity,
  ): Promise<IncidenciaEntity[]> {
    exigirVer(usuario, seccion);
    const incidencias = await this.incidenciaRepo.findBy({ seccion });
    return incidencias.sort((a, b) =>
      a.descripcion.localeCompare(b.descripcion, 'es'),
    );
  }

  crear(
    { descripcion, seccion }: CrearIncidenciaDto,
    usuario: UsuarioEntity,
  ): Promise<IncidenciaEntity> {
    exigirEditar(usuario, seccion);
    return enSerie(`catálogo ${seccion}`, async () => {
      await this.comprobarLibre(seccion, descripcion);
      return this.incidenciaRepo.save({
        id: nuevoId('ti-'),
        descripcion,
        seccion,
      });
    });
  }

  /** Cambia también lo que ya está anotado y las automatizaciones que la usan. */
  async actualizar(
    id: string,
    descripcion: string,
    usuario: UsuarioEntity,
  ): Promise<IncidenciaEntity> {
    const { seccion } = await this.buscar(id);
    exigirEditar(usuario, seccion);
    return enSerie(`catálogo ${seccion}`, async () => {
      const incidencia = await this.buscar(id);
      await this.comprobarLibre(seccion, descripcion, id);
      await this.incidenciaRepo.manager.transaction(async (manager) => {
        await manager.update(IncidenciaEntity, id, { descripcion });
        await this.cambiarAnotadas(
          manager,
          seccion,
          incidencia.descripcion,
          descripcion,
        );
      });
      return { ...incidencia, descripcion };
    });
  }

  /** Lo ya anotado conserva su descripción. */
  async eliminar(id: string, usuario: UsuarioEntity): Promise<void> {
    const { seccion, descripcion } = await this.buscar(id);
    exigirEditar(usuario, seccion);
    const regla = (
      await this.reglasCon(this.incidenciaRepo.manager, seccion, descripcion)
    )[0];
    if (regla) {
      throw new ConflictException(
        `No se puede eliminar: la usa una automatización del tablero «${regla.tablero!.nombre}».`,
      );
    }
    await this.incidenciaRepo.delete(id);
  }

  /** Rechaza anotar una incidencia que no sea de la sección. */
  async comprobar(seccion: Seccion, descripcion: string): Promise<void> {
    if (!(await this.incidenciaRepo.existsBy({ seccion, descripcion }))) {
      throw new BadRequestException(
        `«${descripcion}» no está entre las incidencias de esta sección.`,
      );
    }
  }

  private async buscar(id: string): Promise<IncidenciaEntity> {
    const incidencia = await this.incidenciaRepo.findOneBy({ id });
    if (!incidencia) throw new NotFoundException('Incidencia no encontrada.');
    return incidencia;
  }

  private async comprobarLibre(
    seccion: Seccion,
    descripcion: string,
    id?: string,
  ): Promise<void> {
    const incidencias = await this.incidenciaRepo.findBy({ seccion });
    if (
      igual(descripcion, SIN_INCIDENCIA) ||
      incidencias.some((i) => i.id !== id && igual(i.descripcion, descripcion))
    ) {
      throw new ConflictException(`Ya existe la incidencia «${descripcion}».`);
    }
  }

  private async cambiarAnotadas(
    manager: EntityManager,
    seccion: Seccion,
    anterior: string,
    incidencia: string,
  ): Promise<void> {
    if (seccion === 'garantias') {
      await manager.update(
        IncidenciaGarantiaEntity,
        { incidencia: anterior },
        { incidencia },
      );
      return;
    }
    await manager.update(
      IncidenciaTarjetaEntity,
      { incidencia: anterior, tableroTipo: seccion },
      { incidencia },
    );
    // Las tarjetas completadas ya no están en una columna: se mira su tablero de origen
    const tarjetas = await manager.find(TarjetaEntity, {
      where: { incidencia: anterior },
      relations: { columna: { tablero: true } },
      loadEagerRelations: false,
    });
    const deLaSeccion = tarjetas.filter(
      (t) =>
        (t.columna?.tablero?.tipo ?? seccionDeTablero(t.origenTableroId)) ===
        seccion,
    );
    for (const { id } of deLaSeccion) {
      await manager.update(TarjetaEntity, id, { incidencia });
    }
    const reglas = await this.reglasCon(manager, seccion, anterior);
    if (reglas.length) {
      await manager.update(
        AutomatizacionEntity,
        { id: In(reglas.map((r) => r.id)) },
        { incidencia },
      );
    }
  }

  private async reglasCon(
    manager: EntityManager,
    seccion: Seccion,
    incidencia: string,
  ): Promise<AutomatizacionEntity[]> {
    if (seccion === 'garantias') return []; // No tiene tableros
    return manager.find(AutomatizacionEntity, {
      where: { incidencia, tablero: { tipo: seccion } },
      relations: { tablero: true },
      loadEagerRelations: false,
    });
  }
}
