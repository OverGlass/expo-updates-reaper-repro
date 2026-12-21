// Only used by CI to build the workaround APK: MAX_UPDATES_TO_KEEP=3 sets updates.maxUpdatesToKeep.
// Without the env var, the app uses the expo-updates default (2).
module.exports = ({ config }) => {
  if (process.env.MAX_UPDATES_TO_KEEP) {
    config.updates = { ...config.updates, maxUpdatesToKeep: Number(process.env.MAX_UPDATES_TO_KEEP) };
  }
  return config;
};
