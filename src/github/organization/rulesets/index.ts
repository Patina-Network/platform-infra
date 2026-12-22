import * as github from "@pulumi/github";

import { GITHUB_OWNER } from "@/github/inputs";
import { ORGANIZATION_RULESETS } from "@/github/organization/rulesets/inputs";
import { provider } from "@/github/provider";
import { githubRepositories } from "@/github/repositories";
import { GITHUB_APP_ID } from "@/github/repositories/const";
import { githubTeams } from "@/github/teams";

const getOrganizationRulesetResourceName = (rulesetName: string) =>
  `${GITHUB_OWNER}-organization-${rulesetName}-ruleset`;

export const githubOrganizationRulesets = Object.entries(ORGANIZATION_RULESETS).map(
  ([rulesetName, rulesetConfig]) =>
    new github.OrganizationRuleset(
      getOrganizationRulesetResourceName(rulesetName),
      {
        name: rulesetName,
        enforcement: "active",
        target: "branch",
        bypassActors: rulesetConfig.bypass.map((actor) => {
          if ("team" in actor) {
            const teamName = actor.team.replace(
              `@${GITHUB_OWNER}/`,
              "",
            ) as keyof typeof githubTeams;
            return {
              actorType: "Team",
              actorId: githubTeams[teamName].id.apply(Number),
              bypassMode: "pull_request",
            };
          }

          return {
            actorType: "Integration",
            actorId: GITHUB_APP_ID[actor.app],
            bypassMode: "always",
          };
        }),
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
            requiredWorkflows: rulesetConfig.requiredWorkflows.map(({ repository, path, ref }) => ({
              repositoryId: githubRepositories[repository].repoId,
              path,
              ref,
            })),
          },
        },
      },
      { provider },
    ),
);
