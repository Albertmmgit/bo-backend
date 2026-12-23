import { Entity, Column, PrimaryColumn, OneToMany, Index } from 'typeorm';
import { AvisoResuelta } from '../../common/interfaces';
import { ComentarioEntity } from './comentario.entity';

@Entity('incidencias_garantia')
export class IncidenciaGarantiaEntity {
  @PrimaryColumn({ type: 'varchar', length: 50 })
  id: string;

  // Nº del expediente en el que se anotó; vacío en las incidencias antiguas
  @Index()
  @Column({ type: 'varchar', length: 50, default: '' })
  expediente: string;

  @Column({ type: 'varchar', length: 30 })
  fecha: string;

  @Column({ type: 'varchar', length: 30, default: '' })
  taller: string;

  // C: campaña · W: garantía mecánica
  @Column({ type: 'varchar', length: 1, default: 'W' })
  tipo: 'C' | 'W';

  @Column({ type: 'varchar', length: 50, default: '' })
  or: string;

  @Column({ type: 'varchar', length: 150 })
  incidencia: string;

  @Column({ type: 'varchar', length: 100, default: '' })
  comunicacion: string;

  @Column({ type: 'boolean', default: false })
  list: boolean;

  @Column({ type: 'varchar', length: 30, default: '' })
  fechaResolucion: string;

  @Column({ type: 'varchar', length: 50, default: '' })
  estadoCampana: string;

  @Column({ type: 'varchar', length: 50, default: '' })
  estadoGarantiaMecanica: string;

  @Column({ type: 'varchar', length: 30, default: '' })
  ultimoFichaje: string;

  @Column({ type: 'varchar', length: 50, default: 'PENDIENTE' })
  estado: string;

  @Column({ type: 'text', default: '' })
  observaciones: string;

  // Solo en las incidencias antiguas; si es null se calcula con las fechas
  @Column({ type: 'integer', nullable: true })
  tiempoDesdeNotificacion: number | null;

  @Column({ type: 'boolean', default: false })
  incidenciaComunicada: boolean;

  @Column({ type: 'boolean', default: false })
  caducada: boolean;

  // Backoffice lo confirma cambiando el estado
  @Column({ type: 'simple-json', nullable: true })
  avisoResuelta?: AvisoResuelta | null;

  @OneToMany(() => ComentarioEntity, (comentario) => comentario.incidencia)
  comentarios: ComentarioEntity[];
}
