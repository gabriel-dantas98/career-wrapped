// The public example must never read the current user's .wrapped directory.
import { writeFileSync } from 'node:fs';
import demo from '../examples/demo.json' with { type: 'json' };
import { makeTheme } from '../core/theme.mjs';
import { stories } from '../core/stories.mjs';
import { buildScript } from '../video/prepare.mjs';

const script = buildScript(demo, makeTheme({ preset: 'synthwave' }));
writeFileSync(new URL('demo.html', import.meta.url), stories(script, demo.sources));
