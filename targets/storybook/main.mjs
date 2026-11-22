// The parts of a Storybook main config (.storybook/main.*) every design system shares: the addons Foundry's stories
// and checks use (Docs, Accessibility, and the pseudo-states addon that forces hover, pressed and focus), telemetry and
// the onboarding checklist off. The framework, the stories' paths and the builder's settings stay the design system's.

/** @type {{ addons: string[], core: { disableTelemetry: boolean }, features: { sidebarOnboardingChecklist: boolean } }} */
export const storybookMain = {
  addons: ["@storybook/addon-docs", "@storybook/addon-a11y", "storybook-addon-pseudo-states"],
  core: { disableTelemetry: true },
  features: { sidebarOnboardingChecklist: false },
};
