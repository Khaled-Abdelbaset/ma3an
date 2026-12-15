// Extends app.json. The Firebase config file is never committed: EAS provides it as the
// GOOGLE_SERVICES_JSON file variable (a path at build time). Without it (local Metro,
// CI) the app still builds JS-only, so push is simply unavailable there.
module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    ...(process.env.GOOGLE_SERVICES_JSON
      ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON }
      : {}),
  },
});
