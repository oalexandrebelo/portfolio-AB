// Projeção ortogonal dos pontos de mão e cérebro da série AB V11.
// Renderiza a luz por soma aditiva numa textura que funciona sem JS e sem GPU.
import {readFileSync,writeFileSync} from 'node:fs';
import {deflateSync,crc32} from 'node:zlib';
const bytes=readFileSync(new URL('v11.bin',import.meta.url));
const width=1216, channel=new Float32Array(width*width), blues=new Float32Array(width*width);
const dust=[];
for(let k=0;k<bytes.length;k+=7){
  const x=bytes.readUInt16LE(k)/65535,y=bytes.readUInt16LE(k+2)/65535,depth=bytes[k+4]/255;
  const l=bytes[k+5]/255,s=bytes[k+6]/255,near=depth*.62+.55;
  const cx=x*width,cy=y*width,brightness=(.58+s*.72)*near;
  if(k%91===0)dust.push(...bytes.slice(k,k+7));
  const r=.72+s*.9+depth*.23;
  for(let j=Math.floor(cy)-10;j<=cy+10;j++)for(let i=Math.floor(cx)-10;i<=cx+10;i++){
    const q=((i-cx)**2+(j-cy)**2)/(r*r);
    const v=brightness*(Math.exp(-q*.76)+.075*Math.exp(-q*.09));
    channel[j*width+i]+=v*(.21+.94*l*l);blues[j*width+i]+=v;
  }
}
const buffer=Buffer.alloc(width*(3*width+1));
for(let j=0;j<width;j++)for(let i=0;i<width;i++){
 const k=j*width+i,idx=j*(width*3+1)+1+i*3;
 const lum=channel[k],light=blues[k];
 buffer[idx]=255*(1-Math.exp(-.61*lum*lum));
 buffer[idx+1]=255*(1-Math.exp(-1.02*lum));
 buffer[idx+2]=255*(1-Math.exp(-2.34*light));
}
const u=v=>{const b=Buffer.alloc(4);b.writeUInt32BE(v);return b};
function block(n,bytes){
 const body=Buffer.concat([Buffer.from(n),bytes]);
 return Buffer.concat([u(bytes.length),body,u(crc32(body))]);
}
const head=Buffer.concat([u(width),u(width),Buffer.from([8,2,0,0,0])]);
writeFileSync(new URL('campo-art.png',import.meta.url),Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),block('IHDR',head),block('IDAT',deflateSync(buffer)),block('IEND',Buffer.alloc(0))]));
writeFileSync('dist/media/luz.bin',Buffer.from(dust));
