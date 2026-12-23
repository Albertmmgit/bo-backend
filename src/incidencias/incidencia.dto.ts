import { Transform } from 'class-transformer';
import { IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { SECCIONES, Seccion } from '../common/interfaces';
import { recortar } from '../common/recortar';

/** La sección no se puede cambiar: solo se indica al crearla. */
export class ActualizarIncidenciaDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'Escribe la descripción de la incidencia.' })
  @MaxLength(100, { message: 'Como máximo, 100 caracteres.' })
  descripcion: string;
}

export class CrearIncidenciaDto extends ActualizarIncidenciaDto {
  @IsIn(SECCIONES, { message: 'La sección no es válida.' })
  seccion: Seccion;
}
