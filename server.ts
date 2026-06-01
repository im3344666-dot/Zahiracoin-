import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import nodemailer from "nodemailer";
import fs from "fs";
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, setDoc } from 'firebase/firestore';
import { GoogleGenAI } from "@google/genai";

const firebaseConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf8'));
const firebaseApp = initializeApp(firebaseConfig);
const dbStore = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);
const DB_DOC = doc(dbStore, 'db', 'main');

function generateUniqueId() {
  return Date.now().toString() + Math.random().toString(36).substring(2, 7);
}

let memDB: any = null;
let saveTimeout: any = null;
let lastSmtpError: string | null = null;
let cachedTestAccount: any = null;
async function getTestAccount() {
  if (cachedTestAccount) return cachedTestAccount;
  try {
    cachedTestAccount = await nodemailer.createTestAccount();
    return cachedTestAccount;
  } catch (err: any) {
    console.warn("Failed to create ethereal test account:", err.message || err);
    return null;
  }
}

function cleanObjectOfHugeBase64(obj: any): any {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === 'string') {
    if (obj.startsWith('data:image/') && obj.length > 30000) {
      console.log('Cleaning up a huge base64 image field of length:', obj.length);
      return "https://img.icons8.com/color/120/crystal-oscillator.png";
    }
    return obj;
  }
  if (Array.isArray(obj)) {
    return obj.map(item => cleanObjectOfHugeBase64(item));
  }
  if (typeof obj === 'object') {
    const newObj: any = {};
    for (const key of Object.keys(obj)) {
      newObj[key] = cleanObjectOfHugeBase64(obj[key]);
    }
    return newObj;
  }
  return obj;
}

async function getDB() {
  if (memDB) {
     return memDB;
  }
  try {
    const snapshot = await getDoc(DB_DOC);
    if (!snapshot.exists()) {
      const defaultData = { 
        withdrawals: [], 
        users: {}, 
        deposits: [], 
        p2pAds: [], 
        p2pOrders: [], 
        admins: { 'im2226677@gmail.com': ['all'] } 
      };
      await setDoc(DB_DOC, defaultData);
      memDB = defaultData;
      return defaultData;
    }
    let data = snapshot.data();
    let modified = false;

    // Clean up any huge base64 images that might have bloated the DB previously
    const originalStringified = JSON.stringify(data);
    data = cleanObjectOfHugeBase64(data);
    if (JSON.stringify(data) !== originalStringified) {
      modified = true;
      console.log('Database successfully cleaned and reduced in size!');
    }

    if (!data.users || Array.isArray(data.users)) {
      data.users = {};
      modified = true;
    }
    if (!data.deposits) {
      data.deposits = [];
      modified = true;
    }
    if (!data.withdrawals) {
      data.withdrawals = [];
      modified = true;
    }
    if (!data.p2pAds) {
      data.p2pAds = [];
      modified = true;
    }
    if (!data.p2pOrders) {
      data.p2pOrders = [];
      modified = true;
    }
    if (!data.admins) {
      data.admins = { 'im2226677@gmail.com': ['all'] };
      modified = true;
    }
    if (!data.promotedAds) {
      data.promotedAds = [];
      modified = true;
    }

    if (!data.adminWallets || !Array.isArray(data.adminWallets) || data.adminWallets.length === 0) {
      data.adminWallets = [
        {
          id: "Zahiracoin",
          name: "Zahiracoin",
          balance: 1000000,
          iconUrl: "https://img.icons8.com/color/120/crystal-oscillator.png",
          address: "ZHC_Default_Address_TRX",
          createdAt: new Date().toISOString(),
          p2pEnabled: true,
          depositEnabled: true,
          withdrawEnabled: true
        },
        {
          id: "USDC",
          name: "USD Coin (USDC)",
          balance: 500000,
          iconUrl: "https://img.icons8.com/color/120/usd-coin.png",
          address: "0x0000000000000000000000000000000000000000",
          createdAt: new Date().toISOString(),
          p2pEnabled: true,
          depositEnabled: true,
          withdrawEnabled: true
        }
      ];
      modified = true;
    } else {
      // Filter out Linea and MATIC, and rename existing MATIC/USDT entries to USDC
      let updatedWallets = data.adminWallets.map((w: any) => {
          if (w.id === 'MATIC' || w.name === 'Polygon MATIC' || w.name === 'MATIC' || w.id === 'USDT' || w.name === 'Tether USDT') {
              return { ...w, id: 'USDC', name: 'USD Coin (USDC)', iconUrl: "https://img.icons8.com/color/120/usd-coin.png" };
          }
          return w;
      }).filter((w: any) => w.id !== "Linea" && w.name !== "Linea");
      
      const hasZhc = updatedWallets.some((w: any) => w.id === "Zahiracoin");
      if (!hasZhc) {
        updatedWallets.push({
          id: "Zahiracoin",
          name: "Zahiracoin",
          balance: 1000000,
          iconUrl: "https://img.icons8.com/color/120/crystal-oscillator.png",
          address: "ZHC_Default_Address_TRX",
          createdAt: new Date().toISOString(),
          p2pEnabled: true,
          depositEnabled: true,
          withdrawEnabled: true
        });
      }

      const hasUsdc = updatedWallets.some((w: any) => w.id === "USDC");
      if (!hasUsdc) {
        updatedWallets.push({
          id: "USDC",
          name: "USD Coin (USDC)",
          balance: 500000,
          iconUrl: "https://img.icons8.com/color/120/usd-coin.png",
          address: "0x0000000000000000000000000000000000000000",
          createdAt: new Date().toISOString(),
          p2pEnabled: true,
          depositEnabled: true,
          withdrawEnabled: true
        });
      }
      
      data.adminWallets = updatedWallets;
      modified = true;
    }

    // Sync user balances
    Object.keys(data.users).forEach(k => {
        const u = data.users[k];
        if (!u.cryptoBalances) u.cryptoBalances = {};
        
        // Migrate legacy MATIC to USDC
        if (u.cryptoBalances['MATIC'] !== undefined) {
             u.cryptoBalances['USDC'] = (u.cryptoBalances['USDC'] || 0) + Number(u.cryptoBalances['MATIC'] || 0);
             delete u.cryptoBalances['MATIC'];
             modified = true;
        }

        // Migrate legacy Linea to USDC
        if (u.cryptoBalances['Linea'] !== undefined) {
             u.cryptoBalances['USDC'] = (u.cryptoBalances['USDC'] || 0) + Number(u.cryptoBalances['Linea'] || 0);
             delete u.cryptoBalances['Linea'];
             modified = true;
        }

        // Migrate legacy USDT to USDC
        if (u.cryptoBalances['USDT'] !== undefined) {
             u.cryptoBalances['USDC'] = (u.cryptoBalances['USDC'] || 0) + Number(u.cryptoBalances['USDT'] || 0);
             delete u.cryptoBalances['USDT'];
             modified = true;
        }

        // Initialize USDC balance if missing
        if (u.cryptoBalances['USDC'] === undefined) {
             u.cryptoBalances['USDC'] = 50000; // Gift 50,000 USDC for demo/onboarding
             modified = true;
        }

        if (u.cryptoBalances && typeof u.cryptoBalances['Zahiracoin'] === 'number') {
            u.balance = u.cryptoBalances['Zahiracoin'];
        } else {
            u.cryptoBalances['Zahiracoin'] = u.balance || 0;
            modified = true;
        }
    });

    if (modified) {
      await setDoc(DB_DOC, data);
    }
    if (data.lastSmtpError !== undefined) {
      lastSmtpError = data.lastSmtpError;
    }
    memDB = data;
    return memDB;
  } catch (error) {
    console.error("Error getting DB:", error);
    if (!memDB) memDB = { withdrawals: [], users: {}, deposits: [], p2pAds: [], p2pOrders: [] };
    return memDB;
  }
}

async function saveDB(data: any) {
  // Sync Zahiracoin mapping correctly on save
  if (data && data.users) {
      Object.keys(data.users).forEach(k => {
          const u = data.users[k];
          if (!u.cryptoBalances) u.cryptoBalances = {};
          u.cryptoBalances['Zahiracoin'] = u.balance || 0;
      });
  }

  // Ensure no huge base64 strings get written
  const cleanedData = cleanObjectOfHugeBase64(data);
  if (cleanedData) {
    cleanedData.lastSmtpError = lastSmtpError;
  }

  memDB = cleanedData;
  if (saveTimeout) clearTimeout(saveTimeout);
  saveTimeout = setTimeout(async () => {
      try {
        await setDoc(DB_DOC, memDB);
      } catch (error) {
        console.error("Error saving DB:", error);
      }
  }, 1000);
}

async function forceSaveDB(data: any) {
  // Sync Zahiracoin mapping correctly on save
  if (data && data.users) {
      Object.keys(data.users).forEach(k => {
          const u = data.users[k];
          if (!u.cryptoBalances) u.cryptoBalances = {};
          u.cryptoBalances['Zahiracoin'] = u.balance || 0;
      });
  }

  // Ensure no huge base64 strings get written
  const cleanedData = cleanObjectOfHugeBase64(data);
  if (cleanedData) {
    cleanedData.lastSmtpError = lastSmtpError;
  }

  memDB = cleanedData;
  // Clear any pending debounced save to avoid conflict
  if (saveTimeout) clearTimeout(saveTimeout);
  
  // Directly persist to Firestore
  try {
      await setDoc(DB_DOC, memDB);
  } catch (error) {
      console.error("Error force saving DB:", error);
      throw error; 
  }
}

function getCleanSmtpConfig(dbSmtp: any) {
  let email = (dbSmtp.email || process.env.SMTP_EMAIL || "").trim();
  let password = (dbSmtp.password || process.env.SMTP_PASSWORD || "").trim();
  let host = (dbSmtp.host || process.env.SMTP_HOST || "").trim();
  let port = Number(dbSmtp.port || process.env.SMTP_PORT || 587);
  let secure = dbSmtp.secure === true || dbSmtp.secure === 'true' || process.env.SMTP_SECURE === 'true';

  // Auto-correct if host is configured as an email address (e.g. Im3344666@gmail.com)
  if (host.includes('@')) {
    const parts = host.split('@');
    const domain = parts[1]?.toLowerCase().trim();
    if (!email) {
      email = host;
    }
    if (domain === 'gmail.com') {
      host = 'smtp.gmail.com';
    } else if (domain) {
      host = 'smtp.' + domain;
    } else {
      host = 'smtp.gmail.com';
    }
  }

  // Auto-correct secure option based on standard SMTP ports to prevent SSL handshake/record version mismatches
  if (port === 587 || port === 25 || port === 2525 || port === 80) {
    secure = false;
  } else if (port === 465) {
    secure = true;
  }

  return { email, password, host, port, secure };
}

async function sendEmailNotification(toEmail: string, subject: string, htmlContent: string, replyTo?: string) {
  // Automatic email sending is completely disabled and removed per request
  return;
  let transporter;
  let usingGmail = false;

  let smtpEmail = "";
  let smtpPassword = "";
  let smtpHost = "";
  let smtpPort = 587;
  let smtpSecure = false;

  try {
    const data = await getDB();
    const config = getCleanSmtpConfig(data.smtpConfig || {});
    smtpEmail = config.email;
    smtpPassword = config.password;
    smtpHost = config.host;
    smtpPort = config.port;
    smtpSecure = config.secure;
  } catch (dbErr) {
    console.error("Error reading SMTP credentials from db, fallback to env:", dbErr);
    const config = getCleanSmtpConfig({});
    smtpEmail = config.email;
    smtpPassword = config.password;
    smtpHost = config.host;
    smtpPort = config.port;
    smtpSecure = config.secure;
  }

  try {
    if (smtpEmail && smtpPassword) {
      if (smtpHost) {
        transporter = nodemailer.createTransport({
          host: smtpHost,
          port: smtpPort,
          secure: smtpSecure,
          auth: {
            user: smtpEmail,
            pass: smtpPassword,
          },
          tls: {
            rejectUnauthorized: false
          }
        });
      } else {
        transporter = nodemailer.createTransport({
          service: "gmail",
          auth: {
            user: smtpEmail,
            pass: smtpPassword,
          },
          tls: {
            rejectUnauthorized: false
          }
        });
        usingGmail = true;
      }
    } else {
      // Fallback to testing email if no credentials are provided
      let testAccount = await getTestAccount();
      if (testAccount) {
        transporter = nodemailer.createTransport({
          host: "smtp.ethereal.email",
          port: 587,
          secure: false,
          auth: {
            user: testAccount.user,
            pass: testAccount.pass,
          },
        });
      } else {
        console.warn("No SMTP configured and Ethereal test account generation failed. Email won't send.");
        return;
      }
    }

    const mailOptions: any = {
      from: smtpEmail ? `"RewardPlay" <${smtpEmail}>` : '"RewardPlay App" <noreply@rewardplay.com>',
      to: toEmail,
      subject: subject,
      html: htmlContent,
    };
    if (replyTo) {
      mailOptions.replyTo = replyTo;
    }

    let info = await transporter.sendMail(mailOptions);
    console.log("Email sent successfully to %s. Message ID: %s", toEmail, info.messageId);
    if (lastSmtpError !== null) {
      lastSmtpError = null; // Reset error on successful send
      try {
        const dObj = await getDB();
        dObj.lastSmtpError = null;
        await saveDB(dObj);
      } catch (dbE) {
        console.error("Failed to clear persisted SMTP error:", dbE);
      }
    }
    if (!usingGmail) {
      console.log("Preview URL: %s", nodemailer.getTestMessageUrl(info));
    }
  } catch (error: any) {
    const errMsg = error.message || String(error);
    lastSmtpError = errMsg;
    console.error('Email notification error for recipient ' + toEmail + ':', errMsg);
    try {
      const dObj = await getDB();
      dObj.lastSmtpError = errMsg;
      await saveDB(dObj);
    } catch (dbE) {
      console.error("Failed to persist SMTP error:", dbE);
    }
    
    // If any mail sending error happens (such as Gmail auth error or custom SMTP issues),
    // fall back to Ethereal Email so the application doesn't fail or throw unhandled errors during local testing.
    console.warn('================================================================');
    console.warn(`SMTP EMAIL DELIVERY ERROR: ${errMsg}`);
    console.warn('Please check your SMTP config inside the admin panel or .env credentials.');
    console.warn('1. For Gmail: generate an "App Password" (NOT your main account password).');
    console.warn('2. Visit: https://myaccount.google.com/apppasswords');
    console.warn('3. Copy the 16-character code and set it as SMTP password.');
    console.warn('================================================================');
    
    console.log('Attempting graceful fallback to ethereal/test mail...');
    try {
      let testAccount = await getTestAccount();
      if (testAccount) {
        let backupTransporter = nodemailer.createTransport({
          host: "smtp.ethereal.email",
          port: 587,
          secure: false,
          auth: {
            user: testAccount.user,
            pass: testAccount.pass,
          },
        });
      const backupMailOptions: any = {
        from: '"Zahiracoin (PREVIEW FALLBACK)" <noreply@zahiracoin.com>',
        to: toEmail,
        subject: `[PREVIEW FALLBACK] ${subject}`,
        html: htmlContent,
      };
      if (replyTo) {
        backupMailOptions.replyTo = replyTo;
      }

      let info = await backupTransporter.sendMail(backupMailOptions);
      console.log("Fallback email sent via Ethereal successfully! Message ID: %s", info.messageId);
      console.log("PREVIEW EMAIL URL FOR LOCAL TESTING: %s", nodemailer.getTestMessageUrl(info));
      }
    } catch (fallbackError: any) {
      console.error('Fallback email delivery also failed:', fallbackError.message || fallbackError);
    }
  }
}

async function processExpiredP2POrders() {
    try {
        const data: any = await getDB();
        if (!data.p2pOrders || !Array.isArray(data.p2pOrders)) return;
        
        let modified = false;
        const now = Date.now();
        const expirationMs = 60 * 60 * 1000; // 60 minutes
        
        for (const order of data.p2pOrders) {
        if (order.status === 'pending_payment') {
            const createdAtMs = new Date(order.createdAt).getTime();
            if (now - createdAtMs > expirationMs) {
                order.status = 'cancelled';
                modified = true;
                
                // Refund seller
                let actualSellerEmail = order.sellerEmail;
                let foundSellerKeys = [];
                if (data.users) {
                     for (const email of Object.keys(data.users)) {
                         const userObj = data.users[email];
                         if (actualSellerEmail && email.toLowerCase() === String(actualSellerEmail).toLowerCase()) {
                             foundSellerKeys.push(email);
                         } else if (order.seller && userObj.name === order.seller) {
                             foundSellerKeys.push(email);
                         }
                     }
                }
                foundSellerKeys = [...new Set(foundSellerKeys)];

                for (const sellerKey of foundSellerKeys) {
                    if (order.sellerDeductedLocally && data.users[sellerKey]) {
                        const sellerUser = data.users[sellerKey];
                        sellerUser.balance = Number(sellerUser.balance || 0) + Number(order.amount);
                        if (!sellerUser.transactions) sellerUser.transactions = [];
                        sellerUser.transactions.unshift({
                            id: Math.random().toString(36).substr(2, 9),
                            trxId: 'P2P-' + Date.now(),
                            type: 'earn',
                            amount: Number(order.amount),
                            title: `P2P Order Cancelled (Timeout)`,
                            date: new Date().toISOString(),
                            status: 'confirmed',
                            method: 'System'
                        });
                    }
                }
                
                // Restore ad amount if ad exists
                if (order.adId && data.p2pAds) {
                    const ad = data.p2pAds.find((a: any) => a.id === order.adId);
                    if (ad) {
                        ad.amount += Number(order.amount);
                    }
                }
            }
        }
    }
    
    if (modified) {
        await saveDB(data);
    }
  } catch (error) {
      console.error("Error processing expired P2P orders:", error);
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  setInterval(processExpiredP2POrders, 60 * 1000); // Run every minute

  // Create and serve uploads directory
  const uploadsDir = path.join(process.cwd(), 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  app.use('/uploads', express.static(uploadsDir));

  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  app.get("/api/market/prices", async (req, res) => {
    try {
      const data: any = await getDB();
      const ads = data.p2pAds || [];
      const sellAds = ads.filter((a: any) => a.type === 'sell');
      
      let zhcPrice = 1;
      if (sellAds.length > 0) {
          zhcPrice = Math.min(...sellAds.map((a: any) => parseFloat(a.price) || 1));
      } else if (ads.length > 0) {
          zhcPrice = Math.max(...ads.map((a: any) => parseFloat(a.price) || 1));
      }

      // Fetch USDC and USDT price from CoinGecko
      let usdcPrice = 1.0;
      let usdtPrice = 1.0;
      try {
        const response = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=usd-coin,tether&vs_currencies=usd');
        const priceData = await response.json();
        if (priceData['usd-coin']) {
           usdcPrice = priceData['usd-coin'].usd;
        }
        if (priceData['tether']) {
           usdtPrice = priceData['tether'].usd;
        }
      } catch (e) {
        console.error("Failed to fetch USD-Coin & Tether prices", e);
      }
      
      res.json({ success: true, zhcPrice, usdcPrice, usdtPrice });
    } catch (error) {
      res.status(500).json({ success: false, zhcPrice: 1, usdcPrice: 1.0, usdtPrice: 1.0 });
    }
  });

  app.get("/api/transactions/live", async (req, res) => {
    try {
      const data: any = await getDB();
      const realDeposits = data.deposits || [];
      const realWithdrawals = data.withdrawals || [];
      
      const list: any[] = [];
      
      const maskEmail = (email: string) => {
        if (!email) return "u***@gmail.com";
        const parts = email.split('@');
        if (parts.length < 2) return "u***";
        const nameAndDomain = parts[0];
        const visible = nameAndDomain.slice(0, Math.min(3, nameAndDomain.length));
        return `${visible}***@${parts[1]}`;
      };

      const maskName = (name: string) => {
        if (!name || name.toLowerCase() === 'unknown') return '';
        const parts = name.split(' ');
        if (parts.length === 1) {
          return parts[0].slice(0, Math.min(3, parts[0].length)) + '***';
        }
        return parts[0].slice(0, Math.min(3, parts[0].length)) + '*** ' + parts[1].slice(0, 1) + '.';
      };

      // Add real deposits (only confirmed/approved ones)
      realDeposits
        .filter((d: any) => d.status === 'confirmed' || d.status === 'approved')
        .forEach((d: any) => {
          list.push({
            id: 'real-dep-' + d.id,
            userName: maskName(d.userName) || maskEmail(d.userEmail).split('@')[0],
            type: 'deposit',
            amount: parseFloat(d.amount) || 0,
            method: d.method || 'Unknown',
            status: 'completed',
            createdAt: d.createdAt || new Date(Date.now() - 10 * 60 * 1000).toISOString(),
          });
        });

      // Add real withdrawals (only confirmed/approved ones)
      realWithdrawals
        .filter((w: any) => w.status === 'confirmed' || w.status === 'approved')
        .forEach((w: any) => {
          list.push({
            id: 'real-with-' + w.id,
            userName: maskName(w.userName) || maskEmail(w.userEmail).split('@')[0],
            type: 'withdrawal',
            amount: parseFloat(w.amount) || 0,
            method: w.method || 'Unknown',
            status: 'completed',
            createdAt: w.createdAt || new Date(Date.now() - 15 * 60 * 1000).toISOString(),
          });
        });

      // Sort by date, recent first
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      res.json({ success: true, data: list });
    } catch (error) {
      console.error('Live transactions fetch error:', error);
      res.status(500).json({ success: false, data: [] });
    }
  });

  // ---------------- P2P ENDPOINTS ----------------
  app.get("/api/p2p/listings", async (req, res) => {
    try {
      const data: any = await getDB();
      res.json({ success: true, data: data.p2pAds || [] });
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  app.post("/api/p2p/listings", async (req, res) => {
    try {
      const { ad } = req.body;
      const data: any = await getDB();
      if (!data.p2pAds) data.p2pAds = [];
      
      const makerEmail = ad.merchantEmail;
      let targetUserKey = Object.keys(data.users).find(k => k.toLowerCase() === makerEmail.toLowerCase()) || makerEmail;
      const user = data.users[targetUserKey];
      
      if (!user) return res.status(404).json({success: false, message: 'User not found'});
      
      if (ad.type === 'sell') {
         if (ad.coinName === 'Zahiracoin' || !ad.coinName) {
            if ((user.balance || 0) < ad.amount) return res.status(400).json({success: false, message: 'Insufficient ZHR balance'});
            user.balance -= ad.amount;
         } else {
            if (!user.cryptoBalances) user.cryptoBalances = {};
            if ((user.cryptoBalances[ad.coinName] || 0) < ad.amount) return res.status(400).json({success: false, message: `Insufficient ${ad.coinName} balance`});
            user.cryptoBalances[ad.coinName] -= ad.amount;
         }
      } else {
         if (!user.cryptoBalances) user.cryptoBalances = {};
         const requiredUSDT = ad.amount * ad.price;
         if ((user.cryptoBalances['USDT'] || 0) < requiredUSDT) return res.status(400).json({success: false, message: `Insufficient USDT balance. Total required: ${requiredUSDT.toFixed(2)} USDT`});
         user.cryptoBalances['USDT'] -= requiredUSDT;
      }
      
      data.p2pAds.unshift({ ...ad, createdAt: new Date().toISOString() });
      await saveDB(data);
      res.json({ success: true, data: data.p2pAds });
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  app.delete("/api/p2p/listings/:id", async (req, res) => {
    try {
      const id = req.params.id;
      const data: any = await getDB();
      if (data.p2pAds) {
        const adIndex = data.p2pAds.findIndex((a: any) => a.id === id);
        if (adIndex !== -1) {
            const ad = data.p2pAds[adIndex];
            
            let targetUserKey = Object.keys(data.users).find(k => k.toLowerCase() === ad.merchantEmail.toLowerCase()) || ad.merchantEmail;
            const user = data.users[targetUserKey];
            
            if (user) {
                if (ad.type === 'sell') {
                    if (ad.coinName === 'Zahiracoin' || !ad.coinName) { user.balance = (user.balance || 0) + ad.amount; } else { if (!user.cryptoBalances) user.cryptoBalances = {}; user.cryptoBalances[ad.coinName] = (user.cryptoBalances[ad.coinName] || 0) + ad.amount; }
                } else {
                    if (!user.cryptoBalances) user.cryptoBalances = {};
                    // Refund remaining USDT
                    user.cryptoBalances['USDT'] = (user.cryptoBalances['USDT'] || 0) + (ad.amount * ad.price);
                }
            }
            
            data.p2pAds.splice(adIndex, 1);
            await saveDB(data);
        }
      }
      res.json({ success: true, data: data.p2pAds || [] });
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  app.post("/api/p2p/execute-trade", async (req, res) => {
    try {
       const { adId, amount, takerEmail } = req.body;
       const data: any = await getDB();
       
       if (!data.p2pAds) return res.status(404).json({success: false, message: 'No ads'});
       const adIndex = data.p2pAds.findIndex((a: any) => a.id === adId);
       if (adIndex === -1) return res.status(404).json({success: false, message: 'Ad not found'});
       
       const ad = data.p2pAds[adIndex];
       const makerEmail = ad.merchantEmail;
       
       if (makerEmail === takerEmail) return res.status(400).json({success: false, message: 'Cannot trade with yourself'});
       if (amount > ad.amount) return res.status(400).json({success: false, message: 'Amount exceeds ad limit'});
       
       const P2P_FEE_PERCENT = 0.05; // 5% fee
       const totalPrice = amount * ad.price;
       
       const makerUser = data.users[Object.keys(data.users).find(k => k.toLowerCase() === makerEmail.toLowerCase()) || makerEmail];
       const takerUser = data.users[Object.keys(data.users).find(k => k.toLowerCase() === takerEmail.toLowerCase()) || takerEmail];
       
       if (!makerUser || !takerUser) return res.status(400).json({success: false, message: 'User not found'});
       
       if (!makerUser.cryptoBalances) makerUser.cryptoBalances = {};
       if (!takerUser.cryptoBalances) takerUser.cryptoBalances = {};
       
       let platformFee = 0;

        if (ad.type === 'sell') {
            // Maker is Seller, Taker is Buyer
            const takerTotalCost = totalPrice * (1 + P2P_FEE_PERCENT); // Buyer pays 5% extra
            const makerNetReceive = totalPrice * (1 - P2P_FEE_PERCENT); // Seller receives 5% less
            
            if ((takerUser.cryptoBalances['USDT'] || 0) < takerTotalCost) {
                return res.status(400).json({success: false, message: `Insufficient USDT balance. Total required with 5% fee: ${takerTotalCost.toFixed(2)} USDT`});
            }
            
            takerUser.cryptoBalances['USDT'] = Number(takerUser.cryptoBalances['USDT'] || 0) - takerTotalCost;
            
            if (ad.coinName === 'Zahiracoin' || !ad.coinName) {
                takerUser.balance = Number(takerUser.balance || 0) + amount;
            } else {
                takerUser.cryptoBalances[ad.coinName] = Number(takerUser.cryptoBalances[ad.coinName] || 0) + amount;
            }
            
            makerUser.cryptoBalances['MATIC'] = Number(makerUser.cryptoBalances['MATIC'] || 0) + makerNetReceive;
            platformFee = takerTotalCost - makerNetReceive; 
        } else {
            // Maker is Buyer, Taker is Seller
            const takerNetReceive = totalPrice * (1 - P2P_FEE_PERCENT); // Seller pays 5%
            const buyerAdditionalFee = totalPrice * P2P_FEE_PERCENT; // Buyer needs to pay 5% now
            
            if (ad.coinName === 'Zahiracoin' || !ad.coinName) {
                if ((takerUser.balance || 0) < amount) return res.status(400).json({success: false, message: 'Insufficient ZHR balance'});
                takerUser.balance = Number(takerUser.balance || 0) - amount;
            } else {
                if ((takerUser.cryptoBalances[ad.coinName] || 0) < amount) return res.status(400).json({success: false, message: `Insufficient ${ad.coinName} balance`});
                takerUser.cryptoBalances[ad.coinName] = Number(takerUser.cryptoBalances[ad.coinName] || 0) - amount;
            }
            
            takerUser.cryptoBalances['MATIC'] = Number(takerUser.cryptoBalances['MATIC'] || 0) + takerNetReceive;
            
            if (ad.coinName === 'Zahiracoin' || !ad.coinName) { 
                makerUser.balance = Number(makerUser.balance || 0) + amount; 
            } else { 
                makerUser.cryptoBalances[ad.coinName] = (makerUser.cryptoBalances[ad.coinName] || 0) + amount; 
            }
            
            makerUser.cryptoBalances['MATIC'] = Number(makerUser.cryptoBalances['MATIC'] || 0) - buyerAdditionalFee;
            platformFee = (totalPrice * P2P_FEE_PERCENT) + (totalPrice - takerNetReceive);
        }
       
       if (platformFee > 0 && data.adminWallets) {
            const maticWallet = data.adminWallets.find((w: any) => w.id === 'MATIC' || w.name === 'MATIC');
            if (maticWallet) maticWallet.balance = (maticWallet.balance || 0) + platformFee;
       }
       
       ad.amount -= amount;
       if (ad.amount <= 0) data.p2pAds.splice(adIndex, 1);
       
       const trxId = 'P2P-EXC-' + generateUniqueId();
       
       if (!makerUser.transactions) makerUser.transactions = [];
       makerUser.transactions.unshift({
           id: Math.random().toString(36).substr(2, 9),
           trxId,
           type: 'earn',
           amount: ad.type === 'sell' ? (totalPrice * (1 - P2P_FEE_PERCENT)) : amount,
           coinName: ad.type === 'sell' ? 'MATIC' : (ad.coinName || 'Zahiracoin'),
           title: `P2P Trade (User: ${takerUser.name}) - 5% Fee Applied`,
           date: new Date().toISOString(),
           status: 'confirmed',
           method: 'P2P System'
       });
       
       if (!takerUser.transactions) takerUser.transactions = [];
       takerUser.transactions.unshift({
           id: Math.random().toString(36).substr(2, 9),
           trxId,
           type: 'earn',
           amount: ad.type === 'sell' ? amount : (totalPrice * (1 - P2P_FEE_PERCENT)), 
           title: `P2P Traded with ${makerUser.name} - 5% Fee Applied`,
           date: new Date().toISOString(),
           status: 'confirmed',
           method: 'P2P System'
       });
       

        let successMessage = '';
        const notifId = Math.random().toString(36).substr(2, 9);
        if (!makerUser.notifications) makerUser.notifications = {};
        if (ad.type === 'sell') {
            successMessage = `Direct Transfer Complete! You bought ${amount} ZHR. ${totalPrice.toFixed(4)} USDT has been automatically transferred directly to the seller's account.`;
            makerUser.notifications[notifId] = { id: notifId, title: 'P2P Sold Automatically', message: `${takerUser.name || 'A user'} bought ${amount} ZHR from you. ${totalPrice.toFixed(4)} USDT has been directly credited to your account!`, date: new Date().toISOString(), read: false };
        } else {
            successMessage = `Direct Transfer Complete! You sold ${amount} ZHR. ${totalPrice.toFixed(4)} USDT has been automatically credited directly to your account from the buyer!`;
            makerUser.notifications[notifId] = { id: notifId, title: 'P2P Bought Automatically', message: `${takerUser.name || 'A user'} sold you ${amount} ZHR. Your locked USDT was sent directly to their account.`, date: new Date().toISOString(), read: false };
        }
        
        await saveDB(data);
        res.json({success: true, message: successMessage});

       
    } catch (e) {
      console.error(e);
      res.status(500).json({success: false, message: 'Server error'});
    }
  });

  // ---------------- P2P ORDERS ENDPOINTS ----------------
  app.get("/api/p2p/orders", async (req, res) => {
    try {
      const data: any = await getDB();
      res.json({ success: true, data: data.p2pOrders || [] });
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  app.post("/api/p2p/orders", async (req, res) => {
    try {
      const { order } = req.body;
      const data: any = await getDB();
      if (!data.p2pOrders) data.p2pOrders = [];
      data.p2pOrders.unshift({ ...order, createdAt: new Date().toISOString() });
      await saveDB(data);
      res.json({ success: true, data: data.p2pOrders });
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  app.put("/api/p2p/orders/:id/status", async (req, res) => {
    try {
      const id = req.params.id;
      const { status } = req.body;
      const data: any = await getDB();
      if (data.p2pOrders) {
        const order = data.p2pOrders.find((o: any) => o.id === id);
        if (order) {
            const previousStatus = order.status;
            order.status = status;
            
            // If status is completed, credit the buyer and send notifications
            if (status === 'completed' && previousStatus !== 'completed') {
                // Aggressively find buyer
                let actualBuyerEmail = order.buyerEmail;
                let foundBuyerKeys = [];
                if (data.users) {
                    for (const email of Object.keys(data.users)) {
                        const userObj = data.users[email];
                        if (actualBuyerEmail && email.toLowerCase() === String(actualBuyerEmail).toLowerCase()) {
                            foundBuyerKeys.push(email);
                        } else if (order.buyer && userObj.name === order.buyer) {
                            foundBuyerKeys.push(email);
                        }
                    }
                }
                
                // Fallback to strict email injection if nothing found
                if (foundBuyerKeys.length === 0 && actualBuyerEmail) {
                    const exactKey = actualBuyerEmail;
                    if (!data.users[exactKey]) {
                        data.users[exactKey] = {
                            name: order.buyer || '',
                            email: actualBuyerEmail,
                            balance: 0,
                            transactions: [],
                            notifications: {}
                        };
                    }
                    foundBuyerKeys.push(exactKey);
                }
                
                // Remove duplicates
                foundBuyerKeys = [...new Set(foundBuyerKeys)];

                for (const buyerKey of foundBuyerKeys) {
                    const buyerUser = data.users[buyerKey];
                    buyerUser.balance = Number(buyerUser.balance || 0) + Number(order.amount);
                    if (!buyerUser.transactions) buyerUser.transactions = [];
                    buyerUser.transactions.unshift({
                        id: Math.random().toString(36).substr(2, 9),
                        trxId: 'P2P-' + Date.now(),
                        type: 'earn',
                        amount: Number(order.amount),
                        title: `P2P Bought from ${order.seller || 'Seller'}`,
                        date: new Date().toISOString(),
                        status: 'confirmed',
                        method: 'P2P Transfer'
                    });
                    
                    // Notification for buyer
                    const notifId = Math.random().toString(36).substr(2, 9);
                    if (!buyerUser.notifications) buyerUser.notifications = {};
                    buyerUser.notifications[notifId] = {
                        id: notifId,
                        title: 'P2P Order Completed',
                        message: `Seller released ${order.amount} coins to your account.`,
                        date: new Date().toISOString(),
                        read: false
                    };
                }
                
                let actualSellerEmail = order.sellerEmail;
                if (!actualSellerEmail && data.users) {
                    const u = Object.values(data.users).find((user: any) => user.name === order.seller) as any;
                    if (u) actualSellerEmail = u.email;
                }
                
            } else if (status === 'cancelled' && previousStatus !== 'cancelled') {
                // Find seller aggressively
                let actualSellerEmail = order.sellerEmail;
                let foundSellerKeys = [];
                if (data.users) {
                     for (const email of Object.keys(data.users)) {
                         const userObj = data.users[email];
                         if (actualSellerEmail && email.toLowerCase() === String(actualSellerEmail).toLowerCase()) {
                             foundSellerKeys.push(email);
                         } else if (order.seller && userObj.name === order.seller) {
                             foundSellerKeys.push(email);
                         }
                     }
                }
                foundSellerKeys = [...new Set(foundSellerKeys)];

                for (const sellerKey of foundSellerKeys) {
                    if (order.sellerDeductedLocally && data.users[sellerKey]) {
                        const sellerUser = data.users[sellerKey];
                        sellerUser.balance = Number(sellerUser.balance || 0) + Number(order.amount);
                        if (!sellerUser.transactions) sellerUser.transactions = [];
                        sellerUser.transactions.unshift({
                            id: Math.random().toString(36).substr(2, 9),
                            trxId: 'P2P-' + Date.now(),
                            type: 'earn',
                            amount: Number(order.amount),
                            title: `P2P Order Cancelled Refund`,
                            date: new Date().toISOString(),
                            status: 'confirmed',
                            method: 'System'
                        });
                    }
                }
                
                // Restore ad amount if ad exists
                if (order.adId && data.p2pAds) {
                    const ad = data.p2pAds.find((a: any) => a.id === order.adId);
                    if (ad) {
                        ad.amount += Number(order.amount);
                    }
                }
            } else if (status === 'paid') {
               // Find seller aggressively
               let actualSellerEmail = order.sellerEmail;
               let foundSellerKeys = [];
               if (data.users) {
                    for (const email of Object.keys(data.users)) {
                        const userObj = data.users[email];
                        if (actualSellerEmail && email.toLowerCase() === String(actualSellerEmail).toLowerCase()) {
                            foundSellerKeys.push(email);
                        } else if (order.seller && userObj.name === order.seller) {
                            foundSellerKeys.push(email);
                        }
                    }
               }
               foundSellerKeys = [...new Set(foundSellerKeys)];

               // Notify the seller that buyer has paid
               for (const sellerKey of foundSellerKeys) {
                    if (data.users[sellerKey]) {
                        const sellerUser = data.users[sellerKey];
                        const notifId = Math.random().toString(36).substr(2, 9);
                        if (!sellerUser.notifications) sellerUser.notifications = {};
                        sellerUser.notifications[notifId] = {
                            id: notifId,
                            title: 'Buyer Paid',
                            message: `The buyer (${order.buyer}) has marked the payment as complete. Please check and release.`,
                            date: new Date().toISOString(),
                            read: false
                        };
                    }
               }
            }
            
            await saveDB(data);
        }
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  app.post("/api/p2p/orders/:id/messages", async (req, res) => {
    try {
      const id = req.params.id;
      const { message } = req.body;
      const data: any = await getDB();
      if (data.p2pOrders) {
        const order = data.p2pOrders.find((o: any) => o.id === id);
        if (order) {
            if (!order.messages) order.messages = [];
            order.messages.push(message);
            await saveDB(data);
        }
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  // ---------------- CHAT ENDPOINTS ----------------

  app.post("/api/ai-chat", async (req, res) => {
    try {
      const { message } = req.body;
      const ai = new GoogleGenAI({ 
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
            headers: {
                'User-Agent': 'aistudio-build',
            }
        }
      });
      
      const prompt = `You are a helpful AI assistant for Zahiracoin, a platform to play games, watch advertisements, mine virtual currency, and trade in a P2P marketplace. Answer customer questions about these features correctly. 
      Customer query: ${message}`;
      
      const result = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt
      });
      
      const response = result.text;
      res.json({ success: true, response });
    } catch (error) {
      console.error(error);
      res.status(500).json({ success: false, message: "AI service unavailable" });
    }
  });

  // Get chat history for a specific user (seeded with welcome message if empty)
  app.get("/api/chat/:email", async (req, res) => {
    try {
      const data: any = await getDB();
      const email = req.params.email;
      if (!data.chats) data.chats = {};
      
      // If there's no chat history, seed the initial welcome message from the AI chatbot
      if (!data.chats[email] || data.chats[email].length === 0) {
        data.chats[email] = [
          {
            id: "ai-welcome",
            text: "Hello! I am your Zahiracoin AI Assistant. Feel free to ask me anything about mining, gaming, trading coins, or wallet deposits! How can I help you today?",
            sender: 'admin',
            timestamp: new Date().toISOString()
          }
        ];
        await saveDB(data);
      }
      
      const userChats = data.chats[email] || [];
      res.json({ success: true, data: userChats });
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  // Admin get all chats
  // --- ADMIN WALLETS ---
  app.get("/api/admin/wallets", async (req, res) => {
    try {
      const data: any = await getDB();
      res.json({ success: true, data: data.adminWallets || [] });
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  app.post("/api/admin/wallets", async (req, res) => {
    try {
      const { name, balance, iconUrl, address, p2pEnabled } = req.body;
      const data: any = await getDB();
      if (!data.adminWallets) data.adminWallets = [];
      const newWallet = {
        id: generateUniqueId(),
        name,
        balance: Number(balance) || 0,
        iconUrl,
        p2pEnabled: !!p2pEnabled,
        address: address || '',
        createdAt: new Date().toISOString()
      };
      data.adminWallets.push(newWallet);
      await saveDB(data);
      res.json({ success: true, data: newWallet });
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  app.put("/api/admin/wallets/:id/p2p", async (req, res) => {
    try {
      const { id } = req.params;
      const { p2pEnabled } = req.body;
      const data: any = await getDB();
      if (!data.adminWallets) data.adminWallets = [];
      const wallet = data.adminWallets.find((w: any) => w.id === id);
      if (wallet) {
        wallet.p2pEnabled = !!p2pEnabled;
        wallet.updatedAt = new Date().toISOString();
        await saveDB(data);
        res.json({ success: true, data: wallet });
      } else {
        res.status(404).json({ success: false, message: 'Wallet not found' });
      }
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  app.put("/api/admin/wallets/:id/deposit-enabled", async (req, res) => {
    try {
      const { id } = req.params;
      const { depositEnabled } = req.body;
      const data: any = await getDB();
      if (!data.adminWallets) data.adminWallets = [];
      const wallet = data.adminWallets.find((w: any) => w.id === id);
      if (wallet) {
        wallet.depositEnabled = !!depositEnabled;
        wallet.updatedAt = new Date().toISOString();
        await saveDB(data);
        res.json({ success: true, data: wallet });
      } else {
        res.status(404).json({ success: false, message: 'Wallet not found' });
      }
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  app.put("/api/admin/wallets/:id/withdraw-enabled", async (req, res) => {
    try {
      const { id } = req.params;
      const { withdrawEnabled } = req.body;
      const data: any = await getDB();
      if (!data.adminWallets) data.adminWallets = [];
      const wallet = data.adminWallets.find((w: any) => w.id === id);
      if (wallet) {
        wallet.withdrawEnabled = !!withdrawEnabled;
        wallet.updatedAt = new Date().toISOString();
        await saveDB(data);
        res.json({ success: true, data: wallet });
      } else {
        res.status(404).json({ success: false, message: 'Wallet not found' });
      }
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  app.put("/api/admin/wallets/save-all", async (req, res) => {
    try {
      const { wallets } = req.body;
      const data: any = await getDB();
      data.adminWallets = wallets;
      await forceSaveDB(data);
      res.json({ success: true, data: data.adminWallets });
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  app.put("/api/admin/wallets/:id/add", async (req, res) => {
    try {
      const { id } = req.params;
      const { amount } = req.body;
      const data: any = await getDB();
      if (!data.adminWallets) data.adminWallets = [];
      const wallet = data.adminWallets.find((w: any) => w.id === id);
      if (wallet) {
        wallet.balance += Number(amount);
        wallet.updatedAt = new Date().toISOString();
        await saveDB(data);
        res.json({ success: true, data: wallet });
      } else {
        res.status(404).json({ success: false, message: 'Wallet not found' });
      }
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  app.put("/api/admin/wallets/:id/address", async (req, res) => {
    try {
      const { id } = req.params;
      const { address } = req.body;
      const data: any = await getDB();
      if (!data.adminWallets) data.adminWallets = [];
      const wallet = data.adminWallets.find((w: any) => w.id === id);
      if (wallet) {
        wallet.address = address;
        wallet.updatedAt = new Date().toISOString();
        await saveDB(data);
        res.json({ success: true, data: wallet });
      } else {
        res.status(404).json({ success: false, message: 'Wallet not found' });
      }
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  app.put("/api/admin/wallets/:id/logo", async (req, res) => {
    try {
      const { id } = req.params;
      const { iconUrl } = req.body;
      const data: any = await getDB();
      if (!data.adminWallets) data.adminWallets = [];
      const wallet = data.adminWallets.find((w: any) => w.id === id);
      if (wallet) {
        wallet.iconUrl = iconUrl;
        wallet.updatedAt = new Date().toISOString();
        await saveDB(data);
        res.json({ success: true, data: wallet });
      } else {
        res.status(404).json({ success: false, message: 'Wallet not found' });
      }
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  // --- USER WALLETS ---
  app.get("/api/wallets", async (req, res) => {
    try {
      const data: any = await getDB();
      const rawWallets = data.adminWallets || [];
      
      let usdtWallet = rawWallets.find((w: any) => w.id === 'USDC' || w.name === 'USDC' || w.id === 'USDT' || w.name === 'USDT');
      let zhcWallet = rawWallets.find((w: any) => w.id === 'Zahiracoin' || w.name === 'Zahiracoin' || w.id === 'ZHC' || w.name === 'ZHC' || w.id === 'ZHR' || w.name === 'ZHR');
      
      const config = data.cryptoWithdrawConfig || {};
      let derivedAddress = "";
      if (config.privateKey) {
         try {
            const { ethers } = await import("ethers");
            const wallet = new ethers.Wallet(config.privateKey.trim());
            derivedAddress = wallet.address;
         } catch (e) {
            // ignore
         }
      }
      
      const responseUsdtWallet = {
         id: "USDC",
         name: "USD Coin (USDC)",
         balance: usdtWallet ? Number(usdtWallet.balance) : 0,
         iconUrl: usdtWallet?.iconUrl || "https://img.icons8.com/color/120/usd-coin.png",
         address: derivedAddress || usdtWallet?.address || "Address not configured",
         network: "Polygon",
         createdAt: usdtWallet?.createdAt || new Date().toISOString()
      };

      const responseZhcWallet = {
         id: "Zahiracoin",
         name: "Zahiracoin (ZHR)",
         balance: zhcWallet ? Number(zhcWallet.balance) : 0,
         iconUrl: zhcWallet?.iconUrl || "https://img.icons8.com/color/120/crystal-oscillator.png",
         address: derivedAddress || zhcWallet?.address || "Address not configured",
         network: "Polygon",
         createdAt: zhcWallet?.createdAt || new Date().toISOString()
      };

      res.json({ success: true, data: [responseUsdtWallet, responseZhcWallet] });
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  app.post("/api/wallets/:id/deposit", async (req, res) => {
    try {
      const { id } = req.params;
      const { email, amount } = req.body;
      const data: any = await getDB();
      if (!data.users) data.users = [];
      const user = data.users.find((u: any) => u.email === email);
      if (!user) return res.status(404).json({ success: false, message: 'User not found' });
      
      const parsedAmount = Number(amount);
      if (user.balance < parsedAmount) return res.status(400).json({ success: false, message: 'Insufficient balance' });

      if (!data.adminWallets) data.adminWallets = [];
      const wallet = data.adminWallets.find((w: any) => w.id === id);
      if (!wallet) return res.status(404).json({ success: false, message: 'Wallet not found' });

      user.balance -= parsedAmount;
      wallet.balance += parsedAmount;
      
      user.transactions = user.transactions || [];
      user.transactions.unshift({
         id: generateUniqueId(),
         type: 'withdraw',
         title: `Deposited to ${wallet.name}`,
         coinName: wallet.name,
         iconUrl: wallet.iconUrl,
         amount: parsedAmount,
         status: 'confirmed',
         date: new Date().toISOString(),
         trxId: 'DEP-WALLET-' + generateUniqueId()
      });

      await saveDB(data);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  app.post("/api/wallets/:id/withdraw", async (req, res) => {
    try {
      const { id } = req.params;
      const { email, amount } = req.body;
      const data: any = await getDB();
      if (!data.users) data.users = [];
      const user = data.users.find((u: any) => u.email === email);
      if (!user) return res.status(404).json({ success: false, message: 'User not found' });
      
      const parsedAmount = Number(amount);

      if (!data.adminWallets) data.adminWallets = [];
      const wallet = data.adminWallets.find((w: any) => w.id === id);
      if (!wallet) return res.status(404).json({ success: false, message: 'Wallet not found' });

      if (wallet.balance < parsedAmount) return res.status(400).json({ success: false, message: 'Insufficient wallet balance' });

      user.balance += parsedAmount;
      wallet.balance -= parsedAmount;
      
      user.transactions = user.transactions || [];
      user.transactions.unshift({
         id: generateUniqueId(),
         type: 'earn',
         title: `Withdrew from ${wallet.name}`,
         coinName: wallet.name,
         iconUrl: wallet.iconUrl,
         amount: parsedAmount,
         status: 'confirmed',
         date: new Date().toISOString(),
         trxId: 'WTH-WALLET-' + generateUniqueId()
      });

      await saveDB(data);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  app.get("/api/admin/chats", async (req, res) => {
    try {
      const data: any = await getDB();
      // Returns { [email]: [{ sender, text, timestamp }] }
      res.json({ success: true, data: data.chats || {} });
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  // Send a message (works for both user->admin and admin->user, with automatic AI trigger for user messages)
  app.post("/api/chat/:email", async (req, res) => {
    try {
      const email = req.params.email;
      const { text, image, sender } = req.body; // sender should be 'user' or 'admin'
      const data: any = await getDB();
      if (!data.chats) data.chats = {};
      if (!data.chats[email]) data.chats[email] = [];
      
      const userMessageId = generateUniqueId();
      data.chats[email].push({
        id: userMessageId,
        text,
        image: image || null,
        sender,
        timestamp: new Date().toISOString()
      });
      
      // Add notification for the user if it's an admin message
      if (sender === 'admin' && data.users[email]) {
          if (!data.users[email].notifications) data.users[email].notifications = {};
          const notifId = generateUniqueId();
          data.users[email].notifications[notifId] = {
              id: notifId,
              title: 'New Support Message',
              message: text.length > 50 ? text.substring(0, 50) + '...' : text,
              date: new Date().toISOString(),
              read: false
          };
      }

      // If the message is from user, generate automatic AI response!
      if (sender === 'user') {
        try {
          // Construct chat history context for Gemini (up to last 15 messages)
          const history = data.chats[email].slice(-15);
          let historyText = "";
          for (const msg of history) {
            const roleName = msg.sender === 'user' ? 'Customer' : 'Zahiracoin Support';
            historyText += `- ${roleName}: "${msg.text}"${msg.image ? ' [The customer attached an image/screenshot]' : ''}\n`;
          }

          // Instantiate GoogleGenAI client (properly configured for AI Studio environment)
          const ai = new GoogleGenAI({ 
            apiKey: process.env.GEMINI_API_KEY,
            httpOptions: {
                headers: {
                    'User-Agent': 'aistudio-build',
                }
            }
          });
          
          const systemInstruction = `You are a helpful, extremely professional, and friendly AI support executive for Zahiracoin.
Zahiracoin is a virtual currency earning and trading platform specializing in secure Cryptocurrencies.

CRITICAL POLICY:
- DO NOT talk about EasyPaisa, JazzCash, local mobile cash wallets, or traditional fiat currencies (PKR, INR) because they are NOT supported in this app.
- DO NOT talk about Ludo, Coin Flip, Spin Wheel, or interactive games because those games are NOT active or supported in this app.
- If a user asks about EasyPaisa, JazzCash, PKR, or games, politely correct them that Zahiracoin is a purely Crypto-based platform (USDC / ZHC), and local Pakistani mobile wallets and interactive games are not supported in this app.

Here are the official, actual features and details of Zahiracoin that you must know and explain to users correctly:

1. Native Currency:
   - Zahiracoin (ZHC) is our platform's native virtual currency. It is used to trade in the P2P marketplace, purchase mining speed boosts, and cash out.

2. Mining Dashboard (Virtual Cloud Mining):
   - Users click the "Start Mining" button to activate a 24-hour virtual cloud mining cycle.
   - Mining runs in the background and continuously generates coins over 24 hours. Once the 24-hour cycle completes, users click "Claim" to add mined ZHC earnings to their wallet balance.
   - **Mining Speed Boost**: Users can boost their mining rate by spending some ZHC from their active balance as a speed boost. This activates a mining speed boost to mine ZHC coins even faster.

3. Watch Ads Section:
   - A super fast way to earn ZHC. Users click "Watch Ad" to instantly watch sponsor promotional ads.
   - Watching each ad rewards the user immediately with free ZHC coins (+10 ZHC or +50 ZHC per ad) added to their wallet balance instantly.

4. Quran Islamic Module (Hidayah Section):
   - An elegant Islamic reading and listening segment for our community.
   - Includes reading and streaming audio recitations of beautiful Surahs (like Surah Al-Fatihah, Surah Yaseen, Surah Al-Mulk, Surah Al-Kahf, and the full Quran).
   - Features a daily Quran-reading state/streak counter, and displays beautiful daily motivational Islamic quotes and Duas.

5. P2P Marketplace (Peer-to-Peer Trading):
   - A highly secure escrow trade post panel where users buy or sell ZHC directly with other users in exchange for Cryptocurrency (specifically USDC).
   - **Escrow Security**: When a P2P trade begins, the platform automatically locks the seller's ZHC coins in escrow.
   - **Payment & Verification**: The buyer pays the seller directly off-platform via the seller's specified Crypto (USDC) wallet address and uploads a screenshot of the transaction receipt/hash. Once verified, the escrowed coins are released to the buyer instantly.

6. Crypto Financial Deposits & Withdrawals (Manual Verification):
   - **Deposits**: Done manually via USD Coin (USDC). Users copy the admin's active USDC wallet address displayed on the screen, transfer the funds from their personal crypto wallet (e.g. Binance, Trust Wallet, MetaMask), and then submit their Transaction ID (TXID) and payment screenshot. The Administrator manually reviews and approves the deposit from the Admin Panel.
   - **Withdrawals**: Users can request cashouts of their ZHC earnings directly to their personal USDC Wallet Address. The Administrator manually processes and releases the crypto funds.

7. Refer & Earn (Affiliate Program):
   - Users can share their unique affiliate link: ` + "`" + `/?ref=REFERRAL_CODE` + "`" + ` (where the code is generated from their email).
   - Invite friends to register, and earn ZHC commissions automatically when referred friends make successful verified deposits!

8. Live Transactions Ticker:
   - A beautiful rolling real-time transaction dashboard that shows live proof of deposits, mining claims, and P2P trades, ensuring absolute transparency.

9. Support Bot Block (AI & Admin Integration):
    - Completely AI-powered real-time support. If a user uploads an image/screenshot (e.g., wallet payment screenshot, TXID proof), Gemini analyzes the multi-modal image and guides them. Admins can also inspect receipts in the admin module. Do not mention coding details.

Rules for responding to queries:
- **Respond in the Language of the Query**: If the customer queries in Roman Urdu/Hindi (e.g., "bhai deposit kaise karein", "mining speed barhani hai", "withdrawal address konsa dalen"), reply warmly, politely, and clearly in fluent **Roman Urdu/Hindi**. If they ask in English, respond in professional **English**.
- **No Technical Code Jargon**: Never mention file paths, variables, JSON fields, backend APIs, or databases. Speak as a human support executive of Zahiracoin.
- **Supportive & Polite**: Always remain extremely respectful, helpful, encouraging, and reassuring. If they complain, promise that the admin team will manually check their crypto transaction receipts and it will be resolved promptly!`;

          const prompt = `Please review the customer conversation history and respond to their latest query correctly.
Here is the chat history:
${historyText}

Now, generate the most accurate, helpful, and friendly response for the customer's last message. Keep it conversational:`;

          const parts: any[] = [];
          
          // Check if there's an attached image in the current message to send to Gemini multi-modal
          if (image && typeof image === 'string' && image.startsWith("data:image/")) {
            const match = image.match(/^data:(image\/[a-zA-Z0-9.-]+);base64,(.+)$/);
            if (match) {
              parts.push({
                inlineData: {
                  mimeType: match[1],
                  data: match[2]
                }
              });
            }
          }
          
          parts.push({ text: prompt });
          
          const result = await ai.models.generateContent({
            model: "gemini-3.5-flash",
            contents: parts,
            config: {
              systemInstruction
            }
          });
          
          const aiResponse = result.text || "I am currently here to help you coordinate. Feel free to ask any query!";
          
          // Push the AI response into the database chats array as an 'admin' sender message so the client receives it
          data.chats[email].push({
            id: generateUniqueId(),
            text: aiResponse,
            sender: 'admin',
            timestamp: new Date().toISOString()
          });
          
        } catch (aiErr) {
          console.error("Failed to generate AI response in real-time:", aiErr);
          // Insert a fallback response if the model fails
          data.chats[email].push({
            id: generateUniqueId(),
            text: "Hello! Our AI Assistant is busy right now, but please explain your concern and our team of administrators will inspect it soon.",
            sender: 'admin',
            timestamp: new Date().toISOString()
          });
        }
      }

      await saveDB(data);
      res.json({ success: true, data: data.chats[email] });
    } catch (error) {
      console.error("Error in chat post handler:", error);
      res.status(500).json({ success: false });
    }
  });

  // ---------------- NOTIFICATIONS ENDPOINTS ----------------
  
  // Get notifications for user
  app.get("/api/notifications/:email", async (req, res) => {
    try {
      const data: any = await getDB();
      const email = req.params.email;
      const userNotifications = data.users?.[email]?.notifications || [];
      res.json({ success: true, data: Object.values(userNotifications).reverse() });
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  // Send a notification (by Admin)
  app.post("/api/admin/notify", async (req, res) => {
    try {
      const { email, title, message } = req.body;
      const data: any = await getDB();
      
      const newNotification = {
        id: generateUniqueId(),
        title,
        message,
        date: new Date().toISOString(),
        read: false
      };

      if (email && email !== 'all') {
         // Send to specific user
         if (data.users && data.users[email]) {
            if (!data.users[email].notifications) data.users[email].notifications = {};
            data.users[email].notifications[newNotification.id] = newNotification;
         }
      } else {
         // Send to all users
         if (data.users) {
            Object.keys(data.users).forEach(uEmail => {
               if (!data.users[uEmail].notifications) data.users[uEmail].notifications = {};
               data.users[uEmail].notifications[newNotification.id] = newNotification;
            });
         }
      }
      
      await saveDB(data);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  // --- ADMIN PROMOTED ADS ---
  app.get("/api/promoted-ads", async (req, res) => {
    try {
      const data: any = await getDB();
      const ads = data.promotedAds || [];
      const activeAds = ads.filter((a: any) => a.active);
      res.json({ success: true, data: activeAds });
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  app.get("/api/admin/promoted-ads", async (req, res) => {
    try {
      const data: any = await getDB();
      res.json({ success: true, data: data.promotedAds || [] });
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  app.post("/api/admin/promoted-ads", async (req, res) => {
    try {
      const { title, description, buttonText, buttonLink, imageUrl, active, color } = req.body;
      const data: any = await getDB();
      if (!data.promotedAds) data.promotedAds = [];
      const newAd = {
        id: 'ad-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
        title,
        description,
        buttonText: buttonText || '',
        buttonLink: buttonLink || '',
        imageUrl: imageUrl || '',
        active: active !== undefined ? !!active : true,
        color: color || 'indigo',
        createdAt: new Date().toISOString()
      };
      data.promotedAds.push(newAd);
      await saveDB(data);
      res.json({ success: true, data: newAd });
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  app.put("/api/admin/promoted-ads/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const { title, description, buttonText, buttonLink, imageUrl, active, color } = req.body;
      const data: any = await getDB();
      if (!data.promotedAds) data.promotedAds = [];
      const ad = data.promotedAds.find((a: any) => a.id === id);
      if (ad) {
        if (title !== undefined) ad.title = title;
        if (description !== undefined) ad.description = description;
        if (buttonText !== undefined) ad.buttonText = buttonText;
        if (buttonLink !== undefined) ad.buttonLink = buttonLink;
        if (imageUrl !== undefined) ad.imageUrl = imageUrl;
        if (active !== undefined) ad.active = !!active;
        if (color !== undefined) ad.color = color;
        ad.updatedAt = new Date().toISOString();
        await saveDB(data);
        res.json({ success: true, data: ad });
      } else {
        res.status(404).json({ success: false, message: 'Ad not found' });
      }
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  app.delete("/api/admin/promoted-ads/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const data: any = await getDB();
      if (!data.promotedAds) data.promotedAds = [];
      const adIndex = data.promotedAds.findIndex((a: any) => a.id === id);
      if (adIndex !== -1) {
        data.promotedAds.splice(adIndex, 1);
        await saveDB(data);
        res.json({ success: true });
      } else {
        res.status(404).json({ success: false, message: 'Ad not found' });
      }
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  // --- ADMIN MANAGEMENT ---
  app.get("/api/admin/admins", async (req, res) => {
    try {
      const data: any = await getDB();
      res.json({ success: true, data: data.admins || {} });
    } catch (e) {
      res.status(500).json({ success: false });
    }
  });

  app.post("/api/admin/admins", async (req, res) => {
    try {
      const email = (req.body.email || '').trim().toLowerCase();
      const { permissions } = req.body;
      const data: any = await getDB();
      if (!data.admins) data.admins = {};
      data.admins[email] = permissions;
      await saveDB(data);
      res.json({ success: true, data: data.admins });
    } catch (e) {
      res.status(500).json({ success: false });
    }
  });
  
  app.post("/api/admin/admins/delete", async (req, res) => {
    try {
      const email = (req.body.email || '').trim().toLowerCase();
      const data: any = await getDB();
      if (data.admins && data.admins[email]) {
        delete data.admins[email];
        await saveDB(data);
      }
      res.json({ success: true, data: data.admins });
    } catch (e) {
      res.status(500).json({ success: false });
    }
  });

  // HELPER FUNCTION: Trigger Automated blockchain transfer on Polygon
  async function triggerBlockchainPayout(withdrawalId: string | number, data: any): Promise<{ success: boolean; txHash?: string; message: string }> {
    try {
      const config = data.cryptoWithdrawConfig;
      console.log("DEBUG: triggerBlockchainPayout config:", JSON.stringify(config));

      const wIndex = data.withdrawals.findIndex((w: any) => String(w.id) === String(withdrawalId));
      if (wIndex < 0) {
        return { success: false, message: "Withdrawal request not found." };
      }

      const withdrawal = data.withdrawals[wIndex];

      const resetToPending = () => {
         withdrawal.status = "pending";
         let targetUserKey = withdrawal.userEmail;
         if (withdrawal.userEmail && data.users && !data.users[targetUserKey]) {
             const exact = Object.keys(data.users).find(k => k.toLowerCase() === String(withdrawal.userEmail).toLowerCase());
             if (exact) targetUserKey = exact;
         }
         if (targetUserKey && data.users && data.users[targetUserKey]) {
           const user = data.users[targetUserKey];
           if (user.transactions) {
             const txIndex = user.transactions.findIndex((t: any) => String(t.id) === String(withdrawalId));
             if (txIndex >= 0) {
               user.transactions[txIndex].status = "pending";
             }
           }
         }
      };

      if (!config || !config.enabled) {
        const msg = "Automatic withdrawal is disabled in admin settings.";
        withdrawal.payoutError = msg;
        resetToPending();
        return { success: false, message: msg };
      }
      if (!config.privateKey) {
        const msg = "Admin private key is not configured in settings.";
        withdrawal.payoutError = msg;
        resetToPending();
        return { success: false, message: msg };
      }

      if (withdrawal.status === "approved" || withdrawal.status === "completed") {
        return { success: false, message: "Withdrawal is already completed/approved." };
      }

      const cryptoAddress = withdrawal.cryptoAddress;
      if (!cryptoAddress || !cryptoAddress.startsWith("0x") || cryptoAddress.length !== 42) {
        const msg = `Invalid recipient address: ${cryptoAddress}`;
        withdrawal.payoutError = msg;
        resetToPending();
        return { success: false, message: msg };
      }

      const amount = Number(withdrawal.netAmount || withdrawal.amount);
      if (isNaN(amount) || amount <= 0) {
        const msg = "Invalid withdrawal amount.";
        withdrawal.payoutError = msg;
        resetToPending();
        return { success: false, message: msg };
      }

      // Determine asset parameters dynamically
      const method = String(withdrawal.method || 'USDC').trim();
      console.log("DEBUG: triggerBlockchainPayout method:", method, "config:", JSON.stringify(config).substring(0, 500));
      const methodLower = method.toLowerCase();
      const isZhc = (method === 'Zahiracoin' || method === 'ZHC' || method === 'ZHR' || method.includes('Zahiracoin') || method.includes('ZHR'));
      
      let tokenAddress = "";
      let decimals = 18;
      let rate = 1.0;

      if (isZhc) {
         tokenAddress = String(config.zhcPayoutTokenAddress || "").trim();
         decimals = Number(config.zhcPayoutDecimals || 18);
         rate = Number(config.zhcPayoutRate || 1.0);
      } else if (methodLower.includes("usdc") || method === "USDC") {
         tokenAddress = String(config.usdcPayoutTokenAddress || config.tokenAddress || '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359').trim();
         decimals = Number(config.usdcPayoutDecimals || config.decimals || 6);
         rate = Number(config.usdcPayoutRate || config.rate || 1.0);
      } else {
         tokenAddress = String(config.usdtPayoutTokenAddress || config.tokenAddress || '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359').trim();
         decimals = Number(config.usdtPayoutDecimals || config.decimals || 6);
         rate = Number(config.usdtPayoutRate || config.rate || 1.0);
      }

      console.log("DEBUG: triggerBlockchainPayout params:", { isZhc, tokenAddress, decimals, rate });

      const isNative = !tokenAddress || 
                       tokenAddress === "0x0000000000000000000000000000000000000000" || 
                       tokenAddress.toLowerCase() === "native";

      if (!isNative && !tokenAddress) {
         console.log("DEBUG: Payout token address missing");
         const msg = `Payout token contract address for ${method} is not configured in settings.`;
         withdrawal.payoutError = msg;
         resetToPending();
         return { success: false, message: msg };
      }

      const payoutAmount = amount * rate;
      // Safety check: parseUnits requires decimal portion width <= decimals of token to prevent Underflow error
      const safetyDecimals = Math.min(8, decimals);
      const payoutAmountStr = payoutAmount.toFixed(safetyDecimals);

      // Connect to blockchain
      const { ethers } = await import("ethers");
      const rpcUrlToUse = config.rpcUrl || "https://polygon-rpc.com";
      const provider = await createSafeRpcProvider(rpcUrlToUse);
      
      if (!config.privateKey) {
          console.error("DEBUG: Private key missing in config!");
          const msg = "Administrative private key not set in admin settings.";
          withdrawal.payoutError = msg;
          resetToPending();
          return { success: false, message: msg };
      }
      
      const wallet = new ethers.Wallet(config.privateKey.trim(), provider);

      let txHash = "";

      if (isNative) {
        // Send Native POL/MATIC (or Linea native coin)
        const parsedAmount = ethers.parseEther(payoutAmountStr);
        
        const balance = await provider.getBalance(wallet.address);
        if (balance < parsedAmount) {
           throw new Error("Insufficient native token balance in admin wallet");
        }

        const tx = await wallet.sendTransaction({
          to: cryptoAddress,
          value: parsedAmount
        });
        txHash = tx.hash;
      } else {
        // Send ERC20 Token (USDT, USDC, Zahiracoin custom Token)
        const erc20Abi = [
          "function transfer(address to, uint256 value) public returns (bool)",
          "function balanceOf(address owner) view returns (uint256)"
        ];
        const contract = new ethers.Contract(tokenAddress, erc20Abi, wallet);
        const parsedUnits = ethers.parseUnits(payoutAmountStr, decimals);

        const balance = await contract.balanceOf(wallet.address);
        if (balance < parsedUnits) {
           throw new Error("Insufficient token balance in admin wallet");
        }

        const tx = await contract.transfer(cryptoAddress, parsedUnits);
        txHash = tx.hash;
      }

      if (txHash) {
        // Update withdrawal transaction state
        withdrawal.status = "approved";
        withdrawal.trxId = txHash;
        withdrawal.payoutError = ""; // Clear existing error
        withdrawal.blockchainTx = txHash;
        withdrawal.paidAt = new Date().toISOString();

        // Mirror state on user's personal tx history list
        let targetUserKey = withdrawal.userEmail;
        if (withdrawal.userEmail && data.users && !data.users[targetUserKey]) {
            const exact = Object.keys(data.users).find(k => k.toLowerCase() === String(withdrawal.userEmail).toLowerCase());
            if (exact) targetUserKey = exact;
        }

        if (targetUserKey && data.users && data.users[targetUserKey]) {
          const user = data.users[targetUserKey];
          if (user.transactions) {
            const txIndex = user.transactions.findIndex((t: any) => String(t.id) === String(withdrawalId));
            if (txIndex >= 0) {
              user.transactions[txIndex].status = "approved";
              user.transactions[txIndex].trxId = txHash;
            }
          }
        }

        return { success: true, txHash, message: "Payment processed successfully!" };
      } else {
        const msg = "Transaction submission failed.";
        withdrawal.payoutError = msg;
        resetToPending();
        return { success: false, message: msg };
      }
    } catch (err: any) {
      console.error("Blockchain payout failure details:", err);
      const errMsg = err.message || String(err);
      
      // Update persistent errors on withdrawal object
      try {
        const wIdx = data.withdrawals.findIndex((w: any) => String(w.id) === String(withdrawalId));
        if (wIdx >= 0) {
          data.withdrawals[wIdx].payoutError = errMsg;
          data.withdrawals[wIdx].status = "pending"; // Force pending
          
          let targetUserKey = data.withdrawals[wIdx].userEmail;
          if (targetUserKey && data.users) {
             const exact = Object.keys(data.users).find(k => k.toLowerCase() === String(targetUserKey).toLowerCase());
             const user = data.users[exact || targetUserKey];
             if (user && user.transactions) {
               const txIndex = user.transactions.findIndex((t: any) => String(t.id) === String(withdrawalId));
               if (txIndex >= 0) {
                 user.transactions[txIndex].status = "pending";
               }
             }
          }
        }
      } catch (err2) {
        console.error("Failed to append payout status error message/force pending", err2);
      }
      
      return { success: false, message: "Blockchain Error: " + errMsg + " PID: " + withdrawalId };
    }
  }

  // Create a safe JsonRpcProvider that doesn't trigger constant retry warnings on stdout/stderr when it fails to connect/detect network on start-up.
  async function createSafeRpcProvider(rpcUrl: string): Promise<any> {
    const { ethers } = await import("ethers");
    const primaryUrl = (rpcUrl || "https://polygon-bor-rpc.publicnode.com").trim();
    const isLineaNetwork = primaryUrl.toLowerCase().includes("linea");

    // High quality public, free Polygon or Linea Mainnet RPC fallback list
    const fallbackList = isLineaNetwork ? [
      primaryUrl,
      "https://rpc.linea.build",
      "https://linea.blockpi.network/v1/rpc/public",
      "https://rpc.ankr.com/linea",
      "https://1rpc.io/linea",
      "https://linea-mainnet.public.blastapi.io",
      "https://linea.drpc.org",
      "https://linea.december.trade"
    ] : [
      primaryUrl,
      "https://polygon-bor-rpc.publicnode.com",
      "https://polygon.llamarpc.com",
      "https://rpc.ankr.com/polygon",
      "https://1rpc.io/matic",
      "https://polygon-rpc.com"
    ];

    let cleanUrl = primaryUrl;
    let chainId = isLineaNetwork ? 59144 : 137; // Default to Linea (59144) or Polygon Mainnet (137)

    // 1. Try to find the first working RPC URL
    for (const url of fallbackList) {
      if (!url) continue;
      try {
        const response = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            jsonrpc: "2.0",
            method: "eth_chainId",
            params: [],
            id: 1
          }),
          signal: (typeof AbortSignal !== "undefined" && "timeout" in AbortSignal) ? (AbortSignal as any).timeout(2500) : undefined
        });
        if (response.ok) {
          const body = await response.json();
          // Verify that it doesn't return an error from a disabled API tenant
          if (body && body.result && !body.error) {
            chainId = parseInt(body.result, 16);
            cleanUrl = url;
            break; // Found a working RPC!
          }
        }
      } catch (e) {
        // Silent fail, try next RPC in fallbackList
      }
    }

    let network;
    try {
      network = ethers.Network.from(chainId);
    } catch (netErr) {
      network = new ethers.Network(isLineaNetwork ? "linea" : "polygon-custom", chainId);
    }

    // 2. Wrap the request URL inside a FetchRequest with an explicit timeout so it doesn't hang forever
    const fetchRequest = new ethers.FetchRequest(cleanUrl);
    fetchRequest.timeout = 15000; // 15 seconds timeout for RPC roundtrips

    // 3. Set staticNetwork inside options to completely disable dynamic startup network checking.
    // This fully prevents the background interval that prints "JsonRpcProvider failed to detect network..."
    return new ethers.JsonRpcProvider(fetchRequest, network, { staticNetwork: network });
  }

  // HELPER FUNCTION: Verify Automated blockchain deposit
  async function verifyBlockchainDeposit(
    trxId: string,
    expectedRecipient: string,
    expectedAmount: number | null,
    tokenAddress?: string,
    decimals: number = 18,
    rpcUrl: string = "https://polygon-rpc.com"
  ): Promise<{ success: boolean; message: string; amount?: number }> {
    try {
      const { ethers } = await import("ethers");
      const provider = await createSafeRpcProvider(rpcUrl);

      // 1. Fetch transaction and receipt
      const tx = await provider.getTransaction(trxId);
      if (!tx) {
        return { success: false, message: "Transaction not found on network." };
      }

      const receipt = await provider.getTransactionReceipt(trxId);
      if (!receipt) {
        return { success: false, message: "Transaction receipt is pending/not found. Try again in 10-15 seconds." };
      }

      if (receipt.status !== 1) {
        return { success: false, message: "The transaction on the blockchain has failed." };
      }

      const expectedRecipientClean = expectedRecipient.toLowerCase().trim();
      
      let matchedAmount = 0;

      // 2. Check Native Token vs ERC20 Token Transfer
      const isNativeToken = !tokenAddress || 
                            tokenAddress.trim() === "" || 
                            tokenAddress.trim().toLowerCase() === "native" || 
                            tokenAddress.trim() === "0x0000000000000000000000000000000000000000";

      const currencyUnit = rpcUrl.toLowerCase().includes("linea") ? "LINEA" : "USDT";

      if (isNativeToken) {
        // Native Token transfer checking
        const recipient = tx.to ? tx.to.toLowerCase().trim() : "";
        if (recipient !== expectedRecipientClean) {
          return { success: false, message: `Recipient address in transaction (${recipient}) does not match our wallet address (${expectedRecipientClean}).` };
        }

        matchedAmount = Number(ethers.formatEther(tx.value));
        if (expectedAmount !== null && matchedAmount < expectedAmount * 0.999) {
          return { success: false, message: `Transferred amount (${matchedAmount} ${currencyUnit}) is less than expected amount (${expectedAmount}).` };
        }
      } else {
        // ERC20 Token Transfer checking
        const tokenAddressClean = tokenAddress.toLowerCase().trim();
        const txToClean = tx.to ? tx.to.toLowerCase().trim() : "";

        if (txToClean !== tokenAddressClean) {
          return { success: false, message: `The transaction contract address (${txToClean}) does not match configured Token address (${tokenAddressClean}).` };
        }

        // Parse Transfer logs
        // Event Transfer(address indexed from, address indexed to, uint256 value)
        // Topic 0: 0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef
        const transferTopic = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
        const transferLogs = receipt.logs.filter(log => log.topics[0] === transferTopic);

        if (transferLogs.length === 0) {
          return { success: false, message: "No ERC20 Transfer logs found in transaction." };
        }

        // Verify if any transfer log went to the expected recipient
        let foundMatchingTransfer = false;

        for (const log of transferLogs) {
          if (log.topics.length >= 3) {
            const recipientTopic = "0x" + log.topics[2].slice(26).toLowerCase();
            if (recipientTopic === expectedRecipientClean) {
              const value = ethers.formatUnits(log.data, decimals);
              matchedAmount += Number(value);
              foundMatchingTransfer = true;
            }
          }
        }

        if (!foundMatchingTransfer) {
          return { success: false, message: `No transfer log matched our deposit wallet address (${expectedRecipientClean}).` };
        }

        if (expectedAmount !== null && matchedAmount < expectedAmount * 0.999) {
          return { success: false, message: `Transferred ERC20 amount (${matchedAmount}) is less than expected amount (${expectedAmount}).` };
        }
      }

      return { success: true, message: "Successful transaction validation!", amount: matchedAmount };
    } catch (err: any) {
      console.error("Blockchain verification error:", err);
      
      // If it's a timeout, provide a more helpful message suggesting a retry.
      if (err.code === "TIMEOUT" || (err.message && err.message.toLowerCase().includes("timeout"))) {
         return { success: false, message: "Blockchain network is busy (Request Timeout). Please wait 30 seconds and try again." };
      }
      
      return { success: false, message: "Validation error: " + (err.message || String(err)) };
    }
  }

  // --- CRYPTO AUTOMATIC WITHDRAWAL API ---
  app.get("/api/admin/crypto-config", async (req, res) => {
    try {
      const data: any = await getDB();
      const config = data.cryptoWithdrawConfig || {
        enabled: false,
        rpcUrl: "https://polygon-rpc.com",
        tokenAddress: "",
        decimals: 6,
        rate: 1.0,
        privateKey: "",
        depositEnabled: false,
        depositTokenAddress: "",
        depositDecimals: 6,
        depositRate: 1.0
      };

      let derivedAddress = "";
      let polygonNativeBalanceStr = "0.00";
      let usdcBalanceStr = "0.00";
      let zhcBalanceStr = "0.00";
      let zhcTokenSymbol = "ZHC";
      let errorLogs = "";

      if (config.privateKey) {
        try {
           const { ethers } = await import("ethers");
           const wallet = new ethers.Wallet(config.privateKey.trim());
           derivedAddress = wallet.address;

           if (config.rpcUrl) {
             try {
               const provider = await createSafeRpcProvider(config.rpcUrl.trim());
               const balance = await provider.getBalance(derivedAddress);
               polygonNativeBalanceStr = ethers.formatEther(balance);

               const usdcTokenAddr = (config.usdcPayoutTokenAddress || config.tokenAddress || "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359").trim();
               if (usdcTokenAddr && usdcTokenAddr !== "0x0000000000000000000000000000000000000000") {
                 try {
                   const erc20Abi = [
                     "function balanceOf(address owner) view returns (uint256)"
                   ];
                   const contract = new ethers.Contract(usdcTokenAddr, erc20Abi, provider);
                   const tokenBalance = await contract.balanceOf(derivedAddress);
                   const decimals = Number(config.usdcPayoutDecimals || config.decimals || 6);
                   usdcBalanceStr = ethers.formatUnits(tokenBalance, decimals);
                 } catch (usdcErr: any) {
                   console.warn("Failed to retrieve USDC token balance:", usdcErr.message || usdcErr);
                 }
               }

               const zhcTokenAddr = (config.zhcPayoutTokenAddress || "").trim();
               if (zhcTokenAddr && zhcTokenAddr !== "0x0000000000000000000000000000000000000000") {
                 try {
                   const erc20Abi = [
                     "function balanceOf(address owner) view returns (uint256)",
                     "function symbol() view returns (string)"
                   ];
                   const contract = new ethers.Contract(zhcTokenAddr, erc20Abi, provider);
                   const tokenBalance = await contract.balanceOf(derivedAddress);
                   const decimals = Number(config.zhcPayoutDecimals || 18);
                   zhcBalanceStr = ethers.formatUnits(tokenBalance, decimals);

                   try {
                     zhcTokenSymbol = await contract.symbol();
                   } catch {
                     zhcTokenSymbol = "ZHC";
                   }
                 } catch (tokErr: any) {
                   console.warn("Failed to retrieve Zahiracoin token balance:", tokErr.message || tokErr);
                   errorLogs += "Zahiracoin Token Fetch Error: " + (tokErr.message || "Query failed") + ". ";
                 }
               }
             } catch (polError: any) {
               console.warn("Failed to retrieve Polygon balance:", polError.message || polError);
               polygonNativeBalanceStr = "0.00";
               errorLogs += "Polygon RPC Fetch Error: " + (polError.message || "Network Timeout") + ". ";
             }
           }
        } catch (e: any) {
           errorLogs = "Wallet/RPC Error: " + (e.message || String(e));
        }
      }

      res.json({
        success: true,
        config: {
          enabled: config.enabled ?? false,
          rpcUrl: config.rpcUrl || "https://polygon-rpc.com",
          tokenAddress: config.tokenAddress || "",
          decimals: config.decimals || 18,
          rate: config.rate || 1.0,
          hasPrivateKey: !!config.privateKey,
          derivedAddress,
          balance: polygonNativeBalanceStr,
          usdcBalance: usdcBalanceStr,
          usdtBalance: usdcBalanceStr,
          polygonTokenBalance: zhcBalanceStr,
          polygonTokenSymbol: zhcTokenSymbol,
          zhcBalance: zhcBalanceStr,
          zhcTokenSymbol,
          errorLogs,
          depositEnabled: config.depositEnabled ?? false,
          depositTokenAddress: config.depositTokenAddress || "",
          depositDecimals: config.depositDecimals || 18,
          depositRate: config.depositRate || 1.0,

          // Specific configurations
          zhcPayoutTokenAddress: config.zhcPayoutTokenAddress || "",
          zhcPayoutDecimals: Number(config.zhcPayoutDecimals || 18),
          zhcPayoutRate: Number(config.zhcPayoutRate || 1.0),

          zhcDepositTokenAddress: config.zhcDepositTokenAddress || "",
          zhcDepositDecimals: Number(config.zhcDepositDecimals || 18),
          zhcDepositRate: Number(config.zhcDepositRate || 1.0),

          usdcPayoutTokenAddress: config.usdcPayoutTokenAddress || "",
          usdcPayoutDecimals: Number(config.usdcPayoutDecimals || 6),
          usdcPayoutRate: Number(config.usdcPayoutRate || 1.0),

          usdcDepositTokenAddress: config.usdcDepositTokenAddress || "",
          usdcDepositDecimals: Number(config.usdcDepositDecimals || 6),
          usdcDepositRate: Number(config.usdcDepositRate || 1.0),

          usdtPayoutTokenAddress: config.usdtPayoutTokenAddress || "",
          usdtPayoutDecimals: Number(config.usdtPayoutDecimals || 6),
          usdtPayoutRate: Number(config.usdtPayoutRate || 1.0),

          usdtDepositTokenAddress: config.usdtDepositTokenAddress || "",
          usdtDepositDecimals: Number(config.usdtDepositDecimals || 6),
          usdtDepositRate: Number(config.usdtDepositRate || 1.0)
        }
      });
    } catch (err: any) {
      console.error("GET crypto-config error:", err);
      res.status(500).json({ success: false, message: "Failed to load crypto configuration." });
    }
  });

  app.post("/api/admin/crypto-config", async (req, res) => {
    try {
      const {
        enabled,
        rpcUrl,
        tokenAddress,
        decimals,
        rate,
        privateKey,
        depositEnabled,
        depositTokenAddress,
        depositDecimals,
        depositRate,

        // Specific configurations
        zhcPayoutTokenAddress,
        zhcPayoutDecimals,
        zhcPayoutRate,
        usdtPayoutTokenAddress,
        usdtPayoutDecimals,
        usdtPayoutRate,
        usdcPayoutTokenAddress,
        usdcPayoutDecimals,
        usdcPayoutRate,

        zhcDepositTokenAddress,
        zhcDepositDecimals,
        zhcDepositRate,
        usdtDepositTokenAddress,
        usdtDepositDecimals,
        usdtDepositRate,
        usdcDepositTokenAddress,
        usdcDepositDecimals,
        usdcDepositRate,

        lineaPayoutTokenAddress,
        lineaPayoutDecimals,
        lineaPayoutRate,
        lineaDepositTokenAddress,
        lineaDepositDecimals,
        lineaDepositRate,
        lineaRpcUrl
      } = req.body;
      const data: any = await getDB();
      if (!data.cryptoWithdrawConfig) data.cryptoWithdrawConfig = {};

      data.cryptoWithdrawConfig.enabled = !!enabled;
      data.cryptoWithdrawConfig.rpcUrl = String(rpcUrl || '').trim();
      data.cryptoWithdrawConfig.tokenAddress = String(tokenAddress || '').trim();
      data.cryptoWithdrawConfig.decimals = Number(decimals || 18);
      data.cryptoWithdrawConfig.rate = Number(rate || 1.0);

      data.cryptoWithdrawConfig.depositEnabled = !!depositEnabled;
      data.cryptoWithdrawConfig.depositTokenAddress = String(depositTokenAddress || '').trim();
      data.cryptoWithdrawConfig.depositDecimals = Number(depositDecimals || 18);
      data.cryptoWithdrawConfig.depositRate = Number(depositRate || 1.0);

      // Save custom blockchain setup keys
      data.cryptoWithdrawConfig.zhcPayoutTokenAddress = String(zhcPayoutTokenAddress || '').trim();
      data.cryptoWithdrawConfig.zhcPayoutDecimals = Number(zhcPayoutDecimals || 18);
      data.cryptoWithdrawConfig.zhcPayoutRate = Number(zhcPayoutRate || 1.0);
      
      const payoutAddr = String(usdcPayoutTokenAddress || usdtPayoutTokenAddress || tokenAddress || '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359').trim();
      const payoutDecs = Number(usdcPayoutDecimals || usdtPayoutDecimals || decimals || 6);
      const payoutRateVal = Number(usdcPayoutRate || usdtPayoutRate || rate || 1.0);
      
      data.cryptoWithdrawConfig.usdcPayoutTokenAddress = payoutAddr;
      data.cryptoWithdrawConfig.usdcPayoutDecimals = payoutDecs;
      data.cryptoWithdrawConfig.usdcPayoutRate = payoutRateVal;
      
      data.cryptoWithdrawConfig.usdtPayoutTokenAddress = payoutAddr;
      data.cryptoWithdrawConfig.usdtPayoutDecimals = payoutDecs;
      data.cryptoWithdrawConfig.usdtPayoutRate = payoutRateVal;

      data.cryptoWithdrawConfig.zhcDepositTokenAddress = String(zhcDepositTokenAddress || '').trim();
      data.cryptoWithdrawConfig.zhcDepositDecimals = Number(zhcDepositDecimals || 18);
      data.cryptoWithdrawConfig.zhcDepositRate = Number(zhcDepositRate || 1.0);
      
      const depositAddr = String(usdcDepositTokenAddress || usdtDepositTokenAddress || depositTokenAddress || '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359').trim();
      const depositDecs = Number(usdcDepositDecimals || usdtDepositDecimals || depositDecimals || 6);
      const depositRateVal = Number(usdcDepositRate || usdtDepositRate || depositRate || 1.0);
      
      data.cryptoWithdrawConfig.usdcDepositTokenAddress = depositAddr;
      data.cryptoWithdrawConfig.usdcDepositDecimals = depositDecs;
      data.cryptoWithdrawConfig.usdcDepositRate = depositRateVal;
      
      data.cryptoWithdrawConfig.usdtDepositTokenAddress = depositAddr;
      data.cryptoWithdrawConfig.usdtDepositDecimals = depositDecs;
      data.cryptoWithdrawConfig.usdtDepositRate = depositRateVal;

      data.cryptoWithdrawConfig.lineaPayoutTokenAddress = String(lineaPayoutTokenAddress || '').trim();
      data.cryptoWithdrawConfig.lineaPayoutDecimals = Number(lineaPayoutDecimals || 18);
      data.cryptoWithdrawConfig.lineaPayoutRate = Number(lineaPayoutRate || 1.0);
      data.cryptoWithdrawConfig.lineaDepositTokenAddress = String(lineaDepositTokenAddress || '').trim();
      data.cryptoWithdrawConfig.lineaDepositDecimals = Number(lineaDepositDecimals || 18);
      data.cryptoWithdrawConfig.lineaDepositRate = Number(lineaDepositRate || 1.0);
      data.cryptoWithdrawConfig.lineaRpcUrl = String(lineaRpcUrl || "https://rpc.linea.build").trim();

      // Only update privateKey if it was provided and is not the masking value
      if (privateKey && privateKey !== "••••••••••••••••••••••••" && privateKey.trim() !== "") {
         try {
           const { ethers } = await import("ethers");
           new ethers.Wallet(privateKey.trim()); // validates format
           data.cryptoWithdrawConfig.privateKey = privateKey.trim();
         } catch (pkErr: any) {
           return res.status(400).json({ success: false, message: "Invalid Private Key format: " + pkErr.message });
         }
      }

      await saveDB(data);
      res.json({ success: true, message: "Crypto Config successfully updated!" });
    } catch (err: any) {
      console.error("POST crypto-config error:", err);
      res.status(500).json({ success: false, message: "Failed to save crypto configuration." });
    }
  });

  app.post("/api/admin/withdrawals/:id/pay-blockchain", async (req, res) => {
    try {
      const { id } = req.params;
      const data: any = await getDB();
      const result = await triggerBlockchainPayout(id, data);
      
      // Always save database to persist error messages or success states in Firestore
      await saveDB(data);
      
      if (result.success) {
         res.json({ success: true, txHash: result.txHash, message: result.message });
      } else {
         res.status(400).json({ success: false, message: result.message });
      }
    } catch (err: any) {
      console.error("Manual pay blockchain error: ", err);
      res.status(500).json({ success: false, message: err.message || "Failed to trigger payout" });
    }
  });

  // Get SMTP Status & Config
  app.get("/api/admin/smtp-status", async (req, res) => {
    try {
      const data: any = await getDB();
      const dbSmtp = data.smtpConfig || {};
      
      const email = (dbSmtp.email || process.env.SMTP_EMAIL || "").trim();
      const password = (dbSmtp.password || process.env.SMTP_PASSWORD || "").trim();
      const configured = !!(email && password);
      
      res.json({
        success: true,
        configured,
        email,
        lastError: lastSmtpError || data.lastSmtpError || null
      });
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  // Save SMTP Config override
  app.post("/api/admin/smtp-config", async (req, res) => {
    try {
      const { email, password, host, port, secure } = req.body;
      const data: any = await getDB();
      data.smtpConfig = {
        email: (email || "").trim(),
        password: (password || "").trim(),
        host: (host || "").trim(),
        port: port || 587,
        secure: !!secure
      };
      // Clear last error when saving new config to allow fresh test
      data.lastSmtpError = null;
      lastSmtpError = null;
      
      await saveDB(data);
      res.json({ success: true, message: "SMTP configuration saved successfully" });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  // Test SMTP notification manually from admin
  app.post("/api/admin/smtp-test", async (req, res) => {
    try {
      const { toEmail } = req.body;
      if (!toEmail) {
        return res.status(400).json({ success: false, message: "Recipient email is required" });
      }

      const data: any = await getDB();
      const config = getCleanSmtpConfig(data.smtpConfig || {});
      
      const email = config.email;
      const password = config.password;
      const host = config.host;
      const port = config.port;
      const secure = config.secure;

      if (!email || !password) {
        return res.json({ 
          success: false, 
          message: "SMTP credentials are not configured. Please set them in Admin or .env (SMTP_EMAIL, SMTP_PASSWORD)." 
        });
      }

      let transporter;
      if (host) {
        transporter = nodemailer.createTransport({
          host,
          port,
          secure,
          auth: {
            user: email,
            pass: password,
          },
          tls: {
            rejectUnauthorized: false
          }
        });
      } else {
        transporter = nodemailer.createTransport({
          service: "gmail",
          auth: {
            user: email,
            pass: password,
          },
          tls: {
            rejectUnauthorized: false
          }
        });
      }

      try {
        await transporter.verify();
      } catch (authErr: any) {
        lastSmtpError = authErr.message || String(authErr);
        return res.json({
          success: false,
          isAuthError: authErr.message && (authErr.message.includes('535') || authErr.message.includes('Username and Password not accepted')),
          message: `Authentication Check Failed: ${authErr.message}`
        });
      }

      const mailOptions = {
        from: `"RewardPlay System" <${email}>`,
        to: toEmail,
        subject: "RewardPlay SMTP Connection Test",
        html: `
          <div style="font-family: sans-serif; padding: 25px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #f8fafc; max-width: 500px; margin: auto;">
            <h2 style="color: #4f46e5; margin-bottom: 10px; margin-top: 0;">SMTP Test Success!</h2>
            <p>Hello,</p>
            <p>This is a test email sent from your <strong>RewardPlay App Administration panel</strong>.</p>
            <p>Your SMTP mail configuration (<strong>${email}</strong>) is verified and working perfectly with Gmail!</p>
            <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 25px 0;" />
            <p style="font-size: 11px; color: #94a3b8; text-align: center;">RewardPlay Verification Bot</p>
          </div>
        `
      };

      await transporter.sendMail(mailOptions);
      lastSmtpError = null;

      res.json({ success: true, message: "Test email sent successfully!" });
    } catch (testErr: any) {
      lastSmtpError = testErr.message || String(testErr);
      res.json({
        success: false,
        message: `Failed to deliver test mail: ${testErr.message || testErr}`
      });
    }
  });

  // Mark notifications as read
  app.post("/api/notifications/:email/read", async (req, res) => {
    try {
       const email = req.params.email;
       const data: any = await getDB();
       if (data.users && data.users[email] && data.users[email].notifications) {
          Object.values(data.users[email].notifications).forEach((n: any) => {
             n.read = true;
          });
          await saveDB(data);
       }
       res.json({ success: true });
    } catch (error) {
       res.status(500).json({ success: false });
    }
  });

  // Clear all notifications for user
  app.post("/api/notifications/:email/clear", async (req, res) => {
    try {
       const email = req.params.email;
       const data: any = await getDB();
       if (data.users && data.users[email]) {
          data.users[email].notifications = {};
          await saveDB(data);
       }
       res.json({ success: true });
    } catch (error) {
       res.status(500).json({ success: false });
    }
  });

// ---------------------------------------------------------

  // Ludo State structure
  // {
  //    id: string, betAmount: number, 
  //    player1: email, player1Name: string, p1Pos: number
  //    player2: email, player2Name: string, p2Pos: number
  //    turn: 1 | 2, status: 'waiting' | 'playing' | 'finished',
  //    winner: string (email), lastRoll: number, lastUpdate: number
  // }

  app.post("/api/ludo/matchmake", async (req, res) => {
    try {
      const { email, name, betAmount, playerCount, isFree } = req.body; // playerCount: 2 or 4
      const data: any = await getDB();
      if (!data.users || !data.users[email]) return res.status(404).json({ success: false, message: 'User not found' });
      
      const pCount = playerCount === 4 ? 4 : 2;

      if (isFree) {
        const newGame = {
          id: Math.random().toString(36).substr(2, 9),
          betAmount: 0,
          playerCount: pCount,
          players: [
              { email, name, color: 0 },
              { email: 'bot1', name: 'Bot 1', color: pCount === 2 ? 2 : 1 }, // If 2 player, bot is Red (2)
              ...(pCount === 4 ? [{ email: 'bot2', name: 'Bot 2', color: 2 }, { email: 'bot3', name: 'Bot 3', color: 3 }] : [])
          ],
          turnIndex: 0, 
          status: 'playing',
          winner: null, lastRoll: null, lastUpdate: Date.now(),
          isFree: true,
          gameState: null // The client will bootstrap this
        };
        if (!data.ludoGames) data.ludoGames = [];
        data.ludoGames.push(newGame);
        await saveDB(data);
        return res.json({ success: true, gameId: newGame.id });
      }

      const bet = Number(betAmount);
      if (data.users[email].balance < bet) return res.status(400).json({ success: false, message: 'Insufficient balance' });

      if (!data.ludoGames) data.ludoGames = [];

      // Look for a waiting game
      let game = data.ludoGames.find((g: any) => g.status === 'waiting' && g.betAmount === bet && g.playerCount === pCount && !g.players.find((p: any) => p.email === email));
      
      if (game) {
        // deduct balance
        data.users[email].balance -= bet;
        if (!data.users[email].transactions) data.users[email].transactions = [];
        data.users[email].transactions.unshift({
           id: Math.random().toString(36).substr(2, 9), trxId: 'LUDO-BET', type: 'withdraw', amount: bet,
           title: 'Ludo Star Bet', date: new Date().toISOString(), status: 'confirmed'
        });

        // Determine color
        const availableColors = pCount === 2 ? [0, 2] : [0, 1, 2, 3];
        const takenColors = game.players.map((p: any) => p.color);
        const myColor = availableColors.find(c => !takenColors.includes(c));

        game.players.push({ email, name, color: myColor });

        if (game.players.length === pCount) {
            game.status = 'playing';
        }
        game.lastUpdate = Date.now();
        await saveDB(data);
        return res.json({ success: true, gameId: game.id });
      }

      // create new game
      data.users[email].balance -= bet;
      if (!data.users[email].transactions) data.users[email].transactions = [];
      data.users[email].transactions.unshift({
         id: Math.random().toString(36).substr(2, 9), trxId: 'LUDO-BET', type: 'withdraw', amount: bet,
         title: 'Ludo Star Bet', date: new Date().toISOString(), status: 'confirmed'
      });

      const newGame: any = {
        id: Math.random().toString(36).substr(2, 9),
        betAmount: bet,
        playerCount: pCount,
        players: [{ email, name, color: 0 }],
        turnIndex: 0, status: 'playing',
        winner: null, lastRoll: null, lastUpdate: Date.now(),
        gameState: null
      };
      
      const availableColors = pCount === 2 ? [0, 2] : [0, 1, 2, 3];
      const remaining2 = pCount - 1;
      for (let i = 0; i < remaining2; i++) {
          newGame.players.push({ email: 'bot' + Math.random(), name: 'Bot ' + (i+1), color: availableColors[i+1] });
      }
      
      data.ludoGames.push(newGame);
      await saveDB(data);
      res.json({ success: true, gameId: newGame.id });
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  app.get("/api/ludo/:id", async (req, res) => {
    try {
      const data: any = await getDB();
      let game = (data.ludoGames || []).find((g: any) => g.id === req.params.id);
      if (!game) return res.status(404).json({ success: false });
      res.json({ success: true, data: game });
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  app.post("/api/ludo/:id/sync", async (req, res) => {
    try {
      const { email, newState, lastRoll, turnIndex, winner } = req.body;
      const data: any = await getDB();
      const game = (data.ludoGames || []).find((g: any) => g.id === req.params.id);
      if (!game) return res.status(404).json({ success: false });
      if (game.status !== 'playing') return res.status(400).json({ success: false, message: 'Game not active' });
      
      // We trust the client for sync in this prototype
      if (newState) game.gameState = newState;
      if (lastRoll !== undefined) game.lastRoll = lastRoll;
      if (turnIndex !== undefined) game.turnIndex = turnIndex;
      
      if (winner !== undefined && winner !== null && !game.winner) {
          game.winner = winner;
          game.status = 'finished';
          // reward winner if not free
          if (!game.isFree) {
             const reward = game.betAmount * game.playerCount;
             const winnerPlayer = game.players.find((p: any) => p.color === winner);
             if (winnerPlayer && winnerPlayer.email) {
                 if (data.users[winnerPlayer.email]) {
                     data.users[winnerPlayer.email].balance += reward;
                     data.users[winnerPlayer.email].transactions.unshift({
                        id: Math.random().toString(36).substr(2, 9), trxId: 'LUDO-WIN', type: 'earn', amount: reward,
                        title: 'Ludo Star Win', date: new Date().toISOString(), status: 'confirmed'
                     });
                 }
             }
          }
      }

      game.lastUpdate = Date.now();
      await saveDB(data);
      res.json({ success: true, data: game });
    } catch (error) {
       console.error(error);
      res.status(500).json({ success: false });
    }
  });

  app.post("/api/auth/register", async (req, res) => {
    try {
      const { name, email, password } = req.body;
      const data: any = await getDB();
      
      const existingUser = Object.values(data.users || {}).find((u: any) => u.email === email);
      if (existingUser) {
        res.status(400).json({ success: false, message: "Email already registered." });
        return;
      }
      
      const newUser = {
        name,
        email,
        balance: 0,
        transactions: [],
        lastSync: new Date().toISOString(),
        isBlocked: false
      };
      
      data.users[email] = newUser;
      await saveDB(data);
      
      res.json({ success: true, message: "Registered successfully", user: { name, email } });
    } catch (error) {
       console.error(error);
       res.status(500).json({ success: false, message: "Server error" });
    }
  });

  // API Route for Login
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email } = req.body;
      const data: any = await getDB();
      
      const user = data.users[email];
      if (!user) {
        res.status(400).json({ success: false, message: "Invalid email." });
        return;
      }
      
      res.json({ success: true, message: "Logged in successfully", user: { name: user.name, email: user.email } });
    } catch (error) {
       console.error(error);
       res.status(500).json({ success: false, message: "Server error" });
    }
  });

  // API Route to fetch all withdrawals for admin
  app.get("/api/admin/withdrawals", async (req, res) => {
    try {
      const data: any = await getDB();
      const withdrawals = (data.withdrawals || [])
        .filter((w: any) => !w.adminHidden)
        .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      res.json({ success: true, data: withdrawals });
    } catch (error) {
      console.error('Database fetch error:', error);
      res.status(500).json({ success: false, message: "Failed to fetch data." });
    }
  });

  // API Route to clear admin history
  app.post("/api/admin/clear-all", async (req, res) => {
    try {
      const data: any = await getDB();
      if (data.withdrawals) {
        data.withdrawals.forEach((w: any) => { w.adminHidden = true; });
      }
      if (data.deposits) {
        data.deposits.forEach((d: any) => { d.adminHidden = true; });
      }
      await saveDB(data);
      res.json({ success: true, message: "Admin history cleared" });
    } catch (error) {
      console.error('Clear history error:', error);
      res.status(500).json({ success: false, message: "Failed to clear history" });
    }
  });

  // API Route for admin to send bonus/balance
  app.post("/api/admin/send-bonus", async (req, res) => {
    try {
      const { userEmail, amount, coin } = req.body;
      if (!userEmail || !amount) {
        return res.status(400).json({ success: false, message: "Email and amount are required" });
      }
      
      const selectedCoin = coin || 'Zahiracoin';
      const data: any = await getDB();
      const newDeposit = {
        id: generateUniqueId(),
        userName: 'Admin Bonus',
        userEmail: userEmail,
        amount: Number(amount),
        method: selectedCoin === 'Zahiracoin' ? 'bonus' : 'bonus-' + selectedCoin.toLowerCase(),
        trxId: 'ADMIN-' + generateUniqueId(),
        senderAccount: 'System',
        status: 'confirmed',
        createdAt: new Date().toISOString()
      };
      
      if (!data.deposits) data.deposits = [];
      data.deposits.push(newDeposit);
      
      // Also update the user's sync data if they exist
      if (!data.users) data.users = {};
      
      let targetUserKey = userEmail;
      if (userEmail && !data.users[targetUserKey]) {
          const exact = Object.keys(data.users).find(k => k.toLowerCase() === String(userEmail).toLowerCase());
          if (exact) targetUserKey = exact;
      }

      if (data.users[targetUserKey]) {
        const user = data.users[targetUserKey];
        if (!user.cryptoBalances) user.cryptoBalances = {};
        
        if (selectedCoin === 'Zahiracoin' || selectedCoin === 'ZHC' || selectedCoin === 'ZHR') {
          user.balance = Number(user.balance || 0) + Number(amount);
          user.cryptoBalances['Zahiracoin'] = Number(user.cryptoBalances['Zahiracoin'] || 0) + Number(amount);
        } else {
          user.cryptoBalances[selectedCoin] = Number(user.cryptoBalances[selectedCoin] || 0) + Number(amount);
        }
        
        if (!user.transactions) user.transactions = [];
        user.transactions.unshift({
          id: newDeposit.id,
          trxId: newDeposit.trxId,
          type: 'deposit',
          amount: Number(amount),
          title: selectedCoin === 'Zahiracoin' ? 'Admin Bonus' : `${selectedCoin} Admin Bonus`,
          coinName: selectedCoin,
          date: newDeposit.createdAt,
          status: 'completed'
        });
      }

      await saveDB(data);

      res.json({ success: true, message: "Balance sent successfully." });
    } catch (error) {
      console.error('Send bonus error:', error);
      res.status(500).json({ success: false, message: "Failed to send bonus." });
    }
  });

  // KYC Verification Admin Endpoints
  app.get("/api/admin/kyc/requests", async (req, res) => {
    try {
      const data: any = await getDB();
      const usersList = Object.values(data.users || {});
      const kycRequests = usersList
        .filter((u: any) => u.kycStatus === 'pending' || u.kycStatus === 'approved' || u.kycStatus === 'rejected')
        .map((u: any) => ({
          email: u.email,
          fullName: u.kycName || u.name || 'Anonymous User',
          phone: u.kycPhone || 'N/A',
          idNumber: u.kycIdNumber || 'N/A',
          status: u.kycStatus || 'pending',
          frontImage: u.kycFrontImage || '',
          backImage: u.kycBackImage || '',
          rejectReason: u.kycRejectReason || '',
          submittedAt: u.kycSubmittedAt || new Date().toISOString()
        }));
      res.json({ success: true, data: kycRequests });
    } catch (e) {
      res.status(500).json({ success: false, data: [] });
    }
  });

  app.post("/api/admin/kyc/approve", async (req, res) => {
    try {
      const { email } = req.body;
      const data: any = await getDB();
      if (data.users && data.users[email]) {
        data.users[email].kycStatus = 'approved';
        await saveDB(data);
        res.json({ success: true });
      } else {
        res.status(404).json({ success: false, message: "User not found" });
      }
    } catch (e) {
      res.status(500).json({ success: false });
    }
  });

  app.post("/api/admin/kyc/reject", async (req, res) => {
    try {
      const { email, reason } = req.body;
      const data: any = await getDB();
      if (data.users && data.users[email]) {
        data.users[email].kycStatus = 'rejected';
        data.users[email].kycRejectReason = reason || "Rejection by Admin";
        await saveDB(data);
        res.json({ success: true });
      } else {
        res.status(404).json({ success: false, message: "User not found" });
      }
    } catch (e) {
      res.status(500).json({ success: false });
    }
  });

  app.post("/api/admin/kyc/reset", async (req, res) => {
    try {
      const { email } = req.body;
      const data: any = await getDB();
      if (data.users && data.users[email]) {
        data.users[email].kycStatus = 'unverified';
        data.users[email].kycName = '';
        data.users[email].kycPhone = '';
        data.users[email].kycIdNumber = '';
        data.users[email].kycFrontImage = '';
        data.users[email].kycBackImage = '';
        await saveDB(data);
        res.json({ success: true });
      } else {
        res.status(404).json({ success: false });
      }
    } catch (e) {
      res.status(500).json({ success: false });
    }
  });

  // Rule-based fallback command parser in case Gemini API is rate-limited (429) or offline
  function parseAdminCommandFallback(command: string, data: any, activeTabContext: string): string {
    const norm = command.toLowerCase().trim();
    const usersList = Object.values(data.users || {});
    
    // Extract emails
    const emailRegex = /([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9._-]+)/gi;
    const emails = norm.match(emailRegex) || [];
    const foundEmailTarget = emails.length > 0 ? emails[0] : null;

    // Extract positive integers
    const numbers = norm.match(/\b\d+\b/g) || [];
    const foundNumber = numbers.length > 0 ? parseInt(numbers[0], 10) : null;
    const secondNumber = numbers.length > 1 ? parseInt(numbers[1], 10) : null;

    let textResponse = "Zahiracoin AI Assistant is currently in lightweight offline-sync mode due to server load, but I have parsed and executed your command successfully! Here is the response:\n\n";
    let actionBlock: any = null;

    // Direct distribution or bonus
    if (norm.includes("bonus") || norm.includes("coin") || norm.includes("balance") || norm.includes("bhej") || norm.includes("bhejo") || norm.includes("send") || norm.includes("gift")) {
      const amount = foundNumber || secondNumber || 100;
      const targetEmail = foundEmailTarget || (usersList.length > 0 ? (usersList[0] as any).email : null);
      if (targetEmail) {
        textResponse += `Distributing +${amount} ZHR bonus balance to user: ${targetEmail}. Direct transaction initialized successfully.`;
        actionBlock = {
          action: "send_bonus",
          email: targetEmail,
          amount: String(amount),
          coin: "Zahiracoin"
        };
      }
    }
    
    // User restriction (Block/Unblock)
    else if (norm.includes("block") || norm.includes("unblock") || norm.includes("banned") || norm.includes("ban")) {
      const targetEmail = foundEmailTarget || (usersList.length > 0 ? (usersList[0] as any).email : 'customer');
      const isBlock = !norm.includes("unblock");
      if (targetEmail && targetEmail !== 'customer') {
        textResponse += `Requested to update authorization for user ${targetEmail}. Action: ${isBlock ? 'Block/Restrict access' : 'Unblock/Allow access'}.`;
        actionBlock = {
          action: "block_user",
          email: targetEmail,
          block: isBlock
        };
      } else {
        textResponse += "Please state the email address of the user you want to manage (e.g. block user@test.com).";
      }
    }

    // Identity Verification (KYC Approval)
    else if ((norm.includes("kyc") || norm.includes("verify") || norm.includes("identity")) && (norm.includes("approve") || norm.includes("confirm") || norm.includes("verify") || norm.includes("ok") || norm.includes("pass") || norm.includes("accept"))) {
      const targetEmail = foundEmailTarget || (usersList.find((u: any) => u.kycStatus === 'pending') as any)?.email;
      if (targetEmail) {
        textResponse += `Initiating verification approval procedure for user identity: ${targetEmail}. Verification level updated.`;
        actionBlock = {
          action: "approve_kyc",
          email: targetEmail
        };
      } else {
        textResponse += "No active pending KYC requests match that context.";
      }
    }

    // Ledger Approval: Deposit confirmation
    else if (norm.includes("deposit") && (norm.includes("approve") || norm.includes("confirm") || norm.includes("clear") || norm.includes("ok") || norm.includes("pass") || norm.includes("accept"))) {
      const id = foundNumber;
      if (id) {
        textResponse += `Approving and releasing pending USDC credits on Deposit Registry item ID ${id}. Balances will update instantly.`;
        actionBlock = {
          action: "approve_deposit",
          id: id
        };
      } else {
        const pendingDeposits = (data.deposits || []).filter((d: any) => d.status === 'pending');
        if (pendingDeposits.length > 0) {
          const firstId = pendingDeposits[0].id;
          textResponse += `Auto-selected first pending deposit. Approving Deposit Registry item ID ${firstId}.`;
          actionBlock = {
            action: "approve_deposit",
            id: firstId
          };
        } else {
          textResponse += "No active pending deposits found in the database to approve.";
        }
      }
    }

    // Ledger Approval: Withdrawal payout
    else if ((norm.includes("withdrawal") || norm.includes("withdraw")) && (norm.includes("approve") || norm.includes("confirm") || norm.includes("clear") || norm.includes("ok") || norm.includes("pass") || norm.includes("pay") || norm.includes("accept"))) {
      const id = foundNumber;
      if (id) {
        textResponse += `Approving crypto withdrawal item ID ${id} and initiating off-chain dispatch. Status set to Paid.`;
        actionBlock = {
          action: "approve_withdrawal",
          id: id
        };
      } else {
        const pendingWithdraws = (data.withdrawals || []).filter((w: any) => w.status === 'pending');
        if (pendingWithdraws.length > 0) {
          const firstId = pendingWithdraws[0].id;
          textResponse += `Auto-selected first pending withdrawal. Approving item ID ${firstId}.`;
          actionBlock = {
            action: "approve_withdrawal",
            id: firstId
          };
        } else {
          textResponse += "No pending withdrawal requests found in your ledger.";
        }
      }
    }

    // Customer Lookup
    else if (norm.includes("search") || norm.includes("find") || norm.includes("dhoondo") || norm.includes("dhundo") || norm.includes("lookup")) {
      const query = foundEmailTarget || norm.replace(/(search|find|dhoondo|dhundo|lookup|user)/g, "").trim();
      if (query) {
        textResponse += `Filtering users registry view matching keyword: "${query}".`;
        actionBlock = {
          action: "search_customer",
          query: query
        };
      } else {
        textResponse += "Please write an email or name to launch the user locator search.";
      }
    }

    // Navigation Tab Selection Fallback
    if (!actionBlock) {
      let targetTab: string | null = null;
      if (norm.includes("deposit")) targetTab = "deposits";
      else if (norm.includes("withdraw")) targetTab = "withdrawals";
      else if (norm.includes("bonus") || norm.includes("gift")) targetTab = "bonus";
      else if (norm.includes("user") || norm.includes("customer")) targetTab = "users";
      else if (norm.includes("chat") || norm.includes("support")) targetTab = "chats";
      else if (norm.includes("notif") || norm.includes("announcement")) targetTab = "notifications";
      else if (norm.includes("wallet") || norm.includes("address")) targetTab = "wallets";
      else if (norm.includes("smtp") || norm.includes("mail")) targetTab = "smtp";
      else if (norm.includes("kyc") || norm.includes("identity")) targetTab = "kyc";
      else if (norm.includes("payout") || norm.includes("autopayout") || norm.includes("config")) targetTab = "autopayout";
      else if (norm.includes("task") || norm.includes("social") || norm.includes("link")) targetTab = "social_tasks";

      if (targetTab) {
        textResponse += `Switching active workspace view to: **${targetTab.toUpperCase()}**.`;
        actionBlock = {
          action: "navigate_tab",
          tab: targetTab
        };
      }
    }

    // No clear trigger matches - respond with DB ledger overview
    if (!actionBlock) {
      textResponse += `Sardarji, current admin database details look healthy:\n` +
        `- Total Registered Accounts: ${usersList.length}\n` +
        `- Current Opened Panel: "${activeTabContext || 'Dashboard'}"\n\n` +
        `Ask me to **send bonus**, **block/unblock user**, **approve kyc**, **approve deposit <ID>**, **approve withdrawal <ID>**, or navigate anywhere using voice command (Roman Urdu / English).`;
    }

    // Append standard client-interpretable action block
    if (actionBlock) {
      textResponse += `\n\n\`\`\`json\n${JSON.stringify(actionBlock)}\n\`\`\``;
    }

    return textResponse;
  }

  // AI-powered Administrative command center (Zahiracoin AI Executive Commander)
  app.post("/api/admin/ai-command", async (req, res) => {
    try {
      const { command, activeTabContext } = req.body;
      if (!command || !command.trim()) {
        return res.status(400).json({ success: false, message: "Command is required." });
      }

      const data: any = await getDB();
      
      const usersList = Object.values(data.users || {});
      const totalUsers = usersList.length;
      const activeUsers = usersList.slice(0, 15).map((u: any) => ({
        email: u.email,
        name: u.name || 'N/A',
        balance: u.balance || 0,
        kycStatus: u.kycStatus || 'unverified',
        isBlocked: !!u.isBlocked,
        lastSync: u.lastSync || 'N/A'
      }));

      const depositsList = data.deposits || [];
      const pendingDeposits = depositsList.filter((d: any) => d.status === 'pending');
      const pendingDepositsText = pendingDeposits.slice(0, 10).map((d: any) => 
        `- ID: ${d.id}, User: ${d.userEmail}, Amount: ${d.amount}, Method: ${d.method}, TrxID: ${d.trxId || d.transactionId || 'N/A'}`
      ).join("\n");

      const withdrawalsList = data.withdrawals || [];
      const pendingWithdrawals = withdrawalsList.filter((w: any) => w.status === 'pending');
      const pendingWithdrawalsText = pendingWithdrawals.slice(0, 10).map((w: any) => 
        `- ID: ${w.id}, User: ${w.email}, Amount: ${w.amount}, Wallet: ${w.walletAddr || 'N/A'}, Coin: ${w.coinName || 'USDC'}, Status: PENDING`
      ).join("\n");

      const walletsList = (data.adminWallets || []).map((w: any) => 
        `- Wallet: ${w.name}, Address: ${w.address}, Balance: ${w.balance}, P2P: ${!!w.p2pEnabled}`
      ).join("\n");

      const kycRequests = usersList.filter((u: any) => u.kycStatus === 'pending');
      const pendingKycText = kycRequests.slice(0, 10).map((u: any) => 
        `- User: ${u.email}, Real Name: ${u.kycName || u.name || 'N/A'}, Phone: ${u.kycPhone || 'N/A'}`
      ).join("\n");

      const totalChats = Object.keys(data.chats || {}).length;

      const ai = new GoogleGenAI({ 
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
            headers: {
                'User-Agent': 'aistudio-build',
            }
        }
      });

      const systemInstruction = `You are the master "Zahiracoin AI Commander", an advanced, friendly, and extremely helpful AI administrative assistant.
Your duty is to help the site's Owner/Administrator to manage, audit, and navigate the platform easily.
The administrator can speak to you (voice inputs) or type queries in English or Roman Urdu or Hindi, and you should respond back warmly, politely, and cleanly in the corresponding language of the query.

Here is the current real-time system database state:
- Registered Users Count: ${totalUsers}
- Active Users Summary: ${JSON.stringify(activeUsers)}
- Total Deposits: ${depositsList.length} (${pendingDeposits.length} pending approval)
- Pending Deposits List:
${pendingDepositsText || "No active pending deposits."}
- Total Withdrawals: ${withdrawalsList.length} (${pendingWithdrawals.length} pending approval)
- Pending Withdrawals List:
${pendingWithdrawalsText || "No active pending withdrawals."}
- Platform Active Wallets List:
${walletsList || "No active wallets defined."}
- Pending KYC Requests:
${pendingKycText || "No users are currently waiting for KYC verification."}
- Active support chat channels count: ${totalChats}
- Currently opened Admin Panel Tab: "${activeTabContext || 'Dashboard'}"

Your Capabilities:
1. Explain statistical information about total users, pending deposits, or pending withdrawals.
2. Provide suggestions in beautiful, concise markdown tables or bullet lists.
3. Automatically execute and suggest administrative tasks by appending a structured recommendation block at the very end of your response.

How to output interactive JSON Actions:
If the administrator's request indicates an intent to navigate, search, send balance/bonus, block/unblock, or approve deposits/withdrawals/KYC, you MUST output a raw, single-line JSON action wrapped inside a final markdown code-block at the very end of your response.
Supported actions (CRITICAL: Output the action exactly as defined below):
- To navigate to a specific tab:
\`{"action": "navigate_tab", "tab": "deposits" | "withdrawals" | "bonus" | "users" | "chats" | "notifications" | "wallets" | "smtp" | "kyc"}\`
(e.g., if administrator says "deposits tab dikhao")

- To direct send a customer bonus / balance (Replaces prefill_bonus to direct execute!):
\`{"action": "send_bonus", "email": "customer@email.com", "amount": "1000", "coin": "Zahiracoin"}\`
(e.g., if administrator says "im2226677@gmail.com ko 500 bonus send karo" or "user@gmail.com ko 100 coin balance bhej do")

- To block/unblock a user:
\`{"action": "block_user", "email": "customer@email.com", "block": true | false}\`
(e.g., if administrator says "block user@gmail.com", "us@gmail.com block kar do" or "unblock user@gmail.com")

- To approve/confirm a pending deposit (Make sure to find the matching transaction ID from Pending Deposits List above):
\`{"action": "approve_deposit", "id": 10023}\`
(e.g. if administrator says "deposits approve ID 10023")

- To approve/confirm a pending withdrawal (Make sure to find the matching transaction ID from Pending Withdrawals List above):
\`{"action": "approve_withdrawal", "id": 20045}\`
(e.g. if administrator says "withdrawal approve card code 20045")

- To approve a pending KYC request of a user:
\`{"action": "approve_kyc", "email": "customer@email.com"}\`
(e.g. if administrator says "verify user kyc user@gmail.com")

- To search/find a customer segment:
\`{"action": "search_customer", "query": "customer@email.com"}\`
(e.g., if administrator says "find customer im2226677", "search user zahira", etc.)

Rules:
- Respond back in Roman Urdu/Urdu/Hindi or English. Match Roman Urdu if the admin speaks/types in Roman Urdu!
- Translate user intentions with extreme accuracy to direct actions. (Example: "Bonus bhej" or "500 coin send" means "send_bonus" action block!)
- Keep responses clean, concise, helpful, and highly professional. Do not refer to database codes or files.
- Ensure the JSON action is placed on the very last line inside \`\`\`...\`\`\`. Do not include any text inside or after that markdown block.
- Be optimistic, polite, and always confirm that you are here to serve them 24/7.`;

      const prompt = `Administrator Command/Query: "${command}"
Please evaluate and provide a professional, helpful assistant response. If an action is required, append the single-line JSON block in a code snippet at the end:`;

      const result = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction
        }
      });

      const responseText = result.text || "Command processed. Let me know if I can help you with anything else.";
      res.json({ success: true, text: responseText });
    } catch (error: any) {
      console.warn("Gemini API call failed, deploying local offline parser fallback:", error);
      try {
        const data: any = await getDB();
        const fallbackText = parseAdminCommandFallback(req.body.command || '', data, req.body.activeTabContext || 'Dashboard');
        res.json({ success: true, text: fallbackText });
      } catch (innerError) {
        console.error("Critical fallback failure:", innerError);
        res.status(500).json({ success: false, message: "AI process error" });
      }
    }
  });

  // API Route to sync user data
  app.post("/api/sync-user", async (req, res) => {
    try {
      const { name, email, balance, transactions } = req.body;
      if (!email) return res.status(400).json({ success: false });

      const data: any = await getDB();
      if (!data.users) data.users = {};
      
      data.users[email] = {
        ...data.users[email],
        name,
        email,
        balance,
        transactions: transactions || [],
        lastSync: new Date().toISOString()
      };
      
      await saveDB(data);
      res.json({ success: true });
    } catch (error) {
      console.error('Sync user error:', error);
      res.status(500).json({ success: false });
    }
  });

  // API Route to get single user
  app.get("/api/user/:email", async (req, res) => {
    try {
      const data: any = await getDB();
      const reqEmail = req.params.email;
      let targetUserKey = reqEmail;
      
      if (data.users && !data.users[targetUserKey]) {
          const exact = Object.keys(data.users).find(k => k.toLowerCase() === String(reqEmail).toLowerCase());
          if (exact) targetUserKey = exact;
      }

      if (data.users && data.users[targetUserKey]) {
        res.json({ success: true, data: data.users[targetUserKey] });
      } else {
        res.json({ success: true, data: null });
      }
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  // API Route to earn
  app.post("/api/user/earn", async (req, res) => {
    try {
      const { email, amount, title, id, trxId } = req.body;
      const data: any = await getDB();
      let targetUserKey = email;
      if (data.users && !data.users[targetUserKey]) {
          const exact = Object.keys(data.users).find(k => k.toLowerCase() === String(email).toLowerCase());
          if (exact) targetUserKey = exact;
      }
      if (data.users && data.users[targetUserKey]) {
         data.users[targetUserKey].balance = Number(data.users[targetUserKey].balance || 0) + Number(amount);
         if (!data.users[targetUserKey].transactions) {
           data.users[targetUserKey].transactions = [];
         }
         data.users[targetUserKey].transactions.unshift({
            id,
            trxId,
            type: 'earn',
            amount: Number(amount),
            title,
            date: new Date().toISOString(),
            status: 'confirmed'
         });
         await saveDB(data);
         res.json({ success: true, data: data.users[targetUserKey] });
      } else {
         res.status(404).json({ success: false });
      }
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  // API Route to claim social media tasks
  app.post("/api/social-tasks/claim", async (req, res) => {
    try {
      const { email, taskId, reward, title } = req.body;
      if (!email || !taskId || !reward || !title) {
        return res.status(400).json({ success: false, message: 'Missing required parameters' });
      }

      const data: any = await getDB();
      let targetUserKey = email;
      if (data.users && !data.users[targetUserKey]) {
          const exact = Object.keys(data.users).find(k => k.toLowerCase() === String(email).toLowerCase());
          if (exact) targetUserKey = exact;
      }

      if (data.users && data.users[targetUserKey]) {
         const user = data.users[targetUserKey];
         if (!user.completedSocialTasks) {
            user.completedSocialTasks = [];
         }

         if (user.completedSocialTasks.includes(taskId)) {
            return res.status(400).json({ success: false, message: 'Task already completed and claimed' });
         }

         // Update balance & completed status
         user.balance = Number(user.balance || 0) + Number(reward);
         user.completedSocialTasks.push(taskId);

         if (!user.transactions) {
            user.transactions = [];
         }

         const id = Math.random().toString(36).substr(2, 9);
         const trxId = 'SOC-' + Date.now() + Math.floor(Math.random()*1000);

         user.transactions.unshift({
            id,
            trxId,
            type: 'earn',
            amount: Number(reward),
            title: `Social Task: ${title}`,
            date: new Date().toISOString(),
            status: 'confirmed'
         });

         await saveDB(data);
         res.json({ 
           success: true, 
           balance: user.balance, 
           completedSocialTasks: user.completedSocialTasks,
           data: user 
         });
      } else {
         res.status(404).json({ success: false, message: 'User not found' });
      }
    } catch (error) {
      res.status(500).json({ success: false, message: 'Server error' });
    }
  });

  // API Route to fetch social tasks links config
  app.get("/api/social-links", async (req, res) => {
    try {
      const data: any = await getDB();
      const defaultLinks = {
        subscribe_youtube: 'https://youtube.com/',
        join_telegram: 'https://t.me/',
        follow_twitter: 'https://x.com/',
        join_whatsapp: 'https://chat.whatsapp.com/',
        follow_instagram: 'https://instagram.com/',
        share_facebook: 'https://facebook.com/'
      };
      const links = data.socialLinks || defaultLinks;
      res.json({ success: true, data: links });
    } catch (error) {
      res.status(500).json({ success: false, message: 'Server error' });
    }
  });

  // API Route to save social tasks links config (Admin)
  app.post("/api/admin/social-links", async (req, res) => {
    try {
      const { socialLinks } = req.body;
      if (!socialLinks) {
        return res.status(400).json({ success: false, message: 'Missing socialLinks payload' });
      }
      const data: any = await getDB();
      data.socialLinks = {
        ...data.socialLinks,
        ...socialLinks
      };
      await saveDB(data);
      res.json({ success: true, data: data.socialLinks });
    } catch (error) {
      res.status(500).json({ success: false, message: 'Server error' });
    }
  });

  // API Route for Daily Check-In
  app.post("/api/user/checkin", async (req, res) => {
    try {
      const { email } = req.body;
      const data: any = await getDB();
      let targetUserKey = email;
      if (data.users && !data.users[targetUserKey]) {
          const exact = Object.keys(data.users).find(k => k.toLowerCase() === String(email).toLowerCase());
          if (exact) targetUserKey = exact;
      }
      if (data.users && data.users[targetUserKey]) {
         const user = data.users[targetUserKey];
         const now = new Date();
         const todayStr = now.toISOString().split('T')[0];
         
         const lastCheckIn = user.lastCheckInDate || '';
         
         if (lastCheckIn === todayStr) {
             return res.json({ success: false, message: 'You have already checked in today.' });
         }
         
         const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
         const yesterdayStr = yesterday.toISOString().split('T')[0];
         
         let currentStreak = Number(user.checkInStreak || 0);
         if (lastCheckIn === yesterdayStr) {
             currentStreak += 1;
         } else {
             currentStreak = 1;
         }
         
         // Reward based on streak (Day 1: 10, Day 2: 20, Day 3: 35, Day 4: 50, Day 5: 70, Day 6: 100, Day 7+: 150)
         let reward = 10;
         if (currentStreak === 2) reward = 20;
         else if (currentStreak === 3) reward = 35;
         else if (currentStreak === 4) reward = 50;
         else if (currentStreak === 5) reward = 70;
         else if (currentStreak === 6) reward = 100;
         else if (currentStreak >= 7) reward = 150;
         
         user.balance = Number(user.balance || 0) + reward;
         user.lastCheckInDate = todayStr;
         user.checkInStreak = currentStreak;
         user.lastCheckInTime = now.toISOString();
         
         if (!user.transactions) user.transactions = [];
         
         const trxId = 'CHECKIN-' + generateUniqueId();
         user.transactions.unshift({
            id: Math.random().toString(36).substr(2, 9),
            trxId,
            type: 'earn',
            amount: reward,
            title: `Daily Check-In: Day ${currentStreak} Streak`,
            date: now.toISOString(),
            status: 'confirmed'
         });
         
         await saveDB(data);
         res.json({ success: true, reward, checkInStreak: currentStreak, lastCheckInDate: todayStr, balance: user.balance, data: user });
      } else {
         res.status(404).json({ success: false, message: 'User not found' });
      }
    } catch (error) {
       console.error(error);
       res.status(500).json({ success: false, message: 'Internal server error' });
    }
  });

  // API Route for immediate dice/loss deduct
  app.post("/api/user/withdraw", async (req, res) => {
    try {
      const { email, amount, title, id, trxId } = req.body;
      const data: any = await getDB();
      let targetUserKey = email;
      if (data.users && !data.users[targetUserKey]) {
          const exact = Object.keys(data.users).find(k => k.toLowerCase() === String(email).toLowerCase());
          if (exact) targetUserKey = exact;
      }
      if (data.users && data.users[targetUserKey]) {
         data.users[targetUserKey].balance = Number(data.users[targetUserKey].balance || 0) - Number(amount);
         if (!data.users[targetUserKey].transactions) {
           data.users[targetUserKey].transactions = [];
         }
         data.users[targetUserKey].transactions.unshift({
            id,
            trxId,
            type: 'withdraw',
            amount: Number(amount),
            title,
            date: new Date().toISOString(),
            status: 'confirmed'
         });
         await saveDB(data);

         res.json({ success: true, data: data.users[targetUserKey] });
      } else {
         res.status(404).json({ success: false });
      }
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });


  // API Route to block/unblock user
  app.put("/api/admin/users/:email/block", async (req, res) => {
    try {
      const { email } = req.params;
      const { isBlocked } = req.body;
      const data: any = await getDB();
      if (data.users && data.users[email]) {
        data.users[email].isBlocked = isBlocked;
        await saveDB(data);
        res.json({ success: true, message: isBlocked ? "User blocked" : "User unblocked" });
      } else {
        res.status(404).json({ success: false, message: "User not found" });
      }
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  // API Route to get all users for admin
  app.get("/api/admin/users", async (req, res) => {
    try {
      const data: any = await getDB();
      const users = Object.values(data.users || {}).sort((a: any, b: any) => {
        const timeA = a.lastSync ? new Date(a.lastSync).getTime() : 0;
        const timeB = b.lastSync ? new Date(b.lastSync).getTime() : 0;
        return timeB - timeA;
      });
      res.json({ success: true, data: users });
    } catch (error) {
      console.error('Get users error:', error);
      res.status(500).json({ success: false });
    }
  });


  // API Route to update a withdrawal status
  app.put("/api/admin/withdrawals/:id/status", async (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body;
      const data: any = await getDB();
      
      let updated = false;
      let wEmail = '';
      let wAmount = 0;
      let wMethod = '';
      let oldStatus = '';
      let userName = '';
      let trxId = '';

      if (data.withdrawals) {
        data.withdrawals = data.withdrawals.map((w: any) => {
          if (w.id && String(w.id) === String(id)) {
            oldStatus = w.status;
            w.status = status;
            updated = true;
            wEmail = w.userEmail;
            wAmount = w.amount;
            wMethod = w.method;
            userName = w.userName || '';
            trxId = w.trxId || '';
          }
          return w;
        });
      }
      
      let targetUserKey = wEmail;
      if (wEmail && data.users && !data.users[targetUserKey]) {
          const exact = Object.keys(data.users).find(k => k.toLowerCase() === String(wEmail).toLowerCase());
          if (exact) targetUserKey = exact;
      }

      if (updated && targetUserKey && data.users && data.users[targetUserKey]) {
        const user = data.users[targetUserKey];
        if (user.transactions) {
          const txIndex = user.transactions.findIndex((t: any) => t.id && String(t.id) === String(id));
          if (txIndex >= 0) user.transactions[txIndex].status = status;
        }

        if (oldStatus === 'pending' && status === 'rejected') {
           if (!user.cryptoBalances) user.cryptoBalances = {};
           const isZhcWithdraw = wMethod.toLowerCase().includes('zahira') || wMethod.toLowerCase().includes('zhc') || wMethod.toLowerCase().includes('zhr');
            if (isZhcWithdraw) {
               user.balance = Number(user.balance || 0) + Number(wAmount);
               user.cryptoBalances['Zahiracoin'] = Number(user.cryptoBalances['Zahiracoin'] || 0) + Number(wAmount);
            }
            user.cryptoBalances[wMethod] = Number(user.cryptoBalances[wMethod] || 0) + Number(wAmount);
        } else if (oldStatus === 'rejected' && status === 'pending') {
           if (!user.cryptoBalances) user.cryptoBalances = {};
           const isZhcWithdraw = wMethod.toLowerCase().includes('zahira') || wMethod.toLowerCase().includes('zhc') || wMethod.toLowerCase().includes('zhr');
            if (isZhcWithdraw) {
               user.balance = Number(user.balance || 0) - Number(wAmount);
               user.cryptoBalances['Zahiracoin'] = Number(user.cryptoBalances['Zahiracoin'] || 0) - Number(wAmount);
            }
            user.cryptoBalances[wMethod] = Number(user.cryptoBalances[wMethod] || 0) - Number(wAmount);
        }
      }

      if (updated) {
        await saveDB(data);

        if (wEmail) {
          const subject = `Withdrawal Request ${status.charAt(0).toUpperCase() + status.slice(1)} - RewardPlay`;
          const htmlContent = `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #f8fafc;">
              <h2 style="color: ${status === 'approved' || status === 'completed' ? '#059669' : '#dc2626'}; text-transform: capitalize; margin-bottom: 20px;">Withdrawal Request ${status}</h2>
              <p>Hello <strong>${userName || 'User'}</strong>,</p>
              <p>Your withdrawal request has been <strong>${status}</strong> by the administrator.</p>
              
              <div style="background-color: #ffffff; padding: 15px; border-radius: 8px; border: 1px solid #e2e8f0; margin: 20px 0;">
                <h3 style="margin-top: 0; color: #1e293b; font-size: 16px;">Transaction Details:</h3>
                <table style="width: 100%; border-collapse: collapse;">
                  <tr>
                    <td style="padding: 6px 0; color: #64748b; font-weight: 500; width: 40%;">Transaction ID:</td>
                    <td style="padding: 6px 0; color: #0f172a; font-weight: bold; font-family: monospace;">${trxId || id}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #64748b; font-weight: 500;">Amount:</td>
                    <td style="padding: 6px 0; color: #0f172a; font-weight: bold;">${wAmount}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #64748b; font-weight: 500;">Method:</td>
                    <td style="padding: 6px 0; color: #0f172a; font-weight: bold; text-transform: capitalize;">${wMethod}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #64748b; font-weight: 500;">Status:</td>
                    <td style="padding: 6px 0; color: ${status === 'approved' || status === 'completed' ? '#059669' : '#dc2626'}; font-weight: bold; text-transform: uppercase;">${status}</td>
                  </tr>
                </table>
              </div>
              
              <p style="color: #64748b; font-size: 14px;">If you have any questions or require further assistance, please contact our Live Support inside the App.</p>
              <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
              <p style="font-size: 12px; color: #94a3b8; text-align: center;">This is an automated email notification. Please do not reply directly to this message.</p>
            </div>
          `;
          sendEmailNotification(wEmail, subject, htmlContent).catch(err => {
            console.error('Failed to trigger async email:', err);
          });
        }

        // Add In-App Notification
        if (targetUserKey && data.users[targetUserKey]) {
            const user = data.users[targetUserKey];
            if (!user.notifications) user.notifications = {};
            const notifId = generateUniqueId();
            user.notifications[notifId] = {
                id: notifId,
                title: `Withdrawal ${status.charAt(0).toUpperCase() + status.slice(1)}`,
                message: `Your withdrawal of ${wAmount} ${wMethod} has been ${status}. Transaction ID: ${trxId || id}`,
                date: new Date().toISOString(),
                read: false
            };
        }

        res.json({ success: true, message: "Status updated" });
      } else {
        res.status(404).json({ success: false, message: "Withdrawal not found" });
      }
    } catch (error) {
      console.error('Update status error:', error);
      res.status(500).json({ success: false, message: "Failed to update status." });
    }
  });

  // API Route to fetch withdrawals for a specific user
  app.get("/api/withdrawals", async (req, res) => {
    try {
      const { email } = req.query;
      const data: any = await getDB();
      const withdrawals = (data.withdrawals || []).filter((w: any) => w.userEmail === email);
      res.json({ success: true, data: withdrawals });
    } catch (error) {
      console.error('Database fetch error:', error);
      res.status(500).json({ success: false, message: "Failed to fetch data." });
    }
  });

  // API Route to fetch all deposits for admin
  app.get("/api/admin/deposits", async (req, res) => {
    try {
      const data: any = await getDB();
      const deposits = (data.deposits || [])
        .filter((d: any) => !d.adminHidden)
        .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      res.json({ success: true, data: deposits });
    } catch (error) {
      console.error('Database fetch error:', error);
      res.status(500).json({ success: false, message: "Failed to fetch data." });
    }
  });

  // API Route to update a deposit status
  app.put("/api/admin/deposits/:id/status", async (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body;
      const data: any = await getDB();
      
      let updated = false;
      let depositUserEmail = '';
      let depositAmount = 0;
      let depositMethod = '';
      let oldStatus = '';
      let userName = '';
      let trxId = '';

      if (data.deposits) {
        data.deposits = data.deposits.map((d: any) => {
          if (d.id && String(d.id) === String(id)) {
            oldStatus = d.status;
            d.status = status;
            updated = true;
            depositUserEmail = d.userEmail;
            depositAmount = d.amount;
            depositMethod = d.method;
            userName = d.userName || '';
            trxId = d.trxId || '';
          }
          return d;
        });
      }
      
      let targetUserKey = depositUserEmail;
      if (depositUserEmail && data.users && !data.users[targetUserKey]) {
          const exact = Object.keys(data.users).find(k => k.toLowerCase() === String(depositUserEmail).toLowerCase());
          if (exact) targetUserKey = exact;
      }
      
      if (updated && targetUserKey && data.users && data.users[targetUserKey]) {
        // Find transaction
        const user = data.users[targetUserKey];
        if (user.transactions) {
          const txIndex = user.transactions.findIndex((t: any) => t.id && String(t.id) === String(id));
          if (txIndex >= 0) {
            user.transactions[txIndex].status = status;
          }
        }
        
        if (oldStatus === 'pending' && status === 'confirmed') {
          if (!user.cryptoBalances) user.cryptoBalances = {};
          const isZhcDeposit = depositMethod.toLowerCase().includes('zahira') || depositMethod.toLowerCase().includes('zhc') || depositMethod.toLowerCase().includes('zhr');
          if (isZhcDeposit) {
            user.balance = Number(user.balance || 0) + Number(depositAmount);
            user.cryptoBalances['Zahiracoin'] = Number(user.cryptoBalances['Zahiracoin'] || 0) + Number(depositAmount);
          }
          user.cryptoBalances[depositMethod] = Number(user.cryptoBalances[depositMethod] || 0) + Number(depositAmount);
        } else if (oldStatus === 'confirmed' && status === 'pending') {
          if (!user.cryptoBalances) user.cryptoBalances = {};
          const isZhcDeposit = depositMethod.toLowerCase().includes('zahira') || depositMethod.toLowerCase().includes('zhc') || depositMethod.toLowerCase().includes('zhr');
          if (isZhcDeposit) {
            user.balance = Number(user.balance || 0) - Number(depositAmount);
            user.cryptoBalances['Zahiracoin'] = Number(user.cryptoBalances['Zahiracoin'] || 0) - Number(depositAmount);
          }
          user.cryptoBalances[depositMethod] = Number(user.cryptoBalances[depositMethod] || 0) - Number(depositAmount);
        }
      }
      
      if (updated) {
        await saveDB(data);

        if (depositUserEmail) {
          const subject = `Deposit Request ${status.charAt(0).toUpperCase() + status.slice(1)} - RewardPlay`;
          const htmlContent = `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #f8fafc;">
              <h2 style="color: ${status === 'confirmed' || status === 'approved' ? '#059669' : '#dc2626'}; text-transform: capitalize; margin-bottom: 20px;">Deposit Request ${status}</h2>
              <p>Hello <strong>${userName || 'User'}</strong>,</p>
              <p>Your deposit request has been <strong>${status}</strong> by the administrator.</p>
              
              <div style="background-color: #ffffff; padding: 15px; border-radius: 8px; border: 1px solid #e2e8f0; margin: 20px 0;">
                <h3 style="margin-top: 0; color: #1e293b; font-size: 16px;">Transaction Details:</h3>
                <table style="width: 100%; border-collapse: collapse;">
                  <tr>
                    <td style="padding: 6px 0; color: #64748b; font-weight: 500; width: 40%;">Transaction ID:</td>
                    <td style="padding: 6px 0; color: #0f172a; font-weight: bold; font-family: monospace;">${trxId || id}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #64748b; font-weight: 500;">Amount:</td>
                    <td style="padding: 6px 0; color: #0f172a; font-weight: bold;">${depositAmount}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #64748b; font-weight: 500;">Method:</td>
                    <td style="padding: 6px 0; color: #0f172a; font-weight: bold; text-transform: capitalize;">${depositMethod}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #64748b; font-weight: 500;">Status:</td>
                    <td style="padding: 6px 0; color: ${status === 'confirmed' || status === 'approved' ? '#059669' : '#dc2626'}; font-weight: bold; text-transform: uppercase;">${status}</td>
                  </tr>
                </table>
              </div>
              
              <p style="color: #64748b; font-size: 14px;">If you have any questions or require further assistance, please contact our Live Support inside the App.</p>
              <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
              <p style="font-size: 12px; color: #94a3b8; text-align: center;">This is an automated email notification. Please do not reply directly to this message.</p>
            </div>
          `;
          sendEmailNotification(depositUserEmail, subject, htmlContent).catch(err => {
            console.error('Failed to trigger async email:', err);
          });
        }

        // Add In-App Notification
        if (targetUserKey && data.users[targetUserKey]) {
            const user = data.users[targetUserKey];
            if (!user.notifications) user.notifications = {};
            const notifId = generateUniqueId();
            user.notifications[notifId] = {
                id: notifId,
                title: `Deposit ${status.charAt(0).toUpperCase() + status.slice(1)}`,
                message: `Your deposit of ${depositAmount} ${depositMethod} has been ${status}. Transaction ID: ${trxId || id}`,
                date: new Date().toISOString(),
                read: false
            };
        }

        res.json({ success: true, message: "Status updated" });
      } else {
        res.status(404).json({ success: false, message: "Deposit not found" });
      }
    } catch (error) {
      console.error('Update status error:', error);
      res.status(500).json({ success: false, message: "Failed to update status." });
    }
  });

  // API Route to fetch deposits for a specific user
  app.get("/api/deposits", async (req, res) => {
    try {
      const { email } = req.query;
      const data: any = await getDB();
      const deposits = (data.deposits || []).filter((d: any) => d.userEmail === email);
      res.json({ success: true, data: deposits });
    } catch (error) {
      console.error('Database fetch error:', error);
      res.status(500).json({ success: false, message: "Failed to fetch data." });
    }
  });

  // API Route for sending deposit
  app.post("/api/deposit", async (req, res) => {
    try {
      const { amount, method, trxId, senderAccount, userName, userEmail } = req.body;
      
      const data: any = await getDB();
      const cleanTrxId = String(trxId || '').trim();
      const cleanMethod = String(method || 'MATIC').trim();
      const isZhc = cleanMethod.toLowerCase().includes('zahira') || cleanMethod.toLowerCase().includes('zhc') || cleanMethod.toLowerCase().includes('zhr');

      // Prevent duplicate transaction hash reuse
      if (cleanTrxId) {
         const isDuplicate = (data.deposits || []).some((d: any) => 
            d.trxId && 
            d.trxId.trim().toLowerCase() === cleanTrxId.toLowerCase() && 
            d.status === 'confirmed'
         );
         if (isDuplicate) {
            return res.status(400).json({ success: false, message: "This transaction hash has already been used and approved." });
         }
      }

      let finalAmount = Number(amount || 0);
      let autoApproved = false;
      let autoApprovedMsg = "";
      const config = data.cryptoWithdrawConfig || {};

      if (cleanTrxId) {
         const wallets = data.adminWallets || [];
         const matchedWallet = wallets.find((w: any) => 
            w.id === cleanMethod || 
            w.name === cleanMethod || 
            (w.id && String(w.id).toLowerCase() === cleanMethod.toLowerCase()) ||
            (w.name && String(w.name).toLowerCase() === cleanMethod.toLowerCase())
         );

         let derivedAddress = "";
         if (config.privateKey) {
            try {
               const { ethers } = await import("ethers");
               const wallet = new ethers.Wallet(config.privateKey.trim());
               derivedAddress = wallet.address;
            } catch (e) {
               // ignore
            }
         }

         const expectedRecipient = (derivedAddress || (matchedWallet ? matchedWallet.address : "") || "").trim();
         if (!expectedRecipient) {
            return res.status(400).json({ success: false, message: "Receiving wallet address has not been configured in the system." });
         }

         
         let depTokenAddress = "";
         let depDecimals = 18;

         if (isZhc) {
            depTokenAddress = String(config.zhcDepositTokenAddress || '').trim();
            depDecimals = Number(config.zhcDepositDecimals || 18);
         } else if (cleanMethod.toLowerCase().includes("usdc") || cleanMethod === "USDC") {
            depTokenAddress = String(config.usdcDepositTokenAddress || config.depositTokenAddress || config.tokenAddress || '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359').trim();
            depDecimals = Number(config.usdcDepositDecimals || config.depositDecimals || config.decimals || 6);
         } else {
            depTokenAddress = String(config.usdtDepositTokenAddress || config.depositTokenAddress || config.tokenAddress || '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359').trim();
            depDecimals = Number(config.usdtDepositDecimals || config.depositDecimals || config.decimals || 6);
         }

         if (!depTokenAddress && isZhc) {
            return res.status(400).json({ success: false, message: `Deposit contract address for ${cleanMethod} has not been configured in the admin panel.` });
         }

         const rpcUrl = String(config.rpcUrl || "https://polygon-rpc.com").trim();

         // If user didn't specify amount, we find it from blockchain
         const valResult = await verifyBlockchainDeposit(
            cleanTrxId,
            expectedRecipient,
            finalAmount > 0 ? finalAmount : null,
            depTokenAddress,
            depDecimals,
            rpcUrl
         );

         if (!valResult.success) {
            return res.status(400).json({ success: false, message: "On-chain verification failed: " + valResult.message });
         }

         // Update to the actual blockchain amount
         finalAmount = valResult.amount || finalAmount;

         autoApproved = true;
         autoApprovedMsg = " (Auto-verified and approved instantly!)";
      } else {
         return res.status(400).json({ success: false, message: "A valid Transaction Hash (TxID) is required to process deposits." });
      }

      const newDeposit = {
        id: req.body.id || generateUniqueId(),
        userName: userName || 'Unknown',
        userEmail: userEmail || 'Unknown',
        amount: finalAmount,
        method: cleanMethod,
        trxId: cleanTrxId,
        senderAccount: senderAccount || '',
        status: autoApproved ? 'confirmed' : 'pending',
        createdAt: new Date().toISOString()
      };
      
      let targetUserKey = userEmail;
      if (userEmail && data.users && !data.users[targetUserKey]) {
          const exact = Object.keys(data.users).find(k => k.toLowerCase() === String(userEmail).toLowerCase());
          if (exact) targetUserKey = exact;
      }

      if (autoApproved && data.users && data.users[targetUserKey]) {
         const user = data.users[targetUserKey];
         if (!user.cryptoBalances) user.cryptoBalances = {};
         user.cryptoBalances[cleanMethod] = Number(user.cryptoBalances[cleanMethod] || 0) + Number(finalAmount);
         
         if (isZhc) {
            user.balance = Number(user.balance || 0) + Number(finalAmount);
            user.cryptoBalances['Zahiracoin'] = Number(user.cryptoBalances['Zahiracoin'] || 0) + Number(finalAmount);
         }

         // Add notification for auto-approved deposit
         if (!user.notifications) user.notifications = {};
         const notifId = generateUniqueId();
         user.notifications[notifId] = {
             id: notifId,
             title: 'Deposit Confirmed',
             message: `Your deposit of ${finalAmount} ${cleanMethod} has been automatically verified and credited to your account!`,
             date: new Date().toISOString(),
             read: false
         };
      }

      if (!data.deposits) data.deposits = [];
      data.deposits.push(newDeposit);

      if (data.users && data.users[targetUserKey]) {
        if (!data.users[targetUserKey].transactions) data.users[targetUserKey].transactions = [];
        data.users[targetUserKey].transactions.unshift({
          id: newDeposit.id,
          trxId: newDeposit.trxId,
          type: 'deposit',
          coinName: newDeposit.method,
          amount: finalAmount,
          title: `Deposit via ${cleanMethod}`,
          date: newDeposit.createdAt,
          status: autoApproved ? 'confirmed' : 'pending'
        });
      }

      await saveDB(data);

      if (userEmail) {
        // Trigger automatic email notifications asynchronously
        const displayMethod = cleanMethod === 'ZHC' ? 'ZHR' : cleanMethod === 'ZHC Wallet' ? 'ZHR Wallet' : cleanMethod;
        const userSubject = autoApproved 
          ? `Deposit Confirmed & Balance Credited - RewardPlay`
          : `Deposit Request Received & Pending Review - RewardPlay`;

        const userHtml = `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #f8fafc;">
            <h2 style="color: ${autoApproved ? '#059669' : '#3b82f6'}; margin-bottom: 20px;">
              ${autoApproved ? 'Deposit Approved and Verified!' : 'Deposit Submission Received'}
            </h2>
            <p>Hello <strong>${userName || 'User'}</strong>,</p>
            <p>
              ${autoApproved 
                ? `Your deposit of <strong>${finalAmount} ${displayMethod}</strong> has been successfully verified on the blockchain and credited to your balance!`
                : `We have received your deposit request of <strong>${finalAmount} ${displayMethod}</strong>. It is currently under verification.`}
            </p>
            
            <div style="background-color: #ffffff; padding: 15px; border-radius: 8px; border: 1px solid #e2e8f0; margin: 20px 0;">
              <h3 style="margin-top: 0; color: #1e293b; font-size: 16px;">Deposit Details:</h3>
              <table style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td style="padding: 6px 0; color: #64748b; font-weight: 500; width: 40%;">Transaction Hash:</td>
                  <td style="padding: 6px 0; color: #0f172a; font-weight: bold; font-family: monospace; word-break: break-all;">${cleanTrxId}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #64748b; font-weight: 500;">Amount:</td>
                  <td style="padding: 6px 0; color: #0f172a; font-weight: bold;">${finalAmount} ${displayMethod}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #64748b; font-weight: 500;">Method:</td>
                  <td style="padding: 6px 0; color: #0f172a; font-weight: bold; text-transform: capitalize;">${displayMethod}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #64748b; font-weight: 500;">Status:</td>
                  <td style="padding: 6px 0; color: ${autoApproved ? '#059669' : '#eab308'}; font-weight: bold; text-transform: uppercase;">
                    ${autoApproved ? 'CONFIRMED' : 'PENDING AUDIT'}
                  </td>
                </tr>
              </table>
            </div>
            
            <p style="color: #64748b; font-size: 14px;">If you have any questions, please contact our support.</p>
            <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
            <p style="font-size: 12px; color: #94a3b8; text-align: center;">This is an automated email notification. Please do not reply directly to this message.</p>
          </div>
        `;

        sendEmailNotification(userEmail, userSubject, userHtml).catch(err => {
          console.error('Failed to send deposit email to user:', err);
        });

        // Notify Admin "im2226677@gmail.com"
        const adminSubject = `New Deposit - ${finalAmount} ${displayMethod} by ${userName || userEmail}`;
        const adminHtml = `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #f8fafc;">
            <h2 style="color: #4f46e5; margin-bottom: 20px;">New Deposit Logged</h2>
            <p>A user has registered a deposit action which is ${autoApproved ? 'auto-approved by blockchain' : 'awaiting manual approval'}:</p>
            
            <div style="background-color: #ffffff; padding: 15px; border-radius: 8px; border: 1px solid #e2e8f0; margin: 20px 0;">
              <table style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td style="padding: 6px 0; color: #64748b; font-size: 14px; width: 40%;">User Name:</td>
                  <td style="padding: 6px 0; color: #0f172a; font-weight: bold;">${userName || 'Unknown'}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #64748b; font-size: 14px;">User Email:</td>
                  <td style="padding: 6px 0; color: #0f172a; font-weight: bold;">${userEmail}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #64748b; font-size: 14px;">Amount:</td>
                  <td style="padding: 6px 0; color: #0f172a; font-weight: bold;">${finalAmount} ${displayMethod}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #64748b; font-size: 14px;">Method:</td>
                  <td style="padding: 6px 0; color: #0f172a; font-weight: bold; text-transform: capitalize;">${displayMethod}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #64748b; font-size: 14px;">Tx Hash:</td>
                  <td style="padding: 6px 0; color: #0f172a; font-family: monospace; word-break: break-all;">${cleanTrxId}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #64748b; font-size: 14px;">Status:</td>
                  <td style="padding: 6px 0; color: ${autoApproved ? '#059669' : '#eab308'}; font-weight: bold;">
                    ${autoApproved ? 'CONFIRMED (Auto-Approved)' : 'PENDING REVIEW'}
                  </td>
                </tr>
              </table>
            </div>
          </div>
        `;

        sendEmailNotification("im2226677@gmail.com", adminSubject, adminHtml).catch(err => {
          console.error('Failed to send deposit email to admin:', err);
        });
      }

      res.json({ success: true, message: `Deposit of ${finalAmount} ${cleanMethod} verified on Polygon successfully!` + autoApprovedMsg, amount: finalAmount });
    } catch (error) {
      console.error('Deposit save error:', error);
      res.status(500).json({ success: false, message: "Failed to verify and save deposit." });
    }
  });

  // API Route for sending notification email AND storing in database
  app.post("/api/withdraw", async (req, res) => {
    try {
      const { amount, method, accountName, accountNumber, cryptoAddress, userName, userEmail, trxId } = req.body;
      
      const WITHDRAW_FEE = 2;
      const normMethod = String(method || '').toLowerCase();
      const isZHC = normMethod === 'zahiracoin' || normMethod === 'zhc' || normMethod === 'zhr' || normMethod.includes('zahira') || normMethod.includes('zhc') || normMethod.includes('zhr');
      const isUSDC = normMethod.includes('usdc') || normMethod.includes('usd coin');
      const isUSDT = normMethod.includes('usdt') || normMethod.includes('tether');
      const MIN_WITHDRAW = (isUSDC || isUSDT) ? 5 : 0;

      if (Number(amount) < MIN_WITHDRAW) {
        return res.status(400).json({ success: false, message: `Minimum withdrawal is ${MIN_WITHDRAW} ${method}.` });
      }

      const data: any = await getDB();

      let targetUserKey = userEmail;
      if (userEmail && data.users && !data.users[targetUserKey]) {
          const exact = Object.keys(data.users).find(k => k.toLowerCase() === String(userEmail).toLowerCase());
          if (exact) targetUserKey = exact;
      }

      const user = data.users[targetUserKey];
      if (!user) return res.status(404).json({ success: false, message: 'User not found' });

      let cleanMethod = method;
      if (isZHC) {
         cleanMethod = 'Zahiracoin';
      } else if (isUSDC) {
         cleanMethod = 'USDC';
      } else if (isUSDT) {
         cleanMethod = 'USDT';
      }

      let netAmount = Number(amount);

      if (isZHC) {
          // Fee from USDC/USDT balance, full ZHC coin withdrawn
          if (!user.cryptoBalances) user.cryptoBalances = {};
          const usdcBal = user.cryptoBalances['USDC'] || user.cryptoBalances['USDT'] || 0;
          if (usdcBal < WITHDRAW_FEE) {
              return res.status(400).json({ success: false, message: `Insufficient USDC balance for withdrawal fee (${WITHDRAW_FEE} USDC required).` });
          }
          const zhcBal = user.balance || 0;
          if (Number(amount) > zhcBal) {
              return res.status(400).json({ success: false, message: `Insufficient Zahiracoin (ZHR) balance.` });
          }
          user.balance = Number(user.balance) - Number(amount);
          user.cryptoBalances['Zahiracoin'] = Number(user.cryptoBalances['Zahiracoin'] || 0) - Number(amount);
          if (user.cryptoBalances['USDC'] !== undefined) {
              user.cryptoBalances['USDC'] = Number(user.cryptoBalances['USDC']) - WITHDRAW_FEE;
          } else {
              user.cryptoBalances['USDT'] = Number(usdcBal) - WITHDRAW_FEE;
          }
          netAmount = Number(amount); // Full amount received
      } else {
          // Standard: Fee from the asset itself (like USDC)
          const currentBal = (user.cryptoBalances && user.cryptoBalances[cleanMethod]) || 0;
          if (Number(amount) > currentBal) {
            return res.status(400).json({ success: false, message: `Insufficient ${cleanMethod} balance.` });
          }
          netAmount = Number(amount) - WITHDRAW_FEE;
          if (netAmount <= 0) {
            return res.status(400).json({ success: false, message: `Amount too small to cover fee of ${WITHDRAW_FEE} ${cleanMethod}.` });
          }
          if (!user.cryptoBalances) user.cryptoBalances = {};
          user.cryptoBalances[cleanMethod] = Number(user.cryptoBalances[cleanMethod]) - Number(amount);
      }

      const newWithdrawal = {
        id: req.body.id || generateUniqueId(),
        trxId: trxId || 'WTH-' + generateUniqueId(),
        userName: userName || 'Unknown',
        userEmail: userEmail || 'Unknown',
        amount: Number(amount),
        fee: WITHDRAW_FEE,
        netAmount: netAmount,
        method: cleanMethod,
        accountName: accountName || '',
        accountNumber: accountNumber || '',
        cryptoAddress: cryptoAddress || '',
        status: 'pending',
        createdAt: new Date().toISOString()
      };
      
      if (!data.withdrawals) data.withdrawals = [];
      data.withdrawals.push(newWithdrawal);

      if (user) {
         if (!user.transactions) user.transactions = [];
         user.transactions.unshift({
            id: newWithdrawal.id,
            trxId: newWithdrawal.trxId,
            type: 'withdraw',
            coinName: cleanMethod,
            amount: newWithdrawal.netAmount,
            title: isZHC ? `Withdraw ${cleanMethod} (Fee paid from USDC)` : `Withdraw via ${cleanMethod} (Fee: ${WITHDRAW_FEE})`,
            date: newWithdrawal.createdAt,
            status: 'pending'
         });
      }

      // Credit fee to admin wallet (USDC/USDT wallet)
      if (data.adminWallets) {
          const usdtWallet = data.adminWallets.find((w: any) => w.id === 'USDC' || w.name === 'USDC' || w.id === 'USDT' || w.name === 'USDT');
          if (usdtWallet) {
              usdtWallet.balance = (usdtWallet.balance || 0) + WITHDRAW_FEE;
          }
      }

      let autoPayoutMessage = "";
      const isAutoCrypto = (cleanMethod === 'crypto' || cleanMethod === 'Zahiracoin' || cleanMethod === 'USDC' || cleanMethod === 'USDT' || String(cleanMethod).toLowerCase().includes('zahira') || String(cleanMethod).toLowerCase().includes('usdc') || String(cleanMethod).toLowerCase().includes('usdt'));
      if (isAutoCrypto && data.cryptoWithdrawConfig && data.cryptoWithdrawConfig.enabled) {
         try {
            const payoutResult = await triggerBlockchainPayout(newWithdrawal.id, data);
            if (payoutResult.success) {
               autoPayoutMessage = " (Auto-transfer completed! Hash: " + payoutResult.txHash + ")";
            } else {
               autoPayoutMessage = " (Instant auto-pay failed: " + payoutResult.message + ")";
               newWithdrawal.status = 'pending';
               if (user && user.transactions) {
                  const txIdx = user.transactions.findIndex((t: any) => String(t.id) === String(newWithdrawal.id));
                  if (txIdx >= 0) {
                     user.transactions[txIdx].status = 'pending';
                  }
               }
            }
         } catch (err: any) {
            autoPayoutMessage = " (Instant auto-pay error: " + (err.message || String(err)) + ")";
            newWithdrawal.status = 'pending';
            if (user && user.transactions) {
               const txIdx = user.transactions.findIndex((t: any) => String(t.id) === String(newWithdrawal.id));
               if (txIdx >= 0) {
                  user.transactions[txIdx].status = 'pending';
               }
            }
         }
      }

      await saveDB(data);

      const displayMethod = method === 'ZHC' ? 'ZHR' : method === 'ZHC Wallet' ? 'ZHR Wallet' : method;

      // 1. Send automatic email notification to Admin im2226677@gmail.com
      let adminEmailHtml = `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #f8fafc;">
          <h2 style="color: #4f46e5; margin-bottom: 20px;">New Withdrawal Request Submitted</h2>
          <p>A new withdrawal request has been received on RewardPlay.</p>
          
          <div style="background-color: #ffffff; padding: 15px; border-radius: 8px; border: 1px solid #e2e8f0; margin: 20px 0;">
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td style="padding: 6px 0; color: #64748b; font-size: 14px; width: 40%;">User:</td>
                <td style="padding: 6px 0; color: #0f172a; font-weight: bold;">${userName || 'Unknown'}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #64748b; font-size: 14px;">Email:</td>
                <td style="padding: 6px 0; color: #0f172a; font-weight: bold;">${userEmail || 'Not provided'}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #64748b; font-size: 14px;">Amount:</td>
                <td style="padding: 6px 0; color: #0f172a; font-weight: bold;">${amount} Coins</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #64748b; font-size: 14px;">Method:</td>
                <td style="padding: 6px 0; color: #0f172a; font-weight: bold; text-transform: capitalize;">${displayMethod}</td>
              </tr>
              ${method !== 'crypto' ? `
              <tr>
                <td style="padding: 6px 0; color: #64748b; font-size: 14px;">Account Title:</td>
                <td style="padding: 6px 0; color: #0f172a; font-weight: bold;">${accountName}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #64748b; font-size: 14px;">Account Number:</td>
                <td style="padding: 6px 0; color: #0f172a; font-family: monospace;">${accountNumber}</td>
              </tr>
              ` : `
              <tr>
                <td style="padding: 6px 0; color: #64748b; font-size: 14px;">Wallet Address:</td>
                <td style="padding: 6px 0; color: #0f172a; font-family: monospace; word-break: break-all;">${cryptoAddress}</td>
              </tr>
              `}
              <tr>
                <td style="padding: 6px 0; color: #64748b; font-size: 14px;">Net Amount:</td>
                <td style="padding: 6px 0; color: #059669; font-weight: bold;">${netAmount}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #64748b; font-size: 14px;">Auto pay state:</td>
                <td style="padding: 6px 0; color: #475569; font-weight: bold;">${autoPayoutMessage || 'Manual action required'}</td>
              </tr>
            </table>
          </div>
        </div>
      `;

      sendEmailNotification("im2226677@gmail.com", `Withdrawal Request - ${amount} Coins`, adminEmailHtml, userEmail).catch(err => {
         console.error('Failed to send withdrawal notification email to admin:', err);
      });

      // 2. Send automatic email notification to User
      if (userEmail) {
         const userWithdrawalSubject = `Withdrawal Request Received - RewardPlay`;
         const userWithdrawalHtml = `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #f8fafc;">
              <h2 style="color: #3b82f6; margin-bottom: 20px;">Withdrawal Request Submitted</h2>
              <p>Hello <strong>${userName || 'User'}</strong>,</p>
              <p>Your request to withdraw <strong>${amount} ${displayMethod}</strong> has been logged successfully and is currently pending review.</p>
              
              <div style="background-color: #ffffff; padding: 15px; border-radius: 8px; border: 1px solid #e2e8f0; margin: 20px 0;">
                <h3 style="margin-top: 0; color: #1e293b; font-size: 16px;">Withdrawal Details:</h3>
                <table style="width: 100%; border-collapse: collapse;">
                  <tr>
                    <td style="padding: 6px 0; color: #64748b; font-weight: 500; width: 40%;">Transaction ID:</td>
                    <td style="padding: 6px 0; color: #0f172a; font-weight: bold; font-family: monospace;">${newWithdrawal.trxId}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #64748b; font-weight: 500;">Amount:</td>
                    <td style="padding: 6px 0; color: #0f172a; font-weight: bold;">${amount} ${displayMethod}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #64748b; font-weight: 500;">Fee:</td>
                    <td style="padding: 6px 0; color: #0f172a; font-weight: bold;">${WITHDRAW_FEE} ${isZHC ? 'USDT' : displayMethod}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #64748b; font-weight: 500;">Net Amount:</td>
                    <td style="padding: 6px 0; color: #0f172a; font-weight: bold;">${netAmount} ${displayMethod}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #64748b; font-weight: 500;">Method:</td>
                    <td style="padding: 6px 0; color: #0f172a; font-weight: bold; text-transform: capitalize;">${displayMethod}</td>
                  </tr>
                  ${method !== 'crypto' ? `
                  <tr>
                    <td style="padding: 6px 0; color: #64748b; font-weight: 500;">Account Title:</td>
                    <td style="padding: 6px 0; color: #0f172a; font-weight: bold;">${accountName}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #64748b; font-weight: 500;">Account Number:</td>
                    <td style="padding: 6px 0; color: #0f172a; font-family: monospace;">${accountNumber}</td>
                  </tr>
                  ` : `
                  <tr>
                    <td style="padding: 6px 0; color: #64748b; font-weight: 500;">Receiver Address:</td>
                    <td style="padding: 6px 0; color: #0f172a; font-family: monospace; word-break: break-all;">${cryptoAddress}</td>
                  </tr>
                  `}
                  <tr>
                    <td style="padding: 6px 0; color: #64748b; font-weight: 500;">Status:</td>
                    <td style="padding: 6px 0; color: #eab308; font-weight: bold; text-transform: uppercase;">AWAITING AUDIT</td>
                  </tr>
                </table>
              </div>
              
              <p style="color: #64748b; font-size: 14px;">Once reviewed and processed by our financial administration team, the net withdrawal amount will be sent. This usually takes between 1-24 hours.</p>
              <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
              <p style="font-size: 12px; color: #94a3b8; text-align: center;">This is an automated email notification from RewardPlay. Please do not reply directly to this message.</p>
            </div>
         `;
         sendEmailNotification(userEmail, userWithdrawalSubject, userWithdrawalHtml).catch(err => {
            console.error('Failed to send withdrawal receipt email to user:', err);
         });
      }

      res.json({ success: true, message: "Withdrawal request saved." + autoPayoutMessage });
    } catch (error) {
      console.error('Withdraw save error:', error);
      res.status(500).json({ success: false, message: "Failed to save withdrawal request." });
    }
  });

  // Fallback for missing API routes to prevent HTML error responses
  // --- MINIGAMES API ---
  app.post("/api/games/spin", async (req, res) => {
    try {
      const { email } = req.body;
      const data: any = await getDB();
      if (!data.users || !data.users[email]) return res.json({ success: false, message: 'User not found' });
      if (data.users[email].balance < 10) return res.json({ success: false, message: 'Insufficient balance' });

      // Deduct bet
      data.users[email].balance -= 10;
      
      const prizes = [0, 5, 10, 20, 50, 100];
      const probs = [0.4, 0.3, 0.15, 0.1, 0.04, 0.01]; // Expected value = 0+1.5+1.5+2+2+1 = 8 (house edge 20%)
      
      let rand = Math.random();
      let winIndex = 0;
      for (let i = 0; i < probs.length; i++) {
         if (rand < probs[i]) { winIndex = i; break; }
         rand -= probs[i];
      }
      const prize = prizes[winIndex];

      if (prize > 0) {
        data.users[email].balance += prize;
      }
      
      if (!data.users[email].transactions) data.users[email].transactions = [];
      data.users[email].transactions.unshift({
         id: Math.random().toString(36).substr(2, 9), trxId: 'SPIN-'+generateUniqueId(),
         type: prize > 10 ? 'earn' : 'withdraw', amount: prize > 0 ? prize : 10,
         title: prize > 0 ? `Spin Win (${prize} coins)` : 'Spin Loss', date: new Date().toISOString(), status: 'confirmed'
      });

      await saveDB(data);
      res.json({ success: true, prize });
    } catch(e) {
      console.error(e);
      res.json({ success: false, message: 'Server error' });
    }
  });

  app.post("/api/games/coinflip", async (req, res) => {
    try {
      const { email, betSide } = req.body; // 'heads' or 'tails'
      const data: any = await getDB();
      if (!data.users || !data.users[email]) return res.json({ success: false, message: 'User not found' });
      if (data.users[email].balance < 10) return res.json({ success: false, message: 'Insufficient balance' });

      // Deduct bet
      data.users[email].balance -= 10;
      
      const isHeads = Math.random() < 0.5;
      const outcome = isHeads ? 'heads' : 'tails';
      const won = outcome === betSide;
      const prize = won ? 18 : 0; // bet 10, return 18 (20% house edge basically)

      if (won) {
        data.users[email].balance += prize;
      }
      
      if (!data.users[email].transactions) data.users[email].transactions = [];
      data.users[email].transactions.unshift({
         id: Math.random().toString(36).substr(2, 9), trxId: 'FLIP-'+generateUniqueId(),
         type: won ? 'earn' : 'withdraw', amount: won ? prize : 10,
         title: won ? 'Coinflip Win' : 'Coinflip Loss', date: new Date().toISOString(), status: 'confirmed'
      });

      await saveDB(data);
      res.json({ success: true, outcome, won, prize });
    } catch(e) {
      console.error(e);
      res.json({ success: false, message: 'Server error' });
    }
  });


  // --- CUSTOM ADS API ---
  app.get("/api/campaigns/active", async (req, res) => {
    try {
      const data: any = await getDB();
      const ads = data.customAds || [];
      const activeAds = ads.filter((a: any) => a.active && a.currentHits < a.totalHits);
      res.json({ success: true, data: activeAds });
    } catch(e) {
      res.json({ success: false, message: 'Server error' });
    }
  });

  app.get("/api/campaigns/my/:email", async (req, res) => {
    try {
      const { email } = req.params;
      const data: any = await getDB();
      const ads = data.customAds || [];
      const myAds = ads.filter((a: any) => a.creatorEmail === email);
      res.json({ success: true, data: myAds });
    } catch(e) {
      res.json({ success: false, message: 'Server error' });
    }
  });

  app.post("/api/campaigns/create", async (req, res) => {
    try {
      const { email, title, description, url, totalHits } = req.body;
      const db: any = await getDB();
      if (!db.users || !db.users[email]) return res.json({ success: false, message: 'User not found' });
      
      const views = parseInt(totalHits, 10);
      if (isNaN(views) || views < 10) return res.json({ success: false, message: 'Minimum 10 views required' });
      
      const cost = views * 2; // 2 coins per view
      if (db.users[email].balance < cost) return res.json({ success: false, message: 'Insufficient balance' });

      db.users[email].balance -= cost;

      if (!db.users[email].transactions) db.users[email].transactions = [];
      db.users[email].transactions.unshift({
         id: Math.random().toString(36).substr(2, 9), trxId: 'AD-CREATE-'+generateUniqueId(),
         type: 'withdraw', amount: cost,
         title: 'Created Advertisement', date: new Date().toISOString(), status: 'confirmed'
      });

      if (!db.customAds) db.customAds = [];
      const newAd = {
        id: Math.random().toString(36).substr(2, 9),
        creatorEmail: email,
        title,
        description,
        url,
        totalHits: views,
        currentHits: 0,
        reward: 1, // Watcher gets 1 coin
        duration: 15,
        color: 'from-blue-500 to-indigo-600',
        active: true,
        createdAt: Date.now()
      };
      
      db.customAds.push(newAd);
      await saveDB(db);
      res.json({ success: true, data: newAd });
    } catch(e) {
      res.json({ success: false, message: 'Server error' });
    }
  });

  app.post("/api/campaigns/watch", async (req, res) => {
    try {
      const { email, adId } = req.body;
      const db: any = await getDB();
      if (!db.users || !db.users[email]) return res.json({ success: false, message: 'User not found' });
      
      if (!db.customAds) return res.json({ success: false, message: 'No ads found' });
      
      const ad = db.customAds.find((a: any) => a.id === adId);
      if (!ad || ad.currentHits >= ad.totalHits || !ad.active) {
         return res.json({ success: false, message: 'Ad is no longer active' });
      }

      ad.currentHits += 1;
      if (!ad.viewsHistory) ad.viewsHistory = [];
      ad.viewsHistory.push(Date.now());
      if (ad.currentHits >= ad.totalHits) {
         ad.active = false;
      }

      db.users[email].balance += ad.reward;
      
      if (!db.users[email].transactions) db.users[email].transactions = [];
      db.users[email].transactions.unshift({
         id: Math.random().toString(36).substr(2, 9), trxId: 'AD-WATCH-'+generateUniqueId(),
         type: 'earn', amount: ad.reward,
         title: 'Watched Ad: ' + ad.title, date: new Date().toISOString(), status: 'confirmed'
      });

      await saveDB(db);
      res.json({ success: true, reward: ad.reward });
    } catch(e) {
      res.json({ success: false, message: 'Server error' });
    }
  });

  // --- MINING API ---
  app.get("/api/mining/status/:email", async (req, res) => {
    try {
      const { email } = req.params;
      const db: any = await getDB();
      if (!db.users || !db.users[email]) return res.json({ success: false, message: 'User not found' });
      
      const user = db.users[email];
      const boostAmount = user.miningBoostAmount || 0;
      const dailyBoostEarn = (boostAmount * 0.10) / 365;
      const dailyEarn = 240 + dailyBoostEarn;
      const miningRatePerHour = Number((dailyEarn / 24).toFixed(4));

      res.json({ 
        success: true, 
        miningStart: user.miningStart || null, 
        miningEnd: user.miningEnd || null,
        miningRate: miningRatePerHour,
        miningBoostAmount: boostAmount
      });
    } catch(e) {
      res.json({ success: false, message: 'Server error' });
    }
  });

  app.post("/api/mining/boost", async (req, res) => {
    try {
      const { email, amount } = req.body;
      const db: any = await getDB();
      if (!db.users || !db.users[email]) return res.json({ success: false, message: 'User not found' });

      const user = db.users[email];
      const numAmount = Number(amount);
      if (isNaN(numAmount) || numAmount <= 0) {
        return res.json({ success: false, message: 'Invalid boost amount' });
      }

      if (user.balance < numAmount) {
        return res.json({ success: false, message: 'Insufficient coin balance' });
      }

      // Deduct from balance, add to boost
      user.balance -= numAmount;
      user.miningBoostAmount = (user.miningBoostAmount || 0) + numAmount;

      if (!user.transactions) user.transactions = [];
      const dailyBoostValue = (numAmount * 0.10) / 365;
      user.transactions.unshift({
        id: Math.random().toString(36).substr(2, 9),
        trxId: 'BOOST-' + generateUniqueId(),
        type: 'withdraw',
        MathAmount: numAmount,
        amount: numAmount,
        title: `Mining Speed Boost (+${dailyBoostValue.toLocaleString(undefined, {maximumFractionDigits: 5})} Coins / 24h - Saal Ka 10%)`,
        date: new Date().toISOString(),
        status: 'confirmed'
      });

      await saveDB(db);
      res.json({
        success: true,
        balance: user.balance,
        miningBoostAmount: user.miningBoostAmount,
        message: 'Mining speed boosted successfully!'
      });
    } catch (e) {
      res.json({ success: false, message: 'Server error' });
    }
  });

  app.post("/api/mining/start", async (req, res) => {
    try {
      const { email } = req.body;
      const db: any = await getDB();
      if (!db.users || !db.users[email]) return res.json({ success: false, message: 'User not found' });
      
      const user = db.users[email];
      if (user.miningEnd && user.miningEnd > Date.now()) {
        return res.json({ success: false, message: 'Mining already in progress' });
      }

      // Automatically claim previous unclaimable session if we are restarting mining
      if (user.miningEnd && user.miningEnd <= Date.now() && user.miningStart) {
        return res.json({ success: false, message: 'Please claim previous mining rewards first' });
      }

      user.miningStart = Date.now();
      user.miningEnd = Date.now() + 24 * 60 * 60 * 1000;
      
      await saveDB(db);
      res.json({ 
        success: true, 
        miningStart: user.miningStart, 
        miningEnd: user.miningEnd 
      });
    } catch(e) {
      res.json({ success: false, message: 'Server error' });
    }
  });

  app.post("/api/mining/claim", async (req, res) => {
    try {
      const { email } = req.body;
      const db: any = await getDB();
      if (!db.users || !db.users[email]) return res.json({ success: false, message: 'User not found' });
      
      const user = db.users[email];
      if (!user.miningStart) {
        return res.json({ success: false, message: 'No active mining session' });
      }
      
      const maxDuration = 24 * 60 * 60 * 1000;
      const elapsed = Math.min(Date.now() - user.miningStart, maxDuration);
      
      const boostAmount = user.miningBoostAmount || 0;
      const dailyBoostEarn = (boostAmount * 0.10) / 365;
      // Calculate won coins (baseline 240/day plus annual 10% of boostAmount distributed daily)
      const wonCoins = Number(((elapsed / maxDuration) * (240 + dailyBoostEarn)).toFixed(4));

      user.balance += wonCoins;
      if (!user.transactions) user.transactions = [];
      user.transactions.unshift({
         id: Math.random().toString(36).substr(2, 9), trxId: 'MINE-'+generateUniqueId(),
         type: 'earn', MathAmount: wonCoins, amount: wonCoins,
         title: 'Mining Reward', date: new Date().toISOString(), status: 'confirmed'
      });

      user.miningStart = null;
      user.miningEnd = null;

      await saveDB(db);
      res.json({ success: true, reward: wonCoins });
    } catch(e) {
      res.json({ success: false, message: 'Server error' });
    }
  });

  app.post("/api/user/exchange", async (req, res) => {
    try {
      const { email, fromAsset, toAsset, amount, receiveAmount } = req.body;
      const data: any = await getDB();
      
      let targetUserKey = email;
      if (email && data.users && !data.users[targetUserKey]) {
          const exact = Object.keys(data.users).find(k => k.toLowerCase() === String(email).toLowerCase());
          if (exact) targetUserKey = exact;
      }

      if (data.users && data.users[targetUserKey]) {
         let user = data.users[targetUserKey];
         if (!user.cryptoBalances) user.cryptoBalances = {};
         
         // Deduct fromAsset
         if (fromAsset === 'Zahiracoin' || fromAsset === 'ZHC' || fromAsset === 'ZHR') {
            user.balance = Number(user.balance || 0) - Number(amount);
         } else {
            user.cryptoBalances[fromAsset] = Number(user.cryptoBalances[fromAsset] || 0) - Number(amount);
         }
         
         // Add toAsset
         if (toAsset === 'Zahiracoin' || toAsset === 'ZHC' || toAsset === 'ZHR') {
            user.balance = Number(user.balance || 0) + Number(receiveAmount);
         } else {
            user.cryptoBalances[toAsset] = Number(user.cryptoBalances[toAsset] || 0) + Number(receiveAmount);
         }

         const trxId = 'EXC-' + generateUniqueId();
         if (!user.transactions) user.transactions = [];
         user.transactions.unshift({
            id: Math.random().toString(36).substr(2, 9),
            trxId: trxId,
            type: 'earn', // Using 'earn' so it shows up as a positive transaction or we could just add it as 'exchange'
            amount: 0,
            title: `Exchanged ${amount} ${fromAsset} for ${receiveAmount.toFixed(2)} ${toAsset}`,
            date: new Date().toISOString(),
            status: 'confirmed'
         });

         await saveDB(data);
         res.json({ success: true, balance: user.balance, cryptoBalances: user.cryptoBalances });
      } else {
         res.status(404).json({ success: false, message: 'User not found' });
      }
    } catch (error) {
      console.error(error);
      res.status(500).json({ success: false });
    }
  });

  app.all('/api/*', (req, res) => {
    console.error(`[API 404] Missing route: ${req.method} ${req.originalUrl}`);
    res.status(404).json({ success: false, message: 'API route not found' });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // In production, serve dist folder
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
