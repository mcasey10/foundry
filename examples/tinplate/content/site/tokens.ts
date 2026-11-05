// The words of Tinplate's token reference.
import type { TokenSiteCopy } from "../../../../site/types";

const copy: TokenSiteCopy = {
  title: "Tinplate tokens",
  description: "Every Tinplate token, in Light and Dark.",
  heading: "Tokens",
  lead: ({ light, dark, version }) => `Tinplate ${version}, in ${light} and ${dark}.`,
  sections: ["color", "scales", "contrast"],
  samples: { text: "Save draft", numeric: "0123456789", mono: "--tin-color-ink" },
};

export default copy;
