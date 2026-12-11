// تبويب القنوات: لائحة صغيرة مقادة (تحققنا منها) وHLS كيتشغل بسفاري ديال الآيفون.
// ES5 فقط: بلا async/await، بلا template literals، بلا optional chaining.
(function () {
  var CH = [
    { n: "MBC FM", u: "https://dbbv9umqcd7cs.cloudfront.net/out/v1/db15b75c3cc0400c91961468d6a232ac/index.m3u8" },
    { n: "Sky News Arabia", u: "https://live-stream.skynewsarabia.com/c-horizontal-channel/horizontal-stream/index.m3u8" },
    { n: "France 24", u: "https://amg00106-amg00106c1-samsung-nz-4151.playouts.now.amagi.tv/playlist.m3u8" },
    { n: "P2M TV", u: "https://vdo2.pro-fhi.net:3207/stream/play.m3u8" },
    { n: "MBC TV", u: "https://samitaorigin.tangotv.in/MBCTV/SAMITAORIGIN/index.m3u8" },
    { n: "2M Monde", u: "https://d2qh3gh0k5vp3v.cloudfront.net/v1/master/3722c60a815c199d9c0ef36c5b73da68a62b09d1/cc-n6pess5lwbghr/2M_ES.m3u8" },
    { n: "Al Jazeera", u: "https://live-hls-web-aja-fa.thehlive.com/AJA/index.m3u8" },
    { n: "Al Jazeera Mubasher", u: "https://live-hls-web-ajm.getaj.net/AJM/index.m3u8" },
    { n: "Al Jazeera Mubasher 24", u: "https://live-hls-apps-ajm24-fa.getaj.net/AJM24/index.m3u8" },
    { n: "BBC News", u: "https://pb-iiczlgfysam0q.akamaized.net/v1/amcnetworks_bbcnews_1/samsungheadend_us/latest/main/hls/playlist.m3u8" }
  ];
  var v = document.getElementById('tvp');
  var tn = document.getElementById('tvn');
  var st = document.getElementById('tv-st');
  var list = document.getElementById('tv-list');
  var cur = -1;

  function setStatus(t) { if (st) st.textContent = t; }

  function play(i) {
    var c = CH[i];
    if (!c || !v) return;
    cur = i;
    var bs = list.querySelectorAll('.tv-ch');
    for (var k = 0; k < bs.length; k++) {
      if (k === i) bs[k].className = 'tv-ch on'; else bs[k].className = 'tv-ch';
    }
    tn.textContent = c.n;
    setStatus('كنحمل القناة...');
    try { v.pause(); } catch (e) {}
    v.setAttribute('src', c.u);
    try { v.load(); v.play(); } catch (e) {}
  }

  var html = '';
  for (var i = 0; i < CH.length; i++) {
    html += '<button type="button" class="tv-ch" data-i="' + i + '">' + CH[i].n + '</button>';
  }
  if (list) list.innerHTML = html;

  if (list) {
    list.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-i]') : null;
      if (!b) return;
      play(+b.getAttribute('data-i'));
    });
  }

  if (v) {
    v.addEventListener('playing', function () { setStatus('خدامة دابا'); });
    v.addEventListener('waiting', function () { setStatus('كنتسناو البث...'); });
    v.addEventListener('error', function () {
      setStatus('هاد القناة ما بغاتش تخدم دابا. جرب وحدة أخرى من اللائحة.');
    });
  }
})();
