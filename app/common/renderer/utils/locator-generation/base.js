import {log} from '../logger.js';

/**
 * Base class for locator generators providing shared utilities for uniqueness checking and error logging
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
   * Log an error when a locator strategy fails
   *
   * @param {string} strategy - the locator strategy name
   * @param {Error} error - the error that occurred
   */
  _logLocatorError(strategy, error) {
    log.error(`The most optimal ${strategy} could not be determined because an error was thrown: '${error}'`);
  }
}
