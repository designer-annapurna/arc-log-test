/* Story Studio: the overlays added in v158 (loaded before app.js, used only by storyOverlayStudio).
   STORY.styles: [id, label, needs] in the order of the Layout row; STORY.ok(id, D): can this workout fill it?
   STORY.at(id, D): starting place { x, y, s } in the 1080x1920 story. It keeps clear of Instagram's own buttons (top 250, bottom 320).
   STORY.draw(g, id, P, D, opt): draws round 0,0. D is made by storyData() in app.js, P is the accent palette.
   A design uses only what the workout really has; one that needs a record, a barbell lift or a run is hidden without it. */
window.STORY=(()=>{
const L=(h,e)=>window.L?window.L(h,e):h, kg=v=>(Math.round(v*10)/10).toLocaleString('en-IN'), num=v=>(+(+v).toFixed(2)).toLocaleString('en-IN');
let HAZE=true;   /* soft dark pool behind text without a box; off for a transparent PNG and when the overlay has its own box */
const A=s=>`${s}px Anton, Impact, sans-serif`, F=(s,w=800)=>`${w} ${s}px "Fira Sans", sans-serif`, M=(s,w=500)=>`${w} ${s}px "Fira Mono", monospace`;
const rr=(g,x,y,w,h,r)=>{g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()};
let SH='rgba(0,0,0,.78)', INK=false;
const sh=(g,b=26,c=SH)=>{g.shadowColor=c;g.shadowBlur=b;g.shadowOffsetY=4}, no=g=>{g.shadowColor='transparent';g.shadowBlur=0;g.shadowOffsetY=0};
/* text that shrinks until it fits max */
const T=(g,s,x,y,font,col,al='left',max=0)=>{s=String(s);g.font=font;let z=+font.match(/(\d+)px/)[1];while(max&&g.measureText(s).width>max&&z>16){z-=2;g.font=font.replace(/\d+px/,z+'px')}while(max&&s.length>4&&g.measureText(s).width>max)s=s.slice(0,-2).trimEnd()+'…';g.textAlign=al;g.fillStyle=col;g.fillText(s,x,y);return g.measureText(s).width};
const g0=(g,s)=>{g.font=M(25,700);return g.measureText(s).width};
const pool=(g,w,h,a=.5)=>{if(!HAZE)return;const c=INK?'255,255,255':'0,0,0';g.save();no(g);g.scale(w,h);const q=g.createRadialGradient(0,0,0,0,0,1);q.addColorStop(0,`rgba(${c},${a})`);q.addColorStop(.55,`rgba(${c},${a*.72})`);q.addColorStop(1,`rgba(${c},0)`);g.fillStyle=q;g.beginPath();g.arc(0,0,1,0,7);g.fill();g.restore()};
const brand=(g,x,y,z,P,al='center',fg=P.fg,acc=P.acc)=>{g.font=A(z);const a=g.measureText('ARC ').width,b=g.measureText('LOG').width,s=al=='center'?x-(a+b)/2:al=='right'?x-a-b:x;T(g,'ARC ',s,y,A(z),fg);T(g,'LOG',s+a,y,A(z),acc)};
const PLATE=[20,15,10,5,2.5,1.25];
const S={};
/* a new record: weight, or the longest run */
S.record=(g,P,D)=>{ pool(g,760,420,.52);
  const tape=(y,rot,col,ink,off)=>{g.save();g.translate(0,y);g.rotate(rot);sh(g,20,'rgba(0,0,0,.5)');g.fillStyle=col;g.fillRect(-720,-38,1440,76);no(g);g.font=A(44);const s=L('NAYA RECORD','NEW RECORD')+'   ///   ';const w=g.measureText(s).width;for(let x=-720-off;x<720;x+=w)T(g,s,x,17,A(44),ink);g.restore()};
  sh(g);T(g,D.rec.name.toUpperCase(),0,-148,A(60),P.fg,'center',900);
  const n=num(D.rec.v),U=' '+D.rec.u,z=n.length>3?250:330;g.font=A(z);const a=g.measureText(n).width;g.font=A(100);const b=g.measureText(U).width,s0=-(a+b)/2;
  T(g,n,s0,166,A(z),P.fg);T(g,U,s0+a,166,A(100),P.acc);
  no(g);g.font=F(34);const L1=`${L('PEHLE','BEFORE')} ${num(D.rec.prev)} ${D.rec.u}`,L2=`+${num(D.rec.v-D.rec.prev)} ${D.rec.u}`;const w1=g.measureText(L1).width,w2=g.measureText(L2).width,W=w1+w2+84,x=-W/2;
  sh(g);T(g,L1,x,238,F(34),P.fg);no(g);g.fillStyle=P.acc;rr(g,x+w1+28,200,w2+56,54,27);g.fill();T(g,L2,x+w1+56,239,F(34),P.accInk);
  tape(-280,-.06,P.acc,P.accInk,60);tape(352,.045,'#0d0f12','#fff',210);sh(g);brand(g,0,466,44,P)};
/* the heaviest barbell lift on a loaded bar (20 kg bar) */
S.bar=(g,P,D)=>{ pool(g,640,360,.5);
  const D1=D.bar;let side=(D1.w-20)/2,pl=[];for(const p of side>80?[25,...PLATE]:PLATE)while(side>=p-.01&&pl.length<8){pl.push(p);side-=p}
  no(g);const st=g.createLinearGradient(0,-11,0,11);st.addColorStop(0,'#fbfcfd');st.addColorStop(.45,'#b9c0c9');st.addColorStop(1,'#646c77');
  g.save();sh(g,18,P.sh);g.fillStyle=st;rr(g,-478,-13,956,26,8);g.fill();rr(g,-300,-8,600,16,4);g.fill();no(g);
  g.fillStyle='rgba(0,0,0,.22)';for(let x=-190;x<=190;x+=7)if(Math.abs(x)>70)g.fillRect(x,-8,2.5,16);
  const hh={25:330,20:330,15:290,10:240,5:190,2.5:150,1.25:122},ww={25:58,20:50,15:44,10:38,5:30,2.5:24,1.25:20};
  const tot=pl.reduce((a,p)=>a+ww[p]+5,0),sq=Math.min(1,164/(tot||1));for(const d of[-1,1]){let x=296;g.fillStyle='#d4d9df';rr(g,d>0?x-14:-x-4,-26,18,52,5);g.fill();x+=6;
    pl.forEach((p,i)=>{const w=ww[p]*sq,h=hh[p],X=d>0?x:-x-w;sh(g,16);const big=p>=15;const q=g.createLinearGradient(X,0,X+w,0);
      const c=i==0?[P.acc,P.accD]:big||p>=10?['#3a3f48','#14171c']:['#f2f4f6','#aab1ba'];q.addColorStop(0,c[0]);q.addColorStop(1,c[1]);
      g.fillStyle=q;rr(g,X,-h/2,w,h,9);g.fill();no(g);g.strokeStyle='rgba(255,255,255,.28)';g.lineWidth=2;g.stroke();
      if(p>=10&&w>24){g.save();g.translate(X+w/2,0);g.rotate(-Math.PI/2);T(g,String(p),0,w*.27,A(w*.72),i==0?P.accInk:'#fff','center');g.restore()}x+=w+5*sq});
    g.fillStyle='#e6e9ed';rr(g,d>0?x:-x-16,-22,16,44,5);g.fill()}
  g.restore();sh(g);
  no(g);{const t=D1.pr?L('NAYA RECORD','NEW RECORD'):L('AAJ KI TOP LIFT','TOP LIFT TODAY');g.font=F(30);const w=g.measureText(t).width+52;g.fillStyle=P.acc;rr(g,-w/2,-278,w,56,28);g.fill();T(g,t,0,-239,F(30),P.accInk,'center')}sh(g);
  const n=kg(D1.w),z=n.length>3?156:196;g.font=A(z);const a=g.measureText(n).width;g.font=A(72);const b=g.measureText(' KG').width;
  T(g,n,-(a+b)/2,-34,A(z),P.fg);T(g,' KG',-(a+b)/2+a,-34,A(72),P.acc);
  T(g,D1.name.toUpperCase(),0,86,A(54),P.fg,'center',540);
  T(g,`${D1.r} REPS  ·  ${D.date}`,0,130,F(28),P.fg,'center');brand(g,0,218,40,P)};
/* the sets of the top lift, one step each */
S.steps=(g,P,D)=>{pool(g,680,460,.5);const st=D.steps.sets.slice(-5),n=st.length,w=860,bw=w/n,mn=Math.min(...st.map(s=>s[0])),mx=Math.max(...st.map(s=>s[0]));sh(g);T(g,D.steps.name.toUpperCase(),-430,-262,A(68),P.fg,'left',860);T(g,`SET BY SET  ·  ${D.date}`,-430,-216,F(28),P.acc);const base=300,hi=st.reduce((b,s,i)=>s[0]>st[b][0]||s[0]==st[b][0]&&s[1]>=st[b][1]?i:b,0);
 st.forEach(([k,r],i)=>{const h=170+(mx>mn?(k-mn)/(mx-mn):1)*190,x=-430+i*bw,top=i==hi;sh(g,16);g.fillStyle=top?P.acc:'#fff';rr(g,x+5,base-h,bw-10,h,14);g.fill();no(g);const c=top?P.accInk:'#14171b';T(g,kg(k),x+bw/2,base-h+96,A(88),c,'center',bw-30);T(g,`KG × ${r}`,x+bw/2,base-h+138,F(29),c,'center',bw-24)});sh(g);T(g,`${D.name.toUpperCase()}  ·  ${D.sets} SETS`,-430,base+58,F(30),P.fg,'left',620);brand(g,430,base+62,44,P,'right')};
/* the workout as a gym bill */
S.bill=(g,P,D)=>{const w=600,rows=D.rows.slice(0,6),more=D.rows.length-rows.length,h=560+rows.length*72+(more>0?40:0);g.save();g.rotate(-.045);const x=-w/2,y=-h/2,z=20;
  g.beginPath();g.moveTo(x,y);for(let i=0;i<w/z;i++){g.lineTo(x+i*z+z/2,y-11);g.lineTo(x+(i+1)*z,y)}g.lineTo(x+w,y+h);for(let i=w/z;i>0;i--){g.lineTo(x+i*z-z/2,y+h+11);g.lineTo(x+(i-1)*z,y+h)}g.closePath();
  sh(g,46,'rgba(0,0,0,.55)');const q=g.createLinearGradient(x,y,x+w,y+h);q.addColorStop(0,'#fffefa');q.addColorStop(.5,'#f4f2ea');q.addColorStop(1,'#fbfaf5');g.fillStyle=q;g.fill();no(g);
  const K='#15171a',G='#5b5f66',l=x+44,r=x+w-44;let Y=y+84;
  T(g,'ARC LOG',0,Y,A(64),K,'center');Y+=38;T(g,D.run?L('RUN KA BILL','RUN BILL'):L('GYM KA BILL','GYM BILL'),0,Y,M(25),G,'center');Y+=30;
  const dash=()=>{g.strokeStyle='#8d9097';g.lineWidth=2.5;g.setLineDash([10,8]);g.beginPath();g.moveTo(l,Y);g.lineTo(r,Y);g.stroke();g.setLineDash([])};
  dash();Y+=40;T(g,D.name.toUpperCase(),l,Y,M(25,700),K,'left',330);T(g,D.date,r,Y,M(22),G,'right');Y+=24;dash();Y+=42;
  rows.forEach(o=>{T(g,o.name,l,Y,M(25,700),K,'left',r-l-g0(g,o.right)-24);T(g,o.right,r,Y,M(25,700),K,'right');T(g,o.sub,l,Y+29,M(21),G);Y+=72});if(more>0){T(g,L(`+ ${more} aur exercises`,`+ ${more} more exercises`),l,Y,M(23),G);Y+=40}Y-=20;dash();Y+=62;
  T(g,'TOTAL',l,Y,A(50),K);T(g,D.big+' '+D.bigU,r,Y,A(58),K,'right',360);Y+=44;T(g,D.run?'TIME '+D.dur:D.mix?`+ ${D.runs.big} KM RUN  ·  ${D.dur}`:D.vol?`${D.sets} SETS  ·  ${D.dur}`:`TIME ${D.dur}`,l,Y,M(23),G);Y+=48;
  T(g,L('PAISA NAHI, PASEENA LAGA','PAID IN SWEAT'),0,Y,M(25,700),K,'center');Y+=22;
  let bx=l+30;const seed='ARCLOG'+D.date;let i=0;g.fillStyle=K;while(bx<r-34){const c=seed.charCodeAt(i++%seed.length)*(i+3);const a=2+c%4*2;g.fillRect(bx,Y,a,58);bx+=a+3+(c>>3)%3*2}
  Y+=84;T(g,'TEST VERSION',0,Y,M(20),G,'center');g.restore()};
/* three big numbers */
S.big=(g,P,D)=>{ g.save();const W=560,LL=D.run?[[D.big,'KM'],...(D.pace?[[D.pace,'/KM']]:[]),[D.dur,'TIME']]:[[D.big,D.bigU],D.mix?[D.runs.big,'KM']:D.vol?[String(D.sets),'SETS']:[String(D.rows.length),D.rows.length==1?'EXERCISE':'EXERCISES'],[String(D.min),'MIN']];
  let items=LL.map(([a,b])=>{g.font=A(100);const w=g.measureText(a).width+g.measureText(' ').width*.6+g.measureText(b).width*.5;const z=Math.min(280,100*W/w);return[a,b,z]});
  const H=items.reduce((s,i)=>s+i[2]*.93+26,0)+140;let y=-H/2;g.translate(-450,0);
  g.save();g.translate(250,0);pool(g,520,H*.72,.5);g.restore();sh(g);
  g.fillStyle=P.acc;g.fillRect(0,y,96,10);y+=62;T(g,D.name.toUpperCase(),0,y,A(46),P.fg,'left',W);y+=14;
  items.forEach(([a,b,z],i)=>{y+=z*.93+22;const c=i==0?P.acc:P.fg;const w=T(g,a,0,y,A(z),c);T(g,b,w+z*.1,y,A(z*.5),c)});
  y+=66;brand(g,0,y,40,P,'left');T(g,D.date,W,y-3,F(26),P.fg,'right');g.restore()};
/* gym or run pass */
S.ticket=(g,P,D)=>{const w=920,h=380,s=230,x=-w/2,y=-h/2,K=P.accInk;g.save();g.rotate(-.05);const p=new Path2D(),n=26,cx=x+w-s;p.moveTo(x+20,y);p.lineTo(cx-n,y);p.arc(cx,y,n,Math.PI,0,true);p.lineTo(x+w-20,y);p.arc(x+w,y,20,Math.PI,Math.PI/2,true);p.lineTo(x+w,y+h-20);p.arc(x+w,y+h,20,-Math.PI/2,Math.PI,true);p.lineTo(cx+n,y+h);p.arc(cx,y+h,n,0,Math.PI,true);p.lineTo(x+20,y+h);p.arc(x,y+h,20,0,-Math.PI/2,true);p.lineTo(x,y+20);p.arc(x,y,20,Math.PI/2,0,true);p.closePath();
 sh(g,42,'rgba(0,0,0,.55)');g.fillStyle=P.acc;g.fill(p);no(g);g.strokeStyle=K;g.lineWidth=3;g.strokeRect(x+34,y+28,w-s-66,h-56);g.setLineDash([12,10]);g.beginPath();g.moveTo(cx,y+36);g.lineTo(cx,y+h-36);g.stroke();g.setLineDash([]);
 const l=x+62;T(g,D.run?'RUN PASS':'GYM PASS',l,y+80,F(28),K);T(g,'ARC LOG',cx-56,y+82,A(38),K,'right');T(g,D.name.toUpperCase(),l,y+206,A(116),K,'left',w-s-124);
 (D.run?[['TIME',D.dur],['PACE',D.pace||'-'],['DATE',D.day]]:[D.mix?['RUN KM',D.runs.big]:D.vol?['SETS',D.sets]:['EXERCISES',D.rows.length],['TIME',D.dur],['DATE',D.day]]).forEach(([a,b],i)=>{T(g,a,l+i*196,y+256,F(23),K);T(g,String(b),l+i*196,y+314,A(52),K,'left',180)});
 g.save();g.translate(cx+s/2,0);g.rotate(-Math.PI/2);T(g,D.big+' '+D.bigU,0,8,A(82),K,'center',h-70);T(g,D.run?'TOTAL DISTANCE':D.vol?'TOTAL WEIGHT':'TOTAL',0,56,F(24),K,'center');g.restore();g.restore()};
/* stadium board */
const DOT={0:'0E11131519110E',1:'040C040404040E',2:'0E11010204081F',3:'1F02040201110E',4:'02060A121F0202',5:'1F101E0101110E',6:'0608101E11110E',7:'1F010204080808',8:'0E11110E11110E',9:'0E11110F01020C',':':'00040400040400','.':'0000000000000C',',':'0000000000040C'};
const led=(g,s,x,y,d,col,al='left')=>{const cw=c=>/[:.,]/.test(c)?4:6;let w=0;for(const c of s)w+=cw(c)*d;w-=d;if(al=='center')x-=w/2;if(al=='right')x-=w;for(const c of s){const b=DOT[c],nw=cw(c)-1;for(let r=0;r<7;r++){const v=parseInt(b.substr(r*2,2),16);for(let k=0;k<nw;k++){const bit=nw==3?k+1:k,on=v>>(4-bit)&1;g.fillStyle=on?col:'rgba(255,255,255,.07)';g.beginPath();g.arc(x+k*d+d/2,y+r*d+d/2,d*.4,0,7);g.fill()}}x+=cw(c)*d}return w};
S.score=(g,P,D)=>{const w=900,h=500,x=-w/2,y=-h/2;sh(g,40,'rgba(0,0,0,.55)');g.fillStyle='#6d747d';rr(g,x,y,w,h,16);g.fill();no(g);g.fillStyle='#0b0d0f';rr(g,x+12,y+12,w-24,h-24,8);g.fill();
 T(g,D.name.toUpperCase(),x+44,y+76,A(48),'#fff','left',540);brand(g,x+w-44,y+76,44,P,'right','#fff',P.lit);g.fillStyle='#2b3036';g.fillRect(x+12,y+100,w-24,4);
 T(g,D.run?'DISTANCE (KM)':D.vol?'TOTAL WEIGHT (KG)':'TOTAL SETS',0,y+146,F(26),'#fff','center');led(g,D.big,0,y+166,D.big.length>6?16:D.big.length>5?18:20,'#ffb52e','center');g.fillStyle='#2b3036';g.fillRect(x+12,y+330,w-24,4);
 (D.run?[['TIME',D.dur],['PACE /KM',D.pace||'0:00']]:[D.mix?['RUN (KM)',D.runs.big]:D.vol?['SETS',String(D.sets)]:['EXERCISES',String(D.rows.length)],['TIME',D.dur]]).forEach(([a,b],i)=>{const X=x+w*(i?.72:.26);T(g,a,X,y+372,F(24),'#fff','center');led(g,b,X,y+388,b.length>5?9:11,'#ffb52e','center')});g.fillStyle='#2b3036';g.fillRect(x+w*.47,y+334,4,h-346)};
/* chat */
S.chat=(g,P,D)=>{const C=[[0,D.run?L('Aaj run hua?','Did you run today?'):L('Aaj gym hua?','Did you hit the gym today?')],[1,L(`Haan, ${D.name}`,`Yes, ${D.name}`)],[1,D.run?L(`${D.big} km, ${D.dur} mein`,`${D.big} km in ${D.dur}`):D.mix?L(`${D.big} kg uthaya, ${D.runs.big} km run`,`Lifted ${D.big} kg, ran ${D.runs.big} km`):D.vol?L(`${D.big} kg uthaya, ${D.sets} sets`,`Lifted ${D.big} kg, ${D.sets} sets`):L(`${D.sets} sets, ${D.min} minute`,`${D.sets} sets, ${D.min} minutes`)],[0,D.run?L('Itna tez?!','That fast?!'):L('Itna saara?!','That much?!')],[1,D.punch]];let y=-300;
 C.forEach(([me,t],i)=>{let z=38,f;do{f=F(z,600);g.font=f;z-=2}while(g.measureText(t).width>730&&z>20);const w=g.measureText(t).width+64,h=82,x=me?440-w:-440;sh(g,20,'rgba(0,0,0,.42)');g.fillStyle=me?P.acc:'#fff';const last=!C[i+1]||C[i+1][0]!=me;g.beginPath();g.roundRect(x,y,w,h,[36,36,me&&last?8:36,!me&&last?8:36]);g.fill();no(g);T(g,t,x+32,y+54,f,me?P.accInk:'#14171b');y+=h+(last?24:10)});sh(g);T(g,D.date,-436,y+34,F(28),P.fg);brand(g,440,y+38,44,P,'right')};
/* magazine cover */
S.mag=(g,P,D)=>{const y=-640;g.save();no(g);
 sh(g,20);g.font=A(100);const z=100*940/g.measureText('ARC LOG').width;const a=T(g,'ARC ',-470,y+z*.88,A(z),P.fg);T(g,'LOG',-470+a,y+z*.88,A(z),P.acc);
 T(g,D.date,-464,y+z*.88+46,F(26),P.fg);T(g,D.run?'RUN EDITION':'WORKOUT EDITION',464,y+z*.88+46,F(26),P.fg,'right');
 T(g,'COVER STORY',-464,250,F(28),P.acc);T(g,D.cover.v,-464,410,A(166),P.fg,'left',520);T(g,D.cover.name.toUpperCase(),-464,482,A(58),P.acc,'left',520);T(g,D.cover.sub,-464,528,F(28),P.fg,'left',520);
 T(g,D.name.toUpperCase(),464,330,A(62),P.fg,'right',360);D.lines.forEach((t,i)=>T(g,t,464,382+i*40,F(30),P.fg,'right',360));
 no(g);g.fillStyle='#fff';g.fillRect(284,452,180,86);g.fillStyle='#111';let X=296;for(let i=0;X<446;i++){const b=2+(i*7+3)%4*2;g.fillRect(X,462,Math.min(b,452-X),66);X+=b+3+(i%3)}g.restore()};
/* film poster, the exercises are the cast */
S.movie=(g,P,D)=>{pool(g,760,400,.6);sh(g);T(g,'ARC LOG PRESENTS',0,-196,F(28),P.fg,'center');
 g.font=A(100);const z=Math.max(64,Math.min(250,100*860/g.measureText(D.name.toUpperCase()).width));T(g,D.name.toUpperCase(),0,-196+z*.95+8,A(z),P.acc,'center',900);let y=-196+z*.95+66;
 T(g,D.run?L(`${D.big} KM. ${D.dur}. KOI CUT NAHI.`,`${D.big} KM. ${D.dur}. NO CUTS.`):L(`${D.min} MINUTE. ${D.sets} SETS. KOI CUT NAHI.`,`${D.min} MINUTES. ${D.sets} SETS. NO CUTS.`),0,y,F(33),P.fg,'center',860);y+=62;
 const cred=[['STARRING',D.rows.slice(0,3).map(r=>r.name).join('   ')],['WITH',D.rows.slice(3,6).map(r=>r.name).join('   ')],[D.run?'TOTAL DISTANCE':D.mix?'TOTAL':'TOTAL WEIGHT',D.run?D.big+' KM':D.vol?D.big+' KG'+(D.mix?` + ${D.runs.big} KM`:''):'']].filter(r=>r[1]);
 cred.forEach(([a,b])=>{g.save();g.scale(.62,1);let f=48;g.font=A(f);const w1=()=>{g.font=A(f*.55);const p=g.measureText(a+'  ').width;g.font=A(f);return[p,g.measureText(b.toUpperCase()).width]};let[p,q]=w1();while(p+q>1380&&f>20){f-=2;[p,q]=w1()}const s=-(p+q)/2;T(g,a,s,y,A(f*.55),P.fg);T(g,b.toUpperCase(),s+p,y,A(f),P.fg);g.restore();y+=56});
 y+=20;T(g,(D.run?'ON TRACK ':'IN GYM ')+D.date,0,y,A(44),P.acc,'center');brand(g,0,y+62,40,P)};
/* run: race bib */
S.bib=(g,P,D)=>{const w=780,h=600;g.save();g.rotate(.035);sh(g,46,'rgba(0,0,0,.55)');const q=g.createLinearGradient(-w/2,-h/2,w/2,h/2);['#ffffff','#eceff1','#ffffff','#e9ecef','#fbfcfc'].forEach((c,i)=>q.addColorStop(i/4,c));g.fillStyle=q;rr(g,-w/2,-h/2,w,h,20);g.fill();no(g);
  g.save();rr(g,-w/2,-h/2,w,h,20);g.clip();g.fillStyle=P.acc;g.fillRect(-w/2,-h/2,w,124);g.fillStyle='#101317';g.fillRect(-w/2,h/2-150,w,150);g.restore();
  T(g,'ARC LOG RUN',0,-h/2+88,A(66),P.accInk,'center');
  const zb=D.runs.big.length>4?216:D.runs.big.length>3?250:286;g.font=A(zb);const a=g.measureText(D.runs.big).width;g.font=A(92);const b=g.measureText('KM').width,s0=-(a+b+18)/2;T(g,D.runs.big,s0,h/2-196,A(zb),'#101317');T(g,'KM',s0+a+18,h/2-196,A(92),'#101317');
  [['TIME',D.runs.dur],['PACE',D.runs.pace?D.runs.pace+' /KM':'-'],['DATE',D.day]].forEach(([l,v],i)=>{const x=(i-1)*212;T(g,l,x,h/2-104,F(24),P.lit,'center');T(g,v,x,h/2-42,A(48),'#fff','center',196)});
  for(const[x,y]of[[-1,-1],[1,-1],[-1,1],[1,1]]){const X=x*(w/2-36),Y=y*(h/2-34);g.fillStyle='rgba(0,0,0,.55)';g.beginPath();g.arc(X,Y,10,0,7);g.fill();g.save();g.translate(X,Y);g.rotate(x*y*.5);g.strokeStyle='#d7dce2';g.lineWidth=5;g.lineCap='round';sh(g,5,'rgba(0,0,0,.6)');g.beginPath();g.moveTo(-32,-5);g.lineTo(28,-5);g.arc(28,2,7,-1.57,1.57);g.lineTo(-30,9);g.stroke();no(g);g.fillStyle='#b9c0c8';rr(g,-44,-10,18,24,6);g.fill();g.restore()}
  g.restore()};
const styles=[['record','Naya Record','New Record'],['bar','Loaded Bar','Loaded Bar'],['steps','Set by Set','Set by Set'],['bill','Gym ka Bill','Gym Bill'],['big','Bade Numbers','Big Numbers'],['ticket','Ticket','Ticket'],['score','Scoreboard','Scoreboard'],['chat','Chat','Chat'],['mag','Magazine','Magazine'],['movie','Film Poster','Film Poster'],['bib','Race Bib','Race Bib']];
const OK={record:D=>!!D.rec,bar:D=>!!D.bar,steps:D=>!!D.steps,bib:D=>!!D.runs}   /* owner: running designs only when the workout has a run (also a run inside a weights workout) */;
const billH=D=>560+Math.min(6,D.rows.length)*72+(D.rows.length>6?40:0);
const AT={record:[540,1165,.88],bar:[540,1230,1],steps:[540,1220,.95],big:[435,1195,.8],ticket:[540,1240,1],score:[540,1190,1],chat:[540,1220,1],mag:[540,960,1],movie:[540,1165,1],bib:[540,1230,1]};
const BOX={record:[960,860],bar:[980,560],steps:[920,760],big:[940,960],ticket:[940,440],score:[920,520],chat:[920,620],mag:[960,1240],movie:[940,780],bib:[800,640]};
/* text on the bare photo: these can also have the Border / Solid box; the others are objects with their own paper */
const BARE=['bar','steps','big','movie'];
return {
  styles, has:id=>!!S[id], ok:(id,D)=>!OK[id]||OK[id](D), bare:id=>BARE.includes(id),
  at:(id,D)=>{const a=id=='bill'?[540,1190,Math.min(.9,750/billH(D))]:AT[id];return{x:a[0]/1080,y:a[1]/1920,s:a[2]}},
  box:(id,D)=>id=='bill'?[640,billH(D)+30]:BOX[id],
  /* the magazine covers the whole photo: only its title and its lower lines catch the finger, so the photo can still be moved */
  hit:(id,y)=>id!='mag'||y<-330||y>190,
  /* magazine: the whole photo gets darker (Ink: lighter) at the top and the bottom, wherever the overlay is moved */
  shade:(g,id,W,H,ink)=>{if(id!='mag')return;const c=ink?'255,255,255':'0,0,0';let q=g.createLinearGradient(0,0,0,H*.34);q.addColorStop(0,`rgba(${c},.45)`);q.addColorStop(1,`rgba(${c},0)`);g.fillStyle=q;g.fillRect(0,0,W,H*.34);q=g.createLinearGradient(0,H*.53,0,H*.86);q.addColorStop(0,`rgba(${c},0)`);q.addColorStop(.55,`rgba(${c},.62)`);q.addColorStop(1,`rgba(${c},.7)`);g.fillStyle=q;g.fillRect(0,H*.53,W,H*.47)},
  draw:(g,id,P,D,o={})=>{INK=!!o.ink;SH=INK?'rgba(255,255,255,.6)':'rgba(0,0,0,.78)';HAZE=!!o.haze;g.save();S[id](g,{...P,accD:o.ink?'#0c4a22':P.acc=='#f5c542'?'#b4850f':P.acc=='#38d6ff'?'#1583a3':'#4f9e22',lit:o.ink?'#8ef14a':P.acc},D);g.restore()}
};
})();
