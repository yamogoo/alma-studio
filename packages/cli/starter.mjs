#!/usr/bin/env node
import {main} from './alma.mjs'
await main(['init',...process.argv.slice(2)])
