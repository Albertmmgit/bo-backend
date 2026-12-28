import { Entity, Unique } from 'typeorm';
import { ElementoCatalogo } from './elemento-catalogo';

/** Forma de tramitación que se puede elegir en las tarjetas de una sección. */
@Entity('formas_tramitacion')
@Unique(['seccion', 'descripcion'])
export class FormaTramitacionEntity extends ElementoCatalogo {}
