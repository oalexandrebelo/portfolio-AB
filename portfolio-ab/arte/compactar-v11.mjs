// Entrada: assets/data/particles.bin do pacote original AB V11. A ordenação
// espacial, a correspondência de cada par AB → mão e a semente são da V11.
import { readFileSync, writeFileSync } from 'node:fs';
const raw = readFileSync(process.argv[2]);
if(raw.length!==28000*40) throw Error('Esperado o buffer AB V11 com 28.000 pontos');
const bytes = Buffer.alloc(28000*11);
const quant = (v,max=255) => Math.round(max*Math.min(1,Math.max(0,v)));
for(let i=0;i<28000;i++){
  const value=k=>raw.readFloatLE((10*i+k)*4);
  // viewBox do monograma 185:104. Espaço alvo quadrado com margem para paralaxe.
  for(const [j,u] of [value(3)/4.5+.5,.5-value(4)/4.5,value(0)/4.75+.5,.5-value(1)/4.75].entries()){
    bytes.writeUInt16LE(quant(u,65535),i*11+2*j);
  }
  bytes[11*i+8]=quant(value(2)/.8);
  bytes[11*i+9]=quant(value(6));
  bytes[11*i+10]=quant(value(9));
}
writeFileSync(new URL('../dist/media/trajeto.bin',import.meta.url),bytes);
