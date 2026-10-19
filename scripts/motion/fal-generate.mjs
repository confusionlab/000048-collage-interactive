import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { jobs, model, identity } from './jobs.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
process.chdir(root);
for (const name of ['.env.local','.env']) {
 try {
  const text=await fs.readFile(name,'utf8');
  const match=text.match(/^\s*(?:export\s+)?FAL_KEY\s*=\s*(.*?)\s*$/m);
  if (match && !process.env.FAL_KEY) process.env.FAL_KEY=match[1].replace(/^(['"])(.*)\1$/,'$2').trim();
 } catch(e) {if(e.code!=='ENOENT')throw e;}
}
const args=process.argv.slice(2);
const dry=args.includes('--plan');
const id=args.find(a=>!a.startsWith('--')) ?? 'walk-left';
const selected=jobs.find(j=>j.id===id);
if(!selected)throw new Error(`Unknown job. Choose: ${jobs.map(j=>j.id).join(', ')}`);
const base=`assets/characters/char-001/jobs/${id}`;
await fs.mkdir(base,{recursive:true});
// Equal-size portrait boundaries. Keep the entire body; never crop to individual bounds.
for(const [name,input] of [['start',selected.start],['end',selected.end]]) {
 await sharp(input).resize(576,1024,{fit:'contain',background:'#ffffff'}).png().toFile(`${base}/${name}.png`);
}
const prompt=selected.prompt;
const hash=crypto.createHash('sha256');
hash.update(JSON.stringify({model,...selected}));
for(const p of [identity,`${base}/start.png`,`${base}/end.png`])hash.update(await fs.readFile(p));
const fingerprint=hash.digest('hex');
const plan={id,model,fingerprint,durationSeconds:selected.duration,identity,start:`${base}/start.png`,end:`${base}/end.png`,prompt,status:'planned'};
await fs.writeFile(`${base}/plan.json`,JSON.stringify(plan,null,2)+'\n');
console.log(`Prepared ${id}: ${selected.duration}s, character reference + start/end frames.`);
if(dry){console.log('Plan only. No upload or generation request sent.');process.exit(0);}
if(!process.env.FAL_KEY){console.error('BLOCKED: Set FAL_KEY in the project .env.local file. No request was sent.');process.exit(2);}
const {fal}=await import('@fal-ai/client');
fal.config({credentials:process.env.FAL_KEY});
const journalPath=`${base}/request.json`;
let journal;
try{journal=JSON.parse(await fs.readFile(journalPath,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(journal && journal.fingerprint!==fingerprint)throw new Error('Inputs changed. Use a new job ID to preserve the previous generation.');
if(journal?.status==='downloaded'){console.log(`Already downloaded: ${base}/master.mp4`);process.exit(0);}
if(journal && !journal.requestId)throw new Error('Previous submission outcome is uncertain. Inspect fal request history before retrying to avoid duplicate charges.');
const save=async()=>{await fs.writeFile(`${journalPath}.tmp`,JSON.stringify(journal,null,2)+'\n');await fs.rename(`${journalPath}.tmp`,journalPath);};
if(!journal){
 const dataUrl=async p=>'data:image/png;base64,'+(await fs.readFile(p)).toString('base64');
 const input={prompt,start_image_url:await dataUrl(plan.start),end_image_url:await dataUrl(plan.end),image_urls:[await dataUrl(identity)],duration:String(selected.duration),aspect_ratio:'9:16',generate_audio:false};
 // Persist BEFORE submission: an uncertain network response must not create duplicates.
 journal={fingerprint,model,status:'submitting',createdAt:new Date().toISOString()};await save();
 try{const submitted=await fal.queue.submit(model,{input});journal.requestId=submitted.request_id;journal.status='queued';await save();}
 catch(e){console.error(`Submission failed or uncertain (${e.status ?? 'network'}). Request details are not printed because they may include reference images.`);process.exit(3);}
}
const deadline=Date.now()+45_000;
while(Date.now()<deadline){
 let status;
 try{status=await fal.queue.status(model,{requestId:journal.requestId,logs:false});}
 catch(e){console.error(`Status check failed (${e.status ?? 'network'}). Rerun this job to resume the same request.`);process.exit(3);}
 console.log(`${id}: ${status.status}`);
 if(status.status==='COMPLETED'){
  const result=await fal.queue.result(model,{requestId:journal.requestId});
  const url=result.data?.video?.url;
  if(!url)throw new Error('Completed request has no video URL; inspect fal before retrying.');
  const response=await fetch(url);
  if(!response.ok)throw new Error(`Video download failed: HTTP ${response.status}`);
  await fs.writeFile(`${base}/master.mp4.tmp`,Buffer.from(await response.arrayBuffer()));
  await fs.rename(`${base}/master.mp4.tmp`,`${base}/master.mp4`);
  journal.status='downloaded';journal.completedAt=new Date().toISOString();await save();
  console.log(`Downloaded ${base}/master.mp4. Review motion before publishing assets.`);process.exit(0);
 }
 await new Promise(r=>setTimeout(r,5000));
}
console.log('Still queued/running. Rerun the same command to resume; it will not submit again.');
