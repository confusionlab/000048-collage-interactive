import fs from 'node:fs';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import sharp from 'sharp';
const raw=JSON.parse(fs.readFileSync('assets/motion/raw-motion.json','utf8'));
const src=await loadImage('public/frames/run-01.png');
const parts={
 torso:{p:[[294,111],[329,116],[339,144],[310,174],[278,218],[275,247],[251,267],[215,246],[211,224],[222,180],[245,143],[275,123]],a:[240,246],b:[328,141]},
 head:{p:[[330,116],[338,97],[355,80],[382,77],[403,91],[404,119],[389,140],[365,161],[339,156],[325,142]],a:[331,142],b:[365,117]},
 hip:{p:[[216,224],[269,229],[286,252],[274,284],[249,295],[216,281],[207,251]],a:[239,246],b:[256,268]},
 upperArm:{p:[[295,131],[315,126],[332,150],[306,186],[279,216],[261,226],[244,215],[247,196],[270,156]],a:[308,149],b:[262,211]},
 forearm:{p:[[251,198],[271,202],[306,221],[335,220],[360,226],[358,238],[343,249],[322,251],[289,246],[258,235],[244,219]],a:[261,213],b:[338,232]},
 thigh:{p:[[241,249],[267,244],[301,270],[345,311],[354,332],[338,353],[314,336],[263,306],[237,284]],a:[252,266],b:[336,329]},
 shin:{p:[[319,310],[344,308],[376,338],[425,365],[435,385],[420,406],[398,395],[369,368],[333,353],[316,337]],a:[336,329],b:[411,382]},
 shoe:{p:[[410,369],[430,374],[447,369],[456,357],[466,362],[461,377],[445,399],[431,422],[414,415],[399,397]],a:[417,389],b:[451,376]},
};
for(const [name,part] of Object.entries(parts)) {
 const c=createCanvas(512,512),ctx=c.getContext('2d');
 ctx.beginPath();part.p.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.clip();ctx.drawImage(src,0,0);
 const d=ctx.getImageData(0,0,512,512);
 for(let i=0;i<d.data.length;i+=4){let l=Math.min(d.data[i],d.data[i+1],d.data[i+2]);if(l>225)d.data[i+3]=0;else if(l>200)d.data[i+3]*=(225-l)/25;}
 ctx.putImageData(d,0,0);part.image=c;
 fs.writeFileSync(`assets/rig/${name}.png`,c.toBuffer('image/png'));
}
const N=48, S=768, scale=18, start=33, end=129, duration=.8;
const A=raw[start],B=raw[end], distance=(B.joints.Hips[2]-A.joints.Hips[2])*scale;
function sample(i){
 const phase=i/N,position=start+(end-start)*phase,index=Math.floor(position),w=position-index;
 const points={};
 for(const name of Object.keys(A.joints)) {
  const p=raw[index].joints[name].map((v,d)=>v*(1-w)+raw[index+1].joints[name][d]*w);
  // Remove drift between corresponding poses at the two ends of the loop.
  const a=A.joints[name],b=B.joints[name];
  const relA=a.map((v,d)=>v-A.joints.Hips[d]),relB=b.map((v,d)=>v-B.joints.Hips[d]);
  for(let d=0;d<3;d++)p[d]-=(relB[d]-relA[d])*phase;
  p[1]-=(B.joints.Hips[1]-A.joints.Hips[1])*phase;
  points[name]=p;
 }
 const rootZ=raw[index].joints.Hips[2]*(1-w)+raw[index+1].joints.Hips[2]*w;
 const hipY=points.Hips[1];
 const projected={};
 for(const [name,p] of Object.entries(points)) {
  // Retarget torso length to the photographed figure, keeping mocap limb angles.
  const upper=!['Hips','LHipJoint','RHipJoint','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg','LeftFoot','RightFoot','LeftToeBase','RightToeBase'].includes(name);
  const extraY=upper?(Math.min(p[1]-hipY,6)*.45):0;
  projected[name]=[S*.48+(p[2]-rootZ)*scale,650-(p[1]+extraY)*scale];
 }
 return {p:projected,rootX:(rootZ-A.joints.Hips[2])*scale};
}
function bone(ctx,part,a,b,widthScale=1){
 const sa=part.a,sb=part.b, sl=Math.hypot(sb[0]-sa[0],sb[1]-sa[1]),tl=Math.hypot(b[0]-a[0],b[1]-a[1]);
 const ang=Math.atan2(b[1]-a[1],b[0]-a[0])-Math.atan2(sb[1]-sa[1],sb[0]-sa[0]);
 const r=tl/sl;
 ctx.save();ctx.translate(...a);ctx.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]));ctx.scale(r,widthScale);ctx.rotate(-Math.atan2(sb[1]-sa[1],sb[0]-sa[0]));ctx.translate(-sa[0],-sa[1]);ctx.drawImage(part.image,0,0);ctx.restore();
}
const manifest={version:2,source:'CMU motion capture 16_35, run/jog; original AI photographic textures',width:S,height:S,frameCount:N,defaultFps:6,durationSeconds:duration,stridePixels:distance,sourceStartFrame:start,sourceEndFrame:end,frames:[],keyFrames:[0,8,16,24,32,40]};
const proof=createCanvas(1536,1024),pc=proof.getContext('2d');pc.fillStyle='#eae9e0';pc.fillRect(0,0,1536,1024);
for(let i=0;i<N;i++) {
 const {p,rootX}=sample(i);const c=createCanvas(S,S),ctx=c.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 const leg=(side)=>{bone(ctx,parts.thigh,p[side+'UpLeg'],p[side+'Leg'],1.15);bone(ctx,parts.shin,p[side+'Leg'],p[side+'Foot'],1.05);bone(ctx,parts.shoe,p[side+'Foot'],p[side+'ToeBase'],1.15);};
 const arm=(side)=>{bone(ctx,parts.upperArm,p[side+'Arm'],p[side+'ForeArm'],1);bone(ctx,parts.forearm,p[side+'ForeArm'],p[side+'Hand'],1);};
 arm('Left');leg('Left');leg('Right');
 const hip=p.Hips,neck=p.Neck1;
 bone(ctx,parts.hip,[hip[0],hip[1]-6],[hip[0]+12,hip[1]+30],1.15);
 bone(ctx,parts.torso,hip,neck,1.03);
 const head=p.Head, headVector=[head[0]+21,head[1]-6];
 // Head orientation follows the neck, with the original profile preserved.
 bone(ctx,parts.head,neck,headVector,1.03);
 arm('Right');
 const filename=`run-${String(i+1).padStart(2,'0')}.png`;
 fs.writeFileSync(`public/frames-v2/${filename}`,c.toBuffer('image/png'));
 manifest.frames.push({file:filename,timeSeconds:i/N*duration,rootX,feet:{left:p.LeftToeBase,right:p.RightToeBase}});
 if(i%8===0){const n=i/8;pc.drawImage(c,(n%3)*512,Math.floor(n/3)*512,512,512);}
}
fs.writeFileSync('public/frames-v2/manifest.json',JSON.stringify(manifest,null,2));
fs.writeFileSync('assets/rig-proof.png',proof.toBuffer('image/png'));
console.log(`Rendered ${N} frames; stride=${distance.toFixed(1)}px; duration=${duration}s`);
