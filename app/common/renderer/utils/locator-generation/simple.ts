import type {Document, Element} from '@xmldom/xmldom';
import cssEscape from 'css.escape';
import {parse as xpathParse} from 'xpath';

import {ALL_STRATEGIES, DEFAULT_STRATEGIES, getDriverStrategies} from '../../constants/locator-strategies.js';
import type {LocatorStrategy, LocatorStrategyMap} from '../../constants/locator-strategies.js';
import type {SuggestedLocators} from '../../types/locator.js';
import {isEmpty} from '../common.js';
import {formatAttrValue} from '../source-parsing.js';

/** The element properties used for generating simple locators */
export interface SimpleLocatorElementProps {
  tag?: string;
  attributes?: Record<string, string>;
}

/**
 * Generator for simple locator strategies in both native and webview contexts
 */
class SimpleLocatorGenerator {
  private readonly doc: Document;
  private readonly tag: string | undefined;
  private readonly attributes: Record<string, string> | undefined;
  private readonly strategies: LocatorStrategyMap;

  constructor(elementProps: SimpleLocatorElementProps, sourceDoc: Document, automationName: string) {
    this.doc = sourceDoc;
    this.tag = elementProps.tag;
    this.attributes = elementProps.attributes;
    this.strategies = getDriverStrategies(automationName) ?? DEFAULT_STRATEGIES;
  }

  /**
   * Get suggested selectors for driver-defined simple locator strategies in native context
   *
   * @returns mapping of native strategies to selectors
   */
  generateNativeSelectors(): SuggestedLocators {
    const nativeStrategyMap: SuggestedLocators = {};
    for (const [strategy, strategyProps] of Object.entries(this.strategies)) {
      for (const attr of strategyProps.mappedAttrs ?? []) {
        const value = this.attributes?.[attr];
        if (value && areAttrAndValueUnique(attr, value, this.doc)) {
          nativeStrategyMap[strategy as LocatorStrategy] = value;
        }
      }
    }
    return nativeStrategyMap;
  }

  /**
   * Get suggested selectors for simple locator strategies in webview context:
   * id (css) and tag name
   *
   * @returns mapping of web strategies to selectors
   */
  generateWebSelectors(): SuggestedLocators {
    const webStrategyMap: SuggestedLocators = {};
    // id (css)
    const idValue = this.attributes?.id;
    if (idValue && areAttrAndValueUnique('id', idValue, this.doc)) {
      webStrategyMap[ALL_STRATEGIES.CSS] = `#${cssEscape(idValue)}`;
    }
    // tag name
    if (this.tag && isTagUnique(this.tag, this.doc)) {
      webStrategyMap[ALL_STRATEGIES.TAG_NAME] = this.tag;
    }
    return webStrategyMap;
  }
}

/**
 * Get suggested selectors for simple locator strategies (which match a specific attribute)
 *
 * @param elementProps relevant element properties
 * @param sourceDoc
 * @param automationName
 * @param isNative whether native context is active
 * @returns mapping of strategies to selectors
 */
export function getSimpleSuggestedLocators(
  elementProps: SimpleLocatorElementProps,
  sourceDoc: Document,
  automationName: string,
  isNative = true,
): SuggestedLocators {
  const simpleLocGen = new SimpleLocatorGenerator(elementProps, sourceDoc, automationName);
  return isNative ? simpleLocGen.generateNativeSelectors() : simpleLocGen.generateWebSelectors();
}

/**
 * Check whether the provided tag is unique in the source.
 * Applies whitespace normalization to the input tag name,
 * since they cannot have spaces
 *
 * @param tagName
 * @param node
 */
export function isTagUnique(tagName: string | null | undefined, node?: Document): boolean {
  if (!doesDocumentExist(node)) {
    return true;
  }
  const trimmedTagName = tagName?.trim();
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
 * @param attrName
 * @param attrValue value as the source tree shows it (see {@link formatAttrValue})
 * @param node
 */
export function areAttrAndValueUnique(
  attrName: string | null | undefined,
  attrValue: string | null | undefined,
  node?: Document,
): boolean {
  if (!doesDocumentExist(node)) {
    return true;
  }
  const trimmedAttrName = attrName?.trim();
  if (!trimmedAttrName || !attrValue?.trim()) {
    return false;
  }
  // if node exists, that means xmlToDOM was called, which already validates attribute names,
  // so the attribute name is safe to use directly.
  // The value comes from the source tree, which shows newlines as '\n',
  // so the source values are compared in the same form
  const nodesWithAttr = selectXpath(`//*[@${trimmedAttrName}]`, {node});
  return (
    nodesWithAttr.filter((el) => formatAttrValue(el.getAttribute(trimmedAttrName) ?? '') === attrValue).length === 1
  );
}

/**
 * Convenience check for whether the document node exists
 *
 * @param node document node
 */
function doesDocumentExist(node: Document | undefined): node is Document {
  // If no node provided, assume the xpath is unique
  return Boolean(node) && !isEmpty(node);
}

/**
 * Parse and evaluate an xpath using the built-in safe variable replacement
 *
 * @param xpath
 * @param options options for XPathEvaluator
 * @returns the elements the xpath finds
 * @see https://github.com/goto100/xpath/blob/master/docs/XPathEvaluator.md
 */
function selectXpath(xpath: string, options: {variables?: Record<string, string>; node: Document}): Element[] {
  // xmldom nodes are not assignable to the DOM lib nodes that xpath is typed against
  return xpathParse(xpath).select({
    ...options,
    node: options.node as unknown as globalThis.Node,
  }) as unknown as Element[];
}

/**
 * Parse and evaluate an xpath using the built-in safe variable replacement,
 * then check whether it finds exactly one element
 *
 * @param xpath
 * @param options options for XPathEvaluator
 * @see https://github.com/goto100/xpath/blob/master/docs/XPathEvaluator.md
 */
function isXpathUnique(xpath: string, options: {variables: Record<string, string>; node: Document}): boolean {
  return selectXpath(xpath, options).length === 1;
}
