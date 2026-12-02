/* Obsah webu – administrace: záložky, opakované položky, výběr obrázků. */
(function ($) {
  'use strict';

  var $wrap = $('.vd-admin');
  if (!$wrap.length) return;

  /* ---------- záložky ---------- */
  var KEY = 'vd-obsah-tab';
  function showTab(tab) {
    var $tab = $wrap.find('.vd-tabs [data-tab="' + tab + '"]');
    if (!$tab.length) $tab = $wrap.find('.vd-tabs [data-tab]').first();
    tab = $tab.data('tab');
    $wrap.find('.vd-tabs .nav-tab').removeClass('nav-tab-active').attr('aria-selected', 'false');
    $tab.addClass('nav-tab-active').attr('aria-selected', 'true');
    $wrap.find('.vd-panel').prop('hidden', true);
    $wrap.find('[data-panel="' + tab + '"]').prop('hidden', false);
    try { localStorage.setItem(KEY, tab); } catch (e) {}
  }
  $wrap.on('click', '.vd-tabs [data-tab]', function (e) {
    e.preventDefault();
    showTab($(this).data('tab'));
    if (history.replaceState) history.replaceState(null, '', '#' + $(this).data('tab'));
  });
  var start = location.hash.replace('#', '');
  if (!start) { try { start = localStorage.getItem(KEY) || ''; } catch (e) {} }
  showTab(start);

  /* ---------- opakované položky ---------- */
  function preview($item) {
    var text = '';
    $item.find('.vd-item__body input[type=text], .vd-item__body textarea').each(function () {
      if (!text && this.value.trim()) text = this.value.trim();
    });
    $item.find('.vd-item__preview').text(text ? '– ' + text.replace(/\s+/g, ' ').slice(0, 70) : '');
  }
  function renumber($rep) {
    var label = $rep.data('label');
    $rep.find('> .vd-items > .vd-item').each(function (i) {
      var $t = $(this).find('.vd-item__title');
      var suffix = $t.text().split(' · ')[1];
      $t.text(label + ' ' + (i + 1) + (suffix ? ' · ' + suffix : ''));
    });
    var max = parseInt($rep.data('max'), 10) || 0;
    var count = $rep.find('> .vd-items > .vd-item').length;
    $rep.find('> p > .vd-add').prop('disabled', max > 0 && count >= max);
  }
  function toggle($item, open) {
    $item.toggleClass('is-open', open);
    $item.find('> .vd-item__head .vd-toggle').attr('aria-expanded', String(open)).text(open ? 'Sbalit' : 'Upravit');
  }

  $wrap.find('.vd-item').each(function () { preview($(this)); });
  $wrap.find('.vd-repeater').each(function () { renumber($(this)); });

  $wrap.on('input', '.vd-item__body input, .vd-item__body textarea', function () { preview($(this).closest('.vd-item')); });
  $wrap.on('click', '.vd-item__head', function (e) {
    if ($(e.target).closest('.vd-up, .vd-down, .vd-remove').length) return;
    var $item = $(this).closest('.vd-item');
    toggle($item, !$item.hasClass('is-open'));
  });
  $wrap.on('click', '.vd-add', function () {
    var $rep = $(this).closest('.vd-repeater');
    var html = $rep.find('> .vd-template').html().replace(/__i__/g, 'n' + Date.now());
    var $item = $(html);
    $rep.find('> .vd-items').append($item);
    renumber($rep);
    toggle($item, true);
    $item.find('input[type=text], textarea').first().trigger('focus');
  });
  $wrap.on('click', '.vd-remove', function () {
    var $item = $(this).closest('.vd-item');
    var name = $item.find('.vd-item__preview').text().replace(/^– /, '');
    if (!window.confirm('Opravdu smazat' + (name ? ' „' + name + '“' : ' tuhle položku') + '? (Smaže se až po uložení.)')) return;
    var $rep = $item.closest('.vd-repeater');
    $item.remove();
    renumber($rep);
  });
  $wrap.on('click', '.vd-up, .vd-down', function () {
    var $item = $(this).closest('.vd-item');
    if ($(this).hasClass('vd-up')) $item.prev('.vd-item').before($item);
    else $item.next('.vd-item').after($item);
    renumber($item.closest('.vd-repeater'));
  });

  /* ---------- obrázky ---------- */
  var frame = null, $current = null;
  $wrap.on('click', '.vd-img__pick', function () {
    $current = $(this).closest('.vd-img');
    if (!frame) {
      frame = wp.media({ title: 'Vyber obrázek', library: { type: 'image' }, button: { text: 'Použít obrázek' }, multiple: false });
      frame.on('select', function () {
        var a = frame.state().get('selection').first().toJSON();
        var url = (a.sizes && a.sizes.medium) ? a.sizes.medium.url : a.url;
        $current.find('input[type=hidden]').val(a.id);
        $current.find('.vd-img__box').html($('<img class="vd-img__preview" alt="">').attr('src', url));
        $current.find('.vd-img__clear').prop('hidden', false);
      });
    }
    frame.open();
  });
  $wrap.on('click', '.vd-img__clear', function () {
    var $img = $(this).closest('.vd-img');
    var theme = $img.data('theme-src');
    $img.find('input[type=hidden]').val('');
    $img.find('.vd-img__box').html(theme ? $('<img class="vd-img__preview" alt="">').attr('src', theme) : '');
    $(this).prop('hidden', true);
  });

  /* ---------- fotky ze šablony ---------- */
  var pick = $wrap.find('.vd-pick')[0], $pickFor = null;
  $wrap.on('click', '.vd-img__theme', function () {
    $pickFor = $(this).closest('.vd-img');
    if (pick && pick.showModal) pick.showModal();
  });
  $wrap.on('click', '.vd-pick__item', function () {
    if (!$pickFor) return;
    $pickFor.find('input[type=hidden]').val($(this).data('ref')).trigger('change');
    $pickFor.find('.vd-img__box').html($('<img class="vd-img__preview" alt="">').attr('src', $(this).data('src')));
    $pickFor.find('.vd-img__clear').prop('hidden', false);
    dirty = true;
    if (pick) pick.close();
  });
  $wrap.on('click', '.vd-pick__close', function () { if (pick) pick.close(); });

  /* ---------- obnovení původních textů ---------- */
  $wrap.on('click', '.vd-reset__btn', function (e) {
    if (!window.confirm('Vrátit v této záložce všechny texty na původní? Ostatní záložky se uloží tak, jak jsou teď.')) e.preventDefault();
  });

  /* ---------- upozornění na neuložené změny ---------- */
  var dirty = false;
  $wrap.on('input change', '.vd-form :input', function () { dirty = true; });
  $wrap.on('click', '.vd-add, .vd-remove, .vd-up, .vd-down, .vd-img__clear', function () { dirty = true; });
  $wrap.find('.vd-form').on('submit', function () { dirty = false; });
  $(window).on('beforeunload', function () { if (dirty) return 'Máš neuložené změny.'; });
})(jQuery);
