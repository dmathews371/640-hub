/* ===== Email pick lists, shared by the hub and Forms =====
   Groups come from Settings "Email groups" (set on Settings › Access by Dave and Erik):
   [{name, people:[{n: name, e: email, r: what they do}]}]
   Under a To box: picked names as tags, then one button per group. A group opens a box with Select all
   and a tick per person; ticking puts their email in the To box. Someone in two groups is ticked in both.
   The page using it sets PK.redraw (draws the box again after a change). */
var PK = { groups: [], open: null, redraw: function () {} };
function pkEsc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function pkSet(g) { PK.groups = Array.isArray(g) ? g.filter(function (x) { return x && x.name && Array.isArray(x.people); }) : []; }
function pkList(s) { return String(s || '').split(/[,;]+/).map(function (x) { return x.trim(); }).filter(Boolean); }
function pkBox(id) { return document.getElementById(id); }
function pkOn(id) { var b = pkBox(id); return b ? pkList(b.value).map(function (x) { return x.toLowerCase(); }) : []; }
function pkName(e) { var k = String(e).toLowerCase(), n = ''; PK.groups.some(function (g) { return g.people.some(function (p) { if (String(p.e).toLowerCase() === k) { n = p.n; return true; } return false; }); }); return n; }
/* tags + group buttons, under the To box */
function pkBar(id) {
  if (!PK.groups.length) return '';
  var on = pkOn(id), b = pkBox(id), raw = b ? pkList(b.value) : [];
  var tags = raw.map(function (e) { return '<span class="pkt" title="' + pkEsc(e) + '">' + pkEsc(pkName(e) || e) + '<button type="button" data-pkrm="' + pkEsc(e) + '" data-pkfor="' + id + '" aria-label="Remove">×</button></span>'; }).join('');
  return '<div class="pkbar">' + (tags ? '<div class="pktags">' + tags + '</div>' : '') +
    '<div class="pkgs">' + PK.groups.map(function (g, i) {
      var n = g.people.filter(function (p) { return on.indexOf(String(p.e).toLowerCase()) >= 0; }).length, op = PK.open && PK.open.box === id && PK.open.i === i;
      return '<button type="button" class="pkb' + (n ? ' has' : '') + (op ? ' open' : '') + '" data-pkg="' + i + '" data-pkfor="' + id + '">' + pkEsc(g.name) + (n ? ' <b>' + n + '</b>' : '') + '</button>';
    }).join('') + '</div></div>';
}
/* the open group's box (the page decides where it goes) */
function pkPanel(id) {
  if (!PK.open || PK.open.box !== id) return '';
  var g = PK.groups[PK.open.i]; if (!g) return '';
  var on = pkOn(id), all = g.people.length && g.people.every(function (p) { return on.indexOf(String(p.e).toLowerCase()) >= 0; });
  var mine = g.people.filter(function (p) { return on.indexOf(String(p.e).toLowerCase()) >= 0; }).length;
  return '<div class="pkpanel"><div class="pkhd"><b>' + pkEsc(g.name) + '</b><button type="button" data-pkx="' + id + '" aria-label="Close">×</button></div>' +
    '<label class="pkrow pkall"><input type="checkbox" data-pkall="' + PK.open.i + '" data-pkfor="' + id + '"' + (all ? ' checked' : '') + '> Select all</label>' +
    g.people.map(function (p) { return '<label class="pkrow"><input type="checkbox" data-pke="' + pkEsc(p.e) + '" data-pkfor="' + id + '"' + (on.indexOf(String(p.e).toLowerCase()) >= 0 ? ' checked' : '') + '> <span>' + pkEsc(p.n) + '</span><i>' + pkEsc(p.r || '') + '</i></label>'; }).join('') +
    '<div class="pkfoot">' + mine + ' picked here · ' + on.length + ' on To</div></div>';
}
function pkPut(id, emails, add) {
  var b = pkBox(id); if (!b) return; var L = pkList(b.value), low = emails.map(function (x) { return String(x).toLowerCase(); });
  L = L.filter(function (x) { return low.indexOf(x.toLowerCase()) < 0; }); if (add) L = L.concat(emails);
  b.value = L.join(', '); try { b.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
}
document.addEventListener('click', function (e) {
  var t = e.target.closest && e.target.closest('[data-pkg],[data-pkx],[data-pkrm]'); if (!t) return;
  e.preventDefault(); e.stopPropagation();
  var id = t.dataset.pkfor || t.dataset.pkx;
  if (t.dataset.pkg !== undefined) { var i = +t.dataset.pkg; PK.open = PK.open && PK.open.box === id && PK.open.i === i ? null : { box: id, i: i }; }
  else if (t.dataset.pkx !== undefined) PK.open = null;
  else if (t.dataset.pkrm) pkPut(id, [t.dataset.pkrm], false);
  PK.redraw(id);
}, true);
document.addEventListener('change', function (e) {
  var t = e.target; if (!t.dataset) return;
  if (t.dataset.pke) { pkPut(t.dataset.pkfor, [t.dataset.pke], t.checked); PK.redraw(t.dataset.pkfor); }
  else if (t.dataset.pkall !== undefined) { var g = PK.groups[+t.dataset.pkall]; if (g) pkPut(t.dataset.pkfor, g.people.map(function (p) { return p.e; }), t.checked); PK.redraw(t.dataset.pkfor); }
}, true);
