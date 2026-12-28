import { Entity, Column, PrimaryColumn, OneToMany, Index } from 'typeorm';
import { AvisoResuelta } from '../../common/interfaces';
import { ComentarioEntity } from './comentario.entity';

/**
 * La hoja «incidencias» del Excel de garantías. Las columnas con fórmula no se guardan: se
 * calculan al leerla (garantias/reglas.ts).
 */
@Entity('incidencias_garantia')
export class IncidenciaGarantiaEntity {
  @PrimaryColumn({ type: 'varchar', length: 50 })
  id: string;

  // Nº del expediente en el que se anotó; vacío si se anotó solo con la OR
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
  listo: boolean;

  @Column({ type: 'varchar', length: 30, default: '' })
  fechaResolucion: string;

  @Column({ type: 'varchar', length: 30, default: '' })
  ultimoFichaje: string;

  @Column({ type: 'text', default: '' })
  observaciones: string;

  @Column({ type: 'boolean', default: false })
  incidenciaComunicada: boolean;

  // Backoffice lo confirma marcando LISTO
  @Column({ type: 'simple-json', nullable: true })
  avisoResuelta?: AvisoResuelta | null;

  @OneToMany(() => ComentarioEntity, (comentario) => comentario.incidencia)
  comentarios: ComentarioEntity[];
}
