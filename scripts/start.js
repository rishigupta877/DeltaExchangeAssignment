/** Runs the mock server and Metro together; Ctrl+C stops both. */
const { spawn } = require('child_process');
const path = require('path');

const root = path.join(__dirname, '..');

const server = spawn(process.execPath, ['index.js'], {
  cwd: path.join(root, 'server'),
  stdio: ['ignore', 'inherit', 'inherit'],
});
server.on('exit', code => {
  if (code) {
    console.warn(
      'The mock server stopped. If port 8080 is in use, it may already be running.',
    );
  }
});

// Metro gets the keyboard, so its shortcuts keep working.
const metro = spawn(
  path.join(root, 'node_modules', '.bin', 'react-native'),
  ['start', ...process.argv.slice(2)],
  { cwd: root, stdio: 'inherit' },
);
metro.on('exit', code => {
  server.kill();
  process.exit(code ?? 0);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    metro.kill(signal);
    server.kill(signal);
  });
}
