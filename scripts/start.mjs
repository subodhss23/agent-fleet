#!/usr/bin/env node
// Runs the standalone production server with Agent Fleet defaults.
process.env.PORT = process.env.PORT || '3102';
process.env.HOSTNAME = process.env.HOSTNAME || '0.0.0.0';
await import('../.next/standalone/server.js');
