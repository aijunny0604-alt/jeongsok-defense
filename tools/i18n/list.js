const {files,run,R,fs}=require('./lib');const M=new Map();for(const f of files){run(fs.readFileSync(R+'/'+f,'utf8'),k=>{if(!M.has(k))M.set(k,f);return null})}
const a=[...M];fs.writeFileSync('segs.json',JSON.stringify(a));let o='',c='';a.forEach(([k,f],i)=>{if(f!==c){o+='## '+f+'\n';c=f}o+=i+'|'+k.replace(/\n/g,'\\n')+'\n'});fs.writeFileSync('segs.txt',o);console.log(a.length,o.length);
