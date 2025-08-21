// components/Card.js
import React, { useRef } from 'react';
import { Animated, PanResponder, Text, StyleSheet, View } from 'react-native';

export default function Card({ id, rank, suit, onDrop, style }) {
  const pos = useRef(new Animated.ValueXY()).current;

  // при старте ставим небольшое поднятие
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        pos.setOffset({ x: pos.x._value || 0, y: pos.y._value || 0 });
        pos.setValue({ x: 0, y: -10 });
      },
      onPanResponderMove: Animated.event([null, { dx: pos.x, dy: pos.y }], {
        useNativeDriver: false,
      }),
      onPanResponderRelease: (e, gs) => {
        pos.flattenOffset();
        if (onDrop) {
          // передаём глобальные координаты release
          onDrop({ id, rank, suit }, gs.moveX, gs.moveY);
        }
        // возвращаем карту на своё место (родитель решит скрыть/убрать её)
        Animated.spring(pos, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start();
      },
    })
  ).current;

  const isRed = suit === '♥' || suit === '♦';

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[
        styles.card,
        pos.getLayout(),
        { elevation: 6, shadowOpacity: 0.25 },
        style,
      ]}
    >
      <View style={styles.cornerTop}>
        <Text style={[styles.rank, isRed && { color: '#c83333' }]}>{rank}</Text>
        <Text style={[styles.suit, isRed && { color: '#c83333' }]}>{suit}</Text>
      </View>

      <View style={styles.center}>
        <Text style={[styles.rankBig, isRed && { color: '#c83333' }]}>{rank}</Text>
        <Text style={[styles.suitBig, isRed && { color: '#c83333' }]}>{suit}</Text>
      </View>

      <View style={styles.cornerBottom}>
        <Text style={[styles.rank, isRed && { color: '#c83333' }]}>{rank}</Text>
        <Text style={[styles.suit, isRed && { color: '#c83333' }]}>{suit}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 78,
    height: 110,
    backgroundColor: '#fff',
    borderRadius: 10,
    marginHorizontal: 8,
    padding: 6,
    justifyContent: 'space-between',
    // shadow (iOS)
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 8,
  },
  cornerTop: { alignItems: 'flex-start' },
  cornerBottom: { alignItems: 'flex-end', transform: [{ rotate: '180deg' }] },
  center: { alignItems: 'center', justifyContent: 'center', flex: 1 },
  rank: { fontSize: 14, fontWeight: '700', color: '#111' },
  suit: { fontSize: 14 },
  rankBig: { fontSize: 26, fontWeight: '800' },
  suitBig: { fontSize: 26 },
});
