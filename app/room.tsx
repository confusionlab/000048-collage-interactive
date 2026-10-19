import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomDirector, type RoomLibrary } from '../lib/room-director';
import './room.css';
type Library = RoomLibrary & {status:string;reference:string;width:number;height:number;defaultFps:number};
export default function Room() {
 const mount=useRef<HTMLDivElement>(null);
 const director=useRef<RoomDirector|null>(null);
 const [library,setLibrary]=useState<Library|null>(null);
 const [error,setError]=useState('');
 const [state,setState]=useState('Preparing references');
 const [ready,setReady]=useState(false);
 const [paused,setPaused]=useState(false);
 const pauseRef=useRef(false);
 useEffect(()=>{pauseRef.current=paused;},[paused]);
 useEffect(()=>{
  let cancelled=false; let cleanup=()=>{};
  async function setup(){
   const response=await fetch('/characters/char-001/motion.json');
   if(!response.ok)throw new Error('The character manifest could not load.');
   const data:Library=await response.json();
   if(cancelled)return;
   setLibrary(data);
   if(data.status!=='ready'){setState('Motion clips pending');return;}
   const d=new RoomDirector(data); const urls=[...new Set(Object.values(data.clips).flatMap(c=>c.frames.map(f=>f.url)))];
   const loader=new THREE.TextureLoader(); const textures=new Map<string,THREE.Texture>();
   const results=await Promise.allSettled(urls.map(async url=>{const t=await loader.loadAsync(url);t.colorSpace=THREE.SRGBColorSpace;textures.set(url,t);}));
   if(cancelled || results.some(r=>r.status==='rejected')){textures.forEach(t=>t.dispose());if(!cancelled)throw new Error('An animation frame could not load.');return;}
   const container=mount.current!; let renderer:THREE.WebGLRenderer;
   try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});}catch(e){textures.forEach(t=>t.dispose());throw e;}
   renderer.setPixelRatio(Math.min(devicePixelRatio,2));container.appendChild(renderer.domElement);
   const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,10);camera.position.z=2;
   const geometry=new THREE.PlaneGeometry(data.width/data.height,1);
   const material=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false});const plane=new THREE.Mesh(geometry,material);scene.add(plane);
   let scale=1,w=1,h=1,raf=0,last=performance.now(),clock=0;
   const resize=()=>{w=container.clientWidth;h=container.clientHeight;renderer.setSize(w,h);camera.left=-w/2;camera.right=w/2;camera.top=h/2;camera.bottom=-h/2;camera.updateProjectionMatrix();scale=Math.min(h*.68,w*.7);plane.scale.setScalar(scale);d.setBoundary((w*.7-scale*data.width/data.height)*data.height/scale);};
   const observer=new ResizeObserver(resize);observer.observe(container);resize();
   const ray=new THREE.Raycaster();const pointer=new THREE.Vector2();
   const click=(e:PointerEvent)=>{const rect=container.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(pointer,camera);const hit=ray.intersectObject(plane)[0];if(hit?.uv && material.map){
    // Ignore transparent padding by checking the underlying PNG alpha.
    const img=material.map.image as HTMLImageElement;const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const ctx=c.getContext('2d')!;ctx.drawImage(img,0,0);
    const x=Math.min(img.width-1,Math.floor(hit.uv.x*img.width)),y=Math.min(img.height-1,Math.floor((1-hit.uv.y)*img.height));
    if(ctx.getImageData(x,y,1,1).data[3]>30){d.requestFloat();setState('Releasing gravity…');}
   }};
   container.addEventListener('pointerup',click);
   const animate=(now:number)=>{const dt=Math.min((now-last)/1000,.1);last=now;
    if(!document.hidden && !pauseRef.current){clock+=dt;while(clock>=1/data.defaultFps){d.update(1/data.defaultFps);clock-=1/data.defaultFps;}}
    const p=d.pose();material.map=textures.get(p.frame.url)!;plane.position.set(p.x*scale/data.height,-h*.1+p.y*scale/data.height,0);renderer.render(scene,camera);
    container.dataset.state=p.clip;setState(p.floatRequested?'Releasing gravity…':p.clip.replaceAll('-',' '));raf=requestAnimationFrame(animate);
   };
   director.current=d;setReady(true);if(matchMedia('(prefers-reduced-motion: reduce)').matches)setPaused(true);raf=requestAnimationFrame(animate);
   cleanup=()=>{cancelAnimationFrame(raf);observer.disconnect();container.removeEventListener('pointerup',click);geometry.dispose();material.dispose();textures.forEach(t=>t.dispose());renderer.dispose();renderer.domElement.remove();director.current=null;};
  }
  setup().catch(e=>{if(!cancelled)setError(e.message);});
  return()=>{cancelled=true;cleanup();};
 },[]);
 return <main className="room-page">
  <header className="room-header"><a href="/">MOVING STILLS ↗</a><span>CHARACTER STUDY / 003</span><a href="/">Running study</a></header>
  <div className="room-heading"><div><span className="room-kicker">A STUDY IN WEIGHTLESSNESS</span><h1>A room without gravity.</h1></div><p>Walk. Wander. Lose your footing.<br/>One character, connected movements.</p></div>
  <section className="roaming-room" aria-label="Character room">
   <div className="room-wall"/><div className="room-floor"/>
   <span className="room-status">{error || state}</span>
   <div ref={mount} className="room-canvas"/>
   {!ready && <div className="room-pending"><span className="pending-marker">01</span><h2>The character comes first.</h2><p>The reference poses are ready. Walking, turning, looking and floating need continuous video clips before this room can come alive.</p><span>REFERENCE PREPARATION · ANIMATION NOT YET GENERATED</span></div>}
   <span className="room-hint">{ready?'CLICK THE CHARACTER TO RELEASE GRAVITY':'SAME FACE · SAME JACKET · SAME CHARACTER'}</span>
  </section>
  <div className="room-controls"><span>{ready?'6 fps / continuous motion source':'Awaiting video generation'}</span><div><button disabled={!ready} onClick={()=>setPaused(!paused)}>{paused?'Resume':'Pause'}</button><button disabled={!ready} onClick={()=>{director.current?.requestFloat();setState('Releasing gravity…');}}>Release gravity</button></div></div>
  <section className="room-references"><div><span className="room-kicker">CHARACTER 001</span><h2>The same person,<br/>in every moment.</h2><p>Black leather jacket. Loose black trousers. A clear, consistent face. The floating reference informs the posture, never the wardrobe.</p><p className="reference-note">These are generation inputs, not animation frames.</p></div>{library && <a href={library.reference} target="_blank" rel="noreferrer"><img src={library.reference} alt="Generated reference sheet of the supplied character in standing, walking and floating poses, consistently dressed in black"/></a>}</section>
 </main>;
}
