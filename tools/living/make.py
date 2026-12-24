import cv2,numpy as np,subprocess,sys
N=sys.argv[1];D='../../public/art/dungeons/'
A=cv2.imread(D+N+'.webp');
if N=='onyxia':A=A[2:326,2:798]
H0,W0=A.shape[:2];W=1600;S=W/W0;H=int(round(H0*S/2))*2
img=cv2.resize(A,(W,H),interpolation=cv2.INTER_LANCZOS4)
img=cv2.bilateralFilter(img,5,14,3);b=cv2.GaussianBlur(img,(0,0),1.8);img=cv2.addWeighted(img,1.4,b,-.4,0)
if N=='hyjal':
    g=cv2.cvtColor(img,cv2.COLOR_BGR2GRAY)[...,None].astype(np.float32);f=img.astype(np.float32);f=g+(f-g)*.8;img=np.clip(f*np.array([1.04,.93,.9],np.float32),0,255).astype(np.uint8)
def poly(p,sig):
    m=np.zeros((H,W),np.uint8);cv2.fillPoly(m,[np.int32(np.array(p,np.float32)*S)],255,cv2.LINE_AA);return cv2.GaussianBlur(m,(0,0),sig).astype(np.float32)/255
yy,xx=np.mgrid[0:H,0:W].astype(np.float32);X,Y=xx/S,yy/S
G=lambda x,y,rx,ry:np.exp(-(((X-x)/rx)**2+((Y-y)/ry)**2)/2).astype(np.float32)
rng=np.random.default_rng(7);q=4;w4,h4=W//q,H//q
def noise(oct=5):
    o=np.zeros((h4,w4),np.float32);a=1
    for k in range(oct):
        n=2**(k+1);g=rng.random((max(2,n*h4//w4+2),n)).astype(np.float32);g=np.concatenate([g,g[:,:3]],1)
        big=cv2.resize(g,(int(w4*(n+3)/n),h4),interpolation=cv2.INTER_CUBIC);o+=a*big[:,int(w4*.5/n):int(w4*.5/n)+w4];a*=.55
    o-=o.min();o/=o.max();f=np.linspace(0,1,60,dtype=np.float32)[None];o[:,-60:]=o[:,-60:]*(1-f)+o[:,:1]*f;return o
N1,N2=noise(),noise()
sm=lambda m,s=2.5:cv2.GaussianBlur(cv2.resize(m,(w4,h4),interpolation=cv2.INTER_AREA),(0,0),s)
F=192;FPS=24
if N=='onyxia':
    o=lambda P:[(x-2,y-2) for x,y in P]
    dragon=o([(415,0),(600,0),(622,52),(604,62),(616,95),(628,130),(604,150),(600,176),(622,148),(650,128),(685,138),(695,112),(742,100),(750,75),(715,40),(760,52),(800,90),(800,336),(430,336),(422,292),(406,287),(426,210),(438,182),(460,152),(455,132),(430,142),(415,100),(440,115),(428,85),(430,45),(410,25)])
    cliff=o([(0,150),(110,148),(200,133),(250,126),(335,140),(312,172),(272,205),(228,222),(236,300),(242,336),(0,336)]);far=o([(0,50),(75,40),(110,60),(138,100),(110,150),(0,160)]);rock=o([(243,312),(312,273),(420,290),(440,336),(230,336)]);men=o([(85,146),(92,120),(160,108),(208,74),(245,84),(292,78),(312,98),(340,113),(335,142)])
    solid=np.maximum.reduce([poly(dragon,2),poly(cliff,3)*.9,poly(rock,3),poly(far,5)*.45,poly(men,4)*.55]);dr=poly(dragon,9)
    depth=np.maximum.reduce([poly(cliff,12)*.45,poly(rock,12)*.7,dr*.85]);fogw=np.clip(1-sm(solid),0,1)*.6+np.clip((sm(Y/H0*1.)-.7)/.3,0,1)*.28
    fogc=np.array([150,205,128],np.float32)
    glows=[(sm(G(293,70,62,52),1)*(1-.75*sm(poly(men,1),1)),np.array([90,235,150],np.float32)*.34,lambda p:.55+.35*np.sin(p-.5)+.08*np.sin(5*p)),
      (sm(G(476,43,5,4)+.35*G(476,43,16,12)+.5*G(438,46,4,3),.6),np.array([255,250,190],np.float32)*.75,lambda p:.55+.3*np.sin(2*p+.8)),
      (sm((G(452,88,26,12)+G(486,190,30,95)*.75)*dr,1.5),np.array([30,120,255],np.float32)*.62,lambda p:max(0,np.sin(p-.9))**3*(1+.1*np.sin(23*p))),
      (sm(G(520,345,220,48)+G(90,345,140,40)*.6,2),np.array([25,95,230],np.float32)*.34,lambda p:.65+.2*np.sin(3*p)+.12*np.sin(7*p+1))]
    chest=G(490,215,48,70)*dr;head=G(475,55,80,55)*dr;mane=G(590,95,42,50)*dr;wing=G(745,190,60,85)*dr
    def warp(p):
        br=np.sin(p-1.2);dx=(depth-.35)*7*np.sin(p);dy=(depth-.35)*2*np.sin(p+1)
        dx=dx+chest*(X-490)/48*5.5*br+head*4.5*np.sin(p-.7)+mane*5*np.sin(2*p+Y*.05)+wing*3*np.sin(p+.6)
        dy=dy+chest*(Y-215)/70*2.2*br-head*5*np.sin(p-1.1)+mane*3*np.sin(2*p+X*.05+1)-wing*5*np.sin(p-.3);return dx,dy
    parts=[('ember',60)]
else:
    fg=[(0,190),(90,150),(150,120),(187,135),(110,192),(62,236),(126,240),(152,300),(152,336),(0,336)];bearA=[(352,225),(400,208),(414,250),(406,292),(368,292)];bearB=[(302,336),(308,290),(345,283),(362,310),(372,336)];plant=[(620,336),(640,262),(690,262),(715,336)];temple=[(655,190),(740,152),(800,185),(800,290),(618,290),(612,215)];shrine=[(155,155),(215,130),(262,170),(250,235),(150,240)]
    solid=np.maximum.reduce([poly(fg,3),poly(bearA,2),poly(bearB,2),poly(plant,3)*.7,poly(temple,4)*.75,poly(shrine,3)*.7])
    canopy=np.clip((95-Y)/45,0,1)*np.clip((X-150)/60,0,1)*np.clip((755-X)/40,0,1);trunk=poly([(480,70),(575,70),(585,170),(480,170)],8);canopy=(canopy*(1-.8*trunk)).astype(np.float32)
    depth=np.maximum.reduce([poly(fg,14)*1.,poly(bearA,10)*.8,poly(bearB,10)*.9,poly(plant,10)*1.,np.clip((Y-150)/200,0,1).astype(np.float32)*.55])
    band=np.exp(-((Y-165)/42)**2).astype(np.float32)+.35*np.exp(-((Y-245)/30)**2).astype(np.float32);fogw=sm(band)*(1-sm(solid))*.62
    fogc=np.array([165,222,226],np.float32)
    rays=np.zeros((H,W),np.float32)
    for c,w,a in ((330,16,1),(395,9,.7),(440,22,.9),(610,15,.8),(660,26,1)):
        u=X+(Y-60)*.55-c;rays+=a*np.exp(-(u/w)**2/2)*np.clip((Y-55)/40,0,1)*np.clip((285-Y)/150,0,1)
    r1=sm(rays*(1-.5*solid),2);r2=np.roll(r1,14,1);col=np.array([120,215,240],np.float32)*.30
    water=np.zeros((h4,w4),np.float32);wm=sm(poly([(330,300),(420,285),(520,278),(600,290),(640,312),(620,336),(300,336)],8)*(1-poly(bearB,3))*(1-poly(plant,3)),1.5)
    glows=[(r1,col,lambda p:.55+.4*np.sin(p)),(r2,col,lambda p:.55-.4*np.sin(p)),(sm(G(470,115,60,40),2),np.array([150,230,245],np.float32)*.25,lambda p:.7+.25*np.sin(p+2))]
    def warp(p):
        dx=(depth-.3)*8*np.sin(p);dy=(depth-.3)*2*np.sin(p+1)
        dx=dx+canopy*(4.2*np.sin(p+X*.012)+1.6*np.sin(3*p+X*.05+Y*.04));dy=dy+canopy*(2*np.sin(2*p+X*.02)+1.1*np.sin(3*p+X*.06))
        pl=poly_pl*(4*np.sin(2*p+Y*.03));wv=wmF*1.8*np.sin(4*p+Y*.55);return dx+pl+wv,dy
    poly_pl=poly(plant,8);wmF=cv2.resize(wm,(W,H));parts=[('leaf',30),('mote',26)]
R={k:rng.random((n,6)) for k,n in parts}
def frame(i):
    t=i/F;p=2*np.pi*t;dx,dy=warp(p);z=1.016+.006*np.sin(p-.6)
    mx=((xx-W/2)/z+W/2-dx).astype(np.float32);my=((yy-H/2)/z+H/2-dy).astype(np.float32)
    f=cv2.remap(img,mx,my,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
    a=np.roll(N1,int(round(w4*t)),1);c=np.roll(N2,-int(round(w4*t)),1)
    fog=np.clip(a*.6+c*.55-.42,0,1)*1.5;al=cv2.resize(np.clip(fog*fogw,0,.6),(W,H),interpolation=cv2.INTER_CUBIC)[...,None]
    f=f*(1-al)+fogc*al
    L=np.zeros((h4,w4,3),np.float32)
    for g,col_,fn in glows:L+=g[...,None]*col_*fn(p)
    f+=cv2.resize(L,(W,H),interpolation=cv2.INTER_LINEAR)
    f=np.clip(f,0,255).astype(np.uint8)
    for m in R.get('ember',[]):
        k=1 if m[3]<.65 else 2;u=(m[2]+t*k)%1;x=(.05+m[0]*1.0)*W+(24*np.sin(p*k+m[4]*6)+60*u*(m[5]-.4));y=H*(1.04-u*(.55+.6*m[1]));s=np.sin(np.pi*min(1,u*1.05))**.7*(.55+.45*np.sin(p*9+m[4]*20)**2)
        r=.8+1.7*m[4]**2;o=f.copy() if False else None
        x0,y0=int(x),int(y)
        if 8<x0<W-8 and 8<y0<H-8:
            roi=f[y0-7:y0+8,x0-7:x0+8].astype(np.float32);d=(np.mgrid[-7:8,-7:8]**2).sum(0);roi+=s*(np.exp(-d/(2*r*r))[...,None]*np.array([90,190,255])+np.exp(-d/16)[...,None]*np.array([15,60,150])*.6);f[y0-7:y0+8,x0-7:x0+8]=np.clip(roi,0,255)
    for m in R.get('leaf',[]):
        k=1;u=(m[2]+t*k)%1;x=(.12+.85*m[0])*W-150*u+34*np.sin(p*2+m[4]*6);y=H*(.14+u*(.8));s=np.clip(min(u*8,(1-u)*6),0,1);sz=3.2+4.2*m[4]
        ov=f[max(0,int(y)-14):int(y)+14,max(0,int(x)-14):int(x)+14]
        if ov.shape[0]>20 and ov.shape[1]>20:
            o=ov.copy();cv2.ellipse(o,(14*8,14*8),(int(sz*8),int(sz*(.18+.42*abs(np.sin(p*3+m[5]*6)))*8)),np.degrees(p*2+m[5]*6+np.sin(p*2)*.8),0,360,[(28,72,92),(34,96,140),(40,120,170)][int(m[3]*3)],-1,cv2.LINE_AA,3);ov[:]=cv2.addWeighted(o,float(s*.9),ov,1-float(s*.9),0)
    for m in R.get('mote',[]):
        u=(m[2]+t)%1;x=m[0]*W+30*np.sin(p+m[4]*6);y=H*(.95-.6*m[1]-.18*u);s=np.sin(np.pi*u)*.8;x0,y0=int(x),int(y)
        if 8<x0<W-8 and 8<y0<H-8:
            d=(np.mgrid[-7:8,-7:8]**2).sum(0);roi=f[y0-7:y0+8,x0-7:x0+8].astype(np.float32)+s*np.exp(-d/(2*(1.1+m[4])**2))[...,None]*np.array([140,220,240]);f[y0-7:y0+8,x0-7:x0+8]=np.clip(roi,0,255)
    return f
if len(sys.argv)>2:cv2.imwrite(f't-{N}.png',np.vstack([frame(k) for k in (0,int(F*.39),int(F*.7))]));sys.exit()
p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-c:v','libx264','-crf','12','-preset','veryfast','-pix_fmt','yuv420p',f'm-{N}.mp4'],stdin=subprocess.PIPE)
for i in range(F):p.stdin.write(frame(i).tobytes())
p.stdin.close();p.wait();cv2.imwrite(f'p-{N}.png',frame(int(F*.39) if N=='onyxia' else 0))
