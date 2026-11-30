# 從各隊型錄 pptx 找每個現貨款號的 KEYSTYLE 頁：文字欄位、各色標籤位置、嵌入圖片
import re,json,sys,openpyxl
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE
SRC='/home/claude/src/'
def walk(shapes):
    for sh in shapes:
        if sh.shape_type==MSO_SHAPE_TYPE.GROUP: yield from walk(sh.shapes)
        else: yield sh
want=set(open(SRC+'want.txt').read().split(','))
out={}
stories={}
for deck in ['sf','amf1','mcl','pms']:
    p=Presentation(SRC+deck+'.pptx'); W=p.slide_width; H=p.slide_height
    for n,s in enumerate(p.slides,1):
        shapes=list(walk(s.shapes))
        texts=[(sh, sh.text_frame.text) for sh in shapes if sh.has_text_frame and sh.text_frame.text.strip()]
        alltxt=' | '.join(t for _,t in texts)
        m=re.search(r'ITEM NUMBER:\s*(70\d{7})',alltxt)
        if not m:
            if 'STORY' in alltxt and 'Special Edition' in alltxt:
                arts=sorted(set(re.findall(r'70\d{7}',alltxt))&want)
                if arts:
                    st=[t for _,t in texts if 'STORY' in t]
                    stories[deck+'-'+str(n)]={'deck':deck,'page':n,'arts':arts,'title':[t for _,t in texts if 'RACEPACK' in t.upper()][:1],'text':st[0] if st else ''}
            continue
        art=m.group(1)
        if art not in want: continue
        title=[t for _,t in texts if 'ITEM NUMBER' in t][0].split('\n')[0].strip()
        spec=[t for _,t in texts if 'LAUNCH' in t and ('SIZES' in t or 'SIZE' in t)]
        colors=[]
        for sh,t in texts:
            mm=re.match(r'^\s*(\d{3})\s*-\s*(.+)$',t.strip().replace('\n',' '),re.S)
            if mm and sh.top/H>0.5: colors.append({'cc':mm.group(1),'name':mm.group(2).strip(),'x':round(sh.left/W,4),'y':round(sh.top/H,4)})
        pics=[]
        for sh in shapes:
            if sh.shape_type==MSO_SHAPE_TYPE.PICTURE:
                try: im=sh.image
                except Exception: continue
                pics.append({'x':round(sh.left/W,4),'y':round(sh.top/H,4),'w':round(sh.width/W,4),'h':round(sh.height/H,4),'px':im.size,'ext':im.ext,'kb':len(im.blob)//1024,'sha':im.sha1[:12]})
        tags=[t.strip() for _,t in texts if t.strip() in ('NEW STYLE','CARRY OVER','Carry Over')]
        rec={'deck':deck,'page':n,'title':title,'spec':spec[0] if spec else '','colors':colors,'pics':pics,'tag':tags[0] if tags else ''}
        out.setdefault(art,[]).append(rec)
json.dump({'items':out,'stories':stories},open(SRC+'cat.json','w'),ensure_ascii=False,indent=1)
print(len(out),'of',len(want)); print('missing',sorted(want-set(out)))
for a,v in out.items():
    if len(v)>1: print('multi',a,[(r['deck'],r['page']) for r in v])
