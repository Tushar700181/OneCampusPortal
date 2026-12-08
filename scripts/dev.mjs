// Runs the API and the Vite dev server together: `npm run dev`
import { spawn } from 'node:child_process';

const run = (name, args, color) => {
  const p = spawn('npm', args, { shell: process.platform === 'win32' });
  const tag = `\x1b[${color}m[${name}]\x1b[0m `;
  const pipe = (stream, out) => stream.on('data', (d) => out.write(d.toString().replace(/^(?=.)/gm, tag)));
  pipe(p.stdout, process.stdout);
  pipe(p.stderr, process.stderr);
  p.on('exit', (code) => process.exit(code ?? 0));
  return p;
};

const procs = [run('api', ['run', 'dev', '--prefix', 'server'], 36), run('web', ['run', 'dev', '--prefix', 'client'], 35)];
process.on('SIGINT', () => procs.forEach((p) => p.kill('SIGINT')));
