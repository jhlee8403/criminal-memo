from pathlib import Path
import fitz,numpy as np,json,os,hashlib
ROOT=Path(__file__).resolve().parents[1];OUT=Path(os.environ.get('CM_JUDGMENT_ARTIFACTS','/tmp/judgment-proof'));report=json.loads((OUT/'browser-report.json').read_text());assert report['passed'];template=fitz.open(ROOT/'templates/형사메모(1).pdf');count=0
RECORD=fitz.Rect(340,130,511,236);MARK=fitz.Rect(108,491,164,506)
def check(ok,msg):
 global count
 if not ok:raise AssertionError(msg)
 count+=1
def pixels(page,clip=None,scale=3):
 p=page.get_pixmap(matrix=fitz.Matrix(scale,scale),clip=clip,alpha=False);return np.frombuffer(p.samples,np.uint8).reshape(p.height,p.width,p.n)
for c in report['cases']:
 d=fitz.open(OUT/(c['id']+'-after.pdf'));before=fitz.open(OUT/(c['id']+'-before.pdf'));p=d[0]
 check(len(d)==2,c['id']+' two pages')
 check(d[1].read_contents()==template[1].read_contents() and d[1].get_text('dict')==template[1].get_text('dict'),c['id']+' page2 content exact')
 check(np.array_equal(pixels(d[1]),pixels(template[1])),c['id']+' page2 pixels exact')
 text=p.get_text(clip=RECORD);check(''.join(text.split())==''.join(c['text'].split()),c['id']+' complete record text/dates/numbering')
 spans=[s for b in p.get_text('dict',clip=RECORD)['blocks']for l in b.get('lines',[])for s in l['spans']]
 check(all(s['color']==0xff0000 for s in spans),c['id']+' records red')
 check(all(RECORD.contains(fitz.Rect(s['bbox'])) for s in spans),c['id']+' records inside existing box')
 runs=[s for s in p.get_texttrace()if all(fitz.Rect(100,491,170,506).contains(fitz.Point(ch[2])) for ch in s['chars'])and all(chr(ch[0])in'OX'for ch in s['chars'])]
 glyphs=sorted([(s['chars'][0][2][0],chr(ch[0]),s['color'])for s in runs for ch in s['chars']]);check(''.join(x[1]for x in glyphs)==c['seq'].replace('△','').replace(' ',''),c['id']+' O/X retain order')
 check(all(color==((1.,0.,0.)if ch=='O' else(0.,0.,0.)) for _,ch,color in glyphs),c['id']+' O/X retain colors')
 triangles=[s for s in p.get_drawings()if s['color']==(1.,0.,0.) and all(MARK.contains(fitz.Point(v))for item in s['items']for v in item[1:]if isinstance(v,fitz.Point))and s['items']and all(item[0]=='l'for item in s['items'])]
 check(len(triangles)==c['seq'].count('△')*3,c['id']+' three red vector strokes per triangle')
 check(all(t['fill']is None and t['width']==float(np.float32(.9))for t in triangles),c['id']+' unfilled red outline')
 centers=sorted([(t['rect'].x0+t['rect'].x1)/2 for t in triangles]);marks=[(x,ch)for x,ch,_ in glyphs]
 # Each triangle was emitted as three consecutive segments. Verify its complete bounds/slot.
 groups=[triangles[i:i+3]for i in range(0,len(triangles),3)]
 for group in groups:
  rect=fitz.Rect(group[0]['rect']);[rect.include_rect(t['rect'])for t in group[1:]];check(MARK.contains(rect),c['id']+' triangle inside reserved mark area');marks.append(((rect.x0+rect.x1)/2,'△'))
 check(''.join(g[1]for g in sorted(marks))==c['seq'].replace(' ',''),c['id']+' mixed O/X/triangle per defendant order')
 a,b=pixels(before[0]),pixels(p);allowed=np.zeros(a.shape[:2],bool)
 for r in[RECORD,MARK]:allowed[int(r.y0*3)-2:int(np.ceil(r.y1*3))+2,int(r.x0*3)-2:int(np.ceil(r.x1*3))+2]=True
 check(np.count_nonzero(np.any(a!=b,2)&~allowed)==0,c['id']+' all other pixels unchanged versus 3c7a4c6')
 if not c['types']:check(np.array_equal(a,b),c['id']+' no new record produces identical first page')
 if c['id']=='dense':check(min(s['size']for s in spans)<11,c['id']+' many records auto-shrink')
 if c['id']in['single-triangle','first-triangle','second-triangle','both-triangles','mixed','priority','concurrent','dense']:
  p.get_pixmap(matrix=fitz.Matrix(4,4),clip=fitz.Rect(100,486,170,510)).save(OUT/(c['id']+'-marks.png'));p.get_pixmap(matrix=fitz.Matrix(3,3),clip=fitz.Rect(334,104,516,242)).save(OUT/(c['id']+'-records.png'))
 if c['id']=='single-triangle':
  before[0].get_pixmap(matrix=fitz.Matrix(4,4),clip=fitz.Rect(100,486,170,510)).save(OUT/'single-before-marks.png');before[0].get_pixmap(matrix=fitz.Matrix(3,3),clip=fitz.Rect(334,104,516,242)).save(OUT/'single-before-records.png')
 if c['seq'].startswith(' ') and marks:check(sorted(marks)[0][0]>136,'unknown leading defendant retains empty slot')
 if c['id']=='mixed':p.get_pixmap(matrix=fitz.Matrix(1.5,1.5)).save(OUT/'first-page.png');d[1].get_pixmap(matrix=fitz.Matrix(1.5,1.5)).save(OUT/'second-page.png')
for c in report['realSamples']:
 d=fitz.open(OUT/(c['id']+'-after.pdf'));p=d[0]
 check(len(d)==2,c['id']+' actual sample two pages')
 check(c['dates']==['2025-10-31'],c['id']+' actual finality date, not sentencing date')
 expected='1.집유중: 2025.10.31. 확정' if c['id']=='real-0' else '1.후단경합: 2025.10.31.확정'
 text=p.get_text(clip=RECORD);check(''.join(text.split())==''.join(expected.split()),c['id']+' actual final PDF record text')
 check('2025.2.3.'not in ''.join(text.split()),c['id']+' sentencing date excluded')
 check(np.array_equal(pixels(d[1]),pixels(template[1])),c['id']+' actual page2 unchanged')
 if c['id']=='real-0':check(c['evidencePages']==[[1,2]],'actual probation phrase crosses pages 1 and 2')
result={'checksPassed':count,'pdfsVerified':len(report['cases'])*2+len(report['realSamples']),'realSampleCount':len(report['realSamples']),'htmlSHA256':report['htmlSHA256'],'windowsEdge104Verified':False,'templateSHA256':hashlib.sha256((ROOT/'templates/형사메모(1).pdf').read_bytes()).hexdigest()};(OUT/'pdf-report.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))
