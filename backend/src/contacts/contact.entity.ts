import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, Index } from 'typeorm';

@Entity('contacts')
@Index(['userId', 'email'], { unique: true })
export class Contact {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ nullable: true })
  userId: number;

  @Column({ nullable: true })
  email: string;

  @Column({ nullable: true })
  phone: string;

  @Column({ nullable: true })
  firstName: string;

  @Column({ nullable: true })
  lastName: string;

  @Column({ nullable: true })
  company: string;

  @Column({ nullable: true })
  position: string;

  @Column({ default: 'individual' })
  sourceType: string;

  @Column({ nullable: true })
  eventName: string;

  @Column('text', { default: '' })
  tags: string;

  @Column('text', { nullable: true })
  customFields: string;

  @Column({ default: true })
  isSubscribed: boolean;

  @Column({ default: true })
  isSmsSubscribed: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
