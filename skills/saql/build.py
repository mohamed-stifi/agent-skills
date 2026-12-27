"""Build a product from C++17. No downloads, external libraries or installation."""
import hashlib, json, math, os, pathlib, re, shutil, subprocess, sys, tempfile
from pathlib import Path
root=Path(__file__).resolve().parent
from native import render,digest
if sys.byteorder!='little': raise SystemExit('Little-endian build machine required')
if sys.argv[1:]: raise SystemExit('Usage: python build.py')
source=root/'product.cpp'
out=root/'generated'
out.mkdir(exist_ok=True)
for old in ['build.json','browser.json','PASS.json']:
    (out/old).unlink(missing_ok=True)
if not source.exists(): raise SystemExit('Create product.cpp for the requested object first. Read SKILL.md.')
cxx=os.getenv('CXX') or next((shutil.which(k) for k in ['c++','g++','clang++','cl','zig'] if shutil.which(k)),None)
if not cxx: raise SystemExit('C++17 compiler unavailable. Set CXX to the executable path. No build claimed.')
def compile_cpp(source,d):
    exe=Path(d)/(source.stem+('.exe' if os.name=='nt' else ''))
    compiler=Path(cxx).stem.lower()
    if compiler=='cl':
        args=['/nologo','/std:c++17','/EHsc','/I'+str(root),str(source),'/Fe:'+str(exe)]
    else:
        args=(['c++'] if compiler=='zig' else [])+['-std=c++17','-O2','-I',str(root),str(source),'-o',str(exe)]
    subprocess.run([cxx,*args],cwd=d,check=True)
    return exe
with tempfile.TemporaryDirectory(dir=root) as d:
    exe=compile_cpp(source,d)
    data=json.loads(subprocess.check_output([str(exe)],cwd=d))
def require(value,msg):
    if not value: raise SystemExit(msg)
ids=set()
triangles=vertices=0
for p in data['parts']:
    name=p['id']
    require(re.fullmatch('[a-zA-Z0-9_-]+',name) and name not in ids,'Invalid or duplicate part id')
    require(not name.startswith('probe_'),'Calibration geometry cannot be delivered')
    ids.add(name)
    v=p['vertices'];i=p['indices']
    require(v and len(v)%6==0 and all(map(math.isfinite,v)),'Invalid vertex data')
    require(i and len(i)%3==0 and min(i)>=0 and max(i)<len(v)//6,'Invalid triangles')
    require(0<=p['color']<=0xffffff and all(0<=p[k]<=1 for k in ('rough','metal')),'Invalid material')
    require(all(abs(sum(x*x for x in v[j:j+3])-1)<.002 for j in range(3,len(v),6)),'Normals must be unit vectors')
    vertices+=len(v)//6;triangles+=len(i)//3
require(ids and triangles,'Empty mesh')
def encode(x): return json.dumps(x,allow_nan=False,separators=(',',':'))
data['build']=hashlib.sha256(encode(data).encode()).hexdigest()[:16]
with tempfile.TemporaryDirectory(dir=root) as d:
    assets=render(root,compile_cpp(root/'engine/render.cpp',d),data,out)
(out/'scene.js').write_text('window.SAQL_SCENE='+encode(data)+';\n',encoding='utf8')
report=dict(input=source.name,compiler=Path(cxx).name,build=data['build'],parts=sorted(ids),vertices=vertices,triangles=triangles)
report['assets']=assets
report['sources']={k:digest((root/k).read_bytes()) for k in ['product.cpp','views.json','engine/saql.hpp','engine/render.cpp','engine/viewer.js','native.py','build.py','generated/scene.js']}
(out/'build.json').write_text(json.dumps(report,indent=2),encoding='utf8')
print(encode(report))
