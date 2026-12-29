"""Print every practice page to PDF with Chrome and make the small preview pictures.
Run while `npx vite --port 5199` is up:  python3 tools/make_practice.py"""
import subprocess, glob, os, re
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
from playwright.sync_api import sync_playwright
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'practice'); os.makedirs(OUT, exist_ok=True)
src = ''.join(open(os.path.join(os.path.dirname(__file__), '..', 'src', 'lessons', f)).read() for f in ('a.js', 'b.js'))
ids = re.findall(r"^  id: '([\w-]+)'", src, re.M)
jobs = [(i, f'{n+1:02d}-{i}') for n, i in enumerate(ids)] + [('all', 'inkwell-workbook')]
def run(part):
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome', headless=True)
        for i, name in part:
            pg = b.new_page(); pg.on('pageerror', lambda e: print('ERR', i, e))
            pg.goto(f'http://localhost:5199/sheet.html?l={i}'); pg.wait_for_function("document.body.dataset.ready==='1'", timeout=40000)
            f = f'{OUT}/{name}.pdf'; pg.pdf(path=f, prefer_css_page_size=True, print_background=True); pg.close()
            subprocess.run(['pdftoppm', '-r', '60', '-png', *(['-l', '1'] if i == 'all' else []), f, f'/tmp/ink-{name}'], check=True)
            for q in sorted(glob.glob(f'/tmp/ink-{name}-*.png')):
                k = int(q.rsplit('-', 1)[1][:-4]); im = Image.open(q).convert('RGB'); im.save(f'{OUT}/{name}-{k}.webp', quality=82); os.remove(q)
        b.close()
parts = [jobs[-1:]] + [jobs[k:-1:3] for k in range(3)]
with ThreadPoolExecutor(4) as ex: list(ex.map(run, parts))
print(len(jobs), 'PDFs,', sum(os.path.getsize(f) for f in glob.glob(OUT + '/*')) // 1024, 'KB in total')
