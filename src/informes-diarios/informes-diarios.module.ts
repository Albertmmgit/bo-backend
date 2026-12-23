import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  InformeDiarioEntity,
  InformeDiarioEnvioEntity,
} from '../database/entities';
import { MiDiaModule } from '../mi-dia/mi-dia.module';
import { NotificacionesModule } from '../notificaciones/notificaciones.module';
import { TareasModule } from '../tareas/tareas.module';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { ContenidoInformeService } from './contenido-informe.service';
import { EnvioInformesService } from './envio-informes.service';
import { InformesDiariosController } from './informes-diarios.controller';
import { InformesDiariosService } from './informes-diarios.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([InformeDiarioEntity, InformeDiarioEnvioEntity]),
    MiDiaModule,
    NotificacionesModule,
    TareasModule,
    UsuariosModule,
  ],
  controllers: [InformesDiariosController],
  providers: [
    InformesDiariosService,
    ContenidoInformeService,
    EnvioInformesService,
  ],
})
export class InformesDiariosModule {}
