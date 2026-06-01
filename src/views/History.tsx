import { formatCoinBalance } from '../utils/formatters';
import React, { useState } from 'react';
import { History as HistoryIcon, ArrowLeft, Filter, ArrowDownRight, ArrowUpRight, CheckCircle2, Clock, XCircle, Download } from 'lucide-react';
import ClickToCopy from '../components/ClickToCopy';
import { Transaction } from '../types';

interface HistoryProps {
  transactions: Transaction[];
  onBack: () => void;
}

export default function History({ transactions, onBack }: HistoryProps) {
  const [filterType, setFilterType] = useState<'all' | 'earn' | 'withdraw' | 'deposit'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'amount-high' | 'amount-low'>('newest');
  const [searchTerm, setSearchTerm] = useState('');
  const [visibleCount, setVisibleCount] = useState(5);

  const handleFilterChange = (f: 'all' | 'earn' | 'withdraw' | 'deposit') => {
    setFilterType(f);
    setVisibleCount(5);
  };

  const handleSortChange = (s: 'newest' | 'oldest' | 'amount-high' | 'amount-low') => {
    setSortBy(s);
    setVisibleCount(5);
  };

  let filteredTxs = transactions.filter(tx => {
    const matchesFilter = filterType === 'all' || tx.type === filterType;
    const matchesSearch = searchTerm === '' || 
        (tx.title && tx.title.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (tx.trxId && tx.trxId.toLowerCase().includes(searchTerm.toLowerCase()));
    
    return matchesFilter && matchesSearch;
  });
  
  filteredTxs.sort((a, b) => {
    switch (sortBy) {
      case 'oldest': return new Date(a.date).getTime() - new Date(b.date).getTime();
      case 'amount-high': return b.amount - a.amount;
      case 'amount-low': return a.amount - b.amount;
      case 'newest': 
      default:
        return new Date(b.date).getTime() - new Date(a.date).getTime();
    }
  });

  const visibleTxs = filteredTxs.slice(0, visibleCount);

  const getStatusIcon = (status: Transaction['status']) => {
    switch (status) {
      case 'completed':
      case 'confirmed':
      case 'approved':
        return <CheckCircle2 className="text-emerald-500" size={16} />;
      case 'pending':
        return <Clock className="text-yellow-500" size={16} />;
      case 'failed':
      case 'rejected':
        return <XCircle className="text-rose-500" size={16} />;
      default:
        return null;
    }
  };

  const getStatusColor = (status: Transaction['status']) => {
    switch (status) {
      case 'completed':
      case 'confirmed':
      case 'approved':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'pending':
        return 'bg-yellow-50 text-yellow-700 border-yellow-200';
      case 'failed':
      case 'rejected':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  const downloadCSV = () => {
    if (filteredTxs.length === 0) return;
    
    const headers = ['ID', 'Date', 'Type', 'Title', 'Amount', 'Coin/Currency', 'Status', 'Method', 'Transaction ID'];
    
    const rows = filteredTxs.map(tx => {
      const id = tx.id ? `"${String(tx.id).replace(/"/g, '""')}"` : '';
      let dateStr = '';
      try {
        dateStr = tx.date ? new Date(tx.date).toLocaleString() : '';
      } catch (e) {
        dateStr = String(tx.date || '');
      }
      const type = tx.type || '';
      const title = tx.title ? `"${String(tx.title).replace(/"/g, '""')}"` : '';
      const amount = tx.amount || 0;
      const coin = tx.coinName ? `"${String(tx.coinName).replace(/"/g, '""')}"` : 'Coins';
      const status = tx.status || '';
      const method = tx.method ? `"${String(tx.method).replace(/"/g, '""')}"` : '';
      const trxId = tx.trxId ? `"${String(tx.trxId).replace(/"/g, '""')}"` : '';
      
      return [id, `"${dateStr}"`, type, title, amount, coin, status, method, trxId];
    });

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `transactions_export_${filterType}_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="h-full bg-slate-50 flex flex-col pt-12 pb-24 overflow-y-auto">
      <div className="px-5 mb-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="p-2 -ml-2 text-slate-500 hover:text-slate-800 rounded-full transition-colors active:bg-slate-200">
            <ArrowLeft size={24} />
          </button>
          <h1 className="text-2xl font-bold tracking-tight text-slate-800 flex items-center gap-2">
            <HistoryIcon className="text-indigo-600" />
            History
          </h1>
        </div>
        {filteredTxs.length > 0 && (
          <button
            onClick={downloadCSV}
            className="px-3.5 py-2 border border-slate-200 hover:border-indigo-200 rounded-xl bg-white hover:bg-slate-50 text-slate-600 hover:text-indigo-600 transition-all font-bold text-xs shrink-0 flex items-center gap-2 cursor-pointer shadow-sm active:scale-95 transition-all"
            title="Download CSV"
          >
            <Download size={14} />
            <span>Export CSV</span>
          </button>
        )}
      </div>

      <div className="px-5 space-y-4 mb-6">
        <input 
          type="text" 
          placeholder="Search items..." 
          value={searchTerm} 
          onChange={(e) => { 
            setSearchTerm(e.target.value); 
            setVisibleCount(5); 
          }}
          className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-100 placeholder:text-slate-400 text-sm font-medium shadow-sm transition-all"
        />

        <div className="flex gap-2 p-1 bg-white border border-slate-200 rounded-xl overflow-x-auto no-scrollbar">
          {(['all', 'earn', 'withdraw', 'deposit'] as const).map(f => (
            <button
              key={f}
              onClick={() => handleFilterChange(f)}
              className={`px-4 py-2 text-sm font-bold rounded-lg capitalize whitespace-nowrap transition-colors ${
                filterType === f ? 'bg-indigo-50 text-indigo-700' : 'text-slate-500 hover:bg-slate-50'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between bg-white px-4 py-2 border border-slate-200 rounded-xl">
          <span className="text-sm text-slate-500 font-medium flex items-center gap-1">
            <Filter size={16} /> Sort by
          </span>
          <select 
            value={sortBy}
            onChange={(e: any) => handleSortChange(e.target.value)}
            className="text-sm font-bold text-slate-700 bg-transparent outline-none cursor-pointer"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="amount-high">Amount (High to Low)</option>
            <option value="amount-low">Amount (Low to High)</option>
          </select>
        </div>
      </div>

      <div className="px-5 space-y-3 pb-8">
        {filteredTxs.length === 0 ? (
          <div className="text-center py-12 text-slate-500 font-medium">
            No transactions found.
          </div>
        ) : (
          <>
            <div className="flex justify-between items-center px-4 mb-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              <span>Transaction</span>
              <span>Amount</span>
            </div>
            {visibleTxs.map((tx, idx) => (
             <div key={tx.id + '-history-' + idx} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
               <div className={`p-3 rounded-xl shrink-0 ${
                  tx.type === 'earn' ? 'bg-emerald-100 text-emerald-600' : 
                  tx.type === 'deposit' ? 'bg-indigo-100 text-indigo-600' : 
                  'bg-rose-100 text-rose-600'
               }`}>
                 {tx.iconUrl ? <img src={tx.iconUrl} alt={tx.coinName || 'coin'} className="w-6 h-6 object-contain rounded-full bg-white" /> : (tx.type === 'earn' || tx.type === 'deposit' ? <ArrowDownRight size={24} /> : <ArrowUpRight size={24} />)}
               </div>
               
               <div className="flex-1 min-w-0">
                 <h4 className="font-bold text-slate-800 text-sm truncate">{tx.title}</h4>
                 <div className="flex items-center gap-2 mt-1 mb-1">
                   <p className="text-[11px] text-slate-500">{new Date(tx.date).toLocaleString()}</p>
                   {tx.trxId && (
                     <ClickToCopy 
                       text={tx.trxId} 
                       label="TrxID: " 
                       className="font-mono text-[9px] font-semibold text-indigo-600 bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded inline-flex shadow-sm"
                     />
                   )}
                 </div>
                 {tx.method && (
                   <span className="inline-block mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
                     {tx.method}
                   </span>
                 )}
               </div>
               
               <div className="text-right shrink-0">
                 <span className={`block font-black ${
                     tx.type === 'earn' || tx.type === 'deposit' ? 'text-emerald-500' : 'text-slate-800'
                 }`}>
                   {tx.type === 'earn' || tx.type === 'deposit' ? '+' : '-'}{formatCoinBalance(tx.amount)} {tx.coinName || 'Coins'}
                 </span>
                 <span className={`inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full text-[10px] uppercase tracking-wider font-bold border ${getStatusColor(tx.status)}`}>
                   {getStatusIcon(tx.status)}
                   <span className="pb-[1px]">{tx.status}</span>
                 </span>
               </div>
             </div>
          ))}

          {filteredTxs.length > visibleCount && (
            <div className="pt-4 text-center">
              <button
                onClick={() => setVisibleCount(prev => prev + 5)}
                className="w-full py-3 bg-white border border-slate-200 hover:border-indigo-400 text-indigo-600 hover:text-indigo-700 text-sm font-extrabold rounded-xl shadow-sm transition-all active:scale-[0.98] uppercase tracking-wider"
              >
                More
              </button>
            </div>
          )}
          </>
        )}
      </div>
    </div>
  );
}
