export function getErrorMessage(error: unknown, fallback = "Erro inesperado"): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error) return error;
  return fallback;
}

export async function settleObject<T extends Record<string, unknown>>(
  tasks: { [K in keyof T]: Promise<T[K]> },
): Promise<{ data: Partial<T>; errors: Partial<Record<keyof T, string>> }> {
  const entries = Object.entries(tasks) as [keyof T, Promise<T[keyof T]>][];
  const results = await Promise.allSettled(entries.map(([, promise]) => promise));

  const data: Partial<T> = {};
  const errors: Partial<Record<keyof T, string>> = {};

  for (const [index, [key]] of entries.entries()) {
    const result = results[index];
    if (result.status === "fulfilled") {
      data[key] = result.value;
    } else {
      errors[key] = getErrorMessage(result.reason);
    }
  }

  return { data, errors };
}
