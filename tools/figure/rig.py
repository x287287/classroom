"""人物骨架：排姿勢（單位：身高約 100，x 向前、y 向上、z 往人的右手邊），算出關節後交給 render.c 算圖。"""
import numpy as np, subprocess, os
from PIL import Image
D=os.path.dirname(os.path.abspath(__file__)); BIN='/tmp/figrender'
A=np.array; UP=A([0,1.,0])
def build():
    subprocess.run(['gcc','-O3','-march=native','-ffast-math','-fopenmp',D+'/render.c','-o',BIN,'-lm'],check=True)
def rot(yaw=0,pitch=0,roll=0):
    """yaw 往人的左邊轉、pitch 往前傾、roll 往右邊歪（度）"""
    y,p,r=np.radians([yaw,pitch,roll]); cy,sy,cp,sp,cr,sr=np.cos(y),np.sin(y),np.cos(p),np.sin(p),np.cos(r),np.sin(r)
    Y=A([[cy,0,sy],[0,1,0],[-sy,0,cy]]); P=A([[cp,sp,0],[-sp,cp,0],[0,0,1]]); R=A([[1,0,0],[0,cr,-sr],[0,sr,cr]]); return Y@P@R
def nrm(v): return v/(np.linalg.norm(v)+1e-9)
def ik(a,b,l1,l2,pole):
    """兩節骨頭：pole 是關節（手肘、膝蓋）要彎向的方向"""
    d=b-a; L=np.linalg.norm(d); m=(l1+l2)*.997
    if L>m: b=a+d/L*m; d=b-a; L=m
    u=d/(L+1e-9); q=np.clip((l1*l1-l2*l2+L*L)/(2*L+1e-9),-l1,l1); h=np.sqrt(max(0,l1*l1-q*q)); p=pole-u*np.dot(pole,u); return a+u*q+nrm(p)*h,b
BASE=dict(who=0, x=0,y=46.8,z=0, yaw=0,lean=0,roll=0,           # 骨盆位置和方向
  bend=0,twist=0,side=0,                                         # 上半身再彎、扭轉、側彎
  nod=0,turn=0,tip=0,                                            # 頭：點頭、轉頭、歪頭（以身體方向為準）
  hipdir=0,
  hl=(3,-33,-13.5),hr=(3,-33,13.5),                              # 手：以肩膀中心為原點、跟著上半身
  el=(-1,-.35,-.55),er=(-1,-.35,.55),                            # 手肘朝向（跟著上半身）
  hwl=0,hwr=0,                                                   # 手的座標改用：0 上半身、1 世界、2 頭
  pl=None,pr=None,fl=None,fr=None,                               # 手掌朝向（法線的反方向＝掌心）、手指方向；None 自動
  cl=.55,cr=.55,sl=.25,sr=.25,                                   # 手指彎曲、張開
  al=(0,4.6,-5),ar=(0,4.6,5),tl=0,tr=0,kl=(1,.1,-.12),kr=(1,.1,.12),ydl=None,ydr=None, # 腳踝位置（世界）、腳尖下壓角度、膝蓋朝向、腳的方向
  brow=0,browy=0,eye=1,sqz=0,mcur=0,mopen=0,mw=1.5,look=0,sweat=0,belt=0,phone=0,
  hb=1.09,limb=1,style=-1,slv=-1,lng=-1,belly=0,glass=0,helm=-1,burn=0,flush=0,cshirt=-1,cpants=-1,chair=-1,cshoe=-1,chelm=-1,seat=0,bsh=0,blp=0,  # seat 汽車後座；bsh 肩帶 1 勒脖子 2 正確 3 夾手臂下；blp 腰帶 1 肚子 2 大腿； 角色外觀（-1 用 who 的預設；limb 是手腳長度的倍數，嬰幼兒用）
  spin=(0,0,0),lift=(0,0,0))                                     # 全身再轉（躺下、翻滾）和平移
FACE=dict(firm=dict(brow=.12,mcur=0,mw=1.3),worry=dict(brow=.75,browy=.25,mcur=-.8,mw=1.4),tense=dict(brow=.6,browy=.4,eye=1.12,mopen=1.0,mw=1.0),
  wow=dict(brow=.3,browy=.9,eye=1.15,mopen=1.25,mw=1.1),shout=dict(brow=.5,browy=.3,eye=.95,mopen=2.0,mw=1.9),hurt=dict(brow=.9,browy=-.5,sqz=1,mopen=1.5,mw=1.9),
  cough=dict(brow=.9,browy=-.5,sqz=1,mopen=.9,mw=1.0),think=dict(brow=.45,browy=.35,mcur=-.4,mw=1.0,look=.9),relief=dict(brow=.5,browy=.35,eye=.86,mopen=.55,mw=.8),talk=dict(brow=.45,browy=.2,mopen=1.0,mw=1.3))
def pose(**k):
    p=dict(BASE); f=k.pop('face',None)
    if f: p.update(FACE[f])
    p.update(k); return p
def world(p):
    """把手的位置和方向換算成世界座標，這樣不同座標方式的姿勢也能平順內插"""
    q=dict(p); q['spin']=q['lift']=(0,0,0); V=solve(q,0); o=dict(p); o.update(hwl=1,hwr=1,hl=tuple(V[12]),hr=tuple(V[16]),fl=tuple(V[13]),fr=tuple(V[17]),pl=tuple(-V[14]),pr=tuple(-V[18])); return o
def lerp(a,b,t):
    if t<=0: return a
    if t>=1: return b
    a,b=world(a),world(b)
    o={}
    for k in BASE:
        u,v=a[k],b[k]
        if k in('hb','limb','style','slv','lng','belly','glass','helm','burn','cshirt','cpants','chair','cshoe','chelm','seat','bsh','blp','who','sqz','hwl','hwr','belt','phone','sweat'): o[k]=u if t<.5 else v
        elif u is None or v is None: o[k]=(u if t<.5 else v)
        else: o[k]=tuple(A(u,float)*(1-t)+A(v,float)*t) if np.ndim(u) else u*(1-t)+v*t
    return o
def solve(p,look=-9):
    RP=rot(p['yaw'],p['lean'],p['roll']); RC=RP@rot(p['twist'],p['bend'],p['side']); P=A([p['x'],p['y'],p['z']],float)
    C=P+RP@A([0,9.,0])+RC@A([0,18.,0]); RH=RC@rot(p['turn']+(0 if any(p['spin']) else look),p['nod'],p['tip']); hc=C+RC@A([.6,5.2,0])+RH@A([.8,11.2*(1+(p['hb']/1.09-1)*.9),0])
    ga=1.0 if p['who']!=2 else 1.12; J={}; m=p['limb']
    for s,z in(('l',-1),('r',1)):
        S=C+RC@A([-.2,-2.7,z*8.3*ga]); w=p['hw'+s]; t=A(p['h'+s],float); T=t if w==1 else hc+RH@t if w==2 else C+RC@t
        E,W=ik(S,T,15.*m,13.5*m,RC@A(p['e'+s],float)); fd=nrm(A(p['f'+s],float)) if p['f'+s] is not None else nrm(W-E)
        if p['f'+s] is not None and w!=1: fd=(RH if w==2 else RC)@fd
        if p['p'+s] is not None: up=-A(p['p'+s],float); up=up if w==1 else (RH if w==2 else RC)@up
        else: up=RC@A([.25,.1,z*1.])                                     # 自然垂手：掌心朝身體
        up=nrm(up-fd*np.dot(up,fd)); J[s]=(S,E,W,(W,fd,up,np.cross(fd,up)))
        H=P+RP@A([0,-1.,z*4.4]); N=A(p['a'+s],float); kp=rot(p['yaw'])@A(p['k'+s],float); K,N=ik(H,N,21.*m,20.5*m,kp); u=nrm(N-H); kp=kp-u*np.dot(kp,u); n=nrm(N-K); J['n'+s]=nrm(kp-n*np.dot(kp,n))
        yd=p['yd'+s] if p['yd'+s] is not None else p['yaw']-z*6; RF=rot(yd,p['t'+s],0); J['g'+s]=(H,K,N,(N,RF[:,0],RF[:,1],RF[:,2]))
    fr=lambda o,R:[o,R[:,0],R[:,1],R[:,2]]
    V=fr(P,RP)+fr(C,RC)+fr(hc,RH)+list(J['l'][3])+list(J['r'][3])+list(J['gl'][3])+list(J['gr'][3])+[J['l'][0],J['l'][1],J['l'][2],J['r'][0],J['r'][1],J['r'][2],*J['gl'][:3],*J['gr'][:3],J['nl'],J['nr']]
    V=[A(v,float) for v in V]
    if any(p['spin']) or any(p['lift']):
        R=rot(*p['spin']); isdir=[i%4!=0 for i in range(28)]+[False]*12+[True]*2; V=[R@v if d else R@v+A(p['lift'],float) for v,d in zip(V,isdir)]
    return V
def pack(p,cam):
    V=solve(p); f=[p['cl'],p['cr'],p['sl'],p['sr'],p['who'],p['brow'],p['browy'],p['eye'],p['sqz'],p['mcur'],p['mopen'],p['mw'],p['belt'],p['phone'],0,np.radians(cam['yaw']),np.radians(cam['pitch']),cam['cx'],cam['cy'],cam['scale'],p['look'],p['sweat'],p['hb'],w if (w:=p['style'])>=0 else {0:0,1:1,2:0}[p['who']],p['slv'],p['lng'] if p['lng']>=0 else p['who']!=0,p['belly'],p['glass'],p['helm'] if p['helm']>=0 else p['who']==2,p['burn'],p['flush'],p['cshirt'],p['cpants'],p['chair'],p['cshoe'],p['chelm'],p['seat'],p['bsh'],p['blp']]
    return np.concatenate([np.concatenate(V),f]).astype(np.float32)
def render(poses,W,H,yaw=35,pitch=7,cx=None,cy=-6,scale=2.,ss=3):
    cam=dict(yaw=yaw,pitch=pitch,cx=-W/2/scale if cx is None else cx,cy=cy,scale=scale)
    b=np.array([len(poses),W,H,ss],np.int32).tobytes()+b''.join(pack(p,cam).tobytes() for p in poses)
    r=subprocess.run([BIN],input=b,stdout=subprocess.PIPE,check=True).stdout
    return np.frombuffer(r,np.uint8).reshape(len(poses),H,W,4)
def sheet(fr,cols,path,bg=(247,236,214)):
    n,h,w,_=fr.shape; rows=-(-n//cols); o=Image.new('RGB',(w*cols,h*rows),bg)
    for i,f in enumerate(fr): im=Image.fromarray(f); o.paste(im,(i%cols*w,i//cols*h),im)
    o.save(path)
