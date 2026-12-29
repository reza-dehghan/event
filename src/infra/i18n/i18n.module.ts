import { Module } from '@nestjs/common';
import {
  AcceptLanguageResolver,
  CookieResolver,
  HeaderResolver,
  I18nModule,
  QueryResolver,
} from 'nestjs-i18n';
import { join } from 'node:path';

const env = process.env.NODE_ENV ?? 'development';

@Module({
  imports: [
    I18nModule.forRoot({
      fallbackLanguage: 'en',

      loaderOptions: {
        path: join(__dirname),
        watch: env === 'development',
        includeSubfolders: true,
      },

      resolvers: [
        new QueryResolver(['lang']),
        new HeaderResolver(['x-lang']),
        new CookieResolver(['lang']),
        AcceptLanguageResolver,
      ],

      // type safty
      typesOutputPath: join(process.cwd(), 'src/infra/i18n/i18n.generated.ts'),
    }),
  ],
})
export class I18nInfraModule {}
