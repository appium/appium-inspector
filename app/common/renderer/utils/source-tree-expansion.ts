import type {SourceTreeNode} from '../types/source.js';

export const MAX_SOURCE_EXPANSION_DEPTH = 10;

export function normalizeSourceExpansionDepth(depth: unknown): number {
  return typeof depth === 'number' && Number.isInteger(depth) && depth >= 1 && depth <= MAX_SOURCE_EXPANSION_DEPTH
    ? depth
    : 1;
}

/**
 * Open a configured number of levels starting at the clicked branch.
 * The caller supplies a normalized depth.
 * Existing expansion state, including other branches, is preserved.
 */
export function expandSourceBranch(
  node: SourceTreeNode | null | undefined,
  expandedPaths: Iterable<string>,
  depth = 1,
): string[] {
  const expanded = new Set(expandedPaths);
  let level: SourceTreeNode[] = node ? [node] : [];
  for (let levelsLeft = depth; level.length && levelsLeft > 0; levelsLeft--) {
    const nextLevel: SourceTreeNode[] = [];
    for (const current of level) {
      if (!current.children?.length) {
        continue;
      }
      expanded.add(current.key);
      if (levelsLeft > 1) {
        for (const child of current.children) {
          nextLevel.push(child);
        }
      }
    }
    level = nextLevel;
  }

  return [...expanded];
}
