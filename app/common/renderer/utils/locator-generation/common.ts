import type {Document, Element} from '@xmldom/xmldom';

import {ALL_STRATEGIES, getDriverStrategies} from '../../constants/locator-strategies.js';
import type {LocatorStrategy} from '../../constants/locator-strategies.js';
import type {SuggestedLocatorList, SuggestedLocators} from '../../types/locator.js';
import type {SourceNode} from '../../types/source.js';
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
): SuggestedLocatorList {
  const simpleLocElementProps = {
    tag: selectedElement.tagName,
    attributes: selectedElement.attributes,
  };
  const sourceDoc = xmlToDOM(sourceXML);
  const simpleLocators = getSimpleSuggestedLocators(simpleLocElementProps, sourceDoc, automationName, isNative);
  const complexLocators = getComplexSuggestedLocators(selectedElement.path, sourceDoc, isNative, automationName);
  return Object.entries({...simpleLocators, ...complexLocators}) as SuggestedLocatorList;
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
  if (!domNode) {
    // The path does not match any element (e.g. a stale selection)
    return {};
  }
  const driverStrategies = getDriverStrategies(automationName);
  if (isNative && driverStrategies) {
    const complexLocatorGenList = createComplexLocatorGenList(path, sourceDoc, domNode, automationName);
    for (const stratPair of complexLocatorGenList) {
      if (stratPair.strat in driverStrategies) {
        complexLocators[stratPair.strat] = stratPair.gen();
      }
    }
  }
  complexLocators[ALL_STRATEGIES.XPATH] = getOptimalXPath(sourceDoc, domNode);

  // Remove entries for locators where the optimal selector could not be found
  return Object.fromEntries(Object.entries(complexLocators).filter(([, v]) => v != null));
}
