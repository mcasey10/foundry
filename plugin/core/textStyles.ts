// Creates or updates the text styles (the token file's typography group) by name. An italic style is a font style
// ("Italic", "Bold Italic"); a text case ("UPPER") is set on the style.
//
// API limitation: TextStyle has no setter for OpenType features, so tabular figures
// ("tnum") cannot be enabled on the Numeric style from a plugin. The style description
// (from the token file) says how to turn it on by hand. Every property is written only when it
// differs, so settings made by hand in Figma (like that one) survive reruns.

import { typography, TextStyleToken } from "./tokens";
import { created, updated, warn } from "./log";
import { setup } from "./setup";

export type TextStyleIndex = Map<string, TextStyle>;

/** How a style's description names its text case. */
const CASE_WORDS: Record<string, string> = { UPPER: "uppercase", LOWER: "lowercase", TITLE: "title case" };

export async function buildTextStyles(): Promise<TextStyleIndex> {
  const index: TextStyleIndex = new Map();
  const group = typography();
  if (!group) return index;
  const family = group.fontFamily;
  const existing = await figma.getLocalTextStylesAsync();
  // The token file's name (`tokens.file` without its folders), named in every style's description.
  const file = setup().tokenModel.file;
  const fileName = file.slice(file.lastIndexOf("/") + 1);

  for (const [name, spec] of Object.entries<TextStyleToken>(group.styles)) {
    const fontName: FontName = { family: spec.fontFamily ?? family, style: spec.fontStyle };
    try {
      await figma.loadFontAsync(fontName);
    } catch {
      warn(`Font ${fontName.family} ${spec.fontStyle} is not available; text style "${name}" skipped. Install it and rerun.`);
      continue;
    }

    let style = existing.find((s) => s.name === name);
    if (style) updated(`Text style ${name}`);
    else {
      style = figma.createTextStyle();
      style.name = name;
      created(`Text style ${name}`);
    }

    if (style.fontName.family !== fontName.family || style.fontName.style !== fontName.style) style.fontName = fontName;
    if (style.fontSize !== spec.fontSize) style.fontSize = spec.fontSize;
    const lh = style.lineHeight;
    if (lh.unit !== "PIXELS" || lh.value !== spec.lineHeight) style.lineHeight = { unit: "PIXELS", value: spec.lineHeight };
    const ls = style.letterSpacing;
    if (ls.unit !== "PIXELS" || ls.value !== spec.letterSpacing) {
      style.letterSpacing = { unit: "PIXELS", value: spec.letterSpacing };
    }
    const decoration = spec.textDecoration === "underline" ? "UNDERLINE" : "NONE";
    if (style.textDecoration !== decoration) style.textDecoration = decoration;
    const textCase: TextCase = spec.textCase ?? "ORIGINAL";
    if (style.textCase !== textCase) style.textCase = textCase;
    const caseWord = CASE_WORDS[textCase] ? `, ${CASE_WORDS[textCase]}` : "";
    const description =
      `${spec.fontSize}/${spec.lineHeight} ${fontName.family} ${spec.fontStyle}${spec.textDecoration ? ", underlined" : ""}${caseWord}. Generated from ${fileName}.` +
      (spec.description ? ` ${spec.description}` : "");
    if (style.description !== description) style.description = description;
    index.set(name, style);
  }
  return index;
}
