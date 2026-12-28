import "@/github/repositories/secrets";
import * as github from "@pulumi/github";

import type { GithubTeamName } from "@/github/teams/inputs";

import { GITHUB_OWNER } from "@/github/inputs";
import { provider } from "@/github/provider";
import { DEFAULT_SONARCLOUD_ANALYSIS_JOB_NAME, GITHUB_APP_ID } from "@/github/repositories/const";
import {
  DEFAULT_MAIN_BRANCH_PROTECTIONS,
  DEFAULT_REPOSITORY_SETTINGS,
  REPOSITORIES,
  type GithubRepositorySource,
  type GithubRepositoryName,
  type GithubTeamReference,
  type MainBranchProtectionBypassActor,
} from "@/github/repositories/inputs";
import { githubTeams } from "@/github/teams";
import { mergeWithConcatArrays } from "@/utils";

type GithubRepositoryMap = Record<GithubRepositoryName, github.Repository>;

/** Highest permission first. */
const GITHUB_TEAM_PERMISSIONS = ["maintain", "push", "triage"] as const;
type GithubTeamPermission = (typeof GITHUB_TEAM_PERMISSIONS)[number];

function getTeamName(teamReference: GithubTeamReference) {
  return teamReference.replace(`@${GITHUB_OWNER}/`, "") as keyof typeof githubTeams;
}

function parseRepositorySource(source: GithubRepositorySource) {
  const separatorIndex = source.indexOf("/");
  return {
    owner: source.slice(0, separatorIndex),
    repository: source.slice(separatorIndex + 1),
  };
}

const getRepositoryResourceName = (repositoryName: string) =>
  `${GITHUB_OWNER}-repository-${repositoryName}`;

const getRepositoryTeamAccessResourceName = (
  repositoryName: string,
  teamName: string,
  permission: GithubTeamPermission,
) => `${GITHUB_OWNER}-repository-${repositoryName}-team-${teamName}-${permission}`;

const getRepositoryActionsVariableResourceName = (repositoryName: string, variableName: string) =>
  `${GITHUB_OWNER}-repository-${repositoryName}-actions-variable-${variableName}`;

const getDefaultBranchRulesetResourceName = (repositoryName: string) =>
  `${GITHUB_OWNER}-repository-${repositoryName}-default-branch-ruleset`;

const getAllOtherBranchRulesetResourceName = (repositoryName: string) =>
  `${GITHUB_OWNER}-repository-${repositoryName}-all-other-branch-ruleset`;

export const githubRepositories: GithubRepositoryMap = Object.fromEntries(
  Object.entries(REPOSITORIES).map(([repositoryName, repositoryConfig]) => {
    const forkSource = repositoryConfig.fork;
    const fork = forkSource ? parseRepositorySource(forkSource) : undefined;
    const templateSource = repositoryConfig.templatedFrom;
    const template = templateSource ? parseRepositorySource(templateSource) : undefined;

    if (fork && template) {
      throw new Error(`${repositoryName} cannot specify both fork and templatedFrom.`);
    }

    return [
      repositoryName,
      new github.Repository(
        getRepositoryResourceName(repositoryName),
        {
          name: repositoryName,
          visibility: repositoryConfig.visibility,
          archived: repositoryConfig.archived,
          description: repositoryConfig.description,
          homepageUrl: repositoryConfig.url,
          autoInit: !fork && !template,
          fork: fork ? "true" : undefined,
          sourceOwner: fork?.owner,
          sourceRepo: fork?.repository,
          template,
          ...mergeWithConcatArrays(
            DEFAULT_REPOSITORY_SETTINGS,
            repositoryConfig.repositorySettingOverrides,
          ),
        },
        {
          provider,
          import: repositoryConfig.bootstrap ? repositoryName : undefined,
          aliases: repositoryConfig.oldName
            ? [
                {
                  name: getRepositoryResourceName(repositoryConfig.oldName),
                },
              ]
            : undefined,
        },
      ),
    ] as const;
  }),
) as GithubRepositoryMap;

export const githubRepositoryTeamAccess = Object.entries(REPOSITORIES).flatMap(
  ([repositoryName, repositoryConfig]) => {
    // GitHub stores one permission per team per repository, so a team listed under several
    // permissions (e.g. `admin` in both `maintain` and `push: ALL_GITHUB_TEAMS`) gets a single
    // resource with its highest permission. Separate resources would overwrite each other on every apply.
    const teamPermissions = new Map<GithubTeamName, GithubTeamPermission>();
    for (const permission of GITHUB_TEAM_PERMISSIONS) {
      for (const teamReference of repositoryConfig[permission]) {
        const teamName = getTeamName(teamReference);
        if (!teamPermissions.has(teamName)) {
          teamPermissions.set(teamName, permission);
        }
      }
    }

    return [...teamPermissions].map(
      ([teamName, permission]) =>
        new github.TeamRepository(
          getRepositoryTeamAccessResourceName(repositoryName, teamName, permission),
          {
            permission,
            repository: githubRepositories[repositoryName].name,
            teamId: githubTeams[teamName].slug,
          },
          {
            provider,
            aliases: repositoryConfig.oldName
              ? [
                  {
                    name: getRepositoryTeamAccessResourceName(
                      repositoryConfig.oldName,
                      teamName,
                      permission,
                    ),
                  },
                ]
              : undefined,
          },
        ),
    );
  },
);

export const githubRepositoryActionsVariables = Object.entries(REPOSITORIES).flatMap(
  ([repositoryName, repositoryConfig]) =>
    Object.entries(repositoryConfig.actionsVariableOverrides).map(
      ([variableName, value]) =>
        new github.ActionsVariable(
          getRepositoryActionsVariableResourceName(repositoryName, variableName),
          {
            repository: githubRepositories[repositoryName].name,
            variableName,
            value,
          },
          { provider },
        ),
    ),
);

export const githubRepositoryDefaultBranchRulesets = Object.entries(REPOSITORIES).map(
  ([repositoryName, repositoryConfig]) => {
    const repository = githubRepositories[repositoryName];

    const branchProtections = (() => {
      const protections = mergeWithConcatArrays(
        DEFAULT_MAIN_BRANCH_PROTECTIONS,
        repositoryConfig.mainBranchProtectionOverrides,
      ) as github.types.output.RepositoryRulesetRules;

      if (repositoryConfig.monorepo) {
        if (protections.requiredStatusChecks) {
          const requiredChecks = protections.requiredStatusChecks.requiredChecks.filter(
            ({ context }) => context !== DEFAULT_SONARCLOUD_ANALYSIS_JOB_NAME,
          );

          protections.requiredStatusChecks = requiredChecks.length
            ? {
                ...protections.requiredStatusChecks,
                requiredChecks,
              }
            : undefined;
        }
      }

      return protections;
    })();

    const requiredReviewers = repositoryConfig.mainBranchRequiredReviewers.map(
      ({ filePatterns, team, minimumApprovals }) => ({
        filePatterns: [...filePatterns],
        minimumApprovals,
        reviewer: {
          id: githubTeams[getTeamName(team)].id.apply(Number),
          type: "Team",
        },
      }),
    ) satisfies github.types.input.RepositoryRulesetRulesPullRequestRequiredReviewer[];

    return [
      new github.RepositoryRuleset(
        getDefaultBranchRulesetResourceName(repositoryName),
        {
          name: "default-branch",
          enforcement: "active",
          target: "branch",
          bypassActors: repositoryConfig.mainBranchProtectionBypass.length
            ? repositoryConfig.mainBranchProtectionBypass.map((actor) => {
                const a = actor as MainBranchProtectionBypassActor;
                if ("team" in a) {
                  const teamName = getTeamName(a.team);
                  return {
                    actorType: "Team",
                    actorId: githubTeams[teamName].id.apply(Number),
                    bypassMode: "pull_request",
                  };
                }

                return {
                  actorType: "Integration",
                  actorId: GITHUB_APP_ID[a.app],
                  bypassMode: "always",
                };
              })
            : undefined,
          repository: repository.name,
          conditions: {
            refName: {
              includes: ["~DEFAULT_BRANCH"],
              excludes: [],
            },
          },
          rules: {
            ...branchProtections,
            pullRequest: {
              ...(branchProtections.pullRequest ?? {}),
              requiredReviewers: requiredReviewers.length ? requiredReviewers : undefined,
            },
          },
        },
        {
          provider,
          aliases: repositoryConfig.oldName
            ? [
                {
                  name: getDefaultBranchRulesetResourceName(repositoryConfig.oldName),
                },
              ]
            : undefined,
        },
      ),
      new github.RepositoryRuleset(
        getAllOtherBranchRulesetResourceName(repositoryName),
        {
          name: "all-other-branch",
          enforcement: "active",
          target: "branch",
          repository: repository.name,
          conditions: {
            refName: {
              includes: ["~ALL"],
              excludes: ["~DEFAULT_BRANCH"],
            },
          },
          rules: {
            requiredLinearHistory: true,
          },
        },
        {
          provider,
          aliases: repositoryConfig.oldName
            ? [
                {
                  name: getAllOtherBranchRulesetResourceName(repositoryConfig.oldName),
                },
              ]
            : undefined,
        },
      ),
    ];
  },
);
