// Signs a locally built APK with the app's own key, so it installs over the EAS builds and Google
// sign-in keeps working. The key comes from `credentials.json` (`eas credentials`, gitignored).
// Passwords go to apksigner through the environment and are never printed.
//
//   node scripts/sign-apk.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const input = path.join(root, 'android/app/build/outputs/apk/release/app-release.apk');
const output = path.join(root, 'ma3an.apk');
const sdk = process.env.ANDROID_HOME || path.join(os.homedir(), 'AppData/Local/Android/Sdk');

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (!fs.existsSync(path.join(root, 'credentials.json'))) {
  fail('credentials.json is missing: download it with `npx eas-cli credentials`.');
}
if (!fs.existsSync(input)) fail('No built APK yet: run the Gradle release build first.');

const { keystore } = JSON.parse(
  fs.readFileSync(path.join(root, 'credentials.json'), 'utf8'),
).android;

const versions = fs.readdirSync(path.join(sdk, 'build-tools')).sort();
const apksigner = path.join(sdk, 'build-tools', versions[versions.length - 1], 'lib/apksigner.jar');

const javaHome = [
  process.env.JAVA_HOME,
  path.join(os.homedir(), '.gradle/jdks/eclipse_adoptium-17-amd64-windows.2'),
  'C:/Program Files/Android/Android Studio/jbr',
].find((dir) => dir && fs.existsSync(path.join(dir, 'bin')));
const java = javaHome ? path.join(javaHome, 'bin/java') : 'java';

const env = {
  ...process.env,
  MA3AN_STORE_PASS: keystore.keystorePassword,
  MA3AN_KEY_PASS: keystore.keyPassword,
};
const run = (args) => execFileSync(java, ['-jar', apksigner, ...args], { env, encoding: 'utf8' });

run([
  'sign',
  '--ks',
  path.resolve(root, keystore.keystorePath),
  '--ks-key-alias',
  keystore.keyAlias,
  '--ks-pass',
  'env:MA3AN_STORE_PASS',
  '--key-pass',
  'env:MA3AN_KEY_PASS',
  '--out',
  output,
  input,
]);

// The certificate's fingerprint is public: it is what Google sign-in has registered.
const signer = run(['verify', '--print-certs', output])
  .split('\n')
  .find((line) => line.includes('SHA-1'));
console.log(`Signed: ${output}\n${signer ?? ''}`);
