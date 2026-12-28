// The app allows no phone backup (`android.allowBackup: false`). A library of
// react-native-compressor (TAndroidLame) says the opposite, which stops the manifest merge, so
// say that ours wins (MA3-322).
const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

const ATTRIBUTE = 'android:allowBackup';

module.exports = function withNoBackup(config) {
  return withAndroidManifest(config, (mod) => {
    AndroidConfig.Manifest.ensureToolsAvailable(mod.modResults);
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    const replaced = application.$['tools:replace']?.split(',') ?? [];
    application.$['tools:replace'] = [...new Set([...replaced, ATTRIBUTE])].join(',');
    return mod;
  });
};
