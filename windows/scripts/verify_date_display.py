from pathlib import Path
import fitz,numpy as np,json,os,subprocess,hashlib
ROOT=Path(__file__).resolve().parents[1];OUT=Path(os.environ.get('CM_DATE_ARTIFACTS','/tmp/date-display-proof'));r=json.loads((OUT/'browser-report.json').read_text());assert r['passed']
template=fitz.open(ROOT/'templates/형사메모(1).pdf');count=0
BOX={'filing':fitz.Rect(231,247,461,267),'hearing':fitz.Rect(34,573,101,617),'records':fitz.Rect(339,128,512,238)}
def check(ok,msg):
 global count
 if not ok:raise AssertionError(msg)
 count+=1
def pix(p):
 q=p.get_pixmap(matrix=fitz.Matrix(3,3),alpha=False);return np.frombuffer(q.samples,np.uint8).reshape(q.height,q.width,q.n)
for c in r['cases']:
 docs={v:fitz.open(OUT/(c['id']+'-'+v+'.pdf'))for v in ['before','after']};p=docs['after'][0]
 for v,d in docs.items():
  check(len(d)==2,c['id']+v+': two pages')
  check(d[1].read_contents()==template[1].read_contents() and d[1].get_text('dict')==template[1].get_text('dict'),c['id']+v+': second stream/text preserved')
  check(np.array_equal(pix(d[1]),pix(template[1])),c['id']+v+': second pixels preserved')
 check(p.get_text(clip=BOX['filing']).strip()==c['expected'][0],c['id']+': filing exact format')
 check(p.get_text(clip=BOX['hearing']).strip().splitlines()==[c['expected'][1],'10:00'],c['id']+': hearing date and time on two lines')
 check(p.get_text(clip=BOX['records']).strip()=='1.누범: '+c['expected'][2]+' 집행종료',c['id']+': recidivism date exact format')
 check(c['storedDataUnchanged'] and c['decisionsUnchanged'] and c['screenDatesMatch'] and c['previewBytesMatchDownload'],c['id']+': screen/storage/calculations match baseline')
 a,b=pix(docs['before'][0]),pix(p);allowed=np.zeros(a.shape[:2],bool)
 for rr in BOX.values():allowed[int(rr.y0*3):int(rr.y1*3),int(rr.x0*3):int(rr.x1*3)]=True
 check(np.count_nonzero(np.any(a!=b,2)&~allowed)==0,c['id']+': only date output areas change; all markers preserved')
 if c['id']=='zeroes':
  for version,d in docs.items():
   d[0].get_pixmap(matrix=fitz.Matrix(1.5,1.5)).save(OUT/('date-'+version+'-page.png'))
   for key,rect in BOX.items():d[0].get_pixmap(matrix=fitz.Matrix(4,4),clip=rect).save(OUT/('date-'+version+'-'+key+'.png'))
check(not subprocess.check_output(['git','diff','1b49ac2','--','windows/src/core.js','windows/src/batch.js','windows/src/batch-save.js','windows/src/storage.js','windows/src/mark-layout.js','windows/templates','windows/scripts/build.mjs'],cwd=ROOT.parent),'extraction/age/rules/storage/templates/build unchanged')
old=subprocess.check_output(['git','show','1b49ac2:windows/src/recidivism.js'],cwd=ROOT.parent).decode();new=(ROOT/'src/recidivism.js').read_text().replace("import {formatMemoDate} from './date-display.js';\n",'')
check(old.split('export function recidivismText')[0]==new.split('export function recidivismText')[0],'recidivism extraction, storage, OX byte-identical')
oldH=subprocess.check_output(['git','show','1b49ac2:windows/src/first-hearing.js'],cwd=ROOT.parent).decode();newH=(ROOT/'src/first-hearing.js').read_text().replace("import {formatMemoDate} from './date-display.js';\n",'')
check(oldH.split('  const [y,m,d]=date.split')[0]==newH.split('  return {text:`${formatMemoDate')[0],'hearing normalization and validation byte-identical')
result={'checksPassed':count,'pdfsVerified':len(r['cases'])*2,'htmlSHA256':r['htmlSHA256'],'windowsEdge104Verified':False};(OUT/'pdf-report.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))
