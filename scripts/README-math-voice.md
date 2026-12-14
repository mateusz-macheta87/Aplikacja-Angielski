# Polish narration for the multiplication branch

The clips in `public/assets/audio/math_pl_*.mp3` were generated with ElevenLabs
(model `eleven_v4`, voice "Nikola", id `ykDBnRZutaXI5uM62p9r`) and stored as one
audio sprite. `src/data/mathPlAudioSprite.ts` maps each phrase key to its start/end.

To regenerate (run inside `scripts/math-voice/`):

1. `npx tsx batches.ts` writes `batches.json`: 10 prompts of about 500 characters
   (27 phrases each, separated by `…`), about 5 200 characters in total.
2. Generate each prompt in ElevenLabs and save it as `b0.mp3` … `b9.mp3`.
3. The last batch (praise and greetings) has pauses inside phrases, so it is cut
   by the word timestamps ElevenLabs returns: put them in `extras_words.json`.
4. `python3 build.py` cuts the batches on silence (it stops if a batch does not
   split into the expected number of phrases), joins the clips with 120 ms gaps,
   normalises loudness and writes `math_pl.mp3` and `sprite.json`.
5. Copy `math_pl.mp3` to `public/assets/audio/math_pl_<hash>.mp3` and update
   `src/data/mathPlAudioSprite.ts` from `sprite.json`.

Needs `ffmpeg`. If a clip is missing the app falls back to the device's Polish
speech synthesis.

## Liczby do liczenia koralików (`n:N`) i „Kliknij Graj dalej!”

Interaktywna tablica kropek odczytuje sumę policzonych rzędów (np. „dwanaście”).
Nagrano tylko sumy, które mogą wystąpić (31 liczb od 1 do 50), słownie: cyfry
z kropką model czytał jako liczebniki porządkowe („pierwszy”). Punkty cięcia
(`extra_cuts.json`) wyznaczono w ciszy między słowami,
a poprawność potwierdzono transkrypcją (ElevenLabs Scribe). Źródła: `b11.mp3`
(liczby) i `b10.mp3` (końcówka „Kliknij Graj dalej!”).
