import struct,sys
class Blend:
    def __init__(s,path):
        d=open(path,'rb').read();s.d=d
        assert d[:7]==b'BLENDER'
        s.ptr=8 if d[7:8]==b'-' else 4
        s.le=d[8:9]==b'v'
        # header: BLENDER-v306 : '-'=64bit, 'v'=little
        s.ps=8 if d[7:8]==b'-' else 4
        s.e='<' if d[8:9]==b'v' else '>'
        s.ver=d[9:12]
        o=12;s.blocks=[];s.byptr={}
        while True:
            code=d[o:o+4];sz,=struct.unpack(s.e+'i',d[o+4:o+8]);old,=struct.unpack(s.e+('Q' if s.ps==8 else 'I'),d[o+8:o+8+s.ps])
            sdna,cnt=struct.unpack(s.e+'ii',d[o+8+s.ps:o+16+s.ps]);hl=16+s.ps
            b=(code,sz,old,sdna,cnt,o+hl);s.blocks.append(b)
            if old: s.byptr[old]=b
            o+=hl+sz
            if code==b'ENDB':break
        s.local={};cur=None
        for bl in s.blocks:
            if bl[0]!=b'DATA': cur=bl[2] if bl[2] else id(bl);s.local[cur]={}
            elif cur is not None and bl[2]: s.local[cur].setdefault(bl[2],bl)
        s.owner_of={}
        for bl in s.blocks:
            if bl[0]!=b'DATA' and bl[2]: s.owner_of[bl[2]]=bl[2]
        s.parse_dna()
    def parse_dna(s):
        b=[x for x in s.blocks if x[0]==b'DNA1'][0];d=s.d;base=b[5];o=base+8
        n,=struct.unpack(s.e+'i',d[o:o+4]);o+=4;names=[]
        for i in range(n):
            e=d.index(b'\0',o);names.append(d[o:e].decode());o=e+1
        o=base+(((o-base)+3)&~3);o+=4;n,=struct.unpack(s.e+'i',d[o:o+4]);o+=4;types=[]
        for i in range(n):
            e=d.index(b'\0',o);types.append(d[o:e].decode());o=e+1
        o=base+(((o-base)+3)&~3);o+=4;sizes=struct.unpack(s.e+'%dh'%n,d[o:o+2*n]);o+=2*n;o=base+(((o-base)+3)&~3)
        o+=4;n,=struct.unpack(s.e+'i',d[o:o+4]);o+=4;structs=[]
        for i in range(n):
            t,nf=struct.unpack(s.e+'hh',d[o:o+4]);o+=4;f=[]
            for j in range(nf):
                ty,nm=struct.unpack(s.e+'hh',d[o:o+4]);o+=4;f.append((types[ty],names[nm]))
            structs.append((types[t],f))
        s.names=names;s.types=types;s.tsize=dict(zip(types,sizes));s.structs=structs;s.sidx={st[0]:i for i,st in enumerate(structs)}
        # layouts
        s.layout={}
        for tn,f in structs:
            off=0;L={}
            for ty,nm in f:
                isp=nm.startswith('*') or nm.startswith('(*')
                import re
                base=re.sub(r'\[.*','',nm.lstrip('*')) if not nm.startswith('(*') else nm
                cnt=1
                for m in re.findall(r'\[(\d+)\]',nm):cnt*=int(m)
                sz=s.ps if isp else s.tsize.get(ty,0)
                L[base]=(off,ty,isp,cnt,sz)
                off+=sz*cnt
            s.layout[tn]=L
    def blocks_of(s,code):return [b for b in s.blocks if b[0]==code]
    def raw(s,b):return s.d[b[5]:b[5]+b[1]]
    def field(s,tn,buf,off0,name):
        o,ty,isp,cnt,sz=s.layout[tn][name]
        return o+off0
    def rp(s,buf,o):return struct.unpack_from(s.e+('Q' if s.ps==8 else 'I'),buf,o)[0]

def getf(b,tn,buf,name,base=0):
    o,ty,isp,cnt,sz=b.layout[tn][name]
    o+=base
    if isp:return b.rp(buf,o)
    if ty=='int':return struct.unpack_from(b.e+('%di'%cnt),buf,o) if cnt>1 else struct.unpack_from(b.e+'i',buf,o)[0]
    if ty=='short':return struct.unpack_from(b.e+('%dh'%cnt),buf,o) if cnt>1 else struct.unpack_from(b.e+'h',buf,o)[0]
    if ty=='float':return struct.unpack_from(b.e+('%df'%cnt),buf,o) if cnt>1 else struct.unpack_from(b.e+'f',buf,o)[0]
    if ty=='char':
        raw=buf[o:o+cnt]; return raw.split(b'\0')[0].decode('utf8','replace') if cnt>1 else raw[0]
    return buf[o:o+sz*cnt]
def block_data(b,ptr,owner=None):
    bl=(b.local.get(owner,{}).get(ptr) if owner else None) or (b.byptr.get(ptr) if owner is None else None)
    return (b.d[bl[5]:bl[5]+bl[1]],bl) if bl else (None,None)
def layers(b,mesh,cdname,owner=None):
    cd=b.layout['Mesh'][cdname][0]; tot=struct.unpack_from(b.e+'i',mesh,cd+220)[0]
    lp=b.rp(mesh,cd);data,_=block_data(b,lp,owner);out={}
    sz=b.tsize['CustomDataLayer'];L=b.layout['CustomDataLayer']
    for i in range(tot):
        t=getf(b,'CustomDataLayer',data,'type',i*sz);nm=getf(b,'CustomDataLayer',data,'name',i*sz);dp=getf(b,'CustomDataLayer',data,'data',i*sz)
        out[(nm,t)]=dp
    return out
