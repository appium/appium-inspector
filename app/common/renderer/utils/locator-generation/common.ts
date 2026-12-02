import type {Document, Element} from '@xmldom/xmldom';

import {DRIVERS} from '../../constants/common.js';
import {ALL_STRATEGIES, DRIVER_STRATEGIES} from '../../constants/locator-strategies.js';
import type {LocatorStrategy} from '../../constants/locator-strategies.js';
import type {SuggestedLocators} from '../../types/locator.js';
import type {SourceNode} from '../../types/source.js';
import {isObjectValue} from '../common.js';
import {findDOMNodeByPath, xmlToDOM} from '../source-parsing.js';
import {getOptimalClassChain} from './class-chain.js';
import {getOptimalPredicateString} from './predicate.js';
import {getSimpleSuggestedLocators} from './simple.js';
import {getOptimalUiAutomatorSelector} from './uiautomator.js';
import {getOptimalXPath} from './xpath.js';

/**
 * Get suggested selectors for all locator strategies
 *
 * @param selectedElement element node in JSON format
 * @param sourceXML
 * @param isNative whether native context is active
 * @param automationName
 * @returns tuples consisting of the locator strategy and selector
 */
export function getSuggestedLocators(
  selectedElement: SourceNode,
  sourceXML: string,
  isNative: boolean,
  automationName: string,
): [LocatorStrategy, string][] {
  const simpleLocElementProps = {
    tag: selectedElement.tagName,
    attributes: selectedElement.attributes,
  };
  const sourceDoc = xmlToDOM(sourceXML);
  const simpleLocators = getSimpleSuggestedLocators(simpleLocElementProps, sourceDoc, automationName, isNative);
  const complexLocators = getComplexSuggestedLocators(selectedElement.path, sourceDoc, isNative, automationName);
  return Object.entries({...simpleLocators, ...complexLocators}) as [LocatorStrategy, string][];
}

/**
 * Creates a list of all generatable complex locator strategy names and their generator functions
 *
 * @param path a dot-separated string of indices
 * @param sourceDoc
 * @param domNode
 * @param automationName
 * @returns objects containing a locator strategy and its generator function
 */
const createComplexLocatorGenList = (
  path: string,
  sourceDoc: Document,
  domNode: Element,
  automationName: string,
): {strat: LocatorStrategy; gen: () => string | null}[] => [
  {strat: ALL_STRATEGIES.IOS_CLASS_CHAIN, gen: () => getOptimalClassChain(sourceDoc, domNode, automationName)},
  {strat: ALL_STRATEGIES.IOS_PREDICATE, gen: () => getOptimalPredicateString(sourceDoc, domNode, automationName)},
  {strat: ALL_STRATEGIES.ANDROID_CLASS_CHAIN, gen: () => getOptimalClassChain(sourceDoc, domNode, automationName)},
  {strat: ALL_STRATEGIES.ANDROID_PREDICATE, gen: () => getOptimalPredicateString(sourceDoc, domNode, automationName)},
  {strat: ALL_STRATEGIES.ANDROID_UIAUTOMATOR, gen: () => getOptimalUiAutomatorSelector(sourceDoc, domNode, path)},
  // XPath is excluded since it is always calculated
];

/**
 * Get suggested selectors for complex locator strategies (multiple attributes, axes, etc.)
 *
 * @param path a dot-separated string of indices
 * @param sourceDoc
 * @param isNative whether native context is active
 * @param automationName
 * @returns mapping of strategies to selectors
 */
function getComplexSuggestedLocators(
  path: string,
  sourceDoc: Document,
  isNative: boolean,
  automationName: string,
): SuggestedLocators {
  const complexLocators: Partial<Record<LocatorStrategy, string | null>> = {};
  const domNode = findDOMNodeByPath(path, sourceDoc);
  if (isNative) {
    const driverStrategies = isObjectValue(DRIVERS, automationName) ? DRIVER_STRATEGIES[automationName] : undefined;
    const complexLocatorGenList = createComplexLocatorGenList(path, sourceDoc, domNode, automationName);
    for (const stratPair of complexLocatorGenList) {
      if (driverStrategies && stratPair.strat in driverStrategies) {
        complexLocators[stratPair.strat] = stratPair.gen();
      }
    }
  }
  complexLocators[ALL_STRATEGIES.XPATH] = getOptimalXPath(sourceDoc, domNode);

  // Remove entries for locators where the optimal selector could not be found
  return Object.fromEntries(Object.entries(complexLocators).filter(([, v]) => v != null));
}
