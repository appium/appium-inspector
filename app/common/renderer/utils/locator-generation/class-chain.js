import {DRIVERS} from '../../constants/common.js';
import {isEmpty} from '../common.js';
import {LocatorGeneratorBase} from './base.js';

/**
 * Generator for XCUITest & UiAutomator2 Class Chain locators
 * @private
 */
class ClassChainGenerator extends LocatorGeneratorBase {
  /**
   * @param {Document} doc - the document containing the DOM
   * @param {Node} domNode - the DOM node to generate locators for
   * @param {string} automationName - name of the driver using this strategy
   */
  constructor(doc, domNode, automationName) {
    super(doc, domNode, null);
    this._driver = automationName;
    this._isUiA2 = automationName === DRIVERS.UIAUTOMATOR2;
    this._nodeClass = (this._isUiA2 ? this._domNode.getAttribute('class') : this._domNode.tagName) || '*';
  }

  /**
   * Get an optimal class chain for a Node
   *
   * @returns {string|null}
   */
  generate() {
    try {
      // Phase 0: If this isn't an element, return null
      if (!this._isValidElementNode()) {
        return null;
      }

      // Phase 1: If this is a root node, return null
      if (this._isRootNode()) {
        return null;
      }

      // Phase 1.5: Set up variables for tracking the best result so far
      let bestClassChain;
      let bestIndex = Number.MAX_SAFE_INTEGER;

      // Phase 2: Check individual attributes
      const {singleAttrClassChain, singleAttrIndex, attrsWithValue} = this._findBestSingleAttributeClassChain();
      if (singleAttrClassChain && singleAttrIndex >= 0) {
        if (singleAttrIndex === 0) {
          return singleAttrClassChain;
        }
        bestClassChain = singleAttrClassChain;
        bestIndex = singleAttrIndex;
      }

      // Phase 3: Check combinations of attributes (if any are possible)
      const {multiAttrClassChain, multiAttrIndex} = this._findBestMultiAttributeClassChain(attrsWithValue);
      if (multiAttrClassChain && multiAttrIndex >= 0) {
        if (multiAttrIndex === 0) {
          return multiAttrClassChain;
        } else if (multiAttrIndex < bestIndex) {
          bestClassChain = multiAttrClassChain;
          bestIndex = multiAttrIndex;
        }
      }

      // Phase 4: Build hierarchical class chain based on DOM position
      const {hierarchicalClassChain, hierarchicalIndex} = this._buildHierarchicalClassChain();
      if (hierarchicalIndex === 0) {
        return hierarchicalClassChain;
      } else if (hierarchicalIndex < bestIndex) {
        bestClassChain = hierarchicalClassChain;
        bestIndex = hierarchicalIndex;
      }

      // Phase 5: Return the best tracked result (index is guaranteed to be above 0)
      return `${bestClassChain}[${bestIndex}]`;
    } catch (error) {
      this._logLocatorError('class chain', error);
      return null;
    }
  }

  /**
   * Select the element attributes to use for building the selector, based on the driver.
   */
  get _checkedAttributes() {
    return this._isUiA2 ? ['resource-id', 'text', 'content-desc'] : ['name', 'label', 'value'];
  }

  /**
   * Check if the node is a root node
   *
   * @returns {boolean} true if the node is root
   */
  _isRootNode() {
    const rootNodeTag = this._isUiA2 ? 'hierarchy' : 'XCUIElementTypeApplication';
    return this._domNode.tagName === rootNodeTag;
  }

  /**
   * Build an XPath expression from the given attributes
   * UiAutomator2 requires the class attribute instead of tag due to class chain matching rules
   *
   * @param {Array<Array<string>>} attrsList - array of tuples with attribute names and values
   * @returns {string} the XPath expression
   */
  _buildXPathFromAttributes(attrsList) {
    const concatenatedAttrs = attrsList.map((attr) => `@${attr[0]}="${attr[1]}"`).join(' and ');
    return this._isUiA2
      ? `//*[@class="${this._nodeClass}" and ${concatenatedAttrs}]`
      : `//${this._nodeClass}[${concatenatedAttrs}]`;
  }

  /**
   * Escape the value of a class chain attribute by doubling any backticks and trailing backslashes
   *
   * @param {string} attrValue - the attribute value
   * @returns {string} escaped value
   */
  _escapeClassChainAttributeValue(attrValue) {
    return this._escapePredicateAttributeValue(attrValue.replace(/`/g, '``'));
  }

  /**
   * Build a class chain expression from the given attributes
   *
   * @param {Array<Array<string>>} attrsList - array of tuples with attribute names and values
   * @returns {string} the class chain expression
   */
  _buildClassChainFromAttributes(attrsList) {
    const convertedAttrs = attrsList.map((attr) => `${attr[0]} == "${this._escapeClassChainAttributeValue(attr[1])}"`);
    return `**/${this._nodeClass}[\`${convertedAttrs.join(' AND ')}\`]`;
  }

  /**
   * Calculate the optimal class chain string based on any individual checked attribute,
   * while also recording attributes that have values (for use in phase 3, if needed)
   *
   * @returns {{singleAttrClassChain?: string, singleAttrIndex?: number, attrsWithValue?: Record<string, string>}} best class chain and its index, and/or
   * map of attributes to their non-empty values
   */
  _findBestSingleAttributeClassChain() {
    const attrsWithValue = {};
    let bestSingleAttrClassChain;
    let bestSingleAttrIndex;

    for (const attrName of this._checkedAttributes) {
      const attrValue = this._domNode.getAttribute(attrName);
      if (isEmpty(attrValue)) {
        continue;
      }
      const nodeIndex = this._determineXpathUniqueness(this._buildXPathFromAttributes([[attrName, attrValue]]));
      if (nodeIndex === undefined) {
        continue;
      }
      // At this point the attribute is confirmed to have a value, and can be found using XPath - store it
      attrsWithValue[attrName] = attrValue;
      const nodeClassChain = this._buildClassChainFromAttributes([[attrName, attrValue]]);
      if (nodeIndex === 0) {
        // Optimal class chain found - return it without the recorded attributes
        return {singleAttrClassChain: nodeClassChain, singleAttrIndex: nodeIndex};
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
   * @param {Record<string, string>} attrsWithValue map of checked attributes to their non-null values
   * @returns {{multiAttrClassChain?: string, multiAttrIndex?: number}} best class chain and its index, or empty object
   */
  _findBestMultiAttributeClassChain(attrsWithValue) {
    let bestMultiAttrClassChain;
    let bestMultiAttrIndex;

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
      const attrCombinations = this._choose(attrNames, tupleSize);
      // Iterate through all combinations
      for (const combination of attrCombinations) {
        const attrEntries = combination.map((attr) => [attr, attrsWithValue[attr]]);
        const nodeIndex = this._determineXpathUniqueness(this._buildXPathFromAttributes(attrEntries));
        if (nodeIndex === undefined) {
          continue;
        }
        const nodeClassChain = this._buildClassChainFromAttributes(attrEntries);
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
   * @returns {{hierarchicalClassChain: string, hierarchicalIndex: number}} best class chain and its index
   */
  _buildHierarchicalClassChain() {
    let hierarchicalClassChain = this._nodeClass;
    let hierarchicalIndex = 0;

    // Add index if there are multiple siblings with the same tag
    const siblings = this._isUiA2 ? this._getSiblingsWithSameClass() : this._getSiblingsWithSameTag();
    if (siblings.length > 1) {
      hierarchicalIndex = siblings.indexOf(this._domNode) + 1;
    }

    // Recursively build parent path and prepend it
    const parentStep = new ClassChainGenerator(this._doc, this._domNode.parentNode, this._driver).generate();
    if (parentStep === null) {
      // parent is a root node or not a valid element - return existing chain without delimiting slash
      return {hierarchicalClassChain, hierarchicalIndex};
    }
    return {hierarchicalClassChain: parentStep + '/' + hierarchicalClassChain, hierarchicalIndex};
  }

  /**
   * Get sibling nodes with the same class name (UiAutomator2 specific)
   *
   * @param {Node} targetNode - the node to find siblings for, defaults to the main DOM node if not provided
   * @returns {Node[]} array of sibling nodes with the same class name
   */
  _getSiblingsWithSameClass(targetNode = this._domNode) {
    const comparatorFn = (childNode) =>
      childNode.nodeType === 1 && childNode.getAttribute('class') === targetNode.getAttribute('class');
    return this._getSiblingsWithSameProperty(targetNode, comparatorFn);
  }
}

/**
 * Get an optimal class chain for a Node
 *
 * @param {Document} doc
 * @param {Node} domNode
 * @param {string} automationName
 * @returns {string|null}
 */
export function getOptimalClassChain(doc, domNode, automationName) {
  return new ClassChainGenerator(doc, domNode, automationName).generate();
}
