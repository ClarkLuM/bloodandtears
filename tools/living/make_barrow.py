import cv2,numpy as np,subprocess,sys
A=cv2.imread('../../public/art/dungeons/barrow.webp');W,H=1600,672;S=2
img=cv2.resize(A,(W,H),interpolation=cv2.INTER_LANCZOS4)
blur=cv2.GaussianBlur(img,(0,0),1.6);img=cv2.addWeighted(img,1.35,blur,-.35,0)
def poly(p,sig):
    m=np.zeros((H,W),np.uint8);cv2.fillPoly(m,[np.array(p,np.int32)*S],255,cv2.LINE_AA);return cv2.GaussianBlur(m,(0,0),sig).astype(np.float32)/255
tower=[(72,0),(345,0),(352,15),(340,95),(335,175),(345,230),(250,236),(252,292),(262,336),(30,336),(52,300),(66,190),(82,95),(76,50)]
ground=[(245,238),(350,230),(440,245),(470,290),(560,262),(640,235),(800,240),(800,336),(300,336),(345,300),(300,275),(250,262)]
pillar=[(425,0),(648,0),(640,20),(575,65),(588,190),(585,262),(612,285),(600,300),(505,300),(488,250),(494,150),(488,62),(440,45)]
statue=[(655,0),(800,0),(800,336),(700,336),(682,262),(700,235),(640,165),(617,120),(622,70),(650,40)]
back=[(575,40),(662,20),(700,150),(705,250),(580,262)]
lant=[(425,215),(455,192),(490,212),(490,290),(445,290)]
hard=[poly(p,1.5) for p in (tower,ground,pillar,statue,back,lant)]
solid=np.maximum.reduce(hard)
depth=np.zeros((H,W),np.float32)
for p,d in ((back,.35),(tower,.45),(ground,.6),(lant,.62),(pillar,.75),(statue,1.)):
    m=poly(p,10);depth=depth*(1-m)+d*m
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
rng=np.random.default_rng(4)
def noise(w,h,oct=5):# tiles sideways
    o=np.zeros((h,w),np.float32);a=1
    for k in range(oct):
        n=2**(k+1);g=rng.random((max(2,n*h//w+2),n)).astype(np.float32);g=np.concatenate([g,g[:,:1],g[:,1:3]],1)
        big=cv2.resize(g,(int(w*(n+3)/n),h),interpolation=cv2.INTER_CUBIC)[:, int(w*.5/n):int(w*.5/n)+w];o+=a*big;a*=.55
    o-=o.min();return o/o.max()
q=4;w4,h4=W//q,H//q
# seamless: blend the wrap
def tile(n):
    k=60;f=np.linspace(0,1,k,dtype=np.float32)[None];n=n.copy();n[:,-k:]=n[:,-k:]*(1-f)+n[:,:k][:, :]*f*0+n[:,-k:]*0+ (n[:,:k][:, ::-1])*f if False else n[:,-k:]*(1-f)+n[:,:1]*f;return n
N1,N2=tile(noise(w4,h4)),tile(noise(w4,h4))
sky=cv2.resize(1-solid,(w4,h4),interpolation=cv2.INTER_AREA);sky=cv2.GaussianBlur(sky,(0,0),3.2)*np.clip(cv2.resize(1-solid,(w4,h4),interpolation=cv2.INTER_AREA)*1.6,0,1)
yv=np.linspace(0,1,h4,dtype=np.float32)[:,None]
low=np.clip((yv-.62)/.3,0,1)*(1-cv2.resize(poly(statue,6),(w4,h4))*.8)
lights=[(279,205,26,1.),(322,222,14,.6),(470,232,30,1.),(598,216,16,.7)]
F=int(sys.argv[1]) if len(sys.argv)>1 else 192;FPS=24
glow=[]
for x,y,r,a in lights:
    d=((xx-x*S)**2+((yy-y*S)*1.15)**2);g=a*(np.exp(-d/(2*(r*S)**2))*.55+np.exp(-d/(2*(r*S*.35)**2))*.6);glow.append(cv2.resize(g,(w4,h4),interpolation=cv2.INTER_AREA))
motes=rng.random((46,5))
def frame(i):
    t=i/F;ph=2*np.pi*t
    dx=(depth-.45)*9*np.sin(ph);dy=(depth-.45)*2.5*np.sin(ph+1.1)
    z=1.012+.006*np.sin(ph-.6)
    mx=(xx-W/2)/z+W/2-dx;my=(yy-H/2)/z+H/2-dy
    f=cv2.remap(img,mx.astype(np.float32),my.astype(np.float32),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    a=np.roll(N1,int(round(w4*t)),1);b=np.roll(N2,-int(round(w4*t)),1)
    fog=np.clip((a*.6+b*.55)-.42,0,1)*1.5
    al=np.clip(fog*(sky*.62+low*.4),0,.7)
    al=cv2.resize(al,(W,H),interpolation=cv2.INTER_CUBIC)[...,None]
    f=f.astype(np.float32);f=f*(1-al)+np.array([205,178,182],np.float32)*al
    g=np.zeros((h4,w4),np.float32)
    for k,G in enumerate(glow):
        fl=.72+.16*np.sin(ph*(5+k)+k*2)+.12*np.sin(ph*(11+2*k)+k);g+=G*fl
    g=cv2.resize(g,(W,H),interpolation=cv2.INTER_LINEAR)[...,None]
    f+=g*np.array([150,205,255],np.float32)*.62
    for m in motes:
        u=(m[2]+t*(1 if m[3]>.4 else 2))%1;x=(m[0]*W+18*np.sin(ph+m[4]*6));y=H*(1.03-u*1.1)
        s=np.sin(np.pi*u)*(.35+.65*m[3]);cv2.circle(f,(int(x*8),int(y*8)),int((1.1+1.6*m[4])*8),(170*s+f[min(H-1,max(0,int(y))),min(W-1,max(0,int(x))),0]*(1-s),205*s+60*(1-s),235*s+60*(1-s)),-1,cv2.LINE_AA,3)
    return np.clip(f,0,255).astype(np.uint8)
if __name__=='__main__':
    if len(sys.argv)>2:
        cv2.imwrite('t.png',np.vstack([frame(int(k*F/3)) for k in range(3)]));m=(solid*255).astype(np.uint8);cv2.imwrite('mask.png',m);sys.exit()
    p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-c:v','libx264','-crf','12','-preset','veryfast','-pix_fmt','yuv420p','master.mp4'],stdin=subprocess.PIPE)
    for i in range(F):p.stdin.write(frame(i).tobytes())
    p.stdin.close();p.wait();cv2.imwrite('poster.png',frame(0))
