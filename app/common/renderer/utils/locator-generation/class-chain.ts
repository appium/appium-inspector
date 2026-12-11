import type {Document, Element} from '@xmldom/xmldom';

import {DRIVERS} from '../../constants/common.js';
import {LocatorGeneratorBase} from './base.js';

/** Pair of an element attribute name and its value */
type AttrEntry = [name: string, value: string];

/**
 * Generator for XCUITest & UiAutomator2 Class Chain locators
 */
class ClassChainGenerator extends LocatorGeneratorBase {
  private readonly driver: string;
  private readonly isUiA2: boolean;
  private readonly nodeClass: string;

  /**
   * @param doc the document containing the DOM
   * @param domNode the DOM node to generate locators for
   * @param automationName name of the driver using this strategy
   */
  constructor(doc: Document, domNode: Element, automationName: string) {
    super(doc, domNode, null);
    this.driver = automationName;
    this.isUiA2 = automationName === DRIVERS.UIAUTOMATOR2;
    this.nodeClass = (this.isUiA2 ? this.domNode.getAttribute('class') : this.domNode.tagName) || '*';
  }

  /**
   * Get an optimal class chain for a Node
   */
  generate(): string | null {
    try {
      // Phase 0: If this isn't an element, return null
      if (!this.isValidElementNode()) {
        return null;
      }

      // Phase 1: If this is a root node, return null
      if (this.isRootNode()) {
        return null;
      }

      // Phase 1.5: Set up variables for tracking the best result so far
      let bestClassChain: string | undefined;
      let bestIndex = Number.MAX_SAFE_INTEGER;

      // Phase 2: Check individual attributes
      const {singleAttrClassChain, singleAttrIndex, attrsWithValue} = this.findBestSingleAttributeClassChain();
      if (singleAttrClassChain && singleAttrIndex !== undefined && singleAttrIndex >= 0) {
        if (singleAttrIndex === 0) {
          return singleAttrClassChain;
        }
        bestClassChain = singleAttrClassChain;
        bestIndex = singleAttrIndex;
      }

      // Phase 3: Check combinations of attributes (if any are possible)
      const {multiAttrClassChain, multiAttrIndex} = this.findBestMultiAttributeClassChain(attrsWithValue);
      if (multiAttrClassChain && multiAttrIndex !== undefined && multiAttrIndex >= 0) {
        if (multiAttrIndex === 0) {
          return multiAttrClassChain;
        } else if (multiAttrIndex < bestIndex) {
          bestClassChain = multiAttrClassChain;
          bestIndex = multiAttrIndex;
        }
      }

      // Phase 4: Build hierarchical class chain based on DOM position
      const {hierarchicalClassChain, hierarchicalIndex} = this.buildHierarchicalClassChain();
      if (hierarchicalIndex === 0) {
        return hierarchicalClassChain;
      } else if (bestClassChain === undefined || hierarchicalIndex < bestIndex) {
        bestClassChain = hierarchicalClassChain;
        bestIndex = hierarchicalIndex;
      }

      // Phase 5: Return the best tracked result (index is guaranteed to be above 0)
      return `${bestClassChain}[${bestIndex}]`;
    } catch (error) {
      this.logLocatorError('class chain', error);
      return null;
    }
  }

  /**
   * Select the element attributes to use for building the selector, based on the driver.
   */
  private get checkedAttributes(): string[] {
    if (this.isUiA2) {
      return ['resource-id', 'text', 'content-desc'];
    } else if (this.driver === DRIVERS.MAC2) {
      return ['identifier', 'label', 'value'];
    }
    return ['name', 'label', 'value'];
  }

  /**
   * Check if the node is a root node
   *
   * @returns true if the node is root
   */
  private isRootNode(): boolean {
    const rootNodeTag = this.isUiA2 ? 'hierarchy' : 'XCUIElementTypeApplication';
    return this.domNode.tagName === rootNodeTag;
  }

  /**
   * Build an XPath expression from the given attributes
   * UiAutomator2 requires the class attribute instead of tag due to class chain matching rules
   *
   * @param attrsList attribute names and values
   * @returns the XPath expression
   */
  private buildXPathFromAttributes(attrsList: AttrEntry[]): string {
    const concatenatedAttrs = attrsList.map((attr) => `@${attr[0]}=${this.toXPathLiteral(attr[1])}`).join(' and ');
    return this.isUiA2
      ? `//*[@class=${this.toXPathLiteral(this.nodeClass)} and ${concatenatedAttrs}]`
      : `//${this.nodeClass}[${concatenatedAttrs}]`;
  }

  /**
   * Escape the value of a class chain attribute by doubling any backticks,
   * and escaping each backslash and double quote as in a predicate string
   *
   * @param attrValue the attribute value
   * @returns escaped value
   */
  private escapeClassChainAttributeValue(attrValue: string): string {
    return this.escapePredicateStringValue(attrValue.replace(/`/g, '``'));
  }

  /**
   * Build a class chain expression from the given attributes
   *
   * @param attrsList attribute names and values
   * @returns the class chain expression
   */
  private buildClassChainFromAttributes(attrsList: AttrEntry[]): string {
    const convertedAttrs = attrsList.map((attr) => `${attr[0]} == "${this.escapeClassChainAttributeValue(attr[1])}"`);
    return `**/${this.nodeClass}[\`${convertedAttrs.join(' AND ')}\`]`;
  }

  /**
   * Calculate the optimal class chain string based on any individual checked attribute,
   * while also recording attributes that have values (for use in phase 3, if needed)
   *
   * @returns best class chain and its index, and a map of attributes to their non-empty values
   */
  private findBestSingleAttributeClassChain(): {
    singleAttrClassChain?: string;
    singleAttrIndex?: number;
    attrsWithValue: Record<string, string>;
  } {
    const attrsWithValue: Record<string, string> = {};
    let bestSingleAttrClassChain: string | undefined;
    let bestSingleAttrIndex: number | undefined;

    for (const attrName of this.checkedAttributes) {
      const attrValue = this.domNode.getAttribute(attrName);
      if (!attrValue) {
        continue;
      }
      const nodeIndex = this.determineXpathUniqueness(this.buildXPathFromAttributes([[attrName, attrValue]]));
      if (nodeIndex === undefined) {
        continue;
      }
      // At this point the attribute is confirmed to have a value, and can be found using XPath - store it
      attrsWithValue[attrName] = attrValue;
      const nodeClassChain = this.buildClassChainFromAttributes([[attrName, attrValue]]);
      if (nodeIndex === 0) {
        // Optimal class chain found
        return {singleAttrClassChain: nodeClassChain, singleAttrIndex: nodeIndex, attrsWithValue};
      }

      // Store the current semi-unique class chain and its index only if its index
      // is better (lower) than any previously found semi-unique class chain.
      // This is not guaranteed to be the best option if parent nodes will also be required,
      // but it is still better than just saving the first one.
      if (!bestSingleAttrIndex || nodeIndex < bestSingleAttrIndex) {
        bestSingleAttrClassChain = nodeClassChain;
        bestSingleAttrIndex = nodeIndex;
      }
    }
    // No single attribute is unique - return the best match plus the recorded attributes
    return {singleAttrClassChain: bestSingleAttrClassChain, singleAttrIndex: bestSingleAttrIndex, attrsWithValue};
  }

  /**
   * Calculate the optimal class chain based on a combination of checked attributes
   *
   * @param attrsWithValue map of checked attributes to their non-null values
   * @returns best class chain and its index, or empty object
   */
  private findBestMultiAttributeClassChain(attrsWithValue: Record<string, string>): {
    multiAttrClassChain?: string;
    multiAttrIndex?: number;
  } {
    let bestMultiAttrClassChain: string | undefined;
    let bestMultiAttrIndex: number | undefined;

    const attrNames = Object.keys(attrsWithValue);
    if (attrNames.length < 2) {
      // at most one of the checked attributes has a value - no combinations possible
      return {};
    }
    // Get all possible attribute tuple sizes (e.g. 3 attributes can have tuples of 2 or 3)
    const tupleSizes = Array.from({length: attrNames.length - 1}, (_, i) => i + 2);
    // Iterate through all sizes (i.e. tuples of 3 are only checked after *all* tuples of 2)
    for (const tupleSize of tupleSizes) {
      // Get all possible combinations of the specified tuple size
      const attrCombinations = this.choose(attrNames, tupleSize);
      // Iterate through all combinations
      for (const combination of attrCombinations) {
        const attrEntries = combination.map((attr): AttrEntry => [attr, attrsWithValue[attr]]);
        const nodeIndex = this.determineXpathUniqueness(this.buildXPathFromAttributes(attrEntries));
        if (nodeIndex === undefined) {
          continue;
        }
        const nodeClassChain = this.buildClassChainFromAttributes(attrEntries);
        if (nodeIndex === 0) {
          // Optimal class chain found - return it without the recorded attributes
          return {multiAttrClassChain: nodeClassChain, multiAttrIndex: nodeIndex};
        }

        // Track the best class chain/index so far, same as for the single attribute check
        if (!bestMultiAttrIndex || nodeIndex < bestMultiAttrIndex) {
          bestMultiAttrClassChain = nodeClassChain;
          bestMultiAttrIndex = nodeIndex;
        }
      }
    }
    // No attribute combination is unique - return the best match
    return {multiAttrClassChain: bestMultiAttrClassChain, multiAttrIndex: bestMultiAttrIndex};
  }

  /**
   * Build a hierarchical class chain based on the node's position in the DOM tree
   *
   * @returns best class chain and its index
   */
  private buildHierarchicalClassChain(): {hierarchicalClassChain: string; hierarchicalIndex: number} {
    const hierarchicalClassChain = this.nodeClass;
    let hierarchicalIndex = 0;

    // Add index if there are multiple siblings with the same tag
    const siblings = this.isUiA2 ? this.getSiblingsWithSameClass() : this.getSiblingsWithSameTag();
    if (siblings.length > 1) {
      hierarchicalIndex = siblings.indexOf(this.domNode) + 1;
    }

    // Recursively build parent path and prepend it
    const parentNode = this.domNode.parentNode;
    const parentStep = this.isValidElementNode(parentNode)
      ? new ClassChainGenerator(this.doc, parentNode, this.driver).generate()
      : null;
    if (parentStep === null) {
      // parent is a root node or not a valid element - return existing chain without delimiting slash
      return {hierarchicalClassChain, hierarchicalIndex};
    }
    return {hierarchicalClassChain: parentStep + '/' + hierarchicalClassChain, hierarchicalIndex};
  }

  /**
   * Get sibling nodes with the same class name (UiAutomator2 specific)
   *
   * @param targetNode the node to find siblings for, defaults to the main DOM node if not provided
   * @returns sibling nodes with the same class name
   */
  private getSiblingsWithSameClass(targetNode: Element = this.domNode): Element[] {
    return this.getSiblingsWithSameProperty(
      targetNode,
      (sibling) => sibling.getAttribute('class') === targetNode.getAttribute('class'),
    );
  }
}

/**
 * Get an optimal class chain for a Node
 *
 * @param doc
 * @param domNode
 * @param automationName
 */
export function getOptimalClassChain(doc: Document, domNode: Element, automationName: string): string | null {
  return new ClassChainGenerator(doc, domNode, automationName).generate();
}
