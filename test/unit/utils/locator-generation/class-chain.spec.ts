import type {Document} from '@xmldom/xmldom';
import {describe, expect, it} from 'vitest';

import {DRIVERS} from '../../../../app/common/renderer/constants/common.js';
import {getOptimalClassChain} from '../../../../app/common/renderer/utils/locator-generation/class-chain.js';
import {xmlToDOM} from '../../../../app/common/renderer/utils/source-parsing.js';

const driverEntries = [
  {
    name: 'XCUITest',
    wrap: (xml: string) => `<XCUIElementTypeApplication>${xml}</XCUIElementTypeApplication>`,
    getCc: (doc: Document, nodeName: string) =>
      getOptimalClassChain(doc, doc.getElementsByTagName(nodeName)[0], DRIVERS.XCUITEST),
    labelOrText: 'label',
    nameOrId: 'name',
    valueOrDesc: 'value',
  },
  {
    name: 'UIAutomator2',
    wrap: (xml: string) => `<hierarchy class="hierarchy">${xml}</hierarchy>`,
    getCc: (doc: Document, nodeName: string) =>
      getOptimalClassChain(doc, doc.getElementsByTagName(nodeName)[0], DRIVERS.UIAUTOMATOR2),
    labelOrText: 'text',
    nameOrId: 'resource-id',
    valueOrDesc: 'content-desc',
  },
  {
    name: 'Mac2',
    wrap: (xml: string) => `<XCUIElementTypeApplication>${xml}</XCUIElementTypeApplication>`,
    getCc: (doc: Document, nodeName: string) =>
      getOptimalClassChain(doc, doc.getElementsByTagName(nodeName)[0], DRIVERS.MAC2),
    labelOrText: 'label',
    nameOrId: 'identifier',
    valueOrDesc: 'value',
  },
];

describe('utils/locator-generation/class-chain.ts', function () {
  describe('#getOptimalClassChain', function () {
    for (const d of driverEntries) {
      describe('using the node and other siblings', function () {
        it(`should use unique class chain attributes if the node has them (${d.name})`, function () {
          const doc = xmlToDOM(
            d.wrap(`<node>
              <child class='child' ${d.labelOrText}='hello'>Hello</child>
              <child class='child' ${d.labelOrText}='world'>World</child>
            </node>`),
          );
          expect(d.getCc(doc, 'child')).toBe(`**/child[\`${d.labelOrText} == "hello"\`]`);
        });

        it(`should match against node class instead of tag for UiAutomator2`, function ({skip}) {
          skip(d.name !== 'UIAutomator2', 'Only relevant for UiAutomator2 driver');
          const doc = xmlToDOM(
            d.wrap(`<node>
              <child class='child-class' text='hello'>Hello</child>
              <child class='child-class' text='world'>World</child>
            </node>`),
          );
          expect(d.getCc(doc, 'child')).toBe(`**/child-class[\`text == "hello"\`]`);
        });

        it(`should prefer individual attributes over combinations if possible (${d.name})`, function () {
          const doc = xmlToDOM(
            d.wrap(`<node>
              <child class='child' ${d.nameOrId}='child' ${d.labelOrText}='hello'>Hello</child>
              <child class='child' ${d.nameOrId}='child' ${d.labelOrText}='world'>World</child>
            </node>`),
          );
          expect(d.getCc(doc, 'child')).toBe(`**/child[\`${d.labelOrText} == "hello"\`]`);
        });

        it(`should combine pairs of attributes if needed (${d.name})`, function () {
          const doc = xmlToDOM(
            d.wrap(`<node>
              <child class='child' ${d.nameOrId}='child' ${d.labelOrText}='hello'>Hello</child>
              <child class='child' ${d.nameOrId}='child2' ${d.labelOrText}='hello'>Hello</child>
              <child class='child' ${d.nameOrId}='child' ${d.labelOrText}='hello2'>Hello</child>
            </node>`),
          );
          expect(d.getCc(doc, 'child')).toBe(`**/child[\`${d.nameOrId} == "child" AND ${d.labelOrText} == "hello"\`]`);
        });

        it(`should combine 3 attributes if needed (${d.name})`, function () {
          const doc = xmlToDOM(
            d.wrap(`<node>
              <child class='child' ${d.nameOrId}='child' ${d.labelOrText}='hello' ${d.valueOrDesc}='world'>Hello</child>
              <child class='child' ${d.nameOrId}='child2' ${d.labelOrText}='hello' ${d.valueOrDesc}='world'>Hello</child>
              <child class='child' ${d.nameOrId}='child' ${d.labelOrText}='hello2' ${d.valueOrDesc}='world'>Hello</child>
              <child class='child' ${d.nameOrId}='child' ${d.labelOrText}='hello' ${d.valueOrDesc}='world2'>Hello</child>
            </node>`),
          );
          expect(d.getCc(doc, 'child')).toBe(
            `**/child[\`${d.nameOrId} == "child" AND ${d.labelOrText} == "hello" AND ${d.valueOrDesc} == "world"\`]`,
          );
        });

        it(`should handle elements whose attributes contain backticks (${d.name})`, function () {
          const doc = xmlToDOM(
            d.wrap(`<node>
              <child class='child' ${d.nameOrId}='TICK\`IS\`\`HERE'></child>
            </node>`),
          );
          expect(d.getCc(doc, 'child')).toBe(`**/child[\`${d.nameOrId} == "TICK\`\`IS\`\`\`\`HERE"\`]`);
        });

        it(`should handle elements whose attributes have trailing backslashes (${d.name})`, function () {
          const doc = xmlToDOM(
            d.wrap(`<node>
              <child class='child' ${d.nameOrId}='Folder\\\\'></child>
            </node>`),
          );
          expect(d.getCc(doc, 'child')).toBe(`**/child[\`${d.nameOrId} == "Folder\\\\\\\\"\`]`);
        });

        it(`should handle elements whose attributes contain double quotes (${d.name})`, function () {
          const doc = xmlToDOM(
            d.wrap(`<node>
              <child class='child' ${d.nameOrId}='Say "hi"'></child>
              <child class='child' ${d.nameOrId}='Say hi'></child>
            </node>`),
          );
          expect(d.getCc(doc, 'child')).toBe(`**/child[\`${d.nameOrId} == "Say \\"hi\\""\`]`);
        });

        it(`should handle combinations of attributes that contain quotes (${d.name})`, function () {
          const doc = xmlToDOM(
            d.wrap(`<node>
              <child class='child' ${d.nameOrId}='Say "hi"' ${d.labelOrText}="it's"></child>
              <child class='child' ${d.nameOrId}='Say "hi"' ${d.labelOrText}='other'></child>
              <child class='child' ${d.nameOrId}='other' ${d.labelOrText}="it's"></child>
            </node>`),
          );
          expect(d.getCc(doc, 'child')).toBe(
            `**/child[\`${d.nameOrId} == "Say \\"hi\\"" AND ${d.labelOrText} == "it's"\`]`,
          );
        });

        it(`should escape each backslash in the attribute value (${d.name})`, function () {
          const doc = xmlToDOM(
            d.wrap(`<node>
              <child class='child' ${d.nameOrId}='C:\\bin\\"x"'></child>
            </node>`),
          );
          expect(d.getCc(doc, 'child')).toBe(`**/child[\`${d.nameOrId} == "C:\\\\bin\\\\\\"x\\""\`]`);
        });
      });

      describe('using the node, siblings and parents', function () {
        it(`should use unique class chain attributes of parent if the node does not have them (${d.name})`, function () {
          const doc = xmlToDOM(
            d.wrap(`<node>
              <child class='child' ${d.nameOrId}='foo'>
                <grandchild class='grandchild'>Hello</grandchild>
                <grandchild class='grandchild'>World</grandchild>
              </child>
            </node>`),
          );
          expect(d.getCc(doc, 'grandchild')).toBe(`**/child[\`${d.nameOrId} == "foo"\`]/grandchild[1]`);
        });

        it(`should prefer node attributes if using its parent still results in identical index (${d.name})`, function () {
          const doc = xmlToDOM(
            d.wrap(`<node>
              <child class='child' ${d.nameOrId}='foo'>
                <grandchild class='grandchild' ${d.nameOrId}='grandchild'>Hello</grandchild>
                <grandchild class='grandchild' ${d.nameOrId}='grandchild'>World</grandchild>
              </child>
            </node>`),
          );
          expect(d.getCc(doc, 'grandchild')).toBe(`**/grandchild[\`${d.nameOrId} == "grandchild"\`][1]`);
        });

        it(`should prefer parent attributes if it results in a smaller index (${d.name})`, function () {
          const doc = xmlToDOM(
            d.wrap(`<node>
              <child class='child' ${d.nameOrId}='foo'>
                <grandchild class='grandchild' ${d.nameOrId}='grandchild'>Hello</grandchild>
              </child>
              <child class='child' ${d.nameOrId}='bar'>
                <grandchild class='grandchild' ${d.nameOrId}='grandchild'>World</grandchild>
              </child>
            </node>`),
          );
          expect(d.getCc(doc, 'grandchild')).toBe(`**/child[\`${d.nameOrId} == "foo"\`]/grandchild`);
        });

        it(`should ignore the root hierarchy element without class for UiAutomator2`, function ({skip}) {
          skip(d.name !== 'UIAutomator2', 'Only relevant for UiAutomator2 driver');
          const doc = xmlToDOM(`<hierarchy>
            <child class='child'>
              <grandchild class='grandchild' ${d.nameOrId}='grandchild'>Hello</grandchild>
            </child>
            <child class='child'>
              <grandchild class='grandchild' ${d.nameOrId}='grandchild'>World</grandchild>
            </child>
          </hierarchy>`);
          expect(d.getCc(doc, 'grandchild')).toBe(`child[1]/grandchild`);
        });

        it(`should build full hierarchy if neither the node nor its ancestors have any unique class chain attributes (${d.name})`, function () {
          const doc = xmlToDOM(
            d.wrap(`<child class='child'>
              <grandchild class='grandchild'>Hello</grandchild>
              <grandchild class='grandchild'>World</grandchild>
            </child>
            <irrelevant-child class='irrelevant-child'></irrelevant-child>
            <child class='child'>
              <grandchild class='grandchild'>Foo</grandchild>
              <grandchild class='grandchild'>Bar</grandchild>
            </child>`),
          );
          expect(d.getCc(doc, 'grandchild')).toBe('child[1]/grandchild[1]');
        });
      });
    }
  });
});
