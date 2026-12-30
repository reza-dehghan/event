import { Injectable } from '@nestjs/common';
import { RequestContextStorage } from './request-context.type';
import { AsyncLocalStorage } from 'async_hooks';

@Injectable()
export class RequestContextService {
  constructor(
    private readonly asyncLocalStorage: AsyncLocalStorage<RequestContextStorage>,
  ) {}

  getRequestId(): string | undefined {
    return this.asyncLocalStorage.getStore()?.requestId;
  }
}
