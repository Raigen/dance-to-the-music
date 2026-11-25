import type { Dance, DanceCategory } from '@/domain/dances';

const CATEGORY_TITLES: Record<DanceCategory, string> = {
  standard: 'Standard',
  latin: 'Latein',
  social: 'Gesellschaftstänze',
};

const CATEGORY_ORDER: readonly DanceCategory[] = ['standard', 'latin', 'social'];

/** One category of dances, shaped for a `SectionList`. */
export type DanceSection = { title: string; data: Dance[] };

/**
 * Groups the dances by category (Standard, Latein, Gesellschaftstänze),
 * keeping their order within each category and leaving out empty ones.
 */
export function toDanceSections(dances: readonly Dance[]): DanceSection[] {
  return CATEGORY_ORDER.map((category) => ({
    title: CATEGORY_TITLES[category],
    data: dances.filter((dance) => dance.category === category),
  })).filter((section) => section.data.length > 0);
}
