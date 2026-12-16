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

import type {Client} from 'webdriver';

import {ELEMENT_CMDS} from '../../constants/webdriver.js';
import type WDSessionDriver from './session-driver.js';

const W3C_ELEMENT_KEY = 'element-6066-11e4-a52e-4f735466cecf';
const JWP_ELEMENT_KEY = 'ELEMENT';

type ElementKey = typeof W3C_ELEMENT_KEY | typeof JWP_ELEMENT_KEY;

/** Element reference as returned by the find element commands, keyed by the W3C or JWP element key */
export type ElementResponse = Partial<Record<ElementKey, string>>;

type ElementCommandName = (typeof ELEMENT_CMDS)[number];

/** Protocol element commands, called without the element ID, which WDSessionElement passes on its own */
type ElementCommands = {
  [K in ElementCommandName]: Client[K] extends (elementId: string, ...args: infer A) => infer R
    ? (...args: A) => R
    : never;
};

// Command methods are added to the prototype at runtime
// oxlint-disable-next-line typescript/no-unsafe-declaration-merging
interface WDSessionElement extends ElementCommands {}

/**
 * Class used as a wrapper for a webdriver element
 * in order to allow calling element-related methods on it directly,
 * instead of needing to use WDSessionDriver
 */
class WDSessionElement {
  readonly elementKey: string;
  readonly elementId: string;
  readonly parent: WDSessionDriver | WDSessionElement;
  readonly session: WDSessionDriver;

  constructor(elementKey: string, findRes: ElementResponse, parent: WDSessionDriver | WDSessionElement) {
    this.elementKey = elementKey;
    this.elementId = findRes[elementKey];
    (this as unknown as Record<string, string>)[elementKey] = this.elementId;
    this.parent = parent;
    this.session = parent instanceof WDSessionElement ? parent.session : parent;
  }

  get executeObj(): ElementResponse {
    return {[this.elementKey]: this.elementId};
  }

  async findElement(using: string, value: string): Promise<WDSessionElement> {
    const res = await this.session.cmd<ElementResponse>('findElementFromElement', this.elementId, using, value);
    return getElementFromResponse(res, this);
  }

  async findElements(using: string, value: string): Promise<WDSessionElement[]> {
    const ress = await this.session.cmd<ElementResponse[]>('findElementsFromElement', this.elementId, using, value);
    return ress.map((res) => getElementFromResponse(res, this));
  }
}

export function getElementFromResponse(
  res: ElementResponse,
  parent: WDSessionDriver | WDSessionElement,
): WDSessionElement {
  const elementKey = res[W3C_ELEMENT_KEY] ? W3C_ELEMENT_KEY : JWP_ELEMENT_KEY;

  if (!res[elementKey]) {
    throw new Error(`Bad findElement response; did not have element key. Response was: ${JSON.stringify(res)}`);
  }

  return new WDSessionElement(elementKey, res, parent);
}

// Walk through all webdriver protocol element methods and add them to WDSessionElement
// (except for edge cases)
for (const cmdName of ELEMENT_CMDS) {
  WDSessionElement.prototype[cmdName] = async function (this: WDSessionElement, ...args: unknown[]) {
    return await this.session.cmd(cmdName, this.elementId, ...args);
  } as never;
}

export type {WDSessionElement};
