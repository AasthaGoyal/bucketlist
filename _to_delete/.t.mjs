import {compile} from '@mdx-js/mdx';
const s = `<MyTip title="x">Hello **bold** text.</MyTip>`;
const out = String(await compile(s,{outputFormat:'function-body'}));
console.log(out.includes('strong') ? 'BOLD OK' : 'NO BOLD');
