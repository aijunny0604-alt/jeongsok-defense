import sys,json,base64,http.server,threading,functools,os
from playwright.sync_api import sync_playwright
R='/home/claude/js/repo'
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
def open_page(p,w=390,h=844,dpr=1):
    srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=R)); threading.Thread(target=srv.serve_forever,daemon=True).start()
    b=p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=dpr,has_touch=True,is_mobile=True); pg=c.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)+' '+(e.stack or '')[:300]))
    V=R+'/ios-app/vendor'
    css=''.join("@font-face{font-family:'%s';font-weight:%s;src:url(https://f.local/%s) format('woff2');unicode-range:%s}"%(f['family'],f['weight'],f['file'],f['range']) for f in json.load(open(V+'/fonts.json')))
    H={'access-control-allow-origin':'*'}
    def rt(r):
        u=r.request.url
        if '127.0.0.1' in u or u.startswith(('data:','blob:')): return r.continue_()
        if 'three' in u: return r.fulfill(path=V+'/three.min.js',content_type='text/javascript',headers=H)
        if 'f.local' in u: return r.fulfill(path=V+'/fonts/'+u.split('/')[-1],content_type='font/woff2',headers=H)
        if 'googleapis' in u: return r.fulfill(body=css,content_type='text/css',headers=H)
        r.abort()
    pg.route('**/*',rt); pg.goto('http://127.0.0.1:%d/index.html'%srv.server_port)
    pg.wait_for_function("typeof G!=='undefined'&&G&&document.getElementById('loading').hidden",timeout=100000)
    return b,pg,errs
def save(pg,js,path):
    d=pg.evaluate(js); open(path,'wb').write(base64.b64decode(d.split(',')[1]))
