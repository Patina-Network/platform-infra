import * as azure from "@pulumi/azure-native";
import * as azuread from "@pulumi/azuread";
import * as pulumi from "@pulumi/pulumi";

import { azureClusters } from "@/azure/clusters";
import {
  AKS_DEPLOYMENT_ROLLOUT_DATA_ACTIONS,
  AKS_RBAC_ROLE_IDS,
} from "@/azure/clusters/rbac/const";
import {
  AKS_CLUSTER_READONLY_USERS,
  AKS_CLUSTER_ADMIN_USERS,
  AKS_CLUSTER_DEPLOYMENT_ROLLOUT_NAMESPACES,
  AKS_CLUSTER_DEPLOYMENT_ROLLOUT_USERS,
} from "@/azure/clusters/rbac/inputs";
import { AZURE_IDENTITIES } from "@/azure/identities";
import { azureadProvider, provider } from "@/azure/provider";
import { env } from "@/env";

const getRoleDefinitionId = (subscriptionId: string, roleId: string) =>
  `/subscriptions/${subscriptionId}/providers/Microsoft.Authorization/roleDefinitions/${roleId}`;

const getGroupResourceName = (groupName: string) => `azure-group-${groupName}`;

const getGroupMemberResourceName = (groupName: string, memberName: string) =>
  `azure-group-${groupName}-member-${memberName}`;

const getRoleAssignmentResourceName = (...parts: string[]) =>
  `azure-role-assignment-${parts.join("-")}`;

export const k8sManifestsReadersGroup = new azuread.Group(
  getGroupResourceName("k8s-manifests-readers"),
  {
    displayName: "k8s-manifests-readers",
    mailEnabled: false,
    securityEnabled: true,
  },
  { provider: azureadProvider },
);

export const k8sManifestsReaderGroupMembers = Object.fromEntries(
  AKS_CLUSTER_READONLY_USERS.map((userName) => [
    userName,
    new azuread.GroupMember(
      getGroupMemberResourceName("k8s-manifests-readers", AZURE_IDENTITIES[userName].name),
      {
        groupObjectId: k8sManifestsReadersGroup.objectId,
        memberObjectId: AZURE_IDENTITIES[userName].objectId,
      },
      { provider: azureadProvider },
    ),
  ]),
);

export const k8sManifestsReaderRoleAssignment = new azure.authorization.RoleAssignment(
  getRoleAssignmentResourceName(
    "k8s-manifests-readers",
    "managed-cluster",
    "k8s-manifests",
    "reader",
  ),
  {
    principalId: k8sManifestsReadersGroup.objectId,
    principalType: azure.authorization.PrincipalType.Group,
    roleDefinitionId: getRoleDefinitionId(env.azure.subscriptionId, AKS_RBAC_ROLE_IDS.reader),
    scope: azureClusters["k8s-manifests"].id,
  },
  { provider },
);

export const k8sManifestsReaderClusterUserRoleAssignment = new azure.authorization.RoleAssignment(
  getRoleAssignmentResourceName(
    "k8s-manifests-readers",
    "managed-cluster",
    "k8s-manifests",
    "cluster-user",
  ),
  {
    principalId: k8sManifestsReadersGroup.objectId,
    principalType: azure.authorization.PrincipalType.Group,
    roleDefinitionId: getRoleDefinitionId(env.azure.subscriptionId, AKS_RBAC_ROLE_IDS.clusterUser),
    scope: azureClusters["k8s-manifests"].id,
  },
  { provider },
);

export const k8sManifestsAdminsGroup = new azuread.Group(
  getGroupResourceName("k8s-manifests-admins"),
  {
    displayName: "k8s-manifests-admins",
    mailEnabled: false,
    securityEnabled: true,
  },
  { provider: azureadProvider },
);

export const k8sManifestsAdminGroupMembers = Object.fromEntries(
  AKS_CLUSTER_ADMIN_USERS.map((userName) => [
    userName,
    new azuread.GroupMember(
      getGroupMemberResourceName("k8s-manifests-admins", AZURE_IDENTITIES[userName].name),
      {
        groupObjectId: k8sManifestsAdminsGroup.objectId,
        memberObjectId: AZURE_IDENTITIES[userName].objectId,
      },
      { provider: azureadProvider },
    ),
  ]),
);

export const k8sManifestsAdminRoleAssignment = new azure.authorization.RoleAssignment(
  getRoleAssignmentResourceName(
    "k8s-manifests-admins",
    "managed-cluster",
    "k8s-manifests",
    "admin",
  ),
  {
    principalId: k8sManifestsAdminsGroup.objectId,
    principalType: azure.authorization.PrincipalType.Group,
    roleDefinitionId: getRoleDefinitionId(env.azure.subscriptionId, AKS_RBAC_ROLE_IDS.admin),
    scope: azureClusters["k8s-manifests"].id,
  },
  { provider },
);

/**
 * Custom role that only allows managing Deployment rollouts. Assigned at namespace scope below,
 * so it has no effect outside the namespaces listed in `AKS_CLUSTER_DEPLOYMENT_ROLLOUT_NAMESPACES`.
 */
export const k8sManifestsDeploymentRolloutRoleDefinition = new azure.authorization.RoleDefinition(
  "azure-role-definition-managed-cluster-k8s-manifests-deployment-rollout",
  {
    // Fixed GUID so the role definition is stable across deployments.
    roleDefinitionId: "3acb0f6a-0144-4bac-a985-1ca6fb0bc61e",
    roleName: "k8s-manifests Deployment Rollout",
    description:
      "Allows rolling out (restart/undo/pause/resume) Deployments in the k8s-manifests AKS cluster.",
    roleType: "CustomRole",
    scope: azureClusters["k8s-manifests"].id,
    assignableScopes: [azureClusters["k8s-manifests"].id],
    permissions: [
      {
        actions: [],
        notActions: [],
        dataActions: [...AKS_DEPLOYMENT_ROLLOUT_DATA_ACTIONS],
        notDataActions: [],
      },
    ],
  },
  { provider },
);

export const k8sManifestsDeploymentRolloutGroup = new azuread.Group(
  getGroupResourceName("k8s-manifests-deployment-rollout"),
  {
    displayName: "k8s-manifests-deployment-rollout",
    mailEnabled: false,
    securityEnabled: true,
  },
  { provider: azureadProvider },
);

export const k8sManifestsDeploymentRolloutGroupMembers = Object.fromEntries(
  AKS_CLUSTER_DEPLOYMENT_ROLLOUT_USERS.map((userName) => [
    userName,
    new azuread.GroupMember(
      getGroupMemberResourceName(
        "k8s-manifests-deployment-rollout",
        AZURE_IDENTITIES[userName].name,
      ),
      {
        groupObjectId: k8sManifestsDeploymentRolloutGroup.objectId,
        memberObjectId: AZURE_IDENTITIES[userName].objectId,
      },
      { provider: azureadProvider },
    ),
  ]),
);

export const k8sManifestsDeploymentRolloutRoleAssignments = Object.fromEntries(
  AKS_CLUSTER_DEPLOYMENT_ROLLOUT_NAMESPACES.map((namespace) => [
    namespace,
    new azure.authorization.RoleAssignment(
      getRoleAssignmentResourceName(
        "k8s-manifests-deployment-rollout",
        "managed-cluster",
        "k8s-manifests",
        "namespace",
        namespace,
        "deployment-rollout",
      ),
      {
        principalId: k8sManifestsDeploymentRolloutGroup.objectId,
        principalType: azure.authorization.PrincipalType.Group,
        roleDefinitionId: k8sManifestsDeploymentRolloutRoleDefinition.id,
        scope: pulumi.interpolate`${azureClusters["k8s-manifests"].id}/namespaces/${namespace}`,
      },
      { provider },
    ),
  ]),
);
