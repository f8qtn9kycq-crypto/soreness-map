# coding: utf-8
"""由固定版本的 MIT 路徑與明確舊位置對照產生靜態圖形。無網路或產品相依套件。"""
import json,re,pathlib
root=pathlib.Path(__file__).resolve().parent.parent
source=root/'scripts/source'
SHA='8ed39ac2ae9cb46fb79d77eedec7e5b029a75174'
def read_model(filename):
 s=(source/filename).read_text().split('= [',1)[1].rsplit('];',1)[0]
 s=re.sub(r'//[^\n]*','',s);s=re.sub(r'\b(slug|color|path|common|left|right)\s*:',r'"\1":',s);s=re.sub(r',\s*([}\]])',r'\1',s)
 return json.loads(re.sub(r',\s*([}\]])',r'\1','['+s+']'))
models={'F':read_model('assets_bodyFemaleFront.ts'),'B':read_model('assets_bodyFemaleBack.ts')}
outlines=re.findall(r'\bd="([^"]+)"',(source/'components_SvgFemaleWrapper.tsx').read_text())
# 已確認的 C 成對頭頸與盤髮；肩膀以下保留固定來源曲線。
def segments(s):
    tokens = list(re.finditer(r'[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?', s))
    x = y = 0
    i = 0
    command = ''
    result = []
    while i < len(tokens):
        if tokens[i][0].isalpha():
            command = tokens[i][0]
            i += 1
        if command == 'z':
            break
        count = {'m': 2, 'c': 6, 'l': 2, 'h': 1, 'v': 1, 'H': 1, 'V': 1}[command]
        start = tokens[i].start()
        nums = [float(t[0]) for t in tokens[i:i+count]]
        i += count
        if command in ('m', 'c', 'l'):
            x += nums[-2]
            y += nums[-1]
        elif command == 'h':
            x += nums[-1]
        elif command == 'v':
            y += nums[-1]
        elif command == 'H':
            x = nums[-1]
        elif command == 'V':
            y = nums[-1]
        result.append((start, x, y))
        if command == 'm':
            command = 'l'
    return result

f = segments(outlines[0])
b = segments(outlines[1])
assert abs(f[4][1]-353.24) < .001 and abs(f[237][1]-287.63) < .001
assert abs(b[3][1]-1175.41) < .001
b_end = next(i for i, (start, x, y) in enumerate(b) if outlines[1][start:].startswith('0.031,-0.22254'))
assert abs(b[b_end-1][1]-1109.73) < .001
body_f = 'M353.24 235.51 c ' + outlines[0][f[5][0]:f[238][0]].rstrip()
body_b = 'M1175.41 235.17 c ' + outlines[1][b[4][0]:b[b_end][0]].rstrip()
# Existing body/shoulder curves are copied unchanged between the neck-root anchors.
head_f = ' C288 223 286 214 278 205 C267 191 262 176 260 159 C252 163 248 158 248 150 C246 138 250 131 257 135 C254 90 272 48 320 45 C368 48 386 90 383 135 C390 131 394 138 392 150 C392 158 388 163 380 159 C378 178 373 192 362 205 C355 214 352 223 353.24 235.51 Z'
head_b = ' C1110 216 1105 200 1098 191 C1086 181 1080 166 1079 151 C1071 153 1067 145 1069 135 C1070 128 1073 127 1077 132 C1076 90 1094 48 1140 45 C1186 48 1204 90 1203 132 C1207 127 1210 128 1211 135 C1213 145 1209 153 1201 151 C1200 168 1193 183 1182 194 C1176 205 1174 221 1175.41 235.17 Z'
front_hair = [{'fill': '#a99c78', 'stroke': '#736c55', 'stroke-width': '2.5', 'd': 'M292 49 C294 38 304 31 317 30 C331 29 343 35 347 48 Z'}, {'fill': '#c7bd9b', 'stroke': '#736c55', 'stroke-width': '2.5', 'stroke-linejoin': 'round', 'd': 'M257 135 C250 85 272 42 320 42 C368 42 390 85 383 135 L375 134 C374 121 373 111 367 103 C334 104 297 91 277 73 C267 89 264 113 265 137 Z'}, {'fill': 'none', 'stroke': '#817759', 'stroke-width': '2.3', 'stroke-linecap': 'round', 'd': 'M300 41 C311 34 327 33 338 40'}, {'fill': 'none', 'stroke': '#817759', 'stroke-width': '2.3', 'stroke-linecap': 'round', 'd': 'M279 69 C300 87 333 100 364 99 Q369 99 371 96'}, {'fill': 'none', 'stroke': '#817759', 'stroke-width': '2.3', 'stroke-linecap': 'round', 'd': 'M296 53 C316 60 338 82 358 90 Q364 92 368 91'}]
rear_hair = [{'fill': '#c7bd9b', 'stroke': '#736c55', 'stroke-width': '2.5', 'stroke-linejoin': 'round', 'd': 'M1077 132 C1071 104 1081 69 1107 50 C1123 37 1141 36 1159 43 C1185 52 1205 81 1203 112 C1205 139 1193 169 1178 192 C1171 203 1165 211 1160 215 C1151 212 1141 202 1134 203 C1127 203 1120 209 1113 214 C1105 208 1095 191 1090 178 C1083 162 1078 146 1077 132 Z'}, {'fill': '#8e7d57', 'fill-opacity': '.46', 'stroke': 'none', 'd': 'M1096 148 C1107 159 1137 162 1156 151 C1174 141 1185 124 1190 108 C1189 127 1182 145 1160 159 C1138 172 1109 165 1096 148 Z'}, {'fill': '#675d44', 'd': 'M1093 145 C1107 158 1136 161 1156 149 C1174 139 1185 124 1190 108 C1186 127 1178 143 1158 155 C1138 167 1107 161 1093 145 Z'}, {'fill': 'none', 'stroke': '#534730', 'stroke-width': '2.4', 'stroke-linecap': 'round', 'd': 'M1118 159 Q1139 164 1157 152'}, {'fill': 'none', 'stroke': '#817759', 'stroke-width': '2.3', 'stroke-linecap': 'round', 'd': 'M1084 119 C1089 88 1107 64 1132 47 C1142 42 1151 42 1159 46 C1178 55 1179 77 1167 102 C1156 124 1137 134 1117 130 C1098 127 1091 117 1095 104 C1100 80 1120 60 1141 50'}, {'fill': 'none', 'stroke': '#817759', 'stroke-width': '2.3', 'stroke-linecap': 'round', 'd': 'M1103 107 C1108 87 1123 67 1142 57 C1154 51 1164 55 1166 65 C1170 83 1157 106 1140 115 C1127 122 1113 120 1106 114'}, {'fill': 'none', 'stroke': '#817759', 'stroke-width': '2.3', 'stroke-linecap': 'round', 'd': 'M1120 114 C1125 96 1138 80 1153 69'}, {'fill': 'none', 'stroke': '#817759', 'stroke-width': '2.3', 'stroke-linecap': 'round', 'd': 'M1083 126 C1095 145 1127 151 1151 136 C1172 123 1183 101 1185 80'}, {'fill': 'none', 'stroke': '#817759', 'stroke-width': '2.3', 'stroke-linecap': 'round', 'd': 'M1092 145 C1107 160 1137 162 1156 151 C1178 139 1191 119 1193 99'}, {'fill': 'none', 'stroke': '#817759', 'stroke-width': '2.3', 'stroke-linecap': 'round', 'd': 'M1091 160 Q1107 165 1119 157 M1099 177 Q1118 174 1128 158 M1110 194 Q1127 179 1135 160 M1127 202 Q1139 185 1141 160 M1146 207 Q1148 184 1148 157 M1163 204 Q1163 180 1157 152 M1177 185 Q1174 162 1167 145 M1187 167 Q1184 150 1177 136 M1194 148 Q1193 134 1186 123'}]
# Sparse, flat illustration details. All body/head outlines and hit paths stay fixed.
front_hair[1]['d'] = 'M257 135 C251 85 274 42 320 42 C366 42 389 85 383 135 L375 134 C375 119 372 108 365 100 C337 105 301 91 279 74 C269 90 264 113 265 137 Z'
front_hair[3]['d'] = 'M280 68 C302 83 335 99 363 96'
front_hair[4]['d'] = 'M301 51 C321 59 345 82 367 88'
rear_hair = [
 {'fill':'#c7bd9b','stroke':'#736c55','stroke-width':'2.5','stroke-linejoin':'round','d':'M1077 132 C1073 92 1093 48 1137 42 C1181 39 1207 84 1203 127 C1201 153 1187 183 1163 201 Q1143 211 1123 201 C1099 187 1081 156 1077 132 Z'},
 {'fill':'none','stroke':'#817759','stroke-width':'2.3','stroke-linecap':'round','d':'M1086 119 C1089 89 1108 62 1134 51 M1150 51 C1175 63 1194 90 1195 119'},
 {'fill':'#b5a883','stroke':'#736c55','stroke-width':'2.5','d':'M1120 96 C1127 80 1152 78 1166 91 C1182 107 1162 130 1142 135 C1123 140 1110 121 1120 96 Z'},
 {'fill':'none','stroke':'#817759','stroke-width':'2.3','stroke-linecap':'round','d':'M1121 107 C1133 106 1152 98 1163 91 M1127 124 Q1151 119 1169 102 M1089 138 Q1104 157 1125 143 M1190 139 Q1178 157 1164 144 M1107 171 Q1121 181 1130 149 M1178 171 Q1165 181 1156 148'},
]
face = [
 {'fill':'none','stroke':'#736c55','stroke-width':'2','stroke-linecap':'round','d':'M280 128 Q290 122 300 126 M340 126 Q350 122 360 128 M283 140 Q290 144 297 140 M343 140 Q350 144 357 140 M319 145 Q315 159 322 159 M305 178 Q320 185 335 178 M278 205 Q320 232 362 205'},
]
# Reference-guided side part, swept updo and sparse open-eye features.
front_hair[1]['d']='M257 135 C252 85 276 42 320 42 C365 42 388 84 383 135 L376 134 Q376 113 367 102 C335 100 299 86 281 65 C269 82 264 111 265 137 Z'
front_hair[3]['d']='M281 59 C307 68 343 92 370 97 M294 49 C319 56 346 74 366 88'
front_hair[4]['d']='M279 76 Q314 101 355 102'
rear_hair[2]['d']='M1110 109 C1112 85 1144 71 1164 86 C1188 104 1172 136 1149 150 C1128 164 1105 145 1110 109 Z'
rear_hair[3]['d']='M1120 105 C1125 87 1151 84 1164 96 M1118 123 Q1144 124 1168 102 M1125 142 Q1151 139 1170 119 M1087 135 Q1099 153 1120 151 M1190 136 Q1178 156 1159 155 M1107 176 Q1120 179 1130 157 M1178 176 Q1164 181 1153 161'
face=[{'fill':'none','stroke':'#736c55','stroke-width':'2','stroke-linecap':'round','d':'M280 128 Q290 123 300 127 M340 127 Q350 123 360 128 M281 140 Q290 133 299 140 Q290 146 281 140 M341 140 Q350 133 359 140 Q350 146 341 140 M319 147 Q315 160 322 160 M307 179 Q320 175 333 179 M309 183 Q320 187 331 183 M278 205 Q320 232 362 205'}, {'fill':'#736c55','stroke':'none','d':'M287 139 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M347 139 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0'}]
# Toe separations in front; heel/arch cues at back. Original silhouettes stay fixed.
feet={}
for view,axis,center in [('F',320,270),('B',1143,1090)]:
 paths=[]
 if view=='F':
  d='M250 1405 q-1 8 -4 12 M259 1408 l-2 10 M268 1409 l-1 10 M277 1408 l0 9 M285 1405 l1 10'
 else:
  d='M1076 1364 Q1070 1381 1077 1391 Q1087 1397 1098 1389 M1068 1405 Q1086 1409 1103 1403'
 for mirror in [False,True]:
  paths.append({'fill':'none','stroke':'#736c55','stroke-width':'2','stroke-linecap':'round','d':d,**({'transform':f'translate({2*axis} 0) scale(-1 1)'} if mirror else {})})
 feet[view]=paths
chin = 'M278 205 C293 225 307 231 320 231 C333 231 347 225 362 205'

outlines=[body_f+head_f,body_b+head_b]
legacy=json.loads((source/'legacy-locations.json').read_text())
patch_file=source/'label-points.json';patches=json.loads(patch_file.read_text()) if patch_file.exists() else {}
view_boxes={'F':['-50 -40 734 1538','140 205 360 230','-35 285 710 525','180 295 280 410','175 560 290 500','190 965 260 500'],'B':['756 0 774 1448','960 205 360 230','785 285 710 525','1000 295 280 410','995 560 290 500','1010 965 260 500']}
def hair(view):
 if view=='F':
  shared = rear_hair[0]
  strands = next(path for path in rear_hair if path.get('stroke-width') == '2.3')
  palette = [dict(front_hair[0], stroke=shared['stroke'], **{'stroke-width': shared['stroke-width']}),
             dict(shared, d=front_hair[1]['d'])]
  palette.extend(dict(strands, d=path['d']) for path in front_hair[2:])
  return {'hairBack':'','hairFront':'','hairLines':[],'frontHair':palette}
 return {'hairBack':'','hairFront':'','hairLines':[],'rearHair':rear_hair}

views={view:{'viewBox':view_boxes[view][0],'outline':outlines[n],'art':([{'slug':'head','path':chin}] if view=='F' else []),'face':(face if view=='F' else []),'feet':feet[view],**hair(view)} for n,view in enumerate(['F','B'])}

# Keep the legacy outline immutable; new recordings opt into a localized foot pose.
def foot_pose(body, view):
 if view=='F': return body+head_f
 a=segments('m'+body[1:])
 # Replace only the two foot runs; re-enter relative cubic commands at exact anchors.
 spans=[(81,93,'C1208 1377 1214 1388 1228 1392 C1242 1397 1262 1405 1258 1414 C1254 1422 1236 1422 1220 1417 Q1203 1410 1187 1423 Q1172 1433 1168 1418 C1156 1420 1162 1380 1166.04 1350.34 c '),
        (133,146,'C1118 1380 1126 1402 1121 1423 Q1117 1438 1096 1438 L1062 1438 Q1051 1436 1055 1423 C1057 1406 1076 1389 1075.28 1358.66 c ')]
 for start,end,replacement in reversed(spans):body=body[:a[start][0]]+replacement+body[a[end+1][0]:]
 return body+head_b
views['F']['footPoseOutline']=foot_pose(body_f,'F')
views['B']['footPoseOutline']=foot_pose(body_b,'B')

def native(view,slug,side):
 # Upstream left/right are screen-side fragments. Convert to the recorder's anatomical side.
 src='left' if (view=='F')==(side=='R') else 'right'
 part=next(a for a in models[view] if a['slug']==slug)
 return ' '.join(re.sub(r'^\s*m', 'M', d) for d in part['path'].get(src,[]))
def ellipse(x,y,rx,ry):return f'M{x-rx} {y}a{rx} {ry} 0 1 0 {2*rx} 0a{rx} {ry} 0 1 0 {-2*rx} 0Z'
# Native-coordinate polygons/ellipses for locations not represented as distinct source muscles.
# Values describe body-surface recording areas, never a diagnosis or anatomical tissue boundary.
custom={
 ('F','hipFlexor'):(255,655,30,35),('F','itBand'):(212,810,13,100),
 ('B','rhomboid'):(1111,380,18,48),('B','rotator'):(1057,351,34,27),
 ('B','gluteMed'):(1056,632,32,26),('B','achilles'):(1105,1293,11,32),
 ('F','jNeck'):(294,273,26,31),('B','jNeck'):(1114,263,25,30),
 ('F','jShoulder'):(195,320,40,40),('B','jShoulder'):(1015,320,40,40),
 ('F','jElbow'):(150,484,34,35),('B','jElbow'):(970,484,34,35),
 ('F','jWrist'):(74,649,25,25),('B','jWrist'):(894,649,25,25),
 ('F','jHand'):(35,710,32,42),('B','jHand'):(855,710,32,42),
 ('B','jThoracic'):(1118,402,21,68),('B','jLumbar'):(1119,550,20,49),
 ('B','jSI'):(1107,615,22,23),('F','jHip'):(239,652,39,39),
 ('F','jKnee'):(246,991,34,34),('B','jKnee'):(1066,991,34,34),
 ('F','jAnkle'):(272,1324,25,28),('B','jAnkle'):(1092,1324,25,28),
 ('F','jFoot'):(264,1407,36,28),('B','jFoot'):(1084,1407,36,28),
}
# Source muscle slug and seed score marker. Native SVG tests refine only marker positions.
slugs={
 ('F','scm'):('neck',(302,280)),('F','traps'):('trapezius',(265,291)),('F','chest'):('chest',(267,371)),
 ('F','deltoid'):('deltoids',(207,330)),('F','biceps'):('biceps',(173,420)),('F','forearmF'):('forearm',(128,565)),
 ('F','abs'):('abs',(287,534)),('F','obliques'):('obliques',(249,537)),('F','quads'):('quadriceps',(248,810)),
 ('F','adductors'):('adductors',(291,817)),('F','shin'):('tibialis',(260,1152)),
 ('B','traps'):('trapezius',(1087,307)),('B','lats'):('upper-back',(1065,433)),
 ('B','erector'):('lower-back',(1111,545)),('B','rearDelt'):('deltoids',(1015,335)),
 ('B','triceps'):('triceps',(1009,430)),('B','forearmE'):('forearm',(951,562)),
 ('B','gluteMax'):('gluteal',(1078,714)),('B','hamstrings'):('hamstring',(1082,873)),('B','calf'):('calves',(1107,1096)),
}
locations=[];rows=[]
for z in legacy['Z']:
 id,visible=z[:2]
 for view in ['F','B']:
  if view not in visible:continue
  center=320 if view=='F' else 1140
  for side in ['R','L']:
   on_screen_left=(view=='F')==(side=='R')
   if (view,id) in slugs:
    slug,seed=slugs[view,id];path=native(view,slug,side);x,y=seed
    if not on_screen_left:x=2*center-x
   else:
    x,y,rx,ry=custom[view,id]
    if not on_screen_left:x=2*center-x
    path=ellipse(x,y,rx,ry)
   assert path,(view,id,side)
   key=f'{view}:{id}.{side}';point=patches.get(key,[x,y])
   locations.append({'id':id,'view':view,'side':side,'path':path,'labelPoint':point})
 name=legacy['N'][id][0];ref=' / '.join(f"{v}:{slugs[v,id][0] if (v,id) in slugs else '自繪體表示意'}" for v in ['F','B'] if v in visible)
 rows.append(f'| `{id}` | {name} | {visible} | {ref} |')
output={'source':{'repo':'https://github.com/HichamELBSI/react-native-body-highlighter','sha':SHA,'license':(source/'LICENSE').read_text()},'views':views,'locations':locations,'zooms':view_boxes}
(root/'assets/female-map.js').write_text('// F2 + C paired head and reference bun. Generated by scripts/build-female-map.py. MIT notice embedded below.\nwindow.FEMALE_MAP = '+json.dumps(output,ensure_ascii=False,indent=2)+';\n')
doc='''# 女性人體圖與既有位置對照

固定來源：`8ed39ac2ae9cb46fb79d77eedec7e5b029a75174`。37類／74左右key保持不變；依原本可見性共92個位置（正面44、背面48）。F/B共用key仍為同一觀察，不增加前後維度或改寫歷史。

左右一律是使用者本人的左右。來源左右欄位表示畫面位置，故正面來源left→本人R、right→本人L；背面來源left→本人L、right→本人R。不因圖像換成女性就猜測或更改歷史紀錄。

來源肌群碎片合併成既有位置；自繪橢圓只表示體表附近。髖前側、肩後側／旋轉肌群、肩胛內側、臀中肌、髂脛束附近、阿基里斯腱及脊柱相關位置均不主張精確組織邊界。中央或更細的位置仍使用備註。未經真人物理治療師／教練定位驗收。

| 穩定ID | 顯示名稱 | 可見面 | 路徑依據 |
|---|---|---|---|
'''+ '\n'.join(rows)+'''

## 可重現來源與限制

`python3 scripts/build-female-map.py` 從已固定的來源資產、舊位置定義與標示點修正檔產生圖形；不需網路。`scripts/source/label-points.json` 是瀏覽器原生 SVG 命中驗證後的分數標示點，只改顯示位置，不代表專業臨床校準。原生驗證亦不能證明位置的醫療正確性。

37個舊位置全部保留且各側可用文字清單選取。細碎或相疊熱區會提供候選，避免由頂層圖形任意決定。C版頭頸盤髮為裝飾，不參與點選命中，頸肩高亮放在其上方。圖形來源MIT授權見 `THIRD-PARTY-NOTICES.md`。
'''
(root/'docs/female-map-locations.md').write_text(doc)
print(f'{len(locations)} locations; {len({p["id"]+"."+p["side"] for p in locations})} unique keys')
