/** A painted focus target for the lens study, not an observation of Legion. */
export function captain_study() {
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 750
  const brush = canvas.getContext('2d')
  if (!brush) throw new Error('Canvas 2D unavailable')
  let seed = 43
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const oval = (color: string, x: number, y: number, w: number, h: number) => {
    brush.fillStyle = color
    brush.beginPath()
    brush.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    brush.fill()
  }
  const poly = (color: string, ...p: number[]) => {
    brush.fillStyle = color
    brush.beginPath()
    for (let i = 0; i < p.length; i += 2) brush.lineTo(p[i], p[i+1])
    brush.closePath()
    brush.fill()
  }
  const sea = brush.createLinearGradient(0, 100, 200, 750)
  sea.addColorStop(0, '#245a66')
  sea.addColorStop(.54, '#37a7a2')
  sea.addColorStop(1, '#96dcc1')
  brush.fillStyle = sea
  brush.fillRect(0, 0, 1200, 750)
  for (let i = 0; i < 850; i++) {
    const x = random()*1200, y = random()*750, w = random()**3*56 + 2
    poly(i%3 ? '#caffdf47' : '#0b596727', x-w,y+4, x,y-2, x+w,y-4, x+4,y+1)
  }
  const tree = (x: number, y: number, s: number) => {
    brush.save()
    brush.translate(x,y)
    brush.scale(s,s)
    oval('#234f425e', 21,2,47,12)
    poly('#634639', -5,3, -3,-85, 5,-85, 6,2)
    for (let i = 0; i < 3; i++) {
      const w = 41 - i*8, b = -24-i*31
      poly('#20564b', -w,b, 0,b-65, w,b, 6,b+12)
      poly(i === 2 ? '#96b94b' : '#55964d', -w,b, 0,b-65, 6,b+12)
      poly('#b4cd5b', -w,b, 0,b-65, -w*.55,b-4)
    }
    brush.restore()
  }
  poly('#1a6769',0,0,1200,0,1200,112,855,150,760,122,326,222,0,253)
  poly('#b58358',0,0,1200,0,1200,94,870,129,760,103,332,203,0,236)
  poly('#ebc575',0,0,1200,0,1200,74,870,107,760,88,332,178,0,217)
  poly('#a7bb55',0,0,1200,0,1200,52,855,97,760,71,340,153,0,193)
  for (let i = 0; i < 31; i++) tree(i*43,146-i*3-random()*64,.6+random())
  for (const x of [210,380,960]) {
    const y = 176-x*.09
    poly('#ffe6a4',x-56,y,x-56,y-73,x+60,y-86,x+60,y-14)
    poly('#d18651',x+60,y-14,x+60,y-86,x+92,y-65,x+92,y-25)
    poly('#aa4533',x-70,y-60,x-35,y-128,x+81,y-141,x+56,y-75)
    poly('#f27245',x-70,y-64,x-40,y-134,x+81,y-144,x+48,y-78)
    for (let j = 0; j < 3; j++) oval('#264851',x-35+j*32,y-34-j*4,9,14)
  }
  // The reflected hull breaks into shorter ripples further from the boat.
  brush.save()
  const cx = 644, cy = 394
  brush.translate(cx,cy)
  brush.rotate(-.115)
  for (let i = 0; i < 150; i++) {
    const y = random()*120
    oval(i%3 ? '#12455856' : '#eea35866', random()*360-195,y+32,random()*40,2)
  }
  for (let i = 0; i < 125; i++) {
    const x = random()*480
    oval('#d9fff4ac',-134-x,(x*.2+random()*32)*(i%2 ? 1 : -1)+48,random()*18+1,random()*2+1)
  }
  const navy = '#19384b', cream = '#fff0b5', red = '#dc5134', shade = '#883932'
  poly(navy,-214,-23,180,-22,219,7,169,67,102,88,-154,86,-198,57)
  poly(red,-210,1,208,13,178,49,112,71,-162,70,-202,42)
  poly('#ffb44c',-206,11,206,15,192,28,110,48,-171,46,-205,26)
  poly(cream,-224,-35,-161,-64,134,-64,231,-12,209,17,115,40,-175,38,-221,11)
  poly('#c77e45',-208,-29,-154,-55,130,-55,214,-10,117,25,-169,25,-208,6)
  for (let i = 0; i < 7; i++) poly('#995239',-183,-46+i*11,144,-46+i*11,149,-44+i*11,-181,-44+i*11)
  for (const x of [-155,-93,132]) {
    oval(navy,x,43,17,20)
    oval('#425363',x-2,41,13,16)
    oval(shade,x,42,7,10)
    poly(cream,x-3,27,x+3,27,x+3,35,x-3,35)
  }
  // Cabin, stack, swallowtail pennant.
  poly('#edac5e',-166,-5,-166,-95,-43,-95,-43,9)
  poly('#ae5735',-43,9,-43,-95,-11,-112,-11,-16)
  for (const x of [-146,-106,-66]) {
    oval(cream,x,-46,17,21)
    oval(navy,x,-46,13,17)
    oval('#69b7bb',x-3,-50,8,10)
  }
  poly(shade,-182,-82,-176,-99,-10,-122,0,-101,-39,-78)
  poly('#f77342',-185,-94,-152,-124,-6,-124,-42,-93)
  poly(navy,-136,-112,-140,-163,-103,-163,-107,-112)
  poly(red,-142,-138,-144,-160,-100,-160,-101,-138)
  oval(navy,-122,-160,22,6)
  for (let i = 0; i < 6; i++) oval('#fff7daab',-123-i*30,-181-i*14,12+i*4,10+i*2)
  poly(navy,86,0,86,-181,91,-181,91,0)
  poly('#ff6841',88,-177,22,-191,38,-170,16,-158,88,-149)
  oval(cream,88,-182,5,5)
  // Captain, anchored at the boots. Keep brim and toes in the same sharp band.
  oval('#623c3980',19,6,43,9)
  for (const x of [3,28]) oval(navy,x,2,12,7)
  poly(navy,-7,-1,-6,-46,34,-46,39,0)
  poly('#ffb536',-12,-14,-9,-51,13,-64,36,-49,42,-12)
  poly('#fff1ab',-8,-49,15,-30,34,-52,22,-62,4,-61)
  poly(red,4,-47,29,-45,20,-34,26,-20,15,-23)
  oval('#a4472b',12,-72,32,30)
  oval('#ffaf69',20,-74,28,25)
  oval('#ffd28b',27,-77,22,19)
  oval('#ffac60',49,-71,8,6)
  oval('#ef7650',20,-65,8,4)
  oval(navy,35,-76,3,4)
  oval(cream,24,-54,23,9)
  oval(cream,43,-63,12,5)
  oval(navy,18,-92,40,9)
  oval(navy,43,-88,23,6)
  poly(cream,-20,-95,-26,-111,2,-123,48,-117,52,-98,24,-92)
  oval('#fff9df',12,-111,39,11)
  oval(navy,31,-104,8,8)
  oval('#ffd466',31,-104,4,4)
  oval('#ee812f',1,-32,12,15)
  oval('#ffbf74',13,-31,8,7)
  for (const x of [58,106,155,198]) poly(navy,x,22,x,-6,x+4,-6,x+4,22)
  poly(cream,54,-8,205,-8,205,-4,54,-4)
  brush.restore()
  // Near quay and wildflowers.
  poly('#8a4b37',0,557,205,620,556,701,1200,562,1200,750,0,750)
  poly('#c7cb59',0,578,200,645,556,722,1200,587,1200,750,0,750)
  for (let i = 0; i < 15; i++) {
    const x = 975+i*13, y = 493+i*12
    poly(i%2 ? '#b9693c' : '#d28446',x,y,x+120,y-20,x+132,y-9,x+11,y+11)
  }
  for (const x of [992,1096,1165]) {
    const y = x === 1165 ? 565 : 474
    poly('#643c32',x-12,y,x+12,y,x+12,y+55,x-12,y+55)
    oval('#f2bd70',x,y,12,6)
  }
  for (let i = 0; i < 8; i++) tree(i*45-30,673+i*13,1.45+random())
  for (let i = 0; i < 125; i++) oval(i%2 ? '#fff2b3' : '#fb7431',random()*1200,716+random()*45,7,6)
  return { canvas, subject: { x: (cx+10)/1200, y: (cy-58)/750, half_width: .048, half_height: .097 } }
}
