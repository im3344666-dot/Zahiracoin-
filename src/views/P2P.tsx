import { formatCoinBalance } from '../utils/formatters';
import React, { useState, useEffect } from 'react';
import { ArrowLeft, Plus, MessageCircle, AlertCircle, X, Check, Clock } from 'lucide-react';

interface P2PProps {
  balance: number;
  cryptoBalances: Record<string, number>;
  userName: string;
  userEmail: string;
  onRefresh: () => void;
  onBack: () => void;
}

export default function P2P({ balance, cryptoBalances, userName, userEmail, onRefresh, onBack }: P2PProps) {
  const [activeTab, setActiveTab] = useState<'market' | 'my_ads'>('market');
  const [wallets, setWallets] = useState<any[]>([{id:'zhc',name:'Zahiracoin'}]);
  const [selectedCoin, setSelectedCoin] = useState<string>('Zahiracoin');
  const [tradeType, setTradeType] = useState<'buy' | 'sell'>('buy'); // Buy means looking for Sell ads
  const [listings, setListings] = useState<any[]>([]);
  
  const [tradeAd, setTradeAd] = useState<any>(null);
  const [tradeAmount, setTradeAmount] = useState('');
  const [isTrading, setIsTrading] = useState(false);

  // Post Ad Modal
  const [showPostAd, setShowPostAd] = useState(false);
  const [adAmount, setAdAmount] = useState('');
  const [adPrice, setAdPrice] = useState('');
  const [adType, setAdType] = useState<'buy' | 'sell'>('buy');
  const [adMinLimit, setAdMinLimit] = useState('');
  const [adMaxLimit, setAdMaxLimit] = useState('');

  const fetchData = async () => {
     try {
       const resAds = await fetch(`/api/p2p/listings?t=${Date.now()}`);
       const adsData = await resAds.json();
       const wRes = await fetch('/api/wallets');
       const wData = await wRes.json();
       if (wData.success) { 
         const filteredWallets = wData.data.filter((w: any) => w.p2pEnabled);
         setWallets(filteredWallets); 
         if(!filteredWallets.some((w:any) => w.name === selectedCoin) && filteredWallets.length > 0) {
            setSelectedCoin(filteredWallets[0].name);
         }
       }
       
       if (adsData.success) setListings(adsData.data);
     } catch (e) {
       
     }
  };

  useEffect(() => {
     fetchData();
     const int = setInterval(fetchData, 5000);
     return () => clearInterval(int);
  }, [userEmail]);

  const handleCreateAd = async () => {
      const amountNum = parseFloat(adAmount);
      const priceNum = parseFloat(adPrice);
      if (!amountNum || amountNum <= 0 || !priceNum || priceNum <= 0) return alert('Invalid amount or price');

      const currentCoinBal = selectedCoin === 'Zahiracoin' ? balance : (cryptoBalances[selectedCoin] || 0);
      if (adType === 'sell' && amountNum > currentCoinBal) {
          return alert(`Insufficient ${selectedCoin} balance to post this sell ad.`);
      }
      
      const maticRequired = amountNum * priceNum;
      if (adType === 'buy' && (cryptoBalances['USDC'] || 0) < maticRequired) {
          return alert('Insufficient USDC balance to post this buy ad.');
      }

      const id = Math.random().toString(36).substr(2, 9);
      const newAd = {
         id,
         type: adType,
         coinName: selectedCoin,
         amount: amountNum,
         price: priceNum,
         minLimit: parseFloat(adMinLimit) || amountNum * 0.1,
         maxLimit: parseFloat(adMaxLimit) || amountNum,
         merchant: userName || 'User',
         merchantEmail: userEmail,
         createdAt: new Date().toISOString()
      };

      const res = await fetch('/api/p2p/listings', {
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify({ ad: newAd })
      });
      const data = await res.text().then(t => { try { return JSON.parse(t); } catch { return {success: false, message: "Network error"}; } });
      if (!data.success) {
          return alert(data.message || 'Failed to post ad');
      }

      setShowPostAd(false);
      setAdAmount('');
      setAdPrice('');
      onRefresh();
      fetchData();
      setActiveTab('my_ads');
  };

  const handleDeleteAd = async (ad: any) => {
      

      const res = await fetch(`/api/p2p/listings/${ad.id}`, { method: 'DELETE' });
      const data = await res.text().then(t => { try { return JSON.parse(t); } catch { return {success: false, message: "Network error"}; } });
      if (!data.success) {
          alert('Failed to delete ad');
      }
      onRefresh();
      fetchData();
  };

  const handleTradeAction = (ad: any) => {
      // If user action is 'buy', user is buyer. ad.merchantEmail is seller.
      if (ad.merchantEmail === userEmail) {
          return alert('You cannot trade with your own ad.');
      }
      setTradeAd(ad);
      setTradeAmount('');
  };

  const confirmTrade = async () => {
      if (!tradeAd) return;
      const ad = tradeAd;
      const isUserBuying = tradeType === 'buy'; 

      const effectiveMin = Math.min(ad.minLimit, ad.amount);
      const amountNum = parseFloat(tradeAmount);
      
      if (isNaN(amountNum) || amountNum <= 0) return alert('Invalid amount');
      if (amountNum > ad.amount) return alert('Amount exceeds ad available quantity');
      if (amountNum < effectiveMin || amountNum > ad.maxLimit) return alert('Amount not within limits');

      const adCoinBal = ad.coinName === 'Zahiracoin' || !ad.coinName ? balance : (cryptoBalances[ad.coinName] || 0);
      if (!isUserBuying && amountNum > adCoinBal) {
          return alert(`Insufficient balance to sell.`);
      }
      if (isUserBuying && (cryptoBalances['USDC'] || 0) < (amountNum * ad.price)) {
          return alert(`Insufficient USDC balance to buy. You need ${(amountNum * ad.price).toFixed(4)} USDC.`);
      }

      setIsTrading(true);
      try {
          const res = await fetch('/api/p2p/execute-trade', {
             method: 'POST',
             headers: { 'Content-Type': 'application/json' },
             body: JSON.stringify({ 
                 adId: ad.id,
                 amount: amountNum,
                 takerEmail: userEmail
             })
          });
          const data = await res.text().then(t => { try { return JSON.parse(t); } catch { return {success: false, message: "Network error"}; } });
          
          if (!data.success) {
              alert(data.message || 'Failed to execute trade.');
          } else {
              onRefresh();
              fetchData();
              setTradeAd(null);
              
              if (isUserBuying) {
                 alert(`Direct Transfer Complete! You successfully bought ${amountNum} ${tradeAd?.coinName || selectedCoin || 'Zahiracoin'}.\n${(amountNum * ad.price).toFixed(4)} MATIC has been automatically transferred directly to the seller's account.`);
              } else {
                 alert(`Direct Transfer Complete! You successfully sold ${amountNum} ${tradeAd?.coinName || selectedCoin || 'Zahiracoin'}.\n${(amountNum * ad.price).toFixed(4)} MATIC has been automatically credited to your account from the buyer!`);
              }
          }
      } catch (err) {
          alert('Network Error occurred');
      } finally {
          setIsTrading(false);
      }
  };

  const renderMarket = () => (
      <div className="space-y-4 px-5">
         <div className="flex bg-slate-200 p-1 rounded-xl mb-4">
             <button 
                onClick={() => setTradeType('buy')}
                className={`flex-1 py-2 rounded-lg font-bold text-sm flex items-center justify-center gap-1.5 ${tradeType === 'buy' ? 'bg-white shadow text-emerald-600' : 'text-slate-500'}`}
             >
                Buy {tradeAd?.coinName || selectedCoin || 'Zahiracoin'}
             </button>
             <button 
                onClick={() => setTradeType('sell')}
                className={`flex-1 py-2 rounded-lg font-bold text-sm flex items-center justify-center gap-1.5 ${tradeType === 'sell' ? 'bg-white shadow text-red-600' : 'text-slate-500'}`}
             >
                Sell {tradeAd?.coinName || selectedCoin || 'Zahiracoin'}
             </button>
         </div>

         {listings.filter(a => (a.coinName || 'Zahiracoin') === selectedCoin && a.type === (tradeType === 'buy' ? 'sell' : 'buy')).map(ad => (
            <div key={ad.id} className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 flex justify-between items-center">
               <div>
                  <div className="font-bold text-slate-800 flex items-center gap-2">
                     <div className="w-8 h-8 bg-indigo-100 rounded-full flex items-center justify-center text-indigo-700 font-bold text-xs uppercase">
                        {ad.merchant.charAt(0)}
                     </div>
                     {ad.merchant}
                  </div>
                  <div className="text-xs text-slate-500 mt-2 font-medium">Quantity: <span className="text-slate-800">{formatCoinBalance(ad.amount)} {tradeAd?.coinName || selectedCoin || 'Zahiracoin'}</span></div>
                  <div className="text-xs text-slate-500 font-medium">Limits: <span className="text-slate-800">{ad.minLimit} - {ad.maxLimit} {tradeAd?.coinName || selectedCoin || 'Zahiracoin'}</span></div>
               </div>
               <div className="text-right">
                  <div className="font-black text-slate-900 text-lg">{ad.price} <span className="text-xs font-bold text-slate-500">USDC</span></div>
                  <button 
                    onClick={() => handleTradeAction(ad)} 
                    className={`mt-2 px-6 py-2 rounded-lg text-white font-bold text-sm w-full transition-transform active:scale-95 ${tradeType === 'buy' ? 'bg-emerald-500 hover:bg-emerald-600' : 'bg-red-500 hover:bg-red-600'}`}
                  >
                     {tradeType === 'buy' ? `Buy ${tradeAd?.coinName || selectedCoin || 'Zahiracoin'}` : `Sell ${tradeAd?.coinName || selectedCoin || 'Zahiracoin'}`}
                  </button>
               </div>
            </div>
         ))}
         {listings.filter(a => (a.coinName || 'Zahiracoin') === selectedCoin && a.type === (tradeType === 'buy' ? 'sell' : 'buy')).length === 0 && (
             <div className="text-center text-slate-400 py-10 text-sm font-medium">No ads available right now.</div>
         )}
      </div>
  );

  const renderMyAds = () => (
      <div className="space-y-4 px-5">
         <button onClick={() => setShowPostAd(true)} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl flex justify-center items-center gap-2 shadow-md mb-2">
             <Plus size={18} /> Post New Ad
         </button>
         {listings.filter(a => a.merchantEmail === userEmail).map(ad => (
            <div key={ad.id} className="bg-white p-4 rounded-xl shadow-sm border border-slate-100">
                <div className="flex justify-between items-center mb-2">
                    <span className={`px-2 py-1 text-xs font-bold rounded ${ad.type === 'buy' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                        {ad.type === 'buy' ? `Buying ${tradeAd?.coinName || selectedCoin || 'Zahiracoin'}` : `Selling ${tradeAd?.coinName || selectedCoin || 'Zahiracoin'}`}
                    </span>
                    <span className="font-black text-slate-900">{ad.price} USDC</span>
                </div>
                <div className="text-sm font-medium text-slate-600">Available: {formatCoinBalance(ad.amount)} {tradeAd?.coinName || selectedCoin || 'Zahiracoin'}</div>
                <div className="text-xs text-slate-500 mt-1">Limits: {ad.minLimit} - {ad.maxLimit} {tradeAd?.coinName || selectedCoin || 'Zahiracoin'}</div>
                <button onClick={() => handleDeleteAd(ad)} className="mt-3 w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-lg text-sm transition-colors cursor-pointer">
                    Close Ad
                </button>
            </div>
         ))}
         {listings.filter(a => a.merchantEmail === userEmail).length === 0 && (
             <div className="text-center text-slate-400 py-6 text-sm font-medium">You haven't posted any ads.</div>
         )}
      </div>
  );



  return (
    <div className="h-full bg-slate-50 flex flex-col pt-12 pb-24 overflow-y-auto">
      <div className="px-5 mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="p-2 -ml-2 text-slate-500 hover:text-slate-800 rounded-full transition-colors active:bg-slate-200">
            <ArrowLeft size={24} strokeWidth={2.5} />
          </button>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">P2P Trading</h1>
        </div>
      </div>

      <div className="px-5 mb-6">
         <div className="flex gap-4 border-b border-slate-200">
             {['market', 'my_ads'].map(tab => (
                 <button 
                    key={tab}
                    onClick={() => setActiveTab(tab as any)}
                    className={`pb-2 text-sm font-bold capitalize transition-colors ${activeTab === tab ? 'border-b-2 border-indigo-600 text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
                 >
                    {tab.replace('_', ' ')}
                 </button>
             ))}
         </div>
      </div>

       {activeTab === 'market' && (
          <div className="px-5 mb-4">
             <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none no-scrollbar">
                {wallets.map(w => (
                   <button 
                     key={w.id} 
                     onClick={() => setSelectedCoin(w.name)}
                     className={`px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap transition-all flex items-center gap-1.5 border ${selectedCoin === w.name ? 'bg-indigo-600 text-white border-indigo-600 shadow-md' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'}`}
                   >
                     {w.iconUrl && <img src={w.iconUrl} alt={w.name} className="w-4 h-4 object-contain rounded-sm" />}
                     {w.name}
                   </button>
                ))}
             </div>
          </div>
       )}
       {activeTab === 'market' && renderMarket()}
      {activeTab === 'my_ads' && renderMyAds()}

      {/* POST AD MODAL */}
      {showPostAd && (
          <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-end sm:items-center justify-center">
              <div className="bg-white w-full sm:w-96 rounded-t-3xl sm:rounded-3xl p-6 relative">
                  <div className="flex items-center gap-3 mb-6">
                      <button onClick={() => setShowPostAd(false)} className="p-2 -ml-2 text-slate-500 hover:text-slate-800 rounded-full transition-colors active:bg-slate-100">
                        <ArrowLeft size={20} strokeWidth={2.5} />
                      </button>
                      <h2 className="text-xl font-bold text-slate-900">Post an Ad</h2>
                  </div>
                  
                  <div className="flex bg-slate-100 p-1 rounded-xl mb-4">
                      <button onClick={() => setAdType('buy')} className={`flex-1 py-2 text-sm font-bold rounded-lg ${adType === 'buy' ? 'bg-white shadow text-emerald-600' : 'text-slate-500'}`}>Buy {tradeAd?.coinName || selectedCoin || 'Zahiracoin'} Ad</button>
                      <button onClick={() => setAdType('sell')} className={`flex-1 py-2 text-sm font-bold rounded-lg ${adType === 'sell' ? 'bg-white shadow text-red-600' : 'text-slate-500'}`}>Sell {tradeAd?.coinName || selectedCoin || 'Zahiracoin'} Ad</button>
                  </div>
                  
                  <div className="space-y-4 mb-6">
                      <div>
                          <label className="text-xs font-bold text-slate-500 ml-1">Total Quantity ({tradeAd?.coinName || selectedCoin || 'Zahiracoin'})</label>
                          <input type="number" value={adAmount} onChange={e=>setAdAmount(e.target.value)} placeholder="0.00" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-bold text-slate-800" />
                          {adType === 'sell' && <div className="text-xs text-slate-500 mt-1 ml-1 text-right">Available Balance: {formatCoinBalance(selectedCoin === 'Zahiracoin' ? balance : (cryptoBalances[selectedCoin] || 0))}</div>}
                      </div>
                      <div>
                          <label className="text-xs font-bold text-slate-500 ml-1">Price per {tradeAd?.coinName || selectedCoin || 'Zahiracoin'} (USDC)</label>
                          <input type="number" value={adPrice} onChange={e=>setAdPrice(e.target.value)} placeholder="0.00" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-bold text-slate-800" />
                      </div>
                      <div className="flex gap-3">
                          <div className="flex-1">
                              <label className="text-xs font-bold text-slate-500 ml-1">Min Limit</label>
                              <input type="number" value={adMinLimit} onChange={e=>setAdMinLimit(e.target.value)} placeholder="0.00" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-bold text-slate-800" />
                          </div>
                          <div className="flex-1">
                              <label className="text-xs font-bold text-slate-500 ml-1">Max Limit</label>
                              <input type="number" value={adMaxLimit} onChange={e=>setAdMaxLimit(e.target.value)} placeholder="0.00" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-bold text-slate-800" />
                          </div>
                      </div>
                  </div>
                  
                  <button onClick={handleCreateAd} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3.5 rounded-xl text-lg shadow-md transition-transform active:scale-95">
                      Confirm & Post Ad
                  </button>
              </div>
          </div>
      )}

      {/* TRADE AD MODAL */}
      {tradeAd && (
          <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-end sm:items-center justify-center">
              <div className="bg-white w-full sm:w-96 rounded-t-3xl sm:rounded-3xl p-6 relative">
                  <div className="flex items-center gap-3 mb-6">
                      <button onClick={() => setTradeAd(null)} className="p-2 -ml-2 text-slate-500 hover:text-slate-800 rounded-full transition-colors active:bg-slate-100">
                        <ArrowLeft size={20} strokeWidth={2.5} />
                      </button>
                      <h2 className="text-xl font-bold text-slate-900 capitalize">{tradeType} {tradeAd?.coinName || selectedCoin || 'Zahiracoin'}</h2>
                  </div>
                  
                  <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 mb-4">
                     <div className="flex justify-between items-center mb-2">
                         <span className="text-slate-500 text-sm font-medium">Price</span>
                         <span className="font-bold text-slate-900">{tradeAd.price} USDC</span>
                     </div>
                     <div className="flex justify-between items-center mb-2">
                         <span className="text-slate-500 text-sm font-medium">Available Quantity</span>
                         <span className="font-bold text-slate-900">{tradeAd.amount.toLocaleString()} {tradeAd?.coinName || selectedCoin || 'Zahiracoin'}</span>
                     </div>
                     <div className="flex justify-between items-center mb-2">
                         <span className="text-slate-500 text-sm font-medium">Order Limit</span>
                         <span className="font-bold text-slate-900">{Math.min(tradeAd.minLimit, tradeAd.amount)} - {Math.min(tradeAd.maxLimit, tradeAd.amount)} {tradeAd?.coinName || selectedCoin || 'Zahiracoin'}</span>
                     </div>
                     {tradeType === 'sell' && (
                         <div className="flex justify-between items-center pt-2 mt-2 border-t border-slate-200">
                             <span className="text-slate-500 text-sm font-medium">Your Balance</span>
                             <span className="font-bold text-slate-900">{formatCoinBalance((tradeAd?.coinName === 'Zahiracoin' || !tradeAd?.coinName) ? balance : (cryptoBalances[tradeAd.coinName] || 0))} {tradeAd?.coinName || 'Zahiracoin'}</span>
                         </div>
                     )}
                     {tradeType === 'buy' && (
                         <div className="flex justify-between items-center pt-2 mt-2 border-t border-slate-200">
                             <span className="text-slate-500 text-sm font-medium">Your USDC</span>
                             <span className="font-bold text-emerald-600">{formatCoinBalance(cryptoBalances['USDC'])} USDC</span>
                         </div>
                     )}
                  </div>

                  <div className="mb-6">
                      <label className="text-xs font-bold text-slate-500 ml-1">Enter Amount ({tradeAd?.coinName || selectedCoin || 'Zahiracoin'})</label>
                      <input 
                         type="number" 
                         value={tradeAmount} 
                         onChange={e=>setTradeAmount(e.target.value)} 
                         placeholder={`Amount between ${Math.min(tradeAd.minLimit, tradeAd.amount)} and ${Math.min(tradeAd.maxLimit, tradeAd.amount)}`} 
                         className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-bold text-slate-800 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all" 
                      />
                      {tradeAmount && !isNaN(parseFloat(tradeAmount)) && (
                          <div className="text-right mt-1 text-sm text-slate-500 font-medium tracking-tight">
                              {tradeType === 'buy' ? (
                                <>
                                  You Pay: <span className="font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">{(parseFloat(tradeAmount) * tradeAd.price * 1.05).toFixed(2)} MATIC</span>
                                  <div className="text-[10px] text-indigo-600 font-bold mt-1">Includes 5% Protocol Fee</div>
                                </>
                              ) : (
                                <>
                                  You Receive: <span className="font-bold text-emerald-600 bg-slate-100 px-2 py-0.5 rounded">{(parseFloat(tradeAmount) * tradeAd.price * 0.95).toFixed(2)} MATIC</span>
                                  <div className="text-[10px] text-amber-600 font-bold mt-1">After 5% Protocol Fee</div>
                                </>
                              )}
                          </div>
                      )}
                  </div>
                  
                  <button 
                     onClick={confirmTrade} 
                     disabled={isTrading}
                     className={`w-full text-white font-bold py-3.5 rounded-xl text-lg shadow-md transition-transform active:scale-95 disabled:opacity-50 disabled:active:scale-100 ${tradeType === 'buy' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-red-600 hover:bg-red-700'}`}
                  >
                      {isTrading ? 'Processing...' : `Confirm ${tradeType === 'buy' ? 'Buy' : 'Sell'}`}
                  </button>
              </div>
          </div>
      )}

    </div>
  );
}
