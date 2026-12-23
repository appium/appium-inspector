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

  const [commandResult, setCommandResult] = useState(undefined);
  const curCommandIdRef = useRef(0);

  const startCommand = (commandDetails) => {
    curCommandIdRef.current += 1;
    setCurCommandDetails(commandDetails);
    if (isEmpty(commandDetails.details.params)) {
      prepareAndRunCommand(commandDetails);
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

  const runCommand = async (methodName, args, skipRefresh) => {
    const commandId = curCommandIdRef.current;
    const res = await applyClientMethod({
      methodName,
      args,
      skipRefresh,
    });
    // Ignore the result if its command is no longer the current one
    if (commandId === curCommandIdRef.current) {
      setCommandResult(res);
    }
  };

  const prepareAndRunCommand = (commandDetails) => {
    const {
      name: cmdName,
      details: {params: cmdParams, refresh = false},
      isExecute = false,
    } = commandDetails;

    const [newCmdName, newCmdParams] = prepareCommand(cmdName, cmdParams, isExecute);
    // Do not await - let the command run in the background without blocking the UI
    void runCommand(newCmdName, newCmdParams, !refresh);
  };

  const clearCurrentCommand = () => {
    curCommandIdRef.current += 1;
    setCommandResult(undefined);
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
        {!!curCommandDetails && (
          <CommandParametersModal
            curCommandDetails={curCommandDetails}
            curCommandParamValsRef={curCommandParamValsRef}
            prepareAndRunCommand={prepareAndRunCommand}
            clearCurrentCommand={clearCurrentCommand}
          />
        )}
        {commandResult !== undefined && (
          <CommandResultModal
            commandName={curCommandDetails.name}
            commandResult={commandResult}
            clearCurrentCommand={clearCurrentCommand}
          />
        )}
      </div>
    </CommandsTabCard>
  );
};

export default Commands;
