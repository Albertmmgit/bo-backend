import { Entity, Column, PrimaryColumn, Unique } from 'typeorm';
import { Seccion } from '../../common/interfaces';

/**
 * Incidencia que se puede anotar en las tarjetas o expedientes de una sección. Lo anotado
 * guarda una copia de la descripción: al eliminarla de aquí, no cambia.
 */
@Entity('incidencias')
@Unique(['seccion', 'descripcion'])
export class IncidenciaEntity {
  @PrimaryColumn({ type: 'varchar', length: 50 })
  id: string;

  @Column({ type: 'varchar', length: 100 })
  descripcion: string;

  @Column({ type: 'varchar', length: 20 })
  seccion: Seccion;
}
