from pathlib import Path
import fitz,numpy as np,json,os,hashlib
ROOT=Path(__file__).resolve().parents[1];OUT=Path(os.environ.get('CM_ARTICLE_REAL_OUT','/workspace/article-real-final'));report=json.loads((OUT/'safe-browser-report.json').read_text());assert report['passed'];template=fitz.open(ROOT/'templates/형사메모(1).pdf');count=0;BOX=fitz.Rect(340,130,511,236)
def check(ok,msg):
 global count
 if not ok:raise AssertionError(msg)
 count+=1
def pixels(p,clip=None):
 a=p.get_pixmap(matrix=fitz.Matrix(3,3),clip=clip,alpha=False);return np.frombuffer(a.samples,np.uint8).reshape(a.height,a.width,a.n)
for c in report['cases']:
 doc=fitz.open(OUT/(c['id']+'.pdf'));private=json.loads((OUT/(c['id']+'-private.json')).read_text());expected=private['text']
 check(len(doc)==2,c['id']+' exact two pages');check(''.join(doc[0].get_text(clip=BOX).split())==''.join(expected.split()),c['id']+' full correct record text')
 spans=[s for b in doc[0].get_text('dict',clip=BOX)['blocks']for l in b.get('lines',[])for s in l['spans']]
 check(all(s['color']==0xff0000 for s in spans),c['id']+' records red');check(all(BOX.contains(fitz.Rect(s['bbox']))for s in spans),c['id']+' record content inside original box')
 if c['phase']=='after':
  names=[d['name']for d in private['entry']['draft']['defendants']];wanted=f'1.피고인 {names[0]} 후단경합: 2025.10.13.확정\n2.피고인 {names[1]} 후단경합: 2025.10.17.확정'
  check(expected==wanted,c['id']+' exact defendant order and finality dates (not sentencing)')
 check(doc[1].read_contents()==template[1].read_contents()and doc[1].get_text('dict')==template[1].get_text('dict'),c['id']+' second page content identical');check(np.array_equal(pixels(doc[1]),pixels(template[1])),c['id']+' second page pixels identical')
 doc[0].get_pixmap(matrix=fitz.Matrix(3,3),clip=fitz.Rect(334,104,516,242)).save(OUT/(c['id']+'-private-records.png'))
for suffix in ['text','ocr']:
 before=fitz.open(OUT/('before-'+suffix+'.pdf'));after=fitz.open(OUT/('after-'+suffix+'.pdf'));a,b=pixels(before[0]),pixels(after[0]);mask=np.zeros(a.shape[:2],bool);mask[130*3-2:236*3+2,340*3-2:511*3+2]=True
 check(np.count_nonzero(np.any(a!=b,2)&~mask)==0,suffix+' all first-page pixels outside records unchanged');check(np.array_equal(pixels(before[1]),pixels(after[1])),suffix+' second page unchanged')
result={'checksPassed':count,'actualPDFsVerified':len(report['cases']),'realSourceCount':1,'htmlSHA256':report['htmlSHA256'],'windowsEdge104Verified':False,'templateSHA256':hashlib.sha256((ROOT/'templates/형사메모(1).pdf').read_bytes()).hexdigest()};(OUT/'safe-pdf-report.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))
