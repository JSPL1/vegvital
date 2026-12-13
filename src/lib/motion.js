// Opening animations: 30 canvas studies (6-second loops in a 360 x 640 space), ported from the
// "App motion · 30 animation studies" player the app owner supplied, with VegVital's own icon set
// and branding. draw(canvas, id 1-30, seconds).
/* eslint-disable */

const titles=["Prism grid","Orbital launch","Cover flow","Expanding dock","Shortcut fan","Endless ribbon","Breath wave","Heart bloom","Flip wave","Comet send","Today ring","Water glass","Step ring","Snap a meal","Sleep stages","Heart rate","Macros","Meal plan","Veg thali","Sprouts bowl","Green smoothie","Salad toss","Fruit plate","Roti & dal","Pulse torus","Wellness globe","Energy field","Vitality helix","Eaten vs burned","Calm well"];
const groups=["VegVital icons","VegVital screens","Veg kitchen","Health data"];
const group=i=>i<=10?0:i<=18?1:i<=24?2:3;
const {sin,cos,PI,sqrt,abs,min,max,floor,round,exp,pow,atan2}=Math,T=2*PI;
let c,t,a,scale;
const W='#ffffff',ink='#14141a',muted='#97a3bc',ice='#83e8ff',mint='#73ffc9',peach='#ff9f78',rose='#ff7084',violet='#bd9aff',blue='#5e84ff';
const sat=x=>max(0,min(1,x)),lerp=(x,y,p)=>x+(y-x)*p,sm=x=>(x=sat(x),x*x*(3-2*x)),eo=x=>1-pow(1-sat(x),3),s=(l,r,x=t)=>sm((x-l)/(r-l)),win=(l,r,u,v,x=t)=>s(l,r,x)-s(u,v,x),bump=(x,m,w)=>exp(-(((x-m)/w)**2)),spring=x=>(x=sat(x),1-pow(1-x,3)*cos(x*7.4)),b=(i,j,x=t)=>spring((x-i)/(j-i)),rn=i=>{let z=sin(i*345.189+74.77)*45378.463;return z-floor(z)};
const opacity=(col,op)=>col.slice(0,7)+round(255*sat(op)).toString(16).padStart(2,'0');
function layer(fn,alpha=1){if(alpha<=0)return;c.save();c.globalAlpha*=sat(alpha);fn();c.restore()}
function at(x,y,k,ang,fn,sy=k){if(abs(k)<.0001||abs(sy)<.0001)return;layer(()=>{c.translate(x,y);c.rotate(ang);c.scale(k,sy);fn()})}
function grad(g,cs){cs.forEach((j,i)=>Array.isArray(j)?g.addColorStop(j[0],j[1]):g.addColorStop(i/(cs.length-1),j));return g}
function lin(x,y,X,Y,...cs){return grad(c.createLinearGradient(x,y,X,Y),cs)}
function rad(x,y,r,...cs){return grad(c.createRadialGradient(x,y,0,x,y,r),cs)}
function paint(f,st,w=1,path){if(f){c.fillStyle=f;path?c.fill(path):c.fill()}if(st&&w>0){c.lineWidth=w;c.strokeStyle=st;path?c.stroke(path):c.stroke()}}
function box(x,y,w,h,r,f,st,l){if(w<=0||h<=0)return;c.beginPath();c.roundRect(x,y,w,h,min(r,h*.5,w*.5));paint(f,st,l)}
function clip(x,y,w,h,r,fn){layer(()=>{box(x,y,w,h,r);c.clip();fn()})}
function dot(x,y,r,f,st,w){if(r<=0)return;c.beginPath();c.arc(x,y,r,0,T);paint(f,st,w)}
function oval(x,y,rx,ry,f,st,w,angle=0){if(rx<=0||ry<=0)return;c.beginPath();c.ellipse(x,y,rx,ry,angle,0,T);paint(f,st,w)}
function arc(x,y,r,l,u,col,w=1){if(u<=l)return;c.beginPath();c.arc(x,y,r,l,u);paint(null,col,w)}
function glow(x,y,r,color,p=1){const g=rad(x,y,r,opacity(color,p),opacity(color,p*.42),opacity(color,0));c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)}
function path(d,f,st,w){paint(f,st,w,new Path2D(d))}
function line(ps,col,w=1,f){c.beginPath();for(let i=0;i<ps.length;i+=2)i?c.lineTo(ps[i],ps[i+1]):c.moveTo(ps[i],ps[i+1]);paint(f,col,w)}
function txt(str,x,y,size,col=W,bold=0,align='left',font='Inter',maxw=999){c.fillStyle=col;c.font=(bold?'bold ':'')+size+'px "'+font+'", '+(font==='DM Mono'?'monospace':'sans-serif');c.textAlign=align;c.textBaseline='middle';c.fillText(String(str),x,y,maxw)}
function mono(str,x,y,fs=9,col=muted,align='left'){txt(str,x,y,fs,col,0,align,'DM Mono')}
function plus(x,y,r,col,w=2){line([x-r,y,x+r,y],col,w);line([x,y-r,x,y+r],col,w)}
function tick(x,y,k,col,w=2,p=1){at(x,y,k,0,()=>{line([-8,0,-8+min(p*3,1)*5,min(p*3,1)*5,-3+sat((p-1/3)*1.5)*11,5-sat((p-1/3)*1.5)*11],col,w)})}
const cache={};
function sprite(key,width,height,dpr,fn){
 if(!cache[key]){const cv=document.createElement('canvas');cv.width=round(width*dpr);cv.height=round(height*dpr);const old=c;c=cv.getContext('2d');c.scale(dpr,dpr);c.lineCap=c.lineJoin='round';fn();c=old;cache[key]=cv}return cache[key]
}
function draw(cv,id,seconds){if(!Number.isInteger(id)||id<1||id>30)throw Error('Choose a number from 1 to 30');t=(seconds/6%1+1)%1;a=t*T;c=cv.getContext('2d');scale=cv.width/360;c.save();c.scale(scale,cv.height/640);c.lineCap=c.lineJoin='round';c.imageSmoothingEnabled=true;c.imageSmoothingQuality='low';if(id<=10){icons(id);brand(id)}else if(id<=18)vitals(id);else if(id<=24)kitchen(id);else data(id);c.restore()}
// The VegVital name and a health line under each icon study (study 1 shows its own title first)
const lines=['','Eat well, live well','Sleep deeper','Every habit, one tap','Food, water, steps','Your day in rhythm','Breathe and reset','Love your heart','Small wins daily','Track every meal'];
function brand(id){const u=id===1?s(.3,.42):s(.08,.2),y=556;if(u<=0)return;layer(()=>{at(180,y-34*(1-eo(u)),1,0,()=>{txt('VegVital',0,0,26,lin(-70,0,70,0,'#7cf5d2',W,'#9fd8ff'),1,'center','Space Grotesk');if(lines[id-1])txt(lines[id-1],0,26,11,'#b7c3dd',0,'center')})},u*(1-s(.88,.98)))}
// VegVital's own icon set (15 glyphs) for the prismatic tiles and the phone screens.
// Drawn in a ~60-unit box around 0,0; `f` is the tile's gradient (or a flat colour).
function glyph(i,f){i=(i+30)%15;const h='#06070f';
switch(i){
case 0: // sparkle
 path('M0 -30 C2 -9 9 -2 30 0 C9 2 2 9 0 30 C-2 9 -9 2 -30 0 C-9 -2 -2 -9 0 -30Z',f);break;
case 1: // leaf with a vein
 path('M-23 23 C-27 -5 -7 -25 25 -27 C25 5 5 27 -23 23Z',f);line([-17,17,13,-13],h,3.2);line([-4,4,2,-10],h,2.2);line([2,-2,12,2],h,2.2);break;
case 2: // heart
 path('M0 25 C-6 20 -28 6 -28 -9 C-28 -22 -14 -29 -3 -19 L0 -16 L3 -19 C14 -29 28 -22 28 -9 C28 6 6 20 0 25Z',f);break;
case 3: // navigation arrow
 path('M-22 -21 Q-25 -24 -20 -22 L25 -2 Q29 0 25 2 L-20 22 Q-25 24 -22 21 L-12 0Z',f);break;
case 4: // send
 path('M-26 -3 L23 -24 Q28 -26 26 -21 L9 24 Q7 28 4 23 L-2 7 L13 -12 L-6 2 L-24 -0 Q-29 -1 -26 -3Z',f);break;
case 5: // flame (calories)
 path('M3 -30 C5 -16 21 -9 19 8 C18 21 9 28 0 28 C-11 28 -19 20 -19 8 C-19 -3 -11 -9 -9 -17 C-5 -11 -3 -8 0 -6 C2 -14 0 -22 3 -30Z',f);path('M0 6 C4 11 7 14 7 18 C7 22 4 24 0 24 C-4 24 -7 22 -7 18 C-7 14 -4 11 0 6Z',h);break;
case 6: // water drop
 path('M0 -30 C9 -18 22 -4 22 8 C22 20 12 28 0 28 C-12 28 -22 20 -22 8 C-22 -4 -9 -18 0 -30Z',f);oval(-8,8,3.4,7,'#ffffffb0',null,0,.35);break;
case 7: // apple
 path('M0 -12 C10 -21 27 -15 27 4 C27 18 15 28 7 26 C3 25 -3 25 -7 26 C-15 28 -27 18 -27 4 C-27 -15 -10 -21 0 -12Z',f);line([0,-12,3,-24],f,3.4);oval(10,-21,7,3.6,f,null,0,-.5);break;
case 8: // bar chart
 for(let j=0;j<4;j++){const hh=[16,26,20,34][j];box(-25+j*13.5,26-hh*1.5,9,hh*1.5,4.5,f)}break;
case 9: // camera (food photo)
 box(-26,-17,52,40,12,null,f,5.5);box(-10,-25,20,10,4,f);dot(0,3,10,null,f,5);dot(17,-9,2.6,f);break;
case 10: // sun
 dot(0,0,11,f);for(let j=0;j<8;j++)at(0,0,1,T*j/8,()=>box(-3,-29,6,11,3,f));break;
case 11: // pulse line
 path('M-27 3 H-13 L-7 -15 L2 19 L8 -5 L12 3 H27',null,f,6.5);break;
case 12: // dumbbell
 box(-28,-10,7,20,3,f);box(-21,-16,8,32,3.5,f);box(13,-16,8,32,3.5,f);box(21,-10,7,20,3,f);box(-13,-3.5,26,7,3,f);break;
case 13: // check
 tick(0,0,2.48,f,3.5);break;
case 14: // moon
 path('M12 -26 A26 26 0 1 0 25 12 A20 20 0 1 1 12 -26Z',f);dot(19,-15,2.4,f);break;
}}
const palettes=[['#4976ff','#9143ff','#eb7bff','#fff8db','#74fff8'],['#2f58ff','#00dbff','#33ffad','#faffce','#ffc2fb'],['#4936ff','#ef2c96','#ff6e53','#ffe978','#f0faff'],['#d340ff','#4c50ff','#42bfff','#6bffed','#ffffff'],['#447ffe','#724cff','#ff5ebb','#ffb35b','#ffffff']];
function badge(i,x,y,size,ang=0,tilt=0,flick=0){
 const pal=palettes[i%5],img=sprite('tile'+i,148,148,3,()=>{c.translate(74,74);
 for(let k=8;k>0;k--){box(-49-k,-49-k,98+2*k,98+2*k,24+k,null,lin(-50,-50,48,48,opacity(pal[0],.115/k),opacity(pal[2],.07/k),opacity(pal[4],.08/k)),k*2.1)}
 let rim=lin(-38,50,14,-53,pal[4],pal[1],'#0d1021',pal[0],'#b7eeff');
 box(-50,-50,100,100,25,rim);
 clip(-49.15,-49.15,98.3,98.3,24.2,()=>{box(-50,-50,100,100,25,lin(0,-50,14,50,'#131938','#03040b','#020209','#100c1b'));
 glow(-27,57,49,pal[1],.56);glow(28,-53,38,pal[0],.46);glow(49,33,26,pal[4],.23);
 for(let j=1;j<20;j++){const v=.38*exp(-j/3);box(-50+j,-50+j,100-2*j,100-2*j,25-j*.66,null,lin(-28,48,15,-47,opacity(pal[4],v),opacity(pal[1],v*.45),'#00000000',opacity(pal[0],v)),1.5)}
 path('M-55 28 C-35 -6 16 -16 52 -22 V-55 H-55Z',lin(-30,-50,22,8,'#ffffff0e','#ffffff00'));glow(0,0,40,pal[2],.14)});
 arc(-25,25,24.6,1.25,2.92,lin(-47,39,-23,50,'#ffffff00',W,'#ffffff00'),.68);
 glyph(i,lin(-22,20,16,-22,...pal))});
 at(x,y,size/100,ang,()=>{c.transform(max(.02,abs(cos(tilt))),.15*sin(tilt),-.04*sin(tilt),1,0,0);c.drawImage(img,-74,-74,148,148);let q=sin(flick+a*2);glow(34*q,-49,12,pal[0],.48);glow(34*q,-49,3,W,.78);glow(-32*q,49,7,pal[3],.48)})
}
function streak(x,y,r,k=1){at(x,y,r,0,()=>{path(shapes[0],W)},r*k)}
function icons(id){
 box(0,0,360,640,0,'#010207');let pal=palettes[id%5];
 glow(172+90*sin(a),-67,272,pal[0],.4);glow(150-80*sin(a),733,290,pal[2],.28);
 for(let i=1;i<=46;i++){let op=.22+.2*sin(a*2+i);dot(rn(i)*360,60+rn(-i)*520+6*cos(i+a),rn(i+9)*.83,opacity('#e4edff',op))}
 const title=(word,y=320,alpha=1)=>layer(()=>txt(word,180,y,32,lin(86,y,270,y,'#98acde',W,'#d9d0ff'),1,'center','Space Grotesk'),alpha);
 const tile=badge;
 switch(id){
 case 1:{
 let z=win(.06,.39,.6,.94);glow(180,320,162,'#503cff',.25);
 for(let i=0;i<12;i++){let j=i%3-1,k=floor(i/3)-1.5,q=s(.07+i*.013,.34+i*.013)-s(.59+(11-i)*.012,.87+(11-i)*.012);let l=[8,9,10,7,11,0,6,5,1,4,3,2][i]*T/12+.38*sin(a), r=146+8*cos(a+i);
 tile([9,2,8,1,0,4,14,10,5,6,11,7][i],180+lerp(r*cos(l),j*104,q),320+lerp(1.59*r*sin(l),k*106,q),lerp(60+12*sin(i+a),86,q),(1-q)*.36*sin(i+a),.68*(1-q)*cos(i+a),i)}
 title('All in one',320,1-s(.04,.25)+s(.78,.98));break}
 case 2:{
 const z=win(.14,.4,.63,.91);let bodies=[];
 for(let j=0;j<3;j++)oval(180,320,149-j*14,55+j*27,null,opacity(pal[4],.18),.65,(j-1)*.72+.24*sin(a));
 for(let i=0;i<9;i++){let ph=i*T/9+a,depth=sin(ph);bodies.push([depth,i+1,180+cos(ph)*(142-8*z),320+sin(ph)*(118+19*z)+26*sin(ph*2+a)*(1-z),53+13*depth-9*z])}
 bodies.push([.18,0,180,320,91+59*z]);for(let [d,i,x,y,r]of bodies.sort((m,n)=>m[0]-n[0])){if(!i)glow(x,y,140,pal[1],.48);tile(i,x,y,r,(i?.14*sin(a+i):.13*sin(a)),i?.54*cos(a+i):.38*sin(a),i)}break}
 case 3:{
 let p=0;for(let i=0;i<5;i++)p+=s(i*.2+.04,i*.2+.176);
 let tiles=[];for(let i=-2;i<=7;i++){let j=i-p;if(abs(j)>1.93)continue;tiles.push([j,([6,8,14,9,2])[(i+5)%5]])}
 for(let [j,i] of tiles.sort((u,v)=>abs(v[0])-abs(u[0])))layer(()=>{let x=180+j*149,y=300+abs(j)*22;glow(x,y,155,palettes[i%5][1],.4);tile(i,x,y,166-abs(j)*47,j*.095,j*.93,i)},1-sm(abs(j)-.92));
 for(let i=0;i<5;i++){let k=.5+.5*cos((p-i)/5*T),v=k**12;box(180+(i-2)*20-3-v*4,456,6+8*v,6,3,opacity(W,.3+.7*v))}break}
 case 4:{
 let q=win(.09,.35,.67,.91);let w=92+232*q;glow(180,320,160+40*q,'#2762fe',.44);
 box(180-w/2,274,w,92,29,lin(60,274,280,370,'#121731','#060813','#14152e'),lin(90,271,215,365,'#5be7ff','#4051c0','#ff9de7'),1.3);
 for(let i=-1;i<=1;i++)dot(180+i*17,320-6*sin(a*3+i)*(1-q),4*(1-q),W);
 for(let i=0;i<4;i++){let k=b(.16+i*.035,.41+i*.035)-s(.64+(3-i)*.026,.8+(3-i)*.026);let lift=win(.39+i*.055,.45+i*.055,.48+i*.055,.535+i*.055);let x=180+(i-1.5)*77*q;tile([9,14,4,7][i],x,320-36*lift,62*max(k,0)+lift*14,-.3*(1-k),1.4*(1-k),i);dot(x,349,2.4*lift,ice)}break}
 case 5:{
 let q=win(.05,.33,.68,.96),sx=180,sy=435;glow(180,355,171,'#754aff',.38);
 for(let j=0;j<3;j++)arc(sx,sy,94+j*51,PI+.33,T-.33,opacity(violet,.19*q),.75);
 for(let i=0;i<7;i++){let h=i%2?204:124,ph=PI+.5+i*(PI-1)/6;let p=b(.05+.028*i,.33+.028*i)-s(.59+(6-i)*.028,.815+(6-i)*.028);let x=sx+h*p*cos(ph),y=sy+h*p*sin(ph);line([sx,sy,x,y],lin(sx,sy,x+1,y,opacity('#a388ff',0),opacity(ice,.55)),1);tile([8,5,9,2,4,0,7][i],x,y,max(0,p)*66,.22*sin(i+a)*(1-p),1.2*(1-p),i)}
 tile(10,sx,sy-80*(1-q),102,.785*q,0);break}
 case 6:{
 at(180,320,1,-.34,()=>{for(let j=-2;j<=2;j++)for(let k=-7;k<=7;k++){let y=(k+((j+2)%2===0?1:-1)*3*t)*106;if(abs(y)>476)continue;let x=j*105+sin(y*.009+a)*13;tile(((j+2)*3+((k+9)%3)),x,y,88+9*cos(y*.009),.12*sin(.009*y+a),.54*sin(y*.009+a+j),k*T/3)}});break}
 case 7:{
 let q=win(.11,.285,.7,.89);glow(180,320,154,'#7252ff',.34);let w=126+184*q;
 box(180-w/2,260+20*q,w,120-40*q,40,lin(76,280,298,350,'#14102f','#040412','#111a32'),lin(55,320,305,320,'#a264ff','#8d8bff','#66e4ff'),1.4);
 layer(()=>tile(12,180-109*q,320,91-34*q,0,.38*sin(a)),1-s(.71,.82)+s(.86,.97));
 for(let j=0;j<35;j++){let h=q*(2+24*(.5+.5*sin(j*.14))*(.53+.47*cos(29*a+j*.21))*abs(cos(j*2.7-a*6)));let x=121+j*5.55;box(x,320-h,3.45,2*h,2,lin(x,298,x,342,ice,W,violet))}
 layer(()=>tile(4,180,320,85,0,0),win(.71,.81,.85,.97));break}
 case 8:{
 const p=win(.08,.26,.7,.9);glow(180,320,155,'#f44176',.18+.38*p);
 for(let i=0;i<3;i++){let u=sat((t-.14-i*.067)/.39);dot(180,320,48+134*u,null,opacity('#ff8eb6',(1-u)*u*2),1.5)}
 for(let i=0;i<18;i++){let u=sat((t-.16-rn(i)*.13)/.57),r=68+eo(u)*108,ph=i*T/18+.42*u;at(180+r*cos(ph),320+r*sin(ph)*1.25,.12*4*u*(1-u)+.22*sin(PI*u),ph+u,()=>glyph(i%3===0?2:0,lin(0,-23,0,27,W,'#ff4c8c')))}
 tile(2,180,320,123+23*p-18*bump(t,.127,.05)+30*bump(t,.25,.06)+13*bump(t,.51,.035),.14*sin(2*a)*p);break}
 case 9:{
 for(let i=0;i<20;i++){let x=i%4,y=floor(i/4),ph=(x+y)*.036,turn=win(.024+ph,.22+ph,.53+ph,.73+ph),v=sin(turn*PI);
 tile(turn<.5?[1,9,5,2,8,3,11,0,6,4,7,14,12,0,2,10,1,3,6,5][i]:(i%2===0?0:10),180+(x-1.5)*83,320+(y-2)*86-14*v,70+10*v,0,PI*turn,i)}break}
 case 10:{
 const p=s(.13,.65),done=win(.62,.73,.85,.98);const loc=u=>[180-118*sin(T*u),320+110*sin(T*u)-86*sin(PI*u)**2];let [x,y]=loc(p);
 for(let i=60;i>0;i--){let u=sat(p-i*.0039),[X,Y]=loc(u);dot(X,Y,(1-i/65)*7,opacity(i>32?violet:ice,(1-i/64)*sin(PI*p)))}glow(x,y,116,done>.5?mint:'#4852ff',.37);
 tile(4,x,y,128-50*sin(p*PI),-T*p,done*1.56);layer(()=>tile(13,x,y,125*done,.3*(1-done)),done);
 for(let i=0;i<9;i++){let u=s(.625,.93),ph=i*T/9;streak(x+120*cos(ph)*u,y+120*sin(ph)*u,sin(u*PI)*.24)}break}
 }}


// App moments • VegVital's own screens in a phone, in the same glossy style
const panel='#1a2133',wall='#0c101d',grey='#9ba7bf';
function phone(light,base,fn){
 const co=light?ink:W;
 const backdrop=sprite('bg'+base,360,640,3,()=>{
   box(0,0,360,640,0,light?lin(0,0,355,630,'#fff2df','#eec5bc','#f4b69a'):lin(0,0,360,640,'#2f4a4a','#18283a','#09111e'));
   glow(26,48,350,base,.42);glow(314,520,320,base,.23);
   for(let j=0;j<36;j++)box(30-j*.67,35-j*.35,300+j*1.34,590+j*.84,40+j*.53,light?'#48050504':'#03071608');
   box(28,21,304,598,43,lin(0,0,310,540,light?W:'#98a1b9','#141827',light?'#e5cfc1':'#5d6880'));
   box(29.4,22.4,301.2,595.2,42,light?'#eae6e3':'#090a10');
 });
 c.drawImage(backdrop,0,0,360,640);
 at(33,26,1,0,()=>clip(0,0,294,588,39,()=>{
   box(0,0,294,588,38,light?'#faf7f2':wall);
   fn();
   txt('9:41',27,19,10.7,co,1);box(109,9,76,21,11,'#030409');dot(173,19.3,4,'#111521');dot(172.5,18.7,1.65,'#323650');
   for(let j=0;j<4;j++)box(224+3.5*j,22-2*j,2.25,2.8+2*j,1,co);
   box(244,16,17,8.3,2,null,co,.9);box(245.6,17.6,13.8,5,1.2,co);box(262.5,18.2,1.4,3.6,.5,co);
   box(103,577,88,3.7,2,opacity(co,.72));
 }))
}
function icon(i,x,y,r,col){at(x,y,r/28,0,()=>glyph(i,col))}
function glass(x,y,w,h,r=17,col=panel){box(x,y,w,h,r,lin(x,y,x+w*.55,y+h,'#252d42',col), '#ffffff18',.8)}
const teal='#00d9a0',aqua='#00d9ff',amber='#ffb340',pink='#ff4d8d',lilac='#8570ff';
function vvHead(label,sub){txt(label,19,63,23,W,1,'left','Space Grotesk');if(sub)txt(sub,20,87,10.5,grey);dot(255,65,17,lin(238,48,272,82,'#7cf5d2',teal,'#0aa8c9'));txt('S',255,65.5,14,ink,1,'center')}
function vvNav(sel=0){
 box(14,516,266,51,25,'#1d2436','#3c4355',.65);
 for(let j=0;j<4;j++){let x=[42,91,203,252][j],y=541,k=j===sel?mint:grey;
 at(x,y,1,0,()=>{if(j===0){dot(0,0,8,null,k,1.7);dot(0,0,2.4,k)}
 if(j===1){path('M-8 -2 H8 Q8 8 0 8 Q-8 8 -8 -2Z',null,k,1.6);line([-3,-8,-1,-4],k,1.4);line([3,-8,1,-4],k,1.4)}
 if(j===2)for(let i=-1;i<=1;i++)box(i*6-1.7,[-2,-8,-5][i+1],3.4,[9,15,12][i+1],2,k);
 if(j===3){dot(0,-4,3.6,null,k,1.5);arc(0,8,7.5,PI+.19,T-.19,k,1.5)}
 if(j===sel)dot(0,16,1.5,k)})}
 dot(147,541,19,lin(134,521,157,560,'#7cf5d2','#00b3d6'));dot(147,541,9,null,W,2);dot(147,541,4,W)
}
function tap(x,y,q){let u=sat(q);dot(x,y,8+18*u,opacity(W,.19*(1-u)),opacity(W,4*u*(1-u)*.65),1.3)}
function pill(x,y,w,label,col){box(x,y,w,22,11,opacity(col,.16),opacity(col,.5),.8);txt(label,x+w/2,y+11,9.5,col,1,'center')}
function bar(x,y,w,h,v,col){box(x,y,w,h,h/2,'#ffffff12');if(v>0)box(x,y,w*sat(v),h,h/2,lin(x,y,x+w,y,col,W))}
function confetti(cx,cy,u,n=40){for(let j=1;j<n;j++){let v=sat(u-rn(j)*.15);if(v<=0||v>=1)continue;at(cx+(rn(j*5)-.5)*300*v,cy-150*sin(3.4*v)*rn(-j)+140*v*v,sin(PI*v),j+8*v,()=>box(-2,-5,4,10,1,[mint,aqua,amber,pink,lilac][j%5]))}}

function vitals(id){phone(false,['#2fb89a','#2b8fd6','#7a5cff','#ef8a3c','#5b6bff','#ff4d6d','#22b8a0','#3fa36b'][id-11],()=>{
 glow(220,48,233,'#1d6b6b',.25);
 const loop=win(.05,.32,.8,.97); // build in, hold, gently clear before the loop restarts
 switch(id){
 case 11:{ // Today: the energy ring fills, the day's numbers count up, the four tiles pop in
 vvHead('Today','Good morning, Susanta');glass(17,108,260,186);
 const p=.62*b(.08,.48)*loop,cx=86,cy=201,R=52;
 dot(cx,cy,R,null,'#273149',10);arc(cx,cy,R,-PI/2,-PI/2+T*p,lin(cx-R,cy-R,cx+R,cy+R,mint,aqua),10);
 if(p>.01){glow(cx+R*cos(-PI/2+T*p),cy+R*sin(-PI/2+T*p),18,mint,.7);dot(cx+R*cos(-PI/2+T*p),cy+R*sin(-PI/2+T*p),4,W)}
 txt(round(2050-2050*p).toLocaleString('en-IN'),cx,cy-5,19,W,1,'center','Space Grotesk');txt('kcal left',cx,cy+14,8.5,grey,0,'center');
 [['Eaten',round(2050*p),mint],['Burned',round(310*p),pink],['Target',2050,amber]].forEach(([l,v,col],i)=>{let y=158+i*28;dot(162,y,3.6,col);txt(l,172,y,10.5,grey);txt(v.toLocaleString('en-IN'),262,y,12,W,1,'right','Space Grotesk')});
 bar(158,248,104,5,p/.62,aqua);
 for(let i=0;i<4;i++){let k=b(.24+i*.05,.5+i*.05)*loop,x=17+i*66,col=[aqua,pink,lilac,teal][i];
 at(x+30,350,max(.01,k),0,()=>{box(-30,-40,60,80,14,lin(-30,-40,30,40,opacity(col,.24),'#141a2a'),opacity(col,.45),.8);icon([6,0,14,12][i],-17,-27,7.5,col);
 txt(['Water','Steps','Sleep','Work'][i],-8,-27,8.5,grey);txt(['6/12','7,420','7h 37m','4h 10m'][i],-23,-2,11,W,1,'left','Space Grotesk');bar(-23,22,46,4,[.5,.74,.95,.46][i]*k,col)})}
 vvNav(0);break}
 case 12:{ // Water: a glass fills one glass at a time, with a drop falling in for each tap
 vvHead('Hydration','Goal 12 glasses · 3 L');glass(17,108,260,384);
 const g=min(8,floor(9*s(.06,.74)))*loop,fill=g/12;const top=170,bot=420,lvl=bot-(bot-top)*fill;
 glow(147,330,120,aqua,.25);
 clip(0,0,294,588,0,()=>{c.save();c.beginPath();c.moveTo(87,top);c.lineTo(207,top);c.lineTo(194,bot);c.lineTo(100,bot);c.closePath();c.clip();
  let pts=[];for(let i=0;i<=40;i++){let x=80+i*3.5;pts.push(x,lvl+3*sin(i*.5+a*6)+2*cos(i*.3-a*4))}
  line([...pts,220,bot+4,80,bot+4],null,0,lin(0,lvl,0,bot,'#6bebffcc','#0066ffee'));line(pts,'#cfffff',1.2);
  for(let j=0;j<10;j++){let u=(t*2+rn(j))%1,y=bot-(bot-lvl)*u;if(y>lvl)dot(110+rn(j*3)*74,y,1.5+rn(j)*2,'#ffffff55')}c.restore()});
 path('M87 '+top+' L207 '+top+' L194 '+bot+' L100 '+bot+'Z','#9fdcff12','#ffffffcc',2);line([96,186,104,400],'#ffffff40',3);
 let step=(9*s(.06,.74))%1,ph=floor(9*s(.06,.74));if(ph<8&&t<.76){let dy=lerp(118,lvl,eo(step));at(147,dy,.5,0,()=>glyph(6,lin(0,-30,0,28,'#bff6ff',aqua)))}
 txt(round(g)+' / 12',147,450,22,W,1,'center','Space Grotesk');txt(((round(g)*.25).toFixed(2).replace(/0$/,''))+' L today',147,474,10,aqua,0,'center');
 if(t<.76)tap(247,446,step);dot(247,446,17,lin(234,430,260,462,'#2ea8ff','#0066ff'));plus(247,446,6,W,2);
 vvNav(0);break}
 case 13:{ // Steps: ten segments (one per 1,000 steps) light up around the ring; confetti at the goal
 vvHead('Steps','Goal 10,000');glass(17,108,260,384);
 const p=s(.06,.66)*loop,cx=147,cy=272,R=92;glow(cx,cy,130,pink,.22);
 for(let i=0;i<10;i++){let a0=-PI/2+i*T/10+.05,a1=a0+T/10-.1,v=sat(p*10-i);arc(cx,cy,R,a0,a1,'#2a3350',13);if(v>0)arc(cx,cy,R,a0,a0+(a1-a0)*v,lin(cx-R,cy-R,cx+R,cy+R,pink,lilac),13)}
 at(cx,cy-30,.62,0,()=>glyph(0,lin(-30,-30,30,30,pink,lilac)));
 txt(round(10000*p).toLocaleString('en-IN'),cx,cy+8,30,W,1,'center','Space Grotesk');txt(p>=.999?'Goal reached!':round(100*p)+'% of goal',cx,cy+34,10,p>=.999?mint:grey,p>=.999?1:0,'center');
 for(let i=0;i<6;i++){let u=(t*3+i/6)%1;layer(()=>at(40+u*214,442+(i%2?6:-6),.42,PI/2,()=>glyph(0,opacity(pink,.9))),sin(PI*u)*.7)}
 confetti(cx,cy,s(.66,.95),46);vvNav(2);break}
 case 14:{ // Snap a meal: a viewfinder over a thali, a scan line, then the foods appear with their kcal
 vvHead('Snap a meal','AI reads your plate');
 box(17,104,260,250,22,'#0b0f19','#ffffff22',.8);
 at(147,229,1,0,()=>{dot(0,0,96,lin(-90,-90,90,90,'#dfe4ea','#9aa3ad','#e9edf1'),'#ffffff',2);dot(0,0,84,'#c9d0d8');
  dot(-38,-36,26,'#f1b631','#d99a1d',2);dot(-38,-36,19,'#f5c445');for(let j=0;j<6;j++)dot(-38+rn(j)*20-10,-36+rn(j+4)*16-8,2,'#f08a24');
  dot(38,-36,26,'#4d9a3a','#3b7d2b',2);for(let j=0;j<9;j++)oval(38+rn(j*2)*30-15,-36+rn(j*3)*26-13,5,3,j%2?'#7cc04e':'#2f7a24',null,0,j);
  oval(-30,38,34,24,'#fafafa');for(let j=0;j<16;j++)oval(-30+rn(j)*50-25,38+rn(j+9)*34-17,3,1.5,'#eceae2',null,0,j);
  for(let j=0;j<2;j++){dot(38+j*8,40-j*6,28,'#e2b878','#c79a55',1.2);for(let i=0;i<7;i++)dot(38+j*8+rn(i+j*9)*36-18,40-j*6+rn(i*2)*36-18,2.2,'#a8743b')}});
 const sc=s(.08,.42);if(sc>0&&sc<1){let y=110+238*sc;box(20,y-14,254,28,0,lin(0,y-14,0,y+14,'#00d9ff00','#00d9ff55','#00d9ff00'));line([22,y,272,y],aqua,1.6)}
 for(let k=0;k<4;k++){let x=k%2?268:26,y=k<2?112:346;line([x,y+(k<2?18:-18),x,y,x+(k%2?-18:18),y],W,2.4)}
 [['Dal',180,amber],['Sabzi',150,mint],['Rice',200,'#e8eef5'],['Roti',120,'#e2b878']].forEach(([n,k,col],i)=>{let v=b(.42+i*.06,.6+i*.06)*loop;at(i%2?215:79,378+floor(i/2)*44,max(.01,v),0,()=>{box(-56,-17,112,34,17,'#1b2234',opacity(col,.6),1);dot(-38,0,9,opacity(col,.25));tick(-38,0,.62,col,2.3,v);txt(n,-23,0,11,W,1);txt(k+' kcal',46,0,10,col,1,'right')})});
 layer(()=>{box(17,466,260,40,20,lin(17,466,277,506,teal,'#00a8d6'));txt('650 kcal  ·  Score 8/10',147,486,12.5,W,1,'center')},s(.72,.8)*loop);
 vvNav(1);break}
 case 15:{ // Sleep: the night's stages draw in across four lanes, then the total
 vvHead('Sleep','Last night  ·  01:45 → 09:22');glass(17,108,260,300);
 at(250,140,.72,0,()=>glyph(14,lin(-26,-26,26,26,'#fff1c2',amber)));for(let j=0;j<5;j++)dot(212+rn(j)*60,124+rn(j+3)*40,.8+rn(j*2),opacity(W,.3+.6*sin(a*3+j)**2));
 txt((7*s(.06,.4)).toFixed(0)+'h '+String(round(37*s(.06,.4))).padStart(2,'0')+'m',33,148,28,W,1,'left','Space Grotesk');txt('asleep',34,172,10,grey);
 const lanes=[['Awake','#3ee6e0'],['REM','#4da8ff'],['Light','#b79cff'],['Deep','#7a52ff']],segs=[[0,.05,0],[.05,.2,2],[.2,.26,3],[.26,.4,1],[.4,.55,2],[.55,.62,3],[.62,.74,1],[.74,.86,2],[.86,.92,1],[.92,1,0]];
 const p=s(.12,.62)*loop;lanes.forEach(([l,col],i)=>{let y=206+i*34;txt(l,33,y+6,9,grey);line([84,y+6,262,y+6],'#ffffff10',1)});
 clip(84,190,180,150,0,()=>{segs.forEach(([x0,x1,k])=>{if(x0>p)return;let x=84+178*x0,w=178*(min(x1,p)-x0),y=200+k*34,col=lanes[k][1];box(x,y,max(1,w),13,4,lin(x,y,x,y+13,col,opacity(col,.55)));glow(x+w/2,y+6,16,col,.15)})});
 for(let i=0;i<4;i++){let v=b(.6+i*.04,.75+i*.04)*loop;at(51+i*64,376,max(.01,v),0,()=>{box(-29,-14,58,28,14,opacity(lanes[i][1],.18));txt(['4m','1h 54m','4h 05m','38m'][i],0,0,9.5,lanes[i][1],1,'center')})}
 vvNav(2);break}
 case 16:{ // Heart rate: a glowing heart tile beats, the bpm reads out, an ECG line sweeps across
 vvHead('Heart rate','Live from your band');
 const beat=bump((t*7.2)%1,.1,.05)+.6*bump((t*7.2)%1,.22,.05);glow(147,190,110+20*beat,pink,.3+.25*beat);
 badge(2,147,190,96+12*beat,0,0,1);
 txt(72+round(3*sin(a*2)),132,282,34,W,1,'right','Space Grotesk');txt('bpm',138,288,12,pink,1);
 glass(17,312,260,120);const head=((t*1.4)%1)*240;let pts=[];
 for(let i=0;i<=120;i++){let x=i*2,u=((x+t*1.4*240)%60)/60,y=-30*bump(u,.5,.025)+14*bump(u,.56,.03)-6*bump(u,.3,.05);pts.push(27+x,378+y)}
 clip(27,322,240,100,0,()=>{line(pts,opacity(pink,.35),1.6);line(pts.slice(0,max(2,round(head))+2),lin(27,0,267,0,'#ff4d8d00',pink,W),2.2)});
 [['Low',61,aqua],['Avg',72,mint],['High',96,pink]].forEach(([l,v,col],i)=>{let x=17+i*90;box(x,446,80,46,14,'#1b2234',opacity(col,.4),.8);txt(l,x+12,460,9,grey);txt(v+'',x+12,479,15,col,1,'left','Space Grotesk')});
 vvNav(0);break}
 case 17:{ // Macros: protein, carbs, fat and fibre fill like glass tubes; the day score counts up
 vvHead('Nutrition','Today');glass(17,108,260,384);
 const sc=round(86*s(.1,.6)*loop),cx=226,cy=152;dot(cx,cy,26,null,'#2a3350',6);arc(cx,cy,26,-PI/2,-PI/2+T*sc/100,lin(200,126,252,178,amber,'#ff7a59'),6);txt(sc,cx,cy+1,15,W,1,'center','Space Grotesk');txt('Day score',33,146,15,W,1);txt('Balanced and protein-smart',33,166,10,grey);
 [['Protein',84,62,pink],['Carbs',220,140,amber],['Fat',55,38,lilac],['Fibre',30,24,teal]].forEach(([n,g,v,col],i)=>{let k=b(.14+i*.07,.5+i*.07)*loop,y=214+i*62;txt(n,33,y,12,W,1);txt(round(v*k)+' / '+g+'g',261,y,11,grey,0,'right');box(33,y+14,228,14,7,'#ffffff10');box(33,y+14,228*v/g*k,14,7,lin(33,0,261,0,col,W));glow(33+228*v/g*k,y+21,12,col,.5)});
 for(let i=0;i<5;i++){let u=(t*1.5+i/5)%1;layer(()=>icon([1,7,6,5,0][i],40+i*52,470-40*u,6,[teal,pink,aqua,amber,lilac][i]),sin(PI*u)*.6)}
 vvNav(2);break}
 case 18:{ // Meal plan: the day's meals slide up as cards; the first ones tick off as eaten
 vvHead('Meal plan','7 meals  ·  1,800 kcal');
 const done=s(.5,.72)*loop;box(17,104,260,10,5,'#ffffff12');box(17,104,260*.42*done+20*loop,10,5,lin(17,0,277,0,teal,aqua));
 [['Breakfast','Moong chilla, curd',420,amber,7],['Lunch','Roti, dal, sabzi, salad',560,teal,1],['Snack','Makhana, buttermilk',160,lilac,6],['Dinner','Rajma, roti, salad',520,pink,5]].forEach(([n,it,k,col,g],i)=>{
 let v=b(.08+i*.07,.4+i*.07)*loop;at(0,90*(1-v),1,0,()=>layer(()=>{let y=128+i*94;glass(17,y,260,82,18);box(31,y+17,48,48,14,lin(31,y+17,79,y+65,opacity(col,.35),'#141a2a'),opacity(col,.55),.8);icon(g,55,y+41,10,col);
 txt(n,92,y+30,13,W,1);txt(it,92,y+50,9.5,grey);txt(k+' kcal',262,y+30,10.5,col,1,'right');
 if(i<2){let d=sat(done*2-i);dot(250,y+55,9,opacity(mint,.2*d),opacity(mint,d),1.2);tick(250,y+55,.56,mint,2,d)}},v))});
 vvNav(1);break}
 }
})}

// Veg kitchen • home-style vegetarian food, drawn and animated in the same style
const brown='#301d18',clay='#84675c',cream='#fff6e7',green='#339458',org='#ef5330';
function kHead(title,sub){dot(35,65,17,W);path('M38 59L32 65L38 71',null,ink,2);txt(title,147,60,15,brown,1,'center');txt(sub,147,78,10,clay,0,'center');dot(257,65,17,W);at(257,65,.42,0,()=>glyph(1,green))}
function kButton(label,right,y,col,p=0){box(18,y,258,49,25,col);txt(label,39,y+25,13,W,1);txt(right,253,y+25,13,W,1,'right');if(p>0){dot(253-60*(1-p),y+25,0,W)}}
function steel(x,y,r){dot(x,y,r,lin(x-r,y-r,x+r,y+r,'#f4f6f8','#a7b0ba','#eef1f4'),'#ffffff',2);dot(x,y,r*.86,lin(x-r,y-r,x+r,y+r,'#d8dde3','#bfc6ce'))}
function katori(x,y,r,col,dots){dot(x,y+3,r,'#00000018');steel(x,y,r);dot(x,y,r*.74,col);for(let j=0;j<(dots||0);j++)dot(x+(rn(j+x)-.5)*r,y+(rn(j*2+y)-.5)*r,1.6,'#00000030')}
function roti(x,y,r,k=1){at(x,y,k,0,()=>{dot(0,0,r,lin(-r,-r,r,r,'#f0cf94','#d9a861'),'#c99247',1);for(let i=0;i<9;i++)dot((rn(i*4)-.5)*r*1.3,(rn(i*7)-.5)*r*1.3,1.4+rn(i)*2,'#a8743b66')})}
function steam(x,y,n=3){for(let k=0;k<n;k++){let z=(t*3+k/n)%1;layer(()=>{let xx=x+(k-1)*14,yy=y-50*z;path('M'+xx+' '+yy+' q-9 -8 0 -17 t0 -18',null,W,2.2)},sin(PI*z)*.85)}}

function kitchen(id){phone(true,['#ffd58c','#b8e986','#9be7c4','#ffb38a','#ffc6a8','#ffd58c'][id-19],()=>{
 const loop=win(.05,.3,.82,.97);
 switch(id){
 case 19:{ // Veg thali: katoris drop onto a steel plate one by one; the meal's kcal count up
 kHead('Veg thali','Lunch  ·  home style');
 box(15,100,264,300,30,lin(68,98,218,385,'#fff3dc','#ffe6c9'));glow(147,250,150,'#ffcf8a',.3);steel(147,250,116);
 const items=[[-58,-52,26,'#f1b631',6],[0,-72,26,'#e8742c',8],[58,-52,26,'#f4f2ea',0],[-66,14,24,'#4d9a3a',10]];
 items.forEach(([dx,dy,r,col,n],i)=>{let v=b(.06+i*.06,.32+i*.06)*loop;if(v>0)at(147+dx,250+dy-60*(1-v),max(.01,v),0,()=>katori(0,0,r,col,n))});
 let rv=b(.32,.55)*loop;if(rv>0){for(let j=0;j<12;j++)oval(147+8+rn(j)*40-20,250+40+rn(j+5)*24-12,4,2,'#ffffff',null,0,j);roti(147+62,250+40,30,rv);roti(147+50,250+52,30,rv)}
 let sv=b(.44,.62)*loop;for(let j=0;j<6;j++)if(sv>0)oval(147-20+rn(j*3)*30,250+72+rn(j)*14,6*sv,3*sv,j%2?'#2f8f3c':'#e7432f',null,0,j);
 steam(147,195);
 const k=round(612*s(.2,.66)*loop);txt(k+' kcal',18,430,24,brown,1,'left','Space Grotesk');txt('P 24g  ·  C 82g  ·  F 18g',19,458,11.5,clay);
 kButton(loop>.98&&t>.62?'Logged':'Log this meal',t>.62?'✓':k+' kcal',492,t>.62?green:org);break}
 case 20:{ // Sprouts bowl: moong sprouts, peanuts and chopped veg fall into the bowl and settle
 kHead('Sprouts salad','High protein snack');
 box(15,100,264,300,30,lin(68,98,218,385,'#efffd9','#e2f7c9'));glow(147,270,140,'#b8e986',.4);
 oval(147,322,92,14,'#5a3b1a22');path('M55 262 Q60 336 147 340 Q234 336 239 262Z',lin(55,262,239,340,'#2f7a52','#3fa36b','#2a6b47'));oval(147,262,92,22,'#f6fbf1','#ffffff',2);oval(147,264,84,17,'#e9f3d9');
 for(let j=0;j<46;j++){let d=rn(j)*.35,v=s(.06+d,.3+d)*loop,tx=147+(rn(j*3)-.5)*150,ty=262+(rn(j*7)-.5)*24;if(v<=0)continue;let y=lerp(110,ty,eo(v)),x=lerp(147+(rn(j*5)-.5)*60,tx,v);
  if(j%5===0)oval(x,y,6,4.5,'#c68a4e','#a86f36',.8,j);else if(j%7===0)box(x-3,y-3,6,6,1.5,j%2?'#e7432f':'#f7f2e6');else oval(x,y,5,2.3,j%2?'#f3e3a0':'#9ccf5a',null,0,j)}
 let pv=b(.5,.66)*loop;at(232,150,max(.01,pv),0,()=>{dot(0,0,26,green);txt('P',0,-6,10,W,1,'center');txt('19g',0,8,12,W,1,'center')});
 txt('Sprouts salad',18,430,22,brown,1,'left','Space Grotesk');txt('Moong, peanuts, onion, tomato, lemon',19,458,11.5,clay);kButton('Add to snack','415 kcal',492,green);break}
 case 21:{ // Green smoothie: banana, spinach and apple drop in, the glass fills and swirls, a straw goes in
 kHead('Green smoothie','Breakfast drink');
 box(15,100,264,300,30,lin(68,98,218,385,'#e6fff2','#d2f5e4'));glow(147,270,140,'#9be7c4',.45);
 const f=s(.3,.66)*loop,top=170,bot=372,lvl=bot-(bot-top)*f*.92;
 c.save();c.beginPath();c.moveTo(97,top);c.lineTo(197,top);c.lineTo(186,bot);c.lineTo(108,bot);c.closePath();c.clip();
 let pts=[];for(let i=0;i<=30;i++){let x=90+i*4;pts.push(x,lvl+2.5*sin(i*.6+a*5))}line([...pts,210,bot+4,90,bot+4],null,0,lin(0,lvl,0,bot,'#a8e063','#3fa36b'));
 for(let j=0;j<8;j++){let u=(t*1.6+rn(j))%1;dot(115+rn(j*2)*60,lerp(bot,lvl,u),1.2+rn(j)*1.8,'#ffffff55')}c.restore();
 path('M97 '+top+' L197 '+top+' L186 '+bot+' L108 '+bot+'Z','#ffffff22','#ffffff',2.4);
 [[0,'#f7e07a'],[1,'#3f9a3a'],[2,'#e7432f']].forEach(([j,col])=>{let v=s(.06+j*.07,.3+j*.07)*loop,y=lerp(110,lerp(lvl,bot,.4),eo(v));if(v>0&&v<1)at(147+(j-1)*18,y,1,v*4,()=>{if(j===0)oval(0,0,13,9,col,'#e8c552',1);if(j===1)path('M-12 4 Q-6 -14 12 -6 Q4 12 -12 4Z',col);if(j===2)dot(0,0,10,col)})});
 let sv=b(.66,.78)*loop;if(sv>0)at(176,top-30+30*(1-sv),1,.18,()=>{box(-3,-30,6,150,3,lin(0,0,6,0,'#ff8fb1','#ff4d8d'))});
 txt('Green smoothie',18,430,22,brown,1,'left','Space Grotesk');txt('Spinach, banana, apple, curd',19,458,11.5,clay);kButton('Add to breakfast','210 kcal',492,green);break}
 case 22:{ // Salad toss: cucumber, tomato and greens toss up in arcs and land back in the bowl
 kHead('Garden salad','Fill half your plate');
 box(15,100,264,300,30,lin(68,98,218,385,'#fff1e6','#ffe3d1'));glow(147,280,140,'#ffb38a',.35);
 oval(147,330,96,14,'#5a3b1a22');path('M51 276 Q58 348 147 352 Q236 348 243 276Z',lin(51,276,243,352,'#f2f2f2','#d9d9d9','#efefef'));oval(147,276,96,22,'#ffffff','#e8e8e8',2);oval(147,278,88,17,'#cfe9b4');
 const toss=win(.1,.3,.5,.7);for(let j=0;j<22;j++){let ph=rn(j)*.3,u=sat((t-.1-ph*.4)/.5),hgt=sin(PI*u)*(70+rn(j*4)*60)*toss,x=147+(rn(j*3)-.5)*150*(1-.3*u)+(rn(j*9)-.5)*30*sin(PI*u),y=274+(rn(j*7)-.5)*18-hgt;
  at(x,y,1,a*2*rn(j)+j,()=>{if(j%3===0){dot(0,0,7,'#9ccf5a','#5f9e2f',1.2);dot(0,0,3.5,'#e8f6c9')}else if(j%3===1)path('M-8 2 Q0 -10 8 2Z','#e7432f');else path('M-10 3 Q-2 -12 10 -4 Q2 9 -10 3Z',j%2?'#4d9a3a':'#7cc04e')})}
 txt('Garden salad',18,430,22,brown,1,'left','Space Grotesk');txt('Cucumber, tomato, lettuce, lemon',19,458,11.5,clay);kButton('Add to lunch','45 kcal',492,green);break}
 case 23:{ // Fruit plate: slices fan out around the plate; the fibre badge pops
 kHead('Fruit plate','Morning snack');
 box(15,100,264,300,30,lin(68,98,218,385,'#fff4ec','#ffe6d6'));glow(147,250,140,'#ffc6a8',.35);
 dot(147,250,108,lin(40,140,250,360,'#ffffff','#efe9e4'),'#e6ddd5',2);
 const fan=b(.08,.5)*loop;for(let j=0;j<12;j++){let ang=j*T/12+a*.15,r=70*fan;at(147+r*cos(ang),250+r*sin(ang),max(.01,fan),ang+PI/2,()=>{
  if(j%3===0){path('M-16 0 A16 16 0 0 1 16 0Z','#ffa22e','#ffd27a',1.5);for(let i=-2;i<=2;i++)line([0,-1,i*6,-12],'#ffd27a',.8)}
  else if(j%3===1){path('M-14 6 Q0 -18 14 6Z','#fff4d6','#e7432f',2.4);dot(0,0,1.5,'#3b2a1a')}
  else{dot(0,0,11,'#7cc04e','#5a9e2f',1.5);dot(0,0,4,'#f4f9d8');for(let i=0;i<8;i++)dot(7*cos(i*T/8),7*sin(i*T/8),.9,'#2d2d2d')}})}
 for(let j=0;j<7;j++)dot(147+(rn(j)-.5)*26,250+(rn(j+3)-.5)*26,7*fan,j%2?'#7b3fa0':'#9b59c6');
 let fv=b(.5,.66)*loop;at(232,150,max(.01,fv),0,()=>{dot(0,0,26,org);txt('Fibre',0,-6,8.5,W,1,'center');txt('6g',0,8,12,W,1,'center')});
 txt('Fruit plate',18,430,22,brown,1,'left','Space Grotesk');txt('Orange, apple, kiwi, grapes',19,458,11.5,clay);kButton('Add to snack','120 kcal',492,org);break}
 case 24:{ // Roti and dal: rotis stack one by one with a puff; the dal steams; a little ghee drops
 kHead('Roti & dal','Dinner');
 box(15,100,264,300,30,lin(68,98,218,385,'#fff3dc','#ffe9c6'));glow(147,270,140,'#ffd58c',.35);
 katori(92,286,58,'#f1b631',14);steam(92,232);let gh=s(.55,.7)*loop;if(gh>0&&gh<1)dot(92,lerp(150,276,gh),4,'#fff3b0');
 for(let j=0;j<4;j++){let v=b(.08+j*.09,.3+j*.09)*loop;if(v<=0)continue;let puff=1+.12*bump(v,.85,.12);at(206,330-j*9-50*(1-v),1,0,()=>{c.scale(1,.45);roti(0,0,48,puff)})}
 txt('Roti & dal',18,430,22,brown,1,'left','Space Grotesk');txt('4 rotis  ·  1 katori dal',19,458,11.5,clay);kButton('Log dinner','520 kcal',492,org);break}
 }
})}


// Instrument views • synthetic values only. Each particle is projected from 3-D.
function data(id){
 const j=id-25;
 const [hi,lo]=[[ice,'#f0b763'],[mint,'#559fff'],['#bf9aff','#ff9965'],['#ff6d8b',ice],[mint,'#ff6a84'],['#ffc26f','#ab8aff']][j];
 const pale='#c4d4e7',dim='#7f91ad',edge='#29384e',bg='#060b17';
 const screen=sprite('hud'+id,360,640,3,()=>{
 box(0,0,360,640,0,lin(0,0,240,640,'#091120','#030714','#091327'));
 glow(180,283,194,hi,.085);glow(83,400,157,lo,.04);
 for(let i=0;i<5;i++)box(16+i*3.4,22-i*2.2,2.1,5+i*2.2,1,hi);
 txt('VEGVITAL',40,21,14,W,1,'left','Space Grotesk');mono(' /  VITALS',116,22,8.6,pale);mono('WELLNESS',343,22,8,hi,'right');
 line([15,39,345,39],edge);
 for(let k=0;k<2;k++){let x=15+k*168;box(x,51,162,75,9,'#10192a',edge,.68);mono(k?'ENERGY':'STEPS / MIN',x+11,67,8,dim)}
 box(15,139,330,322,11,'#030a120f',edge,.76);
 clip(16,140,328,319,11,()=>{
 for(let h=0;h<12;h++){line([15,160+26*h,345,160+26*h],'#6177931a',.55);line([37+26*h,140,37+26*h,461],'#6177931a',.55)}
 for(let i=0;i<11;i++)for(let k=0;k<9;k++)dot(37+i*26,186+k*26,.64,'#83b3e544');
 for(let i=0;i<32;i++)line([21+i*10,454,21+i*10,i%5===0?447:451],dim,.5)});
 txt(titles[id-1],27,160,16,W,1,'left','Space Grotesk');mono('0'+(j+1)+' / 06',332,160,9,pale,'right');
 for(let k=0;k<2;k++){let y=474;box(15+k*169,y,161,123,9,'#0c1424',edge,.65);mono(k?'DAILY GOAL':'HEART HISTORY',26+169*k,y+16,8,dim)}
 for(let k=0;k<4;k++)line([24,517+k*19,165,517+k*19],edge,.51);
 mono('01  HEART',27,438,8,hi);mono('02  BREATH',332,438,8,lo,'right');
 mono('VEGVITAL   /   BODY MAP'+(j+1),15,619,8,dim);mono('DAY VIEW',345,619,8,pale,'right')
 });
 c.drawImage(screen,0,0,360,640);
 let q=sin(2*a)+cos(5*a)*.37+sin(12*a)*.04;
 dot(274,22,2.25+sin(4*a)*.56,hi);
 txt((42532+round(q*315)+417*j).toLocaleString('en-IN'),25,87,19,hi,1,'left','Space Grotesk');
 txt((24.72+q*.17+3*j).toFixed(2),194,87,19,W,1,'left','Space Grotesk');mono('bpm',252,89,9,hi);
 for(let k=0;k<2;k++){let pts=[];for(let u=0;u<49;u++){let x=26+168*k+u*2.88,y=109+sin(u*.13+a*2+k)*4+3*cos(u*.52+a*4)+2*rn(u)*cos(a*5-u);pts.push(x,y)}
 line(pts,k?lo:hi,1.1);dot(pts[96],pts[97],2,W)}
 mono((78.1+4.23*q).toFixed(2)+' %',25,506,10,hi);
 for(let i=0;i<28;i++){let x=26+i*5.07,y=551+sin(.35*i+a*2)*13+4*cos(3*i-3*a)+5*sin(.76*i-a*2),d=cos(1.24*i+4*a),col=d>0?hi:lo;line([x,y-9,x,y+10],col,.55);box(x-1.52,y-2-5*abs(d),3.1,4+10*abs(d),.5,col)}
 for(let k=0;k<5;k++){let col=k<3?hi:lo,y=508+k*18,u=.53+.21*cos(a*2+k*3)+.12*cos(a*5+k);mono('C'+(k+1),195,y,8,pale);box(216,y-3,83,6,1,edge);box(216,y-3,u*83,6,1,col);mono(round(u*100)+'%',333,y,8,pale,'right')}
 const proj=(x,y,z)=>[180+x*480/(480-z),303+y*480/(480-z)];
 const pix=(x,y,r)=>c.fillRect(x-r/2,y-r/2,r,r);
 clip(16,179,328,247,0,()=>{
 if(!j){
  // Tilted toroidal surface with waves that travel around both axes
  let rot=.54+.21*sin(a);let co=cos(rot),si=sin(rot);
  function tor(u,v){let tube=32+5*sin(4*u+2*a)+4*cos(2*v+3*u-a*3),r=94+tube*cos(v),x=r*cos(u),z=r*sin(u),y=tube*sin(v)+10*cos(3*u+a);
  return [x,y*co+z*si,z*co-y*si]}
  for(let k=0;k<14;k++){let y=207+k*14,side=k%2?1:-1,col=k%3?hi:lo,x=180+177*side;let [dx,dy]=proj(...tor(PI/2+k*.91+a,-a+k));let points=[];
  for(let r=0;r<=30;r++){let f=r/30;points.push(lerp(x,dx,f),lerp(y,dy,sm(f)))}line(points,opacity(col,.32),.55);let n=floor((k/14+2*t)%1*30);dot(points[2*n],points[n*2+1],1.75,col)}
  for(let i=0;i<126;i++){let u=i*T/126+a;let color=sin(u*3+2*a)>.52?lo:hi;c.fillStyle=color;
   for(let k=0;k<34;k++){let v=k*T/34+2*a;let [x,y,z]=tor(u,v),[dx,dy]=proj(x,y,z);let d=sat((z+136)/260);c.globalAlpha=.16+.8*d;pix(dx,dy,.8+1.15*d);if(k===0&&i%4===0){let e=1+.23*(.5+.5*sin(8*u+a));let X=180+e*(dx-180),Y=303+e*(dy-303);line([dx,dy,X,Y],color,.67);dot(X,Y,1.22,color)}}}c.globalAlpha=1
 }else if(j===1){
 const rotate=(u,v,r)=>{let x=r*sin(u)*cos(v),z=r*cos(u)*cos(v),y=r*sin(v);return [x*.95+y*.312,y*.95-.312*x,z]};
 glow(180,303,134,hi,.14);dot(180,303,102,'#0b1d2a',opacity(hi,.42),.6);
 for(let k=-23;k<=23;k++){let v=k*PI/48;let n=round(122*cos(v));for(let i=0;i<n;i++){let u=i*T/n;let [x,y,z]=rotate(u+a,v,99);if(z<0)continue;let h=sin(4*u+3*v)+cos(3*u-4*v)+sin(9*u+v)*.6+.38*cos(8*v+9*u)+sin(v*12)*.21;
 c.fillStyle=h>0?hi:'#305478';let [px,py]=proj(x,y,z);pix(px,py,h>0?2.18:1.16)}}
 for(let i=0;i<8;i++){let u=i*T/8+a,v=.69*sin(5*i),du=1.14+.65*rn(i);let track=[];
 for(let k=0;k<=36;k++){let p=k/36;let pos=rotate(u+p*du,lerp(v,-v*.75,p),100+36*sin(p*PI));if(pos[2]<-10){if(track.length>2)line(track,opacity(lo,.66),.8);track=[];continue}let [x,y]=proj(...pos);track.push(x,y);if(k===round(36*((2*t+i/8)%1))||k===0){glow(x,y,9,hi,.4);dot(x,y,2.25,W)}}
 if(track.length>2)line(track,opacity(lo,.66),.8)}
 }else if(j===2){
 for(let z=0;z<52;z++){let f=z/51,ys=225+163*f,pts=[],col=f<.68?hi:lo;
 for(let k=0;k<=92;k++){let x=k/92;let h=sin(x*15-a*3+f*5)*22*cos(6*f-a)+13*sin(29*x+a*2-f*2)+8*cos(44*x+a*4+f*6);let amp=.2+1.27*sin(PI*x)**2;let y=ys+amp*h-45*bump(x,.5+.27*sin(2*a-f*4),.12);pts.push(10+x*340,y)}
 line([...pts,351,449,9,449],null,0,'#090d21');line(pts,opacity(col,.26+.52*sin(f*PI)),1.05);
 if(z%6===0){let n=floor(90*((2*t+z/30)%1));dot(pts[2*n],pts[2*n+1],2,W);glow(pts[2*n],pts[2*n+1],12,col,.65)}}
 }else if(j===3){
 at(180,302,1,-.52,()=>{
 for(let k=0;k<57;k++){let x=k*6-168,angle=.052*x+a*2;let y=64*sin(angle);line([x,-y,x,y],lin(x,0-y,x+.1,y,opacity(hi,.54),opacity(lo,.54)),.67)}
 for(let q=0;q<2;q++)for(let strand=0;strand<2;strand++)for(let i=0;i<93;i++){let x=i*3.74-172,angle=x*.052+a*2+PI*strand,d=(cos(angle)+1)*.5;if((d>.5)!==!!q)continue;
 let y=64*sin(angle),col=strand?hi:lo;dot(x,y,1.9+d*3.9,opacity(col,.24+.71*d));if(i%8===0){glow(x,y,15,col,.5);dot(x,y,1.6,W)}
 for(let h=1;h<=6;h++){let ang=angle-h*.042;dot(x,64*sin(ang)+h*1.6,h*.18,opacity(col,.65))}}
 })
 }else if(j===4){
 for(let k=0;k<19;k++){let f=k/18;
 for(let side of [-1,1]){let col=side===-1?hi:lo;let pts=[],base=318+76*f;
 for(let i=0;i<=31;i++){let x=180+(f-.5)*49+side*(9+4.68*i),h=i*2.74+3*(i%4)+9*sin(i*.45+side*a*2+3*f)+20*rn(i+side*16)*(.6+.5*sin(a*3+i*.3+f*4))+43*bump(i,16+8*sin(a*2+f+side),3);
 pts.push(x,base-h);if(i%3===0)line([x,base-h,x,base],opacity(col,.26),.65)}
 line([...pts,pts[62],base,pts[0],base],null,0,lin(0,base-110,0,base,opacity(col,.28),'#0b1324f7'));line(pts,opacity(col,.47+f*.5),1.03);if(k===18||k===11)dot(pts[32],pts[33],2.7,W)}
 }
 mono('EATEN',51,409,10,hi);mono('BURNED',309,409,10,lo,'right')
 }else{
 const point=(u,v)=>{let r=11+pow(u,.74)*156,h=95*exp(-4.7*u),ang=v+u*4+a*2;return [180+r*cos(ang),268+r*.454*sin(ang)+h+8*sin(ang*3+a*2)*u]};
 for(let i=0;i<30;i++){let u=i/30;let pts=[];for(let k=0;k<=88;k++)pts.push(...point(u,k*T/88));line(pts,opacity(u<.25?hi:lo,.52-.21*u),.8)}
 for(let i=0;i<52;i++){let pts=[];for(let k=0;k<=42;k++)pts.push(...point(k/42,i*T/52));line(pts,opacity(lo,.39),.64)}
 for(let i=0;i<144;i++){let u=1-(t*2+rn(i))%1,ang=i*1.81;let [x,y]=point(u,ang);let col=i%3?hi:W;dot(x,y,(1.7+rn(i+1))*sin(PI*u)**.43,col);if(i%4===0)glow(x,y,9,col,.45)}
 glow(180,360,42,hi,.65);oval(180,360,14,7,bg,hi,1.8)
 }
 })
}


export { draw, titles, groups, group };
