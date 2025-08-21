// screens/GameRoom.js
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Button, Dimensions, LayoutAnimation, UIManager, Platform, Animated } from 'react-native';
import Card from '../components/Card';
import TableCard from '../components/TableCard';

const { width } = Dimensions.get('window');
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const SUITS = ['♠','♥','♦','♣'];
const RANKS = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
function makeDeck(){ const d=[]; for(const s of SUITS) for(const r of RANKS) d.push({ id:`${r}${s}`, rank:r, suit:s }); return d; }
function shuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]] } }

export default function GameRoom({ route, navigation }) {
  const mode = route?.params?.mode || 'solo';
  const roomCode = route?.params?.roomCode || (mode === 'solo' ? 'LOCAL' : 'ROOM');

  const [deck, setDeck] = useState([]);
  const [playerHand, setPlayerHand] = useState([]);
  const [botHand, setBotHand] = useState([]);
  const [tableCards, setTableCards] = useState([]);
  const [log, setLog] = useState([]);
  const [currentTurn, setCurrentTurn] = useState('player');
  const tableLayout = useRef(null);
  const floatingFly = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const [flyingCard, setFlyingCard] = useState(null);

  useEffect(() => {
    // инициализация локальной игры
    const d = makeDeck();
    shuffle(d);
    const p = d.splice(0,4).map((c,i)=>({...c, uid:`p${i}`}));
    const b = d.splice(0,4).map((c,i)=>({...c, uid:`b${i}`}));
    const t = d.splice(0,4).map((c,i)=>({...c, uid:`t${i}`}));
    setDeck(d);
    setPlayerHand(p);
    setBotHand(b);
    setTableCards(t);
    setLog(['Локальная игра: начато']);
    setCurrentTurn('player');
  }, []);

  const addLog = (s) => setLog(prev => { const next=[...prev,s]; if(next.length>30) next.shift(); return next; });

  // когда Card сообщает о drop
  const handleDrop = (cardObj, x, y, uid) => {
    // проверка попадания в стол
    if (!tableLayout.current) {
      // просто положим на стол
      commitMoveToTable(cardObj, uid);
      return;
    }
    const { x: tx, y: ty, width: tw, height: th } = tableLayout.current;
    if (x >= tx && x <= tx + tw && y >= ty && y <= ty + th) {
      // попал в стол
      addLog(`Ты бросил ${cardObj.rank}${cardObj.suit}`);
      // анимированно "полет" на центр стола
      animateCardFlyToTable(uid, cardObj);
      // обновляем состояние после небольшой задержки (чтобы анимация успела)
      setTimeout(()=> {
        commitMoveToTable(cardObj, uid);
        // бот ходит через 700ms
        setTimeout(()=> botPlay(), 700);
      }, 180);
    } else {
      addLog('Карта вернулась в руку');
    }
  };

  const animateCardFlyToTable = (uid, cardObj) => {
    if (!tableLayout.current) return;
    const { x: tx, y: ty, width: tw, height: th } = tableLayout.current;
    // целевая позиция — центр стола
    const targetX = tx + tw / 2 - 39; // 39 ~ half card width
    const targetY = ty + th / 2 - 55; // half card height
    setFlyingCard({ uid, rank: cardObj.rank, suit: cardObj.suit });
    floatingFly.setValue({ x: 0, y: 0 });
    Animated.spring(floatingFly, { toValue: { x: targetX, y: targetY }, useNativeDriver: false, friction: 8 }).start(() => {
      // сбросим flyingCard через малую задержку
      setTimeout(()=> setFlyingCard(null), 120);
    });
  };

  const commitMoveToTable = (cardObj, uid) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    // удалить из playerHand
    setPlayerHand(prev => prev.filter(c => c.uid !== uid));
    // добавить на стол
    setTableCards(prev => [...prev, { ...cardObj, uid:`tbl${Date.now()}` }]);
  };

  // простой бот: если есть совпадение ранга — берет их, иначе кладёт карту
  const botPlay = () => {
    if (botHand.length === 0) { addLog('Бот без карт'); return; }
    const card = botHand[0];
    const same = tableCards.filter(t => t.rank === card.rank);
    if (same.length > 0) {
      // bot берет same (удаляем их)
      LayoutAnimation.configureNext(LayoutAnimation.Presets.spring);
      setTableCards(prev => prev.filter(t => t.rank !== card.rank));
      addLog(`Бот взял ${same.length} карт картой ${card.rank}${card.suit}`);
    } else {
      setTableCards(prev => [...prev, {...card, uid:`tbl_b_${Date.now()}`}]);
      addLog(`Бот положил ${card.rank}${card.suit}`);
    }
    setBotHand(prev => prev.slice(1));
  };

  const onTableLayout = (e) => {
    const layout = e.nativeEvent.layout;
    // переводим координаты в окно — в простом варианте используем layout.x/layout.y (если контейнер не внутри скроллов)
    tableLayout.current = { x: layout.x + 8, y: layout.y + 40, width: layout.width, height: layout.height };
    // Note: +8/+40 — поправки под padding и статусbar в этом layout; если будут отличия, отладь логированием
  };

  // сброс стола и рестарт локальной игры
  const restartLocal = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    const d = makeDeck();
    shuffle(d);
    const p = d.splice(0,4).map((c,i)=>({...c, uid:`p${i}`}));
    const b = d.splice(0,4).map((c,i)=>({...c, uid:`b${i}`}));
    const t = d.splice(0,4).map((c,i)=>({...c, uid:`t${i}`}));
    setDeck(d); setPlayerHand(p); setBotHand(b); setTableCards(t); setLog(['Рестарт локальной игры']); setCurrentTurn('player');
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.title}>Пастуря — {roomCode} ({mode === 'solo' ? 'Solo' : 'Network'})</Text>
        <Text style={styles.subtitle}>Turn: {currentTurn}</Text>
      </View>

      <View style={styles.tableContainer}>
        <View style={styles.table} onLayout={onTableLayout}>
          <Text style={styles.tableTitle}>Стол</Text>
          <View style={styles.tableRow}>
            {tableCards.map((c, i) => (
              <TableCard key={c.uid} rank={c.rank} suit={c.suit} style={{ transform: [{ rotate: `${(i - Math.floor(tableCards.length/2)) * 6}deg` }] }} />
            ))}
          </View>
        </View>
      </View>

      {/* лог сверху */}
      <View style={styles.log}>
        {log.slice().reverse().slice(0,6).map((l, i) => <Text key={i} style={styles.logText}>{l}</Text>)}
      </View>

      {/* рука игрока */}
      <View style={styles.hand}>
        {playerHand.map(c => (
          <Card
            key={c.uid}
            uid={c.uid}
            rank={c.rank}
            suit={c.suit}
            onDrop={(cardObj, mx, my) => handleDrop(cardObj, mx, my, c.uid)}
            style={{ marginHorizontal: 6 }}
          />
        ))}
      </View>

      {/* плавающая "летающая" карта для анимации полета на стол */}
      {flyingCard ? (
        <Animated.View style={[styles.flying, { left: floatingFly.x, top: floatingFly.y, position: 'absolute' }]}>
          <View style={{ transform: [{ translateX: 0 }, { translateY: 0 }] }}>
            <TableCard rank={flyingCard.rank} suit={flyingCard.suit} />
          </View>
        </Animated.View>
      ) : null}

      <View style={styles.controls}>
        <Button title="Бот сходить" onPress={botPlay} />
        <Button title="Рестарт (локально)" onPress={restartLocal} />
        <Button title="Назад" onPress={() => navigation.goBack()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex:1, backgroundColor:'#0b1220', paddingTop:36, paddingHorizontal:8 },
  header: { alignItems:'center', marginBottom:8 },
  title: { color:'#fff', fontSize:20, fontWeight:'800' },
  subtitle: { color:'#9fb0c8', fontSize:12 },

  tableContainer: { flex:1, alignItems:'center', justifyContent:'center' },
  table: { width: width - 24, height: 220, backgroundColor:'#12384a', borderRadius:12, padding:10, alignItems:'center', justifyContent:'center' },
  tableTitle: { color:'#fff', marginBottom:8 },
  tableRow: { flexDirection:'row', alignItems:'center', justifyContent:'center' },

  log: { height: 80, paddingHorizontal:8, paddingTop:6 },
  logText: { color:'#dfefff', fontSize:12 },

  hand: { height: 150, alignItems:'center', justifyContent:'center', paddingBottom:12, flexDirection:'row' },

  controls: { flexDirection:'row', justifyContent:'space-around', paddingVertical:10 }
});
