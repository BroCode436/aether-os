import React, { useEffect, useRef, useState } from 'react';
import { APPS } from '../../constants/apps';
import { useOS } from '../../context/OSContext';
import {
  fetchPublicIp,
  fetchWeather,
  fetchWikiSummary,
  measureLatencyMs,
} from '../../services/network';
import { formatBytes, getBaseName, getParentPath, normalizePath } from '../../services/vfs';
import { AppId, VfsNode, WindowInstance } from '../../types/os';
import styles from './Terminal.module.css';

interface TerminalProps {
  win: WindowInstance;
}

interface OutputEntry {
  id: number;
  text: string;
  tone?: 'normal' | 'info' | 'error' | 'success' | 'dir';
}

const COMMANDS = [
  'help',
  'ls',
  'cd',
  'pwd',
  'mkdir',
  'touch',
  'cat',
  'echo',
  'rm',
  'mv',
  'cp',
  'tree',
  'find',
  'grep',
  'head',
  'tail',
  'wc',
  'clear',
  'date',
  'whoami',
  'uname',
  'history',
  'open',
  'theme',
  'notify',
  'curl',
  'wget',
  'ping',
  'weather',
  'wiki',
  'net',
  'ip',
  'wifi',
  'exit',
];

function tokenizeCommand(input: string): string[] {
  const tokens: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;
  let escaping = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (escaping) {
      current += ch;
      escaping = false;
      continue;
    }
    if (ch === '\\' && quote !== "'") {
      escaping = true;
      continue;
    }
    if ((ch === '"' || ch === "'") && !quote) {
      quote = ch;
      continue;
    }
    if (ch === quote) {
      quote = null;
      continue;
    }
    if (/\s/.test(ch) && !quote) {
      if (current.length > 0) {
        tokens.push(current);
        current = '';
      }
      continue;
    }
    current += ch;
  }

  if (current.length > 0) tokens.push(current);
  return tokens;
}

export const Terminal: React.FC<TerminalProps> = ({ win }) => {
  const {
    isOnline,
    vfsNodes,
    getNodeByPath,
    getChildren,
    createFile,
    createFolder,
    renameNode,
    moveNode,
    copyNode,
    writeFileContent,
    deleteNode,
    openApp,
    openVfsNode,
    closeWindow,
    updateSettings,
    pushNotification,
  } = useOS();

  const initialCwd = (win.launchData?.initialCwd as string) || '/home/user';
  const [cwd, setCwd] = useState(initialCwd);
  const [input, setInput] = useState('');
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [histCursor, setHistCursor] = useState<number>(-1);
  const [isBusy, setIsBusy] = useState(false);
  const [entries, setEntries] = useState<OutputEntry[]>([
    {
      id: 1,
      text: 'AetherOS Shell v1.0.0 — type "help" for available commands.',
      tone: 'info',
    },
  ]);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const nextIdRef = useRef(2);

  const appendLines = (lines: Array<{ text: string; tone?: OutputEntry['tone'] }>) => {
    setEntries((prev) => [
      ...prev,
      ...lines.map((l) => ({ id: nextIdRef.current++, text: l.text, tone: l.tone })),
    ]);
  };

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [entries]);

  const formatPromptPath = (p: string) => {
    if (p === '/home/user') return '~';
    if (p.startsWith('/home/user/')) return '~/' + p.slice('/home/user/'.length);
    return p;
  };

  const runSingleCommand = async (rawCmd: string, workingDir: string): Promise<string> => {
    const trimmed = rawCmd.trim();
    if (!trimmed) return workingDir;

    const tokens = tokenizeCommand(trimmed);
    if (tokens.length === 0) return workingDir;

    // Handle > and >> redirection
    let redirectMode: 'overwrite' | 'append' | null = null;
    let redirectTarget: string | null = null;
    const redirIdx = tokens.findIndex((t) => t === '>' || t === '>>');
    let cmdTokens = tokens;
    if (redirIdx !== -1) {
      redirectMode = tokens[redirIdx] === '>>' ? 'append' : 'overwrite';
      redirectTarget = tokens[redirIdx + 1] ?? null;
      cmdTokens = tokens.slice(0, redirIdx);
    }

    const cmd = cmdTokens[0];
    const args = cmdTokens.slice(1);
    const outBuffer: Array<{ text: string; tone?: OutputEntry['tone'] }> = [];
    const print = (text: string, tone: OutputEntry['tone'] = 'normal') => {
      outBuffer.push({ text, tone });
    };

    let nextDir = workingDir;

    switch (cmd) {
      case 'help': {
        print('Built-in Commands:', 'info');
        print('  ls [-l] [path]         List directory contents');
        print('  cd [path]              Change working directory');
        print('  pwd                    Print working directory');
        print('  mkdir [-p] <dir>       Create new directory');
        print('  touch <file>           Create empty file');
        print('  cat <file>             Display file contents');
        print('  echo <text> [>|>> f]   Print text or redirect to file');
        print('  rm [-r] <path>         Remove file or folder');
        print('  mv <src> <dst>         Move or rename item');
        print('  cp <src> <dst>         Copy file or folder');
        print('  tree [path]            Show directory tree');
        print('  find [path] [query]    Search files by name');
        print('  grep <pat> <file>      Search lines inside a file');
        print('  head / tail / wc <f>   Inspect file lines & counts');
        print('  open <app|path>        Launch app or open file in GUI');
        print('  theme <dark|light>     Switch system appearance');
        print('  notify <title> <msg>   Send a desktop notification');
        print('  curl [-o f] <url>      Fetch URL or save to VFS file');
        print('  wget <url> [file]      Download URL into current directory');
        print('  ping <host>            Measure HTTPS round-trip latency');
        print('  weather [city]         Fetch live weather forecast');
        print('  wiki <topic>           Fetch Wikipedia summary');
        print('  net | ip | wifi on/off Network status and Wi-Fi toggle');
        print('  clear | date | whoami | uname | history | exit');
        break;
      }

      case 'clear': {
        setEntries([]);
        return nextDir;
      }

      case 'pwd': {
        print(workingDir);
        break;
      }

      case 'whoami': {
        print('user');
        break;
      }

      case 'date': {
        print(new Date().toString());
        break;
      }

      case 'uname': {
        const all = args.includes('-a');
        print(all ? 'AetherOS aether-kernel 2.4.0 WebVFS x86_64 Browser' : 'AetherOS');
        break;
      }

      case 'history': {
        cmdHistory.forEach((c, idx) => print(`  ${String(idx + 1).padStart(3)}  ${c}`));
        break;
      }

      case 'cd': {
        const targetArg = args[0] ?? '~';
        const resolved = normalizePath(targetArg, workingDir);
        const node = getNodeByPath(resolved);
        if (!node) {
          print(`cd: no such file or directory: ${targetArg}`, 'error');
        } else if (node.type !== 'folder') {
          print(`cd: not a directory: ${targetArg}`, 'error');
        } else {
          nextDir = node.path;
        }
        break;
      }

      case 'ls': {
        const flags = args.filter((a) => a.startsWith('-')).join('');
        const pathArgs = args.filter((a) => !a.startsWith('-'));
        const longFmt = flags.includes('l');
        const targetPath = normalizePath(pathArgs[0] ?? '.', workingDir);
        const target = getNodeByPath(targetPath);

        if (!target) {
          print(`ls: cannot access '${pathArgs[0] ?? '.'}': No such file or directory`, 'error');
          break;
        }

        const list = target.type === 'folder' ? getChildren(target.id) : [target];
        if (list.length === 0) {
          print('(empty directory)', 'info');
          break;
        }

        if (longFmt) {
          for (const item of list) {
            const kind = item.type === 'folder' ? 'drwxr-xr-x' : '-rw-r--r--';
            const sizeStr = formatBytes(item.size).padStart(8);
            const dt = new Date(item.updatedAt).toLocaleString([], {
              month: 'short',
              day: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
            });
            print(
              `${kind}  user  ${sizeStr}  ${dt}  ${item.name}${item.type === 'folder' ? '/' : ''}`,
              item.type === 'folder' ? 'dir' : 'normal'
            );
          }
        } else {
          for (const item of list) {
            print(
              item.type === 'folder' ? `${item.name}/` : item.name,
              item.type === 'folder' ? 'dir' : 'normal'
            );
          }
        }
        break;
      }

      case 'mkdir': {
        const createParents = args.includes('-p');
        const dirs = args.filter((a) => !a.startsWith('-'));
        if (dirs.length === 0) {
          print('mkdir: missing operand', 'error');
          break;
        }
        for (const d of dirs) {
          const full = normalizePath(d, workingDir);
          if (getNodeByPath(full)) {
            if (!createParents) print(`mkdir: cannot create directory '${d}': File exists`, 'error');
            continue;
          }
          if (createParents) {
            const parts = full.split('/').filter(Boolean);
            let acc = '';
            for (const part of parts) {
              const parentPath = acc || '/';
              acc += '/' + part;
              if (!getNodeByPath(acc)) {
                const pNode = getNodeByPath(parentPath);
                if (pNode) createFolder(pNode.id, part);
              }
            }
          } else {
            const parent = getNodeByPath(getParentPath(full));
            if (!parent || parent.type !== 'folder') {
              print(`mkdir: cannot create directory '${d}': No such file or directory`, 'error');
            } else {
              createFolder(parent.id, getBaseName(full));
            }
          }
        }
        break;
      }

      case 'touch': {
        if (args.length === 0) {
          print('touch: missing file operand', 'error');
          break;
        }
        for (const f of args) {
          const full = normalizePath(f, workingDir);
          const existing = getNodeByPath(full);
          if (existing) {
            if (existing.type === 'file') {
              writeFileContent(existing.id, existing.content ?? '');
            }
          } else {
            const parent = getNodeByPath(getParentPath(full));
            if (!parent || parent.type !== 'folder') {
              print(`touch: cannot touch '${f}': No such directory`, 'error');
            } else {
              createFile(parent.id, getBaseName(full), '');
            }
          }
        }
        break;
      }

      case 'cat': {
        if (args.length === 0) {
          print('cat: missing file operand', 'error');
          break;
        }
        for (const f of args) {
          const node = getNodeByPath(normalizePath(f, workingDir));
          if (!node) {
            print(`cat: ${f}: No such file or directory`, 'error');
          } else if (node.type === 'folder') {
            print(`cat: ${f}: Is a directory`, 'error');
          } else if (node.binaryData) {
            print(`[binary file: ${formatBytes(node.size)}]`, 'info');
          } else {
            print(node.content ?? '');
          }
        }
        break;
      }

      case 'echo': {
        print(args.join(' '));
        break;
      }

      case 'rm': {
        const recursive = args.includes('-r') || args.includes('-rf');
        const force = args.includes('-f') || args.includes('-rf');
        const targets = args.filter((a) => !a.startsWith('-'));
        if (targets.length === 0) {
          print('rm: missing operand', 'error');
          break;
        }
        for (const t of targets) {
          const node = getNodeByPath(normalizePath(t, workingDir));
          if (!node) {
            if (!force) print(`rm: cannot remove '${t}': No such file or directory`, 'error');
            continue;
          }
          if (node.type === 'folder' && !recursive) {
            print(`rm: cannot remove '${t}': Is a directory (use -r)`, 'error');
            continue;
          }
          deleteNode(node.id, force);
        }
        break;
      }

      case 'mv': {
        if (args.length < 2) {
          print('mv: usage: mv <source> <destination>', 'error');
          break;
        }
        const src = getNodeByPath(normalizePath(args[0], workingDir));
        const dstPath = normalizePath(args[1], workingDir);
        const dstNode = getNodeByPath(dstPath);
        if (!src) {
          print(`mv: cannot stat '${args[0]}': No such file or directory`, 'error');
          break;
        }
        if (dstNode && dstNode.type === 'folder') {
          const res = moveNode(src.id, dstNode.id);
          if (!res.ok && res.error) print(`mv: ${res.error}`, 'error');
        } else {
          const dstParent = getNodeByPath(getParentPath(dstPath));
          if (!dstParent || dstParent.type !== 'folder') {
            print(`mv: cannot move to '${args[1]}': No such directory`, 'error');
            break;
          }
          if (src.parentId !== dstParent.id) {
            moveNode(src.id, dstParent.id);
          }
          const res = renameNode(src.id, getBaseName(dstPath));
          if (!res.ok && res.error) print(`mv: ${res.error}`, 'error');
        }
        break;
      }

      case 'cp': {
        if (args.length < 2) {
          print('cp: usage: cp <source> <destination-folder>', 'error');
          break;
        }
        const src = getNodeByPath(normalizePath(args[0], workingDir));
        const dstPath = normalizePath(args[1], workingDir);
        const dstNode = getNodeByPath(dstPath);
        if (!src) {
          print(`cp: cannot stat '${args[0]}': No such file or directory`, 'error');
          break;
        }
        if (dstNode && dstNode.type === 'folder') {
          copyNode(src.id, dstNode.id);
        } else {
          const dstParent = getNodeByPath(getParentPath(dstPath));
          if (!dstParent || dstParent.type !== 'folder') {
            print(`cp: cannot copy to '${args[1]}': No such directory`, 'error');
            break;
          }
          if (src.type === 'file' && !src.binaryData) {
            createFile(dstParent.id, getBaseName(dstPath), src.content ?? '', src.meta);
          } else {
            copyNode(src.id, dstParent.id);
          }
        }
        break;
      }

      case 'tree': {
        const rootPath = normalizePath(args[0] ?? '.', workingDir);
        const rootNode = getNodeByPath(rootPath);
        if (!rootNode) {
          print(`tree: '${args[0] ?? '.'}': No such directory`, 'error');
          break;
        }
        print(rootNode.path, 'dir');
        const walk = (node: VfsNode, prefix: string) => {
          const children = getChildren(node.id);
          children.forEach((child, idx) => {
            const isLast = idx === children.length - 1;
            const branch = isLast ? '└── ' : '├── ';
            print(`${prefix}${branch}${child.name}${child.type === 'folder' ? '/' : ''}`, child.type === 'folder' ? 'dir' : 'normal');
            if (child.type === 'folder') {
              walk(child, prefix + (isLast ? '    ' : '│   '));
            }
          });
        };
        if (rootNode.type === 'folder') walk(rootNode, '');
        break;
      }

      case 'find': {
        const basePath = normalizePath(args[0] ?? '.', workingDir);
        const query = (args[1] ?? '').toLowerCase();
        const prefix = basePath === '/' ? '/' : basePath + '/';
        const matches = vfsNodes.filter(
          (n) =>
            (n.path === basePath || n.path.startsWith(prefix)) &&
            (!query || n.name.toLowerCase().includes(query))
        );
        if (matches.length === 0) print('(no matches)', 'info');
        else matches.forEach((m) => print(m.path, m.type === 'folder' ? 'dir' : 'normal'));
        break;
      }

      case 'grep': {
        if (args.length < 2) {
          print('grep: usage: grep <pattern> <file>', 'error');
          break;
        }
        const [pattern, fileArg] = args;
        const node = getNodeByPath(normalizePath(fileArg, workingDir));
        if (!node || node.type !== 'file') {
          print(`grep: ${fileArg}: No such file`, 'error');
          break;
        }
        const lines = (node.content ?? '').split('\n');
        const matches = lines.filter((l) => l.toLowerCase().includes(pattern.toLowerCase()));
        if (matches.length === 0) print('(no matches)', 'info');
        else matches.forEach((m) => print(m));
        break;
      }

      case 'head':
      case 'tail':
      case 'wc': {
        const fileArg = args[args.length - 1];
        if (!fileArg) {
          print(`${cmd}: missing file operand`, 'error');
          break;
        }
        const node = getNodeByPath(normalizePath(fileArg, workingDir));
        if (!node || node.type !== 'file') {
          print(`${cmd}: ${fileArg}: No such file`, 'error');
          break;
        }
        const text = node.content ?? '';
        const lines = text.split('\n');
        if (cmd === 'head') print(lines.slice(0, 10).join('\n'));
        else if (cmd === 'tail') print(lines.slice(-10).join('\n'));
        else {
          const words = text.trim() ? text.trim().split(/\s+/).length : 0;
          print(`  ${lines.length} lines   ${words} words   ${text.length} chars   ${node.name}`);
        }
        break;
      }

      case 'open': {
        const target = args[0];
        if (!target) {
          print('open: usage: open <app-id | file-path>', 'error');
          break;
        }
        const appId = target.toLowerCase() as AppId;
        if (APPS[appId]) {
          openApp(appId);
          print(`Launched ${APPS[appId].name}.`, 'success');
          break;
        }
        const node = getNodeByPath(normalizePath(target, workingDir));
        if (!node) {
          print(`open: '${target}' not found`, 'error');
        } else {
          openVfsNode(node);
          print(`Opened ${node.path}.`, 'success');
        }
        break;
      }

      case 'theme': {
        const mode = args[0];
        if (mode !== 'dark' && mode !== 'light') {
          print('theme: usage: theme <dark|light>', 'error');
          break;
        }
        updateSettings({ theme: mode });
        print(`Switched system theme to ${mode}.`, 'success');
        break;
      }

      case 'notify': {
        if (args.length < 1) {
          print('notify: usage: notify <title> [message]', 'error');
          break;
        }
        const title = args[0];
        const msg = args.slice(1).join(' ') || 'Notification sent from Terminal';
        pushNotification({ title, message: msg, appId: 'terminal', type: 'info' });
        print('Notification dispatched.', 'success');
        break;
      }

      case 'wifi': {
        const mode = args[0]?.toLowerCase();
        if (mode !== 'on' && mode !== 'off') {
          print(`Wi-Fi is currently ${isOnline ? 'ON' : 'OFF'}. Usage: wifi <on|off>`, 'info');
          break;
        }
        updateSettings({ wifiEnabled: mode === 'on' });
        print(`Wi-Fi turned ${mode.toUpperCase()}.`, 'success');
        break;
      }

      case 'net':
      case 'ip': {
        if (!isOnline) {
          print('Network is offline. Run "wifi on" or check your connection.', 'error');
          break;
        }
        try {
          const [ip, ms] = await Promise.all([
            fetchPublicIp(),
            measureLatencyMs('https://api.github.com').catch(() => -1),
          ]);
          print(`Status:    Connected`, 'success');
          print(`Public IP: ${ip}`);
          if (ms >= 0) print(`Latency:   ${ms} ms`);
        } catch (err) {
          print(`net: ${err instanceof Error ? err.message : 'Request failed'}`, 'error');
        }
        break;
      }

      case 'ping': {
        const host = args[0];
        if (!host) {
          print('ping: usage: ping <host-or-url>', 'error');
          break;
        }
        if (!isOnline) {
          print('ping: Network is unreachable (offline).', 'error');
          break;
        }
        print(`PING ${host} via HTTPS:`, 'info');
        for (let seq = 1; seq <= 3; seq++) {
          try {
            const ms = await measureLatencyMs(host);
            print(`  seq=${seq}  time=${ms} ms`, 'success');
          } catch {
            print(`  seq=${seq}  Request failed / unreachable`, 'error');
          }
        }
        break;
      }

      case 'weather': {
        if (!isOnline) {
          print('weather: Network is offline.', 'error');
          break;
        }
        const city = args.join(' ') || 'San Francisco';
        try {
          const wx = await fetchWeather(city);
          print(`${wx.city}${wx.country ? `, ${wx.country}` : ''} — ${wx.condition}`, 'success');
          print(
            `  Temp: ${wx.temperatureC}°C (feels ${wx.apparentC}°C) · Humidity: ${wx.humidity}% · Wind: ${wx.windKmh} km/h`
          );
        } catch (err) {
          print(`weather: ${err instanceof Error ? err.message : 'Lookup failed'}`, 'error');
        }
        break;
      }

      case 'wiki': {
        if (!isOnline) {
          print('wiki: Network is offline.', 'error');
          break;
        }
        const topic = args.join(' ');
        if (!topic) {
          print('wiki: usage: wiki <topic>', 'error');
          break;
        }
        try {
          const w = await fetchWikiSummary(topic);
          print(`${w.title}${w.description ? ` (${w.description})` : ''}`, 'success');
          print(w.extract);
          print(`Source: ${w.url}`, 'info');
        } catch (err) {
          print(`wiki: ${err instanceof Error ? err.message : 'Lookup failed'}`, 'error');
        }
        break;
      }

      case 'curl':
      case 'wget': {
        if (!isOnline) {
          print(`${cmd}: Network is offline.`, 'error');
          break;
        }
        let outFile: string | null = null;
        let urlArg: string | null = null;
        for (let i = 0; i < args.length; i++) {
          if (args[i] === '-o' && args[i + 1]) {
            outFile = args[++i];
          } else if (!args[i].startsWith('-')) {
            if (!urlArg) urlArg = args[i];
            else if (cmd === 'wget' && !outFile) outFile = args[i];
          }
        }
        if (!urlArg) {
          print(`${cmd}: missing URL`, 'error');
          break;
        }
        const fullUrl = urlArg.startsWith('http') ? urlArg : `https://${urlArg}`;
        try {
          const res = await fetch(fullUrl);
          const body = await res.text();
          if (cmd === 'wget' && !outFile) {
            const urlObj = new URL(fullUrl);
            outFile = urlObj.pathname.split('/').filter(Boolean).pop() || `${urlObj.hostname}.html`;
          }
          if (outFile) {
            const destPath = normalizePath(outFile, workingDir);
            const existing = getNodeByPath(destPath);
            if (existing && existing.type === 'file') {
              writeFileContent(existing.id, body);
              print(`Saved ${formatBytes(new Blob([body]).size)} -> ${destPath}`, 'success');
            } else {
              const parent = getNodeByPath(getParentPath(destPath));
              if (!parent || parent.type !== 'folder') {
                print(`${cmd}: cannot write '${outFile}': No such directory`, 'error');
              } else {
                createFile(parent.id, getBaseName(destPath), body);
                print(`Saved ${formatBytes(new Blob([body]).size)} -> ${destPath}`, 'success');
              }
            }
          } else {
            print(`HTTP ${res.status} ${res.statusText}`, res.ok ? 'success' : 'error');
            const preview = body.length > 4000 ? body.slice(0, 4000) + '\n... [truncated]' : body;
            print(preview);
          }
        } catch (err) {
          print(
            `${cmd}: fetch error (${err instanceof Error ? err.message : 'CORS or network blocked'})`,
            'error'
          );
        }
        break;
      }

      case 'exit': {
        closeWindow(win.id);
        return nextDir;
      }

      default: {
        print(`${cmd}: command not found (type "help")`, 'error');
      }
    }

    // Apply output redirection if present
    if (redirectMode) {
      if (!redirectTarget) {
        appendLines([{ text: 'syntax error near unexpected token `newline`', tone: 'error' }]);
      } else {
        const outText = outBuffer.map((o) => o.text).join('\n');
        const destPath = normalizePath(redirectTarget, workingDir);
        const existing = getNodeByPath(destPath);
        if (existing && existing.type === 'folder') {
          appendLines([{ text: `${redirectTarget}: Is a directory`, tone: 'error' }]);
        } else if (existing) {
          const nextContent =
            redirectMode === 'append'
              ? (existing.content ? existing.content + '\n' : '') + outText
              : outText;
          writeFileContent(existing.id, nextContent);
        } else {
          const parent = getNodeByPath(getParentPath(destPath));
          if (!parent || parent.type !== 'folder') {
            appendLines([{ text: `${redirectTarget}: No such directory`, tone: 'error' }]);
          } else {
            createFile(parent.id, getBaseName(destPath), outText);
          }
        }
      }
    } else if (outBuffer.length > 0) {
      appendLines(outBuffer);
    }

    return nextDir;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    const raw = input;
    appendLines([{ text: `user@aether:${formatPromptPath(cwd)}$ ${raw}`, tone: 'info' }]);

    if (raw.trim()) {
      setCmdHistory((prev) => [...prev, raw]);
    }
    setHistCursor(-1);
    setInput('');

    // Support semicolon chaining (e.g. mkdir test; cd test)
    const segments = raw.split(';');
    let dir = cwd;
    setIsBusy(true);
    try {
      for (const seg of segments) {
        dir = await runSingleCommand(seg, dir);
      }
      setCwd(dir);
    } finally {
      setIsBusy(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (cmdHistory.length === 0) return;
      const nextIdx = histCursor === -1 ? cmdHistory.length - 1 : Math.max(0, histCursor - 1);
      setHistCursor(nextIdx);
      setInput(cmdHistory[nextIdx]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (histCursor === -1) return;
      if (histCursor >= cmdHistory.length - 1) {
        setHistCursor(-1);
        setInput('');
      } else {
        const nextIdx = histCursor + 1;
        setHistCursor(nextIdx);
        setInput(cmdHistory[nextIdx]);
      }
    } else if (e.ctrlKey && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      setEntries([]);
    } else if (e.ctrlKey && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      appendLines([{ text: `user@aether:${formatPromptPath(cwd)}$ ${input}^C`, tone: 'info' }]);
      setInput('');
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const parts = input.split(' ');
      if (parts.length <= 1) {
        const match = COMMANDS.find((c) => c.startsWith(input));
        if (match) setInput(match + ' ');
      } else {
        const last = parts[parts.length - 1];
        const dirPart = last.includes('/') ? last.slice(0, last.lastIndexOf('/') + 1) : '';
        const prefix = last.includes('/') ? last.slice(last.lastIndexOf('/') + 1) : last;
        const folder = getNodeByPath(normalizePath(dirPart || '.', cwd));
        if (folder && folder.type === 'folder') {
          const candidates = getChildren(folder.id).filter((c) =>
            c.name.toLowerCase().startsWith(prefix.toLowerCase())
          );
          if (candidates.length === 1) {
            const c = candidates[0];
            parts[parts.length - 1] = dirPart + c.name + (c.type === 'folder' ? '/' : '');
            setInput(parts.join(' '));
          } else if (candidates.length > 1) {
            appendLines([
              {
                text: candidates.map((c) => c.name + (c.type === 'folder' ? '/' : '')).join('   '),
                tone: 'info',
              },
            ]);
          }
        }
      }
    }
  };

  return (
    <div
      ref={containerRef}
      className={styles.terminal}
      onClick={() => inputRef.current?.focus()}
    >
      {entries.map((entry) => (
        <div
          key={entry.id}
          className={`${styles.line} ${entry.tone ? styles[entry.tone] : ''}`}
        >
          {entry.text}
        </div>
      ))}

      <form className={styles.promptLine} onSubmit={handleSubmit}>
        <span className={styles.promptPrefix}>
          <span className={styles.promptUser}>user@aether</span>
          <span className={styles.promptSep}>:</span>
          <span className={styles.promptPath}>{formatPromptPath(cwd)}</span>
          <span className={styles.promptSep}>$</span>
        </span>
        <input
          ref={inputRef}
          type="text"
          className={styles.input}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          spellCheck={false}
          autoComplete="off"
          autoFocus
          aria-label="Terminal command input"
        />
      </form>
    </div>
  );
};
