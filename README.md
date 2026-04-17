# iOS Terminal

A self-contained terminal app for iPhone and iPad, built with React Native (Expo).  
No server, no SSH — the shell runs entirely on the device.

## Features

- **On-device shell** — no backend required
- **File system access** — browse, create, read, and edit files in the app sandbox
- **30+ commands** — ls, cat, grep, find, df, sort, base64, md5, and more
- **ANSI colour** output
- **Command history** — navigate with ↑ ↓ toolbar buttons
- **Dark theme**

## Commands

| Category      | Commands |
|---------------|----------|
| Navigation    | `ls`, `cd`, `pwd` |
| Files         | `cat`, `touch`, `write`, `mkdir`, `rm`, `cp`, `mv`, `stat` |
| Search        | `find`, `grep` |
| Text tools    | `head`, `tail`, `wc`, `sort`, `uniq`, `cut`, `tr` |
| Encoding      | `base64`, `md5` |
| System        | `uname`, `date`, `whoami`, `id`, `df`, `du` |
| Environment   | `env`, `export`, `unset` |
| Shell         | `echo`, `printf`, `history`, `clear`, `help` |

> **Note:** iOS apps are sandboxed. The working directory is scoped to the app's  
> document storage (`~/Documents`). System directories are not accessible without jailbreak.

## Quick Start

```bash
cd app
npm install
npm start       # opens Expo Dev Tools
```

Install **Expo Go** (free, App Store), scan the QR code. The terminal opens immediately.

## Build a standalone app

```bash
cd app
npx eas build --platform ios
```

Requires an [Expo account](https://expo.dev) and Apple Developer account.

## Project structure

```
app/
├── App.js
├── app.json
├── src/
│   ├── components/
│   │   ├── Terminal.js       # main UI
│   │   └── TerminalLine.js   # ANSI colour renderer
│   └── shell/
│       └── Shell.js          # command interpreter
server/                       # (optional) remote shell server — see server/README
```
