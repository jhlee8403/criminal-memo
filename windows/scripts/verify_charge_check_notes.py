from pathlib import Path
import fitz,numpy as np,json,os,subprocess,hashlib
ROOT=Path(__file__).resolve().parents[1];OUT=Path(os.environ.get('CM_CHECK_ARTIFACTS','/tmp/charge-check-proof'));r=json.loads((OUT/'browser-report.json').read_text());assert r['passed']
original=fitz.open(ROOT/'templates/형사메모(1).pdf');CELL=fitz.Rect(390.510,484.270,478.063,532.577);INNER=fitz.Rect(394.510,488.270,474.063,528.577);RIGHT=fitz.Rect(478.063,484.270,565.496,532.577);count=0

def check(ok,msg):
 global count
 if not ok:raise AssertionError(msg)
 count+=1
def pix(p,scale=3,clip=None):
 q=p.get_pixmap(matrix=fitz.Matrix(scale,scale),alpha=False,clip=clip);return np.frombuffer(q.samples,np.uint8).reshape(q.height,q.width,q.n)

def verify(path,want):
 d=fitz.open(path);p=d[0]
 check(len(d)==2,path.name+': two pages')
 check(d[1].read_contents()==original[1].read_contents()and d[1].get_text('dict')==original[1].get_text('dict'),path.name+': original second-page content/fonts/coordinates')
 check(np.array_equal(pix(d[1]),pix(original[1])),path.name+': original second page pixels')
 text=p.get_text(clip=CELL).strip();lines=text.splitlines()
 check(text.split()==want,path.name+': exact ordered deduplicated four-character tokens')
 check('공연음란' not in text,path.name+': superseded wording never appears')
 spans=[s for b in p.get_text('dict',clip=CELL)['blocks']for l in b.get('lines',[])for s in l['spans']]
 check(all(s['color']==0xff0000 for s in spans),path.name+': all note text red')
 check(all(INNER.contains(fitz.Rect(s['bbox']))for s in spans),path.name+': all outlines inside padded left cell')
 for line in lines:check(all(token in want and len(token)==4 for token in line.split()),path.name+': no token splits')
 traces=[s for s in p.get_texttrace()if any(CELL.contains(fitz.Point(ch[2]))for ch in s['chars'])]
 for s in traces:check(abs(s['chars'][0][2][0]-INNER.x0)<.001,path.name+': every line starts at same left x')
 if len(want)==1:check(all(abs(s['size']-11)<.001 for s in spans),path.name+': singleton remains readable, not centered/shrunken')
 check(np.array_equal(pix(p,clip=RIGHT),pix(original[0],clip=RIGHT)),path.name+': right-hand blank cell unchanged')
 return d
for c in r['cases']:
 d=verify(OUT/(c['id']+'-after.pdf'),c['want']);before=fitz.open(OUT/(c['id']+'-before.pdf'));a,b=pix(before[0]),pix(d[0]);allowed=np.zeros(a.shape[:2],bool)
 allowed[int(CELL.y0*3):int(np.ceil(CELL.y1*3)),int(CELL.x0*3):int(np.ceil(CELL.x1*3))]=True
 check(np.count_nonzero(np.any(a!=b,2)&~allowed)==0,c['id']+': every pixel outside target cell unchanged, including all dates/records/markers')
 if c['id']in['public','drugs','all','legacy-marks','none']:
  d[0].get_pixmap(matrix=fitz.Matrix(4,4),clip=fitz.Rect(330,480,568,536)).save(OUT/(c['id']+'-notes.png'))
 if c['id']=='legacy-marks':d[0].get_pixmap(matrix=fitz.Matrix(1.5,1.5)).save(OUT/'first-page.png');d[1].get_pixmap(matrix=fitz.Matrix(1.5,1.5)).save(OUT/'second-page.png')
for c in r['uploads']:verify(OUT/c['file'],c['want'])
check(not subprocess.check_output(['git','diff','b9fd707','--','windows/src/core.js','windows/src/recidivism.js','windows/src/date-display.js','windows/src/first-hearing.js','windows/src/mark-layout.js','windows/src/app.js','windows/src/batch.js','windows/src/storage.js','windows/templates','windows/scripts/build.mjs','windows/vendor'],cwd=ROOT.parent),'extraction/rules/dates/OCR/UI/template/build unchanged')
result={'checksPassed':count,'pdfsVerified':len(r['cases'])*2+len(r['uploads']),'cellBounds':list(CELL),'textBounds':list(INNER),'htmlSHA256':r['htmlSHA256'],'windowsEdge104Verified':False};(OUT/'pdf-report.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))
