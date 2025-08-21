// server.js
// Простая серверная логика для сетевой Пастуря (Node.js + ws)
const WebSocket = require('ws');

const wss = new WebSocket.Server({ port: 8080 });
console.log('WebSocket сервер запущен на ws://0.0.0.0:8080');

const rooms = {}; // { roomCode: Room }

function makeDeck() {
  const suits = ['♠','♥','♦','♣'];
  const ranks = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
  const deck = [];
  for (const s of suits) for (const r of ranks) deck.push({ id: `${r}${s}`, rank: r, suit: s });
  return deck;
}
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
}
function rankValueForSum(rank) {
  if (rank === 'A') return 1;
  if (rank === 'J') return null; // J — спецкейс (не для сумм)
  if (rank === 'Q' || rank === 'K') return null; // не для суммы
  return parseInt(rank, 10); // 2..10
}

function createRoom(roomCode) {
  const deck = makeDeck();
  shuffle(deck);
  return {
    code: roomCode,
    players: [], // [{ ws, id }]
    deck,
    table: [], // open cards on table
    hands: {}, // playerId -> [cards]
    captures: {}, // playerId -> [cards taken]
    pastCount: {}, // playerId -> number of pasts
    dealerIndex: 0,
    currentTurnIndex: 0,
    gameStarted: false
  };
}

function dealInitial(room) {
  // deal 4 to each player and 4 to table
  const nPlayers = room.players.length;
  for (const p of room.players) room.hands[p.id] = [];
  for (let r = 0; r < 4; r++) {
    for (const p of room.players) {
      const c = room.deck.shift();
      if (c) room.hands[p.id].push(c);
    }
  }
  // place 4 on table (open)
  for (let i = 0; i < 4; i++) {
    const c = room.deck.shift();
    if (c) room.table.push(c);
  }
  // init captures/past
  for (const p of room.players) {
    room.captures[p.id] = room.captures[p.id] || [];
    room.pastCount[p.id] = room.pastCount[p.id] || 0;
  }
  // current turn: player left of dealer (dealerIndex +1 mod n)
  room.currentTurnIndex = (room.dealerIndex + 1) % nPlayers;
}

function broadcast(room, msg) {
  const data = JSON.stringify(msg);
  for (const p of room.players) {
    if (p.ws && p.ws.readyState === WebSocket.OPEN) p.ws.send(data);
  }
}

function findRoomByCode(code) {
  return rooms[code];
}

wss.on('connection', (ws) => {
  ws.id = Math.random().toString(36).slice(2,9); // temporary id
  console.log('Клиент подключился', ws.id);

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch (e) { console.warn('Bad JSON'); return; }
    const { type, roomCode, payload } = msg;

    if (type === 'create_room') {
      const code = (Math.random().toString(36).toUpperCase().slice(2,8)).slice(0,6);
      rooms[code] = createRoom(code);
      ws.send(JSON.stringify({ type: 'room_created', roomCode: code }));
      return;
    }

    if (type === 'join') {
      let room = findRoomByCode(roomCode);
      if (!room) {
        ws.send(JSON.stringify({ type: 'error', message: 'Room not found' }));
        return;
      }
      // add player if not exists
      if (!room.players.find(p => p.ws === ws)) {
        room.players.push({ ws, id: ws.id });
        console.log(`Клиент ${ws.id} присоединился к комнате ${roomCode}`);
      }
      ws.roomCode = roomCode;
      // notify players
      broadcast(room, { type: 'player_list', players: room.players.map(p => ({ id: p.id })) });
      return;
    }

    if (type === 'start_game') {
      const room = findRoomByCode(roomCode);
      if (!room) return;
      if (room.gameStarted) return;
      if (room.players.length < 2) {
        ws.send(JSON.stringify({ type: 'error', message: 'Нужны как минимум 2 игрока' }));
        return;
      }
      dealInitial(room);
      room.gameStarted = true;
      // send initial state
      for (const p of room.players) {
        if (p.ws.readyState === WebSocket.OPEN) {
          p.ws.send(JSON.stringify({
            type: 'game_state',
            state: {
              table: room.table,
              hand: room.hands[p.id],
              yourId: p.id,
              players: room.players.map(pl => pl.id)
            }
          }));
        }
      }
      broadcast(room, { type: 'turn', playerId: room.players[room.currentTurnIndex].id });
      return;
    }

    if (type === 'play_card') {
      const room = findRoomByCode(roomCode);
      if (!room) return;
      const playerId = ws.id;
      const { cardId, bindTargetIds } = payload || {}; // bindTargetIds — массив id карт на столе, если делает "завязку"
      const currentPlayer = room.players[room.currentTurnIndex];
      if (!currentPlayer || currentPlayer.id !== playerId) {
        ws.send(JSON.stringify({ type: 'error', message: 'Не ваш ход' }));
        return;
      }
      // find card in player's hand
      const hand = room.hands[playerId] || [];
      const idx = hand.findIndex(c => c.id === cardId);
      if (idx === -1) {
        ws.send(JSON.stringify({ type: 'error', message: 'Карта не в руке' }));
        return;
      }
      const played = hand.splice(idx,1)[0];

      // validation & resolution:
      // 1) if rank Q/K => cannot take any card: it just drops to table
      // 2) if there is a table card with same rank => take those matching ones (all matching rank)
      // 3) else if played.rank is numeric (A..10) -> try to find subset of table cards whose sum equals rankValueForSum
      // 4) if J => takes all non-face (A-10) and other Js
      // 5) optional: bind logic (if bindTargetIds provided) will place played card on table tied to those (server-side we just place as a tied object)
      let took = [];
      let pastOccured = false;
      const rank = played.rank;
      if (rank === 'Q' || rank === 'K') {
        // just drop to table
        room.table.push(played);
      } else if (rank === 'J') {
        // take all non-figures and J's
        const takenThose = [];
        const remaining = [];
        for (const t of room.table) {
          if (t.rank === 'Q' || t.rank === 'K') remaining.push(t);
          else takenThose.push(t);
        }
        took = takenThose;
        room.table = remaining;
        room.captures[playerId].push(...took, played);
      } else {
        // try exact rank matches first
        const sameRank = room.table.filter(t => t.rank === rank);
        if (sameRank.length > 0) {
          took = sameRank.slice();
          room.table = room.table.filter(t => t.rank !== rank);
          room.captures[playerId].push(...took, played);
        } else {
          // try sum combination (simple: try all subsets, small N <= 10 so OK)
          const numericTargets = room.table.filter(t => rankValueForSum(t.rank) !== null);
          const values = numericTargets.map(t => ({ id: t.id, val: rankValueForSum(t.rank), card: t }));
          const targetSum = rankValueForSum(rank);
          if (targetSum !== null) {
            // subset sum search (brute force)
            const n = values.length;
            let foundSubset = null;
            for (let mask = 1; mask < (1<<n); mask++) {
              let s = 0;
              const subset = [];
              for (let i=0;i<n;i++) if (mask & (1<<i)) { s += values[i].val; subset.push(values[i].card); }
              if (s === targetSum) { foundSubset = subset; break; }
            }
            if (foundSubset) {
              took = foundSubset.slice();
              // remove those from table
              const removeIds = new Set(took.map(c => c.id));
              room.table = room.table.filter(t => !removeIds.has(t.id));
              room.captures[playerId].push(...took, played);
            } else {
              // no take — can place as bind if bindTargetIds given, else drop
              if (bindTargetIds && bindTargetIds.length>0) {
                // represent bind by pushing a wrapper object { ...played, bindTo: [...] }
                const pcopy = Object.assign({}, played, { bindTo: bindTargetIds });
                room.table.push(pcopy);
              } else {
                room.table.push(played);
              }
            }
          } else {
            // cannot sum with figure, so drop
            room.table.push(played);
          }
        }
      }

      // if after taking, table empty (and it wasn't done by J?) => past
      if (room.table.length === 0 && (played.rank !== 'J')) {
        room.pastCount[playerId] = (room.pastCount[playerId] || 0) + 1;
      }

      // advance turn
      room.currentTurnIndex = (room.currentTurnIndex + 1) % room.players.length;

      // if player's hand empty and deck not empty => deal 4 more to each (but as per original rules, dealer deals until deck finished; here we simply deal 4 to each when all hands are empty)
      const allHandsEmpty = room.players.every(p => (room.hands[p.id] || []).length === 0);
      if (allHandsEmpty && room.deck.length > 0) {
        // deal 4 to each (no open to table)
        for (let r=0;r<4;r++) {
          for (const p of room.players) {
            const c = room.deck.shift();
            if (c) room.hands[p.id].push(c);
          }
        }
      } else if (allHandsEmpty && room.deck.length === 0) {
        // finishing round: last taker gets remaining table
        // find last player who took something — we didn't store last taker, approximate: previous player index
        const lastIndex = (room.currentTurnIndex - 1 + room.players.length) % room.players.length;
        const lastPlayerId = room.players[lastIndex].id;
        if (room.table.length > 0) {
          room.captures[lastPlayerId].push(...room.table);
          room.table = [];
        }
        // compute end-of-deck scoring and broadcast finished state (we'll compute points)
        // For simplicity, we broadcast 'game_over' and include captures
        const results = {};
        for (const p of room.players) {
          const cntCards = (room.captures[p.id] || []).length;
          results[p.id] = { cards: cntCards, pasts: room.pastCount[p.id] || 0 };
        }
        broadcast(room, { type: 'game_over', results });
        room.gameStarted = false;
        return;
      }

      // broadcast updated state (for simplicity, we broadcast global state)
      const state = {
        table: room.table,
        handsCount: Object.fromEntries(room.players.map(p => [p.id, (room.hands[p.id]||[]).length])),
        captures: room.captures,
        pastCount: room.pastCount,
        currentTurn: room.players[room.currentTurnIndex].id
      };
      broadcast(room, { type: 'game_state', state });
      broadcast(room, { type: 'turn', playerId: room.players[room.currentTurnIndex].id });
      return;
    }

  });

  ws.on('close', () => {
    console.log('Клиент отключился', ws.id);
    // try to remove from any room
    if (ws.roomCode) {
      const room = findRoomByCode(ws.roomCode);
      if (room) {
        room.players = room.players.filter(p => p.id !== ws.id);
        broadcast(room, { type: 'player_list', players: room.players.map(p => p.id) });
      }
    }
  });
});
