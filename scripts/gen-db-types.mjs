// Regenerates src/lib/database.types.ts from the local Supabase database.
// The file is only replaced once generation and formatting succeeded, so a
// stopped database cannot leave it empty.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { format, resolveConfig } from 'prettier';

const TARGET = 'src/lib/database.types.ts';

const generated = execFileSync('npx', ['supabase', 'gen', 'types', 'typescript'], {
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'inherit'],
  shell: process.platform === 'win32',
});
const options = await resolveConfig(TARGET);
const formatted = await format(generated, { ...options, filepath: TARGET });

writeFileSync(TARGET, formatted);
