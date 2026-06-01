export interface Transaction {
  id: string;
  type: 'earn' | 'withdraw' | 'deposit';
  amount: number;
  coinName?: string;
  iconUrl?: string;
  title: string;
  date: string;
  status: 'completed' | 'pending' | 'failed' | 'confirmed' | 'approved' | 'rejected';
  method?: string; // For withdrawals and deposits (e.g., JazzCash, Crypto)
  trxId?: string;
}
