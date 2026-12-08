import {registerLanguage} from 'react-refractor';

import {CLIENT_FRAMEWORKS} from '../../constants/session-inspector.js';
import type {ClientFramework} from '../../constants/session-inspector.js';
import type CommonClientFramework from './common.js';
import DotNetNUnitFramework from './dotnet-nunit.js';
import JavaJUnit4Framework from './java-junit4.js';
import JavaJUnit5Framework from './java-junit5.js';
import JsOxygenFramework from './js-oxygen.js';
import JsWdIoFramework from './js-wdio.js';
import PythonFramework from './python.js';
import RobotFramework from './robot.js';
import RubyFramework from './ruby.js';

/** Constructor of a concrete client framework class */
export interface ClientFrameworkConstructor {
  new (...args: ConstructorParameters<typeof CommonClientFramework>): CommonClientFramework;
}

/** A concrete client framework class, including its static properties */
export interface ClientFrameworkClass extends ClientFrameworkConstructor {
  readableName: string;
  refractorLang: string;
  refractorLib: Parameters<typeof registerLanguage>[0];
}

export const CLIENT_FRAMEWORK_MAP: Record<ClientFramework, ClientFrameworkClass> = {
  [CLIENT_FRAMEWORKS.DOTNET_NUNIT]: DotNetNUnitFramework,
  [CLIENT_FRAMEWORKS.JS_WDIO]: JsWdIoFramework,
  [CLIENT_FRAMEWORKS.JS_OXYGEN]: JsOxygenFramework,
  [CLIENT_FRAMEWORKS.JAVA_JUNIT4]: JavaJUnit4Framework,
  [CLIENT_FRAMEWORKS.JAVA_JUNIT5]: JavaJUnit5Framework,
  [CLIENT_FRAMEWORKS.PYTHON]: PythonFramework,
  [CLIENT_FRAMEWORKS.ROBOT]: RobotFramework,
  [CLIENT_FRAMEWORKS.RUBY]: RubyFramework,
};

for (const framework of Object.values(CLIENT_FRAMEWORK_MAP)) {
  registerLanguage(framework.refractorLib);
}
