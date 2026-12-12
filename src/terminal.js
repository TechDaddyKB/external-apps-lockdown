import readline from 'node:readline';
import { Writable } from 'node:stream';
import { spawn } from 'node:child_process';

// One readline interface for the whole run. Creating and closing one per
// question leaves stale listeners behind in some runtimes (doubled echo).
export function createTerminalIO() {
  const stdin = process.stdin;
  let muted = false;
  let pending = null;
  let rl = null;

  const output = new Writable({
    write(chunk, _enc, cb) {
      if (!muted) process.stdout.write(chunk);
      cb();
    },
  });

  function getRl() {
    if (rl) return rl;
    rl = readline.createInterface({ input: stdin, output, terminal: Boolean(stdin.isTTY) });
    rl.on('SIGINT', () => { process.stdout.write('\nStopped.\n'); process.exit(130); });
    rl.on('close', () => { if (pending) { const p = pending; pending = null; p(''); } });
    return rl;
  }

  function ask(question, secret = false) {
    const r = getRl();
    return new Promise((resolve) => {
      pending = resolve;
      // Secret: print the question ourselves, then mute readline's echo.
      // Normal: let readline print the question so its redraws keep it.
      if (secret) { process.stdout.write(question); muted = true; }
      r.question(secret ? '' : question, (answer) => {
        muted = false;
        pending = null;
        resolve(answer.trim());
      });
    });
  }

  return {
    interactive: Boolean(stdin.isTTY),
    print: (text = '') => process.stdout.write(text + '\n'),
    ask: (q) => ask(q),
    async askSecret(q) {
      const value = await ask(q, true);
      if (stdin.isTTY) process.stdout.write(value ? `\n(Got it: ${value.length} characters, hidden for safety.)\n` : '\n');
      return value;
    },
  };
}

export function openUrl(url) {
  try {
    const [cmd, args] =
      process.platform === 'win32' ? ['rundll32', ['url.dll,FileProtocolHandler', url]]
      : process.platform === 'darwin' ? ['open', [url]]
      : ['xdg-open', [url]];
    const child = spawn(cmd, args, { detached: true, stdio: 'ignore' });
    child.on('error', () => {});
    child.unref();
  } catch { /* the link is printed too, so ignore */ }
}
