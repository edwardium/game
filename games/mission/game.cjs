'use strict';
const { randomUUID, randomInt } = require('node:crypto');
const missions = require('./missions.cjs');

class GameError extends Error {}
function check(ok, message) {
  if (!ok) throw new GameError(message);
}
function clean(value, min, max) {
  check(typeof value === 'string', 'متن وارد کن.');
  const s = value.normalize('NFKC').replace(/[\p{Cc}\p{Cf}]/gu, c => c === '\u200c' ? c : '')
    .trim().replace(/\s+/gu, ' ');
  check(s.length >= min && s.length <= max && /[\p{L}\p{N}]/u.test(s), 'طول یا محتوای متن مناسب نیست.');
  return s;
}
function nameKey(s) {
  return s.replace(/[\s\u200c\p{M}ـ]/gu,'').replace(/ي/g,'ی').replace(/ك/g,'ک').toLowerCase();
}
function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [items[i],items[j]] = [items[j],items[i]];
  }
  return items;
}
function createRoom(code) {
  return { code, host: randomUUID(), players: [], phase: 'lobby', round: 0,
    until: 0, touched: Date.now(), previous: [], minutes: 20 };
}
function start(r, minutes, now) {
  check(r.players.length >= 4, 'حداقل چهار نفر لازم است.');
  check([5,10,20,30,45,60,0].includes(minutes), 'زمان بازی معتبر نیست.');
  const ring = shuffle([...r.players]);
  const deck = shuffle(missions.filter(m => !r.previous.includes(m)));
  r.previous = deck.slice(0,ring.length);
  ring.forEach((p,i) => {
    p.card = {target:ring[(i+1)%ring.length].id, text:deck[i], status:'open'};
    p.score = 0;
    p.history = [];
    p.guesses = [];
  });
  r.minutes = minutes;
  r.round++;
  r.phase = 'live';
  r.until = minutes ? now + minutes * 60000 : 0;
}
function pending(p) { return !!p.card?.review; }
function resolve(r, agent, pass, expired = false) {
  const c = agent.card, v = c.review;
  const target = r.players.find(p => p.id === c.target);
  if (v.kind === 'claim') {
    if (pass) {
      c.status = 'done';
      agent.score += 3;
    }
    agent.history.push(pass ? 'هدف تأیید کرد. ۳ امتیاز گرفتی.' :
      expired ? 'فرصت تأیید تمام شد.' : 'هدف موفقیت را تأیید نکرد.');
  } else {
    const guess = target.guesses.at(-1);
    guess.yes = Object.values(v.votes).filter(Boolean).length;
    guess.no = Object.keys(v.votes).length - guess.yes;
    if (pass) {
      c.status = 'caught';
      target.score += 2;
      agent.history.push('مأموریتت لو رفت.');
      guess.result = 'درست';
    } else if (expired && !Object.keys(v.votes).length) {
      guess.result = 'بدون رأی';
      agent.history.push('داوری بدون رأی بسته شد.');
    } else {
      target.score--;
      guess.result = 'رد شد';
      agent.history.push('داورها حدس را نپذیرفتند.');
    }
  }
  delete c.review;
}
function update(r, now = Date.now()) {
  if (r.phase !== 'live' && r.phase !== 'review') return;
  if (r.phase === 'live' && r.until && now >= r.until) {
    r.phase = 'review';
    r.until += 90000;
  }
  for (const p of r.players.filter(pending)) {
    const v = p.card.review;
    if (now >= v.until) {
      const votes = Object.values(v.votes || {});
      resolve(r,p,votes.filter(Boolean).length > votes.length/2,true);
    }
  }
  if ((r.phase === 'review' && !r.players.some(pending)) ||
      r.players.every(p => p.card.status !== 'open')) {
    r.phase = 'final';
    r.until = 0;
  } else if (r.phase === 'review') {
    r.until = Math.max(...r.players.filter(pending).map(p=>p.card.review.until));
  }
}
function action(r, token, d, now = Date.now()) {
  update(r,now);
  const a = d.action;
  if (a === 'join') {
    check(r.phase === 'lobby', 'بازی شروع شده است. برای دست بعدی برگرد.');
    check(r.players.length < 20, 'میز پر است.');
    const name = clean(d.name,1,20);
    check(!r.players.some(p => nameKey(p.name) === nameKey(name)), 'این نام تکراری است.');
    const p = {id:randomUUID(), token:randomUUID(), name, score:0};
    r.players.push(p);
    return p.token;
  }
  const p = r.players.find(x => x.token === token);
  const host = token === r.host;
  check(host || p, 'ورود معتبر نیست.');
  if (a === 'state') return token;
  check(d.round === r.round, 'این درخواست برای دست قبلی است.');
  if (host) {
    if (r.phase === 'lobby' && a === 'remove') {
      r.players = r.players.filter(x => x.id !== d.id);
    } else if (r.phase === 'lobby' && a === 'start') {
      start(r,d.minutes,now);
    } else if (r.phase === 'live' && a === 'finish') {
      r.phase = 'review';
      r.until = now + 90000;
    } else if (r.phase === 'final' && a === 'replay') {
      r.phase = 'lobby';
      for (const x of r.players) {
        delete x.card;
        delete x.history;
        delete x.guesses;
        x.score = 0;
      }
    } else throw new GameError('این فرمان میز در این مرحله مجاز نیست.');
  } else if (a === 'leave' && r.phase === 'lobby') {
    r.players = r.players.filter(x => x !== p);
    return null;
  } else if (a === 'vote') {
    check(['live','review'].includes(r.phase) && typeof d.yes === 'boolean', 'رأی معتبر نیست.');
    const agent = r.players.find(x => pending(x) && x.card.review.id === d.id);
    check(agent && agent !== p, 'این درخواست در دسترس نیست.');
    const c = agent.card, v = c.review;
    if (v.kind === 'claim') {
      check(p.id === c.target, 'فقط هدف می‌تواند تأیید کند.');
      resolve(r,agent,d.yes);
    } else {
      check(p.id !== c.target && !Object.hasOwn(v.votes,p.id), 'اجازهٔ این رأی را نداری.');
      v.votes[p.id] = d.yes;
      const votes = Object.values(v.votes), total = r.players.length-2;
      const yes = votes.filter(Boolean).length;
      if (yes > total/2 || votes.length-yes > total/2 || votes.length === total)
        resolve(r,agent,yes > total/2);
    }
  } else {
    check(r.phase === 'live', 'زمان اجرای مأموریت تمام شده است.');
    const review = {id:randomUUID(), until:now+90000};
    if (a === 'claim') {
      check(p.card.status === 'open' && !pending(p), 'این کارت قابل ثبت نیست.');
      p.card.submitted = true;
      p.card.review = {...review,kind:'claim'};
    } else if (a === 'accuse') {
      const suspect = r.players.find(x => x.id === d.id);
      check(suspect && suspect !== p, 'مظنون را انتخاب کن.');
      check(p.guesses.length < 2 && !p.guesses.some(g => g.result === 'در انتظار'), 'فرصت حدس نداری.');
      check(suspect.card.status === 'open' && !pending(suspect),'کارت این نفر بسته یا در دست بررسی است.');
      check(!(suspect.card.target === p.id && suspect.card.submitted),
        'بعد از دریافت کارت برای تأیید، دیگر نمی‌توانی آن مأمور را لو بدهی.');
      const guess = {id:suspect.id, text:clean(d.text,4,120), result:'در انتظار'};
      p.guesses.push(guess);
      if (suspect.card.target !== p.id) {
        p.score--;
        guess.result = 'هدف اشتباه';
      } else {
        suspect.card.review = {...review,kind:'jury',text:guess.text,votes:{}};
      }
    } else throw new GameError('فرمان نامعتبر است.');
  }
  update(r,now);
  return token;
}

// Never serialize room objects. Even the host only sees the public projection.
function view(r, token) {
  const me = r.players.find(p => p.token === token);
  const state = {code:r.code,host:r.host === token,round:r.round,minutes:r.minutes,
    phase:r.phase,until:r.until,players:r.players.map(p => ({
      id:p.id,name:p.name,score:p.score,status:p.card?.status,
      ...(r.phase === 'final' && {card:p.card,guesses:p.guesses})
    })), pending:r.players.filter(pending).length};
  if (me) {
    state.me = me.id;
    if (me.card && r.phase !== 'final') {
      const c = me.card;
      state.mine = {target:c.target,text:c.text,status:c.status,waiting:c.review?.kind,
        until:c.review?.until,history:me.history,guesses:me.guesses};
      state.tasks = [];
      for (const x of r.players.filter(pending)) {
        const card = x.card, {kind,id,until,text,votes} = card.review;
        if (kind === 'claim' && card.target === me.id)
          state.tasks.push({kind,id,until,agent:x.name,mission:card.text});
        if (kind === 'jury' && x !== me && card.target !== me.id && !Object.hasOwn(votes,me.id))
          state.tasks.push({kind,id,until,guess:text,mission:card.text});
      }
    }
  }
  return state;
}
module.exports = { createRoom, action, view, GameError, check };
