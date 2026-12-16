from pathlib import Path
import fitz,numpy as np,json,os,hashlib,subprocess
ROOT=Path(__file__).resolve().parents[1];OUT=Path(os.environ.get('CM_INDIVIDUAL_ARTIFACTS','/tmp/individual-laws-proof'));r=json.loads((OUT/'browser-report.json').read_text());assert r['passed'];original=fitz.open(ROOT/'templates/형사메모(1).pdf');RECORD=fitz.Rect(340,130,511,236);count=0

def check(ok,msg):
 global count
 if not ok:raise AssertionError(msg)
 count+=1

def pix(page,scale=3):
 p=page.get_pixmap(matrix=fitz.Matrix(scale,scale),alpha=False);return np.frombuffer(p.samples,np.uint8).reshape(p.height,p.width,p.n)

for c in r['cases']:
 d=fitz.open(OUT/(c['id']+'-after.pdf'));before=fitz.open(OUT/(c['id']+'-before.pdf'));p=d[0]
 check(len(d)==2,c['id']+' exactly two pages')
 check(d[1].read_contents()==original[1].read_contents() and d[1].get_text('dict')==original[1].get_text('dict'),c['id']+' second page content/fonts/coordinates exact')
 check(np.array_equal(pix(d[1]),pix(original[1])),c['id']+' second page pixels exact')
 text=p.get_text(clip=RECORD);check(''.join(text.split())==''.join(c['text'].split()),c['id']+' complete numbered per-defendant record text')
 spans=[s for b in p.get_text('dict',clip=RECORD)['blocks']for l in b.get('lines',[])for s in l['spans']]
 check(all(s['color']==0xff0000 for s in spans),c['id']+' record text red')
 check(all(RECORD.contains(fitz.Rect(s['bbox']))for s in spans),c['id']+' text inside original records box')
 a,b=pix(before[0]),pix(p);allowed=np.zeros(a.shape[:2],bool);allowed[int(RECORD.y0*3)-2:int(np.ceil(RECORD.y1*3))+2,int(RECORD.x0*3)-2:int(np.ceil(RECORD.x1*3))+2]=True
 check(np.count_nonzero(np.any(a!=b,2)&~allowed)==0,c['id']+' all other first-page pixels unchanged including O/X/triangle, dates and check notes')
 if not c['changed']:check(np.array_equal(a,b),c['id']+' unchanged complete input has identical whole first page')
 if c['id']in['two-first','two-second','three','missing-first','missing-middle','mixed-marks']:
  p.get_pixmap(matrix=fitz.Matrix(3,3),clip=fitz.Rect(334,104,516,242)).save(OUT/(c['id']+'-records.png'))
 if c['id']=='mixed-marks':p.get_pixmap(matrix=fitz.Matrix(5,5),clip=fitz.Rect(100,486,171,510)).save(OUT/'mixed-marks.png');p.get_pixmap(matrix=fitz.Matrix(1.5,1.5)).save(OUT/'first-page.png');d[1].get_pixmap(matrix=fitz.Matrix(1.5,1.5)).save(OUT/'second-page.png')
 if c['id']=='missing-first':before[0].get_pixmap(matrix=fitz.Matrix(3,3),clip=fitz.Rect(334,104,516,242)).save(OUT/'missing-first-before-records.png')
check(not subprocess.check_output(['git','diff','ad7c083','--','windows/src/services.js','windows/src/mark-layout.js','windows/src/date-display.js','windows/src/first-hearing.js','windows/src/charge-check-notes.js','windows/src/app.js','windows/src/storage.js','windows/src/batch.js','windows/templates','windows/scripts/build.mjs','windows/vendor'],cwd=ROOT.parent),'renderer/layout/date/OCR/UI/template/storage/build sources unchanged')
result={'checksPassed':count,'pdfsVerified':len(r['cases'])*2,'htmlSHA256':r['htmlSHA256'],'windowsEdge104Verified':False,'templateSHA256':hashlib.sha256((ROOT/'templates/형사메모(1).pdf').read_bytes()).hexdigest()};(OUT/'pdf-report.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))
