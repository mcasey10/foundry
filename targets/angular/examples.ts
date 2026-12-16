// The examples check's rules for an Angular target (check-examples.ts runs them): a screen in the target's examples
// folder is built the way a team outside the design system would build it, from its package alone.
//   • Imports: only what `allowImports` lists (a name, or "name/*" for anything under it) and the example's own files;
//     the same rule as React's. A template or stylesheet a component names (templateUrl, styleUrl, styleUrls) is the
//     example's own file too, so it must be inside the example.
//   • Templates (.html files, and a component's inline `template`): an element or attribute named with the code prefix
//     (tokens.prefix: cu-…) is allowed only as a component's selector, as the coded table and contract give it
//     ("cu-button", or "tbody[cu-fund-row]": the attribute on that element). Anything else with the prefix (a class in
//     class, [class], [class.…] or ngClass, text) is one of the components' own class names, unless
//     `allowClassPrefixes` allows it (the text styles and densities, say, which a package documents for applications
//     to use).
//   • Stylesheets (.css files, and a component's inline `styles`): a selector may name a component by its element or
//     attribute (`cu-button { … }`, `[cu-fund-row]`), to place it; a class with the prefix is a component's own, unless
//     allowed. Custom properties (var(--cu-…)) are the tokens, and never match.
//   • Code (the rest of a .ts file): a string with the prefix is a class name, unless it is a component's selector name.

/** What the check knows about the design system. */
export interface ExampleRules {
  /** tokens.prefix: "cu". */
  prefix: string;
  /** The design system's name, for the messages. */
  designSystem: string;
  /** targets.<id>.examples.allowImports. */
  allowImports: string[];
  /** targets.<id>.examples.allowClassPrefixes. */
  allowClassPrefixes: string[];
  /** Every component's selector: "cu-button", "tbody[cu-fund-row]". */
  selectors: string[];
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The import specifiers of a .ts file, as React's check reads them. */
export const importsOf = (text: string): string[] =>
  [...text.matchAll(/(?:^|\n)\s*import\s+(?:[^"';]+\s+from\s+)?["']([^"']+)["']/g)].map((m) => m[1]);

/** The files a component names beside it: templateUrl, styleUrl, styleUrls. */
export function componentFiles(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/\b(?:templateUrl|styleUrl)\s*:\s*["'`]([^"'`]+)["'`]/g)) out.push(m[1]);
  for (const m of text.matchAll(/\bstyleUrls\s*:\s*\[([^\]]*)\]/g)) for (const s of m[1].matchAll(/["'`]([^"'`]+)["'`]/g)) out.push(s[1]);
  return out;
}

const STRING = String.raw`\`(?:\\[\s\S]|[^\`\\])*\`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'`;

/**
 * A .ts file in three parts: its inline templates, its inline styles, and the code around them (with both blanked
 * out, so the code is read only once).
 */
export function splitComponent(text: string): { templates: string[]; styles: string[]; code: string } {
  const templates: string[] = [];
  const styles: string[] = [];
  let code = text;
  code = code.replace(new RegExp(String.raw`\btemplate\s*:\s*(${STRING})`, "g"), (all, literal: string) => {
    templates.push(literal.slice(1, -1));
    return all.replace(literal, " ".repeat(literal.length));
  });
  code = code.replace(new RegExp(String.raw`\bstyles\s*:\s*(\[\s*(?:(?:${STRING})\s*,?\s*)*\]|${STRING})`, "g"), (all, value: string) => {
    for (const s of value.matchAll(new RegExp(STRING, "g"))) styles.push(s[0].slice(1, -1));
    return all.replace(value, " ".repeat(value.length));
  });
  return { templates, styles, code };
}

/** One check of the prefixed names in a file, with the rules above. */
export class PrefixedNames {
  private readonly name: RegExp;
  private readonly elements = new Set<string>();
  /** Attribute selector name → the elements it may sit on. */
  private readonly attributes = new Map<string, Set<string>>();
  constructor(private readonly rules: ExampleRules) {
    this.name = new RegExp(`(?<![\\w-])\\.?(${escape(rules.prefix)}-[a-z0-9_-]+)`, "g");
    for (const selector of rules.selectors) {
      const host = /^([a-z][a-z0-9]*)\[([^\]=\s]+)\]$/.exec(selector);
      if (host) this.attributes.set(host[2], new Set([...(this.attributes.get(host[2]) ?? []), host[1]]));
      else this.elements.add(selector);
    }
  }
  private allowedClass = (name: string) => this.rules.allowClassPrefixes.some((p) => name.startsWith(`${this.rules.prefix}-${p}`));
  private isSelectorName = (name: string) => this.elements.has(name) || this.attributes.has(name);

  /** A template: elements and attributes must be selectors; every other prefixed name is a class. */
  template(text: string): { classes: string[]; selectors: string[] } {
    const classes: string[] = [];
    const selectors: string[] = [];
    const used = new Set<number>();
    for (const tag of text.matchAll(/<\/?([a-zA-Z][\w-]*)((?:\s+(?:[^\s"'=<>\/]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'<>]+))?)*)\s*\/?>/g)) {
      const element = tag[1].toLowerCase();
      const start = tag.index!;
      if (element.startsWith(`${this.rules.prefix}-`)) {
        used.add(start + (tag[0].startsWith("</") ? 2 : 1));
        if (!this.elements.has(element)) selectors.push(`<${element}>, which is no component's selector`);
      }
      const attrsAt = start + tag[0].indexOf(tag[2]);
      for (const attr of tag[2].matchAll(/\s+([^\s"'=<>\/]+)(\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'<>]+))?/g)) {
        const name = attr[1];
        if (!name.startsWith(`${this.rules.prefix}-`)) continue;
        used.add(attrsAt + attr.index! + attr[0].indexOf(name));
        const hosts = this.attributes.get(name);
        if (!hosts) selectors.push(`the attribute ${name}, which is no component's selector`);
        else if (!hosts.has(element)) selectors.push(`the attribute ${name} on <${element}>, but its selector is ${[...hosts].map((h) => `${h}[${name}]`).join(" or ")}`);
      }
    }
    for (const m of text.matchAll(this.name)) {
      const at = m.index! + (m[0].startsWith(".") ? 1 : 0);
      if (!used.has(at) && !this.allowedClass(m[1])) classes.push(m[1]);
    }
    return { classes, selectors };
  }

  /** A stylesheet: a class with the prefix is a component's own; an element or attribute selector must be a component's. */
  styles(text: string): { classes: string[]; selectors: string[] } {
    const classes: string[] = [];
    const selectors: string[] = [];
    for (const m of text.matchAll(this.name)) {
      if (m[0].startsWith(".")) {
        if (!this.allowedClass(m[1])) classes.push(m[1]);
      } else if (!this.isSelectorName(m[1]) && !this.allowedClass(m[1])) selectors.push(`${m[1]}, which is no component's selector`);
    }
    return { classes, selectors };
  }

  /** Code: a prefixed name is a class, unless it is a component's selector name. */
  code(text: string): { classes: string[]; selectors: string[] } {
    const classes = [...text.matchAll(this.name)].map((m) => m[1]).filter((name) => !this.isSelectorName(name) && !this.allowedClass(name));
    return { classes, selectors: [] };
  }
}

/**
 * The problems of one example file. `where` names it in the messages; `outside(spec)` says whether a relative path
 * from the file leaves the example's folder.
 */
export function exampleFileProblems(where: string, text: string, rules: ExampleRules, outside: (spec: string) => boolean): string[] {
  const problems: string[] = [];
  const names = new PrefixedNames(rules);
  const allowedImport = (spec: string) =>
    spec.startsWith(".") || rules.allowImports.some((allowed) => (allowed.endsWith("/*") ? spec.startsWith(allowed.slice(0, -1)) : spec === allowed));
  const found = { classes: [] as string[], selectors: [] as string[] };
  const add = (r: { classes: string[]; selectors: string[] }) => {
    found.classes.push(...r.classes);
    found.selectors.push(...r.selectors);
  };
  if (where.endsWith(".ts")) {
    for (const spec of importsOf(text)) {
      if (!allowedImport(spec)) problems.push(`${where}: imports "${spec}" (only ${rules.allowImports.join(", ")}, and the example's own files)`);
      if (spec.startsWith(".") && outside(spec)) problems.push(`${where}: imports "${spec}", outside the example`);
    }
    for (const file of componentFiles(text)) if (outside(file)) problems.push(`${where}: names "${file}", outside the example`);
    const { templates, styles, code } = splitComponent(text);
    for (const t of templates) add(names.template(t));
    for (const s of styles) add(names.styles(s));
    add(names.code(code));
  } else if (where.endsWith(".html")) add(names.template(text));
  else add(names.styles(text));
  const classes = [...new Set(found.classes)];
  if (classes.length) problems.push(`${where}: uses ${rules.designSystem}'s internal class names ${classes.join(", ")} (components' markup isn't part of the package's API)`);
  for (const s of [...new Set(found.selectors)]) problems.push(`${where}: uses ${s}`);
  return problems;
}
