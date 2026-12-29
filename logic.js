"use strict";
// 每类款式用两位保存，对应 LOOK 001 到 LOOK 256。
const valid = (v) =>
  Array.isArray(v) && v.length === 4 && v.every((n) => Number.isInteger(n) && n >= 0 && n < 4);
const code = (v) => v.reduce((acc, d, i) => acc + (d << (i * 2)), 0);
const decodeLook = (n) => [0, 1, 2, 3].map((k) => (n >> (k * 2)) & 3);
function musicUrl(raw) {
  try {
    const u = new URL(
      raw.match(/https?:\/\/[^\s，。！、）《》<>【】「」]+/i)[0].replace(/[.,;!]+$/, ""),
    );
    if (u.username || u.password || u.port) return "";
    const hosts = [
      "music.163.com",
      "163cn.tv",
      "y.qq.com",
      "qqmusic.qq.com",
      "open.spotify.com",
      "spotify.link",
      "music.apple.com",
      "music.youtube.com",
      "youtu.be",
      "youtube.com",
      "soundcloud.com",
      "kugou.com",
      "kuwo.cn",
      "bandcamp.com",
      "tidal.com",
      "deezer.com",
      "music.amazon.com",
      "listen.tidal.com",
      "music.migu.cn",
    ];
    if (!hosts.some((h) => u.hostname === h || u.hostname.endsWith("." + h))) return "";
    u.protocol = "https:";
    return u.href;
  } catch {
    return "";
  }
}

if (typeof module !== "undefined") module.exports = { valid, code, decodeLook, musicUrl };
