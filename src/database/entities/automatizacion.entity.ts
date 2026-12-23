import {
  Entity,
  Column,
  PrimaryColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import {
  AccionAutomatica,
  Disparador,
  TipoIncidencia,
} from '../../common/interfaces';
import { ColumnaEntity } from './columna.entity';
import { TableroEntity } from './tablero.entity';

/** Regla de un tablero: cuando pasa algo con una tarjeta, se hacen unas acciones. */
@Entity('automatizaciones')
export class AutomatizacionEntity {
  @PrimaryColumn({ type: 'varchar', length: 50 })
  id: string;

  @Index()
  @Column({ type: 'varchar', length: 50 })
  tableroId: string;

  @ManyToOne(() => TableroEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tableroId' })
  tablero?: TableroEntity;

  @Column({ type: 'boolean', default: true })
  activa: boolean;

  @Column({ type: 'varchar', length: 30 })
  disparador: Disparador;

  // Con los disparadores entra_columna y dias_en_columna. Al eliminar la columna se elimina la regla
  @Column({ type: 'varchar', length: 50, nullable: true })
  columnaId?: string | null;

  @ManyToOne(() => ColumnaEntity, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'columnaId' })
  columna?: ColumnaEntity | null;

  // Solo con el disparador dias_en_columna
  @Column({ type: 'integer', nullable: true })
  dias?: number | null;

  // Solo con el disparador incidencia; vacía, cualquiera
  @Column({ type: 'varchar', length: 100, nullable: true })
  incidencia?: TipoIncidencia | null;

  @Column({ type: 'simple-json' })
  acciones: AccionAutomatica[];

  // Último que la guardó: consta como autor de las tareas que crea
  @Column({ type: 'varchar', length: 50 })
  autorId: string;

  @Column({ type: 'varchar', length: 150 })
  autorNombre: string;

  @Column({ type: 'datetime' })
  fechaCreacion: Date;
}
