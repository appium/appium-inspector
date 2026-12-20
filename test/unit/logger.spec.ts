import {afterEach, describe, expect, it, vi} from 'vitest';

import {log} from '../../app/common/renderer/utils/logger.js';

describe('logger', function () {
  afterEach(function () {
    vi.restoreAllMocks();
  });

  it('should log debug messages to the console', function () {
    const debugSpy = vi.spyOn(console, 'debug').mockImplementation(() => {});
    log.debug('message', 1);
    expect(debugSpy).toHaveBeenCalledWith('message', 1);
  });
});
