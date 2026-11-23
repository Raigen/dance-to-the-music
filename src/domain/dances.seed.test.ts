// Node types for this file only: the test reads seed.sql, app code must not see Node globals.
/// <reference types="node" />
import { readFileSync } from 'fs';
import { join } from 'path';

import { DANCES, type Dance } from './dances';

const SEED_PATH = join(__dirname, '../../supabase/seed.sql');

const COLUMNS = [
  'slug',
  'name_de',
  'category',
  'meter',
  'beats_per_bar',
  'tpm_min',
  'tpm_max',
  'tempo_source',
].join(', ');

const TEXT = String.raw`'([^']*)'`;
const NUMBER_OR_NULL = String.raw`(null|\d+(?:\.\d+)?)`;
const ROW = new RegExp(
  String.raw`\(\s*${TEXT},\s*${TEXT},\s*${TEXT},\s*${TEXT},\s*(\d+),\s*${NUMBER_OR_NULL},\s*${NUMBER_OR_NULL},\s*${TEXT}\s*\)`,
  'g',
);

function parseNumber(value: string): number | null {
  return value === 'null' ? null : Number(value);
}

/** Parses the `insert into public.dances` statement of seed.sql back into `Dance` objects. */
function parseSeedDances(sql: string): Dance[] {
  const statement = /insert into public\.dances \(([^)]*)\)\s*values([\s\S]*?)on conflict/i.exec(
    sql,
  );
  if (!statement)
    throw new Error('seed.sql has no "insert into public.dances ... on conflict" statement');

  const [, columns, values] = statement;
  if (columns.replace(/\s+/g, ' ').trim() !== COLUMNS) {
    throw new Error(`Unexpected column list: ${columns}`);
  }

  const unparsed = values.replace(ROW, '').replace(/[\s,]/g, '');
  if (unparsed !== '') throw new Error(`Rows the test cannot parse: ${unparsed}`);

  return Array.from(values.matchAll(ROW), (match) => ({
    slug: match[1],
    nameDe: match[2],
    category: match[3] as Dance['category'],
    meter: match[4] as Dance['meter'],
    beatsPerBar: Number(match[5]) as Dance['beatsPerBar'],
    tpmMin: parseNumber(match[6]),
    tpmMax: parseNumber(match[7]),
    tempoSource: match[8],
  }));
}

describe('supabase/seed.sql dances', () => {
  it('matches the DANCES constant row for row', () => {
    const sql = readFileSync(SEED_PATH, 'utf8');
    expect(parseSeedDances(sql)).toEqual(DANCES);
  });
});
