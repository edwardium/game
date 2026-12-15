// Each character is one square in the arcade sprites.
const Art = (() => {
  const palette = {k:'#190e3c', w:'#fffceb', l:'#fff394', y:'#ffce39', o:'#fc8528', r:'#c14335',
    b:'#4382ff', v:'#8154e5', d:'#493695', p:'#ff587f', t:'#43eed0', g:'#10949f', a:'#a1dfff', f:'#ffabb1'};
  function pixels(rows, colors = palette) {
    return rows.map((row,y)=>row.split('').map((c,x)=> colors[c] ?
      `<path fill="${colors[c]}" d="M${x} ${y}h1v1h-1z"/>` : '').join('')).join('');
  }
  const svg = (w,h,body)=>`<svg aria-hidden="true" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${body}</svg>`;
  const at = (x,y,body,flip=false)=>`<g transform="translate(${x} ${y}) scale(${flip?-1:1} 1)">${body}</g>`;
  const mirror = rows=>rows.map(s=>s+[...s].reverse().join(''));
  const trophy = pixels(mirror([
    '....kkkkkkkkkkkk','...kwwwwwwwwwwww','...kwlllllllllll','...klooooooooooo',
    '.kkkkyyyyyyyyyyy','klllkylwwlyyyyyy','kyoooklwlyyyyyyo','kyokkklwlyyyyyoo',
    'kyok.klwlyyyyyow','kyok.klwlyyyyool','kyookklllyooowll','.kyoooklyyyowlll',
    '..kyoooklyyyooll','...kkkoklyyyoowo','.....kkkollyoyyy','.......koyyyyyyy',
    '........koyyyyyy','.........koryyyy','..........kkrooo','............klyy',
    '...........kllll','...........koooo','............klyy','............klyy',
    '...........klyyy','..........klyyyy','.........kllllll','.........koooooo',
    '........kkkkkkkk','........kvdkkkkk','.......kvddkllll','.......kvddkoyyy',
    '.......kdddkoooo','......kkkkkkkkkk','......kvvvvvvvvv','......kddddddddd','......kkkkkkkkkk'
  ]));
  const wing = pixels([
    'kkkkkk.................','.kwwwwkkkk.............','.kawwwwwwwkkkk.........',
    '..kawwwwwwwwwwkk.......','...kaaaawwwwwwwwkk.....','..kkwwwwaaawwwwwwwk....',
    '...kawwwwwwaawwwwwwk...','....kbaaaawwwawwwwwwk..','.....kkwwwaaawwwwwwwk..',
    '......kawwwwwaawwwwak..','.......kbbaawwwwwwabk..','.........kkawwwwabbdk..',
    '..........kbaaaabbdk...','............kbbbbdk....','..............kkkk.....'
  ]);
  const rival = [
    '.....kkkkkkkk...........','...kkwwhhhhhikk.........','..kwhhhhhhhhhhik........',
    '.kwhhhhhhhhhhhik........','kwhhhhhhhhhhhhhik.......','khhhhhhhhhhhhhhik.......',
    'kyyyyyyyyyyyyyyyk.......','klllllllllllllllk.......','kohhhhhkkkkhhkkhk....kkk',
    'kihhhhhhhkkkhkkhk...kwhh','kihhhhhhhkwkhkwkk...khhh','kihhhhhhhkkkhkkhk..kihhh',
    'kiiihhhhhhhhhhhik..kiiih','.kiiiiihhhhhhiikkkkhkiii','..kkkkkkkkkkkkkhhhhiikkk',
    '..khhhikyyyyokihiiikk...','.kwhhhikkookkhikkkk.....','.khhhhikhhihhik.........',
    '.kiiiikkhhiihik.........','..kkkkikkkkkkik.........','..khhiik...khhik........',
    '.kwwwhik...kwwhhk.......','.kkkkkkk...kkkkkk.......'
  ].map((row,i)=>row+(i===8?'k':i>=9&&i<=12?'ik':i===13?'k':''));
  const spark = pixels(['..w..','..l..','wlylw','..l..','..w..']);
  const icons = {
    reaction:['.....yy..','....yy...','...yy....','..yyl....','.yyyyyyy.','....lyy..','....yy...','...yy....','..yy.....'],
    song:['...pppppp','...pffffp','...pppppp','...p....p','...p....p','...p..ppp','.ppp.pppp','pppp..pp.','.pp......'],
    blur:['.........','ttttttttt','t......gt','t....y..t','t..t....t','t.ttt..tt','tttgttttt','tgggggggt','ttttttttt'],
    memory:['..vvvvvv.','.vwvvvwwv','.vwwvvwwv','bbbbbvvwv','bwaabvvwv','bawabwvv.','baawb....','bbbbb....','.........'],
    quiz:['..yyyyy..','.ylwwwyy.','yy.....yy','.......oy','.....yyy.','....yo...','....o....','.........','....y....'],
    lie:['.p.....p.','.pp...pp.','ppppppppp','pfpppppfp','pkkpppkkp','ppkkpkkpp','.ppppppp.','..pwwwp..','...ppp...'],
    tap:['...t.....','.t.w.t...','...w.....','t.www.t..','..wwww...','w.wwwww..','wwwwwww..','.waaaaa..','..aaaa...']
  };
  function hero() {
    const half = at(27,8,wing) + at(2,20,pixels(rival,{...palette,h:palette.t,i:palette.g})) +
      at(6,7,pixels(icons.reaction)) + at(19,13,spark) + at(34,2,spark) + at(32,32,spark);
    const right = half.replaceAll(palette.t,palette.p).replaceAll(palette.g,'#b52f65');
    return svg(122,46,half+at(122,0,right,true)+at(45,4,trophy)+at(64,0,spark));
  }
  function city() {
    let seed = 41;
    const random = n=> (seed=seed*16807%2147483647)%n;
    let body='';
    for (let i=0;i<190;i++) {
      const x=random(480), y=random(200);
      body+=`<path fill="${['#8759cc','#dfbaff','#6765e1'][i%3]}" d="M${x} ${y}h1v1h-1z"/>`;
      if(i%14===0) body+=at(x,y,spark);
    }
    for (let layer=0;layer<3;layer++) {
      for(let x=0;x<480;) {
        const w=8+random(19), h=9+random(22)+Math.floor(Math.abs(240-x)/7)-layer*13;
        const y=214-h;
        const color=['#6c40bd','#412475','#201449'][layer];
        body+=`<path fill="${color}" d="M${x} ${y}h${w}v${h}h-${w}z M${x+4} ${y}v-4h5v4z"/>`;
        if(random(3)===0) body+=`<path stroke="${color}" d="M${x+6} ${y}v-13"/><path fill="#ff79ad" d="M${x+5} ${y-14}h2v2h-2z"/>`;
        for(let i=2;i<w-2;i+=4)for(let j=y+3;j<213;j+=5)
          if(random(5)<2) body+=`<path fill="${['#9161da','#a167fa','#ff80ba','#6261c9'][random(4)]}" d="M${x+i} ${j}h2v2h-2z"/>`;
        x+=w+1;
      }
    }
    return svg(480,214,body).replace('<svg ','<svg preserveAspectRatio="none" ');
  }
  return {hero, city, icon:k=>svg(9,9,pixels(icons[k]))};
})();
