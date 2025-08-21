// components/TableCard.js
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function TableCard({ rank, suit, style }) {
  const isRed = suit === '♥' || suit === '♦';
  return (
    <View style={[styles.card, style]}>
      <Text style={[styles.text, isRed && styles.red]}>{rank}{suit}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 64,
    height: 90,
    backgroundColor: '#fff',
    borderRadius: 8,
    marginHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 6
  },
  text: { fontSize: 20, fontWeight: '800', color: '#222' },
  red: { color: '#b83232' }
});
