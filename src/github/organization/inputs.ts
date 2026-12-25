import type { OrganizationSettingsArgs } from "@pulumi/github";

export const ORGANIZATION_SETTINGS = {
  name: "Patina Network",
  billingEmail: "henry@patinanetwork.org",
  membersCanCreateRepositories: false,
  membersCanCreatePublicRepositories: false,
  membersCanCreatePages: false,
  membersCanCreatePublicPages: false,
  membersCanCreatePrivatePages: false,
  membersCanCreatePrivateRepositories: false,
  email: "tech@patinanetwork.org",
  blog: "www.patinanetwork.org",
  location: "United States of America",
} as const satisfies OrganizationSettingsArgs;

/**
 * NEVER PUT SECRETS HERE. These values are committed in plain text and are not masked in workflow logs.
 * Organization secrets go in `src/github/organization/secrets.yaml` and repository secrets go in
 * `src/github/repositories/secrets/<repository>.yaml`. Edit both with `just edit <file>`.
 *
 * Available to workflows in every repository through the `vars` context.
 * Changing a value affects all of them at once, so try it on one repository first with
 * `actionsVariableOverrides` in `src/github/repositories/inputs.ts`.
 */
export const ORGANIZATION_ACTIONS_VARIABLES = {
  UBUNTU_RUNNER: "ubuntu-26.04",
  UBUNTU_ARM_RUNNER: "ubuntu-26.04-arm",
} as const satisfies Record<string, string>;

export type OrganizationActionsVariableName = keyof typeof ORGANIZATION_ACTIONS_VARIABLES;
