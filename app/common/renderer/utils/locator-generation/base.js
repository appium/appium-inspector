import {select as xpathSelect} from 'xpath';

import {log} from '../logger.js';

/**
 * Base class for locator generators providing shared utilities
 */
export class LocatorGeneratorBase {
  /**
   * @param {Document} doc - the document containing the DOM
   * @param {Node} domNode - the DOM node to generate locators for
   * @param {Node | null} [contextNode] - optional context node to scope locator evaluation
   */
  constructor(doc, domNode, contextNode = null) {
    this._doc = doc;
    this._domNode = domNode;
    this._contextNode = contextNode;
    // We only use contextNode as the direct parent of domNode, so all axes will be '/'
    this._nodeAxis = this._contextNode ? '/' : '//';
  }

  /**
   * Determine the uniqueness of an xpath query, which are used in all locator strategies:
   * return 0 if the xpath is unique,
   * a positive integer index if the xpath is not unique,
   * or undefined if the xpath does not match the target node
   *
   * @param {string} xpath
   * @returns {number | undefined} the xpath index in the set of other similar nodes,
   * or undefined if the xpath is invalid or does not match the target node
   */
  _determineXpathUniqueness(xpath) {
    let othersWithAttr;
    // Searches under a context node must start with '.', but we won't need it when assembling the full xpath
    const contextedXpath = this._contextNode ? '.' + xpath : xpath;

    // If the XPath does not parse, move to the next unique attribute
    try {
      othersWithAttr = xpathSelect(contextedXpath, this._contextNode || this._doc);
    } catch {
      return undefined;
    }

    if (othersWithAttr.length === 0 || !othersWithAttr.includes(this._domNode)) {
      // Should never happen
      return undefined;
    }

    // Not a unique node - return the xpath (1-based) index of the node in the returned set
    if (othersWithAttr.length > 1) {
      return othersWithAttr.indexOf(this._domNode) + 1;
    }
    // Unique node
    return 0;
  }

  /**
   * Get sibling nodes with the same property
   *
   * @param {Node} targetNode - the node to find siblings for
   * @param {Function} comparatorFn - function for comparing targetNode to its siblings
   * @returns {Node[]} array of sibling nodes with the same property
   */
  _getSiblingsWithSameProperty(targetNode, comparatorFn) {
    if (!targetNode.parentNode) {
      return [];
    }
    return Array.prototype.slice.call(targetNode.parentNode.childNodes, 0).filter(comparatorFn);
  }

  /**
   * Get sibling nodes with the same tag name
   *
   * @param {Node} targetNode - the node to find siblings for, defaults to the main DOM node if not provided
   * @returns {Node[]} array of sibling nodes with the same tag name
   */
  _getSiblingsWithSameTag(targetNode = this._domNode) {
    const comparatorFn = (childNode) => childNode.nodeType === 1 && childNode.tagName === targetNode.tagName;
    return this._getSiblingsWithSameProperty(targetNode, comparatorFn);
  }

  /**
   * Check if a node is a valid element node
   *
   * @param {Node} targetNode - the node to check, defaults to the main DOM node if not provided
   * @returns {boolean} true if the node is a valid element
   */
  _isValidElementNode(targetNode = this._domNode) {
    return targetNode?.tagName && targetNode?.nodeType === 1;
  }

  /**
   * Recursively pick all combinations of 'pickCount' items from 'attrNames'
   * Used when assembling a selector from a combination of node properties
   *
   * @param {Array<string>} attrNames list of attributes to pick from
   * @param {number} pickCount number of attributes to pick
   * @param {Array<string>} prefix attributes combined so far (tracker for recursive calls)
   * @returns {Array<Array<string>>} array of all possible 'pickCount'-sized arrays
   */
  _choose(attrNames, pickCount, prefix = []) {
    if (pickCount === 0) {
      return [prefix];
    }
    return attrNames.flatMap((v, i) => this._choose(attrNames.slice(i + 1), pickCount - 1, [...prefix, v]));
  }

  /**
   * Escape the value of a predicate attribute by doubling any trailing backslashes
   * Used for both predicate string and class chain generation
   *
   * @param {string} attrValue - the attribute value
   * @returns {string} escaped value
   */
  _escapePredicateAttributeValue(attrValue) {
    return attrValue.replace(/\\+$/, (s) => s + s);
  }

  /**
   * Log an error when a locator strategy fails
   *
   * @param {string} strategy - the locator strategy name
   * @param {Error} error - the error that occurred
   */
  _logLocatorError(strategy, error) {
    log.error(`The most optimal ${strategy} could not be determined because an error was thrown: '${error}'`);
  }
}
