import { Module } from '@nestjs/common';
import { DatabaseModule } from './infra/database/database.module';
import { FeaturesModule } from './features/features.module';
import { CredentialsModule } from './infra/credentials/credentials.module';
import { ConfigModule } from '@nestjs/config';
import { I18nInfraModule } from './infra/i18n/i18n.module';
import { RequestContextModule } from './core/request-context/request-context.module';
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    DatabaseModule.forRoot(),
    CredentialsModule.forRoot('HS256', 'FUCK_LIFE'),
    FeaturesModule,
    I18nInfraModule,
    RequestContextModule,
  ],
  controllers: [],
  providers: [],
})
export class MainModule {}
