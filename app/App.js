import React, { useState } from 'react';
import { SafeAreaView, StatusBar, StyleSheet } from 'react-native';
import ConnectScreen from './src/components/ConnectScreen';
import TerminalScreen from './src/components/TerminalScreen';

export default function App() {
  const [wsUrl, setWsUrl] = useState(null);

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="#0d1117" />
      {wsUrl ? (
        <TerminalScreen
          wsUrl={wsUrl}
          onDisconnect={() => setWsUrl(null)}
        />
      ) : (
        <ConnectScreen onConnect={setWsUrl} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0d1117',
  },
});
