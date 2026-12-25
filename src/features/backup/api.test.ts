import AsyncStorage from '@react-native-async-storage/async-storage';
import { GoogleSignin } from '@react-native-google-signin/google-signin';

import {
  connectDrive,
  disconnectDrive,
  DRIVE_SCOPE,
  forgetBackup,
  listBackups,
  loadConnection,
} from './api';
import { loadSettings, saveSettings } from './settings';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    configure: jest.fn(),
    hasPlayServices: jest.fn(async () => true),
    signIn: jest.fn(),
    signInSilently: jest.fn(async () => ({ type: 'noSavedCredentialFound', data: null })),
    signOut: jest.fn(async () => null),
    revokeAccess: jest.fn(async () => null),
    getCurrentUser: jest.fn(() => null),
    getTokens: jest.fn(),
    clearCachedAccessToken: jest.fn(),
  },
}));
jest.mock('expo/fetch', () => ({ fetch: jest.fn() }));
jest.mock('expo-file-system', () => ({ File: jest.fn() }));

const google = jest.mocked(GoogleSignin);
const account = (email: string, scopes = [DRIVE_SCOPE]) => ({ user: { email }, scopes }) as never;

beforeEach(async () => {
  jest.clearAllMocks();
  google.getCurrentUser.mockReturnValue(null);
  await AsyncStorage.clear();
});

it('remembers the account that was connected', async () => {
  google.signIn.mockResolvedValue({ type: 'success', data: account('me@x.com') });
  await expect(connectDrive('u1')).resolves.toEqual({ data: 'me@x.com', error: null });
  expect(google.configure).toHaveBeenCalledWith({ scopes: [DRIVE_SCOPE] });
  expect((await loadSettings('u1')).email).toBe('me@x.com');
  expect((await loadSettings('u2')).email).toBeNull();
});

it('stays unconnected when cancelled or when the permission is unticked', async () => {
  google.signIn.mockResolvedValueOnce({ type: 'cancelled', data: null });
  await expect(connectDrive('u1')).resolves.toEqual({ data: null, error: null });
  google.signIn.mockResolvedValueOnce({ type: 'success', data: account('me@x.com', []) });
  expect((await connectDrive('u1')).error).not.toBeNull();
  expect((await loadSettings('u1')).email).toBeNull();
});

it('says when the account needs connecting again', async () => {
  await saveSettings('u1', { email: 'me@x.com' });
  google.getCurrentUser.mockReturnValue(account('other@x.com'));
  await expect(loadConnection('u1')).resolves.toEqual({
    data: { state: 'reconnect', email: 'me@x.com' },
    error: null,
  });
  google.getCurrentUser.mockReturnValue(account('me@x.com'));
  expect((await loadConnection('u1')).data).toMatchObject({ state: 'connected' });
});

it('never touches the Drive of another account', async () => {
  await saveSettings('u1', { email: 'me@x.com' });
  google.getCurrentUser.mockReturnValue(account('other@x.com'));
  expect((await listBackups('u1')).error).not.toBeNull();
  expect(google.getTokens).not.toHaveBeenCalled();
});

it('disconnect withdraws the permission and keeps the other choices', async () => {
  await saveSettings('u1', { email: 'me@x.com', frequency: 'weekly' });
  google.getCurrentUser.mockReturnValue(account('me@x.com'));
  await expect(disconnectDrive('u1')).resolves.toEqual({ data: { revoked: true }, error: null });
  expect(await loadSettings('u1')).toMatchObject({ email: null, frequency: 'weekly' });
});

it('disconnect still works when Google cannot be told', async () => {
  await saveSettings('u1', { email: 'me@x.com' });
  await expect(disconnectDrive('u1')).resolves.toEqual({ data: { revoked: false }, error: null });
  expect((await loadSettings('u1')).email).toBeNull();
});

it('app sign-out forgets every connection', async () => {
  await saveSettings('u1', { email: 'me@x.com' });
  await forgetBackup();
  expect(google.signOut).toHaveBeenCalled();
  expect((await loadSettings('u1')).email).toBeNull();
});
