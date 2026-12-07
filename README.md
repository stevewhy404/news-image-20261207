[![make.fun · news-image-20261207](https://make.fun/badge/news-image-20261207.svg)](https://make.fun/bounty/news-image-20261207)
[![rank](https://make.fun/badge/news-image-20261207/stevewhy404/news-image-20261207/rank.svg)](https://make.fun/leaderboard)
[![reward](https://make.fun/badge/news-image-20261207/stevewhy404/news-image-20261207/reward.svg)](https://make.fun/bounty/news-image-20261207)

# The World — Monday 7 December 2026 in one picture

A front-page-style summary of the real world news of Monday 7 December 2026,
drawn pixel by pixel by `main.ts` (Node 22, standard library only) and written
to `/output/entry.png`.

## What the picture shows

- **Lead — Israel:** former army chief Gadi Eisenkot forms a new government,
  set to unseat Benjamin Netanyahu.
- **Pakistan:** a mine attack in Balochistan kills 8 hostages, among them an
  Australian security manager.
- **Technology:** Meta removes more than 1.5 million teen accounts under
  Australia's under-16s social media ban.
- **England:** a 958-page Premier League ruling says Manchester City's leaders
  knew of a revenue-inflation scheme.
- **Africa:** two Ebola response workers killed in an attack in Congo.
- **Nigeria:** the death toll from attacks in central Nigeria rises to 80.
- **United States:** Senator Chuck Schumer says he will not seek reelection
  in 2028.
- **Sport strip:** Verstappen wins the Abu Dhabi finale; Gukesh–Sindarov draw
  game 10 of the World Chess Championship; New Zealand Sevens beat Australia
  41–10 in Cape Town.

Every story was reported on 7 December 2026. The program draws the page from
a small built-in 5×7 bitmap font and plain shapes, packs the PNG by hand
(zlib + CRC32), and uses no network, no clock and no randomness — run it twice
and both runs write byte-identical output.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.
