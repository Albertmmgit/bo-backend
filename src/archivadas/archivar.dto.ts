import { IsNotEmpty, IsString } from 'class-validator';

export class RestaurarDto {
  @IsString()
  @IsNotEmpty()
  tableroId: string;
}

export class ArchivarDto extends RestaurarDto {
  @IsString()
  @IsNotEmpty()
  tarjetaId: string;
}
