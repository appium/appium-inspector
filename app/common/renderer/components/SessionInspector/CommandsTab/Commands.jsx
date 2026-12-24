import {Spin} from 'antd';
import {useEffect, useRef, useState} from 'react';

import {COMMAND_EXECUTE_SCRIPT} from '../../../constants/commands.js';
import {adjustParamValueType, transformCommandsMap, transformExecMethodsMap} from '../../../utils/commands-tab.js';
import {isEmpty, isPlainObject} from '../../../utils/common.js';
import CommandParametersModal from './CommandParametersModal.jsx';
import CommandResultModal from './CommandResult/CommandResultModal.jsx';
import CommandsTabCard from './CommandsTabCard.jsx';
import MethodMapCommandsTabs from './MethodMapCommandsTabs.jsx';
import StaticCommandsContent from './StaticCommandsContent.jsx';

import styles from './Commands.module.css';

/**
 * Contents of the commands tab.
 */
const Commands = ({applyClientMethod, getSupportedSessionMethods, getItemColspan}) => {
  const [hasMethodsMap, setHasMethodsMap] = useState(null);
  const [driverCommands, setDriverCommands] = useState(null);
  const [driverExecuteMethods, setDriverExecuteMethods] = useState(null);

  const [curCommandDetails, setCurCommandDetails] = useState(null);
  const curCommandParamValsRef = useRef([]);

  const [isCommandRunning, setIsCommandRunning] = useState(false);
  const [commandResult, setCommandResult] = useState(null);

  const startCommand = async (commandDetails) => {
    // The spinner appears after a short delay and only blocks the mouse,
    // so another command could still be started before that, or with the keyboard
    if (isCommandRunning) {
      return;
    }
    setCurCommandDetails(commandDetails);
    if (isEmpty(commandDetails.details.params)) {
      await prepareAndRunCommand(commandDetails);
    }
  };

  const prepareCommand = (cmdName, cmdParams, isExecute) => {
    const adjustedCmdName = isExecute ? COMMAND_EXECUTE_SCRIPT : cmdName;
    let adjustedCmdParams = curCommandParamValsRef.current.map(adjustParamValueType);

    // If we are about to run an execute method,
    // the parameters array needs to be turned into an object,
    // and the command name added as a separate parameter.
    if (isExecute) {
      const mappedCmdParams = !isEmpty(cmdParams)
        ? Object.fromEntries(cmdParams.map((p, i) => [p.name, adjustedCmdParams[i]]))
        : {};
      adjustedCmdParams = [cmdName, mappedCmdParams];
    }

    // The WebDriver spec for 'executeScript' requires 'args' to be an array
    // (https://w3c.github.io/webdriver/#dfn-extract-the-script-arguments-from-a-request),
    // but if the script doesn't use any arguments, we allow the user to omit it.
    // So we can have 5 cases for 'args': undefined, {}, [], {...}, [{...}]
    if (adjustedCmdName === COMMAND_EXECUTE_SCRIPT) {
      if (isEmpty(adjustedCmdParams[1])) {
        adjustedCmdParams[1] = [];
      } else if (isPlainObject(adjustedCmdParams[1])) {
        adjustedCmdParams[1] = [adjustedCmdParams[1]];
      }
    }
    return [adjustedCmdName, adjustedCmdParams];
  };

  const runCommand = async (commandName, methodName, args, skipRefresh) => {
    setIsCommandRunning(true);
    try {
      const value = await applyClientMethod({
        methodName,
        args,
        skipRefresh,
      });
      // Keep the name with the result, since the parameters window may already be closed
      setCommandResult({commandName, value});
    } finally {
      setIsCommandRunning(false);
    }
  };

  const prepareAndRunCommand = async (commandDetails) => {
    const {
      name: cmdName,
      details: {params: cmdParams, refresh = false},
      isExecute = false,
    } = commandDetails;

    const [newCmdName, newCmdParams] = prepareCommand(cmdName, cmdParams, isExecute);
    await runCommand(cmdName, newCmdName, newCmdParams, !refresh);
  };

  const clearCurrentCommand = () => {
    setCommandResult(null);
    setCurCommandDetails(null);
    curCommandParamValsRef.current = [];
  };

  useEffect(() => {
    void (async () => {
      const {commands, executeMethods} = await getSupportedSessionMethods();
      setHasMethodsMap(!(isEmpty(commands) && isEmpty(executeMethods)));
      setDriverCommands(transformCommandsMap(commands));
      setDriverExecuteMethods(transformExecMethodsMap(executeMethods));
    })();
  }, [getSupportedSessionMethods]);

  return (
    <CommandsTabCard>
      <div className={styles.commandsContainer}>
        <Spin spinning={isCommandRunning} delay={200}>
          {/* do not use ternary operator, as that will show the static list
              while getSupportedSessionMethods is running */}
          {hasMethodsMap === false && (
            <StaticCommandsContent getItemColspan={getItemColspan} startCommand={startCommand} />
          )}
          {hasMethodsMap && (
            <MethodMapCommandsTabs
              getItemColspan={getItemColspan}
              driverCommands={driverCommands}
              driverExecuteMethods={driverExecuteMethods}
              startCommand={startCommand}
            />
          )}
        </Spin>
        {!!curCommandDetails && (
          <CommandParametersModal
            curCommandDetails={curCommandDetails}
            curCommandParamValsRef={curCommandParamValsRef}
            isCommandRunning={isCommandRunning}
            prepareAndRunCommand={prepareAndRunCommand}
            clearCurrentCommand={clearCurrentCommand}
          />
        )}
        {commandResult?.value !== undefined && (
          <CommandResultModal
            commandName={commandResult.commandName}
            commandResult={commandResult.value}
            clearCurrentCommand={clearCurrentCommand}
          />
        )}
      </div>
    </CommandsTabCard>
  );
};

export default Commands;
