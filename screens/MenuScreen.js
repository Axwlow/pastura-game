// screens/MenuScreen.js
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

export default function MenuScreen({ navigation }) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>ՊԱՍՏՈՒՐՅԱ — ПАСТУРЯ</Text>

      <TouchableOpacity style={styles.button} onPress={() => navigation.navigate('GameRoom', { mode: 'solo' })}>
        <Text style={styles.buttonText}>Игра (Solo — тест)</Text>
      </TouchableOpacity>

      <TouchableOpacity style={[styles.button, { marginTop: 12 }]} onPress={() => navigation.navigate('CreateRoom')}>
        <Text style={styles.buttonText}>Создать комнату (Network)</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container:{ flex:1, alignItems:'center', justifyContent:'center', backgroundColor:'#0f1724', padding:20 },
  title:{ color:'#fff', fontSize:30, fontWeight:'800', marginBottom:30, textAlign:'center' },
  button:{ backgroundColor:'#4b91f1', paddingVertical:14, paddingHorizontal:28, borderRadius:12 },
  buttonText:{ color:'#fff', fontSize:16, fontWeight:'700' }
});
