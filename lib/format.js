'use strict';
function fmtK(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'k';
  return String(Math.round(n));
}
function money(v) { return v < 1 ? '$' + v.toFixed(4) : '$' + v.toFixed(2); }
function mmss(s) {
  s = Math.max(0, Math.floor(s));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
function healthColor(h) { return h >= 90 ? '#3fb968' : h >= 70 ? '#d3a441' : '#ef6d68'; }
function nowHM() { return new Date().toTimeString().slice(0, 5); }
function nowHMS() { return new Date().toTimeString().slice(0, 8); }
module.exports = { fmtK, money, mmss, healthColor, nowHM, nowHMS };
