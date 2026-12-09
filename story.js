/* PUMA F1 27SS 現貨 季節商品資訊（依原廠 27SS 車隊複刻商品資料整理）
   只放商品本身的資訊（車隊、品項、材質、上市月份）。不放價格、庫存數、折扣。 */
window.SEASON_STORY = {
  season: {
    title: '27SS 車隊複刻商品資訊',
    lead: '這批是 2027 賽季的車隊官方複刻（Replica）現貨：法拉利最多，再來是麥拉倫、奧斯頓馬丁，另有一款保時捷 POLO。帽款佔了快一半，多數是車手款。',
    sections: [
      {
        h: '車隊一覽',
        note: '月份為預計到貨月份，以商品卡為準。',
        table: {
          head: ['車隊', '款數', '主要品項', '月份'],
          rows: [
            ['法拉利 Scuderia Ferrari', '32', '棒球帽／網帽、POLO、T 恤、連帽衫、外套、保溫杯、水壺、雨傘', '2027/1–6'],
            ['麥拉倫 McLaren', '18', '棒球帽、POLO、T 恤、連帽衫、飛行外套', '2027/1–6'],
            ['奧斯頓馬丁 Aston Martin', '9', 'Alonso 等車手棒球帽、POLO、T 恤、連帽衫、雨傘', '2027/1–6'],
            ['保時捷 Porsche', '1', '男款車隊 POLO', '2027/1']
          ]
        }
      },
      {
        h: '各車隊重點',
        cards: [
          { t: '法拉利', pick: [{ sheet: 'Scuderia Ferrari', n: 6 }], b: [
            '2027 新設計：黑到紅的漸層',
            '正式版（Authentic）POLO 附禮盒；車手連帽衫用 400 g/m² 厚磅法式毛圈布',
            '配件有保溫杯、水壺、雨傘、掛繩'
          ] },
          { t: '麥拉倫', pick: [{ sheet: 'McLaren', n: 6 }], b: [
            '飛行外套：灰色衣身配木瓜橘袖，防風防潑水',
            '車隊連帽衫大色塊拼接，致敬早期賽車服',
            'POLO 用 DryCELL 吸濕排汗、熱轉印 logo'
          ] },
          { t: '奧斯頓馬丁', pick: [{ sheet: 'Aston Martin', n: 6 }], b: [
            'Fernando Alonso 車手款棒球帽，帽簷印車號 14',
            'POLO、T 恤用 DryCELL 吸濕排汗',
            '連帽衫是彈性布料'
          ] },
          { t: '保時捷', pick: [{ sheet: 'Porsche', n: 2 }], b: [
            'Porsche Motorsport 男款車隊 POLO',
            '品牌鈕扣、門襟撞色滾邊'
          ] }
        ]
      }
    ],
    foot: '資料來源：PUMA 原廠 27SS 車隊複刻商品資料。實際到貨與規格以原廠為準。'
  }
};
