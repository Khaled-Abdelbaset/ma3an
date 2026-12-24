import { allowCapture, blockCapture, type CaptureModule } from './protection';

function fakeModule(): CaptureModule {
  return {
    preventScreenCaptureAsync: jest.fn(async () => {}),
    allowScreenCaptureAsync: jest.fn(async () => {}),
  };
}

describe('screen capture blocking', () => {
  it('blocks and allows under one key', async () => {
    const mod = fakeModule();
    expect(await blockCapture(async () => mod)).toBe(true);
    await allowCapture(async () => mod);
    expect(mod.preventScreenCaptureAsync).toHaveBeenCalledWith('secret');
    expect(mod.allowScreenCaptureAsync).toHaveBeenCalledWith('secret');
  });

  it('reports failure when the module is missing, without throwing', async () => {
    const missing = async (): Promise<CaptureModule> => {
      throw new Error('Cannot find native module');
    };
    expect(await blockCapture(missing)).toBe(false);
    await expect(allowCapture(missing)).resolves.toBeUndefined();
  });
});
