(function() {
	// src/scripts/shell.ts
	/** Header and menu. Runs once per page load. */
	function initShell() {
		const btn = document.querySelector("[data-menu]");
		const head = document.querySelector("[data-head]");
		const label = btn.querySelector("[data-menu-label]");
		const setMenu = (open) => {
			btn.setAttribute("aria-expanded", String(open));
			label.textContent = open ? "Close" : "Menu";
			head.classList.toggle("open", open);
		};
		btn.addEventListener("click", () => setMenu(btn.getAttribute("aria-expanded") !== "true"));
		head.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
		head.addEventListener("focusout", (e) => {
			if (e.relatedTarget && !head.contains(e.relatedTarget)) setMenu(false);
		});
		document.addEventListener("keydown", (e) => {
			if (e.key === "Escape" && head.classList.contains("open")) {
				setMenu(false);
				btn.focus();
			}
		});
	}
	// src/scripts/util.ts
	const all = (s, root = document) => [...root.querySelectorAll(s)];
	const one = (s, root = document) => root.querySelector(s);
	const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
	const naira = (n) => `₦${Math.round(n).toLocaleString("en-NG")}`;
	const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
	/** Choices carried in the address, such as /listings/?city=Abuja. The packed preview sets its own. */
	const query = () => new URLSearchParams(window.previewQuery ?? location.search);
	/** Animate a change where the browser can, or just make it. */
	const transition = (change) => {
		if (document.startViewTransition && !calm()) {
			const t = document.startViewTransition(change);
			t.ready.catch(() => {});
			return t.finished.catch(() => {});
		}
		change();
		return Promise.resolve();
	};
	function showErrors(form, errors) {
		all("[data-error]", form).forEach((p) => {
			const key = p.dataset.error;
			p.textContent = errors[key] ?? "";
			all(`[name="${key}"]`, form).forEach((f) => errors[key] ? f.setAttribute("aria-invalid", "true") : f.removeAttribute("aria-invalid"));
		});
		const first = Object.keys(errors)[0];
		if (first) form.querySelector(`[name="${first}"]`)?.focus();
		return !first;
	}
	// src/scripts/guide.ts
	function initPlanner(form) {
		const inputs = all("input", form);
		const draw = () => {
			const price = Number(one("[name=price]", form).value) * 1e6;
			let extra = 0;
			inputs.forEach((i) => {
				const isPrice = i.name === "price";
				if (!isPrice) extra += price * Number(i.value) / 100;
				const text = isPrice ? naira(price) : `${i.value}%`;
				one(`[data-out="${i.name}"]`, form).textContent = text;
				i.setAttribute("aria-valuetext", text);
				i.style.setProperty("--at", `${(Number(i.value) - Number(i.min)) / (Number(i.max) - Number(i.min)) * 100}%`);
				one(`[data-seg="${i.name}"]`, form).style.flexGrow = isPrice ? "100" : i.value;
			});
			one("[data-total]", form).textContent = naira(price + extra);
			one("[data-extra]", form).textContent = naira(extra);
		};
		form.addEventListener("input", draw);
		form.addEventListener("submit", (e) => e.preventDefault());
		draw();
	}
	const KEY$1 = "habitat-demo-checklist";
	function initChecklist(form) {
		const boxes = all("input", form);
		let saved = [];
		try {
			saved = JSON.parse(localStorage.getItem(KEY$1) || "[]");
		} catch {}
		boxes.forEach((b) => b.checked = saved.includes(b.name));
		const draw = () => {
			const on = boxes.filter((b) => b.checked).map((b) => b.name);
			one("[data-checked]").textContent = `${on.length} of ${boxes.length} checked`;
			try {
				localStorage.setItem(KEY$1, JSON.stringify(on));
			} catch {}
		};
		form.addEventListener("change", draw);
		one("[data-uncheck]").addEventListener("click", () => {
			form.reset();
			draw();
		});
		draw();
	}
	// src/scripts/gallery.ts
	/** Sideways-scrolling photos with thumbnails, arrows and an enlarged view. */
	function initGallery(root) {
		const track = one("[data-track]", root);
		const slides = all("li", track);
		const thumbs = all("[data-thumb]", root);
		const box = one("[data-lightbox]", root);
		const big = one("[data-big]", box);
		let at = 0;
		const mark = (i) => {
			at = i;
			one("[data-now]", root).textContent = String(i + 1);
			thumbs.forEach((t, n) => n === i ? t.setAttribute("aria-current", "true") : t.removeAttribute("aria-current"));
		};
		const go = (i, jump = false) => {
			mark((i + slides.length) % slides.length);
			track.scrollTo({
				left: slides[at].offsetLeft - slides[0].offsetLeft,
				behavior: jump || calm() ? "instant" : "smooth"
			});
			if (box.open) enlarge();
		};
		const enlarge = () => {
			const img = one("img", slides[at]);
			big.src = img.dataset.full;
			big.alt = img.alt;
			one("[data-caption]", box).textContent = `${at + 1} of ${slides.length}. ${img.alt}.`;
		};
		const rest = () => mark(Math.round(track.scrollLeft / track.clientWidth));
		let settle = 0;
		if ("onscrollend" in window) track.addEventListener("scrollend", rest);
		else track.addEventListener("scroll", () => {
			clearTimeout(settle);
			settle = setTimeout(rest, 150);
		}, { passive: true });
		track.addEventListener("keydown", (e) => {
			if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
				e.preventDefault();
				go(at + (e.key === "ArrowRight" ? 1 : -1));
			}
		});
		thumbs.forEach((t, i) => t.addEventListener("click", () => go(i)));
		all("[data-prev]", root).forEach((b) => b.addEventListener("click", () => go(at - 1, box.open)));
		all("[data-next]", root).forEach((b) => b.addEventListener("click", () => go(at + 1, box.open)));
		all("[data-open]", track).forEach((b, i) => b.addEventListener("click", () => {
			mark(i);
			enlarge();
			box.showModal();
		}));
		box.addEventListener("keydown", (e) => {
			if (e.key === "ArrowRight") go(at + 1, true);
			if (e.key === "ArrowLeft") go(at - 1, true);
		});
		box.addEventListener("click", (e) => {
			if (e.target === box || e.target.closest("[data-close]")) box.close();
		});
		box.addEventListener("close", () => one("button", slides[at]).focus({ preventScroll: true }));
	}
	// src/scripts/inspection.ts
	const MAX = 3;
	const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
	const read = (s) => {
		const [y, m, d] = s.split("-").map(Number);
		return new Date(y, m - 1, d);
	};
	const day = (s, style) => read(s).toLocaleDateString("en-GB", {
		weekday: style,
		day: "numeric",
		month: style
	});
	/** The next eight days, leaving out Sundays and a few fixed-date public holidays. */
	const upcoming = () => {
		const out = [];
		const d = /* @__PURE__ */ new Date();
		while (out.length < 8) {
			d.setDate(d.getDate() + 1);
			if (d.getDay() && ![
				"25/12",
				"26/12",
				"1/1",
				"1/5",
				"12/6",
				"1/10"
			].includes(`${d.getDate()}/${d.getMonth() + 1}`)) out.push(iso(d));
		}
		return out;
	};
	const make = (tag, text = "") => Object.assign(document.createElement(tag), { textContent: text });
	/** Four-step demo enquiry. Answers stay on this page and are cleared at the end. */
	function initInspection(root) {
		const form = one("[data-form]", root);
		const steps = all("[data-step]", form);
		const labels = all("[data-label]", root);
		const boxes = all("[name=home]", form);
		const back = one("[data-back]", form);
		const next = one("[data-next-step]", form);
		const done = one("[data-done]", root);
		const side = one(".book-side", root);
		let step = 0;
		one("[data-days]", form).replaceChildren(...upcoming().map((d) => {
			const label = make("label");
			label.append(Object.assign(document.createElement("input"), {
				type: "radio",
				name: "day",
				value: d
			}), make("span", day(d, "short")));
			return label;
		}));
		const get = (k) => String(new FormData(form).get(k) ?? "").trim();
		const homes = () => boxes.filter((b) => b.checked);
		const when = () => get("day") ? day(get("day"), "long") + (get("time") ? `, ${get("time").charAt(0).toLowerCase()}${get("time").slice(1)}` : "") : "";
		const summary = () => {
			const picked = homes();
			boxes.forEach((b) => b.disabled = !b.checked && picked.length >= MAX);
			one("[data-chosen]", root).replaceChildren(...picked.length ? picked.map((b) => {
				const li = make("li");
				const img = one("img", b.parentElement).cloneNode();
				const p = make("p");
				p.append(make("strong", b.dataset.title), make("span", b.dataset.place));
				li.append(img, p);
				return li;
			}) : [make("li", "No homes chosen yet")]);
			one("[data-when]", root).textContent = when() ? `${when()}. ${get("visit")}.` : "No day chosen yet";
		};
		const show = (to, focus = true) => {
			const swap = () => {
				step = to;
				steps.forEach((s, i) => s.hidden = i !== step);
				labels.forEach((l, i) => {
					l.classList.toggle("past", i < step);
					if (i === step) l.setAttribute("aria-current", "step");
					else l.removeAttribute("aria-current");
				});
				back.hidden = step === 0;
				next.textContent = step === 3 ? "Send demo enquiry" : "Continue";
				if (step === 3) review();
				if (!focus) return;
				one("h2", steps[step]).focus({ preventScroll: true });
				one(".book-steps", root).scrollIntoView({
					block: "start",
					behavior: "instant"
				});
			};
			if (focus) transition(swap);
			else swap();
		};
		const review = () => {
			const rows = [
				[
					"Homes",
					homes().map((b) => b.dataset.title).join(", "),
					0
				],
				[
					"When",
					when(),
					1
				],
				[
					"Visit",
					get("visit"),
					1
				],
				[
					"Name",
					get("name"),
					2
				],
				[
					"Phone",
					get("phone"),
					2
				],
				[
					"Email",
					get("email"),
					2
				],
				[
					"Group",
					get("people"),
					2
				],
				[
					"Note",
					get("note"),
					2
				]
			];
			one("[data-review]", form).replaceChildren(...rows.filter(([, v]) => v).map(([k, v, at]) => {
				const row = make("div");
				const edit = Object.assign(make("button", "Change"), {
					type: "button",
					className: "link"
				});
				edit.setAttribute("aria-label", `Change ${k.toLowerCase()}`);
				edit.addEventListener("click", () => show(at));
				row.append(make("dt", k), make("dd", v), edit);
				return row;
			}));
		};
		const check = () => {
			const e = {};
			if (step === 0 && !homes().length) e.home = "Choose at least one home to continue.";
			if (step === 1 && !get("day")) e.day = "Choose a day.";
			if (step === 1 && !get("time")) e.time = "Choose a time of day.";
			if (step === 2 && !get("name")) e.name = "Enter a name.";
			if (step === 2 && get("phone").replace(/\D/g, "").length < 7) e.phone = "Enter a phone number with at least 7 digits.";
			if (step === 2 && get("email") && !emailOk(get("email"))) e.email = "Enter an email address, like name@example.com.";
			return e;
		};
		form.addEventListener("input", (e) => {
			const name = e.target.name;
			const error = form.querySelector(`[data-error="${name}"]`);
			if (error) error.textContent = "";
			all(`[name="${name}"]`, form).forEach((f) => f.removeAttribute("aria-invalid"));
			summary();
		});
		back.addEventListener("click", () => show(step - 1));
		form.addEventListener("submit", (e) => {
			e.preventDefault();
			if (!showErrors(form, check())) return;
			if (step < 3) return show(step + 1);
			const n = homes().length;
			one("[data-done-text]", done).textContent = `${get("name")}, your sample enquiry was for ${n === 1 ? homes()[0].dataset.title : `${n} homes`} on ${when()}.`;
			labels.forEach((l) => {
				l.classList.add("past");
				l.removeAttribute("aria-current");
			});
			form.reset();
			summary();
			form.hidden = side.hidden = true;
			done.hidden = false;
			one("h2", done).focus({ preventScroll: true });
			one(".book-steps", root).scrollIntoView({
				block: "start",
				behavior: "instant"
			});
		});
		one("[data-restart]", done).addEventListener("click", () => {
			done.hidden = true;
			form.hidden = side.hidden = false;
			show(0);
		});
		const chosen = boxes.find((b) => b.value === query().get("home"));
		if (chosen) {
			chosen.checked = true;
			chosen.parentElement.parentElement.prepend(chosen.parentElement);
		}
		summary();
		show(0, false);
	}
	// src/scripts/listings.ts
	/** Filters and sorting. Choices are mirrored in the address so a search can be shared. */
	function initListings(root) {
		const form = one("[data-filters]", root);
		const grid = one("[data-cards]", root);
		const cards = all("[data-card]", grid);
		const clears = all("[data-clear]", root);
		const start = query();
		all("select", form).forEach((s) => {
			const v = start.get(s.name);
			if (v && [...s.options].some((o) => o.value === v)) s.value = v;
		});
		const apply = () => {
			const v = Object.fromEntries([...new FormData(form)].map(([k, x]) => [k, String(x)]));
			const band = one("[name=price]", form).selectedOptions[0].dataset;
			const n = (el, k) => Number(el.dataset[k]);
			const sort = {
				"": (a, b) => n(a, "order") - n(b, "order"),
				low: (a, b) => n(a, "price") - n(b, "price"),
				high: (a, b) => n(b, "price") - n(a, "price"),
				size: (a, b) => n(b, "size") - n(a, "size")
			};
			let shown = 0;
			[...cards].sort(sort[v.sort]).forEach((el) => {
				const ok = (!v.city || el.dataset.city === v.city) && (!v.type || el.dataset.type === v.type) && n(el, "beds") >= Number(v.beds || 0) && (!v.price || n(el, "price") >= Number(band.from) && n(el, "price") <= Number(band.to));
				el.hidden = !ok;
				el.classList.remove("wait");
				if (ok) shown++;
				grid.append(el);
			});
			const active = [
				"city",
				"type",
				"beds",
				"price"
			].some((k) => v[k]);
			one("[data-count]", root).textContent = `${shown} sample ${shown === 1 ? "home" : "homes"}`;
			one("[data-empty]", root).hidden = shown > 0;
			clears[0].hidden = !active;
			const kept = new URLSearchParams(Object.entries(v).filter(([, x]) => x)).toString();
			if (!("previewQuery" in window)) history.replaceState(null, "", kept ? `?${kept}` : location.pathname);
		};
		let run = 0;
		const animate = () => {
			const mine = ++run;
			if (!calm()) cards.forEach((c, i) => c.style.viewTransitionName = `card-${i}`);
			transition(apply).then(() => {
				if (mine === run) cards.forEach((c) => c.style.viewTransitionName = "");
			});
		};
		form.addEventListener("change", animate);
		form.addEventListener("submit", (e) => e.preventDefault());
		clears.forEach((b) => b.addEventListener("click", () => {
			form.reset();
			animate();
			one("select", form).focus();
		}));
		if ([...start.keys()].length) apply();
	}
	// src/scripts/page.ts
	/** Scroll reveals. Content is only hidden once this script is running. */
	function initReveals() {
		if (calm() || !("IntersectionObserver" in window)) return;
		const io = new IntersectionObserver((entries) => entries.forEach((e) => {
			if (!e.isIntersecting) return;
			e.target.classList.remove("wait");
			io.unobserve(e.target);
		}), { rootMargin: "0px 0px -8% 0px" });
		all("[data-reveal]").forEach((el) => {
			if (el.getBoundingClientRect().top > innerHeight) {
				el.classList.add("wait");
				io.observe(el);
			}
		});
	}
	/** One neighbourhood open at a time, with its photo beside it. */
	function initAreas(root) {
		const buttons = all("[data-area]", root);
		const photos = all(".area-photos img", root);
		buttons.forEach((b, i) => b.addEventListener("click", () => buttons.forEach((o, n) => {
			o.setAttribute("aria-expanded", String(n === i));
			o.closest("li").classList.toggle("on", n === i);
			photos[n].classList.toggle("on", n === i);
		})));
	}
	function initContact(form) {
		const done = one("[data-done]", form.parentElement);
		const home = one("[name=home]", form);
		const asked = query().get("home");
		if (asked && [...home.options].some((o) => o.value === asked)) home.value = asked;
		form.addEventListener("submit", (e) => {
			e.preventDefault();
			const v = Object.fromEntries([...new FormData(form)].map(([k, x]) => [k, String(x).trim()]));
			const errors = {};
			if (!v.name) errors.name = "Enter a name.";
			if (!emailOk(v.email)) errors.email = "Enter an email address, like name@example.com.";
			if (!v.message) errors.message = "Write a short message.";
			if (!showErrors(form, errors)) return;
			form.reset();
			form.hidden = true;
			done.hidden = false;
			one("h2", done).focus();
		});
		one("[data-restart]", done).addEventListener("click", () => {
			done.hidden = true;
			form.hidden = false;
			one("input", form).focus();
		});
	}
	/** Everything that depends on the current page's content. */
	function initPage() {
		initReveals();
		all("[data-areas]").forEach(initAreas);
		all("[data-listings]").forEach(initListings);
		all("[data-gallery]").forEach(initGallery);
		all("[data-inspection]").forEach(initInspection);
		all("[data-planner]").forEach(initPlanner);
		all("[data-checklist]").forEach(initChecklist);
		all("[data-contact]").forEach(initContact);
		all("[data-card]").forEach((card) => one("a", card).addEventListener("click", () => {
			one("[data-morph]", card).style.viewTransitionName = "home-photo";
		}));
	}
	// src/scripts/assistant.ts
	const START = [
		"Homes in Lagos",
		"3 bedrooms under ₦200m",
		"How do I book an inspection?",
		"Is Habitat a real company?"
	];
	const CITIES = [
		[/\blagos\b/, "Lagos"],
		[/\b(abuja|fct)\b/, "Abuja"],
		[/\b(port ?harcourt|ph ?city|phc?)\b/, "Port Harcourt"],
		[/\bibadan\b/, "Ibadan"]
	];
	const AREAS = [
		[/\blekki\b/, "Lekki Phase 1"],
		[/\bikoyi\b/, "Ikoyi"],
		[/\bguzape\b/, "Guzape"],
		[/\bkatampe\b/, "Katampe Extension"],
		[/\bbodija\b/, "Bodija"],
		[/\b(new )?gra\b/, "New GRA"]
	];
	const ELSEWHERE = /\b(ajah|victoria island|vi|ikeja|yaba|surulere|epe|magodo|banana island|maitama|asokoro|gwarinpa|wuse|enugu|kano|kaduna|benin|warri|calabar|uyo|owerri|abeokuta|jos|asaba|ilorin|akure|london|dubai|accra)\b/;
	const TYPES = [
		[/\b(apartments?|flats?|studios?|condos?)\b/, ["Apartment"]],
		[/\bsemi[- ]?detached\b/, ["Semi-detached"]],
		[/\bterraced?s?\b/, ["Terrace"]],
		[/\bbungalows?\b/, ["Bungalow"]],
		[/\b(duplex(es)?|maisonettes?)\b/, ["Detached", "Semi-detached"]],
		[/\b(detached|villas?|mansions?)\b/, ["Detached"]]
	];
	const FEATURES = [
		[/\bpool\b/, "pool"],
		[/\bgardens?\b/, "garden"],
		[/\bbalcon(y|ies)\b/, "balcon"],
		[/\bcourtyards?\b/, "court"],
		[/\bterrace garden\b/, "terrace"]
	];
	const WORDS = {
		one: 1,
		two: 2,
		three: 3,
		four: 4,
		five: 5,
		six: 6
	};
	const list = (xs, join = "and") => xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${join} ${xs.at(-1)}`;
	const beds = (n) => `${n} ${n === 1 ? "bedroom" : "bedrooms"}`;
	const clean = (s) => s.toLowerCase().replace(/[’']/g, "").replace(/₦|\bngn\b|\bn(?=\d)/g, "").replace(/(\d),(?=\d{3})/g, "$1").replace(/\b(one|two|three|four|five|six)(?=[ -]?(bed|room|br\b))/g, (w) => String(WORDS[w]));
	const money = (n, unit = "") => {
		const v = Number(n);
		if (/^(b|bn|billion)$/.test(unit)) return v * 1e9;
		return unit || v < 1e4 ? v * 1e6 : v;
	};
	const AMOUNT = String.raw`(\d+(?:\.\d+)?) ?(bn|billion|b|million|mil|m)?\b(?![ -]*(?:\+ ?)?(?:bed|room|br\b))`;
	function readWish(q) {
		const w = {};
		w.city = CITIES.find(([m]) => m.test(q))?.[1];
		w.area = AREAS.find(([m]) => m.test(q))?.[1];
		w.types = TYPES.find(([m]) => m.test(q))?.[1];
		w.feature = FEATURES.find(([m]) => m.test(q))?.[1];
		const room = q.match(/(\d+) ?(\+|or more|plus)?[ -]*(?:bed|room|br\b)/);
		if (room) {
			w.beds = Number(room[1]);
			w.plus = !!room[2] || /\b(at least|minimum|more than)\b[^.]{0,6}\d+ ?[ -]?(bed|room|br\b)/.test(q);
		}
		const span = q.match(new RegExp(`(\\d+(?:\\.\\d+)?) ?(bn|billion|b|million|mil|m)? ?(?:to|-|and) ?${AMOUNT}`));
		const under = q.match(new RegExp(`(?:under|below|less than|up to|max(?:imum)?(?: of)?|within|budget(?: is| of)?|have|afford|around|about) (?:of )?${AMOUNT}`));
		const over = q.match(new RegExp(`(?:over|above|more than|from|at least) ${AMOUNT}`));
		if (span && (span[2] || span[4])) {
			w.min = money(span[1], span[2] || span[4]);
			w.max = money(span[3], span[4]);
		} else if (under) w.max = money(under[1], under[2]);
		else if (over) w.min = money(over[1], over[2]);
		else {
			const bare = q.match(/(\d+(?:\.\d+)?) ?(bn|billion|million|mil|m)\b/);
			if (bare) w.max = money(bare[1], bare[2]);
		}
		if (/\b(cheap|cheapest|lowest|affordable|least expensive)\b/.test(q)) w.sort = "low";
		if (/\b(most expensive|priciest|luxury|luxurious|premium|high[- ]end)\b/.test(q)) w.sort = "high";
		if (/\b(big|bigger|biggest|largest|spacious)\b/.test(q)) w.sort = "size";
		return Object.fromEntries(Object.entries(w).filter(([, v]) => v !== void 0 && v !== false));
	}
	const fits = (h, w) => (!w.city || h.city === w.city) && (!w.area || h.area === w.area) && (!w.types || w.types.includes(h.type)) && (!w.beds || (w.plus ? h.beds >= w.beds : h.beds === w.beds)) && (!w.max || h.price <= w.max) && (!w.min || h.price >= w.min) && (!w.feature || `${h.title} ${h.summary} ${h.features.join(" ")}`.toLowerCase().includes(w.feature));
	const NAMES = {
		Apartment: ["apartment", "apartments"],
		Terrace: ["terrace", "terraces"],
		"Semi-detached": ["semi-detached home", "semi-detached homes"],
		Detached: ["detached home", "detached homes"],
		Bungalow: ["bungalow", "bungalows"]
	};
	const EXTRAS = {
		pool: "a pool",
		garden: "a garden",
		balcon: "a balcony",
		court: "a courtyard"
	};
	/** "sample apartments with 3 bedrooms in Abuja, up to ₦160,000,000" */
	const say = (w, n) => {
		const many = n === 1 ? 0 : 1;
		const noun = !w.types ? ["home", "homes"][many] : w.types.length > 1 ? ["duplex", "duplexes"][many] : NAMES[w.types[0]][many];
		const having = [w.beds && (w.plus ? `${w.beds} or more bedrooms` : beds(w.beds)), w.feature && EXTRAS[w.feature]].filter(Boolean);
		const place = w.area ?? w.city;
		const cost = w.min && w.max ? `, ${naira(w.min)} to ${naira(w.max)}` : w.max ? `, up to ${naira(w.max)}` : w.min ? `, from ${naira(w.min)}` : "";
		return `sample ${noun}${having.length ? ` with ${list(having)}` : ""}${place ? ` in ${place}` : ""}${cost}`;
	};
	/** Fixed answers, checked in order. Those marked `first` win even when the question also names a home or a place. */
	const TOPICS = [
		{
			first: true,
			ask: /\b(real (company|business|homes?|listings?|estate company|person)|habitat real|really exist|fake|fictional|legit|scam|genuine)\b/,
			text: "No. Habitat is a fictional company in a demo concept by Em & A Studios. Every home, price, address and testimonial here is a placeholder, and nothing is for sale.",
			links: [{ key: "about" }],
			next: ["What can you do?", "Homes in Abuja"]
		},
		{
			first: true,
			ask: /\b(are you|you a|is this|talk to|speak to|speak with|chat with)\b.*\b(ai|bot|robot|human|person|agent|chatgpt|claude)\b/,
			text: "I’m a demo assistant, not a person, and nobody is reading along. I look things up in the sample listings and buying guide on this site, and nothing you type leaves your browser.",
			next: ["What can you do?", "Homes in Lagos"]
		},
		{
			first: true,
			ask: /\b(available|availability|still on|reserve|reservation|deposit|buy (it|this|now)|make an offer|negotia\w+|discount|last price)\b/,
			text: "Nothing here can be bought or reserved, because every home is a sample. On a real site, this is where a sales adviser would confirm availability and price.",
			links: [{ key: "listings" }],
			next: ["How do I book an inspection?", "What should I check before paying?"]
		},
		{
			first: true,
			ask: /\b(invest\w*|roi|returns?|yield|appreciat\w+|resale|rental income|profit|guarantee\w*)\b/,
			text: "I can’t predict returns or say whether a property is a good investment, and Habitat’s homes are only samples. For a real purchase, speak to an independent adviser and your own property lawyer.",
			links: [{ key: "guide" }],
			next: ["What documents should I ask for?", "What extra costs should I plan for?"]
		},
		{
			first: true,
			ask: /\b(mortgages?|loans?|instal\w*|payment plans?|pay (monthly|small|in parts)|financ\w+|nhf)\b/,
			text: "This demo has no payment plans or lending. The cost planner can show how extra costs add to a price, and a real buyer would ask their bank about a mortgage.",
			links: [{ key: "planner" }],
			next: ["What extra costs should I plan for?", "Homes under ₦100m"]
		},
		{
			first: true,
			ask: /\b(documents?|title|c ?of ?o|certificate|consent|deed|survey|excision|gazette|lawyer|legal|land registry|verify)\b/,
			text: "The guide explains six papers buyers often hear about: Certificate of Occupancy, Governor’s Consent, Deed of Assignment, survey plan, excision and gazette, and building plan approval. Have your own lawyer check them before you pay.",
			links: [{ key: "documents" }],
			next: ["What extra costs should I plan for?", "What should I check at an inspection?"]
		},
		{
			first: true,
			ask: /\b(extra costs?|other costs?|hidden|fees?|agency|stamp duty|legal costs?|total cost|budget for|plan for)\b/,
			text: "Plan for legal work, agency, consent, stamp duty and registration, then survey, moving and first repairs. The planner lets you try your own percentages. They are examples, not quotes.",
			links: [{ key: "planner" }],
			next: ["What documents should I ask for?", "Homes under ₦100m"]
		},
		{
			first: true,
			ask: /\b(checklist|look out for|check (at|on|during|before)|should i check|inspect for|before (paying|i pay))\b/,
			text: "Run the taps, open every window, look for damp and cracks, and ask where rainwater goes. Before paying, have a lawyer check the title and a surveyor check the plot. There is a checklist you can tick off.",
			links: [{ key: "checklist" }, { key: "documents" }],
			next: ["How do I book an inspection?", "What documents should I ask for?"]
		},
		{
			first: true,
			ask: /\b(buying process|how (do|can|to) (i )?buy|steps|first[- ]time|where do i start|buying guide|advice)\b/,
			text: "The guide covers seven steps: set a budget, choose the area, inspect, check title and survey, read the agreement, pay traceably, then register and move in.",
			links: [{ key: "guide" }],
			next: ["What documents should I ask for?", "What extra costs should I plan for?"]
		},
		{
			first: true,
			ask: /\b(rent|renting|rental|lease|short ?let|airbnb)\b/,
			text: "The sample homes are all shown as homes to buy, so there is nothing to rent here.",
			links: [{ key: "listings" }],
			next: START
		},
		{
			first: true,
			ask: /\b(sell my|selling my|list my|land for sale|plots?|commercial|office space|shops?)\b/,
			text: "This demo only covers finished and planned homes. It has no land, commercial space or service for sellers.",
			links: [{ key: "listings" }],
			next: START
		},
		{
			ask: /\b(contact|email|e-mail|phone|call|whatsapp|office|address of habitat|opening hours|open(ing)? (time|hours)|reach you)\b/,
			text: "The Contact page has a sample form and placeholder details. The address, email and phone number are not real, and the form sends nothing.",
			links: [{ key: "contact" }],
			next: ["How do I book an inspection?", "Homes in Lagos"]
		},
		{
			first: true,
			ask: /\b(projects?|developments?|estates?|odo court|ridge house|palm yard|arch terrace)\b/,
			text: "There are four fictional developments: Odo Court in Lekki, Ridge House in Katampe Extension, Palm Yard in Bodija and Arch Terrace in New GRA.",
			links: [{ key: "projects" }],
			next: ["Homes in Abuja", "Homes in Ibadan"]
		},
		{
			ask: /\b(what can you|what do you|can you help|help me$|^help|how does this work)\b/,
			text: "I can find sample homes by city, price, bedrooms or type, tell you about any one of them, explain the buying guide and open the inspection form. Try “4 bedrooms in Lagos under 200m”.",
			next: START
		},
		{
			ask: /\b(thanks|thank you|cheers|bye|goodbye)\b|^(ok|okay|great|nice|cool)\W*$/,
			text: "You’re welcome. I’m on every page if you think of something else.",
			next: START
		},
		{
			ask: /^\W*(hi|hello|hey|good (morning|afternoon|evening)|how far|how are you)\b/,
			text: "Hello. Tell me a city, a budget or how many bedrooms you need, and I’ll look through the sample homes.",
			next: START
		}
	];
	function answer(raw, homes, memory) {
		const q = clean(raw).trim();
		const get = (id) => homes.find((h) => h.id === id);
		const reply = (text, more = {}) => ({
			text,
			next: START,
			memory,
			...more
		});
		if (/\S+@\S+\.\S+/.test(q) || /(\+?234|\b0)[ -]?[789]\d([ -]?\d){8}\b/.test(q)) return reply("Please don’t share personal details here. This is a demo, so nobody will contact you. Your message stays in this browser tab, and “Start again” clears it.", { next: START });
		const named = homes.find((h) => q.includes(h.title.toLowerCase()));
		const pointed = /\b(it|its|this|that|this one|that one|the (home|house|price|place))\b/.test(q) || /^(how much|price|book|size|parking|features?|bedrooms?|more details)\b/.test(q);
		const wish = readWish(q);
		const wants = Object.keys(wish).length > 0;
		const books = /\b(book|booking|inspect(ion)?s?|viewing|visit|tour|appointment|schedule|see it)\b/.test(q);
		const topic = TOPICS.find((t) => t.ask.test(q));
		const about = named ?? (pointed && !wants ? get(memory.home) : void 0);
		if (topic && (topic.first || !(named || wants || books))) return reply(topic.text, {
			links: topic.links,
			next: topic.next
		});
		if (books) {
			const links = [{ key: about ? `book:${about.id}` : "book" }];
			return reply(`${about ? `I’ll open the form with ${about.title} already chosen. ` : "Choose up to three homes, then a day, then your details, and review it all before you finish. "}It’s a demo form, so no visit is booked and nothing is sent.`, {
				links,
				next: ["What should I check at an inspection?", about ? `Tell me about ${about.title}` : "Homes in Lagos"],
				memory: {
					...memory,
					home: about?.id ?? memory.home
				}
			});
		}
		if (about) {
			const h = about;
			const kept = {
				...memory,
				home: h.id
			};
			const links = [{ key: `book:${h.id}` }];
			const next = [
				`How big is ${h.title}?`,
				`What features does ${h.title} have?`,
				`Similar homes in ${h.city}`
			].filter((n) => clean(n) !== q);
			const tell = (text) => reply(text, {
				homes: [h.id],
				links,
				next,
				memory: kept
			});
			if (/\b(how much|price|cost)\b/.test(q)) return tell(`${h.title} has a sample price of ${naira(h.price)}. It’s a placeholder, not an offer.`);
			if (/\b(big|size|large|square|sqm|m2)\b/.test(q)) return tell(`${h.title} is shown at ${h.size} m², with ${beds(h.beds)} and ${h.baths} ${h.baths === 1 ? "bathroom" : "bathrooms"}.`);
			if (/\b(park|parking|cars?)\b/.test(q)) return tell(`${h.title} has ${h.parking} parking ${h.parking === 1 ? "space" : "spaces"}.`);
			if (/\b(where|location|address)\b/.test(q)) return tell(`${h.title} is set in ${h.area}, ${h.city}. The street address is a placeholder.`);
			if (/\b(ready|finished|completed|stage|when|built)\b/.test(q)) return tell(`${h.title} is marked “${h.stage}”, which is a sample status.`);
			if (/\b(features?|amenities|have|include)\b/.test(q)) return tell(`${h.title} lists ${list(h.features.map((f) => f.charAt(0).toLowerCase() + f.slice(1)))}.`);
			return tell(`${h.summary} It’s ${/^[aeiou]/.test(NAMES[h.type][0]) ? "an" : "a"} ${NAMES[h.type][0]} in ${h.area}, ${h.city}, with ${beds(h.beds)} and ${h.size} m². The sample price is ${naira(h.price)}.`);
		}
		const cheaper = /\b(cheaper|less expensive|lower price|too (expensive|much|high))\b/.test(q);
		const follows = cheaper || /^(and|what about|how about|only|with|in|under|below|over|bigger|show (me )?(more|others))\b/.test(q);
		if (cheaper && memory.shown?.length) {
			const low = Math.min(...memory.shown.map((id) => get(id)?.price ?? 1e400));
			const w = {
				...memory.wish,
				max: low - 1e6,
				min: void 0,
				sort: "low",
				cut: true
			};
			if (homes.some((h) => fits(h, w))) return search(w);
			const { city, area, ...rest } = w;
			if ((city || area) && homes.some((h) => fits(h, rest))) return search(rest, `Nothing cheaper matches in ${area ?? city}. `);
			return reply(`Those are the lowest sample prices for that search. The lowest one shown is ${naira(low)}.`, { next: ["Homes under ₦100m", "Homes in Ibadan"] });
		}
		if (cheaper) return search({ sort: "low" });
		const elsewhere = q.match(ELSEWHERE)?.[0];
		if (elsewhere && !wish.city && !wish.area) return reply(`There are no sample homes in ${elsewhere === "vi" ? "Victoria Island" : elsewhere.replace(/\b\w/g, (c) => c.toUpperCase())}. This demo covers Lagos, Abuja, Port Harcourt and Ibadan.`, {
			links: [{ key: "listings" }],
			next: [
				"Homes in Lagos",
				"Homes in Abuja",
				"Homes in Port Harcourt",
				"Homes in Ibadan"
			]
		});
		if (wants) {
			const old = follows ? { ...memory.wish } : {};
			if (wish.city || wish.area) {
				delete old.city;
				delete old.area;
			}
			if (wish.max || wish.min || old.cut) {
				delete old.max;
				delete old.min;
				delete old.cut;
			}
			if (wish.beds) delete old.plus;
			return search({
				...old,
				...wish
			});
		}
		if (/\b(how much|prices?|costs?)\b/.test(q)) {
			const prices = homes.map((h) => h.price);
			return reply(`Sample prices here run from ${naira(Math.min(...prices))} to ${naira(Math.max(...prices))}. Which home or city would you like to look at?`, {
				links: [{ key: "listings" }],
				next: [
					"Cheapest home",
					"Homes in Lagos",
					"Homes in Abuja",
					"What extra costs should I plan for?"
				]
			});
		}
		if (/\b(homes?|houses?|listings?|propert(y|ies)|show me|looking for|options|browse)\b/.test(q)) return search({});
		return reply("I don’t have an answer for that. I can search the sample homes or explain the buying guide, so try one of these.", { links: [{ key: "contact" }] });
		function search(w, lead = "") {
			const order = {
				low: (a, b) => a.price - b.price,
				high: (a, b) => b.price - a.price,
				size: (a, b) => b.size - a.size
			};
			const sorted = (x) => {
				const f = homes.filter((h) => fits(h, x));
				return x.sort ? f.sort(order[x.sort]) : f;
			};
			let used = w;
			let found = sorted(w);
			let text = "";
			if (!found.length) {
				const hit = [
					[
						!!w.beds && !w.plus,
						{
							...w,
							plus: true
						},
						`with ${w.beds} or more bedrooms`
					],
					[
						!!w.feature,
						{
							...w,
							feature: void 0
						},
						"without that feature"
					],
					[
						!!w.types,
						{
							...w,
							types: void 0
						},
						"of any type"
					],
					[
						!!w.area,
						{
							...w,
							area: void 0,
							city: homes.find((h) => h.area === w.area)?.city
						},
						"in the wider city"
					],
					[
						!!w.beds,
						{
							...w,
							beds: void 0,
							plus: void 0
						},
						"with a different number of bedrooms"
					],
					[
						!!(w.max || w.min),
						{
							...w,
							max: void 0,
							min: void 0,
							sort: w.max ? "low" : "high"
						},
						"outside that price"
					],
					[
						!!w.city,
						{
							...w,
							city: void 0
						},
						"in other cities"
					],
					[
						!!(w.city || w.area),
						{
							city: w.city,
							area: w.area
						},
						"in the same place"
					],
					[
						!!w.max,
						{
							max: w.max,
							sort: "high"
						},
						"within that price"
					]
				].find(([on, x]) => on && sorted(x).length);
				if (!hit) return reply(`There are no ${say(w, 0)}. Try changing the price or the city.`, {
					links: [{ key: "listings" }],
					next: START
				});
				used = hit[1];
				found = sorted(used);
				text = `There are no ${say(w, 0)}. The closest I have ${found.length === 1 ? "is this one" : "are these"}, ${hit[2]}.`;
			} else text = `${lead}I found ${found.length} ${say(w, found.length)}${w.sort && found.length > 1 ? `, ${{
				low: "lowest sample price first",
				high: "highest sample price first",
				size: "largest first"
			}[w.sort]}` : ""}.${found.length > 3 ? " Here are three." : ""}`;
			const shown = found.slice(0, 3);
			const city = used.city ?? homes.find((h) => h.area === used.area)?.city;
			const filters = new URLSearchParams({
				...city && { city },
				...used.types?.length === 1 && { type: used.types[0] }
			}).toString();
			const next = [
				...shown.length > 1 ? ["Anything cheaper?"] : [],
				`Tell me about ${shown[0].title}`,
				city ? `Homes in ${city === "Lagos" ? "Abuja" : "Lagos"}` : "Homes in Lagos"
			];
			return reply(text, {
				homes: shown.map((h) => h.id),
				links: [{
					key: "listings",
					query: filters,
					label: city ? `All listings in ${city}` : void 0
				}],
				next,
				memory: {
					home: shown.length === 1 ? shown[0].id : void 0,
					wish: used,
					shown: shown.map((h) => h.id)
				}
			});
		}
	}
	// src/scripts/chat.ts
	const KEY = "habitat-demo-chat";
	const fresh = () => ({
		open: false,
		next: START,
		memory: {},
		lines: [{ text: "Hello. I can search the sample homes and explain the buying guide. What are you looking for?" }]
	});
	/** Chat panel, on every page. The conversation is kept in this browser tab only. */
	function initChat() {
		const root = one("[data-chat]");
		const get = (name) => one(`[data-chat-${name}]`, root);
		const panel = get("panel");
		const opener = get("open");
		const log = get("log");
		const quick = get("quick");
		const form = get("form");
		const input = one("input", form);
		const parts = get("parts").content;
		const cards = new Map(all("[data-home]", parts).map((a) => [JSON.parse(a.dataset.home).id, a]));
		const homes = [...cards.values()].map((a) => JSON.parse(a.dataset.home));
		let wait = 0;
		let state = fresh();
		try {
			state = {
				...state,
				...JSON.parse(sessionStorage.getItem(KEY) || "{}")
			};
		} catch {}
		const save = () => {
			try {
				sessionStorage.setItem(KEY, JSON.stringify({
					...state,
					lines: state.lines.slice(-30)
				}));
			} catch {}
		};
		const end = () => {
			log.scrollTop = log.scrollHeight;
		};
		const leave = (a) => {
			a.addEventListener("click", () => {
				if (innerWidth < 900 || a.href.includes("book-an-inspection")) toggle(false, false);
			});
			return a;
		};
		const link = ({ key, label, query }) => {
			const a = one(`[data-link="${key}"]`, parts).cloneNode(true);
			if (label) a.textContent = label;
			if (query && a.getAttribute("href").startsWith("#")) a.dataset.query = query;
			else if (query) a.setAttribute("href", `${a.getAttribute("href")}?${query}`);
			return leave(a);
		};
		const draw = (line) => {
			const div = Object.assign(document.createElement("div"), { className: line.me ? "msg me" : "msg" });
			const p = document.createElement("p");
			p.append(Object.assign(document.createElement("span"), {
				className: "sr",
				textContent: line.me ? "You: " : "Assistant: "
			}), line.text);
			div.append(p, ...(line.homes ?? []).filter((id) => cards.has(id)).map((id) => leave(cards.get(id).cloneNode(true))));
			if (line.links?.length) {
				const row = Object.assign(document.createElement("div"), { className: "msg-links" });
				row.append(...line.links.map(link));
				div.append(row);
			}
			log.append(div);
			return div;
		};
		const drawQuick = () => quick.replaceChildren(...state.next.slice(0, 4).map((text) => {
			const b = Object.assign(document.createElement("button"), {
				type: "button",
				textContent: text
			});
			b.addEventListener("click", () => {
				ask(text);
				(matchMedia("(pointer: coarse)").matches ? log : input).focus({ preventScroll: true });
			});
			return b;
		}));
		function toggle(open, focus = true) {
			state.open = open;
			panel.hidden = !open;
			root.classList.toggle("is-open", open);
			opener.setAttribute("aria-expanded", String(open));
			if (open) end();
			if (focus) (open ? input : opener).focus({ preventScroll: true });
			save();
		}
		function ask(text) {
			if (wait) return;
			const here = homes.find((h) => h.title === document.querySelector("main h1")?.textContent?.trim())?.id;
			const { next, memory, ...line } = answer(text, homes, {
				...state.memory,
				home: state.memory.home ?? here
			});
			draw({
				me: true,
				text
			});
			state = {
				...state,
				next,
				memory,
				lines: [
					...state.lines,
					{
						me: true,
						text
					},
					line
				]
			};
			save();
			log.classList.add("typing");
			end();
			wait = setTimeout(() => {
				wait = 0;
				log.classList.remove("typing");
				const div = draw(line);
				drawQuick();
				log.scrollTop = Math.min(log.scrollHeight, div.offsetTop - log.offsetTop - 64);
			}, calm() ? 0 : 450);
		}
		opener.addEventListener("click", () => toggle(true));
		get("close").addEventListener("click", () => toggle(false));
		get("reset").addEventListener("click", () => {
			clearTimeout(wait);
			wait = 0;
			state = {
				...fresh(),
				open: true
			};
			log.classList.remove("typing");
			log.replaceChildren();
			state.lines.forEach(draw);
			drawQuick();
			save();
			input.focus({ preventScroll: true });
		});
		panel.addEventListener("keydown", (e) => {
			if (e.key === "Escape") {
				e.stopPropagation();
				toggle(false);
			}
		});
		form.addEventListener("submit", (e) => {
			e.preventDefault();
			const text = input.value.trim();
			if (!text || wait) return;
			input.value = "";
			ask(text);
		});
		state.lines.forEach(draw);
		drawQuick();
		if (state.open && innerWidth >= 900) toggle(true, false);
	}
	// ../out/tmp/live.ts
	initShell();
	initPage();
	initChat();
})();
