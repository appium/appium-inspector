import cssEscape from 'css.escape';
import XPath from 'xpath';

import {
  DEFAULT_STRATEGIES,
  DRIVER_STRATEGIES,
  ALL_STRATEGIES as STRATEGIES,
} from '../../constants/locator-strategies.js';
import {isEmpty} from '../common.js';

/**
 * Generator for simple locator strategies in both native and webview contexts
 * @private
 */
class SimpleLocatorGenerator {
  /**
   * @param {Record<string, string|object>} elementProps relevant element properties
   * @param {Document} sourceDoc - the source document
   * @param {string} automationName
   */
  constructor(elementProps, sourceDoc, automationName) {
    this._doc = sourceDoc;
    this._tag = elementProps.tag;
    this._attributes = elementProps.attributes;
    this._strategies = automationName in DRIVER_STRATEGIES ? DRIVER_STRATEGIES[automationName] : DEFAULT_STRATEGIES;
  }

  /**
   * Get suggested selectors for driver-defined simple locator strategies in native context
   *
   * @returns {Record<string, string>} mapping of native strategies to selectors
   */
  generateNativeSelectors() {
    return Object.entries(this._strategies).reduce((res, [strategy, strategyProps]) => {
      if ('mappedAttrs' in strategyProps) {
        for (const attr of strategyProps.mappedAttrs) {
          const value = this._attributes?.[attr];
          if (value && areAttrAndValueUnique(attr, value, this._doc)) {
            res[strategy] = value;
          }
        }
      }
      return res;
    }, {});
  }

  /**
   * Get suggested selectors for simple locator strategies in webview context:
   * id (css) and tag name
   *
   * @returns {Record<string, string>} mapping of web strategies to selectors
   */
  generateWebSelectors() {
    const webStrategyMap = {};
    // id (css)
    const idValue = this._attributes?.id;
    if (idValue && areAttrAndValueUnique('id', idValue, this._doc)) {
      webStrategyMap[STRATEGIES.CSS] = `#${cssEscape(idValue)}`;
    }
    // tag name
    if (isTagUnique(this._tag, this._doc)) {
      webStrategyMap[STRATEGIES.TAG_NAME] = this._tag;
    }
    return webStrategyMap;
  }
}

/**
 * Get suggested selectors for simple locator strategies (which match a specific attribute)
 *
 * @param {Record<string, string|object>} elementProps relevant element properties
 * @param {Document} sourceDoc
 * @param {string} automationName
 * @param {boolean} [isNative=true] whether native context is active
 * @returns {Record<string, string>} mapping of strategies to selectors
 */
export function getSimpleSuggestedLocators(elementProps, sourceDoc, automationName, isNative = true) {
  const simpleLocGen = new SimpleLocatorGenerator(elementProps, sourceDoc, automationName);
  return isNative ? simpleLocGen.generateNativeSelectors() : simpleLocGen.generateWebSelectors();
}

/**
 * Check whether the provided tag is unique in the source.
 * Applies whitespace normalization to the input tag name,
 * since they cannot have spaces
 *
 * @param {string} tagName
 * @param {Document} node
 * @returns {boolean}
 */
export function isTagUnique(tagName, node) {
  if (!doesDocumentExist(node)) {
    return true;
  }
  const trimmedTagName = toTrimmedString(tagName);
  if (!trimmedTagName) {
    return false;
  }
  return isXpathUnique('//*[name()=$tagName]', {variables: {tagName: trimmedTagName}, node});
}

/**
 * Check whether the provided attribute & value are unique in the source
 * Applies whitespace normalization to the attribute name,
 * since they cannot have spaces
 *
 * @param {string} attrName
 * @param {string} attrValue
 * @param {Document} node
 * @returns {boolean}
 */
export function areAttrAndValueUnique(attrName, attrValue, node) {
  if (!doesDocumentExist(node)) {
    return true;
  }
  const trimmedAttrName = toTrimmedString(attrName);
  if (!trimmedAttrName || !toTrimmedString(attrValue)) {
    return false;
  }
  // if node exists, that means xmlToDOM was called, which already validates attribute names,
  // so the attribute name is safe to use directly
  return isXpathUnique(`//*[@${trimmedAttrName}=$attrValue]`, {variables: {attrValue}, node});
}

/**
 * Trim whitespace from a string value,
 * otherwise return an empty string
 *
 * @param {*} value input value
 * @returns {string} trimmed string
 */
function toTrimmedString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Convenience check for whether the document node exists
 *
 * @param {Document | undefined} node document node
 * @returns {boolean}
 */
function doesDocumentExist(node) {
  // If no node provided, assume the xpath is unique
  return Boolean(node) && !isEmpty(node);
}

/**
 * Parse and evaluate an xpath using the built-in safe variable replacement,
 * then check whether it finds exactly one element
 *
 * @param {string} xpath
 * @param {Record<string, unknown>} options options for XPathEvaluator
 * @see https://github.com/goto100/xpath/blob/master/docs/XPathEvaluator.md
 * @returns {boolean}
 */
function isXpathUnique(xpath, options) {
  return XPath.parse(xpath).select(options).length === 1;
}
