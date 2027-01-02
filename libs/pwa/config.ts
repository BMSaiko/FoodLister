export const isPwaDisabled = () => process.env.PWA_DISABLED === '1';

export const buildId = () => process.env.VERCEL_GIT_COMMIT_SHA || process.env.PWA_BUILD_ID || 'local';
