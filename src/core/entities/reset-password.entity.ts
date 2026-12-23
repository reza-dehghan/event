import {
  BaseEntity,
  Column,
  Entity,
  PrimaryGeneratedColumn,
  Index,
} from 'typeorm';
import { EntityNames } from '../constants/entity-names.constant';

@Entity({
  name: EntityNames.RESET_PASSWORD,
})
export class ResetPasswordEntity extends BaseEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('uuid')
  userId!: string;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 64 })
  tokenHash!: string;

  @Column()
  expiresAt!: Date;

  @Column({ type: 'timestamp', nullable: true })
  useAt!: Date | null;
}
