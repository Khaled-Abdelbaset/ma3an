// Asks Google Play services to fetch the subject segmentation model when the app is installed
// (MA3-249). This is a hint that may apply only to Play Store installs, so the app also downloads
// it on first use (ensureModel). Other libraries may list models under the same key: they are
// joined, not replaced.
const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

const KEY = 'com.google.mlkit.vision.DEPENDENCIES';
const MODEL = 'subject_segment';

module.exports = function withSubjectSegmentation(config) {
  return withAndroidManifest(config, (mod) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    const current = AndroidConfig.Manifest.getMainApplicationMetaDataValue(mod.modResults, KEY);
    const models = new Set([...(current ? current.split(',') : []), MODEL]);
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(
      application,
      KEY,
      [...models].join(','),
    );
    return mod;
  });
};
