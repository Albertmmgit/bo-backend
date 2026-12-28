import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { EntityManager, Repository } from 'typeorm';
import { exigirEditar, exigirVer } from '../auth/permisos';
import { enSerie } from '../common/en-serie';
import { Seccion } from '../common/interfaces';
import { nuevoId } from '../common/nuevo-id';
import { UsuarioEntity } from '../database/entities';
import { ElementoCatalogo } from '../database/entities/elemento-catalogo';
import { CrearElementoDto } from './catalogo.dto';

const igual = (a: string, b: string) =>
  a.localeCompare(b, 'es', { sensitivity: 'base' }) === 0;

/** Valores que los administradores de cada sección ofrecen para elegir en ella. */
export abstract class CatalogoService {
  protected abstract readonly repo: Repository<ElementoCatalogo>;
  /** Cómo se llama lo que contiene, para los mensajes. */
  protected abstract readonly singular: string;
  protected abstract readonly plural: string;
  protected abstract readonly prefijoId: string;
  protected abstract readonly secciones: readonly Seccion[];
  /** Descripciones que ya significan otra cosa. */
  protected readonly reservadas: string[] = [];

  /** Lleva el cambio de una descripción a donde ya está anotada. */
  protected abstract cambiarAnotadas(
    manager: EntityManager,
    seccion: Seccion,
    anterior: string,
    nueva: string,
  ): Promise<void>;

  /** Lanza un error si algo impide eliminarlo. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected async comprobarSinUso(_elemento: ElementoCatalogo): Promise<void> {}

  async listar(
    seccion: Seccion,
    usuario: UsuarioEntity,
  ): Promise<ElementoCatalogo[]> {
    exigirVer(usuario, seccion);
    const elementos = await this.repo.findBy({ seccion });
    return elementos.sort((a, b) =>
      a.descripcion.localeCompare(b.descripcion, 'es'),
    );
  }

  crear(
    { descripcion, seccion }: CrearElementoDto,
    usuario: UsuarioEntity,
  ): Promise<ElementoCatalogo> {
    exigirEditar(usuario, seccion);
    if (!this.secciones.includes(seccion)) {
      throw new BadRequestException(`Esta sección no tiene ${this.plural}.`);
    }
    return this.enSuTurno(seccion, async () => {
      await this.comprobarLibre(seccion, descripcion);
      return this.repo.save({
        id: nuevoId(this.prefijoId),
        descripcion,
        seccion,
      });
    });
  }

  /** Cambia también lo que ya está anotado. */
  async actualizar(
    id: string,
    descripcion: string,
    usuario: UsuarioEntity,
  ): Promise<ElementoCatalogo> {
    const { seccion } = await this.buscar(id);
    exigirEditar(usuario, seccion);
    return this.enSuTurno(seccion, async () => {
      const elemento = await this.buscar(id);
      await this.comprobarLibre(seccion, descripcion, id);
      await this.repo.manager.transaction(async (manager) => {
        await manager.update(this.repo.target, id, { descripcion });
        await this.cambiarAnotadas(
          manager,
          seccion,
          elemento.descripcion,
          descripcion,
        );
      });
      return { ...elemento, descripcion };
    });
  }

  /** Lo ya anotado conserva su descripción. */
  async eliminar(id: string, usuario: UsuarioEntity): Promise<void> {
    const elemento = await this.buscar(id);
    exigirEditar(usuario, elemento.seccion);
    await this.comprobarSinUso(elemento);
    await this.repo.delete(id);
  }

  /** Rechaza anotar un valor que no sea de la sección. */
  async comprobar(seccion: Seccion, descripcion: string): Promise<void> {
    if (!(await this.repo.existsBy({ seccion, descripcion }))) {
      throw new BadRequestException(
        `«${descripcion}» no está entre las ${this.plural} de esta sección.`,
      );
    }
  }

  /** Cambia una columna de las tarjetas de la sección, en curso y completadas. */
  protected async cambiarEnTarjetas(
    manager: EntityManager,
    campo: 'incidencia' | 'metodoTramitacion',
    seccion: Seccion,
    anterior: string,
    nueva: string,
  ): Promise<void> {
    // Las completadas ya no están en una columna: se mira su tablero de origen
    await manager.query(
      `UPDATE tarjetas SET ${campo} = ?
       WHERE ${campo} = ? AND COALESCE(
         (SELECT t.tipo FROM columnas c JOIN tableros t ON t.id = c.tableroId
          WHERE c.id = tarjetas.columnaId),
         CASE WHEN origenTableroId GLOB 'r*' THEN 'renting' ELSE 'carroceria' END
       ) = ?`,
      [nueva, anterior, seccion],
    );
  }

  /** Dos cambios a la vez no deben dejar la misma descripción dos veces. */
  private enSuTurno<T>(seccion: Seccion, cambio: () => Promise<T>): Promise<T> {
    return enSerie(`${this.plural} ${seccion}`, cambio);
  }

  private async buscar(id: string): Promise<ElementoCatalogo> {
    const elemento = await this.repo.findOneBy({ id });
    if (!elemento) {
      throw new NotFoundException(`No se ha encontrado la ${this.singular}.`);
    }
    return elemento;
  }

  private async comprobarLibre(
    seccion: Seccion,
    descripcion: string,
    id?: string,
  ): Promise<void> {
    const elementos = await this.repo.findBy({ seccion });
    if (
      this.reservadas.some((r) => igual(r, descripcion)) ||
      elementos.some((e) => e.id !== id && igual(e.descripcion, descripcion))
    ) {
      throw new ConflictException(
        `Ya existe la ${this.singular} «${descripcion}».`,
      );
    }
  }
}
