import React, {useEffect, useState, useRef} from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Alert,
  Platform,
  Linking,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import BackgroundActions from 'react-native-background-actions';
import {NativeModules, NativeEventEmitter} from 'react-native';

const {NotificationBridgeModule} = NativeModules;

interface NotificationItem {
  id: string;
  app: string;
  title: string;
  text: string;
  time: string;
}

let globalWs: WebSocket | null = null;

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const backgroundTask = async (taskData: any) => {
  const {serverUrl} = taskData;

  const connectWs = () => {
    try {
      globalWs = new WebSocket(serverUrl);
      globalWs.onopen = () => console.log('[BG] WebSocket connected');
      globalWs.onclose = () => {
        console.log('[BG] WebSocket closed, reconnecting in 5s...');
        setTimeout(connectWs, 5000);
      };
      globalWs.onerror = (e) => console.log('[BG] WS error:', e);
    } catch (err) {
      console.log('[BG] WS connect error:', err);
      setTimeout(connectWs, 5000);
    }
  };

  connectWs();

  await new Promise(() => {});
};

export default function App() {
  const [serverIp, setServerIp] = useState('192.168.1.100');
  const [serverPort, setServerPort] = useState('8765');
  const [connected, setConnected] = useState(false);
  const [running, setRunning] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [hasPermission, setHasPermission] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    loadSettings();
    checkPermission();
  }, []);

  useEffect(() => {
    if (!NotificationBridgeModule) return;
    const emitter = new NativeEventEmitter(NotificationBridgeModule);
    const sub = emitter.addListener('onNotificationReceived', (data: any) => {
      const notif: NotificationItem = {
        id: Date.now().toString(),
        app: data.packageName || 'Unknown',
        title: data.title || '',
        text: data.text || '',
        time: new Date().toLocaleTimeString(),
      };
      setNotifications(prev => [notif, ...prev].slice(0, 100));
      sendNotification(notif);
    });
    return () => sub.remove();
  }, []);

  const sendNotification = (notif: NotificationItem) => {
    const ws = wsRef.current || globalWs;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({type: 'notification', data: notif}));
    }
  };

  const loadSettings = async () => {
    const ip = await AsyncStorage.getItem('serverIp');
    const port = await AsyncStorage.getItem('serverPort');
    if (ip) setServerIp(ip);
    if (port) setServerPort(port);
  };

  const saveSettings = async () => {
    await AsyncStorage.setItem('serverIp', serverIp);
    await AsyncStorage.setItem('serverPort', serverPort);
  };

  const checkPermission = () => {
    if (NotificationBridgeModule) {
      NotificationBridgeModule.isNotificationListenerEnabled((enabled: boolean) => {
        setHasPermission(enabled);
      });
    }
  };

  const openPermissionSettings = () => {
    Linking.openSettings();
    Alert.alert(
      'Permissão Necessária',
      'Vá em Aplicativos > NotifBridge > Acesso a notificações e ative.',
      [{text: 'OK'}],
    );
  };

  const connectWebSocket = () => {
    const url = `ws://${serverIp}:${serverPort}`;
    if (wsRef.current) {
      wsRef.current.close();
    }
    const ws = new WebSocket(url);
    ws.onopen = () => {
      setConnected(true);
      ws.send(JSON.stringify({type: 'hello', device: 'Android NotifBridge'}));
    };
    ws.onclose = () => setConnected(false);
    ws.onerror = () => {
      setConnected(false);
      Alert.alert('Erro', 'Não foi possível conectar ao servidor. Verifique o IP e se o servidor está rodando.');
    };
    wsRef.current = ws;
  };

  const startBackground = async () => {
    await saveSettings();
    if (!connected) {
      connectWebSocket();
    }
    if (NotificationBridgeModule) {
      NotificationBridgeModule.startListening();
    }
    const options = {
      taskName: 'NotifBridge',
      taskTitle: 'NotifBridge Ativo',
      taskDesc: 'Monitorando notificações...',
      taskIcon: {name: 'ic_launcher', type: 'mipmap'},
      color: '#2196F3',
      parameters: {serverUrl: `ws://${serverIp}:${serverPort}`},
    };
    await BackgroundActions.start(backgroundTask, options);
    setRunning(true);
  };

  const stopBackground = async () => {
    await BackgroundActions.stop();
    if (NotificationBridgeModule) {
      NotificationBridgeModule.stopListening();
    }
    if (wsRef.current) {
      wsRef.current.close();
    }
    setRunning(false);
    setConnected(false);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>NotifBridge</Text>

      {!hasPermission && (
        <TouchableOpacity style={styles.permButton} onPress={openPermissionSettings}>
          <Text style={styles.permButtonText}>Conceder Acesso a Notificações</Text>
        </TouchableOpacity>
      )}

      <View style={styles.card}>
        <Text style={styles.label}>IP do Servidor (PC)</Text>
        <TextInput
          style={styles.input}
          value={serverIp}
          onChangeText={setServerIp}
          keyboardType="numeric"
          placeholder="192.168.1.100"
        />
        <Text style={styles.label}>Porta</Text>
        <TextInput
          style={styles.input}
          value={serverPort}
          onChangeText={setServerPort}
          keyboardType="numeric"
          placeholder="8765"
        />
      </View>

      <View style={styles.statusRow}>
        <View style={[styles.dot, {backgroundColor: connected ? '#4CAF50' : '#F44336'}]} />
        <Text style={styles.statusText}>{connected ? 'Conectado ao PC' : 'Desconectado'}</Text>
        <View style={[styles.dot, {backgroundColor: running ? '#2196F3' : '#9E9E9E', marginLeft: 16}]} />
        <Text style={styles.statusText}>{running ? 'Em execução' : 'Parado'}</Text>
      </View>

      <View style={styles.buttonRow}>
        <TouchableOpacity
          style={[styles.button, running ? styles.stopBtn : styles.startBtn]}
          onPress={running ? stopBackground : startBackground}>
          <Text style={styles.buttonText}>{running ? 'Parar' : 'Iniciar'}</Text>
        </TouchableOpacity>
        {!running && (
          <TouchableOpacity style={[styles.button, styles.connectBtn]} onPress={connectWebSocket}>
            <Text style={styles.buttonText}>Conectar</Text>
          </TouchableOpacity>
        )}
      </View>

      <Text style={styles.sectionTitle}>Notificações Recebidas ({notifications.length})</Text>
      <FlatList
        data={notifications}
        keyExtractor={item => item.id}
        style={styles.list}
        renderItem={({item}) => (
          <View style={styles.notifCard}>
            <Text style={styles.notifApp}>{item.app}</Text>
            <Text style={styles.notifTitle}>{item.title}</Text>
            <Text style={styles.notifText}>{item.text}</Text>
            <Text style={styles.notifTime}>{item.time}</Text>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>Nenhuma notificação ainda...</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#121212', padding: 16},
  title: {fontSize: 28, fontWeight: 'bold', color: '#2196F3', textAlign: 'center', marginBottom: 16},
  permButton: {backgroundColor: '#FF5722', padding: 12, borderRadius: 8, marginBottom: 12},
  permButtonText: {color: '#fff', textAlign: 'center', fontWeight: 'bold'},
  card: {backgroundColor: '#1E1E1E', borderRadius: 10, padding: 16, marginBottom: 12},
  label: {color: '#9E9E9E', fontSize: 12, marginBottom: 4},
  input: {backgroundColor: '#2C2C2C', color: '#fff', borderRadius: 6, padding: 10, marginBottom: 10},
  statusRow: {flexDirection: 'row', alignItems: 'center', marginBottom: 12},
  dot: {width: 10, height: 10, borderRadius: 5, marginRight: 6},
  statusText: {color: '#ccc', fontSize: 13},
  buttonRow: {flexDirection: 'row', gap: 10, marginBottom: 16},
  button: {flex: 1, padding: 14, borderRadius: 8, alignItems: 'center'},
  startBtn: {backgroundColor: '#2196F3'},
  stopBtn: {backgroundColor: '#F44336'},
  connectBtn: {backgroundColor: '#4CAF50'},
  buttonText: {color: '#fff', fontWeight: 'bold', fontSize: 16},
  sectionTitle: {color: '#fff', fontWeight: 'bold', marginBottom: 8},
  list: {flex: 1},
  notifCard: {backgroundColor: '#1E1E1E', borderRadius: 8, padding: 12, marginBottom: 8},
  notifApp: {color: '#2196F3', fontSize: 11, fontWeight: 'bold'},
  notifTitle: {color: '#fff', fontSize: 14, fontWeight: 'bold'},
  notifText: {color: '#ccc', fontSize: 13},
  notifTime: {color: '#666', fontSize: 11, marginTop: 4},
  empty: {color: '#555', textAlign: 'center', marginTop: 40},
});
