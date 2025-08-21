// App.js
import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import MenuScreen from './screens/MenuScreen';
import CreateRoomScreen from './screens/CreateRoomScreen';
import GameRoom from './screens/GameRoom';

const Stack = createNativeStackNavigator();

export default function App() {
  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName="Menu">
        <Stack.Screen name="Menu" component={MenuScreen} options={{ title: 'Пастуря' }} />
        <Stack.Screen name="CreateRoom" component={CreateRoomScreen} options={{ title: 'Создать комнату' }} />
        <Stack.Screen name="GameRoom" component={GameRoom} options={{ headerShown: false }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
