import { Transform } from 'class-transformer';
import { IsString, MaxLength } from 'class-validator';
import { recortar } from '../common/recortar';

export class FacturacionDto {
  @Transform(recortar)
  @IsString()
  @MaxLength(120, { message: 'La factura es demasiado larga.' })
  factura: string;

  @Transform(recortar)
  @IsString()
  @MaxLength(150, { message: 'La forma de tramitación es demasiado larga.' })
  metodoTramitacion: string;

  @Transform(recortar)
  @IsString()
  @MaxLength(150, { message: 'El nombre de la empresa es demasiado largo.' })
  empresa: string;
}
