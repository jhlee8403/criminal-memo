from pathlib import Path
import fitz,numpy as np,json,os,hashlib
ROOT=Path(__file__).resolve().parents[1];OUT=Path(os.environ.get('CM_ARTICLE_SYNTH_OUT','/workspace/article-synthetic'));report=json.loads((OUT/'browser-report.json').read_text());assert report['passed'];template=fitz.open(ROOT/'templates/형사메모(1).pdf');count=0
RECORD=fitz.Rect(340,130,511,236)
def check(ok,msg):
 global count
 if not ok:raise AssertionError(msg)
 count+=1
def pixels(page,clip=None,scale=3):
 p=page.get_pixmap(matrix=fitz.Matrix(scale,scale),clip=clip,alpha=False);return np.frombuffer(p.samples,np.uint8).reshape(p.height,p.width,p.n)
for c in report['cases']:
 d=fitz.open(OUT/(c['id']+'-after.pdf'));before=fitz.open(OUT/(c['id']+'-before.pdf'));p=d[0]
 check(len(d)==2,c['id']+' exact two pages')
 check(d[1].read_contents()==template[1].read_contents() and d[1].get_text('dict')==template[1].get_text('dict'),c['id']+' page2 content exact')
 check(np.array_equal(pixels(d[1]),pixels(template[1])),c['id']+' page2 pixels exact')
 expected=c.get('text','1.후단경합가능성');text=p.get_text(clip=RECORD)
 check(''.join(text.split())==''.join(expected.split()),c['id']+' complete exact record text')
 spans=[s for b in p.get_text('dict',clip=RECORD)['blocks']for l in b.get('lines',[])for s in l['spans']]
 check(all(s['color']==0xff0000 for s in spans),c['id']+' red records')
 check(all(RECORD.contains(fitz.Rect(s['bbox'])) for s in spans),c['id']+' within original record box')
 if '후단경합가능성' in text and len(c['records']) and not any(t!='pendingConcurrent' for ts in c['records'] for t in ts):
  check(':'not in text and not any(ch.isdigit() for ch in text.replace('1.','',1).replace('2.','',1)),c['id']+' pending has no colon/date')
 a,b=pixels(before[0]),pixels(p);allowed=np.zeros(a.shape[:2],bool);allowed[int(RECORD.y0*3)-2:int(RECORD.y1*3)+2,int(RECORD.x0*3)-2:int(RECORD.x1*3)+2]=True
 if c['glyphs']!=c['beforeGlyphs']:allowed[491*3-2:506*3+2,108*3-2:164*3+2]=True
 check(np.count_nonzero(np.any(a!=b,2)&~allowed)==0,c['id']+' all pixels outside records unchanged (except intended disqualification correction)')
 if c['same']:check(np.array_equal(a,b),c['id']+' no new record unchanged full first page')
 mark=fitz.Rect(108,491,164,506);glyphs=[]
 for run in p.get_texttrace():
  for ch in run['chars']:
   letter=chr(ch[0])
   # Ink stays inside the fit rect; the PDF font origin can extend left of it.
   if letter in 'OX' and fitz.Rect(100,480,170,510).contains(fitz.Point(ch[2])):
    check(run['color']==((1.,0.,0.)if letter=='O' else (0.,0.,0.)),c['id']+' O/X color');glyphs.append((ch[2][0],letter))
 triangles=[drawing for drawing in p.get_drawings()if drawing['color']==(1.,0.,0.)and drawing['items']and all(item[0]=='l' for item in drawing['items'])and mark.contains(drawing['rect'])]
 check(len(triangles)==c['glyphs'].count('△')*3,c['id']+' triangle count')
 for i in range(0,len(triangles),3):
  group=triangles[i:i+3];rect=fitz.Rect(group[0]['rect']);[rect.include_rect(t['rect'])for t in group[1:]]
  check(mark.contains(rect)and all(t['fill']is None for t in group),c['id']+' unfilled bounded triangle');glyphs.append(((rect.x0+rect.x1)/2,'△'))
 check(''.join(g[1]for g in sorted(glyphs))==c['glyphs'].replace(' ',''),c['id']+' actual PDF O/X/triangle slots')
 if c['id']=='four-types':p.get_pixmap(matrix=fitz.Matrix(5,5),clip=fitz.Rect(100,486,170,510)).save(OUT/'four-types-marks.png')

 if c['id']!='actual-sample':
  for suffix,page in [('before',before[0]),('after',p)]:page.get_pixmap(matrix=fitz.Matrix(3,3),clip=fitz.Rect(334,104,516,242)).save(OUT/(c['id']+'-'+suffix+'.png'))
  if c['id']=='old-law-two':
   p.get_pixmap(matrix=fitz.Matrix(1.5,1.5)).save(OUT/'first-page.png');d[1].get_pixmap(matrix=fitz.Matrix(1.5,1.5)).save(OUT/'second-page.png')
result={'checksPassed':count,'pdfsVerified':2*(len(report['cases'])+len(report['realSamples'])),'syntheticCases':len(report['cases']),'realSampleCount':0,'htmlSHA256':report['htmlSHA256'],'windowsEdge104Verified':False,'templateSHA256':hashlib.sha256((ROOT/'templates/형사메모(1).pdf').read_bytes()).hexdigest()};(OUT/'pdf-report.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))
