"use strict";
const art = (n) => window.artwork?.[n] || "art/" + n + ".png";
const $ = (id) => document.getElementById(id);
const game = $("game"),
  shop = $("shop"),
  room = $("room"),
  closet = $("closet"),
  pop = $("pop"),
  content = $("content"),
  rack = $("rack"),
  model = $("model"),
  mirror = $("mirror");
const tall = matchMedia("(orientation:portrait)"),
  reduced = matchMedia("(prefers-reduced-motion:reduce)");
// 存档键名已去掉 example；读取时兼容旧键，老访客的搭配和唱片不会丢。
const store = (k, v) => {
  try {
    localStorage.setItem("peach.v1." + k, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
};
function read(k, init) {
  try {
    const raw =
      localStorage.getItem("peach.v1." + k) ?? localStorage.getItem("peach.example.v1." + k);
    return JSON.parse(raw) ?? init;
  } catch {
    return init;
  }
}
let sound = read("sound", true),
  look = read("look", [0, 0, 0, 0]),
  noticeTimer,
  audio,
  transition = false,
  mode = "shop",
  activePanel = "",
  beforeMini = "shop";

if (!valid(look)) look = [0, 0, 0, 0];
function notice(t) {
  $("note").textContent = t;
  $("note").hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => ($("note").hidden = true), 1600);
}
function fx(bell = false) {
  if (!sound) return;
  try {
    audio ??= new AudioContext();
    audio.resume().catch(() => {});
    for (const [freq, delay] of bell
      ? [
          [988, 0],
          [784, 0.23],
        ]
      : [[1220, 0]]) {
      const osc = audio.createOscillator(),
        a = audio.createGain(),
        t = audio.currentTime + delay;
      osc.frequency.value = freq;
      a.gain.setValueAtTime(0, t);
      a.gain.linearRampToValueAtTime(bell ? 0.062 : 0.022, t + 0.006);
      a.gain.exponentialRampToValueAtTime(0.0001, t + (bell ? 0.84 : 0.078));
      osc.connect(a).connect(audio.destination);
      osc.start(t);
      osc.stop(t + 1);
    }
  } catch {}
}
const snds = [];
function markSound() {
  snds.forEach((b) => {
    b.classList.toggle("muted", !sound);
    b.setAttribute("aria-pressed", sound);
    b.title = sound ? "Mute effects" : "Enable effects";
  });
}
function toggleSound() {
  sound = !sound;
  store("sound", sound);
  markSound();
  fx();
}
// 横、竖屏场景分别标注热区。换算成百分比后随容器缩放。
function spot(host, id, label, rect, tRect, fn, glow = false) {
  let el = document.createElement("button");
  el.id = id;
  el.className = "hit" + (glow ? " sparkle" : "");
  el.title = label;
  el.setAttribute("aria-label", label);
  for (let [box, w, h, vars] of [
    [rect, 1672, 941, "xywh"],
    [tRect, 941, 1672, "abcd"],
  ]) {
    box.forEach((v, i) => el.style.setProperty("--" + vars[i], (100 * v) / (i % 2 ? h : w) + "%"));
  }
  el.onclick = () => {
    if (!transition) fn();
  };
  host.append(el);
  return el;
}
function change(to) {
  mode = to;
  model.hidden = to === "closet";
  shop.hidden = to !== "shop";
  room.hidden = !["room", "closet"].includes(to);
  room.inert = to !== "room";
  closet.hidden = to !== "closet";
  $("mini").hidden = to !== "mini";
  $("note").hidden = true;
}
function enter(closetToo = false) {
  if (transition) return;
  if (mode !== "shop") {
    change(closetToo ? "closet" : "room");
    return;
  }
  transition = true;
  fx(true);
  room.hidden = false;
  room.inert = true;
  shop.classList.add("opening");
  setTimeout(
    () => {
      change(closetToo ? "closet" : "room");
      shop.classList.remove("opening");
      transition = false;
    },
    reduced.matches ? 20 : 780,
  );
}
function leave() {
  fx();
  change(mode === "closet" ? "room" : "shop");
}
function mini(reset = false) {
  beforeMini = reset ? "shop" : mode;
  change("mini");
}
$("restore").onclick = () => change(beforeMini);
function expand() {
  if (document.fullscreenElement) document.exitFullscreen();
  else if (document.documentElement.requestFullscreen)
    document.documentElement.requestFullscreen().catch(help);
  else help();
}
const names = [
  ["Peach Waves", "Ice Bob", "Sunset Bun", "Lilac Tails"],
  ["Peach Racer", "Ice Knit", "Midnight Rider", "Lilac Butterfly"],
  ["Star Flares", "Indigo Pleats", "Berry Plaid", "Sky Cargo"],
  ["Peach Steps", "Blue Crush", "Black Patent", "Violet Cloud"],
];
const pieces = ["hair", "top", "bottom", "shoes"].map((type) =>
  [0, 1, 2, 3].map((i) => {
    let img = new Image();
    img.src = art(type + i);
    return img;
  }),
);

function render(c, v) {
  // 根据下装版型决定鞋履的遮挡顺序。镜子、预览和导出共享这段逻辑。
  const t = c.getContext("2d");
  t.clearRect(0, 0, c.width, c.height);
  for (let k of [0, 3].includes(v[2]) ? [0, 3, 2, 1] : [0, 2, 3, 1])
    t.drawImage(pieces[k][v[k]], 0, 0, c.width, c.height);
}
let ready = false;
function draw() {
  if (!ready) return;
  [mirror, model.querySelector("canvas")].forEach((c) => render(c, look));
  $("serial").textContent = "LOOK " + String(code(look) + 1).padStart(3, "0");
  rack
    .querySelectorAll("button")
    .forEach((b, i) => b.setAttribute("aria-pressed", look[i >> 2] == i % 4));
  store("look", look);
}
function wear(k, i) {
  look[k] = i;
  draw();
  fx();
  if (!reduced.matches)
    mirror.animate([{ filter: "brightness(1.25)" }, { filter: "brightness(1)" }], { duration: 220 });
}
function changeLook(n) {
  look = decodeLook(n);
  draw();
  fx();
}
function enableDrag(el, k, i) {
  let start,
    ghost,
    suppress = false;
  el.onclick = () => {
    if (!suppress) wear(k, i);
  };
  el.onpointerdown = (e) => {
    if (e.button || !e.isPrimary) return;
    start = [e.clientX, e.clientY];
    suppress = false;
    el.setPointerCapture(e.pointerId);
  };
  el.onpointermove = (e) => {
    if (!start) return;
    if (!ghost && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 8) {
      suppress = true;
      ghost = document.createElement("canvas");
      ghost.id = "drag";
      const from = el.firstChild;
      ghost.width = from.width;
      ghost.height = from.height;
      ghost.getContext("2d").drawImage(from, 0, 0);
      document.body.append(ghost);
    }
    if (ghost) {
      ghost.style.left = e.clientX + "px";
      ghost.style.top = e.clientY + "px";
    }
  };
  el.onpointerup = (e) => {
    if (ghost) {
      let b = $("fitting").getBoundingClientRect();
      if (
        e.clientX > b.left - 25 &&
        e.clientX < b.right + 25 &&
        e.clientY > b.top - 12 &&
        e.clientY < b.bottom + 20
      )
        wear(k, i);
    }
    clean();
  };
  function clean() {
    ghost?.remove();
    ghost = null;
    start = null;
    setTimeout(() => (suppress = false), 10);
  }
  el.onpointercancel = clean;
  el.onlostpointercapture = () => {
    if (start) clean();
  };
}
// 单张图层加载失败时重试一次；仍失败就用透明占位图，衣柜照常打开。
async function ensurePiece(k, i) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await pieces[k][i].decode();
      return;
    } catch {
      if (attempt === 0) {
        const retry = new Image();
        const src = pieces[k][i].src;
        retry.src = src.startsWith("data:")
          ? src
          : src + (src.includes("?") ? "&" : "?") + "retry=1";
        pieces[k][i] = retry;
      }
    }
  }
  const blank = document.createElement("canvas");
  blank.width = 360;
  blank.height = 932;
  const placeholder = new Image();
  placeholder.src = blank.toDataURL();
  pieces[k][i] = placeholder;
  await placeholder.decode().catch(() => {});
}
let loaded = Promise.all(pieces.flatMap((row, k) => row.map((_, i) => ensurePiece(k, i))))
  .then(() => {
    ["Hair", "Tops", "Bottoms", "Shoes"].forEach((name, k) => {
      const group = document.createElement("div");
      group.className = "group";
      group.innerHTML = "<strong>" + name + "</strong>";
      pieces[k].forEach((im, i) => {
        const b = document.createElement("button");
        b.className = "piece";
        b.setAttribute("aria-label", names[k][i]);
        b.title = names[k][i];
        let c = document.createElement("canvas");
        let [x, y, w, h] = [
          [12, 0, 336, 300],
          [38, 160, 284, 297],
          [45, 345, 270, 530],
          [50, 788, 260, 144],
        ][k];
        c.width = w;
        c.height = h;
        c.getContext("2d").drawImage(im, x, y, w, h, 0, 0, w, h);
        b.append(c);
        enableDrag(b, k, i);
        group.append(b);
      });
      rack.append(group);
    });
    ready = true;
    draw();
  })
  .catch(() => notice("Please reload to load the wardrobe."));
function fit() {
  enter(true);
}
model.onclick = fit;
$("reset").onclick = () => changeLook(0);
$("shuffle").onclick = () => changeLook(code(look) + Math.floor(Math.random() * 255) + 1);
$("done").onclick = $("shut").onclick = leave;
function savePhoto() {
  if (!ready) return;
  const c = document.createElement("canvas");
  c.width = 720;
  c.height = 1864;
  render(c, look);
  const url = c.toDataURL("image/png");
  show(
    "My Look",
    '<img class="savePic" alt="My outfit" src="' +
      url +
      '"><p><a href="' +
      url +
      '" download="Peach-' +
      (code(look) + 1) +
      '.png">Download PNG</a></p><small>On mobile, touch and hold the image to save it.</small>',
    "photo",
  );
}
$("save").onclick = savePhoto;
function favorite() {
  if (!ready) return;
  const v = read("favorite", null);
  show(
    "Favorite look",
    '<div id="favView"></div><button id="keep">Save current look</button> ' +
      (valid(v) ? '<button id="loadFav" class="hot">Wear favorite</button>' : ""),
    "favorite",
  );
  if (valid(v)) {
    let c = document.createElement("canvas");
    c.width = 360;
    c.height = 932;
    c.style = "height:39dvh;margin:0 auto 12px";
    render(c, v);
    $("favView").append(c);
  } else $("favView").innerHTML = "<p>Keep an outfit on this device to try again later.</p>";
  $("keep").onclick = () => {
    let ok = store("favorite", look);
    pop.close();
    notice(ok ? "Look saved" : "Storage unavailable");
  };
  if (valid(v))
    $("loadFav").onclick = () => {
      look = v;
      draw();
      pop.close();
      enter();
    };
}
function show(title, html, kind = "") {
  const chinese = ["profile", "gallery", "full"].includes(kind);
  pop.lang = chinese ? "zh-CN" : "en";
  $("dismiss").setAttribute("aria-label", chinese ? "关闭" : "Close");
  stopMovie();
  activePanel = kind;
  pop.classList.toggle("large", kind === "full");
  $("caption").textContent = "♥ " + title;
  content.innerHTML = html;
  if (!pop.open) pop.showModal();
  pop.scrollTop = 0;
}
$("dismiss").onclick = () => pop.close();
pop.onclick = (e) => {
  if (e.target === pop) pop.close();
};
pop.onclose = () => {
  stopMovie();
  activePanel = "";
  content.replaceChildren();
};
const jpg = (key) => window.portfolioFiles?.[key] || "works/" + key + ".jpg";
const movieSource = (key) => {
  if (!window.movieFiles) return "works/" + key + ".mp4";
  const bytes = Uint8Array.from(atob(window.movieFiles[key]), (c) => c.charCodeAt(0));
  return URL.createObjectURL(new Blob([bytes], { type: "video/mp4" }));
};
function stopMovie() {
  const el = $("movie");
  if (!el) return;
  el.pause();
  const url = el.src;
  el.removeAttribute("src");
  el.load();
  if (url.startsWith("blob:")) URL.revokeObjectURL(url);
  el.remove();
}
function playMovie(key, title, poster) {
  if (window.demoMode) {
    $("playFilm").textContent = "请到线上小店观看";
    if (!$("fullSite")) {
      const link = document.createElement("a");
      link.href = "https://peach-boutique.netlify.app/";
      link.id = "fullSite";
      link.target = "_blank";
      link.rel = "noopener";
      link.textContent = "前往完整作品集 ↗";
      $("playFilm").after(link);
    }
    return;
  }
  const btn = $("playFilm");
  let el = $("movie");
  if (!el) {
    el = document.createElement("video");
    el.id = "movie";
    el.controls = true;
    el.playsInline = true;
    el.setAttribute("aria-label", title);
    el.poster = jpg(poster);
    el.src = movieSource(key);
    $("featured").hidden = true;
    $("stage").append(el);
    el.onplay = () => (btn.textContent = "暂停");
    el.onpause = () => (btn.textContent = el.ended ? "重播" : "播放视频");
    el.onended = () => (btn.textContent = "重播");
    el.onerror = () => {
      if (el.isConnected) btn.textContent = "重新播放";
    };
  } else if (el.error) {
    stopMovie();
    return playMovie(key, title, poster);
  }
  if (el.paused)
    el.play().catch(() => {
      if (el.isConnected) btn.textContent = "播放视频";
    });
  else el.pause();
}

function about() {
  show(
    "关于我",
    `<div class="bio">
 <h2>Peach Boutique</h2><p>欢迎来到我的像素小店。打开相机就能看作品，点击衣架可以试穿。喜欢的搭配可以保存成 PNG。</p>
 <p><a href="https://peach-boutique.netlify.app/" target="_blank" rel="noopener">去线上小店看完整作品</a></p>
 <div class="nav"><button class="hot" id="visit">看我的作品</button><button id="listens">打开唱片架</button></div>
 </div>`,
    "profile",
  );
  $("visit").onclick = () => gallery();
  $("listens").onclick = () => music();
}
function help() {
  show(
    "How to play",
    '<p>Ring the golden bell to step inside. Open the clothes rack, then tap a piece or drag it onto the doll. Your look stays on this device.</p><p>The camera opens the portfolio. The cassette opens Peach FM. Sound controls the doorbell and button effects. The computer opens my profile.</p><button id="openFav">Favorite look</button> <button id="musicHelp">Peach FM</button>',
  );
  $("openFav").onclick = favorite;
  $("musicHelp").onclick = () => music();
}
let swStart;
function swipe(el, step) {
  el.onpointerdown = (e) => (swStart = [e.clientX, e.clientY]);
  el.onpointerup = (e) => {
    if (swStart) {
      let dx = e.clientX - swStart[0];
      if (Math.abs(dx) > 32 && Math.abs(dx) > Math.abs(e.clientY - swStart[1])) {
        step(dx < 0 ? 1 : -1);
        const stop = (w) => {
          w.stopPropagation();
          w.preventDefault();
        };
        el.addEventListener("click", stop, { capture: true, once: true });
        setTimeout(() => el.removeEventListener("click", stop, true), 300);
      }
      swStart = null;
    }
  };
}
const library = [
  {
    label: "拼贴海报",
    tool: "Photoshop · 海报与杂志封面",
    credit: "个人非商业练习，人物素材来自公开图源。",
    items: [
      [
        "w1",
        "薄荷光圈",
        "把人像放进圆形画框，用浅绿字母和银灰色碎片叠出层次。人物两侧留白，让画面像一张光盘。",
      ],
      ["w2", "黑白印刷室", "用半调网点处理人像，再贴上小照片、手写箭头和剪报字，做出复印杂志的颗粒感。"],
      [
        "w3",
        "夜幕双刊",
        "两张暗色封面并排摆放。左边用人像聚焦视线，右边让建筑藏进阴影里，用同一组哥特字体把它们连起来。",
      ],
      [
        "w4",
        "象牙白羽翼",
        "用暖色旧纸打底，在人像两侧叠上羽翼。底部的白玫瑰遮住肩线，像一幅被花束围住的肖像。",
      ],
      [
        "w5",
        "旧相框里的花",
        "延续上一张的花束和羽翼，加入两幅带雕花边框的小像，让画面从一张特写变成一组收藏照。",
      ],
      [
        "w6",
        "薄荷色日记",
        "这次换成横版。右侧放大人像，左侧错落叠放几张快照，用雾绿色和手写花体字串起画面。",
      ],
      [
        "w7",
        "撕开一束黄",
        "黑白封面被横向撕开，露出亮黄色背景和一双眼睛。纸边的白色毛刺保留了手工拼贴的质感。",
      ],
      [
        "w8",
        "花间来信",
        "用粉色花丛衬托浅色头发，在刊头和侧栏之间穿插几张拍立得，试着把私人相册排成杂志封面。",
      ],
      ["w9", "樱桃格纹", "把三张人物剪影排成一条红色照片带，叠在粉色格纹上，做出千禧年大头贴的感觉。"],
    ],
  },
  {
    label: "短视频",
    tool: "剪映专业版 · After Effects",
    credit: "个人非商业练习，音乐与画面来自公开平台。",
    items: [
      [
        "poster1",
        "赛车夜景",
        "车灯划过暗处时加快节奏，再用叠化衔接镜头，让赛车的速度变化跟着音乐重音走。",
        "mv1",
        "8.8 秒 · 3:4",
      ],
      [
        "poster2",
        "舞台直拍",
        "从现场演出里挑出表情和动作最鲜明的片段，用音乐重音安排切点，把高光集中在十几秒里。",
        "mv2",
        "12.8 秒 · 3:4",
      ],
      [
        "poster3",
        "舞蹈卡点",
        "把动作转折和节拍对齐，在竖屏里保留舞者的身体线条，让前后两个动作接得自然。",
        "mv3",
        "14 秒 · 3:4",
      ],
    ],
  },
  {
    label: "信息流口播",
    tool: "文案改写 · 口播剪辑",
    credit: "非商业投放，产品画面来自公开渠道。",
    items: [
      [
        "feedposter",
        "磁吸手机支架",
        "前 3 秒用第一人称分享引入，再依次展示支架的体积、角度、吸力和挂钩用法。字幕跟着口播逐句出现，最后回到出门不想带大支架的烦恼。",
        "feed1",
        "26.6 秒 · 9:16",
      ],
    ],
  },
];
let category = 0,
  idx = 0;
// 独立保存各分类上次打开的作品位置。
const positions = [0, 0, 0];
function gallery(n = idx, large = false) {
  const set = library[category],
    items = set.items,
    len = items.length;
  idx = (n + len) % len;
  positions[category] = idx;
  const [imageKey, title, copy, video, duration] = items[idx];
  const count = String(idx + 1).padStart(2, "0") + " / " + String(len).padStart(2, "0");
  const watch = video ? '<button id="playFilm" class="hot">播放视频</button>' : "";
  if (large && !video) {
    show(
      title,
      `<div id="widePhoto"><img draggable="false" src="${jpg(imageKey)}" alt="${title}"></div><div class="nav"><button id="returnAlbum">返回作品集</button>${len > 1 ? ' <button id="prev">上一张</button><strong>' + count + '</strong><button id="next">下一张</button>' : ""}${watch}</div>`,
      "full",
    );
    $("returnAlbum").onclick = () => gallery();
    if (len > 1) {
      $("prev").onclick = () => gallery(idx - 1, true);
      $("next").onclick = () => gallery(idx + 1, true);
      swipe($("widePhoto"), (d) => gallery(idx + d, true));
    }
    return;
  }
  const tabs = library
    .map(
      (group, j) => `<button aria-pressed="${category === j}" data-group="${j}">${group.label}</button>`,
    )
    .join("");
  const thumbs = items
    .map(
      ([key, name], j) =>
        `<button data-pick="${j}" aria-label="${name}" aria-pressed="${j === idx}"><img alt="" src="${jpg(key)}"></button>`,
    )
    .join("");
  show(
    "作品集",
    `<div id="collection">
 <div id="groups">${tabs}</div>
 <div class="spread">
 <div class="film"><div id="stage">${
   len > 1
     ? [-1, 1]
         .map((d) => {
           const [key, name] = items[(idx + d + len) % len];
           return `<button class="wing" data-step="${d}" aria-label="查看${name}"><img draggable="false" src="${jpg(key)}" alt=""></button>`;
         })
         .join("")
     : ""
 }<button id="featured" class="${video ? "screen" : ""}" aria-label="${video ? "播放" : "放大"} ${title}"><img draggable="false" alt="${title}" src="${jpg(imageKey)}"></button></div>
 ${len > 1 ? '<div class="strip">' + thumbs + "</div>" : ""}</div>
 <div class="story"><div class="method">${set.tool}</div><h2>${title}</h2>
 ${duration ? '<strong class="length">' + duration + "</strong>" : ""}
 <p>${copy}</p>
 <div class="nav">${watch || '<button class="hot" id="enlarge">查看大图</button>'}</div>
 ${len > 1 ? '<div class="nav stepper"><button id="prev">上一' + (video ? "条" : "张") + "</button><strong>" + count + '</strong><button id="next">下一' + (video ? "条" : "张") + "</button></div>" : ""}</div>
 </div>
 <div class="byline"><small>${set.credit}</small><button id="bioBtn">关于我</button></div></div>`,
    "gallery",
  );
  $("bioBtn").onclick = about;
  if (video) $("featured").onclick = $("playFilm").onclick = () => playMovie(video, title, imageKey);
  else $("featured").onclick = $("enlarge").onclick = () => gallery(idx, true);
  content.querySelectorAll("[data-group]").forEach(
    (b) =>
      (b.onclick = () => {
        category = +b.dataset.group;
        gallery(positions[category]);
      }),
  );
  if (len > 1) {
    content.querySelectorAll("[data-pick]").forEach((b) => (b.onclick = () => gallery(+b.dataset.pick)));
    content
      .querySelectorAll("[data-step]")
      .forEach((b) => (b.onclick = () => gallery(idx + Number(b.dataset.step))));
    $("prev").onclick = () => gallery(idx - 1);
    $("next").onclick = () => gallery(idx + 1);
    if (!video) swipe($("stage"), (d) => gallery(idx + d));
  }
}

let track = 0;
const picks = [
  {
    title: "Slow It Down",
    artist: "필릭스 (Felix)",
    link: "https://y.qq.com/n/ryqq_v2/songDetail/0041mAQC0mUgd4",
  },
  {
    title: "신선놀음 (DIVINE)",
    artist: "Stray Kids",
    link: "https://y.qq.com/n/ryqq_v2/songDetail/0020ll7916wXBz",
  },
  {
    title: "Deep end (Felix)",
    artist: "Stray Kids / 필릭스",
    link: "https://y.qq.com/n/ryqq_v2/songDetail/000BWPx51QPfYd",
  },
];
// The three picks have separate keys. Keep previously saved discs available.
const discKeys = ["fmSlow", "fmDivine", "fmDeep", "cd3", "cd4", "cd5", "cd6", "cd7", "cd8"];
for (let k = 0; k < 3; k++) if (read("cd" + k, null)) discKeys.push("cd" + k);
const slots = discKeys.map((key, i) => read(key, picks[i] || null) || null);
const padDisc = (n) => String(n).padStart(2, "0");
const cover = (i) =>
  /^data:image\/(png|jpeg|webp);base64,/.test(slots[i]?.cover)
    ? slots[i].cover
    : art("cover" + [6, 0, 5, 3, 4, 2, 1, 7, 8, 0, 1, 2][i]);
function music(n = track) {
  const total = slots.length,
    half = Math.floor(total / 2);
  track = (n + total) % total;
  if (activePanel !== "music" || !pop.open) {
    show(
      "Peach FM",
      '<div id="discs"></div><div class="player"><div class="nav"><button id="backCD" aria-label="Previous disc">◀</button><span id="count"></span><button id="nextCD" aria-label="Next disc">▶</button></div><h2 id="song"></h2><div id="artist"></div><a id="listen" target="_blank" rel="noopener noreferrer"></a> <button class="hot" id="edit"></button></div>',
      "music",
    );
    $("backCD").onclick = () => music(track - 1);
    $("nextCD").onclick = () => music(track + 1);
    $("edit").onclick = editDisc;
    const discs = $("discs");
    slots.forEach((_, i) => {
      const el = document.createElement("button");
      el.className = "cd";
      el.setAttribute("aria-label", "Disc " + (i + 1) + (slots[i] ? " · " + slots[i].title : ""));
      const im = new Image();
      im.draggable = false;
      im.alt = "";
      im.src = cover(i);
      el.append(im);
      el.onclick = () => (i === track ? (slots[i] ? $("listen").click() : editDisc()) : music(i));
      discs.append(el);
    });
    swipe(discs, (d) => music(track + d));
  }
  const item = slots[track],
    url = musicUrl(item?.link);
  Array.from($("discs").children).forEach((el, i) => {
    const d = ((i - track + total + half) % total) - half,
      a = Math.min(4, Math.abs(d));
    el.style.setProperty("--offset", Math.sign(d) * [0, 0.99, 1.55, 2.05, 2.6][a]);
    el.style.setProperty("--tilt", -Math.sign(d) * 47 + "deg");
    el.style.setProperty("--scale", 1 - a * 0.092);
    el.style.zIndex = 8 - a;
    el.dataset.depth = a;
    el.tabIndex = a > 2 ? -1 : 0;
    el.setAttribute("aria-pressed", String(d === 0));
  });
  $("count").textContent = "DISC " + padDisc(track + 1) + " / " + padDisc(total);
  $("song").textContent = item?.title || "Your mixtape";
  $("artist").textContent =
    item?.artist || (url ? new URL(url).hostname : "Choose a disc and add a music link.");
  $("edit").textContent = item ? "Edit disc" : "+ Add music";
  $("listen").hidden = !url;
  $("listen").href = url;
  $("listen").textContent =
    url &&
    ["y.qq.com", "c.y.qq.com", "i.y.qq.com", "u.y.qq.com", "qqmusic.qq.com"].includes(
      new URL(url).hostname,
    )
      ? "Open in QQ Music"
      : "Open in app";
}
function editDisc() {
  const i = track,
    old = slots[i];
  show(
    "Peach FM  ·  Disc " + padDisc(i + 1),
    `<form id="editor">
 <label>Song or album<input required maxlength="100" id="titleField" placeholder="Title"></label>
 <label>Artist<input maxlength="80" id="by"></label>
 <label>Music app share link<input required id="urlField" placeholder="Paste a share link" maxlength="2500"></label>
 <small>In QQ Music, tap Share, then Copy Link. Paste it here. Other music platforms are supported too.</small>
 <label>Custom cover (optional)<span id="choose">Choose image</span><input id="file" type="file" accept="image/jpeg,image/webp,image/png"></label>
 <small>Saved in this browser only. Links open in your music app or its website.</small>
 <div role="status" id="error"></div><div class="nav"><button type="button" id="cancel">Back</button>${old ? '<button type="button" id="clear">Clear</button>' : ""}<button class="hot">Save</button></div></form>`,
    "edit",
  );
  $("file").onchange = (e) => ($("choose").textContent = e.target.files[0]?.name || "Choose image");
  $("titleField").value = old?.title || "";
  $("by").value = old?.artist || "";
  $("urlField").value = old?.link || "";
  $("cancel").onclick = () => music();
  if (old)
    $("clear").onclick = () => {
      store(discKeys[i], false);
      slots[i] = null;
      music();
    };
  $("editor").onsubmit = async (e) => {
    e.preventDefault();
    const link = musicUrl($("urlField").value),
      title = $("titleField").value.trim(),
      artist = $("by").value.trim(),
      file = $("file").files[0],
      err = $("error");
    if (!link || !title) {
      err.textContent = "Please enter a title and a supported music share link.";
      return;
    }
    let picture = old?.cover || "";
    if (file) {
      try {
        const img = new Image(),
          blob = URL.createObjectURL(file);
        try {
          img.src = blob;
          await img.decode();
        } finally {
          URL.revokeObjectURL(blob);
        }
        const c = document.createElement("canvas");
        c.width = c.height = 420;
        const w = Math.min(img.width, img.height);
        c.getContext("2d").drawImage(
          img,
          (img.width - w) / 2,
          (img.height - w) / 2,
          w,
          w,
          0,
          0,
          420,
          420,
        );
        picture = c.toDataURL("image/jpeg", 0.9);
      } catch {
        err.textContent = "Please select a valid picture.";
        return;
      }
    }
    if (!err.isConnected) return;
    const item = { title, artist, link, cover: picture };
    const ok = store(discKeys[i], item);
    slots[i] = item;
    music(i);
    if (!ok) $("artist").textContent = "Storage unavailable. Saved until reload only.";
  };
}
for (let scene of [shop, room]) {
  const entry = scene === shop,
    p = scene.id + "-";
  spot(scene, p + "help", "How to play", [13, 3, 326, 59], [7, 2, 352, 64], help);
  [() => mini(), expand, entry ? () => mini(true) : leave].forEach((f, i) =>
    spot(
      scene,
      p + "window" + i,
      ["Minimize", "Full screen", entry ? "Close boutique" : "Back to shop"][i],
      [1471 + 58 * i, 0, 56, 62],
      [742 + i * 62, 0, 60, 68],
      f,
    ),
  );
  spot(scene, p + "folder", "Open portfolio", [30, 873, 85, 67], [22, 1573, 96, 98], () => gallery());
  spot(scene, p + "pc", "About Me", [116, 873, 86, 67], [122, 1573, 118, 98], about);
  snds.push(
    spot(scene, p + "sound", "Sound effects", [1354, 872, 296, 67], [624, 1578, 300, 86], toggleSound),
  );
}
spot(shop, "bell", "Ring me!", [1055, 405, 113, 307], [610, 602, 102, 319], () => enter(), true);
spot(shop, "door", "Enter the boutique", [610, 356, 443, 500], [270, 490, 340, 770], () => enter());
spot(shop, "left", "Open Peach FM", [40, 405, 515, 425], [15, 527, 223, 650], () => music());
spot(shop, "right", "Try on clothes", [1180, 404, 440, 427], [716, 513, 209, 679], fit);
["Previous disc", "Peach FM", "Next disc"].forEach((l, i) =>
  spot(shop, "tuner" + i, l, [165 + 74 * i, 257, 73, 63], [50 + 73 * i, 378, 72, 80], () =>
    music(track + i - 1),
  ),
);
spot(shop, "heart", "Favorite look", [208, 873, 80, 67], [0, 0, 0, 0], favorite);
spot(shop, "star", "My Closet", [290, 873, 77, 67], [0, 0, 0, 0], fit);
spot(shop, "portfolio", "Portfolio", [674, 873, 314, 65], [279, 1576, 300, 93], () => gallery());
spot(room, "out", "Shopfront", [201, 872, 169, 66], [285, 1577, 298, 91], leave);
spot(room, "photos", "Portfolio", [168, 450, 172, 77], [100, 643, 162, 79], () => gallery());
spot(room, "cam", "Camera", [258, 538, 104, 80], [189, 723, 106, 83], () => gallery());
spot(room, "cassette", "Cassette player", [105, 525, 151, 89], [74, 721, 115, 87], () => music(), true);
spot(room, "shelf", "CD shelf", [553, 295, 135, 104], [718, 369, 160, 110], () => music());
spot(room, "computer", "About the artist", [535, 451, 417, 173], [2, 831, 287, 287], about);
spot(room, "clothes", "Clothes rack", [1225, 156, 430, 638], [641, 510, 288, 680], fit, true);
spot(room, "radio", "Peach FM", [90, 639, 187, 61], [44, 575, 225, 66], () => music()).textContent =
  "♫ Peach FM";
markSound();
document.addEventListener("keydown", (e) => {
  if (["INPUT", "VIDEO"].includes(e.target.tagName) || transition) return;
  if (pop.open) {
    const d = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (d && ["gallery", "full"].includes(activePanel)) {
      e.preventDefault();
      gallery(idx + d, activePanel === "full");
    }
    if (d && activePanel === "music") music(track + d);
  } else if (e.key === "Escape") {
    if (mode === "mini") change(beforeMini);
    else if (mode !== "shop") leave();
  }
});
