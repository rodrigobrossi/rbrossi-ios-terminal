import React from 'react';
import { Text, StyleSheet } from 'react-native';

// Maps basic ANSI color codes to React Native colors
const ANSI_COLORS = {
  30: '#000000', 31: '#ff5555', 32: '#50fa7b', 33: '#f1fa8c',
  34: '#6272a4', 35: '#ff79c6', 36: '#8be9fd', 37: '#f8f8f2',
  90: '#6272a4', 91: '#ff6e6e', 92: '#69ff94', 93: '#ffffa5',
  94: '#d6acff', 95: '#ff92df', 96: '#a4ffff', 97: '#ffffff',
};

function parseAnsi(text) {
  const segments = [];
  // Strip carriage returns
  text = text.replace(/\r/g, '');
  const re = /\x1b\[([0-9;]*)m/g;
  let last = 0;
  let currentColor = null;
  let bold = false;
  let match;

  while ((match = re.exec(text)) !== null) {
    if (match.index > last) {
      segments.push({ text: text.slice(last, match.index), color: currentColor, bold });
    }
    const codes = match[1].split(';').map(Number);
    for (const code of codes) {
      if (code === 0) { currentColor = null; bold = false; }
      else if (code === 1) { bold = true; }
      else if (ANSI_COLORS[code]) { currentColor = ANSI_COLORS[code]; }
    }
    last = re.lastIndex;
  }

  if (last < text.length) {
    segments.push({ text: text.slice(last), color: currentColor, bold });
  }

  return segments;
}

export default function TerminalLine({ text }) {
  const segments = parseAnsi(text);
  return (
    <Text style={styles.line} selectable>
      {segments.map((seg, i) => (
        <Text
          key={i}
          style={[
            styles.text,
            seg.color ? { color: seg.color } : null,
            seg.bold ? styles.bold : null,
          ]}
        >
          {seg.text}
        </Text>
      ))}
    </Text>
  );
}

const styles = StyleSheet.create({
  line: {
    fontFamily: 'Courier New',
    fontSize: 13,
    lineHeight: 18,
    color: '#f8f8f2',
  },
  text: {
    fontFamily: 'Courier New',
    fontSize: 13,
    color: '#f8f8f2',
  },
  bold: {
    fontWeight: 'bold',
  },
});
