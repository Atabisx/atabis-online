import json,struct,sys
src,dst=sys.argv[1:3]
b=open(src,'rb').read();L=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+L]);bn=b[20+L+8:]
used=[n['mesh'] for n in j['nodes'] if 'mesh' in n]
prims=[p for i in used for p in j['meshes'][i]['primitives']]
j['meshes']=[{'name':'w','primitives':prims}]; j['nodes']=[{'mesh':0,'name':'w'}]; j['scenes']=[{'nodes':[0]}]
js=json.dumps(j,separators=(',',':')).encode(); js+=b' '*((4-len(js)%4)%4)
open(dst,'wb').write(b'glTF'+struct.pack('<II',2,12+8+len(js)+8+len(bn))+struct.pack('<I',len(js))+b'JSON'+js+struct.pack('<I',len(bn))+b'BIN\0'+bn)
print(len(prims),'prim')
