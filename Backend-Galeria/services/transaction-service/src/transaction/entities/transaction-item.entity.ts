import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { Transaction } from './transaction.entity';

@Entity('transaction_items')
export class TransactionItem {
  @PrimaryGeneratedColumn('uuid')
  id: string = uuidv4();

  @Column()
  transactionId: string;

  @Column()
  artworkId: string;

  @Column()
  artworkTitle: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  price: number;

  @Column({ default: 1 })
  quantity: number;

  @ManyToOne(() => Transaction, transaction => transaction.items)
  @JoinColumn({ name: 'transactionId' })
  transaction: Transaction;
}