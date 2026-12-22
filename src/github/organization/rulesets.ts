import * as github from "@pulumi/github";

import { GITHUB_OWNER } from "@/github/inputs";
import { provider } from "@/github/provider";
import { githubRepositories } from "@/github/repositories";
import { GITHUB_APP_ID } from "@/github/repositories/const";
import { githubTeams } from "@/github/teams";

export const githubOrganizationCicdRuleset = new github.OrganizationRuleset(
  `${GITHUB_OWNER}-organization-cicd-ruleset`,
  {
    name: "cicd",
    enforcement: "active",
    target: "branch",
    bypassActors: [
      {
        // merges automated deploy PRs without waiting for checks.
        actorType: "Integration",
        actorId: GITHUB_APP_ID.patAgent,
        bypassMode: "always",
      },
      {
        // a broken workflow on cicd-config's main would otherwise block the PR that fixes it.
        actorType: "Team",
        actorId: githubTeams.infra.id.apply(Number),
        bypassMode: "pull_request",
      },
    ],
    conditions: {
      refName: {
        includes: ["~DEFAULT_BRANCH"],
        excludes: [],
      },
      repositoryName: {
        includes: ["~ALL"],
        excludes: [],
      },
    },
    rules: {
      requiredWorkflows: {
        doNotEnforceOnCreate: true,
        requiredWorkflows: [
          {
            repositoryId: githubRepositories["cicd-config"].repoId,
            path: ".github/workflows/validate-cicd.yaml",
            ref: "refs/heads/main",
          },
        ],
      },
    },
  },
  { provider },
);
