// A site's kinds of box (format/article.ts KIND_CLASS): the kinds its config names (roles.kind1, roles.kind2, …, each a
// color token of the design system's own choosing), and the check that each one shows: at least 3:1, as an outline
// needs (WCAG's non-text contrast), against the page's background and the figure frame's, in every color mode. The
// article renderer runs the check whenever a page draws a kind, and stops on the first failure with one line naming the
// kind, the mode and the background; kindContrast() gives every ratio, for a report.

import { COLOR, DESIGN_SYSTEM, contrast, flattenPrimitives, loadTokens, modesOf, resolveColor } from "../../tokens/load.mjs";

/** A kind's role in the config: kind1 … kind99. */
export const KIND_ROLE = /^kind([1-9][0-9]?)$/;
/** The least contrast a kind needs against what it's drawn on. */
export const KIND_MIN_CONTRAST = 3;
/** What a kind is drawn on: the page (roles.surface) and the figure's frame and boxes (roles.panel). */
export const KIND_BACKGROUNDS = [
  { role: "surface", what: "the page background" },
  { role: "panel", what: "the figure's frame" },
] as const;

/** The kinds the config names (N of roles.kindN), in order. */
export function siteKinds(roles: Record<string, string> = DESIGN_SYSTEM.config.roles ?? {}): number[] {
  return Object.keys(roles)
    .flatMap((key) => KIND_ROLE.exec(key)?.[1] ?? [])
    .map(Number)
    .sort((a, b) => a - b);
}

/** One kind against one background in one mode. */
export interface KindContrast {
  kind: number;
  /** The token the kind's role names ("color/figure/kind-1"). */
  token: string;
  mode: string;
  background: (typeof KIND_BACKGROUNDS)[number]["role"];
  backgroundToken: string;
  hex: string;
  backgroundHex: string;
  ratio: number;
  pass: boolean;
}

/**
 * What the check reads, so it can be given made-up colors: the roles (kindN, surface, panel), the color modes, and a
 * token's color in a mode ("#RRGGBB"; an error names what's wrong with it).
 */
export interface KindColors {
  roles: Record<string, string>;
  modes: string[];
  color: (token: string, mode: string) => string;
}

/** Every kind the roles name, against each background, in every mode. Throws on a role that can't be read as a color. */
export function kindContrastOf({ roles, modes, color }: KindColors): KindContrast[] {
  const rows: KindContrast[] = [];
  for (const kind of siteKinds(roles)) {
    const token = roles[`kind${kind}`];
    for (const mode of modes) {
      const hex = color(token, mode);
      if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`roles.kind${kind} names ${token}, which is ${hex} in ${mode}: a kind's color must be solid (#RRGGBB)`);
      for (const { role } of KIND_BACKGROUNDS) {
        const backgroundToken = roles[role];
        if (!backgroundToken) throw new Error(`foundry.config.json has no roles.${role}: a kind's contrast is checked against it`);
        const backgroundHex = color(backgroundToken, mode).slice(0, 7);
        const ratio = contrast(hex, backgroundHex);
        rows.push({ kind, token, mode, background: role, backgroundToken, hex, backgroundHex, ratio, pass: ratio >= KIND_MIN_CONTRAST });
      }
    }
  }
  return rows;
}

/** The failing rows, one line each, naming the kind, its token, the background and the mode. */
export function kindContrastProblems(rows: KindContrast[]): string[] {
  return rows
    .filter((r) => !r.pass)
    .map((r) => {
      const against = KIND_BACKGROUNDS.find((b) => b.role === r.background)!.what;
      return `roles.kind${r.kind} (${r.token}, ${r.hex}) is ${r.ratio.toFixed(2)}:1 against ${against} (roles.${r.background}, ${r.backgroundToken}, ${r.backgroundHex}) in ${r.mode}: a kind needs at least ${KIND_MIN_CONTRAST}:1 in every color mode`;
    });
}

/** The design system's own colors: the roles from its config, the modes of the collection its contrast rules test. */
export function siteKindColors(): KindColors {
  const tokens = loadTokens();
  const primitives = flattenPrimitives(tokens);
  return {
    roles: DESIGN_SYSTEM.config.roles ?? {},
    modes: modesOf(tokens, COLOR),
    color: (ref, mode) => {
      const [group, ...rest] = ref.split("/");
      if (group !== COLOR.group) throw new Error(`${ref} isn't in the ${COLOR.group} collection, the colors the contrast rules test: a kind and its backgrounds must be`);
      return resolveColor(tokens, primitives, rest.join("/"), mode).hex;
    },
  };
}

/** Every kind of the site against each background in every mode (kindContrastOf with the site's own colors). */
export const kindContrast = (): KindContrast[] => kindContrastOf(siteKindColors());
