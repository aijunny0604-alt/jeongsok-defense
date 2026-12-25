import fs from 'fs'; const src=fs.readFileSync('/home/claude/jeongsok-defense/synth.js','utf8'); const S=new Function(src+';return SYNTH')()(); fs.mkdirSync('sfx',{recursive:true}); const m={};
console.log(Object.keys(S.LIST).map(k=>k+':'+S.LIST[k].join('/')).join(' '));
for(const k of Object.keys(S.LIST)){ if(process.argv[2]&&!process.argv[2].split(',').includes(k))continue; const a=S.make(k,0); m[k]=[S.LIST[k][1],a.length]; fs.writeFileSync('sfx/'+k+'.f32',Buffer.from(a.buffer,a.byteOffset,a.byteLength)); } fs.writeFileSync('sfx/m.json',JSON.stringify(m));
