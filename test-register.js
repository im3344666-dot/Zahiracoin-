import https from 'node:http';

const req = https.request('http://localhost:3000/api/auth/register', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' }
}, (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => console.log('code:', res.statusCode, 'body:', data));
});
req.write(JSON.stringify({ name: 'Test User', email: 'test.user@example.com', password: 'password123' }));
req.end();
