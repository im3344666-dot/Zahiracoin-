import https from 'node:http';

https.get('http://localhost:3000/api/admin/users', (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => console.log(data));
});
