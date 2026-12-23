import {
  Entity,
  Column,
  Index,
  PrimaryColumn,
  ManyToOne,
  OneToMany,
} from 'typeorm';
import { TableroEntity } from './tablero.entity';
import { TarjetaEntity } from './tarjeta.entity';

@Entity('columnas')
export class ColumnaEntity {
  @PrimaryColumn({ type: 'varchar', length: 50 })
  id: string;

  @Column({ type: 'varchar', length: 150 })
  nombre: string;

  @Column({ type: 'varchar', length: 30, default: '#64748b' })
  color: string;

  @Column({ type: 'int', default: 0 })
  orden: number;

  /** En los tableros de un taller, la columna del tablero general a la que corresponde. */
  @Index()
  @Column({ type: 'varchar', length: 50, nullable: true })
  comunId?: string | null;

  @Index()
  @ManyToOne(() => TableroEntity, (tablero) => tablero.columnas, {
    onDelete: 'CASCADE',
  })
  tablero: TableroEntity;

  @OneToMany(() => TarjetaEntity, (tarjeta) => tarjeta.columna, {
    cascade: true,
    eager: true,
  })
  tarjetas: TarjetaEntity[];
}
