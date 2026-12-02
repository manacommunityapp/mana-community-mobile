const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Codex/Claude worktrees are nested under this checkout on some developer
// machines. They are separate app copies and should not be scanned or watched
// as part of this app's Metro project.
const nestedWorktreesPath = path
  .resolve(__dirname, '.claude', 'worktrees')
  .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const nestedWorktreesBlockList = new RegExp(`^${nestedWorktreesPath}[\\\\/].*`);
const existingBlockList = config.resolver.blockList;
config.resolver.blockList = [
  ...(Array.isArray(existingBlockList)
    ? existingBlockList
    : existingBlockList
      ? [existingBlockList]
      : []),
  nestedWorktreesBlockList,
];

// Metro defaults to 10 workers on this machine. Keep concurrent cache reads
// and transforms bounded to avoid Windows' per-process open-file limit.
config.maxWorkers = Math.min(config.maxWorkers ?? 2, 2);

module.exports = config;
