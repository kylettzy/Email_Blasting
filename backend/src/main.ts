import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ClassSerializerInterceptor, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { resolve } from 'path';
import { existsSync } from 'fs';

export async function createApp() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.disable('x-powered-by');

  const allowedOrigins = process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
    : null;
  app.enableCors({
    origin: allowedOrigins && allowedOrigins.length > 0 ? allowedOrigins : true,
    credentials: true,
  });

  // Security headers to prevent clickjacking, MIME sniffing, and info leakage
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Lightweight in-memory rate limiter for auth endpoints to prevent brute-force attacks
  const authHits = new Map<string, { count: number; resetAt: number }>();
  app.use((req, res, next) => {
    if (req.method === 'POST' && (req.path === '/auth/login' || req.path === '/auth/register' || req.path === '/api/auth/login' || req.path === '/api/auth/register')) {
      const ip = req.ip || req.socket.remoteAddress || 'unknown';
      const now = Date.now();
      const entry = authHits.get(ip);
      if (!entry || now > entry.resetAt) {
        authHits.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
      } else {
        entry.count += 1;
        if (entry.count > 25) {
          return res.status(429).json({ message: 'Too many authentication attempts. Please try again later.' });
        }
      }
    }
    next();
  });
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
