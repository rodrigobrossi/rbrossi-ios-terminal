# iOS Terminal

A real terminal emulator for iOS built with React Native (Expo). Connect to any machine running the included WebSocket shell server and interact with the OS from your phone.

## Architecture

```
iPhone (Expo app)  ──WebSocket──▶  server/  (Node.js + node-pty)
                                        │
                                        └─▶  bash / zsh shell
```

## Quick Start

### 1. Start the server (on the machine you want to control)

```bash
cd server
npm install
npm start
```

The server listens on port `3000` by default. Find your machine's local IP:

```bash
# macOS / Linux
ifconfig | grep "inet " | grep -v 127.0.0.1
```

### 2. Run the iOS app

```bash
cd app
npm install
npm start        # opens Expo Dev Tools
```

Scan the QR code with **Expo Go** (free, App Store). On the connect screen enter your machine's IP and port `3000`.

### 3. Build standalone IPA (optional)

```bash
cd app
npx eas build --platform ios
```

Requires an [Expo account](https://expo.dev) and Apple Developer account for TestFlight / App Store distribution.

## Features

- Full PTY (pseudo-terminal) — interactive programs (vim, top, python REPL) work
- ANSI colour rendering
- Shortcut toolbar: Tab, Ctrl-C, Ctrl-D, Ctrl-Z, arrow keys, Esc
- Terminal resize synced to device screen width
- Dark theme (Dracula-inspired)

## Server environment variables

| Variable | Default   | Description          |
|----------|-----------|----------------------|
| PORT     | 3000      | WebSocket server port |
| HOST     | 0.0.0.0   | Bind address         |

```bash
PORT=8080 npm start
```

## Security

The server grants a full shell to any WebSocket client — **run it only on a trusted local network**. For remote access, tunnel through SSH:

```bash
ssh -L 3000:localhost:3000 user@remote-host
```

Then connect the app to `127.0.0.1:3000`.
