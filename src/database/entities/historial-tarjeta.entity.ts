import {
  Entity,
  Column,
  PrimaryColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { TarjetaEntity } from './tarjeta.entity';

/** Movimientos, asignaciones y cambios automáticos de una tarjeta. */
@Entity('historial_tarjetas')
export class HistorialTarjetaEntity {
  @PrimaryColumn({ type: 'varchar', length: 50 })
  id: string;

  @Index()
  @Column({ type: 'varchar', length: 50 })
  tarjetaId: string;

  @ManyToOne(() => TarjetaEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tarjetaId' })
  tarjeta?: TarjetaEntity;

  @Column({ type: 'datetime' })
  fecha: Date;

  @Column({ type: 'text' })
  texto: string;

  // Persona que lo hizo o, si es automático, qué regla lo provocó
  @Column({ type: 'varchar', length: 255, default: '' })
  autor: string;

  @Column({ type: 'boolean', default: false })
  automatico: boolean;
}
