/* AtaCoplay Topluluk: Google ile giriş, gönderi, yorum, beğeni, görsel, şikâyet; yönetici cevabı, sabitleme, silme, engelleme.
   Veri (Firestore): profiller/{uid}, gonderiler/{id} (+ yorumlar, begeniler, gorseller), sikayetler, engelli/{uid}.
   Kurallar firestore.rules içinde; yazma hızı profil.son ile 15 sn'de bir. */
(function(){
  "use strict";
  var fb = null, fs = null, auth = null, FV = null, kuruldu = false, acik = false;
  var ben = null, benProfil = null, benEngelli = false, sonYazma = 0;
  var ATA = function(){ return window.ATA; };
  var $ = function(id){ return document.getElementById(id); };
  var SAYFA = 15, SURE = 15000;

  /* ---------- yardımcılar ---------- */
  function el(etiket, sinif, metin){ var e = document.createElement(etiket); if (sinif) e.className = sinif; if (metin != null) e.textContent = metin; return e; }
  function dugme(metin, sinif, f){ var b = el("button", sinif || "dugme ikincil", metin); b.type = "button"; if (f) b.onclick = f; return b; }
  function adminMi(){ return !!ben && ATA().adminMi(ben); }
  function zaman(t){
    var m = ATA().ms(t); if (!m) return "şimdi";
    var f = (Date.now() - m) / 1000;
    if (f < 60) return "şimdi"; if (f < 3600) return Math.floor(f/60) + " dk"; if (f < 86400) return Math.floor(f/3600) + " sa";
    if (f < 7*86400) return Math.floor(f/86400) + " gün";
    return ATA().zaman(m);
  }
  // Basit küfür maskesi (yalnız görünümde; tam kelime eşleşmesi)
  var KUFUR = /(^|[^a-zçğıöşü])(amk|aq|amq|oç|orospu\w*|piç\w*|yarra\w*|siktir\w*|sikerim|sikeyim|amına|amina|ananı|gavat\w*|pezeven\w*)(?=$|[^a-zçğıöşü])/gi;
  function temiz(m){ return String(m || "").replace(KUFUR, function(_, on, k){ return on + k.charAt(0) + "***"; }); }
  function avatar(ad, foto, kucuk, ekip){
    var a;
    if (ekip) { a = el("img", "av" + (kucuk ? " k" : "")); a.src = "logo-atacoplay.png"; a.alt = "AtaCoplay"; return a; }
    if (foto && /^https:\/\//.test(foto)) { a = el("img", "av" + (kucuk ? " k" : "")); a.src = foto; a.alt = ""; a.referrerPolicy = "no-referrer"; a.loading = "lazy";
      a.onerror = function(){ var y = avatar(ad, "", kucuk); a.replaceWith(y); }; }
    else a = el("span", "av" + (kucuk ? " k" : ""), (String(ad || "?").trim().charAt(0) || "?").toLocaleUpperCase("tr"));
    return a;
  }
  function hata(e){
    var k = (e && e.code) || "";
    if (/permission-denied/.test(k)) {
      if (benEngelli) return "Hesabın topluluğa yazamaz.";
      if (Date.now() - sonYazma < SURE + 2000) return "Çok hızlı! Birkaç saniye bekleyip tekrar dene.";
      return "İzin verilmedi. Sayfayı yenileyip tekrar dene.";
    }
    if (/unavailable|network/.test(k)) return "Bağlantı yok. İnternetini kontrol et.";
    return "Bir sorun oldu, tekrar dene.";
  }
  function bekle(){ var k = SURE - (Date.now() - sonYazma); return k > 0 && !adminMi() ? Math.ceil(k/1000) : 0; }

  /* ---------- giriş ---------- */
  var UYG = /Instagram|FBAN|FBAV|FB_IAB|FBIOS|Line\/|; wv\)/i.test(navigator.userAgent || "");
  function girisCiz(){
    var giris = !!ben;
    $("tpGirisAlan").hidden = giris;
    $("tpUygulama").hidden = giris || !UYG;
    if (UYG) {
      var h = location.href.replace(/^https?:\/\//, "");
      $("tpTarayici").href = /Android/i.test(navigator.userAgent) ? "intent://" + h + "#Intent;scheme=https;package=com.android.chrome;end" : location.href;
    }
    var b = $("tpBen"); b.hidden = !giris; b.textContent = "";
    if (giris) {
      var ad = adminMi() ? "AtaCoplay" : (benProfil && benProfil.ad) || ben.displayName || "Oyuncu";
      b.appendChild(avatar(ad, (benProfil && benProfil.foto) || ben.photoURL, true, adminMi()));
      b.appendChild(el("span", null, ad + (adminMi() ? " · yönetici" : "")));
    }
    $("tpYaz").hidden = !giris || benEngelli;
    $("tpSekBenim").hidden = !giris;
    $("tpSekOneri").hidden = !giris || adminMi();
    $("tpSekSikayet").hidden = !adminMi();
    if (!giris) $("tpProfil").hidden = true;
    if (benEngelli) $("tpYazHata").textContent = "";
  }
  $("tpGoogle").onclick = function(){
    if (!auth) return;
    $("tpGirisHata").textContent = "";
    var p = new fb.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt:"select_account" });
    auth.signInWithPopup(p).catch(function(e){
      var k = (e && e.code) || "";
      if (/popup-blocked|operation-not-supported|web-storage/.test(k)) return auth.signInWithRedirect(p);
      if (/popup-closed|cancelled-popup/.test(k)) return;
      $("tpGirisHata").textContent = /unauthorized-domain/.test(k) ? "Bu adres Firebase'de yetkili değil (yönetici ayarı gerekli)."
        : /operation-not-allowed/.test(k) ? "Google ile giriş henüz açılmadı (yönetici ayarı gerekli)." : "Giriş yapılamadı, tekrar dene.";
    });
  };
  $("tpBen").onclick = function(){
    var p = $("tpProfil"); p.hidden = !p.hidden;
    $("tpAd").value = adminMi() ? "AtaCoplay" : (benProfil && benProfil.ad) || "";
    $("tpAd").disabled = adminMi(); $("tpAdKaydet").hidden = adminMi(); $("tpHesapSil").hidden = adminMi();
    $("tpProfilHata").textContent = "";
  };
  $("tpCikis").onclick = function(){ auth && auth.signOut(); $("tpProfil").hidden = true; };
  $("tpAdKaydet").onclick = function(){
    var ad = $("tpAd").value.trim().replace(/\s+/g, " ");
    if (ad.length < 2) { $("tpProfilHata").textContent = "Ad en az 2 harf olmalı."; return; }
    if (/ata ?co ?play/i.test(ad)) { $("tpProfilHata").textContent = "Bu ad ekibe ayrılmış."; return; }
    fs.collection("profiller").doc(ben.uid).update({ ad:ad }).then(function(){ benProfil.ad = ad; girisCiz(); $("tpProfil").hidden = true; })
      .catch(function(e){ $("tpProfilHata").textContent = hata(e); });
  };
  var silOnay = false;
  $("tpHesapSil").onclick = function(){
    var d = this;
    if (!silOnay) { silOnay = true; d.textContent = "Emin misin? Gönderilerin ve profilin silinecek. Evet, sil"; setTimeout(function(){ silOnay = false; d.textContent = "Hesabımı ve gönderilerimi sil"; }, 6000); return; }
    d.disabled = true; d.textContent = "Siliniyor…";
    var uid = ben.uid;
    fs.collection("gonderiler").where("uid", "==", uid).get().then(function(q){
      return Promise.all(q.docs.map(function(x){ return gonderiSilYaz(x.id, x.data().gorsel || 0); }));
    }).then(function(){ return fs.collection("profiller").doc(uid).delete(); })
      .then(function(){ return auth.currentUser.delete().catch(function(){ return auth.signOut(); }); })
      .then(function(){ $("tpProfil").hidden = true; })
      .catch(function(e){ $("tpProfilHata").textContent = hata(e); })
      .then(function(){ d.disabled = false; silOnay = false; d.textContent = "Hesabımı ve gönderilerimi sil"; });
  };

  function profilHazirla(u){
    var ref = fs.collection("profiller").doc(u.uid);
    fs.collection("engelli").doc(u.uid).get().then(function(s){ benEngelli = s.exists && !ATA().adminMi(u); girisCiz(); }, function(){});
    return ref.get().then(function(s){
      if (s.exists) { benProfil = s.data(); sonYazma = ATA().ms(benProfil.son); return; }
      var ad = ATA().adminMi(u) ? "AtaCoplay" : String(u.displayName || "").trim().replace(/\s+/g, " ").slice(0, 40);
      if (!ATA().adminMi(u) && (ad.length < 2 || /ata ?co ?play/i.test(ad))) ad = "Oyuncu " + u.uid.slice(0, 4);
      var v = { ad:ad, foto: ATA().adminMi(u) ? "" : String(u.photoURL || "").slice(0, 600), olusturma: FV.serverTimestamp(), son: fb.firestore.Timestamp.fromMillis(0) };
      return ref.set(v).then(function(){ benProfil = { ad:v.ad, foto:v.foto }; sonYazma = 0; });
    }).catch(function(){}).then(girisCiz);
  }

  /* ---------- akış ---------- */
  var sekme = "akis", filtre = "", gonderiler = [], sabitler = [], ekGonderiler = [], sonBelge = null, akisDinle = null, sabitDinle = null;
  var acikYorum = {}, yorumDinle = {}, yorumlar = {}, begendim = {}, gorselOnbellek = {}, menuAcik = null, silBekle = null, yorumTaslak = {};
  var benimler = null, oneriler = null, sikayetler = null;

  function akisKur(){
    if (akisDinle) return;
    var q = fs.collection("gonderiler").orderBy("olusturma", "desc").limit(SAYFA);
    akisDinle = q.onSnapshot(function(s){
      gonderiler = s.docs.map(function(d){ return Object.assign({ id:d.id }, d.data({ serverTimestamps:"estimate" })); });
      if (!ekGonderiler.length) sonBelge = s.docs[s.docs.length - 1] || null;
      $("tpDaha").hidden = s.docs.length < SAYFA;
      ciz();
    }, function(){ $("tpAkis").innerHTML = '<div class="bos">Topluluk yüklenemedi. Kurallar henüz yayınlanmamış olabilir.</div>'; });
    sabitDinle = fs.collection("gonderiler").where("sabit", "==", true).onSnapshot(function(s){
      sabitler = s.docs.map(function(d){ return Object.assign({ id:d.id }, d.data({ serverTimestamps:"estimate" })); });
      ciz();
    }, function(){});
  }
  $("tpDaha").onclick = function(){
    if (!sonBelge) return;
    var d = this; d.disabled = true;
    fs.collection("gonderiler").orderBy("olusturma", "desc").startAfter(sonBelge).limit(SAYFA).get().then(function(s){
      s.docs.forEach(function(x){ ekGonderiler.push(Object.assign({ id:x.id }, x.data({ serverTimestamps:"estimate" }))); });
      sonBelge = s.docs[s.docs.length - 1] || sonBelge;
      d.hidden = s.docs.length < SAYFA; ciz();
    }).catch(function(){}).then(function(){ d.disabled = false; });
  };

  function gorunenler(){
    if (sekme === "benim") return benimler || [];
    var gor = {}, l = [];
    sabitler.concat(gonderiler, ekGonderiler).forEach(function(g){ if (!gor[g.id]) { gor[g.id] = 1; l.push(g); } });
    return l.filter(function(g){
      if (!filtre) return true;
      return filtre === "oneri" || filtre === "hata" ? g.tur === filtre : g.oyun === filtre;
    });
  }

  function ciz(){
    var kap = $("tpAkis");
    $("tpFiltre").hidden = sekme !== "akis";
    $("tpDaha").hidden = sekme !== "akis" || $("tpDaha").hidden;
    if (sekme === "oneriler") return onerileriCiz(kap);
    if (sekme === "sikayet") return sikayetleriCiz(kap);
    var odak = document.activeElement, odakId = odak && odak.dataset ? odak.dataset.yz : null, imlec = odak && odak.selectionStart;
    kap.textContent = "";
    var l = gorunenler();
    if (sekme === "benim" && !benimler) { kap.appendChild(el("div", "bos", "Yükleniyor…")); return; }
    if (!l.length) { kap.appendChild(el("div", "bos", sekme === "benim" ? "Henüz bir şey paylaşmadın." : "Henüz paylaşım yok. İlk sen yaz!")); return; }
    l.forEach(function(g){ kap.appendChild(kartCiz(g)); });
    if (odakId) { var t = kap.querySelector('[data-yz="' + odakId + '"]'); if (t) { t.focus(); try { t.setSelectionRange(imlec, imlec); } catch(e){} } }
  }

  function etiketler(g){
    var e = el("div", "gn-etk");
    if (g.sabit) e.appendChild(el("span", "etk-k sabit", "📌 Sabit"));
    if (g.oyun && g.oyun !== "GENEL") e.appendChild(el("span", "etk-k", g.oyun));
    if (g.tur === "oneri") e.appendChild(el("span", "etk-k oneri", "💡 Öneri"));
    if (g.tur === "hata") e.appendChild(el("span", "etk-k hata", "🐞 Hata"));
    return e;
  }

  function kartCiz(g){
    var k = el("article", "gn" + (g.sabit ? " sabit" : "") + (g.admin ? " adm" : ""));
    var bas = el("div", "gn-bas");
    bas.appendChild(avatar(g.ad, g.foto, false, g.admin));
    var kim = el("div", "kim"), ad = el("span", "ad", g.ad || "Oyuncu");
    if (g.admin) ad.appendChild(el("span", "rozet-adm", "EKİP"));
    kim.appendChild(ad); kim.appendChild(el("span", "zm", zaman(g.olusturma)));
    bas.appendChild(kim);
    var et = etiketler(g); if (et.childNodes.length) bas.appendChild(et);
    k.appendChild(bas);
    if (g.metin) k.appendChild(el("div", "gn-metin", temiz(g.metin)));
    if (g.gorsel > 0) k.appendChild(gorselAlan(g));
    var alt = el("div", "gn-alt");
    var bg = dugme((begendim[g.id] ? "❤️ " : "🤍 ") + (g.begeni || 0), begendim[g.id] ? "on" : "", function(){ begen(g); });
    bg.setAttribute("aria-label", "Beğen");
    if (ben && !(g.id in begendim)) begeniOku(g.id);
    alt.appendChild(bg);
    alt.appendChild(dugme("💬 " + (g.yorum || 0), "", function(){ acikYorum[g.id] = !acikYorum[g.id]; if (acikYorum[g.id]) yorumKur(g.id); ciz(); }));
    alt.appendChild(el("span", "bosluk"));
    alt.appendChild(dugme("⋯", "", function(){ menuAcik = menuAcik === g.id ? null : g.id; silBekle = null; ciz(); }));
    k.appendChild(alt);
    if (menuAcik === g.id) k.appendChild(menuCiz(g));
    if (acikYorum[g.id]) k.appendChild(yorumAlan(g));
    return k;
  }

  function menuCiz(g){
    var m = el("div", "menu"), sahip = ben && g.uid === ben.uid;
    if (ben && !sahip) m.appendChild(dugme("🚩 Şikâyet et", null, function(){ sikayet("gonderiler/" + g.id, this); }));
    if (sahip || adminMi()) m.appendChild(dugme(silBekle === g.id ? "Silinsin mi? Evet" : "🗑 Sil", "dugme ikincil tehlike", function(){
      if (silBekle !== g.id) { silBekle = g.id; ciz(); return; }
      silBekle = null; gonderiSilYaz(g.id, g.gorsel || 0).then(function(){ menuAcik = null; gonderiDus(g.id); }).catch(function(e){ alert(hata(e)); });
    }));
    if (adminMi()) {
      m.appendChild(dugme(g.sabit ? "📌 Sabitten kaldır" : "📌 Sabitle", null, function(){ fs.collection("gonderiler").doc(g.id).update({ sabit:!g.sabit }).catch(function(e){ alert(hata(e)); }); }));
      if (!g.admin) m.appendChild(dugme("⛔ Yazarı engelle", "dugme ikincil tehlike", function(){
        var d = this; fs.collection("engelli").doc(g.uid).set({ ad:g.ad || "", t:FV.serverTimestamp() }).then(function(){ d.textContent = "Engellendi"; d.disabled = true; }).catch(function(e){ alert(hata(e)); });
      }));
    }
    if (!m.childNodes.length) m.appendChild(el("span", "gorsel-not", "Seçenekler için giriş yap."));
    return m;
  }
  function gonderiDus(id){
    [gonderiler, ekGonderiler, sabitler, benimler || []].forEach(function(l){ for (var i = l.length - 1; i >= 0; i--) if (l[i].id === id) l.splice(i, 1); });
    ciz();
  }
  function gonderiSilYaz(id, n){
    var ref = fs.collection("gonderiler").doc(id), b = fs.batch();
    for (var i = 0; i < Math.min(n || 0, 3); i++) b.delete(ref.collection("gorseller").doc(String(i)));
    b.delete(ref);
    return b.commit();
  }

  function sikayet(yol, d){
    if (!ben) return;
    var neden = prompt("Neden şikâyet ediyorsun? (isteğe bağlı)");
    if (neden === null) return;
    neden = String(neden).slice(0, 300);
    fs.collection("sikayetler").add({ yol:yol, neden:neden, uid:ben.uid, olusturma:FV.serverTimestamp() })
      .then(function(){ if (d) { d.textContent = "✓ Bildirildi"; d.disabled = true; } }).catch(function(e){ alert(hata(e)); });
  }

  /* ---------- görseller ---------- */
  function gorselAlan(g){
    var kap = el("div", "gorseller"), v = gorselOnbellek[g.id];
    if (!v) {
      kap.appendChild(el("span", "gorsel-not", v === null ? "🖼 Görsel açılamadı." : "🖼 Görsel yükleniyor…"));
      if (v === undefined) {
        gorselOnbellek[g.id] = false;
        fs.collection("gonderiler").doc(g.id).collection("gorseller").get().then(function(q){
          gorselOnbellek[g.id] = q.docs.sort(function(a, b){ return a.id < b.id ? -1 : 1; }).map(function(d){ return d.data().veri; });
        }, function(){ gorselOnbellek[g.id] = null; }).then(ciz);
      }
      return kap;
    }
    v.forEach(function(s, i){
      var b = el("button", "kucuk"); b.type = "button"; b.style.width = b.style.height = v.length === 1 ? "min(100%,320px)" : "120px";
      if (v.length === 1) b.style.height = "auto";
      var im = el("img"); im.src = "data:image/jpeg;base64," + s; im.alt = "Görsel " + (i+1); im.loading = "lazy";
      if (v.length === 1) im.style.height = "auto";
      b.appendChild(im); b.onclick = function(){ ATA().buyukAc(im.src); };
      kap.appendChild(b);
    });
    return kap;
  }

  /* ---------- beğeni ---------- */
  function begeniOku(id){
    begendim[id] = false;
    fs.collection("gonderiler").doc(id).collection("begeniler").doc(ben.uid).get()
      .then(function(s){ if (s.exists) { begendim[id] = true; ciz(); } }, function(){});
  }
  var begeniMesgul = {};
  function begen(g){
    if (!ben) { girisIste(); return; }
    if (begeniMesgul[g.id]) return; begeniMesgul[g.id] = 1;
    var ref = fs.collection("gonderiler").doc(g.id), b = fs.batch(), var_ = begendim[g.id];
    if (var_) { b.delete(ref.collection("begeniler").doc(ben.uid)); b.update(ref, { begeni:FV.increment(-1) }); }
    else { b.set(ref.collection("begeniler").doc(ben.uid), { t:FV.serverTimestamp() }); b.update(ref, { begeni:FV.increment(1) }); }
    begendim[g.id] = !var_; g.begeni = (g.begeni || 0) + (var_ ? -1 : 1); ciz();
    b.commit().catch(function(){ begendim[g.id] = var_; g.begeni = (g.begeni || 0) + (var_ ? 1 : -1); ciz(); })
      .then(function(){ delete begeniMesgul[g.id]; });
  }
  function girisIste(){ window.scrollTo(0, 0); $("tpGirisHata").textContent = "Bunun için önce Google ile giriş yap."; }

  /* ---------- yorumlar ---------- */
  function yorumKur(id){
    if (yorumDinle[id]) return;
    yorumDinle[id] = fs.collection("gonderiler").doc(id).collection("yorumlar").orderBy("olusturma").limit(200).onSnapshot(function(s){
      yorumlar[id] = s.docs.map(function(d){ return Object.assign({ id:d.id }, d.data({ serverTimestamps:"estimate" })); });
      ciz();
    }, function(){ yorumlar[id] = []; ciz(); });
  }
  function yorumAlan(g){
    var a = el("div", "yorumlar"), l = yorumlar[g.id];
    if (!l) a.appendChild(el("div", "gorsel-not", "Yorumlar yükleniyor…"));
    else if (!l.length) a.appendChild(el("div", "gorsel-not", "Henüz yorum yok."));
    (l || []).forEach(function(y){
      var r = el("div", "yr" + (y.admin ? " adm" : ""));
      r.appendChild(avatar(y.ad, y.foto, true, y.admin));
      var gv = el("div", "gv"), us = el("div", "ust-s"), b = el("b", null, y.ad || "Oyuncu");
      if (y.admin) b.appendChild(el("span", "rozet-adm", "EKİP"));
      us.appendChild(b); us.appendChild(el("span", null, zaman(y.olusturma)));
      gv.appendChild(us); gv.appendChild(el("div", "m", temiz(y.metin)));
      var ia = el("div", "ia");
      if (ben) ia.appendChild(dugme("Yanıtla", "", function(){
        var t = a.querySelector("textarea"); if (!t) return;
        var on = "@" + (y.ad || "Oyuncu") + " "; if (t.value.indexOf(on) !== 0) t.value = on + t.value;
        yorumTaslak[g.id] = t.value; t.focus();
      }));
      var sahip = ben && y.uid === ben.uid;
      if (sahip || adminMi()) ia.appendChild(dugme(silBekle === y.id ? "Silinsin mi? Evet" : "Sil", "", function(){
        if (silBekle !== y.id) { silBekle = y.id; ciz(); return; }
        silBekle = null; yorumSil(g, y);
      }));
      if (ben && !sahip) ia.appendChild(dugme("Şikâyet", "", function(){ sikayet("gonderiler/" + g.id + "/yorumlar/" + y.id, this); }));
      if (ia.childNodes.length) gv.appendChild(ia);
      r.appendChild(gv); a.appendChild(r);
    });
    if (ben && !benEngelli) {
      var f = el("div", "yorum-yaz"), t = el("textarea");
      t.maxLength = 1000; t.placeholder = adminMi() ? "Ekip cevabı…" : "Yorum yaz…"; t.dataset.yz = g.id;
      t.value = yorumTaslak[g.id] || ""; t.oninput = function(){ yorumTaslak[g.id] = t.value; };
      var h = el("div", "hata"); h.style.minHeight = "0";
      var gd = dugme("Gönder", "dugme", function(){ yorumYaz(g, t, gd, h); });
      f.appendChild(t); f.appendChild(gd); a.appendChild(f); a.appendChild(h);
    } else if (!ben) a.appendChild(el("div", "gorsel-not", "Yorum yazmak için Google ile giriş yap."));
    return a;
  }
  function yorumYaz(g, t, d, h){
    var m = t.value.trim();
    h.textContent = "";
    if (!m) return;
    var s = bekle(); if (s) { h.textContent = s + " sn sonra gönderebilirsin."; return; }
    d.disabled = true;
    var gref = fs.collection("gonderiler").doc(g.id), b = fs.batch();
    try { b.set(gref.collection("yorumlar").doc(), kimlik({ metin:m.slice(0, 1000) })); } catch(e){ h.textContent = "Profil hazırlanıyor, bir saniye sonra tekrar dene."; d.disabled = false; return; }
    b.update(gref, { yorum:FV.increment(1) });
    b.update(fs.collection("profiller").doc(ben.uid), { son:FV.serverTimestamp() });
    b.commit().then(function(){ sonYazma = Date.now(); yorumTaslak[g.id] = ""; t.value = ""; })
      .catch(function(e){ h.textContent = hata(e); }).then(function(){ d.disabled = false; });
  }
  function yorumSil(g, y){
    var gref = fs.collection("gonderiler").doc(g.id), b = fs.batch();
    b.delete(gref.collection("yorumlar").doc(y.id));
    if (bekle() && !adminMi()) { alert(bekle() + " sn sonra silebilirsin."); return; }
    b.update(gref, { yorum:FV.increment(-1) });
    b.update(fs.collection("profiller").doc(ben.uid), { son:FV.serverTimestamp() });
    b.commit().then(function(){ sonYazma = Date.now(); }).catch(function(e){ alert(hata(e)); });
  }
  function kimlik(v){
    if (!benProfil) throw { code:"profil" };
    v.uid = ben.uid; v.ad = benProfil.ad; v.foto = benProfil.foto || ""; v.admin = adminMi(); v.olusturma = FV.serverTimestamp();
    return v;
  }

  /* ---------- paylaşım ---------- */
  var yeniGorsel = [], gorselIsleniyor = 0;
  function yeniGorselCiz(){
    var kap = $("tpGorselOn"); kap.textContent = "";
    yeniGorsel.forEach(function(s, i){
      var k = el("div", "kucuk"), im = el("img"); im.src = "data:image/jpeg;base64," + s; im.alt = "";
      var x = dugme("×", "x", function(){ yeniGorsel.splice(i, 1); yeniGorselCiz(); }); x.setAttribute("aria-label", "Görseli kaldır");
      k.appendChild(im); k.appendChild(x); kap.appendChild(k);
    });
    $("tpGorselSec").hidden = yeniGorsel.length >= 3;
    $("tpGorselSec").textContent = gorselIsleniyor ? "⏳" : "📷" + (yeniGorsel.length ? " " + yeniGorsel.length + "/3" : "");
  }
  $("tpGorselSec").onclick = function(){ $("tpGorselDosya").click(); };
  $("tpGorselDosya").addEventListener("change", function(){
    var d = Array.prototype.slice.call(this.files || []).slice(0, 3 - yeniGorsel.length); this.value = "";
    if (!d.length) return;
    gorselIsleniyor++; yeniGorselCiz();
    d.reduce(function(p, f){ return p.then(function(){ return ATA().kucult(f, 1280, 560000).then(function(s){ if (yeniGorsel.length < 3) yeniGorsel.push(s); yeniGorselCiz(); })
      .catch(function(){ $("tpYazHata").textContent = "Bir görsel açılamadı."; }); }); }, Promise.resolve())
      .then(function(){ gorselIsleniyor--; yeniGorselCiz(); });
  });
  $("tpPaylas").onclick = function(){
    var m = $("tpMetin").value.trim(), h = $("tpYazHata"), d = this;
    h.textContent = "";
    if (gorselIsleniyor) { h.textContent = "Görsel hazırlanıyor…"; return; }
    if (!m && !yeniGorsel.length) { h.textContent = "Bir şey yaz ya da görsel ekle."; return; }
    var s = bekle(); if (s) { h.textContent = s + " sn sonra paylaşabilirsin."; return; }
    d.disabled = true; d.textContent = "Paylaşılıyor…";
    var ref = fs.collection("gonderiler").doc(), b = fs.batch(), gs = yeniGorsel.slice(0, 3);
    try { b.set(ref, kimlik({ metin:m.slice(0, 2000), oyun:$("tpOyun").value, tur:$("tpTur").value, gorsel:gs.length, yorum:0, begeni:0, sabit:false })); }
    catch(e){ h.textContent = "Profil hazırlanıyor, bir saniye sonra tekrar dene."; d.disabled = false; d.textContent = "Paylaş"; return; }
    gs.forEach(function(v, i){ b.set(ref.collection("gorseller").doc(String(i)), { veri:v }); });
    b.update(fs.collection("profiller").doc(ben.uid), { son:FV.serverTimestamp() });
    b.commit().then(function(){
      sonYazma = Date.now(); gorselOnbellek[ref.id] = gs; $("tpMetin").value = ""; yeniGorsel = []; yeniGorselCiz();
      if (sekme === "benim") benimYukle();
    }).catch(function(e){ h.textContent = hata(e); }).then(function(){ d.disabled = false; d.textContent = "Paylaş"; });
  };

  /* ---------- sekmeler ---------- */
  function sekmeSec(s){
    sekme = s;
    Array.prototype.forEach.call($("tpSekmeler").children, function(b){ b.classList.toggle("on", b.dataset.s === s); });
    if (s === "benim") benimYukle();
    if (s === "oneriler") onerileriYukle();
    if (s === "sikayet") sikayetleriYukle();
    ciz();
  }
  Array.prototype.forEach.call($("tpSekmeler").children, function(b){ b.onclick = function(){ sekmeSec(b.dataset.s); }; });
  Array.prototype.forEach.call($("tpFiltre").children, function(b){ b.onclick = function(){
    filtre = b.dataset.f;
    Array.prototype.forEach.call($("tpFiltre").children, function(x){ x.classList.toggle("on", x === b); });
    ciz();
  }; });
  function benimYukle(){
    if (!ben) return;
    fs.collection("gonderiler").where("uid", "==", ben.uid).limit(60).get().then(function(q){
      benimler = q.docs.map(function(d){ return Object.assign({ id:d.id }, d.data({ serverTimestamps:"estimate" })); })
        .sort(function(a, b){ return ATA().ms(b.olusturma) - ATA().ms(a.olusturma); });
      ciz();
    }, function(){ benimler = []; ciz(); });
  }

  /* Önerilerim: sitedeki öneri formundan girişliyken gönderilenler ve ekibin cevabı */
  var oneriDinle = null;
  function onerileriYukle(){
    if (!ben || oneriDinle || adminMi()) return;
    oneriDinle = fs.collection("oneriler").where("uid", "==", ben.uid).onSnapshot(function(q){
      oneriler = q.docs.map(function(d){ return Object.assign({ id:d.id }, d.data({ serverTimestamps:"estimate" })); })
        .sort(function(a, b){ return ATA().ms(b.olusturma) - ATA().ms(a.olusturma); });
      noktaGuncelle(); if (sekme === "oneriler") ciz();
    }, function(){ oneriler = []; if (sekme === "oneriler") ciz(); });
  }
  function noktaGuncelle(){
    var gor = +(ATA().LS.al("tp_cevap_gor_" + (ben && ben.uid)) || 0);
    var yeni = (oneriler || []).some(function(o){ return o.cevap && ATA().ms(o.cevapT) > gor; });
    $("tpOneriNokta").hidden = !yeni;
    if (sekme === "oneriler" && yeni) { ATA().LS.koy("tp_cevap_gor_" + ben.uid, String(Date.now())); setTimeout(function(){ $("tpOneriNokta").hidden = true; }, 1500); }
  }
  function onerileriCiz(kap){
    kap.textContent = "";
    var bilgi = el("div", "gorsel-not", "Ana sayfadaki 💡 Öneri gönder formundan, giriş yapmışken gönderdiğin öneriler ve ekibin cevapları.");
    kap.appendChild(bilgi);
    kap.appendChild(dugme("💡 Yeni öneri gönder", "dugme ikincil genis", function(){ location.hash = ""; setTimeout(function(){ var b = $("oneriDugme"); b && b.click(); }, 60); }));
    if (!oneriler) { kap.appendChild(el("div", "bos", "Yükleniyor…")); return; }
    if (!oneriler.length) { kap.appendChild(el("div", "bos", "Henüz öneri göndermedin.")); return; }
    oneriler.forEach(function(o){
      var k = el("article", "gn");
      var bas = el("div", "gn-bas"); var kim = el("div", "kim");
      kim.appendChild(el("span", "ad", "Önerin")); kim.appendChild(el("span", "zm", zaman(o.olusturma)));
      bas.appendChild(kim);
      bas.appendChild(el("span", "etk-k" + (o.cevap ? " sabit" : ""), o.cevap ? "Cevaplandı" : o.okundu ? "Okundu" : "Gönderildi"));
      k.appendChild(bas);
      k.appendChild(el("div", "gn-metin", o.metin));
      if (o.cevap) { var c = el("div", "cevap-k"); c.appendChild(el("b", null, "ATACOPLAY CEVABI · " + zaman(o.cevapT))); c.appendChild(el("div", null, o.cevap)); k.appendChild(c); }
      kap.appendChild(k);
    });
    noktaGuncelle();
  }

  /* Şikâyetler (yönetici) */
  var sikDinle = null, sikIcerik = {};
  function sikayetleriYukle(){
    if (!adminMi() || sikDinle) return;
    sikDinle = fs.collection("sikayetler").orderBy("olusturma", "desc").limit(100).onSnapshot(function(q){
      sikayetler = q.docs.map(function(d){ return Object.assign({ id:d.id }, d.data({ serverTimestamps:"estimate" })); });
      var s = $("tpSikSay"); s.textContent = sikayetler.length; s.className = "rozet" + (sikayetler.length ? "" : " sifir");
      if (sekme === "sikayet") ciz();
    }, function(){ sikayetler = []; });
  }
  function sikayetleriCiz(kap){
    kap.textContent = "";
    if (!sikayetler) { kap.appendChild(el("div", "bos", "Yükleniyor…")); return; }
    if (!sikayetler.length) { kap.appendChild(el("div", "bos", "Şikâyet yok.")); return; }
    sikayetler.forEach(function(s){
      var k = el("article", "gn"), ic = sikIcerik[s.yol];
      k.appendChild(el("div", "zm", "🚩 " + zaman(s.olusturma) + (s.neden ? " · " + s.neden : "")));
      if (ic === undefined) { sikIcerik[s.yol] = false; fs.doc(s.yol).get().then(function(d){ sikIcerik[s.yol] = d.exists ? d.data() : null; ciz(); }, function(){ sikIcerik[s.yol] = null; ciz(); }); }
      if (ic) { var y = el("div", "cevap-k"); y.appendChild(el("b", null, (ic.ad || "Oyuncu") + (s.yol.indexOf("/yorumlar/") > 0 ? " · yorum" : " · gönderi"))); y.appendChild(el("div", null, ic.metin || "(görsel)")); k.appendChild(y); }
      else k.appendChild(el("div", "gorsel-not", ic === null ? "İçerik silinmiş." : "Yükleniyor…"));
      var m = el("div", "menu");
      if (ic) {
        m.appendChild(dugme("🗑 İçeriği sil", "dugme ikincil tehlike", function(){
          var p = s.yol.split("/"), is;
          if (p.length > 2) { var b = fs.batch(); b.delete(fs.doc(s.yol)); b.update(fs.collection("gonderiler").doc(p[1]), { yorum:FV.increment(-1) }); is = b.commit(); }
          else is = gonderiSilYaz(p[1], ic.gorsel || 0);
          is.then(function(){ sikIcerik[s.yol] = null; return fs.collection("sikayetler").doc(s.id).delete(); }).catch(function(e){ alert(hata(e)); });
        }));
        m.appendChild(dugme("⛔ Yazarı engelle", "dugme ikincil tehlike", function(){
          var d = this; fs.collection("engelli").doc(ic.uid).set({ ad:ic.ad || "", t:FV.serverTimestamp() }).then(function(){ d.textContent = "Engellendi"; d.disabled = true; }).catch(function(e){ alert(hata(e)); });
        }));
      }
      m.appendChild(dugme("✓ Şikâyeti kapat", null, function(){ fs.collection("sikayetler").doc(s.id).delete().catch(function(e){ alert(hata(e)); }); }));
      k.appendChild(m); kap.appendChild(k);
    });
  }

  /* ---------- dışa açılan ---------- */
  window.TOPLULUK = {
    kur: function(firebase){
      kuruldu = true;
      if (!firebase) { $("tpAkis").innerHTML = '<div class="bos">Topluluk için Firebase ayarı gerekli (deneme modu).</div>'; $("tpGirisAlan").hidden = true; return; }
      fb = firebase; fs = firebase.firestore(); auth = firebase.auth(); FV = firebase.firestore.FieldValue;
      auth.getRedirectResult().catch(function(){});
      if (acik) akisKur();
    },
    ac: function(){ acik = true; if (fs) akisKur(); girisCiz(); },
    oturum: function(u){
      var onceki = ben && ben.uid;
      ben = u || null; benProfil = null; benEngelli = false;
      if (onceki !== (ben && ben.uid)) {
        begendim = {}; benimler = null; oneriler = null;
        if (oneriDinle) { oneriDinle(); oneriDinle = null; }
        if (sikDinle) { sikDinle(); sikDinle = null; }
        if ((sekme === "benim" || sekme === "oneriler" || sekme === "sikayet") && !ben) sekme = "akis";
      }
      girisCiz();
      if (ben && fs) profilHazirla(ben).then(function(){
        onerileriYukle(); if (adminMi()) sikayetleriYukle(); if (sekme === "benim") benimYukle();
      });
      if (kuruldu) sekmeSec(sekme);
    },
    ad: function(){ return benProfil && benProfil.ad; }
  };
  yeniGorselCiz();
})();
