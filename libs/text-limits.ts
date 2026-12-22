export const REVIEW_COMMENT_MAX = 1000;
export const LIST_COMMENT_MAX = 2000;

export function isTooLong(value: unknown, max: number): boolean {
  return typeof value === 'string' && value.length > max;
}
