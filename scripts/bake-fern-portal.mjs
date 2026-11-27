import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
// Bake dense, irregular fern fronds once. The browser composites only 3 images.
const random = seed => { let n=Math.imul(seed ^ 0x9e3779b9,0x85ebca6b); n=Math.imul(n^(n>>>16),0xc2b2ae35); return ((n^(n>>>13))>>>0)/4294967296; };
await mkdir('public/portal', { recursive: true });
for (let layer=0;layer<3;layer++) {
  let body='';
  for(let ring=layer*4;ring<layer*4+4;ring++) {
    const radius=350-ring*20;
    for(let i=0;i<42;i++) {
      const seed=ring*101+i, angle=i*360/42+ring*29+(random(seed)-.5)*9;
      const r=radius+(random(seed+91)-.5)*28;
      const rotate=random(seed+221)*360;
      const scale=(.95-ring*.033)*(.72+random(seed+322)*.65);
      const light=30-ring*1.75+random(seed+17)*9;
      body+=`<g transform="translate(450 450) rotate(${angle}) translate(0 ${r}) rotate(${rotate}) scale(${scale})">`;
      body+=`<path d="M0 12 Q-9 -50 5 -126" stroke="hsl(88 20% ${light+5}%)" stroke-width="1.2" fill="none"/>`;
      for(let j=0;j<17;j++) {
        const y=-j*7, length=31*Math.sin((j+2)/20*Math.PI)*(.8+random(seed+j*3)*.4);
        for(const sign of [-1,1]) {
          const lean=4+random(seed+j+31)*9;
          body+=`<path d="M-2 ${y} Q${sign*length*.55} ${y-lean-11} ${sign*length} ${y-lean} Q${sign*length*.7} ${y+5} -2 ${y+2}Z" fill="hsl(${94+random(seed+j)*24} ${21+random(seed+2)*12}% ${light+random(seed+j+9)*5}%)"/>`;
          body+=`<path d="M-2 ${y} L${sign*length*.86} ${y-lean}" stroke="#95a47a" stroke-opacity=".16" stroke-width=".65"/>`;
        }
      }
      body+='</g>';
    }
  }
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="-70 -70 1040 1040"><defs><radialGradient id="hole" gradientUnits="userSpaceOnUse" cx="450" cy="450" r="450"><stop offset="0" stop-color="black"/><stop offset=".16" stop-color="black"/><stop offset=".24" stop-color="white"/><stop offset="1" stop-color="white"/></radialGradient><mask id="mask"><rect x="-100" y="-100" width="1100" height="1100" fill="url(#hole)"/></mask></defs><g mask="url(#mask)">${body}</g></svg>`;
  await sharp(Buffer.from(svg)).webp({ quality:90, alphaQuality:95 }).toFile(`public/portal/fern-layer-${layer}.webp`);
}
