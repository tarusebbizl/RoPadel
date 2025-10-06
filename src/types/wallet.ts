// src/types/wallet.ts
import { Timestamp } from 'firebase/firestore';

export type Wallet = {
  uid: string;
  balance: number;     // current credits for THIS club
  updatedAt: Timestamp;
};

export type WalletTx = {
  id: string;
  type: 'topup' | 'spend' | 'refund' | 'adjust';
  amount: number;           // positive for topup/refund, negative for spend
  bookingId?: string;
  note?: string;
  createdAt: Timestamp;
  createdBy: string;        // uid (admin/system/player)
};
