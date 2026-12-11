import type {Document} from '@xmldom/xmldom';
import {describe, expect, it} from 'vitest';

import {DRIVERS} from '../../../../app/common/renderer/constants/common.js';
import {getOptimalPredicateString} from '../../../../app/common/renderer/utils/locator-generation/predicate.js';
import {xmlToDOM} from '../../../../app/common/renderer/utils/source-parsing.js';

const driverEntries = [
  {
    name: 'XCUITest',
    getPredicate: (doc: Document, nodeName: string) =>
      getOptimalPredicateString(doc, doc.getElementsByTagName(nodeName)[0], DRIVERS.XCUITEST),
    labelOrText: 'label',
    nameOrId: 'name',
    valueOrDesc: 'value',
  },
  {
    name: 'UIAutomator2',
    getPredicate: (doc: Document, nodeName: string) =>
      getOptimalPredicateString(doc, doc.getElementsByTagName(nodeName)[0], DRIVERS.UIAUTOMATOR2),
    labelOrText: 'text',
    nameOrId: 'resource-id',
    valueOrDesc: 'content-desc',
  },
  {
    name: 'Mac2',
    getPredicate: (doc: Document, nodeName: string) =>
      getOptimalPredicateString(doc, doc.getElementsByTagName(nodeName)[0], DRIVERS.MAC2),
    labelOrText: 'label',
    nameOrId: 'identifier',
    valueOrDesc: 'value',
  },
];

describe('utils/locator-generation/predicate.ts', function () {
  describe('#getOptimalPredicateString', function () {
    for (const d of driverEntries) {
      it(`should exist if the node has unique predicate string attributes (${d.name})`, function () {
        const doc = xmlToDOM(`<xml>
          <child-node ${d.labelOrText}='hello'>Hello</child-node>
          <child-node ${d.labelOrText}='world'>World</child-node>
        </xml>`);
        expect(d.getPredicate(doc, 'child-node')).toBe(`${d.labelOrText} == "hello"`);
      });

      it(`should not exist if the node does not have unique predicate string attributes (${d.name})`, function () {
        const doc = xmlToDOM(`<root>
          <child>
            <grandchild ${d.labelOrText}='hello'>Hello</grandchild>
            <grandchild ${d.labelOrText}='hello'>Hello</grandchild>
          </child>
        </root>`);
        expect(d.getPredicate(doc, 'grandchild')).toBeNull();
      });

      it(`should not exist if the node does not have any predicate string attributes (${d.name})`, function () {
        const doc = xmlToDOM(`<root>
          <child>
            <grandchild>Hello</grandchild>
            <grandchild>World</grandchild>
          </child>
        </root>`);
        expect(d.getPredicate(doc, 'grandchild')).toBeNull();
      });

      it(`should prefer individual attributes over combinations if possible (${d.name})`, function () {
        const doc = xmlToDOM(`<xml>
          <child-node ${d.nameOrId}='child' ${d.labelOrText}='hello'>Hello</child-node>
          <child-node ${d.nameOrId}='child' ${d.labelOrText}='world'>World</child-node>
        </xml>`);
        expect(d.getPredicate(doc, 'child-node')).toBe(`${d.labelOrText} == "hello"`);
      });

      it(`should combine pairs of attributes if needed (${d.name})`, function () {
        const doc = xmlToDOM(`<xml>
          <child ${d.nameOrId}='child' ${d.labelOrText}='hello'>Hello</child>
          <child ${d.nameOrId}='child2' ${d.labelOrText}='hello'>Hello</child>
          <child ${d.nameOrId}='child' ${d.labelOrText}='hello2'>Hello</child>
        </xml>`);
        expect(d.getPredicate(doc, 'child')).toBe(`${d.nameOrId} == "child" AND ${d.labelOrText} == "hello"`);
      });

      it(`should combine 3 attributes if needed (${d.name})`, function () {
        const doc = xmlToDOM(`<xml>
          <child ${d.nameOrId}='child' ${d.labelOrText}='hello' ${d.valueOrDesc}='world'>Hello</child>
          <child ${d.nameOrId}='child2' ${d.labelOrText}='hello' ${d.valueOrDesc}='world'>Hello</child>
          <child ${d.nameOrId}='child' ${d.labelOrText}='hello2' ${d.valueOrDesc}='world'>Hello</child>
          <child ${d.nameOrId}='child' ${d.labelOrText}='hello' ${d.valueOrDesc}='world2'>Hello</child>
        </xml>`);
        expect(d.getPredicate(doc, 'child')).toBe(
          `${d.nameOrId} == "child" AND ${d.labelOrText} == "hello" AND ${d.valueOrDesc} == "world"`,
        );
      });

      it(`should handle elements whose attributes have trailing backslashes (${d.name})`, function () {
        const doc = xmlToDOM(`<xml>
          <child class='child' ${d.nameOrId}='Folder\\\\'></child>
        </xml>`);
        expect(d.getPredicate(doc, 'child')).toBe(`${d.nameOrId} == "Folder\\\\\\\\"`);
      });

      it(`should handle elements whose attributes contain double quotes (${d.name})`, function () {
        const doc = xmlToDOM(`<xml>
          <child class='child' ${d.nameOrId}='Say "hi"'></child>
          <child class='child' ${d.nameOrId}='Say hi'></child>
        </xml>`);
        expect(d.getPredicate(doc, 'child')).toBe(`${d.nameOrId} == "Say \\"hi\\""`);
      });

      it(`should handle combinations of attributes that contain quotes (${d.name})`, function () {
        const doc = xmlToDOM(`<xml>
          <child ${d.nameOrId}='Say "hi"' ${d.labelOrText}="it's"></child>
          <child ${d.nameOrId}='Say "hi"' ${d.labelOrText}='other'></child>
          <child ${d.nameOrId}='other' ${d.labelOrText}="it's"></child>
        </xml>`);
        expect(d.getPredicate(doc, 'child')).toBe(`${d.nameOrId} == "Say \\"hi\\"" AND ${d.labelOrText} == "it's"`);
      });

      it(`should escape each backslash in the attribute value (${d.name})`, function () {
        const doc = xmlToDOM(`<xml>
          <child class='child' ${d.nameOrId}='C:\\bin\\"x"'></child>
        </xml>`);
        expect(d.getPredicate(doc, 'child')).toBe(`${d.nameOrId} == "C:\\\\bin\\\\\\"x\\""`);
      });
    }
  });
});
