import {SERVER_TYPES} from '../../constants/session-builder.js';
import {AstrofarmVendor} from './astrofarm.js';
import type {BaseVendor, SessionBuilderServer} from './base.js';
import {BitbarVendor} from './bitbar.js';
import {BrowserstackVendor} from './browserstack.js';
import {DeviceioVendor} from './deviceio.js';
import {ExperitestVendor} from './experitest.js';
import {FireflinkDeviceFarmVendor} from './fireflinkdevicefarm.js';
import {HeadspinVendor} from './headspin.js';
import {KobitonVendor} from './kobiton.js';
import {LocalVendor} from './local.js';
import {MobitruVendor} from './mobitru.js';
import {MozarkVendor} from './mozark.js';
import {PcloudyVendor} from './pcloudy.js';
import {PerfectoVendor} from './perfecto.js';
import {RabbitQAVendor} from './rabbitqa.js';
import {RemoteVendor} from './remote.js';
import {RemotetestkitVendor} from './remotetestkit.js';
import {RobotActionsVendor} from './robotactions.js';
import {RobotqaVendor} from './robotqa.js';
import {SaucelabsVendor} from './saucelabs.js';
import {TestcribeVendor} from './testcribe.js';
import {TestingbotVendor} from './testingbot.js';
import {TestMuAIVendor} from './testmuai.js';
import {WebmateVendor} from './webmate.js';

type VendorConstructor = new (server: SessionBuilderServer, sessionCaps: Record<string, unknown>) => BaseVendor;

export const VENDOR_MAP: Partial<Record<string, VendorConstructor>> = {
  [SERVER_TYPES.LOCAL]: LocalVendor,
  [SERVER_TYPES.REMOTE]: RemoteVendor,
  [SERVER_TYPES.SAUCE]: SaucelabsVendor,
  [SERVER_TYPES.HEADSPIN]: HeadspinVendor,
  [SERVER_TYPES.PERFECTO]: PerfectoVendor,
  [SERVER_TYPES.BROWSERSTACK]: BrowserstackVendor,
  [SERVER_TYPES.TESTMUAI]: TestMuAIVendor,
  [SERVER_TYPES.BITBAR]: BitbarVendor,
  [SERVER_TYPES.KOBITON]: KobitonVendor,
  [SERVER_TYPES.PCLOUDY]: PcloudyVendor,
  [SERVER_TYPES.TESTINGBOT]: TestingbotVendor,
  [SERVER_TYPES.EXPERITEST]: ExperitestVendor,
  [SERVER_TYPES.ROBOTQA]: RobotqaVendor,
  [SERVER_TYPES.REMOTETESTKIT]: RemotetestkitVendor,
  [SERVER_TYPES.MOBITRU]: MobitruVendor,
  [SERVER_TYPES.DEVICEIO]: DeviceioVendor,
  [SERVER_TYPES.TESTCRIBE]: TestcribeVendor,
  [SERVER_TYPES.WEBMATE]: WebmateVendor,
  [SERVER_TYPES.FIREFLINKDEVICEFARM]: FireflinkDeviceFarmVendor,
  [SERVER_TYPES.RABBITQA]: RabbitQAVendor,
  [SERVER_TYPES.ROBOTACTIONS]: RobotActionsVendor,
  [SERVER_TYPES.ASTROFARM]: AstrofarmVendor,
  [SERVER_TYPES.MOZARK]: MozarkVendor,
};
