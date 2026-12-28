import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { TablerosModule } from './tableros/tableros.module';
import { EtiquetasModule } from './etiquetas/etiquetas.module';
import { ArchivadasModule } from './archivadas/archivadas.module';
import { GarantiasModule } from './garantias/garantias.module';
import { UsuariosModule } from './usuarios/usuarios.module';
import { AuthModule } from './auth/auth.module';
import { IncidenciasModule } from './incidencias/incidencias.module';
import { TramitacionesModule } from './tramitaciones/tramitaciones.module';
import { InformesModule } from './informes/informes.module';
import { NotificacionesModule } from './notificaciones/notificaciones.module';
import { MiDiaModule } from './mi-dia/mi-dia.module';
import { InformesDiariosModule } from './informes-diarios/informes-diarios.module';
import { PlantillasModule } from './plantillas/plantillas.module';
import { AutomatizacionesModule } from './automatizaciones/automatizaciones.module';
import { TareasModule } from './tareas/tareas.module';
import { DatabaseModule } from './database/database.module';

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    TablerosModule,
    EtiquetasModule,
    ArchivadasModule,
    GarantiasModule,
    UsuariosModule,
    IncidenciasModule,
    TramitacionesModule,
    InformesModule,
    NotificacionesModule,
    MiDiaModule,
    TareasModule,
    AutomatizacionesModule,
    PlantillasModule,
    InformesDiariosModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
