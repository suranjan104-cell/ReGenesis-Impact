# The ReGenesis library

Everything Ask ReGenesis is allowed to know. The assistant searches this
library in the reader's browser and answers only from what it finds, with a
numbered source for each statement. If the library has nothing, the assistant
says so. Nothing here trains a model: to make an answer better, make an entry
better.

## Layout

```
knowledge/
  entries/*.json      the rules and methods, one file per topic (edit these)
  build.mjs           checks every entry and compiles kb.json
  build-library.mjs   compiles library.json from all our sourced content
  kb.json             built, do not edit
  library.json        built, do not edit: this is what the assistant searches
```

`library.json` holds five collections:

| Collection | Comes from |
|---|---|
| rules | `entries/*.json`, standards, markets |
| factors | `factors.json` |
| companies | what 30 ASX companies disclosed in their first reports |
| research | the published briefings in `seo/research/` (drafts are left out) |
| terms | the glossary in the methodology briefing |

## An entry

```json
{
  "id": "ghg-014",                    // unique, prefixed by topic
  "tool": "ghg",                      // issb | ghg | climate | credits | assurance | dd | advisor | esrs | standards
  "title": "How to work out a carbon footprint, step by step",
  "market": "global",                 // eu | sg | au | global
  "tags": ["carbon footprint", "first inventory"],
  "facts": ["Two to five short statements, each one checkable."],
  "source": "https://ghgprotocol.org/corporate-standard",
  "confidence": "high",               // high = read at the primary source; medium = secondary; low = not established
  "reviewed": "2027-01"               // when a person last checked it
}
```

## Rules for adding one

1. Every fact must be traceable to a public source that someone has read. No
   invented case studies.
2. Write each fact so it makes sense alone. The assistant quotes single lines,
   and a line such as "it also applies to them" is useless by itself.
3. Put the words a beginner would type in `tags`: "small companies", "who has
   to report", "carbon footprint". The tag "who has to report" is special: the
   search uses it to answer every way of asking that question.
4. Figures that change (prices, factors, thresholds) carry the date they were
   true, and every amount says what it measures: "assets of A$5bn", not "A$5bn".
5. Rebuild and test before committing:

```
node knowledge/build.mjs && node knowledge/build-library.mjs && node seo/build-guides.mjs
node test/ask.mjs
```

`test/ask.mjs` puts 130 questions to the search. 65 of them are held out:
the search was not tuned on them, so the score on those is the honest one. It
fails if fewer than 47 of 50 find the right source, or fewer than 13 of 15 that
we cannot answer are declined. Add questions to `test/ask-questions.json` when
readers ask something new.

## How an answer is made

1. `scripts/ask.js` searches the library in the browser. Nothing is sent.
2. The passages are shown, word for word.
3. If the reader has turned on written answers, the question and the passage
   ids go to `/api/ask` in `worker.js`. It looks the passages up again, so a
   caller cannot pass off their own text as a source, and asks an open-weight
   model on Cloudflare Workers AI.
4. The browser checks every figure, date and paragraph number in the answer
   against the passages, and marks any it cannot find.
   In a draft it also marks sentences about the organisation that the reader did
   not supply, and Scope 3 categories given the wrong name. It only catches the
   obvious ones, so the page never says a draft is clean.
5. If the model is down or the daily allowance is used up, step 2 stands.

## How it grows

- With the reader's consent, questions are logged (`queries`) along with
  whether the library covered them and whether the answer was marked useful
  (`events`: `ask`, `ai_feedback`). Questions we could not cover are the list of
  what to write next.
- `kb-validate.yml` rebuilds the library on every push and fails if a built
  file is out of date or a check on the assistant fails.
