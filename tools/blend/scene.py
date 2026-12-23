import sys;sys.path.insert(0,'/tmp/sl')
from ext import *
import struct,json,math
# --- load all mesh objects once
OBJ={}
for o in b.blocks_of(b'OB\0\0'):
    r=b.raw(o);n=getf(b,'ID',r,'name')[2:]
    if getf(b,'Object',r,'type')!=1:continue
    mm=mepos.get(getf(b,'Object',r,'data'))
    if not mm:continue
    V,ls,tl,mnr,Lp,uv,mn=mesh_data(mm)
    OBJ[n]=(V,ls,tl,Lp,uv)
def tris(n):
    """local-space triangles: (pos[N,3 blender local], uv[N,2]) per corner, N=3*T"""
    V,ls,tl,Lp,uv=OBJ[n];P=[];U=[]
    for s,t in zip(ls,tl):
        for k in range(1,t-1):
            for c in (0,k,k+1):
                P.append(V[Lp[s+c]]);U.append(uv[s+c] if uv is not None else (0.5,0.5))
    return np.array(P,np.float32),np.array(U,np.float32)
def rotz(a):
    c,s=math.cos(a),math.sin(a);return np.array([[c,-s,0],[s,c,0],[0,0,1]])
class Scene:
    def __init__(s):s.P=[];s.U=[]
    def add(s,n,x,y,z=0,rot=0,sc=1.0,dz=0,keep_origin=True):
        P,U=tris(n);P=(P@rotz(rot).T)*sc+np.array([x,y,z+dz]);s.P.append(P);s.U.append(U)
    def glb(s,path,tex):
        P=np.concatenate(s.P);U=np.concatenate(s.U)
        # blender z-up -> gltf y-up: (x,y,z)->(x,z,-y); reverse winding stays since handedness preserved by this rotation
        G=np.stack([P[:,0],P[:,2],-P[:,1]],1).astype(np.float32)
        UV=U.copy();UV[:,1]=1-UV[:,1]
        key=np.round(np.concatenate([G*1000,UV*10000],1)).astype(np.int64)
        _,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True)
        G=G[first];UV=UV[first].astype(np.float32);idx=inv.reshape(-1).astype(np.uint32)
        write(path,G,None,UV,tex,idx)
def write(path,P,N,UV,tex,idx):
    n=len(P)
    bin_=b'';views=[];acc=[]
    def add(arr,target,comp,typ,mm=False):
        nonlocal bin_
        while len(bin_)%4:bin_+=b'\0'
        off=len(bin_);bin_+=arr.tobytes();views.append({'buffer':0,'byteOffset':off,'byteLength':arr.nbytes,'target':target})
        a={'bufferView':len(views)-1,'componentType':comp,'count':len(arr),'type':typ}
        if mm:a['min']=arr.min(0).tolist();a['max']=arr.max(0).tolist()
        acc.append(a);return len(acc)-1
    ap=add(P,34962,5126,'VEC3',True);au=add(UV,34962,5126,'VEC2');ai=add(idx,34963,5125,'SCALAR')
    while len(bin_)%4:bin_+=b'\0'
    img=open(tex,'rb').read();off=len(bin_);bin_+=img;views.append({'buffer':0,'byteOffset':off,'byteLength':len(img)})
    g={'asset':{'version':'2.0'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'mesh':0}],
       'meshes':[{'primitives':[{'attributes':{'POSITION':ap,'TEXCOORD_0':au},'indices':ai,'material':0}]}],
       'materials':[{'pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':0,'roughnessFactor':1}}],
       'textures':[{'source':0,'sampler':0}],'samplers':[{'magFilter':9728,'minFilter':9728,'wrapS':33071,'wrapT':33071}],'images':[{'bufferView':len(views)-1,'mimeType':'image/png'}],
       'bufferViews':views,'accessors':acc,'buffers':[{'byteLength':len(bin_)}]}
    js=json.dumps(g,separators=(',',':')).encode()
    while len(js)%4:js+=b' '
    while len(bin_)%4:bin_+=b'\0'
    open(path,'wb').write(b'glTF'+struct.pack('<II',2,12+8+len(js)+8+len(bin_))+struct.pack('<I',len(js))+b'JSON'+js+struct.pack('<I',len(bin_))+b'BIN\0'+bin_)
TEX='/tmp/sl/tex/Texture/EA02_LPNP-Slavika_Colorsheet_v1.png'
if __name__=='__main__':
    S=Scene()
    S.add('EA03_Village_Hut_Foundation_02b',0,0)
    zb=1.6
    S.add('EA03_Village_Hut_Wall_Painted_Side_02c',0,-4.4,zb)
    S.add('EA03_Village_Hut_Wall_Painted_Side_02e',0,4.4,zb)
    S.add('EA03_Village_Hut_Wall_Painted_Front_02a',-9.8,0,zb)
    S.add('EA03_Village_Hut_Wall_Front_04b',9.8,0,zb)
    S.add('EA03_Village_Hut_Roof_01c',1,0,zb+3.1)
    S.glb('/tmp/mv/hut.glb',TEX);print('ok',len(OBJ))
