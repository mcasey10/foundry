#!/usr/bin/env node
// Builds the website's token reference from the token file and the config's collections (tokens.collections: their
// type, shape, modes and aliases), with the words of the design system's content module (foundry.config.json
// `site.tokenSite`: title, description, heading, lead, the sections in order with each one's words, type samples):
//   site/tokens/index.html  The token reference, in the website's page shell (site/shell.mjs): each flat color
//                     collection in every mode with its alias, the color ramps, the dimension scales, the moded
//                     dimension collections (density) with what each value aliases, type specimens, and every contrast
//                     pair with its ratio. CSS inlined; nothing is loaded from another site
//   site/tokens.css   The token CSS from foundry/tokens/css.mjs (the same text `foundry tokens:css` writes)
//   site/fonts/       The web font files (site.fonts: `files` from the folder `from`), with their license (`license`),
//                     for every page of the website. Skipped, with a note, when a file isn't there: the pages then
//                     use the font only if it's installed. Nothing without site.fonts
// The site's addresses come from the export's index.json (written from the addresses module), or, for a design system
// without the AI export (no `ai`), the repository's from the addresses module itself (addresses.repository). The
// footer's words come from the page list (site.pages), or from the token reference's own words (`footer`) when there
// is no page list. With site.family, the strip's addresses come from the addresses module. The rest of the website is
// built by site/pages.ts. Runs through tsx, since the content modules are TypeScript. The contrast results come from
// foundry/tokens/load.mjs, the same code as `foundry contrast`.
//
// Usage: foundry tokens:site   (output in site/, which is gitignored)

import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { COLOR, DESIGN_SYSTEM, collectionOf, defaultModeOf, modesOf, loadTokens, entries, flattenPrimitives, aliasOf, evaluateContrast } from "./load.mjs";
import { cssVar, cssClass, buildTokenCss } from "./css.mjs";
import { FONT_FILES, esc, renderPage, setAddresses, setFooter } from "../site/shell.mjs";

// Paths from the design system's root (the folder of foundry.config.json): the site folder, the fonts, the export.
const { root, config } = DESIGN_SYSTEM;
const CSS = config.css;
const outDir = resolve(root, config.site.out);
const tokens = loadTokens();
const primitives = flattenPrimitives(tokens);
const [LIGHT, DARK] = modesOf(tokens, COLOR);

// The fonts (site.fonts), from the package the code target loads (FONT_FILES in site/shell.mjs). Change both together.
const FONTS = config.site.fonts ? resolve(root, config.site.fonts.from) : null;
const HAS_FONTS = FONTS !== null && Object.values(FONT_FILES).every((file) => existsSync(resolve(FONTS, file)));
const importModule = async (path) => await import(pathToFileURL(resolve(root, path)).href);
const importDefault = async (path) => (await importModule(path)).default;
/** The addresses module (addresses.module), when the strip or the links need it. */
const ADDRESSES = config.addresses && (config.site.family || !config.ai) ? await importModule(config.addresses.module) : null;
/**
 * The website's addresses, as the export wrote them from the addresses module; without the export, the repository's
 * from the module itself (no releases link then).
 */
function siteLinks() {
  if (config.ai) return JSON.parse(readFileSync(resolve(root, config.ai.out, "index.json"), "utf8")).links;
  const name = config.addresses?.repository;
  const repository = name ? ADDRESSES?.[name] : undefined;
  if (typeof repository !== "string") throw new Error("tokens:site: without the AI export (ai), the footer's repository link comes from addresses.repository, a constant of addresses.module, and there is none");
  return { repository };
}
const LINKS = siteLinks();
const VERSION = tokens.$meta?.version ?? "?";
/** The page's words: title, description, heading, lead, the sections and their words, type samples (site.tokenSite). */
const COPY = await importDefault(config.site.tokenSite);
// The footer every page shows, from the page list; without one, from the token reference's own words.
const FOOTER = config.site.pages ? (await importDefault(config.site.pages)).footer : COPY.footer;
if (!FOOTER) throw new Error(`tokens:site: no footer words: foundry.config.json has no site.pages, so ${config.site.tokenSite} gives them as \`footer\``);
setFooter(FOOTER);
if (ADDRESSES) setAddresses(ADDRESSES);
/** The site's color modes (site.colorCollection), in order, for the lead. */
const SITE_MODES = modesOf(tokens, collectionOf(config.site.colorCollection));

// ------------------------------------------------------------ the collections each section shows

const COLLECTIONS = config.tokens.collections;
const moded = (c) => c.modes === "$modes";
/** Each kind of section's collections, in the config's order. */
const KINDS = {
  color: COLLECTIONS.filter((c) => c.type === "color" && c.shape === "flat"),
  primitives: COLLECTIONS.filter((c) => c.type === "color" && c.shape === "ramps"),
  scales: COLLECTIONS.filter((c) => c.type === "dimension" && !moded(c)),
  density: COLLECTIONS.filter((c) => c.type === "dimension" && moded(c)),
};
/** A token's CSS name in its collection: "text/primary" in color → "--stl-color-text-primary". */
const varOf = (collection, name) => cssVar(CSS.groups[collection.group].name.replace("{name}", name));
/** A collection's heading inside a section: only when the section shows more than one collection. */
const subheading = (list, collection) => (list.length > 1 ? `<h3>${esc(collection.name)}</h3>` : "");

// ------------------------------------------------------------ index.html

function swatch(hex, label) {
  return `<span class="swatch" style="background:${hex}" role="img" aria-label="${esc(label)}"></span>`;
}

/** A color token's value in a mode: { hex, alias }, the alias being the primitive it names (if it names one). */
function colorValue(collection, name, mode) {
  const token = tokens[collection.group][name];
  const raw = moded(collection) ? token[mode] : token;
  if (raw === undefined) throw new Error(`Token ${name} has no value for mode ${mode}`);
  const alias = aliasOf(raw);
  if (!alias) return { hex: raw, alias: null };
  if (!primitives[alias]) throw new Error(`Token ${name} (${mode}) aliases unknown primitive ${alias}`);
  return { hex: primitives[alias], alias };
}

function colorSection(section) {
  const tables = KINDS.color.map((collection) => {
    const group = tokens[collection.group];
    const notes = group.$notes ?? {};
    const noteFor = (name) => notes[name] ?? notes[name.split("/")[0]] ?? "";
    const modes = modesOf(tokens, collection);
    const rows = entries(group).map(([name]) => {
      const cell = (mode) => {
        const r = colorValue(collection, name, mode);
        return `<td><div class="token-value">${swatch(r.hex, `${name} in ${mode}: ${r.hex}`)}<span><code>${esc(r.alias ?? r.hex)}</code><br><span class="muted">${r.hex}</span></span></div></td>`;
      };
      return `<tr><th scope="row"><code>${esc(name)}</code><div class="note">${esc([group.$descriptions?.[name], noteFor(name)].filter(Boolean).join(" "))}</div></th>${modes.map(cell).join("")}<td><code>${varOf(collection, name)}</code></td></tr>`;
    });
    return `${subheading(KINDS.color, collection)}<div class="table-wrap"><table>
      <thead><tr><th>Token</th>${modes.map((mode) => `<th>${esc(mode)}</th>`).join("")}<th>CSS</th></tr></thead>
      <tbody>${rows.join("")}</tbody>
    </table></div>`;
  });
  return `
  <section id="color">
    <h2>${esc(section.heading)}</h2>
    <p>${section.intro}</p>
    ${tables.join("\n    ")}
  </section>`;
}

function primitivesSection(section) {
  const ramps = KINDS.primitives.flatMap((collection) =>
    Object.entries(tokens[collection.group]).map(([ramp, steps]) => {
      const chips = Object.entries(steps)
        .map(([step, hex]) => `<li>${swatch(hex, `${ramp}/${step}: ${hex}`)}<span>${esc(step)}</span><span class="muted">${hex}</span></li>`)
        .join("");
      return `<div class="ramp"><h3>${esc(ramp)}</h3><ul>${chips}</ul></div>`;
    })
  );
  return `<section id="primitives"><h2>${esc(section.heading)}</h2><p>${section.intro}</p>${ramps.join("")}</section>`;
}

/** The Figma scopes a token gets (the collection's figmaScopes: the first rule that matches its name). */
const scopesOf = (collection, name) => (collection.figmaScopes ?? []).find((r) => r.match === undefined || new RegExp(r.match).test(name))?.scopes ?? [];

function scaleSection(section) {
  const bars = (collection) =>
    entries(tokens[collection.group])
      .map(([name, v]) => {
        const radius = scopesOf(collection, name).includes("CORNER_RADIUS");
        const shape = radius
          ? `<span class="radius-demo" style="border-radius:${Math.min(v, 24)}px"></span>`
          : `<span class="bar" style="width:${Math.min(v, 240)}px"></span>`;
        return `<tr><th scope="row"><code>${esc(name)}</code></th><td>${v}px</td><td>${shape}</td><td><code>${varOf(collection, name)}</code></td></tr>`;
      })
      .join("");
  return `
  <section id="scales">
    <h2>${esc(section.heading)}</h2>
    <p>${section.intro}</p>
    <div class="table-wrap"><table><thead><tr><th>Token</th><th>Value</th><th>Preview</th><th>CSS</th></tr></thead>
      <tbody>${KINDS.scales.map(bars).join("")}</tbody></table></div>
  </section>`;
}

function densitySection(section) {
  const parts = KINDS.density.map((collection) => {
    const modes = modesOf(tokens, collection);
    const defaultMode = defaultModeOf(tokens, collection);
    const selectors = CSS.groups[collection.group].modes ?? {};
    // How CSS chooses each other mode: a class (.stl-density-compact) or an attribute ([data-density="compact"]).
    const switches = modes
      .filter((m) => m !== defaultMode)
      .flatMap((m) => {
        const s = selectors[m] ?? {};
        if (s.class) return [`<code>.${cssClass(s.class.replace("{mode}", m))}</code>`];
        if (s.attribute) return [`<code>[${esc(s.attribute.name)}="${esc(s.attribute.value)}"]</code>`];
        return [];
      });
    const head = modes.map((m) => `<th>${esc(m)}</th>`).join("");
    const rows = entries(tokens[collection.group])
      .map(([name, t]) => {
        const cells = modes.map((m) => {
          const a = aliasOf(t[m]);
          const px = a ? (collection.aliases ?? []).map((group) => tokens[group]?.[a]).find((v) => v !== undefined) : t[m];
          return `<td><code>${esc(a ?? t[m])}</code> <span class="muted">${px}px</span></td>`;
        }).join("");
        return `<tr><th scope="row"><code>${esc(name)}</code></th>${cells}</tr>`;
      })
      .join("");
    return `${subheading(KINDS.density, collection)}<p>${section.intro({ defaultMode: esc(defaultMode), switches })}</p>
    <div class="table-wrap"><table><thead><tr><th>Token</th>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
  });
  return `
  <section id="density">
    <h2>${esc(section.heading)}</h2>
    ${parts.join("\n    ")}
  </section>`;
}

function typeSection(section) {
  const typography = tokens[config.tokens.typography.group];
  const rows = entries(typography.styles)
    .map(([name, s]) => {
      const sample = s.tabularFigures ? COPY.samples.numeric : s.fontFamily ? COPY.samples.mono : COPY.samples.text;
      const spec = `${s.fontFamily ?? typography.fontFamily} ${s.fontStyle} · ${s.fontSize}/${s.lineHeight} · ${s.letterSpacing}px`;
      const className = cssClass(CSS.textClass.replace("{name}", name));
      return `<tr><th scope="row">${esc(name)}<div class="note">${esc(spec)}${s.tabularFigures ? " · tabular figures" : ""}${s.textDecoration ? " · underlined" : ""}</div></th><td class="${className}">${esc(sample)}</td><td><code>.${className}</code></td></tr>`;
    })
    .join("");
  return `
  <section id="type">
    <h2>${esc(section.heading)}</h2>
    <p>${section.intro({ fontFamily: esc(typography.fontFamily) })}</p>
    <div class="table-wrap"><table><thead><tr><th>Style</th><th>Specimen</th><th>CSS</th></tr></thead><tbody>${rows}</tbody></table></div>
  </section>`;
}

function contrastSection(section, results) {
  const failures = results.filter((r) => !r.pass).length;
  const rows = results
    .map((r) => {
      const status = r.exempt ? "Info" : r.pass ? "Pass" : "Fail";
      const icon = r.exempt ? "ⓘ" : r.pass ? "✓" : "✕";
      const req = r.min === null ? "reported only" : `${r.min}:1`;
      // The sample is drawn the way the rule judges it: large (24px) for the 3:1 levels, and marked disabled
      // for disabled content, which WCAG exempts (so automated contrast checks skip it, as they should).
      const sample = `<span class="pair${r.level === "body" ? "" : " pair--large"}" style="color:${r.fgHex};background:${r.bgHex}"${r.exempt ? ' aria-disabled="true"' : ""}>Aa</span>`;
      return `<tr><td>${esc(r.mode)}</td><td>${esc(r.rule)}</td><td>${sample}</td><td><code>${esc(r.fg)}</code><br><span class="muted">on</span> <code>${esc(r.bg)}</code></td><td class="num">${r.ratio.toFixed(2)}:1</td><td>${esc(r.level)} · ${req}</td><td><span class="status status-${status.toLowerCase()}">${icon} ${status}</span></td></tr>`;
    })
    .join("");
  return `
  <section id="contrast">
    <h2>${esc(section.heading)}</h2>
    <p>${section.intro({ pairs: results.length, modes: modesOf(tokens, COLOR).length, failures })}</p>
    <div class="table-wrap"><table>
      <thead><tr><th>Mode</th><th>Rule</th><th>Sample</th><th>Pair</th><th>Ratio</th><th>Requirement</th><th>Result</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>
  </section>`;
}

// The token reference's own styles; the page shell styles the rest. Colors and radii by role (foundry.config.json
// `roles`), which the shell resolves.
const PAGE_CSS = `
.intro { margin-bottom: 8px; }
.sections { display: flex; flex-wrap: wrap; gap: 4px 16px; margin: 16px 0 0; padding: 0; list-style: none; }
main section { background: role(panel); border: 1px solid role(border); border-radius: role(radiusMd); padding: 24px; margin: 24px 0; scroll-margin-top: 16px; }
main section h2 { margin-bottom: 4px; }
main section p { color: role(textMuted); }
h3 { font-size: 14px; text-transform: capitalize; }
th[scope="row"] { font-weight: 600; }
td code, th code { font-size: 12px; line-height: 16px; background: none; padding: 0; }
.note { color: role(textMuted); font-size: 12px; font-weight: 400; max-width: 36ch; }
.token-value { display: flex; gap: 8px; align-items: center; }
.swatch { display: inline-block; width: 32px; height: 32px; flex: none; border-radius: role(radiusSm); border: 1px solid role(border); }
.ramp ul { display: flex; flex-wrap: wrap; gap: 8px; list-style: none; padding: 0; margin: 0; }
.ramp li { display: grid; gap: 2px; font-size: 12px; width: 72px; }
.ramp .swatch { width: 72px; height: 40px; }
.bar { display: inline-block; height: 12px; background: role(accent); border-radius: 2px; min-width: 1px; }
.radius-demo { display: inline-block; width: 48px; height: 32px; border: 2px solid role(accent); }
.pair { display: inline-block; padding: 4px 8px; border-radius: role(radiusSm); font-weight: 600; border: 1px solid role(border); }
.pair--large { font-size: 24px; line-height: 28px; }
.num { font-variant-numeric: tabular-nums; text-align: right; white-space: nowrap; }
.status { font-weight: 600; white-space: nowrap; }
.status-pass { color: role(positive); }
.status-fail { color: role(critical); }
.status-info { color: role(textMuted); }
@media (max-width: 640px) { main section { padding: 16px; } }
`;

/** Each section's builder, and what it needs to have something to show. */
const SECTIONS = {
  color: { build: colorSection, has: () => KINDS.color.length > 0, needs: "a flat color collection" },
  primitives: { build: primitivesSection, has: () => KINDS.primitives.length > 0, needs: "a color collection of shape \"ramps\"" },
  scales: { build: scaleSection, has: () => KINDS.scales.length > 0, needs: "a dimension collection with one mode" },
  density: { build: densitySection, has: () => KINDS.density.length > 0, needs: "a dimension collection with modes" },
  type: { build: typeSection, has: () => Boolean(config.tokens.typography), needs: "text styles (tokens.typography)" },
  contrast: { build: contrastSection, has: () => Boolean(config.tokens.contrast), needs: "contrast rules (tokens.contrast)" },
};
for (const section of COPY.sections) {
  const kind = SECTIONS[section.id];
  if (!kind) throw new Error(`${config.site.tokenSite} lists a section "${section.id}", which the token reference doesn't have`);
  if (!kind.has()) throw new Error(`${config.site.tokenSite} lists the ${section.id} section, but the config has no ${kind.needs}`);
}

function buildHtml(results) {
  const links = COPY.sections.map((section) => `<li><a href="#${section.id}">${esc(section.label)}</a></li>`);
  const menu = [];
  for (let i = 0; i < links.length; i += 3) menu.push(`  ${links.slice(i, i + 3).join("")}`);
  const main = `
<h1>${esc(COPY.heading)}</h1>
<p class="lead intro">${COPY.lead({ light: esc(LIGHT), dark: esc(DARK), modes: SITE_MODES.map((m) => esc(m)), version: esc(VERSION) })}</p>
<nav aria-label="Token sections"><ul class="sections">
${menu.join("\n")}
</ul></nav>
${COPY.sections.map((section) => SECTIONS[section.id].build(section, results)).join("\n")}`;
  return renderPage({
    title: COPY.title,
    description: COPY.description,
    base: "../",
    current: "tokens",
    main,
    css: PAGE_CSS,
    version: VERSION,
    repositoryUrl: LINKS.repository,
    releasesUrl: LINKS.releases,
  });
}

const css = buildTokenCss(tokens);
const results = evaluateContrast(tokens);
mkdirSync(resolve(outDir, "tokens"), { recursive: true });
writeFileSync(resolve(outDir, "tokens.css"), css);
writeFileSync(resolve(outDir, "tokens/index.html"), buildHtml(results));
const fontFiles = Object.values(FONT_FILES);
if (HAS_FONTS && fontFiles.length) {
  mkdirSync(resolve(outDir, "fonts"), { recursive: true });
  for (const file of fontFiles) copyFileSync(resolve(FONTS, file), resolve(outDir, "fonts", file));
  const license = config.site.fonts.license;
  if (license) copyFileSync(resolve(root, license), resolve(outDir, "fonts", basename(license)));
} else if (FONTS !== null && fontFiles.length) {
  console.log(`The font files aren't in ${config.site.fonts.from}, so site/fonts/ was skipped (install them to include them).`);
}
const failures = results.filter((r) => !r.pass).length;
console.log(`Wrote site/tokens/index.html and site/tokens.css — ${results.length} contrast pairs, ${failures} failure(s).`);
