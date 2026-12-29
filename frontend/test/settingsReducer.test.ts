import { describe, expect, it } from 'vitest';
import settingsReducer from '@/redux/settings/reducer';
import * as actionTypes from '@/redux/settings/types';

describe('settingsReducer', () => {
  it('keeps isSuccess true on REQUEST_FAILED after settings have already loaded', () => {
    const loadedState = settingsReducer(undefined, {
      type: actionTypes.REQUEST_SUCCESS,
      payload: { money_format_settings: { default_currency_code: 'USD' } },
    });
    expect(loadedState.isSuccess).toBe(true);

    const failedUpdateState = settingsReducer(loadedState, {
      type: actionTypes.REQUEST_FAILED,
    });
    expect(failedUpdateState.isLoading).toBe(false);
    expect(failedUpdateState.isSuccess).toBe(true);
    expect(failedUpdateState.result).toEqual(loadedState.result);
  });

  it('keeps isSuccess false on REQUEST_FAILED when settings never loaded', () => {
    const initialFail = settingsReducer(undefined, {
      type: actionTypes.REQUEST_FAILED,
    });
    expect(initialFail.isLoading).toBe(false);
    expect(initialFail.isSuccess).toBe(false);
  });
});
