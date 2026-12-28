import { Column, PrimaryColumn } from 'typeorm';
import { Seccion } from '../../common/interfaces';

/**
 * Valor que se puede elegir en una sección. Lo ya anotado guarda una copia de la
 * descripción: al eliminarlo de aquí, no cambia.
 */
export abstract class ElementoCatalogo {
  @PrimaryColumn({ type: 'varchar', length: 50 })
  id: string;

  @Column({ type: 'varchar', length: 100 })
  descripcion: string;

  @Column({ type: 'varchar', length: 20 })
  seccion: Seccion;
}
