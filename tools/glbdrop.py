import json,struct,sys
src,dst=sys.argv[1:3]; drop=sys.argv[3].split(',')
b=open(src,'rb').read();L=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+L]);bn=b[20+L+8:]
# aura düğümlerini kaldır: mesh referanslarını sil
names=[n.get('name','') for n in j['nodes']]
dead={i for i,n in enumerate(names) if any(n.startswith(d) for d in drop)}
for i in dead: j['nodes'][i].pop('mesh',None)
for n in j['nodes']:
    if 'children' in n: n['children']=[c for c in n['children'] if c not in dead]
for s in j['scenes']: s['nodes']=[c for c in s['nodes'] if c not in dead]
# kullanılmayan mesh/malzeme/doku tamponlarını GLB yeniden yazarak temizleme glbslim'e bırakılır
js=json.dumps(j,separators=(',',':')).encode(); js+=b' '*((4-len(js)%4)%4)
open(dst,'wb').write(b'glTF'+struct.pack('<II',2,12+8+len(js)+8+len(bn))+struct.pack('<I',len(js))+b'JSON'+js+struct.pack('<I',len(bn))+b'BIN\0'+bn)
