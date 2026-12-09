# Isolated market-hours dashboard

Route: `/market-hours/` (also request `/market-hours`). Static HTML, CSS and native ES modules; no service, API, database or extra package. The build writes this utility separately from commercial PAGES. It has noindex,nofollow, is omitted from sitemap/navigation, and uses no commercial scripts or styles.

## Timezones and interaction

Browser `Intl.DateTimeFormat().resolvedOptions().timeZone` is the automatic default. A manual selection is saved under `chambre17.market-hours.timezone`; “Use my local timezone” deletes that override. Invalid saved zones fall back to browser detection, then UTC. Storage errors leave the app usable without persistence. Search filters a native select, including an IANA fallback list for browsers without `Intl.supportedValuesOf`.

Market wall-clock schedules use Australia/Sydney, Asia/Tokyo, Europe/London, America/New_York and America/Chicago. They become UTC instants before display conversion. Timeline bounds are the selected timezone’s actual local day, including 23-, 25- and half-hour transition days. Repeated axis hours are labeled a/b. Theme is stored separately. No permission request, geolocation lookup or external request is made by dashboard code.

Live clock uses device time. Exploration pauses the cursor, statuses and countdowns; the clock continues live. Return to live restores today and the current instant. Pointer dragging and keyboard slider input use the same instant-based calculations.

## Sources reviewed 9 December 2026

- NYSE Arca regulatory memo RM-26-08 (10 November 2026): https://www.nyse.com/publicdocs/nyse/markets/nyse-arca/rule-interpretations/2026/Extended_Hours_Trading_%28Arca_Equities%29_%2811.10.2026%29.pdf
- NYSE November 2026 extended-hours FAQ: https://www.nyse.com/publicdocs/nyse/NYSE_Extended_Hours_Trading_FAQ.pdf
- NYSE holiday and early-close table, 2026–2028: https://www.nyse.com/trade/hours-calendars
- GC (100 oz) contract specification: https://www.cmegroup.com/markets/metals/precious/gold/specs
- CME interactive Globex holiday calendar (Metals row), Christmas 2026 and New Year 2027: https://www.cmegroup.com/trading-hours
- OTC FX conventional activity windows, not exchange opening hours: https://www.babypips.com/tools/forex-market-hours
- Official EBS venue hours demonstrate why OTC venue hours must not be conflated with reference city sessions: https://www.cmegroup.com/trading-hours#EBS

Arca schedule applies from the 7 December 2026 trade date: previous calendar evening 21:00 through 04:00 ET; early 04:00–09:30; core 09:30–16:00; late 16:00–20:00. Published early closes use 13:00 core and 17:00 late closes. A holiday trade date suppresses its preceding overnight session. This is not a broker-agnostic 24/5 promise or the NYSE floor/Nasdaq schedule.

GC regular sessions run previous evening 17:00 through trade-day 16:00 America/Chicago, Monday–Friday. Christmas Eve 2026 closes 12:45 CT. No Christmas 2026 or New Year 2027 trade-date session; reopen on the following Sunday at 17:00 CT. December 31, 2026 has the normal 16:00 CT close.

## Calendar limitations and maintenance

NYSE calendar coverage: trade dates 7 December 2026–31 December 2028. GC coverage: regular schedule through 2027 plus the reviewed Christmas 2026/New Year 2027 overrides. Other 2027 CME holiday windows (from preceding 17:00 CT through the holiday 17:00 CT, plus Thanksgiving Friday; Friday holiday windows extend through Sunday 17:00 CT) are explicitly UNKNOWN, with amber bands and no countdown crossing an unknown interval. Outside calendar coverage is also UNKNOWN. Never replace unknown with ordinary weekday hours merely to make the screen look complete.

CME says final holiday hours are normally available approximately two weeks ahead. Review the GC-specific Globex trading schedule before replacing an unknown window. Do not substitute settlement/TAS, ClearPort, spot XAU/USD, CFD or 1-ounce gold schedules. After editing the schedule engine, bump the engine import query version in dashboard.js so the CDN cannot retain an old calendar. Entry HTML asset links are content-versioned by the builder. Future schedule updates require a new deployment; no runtime API refresh occurs. Exchange halts, broker restrictions and individual instrument eligibility are not a live input.

FX bars are conventional local weekday activity windows. Weekends are excluded. Local bank holidays may reduce participation without closing global OTC FX, so these rows do not assert bank-holiday dealing availability. The page labels them explicitly and provides a visible notice. No volume data is estimated.

## Validation

Run `python3 scripts/build_site.py`, `python3 scripts/check_site.py`, `node scripts/check_market_hours.mjs`, `node scripts/check_hero.mjs`, plus existing language/pricing/contact checks. Preview with `PREVIEW_PORT=8774 node scripts/preview.mjs`. Check desktop, tablet and iPhone-sized viewports, selection persistence across reloads, local reset, theme, pointer/keyboard exploration, date navigation, DST axis and live return. Browser checks do not substitute for testing on a physical iPhone.

Commercial generated HTML, sitemap, robots, branding, hero assets, pricing, tracking and contact sources should have no diff. Stage only dashboard files and the two build/check integrations. Preserve private/unrelated files.

## Essential daily view

The visible dashboard contains the live clock, one timezone selector and six flag rows: Sydney, Tokyo, London, New York, US stocks and Gold. US overnight/pre/core/late segments share one row, preserving each source interval and color; its status names the active phase and counts down to that phase boundary. Daily maintenance is represented by gaps rather than separate rows. Unknown windows remain explicit and block predictions.

The date picker, filters, duplicate headings, row-local clocks, explanatory legend and separate maintenance rows have been removed. Source and coverage details remain collapsed below the chart. Search, local timezone reset and theme controls are behind the gear button. Today’s timeline still supports pointer/keyboard exploration, with “Back to now” shown only while exploring. Phone rows align labels and bars side by side to keep all six markets in a short view without horizontal scrolling.
