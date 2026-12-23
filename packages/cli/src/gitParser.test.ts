import test from 'node:test';
import assert from 'node:assert/strict';
import { COMMIT_MARKER, parseGitLogOutput, parseRenamePath } from './gitParser.js';

test('parseRenamePath handles brace and arrow git rename syntax', () => {
  assert.deepEqual(parseRenamePath('src/{old.ts => new.ts}'), {
    path: 'src/new.ts',
    renamedFrom: 'src/old.ts',
  });
  assert.deepEqual(parseRenamePath('legacy/file.rs => core/file.rs'), {
    path: 'core/file.rs',
    renamedFrom: 'legacy/file.rs',
  });
  assert.deepEqual(parseRenamePath('src/index.ts'), {
    path: 'src/index.ts',
  });
});

test('parseGitLogOutput parses normal commits, binary files, renames, and empty commits', () => {
  const raw = [
    COMMIT_MARKER,
    'abc1234567890',
    'Ada Lovelace',
    'ada@example.com',
    '1700000100',
    'feat: initial engine & shaders',
    '120\t4\tsrc/engine.ts',
    '-\t-\tassets/noise.png',
    '5\t3\tsrc/{old.ts => new.ts}',
    COMMIT_MARKER,
    'def4567890123',
    'Grace Hopper',
    'grace@example.com',
    '1700000200',
    'chore: empty marker commit',
  ].join('\n');

  const commits = parseGitLogOutput(raw);
  assert.equal(commits.length, 2);

  assert.equal(commits[0].author, 'Ada Lovelace');
  assert.equal(commits[0].timestamp, 1700000100);
  assert.equal(commits[0].files.length, 3);
  assert.deepEqual(commits[0].files[0], {
    path: 'src/engine.ts',
    insertions: 120,
    deletions: 4,
  });
  assert.deepEqual(commits[0].files[1], {
    path: 'assets/noise.png',
    insertions: 0,
    deletions: 0,
  });
  assert.deepEqual(commits[0].files[2], {
    path: 'src/new.ts',
    insertions: 5,
    deletions: 3,
    renamedFrom: 'src/old.ts',
  });

  assert.equal(commits[1].hash, 'def4567890123');
  assert.equal(commits[1].files.length, 0);
});
