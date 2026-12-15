# Changelog

## 1.1.0

- Asistan il adının yanında bilinen yerleri de tanıyor: semtler (Taksim, Kadıköy, Kızılay…), sahiller (Ölüdeniz, Kaş, Bodrum…), kayak merkezleri (Uludağ, Palandöken, Erciyes…), yaylalar, dağlar ve turistik yerler (Kapadokya, Pamukkale, Efes…); toplam 90 yer, her biri bir ile bağlı (`src/shared/places.ts`)
- Cevapta yerin hangi ilde olduğu ve il merkezi verisinin kullanıldığı yazıyor; kayak merkezi, yayla ve dağlarda rakım farkına göre DSÖ notu (her 1000 m'de ~%10–12), kayak merkezlerinde kar, sahillerde kum/deniz yansıması. Bu not kodla yazılır, LLM'e verilmez ve doğrulamadan sonra eklenir
- Günlük kelimeyle karışan adlar (Kemer, Kaş, Bebek, Çeşme, Side…) yalnızca büyük harfle yazılınca yer sayılır
- Sürüm artışı: Grafana eklentiyi `?_cache=<sürüm>` ile yüklediği için tarayıcı eski kodu göstermesin diye

## 1.0.0 (Unreleased)

Initial release.
