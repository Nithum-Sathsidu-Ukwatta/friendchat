const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const port = process.env.PORT || 3000;
const indexPath = path.join(__dirname, 'index.html');

const server = http.createServer((req, res) => {
  if (req.url !== '/') {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }

  fs.readFile(indexPath, (err, html) => {
    if (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Could not load chat UI');
      return;
    }

    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });
});

const wss = new WebSocketServer({ server });

function broadcast(payload, exceptClient = null) {
  const message = JSON.stringify(payload);

  for (const client of wss.clients) {
    if (client !== exceptClient && client.readyState === 1) {
      client.send(message);
    }
  }
}

wss.on('connection', (socket) => {
  const clientId = crypto.randomUUID();
  socket.clientId = clientId;
  socket.username = `Guest-${clientId.slice(0, 5)}`;

  socket.send(JSON.stringify({ type: 'welcome', clientId }));

  socket.on('message', (raw) => {
    let data;
    try {
      data = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (data.type === 'join') {
      const safeName = String(data.username || '').trim();
      socket.username = safeName || socket.username;

      broadcast({
        type: 'system',
        text: `${socket.username} joined the room`
      });
      return;
    }

    if (data.type === 'chat') {
      const text = String(data.text || '').trim();
      if (!text) return;

      broadcast({
        type: 'chat',
        clientId: socket.clientId,
        username: socket.username,
        text,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });
    }
  });

  socket.on('close', () => {
    broadcast({
      type: 'system',
      text: `${socket.username} left the room`
    });
  });
});

server.listen(port, () => {
  console.log(`FriendChat is running at http://localhost:${port}`);
});
