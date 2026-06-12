# 🎯 Potwory Atakują!

Kolorowa, kreskówkowa **strzelanka arenowa** napisana w czystym HTML5 + Canvas.
Wybierasz bohatera i odpierasz kolejne fale wesołych potworów. Działa na telefonie
(sterowanie dotykowe) i na komputerze (klawiatura + mysz).

👉 **Zagraj online (GitHub Pages):** `https://onlinekot.github.io/piwoszek337/`

## ✨ Funkcje

- **3 bohaterów** do wyboru — różnią się szybkością, życiem i szybkostrzelnością.
- **5 rodzajów potworów** (Glutek, Sprinter, Kolczak, Grubas) + **boss** co 5 fal.
- **Sterowanie dotykowe dual-stick** — lewy joystick rusza, prawy celuje i strzela.
- Klawiatura **WASD/strzałki** + **mysz** na komputerze.
- System fal, punkty, paski życia, cząsteczki, drżenie ekranu i świecące pociski.
- Znajdźki: **serduszka** ❤️ (życie) i **gwiazdki** ⭐ (punkty).
- Zapis najlepszego wyniku w `localStorage`.
- Zero zależności, zero buildu — czysty HTML/CSS/JS.

## 🎮 Sterowanie

| Akcja | Dotyk | Komputer |
|-------|-------|----------|
| Ruch | Lewy joystick | `WASD` / strzałki |
| Celowanie i strzał | Prawy joystick | mysz + klik / `spacja` |
| Pauza | przycisk ⏸ | `Esc` |

## 🚀 Uruchomienie lokalnie

Wystarczy otworzyć `index.html` w przeglądarce. Możesz też wystartować
prosty serwer:

```bash
python3 -m http.server 8000
# otwórz http://localhost:8000
```

## 🌐 Publikacja na GitHub Pages

1. Wejdź w **Settings → Pages**.
2. W sekcji *Build and deployment* wybierz **Deploy from a branch**.
3. Branch: wybierz gałąź z tym kodem, folder `/ (root)`, zapisz.
4. Po chwili gra będzie dostępna pod adresem podanym wyżej.

## 📁 Struktura

```
index.html   – struktura ekranów i HUD
style.css    – wygląd UI, joysticki, panele
game.js      – cała logika gry i grafika Canvas
```

Miłej zabawy! 🕹️
