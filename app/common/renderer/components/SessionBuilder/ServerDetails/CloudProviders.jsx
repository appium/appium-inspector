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
import {useTheme} from '../../../hooks/use-theme.jsx';
import ServerTabAstrofarm from './ServerTabAstroFarm.jsx';
import ServerTabBitbar from './ServerTabBitbar.jsx';
import ServerTabBrowserstack from './ServerTabBrowserstack.jsx';
import ServerTabDeviceio from './ServerTabDeviceio.jsx';
import ServerTabExperitest from './ServerTabExperitest.jsx';
import ServerTabFireflinkDeviceFarm from './ServerTabFireflinkDeviceFarm.jsx';
import ServerTabHeadspin from './ServerTabHeadspin.jsx';
import ServerTabKobiton from './ServerTabKobiton.jsx';
import ServerTabMobitru from './ServerTabMobitru.jsx';
import ServerTabMozark from './ServerTabMozark.jsx';
import ServerTabPcloudy from './ServerTabPcloudy.jsx';
import ServerTabPerfecto from './ServerTabPerfecto.jsx';
import ServerTabRabbitQA from './ServerTabRabbitqa.jsx';
import ServerTabRemoteTestKit from './ServerTabRemoteTestKit.jsx';
import ServerTabRobotActions from './ServerTabRobotActions.jsx';
import ServerTabRobotQA from './ServerTabRobotQA.jsx';
import ServerTabSauce from './ServerTabSauce.jsx';
import ServerTabTestcribe from './ServerTabTestcribe.jsx';
import ServerTabTestingbot from './ServerTabTestingbot.jsx';
import ServerTabTestMuAI from './ServerTabTestMuAI.jsx';
import ServerTabWebmate from './ServerTabWebmate.jsx';

import styles from './ServerDetails.module.css';

const providers = {
  [SERVER_TYPES.SAUCE]: {
    name: 'Sauce Labs',
    tab: ServerTabSauce,
    logos: {
      light: SauceLogo,
      dark: SauceLogoDark,
    },
  },
  [SERVER_TYPES.HEADSPIN]: {
    name: 'HeadSpin',
    tab: ServerTabHeadspin,
    logos: {
      light: HeadSpinLogo,
      dark: null,
    },
  },
  [SERVER_TYPES.BROWSERSTACK]: {
    name: 'BrowserStack',
    tab: ServerTabBrowserstack,
    logos: {
      light: BrowserStackLogo,
      dark: BrowserStackLogoDark,
    },
  },
  [SERVER_TYPES.TESTMUAI]: {
    name: 'TestMu AI',
    tab: ServerTabTestMuAI,
    logos: {
      light: TestMuAILogo,
      dark: TestMuAILogoDark,
    },
  },
  [SERVER_TYPES.TESTINGBOT]: {
    name: 'TestingBot',
    tab: ServerTabTestingbot,
    logos: {
      light: TestingBotLogo,
      dark: TestingBotLogoDark,
    },
  },
  [SERVER_TYPES.EXPERITEST]: {
    name: 'Experitest',
    tab: ServerTabExperitest,
    logos: {
      light: ExperitestLogo,
      dark: null,
    },
  },
  [SERVER_TYPES.ROBOTQA]: {
    name: 'Robot QA',
    tab: ServerTabRobotQA,
    logos: {
      light: RobotQALogo,
      dark: RobotQALogoDark,
    },
  },
  [SERVER_TYPES.REMOTETESTKIT]: {
    name: 'RemoteTestKit',
    tab: ServerTabRemoteTestKit,
    logos: {
      light: RemoteTestKitLogo,
      dark: null,
    },
  },
  [SERVER_TYPES.BITBAR]: {
    name: 'BitBar',
    tab: ServerTabBitbar,
    logos: {
      light: BitBarLogo,
      dark: null,
    },
  },
  [SERVER_TYPES.KOBITON]: {
    name: 'Kobiton',
    tab: ServerTabKobiton,
    logos: {
      light: KobitonLogo,
      dark: KobitonLogoDark,
    },
  },
  [SERVER_TYPES.PERFECTO]: {
    name: 'Perfecto',
    tab: ServerTabPerfecto,
    logos: {
      light: PerfectoLogo,
      dark: null,
    },
  },
  [SERVER_TYPES.PCLOUDY]: {
    name: 'pCloudy',
    tab: ServerTabPcloudy,
    logos: {
      light: PcloudyLogo,
      dark: PcloudyLogoDark,
    },
  },
  [SERVER_TYPES.MOBITRU]: {
    name: 'Mobitru',
    tab: ServerTabMobitru,
    logos: {
      light: MobitruLogo,
      dark: null,
    },
  },
  [SERVER_TYPES.DEVICEIO]: {
    name: 'Device.io',
    tab: ServerTabDeviceio,
    logos: {
      light: DeviceioLogo,
      dark: DeviceioLogoDark,
    },
  },
  [SERVER_TYPES.TESTCRIBE]: {
    name: 'Testcribe',
    tab: ServerTabTestcribe,
    logos: {
      light: TestcribeLogo,
      dark: TestcribeLogoDark,
    },
  },
  [SERVER_TYPES.WEBMATE]: {
    name: 'webmate',
    tab: ServerTabWebmate,
    logos: {
      light: WebmateLogo,
      dark: WebmateLogoDark,
    },
  },
  [SERVER_TYPES.FIREFLINKDEVICEFARM]: {
    name: 'FireFlink Device Farm',
    tab: ServerTabFireflinkDeviceFarm,
    logos: {
      light: FireflinkDeviceFarmLogo,
      dark: FireflinkDeviceFarmLogoDark,
    },
  },
  [SERVER_TYPES.RABBITQA]: {
    name: 'RabbitQA',
    tab: ServerTabRabbitQA,
    logos: {
      light: RabbitQALogo,
      dark: RabbitQALogoDark,
    },
  },
  [SERVER_TYPES.ROBOTACTIONS]: {
    name: 'Robot Actions',
    tab: ServerTabRobotActions,
    logos: {
      light: RobotActionsLogo,
      dark: RobotActionsLogoDark,
    },
  },
  [SERVER_TYPES.ASTROFARM]: {
    name: 'AstroFarm',
    tab: ServerTabAstrofarm,
    logos: {
      light: AstrofarmLogo,
      dark: null,
    },
  },
  [SERVER_TYPES.MOZARK]: {
    name: 'Mozark',
    tab: ServerTabMozark,
    logos: {
      light: MozarkLogo,
      dark: MozarkLogoDark,
    },
  },
};

const ProviderLogo = ({serverType}) => {
  const {isDarkTheme} = useTheme();
  const {logos, name} = providers[serverType];

  if (!logos) {
    return null;
  }

  const logo = isDarkTheme && logos.dark ? logos.dark : logos.light;

  return <img src={logo} alt={name} />;
};

const CloudProviders = Object.entries(providers).reduce((acc, [serverType, provider]) => {
  const logo = <ProviderLogo serverType={serverType} />;

  acc[serverType] = {
    tabhead: () => <span className={styles.tabText}>{logo}</span>,
    tab: (props) => <provider.tab {...props} />,
    logo,
  };

  return acc;
}, {});

export default CloudProviders;
