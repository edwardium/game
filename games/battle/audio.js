const Sound = (() => {
  let ctx, loop, index=0, enabled=true, voice=true, playing='', announced='';
  const active = new Set();
  const Context = window.AudioContext || window.webkitAudioContext;
  function unlock() {
    if (!Context) return;
    try {
      ctx ??= new Context();
      if (ctx.state === 'suspended') ctx.resume().catch(()=>{});
    } catch {}
  }
  function note(midi, time, length, volume=.075, type='triangle') {
    if (!ctx || (!enabled && playing !== 'song')) return;
    const osc=ctx.createOscillator(), gain=ctx.createGain();
    const start=ctx.currentTime+time;
    osc.type=type;
    osc.frequency.value=440*2**((midi-69)/12);
    gain.gain.setValueAtTime(.0001,start);
    gain.gain.linearRampToValueAtTime(volume,start+.012);
    gain.gain.exponentialRampToValueAtTime(.0001,start+length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start+length+.02);
    active.add(osc);
    osc.onended=()=>active.delete(osc);
  }
  function stop() {
    playing='';
    clearInterval(loop);
    for(const osc of active) osc.stop();
    active.clear();
  }
  function jingle(melody) {
    melody.forEach((m,i)=>note(m,i*.106,.33,.06,'square'));
  }
  function music(song) {
    if (!song) {
      const bass=[48,45,41,43];
      const lead=[72,0,67,0,76,0,79,76,72,0,69,0,76,72,69,0,65,0,69,72,77,0,76,0,74,0,71,0,67,0,71,0];
      loop=setInterval(()=>{
        if(index%4===0) note(bass[Math.floor(index/8)],0,.6,.055);
        if(lead[index]) note(lead[index]+12,0,.26,.023);
        index=(index+1)%lead.length;
      },175);
      return;
    }
    const play=()=>song.notes.forEach((m,i,arr)=>{
      if (!m) return;
      let end=i+1;
      while(arr[end]===0) end++;
      note(m,i*song.beat/1000,(end-i)*song.beat/970,.27);
    });
    play();
    loop=setInterval(play,song.notes.length*song.beat+500);
  }
  function speak(text) {
    if (!voice || !window.speechSynthesis) return;
    const fa=speechSynthesis.getVoices().find(v=>/^fa/i.test(v.lang));
    if (!fa) return;
    const u=new SpeechSynthesisUtterance(text);
    u.voice=fa; u.lang=fa.lang;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }
  function sync(s, title) {
    const key=s.host ? (s.music ? 'song' : s.phase) : 'phone';
    if (key===playing) return;
    stop();
    playing=key;
    if (key==='phone') return;
    if (key==='song') { music(s.music); return; }
    if (enabled && key==='lobby') music();
    if (enabled && key==='play') jingle([84]);
    if (enabled && key==='result') jingle([67,72,76,79]);
    if (enabled && key==='final') jingle([60,64,67,72,76,79,84,79,84]);
    const id=s.round+key;
    if (announced!==id && ['intro','final'].includes(key)) {
      announced=id;
      speak(key==='intro' ? 'مرحلهٔ '+(s.index+1)+'، '+title : 'پایان نبرد! تبریک به برنده‌ها');
    }
  }
  window.speechSynthesis?.getVoices();
  return {unlock,stop,sync,
    toggle(){enabled=!enabled; stop();},
    toggleVoice(){voice=!voice; if (!voice) window.speechSynthesis?.cancel(); else speak('گویندهٔ نبرد دورهمی');},
    get enabled(){return enabled;},
    get voice(){return voice;},
    get ready(){return ctx?.state==='running';},
    get hasVoice(){return window.speechSynthesis?.getVoices().some(v=>/^fa/i.test(v.lang));}
  };
})();
