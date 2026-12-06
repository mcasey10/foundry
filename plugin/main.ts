// The plugin's entry logic: a design system's entry (its main.ts) calls runPlugin with its config, its token file,
// its tables, and the builders of its library pages and examples. A menu command that is one of the config's
// examples (`figma.examples`) builds that example; any other builds the library. Safe to rerun. Before anything is
// built, every page the registry builds must be one of the library's pages (`figma.pages`); if one isn't, the run
// stops with one line. With `figma.plugin.nameFile`, the console's first line and the notification name the file.

import { buildLibrary } from "./library/buildLibrary";
import { report, printReport } from "./core/log";
import { useSetup, setup, logPrefix, PluginSetup } from "./core/setup";

/** With `figma.plugin.nameFile`, the file's name before the notification ("<file name>: "); otherwise nothing. */
const fileLabel = () => (setup().figma.plugin?.nameFile ? `${figma.root.name}: ` : "");

function finish(what: string, extra = "") {
  printReport();
  const counts = `(${report.created.length} created, ${report.updated.length} updated)${extra}`;
  const warnings = report.warnings.length ? ` — ${report.warnings.length} warning(s), see console` : "";
  figma.closePlugin(`${fileLabel()}${what} ${counts}${warnings}`);
}

async function run() {
  const { figma: config, examples } = setup();
  if (config.plugin?.nameFile) console.log(`${logPrefix()} Building "${figma.root.name}"`);
  const example = (config.examples ?? []).find((e) => e.command === figma.command);
  const result = example ? await examples[example.id]() : await buildLibrary();
  figma.viewport.scrollAndZoomIntoView([result.focus]);
  finish(result.summary, result.extra);
}

/** The registry's pages that aren't library pages (`figma.pages`), in one line; undefined when there are none. */
function registryProblem(s: PluginSetup): string | undefined {
  const library = s.figma.pages ?? [];
  const missing = s.pages.map((p) => p.page).filter((page) => !library.includes(page));
  if (!missing.length) return undefined;
  const one = missing.length === 1;
  return `the registry's page${one ? "" : "s"} ${missing.map((p) => `"${p}"`).join(", ")} ${one ? "isn't" : "aren't"} in figma.pages`;
}

export function runPlugin(s: PluginSetup) {
  useSetup(s);
  const problem = registryProblem(s);
  if (problem) {
    figma.closePlugin(`${s.designSystem.name} failed: ${problem}`);
    return;
  }
  run().catch((e: Error) => {
    console.error(e);
    figma.closePlugin(`${s.designSystem.name} failed: ${e.message}`);
  });
}
