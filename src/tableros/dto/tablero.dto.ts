import { Transform } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsHexColor,
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
} from 'class-validator';
import { Omitible } from '../../common/omitible';
import { recortar } from '../../common/recortar';

export class ColumnaDto {
  @Omitible()
  @IsString()
  @MaxLength(50)
  id?: string;

  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'La columna necesita un nombre.' })
  @MaxLength(150, { message: 'El nombre de la columna es demasiado largo.' })
  nombre: string;

  @Omitible()
  @IsHexColor({ message: 'El color no es válido.' })
  color?: string;
}

export class ActualizarColumnaDto {
  @Omitible()
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'La columna necesita un nombre.' })
  @MaxLength(150, { message: 'El nombre de la columna es demasiado largo.' })
  nombre?: string;

  @Omitible()
  @IsHexColor({ message: 'El color no es válido.' })
  color?: string;
}

export class OrdenColumnasDto {
  /** Ids de todas las columnas del tablero, en el orden nuevo. */
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  columnas: string[];
}

export class ActualizarTableroDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'El tablero necesita un nombre.' })
  @MaxLength(150, { message: 'El nombre del tablero es demasiado largo.' })
  nombre: string;

  @Omitible()
  @Transform(recortar)
  @IsString()
  @MaxLength(2000, { message: 'La descripción es demasiado larga.' })
  descripcion?: string;

  @Omitible()
  @IsHexColor({ message: 'El color no es válido.' })
  color?: string;

  @Omitible()
  @IsHexColor({ message: 'El color no es válido.' })
  colorDark?: string;

  @Omitible()
  @IsString()
  @MaxLength(10, { message: 'El icono no es válido.' })
  icono?: string;
}

export class CrearTableroDto extends ActualizarTableroDto {
  @IsIn(['carroceria', 'renting'], {
    message: 'El tipo de tablero no es válido.',
  })
  tipo: 'carroceria' | 'renting';
}
