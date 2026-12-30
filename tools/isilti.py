# GLB'nin renk dokusunu ışıma olarak da kullanır: koyu yerler koyu kalır, parlak desenler gece de görünür (dosya büyümez).
# Kullanım: python3 tools/isilti.py model.glb 0.5
import sys, json, struct
f, k = sys.argv[1], float(sys.argv[2]); b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n])
for m in g['materials']: m['emissiveTexture'] = {'index': m['pbrMetallicRoughness']['baseColorTexture']['index']}; m['emissiveFactor'] = [k] * 3
j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); r = b[20 + n:]
open(f, 'wb').write(struct.pack('<III', 0x46546C67, 2, 20 + len(j) + len(r)) + struct.pack('<II', len(j), 0x4E4F534A) + j + r)
