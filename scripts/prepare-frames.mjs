/** Deterministic postprocessing of the generated contact sheet; no generative replacement. */
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
const input = 'assets/source/running-contact-sheet.png';
const { data: rgb, info } = await sharp(input).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
if (W !== 1536 || H !== 1024) throw new Error(`Expected original 1536×1024 contact sheet, got ${W}×${H}`);
await mkdir('public/frames', { recursive: true });
// Manually registered pelvis anchors retain the real differences in running posture.
const anchors = [[286,264],[747,274],[1184,268],[278,707],[746,714],[1184,707]];
const regions = [[75,60,510,480],[630,60,940,480],[995,60,1400,480],[65,500,510,935],[630,500,940,935],[995,500,1400,935]];
const size = 512;
const manifest = { name: 'The Runner', fps: 6, loop: true, width: size, height: size, format: 'RGBA PNG', pivot: [245/512,252/512], direction: 'right', frames: [] };
const buffers = [];
for (let f=0; f<6; f++) {
  const [x0,y0,x1,y1] = regions[f], [anchorX,anchorY] = anchors[f];
  const rgba = Buffer.alloc(size*size*4);
  const mask = new Uint8Array(size*size);
  for (let y=y0; y<y1; y++) for (let x=x0; x<x1; x++) {
    const dx = x-anchorX+245, dy = y-anchorY+252;
    if(dx<0 || dx>=size || dy<0 || dy>=size) continue;
    const src=(y*W+x)*3, dst=(dy*size+dx)*4;
    const light = Math.min(rgb[src],rgb[src+1],rgb[src+2]);
    // This source is dark monochrome on white; preserve opaque figure interiors.
    const alpha = Math.round(Math.max(0,Math.min(1,(247-light)/27))*255);
    rgba[dst]=rgb[src]; rgba[dst+1]=rgb[src+1]; rgba[dst+2]=rgb[src+2]; rgba[dst+3]=alpha;
    mask[dy*size+dx] = alpha>180 ? 1 : 0;
  }
  // A one-pixel photographic paper rim makes a deliberately cut-out edge,
  // including the negative spaces between limbs; zero alpha beyond that rim.
  const final = Buffer.from(rgba);
  for(let y=1;y<size-1;y++) for(let x=1;x<size-1;x++) {
    const i=y*size+x, p=i*4;
    if(mask[i]) continue;
    const edge=mask[i-1]||mask[i+1]||mask[i-size]||mask[i+size];
    if(edge && final[p+3]<220) { final[p]=231;final[p+1]=230;final[p+2]=221;final[p+3]=220; }
    else if(final[p+3]<24) { final[p+3]=0; }
  }
  const filename=`run-${String(f+1).padStart(2,'0')}.png`;
  const png=await sharp(final,{raw:{width:size,height:size,channels:4}}).png().toBuffer();
  await writeFile(`public/frames/${filename}`,png); buffers.push(png);
  let opaque=0,clear=0,minX=size,minY=size,maxX=0,maxY=0;
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) { const a=final[(y*size+x)*4+3];if(!a) clear++;if(a>0) {opaque++;minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);} }
  if(clear<size*size*.4 || minX<3 || minY<3 || maxX>size-4 || maxY>size-4) throw new Error(`Unsafe cutout bounds for frame ${f+1}`);
  manifest.frames.push({ file: filename, durationMs: 1000/6, bounds: [minX,minY,maxX,maxY] });
  console.log(`${filename}: true alpha, ${Math.round(clear/(size*size)*100)}% transparent, bounds [${[minX,minY,maxX,maxY]}]`);
}
await writeFile('public/frames/manifest.json',JSON.stringify(manifest,null,2)+'\n');
await sharp({create:{width:1536,height:1024,channels:4,background:{r:0,g:0,b:0,alpha:0}}})
  .composite(buffers.map((input,i)=>({input,left:(i%3)*512,top:Math.floor(i/3)*512})))
  .png().toFile('public/frames/running-atlas.png');
// Contact sheet preview against dark green for inspecting edge quality.
await sharp({create:{width:1536,height:1024,channels:4,background:'#343830'}})
  .composite(buffers.map((input,i)=>({input,left:(i%3)*512,top:Math.floor(i/3)*512})))
  .png().toFile('assets/cutout-proof.png');
execFileSync('zip',['-q','-j','public/running-cycle.zip',...manifest.frames.map(f=>`public/frames/${f.file}`),'public/frames/manifest.json','public/frames/running-atlas.png','assets/generation-prompt.txt']);
