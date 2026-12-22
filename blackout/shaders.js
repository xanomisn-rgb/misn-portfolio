/* One fragment program per light source. Screen space `s` runs 0..1 with y down; `q` is the same in units of screen height. */
{
const VERT = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;

const COMMON = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uT, uIn, uAsp;
uniform vec2 uP, uPq, uV;          // pointer: screen, previous, velocity
uniform vec4 uR;                   // plate rectangle on screen
uniform vec4 uK, uK2;              // per-scene state
uniform sampler2D uTex, uDep, uMem, uType;
out vec4 o;
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,r=0.; for(int i=0;i<4;i++){ r+=a*ns(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.1; a*=.5; } return r; }
float S(float a,float b,float x){ return smoothstep(a,b,x); }
vec2 scr(){ return vec2(gl_FragCoord.x, uRes.y-gl_FragCoord.y)/uRes; }
vec2 ty(vec2 s){ return texture(uType,s).rg; }   // x: the name, y: the sentence
vec2 Q(vec2 s){ return vec2(s.x*uAsp, s.y); }
vec2 plate(vec2 s){ return (s-uR.xy)/uR.zw; }
vec2 onScreen(vec2 u){ return uR.xy+u*uR.zw; }
float edge(vec2 u,float l,float t,float r,float b){ return S(0.,l,u.x)*S(0.,t,u.y)*S(0.,r,1.-u.x)*S(0.,b,1.-u.y); }
float inside(vec2 u){ return step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.); }
vec2 para(vec2 u,vec2 amt){ vec2 off=(uP-.5)*amt; float d=texture(uDep,u).r; d=texture(uDep,u+off*(d-.4)).r; return u+off*(d-.4); }
`;

const F = {};

/* ---------- Blackout: carbon arc ---------- */
F.crew = COMMON + `
float ray(vec2 q,vec2 a,vec2 d,float w,float spread,out float along){
  vec2 r=q-a; along=dot(r,d); float c=abs(r.x*d.y-r.y*d.x), k=w+max(along,0.)*spread;
  return step(0.,along)*S(k*1.25,k*.45,c);
}
float seg(vec2 p,vec2 a,vec2 b,float r){ vec2 h=b-a; float t=clamp(dot(p-a,h)/dot(h,h),0.,1.); return length(p-a-h*t)-r; }
void main(){
  vec2 s=scr(), q=Q(s), u=para(plate(s),vec2(.016,.006));
  float on=S(.12,.5,uIn), flick=on*(1.-.55*S(.62,.2,uIn)*step(.45,ns(vec2(uT*17.,1.))));
  float lum=texture(uTex,u).r, dep=texture(uDep,u).r, m=edge(u,.16,.02,.12,.0)*inside(u);
  vec2 mouth=Q(onScreen(vec2(.592,.482)));
  float al; float b=ray(q,mouth,uK.xy,.082*uR.w,.012,al);
  float dust=fbm(vec2(dot(q-mouth,uK.xy)*2.2-uT*.10, dot(q-mouth,vec2(-uK.y,uK.x))*9.+uT*.03));
  float cut=S(.18,.55,b); b*=exp(-al*.42)*(.62+.72*dust);
  float occ=S(.34,.6,dep)*m*S(.70,.66,u.y);
  // sister beams over the horizon
  float a2,a3,far=0.; vec2 tgt=Q(uP);
  vec2 o1=vec2(-.10*uAsp,1.12), o2=vec2(.24*uAsp,1.16);
  vec2 t1=Q(uK2.xy), t2=Q(uK2.zw);
  far+=ray(q,o1,normalize(t1-o1),.006,.020,a2)*exp(-a2*.9);
  far+=ray(q,o2,normalize(t2-o2),.006,.020,a3)*exp(-a3*1.1)*.8;
  far*=S(.3,1.,uIn)*S(1.02,.55,s.y);
  // cloud base catching the light
  float cl=fbm(q*2.3+vec2(uT*.018,0.)); cl=S(.34,.8,cl);
  float pool=exp(-dot((q-tgt)*vec2(1.,1.7),(q-tgt)*vec2(1.,1.7))*13.);
  vec3 arc=vec3(.80,.90,1.);
  float st=step(.9972,h1(floor(q*330.)))*h1(floor(q*330.)+3.)*S(.7,.1,s.y)*(.6+.4*sin(uT*1.3+q.x*90.));
  vec3 c=vec3(.010,.014,.022)*(1.15-s.y*.5)+st*.42*(1.-b);
  c+=arc*cl*(.022+pool*.52*flick);
  c+=arc*far*.20*(.6+.8*dust);
  c+=arc*b*flick*1.02*(1.-occ);
  vec2 T=ty(s); float w=max(T.x,T.y)*(1.-occ); c=mix(c,c*.035,w*cut*flick); c+=arc*w*(1.-cut)*(.105+.14*pool+far*.5+T.y*.30*S(.3,.9,uIn));
  // a bomber that exists only inside the light
  vec2 pl=vec2(uAsp*(.92-fract(uT*.011+.27)*1.0), .19+.05*sin(uT*.07)); vec2 k=(q-pl)*1.05;
  float ac=min(seg(k,vec2(-.021,.001),vec2(.022,0.),.0018),seg(k,vec2(.001,-.027),vec2(.001,.027),.0017));
  ac=min(ac,seg(k,vec2(.020,-.008),vec2(.020,.008),.0012));
  c+=S(.0016,0.,ac)*(b*flick+far)*vec3(1.7,1.6,1.4);
  // the crew, lit by their own lamp
  float dl=length((u-vec2(.58,.52))*vec2(1.,uR.w/(uR.z*uAsp)));
  float spill=.24+flick*(.36+1.05*exp(-dl*dl*7.));
  vec3 ph=lum*lum*(1.8-lum*.8)*spill*vec3(.95,.985,1.04);
  c=mix(c,ph+c*(1.-S(.03,.3,dep)),m*max(S(.02,.2,dep),S(.06,.2,lum)));
  float gl=length(q-mouth); c+=arc*flick*.10*exp(-gl*5.);
  o=vec4(c,1.);
}`;

/* ---------- Phosphor: Chain Home A-scope, echoes hang below the line ---------- */
F.radar = COMMON + `
uniform vec4 uE[8];
float trace(float x){
  float y=0.; for(int i=0;i<8;i++){ float d=(x-uE[i].x)/uE[i].z; y+=uE[i].y*exp(-d*d)*(.80+.20*sin(uT*uE[i].w+float(i))); }
  float g=(ns(vec2(x*230.,uT*13.))-.5)*.011+(ns(vec2(x*620.,uT*19.))-.5)*.007;
  y+=exp(-x*13.)*.10*(.7+.6*ns(vec2(x*150.,uT*9.)));
  return y+abs(g);
}
void main(){
  vec2 s=scr(), u=para(plate(s),vec2(.018,.010));
  float lum=texture(uTex,u).r, dep=texture(uDep,u).r, m=edge(u,.30,.16,.02,.03)*inside(u);
  float run=S(.05,.62,uIn), warm=S(.3,1.,uIn);
  vec3 ph=vec3(.36,1.,.80);
  float e=0.; for(int i=0;i<8;i++) e+=uE[i].y; e=min(e*1.5,1.2);
  vec2 dv=(u-vec2(.375,.50))*vec2(uR.z*uAsp/uR.w,1.); float d=length(dv);
  float key=exp(-d*d*2.3)*(.42+.95*e);
  float face=exp(-dot(u-vec2(.60,.24),u-vec2(.60,.24))*34.)*(.4+1.3*e);
  float g=lum*sqrt(lum);
  vec3 c=vec3(.004,.010,.011);
  c+=m*(ph*g*(key*1.38+face*.80)+vec3(1.,.80,.62)*g*.085)*warm;
  // the tube itself
  float tube=exp(-dot(dv*mat2(.80,-.6,.6,.80)*vec2(1.5,.95),dv*mat2(.80,-.6,.6,.80)*vec2(1.5,.95))*42.);
  c+=ph*tube*(.10+.55*e)*warm*m;
  // the trace crosses the room and passes behind her
  float yb=uK.x, px=1./uRes.x, y0=trace(s.x), y1=trace(s.x+px*2.);
  float sl=(y1-y0)*uRes.y/2., dy=abs(s.y-yb-y0)*uRes.y/sqrt(1.+sl*sl);
  float vis=S(run*1.04,run*1.04-.03,s.x)*(1.-m*S(.70,.86,dep));
  float core=exp(-dy*dy*.22)*1.55+exp(-dy*.13)*.26;
  float fill=step(yb,s.y)*S(yb+y0,yb,s.y)*.07;
  c+=ph*(core+fill)*vis;
  c+=ph*.055*exp(-abs(s.y-yb)*9.)*run;
  vec2 T=ty(s); float hid=1.-m*S(.70,.86,dep)*(uAsp<.85?.55:1.), col=exp(-pow((s.x-uP.x)*uAsp,2.)*7.), nr=exp(-dot(Q(s)-Q(uP),Q(s)-Q(uP))*5.);
  float st=.72+.28*sin(s.y*uRes.y*.9-uT*5.);
  c*=1.-.72*S(.74,.86,s.y)*S(.72,.34,s.x)*warm; c*=1.-.62*T.x*hid*warm; c=mix(c,mix(ph*1.15+vec3(.10,0.,.02),vec3(0.,.10,.085),S(.30,.62,c.g)),T.x*hid*warm*(.46+.60*col)*st); c=mix(c,vec3(.80,1.,.94),T.y*warm*clamp(.50+.7*nr+.3*col,0.,1.));
  c*=.96+.04*sin(gl_FragCoord.y*1.6);
  o=vec4(c,1.);
}`;

/* ---------- Tracer: a long exposure, written by the pointer ---------- */
F.berlin = COMMON + `
void main(){
  vec2 s=scr(), u=plate(s);
  float an=.035*sin(uT*.11)+(uP.x-.5)*.03; vec2 c0=u-.5; u=.5+mat2(cos(an),-sin(an),sin(an),cos(an))*c0*.955+(uP-.5)*.012;
  vec4 mem=texture(uMem,vec2(s.x,1.-s.y));
  vec2 du=(vec2(ns(s*4.+uT*.2),ns(s*4.-uT*.2))-.5)*.0012; float lum=texture(uTex,u+du).r;
  float ex=S(.08,1.,uIn);
  // brightest lines burn in first, the streets last
  float hi=S(1.-ex*.78,1.04-ex*.35,lum)*lum, street=pow(lum,2.1)*1.25*mix(1.,.26,S(.50,.92,lum));
  float near=exp(-dot((s-uP)*vec2(uAsp,1.),(s-uP)*vec2(uAsp,1.))*9.);
  float m=1.;
  float w=mem.r, halo=mem.g;
  float g=street*(.13+.34*near+.46*halo)*ex+hi*hi*(.10+.36*near+.15*halo);
  vec3 col=vec3(1.,.955,.90);
  vec3 c=vec3(.010,.010,.013)+mix(vec3(.80,.90,1.),vec3(1.,.90,.74),S(.35,.8,lum))*g*1.15;
  c+=vec3(.86,.93,1.)*(w*.95+halo*.08);
  vec2 T=ty(s); float rv=clamp(.20+halo*1.7+near*.60,0.,1.)*ex; c=mix(c,vec3(1.,.985,.96)*(1.02-S(.30,.75,max(c.r,c.g))),max(T.x*rv,T.y*clamp(rv*1.25+.62*ex,0.,1.)));
  o=vec4(c,1.);
}`;
/* exposure memory: r = the burned line, g = its wide halo */
F.trail = COMMON + `
float sg(vec2 p,vec2 a,vec2 b){ vec2 h=b-a; float t=clamp(dot(p-a,h)/max(dot(h,h),1e-7),0.,1.); return length(p-a-h*t); }
void main(){
  vec2 s=scr(); vec4 prev=texture(uMem,gl_FragCoord.xy/uRes);
  float sp=length(uV); float d=sg(Q(s),Q(uPq),Q(uP));
  float w=mix(.021,.0032,S(.04,1.3,sp));
  float L=exp(-d*d/(w*w))*uK.x*mix(.30,.95,S(.0,.35,sp)), G=exp(-d*d/(w*w*50.+.003))*uK.x*.20;
  o=vec4(min(prev.r*uK.y+L,1.5),min(prev.g*uK.z+G,1.),0.,1.);
}`;

/* ---------- Ember: the city lit from behind by itself ---------- */
F.stal = COMMON + `
void main(){
  vec2 s=scr(), q=Q(s), u=para(plate(s),vec2(.020,.004));
  float lum=texture(uTex,u).r, dep=texture(uDep,u).r;
  float sky=1.-S(.08,.24,dep), catchF=S(.05,.9,uIn);
  float hz=u.y-.655, x=u.x*uR.z*uAsp;
  float px=exp(-pow((s.x-uP.x)*uAsp*1.25,2.)*2.2);
  float beds=.42*exp(-pow((u.x-.30)*5.2,2.))+.62*exp(-pow((u.x-.66)*4.0,2.))+.34*exp(-pow((u.x-.93)*7.,2.));
  float heat=(beds*(.8+.2*ns(vec2(uT*1.7,2.)))+px*.62)*catchF;
  float rise=max(-hz,0.);
  vec2 fq=vec2(x*3.1,rise*4.6+uT*.42);
  float w=fbm(fq+vec2(0.,uT*.12)+fbm(fq*1.7+uT*.1)*.9);
  float flame=S(.34,.95,w+heat*.42-rise*2.5)*exp(-rise*5.2)*heat;
  float smoke=fbm(vec2(x*1.5-uT*.035,rise*2.2+uT*.055)+fbm(vec2(x*2.6,rise*3.-uT*.04))*.8);
  float under=exp(-rise*3.1)*heat;
  vec3 em=vec3(1.,.36,.095), hot=vec3(1.,.68,.30);
  vec3 c=vec3(.017,.017,.021)*(1.-rise*.5);
  vec3 sk=vec3(.030,.030,.036)*lum*S(1.,.2,rise);
  sk+=em*under*S(.22,.85,smoke)*.86+em*under*under*.30+mix(em,hot,flame)*flame*1.25;
  vec2 T=ty(s); float brk=fbm(q*7.)+.35*ns(q*31.), Lm=T.x*S(.20,.34,brk+.42-S(.10,.0,s.y)*.4)*S(0.,.35,uIn), lampn=exp(-dot(q-Q(uP),q-Q(uP))*5.5);
  float rim=clamp(T.x-texture(uType,s+vec2(0.,.004)).r,0.,1.)+clamp(T.x-texture(uType,s+vec2(sign(uP.x-s.x)*.003,0.)).r,0.,1.);
  vec3 wal=vec3(.062,.046,.042)+em*under*.10+(mix(em,hot,.55)*(.20+.55*brk))*lampn*.62*catchF+hot*rim*(.12+lampn*.9+under*.6);
  sk=mix(sk,wal,Lm);
  float grd=S(.655,.80,u.y), d2=exp(-max(hz,0.)*4.6);
  vec3 land=lum*vec3(.150,.165,.205)*(.75+.35*grd);
  land+=lum*lum*em*heat*d2*1.05*S(.64,.70,u.y);
  land+=lum*em*heat*.10*(1.-grd);
  vec3 ph=mix(land,sk,sky);
  ph=mix(ph,hot*1.1,T.y*catchF*clamp(.52+lampn*1.2,0.,1.));
  float m=S(0.,.30,u.y)*S(1.0,.93,u.y)*step(u.y,1.);
  float side=S(0.,.05,u.x)*S(1.,.95,u.x);
  c=mix(c,ph,max(m*side,Lm));
  o=vec4(c,1.);
}`;

/* ---------- Signal: an Aldis lamp, keyed by hand ---------- */
F.wren = COMMON + `
void main(){
  vec2 s=scr(), q=Q(s), u=para(plate(s),vec2(.020,.010));
  float lum=texture(uTex,u).r, dep=texture(uDep,u).r;
  float m=edge(u,.10,.03,.06,.02)*inside(u), up=S(0.,.7,uIn), L=uK.x*up;
  float subj=S(.2,.42,dep);
  vec2 lens=vec2(.166,.368), ls=Q(onScreen(lens-(uP-.5)*vec2(.020,.010)*.5)), r=q-ls; float d=length(r);
  float hp=uR.w;
  vec2 le=(u-lens)/vec2(.066,.0885); le=mat2(.94,-.34,.34,.94)*le; float disc=length(le);
  float ld=length((u-vec2(.23,.40))*vec2(uR.z*uAsp/uR.w,1.));
  vec3 lamp=vec3(1.,.93,.80), night=vec3(.40,.56,.80);
  float g=lum*lum;
  vec3 c=vec3(.007,.011,.018);
  c+=m*night*g*mix(.070,.62,subj)*up*(1.-L*.6);
  c+=m*lamp*g*L*mix(.16*exp(-ld*3.),1.65*exp(-ld*ld*8.5)+.13,subj);
  // glass
  float gl=S(1.02,.90,disc); c=mix(c,c*.5+lamp*(.05+L*(1.1+1.9*exp(-disc*disc*3.5))),gl*m);
  // air
  float an=atan(r.y,r.x), rays=.55+.45*ns(vec2(an*7.,uT*.25))+.35*ns(vec2(an*23.+4.,uT*.4));
  float fog=.65+.7*fbm(q*2.2+vec2(-uT*.05,uT*.02));
  float front=mix(1.,.34,S(-.02,.22,r.x));
  c+=lamp*L*front*rays*fog*(.030/(d*d*3.2+.045)+.085*exp(-d*1.6));
  c+=lamp*L*.42*exp(-abs(r.y)*130./hp)*exp(-abs(r.x)*1.8);
  vec2 T=ty(s); float hid=1.-subj*m; c+=lamp*T.x*hid*(L*(.95+.25*rays)*exp(-d*.55)+.16*up)+mix(night,lamp,L)*T.y*(uAsp<.85?1.:hid)*up*(.62+L*.45);
  float ring=exp(-pow((d-.36*hp)*26.,2.)); c+=vec3(.62,.72,1.)*ring*L*.030;
  o=vec4(c,1.);
}`;

/* ---------- Dawn: the gap in the cloud ---------- */
F.omaha = COMMON + `
void main(){
  vec2 s=scr(), u0=plate(s);
  float bob=sin(uT*.52)*.0075+sin(uT*.31+1.)*.005, roll=sin(uT*.37)*.006;
  float d0=texture(uDep,u0).r; vec2 u=para(u0,vec2(.036,.012));
  float fr=1.-S(.05,.75,d0); u.y+=(bob+roll*(u0.x-.5)*2.)*fr;
  float lum=texture(uTex,u).r, dep=texture(uDep,u).r;
  float day=uK.x, open=S(0.,1.,uIn);
  vec2 sun=vec2(mix(.18,.82,uP.x),.205);
  // shafts: march toward the gap and gather what the cloud lets through
  float sh=0., w=1.; vec2 st=(sun-u)*(1./16.), p=u+st*h1(gl_FragCoord.xy+fract(uT)*61.);
  for(int i=0;i<16;i++){ p+=st; float l=texture(uTex,clamp(p,0.,1.)).r; sh+=(S(.40,.95,l)*S(.40,.33,p.y)*S(.09,.15,p.y)*.8+texture(uType,onScreen(p)).r*1.15)*w; w*=.955; }
  sh/=10.;
  float airy=1.-S(.18,.55,dep);
  float gap=S(.30,.95,lum)*S(.44,.30,u.y)*exp(-pow((u.x-sun.x)*2.3,2.));
  vec3 night=vec3(.115,.160,.245), silver=vec3(.92,.93,.94), gold=vec3(1.,.83,.62);
  vec3 grade=mix(night,silver,day);
  float g=pow(lum,mix(1.25,1.02,day));
  vec3 c=g*grade*(.42+.40*day)*mix(1.,.80,airy);
  c+=gold*gap*(.10+.42*day);
  c+=gold*sh*(.10+.34*day)*mix(.22,1.,airy)*S(.03,.20,u.y);
  vec2 T=ty(s); float nr=exp(-dot(Q(s)-Q(uP),Q(s)-Q(uP))*3.4);
  c+=gold*T.x*airy*(.14+.70*day)*(.40+1.1*nr)*(.75+.5*fbm(u*vec2(9.,20.)+uT*.03));
  // water
  float sea=S(.425,.45,u.y)*S(.62,.56,u.y)*airy;
  float gli=S(.72,.98,ns(vec2(u.x*250.,u.y*620.+uT*1.4))*.6+ns(vec2(u.x*130.-uT*.7,u.y*300.))*.5);
  c+=gold*sea*gli*lum*exp(-pow((u.x-sun.x)*2.6,2.))*(.15+1.5*day);
  // smoke lying on the beach
  float mist=fbm(vec2(u.x*5.-uT*.03,u.y*15.+uT*.01)); c+=grade*S(.36,.85,mist)*S(.24,.36,u.y)*S(.50,.40,u.y)*airy*.20;
  // wet steel
  c+=gold*S(.45,.9,lum)*S(.4,.6,dep)*day*.10;
  c=mix(c,vec3(.93,.92,.88),T.y*clamp(.46+nr*.9+day*.25,0.,1.)*.95);
  c*=open; o=vec4(c,1.);
}`;

/* ---------- Flash: everything whitens except the shadow ---------- */
F.valve = COMMON + `
void main(){
  vec2 s=scr(), q=Q(s);
  float mem=texture(uMem,vec2(s.x,1.-s.y)).r;
  vec2 hz=(vec2(ns(q*9.+vec2(0.,uT*.9)),ns(q*9.+vec2(5.,uT*.8)))-.5)*.0035;
  vec2 u=plate(s)+hz*(1.-mem*.7)+(uP-.5)*.006;
  float lum=texture(uTex,u).r, shadow=texture(uDep,u).r;
  float m=edge(u,.14,.12,.12,.16)*inside(u);
  float cool=S(.25,1.,uIn);
  float ink=pow(1.-lum,1.12);
  float seen=clamp(mem*1.15+.17*cool,0.,1.);
  float a=ink*m*seen*.97;
  float keep=S(.12,.75,shadow)*S(.18,.55,1.-lum)*.92*cool; a=max(a,keep);
  vec2 T=ty(s), ld=vec2(uP.x,uP.y*.30)-s; float ll=length(Q(ld)), sd=0., jt=h1(gl_FragCoord.xy); vec2 ray=ld/max(ll,.02)*min(ll,.42);
  // the light always stands above the word: tops dissolve into the paper, sharp at the letter and softer as the shadow falls
  for(int i=0;i<34;i++){ float k=(float(i)+.3+.7*jt)/34., d2=.007+.993*k*k; sd=max(sd,textureLod(uType,s+ray*d2,log2(max(1.,.8*float(i)))).r*(1.-d2)); }
  a*=1.-.80*T.x*cool; float thr=sd*(1.-T.x)*cool; a=max(a,thr*.80); a=max(a,T.y*cool*clamp(.50+seen,0.,.95));
  vec3 white=vec3(1.,.996,.985);
  float hot=exp(-dot(q-vec2(-.05,-.1),q-vec2(-.05,-.1))*.55);
  vec3 paper=white*mix(1.6,.955+.045*hot,cool);
  float pass=S(.0,1.,seen)*.055*(1.-m*.5); paper*=1.-pass;
  o=vec4(paper*(1.-a)+vec3(.030,.028,.032)*a,1.);
}`;
F.burn = COMMON + `
void main(){
  vec2 s=scr(); float prev=texture(uMem,gl_FragCoord.xy/uRes).r;
  vec2 d=Q(s)-Q(uP); float n=ns(Q(s)*7.+uT*.15)*.05;
  float hit=S(.27,.03,length(d)+n)*uK.x;
  o=vec4(min(prev*uK.y+hit,1.),0.,0.,1.);
}`;

/* ---------- Vigil ground ---------- */
F.vigil = COMMON + `
void main(){
  vec2 s=scr(), q=Q(s); float hz=uK.x, d=s.y-hz;
  float glow=exp(-abs(d)*(d<0.?5.5:3.4));
  float mist=fbm(vec2(q.x*1.7-uT*.02,s.y*4.+uT*.012));
  vec3 c=vec3(.010,.013,.022)+vec3(.30,.155,.075)*glow*(.18+.42*mist)*S(.2,1.,uIn);
  float st=step(.9978,h1(floor(q*300.)))*S(hz,0.,s.y); c+=st*vec3(.26,.30,.38)*h1(floor(q*300.)+1.);
  vec2 T=ty(s); float nr=exp(-dot(Q(s)-Q(uP),Q(s)-Q(uP))*2.6); c+=vec3(1.,.86,.70)*T.y*uK.y*clamp(.72+nr*.5,0.,1.);
  o=vec4(c,1.);
}`;

/* ---------- Particles ---------- */
const EMBER_V = `#version 300 es
layout(location=0) in vec4 a; uniform vec2 uRes; uniform float uPx; out float v; out float k;
void main(){ gl_Position=vec4(a.x/(uRes.x/uRes.y)*2.-1.,1.-a.y*2.,0.,1.); v=a.w; k=a.z; gl_PointSize=max(1.5,abs(a.z)*uRes.y*uPx); }`;
const EMBER_F = `#version 300 es
precision highp float; in float v; in float k; out vec4 o;
void main(){ float d=length(gl_PointCoord-.5)*2.; float g=exp(-d*d*5.)*(1.-smoothstep(.8,1.,d));
  o=k>0. ? vec4(mix(vec3(1.,.25,.05),vec3(1.,.74,.38),v)*g*v*1.9,1.) : vec4(vec3(.42,.45,.52)*g*v*.42,1.); }`;

/* seven thousand lights in ranks; the quadratic permutation of 0..6999 picks exactly six hundred */
const VIGIL_V = `#version 300 es
layout(location=0) in vec2 aW; uniform vec2 uRes, uP; uniform float uT, uIn, uAsp, uHz, uCols, uMir, uWord; out vec3 c; out float f;
float h(float n){ return fract(sin(n*91.345)*47453.5453); }
void main(){
  float id=float(gl_VertexID), i=mod(id,uCols), j=floor(id/uCols), rows=7000./uCols;
  bool w=((gl_VertexID*2741+910*((gl_VertexID*gl_VertexID)%100))%7000)<600;
  float zN=10., sp=2.*.95*uAsp*zN/(1.4*(uCols-1.));
  float x=(i-(uCols-1.)*.5)*sp+(h(id)-.5)*sp*.16, z=zN+j*sp*1.75+(h(id+.5)-.5)*sp*.16;
  x*=mix(1.,z/zN,.93); x-=(uP.x-.5)*(z-zN)*.10;
  float drop=(1.-uHz)*2.*.955*zN;
  float sx=x*1.4/z, sy=(1.-2.*uHz)-drop/z;
  vec2 sc=vec2(sx,sy), pq=vec2((uP.x*2.-1.)*uAsp,1.-uP.y*2.), dv=sc-pq; dv.y*=1.9;
  float near=exp(-dot(dv,dv)*13.);
  float order=(j/rows)*.72+h(id+2.)*.2, lit=smoothstep(order,order+.08,uIn*1.02);
  float fl=w?1.:.72+.28*sin(uT*(1.1+h(id)*1.9)+h(id+4.)*6.28)*(.5+.5*sin(uT*.7+x));
  float lift=near*.045*(1.-.3*h(id+7.)); sc.y+=uMir>.5?-lift*.8-.010*zN/z:lift;
  float mv=smoothstep(h(id+9.)*.45,.55+h(id+9.)*.45,uWord); vec2 to=vec2(aW.x*uAsp,aW.y)+vec2(sin(uT*.9+id),cos(uT*.8+id*1.7))*.004;
  vec2 arc=vec2(sin(id)*.12,.22+.2*h(id+11.))*sin(mv*3.14159); sc=mix(sc,to,mv)+arc*(uMir>.5?0.:1.);
  gl_Position=vec4(sc.x/uAsp,sc.y,0.,1.);
  float size=(w?.0150:.0128)*zN/z*(1.+near*.9);
  size=mix(size,.0082,mv); gl_PointSize=max(2.2,size*uRes.y*(uMir>.5?1.5:1.));
  c=w?vec3(.86,.93,1.)*1.45:mix(vec3(1.,.50,.19),vec3(1.,.70,.38),h(id+3.));
  f=lit*fl*(1.05+near*1.3)*mix(1.,.72,j/rows)*(uMir>.5?.13*(1.-mv):mix(1.,1.15,mv));
}`;
const VIGIL_F = `#version 300 es
precision highp float; in vec3 c; in float f; out vec4 o;
void main(){ float d=length(gl_PointCoord-.5)*2.; o=vec4(c*f*(exp(-d*d*9.)*1.7+exp(-d*d*2.6)*.20)*(1.-smoothstep(.85,1.,d)),1.); }`;

/* ---------- Lens: bloom, tone, grain ---------- */
const DOWN = `#version 300 es
precision highp float; uniform sampler2D uTex; uniform vec2 uRes; uniform float uTh; out vec4 o;
void main(){ vec2 u=gl_FragCoord.xy/uRes, e=.9/uRes; vec3 c=vec3(0.);
  for(int i=0;i<4;i++){ vec2 k=vec2(i&1,i>>1)*2.-1.; c+=min(texture(uTex,u+k*e*.55).rgb,vec3(6.)); } c*=.25;
  float l=max(c.r,max(c.g,c.b)); o=vec4(c*smoothstep(uTh,uTh+.5,l),1.); }`;
const BLUR = `#version 300 es
precision highp float; uniform sampler2D uTex; uniform vec2 uRes, uDir; out vec4 o;
void main(){ vec2 u=gl_FragCoord.xy/uRes, d=uDir/uRes; vec3 c=texture(uTex,u).rgb*.1633;
  c+=(texture(uTex,u+d*1.41).rgb+texture(uTex,u-d*1.41).rgb)*.2756;
  c+=(texture(uTex,u+d*3.29).rgb+texture(uTex,u-d*3.29).rgb)*.1105;
  c+=(texture(uTex,u+d*5.18).rgb+texture(uTex,u-d*5.18).rgb)*.0322; o=vec4(c,1.); }`;
const LENS = `#version 300 es
precision highp float; uniform sampler2D uTex,uB1,uB2,uB3; uniform vec2 uRes; uniform float uT,uExp,uWhite,uGr,uSh,uCh; uniform vec3 uTint; out vec4 o;
float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
void main(){ vec2 u=gl_FragCoord.xy/uRes; vec2 w=u-.5, ca=w*dot(w,w)*uCh; vec3 a=vec3(texture(uTex,u-ca).r,texture(uTex,u).g,texture(uTex,u+ca).b);
  vec3 c=a+texture(uB1,u).rgb*.34+texture(uB2,u).rgb*.42+texture(uB3,u).rgb*uTint*uSh; c*=uExp;
  c=c*(1.+c*.12)/(1.+c*.52);
  vec2 v=u-.5; c*=1.-dot(v,v)*.42;
  c=mix(c,a*uExp,uWhite);
  float g=h(gl_FragCoord.xy+fract(uT*7.)*vec2(311.,173.))-.5, l=dot(c,vec3(.33));
  c+=g*uGr*(.016+.050*sqrt(max(l*(1.-l),0.)));
  o=vec4(max(c,0.),1.); }`;

/* ---------- The void and the broken glass ---------- */
const VOID = `#version 300 es
precision highp float; uniform vec2 uRes,uP,uFar; uniform float uAsp,uT,uTrav,uFarA; uniform vec3 uGlow,uGlowB; out vec4 o;
float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){ vec2 s=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes, q=vec2(s.x*uAsp,s.y); float d=length(q-vec2(uP.x*uAsp,uP.y)), e=length(q-vec2(uFar.x*uAsp,uFar.y));
  float m=n(q*2.2+uT*.05)*.6+n(q*5.1-uT*.04)*.4;
  o=vec4(vec3(.007,.008,.011)+uGlow*(.055*exp(-d*3.2)*(.4+m)+.25*exp(-d*22.))*uTrav+uGlowB*uFarA*(.20*exp(-e*3.0)*(.4+m)+1.1*exp(-e*11.)+5.*exp(-e*46.)),1.); }`;
const DUST_V = `#version 300 es
uniform mat4 uV; uniform vec3 uCam; uniform float uPx,uAsp,uT,uTrav; uniform vec2 uP; out float a;
float h(float n){ return fract(sin(n*91.345)*47453.5453); }
void main(){ float i=float(gl_VertexID); vec3 s=vec3(h(i),h(i+.3),h(i+.7))*9.; s+=vec3(sin(uT*.1+i),cos(uT*.13+i),0.)*.1;
  vec3 p=mod(s-uCam,9.)-4.5+uCam; vec4 c=uV*vec4(p,1.); gl_Position=c; vec2 nd=c.xy/max(c.w,.01), l=vec2(uP.x*2.-1.,1.-uP.y*2.), dv=(nd-l)*vec2(uAsp,1.);
  a=(.10+1.1*exp(-dot(dv,dv)*3.))*smoothstep(6.5,1.,c.w)*step(.05,c.w)*uTrav; gl_PointSize=clamp(uPx*.007/max(c.w,.1),1.5,14.); }`;
const DUST_F = `#version 300 es
precision highp float; in float a; uniform vec3 uGlow; out vec4 o; void main(){ float d=length(gl_PointCoord-.5)*2.; o=vec4(uGlow*a*exp(-d*d*4.)*.7,1.); }`;
/* A shard sits at its own depth on the ray through its place in the picture, so the plate is whole from one standpoint only.
   uBack = 1 hangs the same picture, unbroken and dimmer, behind the shards: the gaps look through to it. */
const SHARD_V = `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform mat4 uM; uniform float uAsp,uBrk,uT,uF,uBack,uCoh; uniform vec2 uLamp;
out vec2 uv; out float e, z; out vec2 nd; out vec3 wp; flat out vec3 nn; flat out float rn;
vec3 ray(vec2 p){ return vec3(p.x*uAsp/uF,p.y/uF,-1.); }
mat3 rot(vec3 k,float t){ float c=cos(t),s=sin(t),i=1.-c; return mat3(c+k.x*k.x*i,k.y*k.x*i+k.z*s,k.z*k.x*i-k.y*s,k.x*k.y*i-k.z*s,c+k.y*k.y*i,k.z*k.y*i+k.x*s,k.x*k.z*i+k.y*s,k.y*k.z*i-k.x*s,c+k.z*k.z*i); }
void main(){ float r=a.w, r2=b.w, D=mix(mix(b.z,6.2,uCoh*.80*clamp(1.-uBrk*3.,0.,1.)),8.8,uBack), mv=1.-uBack; vec3 P=ray(a.xy)*D, C=ray(b.xy)*D; vec4 cc=uM*vec4(C,1.); vec2 cn=cc.xy/max(cc.w,.05), dv=(cn-uLamp)*vec2(uAsp,1.);
  float near=exp(-dot(dv,dv)*4.)*step(.05,cc.w)*mv;
  vec3 ax=normalize(vec3(r-.5,r2-.5,(r*r2-.25)*.8)+1e-3);
  float t=((r2-.5)*uBrk*4.2+(r-.5)*mix(.030,.008,uCoh)*sin(uT*.6+r*30.)+(r2-.5)*near*mix(.20,.05,uCoh))*mv; mat3 R=rot(ax,t);
  vec3 Q=C+R*(P-C)+(vec3(r,r2,fract(r*7.+r2*3.))-.5)*uBrk*vec3(1.5,1.5,1.)*mv;
  vec4 c=uM*vec4(Q,1.); gl_Position=c; uv=a.xy*.5+.5; e=a.z; z=c.w; nd=c.xy/max(c.w,.01); rn=r; wp=Q;
  nn=R*normalize(vec3((r-.5)*.5,(r2-.5)*.5,1.)); }`;
const SHARD_F = `#version 300 es
precision highp float; in vec2 uv; in float e, z; in vec2 nd; in vec3 wp; flat in vec3 nn; flat in float rn; uniform sampler2D uImg; uniform vec2 uLamp,uSun; uniform float uAsp,uCoh,uShow,uBack; uniform vec3 uGlow,uEye,uDir; out vec4 o;
vec3 pic(vec2 u){ return min(texture(uImg,clamp(u,.002,.998)).rgb,vec3(5.)); }
void main(){ vec2 k=max(abs(uv-.5)-.5,0.); float in_=exp(-dot(k,k)*mix(200.,1100.,uCoh)), fly=1.-uCoh; vec2 dv=(nd-uLamp)*vec2(uAsp,1.); float near=exp(-dot(dv,dv)*1.7);
  if(uBack>.5){ o=vec4(pic(uv)*in_*.94*uShow,1.); return; }
  // cut edges bend the picture and split it, as thick glass does
  vec2 g=vec2(dFdx(e),dFdy(e)); float gl=length(g); g/=gl+1e-6; float bev=exp(-e*mix(30.,260.,uCoh)); vec2 bend=vec2(g.x/uAsp,g.y)*bev*mix(.040,.0012,uCoh);
  vec3 img=vec3(pic(uv+bend*.95).r,pic(uv+bend).g,pic(uv+bend*1.055).b)*in_;
  float vis=mix(.55+1.15*near+.25*rn,1.,uCoh)*exp(-max(z-7.,0.)*.09)*smoothstep(.10,.9,z);
  // faces: a broad sheen, and the lamp caught in the surface
  vec3 V=normalize(wp-uEye), N=normalize(nn); N*=-sign(dot(N,V)); vec3 R=reflect(V,N); float fr=pow(1.-abs(dot(N,V)),4.);
  float spec=pow(max(dot(R,-uDir),0.),26.)*.55+pow(max(dot(R,-uDir),0.),5.)*.06, sheen=smoothstep(-.35,.9,R.y+R.x*.4)*.022;
  // edges burn only where they face a light
  vec2 sd=(uSun-nd)*vec2(uAsp,1.); float sl=length(sd), face=max(dot(-g,sd/(sl+.001)),0.), px=max(gl,1e-6), line=1.-smoothstep(px*.5,px*2.1,e);
  float edge=line*(pow(face,3.)*1.5*exp(-sl*.9)*fly+near*(.008+.55*fly))+bev*fly*(.03+.16*face*exp(-sl*1.1));
  vec3 c=img*vis+uGlow*((spec+sheen+fr*.10)*fly+edge);
  o=vec4(c*uShow,1.); }`;
/* light poured through the gaps: the bright parts of the frame, dragged away from their source */
const SHAFT = `#version 300 es
precision highp float; uniform sampler2D uTex; uniform vec2 uRes,uSun; out vec4 o; float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
void main(){ vec2 u=gl_FragCoord.xy/uRes, st=(uSun-u)*(.94/28.), p=u+st*h(gl_FragCoord.xy); vec3 c=vec3(0.); float w=1.;
  for(int i=0;i<28;i++){ vec2 q=abs(p-.5); c+=texture(uTex,p).rgb*w*step(max(q.x,q.y),.5); p+=st; w*=.955; } o=vec4(c/14.,1.); }`;

window.SHADERS = { VOID, DUST_V, DUST_F, SHARD_V, SHARD_F, VERT, F, EMBER_V, EMBER_F, VIGIL_V, VIGIL_F, DOWN, BLUR, LENS, SHAFT };
}
