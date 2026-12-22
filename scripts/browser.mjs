// Keeps one GPU-backed Chrome warm so captures are quick. Writes its endpoint to .shots/ws
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
const s = await chromium.launchServer({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
writeFileSync('.shots/ws', s.wsEndpoint()); console.log('ready');
await new Promise(() => {});
