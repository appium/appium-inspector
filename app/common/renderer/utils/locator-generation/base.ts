import type {Document, Element, Node} from '@xmldom/xmldom';
import {select as xpathSelect} from 'xpath';

import {log} from '../logger.js';

/**
 * Base class for locator generators providing shared utilities
 */
export class LocatorGeneratorBase {
  protected readonly doc: Document;
  protected readonly domNode: Element;
  protected readonly contextNode: Node | null;
  protected readonly nodeAxis: '/' | '//';

  /**
   * @param doc the document containing the DOM
   * @param domNode the DOM node to generate locators for
   * @param contextNode optional context node to scope locator evaluation
   */
  constructor(doc: Document, domNode: Element, contextNode: Node | null = null) {
    this.doc = doc;
    this.domNode = domNode;
    this.contextNode = contextNode;
    // We only use contextNode as the direct parent of domNode, so all axes will be '/'
    this.nodeAxis = this.contextNode ? '/' : '//';
  }

  /**
   * Evaluate an xpath that is expected to select nodes
   *
   * @param xpath
   * @param node the node to evaluate the xpath against
   * @returns the selected nodes (empty if the xpath selects anything else), or throws if the xpath does not parse
   */
  protected selectNodes(xpath: string, node: Node): Node[] {
    // xmldom nodes are not assignable to the DOM lib nodes that xpath is typed against
    const result = xpathSelect(xpath, node as unknown as globalThis.Node);
    return Array.isArray(result) ? (result as unknown as Node[]) : [];
  }

  /**
   * Determine the uniqueness of an xpath query, which are used in all locator strategies:
   * return 0 if the xpath is unique,
   * a positive integer index if the xpath is not unique,
   * or undefined if the xpath does not match the target node
   *
   * @param xpath
   * @returns the xpath index in the set of other similar nodes,
   * or undefined if the xpath is invalid or does not match the target node
   */
  protected determineXpathUniqueness(xpath: string): number | undefined {
    let othersWithAttr: Node[];
    // Searches under a context node must start with '.', but we won't need it when assembling the full xpath
    const contextedXpath = this.contextNode ? '.' + xpath : xpath;

    // If the XPath does not parse, move to the next unique attribute
    try {
      othersWithAttr = this.selectNodes(contextedXpath, this.contextNode || this.doc);
    } catch {
      return undefined;
    }

    if (othersWithAttr.length === 0 || !othersWithAttr.includes(this.domNode)) {
      // Should never happen
      return undefined;
    }

    // Not a unique node - return the xpath (1-based) index of the node in the returned set
    if (othersWithAttr.length > 1) {
      return othersWithAttr.indexOf(this.domNode) + 1;
    }
    // Unique node
    return 0;
  }

  /**
   * Get sibling nodes with the same property
   *
   * @param targetNode the node to find siblings for
   * @param comparatorFn function for comparing targetNode to its siblings
   * @returns sibling nodes with the same property
   */
  protected getSiblingsWithSameProperty(targetNode: Node, comparatorFn: (sibling: Element) => boolean): Element[] {
    if (!targetNode.parentNode) {
      return [];
    }
    return Array.from(targetNode.parentNode.childNodes).filter(
      (sibling): sibling is Element => this.isValidElementNode(sibling) && comparatorFn(sibling),
    );
  }

  /**
   * Get sibling nodes with the same tag name
   *
   * @param targetNode the node to find siblings for, defaults to the main DOM node if not provided
   * @returns sibling nodes with the same tag name
   */
  protected getSiblingsWithSameTag(targetNode: Element = this.domNode): Element[] {
    return this.getSiblingsWithSameProperty(targetNode, (sibling) => sibling.tagName === targetNode.tagName);
  }

  /**
   * Check if a node is a valid element node
   *
   * @param targetNode the node to check, defaults to the main DOM node if not provided
   * @returns true if the node is a valid element
   */
  protected isValidElementNode(targetNode: Node | null | undefined = this.domNode): targetNode is Element {
    // nodeType 1 is ELEMENT_NODE
    return targetNode?.nodeType === 1 && Boolean((targetNode as Element).tagName);
  }

  /**
   * Recursively pick all combinations of 'pickCount' items from 'attrNames'
   * Used when assembling a selector from a combination of node properties
   *
   * @param attrNames list of attributes to pick from
   * @param pickCount number of attributes to pick
   * @param prefix attributes combined so far (tracker for recursive calls)
   * @returns all possible 'pickCount'-sized arrays
   */
  protected choose(attrNames: string[], pickCount: number, prefix: string[] = []): string[][] {
    if (pickCount === 0) {
      return [prefix];
    }
    return attrNames.flatMap((v, i) => this.choose(attrNames.slice(i + 1), pickCount - 1, [...prefix, v]));
  }

  /**
   * Escapes a value for a string literal of a predicate string
   * A backslash starts an escape sequence, so each backslash and double quote is escaped with a backslash
   * Used for both predicate string and class chain generation
   *
   * @param attrValue the attribute value
   * @returns escaped value
   */
  protected escapePredicateStringValue(attrValue: string): string {
    return attrValue.replace(/[\\"]/g, '\\$&');
  }

  /**
   * Builds an XPath string literal for an attribute value
   * XPath 1.0 has no escape sequences, so a value with double quotes is put in single quotes,
   * and a value with both kinds of quotes is built with concat()
   *
   * @param attrValue the attribute value
   * @returns XPath string literal
   */
  protected toXPathLiteral(attrValue: string): string {
    if (!attrValue.includes('"')) {
      return `"${attrValue}"`;
    }
    if (!attrValue.includes("'")) {
      return `'${attrValue}'`;
    }
    const literalParts: string[] = [];
    attrValue.split('"').forEach((part, index) => {
      if (index > 0) {
        literalParts.push(`'"'`);
      }
      if (part) {
        literalParts.push(`"${part}"`);
      }
    });
    return `concat(${literalParts.join(', ')})`;
  }

  /**
   * Log an error when a locator strategy fails
   *
   * @param strategy the locator strategy name
   * @param error the error that occurred
   */
  protected logLocatorError(strategy: string, error: unknown): void {
    log.error(`The most optimal ${strategy} could not be determined because an error was thrown: '${String(error)}'`);
  }
}
