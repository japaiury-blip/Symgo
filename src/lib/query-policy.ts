// Memory-only query defaults. Sensitive results must never be persisted to disk.
export const queryPolicy = {
  settings: 3 * 60_000,
  metrics: 45_000,
  agenda: 10_000,
  critical: 0,
  garbageCollection: 5 * 60_000,
} as const;

export function tenantQueryKey(
  userId: string,
  tenantId: string,
  resource: string,
  filters: readonly unknown[] = [],
) {
  if (!userId || !tenantId || !resource) {
    throw new Error("A consulta privada exige usuário, estabelecimento e recurso.");
  }
  return ["private", userId, tenantId, resource, ...filters] as const;
}
