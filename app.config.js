// Extends app.json. Clerk's Google sign-in reads its web client ID from `extra` first,
// which works in every kind of build, unlike process.env inside node_modules.
// The value comes from .env locally and from the EAS environment in cloud builds.
module.exports = ({ config }) => ({
  ...config,
  extra: {
    ...config.extra,
    EXPO_PUBLIC_CLERK_GOOGLE_WEB_CLIENT_ID: process.env.EXPO_PUBLIC_CLERK_GOOGLE_WEB_CLIENT_ID,
  },
});
