/** Element of the app source, converted from XML (see `xmlToJSON`) */
export interface SourceNode {
  children: SourceNode[];
  tagName: string;
  attributes: Record<string, string>;
  /** Dot-separated path of child indices, empty for the root element */
  path: string;
}

/** Result of converting a source without any root element */
export type EmptySource = Record<string, never>;

/** Node of the source tree displayed in the Source tab (key is the node path) */
export interface SourceTreeNode {
  key: string;
  children?: SourceTreeNode[];
}
