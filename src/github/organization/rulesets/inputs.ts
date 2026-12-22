import type {
  GithubRepositoryName,
  MainBranchProtectionBypassActor,
} from "@/github/repositories/inputs";

type RequiredWorkflow = {
  repository: GithubRepositoryName;
  path: `.github/workflows/${string}`;
  ref: `refs/${"heads" | "tags"}/${string}`;
};

type OrganizationRuleset = {
  /** teams can only bypass via PR, apps can fully bypass (as they are automated). */
  bypass: readonly MainBranchProtectionBypassActor[];
  /** workflows that must pass before merging into the default branch of every repository. */
  requiredWorkflows: readonly RequiredWorkflow[];
};

type OrganizationRulesetName = string;

export const ORGANIZATION_RULESETS = {
  cicd: {
    bypass: [
      { app: "patAgent" },
      // a broken workflow on cicd-config's main would otherwise block the PR that fixes it.
      { team: "@Patina-Network/infra" },
    ],
    requiredWorkflows: [
      {
        repository: "cicd-config",
        path: ".github/workflows/ruleset-validate-cicd.yaml",
        ref: "refs/heads/main",
      },
    ],
  },
} as const satisfies Record<OrganizationRulesetName, OrganizationRuleset>;
