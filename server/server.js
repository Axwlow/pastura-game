const WebSocket = require('ws');

const wss = new WebSocket.Server({ port: 8080 });

const rooms = {}; // { roomCode: [clients] }

wss.on('connection', (ws) => {
  console.log('Клиент подключился');

  ws.on('message', (message) => {
    console.log('Получено сообщение:', message);

    let data;
    try {
      data = JSON.parse(message);
    } catch (e) {
      console.error('Некорректный JSON');
      return;
    }

    const { type, roomCode, payload } = data;

    if (type === 'join') {
      // Добавляем клиента в комнату
      if (!rooms[roomCode]) rooms[roomCode] = [];
      rooms[roomCode].push(ws);
      ws.roomCode = roomCode;
      console.log(`Клиент присоединился к комнате ${roomCode}`);
    }

    if (type === 'move') {
      // Рассылаем ход всем в комнате, кроме отправителя
      const clients = rooms[roomCode] || [];
      clients.forEach(client => {
        if (client !== ws && client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify({ type: 'move', payload }));
        }
      });
    }
  });

  ws.on('close', () => {
    // Убираем клиента из комнаты
    const roomCode = ws.roomCode;
    if (roomCode && rooms[roomCode]) {
      rooms[roomCode] = rooms[roomCode].filter(client => client !== ws);
      console.log(`Клиент вышел из комнаты ${roomCode}`);
    }
  });
});

console.log('WebSocket сервер запущен на ws://localhost:8080');
