// The config's roles (foundry.config.json `roles`, handed over by runPlugin) as the plugin draws with them: each role
// names a token as "<group>/<name>" ("color/surface/panel", "spacing/space/24") or a text style as
// "<typography group>/<style>" ("typography/Body"). Foundry's drawing helpers and documentation pages take every token
// and text style from here, never by a design system's own names. A role a page needs that the config doesn't name
// stops the build with one line.

import type { Roles } from "../../config/types";
import { collectionName, type KitVariables } from "./variables";
import { setup } from "./setup";

export type Role = keyof Roles;

/** The role's reference, or a stop naming the role. */
function ref(role: Role): string {
  const value = setup().roles?.[role];
  if (!value) throw new Error(`foundry.config.json has no roles.${role}: the Figma pages are drawn with it`);
  return value;
}

/**
 * The variable a role names, in the collection of its token group. `tone` fills a "{tone}" in the role
 * (toneSubtle, toneStrong).
 */
export function roleVar(kit: KitVariables, role: Role, tone?: string): Variable {
  let value = ref(role);
  if (tone !== undefined) value = value.replace("{tone}", tone);
  const slash = value.indexOf("/");
  const key = `${collectionName(value.slice(0, slash))}/${value.slice(slash + 1)}`;
  const variable = kit.vars.get(key);
  if (!variable) throw new Error(`Variable not found: ${key} (roles.${role})`);
  return variable;
}

/**
 * The text style a role names. A design system without text styles (no `tokens.typography`) has none: then this is
 * "", and text drawn with it uses Figma's default font.
 */
export function roleStyle(role: Role): string {
  const group = setup().tokenModel.typography?.group;
  if (group === undefined) return "";
  const value = ref(role);
  if (!value.startsWith(`${group}/`)) throw new Error(`roles.${role} names ${value}, which isn't a text style (${group}/<style>)`);
  return value.slice(group.length + 1);
}
