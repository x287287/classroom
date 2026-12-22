"""把動作算成圖：python3 bake.py <輸出資料夾> [名稱...]。每份教材一張 WebP 加一個 .js（每一格在圖上的位置）。"""
import sys,json; from clips import *
SETS={ # 名稱: (每單位幾個像素, 俯角, 動作)
 'stairs':(2.4,8,'idle up down cough relief walk'),
 'room':(3.0,8,'bed run runcough shout feel feel2 recoil recoil2 hold hold2 holdw kneel push rise firm cough wave wave2 relief ff'),
 'roll':(3.8,13,'panic stop stop2 lie lying roll out burn tired'),
 'low':(3.5,9,'walkf walk walkc crouch crouchc crawl'),
 'desc':(2.7,8,'hang land lstand wear dang tidle arms puton')}
out=sys.argv[1]; build()
for name in sys.argv[2:] or SETS:
    k,pitch,cl=SETS[name]; W,H=int(150*k),int(140*k); ox,oy=75.,24.; items=[]; meta={}
    for c in cl.split():
        f,n,fps,loop=C[c]; fr=render([f(i/n if loop else i/(n-1)) for i in range(n)],W,H,yaw=43,pitch=pitch,cx=-ox,cy=-oy,scale=k,ss=3); meta[c]=dict(fps=fps,loop=loop,f=[None]*n)
        for i,a in enumerate(fr):
            ys,xs=np.where(a[...,3]>0); b=(max(0,xs.min()-1),max(0,ys.min()-1),min(W,xs.max()+2),min(H,ys.max()+2))
            if b[0]==0 or b[1]==0 or b[2]==W or b[3]==H: print('CUT',name,c,i,b)
            items.append((c,i,a[b[1]:b[3],b[0]:b[2]],b))
    if name=='stairs':
        a=render([dict(stand,al=(0,-60,0))],W,H,yaw=52,pitch=5,cx=-ox,cy=-oy,scale=k,ss=3)[0].copy(); a[int((140-24-76.5)*k):]=0; ys,xs=np.where(a[...,3]>0); b=(xs.min(),ys.min(),xs.max()+1,ys.max()+1); meta['head']=dict(fps=0,loop=1,f=[None]); items.append(('head',0,a[b[1]:b[3],b[0]:b[2]],b))
    items.sort(key=lambda t:-t[2].shape[0]); SW=2048; x=y=rh=0; pos=[]
    for c,i,a,b in items:
        h,w,_=a.shape
        if x+w+2>SW: x=0; y+=rh+2; rh=0
        pos.append((x,y)); meta[c]['f'][i]=[x,y,w,h,round(b[0]/k-ox,2),round((140-24)-b[1]/k,2)]; x+=w+2; rh=max(rh,h)
    im=np.zeros((y+rh,SW,4),np.uint8)
    for (c,i,a,b),(px,py) in zip(items,pos): im[py:py+a.shape[0],px:px+a.shape[1]]=a
    Image.fromarray(im).save(f'{out}/{name}.webp',quality=84,method=6,alpha_quality=90)
    json_=json.dumps(dict(w=SW,h=y+rh,k=k,clips=meta),separators=(',',':'),default=float).replace('.0,',',').replace('.0]',']')
    open(f'{out}/{name}.js','w').write(f'/* 由 figure/bake.py 產生：人物動作「{name}」每一格的位置 */\nSCENE.sheet("{name}",{json_});\n')
    print(name,im.shape,len(items),os.path.getsize(f'{out}/{name}.webp')//1024,'KB')
