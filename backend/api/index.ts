import { createApp } from '../src/main';
import serverlessExpress from '@vendia/serverless-express';

let handler: ReturnType<typeof serverlessExpress>;

export default async function vercelHandler(req: any, res: any) {
  if (!handler) {
    const app = await createApp();
    await app.init();
    handler = serverlessExpress({ app: app.getHttpAdapter().getInstance() });
  }
  return handler(req, res);
}
