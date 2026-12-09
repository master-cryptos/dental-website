import type { IncomingMessage, ServerResponse } from "node:http";
import { createApiApp } from "../../server/_core/app";
import { prepareDatabase } from "../../server/startup";

const app = createApiApp();
let dbReady: Promise<void> | null = null;

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  dbReady ??= prepareDatabase();
  await dbReady;
  return app(req as never, res as never);
}
