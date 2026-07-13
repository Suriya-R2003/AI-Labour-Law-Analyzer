/**
 * Labour Law API — Mini Service
 * ===============================
 *
 * This bun-based mini-service spawns the Python FastAPI backend
 * as a child process. It handles:
 * - Starting the uvicorn server on port 3001
 * - Forwarding stdout/stderr to the console
 * - Auto-restart on file changes (via bun --hot)
 * - Graceful shutdown on process exit
 *
 * The FastAPI backend handles PDF upload and text extraction.
 */

import { spawn, ChildProcess } from 'child_process';
import { resolve } from 'path';

const PROJECT_ROOT = resolve(import.meta.dir, '../..');
const VENV_PYTHON = resolve(PROJECT_ROOT, 'backend/.venv/bin/python');

let serverProcess: ChildProcess | null = null;

/**
 * Start the FastAPI backend using uvicorn.
 */
function startServer(): void {
  console.log('[labour-law-api] Starting FastAPI backend on port 3001...');

  serverProcess = spawn(
    VENV_PYTHON,
    ['-m', 'uvicorn', 'backend.main:app', '--host', '0.0.0.0', '--port', '3001'],
    {
      cwd: PROJECT_ROOT,
      stdio: ['inherit', 'inherit', 'inherit'],
      detached: false,
    }
  );

  serverProcess.on('error', (err) => {
    console.error('[labour-law-api] Failed to start backend:', err.message);
  });

  serverProcess.on('exit', (code, signal) => {
    console.log(`[labour-law-api] Backend exited with code ${code}, signal ${signal}`);
    serverProcess = null;
  });
}

/**
 * Gracefully shut down the backend server.
 */
function shutdown(): void {
  if (serverProcess && !serverProcess.killed) {
    console.log('[labour-law-api] Shutting down backend...');
    serverProcess.kill('SIGTERM');

    // Force kill after timeout
    setTimeout(() => {
      if (serverProcess && !serverProcess.killed) {
        serverProcess.kill('SIGKILL');
      }
      process.exit(0);
    }, 5000);
  } else {
    process.exit(0);
  }
}

// ─── Start the server ──────────────────────────────────────────────────────────
startServer();

// ─── Handle process signals ────────────────────────────────────────────────────
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
process.on('exit', shutdown);

// Keep the bun process alive
setInterval(() => {
  // Health check — if backend died, restart it
  if (!serverProcess || serverProcess.exitCode !== null) {
    console.log('[labour-law-api] Backend appears to have died, restarting...');
    startServer();
  }
}, 10000);
