import { Transform } from 'class-transformer';
import { IsHexColor, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { recortar } from '../common/recortar';

export class EtiquetaDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'La etiqueta necesita un nombre.' })
  @MaxLength(100, { message: 'El nombre de la etiqueta es demasiado largo.' })
  texto: string;

  @IsHexColor({ message: 'El color no es válido.' })
  color: string;
}
