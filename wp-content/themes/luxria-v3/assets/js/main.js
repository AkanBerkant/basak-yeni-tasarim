/* Luxria V2 storefront script. No dependencies; loaded with defer. */
(function () {
	'use strict';
	var LX = window.LX || {}, T = LX.t || {}, d = document, body = d.body;
	var $ = function (s, r) { return (r || d).querySelector(s); };
	var $$ = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };
	var store = {
		get: function (k) { try { return JSON.parse(localStorage.getItem(k)) || []; } catch (e) { return []; } },
		set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
	};
	var ajaxUrl = function (endpoint) { return (LX.ajax || '').replace('%%endpoint%%', endpoint); };
	var post = function (url, data) {
		return fetch(url, { method: 'POST', body: data, credentials: 'same-origin' }).then(function (r) { return r.json(); });
	};

	/* Toast */
	var toastEl = $('[data-toast]'), toastTimer;
	function toast(msg) {
		if (!toastEl || !msg) return;
		toastEl.textContent = msg;
		toastEl.hidden = false;
		clearTimeout(toastTimer);
		toastTimer = setTimeout(function () { toastEl.hidden = true; }, 2600);
	}

	/* Drawers, search panel, dialogs */
	var scrim = $('.scrim'), openEl = null, opener = null;
	function panelFor(name) { return d.getElementById(name + '-drawer') || d.getElementById(name + '-panel'); }
	function open(name, trigger) {
		var el = panelFor(name);
		if (!el) return;
		if (openEl) close(true);
		openEl = el; opener = trigger || null;
		el.hidden = false;
		var isDrawer = el.classList.contains('drawer');
		if (isDrawer) {
			scrim.hidden = false;
			body.classList.add('locked');
			el.getBoundingClientRect(); // commit the start position so the slide-in animates
			el.classList.add('on'); scrim.classList.add('on');
		}
		$$('[data-open="' + name + '"]').forEach(function (b) { b.setAttribute('aria-expanded', 'true'); });
		var focus = $('input:not([type=hidden]),button,a', el);
		if (focus) setTimeout(function () { focus.focus({ preventScroll: true }); }, isDrawer ? 320 : 30);
		if (name === 'cart') loadCart();
	}
	function close(instant) {
		var el = openEl;
		if (!el) return;
		openEl = null;
		$$('[data-open]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
		if (el.classList.contains('drawer')) {
			el.classList.remove('on'); scrim.classList.remove('on');
			body.classList.remove('locked');
			setTimeout(function () { el.hidden = true; if (!openEl) scrim.hidden = true; }, instant ? 0 : 300);
		} else {
			el.hidden = true;
		}
		if (opener && !instant) opener.focus({ preventScroll: true });
	}
	d.addEventListener('click', function (e) {
		var t = e.target.closest('[data-open]');
		if (t) { e.preventDefault(); return openEl === panelFor(t.dataset.open) ? close() : open(t.dataset.open, t); }
		if (e.target.closest('[data-close]')) {
			var dlg = e.target.closest('.dlg');
			if (dlg) { dlg.hidden = true; return; }
			return close();
		}
		var dl = e.target.closest('[data-dlg]');
		if (dl) { e.preventDefault(); var box = d.getElementById(dl.dataset.dlg); if (box) box.hidden = false; return; }
		if (e.target.classList && e.target.classList.contains('dlg')) e.target.hidden = true;
	});
	d.addEventListener('keydown', function (e) {
		if (e.key !== 'Escape') return;
		var lb = $('.lb'); if (lb) return lb.remove();
		var dlg = $('.dlg:not([hidden])'); if (dlg) { dlg.hidden = true; return; }
		close();
	});

	/* Accordions */
	d.addEventListener('click', function (e) {
		var b = e.target.closest('.acc-btn');
		if (!b) return;
		var acc = b.closest('.acc'), on = !acc.classList.contains('open');
		acc.classList.toggle('open', on);
		b.setAttribute('aria-expanded', on ? 'true' : 'false');
	});

	/* Horizontal scrollers ------------------------------------------------- */

	/** Scroll offset that puts the child nearest to `pos` at the scroller's leading edge. */
	function nearestStop(el, pos) {
		var box = el.getBoundingClientRect(), pad = parseFloat(getComputedStyle(el).paddingLeft) || 0;
		var max = el.scrollWidth - el.clientWidth, best = 0, bestGap = Infinity;
		for (var i = 0; i < el.children.length; i++) {
			var c = el.children[i];
			if (!c.offsetWidth) continue;
			var left = Math.min(max, Math.max(0, c.getBoundingClientRect().left - box.left + el.scrollLeft - pad));
			var gap = Math.abs(left - pos);
			if (gap < bestGap) { bestGap = gap; best = left; }
		}
		return best;
	}

	/** Glide to a stop with snapping switched off, then hand control back to CSS snapping. */
	function settle(el, pos) {
		var target = nearestStop(el, pos);
		el.classList.add('dragging');
		el.scrollTo({ left: target, behavior: 'smooth' });
		clearTimeout(el._settle);
		el._settle = setTimeout(function () {
			// If the glide did not finish (reduced motion, a throttled tab), land on the stop directly.
			if (Math.abs(el.scrollLeft - target) > 2) el.scrollTo({ left: target, behavior: 'auto' });
			el.classList.remove('dragging');
			if (el._sync) el._sync();
		}, 450);
	}

	/** Mouse users can grab and drag a scroller; touch and trackpads already scroll natively. */
	function bindDrag(el) {
		if (el._drag) return;
		el._drag = true;
		var down = false, moved = false, startX = 0, startLeft = 0, lastX = 0, lastT = 0, speed = 0;
		el.addEventListener('pointerdown', function (e) {
			if (e.pointerType !== 'mouse' || e.button !== 0 || el.scrollWidth - el.clientWidth < 5) return;
			down = true; moved = false; speed = 0;
			startX = lastX = e.clientX; startLeft = el.scrollLeft; lastT = e.timeStamp;
			clearTimeout(el._settle);
		});
		window.addEventListener('pointermove', function (e) {
			if (!down) return;
			var dx = e.clientX - startX;
			if (!moved && Math.abs(dx) > 5) { moved = true; el.classList.add('dragging'); }
			if (!moved) return;
			el.scrollLeft = startLeft - dx;
			var dt = Math.max(1, e.timeStamp - lastT);
			speed = (lastX - e.clientX) / dt;
			lastX = e.clientX; lastT = e.timeStamp;
		});
		var end = function () {
			if (!down) return;
			down = false;
			if (!moved) return;
			// Carry a flick a little further, but never more than one screen of content.
			var throwBy = Math.max(-el.clientWidth, Math.min(el.clientWidth, speed * 180));
			settle(el, el.scrollLeft + throwBy);
			// The click that follows a drag must not open the card under the cursor.
			setTimeout(function () { moved = false; }, 0);
		};
		window.addEventListener('pointerup', end);
		window.addEventListener('pointercancel', end);
		el.addEventListener('click', function (e) {
			if (moved) { e.preventDefault(); e.stopPropagation(); }
		}, true);
		el.addEventListener('dragstart', function (e) { e.preventDefault(); });
	}

	/** Product rails: progress track (clickable and draggable) and previous / next buttons. */
	function bindRail(rail) {
		if (rail._rail) { if (rail._sync) rail._sync(); return; }
		rail._rail = true;
		bindDrag(rail);
		var wrap = rail.closest('.rail-wrap'), host = wrap || rail;
		var bar = host.nextElementSibling && host.nextElementSibling.classList.contains('rail-bar') ? host.nextElementSibling : null;
		var thumb = bar && bar.firstElementChild;
		var prev = wrap && $('.rail-prev', wrap), next = wrap && $('.rail-next', wrap);
		function sync() {
			var max = rail.scrollWidth - rail.clientWidth, can = max > 4;
			rail.classList.toggle('can-scroll', can);
			if (bar) {
				bar.classList.toggle('off', !can);
				if (can) {
					var w = Math.max(12, rail.clientWidth / rail.scrollWidth * 100);
					thumb.style.width = w + '%';
					thumb.style.left = (rail.scrollLeft / max) * (100 - w) + '%';
				}
			}
			if (prev) prev.disabled = !can || rail.scrollLeft < 4;
			if (next) next.disabled = !can || rail.scrollLeft > max - 4;
		}
		rail._sync = sync;
		rail.addEventListener('scroll', sync, { passive: true });
		window.addEventListener('resize', sync);
		var page = function (dir) { settle(rail, rail.scrollLeft + dir * rail.clientWidth * 0.8); };
		if (prev) prev.addEventListener('click', function () { page(-1); });
		if (next) next.addEventListener('click', function () { page(1); });
		if (bar) {
			var held = false;
			var seek = function (e) {
				var box = bar.getBoundingClientRect(), tw = thumb.offsetWidth, max = rail.scrollWidth - rail.clientWidth;
				var ratio = Math.min(1, Math.max(0, (e.clientX - box.left - tw / 2) / Math.max(1, box.width - tw)));
				rail.classList.add('dragging');
				rail.scrollLeft = ratio * max;
			};
			bar.addEventListener('pointerdown', function (e) { held = true; clearTimeout(rail._settle); seek(e); e.preventDefault(); });
			window.addEventListener('pointermove', function (e) { if (held) seek(e); });
			window.addEventListener('pointerup', function () { if (held) { held = false; settle(rail, rail.scrollLeft); } });
		}
		sync();
	}
	// Measuring forces layout, so it waits until the first paint is out.
	var idle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 200); };
	idle(function () {
		$$('.rail').forEach(bindRail);
		$$('.tiles,.chips,.ig-rail,.gal-track,.woocommerce-MyAccount-navigation ul').forEach(bindDrag);
	});

	/* Hero slideshow */
	var hero = $('.hero-track');
	if (hero) {
		var dots = $$('.hero-dots button'), slides = hero.children.length, timer, idx = 0, inView = true;
		var go = function (i) { hero.scrollTo({ left: hero.clientWidth * i, behavior: 'smooth' }); };
		var mark = function () {
			idx = Math.round(hero.scrollLeft / Math.max(1, hero.clientWidth));
			dots.forEach(function (b, i) { b.setAttribute('aria-current', i === idx ? 'true' : 'false'); });
		};
		var stop = function () { clearInterval(timer); };
		hero.addEventListener('scroll', mark, { passive: true });
		dots.forEach(function (b, i) { b.addEventListener('click', function () { stop(); go(i); }); });
		bindDrag(hero);
		if (slides > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
			// Advance only while the slideshow is on screen and nobody is interacting with it.
			timer = setInterval(function () { if (!d.hidden && inView && !hero.classList.contains('dragging')) go((idx + 1) % slides); }, 6000);
			['pointerdown', 'touchstart', 'keydown'].forEach(function (ev) { hero.addEventListener(ev, stop, { passive: true }); });
			if ('IntersectionObserver' in window) {
				new IntersectionObserver(function (entries) { inView = entries[0].isIntersecting; }, { threshold: 0.4 }).observe(hero);
			}
		}
	}

	/* Favourites (kept in the browser) */
	var favs = store.get('lx_fav').map(Number).filter(Boolean);
	function paintFavs(root) {
		$$('[data-fav]', root).forEach(function (b) {
			var on = favs.indexOf(+b.dataset.fav) > -1;
			b.setAttribute('aria-pressed', on ? 'true' : 'false');
			b.setAttribute('aria-label', on ? T.favDel : T.favAdd);
		});
		$$('[data-fav-count]').forEach(function (c) { c.hidden = !favs.length; c.textContent = favs.length; });
	}
	d.addEventListener('click', function (e) {
		var b = e.target.closest('[data-fav]');
		if (!b) return;
		e.preventDefault();
		var id = +b.dataset.fav, i = favs.indexOf(id);
		if (i > -1) favs.splice(i, 1); else favs.unshift(id);
		store.set('lx_fav', favs);
		paintFavs();
		var page = $('[data-fav-page]');
		if (page && i > -1) { var card = b.closest('.pc'); if (card) card.remove(); if (!favs.length) page.innerHTML = '<p class="empty">' + T.favNone + '</p>'; }
	});
	paintFavs();

	function loadCards(target, ids, emptyText) {
		if (!ids.length) { if (emptyText) target.innerHTML = '<p class="empty">' + emptyText + '</p>'; return Promise.resolve(0); }
		return fetch(LX.cards + (LX.cards.indexOf('?') > -1 ? '&' : '?') + 'ids=' + ids.join(','), { credentials: 'same-origin' })
			.then(function (r) { return r.json(); })
			.then(function (res) {
				if (!res.html) { if (emptyText) target.innerHTML = '<p class="empty">' + emptyText + '</p>'; return 0; }
				target.innerHTML = res.html;
				paintFavs(target);
				return res.count;
			});
	}
	var favPage = $('[data-fav-page]');
	if (favPage) loadCards(favPage, favs, T.favNone);

	/* Recently viewed */
	var seenBox = $('[data-seen]');
	if (seenBox) {
		var current = +seenBox.dataset.seen, seen = store.get('lx_seen').map(Number).filter(function (i) { return i && i !== current; });
		if (seen.length) {
			var rail = $('.rail', seenBox);
			loadCards(rail, seen.slice(0, 8)).then(function (n) { if (n) { seenBox.hidden = false; bindRail(rail); } });
		}
		seen.unshift(current);
		store.set('lx_seen', seen.slice(0, 12));
	}

	/* Cart */
	var cartBody = $('[data-cart-body]');
	function applyFragments(res) {
		if (!res || !res.fragments) return;
		var html = res.fragments['div.widget_shopping_cart_content'];
		if (cartBody && typeof html === 'string') {
			var tmp = d.createElement('div');
			tmp.innerHTML = html;
			var inner = tmp.firstElementChild;
			cartBody.innerHTML = inner ? inner.innerHTML : html;
		}
		if ('lx_count' in res.fragments) {
			var n = parseInt(res.fragments.lx_count, 10) || 0;
			$$('[data-cart-count]').forEach(function (c) { c.textContent = n; c.hidden = !n; });
		}
	}
	function loadCart() {
		if (!cartBody) return;
		if (!cartBody.innerHTML) cartBody.innerHTML = '<p class="cart-loading">…</p>';
		post(ajaxUrl('get_refreshed_fragments'), new FormData()).then(applyFragments).catch(function () {});
	}
	// /cart/ adresi ana sayfaya #sepet ile döner: çekmeceyi aç, adresi temizle.
	if (location.hash === '#sepet' && cartBody) {
		history.replaceState(null, '', location.pathname + location.search);
		open('cart');
	}
	d.addEventListener('click', function (e) {
		var rm = e.target.closest('[data-cart-remove]');
		if (!rm) return;
		e.preventDefault();
		var fd = new FormData();
		fd.append('cart_item_key', rm.dataset.cartRemove);
		rm.closest('.cart-item').style.opacity = '.4';
		post(ajaxUrl('remove_from_cart'), fd).then(applyFragments).catch(function () { toast(T.error); });
	});
	d.addEventListener('submit', function (e) {
		var form = e.target.closest('[data-atc]');
		if (!form) return;
		e.preventDefault();
		var sizes = $('.sizes', form);
		if (sizes && !$('input:checked', sizes)) {
			sizes.classList.add('err');
			toast(T.size);
			sizes.scrollIntoView({ block: 'center', behavior: 'smooth' });
			return;
		}
		var btn = $('[type=submit]', form);
		btn.disabled = true;
		var fd = new FormData(form);
		fd.delete('add-to-cart'); // the form handler would add the item a second time
		post(ajaxUrl('add_to_cart'), fd).then(function (res) {
			btn.disabled = false;
			if (!res || res.error) { toast(T.error); return; }
			applyFragments(res);
			open('cart', btn);
		}).catch(function () { btn.disabled = false; toast(T.error); });
	});
	d.addEventListener('change', function (e) {
		var s = e.target.closest('.sizes');
		if (s) {
			s.classList.remove('err');
			var out = $('[data-size-out]');
			if (out) out.textContent = e.target.value;
		}
		if (e.target.matches('[data-autosubmit]')) e.target.form.submit();
	});

	/* Product gallery: counter, progress and a simple lightbox */
	var gal = $('.gal-track');
	if (gal) {
		var items = $$('.gal-i', gal), count = $('.gal-count'), gbar = $('.gal-bar i');
		var gsync = function () {
			var i = Math.round(gal.scrollLeft / gal.clientWidth);
			if (count) count.textContent = (i + 1) + ' / ' + items.length;
			if (gbar) { gbar.style.width = 100 / items.length + '%'; gbar.style.left = i * 100 / items.length + '%'; }
		};
		gal.addEventListener('scroll', gsync, { passive: true });
		idle(gsync);
		items.forEach(function (it, i) {
			it.addEventListener('click', function () { lightbox(items.map(function (x) { return x.dataset.full; }), i); });
		});
	}
	function lightbox(list, i) {
		var lb = d.createElement('div');
		lb.className = 'lb';
		lb.setAttribute('role', 'dialog');
		lb.setAttribute('aria-modal', 'true');
		var arrow = '<svg class="ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.300"><path d="M4 12h16m-6-6 6 6-6 6"/></svg>';
		lb.innerHTML = '<img alt=""><button type="button" class="ib" aria-label="Kapat"><svg class="ic" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.300"><path d="m5 5 14 14M19 5 5 19"/></svg></button>' +
			(list.length > 1 ? '<button type="button" class="lb-nav lb-prev" aria-label="Önceki">' + arrow + '</button><button type="button" class="lb-nav lb-next" aria-label="Sonraki">' + arrow + '</button>' : '');
		var img = $('img', lb), show = function (n) { i = (n + list.length) % list.length; img.src = list[i]; };
		lb.addEventListener('click', function (e) {
			if (e.target.closest('.lb-prev')) return show(i - 1);
			if (e.target.closest('.lb-next')) return show(i + 1);
			if (e.target === img) return;
			lb.remove();
		});
		show(i);
		body.appendChild(lb);
		$('.ib', lb).focus();
	}

	/* Consent banner */
	var consent = $('[data-consent]');
	if (consent && d.cookie.indexOf('luxria_cookie_consent=') === -1) {
		consent.hidden = false;
		consent.addEventListener('click', function (e) {
			var b = e.target.closest('[data-consent-set]');
			if (!b) return;
			d.cookie = 'luxria_cookie_consent=' + b.dataset.consentSet + ';path=/;max-age=31536000;SameSite=Lax';
			consent.hidden = true;
		});
	}

	/* Contact form: the order number field shows only for the order subject */
	var subj = $('#c-subject'), orderField = $('[data-order-field]');
	if (subj && orderField) {
		var syncOrder = function () { orderField.hidden = subj.value !== 'Siparişim hakkında'; };
		subj.addEventListener('change', syncOrder);
		subj.form.addEventListener('reset', function () { setTimeout(syncOrder, 0); });
		syncOrder();
	}

	/* Copy-link buttons (share row under an article) */
	d.addEventListener('click', function (e) {
		var b = e.target.closest('[data-copy]');
		if (!b) return;
		var text = b.getAttribute('data-copy'), done = function () { toast(b.getAttribute('data-copied')); };
		if (navigator.clipboard && navigator.clipboard.writeText) {
			navigator.clipboard.writeText(text).then(done, function () { window.prompt('', text); });
		} else {
			window.prompt('', text);
		}
	});

	/* Newsletter and contact forms */
	d.addEventListener('submit', function (e) {
		var form = e.target.closest('[data-news],[data-contact]');
		if (!form) return;
		e.preventDefault();
		var msg = $('[role=status]', form), btn = $('[type=submit]', form), fd = new FormData(form);
		fd.append('action', form.hasAttribute('data-news') ? 'lx_newsletter' : 'luxria_contact_submit');
		btn.disabled = true;
		post(LX.admin, fd).then(function (res) {
			btn.disabled = false;
			msg.hidden = false;
			msg.textContent = (res && res.data && res.data.message) || T.error;
			msg.className = msg.className.replace(/ ?(ok|bad)/g, '') + (res && res.success ? ' ok' : ' bad');
			if (res && res.success) form.reset();
		}).catch(function () { btn.disabled = false; msg.hidden = false; msg.textContent = T.error; });
	});
})();
