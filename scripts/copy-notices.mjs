// The built player bundles the Spine Runtimes, whose license must travel with every copy; ours goes along too.
import fs from 'node:fs';
const files=[['LICENSE','LICENSE.txt'],['THIRD_PARTY_NOTICES.md','THIRD_PARTY_NOTICES.md'],
 ['node_modules/@esotericsoftware/spine-player/LICENSE','LICENSE-spine-runtimes.txt']];
for(const [from,to] of files)fs.copyFileSync(from,`dist/${to}`);
console.log('notices ->',files.map(f=>f[1]).join(', '));
