import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { json } from 'express';
import helmet from 'helmet';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Detrás de un proxy, para que el límite de intentos use la IP de cada persona
  app.set('trust proxy', Number(process.env.TRUST_PROXY) || false);
  app.enableShutdownHooks();

  // Los Excel de garantías pueden tener muchas filas; lo demás ocupa mucho menos
  app.use(
    ['/api/garantias', '/api/incidencias-garantia', '/api/pwa-garantia'],
    json({ limit: '10mb' }),
  );
  app.useBodyParser('json', { limit: '1mb' });

  // 1. Cabeceras de seguridad HTTP con Helmet
  app.use(
    helmet({
      contentSecurityPolicy: false, // Desactivado para no interferir con endpoints REST
      crossOriginEmbedderPolicy: false,
    }),
  );

  // 2. CORS restringido a orígenes de confianza (evita CSRF y filtración de credenciales)
  const allowedOrigins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim().replace(/\/+$/, ''))
    : ['http://localhost:4200', 'http://127.0.0.1:4200'];

  app.enableCors({
    origin: (origin, callback) => {
      // Permite peticiones sin origin (como herramientas de prueba locales o peticiones server-to-server)
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Bloqueado por política CORS'));
      }
    },
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
  });

  // 3. Validación y saneamiento global de peticiones (previene Mass Assignment e inyección de propiedades)
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // Elimina propiedades que no estén en el DTO
      forbidNonWhitelisted: false, // Ignora propiedades no autorizadas sin romper compatibilidad
      transform: true, // Transforma tipos automáticamente según DTO
    }),
  );

  // 4. Prefijo global de API
  app.setGlobalPrefix('api');

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`🚀 Backend NestJS seguro escuchando en el puerto ${port} (/api)`);
}
bootstrap();
