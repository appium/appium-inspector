import {IMPORTANT_SOURCE_ATTRS} from '../../shared/setting-defs.js';
import type {SourceNode} from '../types/source.js';

/** Returns the attributes displayed in a source tree node. */
export function getVisibleSourceAttributes(
  attributes: Record<string, string>,
  importantAttrs: string[] = IMPORTANT_SOURCE_ATTRS,
  showAll = false,
): [string, string][] {
  return Object.entries(attributes).filter(([name, value]) => showAll || (importantAttrs.includes(name) && value));
}

/** Searches the tag and visible attributes, matching what the source tree displays. */
export function sourceElementMatchesSearch(
  element: Pick<SourceNode, 'tagName' | 'attributes'>,
  value: string,
  importantAttrs?: string[],
  showAll?: boolean,
): boolean {
  const attributeTexts = getVisibleSourceAttributes(element.attributes, importantAttrs, showAll).map(
    ([name, attrValue]) => name + attrValue,
  );
  return (element.tagName + attributeTexts).toLowerCase().includes(value.toLowerCase());
}
