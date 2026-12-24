import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { TarjetaEntity } from './tarjeta.entity';

/** Tiempo que pasa una tarjeta en una columna cada vez que entra en ella. */
@Entity('estancias')
export class EstanciaEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column({ type: 'varchar', length: 50 })
  tarjetaId: string;

  @ManyToOne(() => TarjetaEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tarjetaId' })
  tarjeta?: TarjetaEntity;

  @Column({ type: 'varchar', length: 50 })
  tableroId: string;

  // Con su nombre, por si la columna se elimina después
  @Column({ type: 'varchar', length: 50 })
  columnaId: string;

  @Column({ type: 'varchar', length: 150 })
  columnaNombre: string;

  @Column({ type: 'datetime' })
  desde: Date;

  // Vacía mientras sigue en la columna
  @Index()
  @Column({ type: 'datetime', nullable: true })
  hasta?: Date | null;

  // Falso si ya estaba en la columna cuando se empezó a medir: su duración real es mayor
  @Column({ type: 'boolean', default: true })
  completa: boolean;
}
