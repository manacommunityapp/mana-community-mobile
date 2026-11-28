import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('Sports Live Scorer & Race Scoring Mobile Parity Spec', async (t) => {
  const rootDir = process.cwd();

  await t.test('1. Verifies dedicated match scorer screen exists and exports component', () => {
    const matchScorePath = path.join(rootDir, 'app', 'sports', 'match', 'score', '[id].tsx');
    assert.ok(fs.existsSync(matchScorePath), 'app/sports/match/score/[id].tsx must exist');
    const content = fs.readFileSync(matchScorePath, 'utf8');
    assert.match(content, /export default function MatchLiveScoringScreen/, 'Must export default MatchLiveScoringScreen');
    assert.match(content, /sportsService\.recordCricketBall/, 'Must support cricket ball-by-ball recording');
    assert.match(content, /sportsService\.recordGenericScore/, 'Must support generic set/goal score recording');
    assert.match(content, /sportsService\.undoCricketBall/, 'Must support cricket undo delivery');
    assert.match(content, /sportsService\.undoGenericScore/, 'Must support generic undo event');
    assert.match(content, /SUNLIGHT_HIGH_CONTRAST_PALETTE/, 'Must integrate sunlight high-contrast palette');
    assert.match(content, /MIN_TOUCH_TARGET_DP/, 'Must enforce 48dp minimum touch target');
  });

  await t.test('2. Verifies route alias app/sports/match/[id]/score.tsx delegates cleanly', () => {
    const aliasPath = path.join(rootDir, 'app', 'sports', 'match', '[id]', 'score.tsx');
    assert.ok(fs.existsSync(aliasPath), 'app/sports/match/[id]/score.tsx must exist');
    const content = fs.readFileSync(aliasPath, 'utf8');
    assert.match(content, /export\s+\{\s*default\s*\}\s+from/, 'Must re-export default from score/[id]');
  });

  await t.test('3. Verifies dedicated race scorer screen exists and exports component', () => {
    const raceScorePath = path.join(rootDir, 'app', 'sports', 'race', 'score', '[id].tsx');
    assert.ok(fs.existsSync(raceScorePath), 'app/sports/race/score/[id].tsx must exist');
    const content = fs.readFileSync(raceScorePath, 'utf8');
    assert.match(content, /export default function RaceScoringScreen/, 'Must export default RaceScoringScreen');
    assert.match(content, /sportsService\.recordRaceResult/, 'Must invoke sportsService.recordRaceResult');
    assert.match(content, /sportsService\.recalculateRaceRanks/, 'Must invoke sportsService.recalculateRaceRanks');
    assert.match(content, /formatTimer/, 'Must have timer formatting utility');
    assert.match(content, /OFFICIAL HEAT STOPWATCH/, 'Must have official stopwatch UI');
    assert.match(content, /MIN_TOUCH_TARGET_DP/, 'Must enforce 48dp minimum touch target');
  });

  await t.test('4. Verifies route alias app/sports/race/[id]/score.tsx delegates cleanly', () => {
    const aliasPath = path.join(rootDir, 'app', 'sports', 'race', '[id]', 'score.tsx');
    assert.ok(fs.existsSync(aliasPath), 'app/sports/race/[id]/score.tsx must exist');
    const content = fs.readFileSync(aliasPath, 'utf8');
    assert.match(content, /export\s+\{\s*default\s*\}\s+from/, 'Must re-export default from score/[id]');
  });

  await t.test('5. Verifies sportsService API methods for race scoring and rank recalculation', () => {
    const servicePath = path.join(rootDir, 'services', 'sportsService.ts');
    const content = fs.readFileSync(servicePath, 'utf8');
    assert.match(content, /recordRaceResult\(req:\s*RaceResultRequest\)/, 'sportsService must have recordRaceResult method');
    assert.match(content, /\/api\/tournament\/match\/race\/result/, 'Must call backend race result endpoint');
    assert.match(content, /recalculateRaceRanks\(matchId:\s*number\)/, 'sportsService must have recalculateRaceRanks method');
    assert.match(content, /\/api\/tournament\/match\/race\/\$\{matchId\}\/recalculate-ranks/, 'Must call backend recalculate ranks endpoint');
  });

  await t.test('6. Verifies type definitions in types/api.ts for RaceResultRequest', () => {
    const typesPath = path.join(rootDir, 'types', 'api.ts');
    const content = fs.readFileSync(typesPath, 'utf8');
    assert.match(content, /export interface RaceResultRequest/, 'Must export RaceResultRequest interface');
    assert.match(content, /raceStatus:\s*'FINISHED'\s*\|\s*'DNF'\s*\|\s*'DNS'\s*\|\s*'DQ'/, 'Must define valid raceStatus enum');
  });

  await t.test('7. Verifies match and race result screens link to live scorer screens', () => {
    const matchPath = path.join(rootDir, 'app', 'sports', 'match', '[id].tsx');
    const matchContent = fs.readFileSync(matchPath, 'utf8');
    assert.match(matchContent, /\/sports\/match\/score\/\$\{id\}/, 'Match screen must have fullscreen scorer navigation button');

    const racePath = path.join(rootDir, 'app', 'sports', 'match', 'race-results.tsx');
    const raceContent = fs.readFileSync(racePath, 'utf8');
    assert.match(raceContent, /\/sports\/race\/score\/\$\{matchId\}/, 'Race results screen must have live scorer navigation button');
  });
});
