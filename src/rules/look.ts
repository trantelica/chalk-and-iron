// The look the person chose (spec Section 6; design Section 8): which skin,
// which accent, which background. Plain choices, and the three page attributes
// they become. The colors and fonts themselves live only in tokens/.

export type Skin = 'chalk' | 'arcade' | 'liquid';
export type Background = 'flat' | 'steel' | 'plates' | 'board';

export const SKINS: readonly (readonly [Skin, string])[] = [['chalk', 'Chalk and Iron'], ['arcade', 'Arcade'], ['liquid', 'Liquid Color']];
export const ACCENTS: readonly (readonly [string, string])[] = [
  ['ember', 'Ember'], ['purple', 'Purple'], ['pink', 'Pink'], ['crimson', 'Crimson'], ['blue', 'Blue'], ['yellow', 'Yellow'], ['green', 'Green'],
];
export const BACKGROUNDS: readonly (readonly [Background, string])[] = [['flat', 'Flat black'], ['steel', 'Steel plate'], ['plates', 'Plate stack'], ['board', 'Chalkboard']];

export interface Look { skin: string; accent: string | null; background: string }

/** The picture backgrounds belong to the Chalk and Iron skin only. */
export const backgroundApplies = (skin: string) => skin === 'chalk';

/** The skins this person may pick: those in `skins_available`, in the usual order. */
export function skinsFor(available: readonly string[] | null | undefined): typeof SKINS[number][] {
  const list = (available && available.length ? available : SKINS.map(([id]) => id)) as string[];
  return SKINS.filter(([id]) => list.includes(id)) as unknown as typeof SKINS[number][];
}

/** The three attributes the page carries: data-skin, data-accent (none means the skin's own) and data-bg. */
export function lookAttributes(l: Look): { skin: string; accent: string | null; bg: string } {
  return { skin: l.skin, accent: l.accent && ACCENTS.some(([id]) => id === l.accent) ? l.accent : null, bg: l.background };
}
