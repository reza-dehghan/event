import { NestMiddleware, Injectable } from '@nestjs/common';
import { AsyncLocalStorage } from 'async_hooks';
import { RequestContextStorage } from './request-context.type';
import { randomUUID } from 'crypto';
import type { Request, Response } from 'express';

@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  constructor(
    private readonly asyncLocalStorage: AsyncLocalStorage<RequestContextStorage>,
  ) {}

  use(_req: Request, res: Response, next: () => void): void {
    const requestId = randomUUID();

    res.setHeader('X-Request-ID', requestId);

    this.asyncLocalStorage.run({ requestId }, next);
  }
}
