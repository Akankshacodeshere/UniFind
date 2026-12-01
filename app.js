/* ==========================================================
   UniFind – app.js
   Everything runs in the browser. Data is kept in localStorage.

   Sections
     1. Setup & helper functions
     2. Storage (load / save)
     3. Filtering, sorting & drawing the board
     4. The live feed (Twitter-style)
     5. Detail pop-up (contact, resolve, delete, report)
     6. Post form (validation + photo resize)
     7. Page wiring (menu, search, scroll animations, toast)
   ========================================================== */
(function () {
  "use strict";

  /* ---------- 1. Setup & helper functions ---------- */
  var CFG = window.UNIFIND_CONFIG;

  // Names of the things we keep in localStorage
  var KEYS = {
    posts: "unifind.posts.v1",
    saved: "unifind.saved.v1",
    owner: "unifind.owner.v1"
  };

  var TYPE_LABEL = { lost: "Lost", found: "Found", borrow: "Borrow", offer: "Offer", study: "Study" };
  var TYPE_EMOJI = { lost: "🔍", found: "🙌", borrow: "🤝", offer: "🎁", study: "📚" };

  var CATEGORY_LABEL = {
    electronics: "Electronics",
    accessories: "Accessories",
    study: "Study material",
    books: "Books and notes",
    essentials: "Everyday essentials",
    other: "Other"
  };

  // Placeholder text in the form changes with the chosen type
  var FORM_HINTS = {
    lost:   { title: "e.g. Black earbuds case",      desc: "What does it look like? Any sticker, scratch or mark that proves it's yours." },
    found:  { title: "e.g. Blue steel water bottle", desc: "Describe it, but keep one detail back so the real owner can prove it." },
    borrow: { title: "e.g. Scientific calculator",   desc: "What do you need, for how long, and when will you return it?" },
    offer:  { title: "e.g. Spare umbrella",          desc: "What can you lend or give away? Mention the condition and any rules." },
    study:  { title: "e.g. Data Structures notes",   desc: "What does it cover, and how will you share it (PDF, notebook, link)?" }
  };

  // Shortcut for document.querySelector / querySelectorAll
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  // Stops user text from being treated as HTML (so nobody can inject <script>)
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  // Only allow real image data URLs as photo sources
  function safePhoto(src) {
    return typeof src === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(src) ? src : "";
  }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  // "today", "yesterday", "3 days ago" ...
  function timeAgo(iso) {
    var parts = String(iso).split("-");
    if (parts.length !== 3) return iso;
    var then = new Date(+parts[0], +parts[1] - 1, +parts[2]);
    var now = new Date();
    var start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var days = Math.round((start - then) / 86400000);
    if (days <= 0) return "today";
    if (days === 1) return "yesterday";
    if (days < 30) return days + " days ago";
    return then.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  }

  function newId() {
    return "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  // Do we need to skip animations? (a device setting some people turn on)
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- 2. Storage ---------- */
  function load(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false; // storage full or blocked
    }
  }

  // A random id that marks which notes were posted from this browser
  var ownerId = load(KEYS.owner, null);
  if (!ownerId) {
    ownerId = "u" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    save(KEYS.owner, ownerId);
  }

  // First visit: fill the board with the sample notes from data.js
  var posts = load(KEYS.posts, null);
  if (!Array.isArray(posts)) {
    posts = window.UNIFIND_SEED(ownerId);
    save(KEYS.posts, posts);
  }

  var savedIds = new Set(load(KEYS.saved, []));

  /* ---------- 3. Filtering, sorting & drawing the board ---------- */
  var state = {
    type: "all",
    category: "all",
    q: "",
    sort: "recent",
    showResolved: false,
    savedOnly: false
  };

  var el = {
    grid: $("#grid"),
    empty: $("#empty"),
    resultCount: $("#result-count"),
    heroFeed: $("#hero-feed"),
    search: $("#search"),
    heroQ: $("#hero-q"),
    category: $("#category"),
    sort: $("#sort"),
    showResolved: $("#show-resolved"),
    savedOnly: $("#saved-only"),
    savedToggle: $("#saved-toggle"),
    savedCount: $("#saved-count")
  };

  // Does a note pass the current filters?
  function matches(p, ignoreType) {
    if (!ignoreType && state.type !== "all" && p.type !== state.type) return false;
    if (state.category !== "all" && p.category !== state.category) return false;
    if (!state.showResolved && p.resolved) return false;
    if (state.savedOnly && !savedIds.has(p.id)) return false;

    if (state.q) {
      var hay = [p.title, p.description, p.location, CATEGORY_LABEL[p.category], TYPE_LABEL[p.type]]
        .join(" ").toLowerCase();
      // every word typed must appear somewhere in the note
      var words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
      for (var i = 0; i < words.length; i++) {
        if (hay.indexOf(words[i]) === -1) return false;
      }
    }
    return true;
  }

  function sortFn(a, b) {
    var byDate = a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
    if (byDate === 0) byDate = a.createdAt - b.createdAt;
    return state.sort === "oldest" ? byDate : -byDate;
  }

  function newestFirst(a, b) { return b.createdAt - a.createdAt; }

  // HTML for one note card on the board
  function cardHTML(p) {
    var photo = safePhoto(p.photo);
    var isSaved = savedIds.has(p.id);

    return '' +
      '<article class="card t-' + p.type + (p.resolved ? " is-resolved" : "") + '" data-open="' + esc(p.id) + '">' +
        '<div class="card-media">' +
          (photo
            ? '<img class="card-photo" src="' + photo + '" alt="" loading="lazy">'
            : '<span class="card-emoji" aria-hidden="true">' + TYPE_EMOJI[p.type] + '</span>') +
          '<span class="type-tag">' + TYPE_LABEL[p.type] + '</span>' +
          (p.resolved ? '<span class="resolved-flag">Resolved</span>' : "") +
          '<button type="button" class="save-btn" data-save="' + esc(p.id) + '" aria-pressed="' + isSaved + '" ' +
            'aria-label="Save note: ' + esc(p.title) + '">' + (isSaved ? "★" : "☆") + '</button>' +
        '</div>' +
        '<div class="card-body">' +
          '<h3>' + esc(p.title) + '</h3>' +
          '<p class="card-desc">' + esc(p.description) + '</p>' +
          '<ul class="card-meta">' +
            '<li>📍 ' + esc(p.location) + '</li>' +
            '<li>📅 ' + esc(timeAgo(p.date)) + '</li>' +
          '</ul>' +
        '</div>' +
        '<div class="card-foot">' +
          '<button type="button" class="btn btn-small" data-open="' + esc(p.id) + '">View details</button>' +
          '<span class="card-cat">' + esc(CATEGORY_LABEL[p.category] || p.category) + '</span>' +
        '</div>' +
      '</article>';
  }

  // Draw the board (called every time a filter changes)
  function render() {
    var list = posts.filter(function (p) { return matches(p, false); }).sort(sortFn);

    el.grid.innerHTML = list.map(cardHTML).join("");
    el.empty.hidden = list.length > 0;
    el.resultCount.textContent = list.length === 1 ? "1 note on the board" : list.length + " notes on the board";

    // Tab counts ignore the type filter, so each tab shows what you'd get by clicking it
    var counts = { all: 0, lost: 0, found: 0, borrow: 0, offer: 0, study: 0 };
    posts.forEach(function (p) {
      if (matches(p, true)) { counts.all++; counts[p.type]++; }
    });
    $$("[data-count]").forEach(function (node) { node.textContent = counts[node.dataset.count]; });

    // The "What do you need today?" cards show how many open notes each type has
    var open = { lost: 0, found: 0, borrow: 0, offer: 0, study: 0 };
    posts.forEach(function (p) { if (!p.resolved) open[p.type]++; });
    $$("[data-type-count]").forEach(function (node) { node.textContent = open[node.dataset.typeCount]; });

    $$("#tabs .tab").forEach(function (tab) {
      tab.setAttribute("aria-pressed", String(tab.dataset.type === state.type));
    });

    updateSavedUI();
  }

  function updateSavedUI() {
    // only count saved notes that still exist
    var n = posts.filter(function (p) { return savedIds.has(p.id); }).length;
    el.savedCount.textContent = n;
    el.savedToggle.setAttribute("aria-pressed", String(state.savedOnly));
    el.savedOnly.checked = state.savedOnly;
  }

  function toggleSave(id) {
    if (savedIds.has(id)) {
      savedIds["delete"](id);
      toast("Removed from saved");
    } else {
      savedIds.add(id);
      toast("Saved! Find it under ★ Saved at the top.");
    }
    save(KEYS.saved, Array.from(savedIds));

    if (state.savedOnly) {
      render();
    } else {
      // change the star in place so keyboard focus is not lost
      $$('[data-save="' + id + '"]').forEach(function (b) {
        b.setAttribute("aria-pressed", String(savedIds.has(id)));
        b.textContent = savedIds.has(id) ? "★" : "☆";
      });
      updateSavedUI();
    }
    if (currentId === id) renderDetail();
  }

  function resetFilters() {
    state.type = "all";
    state.category = "all";
    state.q = "";
    state.sort = "recent";
    state.showResolved = false;
    state.savedOnly = false;
    el.search.value = "";
    el.heroQ.value = "";
    el.category.value = "all";
    el.sort.value = "recent";
    el.showResolved.checked = false;
    render();
  }

  function scrollToBoard() {
    $("#board").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  }

  /* ---------- 4. The live feed (Twitter-style) ----------
     The hero shows the 4 newest notes like tweets. Every few seconds
     an older note "arrives" at the top, like a new notification.   */
  var FEED_SIZE = 4;
  var feedIds = [];     // ids of the notes shown in the feed, newest first
  var feedCursor = 0;   // keeps track of which note arrives next
  var bellCount = 0;    // number on the 🔔

  // The sentence shown in the tweet
  function tweetText(p) {
    var where = " (" + p.location + ")";
    if (p.type === "lost")   return "Lost: " + p.title + where + ". Anyone seen it?";
    if (p.type === "found")  return "Found: " + p.title + where + ". Is it yours?";
    if (p.type === "borrow") return "Need to borrow: " + p.title + where + ".";
    if (p.type === "offer")  return "Up for grabs: " + p.title + where + ".";
    return "Sharing: " + p.title + where + ".";
  }

  // "Riya Sharma" -> "@riyasharma"
  function handleOf(name) {
    return "@" + String(name).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 14);
  }

  // Draw the feed. newId = the note that should slide in (the others stay still).
  // On the first draw (isStart) all of them pop in one by one after the hero words.
  function renderFeed(newId, isStart) {
    var html = "";
    feedIds.forEach(function (id, i) {
      var p = posts.find(function (x) { return x.id === id; });
      if (!p) return;

      var animate = isStart || id === newId;
      var delay = isStart ? (1.5 + i * 0.35) : 0;

      html += '<li class="tweet t-' + p.type + (animate ? " is-new" : "") + '" data-open="' + esc(p.id) + '" ' +
          'style="--delay:' + delay + 's">' +
        '<span class="avatar" aria-hidden="true">' + esc(String(p.ownerName).charAt(0).toUpperCase()) + '</span>' +
        '<div class="tweet-main">' +
          '<p class="tweet-head"><strong>' + esc(p.ownerName) + '</strong>' +
            '<span class="handle">' + esc(handleOf(p.ownerName)) + '</span>' +
            '<span class="when">' + esc(timeAgo(p.date)) + '</span></p>' +
          '<p class="tweet-text">' + TYPE_EMOJI[p.type] + ' ' + esc(tweetText(p)) + '</p>' +
          '<p class="tweet-foot"><span class="type-tag">' + TYPE_LABEL[p.type] + '</span>' +
            '<button type="button" class="link-btn" data-open="' + esc(p.id) + '">View note</button></p>' +
        '</div>' +
      '</li>';
    });
    el.heroFeed.innerHTML = html;
  }

  // Put a note at the top of the feed
  function pushToFeed(id, countOnBell) {
    feedIds = feedIds.filter(function (x) { return x !== id; });
    feedIds.unshift(id);
    feedIds = feedIds.slice(0, FEED_SIZE);
    renderFeed(id, false);

    if (countOnBell) {
      bellCount++;
      var badge = $("#bell-count");
      badge.textContent = bellCount;
      badge.hidden = false;
      badge.classList.remove("bump");
      void badge.offsetWidth;            // restart the little pop animation
      badge.classList.add("bump");
    }
  }

  // Every few seconds: bring the next older note to the top
  function nextFeedItem() {
    if (document.hidden || document.querySelector("dialog[open]")) return;
    var open = posts.filter(function (p) { return !p.resolved; }).sort(newestFirst);
    if (open.length <= FEED_SIZE) return;

    for (var tries = 0; tries < open.length; tries++) {
      var p = open[feedCursor % open.length];
      feedCursor++;
      if (feedIds.indexOf(p.id) === -1) {
        pushToFeed(p.id, true);
        return;
      }
    }
  }

  // Used after a note is resolved or deleted: remove it and fill the gap
  function refreshFeed() {
    var open = posts.filter(function (p) { return !p.resolved; }).sort(newestFirst);
    feedIds = feedIds.filter(function (id) {
      return open.some(function (p) { return p.id === id; });
    });
    open.forEach(function (p) {
      if (feedIds.length < FEED_SIZE && feedIds.indexOf(p.id) === -1) feedIds.push(p.id);
    });
    renderFeed(null, false);
  }

  function startFeed() {
    var open = posts.filter(function (p) { return !p.resolved; }).sort(newestFirst);
    feedIds = open.slice(0, FEED_SIZE).map(function (p) { return p.id; });
    feedCursor = FEED_SIZE;
    renderFeed(null, true);
    if (!reduceMotion) setInterval(nextFeedItem, 6000);
  }

  /* ---------- 5. Detail pop-up ---------- */
  var detailDialog = $("#detail-dialog");
  var detailBody = $("#detail-body");
  var currentId = null;

  function openDetail(id) {
    currentId = id;
    renderDetail();
    if (!detailDialog.open) detailDialog.showModal();
  }

  function badgeHTML(type) {
    return '<span class="type-tag t-' + type + '">' + TYPE_EMOJI[type] + ' ' + TYPE_LABEL[type] + '</span>';
  }

  function renderDetail() {
    var p = posts.find(function (x) { return x.id === currentId; });
    if (!p) return;
    var mine = p.ownerId === ownerId;
    var photo = safePhoto(p.photo);
    var isSaved = savedIds.has(p.id);

    // Email link with the subject and message already typed in
    var subject = "UniFind: " + p.title;
    var body = "Hi " + p.ownerName + ",\n\nI saw your note \"" + p.title + "\" on UniFind (" + TYPE_LABEL[p.type] + ").\n\n";
    var mailto = "mailto:" + encodeURIComponent(p.email) + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);

    var digits = (p.phone || "").replace(/\D/g, "");
    if (digits.length === 10) digits = "91" + digits; // assume India if no country code

    var contactButtons = '<a class="btn btn-primary btn-small" href="' + esc(mailto) + '">Email ' + esc(p.ownerName) + '</a>';
    if (p.phone) {
      contactButtons += '<a class="btn btn-small" href="tel:' + esc(p.phone.replace(/[^\d+]/g, "")) + '">Call</a>';
      if (digits.length >= 11) {
        contactButtons += '<a class="btn btn-small" target="_blank" rel="noopener" href="https://wa.me/' + digits + '?text=' +
          encodeURIComponent("Hi, I saw your UniFind note: " + p.title) + '">WhatsApp</a>';
      }
    }

    var reportHref = "mailto:" + encodeURIComponent(CFG.adminEmail) +
      "?subject=" + encodeURIComponent("UniFind report: " + p.title) +
      "&body=" + encodeURIComponent("I want to report this note.\nNote ID: " + p.id + "\nTitle: " + p.title + "\nPosted by: " + p.ownerName + " (" + p.email + ")\n\nWhat's wrong:\n");

    // Only the person who posted it (same browser) sees these buttons
    var ownerActions = mine
      ? '<button type="button" class="btn btn-small" data-action="resolve">' + (p.resolved ? "Reopen note" : "Mark as resolved") + '</button>' +
        '<button type="button" class="btn btn-small btn-danger" data-action="delete">Delete note</button>'
      : "";

    detailBody.innerHTML =
      '<button type="button" class="dialog-close" data-close aria-label="Close details">&times;</button>' +
      '<div class="detail-badges">' + badgeHTML(p.type) + (p.resolved ? '<span class="type-tag">Resolved</span>' : "") + '</div>' +
      '<h2 id="detail-title">' + esc(p.title) + '</h2>' +
      (photo ? '<img class="detail-photo" src="' + photo + '" alt="Photo of ' + esc(p.title) + '">' : "") +
      '<p class="detail-desc">' + esc(p.description) + '</p>' +
      '<dl class="detail-facts">' +
        '<dt>📍 Where</dt><dd>' + esc(p.location) + '</dd>' +
        '<dt>📅 When</dt><dd>' + esc(timeAgo(p.date)) + '</dd>' +
        '<dt>🏷️ Category</dt><dd>' + esc(CATEGORY_LABEL[p.category] || p.category) + '</dd>' +
        '<dt>🙋 Posted by</dt><dd>' + esc(p.ownerName) + '</dd>' +
      '</dl>' +
      '<div class="detail-contact"><h3>Get in touch</h3><div class="contact-buttons">' + contactButtons + '</div></div>' +
      '<div class="detail-actions">' +
        '<button type="button" class="btn btn-small" data-action="save" aria-pressed="' + isSaved + '">' + (isSaved ? "★ Saved" : "☆ Save note") + '</button>' +
        ownerActions +
        '<span class="spacer"></span>' +
        '<a class="link-btn" href="' + esc(reportHref) + '">Report this note</a>' +
      '</div>' +
      '<p class="detail-safe">Meet in a public place on campus and never share passwords or OTPs.</p>';
  }

  detailDialog.addEventListener("click", function (e) {
    var action = e.target.closest("[data-action]");
    if (!action) return;
    var p = posts.find(function (x) { return x.id === currentId; });
    if (!p) return;

    if (action.dataset.action === "save") {
      toggleSave(p.id);
    } else if (action.dataset.action === "resolve") {
      p.resolved = !p.resolved;
      save(KEYS.posts, posts);
      toast(p.resolved ? "Marked as resolved 🎉" : "Note reopened");
      render();
      refreshFeed();
      renderDetail();
    } else if (action.dataset.action === "delete") {
      confirmBox("Delete this note?", "\"" + p.title + "\" will be removed from the board. You can't undo this.", "Delete note")
        .then(function (yes) {
          if (!yes) return;
          posts = posts.filter(function (x) { return x.id !== p.id; });
          savedIds["delete"](p.id);
          save(KEYS.posts, posts);
          save(KEYS.saved, Array.from(savedIds));
          detailDialog.close();
          render();
          refreshFeed();
          toast("Note deleted");
        });
    }
  });

  /* Small reusable "Are you sure?" pop-up (returns a Promise: true or false) */
  var confirmDialog = $("#confirm-dialog");
  function confirmBox(title, text, okLabel) {
    return new Promise(function (resolve) {
      $("#confirm-title").textContent = title;
      $("#confirm-text").textContent = text;
      $("#confirm-ok").textContent = okLabel || "Yes";
      confirmDialog.returnValue = "";
      confirmDialog.addEventListener("close", function () {
        resolve(confirmDialog.returnValue === "ok");
      }, { once: true });
      confirmDialog.showModal();
    });
  }

  /* ---------- 6. Post form ---------- */
  var formDialog = $("#form-dialog");
  var form = $("#post-form");
  var emailInput = $("#email-input");
  var formError = $("#form-error");
  var photoInput = $("#photo-input");
  var photoPreview = $("#photo-preview");
  var photoPreviewImg = $("#photo-preview-img");
  var pendingPhoto = null;   // the resized photo, waiting to be saved

  function openForm() {
    form.reset();
    clearPhoto();
    formError.hidden = true;
    var dateInput = form.elements.date;
    dateInput.value = todayISO();
    dateInput.max = todayISO();    // can't pick a future date
    $("#desc-counter").textContent = "0 / 180";
    $("#email-hint").textContent = CFG.allowedEmailDomain
      ? "Must end with @" + CFG.allowedEmailDomain + ". Other people use it to contact you."
      : "Other people use it to contact you.";
    emailInput.placeholder = CFG.allowedEmailDomain ? "you@" + CFG.allowedEmailDomain : "you@example.com";
    applyTypeHints();
    formDialog.showModal();
  }

  function applyTypeHints() {
    var type = form.elements.type.value;
    form.elements.title.placeholder = FORM_HINTS[type].title;
    form.elements.description.placeholder = FORM_HINTS[type].desc;
  }

  form.addEventListener("change", function (e) {
    if (e.target.name === "type") applyTypeHints();
  });

  form.elements.description.addEventListener("input", function () {
    $("#desc-counter").textContent = this.value.length + " / 180";
  });

  // Email must end with the university domain (format check only, not real verification)
  function checkEmailDomain() {
    var domain = (CFG.allowedEmailDomain || "").toLowerCase();
    var value = emailInput.value.trim().toLowerCase();
    if (domain && value && !value.endsWith("@" + domain)) {
      emailInput.setCustomValidity("Please use your @" + domain + " email.");
    } else {
      emailInput.setCustomValidity("");
    }
  }
  emailInput.addEventListener("input", checkEmailDomain);

  /* Photo: check it, then shrink it with a <canvas> so localStorage doesn't fill up */
  function clearPhoto() {
    pendingPhoto = null;
    photoInput.value = "";
    photoPreview.hidden = true;
    photoPreviewImg.removeAttribute("src");
  }

  function shrinkImage(file, maxEdge) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
        var canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        var ctx = canvas.getContext("2d");
        ctx.fillStyle = "#fff"; // so transparent PNGs don't turn black
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("bad image")); };
      img.src = url;
    });
  }

  photoInput.addEventListener("change", function () {
    var file = photoInput.files[0];
    if (!file) { clearPhoto(); return; }

    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      clearPhoto();
      showFormError("That file isn't a JPG, PNG or WebP image.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      clearPhoto();
      showFormError("That photo is over 8 MB. Pick a smaller one.");
      return;
    }
    shrinkImage(file, CFG.maxPhotoEdge).then(function (dataUrl) {
      pendingPhoto = dataUrl;
      photoPreviewImg.src = dataUrl;
      photoPreview.hidden = false;
      formError.hidden = true;
    }).catch(function () {
      clearPhoto();
      showFormError("We couldn't read that image. Try another one.");
    });
  });

  $("#photo-remove").addEventListener("click", clearPhoto);

  function showFormError(message) {
    formError.textContent = message;
    formError.hidden = false;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    checkEmailDomain();

    if (!form.checkValidity()) {
      form.reportValidity(); // browser shows which field is wrong
      return;
    }

    var f = form.elements;
    var post = {
      id: newId(),
      type: f.type.value,
      category: f.category.value,
      title: f.title.value.trim(),
      description: f.description.value.trim(),
      location: f.location.value.trim(),
      date: f.date.value,
      ownerName: f.ownerName.value.trim(),
      email: f.email.value.trim(),
      phone: f.phone.value.trim(),
      photo: pendingPhoto,
      resolved: false,
      ownerId: ownerId,
      createdAt: Date.now()
    };

    posts.unshift(post);
    if (!save(KEYS.posts, posts)) {
      posts.shift(); // undo
      showFormError("Browser storage is full. Try again without a photo, or delete an old note.");
      return;
    }

    formDialog.close();
    resetFilters();
    pushToFeed(post.id, true);     // your note appears in the live feed too
    scrollToBoard();
    toast("Your note is on the board 🎉");
  });

  /* ---------- 7. Page wiring ---------- */
  var toastEl = $("#toast");
  var toastTimer;
  function toast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 2600);
  }

  // Any element with data-open-form opens the post form
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-open-form]")) openForm();

    var closer = e.target.closest("[data-close]");
    if (closer) {
      var dlg = closer.closest("dialog");
      if (dlg) dlg.close();
    }
  });

  // Click on the dark backdrop closes a dialog
  $$("dialog").forEach(function (dlg) {
    dlg.addEventListener("click", function (e) {
      if (e.target === dlg) dlg.close();
    });
  });

  // Click on a card or a feed item: save star, or open the note
  function onNoteClick(e) {
    var saveBtn = e.target.closest("[data-save]");
    if (saveBtn) { toggleSave(saveBtn.dataset.save); return; }
    var openBtn = e.target.closest("[data-open]");
    if (openBtn) openDetail(openBtn.dataset.open);
  }
  el.grid.addEventListener("click", onNoteClick);
  el.heroFeed.addEventListener("click", onNoteClick);

  // Type tabs
  $("#tabs").addEventListener("click", function (e) {
    var tab = e.target.closest(".tab");
    if (!tab) return;
    state.type = tab.dataset.type;
    render();
  });

  // "What do you need today?" cards: filter the board and jump to it
  $$(".type-card").forEach(function (card) {
    card.addEventListener("click", function () {
      state.type = card.dataset.type;
      render();
      scrollToBoard();
    });
  });

  // The two search boxes (hero + board) stay in sync
  function setQuery(value) {
    state.q = value.trim();
    el.search.value = value;
    el.heroQ.value = value;
    render();
  }
  el.search.addEventListener("input", function () { setQuery(this.value); });
  el.heroQ.addEventListener("input", function () { setQuery(this.value); });
  $("#hero-search").addEventListener("submit", function (e) {
    e.preventDefault();
    setQuery(el.heroQ.value);
    scrollToBoard();
  });
  $$(".chip[data-q]").forEach(function (chip) {
    chip.addEventListener("click", function () {
      setQuery(chip.dataset.q);
      scrollToBoard();
    });
  });

  el.category.addEventListener("change", function () { state.category = this.value; render(); });
  el.sort.addEventListener("change", function () { state.sort = this.value; render(); });
  el.showResolved.addEventListener("change", function () { state.showResolved = this.checked; render(); });
  el.savedOnly.addEventListener("change", function () { state.savedOnly = this.checked; render(); });
  $("#clear-filters").addEventListener("click", resetFilters);

  // Header "Saved" button
  el.savedToggle.addEventListener("click", function () {
    state.savedOnly = !state.savedOnly;
    render();
    if (state.savedOnly) scrollToBoard();
  });

  // Mobile menu
  var header = $(".site-header");
  var menuToggle = $("#menu-toggle");
  menuToggle.addEventListener("click", function () {
    var open = header.classList.toggle("menu-open");
    menuToggle.setAttribute("aria-expanded", String(open));
    menuToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  });
  $$("#main-nav a").forEach(function (a) {
    a.addEventListener("click", function () {
      header.classList.remove("menu-open");
      menuToggle.setAttribute("aria-expanded", "false");
    });
  });

  // Press "/" to jump to search (like on GitHub)
  document.addEventListener("keydown", function (e) {
    var tag = (document.activeElement && document.activeElement.tagName) || "";
    if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(tag) && !document.querySelector("dialog[open]")) {
      e.preventDefault();
      el.search.focus();
      el.search.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  });

  // Slide-in on scroll: when a ".reveal" element comes on screen, add the class "in"
  var revealItems = $$(".reveal");
  if ("IntersectionObserver" in window) {
    var watcher = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          watcher.unobserve(entry.target);   // only animate once
        }
      });
    }, { threshold: 0.15 });
    revealItems.forEach(function (item) { watcher.observe(item); });
  } else {
    revealItems.forEach(function (item) { item.classList.add("in"); });
  }

  // Help section contact details come from config.js
  $("#admin-name").textContent = CFG.adminName;
  $("#admin-office").textContent = CFG.office;
  $("#admin-hours").textContent = CFG.supportHours;
  var adminEmail = $("#admin-email");
  adminEmail.textContent = CFG.adminEmail;
  adminEmail.href = "mailto:" + CFG.adminEmail;

  // Reset demo data (handy before a presentation)
  $("#reset-demo").addEventListener("click", function () {
    confirmBox("Reset demo data?", "This removes the notes you posted and brings back the sample notes.", "Reset").then(function (yes) {
      if (!yes) return;
      posts = window.UNIFIND_SEED(ownerId);
      savedIds = new Set();
      save(KEYS.posts, posts);
      save(KEYS.saved, []);
      resetFilters();
      refreshFeed();
      toast("Demo data reset");
    });
  });

  // First paint
  render();
  startFeed();
})();
