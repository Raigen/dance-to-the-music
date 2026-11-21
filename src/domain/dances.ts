export type Meter = 'triple' | 'duple';

export type DanceCategory = 'standard' | 'latin' | 'social';

export interface Dance {
  readonly slug: string;
  readonly nameDe: string;
  readonly category: DanceCategory;
  readonly meter: Meter;
  /** How BPM converts to TPM (counting as in the Ballroom dataset). */
  readonly beatsPerBar: 2 | 3 | 4;
  /** Tempo range in TPM (bars per minute); null when no value is documented. */
  readonly tpmMin: number | null;
  readonly tpmMax: number | null;
  readonly tempoSource: string;
}

/** Tournament tempi still need to be verified against the DTV tournament rules. */
const WDSF_VIA_WIKIPEDIA = 'WDSF (via Wikipedia)';
const NO_DOCUMENTED_TEMPO = 'not documented';

export const DANCES: readonly Dance[] = [
  {
    slug: 'slow-waltz',
    nameDe: 'Langsamer Walzer',
    category: 'standard',
    meter: 'triple',
    beatsPerBar: 3,
    tpmMin: 28,
    tpmMax: 30,
    tempoSource: WDSF_VIA_WIKIPEDIA,
  },
  {
    slug: 'viennese-waltz',
    nameDe: 'Wiener Walzer',
    category: 'standard',
    meter: 'triple',
    beatsPerBar: 3,
    tpmMin: 58,
    tpmMax: 60,
    tempoSource: WDSF_VIA_WIKIPEDIA,
  },
  {
    slug: 'tango',
    nameDe: 'Tango',
    category: 'standard',
    meter: 'duple',
    beatsPerBar: 4,
    tpmMin: 31,
    tpmMax: 33,
    tempoSource: WDSF_VIA_WIKIPEDIA,
  },
  {
    slug: 'slow-foxtrot',
    nameDe: 'Slowfox',
    category: 'standard',
    meter: 'duple',
    beatsPerBar: 4,
    tpmMin: 28,
    tpmMax: 30,
    tempoSource: WDSF_VIA_WIKIPEDIA,
  },
  {
    slug: 'quickstep',
    nameDe: 'Quickstep',
    category: 'standard',
    meter: 'duple',
    beatsPerBar: 4,
    tpmMin: 50,
    tpmMax: 52,
    tempoSource: WDSF_VIA_WIKIPEDIA,
  },
  {
    slug: 'samba',
    nameDe: 'Samba',
    category: 'latin',
    meter: 'duple',
    beatsPerBar: 2,
    tpmMin: 50,
    tpmMax: 52,
    tempoSource: WDSF_VIA_WIKIPEDIA,
  },
  {
    slug: 'cha-cha',
    nameDe: 'Cha-Cha-Cha',
    category: 'latin',
    meter: 'duple',
    beatsPerBar: 4,
    tpmMin: 30,
    tpmMax: 32,
    tempoSource: WDSF_VIA_WIKIPEDIA,
  },
  {
    slug: 'rumba',
    nameDe: 'Rumba',
    category: 'latin',
    meter: 'duple',
    beatsPerBar: 4,
    tpmMin: 25,
    tpmMax: 27,
    tempoSource: WDSF_VIA_WIKIPEDIA,
  },
  {
    slug: 'paso-doble',
    nameDe: 'Paso Doble',
    category: 'latin',
    meter: 'duple',
    beatsPerBar: 2,
    tpmMin: 60,
    tpmMax: 62,
    tempoSource: WDSF_VIA_WIKIPEDIA,
  },
  {
    slug: 'jive',
    nameDe: 'Jive',
    category: 'latin',
    meter: 'duple',
    beatsPerBar: 4,
    tpmMin: 42,
    tpmMax: 44,
    tempoSource: WDSF_VIA_WIKIPEDIA,
  },
  {
    slug: 'discofox',
    nameDe: 'Discofox',
    category: 'social',
    meter: 'duple',
    beatsPerBar: 4,
    tpmMin: null,
    tpmMax: null,
    tempoSource: NO_DOCUMENTED_TEMPO,
  },
  {
    slug: 'salsa',
    nameDe: 'Salsa',
    category: 'social',
    meter: 'duple',
    beatsPerBar: 4,
    tpmMin: null,
    tpmMax: null,
    tempoSource: NO_DOCUMENTED_TEMPO,
  },
  {
    slug: 'bachata',
    nameDe: 'Bachata',
    category: 'social',
    meter: 'duple',
    beatsPerBar: 4,
    tpmMin: null,
    tpmMax: null,
    tempoSource: NO_DOCUMENTED_TEMPO,
  },
  {
    slug: 'west-coast-swing',
    nameDe: 'West Coast Swing',
    category: 'social',
    meter: 'duple',
    beatsPerBar: 4,
    tpmMin: null,
    tpmMax: null,
    tempoSource: NO_DOCUMENTED_TEMPO,
  },
];
