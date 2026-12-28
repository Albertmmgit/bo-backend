import { Entity, Unique } from 'typeorm';
import { ElementoCatalogo } from './elemento-catalogo';

/** Incidencia que se puede anotar en las tarjetas o expedientes de una sección. */
@Entity('incidencias')
@Unique(['seccion', 'descripcion'])
export class IncidenciaEntity extends ElementoCatalogo {}
