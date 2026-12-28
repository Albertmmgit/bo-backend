import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { CatalogoService } from '../catalogos/catalogo.service';
import { SECCIONES, Seccion, SIN_INCIDENCIA } from '../common/interfaces';
import {
  AutomatizacionEntity,
  IncidenciaEntity,
  IncidenciaGarantiaEntity,
  IncidenciaTarjetaEntity,
} from '../database/entities';

/** Incidencias que se pueden anotar en cada sección. */
@Injectable()
export class CatalogoIncidenciasService extends CatalogoService {
  protected readonly singular = 'incidencia';
  protected readonly plural = 'incidencias';
  protected readonly prefijoId = 'ti-';
  protected readonly secciones = SECCIONES;
  protected readonly reservadas = [SIN_INCIDENCIA];

  constructor(
    @InjectRepository(IncidenciaEntity)
    protected readonly repo: Repository<IncidenciaEntity>,
  ) {
    super();
  }

  protected async comprobarSinUso({
    seccion,
    descripcion,
  }: IncidenciaEntity): Promise<void> {
    const [regla] = await this.reglasCon(
      this.repo.manager,
      seccion,
      descripcion,
    );
    if (regla) {
      throw new ConflictException(
        `No se puede eliminar: la usa una automatización del tablero «${regla.tablero!.nombre}».`,
      );
    }
  }

  /** También en las automatizaciones que la usan. */
  protected async cambiarAnotadas(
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
    await this.cambiarEnTarjetas(
      manager,
      'incidencia',
      seccion,
      anterior,
      incidencia,
    );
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
