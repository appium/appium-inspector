import {BaseVendor} from './base.js';

export class WebmateVendor extends BaseVendor {
  override async configureProperties(): Promise<void> {
    const webmate = this._server.webmate;
    const vendorName = 'webmate';

    const apiKey = (webmate.apiKey as string | undefined) || (process.env.WEBMATE_APIKEY as string | undefined);
    const projectId = (webmate.projectId as string | undefined) || (process.env.WEBMATE_PROJECT as string | undefined);
    this._checkInputPropertyPresence(vendorName, [{name: 'API Key', val: apiKey}]);
    const apiKeyDefined = apiKey as string;

    let host = process.env.WEBMATE_HOST || 'selenium.webmate.io';
    if (webmate.useCustomHost) {
      const customHost = (webmate.seleniumHost as string | undefined)?.trim();
      this._checkInputPropertyPresence(vendorName, [{name: 'Host', val: customHost}]);
      host = this._parseHostname(customHost as string);
    }
    const path = '/wd/hub';
    const port = 443;
    const https = true;
    this._saveProperties(webmate, {
      host,
      path,
      port,
      https,
      accessKey: apiKeyDefined,
    });

    this._updateSessionCap('wm:apikey', apiKeyDefined);
    if (projectId) {
      this._updateSessionCap('wm:project', projectId);
    }
  }

  /** The scheme is optional, as the field asks for a host */
  private _parseHostname(value: string): string {
    // Chromium encodes a space in the host instead of refusing it
    if (/\s/.test(value)) {
      throw this._createInvalidUrlError(value);
    }
    try {
      const {hostname} = new URL(value);
      // It is empty for `host:443`, as URL() takes the host for the scheme
      if (hostname) {
        return hostname;
      }
    } catch {}
    const {hostname, pathname} = this._validateUrl(value.includes(':/') ? value : `https://${value}`, value);
    // The scheme has no colon, as in `https//host`
    if (pathname.startsWith('//')) {
      throw this._createInvalidUrlError(value);
    }
    return hostname;
  }
}
