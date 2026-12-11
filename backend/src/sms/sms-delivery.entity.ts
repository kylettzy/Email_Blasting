import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('sms_deliveries')
export class SmsDelivery {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ nullable: true })
  userId: number;

  @Column({ nullable: true })
  batchId: string;

  @Column()
  recipient: string;

  @Column({ nullable: true })
  contactName: string;

  @Column({ nullable: true })
  company: string;

  @Column('text')
  message: string;

  @Column({ default: 'pending' })
  status: string; // 'pending' | 'sent' | 'failed' | 'simulated'

  @Column({ default: 'phone_gateway' })
  provider: string;

  @Column({ nullable: true })
  error: string;

  @CreateDateColumn()
  createdAt: Date;
}
