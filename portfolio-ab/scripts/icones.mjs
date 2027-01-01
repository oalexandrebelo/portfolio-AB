// Exportação manual dos ícones da marca. Requer Inkscape e ImageMagick.
// Os arquivos já exportados ficam em public. O build da Vercel não depende desses programas.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const out=fileURLToPath(new URL('../../public/', import.meta.url));
const mark=readFileSync(new URL('../dist/media/ab.svg', import.meta.url),'utf8');
const svg=(safe=1,plate=0)=>{
  // A silhueta do monograma e da órbita vem do vetor AB. Compensação óptica nas abas.
  const paths=mark.slice(mark.indexOf('>')+1,mark.lastIndexOf('</svg>')).trim()
    .replace(/fill="(#[\da-f]+)"/ig,(_,color)=>`fill="${color}" stroke="${color}" stroke-width="${plate ? color==='#070808'?1.65:3.5 : 0}"`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <rect width="200" height="200" rx="${plate}" fill="white"/>
  <g transform="translate(100 100) scale(${safe}) translate(-102 -100)" stroke-linejoin="round">
  ${paths}
  </g>
</svg>\n`;
};
const fav=svg(1,41);
for(const file of ['favicon.svg','icon.svg'])writeFileSync(join(out,file),fav);
function exportPNG(source,filename,size){
  execFileSync('inkscape',['--pipe','--export-type=png','--export-width='+size,'--export-filename='+join(out,filename)],{input:source});
}
exportPNG(fav,'favicon-96x96.png',96);
execFileSync('convert',[join(out,'favicon-96x96.png'),'-define','icon:auto-resize=64,48,32,24,16',join(out,'favicon.ico')]);
for(const file of ['apple-touch-icon.png','apple-icon.png'])exportPNG(svg(.88),file,180);
for(const size of [192,512])exportPNG(svg(.74),'web-app-manifest-'+size+'x'+size+'.png',size);
