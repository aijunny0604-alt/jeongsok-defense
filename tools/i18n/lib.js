// 코드에서 한글 글자 조각을 찾아 KE(한국어, 영어)로 감싼다. 태그가 섞인 글은 태그를 빼고 글만 나눈다
const fs=require('fs'),A=require('acorn'),W=require('acorn-walk');const R='/home/claude/jeongsok-defense',H=/[가-힣]/;
const files=[...fs.readdirSync(R).filter(f=>f.endsWith('.js')&&!['music.js','sim-test.js','lang.js'].includes(f)),...fs.readdirSync(R+'/maps').map(f=>'maps/'+f)];
const esc=s=>s.replace(/\\/g,'\\\\').replace(/`/g,'\\`').replace(/\$\{/g,'\\${');
function split(txt){ // txt: 값은 ⟦n⟧ 로 표시된 글. [{t:글, h:번역 대상?}]
  const out=[];const push=(t,h)=>{if(t)out.push({t,h:h&&H.test(t)})};if(!/<[a-zA-Z/]/.test(txt)){push(txt,true);return out}
  for(const m of txt.matchAll(/<[^>]*>|[^<]+|</g)){const s=m[0];if(s[0]==='<'&&s.length>1){let i=0;for(const a of s.matchAll(/(=")([^"]*[가-힣][^"]*)(")/g)){push(s.slice(i,a.index+2),false);push(a[2],true);i=a.index+2+a[2].length}push(s.slice(i),false)}else{const a=s.match(/^(\s*)([\s\S]*?)(\s*)$/);push(a[1],false);push(a[2],true);push(a[3],false)}}
  return out}
function run(src,seg){ // seg(ko 조각) → 영어 또는 null. 바뀐 소스를 돌려준다
  const t=A.parse(src,{ecmaVersion:2022,sourceType:'script'});const nodes=[];
  W.fullAncestor(t,(x,anc)=>{const p=anc[anc.length-2];if(p&&p.type==='CallExpression'&&p.callee.name==='KE')return;if(anc.some(q=>q.type==='CallExpression'&&q.callee.name==='KE'))return;if(p&&p.type==='Property'&&p.key===x&&!p.computed)return;if(x.type==='Literal'&&typeof x.value==='string'&&H.test(x.value))nodes.push(x);else if(x.type==='TemplateLiteral'&&x.quasis.some(q=>H.test(q.value.cooked)))nodes.push(x)});
  const gen=(a,b)=>{let o='',i=a;for(const n of nodes.filter(n=>n.start>=a&&n.end<=b&&!nodes.some(m=>m!==n&&m.start<=n.start&&m.end>=n.end&&m.start>=a&&m.end<=b&&!(a===m.start&&b===m.end)))){o+=src.slice(i,n.start)+one(n);i=n.end}return o+src.slice(i,b)};
  const one=n=>{const ex=n.type==='Literal'?[]:n.expressions.map(e=>gen(e.start,e.end)),txt=n.type==='Literal'?n.value:n.quasis.map((q,i)=>q.value.cooked+(i<ex.length?`⟦${i}⟧`:'')).join('');
    const tpl=s=>{const m=s.match(/^⟦(\d+)⟧$/);if(!/⟦/.test(s)&&!/['\n\\]/.test(s))return "'"+s+"'";return '`'+esc(s).replace(/⟦(\d+)⟧/g,(_,i)=>'${'+ex[i]+'}')+'`'};
    const S=split(txt),g=S.map(p=>p.h?{...p,e:seg(p.t)}:p);const ke=p=>p.e==null?tpl(p.t):`KE(${tpl(p.t)}, ${tpl(p.e)})`;
    if(g.length===1)return ke(g[0]);return '`'+g.map(p=>p.h&&p.e!=null?'${'+ke(p)+'}':esc(p.t).replace(/⟦(\d+)⟧/g,(_,i)=>'${'+ex[i]+'}')).join('')+'`'};
  return gen(0,src.length)}
module.exports={files,run,R,H,split,fs};
