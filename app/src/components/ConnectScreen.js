import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform,
} from 'react-native';

export default function ConnectScreen({ onConnect }) {
  const [host, setHost] = useState('');
  const [port, setPort] = useState('3000');
  const [error, setError] = useState('');

  const handleConnect = () => {
    const h = host.trim();
    const p = port.trim();
    if (!h) { setError('Enter a host IP or hostname'); return; }
    if (!p || isNaN(Number(p))) { setError('Enter a valid port'); return; }
    setError('');
    onConnect(`ws://${h}:${p}`);
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.card}>
        <Text style={styles.title}>iOS Terminal</Text>
        <Text style={styles.subtitle}>Connect to your shell server</Text>

        <Text style={styles.label}>Host / IP</Text>
        <TextInput
          style={styles.input}
          value={host}
          onChangeText={setHost}
          placeholder="192.168.1.100"
          placeholderTextColor="#555"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />

        <Text style={styles.label}>Port</Text>
        <TextInput
          style={styles.input}
          value={port}
          onChangeText={setPort}
          placeholder="3000"
          placeholderTextColor="#555"
          keyboardType="number-pad"
        />

        {!!error && <Text style={styles.error}>{error}</Text>}

        <TouchableOpacity style={styles.button} onPress={handleConnect}>
          <Text style={styles.buttonText}>Connect</Text>
        </TouchableOpacity>

        <Text style={styles.hint}>
          Start the server on your machine:{'\n'}
          {'  '}cd server && npm install && npm start
        </Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0d1117',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: '#161b22',
    borderRadius: 12,
    padding: 24,
    borderWidth: 1,
    borderColor: '#30363d',
  },
  title: {
    color: '#58a6ff',
    fontSize: 28,
    fontWeight: 'bold',
    fontFamily: 'Courier New',
    marginBottom: 4,
  },
  subtitle: {
    color: '#8b949e',
    fontSize: 13,
    marginBottom: 24,
    fontFamily: 'Courier New',
  },
  label: {
    color: '#8b949e',
    fontSize: 12,
    marginBottom: 6,
    fontFamily: 'Courier New',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  input: {
    backgroundColor: '#0d1117',
    borderWidth: 1,
    borderColor: '#30363d',
    borderRadius: 6,
    color: '#f8f8f2',
    fontFamily: 'Courier New',
    fontSize: 16,
    padding: 12,
    marginBottom: 16,
  },
  error: {
    color: '#ff5555',
    fontSize: 13,
    fontFamily: 'Courier New',
    marginBottom: 12,
  },
  button: {
    backgroundColor: '#238636',
    borderRadius: 6,
    padding: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
    fontFamily: 'Courier New',
  },
  hint: {
    color: '#6e7681',
    fontSize: 11,
    fontFamily: 'Courier New',
    marginTop: 20,
    lineHeight: 18,
  },
});
