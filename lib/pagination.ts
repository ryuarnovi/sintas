/**
 * @file Pagination Helpers - Parses the ?page= search param.
 */

export function parsePageParam(raw: string | string[] | undefined): number {
  const value = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isInteger(value) && value > 1 ? value : 1;
}
