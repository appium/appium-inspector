import {SERVER_TYPES} from '../../constants/session-builder.js';
import {BaseVendor} from './base.js';

const DEFAULT_HOST = 'webdriver.device.io';
const LEGACY_HOST = 'appium.tvlabs.ai';

export class DeviceioVendor extends BaseVendor {
  override async configureProperties(): Promise<void> {
    const deviceio = this._server[SERVER_TYPES.DEVICEIO];
    const vendorName = 'Device.io';

    const apiKey =
      (deviceio.apiKey as string | undefined) ||
      (process.env.DEVICEIO_API_KEY as string | undefined) ||
      (process.env.TVLABS_API_KEY as string | undefined);
    this._checkInputPropertyPresence(vendorName, [{name: 'API Key', val: apiKey}]);
    const apiKeyDefined = apiKey as string;
    const headers = {Authorization: `Bearer ${apiKeyDefined}`};

    const host =
      process.env.DEVICEIO_WEBDRIVER_URL ||
      process.env.TVLABS_WEBDRIVER_URL ||
      (deviceio.host as string | undefined) ||
      DEFAULT_HOST;
    const path = (deviceio.path as string | undefined) || '/';
    const port = (deviceio.port as number | string | undefined) || 4723;
    const https = Boolean(deviceio.ssl) || host === DEFAULT_HOST || host === LEGACY_HOST;
    this._saveProperties(deviceio, {host, path, port, https, accessKey: apiKeyDefined, headers});
  }
}
