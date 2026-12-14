export const AKS_RBAC_ROLE_IDS = {
  /**
   * Azure Kubernetes Service Cluster User Role
   *
   * Allows fetching user credentials for the cluster.
   */
  clusterUser: "4abbcc35-e782-43d8-92c5-2d3f1bd2253f",
  /**
   * Azure Kubernetes Service RBAC reader
   *
   * Allows read-only access to see most objects in a namespace. It does not allow viewing roles or role bindings. This role does not allow viewing Secrets, since reading the contents of Secrets enables access to ServiceAccount credentials in the namespace, which would allow API access as any ServiceAccount in the namespace (a form of privilege escalation). Applying this role at cluster scope will give access across all namespaces.
   */
  reader: "7f6c6a51-bcf8-42ba-9220-52d62157d7db",
  /**
   * Azure Kubernetes Service RBAC Cluster Admin
   *
   * Lets you manage all resources in the cluster.
   */
  admin: "b1ff04bb-8a4e-4dc4-8eb5-8693973ce19b",
} as const;

/**
 * Kubernetes data actions (Azure RBAC for Kubernetes Authorization) needed to manage the rollout
 * of a Deployment, e.g. `kubectl rollout restart|undo|pause|resume deployment/<name>`.
 *
 * `rollout restart` is a PATCH on the deployment's pod template, so `write` (create/update/patch)
 * is required. Read access to ReplicaSets/Pods for `rollout status|history` comes from the
 * existing cluster-wide reader role.
 *
 * __NOTE:__ Azure RBAC is not field-level: `deployments/write` also permits editing other fields
 * (image, replicas, ...) in the namespace it's scoped to. `delete` is intentionally left out.
 */
export const AKS_DEPLOYMENT_ROLLOUT_DATA_ACTIONS = [
  "Microsoft.ContainerService/managedClusters/apps/deployments/read",
  "Microsoft.ContainerService/managedClusters/apps/deployments/write",
] as const;
