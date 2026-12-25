import * as github from "@pulumi/github";

import { GITHUB_OWNER } from "@/github/inputs";
import { ORGANIZATION_ACTIONS_VARIABLES } from "@/github/organization/variables/inputs";
import { provider } from "@/github/provider";

const getOrgActionsVariableResourceName = (variableName: string) =>
  `${GITHUB_OWNER}-organization-actions-variable-${variableName}`;

export const githubOrganizationActionsVariables = Object.entries(
  ORGANIZATION_ACTIONS_VARIABLES,
).map(
  ([variableName, value]) =>
    new github.ActionsOrganizationVariable(
      getOrgActionsVariableResourceName(variableName),
      {
        variableName,
        value,
        visibility: "all",
      },
      { provider },
    ),
);
