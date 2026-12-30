import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
} from '@nestjs/common';

import { HttpAdapterHost } from '@nestjs/core';
import { RequestContextService } from 'src/core/request-context/request-context.service';

@Catch()
@Injectable()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  constructor(
    private readonly adapterHost: HttpAdapterHost,
    private readonly requestContext: RequestContextService,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const httpAdapter = this.adapterHost.httpAdapter;
    const ctx = host.switchToHttp();

    const request = ctx.getRequest();
    const response = ctx.getResponse();

    const isHttpException = exception instanceof HttpException;

    const statusCode = isHttpException
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

    let message: string | string[] = 'Internal server error';
    let error = 'Internal Server Error';

    if (isHttpException) {
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (
        typeof exceptionResponse === 'object' &&
        exceptionResponse !== null
      ) {
        const body = exceptionResponse as Record<string, unknown>;

        if (
          typeof body.message === 'string' ||
          (Array.isArray(body.message) &&
            body.message.every((item) => typeof item === 'string'))
        ) {
          message = body.message as string | string[];
        }

        if (typeof body.error === 'string') {
          error = body.error;
        } else {
          error = exception.name.replace(/Exception$/, '');
        }
      } else {
        error = exception.name.replace(/Exception$/, '');
      }
    }

    // Log server-side errors.
    if (statusCode >= 500) {
      const loggedError =
        exception instanceof Error ? exception : new Error(String(exception));

      this.logger.error(
        JSON.stringify({
          requestId: this.requestContext.getRequestId(),
          exceptionName: loggedError.name,
          message: loggedError.message,
        }),
        loggedError.stack,
      );
    }

    const responseBody = {
      statusCode,
      message,
      error,
      requestId: this.requestContext.getRequestId(),
      timestamp: new Date().toISOString(),
      path: httpAdapter.getRequestUrl(request),
    };

    if (!httpAdapter.isHeadersSent(response)) {
      httpAdapter.reply(response, responseBody, statusCode);
    } else {
      httpAdapter.end(response);
    }
  }
}
