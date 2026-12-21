REPO='/home/claude/puma-f1-27ss-stock-order'; KEY='pf1-27ss'
TITLE='PUMA F1 27SS 現貨 系列樹狀圖'; WM='PUMA F1'; H1='27SS 車隊複刻現貨 系列樹狀圖'
LINK='https://marcwang13.github.io/puma-f1-27ss-stock-order/'; PDF='PUMA_F1_27SS_系列樹狀圖.pdf'
ROOT='PUMA F1 27SS'; ROOTSUB='車隊複刻現貨接單'; COLS=4
FOOT='資料來源：PUMA F1 27SS 現貨接單系統（品牌 27SS 車隊複刻商品資料），2026/12 版。建議售價＝台灣建議售價（NTD）。角色標籤依可接單量、品項與車手款判斷，為艾盟仕內部整理，供選貨參考。'
T={'Scuderia Ferrari':'法拉利','McLaren':'麥拉倫','Aston Martin':'奧斯頓馬丁','Porsche':'保時捷'}
def series(x):
    t=x['series']; team=T[x['sheet']]
    if '車隊複刻' in t: return team+' REPLICA 車隊複刻'
    if '車迷' in t: return team+' FANWEAR 車迷系列'
    return team+' 分站特別版'
def intro(name,v): return ''
BOOKS=[dict(k=k,t=f'{z} {k}',sub='2027 賽季',season='27SS',col=c,lines=[dict(name=z,match=(lambda kk:lambda x:x['sheet']==kk)(k))])
 for k,z,c in [('Scuderia Ferrari','法拉利','#b3121f'),('McLaren','麥拉倫','#d96a00'),('Aston Martin','奧斯頓馬丁','#00594f'),('Porsche','保時捷','#3a3a3a')]]
P={
'法拉利 REPLICA 車隊複刻':dict(role='主力',pos='款最多、可接量最大；Hamilton、Leclerc 車手帽是走量核心，正式版 POLO 附禮盒。',intro='2027 新設計黑到紅漸層：車隊 POLO、T 恤、連帽衫、軟殼外套，正式版（Authentic）POLO 附禮盒、車手連帽衫用 400 g/m² 厚磅毛圈布，加上車手棒球帽與網帽。',key='Leclerc 低帽冠棒球帽、Hamilton 車手棒球帽、車隊 POLO'),
'法拉利 FANWEAR 車迷系列':dict(role='入門走量',pos='大盾徽 T、經典帽、義大利國旗帽與保溫杯、雨傘，一般車迷好入手。',intro='車迷系列：大盾徽 T 恤、POLO、經典與義大利國旗棒球帽、兒童帽，加上保溫杯、水壺、雨傘、證件掛繩。',key='義大利國旗棒球帽、經典棒球帽'),
'法拉利 分站特別版':dict(role='限定款',pos='上海、邁阿密、摩納哥、英國站限定設計，車手帽可接量大。',intro='分站特別版：上海站 T 恤與連帽外套、各站 Leclerc／Hamilton 車手帽。',key='上海站 Leclerc／Hamilton 棒球帽、摩納哥站 Leclerc 棒球帽'),
'麥拉倫 REPLICA 車隊複刻':dict(role='主力',pos='Norris、Piastri 車手 T 與帽款，加上飛行外套，麥拉倫車迷主力。',intro='灰色衣身配木瓜橘袖的防風飛行外套、大色塊拼接連帽衫、DryCELL 車隊 POLO 與 T 恤，加上 Norris、Piastri 與 INDYCAR 車手帽。',key='飛行外套、Norris／Piastri 車手 T 與棒球帽'),
'麥拉倫 FANWEAR 車迷系列':dict(role='入門走量',pos='小 logo POLO 與棒球帽，入門款。',intro='小 logo POLO 衫與三款棒球帽。'),
'麥拉倫 分站特別版':dict(role='限定款',pos='澳洲站 Piastri、英國站 Norris 主場特別版帽。',intro='澳洲站 Piastri、英國站 Norris 特別版棒球帽。'),
'奧斯頓馬丁 REPLICA 車隊複刻':dict(role='補充款',pos='Alonso 車迷為主，款少，補齊車隊陣容。',intro='DryCELL 車隊 POLO、T 恤、彈性連帽衫，與 Alonso 車手棒球帽（帽簷印車號 14）。',key='Alonso 車手棒球帽'),
'奧斯頓馬丁 FANWEAR 車迷系列':dict(role='加購小物',pos='自動摺疊傘，加購品。',intro='奧斯頓馬丁自動摺疊傘。'),
'奧斯頓馬丁 分站特別版':dict(role='限定款',pos='日本、沙烏地、英國站特別版帽，日本站適合台灣車迷。',intro='日本站、沙烏地站、英國站特別版棒球帽。'),
'保時捷 REPLICA 車隊複刻':dict(role='限定款',pos='保時捷賽車車隊 POLO，給保時捷車迷，數量有限。',intro='Porsche Motorsport 男款車隊 POLO，品牌鈕扣、門襟撞色滾邊。'),
}
