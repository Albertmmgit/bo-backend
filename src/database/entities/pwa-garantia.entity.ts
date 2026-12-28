import { Column, Entity, PrimaryColumn } from 'typeorm';

/** Las filas de la hoja «pwa» del Excel de garantías. */
@Entity('pwa_garantia')
export class PwaGarantiaEntity {
  @PrimaryColumn({ type: 'varchar', length: 50 })
  id: string;

  @Column({ type: 'varchar', length: 50, default: '' })
  or: string;

  @Column({ type: 'varchar', length: 30, default: '' })
  fechaOr: string;

  @Column({ type: 'varchar', length: 30, default: '' })
  envioPwa: string;

  @Column({ type: 'varchar', length: 30, default: '' })
  taller: string;

  @Column({ type: 'varchar', length: 30, default: '' })
  matricula: string;

  @Column({ type: 'varchar', length: 50, default: '' })
  bastidor: string;

  @Column({ type: 'text', default: '' })
  descripcion: string;

  @Column({ type: 'varchar', length: 150, default: '' })
  motivo: string;

  @Column({ type: 'float', default: 0 })
  costo: number;

  @Column({ type: 'varchar', length: 50, default: '' })
  estado: string;

  @Column({ type: 'varchar', length: 50, default: '' })
  numeroAutorizacion: string;

  @Column({ type: 'varchar', length: 30, default: '' })
  fechaAprobacion: string;

  @Column({ type: 'text', default: '' })
  detalle: string;

  @Column({ type: 'text', default: '' })
  observaciones: string;
}
