import { Entity, Column, PrimaryColumn } from 'typeorm';
import { Seccion } from '../../common/interfaces';

export const CONTENIDOS_INFORME = [
  'tareas',
  'tarjetas',
  'paradas',
  'incidencias',
  'menciones',
] as const;
export type ContenidoInforme = (typeof CONTENIDOS_INFORME)[number];

export const ALCANCES_INFORME = ['propio', 'usuarios', 'seccion'] as const;
export type AlcanceInforme = (typeof ALCANCES_INFORME)[number];

/** Email de cada mañana laborable: quién lo recibe, qué incluye y de quién. */
@Entity('informes_diarios')
export class InformeDiarioEntity {
  @PrimaryColumn({ type: 'varchar', length: 50 })
  id: string;

  @Column({ type: 'varchar', length: 100 })
  nombre: string;

  @Column({ type: 'boolean', default: true })
  activo: boolean;

  // HH:MM
  @Column({ type: 'varchar', length: 5 })
  hora: string;

  @Column({ type: 'simple-json' })
  destinatarios: string[];

  @Column({ type: 'simple-json' })
  contenido: ContenidoInforme[];

  // «propio»: cada destinatario recibe lo suyo
  @Column({ type: 'varchar', length: 20 })
  alcance: AlcanceInforme;

  // Con alcance «usuarios», de quiénes
  @Column({ type: 'simple-json' })
  usuarios: string[];

  // Con alcance «seccion», de cuál
  @Column({ type: 'varchar', length: 20, nullable: true })
  seccion?: Seccion | null;

  // AAAA-MM-DD. Al guardarlo pasada la hora, el primer envío es al día siguiente
  @Column({ type: 'varchar', length: 10 })
  desde: string;
}

/** Último día que se ha tratado un informe para una persona, para no repetirlo. */
@Entity('informes_diarios_envios')
export class InformeDiarioEnvioEntity {
  @PrimaryColumn({ type: 'varchar', length: 50 })
  informeId: string;

  @PrimaryColumn({ type: 'varchar', length: 50 })
  usuarioId: string;

  @Column({ type: 'datetime' })
  fecha: Date;

  @Column({ type: 'varchar', length: 20 })
  resultado: 'enviado' | 'sin_pendientes' | 'error';
}
