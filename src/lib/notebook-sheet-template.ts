/**
 * Türkiye Yüzyılı Maarif Modeli - Dindersi Atölyesi
 * "Sketchnote / Renkli Defter Notu" Açık Tema Standart Tasarım Sistemi.
 */

export const NOTEBOOK_SHEET_CSS = `
    :root {
      --paper-bg: #ffffff;
      --page-bg: #f8fafc;
      --text-dark: #1e293b;
      --text-muted: #64748b;
      
      --c-yellow-bg: #fefce8;
      --c-yellow-border: #eab308;
      --c-yellow-badge: #fde047;
      
      --c-pink-bg: #fdf2f8;
      --c-pink-border: #ec4899;
      --c-pink-badge: #f472b6;
      
      --c-cyan-bg: #f0f9ff;
      --c-cyan-border: #0284c7;
      --c-cyan-badge: #38bdf8;
      
      --c-green-bg: #f0fdf4;
      --c-green-border: #16a34a;
      --c-green-badge: #4ade80;
      
      --c-orange-bg: #fff7ed;
      --c-orange-border: #ea580c;
      --c-orange-badge: #fb923c;
      
      --c-purple-bg: #faf5ff;
      --c-purple-border: #9333ea;
      --c-purple-badge: #c084fc;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      background-color: var(--paper-bg, #ffffff);
      color: var(--text-dark);
      font-family: 'Patrick Hand', 'Neucha', cursive, sans-serif !important;
      padding: 0;
      margin: 0;
      display: flex;
      flex-direction: column;
      align-items: stretch;
      min-height: 100vh;
      line-height: 1.45;
      width: 100%;
      box-sizing: border-box;
      overflow-x: hidden;
    }

    /* Print / Export Bar */
    .toolbar {
      width: 100%;
      max-width: 100%;
      display: flex;
      justify-content: flex-end;
      align-items: center;
      gap: 12px;
      padding: 8px 24px;
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
      box-sizing: border-box;
      margin-bottom: 0;
    }

    .toolbar-info {
      font-size: 16px;
      font-weight: bold;
      color: #0369a1;
      display: flex;
      align-items: center;
      gap: 6px;
      font-family: 'Patrick Hand', cursive;
    }

    .btn {
      background: #ffffff;
      color: #1e293b;
      border: 2px solid #cbd5e1;
      padding: 6px 14px;
      border-radius: 10px;
      font-family: 'Patrick Hand', cursive !important;
      font-size: 15px;
      cursor: pointer;
      box-shadow: 0 1px 3px rgba(0,0,0,0.05);
      transition: all 0.2s;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .btn:hover {
      background: #0284c7;
      color: #fff;
      border-color: #0284c7;
    }

    /* Not Kağıdı (Notebook Sheet Canvas): Sağa sola tam yaslı (Full-Width Edge-to-Edge) */
    .notebook-sheet, .fasikul-page {
      width: 100% !important;
      max-width: 100% !important;
      background: var(--paper-bg);
      border: none !important;
      box-shadow: none !important;
      border-radius: 0 !important;
      padding: 24px 32px 48px 32px !important;
      position: relative;
      margin: 0 !important;
      box-sizing: border-box !important;
    }

    /* ══ MARKA ALANI (DinDersi Atölyesi) ══ */
    .sheet-brand-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1.5px dashed #cbd5e1;
      padding-bottom: 10px;
      margin-bottom: 16px;
      font-family: 'Patrick Hand', cursive, sans-serif;
    }
    .brand-pill {
      background: #f0f9ff;
      color: #0369a1;
      font-weight: bold;
      font-size: 16px;
      padding: 4px 14px;
      border-radius: 14px;
      border: 2px solid #0284c7;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      box-shadow: 2px 2px 0 #0284c7;
      letter-spacing: 0.3px;
    }
    .brand-pill strong {
      color: #0284c7;
      font-size: 17.5px;
      font-weight: 800;
    }
    .brand-motto {
      font-size: 14px;
      color: #64748b;
      font-style: italic;
      font-weight: 600;
    }

    @media (max-width: 640px) {
      .sheet-brand-bar {
        flex-direction: column;
        gap: 6px;
        align-items: center;
        text-align: center;
      }
    }

    /* Başlık Bölümü (Header) - Kesinlikle Tam Ortalanmış & Dengeli 3 Kolonlu Grid */
    .header, .fasikul-header {
      display: grid !important;
      grid-template-columns: minmax(140px, 200px) 1fr minmax(140px, 200px) !important;
      align-items: center !important;
      justify-content: center !important;
      border-bottom: 2.5px dashed #94a3b8;
      padding-bottom: 20px;
      margin-bottom: 22px;
      position: relative;
      gap: 16px;
      width: 100%;
    }

    /* Sol Sınıf/Ders Rozeti */
    .badge-grade {
      grid-column: 1 !important;
      justify-self: start !important;
      background: #fde047;
      color: #1e293b;
      font-size: 17px;
      font-weight: bold;
      padding: 6px 14px;
      border: 2.5px solid #1e293b;
      border-radius: 255px 15px 225px 15px/15px 225px 15px 255px;
      transform: rotate(-2.5deg);
      display: inline-block;
      box-shadow: 3px 3px 0 #1e293b;
      text-align: center;
      width: 100%;
      max-width: 200px;
      box-sizing: border-box;
      line-height: 1.25;
      word-break: normal;
      white-space: normal;
    }

    /* Orta Başlık Alanı - SAYFANIN TAM MERKEZİNE MATEMATİKSEL OLARAK HİZALANIR */
    .title-area {
      grid-column: 2 !important;
      justify-self: center !important;
      text-align: center !important;
      padding: 0 8px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      width: 100%;
      max-width: 580px;
    }

    /* Ana Başlık Kapsülü */
    .title-banner, .unit-banner {
      font-family: 'Caveat', cursive;
      font-size: 32px;
      font-weight: 700;
      color: #0f172a;
      border: 2.5px solid #0284c7;
      background: #e0f2fe;
      display: inline-block;
      padding: 5px 24px;
      border-radius: 14px;
      box-shadow: 3px 3px 0 #0284c7;
      line-height: 1.25;
      text-align: center;
      max-width: 100%;
      word-break: keep-all;
    }

    /* Alt Başlık Kapsülü */
    .subtitle-banner {
      margin-top: 8px;
      background: #f472b6;
      color: #fff;
      font-size: 17px;
      font-weight: bold;
      padding: 3px 18px;
      border-radius: 20px;
      display: inline-block;
      box-shadow: 2px 2px 0 #be185d;
      transform: rotate(0.8deg);
      text-align: center;
      max-width: 100%;
    }

    /* Sağ Taraf: Altın Kural / Önemli İpucu Kutucuğu */
    .quote-box {
      grid-column: 3 !important;
      justify-self: end !important;
      text-align: right !important;
      font-size: 14.5px;
      color: #475569;
      line-height: 1.35;
      width: 100%;
      max-width: 200px;
      box-sizing: border-box;
      background: #f8fafc;
      padding: 8px 12px;
      border: 1.5px dashed #94a3b8;
      border-radius: 10px;
    }
    .quote-box strong {
      color: #0369a1;
      display: block;
      font-size: 15px;
    }

    @media (max-width: 768px) {
      .notebook-sheet, .fasikul-page {
        padding: 14px 12px 36px 12px !important;
      }
      .header, .fasikul-header {
        grid-template-columns: 1fr !important;
        justify-items: center !important;
        text-align: center !important;
        gap: 12px !important;
        padding-bottom: 16px;
        margin-bottom: 16px;
      }
      .badge-grade, .title-area, .quote-box {
        grid-column: 1 !important;
        justify-self: center !important;
        text-align: center !important;
        max-width: 100% !important;
        width: auto !important;
      }
      .title-banner, .unit-banner {
        font-size: clamp(22px, 6vw, 28px) !important;
        padding: 6px 14px !important;
        word-break: break-word !important;
      }
      .subtitle-banner {
        font-size: 14.5px !important;
        padding: 3px 12px !important;
      }
      .box, .card-box {
        padding: 14px 14px 16px !important;
        margin-bottom: 14px !important;
        border-radius: 18px !important;
      }
      .box-title, .card-title {
        font-size: clamp(20px, 5.5vw, 24px) !important;
        padding-right: 40px !important;
        flex-wrap: wrap !important;
      }
      .concept-badge, .c-tag {
        white-space: normal !important;
        max-width: 100% !important;
      }
      .list-item {
        font-size: 16px !important;
      }
      .footer, .fasikul-footer {
        flex-direction: column !important;
        text-align: center !important;
        font-size: 14px !important;
        gap: 6px !important;
      }
    }

    /* ══ KUTUCUKLAR (Sarı, Mavi, Pembe, Yeşil) ══ */
    .box, .card-box {
      border: 2.5px solid;
      border-radius: 255px 15px 225px 15px/15px 225px 15px 255px;
      padding: 18px 22px;
      margin-bottom: 20px;
      position: relative;
    }

    .box-yellow, .card-yellow { 
      background: var(--c-yellow-bg); 
      border-color: var(--c-yellow-border); 
      box-shadow: 3px 3px 0 var(--c-yellow-border); 
    }
    .box-pink, .card-pink { 
      background: var(--c-pink-bg); 
      border-color: var(--c-pink-border); 
      box-shadow: 3px 3px 0 var(--c-pink-border); 
    }
    .box-cyan, .box-blue, .card-blue { 
      background: var(--c-cyan-bg); 
      border-color: var(--c-cyan-border); 
      box-shadow: 3px 3px 0 var(--c-cyan-border); 
    }
    .box-green, .card-green { 
      background: var(--c-green-bg); 
      border-color: var(--c-green-border); 
      box-shadow: 3px 3px 0 var(--c-green-border); 
    }
    .box-orange, .card-orange { 
      background: var(--c-orange-bg); 
      border-color: var(--c-orange-border); 
      box-shadow: 3px 3px 0 var(--c-orange-border); 
    }
    .box-purple, .card-purple { 
      background: var(--c-purple-bg); 
      border-color: var(--c-purple-border); 
      box-shadow: 3px 3px 0 var(--c-purple-border); 
    }

    .box-title, .card-title {
      font-family: 'Caveat', cursive;
      font-size: 26px;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 12px;
      padding-right: 40px;
      letter-spacing: 0.5px;
    }

    .box-yellow .box-title { color: #a16207; }
    .box-pink .box-title { color: #be185d; }
    .box-cyan .box-title { color: #0369a1; }
    .box-green .box-title { color: #15803d; }
    .box-orange .box-title { color: #c2410c; }
    .box-purple .box-title { color: #7e22ce; }

    /* Vurgu Etiketi */
    .tag-exam, .tag-highlight {
      background: #ef4444;
      color: #fff;
      font-size: 14px;
      padding: 2px 10px;
      border-radius: 12px;
      font-family: 'Patrick Hand', cursive;
      margin-left: 8px;
      box-shadow: 1px 1px 0 #991b1b;
      display: inline-block;
    }

    /* Sarı Fosforlu Vurgulama (<mark> ve .highlight) */
    mark, .highlight, .hl-yellow {
      background: #fef08a;
      padding: 1px 6px;
      border-radius: 4px;
      font-weight: bold;
      color: #854d0e;
      display: inline;
    }

    /* ══ KAVRAMLAR KUTUSU: SİMETRİK 3x2 GRİD ══ */
    .concepts-grid {
      display: grid !important;
      grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
      grid-auto-rows: minmax(min-content, max-content) !important;
      grid-template-rows: auto !important;
      gap: 14px !important;
    }

    @media (max-width: 820px) {
      .concepts-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
      }
    }

    @media (max-width: 540px) {
      .concepts-grid {
        grid-template-columns: 1fr !important;
      }
    }

    .concept-card, .concept-item {
      background: rgba(255, 255, 255, 0.7);
      border: 1.5px solid #fde047;
      border-radius: 12px;
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: 17px;
      line-height: 1.35;
      color: #1e293b;
      box-shadow: 1px 2px 4px rgba(0,0,0,0.03);
      height: auto !important;
      min-height: fit-content !important;
      box-sizing: border-box !important;
    }

    .concept-badge, .c-tag {
      font-weight: bold;
      padding: 2px 12px;
      border-radius: 20px;
      font-size: 15px;
      white-space: nowrap;
      border: 1.5px solid;
      display: inline-block;
      align-self: flex-start;
      margin-bottom: 2px;
    }

    .badge-c-yellow { background: #fef08a; color: #854d0e; border-color: #ca8a04; }
    .badge-c-green { background: #bbf7d0; color: #166534; border-color: #16a34a; }
    .badge-c-cyan { background: #bae6fd; color: #075985; border-color: #0284c7; }
    .badge-c-pink { background: #fbcfe8; color: #9d174d; border-color: #db2777; }
    .badge-c-purple { background: #e9d5ff; color: #6b21a8; border-color: #9333ea; }
    .badge-c-orange { background: #fed7aa; color: #9a3412; border-color: #ea580c; }

    /* ══ İKİ SÜTUNLU DETAY ALANI (1 ile 2 yan yana, 3 ile 4 yan yana) ══ */
    .columns-2, .grid-2 {
      display: grid !important;
      grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
      grid-auto-flow: row !important;
      columns: auto !important;
      column-count: auto !important;
      gap: 18px !important;
      margin-bottom: 20px !important;
    }

    @media (max-width: 768px) {
      .columns-2, .grid-2 { grid-template-columns: 1fr !important; }
      .header, .fasikul-header { flex-direction: column; gap: 14px; text-align: center; }
      .quote-box { text-align: center; }
    }

    .list-item {
      font-size: 17.5px;
      line-height: 1.4;
      margin-bottom: 12px;
      display: flex;
      align-items: flex-start;
      gap: 9px;
      color: #334155;
    }
    .list-item strong { color: #0f172a; }
    .list-item:last-child { margin-bottom: 0; }

    .bullet-num {
      width: 25px;
      height: 25px;
      min-width: 25px;
      border-radius: 50%;
      background: #0284c7;
      color: #fff;
      font-weight: bold;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 14px;
      margin-top: 2px;
      box-shadow: 1px 1px 0 rgba(0,0,0,0.2);
    }
    .bullet-num-pink { background: #ec4899; }
    .bullet-num-green { background: #16a34a; }
    .bullet-num-orange { background: #ea580c; }
    .bullet-num-purple { background: #9333ea; }

    /* ══ ALT KUTU (Yeşil Blok - En Çok Karıştırılanlar ve Kritik Noktalar) ══ */
    .traps-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(260px, 100%), 1fr));
      gap: 12px;
    }
    .trap-card {
      background: rgba(255, 255, 255, 0.75);
      border: 1.5px solid #86efac;
      border-radius: 12px;
      padding: 12px 14px;
      font-size: 17px;
      line-height: 1.35;
      color: #1e293b;
    }
    .trap-card strong {
      color: #15803d;
      display: block;
      margin-bottom: 4px;
      font-family: 'Caveat', cursive;
      font-size: 20px;
    }

    /* Zaman Çizelgesi (Timeline) */
    .timeline {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      position: relative;
      padding-top: 18px;
      margin-top: 8px;
      overflow-x: auto;
    }
    .timeline::before {
      content: "";
      position: absolute;
      top: 28px;
      left: 10px;
      right: 10px;
      height: 3px;
      background: repeating-linear-gradient(90deg, #ea580c, #ea580c 8px, transparent 8px, transparent 14px);
      z-index: 1;
    }
    .timeline-node {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      position: relative;
      z-index: 2;
      width: 95px;
      min-width: 80px;
      padding: 0 4px;
    }
    .t-year {
      background: #ea580c;
      color: #fff;
      font-weight: bold;
      font-size: 14px;
      padding: 3px 8px;
      border-radius: 12px;
      margin-bottom: 7px;
      box-shadow: 1px 2px 0 rgba(0,0,0,0.15);
      white-space: nowrap;
    }
    .t-dot {
      width: 14px;
      height: 14px;
      background: #fff;
      border: 3px solid #ea580c;
      border-radius: 50%;
      margin-bottom: 6px;
      box-shadow: 0 0 0 2px #ffedd5;
    }
    .t-desc {
      font-size: 13.5px;
      line-height: 1.25;
      color: #334155;
    }

    /* Footer */
    .footer, .fasikul-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-top: 1.5px dashed #cbd5e1;
      padding-top: 14px;
      margin-top: 16px;
      font-size: 16px;
      color: #64748b;
      gap: 12px;
    }
    .footer strong, .fasikul-footer strong { color: #0284c7; }

    /* ══ AKILLI TAHTA ODAK VE BÖLÜM BÜYÜTME SİSTEMİ ══ */
    .sb-focusable {
      cursor: pointer !important;
      transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease !important;
      position: relative !important;
    }
    .sb-focusable:hover {
      transform: translateY(-2px);
      box-shadow: 0 10px 25px rgba(0,0,0,0.1), 3px 3px 0 currentColor !important;
    }

    .sb-zoom-trigger-btn {
      position: absolute !important;
      top: 10px !important;
      right: 12px !important;
      z-index: 10 !important;
      background: #ffffff !important;
      color: #0284c7 !important;
      border: 2px solid #0284c7 !important;
      width: 34px !important;
      height: 34px !important;
      padding: 0 !important;
      border-radius: 10px !important;
      cursor: pointer !important;
      box-shadow: 0 2px 6px rgba(0,0,0,0.1) !important;
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      transition: all 0.2s ease !important;
      pointer-events: auto !important;
    }
    .sb-zoom-trigger-btn:hover {
      background: #0284c7 !important;
      color: #ffffff !important;
      transform: scale(1.1) !important;
      box-shadow: 0 4px 12px rgba(2, 132, 199, 0.35) !important;
    }
    .sb-zoom-trigger-btn:active {
      transform: scale(0.95) !important;
    }

    #smartboardFocusOverlay {
      display: none;
      position: fixed !important;
      inset: 0 !important;
      top: 0 !important;
      left: 0 !important;
      right: 0 !important;
      bottom: 0 !important;
      width: 100vw !important;
      height: 100vh !important;
      max-width: 100vw !important;
      max-height: 100vh !important;
      z-index: 2147483647 !important;
      background: rgba(15, 23, 42, 0.97) !important;
      backdrop-filter: blur(16px) !important;
      -webkit-backdrop-filter: blur(16px) !important;
      flex-direction: column !important;
      align-items: stretch !important;
      justify-content: flex-start !important;
      padding: 10px 14px 14px 14px !important;
      overflow: hidden !important;
      box-sizing: border-box !important;
      font-family: 'Patrick Hand', 'Neucha', cursive, sans-serif !important;
      zoom: 1 !important;
      transform: none !important;
      margin: 0 !important;
    }
    #smartboardFocusOverlay.active {
      display: flex !important;
      pointer-events: auto !important;
    }

    .smartboard-toolbar {
      width: 100% !important;
      max-width: 100% !important;
      background: #0f172a !important;
      border: 2px solid #334155 !important;
      border-radius: 16px !important;
      padding: 8px 18px !important;
      display: flex !important;
      align-items: center !important;
      justify-content: space-between !important;
      gap: 12px !important;
      box-shadow: 0 10px 30px rgba(0,0,0,0.5) !important;
      color: #fff !important;
      flex-wrap: wrap !important;
      margin: 0 0 10px 0 !important;
      flex-shrink: 0 !important;
      box-sizing: border-box !important;
    }

    .sb-info {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .sb-brand-tag {
      background: #0284c7;
      color: #ffffff;
      font-weight: bold;
      font-size: 13.5px;
      padding: 3px 10px;
      border-radius: 10px;
      border: 1px solid #38bdf8;
      letter-spacing: 0.3px;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      white-space: nowrap;
    }
    .sb-tag {
      background: #fde047;
      color: #1e293b;
      font-weight: bold;
      font-size: 14px;
      padding: 3px 10px;
      border-radius: 10px;
      border: 1.5px solid #1e293b;
    }
    .sb-title {
      font-size: 20px;
      color: #38bdf8;
      max-width: 420px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      font-family: 'Caveat', cursive;
    }

    .sb-controls {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .sb-btn-group {
      display: flex;
      align-items: center;
      gap: 5px;
      background: rgba(255,255,255,0.06);
      padding: 4px 8px;
      border-radius: 12px;
      border: 1px solid rgba(255,255,255,0.1);
    }
    .sb-label {
      font-size: 14px;
      color: #94a3b8;
      margin-right: 4px;
    }
    .sb-zoom-badge {
      font-size: 14px;
      font-weight: bold;
      color: #fde047;
      min-width: 44px;
      text-align: center;
      font-family: monospace;
    }
    .sb-btn {
      background: #1e293b;
      color: #f8fafc;
      border: 1.5px solid #475569;
      padding: 5px 12px;
      border-radius: 10px;
      font-size: 15px;
      font-weight: bold;
      font-family: 'Patrick Hand', cursive !important;
      cursor: pointer;
      transition: all 0.15s ease;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      line-height: 1.2;
    }
    .sb-btn:hover {
      background: #0284c7;
      color: #fff;
      border-color: #38bdf8;
      transform: translateY(-1px);
    }
    .sb-btn-ghost {
      background: transparent;
      border-color: transparent;
      color: #cbd5e1;
    }
    .sb-btn-ghost:hover {
      background: rgba(255,255,255,0.1);
    }
    .sb-btn-fullscreen {
      background: #4338ca;
      border-color: #6366f1;
      color: #fff;
    }
    .sb-btn-fullscreen:hover {
      background: #4f46e5;
    }
    .sb-btn-close {
      background: #991b1b;
      border-color: #ef4444;
      color: #fff;
    }
    .sb-btn-close:hover {
      background: #b91c1c;
    }

    .smartboard-stage {
      width: 100% !important;
      max-width: 100% !important;
      flex: 1 1 0 !important;
      min-height: 0 !important;
      height: 100% !important;
      display: flex !important;
      flex-direction: column !important;
      justify-content: stretch !important;
      align-items: stretch !important;
      padding: 0 !important;
      margin: 0 !important;
      box-sizing: border-box !important;
    }
    .smartboard-card-wrap {
      width: 100% !important;
      max-width: 100% !important;
      flex: 1 1 0 !important;
      min-height: 0 !important;
      height: 100% !important;
      background: #ffffff !important;
      border: 3.5px solid #1e293b !important;
      border-radius: 24px !important;
      box-shadow: 0 25px 60px rgba(0,0,0,0.4) !important;
      padding: 24px 32px 48px 32px !important;
      box-sizing: border-box !important;
      color: #1e293b !important;
      position: relative !important;
      font-size: calc(21px * var(--sb-scale, 1.3));
      line-height: 1.55;
      transition: font-size 0.15s ease;
      display: flex !important;
      flex-direction: column !important;
      overflow-y: auto !important;
      overflow-x: hidden !important;
    }
    .smartboard-card-wrap::-webkit-scrollbar {
      width: 10px;
    }
    .smartboard-card-wrap::-webkit-scrollbar-track {
      background: rgba(0, 0, 0, 0.05);
      border-radius: 8px;
    }
    .smartboard-card-wrap::-webkit-scrollbar-thumb {
      background: rgba(14, 165, 233, 0.5);
      border-radius: 8px;
    }
    .smartboard-card-wrap::-webkit-scrollbar-thumb:hover {
      background: rgba(14, 165, 233, 0.8);
    }
    .smartboard-card-wrap .box-title {
      font-size: calc(30px * var(--sb-scale, 1.3)) !important;
      margin-bottom: 20px !important;
      border-bottom: 2px dashed rgba(0,0,0,0.15) !important;
      padding-bottom: 12px !important;
      flex-shrink: 0 !important;
      display: flex !important;
      align-items: center !important;
      justify-content: space-between !important;
      width: 100% !important;
    }
    .smartboard-card-wrap #sbCardContent {
      width: 100% !important;
      height: auto !important;
      min-height: min-content !important;
      display: flex !important;
      flex-direction: column !important;
      flex: 0 0 auto !important;
    }
    .smartboard-card-wrap .concepts-grid {
      display: grid !important;
      grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
      grid-auto-rows: minmax(min-content, max-content) !important;
      grid-template-rows: auto !important;
      gap: calc(18px * var(--sb-scale, 1.3)) !important;
      width: 100% !important;
      height: auto !important;
      min-height: min-content !important;
      flex: 0 0 auto !important;
      box-sizing: border-box !important;
      align-content: start !important;
      align-items: stretch !important;
      margin-bottom: 30px !important;
    }
    @media (max-width: 900px) {
      .smartboard-card-wrap .concepts-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
      }
    }
    @media (max-width: 600px) {
      .smartboard-card-wrap .concepts-grid {
        grid-template-columns: 1fr !important;
      }
    }
    .smartboard-card-wrap .concept-card,
    .smartboard-card-wrap .concept-item {
      padding: calc(14px * var(--sb-scale, 1.3)) calc(18px * var(--sb-scale, 1.3)) !important;
      height: auto !important;
      min-height: fit-content !important;
      display: flex !important;
      flex-direction: column !important;
      justify-content: flex-start !important;
      align-items: flex-start !important;
      gap: calc(8px * var(--sb-scale, 1.3)) !important;
      border-radius: 16px !important;
      border: 2px solid rgba(0,0,0,0.12) !important;
      background: rgba(255,255,255,0.95) !important;
      box-shadow: 0 4px 12px rgba(0,0,0,0.04) !important;
      box-sizing: border-box !important;
      overflow: visible !important;
    }
    .smartboard-card-wrap .concept-badge,
    .smartboard-card-wrap .c-tag {
      font-size: calc(20px * var(--sb-scale, 1.3)) !important;
      padding: calc(4px * var(--sb-scale, 1.3)) calc(14px * var(--sb-scale, 1.3)) !important;
      border-radius: 14px !important;
      display: inline-block !important;
      width: fit-content !important;
      max-width: 100% !important;
      font-weight: bold !important;
      margin-bottom: calc(6px * var(--sb-scale, 1.3)) !important;
      flex-shrink: 0 !important;
      flex-grow: 0 !important;
      align-self: flex-start !important;
      white-space: normal !important;
    }
    .smartboard-card-wrap .concept-card p,
    .smartboard-card-wrap .concept-card .concept-desc,
    .smartboard-card-wrap .concept-card .concept-text,
    .smartboard-card-wrap .concept-item p,
    .smartboard-card-wrap .concept-item .concept-desc {
      font-size: calc(18px * var(--sb-scale, 1.3)) !important;
      line-height: 1.5 !important;
      color: #1e293b !important;
      margin: 0 !important;
      flex: 1 1 auto !important;
      width: 100% !important;
      word-break: normal !important;
      overflow-wrap: break-word !important;
    }
    .smartboard-card-wrap mark {
      background: #fef08a !important;
      color: #854d0e !important;
      padding: 2px 6px !important;
      border-radius: 6px !important;
      font-weight: 700 !important;
    }
    .smartboard-card-wrap .columns-2,
    .smartboard-card-wrap .grid-2 {
      display: grid !important;
      grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
      grid-auto-flow: row !important;
      columns: auto !important;
      column-count: auto !important;
      grid-template-rows: auto !important;
      grid-auto-rows: minmax(min-content, max-content) !important;
      gap: calc(20px * var(--sb-scale, 1.3)) !important;
      width: 100% !important;
      height: auto !important;
      min-height: min-content !important;
      flex: 0 0 auto !important;
      box-sizing: border-box !important;
      margin-bottom: 24px !important;
    }
    @media (max-width: 768px) {
      .smartboard-card-wrap .columns-2,
      .smartboard-card-wrap .grid-2 {
        grid-template-columns: 1fr !important;
      }
    }
    .smartboard-card-wrap .columns-2 > section,
    .smartboard-card-wrap .columns-2 > div:not(.list-item),
    .smartboard-card-wrap .grid-2 > div:not(.list-item) {
      display: flex !important;
      flex-direction: column !important;
      height: auto !important;
      min-height: min-content !important;
      padding: 18px 22px !important;
      border-radius: 16px !important;
      box-sizing: border-box !important;
    }
    .smartboard-card-wrap .list-item {
      font-size: calc(21px * var(--sb-scale, 1.3)) !important;
      margin-bottom: calc(14px * var(--sb-scale, 1.3)) !important;
      gap: calc(14px * var(--sb-scale, 1.3)) !important;
      line-height: 1.55 !important;
      display: flex !important;
      flex-direction: row !important;
      align-items: flex-start !important;
      height: auto !important;
      padding: 6px 8px !important;
      box-sizing: border-box !important;
    }
    .smartboard-card-wrap .bullet-num {
      width: calc(36px * var(--sb-scale, 1.3)) !important;
      height: calc(36px * var(--sb-scale, 1.3)) !important;
      min-width: calc(36px * var(--sb-scale, 1.3)) !important;
      font-size: calc(19px * var(--sb-scale, 1.3)) !important;
      flex-shrink: 0 !important;
    }
    .smartboard-card-wrap .traps-grid {
      display: grid !important;
      grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)) !important;
      grid-template-rows: auto !important;
      gap: 18px !important;
      width: 100% !important;
      height: auto !important;
      min-height: min-content !important;
      flex: 0 0 auto !important;
      box-sizing: border-box !important;
      margin-bottom: 24px !important;
    }
    .smartboard-card-wrap .trap-card {
      padding: calc(20px * var(--sb-scale, 1.3)) calc(24px * var(--sb-scale, 1.3)) !important;
      font-size: calc(21px * var(--sb-scale, 1.3)) !important;
      line-height: 1.55 !important;
      border-radius: 18px !important;
      display: flex !important;
      flex-direction: column !important;
      height: auto !important;
      min-height: min-content !important;
      box-sizing: border-box !important;
    }
    .smartboard-card-wrap .trap-card strong {
      font-size: calc(25px * var(--sb-scale, 1.3)) !important;
      margin-bottom: 8px !important;
    }

    /* ══ GÖRSEL DÜZENLEME MODU (WYSIWYG IN-PLACE EDITING) ══ */
    body.visual-editing-active {
      cursor: text !important;
    }
    body.visual-editing-active .sb-zoom-trigger-btn {
      display: none !important;
    }
    body.visual-editing-active .sheet-brand-bar,
    body.visual-editing-active .footer,
    body.visual-editing-active .fasikul-footer,
    body.visual-editing-active .toolbar {
      user-select: none !important;
      -webkit-user-select: none !important;
      opacity: 0.65;
    }
    body.visual-editing-active [contenteditable="true"]:focus,
    body.visual-editing-active .box:focus-within,
    body.visual-editing-active .card-box:focus-within {
      outline: 2.5px solid #6366f1 !important;
      outline-offset: 3px !important;
      box-shadow: 0 0 0 5px rgba(99, 102, 241, 0.18) !important;
    }
    body.visual-editing-active .box:hover,
    body.visual-editing-active .card-box:hover,
    body.visual-editing-active .concept-card:hover,
    body.visual-editing-active .trap-card:hover {
      outline: 2px dashed rgba(99, 102, 241, 0.5) !important;
      outline-offset: 3px !important;
    }

    /* ══ YAZDIRMA AYARLARI (@media print) ══ */
    @media print {
      @page {
        size: A4 portrait;
        margin: 12mm 10mm 12mm 10mm;
      }

      * {
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }

      html, body {
        background: #ffffff !important;
        padding: 0 !important;
        margin: 0 !important;
        color: #1e293b !important;
      }

      /* Yazdırmada gereksiz arayüz butonlarını ve akıllı tahta panellerini gizle */
      .toolbar,
      .smartboard-toolbar,
      .sb-focusable::after,
      .sb-zoom-trigger-btn,
      #smartboardFocusOverlay,
      nav,
      .navbar,
      aside,
      .no-print,
      .btn-print,
      button.btn {
        display: none !important;
      }

      /* Defter kağıdı tuvali / Fasikül sayfası */
      .notebook-sheet, .fasikul-page { 
        border: none !important; 
        box-shadow: none !important; 
        width: 100% !important; 
        max-width: 100% !important; 
        padding: 0 !important; 
        margin: 0 0 16px 0 !important;
        page-break-after: auto;
        break-after: auto;
      }

      /* ══ BÖLÜMLERİN İKİ SAYFAYA BÖLÜNMESİNİ KESİN OLARAK ENGELLEYEN KURALLAR ══ */
      /* Tüm kutucuklar, kartlar, tematik bloklar ve kavramlar bir bütün halinde tek sayfada kalır */
      .box,
      .card-box,
      .box-yellow,
      .box-pink,
      .box-cyan,
      .box-blue,
      .box-green,
      .box-orange,
      .box-purple,
      .card-yellow,
      .card-pink,
      .card-blue,
      .card-green,
      .card-orange,
      .card-purple,
      .concept-card,
      .concept-item,
      .trap-card,
      .quote-box,
      .timeline,
      .timeline-node,
      .sheet-brand-bar,
      .header,
      .fasikul-header,
      .footer,
      .fasikul-footer,
      .section,
      section,
      article,
      .section-card,
      .content-section,
      .ozet-section,
      .card,
      figure,
      blockquote,
      table,
      tr,
      .sb-focusable {
        break-inside: avoid !important;
        page-break-inside: avoid !important;
        -webkit-column-break-inside: avoid !important;
      }

      /* Başlıkların sayfa dibinde tek başına (yetim) kalmasını önle */
      h1, h2, h3, h4, h5, h6,
      .box-title,
      .card-title,
      .title-banner,
      .unit-banner {
        break-after: avoid !important;
        page-break-after: avoid !important;
      }

      /* Liste maddelerinin bölünmesini önle */
      li, .list-item {
        break-inside: avoid !important;
        page-break-inside: avoid !important;
      }

      /* Grid ve Çoklu Kolon Yapılarında İçerik Akışı */
      .columns-2,
      .grid-2,
      .concepts-grid,
      .traps-grid,
      .grid {
        break-inside: auto;
        page-break-inside: auto;
      }

      .columns-2 > *,
      .grid-2 > *,
      .concepts-grid > *,
      .traps-grid > * {
        break-inside: avoid !important;
        page-break-inside: avoid !important;
        -webkit-column-break-inside: avoid !important;
      }
    }
`;

export const NOTEBOOK_SHEET_JS = `
(function() {
  if (typeof window === 'undefined') return;

  function balanceHeader() {
    try {
      var header = document.querySelector('.header, .fasikul-header');
      if (!header) return;
      var badge = header.querySelector('.badge-grade');
      if (badge && badge.textContent) {
        badge.textContent = badge.textContent.replace(/Din\\s+Kültürü\\s+ve\\s+Ahlak\\s+Bilgisi/gi, 'Din Kültürü').trim();
      }
      var titleBanner = header.querySelector('.title-banner, .unit-banner');
      if (titleBanner && titleBanner.innerHTML.includes('<br')) {
        titleBanner.innerHTML = titleBanner.innerHTML.replace(/<br\\s*[\\/]?>/gi, ' ').trim();
      }
    } catch(e) {}
  }

  function ensureBrandWatermark() {
    try {
      var sheet = document.querySelector('.notebook-sheet, .fasikul-page');
      if (sheet && !sheet.querySelector('.sheet-brand-bar')) {
        var brandBar = document.createElement('div');
        brandBar.className = 'sheet-brand-bar';
        brandBar.innerHTML = '<div class="brand-pill"><span>🕌</span> <strong>DinDersi Atölyesi</strong></div><div class="brand-motto">MEB Müfredatına Tam Uyumlu Özgün Ders Notu</div>';
        sheet.insertBefore(brandBar, sheet.firstChild);
      }
      var footer = document.querySelector('.footer, .fasikul-footer');
      if (footer && !footer.innerHTML.includes('DinDersi Atölyesi')) {
        var firstDiv = footer.querySelector('div');
        if (firstDiv) {
          firstDiv.innerHTML = '🕌 <strong>DinDersi Atölyesi</strong> | MEB Müfredatına Tam Uyumlu';
        }
      }
    } catch(e) {}
  }

  function initSmartboardFocus() {
    balanceHeader();
    ensureBrandWatermark();

    // Query candidate boxes using all known standard classes
    var rawBoxes = Array.from(document.querySelectorAll(
      '.box, section.box, div.box, section[class*="box-"], div[class*="box-"], .card-box, .box-yellow, .box-cyan, .box-pink, .box-green, .box-orange, .box-purple'
    ));

    // Filter to top-level section boxes only (don't select nested inner items or overlay elements)
    var boxes = rawBoxes.filter(function(el) {
      if (el.id === 'sbCardWrap' || el.id === 'sbStage' || (el.closest && el.closest('#smartboardFocusOverlay'))) return false;
      var parentBox = el.parentElement ? el.parentElement.closest('.box, section[class*="box-"], div[class*="box-"], .card-box') : null;
      return !parentBox;
    });

    if (!boxes.length) return;

    var overlay = document.getElementById('smartboardFocusOverlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'smartboardFocusOverlay';
      overlay.innerHTML = \`
        <div class="smartboard-toolbar" onclick="event.stopPropagation()">
          <div class="sb-info">
            <span class="sb-brand-tag">🕌 DinDersi Atölyesi</span>
            <span class="sb-tag">📌 <span id="sbSectionStep">1/4</span></span>
            <strong id="sbSectionName" class="sb-title">Bölüm Detayı</strong>
          </div>
          <div class="sb-controls">
            <div class="sb-btn-group">
              <span class="sb-label">🔍 Yazı Boyutu:</span>
              <button type="button" class="sb-btn" id="sbFontDec" title="Yazıyı Küçült (-)">A-</button>
              <span class="sb-zoom-badge" id="sbZoomLabel">125%</span>
              <button type="button" class="sb-btn" id="sbFontInc" title="Yazıyı Büyüt (+)">A+</button>
              <button type="button" class="sb-btn sb-btn-ghost" id="sbFontReset" title="Sıfırla">100%</button>
            </div>
            <div class="sb-btn-group">
              <button type="button" class="sb-btn" id="sbPrevBtn" title="Önceki Bölüm (Sol Ok)">◀ Önceki</button>
              <button type="button" class="sb-btn" id="sbNextBtn" title="Sonraki Bölüm (Sağ Ok)">Sonraki ▶</button>
            </div>
            <div class="sb-btn-group">
              <button type="button" class="sb-btn sb-btn-fullscreen" id="sbFullscreenBtn" title="Tam Ekran">⛶ Tam Ekran</button>
              <button type="button" class="sb-btn sb-btn-close" id="sbCloseBtn" title="Kapat (ESC)">✕ Kapat</button>
            </div>
          </div>
        </div>
        <div class="smartboard-stage" id="sbStage">
          <div class="smartboard-card-wrap" id="sbCardWrap">
            <div id="sbCardContent"></div>
          </div>
        </div>
      \`;

      // Append to documentElement so body zoom/transform cannot scale or clip it
      (document.documentElement || document.body).appendChild(overlay);

      overlay.addEventListener('click', function(e) {
        if (e.target === overlay || e.target.id === 'sbStage') {
          closeOverlay();
        }
      });
    }

    var currentIdx = 0;
    var currentScale = 1.25;

    function updateZoomUI() {
      var cardWrap = document.getElementById('sbCardWrap');
      var zoomLabel = document.getElementById('sbZoomLabel');
      if (cardWrap) {
        cardWrap.style.setProperty('--sb-scale', currentScale);
      }
      if (zoomLabel) {
        zoomLabel.textContent = Math.round(currentScale * 100) + '%';
      }
    }

    function openSection(index) {
      if (index < 0) index = 0;
      if (index >= boxes.length) index = boxes.length - 1;
      currentIdx = index;

      var sectionsData = boxes.map(function(box, i) {
        var tEl = box.querySelector('.box-title, .card-title, h2, h3, strong');
        var tText = ''; if (tEl) { var tClone = tEl.cloneNode(true); var tags = tClone.querySelectorAll('.tag-exam, .tag-highlight, .sb-zoom-trigger-btn, .tag, span'); tags.forEach(function(el){ el.remove(); }); tText = tClone.textContent.trim().replace('🔍 Tam Ekran Odak', '').replace('🔍 Tıkla & Büyüt', '').replace('Tam Ekran Odak', '').trim(); } if (!tText) tText = 'Bölüm ' + (i + 1);
        var boxClasses = Array.from(box.classList);
        var colorClass = boxClasses.find(function(c) { return c.startsWith('box-') || c.startsWith('card-'); }) || 'box-cyan';
        var clone = box.cloneNode(true);
        var oldBtn = clone.querySelector('.sb-zoom-trigger-btn');
        if (oldBtn) oldBtn.remove();
        return {
          index: i,
          title: tText,
          colorClass: colorClass,
          html: clone.innerHTML
        };
      });

      // Post message to parent so parent Next.js app can display full-screen modal outside iframe
      try {
        if (window.parent && window.parent !== window) {
          window.parent.postMessage({
            type: 'OPEN_SMARTBOARD_SECTION_MODAL',
            currentIndex: currentIdx,
            sections: sectionsData
          }, '*');
          if (window.__USE_EXTERNAL_FOCUS_MODAL) {
            return;
          }
        }
      } catch (err) {}

      var targetBox = boxes[currentIdx];
      if (!targetBox) return;

      var stepEl = document.getElementById('sbSectionStep');
      var nameEl = document.getElementById('sbSectionName');
      var contentEl = document.getElementById('sbCardContent');
      var cardWrap = document.getElementById('sbCardWrap');

      var titleEl = targetBox.querySelector('.box-title, .card-title, h2, h3, strong');
      var titleText = ''; if (titleEl) { var titleClone = titleEl.cloneNode(true); var tags = titleClone.querySelectorAll('.tag-exam, .tag-highlight, .sb-zoom-trigger-btn, .tag, span'); tags.forEach(function(el){ el.remove(); }); titleText = titleClone.textContent.trim().replace('🔍 Tam Ekran Odak', '').replace('🔍 Tıkla & Büyüt', '').replace('Tam Ekran Odak', '').trim(); } if (!titleText) titleText = 'Bölüm ' + (currentIdx + 1);

      if (stepEl) stepEl.textContent = (currentIdx + 1) + ' / ' + boxes.length;
      if (nameEl) nameEl.textContent = titleText;

      var boxClasses = Array.from(targetBox.classList);
      var colorClass = boxClasses.find(function(c) { return c.startsWith('box-') || c.startsWith('card-'); }) || 'box-cyan';

      if (cardWrap) {
        cardWrap.className = 'smartboard-card-wrap ' + colorClass;
      }

      if (contentEl) {
        // Clone targetBox content and strip out the trigger button
        var clone = targetBox.cloneNode(true);
        var oldBtn = clone.querySelector('.sb-zoom-trigger-btn');
        if (oldBtn) oldBtn.remove();
        contentEl.innerHTML = clone.innerHTML;
      }

      updateZoomUI();
      overlay.classList.add('active');
      overlay.style.display = 'flex';
      overlay.style.opacity = '1';
      overlay.style.pointerEvents = 'auto';
      document.body.style.overflow = 'hidden';

      // Also try requesting browser fullscreen on the document
      try {
        if (!document.fullscreenElement) {
          if (document.documentElement.requestFullscreen) {
            document.documentElement.requestFullscreen().catch(function() {});
          }
        }
      } catch (e) {}
    }

    function closeOverlay() {
      if (overlay) {
        overlay.classList.remove('active');
        overlay.style.display = 'none';
        overlay.style.opacity = '0';
        overlay.style.pointerEvents = 'none';
      }
      document.body.style.overflow = '';
    }

    boxes.forEach(function(box, idx) {
      box.classList.add('sb-focusable');
      box.style.cursor = 'pointer';
      box.setAttribute('title', 'Akıllı Tahtada Bölümü Büyütmek İçin Tıklayın');

      // Add prominent interactive button to box header (icon only)
      if (!box.querySelector('.sb-zoom-trigger-btn')) {
        var triggerBtn = document.createElement('button');
        triggerBtn.type = 'button';
        triggerBtn.className = 'sb-zoom-trigger-btn';
        triggerBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:block;pointer-events:none;"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>';
        triggerBtn.title = 'Bölümü Büyüt (Akıllı Tahta)';
        triggerBtn.setAttribute('aria-label', 'Bölümü Büyüt');
        triggerBtn.onclick = function(e) {
          if (document.body.classList.contains('visual-editing-active') || document.body.contentEditable === 'true') {
            return;
          }
          e.preventDefault();
          e.stopPropagation();
          openSection(idx);
        };
        box.appendChild(triggerBtn);
      }

      // Clicking anywhere on the box (background, text, heading) also opens it
      box.onclick = function(e) {
        if (document.body.classList.contains('visual-editing-active') || document.body.contentEditable === 'true') {
          return;
        }
        if (e.target.closest('button, a, input, select, textarea') && !e.target.classList.contains('sb-zoom-trigger-btn')) {
          return;
        }
        openSection(idx);
      };
    });

    var closeBtn = document.getElementById('sbCloseBtn');
    if (closeBtn) closeBtn.onclick = closeOverlay;

    var prevBtn = document.getElementById('sbPrevBtn');
    if (prevBtn) prevBtn.onclick = function() {
      if (currentIdx > 0) openSection(currentIdx - 1);
    };

    var nextBtn = document.getElementById('sbNextBtn');
    if (nextBtn) nextBtn.onclick = function() {
      if (currentIdx < boxes.length - 1) openSection(currentIdx + 1);
    };

    var fontIncBtn = document.getElementById('sbFontInc');
    if (fontIncBtn) fontIncBtn.onclick = function() {
      if (currentScale < 2.5) {
        currentScale = +(currentScale + 0.15).toFixed(2);
        updateZoomUI();
      }
    };

    var fontDecBtn = document.getElementById('sbFontDec');
    if (fontDecBtn) fontDecBtn.onclick = function() {
      if (currentScale > 0.85) {
        currentScale = +(currentScale - 0.15).toFixed(2);
        updateZoomUI();
      }
    };

    var fontResetBtn = document.getElementById('sbFontReset');
    if (fontResetBtn) fontResetBtn.onclick = function() {
      currentScale = 1.0;
      updateZoomUI();
    };

    var fsBtn = document.getElementById('sbFullscreenBtn');
    if (fsBtn) fsBtn.onclick = function() {
      if (!document.fullscreenElement) {
        if (document.documentElement.requestFullscreen) {
          document.documentElement.requestFullscreen();
        }
      } else {
        if (document.exitFullscreen) {
          document.exitFullscreen();
        }
      }
    };

    document.addEventListener('keydown', function(e) {
      if (!overlay || !overlay.classList.contains('active')) return;
      if (e.key === 'Escape') {
        closeOverlay();
      } else if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        if (currentIdx < boxes.length - 1) openSection(currentIdx + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (currentIdx > 0) openSection(currentIdx - 1);
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        if (currentScale < 2.5) {
          currentScale = +(currentScale + 0.15).toFixed(2);
          updateZoomUI();
        }
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        if (currentScale > 0.85) {
          currentScale = +(currentScale - 0.15).toFixed(2);
          updateZoomUI();
        }
      } else if (e.key === '0') {
        currentScale = 1.0;
        updateZoomUI();
      }
    });

    // Parent window message listener for external controls
    window.addEventListener('message', function(e) {
      if (!e.data) return;
      if (e.data.type === 'TRIGGER_FIRST_SECTION_FOCUS') {
        openSection(0);
      } else if (e.data.type === 'SET_VISUAL_EDIT_MODE') {
        var isEdit = !!e.data.enabled;
        document.body.classList.toggle('visual-editing-active', isEdit);
        var sheet = document.querySelector('.notebook-sheet, .fasikul-page, main') || document.body;
        if (sheet) {
          sheet.setAttribute('contenteditable', isEdit ? 'true' : 'false');
          sheet.spellcheck = false;
        }
        var protectSelectors = ['.sheet-brand-bar', '.footer', '.fasikul-footer', '.toolbar', '.sb-zoom-trigger-btn', '#smartboardFocusOverlay'];
        protectSelectors.forEach(function(sel) {
          document.querySelectorAll(sel).forEach(function(el) {
            el.setAttribute('contenteditable', 'false');
          });
        });
      }
    });
  }

  // Run on multiple events to guarantee attachment inside iframes and dynamic content
  initSmartboardFocus();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSmartboardFocus);
  }
  window.addEventListener('load', initSmartboardFocus);
  setTimeout(initSmartboardFocus, 200);
  setTimeout(initSmartboardFocus, 800);
})();
`;

export const FASIKUL_SHEET_CSS = NOTEBOOK_SHEET_CSS;

export const HEADER_BALANCE_INJECTION = `<style id="notebookSheetLiveStyles">
${NOTEBOOK_SHEET_CSS}
</style>
<script id="smartboardFocusScript">
${NOTEBOOK_SHEET_JS}
</script>`;

/**
 * Ensures "DinDersi Atölyesi" brand watermark is included at the top of the sheet and in the footer.
 */
export function injectBrandStamp(html: string): string {
  if (!html) return '';
  let res = html;
  const brandBar = `
    <!-- MARKA ROZETİ (DinDersi Atölyesi) -->
    <div class="sheet-brand-bar">
      <div class="brand-pill"><span>🕌</span> <strong>DinDersi Atölyesi</strong></div>
      <div class="brand-motto">MEB Müfredatına Tam Uyumlu Özgün Ders Notu</div>
    </div>`;

  if (!res.includes('class="sheet-brand-bar"') && !res.includes("class='sheet-brand-bar'")) {
    if (res.match(/<(?:div|section)[^>]*class=["'][^"']*(?:notebook-sheet|fasikul-page)[^"']*["'][^>]*>/i)) {
      res = res.replace(/(<(?:div|section)[^>]*class=["'][^"']*(?:notebook-sheet|fasikul-page)[^"']*["'][^>]*>)/i, `$1\n${brandBar}`);
    }
  }

  // Update footer brand if missing
  if (res.includes('class="footer"') || res.includes('class="fasikul-footer"') || res.includes("class='footer'")) {
    if (!res.includes('DinDersi Atölyesi')) {
      res = res.replace(/(<(?:footer|div)[^>]*class=["'][^"']*(?:footer|fasikul-footer)[^"']*["'][^>]*>\s*<div[^>]*>)([\s\S]*?)(<\/div>)/i, (match, open, inner, close) => {
        return `${open}🕌 <strong>DinDersi Atölyesi</strong> | MEB Müfredatına Tam Uyumlu${close}`;
      });
    }
  }

  return res;
}

/**
 * Prepares summary HTML for rendering inside an iframe with full styling and interactivity.
 */
export function prepareNotebookSheetForIframe(
  htmlContent: string,
  zoomLevel: number = 1.0,
  options?: { useExternalFocusModal?: boolean }
): string {
  if (!htmlContent) return '';

  // Modern Fasikül (A4 Eğitim Fasikülü & Akıllı Tahta Sunum Sistemi) veya kendi stilleri olan dökümanları koru
  const isFasikulOrPresentation = htmlContent.includes('fasikul-container') || htmlContent.includes('presentation-modal') || htmlContent.includes('presentationModal') || htmlContent.includes('smartboard-topbar');
  if (isFasikulOrPresentation) {
    return htmlContent;
  }

  let cleaned = injectBrandStamp(htmlContent);

  // Replace any existing <style> or <style id="..."> in <head> with the new authoritative NOTEBOOK_SHEET_CSS
  if (cleaned.includes('<style id="smartboardLiveStyles">')) {
    cleaned = cleaned.replace(/<style id="smartboardLiveStyles">[\s\S]*?<\/style>/i, `<style id="smartboardLiveStyles">\n${NOTEBOOK_SHEET_CSS}\n</style>`);
  } else if (cleaned.includes('<style>') || cleaned.includes('<style ')) {
    cleaned = cleaned.replace(/<style\b[^>]*>[\s\S]*?<\/style>/i, `<style id="smartboardLiveStyles">\n${NOTEBOOK_SHEET_CSS}\n</style>`);
  } else if (cleaned.includes('</head>')) {
    cleaned = cleaned.replace('</head>', `<style id="smartboardLiveStyles">\n${NOTEBOOK_SHEET_CSS}\n</style>\n</head>`);
  } else {
    cleaned = `<style id="smartboardLiveStyles">\n${NOTEBOOK_SHEET_CSS}\n</style>\n${cleaned}`;
  }

  // Also replace any old script blocks with smartboard focus code
  if (cleaned.includes('<script id="smartboardFocusScript">')) {
    cleaned = cleaned.replace(/<script id="smartboardFocusScript">[\s\S]*?<\/script>/i, `<script id="smartboardFocusScript">\n${NOTEBOOK_SHEET_JS}\n</script>`);
  } else if (cleaned.includes('initSmartboardFocus')) {
    cleaned = cleaned.replace(/<script\b[^>]*>[\s\S]*?initSmartboardFocus[\s\S]*?<\/script>/i, `<script id="smartboardFocusScript">\n${NOTEBOOK_SHEET_JS}\n</script>`);
  } else if (cleaned.includes('</body>')) {
    cleaned = cleaned.replace('</body>', `<script id="smartboardFocusScript">\n${NOTEBOOK_SHEET_JS}\n</script>\n</body>`);
  } else {
    cleaned += `\n<script id="smartboardFocusScript">\n${NOTEBOOK_SHEET_JS}\n</script>`;
  }

  // Clean up any old static zoom trigger buttons with text so fresh icon buttons are created
  cleaned = cleaned.replace(/<button[^>]*class=["'][^"']*sb-zoom-trigger-btn[^"']*["'][^>]*>[\s\S]*?<\/button>/gi, '');

  // Dominant Fullscreen override CSS to guarantee full-viewport immersion and 0 void margins
  const externalFlagScript = options?.useExternalFocusModal
    ? '<script>window.__USE_EXTERNAL_FOCUS_MODAL = true;</script>\n'
    : '';
  const dominantFullscreenStyle = `${externalFlagScript}<style id="iframeSmartboardDominantStyles">
body {
  zoom: ${zoomLevel};
  transform-origin: top center;
  padding: 0 !important;
  margin: 0 !important;
  width: 100% !important;
  overflow-x: hidden !important;
}
.toolbar {
  display: none !important;
}
.notebook-sheet, .fasikul-page {
  width: 100% !important;
  max-width: 100% !important;
  margin: 0 !important;
  border: none !important;
  border-radius: 0 !important;
  box-shadow: none !important;
  padding: 20px 28px 40px 28px !important;
}
@media (max-width: 640px) {
  .notebook-sheet, .fasikul-page {
    padding: 14px 12px 32px 12px !important;
  }
}
@media (max-width: 768px) {
  .smartboard-toolbar {
    padding: 8px 10px !important;
    gap: 6px !important;
  }
  .sb-brand-tag {
    display: none !important;
  }
  .sb-title {
    max-width: 150px !important;
    font-size: 16px !important;
  }
  .sb-label {
    display: none !important;
  }
  .smartboard-card-wrap {
    padding: 14px 14px !important;
    border-radius: 16px !important;
    font-size: calc(16px * var(--sb-scale, 1.0)) !important;
  }
  .smartboard-card-wrap .box-title {
    font-size: calc(22px * var(--sb-scale, 1.0)) !important;
    margin-bottom: 10px !important;
  }
  .smartboard-card-wrap .concepts-grid {
    grid-template-columns: 1fr !important;
    grid-template-rows: auto !important;
    height: auto !important;
    gap: 10px !important;
  }
  .smartboard-card-wrap .columns-2,
  .smartboard-card-wrap .grid-2 {
    grid-template-columns: 1fr !important;
    height: auto !important;
    gap: 12px !important;
  }
  .smartboard-card-wrap .traps-grid {
    grid-template-columns: 1fr !important;
    height: auto !important;
  }
  .smartboard-card-wrap .concept-card p,
  .smartboard-card-wrap .concept-card span,
  .smartboard-card-wrap .list-item,
  .smartboard-card-wrap .trap-card {
    font-size: calc(16px * var(--sb-scale, 1.0)) !important;
  }
  .smartboard-card-wrap .concept-badge,
  .smartboard-card-wrap .c-tag {
    font-size: calc(17px * var(--sb-scale, 1.0)) !important;
  }
}
#smartboardFocusOverlay {
  display: none;
  position: fixed !important;
  inset: 0 !important;
  top: 0 !important;
  left: 0 !important;
  right: 0 !important;
  bottom: 0 !important;
  width: 100vw !important;
  height: 100vh !important;
  max-width: 100vw !important;
  max-height: 100vh !important;
  z-index: 2147483647 !important;
  background: rgba(15, 23, 42, 0.98) !important;
  backdrop-filter: blur(16px) !important;
  -webkit-backdrop-filter: blur(16px) !important;
  flex-direction: column !important;
  align-items: stretch !important;
  justify-content: flex-start !important;
  padding: 8px 12px 12px 12px !important;
  overflow: hidden !important;
  box-sizing: border-box !important;
  margin: 0 !important;
  zoom: 1 !important;
}
#smartboardFocusOverlay.active {
  display: flex !important;
  pointer-events: auto !important;
}
.smartboard-toolbar {
  width: 100% !important;
  max-width: 100% !important;
  margin: 0 0 8px 0 !important;
  flex-shrink: 0 !important;
}
.smartboard-stage {
  width: 100% !important;
  max-width: 100% !important;
  flex: 1 1 0 !important;
  min-height: 0 !important;
  height: 100% !important;
  display: flex !important;
  flex-direction: column !important;
  align-items: stretch !important;
  justify-content: stretch !important;
  margin: 0 !important;
  padding: 0 !important;
}
.smartboard-card-wrap {
  width: 100% !important;
  max-width: 100% !important;
  flex: 1 1 0 !important;
  min-height: 0 !important;
  height: 100% !important;
  margin: 0 !important;
  display: flex !important;
  flex-direction: column !important;
  overflow-y: auto !important;
}
</style>
`;

  // Always inject dominant style right before </body>
  if (cleaned.includes('</body>')) {
    cleaned = cleaned.replace('</body>', `${dominantFullscreenStyle}\n</body>`);
  } else {
    cleaned += dominantFullscreenStyle;
  }

  return cleaned;
}

/**
 * Ensures the generated HTML conforms to the complete Notebook-Sheet document structure
 * with correct Google Fonts (Caveat:wght@700, Patrick Hand) and CSS.
 */

export function sanitizeExamWordsFromSummary(content: string): string {
    if (!content) return content;
    return content
        .replace(/Sınavda Kesin Çıkar!\s*🎯?/gi, 'Temel Kavramlar 🎯')
        .replace(/Sınavda Kesin Çıkar/gi, 'Temel Kavramlar')
        .replace(/\(Sınavda Çıkar!\)/gi, '(Önemli Bilgi)')
        .replace(/Sınavda Çıkar/gi, 'Önemli Bilgi')
        .replace(/\(Sınav Banko!\)/gi, '(Çok Önemli!)')
        .replace(/Sınav Banko Kavramları/gi, 'Kilit Kavramlar')
        .replace(/SINAV TUZAKLARI/g, 'DİKKAT EDİLECEK NOKTALAR')
        .replace(/Sınav Tuzakları/gi, 'Dikkat Edilecek Noktalar')
        .replace(/Sınav Tuzağı/gi, 'Dikkat Noktası')
        .replace(/Sınav İpuçları/gi, 'Önemli İpuçları')
        .replace(/Sınav İpucu/gi, 'Önemli İpucu')
        .replace(/sınav ipucu/gi, 'önemli ipucu')
        .replace(/Sınav Tüyosu/gi, 'Altın Kural')
        .replace(/sınav tüyosu/gi, 'altın kural')
        .replace(/Sınav Hazırlık/gi, 'Ders Hazırlık')
        .replace(/Sınav Öncesi/gi, 'Ders Öncesi')
        .replace(/Önemli Sınav Notu/gi, 'Önemli Ders Notu')
        .replace(/Sınav ve Ders/gi, 'Ders')
        .replace(/Sınav & Ders/gi, 'Ders')
        .replace(/\/\*\s*Sağ Taraf:\s*Altın Kural\s*\/\s*Sınav İpucu Kutucuğu\s*\*\//gi, '/* Sağ Taraf: Altın Kural / Önemli İpucu Kutucuğu */')
        .replace(/\/\*\s*Sınav Etiketi\s*\*\//gi, '/* Vurgu Etiketi */')
        .replace(/\/\*\s*══ ALT KUTU \(Yeşil Blok - Sınav Tuzakları ve Kritik Noktalar\) ══\s*\*\//gi, '/* ══ ALT KUTU (Yeşil Blok - En Çok Karıştırılanlar ve Kritik Noktalar) ══ */')
        .replace(/sınavlarda sıkça sorulur/gi, 'özellikle dikkat edilmelidir')
        .replace(/Sınavlarda sıkça sorulur/gi, 'Özellikle dikkat edilmelidir')
        .replace(/sınavlarda soru olarak çıkabilecek/gi, 'öğrenilmesi gereken temel')
        .replace(/Sınavlarda soru olarak çıkabilecek/gi, 'Öğrenilmesi gereken temel')
        .replace(/sınavlarda en çok/gi, 'en çok')
        .replace(/Sınavlarda en çok/gi, 'En çok')
        .replace(/sınavlarda/gi, 'çalışmalarda')
        .replace(/Sınavlarda/gi, 'Çalışmalarda')
        .replace(/sınava eksiksiz çalışıp/gi, 'derse eksiksiz çalışıp')
        .replace(/sınava/gi, 'derse')
        .replace(/Sınava/gi, 'Derse')
        .replace(/sınavda/gi, 'konuda')
        .replace(/Sınavda/gi, 'Konuda')
        .replace(/sınavı/gi, 'konuyu')
        .replace(/Sınavı/gi, 'Konuyu')
        .replace(/sınav/gi, 'ders')
        .replace(/Sınav/gi, 'Ders')
        .replace(/SINAV/g, 'DERS');
}

export function formatNotebookSheetHtml(rawHtml: string, metadata: { title: string; grade?: string; courseTitle?: string }): string {
    let cleaned = sanitizeExamWordsFromSummary(rawHtml || '').trim();
    if (cleaned.startsWith('```html')) cleaned = cleaned.slice(7);
    else if (cleaned.startsWith('```')) cleaned = cleaned.slice(3);
    if (cleaned.endsWith('```')) cleaned = cleaned.slice(0, -3);
    cleaned = cleaned.trim();

    // Ensure badge text is balanced and not excessively wide
    cleaned = cleaned.replace(
        /<(div|span|p)([^>]*)class=["']badge-grade["']([^>]*)>([\s\S]*?)<\/\1>/gi,
        (match, tag, before, after, content) => {
            const gradeNum = metadata.grade || (content.match(/\d+/) ? content.match(/\d+/)[0] : '5');
            return `<div${before}class="badge-grade"${after}>★ ${gradeNum}. Sınıf Din Kültürü</div>`;
        }
    );

    // Also remove any accidental <br> tags inside title-banner/unit-banner so it never breaks awkwardly
    cleaned = cleaned.replace(
        /(<(?:div|h1|h2)[^>]*class=["'][^"']*(?:title-banner|unit-banner)[^"']*["'][^>]*>)([\s\S]*?)(<\/(?:div|h1|h2)>)/gi,
        (match, open, inner, close) => {
            return `${open}${inner.replace(/<br\s*[\/]?>/gi, ' ').trim()}${close}`;
        }
    );

    const hasHead = cleaned.toLowerCase().includes('<head') && cleaned.toLowerCase().includes('</head>');
    const hasFonts = cleaned.includes('fonts.googleapis.com') && cleaned.includes('Caveat');

    // Always inject the authoritative balanced CSS into existing style tag and smartboard script
    if (hasHead && hasFonts) {
        if (cleaned.includes('<style>') && cleaned.includes('</style>')) {
            let res = cleaned.replace(/<style>[\s\S]*?<\/style>/i, `<style>\n${NOTEBOOK_SHEET_CSS}\n  </style>`);
            if (!res.includes('id="smartboardFocusScript"')) {
                if (res.includes('</body>')) {
                    res = res.replace('</body>', `<script id="smartboardFocusScript">\n${NOTEBOOK_SHEET_JS}\n</script>\n</body>`);
                } else {
                    res += `\n<script id="smartboardFocusScript">\n${NOTEBOOK_SHEET_JS}\n</script>`;
                }
            }
            return injectBrandStamp(res);
        }
    }

    // Extract body content if wrapped in <body>
    let bodyContent = cleaned;
    const bodyMatch = cleaned.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    if (bodyMatch) {
        bodyContent = bodyMatch[1].trim();
    }

    // Ensure notebook-sheet canvas and print toolbar
    const hasSheet = bodyContent.includes('class="notebook-sheet"') || bodyContent.includes("class='notebook-sheet'") ||
                     bodyContent.includes('class="fasikul-page"') || bodyContent.includes("class='fasikul-page'");
    const hasToolbar = bodyContent.includes('class="toolbar"') || bodyContent.includes("class='toolbar'");

    if (!hasSheet) {
        bodyContent = `
  <div class="notebook-sheet" id="summaryCard">
    ${bodyContent}
  </div>`;
    }

    bodyContent = injectBrandStamp(bodyContent);

    if (!hasToolbar) {
        bodyContent = `
  <div class="toolbar">
    <div class="toolbar-info">
      📘 <span>Sketchnote / Renkli Defter Notu</span>
    </div>
    <button class="btn" onclick="window.print()">🖨️ Yazdır / PDF Olarak Kaydet</button>
  </div>
  ${bodyContent}`;
    }

    return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${metadata.title} - Ders Notu</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Caveat:wght@700&family=Patrick Hand&display=swap" rel="stylesheet">
  <style>
${NOTEBOOK_SHEET_CSS}
  </style>
</head>
<body>
${bodyContent}
<script id="smartboardFocusScript">
${NOTEBOOK_SHEET_JS}
</script>
</body>
</html>`;
}
