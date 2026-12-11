/**
 *    Copyright 2024 HeadSpin, Inc.
 *    Modifications copyright OpenJS Foundation and other contributors,
 *    https://openjsf.org/
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import {AppiumProtocol, WebDriverProtocol} from '@wdio/protocols';
import type {AppiumCommands, WebDriverCommands} from '@wdio/protocols';
import type {Client} from 'webdriver';

import {AVOID_CMDS, BROWSER_PROPERTIES} from '../../constants/webdriver.js';
import {getElementFromResponse} from './session-element.js';
import type {ElementResponse, WDSessionElement} from './session-element.js';

type AvoidedCommand = (typeof AVOID_CMDS)[number];
type BrowserProperty = (typeof BROWSER_PROPERTIES)[number];

// Command methods and browser properties are added to the prototype at runtime
// oxlint-disable-next-line typescript/no-unsafe-declaration-merging
interface WDSessionDriver
  extends
    Omit<WebDriverCommands & AppiumCommands, AvoidedCommand>,
    Pick<Client, Extract<BrowserProperty, keyof Client>> {}

/**
 * Class used as a wrapper for the webdriver session client,
 * with separated handling for element-related methods,
 * as they are called on WDSessionElement
 */
class WDSessionDriver {
  readonly client: Client;

  constructor(wdSessionClient: Client) {
    this.client = wdSessionClient;
  }

  static addProperties(keys: readonly BrowserProperty[]): void {
    for (const key of keys) {
      Object.defineProperty(this.prototype, key, {
        get() {
          return this.client[key];
        },
      });
    }
  }

  async cmd<T = unknown>(commandName: string, ...args: unknown[]): Promise<T> {
    if (!(commandName in this.client)) {
      throw new Error(`Command '${commandName}' is not available on this client`);
    }
    const res = await (this.client as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>)[commandName](
      ...args,
    );
    const errRes = res as {error?: string; message?: string} | null | undefined;
    if (errRes?.error) {
      throw new Error(errRes.message ? errRes.message : errRes.error);
    }
    return res as T;
  }

  async findElement(using: string, value: string): Promise<WDSessionElement> {
    const res = await this.cmd<ElementResponse>('findElement', using, value);
    return getElementFromResponse(res, this);
  }

  async findElements(using: string, value: string): Promise<WDSessionElement[]> {
    const ress = await this.cmd<ElementResponse[]>('findElements', using, value);
    return ress.map((res) => getElementFromResponse(res, this));
  }

  // Execute method arguments may have WDSessionElement objects,
  // so first convert them to standard webdriver Element objects
  async executeBase<T>(cmd: string, script: string, args: unknown[]): Promise<T> {
    args = args.map((a) =>
      typeof a === 'object' && a !== null && 'elementKey' in a ? (a as WDSessionElement).executeObj : a,
    );
    return await this.cmd<T>(cmd, script, args);
  }

  async executeScript<T = unknown>(script: string, args: unknown[]): Promise<T> {
    return await this.executeBase<T>('executeScript', script, args);
  }

  async executeAsyncScript<T = unknown>(script: string, args: unknown[]): Promise<T> {
    return await this.executeBase<T>('executeAsyncScript', script, args);
  }
}

// Walk through the webdriver protocol methods and add them to WDSessionDriver
// (except for element methods and edge cases)
for (const proto of [WebDriverProtocol, AppiumProtocol]) {
  for (const [, methods] of Object.entries(proto)) {
    for (const [, cmdData] of Object.entries(methods)) {
      const cmdName = (cmdData as {command: string}).command;

      // if we've explicitly asked not to include the command, skip it
      if ((AVOID_CMDS as readonly string[]).includes(cmdName)) {
        continue;
      }

      (WDSessionDriver.prototype as unknown as Record<string, unknown>)[cmdName] = async function (
        this: WDSessionDriver,
        ...args: unknown[]
      ) {
        return await this.cmd(cmdName, ...args);
      };
    }
  }
}

// Walk through the webdriver browser object properties and add them to WDSessionDriver
WDSessionDriver.addProperties(BROWSER_PROPERTIES);

export default WDSessionDriver;
