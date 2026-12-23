import { Entity, Column, PrimaryColumn, OneToMany } from 'typeorm';
import { ColumnaEntity } from './columna.entity';

@Entity('tableros')
export class TableroEntity {
  @PrimaryColumn({ type: 'varchar', length: 50 })
  id: string;

  @Column({ type: 'varchar', length: 150 })
  nombre: string;

  @Column({ type: 'text', nullable: true })
  descripcion: string;

  @Column({ type: 'varchar', length: 30, default: '#3b82f6' })
  color: string;

  @Column({ type: 'varchar', length: 30, default: '#1d4ed8' })
  colorDark: string;

  @Column({ type: 'varchar', length: 10, default: '📋' })
  icono: string;

  @Column({ type: 'varchar', length: 20, default: 'carroceria' })
  tipo: 'carroceria' | 'renting';

  /** Muestra las tarjetas de todos los tableros de su sección, que siguen estando en el suyo. */
  @Column({ type: 'boolean', default: false })
  general: boolean;

  @OneToMany(() => ColumnaEntity, (columna) => columna.tablero, {
    cascade: true,
    eager: true,
  })
  columnas: ColumnaEntity[];
}
