"""Extract a coherent filmed stride, repair blurred feet, register and grade RGBA PNGs."""
from pathlib import Path
from PIL import Image, ImageFilter
import cv2, numpy as np, json, zipfile
START,END=19,53
SIZE,SCALE,YSHIFT=768,.9,-48
outdir=Path('public/frames-video');outdir.mkdir(exist_ok=True)
analysis=json.loads(Path('assets/video-analysis.json').read_text());fit=analysis['xFit']
bg=cv2.imread('assets/motion/background.png');bggray=cv2.cvtColor(bg,cv2.COLOR_BGR2GRAY)
origin=float(np.polyval(fit,START)*SCALE)
manifest={'version':2,'width':SIZE,'height':SIZE,'frameCount':END-START,'defaultFps':6,'durationSeconds':(END-START)/25,'stridePixels':float(np.polyval(fit,END)*SCALE-origin+12),'sourceFps':25,'sourceStartFrame':85+START,'sourceEndFrameExclusive':85+END,'groundY':662,'keyFrames':[0,6,11,17,23,28],'source':{'title':'Side View of a Man Running at a Track','creator':'KoolShooters','url':'https://www.pexels.com/video/side-view-of-a-man-running-at-a-track-8533913/','license':'https://www.pexels.com/license/'},'frames':[]}
proof=Image.new('RGB',(1536,1024),'#eae9e0');atlas=Image.new('RGBA',(SIZE*7,SIZE*5))
for j,i in enumerate(range(START,END)):
 p=Path(f'assets/video-frames/frame-{i+1:03d}.png');im=cv2.imread(str(p));raw=np.array(Image.open(str(p).replace('video-frames','video-masks')));alpha=raw[:,:,3]
 # Use a registered empty background to recover feet lost by semantic segmentation.
 ys,xs=np.where(alpha>170);cx=np.median(xs[(ys>200)&(ys<440)])
 exclusion=np.full(alpha.shape,255,np.uint8);exclusion[50:840,max(0,int(cx-410)):min(1920,int(cx+440))]=0
 warp=np.eye(2,3,dtype=np.float32)
 _,warp=cv2.findTransformECC(cv2.cvtColor(im,cv2.COLOR_BGR2GRAY),bggray,warp,cv2.MOTION_AFFINE,(cv2.TERM_CRITERIA_EPS|cv2.TERM_CRITERIA_COUNT,70,1e-5),exclusion,5)
 aligned=cv2.warpAffine(bg,warp,(1920,1080),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP)
 diff=np.sqrt(np.mean((im.astype(float)-aligned.astype(float))**2,axis=2))
 extra=np.zeros(alpha.shape,np.uint8);x0,x1=max(0,int(cx-380)),min(1920,int(cx+380))
 extra[490:760,x0:x1]=(diff[490:760,x0:x1]>16).astype(np.uint8)*255
 union=np.maximum(alpha,extra);binary=(union>110).astype(np.uint8)
 binary=cv2.morphologyEx(binary,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
 binary=cv2.morphologyEx(binary,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7)))
 _,labels,stats,_=cv2.connectedComponentsWithStats(binary);lab=1+np.argmax(stats[1:,4]);binary=(labels==lab).astype(np.uint8)*255
 # Close only tiny holes, preserving the negative spaces between limbs.
 n,holes,stats,_=cv2.connectedComponentsWithStats((binary==0).astype(np.uint8))
 for h in range(1,n):
  if stats[h,4]<120:binary[holes==h]=255
 alpha=cv2.GaussianBlur(binary,(3,3),.65)
 rgba=cv2.cvtColor(im,cv2.COLOR_BGR2RGBA);rgba[:,:,3]=alpha
 phase=j/(END-START)
 root=float(np.polyval(fit,i)*SCALE)+12*phase
 M=np.float32([[SCALE,0,SIZE/2-root],[0,SCALE,YSHIFT-18*phase]])
 rgba=cv2.warpAffine(rgba,M,(SIZE,SIZE))
 # Monochrome film curve and grain are applied after motion/alpha extraction.
 gray=rgba[:,:,:3]@np.array([.2126,.7152,.0722]);gray=255*np.power(gray/255,.83)
 gray=(gray-100)*1.15+97
 rng=np.random.default_rng(8700+i);grain=rng.normal(0,3.6,gray.shape)
 gray=np.clip(gray+grain,13,239).astype(np.uint8)
 rgba[:,:,:3]=gray[:,:,None]
 # Preserve a fine paper edge only around the exterior, without internal seams.
 a=rgba[:,:,3];edge=cv2.dilate(a,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(3,3)))
 rim=(a<32)&(edge>190);rgba[rim,:3]=[221,221,209];a[rim]=150
 a[a<20]=0;rgba[a==0,:3]=0
 result=Image.fromarray(rgba);name=f'run-{j+1:02d}.png';result.save(outdir/name,optimize=True)
 bbox=result.getbbox()
 assert bbox and bbox[0]>3 and bbox[1]>3 and bbox[2]<SIZE-3 and bbox[3]<SIZE-3, (i,bbox)
 manifest['frames'].append({'file':name,'timeSeconds':j/25,'rootX':root-origin,'bounds':list(bbox),'sourceFrame':85+i})
 atlas.paste(result,((j%7)*SIZE,(j//7)*SIZE))
 if j in manifest['keyFrames']:
  k=manifest['keyFrames'].index(j);thumb=result.resize((512,512),Image.Resampling.LANCZOS);proof.paste(thumb,((k%3)*512,(k//3)*512),thumb)
 print(f'{j+1}/{END-START}: {name} {bbox}',flush=True)
atlas.save(outdir/'running-atlas.png',optimize=True);proof.save('assets/video-cycle-proof.jpg')
(outdir/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
(outdir/'SOURCE.txt').write_text('Filmed source: '+manifest['source']['title']+' by KoolShooters\n'+manifest['source']['url']+'\nLicense: '+manifest['source']['license']+'\nProcessed into registered monochrome PNG cutouts for this local animation project.\n')
with zipfile.ZipFile('public/running-cycle-video.zip','w',zipfile.ZIP_DEFLATED) as z:
 for name in [f['file'] for f in manifest['frames']]+['running-atlas.png','manifest.json','SOURCE.txt']:
  z.write(outdir/name,name)
print('Finished',manifest['durationSeconds'],'seconds; stride',manifest['stridePixels'],'px',flush=True)
