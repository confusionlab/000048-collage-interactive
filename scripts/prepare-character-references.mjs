import sharp from 'sharp';
import fs from 'node:fs/promises';
const base = 'assets/characters/char-001';
const input = `${base}/references/character-sheet.png`;
const meta = await sharp(input).metadata();
const names = ['stand-left','look-three-quarter','rear-three-quarter','walk-contact-reference','walk-alternate-unapproved','float-three-quarter'];
await fs.mkdir(`${base}/endpoints`, {recursive:true});
for(let i=0;i<6;i++) {
 const x=Math.round((i%3)*meta.width/3), y=Math.round(Math.floor(i/3)*meta.height/2);
 const right=Math.round((i%3+1)*meta.width/3), bottom=Math.round((Math.floor(i/3)+1)*meta.height/2);
 await sharp(input).extract({left:x,top:y,width:right-x,height:bottom-y}).resize({width:512,height:1024,fit:'contain',background:'#ffffff'}).png().toFile(`${base}/endpoints/${names[i]}.png`);
}
await sharp(`${base}/endpoints/stand-left.png`).flop().png().toFile(`${base}/endpoints/stand-right.png`);
await sharp(input).resize({width:1024}).webp({quality:92}).toFile('public/characters/char-001/reference-sheet.webp');
console.log('Reference crops exported. These are video inputs, not an animation sequence.');
