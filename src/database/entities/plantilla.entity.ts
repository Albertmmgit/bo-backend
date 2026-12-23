import { Entity, Column, PrimaryColumn } from 'typeorm';
import { Seccion } from '../../common/interfaces';

/** Texto habitual para los comentarios. */
@Entity('plantillas_mensaje')
export class PlantillaEntity {
  @PrimaryColumn({ type: 'varchar', length: 50 })
  id: string;

  // Vacía: para todas las secciones
  @Column({ type: 'varchar', length: 20, nullable: true })
  seccion?: Seccion | null;

  @Column({ type: 'varchar', length: 80 })
  titulo: string;

  // Admite datos entre llaves, como {matricula}, que rellena la pantalla
  @Column({ type: 'text' })
  texto: string;
}
