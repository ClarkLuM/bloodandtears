// The battlefield. Draws the room, the floor, everyone standing on it and every spell on the graphics card, so they share
// one light: a fireball lights up the boss, the wall behind and the stones underneath. The page itself (names, health, buttons)
// stays ordinary HTML on top. Without WebGL 2, or with reduced motion, none of this starts and the plain pictures show instead.
(()=>{"use strict";
const still=matchMedia("(prefers-reduced-motion:reduce)").matches,R=(a,b)=>a+Math.random()*(b-a),pick=l=>l[Math.random()*l.length|0],cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,k)=>a+(b-a)*k;
const hex=c=>{let s=c.slice(1);if(s.length<6)s=[...s].map(x=>x+x).join("");const n=i=>parseInt(s.slice(i,i+2),16)/255;return[n(0),n(2),n(4),s.length>6?n(6):1]};
// How each room is lit. key: light on everyone's edges. fog: haze. air: what floats about. floor: 0 stone, 1 ice, 2 earth.
const ROOMS={
 ice:{key:"#9fd8ff",fog:"#3f78b8",air:"snow",floor:1,sat:1.1,gain:1.25,ray:.5},village:{key:"#ffb06a",fog:"#6a3418",air:"ember",floor:2,sat:1.1,gain:1.3,ray:.35},
 web:{key:"#ffa060",fog:"#4a2a20",air:"dust",floor:2,sat:1,gain:1.45,ray:.3},crystal:{key:"#d79aff",fog:"#4b2380",air:"mote",floor:0,sat:1.15,gain:1.35,ray:.45},
 grove:{key:"#c9f07a",fog:"#3a5a22",air:"fire",floor:2,sat:1.1,gain:1.25,ray:.6},tower:{key:"#ffb59c",fog:"#70405e",air:"dust",floor:0,sat:1.2,gain:.74,ray:.35},
 lake:{key:"#e6b6e0",fog:"#5c4a6e",air:"mist",floor:2,sat:1.15,gain:.78,ray:.4},barrow:{key:"#a9a0ff",fog:"#2e2a63",air:"mote",floor:0,sat:1.5,gain:.72,ray:.7,tint:"#8f8cff"},
 hyjal:{key:"#f4e2a0",fog:"#4c5a48",air:"leaf",floor:2,sat:.62,gain:.72,ray:.45,tint:"#dfe4d2"},lair:{key:"#ff9a50",fog:"#6e2410",air:"ember",floor:0,sat:1.1,gain:.9,ray:.25},
 onyxia:{key:"#7dffb0",fog:"#1f5a4a",air:"ember",floor:0,sat:1.1,gain:1,ray:.5},hogger:{key:"#a9c4ff",fog:"#26324e",air:"dust",floor:0,sat:1,gain:1.5,ray:.6}};
const HEAD="#version 300 es\nprecision highp float;precision highp int;\n",LIT="uniform vec4 L[6];uniform vec3 LC[6];\n";
const VS={
 full:HEAD+"uniform vec2 R;out vec2 P;void main(){vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);P=vec2(v.x,1.-v.y)*R;gl_Position=vec4(v*2.-1.,0,1);}",
 // A figure is a fine mesh, so it can breathe, lean into a run and be knocked back instead of sliding about like a sticker.
 fig:HEAD+`layout(location=0)in vec2 v;uniform vec2 R;uniform vec4 B;uniform vec4 M;uniform vec3 W;uniform vec4 C;uniform int mode;out vec2 uv;out vec2 P;
void main(){vec2 q=v*1.24-.12;uv=q;float h=clamp(1.-q.y,0.,1.2),b=sin(M.x*1.7+M.y);vec2 p=q;
 p.y-=b*.0085*smoothstep(.15,.75,h)*M.z;p.x+=(p.x-.5)*b*.012*exp(-pow((h-.66)*5.,2.))*M.z;
 p.x+=(sin(M.x*.9+M.y*1.7)*.008*h*h+sin(M.x*2.3+M.y+h*4.)*.0025*h)*M.z;
 p.x+=W.x*h*h;p.y+=abs(W.x)*.12*h*h;p.y+=W.y*h;p.x+=(p.x-.5)*-W.y*.35;
 vec2 s=B.xy+p*B.zw;if(mode==1){float f=B.y+B.w,d=(f-s.y);s=vec2(s.x+d*C.x,f-4.+d*C.y);}if(mode==2){float f=B.y+B.w;s.y=f+(f-s.y)*.55-3.;}
 P=s;s=(s-R*.5-C.zw)*1.+R*.5+C.zw;gl_Position=vec4(s.x/R.x*2.-1.,1.-s.y/R.y*2.,0,1);}`,
 part:HEAD+`layout(location=0)in vec2 v;layout(location=1)in vec4 a;layout(location=2)in vec4 c;layout(location=3)in vec4 d;uniform vec2 R;out vec2 q;out vec4 col;out vec4 D;
void main(){q=v*2.-1.;col=c;D=d;float s=sin(d.x),k=cos(d.x);vec2 o=q*a.zw;o=vec2(o.x*k-o.y*s,o.x*s+o.y*k);vec2 p=a.xy+o;gl_Position=vec4(p.x/R.x*2.-1.,1.-p.y/R.y*2.,0,1);}`};
const FS={
 // The room, the floor under it, shafts of light and drifting haze.
 room:HEAD+LIT+`in vec2 P;out vec4 o;uniform vec2 R,I,cam;uniform sampler2D T,N,G;uniform float t,hz,gain,sat,ray,floorK,dark,dpr;uniform vec3 key,fog,tint;uniform vec2 foc;
vec3 soft(vec3 c,float a,float k){float m=max(c.r,max(c.g,c.b)),x=max(m-a,0.);return c*(min(m,a)+x/(1.+x*k))/max(m,.001);}
vec3 room(vec2 p,float lod){float H=hz*1.3;float k=max(R.x/I.x,H/I.y)*1.08;vec2 s=I*k;vec2 off=(vec2(R.x,H)-s)*foc;vec2 u=(p-off-cam)/s;vec3 c=textureLod(T,clamp(u,.002,.998),lod).rgb;float g=dot(c,vec3(.3,.59,.11));c=mix(vec3(g),c,sat)*tint;return max(c,0.);}
void main(){vec2 p=P;vec3 c=room(p,.0);c=pow(c,vec3(1.12))*gain;
 float n=texture(N,p/vec2(900.,520.)+vec2(t*.012,0)).x*texture(N,p/vec2(600.,420.)+vec2(-t*.019,t*.004)).y;
 vec2 src=vec2(R.x*.62+cam.x*3.,-R.y*.16);vec2 r=p-src;float an=atan(r.x,r.y);float sh=texture(N,vec2(an*1.1+t*.006,.3)).x*texture(N,vec2(an*2.7-t*.009,.7)).y;sh=smoothstep(.16,.46,sh)*exp(-length(r)/(R.y*.75));
 c+=key*sh*ray*.85;
 for(int i=0;i<6;i++){float d=length((p-L[i].xy)/vec2(1.25,1.));float f=exp(-d*d/(L[i].z*L[i].z));c+=(c*2.4+.05)*LC[i]*f;}
 c=soft(c,.5,1.9);
 c=mix(c,fog*.9,clamp(n*1.9*smoothstep(-.1,1.,p.y/hz)-.12,0.,.55));
 if(p.y>hz){float y=(p.y-hz)/(R.y*.5);float z=1./(y+.06);vec2 w=vec2((p.x-R.x*.5-cam.x*.4)/(R.y*.5)*z,z)*.34;
  float fl=floorK;float sc=fl>1.5?.8:fl>.5?.55:.62;vec4 h=texture(G,w*sc);float e=.004;vec2 nn=vec2(texture(G,w*sc+vec2(e,0)).r-h.r,texture(G,w*sc+vec2(0,e)).r-h.r);
  if(fl>1.5){vec2 a=texture(N,w*.9).xy,b=texture(N,w*.9+vec2(.01,0)).xy,d=texture(N,w*.9+vec2(0,.01)).xy;nn=vec2(b.x-a.x,d.x-a.x)*3.;h.r=.55+a.x*.5;h.g=a.y;}
  vec3 mean=textureLod(T,vec2(.5,.82),6.).rgb*tint;mean=mix(vec3(dot(mean,vec3(.33))),mean,sat);vec3 b=(mean*.9+key*.07)*(.45+.55*h.g)*mix(.28,1.,smoothstep(.02,.3,h.r))*gain;
  float li=.75+nn.y*5.-nn.x*2.;vec3 g=b*max(li,.1);float y2=y*R.y*.5;
  vec3 refl=room(vec2(p.x+nn.x*260.,hz-(p.y-hz)*1.7-nn.y*200.),3.5)*gain;float fr=fl>.5&&fl<1.5?.55:fl>1.5?.08:.2;g=mix(g,refl,fr*exp(-y*2.2)*(.5+.5*h.r));
  g+=key*exp(-pow((p.x-R.x*.5)/(R.x*.34),2.))*exp(-y*5.)*.16*(.5+h.r);
  for(int i=0;i<6;i++){vec2 d=(p-vec2(L[i].x,max(L[i].w,hz+10.)))/vec2(1.3,.42);float f=exp(-dot(d,d)/(L[i].z*L[i].z));vec2 ld=normalize(d+.001);g+=(b*3.+.06)*LC[i]*f*max(0.,.75-dot(nn,ld)*(fl>1.5?1.2:6.));}
  g=mix(g,fog*.8,clamp(n*1.5*exp(-y*3.5),0.,.5));
  c=mix(c,soft(g,.55,1.6),smoothstep(0.,.16,y));}
 float v=smoothstep(1.25,.35,length((p/R-vec2(.5,.4))*vec2(1.05,1.15)));c*=mix(.22,1.,v);
 c*=1.-smoothstep(hz+(R.y-hz)*.3,hz+(R.y-hz)*.62,p.y)*dark;o=vec4(c,1);}`,
 fig:HEAD+LIT+`in vec2 uv;in vec2 P;out vec4 o;uniform sampler2D T,N;uniform vec4 S0,S1,hit;uniform vec3 key,fog;uniform vec2 asp;uniform float t,seed;uniform int mode;
vec4 tx(vec2 u,float l){vec2 m=step(vec2(0),u)*step(u,vec2(1));return textureLod(T,u,l)*m.x*m.y;}
void main(){if(mode==1){float h=clamp(1.-uv.y,0.,1.);float a=tx(uv,mix(2.,5.,h)).a;o=vec4(0,0,0,a*.62*(1.-h*.85)*(1.-S0.y)*(1.-S0.w));return;}
 float l3=tx(uv,4.).a,ed=1.-l3;vec2 n=texture(N,uv*vec2(1.2,.9)+vec2(t*.04,-t*.12)+seed).xy-.5;vec2 q=uv+n*.016*smoothstep(.1,.8,ed)*(1.-S1.z)*smoothstep(1.,.8,uv.y);
 vec4 c=tx(q,0.);if(mode==2){float h=clamp(1.-uv.y,0.,1.);o=tx(uv+n*.02,1.5)*.34*exp(-h*3.2)*(1.-S0.y)*(1.-S0.w);return;}
 float a=c.a;vec3 col=a>.003?c.rgb/a:vec3(0);
 float e=.018;vec2 g=vec2(tx(q+vec2(e,0)*asp,3.).a-tx(q-vec2(e,0)*asp,3.).a,tx(q+vec2(0,e)*asp,3.).a-tx(q-vec2(0,e)*asp,3.).a);
 vec4 lx=tx(q+vec2(.006,0)*asp,1.)-tx(q-vec2(.006,0)*asp,1.),ly=tx(q+vec2(0,.006)*asp,1.)-tx(q-vec2(0,.006)*asp,1.);vec2 bump=vec2(dot(lx.rgb,vec3(.33)),dot(ly.rgb,vec3(.33)));
 vec2 nrm=-g*1.5-bump*1.3;
 float low=smoothstep(.55,1.02,uv.y);vec3 b=pow(col,vec3(1.06))*1.16;b=mix(b,b*(fog*1.1+.25),low*.55);b*=mix(1.,.78,low);
 float up=max(0.,1.-tx(q+normalize(vec2(.55,-1.))*.022*asp,2.5).a),bk=max(0.,1.-tx(q+normalize(vec2(-1.,-.25))*.016*asp,2.5).a);
 b+=key*up*.95*(.35+col)+key*bk*.35*(.3+col);b+=col*key*max(0.,nrm.y*-.6)*.5;
 for(int i=0;i<6;i++){vec2 d=L[i].xy-P;float f=exp(-dot(d,d)/(L[i].z*L[i].z*1.7));vec2 ld=normalize(d+.01);float rm=1.-tx(q+ld*.02*asp,2.5).a;b+=LC[i]*f*(col*(.9+max(0.,dot(nrm,ld))*2.6)+rm*.8);}
 {float m=max(b.r,max(b.g,b.b)),x=max(m-.85,0.);b*=(min(m,.85)+x/(1.+x*1.3))/max(m,.001);}
 b=mix(b,vec3(dot(b,vec3(.33)))*.42,S0.z);
 b=mix(b,mix(vec3(.55,.82,1.)*(dot(b,vec3(.4))+.12),vec3(1),smoothstep(.55,.8,texture(N,uv*2.3).x)*.5),S1.z*.75);
 b=mix(b,hit.rgb*1.5,hit.a);
 if(S0.w>0.){float s=sin(uv.y*26.-t*2.2)*.5+.5;vec3 gh=vec3(.35,.72,1.)*(dot(b,vec3(.5))+.16+up*.9);b=mix(b,gh,S0.w);a*=mix(1.,(.42+.14*s)*smoothstep(1.02,.55,uv.y),S0.w);}
 if(S0.y>0.){float d=texture(N,uv*vec2(1.3,1.1)+seed).x*.72+texture(N,uv*5.).y*.28;d=d*.62+.4*(uv.y);float k=S0.y*1.12;float keep=smoothstep(k-.01,k+.015,d);float em=smoothstep(k+.13,k,d);b+=vec3(3.2,1.1,.25)*em*em*1.5;a*=keep;}
 o=vec4(b*a,a);
 float gl=max(S1.x,S1.y);if(gl>0.){float m=0.;for(int i=0;i<8;i++){float r=float(i)*.785;m=max(m,tx(q+vec2(cos(r),sin(r))*.011*asp,1.5).a);}m=max(m*.9,tx(q,4.5).a*.55);vec3 gc=mix(vec3(1.,.8,.4),vec3(1.,.25,.14),S1.y)*(.9+.25*sin(t*4.));if(S1.w>0.)gc=vec3(.4,1.,.45);o+=vec4(gc*m*gl*.85,m*gl*.3)*(1.-a);}}`,
 // Every kind of spark, flame, shard and ring is worked out here rather than being a picture.
 part:HEAD+`in vec2 q;in vec4 col;in vec4 D;out vec4 o;uniform sampler2D N;uniform float t;
void main(){int ty=int(D.y+.5);float k=D.z,sd=D.w,r=length(q),a=0.;vec3 c=col.rgb;float hot=0.;
 if(ty==0){a=exp(-r*r*5.)-.0067;hot=exp(-r*r*26.);}
 else if(ty==1){float d=abs(q.x*(q.x>0.?.8:1.6))+abs(q.y)*1.4;a=smoothstep(1.,.75,d);c*=.7+.8*smoothstep(0.,.3,q.y)+.5*smoothstep(.15,.0,abs(q.y));hot=smoothstep(.1,0.,abs(q.y))*.5;}
 else if(ty==2||ty==10){vec2 u=q*.32+sd*7.3;float n=texture(N,u+vec2(t*.03,k*.35)).x*.65+texture(N,u*2.3-vec2(0,k*.5)).y*.35;float f=ty==10?.34+k*.55:.3+k*.34;a=smoothstep(f,f+.28,n*(1.35-r*r*1.05))*smoothstep(1.,.55,r);if(ty==10){hot=a*(1.-k)*smoothstep(.75,0.,r)*.9;c=mix(c,pow(c,vec3(3.)),smoothstep(.15,.9,k+r*.25));}}
 else if(ty==3){float s=.05/(abs(q.x)+.05)*.05/(abs(q.y)+.05);a=min(1.,s*1.6+exp(-r*r*22.)*.8)*smoothstep(1.,.3,r);hot=exp(-r*r*60.);}
 else if(ty==4){float w=.02+.16*(1.-k);float d=abs(r-.86);a=exp(-d*d/(w*w*.22))*smoothstep(1.,.95,r);a*=.6+.5*texture(N,vec2(atan(q.y,q.x)*.3,k*.2+sd)).x*1.4;hot=exp(-d*d/(w*w*.03))*.6;}
 else if(ty==5){vec2 u=q;u.y+=.62*(u.x*u.x-.35);float x=u.x*.5+.5;float hd=clamp(k*2.6,0.,1.),tl=clamp(k*2.2-.75,0.,1.);float w=.2*sin(3.1416*clamp(x,0.,1.));float in1=smoothstep(tl-.02,tl+.22,x)*smoothstep(hd+.01,hd-.03,x);a=smoothstep(w,0.,abs(u.y))*in1;hot=smoothstep(w*.38,0.,abs(u.y))*in1;}
 else if(ty==6){float f=cos(k*9.+sd*6.);vec2 u=vec2(q.x,q.y/max(.15,abs(f)));float w=.5*(1.-u.x*u.x);a=smoothstep(w,w-.1,abs(u.y))*step(abs(q.x),1.);c*=.65+.5*abs(f)-.3*smoothstep(.06,.0,abs(u.y));}
 else if(ty==7){float an=atan(q.y,q.x);float rr=.62+.25*texture(N,vec2(an*.16+sd,sd)).x+.1*sin(an*5.+sd*9.);a=smoothstep(rr,rr-.07,r);c*=.45+.75*clamp(.5-q.y*.7-q.x*.3,0.,1.)+.25*texture(N,q*.4+sd).x;}
 else if(ty==8){a=smoothstep(.12,.0,abs(r-.8))*.9+smoothstep(.18,.0,length(q-vec2(-.35,-.35)))+.12*step(r,.8);}
 else if(ty==9){float y=q.y*.5+.5;float w=mix(.32,1.,y);float x=abs(q.x)/w;a=smoothstep(1.,0.,x)*y*(.55+.75*texture(N,vec2(q.x*.5+sd,t*.05)).x)*smoothstep(1.,.86,y);hot=smoothstep(.3,0.,x)*y*.35*smoothstep(1.,.86,y);}
 else if(ty==11){a=exp(-q.y*q.y*9.)*smoothstep(1.,.1,abs(q.x));hot=exp(-q.y*q.y*70.)*smoothstep(1.,.2,abs(q.x));}
 else if(ty==12){float an=atan(q.y,q.x);float R1=smoothstep(.035,0.,abs(r-.9))+smoothstep(.02,0.,abs(r-.76))+smoothstep(.02,0.,abs(r-.42));float a1=an+t*.5,a2=an-t*.8;float tk=smoothstep(.5,.8,sin(a1*24.))*step(.79,r)*step(r,.87);vec2 u=vec2(cos(a2),sin(a2))*r;float tri=1e3;for(int i=0;i<3;i++){float b=float(i)*2.0944;tri=min(tri,abs(dot(u,vec2(cos(b),sin(b)))-.38));}for(int i=0;i<3;i++){float b=float(i)*2.0944+1.0472;tri=min(tri,abs(dot(u,vec2(cos(b),sin(b)))-.38));}
  a=R1+tk+smoothstep(.022,0.,tri)*step(r,.76);a=a*.9+exp(-r*r*2.5)*.22*smoothstep(1.,.8,r);hot=a*.25;}
 else if(ty==13){a=smoothstep(1.,.0,r)*.9;a*=a;}
 c=mix(c,vec3(1.),clamp(hot,0.,1.)*.85);float al=clamp(a,0.,1.5)*abs(col.a)*(col.a<0.?.72:1.);o=vec4(c*al,col.a<0.?0.:min(al,1.));}`,
 pre:HEAD+"in vec2 P;out vec4 o;uniform vec2 R;uniform sampler2D T;void main(){vec2 u=vec2(P.x,R.y-P.y)/R;vec2 e=1.5/vec2(textureSize(T,0));vec3 c=(texture(T,u+e).rgb+texture(T,u-e).rgb+texture(T,u+vec2(e.x,-e.y)).rgb+texture(T,u+vec2(-e.x,e.y)).rgb)*.25;float m=max(c.r,max(c.g,c.b));c*=min(1.,2.4/max(m,.01));o=vec4(c*smoothstep(.72,1.4,m),1);}",
 blur:HEAD+"in vec2 P;out vec4 o;uniform vec2 R,d;uniform sampler2D T;void main(){vec2 u=vec2(P.x,R.y-P.y)/R;vec2 e=d/vec2(textureSize(T,0));vec3 c=texture(T,u).rgb*.227;c+=(texture(T,u+e*1.385).rgb+texture(T,u-e*1.385).rgb)*.316;c+=(texture(T,u+e*3.231).rgb+texture(T,u-e*3.231).rgb)*.0703;o=vec4(c,1);}",
 // Bloom, shockwaves that bend the picture, and the final colour.
 end:HEAD+`in vec2 P;out vec4 o;uniform vec2 R;uniform sampler2D T,B1,B2;uniform vec4 K[3];uniform float bl,ca,t;uniform vec3 cam3;uniform vec4 wash;
void main(){vec2 p=P;p=(p-cam3.xy)/cam3.z+cam3.xy;vec2 off=vec2(0);for(int i=0;i<3;i++){if(K[i].w<=0.)continue;vec2 d=p-K[i].xy;float l=length(d),x=(l-K[i].z)/42.;off+=d/max(l,1.)*exp(-x*x)*K[i].w;}p-=off;
 vec2 u=vec2(p.x,R.y-p.y)/R;vec3 c=texture(T,u).rgb;float s=ca+length(off)*.00012;if(s>0.){vec2 d=(u-.5)*s;c.r=texture(T,u+d).r;c.b=texture(T,u-d).b;}
 c+=(texture(B1,u).rgb*.75+texture(B2,u).rgb*.85)*bl;c=mix(c,wash.rgb,wash.a*smoothstep(.15,.85,length(u-.5)));
 {float m=max(c.r,max(c.g,c.b)),x=max(m-.9,0.);c*=(min(m,.9)+x/(1.+x*1.7))/max(m,.001);}
 c=c*(1.+c*.12)/(1.+c*.2);c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.08);o=vec4(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5)-.5)/190.,1);}`};
// Two small tiling textures made once: soft noise, and flagstones.
function noiseTex(){const n=256,d=new Uint8Array(n*n*4),g=[];for(let c=0;c<4;c++)for(let o=0;o<5;o++){const z=4<<o;g.push([z,Float32Array.from({length:z*z},Math.random)])}
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)for(let c=0;c<4;c++){let v=0,a=.5;for(let o=0;o<5;o++){const[z,l]=g[c*5+o],fx=x/n*z,fy=y/n*z,ix=fx|0,iy=fy|0;let u=fx-ix,w=fy-iy;u=u*u*(3-2*u);w=w*w*(3-2*w);const j=(ix+1)%z,k=(iy+1)%z;v+=a*mix(mix(l[iy*z+ix],l[iy*z+j],u),mix(l[k*z+ix],l[k*z+j],u),w);a*=.5}d[(y*n+x)*4+c]=cl((v-.485)*1.75+.5)*255}return[n,d]}
function stoneTex(nz){const n=512,z=9,d=new Uint8Array(n*n*4),pt=[];for(let i=0;i<z*z;i++)pt.push([.5+R(-.36,.36),.5+R(-.36,.36),Math.random()]);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const fx=x/n*z,fy=y/n*z,ix=fx|0,iy=fy|0;let a=9,b=9,id=0;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const q=pt[((iy+j+z)%z)*z+(ix+i+z)%z],dx=ix+i+q[0]-fx,dy=iy+j+q[1]-fy,l=Math.sqrt(dx*dx+dy*dy);if(l<a){b=a;a=l;id=q[2]}else if(l<b)b=l}
  const f=nz[((y%256)*256+x%256)*4]/255,e=cl((b-a)*4.2-.12+(f-.5)*.35);d.set([cl(e*.8+f*.28)*255,cl(id*.7+f*.35)*255,f*255,255],(y*n+x)*4)}return[n,d]}
let g=null,cv=null,P={},F={},NT,GT,tex=new Map,live=null,raf=0,NZ=null,W=0,H=0,px=1,Q=+(window.__stageQ??-1),fixedQ=Q>=0;if(Q<0)Q=0;
const QS=[{d:1.5,b:1},{d:1,b:1},{d:.72,b:1},{d:.55,b:0}];
function prog(v,f){const mk=(t,s)=>{const o=g.createShader(t);g.shaderSource(o,s);g.compileShader(o);if(!g.getShaderParameter(o,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(o)+s.slice(0,120));return o};const p=g.createProgram();g.attachShader(p,mk(g.VERTEX_SHADER,v));g.attachShader(p,mk(g.FRAGMENT_SHADER,f));g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));
 const u={};for(let i=0,n=g.getProgramParameter(p,g.ACTIVE_UNIFORMS);i<n;i++){const x=g.getActiveUniform(p,i).name;u[x.replace("[0]","")]=g.getUniformLocation(p,x)}return{p,u}}
function target(w,h,t){t=t||{t:g.createTexture(),f:g.createFramebuffer()};t.w=w;t.h=h;g.bindTexture(g.TEXTURE_2D,t.t);if(P.hf)g.texImage2D(g.TEXTURE_2D,0,g.RGBA16F,w,h,0,g.RGBA,g.HALF_FLOAT,null);else g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,w,h,0,g.RGBA,g.UNSIGNED_BYTE,null);for(const[k,v]of[[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]])g.texParameteri(g.TEXTURE_2D,k,v);g.bindFramebuffer(g.FRAMEBUFFER,t.f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t.t,0);return t}
const MX=12,MY=16,MAXP=1400,PB=new Float32Array(MAXP*12);let mesh,meshN,pv,pb;
function init(){cv=document.createElement("canvas");cv.className="glc";cv.setAttribute("aria-hidden","true");g=cv.getContext("webgl2",{alpha:false,antialias:false,powerPreference:"high-performance",desynchronized:false});if(!g)throw Error("no webgl2");
 P.hf=!!g.getExtension("EXT_color_buffer_half_float")|!!g.getExtension("EXT_color_buffer_float");for(const[k,v,f]of[["room","full","room"],["fig","fig","fig"],["part","part","part"],["pre","full","pre"],["blur","full","blur"],["end","full","end"]])P[k]=prog(VS[v],FS[f]);
 const wrap=(a,mip)=>{const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,a[0],a[0],0,g.RGBA,g.UNSIGNED_BYTE,a[1]);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);g.generateMipmap(g.TEXTURE_2D);const x=g.getExtension("EXT_texture_filter_anisotropic");if(x)g.texParameterf(g.TEXTURE_2D,x.TEXTURE_MAX_ANISOTROPY_EXT,4);return t};NZ=NZ||(a=>[a,stoneTex(a[1])])(noiseTex());NT=wrap(NZ[0]);GT=wrap(NZ[1]);
 const v=[];for(let y=0;y<MY;y++)for(let x=0;x<MX;x++){const a=x/MX,b=y/MY,c=(x+1)/MX,d=(y+1)/MY;v.push(a,b,c,b,a,d,a,d,c,b,c,d)}meshN=v.length/2;mesh=g.createVertexArray();g.bindVertexArray(mesh);g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array(v),g.STATIC_DRAW);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,2,g.FLOAT,false,0,0);
 pv=g.createVertexArray();g.bindVertexArray(pv);g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),g.STATIC_DRAW);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,2,g.FLOAT,false,0,0);pb=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,pb);g.bufferData(g.ARRAY_BUFFER,PB.byteLength,g.DYNAMIC_DRAW);for(let i=1;i<4;i++){g.enableVertexAttribArray(i);g.vertexAttribPointer(i,4,g.FLOAT,false,48,(i-1)*16);g.vertexAttribDivisor(i,1)}g.bindVertexArray(null);
 cv.addEventListener("webglcontextlost",e=>{e.preventDefault();STAGE.off();g=null;cv=null;P={};F={};tex=new Map})}
function texture(img){const k=img.currentSrc||img.src;let t=tex.get(k);if(t)return t;if(!img.complete||!img.naturalWidth||img.nogl)return null;t={t:g.createTexture(),w:img.naturalWidth,h:img.naturalHeight};g.bindTexture(g.TEXTURE_2D,t.t);g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);try{g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,img)}catch(e){img.nogl=1;img.classList?.add("nogl");return null}g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);g.generateMipmap(g.TEXTURE_2D);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);if(tex.size>26){const[a,b]=tex.entries().next().value;g.deleteTexture(b.t);tex.delete(a)}tex.set(k,t);return t}
function size(){const q=QS[Q];W=innerWidth;H=innerHeight;px=Math.min(devicePixelRatio||1,q.d);if(Q>1)px=q.d;const w=Math.max(2,Math.round(W*px)),h=Math.max(2,Math.round(H*px));cv.width=w;cv.height=h;F.a=target(w,h,F.a);const s=n=>[Math.max(2,w/n|0),Math.max(2,h/n|0)];for(const[k,n]of[["b1",4],["b1x",4],["b2",12],["b2x",12]])F[k]=target(...s(n),F[k]);g.bindFramebuffer(g.FRAMEBUFFER,null)}
// ---- sparks ----
const T={glow:0,shard:1,smoke:2,star:3,ring:4,slash:5,leaf:6,rock:7,bubble:8,ray:9,flame:10,streak:11,rune:12,dust:13};
let oy=0,L=[],lights=[],shocks=[],later=[],shake=0,zoom=0,zx=0,zy=0,wash=null;
const add=(t,o)=>{if(L.length>MAXP-40)L.splice(0,60);const p={t:T[t],x:0,y:0,vx:0,vy:0,gy:0,dr:0,life:600,age:0,a:R(0,6.3),va:0,s:Math.random(),r:10,ry:null,g0:1,g1:1,al:1,fin:.08,add:1,...o};p.c=hex(p.col||"#ffffff");L.push(p);return p};
const out=(n,t,x,y,sp,o)=>{for(let i=0;i<n;i++){const a=R(0,6.28),v=R(.3,1)*sp;add(t,{x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,a,...o(i)})}};
const light=(x,y,c,r=260,life=500,i=1)=>{lights.push({x,y,c:hex(c),r,life,age:0,i});if(lights.length>14)lights.shift()},shock=(x,y,s)=>{shocks.push({x,y,s,age:0});if(shocks.length>3)shocks.shift()};
const bolt=(x0,y0,x1,y1,col,w,life)=>{const n=Math.max(6,Math.hypot(x1-x0,y1-y0)/24|0),l=Math.hypot(x1-x0,y1-y0),nx=-(y1-y0)/l,ny=(x1-x0)/l;let px0=x0,py0=y0,o=0;for(let i=1;i<=n;i++){o=i===n?0:o*.55+R(-26,26);const X=mix(x0,x1,i/n)+nx*o,Y=mix(y0,y1,i/n)+ny*o,d=Math.hypot(X-px0,Y-py0);add("streak",{x:(X+px0)/2,y:(Y+py0)/2,a:Math.atan2(Y-py0,X-px0),r:d*.72,ry:w,col,life,fin:0,flick:1});if(w>4&&Math.random()<.16){const a=Math.atan2(Y-py0,X-px0)+R(-1,1),e=R(30,90);add("streak",{x:X+Math.cos(a)*e*.5,y:Y+Math.sin(a)*e*.5,a,r:e*.6,ry:w*.45,col,life:life*.7,fin:0,flick:1})}px0=X;py0=Y}};
const sparks=(x,y,n,s,cols,o={})=>out(n,"streak",x,y,.62*s,()=>{const r=R(7,20)*s;return{r,ry:R(1.2,2.6)*Math.sqrt(s),col:pick(cols),life:R(260,620),gy:.0011,dr:.0022,along:1,...o}});
// One recipe for each kind of magic. s is how big it is: 1 for a normal hit.
const K={
 phys:(x,y,s)=>{for(let i=0;i<(s>1.1?2:1);i++)add("slash",{x,y,a:i?2.3:-.75+R(-.2,.2),r:128*s,ry:62*s,col:"#ffe9bd",life:300+i*90,fin:0});sparks(x,y,22*s,s,["#ffd489","#fff3cf","#ff9a45"]);out(7*s,"smoke",x,y,.07,()=>({r:R(22,46)*s,g1:1.8,col:"#bfae9a",al:.22,add:0,life:R(420,760)}));add("glow",{x,y,r:92*s,col:"#ffe2ad",life:170,fin:0});light(x,y,"#ffcf8a",240*s,260,.9)},
 blood:(x,y,s)=>{for(let i=0;i<3;i++)add("slash",{x:x+(i-1)*30*s,y:y+(i-1)*14*s,a:-.95+R(-.08,.08),r:104*s,ry:40*s,col:"#ff3b3b",life:280+i*70,fin:0});out(26*s,"glow",x,y,.44*s,()=>({r:R(4,10)*s,col:pick(["#b3101c","#e0202e","#7d0812"]),gy:.0017,dr:.001,add:0,life:R(420,760)}));sparks(x,y,10*s,s,["#ff6a5a","#ff2a2a"]);light(x,y,"#ff3a2a",230*s,340,.9)},
 fire:(x,y,s)=>{for(let i=0;i<22*s;i++)add("flame",{x:x+R(-44,44)*s,y:y+R(-16,52)*s,vx:R(-.07,.07),vy:R(-.24,-.05)*s,a:R(-.4,.4),r:R(34,76)*s,g1:1.35,col:pick(["#ffb347","#ff8a2a","#ffd27a"]),life:R(420,900)});for(let i=0;i<5*s;i++)later.push({at:300+i*60,f:()=>add("smoke",{x:x+R(-60,60)*s,y:y-R(40,110)*s,vy:-.1,r:R(36,70)*s,g1:1.7,col:"#33201a",al:.24,add:0,life:R(700,1200)})});sparks(x,y,26*s,s,["#ffd27a","#ff8a2a","#fff0b8"],{gy:-.0002,life:R(500,900)});add("glow",{x,y,r:190*s,col:"#ff8a2a",al:.9,life:420,fin:0});light(x,y,"#ff7a24",400*s,720,1.25);shock(x,y,9*s)},
 frost:(x,y,s)=>{add("ring",{x,y,r:150*s,g0:.1,col:"#a9e2ff",life:460,fin:0});out(26*s,"shard",x,y,.5*s,()=>({r:R(12,32)*s,ry:R(4,9)*s,dr:.0016,along:1,col:pick(["#dff6ff","#8fd6ff","#5fb0ff"]),life:R(420,760)}));for(let i=0;i<9*s;i++){const a=-1.57+R(-1.15,1.15);add("shard",{x:x+Math.cos(a)*34*s,y:y+48*s+Math.sin(a)*26*s,a,r:R(36,80)*s,ry:R(9,17)*s,g0:.25,col:pick(["#c9efff","#7cc8ff"]),al:.9,life:R(620,900),add:0,fin:.12})}out(9*s,"smoke",x,y,.06,()=>({r:R(44,88)*s,g1:1.5,col:"#bfe6ff",al:.28,life:R(700,1100)}));out(14,"star",x,y,.14,()=>({r:R(6,14),col:"#ffffff",gy:.0002,life:R(600,1100)}));light(x,y,"#58b8ff",380*s,640,1.5);shock(x,y,7*s)},
 storm:(x,y,s)=>{for(let i=0;i<3;i++)later.push({at:i*75,f:()=>{bolt(x+R(-120,120),y-460,x+R(-12,12),y+R(-10,20),i?"#8fc2ff":"#d9ecff",i?6:12,150+i*30);light(x,y,"#7db8ff",460*s,170,2.1)}});for(let i=0;i<4;i++)later.push({at:60+i*70,f:()=>{const a=R(0,6.28);bolt(x,y,x+Math.cos(a)*R(70,130)*s,y+Math.sin(a)*R(50,100)*s,"#a9d2ff",3.4,130)}});sparks(x,y,26*s,s*1.1,["#d9ecff","#7db8ff","#fff"]);add("glow",{x,y,r:170*s,col:"#7db8ff",life:360,fin:0});shock(x,y,10*s)},
 water:(x,y,s)=>{for(let i=0;i<3;i++)add("ring",{x,y:y+62*s,r:(120+i*40)*s,ry:(38+i*13)*s,a:0,g0:.15,col:"#8fdcff",life:520+i*130,fin:0});for(let i=0;i<46*s;i++)add("glow",{x:x+R(-34,34)*s,y:y+50*s,vx:R(-.26,.26)*s,vy:R(-.72,-.2)*s,gy:.0019,r:R(5,13)*s,col:pick(["#6cc8ff","#2f8ee8","#d6f3ff"]),life:R(560,900)});out(8,"smoke",x,y+30,.08,()=>({r:R(40,80)*s,g1:1.5,col:"#9fdcff",al:.3,life:800}));light(x,y,"#3fa8ff",360*s,600,1.3);shock(x,y+40,7*s)},
 holy:(x,y,s)=>{add("ray",{x,y:y-150*s,a:0,r:96*s,ry:270*s,col:"#ffdf8a",al:.85,life:820});add("rune",{x,y:y+88*s,a:0,r:112*s,ry:34*s,g0:.5,col:"#ffd36b",life:900});add("glow",{x,y,r:170*s,col:"#ffe9a8",life:520,al:.8});for(let i=0;i<26*s;i++)add("star",{x:x+R(-64,64)*s,y:y+R(-20,90)*s,vy:R(-.19,-.05),r:R(7,18)*s,a:0,col:pick(["#fff3c0","#ffd36b"]),life:R(560,1200)});light(x,y,"#ffd36b",430*s,860,1.5)},
 arcane:(x,y,s)=>{add("rune",{x,y,a:0,r:120*s,g0:1.35,g1:.6,col:"#c77dff",life:620});add("ring",{x,y,r:165*s,g0:1,g1:.08,col:"#e0a8ff",life:330,fin:0});for(let i=0;i<30*s;i++){const a=R(0,6.28),d=R(90,170)*s;add("streak",{x:x+Math.cos(a)*d,y:y+Math.sin(a)*d,vx:-Math.cos(a)*d/330,vy:-Math.sin(a)*d/330,a,r:R(10,24),ry:2.2,along:1,col:pick(["#e7b8ff","#b46bff"]),life:330})}later.push({at:300,f:()=>{add("glow",{x,y,r:150*s,col:"#b65cff",al:.7,life:380,fin:0});out(24*s,"star",x,y,.42*s,()=>({r:R(8,20)*s,dr:.0015,col:pick(["#f0d0ff","#c77dff","#ff9cf4"]),life:R(420,840)}));light(x,y,"#b65cff",400*s,520,1.25);shock(x,y,11*s)}});light(x,y,"#8a3cff",260*s,340,.9)},
 shadow:(x,y,s)=>{for(let i=0;i<20*s;i++){const a=R(0,6.28),d=R(10,70)*s;add("smoke",{x:x+Math.cos(a)*d,y:y+Math.sin(a)*d,vx:-Math.sin(a)*.09,vy:Math.cos(a)*.09-.05,va:.0012,r:R(50,96)*s,g1:1.4,col:pick(["#2a0c48","#170426","#4a1874"]),al:.8,add:0,life:R(560,1050)})}for(let i=0;i<14*s;i++)add("flame",{x:x+R(-50,50)*s,y:y+R(-20,60)*s,vy:R(-.2,-.05),r:R(26,52)*s,col:"#b45cff",shade:"#5a1c96",al:.75,life:R(420,820)});add("ring",{x,y,r:150*s,g0:1,g1:.1,col:"#a050e0",life:420,fin:0});out(12*s,"star",x,y,.24*s,()=>({r:R(6,13),col:"#d9a0ff",life:R(420,760)}));light(x,y,"#8a35e0",380*s,700,1.4);shock(x,y,-8*s)},
 poison:(x,y,s)=>{for(let i=0;i<16*s;i++)add("smoke",{x:x+R(-60,60)*s,y:y+R(-10,60)*s,vx:R(-.04,.04),vy:R(-.08,-.01),va:.0006,r:R(46,92)*s,g1:1.45,col:pick(["#5f9c1f","#87c42a"]),al:.42,add:0,life:R(760,1300)});for(let i=0;i<22*s;i++)add("bubble",{x:x+R(-58,58)*s,y:y+R(0,66)*s,vy:R(-.17,-.05),r:R(4,13)*s,col:"#c8ff5a",life:R(480,1000)});light(x,y,"#8fe02a",330*s,820,1.1)},
 stone:(x,y,s)=>{for(let i=0;i<26*s;i++)add("rock",{x:x+R(-30,30)*s,y:y+20*s,vx:R(-.4,.4)*s,vy:R(-.72,-.12)*s,va:R(-.01,.01),gy:.0021,r:R(7,21)*s,col:pick(["#a08c74","#75675a","#c4b193"]),add:0,life:R(560,900)});out(14*s,"smoke",x,y+56*s,.13,()=>({r:R(50,104)*s,g1:1.7,col:"#a8957c",al:.45,add:0,life:R(700,1200)}));sparks(x,y,14*s,s,["#ffd9a0","#ffb36a"]);light(x,y,"#ffb36a",280*s,360,.9);shock(x,y+30,13*s);shake=Math.max(shake,7*s)},
 leaf:(x,y,s)=>{for(let i=0;i<34*s;i++){const a=R(0,6.28),d=R(24,86)*s;add("leaf",{x:x+Math.cos(a)*d,y:y+Math.sin(a)*d*.8,vx:-Math.sin(a)*.3,vy:Math.cos(a)*.24-.08,va:R(-.006,.006),r:R(9,18)*s,ry:R(6,10)*s,dr:.0008,col:pick(["#8fd04a","#c4e86a","#4f9f3a","#e0a84a"]),add:0,life:R(640,1150)})}add("glow",{x,y,r:150*s,col:"#7fd05a",al:.7,life:560});light(x,y,"#8fe06a",330*s,620,1.1)},
 nature:(x,y,s)=>{add("rune",{x,y:y+88*s,a:0,r:112*s,ry:34*s,g0:.5,col:"#7dff8f",life:900});add("ring",{x,y,r:140*s,g0:.15,col:"#8cf08c",life:560,fin:0});for(let i=0;i<30*s;i++)add("glow",{x:x+R(-62,62)*s,y:y+R(-10,90)*s,vy:R(-.2,-.05),vx:R(-.05,.05),r:R(5,14)*s,col:pick(["#9dff8f","#4fd07a","#e6ffb0"]),life:R(560,1150)});for(let i=0;i<8*s;i++)add("leaf",{x:x+R(-50,50),y:y+R(0,70),vx:R(-.05,.05),vy:R(-.16,-.06),va:.003,r:12,ry:8,col:"#a8e86a",add:0,life:1000});light(x,y,"#5fe07a",360*s,820,1.1)},
 moon:(x,y,s)=>{add("ray",{x,y:y-150*s,a:0,r:84*s,ry:280*s,col:"#a9c0ff",al:.9,life:760});for(let i=0;i<11*s;i++){const X=x+R(-70,70)*s;later.push({at:i*36,f:()=>{add("streak",{x:X-60,y:y-R(200,330)*s,vx:.17,vy:.88,a:1.38,r:R(40,80),ry:5,col:"#c9d6ff",life:300});add("star",{x:X,y:y+R(-20,40)*s,r:R(16,30)*s,a:0,col:"#eef3ff",life:420})}})}add("glow",{x,y,r:160*s,col:"#8fa8ff",life:620});light(x,y,"#9fb4ff",420*s,760,1.5)},
 heal:(x,y,s=1)=>{add("rune",{x,y:y+96*s,a:0,r:104*s,ry:30*s,g0:.4,col:"#a8ff9a",life:820});for(let i=0;i<22;i++)add("star",{x:x+R(-50,50),y:y+R(0,92),vy:R(-.23,-.08),a:0,r:R(6,15),col:pick(["#a8ffb0","#eaffd0","#ffe9a0"]),life:R(480,980)});add("glow",{x,y,r:130,col:"#8fff9a",al:.5,life:520});light(x,y,"#8fffa0",320,720,1)},
 shield:(x,y,s=1)=>{add("bubble",{x,y:y+8,r:112*s,ry:124*s,a:0,g0:.72,col:"#8fc8ff",al:.9,life:620});add("ring",{x,y,r:150*s,g0:.2,col:"#9fd4ff",life:420,fin:0});out(12,"star",x,y,.2,()=>({r:R(5,11),col:"#dff0ff",life:R(360,640)}));light(x,y,"#7ab8ff",320,560,1.1)}};
// What a spell looks like on its way over.
const SHOT={fire:["flame","#ffb347","#ff7a24"],frost:["shard","#bfeaff","#58b8ff"],storm:["bolt","#bcdcff","#7db8ff"],water:["glow","#8fdcff","#3fa8ff"],holy:["star","#ffe9a8","#ffd36b"],arcane:["star","#d79aff","#b65cff"],shadow:["flame","#9a4ce0","#8a35e0"],poison:["bubble","#c8ff5a","#8fe02a"],stone:["rock","#a08c74","#ffb36a"],leaf:["leaf","#a5dc52","#8fe06a"],nature:["glow","#9dff8f","#5fe07a"],moon:["star","#dfe8ff","#9fb4ff"]};
function shot(kind,x0,y0,x1,y1,ms){const q=SHOT[kind];if(!q)return;if(q[0]==="bolt"){for(let i=0;i<3;i++)later.push({at:i*60,f:()=>{bolt(x0,y0,x1,y1,"#bcdcff",i?5:9,140);light((x0+x1)/2,(y0+y1)/2,q[2],420,160,1.5)}});return}
 live.shots.push({kind,q,x0,y0,x1,y1,ms,age:0,arc:kind==="stone"?150:R(20,70)})}
// Air that suits the room.
function air(dt){const n=live.room.air,rate={snow:.02,ember:.014,dust:.009,mote:.011,fire:.007,mist:.006,leaf:.007}[n]*Math.min(1.4,W/1100);live.am+=dt*rate*(live.pre?1:1);while(live.am>1){live.am--;const x=R(-40,W+40),y=R(0,live.hz*1.25);
 if(n==="snow")add("glow",{x,y:-12,vx:R(.01,.05),vy:R(.04,.1),sw:R(.4,1.2),r:R(2,6.5),col:"#e8f6ff",al:R(.35,.9),life:9000,fin:.05});
 else if(n==="ember")add("glow",{x,y:live.hz*R(.8,1.3),vx:R(-.02,.05),vy:R(-.11,-.03),sw:R(.5,1.6),r:R(2,5),col:pick(["#ff9a3a","#ffcf6a","#ff6a24"]),al:R(.6,1),life:R(3200,6400),fin:.1});
 else if(n==="dust")add("dust",{x,y,vx:R(-.012,.02),vy:R(-.01,.01),sw:.6,r:R(1.5,5),col:"#ffe8c8",al:R(.12,.4),life:7000,fin:.25});
 else if(n==="mote")add("star",{x,y,a:0,vy:R(-.03,-.005),sw:.7,r:R(4,12),col:pick(["#c9a0ff","#8fb0ff","#f0d0ff"]),al:R(.3,.9),life:5200,fin:.3});
 else if(n==="fire")add("glow",{x,y,vx:R(-.02,.02),vy:R(-.02,.01),sw:2.4,r:R(3,7),col:"#d8ff7a",al:.9,life:5000,fin:.3,blink:1});
 else if(n==="leaf")add("leaf",{x,y:-16,vx:R(.02,.07),vy:R(.04,.08),sw:1.5,va:R(-.002,.002),r:R(6,11),ry:R(4,7),col:pick(["#a5c850","#d0b04a","#6f9f3a"]),al:.9,add:0,life:11000,fin:.02});
 else add("smoke",{x,y:live.hz*R(.75,1.15),vx:R(.006,.03),r:R(120,240),ry:R(40,80),a:0,g1:1.2,col:"#c9b6d8",al:.1,add:0,life:9000,fin:.35})}}
// ---- everyone standing there ----
function figures(now,dt){const S=live;for(const e of S.box.querySelectorAll(S.sel||"i.none")){let f=S.figs.get(e);if(!f){f={seed:Math.random(),x:null,v:0,l:0,lv:0,sq:0,sqv:0,fl:0,fc:[1,1,1],dis:0,dim:0,gh:0,fz:0,sel:0,aim:0,in:0};if(e.matches(".bi"))f.dis=.999;S.figs.set(e,f)}f.seen=now;
  const t=texture(e);if(!t){f.ok=0;continue}const q=e.getBoundingClientRect();if(!q.width){f.ok=0;continue}let w=q.width,h=q.height,x=q.left,y=q.top-oy;const r=Math.min(w/t.w,h/t.h),port=e.matches(".port,.bi,.loom");if(port){x+=(w-t.w*r)/2;y+=h-t.h*r;w=t.w*r;h=t.h*r}
  f.t=t;f.b=[x,y,w,h];const s=e.closest(".seat"),c=s?.querySelector(".card"),foe=s?.dataset.p==="1",has=(k,z=c)=>!!z?.classList.contains(k),dead=has("dead",s),cx=x+w/2;
  const vx=f.x==null?0:(cx-f.x)/Math.max(1,dt);f.x=cx;f.v=mix(f.v,vx,.35);const aim=cl(-f.v*.13,-.16,.16);f.lv+=((aim-f.l)*.00042-f.lv*.011)*dt;f.l+=f.lv*dt;f.sqv+=(-f.sq*.0006-f.sqv*.012)*dt;f.sq+=f.sqv*dt;
  const go=(k,v,ms)=>{f[k]+=cl(v-f[k],-dt/ms,dt/ms)};if(dead&&foe&&!f.dis){const X=cx,Y=y+h*.5;light(X,Y,"#ff8a3a",340,1200,1.2);for(let i=0;i<46;i++)later.push({at:R(60,950),f:()=>add(i%3?"glow":"flame",{x:x+w*R(.18,.82),y:y+h*R(.1,.95),vx:R(-.04,.06),vy:R(-.19,-.05),sw:1,r:i%3?R(3,7):R(14,30),col:pick(["#ffb347","#ff7a24","#ffe0a0"]),life:R(700,1500)})})}
  go("dis",dead&&foe?1:0,dead?1250:900);go("gh",dead&&!foe?1:0,500);go("dim",e.matches(".loom")?.5:has("off",s)?.95:has("spent")&&!dead?.5:0,220);go("fz",s?.querySelector(".big-s")?1:0,260);go("sel",has("sel")?1:0,140);go("aim",has("aim")?(has("over",s)?1:.55):0,140);f.heal=has("aim")&&!foe?1:0;f.in+=dt;f.fl=Math.max(0,f.fl-dt/230);f.foe=foe;f.dead=dead;f.ok=!(f.dis>=1);f.show=has("whole")}
 for(const[e,f]of S.figs)if(f.seen!==now)S.figs.delete(e)}
function draw(now){raf=0;if(!live)return;if(!live.box.isConnected){off();return}raf=requestAnimationFrame(draw);if(document.hidden||live.page&&now-live.last<24)return;const S=live,raw=Math.max(0,now-S.last),dt=Math.min(50,raw);S.last=now;if(S.page){oy=cv.getBoundingClientRect().top;if(oy<-H*.96)return;let c=S.cut&&S.cut();if(c!=null)c=Math.min(c,oy+H);if(c!=null&&Math.abs(c-oy-(S.cy||0))>2){S.cy=c-oy;cv.style.webkitMaskImage=cv.style.maskImage=`linear-gradient(#000 ${Math.round(S.cy*.72)}px,transparent ${Math.round(S.cy)}px)`}}if(!S.slow){if(W!==innerWidth||H!==innerHeight)size()}
 // Keep it smooth: if frames come slowly, draw fewer pixels.
 if(!fixedQ&&raw<400){S.fa=mix(S.fa,S.page?raw*.5:raw,.06);if(++S.fn>(S.fa>45?18:50)&&S.fa>25){if(Q<QS.length-1){Q++;S.fn=0;S.fa=16;size()}else if(S.fa>55&&S.fn>40){window.__noGL=1;off();return}}}
 const t=(now-S.t0)/1000;S.mx=mix(S.mx,S.tx,.05);S.my=mix(S.my,S.ty,.05);
 const a0=S.ground(),a=a0==null?null:a0-oy;if(a!=null)S.hz=S.hz?mix(S.hz,a,.2):a;figures(now,dt);air(dt);
 for(const l of later)l.at-=dt;for(const l of later.filter(l=>l.at<=0))l.f();later=later.filter(l=>l.at>0);
 for(const s of S.shots){s.age+=dt;const k=Math.min(1,s.age/s.ms),e=k*k*(1.6-.6*k),x=mix(s.x0,s.x1,e),y=mix(s.y0,s.y1,e)-Math.sin(e*3.14)*s.arc,[ty,c,lc]=s.q,px0=s.px??x,py0=s.py??y;s.px=x;s.py=y;const an=Math.atan2(y-py0,x-px0);
  for(let i=0;i<5;i++){const u=Math.random(),X=mix(px0,x,u),Y=mix(py0,y,u);add(ty,{x:X+R(-7,7),y:Y+R(-7,7),vx:R(-.05,.05),vy:R(-.05,.05),a:ty==="shard"?an+R(-.3,.3):R(0,6.3),r:ty==="flame"?R(20,38):ty==="shard"?R(14,28):R(7,16),ry:ty==="shard"?R(4,8):ty==="leaf"?7:null,col:c,add:/rock|leaf/.test(ty)?0:1,life:R(220,460),fin:0})}
  add("glow",{x,y,r:54,col:lc,life:70,fin:0});add("glow",{x,y,r:22,col:"#ffffff",life:60,fin:0});s.l={x,y,c:hex(lc),r:300,i:1.15};s.done=k>=1}S.shots=S.shots.filter(s=>!s.done);
 const LL=new Float32Array(24),LC=new Float32Array(18);for(const l of lights)l.age+=dt;lights=lights.filter(l=>l.age<l.life);const all=[...S.shots.filter(s=>s.l).map(s=>({...s.l,p:s.l.i})),...lights.map(l=>({...l,p:l.i*Math.pow(1-l.age/l.life,1.4)}))].sort((a,b)=>b.p-a.p).slice(0,6);all.forEach((l,i)=>{LL.set([l.x,l.y,l.r,S.foot],i*4);LC.set(l.c.slice(0,3).map(v=>v**1.6*l.p*.62),i*3)});for(let i=all.length;i<6;i++)LL[i*4+2]=1;
 const bg=S.img&&texture(S.img),rm=S.room,use=(p,f)=>{g.useProgram(p.p);f&&f(p.u)},bind=(u,i,t)=>{g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,t);g.uniform1i(u,i)},lit=u=>{g.uniform4fv(u.L,LL);g.uniform3fv(u.LC,LC)};
 shake=Math.max(0,shake-dt*.03);const sx=shake?Math.sin(now*.09)*shake:0,sy=shake?Math.cos(now*.11)*shake*.7:0,cx=-S.mx*16+Math.sin(t*.13)*8+sx,cy=-S.my*8+Math.sin(t*.17)*4+sy;
 g.bindFramebuffer(g.FRAMEBUFFER,F.a.f);g.viewport(0,0,F.a.w,F.a.h);g.disable(g.BLEND);g.bindVertexArray(null);
 if(bg)use(P.room,u=>{g.uniform2f(u.R,W,H);g.uniform2f(u.I,bg.w,bg.h);g.uniform2f(u.cam,cx,cy);g.uniform2f(u.foc,S.foc[0],S.foc[1]);bind(u.T,0,bg.t);bind(u.N,1,NT);bind(u.G,2,GT);for(const[k,v]of[["t",t],["hz",S.hz||H*.5],["gain",rm.gain],["sat",rm.sat],["ray",rm.ray],["floorK",rm.floor],["dark",S.dark]])g.uniform1f(u[k],v);g.uniform3fv(u.key,rm.K);g.uniform3fv(u.fog,rm.Fg);g.uniform3fv(u.tint,rm.Ti);lit(u);g.drawArrays(g.TRIANGLES,0,3)});else{g.clearColor(.05,.03,.03,1);g.clear(g.COLOR_BUFFER_BIT)}
 g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);
 const fs=[...S.figs.values()].filter(f=>f.ok&&f.t).sort((a,b)=>a.b[1]+a.b[3]-b.b[1]-b.b[3]);S.foot=fs.length?Math.max(...fs.map(f=>f.b[1]+f.b[3])):H*.6;
 const fig=(f,mode)=>{const u=P.fig.u;g.uniform1i(u.mode,mode);g.uniform4f(u.B,f.b[0]+cx*(f.foe?-.22:-.3)*(mode?1:1),f.b[1],f.b[2],f.b[3]);const calm=f.fz>.5||f.dead?.15:1;g.uniform4f(u.M,t,f.seed*9,calm*(f.foe?1.25:1),0);g.uniform3f(u.W,f.l,f.sq,0);g.uniform4f(u.C,f.foe?.34:-.2,.2,0,0);g.uniform4f(u.S0,0,f.dis,f.dim,f.gh);g.uniform4f(u.S1,Math.max(f.sel*.55,f.show?.3:0),f.aim*(f.heal?0:1),f.fz,f.heal&&f.aim?1:0);if(f.heal&&f.aim)g.uniform4f(u.S1,f.aim,0,f.fz,1);g.uniform4f(u.hit,...f.fc,f.fl*.55);g.uniform2f(u.asp,Math.min(1.6,f.b[3]/f.b[2]),1);g.uniform1f(u.seed,f.seed);bind(u.T,0,f.t.t);g.drawArrays(g.TRIANGLES,0,meshN)};
 use(P.fig,u=>{g.bindVertexArray(mesh);g.uniform2f(u.R,W,H);bind(u.N,1,NT);g.uniform1f(u.t,t);g.uniform3fv(u.key,rm.K);g.uniform3fv(u.fog,rm.Fg);lit(u);for(const f of fs){fig(f,2);fig(f,1)}});
 // Gold runes under whoever you've picked, red under whoever you're aiming at.
 const dec=[];for(const f of fs){const w=f.b[2],X=f.b[0]+w/2+cx*-.3,Y=f.b[1]+f.b[3]-f.b[3]*.02,z=Math.min(f.foe?230:110,f.b[3]*(f.foe?.5:.36));for(const[k,c]of[[f.sel,[1,.78,.36]],[f.aim,f.heal?[.4,1,.45]:[1,.3,.18]]])if(k>.01)dec.push({t:12,x:X,y:Y,r:z*(1.15-.15*k),ry:z*.3,a:0,c,al:k*.95,k:.5,s:0,add:1})}
 for(const b of S.beams?.()||[]){const c=b.c,h0=b.h,y=b.y-oy,pu=.85+.15*Math.sin(t*1.6+b.x);dec.push({t:13,x:b.x,y,r:b.w*.75,ry:h0,a:0,c,al:.7*pu*b.k,k:.5,s:0,add:1},{t:13,x:b.x,y,r:b.w*.34,ry:h0*.8,a:0,c,al:.9*pu*b.k,k:.5,s:0,add:1});if(Math.random()<dt*.012*b.k)add("star",{x:b.x+R(-.5,.5)*b.w,y:y-R(0,40),vy:R(-.16,-.05),r:R(4,11),a:0,c:0,col:b.hex,life:R(900,2000)})}
 parts(dec,t,1);use(P.fig,u=>{g.bindVertexArray(mesh);for(const f of fs)fig(f,0)});
 for(const p of L){p.age+=dt;p.vx*=1-p.dr*dt;p.vy*=1-p.dr*dt;p.vy+=p.gy*dt;p.x+=p.vx*dt+(p.sw?Math.sin(now*.0011*p.sw+p.s*9)*.02*p.sw*dt:0);p.y+=p.vy*dt;if(p.along&&(p.vx||p.vy))p.a=Math.atan2(p.vy,p.vx);else p.a+=p.va*dt}L=L.filter(p=>p.age<p.life&&p.y<H+60);parts(L,t);
 g.disable(g.BLEND);g.bindVertexArray(null);const q=QS[Q],pass=(p,to,f)=>{g.bindFramebuffer(g.FRAMEBUFFER,to?to.f:null);g.viewport(0,0,to?to.w:cv.width,to?to.h:cv.height);use(p,u=>{g.uniform2f(u.R,W,H);f(u)});g.drawArrays(g.TRIANGLES,0,3)};
 if(q.b){pass(P.pre,F.b1,u=>bind(u.T,0,F.a.t));pass(P.blur,F.b1x,u=>{bind(u.T,0,F.b1.t);g.uniform2f(u.d,1,0)});pass(P.blur,F.b1,u=>{bind(u.T,0,F.b1x.t);g.uniform2f(u.d,0,1)});pass(P.blur,F.b2x,u=>{bind(u.T,0,F.b1.t);g.uniform2f(u.d,2,0)});pass(P.blur,F.b2,u=>{bind(u.T,0,F.b2x.t);g.uniform2f(u.d,0,1.6)})}
 const KK=new Float32Array(12);for(const s of shocks)s.age+=dt;shocks=shocks.filter(s=>s.age<460);shocks.forEach((s,i)=>{const k=s.age/460;KK.set([s.x,s.y,20+k*330,s.s*2.2*(1-k)*(1-k)],i*4)});zoom*=Math.pow(.994,dt);if(wash)wash.a=Math.max(0,wash.a-dt/700);
 const it=S.intro?Math.max(0,1-(now-S.t0)/1300):0,iz=it*it*(3-2*it);pass(P.end,null,u=>{bind(u.T,0,F.a.t);bind(u.B1,1,F.b1.t);bind(u.B2,2,F.b2.t);g.uniform4fv(u.K,KK);g.uniform1f(u.bl,q.b);g.uniform1f(u.ca,zoom*.1);g.uniform1f(u.t,t);const b0=S.boss(),b=b0&&[b0[0],b0[1]-oy];g.uniform3f(u.cam3,zoom>.002?zx:b?b[0]:W/2,zoom>.002?zy:b?b[1]:H*.35,1+zoom+iz*.28);g.uniform4f(u.wash,...(wash?[...wash.c,wash.a]:[0,0,0,0]))});
 S.pre=0;if(!S.on){S.on=1;S.box.classList.add("gl")}}
function parts(l,t,plain){let n=0;for(const p of l){if(n>=MAXP)break;const k=plain?p.k:p.age/p.life,f=plain?1:Math.min(1,p.fin?k/p.fin:1)*Math.min(1,(1-k)*(p.fin>.2?3:1.8)),z=plain?1:mix(p.g0,p.g1,p.g0!==1?1-(1-k)**3:k);let al=p.al*f*(plain?1:p.c[3]);if(p.flick)al*=R(.5,1.1);if(p.blink)al*=.35+.65*Math.max(0,Math.sin(p.age*.003+p.s*9));const o=n++*12;PB[o]=p.x;PB[o+1]=p.y;PB[o+2]=p.r*z;PB[o+3]=(p.ry??p.r)*z;PB[o+4]=p.c[0];PB[o+5]=p.c[1];PB[o+6]=p.c[2];PB[o+7]=p.add?-al:al;PB[o+8]=p.a;PB[o+9]=p.t;PB[o+10]=k;PB[o+11]=p.s}
 if(!n)return;g.useProgram(P.part.p);const u=P.part.u;g.uniform2f(u.R,W,H);g.uniform1f(u.t,t);g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,NT);g.uniform1i(u.N,1);g.bindVertexArray(pv);g.bindBuffer(g.ARRAY_BUFFER,pb);g.bufferSubData(g.ARRAY_BUFFER,0,PB,0,n*12);g.drawArraysInstanced(g.TRIANGLE_STRIP,0,4,n)}
function off(){if(raf)cancelAnimationFrame(raf);raf=0;if(live){live.box.classList.remove("gl");removeEventListener("pointermove",live.mv);live=null}oy=0;cv?.remove();L=[];lights=[];shocks=[];later=[];zoom=shake=0;wash=null}
const figOf=e=>{for(const[i,f]of live.figs)if(e.contains(i))return f};
window.STAGE={get on(){return!!live&&!!live.on},rooms:ROOMS,off,
 // box: what it sits behind. room: a name from ROOMS. src: the room's picture. sel: which pictures in the box are standing in it.
 show(box,{room,src,sel,foc=[.5,.5],dark=.85,ground,intro=0,boss,page,cut,beams,gain=1}){if(still||window.__noGL)return false;
  // The same room drawn again, as when a menu refreshes: carry on without a blink.
  if(live&&page&&live.page&&live.src===src){const on=live.on;live.box=box;live.figs=new Map([...live.figs].map(([e,f])=>[[...box.querySelectorAll(sel||"i.none")].find(x=>x.src===e.src)||e,f]));Object.assign(live,{sel,ground:ground||(()=>H*.5),boss:boss||(()=>null),cut,beams});if(on)box.classList.add("gl");return true}
  try{off();if(!g)init();const rm={...(ROOMS[room]||ROOMS.lair)};rm.gain*=gain;rm.K=hex(rm.key).slice(0,3);rm.Fg=hex(rm.fog).slice(0,3);rm.Ti=rm.tint?hex(rm.tint).slice(0,3):[1,1,1];
   const img=new Image;img.onload=()=>{img.ready=1};img.src=src;cv.classList.toggle("pg",!!page);cv.style.maskImage=cv.style.webkitMaskImage="";(page?document.body:box).prepend(cv);live={box,page,cut,beams,src,room:rm,img,sel,foc,dark,ground:ground||(()=>H*.5),boss:boss||(()=>null),figs:new Map,shots:[],t0:performance.now(),last:performance.now(),mx:0,my:0,tx:0,ty:0,hz:0,am:0,foot:H*.6,fa:16,fn:0,pre:1,intro};size();
   live.mv=e=>{if(live&&e.pointerType!=="touch"){live.tx=e.clientX/W*2-1;live.ty=e.clientY/H*2-1}};addEventListener("pointermove",live.mv,{passive:true});for(let i=0;i<46;i++){air(70);}for(const p of L)p.age=R(0,p.life*.6),p.y=p.y<0?R(0,H*.6):p.y;raf=requestAnimationFrame(draw);return true}catch(e){console.warn("Battlefield off:",e.message);try{off()}catch(_){}g=null;cv=null;P={};F={};tex=new Map;window.__noGL=1;return false}},
 fx(kind,x,y,s=1){if(!live||!K[kind])return false;K[kind](x,y-oy,s*Math.min(1,W/900+.25));return true},
 shot:(...a)=>live&&shot(...a),can:k=>!!SHOT[k],
 // Someone winds up: a circle of light under their feet in the colour of the spell.
 cast(el,kind){if(!live)return;const f=figOf(el);if(!f?.b)return;const c=SHOT[kind]?.[2];if(!c)return;const[x,y,w,h]=f.b,X=x+w/2,Y=y+h;add("rune",{x:X,y:Y-4,a:0,r:Math.min(190,h*.4),ry:Math.min(190,h*.4)*.29,g0:.35,col:c,life:760});for(let i=0;i<14;i++)add("glow",{x:X+R(-.5,.5)*Math.min(w,h*.7),y:Y-R(0,20),vy:R(-.28,-.1),r:R(3,8),col:c,life:R(360,640)});light(X,Y-h*.4,c,h*.9,560,.85)},
 hit(el,col,hard,dir=1){if(!live)return;const f=figOf(el);if(!f)return;f.fl=hard?1:.75;f.fc=hex(col).slice(0,3);f.lv+=dir*(hard?.0021:.0011);f.sqv+=hard?.0005:.0002;if(hard){shake=Math.max(shake,13);zoom=.045;zx=f.b[0]+f.b[2]/2;zy=f.b[1]+f.b[3]/2;shock(zx,zy,16)}},
 wash(c,a){if(live)wash={c:hex(c).slice(0,3),a}},light,
 // The boss lunges at the camera as you pull.
 punch(x,y,k=.16){if(!live)return;zoom=k;zx=x;zy=y-oy;shock(x,y-oy,22);shake=12;light(x,y-oy,live.room.key,700,600,1.6)},
 burst(x,y,col){if(!live)return;y-=oy;out(60,"streak",x,y,.9,()=>({r:R(10,30),ry:R(1.5,3),along:1,gy:.0007,dr:.0014,col:pick([col,"#fff3cf","#ffcf6b"]),life:R(700,1500)}));out(40,"star",x,y,.5,()=>({r:R(6,18),dr:.001,gy:.0003,col:pick([col,"#fff3cf"]),life:R(900,1900)}));light(x,y,col,live.beams?340:600,1400,live.beams?.7:1.4);shock(x,y,live.beams?10:20)},
 quality:()=>Q,frame:()=>live?.fa}})();
