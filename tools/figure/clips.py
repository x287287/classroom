"""所有動作。每個動作是一個函式 f(u)→姿勢；u 是 0～1（循環動作頭尾相接）。"""
from rig import *
from math import sin,cos,pi,radians
T2=2*pi
def ez(x): x=min(1,max(0,x)); return x*x*(3-2*x)
def arm(side,a,fl,ab=3.5):
    """手臂：a 上臂往前擺的角度、fl 手肘彎的角度、ab 往外張開的距離"""
    z=-1 if side=='l' else 1; a1=radians(a); a2=radians(a+fl)
    return (-.2+15*sin(a1)+13.3*sin(a2),-2.7-15*cos(a1)-13.3*cos(a2),z*(8.3+ab))
def gait(u,run=0,slope=0,st=None,lean=None,**k):
    st=st or (16.5 if run else 10.8); S=.42 if run else .6; ph=u*T2
    def foot(p):
        v=(p/T2)%1
        if v<S:
            q=v/S; x=st-2*st*q; y=0; a=-16*(1-q/.15) if q<.15 else ((q-.65)/.35*42 if q>.65 else 0); r=max(0,a)
            y=9.0*sin(radians(r))*.62; x+=2.2*(1-cos(radians(r)))
        else:
            q=(v-S)/(1-S); e=q*q*(3-2*q); x=-st+2*st*e; a=42+(30 if run else 8)*sin(pi*min(1,q*1.5))-58*e; y=9*sin(radians(42))*.62*(1-q)**2+sin(pi*q**.8)*(13 if run else 4.6)
        return x-(1.5 if run else 0),4.6+y+slope*x*.85,a
    fl,fr=foot(ph+pi),foot(ph); bob=cos(2*ph-.6)*(-1.5 if run else -.8)
    le=(12 if run else 3) if lean is None else lean; sw=sin(ph+pi/2)
    A1,B1,C1=(46,-10,86) if run else (24,-3,16)
    hR=arm('r',B1-sw*A1,C1+(-sw*14 if run else max(0,-sw)*14),2 if run else 3); hL=arm('l',B1+sw*A1,C1+(sw*14 if run else max(0,sw)*14),2 if run else 3)
    return pose(y=(44.6 if run else 46.1)+bob-abs(slope)*2.2,lean=le*.7,bend=le*.4,yaw=sw*-(7 if run else 4),twist=sw*(16 if run else 9),z=sin(ph)*.7,al=(*fl[:2],-3.6),ar=(*fr[:2],3.6),tl=fl[2],tr=fr[2],
        ydl=-(-5),ydr=-5,hl=hL,hr=hR,el=(-1,-.2,-.25),er=(-1,-.2,.25),cl=1.35 if run else .7,cr=1.35 if run else .7,nod=-le*.55,turn=-sw*(8 if run else 4),**k)
def keys(u,ks):
    """關鍵姿勢之間平順內插。ks=[(時間, 姿勢), ...]"""
    if u<=ks[0][0]: return ks[0][1]
    for (a,p),(b,q) in zip(ks,ks[1:]):
        if u<=b: return lerp(p,q,ez((u-a)/(b-a)))
    return ks[-1][1]
def breathe(p,u,k=1.):
    b=sin(u*T2); q=dict(p); q['y']+=.25*b*k; q['bend']+=-.9*b*k; q['nod']+=.7*b*k; q['hl']=tuple(A(q['hl'],float)+A([0,.2*b*k,-.15*b*k])); q['hr']=tuple(A(q['hr'],float)+A([0,.2*b*k,.15*b*k]))
    if .46<u<.56 and not q['sqz']: q['eye']=.1
    return q
N=dict(hl=arm('l',2,12),hr=arm('r',-2,10),turn=-10)
stand=pose(face='worry',**N); firm=pose(face='firm',**N); relief=pose(face='relief',**N); wow=pose(face='wow',**N)
coughP=pose(face='cough',lean=12,bend=16,y=44,nod=14,hwr=2,hr=(13,-12,5),fr=(-.35,.8,-.4),pr=(-1,-.2,-.2),cr=1.2,hl=arm('l',22,50),al=(3,4.6,-5),ar=(-3,4.6,5))
def cough(u): p=dict(coughP); j=max(0,sin(u*T2*2))**2; p['bend']+=9*j; p['nod']+=8*j; p['y']-=.8*j; return p
shoutP=pose(face='shout',bend=-7,nod=-7,hwl=2,hwr=2,hl=(13.5,-9.5,-10.5),hr=(13.5,-9.5,10.5),fl=(.1,1,-.25),fr=(.1,1,.25),pl=(-.35,0,1),pr=(-.35,0,-1),cl=.35,cr=.35,sl=.2,sr=.2,el=(.2,-1,-.6),er=(.2,-1,.6),yaw=-14)
def shout(u): p=dict(shoutP); j=.5+.5*sin(u*T2); p['bend']-=3*j; p['nod']-=4*j; p['mopen']=1.5+.7*j; return p
feelP=pose(face='think',lean=6,bend=3,hwr=1,hr=(27,66,7),fr=(.15,1,0),pr=(-1,.1,0),cr=.12,sr=.35,er=(-.3,-1,.5),hl=arm('l',4,20),al=(4,4.6,-5),ar=(-3,4.6,5),turn=-6)
def feel(u): p=dict(feelP); h=A(p['hr'],float); h[1]+=4*sin(u*T2); h[0]-=.4*abs(sin(u*T2)); p['hr']=tuple(h); return p
recoilP=pose(face='wow',lean=-9,bend=-5,nod=8,y=43.5,x=-2,hl=(20,-6,-11),hr=(21,-10,10),fl=(.35,1,0),fr=(.35,1,0),pl=(1,0,.1),pr=(1,0,-.1),cl=.15,cr=.15,sl=.9,sr=.9,el=(-.3,-1,-.5),er=(-.3,-1,.5),al=(6,4.6,-5),ar=(-12,5.4,5),tr=10)
holdP=pose(face='firm',lean=5,bend=2,hwr=1,hr=(26,62,7),fr=(1,.1,0),pr=(0,0,-1),cr=1.2,er=(-.6,-1,.4),hl=arm('l',6,24),al=(6,4.6,-5),ar=(-5,4.6,5),turn=-6)
kneelP=pose(face='firm',y=22.5,x=-4,lean=30,bend=26,nod=-8,al=(12,4.6,-5),ar=(-17,5.5,6),tr=62,kl=(1,.7,-.1),kr=(1,-.3,.1),hwl=1,hwr=1,hl=(25,4.5,-5),hr=(26,4.5,6),fl=(1,-.25,.1),fr=(1,-.25,-.1),pl=(0,-1,0),pr=(0,-1,0),cl=.5,cr=.5,sl=.4,sr=.4,el=(-.6,.3,-1),er=(-.6,.3,1),turn=-4)
def push(u): p=dict(kneelP); d=1.8*sin(u*T2); p['hl']=(25+d,4.5,-5); p['hr']=(26-d,4.5,6); p['bend']+=1.5*sin(u*T2+1); return p
waveP=pose(face='talk',hwr=2,hr=(4.5,-10,13.5),fr=(-.45,1,-.05),pr=(0,0,-1),cr=.75,er=(.4,-1,.7),phone=1,hwl=1,hl=(15,92,-15),fl=(.1,1,-.1),pl=(1,0,.2),cl=.08,sl=1,el=(.2,-.5,-1),turn=-4)
def wave(u,f='talk'):
    p=dict(waveP); p.update(FACE[f]); s=sin(u*T2); p['hl']=(15-1.2*abs(s),92-1.5*abs(s),-15+5.5*s); p['fl']=(.1,1,.4*s); p['side']=1.2*s
    if f=='talk': p['mopen']=.35+.8*abs(sin(u*T2*2+.4))
    return p
bedP=pose(face='wow',y=9,lean=-6,bend=8,al=(38,6,-5),ar=(38,6,5),kl=(0,1,-.1),kr=(0,1,.1),hl=arm('l',-8,8,6),hr=arm('r',-8,8,6),turn=-16,yaw=-8)
ffP=pose(who=2,face='firm',hwl=1,hl=(17,92,-14),fl=(.1,1,0),pl=(1,0,.1),cl=.08,sl=1,el=(.2,-.5,-1),hr=arm('r',10,40))
def ffwave(u): p=dict(ffP); s=sin(u*T2); p['hl']=(17-abs(s),92-abs(s),-14+5*s); p['fl']=(.1,1,.4*s); return p
# ---- 低姿勢
def crouch(u,f='worry'):
    p=gait(u,st=8.6,lean=0); p.update(FACE[f]); s=sin(u*T2+pi/2)
    p.update(y=33.5+.5*cos(2*u*T2),x=-6,lean=38,bend=24,nod=-36,yaw=0,twist=0,hwl=1,hl=(24-3*s,48,-19),fl=(.75,.65,-.05),pl=(0,0,-1),cl=.15,sl=.6,el=(-.2,-1,-.3),hr=arm('r',22-s*9,64,1)); return p
def crawl(u,f='worry'):
    s=sin(u*T2); up=lambda q:max(0,cos(u*T2+q))*2.6
    return pose(face=f,y=24.2,x=-12,lean=66,bend=13,nod=-50,turn=-10,yaw=2*s,roll=2*s,hwl=1,hwr=1,hl=(20+6.5*s,2.4+up(pi),-7),hr=(20-6.5*s,2.4+up(0),7),fl=(1,-.06,-.1),fr=(1,-.06,.1),pl=(0,-1,0),pr=(0,-1,0),cl=.12,cr=.12,sl=.7,sr=.7,el=(.2,.2,-1),er=(.2,.2,1),
      al=(-33-5*s,3.4,-5),ar=(-33+5*s,3.4,5),tl=82,tr=82,kl=(1,-.6,0),kr=(1,-.6,0),ydl=0,ydr=0)
# ---- 停、躺、滾
def panic(u):
    s=sin(u*T2); c=cos(u*T2)
    return pose(face='hurt',yaw=-22+7*s,y=45.2+1.0*abs(c),lean=4,bend=4*c,side=5*s,nod=-4,tip=6*s,hl=(15+4*c,1+7*s,-17),hr=(15-4*c,1-7*s,17),fl=(.2,1,-.3),fr=(.2,1,.3),pl=(1,0,0),pr=(1,0,0),cl=.2,cr=.2,sl=1,sr=1,el=(-.2,-1,-.7),er=(-.2,-1,.7),
      al=(1,4.6+max(0,s)*7,-5.5),ar=(1,4.6+max(0,-s)*7,5.5),tl=max(0,s)*28,tr=max(0,-s)*28)
stopP=pose(face='tense',yaw=-16,y=45.6,lean=6,hl=(7,-24,-22),hr=(7,-24,22),fl=(.8,-.1,-.4),fr=(.8,-.1,.4),pl=(.2,-1,0),pr=(.2,-1,0),cl=.1,cr=.1,sl=.9,sr=.9,al=(3,4.6,-9),ar=(-3,4.6,9))
LY=29
kneel2=pose(face='hurt',y=26,x=-3,lean=26,bend=14,nod=-10,al=(-14,4,-5.5),ar=(-14,4,5.5),tl=72,tr=72,kl=(1,-.2,-.1),kr=(1,-.2,.1),ydl=0,ydr=0,hwl=1,hwr=1,hl=(22,20,-11),hr=(22,20,11),fl=(1,-.3,0),fr=(1,-.3,0),pl=(0,-1,0),pr=(0,-1,0),cl=.2,cr=.2,sl=.7,sr=.7,el=(-.5,.3,-1),er=(-.5,.3,1),spin=(LY*.5,0,0))
four=pose(face='hurt',y=21,x=-6,lean=70,bend=8,nod=-22,al=(-27,3.6,-5.5),ar=(-27,3.6,5.5),tl=84,tr=84,kl=(1,-.6,0),kr=(1,-.6,0),ydl=0,ydr=0,hwl=1,hwr=1,hl=(24,2.4,-12),hr=(24,2.4,12),fl=(1,0,0),fr=(1,0,0),pl=(0,-1,0),pr=(0,-1,0),cl=.12,cr=.12,sl=.7,sr=.7,el=(-.2,.3,-1),er=(-.2,.3,1),spin=(LY,0,0))
CENT=7.6
def lyb(**k):
    """趴著、雙手摀臉；座標以身體中軸高 CENT 為準"""
    d=dict(face='hurt',y=CENT,x=-22,lean=90,bend=0,nod=0,al=(-63.8,CENT-1.5,-4.6),ar=(-63.8,CENT-1.5,4.6),tl=88,tr=88,kl=(0,-1,-.1),kr=(0,-1,.1),ydl=0,ydr=0,
      hwl=2,hwr=2,hl=(12.0,-8.5,-6.8),hr=(12.0,-8.5,6.8),fl=(-.12,1,.42),fr=(-.12,1,-.42),pl=(-1,0,.15),pr=(-1,0,-.15),cl=.25,cr=.25,sl=.2,sr=.2,el=(.25,-1,-.35),er=(.25,-1,.35),spin=(LY,0,0)); d.update(k); return pose(**d)
prone=lyb(y=CENT+1,nod=-12)
def lie(u): return keys(u,[(0,stopP),(.3,kneel2),(.52,four),(.78,lyb(y=CENT+1.5,nod=-14,hwl=1,hwr=1,hl=(22,2.4,-13),hr=(22,2.4,13),fl=(1,0,0),fr=(1,0,0),pl=(0,-1,0),pr=(0,-1,0),el=(-.6,.4,-1),er=(-.6,.4,1))),(1,prone)])
def rolled(deg,p):
    """繞身體中軸滾 deg 度，同時往旁邊移動"""
    q=dict(p); R=rot(LY,0,deg); c=A([0,CENT+.6,0]); q['spin']=(LY,0,deg); q['lift']=tuple(c-R@c+rot(LY)@A([0,0,-deg/360*14.])); return q
def roll(u): a=u*360; f=(1-cos(radians(a)))/2; p=lyb(y=CENT+1-.4*f,nod=-12*(1-f)); return rolled(a,p)
suP=lyb(face='relief',y=CENT+.6,nod=4,hwl=0,hwr=0,hl=(9.5,-21,-5),hr=(9.5,-22,5),fl=(.1,-.35,1),fr=(.1,-.35,-1),pl=(-1,0,0),pr=(-1,0,0),cl=.4,cr=.4,el=(-.5,-.3,-1),er=(-.5,-.3,1))
def out(u): 
    p=keys(u,[(0,lyb(y=CENT+.6)),(.35,suP),(1,suP)]); 
    if u>.35: b=sin((u-.35)/.65*T2*2); p=dict(p); p['bend']-=1.2*b; p['hl']=tuple(A(p['hl'])+A([.5*b,0,0])); p['hr']=tuple(A(p['hr'])+A([.5*b,0,0]))
    return rolled(180,p)
def burnrun(u): return gait(u,run=1,face='hurt',lean=14)
tiredP=pose(face='hurt',y=41,x=-4,lean=30,bend=20,nod=-26,al=(5,4.6,-6),ar=(-4,4.6,6),hwl=1,hwr=1,hl=(9,28,-8),hr=(4,28,9),fl=(.4,-1,0),fr=(.4,-1,0),pl=(-1,-.3,0),pr=(-1,-.3,0),cl=.7,cr=.7,el=(-.6,0,-1),er=(-.6,0,1))
def tired(u): p=dict(tiredP); p['bend']+=3*sin(u*T2); p['nod']-=2.5*sin(u*T2); p['y']+=.4*sin(u*T2); return p
# ---- 緩降機（老師）
hangP=pose(who=1,face='tense',belt=1,y=46,lean=-5,bend=2,nod=6,hl=(23,0,-8),hr=(23,-5,8),fl=(.35,1,0),fr=(.35,1,0),pl=(1,0,0),pr=(1,0,0),cl=.1,cr=.1,sl=.6,sr=.6,el=(-.3,-1,-.6),er=(-.3,-1,.6),al=(9,8,-4.5),ar=(3,6,4.5),tl=22,tr=30,kl=(1,.2,0),kr=(1,.2,0))
def hang(u): p=dict(hangP); s=sin(u*T2); p['al']=(9+2*s,8,-4.5); p['ar']=(3-2*s,6,4.5); p['hl']=(22.5+.8*s,0,-8); p['hr']=(22.5-.8*s,-5,8); p['roll']=1.2*s; return p
landS=pose(who=1,face='relief',belt=1,**N)
def land(u): return keys(u,[(0,hangP),(.3,pose(who=1,face='relief',belt=1,y=37,lean=16,bend=8,nod=-10,hl=arm('l',34,40,6),hr=arm('r',24,40,6),al=(4,4.6,-6),ar=(-4,4.6,6))),(.75,landS),(1,landS)])
wearP=pose(who=1,face='firm',belt=1,hl=(9.5,-9,-5),hr=(10,-10,3),fl=(.2,.1,1),fr=(.2,.1,-1),pl=(-1,0,0),pr=(-1,0,0),cl=1,cr=1,el=(-.3,-1,-.8),er=(-.3,-1,.8),turn=-6)
dangP=pose(who=1,face='tense',belt=1,y=46,lean=-3,bend=4,nod=8,hl=(9.5,-3,-4),hr=(10,-8,3),fl=(-.1,1,.2),fr=(-.1,1,-.2),pl=(-1,0,0),pr=(-1,0,0),cl=1.2,cr=1.2,el=(-.2,-1,-.8),er=(-.2,-1,.8),al=(9,8,-4.5),ar=(3,6,4.5),tl=22,tr=30,kl=(1,.2,0),kr=(1,.2,0))
def dang(u): p=dict(dangP); s=sin(u*T2); p['al']=(9+2.2*s,8,-4.5); p['ar']=(3-2.2*s,6,4.5); p['roll']=1.5*s; return p
tst=pose(who=1,face='firm',**N)
tup=pose(who=1,face='firm',hl=(9,17,-17),hr=(9,17,17),fl=(0,1,.1),fr=(0,1,-.1),pl=(1,0,0),pr=(1,0,0),cl=.3,cr=.3,el=(-.2,-.6,-1),er=(-.2,-.6,1),nod=-6,turn=-8)
br=lambda p:(lambda u:breathe(p,u))
"""名稱: (函式, 格數, 每秒格數, 循環)"""
C=dict(
 idle=(br(stand),20,9,1),firm=(br(firm),20,9,1),relief=(br(relief),20,9,1),wow=(br(wow),20,9,1),
 walk=(lambda u:gait(u,face='worry'),20,0,1),run=(lambda u:gait(u,run=1,face='worry'),18,0,1),runcough=(lambda u:gait(u,run=1,face='cough'),18,0,1),
 up=(lambda u:gait(u,run=1,slope=.52,st=12.5,lean=14,face='tense'),18,0,1),down=(lambda u:gait(u,run=1,slope=-.52,st=12.5,lean=3,face='worry'),18,0,1),
 cough=(cough,16,11,1),shout=(shout,14,10,1),
 feel=(lambda u:keys(u,[(0,firm),(1,feelP)]),6,15,0),feel2=(feel,16,10,1),
 recoil=(lambda u:keys(u,[(0,feelP),(1,recoilP)]),6,18,0),recoil2=(br(recoilP),16,9,1),
 hold=(lambda u:keys(u,[(0,firm),(1,holdP)]),6,15,0),hold2=(br(holdP),16,9,1),holdw=(br({**holdP,**FACE['worry'],'mopen':0}),16,9,1),
 kneel=(lambda u:keys(u,[(0,firm),(1,kneelP)]),9,16,0),push=(push,14,14,1),rise=(lambda u:keys(u,[(0,kneelP),(1,firm)]),9,16,0),
 wave=(wave,20,14,1),wave2=(lambda u:wave(u,'relief'),20,14,1),bed=(br(bedP),20,9,1),ff=(ffwave,16,13,1),
 crouch=(crouch,20,0,1),crouchc=(lambda u:crouch(u,'cough'),20,0,1),crawl=(crawl,20,0,1),walkc=(lambda u:gait(u,face='cough',lean=8),20,0,1),walkf=(lambda u:gait(u,face='firm'),20,0,1),
 panic=(panic,16,18,1),stop=(lambda u:keys(u,[(0,panic(0)),(1,stopP)]),6,18,0),stop2=(br(stopP),16,9,1),lie=(lie,26,16,0),lying=(lambda u:lyb(y=CENT+1,nod=-12+1.5*sin(u*T2)),8,8,1),roll=(roll,40,0,1),out=(out,30,14,0),
 burn=(burnrun,18,0,1),tired=(tired,14,12,1),
 hang=(hang,20,10,1),land=(land,14,14,0),lstand=(br(landS),20,9,1),wear=(br(wearP),16,9,1),dang=(dang,20,10,1),tidle=(br(tst),20,9,1),arms=(lambda u:keys(u,[(0,tst),(1,tup)]),8,14,0),puton=(lambda u:keys(u,[(0,{**tup,'belt':0}),(1,{**wearP,'belt':0})]),10,14,0))
