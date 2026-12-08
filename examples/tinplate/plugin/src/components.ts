// Tinplate's component pages, on Foundry's scaffold: Button on the Actions page and Badge on the Status page (a page per
// category; Tinplate's names have no folder, so foundry.config.json's componentPages.categories places them). Tinplate
// turns on every pre.11 layout it can show, so each component has its own Figma section: its guidance cards on the left;
// on the right the component with its variant labels, its examples row (named instances: what the annotations point at)
// and, for Button, whose documentation entry has annotations, its annotation block (two-column, with a side marker). The Test page holds every Button variant
// in the Dark theme. The examples are reset before their properties are written, so a rebuild leaves each one as written
// here; Button's variants are laid out again once built (a no-op here, as nothing grows after the set is made).

import { Kit, v, configureFrame, pinModes } from "../../../../plugin/core/helpers";
import {
  combos, defineProp, ensureComponent, ensureComponentSet, ensureFocusRing, ensureFrame, ensureInstance, ensureText, mainOf, prune,
  reference, relayoutVariants, resetInstance, setProps, variantAxes, variantOf, type ComponentSetSpec, type Props,
} from "../../../../plugin/core/ensure";
import { buildComponentsPage } from "../../../../plugin/library/pages/components";
import type { ComponentCheck } from "../../../../plugin/core/setup";
import { docFor } from "../../definitions/docs";
import content from "../../content/figma";

const theme = (kit: Kit, name: string) => v(kit, `Theme/${name}`);
const space = (kit: Kit, name: string) => v(kit, `Space/${name}`);

/** Button: Kind × State, from definitions/components.ts. The same tokens as react/src/Button.css. */
function buttonSpec(kit: Kit): ComponentSetSpec {
  return {
    name: "Button",
    description: docFor("Button")?.description ?? "",
    variants: combos(variantAxes("Button")),
    columnProp: "State",
    async build(comp: ComponentNode, p: Props) {
      const disabled = p.State === "disabled";
      const primary = p.Kind === "primary" && !disabled;
      configureFrame(comp, {
        direction: "HORIZONTAL",
        align: "CENTER",
        padding: { x: space(kit, "large"), y: space(kit, "small") },
        radius: space(kit, "round"),
        fill: theme(kit, primary ? "brand" : "page"),
        stroke: p.Kind === "secondary" && !disabled ? theme(kit, "outline") : undefined,
      });
      const label = await ensureText(kit, comp, "Label", "Button", "", theme(kit, primary ? "on-brand" : disabled ? "ink-muted" : "ink"), 0);
      const ring = ensureFocusRing(kit, comp, p.State === "focus", space(kit, "round"));
      prune(comp, ring ? [label, ring] : [label]);
    },
  };
}

/** Badge: one component with its Text property. The good tone's tokens, as react/src/Badge.css. */
async function ensureBadge(kit: Kit, page: PageNode, section: FrameNode, index: number) {
  const badge = ensureComponent(page, section, index, "Badge", docFor("Badge")?.description ?? "");
  configureFrame(badge, { direction: "HORIZONTAL", align: "CENTER", padding: { x: space(kit, "small") }, radius: space(kit, "round"), fill: theme(kit, "good") });
  const label = await ensureText(kit, badge, "Label", "New", "", theme(kit, "on-tone"), 0);
  prune(badge, [label]);
  reference(badge, "Label", "characters", defineProp(badge, "Text"));
  return badge;
}

/** One named example: an instance of `main`, reset, then its properties written. */
async function example(row: FrameNode, index: number, name: string, main: ComponentNode, values?: Record<string, string>) {
  const instance = await ensureInstance(row, name, main, index);
  resetInstance(instance);
  if (values) setProps(instance, values);
  return instance;
}

/** The component sets, for the check rows. */
export interface Library {
  button: ComponentSetNode;
  badge: ComponentNode;
}

/** Builds the Actions and Status pages (and the Test page's frame) in place. */
export async function buildComponents(kit: Kit, page: PageNode): Promise<Library> {
  const { built } = await buildComponentsPage(kit, page, content.components, {
    async sections(scaffold) {
      const actions = await scaffold.section(1, "Button", "Actions");
      const spec = buttonSpec(kit);
      const button = await ensureComponentSet(kit, page, actions, 1, spec);
      relayoutVariants(button, spec.columnProp, spec.variants);
      await scaffold.header(actions, 2, button.name);
      const buttons = await scaffold.examples(actions, 3, button.name);
      const variant = (Kind: string, State: string) => variantOf(button, { Kind, State });
      prune(buttons, [
        await example(buttons, 0, "Primary", variant("primary", "default")),
        await example(buttons, 1, "Secondary", variant("secondary", "default")),
        await example(buttons, 2, "Primary, focus", variant("primary", "focus")),
        await example(buttons, 3, "Primary, disabled", variant("primary", "disabled")),
      ]);
      await scaffold.annotations(actions, 4, button.name);

      const status = await scaffold.section(1, "Badge", "Status");
      const badge = await ensureBadge(kit, page, status, 1);
      await scaffold.header(status, 2, badge.name);
      const badges = await scaffold.examples(status, 3, badge.name);
      prune(badges, [await example(badges, 0, "New", badge), await example(badges, 1, "Done", badge, { Text: "Done" })]);
      await scaffold.annotations(status, 4, badge.name);

      // The Test page: every Button variant in the Dark theme.
      const test = await scaffold.test(button.name);
      const dark = ensureFrame(test, "Dark", { direction: "HORIZONTAL", wrap: true, gap: space(kit, "large"), padding: space(kit, "large"), fill: theme(kit, "page") }, 0);
      pinModes(kit, dark, { theme: "Dark" });
      const all = button.children.filter((c): c is ComponentNode => c.type === "COMPONENT");
      const placed: SceneNode[] = [];
      for (const [i, comp] of all.entries()) placed.push(await ensureInstance(dark, comp.name, comp, i));
      prune(dark, placed);
      prune(test, [dark]);
      return { button, badge };
    },
  });
  return built;
}

/** The examples row beside a component: in the first frame above it that holds one (its section's right column, or its section frame). */
function examplesRowOf(node: BaseNode, name: string): FrameNode | undefined {
  for (let p = node.parent; p && p.type !== "PAGE"; p = p.parent) {
    const row = "children" in p ? (p.children.find((c) => c.type === "FRAME" && c.name === `Examples/${name}`) as FrameNode | undefined) : undefined;
    if (row) return row;
  }
  return undefined;
}

/**
 * Tinplate's check row, async: every instance in Button's examples row is a Button variant, read where it's walked
 * (mainOf), never through ids gathered elsewhere.
 */
export const checkRows: ComponentCheck[] = [
  {
    component: "Button",
    async problems(set) {
      const row = examplesRowOf(set, "Button");
      if (!row) return ["Button: no examples row"];
      const problems: string[] = [];
      for (const instance of row.findAllWithCriteria({ types: ["INSTANCE"] })) {
        const main = await mainOf(instance);
        if (main?.parent?.id !== set.id) problems.push(`Button's example "${instance.name}" isn't a Button variant`);
      }
      return problems;
    },
  },
];
