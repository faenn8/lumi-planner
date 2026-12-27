/* Pure date and text logic. No screen, no storage, so it can be tested with `npm test`. */
(function (root) {
  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const dt = s => {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d);
  };
  const add = (s, n) => {
    const d = dt(s);
    d.setDate(d.getDate() + n);
    return iso(d);
  };
  const diff = (a, b) => Math.round((dt(b) - dt(a)) / 864e5);
  const lastDay = (y, m) => new Date(y, m + 1, 0).getDate();
  const weekday = s => (dt(s).getDay() + 6) % 7; // 0 = Monday
  const monday = s => add(s, -weekday(s));

  /* Does a dated thing fall on this day? rep: '' never, d daily, w weekly, b every two weeks, m monthly, y yearly.
   wd: the weekdays of a weekly one (0 = Monday), ex: days taken out one by one, dom: the 31st, remembered through short months. */
  function occurs(e, day) {
    if (!e.day || day < e.day || e.ex?.includes(day)) return false;
    if (e.wd?.length && (e.rep === 'w' || e.rep === 'b'))
      return e.wd.includes(weekday(day)) && (e.rep === 'w' || diff(monday(e.day), monday(day)) % 14 === 0);
    if (day === e.day || e.rep === 'd') return true;
    if (!e.rep) return false;
    if (e.rep === 'w' || e.rep === 'b') return diff(e.day, day) % (e.rep === 'b' ? 14 : 7) === 0;
    const a = dt(e.day),
      b = dt(day);
    return (
      (e.rep === 'm' || a.getMonth() === b.getMonth()) &&
      b.getDate() === Math.min(e.dom || a.getDate(), lastDay(b.getFullYear(), b.getMonth()))
    );
  }

  /* Next date of a bill. dom remembers "the 31st" through short months. */
  function nextDue(b) {
    if (b.rep === 'd') return add(b.day, 1);
    if (b.rep === 'w' || b.rep === 'b') return add(b.day, b.rep === 'b' ? 14 : 7);
    const d = dt(b.day),
      t = new Date(d.getFullYear(), d.getMonth() + (b.rep === 'y' ? 12 : 1), 1);
    t.setDate(Math.min(b.dom || d.getDate(), lastDay(t.getFullYear(), t.getMonth())));
    return iso(t);
  }

  const WD = [
    ['mon', 'montag', 'monday', 'hétfő', 'hétfőn'],
    ['tue', 'dienstag', 'tues', 'tuesday', 'kedd', 'kedden'],
    ['wed', 'sze', 'szer', 'mittwoch', 'wednesday', 'szerda', 'szerdán'],
    ['thu', 'csüt', 'donnerstag', 'thur', 'thurs', 'thursday', 'csütörtök', 'csütörtökön'],
    ['fri', 'pén', 'pént', 'freitag', 'friday', 'péntek', 'pénteken'],
    ['sat', 'szo', 'szomb', 'samstag', 'saturday', 'szombat', 'szombaton'],
    ['sun', 'sonntag', 'sunday', 'vasárnap'],
  ];
  const MO = [
    ['jan', 'januar', 'january', 'január'],
    ['feb', 'februar', 'february', 'február', 'febr'],
    ['mar', 'märz', 'march', 'március', 'márc'],
    ['apr', 'april', 'április', 'ápr'],
    ['may', 'mai', 'május', 'máj'],
    ['jun', 'juni', 'june', 'június', 'jún'],
    ['jul', 'juli', 'july', 'július', 'júl'],
    ['aug', 'august', 'augusztus'],
    ['sep', 'sept', 'september', 'szeptember', 'szept'],
    ['oct', 'oktober', 'october', 'október', 'okt'],
    ['nov', 'november'],
    ['dec', 'dezember', 'december'],
  ];
  const alt = a =>
    a
      .flat()
      .sort((x, y) => y.length - x.length)
      .join('|');
  const B = '(?<![\\p{L}\\d])',
    Z = '(?![\\p{L}\\d])';
  const idx = (T, w) => T.findIndex(l => l.includes(w.toLowerCase()));

  /* "3 perc múlva", "másfél óra múlva", "in 20 minutes", "in einer halben Stunde", "két nap múlva": counted from now. */
  const NUM = {
    egy: 1,
    két: 2,
    kettő: 2,
    három: 3,
    négy: 4,
    öt: 5,
    hat: 6,
    hét: 7,
    nyolc: 8,
    kilenc: 9,
    tíz: 10,
    tizenöt: 15,
    húsz: 20,
    harminc: 30,
    negyven: 40,
    ötven: 50,
    fél: 0.5,
    másfél: 1.5,
    negyed: 0.25,
    háromnegyed: 0.75,
    a: 1,
    an: 1,
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    fifteen: 15,
    twenty: 20,
    thirty: 30,
    'half an': 0.5,
    'half a': 0.5,
    ein: 1,
    eine: 1,
    einer: 1,
    einem: 1,
    zwei: 2,
    drei: 3,
    vier: 4,
    fünf: 5,
    sechs: 6,
    sieben: 7,
    acht: 8,
    neun: 9,
    zehn: 10,
    zwanzig: 20,
    dreißig: 30,
    'einer halben': 0.5,
    'einer viertel': 0.25,
    anderthalb: 1.5,
  };
  const UNIT = {
    perc: 1,
    percen: 1,
    p: 1,
    minutes: 1,
    minute: 1,
    mins: 1,
    min: 1,
    minuten: 1,
    óra: 60,
    ora: 60,
    hours: 60,
    hour: 60,
    hrs: 60,
    hr: 60,
    h: 60,
    stunden: 60,
    stunde: 60,
    nap: 1440,
    days: 1440,
    day: 1440,
    tagen: 1440,
    tag: 1440,
    hét: 10080,
    het: 10080,
    weeks: 10080,
    week: 10080,
    wochen: 10080,
    woche: 10080,
  };
  const COUNT = '(\\d+(?:[.,]\\d+)?|' + alt(Object.keys(NUM)) + ')',
    count = x => NUM[x.toLowerCase()] ?? parseFloat(x.replace(',', '.')),
    AMT = COUNT + ' ?(' + alt(Object.keys(UNIT)) + ')',
    TWO = AMT + '(?:,? (?:(?:és|and|und) )?' + AMT + ')?';
  const REL = [new RegExp(B + TWO + ' (?:múlva|mulva)' + Z, 'iu'), new RegExp(B + 'in ' + TWO + Z, 'iu')];
  // "két és fél óra múlva", "10-15 perc múlva": only minutes and hours, a day is not picked for anyone
  const SOON = '(?= ?(?:' + alt(Object.keys(UNIT).filter(x => UNIT[x] < 1440)) + ') (?:múlva|mulva)' + Z + ')',
    HALF = new RegExp(B + COUNT + ' és fél' + SOON, 'iu'),
    RANGE = new RegExp('(?<![\\p{L}\\d.,:/–-])' + COUNT + '[–-]' + COUNT + SOON, 'iu');

  /* "dentist tue 4pm", "edzés minden második hétfő 18:30", "2027.01.12 10:00 fogorvos", "jövő kedden fél 5-kor", "buy flowers".
   base is the day on screen, now is the real time. dm: 12.01. means 12 January (German) instead of 1 December.
   unsure: there is a date in there that cannot be expressed; the caller keeps the line untouched instead of guessing. */
  const DAYPART =
      'hajnali?|hajnalban|reggel|délelőtt|de\\.|délután|du\\.?|este|éjjel|morning|afternoon|evening|tonight|night|morgens|früh|vormittags?|nachmittags?|abends?|nachts?',
    PART = '(?:(' + DAYPART + ') )?',
    AT = '(?:at |um |@)?';
  const ORD = 'első|harmadik|negyedik|utolsó|múlt|first|third|fourth|last|ersten|dritten|vierten|letzten';
  const FORMS = WD.map((l, i) => [
    ...l,
    ...[
      ['hétfőre', 'hétfőig'],
      ['keddre', 'keddig'],
      ['szerdára', 'szerdáig'],
      ['csütörtökre', 'csütörtökig'],
      ['péntekre', 'péntekig'],
      ['szombatra', 'szombatig'],
      ['vasárnapra', 'vasárnapig'],
    ][i],
  ]);
  // "hétfőnként", "mondays", "montags": the same as "every Monday"
  const EACH = [
    ['hétfőnként', 'hétfőnkét', 'mondays', 'montags'],
    ['keddenként', 'tuesdays', 'dienstags'],
    ['szerdánként', 'wednesdays', 'mittwochs'],
    ['csütörtökönként', 'thursdays', 'donnerstags'],
    ['péntekenként', 'fridays', 'freitags'],
    ['szombatonként', 'saturdays', 'samstags'],
    ['vasárnaponként', 'sundays', 'sonntags'],
  ];
  const HOURS = 'egy|kettő|három|négy|öt|hat|hét|nyolc|kilenc|tíz|tizenegy|tizenkettő'.split('|');
  const PARTS = {
    reggelenként: 'reggel',
    reggelente: 'reggel',
    délelőttönként: 'délelőtt',
    délutánonként: 'délután',
    esténként: 'este',
    estefelé: 'este',
  };
  // "hétfőtől", "első hétfőjén": a stretch of days, or one day a month. One entry cannot say either.
  const NOT_ONE = 'hétfőtől|keddtől|szerdától|csütörtöktől|péntektől|szombattól|vasárnaptól',
    WHOSE = 'hétfőj?én?|keddj?én?|szerdáján?|csütörtökj?én?|péntekj?én?|szombatján?|vasárnapján?|(?:munka)?napján?';
  // a number like 2:15 next to one of these is how long something takes, not when it starts
  const LONG =
    'hossz[úa]\\p{L}*|óra hossz\\p{L}*|órás|perces|percig|óráig|long|lang|hours?|hrs?|stunden|minutes?|minuten|mins?';
  function parse(line, base, now = new Date(), dm = false, exact = false) {
    let s = ' ' + line.trim().replace(/\s+/g, ' ') + ' ',
      day = '',
      time = '',
      rep = '',
      days = [],
      rel = false,
      m,
      late = 0,
      from = false, // "január 5-től": only a repeat can start on a day
      weeks = false, // "két hét múlva": the week is known, the day may still follow
      both = '', // "16:30–17:30", kept in the text because an entry has no end
      named = '', // how the day was named: a date, "today", or not at all
      bare = false, // "7-kor": could be morning or evening
      wee = ''; // "éjjel 2-kor", "hajnali 4-kor"
    const real = iso(now),
      re = (x, f = 'iu') => new RegExp(B + '(?:' + x + ')' + Z, f);
    const cut = r => {
      const x = s.match(r);
      if (x) s = (s.slice(0, x.index) + ' ' + s.slice(x.index + x[0].length)).replace(/\s+/g, ' ');
      return x;
    };
    const hm = (h, mi) => {
      if (h < 24 && mi < 60) time = pad(h) + ':' + pad(mi);
    };
    const valid = (y, mo, d) => mo >= 1 && mo <= 12 && d >= 1 && d <= lastDay(y, mo - 1),
      ymd = (y, mo, d) => y + '-' + pad(mo) + '-' + pad(d);
    const soonest = (mo, d) => {
      const y = +base.slice(0, 4),
        a = valid(y, mo, d) && ymd(y, mo, d);
      return a && a >= base ? a : valid(y + 1, mo, d) ? ymd(y + 1, mo, d) : a || '';
    };
    const nth = (d, skip = 0) => {
      for (let i = skip; i < 14; i++) {
        const x = new Date(+base.slice(0, 4), +base.slice(5, 7) - 1 + i, 1);
        if (d <= lastDay(x.getFullYear(), x.getMonth())) {
          const r = ymd(x.getFullYear(), x.getMonth() + 1, d);
          if (r >= base) return r;
        }
      }
      return '';
    };
    const fail = () => ({
      text: line.trim(),
      day: '',
      time: '',
      times: [''],
      rep: '',
      days: [],
      rel: false,
      unsure: true,
    });
    const list = alt(FORMS),
      long = alt(FORMS.map(l => l.filter(w => w.length > 5 || /[^a-z]/.test(w) || w === 'kedd' || w === 'szerda')));

    if (
      re(`(?:${ORD}) (?:${list}|${WHOSE})`).test(s) ||
      re(`${NOT_ONE}|(?:${list})(?: ?[-–] ?| (?:to|until|till|through|bis) )(?:${list})`).test(s) ||
      re(
        '(?:minden|every|jede[nrs]?|alle) (?:harmadik|negyedik|third|fourth|dritten?|[3-9]\\.?|three|four|drei|vier) (?:nap|day|hét|héten|week|hónap(?:ban)?|month|tage?|wochen?|monate?|' +
          list +
          ')s?',
      ).test(s) ||
      re(
        '(?:minden (?:második|2\\.) nap(?:on)?|every (?:other|second) day|jeden zweiten tag|alle (?:zwei|2) tage)',
      ).test(s)
    )
      return fail();

    let first = true;
    s = s.replace(
      re('(?:on )?(' + alt(EACH) + ')', 'giu'),
      (_, x) =>
        (first && !/(?:minden|every|jeden) (?:második|2\.|other|second|2nd|zweiten) *$/iu.test(s)
          ? ((first = false), 'minden ')
          : '') + WD[idx(EACH, x)].at(-2),
    );
    s = s.replace(re(Object.keys(PARTS).join('|')), x => 'minden ' + PARTS[x.toLowerCase()]);

    s = s.replace(re('(csüt|sze|szer|szo|szomb|pén|pént)\\.'), '$1');
    const spoken = new Map(); // to give back the word if it turns out not to be the time
    // "nyolckor", "fél tízkor", "hét órakor", "két órakor". On its own, "egykor" means "once".
    s = s.replace(
      re(
        '(' +
          HOURS.slice(1).join('|') +
          ')(?:kor| ?órakor)|(?<=(?:délután|hajnali|éjjel|fél|negyed|háromnegyed) )(egy)(?:kor| ?órakor)|(egy|(?:tizen)?két) ?órakor',
        'giu',
      ),
      (w, x, y, z) => {
        const n = HOURS.indexOf((x || y || z).toLowerCase().replace('két', 'kettő')) + 1 + '-kor';
        spoken.set(n, w);
        return n;
      },
    );
    // "1/2 5-kor" can be half past four, or half of something at five
    if (
      new RegExp(
        '(?<![\\p{L}\\d/])(?:[13]/4|1/2|[½¼¾]) ?\\d{1,2}(?:-?kor|-?r[ae]| ?órakor| ?órára| uhr|(?=\\s*$))' + Z,
        'iu',
      ).test(s)
    )
      return fail();
    // "5 vagy 6-kor", "5-6-kor": one of the two, and nobody said which
    const EITHER = '(?<![\\p{L}\\d.,:/–-])\\d{1,2}(?::[0-5]\\d)?';
    if (
      new RegExp(EITHER + '(?:[–-]| vagy )\\d{1,2}(?::[0-5]\\d)?(?:-?kor| ?órakor)' + Z, 'iu').test(s) ||
      new RegExp(EITHER + ' (?:or|oder) \\d{1,2}(?::[0-5]\\d)?(?: ?[ap]m| uhr)' + Z, 'iu').test(s)
    )
      return fail();
    // "8 és 10 között": the same as from 8 to 10
    const DAYS = 'holnapután|holnap|ma|today|tomorrow|tonight|heute|morgen|übermorgen',
      CLOCK = '(\\d{1,2}(?::[0-5]\\d)?)';
    // hours without minutes only count when nothing else in the line is a time
    const other = (at, x) =>
      re(
        '\\d{1,2}:[0-5]\\d|\\d{1,2}(?:-?kor| ?órakor| uhr| ?[ap]m)|délben|éjfélkor|noon|midnight|mittags|mitternacht',
      ).test(s.slice(0, at) + ' ' + s.slice(at + x.length));
    s = s.replace(
      re(
        CLOCK +
          ' (?:és|and|und) ' +
          CLOCK +
          ' között|(?:between|zwischen) ' +
          CLOCK +
          ' (?:and|und) ' +
          CLOCK +
          '(?: uhr)?',
      ),
      (x, a, b, c, d, at) =>
        ((a || c) + (b || d)).split(':').length > 2 || (re(DAYS + '|' + list).test(s) && !other(at, x))
          ? (a || c) + '-tól ' + (b || d) + '-ig'
          : x,
    );
    // "8:00 és 20:00": the same thing several times a day. Each time is read on its own, and the rest has to agree.
    const ONE =
      '(?:(?:' +
      DAYPART +
      ') )?(?:at |um )?(?:(?:(?:fél|negyed|háromnegyed) )?\\d{1,2}(?:-?kor| ?órakor| uhr| ?[ap]m)|\\d{1,2}:[0-5]\\d(?:-?kor| uhr| ?[ap]m)?)';
    if ((m = s.match(new RegExp(B + ONE + '(?:(?:, ?| (?:és|and|und|vagy|or|oder) )' + ONE + ')+' + Z, 'iu')))) {
      if (/ (?:vagy|or|oder) /i.test(m[0])) return fail();
      const L = m[0]
        .match(new RegExp(ONE + Z, 'giu'))
        .map(x => parse(s.slice(0, m.index) + ' ' + x + ' ' + s.slice(m.index + m[0].length), base, now, dm, true));
      if (L.some(x => x.unsure || !x.time || x.day !== L[0].day || x.text !== L[0].text)) return fail();
      const times = [...new Set(L.map(x => x.time))].sort();
      return { ...L[0], time: times[0], times };
    }
    s = s.replace(re('elsejétől'), '1-től').replace(re('elsején|elsejére|elsejéig|elseje'), '1-jén');

    // counted from now
    s = s
      .replace(HALF, (x, a) => (Number.isInteger(count(a)) ? count(a) + 0.5 : x))
      .replace(RANGE, (x, a, b) => Math.min(count(a), count(b))); // the earlier one, so it is never late
    // "1/2 óra múlva", "egy vagy két óra múlva", "2-3 nap múlva": the last number alone would be the wrong wait
    if (
      new RegExp(
        B + '(?:\\d+|' + alt(Object.keys(NUM)) + ')(?:[/–-]| (?:és|vagy) )' + AMT + ' (?:múlva|mulva)' + Z,
        'iu',
      ).test(s)
    )
      return fail();
    if ((m = cut(REL[0]) || cut(REL[1]))) {
      const u = x => UNIT[x.toLowerCase()],
        us = [u(m[2]), ...(m[4] ? [u(m[4])] : [])],
        total = count(m[1]) * us[0] + (m[4] ? count(m[3]) * us[1] : 0);
      if (!(total > 0 && total < 5e6)) return fail();
      if (us.every(x => x >= 1440)) {
        day = add(real, Math.round(total / 1440));
        weeks = us.every(x => x === 10080);
      } else {
        const t = new Date(Math.ceil((+now + total * 6e4) / 6e4) * 6e4);
        day = iso(t);
        time = pad(t.getHours()) + ':' + pad(t.getMinutes());
        rel = true;
      }
    }

    // dates in numbers come before times, or 2027.01.12 10:00 would lose its date
    const SUF = '(?:-j?[ae]|-?(?:j?[aáeé]n|[rt][ea]|t[oóöő]l|ig))?',
      END = '\\.?' + SUF + Z,
      since = x => (from = /\dt[oóöő]l$|\W-?t[oóöő]l$/iu.test(x.trim()));
    if ((m = s.match(new RegExp('(?<![\\d.])(20\\d\\d)([-./]) ?(\\d{1,2})\\2 ?(\\d{1,2})' + END, 'iu')))) {
      if (!valid(+m[1], +m[3], +m[4])) return fail();
      day = ymd(+m[1], +m[3], +m[4]);
      since(m[0]);
      s = s.replace(m[0], ' ');
    } else if ((m = s.match(new RegExp('(?<![\\d.])(\\d{1,2})\\. ?(\\d{1,2})\\. ?(20\\d\\d)' + END, 'iu')))) {
      if (!valid(+m[3], +m[2], +m[1])) return fail();
      day = ymd(+m[3], +m[2], +m[1]);
      since(m[0]);
      s = s.replace(m[0], ' ');
    } else if ((m = s.match(new RegExp('(?<![\\d.,:])(\\d{1,2})\\. ?(\\d{1,2})\\.' + SUF + Z, 'iu')))) {
      const [mo, d] = dm ? [+m[2], +m[1]] : [+m[1], +m[2]];
      if (soonest(mo, d)) {
        day = soonest(mo, d);
        since(m[0]);
        s = s.replace(m[0], ' ');
      }
    }
    const mo = alt(MO),
      front = alt(MO.map(l => l.filter(w => w !== 'mai'))); // "a mai 3 feladat" is not the third of May
    if (!day) {
      let y, mi, d;
      if (
        (m = cut(
          re(`(?:(20\\d\\d)\\.? )?(?:on |am )?(${front})\\.? (\\d{1,2})(?:st|nd|rd|th|\\.)?${SUF}(?:,? (20\\d\\d))?`),
        ))
      )
        [y, mi, d] = [m[1] || m[4], idx(MO, m[2]) + 1, +m[3]];
      else if ((m = cut(re(`(?:on |am )?(\\d{1,2})(?:st|nd|rd|th|\\.)? (${mo})(?: (20\\d\\d))?`))))
        [y, mi, d] = [m[3], idx(MO, m[2]) + 1, +m[1]];
      if (m) {
        day = y ? (valid(+y, mi, d) ? ymd(+y, mi, d) : '') : soonest(mi, d);
        if (!day) return fail();
        since(m[0]);
      }
    }
    if (day && !weeks) named = 'date';

    // repeats
    if (
      cut(
        re(
          'kéthetente|kéthetenként|minden (?:második|2\\.) héten|every (?:other|second) week|every (?:two|2) weeks|biweekly|fortnightly|alle (?:zwei|2) wochen|jede zweite woche',
        ),
      )
    )
      rep = 'b';
    else if (
      cut(
        new RegExp(
          B + `(?:minden (?:második|2\\.)|every (?:other|second|2nd)|jeden (?:zweiten|2\\.)) (?=(?:${list})${Z})`,
          'iu',
        ),
      )
    )
      rep = 'b';
    else if (cut(re('every ?day|daily|minden ?nap|naponta|naponként|mindennap|jeden tag|täglich'))) rep = 'd';
    else if (
      (m = cut(
        re(
          '(?:minden|every|jeden) (reggel|délelőtt|délután|este|morning|afternoon|evening|night|morgen|vormittag|nachmittag|abend)', // the word goes back in front of the time below
        ),
      ))
    ) {
      rep = 'd';
      if (/^(reggel|dél|este)/i.test(m[1])) {
        const word = ' ' + m[1].toLowerCase();
        if (/^ ?\d{1,2} $/.test(s.slice(m.index))) s = s.slice(0, m.index) + word + ' ' + s.slice(m.index).trim() + ' ';
        else
          s = s.replace(
            new RegExp(
              '(?= (?:' + AT + ')?(?:(?:fél|negyed|háromnegyed) \\d|\\d{1,2}(?:[:.]\\d\\d|-?kor|-r[ae]| ?óra)))',
              'iu',
            ),
            word,
          );
      } else
        s = s.replace(
          new RegExp('(?= (?:(?:at |um )?\\d{1,2}(?::\\d\\d(?! ?[ap]m)| uhr)|at \\d{1,2} ))', 'iu'),
          ' ' + m[1].toLowerCase().replace('morgen', 'morgens'),
        );
    } else if (cut(re('(?:minden )?(?:hétköznap|munkanap)(?:onként|okon)?|(?:every |on )?weekdays?|werktags'))) {
      rep = 'w';
      days = [0, 1, 2, 3, 4];
    } else if (
      cut(re('minden hétvégén?|hétvégente|hétvégenként|every weekend|(?:on )?weekends|jedes wochenende|wochenends'))
    ) {
      rep = 'w';
      days = [5, 6];
    } else if (cut(re('hetente|hetenként|minden héten|every week|weekly|jede woche|wöchentlich'))) rep = 'w';
    else if (cut(re('havonta|havonként|minden hó(?:nap)?(?:ban)?|every month|monthly|jeden monat|monatlich')))
      rep = 'm';
    else if (cut(re('évente|évenként|minden év(?:ben)?|every year|yearly|annually|jedes jahr|jährlich'))) rep = 'y';
    const nextMonth = !!s.match(re('jövő hónap(?:ban)?|next month|nächsten monat'));
    if (
      !day &&
      (m = s.match(
        re(
          '(?:on the |am )?(\\d{1,2})(?:-j?[aáeé]n|j?[áé]n' +
            (rep === 'm' || nextMonth ? '|st|nd|rd|th|\\.' : '') +
            ')',
        ),
      )) &&
      +m[1] >= 1 &&
      +m[1] <= 31
    ) {
      cut(re(m[0].trim().replace(/\./g, '\\.'))) || (s = s.replace(m[0], ' '));
      if (nextMonth) cut(re('jövő hónap(?:ban)?|next month|nächsten monat'));
      day = nth(+m[1], nextMonth ? 1 : 0);
      named = 'date';
    }

    // times. Said without "morning" or "evening", 1 to 5 o'clock means the afternoon.
    const set = (h, mi, part = '', said = false) => {
      const p = (part || '').toLowerCase(),
        night = /^(éjjel|night|nacht)/.test(p);
      bare = said && !p && !/^0/.test(h) && !both && !exact;
      h = +h;
      mi = +(mi || 0);
      if (p === 'tonight' && !day) {
        day = real;
        named = 'today';
      }
      if (h < 6 && (night || /^hajnal/.test(p))) wee = night ? 'night' : 'dawn';
      if (/^(délután|du|este|afternoon|evening|tonight|nachmittag|abend)/.test(p) || (night && h > 8)) {
        if (h === 12 && !/^(d|afternoon|nachmittag)/.test(p)) {
          late = 1;
          h = 0;
        } else if (h < 12) h += 12;
      } else if (!p && said && h >= 1 && h <= 5) h += 12;
      hm(h, mi);
    };
    // "16:30-17:30", "9-től 17-ig", "3-4pm", "von 9 bis 17 uhr": it starts at the first one, and the text keeps both
    m =
      !rel &&
      s.match(
        new RegExp(
          '(?<![\\p{L}\\d.,:]|(?:fél|negyed|halb|dreiviertel|half|past|to) )(?:(?:von|from|between) )?' +
            PART +
            CLOCK +
            '( ?[ap]m)?(?:(-?t[oóöő]l) | ?[-–] ?| (?:bis|to|until|till) )' +
            CLOCK +
            '( ?[ap]m| uhr|-?ig)?' +
            Z,
          'iu',
        ),
      );
    if (m) {
      const [, part, a, ap, tol, b, end = ''] = m,
        half = /[ap]m/i.test(end),
        clock = a.includes(':') && b.includes(':'),
        till =
          tol && /ig/i.test(end) && (clock || ((day || rep || re(DAYS + '|' + list).test(s)) && !other(m.index, m[0])));
      if (parseInt(a) < 24 && parseInt(b) <= 24 && (clock || half || /uhr/i.test(end) || till)) {
        const flip = parseInt(a) % 12 > parseInt(b) % 12,
          mark = ap || (half ? (/p/i.test(end) !== flip ? 'pm' : 'am') : /uhr/i.test(end) ? ' uhr' : tol ? '-kor' : '');
        s = s.slice(0, m.index) + (part ? ' ' + part : '') + ' ' + a + mark + ' ' + s.slice(m.index + m[0].length);
        s = s.replace(/\s+/g, ' ');
        both = ` (${a}${(ap || '').trim()}–${b}${half ? end.trim() : ''})`;
      }
    }
    // "at 8 in the evening", "8 uhr abends": the part of the day goes in front, like everywhere else
    s = s.replace(
      re(
        '((?:at |um )?\\d{1,2}(?::\\d\\d)?(?: uhr)?) (?:in the (morning|afternoon|evening)|at (night)|(morgens|vormittags|nachmittags|abends|nachts))',
      ),
      (all, t, x, y, z) =>
        z && !/^um|:|uhr/i.test(t) ? all : (x || y || z) + ' ' + (/^(?:at|um)|:|uhr/i.test(t) ? t : 'at ' + t),
    );
    // "film 2:15 hosszú" says how long; a bare "2:15" could be night or afternoon. Neither is guessed.
    const span = new RegExp(
      '(?:hossz[úa]?|játékidő|időtartam|dauer|length|duration):? ?\\d{1,2}[:.]\\d\\d' +
        Z +
        '|' +
        B +
        '\\d{1,2}[:.]\\d\\d ?(?:' +
        LONG +
        ')' +
        Z,
      'iu',
    ).test(s);
    if (rel || span);
    else if (
      re('[1-5]:[0-5]\\d').test(s) &&
      !new RegExp(
        '(?:' + DAYPART + '|at|um|@) ?[1-5]:[0-5]\\d|' + B + '[1-5]:[0-5]\\d ?(?:-?kor|-r[ae]|uhr|am|pm)' + Z,
        'iu',
      ).test(s)
    )
      return fail();
    else if (
      (m = cut(
        re(
          PART +
            AT +
            '(fél|negyed|háromnegyed|halb|dreiviertel) (1[0-2]|[1-9])(?:-?kor|-r[ae]| órakor| órára| uhr|(?=\\s*$))',
        ),
      ))
    ) {
      const f = m[2].toLowerCase();
      set((+m[3] + 11) % 12 || 12, f === 'fél' || f === 'halb' ? 30 : f === 'negyed' ? 15 : 45, m[1], true);
    } else if ((m = cut(re('(?:at )?(half|quarter) (past|to) (1[0-2]|[1-9])(?: ?(am|pm))?')))) {
      const t = +m[3] * 60 + (/to/i.test(m[2]) ? -1 : 1) * (/half/i.test(m[1]) ? 30 : 15),
        h = Math.floor(t / 60);
      set(h, t % 60, /pm/i.test(m[4]) ? 'délután' : /am/i.test(m[4]) ? 'reggel' : '', true);
    } else if ((m = cut(re(PART + '(?:at |@)?(1[0-2]|0?[1-9])(?::([0-5]\\d))?\\s?(am|pm)')))) {
      if (/^tonight$/i.test(m[1]) && !day) day = real;
      hm((+m[2] % 12) + (/pm/i.test(m[4]) ? 12 : 0), +(m[3] || 0));
    } else if (
      (m =
        cut(re('(' + DAYPART + ') (?:at |um )(1[0-2]|[1-9])(?! uhr|:)')) ||
        cut(re('()at (1[0-2]|[1-9])(?=\\s*$| (?:on|next|this|every|' + DAYS + '|' + list + ')' + Z + ')')))
    )
      set(m[2], 0, m[1], true);
    else if ((m = cut(re(PART + AT + '([01]?\\d|2[0-3]):([0-5]\\d)(?:(-?kor|-?r[ae])| uhr)?'))))
      set(m[2], m[3], m[1], !!m[4] || (/\bat /i.test(m[0]) && m[2].length < 2));
    else if ((m = cut(re(PART + '([01]?\\d|2[0-3]) óra ([0-5]?\\d)(?: perc)?-?kor')))) set(m[2], m[3], m[1], true);
    else if (
      (m = cut(re(PART + '([01]?\\d|2[0-3])\\.([0-5]\\d)(?:-?kor| uhr)|' + PART + '(1[3-9]|2[0-3])\\.([0-5]\\d)')))
    )
      set(m[2] || m[5], m[3] || m[6], m[1] || m[4]);
    else if (
      (m = cut(re(PART + AT + '([01]?\\d|2[0-3])(?:(-?kor| ?órakor| ?órára)|( uhr)|-r[ae](?! ?\\p{L}+ (?:db|fő)))')))
    )
      set(m[2], 0, m[1], !m[4]);
    else if ((m = cut(new RegExp(B + PART.slice(0, -1) + '(1[0-2]|[1-9])(?=\\s*$)', 'iu')))) set(m[2], 0, m[1]);
    else if (cut(re('délben|(?:at )?noon|mittags'))) time = '12:00';
    else if (cut(re('éjfélkor|(?:at )?midnight|(?:um )?mitternacht'))) {
      time = '00:00';
      late = 1;
    }

    // days in words. "Today" and "tomorrow" are the real ones, whichever day is on screen
    if (!day)
      for (const [x, n] of [
        ['holnaputánra|holnapután|day after tomorrow|übermorgen', 2],
        ['holnapra|holnapig|holnap|tomorrow|morgen', 1],
        ['today|tonight|mára|ma|heute', 0],
      ])
        if (cut(re(x))) {
          day = add(real, n);
          named = n ? 'date' : 'today';
          break;
        }
    let next = false;
    if (!day && cut(re('(?:a )?jövő hét(?:en|re)?|next week|nächste woche'))) next = true;
    const every = re('(?:every|minden|jeden) (?:' + list + ')').test(s), // only right before the day: "minden számlát pénteken" is one Friday
      pre = '(?:(every|minden|jeden|on|am|this|ezen a|ez a|diesen|next|jövő|nächste[nrs]?) )?',
      names = '((?:N)(?:(?:,| and| és| und)? (?:' + list + '))*)';
    // Short names (sun, sat) only count at the end, after "every", or first in a line with a time, so "buy sun cream" stays a to-do.
    const w =
      cut(new RegExp(B + pre + names.replace('N', list) + '(?=\\s*$)', 'iu')) ||
      cut(re(pre + names.replace('N', long))) ||
      (every && cut(re('(every|minden|jeden) ' + names.replace('N', list)))) ||
      (time && cut(new RegExp('^ ' + pre + names.replace('N', list) + Z, 'iu')));
    if (w) {
      const picked = [...new Set(w[2].match(new RegExp(B + '(?:' + list + ')' + Z, 'giu')).map(x => idx(FORMS, x)))];
      if (/^(every|minden|jeden)$/i.test(w[1] || '') && !rep) rep = 'w';
      if (/^(next|jövő|nächst)/i.test(w[1] || '')) next = true;
      days = picked;
      if (day && !rep) {
        // the date is there already, so the weekday has to agree with it
        const on = d => add(day, (d - weekday(day) + 7) % 7);
        if (weeks && picked.length === 1 && on(picked[0]) === add(monday(day), picked[0])) day = on(picked[0]);
        else if (picked.length > 1 || picked[0] !== weekday(day)) return fail();
      }
    }
    if (from && !rep) return fail();
    if (!day && (time || rep) && re('tegnap|tegnapelőtt|yesterday|gestern').test(s)) return fail();
    const hour = pad(now.getHours()) + ':' + pad(now.getMinutes());
    if (days.length && day && (rep === 'w' || rep === 'b')) {
      days = days.map(d => add(day, (d - weekday(day) + 7) % 7)).sort();
      day = days[0];
    } else if (days.length && !day) {
      named = 'date';
      days = days
        .map(d => {
          if (next) return add(monday(base), 7 + d);
          const x = add(base, (d - weekday(base) + 7) % 7);
          return x === real && time && !late && time <= hour && !rep ? add(x, 7) : x;
        })
        .sort();
      day = days[0];
    } else {
      if (!day && next) day = add(monday(base), 7);
      days = day ? [day] : [];
    }
    if ((time || rep) && !day) {
      day = base;
      days = [base];
    }
    if (time && !rep && !rel && day === real && time <= hour) {
      const eve = pad(+time.slice(0, 2) + 12) + time.slice(2);
      if (bare && time < hour && time < '12' && eve >= hour)
        time = eve; // "7-kor" in the afternoon is tonight
      else if (wee && (!named || (wee === 'night' && named === 'today'))) {
        day = add(day, 1);
        days = [day];
      }
    }
    if (late) {
      days = days.map(d => add(d, 1));
      day = add(day, 1);
    }
    const rest = s
        .replace(/\s+/g, ' ')
        .replace(/^[\s,–-]+|[\s,–-]+$/g, '')
        .replace(/ (?:at|on|every|minden|jeden|um|am)$/i, ''),
      text = rest
        ? rest.replace(/\d+-kor/g, w => (line.includes(w) ? w : spoken.get(w) || w)) + (time ? both : '')
        : line.trim();
    return { text, day, time, times: [time], rep, days, rel, unsure: false };
  }

  const plainText = (s, ...a) => s.replace(/\{(\d)\}/g, (_, i) => a[i]); // the page passes its translator instead
  /* Reminders that should ring now: when to start getting ready, and ten minutes before. */
  function reminders(events, now, tr = plainText) {
    const out = [],
      t0 = iso(now);
    for (const day of [t0, add(t0, 1)])
      for (const e of events) {
        if (!e.time || !occurs(e, day)) continue;
        const [h, m] = e.time.split(':').map(Number),
          at = dt(day);
        at.setHours(h, m);
        const L = [['soon', 10, tr('At {0}. Ten minutes to go.', e.time)]];
        if (+e.prep > 10) L.push(['ready', +e.prep, tr('Start getting ready now. It is at {0}.', e.time)]);
        for (const [kind, before, body] of L) {
          const late = now - (at - before * 6e4);
          if (late >= 0 && late < Math.min(before, 10) * 6e4)
            out.push({
              key: [e.id, day, e.time, kind].join('|'),
              title: e.text,
              body: kind === 'soon' && late > 9e4 ? tr('At {0}. Starting soon.', e.time) : body,
              at: at - before * 6e4,
            });
        }
      }
    return out;
  }
  // everything that should reach the phone in the next `hours`, with the moment it is due.
  // Something added at the last minute has its moment behind it already; reminders() still lists it, so it goes out at once.
  function upcoming(events, now, hours, tr = plainText) {
    const out = reminders(events, now, tr),
      t0 = iso(now),
      end = +now + hours * 36e5;
    for (let day = t0; +dt(day) < end + 864e5; day = add(day, 1))
      for (const e of events) {
        if (!e.time || !occurs(e, day)) continue;
        const [h, m] = e.time.split(':').map(Number),
          at = dt(day);
        at.setHours(h, m);
        for (const [kind, before, body] of [
          ['soon', 10, tr('At {0}. Ten minutes to go.', e.time)],
          ...(+e.prep > 10 ? [['ready', +e.prep, tr('Start getting ready now. It is at {0}.', e.time)]] : []),
        ]) {
          const due = at - before * 6e4;
          if (due > +now && due < end)
            out.push({ key: [e.id, day, e.time, kind].join('|'), title: e.text, body, at: due });
        }
      }
    return out;
  }
  const lib = { pad, iso, dt, add, diff, monday, weekday, occurs, nextDue, parse, reminders, upcoming };
  if (typeof module !== 'undefined') module.exports = lib;
  else root.lib = lib;
})(typeof window === 'undefined' ? globalThis : window);
