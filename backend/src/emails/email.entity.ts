import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';

@Entity('emails')
export class Email {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ nullable: true })
  userId: number;

  @Column()
  subject: string;

  @Column()
  content: string;

  @Column({ nullable: true })
  fromName: string;

  @Column({ nullable: true })
  fromEmail: string;

  @Column({ default: false })
  isSent: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}