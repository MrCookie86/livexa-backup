const fs = require('fs');
const path = require('path');

const dependency = path.resolve(__dirname, '../node_modules/@dasimems/react-native-svga');
const pkg = JSON.parse(fs.readFileSync(path.join(dependency, 'package.json'), 'utf8'));

if (pkg.version !== '0.1.6') {
  throw new Error('Unsupported SVGA dependency version');
}

const file = path.join(dependency, 'android/build.gradle');
const source = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');

const before = 'android {\n  namespace "com.margelo.nitro.svga"';
const after = 'android {\n  ndkVersion "27.1.12297006"\n  namespace "com.margelo.nitro.svga"';

if (source.includes(after)) {
  console.log('PASSED: SVGA NDK configuration already correct');
} else {
  if (/\bndkVersion\b/.test(source) || source.split(before).length !== 2) {
    throw new Error('Unexpected SVGA Gradle configuration');
  }
  fs.writeFileSync(file, source.replace(before, after), 'utf8');
  console.log('PASSED: SVGA NDK configuration installed');
}