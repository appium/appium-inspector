import {BaseVendor} from './base.js';

export class RobotActionsVendor extends BaseVendor {
  override async configureProperties(): Promise<void> {
    const robotactions = this._server.robotactions;
    const vendorName = 'RobotActions';

    const token = (robotactions.token as string | undefined) || (process.env.ROBOTACTIONS_TOKEN as string | undefined);
    const rawHost = process.env.ROBOTACTIONS_WEBDRIVER_URL || (robotactions.host as string | undefined);
    const trimmedHost = rawHost?.trim();
    this._checkInputPropertyPresence(vendorName, [
      {name: 'Host', val: trimmedHost},
      {name: 'Token', val: token},
    ]);
    const tokenDefined = token as string;
    // Users who paste a full URL (https://acme.example.com), include a port (host:443),
    // or accidentally append a path / trailing slash all end up with just the hostname.
    const host = this._validateUrl(trimmedHost as string, {schemeOptional: true}).hostname;
    const headers = {Authorization: `Bearer ${tokenDefined}`};

    const path = '/';
    const port = 443;
    const https = true;
    this._saveProperties(robotactions, {
      host,
      path,
      port,
      https,
      accessKey: tokenDefined,
      headers,
    });
  }
}
