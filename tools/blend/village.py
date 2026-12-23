from scene import *
import random
R=random.Random(5151)
S=Scene()
E='EA03_'
def N(s):
    for k in OBJ:
        if k.endswith(s) or k==s:return k
    raise KeyError(s)
def quad(x0,y0,x1,y1,z,u,v):
    P=np.array([[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y0,z],[x1,y1,z],[x0,y1,z]],np.float32)
    S.P.append(P);S.U.append(np.tile(np.array([[u,v]],np.float32),(6,1)))
GU,GV=0.656,0.844   # çim yeşili
DU,DV=0.53,0.094    # toprak yol
quad(-64,-64,64,64,0,GU,GV)
def road(x0,y0,x1,y1):quad(x0,y0,x1,y1,0.03,DU,DV)
road(-3,-64,3,64);road(-64,-3,64,3);road(-14,-14,14,14)
foot=[]
def block(x,y,r):foot.append((x,y,r))
ZB=1.6
def hut(x,y,rot=0,front='04b'):
    def a(n,lx,ly,lz,r=0):
        c,s=math.cos(rot),math.sin(rot)
        P,U=tris(N(n));P=(P@rotz(r).T+np.array([lx,ly,lz]))@rotz(rot).T+np.array([x,y,0]);S.P.append(P);S.U.append(U)
    a('Hut_Foundation_02b',0,0,0)
    a('Hut_Wall_Painted_Side_02c',0,-4.4,ZB);a('Hut_Wall_Painted_Side_02e',0,4.4,ZB)
    a('Hut_Wall_Painted_Front_02a',-9.8,0,ZB);a('Hut_Wall_Front_'+front,9.8,0,ZB)
    a('Hut_Roof_01c',1,0,ZB+3.1-ROOFDZ)
    block(x,y,11)
ROOFDZ=1.0
def one(n,x,y,rot=0,sc=1.0,fp=0):
    k=N(n);P,U=tris(k)
    lo=P.min(0);hi=P.max(0);cx,cy=(lo[0]+hi[0])/2,(lo[1]+hi[1])/2
    P=((P-np.array([cx,cy,lo[2]]))@rotz(rot).T)*sc+np.array([x,y,0]);S.P.append(P);S.U.append(U)
    if fp:block(x,y,fp)
# --- büyük yapılar
hut(-30,14);hut(30,14,math.pi,'04e');hut(-30,-16,0,'04f');hut(30,-16,math.pi,'04h')
one('Town_Building_Administrative _01a',0,34,0,1,13)
one('OutBuilding_Cubby_01d',-12,-38,0.2,1,6);one('OutBuilding_Shed_01a',10,-40,math.pi,1,7)
one('OutBuilding_PentHouse_01a',48,-42,math.pi/2,1,8)
one('Tover_01a',-50,34,0,1,6);one('Village_Whell_01d',46,34,math.pi/2,1,4)
one('OutBuilding_Convenience_01a',-17,2,0,1,2);one('OutBuilding_WoodRoof_01b',17,-3,0,1,3)
one('Hovel_01a',-14,-6,0.3,1,2)
# --- meydan
for i,(x,y,r) in enumerate([(-9,8,0),(9,8,math.pi),(-9,-8,0.1)]):one('Stand_Sheet_01a',x,y,r,1,2.5)
one('Sign_Chapel_01',0,12,math.pi,1,1.5)
for x,y,r in [(-5,-1,math.pi/2),(5,-1,-math.pi/2),(-5,5,math.pi/2),(5,5,-math.pi/2)]:one('Bench_01a',x,y,r)
for x,y in [(-20,0),(21,3),(-19,-9),(-34,-3),(34,-3),(12,-14)]:
    one('Container_Barrel_01d',x,y,R.random()*6);one('Container_Barrel_01d',x+0.9,y+0.3,R.random()*6)
for x,y in [(-22,6),(22,6),(-22,-22),(22,-22)]:one('Container_Crate_01a',x,y,R.random()*6);one('Container_Crate_02a',x+1.2,y+0.6,R.random()*6)
for x,y in [(-35,0),(35,0),(-35,-6)]:one('Firewood_01a',x,y,0,1,1.5)
for x,y in [(8,3),(-7,3),(3,8),(-3,-9)]:one('Container_Basket_02',x,y,R.random()*6);one('Vegetable_Basket_02',x+1,y+.5,R.random()*6)
for x,y in [(-12,10),(12,-10),(-11,-12)]:one('Tabble_01a',x,y,R.random()*3)
one('Tool_Stump_02a',2,-5);one('Fence_VegetablePatch_02a',-40,22);one('Fence_VegetablePatch_02a',-37,22);one('Fence_VegetablePatch_02a',-40,25)
# --- çitler: ev bahçeleri
def fence(x0,y0,x1,y1,name='Fence_Plank_02a'):
    L=math.hypot(x1-x0,y1-y0);a=math.atan2(y1-y0,x1-x0);n=max(1,int(L//4))
    for i in range(n):
        t=i*4.0;k=N(name);P,U=tris(k)
        P=((P-np.array([0.2,0.0,0.0]))@rotz(a+math.pi).T)+np.array([x0+math.cos(a)*t,y0+math.sin(a)*t,0]);S.P.append(P);S.U.append(U)
for (x0,y0,x1,y1) in [(-46,26,-14,26),(-14,26,-14,5),(14,26,46,26),(14,26,14,5),(-46,-4,-14,-4),(14,-4,46,-4),(-46,-26,-14,-26),(14,-26,46,-26)]:
    fence(x0,y0,x1,y1,'Fence_Plank_02a' if (x0+y0)%8 else 'Fence_Plank_02b')
for (x,y,r) in [(-36,-50,0),(36,-52,0)]:one('Fence_RockGate_01a',x,y,r)
# --- doğa
def ok(x,y,m=3):
    return all(math.hypot(x-a,y-b)>r+m for a,b,r in foot) and abs(x)>6.5 or abs(y)>6.5 and all(math.hypot(x-a,y-b)>r+m for a,b,r in foot)
def free(x,y,m=3):return all(math.hypot(x-a,y-b)>r+m for a,b,r in foot) and not(abs(x)<5 or abs(y)<5)
trees=['Tree_01b','Tree_02b','Tree_02c','Tree_06b','Tree_01b','Tree_02c']
cnt=0
while cnt<70:
    ang=R.random()*6.2832;rad=R.uniform(44,62);x,y=math.cos(ang)*rad,math.sin(ang)*rad
    if abs(x)>61 or abs(y)>61:continue
    if free(x,y,4):one('Nature_'+R.choice(trees),x,y,R.random()*6.28,R.uniform(.9,1.15),1.2);cnt+=1
cnt=0
while cnt<18:
    x,y=R.uniform(-58,58),R.uniform(-58,58)
    if free(x,y,5) and math.hypot(x,y)>22:one('Nature_'+R.choice(['Tree_01b','Tree_02c','Tree_02b']),x,y,R.random()*6.28,R.uniform(.9,1.1),1.2);cnt+=1
cnt=0
while cnt<55:
    x,y=R.uniform(-60,60),R.uniform(-60,60)
    if free(x,y,2) and math.hypot(x,y)>16:one('Nature_'+R.choice(['Bush_01a','Bush_01b','Bush_01d','Bush_02a','Bush_02b','Bush_03a','Bush_03c','Bush_04a','Bush_05a']),x,y,R.random()*6.28,R.uniform(.9,1.2),0.8);cnt+=1
cnt=0
while cnt<60:
    x,y=R.uniform(-62,62),R.uniform(-62,62)
    if free(x,y,1,):one('Plant_'+R.choice(['Grass_01c','Grass_01d','Grass_01e']),x,y,R.random()*6.28,R.uniform(1,1.8));cnt+=1
for x,y in [(-56,-14),(56,18),(-58,-56),(54,-26),(-8,56),(24,58)]:
    one(R.choice(['Environment_Rock_CatHead_01b','Env_Rock_Slice_01a','Environment_Rock_Head_01c']),x,y,R.random()*6.28,1,2.5)
one('Environment_Rock_Flat_04c',-56,2,0.4,1,9);one('Env_Rock_Slice_01a',58,6,0,1,3)
for i in range(14):
    x,y=R.uniform(-60,60),R.uniform(-60,60)
    if free(x,y,2):one(R.choice(['Environment_Rock_Head_01a','Environment_Rock_Head_01b','Environment_Rock_Head_01c']),x,y,R.random()*6.28,R.uniform(1,2),0.5)
if __name__=='__main__':
    import sys
    S.glb(sys.argv[1] if len(sys.argv)>1 else '/tmp/mv/village.glb',TEX)
    print('tris',sum(len(p) for p in S.P)//3)
