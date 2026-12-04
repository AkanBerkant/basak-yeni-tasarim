/* Free tools: ring size and gold fineness calculators. Everything stays in the browser. */
(function () {
	'use strict';
	var d = document;

	function num(v) {
		var n = parseFloat(String(v || '').replace(/\s/g, '').replace(',', '.'));
		return isFinite(n) ? n : NaN;
	}
	function fmt(n, digits) {
		return n.toLocaleString('tr-TR', { useGrouping: false, minimumFractionDigits: 0, maximumFractionDigits: digits === undefined ? 1 : digits });
	}
	function out(root, key, text) {
		var el = root.querySelector('[data-out="' + key + '"]');
		if (el) el.textContent = text;
	}

	/* Ring size: ISO 8653 size = inner circumference in mm; site number = circumference - 40;
	   US/Canada: inner diameter (mm) = 0.8128 x size + 11.63. */
	var HINT = 'Çevre için 41 ile 80 mm, iç çap için yaklaşık 13,1 ile 25,4 mm arasında bir değer girin.';
	function ring(root) {
		var input = root.querySelector('input[name="mm"]');
		var label = root.querySelector('.tool-lbl');
		function mode() {
			var r = root.querySelector('input[name="mode"]:checked');
			return r ? r.value : 'c';
		}
		function reset(msg) {
			['c', 'd', 'n', 'iso', 'us'].forEach(function (k) { out(root, k, 'Ölçü girin'); });
			out(root, 'msg', msg);
		}
		function calc() {
			var m = mode();
			label.textContent = label.getAttribute('data-label-' + m);
			var v = num(input.value);
			if (!input.value.trim()) return reset(HINT);
			var c = m === 'c' ? v : v * Math.PI;
			var dia = m === 'c' ? v / Math.PI : v;
			// One range for both modes: 41-80 mm circumference is about 13.1-25.4 mm inner diameter.
			var ok = c >= 41 && c <= 80;
			if (!ok) return reset(m === 'c' ? 'Parmak çevresi için 41 ile 80 mm arasında bir değer girin.' : 'İç çap için yaklaşık 13,1 ile 25,4 mm arasında bir değer girin.');
			out(root, 'c', fmt(c) + ' mm');
			out(root, 'd', fmt(dia) + ' mm');
			var n = c - 40;
			var rounded = Math.round(n * 10) / 10;
			// A diameter read to 0.1 mm can be off by 0.05 mm, which is 0.05 x pi mm of circumference.
			var tol = m === 'd' ? 0.05 * Math.PI : 0.05;
			if (Math.abs(n - Math.round(n)) < tol) {
				out(root, 'n', String(Math.round(n)));
				out(root, 'msg', 'Ölçünüz tam numaraya denk geliyor.');
			} else {
				out(root, 'n', String(Math.ceil(n)));
				out(root, 'msg', 'Hesaplanan değer ' + fmt(rounded) + '; ' + Math.floor(n) + ' ile ' + Math.ceil(n) + ' arasında kaldığı için büyük olan numara gösterildi.');
			}
			var N = +root.querySelector('[data-out="n"]').textContent;
			if (N < 6 || N > 24) out(root, 'msg', 'Bu numara ürün sayfalarındaki ölçü listelerinde yok; siparişten önce bize yazın.');
			out(root, 'iso', fmt(c) + ' (iç çevre, mm)');
			var us = (dia - 11.63) / 0.8128;
			out(root, 'us', us >= 0 && us <= 16 ? fmt(Math.round(us * 4) / 4, 2) : 'ABD ölçü aralığı dışında');
		}
		input.addEventListener('input', calc);
		root.addEventListener('change', calc);
		root.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); calc(); });
		calc();
	}

	/* Gold: fineness (per mille) = karat / 24 x 1000. The 2018 communiqué (Resmi Gazete 30395, art. 12)
	   listed minimum fineness per karat; for values between the listed ones the per mille value was
	   computed and a fraction rounded up. That communiqué was repealed by art. 23 of the communiqué in
	   Resmi Gazete 31774 (10 March 2022), which has no such table: the values are shown for information
	   only. The usual hallmarks follow the Wikipedia "Fineness" list. */
	var TEBLIG = { 8: 333, 9: 375, 10: 416, 14: 583, 18: 750, 21: 875, 22: 916 };
	function teblig(k) {
		var whole = Math.abs(k - Math.round(k)) < 1e-9 ? Math.round(k) : null;
		if (whole && TEBLIG[whole]) return String(TEBLIG[whole]);
		if (k > 8 && k < 22) return Math.ceil(k / 24 * 1000 - 1e-9) + ' (ara değer)';
		return 'Tebliğ tablosunda yok';
	}
	var STAMP = { 8: 333, 9: 375, 10: 417, 12: 500, 14: 585, 15: 625, 18: 750, 20: 834, 22: 916, 23: 958, 24: 999 };
	var KNOWN = {};
	for (var s in STAMP) KNOWN[STAMP[s]] = +s;
	for (var t in TEBLIG) KNOWN[TEBLIG[t]] = +t;
	function gold(root) {
		var ayar = root.querySelector('#g-ayar'), mil = root.querySelector('#g-mil');
		var gram = root.querySelector('#g-gram'), ayar2 = root.querySelector('#g-ayar2');
		function fromKarat() {
			var k = num(ayar.value);
			if (!ayar.value.trim() || !(k > 0 && k <= 24)) {
				['mil', 'pct', 'teblig', 'stamp'].forEach(function (x) { out(root, x, 'Ayar girin'); });
				return;
			}
			var m = k / 24 * 1000;
			out(root, 'mil', fmt(m));
			out(root, 'pct', '%' + fmt(m / 10));
			var whole = Math.abs(k - Math.round(k)) < 1e-9 ? Math.round(k) : null;
			out(root, 'teblig', teblig(k));
			out(root, 'stamp', whole && STAMP[whole] ? String(STAMP[whole]) : 'Kaynak listesinde yok');
		}
		function fromMil() {
			var m = num(mil.value);
			if (!mil.value.trim() || !(m > 0 && m <= 1000)) {
				out(root, 'ayar', 'Milyem girin');
				out(root, 'pct2', 'Milyem girin');
				return;
			}
			// A value that is on the page's own lists (hallmarks, 2018 table) shows its nominal karat.
			var a = m * 24 / 1000, kk = KNOWN[m];
			out(root, 'ayar', kk ? kk + ' ayar (' + fmt(a, 2) + ' hesaplandı)' : fmt(a, 2) + ' ayar');
			out(root, 'pct2', '%' + fmt(m / 10));
		}
		function pure() {
			var g = num(gram.value), k = num(ayar2.value);
			if (!gram.value.trim() || !(g > 0 && g <= 10000)) {
				out(root, 'pure', 'Ağırlık girin');
				out(root, 'calc', 'Ağırlık × ayar ÷ 24');
				return;
			}
			var p = g * k / 24;
			out(root, 'pure', fmt(p, 2) + ' g');
			out(root, 'calc', fmt(g, 2) + ' g × ' + k + ' ÷ 24');
		}
		ayar.addEventListener('input', fromKarat);
		mil.addEventListener('input', fromMil);
		gram.addEventListener('input', pure);
		ayar2.addEventListener('change', pure);
		fromKarat(); fromMil(); pure();
	}

	function init() {
		Array.prototype.forEach.call(d.querySelectorAll('[data-tool="ring"]'), ring);
		Array.prototype.forEach.call(d.querySelectorAll('[data-tool="gold"]'), gold);
	}
	if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', init); else init();
})();
