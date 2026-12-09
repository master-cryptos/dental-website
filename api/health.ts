import type { IncomingMessage, ServerResponse } from "node:http";
import { createApiApp } from "../server/_core/app";

const app = createApiApp();

export default function handler(req: IncomingMessage, res: ServerResponse) {
  return app(req as never, res as never);
}
