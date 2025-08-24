import { createServer } from 'http';

const server = createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Hello from Node.js sidecar!');
});

console.log('Starting Node.js sidecar server...');

server.listen(3000, () => {
  console.log('Server running at http://localhost:3000/');
});