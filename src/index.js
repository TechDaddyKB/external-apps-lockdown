#!/usr/bin/env node
import { main } from './cli.js';
import { createTerminalIO, openUrl } from './terminal.js';

const code = await main(process.argv.slice(2), createTerminalIO(), { openUrl });
process.exit(code);
