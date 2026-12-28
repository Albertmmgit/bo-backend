import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { CatalogoService } from '../catalogos/catalogo.service';
import { Seccion } from '../common/interfaces';
import { FormaTramitacionEntity } from '../database/entities';

/** Formas de tramitación que se pueden elegir en las tarjetas de cada sección. */
@Injectable()
export class CatalogoTramitacionesService extends CatalogoService {
  protected readonly singular = 'forma de tramitación';
  protected readonly plural = 'formas de tramitación';
  protected readonly prefijoId = 'ft-';
  protected readonly secciones: Seccion[] = ['renting', 'carroceria'];

  constructor(
    @InjectRepository(FormaTramitacionEntity)
    protected readonly repo: Repository<FormaTramitacionEntity>,
  ) {
    super();
  }

  /**
   * La que ya tiene la tarjeta se acepta aunque se haya eliminado de la sección o venga de
   * una carga con otro nombre.
   */
  async comprobarCambio(
    seccion: Seccion,
    nueva: string | null | undefined,
    actual?: string | null,
  ): Promise<void> {
    if (nueva && nueva !== actual) await this.comprobar(seccion, nueva);
  }

  protected cambiarAnotadas(
    manager: EntityManager,
    seccion: Seccion,
    anterior: string,
    nueva: string,
  ): Promise<void> {
    return this.cambiarEnTarjetas(
      manager,
      'metodoTramitacion',
      seccion,
      anterior,
      nueva,
    );
  }
}
