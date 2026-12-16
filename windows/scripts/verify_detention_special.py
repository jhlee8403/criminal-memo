from pathlib import Path
import fitz,numpy as np,json,os,hashlib,subprocess
ROOT=Path(__file__).resolve().parents[1];OUT=Path(os.environ.get('CM_DETENTION_ARTIFACTS','/tmp/detention-proof'));r=json.loads((OUT/'browser-report.json').read_text());assert r['passed'];original=fitz.open(ROOT/'templates/형사메모(1).pdf');BOX=fitz.Rect(537,48,562,70);MANDATORY=fitz.Rect(105,509,168,528);count=0;font_sizes={}
def check(ok,msg):
 global count
 if not ok:raise AssertionError(msg)
 count+=1
def pix(p,scale=3):
 q=p.get_pixmap(matrix=fitz.Matrix(scale,scale),alpha=False);return np.frombuffer(q.samples,np.uint8).reshape(q.height,q.width,q.n)
for c in r['cases']:
 d=fitz.open(OUT/(c['id']+'-after.pdf'));old=fitz.open(OUT/(c['id']+'-before.pdf'));p=d[0]
 check(len(d)==2,c['id']+' exactly two pages')
 check(d[1].read_contents()==original[1].read_contents()and d[1].get_text('dict')==original[1].get_text('dict'),c['id']+' second page content/font/coordinates exact')
 check(np.array_equal(pix(d[1]),pix(original[1])),c['id']+' second page image exact')
 chars=[];mandatory=[];sizes=[]
 for span in p.get_texttrace():
  for ch in span['chars']:
   text=chr(ch[0]);point=fitz.Point(ch[2])
   if BOX.contains(point)and not text.isspace():chars.append((point.x,text,span['color'],ch[3],point.y));sizes.append(span['size'])
   if MANDATORY.contains(point)and text in'OX':mandatory.append((point.x,text,span['color']))
 chars.sort();mandatory.sort();expected=''.join(c['labels']).replace(' ','')
 check(''.join(ch[1]for ch in chars)==expected,c['id']+' full ordered atomic tokens, no omission')
 check(all(ch[2]==((1.,0.,0.)if ch[1]=='O'else(0.,0.,0.))for ch in chars),c['id']+' red O and entirely black X/parentheses/Korean suffix')
 check(all(BOX.contains(fitz.Rect(ch[3]))for ch in chars),c['id']+' every token character inside original value box')
 check(not chars or max(ch[4]for ch in chars)-min(ch[4]for ch in chars)<.001,c['id']+' one baseline, no token line breaks')
 check(''.join(ch[1]for ch in mandatory)==c['mandatory'].replace(' ',''),c['id']+' PDF mandatory glyphs follow independent reasons')
 check(all(ch[2]==((1.,0.,0.)if ch[1]=='O'else(0.,0.,0.))for ch in mandatory),c['id']+' mandatory glyph colors')
 if any(len(t)>1 for t in c['labels']):
  at=0;previous=None
  for token in c['labels']:
   if token==' ':continue
   part=chars[at:at+len(token)];at+=len(token)
   if previous is not None:check(fitz.Rect(previous[3]).x1<fitz.Rect(part[0][3]).x0,c['id']+' visible gap between defendant units')
   previous=part[-1]
 a,b=pix(old[0]),pix(p);allowed=np.zeros(a.shape[:2],bool)
 for rect in[BOX,MANDATORY]:allowed[int(rect.y0*3)-2:int(np.ceil(rect.y1*3))+2,int(rect.x0*3)-2:int(np.ceil(rect.x1*3))+2]=True
 check(np.count_nonzero(np.any(a!=b,2)&~allowed)==0,c['id']+' all other first-page pixels unchanged')
 if c['same']:check(np.array_equal(a,b),c['id']+' ordinary O/X or unresolved conflict retains entire first-page layout exactly')
 font_sizes[c['id']]=sorted(set(round(v,4)for v in sizes))
 if c['id']in['ordinary-OX','ordinary-four','serving-date','other-date','mixed-four','special-pair','both-types','senior-serving']:
  p.get_pixmap(matrix=fitz.Matrix(8,8),clip=fitz.Rect(500,44,565,74)).save(OUT/(c['id']+'-detention.png'))
 if c['id']in['ordinary-OX','ordinary-four','serving-date','other-date','mixed-four']:
  old[0].get_pixmap(matrix=fitz.Matrix(8,8),clip=fitz.Rect(500,44,565,74)).save(OUT/(c['id']+'-before-detention.png'))
 if c['id']=='mixed-four':p.get_pixmap(matrix=fitz.Matrix(1.5,1.5)).save(OUT/'first-page.png');d[1].get_pixmap(matrix=fitz.Matrix(1.5,1.5)).save(OUT/'second-page.png');p.get_pixmap(matrix=fitz.Matrix(4,4),clip=fitz.Rect(100,509,170,529)).save(OUT/'mixed-mandatory.png')
check(not subprocess.check_output(['git','diff','3c5a481','--','windows/src/judgment-records.js','windows/src/individual-laws.js','windows/src/recidivism.js','windows/src/mark-layout.js','windows/src/date-display.js','windows/src/first-hearing.js','windows/src/charge-check-notes.js','windows/src/batch.js','windows/src/storage.js','windows/templates','windows/scripts/build.mjs','windows/vendor'],cwd=ROOT.parent),'other extraction/records/layout/dates/storage/OCR/template/build sources unchanged')
result={'checksPassed':count,'pdfsVerified':len(r['cases'])*2,'fontSizes':font_sizes,'htmlSHA256':r['htmlSHA256'],'windowsEdge104Verified':False,'templateSHA256':hashlib.sha256((ROOT/'templates/형사메모(1).pdf').read_bytes()).hexdigest()};(OUT/'pdf-report.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))
