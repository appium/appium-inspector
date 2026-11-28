import {select as xpathSelect} from 'xpath';

import {DRIVERS} from '../../constants/common.js';
import {isEmpty} from '../common.js';
import {LocatorGeneratorBase} from './base.js';

/**
 * Generator for XCUITest & UiAutomator2 Predicate String locators
 * @private
 */
class PredicateStringGenerator extends LocatorGeneratorBase {
  /**
   * @param {Document} doc - the document containing the DOM
   * @param {Node} domNode - the DOM node to generate locators for
   * @param {string} automationName - name of the driver using this strategy
   */
  constructor(doc, domNode, automationName) {
    super(doc, domNode, null);
    this._driver = automationName;
  }

  /**
   * Get an optimal predicate string for a Node
   * Only works for a single element - no parent/child scope
   *
   * @returns {string|null}
   */
  generate() {
    try {
      // Phase 0: If this isn't an element, return null
      if (!this._isValidElementNode()) {
        return null;
      }

      // Phase 1: Check individual attributes
      const {optimalPredicate, attrsWithValue} = this._findBestSingleAttributePredicate();
      if (optimalPredicate != null) {
        return optimalPredicate;
      }

      // Phase 2: Check combinations of attributes (if any are possible)
      return this._findBestMultiAttributePredicate(attrsWithValue);
    } catch (error) {
      // If there's an unexpected exception, abort
      this._logLocatorError('predicate string', error);
      return null;
    }
  }

  /**
   * Select the element attributes to use for building the selector, based on the driver.
   */
  get _checkedAttributes() {
    if (this._driver === DRIVERS.UIAUTOMATOR2) {
      return ['resource-id', 'text', 'content-desc', 'class'];
    }
    return ['name', 'label', 'value', 'type'];
  }

  /**
   * Calculate the optimal predicate string based on any individual checked attribute,
   * while also recording attributes that have values (for use in phase 2, if needed)
   *
   * @returns {{optimalPredicate?: string, attrsWithValue?: Record<string, string>}} optimal predicate string and/or
   * map of attributes to their non-empty values
   */
  _findBestSingleAttributePredicate() {
    const attrsWithValue = {};

    for (const attrName of this._checkedAttributes) {
      const attrValue = this._domNode.getAttribute(attrName);
      if (isEmpty(attrValue)) {
        continue;
      }
      attrsWithValue[attrName] = attrValue;

      try {
        const foundResults = xpathSelect(`//*[@${attrName}="${attrValue}"]`, this._doc);
        if (foundResults.length === 1) {
          // Optimal string found - return it without the recorded attributes
          return {optimalPredicate: `${attrName} == "${attrValue}"`};
        }
      } catch {
        // If the XPath does not parse, move to the next attribute
        continue;
      }
    }
    // No single attribute is unique - only return the recorded attributes
    return {attrsWithValue};
  }

  /**
   * Recursively pick all combinations of 'pickCount' items from 'attrNames'
   *
   * @param {Array<string>} attrNames list of attributes to pick from
   * @param {number} pickCount number of attributes to pick
   * @param {Array<string>} prefix attributes combined so far (tracker for recursive calls)
   * @returns
   */
  _choose(attrNames, pickCount, prefix = []) {
    if (pickCount === 0) {
      return [prefix];
    }
    return attrNames.flatMap((v, i) => this._choose(attrNames.slice(i + 1), pickCount - 1, [...prefix, v]));
  }

  /**
   * Calculate the optimal predicate string based on a combination of checked attributes
   *
   * @param {Record<string, string>} attrsWithValue map of checked attributes to their non-null values
   * @returns {string|null} the best calculated predicate string (or null)
   */
  _findBestMultiAttributePredicate(attrsWithValue) {
    const attrNames = Object.keys(attrsWithValue);
    if (attrNames.length < 2) {
      // at most one of the checked attributes has a value - no combinations possible
      return null;
    }
    // Get all possible attribute tuple sizes (e.g. 3 attributes can have tuples of 2 or 3)
    const tupleSizes = Array.from({length: attrNames.length - 1}, (_, i) => i + 2);
    // Iterate through all sizes (i.e. tuples of 3 are only checked after *all* tuples of 2)
    for (const tupleSize of tupleSizes) {
      // Get all possible permutations of the specified tuple size
      const attrPermutations = this._choose(attrNames, tupleSize);
      // Iterate through all permutations
      for (const permutation of attrPermutations) {
        const xpathAttrEntries = [];
        const predicateAttrEntries = [];
        for (const attr of permutation) {
          xpathAttrEntries.push(`@${attr}="${attrsWithValue[attr]}"`);
          predicateAttrEntries.push(`${attr} == "${attrsWithValue[attr]}"`);
        }
        try {
          const foundResults = xpathSelect(`//*[${xpathAttrEntries.join(' and ')}]`, this._doc);
          if (foundResults.length === 1) {
            // Optimal string found
            return predicateAttrEntries.join(' AND ');
          }
        } catch {
          // If the XPath does not parse, move to the next attribute pair
          continue;
        }
      }
    }
    // No attribute combination is unique - return null
    return null;
  }
}

/**
 * Get an optimal predicate string for a Node
 * Only works for a single element - no parent/child scope
 *
 * @param {Document} doc
 * @param {Node} domNode
 * @param {string} automationName
 * @returns {string|null}
 */
export function getOptimalPredicateString(doc, domNode, automationName) {
  return new PredicateStringGenerator(doc, domNode, automationName).generate();
}
