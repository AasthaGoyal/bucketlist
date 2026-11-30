import {compile} from '@mdx-js/mdx'; import remarkGfm from 'remark-gfm'; import fs from 'fs';
const dir = process.argv[2];
for (const f of fs.readdirSync(dir).filter(f=>f.endsWith('.mdx'))) {
  let s = fs.readFileSync(dir+'/'+f,'utf8').replace(/^---[\s\S]*?---/, '');
  try { await compile(s,{remarkPlugins:[remarkGfm]}); console.log('ok',f);} catch(e){console.log('FAIL',f,e.message);}
}
