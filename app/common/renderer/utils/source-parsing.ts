import {DOMParser, MIME_TYPE, XMLSerializer} from '@xmldom/xmldom';
import type {Document, Element, Node} from '@xmldom/xmldom';

import type {EmptySource, SourceNode} from '../types/source.js';

const domParser = new DOMParser();
const xmlSerializer = new XMLSerializer();

export const xmlToDOM = (string: string) => domParser.parseFromString(string, MIME_TYPE.XML_TEXT);
export const domToXML = (dom: Node) => xmlSerializer.serializeToString(dom);

/**
 * Show the newlines of an attribute value as '\n', as the source tree does,
 * so that a copied value can be pasted into code as is
 *
 * @param value attribute value from the source
 * @returns the value as the source tree shows it
 */
export const formatAttrValue = (value: string) => value.replace(/\n/g, '\\n');

/**
 * Get the child nodes of a Node object
 *
 * @param domNode
 * @returns list of element Nodes
 */
export function childNodesOf(domNode: Node | null | undefined): Element[] {
  if (!domNode?.hasChildNodes()) {
    return [];
  }
  return Array.from(domNode.childNodes).filter(
    (childNode): childNode is Element => childNode.nodeType === domNode.ELEMENT_NODE,
  );
}

/**
 * Look up an element in the Document source using the provided path
 *
 * @param path a dot-separated string of indices
 * @param sourceDoc app source in Document format
 * @returns element node, or undefined if the path does not match any element
 */
export function findDOMNodeByPath(path: string, sourceDoc: Document): Element | undefined {
  let selectedElement: Element | undefined = childNodesOf(sourceDoc)[0] || childNodesOf(sourceDoc.documentElement)[0];
  for (const index of path.split('.')) {
    selectedElement = childNodesOf(selectedElement)[Number(index)];
  }
  return selectedElement;
}

/**
 * Look up an element in the JSON source using the provided path
 *
 * @param path a dot-separated string of indices
 * @param sourceJSON app source in JSON format
 * @returns element details in JSON format
 */
export function findJSONElementByPath(path: string, sourceJSON: SourceNode): SourceNode {
  let selectedElement = sourceJSON;
  for (const index of path.split('.')) {
    selectedElement = selectedElement.children[Number(index)];
  }
  return {...selectedElement};
}

/**
 * Translates sourceXML to JSON
 *
 * @param sourceXML
 * @returns source in JSON format, or an empty object if there is no root element
 */
export function xmlToJSON(sourceXML: string): SourceNode | EmptySource {
  const translateRecursively = (domNode: Element, parentPath = '', index: number | null = null): SourceNode => {
    const attributes: Record<string, string> = {};
    for (const attr of Array.from(domNode.attributes)) {
      attributes[attr.name] = formatAttrValue(attr.value);
    }

    // Dot Separated path of indices
    const path = index == null ? '' : `${!parentPath ? '' : parentPath + '.'}${index}`;

    return {
      children: childNodesOf(domNode).map((childNode, childIndex) => translateRecursively(childNode, path, childIndex)),
      tagName: domNode.tagName,
      attributes,
      path,
    };
  };
  const sourceDoc = xmlToDOM(sourceXML);
  // get the first child element node in the doc. some drivers write their xml differently so we
  // first try to find an element as a direct descended of the doc, then look for one in
  // documentElement
  const firstChild = childNodesOf(sourceDoc)[0] || childNodesOf(sourceDoc.documentElement)[0];

  return firstChild ? translateRecursively(firstChild) : {};
}
