// Opening animations: 30 canvas studies (6-second loops in a 360 x 640 space), ported from the
// "App motion · 30 animation studies" player the app owner supplied, with VegVital's own icon set
// and branding. draw(canvas, id 1-30, seconds).
/* eslint-disable */

const titles=['Prism grid','Orbital launch','Cover flow','Expanding dock','Shortcut fan','Endless ribbon','Voice message','Heart bloom','Flip wave','Comet send','Wallet reveal','Card carousel','Spending lens','Quick transfer','Card lock','Activity sheet','Savings ring','Action menu','Paw refresh','Noodle pull','Roll to basket','Burger stack','Delivery route','Slice selector','Signal torus','Network globe','Frequency field','Double helix','Order book','Gravity well'];
const groups=['Prismatic icons','Wallet','Food & delivery','Data in motion'];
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
function draw(cv,id,seconds){if(!Number.isInteger(id)||id<1||id>30)throw Error('Choose a number from 1 to 30');t=(seconds/6%1+1)%1;a=t*T;c=cv.getContext('2d');scale=cv.width/360;c.save();c.scale(scale,cv.height/640);c.lineCap=c.lineJoin='round';c.imageSmoothingEnabled=true;c.imageSmoothingQuality='low';if(id<=10)icons(id);else if(id<=18)wallet(id);else if(id<=24)food(id);else data(id);c.restore()}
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


// Wallet • common phone components and sample data
const panel='#1a2133',wall='#0c101d',grey='#9ba7bf';
function phone(light,base,fn){
 const co=light?ink:W;
 const backdrop=sprite('bg'+base,360,640,3,()=>{
   box(0,0,360,640,0,light?lin(0,0,355,630,'#fff2df','#eec5bc','#f4b69a'):lin(0,0,360,640,'#343e55','#1f233a','#09111e'));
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
function initials(x,y,r,j){let col=[ice,violet,peach,mint][j%4];dot(x,y,r,lin(x-r,y-r,x+r,y+r,W,col,col));txt(['AD','SK','RS','MJ'][j%4],x,y+.5,r*.78,ink,1,'center')}
function head(label,sub,kind=0){txt(label,19,63,23,W,1,'left','Space Grotesk');if(sub)txt(sub,20,87,10.5,grey);if(!kind)initials(255,65,17,0);else{dot(256,64,16,panel);for(let j=-1;j<=1;j++)dot(256+5*j,64,1.25,W)}}
function glass(x,y,w,h,r=17,col=panel){box(x,y,w,h,r,lin(x,y,x+w*.55,y+h,'#252d42',col), '#ffffff18',.8)}
function nav(selected=0,q=0){
 box(14,516,266,51,25,'#1d2436','#3c4355',.65);
 for(let j=0;j<4;j++){let x=[42,91,203,252][j],y=541,k=j===selected?ice:grey;
 at(x,y,1,0,()=>{if(j===0)path('M-8 -1L0 -8L8 -1V8H3V2H-3V8H-8Z',null,k,1.7);
 if(j===1){box(-9,-6,18,13,3,null,k,1.6);line([-8,-2,8,-2],k,1.6)}
 if(j===2)for(let i=-1;i<=1;i++)box(i*6-1.7,[-2,-8,-5][i+1],3.4,[9,15,12][i+1],2,k);
 if(j===3){dot(0,-4,3.6,null,k,1.5);arc(0,8,7.5,PI+.19,T-.19,k,1.5)}
 if(j===selected)dot(0,16,1.5,k)})}
 dot(147,541,19,lin(134,521,157,560,'#78ddff','#5067ff'));at(147,541,1,.785*q,()=>plus(0,0,7,W,2))
}
const cc=[['#2930a2','#507ffc','#71e2f7'],['#734629','#ed7c4a','#ffcf63'],['#174c55','#1faa99','#8beebf']];
function bank(j,x,y,k=1,ang=0,tilt=0){
 let pal=cc[j];at(x,y,k,ang,()=>{c.scale(max(.017,abs(cos(tilt))),1);const img=sprite('card'+j,260,151,3,()=>{
 clip(0,0,260,151,21,()=>{box(0,0,260,151,21,lin(0,152,232,-19,...pal));
 glow(86,115,127,['#8758ff','#e13728','#1e5f9e'][j],.76);
 for(let v=0;v<42;v++){let r=v/42;path('M '+(63+v*3)+' 174 C '+(132+v*5)+' '+(99-v)+' '+(68+v*2)+' -17 304 '+(72-v*3),null,opacity(W,.14+.31*(1-r)),.64)}
 txt(['Nova','Amber','Jade'][j],17,24,17,W,1,'left','Space Grotesk');
 dot(223,24,9,'#ffffffae');dot(234,24,9,'#ffffff97');
 box(17,51,28,21,5,lin(17,51,42,72,'#e5ddc0','#fffceb','#d9ad75'));
 box(25,55,12,13,3,null,'#977248',.6);for(let u=0;u<3;u++){line([17,56+5*u,24,56+5*u],'#977248',.6);line([38,56+5*u,45,56+5*u],'#977248',.6)}
 for(let u=0;u<3;u++)arc(45,61,8+3*u,-.65,.65,W,1.4);
 mono('••••  ••••  ••••  '+['8240','2916','2855'][j],17,101,13.4,W);
 txt('A. DASH',18,129,9.8,W,1);mono('09 / 29',241,129,10,W,'right')});
 box(.65,.65,258.7,149.7,21,null,'#ffffff68',1)});
 c.drawImage(img,-130,-75.5,260,151);
 clip(-130,-75.5,260,151,21,()=>{let l=sin(a+1+j)*199;box(-130,-76,260,152,0,lin(l-66,-55,l+42,-12,'#ffffff00','#ffffff23','#ffffff00'))})})
}
function spark(x,y,w,h,ph,col){let pts=[];for(let i=0;i<=30;i++){let u=i/30;pts.push(x+u*w,y+h*(.74-.5*u+.14*sin(13*u+ph)+.08*sin(41*u-ph)+.07*cos(27*u+ph*3)))}line(pts,col,1.55);dot(pts[60],pts[61],2.3,col)}
function row(j,y,alpha=1){
 layer(()=>{let col=[violet,mint,peach,ice][j];box(29,y-15,31,31,10,opacity(col,.13));icon([14,4,5,9][j],44.5,y,8.7,col);
 txt(['Soundwave','Payment received','Metro pass','Photo studio'][j],70,y-6,11,W,1);txt(['Music plan','From S. Kumar','Travel','Membership'][j],70,y+9,9,grey);
 txt(['−₹249','+₹4,500','−₹820','−₹380'][j],262,y,11,j===1?mint:W,1,'right')},alpha)}
function summary(y,j=0){glass(17,y,260,72);txt('Available balance',31,y+20,10.3,grey);txt(['₹48,250','₹12,600','₹31,840'][j],30,y+46,22,W,1);spark(174,y+18,86,38,a+j,cc[j][2])}
function balance(y){glass(17,y,260,130);glow(220,y+59,79,'#5868dc',.17);txt('Total balance',31,y+24,11,grey);txt('₹92,690',30,y+55,29,W,1);box(201,y+18,60,22,10,'#254942');txt('↗  8.4%',231,y+29,10,mint,1,'center');spark(33,y+74,222,47,a,ice)}
function tap(x,y,q){let u=sat(q);dot(x,y,8+18*u,opacity(W,.19*(1-u)),opacity(W,4*u*(1-u)*.65),1.3)}
function flow(y=267){
 for(let j=0;j<2;j++){let x=17+j*135;glass(x,y,125,82);txt(j?'Spent':'Received',x+12,y+20,10,grey);txt(j?'₹8,750':'₹36,000',x+12,y+41,16,W,1);spark(x+13,y+53,97,23,a+j,j?rose:mint)}
}
function wallet(id){phone(false,['#6b6fe2','#4383af','#518d98','#4e628f'][id%4],()=>{
 glow(220,48,233,'#33478b',.29);
 let q=win(.13,.365,.705,.93);
 switch(id){
 case 11:{
 layer(()=>{head('Overview','Good morning, Anya');balance(109);flow(255);txt('My cards',18,366,15,W,1)},1-q);
 layer(()=>{head('My wallet','Choose a card',1);glow(217,140,136,'#37e3ff',.41);glow(78,213,110,'#6832fc',.53)},q);
 at(0,115*(1-q),1,0,()=>{layer(()=>{summary(280);glass(17,366,260,135);row(0,403);row(1,459)},q)});
 for(let j=2;j>=0;j--){let x=lerp(63+j*84,147+(j===2?16:-12),q),y=lerp(432,190-j*8,q);bank(j,x,y,.315+q*(.685-.066*j),(.08*(j-1))*(1-q)+q*(j===2?.076:j===1?-.066:0))}
 nav(q>.5?1:0);if(t>.042&&t<.19)tap(63,436,(t-.042)/.148);break}
 case 12:{
 head('Cards','Swipe to switch accounts',1);
 let p=s(.04,.245)+s(.36,.576)+s(.69,.938);
 for(let j=-1;j<=4;j++){let d=j-p,k=(j+3)%3;if(abs(d)>1.18)continue;bank(k,147+262*d,186+26*d*d,1-.12*abs(d),.1*d,.65*d)}
 for(let j=0;j<3;j++){let v=(1+cos(T*(p-j)/3))*.5;box(147+(j-1)*19-3-4*v,275,6+8*v,5,3,opacity(cc[j][2],.3+.7*v))}
 for(let j=0;j<=3;j++){let d=abs(j-p);if(d<1)layer(()=>at((j-p)*277,0,1,0,()=>{summary(298,j%3);glass(17,382,260,119);row(j%3,414);row((j%3+1)%4,468)}),1-.24*d)}
 nav(1);break}
 case 13:{
 head('Spending','This week',1);
 let pos=.12+.76*(.5-.5*cos(a));let curve=u=>225-53*u+18*cos(2.5*T*u)+6*sin(4*T*u);let xx=30+234*pos,yy=curve(pos);
 glass(17,107,260,217);txt('₹'+round((274-yy)*39).toLocaleString('en-IN'),32,132,21,W,1);
 for(let j=0;j<4;j++)line([31,163+38*j,264,163+38*j],'#ffffff19',.7);
 let pts=[];for(let j=0;j<=130;j++)pts.push(30+234*j/130,curve(j/130));
 line([...pts,264,279,30,279],null,0,lin(0,163,0,277,'#56caff85','#627cff00'));line(pts,lin(33,184,256,235,violet,ice,mint),2.2);
 line([xx,yy,xx,279],'#96e1ff9c',1);glow(xx,yy,23,ice,.62);dot(xx,yy,5,wall,ice,2.6);
 'MTWTFSS'.split('').forEach((v,i)=>{let x=31+i*38.7;if(round(6*pos)===i)dot(x,301,10,blue);txt(v,x,301,9,W,1,'center')});
 txt('Categories',18,350,15,W,1);
 for(let j=0;j<3;j++){let v=.12+.54*(1+sin(a+j*2.1))*.5;let y=380+j*44,col=[ice,violet,mint][j];txt(['Food','Transport','Shopping'][j],19,y,11,W,1);txt('₹'+round(v*4100).toLocaleString('en-IN'),275,y,11,col,1,'right');box(19,y+14,256,5,3,panel);box(19,y+14,256*v,5,3,col)}
 nav(2);break}
 case 14:{
 head('Send money','Instant transfer');let success=win(.516,.59,.762,.831),p=win(.105,.392,.79,.94);
 glass(17,114,260,301);
 layer(()=>{txt('From',147,144,11,grey,0,'center');txt('Nova  ••  8240',147,167,15,W,1,'center');txt('₹2,500',147,232,39,W,1,'center');txt('To',147,284,11,grey,0,'center');initials(147,326,25,1);txt('S. Kumar',147,376,15,W,1,'center')},1-win(.436,.517,.833,.918));
 layer(()=>{glow(147,227,92,mint,.25);dot(147,227,43,mint);tick(147,227,2.3,wall,2.4,s(.54,.63));txt('Payment sent',147,303,21,W,1,'center');txt('₹2,500 to S. Kumar',147,334,12,mint,0,'center')},success);
 box(17,440,260,54,27,'#263251');box(17,440,54+206*p,54,27,lin(18,445,265,480,'#4667ff','#19baa8'));layer(()=>txt('Slide to send   ››',166,467,12,W,1,'center'),1-s(.07,.23)+s(.9,1));
 const f=s(.38,.545);dot(44+206*p,467,22,W);layer(()=>icon(4,44+206*p-103*f,467-240*f,11+5*f,f>.03?W:blue),1-s(.49,.551));layer(()=>tick(44+206*p,467,1,blue,2.3),success);layer(()=>icon(4,44+206*p,467,11,blue),s(.79,.92));nav(1);break}
 case 15:{
 head('Card controls','Nova  ••  8240',1);let v=sin(PI*q);
 bank(0,147,195,1,.06*v,q*PI);
 layer(()=>{let k=max(.01,-cos(PI*q));at(147,195,k,0,()=>{box(-130,-75.5,260,151,21,lin(-127,-73,130,78,'#38475c','#1a2741','#465c7b'),'#a7cce8',.8);
 for(let j=-9;j<=9;j++)line([j*11-25,-73,j*11+25,73],'#c8e8ff17');
 glow(0,0,73,ice,.22);arc(0,-13,12,PI,T,ice,4);box(-19,-12,38,29,7,ice);dot(0,0,3.2,wall);line([0,0,0,6],wall,3);txt('Card locked',0,44,13,W,1,'center')},1)},q>.5?1:0);
 for(let j=0;j<3;j++){let y=299+j*70;glass(17,y,260,59);txt(['Lock card','Online payments','ATM withdrawals'][j],32,y+29,12,j&&q>.55?grey:W,1);let h=j?1-q:q;box(217,y+17,46,25,13,'#45516b');box(217,y+17,46,25,13,opacity(j?blue:mint,h));dot(230+20*h,y+29.5,9,W)}
 nav(1);break}
 case 16:{
 head('Activity','December',1);balance(108);for(let j=0;j<4;j++)row(j,285+j*58);
 nav(0);box(0,0,294,588,0,opacity('#000311',.62*q));
 let u=b(.106,.423)-s(.69,.95);at(0,598-398*u,1,0,()=>{box(0,0,294,435,32,'#20293e','#7180a8',.8);box(125,11,44,4,2,'#55617c');
 dot(147,64,25,'#47396b');icon(14,147,64,14,violet);txt('Soundwave',147,109,15,W,1,'center');txt('−₹249',147,152,31,W,1,'center');
 for(let i=0;i<34;i++)dot(19+7.7*i,188,1,'#51617a');
 ['Status','Account','Date'].forEach((str,i)=>{let y=221+35*i;txt(str,23,y,12,grey);txt(['Completed','Nova  ••  8240','09 Dec, 09:41'][i],270,y,12,i?W:mint,1,'right')});box(19,325,256,43,20,blue);txt('Done',147,347,13,W,1,'center')});if(t<.15)tap(114,284,t/.15);break}
 case 17:{
 head('Savings goal','Weekend getaway',1);let p=win(.115,.578,.803,.97),goal=.64+.36*p;
 glass(17,111,260,287);glow(145,243,142,'#5797dd',.2);dot(147,239,90,null,'#354261',11);arc(147,239,90,-PI/2,T*goal-PI/2,lin(62,192,227,280,violet,ice,mint),11);dot(147+90*sin(T*goal),239-90*cos(T*goal),5.5,W);
 txt(floor(100*goal)+'%',147,229,34,W,1,'center');txt('₹'+round(goal*25000).toLocaleString('en-IN'),147,264,14,mint,1,'center');txt(goal>=1?'Goal reached!':'Target  ₹25,000',147,363,13,W,1,'center');
 box(17,432,260,53,25,blue);txt('Add savings',147,459,14,W,1,'center');
 for(let j=0;j<6;j++){let u=sat((t-.05-j*.062)/.22);at(147+68*sin(u*PI)*(j%2?1:-1),451-210*u,1.2*sin(PI*u),0,()=>{dot(0,0,14,'#ffce5c','#ffe7ac',2);txt('₹',0,1,15,'#ac6619',1,'center')})}
 for(let j=1;j<49;j++){let u=sat((t-.514-rn(j)*.08)/.30);at(147+(rn(j*5)-.5)*370*u,212-130*sin(3.7*u)*rn(-j)+120*u*u,sin(PI*u),j+8*u,()=>box(-2,-5,4,10,1,[mint,peach,violet,ice][j%4]))}nav(2);break}
 case 18:{
 head('Overview','Good morning, Anya');balance(107);flow(253);glass(17,352,260,148);row(2,390);row(3,456);nav(0);
 box(0,0,294,588,0,opacity('#030816',q*.86));
 for(let j=0;j<4;j++){let k=b(.132+j*.044,.398+j*.044)-s(.63+(3-j)*.046,.833+(3-j)*.046),y=541-(j+1)*62*k;
 at(147,y,k,0,()=>{glass(-78,-24,156,48,24);dot(-54,0,16,cc[j%3][1]);icon([4,5,8,9][j],-54,0,8.5,W);txt(['Send money','Pay a bill','View insights','Scan code'][j],-27,0,12,W,1)})}
 dot(147,541,19+5*q,lin(134,521,157,560,'#78ddff','#5067ff'));at(147,541,1,PI*.75*q,()=>plus(0,0,7,W,2));break}
 }
})}


// Food • illustrated menus, spring motion and a route tracker
const org='#ef5330',brown='#301d18',clay='#84675c',cream='#fff6e7',green='#339458';
function noodle(lift=0){
 oval(0,35,57,10,'#6f281328');path('M-60 -4 Q-55 32 -18 39 H18 Q55 32 60 -4Z',lin(-58,5,50,19,'#79261c','#df4625','#ff7441','#b62819'));
 path('M-53 10 Q0 39 53 10',null,'#ffcc7a',3);
 oval(0,-4,60,23,cream,'#fffaf1',3);oval(0,-3,55,19,lin(0,-23,0,15,'#743012','#e77b24'));
 for(let j=0;j<8;j++){let z=-14+j*3;path('M-35 '+z+' q10 -7 18 0 t18 0 t18 0 t18 0',null,j%2?'#ffd36e':'#fff1ad',2.5)}
 for(let j=0;j<7;j++){let x=-32+rn(j)*13,y=rn(j+3)*15-5;oval(x,y,8,3,j%2?green:'#99ce45',null,0,j)}
 for(let j=0;j<7;j++)dot(20+rn(j+11)*16,-9+j*2,2,j%2?'#ea3720':'#8b3113');
 oval(17,0,15,10,'#fff8dd',null,0,-.34);oval(17,1,8,7,'#ffac19');
 if(lift>0){let y=-13-72*lift;
 for(let i=0;i<6;i++){let x=i*2.3-14+4*sin(a*3+i)*lift;path('M'+x+' '+y+' Q'+(x-4)+' '+(y*.6)+' '+(x+5*cos(3*a+i))+' -2',null,i%2?'#ffbd4c':'#ffeb94',2.6)}
 for(let j=0;j<2;j++)line([-22,y+1+j*3,74,y-22-11*j],j?'#71371e':'#a96433',3.4)}
}
function sushi(x,y,k,ang){at(x,y,k,ang,()=>{
 oval(0,26,41,8,'#753b2320');box(-34,-6,68,34,15,lin(0,-6,0,30,'#d18a41','#fff2d1',W,'#e2d4bd'));
 for(let i=-3;i<4;i++)oval(i*8,16+4*cos(43*i),5,2,'#f8e4bb',null,0,i*.3);
 path('M-43 11 Q-49 -24 -10 -27 H20 Q47 -26 43 10 Q29 0 0 2 Q-33 -2 -43 11Z',lin(0,-24,-5,8,'#ffbf79','#ff7540','#e74523'));
 for(let i=0;i<4;i++){let j=i*16-32;path('M'+j+' 2 Q'+(j+2)+' -13 '+(j+9)+' -24',null,'#ffdbab',3)}
})}
function seeds(r,n){for(let j=1;j<=n;j++){let an=rn(j*4)*T,rr=sqrt(rn(j))*r;oval(cos(an)*rr,-26+sin(an)*rr*.32,2.4,1,'#fff3ba',null,0,j)}}
function burger(q=0){
 oval(0,46+q*58,61,9,'#64360922');
 for(let j=0;j<6;j++){let y=32-12*j+q*(66-28*j);at(0,y,1,(j%2?1:-1)*.04*q,()=>{
 if(!j)box(-58,-6,116,22,11,lin(0,-5,0,14,'#ffdc8e','#de7226'));
 if(j===1||j===4){for(let i=0;i<8;i++)oval(-53+i*15,-2+cos(i*4)*3,13,7,i%2?'#4e9a2a':'#79c93b',null,0,sin(i)*.33)}
 if(j===2){box(-62,-10,124,21,10,lin(0,-10,0,8,'#aa4c22','#672b19','#401710'));for(let i=0;i<14;i++)dot(-53+i*8,3*sin(18*i),1.1,'#c7864f');path('M-64 -11 L-26 2 L-12 -6 L22 4 L62 -12Z','#ffc62f')}
 if(j===3)box(-59,-6,118,11,6,'#ed331c');
 if(j===5){path('M-61 3 C-61 -52 61 -52 61 3 Q0 11 -61 3Z',lin(0,-38,0,7,'#ffda82','#f99430','#bc5015'));seeds(43,23)}
 })}
}
function pizza(split=0){
 oval(0,8,98,93,'#b876373d');
 for(let j=0;j<8;j++)at(0,0,1,j*PI/4,()=>at(0,j===0?-split:0,1,0,()=>{
 let tip='#ffd354';path('M0 -2 L-35 -85 Q0 -100 35 -85Z',tip,'#cc6016',1.4);path('M-31 -80 Q0 -94 31 -80',null,'#df7124',11);path('M-31 -82 Q0 -96 31 -82',null,'#ffae44',6);
 for(let v=0;v<2;v++){let x=v?13:-5,y=v?-66:-40;dot(x,y,10,'#c72d15','#f45524',2);dot(x-3,y-4,2,'#ff9a57');dot(x+4,y+1,1,'#fcb677')}
 oval(-13,-63,8,4,green,null,0,-.82);dot(8,-26,4,null,'#5e3214',2.4);
 }))}
function dish(j,x,y,k){at(x,y,k,0,()=>{if(!j)noodle();if(j===1){sushi(-14,-9,.92,-.2);sushi(16,12,.96,.14)}if(j===2)at(0,12,.9,0,()=>burger());if(j===3)at(0,0,.59,0,()=>pizza())})}
function foodTitle(title,sub,bag=0){
 dot(35,65,17,W);path('M38 59L32 65L38 71',null,ink,2);
 txt(title,147,60,15,brown,1,'center');txt(sub,147,78,10,clay,0,'center');dot(257,65,17,W);box(250,61,14,12,3,null,brown,1.5);arc(257,61,3.5,PI,T,brown,1.4);if(bag>0){dot(267,53,8*bag,org);txt('1',267,53,9*bag,W,1,'center')}}
function button(title,price,y=510,col=org){box(18,y,258,49,25,col);txt(title,39,y+25,13,W,1);txt(price,253,y+25,14,W,1,'right')}
function menu(q,f){
 foodTitle('Bhubaneswar','Delivery in 25 min',f);
 txt('Fresh picks',17,123,26,brown,1,'left','Space Grotesk');
 txt('See all',274,125,11,org,1,'right');
 for(let j=0;j<3;j++){let x=17+89*j;box(x,152,82,30,15,j?W:brown);txt(['Popular','Lunch','Dinner'][j],x+41,167,11,j?clay:W,1,'center')}
 for(let j=0;j<4;j++){let x=16+j%2*136,y=198+floor(j/2)*157;
 layer(()=>{box(x,y+4,126,147,19,'#5d211008');box(x,y,126,147,19,W,'#ede6dd',.8);icon(2,x+106,y+18,7.8,j===0?org:'#e6ddd8');
 dish(j,x+62,y+53,.68+.025*sin(a*2+j));txt(['Miso ramen','Salmon pair','Stack burger','Margherita'][j],x+11,y+100,12,brown,1);txt(['₹320','₹280','₹210','₹395'][j],x+11,y+125,12,org,1);dot(x+102,y+123,12,brown);plus(x+102,y+123,5,W,1.3)},1-.7*f*(j===1?1:0))}
 button(f>.6?'View basket':'Your basket',f>.6?'₹280   ›':'Empty',518,brown)
}
function paw(u){at(147,24+(u*121)-162,1,0,()=>{
 const fill=lin(-26,0,26,0,'#e47b40','#ffbe73','#ffcd89','#ffa358','#d56736');
 path('M-26 0 L-21 126 Q-30 169 2 169 Q31 169 21 126 L26 0Z',fill);
 for(let j=0;j<3;j++){let y=53+j*24;path('M-24 '+y+' q18 5 29 1 q-14 11 -28 10Z','#c35e2b')}
 oval(0,149,26,24,'#ffecd6');for(let i=-1;i<2;i++){oval(i*15,161+4*cos(i*PI/2),10,12,'#fff6e9');oval(i*15,165+4*cos(i*PI/2),5.5,5.6,'#ff9f95')}oval(0,145,11,8,'#f68a80')
 })}
function food(id){phone(true,id%2?'#ffad89':'#ffd58c',()=>{
 if(id===19){
 let u=win(.063,.334,.492,.705),tail=t>.7?sin((t-.7)*T*6)*exp(-15*(t-.7))*(1-s(.86,.98)):0;
 let dr=128*u-21*tail;
 at(0,dr,1,0,()=>menu(0,0));
 layer(()=>{for(let j=0;j<3;j++){let x=147+(j-1)*18;dot(x,169+5*sin(4*a+j),4,org)}},u);
 layer(()=>clip(0,20,294,190,0,()=>paw(win(.025,.29,.42,.617))),win(.015,.086,.57,.625));
 for(let i=0;i<7;i++){let v=s(.584,.87),an=(i-3)*.42;at(147+120*sin(an)*v,36+141*cos(an)*v,sin(PI*v)*.21,an,()=>glyph(0,org))}
 }else if(id===21){
 let v=win(.398,.58,.803,.956),u=s(.175,.499);menu(0,v);
 if(t>.048&&t<.228)tap(253,321,(t-.048)/.18);
 layer(()=>{let x=215+42*u-59*sin(PI*u),y=251-186*u;dot(x,y,41-25*u,cream,'#f6ccb8');at(x,y,1-u*.65,u*T,()=>dish(1,0,0,.6))},win(.12,.206,.484,.535));
 layer(()=>{let y=487-34*v;box(20,y,254,45,22,'#23362a');tick(43,y+23,.7,mint,2.7);txt('Salmon pair added',64,y+23,12,W,1);txt('₹280',252,y+23,11,mint,1,'right')},v);
 }else if(id===23){
 foodTitle('On the way','Order #2048');clip(15,105,264,287,23,()=>{
 box(15,105,264,287,0,'#e8e2cf');let u=win(.042,.731,.89,.996);
 for(let i=0;i<6;i++)for(let j=0;j<5;j++){let x=30+i*51,y=118+j*57;box(x-3,y,39,45,6,(i+j)%4?'#d6d3c5':'#c1d9a5')}
 path('M5 86 Q134 181 32 273 T83 448',null,'#9ad5e7',25);
 let pts=[[46,344],[98,344],[98,283],[204,283],[204,222],[153,222],[153,166],[248,166]];
 for(let i=0;i<6;i++)line([46+i*52,94,46+i*52,398],W,7);
 for(let i=0;i<5;i++)line([12,113+i*57,280,113+i*57],W,8);
 line(pts.flat(),W,12);line(pts.flat(),'#eba88c',5);let j=min(6,floor(u*7)),f=u*7-j,x=lerp(pts[j][0],pts[j+1][0],f),y=lerp(pts[j][1],pts[j+1][1],f);
 line([...pts.slice(0,j+1).flat(),x,y],org,5);dot(46,344,7,org,W,2);dot(248,166,12+12*(.5+.5*sin(a*5)),'#ff632330');dot(248,166,7,brown,W,2);
 dot(x,y,18,brown,W,2);at(x,y,.48,atan2(pts[j+1][1]-pts[j][1],pts[j+1][0]-pts[j][0]),()=>glyph(3,W))});
 txt(t>.72&&t<.9?'Your order is here':'Arriving soon',19,425,21,brown,1);
 txt('Block B, Patia',20,452,12,clay);txt('Paid  •  ₹320',273,452,12,green,1,'right');
 box(17,483,260,73,21,W);initials(52,520,22,2);txt('R. Singh',89,510,14,brown,1);txt('Delivery partner',89,532,10,clay);dot(242,519,20,org);icon(7,242,519,11,W)
 }else{
 const j=id===20?0:id===22?2:3,p=win(.078,.388,.63,.906);
 foodTitle(['Ramen','','Burgers','Pizza'][j],'Kitchen menu');
 const color=j===0?'#ffe2b1':j===2?'#ffdbb9':'#f8cebe';
 box(15,105,264,267,30,lin(68,98,218,385,color,'#fff0d8'));
 for(let h=0;h<3;h++)dot(147,240,84+h*18,null,'#ffffff88',1);
 if(j===0){
 for(let k=0;k<4;k++){let z=(t*3+k*.25)%1;layer(()=>{let x=108+26*k,y=249-74*z;path('M'+x+' '+y+' q-13 -12 0 -26 t0 -27',null,W,2.4)},sin(PI*z)*.89)}
 at(147,265+11*p,1.53,-.02,()=>noodle(.035+.965*p))}
 if(j===2)at(147,245,.986,-.055*sin(a),()=>burger(p));
 if(j===3)at(147,250+10*p,.946,PI*2*s(.014,.303),()=>pizza(44*p+4*p*sin(a*4)));
 txt(['Miso ramen','','Stack burger','Margherita'][j],18,404,23,brown,1,'left','Space Grotesk');
 icon(2,253,405,12,org);
 txt(['Miso broth, egg and spring onions','','Toasted bun, cheddar and tomato','Basil, mozzarella and tomato'][j],19,437,12,clay);
 txt('★  4.9',19,470,13,org,1);txt('25 min',272,470,12,brown,1,'right');
 button('Add to basket',['₹320','','₹210','₹395'][j])}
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
 txt('VEGVITAL',40,21,14,W,1,'left','Space Grotesk');mono(' /  VITALS',116,22,8.6,pale);mono('SIMULATION',343,22,8,hi,'right');
 line([15,39,345,39],edge);
 for(let k=0;k<2;k++){let x=15+k*168;box(x,51,162,75,9,'#10192a',edge,.68);mono(k?'THROUGHPUT':'EVENTS / SEC',x+11,67,8,dim)}
 box(15,139,330,322,11,'#030a120f',edge,.76);
 clip(16,140,328,319,11,()=>{
 for(let h=0;h<12;h++){line([15,160+26*h,345,160+26*h],'#6177931a',.55);line([37+26*h,140,37+26*h,461],'#6177931a',.55)}
 for(let i=0;i<11;i++)for(let k=0;k<9;k++)dot(37+i*26,186+k*26,.64,'#83b3e544');
 for(let i=0;i<32;i++)line([21+i*10,454,21+i*10,i%5===0?447:451],dim,.5)});
 txt(titles[id-1],27,160,16,W,1,'left','Space Grotesk');mono('0'+(j+1)+' / 06',332,160,9,pale,'right');
 for(let k=0;k<2;k++){let y=474;box(15+k*169,y,161,123,9,'#0c1424',edge,.65);mono(k?'CHANNEL LOAD':'SIGNAL HISTORY',26+169*k,y+16,8,dim)}
 for(let k=0;k<4;k++)line([24,517+k*19,165,517+k*19],edge,.51);
 mono('01  IN',27,438,8,hi);mono('02  OUT',332,438,8,lo,'right');
 mono('VEGVITAL LAB   /   MODEL 0'+(j+1),15,619,8,dim);mono('DEMO FEED',345,619,8,pale,'right')
 });
 c.drawImage(screen,0,0,360,640);
 let q=sin(2*a)+cos(5*a)*.37+sin(12*a)*.04;
 dot(274,22,2.25+sin(4*a)*.56,hi);
 txt((42532+round(q*315)+417*j).toLocaleString('en-IN'),25,87,19,hi,1,'left','Space Grotesk');
 txt((24.72+q*.17+3*j).toFixed(2),194,87,19,W,1,'left','Space Grotesk');mono('Gb/s',252,89,9,hi);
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
 mono('BIDS',51,409,10,hi);mono('ASKS',309,409,10,lo,'right')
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
