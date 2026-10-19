import cv2,numpy as np
from PIL import Image
bg=cv2.imread('assets/motion/background.png');bggray=cv2.cvtColor(bg,cv2.COLOR_BGR2GRAY)
for k in [30,47]:
 im=cv2.imread(f'assets/video-frames/frame-{k:03d}.png');a=np.array(Image.open(f'assets/video-masks/frame-{k:03d}.png'))[:,:,3]
 ys,xs=np.where(a>170);cx=np.median(xs[(ys>200)&(ys<440)])
 exclusion=np.full(a.shape,255,np.uint8);exclusion[50:830,max(0,int(cx-410)):min(1920,int(cx+440))]=0
 warp=np.eye(2,3,dtype=np.float32)
 corr,warp=cv2.findTransformECC(cv2.cvtColor(im,cv2.COLOR_BGR2GRAY),bggray,warp,cv2.MOTION_AFFINE,(cv2.TERM_CRITERIA_EPS|cv2.TERM_CRITERIA_COUNT,80,1e-5),exclusion,5)
 aligned=cv2.warpAffine(bg,warp,(1920,1080),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP)
 diff=np.sqrt(np.mean((im.astype(float)-aligned.astype(float))**2,axis=2))
 extra=np.zeros(a.shape,np.uint8);extra[490:760,max(0,int(cx-380)):min(1920,int(cx+380))]=(diff[490:760,max(0,int(cx-380)):min(1920,int(cx+380))]>16).astype(np.uint8)*255
 union=np.maximum(a,extra);binary=(union>110).astype(np.uint8);binary=cv2.morphologyEx(binary,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8));binary=cv2.morphologyEx(binary,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7)))
 n,labels,stats,_=cv2.connectedComponentsWithStats(binary);lab=1+np.argmax(stats[1:,4]);binary=(labels==lab).astype(np.uint8)*255
 contours,_=cv2.findContours(binary,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE);filled=np.zeros_like(binary);cv2.drawContours(filled,contours,-1,255,-1)
 # Only fill small interior pinholes, leaving the actual space between limbs open.
 outalpha=cv2.GaussianBlur(filled,(3,3),.65)
 out=cv2.cvtColor(im,cv2.COLOR_BGR2RGBA);out[:,:,3]=outalpha
 Image.fromarray(out).save(f'assets/mask-difference-refined-{k}.png')
 preview=Image.new('RGBA',(1920,1080),'#eae9e0');preview.alpha_composite(Image.fromarray(out));preview.convert('RGB').save(f'assets/mask-difference-proof-{k}.jpg')
 print(k,corr,warp.tolist(),flush=True)
