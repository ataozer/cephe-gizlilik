# CEPHE Kapalı Beta sitesi – telefondan kurulum

Site `beta-site/` klasöründe. Firebase ayarı girilmezse "deneme modu"nda açılır (kayıtlar yalnızca o tarayıcıda kalır; yönetici şifresi `demo`).

## 1. Firebase (ücretsiz Spark planı)
1. console.firebase.google.com → Proje ekle → ad: `cephe-beta` (Analytics kapalı olabilir).
2. Build → Firestore Database → Veritabanı oluştur → konum `eur3` → üretim modu.
3. Firestore → Kurallar sekmesi → `beta-site/firestore.rules` içeriğini yapıştır → Yayınla.
4. Build → Authentication → Başlayın → E-posta/Şifre'yi etkinleştir.
5. Authentication → Kullanıcılar → Kullanıcı ekle → `ata.coplay@gmail.com` + güçlü bir şifre.
   (Başka adres kullanırsan hem `ayar.js` ADMIN_EPOSTA hem `firestore.rules` içindeki adresi değiştir.)
6. Proje ayarları (dişli) → Uygulamalarınız → Web (`</>`) → kaydet → çıkan `firebaseConfig` içinden
   `apiKey, authDomain, projectId, appId` değerlerini `beta-site/ayar.js` içine yaz. Bu değerler gizli değildir; güvenliği kurallar sağlar.
7. Authentication → Ayarlar → Yetkili alan adları → `ataozer.github.io` ekle.

## 2. Yayın
- Site bu depoda `beta/` klasöründe; GitHub Pages zaten bu depodan yayın yapıyor.
- Adres: `https://ataozer.github.io/cephe-gizlilik/beta/` · Yönetici (SANCAK): `https://ataozer.github.io/cephe-gizlilik/beta/#admin` · CEPHE arşivi: `.../beta/#admin-cephe`
- Giriş ekranı AtaCoplay oyun seçimi: CEPHE ve SANCAK kartları Google Play sayfasını açar, CLUB LEGACY 27 kartı kapalı beta kaydına götürür. Önceden SANCAK'a kaydolanlar durum ekranını görmeye devam eder.
- SANCAK kaydının kimliği SHA-256("sancak:" + e-posta), eski CEPHE kayıtlarınınki SHA-256(e-posta); panel listeleri buna göre ayırır, Firestore kuralı değişmedi. SANCAK test bağlantısı panelden girilir (`ayar/genel.sancakLink`), elle girilen liste `yonetim/elle_sancak`.
- CLUB LEGACY 27 kaydının kimliği SHA-256("club:" + e-posta). Doğrudan kayıt: `.../beta/#club` · Yönetici: `.../beta/#admin-club` · Bağlantı `ayar/genel.clubLink` (boşsa sayfadaki varsayılan), elle girilen liste `yonetim/elle_club`. Kural değişikliği gerekmez.

## Kullanım
- Yönetici panelinde **Yeni e-postalar** → "Seçilenleri kopyala" → Play Console > Test > Kapalı test > Test kullanıcıları listesine yapıştır.
- Sonra **Kayıtlar tamamlandı** → oyuncuların ekranı anında yeşile döner ve Google Play bağlantısı görünür.
- Bağlantı panelin altından değiştirilebilir (varsayılan: `https://play.google.com/apps/testing/co.ata.cephe`).

## Öneri görselleri ve geçersiz e-posta
- Oyuncu öneriye en çok 3 görsel ekleyebilir. Görseller telefonda küçültülüp (≤1600 px JPEG) Firestore'a, önerinin altındaki `gorseller` bölümüne yazılır. Firebase Storage gerekmez, Spark planında çalışır.
- Bu özellik için `firestore.rules` güncellendi: Firebase Console → Firestore → Kurallar sekmesine yeni içeriği yapıştırıp **Yayınla**. Kurallar güncellenmezse görselsiz öneriler çalışmaya devam eder, görselli öneriler gönderilemez.
- Yönetici panelinde **Yeni e-postalar** listesinden adres seçip "Seçilenleri geçersiz işaretle" (iki kez dokun) → oyuncu sarı "Geçersiz e-posta adresi" uyarısı ve "Doğru adresle tekrar kayıt ol" düğmesi görür. **Geçersiz** sekmesinden "Beklemeye al" ile geri alınır.

## Topluluk (Google ile giriş, gönderi, yorum, beğeni, görsel)
Sayfa: `#topluluk` (ana sayfada 💬 TOPLULUK kartı). Kod `topluluk.js`, kurallar `firestore.rules` içinde "TOPLULUK" bölümü.
Açmak için Firebase Console'da (telefondan da yapılır) üç adım:
1. Authentication → Sign-in method → **Google** → Etkinleştir → destek e-postası seç → Kaydet.
2. Authentication → Settings → **Authorized domains** → `ataozer.github.io` ekli değilse ekle.
3. Firestore → Kurallar → `beta/firestore.rules` içeriğinin tamamını yapıştır → **Yayınla**.

- Veriler: `profiller/{uid}` (ad, Google fotoğrafı), `gonderiler/{id}` (+ `yorumlar`, `begeniler`, `gorseller` en çok 3 base64 JPEG), `sikayetler`, `engelli/{uid}`.
- Herkes okur; yazmak için Google girişi gerekir. Aynı oyuncu 15 sn'de bir gönderi/yorum yazabilir (kural `profil.son`). Yönetici sınırsız.
- Yönetici (`#admin` şifreyle giriş yapmış hesap) toplulukta "AtaCoplay · EKİP" rozetiyle yazar; her gönderide ⋯ → Sabitle, Sil, Yazarı engelle; 🚩 Şikâyetler sekmesi.
- Öneri formu: oyuncu toplulukta giriş yaptıysa öneri `uid` ile gider; yönetici panelinde Öneriler → "↩️ Cevap yaz" ile verilen cevap oyuncuya Topluluk → 💡 Önerilerim'de görünür (yeni cevapta kırmızı nokta). E-posta bırakılmışsa "📧 E-postayla gönder" de var.
- Yönetici Gmail adresiyle (`ata.coplay@gmail.com`) toplulukta **Google ile giriş yapma**; yönetici her zaman `#admin` şifre girişini kullansın (Google girişi şifre yöntemini hesaptan kaldırabilir).
- Instagram/Facebook içi tarayıcıda Google girişi çalışmaz; sayfa "Chrome'da aç" düğmesi gösterir.
