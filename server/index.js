const { WebSocketServer } = require('ws');
const os = require('os');

const PORT = 8765;

// Get local IP
function getLocalIP() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

const wss = new WebSocketServer({ port: PORT });
const localIP = getLocalIP();

console.log('\n=====================================');
console.log('  NotifBridge Server');
console.log('=====================================');
console.log(`  Rodando em: ws://${localIP}:${PORT}`);
console.log(`  No app Android, use o IP: ${localIP}`);
console.log('  Aguardando conexão do celular...');
console.log('=====================================\n');

wss.on('connection', (ws, req) => {
  const clientIP = req.socket.remoteAddress;
  console.log(`[${new Date().toLocaleTimeString()}] Celular conectado: ${clientIP}`);

  ws.on('message', (data) => {
    try {
      const msg = JSON.parse(data.toString());

      if (msg.type === 'hello') {
        console.log(`[${new Date().toLocaleTimeString()}] Dispositivo: ${msg.device}`);
        return;
      }

      if (msg.type === 'notification') {
        const n = msg.data;
        const time = new Date().toLocaleTimeString();
        console.log('\n' + '─'.repeat(50));
        console.log(`  App:    ${n.app}`);
        if (n.title) console.log(`  Título: ${n.title}`);
        if (n.text)  console.log(`  Texto:  ${n.text}`);
        console.log(`  Hora:   ${time}`);
        console.log('─'.repeat(50));
      }
    } catch (e) {
      console.log('Mensagem inválida:', data.toString());
    }
  });

  ws.on('close', () => {
    console.log(`[${new Date().toLocaleTimeString()}] Celular desconectado.`);
  });

  ws.on('error', (err) => {
    console.log('Erro WebSocket:', err.message);
  });
});

wss.on('error', (err) => {
  console.error('Erro no servidor:', err.message);
});
