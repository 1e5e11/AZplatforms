(function () {
  'use strict';

  var cfg = Object.assign(
    {
      siteName: 'AZ presented',
      apiBase: 'https://abyss.realgeneral.eu.org/api',
      rendererBase: 'https://ssssssss.eu.org/md'
    },
    window.ABYSS_CONFIG || {}
  );

  var API = String(cfg.apiBase).replace(/\/+$/, '');
  var RENDERER = String(cfg.rendererBase).replace(/\/+$/, '');
  var TOKEN_KEY = 'abyss_admin_token';
  var LANG_KEY = 'abyss_lang';
  var THEME_KEY = 'abyss_theme';
  var AI_KEY_STORE = 'abyss_deepseek_key';
  var BLOCK_KEY = 'abyss_blocked';
  var NEWS_WEATHER_BLOCK = {
    authors: ['News', 'Weather'],
    categories: ['News', 'Weather'],
    tags: ['新闻', '天气']
  };
  var DEEPSEEK_URL = 'https://api.deepseek.com/chat/completions';
  var DEEPSEEK_MODEL = 'deepseek-chat';
  var AI_AUTHOR = (function () {
    try {
      return localStorage.getItem('abyss_default_author') || 'AI';
    } catch (e) {
      return 'AI';
    }
  })();
  var MAX_IMAGE_BYTES = 10 * 1024 * 1024;
  var PAGE_SIZE = 100;
  var PAGE = document.body.getAttribute('data-page') === 'admin' ? 'admin' : 'public';
  var view = document.getElementById('view');
  var statusbar = document.getElementById('statusbar');
  var searchInput = document.getElementById('search-input');
  var navAdmin = document.getElementById('nav-admin');
  var navLogin = document.getElementById('nav-login');
  var navSubscribe = document.getElementById('nav-subscribe');
  var langToggle = document.getElementById('lang-toggle');
  var themeToggle = document.getElementById('theme-toggle');

  function readLang() {
    try {
      var saved = localStorage.getItem(LANG_KEY);
      if (saved === 'zh' || saved === 'en') return saved;
    } catch (e) {
      /* ignore */
    }
    return (navigator.language || 'zh').toLowerCase().indexOf('en') === 0 ? 'en' : 'zh';
  }

  var lang = readLang();

  function L(zh, en) {
    return lang === 'en' ? en : zh;
  }

  function readTheme() {
    try {
      var saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch (e) {
      /* ignore */
    }
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }

  function currentTheme() {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }

  function updateThemeToggle() {
    if (!themeToggle) return;
    var dark = currentTheme() === 'dark';
    themeToggle.textContent = dark ? L('浅色', 'Light') : L('深色', 'Dark');
    themeToggle.setAttribute('aria-label', dark
      ? L('切换到浅色模式', 'Switch to light mode')
      : L('切换到深色模式', 'Switch to dark mode'));
  }

  function themedRendererUrl(url) {
    var theme = currentTheme();
    if (/[#&]theme=/.test(url)) return url.replace(/([#&])theme=[^&]*/, '$1theme=' + theme);
    return url + (url.indexOf('#') >= 0 ? '&' : '#') + 'theme=' + theme;
  }

  function applyThemeToFrames() {
    var frames = document.querySelectorAll('iframe.reader-frame');
    for (var i = 0; i < frames.length; i += 1) {
      frames[i].src = themedRendererUrl(frames[i].src);
    }
  }

  function applyTheme(theme, persist) {
    var next = theme === 'dark' ? 'dark' : 'light';
    var changed = currentTheme() !== next;
    document.documentElement.setAttribute('data-theme', next);
    var meta = document.getElementById('theme-color');
    if (meta) meta.setAttribute('content', next === 'dark' ? '#141116' : '#ffffff');
    if (persist) {
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch (e) {
        /* ignore */
      }
    }
    updateThemeToggle();
    if (changed) applyThemeToFrames();
  }

  function setTheme(next) {
    applyTheme(next, true);
  }

  var SERVER_ERRORS = {
    '令牌无效': 'Invalid token',
    '尝试次数过多，请稍后再试': 'Too many attempts. Try again later.',
    '请求过于频繁，请稍后再试': 'Too many requests. Try again later.',
    '请求体过大': 'Request body too large',
    '图片内容为空': 'The image is empty',
    '不支持的图片格式': 'Unsupported image format',
    '图片过大': 'Image is too large',
    '图片不存在': 'Image not found',
    '导入数据格式无效': 'Invalid import data',
    '数据格式无效': 'Invalid data format',
    '压缩包过大': 'Archive is too large',
    '压缩包格式无效': 'Invalid archive',
    '压缩包数据不完整': 'Incomplete archive',
    '压缩包中缺少 posts.json': 'The archive has no posts.json',
    'posts.json 格式无效': 'Invalid posts.json',
    '压缩包解压失败': 'Cannot unpack the archive',
    '不支持的压缩方式': 'Unsupported compression method',
    '压缩包解压后过大': 'Archive contents are too large',
    '压缩包文件过多': 'Too many files in the archive',
    '不支持加密的压缩包': 'Encrypted archives are not supported',
    '不支持 ZIP64 压缩包': 'ZIP64 archives are not supported',
    'JSON 格式无效': 'Invalid JSON',
    '请求体长度无效': 'Invalid request length',
    '接口不存在': 'Endpoint not found',
    '文章不存在': 'Post not found',
    '文章已删除，请先从回收站恢复': 'This post is in the trash. Restore it first.',
    '文章已在回收站': 'This post is already in the trash',
    '文章未被删除': 'This post is not deleted',
    '标题不能为空': 'Title is required',
    '正文不能为空': 'Body is required',
    '标题过长': 'Title is too long',
    '发布时间格式无效': 'Invalid publish date',
    '已存在': 'Already exists',
    '名称不能为空': 'Name is required',
    '版本不存在': 'Version not found',
    '服务器内部错误': 'Internal server error',
    '需要管理员权限': 'Admin permission required',
    '无权操作这篇文章': 'You cannot edit this post',
    '分类不存在': 'Category does not exist',
    '作者不存在': 'Author not found',
    '没有待审核的内容': 'Nothing to review',
    '推送未启用': 'Push notifications are disabled',
    '订阅地址无效': 'Invalid subscription endpoint',
    '订阅密钥无效': 'Invalid subscription keys',
    '订阅数量已达到上限': 'Subscription limit reached',
    '今日新增订阅已达上限': 'Daily subscription limit reached',
    '私密文章不能发送提醒': 'Private posts cannot be notified'
  };

  function translateServerError(message) {
    if (!message || lang !== 'en') return message;
    if (SERVER_ERRORS[message]) return SERVER_ERRORS[message];
    var used = /^仍有 (\d+) 篇文章在使用，无法删除$/.exec(message);
    if (used) return used[1] + ' post(s) still use it, so it cannot be deleted.';
    return message;
  }

  function setLang(next) {
    lang = next === 'en' ? 'en' : 'zh';
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch (e) {
      /* ignore */
    }
    lastStatusAt = 0;
    applyStaticLang();
    updateTopbar();
    if (state.role && state.route && state.route.name === 'admin') {
      view.innerHTML = adminHtml();
      if (state.previewMode) refreshPreview();
      setDefaultStatus(true);
      return;
    }
    if (PAGE === 'admin') setDefaultStatus(true);
    renderRoute();
  }

  function applyStaticLang() {
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
    document.title = PAGE === 'admin'
      ? L('AZ presented — 管理', 'AZ presented — Admin')
      : 'AZ presented';
    var brand = document.querySelector('.brand');
    var brandCn = document.querySelector('.brand-cn');
    var brandEn = document.querySelector('.brand-en');
    if (brand) {
      brand.setAttribute(
        'aria-label',
        PAGE === 'admin' ? L('返回博客', 'Back to blog') : L('返回首页', 'Back to home')
      );
    }
    if (brandCn) brandCn.textContent = 'AZ presented';
    if (brandEn) brandEn.textContent = PAGE === 'admin' ? L('管理台', 'ADMIN CONSOLE') : 'AZ PRESENTED';
    if (searchInput) {
      searchInput.placeholder = L('搜索文章…', 'Search articles…');
      searchInput.setAttribute('aria-label', L('搜索文章', 'Search articles'));
    }
    langToggle.textContent = L('EN', '中');
    langToggle.setAttribute('aria-label', L('切换到英文', 'Switch to Chinese'));
    updateThemeToggle();
    if (navSubscribe && !navSubscribe.hidden) updateSubscribeButton(state.pushStatus || 'idle');
  }

  function ApiError(status, message) {
    this.name = 'ApiError';
    this.status = status;
    this.message = message;
  }
  ApiError.prototype = Object.create(Error.prototype);

  function readToken() {
    try {
      return sessionStorage.getItem(TOKEN_KEY) || '';
    } catch (e) {
      return '';
    }
  }

  function readAiKey() {
    try {
      return localStorage.getItem(AI_KEY_STORE) || '';
    } catch (e) {
      return '';
    }
  }

  function writeAiKey(key) {
    try {
      if (key) localStorage.setItem(AI_KEY_STORE, key);
      else localStorage.removeItem(AI_KEY_STORE);
    } catch (e) {
      /* ignore */
    }
  }

  var state = {
    token: readToken(),
    isAdmin: false,
    role: null,
    authorName: '',
    query: '',
    category: '',
    route: null,
    lastRoute: null,
    posts: [],
    total: 0,
    page: 1,
    lastPage: 1,
    categories: [],
    authors: [],
    tags: [],
    blockPanel: false,
    contrib: null,
    contribAuthor: '',
    contribDay: '',
    readers: [],
    adminTab: 'write',
    draft: null,
    editingSlug: null,
    versions: [],
    currentVersion: 0,
    adminPosts: [],
    reviewItems: [],
    reviewPreview: '',
    selectedSlugs: {},
    logsFiles: [],
    logFile: '',
    logsEntries: [],
    logsErrorsOnly: false,
    previewMode: false,
    saving: false,
    aiBusy: false,
    editingDeleted: false,
    draftStatus: 'published',
    draftNote: '',
    draftPendingEdit: null,
    pushStatus: 'idle',
    pushEnabled: false,
    pushSubscribers: 0
  };
  state.draft = emptyDraft();
  var blocked = readBlocked();

  var ticket = 0;
  var searchTimer = null;
  var previewTimer = null;
  var imageAnchor = null;
  var statusTimer = null;
  var lastStatusAt = 0;

  /* ---------- utilities ---------- */

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function normalizeBlockList(value) {
    if (!Array.isArray(value)) return [];
    var out = [];
    value.forEach(function (item) {
      var text = String(item == null ? '' : item).trim();
      if (text && out.indexOf(text) < 0 && out.length < 200) out.push(text);
    });
    return out;
  }

  function readBlocked() {
    var stored = {};
    try {
      stored = JSON.parse(localStorage.getItem(BLOCK_KEY) || 'null') || {};
    } catch (e) {
      stored = {};
    }
    return {
      authors: normalizeBlockList(stored.authors),
      categories: normalizeBlockList(stored.categories),
      tags: normalizeBlockList(stored.tags)
    };
  }

  function saveBlocked() {
    try {
      localStorage.setItem(BLOCK_KEY, JSON.stringify(blocked));
    } catch (e) {
      /* ignore */
    }
  }

  function blockedTotal() {
    return blocked.authors.length + blocked.categories.length + blocked.tags.length;
  }

  function newsWeatherBlocked() {
    return ['authors', 'categories', 'tags'].every(function (kind) {
      return NEWS_WEATHER_BLOCK[kind].every(function (value) {
        return blocked[kind].indexOf(value) >= 0;
      });
    });
  }

  function appendBlockParams(params) {
    blocked.authors.forEach(function (value) { params.append('block_author', value); });
    blocked.categories.forEach(function (value) { params.append('block_category', value); });
    blocked.tags.forEach(function (value) { params.append('block_tag', value); });
    return params;
  }

  function afterBlocksChanged() {
    saveBlocked();
    if (state.contribAuthor && blocked.authors.indexOf(state.contribAuthor) >= 0) {
      state.contribAuthor = '';
    }
    renderRoute();
  }

  function toggleBlocked(kind, value) {
    if (!value || ['authors', 'categories', 'tags'].indexOf(kind) < 0) return;
    var list = blocked[kind];
    var index = list.indexOf(value);
    if (index >= 0) list.splice(index, 1);
    else list.push(value);
    afterBlocksChanged();
  }

  function toggleNewsWeatherBlock() {
    var on = !newsWeatherBlocked();
    ['authors', 'categories', 'tags'].forEach(function (kind) {
      NEWS_WEATHER_BLOCK[kind].forEach(function (value) {
        var list = blocked[kind];
        var index = list.indexOf(value);
        if (on && index < 0) list.push(value);
        if (!on && index >= 0) list.splice(index, 1);
      });
    });
    afterBlocksChanged();
  }

  function clearBlocks() {
    blocked = { authors: [], categories: [], tags: [] };
    afterBlocksChanged();
  }

  function pad(n) {
    return String(n).padStart(2, '0');
  }

  function fmtDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    return new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'zh-CN', {
      year: 'numeric',
      month: lang === 'en' ? 'short' : 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(d);
  }

  function hrefFor(file, hash) {
    return file + location.search + (hash || '');
  }

  function postCount(n) {
    return L(n + ' 篇', n + (n === 1 ? ' post' : ' posts'));
  }

  function versionCount(n) {
    return L(n + ' 版', n + (n === 1 ? ' version' : ' versions'));
  }

  function fmtShort(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    return new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(d);
  }

  function toLocalInput(iso) {
    var d = iso ? new Date(iso) : new Date();
    if (isNaN(d.getTime())) d = new Date();
    return (
      d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
      'T' + pad(d.getHours()) + ':' + pad(d.getMinutes())
    );
  }

  function fromLocalInput(value) {
    if (!value) return '';
    var d = new Date(value);
    return isNaN(d.getTime()) ? '' : d.toISOString();
  }

  function emptyDraft() {
    return {
      title: '',
      author: '',
      category: '',
      tags: '',
      excerpt: '',
      content: '',
      slug: '',
      created_at: toLocalInput(new Date()),
      pinned: false,
      featured: false,
      notify: true,
      visibility: 'public',
      accessAuthors: [],
      accessReaders: []
    };
  }

  function postToDraft(post) {
    var access = post.access || {};
    return {
      title: post.title || '',
      author: post.author || '',
      category: post.category || '',
      tags: (post.tags || []).join(', '),
      excerpt: post.excerpt || '',
      content: post.content || '',
      slug: post.slug || '',
      created_at: toLocalInput(post.created_at),
      pinned: Boolean(post.pinned),
      featured: Boolean(post.featured),
      notify: false,
      visibility: post.visibility === 'private' ? 'private' : 'public',
      accessAuthors: Array.isArray(access.authors) ? access.authors.slice() : [],
      accessReaders: Array.isArray(access.readers) ? access.readers.slice() : []
    };
  }

  function rendererUrlFromMarkdown(markdown) {
    return themedRendererUrl(RENDERER + '#md=' + encodeURIComponent(String(markdown || '')));
  }

  function displayMarkdown(post) {
    var content = String(post.content || '');
    var match = content.match(/^\s*#\s+(.+?)\s*(?:\r?\n|$)/);
    if (match && match[1].trim() === String(post.title || '').trim()) {
      return content.slice(match[0].length).replace(/^\s*\n/, '');
    }
    return content;
  }

  function rawUrlForPost(post, stripTitle) {
    return API + '/posts/' + encodeURIComponent(post.slug) + '/raw' + (stripTitle ? '?strip_title=1' : '');
  }

  function rendererUrlForPost(post) {
    if (/^https:\/\//i.test(API)) {
      return themedRendererUrl(RENDERER + '#src=' + encodeURIComponent(rawUrlForPost(post, true)));
    }
    return rendererUrlFromMarkdown(displayMarkdown(post));
  }

  async function authorizedRendererUrl(post) {
    if (post.visibility !== 'private') return rendererUrlForPost(post);
    if (!/^https:\/\//i.test(API) || !state.token) return rendererUrlForPost(post);
    try {
      var data = await request('/posts/' + encodeURIComponent(post.slug) + '/view-grant', {
        method: 'POST',
        auth: true
      });
      if (data && data.grant) {
        var src = rawUrlForPost(post, true) + '&grant=' + encodeURIComponent(data.grant);
        return themedRendererUrl(RENDERER + '#src=' + encodeURIComponent(src));
      }
    } catch (e) {
      /* fall through to the plain renderer */
    }
    return rendererUrlForPost(post);
  }

  /* ---------- API ---------- */

  async function request(path, options) {
    options = options || {};
    var headers = {};
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    if (options.auth && state.token) headers.Authorization = 'Bearer ' + state.token;
    var response;
    try {
      response = await fetch(API + path, {
        method: options.method || 'GET',
        headers: headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        cache: 'no-store'
      });
    } catch (e) {
      throw new ApiError(0, L('无法连接服务器，请检查网络', 'Cannot reach the server. Check your connection.'));
    }
    var text = await response.text();
    var data = {};
    if (text) {
      try {
        data = JSON.parse(text);
      } catch (e) {
        data = {};
      }
    }
    if (!response.ok) {
      throw new ApiError(response.status, translateServerError(data.error) || L('请求失败（' + response.status + '）', 'Request failed (' + response.status + ')'));
    }
    return data;
  }

  function setToken(token) {
    state.token = token;
    try {
      sessionStorage.setItem(TOKEN_KEY, token);
    } catch (e) {
      /* ignore */
    }
  }

  function applyIdentity(data) {
    var role = data.role === 'author' || data.role === 'reader' ? data.role : 'admin';
    state.role = role;
    state.authorName = role === 'admin' ? '' : String(data.name || '');
    state.isAdmin = role === 'admin';
  }

  function identityLabel() {
    if (state.role === 'admin') return L('管理员', 'Admin');
    if (state.role === 'author') return L('作者 ' + state.authorName, 'Author ' + state.authorName);
    if (state.role === 'reader') return L('读者 ' + state.authorName, 'Reader ' + state.authorName);
    return '';
  }

  function clearToken() {
    state.token = '';
    state.isAdmin = false;
    state.role = null;
    state.authorName = '';
    try {
      sessionStorage.removeItem(TOKEN_KEY);
    } catch (e) {
      /* ignore */
    }
  }

  async function verifyToken() {
    if (!state.token) {
      state.isAdmin = false;
      state.role = null;
      state.authorName = '';
      return false;
    }
    try {
      var data = await request('/auth', { method: 'POST', body: { token: state.token } });
      applyIdentity(data);
      return true;
    } catch (e) {
      state.isAdmin = false;
      state.role = null;
      state.authorName = '';
      if (e.status === 401) clearToken();
      return false;
    }
  }

  function resetAdminRoute() {
    if (PAGE === 'admin' && location.hash !== '#/admin') location.hash = '#/admin';
    else renderRoute();
  }

  function authError(err) {
    if (err && err.status === 401) {
      clearToken();
      startNewDraft();
      state.adminTab = 'write';
      setStatus(L('令牌无效或已过期，请重新登录', 'Invalid or expired token. Please sign in again.'), 'error');
      resetAdminRoute();
      return true;
    }
    return false;
  }

  /* ---------- status bar ---------- */

  function setStatus(text, tone) {
    if (!statusbar) return;
    lastStatusAt = Date.now();
    statusbar.textContent = text;
    statusbar.dataset.tone = tone || '';
    clearTimeout(statusTimer);
    if (tone !== 'error') {
      statusTimer = setTimeout(function () {
        if (!state.saving) setDefaultStatus(true);
      }, 6000);
    }
  }

  function setDefaultStatus(force) {
    if (!statusbar) return;
    if (!force && Date.now() - lastStatusAt < 4500) return;
    if (PAGE === 'admin') {
      statusbar.textContent = state.isAdmin
        ? L('管理员模式 · 令牌仅保存在当前标签页', 'Admin mode · token kept in this tab only') +
          (state.reviewItems.length
            ? ' · ' + L(state.reviewItems.length + ' 项待审核', state.reviewItems.length + ' pending review')
            : '')
        : state.role === 'author'
          ? L(
            '作者模式 · ' + state.authorName + ' · 只能管理自己的文章',
            'Author mode · ' + state.authorName + ' · own posts only'
          )
          : state.role === 'reader'
            ? L(
              '读者模式 · ' + state.authorName + ' · 请到博客阅读私密文章',
              'Reader mode · ' + state.authorName + ' · read private posts on the blog'
            )
            : L('管理台 · 请输入登录令牌', 'Admin · token required');
    } else {
      statusbar.textContent = '';
    }
    statusbar.dataset.tone = '';
  }

  /* ---------- push subscriptions ---------- */

  var swRegistration = null;
  var subscribeFlashTimer = null;

  function pushSupported() {
    return 'serviceWorker' in navigator && 'PushManager' in window &&
      'Notification' in window && window.isSecureContext;
  }

  function base64urlToBytes(value) {
    var text = String(value || '').replace(/-/g, '+').replace(/_/g, '/');
    while (text.length % 4) text += '=';
    var binary = atob(text);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function siteRootUrl() {
    return location.origin + location.pathname.replace(/[^/]*$/, '');
  }

  function updateSubscribeButton(status) {
    state.pushStatus = status;
    clearTimeout(subscribeFlashTimer);
    if (!navSubscribe) return;
    navSubscribe.dataset.state = status;
    if (status === 'subscribed') {
      navSubscribe.textContent = L('已订阅', 'Subscribed');
      navSubscribe.title = L(
        '新文章发布时会在浏览器通知你，点击取消订阅',
        'New posts trigger a browser notification. Click to unsubscribe.'
      );
    } else if (status === 'busy') {
      navSubscribe.textContent = L('订阅中…', 'Subscribing…');
      navSubscribe.title = '';
    } else if (status === 'denied') {
      navSubscribe.textContent = L('通知关闭', 'Off');
      navSubscribe.title = L(
        '浏览器已禁止本站通知，请在站点设置中允许',
        'Notifications are blocked for this site. Allow them in site settings.'
      );
    } else {
      navSubscribe.textContent = L('订阅', 'Subscribe');
      navSubscribe.title = L(
        '订阅新文章提醒，提醒不包含文章内容',
        'Get a browser notification when a new post is published. No article content is included.'
      );
    }
    navSubscribe.disabled = status === 'busy';
    navSubscribe.hidden = false;
  }

  function flashSubscribeButton(text) {
    if (!navSubscribe) return;
    navSubscribe.textContent = text;
    clearTimeout(subscribeFlashTimer);
    subscribeFlashTimer = setTimeout(function () {
      updateSubscribeButton(state.pushStatus || 'idle');
    }, 4000);
  }

  async function setupPush() {
    if (!navSubscribe) return;
    if (!pushSupported()) {
      navSubscribe.hidden = true;
      return;
    }
    navSubscribe.hidden = false;
    updateSubscribeButton('idle');
    try {
      var reg = await navigator.serviceWorker.register('sw.js');
      swRegistration = reg;
      var sub = await reg.pushManager.getSubscription();
      updateSubscribeButton(
        sub ? 'subscribed' : (Notification.permission === 'denied' ? 'denied' : 'idle')
      );
    } catch (e) {
      navSubscribe.hidden = true;
      swRegistration = null;
    }
  }

  async function togglePushSubscription() {
    if (!navSubscribe || !swRegistration || state.pushStatus === 'busy') return;
    var reg = swRegistration;
    var existing = null;
    try {
      existing = await reg.pushManager.getSubscription();
    } catch (e) {
      existing = null;
    }
    if (existing) {
      updateSubscribeButton('busy');
      try {
        await request('/push/unsubscribe', { method: 'POST', body: { endpoint: existing.endpoint } });
      } catch (e) {
        /* still remove the local subscription */
      }
      try {
        await existing.unsubscribe();
      } catch (e) {
        /* ignore */
      }
      updateSubscribeButton('idle');
      setStatus(L('已取消订阅', 'Unsubscribed'));
      return;
    }
    updateSubscribeButton('busy');
    try {
      var permission = Notification.permission;
      if (permission !== 'granted') permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        updateSubscribeButton(permission === 'denied' ? 'denied' : 'idle');
        flashSubscribeButton(L('请允许通知', 'Allow notifications'));
        setStatus(L('需要允许通知才能订阅', 'Allow notifications to subscribe'), 'error');
        return;
      }
      var keyData = await request('/push/public-key');
      if (!keyData || !keyData.enabled || !keyData.publicKey) {
        updateSubscribeButton('idle');
        flashSubscribeButton(L('未启用提醒', 'Not available'));
        setStatus(L('服务器未启用推送提醒', 'Push notifications are not enabled on the server'), 'error');
        return;
      }
      var sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: base64urlToBytes(keyData.publicKey)
      });
      var json = typeof sub.toJSON === 'function' ? sub.toJSON() : {};
      await request('/push/subscribe', {
        method: 'POST',
        body: {
          endpoint: sub.endpoint,
          keys: json.keys || {},
          site: siteRootUrl()
        }
      });
      updateSubscribeButton('subscribed');
      setStatus(L(
        '已订阅，新文章发布会收到提醒',
        'Subscribed — you will be notified when new posts are published'
      ));
    } catch (e) {
      updateSubscribeButton(Notification.permission === 'denied' ? 'denied' : 'idle');
      flashSubscribeButton(L('订阅失败', 'Subscribe failed'));
      setStatus(e && e.message ? e.message : L('订阅失败', 'Subscription failed'), 'error');
    }
  }

  /* ---------- routing ---------- */

  function parseRoute() {
    var raw = (location.hash || '#/').replace(/^#/, '');
    if (raw.charAt(0) !== '/') raw = '/' + raw;
    var parts = raw
      .split('/')
      .filter(Boolean)
      .map(function (part) {
        try {
          return decodeURIComponent(part);
        } catch (e) {
          return part;
        }
      });
    if (parts[0] === 'post' && parts[1]) return { name: 'post', slug: parts[1] };
    if (parts[0] === 'login') return { name: 'login' };
    if (parts[0] === 'contributions') return { name: 'contributions' };
    if (parts[0] === 'admin') {
      if (parts[1] === 'edit' && parts[2]) return { name: 'admin', edit: parts[2] };
      return { name: 'admin' };
    }
    if (parts[0] === 'page') {
      var page = parseInt(parts[1], 10);
      return { name: 'home', page: page > 1 ? page : 1 };
    }
    return { name: 'home', page: 1 };
  }

  function updateTopbar() {
    var brand = document.querySelector('.brand');
    if (PAGE === 'admin') {
      if (searchInput) searchInput.style.display = 'none';
      navAdmin.textContent = L('博客', 'Blog');
      navAdmin.setAttribute('href', hrefFor('index.html'));
      if (brand) brand.setAttribute('href', hrefFor('index.html'));
    } else {
      if (searchInput) searchInput.style.display = '';
      navAdmin.textContent = L('管理', 'Admin');
      navAdmin.setAttribute('href', hrefFor('admin.html'));
      if (brand) brand.setAttribute('href', '#/');
      if (navLogin) {
        navLogin.textContent = state.role ? L('退出', 'Sign out') : L('登录', 'Sign in');
        navLogin.title = state.role ? identityLabel() : L('用令牌登录', 'Sign in with a token');
      }
    }
  }

  async function renderRoute() {
    var my = ++ticket;
    var route = parseRoute();
    var previous = state.route;

    if (PAGE === 'admin') {
      if (route.name === 'post') {
        location.replace(hrefFor('index.html', '#/post/' + encodeURIComponent(route.slug)));
        return;
      }
      if (route.name === 'home') route = { name: 'admin' };
      if (route.name !== 'admin') {
        location.replace(hrefFor('index.html', location.hash));
        return;
      }
    } else if (route.name === 'admin') {
      location.replace(
        hrefFor('admin.html', route.edit ? '#/admin/edit/' + encodeURIComponent(route.edit) : '')
      );
      return;
    }

    document.body.classList.toggle('article-view', PAGE === 'public' && route.name === 'post');
    state.route = route;
    state.lastRoute = previous;
    updateTopbar(route);

    if (PAGE === 'public') {
      if (route.name === 'post') await renderArticle(route.slug, my);
      else if (route.name === 'login') renderLogin('', 'public');
      else if (route.name === 'contributions') await renderContributions(my);
      else await renderHome(my);
      return;
    }
    if (route.name === 'login') {
      location.replace(hrefFor('index.html', '#/login'));
      return;
    }

    if (route.edit) {
      state.adminTab = 'write';
    } else if (!previous || previous.name !== 'admin') {
      state.adminTab = 'write';
      startNewDraft();
    }
    await renderAdmin(route, my);
  }

  function startNewDraft() {
    state.draft = emptyDraft();
    state.editingSlug = null;
    state.versions = [];
    state.currentVersion = 0;
    state.previewMode = false;
    state.editingDeleted = false;
    state.draftStatus = 'published';
    state.draftNote = '';
    state.draftPendingEdit = null;
  }

  function draftDirty() {
    var d = state.draft;
    if (!d) return false;
    return Boolean(d.title.trim() || d.content.trim() || d.excerpt.trim() || d.tags.trim());
  }

  function startNewPost() {
    if (draftDirty() && !confirm(L(
      '开始一篇新文章？当前未保存的内容会清空。',
      'Start a new post? Unsaved content will be cleared.'
    ))) return;
    startNewDraft();
    state.adminTab = 'write';
    if (location.hash !== '#/admin') location.hash = '#/admin';
    else renderRoute();
  }

  /* ---------- public: home ---------- */

  function showLoading(label) {
    view.innerHTML =
      '<div class="workspace"><section class="panel glass main-panel">' +
      '<div class="empty-state"><p class="empty-text">' + esc(label) + '</p></div>' +
      '</section></div>';
  }

  function renderError(message, action) {
    view.innerHTML =
      '<div class="workspace"><section class="panel glass main-panel">' +
      '<div class="empty-state"><p class="empty-title">' + L('读取失败', 'Failed to load') + '</p>' +
      '<p class="empty-text">' + esc(message) + '</p>' +
      '<button class="az-button" data-action="' + esc(action || 'retry-route') + '">' +
      L('重试', 'Retry') + '</button>' +
      '</div></section></div>';
    setStatus(message, 'error');
  }

  function goPage(page) {
    var last = state.lastPage || 1;
    var next = Math.min(Math.max(1, Math.floor(Number(page) || 1)), last);
    var target = next > 1 ? '#/page/' + next : '#/';
    var current = location.hash && location.hash !== '#' ? location.hash : '#/';
    if (current === target) renderRoute();
    else location.hash = target;
    window.scrollTo(0, 0);
  }

  function backToFirstPage() {
    if (location.hash && location.hash !== '#/' && location.hash !== '#') location.hash = '#/';
    else renderRoute();
  }

  function pageItems(current, lastPage) {
    var wanted = [1, lastPage];
    for (var n = current - 2; n <= current + 2; n += 1) {
      if (n >= 1 && n <= lastPage) wanted.push(n);
    }
    wanted.sort(function (a, b) { return a - b; });
    var items = [];
    for (var i = 0; i < wanted.length; i += 1) {
      if (i > 0 && wanted[i] - wanted[i - 1] > 1) items.push(null);
      if (items.indexOf(wanted[i]) < 0) items.push(wanted[i]);
    }
    return items;
  }

  function paginationHtml() {
    var lastPage = state.lastPage || 1;
    if (lastPage <= 1) return '';
    var page = state.page || 1;
    var numbers = pageItems(page, lastPage).map(function (n) {
      if (n === null) return '<span class="page-gap" aria-hidden="true">…</span>';
      var active = n === page;
      return '<button class="tag page-number' + (active ? ' active' : '') + '" data-action="page-goto"' +
        ' data-page="' + n + '"' + (active ? ' aria-current="page"' : '') + '>' + n + '</button>';
    }).join('');
    return '<nav class="pagination" aria-label="' + L('分页', 'Pagination') + '">' +
      '<button class="tag page-step" data-action="page-goto" data-page="' + (page - 1) + '"' +
      (page <= 1 ? ' disabled' : '') + '>' + L('上一页', 'Previous') + '</button>' +
      '<span class="page-numbers">' + numbers + '</span>' +
      '<button class="tag page-step" data-action="page-goto" data-page="' + (page + 1) + '"' +
      (page >= lastPage ? ' disabled' : '') + '>' + L('下一页', 'Next') + '</button>' +
      '<span class="page-jump">' + L('跳至', 'Jump to') +
      '<input class="az-input page-jump-input" type="number" min="1" max="' + lastPage +
      '" inputmode="numeric" data-page-jump placeholder="' + page + '" aria-label="' +
      L('页码', 'Page number') + '">' +
      '<button class="tag page-step" data-action="page-jump">' + L('跳转', 'Go') + '</button>' +
      '<span class="page-count">' + L('共 ' + lastPage + ' 页', lastPage + ' pages') + '</span>' +
      '</span></nav>';
  }

  async function renderHome(my) {
    showLoading(L('正在读取文章…', 'Loading posts…'));
    var page = Math.max(1, Number((state.route && state.route.page) || 1));
    var params = new URLSearchParams({
      limit: String(PAGE_SIZE),
      offset: String((page - 1) * PAGE_SIZE)
    });
    if (state.query) params.set('q', state.query);
    if (state.category) params.set('category', state.category);
    appendBlockParams(params);
    try {
      var results = await Promise.all([
        request('/posts?' + params.toString(), { auth: true }),
        request('/categories'),
        request('/authors'),
        request('/tags').catch(function () { return { tags: [] }; })
      ]);
      if (my !== ticket) return;
      var total = Number(results[0].total || 0);
      var lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
      if (page > lastPage) {
        location.hash = lastPage > 1 ? '#/page/' + lastPage : '#/';
        return;
      }
      state.posts = results[0].posts || [];
      state.total = total;
      state.page = page;
      state.lastPage = lastPage;
      state.categories = results[1].categories || [];
      state.authors = results[2].authors || [];
      state.tags = results[3].tags || [];
      view.innerHTML = homeHtml();
      setDefaultStatus();
    } catch (e) {
      if (my !== ticket) return;
      renderError(e.message);
    }
  }

  function homeHtml() {
    var allActive = state.category === '';
    var categoryChips =
      '<button class="tag' + (allActive ? ' active' : '') + '" data-action="filter-category" data-category="">' +
      L('全部', 'All') + '</button>' +
      state.categories
        .map(function (c) {
          var active = state.category === c.name;
          return (
            '<button class="tag' + (active ? ' active' : '') + '" data-action="filter-category" data-category="' +
            esc(c.name) + '">' + esc(c.name) + '</button>'
          );
        })
        .join('');

    var rows = state.posts.length
      ? state.posts.map(postRowHtml).join('')
      : '<div class="empty-state"><p class="empty-title">' + L('还没有文章', 'No posts yet') +
        '</p><p class="empty-text">' +
        (state.query || state.category
          ? L('换个关键词或分类试试。', 'Try another keyword or category.')
          : blockedTotal()
            ? L('当前屏蔽设置隐藏了全部文章，可以在上方取消。', 'Your blocking settings hide every post. Adjust them above.')
            : L('管理员登录后即可发布第一篇。', 'Sign in as admin to publish the first post.')) +
        '</p></div>';

    return (
      '<div class="workspace">' +
      '<section class="panel glass main-panel">' +
      '<div class="panel-head"><h1 class="panel-title">' + L('最近文章', 'Recent posts') + '</h1>' +
      '<span class="panel-note"><a class="inline-link" href="#/contributions">' +
      L('贡献墙 →', 'Contribution wall →') + '</a> · ' +
      (state.query || state.category
        ? L('筛选出 ' + state.total + ' 篇', state.total + ' found')
        : postCount(state.total)) +
      (blockedTotal() ? ' · ' + L('已屏蔽 ' + blockedTotal() + ' 项', 'blocking ' + blockedTotal()) : '') +
      (state.lastPage > 1
        ? ' · ' + L('第 ' + state.page + ' / ' + state.lastPage + ' 页',
          'Page ' + state.page + ' of ' + state.lastPage)
        : '') +
      '</span></div>' +
      '<div class="category-strip">' + categoryChips + '</div>' +
      blockBarHtml() +
      blockPanelHtml({ authors: state.authors, categories: state.categories, tags: state.tags }) +
      '<div class="post-list">' + rows + '</div>' +
      paginationHtml() +
      '</section></div>'
    );
  }

  function postBadges(post) {
    var badges = '';
    if (post.pinned) badges += '<span class="badge pin">' + L('置顶', 'Pinned') + '</span>';
    if (post.featured) badges += '<span class="badge featured">' + L('精选', 'Featured') + '</span>';
    if (post.visibility === 'private') {
      badges += '<span class="badge private">' + L('私密', 'Private') + '</span>';
    }
    return badges;
  }

  function postRowHtml(post) {
    var href = '#/post/' + encodeURIComponent(post.slug);
    return (
      '<article class="post-row">' +
      '<a class="post-link" href="' + href + '">' +
      '<h3 class="post-title">' + esc(post.title) + postBadges(post) + '</h3>' +
      '<div class="post-meta">' + esc(fmtDate(post.created_at)) + ' · ' + esc(post.author) + ' · ' +
      esc(post.category) + ' · ' + L(
        Number(post.reading_minutes || 1) + ' 分钟',
        Number(post.reading_minutes || 1) + ' min read'
      ) + '</div>' +
      '<p class="post-excerpt">' + esc(post.excerpt) + '</p>' +
      '</a></article>'
    );
  }

  /* ---------- public: blocking ---------- */

  function facetNames(items) {
    return (items || [])
      .map(function (item) {
        return typeof item === 'string' ? item : (item && item.name) || '';
      })
      .filter(Boolean);
  }

  function blockChipValues(kind, items) {
    var values = facetNames(items);
    blocked[kind].forEach(function (value) {
      if (values.indexOf(value) < 0) values.push(value);
    });
    return values;
  }

  function blockBarHtml() {
    var nw = newsWeatherBlocked();
    var total = blockedTotal();
    return (
      '<div class="block-bar">' +
      '<button class="tag' + (state.blockPanel ? ' active' : '') + '" data-action="toggle-block-panel">' +
      (state.blockPanel ? L('收起屏蔽设置', 'Hide blocking') : L('屏蔽设置', 'Blocking')) + '</button>' +
      '<button class="tag' + (nw ? ' active' : '') + '" data-action="toggle-news-weather">' +
      (nw
        ? L('恢复新闻和天气', 'Unblock news &amp; weather')
        : L('屏蔽所有新闻和天气', 'Block all news &amp; weather')) + '</button>' +
      (total
        ? '<button class="tag" data-action="clear-blocks">' + L('清除全部屏蔽', 'Clear all') + '</button>' +
          '<span class="block-summary">' + L('已屏蔽 ' + total + ' 项', 'Blocking ' + total + ' item(s)') + '</span>'
        : '') +
      '</div>'
    );
  }

  function blockPanelHtml(facets) {
    if (!state.blockPanel) return '';
    facets = facets || {};
    var groups = [
      { kind: 'authors', label: L('作者', 'Authors'), items: facets.authors },
      { kind: 'categories', label: L('主题', 'Topics'), items: facets.categories },
      { kind: 'tags', label: L('标签', 'Tags'), items: facets.tags }
    ];
    var body = groups.map(function (group) {
      var values = blockChipValues(group.kind, group.items);
      var chips = values.length
        ? values.map(function (value) {
          var on = blocked[group.kind].indexOf(value) >= 0;
          return '<button class="tag block-chip' + (on ? ' is-blocked' : '') +
            '" data-action="toggle-block" data-block-kind="' + esc(group.kind) +
            '" data-block-value="' + esc(value) + '"' +
            (on ? ' title="' + L('点击取消屏蔽', 'Click to unblock') + '"' : '') +
            '>' + esc(value) + '</button>';
        }).join('')
        : '<span class="block-empty">' + L('暂无', 'None') + '</span>';
      return '<div class="block-group"><span class="block-label">' + esc(group.label) +
        '</span>' + chips + '</div>';
    }).join('');
    return '<div class="block-panel">' +
      '<p class="block-hint">' + L(
        '点击作者、主题或标签即可屏蔽，再点一次取消。屏蔽只保存在当前浏览器。',
        'Click an author, topic or tag to block it; click again to unblock. Settings stay in this browser.'
      ) + '</p>' + body + '</div>';
  }

  function redrawPublic() {
    if (state.route && state.route.name === 'contributions' && state.contrib) refreshContrib();
    else if (state.route && state.route.name === 'home') view.innerHTML = homeHtml();
    else renderRoute();
  }

  /* ---------- public: contribution wall ---------- */

  var CONTRIB_DAY_MS = 86400000;

  async function renderContributions(my) {
    showLoading(L('正在统计投稿…', 'Counting contributions…'));
    try {
      var params = appendBlockParams(new URLSearchParams({ days: '371' }));
      var data = await request('/contributions?' + params.toString(), { auth: true });
      if (my !== ticket) return;
      state.contrib = data;
      state.contribDay = '';
      refreshContrib();
      setDefaultStatus();
    } catch (e) {
      if (my !== ticket) return;
      renderError(e.message);
    }
  }

  function refreshContrib() {
    var scroller = view.querySelector('.contrib-scroll');
    var left = scroller ? scroller.scrollLeft : null;
    view.innerHTML = contributionsHtml();
    var next = view.querySelector('.contrib-scroll');
    if (next) next.scrollLeft = left === null ? next.scrollWidth : left;
  }

  function contribCount(day) {
    if (!day) return 0;
    if (!state.contribAuthor) return day.count || 0;
    return (day.by && day.by[state.contribAuthor]) || 0;
  }

  function contribShade(n, max) {
    if (!n) return 0;
    if (max <= 1) return 100;
    var ratio = (n - 1) / (max - 1);
    return Math.round(16 + 84 * Math.sqrt(ratio));
  }

  function contribWeeks(data) {
    var byDate = {};
    (data.days || []).forEach(function (day) {
      byDate[day.date] = day;
    });
    var start = Date.parse(data.from + 'T00:00:00Z');
    var end = Date.parse(data.to + 'T00:00:00Z');
    var first = start - new Date(start).getUTCDay() * CONTRIB_DAY_MS;
    var weeks = [];
    var seq = [];
    for (var t = first; t <= end; t += CONTRIB_DAY_MS) {
      var d = new Date(t);
      var iso = d.toISOString().slice(0, 10);
      var col = Math.floor((t - first) / (7 * CONTRIB_DAY_MS));
      if (!weeks[col]) weeks[col] = [null, null, null, null, null, null, null];
      var inRange = iso >= data.from && iso <= data.to;
      var cell = inRange ? byDate[iso] || { date: iso, count: 0, posts: [], by: {} } : null;
      weeks[col][d.getUTCDay()] = cell;
      if (cell) seq.push(cell);
    }
    var months = [];
    var lastKey = '';
    weeks.forEach(function (week, col) {
      var sample = '';
      for (var i = 0; i < 7; i += 1) {
        if (week[i]) {
          sample = week[i].date;
          break;
        }
      }
      if (!sample) return;
      var key = sample.slice(0, 7);
      if (key !== lastKey) {
        lastKey = key;
        months.push({ col: col, key: key });
      }
    });
    return { weeks: weeks, months: months, seq: seq };
  }

  function contribMonthsHtml(months) {
    var names = lang === 'en'
      ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
      : [];
    return months
      .map(function (m) {
        var num = Number(m.key.slice(5, 7)) - 1;
        var label = lang === 'en' ? names[num] : Number(m.key.slice(5, 7)) + '月';
        return '<span style="grid-column:' + (m.col + 1) + '">' + esc(label) + '</span>';
      })
      .join('');
  }

  function contribCellsHtml(weeks, max) {
    var out = '';
    weeks.forEach(function (week) {
      for (var i = 0; i < 7; i += 1) {
        var day = week[i];
        if (!day) {
          out += '<span class="contrib-cell pad"></span>';
          continue;
        }
        var n = contribCount(day);
        var title = day.date + ' · ' + L(n + ' 篇', n + (n === 1 ? ' post' : ' posts'));
        var listed = day.posts
          .filter(function (p) {
            return !state.contribAuthor || p.author === state.contribAuthor;
          })
          .slice(0, 4)
          .map(function (p) {
            return esc(p.title);
          });
        if (listed.length) title += '&#10;' + listed.join('&#10;');
        var shade = contribShade(n, max);
        var style = shade
          ? ' style="background:color-mix(in srgb,var(--az-accent) ' + shade + '%,transparent)"'
          : '';
        var cls = 'contrib-cell' + (state.contribDay === day.date ? ' is-active' : '');
        out += '<span class="' + cls + '"' + style + ' data-action="contrib-day" data-date="' + day.date +
          '" title="' + title + '"></span>';
      }
    });
    return out;
  }

  function contribDayHtml() {
    if (!state.contribDay || !state.contrib) return '';
    var day = null;
    (state.contrib.days || []).forEach(function (item) {
      if (item.date === state.contribDay) day = item;
    });
    var posts = day ? day.posts : [];
    if (state.contribAuthor) {
      posts = posts.filter(function (p) {
        return p.author === state.contribAuthor;
      });
    }
    var body = posts.length
      ? '<ul class="contrib-day-posts">' + posts.map(function (p) {
        return '<li><a class="inline-link" href="#/post/' + encodeURIComponent(p.slug) + '">' +
          esc(p.title) + '</a><span class="contrib-day-author">' + esc(p.author) + '</span></li>';
      }).join('') + '</ul>'
      : '<p class="empty-text">' + L('这一天没有文章。', 'Nothing published on this day.') + '</p>';
    return (
      '<div class="contrib-day">' +
      '<div class="contrib-day-head"><strong>' + esc(state.contribDay) + '</strong>' +
      '<button class="tag" data-action="contrib-close-day">' + L('收起', 'Close') + '</button></div>' +
      body + '</div>'
    );
  }

  function contributionsHtml() {
    var data = state.contrib;
    if (!data) return '';
    var grid = contribWeeks(data);
    var seq = grid.seq;
    var activeDays = 0;
    var longest = 0;
    var run = 0;
    var total = 0;
    var maxDay = 0;
    seq.forEach(function (day) {
      var n = contribCount(day);
      total += n;
      if (n > maxDay) maxDay = n;
      if (n > 0) {
        activeDays += 1;
        run += 1;
        if (run > longest) longest = run;
      } else {
        run = 0;
      }
    });

    var chips = '<button class="tag' + (state.contribAuthor ? '' : ' active') +
      '" data-action="contrib-author" data-author="">' + L('全部', 'All') + '</button>' +
      (data.authors || []).map(function (author) {
        var active = state.contribAuthor === author.name;
        return '<button class="tag' + (active ? ' active' : '') + '" data-action="contrib-author" data-author="' +
          esc(author.name) + '">' + esc(author.name) + ' <span class="contrib-chip-count">' +
          author.count + '</span></button>';
      }).join('');

    var facets = data.facets || { authors: data.authors || [], categories: [], tags: [] };
    var weekdays = lang === 'en'
      ? ['', 'Mon', '', 'Wed', '', 'Fri', '']
      : ['', '一', '', '三', '', '五', ''];
    var legend = '<span class="contrib-scale" aria-hidden="true"></span>';

    return (
      '<div class="workspace"><section class="panel glass main-panel">' +
      '<div class="panel-head"><h1 class="panel-title">' + L('贡献墙', 'Contribution wall') + '</h1>' +
      '<span class="panel-note">' + L('近 53 周', 'Last 53 weeks') + ' · ' +
      L(total + ' 篇', total + (total === 1 ? ' post' : ' posts')) +
      (blockedTotal() ? ' · ' + L('已屏蔽 ' + blockedTotal() + ' 项', 'blocking ' + blockedTotal()) : '') +
      '</span></div>' +
      '<p class="contrib-intro">' + L(
        '每格是一天，颜色越深表示当天发布的文章越多。点格子可以看当天的文章。',
        'Each square is a day; darker means more posts published. Click a square to see that day’s posts.'
      ) + '</p>' +
      '<div class="contrib-chips">' + chips + '</div>' +
      blockBarHtml() +
      blockPanelHtml(facets) +
      '<div class="contrib-scroll"><div class="contrib-grid-wrap">' +
      '<div class="contrib-topline"><span class="contrib-gutter"></span>' +
      '<div class="contrib-months" style="grid-template-columns:repeat(' + grid.weeks.length +
      ',var(--contrib-cell))">' + contribMonthsHtml(grid.months) + '</div></div>' +
      '<div class="contrib-main">' +
      '<div class="contrib-weekdays">' + weekdays.map(function (w) {
        return '<span>' + esc(w) + '</span>';
      }).join('') + '</div>' +
      '<div class="contrib-grid" style="grid-template-columns:repeat(' + grid.weeks.length +
      ',var(--contrib-cell))">' + contribCellsHtml(grid.weeks, maxDay) + '</div>' +
      '</div></div></div>' +
      '<div class="contrib-foot">' +
      '<span class="contrib-legend">' + L('少', 'Less') + legend + L('多', 'More') + '</span>' +
      '<span class="contrib-legend-note">' + L(
        maxDay ? '篇/天：1 → ' + maxDay : '篇/天：0',
        maxDay ? 'posts/day: 1 → ' + maxDay : 'posts/day: 0'
      ) + '</span>' +
      '<span class="contrib-summary">' + L(
        '活跃 ' + activeDays + ' 天 · 最长连续 ' + longest + ' 天',
        activeDays + ' active days · longest streak ' + longest
      ) + '</span></div>' +
      contribDayHtml() +
      '</section></div>'
    );
  }

  /* ---------- public: article ---------- */

  async function renderArticle(slug, my) {
    showLoading(L('正在读取文章…', 'Loading post…'));
    try {
      var metaOnly = /^https:\/\//i.test(API);
      var data = await request('/posts/' + encodeURIComponent(slug) + (metaOnly ? '?meta=1' : ''), {
        auth: true
      });
      if (my !== ticket) return;
      var post = data.post;
      var readerUrl = await authorizedRendererUrl(post);
      if (my !== ticket) return;
      view.innerHTML = articleHtml(post, readerUrl);
      setDefaultStatus();
    } catch (e) {
      if (my !== ticket) return;
      if (e.status === 404) {
        view.innerHTML =
          '<div class="workspace"><section class="panel glass main-panel">' +
          '<div class="empty-state"><p class="empty-title">' + L('文章不存在', 'Post not found') + '</p>' +
          '<p class="empty-text">' +
          L(
            '它可能已被删除、链接有误，或者这是一篇需要令牌登录的私密文章。',
            'It may have been deleted, the link is wrong, or this is a private post that needs a token.'
          ) +
          '</p><div class="publish-actions">' +
          (!state.role
            ? '<a class="az-button" href="#/login">' + L('登录', 'Sign in') + '</a>'
            : '') +
          '<a class="az-button" href="#/">' + L('返回文章列表', 'Back to posts') +
          '</a></div></div></section></div>';
      } else {
        renderError(e.message);
      }
    }
  }

  function articleHtml(post, readerUrl) {
    var tags = (post.tags || [])
      .map(function (tag) {
        return '<button class="tag" data-action="tag-search" data-tag="' + esc(tag) + '">' + esc(tag) + '</button>';
      })
      .join('');

    return (
      '<div class="workspace article-workspace">' +
      '<section class="panel glass main-panel article-panel">' +
      '<div class="article-head">' +
      '<a class="back-link" href="#/">← ' + L('返回文章列表', 'Back to posts') + '</a>' +
      '<div class="article-title-row">' +
      '<h1 class="article-title">' + esc(post.title) + postBadges(post) + '</h1>' +
      (tags ? '<div class="tag-list article-tags">' + tags + '</div>' : '') +
      '</div>' +
      '<div class="article-meta">' + esc(fmtDate(post.created_at)) + ' · ' + esc(post.author) + ' · ' +
      esc(post.category) + ' · ' + L(
        Number(post.reading_minutes || 1) + ' 分钟',
        Number(post.reading_minutes || 1) + ' min read'
      ) +
      ' · <a class="inline-link" href="' + esc(readerUrl) + '" target="_blank" rel="noopener">' +
      L('新标签页打开', 'Open in a new tab') + '</a></div>' +
      '</div>' +
      '<div class="reader-shell">' +
      '<iframe class="reader-frame" src="' + esc(readerUrl) + '" title="' + esc(post.title) +
      '" loading="eager" referrerpolicy="no-referrer"' +
      ' sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"></iframe>' +
      '</div>' +
      '</section></div>'
    );
  }

  /* ---------- admin: entry ---------- */

  async function renderAdmin(route, my) {
    if (!state.role) {
      renderLogin('', 'admin');
      return;
    }
    if (state.role === 'reader') {
      renderReaderNotice();
      return;
    }
    state.previewMode = false;
    try {
      await loadTaxonomy(false);
      if (state.isAdmin) {
        var results = await Promise.all([
          request('/admin/reviews', { auth: true }),
          request('/admin/readers', { auth: true })
        ]);
        if (my !== ticket) return;
        state.reviewItems = results[0].reviews || [];
        state.readers = results[1].readers || [];
      } else {
        state.reviewItems = [];
        state.readers = [];
      }
      if (route.edit) {
        var data = await request('/admin/posts/' + encodeURIComponent(route.edit), { auth: true });
        if (my !== ticket) return;
        state.editingSlug = data.post.slug;
        state.draft = postToDraft(data.post);
        state.editingDeleted = Boolean(data.post.deleted);
        state.draftStatus = data.post.status || 'published';
        state.draftNote = data.post.review_note || '';
        state.draftPendingEdit = data.pending_edit || null;
        state.versions = data.versions || [];
        state.currentVersion = state.versions.length ? state.versions[0].version : 0;
      } else if (state.adminTab === 'logs' && state.isAdmin) {
        await loadLogs();
      } else if (state.adminTab === 'review' && state.isAdmin) {
        // review items were loaded above
      } else {
        applyTaxonomyDefaults();
        if (state.adminTab === 'manage') {
          var manageData = await Promise.all([
            request('/admin/posts', { auth: true }),
            request('/admin/push', { auth: true }).catch(function () {
              return { enabled: false, subscribers: 0 };
            })
          ]);
          if (my !== ticket) return;
          var list = manageData[0];
          state.adminPosts = list.posts || [];
          state.pushEnabled = Boolean(manageData[1].enabled);
          state.pushSubscribers = Number(manageData[1].subscribers || 0);
          var available = {};
          state.adminPosts.forEach(function (post) {
            if (!post.deleted) available[post.slug] = true;
          });
          Object.keys(state.selectedSlugs).forEach(function (slug) {
            if (!available[slug]) delete state.selectedSlugs[slug];
          });
        }
      }
      if (my !== ticket) return;
      view.innerHTML = adminHtml();
      setDefaultStatus();
    } catch (e) {
      if (authError(e)) return;
      if (my !== ticket) return;
      renderError(e.message);
    }
  }

  async function loadTaxonomy(force) {
    if (!force && state.categories.length && state.authors.length) return;
    var results = await Promise.all([request('/categories'), request('/authors')]);
    state.categories = results[0].categories || [];
    state.authors = results[1].authors || [];
  }

  function applyTaxonomyDefaults() {
    if (state.editingSlug) return;
    if (state.role === 'author') {
      state.draft.author = state.authorName;
      if (!state.draft.category && state.categories.length) state.draft.category = state.categories[0].name;
    } else if (!state.draft.author) {
      state.draft.author = AI_AUTHOR;
    }
  }

  function renderLogin(message, mode) {
    var isPublic = mode === 'public';
    view.innerHTML =
      '<div class="login-screen"><section class="panel glass login-panel">' +
      '<h1 class="login-title">' + (isPublic ? L('登录', 'Sign in') : L('管理', 'Admin')) + '</h1>' +
      '<p class="login-sub">' +
      (isPublic
        ? L(
          '用令牌登录。管理员、作者和读者都可以登录；读者登录后能看到指定给你的私密文章。',
          'Sign in with a token. Admin, authors and readers can sign in; readers can open private posts shared with them.'
        )
        : L(
          '输入管理员令牌或作者令牌，进入对应的写作与文章管理界面。',
          'Enter an admin token or your author token to manage posts.'
        )) +
      '</p><form id="login-form" autocomplete="off">' +
      '<label class="field"><span class="field-label">' + L('登录令牌', 'Access token') + '</span>' +
      '<input id="token-input" class="az-input login-input" type="password" placeholder="' +
      L('粘贴令牌…', 'Paste token…') + '" autocomplete="current-password"></label>' +
      (message ? '<p class="form-error">' + esc(message) + '</p>' : '') +
      '<button class="az-confirm login-submit" type="submit">' +
      (isPublic ? L('登录', 'Sign in') : L('进入管理台', 'Enter dashboard')) + '</button>' +
      '</form>' +
      '<p class="login-hint">' +
      L(
        '令牌只保存在当前标签页的 sessionStorage 中，关闭标签页即清除。',
        'The token lives in this tab’s sessionStorage and is cleared when the tab closes.'
      ) +
      '</p><a class="op login-back" href="#/">← ' + L('返回博客', 'Back to blog') + '</a>' +
      (isPublic && state.role
        ? '<button class="op login-back" data-action="logout">' + L('退出当前登录', 'Sign out') + '</button>'
        : '') +
      '</section></div>';
    var input = document.getElementById('token-input');
    if (input) input.focus();
  }

  function renderReaderNotice() {
    view.innerHTML =
      '<div class="workspace"><section class="panel glass main-panel">' +
      '<div class="empty-state"><p class="empty-title">' + L('读者账号', 'Reader account') + '</p>' +
      '<p class="empty-text">' +
      L(
        '读者账号没有管理权限。请返回博客，阅读指定给你的私密文章。',
        'Reader accounts have no admin access. Return to the blog to read private posts shared with you.'
      ) +
      '</p><div class="publish-actions"><a class="az-button" href="' + hrefFor('index.html') + '">' +
      L('返回博客', 'Back to blog') + '</a>' +
      '<button class="op" data-action="logout">' + L('退出', 'Sign out') + '</button></div>' +
      '</div></section></div>';
    setDefaultStatus();
  }

  /* ---------- admin: layout ---------- */

  function adminHtml() {
    var write = state.adminTab === 'write';
    var manage = state.adminTab === 'manage';
    var review = state.isAdmin && state.adminTab === 'review';
    var logs = state.isAdmin && state.adminTab === 'logs';
    return (
      '<div class="workspace admin-workspace">' +
      '<section class="panel glass main-panel admin-main">' +
      '<div class="admin-bar">' +
      '<div class="tabs">' +
      '<button class="tab' + (write ? ' active' : '') + '" data-action="admin-write">' +
      L('写作', 'Write') + '</button>' +
      '<button class="tab' + (manage ? ' active' : '') + '" data-action="admin-manage">' +
      L('文章管理', 'Posts') + '</button>' +
      (state.isAdmin
        ? '<button class="tab' + (review ? ' active' : '') + '" data-action="admin-review">' +
          L('审核', 'Review') +
          (state.reviewItems.length ? '<span class="tab-count">' + state.reviewItems.length + '</span>' : '') +
          '</button>'
        : '') +
      (state.isAdmin
        ? '<button class="tab' + (logs ? ' active' : '') + '" data-action="admin-logs">' +
          L('日志', 'Logs') + '</button>'
        : '') +
      '</div>' +
      '<div class="admin-bar-ops">' +
      '<button class="az-button new-post-btn" data-action="new-post">' +
      L('写新文章', 'New post') + '</button>' +
      (state.isAdmin
        ? '<button class="op ai-settings-btn" data-action="ai-settings" title="' +
          L('配置 DeepSeek API Key', 'Configure DeepSeek API key') + '">' +
          L('AI 设置', 'AI settings') + '</button>'
        : '') +
      (state.role === 'author' ? '<span class="admin-state">' + esc(state.authorName) + '</span>' : '') +
      (state.editingSlug && !manage ? '<span class="admin-state">' + L('编辑中', 'Editing') + '</span>' : '') +
      '<a class="op" href="' + hrefFor('index.html') + '">' + L('博客', 'Blog') + '</a>' +
      '<button class="op" data-action="logout">' + L('退出', 'Sign out') + '</button>' +
      '</div></div>' +
      (logs ? logsHtml() : review ? reviewHtml() : manage ? manageHtml() : editorHtml()) +
      '<div class="admin-bottom">' +
      (logs || review
        ? ''
        : manage
          ? (state.isAdmin ? statsPanel() : '') + taxonomyPanel()
          : publishPanel() + versionsPanel() + taxonomyPanel()) +
      '</div>' +
      '</section></div>'
    );
  }

  function reviewBanner() {
    if (!state.editingSlug) return '';
    var bits = [];
    if (state.draftStatus === 'pending') {
      bits.push(
        '<div class="banner">' + (state.isAdmin
          ? L('这篇文章还在等待审核。', 'This post is still waiting for review.')
          : L('文章正在等待管理员审核，通过后才会公开。', 'This post is waiting for admin review. It goes public once approved.')) +
        (state.draftNote ? L('：', ': ') + esc(state.draftNote) : '') +
        '</div>'
      );
    } else if (state.draftStatus === 'rejected') {
      bits.push(
        '<div class="banner">' + L('文章被驳回', 'This post was rejected') +
        (state.draftNote ? L('：', ': ') + esc(state.draftNote) : '') +
        (state.isAdmin ? L('。', '.') : L('。修改后可再次提交审核。', '. Edit it and submit again.')) +
        '</div>'
      );
    }
    var pending = state.draftPendingEdit;
    if (pending && pending.status === 'pending') {
      bits.push(
        '<div class="banner">' + (state.isAdmin
          ? L('这篇文章有一份待审核的修改，直接保存会放弃这份修改。', 'This post has an edit waiting for review; saving here discards it.')
          : L('你的修改正在等待管理员审核，公开页面仍显示旧版本。', 'Your edit is waiting for admin review; the public page still shows the old version.')) +
        (pending.note ? L('：', ': ') + esc(pending.note) : '') +
        (state.isAdmin
          ? '<button class="op" data-action="admin-review">' + L('去审核', 'Review it') + '</button>'
          : '') +
        '</div>'
      );
    } else if (pending && pending.status === 'rejected') {
      bits.push(
        '<div class="banner">' + L('上次修改未通过', 'Your last edit was rejected') +
        (pending.note ? L('：', ': ') + esc(pending.note) : '') +
        (state.isAdmin ? L('。', '.') : L('。修改后可重新提交。', '. You can edit and submit again.')) +
        '</div>'
      );
    }
    return bits.join('');
  }

  function editorHtml() {
    var d = state.draft;
    var editing = !!state.editingSlug;
    var previewing = state.previewMode;
    var authorOptions = state.authors
      .map(function (a) {
        return '<option value="' + esc(a.name) + '"></option>';
      })
      .join('');
    var categoryOptions = state.categories
      .map(function (c) {
        return '<option value="' + esc(c.name) + '"></option>';
      })
      .join('');
    var categorySelectOptions = state.categories
      .map(function (c) {
        return '<option value="' + esc(c.name) + '"' +
          (c.name === d.category ? ' selected' : '') + '>' + esc(c.name) + '</option>';
      })
      .join('');
    if (d.category && !state.categories.some(function (c) { return c.name === d.category; })) {
      categorySelectOptions = '<option value="' + esc(d.category) + '" selected>' +
        esc(d.category) + '</option>' + categorySelectOptions;
    }

    return (
      '<div class="editor">' +
      (state.editingDeleted
        ? '<div class="banner">' + L('这篇文章在回收站中，保存已禁用。', 'This post is in the trash. Saving is disabled.') +
          '<button class="op" data-action="restore-post" data-slug="' + esc(state.editingSlug) + '">' +
          L('恢复到文章列表', 'Restore to posts') + '</button></div>'
        : '') +
      reviewBanner() +
      '<input class="az-input editor-title" data-field="title" value="' + esc(d.title) +
      '" placeholder="' + (state.isAdmin
        ? L('文章标题（留空由 AI 生成）', 'Post title (blank = AI generates)')
        : L('文章标题', 'Post title')) +
      '" aria-label="' + L('文章标题', 'Post title') + '">' +
      '<div class="editor-meta">' +
      (state.role === 'author'
        ? '<span class="field inline"><span class="field-label">' + L('作者', 'Author') +
          '</span><span class="readonly-value">' + esc(state.authorName) + '</span></span>'
        : '<label class="field inline"><span class="field-label">' + L('作者', 'Author') + '</span>' +
          '<input class="az-input" data-field="author" list="author-options" value="' + esc(d.author) +
          '" placeholder="' + L('佚名', 'Anonymous') + '"></label>') +
      '<label class="field inline"><span class="field-label">' + L('分类', 'Category') + '</span>' +
      (state.role === 'author'
        ? '<select class="az-input" data-field="category" aria-label="' + L('分类', 'Category') + '">' +
          categorySelectOptions + '</select>'
        : '<input class="az-input" data-field="category" list="category-options" value="' + esc(d.category) +
          '" placeholder="' + L('留空由 AI 生成', 'Blank = AI generates') + '">') +
      '</label>' +
      '<label class="field inline"><span class="field-label">' + L('发布', 'Published') + '</span>' +
      '<input class="az-input" type="datetime-local" data-field="created_at" value="' + esc(d.created_at) + '"></label>' +
      (editing
        ? '<span class="field inline"><span class="field-label">' + L('标识', 'Slug') + '</span><span class="slug-text">' +
          esc(d.slug) + '</span></span>'
        : '<label class="field inline"><span class="field-label">' + L('标识', 'Slug') + '</span>' +
          '<input class="az-input" data-field="slug" value="' + esc(d.slug) + '" placeholder="' +
          L('自动生成', 'Auto') + '"></label>') +
      '</div>' +
      '<div class="editor-tabs">' +
      '<button class="tab' + (previewing ? '' : ' active') + '" data-action="editor-tab" data-tab="write">' +
      L('编辑', 'Write') + '</button>' +
      '<button class="tab' + (previewing ? ' active' : '') + '" data-action="editor-tab" data-tab="preview">' +
      L('预览', 'Preview') + '</button>' +
      '<span id="char-count" class="char-count">' +
      L(d.content.length + ' 字', d.content.length + ' chars') + '</span>' +
      '</div>' +
      '<div class="md-toolbar">' +
      '<button class="op" data-action="md-insert" data-kind="heading">' + L('标题', 'Heading') + '</button>' +
      '<button class="op" data-action="md-insert" data-kind="bold">' + L('粗体', 'Bold') + '</button>' +
      '<button class="op" data-action="md-insert" data-kind="italic">' + L('斜体', 'Italic') + '</button>' +
      '<button class="op" data-action="md-insert" data-kind="code">' + L('代码', 'Code') + '</button>' +
      '<button class="op" data-action="md-insert" data-kind="math">' + L('公式', 'Math') + '</button>' +
      '<button class="op" data-action="md-insert" data-kind="mathblock">' + L('公式块', 'Math block') + '</button>' +
      '<button class="op" data-action="md-insert" data-kind="link">' + L('链接', 'Link') + '</button>' +
      '<button class="op" data-action="md-image">' + L('图片', 'Image') + '</button>' +
      '<button class="op" data-action="md-insert" data-kind="quote">' + L('引用', 'Quote') + '</button>' +
      '<button class="op" data-action="md-insert" data-kind="list">' + L('列表', 'List') + '</button>' +
      '<button class="op" data-action="md-insert" data-kind="codeblock">' + L('代码块', 'Code block') + '</button>' +
      '</div>' +
      '<input id="image-input" type="file" accept="image/png,image/jpeg,image/gif,image/webp" multiple hidden>' +
      '<div id="editor-pane" class="editor-pane"' + (previewing ? ' hidden' : '') + '>' +
      '<textarea id="content-editor" class="az-textarea editor-textarea" data-field="content" ' +
      'placeholder="' + L(
        '用 Markdown 写作，支持 $行内公式$ 与 $$独立公式$$…',
        'Write in Markdown. Inline $math$ and $$display math$$ are supported…'
      ) + '">' + esc(d.content) + '</textarea>' +
      '</div>' +
      '<div id="editor-preview" class="editor-preview"' + (previewing ? '' : ' hidden') + '></div>' +
      '</div>' +
      '<datalist id="author-options">' + authorOptions + '</datalist>' +
      '<datalist id="category-options">' + categoryOptions + '</datalist>'
    );
  }

  function publishButtonText() {
    if (state.aiBusy) return L('AI 生成中…', 'Generating…');
    if (state.saving) return L('保存中…', 'Saving…');
    if (state.editingDeleted) return L('文章在回收站', 'In trash');
    if (state.role === 'author') {
      if (!state.editingSlug) return L('提交审核', 'Submit for review');
      if (state.draftStatus === 'published') return L('提交修改审核', 'Submit edit for review');
      return L('保存并重新提交', 'Save & resubmit');
    }
    if (state.editingSlug && state.draftStatus !== 'published') {
      return L('保存并公开', 'Save & publish');
    }
    return state.editingSlug ? L('保存修改', 'Save changes') : L('发布文章', 'Publish post');
  }

  function accessPickerHtml(d) {
    function group(kind, label, items, chosen) {
      if (!items.length) {
        return '<p class="hint">' + L('暂无' + label + '。', 'No ' + label + ' yet.') + '</p>';
      }
      return (
        '<div class="access-group"><div class="tax-head"><span>' + label + '</span></div>' +
        '<div class="access-list">' +
        items.map(function (item) {
          var checked = chosen.indexOf(item.name) >= 0;
          return '<label class="check"><input type="checkbox" data-access-kind="' + kind +
            '" data-access-name="' + esc(item.name) + '"' + (checked ? ' checked' : '') + '>' +
            esc(item.name) + '</label>';
        }).join('') +
        '</div></div>'
      );
    }
    return (
      '<div class="access-picker">' +
      '<p class="hint">' +
      L(
        '只有管理员、文章作者和你勾选的人能看到这篇私密文章。',
        'Only the admin, the post author and the people you tick can see this private post.'
      ) +
      '</p>' +
      group('author', L('作者', 'Authors'), state.authors, d.accessAuthors) +
      group('reader', L('读者用户', 'Readers'), state.readers, d.accessReaders) +
      '</div>'
    );
  }

  function publishPanel() {
    var d = state.draft;
    var editing = !!state.editingSlug;
    return (
      '<section class="panel glass side-panel publish-panel">' +
      '<div class="panel-head"><h2 class="panel-title">' + L('发布', 'Publish') + '</h2></div>' +
      '<label class="field"><span class="field-label">' + L('标签', 'Tags') + '</span>' +
      '<input class="az-input" data-field="tags" value="' + esc(d.tags) + '" placeholder="' +
      L('用逗号分隔', 'Comma separated') + '"></label>' +
      '<label class="field"><span class="field-label">' + L('摘要', 'Excerpt') + '</span>' +
      '<textarea class="az-textarea small" data-field="excerpt" rows="3" placeholder="' +
      L('留空则自动截取', 'Auto-generated if empty') + '">' +
      esc(d.excerpt) + '</textarea></label>' +
      (state.isAdmin
        ? '<div class="flag-row">' +
          '<label class="check"><input type="checkbox" data-flag="pinned"' + (d.pinned ? ' checked' : '') + '>' +
          L('置顶', 'Pinned') + '</label>' +
          '<label class="check"><input type="checkbox" data-flag="featured"' + (d.featured ? ' checked' : '') + '>' +
          L('精选', 'Featured') + '</label>' +
          '</div>' +
          '<div class="field"><span class="field-label">' + L('可见性', 'Visibility') + '</span>' +
          '<div class="flag-row">' +
          '<label class="check"><input type="radio" name="visibility" data-visibility="public"' +
          (d.visibility !== 'private' ? ' checked' : '') + '>' + L('公开', 'Public') + '</label>' +
          '<label class="check"><input type="radio" name="visibility" data-visibility="private"' +
          (d.visibility === 'private' ? ' checked' : '') + '>' + L('私密', 'Private') + '</label>' +
          '</div>' +
          (d.visibility === 'private' ? accessPickerHtml(d) : '') +
          '</div>' +
          (!editing && d.visibility !== 'private'
            ? '<div class="flag-row notify-row">' +
              '<label class="check"><input type="checkbox" data-notify' +
              (d.notify ? ' checked' : '') + '>' + L('向订阅者发送提醒', 'Notify subscribers') +
              '</label></div>'
            : '')
        : '') +
      '<div class="publish-actions">' +
      '<button class="az-confirm publish-button" data-action="publish"' +
      (state.saving || state.aiBusy || state.editingDeleted ? ' disabled' : '') + '>' +
      publishButtonText() + '</button>' +
      (editing
        ? '<a class="op" href="' + esc(rendererUrlFromMarkdown(d.content)) + '" target="_blank" rel="noopener">' +
          L('新标签页预览', 'Preview in new tab') + '</a>' +
          (state.draftStatus === 'published'
            ? '<a class="op" href="' + hrefFor('index.html', '#/post/' + encodeURIComponent(state.editingSlug)) + '"' +
              (d.visibility === 'private' ? '' : ' target="_blank" rel="noopener"') + '>' +
              L('查看文章', 'View post') + '</a>'
            : '') +
          (state.isAdmin && state.draftStatus === 'published' && d.visibility !== 'private'
            ? '<button class="op" data-action="notify-post" data-slug="' +
              esc(state.editingSlug) + '">' + L('通知订阅者', 'Notify subscribers') + '</button>'
            : '')
        : '<button class="op" data-action="clear-draft">' + L('清空', 'Clear') + '</button>') +
      '</div>' +
      '<p class="hint">' +
      (editing
        ? (state.role === 'author'
          ? (state.draftStatus === 'published'
            ? L('修改需管理员审核，通过后公开页面才会更新。', 'Edits need admin approval before the public page updates.')
            : L('保存后会重新进入审核，通过后才会公开。', 'Saving sends it back for review. It goes public once approved.'))
          : L(
            '正在编辑 ' + esc(state.editingSlug) + (state.currentVersion ? ' · 第 ' + state.currentVersion + ' 版' : ''),
            'Editing ' + esc(state.editingSlug) + (state.currentVersion ? ' · v' + state.currentVersion : '')
          ))
        : (state.role === 'author'
          ? L('提交后需管理员审核通过才会公开。', 'Submitted posts go public after an admin approves them.')
          : L('发布后立即出现在文章列表，并保存第一个版本。', 'Goes live immediately and saves version 1.'))) +
      '</p>' +
      '</section>'
    );
  }

  function versionsPanel() {
    if (!state.editingSlug) return '';
    var labels = {
      create: L('创建', 'Created'),
      update: L('编辑', 'Edited'),
      delete: L('删除', 'Deleted'),
      restore: L('恢复', 'Restored'),
      approve: L('审核通过', 'Approved'),
      reject: L('驳回', 'Rejected')
    };
    var rows = state.versions.length
      ? state.versions
          .map(function (v) {
            var current = v.version === state.currentVersion;
            return (
              '<div class="version-row' + (current ? ' current' : '') + '">' +
              '<span class="version-label">#' + v.version + ' · ' + esc(labels[v.action] || v.action) + '</span>' +
              '<span class="version-time">' + esc(fmtShort(v.saved_at)) + '</span>' +
              '<span class="version-ops">' +
              '<button class="op" data-action="view-version" data-version="' + v.version + '">' +
              L('查看', 'View') + '</button>' +
              (current ? '' : '<button class="op" data-action="restore-version" data-version="' + v.version + '">' +
                L('恢复', 'Restore') + '</button>') +
              '</span></div>'
            );
          })
          .join('')
      : '<p class="hint">' + L('暂无版本记录。', 'No versions yet.') + '</p>';
    return (
      '<section class="panel glass side-panel versions-panel">' +
      '<div class="panel-head"><h2 class="panel-title">' + L('版本', 'Versions') + '</h2>' +
      '<span class="panel-note">' + versionCount(state.versions.length) + '</span></div>' +
      '<div class="version-list">' + rows + '</div>' +
      '</section>'
    );
  }

  function taxonomyPanel() {
    function rowsFor(kind, manageable) {
      var isAuthor = kind === 'author';
      var isReader = kind === 'reader';
      var items = isReader ? state.readers : (isAuthor ? state.authors : state.categories);
      if (!items.length) return '<p class="hint">' + L('暂无。', 'None.') + '</p>';
      return items
        .map(function (item) {
          return (
            '<div class="tax-row">' +
            (isReader
              ? '<span class="tax-name">' + esc(item.name) + '</span>'
              : '<button class="tax-name" data-action="tax-pick" data-kind="' + kind + '" data-name="' +
                esc(item.name) + '">' + esc(item.name) + '</button>') +
            '<span class="tax-count">' +
            (isReader ? L('读者', 'Reader') : Number(item.count || 0)) +
            '</span>' +
            (isAuthor && manageable
              ? '<button class="op tax-token" data-action="rename-author" data-name="' + esc(item.name) + '">' +
                L('改名', 'Rename') + '</button>'
              : '') +
            ((isAuthor || isReader) && manageable
              ? '<button class="op tax-token" data-action="issue-token" data-kind="' + kind + '" data-name="' +
                esc(item.name) + '">' +
                (item.has_token ? L('换令牌', 'New token') : L('发令牌', 'Token')) + '</button>' +
                (item.has_token
                  ? '<button class="op tax-token" data-action="revoke-token" data-kind="' + kind +
                    '" data-name="' + esc(item.name) + '">' + L('撤销', 'Revoke') + '</button>'
                  : '')
              : '') +
            (manageable
              ? '<button class="op tax-del" data-action="tax-delete" data-kind="' + kind + '" data-name="' +
                esc(item.name) + '" title="' + L('删除', 'Delete') + '">×</button>'
              : '') +
            '</div>'
          );
        })
        .join('');
    }

    function block(kind, manageable) {
      var isCat = kind === 'category';
      var isReader = kind === 'reader';
      var label = isCat
        ? L('分类', 'Categories')
        : isReader ? L('读者用户', 'Readers') : L('作者', 'Authors');
      var newLabel = isCat
        ? L('新分类', 'New category')
        : isReader ? L('新读者', 'New reader') : L('新作者', 'New author');
      return (
        '<div class="tax-block"><div class="tax-head"><span>' + label + '</span><span class="tax-hint">' +
        (isReader ? '' : L('点击选用', 'Click to use')) + '</span></div>' +
        '<div class="tax-list">' + rowsFor(kind, manageable) + '</div>' +
        (manageable
          ? '<div class="tax-add"><input id="tax-' + kind + '-input" class="az-input" placeholder="' + newLabel +
            '" aria-label="' + newLabel + '"><button class="az-button" data-action="tax-add" data-kind="' + kind + '">' +
            L('添加', 'Add') + '</button></div>'
          : '') +
        '</div>'
      );
    }

    if (!state.isAdmin) {
      return (
        '<section class="panel glass side-panel tax-panel">' +
        '<div class="panel-head"><h2 class="panel-title">' + L('分类', 'Categories') + '</h2></div>' +
        '<div class="tax-block"><div class="tax-head"><span></span><span class="tax-hint">' +
        L('点击选用', 'Click to use') + '</span></div>' +
        '<div class="tax-list">' + rowsFor('category', false) + '</div></div>' +
        '</section>'
      );
    }

    return (
      '<section class="panel glass side-panel tax-panel">' +
      '<div class="panel-head"><h2 class="panel-title">' +
      L('分类、作者与读者', 'Categories, authors & readers') + '</h2></div>' +
      block('category', true) +
      block('author', true) +
      block('reader', true) +
      '</section>'
    );
  }

  function reviewBadges(post) {
    var badges = '';
    if (post.status === 'pending') {
      badges += '<span class="badge pending"' +
        (post.review_note ? ' title="' + esc(post.review_note) + '"' : '') + '>' +
        L('待审核', 'Pending') + '</span>';
    } else if (post.status === 'rejected') {
      badges += '<span class="badge rejected"' +
        (post.review_note ? ' title="' + esc(post.review_note) + '"' : '') + '>' +
        L('已驳回', 'Rejected') + '</span>';
    }
    if (post.pending_edit) {
      badges += '<span class="badge edit">' + L('修改待审核', 'Edit pending') + '</span>';
    }
    return badges;
  }

  function statsPanel() {
    var active = state.adminPosts.filter(function (p) {
      return !p.deleted;
    }).length;
    var deleted = state.adminPosts.length - active;
    var pending = state.adminPosts.filter(function (p) {
      return !p.deleted && (p.status === 'pending' || p.pending_edit);
    }).length;
    return (
      '<section class="panel glass mini-panel"><div class="panel-head"><h2 class="panel-title">' +
      L('统计', 'Stats') + '</h2></div>' +
      '<div class="stat-row"><span>' + L('在用', 'Active') + '</span><span class="stat-num">' + active + '</span></div>' +
      '<div class="stat-row"><span>' + L('待审核', 'Pending') + '</span><span class="stat-num">' + pending + '</span></div>' +
      '<div class="stat-row"><span>' + L('回收站', 'Trash') + '</span><span class="stat-num">' + deleted + '</span></div>' +
      '<div class="stat-row"><span>' + L('订阅者', 'Subscribers') + '</span><span class="stat-num">' +
      Number(state.pushSubscribers || 0) + '</span></div>' +
      '<p class="hint">' +
      L('删除的文章保留全部历史版本，可随时恢复。', 'Deleted posts keep every version and can be restored at any time.') +
      '</p>' +
      (state.pushEnabled
        ? ''
        : '<p class="hint">' +
          L('服务器未启用推送提醒。', 'Push notifications are disabled on the server.') + '</p>') +
      '</section>'
    );
  }

  function manageHtml() {
    var activePosts = state.adminPosts.filter(function (post) { return !post.deleted; });
    var selectedCount = activePosts.filter(function (post) {
      return Boolean(state.selectedSlugs[post.slug]);
    }).length;
    var allSelected = activePosts.length > 0 && selectedCount === activePosts.length;
    var rows = state.adminPosts.length
      ? state.adminPosts
          .map(function (post) {
            var selectable = state.isAdmin && !post.deleted;
            var selected = selectable && Boolean(state.selectedSlugs[post.slug]);
            var reviewOps = state.isAdmin && !post.deleted &&
              (post.status === 'pending' || post.status === 'rejected' || post.pending_edit)
              ? '<button class="op review-approve" data-action="approve-post" data-slug="' + esc(post.slug) + '">' +
                (post.pending_edit ? L('通过修改', 'Approve edit') : L('通过', 'Approve')) + '</button>' +
                '<button class="op" data-action="reject-post" data-slug="' + esc(post.slug) + '">' +
                (post.pending_edit ? L('驳回修改', 'Reject edit') : L('驳回', 'Reject')) + '</button>'
              : '';
            var ops = post.deleted
              ? '<button class="op" data-action="restore-post" data-slug="' + esc(post.slug) + '">' +
                L('恢复', 'Restore') + '</button>' +
                '<button class="op" data-action="view-versions" data-slug="' + esc(post.slug) + '">' +
                L('版本', 'Versions') + '</button>'
              : (post.status === 'published'
                ? '<a class="op" href="' + hrefFor('index.html', '#/post/' + encodeURIComponent(post.slug)) + '"' +
                  (post.visibility === 'private' ? '' : ' target="_blank" rel="noopener"') + '>' +
                  L('查看', 'View') + '</a>'
                : '') +
                '<button class="op" data-action="edit-post" data-slug="' + esc(post.slug) + '">' +
                L('编辑', 'Edit') + '</button>' +
                reviewOps +
                (state.isAdmin
                  ? '<button class="op" data-action="delete-post" data-slug="' + esc(post.slug) + '">' +
                    L('删除', 'Delete') + '</button>'
                  : '') +
                '<button class="op" data-action="view-versions" data-slug="' + esc(post.slug) + '">' +
                L('版本', 'Versions') + '</button>';
            return (
              '<div class="manage-row' + (post.deleted ? ' deleted' : '') + '">' +
              (selectable
                ? '<label class="check manage-select"><input type="checkbox" data-select-slug="' +
                  esc(post.slug) + '"' + (selected ? ' checked' : '') + ' aria-label="' +
                  L('选择文章', 'Select post') + '"></label>'
                : '') +
              '<div class="manage-main">' +
              '<div class="manage-title">' + esc(post.title) + postBadges(post) + reviewBadges(post) +
              (post.deleted ? '<span class="badge">' + L('回收站', 'Trash') + '</span>' : '') + '</div>' +
              '<div class="manage-meta">' + esc(fmtDate(post.created_at)) + ' · ' + esc(post.author) + ' · ' +
              esc(post.category) + ' · ' + L(Number(post.views || 0) + ' 次浏览',
                Number(post.views || 0) + ' views') + ' · ' +
              L('更新 ', 'updated ') + esc(fmtShort(post.updated_at)) + '</div>' +
              '</div>' +
              '<div class="manage-ops">' + ops + '</div>' +
              '</div>'
            );
          })
          .join('')
      : '<div class="empty-state"><p class="empty-text">' + L('还没有文章。', 'No posts yet.') + '</p>' +
        '<button class="az-button" data-action="admin-write">' +
        L('去写第一篇', 'Write the first post') + '</button></div>';

    return (
      '<div class="manage-list-head"><h2 class="panel-title">' +
      L(state.isAdmin ? '文章管理' : '我的文章', state.isAdmin ? 'Manage posts' : 'My posts') +
      '</h2><span class="panel-note">' + postCount(state.adminPosts.length) + '</span>' +
      (state.isAdmin
        ? '<div class="manage-tools">' +
          '<label class="check">' +
          '<input type="checkbox" data-select-all' + (allSelected ? ' checked' : '') + '>' +
          L('全选', 'All') + '</label>' +
          '<button class="op" data-action="export-selected">' + L('导出选中', 'Export selected') +
          ' (<span id="export-count">' + selectedCount + '</span>)</button>' +
          '<button class="op" data-action="export-all">' + L('导出全部', 'Export all') + '</button>' +
          '<button class="op" data-action="import-posts">' + L('导入', 'Import') + '</button>' +
          '<input id="import-input" type="file" accept="application/json,.json,application/zip,.zip" hidden>' +
          '</div>'
        : '') +
      '</div>' +
      '<div class="manage-list">' + rows + '</div>'
    );
  }

  function reviewHtml() {
    var items = state.reviewItems;
    var rows = items.length
      ? items.map(function (item) {
        var key = item.type + ':' + item.slug;
        var open = state.reviewPreview === key;
        var isEdit = item.type === 'edit';
        var currentNote = isEdit && item.current && item.current.title !== item.title
          ? '<div class="review-current">' + L('当前标题', 'Current title') + '：' +
            esc(item.current.title) + '</div>'
          : '';
        var noteLine = item.review_note
          ? '<div class="review-note">' + esc(item.review_note) + '</div>'
          : '';
        return (
          '<div class="review-row">' +
          '<div class="review-head">' +
          '<span class="badge ' + (isEdit ? 'edit' : 'pending') + '">' +
          (isEdit ? L('修改', 'Edit') : L('新文章', 'New post')) + '</span>' +
          '<span class="review-title">' + esc(item.title) + '</span>' +
          '</div>' +
          '<div class="review-meta">' + esc(item.author) + ' · ' + esc(item.category) + ' · ' +
          L('提交于 ', 'submitted ') + esc(fmtDate(item.submitted_at)) + '</div>' +
          currentNote +
          noteLine +
          '<p class="review-excerpt">' + esc(item.excerpt) + '</p>' +
          '<div class="review-ops">' +
          '<button class="op" data-action="preview-review" data-key="' + esc(key) + '">' +
          (open ? L('收起预览', 'Hide preview') : L('预览内容', 'Preview')) + '</button>' +
          (isEdit
            ? '<a class="op" href="' + hrefFor('index.html', '#/post/' + encodeURIComponent(item.slug)) +
              '" target="_blank" rel="noopener">' + L('查看当前版本', 'View live') + '</a>'
            : '') +
          '<button class="op review-approve" data-action="approve-post" data-slug="' + esc(item.slug) + '">' +
          L('通过', 'Approve') + '</button>' +
          '<button class="op" data-action="reject-post" data-slug="' + esc(item.slug) + '">' +
          L('驳回', 'Reject') + '</button>' +
          '</div>' +
          (open
            ? '<div class="review-preview"><iframe class="reader-frame" src="' +
              esc(rendererUrlFromMarkdown(item.content)) + '" title="' + esc(item.title) +
              '" loading="lazy" referrerpolicy="no-referrer"' +
              ' sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"></iframe></div>'
            : '') +
          '</div>'
        );
      }).join('')
      : '<div class="empty-state"><p class="empty-title">' + L('没有待审核的内容', 'Nothing to review') +
        '</p><p class="empty-text">' +
        L('作者发布或修改文章后，会先出现在这里。', 'Posts and edits submitted by authors appear here first.') +
        '</p></div>';

    return (
      '<div class="manage-list-head"><h2 class="panel-title">' + L('审核', 'Review') + '</h2>' +
      '<span class="panel-note">' + (items.length ? items.length + ' ' + L('项', 'item(s)') : '') + '</span></div>' +
      '<div class="review-list">' + rows + '</div>'
    );
  }

  function selectedSlugsList() {
    return Object.keys(state.selectedSlugs);
  }

  function updateExportCount() {
    var counter = document.getElementById('export-count');
    if (counter) counter.textContent = String(selectedSlugsList().length);
  }

  async function exportPosts(slugs) {
    try {
      setStatus(L('正在导出…', 'Exporting…'));
      var headers = { 'Content-Type': 'application/json' };
      if (state.token) headers.Authorization = 'Bearer ' + state.token;
      var response;
      try {
        response = await fetch(API + '/admin/export', {
          method: 'POST',
          headers: headers,
          body: JSON.stringify({ format: 'zip', slugs: slugs }),
          cache: 'no-store'
        });
      } catch (e) {
        throw new ApiError(0, L('无法连接服务器，请检查网络', 'Cannot reach the server. Check your connection.'));
      }
      if (!response.ok) {
        var text = await response.text();
        var error = {};
        if (text) {
          try {
            error = JSON.parse(text);
          } catch (e) {
            error = {};
          }
        }
        throw new ApiError(response.status, translateServerError(error.error) ||
          L('导出失败（' + response.status + '）', 'Export failed (' + response.status + ')'));
      }
      var posts = Number(response.headers.get('X-Export-Posts') || 0);
      var images = Number(response.headers.get('X-Export-Images') || 0);
      var blob = await response.blob();
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      var stamp = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.download = 'az-presented-posts-' + (slugs.length ? 'selected-' : '') + stamp + '.zip';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      setStatus(L('已导出 ' + posts + ' 篇文章、' + images + ' 张图片',
        'Exported ' + posts + ' post(s) and ' + images + ' image(s)'));
    } catch (e) {
      if (!authError(e)) setStatus(e.message, 'error');
    }
  }

  async function importArchiveFile(file) {
    if (!confirm(L(
      '导入这个压缩包？其中的文章和图片会被恢复，已存在的标识会自动跳过。',
      'Import this archive? Its posts and images will be restored; existing slugs are skipped.'
    ))) return;
    try {
      setStatus(L('正在导入…', 'Importing…'));
      var buffer = await file.arrayBuffer();
      var headers = { 'Content-Type': 'application/zip' };
      if (state.token) headers.Authorization = 'Bearer ' + state.token;
      var response;
      try {
        response = await fetch(API + '/admin/import-archive', {
          method: 'POST',
          headers: headers,
          body: buffer,
          cache: 'no-store'
        });
      } catch (e) {
        throw new ApiError(0, L('无法连接服务器，请检查网络', 'Cannot reach the server. Check your connection.'));
      }
      var text = await response.text();
      var data = {};
      if (text) {
        try {
          data = JSON.parse(text);
        } catch (e) {
          data = {};
        }
      }
      if (!response.ok) {
        throw new ApiError(response.status, translateServerError(data.error) ||
          L('导入失败（' + response.status + '）', 'Import failed (' + response.status + ')'));
      }
      var message = L('已导入 ' + data.imported + ' 篇', 'Imported ' + data.imported);
      if (data.images) message += L('、恢复 ' + data.images + ' 张图片', ' and ' + data.images + ' image(s)');
      if (data.skipped) message += L('，跳过 ' + data.skipped + ' 篇', ', skipped ' + data.skipped);
      if (data.errors && data.errors.length) {
        message += L('，失败 ' + data.errors.length + ' 篇（' + data.errors[0].error + '）',
          ', failed ' + data.errors.length + ' (' + data.errors[0].error + ')');
      }
      setStatus(message, data.errors && data.errors.length ? 'error' : '');
      await renderRoute();
    } catch (e) {
      if (!authError(e)) setStatus(e.message, 'error');
    }
  }

  async function importPostsFile(file) {
    if (/\.zip$/i.test(String(file.name || '')) || /zip/i.test(String(file.type || ''))) {
      await importArchiveFile(file);
      return;
    }
    var text;
    try {
      text = await file.text();
    } catch (e) {
      setStatus(L('无法读取文件', 'Cannot read the file'), 'error');
      return;
    }
    var data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      setStatus(L('JSON 格式无效', 'Invalid JSON'), 'error');
      return;
    }
    var posts = Array.isArray(data) ? data : (data && Array.isArray(data.posts) ? data.posts : null);
    if (!posts) {
      setStatus(L('文件中没有 posts 数组', 'No posts array in the file'), 'error');
      return;
    }
    if (!posts.length) {
      setStatus(L('文件中没有文章', 'The file has no posts'), 'error');
      return;
    }
    if (!confirm(L(
      '导入 ' + posts.length + ' 篇文章？已存在的标识会自动跳过。',
      'Import ' + posts.length + ' post(s)? Existing slugs will be skipped.'
    ))) return;
    try {
      setStatus(L('正在导入…', 'Importing…'));
      var result = await request('/admin/import', { method: 'POST', auth: true, body: { posts: posts } });
      var message = L('已导入 ' + result.imported + ' 篇', 'Imported ' + result.imported);
      if (result.skipped) message += L('，跳过 ' + result.skipped + ' 篇', ', skipped ' + result.skipped);
      if (result.errors && result.errors.length) {
        message += L('，失败 ' + result.errors.length + ' 篇（' + result.errors[0].error + '）',
          ', failed ' + result.errors.length + ' (' + result.errors[0].error + ')');
      }
      setStatus(message, result.errors && result.errors.length ? 'error' : '');
      await renderRoute();
    } catch (e) {
      if (!authError(e)) setStatus(e.message, 'error');
    }
  }

  async function renameAuthor(from, to) {
    try {
      var data = await request('/authors/' + encodeURIComponent(from) + '/rename', {
        method: 'POST',
        auth: true,
        body: { name: to }
      });
      if (state.draft.author === from) state.draft.author = data.name;
      if (from === AI_AUTHOR) {
        AI_AUTHOR = data.name;
        try {
          localStorage.setItem('abyss_default_author', data.name);
        } catch (e) {
          /* ignore */
        }
      }
      state.adminPosts.forEach(function (post) {
        if (post.author === from) post.author = data.name;
      });
      await loadTaxonomy(true);
      setStatus(L('已把作者「' + from + '」改名为「' + data.name + '」',
        'Renamed author "' + from + '" to "' + data.name + '"'));
      await renderRoute();
    } catch (e) {
      if (!authError(e)) setStatus(e.message, 'error');
    }
  }

  function formatBytes(bytes) {
    var n = Number(bytes || 0);
    if (n >= 1024 * 1024) return (n / 1024 / 1024).toFixed(1) + ' MB';
    if (n >= 1024) return (n / 1024).toFixed(1) + ' KB';
    return n + ' B';
  }

  function logRowHtml(entry) {
    var status = Number(entry.status || 0);
    var tone = status >= 500 ? ' is-error' : status >= 400 ? ' is-warn' : '';
    var requestPath = String(entry.path || '') + (entry.query ? '?' + String(entry.query) : '');
    return (
      '<details class="log-row' + tone + '">' +
      '<summary>' +
      '<span class="log-status">' + esc(status) + '</span>' +
      '<span class="log-path">' + esc(entry.method || '') + ' ' + esc(requestPath) + '</span>' +
      '<span class="log-meta">' + esc(fmtDate(entry.time)) + ' · ' + esc(entry.duration_ms) + ' ms · ' +
      esc(entry.ip || '') + (entry.user ? ' · ' + esc(entry.user) : '') + '</span>' +
      '</summary>' +
      '<pre class="log-json">' + esc(JSON.stringify(entry, null, 2)) + '</pre>' +
      '</details>'
    );
  }

  function logsHtml() {
    var options = state.logsFiles.map(function (file) {
      return '<option value="' + esc(file.name) + '"' + (file.name === state.logFile ? ' selected' : '') + '>' +
        esc(file.name) + ' · ' + esc(formatBytes(file.size)) + '</option>';
    }).join('');
    var rows = state.logsEntries.length
      ? state.logsEntries.map(logRowHtml).join('')
      : '<div class="empty-state"><p class="empty-text">' + L('没有日志。', 'No log entries.') + '</p></div>';
    return (
      '<div class="manage-list-head"><h2 class="panel-title">' + L('日志', 'Logs') + '</h2>' +
      '<span class="panel-note">' + state.logsEntries.length + '</span>' +
      '<div class="manage-tools">' +
      (options
        ? '<select class="az-input log-file" data-log-file aria-label="' + L('日志文件', 'Log file') + '">' +
          options + '</select>'
        : '') +
      '<label class="check"><input type="checkbox" data-log-errors' +
      (state.logsErrorsOnly ? ' checked' : '') + '>' + L('只看错误', 'Errors only') + '</label>' +
      (state.logFile
        ? '<button class="op" data-action="logs-download">' + L('下载', 'Download') + '</button>'
        : '') +
      (state.logsFiles.length
        ? '<button class="op" data-action="logs-download-all">' + L('下载全部', 'Download all') + '</button>'
        : '') +
      '<button class="op" data-action="logs-refresh">' + L('刷新', 'Refresh') + '</button>' +
      '</div></div>' +
      '<div class="log-list">' + rows + '</div>'
    );
  }

  async function loadLogs() {
    var query = '?limit=200';
    if (state.logFile) query += '&file=' + encodeURIComponent(state.logFile);
    if (state.logsErrorsOnly) query += '&errors=1';
    var data = await request('/admin/logs' + query, { auth: true });
    state.logsFiles = data.files || [];
    state.logFile = data.file || '';
    state.logsEntries = data.entries || [];
  }

  async function saveLogDownload(path, filename) {
    try {
      setStatus(L('正在下载日志…', 'Downloading log…'));
      var headers = {};
      if (state.token) headers.Authorization = 'Bearer ' + state.token;
      var response;
      try {
        response = await fetch(API + path, {
          headers: headers,
          cache: 'no-store'
        });
      } catch (e) {
        throw new ApiError(0, L('无法连接服务器，请检查网络', 'Cannot reach the server. Check your connection.'));
      }
      if (!response.ok) {
        var text = await response.text();
        var error = {};
        if (text) {
          try {
            error = JSON.parse(text);
          } catch (e) {
            error = {};
          }
        }
        throw new ApiError(response.status, translateServerError(error.error) ||
          L('下载失败（' + response.status + '）', 'Download failed (' + response.status + ')'));
      }
      var blob = await response.blob();
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      setStatus(L('已下载 ' + filename, 'Downloaded ' + filename));
    } catch (e) {
      if (!authError(e)) setStatus(e.message, 'error');
    }
  }

  function downloadLog() {
    if (!state.logFile) return;
    saveLogDownload('/admin/logs/download?file=' + encodeURIComponent(state.logFile), state.logFile.replace(/\.gz$/, ''));
  }

  function downloadAllLogs() {
    if (!state.logsFiles.length) return;
    saveLogDownload('/admin/logs/download-all', 'az-logs-' + new Date().toISOString().slice(0, 10) + '.zip');
  }

  /* ---------- AI: DeepSeek ---------- */

  var aiModalEl = null;

  function closeAiModal() {
    if (aiModalEl) {
      aiModalEl.remove();
      aiModalEl = null;
    }
  }

  function openAiSettings() {
    closeAiModal();
    var savedKey = readAiKey();
    var wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.innerHTML =
      '<section class="panel glass token-modal ai-modal" role="dialog" aria-modal="true">' +
      '<button class="token-close" data-ai-action="close" aria-label="' + L('关闭', 'Close') + '">X</button>' +
      '<h2 class="panel-title">' + L('DeepSeek API', 'DeepSeek API') + '</h2>' +
      '<p class="token-hint">' +
      L(
        'API Key 只保存在当前浏览器的 localStorage 中，调用时直接发送给 DeepSeek，不会上传到博客服务器。',
        'The API key is stored only in this browser’s localStorage and sent directly to DeepSeek. It is never uploaded to the blog server.'
      ) +
      '</p>' +
      '<label class="field"><span class="field-label">' + L('API Key', 'API key') + '</span>' +
      '<input id="ai-key-input" class="az-input" type="password" autocomplete="off" spellcheck="false" ' +
      'placeholder="sk-..." value="' + esc(savedKey) + '"></label>' +
      '<p class="token-hint">' +
      L(
        '发布时如果标题或分类留空，会用 deepseek-chat 自动生成。',
        'If the title or category is blank when publishing, deepseek-chat generates it automatically.'
      ) +
      '</p>' +
      '<div class="token-actions">' +
      '<button class="az-button" data-ai-action="save">' + L('保存', 'Save') + '</button>' +
      '<button class="az-button" data-ai-action="clear">' + L('清除', 'Clear') + '</button>' +
      '<button class="az-button" data-ai-action="close">' + L('关闭', 'Close') + '</button>' +
      '</div></section>';
    document.body.appendChild(wrap);
    aiModalEl = wrap;
    var input = wrap.querySelector('#ai-key-input');
    if (input) {
      input.focus();
      input.select();
    }
    wrap.addEventListener('click', function (event) {
      if (event.target === wrap) {
        closeAiModal();
        return;
      }
      var button = event.target.closest('[data-ai-action]');
      if (!button) return;
      var action = button.dataset.aiAction;
      if (action === 'close') {
        closeAiModal();
      } else if (action === 'save') {
        var value = input ? input.value.trim() : '';
        writeAiKey(value);
        closeAiModal();
        setStatus(value
          ? L('DeepSeek API Key 已保存在本地', 'DeepSeek API key saved locally')
          : L('已清除 DeepSeek API Key', 'DeepSeek API key cleared'));
      } else if (action === 'clear') {
        writeAiKey('');
        if (input) {
          input.value = '';
          input.focus();
        }
        setStatus(L('已清除 DeepSeek API Key', 'DeepSeek API key cleared'));
      }
    });
    if (input) {
      input.addEventListener('keydown', function (event) {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        var save = wrap.querySelector('[data-ai-action="save"]');
        if (save) save.click();
      });
    }
  }

  function parseAiJson(text) {
    var raw = String(text || '').trim();
    var start = raw.indexOf('{');
    var end = raw.lastIndexOf('}');
    if (start === -1 || end <= start) return {};
    try {
      return JSON.parse(raw.slice(start, end + 1));
    } catch (e) {
      return {};
    }
  }

  function trimGenerated(value, max) {
    return String(value || '')
      .trim()
      .replace(/^["'“”「」《》]+|["'“”「」《》]+$/g, '')
      .slice(0, max);
  }

  async function generateWithDeepSeek(needTitle, needCategory) {
    var d = state.draft;
    var categories = state.categories.map(function (c) { return c.name; });
    var isAdmin = state.role === 'admin';
    var categoryRule;
    if (isAdmin) {
      categoryRule = categories.length
        ? '优先从这些已有分类中选择：' + categories.join('、') + '。都不合适时可以创建一个 2-8 字的新分类。'
        : '创建一个 2-8 字的新分类。';
    } else {
      categoryRule = '分类必须从这些已有分类中选择：' + (categories.join('、') || '（无）') + '。';
    }

    var system = [
      '你是中文博客编辑。阅读文章正文，生成简洁准确的标题和分类。',
      '标题不超过 30 个汉字，不要使用引号、书名号，也不要带句末标点。',
      categoryRule,
      '只输出 json，格式为 {"title":"标题","category":"分类"}，不要输出解释或 Markdown。'
    ].join('\n');

    var parts = [];
    if (needTitle) parts.push('请生成标题。');
    if (needCategory) parts.push('请生成分类。');
    if (d.title.trim()) parts.push('当前标题：' + d.title.trim());
    parts.push('正文：\n' + String(d.content || '').slice(0, 6000));

    var response;
    try {
      response = await fetch(DEEPSEEK_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + readAiKey()
        },
        body: JSON.stringify({
          model: DEEPSEEK_MODEL,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: parts.join('\n\n') }
          ],
          response_format: { type: 'json_object' },
          temperature: 0.6,
          max_tokens: 300,
          stream: false
        })
      });
    } catch (e) {
      throw new Error(L(
        '无法连接 DeepSeek，请检查网络或 API Key',
        'Cannot reach DeepSeek. Check your network or API key.'
      ));
    }

    var text = await response.text();
    var data = {};
    try {
      data = JSON.parse(text);
    } catch (e) {
      data = {};
    }
    if (!response.ok) {
      var detail = data && data.error && data.error.message ? String(data.error.message) : '';
      if (response.status === 401) {
        throw new Error(L('DeepSeek API Key 无效', 'DeepSeek API key is invalid'));
      }
      if (response.status === 402) {
        throw new Error(L('DeepSeek 账户余额不足', 'DeepSeek account has insufficient balance'));
      }
      if (response.status === 429) {
        throw new Error(L('DeepSeek 请求过于频繁，请稍后再试', 'Too many DeepSeek requests. Try again later.'));
      }
      throw new Error(L(
        'DeepSeek 请求失败（' + response.status + '）' + (detail ? '：' + detail : ''),
        'DeepSeek request failed (' + response.status + ')' + (detail ? ': ' + detail : '')
      ));
    }

    var content = data && data.choices && data.choices[0] && data.choices[0].message
      ? String(data.choices[0].message.content || '')
      : '';
    var parsed = parseAiJson(content);
    var title = trimGenerated(parsed.title, 200);
    var category = trimGenerated(parsed.category, 60);

    if (needTitle && !title) {
      throw new Error(L(
        'AI 未能生成标题，请手动填写后重试',
        'AI could not generate a title. Enter one manually and try again.'
      ));
    }
    if (needCategory && !category) category = categories[0] || '未分类';
    if (!isAdmin && needCategory && categories.indexOf(category) === -1) {
      category = categories[0] || '未分类';
    }
    return { title: title, category: category };
  }

  /* ---------- admin actions ---------- */

  function updatePublishButton() {
    var btn = document.querySelector('.publish-button');
    if (!btn) return;
    btn.disabled = state.saving || state.aiBusy || state.editingDeleted;
    btn.textContent = publishButtonText();
  }

  async function savePost() {
    if (state.saving || state.aiBusy) return;
    var d = state.draft;
    if (!d.content.trim()) {
      setStatus(L('正文不能为空', 'Body is required'), 'error');
      var contentInput = document.getElementById('content-editor');
      if (contentInput) contentInput.focus();
      return;
    }

    var needTitle = !d.title.trim();
    var needCategory = state.isAdmin && !d.category.trim();
    if (state.isAdmin && (needTitle || needCategory)) {
      if (!readAiKey()) {
        setStatus(L(
          '标题或分类为空时需要 AI 生成，请先在「AI 设置」中填写 DeepSeek API Key',
          'A blank title or category is generated by AI. Set your DeepSeek API key in AI settings first.'
        ), 'error');
        openAiSettings();
        return;
      }
      state.aiBusy = true;
      updatePublishButton();
      setStatus(L('正在用 DeepSeek 生成标题与分类…', 'Generating title and category with DeepSeek…'));
      try {
        var generated = await generateWithDeepSeek(needTitle, needCategory);
        if (needTitle) {
          d.title = generated.title;
          var titleInput = document.querySelector('[data-field="title"]');
          if (titleInput) titleInput.value = generated.title;
        }
        if (needCategory) {
          d.category = generated.category;
          var categoryInput = document.querySelector('[data-field="category"]');
          if (categoryInput) categoryInput.value = generated.category;
        }
      } catch (e) {
        state.aiBusy = false;
        updatePublishButton();
        setStatus(e.message, 'error');
        return;
      }
      state.aiBusy = false;
      updatePublishButton();
    }

    if (!d.title.trim()) {
      setStatus(L('标题不能为空', 'Title is required'), 'error');
      var emptyTitleInput = document.querySelector('[data-field="title"]');
      if (emptyTitleInput) emptyTitleInput.focus();
      return;
    }
    var payload = {
      title: d.title,
      author: d.author,
      category: d.category,
      tags: d.tags,
      excerpt: d.excerpt,
      content: d.content,
      pinned: Boolean(d.pinned),
      featured: Boolean(d.featured)
    };
    if (state.isAdmin) {
      payload.visibility = d.visibility === 'private' ? 'private' : 'public';
      payload.access = {
        authors: d.accessAuthors.slice(),
        readers: d.accessReaders.slice()
      };
      payload.notify = Boolean(d.notify);
    }
    var created = fromLocalInput(d.created_at);
    if (created) payload.created_at = created;
    var editingSlug = state.editingSlug;
    if (!editingSlug && d.slug.trim()) payload.slug = d.slug.trim();

    state.saving = true;
    updatePublishButton();
    try {
      var data = editingSlug
        ? await request('/posts/' + encodeURIComponent(editingSlug), { method: 'PUT', body: payload, auth: true })
        : await request('/posts', { method: 'POST', body: payload, auth: true });
      state.saving = false;
      var ai = data.ai || null;
      var aiReason = ai && ai.reason ? ai.reason : '';
      if (data.pending) {
        var editRejected = Boolean(ai && ai.decision === 'reject');
        state.draftPendingEdit = {
          status: editRejected ? 'rejected' : 'pending',
          note: editRejected && aiReason ? 'AI 审核：' + aiReason : aiReason,
          submitted_at: new Date().toISOString()
        };
        setStatus(editRejected
          ? L('AI 审核未通过：' + aiReason, 'AI review rejected: ' + aiReason)
          : ai && ai.decision === 'manual' && aiReason
            ? L(aiReason + '，等待管理员审核', aiReason + ' — waiting for admin review')
            : L('修改已提交审核，管理员通过后生效', 'Edit submitted for review; it takes effect after admin approval'));
        await renderRoute();
        return;
      }
      var post = data.post;
      state.draftStatus = post.status || 'published';
      state.draftNote = post.review_note || '';
      var aiApproved = Boolean(ai && ai.decision === 'approve');
      var aiRejected = Boolean(ai && ai.decision === 'reject');
      if (!editingSlug) {
        state.editingSlug = post.slug;
        state.draft = postToDraft(post);
        state.draftPendingEdit = null;
        setStatus(aiApproved
          ? L('AI 审核通过，文章已公开', 'AI review approved; the post is now public')
          : aiRejected
            ? L('AI 审核未通过：' + aiReason, 'AI review rejected: ' + aiReason)
            : post.status === 'pending'
              ? (ai && ai.decision === 'manual' && aiReason
                ? L(aiReason + '，等待管理员审核', aiReason + ' — waiting for admin review')
                : L('已提交审核，管理员通过后公开', 'Submitted for review; it goes public after admin approval'))
              : L('文章已发布', 'Post published'));
        if (data.push && data.push.queued) {
          setStatus(L(
            '文章已发布 · 正在提醒 ' + Number(data.push.subscribers || 0) + ' 位订阅者',
            'Post published · notifying ' + Number(data.push.subscribers || 0) + ' subscriber(s)'
          ));
        }
        location.hash = '#/admin/edit/' + encodeURIComponent(post.slug);
      } else {
        state.draft = postToDraft(post);
        state.draftPendingEdit = null;
        setStatus(aiApproved
          ? L('修改已通过 AI 审核并生效', 'Edit approved by AI and published')
          : aiRejected
            ? L('AI 审核未通过：' + aiReason + '，公开页面保持旧版', 'AI review rejected: ' + aiReason + '; the public page keeps the old version')
            : state.role === 'author'
              ? (ai && ai.decision === 'manual' && aiReason
                ? L(aiReason + '，等待管理员审核', aiReason + ' — waiting for admin review')
                : L('已保存并重新提交审核', 'Saved and resubmitted for review'))
              : L('修改已保存，新版本已记录', 'Changes saved as a new version'));
        await renderRoute();
      }
    } catch (e) {
      state.saving = false;
      updatePublishButton();
      if (authError(e)) return;
      setStatus(e.message, 'error');
    }
  }

  async function notifyPost(slug) {
    if (!state.isAdmin || !slug) return;
    if (!confirm(L(
      '向所有订阅者发送“有新文章发布”的提醒？提醒不包含文章内容。',
      'Send a "new post" notification to every subscriber? It contains no article content.'
    ))) return;
    setStatus(L('正在发送提醒…', 'Sending notifications…'));
    try {
      var data = await request('/admin/push/notify', {
        method: 'POST',
        body: { slug: slug },
        auth: true
      });
      var count = Number(data.subscribers || 0);
      setStatus(data.queued
        ? L('已开始向 ' + count + ' 位订阅者发送提醒',
          'Sending notifications to ' + count + ' subscriber(s)')
        : L('当前没有订阅者', 'There are no subscribers yet'));
    } catch (e) {
      if (!authError(e)) setStatus(e.message, 'error');
    }
  }

  async function deletePost(slug, redirect) {
    if (!confirm(L(
      '删除后文章会进入回收站，历史版本仍会保留。确定删除？',
      'The post will move to the trash; version history is kept. Delete it?'
    ))) return;
    try {
      await request('/posts/' + encodeURIComponent(slug), { method: 'DELETE', auth: true });
      setStatus(L('已移入回收站', 'Moved to trash'));
      if (state.editingSlug === slug) startNewDraft();
      if (redirect) location.hash = '#/';
      else await renderRoute();
    } catch (e) {
      if (!authError(e)) setStatus(e.message, 'error');
    }
  }

  async function approvePost(slug) {
    if (!slug || !state.isAdmin) return;
    try {
      var data = await request('/admin/posts/' + encodeURIComponent(slug) + '/approve', {
        method: 'POST',
        auth: true
      });
      setStatus(data.applied === 'edit'
        ? L('修改已通过并公开', 'Edit approved and published')
        : L('文章已通过并公开', 'Post approved and published'));
      await renderRoute();
    } catch (e) {
      if (!authError(e)) setStatus(e.message, 'error');
    }
  }

  async function rejectPost(slug) {
    if (!slug || !state.isAdmin) return;
    var note = window.prompt(L('驳回理由（可留空）', 'Reason for rejection (optional)'), '');
    if (note === null) return;
    try {
      await request('/admin/posts/' + encodeURIComponent(slug) + '/reject', {
        method: 'POST',
        body: { note: note },
        auth: true
      });
      setStatus(L('已驳回', 'Rejected'));
      await renderRoute();
    } catch (e) {
      if (!authError(e)) setStatus(e.message, 'error');
    }
  }

  async function restorePost(slug, goEdit) {
    try {
      await request('/posts/' + encodeURIComponent(slug) + '/restore', { method: 'POST', auth: true });
      setStatus(L('已从回收站恢复', 'Restored from trash'));
      if (goEdit) location.hash = '#/admin/edit/' + encodeURIComponent(slug);
      else await renderRoute();
    } catch (e) {
      if (!authError(e)) setStatus(e.message, 'error');
    }
  }

  async function restoreVersion(version) {
    if (!state.editingSlug) return;
    if (!confirm(L(
      '把文章恢复到第 ' + version + ' 版？当前内容会先保留为一个版本。',
      'Restore version #' + version + '? The current content is kept as a version first.'
    ))) return;
    try {
      var data = await request(
        '/posts/' + encodeURIComponent(state.editingSlug) + '/versions/' + version + '/restore',
        { method: 'POST', auth: true }
      );
      var ai = data.ai || null;
      var aiReason = ai && ai.reason ? ai.reason : '';
      if (data.pending) {
        var editRejected = Boolean(ai && ai.decision === 'reject');
        state.draftPendingEdit = {
          status: editRejected ? 'rejected' : 'pending',
          note: editRejected && aiReason ? 'AI 审核：' + aiReason : aiReason,
          submitted_at: new Date().toISOString()
        };
        setStatus(editRejected
          ? L('AI 审核未通过：' + aiReason, 'AI review rejected: ' + aiReason)
          : ai && ai.decision === 'manual' && aiReason
            ? L(aiReason + '，等待管理员审核', aiReason + ' — waiting for admin review')
            : L('恢复内容已提交审核，通过后生效', 'Restored content submitted for review'));
        await renderRoute();
        return;
      }
      state.draft = postToDraft(data.post);
      state.draftStatus = data.post.status || 'published';
      state.draftNote = data.post.review_note || '';
      state.editingSlug = data.post.slug;
      setStatus(ai && ai.decision === 'approve'
        ? L('恢复到第 ' + version + ' 版并通过 AI 审核，已生效', 'Restored version #' + version + ' and approved by AI')
        : ai && ai.decision === 'reject'
          ? L('AI 审核未通过：' + aiReason, 'AI review rejected: ' + aiReason)
          : L(
            '已恢复到第 ' + version + ' 版，并生成新版本',
            'Restored version #' + version + ' as a new version'
          ));
      await renderRoute();
    } catch (e) {
      if (!authError(e)) setStatus(e.message, 'error');
    }
  }

  async function viewVersion(version) {
    if (!state.editingSlug) return;
    var win = window.open('about:blank', '_blank');
    try {
      var data = await request(
        '/posts/' + encodeURIComponent(state.editingSlug) + '/versions/' + version,
        { auth: true }
      );
      var url = rendererUrlFromMarkdown(data.version.content);
      if (win) win.location.replace(url);
      else window.open(url, '_blank', 'noopener');
    } catch (e) {
      if (win) win.close();
      if (!authError(e)) setStatus(e.message, 'error');
    }
  }

  var tokenModalEl = null;

  function closeTokenModal() {
    if (tokenModalEl) {
      tokenModalEl.remove();
      tokenModalEl = null;
    }
  }

  function copyText(text, done) {
    function fallback() {
      var area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand('copy');
      } catch (e) {
        /* ignore */
      }
      area.remove();
      done();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else {
      fallback();
    }
  }

  function showTokenModal(name, token, kind) {
    closeTokenModal();
    var isReader = kind === 'reader';
    var wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.innerHTML =
      '<section class="panel glass token-modal" role="dialog" aria-modal="true">' +
      '<button class="token-close" data-token-action="close" aria-label="' + L('关闭', 'Close') + '">X</button>' +
      '<h2 class="panel-title">' +
      (isReader ? L('读者令牌', 'Reader token') : L('作者令牌', 'Author token')) + '</h2>' +
      '<p class="token-name">' + esc(name) + '</p>' +
      '<p class="token-hint">' +
      L(
        '令牌只显示这一次。请立即复制并安全发送给对方；重新生成后旧令牌会立即失效。',
        'This token is shown only once. Copy it now and send it securely; generating a new token invalidates the old one.'
      ) +
      '</p>' +
      '<input class="az-input token-value" readonly value="' + esc(token) + '">' +
      '<div class="token-actions">' +
      '<button class="az-button" data-token-action="copy">' + L('复制', 'Copy') + '</button>' +
      '<button class="az-button" data-token-action="close">' + L('关闭', 'Close') + '</button>' +
      '</div></section>';
    document.body.appendChild(wrap);
    tokenModalEl = wrap;
    var input = wrap.querySelector('.token-value');
    input.focus();
    input.select();
    wrap.addEventListener('click', function (event) {
      if (event.target === wrap) {
        closeTokenModal();
        return;
      }
      var button = event.target.closest('[data-token-action]');
      if (!button) return;
      if (button.dataset.tokenAction === 'close') {
        closeTokenModal();
      } else if (button.dataset.tokenAction === 'copy') {
        copyText(token, function () {
          button.textContent = L('已复制', 'Copied');
        });
      }
    });
  }

  async function loadReaders(force) {
    if (!state.isAdmin) return;
    if (!force && state.readers.length) return;
    var data = await request('/admin/readers', { auth: true });
    state.readers = data.readers || [];
  }

  async function issueToken(name, kind) {
    if (!state.isAdmin) return;
    var isReader = kind === 'reader';
    var items = isReader ? state.readers : state.authors;
    var person = items.find(function (a) {
      return a.name === name;
    });
    if (person && person.has_token && !confirm(L(
      '重新生成令牌？旧令牌会立即失效。',
      'Generate a new token? The old token stops working immediately.'
    ))) return;
    var path = isReader
      ? '/admin/readers/' + encodeURIComponent(name) + '/token'
      : '/authors/' + encodeURIComponent(name) + '/token';
    try {
      var data = await request(path, { method: 'POST', auth: true });
      showTokenModal(name, data.token, kind);
      if (isReader) await loadReaders(true);
      else await loadTaxonomy(true);
      await renderRoute();
    } catch (e) {
      if (!authError(e)) setStatus(e.message, 'error');
    }
  }

  async function revokeToken(name, kind) {
    if (!state.isAdmin) return;
    var isReader = kind === 'reader';
    if (!confirm(isReader
      ? L('撤销该读者的令牌？对方下次请求时会被登出。', 'Revoke this reader token? They will be signed out on their next request.')
      : L('撤销该作者的令牌？对方下次请求时会被登出。', 'Revoke this author token? They will be signed out on their next request.'))) return;
    var path = isReader
      ? '/admin/readers/' + encodeURIComponent(name) + '/token'
      : '/authors/' + encodeURIComponent(name) + '/token';
    try {
      await request(path, { method: 'DELETE', auth: true });
      if (isReader) await loadReaders(true);
      else await loadTaxonomy(true);
      setStatus(L('令牌已撤销', 'Token revoked'));
      await renderRoute();
    } catch (e) {
      if (!authError(e)) setStatus(e.message, 'error');
    }
  }

  async function addTaxonomy(kind) {
    var input = document.getElementById('tax-' + kind + '-input');
    var name = input ? input.value.trim() : '';
    if (!name) return;
    var path = kind === 'category' ? '/categories' : kind === 'reader' ? '/admin/readers' : '/authors';
    try {
      await request(path, { method: 'POST', body: { name: name }, auth: true });
      if (kind === 'category' && !state.draft.category) state.draft.category = name;
      if (kind === 'author' && !state.draft.author) state.draft.author = name;
      if (kind === 'reader') await loadReaders(true);
      else await loadTaxonomy(true);
      setStatus(kind === 'category'
        ? L('已添加分类', 'Category added')
        : kind === 'reader' ? L('已添加读者', 'Reader added') : L('已添加作者', 'Author added'));
      await renderRoute();
    } catch (e) {
      if (!authError(e)) setStatus(e.message, 'error');
    }
  }

  async function deleteTaxonomy(kind, name) {
    var prompt = kind === 'category'
      ? L('删除分类「' + name + '」？', 'Delete category “' + name + '”?')
      : kind === 'reader'
        ? L('删除读者「' + name + '」？对方将无法再登录，并失去所有私密文章访问权。',
          'Delete reader “' + name + '”? They can no longer sign in and lose access to all private posts.')
        : L('删除作者「' + name + '」？', 'Delete author “' + name + '”?');
    if (!confirm(prompt)) return;
    var path = kind === 'category' ? '/categories/' : kind === 'reader' ? '/admin/readers/' : '/authors/';
    try {
      await request(path + encodeURIComponent(name), { method: 'DELETE', auth: true });
      if (kind === 'reader') await loadReaders(true);
      else await loadTaxonomy(true);
      setStatus(L('已删除', 'Deleted'));
      await renderRoute();
    } catch (e) {
      if (!authError(e)) setStatus(e.message, 'error');
    }
  }

  function setEditorTab(tab) {
    state.previewMode = tab === 'preview';
    document.querySelectorAll('[data-action="editor-tab"]').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    var pane = document.getElementById('editor-pane');
    var preview = document.getElementById('editor-preview');
    if (!pane || !preview) return;
    pane.hidden = tab !== 'write';
    preview.hidden = tab !== 'preview';
    if (tab === 'preview') refreshPreview();
    else {
      var textarea = document.getElementById('content-editor');
      if (textarea) textarea.focus();
    }
  }

  function refreshPreview() {
    if (!state.previewMode) return;
    var box = document.getElementById('editor-preview');
    if (!box) return;
    var frame = box.querySelector('iframe');
    if (!frame) {
      frame = document.createElement('iframe');
      frame.className = 'reader-frame';
      frame.title = L('Markdown 预览', 'Markdown preview');
      frame.setAttribute('referrerpolicy', 'no-referrer');
      frame.setAttribute('sandbox', 'allow-scripts allow-popups allow-popups-to-escape-sandbox');
      box.appendChild(frame);
    }
    frame.src = rendererUrlFromMarkdown(state.draft.content);
  }

  function schedulePreview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(refreshPreview, 700);
  }

  function insertMarkdown(kind) {
    var textarea = document.getElementById('content-editor');
    if (!textarea) return;
    var snippets = {
      heading: { prefix: '## ', suffix: '' },
      bold: { prefix: '**', suffix: '**' },
      italic: { prefix: '*', suffix: '*' },
      code: { prefix: '`', suffix: '`' },
      math: { prefix: '$', suffix: '$' },
      mathblock: { prefix: '\n$$\n', suffix: '\n$$\n' },
      link: { prefix: '[', suffix: '](https://)' },
      quote: { prefix: '> ', suffix: '' },
      list: { prefix: '- ', suffix: '' },
      codeblock: { prefix: '\n```\n', suffix: '\n```\n' }
    };
    var snippet = snippets[kind];
    if (!snippet) return;
    var start = textarea.selectionStart;
    var end = textarea.selectionEnd;
    var value = textarea.value;
    var selected = value.slice(start, end);
    var insert = snippet.prefix + selected + snippet.suffix;
    textarea.value = value.slice(0, start) + insert + value.slice(end);
    var caret = selected ? start + insert.length : start + snippet.prefix.length;
    textarea.setSelectionRange(caret, caret);
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    textarea.focus();
  }

  function insertTextIntoEditor(text, anchor) {
    var textarea = document.getElementById('content-editor');
    if (!textarea) return;
    var start = anchor ? anchor.start : textarea.selectionStart;
    var end = anchor ? anchor.end : textarea.selectionEnd;
    var value = textarea.value;
    var before = value.slice(0, start);
    var after = value.slice(end);
    var prefix = before && !/\n\s*$/.test(before) ? '\n\n' : '';
    var suffix = after && !/^\s*\n/.test(after) ? '\n\n' : '';
    var insert = prefix + text + suffix;
    textarea.value = before + insert + after;
    var caret = start + insert.length;
    textarea.setSelectionRange(caret, caret);
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    textarea.focus();
  }

  async function uploadImageFile(file) {
    var headers = { 'Content-Type': file.type || 'application/octet-stream' };
    if (state.token) headers.Authorization = 'Bearer ' + state.token;
    var response;
    try {
      response = await fetch(API + '/uploads', {
        method: 'POST',
        headers: headers,
        body: file,
        cache: 'no-store'
      });
    } catch (e) {
      throw new ApiError(0, L('无法连接服务器，请检查网络', 'Cannot reach the server. Check your connection.'));
    }
    var text = await response.text();
    var data = {};
    if (text) {
      try {
        data = JSON.parse(text);
      } catch (e) {
        data = {};
      }
    }
    if (!response.ok) {
      throw new ApiError(response.status, translateServerError(data.error) ||
        L('图片上传失败（' + response.status + '）', 'Image upload failed (' + response.status + ')'));
    }
    return data;
  }

  async function uploadImages(files, anchor) {
    var list = Array.prototype.slice.call(files || []);
    if (!list.length) return;
    if (!state.token) {
      setStatus(L('请先登录再上传图片', 'Sign in before uploading images'), 'error');
      return;
    }
    var markdown = [];
    for (var i = 0; i < list.length; i++) {
      var file = list[i];
      var isImage = file.type
        ? /^image\/(png|jpe?g|gif|webp)$/.test(file.type)
        : /\.(png|jpe?g|gif|webp)$/i.test(file.name || '');
      if (!isImage) {
        setStatus(L('仅支持 PNG、JPEG、GIF、WebP 图片', 'Only PNG, JPEG, GIF and WebP images are supported'), 'error');
        return;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        setStatus(L('单张图片不能超过 10MB', 'Each image must be 10MB or smaller'), 'error');
        return;
      }
      setStatus(L('图片上传中…（' + (i + 1) + '/' + list.length + '）',
        'Uploading image ' + (i + 1) + '/' + list.length + '…'));
      var data = await uploadImageFile(file);
      var alt = String(file.name || 'image').replace(/\.[^.]+$/, '').replace(/[[\]]/g, '').trim() || 'image';
      markdown.push('![' + alt + '](' + API + '/uploads/' + data.name + ')');
    }
    insertTextIntoEditor(markdown.join('\n'), anchor);
    setStatus(L('已插入 ' + markdown.length + ' 张图片', 'Inserted ' + markdown.length + ' image(s)'));
  }

  function updateCharCount() {
    var counter = document.getElementById('char-count');
    if (counter) {
      counter.textContent = L(
        state.draft.content.length + ' 字',
        state.draft.content.length + ' chars'
      );
    }
  }

  /* ---------- events ---------- */

  view.addEventListener('click', function (event) {
    var target = event.target.closest('[data-action]');
    if (!target) return;
    var action = target.dataset.action;
    var slug = target.dataset.slug;

    switch (action) {
      case 'retry-route':
        renderRoute();
        break;
      case 'filter-category':
        state.category = target.dataset.category || '';
        backToFirstPage();
        break;
      case 'tag-search':
        state.query = target.dataset.tag || '';
        state.category = '';
        searchInput.value = state.query;
        backToFirstPage();
        break;
      case 'toggle-block-panel':
        state.blockPanel = !state.blockPanel;
        redrawPublic();
        break;
      case 'toggle-block':
        toggleBlocked(target.dataset.blockKind, target.dataset.blockValue);
        break;
      case 'toggle-news-weather':
        toggleNewsWeatherBlock();
        break;
      case 'clear-blocks':
        clearBlocks();
        break;
      case 'contrib-author':
        state.contribAuthor = target.dataset.author || '';
        state.contribDay = '';
        refreshContrib();
        break;
      case 'contrib-day':
        state.contribDay = state.contribDay === target.dataset.date ? '' : target.dataset.date || '';
        refreshContrib();
        break;
      case 'contrib-close-day':
        state.contribDay = '';
        refreshContrib();
        break;
      case 'page-goto':
        goPage(target.dataset.page);
        break;
      case 'page-jump': {
        var jumpField = view.querySelector('[data-page-jump]');
        if (jumpField && String(jumpField.value).trim()) goPage(jumpField.value);
        break;
      }
      case 'edit-post':
        if (slug) location.hash = '#/admin/edit/' + encodeURIComponent(slug);
        break;
      case 'view-versions':
        if (slug) location.hash = '#/admin/edit/' + encodeURIComponent(slug);
        break;
      case 'delete-post':
        if (slug) deletePost(slug, !(state.route && state.route.name === 'admin'));
        break;
      case 'restore-post':
        if (slug) restorePost(slug, false);
        break;
      case 'logout':
        clearToken();
        startNewDraft();
        state.adminTab = 'write';
        setStatus(L('已退出管理', 'Signed out'));
        resetAdminRoute();
        break;
      case 'admin-write':
        state.adminTab = 'write';
        renderRoute();
        break;
      case 'new-post':
        startNewPost();
        break;
      case 'ai-settings':
        openAiSettings();
        break;
      case 'admin-manage':
        state.adminTab = 'manage';
        if (state.route && state.route.edit) location.hash = '#/admin';
        else renderRoute();
        break;
      case 'admin-review':
        if (!state.isAdmin) break;
        state.adminTab = 'review';
        if (state.route && state.route.edit) location.hash = '#/admin';
        else renderRoute();
        break;
      case 'approve-post':
        approvePost(slug);
        break;
      case 'reject-post':
        rejectPost(slug);
        break;
      case 'preview-review':
        state.reviewPreview = state.reviewPreview === target.dataset.key ? '' : (target.dataset.key || '');
        view.innerHTML = adminHtml();
        break;
      case 'admin-logs':
        if (!state.isAdmin) break;
        state.adminTab = 'logs';
        renderRoute();
        break;
      case 'logs-refresh':
        renderRoute();
        break;
      case 'logs-download':
        downloadLog();
        break;
      case 'logs-download-all':
        downloadAllLogs();
        break;
      case 'export-all':
        exportPosts([]);
        break;
      case 'export-selected': {
        var slugs = selectedSlugsList();
        if (!slugs.length) {
          setStatus(L('请先选择要导出的文章', 'Select posts to export first'), 'error');
          break;
        }
        exportPosts(slugs);
        break;
      }
      case 'import-posts': {
        var importInput = document.getElementById('import-input');
        if (importInput) importInput.click();
        break;
      }
      case 'rename-author': {
        var authorFrom = target.dataset.name || '';
        var authorTo = window.prompt(L('新的作者名', 'New author name'), authorFrom);
        if (authorTo === null) break;
        authorTo = authorTo.trim();
        if (!authorTo || authorTo === authorFrom) break;
        renameAuthor(authorFrom, authorTo);
        break;
      }
      case 'clear-draft':
        if (confirm(L('清空当前草稿？', 'Clear the current draft?'))) {
          startNewDraft();
          renderRoute();
        }
        break;
      case 'publish':
        savePost();
        break;
      case 'notify-post':
        notifyPost(slug || state.editingSlug);
        break;
      case 'editor-tab':
        setEditorTab(target.dataset.tab || 'write');
        break;
      case 'md-insert':
        insertMarkdown(target.dataset.kind);
        break;
      case 'md-image': {
        var editor = document.getElementById('content-editor');
        var picker = document.getElementById('image-input');
        if (!editor || !picker) break;
        if (!state.token) {
          setStatus(L('请先登录再上传图片', 'Sign in before uploading images'), 'error');
          break;
        }
        imageAnchor = { start: editor.selectionStart, end: editor.selectionEnd };
        picker.click();
        break;
      }
      case 'view-version':
        viewVersion(Number(target.dataset.version));
        break;
      case 'restore-version':
        restoreVersion(Number(target.dataset.version));
        break;
      case 'tax-add':
        addTaxonomy(target.dataset.kind);
        break;
      case 'tax-delete':
        deleteTaxonomy(target.dataset.kind, target.dataset.name);
        break;
      case 'issue-token':
        issueToken(target.dataset.name, target.dataset.kind);
        break;
      case 'revoke-token':
        revokeToken(target.dataset.name, target.dataset.kind);
        break;
      case 'tax-pick': {
        var kind = target.dataset.kind;
        var name = target.dataset.name || '';
        var field = kind === 'category' ? 'category' : 'author';
        state.draft[field] = name;
        var input = document.querySelector('[data-field="' + field + '"]');
        if (input) input.value = name;
        setStatus(kind === 'category'
          ? L('已选用分类：' + name, 'Category: ' + name)
          : L('已选用作者：' + name, 'Author: ' + name));
        break;
      }
      default:
        break;
    }
  });

  view.addEventListener('input', function (event) {
    var target = event.target;
    if (!target.dataset) return;
    if (target.dataset.flag) {
      state.draft[target.dataset.flag] = Boolean(target.checked);
      return;
    }
    if (!target.dataset.field) return;
    var field = target.dataset.field;
    state.draft[field] = target.value;
    if (field === 'content') {
      updateCharCount();
      if (state.previewMode) schedulePreview();
    }
  });

  function reportUploadError(err) {
    setStatus((err && err.message) || L('图片上传失败', 'Image upload failed'), 'error');
  }

  view.addEventListener('change', function (event) {
    var target = event.target;
    if (!target) return;

    if (target.id === 'image-input') {
      var files = Array.prototype.slice.call(target.files || []);
      var anchor = imageAnchor;
      imageAnchor = null;
      target.value = '';
      uploadImages(files, anchor).catch(reportUploadError);
      return;
    }

    if (target.id === 'import-input') {
      var importFile = target.files && target.files[0];
      target.value = '';
      if (importFile) importPostsFile(importFile);
      return;
    }

    if (target.dataset && target.dataset.selectAll !== undefined) {
      if (target.checked) {
        state.adminPosts.forEach(function (post) {
          if (!post.deleted) state.selectedSlugs[post.slug] = true;
        });
      } else {
        state.selectedSlugs = {};
      }
      Array.prototype.forEach.call(document.querySelectorAll('[data-select-slug]'), function (input) {
        input.checked = Boolean(state.selectedSlugs[input.dataset.selectSlug]);
      });
      updateExportCount();
      return;
    }

    if (target.dataset && target.dataset.selectSlug) {
      if (target.checked) state.selectedSlugs[target.dataset.selectSlug] = true;
      else delete state.selectedSlugs[target.dataset.selectSlug];
      updateExportCount();
      return;
    }

    if (target.dataset && target.dataset.visibility) {
      state.draft.visibility = target.dataset.visibility === 'private' ? 'private' : 'public';
      renderRoute();
      return;
    }

    if (target.dataset && target.dataset.notify !== undefined) {
      state.draft.notify = Boolean(target.checked);
      return;
    }

    if (target.dataset && target.dataset.accessKind) {
      var accessKey = target.dataset.accessKind === 'reader' ? 'accessReaders' : 'accessAuthors';
      var accessName = target.dataset.accessName || '';
      var accessList = state.draft[accessKey].slice();
      var at = accessList.indexOf(accessName);
      if (target.checked && at < 0) accessList.push(accessName);
      if (!target.checked && at >= 0) accessList.splice(at, 1);
      state.draft[accessKey] = accessList;
      return;
    }

    if (target.dataset && target.dataset.logFile !== undefined) {
      state.logFile = target.value;
      renderRoute();
      return;
    }

    if (target.dataset && target.dataset.logErrors !== undefined) {
      state.logsErrorsOnly = Boolean(target.checked);
      renderRoute();
    }
  });

  view.addEventListener('paste', function (event) {
    var target = event.target;
    if (!target || target.id !== 'content-editor' || !event.clipboardData) return;
    var items = event.clipboardData.items || [];
    var files = [];
    for (var i = 0; i < items.length; i++) {
      if (items[i].kind !== 'file' || !/^image\//.test(items[i].type)) continue;
      var file = items[i].getAsFile();
      if (file) files.push(file);
    }
    if (!files.length) return;
    event.preventDefault();
    uploadImages(files, null).catch(reportUploadError);
  });

  view.addEventListener('dragover', function (event) {
    if (event.target && event.target.id === 'content-editor') event.preventDefault();
  });

  view.addEventListener('drop', function (event) {
    var target = event.target;
    if (!target || target.id !== 'content-editor' || !event.dataTransfer) return;
    var files = Array.prototype.slice.call(event.dataTransfer.files || [])
      .filter(function (file) { return /^image\//.test(file.type); });
    if (!files.length) return;
    event.preventDefault();
    uploadImages(files, null).catch(reportUploadError);
  });

  view.addEventListener('keydown', function (event) {
    if (event.key !== 'Enter') return;
    if (event.target.id === 'tax-category-input') {
      event.preventDefault();
      addTaxonomy('category');
    } else if (event.target.id === 'tax-author-input') {
      event.preventDefault();
      addTaxonomy('author');
    } else if (event.target.id === 'tax-reader-input') {
      event.preventDefault();
      addTaxonomy('reader');
    }
  });

  view.addEventListener('submit', async function (event) {
    if (event.target.id !== 'login-form') return;
    event.preventDefault();
    var input = document.getElementById('token-input');
    var token = input ? input.value.trim() : '';
    if (!token) {
      setStatus(L('请输入管理员令牌', 'Enter the admin token'), 'error');
      return;
    }
    var button = event.target.querySelector('button[type="submit"]');
    if (button) button.disabled = true;
    try {
      var auth = await request('/auth', { method: 'POST', body: { token: token } });
      setToken(token);
      applyIdentity(auth);
      if (PAGE === 'public') {
        setStatus(auth.role === 'admin'
          ? L('已以管理员身份登录', 'Signed in as admin')
          : L('已以' + (auth.role === 'reader' ? '读者' : '作者') + '身份登录：' + auth.name,
            'Signed in as ' + auth.role + ': ' + auth.name));
        if (location.hash === '#/login') location.hash = '#/';
        else renderRoute();
        return;
      }
      setStatus(auth.role === 'admin'
        ? L('已进入管理台', 'Signed in as admin')
        : auth.role === 'reader'
          ? L('读者账号请返回博客阅读私密文章', 'Reader accounts read private posts on the blog')
          : L('已以作者身份登录：' + auth.name, 'Signed in as author: ' + auth.name));
      renderRoute();
    } catch (e) {
      if (button) button.disabled = false;
      setStatus(e.status === 429 ? e.message : L('令牌无效', 'Invalid token'), 'error');
      renderLogin(e.message, PAGE === 'public' ? 'public' : 'admin');
    }
  });

  if (navSubscribe) {
    navSubscribe.addEventListener('click', togglePushSubscription);
  }

  if (navLogin) {
    navLogin.addEventListener('click', function () {
      if (PAGE !== 'public') return;
      if (state.role) {
        clearToken();
        setStatus(L('已退出登录', 'Signed out'));
        if (location.hash === '#/login') location.hash = '#/';
        else renderRoute();
        return;
      }
      if (location.hash === '#/login') renderRoute();
      else location.hash = '#/login';
    });
  }

  langToggle.addEventListener('click', function () {
    setLang(lang === 'en' ? 'zh' : 'en');
  });

  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      setTheme(currentTheme() === 'dark' ? 'light' : 'dark');
    });
  }

  if (window.matchMedia) {
    var schemeQuery = window.matchMedia('(prefers-color-scheme: dark)');
    var followSystemTheme = function () {
      var saved = '';
      try {
        saved = localStorage.getItem(THEME_KEY) || '';
      } catch (e) {
        /* ignore */
      }
      if (saved !== 'dark' && saved !== 'light') {
        applyTheme(schemeQuery.matches ? 'dark' : 'light', false);
      }
    };
    if (schemeQuery.addEventListener) schemeQuery.addEventListener('change', followSystemTheme);
    else if (schemeQuery.addListener) schemeQuery.addListener(followSystemTheme);
  }

  if (searchInput) {
    searchInput.addEventListener('input', function () {
      state.query = searchInput.value.trim();
      clearTimeout(searchTimer);
      searchTimer = setTimeout(backToFirstPage, 280);
    });
  }

  window.addEventListener('hashchange', renderRoute);

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      closeTokenModal();
      closeAiModal();
      return;
    }
    if (event.key === 'Enter' && event.target && event.target.matches &&
        event.target.matches('[data-page-jump]')) {
      event.preventDefault();
      goPage(event.target.value);
    }
  });

  async function init() {
    applyTheme(readTheme(), false);
    applyStaticLang();
    if (searchInput) searchInput.value = state.query;
    if (state.token) await verifyToken();
    updateTopbar();
    setDefaultStatus();
    await renderRoute();
    if (PAGE === 'public') setupPush();
  }

  init();
})();
