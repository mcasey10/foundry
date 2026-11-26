// foundry angular:stub "<Figma name>" [--out <folder>]: writes a new Angular component's four files from its
// definition and contract (the target of kind "angular": targets.<id>.definitions and .contract), in
// <folder>/<file name>/ (by default the target's src/): <name>.ts, <name>.html, <name>.css and <name>.stories.ts.
//
//   • .ts: a standalone component (OnPush, emulated encapsulation) with the selector, and every member the Angular
//     mapping gives (mapping.ts), each typed: variant inputs as VariantValue<"Name", "Axis">, text and instance-swap
//     inputs as strings and booleans as booleans, with the definition's defaults; `disabled` with booleanAttribute;
//     two-way pairs as model(); events as output<void>(); contract inputs as input<unknown>() for you to type.
//   • .html: a root element with the component's class and its text inputs, and an <ng-content> for each slot. With
//     the contract's host, the selector is an attribute on that element (tr[cu-fund-row]) and the template starts
//     with what the element may hold: a row's a cell, a table's a body, a row and a cell (mapping.ts, hostContent).
//   • .css: the host's display (left alone for a host element, which keeps its own), and the root element's rule,
//     empty.
//   • .stories.ts: the Docs text from the documentation registry (targets.<id>.storybook.docs, its docFor), the
//     controls, defaults and actions, a Default story and "All variants" with forced hover, pressed and focus, all from
//     Foundry's Angular story helpers (stories.ts). With a host that needs elements around it (a row, a row group, a
//     cell, a list item), the Default story renders the component inside them (stories.ts, hostTemplate), as "All
//     variants" does, never as a bare <tr> in Storybook's root.
// As written, the four files pass check:parity, check:css and a strict template type-check, once the component is in
// the coded table. It never overwrites a file: if any of the four exists, it writes none and exits 1; nor does it write
// for a component with a property name that doesn't convert to a code name (../react/parity.ts, codeNameProblems).

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { ComponentDef } from "../../format/components";
import type { ComponentContract } from "../../format/contract";
import { angularMembers, classNameFor, fileNameFor, hostContent, hostParents, inputName, selectorFor, type AngularMember } from "./mapping";
import { codeNameProblems } from "../react/parity";
import { angularTarget } from "./target.mjs";

const args = process.argv.slice(2);
const outAt = args.indexOf("--out");
const out = outAt >= 0 ? args.splice(outAt, 2)[1] : undefined;
const [name, ...extra] = args;
if (!name || extra.length || (outAt >= 0 && !out)) {
  console.error('Usage: foundry angular:stub "<Figma name>" [--out <folder>]   (e.g. foundry angular:stub "Controls/Button")');
  process.exit(1);
}

const { config, target, folder, path } = angularTarget();
const importFrom = async (file: string) => import(pathToFileURL(path(file)).href);
const COMPONENTS: Record<string, ComponentDef> = (await importFrom(target.definitions)).COMPONENTS;
const CONTRACT: Record<string, ComponentContract> = (await importFrom(target.contract)).CONTRACT;
const def = COMPONENTS[name];
if (!def) {
  console.error(`${target.definitions} has no component "${name}". Its components: ${Object.keys(COMPONENTS).join(", ")}.`);
  process.exit(1);
}
const contract = CONTRACT[name] ?? {};
const badNames = codeNameProblems(name, def, contract);
if (badNames.length) {
  for (const problem of badNames) console.error(`  ✗ ${problem}`);
  process.exit(1);
}

const file = fileNameFor(name);
const className = classNameFor(name);
const selector = selectorFor(config.tokens.prefix, name, contract.host);
const dir = resolve(out ?? join(folder, "src"), file);
const files = ["ts", "html", "css", "stories.ts"].map((ext) => join(dir, `${file}.${ext}`));
const existing = files.filter((f) => existsSync(f));
if (existing.length) {
  for (const f of existing) console.error(`  ✗ ${relative(process.cwd(), f).replace(/\\/g, "/")} exists`);
  console.error(`angular:stub never overwrites a file: nothing was written for ${name}.`);
  process.exit(1);
}

/** An import specifier from the component's folder to a config path, without the .ts extension. */
const from = (configPath: string) => {
  const rel = relative(dir, path(configPath)).replace(/\\/g, "/").replace(/\.tsx?$/, "");
  return rel.startsWith(".") ? rel : `./${rel}`;
};
const quote = (value: unknown) => JSON.stringify(value);
/** Each component property by its input name. */
const properties = new Map(def.properties.filter((p) => p.type !== "SLOT").map((p) => [inputName(p.name), p]));
/** A member's doc comment: the contract's note, or what the definition says of it. */
const note = (member: AngularMember) => {
  const fromContract = contract.members?.find((m) => ("event" in m ? m.event : "slot" in m ? m.slot : m.input) === member.name);
  if (fromContract) return fromContract.note;
  if (member.axis) return `${member.axis}: ${def.variants[member.axis].join(" | ")}.`;
  if (member.booleanAttribute) return "The disabled state.";
  if (member.from === "state") {
    const parts = Object.entries(contract.stateInputs ?? {}).filter(([, input]) => input === member.name).map(([part]) => `"${part}"`);
    return `The State part ${parts.join(", ")}.`;
  }
  const property = properties.get(member.name);
  return property ? `${property.name} (${property.type.toLowerCase().replace("_", "-")} property).` : "";
};

// The declaration of each member, with its type and default.
const declarations: string[] = [];
const needs = new Set<string>(["ChangeDetectionStrategy", "Component", "ViewEncapsulation"]);
let variantValue = false;
for (const member of angularMembers(def, contract)) {
  if (member.kind === "content") continue;
  const twoWay = member.kind === "model" ? ` With the event ${member.name}Change: bind it as [(${member.name})].` : "";
  const comment = `${note(member)}${twoWay}`.trim();
  if (comment) declarations.push(`  /** ${comment} */`);
  if (member.kind === "output") {
    needs.add("output");
    declarations.push(`  readonly ${member.name} = output<void>();`);
    continue;
  }
  const fn = member.kind === "model" ? "model" : "input";
  needs.add(fn);
  if (member.booleanAttribute) {
    needs.add("booleanAttribute");
    declarations.push(`  readonly ${member.name} = input(false, { transform: booleanAttribute });`);
  } else if (member.axis) {
    variantValue = true;
    declarations.push(`  readonly ${member.name} = ${fn}<VariantValue<${quote(name)}, ${quote(member.axis)}>>(${quote(def.variants[member.axis][0])});`);
  } else if (member.from === "state") {
    declarations.push(`  readonly ${member.name} = ${fn}<boolean>(false);`);
  } else if (member.from === "property") {
    const property = properties.get(member.name);
    const type = member.propertyType === "BOOLEAN" ? "boolean" : "string";
    const fallback = member.propertyType === "BOOLEAN" ? false : "";
    declarations.push(`  readonly ${member.name} = ${fn}<${type}>(${quote(property?.default ?? fallback)});`);
  } else {
    declarations.push(`  readonly ${member.name} = ${fn}<unknown>(undefined); // Give it its type.`);
  }
}

const members = angularMembers(def, contract);
const textInputs = members.filter((m) => m.kind !== "content" && m.from === "property" && m.propertyType === "TEXT");
const slots = members.filter((m) => m.kind === "content");
const root = `${config.tokens.prefix}-${file}`;

const ts = `// ${name}: started by \`foundry angular:stub\` from ${target.definitions} and ${target.contract}.
import { ${[...needs].sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" })).join(", ")} } from "@angular/core";
${variantValue ? `import type { VariantValue } from ${quote(from(target.definitions))};\n` : ""}
@Component({
  selector: ${quote(selector)},
  templateUrl: "./${file}.html",
  styleUrl: "./${file}.css",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.Emulated,
})
export class ${className} {
${declarations.join("\n")}
}
`;

// The root element (the first of hostContent's) has the component's class; the innermost holds the text and slots.
const [outer, ...inner] = hostContent(contract.host);
const content = `${textInputs.map((m) => `<span>{{ ${m.name}() }}</span>`).join("")}${slots
  .map((m) => (m.select ? `<ng-content select="${m.select}" />` : "<ng-content />"))
  .join("")}`;
const html = `<${outer} class="${root}">${inner.map((e) => `<${e}>`).join("")}${content}${[...inner].reverse().map((e) => `</${e}>`).join("")}</${outer}>
`;

const hostRule = contract.host ? `/* The host is a native <${contract.host}>: it keeps its own display. */` : ":host {\n  display: inline-block;\n}";
const css = `${hostRule}

.${root} {
}
`;

const notInCode = Object.keys(contract.notInCode ?? {}).filter((axis) => axis in def.variants);
const dropped = notInCode.map(inputName);
const storybook = target.storybook ?? {};
const title = `${storybook.docsTitle ?? ""}${name}`;
// A host that needs elements around it (a row needs a table and a body): the Default story renders it inside them.
const parents = hostParents(contract.host);
const wrapped = parents.length > 0;
const around = parents.map((p) => `a <${p}>`);
const aroundText = around.length > 1 ? `${around.slice(0, -1).join(", ")} and ${around[around.length - 1]}` : around[0];
const defaultStory = wrapped
  ? `/** A <${contract.host}> means what it means only inside ${aroundText}: the story renders it there, as "All variants" does. */
export const Default: Story = {
  render: (args) => ({ props: args, template: hostTemplate(${quote(selector)}, argsToTemplate(args)) }),
};`
  : "export const Default: Story = {};";
const stories = `// ${name}'s stories: started by \`foundry angular:stub\`. The Docs text, controls, defaults and actions come from the
// definitions, the contract and the documentation registry, through Foundry's Angular story helpers.
import { ${wrapped ? "argsToTemplate, " : ""}moduleMetadata, type Meta, type StoryObj } from "@storybook/angular";
import {
  FORCED_STATES,
  angularArgTypes,
  angularDefaultArgs,
  angularVariantGrid,
  docsText,${wrapped ? "\n  hostTemplate," : ""}
  variantsTemplate,
} from "@mcasey10/foundry/targets/angular/stories";
import { COMPONENTS } from ${quote(from(target.definitions))};
import { CONTRACT } from ${quote(from(target.contract))};
${storybook.docs ? `import { docFor } from ${quote(from(storybook.docs))};\n` : ""}import { ${className} } from "./${file}";

const NAME = ${quote(name)};
const def = COMPONENTS[NAME];
${storybook.docs ? "const doc = docFor(NAME);\n" : ""}
const meta: Meta<${className}> = {
  title: ${quote(title)},
  component: ${className},
  tags: ["autodocs"],
  decorators: [moduleMetadata({ imports: [${className}] })],
  parameters: { docs: { description: { component: ${storybook.docs ? "doc ? docsText(def, doc) : \"\"" : "\"\""} } } },
  argTypes: angularArgTypes(def, CONTRACT[NAME]),
  args: angularDefaultArgs(def, CONTRACT[NAME]),
};
export default meta;
type Story = StoryObj<${className}>;

${defaultStory}

/** Every variant, laid out like the Figma variant set, with hover, pressed and focus forced. */
export const AllVariants: Story = {
  name: "All variants",
  parameters: { pseudo: FORCED_STATES, controls: { disable: true } },
  render: () =>
    variantsTemplate({
      grid: angularVariantGrid(def, CONTRACT[NAME]),
      selector: ${quote(selector)},${
        dropped.length
          ? `\n      // ${notInCode.join(", ")}: not an input in code (the contract's notInCode).\n      inputs: ({ ${dropped.map((d) => `${d}: _${d}`).join(", ")}, ...props }) => props,`
          : ""
      }
    }),
};
`;

mkdirSync(dir, { recursive: true });
for (const [f, text] of [
  [files[0], ts],
  [files[1], html],
  [files[2], css],
  [files[3], stories],
] as const) {
  writeFileSync(f, text);
  console.log(`  wrote ${relative(process.cwd(), f).replace(/\\/g, "/")}`);
}
const source = relative(folder, files[0]).replace(/\\/g, "/");
console.log(`${name}: 4 files written for ${className} (${selector}). Add it to ${relative(dirname(path(target.coded)), path(target.coded)).replace(/\\/g, "/")}: ${quote(name)}: { component: ${quote(className)}, source: ${quote(source)} }`);
