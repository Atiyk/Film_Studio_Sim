/** The order things were first seen in, with anything new after them. What has gone keeps its place in case it comes back. */
export const keep = (held: number[], now: number[]): number[] => [...held, ...now.filter((x) => !held.includes(x))];
