import cv2,numpy as np
from PIL import Image
from pathlib import Path
bg=cv2.imread('assets/motion/background.png')
for k in [30,47]:
 p=f'assets/video-frames/frame-{k:03d}.png';im=cv2.imread(p);raw=np.array(Image.open(p.replace('video-frames','video-masks')));a=raw[:,:,3]
 # Restrict to one runner, with the recorded track floor beneath the soles.
 ys,xs=np.where(a>170);cx=np.median(xs[(ys>200)&(ys<440)])
 roi=np.zeros(a.shape,np.uint8);roi[95:806,max(0,int(cx-400)):min(1920,int(cx+420))]=1
 diff=np.sqrt(np.mean((im.astype(float)-bg.astype(float))**2,axis=2))
 mask=np.full(a.shape,cv2.GC_BGD,np.uint8)
 mask[roi>0]=cv2.GC_PR_BGD
 mask[(diff>18)&(roi>0)]=cv2.GC_PR_FGD
 mask[(a>235)&(roi>0)]=cv2.GC_FGD
 mask[(diff<7)&(roi>0)&(a<100)]=cv2.GC_BGD
 cv2.grabCut(im,mask,None,np.zeros((1,65)),np.zeros((1,65)),4,cv2.GC_INIT_WITH_MASK)
 result=((mask==cv2.GC_FGD)|(mask==cv2.GC_PR_FGD)).astype(np.uint8)*255
 result=cv2.GaussianBlur(result,(3,3),.7)
 out=cv2.cvtColor(im,cv2.COLOR_BGR2RGBA);out[:,:,3]=result
 Image.fromarray(out).save(f'assets/mask-refined-{k}.png')
 Image.fromarray((np.clip(diff/60,0,1)*255).astype(np.uint8)).save(f'assets/mask-diff-{k}.png')
 print('refined',k,flush=True)
