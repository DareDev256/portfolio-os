(function(){
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function replay(el, cls){
    el.classList.remove(cls);
    void el.offsetWidth;          // force reflow so the animation restarts
    el.classList.add(cls);
  }

  function activate(pane){
    if (!reduce) replay(pane, 'enter');
  }

  function openPane(view, id){
    view.querySelectorAll('.sub').forEach(function(b){
      b.setAttribute('aria-selected', String(b.dataset.pane === id));
    });
    var target = null;
    view.querySelectorAll('.pane').forEach(function(p){
      var on = p.id === 'p-' + id;
      p.classList.toggle('on', on);
      if (on) target = p;
    });
    if (target) activate(target);
  }

  function openView(key){
    document.querySelectorAll('.rail-btn').forEach(function(b){
      b.setAttribute('aria-selected', String(b.dataset.view === key));
    });
    var view = null;
    document.querySelectorAll('.view').forEach(function(v){
      var on = v.id === 'v-' + key;
      v.classList.toggle('on', on);
      if (on) view = v;
    });
    if (!view) return;
    if (!reduce) replay(view, 'enter');
    var sel = view.querySelector('.sub[aria-selected="true"]') || view.querySelector('.sub');
    if (sel) openPane(view, sel.dataset.pane);
  }

  document.querySelectorAll('.rail-btn').forEach(function(b){
    b.addEventListener('click', function(){ openView(b.dataset.view); });
  });
  document.querySelectorAll('.sub').forEach(function(b){
    b.addEventListener('click', function(){
      openPane(b.closest('.view'), b.dataset.pane);
    });
  });

  // Staleness is the one thing this page must never hide: a dead cron would
  // otherwise leave it quietly asserting a streak with old data.
  var f = document.getElementById('freshness');
  var gen = "2026-12-25 22:00 UTC".replace(' UTC', 'Z').replace(' ', 'T');
  var days = (Date.now() - Date.parse(gen)) / 86400000;
  if (f && days > 2) {
    f.innerHTML = '<span class="stale">Stale: last built ' + Math.floor(days) +
                  ' days ago</span>';
  }

  // The Ago column was rendered at build time. The page rebuilds once a day, so
  // a row written "19m" ago still says 19m six hours later, which is the one
  // number on this page that gets less true the longer you look at it. Recompute
  // from the raw UTC timestamp on load; the build-time text is the no-JS fallback.
  document.querySelectorAll('td.rel[data-ts]').forEach(function(td){
    var t = Date.parse(td.dataset.ts);
    if (isNaN(t)) return;
    var h = (Date.now() - t) / 3600000;
    td.textContent = h < 1  ? Math.max(Math.round(h * 60), 1) + 'm'
                   : h < 48 ? Math.floor(h) + 'h'
                            : Math.floor(h / 24) + 'd';
  });
})();
