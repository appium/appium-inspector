import type {ComponentType, ReactNode} from 'react';

import AstrofarmLogo from '../../../assets/images/astrofarm_logo.svg';
import BitBarLogo from '../../../assets/images/bitbar_logo.svg';
import BrowserStackLogo from '../../../assets/images/browserstack_logo.svg';
import BrowserStackLogoDark from '../../../assets/images/browserstack_logo_dark.svg';
import DeviceioLogo from '../../../assets/images/deviceio_logo.svg';
import DeviceioLogoDark from '../../../assets/images/deviceio_logo_dark.svg';
import ExperitestLogo from '../../../assets/images/experitest_logo.svg';
import FireflinkDeviceFarmLogo from '../../../assets/images/fireflink_devicefarm_logo.svg';
import FireflinkDeviceFarmLogoDark from '../../../assets/images/fireflink_devicefarm_logo_dark.svg';
import HeadSpinLogo from '../../../assets/images/headspin_logo.svg';
import KobitonLogo from '../../../assets/images/kobiton_logo.svg';
import KobitonLogoDark from '../../../assets/images/kobiton_logo_dark.svg';
import MobitruLogo from '../../../assets/images/mobitru_logo.svg';
import MozarkLogo from '../../../assets/images/mozark_logo.svg';
import MozarkLogoDark from '../../../assets/images/mozark_logo_dark.svg';
import PcloudyLogo from '../../../assets/images/pcloudy_logo.svg';
import PcloudyLogoDark from '../../../assets/images/pcloudy_logo_dark.svg';
import PerfectoLogo from '../../../assets/images/perfecto_logo.svg';
import RabbitQALogo from '../../../assets/images/rabbitqa_logo.svg';
import RabbitQALogoDark from '../../../assets/images/rabbitqa_logo_dark.svg';
import RemoteTestKitLogo from '../../../assets/images/remotetestkit_logo.svg';
import RobotActionsLogo from '../../../assets/images/robotactions_logo.svg';
import RobotActionsLogoDark from '../../../assets/images/robotactions_logo_dark.svg';
import RobotQALogo from '../../../assets/images/robotqa_logo.svg';
import RobotQALogoDark from '../../../assets/images/robotqa_logo_dark.svg';
import SauceLogo from '../../../assets/images/sauce_logo.svg';
import SauceLogoDark from '../../../assets/images/sauce_logo_dark.svg';
import TestcribeLogo from '../../../assets/images/testcribe_logo.svg';
import TestcribeLogoDark from '../../../assets/images/testcribe_logo_dark.svg';
import TestingBotLogo from '../../../assets/images/testingbot_logo.svg';
import TestingBotLogoDark from '../../../assets/images/testingbot_logo_dark.svg';
import TestMuAILogo from '../../../assets/images/testmuai_logo.svg';
import TestMuAILogoDark from '../../../assets/images/testmuai_logo_dark.svg';
import WebmateLogo from '../../../assets/images/webmate_logo.svg';
import WebmateLogoDark from '../../../assets/images/webmate_logo_dark.svg';
import {SERVER_TYPES} from '../../../constants/session-builder.js';
import type {ServerType} from '../../../constants/session-builder.js';
import {useTheme} from '../../../hooks/use-theme.js';
import type {ServerTabProps} from '../../../types/session-builder.js';
import ServerTabAstrofarm from './ServerTabAstroFarm.js';
import ServerTabBitbar from './ServerTabBitbar.js';
import ServerTabBrowserstack from './ServerTabBrowserstack.js';
import ServerTabDeviceio from './ServerTabDeviceio.js';
import ServerTabExperitest from './ServerTabExperitest.js';
import ServerTabFireflinkDeviceFarm from './ServerTabFireflinkDeviceFarm.js';
import ServerTabHeadspin from './ServerTabHeadspin.js';
import ServerTabKobiton from './ServerTabKobiton.js';
import ServerTabMobitru from './ServerTabMobitru.js';
import ServerTabMozark from './ServerTabMozark.js';
import ServerTabPcloudy from './ServerTabPcloudy.js';
import ServerTabPerfecto from './ServerTabPerfecto.js';
import ServerTabRabbitQA from './ServerTabRabbitqa.js';
import ServerTabRemoteTestKit from './ServerTabRemoteTestKit.js';
import ServerTabRobotActions from './ServerTabRobotActions.js';
import ServerTabRobotQA from './ServerTabRobotQA.js';
import ServerTabSauce from './ServerTabSauce.js';
import ServerTabTestcribe from './ServerTabTestcribe.js';
import ServerTabTestingbot from './ServerTabTestingbot.js';
import ServerTabTestMuAI from './ServerTabTestMuAI.js';
import ServerTabWebmate from './ServerTabWebmate.js';

import styles from './ServerDetails.module.css';

interface ProviderDefinition {
  tab: ComponentType<ServerTabProps>;
  logos: {light: string; dark: string | null};
}

interface CloudProvider {
  tabhead: () => ReactNode;
  tab: (props: ServerTabProps) => ReactNode;
  logo: ReactNode;
}

const providers: Partial<Record<ServerType, ProviderDefinition>> = {
  [SERVER_TYPES.SAUCE]: {
    tab: ServerTabSauce,
    logos: {
      light: SauceLogo,
      dark: SauceLogoDark,
    },
  },
  [SERVER_TYPES.HEADSPIN]: {
    tab: ServerTabHeadspin,
    logos: {
      light: HeadSpinLogo,
      dark: null,
    },
  },
  [SERVER_TYPES.BROWSERSTACK]: {
    tab: ServerTabBrowserstack,
    logos: {
      light: BrowserStackLogo,
      dark: BrowserStackLogoDark,
    },
  },
  [SERVER_TYPES.TESTMUAI]: {
    tab: ServerTabTestMuAI,
    logos: {
      light: TestMuAILogo,
      dark: TestMuAILogoDark,
    },
  },
  [SERVER_TYPES.TESTINGBOT]: {
    tab: ServerTabTestingbot,
    logos: {
      light: TestingBotLogo,
      dark: TestingBotLogoDark,
    },
  },
  [SERVER_TYPES.EXPERITEST]: {
    tab: ServerTabExperitest,
    logos: {
      light: ExperitestLogo,
      dark: null,
    },
  },
  [SERVER_TYPES.ROBOTQA]: {
    tab: ServerTabRobotQA,
    logos: {
      light: RobotQALogo,
      dark: RobotQALogoDark,
    },
  },
  [SERVER_TYPES.REMOTETESTKIT]: {
    tab: ServerTabRemoteTestKit,
    logos: {
      light: RemoteTestKitLogo,
      dark: null,
    },
  },
  [SERVER_TYPES.BITBAR]: {
    tab: ServerTabBitbar,
    logos: {
      light: BitBarLogo,
      dark: null,
    },
  },
  [SERVER_TYPES.KOBITON]: {
    tab: ServerTabKobiton,
    logos: {
      light: KobitonLogo,
      dark: KobitonLogoDark,
    },
  },
  [SERVER_TYPES.PERFECTO]: {
    tab: ServerTabPerfecto,
    logos: {
      light: PerfectoLogo,
      dark: null,
    },
  },
  [SERVER_TYPES.PCLOUDY]: {
    tab: ServerTabPcloudy,
    logos: {
      light: PcloudyLogo,
      dark: PcloudyLogoDark,
    },
  },
  [SERVER_TYPES.MOBITRU]: {
    tab: ServerTabMobitru,
    logos: {
      light: MobitruLogo,
      dark: null,
    },
  },
  [SERVER_TYPES.DEVICEIO]: {
    tab: ServerTabDeviceio,
    logos: {
      light: DeviceioLogo,
      dark: DeviceioLogoDark,
    },
  },
  [SERVER_TYPES.TESTCRIBE]: {
    tab: ServerTabTestcribe,
    logos: {
      light: TestcribeLogo,
      dark: TestcribeLogoDark,
    },
  },
  [SERVER_TYPES.WEBMATE]: {
    tab: ServerTabWebmate,
    logos: {
      light: WebmateLogo,
      dark: WebmateLogoDark,
    },
  },
  [SERVER_TYPES.FIREFLINKDEVICEFARM]: {
    tab: ServerTabFireflinkDeviceFarm,
    logos: {
      light: FireflinkDeviceFarmLogo,
      dark: FireflinkDeviceFarmLogoDark,
    },
  },
  [SERVER_TYPES.RABBITQA]: {
    tab: ServerTabRabbitQA,
    logos: {
      light: RabbitQALogo,
      dark: RabbitQALogoDark,
    },
  },
  [SERVER_TYPES.ROBOTACTIONS]: {
    tab: ServerTabRobotActions,
    logos: {
      light: RobotActionsLogo,
      dark: RobotActionsLogoDark,
    },
  },
  [SERVER_TYPES.ASTROFARM]: {
    tab: ServerTabAstrofarm,
    logos: {
      light: AstrofarmLogo,
      dark: null,
    },
  },
  [SERVER_TYPES.MOZARK]: {
    tab: ServerTabMozark,
    logos: {
      light: MozarkLogo,
      dark: MozarkLogoDark,
    },
  },
};

const ProviderLogo = ({serverType}: {serverType: ServerType}) => {
  const {isDarkTheme} = useTheme();
  const logos = providers[serverType]?.logos;

  if (!logos) {
    return null;
  }

  const logo = isDarkTheme && logos.dark ? logos.dark : logos.light;

  return <img src={logo} />;
};

const providerEntries = Object.entries(providers) as [ServerType, ProviderDefinition][];

const CloudProviders = providerEntries.reduce<Partial<Record<ServerType, CloudProvider>>>(
  (acc, [serverType, provider]) => {
    const logo = <ProviderLogo serverType={serverType} />;

    acc[serverType] = {
      tabhead: () => <span className={styles.tabText}>{logo}</span>,
      tab: (props: ServerTabProps) => <provider.tab {...props} />,
      logo,
    };

    return acc;
  },
  {},
);

export default CloudProviders;
