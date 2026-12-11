import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('deliveries')
export class Delivery {
  @PrimaryGeneratedColumn() id: number;
  @Column({ nullable: true }) userId: number;
  @Column({ unique: true }) requestKey: string;
  @Column() recipient: string;
  @Column() subject: string;
  @Column() kind: string;
  @Column({ default: 'pending' }) status: string;
  @Column({ default: '' }) transactionId: string;
  @Column({ default: '' }) detail: string;
  @CreateDateColumn() createdAt: Date;
}

@Entity('mailbox_cursors')
export class MailboxCursor {
  @Column({ primary: true }) mailbox: string;
  @Column() validity: string;
  @Column() lastUid: number;
}
