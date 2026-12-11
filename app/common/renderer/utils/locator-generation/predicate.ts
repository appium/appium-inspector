import type {Document, Element} from '@xmldom/xmldom';

import {DRIVERS} from '../../constants/common.js';
import {LocatorGeneratorBase} from './base.js';

/**
 * Generator for XCUITest & UiAutomator2 Predicate String locators
 */
class PredicateStringGenerator extends LocatorGeneratorBase {
  private readonly driver: string;

  /**
   * @param doc the document containing the DOM
   * @param domNode the DOM node to generate locators for
   * @param automationName name of the driver using this strategy
   */
  constructor(doc: Document, domNode: Element, automationName: string) {
    super(doc, domNode, null);
    this.driver = automationName;
  }

  /**
   * Get an optimal predicate string for a Node
   * Only works for a single element - no parent/child scope
   */
  generate(): string | null {
    try {
      // Phase 0: If this isn't an element, return null
      if (!this.isValidElementNode()) {
        return null;
      }

      // Phase 1: Check individual attributes
      const {optimalPredicate, attrsWithValue} = this.findBestSingleAttributePredicate();
      if (optimalPredicate != null) {
        return optimalPredicate;
      }

      // Phase 2: Check combinations of attributes (if any are possible)
      return this.findBestMultiAttributePredicate(attrsWithValue);
    } catch (error) {
      // If there's an unexpected exception, abort
      this.logLocatorError('predicate string', error);
      return null;
    }
  }

  /**
   * Select the element attributes to use for building the selector, based on the driver.
   */
  private get checkedAttributes(): string[] {
    if (this.driver === DRIVERS.UIAUTOMATOR2) {
      return ['resource-id', 'text', 'content-desc', 'class'];
    } else if (this.driver === DRIVERS.MAC2) {
      return ['identifier', 'label', 'value', 'elementType'];
    }
    return ['name', 'label', 'value', 'type'];
  }

  /**
   * Calculate the optimal predicate string based on any individual checked attribute,
   * while also recording attributes that have values (for use in phase 2, if needed)
   *
   * @returns optimal predicate string (if any), and a map of attributes to their non-empty values
   */
  private findBestSingleAttributePredicate(): {
    optimalPredicate?: string;
    attrsWithValue: Record<string, string>;
  } {
    const attrsWithValue: Record<string, string> = {};

    for (const attrName of this.checkedAttributes) {
      const attrValue = this.domNode.getAttribute(attrName);
      if (!attrValue) {
        continue;
      }
      attrsWithValue[attrName] = attrValue;

      try {
        const foundResults = this.selectNodes(`//*[@${attrName}=${this.toXPathLiteral(attrValue)}]`, this.doc);
        if (foundResults.length === 1) {
          // Optimal string found
          return {
            optimalPredicate: `${attrName} == "${this.escapePredicateStringValue(attrValue)}"`,
            attrsWithValue,
          };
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
   * Calculate the optimal predicate string based on a combination of checked attributes
   *
   * @param attrsWithValue map of checked attributes to their non-null values
   * @returns the best calculated predicate string (or null)
   */
  private findBestMultiAttributePredicate(attrsWithValue: Record<string, string>): string | null {
    const attrNames = Object.keys(attrsWithValue);
    if (attrNames.length < 2) {
      // at most one of the checked attributes has a value - no combinations possible
      return null;
    }
    // Get all possible attribute tuple sizes (e.g. 3 attributes can have tuples of 2 or 3)
    const tupleSizes = Array.from({length: attrNames.length - 1}, (_, i) => i + 2);
    // Iterate through all sizes (i.e. tuples of 3 are only checked after *all* tuples of 2)
    for (const tupleSize of tupleSizes) {
      // Get all possible combinations of the specified tuple size
      const attrCombinations = this.choose(attrNames, tupleSize);
      // Iterate through all combinations
      for (const combination of attrCombinations) {
        const xpathAttrEntries: string[] = [];
        const predicateAttrEntries: string[] = [];
        for (const attr of combination) {
          xpathAttrEntries.push(`@${attr}=${this.toXPathLiteral(attrsWithValue[attr])}`);
          predicateAttrEntries.push(`${attr} == "${this.escapePredicateStringValue(attrsWithValue[attr])}"`);
        }
        try {
          const foundResults = this.selectNodes(`//*[${xpathAttrEntries.join(' and ')}]`, this.doc);
          if (foundResults.length === 1) {
            // Optimal string found
            return predicateAttrEntries.join(' AND ');
          }
        } catch {
          // If the XPath does not parse, move to the next combination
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
 * @param doc
 * @param domNode
 * @param automationName
 */
export function getOptimalPredicateString(doc: Document, domNode: Element, automationName: string): string | null {
  return new PredicateStringGenerator(doc, domNode, automationName).generate();
}
