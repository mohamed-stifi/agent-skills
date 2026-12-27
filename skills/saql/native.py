"""C++ renders the final RGBA samples. Python packages those bytes losslessly."""
import json,hashlib,math,struct,subprocess,zlib,re
from pathlib import Path
from array import array
def digest(x): return hashlib.sha256(x).hexdigest()
def chunk(tag,data):
    return struct.pack('>I',len(data))+tag+data+struct.pack('>I',zlib.crc32(tag+data))
def png(w,h,rgba):
    stride=4*w
    if len(rgba)!=stride*h: raise ValueError('Incomplete render')
    rows=b''.join(b'\0'+rgba[y:y+stride] for y in range(0,len(rgba),stride))
    return (b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,6,0,0,0))+
            chunk(b'IDAT',zlib.compress(rows,7))+chunk(b'IEND',b''))
def render(root,exe,scene,out):
    views=json.loads((root/'views.json').read_text('utf8'))
    if 'hero' not in views or len(views)<2:raise ValueError('Define hero and each sellable variant in views.json')
    ids={p['id'] for p in scene['parts']}
    records={}
    for name,cfg in views.items():
        if not re.fullmatch('[A-Za-z0-9_-]+',name): raise ValueError('View id')
        unknown=set(cfg)-{'size','yaw','pitch','distance','colors','parts','progress','omit'}
        if unknown: raise ValueError(str(unknown))
        w,h=cfg.get('size',[768,768])
        if not(64<=w<=3072 and 64<=h<=3072): raise ValueError('Size 64..3072')
        colors=cfg.get('colors',{});transforms=cfg.get('parts',{});omit=cfg.get('omit',[])
        if (set(colors)|set(omit)|set(transforms))-ids: raise ValueError('Unknown mesh id for '+name)
        parts=[p for p in scene['parts'] if p['id'] not in omit]
        buf=bytearray(struct.pack('<IIIfff',w,h,len(parts),cfg.get('yaw',0),cfg.get('pitch',0),cfg.get('distance',4)))
        for p in parts:
            n=len(p['vertices'])//6
            c=colors.get(p['id'],p['color'])
            if isinstance(c,str):c=int(c.lstrip('#'),16)
            progress=transforms.get(p['id'],cfg.get('progress',0))
            buf.extend(struct.pack('<III13f',n,len(p['indices']),c,p['rough'],p['metal'],*p['pivot'],*p['travel'],*p['axis'],p['angle'],progress))
            buf.extend(array('f',p['vertices']).tobytes())
            detail=p.get('detail')
            if detail is not None:
                if len(detail)!=n*4:raise ValueError('Expected AO, tint, u, v per vertex')
                buf.extend(array('f',(v for i in range(0,len(detail),4) for v in (detail[i]/255.,detail[i+1]/180.))).tobytes())
            else:buf.extend(struct.pack('<ff',1,1)*n)
            buf.extend(array('I',p['indices']).tobytes())
        rgba=subprocess.run([str(exe)],input=buf,stdout=subprocess.PIPE,check=True).stdout
        file=out/(name+'.png')
        content=png(w,h,rgba);file.write_bytes(content)
        records[file.name]=dict(sha256=digest(content),size=[w,h],view=name,renderer='engine/render.cpp')
    return records
