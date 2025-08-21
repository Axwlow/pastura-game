// screens/CreateRoomScreen.js
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';

export default function CreateRoomScreen({ navigation }) {
  const [roomCode, setRoomCode] = useState('');

  const createRoom = () => {
    // Мы используем серверный flow: создаём комнату через WebSocket и получаем код.
    // Для простоты в этом примере – генерируем локально код и переходим.
    const code = Math.random().toString(36).toUpperCase().slice(2,8);
    setRoomCode(code);
    Alert.alert('Комната создана', `Код: ${code}`);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Создать комнату (локально)</Text>

      <TouchableOpacity style={styles.button} onPress={createRoom}>
        <Text style={styles.buttonText}>Создать код</Text>
      </TouchableOpacity>

      {roomCode ? (
        <TouchableOpacity style={[styles.button, { marginTop: 12 }]} onPress={() => navigation.navigate('GameRoom', { mode: 'network', roomCode })}>
          <Text style={styles.buttonText}>Перейти в комнату {roomCode}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container:{ flex:1, alignItems:'center', justifyContent:'center', backgroundColor:'#0f1724', padding:20 },
  title:{ color:'#fff', fontSize:22, fontWeight:'700', marginBottom:20 },
  button:{ backgroundColor:'#4b91f1', paddingVertical:12, paddingHorizontal:22, borderRadius:10 },
  buttonText:{ color:'#fff', fontWeight:'700' }
});
