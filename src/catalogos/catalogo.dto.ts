import { Transform } from 'class-transformer';
import { IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { SECCIONES, Seccion } from '../common/interfaces';
import { recortar } from '../common/recortar';

/** La sección no se puede cambiar: solo se indica al crearlo. */
export class ActualizarElementoDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'Escribe la descripción.' })
  @MaxLength(100, { message: 'Como máximo, 100 caracteres.' })
  descripcion: string;
}

export class CrearElementoDto extends ActualizarElementoDto {
  @IsIn(SECCIONES, { message: 'La sección no es válida.' })
  seccion: Seccion;
}
