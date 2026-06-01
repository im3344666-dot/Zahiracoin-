import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Send, ImageIcon, X, Bot, Sparkles } from 'lucide-react';

interface SupportProps {
  userEmail: string;
  onBack: () => void;
}

export default function Support({ userEmail, onBack }: SupportProps) {
  const [messages, setMessages] = useState<any[]>([]);
  const [input, setInput] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const data = e.target?.result as string;
        setImage(data);
      };
      reader.readAsDataURL(e.target.files[0]);
    }
  };

  const fetchChats = async () => {
    try {
      const res = await fetch(`/api/chat/${encodeURIComponent(userEmail)}`);
      const data = await res.text().then(t => { try { return JSON.parse(t); } catch { return {success: false, message: "Network error"}; } });
      if (data.success) {
        setMessages(data.data);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchChats();
    // Poll for new messages every 3.5 seconds
    const interval = setInterval(fetchChats, 3500); 
    return () => clearInterval(interval);
  }, [userEmail]);

  // Automatic scrolling removed as per request to prevent forceful scrolling on message polling/updates.

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() && !image) return;
    
    const text = input;
    const img = image;
    setInput('');
    setImage(null);
    setIsTyping(true);
    
    // Add temporary optimistic local message for responsive experience
    const tempUserMsg = { 
      id: 'msg-' + Date.now().toString() + Math.random().toString(36).substr(2, 5), 
      text, 
      image: img, 
      sender: 'user', 
      timestamp: new Date().toISOString() 
    };
    
    setMessages(prev => [...prev, tempUserMsg]);
    
    try {
      const response = await fetch(`/api/chat/${encodeURIComponent(userEmail)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, image: img, sender: 'user' })
      });
      const result = await response.json();
      if (result.success) {
        setMessages(result.data);
      } else {
        await fetchChats();
      }
    } catch (error) {
      console.error(error);
      await fetchChats();
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 relative pb-[120px]">
      {/* Header */}
      <div className="bg-white px-5 py-4 flex items-center justify-between border-b border-slate-100 shadow-sm z-10 sticky top-0">
        <div className="flex items-center gap-3">
            <button 
                onClick={onBack}
                className="text-slate-600 hover:text-slate-900 transition-colors"
                title="Back"
            >
                <ArrowLeft size={20} />
            </button>
            <div className="flex items-center gap-2">
                <Bot size={22} className="text-indigo-600 animate-pulse" />
                <div>
                   <h1 className="text-sm font-bold text-slate-800 leading-none">Support Bot</h1>
                   <p className="text-[10px] text-slate-400 mt-0.5">Zahiracoin AI Assistant</p>
                </div>
            </div>
        </div>
        <div className="flex items-center gap-1.5 bg-emerald-50 px-2 py-1 rounded-full text-emerald-700 text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse block"></span>
            <span>Online</span>
        </div>
      </div>

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <div className="text-center text-xs font-semibold bg-indigo-50 text-indigo-700 max-w-sm mx-auto px-4 py-2.5 rounded-xl border border-indigo-100 shadow-sm flex items-center justify-center gap-1.5 mb-6">
            <Sparkles size={14} className="text-indigo-500 shrink-0" />
            <span>Zahiracoin AI Assistant is online & ready to help!</span>
        </div>
        
        {loading && messages.length === 0 ? (
           <div className="text-center text-slate-400 text-sm py-4">Loading conversation...</div>
        ) : (
            messages.map((msg, i) => (
                <div key={(msg.id || i) + '-msg-' + i} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[75%] rounded-2xl p-3 text-sm shadow-sm ${
                        msg.sender === 'user' 
                          ? 'bg-indigo-600 text-white rounded-br-none' 
                          : 'bg-white text-slate-700 border border-slate-100 rounded-bl-none'
                    }`}>
                        {msg.image && <img src={msg.image} alt="Attachment" className="max-w-full rounded-lg mb-2" />}
                        <p className="whitespace-pre-wrap">{msg.text}</p>
                        <p className={`text-[9px] mt-1 text-right block ${msg.sender === 'user' ? 'text-indigo-200' : 'text-slate-400'}`}>
                            {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                    </div>
                </div>
            ))
        )}

        {/* Typing indicator */}
        {isTyping && (
          <div className="flex justify-start">
            <div className="bg-white text-slate-500 border border-slate-100 shadow-sm rounded-2xl p-3 rounded-bl-none max-w-[75%] flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-bounce block" style={{ animationDelay: '0ms' }}></span>
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-bounce block" style={{ animationDelay: '150ms' }}></span>
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-bounce block" style={{ animationDelay: '300ms' }}></span>
              <span className="text-xs text-slate-400 ml-1">AI Assistant is typing...</span>
            </div>
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </div>

      {/* Input area */}
      <div className="absolute bottom-0 left-0 right-0 bg-white border-t border-slate-100 p-3 z-10 pb-20 md:pb-6 shadow-md">
        {image && (
          <div className="mb-2 relative inline-block">
             <img src={image} alt="Preview" className="w-20 h-20 object-cover rounded-lg border border-slate-200" />
             <button onClick={() => setImage(null)} className="absolute -top-2 -right-2 bg-rose-500 text-white rounded-full p-1 shadow-sm hover:bg-rose-600 transition-colors">
                 <X size={12} />
             </button>
          </div>
        )}
        <form onSubmit={sendMessage} className="flex gap-2">
            <label className="p-3 text-slate-500 hover:text-indigo-600 cursor-pointer hover:bg-slate-50 rounded-full transition-colors flex items-center justify-center shrink-0" title="Attach picture">
              <ImageIcon size={20} />
              <input type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
            </label>
            <input 
                type="text"
                value={input}
                onChange={e => setInput(e.target.value)}
                placeholder="Type your message..."
                disabled={isTyping}
                className="flex-1 bg-slate-50 border border-slate-200 rounded-full px-4 py-3 outline-none focus:border-indigo-500 focus:bg-white transition-all text-sm disabled:opacity-75"
            />
            <button 
                type="submit"
                disabled={(!input.trim() && !image) || isTyping}
                className="bg-indigo-600 text-white rounded-full p-3 disabled:opacity-50 transition-colors hover:bg-indigo-700 flex items-center justify-center shrink-0 shadow-sm"
            >
                <Send size={18} />
            </button>
        </form>
      </div>

    </div>
  );
}
