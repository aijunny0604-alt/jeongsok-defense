import sys,json; sys.path.insert(0,'/home/claude/js/t')
import h; from h import *
h.R='/home/claude/jeongsok-defense'
MAIN={'map':'san','seed':5,'deck':['beam','cop','fire','msl6','zap','heli']}
def boot(p):
    b,pg,e=open_page(p,540,960,2); pg.on('console',lambda m:print('C',m.text[:160]) if m.type in('error','warning') and 'GL' not in m.text else None); pg.evaluate("Snd.init();Snd.mute(true)"); pg.wait_for_timeout(1500); pg.add_script_tag(content=open('/home/claude/tz2/live.js').read()); return b,pg,e
if __name__=='__main__':
    import time
    with sync_playwright() as p:
        b,pg,e=boot(p); o=dict(MAIN); 
        if len(sys.argv)>1:o['seed']=int(sys.argv[1])
        pg.evaluate("o=>LV.start(o)",o); t0=time.time()
        while time.time()-t0<250:
            i=pg.evaluate("()=>{for(let i=0;i<90;i++)LV.step(true);return LV.info()}"); print(json.dumps(i,ensure_ascii=False).replace('"',''),flush=True)
            if i['mode'] in('win','over'): break
        pg.evaluate("for(let i=0;i<60;i++)LV.step(false)"); pg.screenshot(path='end.jpg',type='jpeg'); print(e,round(time.time()-t0)); b.close()
