import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View, TextInput, ScrollView, TouchableOpacity,
  Text, StyleSheet, KeyboardAvoidingView, Platform,
  Dimensions,
} from 'react-native';
import Shell from '../shell/Shell';
import TerminalLine from './TerminalLine';

const TOOLBAR = ['Tab', '↑', '↓', 'Ctrl-C', 'Ctrl-D', 'Esc'];

const shell = new Shell();

const WELCOME = [
  '\x1b[36m╔══════════════════════════════════════╗\x1b[0m',
  '\x1b[36m║  \x1b[1miOS Terminal\x1b[0m\x1b[36m  — on-device shell     ║\x1b[0m',
  '\x1b[36m╚══════════════════════════════════════╝\x1b[0m',
  '\x1b[90mType \x1b[32mhelp\x1b[90m for available commands.\x1b[0m',
  '',
];

export default function Terminal() {
  const [lines, setLines] = useState(WELCOME);
  const [input, setInput]  = useState('');
  const [prompt, setPrompt] = useState(shell.prompt());
  const [histIdx, setHistIdx] = useState(-1);
  const [busy, setBusy] = useState(false);

  const scrollRef = useRef(null);
  const inputRef  = useRef(null);

  const append = useCallback((...newLines) => {
    setLines(prev => [...prev, ...newLines]);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: false }), 50);
  }, []);

  const runCommand = useCallback(async (cmd) => {
    const trimmed = cmd.trim();
    // Echo the command line
    append(prompt + '\x1b[1m' + trimmed + '\x1b[0m');
    setInput('');
    setHistIdx(-1);

    if (!trimmed) { setPrompt(shell.prompt()); return; }

    setBusy(true);
    const result = await shell.execute(trimmed);
    setBusy(false);

    if (result === '__CLEAR__') {
      setLines([]);
    } else if (result === '__EXIT__') {
      append('\x1b[90mSession ended. Restart the app to start a new session.\x1b[0m');
    } else if (result) {
      append(...result.split('\n'));
    }

    setPrompt(shell.prompt());
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: false }), 60);
  }, [prompt, append]);

  const handleSubmit = useCallback(() => {
    if (busy) return;
    runCommand(input);
  }, [input, busy, runCommand]);

  const handleToolbar = useCallback((key) => {
    if (key === '↑') {
      const next = histIdx + 1;
      if (next < shell.history.length) {
        const h = shell.history[shell.history.length - 1 - next];
        setInput(h);
        setHistIdx(next);
      }
    } else if (key === '↓') {
      const next = histIdx - 1;
      if (next < 0) { setInput(''); setHistIdx(-1); }
      else { setInput(shell.history[shell.history.length - 1 - next]); setHistIdx(next); }
    } else if (key === 'Tab') {
      // Basic tab: complete path in last token
      setInput(prev => prev + '  ');
    } else if (key === 'Ctrl-C') {
      append(prompt + '\x1b[1m' + input + '\x1b[0m', '^C');
      setInput('');
      setHistIdx(-1);
    } else if (key === 'Ctrl-D') {
      append(prompt + 'exit');
      append('\x1b[90mUse Ctrl-C to interrupt a command.\x1b[0m');
    } else if (key === 'Esc') {
      setInput('');
    }
    inputRef.current?.focus();
  }, [histIdx, input, prompt, append]);

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* output */}
      <ScrollView
        ref={scrollRef}
        style={styles.output}
        contentContainerStyle={styles.outputContent}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator
      >
        {lines.map((l, i) => <TerminalLine key={i} text={l} />)}

        {/* inline current prompt */}
        <Text style={styles.inlinePrompt} selectable={false}>
          <TerminalLine text={prompt} />
          <Text style={styles.inlineCursor}>{input}</Text>
          <Text style={styles.cursor}> </Text>
        </Text>
      </ScrollView>

      {/* shortcut toolbar */}
      <ScrollView
        horizontal
        style={styles.toolbar}
        contentContainerStyle={styles.toolbarContent}
        keyboardShouldPersistTaps="always"
        showsHorizontalScrollIndicator={false}
      >
        {TOOLBAR.map(k => (
          <TouchableOpacity key={k} style={styles.key} onPress={() => handleToolbar(k)}>
            <Text style={styles.keyText}>{k}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* hidden input — captures keyboard */}
      <View style={styles.hiddenInputRow}>
        <TextInput
          ref={inputRef}
          style={styles.hiddenInput}
          value={input}
          onChangeText={v => { setInput(v); setHistIdx(-1); }}
          onSubmitEditing={handleSubmit}
          returnKeyType="send"
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          blurOnSubmit={false}
          keyboardAppearance="dark"
          editable={!busy}
          caretHidden
        />
        <TouchableOpacity
          style={[styles.sendBtn, busy && styles.sendBtnBusy]}
          onPress={handleSubmit}
          disabled={busy}
        >
          <Text style={styles.sendBtnText}>{busy ? '…' : '↵'}</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0d1117',
  },
  output: {
    flex: 1,
    backgroundColor: '#0d1117',
  },
  outputContent: {
    padding: 8,
    paddingBottom: 4,
  },
  inlinePrompt: {
    fontFamily: 'Courier New',
    fontSize: 13,
    color: '#f8f8f2',
    lineHeight: 20,
    flexWrap: 'wrap',
  },
  inlineCursor: {
    color: '#f8f8f2',
    fontFamily: 'Courier New',
    fontSize: 13,
  },
  cursor: {
    backgroundColor: '#58a6ff',
    color: '#0d1117',
    fontFamily: 'Courier New',
    fontSize: 13,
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
  key: {
    backgroundColor: '#21262d',
    borderRadius: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#30363d',
  },
  keyText: {
    color: '#c9d1d9',
    fontFamily: 'Courier New',
    fontSize: 12,
  },
  hiddenInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#161b22',
    borderTopWidth: 1,
    borderTopColor: '#30363d',
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  hiddenInput: {
    flex: 1,
    color: 'transparent',
    fontSize: 14,
    height: 36,
  },
  sendBtn: {
    backgroundColor: '#238636',
    borderRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    marginLeft: 6,
  },
  sendBtnBusy: {
    backgroundColor: '#21262d',
  },
  sendBtnText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
});
