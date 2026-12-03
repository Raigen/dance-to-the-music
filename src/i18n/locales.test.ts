import { resources } from './resources';

type Tree = { [key: string]: string | Tree };

/** Flattens nested resources into "a.b.c" keys (plural suffixes stay part of the key). */
function flatten(tree: Tree, prefix = ''): Record<string, string> {
  return Object.entries(tree).reduce<Record<string, string>>((flat, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === 'string'
      ? { ...flat, [path]: value }
      : { ...flat, ...flatten(value, path) };
  }, {});
}

const namespaces = Object.keys(resources.de) as (keyof typeof resources.de)[];

describe('locales', () => {
  it('has the same namespaces in every language', () => {
    expect(Object.keys(resources.en).sort()).toEqual([...namespaces].sort());
  });

  describe.each(namespaces)('namespace "%s"', (namespace) => {
    const de = flatten(resources.de[namespace]);
    const en = flatten(resources.en[namespace]);

    it('has the same keys in German and English', () => {
      expect(Object.keys(en).sort()).toEqual(Object.keys(de).sort());
    });

    it('has no empty strings', () => {
      const empty = Object.entries({ ...de, ...en }).filter(([, text]) => text.trim() === '');
      expect(empty).toEqual([]);
    });
  });
});
