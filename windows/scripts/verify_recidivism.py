"""Independent rendering checks; never copy real indictment contents into a report."""
from pathlib import Path
import fitz,numpy as np,json,os,subprocess,hashlib
ROOT=Path(__file__).resolve().parents[1];OUT=Path(os.environ.get('CM_RECID_ARTIFACTS','/tmp/recidivism-output'));r=json.loads((OUT/'browser-report.json').read_text());assert r['passed']
source=ROOT/'templates/형사메모(1).pdf';template=fitz.open(source);old=fitz.open(stream=subprocess.check_output(['git','show','0fc3adb:windows/templates/형사메모(1).pdf'],cwd=ROOT.parent),filetype='pdf');count=0
RECORD=fitz.Rect(339,128,512,238);CELL=fitz.Rect(335.22,124.784,516.442,242.495);MARK=fitz.Rect(105,489,168,509)
def check(ok,msg):
 global count
 if not ok:raise AssertionError(msg)
 count+=1
def pix(p,scale=2):
 q=p.get_pixmap(matrix=fitz.Matrix(scale,scale),alpha=False);return np.frombuffer(q.samples,np.uint8).reshape(q.height,q.width,q.n)
check(len(template)==2,'new original two pages');check(hashlib.sha256(source.read_bytes()).hexdigest()=='79e17a5375a286f23b383ae95752b0b8247c98b5b7d5d05396f1ba78b22d92df','exact uploaded source')
changes=[]
for i,rect in enumerate([fitz.Rect(474,549,517,561),fitz.Rect(475,58,518,70)]):
 a,b=pix(old[i],4),pix(template[i],4);check(old[i].rect==template[i].rect and old[i].rotation==template[i].rotation,'template size/rotation same')
 allowed=np.zeros(a.shape[:2],bool);allowed[int(rect.y0*4):int(rect.y1*4),int(rect.x0*4):int(rect.x1*4)]=True
 diff=np.any(a!=b,2);check(np.count_nonzero(diff&~allowed)==0,'only evidence caption pixels changed page '+str(i+1));changes.append(int(diff.sum()))
 for label,d in [('old',old),('new',template)]:d[i].get_pixmap(matrix=fitz.Matrix(5,5),clip=rect+(-3,-3,3,3)).save(OUT/f'template-{label}-caption-{i+1}.png')

def verify(c,private=False):
 d=fitz.open(OUT/c['file']);p=d[0]
 check(len(d)==2,c['id']+': exactly two pages');check(d[1].rect==template[1].rect and d[1].read_contents()==template[1].read_contents(),c['id']+': new second original stream/size')
 check(d[1].get_text('dict')==template[1].get_text('dict') and np.array_equal(pix(d[1]),pix(template[1])),c['id']+': original second text/coordinates/pixels')
 spans=[s for b in p.get_text('dict',clip=RECORD)['blocks']for l in b.get('lines',[])for s in l['spans']]
 actual=''.join(p.get_text(clip=RECORD).split());text=c.get('text')
 if private:
  y,m,day=c['dates'][0].split('-');label='집행종료'if c['types'][0]=='executionEnd'else'가석방 경과';text=f'1.누범: {int(y)}. {int(m)}. {int(day)}. {label}'
 check(actual==''.join(text.split()),c['id']+': exact numbered date/type/owner record text')
 check(all(s['color']==0xff0000 for s in spans),c['id']+': red records only')
 check(all(CELL.contains(fitz.Rect(s['bbox']))for s in spans),c['id']+': all text inside record cell; normal column untouched')
 glyphs=[]
 for span in p.get_texttrace():
  for ch in span['chars']:
   if chr(ch[0])in'OX'and MARK.contains(fitz.Point(ch[2])):glyphs.append((ch[2][0],chr(ch[0]),span['color']))
 glyphs.sort();check(''.join(g[1]for g in glyphs)==c['seq'].replace(' ',''),c['id']+': ordered disqualification OX')
 check(all(g[2]==((1,0,0)if g[1]=='O'else(0,0,0))for g in glyphs),c['id']+': independent red O/black X')
 check(not[s for s in p.get_drawings()if s['color']==(1,0,0)and fitz.Rect(s['rect']).intersects(MARK)],c['id']+': no case-level ellipse')
 if c['seq'].startswith(' ')and glyphs:check(glyphs[0][0]>128,c['id']+': retained leading unknown slot')
 check(c['recordCount']==sum(1 for line in text.splitlines()if line),c['id']+': text and confirmed records agree')
 if not private:
  check(set(i for i,s in enumerate(c['statuses'])if s=='yes')==set(i for i,s in enumerate(c['seq'])if s=='O'),c['id']+': only confirmed defendants have O')
  control=fitz.open(OUT/(c['id']+'-control.pdf'));a,b=pix(control[0],3),pix(p,3);allowed=np.zeros(a.shape[:2],bool)
  for rect in [RECORD,MARK]:allowed[int(rect.y0*3):int(rect.y1*3),int(rect.x0*3):int(rect.x1*3)]=True
  check(np.count_nonzero(np.any(a!=b,2)&~allowed)==0,c['id']+': all other output pixels unchanged')
  if c['id']in['execution','parole','many','dense']:
   p.get_pixmap(matrix=fitz.Matrix(4,4),clip=CELL).save(OUT/(c['id']+'-records.png'))
  if c['id']in['OO','OX','XO','XX','_OX']:
   p.get_pixmap(matrix=fitz.Matrix(4,4),clip=fitz.Rect(105,488,239,530)).save(OUT/(c['id']+'-marks.png'))
  if c['id']=='execution':p.get_pixmap(matrix=fitz.Matrix(1.5,1.5)).save(OUT/'first-page.png');d[1].get_pixmap(matrix=fitz.Matrix(1.5,1.5)).save(OUT/'second-page.png')
 if c['id']=='dense':check(min(s['size']for s in spans)<11,'dense records auto-shrink without omission')
 return len(spans)
layout=json.loads((OUT/'layout-report.json').read_text());r['cases'].append(layout)
for c in r['cases']:verify(c)
for c in r['realSamples']:verify(c,True)
if r['realSamples']:
 check(r['realSamples'][0]['dates']==['2025-10-31'],'real first sample correct end date only')
 check(r['realSamples'][1]['dates']==['2025-09-24'],'real second sample correct expiry date only')
 check(r['realSamples'][1]['historyPages']==[[1,2]],'real history spans both extracted pages')
check(not subprocess.check_output(['git','diff','0fc3adb','--','windows/src/storage.js','windows/src/batch.js','windows/src/first-hearing.js','windows/src/batch-save.js','windows/scripts/build.mjs','windows/vendor'],cwd=ROOT.parent),'storage/hearing/OCR assets/build unchanged')
result={'checksPassed':count,'pdfsVerified':len(r['cases'])*2+len(r['realSamples']),'realSampleCount':len(r['realSamples']),'templateChangedPixelsAt4x':changes,'templateSHA256':hashlib.sha256(source.read_bytes()).hexdigest(),'htmlSHA256':r['htmlSHA256'],'windowsEdge104Verified':False,'originalSamplesCommitted':False}
(OUT/'pdf-report.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))
