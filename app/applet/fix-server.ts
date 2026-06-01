import fs from 'fs';

let content = fs.readFileSync('server.ts', 'utf-8');

// Replace new match creation to auto-fill bots
content = content.replace(
    `const newGame2 = {
          id: Math.random().toString(36).substr(2, 9),
          betAmount: bet,
          playerCount: pCount,
          players: [{ email, name, color: availableColor }],
          turnIndex: 0,
          status: 'waiting',
          winner: null, lastRoll: null, lastUpdate: Date.now(),
          gameState: null
      };`,
    `const newGame2 = {
          id: Math.random().toString(36).substr(2, 9),
          betAmount: bet,
          playerCount: pCount,
          players: [{ email, name, color: availableColor }],
          turnIndex: 0,
          status: 'playing', // Start now!
          winner: null, lastRoll: null, lastUpdate: Date.now(),
          gameState: null
      };
      
      const remaining = pCount - 1;
      for (let i = 0; i < remaining; i++) {
          let bc = 0;
          while(newGame2.players.find((p:any) => p.color === bc)) bc++;
          newGame2.players.push({ email: 'bot' + Math.random(), name: 'Bot ' + (i+1), color: bc });
      }`
);

fs.writeFileSync('server.ts', content);
console.log("Replaced!");
