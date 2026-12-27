import { Column, Entity } from 'typeorm';
import { EntityNames } from '../constants/entity-names.constant';
import { BaseEntity } from './base.entity';

@Entity({
  name: EntityNames.USERS,
})
export class UserEntity extends BaseEntity {
  @Column({
    type: 'varchar',
  })
  name!: string;

  @Column({
    type: 'varchar',
    unique: true,
  })
  email!: string;

  @Column({
    type: 'varchar',
  })
  password!: string;

  @Column({
    type: 'int',
  })
  age!: number;

  // ------------tow_factor_uthentication----------------

  @Column({ default: false })
  twoFactorEnabled!: boolean;

  @Column({ type: 'varchar', length: 255, nullable: true })
  twoFactorPasswordHash!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  twoFactorHint!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  recoveryEmail!: string | null;

  @Column({ default: false })
  recoveryEmailVerified!: boolean;
}
