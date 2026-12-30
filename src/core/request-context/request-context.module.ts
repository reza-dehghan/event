import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';

import { AsyncLocalStorage } from 'node:async_hooks';

import { RequestContextService } from './request-context.service.js';
import { RequestContextMiddleware } from './request-context.middleware.js';
import { RequestContextStorage } from './request-context.type.js';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { GlobalExceptionFilter } from '../../infra/error_handler/global-exception.filter.js';
import { DatabaseErrorHandlerInterceptor } from '../../core/exception-handler/database.interceptor.js';
@Module({
  providers: [
    {
      provide: AsyncLocalStorage,
      useFactory: () => {
        return new AsyncLocalStorage<RequestContextStorage>();
      },
    },
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: DatabaseErrorHandlerInterceptor,
    },
    RequestContextService,
    RequestContextMiddleware,
  ],
  exports: [RequestContextService],
})
export class RequestContextModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestContextMiddleware).forRoutes('*');
  }
}
