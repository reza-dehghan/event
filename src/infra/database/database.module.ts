import { DynamicModule } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserEntity } from 'src/core/entities/user.entity';
import { ResetPasswordEntity } from 'src/core/entities/reset-password.entity';
import { EmailOtpEntity } from 'src/core/entities/email-otp.entity';

/**
 * This module is built for registering and managing database
 * @version 0.0.1-beta
 */
export class DatabaseModule {
  /**
   *
   * @description Registers database into a module globally.
   *
   * NOTE: **Don't use this in a featured module**
   *
   * @version 0.0.1-beta
   */
  public static forRoot(schema?: string): DynamicModule {
    return {
      module: DatabaseModule,
      global: true,
      imports: [
        TypeOrmModule.forRootAsync({
          inject: [ConfigService],
          useFactory: (configService: ConfigService) => ({
            type: 'postgres',
            host: configService.get<string>('DB_HOST'),
            port: Number(configService.get<string>('DB_PORT')),
            username: configService.get<string>('DB_USERNAME'),
            password: configService.get<string>('DB_PASSWORD'),
            schema: schema ?? configService.get<string>('DB_SCHEMA', 'public'),
            autoLoadEntities: true,
            synchronize: configService.get<string>('DB_SYNCHRONIZE') === 'true',
            entities: [UserEntity, ResetPasswordEntity, EmailOtpEntity],
          }),
        }),
      ],
      exports: [TypeOrmModule],
    };
  }
}
