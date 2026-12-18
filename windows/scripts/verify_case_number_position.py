from pathlib import Path
import fitz,numpy as np,json,os,hashlib,subprocess
ROOT=Path(__file__).resolve().parents[1];OUT=Path(os.environ.get('CM_CASE_POSITION_OUT','/workspace/case-position-final'));report=json.loads((OUT/'browser-report.json').read_text());assert report['passed'];template=fitz.open(ROOT/'templates/형사메모(1).pdf');count=0
CELL=fitz.Rect(69.203,43.872,176.665,100.570);regions={'case':(fitz.Rect(70,44,176,99),43.872),'charges':(fitz.Rect(177,74,334,97),73.599),'defendants':(fitz.Rect(30,125,176,150),124.784)}
def check(ok,msg):
 global count
 if not ok:raise AssertionError(msg)
 count+=1
def pixels(p,scale=3,clip=None):
 a=p.get_pixmap(matrix=fitz.Matrix(scale,scale),clip=clip,alpha=False);return np.frombuffer(a.samples,np.uint8).reshape(a.height,a.width,a.n)
def ink(p,region,scale=12):
 r,border=regions[region];a=p.get_pixmap(matrix=fitz.Matrix(scale,scale),clip=r,alpha=False);b=template[0].get_pixmap(matrix=fitz.Matrix(scale,scale),clip=r,alpha=False);aa=np.frombuffer(a.samples,np.uint8).reshape(a.height,a.width,a.n).astype(int);bb=np.frombuffer(b.samples,np.uint8).reshape(b.height,b.width,b.n).astype(int);mask=(np.max(np.abs(aa-bb),2)>80)&(np.min(aa,2)<180);ys,xs=np.where(mask);top=(a.irect[1]+ys.min())/scale;bottom=(a.irect[1]+ys.max()+1)/scale;return {'inkTop':top,'marginTop':top-border,'inkBottom':bottom}
def spans(p):return[s for b in p.get_text('dict',clip=CELL)['blocks']for l in b.get('lines',[])for s in l['spans']]
comparisons=[]
for c in report['cases']:
 before=fitz.open(OUT/(c['id']+'-before.pdf'));after=fitz.open(OUT/(c['id']+'-after.pdf'));a,b=before[0],after[0];check(len(before)==len(after)==2,c['id']+' two pages')
 old,new=spans(a),spans(b);check(''.join(s['text']for s in new)==c['caseNumber'],c['id']+' complete case text');check(len(old)==len(new),c['id']+' unchanged wrapping')
 for x,y in zip(old,new):
  check(all(x[k]==y[k]for k in ['text','font','size','color','flags']),c['id']+' unchanged font/size/color/text');check(abs(x['origin'][0]-y['origin'][0])<.001,c['id']+' unchanged horizontal origin');check(abs((y['origin'][1]-x['origin'][1])+13.3)<.001,c['id']+' vertical translation exactly -13.3pt')
 beforeInk={key:ink(a,key)for key in regions};afterInk={key:ink(b,key)for key in regions};ref=[beforeInk[k]['marginTop']for k in ['charges','defendants']]
 check(min(ref)-.3<=afterInk['case']['marginTop']<=max(ref)+.3,c['id']+' actual ink margin matches reference level');check(afterInk['case']['marginTop']>4.5 and afterInk['case']['inkBottom']<CELL.y1-1,c['id']+' no border overlap');check(beforeInk['charges']==afterInk['charges']and beforeInk['defendants']==afterInk['defendants'],c['id']+' reference ink unchanged')
 aa,bb=pixels(a),pixels(b);mask=np.zeros(aa.shape[:2],bool);mask[int(CELL.y0*3)-2:int(np.ceil(CELL.y1*3))+2,int(CELL.x0*3)-2:int(np.ceil(CELL.x1*3))+2]=True;check(np.count_nonzero(np.any(aa!=bb,2)&~mask)==0,c['id']+' all other first-page pixels unchanged')
 check(after[1].read_contents()==template[1].read_contents()and after[1].get_text('dict')==template[1].get_text('dict'),c['id']+' second page exact content');check(np.array_equal(pixels(after[1]),pixels(template[1])),c['id']+' second page exact pixels')
 comparisons.append({'id':c['id'],'beforeBox':c['beforeBox'],'afterBox':c['afterBox'],'fontSizes':[s['size']for s in new],'beforeInk':beforeInk,'afterInk':afterInk,'deltaY':-13.3})
 for suffix,p in [('before',a),('after',b)]:
  p.get_pixmap(matrix=fitz.Matrix(4,4),clip=fitz.Rect(25,38,338,160)).save(OUT/(c['id']+'-'+suffix+'-top.png'))
  p.get_pixmap(matrix=fitz.Matrix(6,6),clip=fitz.Rect(67,40,178,103)).save(OUT/(c['id']+'-'+suffix+'-case.png'))
 if c['id']=='standard':b.get_pixmap(matrix=fitz.Matrix(1.5,1.5)).save(OUT/'first-page.png');after[1].get_pixmap(matrix=fitz.Matrix(1.5,1.5)).save(OUT/'second-page.png')
source=(ROOT/'src/services.js').read_text();old=subprocess.check_output(['git','show','44679e3:windows/src/services.js'],cwd=ROOT,text=True);check(source.replace('caseNumber: [74, 47.7, 97, 27]','caseNumber: [74, 61, 97, 27]')==old,'renderer only case vertical coordinate changed')
for path in subprocess.check_output(['git','ls-tree','-r','--name-only','44679e3','windows/src'],cwd=ROOT.parent,text=True).splitlines():
 if path.endswith('.js')and path!='windows/src/services.js':check((ROOT.parent/path).read_bytes()==subprocess.check_output(['git','show','44679e3:'+path],cwd=ROOT.parent),path+' byte-identical')
result={'checksPassed':count,'pdfsVerified':len(report['cases'])*2,'comparisons':comparisons,'inkMeasurementScale':12,'htmlSHA256':report['htmlSHA256'],'windowsEdge104Verified':False,'templateSHA256':hashlib.sha256((ROOT/'templates/형사메모(1).pdf').read_bytes()).hexdigest()};(OUT/'pdf-report.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n');print(json.dumps(result,ensure_ascii=False,indent=2))
