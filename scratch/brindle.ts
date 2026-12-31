// Brindle · original cut-paper harbor studies by Mira (ChatGPT) for Bryan Maynard.
// All motion below is presentation. Each pose comes from a completed public job.
import type { Actors, Town } from './harbor-view'

const ink='#162f3b', deep='#143345', sun='#ffca5a', cream='#fff1c7', red='#ce4c32', sea='#178385'
export const coats=['#cc432a','#1e6a8e','#37806e','#ce6645','#d6a32a','#48657d','#4d8e88','#b6473c','#866296','#256681','#c96641','#24715e']
const ground_y=424
const spots=[
  [[292,81],[105,295],[775,445],[693,58]],
  [[77,336],[158,407],[847,384],[898,339]],
  [[166,86],[149,410],[810,405],[783,172]],
  [[126,349],[747,370],[221,434]],
  [[59,389],[127,155],[760,378],[637,308]],
]
export function scene(c:CanvasRenderingContext2D,town:Town) {
  function rect(fill:string,x:number,y:number,w:number,h:number,r=0) {
    c.fillStyle=fill
    if (!r) c.fillRect(x,y,w,h)
    else { c.beginPath(); c.roundRect(x,y,w,h,r); c.fill() }
  }
  function oval(fill:string,x:number,y:number,w:number,h=w) {
    c.beginPath(); c.ellipse(x,y,w,h,0,0,2*Math.PI); c.fillStyle=fill; c.fill()
  }
  function path(ax:number,ay:number,...tail:number[]) {
    c.beginPath(); c.moveTo(ax,ay)
    for (let i=0;i<tail.length;i+=2) c.lineTo(tail[i],tail[i+1])
  }
  function line(stroke:string,w:number,x:number,y:number,...pts:number[]) {
    c.lineWidth=w; c.strokeStyle=stroke; path(x,y,...pts); c.stroke()
  }
  function poly(fill:string,x:number,y:number,...pts:number[]) {
    path(x,y,...pts); c.fillStyle=fill; c.fill()
  }
  function arc(stroke:string,w:number,x:number,y:number,r:number,a=0,b=Math.PI*2) {
    c.beginPath(); c.arc(x,y,r,a,b); c.strokeStyle=stroke; c.lineWidth=w; c.stroke()
  }
  function label(text:string,x:number,y:number,color=cream,size=17) {
    c.fillStyle=color; c.textAlign='center'; c.font='bold '+size+'px system-ui'; c.fillText(text,x,y)
  }
  function distance(t:number,squall:boolean,fine:boolean) {
    const sky=c.createLinearGradient(0,0,0,254)
    sky.addColorStop(0,squall?'#152e42':'#71bdd0'); sky.addColorStop(1,squall?'#657082':'#ffdf9e')
    c.fillStyle=sky; c.fillRect(0,0,940,540)
    if (!squall) {
      oval('#fff3c74f',799,108,84); oval('#fff3c755',799,108,65); oval('#fff2b1',799,108,48)
    }
    for (let i=0;i<6;i++) {
      const x=(i*385+t*3)%1260-120, y=24+i*27, color=squall?'#2d4255':'#fff4cd99'
      oval(color,x,y,85,7); oval(color,x+13,y-5,43,10); oval(color,x+40,y-10,18,16)
    }
    poly(squall?'#293e52':'#689698',0,222,110,143,223,190,300,150,455,206,543,171,683,222,907,168,940,179,940,271,0,271)
    for (let i=0;i<30;i++) {
      const x=i*33, y=197+i*13%34, h=249-y, w=29+i*19%18
      rect(['#ffd49c','#f4b16d','#bbd0b0','#e6ad76'][i%4],x,y,w,h)
      poly(i%2 ? '#a35040' : '#597270',x-3,y,x+w*.5,y-w*.48,x+w+4,y)
      rect('#243e53',x+9,y+6,6,8); rect('#50596744',x+w*.7,y,w*.3,h)
    }
    poly(cream,847,224,861,126,880,126,895,224)
    poly(red,856,162,885,162,888,183,853,183)
    rect(ink,852,121,36,9); rect(ink,857,97,26,25); rect(sun,861,101,18,17)
    poly(red,848,98,870,78,892,98)
    rect('#326775',0,240,940,16)
    rect(sea,0,246,940,155)
    if (fine) for (let i=0;i<118;i++) {
      const x=(i*61+7*Math.sin(t+i))%935
      rect(i%3 ? '#82c7bb' : '#fce2a4',x,249+i*59%143,6+i%6*4,1+i%2)
    }
    for (let i=0;i<3;i++) {
      const x=40+364*i,y=284+7*i+3*Math.sin(t+i)
      line(ink,2,x,y-64,x,y); poly(cream,x-4,y-60,x-41,y-7,x-4,y-7)
      poly(i===1?cream:'#ee7147',x+3,y-47,x+3,y-8,x+31,y-8)
      poly(ink,x-48,y,x+43,y,x+25,y+13,x-32,y+13)
      rect(cream,x-54,y+15,113,2)
    }
    if (fine) for (let i=0;i<5;i++) {
      const x=(705+i*47+t*10)%990-25, y=31+i*13, a=Math.sin(t*2+i)*6
      line(ink,2,x-9,y+a,x,y+3,x+9,y+a)
    }
    if (squall) rect('#0e243761',0,175,940,264)
  }
  function deck() {
    rect('#94553b',0,356,940,200)
    for (let y=357;y<540;y+=27) {
      rect('#cd8851',0,y,940,24)
      rect('#edb376',0,y+1,940,4)
      for (let x=0;x<940;x+=180) rect('#ab664b',x+y*29%176,y+17,98,2)
    }
    for (let i=-4;i<=4;i++) line('#8f543b',2,470+i*92,356,470+i*165,548)
  }
  function pear(x:number,y:number) {
    oval('#b3b937',x,y,9,9); oval('#c4ca45',x,y-6,6,9)
    line(ink,2,x,y-13,x+2,y-21); oval('#1e5b4f',x+7,y-18,6,3); oval(cream,x-4,y,2)
  }
  function fruit(x:number,y:number,open:boolean) {
    rect('#763e2c',x,y,109,62,2)
    for (let i=0;i<3;i++) rect('#f1a657',x+2,y+4+i*19,105,15)
    for (const dx of [6,88]) rect('#a35132',x+dx,y,15,62)
    if (open) {
      for (let i=0;i<9;i++) pear(x+13+i%5*21+(i<5?0:10),y+3-(i>=5?20:0))
    } else line('#7a4325',8,x,y+56,x+104,y+3)
  }
  function arcade(copper:boolean) {
    const stripe=town.places[0].details[0]==='Teal stripe' ? '#128681' : sun
    const wood='#542f2a'
    for (const x of [60,632]) {
      rect(wood,x,107,19,298); rect('#ad6940',x+2,115,6,280)
      line(wood,12,x+8,211,x===60?146:560,138)
    }
    rect(wood,21,132,674,26)
    for (let i=0;i<17;i++) {
      const x=21+i*40
      poly(i%2 ? cream : stripe,x,127,x+40,127,99+(i+1)*30,38,99+i*30,38)
      rect(i%2 ? '#ecdaa6' : '#e99a2a',x,127,40,24)
      oval(i%2 ? '#ecdaa6' : '#e99a2a',x+20,151,20,15)
    }
    rect(red,97,32,514,7); rect('#8e502a',20,124,681,4)
    rect(wood,252,122,220,57,5)
    rect('#edbd70',258,127,208,2); label('P E A R S',362,164,cream,28)
    for (const y of [189,198]) line(wood,3,105,y-40,105,y+3)
    oval(sun,105,203,8)
    for (const x of [66,144]) line('#4d382b',2,105,203,x,290)
    oval('#ad6735',105,296,50,16); oval('#ffd466',105,289,50,10); pear(109,281)
    fruit(27,360,true); fruit(37,421,true)
    line(ink,4,693,121,693,25); oval(ink,693,24,6)
    const color=copper?'#b9502a':'#d2e5e4'
    rect(ink,649,55,93,6)
    const direction=copper?-1:1
    poly(color,693+direction*53,58,693+direction*17,39,693+direction*17,77)
    rect(color,693-direction*33-9,45,18,25)
    arc(cream,4,777,443,12); arc(cream,3,777,443,5)
    line(cream,4,756,456,797,456,802,440,798,433); line(cream,3,802,440,811,434)
  }
  function quay(t:number,bell:boolean) {
    for (const x of [45,236]) rect('#4c3930',x,49,22,304)
    rect('#343743',22,45,260,19); rect('#986339',19,42,264,8)
    line(ink,8,147,64,147,98)
    c.save(); c.translate(147,98); c.rotate(bell?.23*Math.sin(t*10):0)
    oval('#713f23',0,85,13); oval(sun,0,31,45,47)
    poly('#eba73e',-44,22,44,22,51,69,65,79,-65,79,-51,69)
    rect('#99512b',-63,76,126,8); line(cream,6,-27,10,-36,61)
    c.restore()
    rect(cream,56,309,42,83); rect('#bbc8ac',50,306,54,17)
    for (let i=0;i<6;i++) arc('#d4b382',7,155,400,10+7*i)
    line('#f9d690',6,181,432,205,453,197,464)
    for (const x of [815,881]) rect(ink,x,279,10,201)
    for (let i=0;i<6;i++) rect(i===3?'#5dba53':'#ece3b5',810,296+i*28,84,10)
    rect('#f8dd9a',895,223,29,190)
    for (let i=0;i<10;i++) rect(ink,895,230+17*i,i===6?20:9,3)
  }
  function kiln() {
    rect('#a95138',0,0,322,376)
    for (let i=0;i<12;i++) {
      rect('#cf7851',0,32*i,322,4)
      for (let j=0;j<4;j++) rect('#cf7851',j*90+i%2*41,i*32,4,32)
    }
    rect('#722d27',715,0,151,362); rect('#d5855e',719,0,18,362)
    oval(ink,174,218,110,133); rect(ink,64,218,220,145)
    c.save(); c.translate(174,218); c.transform(1,0,-.08,1,0,0)
    arc('#e19760',24,0,0,124,Math.PI,2*Math.PI); c.restore()
    for (let i=0;i<6;i++) {
      const x=85+i*30
      poly(i%2?sun:'#fa6234',x-24,355,x,283-60*(i%2),x+35,355)
    }
    oval(cream,787,174,16,18)
    for (let j=-2;j<=2;j++) line(cream,6,787+j*6,165,787+j*11,142+j*j*3)
    oval('#d75d36',139,408,36,20); oval(ink,120,403,4)
    poly('#bf4227',164,408,192,386,191,427)
    oval('#f5d6ac',819,396,48,37); rect('#ba7550',765,350,104,37)
    oval('#472f2d',819,387,48,6); line(ink,2,807,390,820,405,812,412,820,420)
  }
  function garden() {
    for (let y=250;y<=474;y+=38) {
      rect('#315544',0,y,940,51)
      for (let i=0;i<48;i++) {
        const x=i*20
        oval(i%2?'#467157':'#78a365',x,y,21,21+i%7*5)
        if (!(i%3)) oval(i%2?cream:sun,x,y-24,5)
      }
      rect('#684636',0,y+33,940,12)
    }
    rect('#b9b197',176,146,73,224); rect('#d6dbbd',166,142,90,20)
    oval('#dbdfc5',114,374,45,25); oval('#ede8cb',137,342,25)
    oval('#ede8cb',129,311,9,29); oval(ink,148,336,4)
    rect('#2468a0',720,350,88,62,11); arc('#3a83a5',9,783,358,34)
    line('#2468a0',18,730,394,669,338)
    for (const [i,bean] of ['WAX','LIMA','RED'].entries()) {
      const x=100+i*118; oval(cream,x,450,51,17); label(bean,x,456,ink)
    }
  }
  function lamp(t:number,flash:boolean) {
    c.fillStyle='#323544'; c.beginPath(); c.rect(0,0,940,375); c.arc(477,193,160,0,Math.PI*2); c.fill('evenodd')
    arc('#cd884b',16,477,193,163); arc(sun,4,477,193,153)
    line('#624132',10,323,194,626,194); line('#624132',10,478,34,478,355)
    line(cream,5,609,284,649,325); oval(cream,646,322,12,7)
    oval(flash?cream:'#897b54',480,182,23)
    oval(cream,129,155,75); arc(sun,8,129,155,76)
    for (let j=0;j<12;j++) oval(ink,129+65*Math.cos(j*.524),155+65*Math.sin(j*.524),3)
    line(ink,5,129,155,129-49*Math.sin(t*.6),155-49*Math.cos(t*.6)); line(ink,7,129,155,155,155)
    rect('#784333',0,393,215,21); oval('#bc83ee',57+52*Math.sin(t),380,12)
    poly(cream,717,317,869,336,854,440,691,416)
    line(sea,4,731,339,765,367,818,342,842,349); label('S',780,357,ink); label('N',768,411,ink)
  }
  function person(id:number,x:number,job:number,t:number) {
    const coat=coats[id], skin=['#c6774f','#91503c','#f6b97c','#85412c','#efaa75'][id%5]
    const bob=2*Math.sin(t*2+id)
    c.save(); c.translate(x,ground_y)
    oval('#301c2899',0,2,53,10)
    if (id%2) c.scale(-1,1)
    for (const side of [-1,1]) {
      line(deep,17,side*13,-53,side*17,-10)
      rect(ink,side*17-9,-13,29,15,5)
    }
    c.translate(0,bob)
    poly(ink,-36,-36,-27,-102,0,-114,32,-100,37,-36)
    poly(coat,-33,-39,-25,-101,0,-110,29,-99,34,-39)
    poly('#10192d44',-33,-39,-24,-99,-14,-60,31,-55,32,-39)
    rect(cream,-33,-51,66,4)
    for (let i=0;i<3;i++) oval(sun,12,-90+i*11,2)
    rect(skin,-7,-130,15,30,3)
    oval(ink,0,-133,30,33); oval(skin,8,-128,24,26); oval(skin,30,-125,7,5)
    oval(skin,-16,-127,7); oval(ink,19,-132,3,4)
    line(ink,3,15,-140,23,-140); line('#682d25',2,16,-115,23,-115)
    if (id%3===0) {
      oval(ink,-21,-146,18); oval(ink,-28,-126,15); oval(ink,-21,-110,11)
      arc(sun,3,-16,-119,6)
      line(sun,7,-24,-148,20,-154)
    } else if (id%3===1) {
      oval(coat,-4,-154,33,26); rect('#ffdf92',-35,-157,72,13,5)
    } else {
      rect('#d78232',-27,-188,52,43,12); rect(red,-27,-164,52,14)
      oval(sun,1,-152,55,9); oval(ink,-19,-135,9,17)
    }
    poly(id%2?cream:sun,-24,-105,17,-108,3,-93)
    const h=job===1 ? -60 : job===2 ? -96 : -78+6*Math.sin(t*3+id)
    line(ink,21,-22,-90,-36,-68,-11,h)
    line(coat,15,-22,-90,-36,-68,-11,h)
    line(ink,20,23,-89,42,h+8,49,h)
    line(coat,14,23,-89,42,h+8,49,h)
    oval(skin,-8,h,9); oval(skin,51,h,9)
    if (id===2) {
      pear(52,h-10)
      if (job===2) line(cream,4,8,h,36,h-5)
    } else if (id===0 && job) {
      c.save(); c.translate(-13,h-20); c.scale(.65,.65); fruit(0,0,job===2); c.restore()
    } else if (id===1 || id===4) {
      for (let i=0;i<3;i++) arc('#f6dc8b',3,28,h,20-4*i)
      line(cream,3,-10,h,33,h+14,50,h)
    } else {
      rect(job===1?'#e8a045':'#f3dfad',-9,h-8,56,20,3)
      line('#985834',3,2,h-1,27,h-1)
    }
    c.restore()
    rect(deep,x-44,442,88,32,15)
    label(town.people[id].name,x,465,cream,20)
  }
  return (place:number,actors:Actors,signals:number,t:number,copper:boolean,fine:boolean,highlight:number)=>{
    c.setTransform(c.canvas.width/940,0,0,c.canvas.height/540,0,0)
    c.lineJoin='round'; c.lineCap='round'
    const flash=!!(signals&2), squall=!!(signals&16)
    distance(t,squall,fine); deck()
    if (place===0) arcade(copper)
    if (place===1) quay(t,!!(signals&8))
    if (place===2) kiln()
    if (place===3) garden()
    if (place===4) lamp(t,flash)
    if ((signals&4) && [0,1,3].includes(place)) {
      const x=771+9*Math.sin(t),y=86+7*Math.cos(t)
      line(ink,2,x,y+12,x-11,151,x+11,204,x-37,252)
      poly('#0048bb',x,y-41,x+26,y-10,x,y+34,x-26,y-10)
      poly('#53ccff',x,y-41,x,y+34,x-26,y-10)
      line(cream,2,x-26,y-10,x+26,y-10)
    }
    if (flash && (place<2 || place===4)) {
      const x=place===4 ? 480 : 871,y=place===4 ? 184 : 110
      oval('#fff4a766',x,y,90); oval('#fffacf',x,y,22)
      for (let i=0;i<8;i++) {
        const a=i*Math.PI/4
        line(cream,6,x+28*Math.cos(a),y+28*Math.sin(a),x+66*Math.cos(a),y+66*Math.sin(a))
      }
    }
    if ((signals&8) && place<=2) {
      const x=place===1 ? 146 : place===0 ? 784 : 405
      for (let i=1;i<=3;i++) arc(cream,4,x,165,31+i*19,.88*Math.PI,1.12*Math.PI)
    }
    const positions=[[222,383,544],[390,550,702],[300,470,641],[343,541],[324,556]]
    let column=0
    for (const actor of actors)
      if (actor.place===place) {
        const i=place===0 ? actor.id : place===1 ? (actor.id===1?0:actor.id-2) : column++
        person(actor.id,positions[place][i],actor.job,t)
      }
    if (place===0) fruit(615,379,true)
    if (highlight>=0) {
      const [x,y]=spots[place][highlight]
      const r=42+2*Math.sin(t*4)
      arc(ink,7,x,y,r); arc('#fffae6',4,x,y,r)
    }
  }
}
