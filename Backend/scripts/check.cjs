'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
for(const name of fs.readdirSync(root).filter(n=>n.endsWith('.cjs'))){
 execFileSync(process.execPath,['--check',path.join(root,name)],{stdio:'inherit'});
}
execFileSync(process.execPath,['--check',path.join(__dirname,'start-cloud.cjs')],{stdio:'inherit'});
const p=require('../package.json'),l=require('../package-lock.json');
assert.deepEqual(p.dependencies,l.packages[''].dependencies);
console.log('PASSED: backend JS syntax and dependency lock consistency');
