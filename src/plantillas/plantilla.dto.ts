import { Transform } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { SECCIONES, Seccion } from '../common/interfaces';
import { recortar } from '../common/recortar';

export class PlantillaDto {
  /** Null: para todas las secciones. */
  @IsOptional()
  @IsIn(SECCIONES, { message: 'La sección no es válida.' })
  seccion?: Seccion | null;

  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'La plantilla necesita un nombre.' })
  @MaxLength(80, { message: 'El nombre es demasiado largo.' })
  titulo: string;

  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'Escribe el texto de la plantilla.' })
  @MaxLength(1000, { message: 'Como máximo, 1000 caracteres.' })
  texto: string;
}
