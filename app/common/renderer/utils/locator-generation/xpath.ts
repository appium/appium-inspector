import type {Document, Element, Node} from '@xmldom/xmldom';

import {LocatorGeneratorBase} from './base.js';

/** Pair of attribute names that are used together in an XPath */
type AttrPair = [string, string];

/** An XPath for the node itself and its index in the set of matches (0 if unique), both absent if none was found */
interface NodeScopeXPath {
  nodeXpath?: string;
  nodeIndex?: number;
}

/**
 * Generator for XPath locators
 */
class XPathGenerator extends LocatorGeneratorBase {
  // Attributes on nodes that are likely to be unique to the node so we should consider first when
  // suggesting xpath locators. These are considered IN ORDER.
  // (AutomationId and Name are the Windows UI Automation equivalents, used by the windows/wincore drivers)
  private static readonly UNIQUE_ATTRIBUTES = [
    'name',
    'content-desc',
    'id',
    'resource-id',
    'accessibility-id',
    'AutomationId',
    'Name',
  ];

  // Attributes that we should recommend as a fallback but ideally only in conjunction with other
  // attributes
  private static readonly MAYBE_UNIQUE_ATTRIBUTES = ['label', 'text', 'value'];

  // Limit for how many ancestors to traverse when looking for a unique parent scope in Phase 2,
  // if we already have a semi-unique xpath from Phase 1.
  private static readonly ANCESTOR_TRAVERSAL_LIMIT = 2;

  // Regex to identify the last tag in an xpath, used for optimizing parent-scoped xpaths
  // by replacing it with a more specific semi-unique xpath from Phase 1
  private static readonly LAST_TAG_REGEX = /\/[^/]+$/;

  // Regex to identify if an xpath ends with an index, used for optimizing parent-scoped xpaths
  private static readonly LAST_INDEX_REGEX = /\[\d+\]$/;

  /**
   * Get an optimal XPath for a Node
   */
  generate(): string | null {
    try {
      // Phase 0: if this isn't an element, we're above the root, return empty string
      if (!this.isValidElementNode()) {
        return '';
      }

      // Phase 1: try to find a unique XPath based on the node itself (attributes or tagname)
      const {nodeXpath, nodeIndex} = this.findBestNodeScopeXPath();
      if (nodeXpath && nodeIndex === 0) {
        return nodeXpath;
      }

      // Phase 2: Try to find a scoped XPath using a unique ancestor
      const scopedXpath = this.findBestParentScopeXPath(nodeXpath);
      if (scopedXpath) {
        return scopedXpath;
      } else if (nodeXpath && nodeIndex !== undefined && nodeIndex > 0) {
        // If the scoped xpath failed but we did previously find a semi-unique xpath, fallback to that
        return this.buildSemiUniqueXPath(nodeXpath, nodeIndex);
      }

      // Phase 3: Fall back to hierarchical XPath based on DOM position
      return this.buildHierarchicalXPath();
    } catch (error) {
      this.logLocatorError('XPath', error);
      return null;
    }
  }

  // #region Phase 1 - Node

  /**
   * Try to find a unique XPath based on the node's tag name alone
   *
   * @returns the XPath and index if unique, or empty object if not unique
   */
  private tryNodeTagNameForUniqueXPath(): NodeScopeXPath {
    let nodeXpath = `${this.nodeAxis}${this.domNode.tagName}`;
    const nodeIndex = this.determineXpathUniqueness(nodeXpath);
    if (nodeIndex !== 0) {
      return {};
    }

    // Even if this node name is unique, if it's the root node, use '/' instead of '//'
    if (!this.isValidElementNode(this.domNode.parentNode)) {
      nodeXpath = `/${this.domNode.tagName}`;
    }
    return {nodeXpath, nodeIndex};
  }

  /**
   * Build an XPath expression from a single attribute
   *
   * @param attrName the attribute name
   * @param tagForXpath the tag name to use in the XPath
   * @returns the XPath expression or undefined if attribute is missing
   */
  private buildXPathFromSingleAttribute(attrName: string, tagForXpath: string): string | undefined {
    const attrValue = this.domNode.getAttribute(attrName);
    if (!attrValue) {
      return undefined;
    }
    return `${this.nodeAxis}${tagForXpath}[@${attrName}=${this.toXPathLiteral(attrValue)}]`;
  }

  /**
   * Build an XPath expression from a pair of attributes
   *
   * @param attrPair pair of attribute names
   * @param tagForXpath the tag name to use in the XPath
   * @returns the XPath expression or undefined if any attribute is missing
   */
  private buildXPathFromAttributePair(attrPair: AttrPair, tagForXpath: string): string | undefined {
    const [attr1Name, attr2Name] = attrPair;
    const attr1Value = this.domNode.getAttribute(attr1Name);
    const attr2Value = this.domNode.getAttribute(attr2Name);
    if (!attr1Value || !attr2Value) {
      return undefined;
    }
    return `${this.nodeAxis}${tagForXpath}[@${attr1Name}=${this.toXPathLiteral(attr1Value)} and @${attr2Name}=${this.toXPathLiteral(attr2Value)}]`;
  }

  /**
   * Build a semi-unique XPath with an index qualifier
   *
   * @param xpath the base XPath expression
   * @param index the index of the resulting element in the matching set (1-based)
   * @returns the XPath with index qualifier
   */
  private buildSemiUniqueXPath(xpath: string, index: number): string {
    return `(${xpath})[${index}]`;
  }

  /**
   * Try to find a unique XPath by testing attributes
   *
   * @param attrs attributes to test (single attributes or pairs)
   * @returns the XPath and node index if found, or empty object if not found
   */
  private tryNodeAttributesForUniqueXPath(attrs: (string | AttrPair)[]): NodeScopeXPath {
    const tagForXpath = this.domNode.tagName || '*';
    let semiUniqueXpath: string | undefined;
    let semiUniqueXpathIndex: number | undefined;

    for (const attr of attrs) {
      const nodeXpath = Array.isArray(attr)
        ? this.buildXPathFromAttributePair(attr, tagForXpath)
        : this.buildXPathFromSingleAttribute(attr, tagForXpath);

      if (!nodeXpath) {
        continue;
      }

      const nodeIndex = this.determineXpathUniqueness(nodeXpath);
      if (nodeIndex === 0) {
        return {nodeXpath, nodeIndex};
      }

      // Store the current semi-unique xpath and its index only if its index
      // is better (lower) than any previously found semi-unique xpath.
      // This is not guaranteed to be the best option if parent nodes will also be required,
      // but it is still better than just saving the first one.
      if (nodeIndex !== undefined && nodeIndex > 0 && (!semiUniqueXpathIndex || nodeIndex < semiUniqueXpathIndex)) {
        semiUniqueXpath = nodeXpath;
        semiUniqueXpathIndex = nodeIndex;
      }
    }

    return {nodeXpath: semiUniqueXpath, nodeIndex: semiUniqueXpathIndex};
  }

  /**
   * Given an xml doc and a current dom node, try to find a robust xpath selector qualified by
   * key attributes, which is unique in the document (or unique plus index).
   *
   * @param attrs a list of attributes to consider, or
   * a list of pairs of attributes to consider in conjunction
   *
   * @returns the XPath and node index if found, or empty object if not found
   */
  private getUniqueNodeScopeXPath(attrs: (string | AttrPair)[]): NodeScopeXPath {
    // If we're looking for a unique //<nodetype>, return it only if it's actually unique
    if (attrs.length === 0) {
      return this.tryNodeTagNameForUniqueXPath();
    }

    return this.tryNodeAttributesForUniqueXPath(attrs);
  }

  /**
   * Build the list of cases to try when generating an XPath
   *
   * @returns attribute configurations to test
   */
  private buildUniqueXPathFinderCases(): (string | AttrPair)[][] {
    const allAttributes = [...XPathGenerator.UNIQUE_ATTRIBUTES, ...XPathGenerator.MAYBE_UNIQUE_ATTRIBUTES];
    const attrPairsPermutations = allAttributes.flatMap((v1, i) =>
      allAttributes.slice(i + 1).map((v2): AttrPair => [v1, v2]),
    );

    return [
      // Try unique attributes first
      XPathGenerator.UNIQUE_ATTRIBUTES,
      // Try pairs of attributes (unique + maybe)
      attrPairsPermutations,
      // Try maybe-unique attributes alone
      XPathGenerator.MAYBE_UNIQUE_ATTRIBUTES,
      // Try node name alone as last resort
      [],
    ];
  }

  /**
   * Try all XPath cases and return the first unique or best semi-unique result
   *
   * @returns the XPath and node index if found, or empty object if not found
   */
  private findBestNodeScopeXPath(): NodeScopeXPath {
    const cases = this.buildUniqueXPathFinderCases();
    let semiUniqueXpath: string | undefined;
    let semiUniqueXpathIndex: number | undefined;

    for (const attrs of cases) {
      const {nodeXpath, nodeIndex} = this.getUniqueNodeScopeXPath(attrs);
      if (nodeIndex === 0) {
        return {nodeXpath, nodeIndex};
      }
      // Store the current semi-unique xpath and its index only if its index
      // is better (lower) than any previously found semi-unique xpath.
      // This is not guaranteed to be the best option if parent nodes will also be required,
      // but it is still better than just saving the first one.
      if (nodeIndex !== undefined && nodeIndex > 0 && (!semiUniqueXpathIndex || nodeIndex < semiUniqueXpathIndex)) {
        semiUniqueXpath = nodeXpath;
        semiUniqueXpathIndex = nodeIndex;
      }
    }

    return {nodeXpath: semiUniqueXpath, nodeIndex: semiUniqueXpathIndex};
  }

  // #endregion
  // #region Phase 2 - Parent

  /**
   * Find the closest ancestor node that has a unique identifying attribute or tag name.
   * If Phase 1 found a semi-unique XPath, only check ancestors up to a certain limit
   * to avoid traversing too far up the tree and therefore generating overly long and brittle XPaths
   * (compared to the Phase 1 XPath, which uses only the node).
   * If we didn't get anything from Phase 1, we can ignore this limit, since if we were to return early due to this,
   * the code would proceed with Phase 3, which also traverses up the path, but without any limits.
   *
   * @param nodeScopeXpath the semi-unique XPath from Phase 1, without index
   * @returns the ancestor node and its XPath, or undefined if no unique ancestor found
   */
  private findUniqueAncestor(nodeScopeXpath?: string): {node: Element; xpath: string} | undefined {
    let ancestor = this.domNode.parentNode;
    let curAncestorCount = 1;

    while (this.isValidElementNode(ancestor)) {
      if (nodeScopeXpath && curAncestorCount > XPathGenerator.ANCESTOR_TRAVERSAL_LIMIT) {
        break;
      }
      const ancestorGenerator = new XPathGenerator(this.doc, ancestor);
      const {nodeXpath, nodeIndex} = ancestorGenerator.findBestNodeScopeXPath();
      // Only use the xpath if it is fully unique
      if (nodeXpath && nodeIndex === 0) {
        return {node: ancestor, xpath: nodeXpath};
      }
      ancestor = ancestor.parentNode;
      curAncestorCount++;
    }

    return undefined;
  }

  /**
   * Build an XPath scoped to a unique ancestor
   *
   * @param ancestorNode The unique ancestor node
   * @param ancestorXpath The XPath that uniquely identifies the ancestor
   * @returns Parent-scoped XPath
   */
  private buildParentScopedXPath(ancestorNode: Element, ancestorXpath: string): string {
    let currentNode: Node | null = this.domNode;
    let cumulativeDescendantXpath = '';

    // Assemble the path upwards from the target node to the ancestor,
    // trying to use unique identifiers for each node along the path when possible
    while (this.isValidElementNode(currentNode) && currentNode !== ancestorNode) {
      // Try to uniquely identify the current node within the context of its parent node
      const nodeParentScopeGenerator = new XPathGenerator(this.doc, currentNode, currentNode.parentNode);
      const {nodeXpath, nodeIndex} = nodeParentScopeGenerator.findBestNodeScopeXPath();

      if (nodeXpath && nodeIndex === 0) {
        // If the path is fully unique, use that
        cumulativeDescendantXpath = nodeXpath + cumulativeDescendantXpath;
      } else {
        // If not unique, keep only the tag name and add a sibling index
        // This can probably be optimized further if the sibling index is greater than nodeIndex
        const siblings = this.getSiblingsWithSameTag(currentNode);
        const nodeTagNameXpath = `/${currentNode.tagName}[${siblings.indexOf(currentNode) + 1}]`;
        cumulativeDescendantXpath = nodeTagNameXpath + cumulativeDescendantXpath;
      }
      currentNode = currentNode.parentNode;
    }

    return ancestorXpath + cumulativeDescendantXpath;
  }

  /**
   * Optimize a parent-scoped XPath by attempting to reduce its final index, if any
   *
   * @param parentScopedXpath the parent-scoped XPath to optimize
   * @param nodeScopeXpath the semi-unique XPath from Phase 1, without index
   * @returns Optimized parent-scoped XPath, or null if it is not good enough
   */
  private optimizeParentScopedXpath(parentScopedXpath: string, nodeScopeXpath?: string): string | null {
    // If Phase 1 did not return any semi-unique xpath, or parentScopedXpath doesn't have an improvable index,
    // just use parentScopedXpath as is
    if (!nodeScopeXpath || !XPathGenerator.LAST_INDEX_REGEX.test(parentScopedXpath)) {
      return this.determineXpathUniqueness(parentScopedXpath) === 0 ? parentScopedXpath : null;
    }
    // Replace the last tag name + index with the Phase 1 xpath (without its index).
    // It is guaranteed to NOT be unique (otherwise it would have been picked up by buildParentScopedXPath),
    // but it could still give us a better index than the one in parentScopedXpath.
    const combinedScopeXpath = parentScopedXpath.replace(
      XPathGenerator.LAST_TAG_REGEX,
      nodeScopeXpath.replace(/^\/\//, '/'),
    );
    const combinedScopeXpathIndex = this.determineXpathUniqueness(combinedScopeXpath);
    if (combinedScopeXpathIndex === undefined) {
      // Should never happen
      return null;
    }
    if (combinedScopeXpathIndex === 0) {
      // Should never happen
      return combinedScopeXpath;
    }
    // Compare the three indices we have:
    // * The index from Phase 1 for the node scope xpath (nodeScopeIndex)
    // * The index of just the node in parentScopedXpath (parentScopedXpathNodeIndex)
    // * The index of combinedScopeXpath (combinedScopeXpathIndex)
    //
    // We can unconditionally use combinedScopeXpathIndex, because:
    // * combinedScopeXpathIndex <= nodeScopeIndex: same node xpath, more specific parent tag
    // * combinedScopeXpathIndex <= parentScopedXpathNodeIndex: same parent xpath, more specific node tag
    return this.buildSemiUniqueXPath(combinedScopeXpath, combinedScopeXpathIndex);
  }

  /**
   * Try to find a scoped XPath using a unique ancestor
   *
   * @param nodeScopeXpath the semi-unique XPath from Phase 1, without index
   * @returns Parent-scoped XPath or null if not found
   */
  private findBestParentScopeXPath(nodeScopeXpath?: string): string | null {
    const ancestor = this.findUniqueAncestor(nodeScopeXpath);
    if (!ancestor) {
      return null;
    }
    const parentScopedXpath = this.buildParentScopedXPath(ancestor.node, ancestor.xpath);
    return this.optimizeParentScopedXpath(parentScopedXpath, nodeScopeXpath);
  }

  // #endregion
  // #region Phase 3 - Raw

  /**
   * Build a hierarchical XPath based on the node's position in the DOM tree
   *
   * @returns hierarchical XPath for this node, or null if its parent XPath could not be built
   */
  private buildHierarchicalXPath(): string | null {
    let xpath = `/${this.domNode.tagName}`;
    const siblings = this.getSiblingsWithSameTag();

    // Add index if there are multiple siblings with the same tag
    if (siblings.length > 1) {
      const index = siblings.indexOf(this.domNode);
      xpath += `[${index + 1}]`;
    }

    // Recursively build parent path and prepend it (a parent above the root has an empty path)
    const parentNode = this.domNode.parentNode;
    const parentXpath = this.isValidElementNode(parentNode) ? new XPathGenerator(this.doc, parentNode).generate() : '';
    return parentXpath === null ? null : parentXpath + xpath;
  }

  // #endregion
}

/**
 * Get an optimal XPath for a Node
 *
 * @param doc
 * @param domNode
 */
export function getOptimalXPath(doc: Document, domNode: Element): string | null {
  return new XPathGenerator(doc, domNode).generate();
}
