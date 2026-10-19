import fs from 'node:fs';
import * as THREE from 'three';
import { BVHLoader } from 'three/addons/loaders/BVHLoader.js';
const result=new BVHLoader().parse(fs.readFileSync('assets/motion/16_35.bvh','utf8'));
const root=result.skeleton.bones[0];
const mixer=new THREE.AnimationMixer(root);
mixer.clipAction(result.clip).play();
console.log('Duration',result.clip.duration,'bones',result.skeleton.bones.map(b=>b.name));
const samples=[];
for(let t=0;t<result.clip.duration;t+=1/120) {
 mixer.setTime(t);root.updateMatrixWorld(true);
 const joints={};
 for(const b of result.skeleton.bones) if(b.name!=='ENDSITE') {const p=b.getWorldPosition(new THREE.Vector3());joints[b.name]=p.toArray();}
 samples.push({t,joints});
}
fs.writeFileSync('assets/motion/raw-motion.json',JSON.stringify(samples));
console.log('Root start/end',samples[0].joints.Hips,samples.at(-1).joints.Hips);
console.log('First joints',samples[0].joints);
