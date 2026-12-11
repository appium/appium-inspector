import type {Document} from '@xmldom/xmldom';
import {describe, expect, it} from 'vitest';

import {DRIVERS} from '../../../../app/common/renderer/constants/common.js';
import {
  areAttrAndValueUnique,
  getSimpleSuggestedLocators,
  isTagUnique,
} from '../../../../app/common/renderer/utils/locator-generation/simple.js';
import type {SimpleLocatorElementProps} from '../../../../app/common/renderer/utils/locator-generation/simple.js';
import {xmlToDOM} from '../../../../app/common/renderer/utils/source-parsing.js';

// Not a known driver, so the default strategies are used
const UNKNOWN_DRIVER = 'fake';

// A source containing only the element, so that all of its attributes and tag are unique
function sourceWith({tag = 'node', attributes = {}}: SimpleLocatorElementProps): Document {
  const doc = xmlToDOM(`<${tag}/>`);
  for (const [name, value] of Object.entries(attributes)) {
    doc.documentElement?.setAttribute(name, value);
  }
  return doc;
}

describe('utils/locator-generation/simple.ts', function () {
  describe('#isTagUnique', function () {
    it('should return true if there is exactly one node with this tag', function () {
      expect(isTagUnique('root', xmlToDOM(`<root></root>`))).toBe(true);
    });

    it('should return false if there are zero or multiple nodes with this tag', function () {
      expect(isTagUnique('node', xmlToDOM(`<root></root>`))).toBe(false);
      expect(
        isTagUnique(
          'node',
          xmlToDOM(`<root>
          <node></node>
          <node></node>
        </root>`),
        ),
      ).toBe(false);
    });

    it('should return false if the tag name is empty or absent', function () {
      expect(isTagUnique(null, xmlToDOM(`<root></root>`))).toBe(false);
      expect(isTagUnique('', xmlToDOM(`<root></root>`))).toBe(false);
    });

    it('should apply whitespace normalization', function () {
      // whitespaces inside the XML tag are caught by xmldom as invalid tag name
      expect(isTagUnique('root   ', xmlToDOM(`<root></root>`))).toBe(true);
    });

    // Full tag name specification: https://www.w3.org/TR/REC-xml/#d0e804
    // Note: @xmldom/xmldom does not fully comply with this spec (https://github.com/xmldom/xmldom/issues/252)
    it('should handle valid tag names with special characters', function () {
      expect(isTagUnique('_-.234·', xmlToDOM(`<_-.234·></_-.234·>`))).toBe(true);
    });
  });

  describe('#areAttrAndValueUnique', function () {
    it('should return true if there is exactly one node with this attribute name and value', function () {
      expect(areAttrAndValueUnique('id', 'ID', xmlToDOM(`<node id='ID'></node>`))).toBe(true);
    });

    it('should return false if there are zero or multiple nodes with this attribute name and value', function () {
      expect(areAttrAndValueUnique('id2', 'ID', xmlToDOM(`<node id='ID'></node>`))).toBe(false);
      expect(areAttrAndValueUnique('id', 'ID2', xmlToDOM(`<node id='ID'></node>`))).toBe(false);
      expect(
        areAttrAndValueUnique(
          'id',
          'ID',
          xmlToDOM(`<root>
          <node id='ID'></node>
          <node id='ID'></node>
        </root>`),
        ),
      ).toBe(false);
    });

    it('should return false if the attribute name or value is empty or absent', function () {
      expect(areAttrAndValueUnique('id', null, xmlToDOM(`<node id='ID'></node>`))).toBe(false);
      expect(areAttrAndValueUnique(null, 'ID', xmlToDOM(`<node id='ID'></node>`))).toBe(false);
      expect(areAttrAndValueUnique('', '', xmlToDOM(`<node id='ID'></node>`))).toBe(false);
    });

    it('should only apply whitespace normalization to the attribute name', function () {
      expect(areAttrAndValueUnique(' id   ', 'ID', xmlToDOM(`<node id='ID'></node>`))).toBe(true);
      expect(areAttrAndValueUnique('id', '  ID', xmlToDOM(`<node id='ID  '></node>`))).toBe(false);
    });

    // Attribute name specification is a superset of the tag name spec:
    // https://www.w3.org/TR/REC-xml/#sec-attribute-types
    it('should handle valid attribute names and values with special characters', function () {
      expect(areAttrAndValueUnique('_-.234·', 'ID', xmlToDOM(`<node _-.234·='ID'></node>`))).toBe(true);
      expect(
        areAttrAndValueUnique('id', `!@£$#%^&*(-_=/\\.>°§"`, xmlToDOM(`<node id='!@£$#%^&*(-_=/\\.>°§"'></node>`)),
      ).toBe(true);
      expect(
        areAttrAndValueUnique('id', `!@£$#%^&*(-_=/\\.>°§'`, xmlToDOM(`<node id="!@£$#%^&*(-_=/\\.>°§'"></node>`)),
      ).toBe(true);
    });

    // The source tree shows newlines in attribute values as '\n' (see xmlToJSON)
    it('should match values with newlines in the form the source tree shows them', function () {
      const oneMatchDoc = xmlToDOM(`<root><node name='Line 1&#10;Line 2'/><node name='Line 1'/></root>`);
      expect(areAttrAndValueUnique('name', 'Line 1\\nLine 2', oneMatchDoc)).toBe(true);
      const twoMatchesDoc = xmlToDOM(`<root><node name='Line 1&#10;Line 2'/><node name='Line 1&#10;Line 2'/></root>`);
      expect(areAttrAndValueUnique('name', 'Line 1\\nLine 2', twoMatchesDoc)).toBe(false);
      const backslashDoc = xmlToDOM(`<root><node name='C:\\new'/><node name='C:'/></root>`);
      expect(areAttrAndValueUnique('name', 'C:\\new', backslashDoc)).toBe(true);
    });
  });

  describe('#getSimpleSuggestedLocators', function () {
    describe('native context', function () {
      const getNativeLocators = (elementProps: SimpleLocatorElementProps, automationName = UNKNOWN_DRIVER) =>
        getSimpleSuggestedLocators(elementProps, sourceWith(elementProps), automationName);

      it('should find ID', function () {
        expect(getNativeLocators({attributes: {'resource-id': 'Resource ID'}}).id).toBe('Resource ID');
        expect(getNativeLocators({attributes: {id: 'ID'}}).id).toBe('ID');
        expect(getNativeLocators({attributes: {id: 'ID', 'resource-id': 'Resource ID'}}).id).toBe('Resource ID');
      });

      it('should not find ID if ID is not unique', function () {
        expect(
          getSimpleSuggestedLocators(
            {attributes: {id: 'ID'}},
            xmlToDOM(`<root>
              <node id='ID'></node>
              <node id='ID'></node>
            </root>`),
            UNKNOWN_DRIVER,
          ).id,
        ).toBeUndefined();
      });

      it('should find accessibility id', function () {
        expect(getNativeLocators({attributes: {'content-desc': 'Content Desc'}})['accessibility id']).toBe(
          'Content Desc',
        );
        expect(getNativeLocators({attributes: {name: 'Name'}})['accessibility id']).toBe('Name');
        expect(
          getSimpleSuggestedLocators(
            {attributes: {'content-desc': 'Name'}},
            xmlToDOM(`<root>
              <node content-desc='Name'></node>
            </root>`),
            UNKNOWN_DRIVER,
          )['accessibility id'],
        ).toBe('Name');
        expect(
          getNativeLocators({attributes: {'content-desc': 'Content Desc', name: 'Name'}})['accessibility id'],
        ).toBe('Content Desc');
      });

      it('should find accessibility ID from the driver-specific attribute', function () {
        const a11yIdForDriver = (automationName) =>
          getSimpleSuggestedLocators(
            {
              attributes: {
                AutomationId: 'AutomationId',
                'content-desc': 'ContentDesc',
                identifier: 'Identifier',
                name: 'Name',
              },
            },
            xmlToDOM(`<root>
              <node AutomationId='AutomationId' content-desc='ContentDesc' identifier='Identifier' name='Name'></node>
            </root>`),
            automationName,
          )['accessibility id'];
        expect(a11yIdForDriver(DRIVERS.UIAUTOMATOR2)).toBe('ContentDesc');
        expect(a11yIdForDriver(DRIVERS.XCUITEST)).toBe('Name');
        expect(a11yIdForDriver(DRIVERS.MAC2)).toBe('Identifier');
        expect(a11yIdForDriver(DRIVERS.WINCORE)).toBe('AutomationId');
      });

      it('should not find accessibility ID if accessibility ID is not unique', function () {
        expect(
          getSimpleSuggestedLocators(
            {attributes: {'content-desc': 'Content Desc'}},
            xmlToDOM(`<root>
              <node content-desc='Content Desc'></node>
              <node content-desc='Content Desc'></node>
            </root>`),
            UNKNOWN_DRIVER,
          )['accessibility id'],
        ).toBeUndefined();
      });

      it('should find class name', function () {
        expect(getNativeLocators({attributes: {class: 'The Class'}})['class name']).toBe('The Class');
        expect(getNativeLocators({attributes: {type: 'The Type'}})['class name']).toBe('The Type');
        expect(
          getSimpleSuggestedLocators(
            {attributes: {type: 'The Class'}},
            xmlToDOM(`<root>
            <node type='The Class'></node>
          </root>`),
            UNKNOWN_DRIVER,
          )['class name'],
        ).toBe('The Class');
        expect(getNativeLocators({attributes: {class: 'The Class', type: 'The Type'}})['class name']).toBe('The Type');
      });

      it('should not find class name if class name is not unique', function () {
        expect(
          getSimpleSuggestedLocators(
            {attributes: {class: 'The Class'}},
            xmlToDOM(`<root>
              <node class='The Class'></node>
              <node class='The Class'></node>
            </root>`),
            UNKNOWN_DRIVER,
          )['class name'],
        ).toBeUndefined();
      });

      it('should find Windows UI Automation locators', function () {
        const locators = getNativeLocators(
          {
            attributes: {AutomationId: 'btnSave', Name: 'Save', ClassName: 'Button', RuntimeId: '42.1234.4.5'},
          },
          DRIVERS.WINCORE,
        );
        expect(locators['accessibility id']).toBe('btnSave');
        expect(locators.name).toBe('Save');
        expect(locators['class name']).toBe('Button');
        // RuntimeId changes with every run of the application: never suggested
        expect(locators.id).toBeUndefined();
      });

      it('should not find Windows UI Automation locators that are not unique', function () {
        const locators = getSimpleSuggestedLocators(
          {attributes: {AutomationId: 'btnSave', Name: 'OK', ClassName: 'Button'}},
          xmlToDOM(`<Window>
            <Button AutomationId='btnSave' Name='OK' ClassName='Button'></Button>
            <Button AutomationId='btnCancel' Name='OK' ClassName='Button'></Button>
          </Window>`),
          DRIVERS.WINCORE,
        );
        expect(locators['accessibility id']).toBe('btnSave');
        expect(locators.name).toBeUndefined();
        expect(locators['class name']).toBeUndefined();
      });

      it('should use default strategies for names that are not drivers', function () {
        expect(getNativeLocators({attributes: {id: 'ID'}}, 'toString').id).toBe('ID');
      });

      it('should not use any non-native context locator strategies', function () {
        expect(getNativeLocators({tag: 'tag', attributes: {}})['tag name']).toBeUndefined();
      });
    });

    describe('non-native context', function () {
      const getSimpleWebLocators = (elementProps: SimpleLocatorElementProps, sourceDoc?: Document) =>
        getSimpleSuggestedLocators(elementProps, sourceDoc ?? sourceWith(elementProps), UNKNOWN_DRIVER, false);

      it('should not find tag name if the tag is absent', function () {
        expect(getSimpleWebLocators({attributes: {}})).toEqual({});
      });

      it('should find tag name', function () {
        expect(getSimpleWebLocators({tag: 'tag'})['tag name']).toBe('tag');
      });

      it('should not find tag name if it is not unique', function () {
        expect(
          getSimpleWebLocators(
            {tag: 'node'},
            xmlToDOM(`<root>
              <node></node>
              <node></node>
            </root>`),
          )['tag name'],
        ).toBeUndefined();
      });

      it('should find ID', function () {
        expect(getSimpleWebLocators({attributes: {id: 'ID'}})['css selector']).toBe('#ID');
      });

      it('should not find ID if ID is not unique', function () {
        expect(
          getSimpleWebLocators(
            {attributes: {id: 'ID'}},
            xmlToDOM(`<root>
              <node id='ID'></node>
              <node id='ID'></node>
            </root>`),
          )['css selector'],
        ).toBeUndefined();
      });

      it('should find and escape unique ID with special characters', function () {
        expect(getSimpleWebLocators({attributes: {id: '!@£$#%^&*(-_=/\\.>°§"'}})['css selector']).toBe(
          '#\\!\\@£\\$\\#\\%\\^\\&\\*\\(-_\\=\\/\\\\\\.\\>°§\\"',
        );
      });

      it('should not use any native context locator strategies', function () {
        expect(getSimpleWebLocators({attributes: {'resource-id': 'Resource ID'}}).id).toBeUndefined();
      });
    });
  });
});
