/* ============ 工具函数 ============ */
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));

const N_COMMENTS = DATA.kpi.nComments;
const N_SURVEY = DATA.kpi.nQuestionnaire;

function fmtBig(v) {
  if (v == null || isNaN(v)) return "—";
  if (v >= 1e8) return (v / 1e8).toFixed(2) + "亿";
  if (v >= 1e4) return (v / 1e4).toFixed(1) + "万";
  return Number(v).toLocaleString("en-US", { maximumFractionDigits: 1 });
}
function fmtPct(v) {
  return (Math.round(v * 100) / 100).toString();
}
function fmtDur(min) {
  if (min == null) return "—";
  if (min >= 120) return (min / 60).toFixed(1) + " 小时";
  return min + " 分钟";
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* 元素进入视口时执行一次 */
let revealObserver = null;
function whenVisible(el, cb, threshold = 0.18) {
  if (!el) return;
  if (!("IntersectionObserver" in window)) { cb(); return; }
  if (!revealObserver) {
    revealObserver = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          const fn = en.target.__onVisible;
          if (fn) fn();
          revealObserver.unobserve(en.target);
        }
      });
    }, { threshold, rootMargin: "0px 0px -6% 0px" });
  }
  el.__onVisible = cb;
  revealObserver.observe(el);
}

/* ============ 入场动画 ============ */
function initReveal() {
  const items = $$(".reveal");
  if (!("IntersectionObserver" in window)) {
    items.forEach(el => el.classList.add("in"));
    return;
  }
  const ob = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (en.isIntersecting) {
        en.target.classList.add("in");
        ob.unobserve(en.target);
      }
    });
  }, { threshold: 0.1, rootMargin: "0px 0px -5% 0px" });
  items.forEach(el => ob.observe(el));
}

function animateCount(el) {
  const to = parseFloat(el.dataset.to);
  const dec = parseInt(el.dataset.dec || "0", 10);
  const dur = 1500;
  const start = performance.now();
  function tick(now) {
    const p = Math.min((now - start) / dur, 1);
    const eased = 1 - Math.pow(1 - p, 3.2);
    el.textContent = (to * eased).toFixed(dec);
    if (p < 1) requestAnimationFrame(tick);
    else el.textContent = to.toFixed(dec);
  }
  requestAnimationFrame(tick);
}

/* 数字增长动画（支持延迟与固定小数位） */
function animateNum(el, to, suffix = "", dur = 1100, delay = 0) {
  if (!el) return;
  const targetStr = suffix === "%" ? fmtPct(to) : String(to);
  const dotIdx = targetStr.indexOf(".");
  const dec = dotIdx >= 0 ? targetStr.length - dotIdx - 1 : 0;
  const run = () => {
    const start = performance.now();
    function tick(now) {
      const p = Math.min((now - start) / dur, 1);
      const eased = 1 - Math.pow(1 - p, 2.8);
      if (p < 1) {
        el.textContent = (to * eased).toFixed(dec) + suffix;
        requestAnimationFrame(tick);
      } else {
        el.textContent = targetStr + suffix;
      }
    }
    requestAnimationFrame(tick);
  };
  if (delay > 0) setTimeout(run, delay);
  else run();
}

function initCounters() {
  $$(".count").forEach(el => {
    whenVisible(el, () => animateCount(el), 0.35);
  });
}

/* ============ 封面：在饭碗周围循环飞过的弹幕文字框 ============ */
const HERO_DANMAKU = [
  "考研还有九天，祝我上岸吧。",
  "看完整个人都软了呜呜。",
  "每天两眼一睁就是干。",
  "听姐姐的就不会焦躁。",
  "笑死了哈哈哈，童年的回忆",
  "最喜欢这集了，温馨又幽默",
  "这是什么风格？好喜欢呀！收藏着慢慢看看ψ(｀∇´)ψ",
  "这个bgm是什么啊，太有感觉了",
  "喜欢！！！最喜欢这种不说话的vlog～"
];
function initDanmaku() {
  const el = $("#danmaku");
  if (!el) return;

  /* 系统开启"减少动态效果"时，退回四张静态文字框 */
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    el.classList.add("static");
    el.innerHTML = HERO_DANMAKU.slice(0, 4).map((t, i) => `<span class="pill p${i + 1}">${esc(t)}</span>`).join("");
    return;
  }

  /* 9 条文案，短句再多飘一遍，共 13 条，分配在 9 条泳道上 */
  const seq = [0, 4, 2, 7, 5, 1, 8, 3, 6, 1, 5, 0, 3];
  const items = seq.map((ti, idx) => {
    const lane = idx % 9;
    const round = Math.floor(idx / 9);
    const isLong = ti === 6;
    const dur = isLong ? 20.5 : 14.5 + ((idx * 7) % 5) * 1.15;
    const delay = -(((lane * 0.271 + round * 0.55) % 1)) * dur;
    return { text: HERO_DANMAKU[ti], lane, dur, delay };
  });

  el.innerHTML = items.map((it, i) =>
    `<span class="dm" data-i="${i}" style="--dur:${it.dur.toFixed(2)}s;--delay:${it.delay.toFixed(2)}s">${esc(it.text)}</span>`
  ).join("");
  const nodes = $$(".dm", el);

  function measure() {
    const W = el.clientWidth, H = el.clientHeight;
    if (!W || !H) return;
    nodes.forEach((node, i) => {
      const it = items[i];
      const w = node.offsetWidth, h = node.offsetHeight;
      const padY = 4;
      const span = Math.max(H - h - padY * 2, 0);
      const y = padY + span * (it.lane / 8);
      node.style.setProperty("--y", y.toFixed(1) + "px");
      node.style.setProperty("--x0", (W + 12).toFixed(1) + "px");
      node.style.setProperty("--x1", (-(w + 14)).toFixed(1) + "px");
    });
  }
  measure();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(measure).catch(() => {});
  }
  let timer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(timer);
    timer = setTimeout(measure, 120);
  });
}

/* ============ 左侧阅读进度条（B站播放器风格） & 导航高亮 ============ */
function initScrollUI() {
  const progress = $("#progress");
  if (!progress) return;
  const bar = $("#progressBar");
  const buffer = $("#progressBuffer");
  const tv = $("#progressTv");
  const ticksWrap = $("#progressTicks");
  const tip = $("#progressTip");
  const links = $$(".side-nav a");
  const ids = ["home", "habit", "supply", "time", "comments", "survey", "ending"];
  const labels = { home: "封面", habit: "01 习惯", supply: "02 供给", time: "03 时间", comments: "04 评论区", survey: "05 问卷", ending: "06 结语" };
  const labelList = ids.map(id => ({ id, label: labels[id], el: document.getElementById(id) })).filter(s => s.el);
  const methodEl = document.getElementById("method");
  if (methodEl) labelList.push({ id: "method", label: "数据与方法", el: methodEl });
  const sections = labelList.filter(s => s.id !== "method");

  function maxScroll() {
    return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  }
  function docTop(el) {
    return el.getBoundingClientRect().top + window.scrollY;
  }
  function layoutTicks() {
    if (!ticksWrap) return;
    const max = maxScroll();
    labelList.forEach(s => {
      let t = ticksWrap.querySelector(`[data-sec="${s.id}"]`);
      if (!t) {
        t = document.createElement("span");
        t.className = "progress-tick";
        t.dataset.sec = s.id;
        ticksWrap.appendChild(t);
      }
      const r = max > 0 ? Math.min(1, Math.max(0, docTop(s.el) / max)) : 0;
      t.style.top = (r * 100).toFixed(3) + "%";
    });
  }
  function labelAt(y) {
    let name = labelList.length ? labelList[0].label : "";
    labelList.forEach(s => { if (docTop(s.el) <= y + 2) name = s.label; });
    return name;
  }
  function showTip(ratio) {
    if (!tip) return;
    tip.textContent = `${labelAt(ratio * maxScroll())} · ${Math.round(ratio * 100)}%`;
    tip.style.top = (ratio * progress.clientHeight).toFixed(1) + "px";
  }
  function ratioFromEvent(e) {
    const r = progress.getBoundingClientRect();
    const y = Math.min(Math.max(e.clientY - r.top, 0), r.height);
    return r.height ? y / r.height : 0;
  }

  let ticking = false;
  function update() {
    const max = maxScroll();
    const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    const pct = p * 100;
    if (bar) bar.style.height = pct.toFixed(2) + "%";
    if (buffer) buffer.style.height = Math.min(100, pct + 9).toFixed(2) + "%";
    if (tv) tv.style.top = pct.toFixed(2) + "%";
    progress.setAttribute("aria-valuenow", String(Math.round(pct)));
    const probe = window.scrollY + window.innerHeight * 0.35;
    let current = sections[0] ? sections[0].id : "home";
    sections.forEach(sec => { if (docTop(sec.el) <= probe) current = sec.id; });
    links.forEach(a => a.classList.toggle("active", a.dataset.sec === current));
    ticking = false;
  }
  function requestUpdate() {
    if (!ticking) { requestAnimationFrame(update); ticking = true; }
  }
  /* 跳转前先把沿途的入场元素直接点亮，避免快速跳过后留下空白 */
  function revealAbove(y) {
    $$(".reveal").forEach(el => {
      if (el.classList.contains("in")) return;
      if (docTop(el) < y + window.innerHeight * 0.55) el.classList.add("in");
    });
  }
  function seekToRatio(r, smooth) {
    const y = Math.round(Math.min(1, Math.max(0, r)) * maxScroll());
    revealAbove(y);
    if (smooth) {
      window.scrollTo({ top: y, behavior: "smooth" });
    } else {
      /* 拖动时即时跟随，避免全局 scroll-behavior:smooth 造成拖尾 */
      const html = document.documentElement;
      const prev = html.style.scrollBehavior;
      html.style.scrollBehavior = "auto";
      window.scrollTo(0, y);
      html.style.scrollBehavior = prev;
    }
  }

  let dragging = false, dragMoved = false;
  progress.addEventListener("pointerdown", e => {
    if (e.button != null && e.button !== 0) return;
    dragging = true;
    dragMoved = false;
    progress.classList.add("dragging");
    try { progress.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    progress.focus({ preventScroll: true });
    showTip(ratioFromEvent(e));
    e.preventDefault();
  });
  progress.addEventListener("pointermove", e => {
    const r = ratioFromEvent(e);
    showTip(r);
    if (!dragging) return;
    dragMoved = true;
    seekToRatio(r, false);
  });
  function endDrag(e) {
    if (!dragging) return;
    dragging = false;
    progress.classList.remove("dragging");
    const max = maxScroll();
    const r = e && e.clientY != null ? ratioFromEvent(e) : (max > 0 ? window.scrollY / max : 0);
    if (!dragMoved) seekToRatio(r, true);
    update();
  }
  progress.addEventListener("pointerup", endDrag);
  progress.addEventListener("pointercancel", endDrag);

  progress.addEventListener("keydown", e => {
    const max = maxScroll();
    const cur = max > 0 ? window.scrollY / max : 0;
    const step = e.shiftKey ? 0.1 : 0.03;
    let next = null;
    if (e.key === "ArrowDown" || e.key === "ArrowRight") next = cur + step;
    else if (e.key === "ArrowUp" || e.key === "ArrowLeft") next = cur - step;
    else if (e.key === "PageDown") next = cur + 0.12;
    else if (e.key === "PageUp") next = cur - 0.12;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = 1;
    if (next == null) return;
    e.preventDefault();
    seekToRatio(next, true);
  });

  window.addEventListener("scroll", requestUpdate, { passive: true });
  window.addEventListener("resize", () => { layoutTicks(); requestUpdate(); });
  layoutTicks();
  update();
  setTimeout(layoutTicks, 900);
}

/* ============ 横向条形图（通用） ============ */
function renderBars(el, items, opt = {}) {
  if (!el) return;
  const raw = items.map(it => it.barPct != null ? it.barPct : (it.pct != null ? it.pct : (it.n != null ? it.n : 0)));
  const max = Math.max(...raw, 1);
  el.classList.toggle("countup", !!opt.countUp);
  el.innerHTML = items.map((it, i) => {
    const w = raw[i] <= 0 ? 0 : Math.max(raw[i] / max * 100, 2);
    let val = it.value;
    if (val == null) val = it.pct != null ? fmtPct(it.pct) + "%" : (it.n != null ? it.n + " 条" : "");
    const countUp = opt.countUp && it.pct != null;
    const valHtml = countUp ? "0%" : esc(val);
    const delay = opt.stagger ? `transition-delay:${i * 90}ms` : "";
    return `<div class="hrow ${it.hi ? "hi" : ""} ${it.mute ? "mute" : ""}">
      <span class="hl">${esc(it.label)}</span>
      <span class="hv"${countUp ? ` data-to="${it.pct}" data-suffix="%"` : ""}>${valHtml}</span>
      <div class="htrack"><span class="hfill" data-w="${w.toFixed(1)}" style="${it.color ? "background:" + it.color + ";" : ""}${delay}"></span></div>
    </div>`;
  }).join("");
  whenVisible(el, () => {
    $$(".hfill", el).forEach(f => { f.style.width = f.dataset.w + "%"; });
    if (opt.countUp) {
      $$(".hv[data-to]", el).forEach((v, i) => {
        animateNum(v, parseFloat(v.dataset.to), v.dataset.suffix || "", 1100, opt.stagger ? i * 90 : 0);
      });
    }
  }, opt.threshold != null ? opt.threshold : 0.2);
}

/* ============ 01 习惯：212 点阵 ============ */
function initWaffle() {
  const waffle = $("#waffle");
  const legend = $("#waffleLegend");
  if (!waffle) return;
  let idx = 0;
  waffle.innerHTML = DATA.q1.map((g, gi) => {
    let html = "";
    for (let i = 0; i < g.count; i++) {
      const row = Math.floor(idx / 20);
      html += `<span class="dot" data-g="${gi}" data-r="${row}" style="--c:${g.color};background:${g.color}"></span>`;
      idx++;
    }
    return html;
  }).join("");
  legend.innerHTML = DATA.q1.map((g, gi) => `
    <button class="wl-row" type="button" data-g="${gi}" style="--sw:${g.color}">
      <span class="wl-sw" style="background:${g.color}"></span>
      <span class="wl-label">${esc(g.label)}</span>
      <span class="wl-count">${g.count} 人</span>
      <span class="wl-pct">${fmtPct(g.pct)}%</span>
    </button>`).join("");

  /* 进入视口后，按行从上到下渐变浮现 */
  whenVisible(waffle, () => {
    const dots = $$(".dot", waffle);
    dots.forEach(d => {
      const row = parseInt(d.dataset.r || "0", 10);
      d.style.transitionDelay = (60 + row * 58) + "ms";
    });
    waffle.classList.add("shown");
    setTimeout(() => {
      dots.forEach(d => { d.style.transitionDelay = ""; });
    }, 60 + 11 * 58 + 700);
  }, 0.22);

  /* 悬停 / 聚焦图例高亮对应人群，点击可锁定 */
  let pinned = -1, hovered = -1;
  const rows = $$(".wl-row", legend);
  const dots = $$(".dot", waffle);
  function applyFocus() {
    const active = hovered >= 0 ? hovered : pinned;
    if (active < 0) {
      waffle.classList.remove("focus");
      dots.forEach(d => d.classList.remove("on"));
      rows.forEach(b => b.classList.remove("active"));
      return;
    }
    waffle.classList.add("focus");
    dots.forEach(d => d.classList.toggle("on", parseInt(d.dataset.g, 10) === active));
    rows.forEach(b => b.classList.toggle("active", parseInt(b.dataset.g, 10) === active));
  }
  rows.forEach(btn => {
    const gi = parseInt(btn.dataset.g, 10);
    btn.addEventListener("mouseenter", () => { hovered = gi; applyFocus(); });
    btn.addEventListener("mouseleave", () => { if (hovered === gi) { hovered = -1; applyFocus(); } });
    btn.addEventListener("focus", () => { hovered = gi; applyFocus(); });
    btn.addEventListener("blur", () => { if (hovered === gi) { hovered = -1; applyFocus(); } });
    btn.addEventListener("click", () => {
      pinned = pinned === gi ? -1 : gi;
      applyFocus();
    });
  });
}

/* ============ 02 关键词探索器 ============ */
const GROUP_COLORS = {
  "下饭": "#D1462B",
  "综艺搞笑": "#E3A83B",
  "游戏": "#5F6F46",
  "影视": "#3F6B78",
  "生活治愈": "#A56B35"
};
const KW_METRICS = {
  play: { get: d => d.play, fmt: v => fmtBig(v) },
  n: { get: d => d.n, fmt: v => v + " 个" },
  medDurMin: { get: d => d.medDurMin, fmt: v => v + " 分钟" }
};
let kwMetric = "play";
let kwActive = "影视解说";

function renderKWDetail() {
  const box = $("#kwDetail");
  const d = DATA.keywordStats.find(x => x.k === kwActive) || DATA.keywordStats[0];
  const color = GROUP_COLORS[d.group] || "#D1462B";
  box.innerHTML = `
    <div class="kd-group" style="color:#E3A83B">${esc(d.group)} · 关键词</div>
    <div class="kd-title">${esc(d.k)}</div>
    <div class="kd-play">${fmtBig(d.play).replace(/亿|万$/, "")}<small>${fmtBig(d.play).match(/亿|万$/)?.[0] || "次"}</small></div>
    <div class="kd-play-label">样本视频总播放</div>
    <div class="kd-stats">
      <div class="kd-stat"><span>视频数</span><b>${d.n} 个</b></div>
      <div class="kd-stat"><span>播放中位数</span><b>${fmtBig(d.medPlay)}</b></div>
      <div class="kd-stat"><span>总点赞</span><b>${fmtBig(d.like)}</b></div>
      <div class="kd-stat"><span>总收藏</span><b>${fmtBig(d.fav)}</b></div>
      <div class="kd-stat"><span>总投币</span><b>${fmtBig(d.coin)}</b></div>
      <div class="kd-stat"><span>时长中位数</span><b>${d.medDurMin} 分钟</b></div>
    </div>
    <p class="kd-note">${esc(DATA.keywordNotes[d.k] || "")}</p>`;
}

function fillKWChart() {
  const chart = $("#kwChart");
  if (!chart) return;
  $$(".kw-fill", chart).forEach(f => { f.style.width = f.dataset.w + "%"; });
}

function renderKW(animate) {
  const chart = $("#kwChart");
  if (!chart) return;
  const m = KW_METRICS[kwMetric];
  const list = [...DATA.keywordStats].sort((a, b) => m.get(b) - m.get(a));
  const max = m.get(list[0]);
  chart.innerHTML = list.map(d => {
    const w = Math.max(m.get(d) / max * 100, 3);
    const color = GROUP_COLORS[d.group] || "#D1462B";
    return `<button class="kw-row ${d.k === kwActive ? "active" : ""}" type="button" data-k="${esc(d.k)}">
      <span class="kw-name">${esc(d.k)}</span>
      <span class="kw-track"><span class="kw-fill" data-w="${w.toFixed(1)}" style="background:${color};width:0"></span></span>
      <span class="kw-val">${m.fmt(m.get(d))}</span>
    </button>`;
  }).join("");
  if (animate) {
    whenVisible(chart, () => {
      requestAnimationFrame(() => { setTimeout(fillKWChart, 40); });
    }, 0.1);
  } else {
    requestAnimationFrame(() => { setTimeout(fillKWChart, 20); });
  }
  renderKWDetail();
}

function initKeywordExplorer() {
  const tabs = $("#kwTabs");
  if (!tabs) return;
  tabs.addEventListener("click", e => {
    const btn = e.target.closest(".tab");
    if (!btn || btn.dataset.metric === kwMetric) return;
    kwMetric = btn.dataset.metric;
    $$(".tab", tabs).forEach(t => t.classList.toggle("active", t === btn));
    renderKW(false);
  });
  $("#kwChart").addEventListener("click", e => {
    const row = e.target.closest(".kw-row");
    if (!row) return;
    kwActive = row.dataset.k;
    $$(".kw-row", $("#kwChart")).forEach(r => r.classList.toggle("active", r === row));
    renderKWDetail();
  });
  renderKW(true);
}

/* ============ 02 时长分箱 ============ */
let durMetric = "n";
function setDurHeights() {
  const chart = $("#durChart");
  if (!chart) return;
  $$(".vbar-fill", chart).forEach(f => { f.style.height = f.dataset.h + "%"; });
}
function renderDur(animate) {
  const chart = $("#durChart");
  if (!chart) return;
  const key = durMetric;
  const vals = DATA.durationBins.map(d => d[key]);
  const max = Math.max(...vals);
  chart.innerHTML = DATA.durationBins.map((d, i) => {
    const v = d[key];
    const h = Math.max(v / max * 100, 2);
    const txt = key === "n" ? v + " 个" : fmtBig(v);
    const cls = i === 3 ? "hot" : (i === 4 ? "warm" : "");
    return `<div class="vbar-col ${cls}">
      <span class="vbar-val">${txt}</span>
      <div class="vbar-track"><span class="vbar-fill" data-h="${h.toFixed(1)}" style="height:0"></span></div>
      <span class="vbar-bin">${esc(d.bin)}</span>
    </div>`;
  }).join("");
  if (animate) whenVisible(chart, () => setTimeout(setDurHeights, 60), 0.15);
  else setTimeout(setDurHeights, 30);
}
function initDurChart() {
  const tabs = $("#durTabs");
  if (!tabs) return;
  tabs.addEventListener("click", e => {
    const btn = e.target.closest(".tab");
    if (!btn || btn.dataset.metric === durMetric) return;
    durMetric = btn.dataset.metric;
    $$(".tab", tabs).forEach(t => t.classList.toggle("active", t === btn));
    renderDur(false);
  });
  renderDur(true);
}

/* ============ 02 标签云（动态词云） ============ */
function initTags() {
  const el = $("#tagCloud");
  if (!el) return;
  const data = DATA.topTags;
  const max = data[0].n, min = data[data.length - 1].n;
  const palette = ["#D1462B", "#211C17", "#3F6B78", "#5F6F46", "#A56B35", "#7C3B2A", "#211C17", "#33606C"];
  const rots = [0, 0, 0, -5, 4, -3, 5, -4, 3, -6, 4, -3, 5, -5, 3, -4, 6, -3, 4, -5];
  let revealed = false;
  let lastW = 0, lastH = 0;
  let resizeTimer = 0;

  function layoutCloud(animateIn) {
    const W = el.clientWidth, H = el.clientHeight;
    if (!W || !H) return;
    lastW = W; lastH = H;
    el.classList.remove("in");

    /* 第一步：生成词条并测量自然尺寸 */
    el.innerHTML = `<div class="tc-badge" aria-live="polite">悬停查看标签热度</div>` + data.map((t, i) => {
      const size = 12 + Math.sqrt((t.n - min) / (max - min)) * 26;
      const color = palette[i % palette.length];
      const weight = i < 3 ? 900 : 700;
      return `<span class="tc-word" tabindex="0" data-i="${i}" style="font-size:${size.toFixed(1)}px;color:${color};font-weight:${weight}">${esc(t.tag)}</span>`;
    }).join("");

    const words = $$(".tc-word", el);
    const badge = $(".tc-badge", el);

    /* 第二步：螺旋排布，自动缩放直到全部词都能放进画布 */
    const pad = 8, topPad = 24, bottomPad = 8;
    const cx = W / 2;
    const cy = topPad + (H - topPad - bottomPad) / 2;
    let scale = 1, placedOk = false, result = [];

    for (; scale >= 0.66; scale -= 0.06) {
      const boxes = [];
      const positions = [];
      let ok = true;
      for (let i = 0; i < data.length; i++) {
        const span = words[i];
        const w0 = span.offsetWidth * scale;
        const h0 = span.offsetHeight * scale;
        const rad = (rots[i] || 0) * Math.PI / 180;
        const cos = Math.abs(Math.cos(rad)), sin = Math.abs(Math.sin(rad));
        const aw = w0 * cos + h0 * sin + 6;
        const ah = w0 * sin + h0 * cos + 6;
        let found = null;
        for (let s = 0; s < 1400; s++) {
          const t = s * 0.2;
          const rr = s * 0.42;
          const x = cx + Math.cos(t + i * 0.9) * rr * 1.25;
          const y = cy + Math.sin(t + i * 0.9) * rr * 0.8;
          if (x - aw / 2 < pad || x + aw / 2 > W - pad) continue;
          if (y - ah / 2 < topPad || y + ah / 2 > H - bottomPad) continue;
          let hit = false;
          for (let k = 0; k < boxes.length; k++) {
            const b = boxes[k];
            if (Math.abs(x - b.x) < (aw + b.aw) / 2 && Math.abs(y - b.y) < (ah + b.ah) / 2) { hit = true; break; }
          }
          if (!hit) { found = { x, y, aw, ah }; break; }
        }
        if (!found) { ok = false; break; }
        boxes.push(found);
        positions.push(found);
      }
      if (ok) { placedOk = true; result = positions; break; }
    }
    if (!placedOk) result = [];

    /* 第三步：写入最终位置与动画参数 */
    data.forEach((t, i) => {
      const span = words[i];
      const baseSize = 12 + Math.sqrt((t.n - min) / (max - min)) * 26;
      const pos = result[i];
      span.style.fontSize = (baseSize * scale).toFixed(1) + "px";
      if (pos) {
        span.style.left = pos.x.toFixed(1) + "px";
        span.style.top = pos.y.toFixed(1) + "px";
      }
      span.style.setProperty("--rot", (rots[i] || 0) + "deg");
      span.style.setProperty("--ft", (4.8 + (i % 5) * 0.55).toFixed(2) + "s");
      span.style.setProperty("--fd", (-(i % 7) * 0.6).toFixed(2) + "s");
      span.dataset.delay = (40 + i * 48) + "ms";
    });

    /* 第四步：悬停显示次数 */
    words.forEach(span => {
      const i = parseInt(span.dataset.i, 10);
      const t = data[i];
      const on = () => {
        badge.innerHTML = `${esc(t.tag)}<b>${t.n} 次</b>`;
        badge.classList.add("on");
      };
      const off = () => {
        badge.textContent = "悬停查看标签热度";
        badge.classList.remove("on");
      };
      span.addEventListener("mouseenter", on);
      span.addEventListener("mouseleave", off);
      span.addEventListener("focus", on);
      span.addEventListener("blur", off);
    });

    if (animateIn || revealed) revealWords();
  }

  function revealWords() {
    revealed = true;
    const words = $$(".tc-word", el);
    el.classList.add("in");
    words.forEach(w => { w.style.transitionDelay = w.dataset.delay || "0ms"; });
    const total = 40 + words.length * 48 + 750;
    setTimeout(() => {
      words.forEach(w => { w.style.transitionDelay = ""; });
    }, total);
  }

  layoutCloud(false);
  whenVisible(el, () => {
    requestAnimationFrame(() => {
      requestAnimationFrame(revealWords);
    });
  }, 0.16);

  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (el.clientWidth === lastW && el.clientHeight === lastH) return;
      layoutCloud(true);
    }, 180);
  });
}

/* ============ 02 TOP 视频 ============ */
function initTopVideos() {
  const list = $("#topVideos");
  const btn = $("#topvMore");
  if (!list) return;
  list.innerHTML = DATA.topVideos.map((v, i) => {
    const rank = String(i + 1).padStart(2, "0");
    return `<div class="tv-row ${i >= 5 ? "extra" : ""}">
      <div class="tv-rank ${i < 3 ? "top" : ""}">${rank}</div>
      <div class="tv-main">
        <div class="tv-title">${esc(v.title)}</div>
        <div class="tv-meta">
          <span class="tv-chip">${esc(v.k)}</span>
          <span>时长 ${fmtDur(v.durMin)}</span>
          <span>赞 ${fmtBig(v.like)}</span>
          <span>藏 ${fmtBig(v.fav)}</span>
          <span>币 ${fmtBig(v.coin)}</span>
        </div>
      </div>
      <div class="tv-play">${fmtBig(v.play)}<small>播放</small></div>
    </div>`;
  }).join("");
  if (btn) {
    btn.addEventListener("click", () => {
      const wrap = btn.closest(".topv");
      const open = wrap.classList.toggle("open");
      btn.innerHTML = open ? "收起列表 <span>－</span>" : "展开全部 15 条 <span>＋</span>";
    });
  }
}

/* ============ 03 24 小时环形图 ============ */
function initClock() {
  const svg = $("#hourChart");
  if (!svg) return;
  const NS = "http://www.w3.org/2000/svg";
  const cx = 240, cy = 240, r0 = 92, maxCount = Math.max(...DATA.hourCounts);
  const counts = DATA.hourCounts;
  let html = "";
  html += `<circle cx="${cx}" cy="${cy}" r="${r0 - 9}" fill="none" stroke="rgba(33,28,23,.18)" stroke-width="1.5" stroke-dasharray="2 6"/>`;
  html += `<circle cx="${cx}" cy="${cy}" r="${r0 + maxLen() + 16}" fill="none" stroke="rgba(33,28,23,.12)" stroke-width="1"/>`;
  function maxLen() { return 100; }
  const marks = [];
  counts.forEach((c, h) => {
    const len = 16 + (c / maxCount) * 100;
    const y1 = cy - r0;
    const y2 = y1 - len;
    const isPeak = h === 20;
    const isEve = h >= 18 && h <= 23;
    const color = isPeak ? "#E3A83B" : (isEve ? "#D1462B" : "#CFC1A6");
    const op = isEve ? 0.95 : 0.85;
    const deg = h * 15;
    html += `<g transform="rotate(${deg} ${cx} ${cy})">
      <line class="hour-bar" data-h="${h}" x1="${cx}" y1="${y1}" x2="${cx}" y2="${y2}" stroke="${color}" stroke-width="10" stroke-linecap="round" opacity="${op}"/>
      <line class="hour-hit" data-h="${h}" x1="${cx}" y1="${y1}" x2="${cx}" y2="${y2 - 30}" stroke="transparent" stroke-width="26" tabindex="0" role="button" aria-label="${h} 点，${c} 条评论" style="cursor:pointer;outline:none"/>
    </g>`;
  });
  [0, 3, 6, 9, 12, 15, 18, 21].forEach(h => {
    const rad = (h * 15 - 90) * Math.PI / 180;
    const r = cx - 24;
    const x = cx + r * Math.cos(rad);
    const y = cy + r * Math.sin(rad);
    const hi = h === 18 || h === 21;
    html += `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-family="Georgia, serif" font-size="15" fill="${hi ? "#D1462B" : "#6B6052"}">${h}:00</text>`;
  });
  svg.innerHTML = html;

  const hourEl = $("#clockHour"), metaEl = $("#clockMeta"), tagEl = $("#clockTag");
  function setHour(h) {
    const c = counts[h];
    const pct = (c / N_COMMENTS * 100).toFixed(2);
    hourEl.textContent = String(h).padStart(2, "0") + ":00";
    metaEl.textContent = `${c} 条评论`;
    if (h === 20) {
      tagEl.textContent = `占 ${pct}% · 全天峰值`;
      tagEl.style.background = "#E3A83B";
      tagEl.style.color = "#211C17";
    } else if (h >= 18 && h <= 23) {
      tagEl.textContent = `占 ${pct}% · 晚间高峰`;
      tagEl.style.background = "#D1462B";
      tagEl.style.color = "#FFF7E8";
    } else {
      tagEl.textContent = `占 ${pct}% · 评论时段`;
      tagEl.style.background = "#B9AC94";
      tagEl.style.color = "#211C17";
    }
  }
  setHour(20);
  const hits = $$(".hour-hit", svg);
  hits.forEach(line => {
    const h = parseInt(line.dataset.h, 10);
    line.addEventListener("mouseenter", () => setHour(h));
    line.addEventListener("focus", () => setHour(h));
    line.addEventListener("click", () => setHour(h));
  });
  svg.addEventListener("mouseleave", () => setHour(20));
}

/* ============ 03 星期 & 延迟 ============ */
function initWeekday() {
  const el = $("#weekdayChart");
  if (!el) return;
  const max = Math.max(...DATA.weekday.map(d => d.v));
  el.innerHTML = DATA.weekday.map((d, i) => {
    const h = Math.max(d.v / max * 100, 4);
    return `<div class="wd-col ${i === 4 ? "hi" : ""}">
      ${i === 4 ? '<span class="wd-flag">一周峰值</span>' : ""}
      <span class="wd-val" data-v="${d.v}">0</span>
      <div class="wd-track"><span class="wd-fill" data-h="${h.toFixed(1)}" style="height:0;--d:${i * 70}ms"></span></div>
      <span class="wd-day">${esc(d.d)}</span>
    </div>`;
  }).join("");
  whenVisible(el, () => {
    el.classList.add("in");
    $$(".wd-fill", el).forEach(f => { f.style.height = f.dataset.h + "%"; });
    $$(".wd-val", el).forEach((v, i) => {
      animateNum(v, parseFloat(v.dataset.v), "", 900, i * 70);
    });
  }, 0.22);
}

function initDelay() {
  const el = $("#delayTrack");
  if (!el) return;
  const maxD = 2439;
  const marks = [
    { d: 3, label: "50% 的评论", cls: "above deep" },
    { d: 39, label: "75% 的评论", cls: "below" },
    { d: 303, label: "90% 的评论", cls: "above deep" },
    { d: maxD, label: "最久的一条", cls: "below last" }
  ];
  const endText = ["3 天", "39 天", "303 天", "6.7 年"];
  const pOf = d => (Math.log10(d) / Math.log10(maxD)) * 96;
  const stops = [0, pOf(3), pOf(39), pOf(303), 96];
  let html = `<div class="delay-axis"></div><div class="delay-fill" id="delayFill"></div>
    <span class="delay-end start">发布当天</span>
    <span class="delay-rice" id="delayRice" aria-hidden="true">
      <span class="rice-trail"></span>
      <svg viewBox="0 0 30 18">
        <path d="M2.6 11.6 C3.8 5.4 11.8 1.8 20.2 2.9 C26 3.7 28.6 8 26.4 12 C22.8 17.4 8.6 17.6 2.6 11.6 Z" fill="#FFFCF4" stroke="#211C17" stroke-width="1.7" stroke-linejoin="round"/>
        <path d="M8.4 9 C11.4 6.6 16.2 5.5 20.8 6.2" fill="none" stroke="rgba(33,28,23,.28)" stroke-width="1.2" stroke-linecap="round"/>
        <circle cx="22.6" cy="9.4" r="1" fill="rgba(33,28,23,.32)"/>
      </svg>
    </span>`;
  marks.forEach((m, i) => {
    const pos = i === marks.length - 1 ? 96 : pOf(m.d);
    html += `<div class="delay-mark ${m.cls}" style="left:${pos.toFixed(1)}%">
      <div class="dm-text"><b>${endText[i]}</b><span>${m.label}</span></div>
      <i class="dm-dot"></i>
    </div>`;
  });
  el.innerHTML = html;

  const rice = $("#delayRice", el);
  const fill = $("#delayFill", el);
  const trail = $(".rice-trail", rice);
  const render = (pos, trailOp) => {
    rice.style.left = pos.toFixed(2) + "%";
    fill.style.width = pos.toFixed(2) + "%";
    trail.style.opacity = trailOp.toFixed(2);
  };
  render(0, 0);

  /* 尊重系统"减少动态效果"：直接停在终点 */
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    render(96, 0);
    return;
  }

  /* 分段变速：越往后越慢，303 天 → 6.7 年一段最慢；到终点后返回原点循环 */
  const segT = [1.1, 3.0, 4.0, 8.0];
  const hold = 0.3, back = 0.9;
  const forward = segT.reduce((a, b) => a + b, 0);
  const cycle = forward + hold + back;
  const speeds = segT.map((s, i) => (stops[i + 1] - stops[i]) / s);
  let running = false, rafId = 0, t0 = null;

  function frame(now) {
    if (!running) return;
    if (t0 == null) t0 = now;
    const t = ((now - t0) / 1000) % cycle;
    let pos = 0, speed = 0;
    if (t < forward) {
      let acc = 0;
      for (let i = 0; i < segT.length; i++) {
        if (t < acc + segT[i]) {
          const u = (t - acc) / segT[i];
          pos = stops[i] + (stops[i + 1] - stops[i]) * u;
          speed = speeds[i];
          break;
        }
        acc += segT[i];
      }
    } else if (t < forward + hold) {
      pos = 96;
    } else {
      const u = (t - forward - hold) / back;
      const e = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      pos = 96 * (1 - e);
    }
    render(pos, Math.max(0, Math.min(1, (speed - 2.5) / 9)));
    rafId = requestAnimationFrame(frame);
  }

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          if (!running) {
            running = true;
            t0 = null;
            rafId = requestAnimationFrame(frame);
          }
        } else {
          running = false;
          cancelAnimationFrame(rafId);
        }
      });
    }, { threshold: 0.25 });
    io.observe(el);
  } else {
    running = true;
    rafId = requestAnimationFrame(frame);
  }
}

/* ============ 04 主题 / 词云 / 表情 ============ */
function initThemes() {
  const el = $("#themeBars");
  if (!el) return;
  const colors = { cool: "#3F6B78", warm: "#C2552F", deep: "#5F6F46" };
  const items = DATA.themes.map(t => ({
    label: t.name,
    value: `${t.n} 条 · ${fmtPct(t.pct)}%`,
    barPct: t.n,
    color: colors[t.tone] || "#5F6F46",
    hi: t.name === "影视 / 游戏剧情讨论"
  }));
  renderBars(el, items);
}

const WORD_LINKS = {
  "学习": 0, "高中": 4, "老师": 2, "治愈": 10, "陪伴": 7, "助眠": 5,
  "焦虑": 3, "以前": 11, "小时候": 11, "快乐": 13, "哈哈": 13,
  "剧情": 14, "工作": 7, "猫": 8, "狗": 8, "动物": 8
};

function initWordCloud() {
  const el = $("#wordCloud");
  if (!el) return;
  const ns = DATA.words.map(w => w.n);
  const max = Math.max(...ns), min = Math.min(...ns);
  const palette = ["#211C17", "#B43B23", "#4E5D39", "#33606C", "#8E5A2A", "#6D6252", "#211C17"];
  el.innerHTML = DATA.words.map((w, i) => {
    const size = 12 + Math.sqrt((w.n - min) / (max - min)) * 25;
    const linkIdx = WORD_LINKS[w.w];
    const isLink = linkIdx != null;
    const rot = i % 11 === 3 ? "rotate(-4deg)" : (i % 13 === 7 ? "rotate(3deg)" : "none");
    const cls = "w" + (isLink ? " link" : "");
    const title = isLink ? `${w.w} · 命中 ${w.n} 条评论 · 点击听一句真心话` : `${w.w} · 命中 ${w.n} 条评论`;
    return `<span class="${cls}" ${isLink ? `data-q="${linkIdx}" role="button" tabindex="0"` : ""} title="${esc(title)}" style="font-size:${size.toFixed(1)}px;color:${palette[i % palette.length]};transform:rotate(${rot})">${esc(w.w)}</span>`;
  }).join("");

  function jumpToQuote(qi) {
    // 先确保该评论可见
    setQuoteFilter("all");
    const card = $(`.quote[data-i="${qi}"]`);
    if (!card) return;
    card.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => {
      card.classList.remove("flash");
      void card.offsetWidth;
      card.classList.add("flash");
      setTimeout(() => card.classList.remove("flash"), 3200);
    }, 480);
  }
  el.addEventListener("click", e => {
    const w = e.target.closest(".w.link");
    if (w) jumpToQuote(parseInt(w.dataset.q, 10));
  });
  el.addEventListener("keydown", e => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const w = e.target.closest(".w.link");
    if (w) { e.preventDefault(); jumpToQuote(parseInt(w.dataset.q, 10)); }
  });
}

function initEmoji() {
  const el = $("#emojiRow");
  if (!el) return;
  el.innerHTML = DATA.emojis.map(e => {
    const size = (11.5 + (e.n / 201) * 2.6).toFixed(1);
    return `<span class="emoji-pill" style="font-size:${size}px" title="${esc(e.e)} 出现 ${e.n} 次">${esc(e.e)}<b>${e.n}</b></span>`;
  }).join("");
}

function initQ10() {
  const el = $("#q10Bars");
  if (!el) return;
  const data = DATA.q10;
  const palette = ["#D1462B", "#E3A83B", "#5F6F46", "#3F6B78", "#A56B35", "#7A5C3E", "#211C17", "#B9AC94"];
  const W = 320, H = 320, cx = 160, cy = 160, maxR = 136, minR = 54;
  const step = (maxR - minR) / Math.max(data.length - 1, 1);
  const rings = data.map((d, i) => {
    const r = (maxR - i * step).toFixed(1);
    const off = (100 - Math.max(0, Math.min(100, d.pct))).toFixed(2);
    return `<g class="rd-ring" data-i="${i}">
      <circle class="rd-ring-track" cx="${cx}" cy="${cy}" r="${r}" stroke-width="7.6"/>
      <circle class="rd-ring-prog" cx="${cx}" cy="${cy}" r="${r}" pathLength="100" stroke="${palette[i % palette.length]}" stroke-width="8.4" stroke-dasharray="100" transform="rotate(-90 ${cx} ${cy})" style="--off:${off};--d:${(90 + i * 85)}ms"/>
      <circle class="rd-ring-hit" cx="${cx}" cy="${cy}" r="${r}" aria-label="${esc(d.label)} ${fmtPct(d.pct)}%"/>
    </g>`;
  }).join("");

  el.innerHTML = `
    <div class="radial-shell">
      <svg class="radial-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="我们为什么爱看评论区：212 人多选题各项占比">
        <circle class="rd-deco" cx="${cx}" cy="${cy}" r="${maxR + 13}"/>
        ${rings}
      </svg>
      <div class="rd-center">
        <div class="rd-center-num"></div>
        <div class="rd-center-label"></div>
      </div>
    </div>
    <div class="rd-legend">
      ${data.map((d, i) => `<button class="rd-leg" type="button" data-i="${i}">
        <span class="rd-dot" style="background:${palette[i % palette.length]}"></span>
        <span class="rd-leg-label">${esc(d.label)}</span>
        <b>${fmtPct(d.pct)}%</b>
      </button>`).join("")}
    </div>`;

  const center = $(".rd-center", el);
  const numEl = $(".rd-center-num", el);
  const labEl = $(".rd-center-label", el);
  const ringsEls = $$(".rd-ring", el);
  const legs = $$(".rd-leg", el);

  function setActive(i, bump) {
    const d = data[i];
    if (!d) return;
    el.dataset.active = i;
    ringsEls.forEach(g => g.classList.toggle("active", parseInt(g.dataset.i, 10) === i));
    legs.forEach(b => b.classList.toggle("active", parseInt(b.dataset.i, 10) === i));
    numEl.innerHTML = `${fmtPct(d.pct)}<small>%</small>`;
    labEl.textContent = d.label;
    if (bump) {
      center.classList.remove("bump");
      void center.offsetWidth;
      center.classList.add("bump");
    }
  }

  const activate = (i) => {
    el.classList.add("hovering");
    setActive(i, true);
  };
  ringsEls.forEach(g => {
    const i = parseInt(g.dataset.i, 10);
    g.addEventListener("mouseenter", () => activate(i));
    g.addEventListener("click", () => activate(i));
  });
  legs.forEach(b => {
    const i = parseInt(b.dataset.i, 10);
    b.addEventListener("mouseenter", () => activate(i));
    b.addEventListener("focus", () => activate(i));
    b.addEventListener("click", () => activate(i));
  });
  el.addEventListener("mouseleave", () => {
    el.classList.remove("hovering");
    setActive(0, true);
  });
  el.addEventListener("focusout", e => {
    if (!el.contains(e.relatedTarget)) {
      el.classList.remove("hovering");
      setActive(0, false);
    }
  });

  setActive(0, false);
  whenVisible(el, () => { el.classList.add("in"); }, 0.18);
}

/* ============ 04 评论卡片 ============ */
let currentFilter = "all";
function setQuoteFilter(cat) {
  currentFilter = cat;
  $$("#quoteFilters .chip").forEach(c => c.classList.toggle("active", c.dataset.cat === cat));
  $$("#quoteGrid .quote").forEach(card => {
    card.classList.toggle("hide", cat !== "all" && card.dataset.cat !== cat);
    card.classList.remove("flash");
  });
}
function initQuotes() {
  const grid = $("#quoteGrid");
  if (!grid) return;
  grid.innerHTML = DATA.quotes.map((q, i) => `
    <article class="quote" data-cat="${q.cat}" data-i="${i}">
      <p class="q-text">${esc(q.text)}</p>
      <div class="q-foot">
        <div class="q-from">
          <div class="q-nick">${esc(q.nickname)}</div>
          <div class="q-meta">${esc(q.video)}</div>
          <div class="q-meta q-date">${esc(q.time)}</div>
        </div>
        <span class="q-topic">${esc(q.topic)}</span>
      </div>
    </article>`).join("");
  const filters = $("#quoteFilters");
  filters.addEventListener("click", e => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    setQuoteFilter(chip.dataset.cat);
  });
}

/* ============ 05 问卷互动 ============ */
let quizIndex = 0;
const quizAnswers = {};
const QUIZ_TAB_LABELS = ["Q1 观看频率", "Q2 常用平台", "Q3 浏览评论区", "Q4 没有视频时"];

function renderQuiz() {
  const q = DATA.quiz[quizIndex];
  const tabsEl = $("#quizTabs"), qEl = $("#quizQ"), optsEl = $("#quizOpts"), fbEl = $("#quizFeedback");
  tabsEl.innerHTML = DATA.quiz.map((item, i) =>
    `<button class="qtab ${i === quizIndex ? "active" : ""}" type="button" data-i="${i}">${QUIZ_TAB_LABELS[i]}</button>`
  ).join("");
  qEl.textContent = q.q;
  optsEl.innerHTML = q.opts.map((o, i) => `
    <button class="qopt" type="button" data-i="${i}">
      <span class="qo-bar"></span>
      <span class="qo-label">${esc(o.label)}</span>
      <span class="qo-val">${o.count} 人 · ${fmtPct(o.pct)}%</span>
    </button>`).join("");
  const saved = quizAnswers[q.id];
  if (saved != null) applyQuizAnswer(q, saved, true);
  else fbEl.innerHTML = "选一个最接近你的答案，看看 212 个人怎么选。";
}

function applyQuizAnswer(q, chosen, instant) {
  const buttons = $$("#quizOpts .qopt");
  const maxPct = Math.max(...q.opts.map(o => o.pct));
  buttons.forEach((btn, i) => {
    btn.classList.add("answered");
    btn.classList.toggle("picked", i === chosen);
    const bar = $(".qo-bar", btn);
    const target = q.opts[i].pct <= 0 ? 0 : Math.max(q.opts[i].pct / maxPct * 100, 3);
    if (instant) {
      bar.style.transition = "none";
      bar.style.width = target + "%";
      requestAnimationFrame(() => { bar.style.transition = ""; });
    } else {
      bar.style.width = target + "%";
    }
  });
  const o = q.opts[chosen];
  let extra;
  if (o.pct >= 50) extra = "你是多数派。";
  else if (o.pct === maxPct) extra = "这是人数最多的选项。";
  else extra = "你是少数派，但没关系。";
  $("#quizFeedback").innerHTML =
    `你选择了「${esc(o.label)}」——212 人中有 <b>${o.count}</b> 人（<b>${fmtPct(o.pct)}%</b>）和你一样。${extra}<br>${esc(q.insight)}`;
}

function initQuiz() {
  const tabsEl = $("#quizTabs"), optsEl = $("#quizOpts");
  if (!tabsEl) return;
  tabsEl.addEventListener("click", e => {
    const tab = e.target.closest(".qtab");
    if (!tab) return;
    quizIndex = parseInt(tab.dataset.i, 10);
    renderQuiz();
  });
  optsEl.addEventListener("click", e => {
    const btn = e.target.closest(".qopt");
    if (!btn) return;
    const q = DATA.quiz[quizIndex];
    const chosen = parseInt(btn.dataset.i, 10);
    quizAnswers[q.id] = chosen;
    applyQuizAnswer(q, chosen, false);
  });
  renderQuiz();
}

/* ============ 05 情绪光谱：极坐标玫瑰图 ============ */
function initEmotion() {
  const el = $("#emotionBars");
  if (!el) return;
  const data = DATA.q8;
  const colors = ["#D1462B", "#E3A83B", "#5F6F46", "#3F6B78", "#A56B35", "#3A332C", "#B8AC96"];
  const max = Math.max(...data.map(d => d.pct));
  const W = 300, H = 270, cx = 150, cy = 150, r0 = 42;
  const n = data.length;

  const rays = data.map((d, i) => {
    const ang = -Math.PI / 2 + i * 2 * Math.PI / n;
    const cos = Math.cos(ang), sin = Math.sin(ang);
    const len = 10 + (d.pct / max) * 84;
    const r1 = r0 + len;
    const w = 23;
    const pt = (x, y) => `${(cx + x * cos - y * sin).toFixed(1)} ${(cy + x * sin + y * cos).toFixed(1)}`;
    const L = r1 - r0;
    const dPath = `M ${pt(r0, 0)} C ${pt(r0 + L * 0.22, -w * 1.12)} ${pt(r1 - L * 0.28, -w)} ${pt(r1, 0)} ` +
      `C ${pt(r1 - L * 0.28, w)} ${pt(r0 + L * 0.22, w * 1.12)} ${pt(r0, 0)} Z`;
    const x1 = (cx + r0 * cos).toFixed(1), y1 = (cy + r0 * sin).toFixed(1);
    const x2 = (cx + r1 * cos).toFixed(1), y2 = (cy + r1 * sin).toFixed(1);
    return `<g class="rose-ray-g" data-i="${i}">
      <path class="rose-petal" d="${dPath}" fill="${colors[i % colors.length]}" style="--d:${(100 + i * 90)}ms"/>
      <line class="rose-ray-hit" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" aria-label="${esc(d.label)} ${fmtPct(d.pct)}%"/>
    </g>`;
  }).join("");

  el.innerHTML = `
    <div class="rose-shell">
      <svg class="rose-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="看完电子榨菜后的情绪感受：212 人多选题占比">
        <circle class="rose-guide" cx="${cx}" cy="${cy}" r="78"/>
        <circle class="rose-guide" cx="${cx}" cy="${cy}" r="118"/>
        ${rays}
      </svg>
      <div class="rose-center">
        <div class="rose-num"></div>
        <div class="rose-label"></div>
      </div>
    </div>
    <div class="rose-legend">
      ${data.map((d, i) => `<button class="rose-leg" type="button" data-i="${i}">
        <span class="rose-dot" style="background:${colors[i % colors.length]}"></span>
        <span class="rose-leg-label">${esc(d.label)}</span>
        <b>${fmtPct(d.pct)}%</b>
      </button>`).join("")}
    </div>`;

  const center = $(".rose-center", el);
  const numEl = $(".rose-num", el);
  const labEl = $(".rose-label", el);
  const rayEls = $$(".rose-ray-g", el);
  const legs = $$(".rose-leg", el);

  function setActive(i, bump) {
    const d = data[i];
    if (!d) return;
    el.dataset.active = i;
    rayEls.forEach(g => g.classList.toggle("active", parseInt(g.dataset.i, 10) === i));
    legs.forEach(b => b.classList.toggle("active", parseInt(b.dataset.i, 10) === i));
    numEl.innerHTML = `${fmtPct(d.pct)}<small>%</small>`;
    labEl.textContent = d.label;
    if (bump) {
      center.classList.remove("bump");
      void center.offsetWidth;
      center.classList.add("bump");
    }
  }
  const activate = (i) => {
    el.classList.add("hovering");
    setActive(i, true);
  };
  rayEls.forEach(g => {
    const i = parseInt(g.dataset.i, 10);
    g.addEventListener("mouseenter", () => activate(i));
    g.addEventListener("click", () => activate(i));
  });
  legs.forEach(b => {
    const i = parseInt(b.dataset.i, 10);
    b.addEventListener("mouseenter", () => activate(i));
    b.addEventListener("focus", () => activate(i));
    b.addEventListener("click", () => activate(i));
  });
  el.addEventListener("mouseleave", () => {
    el.classList.remove("hovering");
    setActive(0, true);
  });
  el.addEventListener("focusout", e => {
    if (!el.contains(e.relatedTarget)) {
      el.classList.remove("hovering");
      setActive(0, false);
    }
  });

  setActive(0, false);
  whenVisible(el, () => { el.classList.add("in"); }, 0.18);
}

/* ============ 05 最矛盾的三组回答：拖动滑块对比 ============ */
function initCompare() {
  const views = $$(".cmp-view");
  if (!views.length) return;
  views.forEach(view => {
    const hint = $(".cmp-hint", view);
    let split = 52;
    let dragging = false, moved = false;

    function apply(v) {
      split = Math.max(12, Math.min(88, v));
      view.style.setProperty("--split", split.toFixed(2) + "%");
      view.setAttribute("aria-valuenow", String(Math.round(split)));
    }
    function fromX(x) {
      const r = view.getBoundingClientRect();
      return r.width ? ((x - r.left) / r.width) * 100 : 52;
    }
    function hideHint() {
      if (hint) hint.classList.add("gone");
    }

    view.addEventListener("pointerdown", e => {
      if (e.button != null && e.button !== 0) return;
      dragging = true;
      moved = false;
      view.classList.add("dragging");
      try { view.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      hideHint();
      apply(fromX(e.clientX));
      e.preventDefault();
    });
    view.addEventListener("pointermove", e => {
      if (!dragging) return;
      moved = true;
      apply(fromX(e.clientX));
    });
    function endDrag() {
      if (!dragging) return;
      dragging = false;
      view.classList.remove("dragging");
    }
    view.addEventListener("pointerup", endDrag);
    view.addEventListener("pointercancel", endDrag);

    view.addEventListener("keydown", e => {
      let next = null;
      if (e.key === "ArrowLeft" || e.key === "ArrowDown") next = split - 4;
      else if (e.key === "ArrowRight" || e.key === "ArrowUp") next = split + 4;
      else if (e.key === "Home") next = 12;
      else if (e.key === "End") next = 88;
      if (next == null) return;
      e.preventDefault();
      hideHint();
      apply(next);
    });

    apply(split);
  });
}

/* ============ 06 今晚的榨菜处方 ============ */
let rxIndex = null;
function renderRx(moodIdx) {
  const mood = DATA.moods[moodIdx];
  const v = DATA.topVideos[mood.videoIdx];
  const q = DATA.quotes[mood.quoteIdx];
  const box = $("#rxResult");
  box.innerHTML = `
    <div class="rx-video">
      <div class="rx-kicker">为你端上的视频 · 来自 575 个样本视频</div>
      <div class="rx-title">${esc(v.title)}</div>
      <div class="rx-metrics">
        <div class="rx-metric"><b>${fmtBig(v.play)}</b><span>播放</span></div>
        <div class="rx-metric"><b>${fmtBig(v.like)}</b><span>点赞</span></div>
        <div class="rx-metric"><b>${fmtDur(v.durMin)}</b><span>时长</span></div>
        <div class="rx-metric"><b style="font-family:var(--sans);font-size:14px">${esc(v.k)}</b><span>关键词</span></div>
      </div>
    </div>
    <div class="rx-quote">
      <div class="rq-label">评论区有人说 · 来自另一条真实评论</div>
      <p class="rq-text">${esc(q.text)}</p>
      <div class="rq-by">— ${esc(q.nickname)}，${esc(q.video)}（${esc(q.time)}）</div>
    </div>
    <button class="rx-again" type="button" id="rxAgain">换一份别的 ↻</button>`;
  box.classList.remove("show");
  void box.offsetWidth;
  box.classList.add("show");
  $$("#rxMoods .rx-mood").forEach((b, i) => b.classList.toggle("active", i === moodIdx));
  $("#rxAgain").addEventListener("click", () => {
    rxIndex = (rxIndex + 1) % DATA.moods.length;
    renderRx(rxIndex);
  });
}
function initRx() {
  const moods = $("#rxMoods");
  if (!moods) return;
  moods.innerHTML = DATA.moods.map((m, i) =>
    `<button class="rx-mood" type="button" data-i="${i}">${esc(m.label)}</button>`
  ).join("");
  moods.addEventListener("click", e => {
    const btn = e.target.closest(".rx-mood");
    if (!btn) return;
    rxIndex = parseInt(btn.dataset.i, 10);
    renderRx(rxIndex);
  });
}

/* ============ 00 定义：四种说法 & 一罐榨菜的配方 ============ */
const DEF_VIEWS = [
  {
    kicker: "从字面上拆",
    quote: "白粥寡淡，配一包榨菜才吃得下。电子榨菜，就是给一顿饭配的那段视频：<em>不负责营养，只负责下饭</em>。",
    type: "eq",
    map: [
      ["开胃", "先让人吃得下饭"],
      ["耐放", "老剧隔几年翻出来照样看"],
      ["百搭", "配饭、配面、配夜宵都不挑"]
    ],
    extra: "所以它从来不是正餐，是正餐旁边的那一小碟。"
  },
  {
    kicker: "在 575 个样本视频的标签里",
    quote: "被贴上「电子榨菜」的只有 <b class=\"mk\">22 次</b>。平台更习惯叫它「搞笑」「生活记录」「美食」，「下饭」和「治愈」各 28 次。",
    type: "bars",
    bars: [
      { label: "搞笑", n: 105, value: "105 次", color: "#5F6F46" },
      { label: "生活记录", n: 93, value: "93 次", color: "#5F6F46" },
      { label: "美食", n: 47, value: "47 次", color: "#5F6F46" },
      { label: "影视剪辑", n: 42, value: "42 次", color: "#8A816B" },
      { label: "Vlog", n: 39, value: "39 次", color: "#8A816B" },
      { label: "下饭", n: 28, value: "28 次", color: "#D9A036" },
      { label: "治愈", n: 28, value: "28 次", color: "#D9A036" },
      { label: "电子榨菜", n: 22, value: "22 次", color: "#D1462B", hi: true }
    ],
    extra: "同一个东西，平台按题材归档，不按吃法归档。"
  },
  {
    kicker: "在 1,618 条评论里",
    quote: "「电子榨菜」出现 <b class=\"mk\">0 次</b>。他们聊剧情、聊搞笑，也聊考研、失眠，和「有人陪着」。",
    type: "bars",
    bars: [
      { label: "影视 / 游戏剧情讨论", n: 249, value: "249 条", color: "#3F6B78" },
      { label: "搞笑 / 快乐", n: 206, value: "206 条", color: "#C2552F" },
      { label: "夸赞 / 感谢 UP 主", n: 206, value: "206 条", color: "#C2552F" },
      { label: "治愈 / 放松", n: 86, value: "86 条", color: "#C2552F" },
      { label: "学习", n: 63, value: "63 条", color: "#5F6F46" },
      { label: "失眠 / 睡眠", n: 39, value: "39 条", color: "#5F6F46" },
      { label: "陪伴", n: 32, value: "32 条", color: "#5F6F46" },
      { label: "「电子榨菜」这个词", n: 0, value: "0 条", color: "#D1462B", hi: true }
    ],
    extra: "「陪伴」32 条、「治愈 / 放松」86 条——没人提「电子榨菜」，但有没有被陪到，他们心里清楚。"
  },
  {
    kicker: "在 212 份问卷里",
    quote: "为什么看？得票最高的两个答案，一个跟人有关，一个跟时间有关，各占 <b class=\"mk\">34.91%</b>。",
    type: "bars",
    bars: [
      { label: "不想一个人吃饭，希望有内容陪伴", pct: 34.91, color: "#D1462B", hi: true },
      { label: "打发吃饭或休息时的空闲时间", pct: 34.91, color: "#5F6F46" },
      { label: "缓解无聊，让吃饭过程更有趣", pct: 30.19, color: "#5F6F46" },
      { label: "放松心情，缓解学习或生活压力", pct: 26.42, color: "#5F6F46" }
    ],
    extra: "换一题问「它带来了什么」：<b>38.68%</b> 选了「让吃饭过程更加轻松、愉快」。"
  }
];

const TRAIT_ICONS = {
  bowl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.4 12.4h17.2c-.5 4.7-3.7 7.2-8.6 7.2s-8.1-2.5-8.6-7.2Z"/><path d="M7 12.4c.4-2.3 2.2-3.5 5-3.5s4.6 1.2 5 3.5"/><path d="M17.6 2.4L13.4 11.4M20 3.4L15.4 11.7"/></svg>',
  people: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8.4" cy="8.2" r="2.7"/><path d="M3 18.6c0-2.9 2.3-4.8 5.4-4.8s5.4 1.9 5.4 4.8"/><circle cx="16.6" cy="9.4" r="2.2"/><path d="M15.2 14.2c3-.4 5.6 1.3 5.9 4.2"/></svg>',
  ff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.8l7.4 6.2L4 18.2Z"/><path d="M12.6 5.8L20 12l-7.4 6.2Z"/></svg>',
  glass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.8 3.4h10.4M6.8 20.6h10.4"/><path d="M8.2 3.4c0 4.4 3.8 5.8 3.8 8.6 0-2.8 3.8-4.2 3.8-8.6"/><path d="M8.2 20.6c0-4.4 3.8-5.8 3.8-8.6 0 2.8 3.8 4.2 3.8 8.6"/><path d="M10.4 18.2h3.2"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.4 4.6h11.2a2.2 2.2 0 0 1 2.2 2.2v6.6a2.2 2.2 0 0 1-2.2 2.2h-5.2l-4 3.2v-3.2H6.4a2.2 2.2 0 0 1-2.2-2.2V6.8a2.2 2.2 0 0 1 2.2-2.2Z"/><path d="M12 13.3s-2.7-1.6-2.7-3.4c0-.9.7-1.5 1.6-1.5.5 0 .9.2 1.1.6.2-.4.6-.6 1.1-.6.9 0 1.6.6 1.6 1.5 0 1.8-2.7 3.4-2.7 3.4Z"/></svg>'
};

const TRAITS = [
  {
    name: "下饭", cat: "佐餐", icon: "bowl", gist: "先让嘴有事做，饭才吃得下去。",
    ev: [
      { b: "38.68", u: "%", s: "说它「让吃饭过程更加轻松、愉快」" },
      { b: "59.2", u: "%", s: "的播放来自 15–60 分钟的中长视频" }
    ]
  },
  {
    name: "陪伴", cat: "独处", icon: "people", gist: "一个人吃饭时，屏幕里得有人说话。",
    ev: [
      { b: "34.91", u: "%", s: "因为「不想一个人吃饭，希望有内容陪伴」而看" },
      { b: "23.11", u: "%", s: "把场景选在「独自吃饭时」" }
    ]
  },
  {
    name: "速效", cat: "解压", icon: "ff", gist: "不用铺垫，几秒钟就能笑出来。",
    ev: [
      { b: "105", u: "次", s: "标签「搞笑」出现最多，是视频的流量底色" },
      { b: "9.43", u: "%", s: "看完后感到「负面情绪」的，只有这么多" }
    ]
  },
  {
    name: "耐放", cat: "保质", icon: "glass", gist: "老剧老综艺，隔几年翻出来照样下饭。",
    ev: [
      { b: "10", u: "%", s: "的评论迟到 10 个月以上" },
      { b: "6.7", u: "年", s: "最久的一条评论，隔了这么久才被写下" }
    ]
  },
  {
    name: "共情", cat: "找同类", icon: "heart", gist: "看点不全在视频里，也在评论区。",
    ev: [
      { b: "82.08", u: "%", s: "被「与自己有相同感受的评论」吸引" },
      { b: "90.09", u: "%", s: "会主动浏览评论区" }
    ]
  }
];

function initDefine() {
  const tabs = $("#defTabs");
  const stage = $("#defStage");
  if (tabs && stage) {
    let idx = 0, timer = 0;
    const paint = i => {
      const v = DEF_VIEWS[i];
      let html = `<p class="def-kicker">${v.kicker}</p><p class="def-quote">${v.quote}</p>`;
      if (v.type === "eq") {
        html += `<div class="def-eq" role="img" aria-label="榨菜配白粥，等于视频配一顿饭">
          <div class="eq-pair"><span class="eq-tile t-pickle">榨菜</span><span class="eq-op">:</span><span class="eq-tile t-rice">白粥</span></div>
          <span class="eq-eq">＝</span>
          <div class="eq-pair"><span class="eq-tile t-video">视频</span><span class="eq-op">:</span><span class="eq-tile t-meal">一顿饭</span></div>
        </div>` + `<p class="def-maphead">榨菜的三样好处，也被原样搬进了电子榨菜：</p><div class="def-map">` + v.map.map(m => `<div class="dm-row"><span class="dm-a">${m[0]}</span><i>→</i><span class="dm-b">${m[1]}</span></div>`).join("") + `</div>`;
      } else {
        html += `<div class="hbars def-bars" id="defBars"></div>`;
      }
      html += `<p class="def-extra">${v.extra}</p>`;
      stage.innerHTML = html;
      if (v.type === "bars") renderBars($("#defBars"), v.bars, { threshold: 0 });
      stage.classList.remove("switching");
    };
    const show = (i, animate) => {
      idx = i;
      $$(".def-tab", tabs).forEach(b => {
        const on = parseInt(b.dataset.def, 10) === i;
        b.classList.toggle("active", on);
        b.setAttribute("aria-selected", on ? "true" : "false");
      });
      clearTimeout(timer);
      if (animate) {
        stage.classList.add("switching");
        timer = setTimeout(() => paint(i), 190);
      } else {
        paint(i);
      }
    };
    tabs.addEventListener("click", e => {
      const btn = e.target.closest(".def-tab");
      if (!btn) return;
      const i = parseInt(btn.dataset.def, 10);
      if (i !== idx) show(i, true);
    });
    show(0, false);
  }

  const ftabs = $("#formulaTabs");
  if (ftabs) {
    ftabs.innerHTML = TRAITS.map((t, i) =>
      `<button class="ftab${i === 0 ? " active" : ""}" type="button" role="tab" aria-selected="${i === 0}" data-trait="${i}">${TRAIT_ICONS[t.icon]}<span>${t.name}</span></button>`
    ).join("");
    const jar = $("#jar"), info = $("#formulaInfo"), word = $("#jlWord"), no = $("#jlNo"), sub = $("#jlSub");
    const cur = $("#fIdx"), name = $("#fName"), cat = $("#fCat"), gist = $("#fGist"), evid = $("#fEvid");
    const pick = (i, animate) => {
      const t = TRAITS[i];
      const n = String(i + 1).padStart(2, "0");
      no.textContent = `${n} / 05`;
      word.textContent = t.name;
      sub.textContent = t.cat;
      cur.textContent = n;
      name.textContent = t.name;
      cat.textContent = t.cat;
      gist.textContent = t.gist;
      evid.innerHTML = t.ev.map(e => `<div class="f-ev"><b>${e.b}<small>${e.u}</small></b><span>${esc(e.s)}</span></div>`).join("");
      $$(".ftab", ftabs).forEach((b, k) => {
        const on = k === i;
        b.classList.toggle("active", on);
        b.setAttribute("aria-selected", on ? "true" : "false");
      });
      if (animate) {
        jar.classList.remove("shake");
        word.classList.remove("pop");
        info.classList.remove("swap");
        void jar.offsetWidth;
        jar.classList.add("shake");
        word.classList.add("pop");
        info.classList.add("swap");
      }
    };
    ftabs.addEventListener("click", e => {
      const btn = e.target.closest(".ftab");
      if (!btn || btn.classList.contains("active")) return;
      pick(parseInt(btn.dataset.trait, 10), true);
    });
    pick(0, false);
  }
}

/* ============ 启动 ============ */
document.addEventListener("DOMContentLoaded", () => {
  initReveal();
  initDanmaku();
  initScrollUI();
  initCounters();
  initDefine();
  initWaffle();
  renderBars($("#platformBars"), DATA.q3.map((d, i) => ({ label: d.label, pct: d.pct, hi: i === 0 })), { countUp: true, stagger: true, threshold: 0.12 });
  renderBars($("#momentBars"), DATA.q2.map((d, i) => ({ label: d.label, pct: d.pct, hi: i === 0 })), { countUp: true, stagger: true, threshold: 0.12 });
  initKeywordExplorer();
  initDurChart();
  initTags();
  initTopVideos();
  initClock();
  initWeekday();
  initDelay();
  initThemes();
  initWordCloud();
  initEmoji();
  initQ10();
  initQuotes();
  initQuiz();
  initEmotion();
  initCompare();
  initRx();
});
