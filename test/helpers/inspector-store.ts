import reducer from '../../app/common/renderer/reducers/SessionInspector.js';

interface SearchInspectorState extends Record<string, unknown> {
  locatedElements?: string[] | null;
  locatedElementsExecutionTime?: number | null;
  locatedElement?: string | null;
  searchedForElementBounds?: unknown;
  isSearchingForElements: boolean;
  selectedInspectorTab: string;
  locatorSearchFocus: number;
  locatorSearchValue: string;
  locatorSearchStrategy: string;
  recordedActions: {action: string; params: unknown[]}[];
}

/** Exercise the real reducer, whose JavaScript actions extend its initial state. */
export function createInspectorStore() {
  let state = reducer(undefined, {type: '@@INIT'});
  const dispatch = (action: Parameters<typeof reducer>[1]) => {
    state = reducer(state as Parameters<typeof reducer>[0], action);
  };
  return {dispatch, getState: () => ({inspector: state as SearchInspectorState})};
}
