from pathlib import Path
import fitz,numpy as np,json,os,hashlib,subprocess
ROOT=Path(__file__).resolve().parents[1];OUT=Path(os.environ.get('CM_LAYOUT_ARTIFACTS','/tmp/detention-layout-proof'));r=json.loads((OUT/'browser-report.json').read_text());assert r['passed'];original=fitz.open(ROOT/'templates/형사메모(1).pdf');BOX=fitz.Rect(537,48,562,70);count=0;comparisons={}
def check(ok,msg):
 global count
 if not ok:raise AssertionError(msg)
 count+=1
def pix(page,scale=3):
 p=page.get_pixmap(matrix=fitz.Matrix(scale,scale),alpha=False);return np.frombuffer(p.samples,np.uint8).reshape(p.height,p.width,p.n)
def rows(page):
 groups={};sizes=[]
 for span in page.get_texttrace():
  for ch in span['chars']:
   t=chr(ch[0]);p=fitz.Point(ch[2])
   if BOX.contains(p)and not t.isspace():groups.setdefault(round(p.y,3),[]).append((p.x,t,span['color'],fitz.Rect(ch[3])));sizes.append(span['size'])
 return [(y,sorted(chars))for y,chars in sorted(groups.items())],sorted(set(round(s,4)for s in sizes))
for c in r['cases']:
 after=fitz.open(OUT/(c['id']+'-after.pdf'));before=fitz.open(OUT/(c['id']+'-before.pdf'));p=after[0];actual,sizes=rows(p);prior,beforeSizes=rows(before[0]);
 check(len(after)==2,c['id']+' exactly two pages')
 check(after[1].read_contents()==original[1].read_contents()and after[1].get_text('dict')==original[1].get_text('dict'),c['id']+' second page content/font/coordinates exact')
 check(np.array_equal(pix(after[1]),pix(original[1])),c['id']+' second page pixels exact')
 check(len(actual)==len(c['rows']),c['id']+' expected number of rows')
 check([''.join(ch[1]for ch in chars)for _,chars in actual]==[''.join(tokens)for tokens in c['rows']],c['id']+' exact ordered tokens in required rows')
 check('X(별건구속)'not in ''.join(ch[1]for _,cs in actual for ch in cs),c['id']+' old long label absent')
 check(all(ch[2]==((1.,0.,0.)if ch[1]=='O'else(0.,0.,0.))for _,cs in actual for ch in cs),c['id']+' red O, entirely black X/parentheses/Korean')
 check(all(BOX.contains(ch[3])for _,cs in actual for ch in cs),c['id']+' every character fits original box')
 for i,(_,cs)in enumerate(actual):
  text=''.join(ch[1]for ch in cs);check(text.count('X(수형)')+text.count('X(별건)')<=1,c['id']+' at most one special token per row')
  if i:check(max(ch[3].y1 for ch in actual[i-1][1])<min(ch[3].y0 for ch in cs),c['id']+' rows do not overlap')
 a,b=pix(before[0]),pix(p);allowed=np.zeros(a.shape[:2],bool);allowed[int(BOX.y0*3)-2:int(np.ceil(BOX.y1*3))+2,int(BOX.x0*3)-2:int(np.ceil(BOX.x1*3))+2]=True
 check(np.count_nonzero(np.any(a!=b,2)&~allowed)==0,c['id']+' all other pixels unchanged, including mandatory counsel/records/dates/charges')
 if c.get('same'):check(np.array_equal(a,b),c['id']+' entire first page unchanged')
 comparisons[c['id']]={'beforeFontSizes':beforeSizes,'afterFontSizes':sizes,'beforeRows':len(prior),'afterRows':len(actual),'afterTokens':c['rows'],'ratio':round(sizes[0]/beforeSizes[0],4)}
 if c['id']=='legacy-four':check(sizes[0]>4.8 and beforeSizes[0]<2.03,c['id']+' measured improvement from prior mixed-four')
 if c['id']=='six-special':check(sizes[0]<3,c['id']+' physical readability limitation remains documented')
 for label,doc in [('before',before),('after',after)]:
  doc[0].get_pixmap(matrix=fitz.Matrix(8,8),clip=fitz.Rect(500,44,565,74)).save(OUT/(c['id']+'-'+label+'.png'))
 if c['id']=='legacy-four':p.get_pixmap(matrix=fitz.Matrix(1.5,1.5)).save(OUT/'first-page.png');after[1].get_pixmap(matrix=fitz.Matrix(1.5,1.5)).save(OUT/'second-page.png')
check(not subprocess.check_output(['git','diff','c036f93','--','windows/src/services.js','windows/src/app.js','windows/src/recidivism.js','windows/src/judgment-records.js','windows/src/individual-laws.js','windows/src/mark-layout.js','windows/src/date-display.js','windows/src/first-hearing.js','windows/src/charge-check-notes.js','windows/src/batch.js','windows/src/storage.js','windows/templates','windows/scripts/build.mjs','windows/vendor'],cwd=ROOT.parent),'renderer/parser dependencies/OCR/UI/other fields/template/build unchanged')
current=(ROOT/'src/core.js').read_text().replace('otherCase:"X(별건)"','otherCase:"X(별건구속)"');baseline=subprocess.check_output(['git','show','c036f93:windows/src/core.js'],cwd=ROOT.parent).decode();check(current==baseline,'core unchanged except display literal')
result={'checksPassed':count,'pdfsVerified':len(r['cases'])*2,'comparisons':comparisons,'htmlSHA256':r['htmlSHA256'],'windowsEdge104Verified':False,'templateSHA256':hashlib.sha256((ROOT/'templates/형사메모(1).pdf').read_bytes()).hexdigest()};(OUT/'pdf-report.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n');print(json.dumps(result,ensure_ascii=False,indent=2))
