#!/usr/bin/env node
// Run a command with a time limit; at the limit stop it and everything it started (macOS has no `timeout`).
// usage: node scripts/limit.mjs <seconds> <command> [args...]    exit 124 = stopped at the limit
import {spawn} from 'node:child_process';

const [sec, cmd, ...args] = process.argv.slice(2), limit = Number(sec);
if (!(limit > 0) || !cmd) { console.error('usage: limit.mjs <seconds> <command> [args...]'); process.exit(2); }
const child = spawn(cmd, args, {stdio: 'inherit', detached: true});   // its own group, so the browser it opens is stopped too
const end = (signal) => { try { process.kill(-child.pid, signal); } catch { /* already gone */ } };
let late = false;
const timer = setTimeout(() => {
  late = true;
  console.error(`LIMIT: "${[cmd, ...args].join(' ').slice(0, 90)}" was stopped after ${limit} s. Run it once more; twice means a real problem (check uptime and the last change)`);
  end('SIGTERM'); setTimeout(() => { end('SIGKILL'); process.exit(124); }, 2000);
}, limit * 1000);
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => { end('SIGTERM'); process.exit(130); });
child.on('error', (e) => { clearTimeout(timer); console.error(`LIMIT: ${e.message}`); process.exit(127); });
child.on('exit', (code) => { if (late) return; clearTimeout(timer); process.exit(code ?? 1); });
