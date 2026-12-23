import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { recortar } from '../common/recortar';

export class TareaDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'Escribe qué hay que hacer.' })
  @MaxLength(200)
  titulo: string;

  @IsOptional()
  @Transform(recortar)
  @IsString()
  @MaxLength(5000)
  notas?: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'La fecha no es válida.' })
  @IsISO8601({ strict: true }, { message: 'La fecha no es válida.' })
  fecha: string;

  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'La hora no es válida.' })
  hora?: string | null;

  @IsString()
  @IsNotEmpty({ message: 'Elige a quién se asigna.' })
  asignadaAId: string;
}

export class TareaHechaDto {
  @IsBoolean()
  hecha: boolean;
}
