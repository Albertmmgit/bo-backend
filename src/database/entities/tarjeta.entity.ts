import {
  Entity,
  Column,
  Index,
  PrimaryColumn,
  ManyToOne,
  OneToMany,
} from 'typeorm';
import { ColumnaEntity } from './columna.entity';
import { ComentarioEntity } from './comentario.entity';
import { Etiqueta, Prioridad, UsuarioAsignado } from '../../common/interfaces';

// Para que las completadas, que se acumulan año tras año, no hagan lentos los listados
@Index(['archivada', 'fechaArchivado'])
@Index(['archivada', 'fechaPago', 'fechaArchivado'])
@Entity('tarjetas')
export class TarjetaEntity {
  @PrimaryColumn({ type: 'varchar', length: 50 })
  id: string;

  @Column({ type: 'varchar', length: 255 })
  titulo: string;

  @Column({ type: 'text', nullable: true })
  descripcion?: string;

  @Column({ type: 'text', nullable: true })
  descripcionDetalle?: string;

  @Column({ type: 'simple-json', nullable: true })
  etiquetas: Etiqueta[];

  @Column({ type: 'varchar', length: 20, default: 'media' })
  prioridad: Prioridad;

  @Column({ type: 'datetime' })
  fechaCreacion: Date;

  // AAAA-MM-DD. Sin fecha: no tiene plazo
  @Column({ type: 'varchar', length: 10, nullable: true })
  fechaLimite?: string | null;

  // Último cambio o comentario, para detectar las que están paradas
  @Column({ type: 'datetime', nullable: true })
  fechaActividad?: Date | null;

  // Sin uso: van por fecha. Se conserva por si la carga desde Excel la rellena
  @Column({ type: 'int', default: 0 })
  orden: number;

  @Column({ type: 'boolean', default: false })
  archivada: boolean;

  @Column({ type: 'datetime', nullable: true })
  fechaArchivado?: Date;

  @Column({ type: 'varchar', length: 50, nullable: true })
  origenTableroId?: string;

  @Column({ type: 'varchar', length: 150, nullable: true })
  origenTableroNombre?: string;

  @Column({ type: 'varchar', length: 150, nullable: true })
  origenColumnaNombre?: string;

  @Column({ type: 'varchar', length: 100, default: 'Sin incidencia' })
  incidencia?: string;

  @Column({ type: 'simple-json', nullable: true })
  asignadoA?: UsuarioAsignado | null;

  // Falso en las que se cargan directamente en la base de datos, hasta que se revisan
  @Column({ type: 'boolean', default: false, select: false })
  reglasAplicadas?: boolean;

  @Column({ type: 'varchar', length: 120, nullable: true })
  factura?: string;

  @Column({ type: 'varchar', length: 150, nullable: true })
  metodoTramitacion?: string;

  // A quién se factura
  @Column({ type: 'varchar', length: 150, default: '' })
  empresa?: string;

  // Sin fecha: pendiente de pago
  @Column({ type: 'datetime', nullable: true })
  fechaPago?: Date | null;

  @Column({ type: 'varchar', length: 150, default: '' })
  pagadaPor?: string;

  @Index()
  @ManyToOne(() => ColumnaEntity, (columna) => columna.tarjetas, {
    onDelete: 'CASCADE',
    nullable: true,
  })
  columna?: ColumnaEntity;

  @OneToMany(() => ComentarioEntity, (comentario) => comentario.tarjeta, {
    cascade: true,
    eager: true,
  })
  comentarios: ComentarioEntity[];
}
