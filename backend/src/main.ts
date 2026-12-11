import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ClassSerializerInterceptor, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { resolve } from 'path';
import { existsSync } from 'fs';

export async function createApp() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.enableCors({ origin: true, credentials: true });
  app.useBodyParser('json', { limit: '100mb' });
  app.useBodyParser('urlencoded', { limit: '100mb', extended: true });
  app.use((req, res, next) => {
    if (req.url === '/api' || req.url.startsWith('/api/')) req.url = req.url.slice(4) || '/';
    next();
  });
  const webRoot = resolve(__dirname, '../../frontend/dist');
  if (existsSync(resolve(webRoot, 'index.html'))) {
    app.useStaticAssets(webRoot, { index: false });
    app.use((req, res, next) => {
      if (req.method === 'GET' && /^\/(?:$|app(?:\/.*)?$|login$|register$)/.test(req.path)) {
        res.setHeader('Cache-Control', 'no-cache');
        return res.sendFile(resolve(webRoot, 'index.html'));
      }
      next();
    });
  }
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));
  app.enableShutdownHooks();
  return app;
}

async function bootstrap() {
  const app = await createApp();
  await app.listen(process.env.PORT ?? 3000, process.env.HOST || '127.0.0.1');
}

if (require.main === module || process.env.VERCEL) {
  void bootstrap();
}
