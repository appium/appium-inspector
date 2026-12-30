import i18n from '../../i18next.js';
import {isPlainObject} from '../../utils/common.js';

export interface VendorProperties {
  host?: string;
  port?: number | string;
  username?: string;
  accessKey?: string;
  https?: boolean;
  path?: string;
  headers?: Record<string, string>;
}

export interface InputProperty {
  name: string;
  val: string | undefined;
}

/** Redux `server` object: keys are server type ids, values are flat field bags */
export type SessionBuilderServer = Record<string, Record<string, unknown>>;

type MutableVendorSlice = Record<string, unknown> & {
  host?: string;
  path?: string;
  port?: number | string;
  ssl?: boolean;
};

export abstract class BaseVendor {
  host?: string;
  port?: number | string;
  path?: string;
  https?: boolean;
  username?: string;
  accessKey?: string;
  headers?: Record<string, string>;

  protected readonly _server: SessionBuilderServer;
  protected readonly _sessionCaps: Record<string, unknown>;

  constructor(server: SessionBuilderServer, sessionCaps: Record<string, unknown>) {
    this._server = server;
    this._sessionCaps = sessionCaps;
  }

  async apply(): Promise<VendorProperties> {
    await this.configureProperties();
    return {
      host: this.host,
      path: this.path,
      port: this.port,
      https: this.https,
      username: this.username,
      accessKey: this.accessKey,
      headers: this.headers,
    };
  }

  protected _checkInputPropertyPresence(vendorName: string, propertyList: InputProperty[]): void {
    const missingProps: string[] = [];
    for (const {name, val} of propertyList) {
      if (!val) {
        missingProps.push(i18n.t(name));
      }
    }
    if (missingProps.length > 0) {
      throw new Error(
        i18n.t('missingVendorProperties', {
          vendorName,
          vendorProps: missingProps.join(', '),
        }),
      );
    }
  }

  /** With `schemeOptional`, a host is enough, and only the hostname of the result is reliable */
  protected _validateUrl(url: string, {schemeOptional = false} = {}): URL {
    let parsedUrl = this._parseUrl(url);
    // `host:443` has no hostname, as URL() takes the host for the scheme.
    // With `https://` in front, a scheme (`https://`, `https;//host`) or a path (`/wd/hub`) would become the host.
    const hasScheme = /^[\w-]+[:/;,.]\//.test(url);
    const isPath = /^\/[^/]/.test(url);
    if (schemeOptional && !parsedUrl?.hostname && !hasScheme && !isPath) {
      parsedUrl = this._parseUrl(`https://${url}`);
    }
    if (!parsedUrl || (schemeOptional && !this._isValidHostname(parsedUrl.hostname, url))) {
      throw new Error(`${i18n.t('Invalid URL:')} ${url}`);
    }
    return parsedUrl;
  }

  protected _saveProperties(vendor: MutableVendorSlice, props: VendorProperties): void {
    const {host, path, port, https, username, accessKey, headers} = props;
    this.host = vendor.host = host;
    this.path = vendor.path = path;
    this.port = vendor.port = port;
    this.https = vendor.ssl = https;
    this.username = username;
    this.accessKey = accessKey;
    this.headers = headers;
  }

  protected _updateSessionCap(name: string, value: unknown, merge = true): void {
    const previousValue = this._sessionCaps[name];
    if (merge && isPlainObject(previousValue) && isPlainObject(value)) {
      this._sessionCaps[name] = {
        ...(previousValue as Record<string, unknown>),
        ...(value as Record<string, unknown>),
      };
    } else {
      this._sessionCaps[name] = value;
    }
  }

  private _parseUrl(url: string): URL | null {
    try {
      return new URL(url);
    } catch {
      return null;
    }
  }

  private _isValidHostname(hostname: string, input: string): boolean {
    // URL() drops tabs and line breaks, and Chromium encodes a space instead of refusing it
    return !!hostname && !hostname.includes('%') && !/[\t\r\n]/.test(input);
  }

  /**
   * ! It is OK for this method to mutate sessionCaps
   */
  abstract configureProperties(): Promise<void>;
}
