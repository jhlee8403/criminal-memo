from pathlib import Path
import fitz,numpy as np,json,os,hashlib
ROOT=Path(__file__).resolve().parents[1];OUT=Path(os.environ.get('CM_REAL_HISTORY_OUT','/workspace/history-real-final'));report=json.loads((OUT/'safe-browser-report.json').read_text());assert report['passed'];template=fitz.open(ROOT/'templates/형사메모(1).pdf');count=0
BOX=fitz.Rect(340,130,511,236)
def check(ok,msg):
 global count
 if not ok:raise AssertionError(msg)
 count+=1
def pixels(p,clip=None):
 a=p.get_pixmap(matrix=fitz.Matrix(3,3),clip=clip,alpha=False);return np.frombuffer(a.samples,np.uint8).reshape(a.height,a.width,a.n)
for c in report['cases']:
 doc=fitz.open(OUT/(c['id']+'.pdf'));private=json.loads((OUT/(c['id']+'-private.json')).read_text());expected=private['text']
 check(len(doc)==2,c['id']+' two pages');check(''.join(doc[0].get_text(clip=BOX).split())==''.join(expected.split()),c['id']+' exact text and correct defendant')
 spans=[s for b in doc[0].get_text('dict',clip=BOX)['blocks']for l in b.get('lines',[])for s in l['spans']]
 check(all(s['color']==0xff0000 for s in spans),c['id']+' red');check(all(BOX.contains(fitz.Rect(s['bbox'])) for s in spans),c['id']+' inside box')
 if c['phase']!='older-reference':check(len(expected.splitlines())==1 and expected.startswith('1.')and ':'not in expected and not any(ch.isdigit() for ch in expected[2:]),c['id']+' one pending entry without dates/colon')
 check(doc[1].read_contents()==template[1].read_contents()and doc[1].get_text('dict')==template[1].get_text('dict'),c['id']+' second page content unchanged');check(np.array_equal(pixels(doc[1]),pixels(template[1])),c['id']+' second page pixels unchanged')
 # These contain real names and are kept outside the repository.
 doc[0].get_pixmap(matrix=fitz.Matrix(3,3),clip=fitz.Rect(334,104,516,242)).save(OUT/(c['id']+'-private-records.png'))
for suffix in ['text','ocr']:
 before=fitz.open(OUT/('before-'+suffix+'.pdf'));after=fitz.open(OUT/('after-'+suffix+'.pdf'))
 check(np.array_equal(pixels(before[0]),pixels(after[0])),suffix+' before/after first page identical: only warnings changed')
 check(np.array_equal(pixels(before[1]),pixels(after[1])),suffix+' before/after second page identical')
result={'checksPassed':count,'actualPDFsVerified':len(report['cases']),'realSourceCount':1,'htmlSHA256':report['htmlSHA256'],'baselineAttributionReproduced':False,'olderReferenceAttributionReproduced':True,'windowsEdge104Verified':False,'templateSHA256':hashlib.sha256((ROOT/'templates/형사메모(1).pdf').read_bytes()).hexdigest()};(OUT/'safe-pdf-report.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))
