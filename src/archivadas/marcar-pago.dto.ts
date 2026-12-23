import { IsBoolean } from 'class-validator';

export class MarcarPagoDto {
  @IsBoolean()
  pagada: boolean;
}
