import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const target = process.argv[2];

const tasks = {
  test: {
    cwd: resolve(rootDirectory, 'backend'),
    args: ['--test']
  },
  build: () => ({
    cwd: resolve(rootDirectory, 'frontend'),
    args: [resolve(dirname(require.resolve('vite/package.json')), 'bin', 'vite.js'), 'build']
  })
};

const task = typeof tasks[target] === 'function' ? tasks[target]() : tasks[target];
if (!task) {
  console.error('Choose a predeploy task: test or build.');
  process.exitCode = 2;
} else {
  const result = spawnSync(process.execPath, task.args, {
    cwd: task.cwd,
    env: process.env,
    stdio: 'inherit'
  });

  if (result.error) {
    console.error(`Predeploy ${target} task failed to start: ${result.error.message}`);
    process.exitCode = 1;
  } else if (result.signal) {
    console.error(`Predeploy ${target} task stopped by ${result.signal}.`);
    process.exitCode = 1;
  } else {
    process.exitCode = result.status ?? 1;
  }
}
