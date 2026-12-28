import { IsNumber } from 'class-validator';
import { Omitible } from '../../common/omitible';
import { Filas, Texto } from './garantias.dto';

export class PwaDto {
  @Texto(50) or?: string;
  @Texto(30) fechaOr?: string;
  @Texto(30) envioPwa?: string;
  @Texto(30) taller?: string;
  @Texto(30) matricula?: string;
  @Texto(50) bastidor?: string;
  @Texto() descripcion?: string;
  @Texto(150) motivo?: string;
  @Omitible() @IsNumber() costo?: number;
  @Texto(50) estado?: string;
  @Texto(50) numeroAutorizacion?: string;
  @Texto(30) fechaAprobacion?: string;
  @Texto() detalle?: string;
  @Texto() observaciones?: string;
}

export class ImportarPwaDto {
  @Filas(() => PwaDto)
  items: PwaDto[];
}
