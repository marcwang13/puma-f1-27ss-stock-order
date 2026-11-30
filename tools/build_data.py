# PUMA F1 27SS 現貨接單：從「已下單數量」Excel＋各隊型錄 pptx 產生 data.js、imgs.js、rp.js、story.js、big/、Code.gs 的 STOCK。
# 來源（不進 git，放 sources/）：
#   SPECIAL_EDITIONS___MAIN_AllBrands_2027_SS_已下單數量.xlsx（分頁 MAIN-Order、Special Editions-Order；欄「未分配數量」＝可接單量）
#   型錄：27SS Scuderia Ferrari／AMF1／McLaren／Porsche ... catalogue-no price-含圖.pptx（Drive「27SS ... catalogue」資料夾）
#   先用 LibreOffice 轉 PDF、pdftoppm -r 120 轉成 hi/<deck>-<頁>.jpg，再用 tools/extract.py 產 cat.json（各款 KEYSTYLE 頁、色標位置、嵌入圖位置）
# 用法：python3 tools/build_data.py <sources 資料夾>
import sys, os, re, json, hashlib, io, base64, datetime
import openpyxl
from PIL import Image

SRC = sys.argv[1] if len(sys.argv) > 1 else 'sources'
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
XL = os.path.join(SRC, 'f1.xlsx')
CAT = json.load(open(os.path.join(SRC, 'cat.json')))
ZH = json.load(open(R + 'tools/zh.json'))
HI = os.path.join(SRC, 'hi')

TEAM = {'Scuderia Ferrari': 'Scuderia Ferrari', 'Mclaren F1 Team': 'McLaren', 'Aston Martin F1 Team': 'Aston Martin',
        'Porsche Motorsport': 'Porsche', 'Bmw Motorsport': 'BMW', 'Formula 1': 'Formula 1'}
GEN = {'Men': '男', 'Women': '女', 'Unisex': '中性', 'None': '中性', 'Child.': '兒童', 'Kids': '兒童'}
COLOR_ZH = {'puma red': '紅', 'rosso corsa': '法拉利紅', 'puma black': '黑', 'puma white': '白', 'puma navy': '海軍藍',
            'alpine snow': '米白', 'green lux': '車隊綠', 'am green': '車隊綠', 'papaya': '木瓜橘', 'titan black': '鈦黑',
            'navy': '海軍藍', 'bright mango yellow': '芒果黃', 'alpine snow-zen blue': '米白／禪藍', 'black': '黑'}
GP_ZH = {'Chinese Grand Prix': '上海站', 'British Grand Prix': '英國站', 'Miami Grand Prix': '邁阿密站', 'Monaco Grand Prix': '摩納哥站',
         'Japanese Grand Prix': '日本站', 'Saudi Arabian Grand Prix': '沙烏地站', 'Australian Grand Prix': '澳洲站'}
SZ_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', 'ONE SIZE', '500ML', '600ML']

def cat_zh(sub, name):
    s = (sub or '').lower(); n = name.lower()
    if 'trucker' in n: return '網帽'
    if 'cap' in s: return '棒球帽'
    if 'polo' in s: return 'POLO衫'
    if 'tee' in s: return 'T恤'
    if 'hood' in s: return '連帽衫'
    if 'jacket' in s: return '外套'
    if '1/2' in s: return '半拉鍊上衣'
    if 'mug' in s: return '保溫杯'
    if 'bottle' in s: return '水壺'
    if 'lanyard' in s: return '掛繩'
    if 'umbrella' in s: return '雨傘'
    return sub

# ---------- Excel ----------
wb = openpyxl.load_workbook(XL, data_only=True)
groups = {}
for shn in ['MAIN-Order', 'Special Editions-Order']:
    ws = wb[shn]; hdr = [c.value for c in ws[9]]
    ix = lambda h: hdr.index(h)
    ai = ix('Article No.'); di = ai + 1
    sub_i = ix('Cat.')
    ui = ix('未分配數量'); oi = ix('O.C QTY')
    for r in ws.iter_rows(min_row=10, values_only=True):
        if not r[1]: continue
        art = str(r[ai]); k = art[:12]
        g = groups.setdefault(k, dict(src=shn, team=TEAM.get(r[1], r[1]), line=r[2], coll=r[3], carry=r[4], gen=GEN.get(str(r[7]), '中性'),
                                      ptype=r[8], cat=r[9], sub=r[sub_i], art9=art[:9], cc=art[9:12], name=r[di], color=r[ix('Color')],
                                      launch=r[ix('Launch Date')], srp=r[ix('SRP NTD')], sizes=[], stock={}, oc={}))
        sz = str(r[ix('Size')]).strip().upper()
        if sz not in g['sizes']: g['sizes'].append(sz)
        oc = r[oi] if isinstance(r[oi], (int, float)) else 0
        un = r[ui] if isinstance(r[ui], (int, float)) else 0
        if oc: g['oc'][sz] = int(oc)
        if un > 0: g['stock'][sz] = int(un)

items = [g for g in groups.values() if sum(g['stock'].values()) > 0]

# ---------- 圖片 ----------
os.makedirs(R + 'big', exist_ok=True)
for f in os.listdir(R + 'big'): os.remove(R + 'big/' + f)
IMG, RP, RPI = {}, {}, {}
_cache = {}
def page(deck, p):
    k = (deck, p)
    if k not in _cache: _cache[k] = Image.open(f'{HI}/{deck}-{p:02d}.jpg').convert('RGB')
    return _cache[k]
def save_big(im, key, maxside=1400, q=90):
    w, h = im.size; s = min(1, maxside / max(w, h))
    if s < 1: im = im.resize((round(w * s), round(h * s)), Image.LANCZOS)
    im.save(R + f'big/{key}.jpg', quality=q, optimize=True)
    return im.size
def thumb(im):
    t = im.copy(); t.thumbnail((110, 110), Image.LANCZOS)
    b = io.BytesIO(); t.save(b, 'JPEG', quality=78); return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()
def crop(deck, p, box):
    im = page(deck, p); W, H = im.size
    x0, y0, x1, y1 = box
    return im.crop((max(0, round(x0 * W)), max(0, round(y0 * H)), min(W, round(x1 * W)), min(H, round(y1 * H))))
def trim(im, pad=12):
    # 修掉四周純白邊（灰底圖框保留）
    g = im.convert('L').point(lambda v: 255 if v < 246 else 0)
    bb = g.getbbox()
    if not bb: return im
    x0, y0, x1, y1 = bb
    return im.crop((max(0, x0 - pad), max(0, y0 - pad), min(im.width, x1 + pad), min(im.height, y1 + pad)))

def panel_box(lx): return (lx - 0.002, 0.143, lx + 0.2175, 0.607)
# 人工指定（目視型錄頁後決定）：款號-色號 → 主圖區域（投影片比例 x0,y0,x1,y1）
MANUAL = {
    '701243298-002': (0.500, 0.648, 0.962, 0.932),   # MCL RP TEE 木瓜橘：色塊下方三張實拍
    '701243298-001': (0.500, 0.648, 0.962, 0.932),   # 鈦黑色塊只有模糊圖，用同頁同款實拍
    '701243262-001': (0.735, 0.143, 1.000, 0.615),   # MCL OP 帽 木瓜橘：第三欄實拍
    '701243274-001': (0.730, 0.143, 0.995, 0.615),   # MCL LN 帽 木瓜橘
}
BLUR = {'701243298-001': '原廠型錄鈦黑色只有保密模糊圖，主圖是同款照片（含不同配色），顏色以實際商品為準',
        '701243704-001': '原廠型錄的商品圖是保密模糊圖，主圖為禮盒包裝',
        '701246451-001': '原廠型錄只有保密模糊圖，實際商品圖待原廠提供',
        '701243262-002': '原廠型錄這個顏色只有線稿，實際商品圖待原廠提供',
        '701243274-002': '原廠型錄這個顏色只有線稿，實際商品圖待原廠提供'}

def main_img(g, rec):
    key = f"{g['art9']}-{g['cc']}"
    cols = [c for c in rec['colors']]
    col = next((c for c in cols if c['cc'] == g['cc']), None)
    lx = col['x'] if col else 0.2728
    if key in MANUAL: return trim(crop(rec['deck'], rec['page'], MANUAL[key])), 'manual'
    if len(cols) == 1:
        xs = [c['x'] for c in cols]
        ex = [p for p in rec['pics'] if p['w'] >= 0.05 and p['h'] >= 0.08 and not (abs(p['x'] - 0.16) < 0.02 and abs(p['y'] - 0.15) < 0.02)
              and p['y'] < 0.6 and not any(c - 0.01 <= p['x'] <= c + 0.2 for c in xs)]
        if ex:
            x0 = min(p['x'] for p in ex); y0 = min(p['y'] for p in ex)
            x1 = max(p['x'] + p['w'] for p in ex); y1 = max(p['y'] + p['h'] for p in ex)
            return trim(crop(rec['deck'], rec['page'], (x0, y0, min(1, x1), min(0.94, y1)))), 'extra'
    return crop(rec['deck'], rec['page'], panel_box(lx)), 'panel'

pages_done = {}
data = []
for g in items:
    recs = CAT['items'].get(g['art9'])
    rec = recs[0] if recs else None
    zh = ZH.get(g['art9'], {})
    key = f"{g['art9']}-{g['cc']}"
    it = dict(id=key, sheet=g['team'], style=g['art9'], sku=key, en=g['name'], zh=zh.get('zh', ''),
              color=COLOR_ZH.get(str(g['color']).lower(), g['color']) + f"（{g['color']}）", cc=g['cc'],
              gen=g['gen'], cat=cat_zh(g['sub'], g['name']), div='APP' if g['ptype'] == 'Apparel' else 'ACC', part='top',
              price=int(g['srp'] or 0), theme='', act='')
    coll = str(g['coll'] or '')
    if g['src'].startswith('Special'):
        gp = coll.split('|')[-1].strip(); it['grp'] = '特別版・' + GP_ZH.get(gp, gp); it['line'] = 'Special Edition'
    elif g['line'] == 'Replica':
        it['grp'] = '車隊複刻 Replica'; it['line'] = 'Replica'
    else:
        it['grp'] = '車迷系列 Fanwear'; it['line'] = 'Fanwear'
    it['series'] = it['sheet'] + '｜' + it['grp']
    it['season'] = '延續款' if str(g['carry']).lower().startswith('carry') else '新款'
    d = g['launch']
    if isinstance(d, (datetime.date, datetime.datetime)): y, m = d.year, d.month
    else:
        mm = re.match(r'(\d{1,2})-(\d{1,2})-(\d{4})', str(d)); y, m = (int(mm.group(3)), int(mm.group(2))) if mm else (2027, 0)
    it['mon'] = f'{y}/{m}'; it['launch'] = f'{y}/{m} 上市'
    run = sorted(g['sizes'], key=lambda z: SZ_ORDER.index(z) if z in SZ_ORDER else 99)
    it['run'] = key; it['allsizes'] = run
    it['sizes'] = [z for z in run if g['stock'].get(z, 0) > 0]
    it['stock'] = {z: g['stock'][z] for z in it['sizes']}
    it['stockTotal'] = sum(it['stock'].values())
    fab = zh.get('fab', ''); fit = zh.get('fit', '')
    it['fab'] = '\n'.join(x for x in [f'材質：{fab}' if fab else '', f'版型：{fit}' if fit else ''] if x)
    it['ov'] = zh.get('ov', ''); it['dt'] = '\n'.join('・' + x for x in zh.get('dt', '').split('\n') if x)
    if rec:
        sp = re.sub(r'\n\s*\n+', '\n', rec['spec']).strip()
        it['dtEn'] = rec['title'] + '\n' + sp
        im, how = main_img(g, rec)
        h = hashlib.md5(im.tobytes()).hexdigest()[:12]
        save_big(im, h); IMG[h] = thumb(im); it['doll'] = h
        pk = f"pg_{rec['deck']}_{rec['page']:02d}"
        if pk not in pages_done:
            pages_done[pk] = save_big(page(rec['deck'], rec['page']), pk, maxside=2000, q=86)
        RP[pk] = list(pages_done[pk])
        RPI[key] = [[pk, f"原廠型錄第 {rec['page']} 頁（款式說明、背面／細節圖）"]]
        if key in BLUR: it['note'] = BLUR[key]
    data.append(it)

TEAM_ORDER = ['Scuderia Ferrari', 'McLaren', 'Aston Martin', 'Porsche', 'BMW', 'Formula 1']
GRP_ORDER = lambda gname: 0 if gname.startswith('車隊') else 1 if gname.startswith('車迷') else 2
data.sort(key=lambda i: (TEAM_ORDER.index(i['sheet']), GRP_ORDER(i['grp']), i['mon'] if i['grp'].startswith('特別') else '', i['div'] != 'APP', i['style'], i['cc']))
for n, i in enumerate(data, 1): i['no'] = n

today = datetime.date.today().isoformat()
js = lambda o: json.dumps(o, ensure_ascii=False)
open(R + 'data.js', 'w').write(f"// PUMA F1 27SS 現貨接單商品資料（{len(data)} 款色／{len(set(i['style'] for i in data))} 款），tools/build_data.py 產生，{today}。\n"
                               f"// stock＝各尺寸可接單量（原廠已下單數量扣掉已分配數量，來源 Excel「未分配數量」）\n"
                               f"window.PF1_STOCK_DATE='{today}';\nwindow.SDR_ITEMS={js(data)};\n")
open(R + 'imgs.js', 'w').write('window.SDR_IMG=' + js(IMG) + ';\n')
open(R + 'rp.js', 'w').write(f"// 原廠型錄頁：X2_RP 圖檔鍵→[寬,高]；X2_RPI 款色 id→[[圖檔鍵, 說明]]。tools/build_data.py 產生，{today}。\n"
                             f"window.X2_RP={js(RP)};\nwindow.X2_RPI={js(RPI)};\n")
# Code.gs 的 STOCK：'色碼 SKU|尺寸': [款號-色號-尺寸, 可接單量]
stock = {f"{i['sku']}|{z}": [f"{i['sku']}-{z}", q] for i in data for z, q in i['stock'].items()}
open(R + 'tools/stock_for_codegs.json', 'w').write(js(stock))
print(len(data), 'items', sum(i['stockTotal'] for i in data), 'units', len(stock), 'sku-sizes')
