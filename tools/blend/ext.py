import sys;sys.path.insert(0,'/tmp/sl')
from bl import *
import numpy as np
b=Blend('/mnt/user-data/uploads/c0e3e315-slavica_free_2026.blend')
mepos={x[2]:x for x in b.blocks_of(b'ME\0\0')}
def matname(p):
    d,bl=block_data(b,p)
    return getf(b,'ID',d,'name')[2:] if d else None
def mesh_data(mm):
    ow=mm[2];m=b.raw(mm);nv=getf(b,'Mesh',m,'totvert');npoly=getf(b,'Mesh',m,'totpoly');nl=getf(b,'Mesh',m,'totloop')
    vl=layers(b,m,'vdata',ow);ll=layers(b,m,'ldata',ow);pl=layers(b,m,'pdata',ow)
    vd,_=block_data(b,vl[('',0)],ow);V=np.frombuffer(vd[:nv*b.tsize['MVert']],dtype=np.uint8).reshape(nv,-1)[:,:12].copy().view('<f4').reshape(nv,3)
    pd,_=block_data(b,pl[('',25)],ow);P=np.frombuffer(pd[:npoly*12],dtype='<i4').reshape(npoly,3)  # loopstart,totloop, (mat_nr short, flag char, pad)
    mat_nr=np.frombuffer(pd[:npoly*12],dtype='<i2').reshape(npoly,6)[:,4]
    ld,_=block_data(b,ll[('',26)],ow);Lp=np.frombuffer(ld[:nl*8],dtype='<i4').reshape(nl,2)[:,0]
    uv=None
    for k,p in ll.items():
        if k[1]==16:
            ud,_=block_data(b,p,ow);uv=np.frombuffer(ud[:nl*12],dtype='<f4').reshape(nl,3)[:,:2]
            break
    mats=getf(b,'Mesh',m,'mat');mn=[]
    if mats:
        md,_=block_data(b,mats,ow);tc=getf(b,'Mesh',m,'totcol')
        for i in range(tc):mn.append(matname(b.rp(md,i*b.ps)))
    return V,P[:,0],P[:,1],mat_nr,Lp,uv,mn
if __name__=='__main__':
    print(b.tsize['MVert'],b.tsize['MPoly'],b.tsize['MLoop'])
    rows=[]
    for o in b.blocks_of(b'OB\0\0'):
        r=b.raw(o)
        if getf(b,'Object',r,'type')!=1:continue
        mm=mepos.get(getf(b,'Object',r,'data'))
        if not mm:continue
        V,ls,tl,mn_,Lp,uv,mn=mesh_data(mm)
        M=np.array(getf(b,'Object',r,'obmat')).reshape(4,4).T
        W=(np.c_[V,np.ones(len(V))]@M.T)[:,:3]
        rows.append((getf(b,'ID',r,'name')[2:],mn,W.min(0).round(1),W.max(0).round(1),len(V),getf(b,'Object',r,'parent')!=0, uv is not None))
    for x in rows:print(x)
