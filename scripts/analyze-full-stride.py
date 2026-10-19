from PIL import Image,ImageDraw
import numpy as np, cv2, json
from pathlib import Path
from scipy.ndimage import gaussian_filter1d
paths=sorted(Path('assets/video-masks').glob('*.png'))
records=[]
for i,p in enumerate(paths):
 a=np.array(Image.open(p)); mask=(a[:,:,3]>100).astype('uint8')
 n,labels,stats,cents=cv2.connectedComponentsWithStats(mask)
 j=1+np.argmax(stats[1:,4]);x,y,w,h,area=stats[j]
 if i<18 or x<8 or x+w>1912 or h<500: continue
 ys,xs=np.where((labels==j)&(np.indices(mask.shape)[0]>y+h*.2)&(np.indices(mask.shape)[0]<y+h*.48))
 records.append(dict(i=i,x=float(np.median(xs)),y=int(y),bottom=int(y+h),h=int(h)))
idx=np.array([r['i'] for r in records]);xs=np.array([r['x'] for r in records]);coef=np.polyfit(idx,xs,2)
print('Records:',records,'x-fit',coef,flush=True)
ims=[];masks=[]
for r in records:
 a=np.array(Image.open(paths[r['i']]));tx=384-np.polyval(coef,r['i'])*.9
 M=np.float32([[.9,0,tx],[0,.9,-48]])
 a=cv2.warpAffine(a,M,(768,768));ims.append(a)
 g=cv2.cvtColor(a[:,:,:3],cv2.COLOR_RGB2GRAY).astype(float)*a[:,:,3]/255
 masks.append(cv2.resize(g,(128,128)))
candidates=[]
for s in range(len(records)):
 for e in range(s+30,min(s+39,len(records))):
  score=float(np.mean((masks[s]-masks[e])**2))
  candidates.append((round(score,2),records[s]['i'],records[e]['i'],e-s))
print('Best endpoints:',sorted(candidates)[:20])
proof=Image.new('RGB',(8*192,((len(ims)+7)//8)*220),'#eae9e0');d=ImageDraw.Draw(proof)
for n,(r,a) in enumerate(zip(records,ims)):
 im=Image.fromarray(a).resize((192,192));xy=(n%8*192,n//8*220);proof.paste(im,xy,im);d.text((xy[0]+8,xy[1]+195),str(r['i']),fill='black')
proof.save('assets/video-registered-proof.jpg')
Path('assets/video-analysis.json').write_text(json.dumps(dict(records=records,xFit=coef.tolist(),candidates=sorted(candidates)[:20])))
