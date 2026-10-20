/* ============================================================
   compiler.js — 愿望编译台
   本地规则引擎：分类 → 抽取意图 → 生成计划 → 渲染预览。
   不发送任何网络请求。
   ============================================================ */
(function () {
  'use strict';

  var form = document.getElementById('wish-form');
  if (!form) return;

  var input = document.getElementById('wish-input');
  var btn = document.getElementById('compile-btn');
  var btnLabel = btn ? btn.querySelector('.btn-label') : null;
  var chips = document.getElementById('chips');
  var counter = document.getElementById('input-count');
  var stages = document.getElementById('stages');
  var logEl = document.getElementById('console-log');
  var consoleEl = document.getElementById('console');
  var idleEl = document.getElementById('idle');
  var resultEl = document.getElementById('result');
  var frame = document.getElementById('artifact');
  var statusEl = document.getElementById('output-status');
  var footText = document.getElementById('output-foot-text');
  var footDot = document.querySelector('.foot-dot');
  var metaType = document.getElementById('meta-type');
  var metaFiles = document.getElementById('meta-files');
  var metaTime = document.getElementById('meta-time');
  var intentEl = document.getElementById('intent');
  var fileTree = document.getElementById('file-tree');
  var filesEmpty = document.getElementById('files-empty');
  var filesCount = document.getElementById('files-count');
  var codeTitle = document.getElementById('code-title');
  var codeBlock = document.getElementById('code-block');
  var codeEmpty = document.getElementById('code-empty');
  var resetBtn = document.getElementById('reset');
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.tab'));
  var panes = Array.prototype.slice.call(document.querySelectorAll('.pane'));

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var busy = false;
  var runId = 0;
  var current = null;

  /* ── 工具 ─────────────────────────────────────────── */
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function sleep(ms) {
    return new Promise(function (res) {
      window.setTimeout(res, reduce ? 0 : ms);
    });
  }

  function pad(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function highlight(src) {
    var text = esc(src);
    var re = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|\b(const|let|var|function|return|if|else|for|of|in|new|class|await|async|import|from|export|def|print|True|False|None|section|div|span)\b|\b(\d+(?:\.\d+)?)\b/g;
    var out = '';
    var last = 0;
    var m;
    while ((m = re.exec(text))) {
      out += text.slice(last, m.index);
      if (m[1]) out += '<span class="c-com">' + m[1] + '</span>';
      else if (m[2]) out += '<span class="c-str">' + m[2] + '</span>';
      else if (m[3]) out += '<span class="c-key">' + m[3] + '</span>';
      else out += '<span class="c-num">' + m[4] + '</span>';
      last = m.index + m[0].length;
    }
    return out + text.slice(last);
  }

  /* ── 场景定义 ─────────────────────────────────────── */
  var SCENARIOS = {
    dashboard: {
      type: '数据仪表盘',
      label: '数据可视化 / 单页应用',
      object: '销售数据',
      keywords: ['仪表盘', '数据', '销售', '图表', '分析', '报表', '统计', '指标', '可视化', '看板', '趋势', '营收'],
      plan: [
        { t: '核对字段与口径', d: '确认金额、日期、渠道三类字段' },
        { t: '生成聚合逻辑', d: '按月份与渠道汇总，处理空值' },
        { t: '搭建页面结构', d: 'KPI 卡 + 趋势图 + 明细表' },
        { t: '自检与预览', d: '空数据、超长数字、窄屏三种情况' }
      ],
      files: [
        { name: 'index.html', size: '8.4 KB' },
        { name: 'css/app.css', size: '3.2 KB' },
        { name: 'js/chart.js', size: '2.8 KB' },
        { name: 'data/summary.json', size: '2.1 KB' },
        { name: 'README.md', size: '0.9 KB' }
      ],
      code:
        "const rows = await load('data/summary.json');\n" +
        "const months = rows.map(r => r.month);\n" +
        "const values = rows.map(r => r.amount);\n" +
        "\n" +
        "renderKpis('#kpis', {\n" +
        "  total: sum(values),\n" +
        "  growth: compare(values),\n" +
        "  best: maxBy(rows, 'amount')\n" +
        "});\n" +
        "\n" +
        "renderBars('#chart', { months, values });",
      artifact: function (wish) {
        return shell(
          "body{padding:13px 16px}" +
          ".top{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:10px}" +
          "h1{font-size:16px;font-weight:600;letter-spacing:.01em}" +
          ".sub{font-size:8.6px;color:#8b8578;margin-top:2px}" +
          ".pill{font-size:7.6px;color:#3f8f6b;background:#eaf3ed;border:1px solid #d5e8dc;border-radius:99px;padding:2px 7px;white-space:nowrap}" +
          ".kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}" +
          ".kpi{background:#fff;border:1px solid #e9e3d7;border-radius:7px;padding:7px 9px}" +
          ".kpi span{font-size:7.6px;color:#8b8578}" +
          ".kpi b{display:block;font-size:15px;font-weight:600;margin-top:2px}" +
          ".kpi b i{font-style:normal;font-size:7px;color:#3f8f6b;margin-left:3px;font-weight:400}" +
          ".kpi b i.dn{color:#b5645d}" +
          ".panel{background:#fff;border:1px solid #e9e3d7;border-radius:7px;padding:9px 11px;margin-top:7px}" +
          ".panel h2{font-size:7.6px;font-weight:500;color:#8b8578;letter-spacing:.1em;margin-bottom:9px}" +
          ".chart{display:flex;align-items:flex-end;gap:9px;height:58px}" +
          ".bar{flex:1;position:relative;background:linear-gradient(180deg,#c9a05f,#eed9b4);border-radius:3px 3px 0 0;transform-origin:bottom;animation:grow .9s cubic-bezier(.16,1,.3,1) both}" +
          ".bar:nth-child(2){animation-delay:.05s}.bar:nth-child(3){animation-delay:.1s}.bar:nth-child(4){animation-delay:.15s}.bar:nth-child(5){animation-delay:.2s}.bar:nth-child(6){animation-delay:.25s}" +
          ".bar em{position:absolute;left:0;right:0;bottom:-13px;text-align:center;font-size:6.6px;color:#a39d90;font-style:normal}" +
          "@keyframes grow{from{transform:scaleY(0)}to{transform:scaleY(1)}}" +
          "table{width:100%;border-collapse:collapse;font-size:8.2px}" +
          "th{text-align:left;font-weight:500;color:#a39d90;padding:3px 0;border-bottom:1px solid #efe9dd}" +
          "td{padding:3px 0;border-bottom:1px solid #f4efe6;color:#3c3f45}" +
          "th:last-child,td:last-child{text-align:right}" +
          ".tag{display:inline-block;font-size:7px;color:#3f8f6b;background:#eef5f0;border-radius:3px;padding:1px 5px}",
          '<div class="top"><div><h1>销售概览</h1><div class="sub">2026 Q3 · 全渠道 · 自动刷新</div></div><span class="pill">● 数据已同步</span></div>' +
          '<div class="kpis">' +
          '<div class="kpi"><span>总营收</span><b>¥8.42M<i>+12.4%</i></b></div>' +
          '<div class="kpi"><span>订单数</span><b>24,180<i>+6.8%</i></b></div>' +
          '<div class="kpi"><span>客单价</span><b>¥348<i class="dn">-1.2%</i></b></div>' +
          '<div class="kpi"><span>退货率</span><b>2.4%<i>+0.3%</i></b></div>' +
          '</div>' +
          '<div class="panel"><h2>月度趋势 / 单位：万元</h2><div class="chart">' +
          '<div class="bar" style="height:46%"><em>4月</em></div>' +
          '<div class="bar" style="height:62%"><em>5月</em></div>' +
          '<div class="bar" style="height:54%"><em>6月</em></div>' +
          '<div class="bar" style="height:78%"><em>7月</em></div>' +
          '<div class="bar" style="height:70%"><em>8月</em></div>' +
          '<div class="bar" style="height:94%"><em>9月</em></div>' +
          '</div></div>' +
          '<div class="panel"><h2>渠道明细</h2><table><tr><th>渠道</th><th>营收</th><th>占比</th><th>状态</th></tr>' +
          '<tr><td>直营网店</td><td>¥4.12M</td><td>48.9%</td><td><span class="tag">达标</span></td></tr>' +
          '<tr><td>分销渠道</td><td>¥2.68M</td><td>31.8%</td><td><span class="tag">达标</span></td></tr>' +
          '<tr><td>线下门店</td><td>¥1.62M</td><td>19.3%</td><td><span class="tag">观察</span></td></tr>' +
          '</table></div>'
        );
      }
    },

    landing: {
      type: '产品落地页',
      label: '网页构建 / 响应式',
      object: '产品页面',
      keywords: ['落地页', '网页', '页面', '网站', '官网', '主页', '介绍页', '产品页', 'landing', '首页'],
      plan: [
        { t: '确定叙事顺序', d: '一句话价值 → 证据 → 行动' },
        { t: '搭建版式骨架', d: '栅格、字号阶梯、留白节奏' },
        { t: '补充响应式', d: '移动端优先，断点 640 / 960' },
        { t: '自检与预览', d: '对比度、焦点态、首屏加载' }
      ],
      files: [
        { name: 'index.html', size: '6.1 KB' },
        { name: 'css/style.css', size: '5.4 KB' },
        { name: 'js/main.js', size: '1.2 KB' },
        { name: 'assets/hero.svg', size: '3.7 KB' },
        { name: 'README.md', size: '0.8 KB' }
      ],
      code:
        '<section class="hero">\n' +
        '  <p class="kicker">ORBIT / 01</p>\n' +
        '  <h1>把复杂的，<br><em>做简单。</em></h1>\n' +
        '  <p class="lede">一句话说清你要什么，\n' +
        '     剩下的交给实现。</p>\n' +
        '  <a class="cta" href="#start">开始使用</a>\n' +
        '</section>',
      artifact: function (wish) {
        return shell(
          "body{background:#f7f3ea;padding:0;overflow:hidden}" +
          ".wrap{padding:16px 20px;position:relative}" +
          ".nav{display:flex;justify-content:space-between;align-items:center;font-size:8px;color:#6f6a5e}" +
          ".logo{font-weight:600;letter-spacing:.18em;font-size:8.5px}" +
          ".nav span a{margin-left:14px;color:#6f6a5e;text-decoration:none}" +
          ".hero{position:relative;padding:24px 0 14px;max-width:74%}" +
          ".hero > *:not(.blob){position:relative;z-index:1}" +
          ".kicker{font-size:7px;letter-spacing:.24em;color:#b08a51;margin-bottom:8px}" +
          "h1{font-family:Georgia,'Songti SC',serif;font-size:30px;line-height:1.24;font-weight:600;letter-spacing:.02em}" +
          "h1 em{font-style:normal;color:#b08a51}" +
          ".lede{font-size:8.4px;line-height:1.85;color:#6f6a5e;margin-top:8px;max-width:30em}" +
          ".cta{display:inline-flex;align-items:center;gap:6px;margin-top:10px;background:#20232a;color:#f7f3ea;font-size:7.8px;padding:6px 12px;border-radius:99px;text-decoration:none}" +
          ".blob{position:absolute;right:-52px;top:-26px;width:185px;height:185px;border-radius:50%;background:radial-gradient(circle at 32% 30%,#f4dcb2,#d9ae72 46%,rgba(217,174,114,0) 72%);filter:blur(3px);opacity:.62;z-index:0}" +
          ".cards{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-top:12px;position:relative}" +
          ".card{background:#fffdf8;border:1px solid #e9e2d4;border-radius:6px;padding:8px}" +
          ".card b{display:block;font-size:8px;margin-bottom:3px;color:#20232a}" +
          ".card p{font-size:7px;line-height:1.6;color:#7c776b}" +
          "@media(max-width:430px){.hero{max-width:100%}.blob{opacity:.3;right:-78px;top:-34px}h1{font-size:28px}}",
          '<div class="wrap">' +
          '<div class="nav"><span class="logo">ORBIT</span><span><a>产品</a><a>定价</a><a>文档</a></span></div>' +
          '<div class="hero"><div class="blob"></div>' +
          '<p class="kicker">A QUIETER WAY TO BUILD</p>' +
          '<h1>把复杂的，<br><em>做简单。</em></h1>' +
          '<p class="lede">' + esc(wish.slice(0, 54)) + '。从一句描述开始，交付一个能打开的东西。</p>' +
          '<a class="cta">开始使用 →</a></div>' +
          '<div class="cards">' +
          '<div class="card"><b>说得清</b><p>自然语言就是接口，不需要先学一套语法。</p></div>' +
          '<div class="card"><b>看得见</b><p>每一步都有产物，随时可以打开核对。</p></div>' +
          '<div class="card"><b>改得动</b><p>源码完整留在你的工作区，不锁定。</p></div>' +
          '</div></div>'
        );
      }
    },

    files: {
      type: '文件整理脚本',
      label: '本地自动化 / Python',
      object: '下载文件夹',
      keywords: ['整理', '文件夹', '文件', '下载', '重命名', '归档', '重复', '清理', '分类', '桌面'],
      plan: [
        { t: '扫描目录', d: '统计类型、体积与重复项' },
        { t: '建立分类规则', d: '按扩展名分组，保留原目录结构' },
        { t: '试运行', d: '先输出清单，不移动任何文件' },
        { t: '执行并留退路', d: '生成 undo 脚本与处理日志' }
      ],
      files: [
        { name: 'organize.py', size: '3.4 KB' },
        { name: 'rules.json', size: '0.7 KB' },
        { name: 'report.md', size: '1.6 KB' },
        { name: 'undo.sh', size: '1.1 KB' }
      ],
      code:
        "from pathlib import Path\n" +
        "import shutil\n" +
        "\n" +
        "RULES = {\n" +
        "    '图片': ['.jpg', '.png', '.heic'],\n" +
        "    '文档': ['.pdf', '.docx', '.xlsx'],\n" +
        "    '安装包': ['.dmg', '.exe', '.zip'],\n" +
        "}\n" +
        "\n" +
        "def organize(root: Path, dry_run=True):\n" +
        "    for f in root.iterdir():\n" +
        "        if not f.is_file():\n" +
        "            continue\n" +
        "        group = match_group(f.suffix)\n" +
        "        target = root / group / f.name\n" +
        "        print(('would move' if dry_run else 'move'), f, '->', target)\n" +
        "        if not dry_run:\n" +
        "            target.parent.mkdir(exist_ok=True)\n" +
        "            shutil.move(str(f), str(target))",
      artifact: function () {
        return shell(
          "body{padding:15px 18px}" +
          ".top{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:11px}" +
          "h1{font-size:15px;font-weight:600}" +
          ".sub{font-size:8px;color:#8b8578}" +
          ".grid{display:grid;grid-template-columns:1fr 1.1fr;gap:8px}" +
          ".panel{background:#fff;border:1px solid #e9e3d7;border-radius:7px;padding:10px 11px}" +
          ".panel h2{font-size:7.5px;letter-spacing:.12em;color:#a39d90;margin-bottom:8px;font-weight:500}" +
          ".tree{font-family:Consolas,monospace;font-size:7.8px;line-height:1.95;color:#5d594f}" +
          ".tree i{color:#b08a51;font-style:normal}" +
          ".tree b{font-weight:400;color:#20232a}" +
          ".log{font-family:Consolas,monospace;font-size:7.4px;line-height:1.95;color:#6f6a5e}" +
          ".log b{color:#3f8f6b;font-weight:400}" +
          ".log em{color:#b08a51;font-style:normal}" +
          ".stat{display:flex;gap:20px;margin-top:10px;padding-top:9px;border-top:1px solid #efe9dd}" +
          ".stat b{display:block;font-size:14px;color:#20232a;font-weight:600}" +
          ".stat span{font-size:7px;color:#a39d90}" +
          ".bar2{height:5px;background:#efe9dd;border-radius:99px;margin-top:8px;overflow:hidden}" +
          ".bar2 i{display:block;height:100%;width:78%;background:#3f8f6b;border-radius:99px}" +
          ".note{font-size:7.2px;color:#a39d90;margin-top:6px}",
          '<div class="top"><div><h1>整理完成</h1><div class="sub">~/Downloads · 试运行通过后执行</div></div><span class="sub">128 个文件</span></div>' +
          '<div class="grid">' +
          '<div class="panel"><h2>目录结构</h2><div class="tree">' +
          '<b>Downloads/</b><br>' +
          '├─ <i>图片/</i> <em>42</em><br>' +
          '├─ <i>文档/</i> <em>31</em><br>' +
          '├─ <i>安装包/</i> <em>18</em><br>' +
          '├─ <i>压缩包/</i> <em>12</em><br>' +
          '├─ <i>其他/</i> <em>25</em><br>' +
          '└─ <b>report.md</b><br>' +
          '&nbsp;&nbsp;&nbsp;└─ undo.sh' +
          '</div></div>' +
          '<div class="panel"><h2>处理日志</h2><div class="log">' +
          '<b>✓</b> 扫描完成 · 128 个文件<br>' +
          '<b>✓</b> 识别重复 · 7 组<br>' +
          '<b>✓</b> 大文件 · 12 个 &gt; 500MB<br>' +
          '<em>→</em> 图片/ 已归档 42 个<br>' +
          '<em>→</em> 文档/ 已归档 31 个<br>' +
          '<em>→</em> 安装包/ 已归档 18 个<br>' +
          '<b>✓</b> 回滚脚本已生成' +
          '</div><div class="bar2"><i></i></div><div class="note">试运行未移动任何文件</div></div>' +
          '</div>' +
          '<div class="stat">' +
          '<div><b>2.4 GB</b><span>释放空间</span></div>' +
          '<div><b>7 组</b><span>重复文件</span></div>' +
          '<div><b>0</b><span>覆盖冲突</span></div>' +
          '<div><b>1 份</b><span>回滚脚本</span></div>' +
          '</div>'
        );
      }
    },

    doc: {
      type: '结构化报告',
      label: '文档写作 / 排版',
      object: '季度复盘',
      keywords: ['报告', '文档', '复盘', '方案', '总结', 'ppt', '演示', '文案', '汇报', '纪要', '白皮书'],
      plan: [
        { t: '确定结论', d: '先写一句话答案，再补证据' },
        { t: '搭建大纲', d: '背景 → 数据 → 归因 → 行动' },
        { t: '成文与制图', d: '正文、图表、注释同步完成' },
        { t: '校对与导出', d: '术语一致、数字可追溯' }
      ],
      files: [
        { name: 'report.md', size: '9.2 KB' },
        { name: 'outline.md', size: '1.4 KB' },
        { name: 'data/figures.csv', size: '4.8 KB' },
        { name: 'export/report.docx', size: '182 KB' }
      ],
      code:
        "# 2026 Q3 复盘\n" +
        "\n" +
        "## 结论\n" +
        "增长来自复购，而非新客。\n" +
        "Q4 应把预算从拉新转向留存。\n" +
        "\n" +
        "## 证据\n" +
        "- 复购率 38.2%（环比 +6.4pt）\n" +
        "- 新客成本 ¥86（环比 +21%）\n" +
        "- 直营渠道贡献 48.9% 营收\n" +
        "\n" +
        "## 行动\n" +
        "1. 会员分层，先做高价值人群\n" +
        "2. 把退货率纳入渠道考核",
      artifact: function () {
        return shell(
          "body{background:#f4f0e6;padding:16px 20px}" +
          ".paper{background:#fffdf7;border:1px solid #e7dfcd;border-radius:3px;padding:19px 22px;box-shadow:0 8px 26px -14px rgba(60,50,30,.22)}" +
          ".meta{font-size:7px;letter-spacing:.16em;color:#a99f8a;display:flex;gap:12px;margin-bottom:8px}" +
          "h1{font-family:Georgia,'Songti SC',serif;font-size:20px;letter-spacing:.05em;margin-bottom:4px}" +
          ".deck{font-size:8.2px;color:#7c776b;border-bottom:1px solid #eee6d6;padding-bottom:9px;margin-bottom:10px}" +
          ".cols{display:grid;grid-template-columns:96px 1fr;gap:14px}" +
          ".toc{font-size:7px;line-height:2.05;color:#a39d90}" +
          ".toc b{display:block;color:#3c3f45;font-weight:500}" +
          ".toc em{display:block;font-style:normal;color:#b08a51;margin-top:6px}" +
          ".body p{font-size:8.2px;line-height:1.95;color:#4a4d52;margin-bottom:5px}" +
          ".body p:first-child::first-letter{font-size:1.9em;float:left;line-height:.9;padding-right:4px;color:#b08a51;font-family:Georgia,serif}" +
          ".body b{color:#20232a;font-weight:600}" +
          ".mini-chart{display:flex;align-items:flex-end;gap:5px;height:40px;margin-top:7px;padding-top:6px;border-top:1px dashed #eee6d6}" +
          ".mini-chart i{flex:1;background:#e2cda7;border-radius:2px 2px 0 0}" +
          ".cap{font-size:6.5px;color:#a99f8a;margin-top:3px}",
          '<div class="paper">' +
          '<div class="meta"><span>INTERNAL</span><span>2026 / 10</span><span>REV. 03</span></div>' +
          '<h1>2026 年第三季度复盘</h1>' +
          '<div class="deck">增长来自复购，而非新客。下一季度把预算从拉新转向留存。</div>' +
          '<div class="cols"><div class="toc"><b>目录</b>01 结论<br>02 数据<br>03 归因<br>04 行动<em>— 4 节 · 6 图</em></div>' +
          '<div class="body">' +
          '<p><b>整体判断。</b>三季度营收 842 万元，环比增长 12.4%，但增量几乎全部来自老客复购。新客获取成本上升 21%，拉新的边际收益正在变薄。</p>' +
          '<p>复购率从 31.8% 升至 38.2%，直营渠道贡献了 48.9% 的营收。线下门店的退货率高于均值 1.7 个百分点，需要单独排查。</p>' +
          '<div class="mini-chart"><i style="height:38%"></i><i style="height:52%"></i><i style="height:47%"></i><i style="height:66%"></i><i style="height:61%"></i><i style="height:88%"></i></div>' +
          '<div class="cap">图 3 · 近六个月复购率（%）</div>' +
          '</div></div></div>'
        );
      }
    },

    scene: {
      type: '3D 场景原型',
      label: '图形 / Canvas 渲染',
      object: '三维场景',
      keywords: ['3d', '3D', '游戏', '场景', '建模', '赛车', '渲染', '引擎', '动画', '交互'],
      plan: [
        { t: '定义场景坐标', d: '相机、光源、地面网格' },
        { t: '生成几何体', d: '顶点、边、材质与层级' },
        { t: '接入交互', d: '指针拖拽旋转，滚轮缩放' },
        { t: '性能自检', d: '限制像素比，稳定 60 帧' }
      ],
      files: [
        { name: 'index.html', size: '2.6 KB' },
        { name: 'js/scene.js', size: '6.8 KB' },
        { name: 'js/math3d.js', size: '3.1 KB' },
        { name: 'css/hud.css', size: '1.4 KB' }
      ],
      code:
        "const camera = { fov: 52, z: 3.2 };\n" +
        "const cube = geometry({ size: 1, edges: 12 });\n" +
        "\n" +
        "function frame(t) {\n" +
        "  const a = t * 0.0004;\n" +
        "  cube.rotate(a, a * 0.6);\n" +
        "  renderer.clear();\n" +
        "  renderer.draw(cube, camera);\n" +
        "  requestAnimationFrame(frame);\n" +
        "}\n" +
        "\n" +
        "requestAnimationFrame(frame);",
      artifact: function () {
        var css =
          "body{background:#07090d;overflow:hidden;margin:0}" +
          "canvas{position:fixed;inset:0;width:100%;height:100%;display:block}" +
          ".hud{position:fixed;left:15px;top:13px;font-family:Consolas,monospace;color:#d9ae72;font-size:7px;letter-spacing:.2em}" +
          ".hud b{display:block;color:#f2ecdf;font-size:12px;letter-spacing:.04em;margin-bottom:4px;font-weight:400}" +
          ".hint{position:fixed;right:14px;bottom:12px;font-family:Consolas,monospace;font-size:6.8px;color:#4f5a52;letter-spacing:.12em}" +
          ".corner{position:fixed;width:14px;height:14px;border-color:rgba(217,174,114,.5);border-style:solid}" +
          ".c1{left:10px;top:10px;border-width:1px 0 0 1px}.c2{right:10px;top:10px;border-width:1px 1px 0 0}" +
          ".c3{left:10px;bottom:10px;border-width:0 0 1px 1px}.c4{right:10px;bottom:10px;border-width:0 1px 1px 0}";

        var body =
          '<canvas id="c"></canvas>' +
          '<div class="hud"><b>SCENE / 01</b>WIREFRAME · 60 FPS</div>' +
          '<div class="hint">DRAG TO ROTATE</div>' +
          '<div class="corner c1"></div><div class="corner c2"></div><div class="corner c3"></div><div class="corner c4"></div>';

        var js =
          "var c=document.getElementById('c'),g=c.getContext('2d'),W=0,H=0;" +
          "function size(){W=c.clientWidth;H=c.clientHeight;c.width=W*2;c.height=H*2;g.setTransform(2,0,0,2,0,0);}" +
          "size();addEventListener('resize',size);" +
          "var V=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];" +
          "var E=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];" +
          "var ax=.6,ay=.4,drag=false,px=0,py=0;" +
          "c.addEventListener('pointerdown',function(e){drag=true;px=e.clientX;py=e.clientY});" +
          "addEventListener('pointerup',function(){drag=false});" +
          "addEventListener('pointermove',function(e){if(!drag)return;ay+=(e.clientX-px)*.006;ax+=(e.clientY-py)*.006;px=e.clientX;py=e.clientY});" +
          "function rot(p,a,b){var cy=Math.cos(a),sy=Math.sin(a),cx=Math.cos(b),sx=Math.sin(b);" +
          "var x=p[0]*cy-p[2]*sy,z=p[0]*sy+p[2]*cy;var y=p[1]*cx-z*sx;z=p[1]*sx+z*cx;return [x,y,z];}" +
          "function frame(t){" +
          "g.clearRect(0,0,W,H);" +
          "var cx=W*.5,cy=H*.48,s=Math.min(W,H)*.2;" +
          "g.strokeStyle='rgba(217,174,114,.10)';g.lineWidth=.6;" +
          "for(var i=0;i<9;i++){var y=cy+34+i*i*3.2;g.beginPath();g.moveTo(cx-140-i*10,y);g.lineTo(cx+140+i*10,y);g.stroke();}" +
          "for(var j=-7;j<=7;j++){g.beginPath();g.moveTo(cx+j*9,cy+34);g.lineTo(cx+j*42,cy+300);g.stroke();}" +
          "if(!drag)ay+=.0035;" +
          "var pts=V.map(function(p){var q=rot(p,ay,ax);var k=3.4/(3.4+q[2]*.55);return [cx+q[0]*s*k,cy+q[1]*s*k,q[2]];});" +
          "g.lineWidth=1;g.strokeStyle='rgba(217,174,114,.62)';" +
          "E.forEach(function(e){g.beginPath();g.moveTo(pts[e[0]][0],pts[e[0]][1]);g.lineTo(pts[e[1]][0],pts[e[1]][1]);g.stroke();});" +
          "pts.forEach(function(p){g.fillStyle=p[2]<0?'rgba(134,224,192,.9)':'rgba(240,211,161,.9)';g.beginPath();g.arc(p[0],p[1],2.2,0,6.283);g.fill();});" +
          "requestAnimationFrame(frame);}" +
          "requestAnimationFrame(frame);";

        return shell(css, body, js);
      }
    },

    automation: {
      type: '自动化任务',
      label: '任务编排 / 脚本',
      object: '重复流程',
      keywords: [],
      plan: [
        { t: '澄清目标', d: '确认输入、输出与不可逆步骤' },
        { t: '拆解步骤', d: '每一步都能单独验证' },
        { t: '编写脚本', d: '先支持 dry-run，再允许执行' },
        { t: '试运行并留痕', d: '日志写入文件，失败可回滚' }
      ],
      files: [
        { name: 'task.py', size: '4.2 KB' },
        { name: 'plan.md', size: '1.3 KB' },
        { name: 'logs/run.log', size: '0.6 KB' },
        { name: 'README.md', size: '0.9 KB' }
      ],
      code:
        "import logging\n" +
        "from pathlib import Path\n" +
        "\n" +
        "log = logging.getLogger('task')\n" +
        "\n" +
        "def run(dry_run=True):\n" +
        "    steps = plan_steps()\n" +
        "    for i, step in enumerate(steps, 1):\n" +
        "        log.info('%d/%d %s', i, len(steps), step.name)\n" +
        "        if not dry_run:\n" +
        "            step.execute()\n" +
        "    return summary(steps)",
      artifact: function (wish) {
        return shell(
          "body{background:#0c0f14;color:#cfd6cd;padding:15px 17px}" +
          ".bar{display:flex;gap:5px;margin-bottom:12px}" +
          ".bar i{width:6px;height:6px;border-radius:50%;background:#2a3040}" +
          ".bar i:first-child{background:#d98a8a}" +
          ".ln{font-size:8.2px;line-height:2.05;color:#8d968c}" +
          ".ln b{color:#86e0c0;font-weight:400}" +
          ".ln em{color:#d9ae72;font-style:normal}" +
          ".ln.dim{color:#5f6a63}" +
          ".ok{margin-top:11px;padding:8px 11px;border:1px solid rgba(134,224,192,.25);background:rgba(134,224,192,.06);border-radius:6px;color:#86e0c0;font-size:8.5px;display:flex;justify-content:space-between}" +
          ".hint{font-size:7px;color:#4f5a52;margin-top:8px}",
          '<div class="bar"><i></i><i></i><i></i></div>' +
          '<div class="ln"><em>$</em> python task.py --dry-run</div>' +
          '<div class="ln dim">· 读取目标：' + esc(wish.slice(0, 34)) + '…</div>' +
          '<div class="ln"><b>✓</b> 输入校验通过</div>' +
          '<div class="ln"><b>✓</b> 生成 4 步执行计划</div>' +
          '<div class="ln"><b>✓</b> 依赖检查：0 个缺失</div>' +
          '<div class="ln"><em>→</em> 1/4 读取源数据</div>' +
          '<div class="ln"><em>→</em> 2/4 转换与清洗</div>' +
          '<div class="ln"><em>→</em> 3/4 写入目标位置</div>' +
          '<div class="ln"><em>→</em> 4/4 生成执行日志</div>' +
          '<div class="ok"><span>试运行完成</span><span>0 error · 0 warning</span></div>' +
          '<div class="hint">确认无误后，去掉 --dry-run 再执行一次。</div>'
        );
      }
    }
  };

  /* ── 生成 HTML 外壳 ───────────────────────────────── */
  function shell(css, body, script) {
    return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<style>*{box-sizing:border-box;margin:0;padding:0}' +
      'body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",system-ui,sans-serif;' +
      'background:#f6f4ef;color:#20232a;-webkit-font-smoothing:antialiased}' +
      css + '</style></head><body>' + body +
      (script ? '<script>' + script + '<\/script>' : '') +
      '</body></html>';
  }

  /* ── 分类与意图 ───────────────────────────────────── */
  function classify(wish) {
    var best = SCENARIOS.automation;
    var bestScore = 0;
    Object.keys(SCENARIOS).forEach(function (key) {
      var s = SCENARIOS[key];
      if (!s.keywords.length) return;
      var score = 0;
      s.keywords.forEach(function (k) {
        if (wish.indexOf(k) !== -1) score += Math.max(2, k.length);
      });
      if (score > bestScore) {
        bestScore = score;
        best = s;
      }
    });
    return best;
  }

  function extractIntents(wish, scenario) {
    var out = [];
    var action = wish.match(/(帮我|给我|替我)?(做|建|搭|生成|写|整理|分析|改|优化|复刻|实现|清理|汇总)/);
    if (action) out.push({ t: '动作', v: action[2] });

    var obj = null;
    scenario.keywords.forEach(function (k) {
      if (!obj && wish.indexOf(k) !== -1) obj = k;
    });
    out.push({ t: '对象', v: obj || scenario.object });

    var cons = [];
    ['简洁', '简单', '极简', '深色', '浅色', '移动端', '响应式', '中文', '轻量', '快速', '大屏', '打印'].forEach(function (k) {
      if (wish.indexOf(k) !== -1) cons.push(k);
    });
    if (cons.length) out.push({ t: '约束', v: cons.join(' · ') });

    var neg = wish.match(/(不要|别|避免)([^，。；,;]{1,10})/);
    if (neg) out.push({ t: '排除', v: neg[2] });

    if (out.length < 3) out.push({ t: '默认', v: '响应式 · 中文 · 零依赖' });
    return out.slice(0, 5);
  }

  /* ── 视图控制 ─────────────────────────────────────── */
  function setStage(n, state) {
    if (!stages) return;
    var el = stages.querySelector('[data-stage="' + n + '"]');
    if (!el) return;
    el.classList.remove('is-run', 'is-done');
    var label = el.querySelector('.stage-state');
    if (state === 'run') {
      el.classList.add('is-run');
      if (label) label.textContent = '运行中';
    } else if (state === 'done') {
      el.classList.add('is-done');
      if (label) label.textContent = '完成';
    } else {
      if (label) label.textContent = '待运行';
    }
  }

  function resetStages() {
    for (var i = 1; i <= 4; i++) setStage(i, 'reset');
  }

  function switchTab(name) {
    tabs.forEach(function (t) {
      var on = t.getAttribute('data-tab') === name;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    panes.forEach(function (p) {
      p.classList.toggle('is-active', p.id === 'pane-' + name);
    });
  }

  function addLine(text, cls, delay) {
    return new Promise(function (res) {
      var span = document.createElement('span');
      span.className = 'ln ' + (cls || '');
      span.textContent = text;
      logEl.appendChild(span);
      logEl.scrollTop = logEl.scrollHeight;
      window.setTimeout(res, reduce ? 0 : (delay == null ? 210 : delay));
    });
  }

  function renderFiles(scenario) {
    if (!fileTree) return;
    fileTree.innerHTML = '';
    scenario.files.forEach(function (f) {
      var li = document.createElement('li');
      var name = document.createElement('span');
      name.className = 'ft-name' + (f.name.indexOf('/') === -1 && f.size === '' ? ' ft-dir' : '');
      name.textContent = f.name;
      var size = document.createElement('span');
      size.className = 'ft-size';
      size.textContent = f.size || '';
      li.appendChild(name);
      li.appendChild(size);
      fileTree.appendChild(li);
    });
    if (filesEmpty) filesEmpty.style.display = 'none';
  }

  function renderIntents(list) {
    if (!intentEl) return;
    intentEl.innerHTML = '';
    list.forEach(function (it) {
      var s = document.createElement('span');
      s.className = 'itag';
      var b = document.createElement('b');
      b.textContent = it.t;
      s.appendChild(b);
      s.appendChild(document.createTextNode(it.v));
      intentEl.appendChild(s);
    });
  }

  /* ── 主流程 ───────────────────────────────────────── */
  async function compile(rawWish) {
    if (busy) return;
    var wish = String(rawWish || '').trim();
    if (!wish) {
      window.showToast('先写一句愿望，再编译');
      if (input) input.focus();
      return;
    }

    busy = true;
    var my = ++runId;
    var started = performance.now();
    var scenario = classify(wish);
    var intents = extractIntents(wish, scenario);
    current = scenario;

    if (input) updateCount();

    if (btn) { btn.disabled = true; btn.classList.add('is-busy'); }
    if (btnLabel) btnLabel.textContent = '编译中';
    if (input) input.disabled = true;
    if (chips) Array.prototype.forEach.call(chips.children, function (c) { c.disabled = true; });
    if (statusEl) statusEl.textContent = '编译中';
    if (footText) footText.textContent = '正在生成产物';
    if (footDot) footDot.classList.add('is-live');

    resetStages();
    if (idleEl) idleEl.hidden = true;
    if (resultEl) resultEl.hidden = true;
    if (consoleEl) consoleEl.hidden = false;
    logEl.innerHTML = '';
    switchTab('preview');

    /* 1 · 解析意图 */
    setStage(1, 'run');
    await addLine('› wish --compile "' + wish.slice(0, 42) + (wish.length > 42 ? '…' : '') + '"', 'l-cmd', 320);
    if (my !== runId) return;
    await addLine('· 解析语义 … 完成', 'l-ok', 260);
    await addLine('· 抽取实体 … ' + intents.length + ' 个', 'l-dim', 220);
    await addLine('· 匹配能力 … ' + scenario.label, 'l-ok', 300);
    if (my !== runId) return;
    setStage(1, 'done');

    /* 2 · 生成计划 */
    setStage(2, 'run');
    if (statusEl) statusEl.textContent = '生成计划';
    await addLine('· 生成任务图 … ' + scenario.plan.length + ' 步', 'l-ok', 260);
    for (var i = 0; i < scenario.plan.length; i++) {
      if (my !== runId) return;
      await addLine('  ' + pad(i + 1) + '  ' + scenario.plan[i].t, 'l-dim', 150);
    }
    if (my !== runId) return;
    setStage(2, 'done');

    /* 3 · 写入文件 */
    setStage(3, 'run');
    if (statusEl) statusEl.textContent = '写入文件';
    await addLine('· 写入工作区 … ' + scenario.files.length + ' 个文件', 'l-ok', 260);
    for (var j = 0; j < scenario.files.length; j++) {
      if (my !== runId) return;
      await addLine('  + ' + scenario.files[j].name, 'l-dim', 110);
    }
    if (my !== runId) return;
    setStage(3, 'done');

    /* 4 · 预览 */
    setStage(4, 'run');
    if (statusEl) statusEl.textContent = '渲染预览';
    await addLine('· 启动本地预览 … localhost:5173', 'l-ok', 280);
    await addLine('· 自检 … 通过（0 error）', 'l-ok', 320);
    if (my !== runId) return;
    setStage(4, 'done');

    /* 产物 */
    var html = scenario.artifact(wish);
    if (frame) frame.srcdoc = html;

    renderFiles(scenario);
    renderIntents(intents);
    if (metaType) metaType.textContent = scenario.type;
    if (metaFiles) metaFiles.textContent = scenario.files.length + ' 个';
    if (filesCount) filesCount.textContent = scenario.files.length + ' 个文件';
    if (codeTitle) codeTitle.textContent = scenario.files[0].name;
    var secs = ((performance.now() - started) / 1000).toFixed(1);
    if (metaTime) metaTime.textContent = secs + ' s';

    if (codeBlock) {
      var code = codeBlock.querySelector('code') || codeBlock;
      code.innerHTML = highlight(scenario.code);
      if (codeEmpty) codeEmpty.style.display = 'none';
    }

    if (consoleEl) consoleEl.hidden = true;
    if (resultEl) resultEl.hidden = false;
    if (statusEl) statusEl.textContent = '完成';
    if (footText) footText.textContent = '编译完成 · 产物已在本地渲染';
    switchTab('preview');

    if (btn) { btn.disabled = false; btn.classList.remove('is-busy'); }
    if (btnLabel) btnLabel.textContent = '再编译一次';
    if (input) input.disabled = false;
    if (chips) Array.prototype.forEach.call(chips.children, function (c) { c.disabled = false; });
    busy = false;

    /* 单列布局下，产物在输入区下方，主动把它带到视野里 */
    if (window.innerWidth <= 960) {
      var out = document.querySelector('.lab-output');
      if (out) {
        window.setTimeout(function () {
          out.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        }, 200);
      }
    }

    window.setTimeout(function () {
      if (my === runId && window.showToast) window.showToast('产物已生成：' + scenario.type);
    }, 260);
  }

  function reset() {
    runId++;
    busy = false;
    if (btn) { btn.disabled = false; btn.classList.remove('is-busy'); }
    if (btnLabel) btnLabel.textContent = '编译这句愿望';
    if (input) { input.disabled = false; input.value = ''; updateCount(); }
    if (chips) Array.prototype.forEach.call(chips.children, function (c) { c.disabled = false; });
    resetStages();
    if (idleEl) idleEl.hidden = false;
    if (consoleEl) consoleEl.hidden = true;
    if (resultEl) resultEl.hidden = true;
    if (logEl) logEl.innerHTML = '';
    if (statusEl) statusEl.textContent = '空闲';
    if (footText) footText.textContent = '等待输入';
    if (footDot) footDot.classList.remove('is-live');
    if (fileTree) fileTree.innerHTML = '';
    if (filesEmpty) filesEmpty.style.display = '';
    if (filesCount) filesCount.textContent = '—';
    if (codeTitle) codeTitle.textContent = '—';
    if (intentEl) intentEl.innerHTML = '';
    if (codeBlock) codeBlock.querySelector('code').innerHTML = '';
    if (codeEmpty) codeEmpty.style.display = '';
    if (frame) frame.srcdoc = '';
    switchTab('preview');
    if (input) input.focus({ preventScroll: true });
  }

  function updateCount() {
    if (!counter || !input) return;
    counter.textContent = input.value.length + ' / 90';
  }

  /* ── 事件 ─────────────────────────────────────────── */
  if (input) {
    input.addEventListener('input', updateCount);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        compile(input.value);
      }
    });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    compile(input ? input.value : '');
  });

  if (chips) {
    chips.addEventListener('click', function (e) {
      var chip = e.target.closest('.chip');
      if (!chip || !input || busy) return;
      input.value = chip.getAttribute('data-wish') || '';
      updateCount();
      input.focus();
    });
  }

  tabs.forEach(function (t) {
    t.addEventListener('click', function () {
      switchTab(t.getAttribute('data-tab'));
    });
  });

  if (resetBtn) resetBtn.addEventListener('click', reset);

  updateCount();
  resetStages();

  window.WishLab = {
    compile: compile,
    setWish: function (text) {
      if (!input) return;
      input.value = text;
      updateCount();
    },
    reset: reset
  };
})();
