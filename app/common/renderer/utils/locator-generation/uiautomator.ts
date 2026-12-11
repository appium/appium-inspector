import type {Document, Element, Node} from '@xmldom/xmldom';

import {isEmpty} from '../common.js';
import {childNodesOf, domToXML, findDOMNodeByPath, xmlToDOM} from '../source-parsing.js';
import {LocatorGeneratorBase} from './base.js';

/**
 * Generator for Android UiAutomator locators
 */
class UiAutomatorGenerator extends LocatorGeneratorBase {
  // Map of element attributes to their UiAutomator syntax, ordered by (likely) decreasing uniqueness
  private static readonly CHECKED_ATTRIBUTES: [attr: string, uiSelectorMethod: string][] = [
    ['resource-id', 'resourceId'],
    ['text', 'text'],
    ['content-desc', 'description'],
    ['class', 'className'],
  ];

  private readonly path: string;

  /**
   * @param doc the document containing the DOM
   * @param domNode the DOM node to generate locators for
   * @param path a dot-separated string of indices
   */
  constructor(doc: Document, domNode: Element, path: string) {
    super(doc, domNode);
    this.path = path;
  }

  /**
   * Get an optimal UiAutomator selector for a Node
   * Only works for elements inside the last direct child of the hierarchy (xpath: /hierarchy/*[last()] )
   */
  generate(): string | null {
    try {
      // If this isn't an element, return empty string
      if (!this.isValidElementNode()) {
        return '';
      }

      // Check if element is in the last hierarchy child
      if (!this.isInLastHierarchyChild()) {
        return null;
      }

      // Create a new document scope with only the last hierarchy child
      const {newDoc, newDomNode} = this.createLastHierarchyChildScope();
      if (!newDomNode) {
        return null;
      }

      // Try to find a unique UiAutomator selector
      return this.tryFindUniqueSelector(newDoc, newDomNode) ?? null;
    } catch (error) {
      this.logLocatorError('uiautomator selector', error);
      return null;
    }
  }

  /**
   * Get the hierarchy children from the document
   *
   * @returns hierarchy children
   */
  private getHierarchyChildren(): Element[] {
    const docChildren = childNodesOf(this.doc);
    if (isEmpty(docChildren)) {
      return [];
    }
    return childNodesOf(docChildren[0]);
  }

  /**
   * Check if the element is in the last hierarchy child
   *
   * @returns true if element is in the last hierarchy child
   */
  private isInLastHierarchyChild(): boolean {
    const hierarchyChildren = this.getHierarchyChildren();
    if (isEmpty(hierarchyChildren)) {
      return false;
    }

    const lastHierarchyChildIndex = (hierarchyChildren.length - 1).toString();
    const pathArray = this.path.split('.');
    const requestedHierarchyChildIndex = pathArray[0];

    return requestedHierarchyChildIndex === lastHierarchyChildIndex;
  }

  /**
   * Create a new document scope containing only the last hierarchy child
   *
   * @returns new document and node in the new scope
   */
  private createLastHierarchyChildScope(): {newDoc: Document; newDomNode?: Element} {
    const hierarchyChildren = this.getHierarchyChildren();
    const lastHierarchyChild = hierarchyChildren[hierarchyChildren.length - 1];

    // Convert the last hierarchy child to XML and wrap it in a dummy tag to create a Document
    const newXml = domToXML(lastHierarchyChild);
    const newDoc = xmlToDOM(`<dummy>${newXml}</dummy>`);

    // Modify the path to start from index 0 in the new scope
    const pathArray = this.path.split('.');
    pathArray[0] = '0';
    const newPath = pathArray.join('.');

    // Find the node in the new document scope
    const newDomNode = findDOMNodeByPath(newPath, newDoc);

    return {newDoc, newDomNode};
  }

  /**
   * Build a UiAutomator selector from an attribute.
   * The server ends the string at the first double quote that does not follow a backslash,
   * and turns each backslash-quote pair back into a quote, so double quotes are escaped this way.
   *
   * @param attrTranslation the UiAutomator method name
   * @param attrValue the attribute value
   * @returns the UiAutomator selector
   */
  private buildUiSelector(attrTranslation: string, attrValue: string): string {
    return `new UiSelector().${attrTranslation}("${attrValue.replaceAll('"', '\\"')}")`;
  }

  /**
   * Build a UiAutomator selector with instance index
   *
   * @param uiSelector the base UiAutomator selector
   * @param index the instance index
   * @returns the UiAutomator selector with instance
   */
  private buildUiSelectorWithInstance(uiSelector: string, index: number): string {
    return `${uiSelector}.instance(${index})`;
  }

  /**
   * Build an XPath to check uniqueness of an attribute in the new document scope.
   * UiSelector attribute methods match elements of any class, so the XPath must not
   * be limited to the tag name of the node.
   *
   * @param attrName the attribute name
   * @param attrValue the attribute value
   * @returns the XPath expression
   */
  private buildUniquenessXPath(attrName: string, attrValue: string): string {
    return `//*[@${attrName}=${this.toXPathLiteral(attrValue)}]`;
  }

  /**
   * Try to find a unique UiAutomator selector based on attributes
   *
   * @param doc the document scope to search in
   * @param domNode the DOM node in the new scope
   * @returns the most unique selector found, or undefined
   */
  private tryFindUniqueSelector(doc: Document, domNode: Element): string | undefined {
    let mostUniqueSelector: string | undefined;
    let othersWithAttrMinCount: number | undefined;

    for (const [attrName, attrTranslation] of UiAutomatorGenerator.CHECKED_ATTRIBUTES) {
      const attrValue = domNode.getAttribute(attrName);
      // The closing quote would follow a backslash, so the server would not end the string there
      if (!attrValue || attrValue.endsWith('\\')) {
        continue;
      }

      const xpath = this.buildUniquenessXPath(attrName, attrValue);
      const uiSelector = this.buildUiSelector(attrTranslation, attrValue);

      // If the XPath does not parse, move to the next attribute
      let othersWithAttr: Node[];
      try {
        othersWithAttr = this.selectNodes(xpath, doc);
      } catch {
        continue;
      }

      // If the attribute is unique, return it immediately
      if (othersWithAttr.length === 1) {
        return uiSelector;
      }

      // Keep track of the selector with the least matches
      if (!othersWithAttrMinCount || othersWithAttr.length < othersWithAttrMinCount) {
        othersWithAttrMinCount = othersWithAttr.length;
        const index = othersWithAttr.indexOf(domNode);
        mostUniqueSelector = this.buildUiSelectorWithInstance(uiSelector, index);
      }
    }

    return mostUniqueSelector;
  }
}

/**
 * Get an optimal UiAutomator selector for a Node
 * Only works for elements inside the last direct child of the hierarchy (xpath: /hierarchy/*[last()] )
 *
 * @param doc
 * @param domNode
 * @param path a dot-separated string of indices
 */
export function getOptimalUiAutomatorSelector(doc: Document, domNode: Element, path: string): string | null {
  return new UiAutomatorGenerator(doc, domNode, path).generate();
}
