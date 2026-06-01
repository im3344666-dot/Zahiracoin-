import { formatCoinBalance } from '../utils/formatters';
import React, { useEffect, useState, useRef } from 'react';
import ClickToCopy from '../components/ClickToCopy';
import { Database, User, Mail, Clock, Download, Upload, Gift, Bell, MessagesSquare, Send, Wallet, AlertTriangle, Check, Sparkles, Pause, Play, Edit2, Trash2, Copy, ShieldCheck, FileText, ImageIcon, X, Bot, Mic, MicOff, Volume2 } from 'lucide-react';

interface Withdrawal {
  id: number;
  trxId?: string;
  userName: string;
  userEmail: string;
  amount: number;
  method: string;
  accountName: string;
  accountNumber: string;
  cryptoAddress: string;
  status: string;
  createdAt: string;
  payoutError?: string;
}

interface Deposit {
  id: number;
  userName: string;
  userEmail: string;
  amount: number;
  method: string;
  trxId: string;
  senderAccount: string;
  status: string;
  createdAt: string;
}

interface SyncUser {
  name: string;
  email: string;
  balance: number;
  transactions: any[];
  lastSync: string;
  isBlocked?: boolean;
}

const compressImage = (file: File, maxWidth = 120, maxHeight = 120, quality = 0.8): Promise<string> => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(event.target?.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => {
        // Fallback to original readAsDataURL if image drawing fails
        resolve(event.target?.result as string);
      };
      img.src = event.target?.result as string;
    };
    reader.onerror = () => {
      resolve('');
    };
    reader.readAsDataURL(file);
  });
};

export default function AdminPanel() {
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [deposits, setDeposits] = useState<Deposit[]>([]);
  const [users, setUsers] = useState<SyncUser[]>([]);
  const [allChats, setAllChats] = useState<any>({});
  const [wallets, setWallets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'withdrawals' | 'deposits' | 'bonus' | 'users' | 'chats' | 'notifications' | 'wallets' | 'admins' | 'smtp' | 'autopayout' | 'promoted_ads' | 'kyc' | 'ai_commander' | 'social_tasks'>('deposits');
  
  // Voice & AI Commander States
  const [isListening, setIsListening] = useState(false);
  const [speechLang, setSpeechLang] = useState<'ur-PK' | 'en-US'>('ur-PK');
  const [aiMessages, setAiMessages] = useState<Array<{ 
    sender: 'admin' | 'ai'; 
    text: string; 
    timestamp: Date; 
    action?: any; 
    executed?: boolean; 
    executionLoading?: boolean; 
    executionError?: string; 
  }>>([
    {
      sender: 'ai',
      text: "As-salamu alaykum! Me Zahiracoin Platform AI Commander hu. \n\nAap niche Voice Mic ya Auto Mic button press karke bol sakte hain. Main automatic tab change, customer settings count/audits, block/unblock, KYC approvals, aur directly balance/bonus transfer bhej sakta hu.\n\nRoman Urdu commands you can say:\n- *'deposits show karo'*\n- *'withdrawals check karwao'*\n- *'user@gmail.com ko 100 bonus bhej do'*\n- *'block user user@x.com'*\n- *'approve kyc user@y.com'*",
      timestamp: new Date()
    }
  ]);
  const [aiInput, setAiInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [isAutoListen, setIsAutoListen] = useState(false);
  
  const isAutoListenRef = useRef(false);
  const isListeningRef = useRef(false);
  const recognitionRef = useRef<any>(null);
  const activeListeningRef = useRef(false);
  const isSpeakingRef = useRef(false);

  useEffect(() => {
    isAutoListenRef.current = isAutoListen;
  }, [isAutoListen]);

  useEffect(() => {
    isListeningRef.current = isListening;
  }, [isListening]);

  // Clean up speech recognition on tab changes or view unmounts
  useEffect(() => {
    if (activeTab !== 'ai_commander') {
      if (isAutoListenRef.current) {
        setIsAutoListen(false);
        isAutoListenRef.current = false;
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch (e) {}
      }
      try {
        if ('speechSynthesis' in window) {
          window.speechSynthesis.cancel();
        }
      } catch (e) {}
    }
  }, [activeTab]);
  
  // Admin KYC Request States
  const [kycRequests, setKycRequests] = useState<any[]>([]);
  const [kycActionLoading, setKycActionLoading] = useState<string | null>(null);
  const [rejectReasonInput, setRejectReasonInput] = useState<Record<string, string>>({});
  const [kycFeedback, setKycFeedback] = useState<{ message: string; isError?: boolean } | null>(null);
  const [admins, setAdmins] = useState<Record<string, string[]>>({});
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPerms, setNewAdminPerms] = useState('');

  // Promoted Ads states
  const [promotedAds, setPromotedAds] = useState<any[]>([]);
  const [promoTitle, setPromoTitle] = useState('');
  const [promoDescription, setPromoDescription] = useState('');
  const [promoButtonText, setPromoButtonText] = useState('');
  const [promoButtonLink, setPromoButtonLink] = useState('');
  const [promoImageUrl, setPromoImageUrl] = useState('');
  const [promoActive, setPromoActive] = useState(true);
  const [promoColor, setPromoColor] = useState('indigo');
  const [promoStatus, setPromoStatus] = useState('');
  const [editingPromoId, setEditingPromoId] = useState<string | null>(null);
  
  const PERMISSIONS = ['withdrawals', 'deposits', 'users', 'chats', 'notifications', 'wallets', 'bonus', 'all'];
  const [newWalletName, setNewWalletName] = useState('');
  const [newWalletBalance, setNewWalletBalance] = useState('');
  const [newWalletIconUrl, setNewWalletIconUrl] = useState('');
  const [newWalletAddress, setNewWalletAddress] = useState('');
  const [copiedAddress, setCopiedAddress] = useState(false);
  const [newWalletP2P, setNewWalletP2P] = useState(false);
  const [addWalletAmount, setAddWalletAmount] = useState('');
  const [addWalletId, setAddWalletId] = useState('');
  const [editingWalletId, setEditingWalletId] = useState<string | null>(null);
  const [editingWalletAddress, setEditingWalletAddress] = useState('');
  
  const [bonusEmail, setBonusEmail] = useState('');
  const [bonusAmount, setBonusAmount] = useState('');
  const [bonusStatus, setBonusStatus] = useState('');
  const [bonusCoin, setBonusCoin] = useState('Zahiracoin');
  const [searchQuery, setSearchQuery] = useState('');

  // Notification state
  const [notifyEmail, setNotifyEmail] = useState('all');
  const [notifyTitle, setNotifyTitle] = useState('');
  const [notifyMessage, setNotifyMessage] = useState('');
  const [notifyStatus, setNotifyStatus] = useState('');

  // Customer search state
  const [userSearchQuery, setUserSearchQuery] = useState('');

  // Chat state
  const [selectedChatUser, setSelectedChatUser] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [chatImage, setChatImage] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // SMTP configuration state variables
  const [smtpConfig, setSmtpConfig] = useState<any>(null);
  const [smtpStatusLoading, setSmtpStatusLoading] = useState(false);
  const [testEmailInput, setTestEmailInput] = useState('');
  const [testEmailStatus, setTestEmailStatus] = useState('');
  const [testEmailLoading, setTestEmailLoading] = useState(false);
  const [smtpEditEmail, setSmtpEditEmail] = useState('');
  const [smtpEditPassword, setSmtpEditPassword] = useState('');
  const [smtpEditHost, setSmtpEditHost] = useState('');
  const [smtpEditPort, setSmtpEditPort] = useState('587');
  const [smtpEditSecure, setSmtpEditSecure] = useState(false);
  const [smtpSaveSaving, setSmtpSaveSaving] = useState(false);
  const [smtpSaveStatus, setSmtpSaveStatus] = useState('');

  // Auto Payout configuration states
  const [cryptoConfig, setCryptoConfig] = useState<any>({
    enabled: false,
    rpcUrl: 'https://polygon-rpc.com',
    tokenAddress: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F',
    decimals: 6,
    rate: 1.0,
    hasPrivateKey: false,
    derivedAddress: '',
    balance: '0.00',
    lineaBalance: '0.00',
    errorLogs: '',
    depositEnabled: false,
    depositTokenAddress: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F',
    depositDecimals: 6,
    depositRate: 1.0,
    zhcPayoutTokenAddress: '',
    zhcPayoutDecimals: 18,
    zhcPayoutRate: 1.0,
    zhcDepositTokenAddress: '',
    zhcDepositDecimals: 18,
    zhcDepositRate: 1.0,
    lineaPayoutTokenAddress: '',
    lineaPayoutDecimals: 18,
    lineaPayoutRate: 1.0,
    lineaDepositTokenAddress: '',
    lineaDepositDecimals: 18,
    lineaDepositRate: 1.0,
    lineaRpcUrl: 'https://rpc.linea.build'
  });
  const [cryptoPrivateKey, setCryptoPrivateKey] = useState('');
  const [cryptoLoading, setCryptoLoading] = useState(false);
  const [cryptoSaving, setCryptoSaving] = useState(false);
  const [cryptoStatusText, setCryptoStatusText] = useState('');

  // Social Links management states
  const [socialLinks, setSocialLinks] = useState({
    subscribe_youtube: 'https://youtube.com/',
    join_telegram: 'https://t.me/',
    follow_twitter: 'https://x.com/',
    join_whatsapp: 'https://chat.whatsapp.com/',
    follow_instagram: 'https://instagram.com/',
    share_facebook: 'https://facebook.com/'
  });
  const [socialSaving, setSocialSaving] = useState(false);
  const [socialStatus, setSocialStatus] = useState('');

  const fetchSmtpStatus = async () => {
    setSmtpStatusLoading(true);
    try {
      const res = await fetch('/api/admin/smtp-status');
      const data = await res.json();
      if (data.success) {
        setSmtpConfig(data);
        setSmtpEditEmail(data.email || '');
        setSmtpEditHost(data.host || '');
        setSmtpEditPort(String(data.port || 587));
        setSmtpEditSecure(!!data.secure);
        if (data.configured) {
          setSmtpEditPassword('••••••••••••••••••••••••');
        } else {
          setSmtpEditPassword('');
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSmtpStatusLoading(false);
    }
  };

  const handleSaveSmtpConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSmtpSaveSaving(true);
    setSmtpSaveStatus('');
    try {
      const res = await fetch('/api/admin/smtp-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: smtpEditEmail,
          password: smtpEditPassword,
          host: smtpEditHost,
          port: Number(smtpEditPort),
          secure: smtpEditSecure
        })
      });
      const data = await res.json();
      if (data.success) {
        setSmtpSaveStatus("Success! SMTP settings saved.");
        fetchSmtpStatus();
      } else {
        setSmtpSaveStatus("Failed: " + (data.message || "Unknown error"));
      }
    } catch (err: any) {
      setSmtpSaveStatus("Error saving: " + (err.message || String(err)));
    } finally {
      setSmtpSaveSaving(false);
    }
  };

  const handleSendTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testEmailInput) return;
    setTestEmailLoading(true);
    setTestEmailStatus('');
    try {
      const res = await fetch('/api/admin/smtp-test', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ toEmail: testEmailInput })
      });
      const data = await res.json();
      if (data.success) {
        setTestEmailStatus("Test email sent successfully! Please check inbox.");
        fetchSmtpStatus();
      } else {
        setTestEmailStatus("Failed: " + (data.message || "Unknown error"));
        fetchSmtpStatus();
      }
    } catch (err: any) {
      setTestEmailStatus("Failed connection: " + (err.message || String(err)));
    } finally {
      setTestEmailLoading(false);
    }
  };

  const fetchCryptoConfig = async () => {
    setCryptoLoading(true);
    try {
      const res = await fetch('/api/admin/crypto-config');
      if (!res.ok) {
        throw new Error(`Server returned HTTP status ${res.status}`);
      }
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        throw new Error('Server did not return a valid JSON response.');
      }
      const data = await res.json();
      if (data.success) {
        setCryptoConfig(data.config);
        if (data.config.hasPrivateKey) {
          setCryptoPrivateKey('••••••••••••••••••••••••');
        } else {
          setCryptoPrivateKey('');
        }
      }
    } catch (e: any) {
      console.error("Crypto config load error:", e);
    } finally {
      setCryptoLoading(false);
    }
  };

  const handleSaveCryptoConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setCryptoSaving(true);
    setCryptoStatusText('');
    try {
      const res = await fetch('/api/admin/crypto-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled: cryptoConfig.enabled,
          rpcUrl: cryptoConfig.rpcUrl,
          tokenAddress: cryptoConfig.usdcPayoutTokenAddress || cryptoConfig.tokenAddress,
          decimals: Number(cryptoConfig.usdcPayoutDecimals || cryptoConfig.decimals || 6),
          rate: Number(cryptoConfig.usdcPayoutRate || cryptoConfig.rate || 1.0),
          privateKey: cryptoPrivateKey,
          depositEnabled: cryptoConfig.depositEnabled,
          depositTokenAddress: cryptoConfig.depositTokenAddress,
          depositDecimals: Number(cryptoConfig.depositDecimals),
          depositRate: Number(cryptoConfig.depositRate),

          zhcPayoutTokenAddress: cryptoConfig.zhcPayoutTokenAddress,
          zhcPayoutDecimals: Number(cryptoConfig.zhcPayoutDecimals || 18),
          zhcPayoutRate: Number(cryptoConfig.zhcPayoutRate || 1.0),
          usdcPayoutTokenAddress: cryptoConfig.usdcPayoutTokenAddress || cryptoConfig.tokenAddress,
          usdcPayoutDecimals: Number(cryptoConfig.usdcPayoutDecimals || cryptoConfig.decimals || 6),
          usdcPayoutRate: Number(cryptoConfig.usdcPayoutRate || cryptoConfig.rate || 1.0),

          zhcDepositTokenAddress: cryptoConfig.zhcDepositTokenAddress,
          zhcDepositDecimals: Number(cryptoConfig.zhcDepositDecimals || 18),
          zhcDepositRate: Number(cryptoConfig.zhcDepositRate || 1.0),
          usdcDepositTokenAddress: cryptoConfig.usdcDepositTokenAddress || cryptoConfig.depositTokenAddress,
          usdcDepositDecimals: Number(cryptoConfig.usdcDepositDecimals || cryptoConfig.depositDecimals || 6),
          usdcDepositRate: Number(cryptoConfig.usdcDepositRate || cryptoConfig.depositRate || 1.0),

          lineaPayoutTokenAddress: cryptoConfig.lineaPayoutTokenAddress,
          lineaPayoutDecimals: Number(cryptoConfig.lineaPayoutDecimals || 18),
          lineaPayoutRate: Number(cryptoConfig.lineaPayoutRate || 1.0),
          lineaDepositTokenAddress: cryptoConfig.lineaDepositTokenAddress,
          lineaDepositDecimals: Number(cryptoConfig.lineaDepositDecimals || 18),
          lineaDepositRate: Number(cryptoConfig.lineaDepositRate || 1.0),
          lineaRpcUrl: cryptoConfig.lineaRpcUrl || 'https://rpc.linea.build'
        })
      });
      if (!res.ok) {
        throw new Error(`Server returned HTTP status ${res.status}`);
      }
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        throw new Error('Server returned a non-JSON error page.');
      }
      const data = await res.json();
      if (data.success) {
        setCryptoStatusText("Configuration saved successfully!");
        fetchCryptoConfig();
      } else {
        setCryptoStatusText("Error: " + (data.message || "Failed to save"));
      }
    } catch (err: any) {
      setCryptoStatusText("Connection error: " + (err.message || String(err)));
    } finally {
      setCryptoSaving(false);
    }
  };

  const fetchSocialLinks = async () => {
    try {
      const res = await fetch('/api/social-links');
      const payload = await res.json();
      if (payload.success && payload.data) {
        setSocialLinks(payload.data);
      }
    } catch (err) {
      console.error("Error loading social links config:", err);
    }
  };

  const handleSaveSocialLinks = async (e: React.FormEvent) => {
    e.preventDefault();
    setSocialSaving(true);
    setSocialStatus('');
    try {
      const res = await fetch('/api/admin/social-links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ socialLinks })
      });
      const data = await res.json();
      if (data.success) {
        setSocialStatus("Social links updated successfully!");
        setSocialLinks(data.data);
      } else {
        setSocialStatus("Error: " + (data.message || "Failed to save"));
      }
    } catch (err: any) {
      setSocialStatus("Connection error: " + (err.message || String(err)));
    } finally {
      setSocialSaving(false);
    }
  };

  const handlePayViaBlockchain = async (itemId: number) => {
    if (!confirm("Are you sure you want to trigger automated transaction on Polygon for this withdrawal?")) return;
    try {
      const res = await fetch(`/api/admin/withdrawals/${itemId}/pay-blockchain`, {
        method: 'POST'
      });
      if (!res.ok) {
        throw new Error(`Server returned HTTP status ${res.status}`);
      }
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        throw new Error('Server did not return a valid JSON response. Please check server logs.');
      }
      const data = await res.json();
      if (data.success) {
        alert("Success! Blockchain transaction sent.\nTransaction Hash: " + data.txHash);
        fetchData(true);
      } else {
        alert("Blockchain transfer failed: " + (data.message || "Unknown error"));
      }
    } catch (e: any) {
      alert("Error triggering blockchain payout: " + (e.message || String(e)));
    }
  };

  // AI Commander handlers
  const startVoiceRecognition = () => {
    if (isSpeakingRef.current) return;

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setAiMessages(prev => [...prev, {
        sender: 'ai',
        text: "⚠️ System Note: Aapka ye browser Speech-to-Text (Voice control) support nahi karta. Please Google Chrome ya Microsoft Edge browser use karein, ya side bar me niche typed commands use karein.",
        timestamp: new Date()
      }]);
      return;
    }
    
    // Abort active speech recognition first if we are restarting
    if (activeListeningRef.current && recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch (e) {}
    }
    
    const rc = new SpeechRecognition();
    recognitionRef.current = rc;
    rc.continuous = false;
    rc.interimResults = false;
    rc.lang = speechLang;
    
    rc.onstart = () => {
      setIsListening(true);
      activeListeningRef.current = true;
    };
    
    rc.onresult = (event: any) => {
      if (isSpeakingRef.current) return; // Ignore result if synthesized speech is running
      const transcript = event.results[0][0].transcript;
      if (!transcript || !transcript.trim()) return;
      setAiInput(transcript);
      // Automatically trigger submission once voice is recognized
      setTimeout(() => {
        sendAiCommand(undefined, transcript);
      }, 200);
    };
    
    rc.onerror = (e: any) => {
      console.error("Speech error", e);
      setIsListening(false);
      activeListeningRef.current = false;
      
      let errorMsg = "Kuch technical problem ki wajah se Voice mic call nahi ho saki.";
      if (e.error === 'not-allowed') {
        errorMsg = "Microphone access blocked hai. Please browser url bar ke sath bane Lock (Secure) Icon par click karke mic permission permit karein.";
      } else if (e.error === 'no-speech') {
        if (isAutoListenRef.current) {
          // Silent timeout naturally occurring in auto-listen mode. Do not trigger alert.
          return;
        }
        errorMsg = "Koi aawaz detect nahi hui. Please mic button par click karke thoda zor se boliye.";
      } else if (e.error === 'network') {
        errorMsg = "Network error. Intehaai behtar voice recognition ke liye active internet connection check karein.";
      } else {
        errorMsg = `Voice recognition code feedback: ${e.error || "Unknown Error"}`;
      }
      
      if (!isAutoListenRef.current) {
        setAiMessages(prev => [...prev, {
          sender: 'ai',
          text: `⚠️ Voice Control Issue:\n${errorMsg}\n\nAap typing ke zariye niche command submit kar sakte hain (jaise "deposits tab open karo").`,
          timestamp: new Date()
        }]);
      }
    };
    
    rc.onend = () => {
      setIsListening(false);
      activeListeningRef.current = false;
      // Restart listening if we are in auto listen mode and not speaking
      if (isAutoListenRef.current && !isSpeakingRef.current) {
        setTimeout(() => {
          if (isAutoListenRef.current && !activeListeningRef.current && !isSpeakingRef.current) {
            startVoiceRecognition();
          }
        }, 400);
      }
    };
    
    try {
      rc.start();
    } catch (err: any) {
      console.error(err);
      setIsListening(false);
      activeListeningRef.current = false;
      if (!isAutoListenRef.current) {
        setAiMessages(prev => [...prev, {
          sender: 'ai',
          text: `⚠️ Voice start block: ${err.message || String(err)}`,
          timestamp: new Date()
        }]);
      }
    }
  };

  const toggleAutoListen = () => {
    const newVal = !isAutoListen;
    setIsAutoListen(newVal);
    isAutoListenRef.current = newVal;
    if (newVal) {
      if (!activeListeningRef.current && !isSpeakingRef.current) {
        startVoiceRecognition();
      }
    } else {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch (e) {
          console.error(e);
        }
      }
    }
  };

  const speakText = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    
    // Stop any speech playing first
    try {
      window.speechSynthesis.cancel();
    } catch (e) {}

    let spokenText = text;
    // Strip JSON recommended action blocks (e.g. ```{...}```) and markdown characters
    const jsonRegex = /```\s*(\{.*?\})\s*```/s;
    spokenText = spokenText.replace(jsonRegex, '').trim();
    spokenText = spokenText.replace(/[*#_~`]/g, '');

    if (!spokenText.trim()) return;

    const utterance = new SpeechSynthesisUtterance(spokenText);
    // Select dialect voice profile. "hi-IN" (Hindi - India) delivers supreme Roman-Urdu, Urdu text flow pronunciations on Chrome/Edge
    utterance.lang = speechLang === 'ur-PK' ? 'hi-IN' : 'en-US';
    
    utterance.onstart = () => {
      isSpeakingRef.current = true;
      // Pause microphone listening immediately when speech synthesizer speaks to prevent loop-echo
      if (activeListeningRef.current && recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch (e) {}
      }
    };

    const handleSpeechFinished = () => {
      isSpeakingRef.current = false;
      // Resume voice-recognition listening after AI finishes speaking to let user respond
      if (isAutoListenRef.current && !activeListeningRef.current) {
        setTimeout(() => {
          if (isAutoListenRef.current && !activeListeningRef.current && !isSpeakingRef.current) {
            startVoiceRecognition();
          }
        }, 500);
      }
    };

    utterance.onend = handleSpeechFinished;
    utterance.onerror = (err) => {
      console.error("Speech Synthesis failure", err);
      handleSpeechFinished();
    };

    try {
      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.error("Critical speak issue", e);
      isSpeakingRef.current = false;
    }
  };

  const triggerVoiceRecommendedAction = (block: any) => {
    if (!block || !block.action) return;
    
    if (block.action === 'navigate_tab') {
      setActiveTab(block.tab);
    } else if (block.action === 'prefill_bonus') {
      setBonusEmail(block.email || '');
      setBonusAmount(block.amount || '');
      setBonusCoin(block.coin || 'Zahiracoin');
      setActiveTab('bonus');
    } else if (block.action === 'search_customer') {
      setUserSearchQuery(block.query || '');
      setActiveTab('users');
    }
  };

  const executeAiAction = async (action: any, i: number) => {
    if (!action) return;
    
    setAiMessages(prev => prev.map((m, idx) => idx === i ? { ...m, executionLoading: true, executionError: undefined } : m));
    
    try {
      if (action.action === 'navigate_tab') {
        setActiveTab(action.tab);
        setAiMessages(prev => prev.map((m, idx) => idx === i ? { ...m, executionLoading: false, executed: true } : m));
        speakText("Tab navigate kar di gayi hai.");
      } 
      else if (action.action === 'search_customer') {
        setUserSearchQuery(action.query || '');
        setActiveTab('users');
        setAiMessages(prev => prev.map((m, idx) => idx === i ? { ...m, executionLoading: false, executed: true } : m));
        speakText(`User list filter apply kar diya gaya hai.`);
      } 
      else if (action.action === 'prefill_bonus') {
        triggerVoiceRecommendedAction(action);
        setAiMessages(prev => prev.map((m, idx) => idx === i ? { ...m, executionLoading: false, executed: true } : m));
        speakText("Bonus values fill kar di gayi hain.");
      }
      else if (action.action === 'send_bonus') {
        const email = action.email;
        const amount = Number(action.amount);
        const coin = action.coin || 'Zahiracoin';
        
        if (!email || isNaN(amount) || amount <= 0) {
          throw new Error("Invalid request data. Please verify email and amount.");
        }
        
        const res = await fetch('/api/admin/send-bonus', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userEmail: email, amount, coin })
        });
        const data = await res.json().catch(() => ({ success: false, message: "Response parse issue" }));
        
        if (res.ok && data.success) {
          setAiMessages(prev => prev.map((m, idx) => idx === i ? { ...m, executionLoading: false, executed: true } : m));
          speakText(`Mubarak ho! ${amount} ${coin} ka bonus successfully send kar diya gaya hai.`);
          fetchData(true);
        } else {
          throw new Error(data.message || "Failed to execute bonus send.");
        }
      } 
      else if (action.action === 'block_user') {
        const email = action.email;
        const block = action.block ?? true;
        if (!email) throw new Error("User email is required.");
        
        await toggleUserBlock(email, block);
        setAiMessages(prev => prev.map((m, idx) => idx === i ? { ...m, executionLoading: false, executed: true } : m));
        speakText(`User ${email} ko successfully ${block ? 'block' : 'unblock'} kar diya gaya hai.`);
        fetchData(true);
      } 
      else if (action.action === 'approve_deposit') {
        const id = action.id;
        if (!id) throw new Error("Transaction ID is missing.");
        
        await updateStatus('deposits', Number(id), 'confirmed');
        setAiMessages(prev => prev.map((m, idx) => idx === i ? { ...m, executionLoading: false, executed: true } : m));
        speakText(`Deposit transaction confirmed kar di gayi hai.`);
        fetchData(true);
      } 
      else if (action.action === 'approve_withdrawal') {
        const id = action.id;
        if (!id) throw new Error("Transaction ID is missing.");
        
        await updateStatus('withdrawals', Number(id), 'confirmed');
        setAiMessages(prev => prev.map((m, idx) => idx === i ? { ...m, executionLoading: false, executed: true } : m));
        speakText(`Withdrawal transaction confirmed kar di gayi hai.`);
        fetchData(true);
      } 
      else if (action.action === 'approve_kyc') {
        const email = action.email;
        if (!email) throw new Error("KYC User email is missing.");
        
        await handleKycApprove(email);
        setAiMessages(prev => prev.map((m, idx) => idx === i ? { ...m, executionLoading: false, executed: true } : m));
        speakText(`User ${email} ka KYC verification approve kar diya gaya hai.`);
        fetchData(true);
      }
    } catch (err: any) {
      console.error("Action execution failed:", err);
      const errMsg = err.message || "Something went wrong.";
      setAiMessages(prev => prev.map((m, idx) => idx === i ? { ...m, executionLoading: false, executionError: errMsg } : m));
      speakText(`Maazrat, call execute karne me error aaya: ${errMsg}`);
    }
  };

  const sendAiCommand = async (e?: React.FormEvent, directVal?: string) => {
    if (e) e.preventDefault();
    const val = directVal || aiInput;
    if (!val.trim()) return;

    const currentMsg = { sender: 'admin' as const, text: val, timestamp: new Date() };
    setAiMessages(prev => [...prev, currentMsg]);
    setAiInput('');
    setAiLoading(true);

    try {
      const res = await fetch('/api/admin/ai-command', {
        method: "POST",
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: val, activeTabContext: activeTab })
      });
      const parsed = await res.json();
      if (parsed.success) {
        let recAction = null;
        // Detect action inside text (e.g. ```{"action": ...}```)
        const jsonRegex = /```\s*(\{.*?\})\s*```/s;
        const match = parsed.text.match(jsonRegex);
        if (match) {
          try {
            recAction = JSON.parse(match[1]);
          } catch(e) {
            console.error("Action parse failure:", e);
          }
        }

        setAiMessages(prev => [...prev, {
          sender: 'ai',
          text: parsed.text.replace(jsonRegex, '').trim(),
          timestamp: new Date(),
          action: recAction
        }]);

        // Speak back the response to the user out loud in real-time
        try {
          speakText(parsed.text);
        } catch (err) {
          console.error("Speak error in chat response:", err);
        }

        if (recAction) {
          triggerVoiceRecommendedAction(recAction);
        }
      } else {
        setAiMessages(prev => [...prev, {
          sender: 'ai',
          text: "I couldn't process that command. Please check if the backend is synced or try again.",
          timestamp: new Date()
        }]);
      }
    } catch(err) {
      console.error("AI Admin Commander post error", err);
      setAiMessages(prev => [...prev, {
        sender: 'ai',
        text: "Network error. Please try again.",
        timestamp: new Date()
      }]);
    } finally {
      setAiLoading(false);
    }
  };

  const isFirstMount = useRef(true);

  useEffect(() => {
    if (isFirstMount.current) {
      fetchData(false);
      isFirstMount.current = false;
    } else {
      fetchData(true);
    }
    if (activeTab === 'smtp') {
      fetchSmtpStatus();
    } else if (activeTab === 'autopayout' || activeTab === 'withdrawals') {
      fetchCryptoConfig();
    } else if (activeTab === 'social_tasks') {
      fetchSocialLinks();
    }
    const interval = setInterval(() => {
        fetch('/api/admin/chats').then(async r => { const t = await r.text(); try { return JSON.parse(t); } catch { return {success: false}; } }).then(d=> {
           if(d.success) setAllChats(d.data);
        });
    }, 5000);
    return () => clearInterval(interval);
  }, [activeTab]);

  
  useEffect(() => {
     messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [allChats, selectedChatUser]);

  const fetchData = async (silent = false) => {
    // Only show loading spinner on the initial load if we don't have data yet
    const hasData = withdrawals.length > 0 || deposits.length > 0 || users.length > 0;
    if (!silent && !hasData) {
      setLoading(true);
    }
    try {
      const [resW, resD, resU, resC, resWallets, resAdmins, resPromo, resKyc] = await Promise.all([
        fetch('/api/admin/withdrawals'),
        fetch('/api/admin/deposits'),
        fetch('/api/admin/users'),
        fetch('/api/admin/chats'),
        fetch('/api/admin/wallets'),
        fetch('/api/admin/admins'),
        fetch('/api/admin/promoted-ads'),
        fetch('/api/admin/kyc/requests')
      ]);
      const safeParse = async (r: any) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { success: false }; } };
      const dataW = await safeParse(resW);
      const dataD = await safeParse(resD);
      const dataU = await safeParse(resU);
      const dataC = await safeParse(resC);
      const dataWallets = await safeParse(resWallets);
      const dataAdmins = await safeParse(resAdmins);
      const dataPromo = await safeParse(resPromo);
      const dataKyc = await safeParse(resKyc);
      
      if (dataW.success) setWithdrawals(dataW.data);
      if (dataD.success) setDeposits(dataD.data);
      if (dataU.success) setUsers(dataU.data);
      if (dataC.success) setAllChats(dataC.data);
      if (dataWallets.success) setWallets(dataWallets.data.map((w: any) => ({
          ...w,
          depositEnabled: w.depositEnabled !== false,
          withdrawEnabled: w.withdrawEnabled !== false
      })));
      if (dataAdmins.success) setAdmins(dataAdmins.data);
      if (dataPromo.success) setPromotedAds(dataPromo.data);
      if (dataKyc.success) setKycRequests(dataKyc.data);
    } catch (error) {
      
    } finally {
      setLoading(false);
    }
  };

  const handleKycApprove = async (email: string) => {
    setKycActionLoading(email);
    setKycFeedback(null);
    try {
      const res = await fetch('/api/admin/kyc/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await res.json();
      if (data.success) {
        setKycFeedback({ message: `Successfully APPROVED KYC verification for ${email}!`, isError: false });
        setTimeout(() => setKycFeedback(null), 5000);
        fetchData(true);
      } else {
        setKycFeedback({ message: data.message || "Failed to approve.", isError: true });
      }
    } catch (e) {
      setKycFeedback({ message: "Network connection error. Please try again.", isError: true });
    } finally {
      setKycActionLoading(null);
    }
  };

  const handleKycReject = async (email: string) => {
    const reason = rejectReasonInput[email]?.trim();
    if (!reason) {
      setKycFeedback({ message: "Please enter a valid rejection reason in the input first.", isError: true });
      return;
    }
    setKycFeedback(null);
    setKycActionLoading(email);
    try {
      const res = await fetch('/api/admin/kyc/reject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, reason })
      });
      const data = await res.json();
      if (data.success) {
        setKycFeedback({ message: `Successfully REJECTED KYC for ${email}. Reason: "${reason}"`, isError: false });
        setTimeout(() => setKycFeedback(null), 5000);
        setRejectReasonInput(prev => {
          const updated = { ...prev };
          delete updated[email];
          return updated;
        });
        fetchData(true);
      } else {
        setKycFeedback({ message: data.message || "Failed to reject.", isError: true });
      }
    } catch (e) {
      setKycFeedback({ message: "Network error occurred. Try again.", isError: true });
    } finally {
      setKycActionLoading(null);
    }
  };

  const handleKycReset = async (email: string) => {
    setKycActionLoading(email);
    setKycFeedback(null);
    try {
      const res = await fetch('/api/admin/kyc/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await res.json();
      if (data.success) {
        setKycFeedback({ message: `Successfully reset KYC verification status for ${email}!`, isError: false });
        setTimeout(() => setKycFeedback(null), 5000);
        fetchData(true);
      } else {
        setKycFeedback({ message: data.message || "Failed to reset.", isError: true });
      }
    } catch (e) {
      setKycFeedback({ message: "Network connection error. Try again.", isError: true });
    } finally {
      setKycActionLoading(null);
    }
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotifyStatus('Sending...');
    try {
      const res = await fetch('/api/admin/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: notifyEmail, title: notifyTitle, message: notifyMessage })
      });
      const data = await res.text().then(t => { try { return JSON.parse(t); } catch { return {success: false, message: "Network error"}; } });
      if (res.ok && data.success) {
         setNotifyStatus('Notification sent successfully!');
         setNotifyTitle('');
         setNotifyMessage('');
      } else {
         setNotifyStatus('Failed to send notification.');
      }
    } catch(err) {
       setNotifyStatus('Error sending notification.');
    }
  };

  const handleSavePromotedAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoTitle || !promoDescription) {
      setPromoStatus('Title and Description are required!');
      return;
    }
    setPromoStatus('Saving...');
    try {
      const payload = {
        title: promoTitle,
        description: promoDescription,
        buttonText: promoButtonText,
        buttonLink: promoButtonLink,
        imageUrl: promoImageUrl,
        active: promoActive,
        color: promoColor
      };
      const url = editingPromoId ? `/api/admin/promoted-ads/${editingPromoId}` : '/api/admin/promoted-ads';
      const method = editingPromoId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.text().then(t => { try { return JSON.parse(t); } catch { return {success: false}; } });
      if (data.success) {
        setPromoStatus(editingPromoId ? 'Promoted Ad updated successfully!' : 'Promoted Ad created successfully!');
        setPromoTitle('');
        setPromoDescription('');
        setPromoButtonText('');
        setPromoButtonLink('');
        setPromoImageUrl('');
        setPromoActive(true);
        setPromoColor('indigo');
        setEditingPromoId(null);
        fetchData(true);
      } else {
        setPromoStatus(data.message || 'Failed to save Promoted Ad.');
      }
    } catch (err) {
      setPromoStatus('Error saving Promoted Ad.');
    }
  };

  const handleEditPromotedAdClick = (ad: any) => {
    setEditingPromoId(ad.id);
    setPromoTitle(ad.title);
    setPromoDescription(ad.description);
    setPromoButtonText(ad.buttonText || '');
    setPromoButtonLink(ad.buttonLink || '');
    setPromoImageUrl(ad.imageUrl || '');
    setPromoActive(ad.active !== undefined ? ad.active : true);
    setPromoColor(ad.color || 'indigo');
    setPromoStatus('');
  };

  const handleTogglePromotedAdActive = async (ad: any) => {
    try {
      const res = await fetch(`/api/admin/promoted-ads/${ad.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: !ad.active })
      });
      const data = await res.json();
      if (data.success) {
        fetchData(true);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeletePromotedAd = async (adId: string) => {
    if (!window.confirm('Are you sure you want to delete this promoted ad?')) return;
    try {
      const res = await fetch(`/api/admin/promoted-ads/${adId}`, {
         method: 'DELETE'
      });
      const data = await res.json();
      if (data.success) {
         fetchData(true);
      } else {
         alert('Failed to delete ad');
      }
    } catch (err) {
      alert('Error deleting ad');
    }
  };

  const handleAdminChatSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChatUser || (!chatInput.trim() && !chatImage)) return;
    const text = chatInput;
    const img = chatImage;
    setChatInput('');
    setChatImage(null);
    try {
       await fetch(`/api/chat/${encodeURIComponent(selectedChatUser)}`, {
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify({ text, image: img, sender: 'admin' })
       });
       fetchData(true);
    } catch(err) {
       
    }
  };

  const toggleUserBlock = async (email: string, isBlocked: boolean) => {
    try {
      await fetch(`/api/admin/users/${encodeURIComponent(email)}/block`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isBlocked })
      });
      fetchData(true);
    } catch (error) {
      
    }
  };

  const updateStatus = async (type: 'withdrawals' | 'deposits', id: number, status: string) => {
    try {
      await fetch(`/api/admin/${type}/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      fetchData(true);
    } catch (e) {
      
    }
  };

  const handleClearHistory = async () => {
    if (!confirm('Are you sure you want to clear all history from your view?')) return;
    try {
      await fetch('/api/admin/clear-all', { method: 'POST' });
      fetchData(true);
    } catch (error) {
      
    }
  };

  const handleCreateWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWalletName) return;
    try {
      await fetch('/api/admin/wallets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          name: newWalletName, 
          balance: newWalletBalance, 
          iconUrl: newWalletIconUrl, 
          address: newWalletAddress,
          p2pEnabled: newWalletP2P
        })
      });
      setNewWalletName('');
      setNewWalletBalance('');
      setNewWalletIconUrl('');
      setNewWalletAddress('');
      setNewWalletP2P(false);
      fetchData(true);
    } catch (e) {
      
    }
  };

  const handleUpdateWalletAddress = async (id: string, address: string) => {
    try {
      await fetch(`/api/admin/wallets/${id}/address`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address })
      });
      setEditingWalletId(null);
      setEditingWalletAddress('');
      fetchData(true);
    } catch (e) {
      alert('Failed to update address');
    }
  };

  const handleToggleP2P = async (id: string, currentStatus: boolean) => {
    try {
      await fetch(`/api/admin/wallets/${id}/p2p`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ p2pEnabled: !currentStatus })
      });
      fetchData(true);
    } catch (e) {
      alert('Failed to update P2P status');
    }
  };

  const handleToggleDeposit = (id: string, currentStatus: boolean) => {
    setWallets(prev => prev.map(w => w.id === id ? { ...w, depositEnabled: !currentStatus } : w));
  };

  const handleToggleWithdraw = (id: string, currentStatus: boolean) => {
    setWallets(prev => prev.map(w => w.id === id ? { ...w, withdrawEnabled: !currentStatus } : w));
  };

  const handleSaveAllSettings = async (e: React.MouseEvent) => {
    e.preventDefault();
    try {
      const response = await fetch('/api/admin/wallets/save-all', {
        method: 'PUT',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ wallets })
      });
      if (!response.ok) throw new Error('Failed to save. HTTP status: ' + response.status);
      
      await fetchData(true);
      alert("Settings saved successfully!");
    } catch (e) {
      console.error("Error saving settings:", e);
      alert("Failed to save settings: " + e);
    }
  };

  const handleAddWalletBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addWalletId || !addWalletAmount) return;
    try {
      await fetch(`/api/admin/wallets/${addWalletId}/add`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: addWalletAmount })
      });
      setAddWalletId('');
      setAddWalletAmount('');
      fetchData(true);
    } catch (e) {
      
    }
  };

  const handleSendBonus = async (e: React.FormEvent) => {
    e.preventDefault();
    setBonusStatus('');
    if (!bonusEmail || !bonusAmount || isNaN(Number(bonusAmount))) {
      setBonusStatus('Please enter valid email and amount.');
      return;
    }
    
    try {
      const res = await fetch('/api/admin/send-bonus', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userEmail: bonusEmail, amount: Number(bonusAmount), coin: bonusCoin })
      });
      const data = await res.text().then(t => { try { return JSON.parse(t); } catch { return {success: false, message: "Network error"}; } });
      if (res.ok && data.success) {
        setBonusStatus('Success: Balance sent!');
        setBonusAmount('');
        setBonusEmail('');
        fetchData(true); // refresh deposits list
      } else {
        setBonusStatus(`Error: ${data.message}`);
      }
    } catch (error) {
      setBonusStatus('Failed to send balance.');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  const filteredDeposits = deposits.filter(item => 
    !searchQuery || (item.trxId && item.trxId.toLowerCase().includes(searchQuery.toLowerCase()))
  );
  
  const filteredWithdrawals = withdrawals.filter(item => 
    !searchQuery || (item.trxId && item.trxId.toLowerCase().includes(searchQuery.toLowerCase())) || (item.id && String(item.id).includes(searchQuery))
  );

  const pendingDepositsCount = deposits.filter(item => item.status === 'pending').length;
  const pendingWithdrawalsCount = withdrawals.filter(item => item.status === 'pending').length;
  const pendingChatsCount = Object.keys(allChats).filter(email => {
    const msgs = allChats[email];
    return msgs && msgs.length > 0 && msgs[msgs.length - 1].sender !== 'admin';
  }).length;
  const pendingKycCount = kycRequests.filter(item => item.status === 'pending').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h2 className="text-2xl font-bold flex items-center gap-2 shrink-0 text-slate-900">
          <Database className="text-indigo-500" />
          Admin Dashboard
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <input 
              type="text" 
              placeholder="Search Trx ID..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-3 pr-4 py-2 rounded-lg text-sm border bg-white border-gray-200 w-full md:w-64 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800"
            />
          </div>
          <button 
            onClick={handleClearHistory}
            className="text-sm bg-rose-100 text-rose-600 px-4 py-2 rounded-lg font-medium hover:bg-rose-200 transition-colors"
          >
            Clear History
          </button>
          <button 
            onClick={() => fetchData(true)}
            className="text-sm bg-indigo-100 text-indigo-600 px-4 py-2 rounded-lg font-medium hover:bg-indigo-200 transition-colors"
          >
            Refresh
          </button>
        </div>
      </div>

      {/* End of content area */}

      <div className="flex gap-2 p-1 bg-slate-100 rounded-xl flex-wrap">
        <button
          onClick={() => setActiveTab('deposits')}
          className={`flex-1 min-w-[100px] py-3 text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition-all ${
            activeTab === 'deposits' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <Download size={18} />
          <span>Deposits</span>
          {pendingDepositsCount > 0 && (
            <span className="bg-rose-500 text-white text-[10px] px-1.5 py-0.5 rounded-full font-extrabold min-w-[18px] text-center inline-flex items-center justify-center shadow-sm">
              {pendingDepositsCount}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('withdrawals')}
          className={`flex-1 min-w-[100px] py-3 text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition-all ${
            activeTab === 'withdrawals' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <Upload size={18} />
          <span>Withdrawals</span>
          {pendingWithdrawalsCount > 0 && (
            <span className="bg-rose-500 text-white text-[10px] px-1.5 py-0.5 rounded-full font-extrabold min-w-[18px] text-center inline-flex items-center justify-center shadow-sm">
              {pendingWithdrawalsCount}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('bonus')}
          className={`flex-1 min-w-[100px] py-3 text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition-all ${
            activeTab === 'bonus' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <Gift size={18} />
          Send Bonus
        </button>
        <button
          onClick={() => setActiveTab('users')}
          className={`flex-1 min-w-[100px] py-3 text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition-all ${
            activeTab === 'users' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <User size={18} />
          Customers
        </button>
        <button
          onClick={() => setActiveTab('chats')}
          className={`flex-1 min-w-[100px] py-3 text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition-all ${
            activeTab === 'chats' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <MessagesSquare size={18} />
          <span>Chats & Support</span>
          {pendingChatsCount > 0 && (
            <span className="bg-rose-500 text-white text-[10px] px-1.5 py-0.5 rounded-full font-extrabold min-w-[18px] text-center inline-flex items-center justify-center shadow-sm">
              {pendingChatsCount}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('notifications')}
          className={`flex-1 min-w-[100px] py-3 text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition-all ${
            activeTab === 'notifications' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <Bell size={18} />
          Notifications
        </button>
        <button
          onClick={() => setActiveTab('wallets')}
          className={`flex-1 min-w-[100px] py-3 text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition-all ${
            activeTab === 'wallets' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <Wallet size={18} />
          Wallets
        </button>
        <button
          onClick={() => setActiveTab('admins')}
          className={`flex-1 min-w-[100px] py-3 text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition-all ${
            activeTab === 'admins' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <User size={18} />
          Admins
        </button>
        <button
          onClick={() => setActiveTab('smtp')}
          className={`flex-1 min-w-[100px] py-3 text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition-all ${
            activeTab === 'smtp' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <Mail size={18} />
          SMTP Settings
        </button>
        <button
          onClick={() => setActiveTab('autopayout')}
          className={`flex-1 min-w-[100px] py-3 text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition-all ${
            activeTab === 'autopayout' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <Wallet size={18} />
          Auto Payout
        </button>
        <button
          onClick={() => setActiveTab('promoted_ads')}
          className={`flex-1 min-w-[100px] py-3 text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition-all ${
            activeTab === 'promoted_ads' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <Sparkles size={18} />
          Promote Ads
        </button>
        <button
          onClick={() => setActiveTab('kyc')}
          className={`flex-1 min-w-[100px] py-3 text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition-all ${
            activeTab === 'kyc' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <ShieldCheck size={18} />
          <span>KYC Verifications</span>
          {pendingKycCount > 0 && (
            <span className="bg-rose-500 text-white text-[10px] px-1.5 py-0.5 rounded-full font-semibold min-w-[18px] text-center inline-flex items-center justify-center shadow-sm animate-bounce">
              {pendingKycCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('social_tasks')}
          className={`flex-1 min-w-[100px] py-3 text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition-all ${
            activeTab === 'social_tasks' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <Sparkles size={18} className="text-amber-500 animate-pulse" />
          <span>Social Tasks Links</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ai_commander')}
          className={`flex-1 min-w-[120px] py-3 text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition-all ${
            activeTab === 'ai_commander' ? 'bg-indigo-600 shadow-sm text-white font-black scale-102' : 'text-slate-500 hover:text-slate-700 bg-indigo-50/50 hover:bg-indigo-50'
          }`}
        >
          <Bot size={18} className={activeTab === 'ai_commander' ? 'text-white' : 'text-indigo-600'} />
          <span>AI Commander Voice</span>
          <span className="bg-emerald-100 text-emerald-800 text-[9px] px-1.5 py-0.5 rounded font-black uppercase tracking-wider animate-pulse">Live</span>
        </button>


      </div>

      {activeTab === 'bonus' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
            <Gift className="text-emerald-500" />
            Send Balance to Customer
          </h3>
          <p className="text-gray-500 text-sm mb-6">
            Instantly add coins to a user's account. This will appear as a "Confirmed Deposit" on their dashboard.
          </p>
          <form onSubmit={handleSendBonus} className="space-y-4 max-w-md">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Customer Email</label>
              <input
                type="email"
                required
                value={bonusEmail}
                onChange={(e) => setBonusEmail(e.target.value)}
                placeholder="customer@example.com"
                className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Select Asset / Coin</label>
              <select
                value={bonusCoin}
                onChange={(e) => setBonusCoin(e.target.value)}
                className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white"
              >
                <option value="Zahiracoin">Zahiracoin (ZHR)</option>
                <option value="USDC">USDC</option>
                {wallets && wallets.filter(w => w.name !== 'Zahiracoin' && w.name !== 'USDC' && w.id !== 'ZHC' && w.id !== 'USDC' && w.id !== 'ZHR').map(w => (
                  <option key={w.id} value={w.name}>{w.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Amount</label>
              <input
                type="number"
                required
                min="1"
                value={bonusAmount}
                onChange={(e) => setBonusAmount(e.target.value)}
                placeholder="e.g. 5000"
                className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>
            {bonusStatus && (
              <div className={`p-3 rounded-lg text-sm font-medium ${
                bonusStatus.startsWith('Error') || bonusStatus.startsWith('Failed') || bonusStatus.startsWith('Please') 
                  ? 'bg-rose-50 text-rose-600' 
                  : 'bg-emerald-50 text-emerald-600'
              }`}>
                {bonusStatus}
              </div>
            )}
            <button
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-4 rounded-xl transition-colors shadow-sm"
            >
              Send Balance
            </button>
          </form>
        </div>
      )}



      {activeTab === 'admins' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
           <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
             <User className="text-indigo-500" />
             Manage Admins
           </h3>
           <div className="space-y-4">
             <div className="flex gap-2 max-w-2xl">
               <input 
                 value={newAdminEmail}
                 onChange={e => setNewAdminEmail(e.target.value)}
                 className="flex-1 px-4 py-2 border rounded-lg text-sm"
                 placeholder="Admin Email"
               />
               <input 
                 value={newAdminPerms}
                 onChange={e => setNewAdminPerms(e.target.value)}
                 className="flex-1 px-4 py-2 border rounded-lg text-sm"
                 placeholder="Permissions (e.g. all, deposits)"
               />
               <button 
                 onClick={async () => {
                    if (!newAdminEmail || !newAdminPerms) return;
                    await fetch('/api/admin/admins', {
                      method: 'POST',
                      headers: {'Content-Type': 'application/json'},
                      body: JSON.stringify({ email: newAdminEmail.trim().toLowerCase(), permissions: newAdminPerms.split(',').map(p => p.trim()) })
                    });
                    setNewAdminEmail('');
                    setNewAdminPerms('');
                    fetchData(true);
                 }}
                 className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-bold"
               >
                 Add/Update
               </button>
             </div>
             <div className="mt-6">
               <h4 className="font-bold mb-3 text-sm text-gray-700">Current Admins</h4>
               <div className="grid gap-2">
               {Object.entries(admins).map(([email, perms]) => (
                 <div key={email} className="flex justify-between items-center p-3 bg-slate-50 border rounded-lg">
                    <div className="text-sm"><strong>{email}</strong>: <span className="text-indigo-600">{(perms as string[]).join(', ')}</span></div>
                      <button 
                        onClick={async () => {
                          await fetch('/api/admin/admins/delete', {
                            method: 'POST',
                            headers: {'Content-Type': 'application/json'},
                            body: JSON.stringify({ email })
                          });
                          fetchData(true);
                        }}
                        className="text-rose-500 text-xs font-bold hover:text-rose-700"
                      >Remove</button>
                 </div>
               ))}
               </div>
             </div>
           </div>
        </div>
      )}

      {activeTab === 'wallets' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
            <Wallet className="text-emerald-500" />
            System Wallets
          </h3>
          <p className="text-gray-500 text-sm mb-6">
            Create or manage admin wallets where you can store coins for special purposes.
          </p>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="border border-gray-100 rounded-xl p-4">
               <h4 className="font-bold text-gray-800 mb-3">List New Coin</h4>
               <form onSubmit={handleCreateWallet} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Coin Name</label>
                    <input
                      type="text"
                      required
                      value={newWalletName}
                      onChange={(e) => setNewWalletName(e.target.value)}
                      placeholder="e.g. Giveaways Wallet"
                      className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Coin Logo Image</label>
                    <div className="flex items-center gap-3">
                      {newWalletIconUrl ? (
                        <div className="relative w-12 h-12 rounded-lg border border-gray-200 overflow-hidden bg-slate-50 flex items-center justify-center shrink-0">
                          <img src={newWalletIconUrl} alt="Preview" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => setNewWalletIconUrl('')}
                            className="absolute inset-0 bg-black/60 opacity-0 hover:opacity-100 flex items-center justify-center text-white text-[10px] font-bold transition-opacity"
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <div className="w-12 h-12 rounded-lg border-2 border-dashed border-gray-300 bg-slate-50 flex items-center justify-center shrink-0">
                          <span className="text-gray-400 text-xs text-center font-semibold">No img</span>
                        </div>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        id="coin-logo-upload"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            try {
                              const compressed = await compressImage(file);
                              setNewWalletIconUrl(compressed);
                            } catch (err) {
                              const reader = new FileReader();
                              reader.onloadend = () => {
                                setNewWalletIconUrl(reader.result as string);
                              };
                              reader.readAsDataURL(file);
                            }
                          }
                        }}
                      />
                      <label
                        htmlFor="coin-logo-upload"
                        className="cursor-pointer text-xs bg-white text-indigo-600 border border-indigo-200 hover:bg-indigo-50 px-3 py-2 rounded-lg font-bold shadow-sm transition-colors"
                      >
                        Choose Photo
                      </label>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Initial Balance (Coins)</label>
                    <input
                      type="number"
                      required
                      value={newWalletBalance}
                      onChange={(e) => setNewWalletBalance(e.target.value)}
                      placeholder="0"
                      className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Deposit Address</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        id="newWalletAddress"
                        value={newWalletAddress}
                        onChange={(e) => setNewWalletAddress(e.target.value)}
                        placeholder="e.g. TR7NHgoK9KbGfdc... or wallet address"
                        className="flex-1 min-w-0 px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (newWalletAddress) {
                            navigator.clipboard.writeText(newWalletAddress);
                            setCopiedAddress(true);
                            setTimeout(() => setCopiedAddress(false), 2000);
                          }
                        }}
                        disabled={!newWalletAddress}
                        className="px-4 py-2 border border-gray-200 rounded-lg bg-gray-50 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed text-gray-600 hover:text-indigo-600 transition-all font-semibold text-xs shrink-0 flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95"
                        title="Copy to Clipboard"
                      >
                        {copiedAddress ? (
                          <>
                            <Check size={14} className="text-emerald-500" />
                            <span className="text-emerald-600 font-extrabold uppercase tracking-tight">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy size={14} />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 py-2">
                    <input 
                      type="checkbox" 
                      id="newWalletP2P" 
                      checked={newWalletP2P}
                      onChange={e => setNewWalletP2P(e.target.checked)}
                      className="w-4 h-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                    />
                    <label htmlFor="newWalletP2P" className="text-sm font-semibold text-slate-800 cursor-pointer">Enable P2P Trading for this coin</label>
                  </div>
                  <button
                    type="submit"
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-4 rounded-xl transition-colors shadow-sm"
                  >
                    Create Wallet
                  </button>
                </form>
            </div>
            
            <div className="border border-gray-100 rounded-xl p-4">
               <h4 className="font-bold text-gray-800 mb-3">Add Balance to Coin System</h4>
               <form onSubmit={handleAddWalletBalance} className="space-y-4">
                 <div>
                   <label className="block text-sm font-medium text-gray-700 mb-1">Select Coin</label>
                   <select 
                     value={addWalletId}
                     onChange={e => setAddWalletId(e.target.value)}
                     required
                     className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 hover:border-gray-300 transition-colors"
                   >
                     <option value="" disabled>Select a coin</option>
                     {wallets.map(w => <option key={w.id} value={w.id}>{w.name} (Balance: {formatCoinBalance(w.balance)})</option>)}
                   </select>
                 </div>
                 <div>
                   <label className="block text-sm font-medium text-gray-700 mb-1">Amount to Add (Coins)</label>
                   <input
                     type="number"
                     required
                     value={addWalletAmount}
                     onChange={(e) => setAddWalletAmount(e.target.value)}
                     placeholder="1000"
                     className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                   />
                 </div>
                 <button
                   type="submit"
                   className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-4 rounded-xl transition-colors shadow-sm"
                 >
                   Add Balance
                 </button>
               </form>
            </div>
          </div>
          
          <div className="mt-8">
            <div className="mb-3 flex justify-between items-center">
              <h4 className="font-bold text-gray-800">All Wallets</h4>
              <button 
                 onClick={handleSaveAllSettings}
                 className="bg-indigo-600 text-white px-6 py-2 rounded-lg font-bold shadow-lg hover:bg-indigo-700 transition"
               >
                 Save All Changes
               </button>
            </div>
            {wallets.length === 0 ? (
               <div className="p-4 text-center text-sm text-gray-400 bg-slate-50 rounded-lg">No wallets found. Create one above.</div>
            ) : (
               <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {wallets.map(w => (
                     <div key={w.id} className="bg-slate-50 border border-slate-100 rounded-xl p-4">
                        <div className="flex items-center justify-between mb-2">
                           <div className="flex items-center gap-2">
                              {w.iconUrl ? (
                                 <img src={w.iconUrl} alt={w.name} className="w-5 h-5 object-contain rounded" />
                              ) : (
                                 <Wallet size={16} className="text-indigo-500" />
                              )}
                              <h5 className="font-bold text-gray-900">{w.name}</h5>
                           </div>
                           {w.p2pEnabled && (
                              <span className="bg-indigo-100 text-indigo-600 text-[9px] px-1.5 py-0.5 rounded-full font-black uppercase tracking-tighter shadow-sm flex items-center gap-0.5 border border-indigo-200">
                                 <Check size={8} strokeWidth={4} />
                                 P2P 
                              </span>
                           )}
                        </div>
                        <div className="text-2xl font-black text-indigo-600">{formatCoinBalance(w.balance)} <span className="text-xs font-medium text-gray-500">Coins</span></div>
                        <div className="text-[10px] text-gray-400 mt-2">ID: {w.id}</div>
                        
                        <div className="mt-3 pt-3 border-t border-slate-200/65">
                           <p className="text-xs font-semibold text-slate-500 mb-1">Deposit Address:</p>
                           {editingWalletId === w.id ? (
                              <div className="space-y-2">
                                 <input
                                    type="text"
                                    value={editingWalletAddress}
                                    onChange={(e) => setEditingWalletAddress(e.target.value)}
                                    placeholder="New deposit address..."
                                    className="w-full text-xs px-2 py-1.5 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
                                 />
                                 <div className="flex gap-2">
                                    <button
                                       onClick={() => handleUpdateWalletAddress(w.id, editingWalletAddress)}
                                       className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold px-2 py-1 rounded shadow-sm"
                                    >
                                       Save
                                    </button>
                                    <button
                                       onClick={() => { setEditingWalletId(null); setEditingWalletAddress(''); }}
                                       className="bg-slate-200 hover:bg-slate-300 text-slate-700 text-[10px] font-bold px-2 py-1 rounded"
                                    >
                                       Cancel
                                    </button>
                                 </div>
                              </div>
                           ) : (
                              <div className="flex items-center justify-between gap-1 mt-1 bg-white p-1.5 border border-slate-200 rounded">
                                 <span className="font-mono text-[10px] text-slate-700 truncate max-w-[150px]">{w.address || 'Not Set'}</span>
                                 <button
                                    onClick={() => {
                                       setEditingWalletId(w.id);
                                       setEditingWalletAddress(w.address || '');
                                    }}
                                    className="text-indigo-600 hover:text-indigo-800 text-[10px] font-bold px-1.5 py-0.5"
                                 >
                                    Change
                                 </button>
                              </div>
                           )}
                        </div>

                        <div className="mt-3 pt-3 border-t border-slate-200/65 flex gap-2">
                           <button 
                             onClick={() => handleToggleDeposit(w.id, w.depositEnabled !== false)}
                             className={`flex-1 text-[10px] font-bold py-1 rounded ${w.depositEnabled !== false ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'}`}
                           >
                             Deposit: {w.depositEnabled !== false ? 'On' : 'Off'}
                           </button>
                           <button 
                             onClick={() => handleToggleWithdraw(w.id, w.withdrawEnabled !== false)}
                             className={`flex-1 text-[10px] font-bold py-1 rounded ${w.withdrawEnabled !== false ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'}`}
                           >
                             Withdraw: {w.withdrawEnabled !== false ? 'On' : 'Off'}
                           </button>
                        </div>

                        <div className="mt-3 pt-3 border-t border-slate-200/65">
                           <p className="text-xs font-semibold text-slate-500 mb-1">Coin Logo:</p>
                           <div className="flex items-center gap-2">
                              {w.iconUrl ? (
                                 <img src={w.iconUrl} alt={w.name} className="w-7 h-7 object-contain rounded border border-slate-200 bg-white" />
                              ) : (
                                 <div className="w-7 h-7 rounded border border-dashed border-slate-300 bg-white flex items-center justify-center text-slate-400 text-[10px]">No img</div>
                              )}
                              <input
                                 type="file"
                                 accept="image/*"
                                 id={`update-logo-file-${w.id}`}
                                 className="hidden"
                                 onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    if (file) {
                                       try {
                                          const base64 = await compressImage(file);
                                          await fetch(`/api/admin/wallets/${w.id}/logo`, {
                                             method: 'PUT',
                                             headers: { 'Content-Type': 'application/json' },
                                             body: JSON.stringify({ iconUrl: base64 })
                                          });
                                          fetchData(true);
                                       } catch (err) {
                                          const reader = new FileReader();
                                          reader.onloadend = async () => {
                                             const base64 = reader.result as string;
                                             try {
                                                await fetch(`/api/admin/wallets/${w.id}/logo`, {
                                                   method: 'PUT',
                                                   headers: { 'Content-Type': 'application/json' },
                                                   body: JSON.stringify({ iconUrl: base64 })
                                                });
                                                fetchData(true);
                                             } catch (err2) {
                                                alert('Failed to update logo');
                                             }
                                          };
                                          reader.readAsDataURL(file);
                                       }
                                    }
                                 }}
                              />
                              <label
                                 htmlFor={`update-logo-file-${w.id}`}
                                 className="cursor-pointer text-[10px] bg-white text-indigo-600 border border-indigo-200 hover:bg-slate-50 px-2.5 py-1.5 rounded-lg font-bold shadow-sm transition-colors"
                              >
                                 Upload Logo
                              </label>
                           </div>
                        </div>

                        <div className="mt-3 pt-3 border-t border-slate-200/65 flex flex-wrap items-center justify-between gap-2">
                           <label className="text-[10px] font-bold text-slate-600 uppercase tracking-tight flex items-center gap-1.5 cursor-pointer hover:text-indigo-600 transition-colors">
                              <input 
                                type="checkbox" 
                                checked={!!w.p2pEnabled} 
                                onChange={() => handleToggleP2P(w.id, !!w.p2pEnabled)}
                                className="w-3.5 h-3.5 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
                              />
                              P2P
                           </label>
                           
                           <label className="text-[10px] font-bold text-slate-600 uppercase tracking-tight flex items-center gap-1.5 cursor-pointer hover:text-emerald-600 transition-colors">
                              <input 
                                type="checkbox" 
                                checked={w.depositEnabled !== false} 
                                onChange={() => handleToggleDeposit(w.id, w.depositEnabled !== false)}
                                className="w-3.5 h-3.5 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
                              />
                              Dep
                           </label>
                           
                           <label className="text-[10px] font-bold text-slate-600 uppercase tracking-tight flex items-center gap-1.5 cursor-pointer hover:text-rose-600 transition-colors">
                              <input 
                                type="checkbox" 
                                checked={w.withdrawEnabled !== false} 
                                onChange={() => handleToggleWithdraw(w.id, w.withdrawEnabled !== false)}
                                className="w-3.5 h-3.5 text-rose-600 rounded border-slate-300 focus:ring-rose-500"
                              />
                              With
                           </label>

                           <button 
                              onClick={async () => {
                                 if (!confirm("Delete this coin and all linked system balances?")) return;
                                 await fetch(`/api/admin/wallets/${w.id}`, { method: 'DELETE' });
                                 fetchData(true);
                              }}
                              className="text-rose-500 hover:text-rose-700 text-[11px] font-bold flex items-center gap-1"
                           >
                              <span className="bg-rose-50 p-1 rounded hover:bg-rose-100 transition-colors">
                                <AlertTriangle size={12} />
                              </span>
                              Delete
                           </button>
                        </div>
                     </div>
                  ))}
               </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'notifications' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
            <Bell className="text-rose-500" />
            Send Push Notification
          </h3>
          <p className="text-gray-500 text-sm mb-6">
            Send a direct notification message to a specific customer or to everyone.
          </p>
          <form onSubmit={handleSendNotification} className="space-y-4 max-w-md">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Target Customer</label>
              <select 
                 value={notifyEmail}
                 onChange={e => setNotifyEmail(e.target.value)}
                 className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 hover:border-gray-300 transition-colors"
              >
                 <option value="all">Every Customer (Global)</option>
                 {users.map(u => <option key={u.email} value={u.email}>{u.name} ({u.email})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Notification Title</label>
              <input
                type="text"
                required
                value={notifyTitle}
                onChange={(e) => setNotifyTitle(e.target.value)}
                placeholder="e.g. Special Offer!"
                className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Message Detail</label>
              <textarea
                required
                value={notifyMessage}
                onChange={(e) => setNotifyMessage(e.target.value)}
                placeholder="Write your message here..."
                rows={3}
                className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none"
              ></textarea>
            </div>
            {notifyStatus && (
              <div className={`p-3 rounded-lg text-sm font-medium ${
                notifyStatus.startsWith('Error') || notifyStatus.startsWith('Failed')
                  ? 'bg-rose-50 text-rose-600' 
                  : 'bg-emerald-50 text-emerald-600'
              }`}>
                {notifyStatus}
              </div>
            )}
            <button
              type="submit"
              className="w-full bg-rose-600 hover:bg-rose-700 text-white font-bold py-3 px-4 rounded-xl transition-colors shadow-sm"
            >
              Send Notification
            </button>
          </form>
        </div>
      )}

      {activeTab === 'chats' && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 flex h-[600px] overflow-hidden">
           <div className="w-1/3 border-r border-gray-100 flex flex-col bg-slate-50">
              <div className="p-4 border-b border-gray-100 bg-white">
                 <h3 className="font-bold text-slate-800">Customer Chats</h3>
                 <p className="text-xs text-slate-500 mt-1">Select a customer to reply</p>
              </div>
              <div className="flex-1 overflow-y-auto">
                 {Object.keys(allChats).length === 0 ? (
                    <div className="p-4 text-sm text-slate-400 text-center mt-4">No active chats.</div>
                 ) : (
                    Object.keys(allChats).map(email => {
                       const msgs = allChats[email];
                       const lastMsg = msgs[msgs.length - 1];
                       const u = users.find(u => u.email === email);
                       return (
                          <button 
                             key={email}
                             onClick={() => setSelectedChatUser(email)}
                             className={`w-full text-left p-4 border-b border-gray-100 hover:bg-indigo-50 transition-colors ${selectedChatUser === email ? 'bg-indigo-50 border-l-4 border-l-indigo-600' : ''}`}
                          >
                             <div className="font-bold text-sm text-slate-800 truncate">{u ? u.name : email}</div>
                             <div className="text-xs text-slate-500 truncate mt-1">{lastMsg.text}</div>
                          </button>
                       )
                    })
                 )}
              </div>
           </div>
           
           <div className="w-2/3 flex flex-col bg-white relative">
              {selectedChatUser ? (
                 <>
                    <div className="p-4 border-b border-gray-100 bg-white shadow-sm z-10 flex items-center justify-between">
                       <div>
                          <h4 className="font-bold text-slate-800">{users.find(u => u.email === selectedChatUser)?.name || 'Unknown'}</h4>
                          <span className="text-xs text-slate-500">{selectedChatUser}</span>
                       </div>
                    </div>
                    <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50">
                       {(allChats[selectedChatUser] || []).map((msg: any, mIdx: number) => (
                           <div key={(msg.id || mIdx) + '-chat-' + mIdx} className={`flex ${msg.sender === 'admin' ? 'justify-end' : 'justify-start'}`}>
                               <div className={`max-w-[80%] rounded-2xl p-3 text-sm ${
                                   msg.sender === 'admin' 
                                     ? 'bg-indigo-600 text-white rounded-br-none' 
                                     : 'bg-white text-slate-700 border border-slate-200 shadow-sm rounded-bl-none'
                               }`}>
                                   <p>{msg.text}</p>
                                   <p className={`text-[10px] mt-1 text-right block ${msg.sender === 'admin' ? 'text-indigo-200' : 'text-slate-400'}`}>
                                       {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                   </p>
                               </div>
                           </div>
                       ))}
                       <div ref={messagesEndRef} />
                    </div>
                    <div className="p-3 bg-white border-t border-gray-100">
                       <form onSubmit={handleAdminChatSend} className="flex gap-2">
                           <input 
                               type="text"
                               value={chatInput}
                               onChange={e => setChatInput(e.target.value)}
                               placeholder="Type reply here..."
                               className="flex-1 bg-slate-50 border border-slate-200 rounded-full px-4 py-2 outline-none focus:border-indigo-500 transition-colors text-sm"
                           />
                           <button 
                               type="submit"
                               disabled={!chatInput.trim()}
                               className="bg-indigo-600 text-white rounded-full p-2 w-10 h-10 flex items-center justify-center disabled:opacity-50 transition-colors hover:bg-indigo-700 shrink-0"
                           >
                               <Send size={16} />
                           </button>
                       </form>
                    </div>
                 </>
              ) : (
                 <div className="flex-1 flex flex-col items-center justify-center text-slate-400">
                    <MessagesSquare size={48} className="mb-4 text-slate-200" />
                    <p>Select a chat from the left sidebar</p>
                 </div>
              )}

         </div>
       </div>
      )}

      {activeTab === 'users' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
             <h3 className="font-semibold text-lg">
               Registered Customers ({users.filter(u => !userSearchQuery || (u.email && u.email.toLowerCase().includes(userSearchQuery.toLowerCase())) || (u.name && u.name.toLowerCase().includes(userSearchQuery.toLowerCase()))).length})
             </h3>
             <div className="relative w-full md:w-64">
               <input 
                 type="text" 
                 placeholder="Search customers..." 
                 value={userSearchQuery}
                 onChange={(e) => setUserSearchQuery(e.target.value)}
                 className="w-full pl-3 pr-4 py-2 rounded-lg text-sm border border-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
               />
             </div>
          </div>
          
          {users.filter(u => !userSearchQuery || (u.email && u.email.toLowerCase().includes(userSearchQuery.toLowerCase())) || (u.name && u.name.toLowerCase().includes(userSearchQuery.toLowerCase()))).length === 0 ? (
            <div className="text-center py-12 text-gray-500">No users found.</div>
          ) : (
            <div className="space-y-4">
              {users.filter(u => !userSearchQuery || (u.email && u.email.toLowerCase().includes(userSearchQuery.toLowerCase())) || (u.name && u.name.toLowerCase().includes(userSearchQuery.toLowerCase()))).map((user, idx) => (
                <div key={user.email + '-user-' + idx} className="border border-gray-100 rounded-xl p-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                    <div>
                      <h4 className="font-bold text-gray-900 flex items-center gap-2">
                        <User size={18} className="text-indigo-500" />
                        {user.name}
                      </h4>
                      <p className="text-sm text-gray-500 flex items-center gap-2 mt-1">
                        <Mail size={14} className="text-gray-400" />
                        {user.email}
                      </p>
                      <p className="text-xs text-gray-400 mt-1">
                        Last Active: {new Date(user.lastSync).toLocaleString()}
                      </p>
                    </div>
                    <div className="text-left md:text-right flex flex-col md:items-end">
                      <div className="mb-2">
                        <span className="block text-xs uppercase tracking-wider text-gray-500 mb-1">Current Balance</span>
                        <span className="text-2xl font-black text-indigo-600">{formatCoinBalance(user.balance)} <span className="text-sm text-indigo-400">Coins</span></span>
                      </div>
                      <button 
                        onClick={() => toggleUserBlock(user.email, !user.isBlocked)}
                        className={`text-xs px-3 py-1.5 rounded-lg font-bold transition-colors ${user.isBlocked ? 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100' : 'bg-rose-50 text-rose-600 hover:bg-rose-100'}`}
                      >
                        {user.isBlocked ? 'Unblock User' : 'Block User'}
                      </button>
                      <div className="flex flex-col gap-2">
                        <select
                          className="text-xs px-2 py-1 rounded border border-gray-200"
                          onChange={(e) => {
                             const email = user.email;
                             const perms = e.target.value === 'all' ? ['all'] : [e.target.value];
                             if (confirm('Are you sure you want to update permissions?')) {
                                fetch('/api/admin/admins', {
                                  method: 'POST',
                                  headers: {'Content-Type': 'application/json'},
                                  body: JSON.stringify({ email, permissions: perms })
                                }).then(() => fetchData(true));
                             }
                          }}
                          value={admins[user.email] ? admins[user.email][0] : ''}
                        >
                          <option value="">Not Admin</option>
                          <option value="all">Full Access</option>
                          <option value="deposits">Deposits Only</option>
                          <option value="withdrawals">Withdrawals Only</option>
                        </select>
                        
                        <button 
                          onClick={async () => {
                              if (!confirm('Are you sure you want to remove admin access?')) return;
                              await fetch('/api/admin/admins/delete', {
                                method: 'POST',
                                headers: {'Content-Type': 'application/json'},
                                body: JSON.stringify({ email: user.email })
                              });
                              fetchData(true);
                          }}
                          className="text-xs px-3 py-1.5 rounded-lg font-bold bg-rose-100 text-rose-700 hover:bg-rose-200"
                        >
                          Revoke
                        </button>
                      </div>
                    </div>
                  </div>
                  
                  <div className="bg-slate-50 rounded-lg p-3">
                    <h5 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">History ({user.transactions?.length || 0})</h5>
                    {(!user.transactions || user.transactions.length === 0) ? (
                      <p className="text-xs text-slate-400 italic">No transactions</p>
                    ) : (
                      <div>
                        <div className="flex justify-between items-center px-2 mb-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                          <span>Transaction</span>
                          <span>Amount</span>
                        </div>
                        <div className="max-h-96 overflow-y-auto space-y-1 pr-2 no-scrollbar">
                          {(user.transactions || []).map((tx: any, tIdx: number) => (
                          <div key={(tx.id || tIdx) + '-utx-' + tIdx} className="flex justify-between items-center text-xs bg-white px-2 py-1.5 rounded border border-slate-100">
                            <div>
                              <span className="font-semibold">{tx.title}</span>
                              <div className="flex items-center gap-2 mt-1">
                                <span className="text-[10px] text-slate-400 block">{new Date(tx.date).toLocaleString()}</span>
                                {tx.trxId && (
                                  <ClickToCopy 
                                    text={tx.trxId} 
                                    label="ID: " 
                                    className="font-mono text-[9px] font-semibold text-indigo-600 bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded inline-flex shadow-sm"
                                  />
                                )}
                              </div>
                            </div>
                            <div className="text-right">
                              <span className={`font-bold ${tx.type === 'earn' || tx.type === 'deposit' ? 'text-emerald-500' : 'text-rose-500'}`}>
                                {tx.type === 'earn' || tx.type === 'deposit' ? '+' : '-'}{formatCoinBalance(tx.amount)}
                              </span>
                            </div>
                          </div>
                        ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'deposits' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <h3 className="font-semibold text-lg mb-4">Deposit Requests ({filteredDeposits.length})</h3>
          
          {filteredDeposits.length === 0 ? (
            <div className="text-center py-12 text-gray-500">No deposit requests yet.</div>
          ) : (
            <div className="space-y-4">
              {filteredDeposits.map((item, dIdx) => (
                <div key={item.id + '-dep-' + dIdx} className="border border-gray-100 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex-1">
                    <span className="block text-gray-400 text-xs uppercase tracking-wider mb-2">User Details</span>
                    <div className="flex items-center gap-3 mb-4">
                      <span className="font-medium text-gray-900 flex items-center gap-1">
                        <User size={16} className="text-gray-400" /> {item.userName}
                      </span>
                      <span className="text-sm text-gray-500 flex items-center gap-1">
                        <Mail size={14} className="text-gray-400" /> {item.userEmail}
                      </span>
                    </div>
                    
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm text-gray-600">
                      <div>
                        <span className="block text-gray-400 text-xs uppercase tracking-wider mb-1">Amount</span>
                        <span className="font-bold text-emerald-600">{item.amount} Coins</span>
                      </div>
                      <div>
                        <span className="block text-gray-400 text-xs uppercase tracking-wider mb-1">Method</span>
                        <span className="capitalize font-medium">{item.method}</span>
                      </div>
                      <div className="col-span-2">
                        <span className="block text-gray-400 text-xs uppercase tracking-wider mb-1">TrxID / Sender</span>
                        <ClickToCopy 
                          text={item.trxId} 
                          className="font-mono text-[10px] font-semibold text-indigo-600 bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded inline-flex shadow-sm"
                        />
                        <span className="block mt-2 font-medium">{item.senderAccount}</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex flex-row md:flex-col items-center md:items-end justify-between md:justify-center shrink-0 border-t md:border-t-0 md:border-l border-gray-100 pt-4 md:pt-0 md:pl-4">
                    <span className="text-xs text-gray-500 mb-2 flex items-center gap-1">
                      <Clock size={12} /> {new Date(item.createdAt).toLocaleString()}
                    </span>
                    <span className={`px-3 py-1 rounded-full text-xs font-medium capitalize ${
                      item.status === 'pending' ? 'bg-yellow-100 text-yellow-700' : 
                      item.status === 'confirmed' || item.status === 'approved' ? 'bg-green-100 text-green-700' : 
                      'bg-red-100 text-red-700'
                    }`}>
                      {item.status}
                    </span>
                    {item.status === 'pending' && (
                      <div className="flex gap-2 mt-2">
                        <button 
                          onClick={() => updateStatus('deposits', item.id, 'rejected')}
                          className="text-xs bg-rose-100 text-rose-600 px-3 py-1.5 rounded-lg font-medium hover:bg-rose-200 transition-colors"
                        >
                          Reject
                        </button>
                        <button 
                          onClick={() => updateStatus('deposits', item.id, 'confirmed')}
                          className="text-xs bg-emerald-600 text-white px-3 py-1.5 rounded-lg font-medium hover:bg-emerald-500 transition-colors"
                        >
                          Confirm
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'withdrawals' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <h3 className="font-semibold text-lg mb-4">Recent Withdrawals ({filteredWithdrawals.length})</h3>
          
          {/* Real-time Hot Wallet Balance display for Payout Admin */}
          <div className="mb-6 bg-slate-50 border border-slate-200/60 rounded-xl p-5 shadow-inner font-sans">
            <h4 className="font-bold text-gray-700 mb-3 text-xs uppercase tracking-wider flex items-center gap-1.5">
              <Wallet size={14} className="text-indigo-600" /> Hot Wallet Status & Payout Balances
            </h4>
            {cryptoLoading ? (
              <div className="flex items-center gap-2 text-xs text-gray-500 py-3">
                <div className="animate-spin rounded-full h-4.5 w-4.5 border-b-2 border-indigo-600"></div>
                Checking Hot Wallet balances (Polygon network)...
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-3 bg-white border border-gray-100 rounded-lg shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
                  <span className="text-gray-500 text-[11px] font-semibold tracking-wide uppercase">Derived Wallet Signer:</span>
                  <span className="font-mono text-xs text-slate-800 break-all select-all font-semibold bg-slate-50 border border-slate-100 px-2 py-0.5 rounded">
                    {cryptoConfig.derivedAddress || "Not Configured (Missing Private Key)"}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-4 bg-white border border-gray-100 rounded-lg shadow-sm flex flex-col justify-center items-center py-4">
                    <span className="text-gray-400 text-[10px] mb-1 uppercase font-bold text-center tracking-wider text-slate-500">Polygon (POL) Balance</span>
                    <span className="font-mono text-xl font-bold text-indigo-600 text-center mt-1">
                      {parseFloat(cryptoConfig.balance || "0").toLocaleString(undefined, { maximumFractionDigits: 6 })} POL
                    </span>
                    <span className="text-[9px] text-gray-400 mt-1.5 uppercase text-center">Network Transaction Gas Fee</span>
                  </div>

                  <div className="p-4 bg-white border border-gray-100 rounded-lg shadow-sm flex flex-col justify-center items-center py-4">
                    <span className="text-gray-400 text-[10px] mb-1 uppercase font-bold text-center tracking-wider text-slate-500">Polygon USDC Balance</span>
                    <span className="font-mono text-xl font-bold text-blue-600 text-center mt-1">
                      {parseFloat(cryptoConfig.usdcBalance || cryptoConfig.usdtBalance || "0").toLocaleString(undefined, { maximumFractionDigits: 6 })} USDC
                    </span>
                    <span className="text-[9px] text-gray-400 mt-1.5 uppercase text-center">Auto-Payout Token Reserve</span>
                  </div>

                  <div className="p-4 bg-white border border-gray-100 rounded-lg shadow-sm flex flex-col justify-center items-center py-4">
                    <span className="text-gray-400 text-[10px] mb-1 uppercase font-bold text-center tracking-wider text-slate-500">Zahiracoin Token Balance</span>
                    <span className="font-mono text-xl font-bold text-emerald-600 text-center mt-1">
                      {parseFloat(cryptoConfig.polygonTokenBalance || "0").toLocaleString(undefined, { maximumFractionDigits: 6 })} {cryptoConfig.polygonTokenSymbol || "ZHC"}
                    </span>
                    <span className="text-[9px] text-gray-400 mt-1.5 uppercase text-center">Zahiracoin Reserve</span>
                  </div>
                </div>
                {cryptoConfig.errorLogs && (
                  <div className="p-3 bg-rose-50 border border-rose-100 text-rose-600 rounded-lg font-mono text-xs break-all whitespace-pre-wrap">
                    <span className="font-bold block mb-1">State Error:</span>
                    {cryptoConfig.errorLogs}
                  </div>
                )}
                <div className="text-[11px] text-gray-500 leading-relaxed bg-amber-50 border border-amber-100/50 p-3 rounded-lg">
                  <span className="font-bold text-amber-800 block mb-1">Important Safety Notice:</span>
                  Keep the hot wallet funded with enough USDC and Zahiracoin to cover gas costs and transfer payouts to users.
                </div>
              </div>
            )}
          </div>
          
          {filteredWithdrawals.length === 0 ? (
            <div className="text-center py-12 text-gray-500">No withdrawal requests yet.</div>
          ) : (
            <div className="space-y-4">
              {filteredWithdrawals.map((item, wIdx) => (
                <div key={item.id + '-wth-' + wIdx} className="border border-gray-100 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex-1">
                    <span className="block text-gray-400 text-xs uppercase tracking-wider mb-2">User Details</span>
                    <div className="flex items-center gap-3 mb-4">
                      <span className="font-medium text-gray-900 flex items-center gap-1">
                        <User size={16} className="text-gray-400" /> {item.userName}
                      </span>
                      <span className="text-sm text-gray-500 flex items-center gap-1">
                        <Mail size={14} className="text-gray-400" /> {item.userEmail}
                      </span>
                    </div>
                    
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm text-gray-600">
                      <div>
                        <span className="block text-gray-400 text-xs uppercase tracking-wider mb-1">Amount</span>
                        <span className="font-medium text-indigo-600">{item.amount} Coins</span>
                      </div>
                      <div>
                        <span className="block text-gray-400 text-xs uppercase tracking-wider mb-1">Method</span>
                        <span className="capitalize">{item.method}</span>
                      </div>
                      <div>
                        <span className="block text-gray-400 text-xs uppercase tracking-wider mb-1">TrxID</span>
                        <ClickToCopy 
                          text={item.trxId || String(item.id)} 
                          className="font-mono text-[10px] font-semibold text-indigo-600 bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded inline-flex shadow-sm"
                        />
                      </div>
                      <div className="col-span-1">
                        <span className="block text-gray-400 text-xs uppercase tracking-wider mb-1">Account Info</span>
                        {item.method === 'crypto' ? (
                          <span className="break-all">{item.cryptoAddress}</span>
                        ) : (
                          <span>{item.accountName} - {item.accountNumber}</span>
                        )}
                      </div>
                    </div>
                    {item.payoutError && (
                      <div className="mt-3 p-2 bg-rose-50 border border-rose-100/60 rounded-lg text-rose-600 text-xs font-mono break-all leading-relaxed whitespace-pre-wrap">
                        <span className="font-bold">❌ Payout Error:</span> {item.payoutError}
                      </div>
                    )}
                  </div>
                  
                  <div className="flex flex-row md:flex-col items-center md:items-end justify-between md:justify-center shrink-0 border-t md:border-t-0 md:border-l border-gray-100 pt-4 md:pt-0 md:pl-4">
                    <span className="text-xs text-gray-500 mb-2 flex items-center gap-1">
                      <Clock size={12} /> {new Date(item.createdAt).toLocaleString()}
                    </span>
                    <span className={`px-3 py-1 rounded-full text-xs font-medium capitalize ${
                      item.status === 'pending' ? 'bg-yellow-100 text-yellow-700' : 
                      item.status === 'confirmed' || item.status === 'approved' ? 'bg-green-100 text-green-700' : 
                      'bg-red-100 text-red-700'
                    }`}>
                      {item.status}
                    </span>
                    {item.status === 'pending' && (
                      <div className="flex gap-2 mt-2 flex-wrap justify-end">
                        <button 
                          onClick={() => updateStatus('withdrawals', item.id, 'rejected')}
                          className="text-xs bg-rose-100 text-rose-600 px-3 py-1.5 rounded-lg font-medium hover:bg-rose-200 transition-colors"
                        >
                          Reject
                        </button>
                        {item.cryptoAddress && (
                          <button 
                            onClick={() => handlePayViaBlockchain(item.id)}
                            className="text-xs bg-indigo-600 text-white px-3 py-1.5 rounded-lg font-medium hover:bg-indigo-500 transition-colors shadow-sm"
                          >
                            Pay on Chain
                          </button>
                        )}
                        <button 
                          onClick={() => updateStatus('withdrawals', item.id, 'confirmed')}
                          className="text-xs bg-emerald-600 text-white px-3 py-1.5 rounded-lg font-medium hover:bg-emerald-500 transition-colors"
                        >
                          Confirm
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'smtp' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
            <Mail className="text-indigo-600" />
            SMTP & Email Settings
          </h3>
          <p className="text-gray-500 text-sm mb-6">
            Verify your Gmail SMTP credentials and test live email deliveries manually from this panel. Note: Automatic system email notifications have been completely disabled and removed.
          </p>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="space-y-6">
              <div className="bg-slate-50 border border-slate-100 rounded-xl p-4">
                <h4 className="font-bold text-gray-800 mb-3 text-sm uppercase tracking-wider">SMTP Configuration Status</h4>
                {smtpStatusLoading ? (
                  <div className="flex items-center gap-2 text-sm text-gray-500 py-2">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-indigo-600"></div>
                    Checking status...
                  </div>
                ) : smtpConfig ? (
                  <div className="space-y-3 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-gray-500">Status:</span>
                      <span className={`font-bold px-2.5 py-0.5 rounded-full text-xs ${
                        smtpConfig.configured && !smtpConfig.lastError
                          ? 'bg-emerald-100 text-emerald-800'
                          : smtpConfig.configured && smtpConfig.lastError?.includes('535')
                          ? 'bg-rose-100 text-rose-800 animate-pulse'
                          : 'bg-amber-100 text-amber-800'
                      }`}>
                        {smtpConfig.configured && !smtpConfig.lastError
                          ? 'Active & Testing Connected'
                          : smtpConfig.configured && smtpConfig.lastError?.includes('535')
                          ? 'Authentication Failed (535)'
                          : smtpConfig.configured
                          ? 'Warning / Connect Issue'
                          : 'Not Configured (Ethereal Fallback)'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-gray-500">SMTP Email:</span>
                      <span className="font-mono text-gray-900 break-all">{smtpConfig.email || 'None (.env fallback)'}</span>
                    </div>
                    {smtpConfig.lastError && (
                      <div className="mt-2 space-y-2">
                        <div className="p-3 bg-rose-50 border border-rose-100 text-rose-600 rounded-lg text-xs font-mono break-all whitespace-pre-wrap">
                          <span className="font-bold block mb-1 uppercase tracking-tighter">Last Error Logged:</span>
                          {smtpConfig.lastError}
                        </div>
                        
                        {(smtpConfig.lastError.includes('535') || smtpConfig.lastError.includes('Username and Password not accepted')) && (
                          <div className="p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-[11px] leading-relaxed shadow-xs">
                             <div className="flex items-center gap-2 mb-2 font-bold text-amber-900 border-b border-amber-200 pb-1">
                               <AlertTriangle size={14} className="animate-bounce" />
                               HOW TO FIX: USE APP PASSWORD
                             </div>
                             <p className="mb-2 italic opacity-80">Google no longer accepts your normal login password for SMTP. You MUST use an 16-character App Password.</p>
                             <ol className="list-decimal pl-4 space-y-1.5 font-medium">
                               <li>Go to <a href="https://myaccount.google.com" target="_blank" rel="noopener noreferrer" className="underline font-bold hover:text-indigo-600">My Google Account</a>.</li>
                               <li>Enable <b>2-Step Verification</b> in the Security tab.</li>
                               <li>Search for or visit <b>App passwords</b>.</li>
                               <li>Select <b>'App: Mail'</b> and <b>'Device: Other'</b> (name it 'RewardPlay').</li>
                               <li>Copy the <b>16-digit code</b> produced.</li>
                               <li>Paste it into the <b>SMTP Password</b> field below and save.</li>
                             </ol>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-sm text-gray-500">No status feedback yet. Click refresh or test to query.</div>
                )}
              </div>

              <form onSubmit={handleSaveSmtpConfig} className="bg-slate-50 border border-slate-100 rounded-xl p-4 space-y-4">
                <h4 className="font-bold text-gray-800 text-sm uppercase tracking-wider border-b border-gray-100 pb-2">SMTP Configuration</h4>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-1 font-sans">SMTP Host (Leave blank for Gmail)</label>
                    <input
                      type="text"
                      value={smtpEditHost}
                      onChange={(e) => setSmtpEditHost(e.target.value)}
                      placeholder="e.g. smtp.gmail.com or mail.yourdomain.com"
                      className="w-full px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-1 font-sans">SMTP Port</label>
                    <input
                      type="number"
                      value={smtpEditPort}
                      onChange={(e) => setSmtpEditPort(e.target.value)}
                      placeholder="587"
                      className="w-full px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                    />
                  </div>
                  
                  <div className="flex items-center gap-2 pt-4">
                    <input
                      type="checkbox"
                      id="smtpSecure"
                      checked={smtpEditSecure}
                      onChange={(e) => setSmtpEditSecure(e.target.checked)}
                      className="w-4 h-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                    />
                    <label htmlFor="smtpSecure" className="text-xs font-semibold text-gray-600 cursor-pointer">Use SSL (Secure)</label>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-1 font-sans">SMTP Username (Email)</label>
                    <input
                      type="email"
                      required
                      value={smtpEditEmail}
                      onChange={(e) => setSmtpEditEmail(e.target.value)}
                      placeholder="your_email@gmail.com"
                      className="w-full px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-1 font-sans">SMTP Password / App Password</label>
                    <input
                      type="password"
                      required
                      value={smtpEditPassword}
                      onChange={(e) => setSmtpEditPassword(e.target.value)}
                      placeholder="Enter Password"
                      className="w-full px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                    />
                  </div>
                </div>
                
                {smtpSaveStatus && (
                  <div className={`p-2 rounded-lg text-xs font-medium border ${
                    smtpSaveStatus.startsWith('Error') || smtpSaveStatus.includes('failed') || smtpSaveStatus.includes('Failed')
                      ? 'bg-rose-50 border-rose-100 text-rose-600 font-mono'
                      : 'bg-emerald-50 border-emerald-100 text-emerald-600'
                  }`}>
                    {smtpSaveStatus}
                  </div>
                )}
                
                <button
                  type="submit"
                  disabled={smtpSaveSaving}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold py-1.5 px-3 rounded-lg text-xs transition-colors shadow-sm flex items-center justify-center gap-2"
                >
                  {smtpSaveSaving ? "Saving Config..." : "Save SMTP Settings"}
                </button>
              </form>

              <div className="bg-slate-50 border border-slate-100 rounded-xl p-4">
                <h4 className="font-bold text-gray-800 mb-3 text-sm uppercase tracking-wider">Gmail Setup Troubleshooting Guide</h4>
                <div className="text-xs text-gray-600 space-y-2.5 leading-relaxed font-sans">
                  <p>
                    If you are getting a <strong className="text-rose-600">535-5.7.8 username and password not accepted</strong> error, Google requires a generated <strong>App Password</strong> instead of your normal Gmail login password.
                  </p>
                  <ol className="list-decimal list-inside space-y-1 bg-white p-2.5 border border-gray-100 rounded-lg font-mono text-[10px]">
                    <li>Open your Google Accounts Settings (<a href="https://myaccount.google.com" target="_blank" rel="noreferrer" className="text-indigo-600 underline">myaccount.google.com</a>)</li>
                    <li>Enable <strong>2-Step Verification</strong> on your Security tab</li>
                    <li>Search or navigate to <strong>App passwords</strong></li>
                    <li>Create a new application config named <strong>RewardPlay</strong></li>
                    <li>Generate, copy the 16-character pass code, and paste it into `SMTP_PASSWORD` environment variable in your AI Studio secrets panel!</li>
                  </ol>
                  <p className="text-gray-500 italic mt-1 pb-1">
                    * Make sure to restart the dev server after updating any secrets.
                  </p>
                </div>
              </div>
            </div>

            <div className="border border-gray-100 rounded-xl p-5 bg-white shadow-sm self-start">
              <h4 className="font-bold text-gray-800 mb-2">Send SMTP Test Notification</h4>
              <p className="text-gray-500 text-xs mb-4">
                Send a live test message to any email address of your choosing to check credentials.
              </p>
              <form onSubmit={handleSendTestEmail} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1">To Email Address</label>
                  <input
                    type="email"
                    required
                    value={testEmailInput}
                    onChange={(e) => setTestEmailInput(e.target.value)}
                    placeholder="your_email@gmail.com"
                    className="w-full px-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                {testEmailStatus && (
                  <div className={`p-3 rounded-lg text-xs font-medium border ${
                    testEmailStatus.startsWith('Error') || testEmailStatus.includes('failed') || testEmailStatus.includes('Failed')
                      ? 'bg-rose-50 border-rose-100 text-rose-600 font-mono break-all'
                      : 'bg-emerald-50 border-emerald-100 text-emerald-600'
                  }`}>
                    {testEmailStatus}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={testEmailLoading || !testEmailInput}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold py-2.5 px-4 rounded-xl text-sm transition-colors shadow-sm flex items-center justify-center gap-2"
                >
                  {testEmailLoading ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      Sending...
                    </>
                  ) : (
                    "Send Diagnostic Test"
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'autopayout' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
            <Wallet className="text-indigo-600" />
            Automatic USDC Deposit & Payout (Polygon Network)
          </h3>
          <p className="text-gray-500 text-sm mb-6">
            Configure secure Hot Wallet automated payouts and real-time USDC deposit verification on the Polygon network.
          </p>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Left Column: Form Settings */}
            <form onSubmit={handleSaveCryptoConfig} className="space-y-6">
              {/* 1. Outbound Automatic Payouts Config */}
              <div className="border border-slate-100 p-4 rounded-xl space-y-4">
                <h4 className="font-bold text-slate-700 border-b border-gray-100 pb-2 text-xs uppercase tracking-wide">
                  1. Automatic Outbound USDC Payouts (Hot Wallet)
                </h4>
                
                <div className="flex items-center gap-3 bg-indigo-50 border border-indigo-100 p-4 rounded-xl">
                  <input
                    type="checkbox"
                    id="enabledCheckbox"
                    checked={cryptoConfig.enabled}
                    onChange={(e) => setCryptoConfig({ ...cryptoConfig, enabled: e.target.checked })}
                    className="w-5 h-5 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                  />
                  <label htmlFor="enabledCheckbox" className="text-sm font-bold text-slate-800 cursor-pointer select-none font-sans">
                    Enable Instant Automated USDC Payouts
                  </label>
                </div>

                <div className="space-y-4">
                  {/* MATIC Payout Setting */}
                  <div className="border border-slate-100 p-3 rounded-lg bg-slate-50/30 space-y-3">
                    <span className="text-xs font-bold text-indigo-600 uppercase tracking-wide">USDC Payout Settings</span>
                    
                    <div className="grid grid-cols-3 gap-3">
                      <div className="col-span-2">
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-0.5 font-sans">Token Contract Address (Polygon, Leave Blank for Native USDC)</label>
                        <input
                          type="text"
                          required={cryptoConfig.enabled}
                          value={cryptoConfig.usdcPayoutTokenAddress || ''}
                          onChange={(e) => setCryptoConfig({ ...cryptoConfig, usdcPayoutTokenAddress: e.target.value })}
                          placeholder="e.g. 0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359"
                          className="w-full px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-0.5 font-sans">Decimals</label>
                        <input
                          type="number"
                          required={cryptoConfig.enabled}
                          value={cryptoConfig.usdcPayoutDecimals ?? 6}
                          onChange={(e) => setCryptoConfig({ ...cryptoConfig, usdcPayoutDecimals: parseInt(e.target.value, 10) })}
                          className="w-full px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                        />
                      </div>
                    </div>
                    
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-0.5 font-sans">USDC Payout Conversion Rate (USDC Coins per 1 App Coin)</label>
                      <input
                        type="number"
                        step="any"
                        required={cryptoConfig.enabled}
                        value={cryptoConfig.usdcPayoutRate ?? 1.0}
                        onChange={(e) => setCryptoConfig({ ...cryptoConfig, usdcPayoutRate: parseFloat(e.target.value) })}
                        className="w-32 px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                      />
                    </div>
                  </div>

                    {/* Zahiracoin (ZHR) Payout Setting */}
                    <div className="border border-slate-100 p-3 rounded-lg bg-slate-50/30 space-y-3">
                      <span className="text-xs font-bold text-indigo-600 uppercase tracking-wide">Zahiracoin (ZHR) Custom Token Payout Settings</span>
                      
                      <div className="grid grid-cols-3 gap-3">
                        <div className="col-span-2">
                          <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-0.5 font-sans">ZHR Token Contract Address (Polygon)</label>
                          <input
                            type="text"
                            required={cryptoConfig.enabled}
                            value={cryptoConfig.zhcPayoutTokenAddress || ''}
                            onChange={(e) => setCryptoConfig({ ...cryptoConfig, zhcPayoutTokenAddress: e.target.value })}
                            placeholder="ZHR ERC20 Contract address"
                            className="w-full px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-0.5 font-sans">Decimals</label>
                          <input
                            type="number"
                            required={cryptoConfig.enabled}
                            value={cryptoConfig.zhcPayoutDecimals ?? 18}
                            onChange={(e) => setCryptoConfig({ ...cryptoConfig, zhcPayoutDecimals: parseInt(e.target.value, 10) })}
                            className="w-full px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                          />
                        </div>
                      </div>
                      
                      <div>
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-0.5 font-sans">ZHR Payout Conversion Rate (ZHR Tokens per 1 App Coin)</label>
                        <input
                          type="number"
                          step="any"
                          required={cryptoConfig.enabled}
                          value={cryptoConfig.zhcPayoutRate ?? 1.0}
                          onChange={(e) => setCryptoConfig({ ...cryptoConfig, zhcPayoutRate: parseFloat(e.target.value) })}
                          className="w-32 px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                        />
                      </div>
                    </div>
                </div>
              </div>

              {/* 2. Inbound Automatic Deposits Config */}
              <div className="border border-slate-100 p-4 rounded-xl space-y-4">
                <h4 className="font-bold text-slate-700 border-b border-gray-100 pb-2 text-xs uppercase tracking-wide">
                  2. Automatic Inbound Deposits (Real-Time Node Check)
                </h4>

                <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-100 p-4 rounded-xl">
                  <input
                    type="checkbox"
                    id="depositEnabledCheckbox"
                    checked={cryptoConfig.depositEnabled || false}
                    onChange={(e) => setCryptoConfig({ ...cryptoConfig, depositEnabled: e.target.checked })}
                    className="w-5 h-5 text-emerald-600 focus:ring-emerald-500 border-gray-300 rounded"
                  />
                  <label htmlFor="depositEnabledCheckbox" className="text-sm font-bold text-slate-800 cursor-pointer select-none font-sans">
                    Enable Auto Deposit Auditing & Instant Credit (USDC & Zahiracoin/ZHR)
                  </label>
                </div>

                <div className="space-y-4">
                  {/* USDC Deposit Verification Settings */}
                  <div className="border border-slate-100 p-3 rounded-lg bg-slate-50/30 space-y-3">
                    <span className="text-xs font-bold text-emerald-600 uppercase tracking-wide">USDC Deposit Verification</span>
                    
                    <div className="grid grid-cols-3 gap-3">
                      <div className="col-span-2">
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-0.5 font-sans">Deposit Token Contract Address (Polygon, Leave Blank for Native USDC)</label>
                        <input
                          type="text"
                          required={cryptoConfig.depositEnabled}
                          value={cryptoConfig.depositTokenAddress || ''}
                          onChange={(e) => setCryptoConfig({ ...cryptoConfig, depositTokenAddress: e.target.value })}
                          placeholder="e.g. 0xc2132D05D31c914a87C6611C10748AEb04B58e8F"
                          className="w-full px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-0.5 font-sans">Decimals</label>
                        <input
                          type="number"
                          required={cryptoConfig.depositEnabled}
                          value={cryptoConfig.depositDecimals ?? 6}
                          onChange={(e) => setCryptoConfig({ ...cryptoConfig, depositDecimals: parseInt(e.target.value, 10) })}
                          className="w-full px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                        />
                      </div>
                    </div>
                    
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-0.5 font-sans">USDC Deposit Credit Conversion Rate (App Coins credited per 1 USDC/Token)</label>
                      <input
                        type="number"
                        step="any"
                        required={cryptoConfig.depositEnabled}
                        value={cryptoConfig.depositRate ?? 1.0}
                        onChange={(e) => setCryptoConfig({ ...cryptoConfig, depositRate: parseFloat(e.target.value) })}
                        className="w-32 px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                      />
                    </div>
                  </div>

                  {/* Zahiracoin (ZHR) Deposit Verification Settings */}
                  <div className="border border-slate-100 p-3 rounded-lg bg-slate-50/30 space-y-3">
                    <span className="text-xs font-bold text-emerald-600 uppercase tracking-wide">Zahiracoin (ZHR) Custom Token Deposit Verification</span>
                    
                    <div className="grid grid-cols-3 gap-3">
                      <div className="col-span-2">
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-0.5 font-sans">ZHR Deposit Contract Address (Polygon)</label>
                        <input
                          type="text"
                          required={cryptoConfig.depositEnabled}
                          value={cryptoConfig.zhcDepositTokenAddress || ''}
                          onChange={(e) => setCryptoConfig({ ...cryptoConfig, zhcDepositTokenAddress: e.target.value })}
                          placeholder="ZHR ERC20 Contract address"
                          className="w-full px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-0.5 font-sans">Decimals</label>
                        <input
                          type="number"
                          required={cryptoConfig.depositEnabled}
                          value={cryptoConfig.zhcDepositDecimals ?? 18}
                          onChange={(e) => setCryptoConfig({ ...cryptoConfig, zhcDepositDecimals: parseInt(e.target.value, 10) })}
                          className="w-full px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                        />
                      </div>
                    </div>
                    
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-0.5 font-sans">ZHR Deposit Credit Conversion Rate (App Coins credited per 1 ZHR Token)</label>
                      <input
                        type="number"
                        step="any"
                        required={cryptoConfig.depositEnabled}
                        value={cryptoConfig.zhcDepositRate ?? 1.0}
                        onChange={(e) => setCryptoConfig({ ...cryptoConfig, zhcDepositRate: parseFloat(e.target.value) })}
                        className="w-32 px-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="border border-slate-100 p-4 rounded-xl space-y-4">
                <h4 className="font-bold text-slate-700 border-b border-gray-100 pb-2 text-xs uppercase tracking-wide">
                  3. Global Polygon Node Credentials & Wallet Signer
                </h4>
                
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1 font-sans">Polygon RPC Provider URL</label>
                    <input
                      type="url"
                      required
                      value={cryptoConfig.rpcUrl}
                      onChange={(e) => setCryptoConfig({ ...cryptoConfig, rpcUrl: e.target.value })}
                      placeholder="https://polygon-rpc.com"
                      className="w-full px-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                    />
                    <p className="text-[10px] text-gray-400 mt-1 font-sans">
                      Must be an active JSON-RPC node URL. e.g. https://polygon-rpc.com or Infura/Alchemy endpoint.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1 font-sans">Admin Hot Wallet Private Key (For Outbound Payouts Only)</label>
                    <input
                      type="password"
                      required
                      value={cryptoPrivateKey}
                      onChange={(e) => setCryptoPrivateKey(e.target.value)}
                      placeholder="Enter private key (64 characters)"
                      className="w-full px-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                    />
                    <p className="text-[10px] text-gray-400 mt-1 font-sans">
                      Never shared with browser clients. Securely saved in backend datastore.
                    </p>
                  </div>
                </div>
              </div>

              {cryptoStatusText && (
                <div className={`p-3 rounded-lg text-xs font-medium border ${
                  cryptoStatusText.startsWith('Error') || cryptoStatusText.includes('Failed')
                    ? 'bg-rose-50 border-rose-100 text-rose-600 font-mono break-all'
                    : 'bg-emerald-50 border-emerald-100 text-emerald-600'
                }`}>
                  {cryptoStatusText}
                </div>
              )}

              <button
                type="submit"
                disabled={cryptoSaving}
                className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold py-3 px-4 rounded-xl text-sm transition-colors shadow-sm flex items-center justify-center gap-2 cursor-pointer animate-pulse-subtle"
              >
                {cryptoSaving ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    Saving Config...
                  </>
                ) : (
                  "Save System Configuration"
                )}
              </button>
            </form>

            {/* Right Column: Wallet State & Status Diagnostics */}
            <div className="space-y-6">
              <div className="bg-slate-50 border border-slate-200/60 rounded-xl p-5 shadow-inner font-sans">
                <h4 className="font-bold text-gray-800 mb-3 text-sm uppercase tracking-wider font-sans">Hot Wallet Status & Diagnostics</h4>
                
                {cryptoLoading ? (
                  <div className="flex flex-col items-center justify-center text-sm text-gray-500 py-10 gap-3">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-indigo-600"></div>
                    Interrogating Polygon Node...
                  </div>
                ) : (
                  <div className="space-y-4 text-sm font-sans">
                    <div className="p-3 bg-white border border-gray-100 rounded-lg shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
                      <span className="text-gray-500 text-xs shrink-0">Derived Wallet Signer:</span>
                      <span className="font-mono text-xs text-gray-900 break-all select-all block text-left sm:text-right font-semibold">
                        {cryptoConfig.derivedAddress || "Not Configured (Missing Private Key)"}
                      </span>
                    </div>

                     <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="p-4 bg-white border border-gray-100 rounded-lg shadow-sm flex flex-col justify-center items-center py-4">
                        <span className="text-gray-400 text-[10px] mb-1 uppercase font-bold text-center tracking-wider text-slate-500">Polygon (POL) Balance</span>
                        <span className="font-mono text-xl font-bold text-indigo-600 text-center mt-1">
                          {parseFloat(cryptoConfig.balance || "0").toLocaleString(undefined, { maximumFractionDigits: 6 })} POL
                        </span>
                        <span className="text-[9px] text-gray-400 mt-1.5 uppercase text-center">Network Transaction Gas Fee</span>
                      </div>

                      <div className="p-4 bg-white border border-gray-100 rounded-lg shadow-sm flex flex-col justify-center items-center py-4">
                        <span className="text-gray-400 text-[10px] mb-1 uppercase font-bold text-center tracking-wider text-slate-500">Polygon USDC Balance</span>
                        <span className="font-mono text-xl font-bold text-blue-600 text-center mt-1">
                          {parseFloat(cryptoConfig.usdcBalance || cryptoConfig.usdtBalance || "0").toLocaleString(undefined, { maximumFractionDigits: 6 })} USDC
                        </span>
                        <span className="text-[9px] text-gray-400 mt-1.5 uppercase text-center">Auto-Payout Token Reserve</span>
                      </div>

                      <div className="p-4 bg-white border border-gray-100 rounded-lg shadow-sm flex flex-col justify-center items-center py-4">
                        <span className="text-gray-400 text-[10px] mb-1 uppercase font-bold text-center tracking-wider text-slate-500">Zahiracoin Token Balance</span>
                        <span className="font-mono text-xl font-bold text-emerald-600 text-center mt-1">
                          {parseFloat(cryptoConfig.polygonTokenBalance || "0").toLocaleString(undefined, { maximumFractionDigits: 6 })} {cryptoConfig.polygonTokenSymbol || "ZHC"}
                        </span>
                        <span className="text-[9px] text-gray-400 mt-1.5 uppercase text-center">Zahiracoin Reserve</span>
                      </div>
                    </div>

                    {cryptoConfig.errorLogs && (
                      <div className="p-3 bg-rose-50 border border-rose-100 text-rose-600 rounded-lg font-mono text-xs break-all whitespace-pre-wrap">
                        <span className="font-bold block mb-1">State Error:</span>
                        {cryptoConfig.errorLogs}
                      </div>
                    )}

                    <div className="text-[11px] text-gray-500 leading-relaxed bg-amber-50 border border-amber-100/50 p-3 rounded-lg">
                      <span className="font-bold text-amber-800 block mb-1">Important Safety Notice:</span>
                      Your private key is protected. Keep the hot wallet funded with enough USDC and Zahiracoin to cover gas costs and transfer payouts to users.
                    </div>
                  </div>
                )}
              </div>

              <div className="border border-gray-100 rounded-xl p-5 bg-white shadow-sm font-sans">
                <h4 className="font-bold text-gray-800 mb-2">Polygon USDC Automatic Payout FAQ</h4>
                <div className="text-xs text-gray-600 space-y-3 leading-relaxed">
                  <p>
                    <strong>1. Native USDC vs ERC-20 Tokens:</strong> If Token Address is blank, transfers default to native USDC. If you wish to distribute custom ERC-20 tokens, enter the contract address, and ensure decimals are correct (e.g. 6 for USDC, or token-specific like 18 for custom tokens).
                  </p>
                  <p>
                    <strong>2. Conversion Formula:</strong> A user withdraws 1,000 game coins. If the conversion rate is 0.01, the system attempts to pay out 1,000 * 0.01 = 10 POL/Token.
                  </p>
                  <p>
                    <strong>3. Insufficient Gas / Funds:</strong> If the transaction fails, the withdrawal remains "Pending" and records the error log in State Error. Secure your funds and try again.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'promoted_ads' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 animate-fade-in">
          <h3 className="font-semibold text-lg mb-4 flex items-center gap-2 text-indigo-600">
            <Sparkles className="animate-pulse text-indigo-500 font-bold" />
            Promote New Ad / Announcement (Dashboard Banners)
          </h3>
          <p className="text-gray-500 text-sm mb-6 font-medium leading-relaxed">
            Create custom banner announcements or direct advertisements. These ads will display at the top of every customer's dashboard in a beautiful responsive slider/carousel card.
          </p>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <form onSubmit={handleSavePromotedAd} className="space-y-4 bg-slate-50/50 p-5 rounded-2xl border border-slate-100 shadow-inner">
              <h4 className="font-extrabold text-xs uppercase text-slate-400 tracking-wider mb-2">
                {editingPromoId ? '✏️ Edit Promoted Announcement' : '📣 Complete Ad Form Details'}
              </h4>
              
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1 uppercase tracking-tight">Ad Title *</label>
                <input
                  type="text"
                  required
                  value={promoTitle}
                  onChange={(e) => setPromoTitle(e.target.value)}
                  placeholder="e.g. 🚀 Earn 2x Staking Rewards Today"
                  className="w-full px-4 py-2 border border-gray-200 bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1 uppercase tracking-tight">Main Ad Text / Description *</label>
                <textarea
                  required
                  value={promoDescription}
                  onChange={(e) => setPromoDescription(e.target.value)}
                  placeholder="Detailed promotion message to display in the banner card..."
                  rows={3}
                  className="w-full px-4 py-2 border border-gray-200 bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm resize-none"
                ></textarea>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1 uppercase tracking-tight font-sans">Button Label (Optional)</label>
                  <input
                    type="text"
                    value={promoButtonText}
                    onChange={(e) => setPromoButtonText(e.target.value)}
                    placeholder="e.g. Start Mining"
                    className="w-full px-4 py-2 border border-gray-200 bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1 uppercase tracking-tight font-sans">Button Link (Optional)</label>
                  <select
                     value={promoButtonLink}
                     onChange={(e) => setPromoButtonLink(e.target.value)}
                     className="w-full px-4 py-2 border border-gray-200 bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                  >
                     <option value="">No Button Action</option>
                     <option value="p2p">P2P Trade View</option>
                     <option value="mining">Mining View</option>
                     <option value="wallet">Wallet Balance View</option>
                     <option value="deposit">Deposit View</option>
                     <option value="withdraw">Withdraw View</option>
                     <option value="affiliate">Referral View</option>
                     <option value="support">Support Chat View</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1 uppercase tracking-tight">Banner Image / Icon URL (Optional)</label>
                <input
                  type="text"
                  value={promoImageUrl}
                  onChange={(e) => setPromoImageUrl(e.target.value)}
                  placeholder="e.g. https://icons8.com/some-url.png"
                  className="w-full px-4 py-2 border border-gray-200 bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1 uppercase tracking-tight font-sans">Banner Color Accent</label>
                  <select
                     value={promoColor}
                     onChange={(e) => setPromoColor(e.target.value)}
                     className="w-full px-4 py-2 border border-gray-200 bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                  >
                     <option value="indigo">🌌 Cosmic Indigo</option>
                     <option value="emerald">💚 Premium Emerald</option>
                     <option value="purple">💜 Vibrant Purple</option>
                     <option value="rose">❤️ Passion Rose</option>
                     <option value="amber">💛 Warm Amber</option>
                     <option value="slate">🖤 Professional Slate</option>
                  </select>
                </div>
                <div className="flex items-center gap-2 mt-5">
                  <input
                    type="checkbox"
                    id="promoActive"
                    checked={promoActive}
                    onChange={(e) => setPromoActive(e.target.checked)}
                    className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500 cursor-pointer"
                  />
                  <label htmlFor="promoActive" className="text-xs font-bold text-gray-700 cursor-pointer uppercase tracking-tight select-none">Enable Live Card</label>
                </div>
              </div>

              {promoStatus && (
                <div className={`p-3 rounded-lg text-xs font-bold ${
                  promoStatus.includes('Error') || promoStatus.includes('failed') || promoStatus.includes('required')
                    ? 'bg-rose-50 text-rose-600' 
                    : 'bg-emerald-50 text-emerald-600'
                }`}>
                  {promoStatus}
                </div>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="submit"
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold py-3 px-4 rounded-xl transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer text-sm"
                >
                  <Sparkles size={16} />
                  {editingPromoId ? 'Update Config' : 'Publish to Customers'}
                </button>
                {editingPromoId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPromoId(null);
                      setPromoTitle('');
                      setPromoDescription('');
                      setPromoButtonText('');
                      setPromoButtonLink('');
                      setPromoImageUrl('');
                      setPromoActive(true);
                      setPromoColor('indigo');
                      setPromoStatus('');
                    }}
                    className="px-4 py-3 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-xl text-sm transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <div className="space-y-4">
              <h4 className="font-extrabold text-xs uppercase text-slate-400 tracking-wider">
                📢 Active & Planned Promotional Ads ({promotedAds.length})
              </h4>
              <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                {promotedAds.length === 0 ? (
                  <div className="text-center py-10 bg-slate-50 border border-slate-100 rounded-2xl">
                     <Sparkles className="text-slate-300 mx-auto mb-2" size={32} />
                     <p className="text-slate-400 text-xs font-semibold uppercase">No promoted ads currently configured.</p>
                  </div>
                ) : (
                  promotedAds.map((ad: any) => {
                     const colorMap: Record<string, string> = {
                        indigo: 'from-indigo-600 to-blue-700 text-white',
                        emerald: 'from-emerald-600 to-teal-800 text-white',
                        purple: 'from-purple-600 to-indigo-800 text-white',
                        rose: 'from-rose-600 to-red-700 text-white',
                        amber: 'from-amber-500 to-orange-600 text-white',
                        slate: 'from-slate-800 to-slate-950 text-white'
                     };
                     const bgStyle = colorMap[ad.color || 'indigo'] || colorMap.indigo;

                     return (
                        <div key={ad.id} className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm hover:border-slate-300 transition-colors">
                           <div className="flex items-start justify-between gap-3 mb-2">
                              <div>
                                 <span className={`inline-block text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full mb-1 border ${
                                    ad.active ? 'bg-emerald-50 text-emerald-600 border-emerald-200' : 'bg-slate-100 text-slate-500 border-slate-200'
                                 }`}>
                                    {ad.active ? '● LIVE ON DASHBOARD' : 'PAUSED'}
                                 </span>
                                 <h5 className="font-black text-slate-800 text-sm leading-snug">{ad.title}</h5>
                              </div>
                              <div className="flex gap-1.5 shrink-0">
                                 <button
                                    onClick={() => handleTogglePromotedAdActive(ad)}
                                    title={ad.active ? "Pause Announcement" : "Publish Announcement"}
                                    className={`p-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                                       ad.active ? 'bg-amber-50 border-amber-200 text-amber-600 hover:bg-amber-100' : 'bg-emerald-50 border-emerald-200 text-emerald-600 hover:bg-emerald-100'
                                    }`}
                                 >
                                    {ad.active ? <Pause size={14} /> : <Play size={14} />}
                                 </button>
                                 <button
                                    onClick={() => handleEditPromotedAdClick(ad)}
                                    title="Edit Announcement"
                                    className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer"
                                 >
                                    <Edit2 size={14} />
                                 </button>
                                 <button
                                    onClick={() => handleDeletePromotedAd(ad.id)}
                                    title="Delete Announcement"
                                    className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors cursor-pointer"
                                 >
                                    <Trash2 size={14} />
                                 </button>
                              </div>
                           </div>

                           <p className="text-xs text-slate-600 mb-3 font-medium line-clamp-2 leading-relaxed">{ad.description}</p>
                           
                           <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl">
                              <span className="text-[10px] font-extrabold text-slate-400 block mb-1 uppercase tracking-wider">Preview Accent Theme</span>
                              <div className={`rounded-xl p-3 bg-gradient-to-br ${bgStyle} shadow-sm flex items-center justify-between gap-4 text-left`}>
                                 <div className="flex items-center gap-2.5 min-w-0">
                                    {ad.imageUrl && <img src={ad.imageUrl} alt="" className="w-8 h-8 rounded-lg object-contain bg-white/10 p-1 block shrink-0" referrerPolicy="no-referrer" />}
                                    <div className="min-w-0">
                                       <div className="font-bold text-[11px] truncate leading-tight">{ad.title}</div>
                                       <div className="text-[9px] text-white/80 truncate font-semibold leading-tight">{ad.description}</div>
                                    </div>
                                 </div>
                                 {ad.buttonText && (
                                    <span className="bg-white text-slate-900 font-extrabold text-[9px] px-3 py-1.5 rounded-lg shadow-sm block shrink-0">
                                       {ad.buttonText}
                                    </span>
                                 )}
                              </div>
                           </div>
                        </div>
                     );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'kyc' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 animate-fade-in text-left">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-4 pb-2 border-b border-gray-100">
            <div>
              <h3 className="font-semibold text-lg flex items-center gap-2 text-slate-900">
                <ShieldCheck className="text-emerald-500" />
                Customer Identity Verification (KYC)
              </h3>
              <p className="text-xs text-gray-500 mt-1">Review and audit customer submitted identity verifications.</p>
            </div>
            <button 
              type="button"
              onClick={() => fetchData(true)}
              className="text-xs text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer shadow-sm shrink-0"
            >
              Refresh List
            </button>
          </div>

          {kycFeedback && (
            <div className={`mb-4 p-4 rounded-xl text-xs font-bold leading-relaxed border ${
              kycFeedback.isError 
                ? 'bg-rose-50 text-rose-800 border-rose-200 animate-pulse' 
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}>
              <div className="flex items-center justify-between gap-1">
                <span>{kycFeedback.message}</span>
                <button
                  type="button"
                  onClick={() => setKycFeedback(null)}
                  className="font-extrabold text-slate-400 hover:text-slate-600 transition-colors uppercase text-[9px] underline shrink-0 cursor-pointer ml-2"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {kycRequests.length === 0 ? (
            <div className="text-center py-12 bg-slate-50 border border-slate-100 rounded-2xl">
              <ShieldCheck className="text-slate-300 mx-auto mb-3 animate-pulse" size={40} />
              <p className="text-slate-500 text-sm font-semibold uppercase">No ID Verification records found.</p>
              <p className="text-slate-400 text-xs mt-1">Requests will appear here when customers submit identity documents.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {kycRequests.map((request: any, idx: number) => {
                const isActionPending = kycActionLoading === request.email;
                return (
                  <div key={request.email + '-kyc-' + idx} className="p-5 border border-slate-200 rounded-2xl bg-slate-50/50 hover:bg-slate-50 transition-colors">
                    <div className="flex flex-col lg:flex-row gap-6">
                      {/* Document Details Info */}
                      <div className="flex-1 space-y-3 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-slate-800 text-base">{request.fullName}</span>
                          <span className="text-slate-400 font-medium text-xs">({request.email})</span>
                          <span className={`text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full border ${
                            request.status === 'approved' ? 'bg-emerald-50 text-emerald-600 border-emerald-200' :
                            request.status === 'pending' ? 'bg-blue-50 text-blue-600 border-blue-200 animate-pulse' :
                            'bg-rose-50 text-rose-600 border-rose-200'
                          }`}>
                            {request.status}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-white p-4 rounded-xl border border-slate-100 text-xs shadow-sm">
                          <div>
                            <span className="text-slate-400 font-semibold uppercase tracking-wider text-[9px] block mb-0.5">ID Document Type</span>
                            <span className="font-bold text-slate-800">{request.idType}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 font-semibold uppercase tracking-wider text-[9px] block mb-0.5">Document ID Number</span>
                            <span className="font-mono font-bold text-indigo-600">{request.idNumber}</span>
                          </div>
                          <div className="md:col-span-2 border-t border-slate-100 pt-2 mt-1">
                            <span className="text-slate-400 font-semibold uppercase tracking-wider text-[9px] block mb-0.5">Residential Address (رہائشی پتہ)</span>
                            <span className="font-bold text-slate-800 break-words">{request.address || "No Address Provided"}</span>
                          </div>
                          <div className="md:col-span-2 border-t border-slate-100 pt-2 mt-1 animate-pulse">
                            <span className="text-slate-400 font-semibold uppercase tracking-wider text-[9px] block mb-0.5">Submitted History</span>
                            <span className="font-semibold text-slate-600">
                              {request.submittedAt ? new Date(request.submittedAt).toLocaleString() : 'N/A'}
                            </span>
                          </div>
                          {request.rejectReason && (
                            <div className="md:col-span-2 border-t border-rose-100 pt-2 text-rose-600 font-medium mt-1">
                              <span className="text-rose-500 font-semibold uppercase tracking-wider text-[9px] block mb-0.5">Admin Rejection Reason</span>
                              <span>"{request.rejectReason}"</span>
                            </div>
                          )}
                        </div>

                        {/* Actions buttons */}
                        <div className="pt-2">
                          {request.status === 'pending' ? (
                            <div className="space-y-3">
                              <div className="flex flex-col sm:flex-row gap-3">
                                <button
                                  type="button"
                                  disabled={isActionPending}
                                  onClick={() => handleKycApprove(request.email)}
                                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-extrabold py-2.5 px-4 rounded-xl text-xs transition-colors cursor-pointer text-center"
                                >
                                  {isActionPending ? 'Authorizing...' : '✓ Approve Document'}
                                </button>
                                <button
                                  type="button"
                                  disabled={isActionPending}
                                  onClick={() => handleKycReset(request.email)}
                                  className="px-4 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-xl text-xs transition-colors cursor-pointer text-center"
                                >
                                  Reset Form
                                </button>
                              </div>

                              <div className="flex gap-2 items-center border border-rose-100 bg-rose-50/50 p-2.5 rounded-xl">
                                <input 
                                  type="text"
                                  placeholder="Type reason for rejection here..."
                                  value={rejectReasonInput[request.email] || ''}
                                  onChange={(e) => setRejectReasonInput(prev => ({ ...prev, [request.email]: e.target.value }))}
                                  className="flex-1 px-3 py-1.5 text-xs border border-rose-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-rose-500 bg-white"
                                />
                                <button
                                  type="button"
                                  disabled={isActionPending}
                                  onClick={() => handleKycReject(request.email)}
                                  className="bg-rose-600 hover:bg-rose-700 text-white font-bold px-4 py-2 rounded-lg text-xs transition-colors cursor-pointer"
                                >
                                  ⛔ Reject
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={isActionPending}
                                onClick={() => handleKycReset(request.email)}
                                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-all cursor-pointer"
                              >
                                Reset KYC to Unverified
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Scanned ID Photo Column */}
                      <div className="w-full lg:w-[350px] shrink-0 space-y-3">
                        <span className="text-slate-400 font-semibold uppercase tracking-wider text-[9px] block mb-1">Uploaded Evidence Cluster</span>
                        
                        <div className="grid grid-cols-2 gap-2">
                          {/* Front image file link */}
                          <div className="border border-slate-200 rounded-xl bg-white p-2 text-center">
                            <span className="text-[8px] font-bold text-slate-400 block mb-1 uppercase tracking-wider">ID Front Photo</span>
                            {request.idPhotoFront || request.idPhotoUrl ? (
                              <a href={request.idPhotoFront || request.idPhotoUrl} target="_blank" rel="noopener noreferrer" className="block cursor-zoom-in" title="Click to view full image">
                                <img 
                                  src={request.idPhotoFront || request.idPhotoUrl} 
                                  alt="Front CNID Part" 
                                  className="h-16 w-full rounded object-cover bg-slate-50 border border-slate-100"
                                  referrerPolicy="no-referrer"
                                />
                              </a>
                            ) : (
                              <div className="h-16 bg-slate-50 rounded flex items-center justify-center text-[8px] text-slate-400 font-semibold">Missing</div>
                            )}
                          </div>

                          {/* Back image file link */}
                          <div className="border border-slate-200 rounded-xl bg-white p-2 text-center">
                            <span className="text-[8px] font-bold text-slate-400 block mb-1 uppercase tracking-wider">ID Back Photo</span>
                            {request.idPhotoBack || request.idPhotoUrl ? (
                              <a href={request.idPhotoBack || request.idPhotoUrl} target="_blank" rel="noopener noreferrer" className="block cursor-zoom-in" title="Click to view full image">
                                <img 
                                  src={request.idPhotoBack || request.idPhotoUrl} 
                                  alt="Back CNID Part" 
                                  className="h-16 w-full rounded object-cover bg-slate-50 border border-slate-100"
                                  referrerPolicy="no-referrer"
                                />
                              </a>
                            ) : (
                              <div className="h-16 bg-slate-50 rounded flex items-center justify-center text-[8px] text-slate-400 font-semibold">Missing</div>
                            )}
                          </div>
                        </div>

                        {/* Selfie Face photo scan view */}
                        <div className="border border-slate-200 rounded-xl bg-white p-3 text-center">
                          <span className="text-[9px] font-bold text-slate-400 block mb-1 uppercase tracking-wider">Face Scan / Selfie Photograph</span>
                          {request.faceScan ? (
                            <a href={request.faceScan} target="_blank" rel="noopener noreferrer" className="block cursor-zoom-in" title="Click to view full image">
                              <img 
                                src={request.faceScan} 
                                alt="Face Selfie Proof" 
                                className="h-20 w-20 rounded-full mx-auto object-cover bg-slate-50 border-2 border-indigo-100 shadow-xs"
                                referrerPolicy="no-referrer"
                              />
                            </a>
                          ) : (
                            <div className="h-16 bg-slate-100 rounded-full w-16 mx-auto flex items-center justify-center text-[9px] text-slate-400 font-semibold">No Selfie</div>
                          )}
                          <span className="text-[9px] text-slate-400 mt-2 block">Click any picture above to view full-resolution</span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'ai_commander' && (
        <div className="bg-slate-900 text-slate-100 rounded-2xl p-6 shadow-xl border border-slate-800 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-800 pb-4 gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-indigo-600 rounded-xl shadow-lg ring-4 ring-indigo-500/10 animate-pulse shrink-0">
                <Bot size={24} className="text-white" />
              </div>
              <div>
                <h3 className="font-bold text-lg text-white flex items-center gap-2">
                  <span>Zahiracoin AI Executive Commander</span>
                  <span className="bg-indigo-800/80 text-indigo-200 text-[10px] font-semibold py-0.5 px-2 rounded-full uppercase tracking-wider animate-pulse">Voice Enabled</span>
                </h3>
                <p className="text-xs text-slate-400">Instruct the platform system seamlessly in Urdu/Hindi or English</p>
              </div>
            </div>
            
            <div className="flex items-center gap-2 bg-slate-800/80 p-1.5 rounded-lg border border-slate-700 max-w-xs self-start md:self-auto">
              <span className="text-[10px] text-slate-300 font-bold px-2">Voice Input Dialect:</span>
              <button
                type="button"
                onClick={() => setSpeechLang('ur-PK')}
                className={`text-[10px] px-2 py-1 rounded font-bold transition-all ${
                  speechLang === 'ur-PK' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Urdu / Hindi
              </button>
              <button
                type="button"
                onClick={() => setSpeechLang('en-US')}
                className={`text-[10px] px-2 py-1 rounded font-bold transition-all ${
                  speechLang === 'en-US' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                English
              </button>
            </div>
          </div>

          {/* Chat area */}
          <div className="bg-slate-950/80 rounded-2xl border border-slate-800 h-[450px] flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {aiMessages.map((msg, i) => (
                <div key={i} className={`flex ${msg.sender === 'admin' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] rounded-2xl p-4 shadow-md ${
                    msg.sender === 'admin' 
                      ? 'bg-indigo-600 text-white rounded-br-none' 
                      : 'bg-slate-900 border border-slate-800 text-slate-100 rounded-bl-none'
                  }`}>
                    <div className="flex items-center gap-1.5 mb-1 text-[10px] font-bold tracking-wider uppercase opacity-60">
                      {msg.sender === 'admin' ? 'You (Administrator)' : 'Zahiracoin AI'}
                    </div>
                    
                    <p className="whitespace-pre-wrap text-[13px] leading-relaxed font-sans">{msg.text}</p>
                    
                    {msg.action && (
                      <div className="mt-3 bg-slate-950/70 border border-indigo-500/35 rounded-xl p-3 shadow-inner text-left text-slate-100">
                        <div className="flex items-start gap-2.5">
                          <Sparkles size={16} className="text-amber-400 mt-0.5 shrink-0 animate-pulse" />
                          <div className="flex-1 min-w-0">
                            <p className="text-[10px] font-black text-amber-400 uppercase tracking-wider leading-none mb-1.5 flex items-center gap-1">
                              <span>Zahiracoin Executive Command</span>
                              {msg.executed && <span className="bg-emerald-500/20 text-emerald-400 text-[8px] font-black px-1.5 py-0.5 rounded ml-1 animate-pulse">CONFIRMED</span>}
                            </p>
                            
                            <div className="text-[12px] font-semibold text-slate-200">
                              {msg.action.action === 'navigate_tab' && (
                                <span>Navigate to Tab: <strong className="text-amber-300 capitalize">"{msg.action.tab}"</strong></span>
                              )}
                              {msg.action.action === 'search_customer' && (
                                <span>Search Customer Profile: <strong className="text-amber-300">"{msg.action.query}"</strong></span>
                              )}
                              {msg.action.action === 'prefill_bonus' && (
                                <span>Prepare Bonus Claim: <strong className="text-amber-300">{msg.action.amount} {msg.action.coin || 'ZHC'}</strong> to <strong className="text-emerald-400 break-all">{msg.action.email}</strong></span>
                              )}
                              {msg.action.action === 'send_bonus' && (
                                <span>Send Direct Bonus: <strong className="text-amber-300 font-bold">{msg.action.amount} {msg.action.coin || 'ZHC'}</strong> to <strong className="text-emerald-400 break-all font-mono text-xs">{msg.action.email}</strong></span>
                              )}
                              {msg.action.action === 'block_user' && (
                                <span>Status Mod: <strong className="text-rose-400 font-extrabold">{msg.action.block ? 'BLOCK' : 'UNBLOCK'}</strong> user <strong className="text-slate-300 break-all font-mono text-xs">{msg.action.email}</strong></span>
                              )}
                              {msg.action.action === 'approve_deposit' && (
                                <span>Approve Pending Deposit: ID <strong className="text-amber-300">#{msg.action.id}</strong></span>
                              )}
                              {msg.action.action === 'approve_withdrawal' && (
                                <span>Confirm / Release Withdrawal: ID <strong className="text-amber-300">#{msg.action.id}</strong></span>
                              )}
                              {msg.action.action === 'approve_kyc' && (
                                <span>Verification Request: <strong className="text-emerald-400 font-bold break-all">{msg.action.email}</strong> (KYC Approve)</span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Executing status indicator */}
                        {msg.executionLoading && (
                          <div className="mt-3 flex items-center gap-2 p-2 bg-yellow-950/20 border border-yellow-500/20 text-yellow-400 rounded-lg text-[11px] font-bold">
                            <span className="w-3.5 h-3.5 border-2 border-yellow-400 border-t-transparent rounded-full animate-spin shrink-0"></span>
                            <span className="animate-pulse">Accessing administrative nodes & running database mutation...</span>
                          </div>
                        )}
                        
                        {msg.executed ? (
                          <div className="mt-3 p-2 bg-emerald-950/60 border border-emerald-500/30 text-emerald-300 rounded-lg text-[11px] font-black flex items-center gap-1.5 uppercase tracking-wide">
                            <Check size={14} className="text-emerald-400 stroke-[3]" />
                            <span>Task Completed successfully! ✅</span>
                          </div>
                        ) : msg.executionError ? (
                          <div className="mt-3 p-2 bg-rose-950/60 border border-rose-500/30 text-rose-300 rounded-lg text-[11px] font-semibold">
                            ❌ Call Error: {msg.executionError}
                          </div>
                        ) : null}

                        {/* Control buttons */}
                        {!msg.executed && !msg.executionLoading && (
                          <div className="mt-3 flex flex-wrap gap-2 justify-end">
                            {['send_bonus', 'block_user', 'approve_deposit', 'approve_withdrawal', 'approve_kyc'].includes(msg.action.action) ? (
                              <button
                                type="button"
                                onClick={() => executeAiAction(msg.action, i)}
                                className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-[10px] font-black px-4 py-2 rounded-lg shadow-md transition-all flex items-center gap-1.5 cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                              >
                                <span>Confirm & Execute (سسٹم رن کریں)</span>
                                <Check size={11} className="stroke-[3]" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  triggerVoiceRecommendedAction(msg.action);
                                  setAiMessages(prev => prev.map((m, idx) => idx === i ? { ...m, executed: true } : m));
                                }}
                                className="bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black px-4 py-2 rounded-lg shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
                              >
                                <span>Apply Switch</span>
                                <Check size={11} className="stroke-[3]" />
                              </button>
                            )}

                            {msg.action.action === 'send_bonus' && (
                              <button
                                type="button"
                                onClick={() => {
                                  triggerVoiceRecommendedAction({
                                    action: 'prefill_bonus',
                                    email: msg.action.email,
                                    amount: msg.action.amount,
                                    coin: msg.action.coin
                                  });
                                }}
                                className="bg-slate-800 hover:bg-slate-700 text-slate-300 text-[9px] font-bold px-2.5 py-2 rounded-lg border border-slate-700/80"
                              >
                                Fill manual
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                    
                    <span className="text-[8px] opacity-40 mt-1 text-right block self-end">
                      {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>
              ))}
              
              {aiLoading && (
                <div className="flex justify-start">
                  <div className="bg-slate-900 border border-slate-800 text-slate-400 rounded-2xl p-4 rounded-bl-none max-w-[80%] flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce block" style={{ animationDelay: '0ms' }}></span>
                    <span className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce block" style={{ animationDelay: '150ms' }}></span>
                    <span className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce block" style={{ animationDelay: '300ms' }}></span>
                    <span className="text-xs text-slate-500 ml-1">AI Advisor is auditing database...</span>
                  </div>
                </div>
              )}
            </div>

            {/* Input area */}
            <div className="bg-slate-900/60 p-3 border-t border-slate-800 flex gap-2 items-center flex-wrap md:flex-nowrap">
              <button
                type="button"
                onClick={startVoiceRecognition}
                className={`p-3 rounded-full transition-all flex items-center justify-center shrink-0 shadow-lg ${
                  isListening 
                    ? 'bg-rose-600 text-white animate-pulse ring-4 ring-rose-500/30 font-black' 
                    : 'bg-indigo-600 text-white hover:bg-indigo-500 hover:scale-105'
                }`}
                title="Siri/Google Voice Control (Click to Speak)"
              >
                {isListening ? <MicOff size={18} /> : <Mic size={18} />}
              </button>

              <button
                type="button"
                onClick={toggleAutoListen}
                className={`px-3 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shrink-0 shadow-lg border ${
                  isAutoListen 
                    ? 'bg-emerald-600 border-emerald-500 text-white animate-pulse' 
                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                }`}
                title="Continuous Audio Listening Mode - keeps mic on continuously"
              >
                <Sparkles size={14} className={isAutoListen ? 'animate-spin text-emerald-300' : 'text-indigo-400'} />
                <span>{isAutoListen ? "Auto Mic: ON (Continuous)" : "Auto Mic: OFF"}</span>
              </button>
              
              {isListening && (
                <div className="flex items-center gap-1 text-xs text-rose-400 font-bold animate-pulse px-2 select-none shrink-0">
                  <span>Listening... Speak Now!</span>
                </div>
              )}

              <form onSubmit={sendAiCommand} className="flex-1 flex gap-2">
                <input
                  type="text"
                  value={aiInput}
                  onChange={e => setAiInput(e.target.value)}
                  placeholder={isListening ? "Listening to voice input..." : "Type command, or click mic & speak (e.g. 'Show me withdrawals')"}
                  disabled={aiLoading}
                  className="flex-1 bg-slate-950 text-slate-100 placeholder-slate-500 text-xs border border-slate-800 focus:border-indigo-500 rounded-xl px-4 py-3 outline-none transition-all disabled:opacity-75"
                />
                
                <button
                  type="submit"
                  disabled={!aiInput.trim() || aiLoading}
                  className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white rounded-xl p-3 px-4 shadow-md font-bold transition-all text-xs flex items-center gap-2"
                >
                  <span>Send</span>
                  <Send size={14} />
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'social_tasks' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <h3 className="font-semibold text-lg mb-4 flex items-center gap-2 text-slate-800">
            <Sparkles className="text-amber-500 animate-pulse" />
            Social Tasks Links Configuration
          </h3>
          <p className="text-gray-500 text-sm mb-6">
            Modify the official social channel redirection links. When a user clicks "Start Task" on their Social Tasks hub, they will be redirected to these matching URLs.
          </p>

          {socialStatus && (
            <div className={`p-4 rounded-xl mb-6 text-sm font-bold flex items-center gap-2 ${
              socialStatus.toLowerCase().includes('error') || socialStatus.toLowerCase().includes('failed')
                ? 'bg-rose-50 border border-rose-100 text-rose-600'
                : 'bg-emerald-50 border border-emerald-100 text-emerald-700'
            }`}>
              {socialStatus.toLowerCase().includes('error') ? (
                <AlertTriangle size={18} className="shrink-0" />
              ) : (
                <Check size={18} className="shrink-0 text-emerald-600 font-extrabold" />
              )}
              <span>{socialStatus}</span>
            </div>
          )}

          <form onSubmit={handleSaveSocialLinks} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* YouTube Channel */}
              <div className="border border-slate-100 p-4 rounded-xl space-y-2">
                <label className="block text-xs font-black text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                  YouTube Subscribe URL
                </label>
                <input
                  type="url"
                  required
                  placeholder="https://youtube.com/@channel"
                  value={socialLinks.subscribe_youtube || ''}
                  onChange={e => setSocialLinks(prev => ({ ...prev, subscribe_youtube: e.target.value }))}
                  className="w-full text-sm border border-gray-200 rounded-xl p-3 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 bg-white"
                />
              </div>

              {/* Telegram Channel */}
              <div className="border border-slate-100 p-4 rounded-xl space-y-2">
                <label className="block text-slate-500 text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-sky-500"></span>
                  Telegram Channel / Group URL
                </label>
                <input
                  type="url"
                  required
                  placeholder="https://t.me/channel"
                  value={socialLinks.join_telegram || ''}
                  onChange={e => setSocialLinks(prev => ({ ...prev, join_telegram: e.target.value }))}
                  className="w-full text-sm border border-gray-200 rounded-xl p-3 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 bg-white"
                />
              </div>

              {/* Twitter URL */}
              <div className="border border-slate-100 p-4 rounded-xl space-y-2">
                <label className="block text-slate-500 text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-slate-900"></span>
                  Twitter / X Follow URL
                </label>
                <input
                  type="url"
                  required
                  placeholder="https://x.com/profile"
                  value={socialLinks.follow_twitter || ''}
                  onChange={e => setSocialLinks(prev => ({ ...prev, follow_twitter: e.target.value }))}
                  className="w-full text-sm border border-gray-200 rounded-xl p-3 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 bg-white"
                />
              </div>

              {/* WhatsApp group */}
              <div className="border border-slate-100 p-4 rounded-xl space-y-2">
                <label className="block text-slate-500 text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  WhatsApp Community URL
                </label>
                <input
                  type="url"
                  required
                  placeholder="https://chat.whatsapp.com/invite"
                  value={socialLinks.join_whatsapp || ''}
                  onChange={e => setSocialLinks(prev => ({ ...prev, join_whatsapp: e.target.value }))}
                  className="w-full text-sm border border-gray-200 rounded-xl p-3 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 bg-white"
                />
              </div>

              {/* Instagram URL */}
              <div className="border border-slate-100 p-4 rounded-xl space-y-2">
                <label className="block text-slate-500 text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-pink-500"></span>
                  Instagram Follow URL
                </label>
                <input
                  type="url"
                  required
                  placeholder="https://instagram.com/profile"
                  value={socialLinks.follow_instagram || ''}
                  onChange={e => setSocialLinks(prev => ({ ...prev, follow_instagram: e.target.value }))}
                  className="w-full text-sm border border-gray-200 rounded-xl p-3 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 bg-white"
                />
              </div>

              {/* Facebook Fan Page */}
              <div className="border border-slate-100 p-4 rounded-xl space-y-2">
                <label className="block text-slate-500 text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                  Facebook Page URL
                </label>
                <input
                  type="url"
                  required
                  placeholder="https://facebook.com/page"
                  value={socialLinks.share_facebook || ''}
                  onChange={e => setSocialLinks(prev => ({ ...prev, share_facebook: e.target.value }))}
                  className="w-full text-sm border border-gray-200 rounded-xl p-3 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 bg-white"
                />
              </div>

            </div>

            <div className="flex justify-end pt-4 border-t border-slate-150">
              <button
                type="submit"
                disabled={socialSaving}
                className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold py-3 px-8 rounded-xl text-sm transition-colors shadow-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                {socialSaving ? (
                  <>
                    <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></span>
                    <span>Saving Links...</span>
                  </>
                ) : (
                  <>
                    <Check size={18} />
                    <span>Save Social Links</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}


    </div>
  );
}
