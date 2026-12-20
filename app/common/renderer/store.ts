import {configureStore} from '@reduxjs/toolkit';
import type {ActionCreatorsMapObject, ThunkAction, UnknownAction} from '@reduxjs/toolkit';

import actions from './actions/index.js';
import createRootReducer from './reducers/index.js';

const store = configureStore({
  reducer: createRootReducer(),
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false,
    }),
  devTools:
    process.env.NODE_ENV !== 'development'
      ? false
      : {
          actionCreators: {...actions} as unknown as ActionCreatorsMapObject,
        },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
// `void` extra argument, so thunks can be called directly as `thunk(dispatch, getState)`
export type AppThunk<R = void> = ThunkAction<R, RootState, void, UnknownAction>;

export default store;
