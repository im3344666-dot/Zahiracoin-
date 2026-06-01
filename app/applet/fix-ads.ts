import fs from 'fs';

let content = fs.readFileSync('server.ts', 'utf-8');

const apiBlock = `
  // --- CUSTOM ADS API ---
  app.get("/api/ads/active", async (req, res) => {
    try {
      const data: any = await getDB();
      const ads = data.customAds || [];
      const activeAds = ads.filter((a: any) => a.active && a.currentHits < a.totalHits);
      res.json({ success: true, data: activeAds });
    } catch(e) {
      res.json({ success: false, message: 'Server error' });
    }
  });

  app.get("/api/ads/my/:email", async (req, res) => {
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

  app.post("/api/ads/create", async (req, res) => {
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
         id: Math.random().toString(36).substr(2, 9), trxId: 'AD-CREATE-'+Date.now(),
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
        color: 'from-amber-500 to-rose-600',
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

  app.post("/api/ads/watch", async (req, res) => {
    try {
      const { email, adId } = req.body;
      const db: any = await getDB();
      if (!db.users || !db.users[email]) return res.json({ success: false, message: 'User not found' });
      
      if (!db.customAds) return res.json({ success: false, message: 'No ads found' });
      
      const ad = db.customAds.find((a: any) => a.id === adId);
      if (!ad || ad.currentHits >= ad.totalHits || !ad.active) {
         return res.json({ success: false, message: 'Ad is no longer active' });
      }

      // Allow creator to watch but not earn to prevent exploit, or just allow earning since they paid 2 per view anyway (loss of 1)
      
      ad.currentHits += 1;
      if (ad.currentHits >= ad.totalHits) {
         ad.active = false;
      }

      db.users[email].balance += ad.reward;
      
      if (!db.users[email].transactions) db.users[email].transactions = [];
      db.users[email].transactions.unshift({
         id: Math.random().toString(36).substr(2, 9), trxId: 'AD-WATCH-'+Date.now(),
         type: 'earn', amount: ad.reward,
         title: 'Watched Ad: ' + ad.title, date: new Date().toISOString(), status: 'confirmed'
      });

      await saveDB(db);
      res.json({ success: true, reward: ad.reward });
    } catch(e) {
      res.json({ success: false, message: 'Server error' });
    }
  });
`;

content = content.replace("app.all('/api/*', (req, res) => {", apiBlock + "\\n  app.all('/api/*', (req, res) => {");

fs.writeFileSync('server.ts', content);
console.log('Applied APIs');
