import {describe, expect, it} from 'vitest';

import {DRIVERS} from '../../../../app/common/renderer/constants/common.js';
import type {SourceNode} from '../../../../app/common/renderer/types/source.js';
import {getSuggestedLocators} from '../../../../app/common/renderer/utils/locator-generation/common.js';
import {findJSONElementByPath, xmlToJSON} from '../../../../app/common/renderer/utils/source-parsing.js';

describe('utils/locator-generation/common.ts', function () {
  describe('#getSuggestedLocators', function () {
    const source = `<hierarchy><node resource-id="foo" class="android.widget.Button"/></hierarchy>`;
    const element = {tagName: 'node', attributes: {'resource-id': 'foo'}, children: []};

    it('should suggest simple and complex locators for a native element', function () {
      const locators = Object.fromEntries(
        getSuggestedLocators({...element, path: '0'}, source, true, DRIVERS.UIAUTOMATOR2),
      );
      expect(locators.id).toBe('foo');
      expect(locators['-android uiautomator']).toBe('new UiSelector().resourceId("foo")');
      expect(locators.xpath).toBe('//node[@resource-id="foo"]');
    });

    it('should only suggest XPath as a complex locator for non-native context', function () {
      const locators = getSuggestedLocators({...element, path: '0'}, source, false, DRIVERS.UIAUTOMATOR2);
      expect(locators.map(([strategy]) => strategy)).toContain('xpath');
      expect(locators.map(([strategy]) => strategy)).not.toContain('-android uiautomator');
    });

    it('should not throw if the element path does not exist in the source', function () {
      const locators = getSuggestedLocators({...element, path: '5.5'}, source, true, DRIVERS.UIAUTOMATOR2);
      expect(locators.map(([strategy]) => strategy)).not.toContain('xpath');
    });

    it('should suggest an accessibility id whose value has a newline', function () {
      const newlineSource = `<hierarchy><node content-desc="Setting&#10;Tab 2 of 2"/><node content-desc="Setting"/></hierarchy>`;
      const newlineElement = findJSONElementByPath('0', xmlToJSON(newlineSource) as SourceNode);
      const locators = Object.fromEntries(
        getSuggestedLocators(newlineElement, newlineSource, true, DRIVERS.UIAUTOMATOR2),
      );
      // the source tree shows the newline as '\n', and so does the suggested locator
      expect(locators['accessibility id']).toBe('Setting\\nTab 2 of 2');
    });
  });
});
