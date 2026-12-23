/* 人物算圖：每一格讀入關節位置，用平滑相接的立體形狀（SDF）畫成插畫風的 PNG 原始資料。
   gcc -O3 -march=native -ffast-math -fopenmp render.c -o render -lm
   stdin：int n,W,H,SS；接著每格 NF 個 float。stdout：每格 W*H*4 bytes（RGBA，非預乘） */
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
typedef struct{float x,y,z;}V;
#define v3(a,b,c) ((V){a,b,c})
static inline V add(V a,V b){return v3(a.x+b.x,a.y+b.y,a.z+b.z);} static inline V sub(V a,V b){return v3(a.x-b.x,a.y-b.y,a.z-b.z);}
static inline V mul(V a,float k){return v3(a.x*k,a.y*k,a.z*k);} static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static inline V cross(V a,V b){return v3(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);} static inline float len(V a){return sqrtf(dot(a,a));} static inline V nrm(V a){float l=len(a);return mul(a,1/(l+1e-9f));}
static inline float cl(float x,float a,float b){return x<a?a:x>b?b:x;} static inline float mx(float a,float b){return a>b?a:b;} static inline float mn(float a,float b){return a<b?a:b;}
static inline float ss(float a,float b,float x){x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);} static inline float mixf(float a,float b,float t){return a+(b-a)*t;}
static inline float smin(float a,float b,float k){float h=mx(k-fabsf(a-b),0)/k;return mn(a,b)-h*h*k*.25f;}
static inline float smax(float a,float b,float k){return -smin(-a,-b,k);}
typedef struct{V o,x,y,z;}F;                      /* 座標框：原點和三個軸（x 前、y 上、z 右手邊） */
static inline V loc(const F*f,V p){V d=sub(p,f->o);return v3(dot(d,f->x),dot(d,f->y),dot(d,f->z));}
static inline float ell(V p,float a,float b,float c){float k0=len(v3(p.x/a,p.y/b,p.z/c)),k1=len(v3(p.x/(a*a),p.y/(b*b),p.z/(c*c)));return k0*(k0-1)/(k1+1e-6f);}
static inline float cone(V p,V a,V b,float r1,float r2,float*t){V d=sub(b,a);float h=cl(dot(sub(p,a),d)/dot(d,d),0,1);if(t)*t=h;return len(sub(p,add(a,mul(d,h))))-mixf(r1,r2,h);}
enum{SKIN=1,SHIRT,PANTS,SOCK,SHOE,SOLE,HAIR,HELM,BELT,PHONE,TOWEL,BUCK,SEAT};
typedef struct{F pel,ch,hd,hL,hR,fL,fR;V sL,eL,wL,sR,eR,wR,pL,kL,aL,pR,kR,aR,nL,nR; /* nL、nR：膝蓋朝向（垂直於小腿） */
 float curlL,curlR,spL,spR,who,brow,browy,eye,sqz,mcur,mopen,mw,belt,phone,towel,yaw,pitch,cx,cy,scale,look,sweat,
 hb,style,slv,lng,belly,glass,helm,burn,flush,cshirt,cpants,chair,cshoe,chelm,seat,bsh,blp;}P; /* 第二行是角色外觀：頭的大小、髮型（0 短髮 1 齊耳 3 兩條辮子 4 嬰兒）、長袖、長褲、孕肚、眼鏡、安全帽、手臂傷口、臉紅、顏色（-1 用預設） */
#define NF (sizeof(P)/4)
typedef struct{float d;int m,id;}H;               /* 距離、材質、部位（畫線用） */
static inline void un(H*h,float d,int m,int id){if(d<h->d){h->d=d;h->m=m;h->id=id;}}
static inline float rbox(V p,V b,float r){V a=v3(fabsf(p.x)-b.x+r,fabsf(p.y)-b.y+r,fabsf(p.z)-b.z+r);return len(v3(mx(a.x,0),mx(a.y,0),mx(a.z,0)))+mn(mx(a.x,mx(a.y,a.z)),0)-r;}
static float hairline(float a,int who){ if(who==4){float f=fabsf(a);return mixf(5.2f+.7f*sinf(a*4),mixf(1.8f,-5.5f,ss(1.5f,2.1f,f)),ss(.7f,1.25f,f));}if(who==3){float f=fabsf(a),t=ss(.98f,1.2f,f);return mixf(3.0f+.9f*fabsf(sinf(a*3.4f+.5f))-.8f*f*f,mixf(-4.5f,-6.8f,ss(1.4f,2.f,f)),t);} /* a：0 是正前方。回傳頭髮下緣的高度 */
  float f=fabsf(a),fr=3.0f+.9f*fabsf(sinf(a*3.4f+.5f))-.8f*f*f;
  float back=who==1?-10.5f:-6.6f,side=who==1?-10.f:-2.6f;
  float y=mixf(fr,side,ss(.98f,1.18f,f)); return who==1?mixf(y,back,ss(1.2f,1.7f,f)):mixf(mixf(y,1.2f,ss(1.28f,1.4f,f)),back,ss(1.75f,2.1f,f));
}
static void hand(H*h,V p,const F*f,float curl,float sp,float side,int id){
  V q=loc(f,p);float B=len(sub(q,v3(4,0,0)));if(B>9){un(h,B-8,SKIN,id);return;}
  float d=ell(sub(q,v3(2.5f,0,0)),3.1f,1.35f,2.35f);
  for(int i=0;i<4;i++){float l=(i-1.5f),L=i==0?1.75f:i==3?1.55f:2.0f,a=l*.17f*sp,c=curl*(1+.06f*i);V b=v3(4.3f-.22f*l*l,0,l*1.12f);
    V u=v3(cosf(a)*cosf(c*.75f),-sinf(c*.75f),sinf(a)),w=v3(cosf(a)*cosf(c*1.75f),-sinf(c*1.75f),sinf(a));V m=add(b,mul(u,L)),e=add(m,mul(w,L*.85f));
    float g=mn(cone(q,b,m,.82f,.76f,0),cone(q,m,e,.76f,.62f,0));if(g<d+.02f&&g<h->d)un(h,g,SKIN,id+1+i);d=smin(d,g,.35f);}
  V t0=v3(1.1f,-.2f,-1.5f*side),t1=v3(3.1f,-.7f-curl*.5f,-(2.9f+.5f*sp)*side),t2=v3(4.7f-curl*.4f,-1.f-curl*.9f,-(3.1f+.7f*sp-curl*.7f)*side);
  d=smin(d,mn(cone(q,t0,t1,1.05f,.86f,0),cone(q,t1,t2,.86f,.66f,0)),.7f);
  if(d<h->d){int k=h->id;int keep=k>id&&k<=id+4&&h->d<d+.35f;h->d=d;h->m=SKIN;if(!keep)h->id=id;}
}
static H map(V p,const P*c){
  H h={1e3,0,0};int who=(int)c->who,ff=who==2,hs=(int)c->style;float t,HB=c->hb;
  /* 頭 */
  V q=mul(loc(&c->hd,p),1/HB);float B=len(q);
  if(B>19)un(&h,B-17,HAIR,1);else{
    float d=ell(q,9.1f,10.2f,8.9f);d=smin(d,ell(sub(q,v3(1.6f,-5.2f,0)),6.9f,5.3f,6.6f),4);
    V e=v3(q.x+.4f,q.y+1.6f,fabsf(q.z)-8.7f);d=smin(d,ell(e,1.7f,2.5f,1.2f),.6f);
    d=smin(d,ell(sub(q,v3(8.9f,-3.0f,0)),.8f,.6f,.7f),.9f);
    un(&h,d,SKIN,2);
    float a=atan2f(q.z,q.x),o=ell(sub(q,v3(-.7f,.9f,0)),10.1f+.18f*sinf(a*9),11.0f,10.1f);
    if(hs==1)o=smin(o,ell(sub(q,v3(-2.6f,-5.5f,0)),8.2f,7.2f,9.7f),3);
    float cut=(hairline(a,hs)-q.y)*.62f;float hr=smax(o,cut,.7f);
    if(hs==3){V tq=v3(q.x,q.y,fabsf(q.z));hr=smin(hr,cone(tq,v3(-3.2f,-1.5f,9.4f),v3(-3.8f,-4.5f,12.2f),1.7f,2.7f,0),.8f);hr=smin(hr,cone(tq,v3(-3.8f,-4.5f,12.2f),v3(-3.4f,-12.f,12.6f),2.7f,.8f,0),1.f);}
    if(hs==4)hr=smax(hr,ell(sub(q,v3(-.4f,.7f,0)),9.9f,10.9f,9.8f),.5f);
    if(hs==0||hs==3){hr=smin(hr,cone(q,v3(-1,10.5f,0),v3(1.8f,12.9f,.8f),1.5f,.25f,0),1.6f);hr=smin(hr,cone(q,v3(-3,10,-2),v3(-3.6f,12.7f,-3),1.5f,.25f,0),1.6f);}
    un(&h,hr,HAIR,1);
    if(c->helm>1.5f){float he=smax(ell(sub(q,v3(-.8f,1.6f,0)),12.0f,12.2f,11.9f),mx(-(q.y+6.5f),mn((q.x-1.5f),(q.x>0?1:-1)*(3.6f-q.y))),1);un(&h,he,HELM,3);}
    else if(c->helm>.5f){float he=smax(ell(sub(q,v3(-.5f,3,0)),11.8f,11.2f,11.5f),(3.4f-q.y),1);un(&h,he,HELM,3);float br=ell(sub(q,v3(.6f,3.4f,0)),14.2f,1.2f,13.2f);un(&h,br,HELM,4);}
  }
  h.d*=HB;
  /* 脖子 */
  un(&h,cone(p,add(c->ch.o,mul(c->ch.y,-1.5f)),add(c->hd.o,mul(c->hd.y,-7)),3.1f,3.0f,0),SKIN,5);
  /* 上衣：胸、腹、肩膀和袖子平滑接在一起 */
  {V a=loc(&c->ch,p),b=loc(&c->pel,p);float f=who==1?.95f:1;
   if(len(sub(a,v3(0,-13,0)))>38)un(&h,len(sub(a,v3(0,-13,0)))-34,SHIRT,10);else{
   float d=ell(sub(a,v3(0,-9.0f,0)),6.4f,11.4f,8.2f*f);d=smin(d,cone(a,v3(-.2f,-1.0f,0),v3(-.2f,-3.0f,6.6f*(a.z>0?1:-1)),3.7f,3.2f,0),4.5f);
   d=smin(d,cone(a,v3(-.3f,-.3f,0),v3(0,2.2f,0),4.6f,3.5f,0),2.2f);
   float bl=ell(sub(b,v3(.1f,5.6f,0)),6.5f,10.5f,7.9f);d=smin(d,bl,5);d=smin(d,cone(b,v3(0,3,0),v3(0,-3.4f,0),6.6f,7.3f,0),4);
   d=smin(d,ell(sub(b,v3(0,-1.f,0)),7.1f,6.f,8.5f),3);d=smax(d,-2.6f-b.y,.5f);d=smax(d,a.y-3.0f+.12f*a.x*(a.x>0),.4f);
   float L=ff?1.0f:who==1?.62f:.60f;
   for(int s=0;s<2;s++){V S=s?c->sR:c->sL,E=s?c->eR:c->eL,W=s?c->wR:c->wL;V u=nrm(sub(E,S));float ln=len(sub(E,S));
     if(ff||c->slv>.5f){float R0=ff?4.0f:3.5f,R1=ff?3.7f:3.1f,R2=ff?3.3f:2.5f;float g=mn(cone(p,S,E,R0,R1,0),smax(cone(p,E,add(E,mul(sub(W,E),1.05f)),R1,R2,0),dot(sub(p,W),nrm(sub(W,E)))-.2f,.4f));d=smin(d,g,2.4f);}
     else{V en=add(S,mul(u,ln*L));float g=cone(p,S,add(en,mul(u,3)),3.45f,4.05f,0);g=smax(g,dot(sub(p,en),u),.35f);d=smin(d,g,2.6f);}}
   if(c->belly>.1f)d=smin(d,ell(sub(b,v3(5.2f,6.5f,0)),7.2f*c->belly,8.2f*c->belly,7.4f*c->belly),4);un(&h,d,SHIRT,10);}
   if(c->belt>.5f){V r=sub(a,v3(0,-5.6f,0));float rr=sqrtf(r.x*r.x/(1.02f)+r.z*r.z/1.62f);float k=len(v3(rr-7.35f,r.y*.55f,0))-.95f;k=mx(k,-1e3);un(&h,k*.75f,BELT,60);
     un(&h,cone(a,v3(6.6f,-5.4f,-1),v3(8.6f,6,-1),.8f,.8f,0),BELT,61);un(&h,ell(sub(a,v3(7.4f,-4.6f,-1)),1.2f,1.5f,2.0f),BUCK,62);}
  }
  /* 手臂 */
  for(int s=0;s<2;s++){V S=s?c->sR:c->sL,E=s?c->eR:c->eL,W=s?c->wR:c->wL;int id=s?30:20;
    float d=cone(p,S,E,2.9f,2.45f,0);d=smin(d,cone(p,E,W,2.5f,1.75f,0),1.0f);un(&h,d,SKIN,id);
    hand(&h,p,s?&c->hR:&c->hL,s?c->curlR:c->curlL,s?c->spR:c->spL,s?1:-1,id+1);}
  /* 褲子和腿 */
  {V b=loc(&c->pel,p);float d=ell(sub(b,v3(-.2f,-1.2f,0)),5.9f,5.2f,7.2f);int lng=c->lng>.5f;
   for(int s=0;s<2;s++){V A=s?c->pR:c->pL,K=s?c->kR:c->kL,N=s?c->aR:c->aL;V u=nrm(sub(K,A));float ln=len(sub(K,A));
     if(lng){float g=smin(cone(p,A,K,4.7f,3.7f,0),smax(cone(p,K,N,3.7f,3.3f,0),dot(sub(p,N),nrm(sub(N,K)))+.8f,.4f),1.8f);d=smin(d,g,2);}
     else{V en=add(A,mul(u,ln*.66f));float g=smax(cone(p,A,add(en,mul(u,3)),4.6f,5.1f,0),dot(sub(p,en),u),.35f);d=smin(d,g,2);}
     int id=s?50:40;
     if(!lng){/* 小腿：前面的脛骨是直的，小腿肚只長在後面、靠上三分之一，往腳踝慢慢變細 */
       V fr=s?c->nR:c->nL,ax=nrm(sub(N,K)),sd=cross(ax,fr);float l=smin(cone(p,A,K,4.1f,3.05f,0),cone(p,K,N,3.0f,2.05f,0),1.3f);
       V r=sub(p,add(add(K,mul(sub(N,K),.36f)),mul(fr,-.95f)));l=smin(l,ell(v3(dot(r,fr),dot(r,ax),dot(r,sd)),2.55f,7.2f,2.75f),1.6f);un(&h,l,SKIN,id);
       V n=nrm(sub(N,K));float sk=smax(cone(p,add(N,mul(n,-6)),N,2.62f,2.45f,0),-(dot(sub(p,N),n)+5.2f),.3f);un(&h,sk,SOCK,id+1);}
     const F*f=s?&c->fR:&c->fL;V r=loc(f,p);float z=cone(r,v3(-1.6f,-1.5f,0),v3(6.2f,-2.4f,0),2.95f,2.35f,0);z=smin(z,ell(sub(r,v3(4.3f,-2.2f,0)),4.6f,2.3f,3.0f),1.2f);z=smin(z,cone(r,v3(0,1,0),v3(0,-1,0),2.8f,3.0f,0),1);z=smax(z,-4.5f-r.y,.4f);
     un(&h,z,r.y<-3.35f?SOLE:SHOE,id+2);}
   un(&h,d,PANTS,12);}
  /* 汽車後座和安全帶（世界座標；帶子貼在身上的部分在上色時畫） */
  if(c->seat>.5f){
    un(&h,rbox(sub(p,v3(1.5f,12.6f,0)),v3(12.5f,4.6f,17),2.6f),SEAT,70);
    V b=sub(p,v3(-13.2f,42,0));b.x+=b.y*.10f;un(&h,rbox(b,v3(3.6f,27,16),3.f),SEAT,71);
    V q=sub(p,v3(-17.2f,77,0));un(&h,rbox(q,v3(2.8f,7,8.5f),2.6f),SEAT,72);
    if(c->bsh>.5f&&c->bsh<2.5f)un(&h,cone(p,v3(-1.5f,c->bsh<1.5f?54.2f:50.8f,c->bsh<1.5f?-4.3f:-8.2f),v3(-13.5f,c->bsh<1.5f?68:59,c->bsh<1.5f?-7.5f:-13.f),1.25f,1.5f,0)*.8f,BELT,73);
    if(c->blp>1.5f){float a=fabsf(p.z)-10.2f+5,e=fabsf(p.y-24.3f)-5.9f+5,d2=sqrtf(mx(a,0)*mx(a,0)+mx(e,0)*mx(e,0))+mn(mx(a,e),0)-5;d2=mx(fabsf(d2)-.45f,mx(fabsf(p.x-9.6f)-2.2f,19-p.y));un(&h,d2*.9f,BELT,75);}
    if(c->blp>.5f)un(&h,rbox(sub(p,v3(c->blp>1.5f?9.6f:4,c->blp>1.5f?21.5f:29.f,9.2f)),v3(1.6f,3,1.2f),.6f),BUCK,74);}
  if(c->phone>.5f){V r=loc(&c->hR,p);r=sub(r,v3(3.4f,-1.9f,0));V a=v3(fabsf(r.x)-3.9f,fabsf(r.y)-.35f,fabsf(r.z)-1.75f);float d=len(v3(mx(a.x,0),mx(a.y,0),mx(a.z,0)))+mn(mx(a.x,mx(a.y,a.z)),0)-.3f;un(&h,d,PHONE,63);}
  return h;
}
static V hsv(int hex){return v3((hex>>16&255)/255.f,(hex>>8&255)/255.f,(hex&255)/255.f);}
static V pal(int m,int who,int sh){
  static const int C[3][16][2]={
   {{0},{0xfcd5b8,0xeeb291},{0xf8cf57,0xe2aa3a},{0x4e7fb6,0x3a6396},{0xffffff,0xd9dbe6},{0xe8634a,0xc44a39},{0xfaf6ee,0xd8d0c6},{0x55392c,0x3b271f},{0},{0x4a72c9,0x33539c},{0x3a4048,0x2a2e34},{0x7dbbe6,0x5a97c6},{0xd8402f,0xb03022}},
   {{0},{0xfcd8bd,0xeeb596},{0xf0f0ea,0xd0cfd2},{0x5f86b4,0x466a96},{0xffffff,0xd9dbe6},{0xf5f2ec,0xcfcac6},{0xfaf6ee,0xd8d0c6},{0x6a4230,0x4b2d21},{0},{0x3f66c4,0x2b4a96},{0x3a4048,0x2a2e34},{0},{0xd8402f,0xb03022}},
   {{0},{0xf6cba9,0xe0a07d},{0x35435a,0x242f42},{0x35435a,0x242f42},{0xffffff,0xd9dbe6},{0x3b3b3f,0x28282c},{0x55555a,0x3c3c40},{0x3f2d26,0x2b1f1a},{0xfcca3a,0xdb9c22},{0x3f66c4,0x2b4a96},{0x3a4048,0x2a2e34},{0},{0xd8402f,0xb03022}}};
  return hsv(C[who][m][sh]);}
static V chex(float f,int sh){V b=hsv((int)f);return sh?v3(b.x*.86f,b.y*.80f,b.z*.82f):b;}
static V palc(const P*c,int m,int sh){if(m==SHIRT&&c->cshirt>=0)return chex(c->cshirt,sh);if(m==PANTS&&c->cpants>=0)return chex(c->cpants,sh);if(m==HAIR&&c->chair>=0)return chex(c->chair,sh);if(m==SHOE&&c->cshoe>=0)return chex(c->cshoe,sh);if(m==HELM&&c->chelm>=0)return chex(c->chelm,sh);
  int w=(int)c->who;if(m==HELM)w=2;if(m==SEAT)return hsv(sh?0x9aa7ad:0xc3ccd0);if(c->seat>.5f&&m==BELT)return hsv(sh?0xb83228:0xe8483b);if(c->seat>.5f&&m==BUCK)return hsv(sh?0x2b2f36:0x474d57);return pal(m,w,sh);}
static V lerp3(V a,V b,float t){return add(a,mul(sub(b,a),t));}
static float seg(float x,float y,float ax,float ay,float bx,float by){float dx=bx-ax,dy=by-ay,h=cl(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy+1e-6f),0,1);x-=ax+dx*h;y-=ay+dy*h;return sqrtf(x*x+y*y);}
/* 臉：在頭的座標上畫五官 */
static V face(V col,V q,const P*c){
  if(q.x<1)return col;V ink=hsv(0x3a241c);float z=q.z,y=q.y,az=fabsf(z);
  float bl=ss(2.7f,.6f,len(v3((az-5.6f)*.85f,(y+4.6f)*1.35f,0)));col=lerp3(col,hsv(0xe8604f),c->flush*.42f);col=lerp3(col,hsv(c->flush>0?0xe0483c:0xf59a86),bl*(.42f+.4f*c->flush));
  float ez=3.75f,ey=-1.5f,X=(z-(z>0?ez:-ez)),out=z>0?X:-X;
  if(c->sqz>.5f){float d=mn(seg(out,y-ey,1.5f,1.0f,-1.2f,0),seg(out,y-ey,-1.2f,0,1.5f,-1.0f));if(d<.27f)col=ink;}
  else{float o=c->eye;if(o<.25f){float d=fabsf((y-ey+.6f)-.16f*X*X);if(fabsf(X)<1.5f&&d<.27f)col=ink;}
    else{float rx=1.32f,ry=2.05f*o,lx=X-c->look*.35f;float e=(lx/rx)*(lx/rx)+((y-ey)/ry)*((y-ey)/ry);
      if(c->eye>1.05f){float w=(X/1.75f)*(X/1.75f)+((y-ey)/(ry*1.08f))*((y-ey)/(ry*1.08f));if(w<1)col=hsv(0xffffff);rx=1.02f;ry=1.45f;e=(lx/rx)*(lx/rx)+((y-ey)/ry)*((y-ey)/ry);}
      if(e<1){col=lerp3(hsv(0x2c1a15),hsv(0x6b4130),ss(.2f,-1.7f,y-ey)*.8f);if(len(v3(lx-.35f,y-ey-.75f*o,0))<.46f)col=hsv(0xffffff);}
      float l=fabsf(y-(ey+2.05f*o+.12f-.17f*X*X));if(fabsf(X)<1.65f&&l<.23f)col=ink;}}
  {float by=ey+3.95f+c->browy-c->brow*(out)*.42f-.10f*out*out;if(fabsf(X)<1.75f&&fabsf(y-by)<.25f)col=c->chair>=0?chex(c->chair,1):hsv(0x55392c);}
  if(c->glass>.5f){float g=fabsf(len(v3(X,(y-ey)*1.05f,0))-3.05f);if(g<.27f||(az<.8f&&fabsf(y-ey-.4f)<.27f)||(az>6.8f&&fabsf(y-ey-.4f)<.27f))col=hsv(0x4a4f5c);}
  if(fabsf(z)<.55f&&fabsf(y+4.05f+.35f*z*z)<.17f)col=hsv(0xd98d70);
  float my=-6.35f;
  if(c->mopen>.05f){float w=c->mw,hh=c->mopen;float e=(z/w)*(z/w)+((y-my+.3f*hh)/hh)*((y-my+.3f*hh)/hh);if(e<1.0f)col=hsv(0xa8433c);if(e<1&&y<my-.75f*hh)col=hsv(0xe98579);if(e>=1&&e<1+.5f/mn(w,hh))col=hsv(0x7a3a2e);}
  else{float d=fabsf(y-(my-.2f*c->mcur+c->mcur*.22f*z*z));if(az<c->mw&&d<.22f)col=hsv(0x7a3a2e);}
  if(c->sweat>.5f){float d=len(v3((z+7.2f),(y-3.2f)*.62f,0));if(d<.85f&&z<0)col=hsv(0x9fd8f3);}
  return col;
}
int main(){int hd[4];if(fread(hd,4,4,stdin)!=4)return 1;int n=hd[0],W=hd[1],HH=hd[2],S=hd[3],w=W*S,hg=HH*S;
 P*fr=malloc(n*sizeof(P));if(fread(fr,sizeof(P),n,stdin)!=(size_t)n)return 2;unsigned char*out=malloc((size_t)n*W*HH*4);
 #pragma omp parallel for schedule(dynamic,1)
 for(int k=0;k<n;k++){const P*c=&fr[k];float*Z=malloc(4*w*hg);int*I=malloc(4*w*hg);V*C=malloc(sizeof(V)*w*hg);unsigned char*M=malloc(w*hg);
  float cy=cosf(c->yaw),sy=sinf(c->yaw),cp=cosf(c->pitch),sp=sinf(c->pitch);
  /* 鏡頭：yaw=0 看到右側面（人朝畫面右邊），正值時人轉向鏡頭 */
  V fw=v3(-sy*cp,-sp,-cy*cp);V rt=v3(cy,0,-sy),up=v3(-sy*sp,cp,-cy*sp);/* fw：視線方向 */
  V Lg=nrm(add(add(mul(rt,-.45f),mul(up,.75f)),mul(fw,-.62f)));
  for(int j=0;j<hg;j++)for(int i=0;i<w;i++){int o=j*w+i;float X=((i+.5f)/S)/c->scale+c->cx,Y=((hg-j-.5f)/S)/c->scale+c->cy;
    V ro=add(add(mul(rt,X),mul(up,Y)),mul(fw,-130)),p;float t=30;H h;int hit=0;
    for(int s=0;s<(c->seat>.5f?220:110);s++){p=add(ro,mul(fw,t));h=map(p,c);if(h.d<.02f){hit=1;break;}t+=h.d*.88f;if(t>235)break;}
    Z[o]=hit?t:1e4;I[o]=hit?h.id:0;M[o]=hit?h.m:0;if(!hit)continue;
    const float e=.06f;V a=v3(1,-1,-1),b=v3(-1,-1,1),d=v3(-1,1,-1),g=v3(1,1,1);
    V N=nrm(add(add(mul(a,map(add(p,mul(a,e)),c).d),mul(b,map(add(p,mul(b,e)),c).d)),add(mul(d,map(add(p,mul(d,e)),c).d),mul(g,map(add(p,mul(g,e)),c).d))));
    float df=dot(N,Lg),ao=cl(map(add(p,mul(N,2.2f)),c).d/2.2f,0,1);float lit=ss(-.12f,.30f,df)*ss(.05f,.62f,ao);int who=(int)c->who;
    if(c->seat>.5f&&(h.m==SHIRT||h.m==PANTS||h.id==5||h.id==40||h.id==50)){int on=0;
      if(c->bsh>.5f&&(h.m==SHIRT||h.id==5)){float y1=c->bsh<1.5f?56:c->bsh<2.5f?52:43,z1=c->bsh<1.5f?-3.2f:c->bsh<2.5f?-7.8f:-8.5f,y2=22,z2=8.8f,dy=y2-y1,dz=z2-z1,L2=dy*dy+dz*dz,u=((p.y-y1)*dy+(p.z-z1)*dz)/L2,q=fabsf((p.z-z1)*dy-(p.y-y1)*dz)/sqrtf(L2);if(q<1.75f&&u>-.2f&&u<1.02f&&p.x>-2.5f&&(c->bsh<2.5f||p.z>-7.6f))on=1;}
      if(c->blp>.5f&&c->blp<1.5f&&h.m==SHIRT&&fabsf(p.y-34.5f)<1.75f&&fabsf(p.z)<8.4f)on=1;
      if(on){h.m=BELT;M[o]=BELT;I[o]=73;}}
    V bs=palc(c,h.m,0),sh=palc(c,h.m,1);
    if(h.m==SHIRT){V r=loc(&c->ch,p);
      if(who==2){V b2=loc(&c->pel,p);if(fabsf(r.y+11)<1.1f||fabsf(b2.y-3)<1.1f){bs=hsv(0xf6e36a);sh=hsv(0xcfb840);}for(int s=0;s<2;s++){V E=s?c->eR:c->eL,WW=s?c->wR:c->wL;float u=dot(sub(p,E),nrm(sub(WW,E)));if(u>5&&u<7.2f&&len(sub(p,add(E,mul(nrm(sub(WW,E)),u))))<4.4f){bs=hsv(0xf6e36a);sh=hsv(0xcfb840);}}}
      else if(r.y>1.7f-.05f*r.x&&len(v3(r.x,0,r.z))<5.4f){bs=lerp3(bs,hsv(0xffffff),who==1?.0f:.45f);}}
    if(h.m==PANTS&&who==2){for(int s=0;s<2;s++){V N2=s?c->aR:c->aL,K=s?c->kR:c->kL;float u=dot(sub(p,K),nrm(sub(N2,K)));if(u>9&&u<11&&len(sub(p,add(K,mul(nrm(sub(N2,K)),u))))<4.4f){bs=hsv(0xf6e36a);sh=hsv(0xcfb840);}}}
    V col=lerp3(sh,bs,lit);
    if(h.m==HAIR){V r=mul(loc(&c->hd,p),1/c->hb);float hl=ss(.35f,.0f,fabsf(r.y-6.6f-.5f*sinf(atan2f(r.z,r.x)*7)))*ss(.2f,.7f,df);col=lerp3(col,c->chair>=0?lerp3(chex(c->chair,0),hsv(0xffffff),.35f):hsv(0x9a6d52),hl*.55f);}
    if(h.m==SKIN&&h.id==2)col=face(col,mul(loc(&c->hd,p),1/c->hb),c);
    if(h.m==SKIN&&h.id==20&&c->burn>.5f){V ax=sub(c->wL,c->eL);float L2=dot(ax,ax),u=dot(sub(p,c->eL),ax)/L2;V rr=sub(p,add(c->eL,mul(ax,u)));float up1=dot(nrm(rr),nrm(sub(up,mul(fw,1.f))));float w=.07f*sinf(p.x*2.1f+p.y*1.3f)+.05f*sinf(p.x*4.7f-p.y*3.f);
      if(c->burn>3.5f){if(u>.12f&&u<.95f){col=lerp3(hsv(0xdcdde4),hsv(0xffffff),lit);if(fabsf(fmodf(u*7.f+.4f*dot(rr,up)/3+10,1)-.5f)<.07f)col=lerp3(col,hsv(0xb9bcc8),.8f);}}
      else{float k=ss(.40f,.30f,fabsf(u-.5f)+w*.7f)*ss(-.15f,.1f,up1+w);V a0=hsv(c->burn<1.5f?0xd8483f:c->burn<2.5f?0xf5a79f:0xc4625c),b0=hsv(c->burn<1.5f?0xf08a76:c->burn<2.5f?0xf9beb4:0xe39a8c);col=lerp3(col,lerp3(a0,b0,c->burn>2.5f?ss(-.6f,.6f,sinf(u*17+22*w)):ss(.45f,-.45f,sinf(p.x*1.3f+8*w)*sinf(p.y*1.7f+1)+.3f*sinf(u*19))),k*(c->burn>1.5f&&c->burn<2.5f?.8f:.95f));}}
    col=add(col,mul(v3(1,.95f,.85f),.05f*ss(.75f,1,df)));C[o]=col;}
  /* 描線：輪廓粗一點、內部的分界細一點，用該部位的深色 */
  unsigned char*q=out+(size_t)k*W*HH*4;float Rl=S*c->scale*.30f;if(Rl<S*.62f)Rl=S*.62f;int R=(int)ceilf(Rl);
  V*C2=malloc(sizeof(V)*w*hg);memcpy(C2,C,sizeof(V)*w*hg);
  for(int j=0;j<hg;j++)for(int i=0;i<w;i++){int o=j*w+i;if(!M[o])continue;float ed=0;
    for(int y=-R;y<=R;y++)for(int x=-R;x<=R;x++){float r=sqrtf(x*x+y*y);if(r>Rl||(!x&&!y))continue;int a=i+x,b=j+y;if(a<0||b<0||a>=w||b>=hg)continue;int u=b*w+a;float dz=Z[u]-Z[o];
      if(dz>2.2f)ed=mx(ed,1);else if(r<Rl*.62f){if(M[u]!=M[o]&&M[u]&&dz>-.6f&&!(M[o]==SOLE&&M[u]==SHOE)&&!(M[o]==SOCK))ed=mx(ed,.85f);else if(I[u]!=I[o]&&M[u]==M[o]&&dz>-.3f&&(I[o]/10==I[u]/10)&&I[o]>=20&&I[o]<40)ed=mx(ed,.55f);}}
    if(ed>0){V b=palc(c,M[o],1);V ln=M[o]==SKIN?hsv(0xa5634a):lerp3(mul(b,.50f),hsv(0x4a2c22),.45f);C2[o]=lerp3(C[o],ln,ed*.92f);}}
  for(int j=0;j<HH;j++)for(int i=0;i<W;i++){float r=0,g=0,b=0,a=0;for(int y=0;y<S;y++)for(int x=0;x<S;x++){int o=(j*S+y)*w+i*S+x;if(M[o]){r+=C2[o].x;g+=C2[o].y;b+=C2[o].z;a++;}}
    unsigned char*z=q+(j*W+i)*4;if(a){z[0]=cl(r/a,0,1)*255;z[1]=cl(g/a,0,1)*255;z[2]=cl(b/a,0,1)*255;}z[3]=a/(S*S)*255;}
  free(Z);free(I);free(C);free(C2);free(M);}
 fwrite(out,1,(size_t)n*W*HH*4,stdout);return 0;}
