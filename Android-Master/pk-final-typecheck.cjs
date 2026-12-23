const ts = require('typescript');

const files = [
  'App.tsx',
  'PKBattleScreen.tsx',
  'components/PKLiveKitRoom.tsx',
  'components/PKLiveVideoTile.tsx',
  'components/PKDoubleTapService.ts',
  'components/PKCutService.ts',
  'components/LiveViewerVideoStage.tsx',
  'components/PKMatchService.ts',
  'components/PKVerifiedGiftService.ts'
];

const config = ts.findConfigFile('.', ts.sys.fileExists, 'tsconfig.json');
const read = ts.readConfigFile(config, ts.sys.readFile);
const parsed = ts.parseJsonConfigFileContent(read.config, ts.sys, '.');

const program = ts.createProgram(files, {
  ...parsed.options,
  incremental: false
});

const errors = ts.getPreEmitDiagnostics(program).filter(d =>
  d.file && files.some(f =>
    d.file.fileName.replace(/\\/g, '/').endsWith(f)
  )
);

if (errors.length) {
  console.log(ts.formatDiagnostics(errors, {
    getCanonicalFileName: x => x,
    getCurrentDirectory: ts.sys.getCurrentDirectory,
    getNewLine: () => '\n'
  }));
  process.exitCode = 1;
} else {
  console.log('SUCCESS: All 9 PK/LiveKit files TypeScript OK');
}
