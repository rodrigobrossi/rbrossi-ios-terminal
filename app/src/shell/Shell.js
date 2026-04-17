import * as FileSystem from 'expo-file-system';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

const HOME = FileSystem.documentDirectory;

// ─── helpers ────────────────────────────────────────────────────────────────

function c(code, text) { return `\x1b[${code}m${text}\x1b[0m`; }
const bold  = (t) => c('1', t);
const green = (t) => c('32', t);
const cyan  = (t) => c('36', t);
const red   = (t) => c('31', t);
const blue  = (t) => c('34', t);
const gray  = (t) => c('90', t);
const yellow = (t) => c('33', t);

function padEnd(str, len) { return str.length >= len ? str : str + ' '.repeat(len - str.length); }
function padStart(str, len) { return str.length >= len ? str : ' '.repeat(len - str.length) + str; }

function formatSize(bytes) {
  if (bytes === undefined || bytes === null) return '-';
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}K`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)}M`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(1)}G`;
}

// ─── Shell class ─────────────────────────────────────────────────────────────

export default class Shell {
  constructor() {
    this.cwd = HOME;
    this.history = [];
    this.env = {
      HOME,
      USER: 'mobile',
      SHELL: 'js-shell',
      TERM: 'xterm-color',
      PATH: '/usr/local/bin:/usr/bin:/bin',
    };
  }

  // Resolve any path to an absolute file:// URI
  resolvePath(p) {
    if (!p || p === '~') return HOME;
    if (p.startsWith('~/')) return HOME + p.slice(2);
    if (p.startsWith('file://')) return p.endsWith('/') ? p : p + '/';
    if (p.startsWith('/')) return 'file://' + p;
    // relative
    let base = this.cwd.endsWith('/') ? this.cwd : this.cwd + '/';
    return base + p;
  }

  displayPath(uri) {
    let p = uri.startsWith('file://') ? uri.slice(7) : uri;
    let h = HOME.startsWith('file://') ? HOME.slice(7) : HOME;
    h = h.endsWith('/') ? h : h + '/';
    p = p.endsWith('/') ? p : p + '/';
    if (p === h) return '~';
    if (p.startsWith(h)) return '~/' + p.slice(h.length).replace(/\/$/, '');
    return p.replace(/\/$/, '');
  }

  prompt() {
    return `${green(this.env.USER)}:${cyan(this.displayPath(this.cwd))}$ `;
  }

  parseArgs(line) {
    const args = [];
    let cur = '';
    let inQ = false, qChar = '';
    for (const c of line) {
      if (inQ) { if (c === qChar) inQ = false; else cur += c; }
      else if (c === '"' || c === "'") { inQ = true; qChar = c; }
      else if (c === ' ' || c === '\t') { if (cur) { args.push(cur); cur = ''; } }
      else cur += c;
    }
    if (cur) args.push(cur);
    return args;
  }

  async execute(line) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return '';

    // handle variable assignment: VAR=value
    if (/^\w+=/.test(trimmed) && !trimmed.includes(' ')) {
      const idx = trimmed.indexOf('=');
      this.env[trimmed.slice(0, idx)] = trimmed.slice(idx + 1);
      return '';
    }

    // expand $VAR
    const expanded = trimmed.replace(/\$(\w+)/g, (_, k) => this.env[k] ?? '');
    const [cmd, ...args] = this.parseArgs(expanded);

    this.history.push(trimmed);
    if (this.history.length > 200) this.history.shift();

    try {
      switch (cmd) {
        case 'ls':       return await this._ls(args);
        case 'cd':       return await this._cd(args);
        case 'pwd':      return this._pwd();
        case 'cat':      return await this._cat(args);
        case 'echo':     return this._echo(args);
        case 'printf':   return this._printf(args);
        case 'mkdir':    return await this._mkdir(args);
        case 'rm':       return await this._rm(args);
        case 'cp':       return await this._cp(args);
        case 'mv':       return await this._mv(args);
        case 'touch':    return await this._touch(args);
        case 'write':    return await this._write(args);
        case 'clear':    return '__CLEAR__';
        case 'history':  return this._history(args);
        case 'env':
        case 'printenv': return this._env(args);
        case 'export':   return this._export(args);
        case 'unset':    return this._unset(args);
        case 'uname':    return this._uname(args);
        case 'date':     return this._date();
        case 'whoami':   return this._whoami();
        case 'id':       return this._id();
        case 'df':       return await this._df();
        case 'du':       return await this._du(args);
        case 'stat':     return await this._stat(args);
        case 'find':     return await this._find(args);
        case 'grep':     return await this._grep(args);
        case 'wc':       return await this._wc(args);
        case 'head':     return await this._head(args);
        case 'tail':     return await this._tail(args);
        case 'sort':     return await this._sort(args);
        case 'uniq':     return await this._uniq(args);
        case 'cut':      return await this._cut(args);
        case 'tr':       return await this._tr(args);
        case 'base64':   return await this._base64(args);
        case 'md5':      return await this._md5(args);
        case 'help':
        case '?':        return this._help();
        case 'exit':
        case 'quit':     return '__EXIT__';
        default:
          return red(`${cmd}: command not found`) + '\n' + gray("Type 'help' for available commands.");
      }
    } catch (e) {
      return red(`${cmd}: ${e.message}`);
    }
  }

  // ── filesystem ─────────────────────────────────────────────────────────────

  async _ls(args) {
    const flags = args.filter(a => a.startsWith('-')).join('');
    const paths = args.filter(a => !a.startsWith('-'));
    const target = paths.length ? this.resolvePath(paths[0]) : this.cwd;
    const long = flags.includes('l');
    const all  = flags.includes('a');

    const info = await FileSystem.getInfoAsync(target);
    if (!info.exists) return red(`ls: ${paths[0] || '.'}: No such file or directory`);

    if (!info.isDirectory) {
      return long
        ? `${gray('-rw-r--r--')}  ${formatSize(info.size ?? 0)}  ${cyan(paths[0])}`
        : cyan(paths[0] || this.displayPath(target));
    }

    let entries = await FileSystem.readDirectoryAsync(target);
    if (!all) entries = entries.filter(e => !e.startsWith('.'));
    entries.sort();

    if (!long) {
      // columnar layout — group dirs and files
      const infos = await Promise.all(
        entries.map(e => FileSystem.getInfoAsync(
          (target.endsWith('/') ? target : target + '/') + e
        ))
      );
      return entries.map((e, i) => infos[i].isDirectory ? blue(bold(e + '/')) : e).join('  ');
    }

    const lines = await Promise.all(entries.map(async (e) => {
      const ep = (target.endsWith('/') ? target : target + '/') + e;
      const inf = await FileSystem.getInfoAsync(ep);
      const type = inf.isDirectory ? 'd' : '-';
      const perm = inf.isDirectory ? 'rwxr-xr-x' : 'rw-r--r--';
      const sz = padStart(formatSize(inf.size ?? 0), 6);
      const name = inf.isDirectory ? blue(bold(e + '/')) : e;
      return `${gray(type + perm)}  ${sz}  ${name}`;
    }));
    return lines.join('\n');
  }

  async _cd(args) {
    const dest = args[0] ? this.resolvePath(args[0]) : HOME;
    const info = await FileSystem.getInfoAsync(dest);
    if (!info.exists) return red(`cd: ${args[0]}: No such file or directory`);
    if (!info.isDirectory) return red(`cd: ${args[0]}: Not a directory`);
    this.cwd = dest.endsWith('/') ? dest : dest + '/';
    return '';
  }

  _pwd() { return this.cwd.startsWith('file://') ? this.cwd.slice(7) : this.cwd; }

  async _cat(args) {
    if (!args.length) return red('cat: missing file operand');
    const out = [];
    for (const a of args) {
      const p = this.resolvePath(a);
      const info = await FileSystem.getInfoAsync(p);
      if (!info.exists) { out.push(red(`cat: ${a}: No such file or directory`)); continue; }
      if (info.isDirectory) { out.push(red(`cat: ${a}: Is a directory`)); continue; }
      out.push(await FileSystem.readAsStringAsync(p));
    }
    return out.join('\n');
  }

  async _mkdir(args) {
    const flags = args.filter(a => a.startsWith('-')).join('');
    const dirs  = args.filter(a => !a.startsWith('-'));
    for (const d of dirs) {
      const p = this.resolvePath(d);
      await FileSystem.makeDirectoryAsync(p, { intermediates: flags.includes('p') });
    }
    return '';
  }

  async _rm(args) {
    const flags = args.filter(a => a.startsWith('-')).join('');
    const paths = args.filter(a => !a.startsWith('-'));
    if (!paths.length) return red('rm: missing operand');
    for (const a of paths) {
      const p = this.resolvePath(a);
      const info = await FileSystem.getInfoAsync(p);
      if (!info.exists) {
        if (!flags.includes('f')) return red(`rm: ${a}: No such file or directory`);
        continue;
      }
      if (info.isDirectory && !flags.includes('r') && !flags.includes('R')) {
        return red(`rm: ${a}: is a directory (use -r to remove)`);
      }
      await FileSystem.deleteAsync(p, { idempotent: true });
    }
    return '';
  }

  async _cp(args) {
    if (args.length < 2) return red('cp: missing destination');
    const src = this.resolvePath(args[0]);
    const dst = this.resolvePath(args[1]);
    await FileSystem.copyAsync({ from: src, to: dst });
    return '';
  }

  async _mv(args) {
    if (args.length < 2) return red('mv: missing destination');
    const src = this.resolvePath(args[0]);
    const dst = this.resolvePath(args[1]);
    await FileSystem.moveAsync({ from: src, to: dst });
    return '';
  }

  async _touch(args) {
    if (!args.length) return red('touch: missing file operand');
    for (const a of args) {
      const p = this.resolvePath(a);
      const info = await FileSystem.getInfoAsync(p);
      if (!info.exists) await FileSystem.writeAsStringAsync(p, '');
    }
    return '';
  }

  async _write(args) {
    // write <file> <content...>
    if (args.length < 2) return red('write: usage: write <file> <content>');
    const p = this.resolvePath(args[0]);
    const content = args.slice(1).join(' ');
    await FileSystem.writeAsStringAsync(p, content);
    return '';
  }

  async _stat(args) {
    if (!args.length) return red('stat: missing operand');
    const out = [];
    for (const a of args) {
      const p = this.resolvePath(a);
      const info = await FileSystem.getInfoAsync(p, { size: true, md5: false });
      if (!info.exists) { out.push(red(`stat: ${a}: No such file or directory`)); continue; }
      out.push(
        `  ${bold('File:')} ${a}\n` +
        `  ${bold('Type:')} ${info.isDirectory ? 'directory' : 'regular file'}\n` +
        `  ${bold('Size:')} ${info.size ?? 'unknown'}\n` +
        `  ${bold('URI:')}  ${info.uri}`
      );
    }
    return out.join('\n');
  }

  async _find(args) {
    const startPath = args[0] ? this.resolvePath(args[0]) : this.cwd;
    const nameFlag = args.indexOf('-name');
    const pattern  = nameFlag >= 0 ? args[nameFlag + 1] : null;

    const results = [];
    const walk = async (dir) => {
      let entries;
      try { entries = await FileSystem.readDirectoryAsync(dir); } catch { return; }
      for (const e of entries) {
        const full = (dir.endsWith('/') ? dir : dir + '/') + e;
        if (!pattern || e.includes(pattern.replace(/\*/g, ''))) results.push(full);
        const inf = await FileSystem.getInfoAsync(full);
        if (inf.isDirectory) await walk(full);
      }
    };
    await walk(startPath);
    return results.map(r => this.displayPath(r)).join('\n') || gray('(no results)');
  }

  async _du(args) {
    const flags = args.filter(a => a.startsWith('-')).join('');
    const paths = args.filter(a => !a.startsWith('-'));
    const target = paths.length ? this.resolvePath(paths[0]) : this.cwd;

    const calcSize = async (uri) => {
      const info = await FileSystem.getInfoAsync(uri, { size: true });
      if (!info.isDirectory) return info.size ?? 0;
      let total = 0;
      try {
        const entries = await FileSystem.readDirectoryAsync(uri);
        for (const e of entries) {
          total += await calcSize((uri.endsWith('/') ? uri : uri + '/') + e);
        }
      } catch {}
      return total;
    };

    const size = await calcSize(target);
    return `${padStart(formatSize(size), 6)}  ${this.displayPath(target)}`;
  }

  async _df() {
    const info = await FileSystem.getFreeDiskStorageAsync();
    const total = await FileSystem.getTotalDiskCapacityAsync();
    const used = total - info;
    const pct = Math.round((used / total) * 100);
    const bar = '█'.repeat(Math.floor(pct / 5)) + '░'.repeat(20 - Math.floor(pct / 5));
    return [
      `${bold('Filesystem')}  ${padStart('Size', 8)}  ${padStart('Used', 8)}  ${padStart('Free', 8)}  Use%`,
      `${gray('/dev/root')}   ${padStart(formatSize(total), 8)}  ${padStart(formatSize(used), 8)}  ${padStart(formatSize(info), 8)}  ${yellow(pct + '%')}`,
      '',
      `[${cyan(bar)}] ${pct}% used`,
    ].join('\n');
  }

  // ── text processing ─────────────────────────────────────────────────────────

  async _readInput(arg) {
    if (!arg) return '';
    const p = this.resolvePath(arg);
    return FileSystem.readAsStringAsync(p);
  }

  async _grep(args) {
    const flags = args.filter(a => a.startsWith('-')).join('');
    const noFlags = args.filter(a => !a.startsWith('-'));
    const [pattern, ...files] = noFlags;
    if (!pattern) return red('grep: missing pattern');

    const re = new RegExp(pattern, flags.includes('i') ? 'i' : '');
    const out = [];
    for (const f of files) {
      const text = await this._readInput(f);
      text.split('\n').forEach((line, i) => {
        if (re.test(line)) {
          const prefix = files.length > 1 ? cyan(f) + ':' : '';
          const numbered = flags.includes('n') ? gray(String(i + 1)) + ':' : '';
          out.push(prefix + numbered + line.replace(re, m => yellow(m)));
        }
      });
    }
    return out.length ? out.join('\n') : '';
  }

  async _wc(args) {
    const flags = args.filter(a => a.startsWith('-')).join('');
    const files = args.filter(a => !a.startsWith('-'));
    if (!files.length) return red('wc: missing file operand');
    const out = [];
    for (const f of files) {
      const text = await this._readInput(f);
      const lines = text.split('\n').length - 1;
      const words = text.trim().split(/\s+/).filter(Boolean).length;
      const bytes = new TextEncoder().encode(text).length;
      if (!flags || flags.includes('l')) out.push(`${padStart(String(lines), 4)} ${padStart(String(words), 8)} ${padStart(String(bytes), 8)}  ${f}`);
    }
    return out.join('\n');
  }

  async _head(args) {
    const n = args.includes('-n') ? parseInt(args[args.indexOf('-n') + 1]) : 10;
    const f = args.filter(a => !a.startsWith('-') && isNaN(Number(a))).pop();
    if (!f) return red('head: missing file operand');
    const text = await this._readInput(f);
    return text.split('\n').slice(0, n).join('\n');
  }

  async _tail(args) {
    const n = args.includes('-n') ? parseInt(args[args.indexOf('-n') + 1]) : 10;
    const f = args.filter(a => !a.startsWith('-') && isNaN(Number(a))).pop();
    if (!f) return red('tail: missing file operand');
    const text = await this._readInput(f);
    return text.split('\n').slice(-n).join('\n');
  }

  async _sort(args) {
    const flags = args.filter(a => a.startsWith('-')).join('');
    const f = args.filter(a => !a.startsWith('-')).pop();
    if (!f) return red('sort: missing file operand');
    const text = await this._readInput(f);
    let lines = text.split('\n').filter(Boolean);
    if (flags.includes('r')) lines.reverse(); else lines.sort();
    if (flags.includes('u')) lines = [...new Set(lines)];
    return lines.join('\n');
  }

  async _uniq(args) {
    const f = args.filter(a => !a.startsWith('-')).pop();
    if (!f) return red('uniq: missing file operand');
    const text = await this._readInput(f);
    const lines = text.split('\n');
    return lines.filter((l, i) => l !== lines[i - 1]).join('\n');
  }

  async _cut(args) {
    const dIdx = args.indexOf('-d');
    const fIdx = args.indexOf('-f');
    const delim = dIdx >= 0 ? (args[dIdx + 1] ?? '\t') : '\t';
    const fields = fIdx >= 0 ? (args[fIdx + 1] ?? '1').split(',').map(Number) : [1];
    const f = args.filter(a => !a.startsWith('-')).pop();
    if (!f) return red('cut: missing file operand');
    const text = await this._readInput(f);
    return text.split('\n').map(line => {
      const cols = line.split(delim);
      return fields.map(n => cols[n - 1] ?? '').join(delim);
    }).join('\n');
  }

  async _tr(args) {
    const files = args.filter(a => !a.startsWith('-'));
    const [set1, set2] = files;
    if (!set1) return red('tr: missing argument');
    const f = args[args.length - 1];
    const text = set2 ? await this._readInput(f) : '';
    if (!text) return red('tr: no input file');
    let out = text;
    for (let i = 0; i < set1.length; i++) {
      out = out.split(set1[i]).join(set2?.[i] ?? '');
    }
    return out;
  }

  async _base64(args) {
    const flags = args.filter(a => a.startsWith('-')).join('');
    const f = args.filter(a => !a.startsWith('-')).pop();
    if (!f) return red('base64: missing file operand');
    const text = await this._readInput(f);
    return flags.includes('d')
      ? atob(text.trim())
      : btoa(text);
  }

  async _md5(args) {
    const f = args.filter(a => !a.startsWith('-')).pop();
    if (!f) return red('md5: missing file operand');
    const p = this.resolvePath(f);
    const info = await FileSystem.getInfoAsync(p, { md5: true });
    return info.md5 ? `MD5 (${f}) = ${info.md5}` : red('md5: not supported');
  }

  // ── text / output ──────────────────────────────────────────────────────────

  _echo(args) {
    const flags = args.filter(a => a.startsWith('-'));
    const text  = args.filter(a => !a.startsWith('-')).join(' ');
    const noNL  = flags.includes('-n');
    return text.replace(/\\n/g, '\n').replace(/\\t/g, '\t') + (noNL ? '' : '');
  }

  _printf(args) {
    const fmt = args[0] ?? '';
    const vals = args.slice(1);
    let i = 0;
    return fmt
      .replace(/\\n/g, '\n')
      .replace(/\\t/g, '\t')
      .replace(/%s/g, () => vals[i++] ?? '')
      .replace(/%d/g, () => parseInt(vals[i++]) || 0);
  }

  // ── system info ────────────────────────────────────────────────────────────

  _uname(args) {
    const all = args.join('').includes('a');
    const sys  = `${Platform.OS === 'ios' ? 'Darwin' : 'Linux'}`;
    const arch = `${Device.supportedCpuArchitectures?.[0] ?? 'arm64'}`;
    const ver  = `${Device.osVersion ?? 'unknown'}`;
    if (all) return `${sys} ${Device.deviceName ?? 'iPhone'} ${ver} ${arch}`;
    return sys;
  }

  _date() { return new Date().toString(); }

  _whoami() { return this.env.USER; }

  _id() {
    return `uid=501(${this.env.USER}) gid=20(staff) groups=20(staff),12(everyone)`;
  }

  // ── environment ────────────────────────────────────────────────────────────

  _env(args) {
    if (args.length) return this.env[args[0]] ?? '';
    return Object.entries(this.env).map(([k, v]) => `${green(k)}=${v}`).join('\n');
  }

  _export(args) {
    for (const a of args) {
      const idx = a.indexOf('=');
      if (idx < 0) continue;
      this.env[a.slice(0, idx)] = a.slice(idx + 1);
    }
    return '';
  }

  _unset(args) {
    for (const a of args) delete this.env[a];
    return '';
  }

  // ── history ────────────────────────────────────────────────────────────────

  _history(args) {
    const n = parseInt(args[0]) || this.history.length;
    return this.history
      .slice(-n)
      .map((h, i) => `${gray(padStart(String(this.history.length - n + i + 1), 4))}  ${h}`)
      .join('\n');
  }

  // ── help ───────────────────────────────────────────────────────────────────

  _help() {
    const cmds = [
      ['ls [-la] [path]',        'List directory contents'],
      ['cd [path]',              'Change directory'],
      ['pwd',                    'Print working directory'],
      ['cat <file>',             'Print file contents'],
      ['echo <text>',            'Print text'],
      ['printf <fmt> [args]',    'Formatted print'],
      ['touch <file>',           'Create empty file'],
      ['write <file> <content>', 'Write text to file'],
      ['mkdir [-p] <dir>',       'Make directory'],
      ['rm [-rf] <path>',        'Remove file or directory'],
      ['cp <src> <dst>',         'Copy file'],
      ['mv <src> <dst>',         'Move / rename'],
      ['stat <path>',            'File info'],
      ['find [path] [-name pat]','Find files'],
      ['du [path]',              'Disk usage of path'],
      ['df',                     'Disk space info'],
      ['grep [-in] <pat> <file>','Search in file'],
      ['wc <file>',              'Word / line count'],
      ['head [-n N] <file>',     'First N lines'],
      ['tail [-n N] <file>',     'Last N lines'],
      ['sort [-ru] <file>',      'Sort lines'],
      ['uniq <file>',            'Remove duplicate lines'],
      ['cut -d D -f F <file>',   'Cut fields'],
      ['tr <set1> <set2> <file>','Translate characters'],
      ['base64 [-d] <file>',     'Base64 encode / decode'],
      ['md5 <file>',             'MD5 checksum'],
      ['uname [-a]',             'System info'],
      ['date',                   'Current date/time'],
      ['whoami',                 'Current user'],
      ['id',                     'User identity'],
      ['env [VAR]',              'Print environment'],
      ['export VAR=val',         'Set env variable'],
      ['unset VAR',              'Unset variable'],
      ['history [n]',            'Command history'],
      ['clear',                  'Clear screen'],
      ['help',                   'Show this help'],
    ];
    const w = Math.max(...cmds.map(([c]) => c.length));
    const header = bold(cyan(' iOS Terminal — Available Commands\n'));
    const divider = gray('─'.repeat(w + 28) + '\n');
    return header + divider + cmds.map(([c, d]) => `  ${cyan(padEnd(c, w))}  ${gray(d)}`).join('\n');
  }
}
