import fs from 'fs';

let content = fs.readFileSync('server.ts', 'utf8');

// Replace standard balance accesses
content = content.replace(/user\.balance/g, "(user.cryptoBalances && user.cryptoBalances['Zahiracoin'] || 0)");
content = content.replace(/data\.users\[([^\]]+)\]\.balance/g, "(data.users[$1].cryptoBalances && data.users[$1].cryptoBalances['Zahiracoin'] || 0)");
content = content.replace(/db\.users\[([^\]]+)\]\.balance/g, "(db.users[$1].cryptoBalances && db.users[$1].cryptoBalances['Zahiracoin'] || 0)");

// Wait, we need to handle assignments, which are harder.
// e.g. user.balance += x; -> 
// user.cryptoBalances = user.cryptoBalances || {};
// user.cryptoBalances['Zahiracoin'] = (user.cryptoBalances['Zahiracoin'] || 0) + x;
