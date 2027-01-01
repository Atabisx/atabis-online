# İkiz Alev Lordu (Eclipse of Twin Flames): ellerindeki ve ayaklarındaki katı alevleri renginden ayırıp atar, modeli yere indirip boylandırır.
# Kullanım: python3 tools/alevayir.py ara.glb cikti.glb   (ara.glb: meshypet.py --tris 200000)
import sys,json,struct,numpy as np,io
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
b=open(sys.argv[1],'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);o=28+n
p=j['meshes'][0]['primitives'][0];A=j['accessors'];V=j['bufferViews'];at=p['attributes']
g=lambda i,dt,k,s:np.frombuffer(b,dt,A[i]['count']*s,o+V[A[i]['bufferView']]['byteOffset']).reshape(-1,s)[:,:k]
P=g(at['POSITION'],'f4',3,3);U=g(at['TEXCOORD_0'],'u2',2,2);T=g(p['indices'],{5125:'u4',5123:'u2'}[A[p['indices']]['componentType']],1,1).reshape(-1,3).astype(int)
im=j['images'][j['textures'][j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['extensions']['EXT_texture_webp']['source']];v=V[im['bufferView']]
tx=np.asarray(Image.open(io.BytesIO(b[o+v['byteOffset']:o+v['byteOffset']+v['byteLength']])).convert('RGB')).astype(int);h,w=tx.shape[:2]
uv=U[T].mean(1)/65535;c=tx[np.clip((uv[:,1]*h).astype(int),0,h-1),np.clip((uv[:,0]*w).astype(int),0,w-1)];red=c[:,0]-(c[:,1]+c[:,2])/2
_,q=np.unique(P,axis=0,return_inverse=True);q=q.ravel();t=q[T];N=t.max()+1
C=P[T].mean(1)
from scipy.spatial import cKDTree
lum=c.mean(1);x,y,z=C.T
el=(np.abs(x)>.37)&(y>1.09);ay=(y<.74)&(z>.03)&(z<.26)&(np.abs(x)<.25)
m=((red>12)&(el|ay))|(ay&(lum>70)&(red>3)&(y<.62))
kd=cKDTree(C);nn=kd.query(C,k=14)[1]
diz=(y>.6)&(y<.76)&(z>-.06)&(z<.12)&(x<-.03)&(x>-.2);m|=diz&(red>12);ay=ay|diz
for _ in range(4): m=np.where(el|ay,(m*1.)[nn].mean(1)>.5,False)
m|=el&(y>1.3)
keep=~m;tk=t[keep];l2=connected_components(coo_matrix((np.ones(2*len(tk)),(np.r_[tk[:,0],tk[:,1]],np.r_[tk[:,1],tk[:,2]])),(N,N)),directed=False)[1][tk[:,0]]
bc=np.bincount(l2);print('parcalar',np.sort(bc[bc>0])[::-1][:12]);ok=bc[l2]>400;Tk=T[keep][ok];print(len(T),'->',len(Tk))
S=1.18;Y0=0.145
P2=P.copy();P2=(P2-np.array([.02,Y0,.05]))*S
bb=bytearray(b);off=o+V[A[at['POSITION']]['bufferView']]['byteOffset'];P2=P2.astype("f4");bb[off:off+P2.nbytes]=P2.astype('f4').tobytes()
ia=A[p['indices']];iv=V[ia['bufferView']];dt={5125:'u4',5123:'u2'}[ia['componentType']];d=Tk.astype(dt).tobytes();io_=o+iv['byteOffset'];bb[io_:io_+len(d)]=d
ia['count']=int(Tk.size);us=np.unique(Tk);A[at['POSITION']]['min']=P2[us].min(0).tolist();A[at['POSITION']]['max']=P2[us].max(0).tolist();print(P2[us].min(0),P2[us].max(0))
tk2=Tk[(P[Tk].mean(1)[:,1]<.35)];c2=np.clip((U[tk2].mean(1)/65535*[w,h]).astype(int),0,w-1);rm=(tx[...,0]-(tx[...,1]+tx[...,2])/2>6);mk=np.zeros((h,w),bool)
for dx in range(-10,11,2):
    for dy in range(-10,11,2): mk[np.clip(c2[:,1]+dy,0,h-1),np.clip(c2[:,0]+dx,0,w-1)]=True
t2=tx.copy();q2=mk&rm;t2[q2]=(t2[q2].mean(1,keepdims=True)*.22).astype(int);sb=io.BytesIO();Image.fromarray(t2.astype('u1')).save(sb,'WEBP',quality=92);sb=sb.getvalue()
while len(bb)%4: bb.append(0)
v['byteOffset']=len(bb)-o;v['byteLength']=len(sb);bb+=sb
while len(bb)%4: bb.append(0)
j['buffers'][0]['byteLength']=len(bb)-o
js=json.dumps(j,separators=(',',':')).encode();js+=b' '*(-len(js)%4);bn=bytes(bb[o:])
open(sys.argv[2],'wb').write(struct.pack('<III',0x46546C67,2,28+len(js)+len(bn))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(bn),0x004E4942)+bn)
