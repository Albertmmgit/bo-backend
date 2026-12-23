import { Entity, Column, PrimaryColumn, ManyToOne, JoinColumn } from 'typeorm';
import { AutomatizacionEntity } from './automatizacion.entity';
import { TarjetaEntity } from './tarjeta.entity';

/** Reglas por tiempo ya aplicadas a cada tarjeta, para no repetirlas en cada revisión. */
@Entity('automatizaciones_aplicadas')
export class AutomatizacionAplicadaEntity {
  @PrimaryColumn({ type: 'varchar', length: 50 })
  reglaId: string;

  @PrimaryColumn({ type: 'varchar', length: 50 })
  tarjetaId: string;

  // La estancia en la columna o la fecha límite: si cambian, la regla vuelve a contar
  @PrimaryColumn({ type: 'varchar', length: 50 })
  clave: string;

  @Column({ type: 'datetime' })
  fecha: Date;

  @ManyToOne(() => AutomatizacionEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'reglaId' })
  regla?: AutomatizacionEntity;

  @ManyToOne(() => TarjetaEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tarjetaId' })
  tarjeta?: TarjetaEntity;
}
