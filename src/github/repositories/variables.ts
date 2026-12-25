import * as github from "@pulumi/github";

import { GITHUB_OWNER } from "@/github/inputs";
import { provider } from "@/github/provider";
import { REPOSITORIES } from "@/github/repositories/inputs";

const getRepositoryActionsVariableResourceName = (repositoryName: string, variableName: string) =>
  `${GITHUB_OWNER}-repository-${repositoryName}-actions-variable-${variableName}`;

export const githubRepositoryActionsVariables = Object.entries(REPOSITORIES).flatMap(
  ([repositoryName, { actionsVariableOverrides }]) =>
    (actionsVariableOverrides ?? []).map(
      ({ name, value }) =>
        new github.ActionsVariable(
          getRepositoryActionsVariableResourceName(repositoryName, name),
          {
            repository: repositoryName,
            variableName: name,
            value,
          },
          { provider },
        ),
    ),
);
