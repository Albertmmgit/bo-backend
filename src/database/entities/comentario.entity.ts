import { Entity, Column, Index, PrimaryColumn, ManyToOne } from 'typeorm';
import { TarjetaEntity } from './tarjeta.entity';
import { IncidenciaGarantiaEntity } from './incidencia-garantia.entity';
import { Mencion } from '../../common/interfaces';

@Entity('comentarios')
export class ComentarioEntity {
  @PrimaryColumn({ type: 'varchar', length: 50 })
  id: string;

  @Column({ type: 'varchar', length: 150 })
  autor: string;

  @Column({ type: 'varchar', length: 10, default: 'US' })
  iniciales: string;

  @Column({ type: 'varchar', length: 30, default: '#1a73e8' })
  colorAvatar: string;

  @Column({ type: 'text' })
  texto: string;

  @Column({ type: 'datetime' })
  fecha: Date;

  @Column({ type: 'simple-json', nullable: true })
  menciones?: Mencion[] | null;

  @Index()
  @ManyToOne(() => TarjetaEntity, (tarjeta) => tarjeta.comentarios, {
    onDelete: 'CASCADE',
  })
  tarjeta: TarjetaEntity;

  // Un comentario pertenece a una tarjeta o a una incidencia de garantía
  @Index()
  @ManyToOne(() => IncidenciaGarantiaEntity, (inc) => inc.comentarios, {
    onDelete: 'CASCADE',
  })
  incidencia: IncidenciaGarantiaEntity;
}
