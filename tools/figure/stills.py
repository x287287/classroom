"""靜態人物圖：一張圖一個姿勢（有些是連續幾格橫排），輸出 assets/figures/still/<名稱>.webp。
python3 stills.py <輸出資料夾> [名稱...]。同時更新 still.json：每張圖的 [寬, 高, 左, 上]，單位是人物座標
（腳底中間是原點、身高約 100），教材的 SVG 用這四個數字放圖：
<image href x="腳底x+左*k" y="腳底y-上*k" width="寬*k" height="高*k">。"""
import sys,json; from clips import *
K=4.2
def fc(p,**k): q=dict(p); q.update(k); return q
FACE.update(smile=dict(brow=.08,mcur=.9,mw=1.7),soft=dict(brow=.12,mcur=.45,mw=1.5),sad=dict(brow=.8,browy=.1,mcur=-.9,mw=1.4),angry=dict(brow=-.95,browy=-.45,mopen=1.3,mw=1.8),
  uneasy=dict(brow=.75,browy=.2,mcur=-.9,mw=1.5),flat=dict(brow=.4,mcur=0,mw=1.3),sleep=dict(brow=.3,eye=.1,mcur=0,mw=.9),puff=dict(brow=.3,browy=-.2,eye=.62,mcur=0,mw=.6))
def col(shirt=None,pants=None,hair=None,shoe=None,helm=None):
    d={}
    for k,v in dict(cshirt=shirt,cpants=pants,chair=hair,cshoe=shoe,chelm=helm).items():
        if v is not None: d[k]=v
    return d
DK=0x33241f
# ---- 角色
KIDT=col(0x2fa79b,0x55617a,shoe=0xf2efe8)
GIRL=dict(who=0,style=3,**col(0xf28aa6,0x5a6fa8,0x3d2a22,0x7fb8d8))
ADULT=dict(hb=.96)
DAD=dict(who=0,lng=1,**ADULT,**col(0x5d86b8,0x4b5262,DK,0x5b4436))
GRANPA=dict(who=0,lng=1,glass=1,slv=1,**ADULT,**col(0xc9a85a,0x6b6257,0xd5d8dc,0x5b4436))
GRANMA=dict(who=1,glass=1,slv=1,**ADULT,**col(0xa58bb8,0x6d6a78,0xdfe1e6,0x8b5f56))
MOM=dict(who=1,belly=1.55,**ADULT,**col(0xe5808a,0x4f5f7d,0x4a3027))
TODD=dict(who=0,hb=1.42,limb=.74,style=4,**col(0xffd257,0x8fc4a4,0x4a3027,0xffffff))
BABY=dict(who=0,hb=1.5,limb=.66,style=4,slv=1,lng=1,**col(0x9fd0e8,0x9fd0e8,0x4a3027,0x9fd0e8))
SUIT=dict(slv=1,**col(0x8d9fb8))
H=lambda l=(2,12),r=(-2,10):dict(hl=arm('l',*l),hr=arm('r',*r))
STAND=pose(**N)
# ---- 坐姿：y 是骨盆高度，腳往前放
def sit(y=25,x=0,f=19,**k):
    d=dict(y=y,x=x,lean=-4,bend=4,al=(x+f,4.6,-5.5),ar=(x+f,4.6,5.5),kl=(.6,1,-.1),kr=(.6,1,.1),hwl=1,hwr=1,hl=(x+15,y+4.5,-6.5),hr=(x+15,y+4.5,6.5),fl=(1,-.25,.1),fr=(1,-.25,-.1),pl=(0,-1,0),pr=(0,-1,0),cl=.3,cr=.3,el=(-1,-.2,-.6),er=(-1,-.2,.6)); d.update(k); return pose(**d)
ARMOUT=dict(hwl=0,hl=(15,-7,-22),fl=(.6,.1,-.75),pl=(0,1,.3),cl=.35,sl=.3,el=(-.2,-1,-.3)) # 左手前臂伸到前面給人看
def baby(u):
    """寶寶爬著，前面的手在地上摸一摸，再放進嘴巴"""
    m=ez((u-.2)/.25)*(1-ez((u-.75)/.22)); p=pose(**BABY,face='flat',mw=1.0,y=17,x=-10,lean=50,bend=2,nod=-38+6*m,turn=-14,hwl=1,hwr=1,hl=(9,2.2,-7),fl=(1,-.06,-.1),pl=(0,-1,0),cl=.15,sl=.6,
      al=(-23,3.4,-5.5),ar=(-23,3.4,5.5),tl=82,tr=82,kl=(1,-.6,0),kr=(1,-.6,0),ydl=0,ydr=0,el=(.1,.2,-1),er=(-.1,-.9,1))
    V=solve(p); M=V[8]+V[9]*11.5-V[10]*9.8+V[11]*1.5; f0=A([1,-.06,.1]); W1=M+V[9]*2.6-V[10]*6.2+V[11]*2; f1=nrm(M-W1); A0=A([14,2.2,8.]); h=A0*(1-m)+W1*m+A([3,2,3])*sin(pi*m)
    p.update(mopen=.9*ez((m-.5)*2),hr=tuple(h+A([1.6*sin(u*T2*5)*(u<.2),0,0])),fr=tuple(f0*(1-m)+f1*m),pr=tuple(A([0,-1,0])*(1-m)+A([-.7,.3,-.7])*m),cr=.15+.9*m,sr=.5-.4*m); return p
STOPH=dict(hwl=0,hl=(20,2,-19),fl=(.1,1,-.1),pl=(1,0,-.35),cl=.1,sl=.35,el=(-.1,-1,-.4)) # 手掌朝前：不要
FL=lambda who,r:dict(who,flush=r,**(FACE['smile'] if r<.3 else FACE['flat'] if r<.7 else dict(FACE['uneasy'],eye=.7)))
MANA=dict(DAD,cshirt=0x5d86b8); MANB=dict(DAD,cshirt=0x6d9c78)
# ---- 名稱: (姿勢或好幾格, 鏡頭角度, 俯角)
S={
 # 拒絕的樣子：眼神 1/0、態度 1/0
 'no11':(pose(face='soft',**{**N,**STOPH},**KIDT),58,5),
 'no01':(pose(face='uneasy',**{**N,**STOPH,'hl':(13,-5,-15),'cl':.6,'nod':24,'turn':8,'bend':5,'eye':.45},**KIDT),58,5),
 'no10':(pose(face='angry',**{**N,'hl':(20,6,-18),'fl':(.5,1,-.3),'pl':(-.6,0,1),'cl':1.9,'sl':0,'el':(-.2,-1,-.6),'lean':7,'hr':arm('r',-14,50,6),'cr':1.9},**KIDT),58,5),
 'no00':(pose(face='angry',**{**N,'nod':22,'turn':8,'eye':.5,'bend':6,'hl':arm('l',-4,24,5),'hr':arm('r',-4,24,5),'cl':1.9,'cr':1.9,'mopen':.7},**KIDT),58,5),
 # 疤痕的祕密
 'hurt':(pose(face='sad',nod=10,burn=1,**{**N,**ARMOUT,'turn':8},**col(0x6aa0d8,0x4a5570)),62,8),
 'heal':(pose(face='smile',nod=6,burn=2,**{**N,**ARMOUT},**col(0x6aa0d8,0x4a5570)),62,8),
 'scar':(pose(face='uneasy',nod=12,burn=3,**{**N,**ARMOUT,'turn':8,'hr':(13.5,-6.5,-7),'fr':(.35,-.35,-.9),'pr':(-.2,-1,0),'cr':.9,'er':(-.2,-1,.8)},**col(0x6aa0d8,0x4a5570)),62,8),
 'suit':(pose(face='relief',sweat=1,**{**N,**ARMOUT},**SUIT,cpants=0x4a5570),62,8),
 'move':(pose(face='smile',**{**N,'hl':(-1,25.5,-14),'hr':(-1,25.5,14),'fl':(0,1,-.15),'fr':(0,1,.15),'pl':(1,0,0),'pr':(1,0,0),'cl':.15,'cr':.15,'el':(0,0,-1),'er':(0,0,1),'al':(1,4.6,-9),'ar':(-1,4.6,9)},**col(0x6aa0d8,0x4a5570)),70,5),
 'bed':(fc(sit(y=9,x=0,lean=-14,bend=4,nod=8,al=(38,6,-5),ar=(38,6,5),kl=(0,1,-.1),kr=(0,1,.1),hr=(20,14,9),fr=(1,0,-.2)),**FACE['sad'],burn=4,hl=(17,17,-13),fl=(1,0,.2),cshirt=0xcfe3ea,cpants=0xcfe3ea,lng=1),48,8),
 'suithi':(pose(face='smile',**{**N,**H(r=(4,22))},**SUIT,cpants=0x4a5570),66,5),
 'pal1':(pose(face='smile',**{**N,'hl':(4,13,-23),'fl':(.1,1,-.25),'pl':(1,0,0),'cl':.12,'sl':.7,'el':(-.1,-1,-.8)},**GIRL),60,5),
 'pal2':(pose(face='smile',**{**N,**STOPH,'hl':(8,11,-23)},**col(0x7cb86a,0x5b6274,DK)),60,5),
 # 坐車（正面）
**{f'belt{a}{b}':(fc(sit(y=24,x=0,f=20,lean=-6,bend=5,hl=(17,29,-10.5),hr=(17,29,10.5),turn=6),**FACE['soft'],seat=1,bsh=a,blp=b,**col(0x5b8dc9,0x2f4f6f)),70,22) for a,b in((0,0),(1,1),(1,2),(2,1),(2,2),(3,2))},
 # 我的泡泡
 'me0':(pose(face='smile',**N,**col(0x5a5aa0,0x8f7a5c)),50,5),'me1':(pose(face='flat',**N,**col(0x5a5aa0,0x8f7a5c)),50,5),
 'me2':(pose(face='uneasy',lean=-7,**{**N,'hl':(13,-3,-8),'hr':(14,-5,8),'fl':(.2,1,0),'fr':(.2,1,0),'pl':(1,0,0),'pr':(1,0,0),'cl':.15,'cr':.15,'el':(-.3,-1,-.5),'er':(-.3,-1,.5)},**col(0x5a5aa0,0x8f7a5c)),50,5),
 'you':(pose(face='smile',**N,**{**GIRL,**col(0xe9ad2f,0x6b7fae)}),50,5),
 # 街上的人
 'mumwalk':(gait(.08,face='smile',**dict(MOM,belly=0,cshirt=0x8463b0)),40,14),'kidwalk':(gait(.58,face='smile',**col(0xf5b82e,0x3f6fa8)),40,14),
 'phone':(fc(gait(.1,face='flat',**col(0x2f9e8f,0x55617a,DK)),nod=30,eye=.5,phone=1,hwr=0,hr=(17,-8,3),fr=(.4,1,-.2),pr=(-1,.3,0),cr=.7,er=(-.3,-1,.6),turn=0),48,14),
 'dart':(gait(.1,run=1,face='wow',**{**GIRL,'cshirt':0xe86a92}),62,14),
 'chase1':(gait(.12,run=1,face='smile',**col(0x3b82c4,0x6b5a4a)),40,14),'chase2':(gait(.6,run=1,face='smile',**col(0xd9822b,0x4a6a55,DK)),40,14),
 'diag':(gait(.1,face='flat',**col(0x8a6bc4,0x4a5570)),40,14),
 'umb':(fc(gait(.1,face='flat',**col(0xb9473f,0x4a5570)),nod=26,hwr=0,hwl=0,hl=(13,-1,-10),fl=(0,.3,1),pl=(-1,0,0),cl=1.6,el=(-.2,-1,-.6)),40,10),
 'guard':(pose(face='smile',**{**N,'hwr':0,'hr':(10,4,23),'fr':(.2,.3,-1),'pr':(-1,0,0),'cr':1.7,'er':(-.2,-1,.6)},**dict(DAD,cshirt=0xf4e04d,helm=2,chelm=0xffffff,cpants=0x3f4a5e)),55,10),
 'kidx':(gait(.1,face='smile',**col(0x3e9e5a,0x4a5570)),40,14),
 'rider':(fc(sit(y=27,f=11,lean=8,hl=(19,37,-9),hr=(19,37,9),al=(11,6,-5),ar=(11,6,5),cl=1.6,cr=1.6),**FACE['firm'],**dict(DAD,helm=2,chelm=0xd94f45,cshirt=0x4f7fb8)),18,12),
 'cross':(pose(face='wow',**{**N,'hl':(12,-4,-13),'hr':(12,-4,13),'fl':(.3,1,0),'fr':(.3,1,0),'pl':(1,0,0),'pr':(1,0,0),'cl':.15,'cr':.15,'sl':.8,'sr':.8,'el':(-.2,-1,-.6),'er':(-.2,-1,.6)},**col(0xffb300,0x4a5570)),48,16),
 # 誰家的危險
 'todd':(fc(pose(face='smile',**TODD),y=34,nod=-14,al=(0,4.6,-5),ar=(0,4.6,5),hwr=1,hr=(16,63,8),fr=(.3,1,0),pr=(1,0,0),cr=.25,sr=.5,er=(-.2,-1,.6),hwl=1,hl=(15,56,-8),fl=(.4,1,0),pl=(1,0,0),cl=.25,sl=.5,el=(-.2,-1,-.6)),35,6),
 'gma':(fc(sit(),**FACE['smile'],**GRANMA),48,8),
 # 二手菸
 'gpa':(fc(sit(hl=(15,30,-7),hwr=0,hr=(16,2,9),fr=(.55,.8,-.1),pr=(-.3,0,-1),cr=.75,er=(-.3,-1,.6)),**FACE['puff'],**GRANPA),40,6),
 'mom':(fc(sit(bend=5,nod=12,hwr=2,hr=(12.5,-11,3.5),fr=(-.35,.8,-.4),pr=(-1,-.2,-.2),cr=1.2,hl=(17,33,-7),fl=(.3,-.4,.9),pl=(-1,0,0)),**FACE['cough'],**MOM),52,6),
 'coughkid':(fc(coughP,**col(0x6fae6a,0x4a5570)),52,6),
 'front':(pose(face='flat',**{**N,'turn':0},**col(0x4f8fc0,0x4a5570)),82,0),
 'baby':([baby(i/16) for i in range(16)],38,8),
}
for r in range(4): S[f'manA{r}']=(pose(turn=0,hl=N['hl'],hr=N['hr'],**FL(MANA,r/3)),76,0); S[f'manB{r}']=(pose(turn=0,hl=N['hl'],hr=N['hr'],**FL(MANB,r/3)),76,0)
if __name__=='__main__':
    out=sys.argv[1]; build(); J=out+'/still.json'; meta=json.load(open(J)) if os.path.exists(J) else {}
    for n in sys.argv[2:] or S:
        p,yaw,pit=S[n]; fr=p if isinstance(p,list) else [p]; W,HH=int(150*K),int(150*K)
        a=render(fr,W,HH,yaw=yaw,pitch=pit,cx=-75,cy=-24,scale=K,ss=3); m=a[...,3].max(0)>0; ys,xs=np.where(m)
        b=(max(0,xs.min()-1),max(0,ys.min()-1),min(W,xs.max()+2),min(HH,ys.max()+2))
        if b[0]==0 or b[1]==0 or b[2]==W or b[3]==HH: print('CUT',n)
        a=np.concatenate([f[b[1]:b[3],b[0]:b[2]] for f in a],1); Image.fromarray(a).save(f'{out}/{n}.webp',quality=86,method=6,alpha_quality=90)
        meta[n]=[round((b[2]-b[0])/K,2),round((b[3]-b[1])/K,2),round(b[0]/K-75,2),round(126-b[1]/K,2)]
    json.dump(meta,open(J,'w'),separators=(',',':'))
