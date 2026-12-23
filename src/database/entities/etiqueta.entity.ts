import { Entity, Column, PrimaryColumn } from 'typeorm';

@Entity('etiquetas')
export class EtiquetaEntity {
  @PrimaryColumn({ type: 'varchar', length: 50 })
  id: string;

  @Column({ type: 'varchar', length: 100 })
  texto: string;

  @Column({ type: 'varchar', length: 30, default: '#3b82f6' })
  color: string;
}
