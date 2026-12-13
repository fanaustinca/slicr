// The newer worlds: Emberforge (volcano), Brasswork (clockwork), Winterlight (Christmas) and Midnight (New Year).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { NOISE } from './glsl.js';
import { P } from './fx.js';
import { bgMat, V, tint, solid, rng, n3, island, std, ringSpot } from './worlds.js';

// ---------------------------------------------------------------- skies
export const emberBg = () => bgMat(`void main(){ vec2 p=vec2((vUv.x-.5)*uAsp,vUv.y-.5); float t=uTime;
  vec3 c=mix(uB*1.15,uA,smoothstep(-.25,.55,p.y)); vec2 cr=vec2(-.27*uAsp+sin(uYaw)*.06,.135); float cd=length((p-cr)*vec2(1.,.8)); c+=uC*exp(-cd*3.6)*.55;
  // smoke lit from below
  vec2 q=vec2(p.x*1.5+uYaw*.12,p.y*2.2); float sm=fbm(q*1.6+vec2(t*.02,-t*.015)+fbm(q*2.1-t*.01)*.9); float cl=smoothstep(.42,.78,sm)*smoothstep(-.1,.35,p.y); c=mix(c,uA*.55+uC*.34*smoothstep(.75,.45,sm)*exp(-cd*1.7)*1.6+uB*.25,cl*.85);
  // plume
  float px=(p.x-cr.x)-.10*(p.y-cr.y)*sin(t*.1+2.)-.06*fbm3(vec2(p.y*4.-t*.35,2.))+.03; float pw=.030+max(0.,p.y-cr.y)*.42; float pl=smoothstep(pw,pw*.2,abs(px))*step(cr.y-.02,p.y); float pn=fbm3(vec2(px*9.,p.y*6.-t*.45)); c=mix(c,mix(uA*1.2,uC*1.1,exp(-max(0.,p.y-cr.y)*7.)*(.4+pn)),pl*smoothstep(.2,.65,pn+.18)*.85);
  // lava fountain
  for(int i=0;i<14;i++){ float f=float(i); float per=1.5+h11(f*3.1)*.9; float k=floor(t/per+h11(f)); float ph=fract(t/per+h11(f))*per; vec2 v=vec2((h11(f*7.+k)-.5)*.22,.26+.16*h11(f*5.+k)); vec2 s=cr+v*ph-vec2(0.,.17*ph*ph); float l=length(p-s); c+=mix(uC,uD,.5)*(smoothstep(.0055,.0,l)*1.8+exp(-l*95.)*.5)*smoothstep(per,per*.5,ph); }
  // the mountain, with rivers of lava
  float sx=p.x-cr.x; float prof=cr.y-pow(max(0.,abs(sx)-.045),.82)*.74+.018*vn(vec2(sx*24.,1.))+.05*vn(vec2(sx*6.,4.)); float mt=smoothstep(.003,-.003,p.y-prof); vec3 m=mix(uA*.9,uB*.62,smoothstep(.2,-.4,p.y))*(.65+.6*vn(vec2(sx*16.+p.y*9.,p.y*15.))); float dn=cr.y-p.y; 
  float rv=0.; for(int i=0;i<4;i++){ float f=float(i)-1.5; float x=sx-f*dn*(.36+.10*sin(f*3.))-.035*sin(dn*17.+f*2.)-.02*vn(vec2(dn*22.,f*3.)); float w=.0085+.014*dn; rv+=smoothstep(w,w*.2,abs(x))*(.6+.6*vn(vec2(x*50.,dn*15.-t*.9+f)))+exp(-abs(x)*42.)*.22; } rv*=smoothstep(0.,.02,dn)*smoothstep(.62,.25,dn); m+=mix(uC,uD,.35)*rv*1.15; c=mix(c,m,mt);
  // dark ridges and a glowing lake
  for(int i=0;i<3;i++){ float f=float(i); float x=p.x+uYaw*(.05+.07*f)+f*3.3; float h=-.17-f*.10+.10*vn(vec2(x*(3.4-f*.4),f*9.))+.05*abs(fract(x*(2.3-f*.3)+f*.3)-.5)+.015*vn(vec2(x*30.,f)); float d=h-p.y; float mk=smoothstep(-.002,.002,d); vec3 s=mix(uB*.34,uA*.42,f*.5); float ck=vn(vec2(x*11.,p.y*19.+f*4.))*.65+vn(vec2(x*26.,p.y*41.))*.35; s+=uC*smoothstep(.035,.0,abs(ck-.5))*(.30+.20*sin(t*1.3+x*9.))*smoothstep(.01,.09,d); s+=uC*exp(-max(0.,d)*34.)*.30*(1.-f*.25); c=mix(c,s,mk*(.86+.06*f)); }
  for(int i=0;i<3;i++){ vec2 g=p*(5.+float(i)*4.); g.x+=uYaw*.9+sin(t*.7+g.y*1.7)*.3; g.y-=t*(.30+.14*float(i)); vec2 id=floor(g); float l=length(fract(g)-(h22(id+float(i)*13.)*.7+.15)); c+=mix(uC,uD,h21(id))*(smoothstep(.045,.0,l)*1.2+exp(-l*18.)*.3)*step(.70,h21(id+4.))*(.6+.4*sin(t*5.+h21(id)*50.)); }
  gl_FragColor=vec4(c*(1.+uEnergy*.25),1.); }`, ['#0d0b14', '#4a1a18', '#ff5a14', '#ffd27a']);

const GEARFN = `float cogd(vec2 p,float R,float N,float a){ float r=length(p),an=atan(p.y,p.x)+a; float tw=smoothstep(-.45,.45,cos(an*N)); float o=smoothstep(.004,-.004,r-R+.016*(1.-tw)); float sp=abs(sin(an*3.))*r; float win=smoothstep(R*.30,R*.32,r)*smoothstep(R*.72,R*.70,r)*smoothstep(R*.055,R*.075,sp); float hub=smoothstep(R*.085,R*.10,r); return o*(1.-win)*hub; }`;
/** A gear train: every gear touches the one before it, turns the other way at the matching speed, and its teeth sit in the gaps. */
function train(x, y, depth, speed, gears) {
  const T = 105, out = []; let px = 0, py = 0, prev = null;
  for (const [size, deg] of gears) {
    const N = Math.round(size * T), R = N / T; let a = 0, w = speed / N;
    if (prev) { const th = deg * Math.PI / 180, d = prev.R + R - 0.013; px += Math.cos(th) * d; py += Math.sin(th) * d; a = (Math.PI - (th + prev.a) * prev.N) / N - th - Math.PI; w = -prev.w * prev.N / N; }
    prev = { R, N, a, w }; out.push(`c=gearAt(c,p-vec2(${x.toFixed(3)}*uAsp+${px.toFixed(4)}+uYaw*${(0.04 + 0.08 * depth).toFixed(3)},${(y + py).toFixed(4)}),${R.toFixed(5)},${N.toFixed(1)},${a.toFixed(5)}+t*${w.toFixed(5)},${depth.toFixed(2)},L-p);`);
  }
  return out.join('\n');
}
export const clockBg = () => bgMat(`${GEARFN} vec3 gearAt(vec3 c,vec2 q,float R,float N,float a,float dep,vec2 tl){ float g=cogd(q,R,N,a),gs=cogd(q+vec2(.012,.016),R,N,a),r=length(q); float lit=.55+.45*dot(normalize(q+.0001),normalize(tl+q)); float groove=.88+.12*smoothstep(.2,.3,abs(fract(r*34.)-.5)); vec3 m=mix(uB*1.05,mix(uC,uA,.45),.35+.5*dep)*(.45+.75*lit)*groove; c=mix(c,uA*.5,gs*.35); c=mix(c,m,g*(.45+.45*dep)); return c+uD*smoothstep(.010,.0,abs(r-R*.82))*g*lit*.22; }
  void main(){ vec2 p=vec2((vUv.x-.5)*uAsp,vUv.y-.5); float t=uTime; vec2 L=vec2(.27*uAsp+sin(uYaw)*.06,.15); float ld=length(p-L);
  vec3 c=mix(uB,uA,smoothstep(.05,.95,length(p-L*.6))); c+=uD*exp(-ld*2.6)*.45; c+=uC*.10*fbm3(p*3.+t*.02);
  // far cogs in the haze
  ${train(0.0, 0.33, 0.2, 2.2, [[0.14, 0], [0.2, 205], [0.11, 140]])}
  ${train(0.45, -0.1, 0.5, -2.2, [[0.17, 0], [0.12, 118]])}
  ${train(-0.3, -0.06, 0.9, 2.2, [[0.22, 0], [0.13, 28], [0.15, 150]])}
  // the great window: a glowing dial showing the player's own time
  float Rw=.205; float dl=smoothstep(Rw,Rw-.003,ld); vec2 w=p-L; float wa=atan(w.x,w.y); vec3 face=mix(uD*1.02,uC*1.05,smoothstep(0.,Rw,ld)*.65); float tk=smoothstep(.045,.02,abs(fract(wa/6.28318*12.+.5)-.5))*smoothstep(Rw*.74,Rw*.76,ld)*smoothstep(Rw*.92,Rw*.90,ld); float mn=smoothstep(.12,.05,abs(fract(wa/6.28318*60.+.5)-.5))*smoothstep(Rw*.86,Rw*.87,ld)*smoothstep(Rw*.92,Rw*.91,ld); face=mix(face,uA*.6,max(tk,mn*.7)); float ha=uNow.x*6.28318,ma=uNow.y*6.28318; vec2 hd=vec2(sin(ha),cos(ha)),md=vec2(sin(ma),cos(ma)); float h1=smoothstep(.0075,.005,abs(dot(w,vec2(hd.y,-hd.x))))*step(-.02,dot(w,hd))*step(dot(w,hd),Rw*.50); float h2=smoothstep(.005,.003,abs(dot(w,vec2(md.y,-md.x))))*step(-.03,dot(w,md))*step(dot(w,md),Rw*.74); float ghost=cogd(w,Rw*.62,22.,t*.1); face*=1.-.16*ghost; face=mix(face,uA*.35,max(max(h1,h2),smoothstep(.016,.013,ld))); c=mix(c,face,dl); float rim=smoothstep(.020,.016,abs(ld-Rw-.012)); c=mix(c,mix(uC,uD,.45+.5*dot(normalize(w+.0001),vec2(-.5,.8)))*.85,rim); 
  vec2 rdv=normalize(p-L+.0001); float ry=pow(vn(rdv*4.2+vec2(t*.05,3.)),2.)*.8+pow(vn(rdv*11.+vec2(7.,t*.07)),2.)*.45; c+=uD*ry*.26*smoothstep(1.4,.2,ld)*(1.-dl);
  // rooftops, chimneys and their steam
  for(int i=0;i<3;i++){ float f=float(i); float x=p.x+uYaw*(.05+.07*f)+f*2.9; float cw=.13+.03*f; float id=floor(x/cw); float fx=fract(x/cw)-.5; float rn=h11(id*3.3+f*7.); float h=-.25-f*.075+.10*rn; float roof=rn>.6?.05*(1.-abs(fx)*2.):rn>.3?.03*sqrt(max(0.,1.-4.*fx*fx)):0.; float ch=step(abs(fx-.24),.055)*.06*step(.35,h11(id*9.1+f)); float top=h+max(roof,ch); float mk=smoothstep(.002,-.002,p.y-top); vec3 s=mix(uB*.40,uA*.40,f*.5); vec2 wn=vec2(fract(fx*5.)-.5,fract((p.y-h)*24.)-.5); s+=uD*step(abs(wn.x),.22)*step(abs(wn.y),.30)*step(p.y,h-.012)*step(.62,h21(vec2(floor(fx*5.)+id*7.,floor((p.y-h)*24.)+f*9.)))*(.62-.17*f); s+=uC*exp(-max(0.,top-p.y)*60.)*.16; c=mix(c,s,mk*(.80+.1*f)); float sx=fx-.24-.10*(p.y-top)/cw*.4-.05*sin(p.y*18.-t+id); float sy=p.y-top; c=mix(c,uD*.55+uC*.12,smoothstep(.06+sy*.9,.0,abs(sx))*smoothstep(0.,.03,sy)*smoothstep(.20,.02,sy)*step(.01,ch)*(.3+.5*vn(vec2(fx*12.,p.y*22.-t*1.3)))*.55); }
  for(int i=0;i<2;i++){ vec2 g=p*(6.+float(i)*5.); g.x+=uYaw*.8+t*.05; g.y+=sin(t*.3+g.x)*.3; vec2 id=floor(g); float l=length(fract(g)-(h22(id)*.7+.15)); c+=uD*smoothstep(.035,.0,l)*step(.75,h21(id+6.))*.5; }
  gl_FragColor=vec4(c*(1.+uEnergy*.25),1.); }`, ['#06232b', '#1d5a5c', '#c9822e', '#ffe2a0']);

export const xmasBg = () => bgMat(`float pine(vec2 p,float h,float w){ float u=p.y/h; if(u<0.||u>1.) return 0.; float s=fract(u*4.); float e=w*(1.-u)*(.72+.42*(1.-s)); return smoothstep(.003,-.003,abs(p.x)-e); }
  void main(){ vec2 p=vec2((vUv.x-.5)*uAsp,vUv.y-.5); float t=uTime; vec3 c=mix(uB,uA,smoothstep(-.22,.55,p.y));
  for(int i=0;i<2;i++){ float f=float(i); vec2 g=(p+vec2(uYaw*.06,0.))*(17.+f*13.)+f*9.; vec2 id=floor(g); float l=length(fract(g)-(h22(id)*.8+.1)); float h=h21(id+2.); c+=vec3(.85,.93,1.)*smoothstep(.08,.0,l)*step(.72,h)*(.55+.45*sin(t*(1.+h*3.)+h*70.))*smoothstep(-.1,.2,p.y); }
  // northern lights
  for(int i=0;i<3;i++){ float f=float(i); float x=p.x*1.2+uYaw*.15+f*1.7; float y0=.13+f*.085+.075*sin(x*2.1+t*.16+f)+.04*sin(x*5.3-t*.21+f*2.); float d=p.y-y0; float cur=.45+.55*vn(vec2(x*15.+sin(t*.3+f)*1.5,t*.22+f*5.)); float b=smoothstep(-.012,.02,d)*exp(-max(0.,d)*(6.5+f*1.5)); vec3 ac=mix(vec3(.10,.95,.55),vec3(.12,.55,1.),clamp(d*4.5+f*.22,0.,1.)); c+=ac*b*cur*(.50-.08*f); }
  vec2 mp=vec2(.30*uAsp+sin(uYaw)*.06,.27); float md=length(p-mp); float mo=smoothstep(.062,.060,md); c=mix(c,vec3(.90,.88,.76)*(.62+.34*fbm3((p-mp)*34.)),mo); c+=vec3(.65,.80,1.)*exp(-md*7.)*.28;
  for(int i=0;i<4;i++){ float f=float(i); float x=p.x+uYaw*(.04+.06*f)+f*2.7; float h=-.045-f*.085+.075*sin(x*(1.5+.3*f)+f*2.)+.022*sin(x*5.1+f); float d=h-p.y; vec3 sn=mix(uC*.50,uC*.92,f/3.); sn*=.42+.50*exp(-max(0.,d)*5.); sn+=vec3(.20,.95,.65)*.07*exp(-max(0.,d)*20.); sn+=step(.985,h21(floor(vec2(x,p.y)*190.)))*.14;
    // pines, then cottages with lit windows
    float tw=.074+.018*f; float tid=floor(x/tw); float tr=0.,th=0.; for(int j=-1;j<=1;j++){ float q=tid+float(j); float rn=h11(q*3.1+f*11.); if(rn<.45) continue; float cx=(q+.5+(h11(q*7.7+f)-.5)*.5)*tw; float hh=-.045-f*.085+.075*sin(cx*(1.5+.3*f)+f*2.)+.022*sin(cx*5.1+f); float H=.075+.075*rn+.02*f; float m=pine(vec2(x-cx,p.y-hh+.006),H,H*.30); if(m>tr){ tr=m; th=fract((p.y-hh)/H*4.); } } vec3 pc=mix(uB*.50,vec3(.02,.12,.11),f/3.); pc=mix(pc,uC*.80,smoothstep(.42,.10,th)*.55); c=mix(c,pc,tr);
    if(i==1||i==2){ float cw=.46; float id=floor(x/cw+f*.4); float cx=(id+.5-f*.4+(h11(id*5.3+f)-.5)*.3)*cw; float hh=-.045-f*.085+.075*sin(cx*(1.5+.3*f)+f*2.)+.022*sin(cx*5.1+f); vec2 q=vec2(x-cx,p.y-hh)/(.052+.012*f); float body=step(abs(q.x),.8)*step(-.4,q.y)*step(q.y,.72); float ry=.72+.75*(1.-abs(q.x)/1.05); float roof=step(abs(q.x),1.05)*step(.62,q.y)*step(q.y,ry); float chm=step(abs(q.x-.5),.13)*step(.9,q.y)*step(q.y,1.5); c=mix(c,vec3(.16,.07,.045),max(body,chm)); float wi=step(abs(abs(q.x)-.40),.17)*step(abs(q.y-.28),.20); float cross_=step(.03,abs(abs(q.x)-.40))*step(.03,abs(q.y-.28)); c=mix(c,uD*1.25*(.4+.6*cross_),wi); c=mix(c,uC*1.02,roof); c=mix(c,uC*.9,step(abs(q.x-.5),.17)*step(1.42,q.y)*step(q.y,1.56)); c+=uD*exp(-length(q-vec2(0.,.25))*1.5)*.22; float sy=q.y-1.5; c=mix(c,uC*.55,smoothstep(.14+sy*.16,.0,abs(q.x-.5-.18*sin(q.y*1.6-t*.7)-sy*.12))*smoothstep(0.,.3,sy)*smoothstep(3.6,.4,sy)*.40); }
    c=mix(c,sn,smoothstep(-.0015,.0015,d)); }
  for(int i=0;i<4;i++){ float f=float(i); vec2 g=p*(13.-f*2.6); g.x+=uYaw*(.5+.3*f)+sin(t*.5+g.y*.8+f)*.35; g.y+=t*(.50+.22*f); vec2 id=floor(g); float l=length(fract(g)-(h22(id+f*17.)*.7+.15)); float r=.045+.03*f*h21(id); c+=vec3(.75,.86,1.)*smoothstep(r,r*.25,l)*step(.58,h21(id+5.))*(.26+.07*f); }
  gl_FragColor=vec4(c*(1.+uEnergy*.25),1.); }`, ['#030a20', '#103064', '#6f9cd0', '#ffc25e']);

export const newyearBg = () => bgMat(`void main(){ vec2 p=vec2((vUv.x-.5)*uAsp,vUv.y-.5); float t=uTime; vec3 c=mix(uB*1.1,uA,smoothstep(-.28,.42,p.y)); c+=uC*.10*exp(-abs(p.y+.18)*5.);
  for(int i=0;i<2;i++){ float f=float(i); vec2 g=(p+vec2(uYaw*.06,0.))*(19.+f*15.)+f*9.; vec2 id=floor(g); float l=length(fract(g)-(h22(id)*.8+.1)); float h=h21(id+2.); c+=vec3(.8,.9,1.)*smoothstep(.07,.0,l)*step(.80,h)*(.4+.4*sin(t*(1.+h*3.)+h*70.)); }
  vec3 fl=vec3(0.);
  for(int i=0;i<6;i++){ float f=float(i); float per=2.7+f*.43; float T=t/per+f*.37; float k=floor(T); float ph=fract(T)*per; vec2 ce=vec2((h11(k*3.7+f*5.1)-.5)*uAsp*1.02+uYaw*.10,.12+.30*h11(k*7.1+f*2.3)); float pick_=h11(k*1.9+f*8.3); vec3 col=pick_<.22?vec3(1.,.74,.25):pick_<.42?vec3(.25,.65,1.):pick_<.60?vec3(.30,1.,.50):pick_<.78?vec3(1.,.42,.14):vec3(.95,.95,1.);
    float rise=.62; if(ph<rise){ float u=ph/rise; vec2 s=vec2(ce.x+sin(u*3.)*.01,mix(-.34,ce.y,1.-(1.-u)*(1.-u))); vec2 d=p-s; float tr=smoothstep(.0035,.0,abs(d.x))*smoothstep(-.10,.0,d.y)*step(d.y,.0); fl+=vec3(1.,.75,.4)*(tr*.6+exp(-length(d)*140.)*1.3); }
    else { float a=ph-rise; float life=per-rise; float fd=pow(max(0.,1.-a/life),1.4); vec2 d=p-ce; d.y+=a*a*.030; float r=length(d); float R=(.135+.085*h11(k*4.4+f))*(1.-exp(-a*3.4)); float N=22.+floor(h11(k*6.1+f)*14.); float an=atan(d.y,d.x)/6.28318*N; float id=floor(an); float jr=.80+.20*h11(id*3.3+k+f); float ax=abs(fract(an)-.5)*6.28318/N*r; float spark=smoothstep(.0042,.0,ax)*smoothstep(R*jr*.30,R*jr,r)*smoothstep(R*jr+.004,R*jr-.004,r); float head=exp(-length(vec2(ax,r-R*jr))*190.)*1.5; float tw=a>life*.5?.5+.5*sin(t*38.+id*9.):1.; fl+=col*(spark*1.1+head)*fd*tw*step(r,R*1.3); if(pick_>.5){ float R2=R*.55; float an2=atan(d.y,d.x)/6.28318*13.+.5; float ax2=abs(fract(an2)-.5)*6.28318/13.*r; fl+=vec3(1.,.9,.6)*exp(-length(vec2(ax2,r-R2))*170.)*1.2*fd; } fl+=vec3(1.)*exp(-r*38.)*exp(-a*13.)*2.2; c+=col*exp(-r*3.8)*exp(-a*2.1)*.20; } }
  c+=fl;
  // skyline with lit windows and one tall clock tower
  vec2 tc=vec2(-.28*uAsp+sin(uYaw)*.05,.0);
  for(int i=0;i<3;i++){ float f=float(i); float x=p.x+uYaw*(.04+.06*f)+f*3.1; float bw=.082+.022*f; float id=floor(x/bw); float fx=fract(x/bw); float rn=h11(id*5.1+f*3.); float h=-.36+(.30-.07*f)*rn+.06-.03*f; float st=h11(id*2.7+f*9.); float top=h+(st>.72?.035*step(abs(fx-.5),.24):0.)+(st>.86?.06*step(abs(fx-.5),.022):0.); float m=step(p.y,top)*step(.025,fx); vec3 s=mix(uB*.42,uA*.62,f*.42); vec2 wc=vec2(fx*(7.+f),(p.y-h)*(54.-f*9.)); vec2 wi=floor(wc),wf=fract(wc)-.5; float on=step(.60+.08*f,h21(wi+vec2(id*13.,f*31.)))*step(abs(wf.x),.28)*step(abs(wf.y),.27)*step(p.y,h-.008); on*=step(.04,fract(h21(wi+id)*9.+t*.02)); vec3 wcx=mix(uD,vec3(.55,.80,1.),step(.78,h21(wi+id*3.))); s+=wcx*on*(.46-.10*f); s+=uC*exp(-max(0.,top-p.y)*70.)*.16; if(st>.86) s+=vec3(1.,.2,.08)*exp(-length(vec2((fx-.5)*bw,p.y-top+.002))*300.)*(.5+.5*sin(t*2.5+id)); c=mix(c,s,m*(.84+.07*f));
    if(i==0){ vec2 q=p-tc; float tb=step(abs(q.x),.044)*step(q.y,.085); float cp=step(abs(q.x),.054)*step(abs(q.y-.085),.010); float sp=step(abs(q.x),.044*(1.-(q.y-.095)/.105))*step(.095,q.y)*step(q.y,.20); vec3 tw=uB*.62+uD*.06*step(.3,abs(fract(q.y*34.)-.5)); c=mix(c,tw,max(tb,max(cp,sp))); vec2 w=q-vec2(0.,.038); float r=length(w); float wa=atan(w.x,w.y); vec3 face=uD*1.15; face=mix(face,uA,smoothstep(.10,.05,abs(fract(wa/6.28318*12.+.5)-.5))*step(.0255,r)); float ma=-.22+.0; vec2 md=vec2(sin(ma),cos(ma)); face=mix(face,uA,max(smoothstep(.0028,.0018,abs(w.x*md.y-w.y*md.x))*step(0.,dot(w,md))*step(dot(w,md),.027),smoothstep(.0034,.0022,abs(w.x+.0003))*step(0.,w.y)*step(w.y,.018))); c=mix(c,face,smoothstep(.0335,.0325,r)); c+=uD*exp(-r*17.)*.20; } }
  for(int i=0;i<2;i++){ vec2 g=p*(6.+float(i)*4.); g.x+=uYaw*.8+sin(t*.6+g.y*2.)*.25; g.y+=t*(.30+.12*float(i)); vec2 id=floor(g); vec2 d=fract(g)-(h22(id)*.6+.2); float an=t*2.+h21(id)*9.; d=mat2(cos(an),sin(an),-sin(an),cos(an))*d; d.y/=max(.15,abs(cos(t*3.+h21(id)*20.))); float k=h21(id+9.); vec3 cc=k<.33?vec3(1.,.75,.25):k<.66?vec3(.35,.70,1.):vec3(.9,.95,1.); c=mix(c,cc,step(abs(d.x),.045)*step(abs(d.y),.030)*step(.62,h21(id+3.))*.8); }
  gl_FragColor=vec4(c*(1.+uEnergy*.30),1.); }`, ['#030716', '#12265e', '#3d7be8', '#ffd27a']);

// ---------------------------------------------------------------- shared props
export const mat = (o) => new THREE.MeshStandardMaterial(o);
export const place = (g, x, y, z) => { g.translate(x, y, z); return g; };
export const merged = (parts, m) => { const q = new THREE.Mesh(mergeGeometries(parts), m); return q; };
/** Twinkling fairy lights: one instanced sphere per bulb, each on its own rhythm. */
export function bulbs(root, pts, colors, size = 0.05) {
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial(), pts.length), mx = new THREE.Matrix4(), c = new THREE.Color(), base = pts.map((_, i) => new THREE.Color(colors[i % colors.length])); m.frustumCulled = false; root.add(m);
  pts.forEach((p, i) => { m.setMatrixAt(i, mx.makeScale(size, size, size).setPosition(...p)); m.setColorAt(i, base[i]); });
  return (t, beat) => { for (let i = 0; i < pts.length; i++) m.setColorAt(i, c.copy(base[i]).multiplyScalar(0.55 + 0.5 * Math.sin(t * 2.6 + i * 2.1) ** 2 + beat * 0.5)); m.instanceColor.needsUpdate = true; };
}

export function buildEmber(root, time) {
  const r = rng(41), parts = [];
  root.add(new THREE.Mesh(island(3.9, 3.5, (c, k, n, ny) => { if (k < 0.08 + n * 0.04) c.set(n > 0.3 ? '#4a4148' : '#332c34'); else c.set(n > 0.45 ? '#ff6a18' : n > 0.34 ? '#b23a10' : n > 0 ? '#3a3038' : '#241e26'); }, 0.34), std({ roughness: 0.9, emissive: '#ff4a10', emissiveIntensity: 0.06 })));
  // basalt columns and obsidian shards
  for (let i = 0; i < 11; i++) { const a = (i / 11) * 6.283 + r() * 0.3, d = 3.15 + r() * 0.35; for (let j = 0; j < 6; j++) { const s = 0.13 + r() * 0.05, h = 0.2 + r() * (i % 3 ? 0.45 : 1.0), g = new THREE.CylinderGeometry(s, s * 1.04, h, 6); parts.push(tint(place(g, Math.cos(a) * d + (r() - 0.5) * 0.6, h / 2 - 0.1, Math.sin(a) * d + (r() - 0.5) * 0.6), (c, x, y, z, ny) => c.set(ny > 0.5 ? '#6b5f68' : '#3b343d'))); } }
  root.add(merged(parts, std({ roughness: 0.8, flatShading: true })));
  const sh = []; for (let i = 0; i < 16; i++) { const [x, z] = ringSpot(r, 2.95, 3.6), h = 0.3 + r() * 0.6, g = new THREE.ConeGeometry(0.06 + r() * 0.07, h, 5); g.rotateZ((r() - 0.5) * 0.7); sh.push(place(g, x, h * 0.4 - 0.05, z)); }
  root.add(merged(sh, mat({ color: '#1d1a2c', roughness: 0.12, metalness: 0.5, flatShading: true })));
  // lava: pools on top, falls over the edge
  const lava = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: { uT: time }, vertexShader: 'varying vec2 vU; varying vec3 vW; void main(){ vU=uv; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }', fragmentShader: `varying vec2 vU; varying vec3 vW; uniform float uT; uniform float uFall; ${NOISE} void main(){ vec2 q=uFall>.5?vec2(vU.x*2.2,vU.y*3.5+uT*.75):vW.xz*2.3+vec2(uT*.06,uT*.04); float n=fbm(q+fbm(q*1.3-uT*.08)*1.2); vec3 c=mix(vec3(.50,.05,.01),vec3(1.1,.30,.03),smoothstep(.30,.55,n)); c=mix(c,vec3(1.35,.82,.22),smoothstep(.58,.76,n)); float e=uFall>.5?min(vU.x,1.-vU.x)*2.+(vn(vec2(vU.y*9.+uT*.8,3.))-.5)*.35:1.-length(vU*2.-1.)+(vn(vW.xz*5.)-.5)*.3; float a=smoothstep(.04,.14,e)*(uFall>.5?smoothstep(0.,.35,vU.y):1.); c=mix(vec3(.22,.05,.03),c,smoothstep(.08,.34,e)); gl_FragColor=vec4(c,a); }` });
  const fallM = lava.clone(); lava.uniforms.uFall = { value: 0 }; fallM.uniforms.uFall = { value: 1 }; fallM.uniforms.uT = time;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.283 + 0.35, w = 0.5 + r() * 0.35, pool = new THREE.Mesh(new THREE.CircleGeometry(w, 28).rotateX(-Math.PI / 2), lava); pool.position.set(Math.cos(a) * 3.28, 0.012, Math.sin(a) * 3.28); pool.scale.set(1, 1, 1); root.add(pool);
    if (i % 2 === 0) { const g = new THREE.PlaneGeometry(w * 1.1, 1, 4, 18), p = g.attributes.position, L = 2.2 + r() * 1.2; for (let k = 0; k < p.count; k++) { const u = 0.5 - p.getY(k), d = 3.6 + 0.42 * Math.min(1, u * 5) + Math.sin(u * 5) * 0.06; const x = p.getX(k) * (1 - u * 0.35), y = 0.03 - u * u * L - u * 0.5; p.setXYZ(k, Math.cos(a) * d - Math.sin(a) * x, y, Math.sin(a) * d + Math.cos(a) * x); } g.computeVertexNormals(); root.add(new THREE.Mesh(g, fallM)); }
  }
  return (t, dt, ctx) => {
    if (Math.random() < dt * 12) { const a = Math.random() * 6.28, d = 2.8 + Math.random() * 2.2; ctx.fx.part({ x: Math.cos(a) * d, y: -0.2 + Math.random() * 0.6, z: Math.sin(a) * d, vy: 0.7 + Math.random(), type: P.glow, s: 0.08 + Math.random() * 0.12, life: 3, r: 1, gr: 0.45 + Math.random() * 0.3, b: 0.1, sway: 0.6, hold: 1, a: 0.95 }); }
    if (Math.random() < dt * 1.3) { const a = (Math.floor(Math.random() * 7) / 7) * 6.283 + 0.35; for (let i = 0; i < 9; i++) ctx.fx.part({ x: Math.cos(a) * 3.28, y: 0.05, z: Math.sin(a) * 3.28, vx: (Math.random() - 0.5) * 1.4, vy: 1.6 + Math.random() * 1.6, vz: (Math.random() - 0.5) * 1.4, g: 5, type: P.spark, s: 0.07, life: 0.9, r: 1, gr: 0.6, b: 0.15 }); }
  };
}

function cogGeo(R, teeth, depth, hole = 0.2, spokes = 5) {
  const s = new THREE.Shape(), N = teeth * 4; for (let i = 0; i <= N; i++) { const k = i % 4, a = ((i - 0.5) / N) * 6.2832, rr = k === 0 || k === 1 ? R : R * 0.87; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); }
  const h = new THREE.Path(); h.absarc(0, 0, R * hole * 0.5, 0, 6.2832, true); s.holes.push(h);
  if (spokes) for (let i = 0; i < spokes; i++) { const a = (i / spokes) * 6.2832, w = 3.1416 / spokes * 0.72, q = new THREE.Path(); q.absarc(0, 0, R * 0.7, a - w, a + w, false); q.absarc(0, 0, R * 0.34, a + w * 0.8, a - w * 0.8, true); q.closePath(); s.holes.push(q); }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: R * 0.018, bevelThickness: R * 0.018, bevelSegments: 2, curveSegments: 20 }); g.translate(0, 0, -depth / 2); return g;
}
export function buildClock(root) {
  const r = rng(53), brass = mat({ color: '#c98a35', roughness: 0.34, metalness: 0.55 }), copper = mat({ color: '#a8532a', roughness: 0.4, metalness: 0.5 }), steel = mat({ color: '#3f6f74', roughness: 0.45, metalness: 0.45 }), dark = mat({ color: '#1f3d44', roughness: 0.5, metalness: 0.4 });
  const add = (g, m, x = 0, y = 0, z = 0, to = root) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); to.add(q); return q; }, flat = (g) => g.rotateX(-Math.PI / 2), spin = [];
  add(new THREE.CylinderGeometry(2.95, 2.95, 0.2, 64), dark, 0, -0.14); add(new THREE.TorusGeometry(2.95, 0.06, 10, 80).rotateX(Math.PI / 2), brass, 0, -0.05);
  const big = add(flat(cogGeo(3.85, 36, 0.22, 0.2, 0)), brass, 0, -0.36); spin.push([big, -0.10]); const b2 = add(flat(cogGeo(3.0, 24, 0.3, 0.3, 6)), copper, 0, -0.78); spin.push([b2, 0.16]); const b3 = add(flat(cogGeo(2.0, 18, 0.34, 0.3, 5)), steel, 0, -1.25); spin.push([b3, -0.24]); add(new THREE.CylinderGeometry(0.28, 0.1, 2.6, 16), brass, 0, -2.2); const pend = new THREE.Group(); pend.position.y = -3.2; root.add(pend); add(new THREE.CylinderGeometry(0.045, 0.045, 1.4, 8), steel, 0, -0.7, 0, pend); add(new THREE.SphereGeometry(0.42, 24, 16).scale(1, 1, 0.4), brass, 0, -1.5, 0, pend);
  // rivets, standing cogs, lamps and steam pipes around the rim
  const riv = []; for (let i = 0; i < 48; i++) { const a = (i / 48) * 6.283; riv.push(place(new THREE.SphereGeometry(0.045, 8, 6), Math.cos(a) * 2.72, -0.03, Math.sin(a) * 2.72)); } root.add(merged(riv, brass));
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + 0.2, d = 3.3 + r() * 0.15, R = 0.3 + r() * 0.34, g = new THREE.Group(); g.position.set(Math.cos(a) * d, R * 0.72 - 0.1, Math.sin(a) * d); g.rotation.y = -a + Math.PI / 2 + (r() - 0.5) * 0.6; root.add(g); const c = add(cogGeo(R, 10 + Math.floor(R * 12), 0.1, 0.3, 4), [brass, copper, steel][i % 3], 0, 0, 0, g); spin.push([c, (i % 2 ? 1 : -1) * 0.35 / R, 'z']); add(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 10).rotateX(Math.PI / 2), dark, 0, 0, 0, g); }
  const vents = [], lamp = new THREE.MeshBasicMaterial({ color: '#ffd27a' }); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 + 0.62, x = Math.cos(a) * 3.35, z = Math.sin(a) * 3.35, h = 0.55 + r() * 0.5; add(new THREE.CylinderGeometry(0.08, 0.1, h, 14), copper, x, h / 2 - 0.1, z); add(new THREE.CylinderGeometry(0.125, 0.125, 0.07, 14), brass, x, h - 0.1, z); if (i % 2) vents.push([x, h, z]); else { add(new THREE.SphereGeometry(0.15, 18, 14), lamp, x, h + 0.07, z); } }
  return (t, dt, ctx) => {
    for (const [m, v, ax] of spin) { const st = t * v + 0.06 * v * Math.sin(t * 6.283); if (ax === 'z') m.rotation.z = st; else m.rotation.y = st; } pend.rotation.z = Math.sin(t * 2.2) * 0.32; lamp.color.set('#ffd27a').multiplyScalar(0.95 + ctx.beat * 0.5);
    if (Math.random() < dt * 5 && vents.length) { const [x, y, z] = vents[Math.floor(Math.random() * vents.length)]; ctx.fx.part({ x, y, z, vx: (Math.random() - 0.5) * 0.2, vy: 1, vz: (Math.random() - 0.5) * 0.2, type: P.smoke, s: 0.35, life: 1.8, r: 0.85, gr: 0.88, b: 0.85, grow: 1.6, drag: 0.8, a: 0.6 }); }
    if (Math.random() < dt * 3) { const a = Math.random() * 6.28, d = 3 + Math.random() * 2.5; ctx.fx.part({ x: Math.cos(a) * d, y: Math.random() * 4, z: Math.sin(a) * d, vy: 0.1, type: P.glow, s: 0.11, life: 3, r: 1, gr: 0.8, b: 0.4, sway: 0.4, hold: 1, a: 0.8 }); }
  };
}

export function buildXmas(root) {
  const r = rng(67), snow = [], green = [], misc = [], lights = [];
  root.add(new THREE.Mesh(island(3.9, 3.3, (c, k, n, ny) => { if (k < 0.16 + n * 0.07 || ny > 0.55) c.set(n > 0.2 ? '#9fb9dc' : '#86a4cf'); else c.set(n > 0.15 ? '#5b7390' : '#3f546f'); }), std({ roughness: 0.75 })));
  for (let i = 0; i < 14; i++) { const a = r() * 6.28, d = 2.4 + r() * 1.2, h = 0.4 + r() * 0.9, g = new THREE.ConeGeometry(0.06 + r() * 0.05, h, 7).rotateX(Math.PI); misc.push(tint(place(g, Math.cos(a) * d, -0.75 - h / 2, Math.sin(a) * d), (c) => c.set('#9fd4f2'))); }
  // pines with snow on every tier and a string of lights
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + r() * 0.25, d = 3.25 + r() * 0.3, x = Math.cos(a) * d, z = Math.sin(a) * d, s = 0.55 + r() * 0.5; misc.push(solid(place(new THREE.CylinderGeometry(0.06 * s, 0.08 * s, 0.3 * s, 8), x, 0.1 * s, z), '#5a3a22', 0.2)); for (let j = 0; j < 4; j++) { const R = (0.52 - j * 0.115) * s, H = 0.5 * s, y = (0.4 + j * 0.3) * s; green.push(solid(place(new THREE.ConeGeometry(R, H, 14), x, y, z), j % 2 ? '#1d7a4c' : '#176640', 0.35)); snow.push(place(new THREE.ConeGeometry(R * 0.74, H * 0.7, 14), x, y + H * 0.175, z)); for (let k = 0; k < 6 - j; k++) { const b = (k / (6 - j)) * 6.283 + j; lights.push([x + Math.cos(b) * R * 0.97, y - H * 0.42, z + Math.sin(b) * R * 0.97]); } } lights.push([x, 1.62 * s, z]); }
  // presents
  const PC = ['#d8281e', '#1f9a4c', '#2f7fe0', '#f0b02e']; for (let i = 0; i < 13; i++) { const [x, z] = ringSpot(r, 2.85, 3.55), s = 0.17 + r() * 0.17, ry = r() * 3, col = PC[i % 4], rib = i % 4 === 3 ? '#d8281e' : '#ffd35a'; const bx = (w, h, d, hex, y) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateY(ry); misc.push(solid(place(g, x, y, z), hex, 0.12)); }; bx(s, s * 0.85, s, col, s * 0.4); bx(s * 1.04, s * 0.87, s * 0.2, rib, s * 0.4); bx(s * 0.2, s * 0.87, s * 1.04, rib, s * 0.4); for (const q of [-1, 1]) { const t = new THREE.TorusGeometry(s * 0.15, s * 0.05, 6, 12); t.rotateY(ry); misc.push(solid(place(t, x + Math.cos(ry) * q * s * 0.15, s * 0.93, z - Math.sin(ry) * q * s * 0.15), rib, 0.1)); } }
  // candy canes
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + 0.5, x = Math.cos(a) * 3.0, z = Math.sin(a) * 3.0, h = 0.6, cu = new THREE.CatmullRomCurve3([V(0, -0.05, 0), V(0, h * 0.5, 0), V(0, h, 0), V(0.06, h + 0.13, 0), V(0.17, h + 0.15, 0), V(0.25, h + 0.04, 0)]), g = new THREE.TubeGeometry(cu, 60, 0.042, 10), uv = g.attributes.uv, n = uv.count, ids = []; for (let k = 0; k < n; k++) ids.push(uv.getX(k) * 9 + uv.getY(k)); g.rotateY(r() * 6); g.translate(x, 0, z); const ng = g.toNonIndexed(), src = g.index.array, col = new Float32Array(ng.attributes.position.count * 3), A = new THREE.Color('#d8281e'), B = new THREE.Color('#fbf6ee'); for (let k = 0; k < src.length; k += 3) { const m = (ids[src[k]] + ids[src[k + 1]] + ids[src[k + 2]]) / 3, c = ((m % 1) + 1) % 1 < 0.5 ? A : B; for (let q = 0; q < 3; q++) col.set([c.r, c.g, c.b], (k + q) * 3); } ng.deleteAttribute('uv'); ng.setAttribute('color', new THREE.BufferAttribute(col, 3)); misc.push(ng); }
  // a snowman
  { const x = 2.35, z = 2.45, sp = (R, y) => snow.push(place(new THREE.SphereGeometry(R, 22, 16), x, y, z)); sp(0.3, 0.2); sp(0.21, 0.6); sp(0.15, 0.89); const b = (g, hex) => misc.push(solid(g, hex, 0.1)); b(place(new THREE.CylinderGeometry(0.19, 0.19, 0.025, 18), x, 1.0, z), '#1c2536'); b(place(new THREE.CylinderGeometry(0.115, 0.125, 0.19, 18), x, 1.1, z), '#1c2536'); b(place(new THREE.CylinderGeometry(0.128, 0.13, 0.045, 18), x, 1.04, z), '#d8281e'); b(place(new THREE.TorusGeometry(0.155, 0.045, 8, 20).rotateX(Math.PI / 2), x, 0.77, z), '#d8281e'); const dx = 0.64, dz = 0.77; b(place(new THREE.ConeGeometry(0.03, 0.17, 8).rotateX(Math.PI / 2).rotateY(Math.atan2(dx, dz)), x + dx * 0.2, 0.89, z + dz * 0.2), '#ff8a2a'); for (const q of [-1, 1]) b(place(new THREE.SphereGeometry(0.019, 8, 6), x + dx * 0.135 + dz * q * 0.055, 0.935, z + dz * 0.135 - dx * q * 0.055), '#10161f'); for (const y of [0.52, 0.62]) b(place(new THREE.SphereGeometry(0.022, 8, 6), x + dx * 0.205, y, z + dz * 0.205), '#10161f'); }
  for (let i = 0; i < 12; i++) { const [x, z] = ringSpot(r, 2.9, 3.6), s = 0.16 + r() * 0.2; snow.push(place(new THREE.SphereGeometry(s, 16, 10).scale(1.3, 0.55, 1.1), x, 0.0, z)); }
  snow.forEach((g) => g.deleteAttribute('uv'));
  root.add(merged(snow, mat({ color: '#b4c9e6', roughness: 0.75 })), merged(green, std({ roughness: 0.8 })), merged(misc, std({ roughness: 0.42 })));
  const tw = bulbs(root, lights, ['#ffcf4a', '#ff4a2a', '#4ab4ff', '#4ff08a'], 0.042);
  return (t, dt, ctx) => {
    tw(t, ctx.beat);
    if (Math.random() < dt * 16) ctx.fx.part({ x: (Math.random() - 0.5) * 12, y: 7.5, z: (Math.random() - 0.5) * 11, vx: 0.15, vy: -0.75 - Math.random() * 0.4, type: P.glow, s: 0.09 + Math.random() * 0.09, life: 10, r: 0.8, gr: 0.9, b: 1, sway: 0.5, hold: 1, a: 0.75 });
  };
}

export function buildNewYear(root) {
  const r = rng(71), navy = mat({ color: '#16255a', roughness: 0.25, metalness: 0.3 }), deep = mat({ color: '#0c1638', roughness: 0.35, metalness: 0.3 }), gold = mat({ color: '#e0a83c', roughness: 0.28, metalness: 0.6 }), glow = new THREE.MeshBasicMaterial({ color: '#ffca5a' });
  const add = (g, m, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); root.add(q); return q; };
  add(new THREE.CylinderGeometry(3.85, 3.85, 0.3, 72), navy, 0, -0.2); add(new THREE.TorusGeometry(3.85, 0.05, 10, 110).rotateX(Math.PI / 2), glow, 0, -0.06); add(new THREE.CylinderGeometry(3.45, 3.2, 0.5, 72), deep, 0, -0.6); add(new THREE.TorusGeometry(3.42, 0.04, 8, 110).rotateX(Math.PI / 2), gold, 0, -0.4); add(new THREE.CylinderGeometry(2.6, 1.5, 0.9, 72), navy, 0, -1.25); add(new THREE.TorusGeometry(2.58, 0.035, 8, 90).rotateX(Math.PI / 2), glow, 0, -0.84);
  // the stage is a clock face: twelve hour marks
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, b = add(new RoundedBoxGeometry(i % 3 ? 0.09 : 0.15, 0.05, i % 3 ? 0.32 : 0.5, 2, 0.02), glow, Math.sin(a) * 3.3, -0.03, Math.cos(a) * 3.3); b.rotation.y = a; }
  // festoon poles with strings of lamps
  const pts = [], poles = [], N = 6, top = 1.75; for (let i = 0; i < N; i++) { const a = (i / N) * 6.283 + 0.52; poles.push([Math.cos(a) * 3.62, Math.sin(a) * 3.62]); add(new THREE.CylinderGeometry(0.035, 0.05, top + 0.1, 10), gold, poles[i][0], top / 2 - 0.05, poles[i][1]); add(new THREE.SphereGeometry(0.085, 14, 10), glow, poles[i][0], top + 0.05, poles[i][1]); }
  const wire = []; for (let i = 0; i < N; i++) { const A = poles[i], B = poles[(i + 1) % N], at = (u) => [A[0] + (B[0] - A[0]) * u, top - Math.sin(u * Math.PI) * 0.5, A[1] + (B[1] - A[1]) * u]; wire.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.2, 0.4, 0.6, 0.8, 1].map((u) => V(...at(u)))), 20, 0.008, 4)); for (let k = 1; k < 10; k++) { const q = at(k / 10); pts.push([q[0], q[1] - 0.05, q[2]]); } } root.add(merged(wire, deep));
  const tw = bulbs(root, pts, ['#ffd98a', '#ffd98a', '#8fd0ff'], 0.052);
  // balloons in bunches, gently pulling on their strings
  const bg = new THREE.SphereGeometry(0.25, 24, 18); { const p = bg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 0) { const k = 1 + y * 0.55; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, y * 1.22); } } bg.computeVertexNormals(); }
  const bm = ['#f0b23a', '#2f7ff0', '#e6ecf6', '#1fb6c4'].map((c) => mat({ color: c, roughness: 0.16, metalness: 0.25 })), bal = []; for (let i = 0; i < 15; i++) { const a = Math.floor(i / 3) / 5 * 6.283 + 0.1 + (i % 3 - 1) * 0.12, m = add(bg, bm[i % 4]), s = add(new THREE.CylinderGeometry(0.005, 0.005, 1, 4), gold); bal.push({ m, s, a, y: 1.15 + (i % 3) * 0.34 + r() * 0.2, d: 3.35 + (i % 2) * 0.22, p: r() * 9 }); }
  // mortar tubes
  for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 + 0.75; for (let j = -1; j <= 1; j++) { const t = add(new THREE.CylinderGeometry(0.07, 0.08, 0.42, 12), j ? navy : gold, Math.cos(a + j * 0.055) * 3.42, 0.14, Math.sin(a + j * 0.055) * 3.42); t.rotation.z = -j * 0.1; } }
  const cols = ['#ffc23a', '#4db8ff', '#5af08a', '#ffffff', '#ff8a3a'].map((c) => new THREE.Color(c)); let next = 1.5;
  return (t, dt, ctx) => {
    tw(t, ctx.beat); glow.color.set('#ffca5a').multiplyScalar(0.85 + ctx.beat * 0.5);
    for (const b of bal) { const sx = Math.sin(t * 0.8 + b.p) * 0.09, sz = Math.cos(t * 0.7 + b.p) * 0.09, x = Math.cos(b.a) * b.d + sx, z = Math.sin(b.a) * b.d + sz, y = b.y + Math.sin(t * 1.1 + b.p) * 0.05; b.m.position.set(x, y, z); b.m.rotation.set(sz, 0, -sx); b.s.position.set(x - sx / 2, (y - 0.3) / 2, z - sz / 2); b.s.scale.y = Math.max(0.1, y - 0.3); }
    if ((next -= dt) < 0) { next = 1.6 + Math.random() * 2.4; const a = Math.random() * 6.28, x = Math.cos(a) * 5.6, z = Math.sin(a) * 5.6, y = 3 + Math.random() * 2.5, c = cols[Math.floor(Math.random() * 5)]; ctx.fx.burst(x, y, z, c, { n: 46, speed: 4.6, size: 0.12, g: 2.2, life: 1.3, up: 0.6 }); ctx.fx.burst(x, y, z, cols[3], { n: 10, speed: 2.2, type: P.star, size: 0.24, g: 1.5, life: 1 }); }
    if (Math.random() < dt * 4) { const k = Math.floor(Math.random() * 5), c = cols[k]; ctx.fx.part({ x: (Math.random() - 0.5) * 11, y: 7, z: (Math.random() - 0.5) * 9, vx: 0.2, vy: -0.8, type: P.leaf, s: 0.13, life: 9, r: c.r, gr: c.g, b: c.b, vr: 3, sway: 0.6, hold: 1 }); }
  };
}
