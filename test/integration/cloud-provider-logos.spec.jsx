import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe, expect, it, vi} from 'vitest';

vi.mock('#local-polyfills', () => ({settings: {has: () => false, get: () => undefined, set: () => {}}}));
vi.mock('../../app/common/renderer/hooks/use-theme.jsx', () => ({useTheme: () => ({isDarkTheme: false})}));

describe('Cloud provider tab logos', () => {
  it('gives every logo-only provider tab an accessible name', async () => {
    const {default: CloudProviders} =
      await import('../../app/common/renderer/components/SessionBuilder/ServerDetails/CloudProviders.jsx');

    const logosWithoutAlt = Object.entries(CloudProviders)
      .filter(([serverType, provider]) => {
        const markup = renderToStaticMarkup(createElement(provider.tabhead));
        return markup.includes('<img') && !markup.includes(`alt="${serverType}"`);
      })
      .map(([serverType]) => serverType);

    expect(logosWithoutAlt).toEqual([]);
  });
});
