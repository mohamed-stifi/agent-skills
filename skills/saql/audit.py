"""Checks the actual site tree, including images never requested during the journey."""
import json,re
from native import digest
from pathlib import Path
root=Path(__file__).resolve().parent
folder=root/'generated'
def check(ok,reason):
    if not ok: raise SystemExit('FAIL: '+reason)
def audit():
    check((folder/'build.json').exists(),'run python build.py first')
    report=json.loads((folder/'build.json').read_text('utf8'))
    allowed={'generated/'+name:info['sha256'] for name,info in report['assets'].items()}
    check('generated/hero.png' in allowed and len(allowed)>1,'missing native hero or catalog')
    for rel,sha in {**report['sources'],**allowed}.items():
        p=root/rel
        check(p.is_file() and digest(p.read_bytes())==sha,'missing or stale source/render '+rel)
    for path in root.rglob('*'):
        rel=path.relative_to(root).as_posix()
        if any(x in path.parts for x in ('.git','.venv','node_modules','__pycache__')):continue
        check(not path.is_symlink(),'link outside site manifest '+rel)
        if not path.is_file(): continue
        ext=path.suffix.lower()
        if ext in {'.png','.webp','.jpg','.jpeg','.gif','.avif','.bmp','.ico','.tif','.tiff','.heic','.svg','.apng','.jxl','.webm','.mp4','.mov'}:
            check(rel in allowed,'untracked image or video '+rel)
        if ext in {'.html','.htm','.css','.js','.mjs','.jsx','.ts','.tsx'} and rel!='generated/scene.js':
            source=path.read_text('utf8')
            check(not re.search(r'data\s*:\s*(?:image|video)/|<image\b|<video\b|<picture\b[^>]*src=',source,re.I),'embedded image or video '+rel)
            for url in re.findall(r'url\(\s*["\x27]?([^"()\s\x27]+)',source,re.I):
                if url.startswith('#') or re.search(r'\.(?:woff2?|ttf|otf)(?:\?|$)',url,re.I): continue
                check((path.parent/url).resolve() in {(root/x).resolve() for x in allowed},'untracked CSS url '+url)
    return report
if __name__=='__main__':
    print('Native asset audit OK:',list(audit()['assets']))
