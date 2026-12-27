import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

import { UserEntity } from './user.entity';
import { EntityNames } from '../constants/entity-names.constant';

export enum EmailOtpPurpose {
  ENABLE_2FA = 'enable_2fa',
  CHANGE_RECOVERY_EMAIL = 'change_recovery_email',
}

@Entity({ name: EntityNames.EMAIL_OTP })
export class EmailOtpEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  userId!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user!: UserEntity;

  @Column({ type: 'varchar', length: 255 })
  codeHash!: string;

  @Column({ type: 'varchar', length: 255 })
  email!: string;

  @Column({
    type: 'enum',
    enum: EmailOtpPurpose,
  })
  purpose!: EmailOtpPurpose;

  @Column({ type: 'timestamp' })
  expiresAt!: Date;

  @Column({ type: 'timestamp', nullable: true })
  verifiedAt!: Date | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  pendingPasswordHash!: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  pendingHint!: string | null;

  @Column({ type: 'int', default: 0 })
  attempts!: number;

  @CreateDateColumn()
  createdAt!: Date;
}
