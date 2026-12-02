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

// Metro defaults to 10 workers on this machine. Four workers improve cold
// bundle time while keeping concurrent file access well below that default.
config.maxWorkers = Math.min(config.maxWorkers ?? 4, 4);

module.exports = config;
