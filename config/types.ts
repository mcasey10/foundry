// The shape of foundry.config.json, format 1, for Foundry's TypeScript code. schema.json is what load.mjs
// checks a file against; keep the two in step.

/** A path relative to the folder that holds foundry.config.json. */
export type Path = string;

export interface Collection {
  /** The group's key in the token file. */
  group: string;
  /** The Figma collection name; DTCG `$extensions.collection`. */
  name: string;
  type: "color" | "dimension";
  /** `ramps`: group → ramp → step → value. `flat`: name → value, or name → { mode: value }. */
  shape: "ramps" | "flat";
  /** Read the group's `$modes`, or a fixed list (a single-mode collection's one Figma mode name). */
  modes: "$modes" | string[];
  /** The mode `$value`, `:root` and generated pages use; "first" for the first of `modes`. */
  defaultMode: string;
  /** Collections a value may alias, by `{name}`. */
  aliases?: string[];
  /** Every value must be an alias. */
  aliasesRequired?: boolean;
  /** Shown in Figma and described in `$descriptions`; false = hidden from publishing. */
  published: boolean;
  /** First match wins; the last rule has no `match`. */
  figmaScopes?: { match?: string; scopes: string[] }[];
}

/** How a non-default mode is chosen in CSS. */
export interface ModeSelector {
  root?: true;
  attribute?: { name: string; value: string };
  media?: string;
  comment?: string;
  class?: string;
}

/**
 * The token each part of a generated page is styled with, as "<group>/<name>" ("color/surface/panel",
 * "spacing/radius/md"); a text style as "<typography group>/<style>". The website's page shell and token reference
 * use them (page CSS names them as role(panel)), and so do the Figma plugin's documentation pages and drawing helpers
 * (plugin/core/roles.ts). Each is optional until something uses it.
 */
export interface Roles {
  /** The page's background. */
  surface?: string;
  /** Panels and the header. */
  panel?: string;
  /** A raised surface (the skip link). */
  raised?: string;
  /** A hovered or quiet surface: code and pre backgrounds. */
  hover?: string;
  border?: string;
  borderStrong?: string;
  text?: string;
  textMuted?: string;
  /** Links and the chosen color mode's button. */
  accent?: string;
  /** Text on an accent fill. */
  onAccent?: string;
  /** The focus ring. */
  focus?: string;
  /** A passing result's text (the token reference's contrast table). */
  positive?: string;
  /** A failing result's text. */
  critical?: string;
  radiusXs?: string;
  radiusSm?: string;
  radiusMd?: string;
  /** The text style whose class the page's body carries. */
  textBody?: string;
  /** The text style whose font code is set in (css.monoFallback without it). */
  mono?: string;
  // The website's page renderers (site/render) use the roles above, radiusPill, and these:
  /** A disabled button's text (the step-through's Previous and Next). */
  textDisabled?: string;
  /** A disabled button's fill. */
  surfaceDisabled?: string;
  /** The thinnest width, 1px: the box that holds text shown only to screen readers. */
  hairline?: string;
  // The Figma plugin's documentation pages and drawing helpers use the roles above and these:
  /** A light accent fill: number badges, size and radius samples. */
  accentSubtle?: string;
  /** A note's text, such as a limit the plugin can't set (Foundations, under the type specimens). */
  note?: string;
  /** The edge of a "do" example (do / don't pairs); its icon and word are `positive`. */
  positiveBorder?: string;
  /** The edge of a "don't" example; its icon and word are `critical`. */
  criticalBorder?: string;
  /** A stage's fill in a stage diagram, with {tone} for the stage's tone ("color/status/{tone}-subtle"). */
  toneSubtle?: string;
  /** A stage's text in a stage diagram, with {tone} for the stage's tone. */
  toneStrong?: string;
  radiusPill?: string;
  /** The spacing steps documentation frames use, smallest first. */
  space2xs?: string;
  spaceXs?: string;
  spaceSm?: string;
  spaceMd?: string;
  spaceLg?: string;
  spaceXl?: string;
  space2xl?: string;
  space3xl?: string;
  /** A documentation page's padding and the gap between its sections. */
  pagePadding?: string;
  /** The height of a spacing bar (Foundations). */
  barHeight?: string;
  /** Text styles: page titles, section titles, panel headings, strong body text, links, labels, captions. */
  textDisplay?: string;
  textTitle?: string;
  textHeading?: string;
  textBodyStrong?: string;
  textLink?: string;
  textLabel?: string;
  textCaption?: string;
  /** The guidance cards' fill (`figma.guidanceColumn: "cards"`); `panel` without it. */
  card?: string;
  /**
   * The website's kinds of box (kind1, kind2, …, up to kind99): each a color token of the design system's own, which
   * a drawing's kindN-outline and kindN-fill classes draw (format/article.ts). Each needs at least 3:1 against
   * `surface` and `panel` in every color mode; the article renderer checks it when a page draws a kind.
   */
  [kind: `kind${number}`]: string | undefined;
}

export interface FoundryConfig {
  $schema?: string;
  format: number;
  designSystem: {
    name: string;
    id: string;
    tagline?: string;
    versionFrom: Path;
    versionedParts?: Path[];
    /**
     * The design system's sample product, a product built with it to show it in use: its name and whether it's done or
     * still to come, or absent (none). The build diagrams' Build 2 names it.
     */
    sampleProduct?: { name: string; status: "done" | "coming" } | { name?: undefined; status: "absent" };
  };
  tokens: {
    file: Path;
    prefix: string;
    namesModule?: Path;
    collections: Collection[];
    typography?: { group: string };
    /** foundry tokens:dtcg: its file, the module that gives its words (format/ai.ts DtcgContent), its extension key. */
    dtcg?: { out?: Path; content?: Path; extensionKey?: string };
    contrast?: { group: string; collection: string; levels: Record<string, number | null> };
  };
  css: {
    header: string;
    rootOrder: string[];
    groups: Record<string, { name: string; comment: string; modes?: Record<string, ModeSelector> }>;
    fontFamilyVar?: string;
    fontFallback?: string;
    monoFallback?: string;
    textClass?: string;
    /** check:css reads @container conditions: every length must be a token's value (group, name pattern). */
    containerQueries?: { group: string; match: string };
  };
  figma?: {
    plugin?: {
      name: string;
      id: string;
      key?: string;
      logPrefix?: string;
      /** The build names its file in its first console line and its notification. */
      nameFile?: boolean;
      commands?: { name: string; command: string }[];
    };
    pinModes?: Record<string, string>;
    pages?: string[];
    redrawnPages?: string[];
    componentsPage?: string;
    /** Components on a page per category, instead of componentsPage (plugin/core/plan.ts ComponentPagesConfig). */
    componentPages?: { pages: string[]; previous?: string[]; layout?: "annotated"; categories?: Record<string, string> };
    /** A page for checks: the last library page, never redrawn, holding no main component. */
    testPage?: string;
    /** With web: every published variable's Web code syntax is its CSS custom property (plugin/core/codeSyntax.ts). */
    codeSyntax?: { web: boolean };
    // pre.11's opt-in layouts (plugin/core/plan.ts pre11ConfigProblems), each off without its key:
    /** Each component's documentation in its own top-level Figma section; the page frame holds the heading, intro and contents. */
    componentSections?: boolean;
    /** The guidance column in four cards: Description, Definition, Usage guidance, In code. */
    guidanceColumn?: "cards";
    /** The annotation block's notes beside numbered circles, its right column at the example's center line. */
    annotationLayout?: "two-column";
    /** A set whose variant grid would be wider than this (px) is laid out in one column. */
    stackSetsWiderThan?: number;
    /** Labels for each set's columns and rows, outside the set, in a "Variants/<name>" frame. */
    variantLabels?: boolean;
    /** The library pages in groups: a divider before each group after the first, a label page before a labelled group. */
    pageGroups?: { label?: string; pages: string[] }[];
    /** Each component's guidance in its section; the Guidelines page keeps the design system's own sections only. */
    guidance?: "sections";
    screen?: { width: number; height: number; columns: number; gutter: string };
    examples?: { id: string; page: string; command: string }[];
  };
  roles?: Roles;
  site?: {
    out?: Path;
    brand?: string;
    themeStorageKey?: string;
    colorCollection?: string;
    /** The web fonts every page loads: `files` by weight, from the folder `from`, with their `license`. */
    fonts?: { from: Path; files: Record<string, string>; license?: Path };
    /**
     * Opt-in: the site's icon, shown on a browser's tab. `svg`, and optionally a `png` of it, 180 × 180, for a browser that
     * doesn't show an SVG icon and for a phone's home screen: on a solid background with space around the drawing, since iOS
     * fills transparent areas with black. Without it, no page names an icon.
     */
    icon?: { svg: Path; png?: Path };
    nav?: { id: string; label: string; items: { id: string; label: string; path?: string; external?: string }[] }[];
    pages?: Path;
    tokenSite?: Path;
    /**
     * Opt-in: text fills its column on every page (the lead, paragraphs, lists, notes and captions), as tables and
     * figures always do. Without it, text stops at 72 characters.
     */
    fillColumn?: boolean;
    /**
     * The Storybook built into the site: the target whose Storybook it is, its folder under `out`, the build's
     * environment. Opt-in, `scan`: check:terms and check:paths read it too (pages, scripts, styles, JSON, source maps).
     */
    storybook?: { target: string; path: string; env?: Record<string, string>; scan?: boolean };
    /**
     * Opt-in: How it's built's two detailed diagrams, Build 1 and Build 2, drawn from this config (site/build-diagrams.ts
     * buildDiagrams): the code target they draw, the kind (roles.kindN) of each of the five marks, and the CI workflow
     * the CI band reads (without it, no band). Every name they show is checked when the page builds.
     */
    buildDiagrams?: {
      target: string;
      ci?: Path;
      kinds: { designSystem: number; product: number; build: number; people: number; band: number };
    };
    copy?: { from: Path; to: Path }[];
    decks?: Path;
    llmsTxt?: Path;
    check?: { pages?: string[]; phoneWidth?: number };
    /**
     * A slim strip above every page's header (the token reference's too) that links the sites of a family, in order,
     * marks this one (`current`, one of their labels), and ends with a "Built with" link. Each address is the name of a
     * constant in addresses.module, never an address. `label` names the strip for screen readers. Without it, no strip.
     */
    family?: {
      label: string;
      sites: { label: string; address: string }[];
      current: string;
      builtWith?: { label: string; address: string };
    };
  };
  docs?: { sync?: Path };
  /**
   * Where the design system's addresses are written, and the names of the constants each check reads: the pages a
   * document may link, the website, the repository, its raw files, the Figma Community page, and the view-only file
   * only the maintainer documents may link.
   */
  addresses?: {
    module: Path;
    pluginModule?: Path;
    pages?: string[];
    website?: string;
    repository?: string;
    raw?: string;
    community?: string;
    viewOnly?: string;
    maintainerDocs?: Path[];
  };
  ai?: { out: Path; files: string[]; extensionKey?: string; content?: Path; codeTargets?: string[] };
  mcp?: { folder: Path; serverName: string; releaseFile?: string; profile?: Path; fixture?: Path; codeBlock?: string };
  targets?: Record<string, Target>;
  checks?: {
    on?: string[];
    terms?: {
      banned?: { argument?: string; environment?: string; allowedIn?: Path[] };
      restricted?: { argument?: string; environment?: string; allowedIn?: Path[] };
      /**
       * Local paths: files allowed to hold them; folders not checked; where the list of folders a path may point
       * into comes from (a file, one folder per line) and where the user name to look for comes from. Like the term
       * lists, both stay outside the repository.
       */
      paths?: {
        notChecked?: Path[];
        allowedFolders?: { argument?: string; environment?: string };
        userName?: { argument?: string; environment?: string };
      };
    };
    /** The Figma plugin's committed manifest, which `check:plugin` compares with `figma.plugin`. */
    plugin?: { manifest: Path };
  };
  /**
   * How the design system runs a command its messages name: a Foundry command ("export:ai"), the target's Storybook
   * build ("build-storybook", run in the target's folder) or the plugin's bundle ("build-plugin", run in the plugin's
   * folder), mapped to the line a person types ("npm run export:ai"). Without an entry a Foundry command is named
   * "foundry <command>" (commandLine in load.mjs). The build diagrams (site.buildDiagrams) draw these lines.
   */
  commands?: Record<string, string>;
  diagrams?: {
    themed?: Path;
    theme?: Record<string, string>;
    stampLabel?: string;
    /** The command each rendered diagram's stamp names ("… by foundry diagrams."): "foundry diagrams" unless it says otherwise. */
    stampCommand?: string;
    mermaidCli?: string;
    font?: string;
    plain?: { config: Path; css: Path };
  };
  release?: {
    assets?: Record<string, string>;
    changelog?: Path;
    placeholder?: string;
    placeholderFiles?: Path[];
    /**
     * The demo kit: what a team outside the design system would have, in one folder. `prepare` runs first (npm
     * scripts, in order); then the template is copied to `out`, with the package tarball (the one in `package` named
     * like `assets.package`), the built MCP server as mcp/server.js, the data in data/, the image as `imageAs`, and
     * each of `files` (a file, or a folder copied whole) at its `to`. `tarballPlaceholder` in the template's
     * package.json and lockfile becomes the tarball's name. Local folders the session must not read come from
     * `localSettings`, never committed (`localExample` is the committed example). The same local file may add files
     * from outside the repository (`files`, absolute `from` paths) and move the kit outside it (`out`, an absolute
     * path); a kit with such files is always built outside the repository.
     */
    demoKit?: {
      prepare?: { folder: Path; script: string }[];
      template: Path;
      package: Path;
      data?: Path;
      /** The design picture, copied to `imageAs` (each needs the other). */
      image?: Path;
      imageAs?: Path;
      files?: { from: Path; to: Path }[];
      out: Path;
      localSettings: Path;
      localExample: Path;
      tarballPlaceholder: string;
      readme: Path;
    };
    /**
     * The replay record: where it is written, the default label for its answers, and its words: the prompt it links
     * and its `about`, from the `content` module (format/replay.ts) when the config names one, else from the fields
     * here. Each word must come from one or the other.
     */
    replay?: { record: Path; label: string; content?: Path; prompt?: Path; about?: string };
  };
}

/** A React target's package (`foundry package`: targets/react/package.mjs). */
export interface ReactPackage {
  name: string;
  description: string;
  /** Copied into the package as README.md. */
  readme: Path;
  /** Copied into the package as LICENSE. */
  license: Path;
  /** The declaration file of the package's entry, as package.json names it ("./dist/types/…"). */
  types: string;
  peerDependencies?: Record<string, string>;
  /** Dependencies whose version range is the target's own package.json's. */
  dependenciesFromTarget?: string[];
  /** The folder the package is built in, and packed from. */
  out: Path;
  /** The target's npm scripts run first, in order, in its folder. */
  prepare?: string[];
  /** The Vite config that builds dist/index.js and the components' CSS. */
  vite: Path;
  /** The tsconfig that writes the declarations into dist/types/. */
  declarations: Path;
  /** Stylesheets joined, in order, before the components' CSS into dist/styles.css. */
  styles: Path[];
  /** The CSS file Vite writes into dist/ (joined last into styles.css, then removed). */
  builtCss: string;
  /**
   * The font stylesheet (its woff2 files are copied from `from` into dist/fonts/) and the fonts' license. Optional: a
   * package on system fonts has no fonts.css and no fonts/ folder.
   */
  fonts?: { css: Path; from: Path; license: Path };
}

/** An Angular target's package (`foundry package`: targets/angular/package.mjs). */
export interface AngularPackage {
  name: string;
  description: string;
  /** Copied into the package as README.md. */
  readme: Path;
  /** Copied into the package as LICENSE. */
  license: Path;
  /** The folder ng-packagr builds into (the ng-package.json's dest must be this folder), and the package is packed from. */
  out: Path;
  /** The ng-package.json the target's own ng-packagr builds from (a devDependency of the target's folder). */
  ngPackage: Path;
  /** The tsconfig ng-packagr compiles with (its -c); ng-packagr's own when absent. */
  tsconfig?: Path;
  /** The target's npm scripts run first, in order, in its folder. */
  prepare?: string[];
  /** Stylesheets joined, in order, into styles.css at the package's root (the components' own CSS is inlined). */
  styles: Path[];
  /** The font stylesheet (its woff2 files are copied from `from` into fonts/) and the fonts' license. Optional. */
  fonts?: { css: Path; from: Path; license: Path };
  peerDependencies?: Record<string, string>;
}

/** One code target, found by its kind: "react" or "angular". */
export interface Target {
  kind: string;
  folder: Path;
  /** The file whose exports are the package's API. */
  index?: Path;
  /**
   * The coded table: design-system component name → the target's component and its source file (exports CODED); for
   * Angular, also the component's `nativeInputs`. check:parity reads the first target that has one.
   */
  coded?: Path;
  /** The component definitions (exports COMPONENTS), which the coded components follow. */
  definitions?: Path;
  /** The components' contract: events, code-only inputs, slots (exports CONTRACT). */
  contract?: Path;
  /** The package the target builds (`foundry package`): React's form, or the Angular form (AngularPackage). */
  package?: ReactPackage | AngularPackage;
  storybook?: {
    /** The built Storybook. */
    static: Path;
    /** The token collection whose modes the a11y run checks every story in. */
    colorCollection?: string;
    /** The Storybook global that sets the color mode (globals=theme:Dark): "theme" unless it says otherwise. */
    colorGlobal?: string;
    /**
     * Opt-in: the collection (a density, whose modes are classes in `css.groups`) whose modes check:a11y also runs
     * every story in, each color mode × each density mode. Without it, check:a11y runs the color modes only.
     */
    densityCollection?: string;
    /** The Storybook global that sets the density (globals=density:Compact): "density" unless it says otherwise. */
    densityGlobal?: string;
    /** The browser's width and height for the Storybook checks. */
    viewport?: [number, number];
    a11y?: { disabledRules: string[]; report: Path };
    /** The tag of stories whose play functions check:interactions runs. */
    interactionsTag?: string;
    /** The documentation registry (exports storybookDocsId: see `docsTitle`; check:docs reads its DOCS_TARGET and STORYBOOK_URL where docsTarget and docsUrl are not set). */
    docs?: Path;
    /** Where the documentation links point: the Figma file or the published Storybook (check:docs). Without it, check:docs reads the registry's DOCS_TARGET. */
    docsTarget?: "figma" | "storybook";
    /** The name of the address constant in `addresses.module` that the links point into, when they point to Storybook. Without it, check:docs reads the registry's STORYBOOK_URL. */
    docsUrl?: string;
    /** The name whose Docs page documents the icons. */
    iconDocs?: string;
    /**
     * The title every component's Docs page sits under ("Components/"). Foundry has no default: the documentation
     * registry passes it, with `iconDocs`, to `storybookDocs` (format/docs.ts), which gives `storybookDocsId`.
     */
    docsTitle?: string;
  };
  /** check:css: the folder it scans, the token CSS it reads (and skips), other files it skips. check:css reads the first target that has one. */
  css?: { scan: Path; tokens: Path; skip?: Path[] };
  /**
   * check:examples (the first target that has examples, React or Angular): the examples' folder; the imports allowed
   * (exact, or "name/*"); the code-prefixed class names allowed. An Angular target's examples also use the components
   * by their selectors, read from its coded table and contract.
   */
  examples?: { folder: Path; allowImports: string[]; allowClassPrefixes: string[] };
}

/** What loadConfig (load.mjs) returns. */
export interface LoadedConfig {
  /** The config file's absolute path. */
  file: string;
  /** The folder that holds it: every path in the config is relative to it. */
  root: string;
  config: FoundryConfig;
}
