import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, ScrollView, TextInput, TouchableOpacity,
  Text, StyleSheet, KeyboardAvoidingView, Platform,
  Dimensions, Keyboard,
} from 'react-native';
import TerminalLine from './TerminalLine';

const TOOLBAR_KEYS = ['Tab', 'Ctrl-C', 'Ctrl-D', 'Ctrl-Z', '↑', '↓', 'Esc'];

export default function TerminalScreen({ wsUrl, onDisconnect }) {
  const [lines, setLines] = useState([]);
  const [inputText, setInputText] = useState('');
  const [connected, setConnected] = useState(false);
  const [status, setStatus] = useState('Connecting…');
  const [cols, setCols] = useState(80);

  const wsRef = useRef(null);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const bufferRef = useRef('');

  // Flush buffered output into lines on animation frame
  const flushBuffer = useCallback(() => {
    if (!bufferRef.current) return;
    const chunk = bufferRef.current;
    bufferRef.current = '';
    setLines((prev) => {
      const all = [...prev];
      // Append chunk to last line, then split on newlines
      const combined = (all.length ? all[all.length - 1] : '') + chunk;
      const split = combined.split('\n');
      return [...all.slice(0, -1), ...split];
    });
    scrollRef.current?.scrollToEnd({ animated: false });
  }, []);

  useEffect(() => {
    // Measure screen for cols
    const { width } = Dimensions.get('window');
    const estimatedCols = Math.floor(width / 7.8); // ~7.8px per char at font 13
    setCols(Math.max(40, estimatedCols));

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      setStatus('Connected');
      ws.send(JSON.stringify({ type: 'resize', cols: estimatedCols, rows: 40 }));
    };

    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        if (msg.type === 'output') {
          bufferRef.current += msg.data;
          requestAnimationFrame(flushBuffer);
        } else if (msg.type === 'exit') {
          setStatus(`Session ended (exit ${msg.code})`);
          setConnected(false);
          setLines((prev) => [...prev, `\r\n[Process exited with code ${msg.code}]`]);
        }
      } catch {}
    };

    ws.onerror = () => {
      setStatus('Connection error');
      setConnected(false);
    };

    ws.onclose = () => {
      setConnected(false);
      setStatus('Disconnected');
    };

    return () => {
      ws.close();
    };
  }, [wsUrl, flushBuffer]);

  const send = useCallback((data) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'input', data }));
    }
  }, []);

  const handleSubmit = useCallback(() => {
    send(inputText + '\n');
    setInputText('');
  }, [inputText, send]);

  const handleToolbarKey = useCallback((key) => {
    const map = {
      'Tab': '\t',
      'Ctrl-C': '\x03',
      'Ctrl-D': '\x04',
      'Ctrl-Z': '\x1a',
      '↑': '\x1b[A',
      '↓': '\x1b[B',
      'Esc': '\x1b',
    };
    if (map[key]) send(map[key]);
    inputRef.current?.focus();
  }, [send]);

  const handleKeyPress = useCallback((e) => {
    // Send backspace directly so the pty handles it
    if (e.nativeEvent.key === 'Backspace' && inputText === '') {
      send('\x7f');
    }
  }, [inputText, send]);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={0}
    >
      {/* Status bar */}
      <View style={styles.statusBar}>
        <View style={[styles.dot, connected ? styles.dotGreen : styles.dotRed]} />
        <Text style={styles.statusText}>{status}</Text>
        <TouchableOpacity onPress={onDisconnect} style={styles.disconnectBtn}>
          <Text style={styles.disconnectText}>✕</Text>
        </TouchableOpacity>
      </View>

      {/* Terminal output */}
      <ScrollView
        ref={scrollRef}
        style={styles.output}
        contentContainerStyle={styles.outputContent}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator
      >
        {lines.map((line, i) => (
          <TerminalLine key={i} text={line} />
        ))}
      </ScrollView>

      {/* Shortcut toolbar */}
      <ScrollView
        horizontal
        style={styles.toolbar}
        contentContainerStyle={styles.toolbarContent}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
      >
        {TOOLBAR_KEYS.map((k) => (
          <TouchableOpacity
            key={k}
            style={styles.toolbarKey}
            onPress={() => handleToolbarKey(k)}
          >
            <Text style={styles.toolbarKeyText}>{k}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Input row */}
      <View style={styles.inputRow}>
        <Text style={styles.prompt}>$</Text>
        <TextInput
          ref={inputRef}
          style={styles.input}
          value={inputText}
          onChangeText={setInputText}
          onSubmitEditing={handleSubmit}
          onKeyPress={handleKeyPress}
          returnKeyType="send"
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          blurOnSubmit={false}
          editable={connected}
          placeholderTextColor="#555"
          placeholder={connected ? '' : 'Not connected'}
          selectionColor="#58a6ff"
          keyboardAppearance="dark"
        />
        <TouchableOpacity
          style={[styles.sendBtn, !connected && styles.sendBtnDisabled]}
          onPress={handleSubmit}
          disabled={!connected}
        >
          <Text style={styles.sendBtnText}>↵</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0d1117',
  },
  statusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#161b22',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#30363d',
  },
  dot: {
    width: 8, height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  dotGreen: { backgroundColor: '#50fa7b' },
  dotRed: { backgroundColor: '#ff5555' },
  statusText: {
    color: '#8b949e',
    fontSize: 12,
    fontFamily: 'Courier New',
    flex: 1,
  },
  disconnectBtn: {
    padding: 4,
  },
  disconnectText: {
    color: '#ff5555',
    fontSize: 16,
    fontWeight: 'bold',
  },
  output: {
    flex: 1,
    backgroundColor: '#0d1117',
  },
  outputContent: {
    padding: 8,
    paddingBottom: 4,
  },
  toolbar: {
    backgroundColor: '#161b22',
    borderTopWidth: 1,
    borderTopColor: '#30363d',
    flexShrink: 0,
  },
  toolbarContent: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 6,
  },
  toolbarKey: {
    backgroundColor: '#21262d',
    borderRadius: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#30363d',
  },
  toolbarKeyText: {
    color: '#c9d1d9',
    fontFamily: 'Courier New',
    fontSize: 12,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#161b22',
    borderTopWidth: 1,
    borderTopColor: '#30363d',
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  prompt: {
    color: '#50fa7b',
    fontFamily: 'Courier New',
    fontSize: 16,
    marginRight: 8,
    fontWeight: 'bold',
  },
  input: {
    flex: 1,
    color: '#f8f8f2',
    fontFamily: 'Courier New',
    fontSize: 14,
    padding: 0,
    margin: 0,
  },
  sendBtn: {
    backgroundColor: '#238636',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginLeft: 8,
  },
  sendBtnDisabled: {
    backgroundColor: '#21262d',
  },
  sendBtnText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: 'bold',
  },
});
