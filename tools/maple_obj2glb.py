# maple.obj (akçaağaç) -> düşük poligonlu GLB: yaprakları seyreltip altıgenle yeniden çizer, dalları seyreltir. Kullanım: python3 tools/maple_obj2glb.py çıktı.glb (çalışma klasöründe maple.obj olmalı)
import numpy as np, json, struct, sys
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
V=[];F=[];M=[];mi=-1
for l in open('maple.obj'):
    if l.startswith('v '): V.append(l.split()[1:4])
    elif l.startswith('usemtl'): mi+=1
    elif l.startswith('f '):
        ids=[int(t.split('/')[0])-1 for t in l.split()[1:]]
        for k in range(1,len(ids)-1): F.append((ids[0],ids[k],ids[k+1])); M.append(mi)
V=np.array(V,float); F=np.array(F); M=np.array(M)
print(len(V),len(F),np.bincount(M))
out=[]
for m in (0,1):
    f=F[M==m]; used=np.unique(f); print(m,len(f),'tris',len(used),'verts', V[used].min(0).round(2),V[used].max(0).round(2))
# bileşenler
n=len(V); a=np.concatenate([F[:,0],F[:,1]]); b=np.concatenate([F[:,1],F[:,2]])
nc,lab=connected_components(coo_matrix((np.ones(len(a)),(a,b)),shape=(n,n)),directed=False)
print('components',nc)
for m in (0,1):
    f=F[M==m]; l=lab[f[:,0]]; u,c=np.unique(l,return_counts=True); print(m,'comp',len(u),'tris/comp med',np.median(c),c.max())
rng=np.random.default_rng(7)
def comps(f): 
    l=lab[f[:,0]]; u,inv,c=np.unique(l,return_inverse=True,return_counts=True); return inv,c
# yapraklar
f=F[M==0]; inv,c=comps(f); keep=rng.random(len(c))<0.045; f=f[keep[inv]]
inv2=comps(f)[0]; 
# yapraklar: korunan her yaprağın merkezine rastgele eğimli küçük altıgen
cents=np.array([V[np.unique(f[inv2==k])].mean(0) for k in np.unique(inv2)])
pal=np.array([[0.62,0.12,0.08],[0.72,0.20,0.07],[0.55,0.08,0.10],[0.78,0.32,0.08]])
verts=[];cols=[];tris=[];base=0
for c in cents:
    ax=rng.normal(size=3); ax/=np.linalg.norm(ax); u=np.cross(ax,[0,1,0.3]); u/=np.linalg.norm(u); w=np.cross(ax,u)
    ang=np.arange(6)*np.pi/3; ring=[c+0.34*(np.cos(t)*u+np.sin(t)*w) for t in ang]
    verts.append(np.array([c]+ring)); cols.append(np.tile(pal[rng.integers(len(pal))],(7,1)))
    tris.append(np.array([[0,1+i,1+(i+1)%6] for i in range(6)])+base); base+=7
LV=np.concatenate(verts); LC=np.concatenate(cols); LT=np.concatenate(tris)
# dal
f=F[M==1]; inv,c=comps(f); big=c[inv]>=300; sm=(c[inv]<300)&(rng.random(len(f))<0.01)
f=f[big|sm]; vi=np.unique(f); mp=np.full(len(V),-1); mp[vi]=np.arange(len(vi))
BV=V[vi]; BT=mp[f]; BC=np.tile([0.30,0.21,0.15],(len(vi),1))
print('leaf tris',len(LT),'branch tris',len(BT))
allv=[(LV,LT,LC,True),(BV,BT,BC,False)]
buf=bytearray(); views=[];accs=[];prims=[];mats=[]
def add(arr,typ,comp,target,mm=False):
    while len(buf)%4: buf.append(0)
    arr=np.ascontiguousarray(arr);o=len(buf);buf.extend(arr.tobytes())
    views.append({'buffer':0,'byteOffset':o,'byteLength':arr.nbytes,'target':target})
    a={'bufferView':len(views)-1,'componentType':comp,'count':len(arr),'type':typ}
    if mm:a['min']=arr.min(0).tolist();a['max']=arr.max(0).tolist()
    accs.append(a);return len(accs)-1
for i,(v,t,c,ds) in enumerate(allv):
    v=v.astype(np.float32); t=t.astype(np.uint32)
    fn=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]); N=np.zeros_like(v)
    for k in range(3): np.add.at(N,t[:,k],fn)
    if ds: N[:]=[0,1,0]   # yapraklar: yukarı normal (yumuşak gölgeleme)
    N/=np.maximum(1e-9,np.linalg.norm(N,axis=1,keepdims=True))
    pa=add(v,'VEC3',5126,34962,True);na=add(N.astype(np.float32),'VEC3',5126,34962);ca=add(c.astype(np.float32),'VEC3',5126,34962);ia=add(t.reshape(-1),'SCALAR',5125,34963)
    prims.append({'attributes':{'POSITION':pa,'NORMAL':na,'COLOR_0':ca},'indices':ia,'material':i})
    mats.append({'pbrMetallicRoughness':{'metallicFactor':0,'roughnessFactor':0.9},'doubleSided':ds})
j={'asset':{'version':'2.0'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'mesh':0}],'meshes':[{'primitives':prims}],'materials':mats,'accessors':accs,'bufferViews':views,'buffers':[{'byteLength':len(buf)}]}
js=json.dumps(j,separators=(',',':')).encode();js+=b' '*((4-len(js)%4)%4)
while len(buf)%4: buf.append(0)
open(sys.argv[1],'wb').write(struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(buf))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(buf),0x004E4942)+bytes(buf))
